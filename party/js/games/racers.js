import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  angleDiff,
  resolveCircleCircle,
  roundRect,
  drawHudBadge,
  drawScorePills,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS } from "../config.js";
import { ButtonState } from "../controls.js";

const TOTAL_LAPS = 3;
const MAX_TIME = 46;
const CAR_R = 22;

// Track waypoints (closed clockwise loops)
const TRACKS = [
  {
    name: "Sunny Oval",
    halfW: 78,
    pts: [
      { x: 360, y: 555 },
      { x: 840, y: 555 },
      { x: 1005, y: 470 },
      { x: 1005, y: 265 },
      { x: 840, y: 175 },
      { x: 360, y: 175 },
      { x: 195, y: 265 },
      { x: 195, y: 470 },
    ],
    boosts: [
      { x: 600, y: 555, a: 0 },
      { x: 600, y: 175, a: Math.PI },
    ],
  },
  {
    name: "Twin Hairpins",
    halfW: 72,
    pts: [
      { x: 330, y: 565 },
      { x: 920, y: 565 },
      { x: 1045, y: 455 },
      { x: 985, y: 295 },
      { x: 770, y: 280 },
      { x: 690, y: 155 },
      { x: 400, y: 145 },
      { x: 185, y: 245 },
      { x: 175, y: 455 },
    ],
    boosts: [
      { x: 615, y: 565, a: 0 },
      { x: 545, y: 150, a: Math.PI },
    ],
  },
];

function densifyLoop(pts, step = 18) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const segLen = dist(a.x, a.y, b.x, b.y);
    const n = Math.max(2, Math.round(segLen / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function nearestLoopPoint(x, y, loop) {
  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < loop.length; i++) {
    const dx = x - loop[i].x;
    const dy = y - loop[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  return { idx: bestIdx, d: Math.sqrt(bestDistSq) };
}

export default {
  id: "racers",
  name: "Turbo Racers",
  tagline: "Auto-drive the circuit! Hold to drift corners, release for turbo.",
  controlHint: "Hold to turn/drift · Release to boost",
  accent: "#0284c7",
  category: "racing",
  teamScoring: "placement",
  padLabel: "DRIFT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="18" width="48" height="28" rx="10" fill="#e0f2fe" stroke="#0c4a6e" stroke-width="4"/>
    <rect x="20" y="23" width="22" height="18" rx="5" fill="#0ea5e9" stroke="#0c4a6e" stroke-width="3"/>
    <rect x="14" y="12" width="12" height="8" rx="3" fill="#1e293b"/>
    <rect x="38" y="12" width="12" height="8" rx="3" fill="#1e293b"/>
    <rect x="14" y="44" width="12" height="8" rx="3" fill="#1e293b"/>
    <rect x="38" y="44" width="12" height="8" rx="3" fill="#1e293b"/>
  </svg>`,

  create(api) {
    const { players, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;

    const track = TRACKS[Math.floor(Math.random() * TRACKS.length)];
    const loop = densifyLoop(track.pts, 18);
    const loopLen = loop.length;

    let cars = [];
    let skidMarks = [];
    let botStates = [];
    let elapsed = 0;
    let finished = false;
    let finishOrder = [];

    function initCars() {
      skidMarks = [];
      elapsed = 0;
      finishOrder = [];
      botStates = players.map(() => new ButtonState());

      cars = players.map((p, idx) => {
        const laneOff = (idx - (players.length - 1) / 2) * 34;
        const startX = loop[2].x - Math.floor(idx / 2) * 28;
        const startY = loop[2].y + laneOff * 0.85;
        controls.setPadEliminated(p.id, false);
        return {
          ...p,
          x: startX,
          y: startY,
          vx: 0,
          vy: 0,
          r: CAR_R,
          angle: 0,
          speed: 0,
          driftTime: 0,
          boostTimer: 0,
          lap: 1,
          checkpoint: 0, // tracks progress quarters 0->1->2->3
          maxProgress: 0,
          finishedAt: null,
          loopIdx: 2,
        };
      });
    }

    function updateBot(idx, c, dt) {
      const bst = botStates[idx];
      if (c.finishedAt !== null) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }
      // Look ahead on the clockwise loop
      const look = 9;
      const tgt = loop[(c.loopIdx + look) % loopLen];
      const targetAngle = Math.atan2(tgt.y - c.y, tgt.x - c.x);
      // Since holding turns LEFT (counter-clockwise), check if turning left brings us closer
      const ad = angleDiff(c.angle, targetAngle);
      const wantHold = ad < -0.09 + (1 - diff.skill) * 0.1;
      bst.setHeld(wantHold, dt);
      return bst.snapshot();
    }

    function computeProgress(c) {
      if (c.finishedAt !== null) return 10000 - c.finishedAt * 10;
      return (c.lap - 1) * loopLen + c.maxProgress;
    }

    function conclude() {
      if (finished) return;
      finished = true;
      const results = players.map((p) => {
        const c = cars.find((x) => x.id === p.id);
        const prog = computeProgress(c);
        const statText =
          c.finishedAt !== null
            ? `Finished ${c.finishedAt.toFixed(1)}s`
            : `Lap ${Math.min(TOTAL_LAPS, c.lap)}/${TOTAL_LAPS}`;
        return { id: p.id, score: prog, tiebreak: 0, statText };
      });
      finish(results);
    }

    return {
      init() {
        initCars();
      },

      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;

        cars.forEach((c, idx) => {
          const inp = c.isBot ? updateBot(idx, c, dt) : inputs[c.id];
          if (c.isBot) controls.pulseBotPad(c.id, inp.held);

          if (c.finishedAt !== null) {
            c.speed *= Math.pow(0.92, dt * 60);
            c.x += Math.cos(c.angle) * c.speed * dt;
            c.y += Math.sin(c.angle) * c.speed * dt;
            controls.setPadProgress(c.id, 1, "#10b981");
            return;
          }

          const near = nearestLoopPoint(c.x, c.y, loop);
          const offTrack = near.d > track.halfW;
          c.loopIdx = near.idx;

          // 1-button steering: cars run counter-clockwise OR clockwise; track goes CCW visually (x: 360->840->1005->840->360)
          // That's CCW in screen coords (Y down), so holding turns LEFT (-angle)!
          if (inp.held) {
            c.angle -= 3.25 * dt;
            c.driftTime = Math.min(1.4, c.driftTime + dt);
            if (Math.random() < 0.65) {
              skidMarks.push({ x: c.x, y: c.y, alpha: 0.45 });
              if (skidMarks.length > 260) skidMarks.shift();
            }
            if (c.driftTime > 0.35 && Math.random() < 0.45) {
              particles.spark(
                c.x - Math.cos(c.angle) * 14,
                c.y - Math.sin(c.angle) * 14,
                c.driftTime > 0.85 ? "#fb923c" : "#fde047",
                2,
                110
              );
            }
            controls.setPadProgress(c.id, c.driftTime / 0.85, c.driftTime > 0.85 ? "#fb923c" : "#fde047");
          } else {
            if (inp.justReleased && c.driftTime >= 0.42) {
              c.boostTimer = Math.max(c.boostTimer, c.driftTime > 0.85 ? 0.68 : 0.38);
              particles.ring(c.x, c.y, "#fde047", 36, 0.25, 4);
              sound.boost();
            }
            c.driftTime = 0;
            // Subtle auto-assist right-turn curve away from sharp grass? Keep simple: straight line + boost
            controls.setPadProgress(c.id, c.boostTimer > 0 ? 1 : 0, "#38bdf8");
          }

          // Track boost pads
          for (const bp of track.boosts) {
            if (dist(c.x, c.y, bp.x, bp.y) < 38) {
              if (c.boostTimer < 0.35) sound.boost();
              c.boostTimer = Math.max(c.boostTimer, 0.55);
            }
          }

          c.boostTimer = Math.max(0, c.boostTimer - dt);
          const baseMax = offTrack ? 155 : 272;
          const targetSpd = c.boostTimer > 0 ? Math.max(baseMax + 115, 345) : inp.held ? baseMax * 0.92 : baseMax;
          c.speed += (targetSpd - c.speed) * Math.min(1, dt * 6);

          c.vx = Math.cos(c.angle) * c.speed;
          c.vy = Math.sin(c.angle) * c.speed;
          c.x = clamp(c.x + c.vx * dt, 30, ARENA_W - 30);
          c.y = clamp(c.y + c.vy * dt, 30, ARENA_H - 30);

          if (c.boostTimer > 0 && Math.random() < 0.7) {
            particles.trail(
              c.x - Math.cos(c.angle) * 18,
              c.y - Math.sin(c.angle) * 18,
              "#fde047",
              8,
              0.22
            );
          }

          // Checkpoint progress around loop (0..loopLen-1)
          const q = Math.floor((near.idx / loopLen) * 4);
          if (q === c.checkpoint + 1 || (c.checkpoint === 0 && q === 1)) {
            c.checkpoint = q;
          }
          if (near.idx > c.maxProgress && near.idx - c.maxProgress < loopLen * 0.35) {
            c.maxProgress = near.idx;
          }
          // Crossed start/finish line after hitting checkpoint 3
          if (c.checkpoint >= 2 && near.idx < 10) {
            c.lap += 1;
            c.checkpoint = 0;
            c.maxProgress = near.idx;
            if (c.lap > TOTAL_LAPS) {
              c.finishedAt = elapsed;
              finishOrder.push(c.id);
              particles.confetti(c.x, c.y, 26);
              floatText.add(`${c.avatar} #${finishOrder.length}!`, c.x, c.y - 24, c.color, 34, 1.3);
              sound.lap();
            } else {
              floatText.add(`Lap ${c.lap}/${TOTAL_LAPS}`, c.x, c.y - 22, "#ffffff", 26, 0.9);
              sound.ding();
            }
          }
        });

        // Car-to-car bump
        for (let i = 0; i < cars.length; i++) {
          for (let j = i + 1; j < cars.length; j++) {
            const impact = resolveCircleCircle(cars[i], cars[j], 0.55);
            if (impact > 40) {
              sound.bump(0.35);
              particles.spark((cars[i].x + cars[j].x) / 2, (cars[i].y + cars[j].y) / 2, "#fde047", 5, 140);
            }
          }
        }

        // Fade skid marks
        for (let i = skidMarks.length - 1; i >= 0; i--) {
          skidMarks[i].alpha -= dt * 0.08;
          if (skidMarks[i].alpha <= 0) skidMarks.splice(i, 1);
        }

        const allDone = cars.every((c) => c.finishedAt !== null);
        if (allDone || elapsed >= MAX_TIME) {
          conclude();
        }
      },

      render(ctx) {
        // Lush grass meadow
        ctx.fillStyle = "#5aa454";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        for (let y = 0; y < ARENA_H; y += 64) {
          ctx.fillRect(0, y, ARENA_W, 32);
        }

        // Helper stroke along closed track loop
        const traceLoop = () => {
          ctx.beginPath();
          loop.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
        };

        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        // Outer rumble curb (red/white)
        traceLoop();
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = track.halfW * 2 + 24;
        ctx.stroke();

        traceLoop();
        ctx.strokeStyle = "#ffffff";
        ctx.setLineDash([28, 28]);
        ctx.lineWidth = track.halfW * 2 + 24;
        ctx.stroke();
        ctx.setLineDash([]);

        // Asphalt surface
        traceLoop();
        ctx.strokeStyle = "#3c4352";
        ctx.lineWidth = track.halfW * 2;
        ctx.stroke();

        // Center dashed lane line
        traceLoop();
        ctx.strokeStyle = "rgba(255,255,255,0.32)";
        ctx.lineWidth = 4;
        ctx.setLineDash([20, 24]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Direction chevrons at top & bottom straights
        ctx.save();
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        const drawDirArrow = (x, y, a) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-10, -12);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-10, 12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        };
        drawDirArrow(480, 555, 0);
        drawDirArrow(730, 555, 0);
        ctx.restore();

        // Start/Finish checkered line at loop[0]
        const s0 = loop[0];
        ctx.save();
        ctx.translate(s0.x, s0.y);
        for (let row = -track.halfW; row < track.halfW; row += 16) {
          for (let col = -1; col <= 0; col++) {
            ctx.fillStyle = ((Math.floor(row / 16) + col) & 1) === 0 ? "#ffffff" : "#111827";
            ctx.fillRect(col * 16, row, 16, 16);
          }
        }
        ctx.restore();

        // Boost pads
        for (const bp of track.boosts) {
          ctx.save();
          ctx.translate(bp.x, bp.y);
          ctx.rotate(bp.a);
          for (let i = -1; i <= 1; i++) {
            ctx.strokeStyle = i === 1 ? "#fef08a" : "#38bdf8";
            ctx.lineWidth = 7;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.beginPath();
            ctx.moveTo(i * 18 - 10, -18);
            ctx.lineTo(i * 18 + 8, 0);
            ctx.lineTo(i * 18 - 10, 18);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Skid marks
        for (const sm of skidMarks) {
          ctx.fillStyle = `rgba(17,24,39,${sm.alpha * 0.5})`;
          ctx.beginPath();
          ctx.arc(sm.x, sm.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Cars
        for (const c of cars) {
          drawTeamAura(ctx, c.x, c.y, CAR_R + 2, c);
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.angle);

          // Shadow
          ctx.fillStyle = "rgba(0,0,0,0.32)";
          ctx.fillRect(-24, -14, 48, 32);

          // Wheels
          ctx.fillStyle = "#111827";
          ctx.fillRect(-19, -20, 14, 7);
          ctx.fillRect(6, -20, 14, 7);
          ctx.fillRect(-19, 13, 14, 7);
          ctx.fillRect(6, 13, 14, 7);

          // Car chassis
          ctx.fillStyle = c.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 3.5;
          roundRect(ctx, -25, -16, 50, 32, 9);
          ctx.fill();
          ctx.stroke();

          // Windshield & stripe
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-22, -4, 44, 8);
          ctx.fillStyle = "#bae6fd";
          roundRect(ctx, 2, -11, 12, 22, 4);
          ctx.fill();

          if (c.boostTimer > 0) {
            ctx.fillStyle = "#fde047";
            ctx.beginPath();
            ctx.moveTo(-25, -8);
            ctx.lineTo(-42 - Math.random() * 12, 0);
            ctx.lineTo(-25, 8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        drawScorePills(
          ctx,
          players,
          (p) => {
            const c = cars.find((x) => x.id === p.id);
            return c.finishedAt !== null ? `🏁 #${finishOrder.indexOf(p.id) + 1}` : `Lap ${c.lap}/${TOTAL_LAPS}`;
          },
          30
        );
        drawHudBadge(
          ctx,
          `${track.name} · ${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`,
          ARENA_W / 2,
          ARENA_H - 28
        );
      },

      destroy() {},
    };
  },
};

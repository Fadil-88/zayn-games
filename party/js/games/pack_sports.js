import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  angleDiff,
  resolveCircleCircle,
  resolveCircleRect,
  roundRect,
  drawHudBadge,
  drawScorePills,
  drawTeamScoreboard,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2;

// ---------------------------------------------------------------------------
// 1. Mini Golf (3 Holes)
// ---------------------------------------------------------------------------
const golf = {
  id: "golf",
  name: "Mini Golf",
  tagline: "Aim, pull back, and sink the putt across 3 tricky holes!",
  controlHint: "Hold to charge putt · Release to hit",
  accent: "#22c55e",
  category: "sports",
  padLabel: "PUTT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <line x1="26" y1="10" x2="26" y2="52" stroke="#14532d" stroke-width="4" stroke-linecap="round"/>
    <path d="M26 12L48 20L26 28Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="2.5" stroke-linejoin="round"/>
    <ellipse cx="26" cy="52" rx="12" ry="5" fill="#14532d"/>
    <circle cx="44" cy="48" r="6" fill="#fff" stroke="#14532d" stroke-width="2.5"/>
  </svg>`,
  create(api) {
    const { players, teamMode, botDifficulty, sound, particles, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const HOLES = [
      { start: { x: 200, y: CY }, cup: { x: 990, y: CY }, walls: [{ x: 540, y: 210, w: 46, h: 280 }] },
      { start: { x: 180, y: 510 }, cup: { x: 1000, y: 195 }, walls: [{ x: 420, y: 340, w: 340, h: 38 }] },
      { start: { x: 190, y: 200 }, cup: { x: 990, y: 500 }, walls: [{ x: 420, y: 110, w: 38, h: 280 }, { x: 740, y: 330, w: 38, h: 280 }] },
    ];
    let holeIdx = 0;
    let holeTimer = 0;
    let balls = [];
    let botStates = [];
    let finished = false;
    const totalStrokes = {};
    players.forEach((p) => { totalStrokes[p.id] = 0; });

    function loadHole() {
      holeTimer = 0;
      const h = HOLES[holeIdx];
      botStates = players.map(() => new ButtonState());
      balls = players.map((p, idx) => {
        controls.setPadEliminated(p.id, false);
        return {
          ...p,
          x: h.start.x,
          y: h.start.y + (idx - (players.length - 1) / 2) * 38,
          vx: 0, vy: 0, r: 17,
          angle: 0, spinDir: idx % 2 === 0 ? 1 : -1,
          charging: false, charge: 0,
          strokes: 0, sunk: false,
        };
      });
    }

    return {
      init() { holeIdx = 0; loadHole(); },
      update(dt, inputs) {
        if (finished) return;
        const h = HOLES[holeIdx];
        holeTimer += dt;
        balls.forEach((b, idx) => {
          if (b.sunk) { controls.setPadProgress(b.id, 1, "#22c55e"); return; }
          const speed = Math.hypot(b.vx, b.vy);
          const ready = speed < 22;
          let inp;
          if (b.isBot) {
            const bst = botStates[idx];
            if (b.charging) {
              const goal = clamp((dist(b.x, b.y, h.cup.x, h.cup.y) * 1.335 - 240) / 880, 0.2, 0.95);
              bst.setHeld(b.charge < goal, dt);
            } else if (ready) {
              const ad = Math.abs(angleDiff(b.angle, Math.atan2(h.cup.y - b.y, h.cup.x - b.x)));
              bst.setHeld(ad < 0.12 + diff.aimSpread * 0.6, dt);
            } else {
              bst.setHeld(false, dt);
            }
            inp = bst.snapshot();
            controls.pulseBotPad(b.id, inp.held);
          } else {
            inp = inputs[b.id];
          }

          if (inp.justPressed && ready) { b.charging = true; b.charge = 0.18; }
          if (b.charging && inp.held) {
            b.charge = Math.min(1, b.charge + dt * 0.95);
            controls.setPadProgress(b.id, b.charge, "#fde047");
          } else if (b.charging && !inp.held) {
            const pow = 240 + b.charge * 880;
            b.vx = Math.cos(b.angle) * pow;
            b.vy = Math.sin(b.angle) * pow;
            b.charging = false;
            b.charge = 0;
            b.strokes += 1;
            totalStrokes[b.id] += 1;
            b.spinDir *= -1;
            sound.kick();
            controls.setPadProgress(b.id, 0);
          } else if (ready) {
            b.angle += b.spinDir * 2.2 * dt;
            controls.setPadProgress(b.id, 0.18, "rgba(255,255,255,0.6)");
          }

          b.vx *= Math.pow(0.978, dt * 60);
          b.vy *= Math.pow(0.978, dt * 60);
          if (Math.hypot(b.vx, b.vy) < 8) { b.vx = 0; b.vy = 0; }
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x - b.r < 90) { b.x = 90 + b.r; b.vx = Math.abs(b.vx) * 0.85; sound.bounce(); }
          if (b.x + b.r > ARENA_W - 90) { b.x = ARENA_W - 90 - b.r; b.vx = -Math.abs(b.vx) * 0.85; sound.bounce(); }
          if (b.y - b.r < 74) { b.y = 74 + b.r; b.vy = Math.abs(b.vy) * 0.85; sound.bounce(); }
          if (b.y + b.r > ARENA_H - 74) { b.y = ARENA_H - 74 - b.r; b.vy = -Math.abs(b.vy) * 0.85; sound.bounce(); }
          for (const w of h.walls) resolveCircleRect(b, w, 0.85);

          if (dist(b.x, b.y, h.cup.x, h.cup.y) < 30) {
            b.sunk = true;
            controls.setPadEliminated(b.id, true);
            particles.confetti(h.cup.x, h.cup.y, 18);
            floatText.add(`${b.avatar} In ${b.strokes}!`, h.cup.x, h.cup.y - 26, b.color, 28, 1.0);
            sound.goal();
          }
        });

        if (balls.every((b) => b.sunk) || holeTimer >= 22) {
          balls.forEach((b) => { if (!b.sunk) totalStrokes[b.id] += 6; });
          if (holeIdx + 1 >= HOLES.length) {
            finished = true;
            let teamSummary = null;
            if (teamMode) {
              const hs = getTeamMembers(players, "heroes");
              const vs = getTeamMembers(players, "villains");
              const equal = hs.length === vs.length;
              const buildTeam = (ms) => {
                const sum = ms.reduce((acc, p) => acc + totalStrokes[p.id], 0);
                const avg = sum / Math.max(1, ms.length);
                return {
                  score: -avg,
                  tiebreak: 0,
                  statText: equal ? `${sum} strokes` : `${avg.toFixed(1)} avg strokes`,
                };
              };
              teamSummary = { heroes: buildTeam(hs), villains: buildTeam(vs) };
            }
            finish(
              players.map((p) => ({ id: p.id, score: -totalStrokes[p.id], tiebreak: 0, statText: `${totalStrokes[p.id]} strokes` })),
              teamSummary
            );
          } else {
            holeIdx += 1;
            loadHole();
          }
        }
      },
      render(ctx) {
        const h = HOLES[holeIdx];
        ctx.fillStyle = "#166534";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#4ade80";
        roundRect(ctx, 90, 74, ARENA_W - 180, ARENA_H - 148, 22);
        ctx.fill();
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 8;
        ctx.stroke();

        for (const w of h.walls) {
          ctx.fillStyle = "#78350f";
          roundRect(ctx, w.x, w.y, w.w, w.h, 8);
          ctx.fill();
        }
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(h.cup.x, h.cup.y, 29, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(h.cup.x, h.cup.y);
        ctx.lineTo(h.cup.x, h.cup.y - 78);
        ctx.stroke();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.moveTo(h.cup.x, h.cup.y - 78);
        ctx.lineTo(h.cup.x + 40, h.cup.y - 60);
        ctx.lineTo(h.cup.x, h.cup.y - 42);
        ctx.closePath();
        ctx.fill();

        for (const b of balls) {
          if (b.sunk) continue;
          if (Math.hypot(b.vx, b.vy) < 22 || b.charging) {
            const len = b.charging ? 40 + b.charge * 100 : 48;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.angle);
            ctx.strokeStyle = b.charging ? "#fde047" : "#ffffff";
            ctx.lineWidth = 5;
            ctx.setLineDash([7, 6]);
            ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(len, 0); ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
          drawTeamAura(ctx, b.x, b.y, b.r, b);
          ctx.fillStyle = b.color;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        drawScorePills(ctx, players, (p) => `⛳ ${totalStrokes[p.id]}`, 30);
        drawHudBadge(ctx, `Hole ${holeIdx + 1}/${HOLES.length} · ${Math.max(0, Math.ceil(22 - holeTimer))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Pinball Arena
// ---------------------------------------------------------------------------
const pinball = {
  id: "pinball",
  name: "Pinball Arena",
  tagline: "Guard your goal with your flipper and smash balls past rivals!",
  controlHint: "Hold to flip up",
  accent: "#a855f7",
  category: "sports",
  padLabel: "FLIP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="8" width="48" height="48" rx="12" fill="#f3e8ff" stroke="#581c87" stroke-width="4"/>
    <circle cx="32" cy="24" r="9" fill="#c084fc" stroke="#581c87" stroke-width="3"/>
    <circle cx="24" cy="43" r="6" fill="#fde047" stroke="#581c87" stroke-width="3"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, shake, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 40;
    const goalSides = [
      { x: 180, y: CY, side: "left" },
      { x: ARENA_W - 180, y: CY, side: "right" },
      { x: CX, y: 90, side: "top" },
      { x: CX, y: ARENA_H - 90, side: "bottom" },
    ];
    let flippers = [];
    let balls = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];
    const bumpers = [{ x: CX - 130, y: CY, r: 34 }, { x: CX + 130, y: CY, r: 34 }, { x: CX, y: CY - 110, r: 28 }, { x: CX, y: CY + 110, r: 28 }];

    return {
      init() {
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        flippers = players.map((p, idx) => {
          const g = goalSides[idx];
          controls.setPadEliminated(p.id, false);
          return { ...p, ...g, lives: 5, swing: 0, alive: true };
        });
        balls = [
          { x: CX, y: CY, vx: 330, vy: 220, r: 18 },
          { x: CX, y: CY + 40, vx: -280, vy: -240, r: 18 },
        ];
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        flippers.forEach((f, idx) => {
          if (!f.alive) return;
          let inp;
          if (f.isBot) {
            const bst = botStates[idx];
            const danger = balls.some((b) => dist(b.x, b.y, f.x, f.y) < 130 + diff.skill * 30);
            bst.setHeld(danger, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(f.id, inp.held);
          } else {
            inp = inputs[f.id];
          }
          const target = inp.held ? 1 : 0;
          f.swing += (target - f.swing) * Math.min(1, dt * 22);
          controls.setPadProgress(f.id, f.swing, f.color);
        });

        for (const b of balls) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x - b.r < 170) {
            const owner = flippers.find((f) => f.side === "left" && f.alive);
            if (owner && Math.abs(b.y - CY) < 88) {
              if (owner.swing > 0.35) { b.x = 170 + b.r; b.vx = Math.abs(b.vx) * 1.12; sound.kick(); }
              else { owner.lives -= 1; b.x = CX; b.y = CY; sound.zap(); shake(5, 0.14); if (owner.lives <= 0) { owner.alive = false; controls.setPadEliminated(owner.id, true); } }
            } else { b.x = 170 + b.r; b.vx = Math.abs(b.vx); }
          }
          if (b.x + b.r > ARENA_W - 170) {
            const owner = flippers.find((f) => f.side === "right" && f.alive);
            if (owner && Math.abs(b.y - CY) < 88) {
              if (owner.swing > 0.35) { b.x = ARENA_W - 170 - b.r; b.vx = -Math.abs(b.vx) * 1.12; sound.kick(); }
              else { owner.lives -= 1; b.x = CX; b.y = CY; sound.zap(); shake(5, 0.14); if (owner.lives <= 0) { owner.alive = false; controls.setPadEliminated(owner.id, true); } }
            } else { b.x = ARENA_W - 170 - b.r; b.vx = -Math.abs(b.vx); }
          }
          if (b.y - b.r < 82) {
            const owner = flippers.find((f) => f.side === "top" && f.alive);
            if (owner && Math.abs(b.x - CX) < 88) {
              if (owner.swing > 0.35) { b.y = 82 + b.r; b.vy = Math.abs(b.vy) * 1.12; sound.kick(); }
              else { owner.lives -= 1; b.x = CX; b.y = CY; sound.zap(); shake(5, 0.14); if (owner.lives <= 0) { owner.alive = false; controls.setPadEliminated(owner.id, true); } }
            } else { b.y = 82 + b.r; b.vy = Math.abs(b.vy); }
          }
          if (b.y + b.r > ARENA_H - 82) {
            const owner = flippers.find((f) => f.side === "bottom" && f.alive);
            if (owner && Math.abs(b.x - CX) < 88) {
              if (owner.swing > 0.35) { b.y = ARENA_H - 82 - b.r; b.vy = -Math.abs(b.vy) * 1.12; sound.kick(); }
              else { owner.lives -= 1; b.x = CX; b.y = CY; sound.zap(); shake(5, 0.14); if (owner.lives <= 0) { owner.alive = false; controls.setPadEliminated(owner.id, true); } }
            } else { b.y = ARENA_H - 82 - b.r; b.vy = -Math.abs(b.vy); }
          }
          for (const bm of bumpers) {
            const hit = resolveCircleCircle(b, { x: bm.x, y: bm.y, vx: 0, vy: 0, r: bm.r, mass: 999 }, 1.15);
            if (hit > 10) { particles.ring(bm.x, bm.y, "#fde047", bm.r + 18, 0.2, 4); sound.bounce(); }
          }
          const spd = Math.hypot(b.vx, b.vy);
          const cap = 560;
          if (spd > cap) { b.vx = (b.vx / spd) * cap; b.vy = (b.vy / spd) * cap; }
        }

        if (flippers.filter((f) => f.alive).length <= 1 || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const f = flippers.find((x) => x.id === p.id);
            return { id: p.id, score: f.lives, tiebreak: 0, statText: `${Math.max(0, f.lives)}♥ left` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#3b0764";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        roundRect(ctx, 170, 82, ARENA_W - 340, ARENA_H - 164, 24);
        ctx.fillStyle = "#581c87";
        ctx.fill();
        ctx.strokeStyle = "#e9d5ff";
        ctx.lineWidth = 6;
        ctx.stroke();

        for (const bm of bumpers) {
          ctx.fillStyle = "#f59e0b";
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        for (const f of flippers) {
          if (!f.alive) continue;
          ctx.save();
          ctx.fillStyle = f.swing > 0.35 ? "#fde047" : f.color;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 4;
          if (f.side === "left") roundRect(ctx, 172 + f.swing * 22, CY - 84, 22, 168, 11);
          else if (f.side === "right") roundRect(ctx, ARENA_W - 194 - f.swing * 22, CY - 84, 22, 168, 11);
          else if (f.side === "top") roundRect(ctx, CX - 84, 84 + f.swing * 22, 168, 22, 11);
          else roundRect(ctx, CX - 84, ARENA_H - 106 - f.swing * 22, 168, 22, 11);
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        for (const b of balls) {
          ctx.fillStyle = "#f8fafc";
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        drawScorePills(ctx, players, (p) => "♥".repeat(Math.max(0, flippers.find((x) => x.id === p.id).lives)) || "OUT", 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 3. Ice Curling
// ---------------------------------------------------------------------------
const curling = {
  id: "curling",
  name: "Ice Curling",
  tagline: "Slide your stones closest to the bullseye and knock rivals out!",
  controlHint: "Hold to charge · Release to slide",
  accent: "#06b6d4",
  category: "sports",
  padLabel: "SLIDE",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#cffafe" stroke="#0e7490" stroke-width="5"/>
    <circle cx="32" cy="32" r="14" fill="#ef4444" stroke="#fff" stroke-width="4"/>
    <circle cx="32" cy="32" r="5" fill="#fff"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_STONES = 3;
    const TARGET_X = CX + 270;
    const TARGET_Y = CY;
    let stones = [];
    let launchers = [];
    let botStates = [];
    let elapsed = 0;
    let finished = false;
    const MAX_TIME = 34;

    return {
      init() {
        elapsed = 0;
        stones = [];
        botStates = players.map(() => new ButtonState());
        launchers = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return {
            ...p,
            x: 150,
            y: 195 + idx * ((ARENA_H - 390) / Math.max(1, players.length - 1)),
            angle: 0,
            sweep: idx * 0.8,
            charging: false,
            charge: 0,
            left: MAX_STONES,
          };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        launchers.forEach((l, idx) => {
          if (l.left <= 0) { controls.setPadProgress(l.id, 0); return; }
          let inp;
          if (l.isBot) {
            const bst = botStates[idx];
            if (l.charging) {
              const goal = clamp((dist(l.x + 28, l.y, TARGET_X, TARGET_Y) * 0.968 - 260) / 760, 0.25, 0.92);
              bst.setHeld(l.charge < goal, dt);
            } else {
              const ad = Math.abs(angleDiff(l.angle, Math.atan2(TARGET_Y - l.y, TARGET_X - l.x)));
              bst.setHeld(ad < 0.08 + diff.aimSpread * 0.5, dt);
            }
            inp = bst.snapshot();
            controls.pulseBotPad(l.id, inp.held);
          } else {
            inp = inputs[l.id];
          }
          if (inp.justPressed) { l.charging = true; l.charge = 0.2; }
          if (l.charging && inp.held) {
            l.charge = Math.min(1, l.charge + dt * 0.85);
            controls.setPadProgress(l.id, l.charge, "#fde047");
          } else if (l.charging && !inp.held) {
            const spd = 260 + l.charge * 760;
            stones.push({ x: l.x + 28, y: l.y, vx: Math.cos(l.angle) * spd, vy: Math.sin(l.angle) * spd, r: 22, owner: l.id, color: l.color, avatar: l.avatar });
            l.charging = false; l.charge = 0; l.left -= 1;
            sound.launch();
            controls.setPadProgress(l.id, 0);
          } else {
            l.sweep += dt * 1.9;
            l.angle = Math.atan2(TARGET_Y - l.y, TARGET_X - l.x) + Math.sin(l.sweep) * 0.34;
          }
        });

        for (const s of stones) {
          s.vx *= Math.pow(0.984, dt * 60);
          s.vy *= Math.pow(0.984, dt * 60);
          if (Math.hypot(s.vx, s.vy) < 4) { s.vx = 0; s.vy = 0; }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        }
        for (let i = 0; i < stones.length; i++) {
          for (let j = i + 1; j < stones.length; j++) {
            const hit = resolveCircleCircle(stones[i], stones[j], 0.96);
            if (hit > 18) { particles.spark((stones[i].x + stones[j].x) / 2, (stones[i].y + stones[j].y) / 2, "#bae6fd", 6, 150); sound.bump(0.6); }
          }
        }
        const scoreOf = (pid) => stones.filter((s) => s.owner === pid).reduce((acc, s) => {
          const d = dist(s.x, s.y, TARGET_X, TARGET_Y);
          return acc + (d < 170 ? Math.round(170 - d) : 0);
        }, 0);

        const allThrown = launchers.every((l) => l.left <= 0);
        const allStopped = stones.every((s) => Math.hypot(s.vx, s.vy) < 6);
        if ((allThrown && allStopped) || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const sc = scoreOf(p.id);
            return { id: p.id, score: sc, tiebreak: 0, statText: `${sc} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        // Curling house rings
        const rings = [[170, "#0284c7"], [120, "#fff"], [72, "#ef4444"], [26, "#fff"]];
        for (const [r, col] of rings) {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(TARGET_X, TARGET_Y, r, 0, Math.PI * 2); ctx.fill();
        }
        for (const l of launchers) {
          if (l.left <= 0) continue;
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.angle);
          ctx.strokeStyle = l.charging ? "#fde047" : l.color;
          ctx.lineWidth = l.charging ? 6 : 3;
          ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(l.charging ? 40 + l.charge * 95 : 64, 0); ctx.stroke();
          ctx.restore();
          ctx.fillStyle = l.color;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(l.x, l.y, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        for (const s of stones) {
          ctx.fillStyle = s.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "26px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(s.avatar, s.x, s.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🥌 ${launchers.find((x) => x.id === p.id).left} left`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 4. Car Hockey
// ---------------------------------------------------------------------------
const hockeycar = {
  id: "hockeycar",
  name: "Car Hockey",
  tagline: "Slippery ice rink! Drift-boost your car and smash the puck in!",
  controlHint: "Hold to drift · Tap for slap shot",
  accent: "#2563eb",
  category: "sports",
  padLabel: "BOOST / HIT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="14" width="48" height="36" rx="14" fill="#dbeafe" stroke="#1e40af" stroke-width="4"/>
    <ellipse cx="32" cy="34" rx="14" ry="8" fill="#1e293b"/>
    <ellipse cx="32" cy="31" rx="14" ry="8" fill="#334155"/>
  </svg>`,
  create(api) {
    const { players, teamMode, teams, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];
    const L = 96, R = ARENA_W - 96, T = 70, B = ARENA_H - 70;
    const WIN_GOALS = 5, MAX_TIME = 42, GOAL_HALF = 104;
    const goals = teamMode
      ? [
          { side: "left", team: "heroes", ownerId: null, color: teams.heroes.color, icon: teams.heroes.icon, x: L, y: CY },
          { side: "right", team: "villains", ownerId: null, color: teams.villains.color, icon: teams.villains.icon, x: R, y: CY },
        ]
      : players.map((p, idx) => ({ ...[{ side: "left" }, { side: "right" }, { side: "top" }, { side: "bottom" }][idx], ownerId: p.id, color: p.color }));
    let cars = [];
    let puck = { x: CX, y: CY, vx: 0, vy: 0, r: 22, mass: 0.55 };
    let lastTouch = null;
    const scores = {};
    const teamScores = { heroes: 0, villains: 0 };
    players.forEach((p) => { scores[p.id] = 0; });
    let timeLeft = MAX_TIME;
    let freeze = 0;
    let finished = false;
    let botStates = [];

    function resetIce() {
      puck.x = CX; puck.y = CY; puck.vx = 0; puck.vy = 0; lastTouch = null;
      botStates = players.map(() => new ButtonState());
      if (teamMode) {
        cars = players.map((p, idx) => {
          const isHero = p.team === "heroes";
          const mates = isHero ? heroPlayers : villainPlayers;
          const mIdx = mates.findIndex((m) => m.id === p.id);
          const span = Math.min(320, (mates.length - 1) * 140);
          const yOff = mates.length === 1 ? 0 : -span / 2 + (span / (mates.length - 1)) * mIdx;
          return {
            ...p,
            x: isHero ? L + 200 : R - 200,
            y: CY + yOff,
            vx: 0, vy: 0, r: 30, mass: 1.5,
            angle: isHero ? 0 : Math.PI,
            spinDir: idx % 2 === 0 ? 1 : -1,
          };
        });
      } else {
        cars = players.map((p, idx) => {
          const angle = (idx / players.length) * Math.PI * 2 + Math.PI;
          return { ...p, x: CX + Math.cos(angle) * 200, y: CY + Math.sin(angle) * 140, vx: 0, vy: 0, r: 30, mass: 1.5, angle: angle + Math.PI, spinDir: idx % 2 === 0 ? 1 : -1 };
        });
      }
    }

    function conclude() {
      finished = true;
      const teamSummary = teamMode
        ? {
            heroes: { score: teamScores.heroes, tiebreak: 0, statText: `${teamScores.heroes} goal${teamScores.heroes === 1 ? "" : "s"}` },
            villains: { score: teamScores.villains, tiebreak: 0, statText: `${teamScores.villains} goal${teamScores.villains === 1 ? "" : "s"}` },
          }
        : null;
      finish(
        players.map((p) => ({ id: p.id, score: scores[p.id], tiebreak: 0, statText: `${scores[p.id]} goal${scores[p.id] === 1 ? "" : "s"}` })),
        teamSummary
      );
    }

    return {
      init() { timeLeft = MAX_TIME; freeze = 0; resetIce(); },
      update(dt, inputs) {
        if (finished) return;
        if (freeze > 0) {
          freeze -= dt;
          if (freeze <= 0) {
            const hitWin = teamMode
              ? teamScores.heroes >= WIN_GOALS || teamScores.villains >= WIN_GOALS
              : players.some((p) => scores[p.id] >= WIN_GOALS);
            if (timeLeft <= 0 || hitWin) {
              conclude();
              return;
            }
            resetIce();
          }
          return;
        }
        timeLeft = Math.max(0, timeLeft - dt);
        cars.forEach((c, idx) => {
          let inp;
          if (c.isBot) {
            const bst = botStates[idx];
            let targetX = puck.x, targetY = puck.y;
            if (teamMode) {
              const foeGoal = goals.find((g) => g.team !== c.team) || goals[0];
              const gx = foeGoal.x - puck.x, gy = foeGoal.y - puck.y;
              const gl = Math.hypot(gx, gy) || 1;
              if (dist(c.x, c.y, puck.x, puck.y) > 90) {
                targetX = puck.x - (gx / gl) * 44;
                targetY = puck.y - (gy / gl) * 44;
              }
            }
            const ad = Math.abs(angleDiff(c.angle, Math.atan2(targetY - c.y, targetX - c.x)));
            bst.setHeld(ad < 0.35 + (1 - diff.skill) * 0.25, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(c.id, inp.held);
          } else {
            inp = inputs[c.id];
          }
          if (inp.justPressed && dist(c.x, c.y, puck.x, puck.y) < c.r + puck.r + 44) {
            const a = Math.atan2(puck.y - c.y, puck.x - c.x);
            puck.vx += Math.cos(a) * 520; puck.vy += Math.sin(a) * 520;
            lastTouch = c.id;
            sound.kick();
          }
          if (inp.justReleased) c.spinDir *= -1;
          if (inp.held) {
            c.vx += Math.cos(c.angle) * 520 * dt;
            c.vy += Math.sin(c.angle) * 520 * dt;
          } else {
            c.angle += c.spinDir * 3.2 * dt;
          }
          c.vx *= Math.pow(0.955, dt * 60);
          c.vy *= Math.pow(0.955, dt * 60);
          c.x = clamp(c.x + c.vx * dt, L + c.r, R - c.r);
          c.y = clamp(c.y + c.vy * dt, T + c.r, B - c.r);
          controls.setPadProgress(c.id, (teamMode ? teamScores[c.team] : scores[c.id]) / WIN_GOALS, c.color);
        });

        for (let i = 0; i < cars.length; i++) {
          for (let j = i + 1; j < cars.length; j++) resolveCircleCircle(cars[i], cars[j], 0.8);
          if (resolveCircleCircle(cars[i], puck, 1.1) > 15) { lastTouch = cars[i].id; sound.bump(0.5); }
        }
        puck.vx *= Math.pow(0.992, dt * 60);
        puck.vy *= Math.pow(0.992, dt * 60);
        puck.x += puck.vx * dt; puck.y += puck.vy * dt;

        const checkSide = (side, cond) => {
          const g = goals.find((x) => x.side === side);
          if (g && cond) {
            if (teamMode) {
              const scoringTeam = g.team === "heroes" ? "villains" : "heroes";
              teamScores[scoringTeam] += 1;
              const toucher = players.find((p) => p.id === lastTouch);
              if (toucher && toucher.team === scoringTeam) scores[toucher.id] += 1;
              const tm = teams[scoringTeam];
              sound.goal(); shake(8, 0.2); particles.confetti(puck.x, puck.y, 32);
              floatText.add(`${tm.icon} ${tm.shortName.toUpperCase()} GOAL!`, CX, CY, tm.bright, 46, 1.1);
            } else {
              let scorer = lastTouch !== null && lastTouch !== g.ownerId ? lastTouch : players.find((p) => p.id !== g.ownerId)?.id;
              if (scorer !== undefined) scores[scorer] += 1;
              sound.goal(); shake(8, 0.2); particles.confetti(puck.x, puck.y, 28);
              floatText.add("GOAL!", CX, CY, "#fde047", 48, 1.1);
            }
            freeze = 1.1;
            return true;
          }
          return false;
        };

        if (puck.x - puck.r < L && !checkSide("left", Math.abs(puck.y - CY) < GOAL_HALF)) { puck.x = L + puck.r; puck.vx = Math.abs(puck.vx) * 0.9; sound.bounce(); }
        if (puck.x + puck.r > R && !checkSide("right", Math.abs(puck.y - CY) < GOAL_HALF)) { puck.x = R - puck.r; puck.vx = -Math.abs(puck.vx) * 0.9; sound.bounce(); }
        if (puck.y - puck.r < T && !checkSide("top", Math.abs(puck.x - CX) < GOAL_HALF)) { puck.y = T + puck.r; puck.vy = Math.abs(puck.vy) * 0.9; sound.bounce(); }
        if (puck.y + puck.r > B && !checkSide("bottom", Math.abs(puck.x - CX) < GOAL_HALF)) { puck.y = B - puck.r; puck.vy = -Math.abs(puck.vy) * 0.9; sound.bounce(); }

        if (timeLeft <= 0 && freeze <= 0) conclude();
      },
      render(ctx) {
        ctx.fillStyle = "#1e3a8a"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#e0f2fe"; ctx.fillRect(L, T, R - L, B - T);
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 5;
        if (teamMode) { ctx.beginPath(); ctx.moveTo(CX, T); ctx.lineTo(CX, B); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(CX, CY, 88, 0, Math.PI * 2); ctx.stroke();
        for (const g of goals) {
          ctx.fillStyle = g.color;
          if (g.side === "left") ctx.fillRect(L - 30, CY - GOAL_HALF, 30, GOAL_HALF * 2);
          if (g.side === "right") ctx.fillRect(R, CY - GOAL_HALF, 30, GOAL_HALF * 2);
          if (g.side === "top") ctx.fillRect(CX - GOAL_HALF, T - 26, GOAL_HALF * 2, 26);
          if (g.side === "bottom") ctx.fillRect(CX - GOAL_HALF, B, GOAL_HALF * 2, 26);
          if (teamMode) {
            ctx.font = "34px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(g.icon, g.side === "left" ? L - 15 : R + 15, CY);
          }
        }
        for (const c of cars) {
          drawTeamAura(ctx, c.x, c.y, c.r + 2, c);
          ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.angle);
          ctx.fillStyle = c.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
          roundRect(ctx, -30, -22, 60, 44, 12); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.fillRect(10, -10, 12, 20);
          ctx.restore();
        }
        ctx.fillStyle = "#0f172a"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (teamMode) {
          drawTeamScoreboard(ctx, `🏒 ${teamScores.heroes}`, `🏒 ${teamScores.villains}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `🏒 ${scores[p.id]}`, 30);
        }
        drawHudBadge(ctx, `First to ${WIN_GOALS} · ${Math.ceil(timeLeft)}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 5. Circle Pong
// ---------------------------------------------------------------------------
const pong = {
  id: "pong",
  name: "Circle Pong",
  tagline: "Slide your curved paddle around the arena and block the balls!",
  controlHint: "Hold to slide · Release reverses",
  accent: "#6366f1",
  category: "sports",
  padLabel: "SLIDE",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#e0e7ff" stroke="#312e81" stroke-width="5"/>
    <path d="M18 46A20 20 0 0 1 12 24" stroke="#6366f1" stroke-width="6" stroke-linecap="round"/>
    <circle cx="35" cy="30" r="6" fill="#f43f5e"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const R = 285;
    const MAX_TIME = 40;
    let paddles = [];
    let balls = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        const arc = (Math.PI * 2) / players.length;
        paddles = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return {
            ...p,
            baseAngle: idx * arc,
            span: arc,
            offset: 0,
            dir: idx % 2 === 0 ? 1 : -1,
            lives: 5,
            alive: true,
          };
        });
        balls = [{ x: CX, y: CY, vx: 260, vy: 195, r: 18 }, { x: CX, y: CY, vx: -220, vy: 215, r: 18 }];
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        const padHalf = 0.28;
        paddles.forEach((p, idx) => {
          if (!p.alive) return;
          let inp;
          if (p.isBot) {
            const bst = botStates[idx];
            const b = balls[0];
            const ba = Math.atan2(b.y - CY, b.x - CX);
            const cur = p.baseAngle + p.offset;
            const ad = angleDiff(cur, ba);
            bst.setHeld(Math.sign(ad) === p.dir && Math.abs(ad) > 0.08, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(p.id, inp.held);
          } else {
            inp = inputs[p.id];
          }
          if (inp.justReleased) p.dir *= -1;
          if (inp.held) p.offset = clamp(p.offset + p.dir * 2.1 * dt * (diff.skill + 0.3), -p.span / 2 + padHalf, p.span / 2 - padHalf);
          controls.setPadProgress(p.id, p.lives / 5, p.color);
        });

        for (const b of balls) {
          b.x += b.vx * dt; b.y += b.vy * dt;
          const d = dist(b.x, b.y, CX, CY);
          if (d + b.r >= R) {
            const ang = Math.atan2(b.y - CY, b.x - CX);
            let hitPad = false;
            for (const p of paddles) {
              if (!p.alive) continue;
              if (Math.abs(angleDiff(p.baseAngle + p.offset, ang)) < padHalf + 0.06) { hitPad = true; break; }
            }
            const nx = (b.x - CX) / (d || 1);
            const ny = (b.y - CY) / (d || 1);
            b.x = CX + nx * (R - b.r - 2);
            b.y = CY + ny * (R - b.r - 2);
            const dot = b.vx * nx + b.vy * ny;
            b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
            if (hitPad) {
              sound.bounce();
              particles.spark(b.x, b.y, "#fde047", 6, 150);
            } else {
              const victim = paddles.find((p) => p.alive && Math.abs(angleDiff(p.baseAngle, ang)) <= p.span / 2 + 0.02);
              if (victim) {
                victim.lives -= 1;
                sound.zap();
                if (victim.lives <= 0) { victim.alive = false; controls.setPadEliminated(victim.id, true); }
              }
            }
          }
        }
        if (paddles.filter((p) => p.alive).length <= 1 || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const pd = paddles.find((x) => x.id === p.id);
            return { id: p.id, score: pd.lives, tiebreak: 0, statText: `${Math.max(0, pd.lives)}♥ left` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#1e1b4b"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#312e81"; ctx.beginPath(); ctx.arc(CX, CY, R, 0, Math.PI * 2); ctx.fill();
        for (const p of paddles) {
          ctx.strokeStyle = p.alive ? p.soft : "rgba(255,255,255,0.18)";
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(CX, CY, R, p.baseAngle - p.span / 2 + 0.04, p.baseAngle + p.span / 2 - 0.04); ctx.stroke();
          if (p.alive) {
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 22;
            ctx.lineCap = "round";
            ctx.beginPath(); ctx.arc(CX, CY, R - 11, p.baseAngle + p.offset - 0.28, p.baseAngle + p.offset + 0.28); ctx.stroke();
          }
        }
        for (const b of balls) {
          ctx.fillStyle = "#fde047"; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        drawScorePills(ctx, players, (p) => "♥".repeat(Math.max(0, paddles.find((x) => x.id === p.id).lives)) || "OUT", 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 6. Hoops Shootout
// ---------------------------------------------------------------------------
const hoops = {
  id: "hoops",
  name: "Hoops Shootout",
  tagline: "Sink baskets into the moving hoop before the buzzer sounds!",
  controlHint: "Hold to charge · Release to shoot",
  accent: "#ea580c",
  category: "sports",
  padLabel: "SHOOT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#fb923c" stroke="#431407" stroke-width="4.5"/>
    <path d="M8 32H56M32 8V56M15 15Q32 32 15 49M49 15Q32 32 49 49" stroke="#431407" stroke-width="3"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    let shooters = [];
    let balls = [];
    let hoopX = CX;
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0;
        balls = [];
        botStates = players.map(() => new ButtonState());
        shooters = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 200 + idx * ((ARENA_W - 400) / Math.max(1, players.length - 1)), y: ARENA_H - 110, score: 0, charging: false, charge: 0, cd: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        hoopX = CX + Math.sin(elapsed * 1.45) * 320;
        const hoopY = 180;
        shooters.forEach((s, idx) => {
          s.cd = Math.max(0, s.cd - dt);
          let inp;
          if (s.isBot) {
            const bst = botStates[idx];
            if (s.charging) {
              bst.setHeld(s.charge < 0.62 + (Math.random() - 0.5) * diff.aimSpread * 0.4, dt);
            } else {
              bst.setHeld(s.cd <= 0 && Math.abs(hoopX - s.x) < 220, dt);
            }
            inp = bst.snapshot();
            controls.pulseBotPad(s.id, inp.held);
          } else {
            inp = inputs[s.id];
          }
          if (inp.justPressed && s.cd <= 0) { s.charging = true; s.charge = 0.25; }
          if (s.charging && inp.held) {
            s.charge = Math.min(1, s.charge + dt * 1.1);
            controls.setPadProgress(s.id, s.charge, "#fde047");
          } else if (s.charging && !inp.held) {
            const dx = hoopX - s.x;
            const dy = hoopY - s.y;
            const t = 0.85;
            const pow = 0.72 + s.charge * 0.56;
            balls.push({ x: s.x, y: s.y - 26, vx: (dx / t) * pow, vy: (dy / t - 0.5 * 980 * t) * (0.85 + s.charge * 0.3), owner: s.id, color: s.color, scored: false });
            s.charging = false; s.charge = 0; s.cd = 0.65;
            sound.launch();
            controls.setPadProgress(s.id, 0);
          }
        });
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.vy += 980 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (!b.scored && b.vy > 0 && Math.abs(b.y - hoopY) < 26 && Math.abs(b.x - hoopX) < 50) {
            b.scored = true;
            const sh = shooters.find((x) => x.id === b.owner);
            if (sh) sh.score += 2;
            particles.burst(hoopX, hoopY, "#fde047", 14, 220, 7, 0.45);
            floatText.add("SWISH! +2", hoopX, hoopY - 28, sh ? sh.color : "#fde047", 30, 0.8);
            sound.goal();
          }
          if (b.y > ARENA_H + 60) balls.splice(i, 1);
        }
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const s = shooters.find((x) => x.id === p.id);
            return { id: p.id, score: s.score, tiebreak: 0, statText: `${s.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fed7aa"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#fdba74"; ctx.fillRect(0, ARENA_H - 120, ARENA_W, 120);
        roundRect(ctx, hoopX - 76, 106, 152, 92, 12);
        ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(hoopX - 48, 180); ctx.lineTo(hoopX + 48, 180); ctx.stroke();
        for (const s of shooters) {
          drawTeamAura(ctx, s.x, s.y, 33, s);
          ctx.fillStyle = s.color; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(s.x, s.y, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "30px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(s.avatar, s.x, s.y + 1);
          if (s.charging) {
            ctx.fillStyle = "#fde047";
            ctx.fillRect(s.x - 36, s.y - 52, 72 * s.charge, 11);
          }
        }
        for (const b of balls) {
          ctx.fillStyle = "#f97316"; ctx.strokeStyle = "#431407"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(b.x, b.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        drawScorePills(ctx, players, (p) => `🏀 ${shooters.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

export const SPORTS_GAMES = [golf, pinball, curling, hockeycar, pong, hoops];

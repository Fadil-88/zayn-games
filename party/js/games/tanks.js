import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  angleDiff,
  resolveCircleRect,
  resolveCircleCircle,
  raycastRects,
  roundRect,
  drawHudBadge,
  drawScorePills,
} from "../engine.js";
import { DIFFICULTY_PARAMS } from "../config.js";
import { ButtonState } from "../controls.js";

const WALL_PAD = 42;
const TANK_R = 23;
const BULLET_R = 6.5;
const BULLET_SPEED = 450;
const TANK_SPEED = 205;
const TURN_SPEED = 2.65;
const MAX_BOUNCES = 3;
const TOTAL_ROUNDS = 3;
const ROUND_LIMIT = 36;

const ARENAS = [
  // Classic Cross
  [
    { x: 520, y: 205, w: 160, h: 32 },
    { x: 520, y: 483, w: 160, h: 32 },
    { x: 300, y: 280, w: 32, h: 160 },
    { x: 868, y: 280, w: 32, h: 160 },
    { x: 568, y: 328, w: 64, h: 64 },
  ],
  // Four Pillars
  [
    { x: 310, y: 195, w: 110, h: 90 },
    { x: 780, y: 195, w: 110, h: 90 },
    { x: 310, y: 435, w: 110, h: 90 },
    { x: 780, y: 435, w: 110, h: 90 },
  ],
  // Ricochet Corridors
  [
    { x: 360, y: 170, w: 480, h: 28 },
    { x: 360, y: 522, w: 480, h: 28 },
    { x: 240, y: 290, w: 28, h: 140 },
    { x: 932, y: 290, w: 28, h: 140 },
    { x: 586, y: 270, w: 28, h: 180 },
  ],
];

const SPAWNS = [
  { x: 140, y: ARENA_H - 135, a: -Math.PI / 4 },
  { x: ARENA_W - 140, y: ARENA_H - 135, a: (-3 * Math.PI) / 4 },
  { x: 140, y: 150, a: Math.PI / 4 },
  { x: ARENA_W - 140, y: 150, a: (3 * Math.PI) / 4 },
];

const POWER_TYPES = [
  { kind: "triple", color: "#f97316", label: "3×" },
  { kind: "shield", color: "#38bdf8", label: "🛡" },
  { kind: "turbo", color: "#facc15", label: "⚡" },
];

export default {
  id: "tanks",
  name: "Tank Battle",
  tagline: "Spin, ricochet shells off walls, and be the last tank rolling.",
  controlHint: "Tap to shoot · Hold to drive",
  accent: "#ea580c",
  category: "action",
  padLabel: "FIRE / GO",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="20" width="44" height="30" rx="8" fill="#fff7ed" stroke="#431407" stroke-width="4"/>
    <rect x="6" y="16" width="52" height="9" rx="4" fill="#9a3412" stroke="#431407" stroke-width="3"/>
    <rect x="6" y="45" width="52" height="9" rx="4" fill="#9a3412" stroke="#431407" stroke-width="3"/>
    <circle cx="30" cy="35" r="10" fill="#fb923c" stroke="#431407" stroke-width="3.5"/>
    <rect x="34" y="31" width="22" height="8" rx="4" fill="#fb923c" stroke="#431407" stroke-width="3.5"/>
    <circle cx="59" cy="35" r="4" fill="#fde047"/>
  </svg>`,

  create(api) {
    const { players, botDifficulty, sound, particles, shake, hitStop, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;

    let round = 1;
    let roundTimer = 0;
    let roundEndDelay = 0;
    let finished = false;
    let walls = [];
    let bullets = [];
    let pickups = [];
    let pickupTimer = 4.5;
    let tanks = [];
    let botStates = [];
    let botCooldowns = [];

    const roundWins = {};
    const kills = {};
    players.forEach((p) => {
      roundWins[p.id] = 0;
      kills[p.id] = 0;
    });

    function buildWalls() {
      const outer = [
        { x: 0, y: 0, w: ARENA_W, h: WALL_PAD },
        { x: 0, y: ARENA_H - WALL_PAD, w: ARENA_W, h: WALL_PAD },
        { x: 0, y: 0, w: WALL_PAD, h: ARENA_H },
        { x: ARENA_W - WALL_PAD, y: 0, w: WALL_PAD, h: ARENA_H },
      ];
      return outer.concat(ARENAS[(round - 1) % ARENAS.length].map((w) => ({ ...w })));
    }

    function startRound() {
      roundTimer = 0;
      roundEndDelay = 0;
      walls = buildWalls();
      bullets = [];
      pickups = [];
      pickupTimer = 4.0;
      botStates = players.map(() => new ButtonState());
      botCooldowns = players.map(() => 0.15 + Math.random() * 0.2);

      tanks = players.map((p) => {
        const sp = SPAWNS[p.id];
        controls.setPadEliminated(p.id, false);
        return {
          ...p,
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          r: TANK_R,
          angle: sp.a,
          spinDir: p.id % 2 === 0 ? 1 : -1,
          alive: true,
          reload: 0.2,
          shield: false,
          tripleTimer: 0,
          turboTimer: 0,
          recoil: 0,
          trackTimer: 0,
        };
      });
    }

    function fireTank(t) {
      if (t.reload > 0) return;
      t.reload = t.tripleTimer > 0 ? 0.55 : 0.45;
      t.recoil = 7;
      const spread = t.tripleTimer > 0 ? [-0.22, 0, 0.22] : [0];
      const muzzleDist = TANK_R + 12;
      for (const da of spread) {
        const a = t.angle + da;
        bullets.push({
          x: t.x + Math.cos(a) * muzzleDist,
          y: t.y + Math.sin(a) * muzzleDist,
          vx: Math.cos(a) * BULLET_SPEED,
          vy: Math.sin(a) * BULLET_SPEED,
          r: BULLET_R,
          owner: t.id,
          color: t.color,
          bounces: 0,
          life: 6.5,
          armTime: 0.14,
        });
      }
      particles.spark(
        t.x + Math.cos(t.angle) * (TANK_R + 10),
        t.y + Math.sin(t.angle) * (TANK_R + 10),
        "#fde047",
        6,
        180
      );
      sound.shoot();
      shake(3, 0.08);
    }

    function killTank(t, killerId) {
      if (!t.alive) return;
      if (t.shield) {
        t.shield = false;
        particles.ring(t.x, t.y, "#38bdf8", 56, 0.35, 6);
        particles.spark(t.x, t.y, "#bae6fd", 10, 240);
        sound.bounce();
        floatText.add("SHIELD!", t.x, t.y - 26, "#38bdf8", 22, 0.7);
        return;
      }
      t.alive = false;
      controls.setPadEliminated(t.id, true);
      if (killerId !== null && killerId !== t.id) kills[killerId] = (kills[killerId] || 0) + 1;
      particles.burst(t.x, t.y, t.color, 20, 290, 8, 0.65, 0);
      particles.burst(t.x, t.y, "#fde047", 12, 220, 6, 0.45, 0);
      particles.ring(t.x, t.y, "#f97316", 75, 0.42, 8);
      shake(10, 0.25);
      hitStop(0.05);
      sound.explode();
      floatText.add("BOOM!", t.x, t.y - 20, "#fde047", 30, 0.85);
    }

    function updateBot(idx, t, dt) {
      const bst = botStates[idx];
      if (!t.alive) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }
      botCooldowns[idx] -= dt;

      // Danger check: incoming close bullet
      let dodge = false;
      for (const b of bullets) {
        if (b.owner === t.id && b.armTime > 0) continue;
        const d = dist(b.x, b.y, t.x, t.y);
        if (d < diff.dodgeRange) {
          const toTankX = t.x - b.x;
          const toTankY = t.y - b.y;
          const dot = (b.vx * toTankX + b.vy * toTankY) / (BULLET_SPEED * (d || 1));
          if (dot > 0.78) {
            dodge = true;
            break;
          }
        }
      }

      // Check aim line to closest alive opponent
      let bestTarget = null;
      let bestDist = Infinity;
      for (const other of tanks) {
        if (other.id === t.id || !other.alive) continue;
        const d = dist(t.x, t.y, other.x, other.y);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = other;
        }
      }

      let alignedShot = false;
      if (bestTarget && t.reload <= 0) {
        const targetAngle = Math.atan2(bestTarget.y - t.y, bestTarget.x - t.x);
        const ad = Math.abs(angleDiff(t.angle, targetAngle));
        if (ad < 0.14 + diff.aimSpread * 0.55) {
          const clear = raycastRects(
            t.x,
            t.y,
            Math.cos(t.angle),
            Math.sin(t.angle),
            bestDist,
            walls
          );
          if (clear >= bestDist - 24) {
            alignedShot = true;
          }
        }
      }

      const forwardWall = raycastRects(
        t.x,
        t.y,
        Math.cos(t.angle),
        Math.sin(t.angle),
        95,
        walls
      );

      let wantHold = false;
      if (alignedShot && botCooldowns[idx] <= 0 && Math.random() > diff.errorRate * 0.5) {
        // Tap briefly to shoot!
        wantHold = !bst.held;
        botCooldowns[idx] = diff.reaction * (0.8 + Math.random() * 0.5);
      } else if (dodge && forwardWall > 55) {
        wantHold = true;
      } else if (bestTarget && forwardWall > 80) {
        const targetAngle = Math.atan2(bestTarget.y - t.y, bestTarget.x - t.x);
        if (Math.abs(angleDiff(t.angle, targetAngle)) < 0.55 && bestDist > 180) {
          wantHold = true;
        }
      }

      // Opportunistically drive toward a nearby pickup if aligned
      for (const pk of pickups) {
        const pd = dist(t.x, t.y, pk.x, pk.y);
        const pa = Math.atan2(pk.y - t.y, pk.x - t.x);
        if (pd < 240 && Math.abs(angleDiff(t.angle, pa)) < 0.35 && forwardWall > 55) {
          wantHold = true;
        }
      }

      bst.setHeld(wantHold, dt);
      return bst.snapshot();
    }

    function concludeMatch() {
      if (finished) return;
      finished = true;
      const results = players.map((p) => ({
        id: p.id,
        score: roundWins[p.id],
        tiebreak: kills[p.id],
        statText: `${roundWins[p.id]} win${roundWins[p.id] === 1 ? "" : "s"} · ${kills[p.id]} KO`,
      }));
      finish(results);
    }

    return {
      init() {
        round = 1;
        startRound();
      },

      update(dt, inputs) {
        if (finished) return;

        if (roundEndDelay > 0) {
          roundEndDelay -= dt;
          if (roundEndDelay <= 0) {
            if (round >= TOTAL_ROUNDS) {
              concludeMatch();
            } else {
              round += 1;
              startRound();
            }
          }
          return;
        }

        roundTimer += dt;

        // Spawn power-ups periodically
        pickupTimer -= dt;
        if (pickupTimer <= 0 && pickups.length < 2) {
          pickupTimer = 6.5;
          for (let tries = 0; tries < 20; tries++) {
            const px = 160 + Math.random() * (ARENA_W - 320);
            const py = 120 + Math.random() * (ARENA_H - 240);
            const blocked = walls.some(
              (w) => px > w.x - 28 && px < w.x + w.w + 28 && py > w.y - 28 && py < w.y + w.h + 28
            );
            if (!blocked) {
              const type = POWER_TYPES[Math.floor(Math.random() * POWER_TYPES.length)];
              pickups.push({ x: px, y: py, r: 20, ...type, pulse: 0 });
              break;
            }
          }
        }

        // Update tanks
        tanks.forEach((t, idx) => {
          if (!t.alive) {
            controls.setPadProgress(t.id, 0);
            return;
          }
          const inp = t.isBot ? updateBot(idx, t, dt) : inputs[t.id];
          if (t.isBot) controls.pulseBotPad(t.id, inp.held);

          t.reload = Math.max(0, t.reload - dt);
          t.recoil = Math.max(0, t.recoil - dt * 28);
          t.tripleTimer = Math.max(0, t.tripleTimer - dt);
          t.turboTimer = Math.max(0, t.turboTimer - dt);

          const reloadReady = t.reload <= 0 ? 1 : 1 - t.reload / 0.55;
          controls.setPadProgress(t.id, reloadReady, t.tripleTimer > 0 ? "#f97316" : "#ffffff");

          if (inp.justPressed) {
            fireTank(t);
          }
          if (inp.justReleased) {
            t.spinDir *= -1;
          }

          if (inp.held) {
            const spd = t.turboTimer > 0 ? TANK_SPEED * 1.48 : TANK_SPEED;
            t.vx = Math.cos(t.angle) * spd;
            t.vy = Math.sin(t.angle) * spd;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            t.trackTimer += dt;
            if (t.trackTimer > 0.08) {
              t.trackTimer = 0;
              particles.trail(
                t.x - Math.cos(t.angle) * 16,
                t.y - Math.sin(t.angle) * 16,
                "rgba(110,85,60,0.28)",
                t.turboTimer > 0 ? 9 : 6,
                0.35
              );
            }
          } else {
            t.vx = 0;
            t.vy = 0;
            t.angle += t.spinDir * TURN_SPEED * dt;
          }

          for (const w of walls) resolveCircleRect(t, w, 0.1);
        });

        // Tank vs Tank separation
        for (let i = 0; i < tanks.length; i++) {
          for (let j = i + 1; j < tanks.length; j++) {
            if (tanks[i].alive && tanks[j].alive) resolveCircleCircle(tanks[i], tanks[j], 0.3);
          }
        }

        // Sudden death shrinking hazard zone
        if (roundTimer > 22) {
          const margin = clamp((roundTimer - 22) * 18, 0, 260);
          const left = WALL_PAD + margin;
          const right = ARENA_W - WALL_PAD - margin;
          const top = WALL_PAD + margin * 0.6;
          const bottom = ARENA_H - WALL_PAD - margin * 0.6;
          for (const t of tanks) {
            if (!t.alive) continue;
            if (t.x < left || t.x > right || t.y < top || t.y > bottom) {
              killTank(t, null);
            }
          }
        }

        // Pickups
        for (let i = pickups.length - 1; i >= 0; i--) {
          const pk = pickups[i];
          pk.pulse += dt * 4;
          let taken = false;
          for (const t of tanks) {
            if (!t.alive) continue;
            if (dist(t.x, t.y, pk.x, pk.y) < t.r + pk.r) {
              if (pk.kind === "triple") {
                t.tripleTimer = 7;
                floatText.add("3× SHOT!", pk.x, pk.y - 16, "#f97316", 24, 0.8);
              } else if (pk.kind === "shield") {
                t.shield = true;
                floatText.add("SHIELD!", pk.x, pk.y - 16, "#38bdf8", 24, 0.8);
              } else {
                t.turboTimer = 7;
                floatText.add("TURBO!", pk.x, pk.y - 16, "#eab308", 24, 0.8);
              }
              particles.ring(pk.x, pk.y, pk.color, 46, 0.32, 5);
              sound.ding();
              taken = true;
              break;
            }
          }
          if (taken) pickups.splice(i, 1);
        }

        // Bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.life -= dt;
          b.armTime = Math.max(0, b.armTime - dt);
          if (b.life <= 0) {
            bullets.splice(i, 1);
            continue;
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          let bounced = false;
          for (const w of walls) {
            const hit = resolveCircleRect(b, w, 1.0);
            if (hit) {
              b.bounces += 1;
              bounced = true;
              particles.spark(b.x, b.y, "#fde047", 5, 160);
              sound.bounce();
              break;
            }
          }
          if (bounced && b.bounces > MAX_BOUNCES) {
            particles.burst(b.x, b.y, b.color, 6, 120, 4, 0.25);
            bullets.splice(i, 1);
            continue;
          }

          let removed = false;
          for (const t of tanks) {
            if (!t.alive) continue;
            if (b.owner === t.id && b.armTime > 0) continue;
            if (dist(b.x, b.y, t.x, t.y) < b.r + t.r) {
              killTank(t, b.owner);
              removed = true;
              break;
            }
          }
          if (removed) bullets.splice(i, 1);
        }

        // Check round end
        const alive = tanks.filter((t) => t.alive);
        if (alive.length <= 1 || roundTimer >= ROUND_LIMIT) {
          if (alive.length === 1) {
            const winner = alive[0];
            roundWins[winner.id] += 1;
            floatText.add(`${winner.avatar} ${winner.displayName || winner.name} Wins Round!`, ARENA_W / 2, ARENA_H / 2 - 20, winner.color, 44, 1.5);
            particles.confetti(winner.x, winner.y, 28);
            sound.lap();
          } else {
            floatText.add("Draw Round!", ARENA_W / 2, ARENA_H / 2 - 20, "#fde047", 42, 1.4);
          }
          roundEndDelay = 1.6;
        }
      },

      render(ctx) {
        // Warm sandy tabletop arena floor
        ctx.fillStyle = "#e8d5b5";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        // Subtle tile pattern
        ctx.strokeStyle = "rgba(120, 88, 52, 0.09)";
        ctx.lineWidth = 2;
        for (let x = 0; x < ARENA_W; x += 60) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, ARENA_H);
          ctx.stroke();
        }
        for (let y = 0; y < ARENA_H; y += 60) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(ARENA_W, y);
          ctx.stroke();
        }

        // Sudden death shrinking hazard zone
        if (roundTimer > 22) {
          const margin = clamp((roundTimer - 22) * 18, 0, 260);
          const left = WALL_PAD + margin;
          const right = ARENA_W - WALL_PAD - margin;
          const top = WALL_PAD + margin * 0.6;
          const bottom = ARENA_H - WALL_PAD - margin * 0.6;
          ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
          ctx.fillRect(0, 0, ARENA_W, top);
          ctx.fillRect(0, bottom, ARENA_W, ARENA_H - bottom);
          ctx.fillRect(0, top, left, bottom - top);
          ctx.fillRect(right, top, ARENA_W - right, bottom - top);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 4;
          ctx.setLineDash([12, 8]);
          ctx.strokeRect(left, top, right - left, bottom - top);
          ctx.setLineDash([]);
        }

        // Walls (3D wooden/stone blocks)
        for (const w of walls) {
          ctx.fillStyle = "rgba(62, 40, 20, 0.25)";
          ctx.fillRect(w.x + 4, w.y + 6, w.w, w.h);
          ctx.fillStyle = "#6c584c";
          roundRect(ctx, w.x, w.y, w.w, w.h, 6);
          ctx.fill();
          ctx.fillStyle = "#8a7263";
          roundRect(ctx, w.x + 3, w.y + 3, Math.max(0, w.w - 6), Math.max(0, w.h - 10), 4);
          ctx.fill();
        }

        // Pickups
        for (const pk of pickups) {
          const s = 1 + Math.sin(pk.pulse) * 0.08;
          ctx.save();
          ctx.translate(pk.x, pk.y);
          ctx.scale(s, s);
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath();
          ctx.arc(2, 4, pk.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pk.color;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, pk.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#1d2433";
          ctx.font = '800 18px "Baloo 2", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(pk.label, 0, 1);
          ctx.restore();
        }

        // Bullets
        for (const b of bullets) {
          ctx.save();
          ctx.fillStyle = b.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fff7d6";
          ctx.beginPath();
          ctx.arc(b.x - 1.5, b.y - 1.5, b.r * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Tanks
        for (const t of tanks) {
          if (!t.alive) continue;
          ctx.save();
          ctx.translate(t.x, t.y);

          // Dotted aim guide
          ctx.save();
          ctx.rotate(t.angle);
          ctx.strokeStyle = t.color;
          ctx.globalAlpha = 0.32;
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(TANK_R + 14, 0);
          ctx.lineTo(TANK_R + 72, 0);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Ground shadow
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.beginPath();
          ctx.ellipse(3, 5, 24, 21, t.angle, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(t.angle);
          // Treads
          ctx.fillStyle = "#2b303a";
          roundRect(ctx, -21, -22, 42, 10, 4);
          ctx.fill();
          roundRect(ctx, -21, 12, 42, 10, 4);
          ctx.fill();
          // Hull
          ctx.fillStyle = t.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 3;
          roundRect(ctx, -18, -15, 36, 30, 8);
          ctx.fill();
          ctx.stroke();
          // Barrel
          ctx.fillStyle = t.dark;
          roundRect(ctx, 4 - t.recoil, -5, 26, 10, 4);
          ctx.fill();
          ctx.stroke();
          // Turret dome
          ctx.fillStyle = "#fffdf8";
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (t.shield) {
            ctx.save();
            ctx.strokeStyle = "#38bdf8";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(t.x, t.y, TANK_R + 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        // HUD
        drawScorePills(ctx, players, (p) => `★ ${roundWins[p.id]}`, 24);
        drawHudBadge(
          ctx,
          roundTimer > 22 ? `Round ${round}/${TOTAL_ROUNDS} · SHRINK!` : `Round ${round}/${TOTAL_ROUNDS}`,
          ARENA_W / 2,
          ARENA_H - 22,
          roundTimer > 22 ? "#dc2626" : "rgba(29,36,51,0.78)"
        );
      },

      destroy() {},
    };
  },
};

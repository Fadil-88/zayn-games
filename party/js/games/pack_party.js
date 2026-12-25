import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  angleDiff,
  roundRect,
  drawHudBadge,
  drawScorePills,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2;

// ---------------------------------------------------------------------------
// 1. Knife Throw
// ---------------------------------------------------------------------------
const knife = {
  id: "knife",
  name: "Knife Throw",
  tagline: "Stick knives into the spinning log — avoid hitting stuck blades!",
  controlHint: "Tap to throw",
  accent: "#b45309",
  category: "party",
  padLabel: "THROW!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="30" r="18" fill="#d97706" stroke="#451a03" stroke-width="5"/>
    <circle cx="32" cy="30" r="10" fill="none" stroke="#92400e" stroke-width="2.5"/>
    <path d="M32 38L32 58" stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 32;
    const LOG_R = 112;
    let logAngle = 0;
    let stuck = []; // { ang, owner, color }
    let apples = [0, Math.PI];
    let flying = [];
    let throwers = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; logAngle = 0; stuck = []; flying = []; apples = [0, Math.PI];
        botStates = players.map(() => new ButtonState());
        throwers = players.map((p, idx) => {
          const base = (idx / players.length) * Math.PI * 2 + Math.PI / 4;
          controls.setPadEliminated(p.id, false);
          return { ...p, ang: base, x: CX + Math.cos(base) * 265, y: CY + Math.sin(base) * 230, score: 0, stun: 0, cd: 0.25 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        logAngle += (1.65 + Math.sin(elapsed * 0.9) * 0.95) * dt;

        throwers.forEach((t, idx) => {
          t.stun = Math.max(0, t.stun - dt);
          t.cd = Math.max(0, t.cd - dt);
          let inp;
          if (t.isBot) {
            const bst = botStates[idx];
            const hitAng = t.ang - logAngle;
            const clear = stuck.every((k) => Math.abs(angleDiff(k.ang, hitAng)) > 0.34);
            bst.setHeld(t.stun <= 0 && t.cd <= 0 && clear && Math.random() < diff.skill * 0.45 && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(t.id, inp.held);
          } else {
            inp = inputs[t.id];
          }
          if (inp.justPressed && t.stun <= 0 && t.cd <= 0) {
            t.cd = 0.35;
            const a = Math.atan2(CY - t.y, CX - t.x);
            flying.push({ x: t.x, y: t.y, vx: Math.cos(a) * 680, vy: Math.sin(a) * 680, owner: t.id, color: t.color, hitAng: t.ang });
            sound.shoot();
          }
          controls.setPadProgress(t.id, t.stun > 0 ? 1 : t.cd <= 0 ? 1 : 0, t.stun > 0 ? "#ef4444" : "#fde047");
        });

        for (let i = flying.length - 1; i >= 0; i--) {
          const k = flying[i];
          k.x += k.vx * dt; k.y += k.vy * dt;
          if (dist(k.x, k.y, CX, CY) <= LOG_R + 12) {
            const relAng = Math.atan2(k.y - CY, k.x - CX) - logAngle;
            const collided = stuck.some((s) => Math.abs(angleDiff(s.ang, relAng)) < 0.24);
            const th = throwers.find((t) => t.id === k.owner);
            if (collided) {
              if (th) th.stun = 0.75;
              particles.spark(k.x, k.y, "#fde047", 10, 220);
              sound.zap(); shake(6, 0.14);
            } else {
              stuck.push({ ang: relAng, owner: k.owner, color: k.color });
              let pts = 1;
              for (let ai = apples.length - 1; ai >= 0; ai--) {
                if (Math.abs(angleDiff(apples[ai], relAng)) < 0.34) {
                  pts += 2; apples.splice(ai, 1); apples.push(Math.random() * Math.PI * 2);
                  floatText.add("+3🍎", k.x, k.y - 16, "#ef4444", 26, 0.8);
                }
              }
              if (th) th.score += pts;
              particles.burst(k.x, k.y, "#fde047", 6, 140, 4, 0.3);
              sound.bump(0.6);
            }
            flying.splice(i, 1);
          }
        }
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const t = throwers.find((x) => x.id === p.id);
            return { id: p.id, score: t.score, tiebreak: 0, statText: `${t.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        // Stuck knives
        for (const k of stuck) {
          const a = k.ang + logAngle;
          ctx.save(); ctx.translate(CX + Math.cos(a) * LOG_R, CY + Math.sin(a) * LOG_R); ctx.rotate(a);
          ctx.fillStyle = "#cbd5e1"; ctx.fillRect(-10, -4, 24, 8);
          ctx.fillStyle = k.color; ctx.fillRect(14, -7, 26, 14);
          ctx.restore();
        }
        // Apples
        for (const aa of apples) {
          const a = aa + logAngle;
          ctx.font = "36px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("🍎", CX + Math.cos(a) * (LOG_R + 20), CY + Math.sin(a) * (LOG_R + 20));
        }
        // Log
        ctx.fillStyle = "#92400e"; ctx.strokeStyle = "#451a03"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(CX, CY, LOG_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#b45309"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(CX, CY, LOG_R * 0.65, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(CX, CY, LOG_R * 0.3, 0, Math.PI * 2); ctx.stroke();

        for (const k of flying) {
          ctx.fillStyle = k.color; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(k.x, k.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        for (const t of throwers) {
          drawTeamAura(ctx, t.x, t.y, 32, t);
          ctx.fillStyle = t.stun > 0 ? "#94a3b8" : t.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(t.x, t.y, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "30px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(t.avatar, t.x, t.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🔪 ${throwers.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Hungry Pigeons
// ---------------------------------------------------------------------------
const pigeons = {
  id: "pigeons",
  name: "Hungry Pigeons",
  tagline: "Peck golden crumbs & croissants — dodge the green rotten ones!",
  controlHint: "Tap to peck forward",
  accent: "#f59e0b",
  category: "party",
  padLabel: "PECK!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="36" r="18" fill="#cbd5e1" stroke="#334155" stroke-width="4"/>
    <path d="M46 32L58 35L46 40Z" fill="#f59e0b"/>
    <circle cx="38" cy="30" r="3.5" fill="#111"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 32;
    let birds = [];
    let crumbs = [];
    let spawnT = 0.4;
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; crumbs = []; spawnT = 0.4;
        botStates = players.map(() => new ButtonState());
        birds = players.map((p, idx) => {
          const ang = (idx / players.length) * Math.PI * 2 + Math.PI / 4;
          controls.setPadEliminated(p.id, false);
          return { ...p, ang, x: CX + Math.cos(ang) * 200, y: CY + Math.sin(ang) * 200, lunge: 0, score: 0, dizzy: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        spawnT -= dt;
        if (spawnT <= 0 && crumbs.length < 12) {
          spawnT = 0.65;
          const r = Math.random();
          const kind = r < 0.2 ? "bad" : r < 0.36 ? "gold" : "good";
          const a = Math.random() * Math.PI * 2;
          crumbs.push({ x: CX + Math.cos(a) * (40 + Math.random() * 115), y: CY + Math.sin(a) * (40 + Math.random() * 115), kind, life: 5 });
        }
        crumbs = crumbs.filter((c) => { c.life -= dt; return c.life > 0; });

        birds.forEach((b, idx) => {
          b.dizzy = Math.max(0, b.dizzy - dt);
          b.lunge = Math.max(0, b.lunge - dt * 5);
          b.ang += (b.dizzy > 0 ? 0.5 : 2.15) * dt;
          let inp;
          if (b.isBot) {
            const bst = botStates[idx];
            const good = crumbs.some((c) => c.kind !== "bad" && dist(CX + Math.cos(b.ang) * 110, CY + Math.sin(b.ang) * 110, c.x, c.y) < 42);
            bst.setHeld(b.dizzy <= 0 && b.lunge <= 0.1 && good && Math.random() < diff.skill && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(b.id, inp.held);
          } else {
            inp = inputs[b.id];
          }
          if (inp.justPressed && b.dizzy <= 0 && b.lunge <= 0.15) {
            b.lunge = 1;
            const px = CX + Math.cos(b.ang) * 105;
            const py = CY + Math.sin(b.ang) * 105;
            sound.click();
            for (let i = crumbs.length - 1; i >= 0; i--) {
              if (dist(px, py, crumbs[i].x, crumbs[i].y) < 62) {
                const c = crumbs[i];
                if (c.kind === "bad") { b.score = Math.max(0, b.score - 1); b.dizzy = 1.0; sound.zap(); floatText.add("YUCK!", c.x, c.y, "#22c55e", 22, 0.7); }
                else { const pts = c.kind === "gold" ? 3 : 1; b.score += pts; sound.eat(); floatText.add(`+${pts}`, c.x, c.y, "#facc15", 22, 0.65); }
                crumbs.splice(i, 1);
                break;
              }
            }
          }
          const rad = 210 - b.lunge * 105;
          b.x = CX + Math.cos(b.ang) * rad;
          b.y = CY + Math.sin(b.ang) * rad;
          controls.setPadProgress(b.id, b.dizzy > 0 ? 1 : 0, "#ef4444");
        });

        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const b = birds.find((x) => x.id === p.id);
            return { id: p.id, score: b.score, tiebreak: 0, statText: `${b.score} crumbs` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#e7e5e4"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#fffbeb"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(CX, CY, 165, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (const c of crumbs) {
          ctx.font = c.kind === "gold" ? "38px sans-serif" : "32px sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(c.kind === "bad" ? "🤢" : c.kind === "gold" ? "🥐" : "🍞", c.x, c.y);
        }
        for (const b of birds) {
          drawTeamAura(ctx, b.x, b.y, 33, b);
          ctx.fillStyle = b.dizzy > 0 ? "#86efac" : b.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(b.x, b.y, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "31px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(b.avatar, b.x, b.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🍞 ${birds.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 3. Sushi Stacker
// ---------------------------------------------------------------------------
const sushi = {
  id: "sushi",
  name: "Sushi Stacker",
  tagline: "Drop swinging sushi rolls onto your plate to build the tallest stack!",
  controlHint: "Tap to drop",
  accent: "#f43f5e",
  category: "party",
  padLabel: "DROP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="28" width="40" height="22" rx="10" fill="#fff" stroke="#1e293b" stroke-width="4"/>
    <ellipse cx="32" cy="28" rx="18" ry="8" fill="#fb7185" stroke="#881337" stroke-width="3"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 32;
    let lanes = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        const laneW = (ARENA_W - 160) / players.length;
        lanes = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, cx: 80 + laneW * idx + laneW / 2, swingX: 0, phase: idx * 1.1, stack: 0, score: 0, dropCd: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        lanes.forEach((l, idx) => {
          l.dropCd = Math.max(0, l.dropCd - dt);
          l.phase += (2.4 + l.stack * 0.14) * dt;
          l.swingX = Math.sin(l.phase) * 78;
          let inp;
          if (l.isBot) {
            const bst = botStates[idx];
            const good = Math.abs(l.swingX) < 16 + (1 - diff.skill) * 28;
            bst.setHeld(l.dropCd <= 0 && good && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(l.id, inp.held);
          } else {
            inp = inputs[l.id];
          }
          if (inp.justPressed && l.dropCd <= 0) {
            l.dropCd = 0.45;
            const err = Math.abs(l.swingX);
            if (err < 20) {
              l.stack += 1; l.score += 2;
              floatText.add("PERFECT! +2", l.cx, 260, "#fde047", 24, 0.7);
              sound.ding();
            } else if (err < 52) {
              l.stack += 1; l.score += 1;
              sound.eat();
            } else {
              l.stack = Math.max(0, l.stack - 1);
              floatText.add("MISS!", l.cx, 260, "#ef4444", 24, 0.7);
              sound.zap();
            }
          }
          controls.setPadProgress(l.id, l.dropCd <= 0 ? 1 : 0, l.color);
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const l = lanes.find((x) => x.id === p.id);
            return { id: p.id, score: l.score, tiebreak: l.stack, statText: `${l.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fff1f2"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (const l of lanes) {
          const baseY = ARENA_H - 108;
          ctx.fillStyle = "#cbd5e1";
          roundRect(ctx, l.cx - 72, baseY, 144, 18, 9); ctx.fill();
          const vis = Math.min(12, l.stack);
          for (let i = 0; i < vis; i++) {
            ctx.fillStyle = i % 2 === 0 ? "#fb7185" : "#fff";
            ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 3;
            roundRect(ctx, l.cx - 44, baseY - 25 - i * 25, 88, 22, 7); ctx.fill(); ctx.stroke();
          }
          // Swinging sushi roll
          drawTeamAura(ctx, l.cx + l.swingX, 163, 28, l);
          ctx.fillStyle = l.color; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 3.5;
          roundRect(ctx, l.cx + l.swingX - 42, 146, 84, 34, 11); ctx.fill(); ctx.stroke();
          ctx.font = "30px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("🍣", l.cx + l.swingX, 164);
        }
        drawScorePills(ctx, players, (p) => `🍣 ${lanes.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 4. Croc Snap
// ---------------------------------------------------------------------------
const croc = {
  id: "croc",
  name: "Croc Snap",
  tagline: "Hold to grab gems from the croc's jaws — pull out before CHOMP!",
  controlHint: "Hold to grab · Release before snap",
  accent: "#16a34a",
  category: "party",
  padLabel: "GRAB GEMS",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="18" width="48" height="28" rx="14" fill="#22c55e" stroke="#14532d" stroke-width="4"/>
    <path d="M18 32L24 24L30 32L36 24L42 32" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    let crocState = "open"; // open | warn | snap
    let crocTimer = 2.6;
    let hands = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; crocState = "open"; crocTimer = 2.4;
        botStates = players.map(() => new ButtonState());
        hands = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 220 + idx * ((ARENA_W - 440) / Math.max(1, players.length - 1)), score: 0, tick: 0, stun: 0, reach: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        crocTimer -= dt;
        if (crocTimer <= 0) {
          if (crocState === "open") { crocState = "warn"; crocTimer = 0.72; sound.countdown(false); }
          else if (crocState === "warn") {
            crocState = "snap"; crocTimer = 0.85; sound.explode(); shake(10, 0.22);
            hands.forEach((h) => {
              if (h.reach > 0.35) {
                h.score = Math.max(0, h.score - 3); h.stun = 1.2;
                floatText.add("CHOMP! -3", h.x, CY, "#ef4444", 26, 0.9);
              }
            });
          } else {
            crocState = "open"; crocTimer = 1.8 + Math.random() * 1.9;
          }
        }
        hands.forEach((h, idx) => {
          h.stun = Math.max(0, h.stun - dt);
          let inp;
          if (h.isBot) {
            const bst = botStates[idx];
            const want = crocState === "open" && h.stun <= 0;
            bst.setHeld(want || (crocState === "warn" && Math.random() < diff.errorRate * 0.2), dt);
            inp = bst.snapshot();
            controls.pulseBotPad(h.id, inp.held);
          } else {
            inp = inputs[h.id];
          }
          const target = inp.held && h.stun <= 0 ? 1 : 0;
          h.reach += (target - h.reach) * Math.min(1, dt * 12);
          if (crocState === "open" && h.reach > 0.65) {
            h.tick += dt;
            if (h.tick >= 0.42) {
              h.tick = 0; h.score += 1; sound.eat();
              floatText.add("+1💎", h.x, CY - 30, "#fde047", 22, 0.55);
            }
          } else {
            h.tick = 0;
          }
          controls.setPadProgress(h.id, h.reach, crocState === "warn" ? "#ef4444" : "#facc15");
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const h = hands.find((x) => x.id === p.id);
            return { id: p.id, score: h.score, tiebreak: 0, statText: `${h.score} gems` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#dcfce7"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        // Croc head & jaws
        const mouthOpen = crocState === "snap" ? 18 : crocState === "warn" ? 78 : 112;
        roundRect(ctx, CX - 260, CY - 150, 520, 300, 70);
        ctx.fillStyle = crocState === "warn" ? "#dc2626" : "#15803d"; ctx.fill();
        ctx.fillStyle = "#450a0a";
        roundRect(ctx, CX - 210, CY - mouthOpen, 420, mouthOpen * 2, 40); ctx.fill();
        ctx.font = "60px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(crocState === "snap" ? "🦷😬🦷" : "💎💎💎", CX, CY);
        drawHudBadge(ctx, crocState === "snap" ? "SNAP!" : crocState === "warn" ? "WATCH OUT!" : "GRAB!", CX, 108, crocState === "open" ? "#16a34a" : "#dc2626");
        for (const h of hands) {
          const hy = ARENA_H - 90 - h.reach * 235;
          ctx.strokeStyle = h.color; ctx.lineWidth = 26; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(h.x, ARENA_H - 40); ctx.lineTo(h.x, hy); ctx.stroke();
          drawTeamAura(ctx, h.x, hy, 33, h);
          ctx.fillStyle = h.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(h.x, hy, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "31px sans-serif"; ctx.fillText(h.avatar, h.x, hy + 1);
        }
        drawScorePills(ctx, players, (p) => `💎 ${hands.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 5. Falling Floor
// ---------------------------------------------------------------------------
const floor = {
  id: "floor",
  name: "Falling Floor",
  tagline: "Reach the glowing safe symbol before the rest drops into lava!",
  controlHint: "Hold to sprint · Release turns",
  accent: "#f97316",
  category: "party",
  teamScoring: "placement",
  padLabel: "SPRINT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="8" width="21" height="21" rx="4" fill="#ef4444"/>
    <rect x="35" y="8" width="21" height="21" rx="4" fill="#facc15"/>
    <rect x="8" y="35" width="21" height="21" rx="4" fill="#2563eb"/>
    <rect x="35" y="35" width="21" height="21" rx="4" fill="#10b981"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const SYMS = ["⭐", "🍎", "⚡", "💎"];
    const COLS = ["#fef08a", "#fecaca", "#bae6fd", "#bbf7d0"];
    const OX = 280, OY = 100, CW = 160, CH = 128;
    const MAX_ROUNDS = 6;
    let grid = [];
    let targetSym = 0;
    let phase = "warn"; // warn | drop
    let timer = 3.0;
    let round = 1;
    let runners = [];
    let finished = false;
    let botStates = [];

    function setupRound() {
      grid = Array.from({ length: 16 }, () => Math.floor(Math.random() * 4));
      targetSym = Math.floor(Math.random() * 4);
      grid[Math.floor(Math.random() * 16)] = targetSym;
      phase = "warn"; timer = 2.8;
    }

    return {
      init() {
        round = 1; setupRound();
        botStates = players.map(() => new ButtonState());
        runners = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: OX + 160 + (idx % 2) * 320, y: OY + 130 + Math.floor(idx / 2) * 240, a: 0, spinDir: idx % 2 === 0 ? 1 : -1, alive: true, score: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        timer -= dt;
        runners.forEach((r, idx) => {
          if (!r.alive) return;
          let inp;
          if (r.isBot) {
            const bst = botStates[idx];
            // Find nearest safe tile
            let best = null, bd = Infinity;
            for (let i = 0; i < 16; i++) {
              if (grid[i] !== targetSym) continue;
              const tx = OX + (i % 4) * CW + CW / 2;
              const ty = OY + Math.floor(i / 4) * CH + CH / 2;
              const d = dist(r.x, r.y, tx, ty);
              if (d < bd) { bd = d; best = { x: tx, y: ty }; }
            }
            const ad = best ? Math.abs(angleDiff(r.a, Math.atan2(best.y - r.y, best.x - r.x))) : 1;
            bst.setHeld(best && bd > 28 && ad < 0.35 + (1 - diff.skill) * 0.25, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(r.id, inp.held);
          } else {
            inp = inputs[r.id];
          }
          if (inp.justReleased) r.spinDir *= -1;
          if (inp.held) { r.x = clamp(r.x + Math.cos(r.a) * 290 * dt, OX + 20, OX + CW * 4 - 20); r.y = clamp(r.y + Math.sin(r.a) * 290 * dt, OY + 20, OY + CH * 4 - 20); }
          else r.a += r.spinDir * 3.1 * dt;
        });

        if (timer <= 0) {
          if (phase === "warn") {
            phase = "drop"; timer = 1.25;
            sound.explode();
            runners.forEach((r) => {
              if (!r.alive) return;
              const gx = clamp(Math.floor((r.x - OX) / CW), 0, 3);
              const gy = clamp(Math.floor((r.y - OY) / CH), 0, 3);
              if (grid[gy * 4 + gx] !== targetSym) {
                r.alive = false; controls.setPadEliminated(r.id, true);
                floatText.add("FELL!", r.x, r.y - 16, "#ef4444", 26, 0.8);
              } else {
                r.score += 1;
              }
            });
          } else {
            const alive = runners.filter((r) => r.alive);
            if (alive.length <= 1 || round >= MAX_ROUNDS) {
              finished = true;
              finish(players.map((p) => {
                const r = runners.find((x) => x.id === p.id);
                return { id: p.id, score: r.score + (r.alive ? 10 : 0), tiebreak: r.score, statText: `${r.score} saved` };
              }));
            } else {
              round += 1; setupRound();
            }
          }
        }
      },
      render(ctx) {
        ctx.fillStyle = "#dc2626"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (let i = 0; i < 16; i++) {
          const x = OX + (i % 4) * CW;
          const y = OY + Math.floor(i / 4) * CH;
          if (phase === "drop" && grid[i] !== targetSym) continue;
          ctx.fillStyle = COLS[grid[i]]; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 4;
          roundRect(ctx, x + 4, y + 4, CW - 8, CH - 8, 12); ctx.fill(); ctx.stroke();
          ctx.font = "56px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(SYMS[grid[i]], x + CW / 2, y + CH / 2);
        }
        for (const r of runners) {
          if (!r.alive) continue;
          drawTeamAura(ctx, r.x, r.y, 30, r);
          ctx.fillStyle = r.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(r.x, r.y, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "28px sans-serif"; ctx.fillText(r.avatar, r.x, r.y + 1);
        }
        drawScorePills(ctx, players, (p) => `★ ${runners.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `SAFE: ${SYMS[targetSym]} · Round ${round}/${MAX_ROUNDS}`, CX, ARENA_H - 28, phase === "warn" ? "#1d2433" : "#16a34a");
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 6. Fish Slap Grab
// ---------------------------------------------------------------------------
const handgrab = {
  id: "handgrab",
  name: "Fish Slap Grab",
  tagline: "Tap first to grab golden sushi & fish — skip the spiky bombs!",
  controlHint: "Tap to grab plate",
  accent: "#fb7185",
  category: "party",
  padLabel: "SLAP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="34" r="22" fill="#ffe4e6" stroke="#881337" stroke-width="4"/>
    <ellipse cx="32" cy="34" rx="13" ry="8" fill="#fb7185"/>
    <polygon points="44,34 52,27 52,41" fill="#fb7185"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 32;
    let item = { kind: "fish", emoji: "🐟", val: 2 };
    let itemTimer = 1.6;
    let locked = false;
    let hands = [];
    let elapsed = 0;
    let finished = false;
    let botReact = {};

    function nextItem() {
      const r = Math.random();
      if (r < 0.25) item = { kind: "bomb", emoji: "💣", val: -2 };
      else if (r < 0.45) item = { kind: "gold", emoji: "🍣", val: 4 };
      else item = { kind: "fish", emoji: "🐟", val: 2 };
      itemTimer = 1.3 + Math.random() * 0.9;
      locked = false;
      players.forEach((p) => { botReact[p.id] = diff.reaction + Math.random() * 0.35; });
    }

    return {
      init() {
        elapsed = 0; nextItem();
        hands = players.map((p, idx) => {
          const a = (idx / players.length) * Math.PI * 2 + Math.PI / 4;
          controls.setPadEliminated(p.id, false);
          return { ...p, a, reach: 0, score: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        itemTimer -= dt;
        if (itemTimer <= 0) nextItem();
        hands.forEach((h) => {
          h.reach = Math.max(0, h.reach - dt * 3.5);
          let pressed = false;
          if (h.isBot) {
            if (!locked) {
              botReact[h.id] -= dt;
              if (botReact[h.id] <= 0 && (item.val > 0 || Math.random() < diff.errorRate * 0.4)) pressed = true;
            }
            controls.pulseBotPad(h.id, pressed);
          } else {
            pressed = inputs[h.id].justPressed;
          }
          if (pressed && !locked) {
            locked = true; h.reach = 1;
            h.score = Math.max(0, h.score + item.val);
            floatText.add(`${item.val > 0 ? "+" : ""}${item.val} ${item.emoji}`, CX, CY - 34, item.val > 0 ? "#fde047" : "#ef4444", 34, 0.85);
            if (item.val > 0) sound.goal(); else sound.explode();
            itemTimer = 0.65;
          }
          controls.setPadProgress(h.id, h.reach, h.color);
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const h = hands.find((x) => x.id === p.id);
            return { id: p.id, score: h.score, tiebreak: 0, statText: `${h.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fef2f2"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.arc(CX, CY, 132, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = "106px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(item.emoji, CX, CY + 4);
        for (const h of hands) {
          const d = 235 - h.reach * 155;
          const hx = CX + Math.cos(h.a) * d;
          const hy = CY + Math.sin(h.a) * d;
          ctx.strokeStyle = h.color; ctx.lineWidth = 22; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(CX + Math.cos(h.a) * 265, CY + Math.sin(h.a) * 265); ctx.lineTo(hx, hy); ctx.stroke();
          drawTeamAura(ctx, hx, hy, 33, h);
          ctx.fillStyle = h.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(hx, hy, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "31px sans-serif"; ctx.fillText(h.avatar, hx, hy + 1);
        }
        drawScorePills(ctx, players, (p) => `🐟 ${hands.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 7. Hamster Wheel
// ---------------------------------------------------------------------------
const hamster = {
  id: "hamster",
  name: "Hamster Wheel",
  tagline: "Jump rolling hurdles inside the giant spinning hamster wheel!",
  controlHint: "Tap to jump",
  accent: "#d97706",
  category: "party",
  padLabel: "JUMP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#fef3c7" stroke="#b45309" stroke-width="6"/>
    <circle cx="32" cy="40" r="10" fill="#fb923c" stroke="#78350f" stroke-width="3"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, shake, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 32;
    let runners = [];
    let hurdles = [];
    let spawnT = 1.1;
    let elapsed = 0;
    let wheelAngle = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; hurdles = []; spawnT = 1.1; wheelAngle = 0;
        botStates = players.map(() => new ButtonState());
        runners = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 250 + idx * 140, y: 0, vy: 0, grounded: true, score: 0, hitCd: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        wheelAngle += 1.9 * dt;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 1.2 + Math.random() * 0.65;
          hurdles.push({ x: ARENA_W + 40, hit: new Set() });
        }
        hurdles.forEach((h) => { h.x -= 360 * dt; });
        hurdles = hurdles.filter((h) => h.x > -60);

        runners.forEach((r, idx) => {
          r.hitCd = Math.max(0, r.hitCd - dt);
          let inp;
          if (r.isBot) {
            const bst = botStates[idx];
            const near = hurdles.some((h) => h.x > r.x + 10 && h.x < r.x + 115 && Math.random() > diff.errorRate * 0.15);
            bst.setHeld(near && r.grounded, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(r.id, inp.held);
          } else {
            inp = inputs[r.id];
          }
          if (inp.justPressed && r.grounded) { r.vy = -520; r.grounded = false; sound.launch(); }
          r.vy += 1380 * dt;
          r.y += r.vy * dt;
          if (r.y >= 0) { r.y = 0; r.vy = 0; r.grounded = true; }
          r.score += dt * 2;
          for (const h of hurdles) {
            if (!h.hit.has(r.id) && Math.abs(h.x - r.x) < 28 && -r.y < 36) {
              h.hit.add(r.id); r.score = Math.max(0, r.score - 4); r.hitCd = 0.6; sound.bump(0.7); shake(4, 0.1);
            }
          }
          controls.setPadProgress(r.id, r.grounded ? 1 : 0, r.color);
        });

        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const r = runners.find((x) => x.id === p.id);
            return { id: p.id, score: Math.round(r.score), tiebreak: 0, statText: `${Math.round(r.score)} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fde68a"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        // Giant spinning wheel silhouette
        ctx.save(); ctx.translate(CX, CY + 20); ctx.rotate(wheelAngle);
        ctx.strokeStyle = "rgba(146,64,14,0.22)"; ctx.lineWidth = 28;
        ctx.beginPath(); ctx.arc(0, 0, 260, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 260, Math.sin(a) * 260); ctx.stroke();
        }
        ctx.restore();
        const groundY = ARENA_H - 135;
        ctx.fillStyle = "#b45309"; ctx.fillRect(0, groundY, ARENA_W, 135);
        for (const h of hurdles) {
          ctx.fillStyle = "#78350f"; roundRect(ctx, h.x - 18, groundY - 50, 36, 50, 7); ctx.fill();
        }
        for (const r of runners) {
          drawTeamAura(ctx, r.x, groundY - 34 + r.y, 34, r);
          ctx.fillStyle = r.hitCd > 0 ? "#ef4444" : r.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(r.x, groundY - 34 + r.y, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "32px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(r.avatar, r.x, groundY - 33 + r.y);
        }
        drawScorePills(ctx, players, (p) => `🐹 ${Math.round(runners.find((x) => x.id === p.id).score)}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

export const PARTY_GAMES = [knife, pigeons, sushi, croc, floor, handgrab, hamster];

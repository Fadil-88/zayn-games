import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  roundRect,
  drawHudBadge,
  drawScorePills,
  drawTeamAura,
  drawStar,
} from "../engine.js";
import { DIFFICULTY_PARAMS } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2;

// ---------------------------------------------------------------------------
// 1. Gravity Run
// ---------------------------------------------------------------------------
const gravrun = {
  id: "gravrun",
  name: "Gravity Run",
  tagline: "Tap to flip gravity between floor and ceiling — dodge the neon barriers!",
  controlHint: "Tap to flip gravity",
  accent: "#8b5cf6",
  category: "racing",
  teamScoring: "placement",
  padLabel: "FLIP",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="8" width="48" height="48" rx="12" fill="#1e1b4b"/>
    <path d="M32 14L42 26H35V38H42L32 50L22 38H29V26H22L32 14Z" fill="#a78bfa"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, shake, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    let runners = [];
    let obstacles = [];
    let spawnT = 1.0;
    let elapsed = 0;
    let deathOrder = 0;
    let finished = false;
    let botStates = [];

    function laneBounds(idx) {
      const top = 74;
      const laneH = (ARENA_H - 134) / players.length;
      return { y0: top + idx * laneH, y1: top + (idx + 1) * laneH - 8, h: laneH - 8 };
    }

    return {
      init() {
        elapsed = 0; deathOrder = 0; obstacles = []; spawnT = 1.0;
        botStates = players.map(() => new ButtonState());
        runners = players.map((p, idx) => {
          const lb = laneBounds(idx);
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 200, y: lb.y1 - 18, grav: 1, alive: true, score: 0, deathRank: 99 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        const speed = 340 + elapsed * 14;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = clamp(1.3 - elapsed * 0.025, 0.62, 1.3);
          obstacles.push({ x: ARENA_W + 40, side: Math.random() < 0.5 ? -1 : 1, w: 38 });
        }
        obstacles.forEach((o) => { o.x -= speed * dt; });
        obstacles = obstacles.filter((o) => o.x > -60);

        runners.forEach((r, idx) => {
          if (!r.alive) return;
          const lb = laneBounds(idx);
          let inp;
          if (r.isBot) {
            const bst = botStates[idx];
            const incoming = obstacles.find((o) => o.x > r.x - 10 && o.x < r.x + 155);
            const wantFlip = incoming && incoming.side === r.grav && Math.random() > diff.errorRate * 0.1;
            bst.setHeld(Boolean(wantFlip && !bst.held), dt);
            inp = bst.snapshot();
            controls.pulseBotPad(r.id, inp.held);
          } else {
            inp = inputs[r.id];
          }
          if (inp.justPressed) { r.grav *= -1; sound.launch(); }
          r.y += r.grav * 740 * dt;
          r.y = clamp(r.y, lb.y0 + 18, lb.y1 - 18);
          r.score += dt * 10;

          for (const o of obstacles) {
            if (Math.abs(o.x - r.x) < 28) {
              const hitTop = o.side === -1 && r.y < lb.y0 + lb.h * 0.52;
              const hitBot = o.side === 1 && r.y > lb.y1 - lb.h * 0.52;
              if (hitTop || hitBot) {
                r.alive = false; deathOrder += 1; r.deathRank = deathOrder;
                controls.setPadEliminated(r.id, true);
                particles.burst(r.x, r.y, r.color, 14, 220, 6, 0.45);
                sound.zap(); shake(5, 0.12);
                break;
              }
            }
          }
          controls.setPadProgress(r.id, elapsed / MAX_TIME, "#a78bfa");
        });

        const alive = runners.filter((r) => r.alive);
        if (alive.length <= 1 || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const r = runners.find((x) => x.id === p.id);
            const sc = Math.round(r.score) + (r.alive ? 500 : r.deathRank * 50);
            return { id: p.id, score: sc, tiebreak: r.score, statText: `${Math.round(r.score)}m${r.alive ? " · Alive" : ""}` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        runners.forEach((r, idx) => {
          const lb = laneBounds(idx);
          ctx.fillStyle = "#1e293b"; ctx.fillRect(0, lb.y0, ARENA_W, lb.h);
          ctx.fillStyle = "#6366f1"; ctx.fillRect(0, lb.y0, ARENA_W, 4); ctx.fillRect(0, lb.y1 - 4, ARENA_W, 4);
          for (const o of obstacles) {
            ctx.fillStyle = "#f43f5e";
            const oh = lb.h * 0.48;
            ctx.fillRect(o.x - o.w / 2, o.side === -1 ? lb.y0 : lb.y1 - oh, o.w, oh);
          }
          if (r.alive) {
            drawTeamAura(ctx, r.x, r.y, 24, r);
            ctx.fillStyle = r.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(r.x, r.y, 23, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.font = "25px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(r.avatar, r.x, r.y + 1);
          }
        });
        drawScorePills(ctx, players, (p) => { const r = runners.find((x) => x.id === p.id); return r.alive ? `${Math.round(r.score)}m` : "OUT"; }, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Slot Cars
// ---------------------------------------------------------------------------
const slotcars = {
  id: "slotcars",
  name: "Slot Cars",
  tagline: "Hold for full speed — let off on red corners or you'll spin out!",
  controlHint: "Hold to race · Release on turns",
  accent: "#ef4444",
  category: "racing",
  teamScoring: "placement",
  padLabel: "GAS!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="16" width="48" height="32" rx="16" fill="none" stroke="#334155" stroke-width="8"/>
    <rect x="8" y="16" width="48" height="32" rx="16" fill="none" stroke="#facc15" stroke-width="2" stroke-dasharray="6 6"/>
    <circle cx="48" cy="24" r="6" fill="#ef4444"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const LAPS = 4;
    const MAX_TIME = 38;
    let cars = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    function posOnTrack(t, laneOffset) {
      const a = t * Math.PI * 2;
      const rx = 435 - laneOffset * 38;
      const ry = 235 - laneOffset * 28;
      return { x: CX + Math.cos(a) * rx, y: CY + 10 + Math.sin(a) * ry, a: a + Math.PI / 2, isCurve: Math.abs(Math.cos(a)) > 0.72 };
    }

    return {
      init() {
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        cars = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, lane: idx, prog: 0, speed: 0, spinTimer: 0, doneAt: null };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        cars.forEach((c, idx) => {
          if (c.doneAt !== null) return;
          const pos = posOnTrack(c.prog, c.lane);
          let inp;
          if (c.isBot) {
            const bst = botStates[idx];
            const safeSpeed = pos.isCurve ? 0.25 + diff.skill * 0.08 : 0.45;
            bst.setHeld(c.spinTimer <= 0 && c.speed < safeSpeed, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(c.id, inp.held);
          } else {
            inp = inputs[c.id];
          }
          if (c.spinTimer > 0) {
            c.spinTimer -= dt;
            c.speed = 0;
            controls.setPadProgress(c.id, 0, "#ef4444");
            return;
          }
          if (inp.held) c.speed = Math.min(0.46, c.speed + 0.55 * dt);
          else c.speed = Math.max(0, c.speed - 0.65 * dt);

          if (pos.isCurve && c.speed > 0.34) {
            c.spinTimer = 0.75;
            c.speed = 0;
            floatText.add("SPIN!", pos.x, pos.y - 20, "#ef4444", 24, 0.7);
            sound.zap();
          }
          c.prog += c.speed * dt;
          if (c.prog >= LAPS) {
            c.doneAt = elapsed;
            sound.lap();
          }
          controls.setPadProgress(c.id, clamp(c.prog / LAPS, 0, 1), pos.isCurve ? "#ef4444" : "#22c55e");
        });
        if (cars.every((c) => c.doneAt !== null) || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const c = cars.find((x) => x.id === p.id);
            return { id: p.id, score: c.doneAt !== null ? 1000 - c.doneAt * 10 : c.prog * 100, tiebreak: c.prog, statText: c.doneAt !== null ? `${c.doneAt.toFixed(1)}s` : `Lap ${Math.min(LAPS, Math.floor(c.prog) + 1)}/${LAPS}` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#4d7c0f"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        players.forEach((p, idx) => {
          const rx = 435 - idx * 38;
          const ry = 235 - idx * 28;
          ctx.strokeStyle = "#334155"; ctx.lineWidth = 34;
          ctx.beginPath(); ctx.ellipse(CX, CY + 10, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(CX, CY + 10, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
          // Red corner warning arcs
          ctx.strokeStyle = "rgba(239,68,68,0.65)"; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.ellipse(CX, CY + 10, rx, ry, 0, -0.75, 0.75); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(CX, CY + 10, rx, ry, 0, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
        });
        for (const c of cars) {
          const pos = posOnTrack(c.prog, c.lane);
          drawTeamAura(ctx, pos.x, pos.y, 24, c);
          ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(pos.a + (c.spinTimer > 0 ? elapsed * 18 : 0));
          ctx.fillStyle = c.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
          roundRect(ctx, -23, -14, 46, 28, 8); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        drawScorePills(ctx, players, (p) => `Lap ${Math.min(LAPS, Math.floor(cars.find((x) => x.id === p.id).prog) + 1)}/${LAPS}`, 30);
        drawHudBadge(ctx, `First to ${LAPS} Laps · ${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 3. Flappy Flyers
// ---------------------------------------------------------------------------
const flappy = {
  id: "flappy",
  name: "Flappy Flyers",
  tagline: "Tap to flap through the sky pipes and grab bonus stars!",
  controlHint: "Tap to flap",
  accent: "#38bdf8",
  category: "racing",
  teamScoring: "placement",
  padLabel: "FLAP",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="30" cy="34" r="18" fill="#38bdf8" stroke="#0c4a6e" stroke-width="4"/>
    <path d="M44 28L58 32L44 38Z" fill="#facc15" stroke="#0c4a6e" stroke-width="3"/>
    <circle cx="37" cy="28" r="4" fill="#fff"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    let birds = [];
    let pipes = [];
    let spawnT = 1.2;
    let elapsed = 0;
    let deathOrder = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; deathOrder = 0; pipes = []; spawnT = 1.1;
        botStates = players.map(() => new ButtonState());
        birds = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 240 + idx * 44, y: CY + (idx - 1.5) * 38, vy: 0, alive: true, score: 0, deathRank: 99 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 1.9;
          pipes.push({ x: ARENA_W + 60, gapY: 195 + Math.random() * 320, gapH: 185, w: 72, passed: new Set() });
        }
        pipes.forEach((p) => { p.x -= 270 * dt; });
        pipes = pipes.filter((p) => p.x > -100);

        birds.forEach((b, idx) => {
          if (!b.alive) return;
          let inp;
          if (b.isBot) {
            const bst = botStates[idx];
            const next = pipes.find((p) => p.x + p.w > b.x - 10);
            const targetY = next ? next.gapY + 18 : CY;
            const want = b.y > targetY + (1 - diff.skill) * 28 && b.vy > -40;
            bst.setHeld(want && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(b.id, inp.held);
          } else {
            inp = inputs[b.id];
          }
          if (inp.justPressed) { b.vy = -345; sound.launch(); }
          b.vy += 880 * dt;
          b.y += b.vy * dt;
          if (b.y < 60 || b.y > ARENA_H - 60) {
            b.alive = false; deathOrder += 1; b.deathRank = deathOrder;
            controls.setPadEliminated(b.id, true); sound.zap(); return;
          }
          for (const pp of pipes) {
            if (b.x + 16 > pp.x && b.x - 16 < pp.x + pp.w && Math.abs(b.y - pp.gapY) > pp.gapH / 2 - 14) {
              b.alive = false; deathOrder += 1; b.deathRank = deathOrder;
              controls.setPadEliminated(b.id, true);
              particles.burst(b.x, b.y, b.color, 12, 180, 6, 0.4);
              sound.zap(); return;
            }
            if (!pp.passed.has(b.id) && pp.x + pp.w < b.x) { pp.passed.add(b.id); b.score += 1; sound.ding(); }
          }
          controls.setPadProgress(b.id, elapsed / MAX_TIME, "#fde047");
        });

        const alive = birds.filter((b) => b.alive);
        if (alive.length <= 1 || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const b = birds.find((x) => x.id === p.id);
            return { id: p.id, score: (b.alive ? 10 : b.deathRank) * 100 + b.score, tiebreak: b.score, statText: `${b.score} pipes` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#7dd3fc"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#22c55e"; ctx.fillRect(0, ARENA_H - 46, ARENA_W, 46);
        for (const pp of pipes) {
          ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#14532d"; ctx.lineWidth = 4;
          ctx.fillRect(pp.x, 0, pp.w, pp.gapY - pp.gapH / 2);
          ctx.strokeRect(pp.x, 0, pp.w, pp.gapY - pp.gapH / 2);
          ctx.fillRect(pp.x, pp.gapY + pp.gapH / 2, pp.w, ARENA_H - (pp.gapY + pp.gapH / 2));
          ctx.strokeRect(pp.x, pp.gapY + pp.gapH / 2, pp.w, ARENA_H - (pp.gapY + pp.gapH / 2));
          drawStar(ctx, pp.x + pp.w / 2, pp.gapY, 15, 6, 5, "#fde047", "#92400e");
        }
        for (const b of birds) {
          if (!b.alive) continue;
          drawTeamAura(ctx, b.x, b.y, 22, b);
          ctx.fillStyle = b.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(b.x, b.y, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "24px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(b.avatar, b.x, b.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🐦 ${birds.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 4. Frog Hop
// ---------------------------------------------------------------------------
const frog = {
  id: "frog",
  name: "Frog Hop",
  tagline: "Charge your leap from lilypad to lilypad across the river!",
  controlHint: "Hold to charge · Release to hop",
  accent: "#10b981",
  category: "racing",
  padLabel: "HOP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="36" r="19" fill="#34d399" stroke="#065f46" stroke-width="4"/>
    <circle cx="23" cy="20" r="7" fill="#34d399" stroke="#065f46" stroke-width="3.5"/>
    <circle cx="41" cy="20" r="7" fill="#34d399" stroke="#065f46" stroke-width="3.5"/>
    <circle cx="23" cy="20" r="2.5" fill="#111"/><circle cx="41" cy="20" r="2.5" fill="#111"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    let frogs = [];
    let pads = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    function laneY(idx) {
      return 120 + idx * ((ARENA_H - 210) / players.length) + 46;
    }

    return {
      init() {
        elapsed = 0;
        pads = [250, 440, 630, 820, 1000];
        botStates = players.map(() => new ButtonState());
        frogs = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, lane: idx, x: 60, score: 0, charging: false, charge: 0, hopping: 0, vx: 0, botGoal: 0.38 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        frogs.forEach((f, idx) => {
          let inp;
          if (f.isBot) {
            const bst = botStates[idx];
            if (f.charging) {
              bst.setHeld(f.charge < f.botGoal, dt);
            } else {
              if (f.hopping <= 0) f.botGoal = 0.38 + (Math.random() - 0.5) * 0.22 * (1 - diff.skill);
              bst.setHeld(f.hopping <= 0, dt);
            }
            inp = bst.snapshot();
            controls.pulseBotPad(f.id, inp.held);
          } else {
            inp = inputs[f.id];
          }
          if (f.hopping > 0) {
            f.hopping -= dt;
            f.x += f.vx * dt;
            if (f.hopping <= 0) {
              if (f.x > ARENA_W - 140) {
                f.score += 3; f.x = 60;
                floatText.add("+3 CROSS!", CX, laneY(idx) - 24, "#fde047", 24, 0.8);
                sound.goal();
              } else {
                const onPad = pads.some((px) => Math.abs(f.x - px) < 62);
                if (onPad) { f.score += 1; sound.eat(); }
                else if (f.x > 165) { f.x = 60; sound.splash(); floatText.add("SPLASH!", 180, laneY(idx) - 20, "#38bdf8", 22, 0.7); }
              }
            }
          } else {
            if (inp.justPressed) { f.charging = true; f.charge = 0.2; }
            if (f.charging && inp.held) {
              f.charge = Math.min(1, f.charge + dt * 1.15);
              controls.setPadProgress(f.id, f.charge, "#fde047");
            } else if (f.charging && !inp.held) {
              const jumpDist = 110 + f.charge * 210;
              f.hopping = 0.34;
              f.vx = jumpDist / 0.34;
              f.charging = false; f.charge = 0;
              sound.launch();
              controls.setPadProgress(f.id, 0);
            }
          }
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const f = frogs.find((x) => x.id === p.id);
            return { id: p.id, score: f.score, tiebreak: f.x, statText: `${f.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#0284c7"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#16a34a"; ctx.fillRect(0, 0, 160, ARENA_H); ctx.fillRect(ARENA_W - 140, 0, 140, ARENA_H);
        frogs.forEach((f, idx) => {
          const ly = laneY(idx);
          for (const px of pads) {
            ctx.fillStyle = "#4ade80";
            ctx.beginPath(); ctx.ellipse(px, ly, 64, 32, 0, 0, Math.PI * 2); ctx.fill();
          }
          const jumpArc = f.hopping > 0 ? Math.sin((f.hopping / 0.34) * Math.PI) * 34 : 0;
          drawTeamAura(ctx, f.x, ly - jumpArc, 28, f);
          ctx.fillStyle = f.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(f.x, ly - jumpArc, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "28px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(f.avatar, f.x, ly - jumpArc + 1);
          if (f.charging) {
            ctx.fillStyle = "#fde047";
            ctx.fillRect(f.x - 28, ly - 48, 56 * f.charge, 10);
          }
        });
        drawScorePills(ctx, players, (p) => `🐸 ${frogs.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 5. Planet Orbit
// ---------------------------------------------------------------------------
const orbit = {
  id: "orbit",
  name: "Planet Orbit",
  tagline: "Tap to slingshot between glowing planets and collect stars!",
  controlHint: "Tap to launch",
  accent: "#6366f1",
  category: "racing",
  padLabel: "LAUNCH",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="32" cy="32" rx="26" ry="12" transform="rotate(-22 32 32)" stroke="#c4b5fd" stroke-width="4"/>
    <circle cx="32" cy="32" r="14" fill="#818cf8" stroke="#1e1b4b" stroke-width="4"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    const planets = [
      { x: 280, y: 240, r: 44, orb: 76, color: "#38bdf8" },
      { x: 600, y: 360, r: 52, orb: 88, color: "#f59e0b" },
      { x: 920, y: 240, r: 44, orb: 76, color: "#a855f7" },
      { x: 340, y: 500, r: 38, orb: 68, color: "#10b981" },
      { x: 860, y: 500, r: 38, orb: 68, color: "#f43f5e" },
    ];
    let ships = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        ships = players.map((p, idx) => {
          const pl = planets[idx % planets.length];
          controls.setPadEliminated(p.id, false);
          return { ...p, planet: idx % planets.length, ang: 0, mode: "orbit", x: pl.x + pl.orb, y: pl.y, vx: 0, vy: 0, score: 0, cooldown: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        ships.forEach((s, idx) => {
          s.cooldown = Math.max(0, s.cooldown - dt);
          let inp;
          if (s.isBot) {
            const bst = botStates[idx];
            const pl = planets[s.planet];
            const aimX = Math.cos(s.ang + Math.PI / 2);
            const aimY = Math.sin(s.ang + Math.PI / 2);
            const aligned = planets.some((other, oi) => {
              if (oi === s.planet) return false;
              const dx = other.x - s.x, dy = other.y - s.y;
              const l = Math.hypot(dx, dy) || 1;
              return (dx * aimX + dy * aimY) / l > 0.92;
            });
            bst.setHeld(s.mode === "orbit" && aligned && Math.random() < diff.skill && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(s.id, inp.held);
          } else {
            inp = inputs[s.id];
          }
          if (s.mode === "orbit") {
            const pl = planets[s.planet];
            s.ang += 2.65 * dt;
            s.x = pl.x + Math.cos(s.ang) * pl.orb;
            s.y = pl.y + Math.sin(s.ang) * pl.orb;
            if (inp.justPressed) {
              const ta = s.ang + Math.PI / 2;
              s.vx = Math.cos(ta) * 440;
              s.vy = Math.sin(ta) * 440;
              s.mode = "fly";
              s.cooldown = 0.25;
              sound.launch();
            }
          } else {
            s.x += s.vx * dt; s.y += s.vy * dt;
            if (s.cooldown <= 0) {
              planets.forEach((pl, pi) => {
                if (dist(s.x, s.y, pl.x, pl.y) < pl.orb + 14) {
                  s.mode = "orbit"; s.planet = pi; s.ang = Math.atan2(s.y - pl.y, s.x - pl.x);
                  s.score += 1;
                  particles.ring(pl.x, pl.y, s.color, pl.orb + 12, 0.28, 4);
                  sound.ding();
                }
              });
            }
            if (s.x < -20 || s.x > ARENA_W + 20 || s.y < -20 || s.y > ARENA_H + 20) {
              const pl = planets[s.id % planets.length];
              s.mode = "orbit"; s.planet = s.id % planets.length; s.ang = 0;
              s.x = pl.x + pl.orb; s.y = pl.y;
              sound.zap();
            }
          }
          controls.setPadProgress(s.id, elapsed / MAX_TIME, s.color);
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const s = ships.find((x) => x.id === p.id);
            return { id: p.id, score: s.score, tiebreak: 0, statText: `${s.score} hops` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#0b1026"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (const pl of planets) {
          ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.orb, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = pl.color;
          ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
        }
        for (const s of ships) {
          drawTeamAura(ctx, s.x, s.y, 22, s);
          ctx.fillStyle = s.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(s.x, s.y, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(s.avatar, s.x, s.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🪐 ${ships.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

export const RACING_GAMES = [gravrun, slotcars, flappy, frog, orbit];

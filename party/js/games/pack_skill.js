import {
  ARENA_W,
  ARENA_H,
  clamp,
  angleDiff,
  roundRect,
  drawHudBadge,
  drawScorePills,
} from "../engine.js";
import { DIFFICULTY_PARAMS } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2;

// ---------------------------------------------------------------------------
// 1. Stop the Timer
// ---------------------------------------------------------------------------
const timer = {
  id: "timer",
  name: "Stop the Timer",
  tagline: "The clock fades out — count in your head and tap right on time!",
  controlHint: "Tap at the exact target time",
  accent: "#0ea5e9",
  category: "skill",
  padLabel: "STOP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="36" r="21" fill="#e0f2fe" stroke="#0369a1" stroke-width="5"/>
    <line x1="32" y1="36" x2="32" y2="23" stroke="#0369a1" stroke-width="4" stroke-linecap="round"/>
    <line x1="32" y1="36" x2="42" y2="36" stroke="#ef4444" stroke-width="4" stroke-linecap="round"/>
    <rect x="26" y="7" width="12" height="6" rx="2" fill="#0369a1"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const TARGETS = [4.0, 5.5, 3.5];
    let round = 0;
    let clock = 0;
    let stopped = {};
    let botStops = {};
    let totalPts = {};
    let revealT = 0;
    let finished = false;
    players.forEach((p) => { totalPts[p.id] = 0; });

    function startRound() {
      clock = 0; revealT = 0; stopped = {}; botStops = {};
      players.forEach((p) => {
        controls.setPadEliminated(p.id, false);
        botStops[p.id] = TARGETS[round] + (Math.random() - 0.5) * (0.9 / (diff.skill + 0.35));
      });
    }

    return {
      init() { round = 0; startRound(); },
      update(dt, inputs) {
        if (finished) return;
        const target = TARGETS[round];
        if (revealT > 0) {
          revealT -= dt;
          if (revealT <= 0) {
            if (round + 1 >= TARGETS.length) {
              finished = true;
              finish(players.map((p) => ({ id: p.id, score: totalPts[p.id], tiebreak: 0, statText: `${totalPts[p.id]} pts` })));
            } else {
              round += 1; startRound();
            }
          }
          return;
        }
        clock += dt;
        players.forEach((p) => {
          if (stopped[p.id] !== undefined) return;
          let press = false;
          if (p.isBot) {
            if (clock >= botStops[p.id]) press = true;
            controls.pulseBotPad(p.id, press);
          } else {
            press = inputs[p.id].justPressed;
          }
          if (press || clock >= target + 2.4) {
            stopped[p.id] = clock;
            sound.ding();
            controls.setPadEliminated(p.id, true);
          }
          controls.setPadProgress(p.id, clamp(clock / target, 0, 1), "#38bdf8");
        });
        if (players.every((p) => stopped[p.id] !== undefined)) {
          const ranked = [...players].sort((a, b) => Math.abs(stopped[a.id] - target) - Math.abs(stopped[b.id] - target));
          ranked.forEach((p, idx) => { totalPts[p.id] += [3, 2, 1, 0][idx] ?? 0; });
          sound.lap();
          revealT = 1.9;
        }
      },
      render(ctx) {
        const target = TARGETS[round];
        ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#fde047"; ctx.font = '800 38px "Baloo 2", sans-serif'; ctx.textAlign = "center";
        ctx.fillText(`TARGET: ${target.toFixed(2)}s`, CX, 150);
        const hidden = clock > 1.5 && revealT <= 0;
        ctx.fillStyle = hidden ? "#64748b" : "#38bdf8";
        ctx.font = '800 112px "Baloo 2", sans-serif';
        ctx.fillText(hidden ? "??.??" : `${clock.toFixed(2)}s`, CX, CY - 10);
        if (revealT > 0) {
          players.forEach((p, i) => {
            const err = stopped[p.id] - target;
            ctx.fillStyle = p.color;
            ctx.font = '800 30px "Baloo 2", sans-serif';
            ctx.fillText(`${p.avatar} ${p.displayName || p.label}: ${stopped[p.id].toFixed(2)}s (${err >= 0 ? "+" : ""}${err.toFixed(2)})`, CX, 426 + i * 46);
          });
        }
        drawScorePills(ctx, players, (p) => `⏱ ${totalPts[p.id]}`, 30);
        drawHudBadge(ctx, `Round ${round + 1}/${TARGETS.length}`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Ring Timing
// ---------------------------------------------------------------------------
const loop = {
  id: "loop",
  name: "Ring Timing",
  tagline: "Tap right when the spinning spark hits the golden zone!",
  controlHint: "Tap on the gold arc",
  accent: "#eab308",
  category: "skill",
  padLabel: "HIT!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="22" stroke="#334155" stroke-width="7"/>
    <path d="M32 10A22 22 0 0 1 54 32" stroke="#facc15" stroke-width="8" stroke-linecap="round"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 30;
    let rings = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        rings = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 200 + idx * ((ARENA_W - 400) / Math.max(1, players.length - 1)), a: 0, dir: 1, zone: Math.random() * Math.PI * 2, score: 0, stun: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        rings.forEach((r, idx) => {
          r.stun = Math.max(0, r.stun - dt);
          r.a += r.dir * (2.9 + r.score * 0.08) * dt;
          let inp;
          if (r.isBot) {
            const bst = botStates[idx];
            const inZone = Math.abs(angleDiff(r.a, r.zone)) < 0.25 + diff.aimSpread * 0.2;
            bst.setHeld(r.stun <= 0 && inZone && Math.random() < diff.skill * 0.7 && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(r.id, inp.held);
          } else {
            inp = inputs[r.id];
          }
          if (inp.justPressed && r.stun <= 0) {
            if (Math.abs(angleDiff(r.a, r.zone)) < 0.42) {
              r.score += 1; r.dir *= -1; r.zone = Math.random() * Math.PI * 2;
              sound.ding(); floatText.add("+1!", r.x, CY - 118, "#fde047", 30, 0.6);
            } else {
              r.stun = 0.65; sound.zap(); floatText.add("MISS", r.x, CY - 118, "#ef4444", 26, 0.6);
            }
          }
          controls.setPadProgress(r.id, r.stun > 0 ? 0 : 1, r.color);
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const r = rings.find((x) => x.id === p.id);
            return { id: p.id, score: r.score, tiebreak: 0, statText: `${r.score} hits` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (const r of rings) {
          ctx.strokeStyle = r.stun > 0 ? "#ef4444" : "#475569"; ctx.lineWidth = 16;
          ctx.beginPath(); ctx.arc(r.x, CY, 96, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = "#facc15"; ctx.lineWidth = 18; ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(r.x, CY, 96, r.zone - 0.36, r.zone + 0.36); ctx.stroke();
          ctx.fillStyle = r.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(r.x + Math.cos(r.a) * 96, CY + Math.sin(r.a) * 96, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "42px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(r.avatar, r.x, CY);
        }
        drawScorePills(ctx, players, (p) => `🎯 ${rings.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 3. Critter Count
// ---------------------------------------------------------------------------
const count = {
  id: "count",
  name: "Critter Count",
  tagline: "Tap once for every bee that buzzes across the meadow!",
  controlHint: "Tap to count each bee",
  accent: "#f59e0b",
  category: "skill",
  padLabel: "+1 COUNT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="32" cy="36" rx="18" ry="13" fill="#facc15" stroke="#1d2433" stroke-width="4"/>
    <path d="M26 24V48M36 24V48" stroke="#1d2433" stroke-width="4"/>
    <ellipse cx="26" cy="18" rx="8" ry="6" fill="#e0f2fe" stroke="#334155" stroke-width="2.5"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const WAVES = 3;
    let wave = 1;
    let targetCount = 0;
    let critters = [];
    let guesses = {};
    let waveTimer = 0;
    let revealT = 0;
    let pts = {};
    let finished = false;
    players.forEach((p) => { pts[p.id] = 0; });

    function startWave() {
      targetCount = 7 + Math.floor(Math.random() * 8);
      waveTimer = 0; revealT = 0; guesses = {};
      players.forEach((p) => { guesses[p.id] = 0; controls.setPadEliminated(p.id, false); });
      critters = Array.from({ length: targetCount }, (_, i) => ({
        x: -60 - i * 110 - Math.random() * 55,
        y: 165 + Math.random() * 350,
        vx: 250 + Math.random() * 110,
      }));
    }

    return {
      init() { wave = 1; startWave(); },
      update(dt, inputs) {
        if (finished) return;
        if (revealT > 0) {
          revealT -= dt;
          if (revealT <= 0) {
            if (wave >= WAVES) {
              finished = true;
              finish(players.map((p) => ({ id: p.id, score: pts[p.id], tiebreak: 0, statText: `${pts[p.id]} pts` })));
            } else {
              wave += 1; startWave();
            }
          }
          return;
        }
        waveTimer += dt;
        critters.forEach((c) => { c.x += c.vx * dt; });
        players.forEach((p) => {
          if (p.isBot) {
            const want = Math.max(1, targetCount + Math.round((Math.random() - 0.5) * 4 * (1 - diff.skill)));
            if (guesses[p.id] < want && waveTimer > guesses[p.id] * 0.42 + 0.5) {
              guesses[p.id] += 1;
            }
          } else if (inputs[p.id].justPressed) {
            guesses[p.id] += 1; sound.click();
          }
          controls.setPadProgress(p.id, clamp(guesses[p.id] / 20, 0, 1), "#facc15");
        });
        if (critters.every((c) => c.x > ARENA_W + 70) && waveTimer > 2.5) {
          const ranked = [...players].sort((a, b) => Math.abs(guesses[a.id] - targetCount) - Math.abs(guesses[b.id] - targetCount));
          ranked.forEach((p, idx) => { pts[p.id] += [3, 2, 1, 0][idx] ?? 0; });
          sound.lap(); revealT = 2.0;
        }
      },
      render(ctx) {
        ctx.fillStyle = "#dcfce7"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (const c of critters) {
          ctx.font = "56px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("🐝", c.x, c.y);
        }
        if (revealT > 0) {
          roundRect(ctx, CX - 300, CY - 105, 600, 210, 24);
          ctx.fillStyle = "rgba(29,36,51,0.9)"; ctx.fill();
          ctx.fillStyle = "#fde047"; ctx.font = '800 50px "Baloo 2", sans-serif'; ctx.textAlign = "center";
          ctx.fillText(`EXACT COUNT: ${targetCount} 🐝`, CX, CY - 34);
          ctx.fillStyle = "#fff"; ctx.font = '700 28px "Nunito", sans-serif';
          ctx.fillText(players.map((p) => `${p.avatar}${guesses[p.id]}`).join("   "), CX, CY + 40);
        }
        drawScorePills(ctx, players, (p) => `${guesses[p.id]} (★${pts[p.id]})`, 30);
        drawHudBadge(ctx, `Wave ${wave}/${WAVES}`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 4. Memory Flash
// ---------------------------------------------------------------------------
const memory = {
  id: "memory",
  name: "Memory Flash",
  tagline: "Watch the target icon, then tap the instant it flashes!",
  controlHint: "Tap when you see the match",
  accent: "#ec4899",
  category: "skill",
  padLabel: "MATCH!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="10" width="40" height="44" rx="8" fill="#fce7f3" stroke="#9d174d" stroke-width="4"/>
    <text x="32" y="42" text-anchor="middle" font-size="28" font-weight="900" fill="#be185d">?</text>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const ICONS = ["🐶", "🐱", "🐸", "🐼", "🚀", "🍕", "⚽", "⭐"];
    const ROUNDS = 5;
    let round = 1;
    let target = ICONS[0];
    let showing = ICONS[1];
    let phase = "memorize"; // memorize | cycle | pause
    let timer = 1.6;
    let swapT = 0.6;
    let scores = {};
    let stuns = {};
    let finished = false;
    players.forEach((p) => { scores[p.id] = 0; stuns[p.id] = 0; });

    function startRound() {
      target = ICONS[Math.floor(Math.random() * ICONS.length)];
      showing = target; phase = "memorize"; timer = 1.5; swapT = 0.6;
      players.forEach((p) => { stuns[p.id] = 0; });
    }

    return {
      init() { round = 1; startRound(); },
      update(dt, inputs) {
        if (finished) return;
        players.forEach((p) => { stuns[p.id] = Math.max(0, stuns[p.id] - dt); });
        if (phase === "memorize") {
          timer -= dt;
          if (timer <= 0) { phase = "cycle"; swapT = 0.7; showing = ICONS.filter((x) => x !== target)[Math.floor(Math.random() * (ICONS.length - 1))]; }
          return;
        }
        if (phase === "pause") {
          timer -= dt;
          if (timer <= 0) {
            if (round >= ROUNDS) {
              finished = true;
              finish(players.map((p) => ({ id: p.id, score: scores[p.id], tiebreak: 0, statText: `${scores[p.id]} pts` })));
            } else {
              round += 1; startRound();
            }
          }
          return;
        }
        swapT -= dt;
        if (swapT <= 0) {
          swapT = 0.78;
          showing = Math.random() < 0.3 ? target : ICONS[Math.floor(Math.random() * ICONS.length)];
          sound.click();
        }
        players.forEach((p) => {
          let pressed = false;
          if (p.isBot) {
            if (showing === target && stuns[p.id] <= 0 && Math.random() < dt * (2.6 * diff.skill)) pressed = true;
            controls.pulseBotPad(p.id, pressed);
          } else {
            pressed = inputs[p.id].justPressed;
          }
          if (pressed && stuns[p.id] <= 0) {
            if (showing === target) {
              scores[p.id] += 2;
              floatText.add(`${p.avatar} MATCH! +2`, CX, CY - 90, p.color, 34, 0.9);
              sound.goal();
              phase = "pause"; timer = 1.2;
            } else {
              stuns[p.id] = 0.9; sound.zap();
            }
          }
          controls.setPadProgress(p.id, stuns[p.id] > 0 ? 1 : 0, "#ef4444");
        });
      },
      render(ctx) {
        ctx.fillStyle = "#fdf2f8"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        roundRect(ctx, CX - 150, CY - 150, 300, 300, 36);
        ctx.fillStyle = phase === "memorize" ? "#fef3c7" : "#ffffff";
        ctx.strokeStyle = "#9d174d"; ctx.lineWidth = 9; ctx.fill(); ctx.stroke();
        ctx.font = "152px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(showing, CX, CY + 6);
        drawHudBadge(ctx, phase === "memorize" ? `MEMORIZE! · Round ${round}/${ROUNDS}` : `TAP ON ${target}!`, CX, ARENA_H - 28, "#be185d");
        drawScorePills(ctx, players, (p) => `🧠 ${scores[p.id]}`, 30);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 5. Piano Beat
// ---------------------------------------------------------------------------
const piano = {
  id: "piano",
  name: "Piano Beat",
  tagline: "Tap when glowing notes cross the beat bar to play a tune!",
  controlHint: "Tap on the hit line",
  accent: "#7c3aed",
  category: "skill",
  padLabel: "BEAT!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="12" width="44" height="40" rx="8" fill="#fff" stroke="#4c1d95" stroke-width="4"/>
    <rect x="20" y="12" width="8" height="24" fill="#1e293b"/>
    <rect x="36" y="12" width="8" height="24" fill="#1e293b"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 30;
    const HIT_Y = ARENA_H - 135;
    let lanes = [];
    let notes = [];
    let beatT = 0.6;
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; notes = []; beatT = 0.55;
        botStates = players.map(() => new ButtonState());
        const laneW = (ARENA_W - 240) / players.length;
        lanes = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, cx: 120 + laneW * idx + laneW / 2, w: laneW - 24, score: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        beatT -= dt;
        if (beatT <= 0) {
          beatT = clamp(0.66 - elapsed * 0.008, 0.38, 0.66);
          notes.push({ y: 70, hit: new Set() });
        }
        notes.forEach((n) => { n.y += 295 * dt; });
        notes = notes.filter((n) => n.y < ARENA_H + 40);

        lanes.forEach((l, idx) => {
          let inp;
          if (l.isBot) {
            const bst = botStates[idx];
            const near = notes.some((n) => !n.hit.has(l.id) && Math.abs(n.y - HIT_Y) < 28 + (1 - diff.skill) * 20);
            bst.setHeld(near && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(l.id, inp.held);
          } else {
            inp = inputs[l.id];
          }
          if (inp.justPressed) {
            const cand = notes.find((n) => !n.hit.has(l.id) && Math.abs(n.y - HIT_Y) < 58);
            if (cand) {
              cand.hit.add(l.id);
              const err = Math.abs(cand.y - HIT_Y);
              const pts = err < 22 ? 2 : 1;
              l.score += pts;
              sound.ding();
              floatText.add(pts === 2 ? "PERFECT!" : "GOOD!", l.cx, HIT_Y - 30, pts === 2 ? "#fde047" : "#38bdf8", 22, 0.55);
            } else {
              sound.click();
            }
          }
          controls.setPadProgress(l.id, clamp(elapsed / MAX_TIME, 0, 1), l.color);
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const l = lanes.find((x) => x.id === p.id);
            return { id: p.id, score: l.score, tiebreak: 0, statText: `${l.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#1e1b4b"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (const l of lanes) {
          ctx.fillStyle = "rgba(255,255,255,0.08)";
          roundRect(ctx, l.cx - l.w / 2, 70, l.w, ARENA_H - 130, 16); ctx.fill();
          ctx.strokeStyle = l.color; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(l.cx - l.w / 2, HIT_Y); ctx.lineTo(l.cx + l.w / 2, HIT_Y); ctx.stroke();
          for (const n of notes) {
            if (n.hit.has(l.id)) continue;
            ctx.fillStyle = l.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
            roundRect(ctx, l.cx - l.w * 0.36, n.y - 19, l.w * 0.72, 38, 12); ctx.fill(); ctx.stroke();
          }
        }
        drawScorePills(ctx, players, (p) => `🎵 ${lanes.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

export const SKILL_GAMES = [timer, loop, count, memory, piano];

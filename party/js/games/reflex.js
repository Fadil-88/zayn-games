import {
  ARENA_W,
  ARENA_H,
  clamp,
  roundRect,
  drawStar,
  drawHudBadge,
  drawScorePills,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS } from "../config.js";
import { ButtonState } from "../controls.js";

const QUICKDRAW_ROUNDS = 3;
const HURDLE_DURATION = 16;
const RLGL_MAX_TIME = 18;

export default {
  id: "reflex",
  name: "Reflex Rush",
  tagline: "3 rapid-fire challenges: Quick-Draw, Hurdle Jump & Red Light!",
  controlHint: "Tap fast · Jump · Hold on green",
  accent: "#e11d48",
  category: "skill",
  padLabel: "TAP / HOLD",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M36 6L14 35H31L26 58L50 27H33L36 6Z" fill="#fde047" stroke="#881337" stroke-width="4" stroke-linejoin="round"/>
  </svg>`,

  create(api) {
    const { players, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;

    const totalScores = {};
    players.forEach((p) => {
      totalScores[p.id] = 0;
    });

    let stage = 1; // 1 = Quick-Draw, 2 = Hurdles, 3 = Red Light Green Light
    let stageBannerTimer = 1.6;
    let finished = false;
    let botStates = players.map(() => new ButtonState());

    // Stage 1: Quick-Draw Treasure
    let qdRound = 1;
    let qdPhase = "wait"; // wait | go | resolve
    let qdTimer = 2.0;
    let qdGoAt = 0;
    let qdElapsed = 0;
    let qdOrder = [];
    let qdStun = {};
    let qdFakePulse = 0;
    let botQdDelay = {};

    // Stage 2: Hurdle Jump
    let hTimer = 0;
    let hSpeed = 370;
    let hSpawnTimer = 1.1;
    let hRunners = [];
    let hObstacles = [];
    let hStars = [];

    // Stage 3: Red Light, Green Light
    let rlTimer = 0;
    let rlLight = "green"; // green | warn | red
    let rlSwitchTimer = 2.2;
    let rlRunners = [];
    let rlFinishX = ARENA_W - 150;
    let botRlReact = {};

    function enterStage(num) {
      stage = num;
      stageBannerTimer = 1.4;
      botStates = players.map(() => new ButtonState());
      players.forEach((p) => controls.setPadEliminated(p.id, false));

      if (num === 1) {
        qdRound = 1;
        setupQuickDrawRound();
      } else if (num === 2) {
        players.forEach((p) => controls.setPadAction(p.id, p.isBot ? "BOT" : "JUMP"));
        hTimer = 0;
        hSpeed = 370;
        hSpawnTimer = 1.2;
        hObstacles = [];
        hStars = [];
        hRunners = players.map((p, idx) => ({
          ...p,
          lane: idx,
          x: 240,
          y: 0,
          vy: 0,
          grounded: true,
          invuln: 0,
          hits: 0,
          stars: 0,
        }));
      } else if (num === 3) {
        players.forEach((p) => controls.setPadAction(p.id, p.isBot ? "BOT" : "RUN"));
        rlTimer = 0;
        rlLight = "green";
        rlSwitchTimer = 2.3;
        botRlReact = {};
        rlRunners = players.map((p, idx) => ({
          ...p,
          lane: idx,
          x: 150,
          finished: false,
          finishTime: 99,
          stun: 0,
        }));
        players.forEach((p) => {
          botRlReact[p.id] = 0;
        });
      }
    }

    function setupQuickDrawRound() {
      players.forEach((p) => controls.setPadAction(p.id, p.isBot ? "BOT" : "WAIT..."));
      qdPhase = "wait";
      qdTimer = 1.6 + Math.random() * 2.2;
      qdElapsed = 0;
      qdGoAt = 0;
      qdOrder = [];
      qdFakePulse = 0;
      qdStun = {};
      players.forEach((p) => {
        qdStun[p.id] = 0;
        botQdDelay[p.id] = diff.reaction + 0.08 + Math.random() * (0.28 / diff.skill);
      });
    }

    function laneY(idx) {
      const top = 128;
      const usable = ARENA_H - 210;
      const step = usable / players.length;
      return top + step * idx + step * 0.72;
    }

    return {
      init() {
        enterStage(1);
      },

      update(dt, inputs) {
        if (finished) return;
        if (stageBannerTimer > 0) {
          stageBannerTimer -= dt;
          return;
        }

        if (stage === 1) {
          qdElapsed += dt;
          if (qdPhase === "wait") {
            qdTimer -= dt;
            if (Math.random() < dt * 0.9) qdFakePulse = 0.25;
            qdFakePulse = Math.max(0, qdFakePulse - dt);

            players.forEach((p, idx) => {
              qdStun[p.id] = Math.max(0, qdStun[p.id] - dt);
              const inp = p.isBot ? { justPressed: false, held: false } : inputs[p.id];
              if (p.isBot) controls.pulseBotPad(p.id, false);
              if (inp.justPressed && qdStun[p.id] <= 0) {
                qdStun[p.id] = 1.1;
                sound.zap();
                shake(4, 0.12);
                floatText.add("EARLY!", 260 + idx * 220, ARENA_H * 0.68, "#ef4444", 26, 0.8);
              }
              controls.setPadProgress(p.id, qdStun[p.id] > 0 ? 1 : 0, "#ef4444");
            });

            if (qdTimer <= 0) {
              qdPhase = "go";
              qdGoAt = qdElapsed;
              qdTimer = 2.0;
              sound.countdown(true);
              players.forEach((p) => {
                controls.setPadAction(p.id, p.isBot ? "BOT" : "GRAB!");
                controls.setPadProgress(p.id, 1, "#10b981");
              });
            }
          } else if (qdPhase === "go") {
            qdTimer -= dt;
            players.forEach((p, idx) => {
              qdStun[p.id] = Math.max(0, qdStun[p.id] - dt);
              let pressed = false;
              if (p.isBot) {
                if (qdStun[p.id] <= 0 && !qdOrder.includes(p.id) && qdElapsed - qdGoAt >= botQdDelay[p.id]) {
                  pressed = true;
                }
                controls.pulseBotPad(p.id, pressed);
              } else {
                pressed = inputs[p.id].justPressed;
              }
              if (pressed && qdStun[p.id] <= 0 && !qdOrder.includes(p.id)) {
                qdOrder.push(p.id);
                const pts = [3, 2, 1, 0][qdOrder.length - 1] ?? 0;
                totalScores[p.id] += pts;
                const ms = Math.round((qdElapsed - qdGoAt) * 1000);
                floatText.add(`#${qdOrder.length} +${pts} (${ms}ms)`, ARENA_W / 2, 230 + idx * 54, p.color, 30, 1.0);
                particles.burst(ARENA_W / 2, ARENA_H / 2 - 40, p.color, 12, 220, 6, 0.45);
                sound.ding();
              }
            });

            if (qdOrder.length >= players.length || qdTimer <= 0) {
              qdPhase = "resolve";
              qdTimer = 1.2;
            }
          } else if (qdPhase === "resolve") {
            qdTimer -= dt;
            if (qdTimer <= 0) {
              if (qdRound < QUICKDRAW_ROUNDS) {
                qdRound += 1;
                setupQuickDrawRound();
              } else {
                enterStage(2);
              }
            }
          }
        } else if (stage === 2) {
          hTimer += dt;
          hSpeed = 370 + hTimer * 14;
          hSpawnTimer -= dt;
          if (hSpawnTimer <= 0) {
            hSpawnTimer = clamp(1.35 - hTimer * 0.032, 0.68, 1.35) + Math.random() * 0.35;
            const kind = Math.random() < 0.35 ? "rock" : "crate";
            const x = ARENA_W + 40;
            hObstacles.push({ x, w: 34, h: kind === "rock" ? 36 : 44, kind, hit: new Set() });
            if (Math.random() < 0.6) {
              hStars.push({ x: x + (Math.random() < 0.5 ? 0 : 120), hOff: 84, got: new Set() });
            }
          }

          for (const ob of hObstacles) ob.x -= hSpeed * dt;
          for (const st of hStars) st.x -= hSpeed * dt;
          hObstacles = hObstacles.filter((o) => o.x > -80);
          hStars = hStars.filter((s) => s.x > -60);

          hRunners.forEach((r, idx) => {
            const bst = botStates[idx];
            let inp;
            if (r.isBot) {
              let needJump = false;
              for (const ob of hObstacles) {
                const d = ob.x - r.x;
                if (d > 24 && d < 105 + (hSpeed - 370) * 0.22 && Math.random() > diff.errorRate * 0.12) {
                  needJump = true;
                  break;
                }
              }
              bst.setHeld(needJump && r.grounded, dt);
              inp = bst.snapshot();
              controls.pulseBotPad(r.id, inp.held);
            } else {
              inp = inputs[r.id];
            }

            r.invuln = Math.max(0, r.invuln - dt);
            if (inp.justPressed && r.grounded) {
              r.vy = -510;
              r.grounded = false;
              sound.launch();
            }
            if (!inp.held && r.vy < -180) r.vy += 900 * dt;
            r.vy += 1450 * dt;
            r.y += r.vy * dt;
            if (r.y >= 0) {
              r.y = 0;
              r.vy = 0;
              r.grounded = true;
            }
            controls.setPadProgress(r.id, r.grounded ? 1 : 0, "#fde047");

            const baseLine = laneY(idx);
            for (const ob of hObstacles) {
              if (ob.hit.has(r.id)) continue;
              if (Math.abs(ob.x - r.x) < 28 && -r.y < ob.h - 10) {
                ob.hit.add(r.id);
                if (r.invuln <= 0) {
                  r.invuln = 0.9;
                  r.hits += 1;
                  totalScores[r.id] = Math.max(0, totalScores[r.id] - 1);
                  shake(5, 0.12);
                  sound.bump(0.8);
                  floatText.add("BONK!", r.x, baseLine - 48, "#ef4444", 22, 0.6);
                }
              }
            }
            for (const st of hStars) {
              if (st.got.has(r.id)) continue;
              if (Math.abs(st.x - r.x) < 34 && Math.abs(-r.y - st.hOff) < 42) {
                st.got.add(r.id);
                r.stars += 1;
                totalScores[r.id] += 1;
                particles.spark(st.x, baseLine - st.hOff, "#fde047", 8, 150);
                sound.eat();
              }
            }
          });

          if (hTimer >= HURDLE_DURATION) {
            // Bonus +2 for fewest hits
            const minHits = Math.min(...hRunners.map((r) => r.hits));
            hRunners.forEach((r) => {
              if (r.hits === minHits) totalScores[r.id] += 2;
            });
            enterStage(3);
          }
        } else if (stage === 3) {
          rlTimer += dt;
          rlSwitchTimer -= dt;
          if (rlSwitchTimer <= 0) {
            if (rlLight === "green") {
              rlLight = "warn";
              rlSwitchTimer = 0.55;
              sound.countdown(false);
            } else if (rlLight === "warn") {
              rlLight = "red";
              rlSwitchTimer = 1.45 + Math.random() * 0.9;
              sound.zap();
            } else {
              rlLight = "green";
              rlSwitchTimer = 1.6 + Math.random() * 1.4;
              sound.ding();
            }
          }

          let anyFinished = false;
          let finishers = rlRunners.filter((r) => r.finished).length;

          rlRunners.forEach((r, idx) => {
            if (r.finished) {
              anyFinished = true;
              controls.setPadProgress(r.id, 1, "#10b981");
              return;
            }
            r.stun = Math.max(0, r.stun - dt);
            let inp;
            if (r.isBot) {
              const bst = botStates[idx];
              if (rlLight === "green") {
                bst.setHeld(r.stun <= 0, dt);
              } else {
                botRlReact[r.id] += dt;
                const stopNow = botRlReact[r.id] >= diff.reaction * 0.7;
                if (rlLight === "warn") {
                  bst.setHeld(!stopNow || Math.random() < diff.errorRate * 0.08, dt);
                } else {
                  bst.setHeld(false, dt);
                }
              }
              if (rlLight === "green") botRlReact[r.id] = 0;
              inp = bst.snapshot();
              controls.pulseBotPad(r.id, inp.held);
            } else {
              inp = inputs[r.id];
            }

            if (rlLight === "red" && inp.held && r.stun <= 0) {
              r.x = Math.max(120, r.x - 135);
              r.stun = 0.85;
              shake(5, 0.14);
              sound.zap();
              floatText.add("CAUGHT!", r.x + 20, laneY(idx) - 42, "#ef4444", 24, 0.75);
            } else if (inp.held && r.stun <= 0) {
              r.x += 170 * dt;
            }
            controls.setPadProgress(r.id, clamp((r.x - 150) / (rlFinishX - 150), 0, 1), rlLight === "red" ? "#ef4444" : "#10b981");

            if (r.x >= rlFinishX) {
              r.finished = true;
              r.finishTime = rlTimer;
              finishers += 1;
              const pts = [5, 3, 2, 1][finishers - 1] ?? 1;
              totalScores[r.id] += pts;
              particles.confetti(r.x, laneY(idx), 22);
              floatText.add(`#${finishers} +${pts}`, r.x - 30, laneY(idx) - 34, r.color, 28, 1.1);
              sound.lap();
              anyFinished = true;
            }
          });

          if (rlRunners.every((r) => r.finished) || rlTimer >= RLGL_MAX_TIME || (anyFinished && rlTimer >= 12)) {
            // Award distance tiebreak bonus for unfinished runners
            if (!rlRunners.every((r) => r.finished)) {
              const sortedUnfin = rlRunners.filter((r) => !r.finished).sort((a, b) => b.x - a.x);
              sortedUnfin.forEach((r, i) => {
                if (i === 0) totalScores[r.id] += 1;
              });
            }
            finished = true;
            finish(
              players.map((p) => ({
                id: p.id,
                score: totalScores[p.id],
                tiebreak: 0,
                statText: `${totalScores[p.id]} pts`,
              }))
            );
          }
        }
      },

      render(ctx) {
        if (stage === 1) {
          // Quick-Draw Treasure Stage
          const bg = qdPhase === "go" ? "#dcfce7" : qdFakePulse > 0 ? "#fef3c7" : "#fff7ed";
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);

          // Center signal emblem
          const cx = ARENA_W / 2;
          const cy = ARENA_H / 2 - 12;
          ctx.save();
          ctx.fillStyle = qdPhase === "go" ? "#16a34a" : "#e11d48";
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(cx, cy, qdPhase === "go" ? 148 : 128 + qdFakePulse * 40, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.font = '800 66px "Baloo 2", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(qdPhase === "go" ? "GRAB!" : qdPhase === "wait" ? "WAIT..." : "NEXT!", cx, cy - 8);
          ctx.font = "52px sans-serif";
          ctx.fillText(qdPhase === "go" ? "💎" : "⏱", cx, cy + 60);
          ctx.restore();

          drawHudBadge(ctx, `Stage 1/3 · Quick-Draw (${qdRound}/${QUICKDRAW_ROUNDS})`, cx, ARENA_H - 28);
        } else if (stage === 2) {
          // Hurdle Jump Stage
          const sky = ctx.createLinearGradient(0, 0, 0, ARENA_H);
          sky.addColorStop(0, "#7dd3fc");
          sky.addColorStop(1, "#e0f2fe");
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);

          hRunners.forEach((r, idx) => {
            const ly = laneY(idx);
            ctx.fillStyle = idx % 2 === 0 ? "#86efac" : "#4ade80";
            ctx.fillRect(0, ly, ARENA_W, 50);
            ctx.fillStyle = "#166534";
            ctx.fillRect(0, ly, ARENA_W, 4);

            // Obstacles
            for (const ob of hObstacles) {
              ctx.save();
              ctx.fillStyle = ob.kind === "rock" ? "#64748b" : "#b45309";
              ctx.strokeStyle = "#1d2433";
              ctx.lineWidth = 3;
              roundRect(ctx, ob.x - ob.w / 2, ly - ob.h, ob.w, ob.h, ob.kind === "rock" ? 14 : 6);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            // Bonus stars
            for (const st of hStars) {
              if (st.got.has(r.id)) continue;
              drawStar(ctx, st.x, ly - st.hOff, 19, 9, 5, "#facc15", "#92400e");
            }

            // Runner
            drawTeamAura(ctx, r.x, ly + r.y - 28, 28, r);
            ctx.save();
            ctx.translate(r.x, ly + r.y - 28);
            if (r.invuln > 0 && Math.floor(r.invuln * 14) % 2 === 0) ctx.globalAlpha = 0.5;
            ctx.fillStyle = r.color;
            ctx.strokeStyle = "#1d2433";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 28, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = "28px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(r.avatar, 0, 2);
            ctx.restore();
          });

          drawHudBadge(
            ctx,
            `Stage 2/3 · Hurdle Jump · ${Math.max(0, Math.ceil(HURDLE_DURATION - hTimer))}s`,
            ARENA_W / 2,
            ARENA_H - 28
          );
        } else {
          // Red Light, Green Light Stage
          ctx.fillStyle = "#fef3c7";
          ctx.fillRect(0, 0, ARENA_W, ARENA_H);

          // Finish line
          for (let y = 80; y < ARENA_H - 80; y += 24) {
            ctx.fillStyle = (Math.floor(y / 24) & 1) === 0 ? "#111827" : "#ffffff";
            ctx.fillRect(rlFinishX, y, 22, 24);
          }

          // Lanes & runners
          rlRunners.forEach((r, idx) => {
            const ly = laneY(idx);
            ctx.fillStyle = r.soft;
            ctx.fillRect(80, ly - 56, ARENA_W - 160, 66);
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(80, ly - 56, ARENA_W - 160, 66);

            drawTeamAura(ctx, r.x, ly - 23, 28, r);
            ctx.save();
            ctx.translate(r.x, ly - 23);
            ctx.fillStyle = r.color;
            ctx.strokeStyle = "#1d2433";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 28, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = "28px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(r.avatar, 0, 2);
            ctx.restore();
          });

          // Giant Traffic Signal Badge
          const sigColor = rlLight === "green" ? "#16a34a" : rlLight === "warn" ? "#f59e0b" : "#dc2626";
          drawHudBadge(
            ctx,
            rlLight === "green" ? "🟢 GREEN — RUN!" : rlLight === "warn" ? "🟡 STOP SOON!" : "🔴 RED — FREEZE!",
            ARENA_W / 2,
            88,
            sigColor,
            "#ffffff"
          );

          drawHudBadge(
            ctx,
            `Stage 3/3 · Red Light Green Light · ${Math.max(0, Math.ceil(RLGL_MAX_TIME - rlTimer))}s`,
            ARENA_W / 2,
            ARENA_H - 28
          );
        }

        drawScorePills(ctx, players, (p) => `⭐ ${totalScores[p.id]}`, 30);

        // Stage intro card
        if (stageBannerTimer > 0) {
          const labels = {
            1: ["STAGE 1", "Quick-Draw Treasure — Wait for GRAB!"],
            2: ["STAGE 2", "Hurdle Jump — Tap to hop obstacles!"],
            3: ["STAGE 3", "Red Light, Green Light — Hold on Green!"],
          };
          const [title, sub] = labels[stage];
          ctx.save();
          ctx.fillStyle = "rgba(29,36,51,0.88)";
          roundRect(ctx, ARENA_W / 2 - 330, ARENA_H / 2 - 73, 660, 146, 30);
          ctx.fill();
          ctx.fillStyle = "#fde047";
          ctx.font = '800 48px "Baloo 2", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(title, ARENA_W / 2, ARENA_H / 2 - 22);
          ctx.fillStyle = "#ffffff";
          ctx.font = '700 26px "Nunito", sans-serif';
          ctx.fillText(sub, ARENA_W / 2, ARENA_H / 2 + 28);
          ctx.restore();
        }
      },

      destroy() {},
    };
  },
};

import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  angleDiff,
  resolveCircleCircle,
  drawHudBadge,
  drawScorePills,
  drawTeamScoreboard,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS, isSameTeam, countAliveTeams, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2 + 12;
const START_RING_R = 290;
const MIN_RING_R = 115;
const SUMO_R = 36;
const TOTAL_ROUNDS = 3;
const ROUND_LIMIT = 30;

export default {
  id: "sumo",
  name: "Sumo Push",
  tagline: "Charge and bash rivals out of the shrinking dojo ring.",
  controlHint: "Hold to charge · Release to dash",
  accent: "#d97706",
  category: "party",
  padLabel: "CHARGE",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="26" fill="#fef3c7" stroke="#92400e" stroke-width="5"/>
    <circle cx="24" cy="32" r="10" fill="#ef4444" stroke="#1d2433" stroke-width="3.5"/>
    <circle cx="40" cy="32" r="10" fill="#2563eb" stroke="#1d2433" stroke-width="3.5"/>
    <path d="M32 18L36 26L32 24L28 26L32 18Z" fill="#f59e0b"/>
  </svg>`,

  create(api) {
    const { players, teamMode, teams, botDifficulty, sound, particles, shake, hitStop, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];

    let round = 1;
    let ringR = START_RING_R;
    let roundTimer = 0;
    let roundEndDelay = 0;
    let finished = false;
    let sumos = [];
    let dumpling = null;
    let dumplingTimer = 6;
    let botStates = [];
    let botChargeTarget = [];
    let waveTime = 0;

    const roundWins = {};
    const knockouts = {};
    const teamRoundWins = { heroes: 0, villains: 0 };
    const teamKOs = { heroes: 0, villains: 0 };
    players.forEach((p) => {
      roundWins[p.id] = 0;
      knockouts[p.id] = 0;
    });

    function startRound() {
      ringR = START_RING_R;
      roundTimer = 0;
      roundEndDelay = 0;
      dumpling = null;
      dumplingTimer = 5.5;
      botStates = players.map(() => new ButtonState());
      botChargeTarget = players.map(() => 0.35 + Math.random() * 0.45);

      sumos = players.map((p, idx) => {
        const a = (idx / players.length) * Math.PI * 2 + Math.PI / 4;
        const spawnR = Math.min(165, START_RING_R * 0.56);
        controls.setPadEliminated(p.id, false);
        return {
          ...p,
          x: CX + Math.cos(a) * spawnR,
          y: CY + Math.sin(a) * spawnR,
          vx: 0,
          vy: 0,
          r: SUMO_R,
          mass: 1,
          angle: a + Math.PI,
          spinDir: idx % 2 === 0 ? 1 : -1,
          charging: false,
          charge: 0,
          cooldown: 0,
          alive: true,
          bigTimer: 0,
          lastHitBy: null,
          lastHitTime: 0,
        };
      });
    }

    function updateBot(idx, s, dt) {
      const bst = botStates[idx];
      if (!s.alive) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }
      const dCenter = dist(s.x, s.y, CX, CY);
      const nearEdge = dCenter > ringR - 72;

      if (s.charging) {
        const wantRelease = s.charge >= botChargeTarget[idx] || (nearEdge && s.charge > 0.35);
        bst.setHeld(!wantRelease, dt);
        return bst.snapshot();
      }

      if (s.cooldown > 0) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }

      let aimAngle;
      if (nearEdge) {
        aimAngle = Math.atan2(CY - s.y, CX - s.x);
      } else if (dumpling && dist(s.x, s.y, dumpling.x, dumpling.y) < 220) {
        aimAngle = Math.atan2(dumpling.y - s.y, dumpling.x - s.x);
      } else {
        let target = null;
        let bestScore = -Infinity;
        for (const other of sumos) {
          if (other.id === s.id || !other.alive) continue;
          if (teamMode && isSameTeam(s, other)) continue;
          const od = dist(s.x, s.y, other.x, other.y);
          const edgeBonus = dist(other.x, other.y, CX, CY) * 0.6;
          const sc = edgeBonus - od;
          if (sc > bestScore) {
            bestScore = sc;
            target = other;
          }
        }
        if (!target) {
          bst.setHeld(false, dt);
          return bst.snapshot();
        }
        aimAngle = Math.atan2(target.y - s.y, target.x - s.x);
      }

      const ad = Math.abs(angleDiff(s.angle, aimAngle));
      if (ad < 0.16 + diff.aimSpread * 0.8) {
        botChargeTarget[idx] = nearEdge ? 0.52 : 0.45 + Math.random() * (0.45 * diff.skill);
        bst.setHeld(true, dt);
      } else {
        bst.setHeld(false, dt);
      }
      return bst.snapshot();
    }

    return {
      init() {
        round = 1;
        startRound();
      },

      update(dt, inputs) {
        if (finished) return;
        waveTime += dt;

        if (roundEndDelay > 0) {
          roundEndDelay -= dt;
          if (roundEndDelay <= 0) {
            if (round >= TOTAL_ROUNDS) {
              finished = true;
              const teamSummary = teamMode
                ? {
                    heroes: {
                      score: teamRoundWins.heroes,
                      tiebreak: teamKOs.heroes,
                      statText: `${teamRoundWins.heroes} win${teamRoundWins.heroes === 1 ? "" : "s"} · ${teamKOs.heroes} KO`,
                    },
                    villains: {
                      score: teamRoundWins.villains,
                      tiebreak: teamKOs.villains,
                      statText: `${teamRoundWins.villains} win${teamRoundWins.villains === 1 ? "" : "s"} · ${teamKOs.villains} KO`,
                    },
                  }
                : null;
              finish(
                players.map((p) => ({
                  id: p.id,
                  score: roundWins[p.id],
                  tiebreak: knockouts[p.id],
                  statText: `${roundWins[p.id]} win${roundWins[p.id] === 1 ? "" : "s"} · ${knockouts[p.id]} KO`,
                })),
                teamSummary
              );
            } else {
              round += 1;
              startRound();
            }
          }
          return;
        }

        roundTimer += dt;
        ringR = Math.max(MIN_RING_R, START_RING_R - Math.max(0, roundTimer - 3) * 8.5);

        dumplingTimer -= dt;
        if (dumplingTimer <= 0 && !dumpling && ringR > 165) {
          dumplingTimer = 9;
          const a = Math.random() * Math.PI * 2;
          const dr = Math.random() * (ringR - 75);
          dumpling = { x: CX + Math.cos(a) * dr, y: CY + Math.sin(a) * dr, r: 26, pulse: 0 };
        }
        if (dumpling) dumpling.pulse += dt * 5;

        sumos.forEach((s, idx) => {
          if (!s.alive) {
            controls.setPadProgress(s.id, 0);
            return;
          }
          const inp = s.isBot ? updateBot(idx, s, dt) : inputs[s.id];
          if (s.isBot) controls.pulseBotPad(s.id, inp.held);

          s.cooldown = Math.max(0, s.cooldown - dt);
          s.lastHitTime = Math.max(0, s.lastHitTime - dt);
          if (s.bigTimer > 0) {
            s.bigTimer -= dt;
            if (s.bigTimer <= 0) {
              s.r = SUMO_R;
              s.mass = 1;
            }
          }

          if (inp.justPressed && s.cooldown <= 0) {
            s.charging = true;
            s.charge = 0.22;
          }
          if (s.charging && inp.held) {
            s.charge = Math.min(1, s.charge + dt * 1.15);
            controls.setPadProgress(s.id, s.charge, "#fde047");
          } else if (s.charging && !inp.held) {
            const dashSpeed = 360 + s.charge * 520;
            s.vx += Math.cos(s.angle) * dashSpeed;
            s.vy += Math.sin(s.angle) * dashSpeed;
            s.charging = false;
            s.charge = 0;
            s.cooldown = 0.28;
            s.spinDir *= -1;
            particles.spark(s.x - Math.cos(s.angle) * s.r, s.y - Math.sin(s.angle) * s.r, "#fef3c7", 8, 190);
            sound.launch();
            controls.setPadProgress(s.id, 0);
          } else {
            s.angle += s.spinDir * 2.85 * dt;
            controls.setPadProgress(s.id, s.cooldown > 0 ? 0 : 0.15, "rgba(255,255,255,0.6)");
          }

          const drag = Math.pow(0.92, dt * 60);
          s.vx *= drag;
          s.vy *= drag;
          s.x += s.vx * dt;
          s.y += s.vy * dt;

          if (dumpling && dist(s.x, s.y, dumpling.x, dumpling.y) < s.r + dumpling.r) {
            s.r = SUMO_R + 11;
            s.mass = 1.9;
            s.bigTimer = 6.5;
            particles.ring(dumpling.x, dumpling.y, "#fbbf24", 66, 0.35, 6);
            floatText.add("HEAVY!", s.x, s.y - 42, "#f59e0b", 28, 0.85);
            sound.ding();
            dumpling = null;
          }
        });

        for (let i = 0; i < sumos.length; i++) {
          for (let j = i + 1; j < sumos.length; j++) {
            const a = sumos[i];
            const b = sumos[j];
            if (!a.alive || !b.alive) continue;
            const impact = resolveCircleCircle(a, b, 1.25);
            if (impact > 10) {
              if (!teamMode || !isSameTeam(a, b)) {
                a.lastHitBy = b.id;
                a.lastHitTime = 3.0;
                b.lastHitBy = a.id;
                b.lastHitTime = 3.0;
              }
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              particles.spark(mx, my, "#ffffff", 10, 220 + impact * 0.4);
              particles.ring(mx, my, "#fef3c7", 40 + Math.min(35, impact * 0.08), 0.24, 5);
              sound.bump(impact / 650);
              if (impact > 260) {
                shake(Math.min(11, impact / 55), 0.16);
                hitStop(0.032);
              }
            }
          }
        }

        for (const s of sumos) {
          if (!s.alive) continue;
          if (dist(s.x, s.y, CX, CY) > ringR + s.r * 0.45) {
            s.alive = false;
            controls.setPadEliminated(s.id, true);
            if (s.lastHitTime > 0 && s.lastHitBy !== null && s.lastHitBy !== s.id) {
              const hitter = sumos.find((x) => x.id === s.lastHitBy);
              if (!teamMode || !isSameTeam(hitter, s)) {
                knockouts[s.lastHitBy] += 1;
                if (teamMode && hitter?.team) teamKOs[hitter.team] += 1;
              }
            }
            particles.ring(s.x, s.y, "#bae6fd", 92, 0.55, 8);
            particles.burst(s.x, s.y, "#e0f2fe", 18, 220, 9, 0.65);
            sound.splash();
            shake(8, 0.2);
            floatText.add("SPLASH!", s.x, s.y, "#38bdf8", 32, 0.85);
          }
        }

        if (teamMode) {
          const aliveTeams = countAliveTeams(sumos);
          if (aliveTeams.size <= 1 || roundTimer >= ROUND_LIMIT) {
            let winTeam = null;
            if (aliveTeams.size === 1) {
              winTeam = Array.from(aliveTeams)[0];
            } else if (aliveTeams.size > 1) {
              const hAlive = sumos.filter((s) => s.alive && s.team === "heroes");
              const vAlive = sumos.filter((s) => s.alive && s.team === "villains");
              if (hAlive.length > vAlive.length) winTeam = "heroes";
              else if (vAlive.length > hAlive.length) winTeam = "villains";
              else {
                const hMin = Math.min(...hAlive.map((s) => dist(s.x, s.y, CX, CY)));
                const vMin = Math.min(...vAlive.map((s) => dist(s.x, s.y, CX, CY)));
                winTeam = hMin < vMin ? "heroes" : vMin < hMin ? "villains" : null;
              }
            }
            if (winTeam) {
              teamRoundWins[winTeam] += 1;
              sumos.filter((s) => s.team === winTeam).forEach((s) => {
                roundWins[s.id] += 1;
              });
              const tm = teams[winTeam];
              particles.confetti(CX, CY, 32);
              floatText.add(`${tm.icon} ${tm.name} Win!`, CX, CY - 24, tm.bright, 42, 1.5);
              sound.lap();
            } else {
              floatText.add("Double Splash!", CX, CY - 24, "#e0f2fe", 40, 1.3);
            }
            roundEndDelay = 1.6;
          }
        } else {
          const alive = sumos.filter((s) => s.alive);
          if (alive.length <= 1 || roundTimer >= ROUND_LIMIT) {
            if (alive.length === 1) {
              const w = alive[0];
              roundWins[w.id] += 1;
              particles.confetti(w.x, w.y, 28);
              floatText.add(`${w.avatar} ${w.displayName || w.name} Wins!`, CX, CY - 24, w.color, 44, 1.5);
              sound.lap();
            } else if (alive.length > 1) {
              alive.sort((a, b) => dist(a.x, a.y, CX, CY) - dist(b.x, b.y, CX, CY));
              const w = alive[0];
              roundWins[w.id] += 1;
              floatText.add(`${w.avatar} Center Win!`, CX, CY - 24, w.color, 40, 1.4);
              sound.lap();
            } else {
              floatText.add("Double Splash!", CX, CY - 24, "#e0f2fe", 40, 1.3);
            }
            roundEndDelay = 1.6;
          }
        }
      },

      render(ctx) {
        const water = ctx.createRadialGradient(CX, CY, 120, CX, CY, 760);
        water.addColorStop(0, "#38bdf8");
        water.addColorStop(0.55, "#0284c7");
        water.addColorStop(1, "#0c4a6e");
        ctx.fillStyle = water;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        ctx.save();
        ctx.strokeStyle = "rgba(224, 242, 254, 0.24)";
        ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) {
          const r = ringR + 30 + ((waveTime * 28 + i * 70) % 210);
          ctx.globalAlpha = clamp(1 - (r - ringR) / 220, 0, 0.35);
          ctx.beginPath();
          ctx.arc(CX, CY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        if (roundTimer > 2 && ringR > MIN_RING_R + 4) {
          ctx.save();
          ctx.strokeStyle = "rgba(254, 202, 202, 0.65)";
          ctx.lineWidth = 6;
          ctx.setLineDash([16, 12]);
          ctx.beginPath();
          ctx.arc(CX, CY, ringR + 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        ctx.fillStyle = "rgba(12, 74, 110, 0.48)";
        ctx.beginPath();
        ctx.arc(CX, CY + 14, ringR + 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#b45309";
        ctx.beginPath();
        ctx.arc(CX, CY, ringR + 6, 0, Math.PI * 2);
        ctx.fill();

        const tatami = ctx.createRadialGradient(CX - 40, CY - 40, 20, CX, CY, ringR);
        tatami.addColorStop(0, "#fef9e7");
        tatami.addColorStop(0.75, "#f3dfb4");
        tatami.addColorStop(1, "#dfc086");
        ctx.fillStyle = tatami;
        ctx.beginPath();
        ctx.arc(CX, CY, ringR - 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#b91c1c";
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(CX, CY, Math.max(40, ringR * 0.45), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.strokeStyle = "#fffbeb";
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(CX, CY, ringR - 6, 0, Math.PI * 2);
        ctx.stroke();

        if (dumpling) {
          const sc = 1 + Math.sin(dumpling.pulse) * 0.1;
          ctx.save();
          ctx.translate(dumpling.x, dumpling.y);
          ctx.scale(sc, sc);
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath();
          ctx.arc(0, 6, dumpling.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fbbf24";
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, dumpling.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "30px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🥟", 0, 1);
          ctx.restore();
        }

        for (const s of sumos) {
          if (!s.alive) continue;
          drawTeamAura(ctx, s.x, s.y, s.r, s);
          ctx.save();
          ctx.translate(s.x, s.y);

          ctx.save();
          ctx.rotate(s.angle);
          const arrowLen = s.charging ? s.r + 24 + s.charge * 56 : s.r + 28;
          ctx.strokeStyle = s.charging ? "#facc15" : s.color;
          ctx.lineWidth = s.charging ? 9 : 6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(s.r + 4, 0);
          ctx.lineTo(arrowLen, 0);
          ctx.stroke();
          ctx.fillStyle = s.charging ? "#facc15" : s.color;
          ctx.beginPath();
          ctx.moveTo(arrowLen + 13, 0);
          ctx.lineTo(arrowLen - 7, -11);
          ctx.lineTo(arrowLen - 7, 11);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          if (s.charging) {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.arc(0, 0, s.r + 13, -Math.PI / 2, -Math.PI / 2 + s.charge * Math.PI * 2);
            ctx.stroke();
          }

          const sx = s.charging ? 1 - s.charge * 0.14 : 1;
          const sy = s.charging ? 1 + s.charge * 0.14 : 1;
          ctx.scale(sx, sy);

          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.beginPath();
          ctx.arc(-2, 7, s.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = s.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, s.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = "34px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(s.avatar, 0, 1);

          if (s.bigTimer > 0) {
            ctx.strokeStyle = "#f59e0b";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, s.r + 6, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        if (teamMode) {
          drawTeamScoreboard(ctx, `★ ${teamRoundWins.heroes}`, `★ ${teamRoundWins.villains}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `★ ${roundWins[p.id]}`, 30);
        }
        drawHudBadge(
          ctx,
          `Round ${round}/${TOTAL_ROUNDS} · Ring ${Math.round((ringR / START_RING_R) * 100)}%`,
          CX,
          ARENA_H - 28
        );
      },

      destroy() {},
    };
  },
};

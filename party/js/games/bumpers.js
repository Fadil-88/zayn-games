import {
  ARENA_W,
  ARENA_H,
  dist,
  angleDiff,
  resolveCircleCircle,
  roundRect,
  drawHudBadge,
  drawScorePills,
  drawTeamScoreboard,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS, isSameTeam, countAliveTeams, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const TL = 96;
const TR = ARENA_W - 96;
const TT = 72;
const TB = ARENA_H - 72;
const CX = ARENA_W / 2;
const CY = ARENA_H / 2;
const PUCK_R = 32;
const POCKET_R = 38;
const MAX_LIVES = 3;
const MAX_TIME = 60;

const POCKETS = [
  { x: TL + 6, y: TT + 6 },
  { x: CX, y: TT - 4 },
  { x: TR - 6, y: TT + 6 },
  { x: TL + 6, y: TB - 6 },
  { x: CX, y: TB + 4 },
  { x: TR - 6, y: TB - 6 },
];

const SPAWNS = [
  { x: TL + 175, y: TB - 140, a: -0.5 },
  { x: TR - 175, y: TB - 140, a: -Math.PI + 0.5 },
  { x: TL + 175, y: TT + 140, a: 0.5 },
  { x: TR - 175, y: TT + 140, a: Math.PI - 0.5 },
];

export default {
  id: "bumpers",
  name: "Knock-Out Pool",
  tagline: "Pull back and launch your bumper! Sink rivals into the pockets.",
  controlHint: "Hold to aim & pull · Release to shoot",
  accent: "#0f766e",
  category: "sports",
  padLabel: "PULL / HIT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="14" width="52" height="36" rx="10" fill="#14b8a6" stroke="#78350f" stroke-width="5"/>
    <circle cx="10" cy="18" r="5" fill="#111827"/>
    <circle cx="54" cy="18" r="5" fill="#111827"/>
    <circle cx="10" cy="46" r="5" fill="#111827"/>
    <circle cx="54" cy="46" r="5" fill="#111827"/>
    <circle cx="26" cy="32" r="8" fill="#ef4444" stroke="#fff" stroke-width="2.5"/>
    <circle cx="41" cy="32" r="8" fill="#fbbf24" stroke="#fff" stroke-width="2.5"/>
  </svg>`,

  create(api) {
    const { players, teamMode, teams, botDifficulty, sound, particles, shake, hitStop, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];

    let pucks = [];
    let coins = [];
    let coinTimer = 2.5;
    let elapsed = 0;
    let finished = false;
    let endDelay = 0;
    let botStates = [];
    let botChargeGoal = [];
    let koOrder = 0;

    function spawnPuck(k) {
      const sp = SPAWNS[k.id];
      k.x = sp.x;
      k.y = sp.y;
      k.vx = 0;
      k.vy = 0;
      k.charging = false;
      k.charge = 0;
      k.shield = 1.6;
    }

    function initGame() {
      elapsed = 0;
      endDelay = 0;
      koOrder = 0;
      coins = [{ x: CX, y: CY, r: 20, pulse: 0 }];
      coinTimer = 5;
      botStates = players.map(() => new ButtonState());
      botChargeGoal = players.map(() => 0.65);

      pucks = players.map((p, idx) => {
        const sp = SPAWNS[p.id];
        controls.setPadEliminated(p.id, false);
        return {
          ...p,
          x: sp.x,
          y: sp.y,
          vx: 0,
          vy: 0,
          r: PUCK_R,
          mass: 1,
          angle: sp.a,
          spinDir: idx % 2 === 0 ? 1 : -1,
          charging: false,
          charge: 0,
          lives: MAX_LIVES,
          coins: 0,
          shield: 0,
          alive: true,
          koRank: 99,
          lastHitBy: null,
          lastHitTime: 0,
        };
      });
    }

    function updateBot(idx, k, dt) {
      const bst = botStates[idx];
      if (!k.alive) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }
      const speed = Math.hypot(k.vx, k.vy);
      if (k.charging) {
        bst.setHeld(k.charge < botChargeGoal[idx], dt);
        return bst.snapshot();
      }
      if (speed > 45) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }

      let target = null;
      let bestDist = Infinity;
      for (const other of pucks) {
        if (other.id === k.id || !other.alive) continue;
        if (teamMode && isSameTeam(k, other)) continue;
        const d = dist(k.x, k.y, other.x, other.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
        }
      }
      if (coins.length > 0 && (!target || Math.random() < 0.35)) {
        target = coins[0];
      }
      if (!target) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }
      const wantAng = Math.atan2(target.y - k.y, target.x - k.x);
      const ad = Math.abs(angleDiff(k.angle, wantAng));
      if (ad < 0.14 + diff.aimSpread * 0.75) {
        botChargeGoal[idx] = 0.52 + Math.random() * 0.42 * diff.skill;
        bst.setHeld(true, dt);
      } else {
        bst.setHeld(false, dt);
      }
      return bst.snapshot();
    }

    function sinkPuck(k) {
      k.lives -= 1;
      particles.ring(k.x, k.y, "#fde047", 60, 0.38, 6);
      particles.burst(k.x, k.y, k.color, 14, 180, 7, 0.45);
      sound.splash();
      shake(8, 0.2);

      if (k.lives <= 0) {
        k.alive = false;
        koOrder += 1;
        k.koRank = koOrder;
        controls.setPadEliminated(k.id, true);
        floatText.add("OUT!", k.x, k.y - 16, k.color, 34, 0.9);
      } else {
        floatText.add(`${k.lives}♥ left`, k.x, k.y - 16, "#fff", 28, 0.8);
        spawnPuck(k);
      }
    }

    function teamLives(teamId) {
      return pucks.filter((k) => k.team === teamId).reduce((a, b) => a + Math.max(0, b.lives), 0);
    }

    return {
      init() {
        initGame();
      },

      update(dt, inputs) {
        if (finished) return;
        if (endDelay > 0) {
          endDelay -= dt;
          if (endDelay <= 0) {
            finished = true;
            const results = players.map((p) => {
              const k = pucks.find((x) => x.id === p.id);
              return {
                id: p.id,
                score: k.lives * 100 + k.coins * 10 + (k.alive ? 50 : k.koRank),
                tiebreak: k.coins,
                statText: `${Math.max(0, k.lives)}♥ · ${k.coins}🪙`,
              };
            });
            let teamSummary = null;
            if (teamMode) {
              const buildTeam = (teamId) => {
                const ms = pucks.filter((k) => k.team === teamId);
                const aliveCnt = ms.filter((k) => k.alive).length;
                const lives = ms.reduce((acc, k) => acc + Math.max(0, k.lives), 0);
                const cSum = ms.reduce((acc, k) => acc + k.coins, 0);
                const avgLives = lives / Math.max(1, ms.length);
                const avgCoins = cSum / Math.max(1, ms.length);
                return {
                  score: (aliveCnt > 0 ? 1000 : 0) + avgLives * 100 + avgCoins * 10,
                  tiebreak: avgCoins,
                  statText: `${lives}♥ · ${cSum}🪙${aliveCnt > 0 ? ` · ${aliveCnt} alive` : ""}`,
                };
              };
              teamSummary = { heroes: buildTeam("heroes"), villains: buildTeam("villains") };
            }
            finish(results, teamSummary);
          }
          return;
        }

        elapsed += dt;
        coinTimer -= dt;
        if (coinTimer <= 0 && coins.length < 3) {
          coinTimer = 6.5;
          coins.push({
            x: TL + 140 + Math.random() * (TR - TL - 280),
            y: TT + 110 + Math.random() * (TB - TT - 220),
            r: 20,
            pulse: 0,
          });
        }
        for (const c of coins) c.pulse += dt * 4;

        pucks.forEach((k, idx) => {
          if (!k.alive) {
            controls.setPadProgress(k.id, 0);
            return;
          }
          const inp = k.isBot ? updateBot(idx, k, dt) : inputs[k.id];
          if (k.isBot) controls.pulseBotPad(k.id, inp.held);

          k.shield = Math.max(0, k.shield - dt);
          k.lastHitTime = Math.max(0, k.lastHitTime - dt);

          const speed = Math.hypot(k.vx, k.vy);
          const readyToAim = speed < 55;

          if (inp.justPressed && readyToAim) {
            k.charging = true;
            k.charge = 0.25;
          }
          if (k.charging && inp.held) {
            k.charge = Math.min(1, k.charge + dt * 1.15);
            controls.setPadProgress(k.id, k.charge, "#fde047");
          } else if (k.charging && !inp.held) {
            const launchSpd = 320 + k.charge * 640;
            k.vx = Math.cos(k.angle) * launchSpd;
            k.vy = Math.sin(k.angle) * launchSpd;
            k.charging = false;
            k.charge = 0;
            k.spinDir *= -1;
            particles.spark(k.x - Math.cos(k.angle) * k.r, k.y - Math.sin(k.angle) * k.r, "#fff", 8, 170);
            sound.launch();
            controls.setPadProgress(k.id, 0);
          } else {
            if (readyToAim) k.angle += k.spinDir * 2.55 * dt;
            controls.setPadProgress(k.id, readyToAim ? 0.2 : 0, "rgba(255,255,255,0.65)");
          }

          const drag = Math.pow(0.968, dt * 60);
          k.vx *= drag;
          k.vy *= drag;
          if (Math.hypot(k.vx, k.vy) < 8) {
            k.vx = 0;
            k.vy = 0;
          }
          k.x += k.vx * dt;
          k.y += k.vy * dt;

          if (k.x - k.r < TL) {
            k.x = TL + k.r;
            k.vx = Math.abs(k.vx) * 0.88;
            sound.bounce();
          }
          if (k.x + k.r > TR) {
            k.x = TR - k.r;
            k.vx = -Math.abs(k.vx) * 0.88;
            sound.bounce();
          }
          if (k.y - k.r < TT) {
            k.y = TT + k.r;
            k.vy = Math.abs(k.vy) * 0.88;
            sound.bounce();
          }
          if (k.y + k.r > TB) {
            k.y = TB - k.r;
            k.vy = -Math.abs(k.vy) * 0.88;
            sound.bounce();
          }

          for (let i = coins.length - 1; i >= 0; i--) {
            if (dist(k.x, k.y, coins[i].x, coins[i].y) < k.r + coins[i].r) {
              k.coins += 1;
              particles.ring(coins[i].x, coins[i].y, "#fbbf24", 46, 0.28, 4);
              floatText.add("+1🪙", coins[i].x, coins[i].y - 14, "#fde047", 28, 0.7);
              sound.ding();
              coins.splice(i, 1);
            }
          }
        });

        for (let i = 0; i < pucks.length; i++) {
          for (let j = i + 1; j < pucks.length; j++) {
            const a = pucks[i];
            const b = pucks[j];
            if (!a.alive || !b.alive) continue;
            const impact = resolveCircleCircle(a, b, 1.02);
            if (impact > 18) {
              if (!teamMode || !isSameTeam(a, b)) {
                a.lastHitBy = b.id;
                a.lastHitTime = 3;
                b.lastHitBy = a.id;
                b.lastHitTime = 3;
              }
              particles.spark((a.x + b.x) / 2, (a.y + b.y) / 2, "#fff", 8, 190);
              sound.bump(impact / 600);
              if (impact > 300) {
                shake(6, 0.12);
                hitStop(0.025);
              }
            }
          }
        }

        for (const k of pucks) {
          if (!k.alive || k.shield > 0) continue;
          for (const pk of POCKETS) {
            const d = dist(k.x, k.y, pk.x, pk.y);
            if (d < POCKET_R + 22 && d > 1) {
              k.vx += ((pk.x - k.x) / d) * 260 * dt;
              k.vy += ((pk.y - k.y) / d) * 260 * dt;
            }
            if (d < POCKET_R + 6) {
              sinkPuck(k);
              break;
            }
          }
        }

        if (teamMode) {
          const aliveTeams = countAliveTeams(pucks);
          if (aliveTeams.size <= 1 || elapsed >= MAX_TIME) {
            if (aliveTeams.size === 1) {
              const winTeam = Array.from(aliveTeams)[0];
              const tm = teams[winTeam];
              particles.confetti(CX, CY, 34);
              floatText.add(`${tm.icon} ${tm.name} Win!`, CX, CY, tm.bright, 44, 1.3);
              sound.lap();
            } else {
              floatText.add("Time Up!", CX, CY, "#fde047", 44, 1.2);
            }
            endDelay = 1.4;
          }
        } else {
          const alive = pucks.filter((k) => k.alive);
          if (alive.length <= 1 || elapsed >= MAX_TIME) {
            if (alive.length === 1) {
              particles.confetti(alive[0].x, alive[0].y, 32);
              floatText.add(`${alive[0].avatar} Wins!`, CX, CY, alive[0].color, 46, 1.3);
              sound.lap();
            } else {
              floatText.add("Time Up!", CX, CY, "#fde047", 44, 1.2);
            }
            endDelay = 1.4;
          }
        }
      },

      render(ctx) {
        ctx.fillStyle = "#5c371b";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        roundRect(ctx, TL - 22, TT - 22, TR - TL + 44, TB - TT + 44, 24);
        ctx.fillStyle = "#8c5a32";
        ctx.fill();

        const felt = ctx.createRadialGradient(CX, CY, 60, CX, CY, 620);
        felt.addColorStop(0, "#14b8a6");
        felt.addColorStop(1, "#0f766e");
        ctx.fillStyle = felt;
        ctx.fillRect(TL, TT, TR - TL, TB - TT);

        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(CX, CY, 90, 0, Math.PI * 2);
        ctx.stroke();

        for (const pk of POCKETS) {
          ctx.fillStyle = "#0b1120";
          ctx.strokeStyle = "#d97706";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        for (const c of coins) {
          const sc = 1 + Math.sin(c.pulse) * 0.1;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(sc, sc);
          ctx.fillStyle = "#fbbf24";
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fef3c7";
          ctx.font = '800 20px "Baloo 2", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("★", 0, 1);
          ctx.restore();
        }

        for (const k of pucks) {
          if (!k.alive) continue;
          const speed = Math.hypot(k.vx, k.vy);
          const readyToAim = speed < 55;

          if (readyToAim || k.charging) {
            ctx.save();
            ctx.translate(k.x, k.y);
            ctx.rotate(k.angle);
            if (k.charging) {
              const pull = 18 + k.charge * 62;
              ctx.strokeStyle = "#fde047";
              ctx.lineWidth = 6;
              ctx.beginPath();
              ctx.moveTo(-pull, 0);
              ctx.lineTo(0, -22);
              ctx.moveTo(-pull, 0);
              ctx.lineTo(0, 22);
              ctx.stroke();
            }
            const guideLen = k.charging ? k.r + 38 + k.charge * 92 : k.r + 42;
            ctx.strokeStyle = k.charging ? "#fde047" : "rgba(255,255,255,0.72)";
            ctx.lineWidth = k.charging ? 7 : 5;
            ctx.setLineDash([8, 7]);
            ctx.beginPath();
            ctx.moveTo(k.r + 5, 0);
            ctx.lineTo(guideLen, 0);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = k.charging ? "#fde047" : "#fff";
            ctx.beginPath();
            ctx.moveTo(guideLen + 12, 0);
            ctx.lineTo(guideLen - 7, -10);
            ctx.lineTo(guideLen - 7, 10);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          drawTeamAura(ctx, k.x, k.y, k.r, k);

          ctx.save();
          ctx.translate(k.x, k.y);
          ctx.fillStyle = "rgba(0,0,0,0.32)";
          ctx.beginPath();
          ctx.arc(2, 6, k.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = k.color;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, k.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = "30px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(k.avatar, 0, 1);

          if (k.shield > 0) {
            ctx.strokeStyle = "#bae6fd";
            ctx.lineWidth = 5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, k.r + 10, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        }

        if (teamMode) {
          drawTeamScoreboard(ctx, `♥ ${teamLives("heroes")}`, `♥ ${teamLives("villains")}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(
            ctx,
            players,
            (p) => {
              const k = pucks.find((x) => x.id === p.id);
              return `${"♥".repeat(Math.max(0, k.lives))} ${k.coins > 0 ? `🪙${k.coins}` : ""}`.trim() || "OUT";
            },
            30
          );
        }
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },

      destroy() {},
    };
  },
};

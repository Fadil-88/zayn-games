import {
  ARENA_W,
  ARENA_H,
  dist,
  angleDiff,
  drawHudBadge,
  drawScorePills,
  drawTeamScoreboard,
  drawTeamAura,
} from "../engine.js";
import { DIFFICULTY_PARAMS, isSameTeam, countAliveTeams, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const PAD_X = 64;
const PAD_Y = 58;
const MAX_TIME = 45;
const HEAD_R = 17;
const SPEED = 215;
const TURN_RATE = 3.55;
const SEG_SPACING = 7;

const SPAWNS = [
  { x: 240, y: ARENA_H - 180, a: -0.4 },
  { x: ARENA_W - 240, y: ARENA_H - 180, a: Math.PI + 0.4 },
  { x: 240, y: 190, a: 0.4 },
  { x: ARENA_W - 240, y: 190, a: Math.PI - 0.4 },
];

export default {
  id: "snake",
  name: "Snake Arena",
  tagline: "Gobble apples to grow! Cut off rivals and don't hit a tail.",
  controlHint: "Hold to curve · Release flips direction",
  accent: "#059669",
  category: "action",
  padLabel: "CURVE",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M14 48C14 34 30 34 30 24C30 14 48 14 48 26" stroke="#10b981" stroke-width="11" stroke-linecap="round"/>
    <path d="M14 48C14 34 30 34 30 24C30 14 48 14 48 26" stroke="#d1fae5" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 6"/>
    <circle cx="48" cy="27" r="7" fill="#047857"/>
    <circle cx="46" cy="25" r="2" fill="#fff"/>
    <circle cx="51" cy="25" r="2" fill="#fff"/>
    <circle cx="46" cy="48" r="6" fill="#ef4444" stroke="#7f1d1d" stroke-width="2"/>
  </svg>`,

  create(api) {
    const { players, teamMode, teams, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];

    let snakes = [];
    let fruits = [];
    let elapsed = 0;
    let fruitTimer = 0;
    let finished = false;
    let endDelay = 0;
    let botStates = [];
    let deathOrder = 0;

    function spawnFruit(x, y, golden = false) {
      if (x === undefined || y === undefined) {
        x = PAD_X + 60 + Math.random() * (ARENA_W - (PAD_X + 60) * 2);
        y = PAD_Y + 60 + Math.random() * (ARENA_H - (PAD_Y + 60) * 2);
      }
      fruits.push({
        x,
        y,
        r: golden ? 19 : 15,
        golden,
        pts: golden ? 3 : 1,
        pulse: Math.random() * Math.PI * 2,
      });
    }

    function initGame() {
      elapsed = 0;
      endDelay = 0;
      deathOrder = 0;
      fruits = [];
      botStates = players.map(() => new ButtonState());

      snakes = players.map((p, idx) => {
        const sp = SPAWNS[p.id];
        const pts = [];
        for (let i = 0; i < 20; i++) {
          pts.push({
            x: sp.x - Math.cos(sp.a) * i * SEG_SPACING,
            y: sp.y - Math.sin(sp.a) * i * SEG_SPACING,
          });
        }
        controls.setPadEliminated(p.id, false);
        return {
          ...p,
          x: sp.x,
          y: sp.y,
          angle: sp.a,
          turnDir: idx % 2 === 0 ? -1 : 1,
          pts,
          targetLen: 20,
          score: 0,
          alive: true,
          survivedAt: 999,
        };
      });

      for (let i = 0; i < 6; i++) spawnFruit();
      spawnFruit(ARENA_W / 2, ARENA_H / 2, true);
    }

    function isDangerAt(x, y, selfSnake) {
      if (x < PAD_X + 18 || x > ARENA_W - PAD_X - 18 || y < PAD_Y + 18 || y > ARENA_H - PAD_Y - 18) {
        return true;
      }
      for (const s of snakes) {
        if (!s.alive) continue;
        if (teamMode && s.id !== selfSnake.id && isSameTeam(selfSnake, s)) continue;
        const startIdx = s.id === selfSnake.id ? 16 : 0;
        for (let i = startIdx; i < s.pts.length; i += 2) {
          if (dist(x, y, s.pts[i].x, s.pts[i].y) < HEAD_R * 1.8) return true;
        }
      }
      return false;
    }

    function updateBot(idx, s, dt) {
      const bst = botStates[idx];
      if (!s.alive) {
        bst.setHeld(false, dt);
        return bst.snapshot();
      }
      const probeDist = 72 + diff.skill * 34;
      const straightDanger =
        isDangerAt(s.x + Math.cos(s.angle) * probeDist, s.y + Math.sin(s.angle) * probeDist, s) ||
        isDangerAt(s.x + Math.cos(s.angle) * (probeDist * 0.55), s.y + Math.sin(s.angle) * (probeDist * 0.55), s);

      const turnAngle = s.angle + s.turnDir * 0.58;
      const turnDanger = isDangerAt(
        s.x + Math.cos(turnAngle) * probeDist,
        s.y + Math.sin(turnAngle) * probeDist,
        s
      );

      let wantHold = false;
      if (straightDanger) {
        if (!turnDanger) wantHold = true;
        else wantHold = !bst.held;
      } else {
        let nearest = null;
        let bd = Infinity;
        for (const f of fruits) {
          const d = dist(s.x, s.y, f.x, f.y);
          if (d < bd) {
            bd = d;
            nearest = f;
          }
        }
        if (nearest) {
          const fa = Math.atan2(nearest.y - s.y, nearest.x - s.x);
          const ad = angleDiff(s.angle, fa);
          if (Math.sign(ad) === s.turnDir && Math.abs(ad) > 0.25 && !turnDanger) {
            wantHold = true;
          } else if (Math.sign(ad) !== s.turnDir && Math.abs(ad) > 0.7 && bst.held) {
            wantHold = false;
          }
        }
      }

      bst.setHeld(wantHold, dt);
      return bst.snapshot();
    }

    function killSnake(s) {
      if (!s.alive) return;
      s.alive = false;
      deathOrder += 1;
      s.survivedAt = deathOrder;
      controls.setPadEliminated(s.id, true);
      particles.burst(s.x, s.y, s.color, 18, 240, 8, 0.55);
      sound.zap();
      shake(7, 0.18);
      floatText.add("CRASH!", s.x, s.y - 20, s.color, 30, 0.8);
      for (let i = 4; i < s.pts.length && fruits.length < 18; i += 10) {
        spawnFruit(s.pts[i].x, s.pts[i].y, i % 20 === 4);
      }
    }

    function teamFruit(teamId) {
      return snakes.filter((s) => s.team === teamId).reduce((a, b) => a + b.score, 0);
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
              const s = snakes.find((x) => x.id === p.id);
              const survivalBonus = s.alive ? 10 : s.survivedAt;
              return {
                id: p.id,
                score: survivalBonus * 100 + s.score,
                tiebreak: s.score,
                statText: `${s.score} pts${s.alive ? " · Alive" : ""}`,
              };
            });
            let teamSummary = null;
            if (teamMode) {
              const buildTeam = (teamId) => {
                const ms = snakes.filter((s) => s.team === teamId);
                const aliveCnt = ms.filter((s) => s.alive).length;
                const apples = ms.reduce((acc, s) => acc + s.score, 0);
                return {
                  score: aliveCnt > 0 ? 1000 + aliveCnt * 100 + apples : apples,
                  tiebreak: apples,
                  statText: `${apples} 🍎${aliveCnt > 0 ? ` · ${aliveCnt} alive` : ""}`,
                };
              };
              teamSummary = { heroes: buildTeam("heroes"), villains: buildTeam("villains") };
            }
            finish(results, teamSummary);
          }
          return;
        }

        elapsed += dt;
        fruitTimer += dt;
        if (fruitTimer > 2.8 && fruits.length < 10) {
          fruitTimer = 0;
          spawnFruit(undefined, undefined, Math.random() < 0.25);
        }
        for (const f of fruits) f.pulse += dt * 4;

        snakes.forEach((s, idx) => {
          if (!s.alive) {
            controls.setPadProgress(s.id, 0);
            return;
          }
          const inp = s.isBot ? updateBot(idx, s, dt) : inputs[s.id];
          if (s.isBot) controls.pulseBotPad(s.id, inp.held);

          if (inp.justReleased) s.turnDir *= -1;
          if (inp.held) {
            s.angle += s.turnDir * TURN_RATE * dt;
            controls.setPadAction(s.id, s.turnDir < 0 ? "LEFT ↺" : "RIGHT ↻");
            controls.setPadProgress(s.id, 1, "#fde047");
          } else {
            controls.setPadAction(s.id, s.isBot ? "BOT" : s.turnDir < 0 ? "↺ LEFT" : "↻ RIGHT");
            controls.setPadProgress(s.id, 0.2, "rgba(255,255,255,0.6)");
          }

          s.x += Math.cos(s.angle) * SPEED * dt;
          s.y += Math.sin(s.angle) * SPEED * dt;

          const head = s.pts[0];
          if (dist(s.x, s.y, head.x, head.y) >= SEG_SPACING) {
            s.pts.unshift({ x: s.x, y: s.y });
            while (s.pts.length > s.targetLen) s.pts.pop();
          }

          for (let i = fruits.length - 1; i >= 0; i--) {
            const f = fruits[i];
            if (dist(s.x, s.y, f.x, f.y) < HEAD_R + f.r + 6) {
              s.score += f.pts;
              s.targetLen += f.golden ? 10 : 5;
              particles.burst(f.x, f.y, f.golden ? "#fbbf24" : "#ef4444", 10, 150, 6, 0.35);
              floatText.add(`+${f.pts}`, f.x, f.y - 16, f.golden ? "#facc15" : "#fff", 26, 0.65);
              sound.eat();
              fruits.splice(i, 1);
            }
          }
        });

        for (const s of snakes) {
          if (!s.alive) continue;
          if (
            s.x - HEAD_R < PAD_X ||
            s.x + HEAD_R > ARENA_W - PAD_X ||
            s.y - HEAD_R < PAD_Y ||
            s.y + HEAD_R > ARENA_H - PAD_Y
          ) {
            killSnake(s);
            continue;
          }
          for (const other of snakes) {
            if (!other.alive) continue;
            if (teamMode && s.id !== other.id && isSameTeam(s, other)) continue;
            const startIdx = other.id === s.id ? 16 : 2;
            for (let i = startIdx; i < other.pts.length; i += 2) {
              if (dist(s.x, s.y, other.pts[i].x, other.pts[i].y) < HEAD_R * 1.4) {
                killSnake(s);
                break;
              }
            }
            if (!s.alive) break;
          }
        }

        if (teamMode) {
          const aliveTeams = countAliveTeams(snakes);
          if (aliveTeams.size <= 1 || elapsed >= MAX_TIME) {
            if (aliveTeams.size === 1) {
              const winTeam = Array.from(aliveTeams)[0];
              const tm = teams[winTeam];
              particles.confetti(ARENA_W / 2, ARENA_H / 2, 32);
              floatText.add(`${tm.icon} ${tm.name} Win!`, ARENA_W / 2, ARENA_H / 2, tm.bright, 44, 1.3);
              sound.lap();
            } else {
              floatText.add("Time Up!", ARENA_W / 2, ARENA_H / 2, "#fde047", 44, 1.2);
            }
            endDelay = 1.4;
          }
        } else {
          const alive = snakes.filter((s) => s.alive);
          if (alive.length <= 1 || elapsed >= MAX_TIME) {
            if (alive.length === 1) {
              particles.confetti(alive[0].x, alive[0].y, 30);
              floatText.add(`${alive[0].avatar} Wins!`, ARENA_W / 2, ARENA_H / 2, alive[0].color, 46, 1.3);
              sound.lap();
            } else {
              floatText.add("Time Up!", ARENA_W / 2, ARENA_H / 2, "#fde047", 44, 1.2);
            }
            endDelay = 1.4;
          }
        }
      },

      render(ctx) {
        ctx.fillStyle = "#166534";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        const tile = 48;
        ctx.save();
        ctx.beginPath();
        ctx.rect(PAD_X, PAD_Y, ARENA_W - PAD_X * 2, ARENA_H - PAD_Y * 2);
        ctx.clip();
        for (let y = PAD_Y; y < ARENA_H - PAD_Y; y += tile) {
          for (let x = PAD_X; x < ARENA_W - PAD_X; x += tile) {
            const even = (Math.floor((x - PAD_X) / tile) + Math.floor((y - PAD_Y) / tile)) % 2 === 0;
            ctx.fillStyle = even ? "#a7d478" : "#97c866";
            ctx.fillRect(x, y, tile + 1, tile + 1);
          }
        }
        ctx.restore();

        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 8;
        ctx.strokeRect(PAD_X, PAD_Y, ARENA_W - PAD_X * 2, ARENA_H - PAD_Y * 2);

        for (const f of fruits) {
          const sc = 1 + Math.sin(f.pulse) * 0.1;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.scale(sc, sc);
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath();
          ctx.arc(1, 5, f.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = f.golden ? "#facc15" : "#ef4444";
          ctx.strokeStyle = f.golden ? "#92400e" : "#7f1d1d";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, f.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#22c55e";
          ctx.beginPath();
          ctx.ellipse(5, -f.r, 8, 4, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        for (const s of snakes) {
          if (!s.alive) continue;
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          s.pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.strokeStyle = s.dark;
          ctx.lineWidth = HEAD_R * 2 + 4;
          ctx.stroke();
          ctx.strokeStyle = s.color;
          ctx.lineWidth = HEAD_R * 1.65;
          ctx.stroke();

          ctx.strokeStyle = "rgba(255,255,255,0.35)";
          ctx.lineWidth = 6;
          ctx.setLineDash([8, 12]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          drawTeamAura(ctx, s.x, s.y, HEAD_R + 3, s);

          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.angle);
          const indA = s.turnDir * 0.65;
          ctx.fillStyle = "#fde047";
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(Math.cos(indA) * 32, Math.sin(indA) * 32, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = s.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, HEAD_R + 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(6, -7, 5.5, 0, Math.PI * 2);
          ctx.arc(6, 7, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#1d2433";
          ctx.beginPath();
          ctx.arc(8, -7, 2.7, 0, Math.PI * 2);
          ctx.arc(8, 7, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (teamMode) {
          drawTeamScoreboard(ctx, `🍎 ${teamFruit("heroes")}`, `🍎 ${teamFruit("villains")}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => {
            const s = snakes.find((x) => x.id === p.id);
            return s.alive ? `🍎 ${s.score}` : "💀";
          }, 30);
        }
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, ARENA_W / 2, ARENA_H - 28);
      },

      destroy() {},
    };
  },
};

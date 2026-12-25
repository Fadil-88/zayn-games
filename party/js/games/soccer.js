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
import { DIFFICULTY_PARAMS, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const PITCH_L = 92;
const PITCH_R = ARENA_W - 92;
const PITCH_T = 66;
const PITCH_B = ARENA_H - 66;
const CX = ARENA_W / 2;
const CY = ARENA_H / 2;
const GOAL_HALF = 108;
const PLAYER_R = 33;
const BALL_R = 23;
const MATCH_TIME = 52;
const OVERTIME_CAP = 20;
const WIN_GOALS = 5;

export default {
  id: "soccer",
  name: "Mini Soccer",
  tagline: "Defend your colored goal and blast the ball into any rival goal!",
  controlHint: "Hold to sprint · Tap to kick",
  accent: "#16a34a",
  category: "sports",
  padLabel: "KICK / GO",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#ffffff" stroke="#14532d" stroke-width="4.5"/>
    <polygon points="32,19 43,27 39,40 25,40 21,27" fill="#1d2433"/>
    <path d="M32 8V19M54 24L43 27M46 51L39 40M18 51L25 40M10 24L21 27" stroke="#1d2433" stroke-width="3"/>
  </svg>`,

  create(api) {
    const { players, teamMode, teams, botDifficulty, sound, particles, shake, hitStop, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];

    const scores = {};
    const teamScores = { heroes: 0, villains: 0 };
    players.forEach((p) => {
      scores[p.id] = 0;
    });

    // In Team mode: true 2-goal Superheroes (left) vs Villains (right) pitch!
    const activeGoals = teamMode
      ? [
          {
            id: 0,
            side: "left",
            x: PITCH_L,
            y: CY,
            nx: 1,
            ny: 0,
            team: "heroes",
            ownerId: null,
            color: teams.heroes.color,
            avatar: teams.heroes.icon,
          },
          {
            id: 1,
            side: "right",
            x: PITCH_R,
            y: CY,
            nx: -1,
            ny: 0,
            team: "villains",
            ownerId: null,
            color: teams.villains.color,
            avatar: teams.villains.icon,
          },
        ]
      : players.map((p, idx) => {
          const goalDefs = [
            { id: 0, side: "left", x: PITCH_L, y: CY, nx: 1, ny: 0 },
            { id: 1, side: "right", x: PITCH_R, y: CY, nx: -1, ny: 0 },
            { id: 2, side: "top", x: CX, y: PITCH_T, nx: 0, ny: 1 },
            { id: 3, side: "bottom", x: CX, y: PITCH_B, nx: 0, ny: -1 },
          ];
          return { ...goalDefs[idx], ownerId: p.id, color: p.color, avatar: p.avatar };
        });

    let units = [];
    let ball = { x: CX, y: CY, vx: 0, vy: 0, r: BALL_R, mass: 0.55, spin: 0 };
    let lastToucher = null;
    let timeLeft = MATCH_TIME;
    let overtimeLeft = OVERTIME_CAP;
    let goalFreeze = 0;
    let overtime = false;
    let finished = false;
    let botStates = [];

    function resetPositions() {
      ball.x = CX;
      ball.y = CY;
      ball.vx = 0;
      ball.vy = 0;
      lastToucher = null;
      botStates = players.map(() => new ButtonState());

      if (teamMode) {
        units = players.map((p, idx) => {
          const isHero = p.team === "heroes";
          const mates = isHero ? heroPlayers : villainPlayers;
          const mIdx = mates.findIndex((m) => m.id === p.id);
          const span = Math.min(340, (mates.length - 1) * 140);
          const yOff = mates.length === 1 ? 0 : -span / 2 + (span / (mates.length - 1)) * mIdx;
          const sx = isHero ? PITCH_L + 190 : PITCH_R - 190;
          const sy = CY + yOff;
          return {
            ...p,
            x: sx,
            y: sy,
            vx: 0,
            vy: 0,
            r: PLAYER_R,
            mass: 1.5,
            angle: isHero ? 0 : Math.PI,
            spinDir: idx % 2 === 0 ? 1 : -1,
            kickCd: 0,
          };
        });
      } else {
        units = players.map((p, idx) => {
          const g = activeGoals[idx];
          return {
            ...p,
            goal: g,
            x: g.x + g.nx * 145,
            y: g.y + g.ny * 145,
            vx: 0,
            vy: 0,
            r: PLAYER_R,
            mass: 1.5,
            angle: Math.atan2(CY - (g.y + g.ny * 145), CX - (g.x + g.nx * 145)),
            spinDir: idx % 2 === 0 ? 1 : -1,
            kickCd: 0,
          };
        });
      }
    }

    function updateBot(idx, u, dt) {
      const bst = botStates[idx];
      const enemyGoals = teamMode
        ? activeGoals.filter((g) => g.team !== u.team)
        : activeGoals.filter((g) => g.ownerId !== u.id);
      const targetGoal = enemyGoals[Math.floor((elapsedFloor() + idx) % enemyGoals.length)] || activeGoals[0];
      const dBall = dist(u.x, u.y, ball.x, ball.y);

      const gx = targetGoal.x - ball.x;
      const gy = targetGoal.y - ball.y;
      const gl = Math.hypot(gx, gy) || 1;
      const dirX = gx / gl;
      const dirY = gy / gl;
      const bx = ball.x - u.x;
      const by = ball.y - u.y;
      const bl = Math.hypot(bx, by) || 1;
      const alignedBehind = (bx * dirX + by * dirY) / bl > 0.55;
      const wantX = dBall < 74 || alignedBehind ? ball.x : ball.x - dirX * 52;
      const wantY = dBall < 74 || alignedBehind ? ball.y : ball.y - dirY * 52;
      const wantAng = Math.atan2(wantY - u.y, wantX - u.x);
      const ad = Math.abs(angleDiff(u.angle, wantAng));

      if (dBall < 92 && u.kickCd <= 0 && alignedBehind && Math.abs(angleDiff(u.angle, Math.atan2(by, bx))) < 0.5) {
        bst.setHeld(!bst.held, dt);
        return bst.snapshot();
      }
      const wantHold = ad < 0.34 + (1 - diff.skill) * 0.25;
      bst.setHeld(wantHold, dt);
      return bst.snapshot();
    }

    function elapsedFloor() {
      return Math.floor((MATCH_TIME - timeLeft) / 4);
    }

    function scoreGoal(goal) {
      if (teamMode) {
        const scoringTeam = goal.team === "heroes" ? "villains" : "heroes";
        teamScores[scoringTeam] += 1;
        const toucher = players.find((p) => p.id === lastToucher);
        if (toucher && toucher.team === scoringTeam) {
          scores[toucher.id] += 1;
        }
        const tm = teams[scoringTeam];
        particles.confetti(ball.x, ball.y, 42);
        particles.ring(ball.x, ball.y, tm.bright, 105, 0.45, 9);
        shake(11, 0.28);
        hitStop(0.06);
        sound.goal();
        floatText.add(`${tm.icon} ${tm.shortName.toUpperCase()} GOAL!`, CX, CY - 20, tm.bright, 48, 1.25);
      } else {
        const goalOwnerId = goal.ownerId;
        let scorerId = lastToucher;
        if (scorerId === null || scorerId === goalOwnerId) {
          let best = null;
          let bd = Infinity;
          for (const u of units) {
            if (u.id === goalOwnerId) continue;
            const d = dist(u.x, u.y, ball.x, ball.y);
            if (d < bd) {
              bd = d;
              best = u.id;
            }
          }
          scorerId = best;
        }
        if (scorerId !== null) scores[scorerId] += 1;
        const scorer = players.find((p) => p.id === scorerId);
        particles.confetti(ball.x, ball.y, 38);
        particles.ring(ball.x, ball.y, scorer ? scorer.color : "#fde047", 95, 0.45, 9);
        shake(11, 0.28);
        hitStop(0.06);
        sound.goal();
        floatText.add(scorer ? `${scorer.avatar} GOAL!` : "GOAL!", CX, CY - 20, scorer ? scorer.color : "#fde047", 52, 1.25);
      }
      goalFreeze = 1.25;
    }

    function isInGoalMouth(goal) {
      if (goal.side === "left") return ball.x < PITCH_L - 4 && Math.abs(ball.y - CY) < GOAL_HALF - 4;
      if (goal.side === "right") return ball.x > PITCH_R + 4 && Math.abs(ball.y - CY) < GOAL_HALF - 4;
      if (goal.side === "top") return ball.y < PITCH_T - 4 && Math.abs(ball.x - CX) < GOAL_HALF - 4;
      return ball.y > PITCH_B + 4 && Math.abs(ball.x - CX) < GOAL_HALF - 4;
    }

    function isNearGoalOpening(side, x, y, r) {
      if (side === "left" && activeGoals.some((g) => g.side === "left")) return Math.abs(y - CY) < GOAL_HALF - r * 0.25;
      if (side === "right" && activeGoals.some((g) => g.side === "right")) return Math.abs(y - CY) < GOAL_HALF - r * 0.25;
      if (side === "top" && activeGoals.some((g) => g.side === "top")) return Math.abs(x - CX) < GOAL_HALF - r * 0.25;
      if (side === "bottom" && activeGoals.some((g) => g.side === "bottom")) return Math.abs(x - CX) < GOAL_HALF - r * 0.25;
      return false;
    }

    function checkWin() {
      if (teamMode) {
        const hs = teamScores.heroes;
        const vs = teamScores.villains;
        const topScore = Math.max(hs, vs);
        const tiedTop = hs === vs;
        if (topScore >= WIN_GOALS && !tiedTop) return true;
        if (overtime && !tiedTop) return true;
        if (timeLeft <= 0) {
          if (!tiedTop) return true;
          overtime = true;
          floatText.add("GOLDEN GOAL!", CX, CY, "#fde047", 46, 1.3);
        }
        return false;
      }

      const sorted = players.map((p) => scores[p.id]).sort((a, b) => b - a);
      const topScore = sorted[0];
      const tiedTop = sorted.length > 1 && sorted[1] === topScore;
      if (topScore >= WIN_GOALS && !tiedTop) return true;
      if (overtime && !tiedTop) return true;
      if (timeLeft <= 0) {
        if (!tiedTop) return true;
        overtime = true;
        floatText.add("GOLDEN GOAL!", CX, CY, "#fde047", 46, 1.3);
      }
      return false;
    }

    function conclude() {
      finished = true;
      const teamSummary = teamMode
        ? {
            heroes: {
              score: teamScores.heroes,
              tiebreak: 0,
              statText: `${teamScores.heroes} goal${teamScores.heroes === 1 ? "" : "s"}`,
            },
            villains: {
              score: teamScores.villains,
              tiebreak: 0,
              statText: `${teamScores.villains} goal${teamScores.villains === 1 ? "" : "s"}`,
            },
          }
        : null;
      finish(
        players.map((p) => ({
          id: p.id,
          score: scores[p.id],
          tiebreak: 0,
          statText: `${scores[p.id]} goal${scores[p.id] === 1 ? "" : "s"}`,
        })),
        teamSummary
      );
    }

    return {
      init() {
        timeLeft = MATCH_TIME;
        overtimeLeft = OVERTIME_CAP;
        overtime = false;
        goalFreeze = 0;
        resetPositions();
      },

      update(dt, inputs) {
        if (finished) return;

        if (goalFreeze > 0) {
          goalFreeze -= dt;
          if (goalFreeze <= 0) {
            if (checkWin()) {
              conclude();
              return;
            }
            resetPositions();
          }
          return;
        }

        if (!overtime) {
          timeLeft = Math.max(0, timeLeft - dt);
          if (timeLeft <= 0 && checkWin()) {
            conclude();
            return;
          }
        } else {
          overtimeLeft = Math.max(0, overtimeLeft - dt);
          if (overtimeLeft <= 0) {
            conclude();
            return;
          }
        }

        units.forEach((u, idx) => {
          const inp = u.isBot ? updateBot(idx, u, dt) : inputs[u.id];
          if (u.isBot) controls.pulseBotPad(u.id, inp.held);

          u.kickCd = Math.max(0, u.kickCd - dt);
          controls.setPadProgress(u.id, u.kickCd <= 0 ? 1 : 1 - u.kickCd / 0.4, "#ffffff");

          if (inp.justPressed && u.kickCd <= 0 && dist(u.x, u.y, ball.x, ball.y) < u.r + ball.r + 40) {
            const kx = ball.x - u.x;
            const ky = ball.y - u.y;
            const kl = Math.hypot(kx, ky) || 1;
            ball.vx += (kx / kl) * 560;
            ball.vy += (ky / kl) * 560;
            lastToucher = u.id;
            u.kickCd = 0.4;
            particles.ring(ball.x, ball.y, "#ffffff", 52, 0.25, 5);
            sound.kick();
            shake(5, 0.1);
          }
          if (inp.justReleased) u.spinDir *= -1;

          if (inp.held) {
            const sprint = 315;
            u.vx += (Math.cos(u.angle) * sprint - u.vx) * Math.min(1, dt * 11);
            u.vy += (Math.sin(u.angle) * sprint - u.vy) * Math.min(1, dt * 11);
          } else {
            u.angle += u.spinDir * 3.1 * dt;
            const d = Math.pow(0.86, dt * 60);
            u.vx *= d;
            u.vy *= d;
          }

          u.x = clamp(u.x + u.vx * dt, PITCH_L + u.r, PITCH_R - u.r);
          u.y = clamp(u.y + u.vy * dt, PITCH_T + u.r, PITCH_B - u.r);
        });

        for (let i = 0; i < units.length; i++) {
          for (let j = i + 1; j < units.length; j++) {
            resolveCircleCircle(units[i], units[j], 0.65);
          }
          const impact = resolveCircleCircle(units[i], ball, 1.05);
          if (impact > 20) {
            lastToucher = units[i].id;
            if (impact > 120) sound.kick();
          }
        }

        const bDrag = Math.pow(0.985, dt * 60);
        ball.vx *= bDrag;
        ball.vy *= bDrag;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.03;

        if (ball.x - ball.r < PITCH_L && !isNearGoalOpening("left", ball.x, ball.y, ball.r)) {
          ball.x = PITCH_L + ball.r;
          ball.vx = Math.abs(ball.vx) * 0.85;
          sound.bounce();
        }
        if (ball.x + ball.r > PITCH_R && !isNearGoalOpening("right", ball.x, ball.y, ball.r)) {
          ball.x = PITCH_R - ball.r;
          ball.vx = -Math.abs(ball.vx) * 0.85;
          sound.bounce();
        }
        if (ball.y - ball.r < PITCH_T && !isNearGoalOpening("top", ball.x, ball.y, ball.r)) {
          ball.y = PITCH_T + ball.r;
          ball.vy = Math.abs(ball.vy) * 0.85;
          sound.bounce();
        }
        if (ball.y + ball.r > PITCH_B && !isNearGoalOpening("bottom", ball.x, ball.y, ball.r)) {
          ball.y = PITCH_B - ball.r;
          ball.vy = -Math.abs(ball.vy) * 0.85;
          sound.bounce();
        }

        const bs = Math.hypot(ball.vx, ball.vy);
        if (bs > 780) {
          ball.vx = (ball.vx / bs) * 780;
          ball.vy = (ball.vy / bs) * 780;
        }

        for (const g of activeGoals) {
          if (isInGoalMouth(g)) {
            scoreGoal(g);
            break;
          }
        }
      },

      render(ctx) {
        ctx.fillStyle = "#1f3b2a";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        const stripeW = (PITCH_R - PITCH_L) / 10;
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i % 2 === 0 ? "#2e9d48" : "#288b3f";
          ctx.fillRect(PITCH_L + i * stripeW, PITCH_T, stripeW + 1, PITCH_B - PITCH_T);
        }

        ctx.strokeStyle = "rgba(255,255,255,0.72)";
        ctx.lineWidth = 5;
        ctx.strokeRect(PITCH_L, PITCH_T, PITCH_R - PITCH_L, PITCH_B - PITCH_T);
        if (teamMode) {
          ctx.beginPath();
          ctx.moveTo(CX, PITCH_T);
          ctx.lineTo(CX, PITCH_B);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(CX, CY, 88, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(CX, CY, 7, 0, Math.PI * 2);
        ctx.fill();

        for (const g of activeGoals) {
          ctx.save();
          ctx.fillStyle = g.color;
          ctx.globalAlpha = 0.3;
          if (g.side === "left") ctx.fillRect(PITCH_L - 44, CY - GOAL_HALF, 44, GOAL_HALF * 2);
          if (g.side === "right") ctx.fillRect(PITCH_R, CY - GOAL_HALF, 44, GOAL_HALF * 2);
          if (g.side === "top") ctx.fillRect(CX - GOAL_HALF, PITCH_T - 36, GOAL_HALF * 2, 36);
          if (g.side === "bottom") ctx.fillRect(CX - GOAL_HALF, PITCH_B, GOAL_HALF * 2, 36);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = g.color;
          ctx.lineWidth = 9;
          if (g.side === "left") ctx.strokeRect(PITCH_L - 44, CY - GOAL_HALF, 44, GOAL_HALF * 2);
          if (g.side === "right") ctx.strokeRect(PITCH_R, CY - GOAL_HALF, 44, GOAL_HALF * 2);
          if (g.side === "top") ctx.strokeRect(CX - GOAL_HALF, PITCH_T - 36, GOAL_HALF * 2, 36);
          if (g.side === "bottom") ctx.strokeRect(CX - GOAL_HALF, PITCH_B, GOAL_HALF * 2, 36);
          if (teamMode) {
            ctx.font = "40px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(g.avatar, g.side === "left" ? PITCH_L - 22 : PITCH_R + 22, CY);
          }
          ctx.restore();
        }

        for (const u of units) {
          drawTeamAura(ctx, u.x, u.y, u.r, u);
          ctx.save();
          ctx.translate(u.x, u.y);

          ctx.save();
          ctx.rotate(u.angle);
          ctx.strokeStyle = "rgba(255,255,255,0.7)";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(u.r + 5, 0);
          ctx.lineTo(u.r + 28, 0);
          ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.moveTo(u.r + 40, 0);
          ctx.lineTo(u.r + 24, -9);
          ctx.lineTo(u.r + 24, 9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          ctx.fillStyle = "rgba(0,0,0,0.28)";
          ctx.beginPath();
          ctx.arc(2, 6, u.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = u.color;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, u.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = "32px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(u.avatar, 0, 1);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(ball.x, ball.y);
        ctx.fillStyle = "rgba(0,0,0,0.32)";
        ctx.beginPath();
        ctx.arc(3, 6, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(ball.spin);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#111827";
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 14.5, Math.sin(a) * 14.5, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (teamMode) {
          drawTeamScoreboard(ctx, `⚽ ${teamScores.heroes}`, `⚽ ${teamScores.villains}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `⚽ ${scores[p.id]}`, 30);
        }
        drawHudBadge(
          ctx,
          overtime ? `GOLDEN GOAL! ${Math.ceil(overtimeLeft)}s` : `First to ${WIN_GOALS} · ${Math.ceil(timeLeft)}s`,
          CX,
          ARENA_H - 28,
          overtime ? "#b91c1c" : "rgba(29,36,51,0.84)"
        );
      },

      destroy() {},
    };
  },
};

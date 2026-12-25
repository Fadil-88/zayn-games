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
  drawStar,
} from "../engine.js";
import { DIFFICULTY_PARAMS, isSameTeam, countAliveTeams, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2;

const corners = [
  { x: 180, y: ARENA_H - 160, a: -0.5 },
  { x: ARENA_W - 180, y: ARENA_H - 160, a: -Math.PI + 0.5 },
  { x: 180, y: 170, a: 0.5 },
  { x: ARENA_W - 180, y: 170, a: Math.PI - 0.5 },
];

// ---------------------------------------------------------------------------
// 1. Plane Dogfight
// ---------------------------------------------------------------------------
const planes = {
  id: "planes",
  name: "Plane Dogfight",
  tagline: "Loop through the clouds and blast rivals! First to 5 KO wins.",
  controlHint: "Hold to loop · Tap to fire",
  accent: "#0ea5e9",
  category: "action",
  padLabel: "LOOP / FIRE",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 34L54 30L50 38L10 38Z" fill="#f8fafc" stroke="#0c4a6e" stroke-width="3.5"/>
    <path d="M26 16L38 16L34 48L24 48Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="3.5"/>
    <circle cx="52" cy="34" r="5" fill="#fde047"/>
  </svg>`,
  create(api) {
    const { players, teamMode, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];
    const MAX_TIME = 38;
    const WIN_KO = teamMode ? 6 : 5;
    let units = [];
    let bullets = [];
    let clouds = [];
    let botStates = [];
    let elapsed = 0;
    let finished = false;
    const teamKOs = { heroes: 0, villains: 0 };

    function spawnUnit(u) {
      const sp = corners[u.id];
      u.x = sp.x;
      u.y = sp.y;
      u.angle = sp.a;
      u.invuln = 1.4;
      u.spinDir = u.id % 2 === 0 ? -1 : 1;
      u.reload = 0.25;
    }

    function shoot(u) {
      if (u.reload > 0) return;
      u.reload = 0.34;
      bullets.push({
        x: u.x + Math.cos(u.angle) * 32,
        y: u.y + Math.sin(u.angle) * 32,
        vx: Math.cos(u.angle) * 560,
        vy: Math.sin(u.angle) * 560,
        owner: u.id,
        color: u.color,
        life: 1.8,
      });
      sound.shoot();
    }

    return {
      init() {
        elapsed = 0;
        bullets = [];
        teamKOs.heroes = 0;
        teamKOs.villains = 0;
        clouds = Array.from({ length: 7 }, (_, i) => ({
          x: (i * 190 + 90) % ARENA_W,
          y: 120 + (i * 93) % 480,
          r: 42 + (i % 3) * 18,
          spd: 14 + (i % 3) * 8,
        }));
        botStates = players.map(() => new ButtonState());
        units = players.map((p) => {
          const u = { ...p, x: 0, y: 0, r: 26, angle: 0, spinDir: -1, invuln: 1.2, reload: 0.3, ko: 0, deaths: 0 };
          spawnUnit(u);
          controls.setPadEliminated(p.id, false);
          return u;
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        for (const cl of clouds) {
          cl.x += cl.spd * dt;
          if (cl.x - cl.r * 2 > ARENA_W) cl.x = -cl.r * 2;
        }
        units.forEach((u, idx) => {
          let inp;
          if (u.isBot) {
            const bst = botStates[idx];
            let target = null;
            let bd = Infinity;
            for (const o of units) {
              if (o.id === u.id) continue;
              if (teamMode && isSameTeam(u, o)) continue;
              const d = dist(u.x, u.y, o.x, o.y);
              if (d < bd) { bd = d; target = o; }
            }
            const ad = target ? angleDiff(u.angle, Math.atan2(target.y - u.y, target.x - u.x)) : 0;
            const wantFire = target && Math.abs(ad) < 0.22 + diff.aimSpread * 0.6 && u.reload <= 0;
            const nearEdge = u.x < 120 || u.x > ARENA_W - 120 || u.y < 100 || u.y > ARENA_H - 100;
            const wantHold = wantFire ? !bst.held : nearEdge || Math.abs(ad) > 0.35;
            bst.setHeld(wantHold, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(u.id, inp.held);
          } else {
            inp = inputs[u.id];
          }
          u.reload = Math.max(0, u.reload - dt);
          u.invuln = Math.max(0, u.invuln - dt);
          if (inp.justPressed) shoot(u);
          if (inp.justReleased) u.spinDir *= -1;
          if (inp.held) u.angle += u.spinDir * 3.85 * dt;
          const spd = inp.held ? 235 : 275;
          u.x += Math.cos(u.angle) * spd * dt;
          u.y += Math.sin(u.angle) * spd * dt;
          if (u.x < -20) u.x = ARENA_W + 20;
          if (u.x > ARENA_W + 20) u.x = -20;
          if (u.y < -20) u.y = ARENA_H + 20;
          if (u.y > ARENA_H + 20) u.y = -20;
          if (Math.random() < 0.28) {
            particles.trail(u.x - Math.cos(u.angle) * 24, u.y - Math.sin(u.angle) * 24, "rgba(255,255,255,0.55)", 5.5, 0.32);
          }
          controls.setPadProgress(u.id, u.reload <= 0 ? 1 : 1 - u.reload / 0.34, "#fde047");
        });

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.life -= dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.life <= 0 || b.x < -30 || b.x > ARENA_W + 30 || b.y < -30 || b.y > ARENA_H + 30) {
            bullets.splice(i, 1);
            continue;
          }
          const shooter = units.find((x) => x.id === b.owner);
          for (const u of units) {
            if (u.id === b.owner || u.invuln > 0) continue;
            if (teamMode && isSameTeam(shooter, u)) continue;
            if (dist(b.x, b.y, u.x, u.y) < u.r + 8) {
              if (shooter) {
                shooter.ko += 1;
                if (teamMode && shooter.team) teamKOs[shooter.team] += 1;
              }
              u.deaths += 1;
              particles.burst(u.x, u.y, u.color, 18, 250, 8, 0.5);
              particles.ring(u.x, u.y, "#fde047", 62, 0.35, 6);
              floatText.add("HIT!", u.x, u.y - 22, "#fde047", 30, 0.8);
              sound.explode();
              shake(6, 0.16);
              spawnUnit(u);
              bullets.splice(i, 1);
              break;
            }
          }
        }

        const winHit = teamMode ? teamKOs.heroes >= WIN_KO || teamKOs.villains >= WIN_KO : units.some((u) => u.ko >= WIN_KO);
        if (elapsed >= MAX_TIME || winHit) {
          finished = true;
          const teamSummary = teamMode
            ? {
                heroes: { score: teamKOs.heroes, tiebreak: 0, statText: `${teamKOs.heroes} KO` },
                villains: { score: teamKOs.villains, tiebreak: 0, statText: `${teamKOs.villains} KO` },
              }
            : null;
          finish(
            players.map((p) => {
              const u = units.find((x) => x.id === p.id);
              return { id: p.id, score: u.ko, tiebreak: -u.deaths, statText: `${u.ko} KO` };
            }),
            teamSummary
          );
        }
      },
      render(ctx) {
        const sky = ctx.createLinearGradient(0, 0, 0, ARENA_H);
        sky.addColorStop(0, "#38bdf8");
        sky.addColorStop(1, "#bae6fd");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);

        for (const cl of clouds) {
          ctx.fillStyle = "rgba(255,255,255,0.68)";
          ctx.beginPath();
          ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
          ctx.arc(cl.x + cl.r * 0.7, cl.y + 6, cl.r * 0.75, 0, Math.PI * 2);
          ctx.arc(cl.x - cl.r * 0.7, cl.y + 8, cl.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const b of bullets) {
          ctx.fillStyle = "#fde047";
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        for (const u of units) {
          drawTeamAura(ctx, u.x, u.y, u.r + 3, u);
          ctx.save();
          ctx.translate(u.x, u.y);
          ctx.rotate(u.angle);
          if (u.invuln > 0 && Math.floor(u.invuln * 12) % 2 === 0) ctx.globalAlpha = 0.55;
          ctx.fillStyle = u.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 3.5;
          roundRect(ctx, -26, -9, 54, 18, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fffdf8";
          roundRect(ctx, -5, -28, 15, 56, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fde047";
          ctx.beginPath();
          ctx.arc(28, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (teamMode) {
          drawTeamScoreboard(ctx, `✈ ${teamKOs.heroes}`, `✈ ${teamKOs.villains}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `✈ ${units.find((x) => x.id === p.id).ko}`, 30);
        }
        drawHudBadge(ctx, `First to ${WIN_KO} · ${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Space Fighters
// ---------------------------------------------------------------------------
const space = {
  id: "space",
  name: "Space Fighters",
  tagline: "Zero-G asteroid dogfight! Thrust, spin, and fire laser bolts.",
  controlHint: "Tap to shoot · Hold to thrust",
  accent: "#3b82f6",
  category: "action",
  padLabel: "LASER / FLY",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M32 10L50 50L32 42L14 50L32 10Z" fill="#e0f2fe" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="32" cy="30" r="6" fill="#38bdf8" stroke="#1e3a8a" stroke-width="2.5"/>
  </svg>`,
  create(api) {
    const { players, teamMode, teams, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];
    const TOTAL_ROUNDS = 3;
    const ROUND_LIMIT = 24;
    let round = 1;
    let roundTimer = 0;
    let roundEndDelay = 0;
    let finished = false;
    let ships = [];
    let lasers = [];
    let rocks = [];
    let stars = [];
    let botStates = [];
    const wins = {};
    const kos = {};
    const teamWins = { heroes: 0, villains: 0 };
    const teamKOs = { heroes: 0, villains: 0 };
    players.forEach((p) => { wins[p.id] = 0; kos[p.id] = 0; });

    function startRound() {
      roundTimer = 0;
      roundEndDelay = 0;
      lasers = [];
      rocks = [
        { x: CX, y: CY, r: 44 },
        { x: 340, y: 240, r: 32 },
        { x: ARENA_W - 340, y: ARENA_H - 240, r: 32 },
      ];
      botStates = players.map(() => new ButtonState());
      ships = players.map((p) => {
        const sp = corners[p.id];
        controls.setPadEliminated(p.id, false);
        return { ...p, x: sp.x, y: sp.y, vx: 0, vy: 0, r: 26, angle: sp.a, spinDir: p.id % 2 === 0 ? 1 : -1, reload: 0.25, alive: true };
      });
    }

    return {
      init() {
        round = 1;
        stars = Array.from({ length: 55 }, () => ({
          x: Math.random() * ARENA_W,
          y: Math.random() * ARENA_H,
          s: 1.5 + Math.random() * 2.5,
        }));
        startRound();
      },
      update(dt, inputs) {
        if (finished) return;
        if (roundEndDelay > 0) {
          roundEndDelay -= dt;
          if (roundEndDelay <= 0) {
            if (round >= TOTAL_ROUNDS) {
              finished = true;
              const teamSummary = teamMode
                ? {
                    heroes: { score: teamWins.heroes, tiebreak: teamKOs.heroes, statText: `${teamWins.heroes} win${teamWins.heroes === 1 ? "" : "s"} · ${teamKOs.heroes} KO` },
                    villains: { score: teamWins.villains, tiebreak: teamKOs.villains, statText: `${teamWins.villains} win${teamWins.villains === 1 ? "" : "s"} · ${teamKOs.villains} KO` },
                  }
                : null;
              finish(
                players.map((p) => ({ id: p.id, score: wins[p.id], tiebreak: kos[p.id], statText: `${wins[p.id]} win · ${kos[p.id]} KO` })),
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
        ships.forEach((s, idx) => {
          if (!s.alive) return;
          let inp;
          if (s.isBot) {
            const bst = botStates[idx];
            const foe = ships.find((o) => o.id !== s.id && o.alive && (!teamMode || !isSameTeam(s, o)));
            const ad = foe ? Math.abs(angleDiff(s.angle, Math.atan2(foe.y - s.y, foe.x - s.x))) : 1;
            const want = ad < 0.22 + diff.aimSpread * 0.5 && s.reload <= 0 ? !bst.held : Math.random() < 0.35;
            bst.setHeld(want, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(s.id, inp.held);
          } else {
            inp = inputs[s.id];
          }
          s.reload = Math.max(0, s.reload - dt);
          if (inp.justPressed && s.reload <= 0) {
            s.reload = 0.38;
            lasers.push({ x: s.x + Math.cos(s.angle) * 30, y: s.y + Math.sin(s.angle) * 30, vx: Math.cos(s.angle) * 560, vy: Math.sin(s.angle) * 560, owner: s.id, color: s.color, life: 2.0 });
            sound.shoot();
          }
          if (inp.justReleased) s.spinDir *= -1;
          if (inp.held) {
            s.vx += Math.cos(s.angle) * 420 * dt;
            s.vy += Math.sin(s.angle) * 420 * dt;
            particles.trail(s.x - Math.cos(s.angle) * 24, s.y - Math.sin(s.angle) * 24, "#fde047", 6, 0.2);
          } else {
            s.angle += s.spinDir * 3.0 * dt;
          }
          const spd = Math.hypot(s.vx, s.vy);
          if (spd > 310) { s.vx = (s.vx / spd) * 310; s.vy = (s.vy / spd) * 310; }
          s.vx *= Math.pow(0.985, dt * 60);
          s.vy *= Math.pow(0.985, dt * 60);
          s.x = (s.x + s.vx * dt + ARENA_W) % ARENA_W;
          s.y = (s.y + s.vy * dt + ARENA_H) % ARENA_H;
          for (const rk of rocks) {
            resolveCircleCircle(s, { x: rk.x, y: rk.y, vx: 0, vy: 0, r: rk.r, mass: 999 }, 0.9);
          }
          controls.setPadProgress(s.id, s.reload <= 0 ? 1 : 1 - s.reload / 0.38, "#38bdf8");
        });

        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i];
          l.life -= dt;
          l.x = (l.x + l.vx * dt + ARENA_W) % ARENA_W;
          l.y = (l.y + l.vy * dt + ARENA_H) % ARENA_H;
          if (l.life <= 0) { lasers.splice(i, 1); continue; }
          if (rocks.some((rk) => dist(l.x, l.y, rk.x, rk.y) < rk.r)) {
            particles.spark(l.x, l.y, "#fde047", 5, 160);
            lasers.splice(i, 1);
            continue;
          }
          const shooter = ships.find((x) => x.id === l.owner);
          for (const s of ships) {
            if (!s.alive || s.id === l.owner) continue;
            if (teamMode && isSameTeam(shooter, s)) continue;
            if (dist(l.x, l.y, s.x, s.y) < s.r + 7) {
              s.alive = false;
              controls.setPadEliminated(s.id, true);
              kos[l.owner] = (kos[l.owner] || 0) + 1;
              if (teamMode && shooter?.team) teamKOs[shooter.team] += 1;
              particles.burst(s.x, s.y, s.color, 18, 280, 8, 0.55);
              floatText.add("ZAP!", s.x, s.y - 20, "#fde047", 30, 0.8);
              sound.explode();
              shake(7, 0.18);
              lasers.splice(i, 1);
              break;
            }
          }
        }

        if (teamMode) {
          const aliveTeams = countAliveTeams(ships);
          if (aliveTeams.size <= 1 || roundTimer >= ROUND_LIMIT) {
            let winTeam = null;
            if (aliveTeams.size === 1) winTeam = Array.from(aliveTeams)[0];
            else if (aliveTeams.size > 1) {
              const ha = ships.filter((s) => s.alive && s.team === "heroes").length;
              const va = ships.filter((s) => s.alive && s.team === "villains").length;
              winTeam = ha > va ? "heroes" : va > ha ? "villains" : null;
            }
            if (winTeam) {
              teamWins[winTeam] += 1;
              ships.filter((s) => s.team === winTeam).forEach((s) => { wins[s.id] += 1; });
              const tm = teams[winTeam];
              floatText.add(`${tm.icon} ${tm.name} Win!`, CX, CY, tm.bright, 42, 1.3);
              particles.confetti(CX, CY, 30);
              sound.lap();
            } else {
              floatText.add("Draw Round!", CX, CY, "#fde047", 40, 1.2);
            }
            roundEndDelay = 1.4;
          }
        } else {
          const alive = ships.filter((s) => s.alive);
          if (alive.length <= 1 || roundTimer >= ROUND_LIMIT) {
            if (alive.length === 1) {
              wins[alive[0].id] += 1;
              floatText.add(`${alive[0].avatar} ${alive[0].displayName || alive[0].name} Wins!`, CX, CY, alive[0].color, 44, 1.3);
              particles.confetti(alive[0].x, alive[0].y, 26);
              sound.lap();
            } else {
              floatText.add("Draw Round!", CX, CY, "#fde047", 40, 1.2);
            }
            roundEndDelay = 1.4;
          }
        }
      },
      render(ctx) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        for (const st of stars) ctx.fillRect(st.x, st.y, st.s, st.s);
        for (const rk of rocks) {
          ctx.fillStyle = "#475569";
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        for (const l of lasers) {
          ctx.strokeStyle = l.color;
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(l.x, l.y);
          ctx.lineTo(l.x - l.vx * 0.032, l.y - l.vy * 0.032);
          ctx.stroke();
        }
        for (const s of ships) {
          if (!s.alive) continue;
          drawTeamAura(ctx, s.x, s.y, s.r + 3, s);
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.angle);
          ctx.fillStyle = s.color;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(28, 0);
          ctx.lineTo(-20, -19);
          ctx.lineTo(-12, 0);
          ctx.lineTo(-20, 19);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        if (teamMode) {
          drawTeamScoreboard(ctx, `★ ${teamWins.heroes}`, `★ ${teamWins.villains}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `★ ${wins[p.id]}`, 30);
        }
        drawHudBadge(ctx, `Round ${round}/${TOTAL_ROUNDS} · ${Math.max(0, Math.ceil(ROUND_LIMIT - roundTimer))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 3. Crown Chase (Tag)
// ---------------------------------------------------------------------------
const chase = {
  id: "chase",
  name: "Crown Chase",
  tagline: "Steal the golden crown and keep it! First to 15 seconds wins.",
  controlHint: "Hold to run · Tap to dash",
  accent: "#eab308",
  category: "action",
  padLabel: "DASH / RUN",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 46L14 18L26 30L32 14L38 30L50 18L54 46H10Z" fill="#fde047" stroke="#854d0e" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="32" cy="39" r="4" fill="#ef4444"/>
  </svg>`,
  create(api) {
    const { players, teamMode, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];
    const MAX_TIME = 38;
    const WIN_SCORE = 15;
    let runners = [];
    let crownOwner = null;
    let crownCd = 0;
    let elapsed = 0;
    let finished = false;
    let botStates = [];
    const blocks = [
      { x: 320, y: 210, w: 120, h: 40 },
      { x: ARENA_W - 440, y: 210, w: 120, h: 40 },
      { x: 320, y: ARENA_H - 250, w: 120, h: 40 },
      { x: ARENA_W - 440, y: ARENA_H - 250, w: 120, h: 40 },
    ];

    function teamScore(teamId) {
      return runners.filter((r) => r.team === teamId).reduce((a, b) => a + b.score, 0);
    }

    return {
      init() {
        elapsed = 0;
        crownOwner = players[Math.floor(Math.random() * players.length)].id;
        crownCd = 0.6;
        botStates = players.map(() => new ButtonState());
        runners = players.map((p) => {
          const sp = corners[p.id];
          controls.setPadEliminated(p.id, false);
          return { ...p, x: sp.x, y: sp.y, vx: 0, vy: 0, r: 30, angle: sp.a, spinDir: p.id % 2 === 0 ? 1 : -1, score: 0, dashCd: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        crownCd = Math.max(0, crownCd - dt);
        const owner = runners.find((r) => r.id === crownOwner);
        if (owner) owner.score += dt;

        runners.forEach((r, idx) => {
          let inp;
          if (r.isBot) {
            const bst = botStates[idx];
            let targetAngle = 0;
            if (r.id === crownOwner) {
              const foes = runners.filter((o) => o.id !== r.id && (!teamMode || !isSameTeam(r, o)));
              const nearest = (foes.length ? foes : runners.filter((o) => o.id !== r.id)).sort((a, b) => dist(r.x, r.y, a.x, a.y) - dist(r.x, r.y, b.x, b.y))[0];
              targetAngle = nearest ? Math.atan2(r.y - nearest.y, r.x - nearest.x) : r.angle;
            } else if (teamMode && owner && isSameTeam(r, owner)) {
              // Defend crown-holding teammate by intercepting nearest enemy
              const foes = runners.filter((o) => !isSameTeam(r, o));
              const nearestFoe = foes.sort((a, b) => dist(owner.x, owner.y, a.x, a.y) - dist(owner.x, owner.y, b.x, b.y))[0];
              targetAngle = nearestFoe ? Math.atan2(nearestFoe.y - r.y, nearestFoe.x - r.x) : r.angle;
            } else if (owner) {
              targetAngle = Math.atan2(owner.y - r.y, owner.x - r.x);
            }
            const want = Math.abs(angleDiff(r.angle, targetAngle)) < 0.35 + (1 - diff.skill) * 0.25;
            bst.setHeld(want, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(r.id, inp.held);
          } else {
            inp = inputs[r.id];
          }
          r.dashCd = Math.max(0, r.dashCd - dt);
          if (inp.justPressed && r.dashCd <= 0) {
            r.vx += Math.cos(r.angle) * 290;
            r.vy += Math.sin(r.angle) * 290;
            r.dashCd = 0.85;
            sound.launch();
          }
          if (inp.justReleased) r.spinDir *= -1;
          if (inp.held) {
            const spd = r.id === crownOwner ? 245 : 272;
            r.vx += (Math.cos(r.angle) * spd - r.vx) * Math.min(1, dt * 8);
            r.vy += (Math.sin(r.angle) * spd - r.vy) * Math.min(1, dt * 8);
          } else {
            r.angle += r.spinDir * 3.1 * dt;
            r.vx *= Math.pow(0.86, dt * 60);
            r.vy *= Math.pow(0.86, dt * 60);
          }
          r.x = clamp(r.x + r.vx * dt, 76, ARENA_W - 76);
          r.y = clamp(r.y + r.vy * dt, 76, ARENA_H - 76);
          for (const bl of blocks) resolveCircleRect(r, bl, 0.3);
          const prog = teamMode ? teamScore(r.team) / WIN_SCORE : r.score / WIN_SCORE;
          controls.setPadProgress(r.id, prog, "#facc15");
        });

        for (let i = 0; i < runners.length; i++) {
          for (let j = i + 1; j < runners.length; j++) {
            const a = runners[i];
            const b = runners[j];
            const hit = resolveCircleCircle(a, b, 0.9);
            if (hit > 10 && crownCd <= 0 && (a.id === crownOwner || b.id === crownOwner)) {
              if (teamMode && isSameTeam(a, b)) continue;
              const thief = a.id === crownOwner ? b : a;
              crownOwner = thief.id;
              crownCd = 0.9;
              particles.ring(thief.x, thief.y, "#facc15", 70, 0.35, 6);
              floatText.add("👑 STOLEN!", thief.x, thief.y - 32, "#facc15", 30, 0.8);
              sound.ding();
              shake(5, 0.14);
            }
          }
        }

        const hs = teamMode ? teamScore("heroes") : 0;
        const vs = teamMode ? teamScore("villains") : 0;
        const won = teamMode ? hs >= WIN_SCORE || vs >= WIN_SCORE : runners.some((r) => r.score >= WIN_SCORE);
        if (elapsed >= MAX_TIME || won) {
          finished = true;
          const teamSummary = teamMode
            ? {
                heroes: { score: Math.round(hs * 10), tiebreak: 0, statText: `${hs.toFixed(1)}s` },
                villains: { score: Math.round(vs * 10), tiebreak: 0, statText: `${vs.toFixed(1)}s` },
              }
            : null;
          finish(
            players.map((p) => {
              const r = runners.find((x) => x.id === p.id);
              return { id: p.id, score: Math.round(r.score * 10), tiebreak: 0, statText: `${r.score.toFixed(1)}s` };
            }),
            teamSummary
          );
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fef3c7";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 10;
        ctx.strokeRect(42, 42, ARENA_W - 84, ARENA_H - 84);
        for (const bl of blocks) {
          ctx.fillStyle = "#92400e";
          roundRect(ctx, bl.x, bl.y, bl.w, bl.h, 10);
          ctx.fill();
        }
        for (const r of runners) {
          drawTeamAura(ctx, r.x, r.y, r.r, r);
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.angle);
          ctx.strokeStyle = r.color;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(r.r + 5, 0);
          ctx.lineTo(r.r + 26, 0);
          ctx.stroke();
          ctx.rotate(-r.angle);
          ctx.fillStyle = r.color;
          ctx.strokeStyle = r.id === crownOwner ? "#facc15" : "#fff";
          ctx.lineWidth = r.id === crownOwner ? 7 : 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, r.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "28px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(r.avatar, 0, 1);
          if (r.id === crownOwner) {
            ctx.font = "32px sans-serif";
            ctx.fillText("👑", 0, -r.r - (teamMode ? 36 : 16));
          }
          ctx.restore();
        }
        if (teamMode) {
          drawTeamScoreboard(ctx, `👑 ${teamScore("heroes").toFixed(1)}s`, `👑 ${teamScore("villains").toFixed(1)}s`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `👑 ${runners.find((x) => x.id === p.id).score.toFixed(1)}s`, 30);
        }
        drawHudBadge(ctx, `First to ${WIN_SCORE}s · ${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 4. Color Paint
// ---------------------------------------------------------------------------
const paint = {
  id: "paint",
  name: "Color Paint",
  tagline: "Paint the most floor tiles before the clock runs out!",
  controlHint: "Hold to curve · Release flips turn",
  accent: "#ec4899",
  category: "action",
  padLabel: "PAINT TURN",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="12" width="44" height="18" rx="6" fill="#f472b6" stroke="#831843" stroke-width="4"/>
    <path d="M54 21H58V35H32V52" stroke="#831843" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  create(api) {
    const { players, teamMode, botDifficulty, sound, particles, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];
    const COLS = 20;
    const ROWS = 12;
    const OX = 100;
    const OY = 66;
    const TW = (ARENA_W - OX * 2) / COLS;
    const TH = (ARENA_H - OY * 2) / ROWS;
    const MAX_TIME = 32;
    let grid = [];
    let rollers = [];
    let bombs = [];
    let bombTimer = 5;
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    function countTiles(pid) {
      let c = 0;
      for (let i = 0; i < grid.length; i++) if (grid[i] === pid) c++;
      return c;
    }

    function countTeamTiles(teamId) {
      return players.filter((p) => p.team === teamId).reduce((acc, p) => acc + countTiles(p.id), 0);
    }

    return {
      init() {
        grid = new Array(COLS * ROWS).fill(-1);
        bombs = [];
        bombTimer = 4.5;
        elapsed = 0;
        botStates = players.map(() => new ButtonState());
        rollers = players.map((p, idx) => {
          const sp = corners[p.id];
          controls.setPadEliminated(p.id, false);
          return { ...p, x: sp.x, y: sp.y, angle: sp.a, turnDir: idx % 2 === 0 ? -1 : 1 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        bombTimer -= dt;
        if (bombTimer <= 0 && bombs.length < 2) {
          bombTimer = 6;
          bombs.push({ x: OX + 80 + Math.random() * (ARENA_W - OX * 2 - 160), y: OY + 80 + Math.random() * (ARENA_H - OY * 2 - 160), r: 26 });
        }
        rollers.forEach((r, idx) => {
          let inp;
          if (r.isBot) {
            const bst = botStates[idx];
            const nearWall = r.x < OX + 65 || r.x > ARENA_W - OX - 65 || r.y < OY + 65 || r.y > ARENA_H - OY - 65;
            bst.setHeld(nearWall || Math.random() < 0.08 * diff.skill, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(r.id, inp.held);
          } else {
            inp = inputs[r.id];
          }
          if (inp.justReleased) r.turnDir *= -1;
          if (inp.held) r.angle += r.turnDir * 3.8 * dt;
          r.x += Math.cos(r.angle) * 265 * dt;
          r.y += Math.sin(r.angle) * 265 * dt;
          if (r.x < OX + 20 || r.x > ARENA_W - OX - 20) { r.angle = Math.PI - r.angle; r.x = clamp(r.x, OX + 20, ARENA_W - OX - 20); }
          if (r.y < OY + 20 || r.y > ARENA_H - OY - 20) { r.angle = -r.angle; r.y = clamp(r.y, OY + 20, ARENA_H - OY - 20); }
          const gx = clamp(Math.floor((r.x - OX) / TW), 0, COLS - 1);
          const gy = clamp(Math.floor((r.y - OY) / TH), 0, ROWS - 1);
          grid[gy * COLS + gx] = r.id;

          for (let bi = bombs.length - 1; bi >= 0; bi--) {
            const b = bombs[bi];
            if (dist(r.x, r.y, b.x, b.y) < 38) {
              const bx = Math.floor((b.x - OX) / TW);
              const by = Math.floor((b.y - OY) / TH);
              for (let dy = -2; dy <= 2; dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                  const nx = bx + dx;
                  const ny = by + dy;
                  if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS) grid[ny * COLS + nx] = r.id;
                }
              }
              particles.burst(b.x, b.y, r.color, 20, 260, 8, 0.55);
              floatText.add("SPLASH!", b.x, b.y - 16, r.color, 30, 0.8);
              sound.splash();
              bombs.splice(bi, 1);
            }
          }
          controls.setPadProgress(r.id, countTiles(r.id) / (COLS * ROWS), r.color);
        });

        if (elapsed >= MAX_TIME) {
          finished = true;
          const ht = teamMode ? countTeamTiles("heroes") : 0;
          const vt = teamMode ? countTeamTiles("villains") : 0;
          const teamSummary = teamMode
            ? {
                heroes: { score: ht, tiebreak: 0, statText: `${ht} tiles` },
                villains: { score: vt, tiebreak: 0, statText: `${vt} tiles` },
              }
            : null;
          finish(
            players.map((p) => {
              const c = countTiles(p.id);
              return { id: p.id, score: c, tiebreak: 0, statText: `${c} tiles` };
            }),
            teamSummary
          );
        }
      },
      render(ctx) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (let gy = 0; gy < ROWS; gy++) {
          for (let gx = 0; gx < COLS; gx++) {
            const owner = grid[gy * COLS + gx];
            const pl = players.find((p) => p.id === owner);
            ctx.fillStyle = pl ? pl.color : (gx + gy) % 2 === 0 ? "#f8fafc" : "#e2e8f0";
            ctx.fillRect(OX + gx * TW + 1, OY + gy * TH + 1, TW - 2, TH - 2);
          }
        }
        for (const b of bombs) {
          ctx.fillStyle = "#fde047";
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "28px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("💣", b.x, b.y + 1);
        }
        for (const r of rollers) {
          drawTeamAura(ctx, r.x, r.y, 26, r);
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.fillStyle = r.color;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "28px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(r.avatar, 0, 1);
          ctx.restore();
        }
        if (teamMode) {
          drawTeamScoreboard(ctx, `🎨 ${countTeamTiles("heroes")}`, `🎨 ${countTeamTiles("villains")}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `🎨 ${countTiles(p.id)}`, 30);
        }
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 5. Coin Rush Cars
// ---------------------------------------------------------------------------
const coincars = {
  id: "coincars",
  name: "Coin Rush",
  tagline: "Grab coins and golden chests — bump rivals to spill theirs!",
  controlHint: "Hold to boost forward",
  accent: "#f59e0b",
  category: "action",
  padLabel: "BOOST",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="22" fill="#facc15" stroke="#92400e" stroke-width="5"/>
    <text x="32" y="40" text-anchor="middle" font-size="26" font-weight="900" fill="#92400e">$</text>
  </svg>`,
  create(api) {
    const { players, teamMode, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 35;
    let cars = [];
    let coins = [];
    let elapsed = 0;
    let spawnTimer = 0;
    let finished = false;
    let botStates = [];

    function spawnCoin(val = 1) {
      coins.push({
        x: 110 + Math.random() * (ARENA_W - 220),
        y: 95 + Math.random() * (ARENA_H - 190),
        r: val > 1 ? 25 : 17,
        val,
      });
    }

    return {
      init() {
        elapsed = 0;
        spawnTimer = 0.8;
        coins = [];
        for (let i = 0; i < 10; i++) spawnCoin(i === 0 ? 5 : 1);
        botStates = players.map(() => new ButtonState());
        cars = players.map((p) => {
          const sp = corners[p.id];
          controls.setPadEliminated(p.id, false);
          return { ...p, x: sp.x, y: sp.y, vx: 0, vy: 0, r: 28, angle: sp.a, spinDir: p.id % 2 === 0 ? 1 : -1, coins: 0, hitCd: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        spawnTimer -= dt;
        if (spawnTimer <= 0 && coins.length < 14) {
          spawnTimer = 1.4;
          spawnCoin(Math.random() < 0.16 ? 5 : 1);
        }
        cars.forEach((c, idx) => {
          let inp;
          if (c.isBot) {
            const bst = botStates[idx];
            const best = [...coins].sort((a, b) => dist(c.x, c.y, a.x, a.y) / a.val - dist(c.x, c.y, b.x, b.y) / b.val)[0];
            const ad = best ? Math.abs(angleDiff(c.angle, Math.atan2(best.y - c.y, best.x - c.x))) : 1;
            bst.setHeld(ad < 0.34 + (1 - diff.skill) * 0.2, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(c.id, inp.held);
          } else {
            inp = inputs[c.id];
          }
          c.hitCd = Math.max(0, c.hitCd - dt);
          if (inp.justReleased) c.spinDir *= -1;
          if (inp.held) {
            c.vx += (Math.cos(c.angle) * 320 - c.vx) * Math.min(1, dt * 8);
            c.vy += (Math.sin(c.angle) * 320 - c.vy) * Math.min(1, dt * 8);
          } else {
            c.angle += c.spinDir * 3.1 * dt;
            c.vx *= Math.pow(0.9, dt * 60);
            c.vy *= Math.pow(0.9, dt * 60);
          }
          c.x = clamp(c.x + c.vx * dt, 70, ARENA_W - 70);
          c.y = clamp(c.y + c.vy * dt, 70, ARENA_H - 70);
          for (let i = coins.length - 1; i >= 0; i--) {
            if (dist(c.x, c.y, coins[i].x, coins[i].y) < c.r + coins[i].r + 6) {
              c.coins += coins[i].val;
              floatText.add(`+${coins[i].val}`, coins[i].x, coins[i].y - 14, "#facc15", coins[i].val > 1 ? 30 : 24, 0.65);
              particles.spark(coins[i].x, coins[i].y, "#fde047", 6, 130);
              sound.eat();
              coins.splice(i, 1);
            }
          }
          controls.setPadProgress(c.id, clamp(c.coins / 30, 0, 1), "#facc15");
        });
        for (let i = 0; i < cars.length; i++) {
          for (let j = i + 1; j < cars.length; j++) {
            const a = cars[i];
            const b = cars[j];
            const hit = resolveCircleCircle(a, b, 1.15);
            if (hit > 140 && a.hitCd <= 0 && b.hitCd <= 0) {
              a.hitCd = 0.7;
              b.hitCd = 0.7;
              if (!teamMode || !isSameTeam(a, b)) {
                if (a.coins > 0) { a.coins -= 1; spawnCoin(1); }
                if (b.coins > 0) { b.coins -= 1; spawnCoin(1); }
              }
              sound.bump(0.8);
              shake(5, 0.12);
            }
          }
        }
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const c = cars.find((x) => x.id === p.id);
            return { id: p.id, score: c.coins, tiebreak: 0, statText: `${c.coins} coins` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#fde68a";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 10;
        ctx.strokeRect(42, 42, ARENA_W - 84, ARENA_H - 84);
        for (const co of coins) {
          ctx.fillStyle = co.val > 1 ? "#f97316" : "#facc15";
          ctx.strokeStyle = "#78350f";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(co.x, co.y, co.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (co.val > 1) drawStar(ctx, co.x, co.y, 13, 6, 5, "#fff7d6", "#78350f");
        }
        for (const c of cars) {
          drawTeamAura(ctx, c.x, c.y, c.r + 2, c);
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.angle);
          ctx.fillStyle = c.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 3.5;
          roundRect(ctx, -28, -20, 56, 40, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.fillRect(8, -12, 12, 24);
          ctx.restore();
        }
        drawScorePills(ctx, players, (p) => `🪙 ${cars.find((x) => x.id === p.id).coins}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 6. Spike Dodge
// ---------------------------------------------------------------------------
const spike = {
  id: "spike",
  name: "Spike Dodge",
  tagline: "Bounce wall to wall, flap past spikes, and collect candies!",
  controlHint: "Tap to flap upward",
  accent: "#f43f5e",
  category: "action",
  teamScoring: "placement",
  padLabel: "FLAP",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon points="32,8 54,52 10,52" fill="#f43f5e" stroke="#4c0519" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="32" cy="39" r="6" fill="#fff"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, shake, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    const L = 110;
    const R = ARENA_W - 110;
    const T = 64;
    const B = ARENA_H - 64;
    let birds = [];
    let leftSpikes = [];
    let rightSpikes = [];
    let candy = null;
    let elapsed = 0;
    let deathOrder = 0;
    let finished = false;
    let botStates = [];

    function rollSpikes(side) {
      const slots = [0, 1, 2, 3, 4, 5, 6, 7];
      const count = 2 + Math.floor(Math.random() * 2);
      const picked = [];
      while (picked.length < count) {
        const s = slots.splice(Math.floor(Math.random() * slots.length), 1)[0];
        picked.push(s);
      }
      if (side === "left") leftSpikes = picked;
      else rightSpikes = picked;
    }

    function spawnCandy() {
      candy = { x: 300 + Math.random() * (ARENA_W - 600), y: 150 + Math.random() * (ARENA_H - 300) };
    }

    return {
      init() {
        elapsed = 0;
        deathOrder = 0;
        rollSpikes("left");
        rollSpikes("right");
        spawnCandy();
        botStates = players.map(() => new ButtonState());
        birds = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return {
            ...p,
            x: CX + (idx - 1.5) * 90,
            y: CY + (idx % 2) * 40 - 20,
            vx: idx % 2 === 0 ? 250 : -250,
            vy: -120,
            r: 18,
            alive: true,
            score: 0,
            deathRank: 99,
          };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        const slotH = (B - T) / 8;

        birds.forEach((b, idx) => {
          if (!b.alive) return;
          let inp;
          if (b.isBot) {
            const bst = botStates[idx];
            const activeSpikes = b.vx < 0 ? leftSpikes : rightSpikes;
            const slot = clamp(Math.floor((b.y - T) / slotH), 0, 7);
            const nearSpike = activeSpikes.includes(slot);
            const wantFlap = b.y > B - 135 || (b.y > T + 120 && nearSpike && Math.random() < diff.skill * 0.6) || (candy && b.y > T + 100 && b.y > candy.y + 30);
            bst.setHeld(wantFlap && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(b.id, inp.held);
          } else {
            inp = inputs[b.id];
          }
          if (inp.justPressed) {
            b.vy = -385;
            sound.launch();
          }
          b.vy += 940 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.y - b.r < T || b.y + b.r > B) {
            b.alive = false;
            deathOrder += 1;
            b.deathRank = deathOrder;
            controls.setPadEliminated(b.id, true);
            particles.burst(b.x, b.y, b.color, 14, 220, 6, 0.45);
            sound.zap();
            shake(5, 0.14);
            return;
          }

          if (b.x - b.r < L) {
            const s = clamp(Math.floor((b.y - T) / slotH), 0, 7);
            if (leftSpikes.includes(s)) {
              b.alive = false; deathOrder += 1; b.deathRank = deathOrder;
              controls.setPadEliminated(b.id, true);
              sound.zap(); shake(6, 0.14); return;
            }
            b.x = L + b.r; b.vx = Math.abs(b.vx); b.score += 1; rollSpikes("right"); sound.bounce();
          } else if (b.x + b.r > R) {
            const s = clamp(Math.floor((b.y - T) / slotH), 0, 7);
            if (rightSpikes.includes(s)) {
              b.alive = false; deathOrder += 1; b.deathRank = deathOrder;
              controls.setPadEliminated(b.id, true);
              sound.zap(); shake(6, 0.14); return;
            }
            b.x = R - b.r; b.vx = -Math.abs(b.vx); b.score += 1; rollSpikes("left"); sound.bounce();
          }

          if (candy && dist(b.x, b.y, candy.x, candy.y) < b.r + 22) {
            b.score += 2;
            floatText.add("+2🍬", candy.x, candy.y - 14, "#facc15", 26, 0.7);
            sound.eat();
            spawnCandy();
          }
          controls.setPadProgress(b.id, elapsed / MAX_TIME, "#f43f5e");
        });

        const alive = birds.filter((b) => b.alive);
        if (alive.length <= 1 || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const b = birds.find((x) => x.id === p.id);
            const bonus = b.alive ? 10 : b.deathRank;
            return { id: p.id, score: bonus * 100 + b.score, tiebreak: b.score, statText: `${b.score} pts${b.alive ? " · Alive" : ""}` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#334155";
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(L, T, R - L, B - T);

        const slotH = (B - T) / 8;
        ctx.fillStyle = "#e11d48";
        for (const s of leftSpikes) {
          const y0 = T + s * slotH + 8;
          ctx.beginPath(); ctx.moveTo(L, y0); ctx.lineTo(L + 28, y0 + slotH / 2 - 8); ctx.lineTo(L, y0 + slotH - 16); ctx.closePath(); ctx.fill();
        }
        for (const s of rightSpikes) {
          const y0 = T + s * slotH + 8;
          ctx.beginPath(); ctx.moveTo(R, y0); ctx.lineTo(R - 28, y0 + slotH / 2 - 8); ctx.lineTo(R, y0 + slotH - 16); ctx.closePath(); ctx.fill();
        }
        if (candy) {
          ctx.font = "36px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🍬", candy.x, candy.y);
        }
        for (const b of birds) {
          if (!b.alive) continue;
          drawTeamAura(ctx, b.x, b.y, 24, b);
          ctx.fillStyle = b.color;
          ctx.strokeStyle = "#1d2433";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 23, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "25px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(b.avatar, b.x, b.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🍬 ${birds.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

export const ACTION_GAMES = [planes, space, chase, paint, coincars, spike];

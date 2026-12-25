import {
  ARENA_W,
  ARENA_H,
  clamp,
  dist,
  angleDiff,
  resolveCircleCircle,
  roundRect,
  drawHudBadge,
  drawScorePills,
  drawTeamScoreboard,
  drawTeamAura,
  drawStar,
} from "../engine.js";
import { DIFFICULTY_PARAMS, getTeamMembers } from "../config.js";
import { ButtonState } from "../controls.js";

const CX = ARENA_W / 2;
const CY = ARENA_H / 2;

// ---------------------------------------------------------------------------
// 1. Shuffleboard
// ---------------------------------------------------------------------------
const shuffle = {
  id: "shuffle",
  name: "Shuffleboard",
  tagline: "Slide pucks into the golden 5-point zone and knock rivals off!",
  controlHint: "Hold to charge · Release to slide",
  accent: "#d97706",
  category: "skill",
  padLabel: "SLIDE",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="18" width="48" height="28" rx="6" fill="#fef3c7" stroke="#78350f" stroke-width="4"/>
    <circle cx="44" cy="32" r="7" fill="#ef4444" stroke="#fff" stroke-width="2.5"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    const MAX_PUCKS = 3;
    let pucks = [];
    let launchers = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    function zoneScore(x) {
      if (x > 1060 || x < 520) return 0;
      if (x > 940) return 5;
      if (x > 800) return 3;
      if (x > 660) return 2;
      return 1;
    }

    return {
      init() {
        elapsed = 0; pucks = [];
        botStates = players.map(() => new ButtonState());
        launchers = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 140, y: 175 + idx * ((ARENA_H - 350) / Math.max(1, players.length - 1)), left: MAX_PUCKS, charging: false, charge: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        launchers.forEach((l, idx) => {
          if (l.left <= 0) { controls.setPadProgress(l.id, 0); return; }
          let inp;
          if (l.isBot) {
            const bst = botStates[idx];
            if (!l.charging) l.botGoal = 0.68 + (Math.random() - 0.5) * diff.aimSpread * 0.45;
            bst.setHeld(!l.charging || l.charge < l.botGoal, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(l.id, inp.held);
          } else {
            inp = inputs[l.id];
          }
          if (inp.justPressed) { l.charging = true; l.charge = 0.15; }
          if (l.charging && inp.held) {
            l.charge = Math.min(1, l.charge + dt * 0.9);
            controls.setPadProgress(l.id, l.charge, "#fde047");
          } else if (l.charging && !inp.held) {
            pucks.push({ x: l.x + 32, y: l.y, vx: 320 + l.charge * 760, vy: (Math.random() - 0.5) * 32, r: 28, owner: l.id, color: l.color, avatar: l.avatar });
            l.charging = false; l.charge = 0; l.left -= 1;
            sound.launch(); controls.setPadProgress(l.id, 0);
          }
        });
        for (const k of pucks) {
          k.vx *= Math.pow(0.982, dt * 60); k.vy *= Math.pow(0.982, dt * 60);
          if (Math.hypot(k.vx, k.vy) < 4) { k.vx = 0; k.vy = 0; }
          k.x += k.vx * dt; k.y += k.vy * dt;
        }
        for (let i = 0; i < pucks.length; i++) {
          for (let j = i + 1; j < pucks.length; j++) {
            if (resolveCircleCircle(pucks[i], pucks[j], 0.98) > 15) sound.bump(0.6);
          }
        }
        if ((launchers.every((l) => l.left <= 0) && pucks.every((k) => Math.hypot(k.vx, k.vy) < 6)) || elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const sc = pucks.filter((k) => k.owner === p.id).reduce((acc, k) => acc + zoneScore(k.x), 0);
            return { id: p.id, score: sc, tiebreak: 0, statText: `${sc} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#5c371b"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(80, 100, 980, ARENA_H - 200);
        const zones = [[520, 140, "#fde68a", "1"], [660, 140, "#fed7aa", "2"], [800, 140, "#fdba74", "3"], [940, 120, "#facc15", "5"]];
        for (const [x, w, col, lbl] of zones) {
          ctx.fillStyle = col; ctx.fillRect(x, 100, w, ARENA_H - 200);
          ctx.fillStyle = "#78350f"; ctx.font = '800 44px "Baloo 2", sans-serif'; ctx.textAlign = "center";
          ctx.fillText(lbl, x + w / 2, CY + 14);
        }
        for (const l of launchers) {
          if (l.left <= 0) continue;
          ctx.fillStyle = l.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(l.x, l.y, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (l.charging) { ctx.fillStyle = "#fde047"; ctx.fillRect(l.x + 32, l.y - 7, 96 * l.charge, 14); }
        }
        for (const k of pucks) {
          ctx.fillStyle = k.color; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "26px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(k.avatar, k.x, k.y + 1);
        }
        drawScorePills(ctx, players, (p) => `● ${launchers.find((x) => x.id === p.id).left} left`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 2. Lights Out
// ---------------------------------------------------------------------------
const lights = {
  id: "lights",
  name: "Lights Out",
  tagline: "Tap to claim glowing arcade bulbs in your color! Most lit bulbs wins.",
  controlHint: "Tap to claim bulb",
  accent: "#fbbf24",
  category: "skill",
  padLabel: "LIGHT!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="28" r="16" fill="#fde047" stroke="#92400e" stroke-width="4"/>
    <rect x="24" y="44" width="16" height="10" rx="3" fill="#475569"/>
  </svg>`,
  create(api) {
    const { players, teamMode, botDifficulty, sound, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const heroPlayers = teamMode ? getTeamMembers(players, "heroes") : [];
    const villainPlayers = teamMode ? getTeamMembers(players, "villains") : [];
    const COLS = 5, ROWS = 5, N = 25;
    const OX = 320, OY = 100, CW = 112, CH = 100;
    const MAX_TIME = 30;
    let grid = [];
    let cursors = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    const countOwner = (pid) => grid.filter((g) => g === pid).length;
    const countTeam = (teamId) => players.filter((p) => p.team === teamId).reduce((acc, p) => acc + countOwner(p.id), 0);

    return {
      init() {
        elapsed = 0; grid = new Array(N).fill(-1);
        botStates = players.map(() => new ButtonState());
        cursors = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, pos: (idx * 6) % N, stepT: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        cursors.forEach((c, idx) => {
          c.stepT += dt;
          if (c.stepT >= 0.34) { c.stepT = 0; c.pos = (c.pos + 1 + (idx % 2)) % N; }
          let inp;
          if (c.isBot) {
            const bst = botStates[idx];
            const ownerPl = players.find((p) => p.id === grid[c.pos]);
            const good = grid[c.pos] !== c.id && (!teamMode || !ownerPl || ownerPl.team !== c.team);
            bst.setHeld(good && Math.random() < diff.skill * 0.65 && !bst.held, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(c.id, inp.held);
          } else {
            inp = inputs[c.id];
          }
          if (inp.justPressed) {
            grid[c.pos] = c.id;
            sound.ding();
          }
          controls.setPadProgress(c.id, countOwner(c.id) / N, c.color);
        });
        if (elapsed >= MAX_TIME) {
          finished = true;
          const hb = teamMode ? countTeam("heroes") : 0;
          const vb = teamMode ? countTeam("villains") : 0;
          const teamSummary = teamMode
            ? {
                heroes: { score: hb, tiebreak: 0, statText: `${hb} bulbs` },
                villains: { score: vb, tiebreak: 0, statText: `${vb} bulbs` },
              }
            : null;
          finish(
            players.map((p) => {
              const cnt = countOwner(p.id);
              return { id: p.id, score: cnt, tiebreak: 0, statText: `${cnt} bulbs` };
            }),
            teamSummary
          );
        }
      },
      render(ctx) {
        ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        for (let i = 0; i < N; i++) {
          const x = OX + (i % COLS) * CW + CW / 2;
          const y = OY + Math.floor(i / COLS) * CH + CH / 2;
          const pl = players.find((p) => p.id === grid[i]);
          ctx.fillStyle = pl ? pl.color : "#334155";
          ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.fill();
          if (pl && teamMode && pl.teamMeta) {
            ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(pl.teamMeta.icon, x, y + 1);
          }
        }
        for (const c of cursors) {
          const x = OX + (c.pos % COLS) * CW + CW / 2;
          const y = OY + Math.floor(c.pos / COLS) * CH + CH / 2;
          ctx.strokeStyle = "#fde047"; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.stroke();
        }
        if (teamMode) {
          drawTeamScoreboard(ctx, `💡 ${countTeam("heroes")}`, `💡 ${countTeam("villains")}`, heroPlayers, villainPlayers, 30);
        } else {
          drawScorePills(ctx, players, (p) => `💡 ${countOwner(p.id)}`, 30);
        }
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 3. Slingshot Targets
// ---------------------------------------------------------------------------
const slingshot = {
  id: "slingshot",
  name: "Slingshot Targets",
  tagline: "Pull back your slingshot and hit moving bullseyes & golden stars!",
  controlHint: "Hold to charge · Release to shoot",
  accent: "#f97316",
  category: "skill",
  padLabel: "SHOOT",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="24" fill="#ef4444" stroke="#fff" stroke-width="5"/>
    <circle cx="32" cy="32" r="13" fill="#fff"/>
    <circle cx="32" cy="32" r="6" fill="#ef4444"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, floatText, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    let targets = [];
    let shots = [];
    let launchers = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    return {
      init() {
        elapsed = 0; shots = [];
        targets = [
          { x: 300, y: 165, vx: 160, r: 40, val: 2 },
          { x: 700, y: 245, vx: -200, r: 34, val: 3 },
          { x: 900, y: 125, vx: -240, r: 28, val: 5 },
        ];
        botStates = players.map(() => new ButtonState());
        launchers = players.map((p, idx) => {
          controls.setPadEliminated(p.id, false);
          return { ...p, x: 220 + idx * ((ARENA_W - 440) / Math.max(1, players.length - 1)), y: ARENA_H - 96, angle: -Math.PI / 2, sweep: idx * 0.9, score: 0, charging: false, charge: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        for (const t of targets) {
          t.x += t.vx * dt;
          if (t.x < 140 || t.x > ARENA_W - 140) t.vx *= -1;
        }
        launchers.forEach((l, idx) => {
          let inp;
          if (l.isBot) {
            const bst = botStates[idx];
            const tgt = targets[0];
            const ad = Math.abs(angleDiff(l.angle, Math.atan2(tgt.y - l.y, tgt.x - l.x)));
            bst.setHeld(l.charging ? l.charge < 0.72 : ad < 0.14 + diff.aimSpread * 0.4, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(l.id, inp.held);
          } else {
            inp = inputs[l.id];
          }
          if (inp.justPressed) { l.charging = true; l.charge = 0.3; }
          if (l.charging && inp.held) { l.charge = Math.min(1, l.charge + dt * 1.3); controls.setPadProgress(l.id, l.charge, "#fde047"); }
          else if (l.charging && !inp.held) {
            const spd = 480 + l.charge * 460;
            shots.push({ x: l.x, y: l.y - 24, vx: Math.cos(l.angle) * spd, vy: Math.sin(l.angle) * spd, owner: l.id, color: l.color });
            l.charging = false; l.charge = 0; sound.shoot(); controls.setPadProgress(l.id, 0);
          } else {
            l.sweep += dt * 2.0;
            l.angle = -Math.PI / 2 + Math.sin(l.sweep) * 0.85;
          }
        });
        for (let i = shots.length - 1; i >= 0; i--) {
          const s = shots[i];
          s.x += s.vx * dt; s.y += s.vy * dt;
          let hit = false;
          for (const t of targets) {
            if (dist(s.x, s.y, t.x, t.y) < t.r + 14) {
              const l = launchers.find((x) => x.id === s.owner);
              if (l) l.score += t.val;
              particles.burst(t.x, t.y, "#fde047", 12, 200, 7, 0.4);
              floatText.add(`+${t.val}`, t.x, t.y - 22, "#fde047", 30, 0.7);
              sound.ding(); hit = true; break;
            }
          }
          if (hit || s.y < -30 || s.x < -30 || s.x > ARENA_W + 30) shots.splice(i, 1);
        }
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const l = launchers.find((x) => x.id === p.id);
            return { id: p.id, score: l.score, tiebreak: 0, statText: `${l.score} pts` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#bae6fd"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.fillStyle = "#4ade80"; ctx.fillRect(0, ARENA_H - 120, ARENA_W, 120);
        for (const t of targets) {
          ctx.fillStyle = t.val >= 5 ? "#facc15" : "#ef4444"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (t.val >= 5) drawStar(ctx, t.x, t.y, 17, 7, 5, "#fff", "#92400e");
          else { ctx.fillStyle = "#fff"; ctx.font = '800 24px "Baloo 2", sans-serif'; ctx.textAlign = "center"; ctx.fillText(`+${t.val}`, t.x, t.y + 8); }
        }
        for (const s of shots) {
          ctx.fillStyle = s.color; ctx.strokeStyle = "#1d2433"; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        for (const l of launchers) {
          drawTeamAura(ctx, l.x, l.y, 30, l);
          ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.angle);
          ctx.strokeStyle = l.charging ? "#fde047" : l.color; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(l.charging ? 48 + l.charge * 56 : 58, 0); ctx.stroke();
          ctx.restore();
          ctx.fillStyle = l.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(l.x, l.y, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "28px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(l.avatar, l.x, l.y + 1);
        }
        drawScorePills(ctx, players, (p) => `🎯 ${launchers.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

// ---------------------------------------------------------------------------
// 4. Ice Bounce
// ---------------------------------------------------------------------------
const icebounce = {
  id: "icebounce",
  name: "Ice Bounce",
  tagline: "Ricochet off icy bumpers to snag glowing crystals!",
  controlHint: "Hold to charge · Release to zip",
  accent: "#06b6d4",
  category: "skill",
  padLabel: "ZIP!",
  iconSvg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon points="32,8 52,32 32,56 12,32" fill="#67e8f9" stroke="#155e75" stroke-width="4" stroke-linejoin="round"/>
  </svg>`,
  create(api) {
    const { players, botDifficulty, sound, particles, controls, finish } = api;
    const diff = DIFFICULTY_PARAMS[botDifficulty] || DIFFICULTY_PARAMS.normal;
    const MAX_TIME = 34;
    const bumpers = [{ x: CX - 180, y: CY, r: 38 }, { x: CX + 180, y: CY, r: 38 }, { x: CX, y: CY - 130, r: 32 }, { x: CX, y: CY + 130, r: 32 }];
    let gems = [];
    let sliders = [];
    let elapsed = 0;
    let finished = false;
    let botStates = [];

    function spawnGem() {
      gems.push({ x: 140 + Math.random() * (ARENA_W - 280), y: 110 + Math.random() * (ARENA_H - 220), r: 20 });
    }

    return {
      init() {
        elapsed = 0; gems = [];
        for (let i = 0; i < 6; i++) spawnGem();
        botStates = players.map(() => new ButtonState());
        sliders = players.map((p, idx) => {
          const a = (idx / players.length) * Math.PI * 2 + Math.PI / 4;
          controls.setPadEliminated(p.id, false);
          return { ...p, x: CX + Math.cos(a) * 280, y: CY + Math.sin(a) * 200, vx: 0, vy: 0, r: 30, angle: a + Math.PI, spinDir: idx % 2 === 0 ? 1 : -1, charging: false, charge: 0, score: 0 };
        });
      },
      update(dt, inputs) {
        if (finished) return;
        elapsed += dt;
        if (gems.length < 6) spawnGem();
        sliders.forEach((s, idx) => {
          const spd = Math.hypot(s.vx, s.vy);
          const ready = spd < 90;
          let inp;
          if (s.isBot) {
            const bst = botStates[idx];
            if (s.charging) bst.setHeld(s.charge < 0.68, dt);
            else if (ready && gems[0]) {
              const ad = Math.abs(angleDiff(s.angle, Math.atan2(gems[0].y - s.y, gems[0].x - s.x)));
              bst.setHeld(ad < 0.16 + diff.aimSpread * 0.6, dt);
            } else bst.setHeld(false, dt);
            inp = bst.snapshot();
            controls.pulseBotPad(s.id, inp.held);
          } else {
            inp = inputs[s.id];
          }
          if (inp.justPressed && ready) { s.charging = true; s.charge = 0.25; }
          if (s.charging && inp.held) { s.charge = Math.min(1, s.charge + dt * 1.15); controls.setPadProgress(s.id, s.charge, "#fde047"); }
          else if (s.charging && !inp.held) {
            const p = 360 + s.charge * 520;
            s.vx = Math.cos(s.angle) * p; s.vy = Math.sin(s.angle) * p;
            s.charging = false; s.charge = 0; s.spinDir *= -1;
            sound.launch(); controls.setPadProgress(s.id, 0);
          } else if (ready) {
            s.angle += s.spinDir * 2.75 * dt;
          }
          s.vx *= Math.pow(0.985, dt * 60); s.vy *= Math.pow(0.985, dt * 60);
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x - s.r < 70) { s.x = 70 + s.r; s.vx = Math.abs(s.vx) * 0.95; sound.bounce(); }
          if (s.x + s.r > ARENA_W - 70) { s.x = ARENA_W - 70 - s.r; s.vx = -Math.abs(s.vx) * 0.95; sound.bounce(); }
          if (s.y - s.r < 62) { s.y = 62 + s.r; s.vy = Math.abs(s.vy) * 0.95; sound.bounce(); }
          if (s.y + s.r > ARENA_H - 62) { s.y = ARENA_H - 62 - s.r; s.vy = -Math.abs(s.vy) * 0.95; sound.bounce(); }
          for (const bm of bumpers) {
            if (resolveCircleCircle(s, { x: bm.x, y: bm.y, vx: 0, vy: 0, r: bm.r, mass: 999 }, 1.15) > 15) {
              particles.ring(bm.x, bm.y, "#67e8f9", bm.r + 16, 0.25, 4); sound.bounce();
            }
          }
          for (let i = gems.length - 1; i >= 0; i--) {
            if (dist(s.x, s.y, gems[i].x, gems[i].y) < s.r + gems[i].r + 6) {
              s.score += 1; sound.eat(); gems.splice(i, 1);
            }
          }
        });
        for (let i = 0; i < sliders.length; i++) {
          for (let j = i + 1; j < sliders.length; j++) resolveCircleCircle(sliders[i], sliders[j], 1.1);
        }
        if (elapsed >= MAX_TIME) {
          finished = true;
          finish(players.map((p) => {
            const s = sliders.find((x) => x.id === p.id);
            return { id: p.id, score: s.score, tiebreak: 0, statText: `${s.score} gems` };
          }));
        }
      },
      render(ctx) {
        ctx.fillStyle = "#cffafe"; ctx.fillRect(0, 0, ARENA_W, ARENA_H);
        ctx.strokeStyle = "#0e7490"; ctx.lineWidth = 10; ctx.strokeRect(70, 62, ARENA_W - 140, ARENA_H - 124);
        for (const bm of bumpers) {
          ctx.fillStyle = "#0891b2"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(bm.x, bm.y, bm.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        for (const g of gems) {
          ctx.font = "36px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("💎", g.x, g.y);
        }
        for (const s of sliders) {
          drawTeamAura(ctx, s.x, s.y, s.r, s);
          if (Math.hypot(s.vx, s.vy) < 90 || s.charging) {
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
            ctx.strokeStyle = s.charging ? "#fde047" : s.color; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(s.r + 5, 0); ctx.lineTo(s.charging ? s.r + 34 + s.charge * 64 : s.r + 38, 0); ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = s.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = "29px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(s.avatar, s.x, s.y + 1);
        }
        drawScorePills(ctx, players, (p) => `💎 ${sliders.find((x) => x.id === p.id).score}`, 30);
        drawHudBadge(ctx, `${Math.max(0, Math.ceil(MAX_TIME - elapsed))}s`, CX, ARENA_H - 28);
      },
      destroy() {},
    };
  },
};

export const TABLETOP_GAMES = [shuffle, lights, slingshot, icebounce];

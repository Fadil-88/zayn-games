import { ARENA_W, ARENA_H } from "./config.js";

export { ARENA_W, ARENA_H };

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(from, to) {
  return wrapAngle(to - from);
}

export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Elastic circle-circle collision with positional separation.
 * Expects { x, y, vx, vy, r, mass? } on both objects.
 * Returns collision impact speed (0 if no collision).
 */
export function resolveCircleCircle(a, b, restitution = 0.85) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.r + b.r;
  const dSq = dx * dx + dy * dy;
  if (dSq >= minDist * minDist || dSq === 0) return 0;

  const d = Math.sqrt(dSq);
  const nx = dx / d;
  const ny = dy / d;
  const overlap = minDist - d;

  const ma = a.mass ?? 1;
  const mb = b.mass ?? 1;
  const invA = 1 / ma;
  const invB = 1 / mb;
  const invSum = invA + invB;

  a.x -= nx * overlap * (invA / invSum);
  a.y -= ny * overlap * (invA / invSum);
  b.x += nx * overlap * (invB / invSum);
  b.y += ny * overlap * (invB / invSum);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return 0;

  const j = (-(1 + restitution) * velAlongNormal) / invSum;
  a.vx -= j * invA * nx;
  a.vy -= j * invA * ny;
  b.vx += j * invB * nx;
  b.vy += j * invB * ny;

  return Math.abs(velAlongNormal);
}

/**
 * Resolve circle vs axis-aligned rectangle { x, y, w, h }.
 * Returns { hit, nx, ny, speed } or null.
 */
export function resolveCircleRect(c, rect, restitution = 0.6) {
  const closestX = clamp(c.x, rect.x, rect.x + rect.w);
  const closestY = clamp(c.y, rect.y, rect.y + rect.h);
  let dx = c.x - closestX;
  let dy = c.y - closestY;
  const dSq = dx * dx + dy * dy;
  if (dSq >= c.r * c.r) return null;

  let nx = 0;
  let ny = 0;
  let pen = 0;
  if (dSq > 0.0001) {
    const d = Math.sqrt(dSq);
    nx = dx / d;
    ny = dy / d;
    pen = c.r - d;
  } else {
    // Center is inside rect; push out along shortest axis.
    const left = c.x - rect.x;
    const right = rect.x + rect.w - c.x;
    const top = c.y - rect.y;
    const bottom = rect.y + rect.h - c.y;
    const min = Math.min(left, right, top, bottom);
    if (min === left) {
      nx = -1;
      pen = left + c.r;
    } else if (min === right) {
      nx = 1;
      pen = right + c.r;
    } else if (min === top) {
      ny = -1;
      pen = top + c.r;
    } else {
      ny = 1;
      pen = bottom + c.r;
    }
  }

  c.x += nx * pen;
  c.y += ny * pen;

  const vn = c.vx * nx + c.vy * ny;
  let speed = 0;
  if (vn < 0) {
    speed = Math.abs(vn);
    c.vx -= (1 + restitution) * vn * nx;
    c.vy -= (1 + restitution) * vn * ny;
  }
  return { hit: true, nx, ny, speed };
}

/**
 * Raycast against AABBs. Returns nearest distance t in [0, maxDist] or maxDist.
 */
export function raycastRects(ox, oy, dx, dy, maxDist, rects) {
  let best = maxDist;
  for (const r of rects) {
    let tmin = 0;
    let tmax = best;
    if (Math.abs(dx) < 1e-8) {
      if (ox < r.x || ox > r.x + r.w) continue;
    } else {
      const tx1 = (r.x - ox) / dx;
      const tx2 = (r.x + r.w - ox) / dx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    }
    if (Math.abs(dy) < 1e-8) {
      if (oy < r.y || oy > r.y + r.h) continue;
    } else {
      const ty1 = (r.y - oy) / dy;
      const ty2 = (r.y + r.h - oy) / dy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    }
    if (tmax >= tmin && tmin >= 0 && tmin < best) {
      best = tmin;
    }
  }
  return best;
}

export class ParticleSystem {
  constructor() {
    this.items = [];
  }

  clear() {
    this.items.length = 0;
  }

  burst(x, y, color, count = 12, speed = 220, size = 6, life = 0.48, gravity = 0) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.items.push({
        kind: "dot",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: size * (0.6 + Math.random() * 0.7),
        color,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        gravity,
        drag: 0.94,
      });
    }
  }

  spark(x, y, color, count = 8, speed = 280) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.items.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 2.5,
        color,
        life: 0.22 + Math.random() * 0.16,
        maxLife: 0.38,
        gravity: 0,
        drag: 0.9,
      });
    }
  }

  ring(x, y, color, maxRadius = 60, life = 0.38, lineWidth = 5) {
    this.items.push({
      kind: "ring",
      x,
      y,
      r: 6,
      maxRadius,
      lineWidth,
      color,
      life,
      maxLife: life,
    });
  }

  trail(x, y, color, size = 8, life = 0.25) {
    this.items.push({
      kind: "dot",
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      color,
      life,
      maxLife: life,
      gravity: 0,
      drag: 1,
    });
  }

  confetti(x = ARENA_W / 2, y = ARENA_H * 0.25, count = 55) {
    const palette = ["#ef4444", "#2563eb", "#f59e0b", "#10b981", "#f472b6", "#fff7d6"];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = 220 + Math.random() * 440;
      this.items.push({
        kind: "confetti",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        w: 8 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: palette[i % palette.length],
        life: 1.5 + Math.random() * 1.1,
        maxLife: 2.6,
        gravity: 460,
        drag: 0.985,
      });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      if (p.kind === "ring") {
        const t = 1 - p.life / p.maxLife;
        p.r = 6 + (p.maxRadius - 6) * easeOutCubic(t);
      } else {
        p.vy += (p.gravity || 0) * dt;
        const d = Math.pow(p.drag || 1, dt * 60);
        p.vx *= d;
        p.vy *= d;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "confetti") p.rot += p.vrot * dt;
      }
    }
  }

  render(ctx) {
    for (const p of this.items) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === "ring") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.lineWidth * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === "spark") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        ctx.stroke();
      } else if (p.kind === "confetti") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.45 + 0.55 * alpha)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

export class FloatingText {
  constructor() {
    this.items = [];
  }

  clear() {
    this.items.length = 0;
  }

  add(text, x, y, color = "#ffffff", size = 38, life = 0.9) {
    this.items.push({ text, x, y, color, size, life, maxLife: life });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const f = this.items[i];
      f.life -= dt;
      f.y -= 48 * dt;
      if (f.life <= 0) this.items.splice(i, 1);
    }
  }

  render(ctx) {
    for (const f of this.items) {
      const t = 1 - f.life / f.maxLife;
      const alpha = t < 0.7 ? 1 : clamp((1 - t) / 0.3, 0, 1);
      const scale = t < 0.2 ? easeOutBack(t / 0.2) : 1;
      const sz = Math.round(f.size * 1.22);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${sz}px "Baloo 2", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(5, sz * 0.22);
      ctx.strokeStyle = "rgba(29,36,51,0.88)";
      ctx.lineJoin = "round";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawStar(ctx, cx, cy, outerR, innerR, points = 5, fill = "#fbbf24", stroke = "#92400e") {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHudBadge(ctx, text, x, y, bg = "rgba(29,36,51,0.84)", fg = "#ffffff") {
  const cy = clamp(y, 28, ARENA_H - 28);
  ctx.save();
  ctx.font = '800 28px "Baloo 2", system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const w = tw + 38;
  const h = 46;
  roundRect(ctx, x - w / 2, cy - h / 2, w, h, 23);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, cy + 1);
  ctx.restore();
}

export function drawScorePills(ctx, players, getText, y = 30) {
  const n = players.length;
  const pillW = n <= 2 ? 290 : n === 3 ? 270 : 258;
  const pillH = 46;
  const gap = 14;
  const cy = Math.max(y, 29);
  const totalW = n * pillW + (n - 1) * gap;
  const startX = (ARENA_W - totalW) / 2;
  players.forEach((p, idx) => {
    const x = startX + idx * (pillW + gap);
    const hasTeam = Boolean(p.team && p.teamMeta);
    ctx.save();
    roundRect(ctx, x, cy - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fillStyle = "rgba(255,253,248,0.95)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = p.color;
    ctx.stroke();

    let nameX = x + 14;
    if (hasTeam) {
      const crestX = x + 22;
      ctx.beginPath();
      ctx.arc(crestX, cy, 16, 0, Math.PI * 2);
      ctx.fillStyle = p.teamMeta.color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = p.teamMeta.accent;
      ctx.stroke();
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.teamMeta.icon, crestX, cy + 1);
      nameX = x + 44;
    }

    ctx.font = '800 22px "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#1d2433";
    ctx.fillText(`${p.avatar} ${p.displayName || p.label}`, nameX, cy + 1);

    ctx.textAlign = "right";
    ctx.fillStyle = p.dark;
    ctx.fillText(getText(p), x + pillW - 14, cy + 1);
    ctx.restore();
  });
}

export function drawTeamScoreboard(ctx, heroText, villainText, heroPlayers = [], villainPlayers = [], y = 30) {
  const cy = Math.max(y, 30);
  const pillW = 390;
  const pillH = 48;
  const vsR = 26;
  const gap = 36;
  const leftX = ARENA_W / 2 - gap / 2 - pillW;
  const rightX = ARENA_W / 2 + gap / 2;

  const heroAvs = heroPlayers.map((p) => p.avatar).join("");
  const vilAvs = villainPlayers.map((p) => p.avatar).join("");

  // Left: Superheroes
  ctx.save();
  roundRect(ctx, leftX, cy - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fillStyle = "#0284c7";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#facc15";
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = '800 22px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`🦸 Heroes ${heroAvs}`, leftX + 16, cy + 1);

  ctx.textAlign = "right";
  ctx.font = '800 28px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = "#fef08a";
  ctx.fillText(String(heroText), leftX + pillW - 22, cy + 2);
  ctx.restore();

  // Right: Villains
  ctx.save();
  roundRect(ctx, rightX, cy - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fillStyle = "#9333ea";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#f43f5e";
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = '800 28px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = "#fecdd3";
  ctx.fillText(String(villainText), rightX + 22, cy + 2);

  ctx.textAlign = "right";
  ctx.font = '800 22px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${vilAvs} Villains 🦹`, rightX + pillW - 16, cy + 1);
  ctx.restore();

  // Center VS badge
  ctx.save();
  ctx.beginPath();
  ctx.arc(ARENA_W / 2, cy, vsR, 0, Math.PI * 2);
  ctx.fillStyle = "#1d2433";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.font = '800 22px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = "#fde047";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("VS", ARENA_W / 2, cy + 1);
  ctx.restore();
}

export function drawTeamAura(ctx, x, y, r, player) {
  if (!player || !player.team || !player.teamMeta) return;
  const tm = player.teamMeta;
  ctx.save();
  // Inner crisp accent ring
  ctx.beginPath();
  ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.strokeStyle = player.team === "heroes" ? "#facc15" : "#581c87";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Outer dashed high-contrast team halo
  ctx.beginPath();
  ctx.arc(x, y, r + 9, 0, Math.PI * 2);
  ctx.strokeStyle = tm.bright;
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Team crest badge above entity
  const bx = x;
  const by = y - r - 18;
  ctx.beginPath();
  ctx.arc(bx, by, 13, 0, Math.PI * 2);
  ctx.fillStyle = tm.color;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.font = "16px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tm.icon, bx, by + 1);
  ctx.restore();
}

export class StageEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.particles = new ParticleSystem();
    this.floatText = new FloatingText();
    this.shakeMag = 0;
    this.shakeTime = 0;
    this.hitStopTime = 0;
    this.rafId = null;
    this.lastTime = 0;
    this.onFrame = null;
    this.paused = false;

    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);
    window.addEventListener("resize", this._resize);
    this._resize();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(ARENA_W * dpr);
    this.canvas.height = Math.round(ARENA_H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  addShake(mag = 8, dur = 0.2) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, dur);
  }

  hitStop(dur = 0.05) {
    this.hitStopTime = Math.max(this.hitStopTime, dur);
  }

  clearFx() {
    this.particles.clear();
    this.floatText.clear();
    this.shakeMag = 0;
    this.shakeTime = 0;
    this.hitStopTime = 0;
  }

  start(onFrame) {
    this.onFrame = onFrame;
    this.paused = false;
    this.lastTime = performance.now();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this._loop);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.onFrame = null;
  }

  setPaused(flag) {
    this.paused = Boolean(flag);
    this.lastTime = performance.now();
  }

  _loop(now) {
    this.rafId = requestAnimationFrame(this._loop);
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(rawDt, 0, 0.05);

    if (!this.paused) {
      if (this.hitStopTime > 0) {
        this.hitStopTime -= dt;
      } else {
        this.onFrame?.(dt);
        this.particles.update(dt);
        this.floatText.update(dt);
      }
      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        if (this.shakeTime <= 0) this.shakeMag = 0;
      }
    }

    const ctx = this.ctx;
    ctx.save();
    if (this.shakeMag > 0 && !this.paused) {
      const sx = (Math.random() - 0.5) * 2 * this.shakeMag;
      const sy = (Math.random() - 0.5) * 2 * this.shakeMag;
      ctx.translate(sx, sy);
    }
    this.onRender?.(ctx);
    this.particles.render(ctx);
    this.floatText.render(ctx);
    ctx.restore();
  }

  destroy() {
    this.stop();
    window.removeEventListener("resize", this._resize);
  }
}

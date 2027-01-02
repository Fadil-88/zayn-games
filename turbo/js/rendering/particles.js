// Object-pooled GPU particle system for sparks, tire smoke, canyon dust, nitro trails, rain, snow, stardust, and fireflies.

import * as THREE from '../../vendor/three-kit.js';
import { createParticleMaterial } from './shaders/effectsShader.js';

export class ParticleSystem {
  constructor(scene, maxParticles = 1200) {
    this.max = maxParticles;
    this.activeLimit = maxParticles;
    this.cursor = 0;

    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    this.sizes = new Float32Array(maxParticles);
    this.alphas = new Float32Array(maxParticles);

    this.pool = Array.from({ length: maxParticles }, () => ({
      life: 0,
      maxLife: 1,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 1,
      g: 1,
      b: 1,
      size: 0.5,
      grow: 0,
      grav: 0,
      drag: 0,
      bounce: false,
      groundY: 0,
    }));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    this.sizeScaleUniform = { value: 650 };
    this.material = createParticleMaterial(this.sizeScaleUniform);
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);

    this._tmpColor = new THREE.Color();
  }

  setBudget(budget) {
    this.activeLimit = Math.min(this.max, Math.max(120, budget));
  }

  setViewportScale(heightPx) {
    this.sizeScaleUniform.value = Math.max(320, heightPx * 0.72);
  }

  clear() {
    for (let i = 0; i < this.max; i++) {
      this.pool[i].life = 0;
      this.alphas[i] = 0;
      this.sizes[i] = 0;
    }
    this.points.geometry.attributes.aAlpha.needsUpdate = true;
    this.points.geometry.attributes.aSize.needsUpdate = true;
  }

  spawn({
    x,
    y,
    z,
    vx = 0,
    vy = 0,
    vz = 0,
    color = '#ffffff',
    size = 0.6,
    grow = 0,
    life = 0.5,
    grav = 0,
    drag = 0.8,
    bounce = false,
    groundY = 0,
  }) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.activeLimit;

    this._tmpColor.set(color);
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.r = this._tmpColor.r;
    p.g = this._tmpColor.g;
    p.b = this._tmpColor.b;
    p.size = size;
    p.grow = grow;
    p.life = life;
    p.maxLife = life;
    p.grav = grav;
    p.drag = drag;
    p.bounce = bounce;
    p.groundY = groundY;
  }

  emitSparks(x, y, z, count = 18, color = '#ffd04d', speed = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * 1.1;
      const v = (0.35 + Math.random() * 0.65) * speed;
      this.spawn({
        x,
        y,
        z,
        vx: Math.cos(a) * Math.cos(e) * v,
        vy: Math.sin(e) * v + 2.5,
        vz: Math.sin(a) * Math.cos(e) * v,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: 0.35 + Math.random() * 0.45,
        life: 0.28 + Math.random() * 0.34,
        grav: 24,
        drag: 1.5,
        bounce: true,
        groundY: y - 0.5,
      });
    }
  }

  emitTireSmoke(x, y, z, vx, vz, color = '#cfd8e8', count = 2) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.5,
        y: y + 0.22,
        z: z + (Math.random() - 0.5) * 0.5,
        vx: vx * 0.25 + (Math.random() - 0.5) * 2.2,
        vy: 1.1 + Math.random() * 1.4,
        vz: vz * 0.25 + (Math.random() - 0.5) * 2.2,
        color,
        size: 0.75 + Math.random() * 0.45,
        grow: 2.2,
        life: 0.45 + Math.random() * 0.32,
        grav: -0.6,
        drag: 2.4,
      });
    }
  }

  emitNitroTrail(x, y, z, backX, backZ, color = '#00e5ff') {
    this.spawn({
      x: x + (Math.random() - 0.5) * 0.25,
      y: y + (Math.random() - 0.5) * 0.12,
      z: z + (Math.random() - 0.5) * 0.25,
      vx: backX * (8 + Math.random() * 6) + (Math.random() - 0.5) * 1.4,
      vy: (Math.random() - 0.4) * 1.2,
      vz: backZ * (8 + Math.random() * 6) + (Math.random() - 0.5) * 1.4,
      color: Math.random() < 0.45 ? '#ff9d2e' : color,
      size: 0.58 + Math.random() * 0.42,
      grow: 0.8,
      life: 0.18 + Math.random() * 0.16,
      grav: 0,
      drag: 3.0,
    });
  }

  // Spawns atmospheric world particles around the camera/player (rain, dust motes, stardust, fireflies, snow)
  emitAmbient(type, cx, cy, cz, dt) {
    const rate = type === 'rain' ? 75 : type === 'snow' ? 48 : type === 'fireflies' ? 20 : 34;
    const n = Math.floor(rate * dt + (Math.random() < (rate * dt) % 1 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const rx = cx + (Math.random() - 0.5) * 75;
      const rz = cz + (Math.random() - 0.5) * 75;
      if (type === 'rain') {
        this.spawn({
          x: rx,
          y: cy + 16 + Math.random() * 12,
          z: rz,
          vx: -2.5,
          vy: -38,
          vz: -1.5,
          color: '#7cd8ff',
          size: 0.24,
          life: 0.65,
          grav: 0,
          drag: 0,
        });
      } else if (type === 'dust') {
        this.spawn({
          x: rx,
          y: cy + 0.8 + Math.random() * 8,
          z: rz,
          vx: 4 + Math.random() * 3,
          vy: (Math.random() - 0.5) * 0.7,
          vz: 1.5,
          color: '#ffd088',
          size: 0.42 + Math.random() * 0.45,
          life: 1.5,
          grav: 0,
          drag: 0.2,
        });
      } else if (type === 'stardust') {
        this.spawn({
          x: rx,
          y: cy + (Math.random() - 0.3) * 18,
          z: rz,
          vx: (Math.random() - 0.5) * 2.5,
          vy: (Math.random() - 0.5) * 2.0,
          vz: (Math.random() - 0.5) * 2.5,
          color: Math.random() < 0.5 ? '#26f7ff' : '#c07cff',
          size: 0.45 + Math.random() * 0.55,
          life: 1.6,
          grav: 0,
          drag: 0.1,
        });
      } else if (type === 'fireflies') {
        this.spawn({
          x: rx,
          y: cy + 0.8 + Math.random() * 6.5,
          z: rz,
          vx: (Math.random() - 0.5) * 1.8,
          vy: 0.4 + Math.random() * 0.9,
          vz: (Math.random() - 0.5) * 1.8,
          color: Math.random() < 0.65 ? '#ffe866' : '#8cff9e',
          size: 0.55 + Math.random() * 0.4,
          life: 2.1,
          grav: 0,
          drag: 0.3,
        });
      } else if (type === 'snow') {
        this.spawn({
          x: rx,
          y: cy + 12 + Math.random() * 14,
          z: rz,
          vx: (Math.random() - 0.5) * 3.5,
          vy: -4.5 - Math.random() * 2.5,
          vz: (Math.random() - 0.5) * 3.5,
          color: '#eef7ff',
          size: 0.42 + Math.random() * 0.32,
          life: 2.4,
          grav: 0,
          drag: 0.15,
        });
      }
    }
  }

  update(dt) {
    const pos = this.positions;
    const col = this.colors;
    const sz = this.sizes;
    const al = this.alphas;

    for (let i = 0; i < this.max; i++) {
      const p = this.pool[i];
      if (p.life > 0) {
        p.life -= dt;
        const t = Math.max(0, p.life / p.maxLife);
        if (p.drag > 0) {
          const damp = Math.exp(-p.drag * dt);
          p.vx *= damp;
          p.vz *= damp;
        }
        p.vy -= p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.bounce && p.y < p.groundY) {
          p.y = p.groundY;
          p.vy *= -0.45;
        }

        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = p.z;
        col[i * 3] = p.r;
        col[i * 3 + 1] = p.g;
        col[i * 3 + 2] = p.b;
        sz[i] = p.size + (1 - t) * p.grow;
        al[i] = Math.min(1, t * 1.4);
      } else {
        al[i] = 0;
        sz[i] = 0;
      }
    }

    const attrs = this.points.geometry.attributes;
    attrs.position.needsUpdate = true;
    attrs.aColor.needsUpdate = true;
    attrs.aSize.needsUpdate = true;
    attrs.aAlpha.needsUpdate = true;
  }
}

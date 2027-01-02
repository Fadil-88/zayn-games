// Sculpted PBR 3D car builder for all 4 classes (Street Tuner, Muscle Car, Off-Road Rally, Hypercar).
// Uses smooth cross-sectional lofting, clearcoat paint with Fresnel rim lighting, multi-spoke wheels,
// glowing headlights/taillights, nitro jets, and independent secondary motion parts.

import * as THREE from '../../vendor/three-kit.js';
import { getPaint } from '../core/config.js';
import { applyFresnelRim, createNitroFlameMaterial } from '../rendering/shaders/effectsShader.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function paintCanvasTex(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SHADOW_TEX = paintCanvasTex(128, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.5);
  gr.addColorStop(0, 'rgba(0,0,0,0.72)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.scale(1, h / w);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
  g.restore();
});

const HALO_TEX = paintCanvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.24, 'rgba(255,255,255,0.45)');
  r.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

// Smooth curved car body lofting from nose-to-tail cross-sections: [z, halfWidth, bottomY, topY]
function loftBody(slices, n = 3.2, m = 2.4, steps = 42, segs = 28) {
  const at = (u) => {
    const f = THREE.MathUtils.clamp(u, 0, 1) * (slices.length - 1);
    const i = Math.min(slices.length - 2, Math.floor(f));
    const t = f - i;
    const a = slices[Math.max(0, i - 1)];
    const b = slices[i];
    const c = slices[i + 1];
    const d = slices[Math.min(slices.length - 1, i + 2)];
    return b.map((_, k) =>
      0.5 * (
        2 * b[k] +
        (c[k] - a[k]) * t +
        (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
        (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t
      )
    );
  };

  const pt = (u, ang, off = 0) => {
    const [z, w, b, t] = at(u);
    const cs = Math.cos(ang);
    const sn = Math.max(0, Math.sin(ang));
    return V(
      (w + off) * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / n),
      b + (t - b + off) * Math.pow(sn, 2 / m),
      z
    );
  };

  const pos = [];
  const idx = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= segs; j++) {
      const v = pt(i / steps, (PI * j) / segs);
      pos.push(v.x, v.y, v.z);
      if (i < steps && j < segs) {
        const k = i * (segs + 1) + j;
        const q = k + segs + 1;
        idx.push(k, k + 1, q, q, k + 1, q + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const endCap = (u) => {
    const e = [];
    const ix = [];
    const [z, , b, t] = at(u);
    e.push(0, (b + t) * 0.5, z);
    for (let j = 0; j <= segs; j++) {
      const v = pt(u, (PI * j) / segs);
      e.push(v.x, v.y, z);
      if (j) ix.push(0, j, j + 1);
    }
    ix.push(0, segs + 1, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(e, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  };

  const line = (a, u0 = 0.08, u1 = 0.96, r = 0.015, off = 0.012, k = 22) => {
    const pts = [];
    for (let i = 0; i <= k; i++) pts.push(pt(u0 + ((u1 - u0) * i) / k, a, off));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), k * 2, r, 6, false);
  };

  const hoop = (u, a0, a1, r = 0.02, off = 0.014, k = 18) => {
    const pts = [];
    for (let i = 0; i <= k; i++) pts.push(pt(u, a0 + ((a1 - a0) * i) / k, off));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), k * 2, r, 6, false);
  };

  return { geo, pt, endCap, line, hoop };
}

function buildArch(r, w, thick, a0 = -0.1, a1 = PI + 0.1) {
  const prof = [
    [-1, -0.2],
    [-1, 0.25],
    [-0.88, 0.72],
    [-0.5, 0.98],
    [0, 1.06],
    [0.5, 0.98],
    [0.88, 0.72],
    [1, 0.25],
    [1, -0.25],
  ];
  const p = [];
  const ix = [];
  const n = 24;
  const m = prof.length;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + (a1 - a0) * t;
    const k = 0.35 + 0.65 * Math.pow(Math.sin(PI * t), 0.45);
    prof.forEach(([x, y], j) => {
      const q = r + y * thick * k;
      p.push(x * w * (0.86 + 0.14 * k), Math.sin(a) * q, Math.cos(a) * q);
      if (i < n && j < m - 1) {
        const e = i * m + j;
        ix.push(e, e + 1, e + m, e + m, e + 1, e + m + 1);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

function tube(pts, r, segs = 16) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, 7, false);
}

function mergeSafe(geos) {
  return THREE.mergeGeometries(
    geos.map((q) => {
      const g = q.index ? q.toNonIndexed() : q.clone();
      g.deleteAttribute('uv');
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    })
  );
}

// Sculpted silhouette definitions for all 4 car classes
const CAR_SHAPES = {
  tuner: {
    body: [
      [-2.26, 0.26, 0.28, 0.38],
      [-2.18, 0.68, 0.22, 0.5],
      [-1.92, 0.86, 0.2, 0.6],
      [-1.4, 0.92, 0.2, 0.78],
      [-0.7, 0.9, 0.2, 0.9],
      [0.1, 0.9, 0.2, 0.97],
      [0.9, 0.94, 0.22, 1.02],
      [1.55, 0.95, 0.25, 1.04],
      [2.02, 0.88, 0.34, 0.98],
      [2.16, 0.78, 0.42, 0.9],
    ],
    top: [
      [-0.95, 0.22, 0.76, 0.84],
      [-0.6, 0.56, 0.78, 1.12],
      [-0.08, 0.65, 0.8, 1.38],
      [0.45, 0.64, 0.82, 1.4],
      [1.02, 0.54, 0.82, 1.24],
      [1.52, 0.36, 0.82, 1.06],
      [1.76, 0.14, 0.82, 0.98],
    ],
    n: 3.4,
    m: 2.5,
    fw: 0.44,
    rw: 0.48,
    fx: 0.96,
    rx: 0.99,
    fz: -1.36,
    rz: 1.3,
    tw: 0.21,
    rt: 0.26,
    jetY: 0.56,
    spokes: 10,
  },
  muscle: {
    body: [
      [-2.36, 0.52, 0.32, 0.66],
      [-2.26, 0.86, 0.26, 0.82],
      [-1.9, 0.96, 0.25, 0.92],
      [-1.15, 0.97, 0.25, 0.98],
      [-0.3, 0.95, 0.25, 1.02],
      [0.6, 0.98, 0.25, 1.06],
      [1.4, 1.03, 0.28, 1.12],
      [2.05, 0.98, 0.34, 1.08],
      [2.26, 0.9, 0.42, 0.98],
    ],
    top: [
      [-0.78, 0.42, 0.9, 0.98],
      [-0.45, 0.66, 0.92, 1.34],
      [0.05, 0.7, 0.92, 1.52],
      [0.65, 0.68, 0.92, 1.48],
      [1.3, 0.58, 0.92, 1.24],
      [1.82, 0.44, 0.92, 1.1],
    ],
    n: 4.5,
    m: 3.3,
    fw: 0.46,
    rw: 0.54,
    fx: 0.98,
    rx: 1.04,
    fz: -1.42,
    rz: 1.34,
    tw: 0.23,
    rt: 0.31,
    jetY: 0.54,
    spokes: 5,
  },
  buggy: {
    body: [
      [-2.04, 0.22, 0.56, 0.68],
      [-1.9, 0.46, 0.48, 0.82],
      [-1.4, 0.58, 0.44, 1.02],
      [-0.65, 0.66, 0.42, 1.14],
      [0.15, 0.68, 0.42, 1.18],
      [0.95, 0.64, 0.46, 1.22],
      [1.56, 0.56, 0.54, 1.2],
      [1.9, 0.44, 0.62, 1.1],
    ],
    top: [
      [-0.82, 0.2, 0.98, 1.08],
      [-0.48, 0.48, 1.0, 1.48],
      [0.02, 0.54, 1.02, 1.76],
      [0.5, 0.52, 1.02, 1.78],
      [0.95, 0.38, 1.02, 1.46],
      [1.22, 0.16, 1.02, 1.2],
    ],
    n: 2.6,
    m: 2.1,
    fw: 0.58,
    rw: 0.68,
    fx: 1.08,
    rx: 1.12,
    fz: -1.36,
    rz: 1.18,
    tw: 0.26,
    rt: 0.36,
    jetY: 0.86,
    spokes: 6,
  },
  hypercar: {
    body: [
      [-2.42, 0.2, 0.22, 0.32],
      [-2.32, 0.64, 0.17, 0.42],
      [-1.98, 0.92, 0.16, 0.54],
      [-1.35, 0.98, 0.16, 0.72],
      [-0.55, 0.94, 0.16, 0.82],
      [0.25, 0.96, 0.16, 0.9],
      [1.05, 1.04, 0.18, 0.96],
      [1.75, 1.02, 0.22, 0.94],
      [2.2, 0.92, 0.3, 0.88],
      [2.34, 0.8, 0.36, 0.8],
    ],
    top: [
      [-1.12, 0.16, 0.64, 0.7],
      [-0.72, 0.48, 0.66, 0.98],
      [-0.15, 0.58, 0.68, 1.24],
      [0.38, 0.56, 0.7, 1.26],
      [1.0, 0.42, 0.7, 1.08],
      [1.62, 0.22, 0.7, 0.92],
      [1.95, 0.08, 0.7, 0.84],
    ],
    n: 3.1,
    m: 2.2,
    fw: 0.44,
    rw: 0.5,
    fx: 1.0,
    rx: 1.06,
    fz: -1.44,
    rz: 1.38,
    tw: 0.23,
    rt: 0.3,
    jetY: 0.58,
    spokes: 10,
  },
};

export function createCarRig(carId, paintId, clockUniform) {
  const S = CAR_SHAPES[carId] || CAR_SHAPES.tuner;
  const paintSpec = getPaint(paintId);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const baseColor = new THREE.Color(paintSpec.hex);
  const accentColor = new THREE.Color(paintSpec.accent);

  // PBR Metallic Clearcoat Car Paint with Fresnel Rim Lighting
  const paintMat = applyFresnelRim(
    new THREE.MeshPhysicalMaterial({
      color: baseColor.clone().multiplyScalar(0.56),
      metalness: 0.62,
      roughness: 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    }),
    paintSpec.accent,
    3.4,
    0.34
  );

  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#121520',
    metalness: 0.55,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#d8dfef',
    metalness: 0.92,
    roughness: 0.14,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#111318',
    metalness: 0.08,
    roughness: 0.78,
  });

  const glassMat = applyFresnelRim(
    new THREE.MeshPhysicalMaterial({
      color: '#081022',
      metalness: 0.2,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.85,
      side: THREE.DoubleSide,
    }),
    '#a8d8ff',
    2.6,
    0.45
  );

  const emissive = (c, mult = 2.2) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(mult) });

  const headlightMat = emissive('#f4f9ff', 3.0);
  const taillightMat = emissive('#ff1e3c', 2.4);
  const neonTrimMat = emissive(accentColor, 1.9);
  const caliperMat = emissive(baseColor, 1.4);

  const addMesh = (geo, mat, parent = bodyGroup, cast = true) => {
    const g = Array.isArray(geo) ? mergeSafe(geo) : geo;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Main lofted body + aerodynamic greenhouse canopy
  const B = loftBody(S.body, S.n, S.m);
  const C = loftBody(S.top, 2.5, 2.0, 32, 22);
  addMesh(B.geo, paintMat);
  addMesh(B.endCap(0), carbonMat);
  addMesh(B.endCap(1), carbonMat);
  addMesh(C.geo, glassMat);

  // Underbody pan, front splitter, and side skirts
  const underGeos = [];
  const pan = new THREE.BoxGeometry(1.52, 0.1, 3.6);
  pan.translate(0, S.body[4][2], 0);
  underGeos.push(pan);
  for (const s of [1, -1]) {
    const sk = new THREE.CapsuleGeometry(0.065, 1.55, 4, 8);
    sk.rotateX(PI / 2);
    sk.translate(s * (S.body[5][1] + 0.05), S.body[4][2] + 0.05, -0.02);
    underGeos.push(sk);
  }
  const splitter = new THREE.CapsuleGeometry(0.05, 1.38, 4, 8);
  splitter.rotateZ(PI / 2);
  splitter.scale(1, 0.85, 2.2);
  splitter.translate(0, S.body[1][2] - 0.01, S.body[1][0] + 0.08);
  underGeos.push(splitter);

  // Rear diffuser fins
  const zTail = S.body[S.body.length - 1][0] + 0.02;
  const wTail = S.body[S.body.length - 1][1];
  const yTail = S.body[S.body.length - 1][3];
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.BoxGeometry(0.032, 0.22, 0.42);
    fin.translate(i * 0.2, S.body[S.body.length - 2][2] + 0.04, zTail - 0.14);
    underGeos.push(fin);
  }
  addMesh(underGeos, carbonMat);

  // Crisp glowing body accent lines & headlights/taillights
  const trimLines = [B.line(0.46, 0.1, 0.96, 0.013), B.line(PI - 0.46, 0.1, 0.96, 0.013)];
  addMesh(trimLines, neonTrimMat, bodyGroup, false);

  const headGeos = [];
  const headU = carId === 'muscle' ? 0.09 : 0.12;
  for (const s of [0, 1]) {
    const a = (q) => (s ? PI - q : q);
    headGeos.push(
      B.hoop(headU, a(0.38), a(0.98), 0.032, 0.014, 14),
      B.line(a(0.38), headU, headU + 0.09, 0.02, 0.014, 8)
    );
  }
  addMesh(headGeos, headlightMat, bodyGroup, false);

  // Taillight bar / lamps (stored so braking brightens them!)
  const tailGeos =
    carId === 'hypercar'
      ? [tube([V(-wTail * 0.92, yTail - 0.15, zTail), V(0, yTail - 0.11, zTail + 0.03), V(wTail * 0.92, yTail - 0.15, zTail)], 0.034, 20)]
      : [
          tube([V(-wTail * 0.92, yTail - 0.26, zTail), V(-wTail * 0.86, yTail - 0.12, zTail), V(-wTail * 0.48, yTail - 0.12, zTail)], 0.03, 14),
          tube([V(wTail * 0.92, yTail - 0.26, zTail), V(wTail * 0.86, yTail - 0.12, zTail), V(wTail * 0.48, yTail - 0.12, zTail)], 0.03, 14),
        ];
  const tailMesh = addMesh(tailGeos, taillightMat, bodyGroup, false);

  // Class-specific sculpted aero, roll cages, superchargers & secondary motion rigs
  let spoilerPivot = null;
  let spoilerBaseY = 0;
  let antennaPivot = null;
  let blowerPivot = null;

  if (carId === 'tuner') {
    // Hood vent & carbon roof fin
    const hoodVent = new THREE.BoxGeometry(0.62, 0.06, 0.55);
    hoodVent.translate(0, 0.83, -1.25);
    const roofFin = new THREE.BoxGeometry(0.04, 0.14, 0.45);
    roofFin.translate(0, 1.44, 0.55);
    addMesh([hoodVent, roofFin], carbonMat);

    // Active GT Rear Wing
    const struts = [];
    for (const s of [1, -1]) {
      struts.push(tube([V(s * 0.48, 0.98, 1.56), V(s * 0.5, 1.28, 1.78), V(s * 0.52, 1.48, 1.88)], 0.038, 10));
    }
    addMesh(struts, carbonMat);

    spoilerPivot = new THREE.Group();
    spoilerBaseY = 1.49;
    spoilerPivot.position.set(0, spoilerBaseY, 1.88);
    bodyGroup.add(spoilerPivot);
    const wingBlade = new THREE.BoxGeometry(1.9, 0.055, 0.36);
    const endL = new THREE.BoxGeometry(0.04, 0.26, 0.44);
    endL.translate(-0.95, 0.02, 0);
    const endR = new THREE.BoxGeometry(0.04, 0.26, 0.44);
    endR.translate(0.95, 0.02, 0);
    addMesh(wingBlade, paintMat, spoilerPivot);
    addMesh([endL, endR], carbonMat, spoilerPivot);

    // Subtle sport antenna on rear deck
    antennaPivot = new THREE.Group();
    antennaPivot.position.set(0.56, 1.06, 1.25);
    bodyGroup.add(antennaPivot);
    const whip = new THREE.CylinderGeometry(0.008, 0.016, 0.52, 6);
    whip.translate(0, 0.26, 0);
    addMesh(whip, carbonMat, antennaPivot, false);
  } else if (carId === 'muscle') {
    // Exposed Chrome Supercharger Blower Scoop on Hood (vibrates with engine!)
    blowerPivot = new THREE.Group();
    blowerPivot.position.set(0, 0.94, -1.24);
    bodyGroup.add(blowerPivot);
    const baseBlock = new THREE.BoxGeometry(0.52, 0.24, 0.72);
    const intake = new THREE.BoxGeometry(0.46, 0.16, 0.56);
    intake.translate(0, 0.18, -0.08);
    addMesh([baseBlock, intake], chromeMat, blowerPivot);
    const valves = [];
    for (let i = -1; i <= 1; i++) {
      const c = new THREE.CylinderGeometry(0.058, 0.058, 0.05, 12);
      c.rotateX(PI / 2);
      c.translate(i * 0.13, 0.19, -0.37);
      valves.push(c);
    }
    addMesh(valves, emissive('#ff4d24', 2.0), blowerPivot, false);

    // Classic fastback rear window louvers & ducktail spoiler
    const louvers = [];
    for (let i = 0; i < 4; i++) {
      const sl = new THREE.BoxGeometry(1.04 - i * 0.05, 0.035, 0.13);
      sl.rotateX(0.32);
      sl.translate(0, 1.42 - i * 0.08, 0.95 + i * 0.2);
      louvers.push(sl);
    }
    addMesh(louvers, carbonMat);

    spoilerPivot = new THREE.Group();
    spoilerBaseY = 1.09;
    spoilerPivot.position.set(0, spoilerBaseY, 2.08);
    bodyGroup.add(spoilerPivot);
    const duck = new THREE.BoxGeometry(1.78, 0.12, 0.24);
    duck.rotateX(-0.35);
    addMesh(duck, paintMat, spoilerPivot);
  } else if (carId === 'buggy') {
    // Full Tubular Roll Cage + Roof LED Light Bar + Spare Tire + Long Whip Antenna
    const cage = [];
    for (const s of [1, -1]) {
      cage.push(
        tube([V(s * 0.52, 1.02, -0.78), V(s * 0.58, 1.54, -0.42), V(s * 0.54, 1.88, 0.05), V(s * 0.52, 1.9, 0.56), V(s * 0.48, 1.32, 1.42), V(s * 0.42, 1.12, 1.72)], 0.048, 28)
      );
    }
    cage.push(
      tube([V(-0.54, 1.88, 0.08), V(0.54, 1.88, 0.08)], 0.045, 8),
      tube([V(-0.52, 1.9, 0.56), V(0.52, 1.9, 0.56)], 0.045, 8),
      tube([V(-0.46, 1.44, 1.24), V(0.46, 1.44, 1.24)], 0.04, 8)
    );
    addMesh(cage, carbonMat);

    // Roof LED Rally Light Bar
    const roofLamps = [];
    for (let i = -1.5; i <= 1.5; i += 1) {
      const q = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 14);
      q.rotateX(PI / 2);
      q.translate(i * 0.25, 2.0, 0.02);
      roofLamps.push(q);
    }
    addMesh(roofLamps, headlightMat, bodyGroup, false);

    // Exposed Wishbone Control Arms & Bright Shock Absorbers
    const arms = [];
    const shocks = [];
    for (const [wx, wz] of [[S.fx, S.fz], [S.rx, S.rz]]) {
      for (const s of [1, -1]) {
        arms.push(
          tube([V(s * 0.34, 0.65, wz * 0.84), V(s * wx * 0.86, 0.58, wz)], 0.048, 6),
          tube([V(s * 0.34, 0.92, wz * 0.84), V(s * wx * 0.86, 0.7, wz)], 0.038, 6)
        );
        shocks.push(tube([V(s * 0.44, 1.15, wz * 0.94), V(s * wx * 0.76, 0.64, wz)], 0.042, 6));
      }
    }
    addMesh(arms, chromeMat);
    addMesh(shocks, emissive('#ff9f1c', 1.4), bodyGroup, false);

    // Rear-mounted Spare Tire
    const spare = new THREE.TorusGeometry(0.36, 0.14, 10, 22);
    spare.rotateX(0.6);
    spare.translate(0, 1.32, 1.42);
    addMesh(spare, rubberMat);

    // Long Rally Whip Antenna with Glowing Tip (big secondary motion!)
    antennaPivot = new THREE.Group();
    antennaPivot.position.set(-0.46, 1.24, 1.64);
    bodyGroup.add(antennaPivot);
    const whip = new THREE.CylinderGeometry(0.01, 0.022, 1.35, 6);
    whip.translate(0, 0.675, 0);
    addMesh(whip, carbonMat, antennaPivot, false);
    const tip = new THREE.SphereGeometry(0.055, 10, 8);
    tip.translate(0, 1.37, 0);
    addMesh(tip, neonTrimMat, antennaPivot, false);
  } else if (carId === 'hypercar') {
    // Sculpted side air tunnels + dorsal aero shark fin
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(1.15, 0);
    finShape.lineTo(1.05, 0.28);
    finShape.quadraticCurveTo(0.4, 0.25, 0, 0.02);
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.036, bevelEnabled: false });
    finGeo.rotateY(-PI / 2);
    finGeo.translate(0.018, 0.92, 0.65);
    addMesh(finGeo, carbonMat);

    // Active Hydraulic Split Rear Wing (rises smoothly at high speed & tilts on braking!)
    spoilerPivot = new THREE.Group();
    spoilerBaseY = 1.06;
    spoilerPivot.position.set(0, spoilerBaseY, 2.02);
    bodyGroup.add(spoilerPivot);
    const wingMain = new THREE.BoxGeometry(1.98, 0.048, 0.34);
    const pL = new THREE.BoxGeometry(0.05, 0.22, 0.16);
    pL.translate(-0.42, -0.14, 0);
    const pR = new THREE.BoxGeometry(0.05, 0.22, 0.16);
    pR.translate(0.42, -0.14, 0);
    addMesh(wingMain, paintMat, spoilerPivot);
    addMesh([pL, pR], carbonMat, spoilerPivot);
    const strip = new THREE.BoxGeometry(1.88, 0.02, 0.03);
    strip.translate(0, 0.03, 0.16);
    addMesh(strip, neonTrimMat, spoilerPivot, false);
  }

  // Wheels with curved tire profiles, multi-spoke alloys, glowing rims, brake calipers, and independent suspension roots
  // Order: [FL, FR, RL, RR]
  const wheels = [];
  const wheelCoords = [
    [-1, true],
    [1, true],
    [-1, false],
    [1, false],
  ];

  for (const [sx, isFront] of wheelCoords) {
    const r = isFront ? S.fw : S.rw;
    const hw = isFront ? S.tw : S.rt;
    const wx = sx * (isFront ? S.fx : S.rx);
    const wz = isFront ? S.fz : S.rz;

    const wheelRoot = new THREE.Group();
    wheelRoot.position.set(wx, r, wz);
    root.add(wheelRoot);

    const spinGroup = new THREE.Group();
    wheelRoot.add(spinGroup);

    // Sculpted Lathe Tire
    const tireLathe = new THREE.LatheGeometry(
      [
        [r * 0.65, -hw * 0.8],
        [r * 0.82, -hw],
        [r * 0.96, -hw * 0.92],
        [r, -hw * 0.62],
        [r * 1.02, 0],
        [r, hw * 0.62],
        [r * 0.96, hw * 0.92],
        [r * 0.82, hw],
        [r * 0.65, hw * 0.8],
      ].map((q) => new THREE.Vector2(...q)),
      28
    );
    tireLathe.rotateZ(PI / 2);
    addMesh(tireLathe, rubberMat, spinGroup);

    // Deep-dish barrel + spokes + hub
    const rimBarrel = new THREE.LatheGeometry(
      [
        [r * 0.67, hw * 0.86],
        [r * 0.62, hw * 0.9],
        [r * 0.56, hw * 0.45],
        [r * 0.2, hw * 0.24],
        [0.001, hw * 0.24],
      ].map((q) => new THREE.Vector2(...q)),
      24
    );
    const flip = (q) => {
      q.rotateZ(sx > 0 ? -PI / 2 : PI / 2);
      return q;
    };
    addMesh(flip(rimBarrel), carbonMat, spinGroup);

    const spokeGeos = [];
    for (let i = 0; i < S.spokes; i++) {
      const sp = new THREE.CylinderGeometry(r * 0.042, r * 0.072, r * 0.52, 6);
      sp.rotateX(PI / 2);
      sp.scale(1, 0.72, 1);
      sp.translate(0, hw * 0.72, r * 0.36);
      sp.rotateY((i * PI * 2) / S.spokes);
      spokeGeos.push(flip(sp));
    }
    const hub = new THREE.SphereGeometry(r * 0.16, 12, 8);
    hub.scale(1, 0.65, 1);
    hub.translate(0, hw * 0.75, 0);
    spokeGeos.push(flip(hub));
    addMesh(spokeGeos, chromeMat, spinGroup);

    // Subtle colored caliper & glowing rim accent
    const rimRing = new THREE.TorusGeometry(r * 0.64, 0.015, 6, 30);
    rimRing.rotateY(PI / 2);
    rimRing.translate(sx * hw * 0.9, 0, 0);
    addMesh(rimRing, neonTrimMat, spinGroup, false);

    const caliper = new THREE.BoxGeometry(hw * 0.45, r * 0.35, r * 0.28);
    caliper.translate(-sx * hw * 0.15, r * 0.18, -r * 0.34);
    addMesh(caliper, caliperMat, wheelRoot, false);

    // Sculpted Wheel Arch / Fender attached to body
    if (carId !== 'buggy') {
      const archGeo = buildArch(r + 0.09, hw * 1.24, 0.12);
      const archMesh = addMesh(archGeo, paintMat, bodyGroup);
      archMesh.position.set(wx - sx * 0.04, r, wz);
    } else {
      const archGeo = buildArch(r + 0.14, hw * 0.95, 0.06, 0.32, PI - 0.48);
      const archMesh = addMesh(archGeo, paintMat, bodyGroup);
      archMesh.position.set(wx, r, wz);
    }

    wheels.push({ root: wheelRoot, spin: spinGroup, baseY: r, isFront });
  }

  // Twin Exhaust Nozzles + HDR Animated Nitro Flames
  const flameMat = createNitroFlameMaterial(clockUniform, paintSpec.hex);
  const jets = [];
  const jetOffsets = carId === 'hypercar' ? [-0.28, 0.28] : [-0.42, 0.42];
  for (const jx of jetOffsets) {
    const noz = new THREE.CylinderGeometry(0.11, 0.14, 0.28, 14);
    noz.rotateX(PI / 2);
    noz.translate(jx, S.jetY, zTail + 0.04);
    addMesh(noz, chromeMat);

    const flameGeo = new THREE.CylinderGeometry(0.18, 0.015, 1.0, 14, 1, true);
    flameGeo.rotateX(-PI / 2);
    flameGeo.translate(0, 0, 0.5);
    const flameMesh = new THREE.Mesh(flameGeo, flameMat);
    flameMesh.position.set(jx, S.jetY, zTail + 0.16);
    flameMesh.visible = false;
    bodyGroup.add(flameMesh);

    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: HALO_TEX,
        color: paintSpec.accent,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.7,
      })
    );
    glowSprite.position.set(jx, S.jetY, zTail + 0.24);
    glowSprite.scale.setScalar(0.9);
    glowSprite.visible = false;
    bodyGroup.add(glowSprite);

    jets.push({ flame: flameMesh, halo: glowSprite });
  }

  // Ground Contact Shadow Quad (always grounds the car visually in High, Med & Low!)
  const shadowGeo = new THREE.PlaneGeometry(3.2, 5.4);
  shadowGeo.rotateX(-PI / 2);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: SHADOW_TEX,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  return {
    root,
    bodyGroup,
    wheels,
    jets,
    flameMat,
    tailMesh,
    shadowMesh,
    spoilerPivot,
    spoilerBaseY,
    antennaPivot,
    blowerPivot,
    paintHex: paintSpec.hex,
    dispose() {
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}

// Syncs the 3D rig to a VehicleState every frame (squash/stretch, suspension, active spoiler, antenna, nitro)
export function syncCarRig(rig, v, timeSec = 0) {
  rig.root.position.set(v.x, v.y, v.z);
  rig.root.rotation.set(v.pitch, v.heading + v.visualYawSlip, v.roll, 'YXZ');

  // Squash & stretch chassis spring
  const invSqrt = 1 / Math.sqrt(Math.max(0.5, v.squashY));
  rig.bodyGroup.scale.set(invSqrt, v.squashY, v.stretchZ);

  // Per-wheel independent suspension vertical travel, front steering, and spin
  for (let i = 0; i < 4; i++) {
    const w = rig.wheels[i];
    w.root.position.y = w.baseY + (v.susp[i] || 0);
    w.root.rotation.y = w.isFront ? v.wheelSteer : 0;
    w.spin.rotation.x = -v.wheelSpin;
  }

  // Secondary motion: active rear spoiler rises at speed & tilts on braking
  if (rig.spoilerPivot) {
    rig.spoilerPivot.position.y = rig.spoilerBaseY + v.spoilerHeight * 0.16;
    rig.spoilerPivot.rotation.x = v.spoilerAngle;
  }

  // Secondary motion: wobbling whip antenna
  if (rig.antennaPivot) {
    rig.antennaPivot.rotation.z = v.antennaX;
    rig.antennaPivot.rotation.x = v.antennaZ;
  }

  // Secondary motion: Muscle car supercharger rumble
  if (rig.blowerPivot) {
    const vib = (0.008 + Math.min(0.025, v.speed * 0.0004)) * Math.sin(timeSec * 48);
    rig.blowerPivot.rotation.z = vib;
  }

  // Dynamic brake lights
  const bBoost = 1.6 + v.brakeLight * 2.2;
  rig.tailMesh.material.color.setRGB(1 * bBoost, 0.09 * bBoost, 0.16 * bBoost);

  // Animated nitro afterburner jets
  const fl = v.flameIntensity;
  rig.flameMat.uniforms.uIntensity.value = fl;
  for (let i = 0; i < rig.jets.length; i++) {
    const j = rig.jets[i];
    const show = fl > 0.05;
    j.flame.visible = show;
    j.halo.visible = show;
    if (show) {
      const len = fl * (1.85 + Math.sin(timeSec * 42 + i * 2) * 0.35);
      j.flame.scale.set(0.95 + fl * 0.2, 0.95 + fl * 0.2, len);
      j.halo.scale.setScalar(0.85 + fl * 1.4);
    }
  }

  // Ground shadow fades slightly while airborne
  rig.shadowMesh.visible = true;
  rig.shadowMesh.position.y = Math.max(0.04, 0.04 - Math.min(0.8, v.airTime * 0.5));
  rig.shadowMesh.material.opacity = THREE.MathUtils.clamp(0.85 - v.airTime * 0.45, 0.15, 0.85);
}

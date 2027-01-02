// Closed 3D Catmull-Rom track spline with arc-length lookup, banking, elevation, ramps, boost pads, and shortcut surfaces.

import * as THREE from '../../vendor/three-kit.js';

const UP = new THREE.Vector3(0, 1, 0);

export class TrackSpline {
  constructor(spec) {
    this.id = spec.id;
    this.samplesCount = spec.samples || 640;
    this.ramps = spec.ramps || [];
    this.boostPads = spec.boostPads || [];
    this.tunnels = spec.tunnels || [];
    this.bridges = spec.bridges || [];
    this.shortcuts = spec.shortcuts || [];

    const pts = spec.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);

    const nCtrl = spec.points.length;
    const widths = spec.points.map((p) => p.w ?? 20);
    const banks = spec.points.map((p) => p.bank ?? 0);
    const surfaces = spec.points.map((p) => p.surface ?? 'tarmac');

    const interpAttr = (arr, u) => {
      const f = ((u % 1) + 1) % 1 * nCtrl;
      const i0 = Math.floor(f) % nCtrl;
      const i1 = (i0 + 1) % nCtrl;
      const t = f - Math.floor(f);
      const s = t * t * (3 - 2 * t);
      return arr[i0] + (arr[i1] - arr[i0]) * s;
    };

    const rawPts = [];
    for (let i = 0; i < this.samplesCount; i++) {
      const u = i / this.samplesCount;
      rawPts.push({
        u,
        pos: this.curve.getPointAt(u),
        width: interpAttr(widths, u),
        bank: interpAttr(banks, u),
        surface: surfaces[Math.floor(u * nCtrl) % nCtrl],
      });
    }

    // Build arc-length table and smooth Frenet-like road frames with banking
    this.samples = [];
    let totalLen = 0;
    for (let i = 0; i < this.samplesCount; i++) {
      const prev = rawPts[(i - 1 + this.samplesCount) % this.samplesCount];
      const curr = rawPts[i];
      const next = rawPts[(i + 1) % this.samplesCount];

      if (i > 0) {
        totalLen += curr.pos.distanceTo(prev.pos);
      }

      const tangent = new THREE.Vector3().subVectors(next.pos, prev.pos).normalize();
      const flatRight = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      const flatUp = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();

      // Apply road banking rotation around tangent
      const bankRad = THREE.MathUtils.degToRad(curr.bank);
      const cosB = Math.cos(bankRad);
      const sinB = Math.sin(bankRad);
      const right = new THREE.Vector3()
        .addScaledVector(flatRight, cosB)
        .addScaledVector(flatUp, sinB)
        .normalize();
      const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();

      // Estimate signed horizontal curvature for AI corner braking and drift look-ahead
      const tPrev = new THREE.Vector3().subVectors(curr.pos, prev.pos).normalize();
      const tNext = new THREE.Vector3().subVectors(next.pos, curr.pos).normalize();
      const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;
      const segLen = Math.max(0.01, curr.pos.distanceTo(prev.pos));
      const curvature = crossY / segLen;

      this.samples.push({
        idx: i,
        u: curr.u,
        s: totalLen,
        pos: curr.pos,
        tangent,
        right,
        normal,
        width: curr.width,
        bank: curr.bank,
        surface: curr.surface,
        curvature,
      });
    }

    this.totalLength = totalLen + rawPts[0].pos.distanceTo(rawPts[this.samplesCount - 1].pos);
    this.avgStep = this.totalLength / this.samplesCount;

    // Resolve shortcut world curves and bounding regions for fast surface checks
    this.resolvedShortcuts = this.shortcuts.map((sc) => {
      const s0 = this.wrapS(sc.uStart * this.totalLength);
      const s1 = this.wrapS(sc.uEnd * this.totalLength);
      const len = sc.uEnd > sc.uStart
        ? (sc.uEnd - sc.uStart) * this.totalLength
        : (1 - sc.uStart + sc.uEnd) * this.totalLength;
      return { ...sc, sStart: s0, sEnd: s1, length: len };
    });
  }

  wrapS(s) {
    const L = this.totalLength;
    return ((s % L) + L) % L;
  }

  deltaS(fromS, toS) {
    let d = this.wrapS(toS) - this.wrapS(fromS);
    const half = this.totalLength * 0.5;
    if (d > half) d -= this.totalLength;
    if (d < -half) d += this.totalLength;
    return d;
  }

  getSampleAtS(s) {
    const ws = this.wrapS(s);
    const approx = Math.floor((ws / this.totalLength) * this.samplesCount) % this.samplesCount;
    const s0 = this.samples[approx];
    const s1 = this.samples[(approx + 1) % this.samplesCount];
    const segLen = approx === this.samplesCount - 1
      ? this.totalLength - s0.s
      : s1.s - s0.s;
    const t = segLen > 0.0001 ? THREE.MathUtils.clamp((ws - s0.s) / segLen, 0, 1) : 0;

    return {
      idx: approx,
      s: ws,
      u: ws / this.totalLength,
      pos: new THREE.Vector3().lerpVectors(s0.pos, s1.pos, t),
      tangent: new THREE.Vector3().lerpVectors(s0.tangent, s1.tangent, t).normalize(),
      right: new THREE.Vector3().lerpVectors(s0.right, s1.right, t).normalize(),
      normal: new THREE.Vector3().lerpVectors(s0.normal, s1.normal, t).normalize(),
      width: THREE.MathUtils.lerp(s0.width, s1.width, t),
      bank: THREE.MathUtils.lerp(s0.bank, s1.bank, t),
      surface: s0.surface,
      curvature: THREE.MathUtils.lerp(s0.curvature, s1.curvature, t),
    };
  }

  // Evaluate world point at (s, lateralOffset) including ramp height and shortcut apron
  getWorldPoint(s, lateral = 0, extraY = 0) {
    const frame = this.getSampleAtS(s);
    const rampInfo = this.getRampInfo(frame.u, lateral);
    const p = frame.pos
      .clone()
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, rampInfo.height + extraY);
    return { point: p, frame, rampInfo };
  }

  // Check if (u, lateral) lies on a jump ramp
  getRampInfo(u, lateral) {
    const wu = ((u % 1) + 1) % 1;
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (wu >= r.uStart && wu <= r.uEnd && lateral >= r.latMin && lateral <= r.latMax) {
        const p = (wu - r.uStart) / (r.uEnd - r.uStart);
        // Smooth concave launch curve with crisp lip at p = 1
        const height = r.height * (p * p * 0.65 + p * 0.35);
        const slope = r.height * (1.3 * p + 0.35) / ((r.uEnd - r.uStart) * this.totalLength);
        return {
          onRamp: true,
          ramp: r,
          progress: p,
          height,
          slope,
          launchVy: r.launchVy || 17,
          zeroG: !!r.zeroG,
          nearLip: p > 0.82,
        };
      }
    }
    return { onRamp: false, ramp: null, progress: 0, height: 0, slope: 0, launchVy: 0, zeroG: false, nearLip: false };
  }

  // Check if (u, lateral) is inside an extra-width shortcut lane (boardwalk, canyon ledge, snow cut, neon alley)
  getShortcutInfo(u, lateral) {
    const wu = ((u % 1) + 1) % 1;
    for (let i = 0; i < this.shortcuts.length; i++) {
      const sc = this.shortcuts[i];
      if (wu >= sc.uStart && wu <= sc.uEnd) {
        const t = (wu - sc.uStart) / (sc.uEnd - sc.uStart);
        const bell = Math.sin(t * Math.PI);
        const centerLat = sc.side * (sc.baseOffset + sc.extraOffset * bell);
        const halfW = sc.width * 0.5;
        if (Math.abs(lateral - centerLat) <= halfW) {
          return {
            inShortcut: true,
            shortcut: sc,
            centerLat,
            halfW,
            surface: sc.surface || 'offroad',
            heightOffset: (sc.heightOffset || 0) * bell,
          };
        }
      }
    }
    return { inShortcut: false, shortcut: null, surface: null, heightOffset: 0 };
  }

  // Fast projection of a 3D world point onto the closed track spline
  projectPoint(x, y, z, hintIdx = -1) {
    const N = this.samplesCount;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    const testIdx = (idx) => {
      const p = this.samples[idx].pos;
      const dx = x - p.x;
      const dy = (y - p.y) * 0.35; // Favor horizontal proximity so air jumps stay locked to road underneath
      const dz = z - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    };

    if (hintIdx >= 0 && hintIdx < N) {
      const searchWindow = 28;
      for (let off = -searchWindow; off <= searchWindow; off++) {
        testIdx((hintIdx + off + N) % N);
      }
      // Fallback to full scan if car somehow teleported or jumped very far
      if (bestDistSq > 1600) {
        for (let i = 0; i < N; i += 2) testIdx(i);
        const coarse = bestIdx;
        for (let off = -4; off <= 4; off++) testIdx((coarse + off + N) % N);
      }
    } else {
      for (let i = 0; i < N; i++) testIdx(i);
    }

    // Refine along the winning segment using dot product with tangent
    const sCurr = this.samples[bestIdx];
    const sNext = this.samples[(bestIdx + 1) % N];
    const sPrev = this.samples[(bestIdx - 1 + N) % N];

    const relX = x - sCurr.pos.x;
    const relY = y - sCurr.pos.y;
    const relZ = z - sCurr.pos.z;
    const along = relX * sCurr.tangent.x + relY * sCurr.tangent.y + relZ * sCurr.tangent.z;

    let segA = sCurr;
    let segB = sNext;
    let frac = 0;
    if (along >= 0) {
      const len = Math.max(0.001, sNext.pos.distanceTo(sCurr.pos));
      frac = THREE.MathUtils.clamp(along / len, 0, 1);
    } else {
      segA = sPrev;
      segB = sCurr;
      const len = Math.max(0.001, sCurr.pos.distanceTo(sPrev.pos));
      frac = THREE.MathUtils.clamp(1 + along / len, 0, 1);
    }

    const px = segA.pos.x + (segB.pos.x - segA.pos.x) * frac;
    const py = segA.pos.y + (segB.pos.y - segA.pos.y) * frac;
    const pz = segA.pos.z + (segB.pos.z - segA.pos.z) * frac;

    const rx = segA.right.x + (segB.right.x - segA.right.x) * frac;
    const ry = segA.right.y + (segB.right.y - segA.right.y) * frac;
    const rz = segA.right.z + (segB.right.z - segA.right.z) * frac;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    const rightX = rx / rLen;
    const rightY = ry / rLen;
    const rightZ = rz / rLen;

    const tx = segA.tangent.x + (segB.tangent.x - segA.tangent.x) * frac;
    const ty = segA.tangent.y + (segB.tangent.y - segA.tangent.y) * frac;
    const tz = segA.tangent.z + (segB.tangent.z - segA.tangent.z) * frac;
    const tLen = Math.hypot(tx, ty, tz) || 1;

    const nx = segA.normal.x + (segB.normal.x - segA.normal.x) * frac;
    const ny = segA.normal.y + (segB.normal.y - segA.normal.y) * frac;
    const nz = segA.normal.z + (segB.normal.z - segA.normal.z) * frac;
    const nLen = Math.hypot(nx, ny, nz) || 1;

    const dx = x - px;
    const dy = y - py;
    const dz = z - pz;
    const lateral = dx * rightX + dy * rightY + dz * rightZ;

    const segS = segA.idx === N - 1 ? this.totalLength - segA.s : segB.s - segA.s;
    const s = this.wrapS(segA.s + segS * frac);
    const u = s / this.totalLength;
    const width = segA.width + (segB.width - segA.width) * frac;

    // Combine base road elevation, bank tilt, ramp height, and shortcut deck height
    const rampInfo = this.getRampInfo(u, lateral);
    const shortcutInfo = this.getShortcutInfo(u, lateral);
    const surfaceY = py + lateral * rightY + rampInfo.height + shortcutInfo.heightOffset;

    return {
      idx: segA.idx,
      s,
      u,
      lateral,
      width,
      halfWidth: width * 0.5,
      surfaceY,
      roadCenter: { x: px, y: py, z: pz },
      tangent: { x: tx / tLen, y: ty / tLen, z: tz / tLen },
      right: { x: rightX, y: rightY, z: rightZ },
      normal: { x: nx / nLen, y: ny / nLen, z: nz / nLen },
      surface: shortcutInfo.inShortcut ? shortcutInfo.surface : segA.surface,
      curvature: segA.curvature + (segB.curvature - segA.curvature) * frac,
      rampInfo,
      shortcutInfo,
    };
  }
}

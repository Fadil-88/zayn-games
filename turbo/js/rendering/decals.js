// Pooled dynamic decal system using InstancedMesh for tire skid marks, drift rubber stains, and collision scorch marks.

import * as THREE from '../../vendor/three-kit.js';

function createDecalTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 18, 22, 0.85)');
  grad.addColorStop(0.65, 'rgba(18, 18, 22, 0.45)');
  grad.addColorStop(1, 'rgba(18, 18, 22, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DecalSystem {
  constructor(scene, maxDecals = 260) {
    this.max = maxDecals;
    this.activeLimit = maxDecals;
    this.cursor = 0;

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      map: createDecalTex(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      opacity: 0.72,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, maxDecals);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this.clear();
  }

  setBudget(budget) {
    this.activeLimit = Math.min(this.max, Math.max(40, budget));
  }

  clear() {
    this._dummy.position.set(0, -999, 0);
    this._dummy.scale.setScalar(0.001);
    this._dummy.updateMatrix();
    for (let i = 0; i < this.max; i++) {
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, this._color.set('#141418'));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.cursor = 0;
  }

  stampSkid(x, y, z, heading, width = 0.42, length = 1.6, tint = '#101014') {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.activeLimit;

    this._dummy.position.set(x, y + 0.035, z);
    this._dummy.rotation.set(0, heading, 0);
    this._dummy.scale.set(width, 1, length);
    this._dummy.updateMatrix();

    this.mesh.setMatrixAt(idx, this._dummy.matrix);
    this.mesh.setColorAt(idx, this._color.set(tint));
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  stampScorch(x, y, z, radius = 1.9) {
    this.stampSkid(x, y + 0.01, z, Math.random() * Math.PI, radius, radius, '#080506');
  }
}

// Modular 3D level builder & streamer for all 5 distinct worlds:
// 1. Neon City, 2. Red Rock Canyons, 3. Deep Space, 4. Tropical Beach, 5. Alpine Mountain Pass.
// Uses GPU Instancing (InstancedMesh), procedural shaders, Gerstner ocean water, wind/SSS foliage,
// planar reflections, volumetric light shafts, and per-level PMREM GI probes.

import * as THREE from '../../vendor/three-kit.js';
import { TrackSpline } from '../physics/spline.js';
import { TRACK_LAYOUTS } from './trackData.js';
import { createRoadMaterial, createTerrainMaterial } from '../rendering/shaders/roadShader.js';
import { createOceanWaterMaterial } from '../rendering/shaders/waterShader.js';
import { createFoliageMaterial } from '../rendering/shaders/foliageShader.js';
import { createSkyMaterial } from '../rendering/shaders/skyShader.js';
import { createHoloBarrierMaterial, createLightShaftMaterial } from '../rendering/shaders/effectsShader.js';

const PI = Math.PI;
const UP = new THREE.Vector3(0, 1, 0);

// Deterministic PRNG so every track looks hand-crafted & repeatable
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createWindowTexture(accent, secondary) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#070a16';
  g.fillRect(0, 0, 256, 512);
  const rand = mulberry32(777);
  for (let y = 10; y < 500; y += 18) {
    const litRow = rand() > 0.25;
    for (let x = 10; x < 246; x += 22) {
      if (litRow && rand() > 0.35) {
        const pick = rand();
        g.fillStyle = pick > 0.72 ? accent : pick > 0.48 ? secondary : '#d8ebff';
        g.fillRect(x, y, 13, 10);
      } else {
        g.fillStyle = '#10172c';
        g.fillRect(x, y, 13, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(title, accent) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#090c1c';
  g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = accent;
  g.lineWidth = 10;
  g.strokeRect(8, 8, 1008, 176);
  g.font = '900 78px "Racing Sans One","Arial Black",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = accent;
  g.shadowBlur = 24;
  g.fillStyle = '#ffffff';
  g.fillText(title.toUpperCase(), 512, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LevelBuilder {
  constructor(renderer, scene, clockUniform, lightUniforms) {
    this.renderer = renderer;
    this.scene = scene;
    this.clockUniform = clockUniform;
    this.lightUniforms = lightUniforms;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.animatedProps = [];
    this.reflectors = [];
    this.sunLight = null;
    this.hemiLight = null;
    this.envTex = null;
    this.roadMat = null;
  }

  clear() {
    this.animatedProps.length = 0;
    this.reflectors.length = 0;
    while (this.root.children.length > 0) {
      const child = this.root.children.pop();
      child.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
        if (o.getRenderTarget) o.dispose();
      });
    }
    if (this.envTex) {
      this.envTex.dispose();
      this.envTex = null;
    }
  }

  build(trackSpec, qualityPreset) {
    this.clear();
    const layout = TRACK_LAYOUTS[trackSpec.id] || TRACK_LAYOUTS.neon_city;
    const spline = new TrackSpline(layout);
    const rand = mulberry32(trackSpec.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17));

    // Sun direction tailored per world
    const sunDir = {
      neon_city: new THREE.Vector3(-0.35, 0.72, -0.58),
      red_rock: new THREE.Vector3(0.75, 0.44, -0.48),
      deep_space: new THREE.Vector3(-0.4, 0.65, 0.62),
      tropical_beach: new THREE.Vector3(0.55, 0.72, -0.42),
      alpine_pass: new THREE.Vector3(0.45, 0.62, 0.64),
    }[trackSpec.id] || new THREE.Vector3(0.5, 0.7, 0.5);
    sunDir.normalize();

    // Fog & Sky Dome
    this.scene.background = new THREE.Color(trackSpec.fogColor);
    this.scene.fog = new THREE.FogExp2(trackSpec.fogColor, trackSpec.fogDensity);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(950, 32, 20),
      createSkyMaterial(trackSpec, this.clockUniform, sunDir)
    );
    sky.renderOrder = -10;
    this.root.add(sky);

    // Lighting (Hemisphere GI bounce + Directional Sun/Moon with soft PCF shadow frustum)
    this.hemiLight = new THREE.HemisphereLight(trackSpec.hemiSky, trackSpec.hemiGround, trackSpec.hemiIntensity);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(trackSpec.sunColor, trackSpec.sunIntensity);
    this.sunLight.position.copy(sunDir).multiplyScalar(140);
    this.sunLight.castShadow = qualityPreset.shadows;
    this.sunLight.shadow.mapSize.set(qualityPreset.shadowSize, qualityPreset.shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const sc = 85;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0006;
    this.root.add(this.sunLight);
    this.root.add(this.sunLight.target);

    // Build per-level PMREM Global Illumination Environment Map
    this._buildLevelEnvironment(trackSpec);

    // Core road geometry, shoulders, guardrails, shortcuts, ramps, boost pads & start gantry
    this._buildRoadRibbon(spline, trackSpec, sunDir);
    this._buildShortcuts(spline, trackSpec);
    this._buildGuardrails(spline, trackSpec);
    this._buildRamps(spline, trackSpec);
    this._buildBoostPads(spline, trackSpec);
    this._buildStartGantry(spline, trackSpec);
    this._buildTunnelsAndBridges(spline, trackSpec);

    // Level-specific hero scenery, instanced foliage, water, and volumetric light shafts
    const foliageScale = qualityPreset.foliageScale;
    if (trackSpec.id === 'neon_city') {
      this._buildNeonCityWorld(spline, trackSpec, sunDir, rand, qualityPreset);
    } else if (trackSpec.id === 'red_rock') {
      this._buildRedRockWorld(spline, trackSpec, sunDir, rand, foliageScale);
    } else if (trackSpec.id === 'deep_space') {
      this._buildDeepSpaceWorld(spline, trackSpec, rand, foliageScale);
    } else if (trackSpec.id === 'tropical_beach') {
      this._buildTropicalBeachWorld(spline, trackSpec, sunDir, rand, foliageScale, qualityPreset);
    } else {
      this._buildAlpineWorld(spline, trackSpec, sunDir, rand, foliageScale);
    }

    return { spline, sunDir };
  }

  _buildLevelEnvironment(trackSpec) {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(trackSpec.skyTop);
    const box = (w, h, d, x, y, z, col, mult = 3) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(mult) })
      );
      m.position.set(x, y, z);
      envScene.add(m);
    };
    box(24, 1, 24, 0, 10, 0, trackSpec.hemiSky, 3.2);
    box(16, 4, 1, 0, 4, -12, trackSpec.accent, 4.5);
    box(16, 4, 1, 0, 4, 12, trackSpec.secondary, 4.0);
    box(1, 3, 18, -12, 3, 0, trackSpec.sunColor, 3.8);
    box(1, 3, 18, 12, 3, 0, trackSpec.skyHorizon, 2.8);
    box(26, 1, 26, 0, -4, 0, trackSpec.hemiGround, 1.4);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(envScene, 0.02).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();
  }

  _buildRoadRibbon(spline, trackSpec, sunDir) {
    const N = spline.samplesCount;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= N; i++) {
      const s = spline.samples[i % N];
      const hw = s.width * 0.5;
      const distM = i === N ? spline.totalLength : s.s;

      const left = s.pos.clone().addScaledVector(s.right, -hw);
      const right = s.pos.clone().addScaledVector(s.right, hw);

      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      normals.push(s.normal.x, s.normal.y, s.normal.z, s.normal.x, s.normal.y, s.normal.z);
      uvs.push(0, distM, 1, distM);

      if (i < N) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    this.roadMat = createRoadMaterial(trackSpec.id, this.clockUniform, sunDir, this.lightUniforms);
    this.roadMat.side = THREE.DoubleSide;
    this.roadMat.uniforms.uFogColor.value.set(trackSpec.fogColor);
    this.roadMat.uniforms.uFogDensity.value = trackSpec.fogDensity;

    const roadMesh = new THREE.Mesh(geo, this.roadMat);
    roadMesh.receiveShadow = true;
    this.root.add(roadMesh);

    // Roadbed underside skirt so elevated tracks & mag-lev highways look thick & engineered
    const skirtPos = [];
    const skirtIdx = [];
    const depth = trackSpec.id === 'deep_space' ? 2.4 : 4.2;
    for (let i = 0; i <= N; i++) {
      const s = spline.samples[i % N];
      const hw = s.width * 0.52;
      const pL = s.pos.clone().addScaledVector(s.right, -hw);
      const pR = s.pos.clone().addScaledVector(s.right, hw);
      const bL = pL.clone().addScaledVector(UP, -depth);
      const bR = pR.clone().addScaledVector(UP, -depth);
      skirtPos.push(
        pL.x, pL.y, pL.z, bL.x, bL.y, bL.z,
        pR.x, pR.y, pR.z, bR.x, bR.y, bR.z
      );
      if (i < N) {
        const k = i * 4;
        skirtIdx.push(k, k + 1, k + 4, k + 4, k + 1, k + 5);
        skirtIdx.push(k + 2, k + 6, k + 3, k + 3, k + 6, k + 7);
      }
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
    skirtGeo.setIndex(skirtIdx);
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.MeshStandardMaterial({
      color: trackSpec.id === 'deep_space' ? '#131936' : trackSpec.id === 'red_rock' ? '#6e341c' : '#1b202e',
      metalness: 0.45,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    this.root.add(new THREE.Mesh(skirtGeo, skirtMat));
  }

  _buildShortcuts(spline, trackSpec) {
    for (const sc of spline.shortcuts) {
      const steps = 36;
      const pos = [];
      const idx = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const u = sc.uStart + (sc.uEnd - sc.uStart) * t;
        const bell = Math.sin(t * PI);
        const centerLat = sc.side * (sc.baseOffset + sc.extraOffset * bell);
        const halfW = sc.width * 0.5;
        const hOff = (sc.heightOffset || 0) * bell + 0.04;
        const frame = spline.getSampleAtS(u * spline.totalLength);

        const pL = frame.pos.clone().addScaledVector(frame.right, centerLat - halfW).addScaledVector(frame.normal, hOff);
        const pR = frame.pos.clone().addScaledVector(frame.right, centerLat + halfW).addScaledVector(frame.normal, hOff);
        pos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
        if (i < steps) {
          const a = i * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const surfCol = {
        wood: '#9e6b3b',
        dirt: '#9c4e2a',
        snow: '#dcebf7',
        tarmac: '#18243d',
      }[sc.surface] || '#6b5c4d';
      const mat = new THREE.MeshStandardMaterial({
        color: surfCol,
        roughness: sc.surface === 'wood' ? 0.72 : 0.85,
        metalness: sc.surface === 'tarmac' ? 0.4 : 0.08,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      this.root.add(mesh);

      // Glowing shortcut marker gate at entrance
      const entry = spline.getWorldPoint(sc.uStart * spline.totalLength, sc.side * sc.baseOffset, 0.2);
      const gate = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.16, 8, 28, PI),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(trackSpec.secondary).multiplyScalar(2.0) })
      );
      gate.position.copy(entry.point);
      gate.rotation.y = Math.atan2(-entry.frame.tangent.x, -entry.frame.tangent.z);
      this.root.add(gate);
    }
  }

  _buildGuardrails(spline, trackSpec) {
    const isSpace = trackSpec.id === 'deep_space';
    const isNeon = trackSpec.id === 'neon_city';
    const N = spline.samplesCount;
    const step = 2;

    const railMat = isSpace
      ? createHoloBarrierMaterial(this.clockUniform, trackSpec.secondary)
      : isNeon
        ? createHoloBarrierMaterial(this.clockUniform, trackSpec.accent)
        : new THREE.MeshStandardMaterial({
            color: trackSpec.id === 'alpine_pass' ? '#d8e4f0' : trackSpec.id === 'tropical_beach' ? '#b88652' : '#73452c',
            metalness: 0.45,
            roughness: 0.48,
            side: THREE.DoubleSide,
          });

    for (const side of [-1, 1]) {
      const pos = [];
      const uvs = [];
      const idx = [];
      let vIdx = 0;

      for (let i = 0; i < N; i += step) {
        const s0 = spline.samples[i];
        const s1 = spline.samples[(i + step) % N];

        // Leave clean openings for shortcut corridors on that side!
        let skip = false;
        for (const sc of spline.shortcuts) {
          if (sc.side === side && s0.u >= sc.uStart - 0.01 && s0.u <= sc.uEnd + 0.01) {
            skip = true;
            break;
          }
        }
        if (skip) continue;

        const h = isSpace ? 2.4 : isNeon ? 1.85 : 1.15;
        const off0 = side * (s0.width * 0.5 + 0.15);
        const off1 = side * (s1.width * 0.5 + 0.15);

        const a = s0.pos.clone().addScaledVector(s0.right, off0);
        const b = a.clone().addScaledVector(s0.normal, h);
        const c = s1.pos.clone().addScaledVector(s1.right, off1);
        const d = c.clone().addScaledVector(s1.normal, h);

        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
        uvs.push(s0.u, 0, s0.u, 1, s1.u, 0, s1.u, 1);
        idx.push(vIdx, vIdx + 2, vIdx + 1, vIdx + 1, vIdx + 2, vIdx + 3);
        vIdx += 4;
      }

      if (pos.length > 0) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        this.root.add(new THREE.Mesh(g, railMat));
      }
    }
  }

  _buildRamps(spline, trackSpec) {
    const rampBodyMat = new THREE.MeshStandardMaterial({
      color: trackSpec.id === 'deep_space' ? '#1a123a' : '#262b38',
      metalness: 0.65,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const stripMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(trackSpec.secondary).multiplyScalar(2.4),
    });

    for (const r of spline.ramps) {
      const segs = 12;
      const pos = [];
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const p = i / segs;
        const u = r.uStart + (r.uEnd - r.uStart) * p;
        const h = r.height * (p * p * 0.65 + p * 0.35) + 0.06;
        const f = spline.getSampleAtS(u * spline.totalLength);
        const pL = f.pos.clone().addScaledVector(f.right, r.latMin).addScaledVector(f.normal, h);
        const pR = f.pos.clone().addScaledVector(f.right, r.latMax).addScaledVector(f.normal, h);
        pos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
        if (i < segs) {
          const a = i * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.root.add(new THREE.Mesh(g, rampBodyMat));

      // Glowing launch lip bar + Zero-G Holo Rings in Deep Space
      const lipF = spline.getSampleAtS(r.uEnd * spline.totalLength);
      const midLat = (r.latMin + r.latMax) * 0.5;
      const lipW = r.latMax - r.latMin;
      const lipPos = lipF.pos.clone().addScaledVector(lipF.right, midLat).addScaledVector(lipF.normal, r.height + 0.14);
      const lipBar = new THREE.Mesh(new THREE.BoxGeometry(lipW, 0.24, 0.65), stripMat);
      lipBar.position.copy(lipPos);
      lipBar.rotation.y = Math.atan2(-lipF.tangent.x, -lipF.tangent.z);
      this.root.add(lipBar);

      if (r.zeroG) {
        const ringPos = lipF.pos.clone().addScaledVector(lipF.tangent, 16).addScaledVector(lipF.normal, r.height + 4.5);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(6.8, 0.26, 10, 40),
          new THREE.MeshBasicMaterial({ color: new THREE.Color('#26f7ff').multiplyScalar(2.6) })
        );
        ring.position.copy(ringPos);
        ring.rotation.y = Math.atan2(-lipF.tangent.x, -lipF.tangent.z);
        this.root.add(ring);
        this.animatedProps.push({ obj: ring, type: 'spinZ', speed: 1.4 });
      }
    }
  }

  _buildBoostPads(spline, trackSpec) {
    const padGeo = new THREE.PlaneGeometry(4.4, 7.6);
    padGeo.rotateX(-PI / 2);

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0)';
    g.fillRect(0, 0, 128, 256);
    g.strokeStyle = trackSpec.accent;
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const y = 55 + i * 74;
      g.beginPath();
      g.moveTo(22, y + 36);
      g.lineTo(64, y);
      g.lineTo(106, y + 36);
      g.stroke();
    }
    const padTex = new THREE.CanvasTexture(c);
    padTex.colorSpace = THREE.SRGBColorSpace;
    const padMat = new THREE.MeshBasicMaterial({
      map: padTex,
      color: new THREE.Color(trackSpec.accent).lerp(new THREE.Color('#ffffff'), 0.4).multiplyScalar(2.3),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    for (const bp of spline.boostPads) {
      const { point, frame } = spline.getWorldPoint(bp.u * spline.totalLength, bp.lateral, 0.09);
      const m = new THREE.Mesh(padGeo, padMat);
      m.position.copy(point);
      m.rotation.y = Math.atan2(-frame.tangent.x, -frame.tangent.z);
      this.root.add(m);
      this.animatedProps.push({ obj: m, type: 'pulse', baseY: point.y, phase: bp.u * 14 });
    }
  }

  _buildStartGantry(spline, trackSpec) {
    const f = spline.getSampleAtS(0);
    const yaw = Math.atan2(-f.tangent.x, -f.tangent.z);
    const g = new THREE.Group();
    g.position.copy(f.pos);
    g.rotation.y = yaw;

    const hw = f.width * 0.5 + 1.4;
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#1b2236', metalness: 0.78, roughness: 0.28 });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(trackSpec.accent).multiplyScalar(2.2) });

    for (const s of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11.5, 1.8), pillarMat);
      pil.position.set(s * hw, 5.75, 0);
      pil.castShadow = true;
      g.add(pil);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 10.6, 2.0), glowMat);
      strip.position.set(s * (hw - 0.72), 5.6, 0);
      g.add(strip);
    }

    const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 2, 2.8, 1.9), pillarMat);
    beam.position.set(0, 10.4, 0);
    g.add(beam);

    const bannerTex = createBannerTexture(trackSpec.name, trackSpec.accent);
    const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(hw * 1.9, 2.5), bannerMat);
    board.position.set(0, 10.4, 1.02);
    g.add(board);
    const boardBack = board.clone();
    boardBack.position.z = -1.02;
    boardBack.rotation.y = PI;
    g.add(boardBack);

    this.root.add(g);
  }

  _buildTunnelsAndBridges(spline, trackSpec) {
    // Illuminated Tunnels (Neon City & Alpine Pass)
    for (const tun of spline.tunnels) {
      const segs = 22;
      const shellMat = new THREE.MeshStandardMaterial({
        color: trackSpec.id === 'alpine_pass' ? '#2c394d' : '#0f1428',
        metalness: 0.4,
        roughness: 0.65,
        side: THREE.DoubleSide,
      });
      const ribGlow = new THREE.MeshBasicMaterial({
        color: new THREE.Color(trackSpec.accent).multiplyScalar(2.4),
      });

      for (let i = 0; i <= segs; i++) {
        const u = tun.uStart + (tun.uEnd - tun.uStart) * (i / segs);
        const f = spline.getSampleAtS(u * spline.totalLength);
        const r = f.width * 0.56;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(r, 0.85, 8, 20, PI), shellMat);
        arch.position.copy(f.pos);
        arch.rotation.y = Math.atan2(-f.tangent.x, -f.tangent.z);
        this.root.add(arch);

        if (i % 2 === 0) {
          const neonRib = new THREE.Mesh(new THREE.TorusGeometry(r - 0.55, 0.15, 6, 20, PI), ribGlow);
          neonRib.position.copy(f.pos);
          neonRib.rotation.y = arch.rotation.y;
          this.root.add(neonRib);
        }
      }
    }

    // Cliffside / Suspension Bridges (Red Rock, Neon City, Tropical Beach, Alpine)
    for (const br of spline.bridges) {
      const count = 10;
      const steelMat = new THREE.MeshStandardMaterial({
        color: trackSpec.id === 'red_rock' ? '#a64d2b' : trackSpec.id === 'tropical_beach' ? '#d4b483' : '#2a3652',
        metalness: 0.65,
        roughness: 0.4,
      });
      for (let i = 0; i <= count; i++) {
        const u = br.uStart + (br.uEnd - br.uStart) * (i / count);
        const f = spline.getSampleAtS(u * spline.totalLength);
        const hw = f.width * 0.55;
        for (const s of [-1, 1]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 28, 8), steelMat);
          const bp = f.pos.clone().addScaledVector(f.right, s * hw);
          col.position.set(bp.x, bp.y - 14, bp.z);
          this.root.add(col);
        }
        if (i % 3 === 0) {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(hw, 0.35, 6, 18, PI), steelMat);
          arch.position.copy(f.pos);
          arch.rotation.y = Math.atan2(-f.tangent.x, -f.tangent.z);
          this.root.add(arch);
        }
      }
    }
  }

  // ---- WORLD 1: NEON CITY ----
  _buildNeonCityWorld(spline, trackSpec, sunDir, rand, qualityPreset) {
    // Urban ground plane with glowing grid
    const groundGeo = new THREE.PlaneGeometry(1400, 1400);
    groundGeo.rotateX(-PI / 2);
    const ground = new THREE.Mesh(groundGeo, createTerrainMaterial('neon_city', sunDir, trackSpec.fogColor, trackSpec.fogDensity));
    ground.position.y = -3.6;
    this.root.add(ground);

    // Optional wet-asphalt planar reflection strip near start/straightaway on High/Medium
    if (qualityPreset.reflections) {
      const refl = new THREE.Reflector(new THREE.PlaneGeometry(22, 130), {
        textureWidth: Math.floor(512 * qualityPreset.reflectScale),
        textureHeight: Math.floor(512 * qualityPreset.reflectScale),
        color: 0x263858,
        clipBias: 0.004,
      });
      refl.rotation.x = -PI / 2;
      refl.position.set(0, 0.03, -60);
      refl.material.transparent = true;
      refl.material.opacity = 0.28;
      this.root.add(refl);
      this.reflectors.push(refl);
    }

    // GPU-Instanced Skyscrapers with procedural illuminated window textures
    const winTex = createWindowTexture(trackSpec.accent, trackSpec.secondary);
    winTex.repeat.set(2, 5);
    const bldgMat = new THREE.MeshStandardMaterial({
      color: '#1b2442',
      map: winTex,
      emissive: '#ffffff',
      emissiveMap: winTex,
      emissiveIntensity: 0.88,
      metalness: 0.6,
      roughness: 0.35,
    });
    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    const count = Math.floor(170 * (0.55 + 0.45 * qualityPreset.foliageScale));
    const towers = new THREE.InstancedMesh(bldgGeo, bldgMat, count);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 8) {
      const sIdx = Math.floor(rand() * spline.samplesCount);
      const sample = spline.samples[sIdx];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = sample.width * 0.5 + 16 + rand() * 88;
      const p = sample.pos.clone().addScaledVector(sample.right, side * dist);
      // Make sure building does not overlap any other segment of the road
      const check = spline.projectPoint(p.x, p.y, p.z, -1);
      if (Math.abs(check.lateral) < check.halfWidth + 14) continue;

      const w = 12 + rand() * 20;
      const d = 12 + rand() * 20;
      const h = 38 + rand() * 115;
      dummy.position.set(p.x, h * 0.5 - 4, p.z);
      dummy.rotation.set(0, rand() * PI, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      towers.setMatrixAt(placed++, dummy.matrix);
    }
    towers.count = placed;
    towers.instanceMatrix.needsUpdate = true;
    this.root.add(towers);

    // Glowing Neon Highway Arches & Trackside Lamp Posts
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#00e5ff').multiplyScalar(2.4) });
    const magMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3bd4').multiplyScalar(2.4) });
    for (let i = 0; i < spline.samplesCount; i += 28) {
      const s = spline.samples[i];
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(s.width * 0.56, 0.22, 6, 20, PI),
        i % 56 === 0 ? lampMat : magMat
      );
      arch.position.copy(s.pos);
      arch.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      this.root.add(arch);
    }

    // Sweeping Volumetric City Searchlight Shafts
    for (let i = 0; i < 6; i++) {
      const s = spline.samples[Math.floor((i / 6) * spline.samplesCount)];
      const p = s.pos.clone().addScaledVector(s.right, (i % 2 === 0 ? 1 : -1) * 32);
      const cone = new THREE.ConeGeometry(11, 110, 18, 1, true);
      cone.translate(0, 55, 0);
      const beam = new THREE.Mesh(cone, createLightShaftMaterial(i % 2 === 0 ? '#00e5ff' : '#ff3bd4', 0.16));
      beam.position.set(p.x, -2, p.z);
      this.root.add(beam);
      this.animatedProps.push({ obj: beam, type: 'sway', phase: i * 1.3 });
    }
  }

  // ---- WORLD 2: RED ROCK CANYONS ----
  _buildRedRockWorld(spline, trackSpec, sunDir, rand, foliageScale) {
    // Undulating terracotta desert basin depressed safely beneath the elevated canyon road
    const geo = new THREE.PlaneGeometry(1400, 1400, 56, 56);
    geo.rotateX(-PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const hill = Math.sin(x * 0.012) * Math.cos(z * 0.012) * 5.5 - 7.5;
      pos.setY(i, hill);
    }
    geo.computeVertexNormals();
    const terrainMat = createTerrainMaterial('red_rock', sunDir, trackSpec.fogColor, trackSpec.fogDensity);
    const terrain = new THREE.Mesh(geo, terrainMat);
    this.root.add(terrain);

    // Towering Stratified Mesas & Buttes (GPU Instanced)
    const mesaGeo = new THREE.CylinderGeometry(0.68, 1.0, 1.0, 9);
    const mesaCount = Math.floor(85 * (0.55 + 0.45 * foliageScale));
    const mesas = new THREE.InstancedMesh(mesaGeo, terrainMat, mesaCount);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let guard = 0;
    while (placed < mesaCount && guard++ < mesaCount * 8) {
      const s = spline.samples[Math.floor(rand() * spline.samplesCount)];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = s.width * 0.5 + 32 + rand() * 140;
      const p = s.pos.clone().addScaledVector(s.right, side * dist);
      const check = spline.projectPoint(p.x, p.y, p.z, -1);
      if (Math.abs(check.lateral) < check.halfWidth + 32) continue;

      const rad = 14 + rand() * 32;
      const h = 30 + rand() * 74;
      dummy.position.set(p.x, h * 0.42 - 6, p.z);
      dummy.rotation.set(0, rand() * PI * 2, 0);
      dummy.scale.set(rad, h, rad * (0.75 + rand() * 0.5));
      dummy.updateMatrix();
      mesas.setMatrixAt(placed++, dummy.matrix);
    }
    mesas.count = placed;
    mesas.instanceMatrix.needsUpdate = true;
    this.root.add(mesas);

    // Iconic Natural Sandstone Canyon Arches spanning OVER the road!
    for (const u of [0.18, 0.55, 0.88]) {
      const f = spline.getSampleAtS(u * spline.totalLength);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(f.width * 0.85, 3.6, 8, 22, PI), terrainMat);
      arch.position.copy(f.pos).addScaledVector(UP, -1.5);
      arch.rotation.y = Math.atan2(-f.tangent.x, -f.tangent.z);
      arch.scale.set(1.15, 1.05, 1.4);
      this.root.add(arch);
    }

    // Wind-animated GPU-Instanced Scrub Grass & Saguaro Cacti with Subsurface Scattering (SSS)
    const scrubGeo = new THREE.ConeGeometry(0.9, 1.8, 5);
    scrubGeo.translate(0, 0.9, 0);
    const scrubMat = createFoliageMaterial({
      color: '#7c8c38',
      sssColor: '#ffd45e',
      sunDir,
      clockUniform: this.clockUniform,
      windStrength: 0.34,
      windSpeed: 2.8,
    });
    const scrubCount = Math.floor(340 * foliageScale);
    const scrub = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);
    let sp = 0;
    for (let i = 0; i < scrubCount * 2 && sp < scrubCount; i++) {
      const s = spline.samples[Math.floor(rand() * spline.samplesCount)];
      const side = rand() < 0.5 ? -1 : 1;
      const p = s.pos.clone().addScaledVector(s.right, side * (s.width * 0.5 + 3 + rand() * 34));
      const check = spline.projectPoint(p.x, p.y, p.z, s.idx);
      if (Math.abs(check.lateral) < check.halfWidth + 2.5) continue;
      dummy.position.set(p.x, s.pos.y - 0.5, p.z);
      dummy.rotation.set(0, rand() * PI * 2, 0);
      const sc = 0.65 + rand() * 1.1;
      dummy.scale.set(sc, sc * (0.7 + rand() * 0.8), sc);
      dummy.updateMatrix();
      scrub.setMatrixAt(sp++, dummy.matrix);
    }
    scrub.count = sp;
    scrub.instanceMatrix.needsUpdate = true;
    this.root.add(scrub);

    // Warm Sunlit Volumetric Canyon Light Shafts
    for (const u of [0.15, 0.45, 0.78]) {
      const f = spline.getSampleAtS(u * spline.totalLength);
      const cone = new THREE.ConeGeometry(16, 120, 18, 1, true);
      cone.translate(0, -60, 0);
      const shaft = new THREE.Mesh(cone, createLightShaftMaterial('#ffc96e', 0.14));
      shaft.position.set(f.pos.x + 25, f.pos.y + 85, f.pos.z - 20);
      shaft.rotation.z = 0.42;
      this.root.add(shaft);
    }
  }

  // ---- WORLD 3: DEEP SPACE ----
  _buildDeepSpaceWorld(spline, trackSpec, rand, foliageScale) {
    // Distant Ringed Gas Giant Planet
    const planetGroup = new THREE.Group();
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(78, 36, 26),
      new THREE.MeshStandardMaterial({ color: '#5c3bc4', roughness: 0.55, metalness: 0.2, emissive: '#28115c', emissiveIntensity: 0.45 })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(102, 165, 64),
      new THREE.MeshBasicMaterial({ color: '#5ae4ff', side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
    );
    ring.rotation.x = 1.35;
    planetGroup.add(planet, ring);
    planetGroup.position.set(140, 145, -480);
    planetGroup.rotation.z = 0.35;
    this.root.add(planetGroup);
    this.animatedProps.push({ obj: planetGroup, type: 'spinY', speed: 0.04 });

    // GPU-Instanced Asteroid Belt surrounding the Mag-Lev Circuit
    const astGeo = new THREE.DodecahedronGeometry(1, 1);
    const astMat = new THREE.MeshStandardMaterial({
      color: '#433c59',
      roughness: 0.88,
      metalness: 0.28,
      emissive: '#140c29',
      emissiveIntensity: 0.35,
    });
    const astCount = Math.floor(240 * (0.5 + 0.5 * foliageScale));
    const asteroids = new THREE.InstancedMesh(astGeo, astMat, astCount);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let guard = 0;
    while (placed < astCount && guard++ < astCount * 8) {
      const s = spline.samples[Math.floor(rand() * spline.samplesCount)];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = s.width * 0.5 + 16 + rand() * 145;
      const p = s.pos.clone().addScaledVector(s.right, side * dist);
      p.y += (rand() - 0.5) * 95;
      const check = spline.projectPoint(p.x, p.y, p.z, -1);
      if (Math.abs(check.lateral) < check.halfWidth + 13 && Math.abs(p.y - check.surfaceY) < 12) continue;

      const sc = 2.8 + rand() * 14;
      dummy.position.copy(p);
      dummy.rotation.set(rand() * PI, rand() * PI, rand() * PI);
      dummy.scale.set(sc, sc * (0.65 + rand() * 0.6), sc * (0.7 + rand() * 0.5));
      dummy.updateMatrix();
      asteroids.setMatrixAt(placed++, dummy.matrix);
    }
    asteroids.count = placed;
    asteroids.instanceMatrix.needsUpdate = true;
    this.root.add(asteroids);

    // Floating Mag-Lev Energy Pylons along the circuit
    const pylonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#a86bff').multiplyScalar(2.3) });
    for (let i = 0; i < spline.samplesCount; i += 32) {
      const s = spline.samples[i];
      for (const side of [-1, 1]) {
        const p = s.pos.clone().addScaledVector(s.right, side * (s.width * 0.5 + 4.5));
        const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), pylonMat);
        pylon.scale.set(0.65, 3.2, 0.65);
        pylon.position.set(p.x, p.y + 3.5, p.z);
        this.root.add(pylon);
        this.animatedProps.push({ obj: pylon, type: 'bob', baseY: p.y + 3.5, phase: i * 0.3 });
      }
    }
  }

  // ---- WORLD 4: TROPICAL BEACH ----
  _buildTropicalBeachWorld(spline, trackSpec, sunDir, rand, foliageScale, qualityPreset) {
    // Central Tropical Island Sandy Terrain
    const islandGeo = new THREE.ConeGeometry(165, 22, 48, 8);
    islandGeo.translate(0, 6.2, 0);
    const pos = islandGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const y = pos.getY(i);
      // Flatten plateau gently near track height and slope down cleanly into ocean
      const wave = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 2.2;
      pos.setY(i, Math.min(18, y) + wave - (r > 135 ? (r - 135) * 0.14 : 0));
    }
    islandGeo.computeVertexNormals();
    const islandMat = createTerrainMaterial('tropical_beach', sunDir, trackSpec.fogColor, trackSpec.fogDensity);
    const island = new THREE.Mesh(islandGeo, islandMat);
    this.root.add(island);

    // Gerstner-Wave Animated Ocean with Caustics & Shoreline Foam!
    const waterSegs = qualityPreset.foliageScale > 0.7 ? 120 : 64;
    const waterGeo = new THREE.PlaneGeometry(1500, 1500, waterSegs, waterSegs);
    waterGeo.rotateX(-PI / 2);
    const waterMat = createOceanWaterMaterial(this.clockUniform, sunDir, trackSpec.fogColor, trackSpec.fogDensity);
    const ocean = new THREE.Mesh(waterGeo, waterMat);
    ocean.position.y = 0.25;
    this.root.add(ocean);

    // GPU-Instanced Palm Trees (curved trunks + wind-animated SSS palm frond crowns!)
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.45, 9.5, 7, 5);
    trunkGeo.translate(0, 4.75, 0);
    const tPos = trunkGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const y = tPos.getY(i);
      tPos.setX(i, tPos.getX(i) + Math.pow(y / 9.5, 2) * 1.9);
    }
    trunkGeo.computeVertexNormals();
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a5233', roughness: 0.9 });

    // Multi-frond palm crown merged into one crisp instanced mesh with Wind + SSS!
    const frondGeos = [];
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * PI * 2;
      const leaf = new THREE.ConeGeometry(0.85, 5.4, 4);
      leaf.scale(1, 1, 0.22);
      leaf.rotateZ(-1.18);
      leaf.translate(2.5, 0.3, 0);
      leaf.rotateY(a);
      frondGeos.push(leaf);
    }
    const crownGeo = THREE.mergeGeometries(frondGeos);
    const crownMat = createFoliageMaterial({
      color: '#2da844',
      sssColor: '#c9ff59',
      sunDir,
      clockUniform: this.clockUniform,
      windStrength: 0.42,
      windSpeed: 2.3,
    });

    const palmCount = Math.floor(155 * foliageScale);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, palmCount);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let guard = 0;
    while (placed < palmCount && guard++ < palmCount * 8) {
      const s = spline.samples[Math.floor(rand() * spline.samplesCount)];
      const side = rand() < 0.72 ? -1 : 1; // Mostly inland along coast, some on beach sand
      const dist = s.width * 0.5 + 4 + rand() * 48;
      const p = s.pos.clone().addScaledVector(s.right, side * dist);
      if (Math.hypot(p.x, p.z) > 175) continue;
      const check = spline.projectPoint(p.x, p.y, p.z, s.idx);
      if (Math.abs(check.lateral) < check.halfWidth + 3.5) continue;

      const sc = 0.75 + rand() * 0.65;
      const yaw = rand() * PI * 2;
      const baseY = Math.max(1.2, s.pos.y - 0.5);
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);

      // Crown sits at tip of curved trunk
      dummy.position.set(p.x + Math.cos(yaw) * 1.85 * sc, baseY + 9.2 * sc, p.z - Math.sin(yaw) * 1.85 * sc);
      dummy.updateMatrix();
      crowns.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunks.count = crowns.count = placed;
    trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
    this.root.add(trunks, crowns);

    // Colorful Beach Umbrellas & Tiki Lamps along the shoreline
    const umbColors = ['#ff5268', '#ffd23f', '#22d3ee', '#ff8c42'];
    for (let i = 0; i < 24; i++) {
      const s = spline.samples[Math.floor((i / 24) * spline.samplesCount)];
      const p = s.pos.clone().addScaledVector(s.right, s.width * 0.5 + 6.5);
      const uGroup = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), trunkMat);
      pole.position.y = 1.7;
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.6 })
      );
      top.position.y = 3.35;
      uGroup.add(pole, top);
      uGroup.position.set(p.x, Math.max(1.2, s.pos.y - 0.5), p.z);
      this.root.add(uGroup);
    }
  }

  // ---- WORLD 5: ALPINE MOUNTAIN PASS ----
  _buildAlpineWorld(spline, trackSpec, sunDir, rand, foliageScale) {
    // Snow-blanketed valley floor depressed safely beneath the mountain pass road
    const groundGeo = new THREE.PlaneGeometry(1500, 1500, 60, 60);
    groundGeo.rotateX(-PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = Math.hypot(x - 120, z - 10);
      const rim = Math.max(0, (d - 280) * 0.28);
      const ridge = Math.sin(x * 0.015) * Math.cos(z * 0.015) * 4.0;
      pos.setY(i, rim + ridge - 6.5);
    }
    groundGeo.computeVertexNormals();
    const alpineMat = createTerrainMaterial('alpine_pass', sunDir, trackSpec.fogColor, trackSpec.fogDensity);
    this.root.add(new THREE.Mesh(groundGeo, alpineMat));

    // Towering Snow-Capped Mountain Peaks ring
    const peakGeo = new THREE.ConeGeometry(1, 1, 7);
    const peakCount = 46;
    const peaks = new THREE.InstancedMesh(peakGeo, alpineMat, peakCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * PI * 2 + rand() * 0.14;
      const dist = 340 + rand() * 190;
      const h = 110 + rand() * 165;
      const r = 65 + rand() * 65;
      dummy.position.set(120 + Math.cos(a) * dist, h * 0.42 - 12, 15 + Math.sin(a) * dist);
      dummy.rotation.set(0, rand() * PI, 0);
      dummy.scale.set(r, h, r);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    peaks.instanceMatrix.needsUpdate = true;
    this.root.add(peaks);

    // GPU-Instanced Layered Pine Forest with Wind Sway & SSS!
    const pineTier1 = new THREE.ConeGeometry(2.6, 5.2, 7);
    pineTier1.translate(0, 4.0, 0);
    const pineTier2 = new THREE.ConeGeometry(2.0, 4.6, 7);
    pineTier2.translate(0, 6.8, 0);
    const pineTier3 = new THREE.ConeGeometry(1.3, 3.6, 7);
    pineTier3.translate(0, 9.2, 0);
    const pineGeo = THREE.mergeGeometries([pineTier1, pineTier2, pineTier3]);
    const pineMat = createFoliageMaterial({
      color: '#1f5e42',
      sssColor: '#88e8b8',
      sunDir,
      clockUniform: this.clockUniform,
      windStrength: 0.22,
      windSpeed: 1.8,
      doubleSided: false,
    });

    const treeCount = Math.floor(320 * foliageScale);
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, treeCount);
    let placed = 0;
    let guard = 0;
    while (placed < treeCount && guard++ < treeCount * 8) {
      const s = spline.samples[Math.floor(rand() * spline.samplesCount)];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = s.width * 0.5 + 4 + rand() * 75;
      const p = s.pos.clone().addScaledVector(s.right, side * dist);
      const check = spline.projectPoint(p.x, p.y, p.z, -1);
      if (Math.abs(check.lateral) < check.halfWidth + 4.5) continue;

      const sc = 0.7 + rand() * 1.15;
      dummy.position.set(p.x, s.pos.y - 2.2, p.z);
      dummy.rotation.set(0, rand() * PI * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      pines.setMatrixAt(placed++, dummy.matrix);
    }
    pines.count = placed;
    pines.instanceMatrix.needsUpdate = true;
    this.root.add(pines);

    // Warm Wooden Alpine Lodges with Glowing Windows overlooking the pass
    const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#eef5fc', roughness: 0.65 });
    const winGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbe55').multiplyScalar(2.4) });
    for (const u of [0.08, 0.34, 0.86]) {
      const f = spline.getSampleAtS(u * spline.totalLength);
      const p = f.pos.clone().addScaledVector(f.right, f.width * 0.5 + 14);
      const lodge = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(11, 6.5, 9), woodMat);
      walls.position.y = 3.25;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 4.5, 4), roofMat);
      roof.position.y = 8.6;
      roof.rotation.y = PI / 4;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.2), winGlow);
      win.position.set(0, 3.6, 4.56);
      lodge.add(walls, roof, win);
      lodge.position.set(p.x, f.pos.y - 0.5, p.z);
      lodge.lookAt(f.pos.x, f.pos.y, f.pos.z);
      this.root.add(lodge);
    }
  }

  update(dt, timeSec, playerVehicle) {
    // Keep directional shadow frustum centered around the player car for crisp PCF soft shadows
    if (this.sunLight && playerVehicle) {
      const dir = this.sunLight.position.clone().sub(this.sunLight.target.position).normalize();
      this.sunLight.target.position.set(playerVehicle.x, playerVehicle.y, playerVehicle.z);
      this.sunLight.position.copy(this.sunLight.target.position).addScaledVector(dir, 140);
    }

    for (let i = 0; i < this.animatedProps.length; i++) {
      const item = this.animatedProps[i];
      if (item.type === 'spinZ') item.obj.rotation.z += dt * item.speed;
      else if (item.type === 'spinY') item.obj.rotation.y += dt * item.speed;
      else if (item.type === 'bob') item.obj.position.y = item.baseY + Math.sin(timeSec * 2.2 + item.phase) * 0.7;
      else if (item.type === 'sway') item.obj.rotation.z = Math.sin(timeSec * 0.45 + item.phase) * 0.38;
      else if (item.type === 'pulse') item.obj.position.y = item.baseY + Math.sin(timeSec * 5 + item.phase) * 0.03;
    }
  }
}

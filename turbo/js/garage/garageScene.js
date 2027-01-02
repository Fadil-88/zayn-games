// Interactive 3D turntable garage showroom with studio softbox lighting,
// planar reflective floor, rotating pedestal, and live car showcase.

import * as THREE from '../../vendor/three-kit.js';
import { createCarRig } from './carModels.js';
import { createLightShaftMaterial } from '../rendering/shaders/effectsShader.js';

export class GarageScene {
  constructor(renderer, clockUniform) {
    this.renderer = renderer;
    this.clockUniform = clockUniform;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090d1a');
    this.scene.fog = new THREE.FogExp2('#090d1a', 0.022);

    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    this.carRig = null;
    this.reflector = null;
    this.accentLights = [];
    this.ringMat = null;
    this.beams = [];

    this._buildStudioEnvironment();
    this._buildShowroom();
  }

  _buildStudioEnvironment() {
    // High-contrast studio lightbox environment map for liquid clearcoat car reflections
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#0a1020');

    const panel = (w, h, d, x, y, z, col, intensity = 5) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(intensity) })
      );
      m.position.set(x, y, z);
      envScene.add(m);
    };

    // Overhead cinema softboxes
    panel(1.0, 0.15, 13, -3.6, 8, 0, '#ffffff', 4.2);
    panel(1.4, 0.15, 13, 0, 8.5, 0, '#eef7ff', 5.6);
    panel(1.0, 0.15, 13, 3.6, 8, 0, '#ffffff', 4.2);
    // Warm & cool side rim strips
    panel(0.2, 1.8, 16, -10, 2.4, 0, '#22e0ff', 4.2);
    panel(0.2, 1.8, 16, 10, 2.4, 0, '#ff6b3d', 3.8);
    panel(10, 1.8, 0.2, 0, 3.0, -10, '#c8d6ff', 2.4);
    panel(20, 0.1, 20, 0, -2, 0, '#101526', 0.6);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(envScene, 0.012).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();
  }

  _buildShowroom() {
    // Three-point studio lighting + bounce
    const hemi = new THREE.HemisphereLight('#a8c4ef', '#151a30', 0.62);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff5e8', 1.65);
    key.position.set(7, 13, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 32;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0008;
    this.scene.add(key);
    this.keyLight = key;

    const rimCyan = new THREE.PointLight('#00e5ff', 35, 22, 1.5);
    rimCyan.position.set(-6, 3.2, -5);
    this.scene.add(rimCyan);

    const rimWarm = new THREE.PointLight('#ff6b2c', 28, 22, 1.5);
    rimWarm.position.set(6, 2.6, 5);
    this.scene.add(rimWarm);
    this.accentLights.push(rimCyan, rimWarm);

    // Showroom studio dome ribs in background
    const archMat = new THREE.MeshStandardMaterial({
      color: '#161c30',
      metalness: 0.75,
      roughness: 0.35,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.24, 8, 48, Math.PI), archMat);
      arch.rotation.y = a;
      arch.position.y = -0.2;
      this.scene.add(arch);
    }

    // Glowing overhead light strips inside showroom
    for (const x of [-4.2, 0, 4.2]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.08, 13),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8eeff').multiplyScalar(2.4) })
      );
      strip.position.set(x, 7.6, 0);
      this.scene.add(strip);
    }

    // Volumetric studio spotlight cones
    for (const [x, z, col] of [[-5, -4, '#22e0ff'], [5, -4, '#ff6b3d'], [0, 0, '#d8e8ff']]) {
      const coneGeo = new THREE.ConeGeometry(4.2, 11, 24, 1, true);
      coneGeo.translate(0, -5.5, 0);
      const beam = new THREE.Mesh(coneGeo, createLightShaftMaterial(col, 0.12));
      beam.position.set(x, 9.2, z);
      this.scene.add(beam);
      this.beams.push(beam);
    }

    // Elevated Turntable Pedestal Platform
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.85, 4.15, 0.26, 64),
      new THREE.MeshStandardMaterial({ color: '#14192b', metalness: 0.85, roughness: 0.28 })
    );
    pedBase.position.y = -0.14;
    pedBase.receiveShadow = true;
    this.turntable.add(pedBase);

    // Glowing outer LED ring around the turntable
    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#00e5ff').multiplyScalar(2.2) });
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(3.86, 0.045, 10, 80), this.ringMat);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = 0.01;
    this.turntable.add(ledRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.35, 0.02, 8, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.4) })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.015;
    this.turntable.add(innerRing);

    // Outer showroom floor (matte dark slate surrounding the reflective mirror disc)
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0e1322',
      metalness: 0.65,
      roughness: 0.34,
    });
    const outerFloor = new THREE.Mesh(new THREE.CircleGeometry(28, 64), floorMat);
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.27;
    outerFloor.receiveShadow = true;
    this.scene.add(outerFloor);

    // Matte fallback turntable disc (visible when reflections are disabled on Low)
    this.fallbackDisc = new THREE.Mesh(
      new THREE.CircleGeometry(3.78, 64),
      new THREE.MeshStandardMaterial({ color: '#131829', metalness: 0.8, roughness: 0.18 })
    );
    this.fallbackDisc.rotation.x = -Math.PI / 2;
    this.fallbackDisc.position.y = 0.002;
    this.fallbackDisc.receiveShadow = true;
    this.scene.add(this.fallbackDisc);

    // Real Planar Reflector on the turntable floor for crisp mirror reflections
    this.reflector = new THREE.Reflector(new THREE.CircleGeometry(3.76, 64), {
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b4866,
      clipBias: 0.003,
    });
    this.reflector.rotation.x = -Math.PI / 2;
    this.reflector.position.y = 0.005;
    this.scene.add(this.reflector);
  }

  setQuality(preset) {
    this.keyLight.castShadow = preset.shadows;
    if (this.reflector) {
      this.reflector.visible = preset.reflections;
      this.fallbackDisc.visible = !preset.reflections;
    }
  }

  showCar(carId, paintId) {
    if (this.carRig) {
      this.turntable.remove(this.carRig.root);
      this.carRig.dispose();
    }
    this.carRig = createCarRig(carId, paintId, this.clockUniform);
    this.carRig.root.position.set(0, 0.02, 0);
    this.turntable.add(this.carRig.root);

    // Tint turntable rim & rim light to match the selected paint!
    const col = new THREE.Color(this.carRig.paintHex);
    this.ringMat.color.copy(col).multiplyScalar(2.2);
    this.accentLights[0].color.copy(col);
  }

  update(dt, timeSec, reducedMotion = false) {
    if (!reducedMotion) {
      this.turntable.rotation.y += dt * 0.22;
    }
    if (this.carRig) {
      // Gentle idle engine breath & spoiler showcase pulse
      const breath = Math.sin(timeSec * 3.5) * 0.006;
      this.carRig.bodyGroup.position.y = breath;
      if (this.carRig.spoilerPivot) {
        const wave = 0.5 + 0.5 * Math.sin(timeSec * 1.4);
        this.carRig.spoilerPivot.position.y = this.carRig.spoilerBaseY + wave * 0.1;
        this.carRig.spoilerPivot.rotation.x = wave * 0.12;
      }
      if (this.carRig.antennaPivot) {
        this.carRig.antennaPivot.rotation.z = Math.sin(timeSec * 2.8) * 0.08;
      }
      if (this.carRig.blowerPivot) {
        this.carRig.blowerPivot.rotation.z = Math.sin(timeSec * 35) * 0.012;
      }
    }
  }
}

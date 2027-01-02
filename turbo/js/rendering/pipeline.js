// HDR rendering pipeline with ACES Filmic tone mapping, PCFSoftShadowMap, selective UnrealBloomPass,
// and custom PostFX pass (per-level color grading LUT, subtle DoF, speed radial blur, and cinematic AO vignette).

import * as THREE from '../../vendor/three-kit.js';
import { QUALITY_PRESETS } from '../core/config.js';

export class RenderPipeline {
  constructor(canvas, clockUniform) {
    this.canvas = canvas;
    this.clockUniform = clockUniform;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.qualityName = 'High';
    this.preset = QUALITY_PRESETS.High;
    this.dynScale = 1.0;

    // HDR multisampled render target for crisp anti-aliased bloom
    const rt = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new THREE.EffectComposer(this.renderer, rt);

    this.renderPass = null;
    this.bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), 0.28, 0.48, 1.24);
    this.outputPass = new THREE.OutputPass();

    // Combined Cinematic PostFX pass: Per-level LUT Color Grading + Edge Depth-of-Field + Nitro Speed Blur + Vignette
    this.postPass = new THREE.ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: clockUniform,
        uRush: { value: 0 },
        uDof: { value: 0 },
        uContrast: { value: 1.12 },
        uSaturation: { value: 1.2 },
        uTint: { value: new THREE.Vector3(1, 1, 1) },
        uLift: { value: new THREE.Vector3(0, 0, 0) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uRush;
        uniform float uDof;
        uniform float uContrast;
        uniform float uSaturation;
        uniform vec3 uTint;
        uniform vec3 uLift;

        void main() {
          vec2 d = vUv - 0.5;
          float r2 = dot(d, d);
          float edgeMask = smoothstep(0.06, 0.42, r2);

          // Speed radial zoom blur + chromatic edge split during Nitro
          vec3 col = vec3(0.0);
          float zoomK = uRush * 0.028 * edgeMask;
          if (zoomK > 0.0005) {
            for (int i = 0; i < 6; i++) {
              float f = float(i) / 5.0;
              vec2 q = vUv - d * zoomK * f;
              col.r += texture2D(tDiffuse, q - d * edgeMask * 0.0045).r;
              col.g += texture2D(tDiffuse, q).g;
              col.b += texture2D(tDiffuse, q + d * edgeMask * 0.0045).b;
            }
            col /= 6.0;
          } else {
            col = texture2D(tDiffuse, vUv).rgb;
          }

          // Subtle Depth-of-Field peripheral bokeh blur (stronger in Garage & during Nitro)
          float blurRad = uDof * edgeMask * 0.0048;
          if (blurRad > 0.0003) {
            vec3 blur = col;
            blur += texture2D(tDiffuse, vUv + vec2(blurRad, blurRad * 0.6)).rgb;
            blur += texture2D(tDiffuse, vUv + vec2(-blurRad, blurRad * 0.6)).rgb;
            blur += texture2D(tDiffuse, vUv + vec2(blurRad, -blurRad * 0.6)).rgb;
            blur += texture2D(tDiffuse, vUv + vec2(-blurRad, -blurRad * 0.6)).rgb;
            col = mix(col, blur * 0.2, clamp(uDof * edgeMask * 1.15, 0.0, 0.85));
          }

          // Per-level Color Grading LUT (saturation, S-curve contrast, color tint, shadow lift)
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          col = max(mix(vec3(luma), col, uSaturation), 0.0);
          col = (col - 0.5) * uContrast + 0.5;
          col = max(col * uTint + uLift, 0.0);

          // Cinematic vignette & subtle film dither to avoid sky banding
          col *= 1.0 - r2 * 0.55;
          float dither = (fract(sin(dot(vUv + fract(uTime * 0.1), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.01;
          col = clamp(col + dither, 0.0, 1.0);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.activeScene = null;
    this.activeCamera = null;
  }

  setSceneAndCamera(scene, camera) {
    this.activeScene = scene;
    this.activeCamera = camera;
    this.composer.passes.length = 0;
    this.renderPass = new THREE.RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.postPass);
  }

  setColorGrade(lut) {
    if (!lut) return;
    this.postPass.uniforms.uContrast.value = lut.contrast ?? 1.12;
    this.postPass.uniforms.uSaturation.value = lut.saturation ?? 1.2;
    const t = lut.tint || [1, 1, 1];
    const l = lut.lift || [0, 0, 0];
    this.postPass.uniforms.uTint.value.set(t[0], t[1], t[2]);
    this.postPass.uniforms.uLift.value.set(l[0], l[1], l[2]);
    this.bloomPass.strength = lut.bloom ?? 0.42;
  }

  setQuality(name) {
    this.qualityName = QUALITY_PRESETS[name] ? name : 'High';
    this.preset = QUALITY_PRESETS[this.qualityName];
    this.renderer.shadowMap.enabled = this.preset.shadows;
    this.bloomPass.enabled = this.preset.bloom;
    this.postPass.enabled = this.preset.postFX;
    this.dynScale = 1.0;
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(width, height) {
    const w = Math.max(1, width || window.innerWidth || 1);
    const h = Math.max(1, height || window.innerHeight || 1);
    const pr = Math.min(window.devicePixelRatio || 1, this.preset.dprCap) * this.dynScale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    if (this.activeCamera) {
      this.activeCamera.aspect = w / h;
      this.activeCamera.updateProjectionMatrix();
    }
    return { w, h, pr };
  }

  render(dofStrength = 0, rushStrength = 0) {
    if (!this.activeScene || !this.activeCamera) return;
    this.postPass.uniforms.uDof.value = this.preset.dof ? dofStrength : 0;
    this.postPass.uniforms.uRush.value = rushStrength;

    if (this.preset.postFX) {
      this.composer.render();
    } else {
      this.renderer.render(this.activeScene, this.activeCamera);
    }
  }
}

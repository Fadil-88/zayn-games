// Procedural sky dome shader supporting all 5 worlds:
// Neon City night glow, Red Rock sunset clouds, Deep Space nebula + stars, Tropical sky, and Alpine crisp mist.

import * as THREE from '../../../vendor/three-kit.js';

const COLOR_END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createSkyMaterial(trackSpec, clockUniform, sunDir) {
  const modeMap = { neon_city: 0, red_rock: 1, deep_space: 2, tropical_beach: 3, alpine_pass: 4 };
  const mode = modeMap[trackSpec.id] ?? 0;

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: clockUniform,
      uMode: { value: mode },
      uTop: { value: new THREE.Color(trackSpec.skyTop) },
      uHorizon: { value: new THREE.Color(trackSpec.skyHorizon) },
      uAccent: { value: new THREE.Color(trackSpec.accent) },
      uSecondary: { value: new THREE.Color(trackSpec.secondary) },
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vDir;
      uniform float uTime;
      uniform float uMode;
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      uniform vec3 uSunDir;

      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }
      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm3(vec3 p) {
        return noise3(p) * 0.52 + noise3(p * 2.1) * 0.28 + noise3(p * 4.3) * 0.14 + noise3(p * 8.5) * 0.06;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(clamp(d.y, 0.0, 1.0), 0.62));

        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);

        if (uMode < 0.5) {
          // Neon City midnight skyline haze + moonlit clouds + subtle magenta/cyan glow
          float clouds = fbm3(d * 3.5 + vec3(uTime * 0.015, 0.0, 0.0));
          col += uAccent * exp(-abs(d.y) * 7.5) * 0.35;
          col += uSecondary * exp(-abs(d.y) * 11.0) * (0.4 + 0.6 * clouds) * 0.28;
          col += vec3(0.65, 0.8, 1.0) * smoothstep(0.996, 0.9994, sunDot) * 2.2;
          float star = step(0.996, hash(floor(d * 240.0))) * smoothstep(0.15, 0.55, d.y);
          col += vec3(0.85, 0.92, 1.0) * star * 1.1;
        } else if (uMode > 1.5 && uMode < 2.5) {
          // Deep Space swirling colorful nebula + dense starfield
          float nebA = fbm3(d * 2.8 + vec3(2.4, uTime * 0.008, 1.2));
          float nebB = fbm3(d * 4.2 + nebA * 1.9);
          col = uTop * 0.75 + uAccent * pow(nebA, 2.5) * 0.85 + uSecondary * pow(nebB, 3.4) * 0.95;
          float star1 = step(0.992, hash(floor(d * 260.0)));
          float star2 = step(0.997, hash(floor(d * 130.0)));
          col += vec3(0.9, 0.95, 1.0) * (star1 * 0.9 + star2 * 2.0);
        } else {
          // Daylight / Golden-hour worlds (Red Rock, Tropical Beach, Alpine Pass)
          float sunDisc = smoothstep(0.9965, 0.9992, sunDot);
          float sunHalo = pow(sunDot, 12.0) * 0.55 + pow(sunDot, 64.0) * 0.8;
          col += mix(uSecondary, vec3(1.0, 0.97, 0.88), 0.55) * (sunHalo + sunDisc * 2.8);
          float clouds = fbm3(d * 4.0 + vec3(uTime * 0.012, 0.0, uTime * 0.006));
          float cloudMask = smoothstep(0.54, 0.82, clouds) * smoothstep(0.02, 0.35, d.y);
          col = mix(col, vec3(1.0, 0.97, 0.94), cloudMask * 0.52);
        }

        // Horizon mist blend
        col = mix(uHorizon, col, smoothstep(-0.08, 0.14, d.y));
        gl_FragColor = vec4(col, 1.0);
        ${COLOR_END}
      }
    `,
  });
}

// Custom shaders for vehicles and arcade VFX: Fresnel rim paint injection,
// animated nitro exhaust flames, holographic space barriers, volumetric light shafts, and GPU particles.

import * as THREE from '../../../vendor/three-kit.js';

const COLOR_END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Injects crisp Fresnel + upward rim lighting directly into a MeshPhysicalMaterial car paint shader.
export function applyFresnelRim(material, rimColorHex = '#7cffff', rimPower = 3.2, rimStrength = 0.65) {
  const rimColor = new THREE.Color(rimColorHex);
  material.userData.rimUniforms = {
    uRimColor: { value: rimColor },
    uRimPower: { value: rimPower },
    uRimStrength: { value: rimStrength },
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = material.userData.rimUniforms.uRimColor;
    shader.uniforms.uRimPower = material.userData.rimUniforms.uRimPower;
    shader.uniforms.uRimStrength = material.userData.rimUniforms.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimPower;
        uniform float uRimStrength;`
      )
      .replace(
        '#include <dithering_fragment>',
        `float fresnelTerm = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), uRimPower);
         float topMask = smoothstep(-0.2, 0.75, normalize(vNormal).y);
         gl_FragColor.rgb += uRimColor * fresnelTerm * (0.55 + 0.45 * topMask) * uRimStrength;
         #include <dithering_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'car-fresnel-rim-v1';
  return material;
}

// Animated HDR emissive nitro afterburner flame cone shader
export function createNitroFlameMaterial(clockUniform, accentHex = '#22e0ff') {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: clockUniform,
      uColor: { value: new THREE.Color(accentHex) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vNorm = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vView;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      void main() {
        float h = vUv.y;
        float fres = pow(abs(dot(vNorm, vView)), 1.25);
        float flicker = 0.78 + 0.22 * sin(h * 28.0 - uTime * 68.0);
        float core = pow(h, 2.2);
        vec3 outerCol = mix(uColor, vec3(1.0, 0.45, 0.12), smoothstep(0.1, 0.8, h) * 0.55);
        vec3 col = mix(outerCol, vec3(1.0, 0.96, 0.88), core);
        float alpha = smoothstep(0.0, 0.15, h) * (1.0 - smoothstep(0.85, 1.0, h) * 0.2);
        gl_FragColor = vec4(col * fres * h * flicker * 3.4 * uIntensity, alpha);
        ${COLOR_END}
      }
    `,
  });
}

// Volumetric light-shaft beam shader (used for Neon City searchlights, Canyon sun shafts, Alpine mist beams)
export function createLightShaftMaterial(colorHex, opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying float vH;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vH = uv.y;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vH;
      varying vec3 vN;
      varying vec3 vV;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float edge = pow(abs(dot(vN, vV)), 2.2);
        float fade = smoothstep(0.0, 0.35, vH) * (1.0 - smoothstep(0.75, 1.0, vH));
        gl_FragColor = vec4(uColor * edge * fade * uOpacity * 1.6, 1.0);
        ${COLOR_END}
      }
    `,
  });
}

// Animated holographic hex/scanline barrier shader for Deep Space & Neon City gates
export function createHoloBarrierMaterial(clockUniform, colorHex = '#26f7ff') {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: clockUniform,
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      float hexGrid(vec2 p) {
        const vec2 r = vec2(1.0, 1.7320508);
        const vec2 h = r * 0.5;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 g = abs(dot(a, a) < dot(b, b) ? a : b);
        float d = 0.5 - max(dot(g, vec2(0.5, 0.8660254)), g.x);
        return 1.0 - smoothstep(0.03, 0.08, d);
      }
      void main() {
        float hx = hexGrid(vec2(vUv.x * 48.0, vUv.y * 3.2));
        float scan = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(vUv.x * 60.0 - uTime * 5.0), 4.0);
        float topLine = 1.0 - smoothstep(0.0, 0.14, abs(vUv.y - 0.92));
        float botLine = 1.0 - smoothstep(0.0, 0.18, vUv.y);
        vec3 col = uColor * (0.18 + hx * 0.85 * scan + topLine * 2.2 + botLine * 1.4);
        float alpha = clamp(0.16 + hx * 0.45 + topLine * 0.7 + botLine * 0.4, 0.0, 0.9);
        gl_FragColor = vec4(col, alpha);
        ${COLOR_END}
      }
    `,
  });
}

// GPU-accelerated soft particle shader (sparks, tire smoke, dust, nitro trails, stardust, fireflies)
export function createParticleMaterial(sizeScaleUniform) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uScale: sizeScaleUniform,
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uScale;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float ptSize = aSize * uScale / max(1.0, -mv.z);
        gl_PointSize = clamp(ptSize, 0.0, 128.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 1.8);
        gl_FragColor = vec4(vColor * soft * 1.35, soft * vAlpha);
        ${COLOR_END}
      }
    `,
  });
}

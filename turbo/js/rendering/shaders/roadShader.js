// Procedural PBR-inspired shaders for road surfaces (with rain puddles, wear, mag-lev rails, boardwalk, snow)
// and procedural terrain strata/noise for canyons, beaches, and alpine peaks.

import * as THREE from '../../../vendor/three-kit.js';

const COLOR_END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p *= 2.07;
    a *= 0.5;
  }
  return v;
}
`;

// Creates a procedural road shader material tailored to each of the 5 tracks,
// with dynamic car headlight/nitro light spill and wet specular reflections.
export function createRoadMaterial(trackId, clockUniform, sunDir, lightUniforms) {
  const modeMap = {
    neon_city: 0,
    red_rock: 1,
    deep_space: 2,
    tropical_beach: 3,
    alpine_pass: 4,
  };
  const mode = modeMap[trackId] ?? 0;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: clockUniform,
      uMode: { value: mode },
      uSunDir: { value: sunDir.clone().normalize() },
      uCarLights: lightUniforms.positions, // vec4[8]: (x, z, intensity, radius)
      uCarColors: lightUniforms.colors,    // vec3[8]
      uFogColor: { value: new THREE.Color('#0c102e') },
      uFogDensity: { value: 0.0018 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      uniform float uTime;
      uniform float uMode;
      uniform vec3 uSunDir;
      uniform vec4 uCarLights[8];
      uniform vec3 uCarColors[8];
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      ${NOISE_GLSL}

      void main() {
        // vUv.x = across road (0..1), vUv.y = distance along road in meters
        float across = vUv.x;
        float distM = vUv.y;
        vec3 N = normalize(vWorldNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float grain = fbm(vWorldPos.xz * 0.45);
        float micro = vnoise(vWorldPos.xz * 3.8);
        float wear = exp(-pow((abs(across - 0.5) - 0.19) * 8.0, 2.0));
        float edgeDist = min(across, 1.0 - across);

        vec3 baseCol = vec3(0.12);
        float rough = 0.65;
        vec3 emissive = vec3(0.0);

        if (uMode < 0.5) {
          // 0: NEON CITY — rain-slicked dark asphalt, puddles, glowing cyan/magenta edge curbs & dashes
          float puddle = smoothstep(0.46, 0.66, fbm(vWorldPos.xz * 0.09 + 4.1));
          baseCol = mix(vec3(0.055, 0.062, 0.095), vec3(0.025, 0.032, 0.06), puddle);
          baseCol += (micro - 0.5) * 0.022;
          baseCol *= 1.0 - wear * 0.18;
          rough = mix(0.42, 0.07, puddle);

          // Wet reflected neon skyline streaks in puddles
          float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
          float streak = sin(vWorldPos.x * 0.16 + sin(vWorldPos.z * 0.08) * 2.0);
          vec3 neonRefl = mix(vec3(0.0, 0.85, 1.0), vec3(1.0, 0.2, 0.82), 0.5 + 0.5 * streak);
          float cityBand = smoothstep(0.15, 0.85, vnoise(vec2(vWorldPos.z * 0.05, across * 5.0 + uTime * 0.06)));
          emissive += neonRefl * puddle * fres * (0.45 + 0.55 * cityBand) * 0.85;

          // Center dashed cyan/white highway line & bright neon shoulder strips
          float centerDash = step(0.45, fract(distM * 0.065)) * smoothstep(0.015, 0.006, abs(across - 0.5));
          float sideGlow = smoothstep(0.048, 0.018, edgeDist);
          vec3 edgeCol = mix(vec3(0.0, 0.9, 1.0), vec3(1.0, 0.22, 0.84), step(0.5, across));
          emissive += vec3(0.85, 0.95, 1.0) * centerDash * 1.15;
          emissive += edgeCol * sideGlow * 1.75;
        } else if (uMode < 1.5) {
          // 1: RED ROCK CANYONS — sun-baked desert asphalt with terracotta dust shoulders & warm yellow double lines
          float dust = smoothstep(0.16, 0.0, edgeDist) * (0.65 + 0.5 * grain);
          vec3 asphalt = vec3(0.17, 0.15, 0.145) + (micro - 0.5) * 0.04;
          vec3 redDust = vec3(0.68, 0.31, 0.17) * (0.85 + 0.3 * grain);
          baseCol = mix(asphalt * (1.0 - wear * 0.12), redDust, dust);
          rough = mix(0.76, 0.92, dust);

          float doubleLine = smoothstep(0.011, 0.004, abs(abs(across - 0.5) - 0.016));
          float whiteEdge = smoothstep(0.014, 0.006, abs(edgeDist - 0.06));
          baseCol = mix(baseCol, vec3(0.95, 0.72, 0.18), doubleLine * 0.9);
          baseCol = mix(baseCol, vec3(0.92, 0.86, 0.78), whiteEdge * 0.65);
        } else if (uMode < 2.5) {
          // 2: DEEP SPACE — futuristic dark titanium mag-lev track with glowing holographic chevrons & plasma rails
          float panel = smoothstep(0.02, 0.0, abs(fract(distM * 0.12) - 0.5) - 0.46);
          baseCol = vec3(0.05, 0.06, 0.12) + panel * vec3(0.04, 0.06, 0.14);
          rough = 0.24;

          float rail = smoothstep(0.055, 0.015, edgeDist);
          float innerTrack = smoothstep(0.018, 0.005, abs(abs(across - 0.5) - 0.28));
          // Animated pulsing forward chevrons down the center
          float ch = fract(distM * 0.055 - abs(across - 0.5) * 2.2 - uTime * 0.95);
          float chev = smoothstep(0.16, 0.05, abs(ch - 0.5)) * smoothstep(0.24, 0.04, abs(across - 0.5));
          emissive += vec3(0.15, 0.92, 1.0) * rail * 2.1;
          emissive += vec3(0.72, 0.36, 1.0) * innerTrack * 1.3;
          emissive += vec3(0.25, 0.95, 1.0) * chev * 0.95;
        } else if (uMode < 3.5) {
          // 3: TROPICAL BEACH — bright sunlit coastal tarmac with golden sand drift & crisp white/coral curb
          float sandDrift = smoothstep(0.14, 0.0, edgeDist) * (0.55 + 0.55 * grain);
          vec3 roadCol = vec3(0.22, 0.23, 0.25) + (micro - 0.5) * 0.03;
          vec3 sandCol = vec3(0.92, 0.81, 0.56);
          baseCol = mix(roadCol, sandCol, sandDrift);
          rough = 0.68;

          float dash = step(0.45, fract(distM * 0.07)) * smoothstep(0.015, 0.005, abs(across - 0.5));
          float curb = smoothstep(0.045, 0.02, edgeDist);
          float curbStripe = step(0.5, fract(distM * 0.16));
          vec3 curbCol = mix(vec3(1.0, 0.42, 0.32), vec3(0.98, 0.98, 0.95), curbStripe);
          baseCol = mix(baseCol, vec3(1.0, 0.97, 0.9), dash * 0.92);
          baseCol = mix(baseCol, curbCol, curb * 0.85);
        } else {
          // 4: ALPINE MOUNTAIN PASS — frosted slate asphalt, snow-packed margins, red/white alpine rumble curbs
          float snowMask = smoothstep(0.18, 0.01, edgeDist) * (0.55 + 0.6 * grain);
          float icePatch = smoothstep(0.56, 0.75, fbm(vWorldPos.xz * 0.12 + 9.2));
          vec3 roadCol = mix(vec3(0.15, 0.17, 0.21), vec3(0.26, 0.34, 0.44), icePatch * 0.55);
          vec3 snowCol = vec3(0.9, 0.95, 1.0);
          baseCol = mix(roadCol + (micro - 0.5) * 0.025, snowCol, snowMask);
          rough = mix(0.58, 0.16, icePatch);

          float dash = step(0.5, fract(distM * 0.07)) * smoothstep(0.014, 0.005, abs(across - 0.5));
          float curb = smoothstep(0.045, 0.02, edgeDist);
          vec3 curbCol = mix(vec3(0.95, 0.22, 0.2), vec3(0.96, 0.98, 1.0), step(0.5, fract(distM * 0.18)));
          baseCol = mix(baseCol, vec3(0.92, 0.96, 1.0), dash * 0.8);
          baseCol = mix(baseCol, curbCol, curb * 0.75);
        }

        // Start / finish checkered strip around distM near 0
        float sfDist = abs(distM);
        if (sfDist < 3.5) {
          float chk = mod(floor(across * 14.0) + floor((distM + 3.5) * 1.15), 2.0);
          baseCol = mix(vec3(0.08), vec3(0.98), chk);
          emissive += vec3(chk * 0.35);
        }

        // Direct sun + hemisphere GI bounce + specular highlight
        float NdotL = max(dot(N, L), 0.0);
        float specPow = mix(12.0, 140.0, 1.0 - rough);
        float spec = pow(max(dot(N, H), 0.0), specPow) * mix(0.18, 1.25, 1.0 - rough);
        vec3 col = baseCol * (0.34 + NdotL * 0.85) + vec3(spec);

        // Dynamic light spill from car headlights & nitro jets onto the road
        for (int i = 0; i < 8; i++) {
          vec4 cl = uCarLights[i];
          if (cl.z > 0.001) {
            vec2 d = vWorldPos.xz - cl.xy;
            float q = dot(d, d) / max(0.5, cl.w * cl.w);
            float atten = cl.z / ((1.0 + q) * (1.0 + q));
            col += uCarColors[i] * atten * (0.55 + (1.0 - rough) * 1.1);
          }
        }

        col += emissive;

        // Exponential distance fog matching scene atmosphere
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
        ${COLOR_END}
      }
    `,
  });
}

// Procedural terrain shader with FBM rock strata, sandy shoreline, snow slope blending & world-space detail.
export function createTerrainMaterial(trackId, sunDir, fogColorHex, fogDensity) {
  const modeMap = { neon_city: 0, red_rock: 1, deep_space: 2, tropical_beach: 3, alpine_pass: 4 };
  const mode = modeMap[trackId] ?? 1;

  return new THREE.ShaderMaterial({
    uniforms: {
      uMode: { value: mode },
      uSunDir: { value: sunDir.clone().normalize() },
      uFogColor: { value: new THREE.Color(fogColorHex) },
      uFogDensity: { value: fogDensity },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      uniform float uMode;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      ${NOISE_GLSL}

      void main() {
        vec3 N = normalize(vWorldNorm);
        float slope = clamp(N.y, 0.0, 1.0);
        float n1 = fbm(vWorldPos.xz * 0.025);
        float n2 = fbm(vWorldPos.xz * 0.14);
        vec3 albedo = vec3(0.3);

        if (uMode < 0.5) {
          // Neon City urban ground grid
          vec2 g = abs(fract(vWorldPos.xz * 0.05) - 0.5);
          float grid = smoothstep(0.47, 0.5, max(g.x, g.y));
          albedo = vec3(0.03, 0.04, 0.075) + grid * vec3(0.02, 0.1, 0.16);
        } else if (uMode < 1.5) {
          // Red Rock Canyons stratified sandstone mesas & desert scrub
          float strata = 0.5 + 0.5 * sin(vWorldPos.y * 0.9 + n1 * 4.5);
          vec3 sand = vec3(0.76, 0.44, 0.24);
          vec3 clay = vec3(0.56, 0.21, 0.12);
          vec3 ochre = vec3(0.84, 0.56, 0.29);
          vec3 rock = mix(clay, ochre, strata);
          albedo = mix(rock, sand, smoothstep(0.55, 0.88, slope) * (0.65 + 0.35 * n2));
        } else if (uMode < 3.5) {
          // Tropical Beach: wet dark sand near y=0, warm dry golden sand, lush coastal grass inland
          float wet = 1.0 - smoothstep(-0.3, 1.9, vWorldPos.y);
          vec3 wetSand = vec3(0.56, 0.46, 0.31);
          vec3 drySand = vec3(0.92, 0.81, 0.54) * (0.9 + 0.18 * n2);
          vec3 grass = vec3(0.2, 0.54, 0.22) * (0.82 + 0.35 * n1);
          albedo = mix(drySand, wetSand, wet);
          albedo = mix(albedo, grass, smoothstep(3.8, 9.0, vWorldPos.y) * smoothstep(0.45, 0.78, slope));
        } else {
          // Alpine Mountain Pass: slate cliffs on steep faces, sparkling deep snow on ridges & slopes
          vec3 cliff = vec3(0.24, 0.27, 0.33) * (0.8 + 0.4 * n2);
          vec3 snow = vec3(0.88, 0.94, 1.0) * (0.94 + 0.08 * n1);
          float snowCov = smoothstep(0.48, 0.76, slope + (n1 - 0.5) * 0.25);
          albedo = mix(cliff, snow, snowCov);
        }

        float NdotL = max(dot(N, normalize(uSunDir)), 0.0);
        vec3 col = albedo * (0.36 + NdotL * 0.82);

        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
        ${COLOR_END}
      }
    `,
  });
}

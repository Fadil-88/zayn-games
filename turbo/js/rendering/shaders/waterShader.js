// Ocean water shader for Tropical Beach: multi-wave Gerstner displacement,
// animated underwater caustics, shoreline foam bands, Fresnel sky/sun glint, and specular highlights.

import * as THREE from '../../../vendor/three-kit.js';

const COLOR_END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createOceanWaterMaterial(clockUniform, sunDir, fogColorHex = '#8adbe8', fogDensity = 0.0012) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: clockUniform,
      uSunDir: { value: sunDir.clone().normalize() },
      uShallowColor: { value: new THREE.Color('#19e6d8') },
      uDeepColor: { value: new THREE.Color('#044b82') },
      uSkyColor: { value: new THREE.Color('#a4f2ff') },
      uFogColor: { value: new THREE.Color(fogColorHex) },
      uFogDensity: { value: fogDensity },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      // Analytic Gerstner wave helper returning displacement & tangent contributions
      vec3 gerstner(vec2 pos, vec2 dir, float steep, float len, float speed, inout vec3 tang, inout vec3 binorm) {
        float k = 6.2831853 / len;
        float c = sqrt(9.8 / k) * speed;
        vec2 d = normalize(dir);
        float f = k * (dot(d, pos) - c * uTime);
        float a = steep / k;
        tang += vec3(-d.x * d.x * steep * sin(f), d.x * steep * cos(f), -d.x * d.y * steep * sin(f));
        binorm += vec3(-d.x * d.y * steep * sin(f), d.y * steep * cos(f), -d.y * d.y * steep * sin(f));
        return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 tang = vec3(1.0, 0.0, 0.0);
        vec3 binorm = vec3(0.0, 0.0, 1.0);
        vec3 disp = vec3(0.0);
        disp += gerstner(wp.xz, vec2(0.85, 0.52), 0.16, 22.0, 1.1, tang, binorm);
        disp += gerstner(wp.xz, vec2(-0.35, 0.94), 0.12, 13.5, 1.25, tang, binorm);
        disp += gerstner(wp.xz, vec2(0.6, -0.8), 0.09, 7.2, 1.35, tang, binorm);

        wp.xyz += disp;
        vWorldPos = wp.xyz;
        vNormal = normalize(cross(binorm, tang));
        vWaveCrest = clamp(disp.y * 1.4, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveCrest;

      // Procedural shimmering underwater caustics pattern
      float caustic(vec2 uv, float t) {
        vec2 p = uv * 0.24;
        float a = sin(p.x * 3.1 + t * 1.7 + sin(p.y * 2.4 - t * 1.1));
        float b = sin(p.y * 3.5 - t * 1.5 + cos(p.x * 2.7 + t * 1.3));
        float c = abs(a + b) * 0.5;
        return pow(clamp(1.0 - c, 0.0, 1.0), 4.0);
      }

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        // Approximate depth from distance to island center (track sits around radius 115..190)
        float rad = length(vWorldPos.xz);
        float shallowMask = smoothstep(235.0, 140.0, rad);
        vec3 waterCol = mix(uDeepColor, uShallowColor, shallowMask);

        // Animated underwater caustics visible in sunlit shallows
        float caust = caustic(vWorldPos.xz + N.xz * 2.0, uTime) * shallowMask;
        waterCol += vec3(0.55, 0.98, 0.95) * caust * 0.55;

        // Fresnel sky reflection + sparkling sun specular
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        vec3 reflCol = mix(waterCol, uSkyColor, 0.2 + fresnel * 0.72);
        float sunSpec = pow(max(dot(N, H), 0.0), 180.0) * 2.6;
        reflCol += vec3(1.0, 0.96, 0.85) * sunSpec;

        // Shoreline & wave crest white foam
        float shoreBand = sin(rad * 0.45 - uTime * 2.4) * 0.5 + 0.5;
        float shoreFoam = smoothstep(178.0, 152.0, rad) * smoothstep(0.45, 0.88, shoreBand);
        float crestFoam = smoothstep(0.42, 0.92, vWaveCrest) * 0.65;
        float foam = clamp(shoreFoam + crestFoam, 0.0, 1.0);
        vec3 finalCol = mix(reflCol, vec3(0.96, 0.99, 1.0), foam * 0.88);

        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
        finalCol = mix(finalCol, uFogColor, clamp(fogAmt, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, mix(0.86, 0.98, clamp(fresnel + foam, 0.0, 1.0)));
        ${COLOR_END}
      }
    `,
  });
}

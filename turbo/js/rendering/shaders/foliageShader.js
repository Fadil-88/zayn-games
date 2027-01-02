// GPU-instanced foliage material with vertex wind animation and Subsurface Scattering (SSS) translucency.
// Works seamlessly with InstancedMesh for grass blades, desert scrub, palm fronds, pine trees, and banners.

import * as THREE from '../../../vendor/three-kit.js';

export function createFoliageMaterial({
  color = '#2ea84e',
  sssColor = '#a8ff52',
  sunDir = new THREE.Vector3(0.5, 0.8, 0.3),
  clockUniform,
  windStrength = 0.28,
  windSpeed = 2.2,
  roughness = 0.65,
  doubleSided = true,
}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });

  const uSssColor = new THREE.Color(sssColor);
  const uSunDir = sunDir.clone().normalize();

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clockUniform;
    shader.uniforms.uWindStrength = { value: windStrength };
    shader.uniforms.uWindSpeed = { value: windSpeed };
    shader.uniforms.uSssColor = { value: uSssColor };
    shader.uniforms.uSunDir = { value: uSunDir };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform float uWindSpeed;
        varying vec3 vFoliageWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 instWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          instWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float heightWeight = clamp(position.y * 0.45, 0.0, 1.4);
        float phase = instWorld.x * 0.14 + instWorld.z * 0.11 + uTime * uWindSpeed;
        transformed.x += sin(phase) * uWindStrength * heightWeight;
        transformed.z += cos(phase * 0.83 + 1.1) * uWindStrength * 0.65 * heightWeight;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wpF = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpF = instanceMatrix * wpF;
        #endif
        vFoliageWorldPos = (modelMatrix * wpF).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSssColor;
        uniform vec3 uSunDir;
        varying vec3 vFoliageWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDirF = normalize(cameraPosition - vFoliageWorldPos);
         float backScatter = pow(clamp(dot(viewDirF, -normalize(uSunDir)), 0.0, 1.0), 2.5);
         float wrapLight = 0.25 + 0.75 * backScatter;
         gl_FragColor.rgb += uSssColor * wrapLight * 0.34;
         #include <dithering_fragment>`
      );
  };

  mat.customProgramCacheKey = () => `foliage-sss-wind-${windStrength.toFixed(2)}`;
  return mat;
}

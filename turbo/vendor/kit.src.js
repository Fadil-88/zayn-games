// Offline Three.js ES module bundle for Turbo Horizon.
// Exports core Three.js plus post-processing, planar reflections, geometry merging, and studio environment.
export * from 'three';
export { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
export { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
export { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
export { Reflector } from 'three/examples/jsm/objects/Reflector.js';
export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

# Turbo Horizon

Mobile-first 3D arcade car racing game built with Three.js 0.188.0 (packed offline into `vendor/three-kit.js`) and modular native ES modules under `js/` — no build step required to edit game code.

## Folder Structure

- `js/core/` — `config.js` (car classes, paints, 5 tracks, quality presets), `audio.js` (procedural Web Audio synth), `input.js` (touch buttons/joystick/tilt + keyboard), `game.js` (120Hz fixed-timestep game loop & hit-stop).
- `js/rendering/` — `pipeline.js` (HDR ACES Filmic, selective Bloom, per-level color grading LUT, DoF, speed blur), `particles.js` (pooled GPU particles), `decals.js` (pooled skid/scorch decals), and `shaders/` (`roadShader.js`, `waterShader.js`, `foliageShader.js`, `skyShader.js`, `effectsShader.js`).
- `js/physics/` — `spline.js` (3D closed track spline with elevation, banking, ramps & shortcuts), `vehiclePhysics.js` (arcade drift + 3-tier mini-turbo, coyote time, squash/stretch, secondary motion), `cameraRig.js` (spring-damped chase camera & garage orbit).
- `js/garage/` — `carModels.js` (4 sculpted lofted PBR car classes with Fresnel rim lighting), `garageScene.js` (interactive 3D studio turntable).
- `js/levels/` — `trackData.js` (5 circuit layouts), `levelBuilder.js` (Neon City, Red Rock Canyons, Deep Space, Tropical Beach, Alpine Mountain Pass).
- `js/ai/` — `aiController.js` (5 AI rivals with racing lines, overtaking, collision avoidance & rubber-banding).
- `js/ui/` — `hud.js` (garage selector, live race HUD, mini-map, native dialogs).

## Rebuilding `vendor/three-kit.js`

Only needed if upgrading Three.js or adding extras from `three/examples/jsm`:

```sh
mkdir -p /tmp/turbo-kit && cp vendor/kit.src.js /tmp/turbo-kit/
cd /tmp/turbo-kit && npm init -y && npm install three@0.188.0 esbuild
npx esbuild kit.src.js --bundle --minify --legal-comments=inline --format=esm --outfile=three-kit.js
```

Then copy `/tmp/turbo-kit/three-kit.js` back into `turbo/vendor/three-kit.js`.

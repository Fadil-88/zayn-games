// Core 120Hz fixed-timestep game loop, race state machine, hit-stop manager,
// level streaming, vehicle/AI coordination, and HUD telemetry bridge.

import * as THREE from '../../vendor/three-kit.js';
import {
  AI_ROSTER,
  getTrack,
  getPaint,
  QUALITY_PRESETS,
  writeSave,
} from './config.js';
import { RenderPipeline } from '../rendering/pipeline.js';
import { ParticleSystem } from '../rendering/particles.js';
import { DecalSystem } from '../rendering/decals.js';
import { GarageScene } from '../garage/garageScene.js';
import { createCarRig, syncCarRig } from '../garage/carModels.js';
import { LevelBuilder } from '../levels/levelBuilder.js';
import {
  createVehicleState,
  placeVehicleOnGrid,
  stepVehicle,
  resolveCarCollisions,
} from '../physics/vehiclePhysics.js';
import { CameraRig } from '../physics/cameraRig.js';
import { AIController } from '../ai/aiController.js';

const LIGHT_SLOTS = 8;

export class TurboGame {
  constructor(canvas, save, input, audio, ui) {
    this.canvas = canvas;
    this.save = save;
    this.input = input;
    this.audio = audio;
    this.ui = ui;

    this.clockUniform = { value: 0 };
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Shared road light-spill uniforms updated every frame from cars & nitro
    this.lightUniforms = {
      positions: { value: Array.from({ length: LIGHT_SLOTS }, () => new THREE.Vector4(0, 0, 0, 1)) },
      colors: { value: Array.from({ length: LIGHT_SLOTS }, () => new THREE.Color('#ffffff')) },
    };

    // Renderer & HDR Pipeline
    this.pipeline = new RenderPipeline(canvas, this.clockUniform);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.3, 1400);
    this.cameraRig = new CameraRig(this.camera);

    // Garage 3D Showroom
    this.garageScene = new GarageScene(this.pipeline.renderer, this.clockUniform);

    // Race 3D World
    this.raceScene = new THREE.Scene();
    this.levelBuilder = new LevelBuilder(
      this.pipeline.renderer,
      this.raceScene,
      this.clockUniform,
      this.lightUniforms
    );
    this.particles = new ParticleSystem(this.raceScene, 1200);
    this.decals = new DecalSystem(this.raceScene, 260);
    this.carGroup = new THREE.Group();
    this.raceScene.add(this.carGroup);

    this.ai = new AIController();

    // Runtime state
    this.mode = 'garage'; // 'garage' | 'countdown' | 'racing' | 'finished'
    this.paused = false;
    this.trackSpec = getTrack(save.trackId);
    this.spline = null;
    this.vehicles = [];
    this.rigs = new Map();
    this.player = null;

    this.raceTime = 0;
    this.countdown = 0;
    this.lastCountInt = 0;
    this.hitStopTimer = 0;
    this.simAccum = 0;
    this.lastFrameTs = 0;
    this.elapsed = 0;

    // Dynamic FPS monitor for smooth mobile play
    this.fpsAccum = 0;
    this.fpsFrames = 0;

    this._applyQuality(save.quality, false);
    this.enterGarage();

    window.addEventListener('resize', () => this.onResize());
    window.visualViewport?.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.mode === 'racing' || this.mode === 'countdown') this.setPaused(true);
        this.audio.suspend();
      } else {
        this.audio.resume();
      }
    });

    this._bindGarageOrbit();
  }

  _bindGarageOrbit() {
    let draggingId = null;
    let lastX = 0;
    let lastY = 0;

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'garage') return;
      draggingId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      this.cameraRig.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (draggingId !== e.pointerId || this.mode !== 'garage') return;
      this.cameraRig.nudgeOrbit(e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    });

    const endDrag = (e) => {
      if (draggingId !== e.pointerId) return;
      draggingId = null;
      this.cameraRig.dragging = false;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  onResize() {
    const vv = window.visualViewport;
    const unzoomed = vv && Math.abs(vv.scale - 1) < 0.01;
    const w = window.innerWidth || 1;
    const h = (unzoomed ? Math.min(window.innerHeight, Math.round(vv.height)) : window.innerHeight) || 1;
    this.viewW = w;
    this.viewH = h;
    document.body.style.height = `${h}px`;
    const { pr } = this.pipeline.resize(w, h);
    this.particles.setViewportScale(h * pr);
  }

  setQuality(name, userInitiated = true) {
    this.save.quality = name;
    if (userInitiated) this.save.userPickedQuality = true;
    writeSave(this.save);
    this._applyQuality(name, userInitiated);
  }

  _applyQuality(name) {
    const preset = QUALITY_PRESETS[name] || QUALITY_PRESETS.High;
    this.pipeline.setQuality(name);
    this.garageScene.setQuality(preset);
    this.particles.setBudget(preset.particleBudget);
    this.decals.setBudget(preset.decalBudget);
    if (this.levelBuilder.sunLight) {
      this.levelBuilder.sunLight.castShadow = preset.shadows;
    }
    this.onResize();
  }

  enterGarage() {
    this.mode = 'garage';
    this.paused = false;
    this.audio.updateContinuous(null, false);
    this.garageScene.showCar(this.save.carId, this.save.paintId);
    this.pipeline.setSceneAndCamera(this.garageScene.scene, this.camera);
    this.pipeline.setColorGrade({
      contrast: 1.12,
      saturation: 1.22,
      tint: [1.0, 1.0, 1.04],
      lift: [0.0, 0.0, 0.015],
      bloom: 0.44,
    });
    this.onResize();
    this.ui.showGarage();
  }

  refreshGarageCar() {
    this.garageScene.showCar(this.save.carId, this.save.paintId);
  }

  startRace() {
    this.audio.wake();
    this.paused = false;
    this.hitStopTimer = 0;
    this.raceTime = 0;
    this.simAccum = 0;
    this.trackSpec = getTrack(this.save.trackId);

    // Track play counter event safely
    try {
      window.goatcounter?.count?.({ path: `turbo-race-${this.trackSpec.id}`, title: 'Turbo Horizon Race', event: true });
    } catch {}

    // Stream & build the selected 3D level
    const preset = QUALITY_PRESETS[this.save.quality] || QUALITY_PRESETS.High;
    const { spline } = this.levelBuilder.build(this.trackSpec, preset);
    this.spline = spline;

    this.particles.clear();
    this.decals.clear();
    this._clearCars();

    // Spawn 6 cars: 1 Player (starting P4 for thrilling overtakes) + 5 AI rivals
    this.vehicles = [];
    const roster = [
      ...AI_ROSTER.slice(0, 3).map((ai, i) => ({ isPlayer: false, ai, id: i + 1 })),
      { isPlayer: true, id: 0 },
      ...AI_ROSTER.slice(3, 5).map((ai, i) => ({ isPlayer: false, ai, id: i + 4 })),
    ];

    roster.forEach((slot, gridIdx) => {
      let v;
      if (slot.isPlayer) {
        v = createVehicleState({
          id: 0,
          name: 'You',
          emoji: '🦊',
          carId: this.save.carId,
          paintId: this.save.paintId,
          isPlayer: true,
        });
        this.player = v;
      } else {
        v = createVehicleState({
          id: slot.id,
          name: slot.ai.name,
          emoji: slot.ai.emoji,
          carId: slot.ai.carId,
          paintId: slot.ai.paintId,
          isPlayer: false,
          aiProfile: slot.ai,
        });
      }
      placeVehicleOnGrid(v, this.spline, gridIdx);
      this.vehicles.push(v);

      const rig = createCarRig(v.carId, v.paintId, this.clockUniform);
      this.carGroup.add(rig.root);
      this.rigs.set(v.id, rig);
      syncCarRig(rig, v, 0);
    });

    this.ai.reset(this.vehicles);
    this.cameraRig.snap();
    this.pipeline.setSceneAndCamera(this.raceScene, this.camera);
    this.pipeline.setColorGrade(this.trackSpec.lut);
    this.onResize();

    this.mode = 'countdown';
    this.countdown = 3.1;
    this.lastCountInt = 4;
    this.ui.showRaceHUD(this.trackSpec, this.spline);
  }

  _clearCars() {
    for (const rig of this.rigs.values()) {
      this.carGroup.remove(rig.root);
      rig.dispose();
    }
    this.rigs.clear();
    this.vehicles = [];
    this.player = null;
  }

  setPaused(paused) {
    if (this.mode !== 'racing' && this.mode !== 'countdown') return;
    this.paused = paused;
    this.input.clearAll();
    if (paused) this.audio.updateContinuous(null, false);
    this.ui.setPaused(paused);
  }

  startLoop() {
    this.lastFrameTs = performance.now();
    const tick = (ts) => {
      requestAnimationFrame(tick);
      const rawDt = Math.min(0.1, Math.max(0.001, (ts - this.lastFrameTs) / 1000));
      this.lastFrameTs = ts;
      this._frame(rawDt);
    };
    requestAnimationFrame(tick);
  }

  _frame(rawDt) {
    // Gentle automatic performance safeguard on slower phones if player hasn't locked quality
    if (this.mode === 'racing' && !this.paused && rawDt < 0.25) {
      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsAccum > 3.0) {
        const fps = this.fpsFrames / this.fpsAccum;
        if (fps < 34 && this.pipeline.dynScale > 0.72) {
          this.pipeline.dynScale = Math.max(0.72, this.pipeline.dynScale - 0.14);
          this.onResize();
        } else if (fps < 28 && !this.save.userPickedQuality && this.save.quality === 'High') {
          this.setQuality('Medium', false);
          this.ui.syncSettingsUI();
        }
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }
    }

    const dt = this.paused ? 0 : Math.min(0.05, rawDt);
    this.elapsed += dt;
    this.clockUniform.value = this.elapsed % 10000;

    if (this.mode === 'garage') {
      const vw = this.viewW || window.innerWidth;
      const vh = this.viewH || window.innerHeight;
      this.garageScene.update(dt, this.elapsed, this.reducedMotion);
      this.cameraRig.updateGarage(
        dt,
        vw / Math.max(1, vh),
        this.reducedMotion,
        vw,
        vh
      );
      this.pipeline.render(this.cameraRig.dofStrength, 0);
      return;
    }

    // Countdown sequence (3, 2, 1, GO!)
    if (this.mode === 'countdown' && !this.paused) {
      this.countdown -= dt;
      const cInt = Math.ceil(this.countdown);
      if (cInt !== this.lastCountInt && cInt > 0 && cInt <= 3) {
        this.lastCountInt = cInt;
        this.ui.showBanner(`${cInt}`, this.trackSpec.accent);
        this.audio.playCountdown(false);
      }
      if (this.countdown <= 0) {
        this.mode = 'racing';
        this.ui.showBanner('GO!', '#14e87e', 0.9);
        this.audio.playCountdown(true);
      }
    }

    // Hit-stop impact freeze-frame (35-55ms tactile juice!)
    let simDt = dt;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      simDt = 0;
    }

    // Fixed 120Hz physics accumulator
    if ((this.mode === 'racing' || this.mode === 'finished') && simDt > 0) {
      if (this.mode === 'racing') this.raceTime += simDt;
      this.simAccum += simDt;
      const STEP = 1 / 120;
      let steps = 0;
      while (this.simAccum >= STEP && steps++ < 10) {
        this._stepPhysics(STEP);
        this.simAccum -= STEP;
      }
      if (steps >= 10) this.simAccum = 0;
    }

    // Sync 3D vehicle rigs, road dynamic light spills, particles, and level animations
    this._syncVisuals(dt);

    // Update camera
    const vw = this.viewW || window.innerWidth;
    const vh = this.viewH || window.innerHeight;
    const aspect = vw / Math.max(1, vh);
    if (this.mode === 'finished') {
      this.cameraRig.updateVictory(dt, this.player, this.reducedMotion);
    } else if (this.player) {
      this.cameraRig.updateRace(dt, this.player, aspect, this.reducedMotion);
    }

    // Audio & HUD telemetry
    this.audio.updateContinuous(this.player, this.mode === 'racing' && !this.paused);
    if (this.player) {
      this.ui.updateRaceHUD(this.player, this.vehicles, this.raceTime, this.trackSpec, this.spline);
    }

    this.pipeline.render(this.cameraRig.dofStrength, this.cameraRig.rushStrength);
  }

  _stepPhysics(dt) {
    const callbacks = {
      onNitroStart: (v) => {
        if (v.isPlayer) {
          this.audio.playNitro();
          this.cameraRig.addShake(0.35);
        }
      },
      onDriftBoost: (v, tier) => {
        if (v.isPlayer) {
          this.audio.playDriftBoost(tier);
          this.cameraRig.addShake(0.25 + tier * 0.12);
          const labels = ['', 'MINI TURBO!', 'SUPER DRIFT!', 'ULTRA BOOST!'];
          const cols = ['', '#22e0ff', '#ff9d2e', '#d65cff'];
          this.ui.showBanner(labels[tier], cols[tier], 0.85);
        }
        this.particles.emitSparks(v.x, v.y + 0.5, v.z, 12 + tier * 6, '#ffd23e', 14);
      },
      onBoostPad: (v) => {
        if (v.isPlayer) {
          this.audio.playBoostPad();
          this.cameraRig.addShake(0.3);
        }
        this.particles.emitSparks(v.x, v.y + 0.4, v.z, 14, this.trackSpec.accent, 14);
      },
      onRampLaunch: (v, zeroG) => {
        if (v.isPlayer) {
          this.audio.playRampLaunch(zeroG);
          if (zeroG) this.ui.showBanner('ZERO-G AIR!', '#26f7ff', 0.85);
        }
      },
      onLanding: (v, impact) => {
        if (v.isPlayer && impact > 0.35) {
          this.audio.playImpact(impact * 0.6);
          this.cameraRig.addShake(impact * 0.55);
        }
        const dustCol = this.trackSpec.id === 'red_rock' ? '#d98a54' : this.trackSpec.id === 'alpine_pass' ? '#e8f4ff' : '#cfd8e8';
        this.particles.emitTireSmoke(v.x, v.y, v.z, v.vx, v.vz, dustCol, 5);
      },
      onWallHit: (v, impactSpeed, pt) => {
        this.particles.emitSparks(pt.x, pt.y, pt.z, Math.min(26, Math.floor(impactSpeed * 1.1)), '#ffbe3d', 16);
        this.decals.stampScorch(pt.x, v.y, pt.z, 1.8);
        if (v.isPlayer) {
          this.audio.playImpact(Math.min(1, impactSpeed / 26));
          this.cameraRig.addShake(Math.min(0.95, impactSpeed / 24));
          if (impactSpeed > 18 && !this.reducedMotion) {
            this.hitStopTimer = 0.042; // Crisp 42ms impact hit-stop!
          }
        }
      },
      onSkid: (v) => {
        const fx = -Math.sin(v.heading);
        const fz = -Math.cos(v.heading);
        const rx = -fz;
        const rz = fx;
        const backX = v.x - fx * 1.25;
        const backZ = v.z - fz * 1.25;
        for (const side of [-0.88, 0.88]) {
          const tx = backX + rx * side;
          const tz = backZ + rz * side;
          this.decals.stampSkid(tx, v.y, tz, v.heading, 0.38, 1.55);
          const smokeCol =
            v.driftCharge >= 2.0 ? '#d65cff'
              : v.driftCharge >= 1.2 ? '#ff9d2e'
              : v.surface === 'dirt' ? '#d98a54'
              : v.surface === 'snow' ? '#e6f4ff'
              : '#cbd5e8';
          this.particles.emitTireSmoke(tx, v.y, tz, v.vx, v.vz, smokeCol, 1);
        }
      },
      onLap: (v, newLap) => {
        if (newLap > this.trackSpec.laps) {
          v.finished = true;
          v.finishTime = this.raceTime;
          if (v.isPlayer && this.mode === 'racing') {
            this._finishRace();
          }
        } else if (v.isPlayer) {
          const isFinal = newLap === this.trackSpec.laps;
          this.audio.playLap(isFinal);
          this.ui.showBanner(isFinal ? 'FINAL LAP!' : `LAP ${newLap}/${this.trackSpec.laps}`, isFinal ? '#ffbe3d' : this.trackSpec.accent, 1.4);
        }
      },
    };

    const playerInput = this.mode === 'racing' ? this.input.sample() : null;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v.isPlayer && this.mode === 'racing') {
        stepVehicle(v, playerInput, this.spline, dt, this.trackSpec, callbacks, 1.0);
      } else {
        const aiCmd = this.ai.computeInput(
          v,
          this.vehicles,
          this.player,
          this.spline,
          this.save.difficulty,
          this.elapsed,
          dt
        );
        stepVehicle(v, aiCmd.input, this.spline, dt, this.trackSpec, callbacks, aiCmd.speedMul);
      }
    }

    // Car-to-car collisions + heavy slam Hit-Stop
    resolveCarCollisions(this.vehicles, {
      onCarCollision: (a, b, rel, pt) => {
        this.particles.emitSparks(pt.x, pt.y, pt.z, Math.min(28, Math.floor(rel * 1.5)), '#ffd04d', 17);
        this.decals.stampScorch(pt.x, Math.min(a.y, b.y), pt.z, 2.0);
        if (a.isPlayer || b.isPlayer) {
          this.audio.playImpact(Math.min(1, rel / 22));
          this.cameraRig.addShake(Math.min(1.0, rel / 18));
          if (rel > 14 && !this.reducedMotion) {
            this.hitStopTimer = 0.048; // 48ms car-slam hit-stop!
          }
        }
      },
    });

    // Update live race rankings (1..6)
    const sorted = [...this.vehicles].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    sorted.forEach((v, idx) => {
      v.rank = idx + 1;
    });
  }

  _finishRace() {
    this.mode = 'finished';
    const rank = this.player.rank;
    const stars = rank === 1 ? 3 : rank <= 2 ? 2 : rank <= 3 ? 1 : 0;
    const tid = this.trackSpec.id;

    if (rank === 1) this.save.wins = (this.save.wins || 0) + 1;
    if ((this.save.stars[tid] || 0) < stars) this.save.stars[tid] = stars;
    const prevBest = this.save.bestTimes[tid];
    const isNewBest = !prevBest || this.raceTime < prevBest;
    if (isNewBest) this.save.bestTimes[tid] = this.raceTime;
    writeSave(this.save);

    this.audio.playFinish(rank <= 3);

    // Estimate finish times for any AI cars still behind player so results table is complete
    const results = [...this.vehicles]
      .sort((a, b) => a.rank - b.rank)
      .map((v) => {
        let t = v.finishTime;
        if (!v.finished) {
          const remain = Math.max(2, this.spline.totalLength * this.trackSpec.laps - v.totalProgress);
          t = this.raceTime + remain / Math.max(25, v.speed || 48);
        }
        return {
          rank: v.rank,
          name: v.name,
          emoji: v.emoji,
          isPlayer: v.isPlayer,
          paintHex: getPaint(v.paintId).hex,
          time: t,
        };
      });

    this.ui.showResults({
      rank,
      stars,
      raceTime: this.raceTime,
      isNewBest,
      results,
      trackSpec: this.trackSpec,
    });
  }

  _syncVisuals(dt) {
    let lightIdx = 0;
    const pushLight = (x, z, colHex, intensity, radius) => {
      if (lightIdx >= LIGHT_SLOTS) return;
      this.lightUniforms.positions.value[lightIdx].set(x, z, intensity, radius);
      this.lightUniforms.colors.value[lightIdx].set(colHex);
      lightIdx++;
    };

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const rig = this.rigs.get(v.id);
      if (!rig) continue;
      syncCarRig(rig, v, this.elapsed);

      const fx = -Math.sin(v.heading);
      const fz = -Math.cos(v.heading);

      // Headlight & nitro road light spill for player + nearest rivals
      if (v.isPlayer || i < 3) {
        pushLight(v.x + fx * 4.5, v.z + fz * 4.5, '#e8f6ff', 0.42, 6.2);
        if (v.flameIntensity > 0.1) {
          pushLight(v.x - fx * 3.0, v.z - fz * 3.0, rig.paintHex, 0.75 * v.flameIntensity, 4.6);
        }
      }

      // Emit GPU nitro exhaust particles
      if (v.flameIntensity > 0.25 && Math.random() < dt * 75) {
        this.particles.emitNitroTrail(
          v.x - fx * 2.4,
          v.y + 0.62,
          v.z - fz * 2.4,
          -fx,
          -fz,
          rig.paintHex
        );
      }
    }

    while (lightIdx < LIGHT_SLOTS) {
      this.lightUniforms.positions.value[lightIdx++].z = 0;
    }

    // Spawn ambient world particles (rain, canyon dust, stardust, coastal fireflies, alpine snow)
    if (this.player && !this.paused && this.trackSpec.ambientType) {
      this.particles.emitAmbient(
        this.trackSpec.ambientType,
        this.player.x,
        this.player.y,
        this.player.z,
        dt
      );
    }

    this.particles.update(dt);
    this.levelBuilder.update(dt, this.elapsed, this.player);
  }
}

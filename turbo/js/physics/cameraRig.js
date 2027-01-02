// Smooth spring-damped chase camera with speed FOV scaling, drift look-ahead,
// micro screen shake, Depth-of-Field parameters, and interactive garage turntable orbit.

import * as THREE from '../../vendor/three-kit.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapAngle = (a) => {
  while (a > PI) a -= PI * 2;
  while (a < -PI) a += PI * 2;
  return a;
};

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3(0, 4, 10);
    this.look = new THREE.Vector3(0, 1, 0);
    this.followHeading = 0;
    this.driftLookX = 0;
    this.fov = 60;
    this.shake = 0;
    this.dofStrength = 0;
    this.rushStrength = 0;

    // Interactive garage orbit state
    this.orbitAngle = 0.62;
    this.orbitPitch = 0.24;
    this.orbitVel = 0;
    this.dragging = false;
    this.victoryAngle = 0;
    this.snapNext = true;
  }

  snap() {
    this.snapNext = true;
  }

  addShake(amount) {
    this.shake = Math.min(1.4, this.shake + amount);
  }

  nudgeOrbit(deltaX, deltaY = 0) {
    this.orbitAngle -= deltaX * 0.0085;
    this.orbitPitch = clamp(this.orbitPitch + deltaY * 0.004, 0.1, 0.56);
    this.orbitVel = -deltaX * 0.015;
  }

  updateGarage(dt, aspect, reducedMotion = false, viewW = 1280, viewH = 800) {
    if (!this.dragging) {
      if (Math.abs(this.orbitVel) > 0.001) {
        this.orbitAngle += this.orbitVel;
        this.orbitVel *= Math.exp(-5 * dt);
      } else if (!reducedMotion) {
        this.orbitAngle += dt * 0.24;
      }
    }

    const landscape = aspect >= 1.05;
    const dist = landscape ? 7.6 : 9.8;
    const targetY = 0.85;
    const camX = Math.sin(this.orbitAngle) * Math.cos(this.orbitPitch) * dist;
    const camY = 1.05 + Math.sin(this.orbitPitch) * dist * 0.65;
    const camZ = Math.cos(this.orbitAngle) * Math.cos(this.orbitPitch) * dist;

    this.pos.set(camX, camY, camZ);
    this.look.set(0, targetY, 0);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);

    const targetFov = landscape ? 38 : 42;
    this.fov += (targetFov - this.fov) * Math.min(1, 8 * dt);
    this.camera.fov = this.fov;
    if (landscape) {
      // Shift car into the open right-hand showroom bay clear of the left garage panel
      this.camera.setViewOffset(viewW, viewH, -viewW * 0.17, viewH * 0.02, viewW, viewH);
    } else {
      // Shift car into the open upper showroom bay clear of the bottom mobile drawer
      this.camera.setViewOffset(viewW, viewH, 0, viewH * 0.23, viewW, viewH);
    }
    this.camera.updateProjectionMatrix();

    // Subtle artistic DoF in the turntable showcase
    this.dofStrength += (0.55 - this.dofStrength) * Math.min(1, 6 * dt);
    this.rushStrength += (0 - this.rushStrength) * Math.min(1, 8 * dt);
  }

  updateRace(dt, vehicle, aspect, reducedMotion = false) {
    this.camera.clearViewOffset();
    const snap = this.snapNext;
    const kHeading = snap ? 1 : 1 - Math.exp(-6.2 * dt);
    this.followHeading = wrapAngle(this.followHeading + wrapAngle(vehicle.heading - this.followHeading) * kHeading);

    const fx = -Math.sin(this.followHeading);
    const fz = -Math.cos(this.followHeading);
    const rx = -fz;
    const rz = fx;

    const speedRatio = clamp(vehicle.speed / 85, 0, 1.25);
    const boosting = vehicle.nitroOn || vehicle.padBoostTimer > 0 || vehicle.driftBoostTimer > 0;

    // Pull back slightly at high speed/nitro and drop slightly for dramatic low-angle sensation
    const portrait = aspect < 0.9;
    const followDist = (portrait ? 11.4 : 8.8) + speedRatio * 1.45 + (boosting ? 0.85 : 0);
    const followHeight = (portrait ? 4.35 : 3.45) + (vehicle.grounded ? 0 : 0.45);

    // Drift look-ahead shifts focus into the apex of the turn
    const targetDriftLook = vehicle.drifting
      ? vehicle.driftDir * 2.9
      : vehicle.steer * clamp(vehicle.speed / 40, 0, 1) * 1.3;
    this.driftLookX += (targetDriftLook - this.driftLookX) * Math.min(1, 5.5 * dt);

    const desiredPosX = vehicle.x - fx * followDist - rx * this.driftLookX * 0.38;
    const desiredPosY = vehicle.y + followHeight;
    const desiredPosZ = vehicle.z - fz * followDist - rz * this.driftLookX * 0.38;

    const kPos = snap ? 1 : 1 - Math.exp(-13 * dt);
    this.pos.x += (desiredPosX - this.pos.x) * kPos;
    this.pos.y += (desiredPosY - this.pos.y) * (snap ? 1 : 1 - Math.exp(-8.5 * dt));
    this.pos.z += (desiredPosZ - this.pos.z) * kPos;

    const desiredLookX = vehicle.x + fx * 11.5 + rx * this.driftLookX;
    const desiredLookY = vehicle.y + 1.55;
    const desiredLookZ = vehicle.z + fz * 11.5 + rz * this.driftLookX;

    const kLook = snap ? 1 : 1 - Math.exp(-11 * dt);
    this.look.x += (desiredLookX - this.look.x) * kLook;
    this.look.y += (desiredLookY - this.look.y) * kLook;
    this.look.z += (desiredLookZ - this.look.z) * kLook;

    this.snapNext = false;

    // Micro screen shake on impacts and nitro rumble
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const nitroShake = boosting && !reducedMotion ? 0.045 : 0;
    const totalShake = reducedMotion ? 0 : this.shake * 0.28 + nitroShake;

    this.camera.position.copy(this.pos);
    if (totalShake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * totalShake;
      this.camera.position.y += (Math.random() - 0.5) * totalShake * 0.8;
      this.camera.position.z += (Math.random() - 0.5) * totalShake;
    }
    this.camera.lookAt(this.look);

    // Speed-based FOV scaling
    const baseFov = portrait ? 68 : 58;
    const targetFov = reducedMotion
      ? baseFov
      : baseFov + speedRatio * 12 + (boosting ? 8.5 : 0);
    if (Math.abs(this.fov - targetFov) > 0.05) {
      this.fov += (targetFov - this.fov) * (snap ? 1 : Math.min(1, 7.5 * dt));
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }

    // Subtle edge DoF & radial speed rush during high-speed nitro
    const targetDof = reducedMotion ? 0 : (boosting ? 0.42 : speedRatio * 0.14);
    const targetRush = reducedMotion ? 0 : (boosting ? 1.0 : Math.max(0, speedRatio - 0.8) * 0.5);
    this.dofStrength += (targetDof - this.dofStrength) * Math.min(1, 6 * dt);
    this.rushStrength += (targetRush - this.rushStrength) * Math.min(1, 6 * dt);
  }

  updateVictory(dt, vehicle, reducedMotion = false) {
    if (!reducedMotion) this.victoryAngle += dt * 0.65;
    const dist = 8.4;
    const targetX = vehicle.x + Math.sin(this.victoryAngle) * dist;
    const targetY = vehicle.y + 2.8;
    const targetZ = vehicle.z + Math.cos(this.victoryAngle) * dist;
    this.pos.lerp(new THREE.Vector3(targetX, targetY, targetZ), Math.min(1, 4 * dt));
    this.look.lerp(new THREE.Vector3(vehicle.x, vehicle.y + 1.1, vehicle.z), Math.min(1, 6 * dt));
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
    this.dofStrength += (0.55 - this.dofStrength) * Math.min(1, 4 * dt);
    this.rushStrength += (0 - this.rushStrength) * Math.min(1, 6 * dt);
  }
}

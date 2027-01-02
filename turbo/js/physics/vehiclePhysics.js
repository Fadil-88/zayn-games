// Arcade vehicle dynamics: responsive steering, drifting + 3-tier mini-turbo, coyote time,
// ramp launches, off-tarmac grip, squash/stretch, secondary motion, and hit-stop collisions.

import { getCarClass } from '../core/config.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapAngle = (a) => {
  while (a > PI) a -= PI * 2;
  while (a < -PI) a += PI * 2;
  return a;
};

export function createVehicleState({
  id,
  name,
  emoji,
  carId,
  paintId,
  isPlayer = false,
  aiProfile = null,
}) {
  const spec = getCarClass(carId);
  return {
    id,
    name,
    emoji,
    carId,
    paintId,
    isPlayer,
    aiProfile,
    spec,
    phys: spec.physics,

    // Transform & kinematics
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    heading: 0, // 0 = -Z forward (standard Three.js forward)
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    grounded: true,
    airTime: 0,

    // Controls smoothed
    steer: 0,
    throttle: 0,
    brake: 0,
    nitroOn: false,
    nitro: 60, // 0..100

    // Drift & Coyote Time game feel
    drifting: false,
    driftDir: 0,
    driftCharge: 0, // 0..3.0 seconds -> Tiers at 0.55, 1.25, 2.1
    driftCoyote: 0, // Forgiving drift-release window (0.22s)
    driftBoostTimer: 0,
    driftBoostPower: 0,
    rampCoyote: 0, // Forgiving ramp-lip boost/jump window (0.18s)
    padBoostTimer: 0,
    zeroGTimer: 0,
    wasOnRamp: false,
    lastRampLaunchVy: 0,

    // Secondary motion & squash-stretch juice
    pitch: 0,
    roll: 0,
    visualYawSlip: 0,
    squashY: 1,
    squashVel: 0,
    stretchZ: 1,
    wheelSpin: 0,
    wheelSteer: 0,
    susp: [0, 0, 0, 0], // FL, FR, RL, RR vertical offsets
    spoilerAngle: 0,
    spoilerHeight: 0,
    antennaX: 0,
    antennaZ: 0,
    antennaVx: 0,
    antennaVz: 0,
    flameIntensity: 0,
    brakeLight: 0,

    // Track progression & race telemetry
    splineIdx: -1,
    s: 0,
    lastS: 0,
    lateral: 0,
    lap: 1,
    totalProgress: 0,
    finished: false,
    finishTime: 0,
    rank: 1,
    surface: 'tarmac',
    wrongWay: false,
    skidCooldown: 0,
    wallCooldown: 0,
    padCooldown: 0,
  };
}

export function placeVehicleOnGrid(v, spline, gridSlot) {
  // Staggered 2-wide starting grid behind the start/finish line
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -1 : 1;
  const s = spline.wrapS(spline.totalLength - 14 - row * 10.5);
  const lateral = col * 3.6;
  const { point, frame } = spline.getWorldPoint(s, lateral, 0.05);

  v.x = point.x;
  v.y = point.y;
  v.z = point.z;
  v.vx = 0;
  v.vy = 0;
  v.vz = 0;
  v.heading = Math.atan2(-frame.tangent.x, -frame.tangent.z);
  v.speed = 0;
  v.forwardSpeed = 0;
  v.lateralSpeed = 0;
  v.grounded = true;
  v.airTime = 0;
  v.drifting = false;
  v.driftDir = 0;
  v.driftCharge = 0;
  v.driftCoyote = 0;
  v.driftBoostTimer = 0;
  v.padBoostTimer = 0;
  v.rampCoyote = 0;
  v.zeroGTimer = 0;
  v.nitro = 55;
  v.nitroOn = false;
  v.squashY = 1;
  v.squashVel = 0;
  v.stretchZ = 1;
  v.pitch = 0;
  v.roll = 0;
  v.visualYawSlip = 0;
  v.splineIdx = frame.idx;
  v.s = s;
  v.lastS = s;
  v.lateral = lateral;
  v.lap = 1;
  v.totalProgress = s - spline.totalLength; // Negative until crossing start line
  v.finished = false;
  v.finishTime = 0;
  v.wrongWay = false;
}

export function stepVehicle(v, input, spline, dt, trackSpec, callbacks = {}, speedMul = 1) {
  const P = v.phys;
  const proj = spline.projectPoint(v.x, v.y, v.z, v.splineIdx);
  v.splineIdx = proj.idx;
  v.surface = proj.surface;

  // Forward & right unit vectors in horizontal plane (0 heading = -Z)
  const fx = -Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const rx = -fz;
  const rz = fx;

  let fwd = v.vx * fx + v.vz * fz;
  let lat = v.vx * rx + v.vz * rz;

  // Smooth steering response
  const targetSteer = clamp(input.steer || 0, -1, 1);
  v.steer += (targetSteer - v.steer) * Math.min(1, 15 * dt);
  v.throttle = clamp(input.throttle || 0, -1, 1);
  v.brake = clamp(input.brake || 0, 0, 1);

  // Nitro consumption & passive regen
  const wantsNitro = !!input.nitro && v.nitro > 1;
  if (wantsNitro && !v.nitroOn && v.nitro > 10) {
    v.nitroOn = true;
    v.stretchZ = 1.12;
    v.squashY = 0.91;
    callbacks.onNitroStart?.(v);
  }
  if (!wantsNitro || v.nitro <= 0.5) {
    v.nitroOn = false;
  }
  if (v.nitroOn) {
    v.nitro = Math.max(0, v.nitro - 29 * dt);
  } else {
    const passiveGain = v.drifting ? 18 : 3.2;
    v.nitro = Math.min(100, v.nitro + passiveGain * dt);
  }

  // Decay active timers
  if (v.driftBoostTimer > 0) v.driftBoostTimer = Math.max(0, v.driftBoostTimer - dt);
  if (v.padBoostTimer > 0) v.padBoostTimer = Math.max(0, v.padBoostTimer - dt);
  if (v.zeroGTimer > 0) v.zeroGTimer = Math.max(0, v.zeroGTimer - dt);
  if (v.wallCooldown > 0) v.wallCooldown = Math.max(0, v.wallCooldown - dt);
  if (v.padCooldown > 0) v.padCooldown = Math.max(0, v.padCooldown - dt);
  if (v.skidCooldown > 0) v.skidCooldown = Math.max(0, v.skidCooldown - dt);

  // Drift initiation, charge, and Coyote Time boost release
  const driftInput = !!input.drift;
  if (v.grounded && driftInput && fwd > 20 && Math.abs(v.steer) > 0.16) {
    if (!v.drifting) {
      v.drifting = true;
      v.driftDir = Math.sign(v.steer);
    }
    v.driftCoyote = 0.22; // Generous 220ms touch-friendly coyote window
    v.driftCharge = Math.min(3.0, v.driftCharge + dt * (0.85 + Math.abs(v.steer) * 0.45));
  } else if (v.drifting) {
    v.driftCoyote -= dt;
    if (!driftInput || fwd < 14 || !v.grounded || v.driftCoyote <= 0) {
      // Evaluate 3-tier Drift Mini-Turbo on release
      if (v.driftCharge >= 0.55 && v.grounded) {
        const tier = v.driftCharge >= 2.0 ? 3 : v.driftCharge >= 1.2 ? 2 : 1;
        v.driftBoostTimer = tier === 3 ? 1.55 : tier === 2 ? 1.05 : 0.65;
        v.driftBoostPower = tier === 3 ? 18 : tier === 2 ? 13 : 9;
        v.nitro = Math.min(100, v.nitro + tier * 10);
        v.stretchZ = 1.1;
        v.squashY = 0.92;
        callbacks.onDriftBoost?.(v, tier);
      }
      v.drifting = false;
      v.driftDir = 0;
      v.driftCharge = 0;
      v.driftCoyote = 0;
    }
  }

  // Surface grip & speed penalties (Off-Road Buggy shines on dirt/sand/snow/shortcuts!)
  const offRoad =
    !proj.shortcutInfo.inShortcut && Math.abs(proj.lateral) > proj.halfWidth * 0.94
      ? true
      : proj.surface === 'sand' || proj.surface === 'dirt' || proj.surface === 'snow';
  const surfaceFactor = offRoad ? P.offroadGrip : 1.0;

  // Target speed & longitudinal acceleration
  const boostBonus =
    (v.driftBoostTimer > 0 ? v.driftBoostPower : 0) +
    (v.padBoostTimer > 0 ? 22 : 0);
  const baseTop = (v.nitroOn ? P.nitroSpeed : P.maxSpeed) * speedMul * (0.86 + 0.14 * surfaceFactor) + boostBonus;

  if (v.grounded) {
    let accelForce = 0;
    const activeGas = v.nitroOn || v.padBoostTimer > 0 ? 1 : v.throttle;
    if (activeGas > 0) {
      const ratio = clamp(1 - fwd / Math.max(1, baseTop), -0.4, 1);
      accelForce = P.accel * activeGas * (0.45 + 0.85 * Math.max(0, ratio)) * (v.nitroOn ? 1.55 : 1);
      if (v.padBoostTimer > 0 || v.driftBoostTimer > 0) accelForce += 24;
    } else if (activeGas < 0) {
      accelForce = fwd > 3 ? -P.brake * Math.abs(activeGas) : -24 * Math.abs(activeGas);
    } else {
      // Gentle rolling drag
      accelForce = -fwd * 0.55;
    }

    if (v.brake > 0 && !v.drifting) {
      accelForce -= P.brake * v.brake * (fwd > 0 ? 1 : -0.35);
    }

    fwd += accelForce * dt;
    fwd = clamp(fwd, -22, baseTop + 14);

    // Steering angular velocity
    const speedFactor = clamp(Math.abs(fwd) / 14, 0, 1);
    const highSpeedStability = 1 - clamp((fwd - 40) / 140, 0, 0.28);
    let steerCmd = v.steer;
    if (v.drifting) {
      // Allow counter-steering while keeping car sweeping through the drift arc
      steerCmd = v.driftDir * 0.42 + v.steer * 0.85;
    }
    const turnRate = P.steerRate * (v.drifting ? P.driftTurnBoost : 1) * speedFactor * highSpeedStability;
    v.heading = wrapAngle(v.heading + steerCmd * turnRate * dt * (fwd >= -0.5 ? 1 : -1));

    // Lateral tire friction (low during drift for controlled sideways slide)
    const latGrip = (v.drifting ? P.driftGrip : P.grip) * surfaceFactor;
    lat *= Math.exp(-latGrip * dt);
    if (v.drifting) {
      lat -= v.driftDir * Math.min(18, fwd * 0.24) * dt * 2.2;
    }
  } else {
    // Airborne: gentle air control + nitro thrust in air
    if (v.nitroOn) fwd = Math.min(baseTop, fwd + 16 * dt);
    v.heading = wrapAngle(v.heading + v.steer * 0.55 * dt);
    lat *= Math.exp(-0.4 * dt);

    // Coyote-time jump boost if player taps Nitro right after leaving a ramp lip
    if (v.rampCoyote > 0) {
      v.rampCoyote -= dt;
      if (v.nitroOn) {
        v.vy = Math.max(v.vy, v.lastRampLaunchVy * 0.72 + 4);
        v.rampCoyote = 0;
      }
    }
  }

  // Reconstruct world XZ velocity from updated heading
  const nfx = -Math.sin(v.heading);
  const nfz = -Math.cos(v.heading);
  const nrx = -nfz;
  const nrz = nfx;
  v.vx = nfx * fwd + nrx * lat;
  v.vz = nfz * fwd + nrz * lat;

  // Vertical physics (gravity, ramps, zero-G pads, landings)
  const grav = (v.zeroGTimer > 0 ? 13 : trackSpec.gravity || 34);
  v.vy -= grav * dt;

  v.x += v.vx * dt;
  v.y += v.vy * dt;
  v.z += v.vz * dt;

  // Re-project after move for accurate ground contact & barrier containment
  const post = spline.projectPoint(v.x, v.y, v.z, v.splineIdx);
  v.splineIdx = post.idx;
  v.lateral = post.lateral;

  // Ramp launch detection
  if (post.rampInfo.onRamp && v.grounded) {
    v.wasOnRamp = true;
    v.lastRampLaunchVy = post.rampInfo.launchVy;
    if (post.rampInfo.zeroG) v.zeroGTimer = 1.65;
    if (post.rampInfo.nearLip && fwd > 22) {
      const launchScale = clamp(fwd / 58, 0.65, 1.35);
      v.vy = post.rampInfo.launchVy * launchScale;
      v.grounded = false;
      v.wasOnRamp = false;
      v.rampCoyote = 0.18;
      v.squashY = 1.15;
      v.stretchZ = 0.92;
      callbacks.onRampLaunch?.(v, post.rampInfo.zeroG);
    }
  } else if (v.wasOnRamp && !post.rampInfo.onRamp && v.grounded && fwd > 18) {
    // Player crossed ramp lip between steps: honor launch!
    const launchScale = clamp(fwd / 58, 0.65, 1.35);
    v.vy = v.lastRampLaunchVy * launchScale;
    v.grounded = false;
    v.wasOnRamp = false;
    v.rampCoyote = 0.18;
    callbacks.onRampLaunch?.(v, v.zeroGTimer > 0);
  }

  // Ground contact & landing squash-stretch
  const groundY = post.surfaceY;
  if (v.y <= groundY + 0.04) {
    if (!v.grounded && v.airTime > 0.22) {
      const impact = clamp(-v.vy / 26, 0.18, 1.0);
      v.squashY = 1 - impact * 0.24;
      v.stretchZ = 1 + impact * 0.14;
      v.squashVel = impact * 2.2;
      callbacks.onLanding?.(v, impact);
    }
    v.y = groundY;
    if (v.vy < 0) v.vy = 0;
    v.grounded = true;
    v.airTime = 0;
    if (!post.rampInfo.onRamp) v.wasOnRamp = false;
  } else if (v.y > groundY + 0.45) {
    v.grounded = false;
    v.airTime += dt;
  } else if (v.grounded) {
    // Glue gently to downhill slopes unless launching
    v.y = groundY;
    v.vy = 0;
  }

  // Track boundary walls (allowing shortcut corridors where present!)
  let minLat = -post.halfWidth + 1.35;
  let maxLat = post.halfWidth - 1.35;
  if (post.shortcutInfo.inShortcut) {
    minLat = Math.min(minLat, post.shortcutInfo.centerLat - post.shortcutInfo.halfW + 1.2);
    maxLat = Math.max(maxLat, post.shortcutInfo.centerLat + post.shortcutInfo.halfW - 1.2);
  }

  if (post.lateral < minLat || post.lateral > maxLat) {
    const clampedLat = clamp(post.lateral, minLat, maxLat);
    const corr = clampedLat - post.lateral;
    v.x += post.right.x * corr;
    v.z += post.right.z * corr;

    const wallNx = Math.sign(corr) * post.right.x;
    const wallNz = Math.sign(corr) * post.right.z;
    const intoWall = v.vx * wallNx + v.vz * wallNz;
    if (intoWall < 0) {
      const impactSpeed = -intoWall;
      v.vx -= wallNx * intoWall * 1.38;
      v.vz -= wallNz * intoWall * 1.38;
      // Gently align car along wall tangent so kids never get wedged perpendicular
      const roadYaw = Math.atan2(-post.tangent.x, -post.tangent.z);
      const yawDiff = wrapAngle(roadYaw - v.heading);
      v.heading = wrapAngle(v.heading + clamp(yawDiff, -0.45, 0.45) * Math.min(1, dt * 8));
      v.vx *= 0.9;
      v.vz *= 0.9;

      if (impactSpeed > 9 && v.wallCooldown <= 0) {
        v.wallCooldown = 0.25;
        v.squashY = 0.88;
        v.stretchZ = 0.9;
        callbacks.onWallHit?.(v, impactSpeed, { x: v.x - wallNx * 1.1, y: v.y + 0.6, z: v.z - wallNz * 1.1 });
      }
    }
  }

  // Boost pad pickups along spline
  if (v.padCooldown <= 0 && v.grounded) {
    for (let i = 0; i < spline.boostPads.length; i++) {
      const pad = spline.boostPads[i];
      const padS = pad.u * spline.totalLength;
      const ds = Math.abs(spline.deltaS(post.s, padS));
      if (ds < 4.8 && Math.abs(post.lateral - pad.lateral) < 3.1) {
        v.padBoostTimer = 1.15;
        v.padCooldown = 0.6;
        v.nitro = Math.min(100, v.nitro + 22);
        v.stretchZ = 1.13;
        v.squashY = 0.9;
        callbacks.onBoostPad?.(v, pad);
        break;
      }
    }
  }

  // Lap & race progress tracking
  const dS = spline.deltaS(v.s, post.s);
  if (Math.abs(dS) < spline.totalLength * 0.25) {
    v.totalProgress += dS;
  }
  const prevLap = v.lap;
  v.lap = Math.max(1, Math.floor(v.totalProgress / spline.totalLength) + 1);
  if (v.lap > prevLap && !v.finished) {
    callbacks.onLap?.(v, v.lap);
  }
  v.lastS = v.s;
  v.s = post.s;

  // Detect wrong-way driving
  const dotForward = nfx * post.tangent.x + nfz * post.tangent.z;
  v.wrongWay = dotForward < -0.35 && fwd > 6;

  // Update telemetry & secondary motion springs
  v.forwardSpeed = fwd;
  v.lateralSpeed = lat;
  v.speed = Math.hypot(v.vx, v.vz);
  v.wheelSpin += fwd * dt * 2.1;
  v.wheelSteer += (v.steer * 0.48 - v.wheelSteer) * Math.min(1, 14 * dt);

  // Squash & stretch harmonic spring back to (1, 1)
  const kSpring = 72;
  const kDamp = 9.5;
  v.squashVel += ((1 - v.squashY) * kSpring - v.squashVel * kDamp) * dt;
  v.squashY = clamp(v.squashY + v.squashVel * dt, 0.72, 1.28);
  v.stretchZ += (1 - v.stretchZ) * Math.min(1, 10 * dt);

  // Chassis pitch (road slope + accel squat + air nose tilt) and roll (cornering + road bank)
  const roadSlopePitch = Math.asin(clamp(post.tangent.y, -0.5, 0.5));
  const rampPitch = post.rampInfo.onRamp ? Math.atan(post.rampInfo.slope) : 0;
  const targetPitch = v.grounded
    ? roadSlopePitch + rampPitch + (v.nitroOn ? 0.055 : 0) - (v.brake > 0.2 ? 0.05 : 0)
    : clamp(v.vy * 0.02, -0.32, 0.36);
  const bankRoll = Math.asin(clamp(post.right.y, -0.45, 0.45));
  const turnRoll = -v.steer * clamp(fwd / 45, 0, 1) * (0.09 + P.suspensionTravel * 0.35);
  v.pitch += (targetPitch - v.pitch) * Math.min(1, 10 * dt);
  v.roll += (bankRoll + turnRoll - v.roll) * Math.min(1, 10 * dt);

  // Extra visual yaw slip while drifting for dramatic arcade angle
  const targetSlip = v.drifting ? v.driftDir * (0.2 + Math.min(0.16, v.driftCharge * 0.08)) : 0;
  v.visualYawSlip += (targetSlip - v.visualYawSlip) * Math.min(1, 9 * dt);

  // Independent per-wheel suspension compression & bumpy surface vibration
  const bump = v.grounded ? Math.sin(v.s * 1.4 + v.id * 2) * (offRoad ? 0.08 : 0.015) * clamp(v.speed / 40, 0, 1) : -P.suspensionTravel * 0.55;
  const rollShift = turnRoll * 0.55;
  const pitchShift = (v.nitroOn ? 0.05 : v.brake > 0.2 ? -0.05 : 0);
  const travel = P.suspensionTravel;
  const targets = [
    clamp(bump + rollShift - pitchShift, -travel, travel),
    clamp(bump - rollShift - pitchShift, -travel, travel),
    clamp(-bump + rollShift + pitchShift, -travel, travel),
    clamp(-bump - rollShift + pitchShift, -travel, travel),
  ];
  for (let i = 0; i < 4; i++) {
    v.susp[i] += (targets[i] - v.susp[i]) * Math.min(1, 16 * dt);
  }

  // Active aero rear spoiler (rises at speed, pitches up as airbrake on braking!)
  const targetSpoilerH = clamp((v.speed - 30) / 40, 0, 1);
  const targetSpoilerA = v.brake > 0.25 && v.speed > 20 ? 0.42 : v.nitroOn ? -0.14 : 0.08 * targetSpoilerH;
  v.spoilerHeight += (targetSpoilerH - v.spoilerHeight) * Math.min(1, 7 * dt);
  v.spoilerAngle += (targetSpoilerA - v.spoilerAngle) * Math.min(1, 11 * dt);

  // Wobbling antenna secondary motion spring
  const antTargetX = -v.steer * clamp(v.speed / 50, 0, 1) * 0.45 - lat * 0.02;
  const antTargetZ = clamp(fwd / 65, -0.3, 0.7) + (v.nitroOn ? 0.35 : 0);
  v.antennaVx += ((antTargetX - v.antennaX) * 48 - v.antennaVx * 5.2) * dt;
  v.antennaVz += ((antTargetZ - v.antennaZ) * 48 - v.antennaVz * 5.2) * dt;
  v.antennaX = clamp(v.antennaX + v.antennaVx * dt, -0.75, 0.75);
  v.antennaZ = clamp(v.antennaZ + v.antennaVz * dt, -0.6, 0.95);

  // Flame & brake light states
  const flameTarget = v.nitroOn || v.padBoostTimer > 0 ? 1 : v.driftBoostTimer > 0 ? 0.75 : 0;
  v.flameIntensity += (flameTarget - v.flameIntensity) * Math.min(1, 14 * dt);
  v.brakeLight += ((v.brake > 0.15 || v.drifting ? 1 : 0.15) - v.brakeLight) * Math.min(1, 16 * dt);

  // Emit drift skid marks & smoke
  if (v.grounded && (v.drifting || (v.brake > 0.5 && v.speed > 25)) && v.skidCooldown <= 0) {
    v.skidCooldown = 0.045;
    callbacks.onSkid?.(v, post);
  }

  return post;
}

export function resolveCarCollisions(vehicles, callbacks = {}) {
  const minDist = 3.15;
  for (let i = 0; i < vehicles.length; i++) {
    const a = vehicles[i];
    for (let j = i + 1; j < vehicles.length; j++) {
      const b = vehicles[j];
      if (Math.abs(a.y - b.y) > 2.2) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= minDist || dist < 0.0001) continue;

      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      const totalMass = a.phys.mass + b.phys.mass;
      const shareA = b.phys.mass / totalMass;
      const shareB = a.phys.mass / totalMass;

      a.x -= nx * overlap * shareA;
      a.z -= nz * overlap * shareA;
      b.x += nx * overlap * shareB;
      b.z += nz * overlap * shareB;

      const rvx = a.vx - b.vx;
      const rvz = a.vz - b.vz;
      const rel = rvx * nx + rvz * nz;
      if (rel > 0) {
        const restitution = 0.55;
        const impulse = rel * (1 + restitution);
        a.vx -= nx * impulse * shareA;
        a.vz -= nz * impulse * shareA;
        b.vx += nx * impulse * shareB;
        b.vz += nz * impulse * shareB;

        if (rel > 6.5) {
          a.squashY = 0.89;
          b.squashY = 0.89;
          callbacks.onCarCollision?.(a, b, rel, {
            x: (a.x + b.x) * 0.5,
            y: (a.y + b.y) * 0.5 + 0.7,
            z: (a.z + b.z) * 0.5,
          });
        }
      }
    }
  }
}

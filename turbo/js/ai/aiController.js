// Competitive arcade AI controller for the 5 rival racers:
// Computes racing lines from upcoming curvature, overtakes slower cars, avoids collisions,
// uses boost pads/shortcuts, drifts through sharp turns, and applies fair difficulty rubber-banding.

import { DIFFICULTIES } from '../core/config.js';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapAngle = (a) => {
  while (a > PI) a -= PI * 2;
  while (a < -PI) a += PI * 2;
  return a;
};

export class AIController {
  constructor() {
    this.laneOffsets = new Map();
    this.wobbleSeeds = new Map();
  }

  reset(vehicles) {
    this.laneOffsets.clear();
    this.wobbleSeeds.clear();
    vehicles.forEach((v, idx) => {
      if (!v.isPlayer) {
        this.laneOffsets.set(v.id, v.aiProfile?.laneBias || 0);
        this.wobbleSeeds.set(v.id, idx * 1.7 + Math.random() * 4);
      }
    });
  }

  computeInput(v, allVehicles, player, spline, difficultyName, timeSec, dt) {
    const diff = DIFFICULTIES[difficultyName] || DIFFICULTIES.Easy;
    const profile = v.aiProfile || { baseSkill: 0.94, laneBias: 0, aggression: 0.6 };
    const seed = this.wobbleSeeds.get(v.id) || 0;

    // Look ahead distance scales with speed for smooth arc tracking
    const lookDist = clamp(18 + v.speed * 0.42, 18, 46);
    const farLookDist = lookDist * 1.65;
    const ahead = spline.getSampleAtS(v.s + lookDist);
    const farAhead = spline.getSampleAtS(v.s + farLookDist);

    // Racing line: hug inside apex on tight turns, sweep naturally on straights
    const curveApex = clamp(-farAhead.curvature * 140, -0.62, 0.62);
    let targetLaneFrac = profile.laneBias * 0.55 + curveApex + Math.sin(timeSec * 0.45 + seed) * 0.14;

    // Opportunistically aim for upcoming boost pads
    for (let i = 0; i < spline.boostPads.length; i++) {
      const bp = spline.boostPads[i];
      const ds = spline.deltaS(v.s, bp.u * spline.totalLength);
      if (ds > 8 && ds < 42) {
        const padFrac = bp.lateral / (ahead.width * 0.5);
        if (Math.abs(padFrac - targetLaneFrac) < 0.55) {
          targetLaneFrac = padFrac;
          break;
        }
      }
    }

    // Off-road rally / aggressive AI takes shortcuts!
    if (v.carId === 'buggy' || profile.aggression > 0.78) {
      for (let i = 0; i < spline.shortcuts.length; i++) {
        const sc = spline.shortcuts[i];
        const ds = spline.deltaS(v.s, sc.uStart * spline.totalLength);
        if ((ds > -40 && ds < 35) || (ahead.u >= sc.uStart && ahead.u <= sc.uEnd)) {
          targetLaneFrac = sc.side * 1.05;
          break;
        }
      }
    }

    // Collision avoidance & overtaking logic against all other cars on track
    let avoidShift = 0;
    for (let i = 0; i < allVehicles.length; i++) {
      const other = allVehicles[i];
      if (other.id === v.id) continue;
      const ds = spline.deltaS(v.s, other.s);
      if (ds > -2.5 && ds < 22) {
        const latGap = other.lateral - v.lateral;
        if (Math.abs(latGap) < 4.4) {
          // Pick open side with more road room
          const roomLeft = Math.abs(-ahead.width * 0.42 - other.lateral);
          const roomRight = Math.abs(ahead.width * 0.42 - other.lateral);
          const passDir = roomRight > roomLeft ? 1 : -1;
          const urgency = 1 - clamp(ds / 22, 0, 1);
          avoidShift += passDir * (0.45 + urgency * 0.5);
        }
      }
    }

    const desiredLane = clamp(targetLaneFrac + avoidShift, -0.78, 0.78);
    const prevLane = this.laneOffsets.get(v.id) ?? desiredLane;
    const smoothLane = prevLane + (desiredLane - prevLane) * Math.min(1, 3.8 * dt);
    this.laneOffsets.set(v.id, smoothLane);

    // Target world position along spline + chosen lateral lane
    const targetLat = smoothLane * (ahead.width * 0.45);
    const targetX = ahead.pos.x + ahead.right.x * targetLat;
    const targetZ = ahead.pos.z + ahead.right.z * targetLat;

    const desiredYaw = Math.atan2(-(targetX - v.x), -(targetZ - v.z));
    const yawErr = wrapAngle(desiredYaw - v.heading);
    const steer = clamp(yawErr * 2.15, -1, 1);

    // Drift cleanly through sharper curves
    const sharpCurve = Math.abs(farAhead.curvature) > 0.011 || Math.abs(yawErr) > 0.34;
    const drift = sharpCurve && v.speed > 36 && Math.abs(steer) > 0.35;
    const brake = Math.abs(yawErr) > 0.85 && v.speed > 32 ? 0.5 : 0;

    // Rubber-banding keeps the pack exciting without feeling unfair
    const gapToPlayer = player ? v.totalProgress - player.totalProgress : 0;
    let rubber = 1.0;
    if (gapToPlayer > 22) {
      // AI is ahead of player: ease off smoothly based on difficulty
      rubber -= clamp((gapToPlayer - 22) / 170, 0, 1) * diff.rubberAhead;
    } else if (gapToPlayer < -24) {
      // AI is behind player: catch-up push
      rubber += clamp((-gapToPlayer - 24) / 150, 0, 1) * diff.rubberBehind;
    }

    const speedMul = clamp(diff.aiSpeed * profile.baseSkill * rubber, 0.72, 1.15);

    // Fire Nitro on straightaways or when catching up
    const straight = Math.abs(farAhead.curvature) < 0.008 && Math.abs(yawErr) < 0.16;
    const nitro =
      straight &&
      v.nitro > 38 &&
      (gapToPlayer < -10 || Math.sin(timeSec * 0.8 + seed) > 1 - diff.nitroRate * 0.7);

    return {
      input: {
        steer,
        throttle: brake > 0 ? 0.45 : 1.0,
        brake,
        drift,
        nitro,
      },
      speedMul,
    };
  }
}

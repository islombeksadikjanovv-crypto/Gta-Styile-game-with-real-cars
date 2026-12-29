import { VehiclePhysicsSpec } from './vehicles';
import { BuildingCollider, WORLD_HALF_SIZE, COASTLINE_Z } from './worldData';
import {
  VehicleColliderProfile,
  VehicleDamageState,
  ImpactZone,
  createDefaultDamageState,
  resolveCarVsWorldColliders,
} from './vehicleCollision';

export interface CarState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number; // radians, 0 faces +Z, PI faces -Z
  steerAngle: number; // radians
  speedMs: number; // signed forward speed
  speedKmh: number;
  rpm: number; // 1000..8500
  gear: number; // -1 reverse, 0 neutral, 1..gearCount
  manualMode: boolean;
  nitro: number; // 0..100
  fuel: number; // 0..100
  condition: number; // 0..100
  isDrifting: boolean;
  bodyRoll: number;
  bodyPitch: number;
  wheelSpin: number;
  braking: boolean;
  reversing: boolean;
  collidedIntensity: number; // 0..1 for sound/shake juice
  lastImpactZone: ImpactZone | null;
  suspensionBounce: number; // vertical jolt in meters
  suspensionBounceVel: number;
  damage: VehicleDamageState;
  doorLeftOpen: number; // 0..1
  doorRightOpen: number; // 0..1
}

export interface CarInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 right, +1 left
  handbrake: boolean;
  nitro: boolean;
  shiftUp?: boolean;
  shiftDown?: boolean;
}

export function createInitialCarState(x: number, z: number, heading: number): CarState {
  return {
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    heading,
    steerAngle: 0,
    speedMs: 0,
    speedKmh: 0,
    rpm: 1000,
    gear: 1,
    manualMode: false,
    nitro: 100,
    fuel: 100,
    condition: 100,
    isDrifting: false,
    bodyRoll: 0,
    bodyPitch: 0,
    wheelSpin: 0,
    braking: false,
    reversing: false,
    collidedIntensity: 0,
    lastImpactZone: null,
    suspensionBounce: 0,
    suspensionBounceVel: 0,
    damage: createDefaultDamageState(),
    doorLeftOpen: 0,
    doorRightOpen: 0,
  };
}

export function stepCarPhysics(
  state: CarState,
  input: CarInput,
  spec: VehiclePhysicsSpec,
  dt: number,
  colliders: BuildingCollider[] = [],
  carRadiusOrProfile: number | VehicleColliderProfile = 2.0,
  wetGripMultiplier = 1.0,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  state.collidedIntensity = 0;

  // Forward and right unit vectors (heading 0 -> +Z)
  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  const rx = Math.cos(state.heading);
  const rz = -Math.sin(state.heading);

  // Decompose velocity into local car axes
  let forwardVel = state.vx * fx + state.vz * fz;
  let lateralVel = state.vx * rx + state.vz * rz;

  const maxSpeedMs = spec.maxSpeedKmh / 3.6;
  const maxReverseMs = 14;

  // Fuel scaling (never completely locks player out, limps gently at 0 fuel)
  const fuelFactor = state.fuel > 0.2 ? 1 : 0.35;
  const nitroActive = input.nitro && state.nitro > 1 && input.throttle > 0.1 && forwardVel > -0.5;
  const nitroMult = nitroActive ? 1.42 : 1.0;

  if (nitroActive) {
    state.nitro = Math.max(0, state.nitro - 22 * safeDt);
  } else {
    state.nitro = Math.min(100, state.nitro + (state.isDrifting ? 14 : 4.5) * safeDt);
  }

  // Manual shifting
  if (state.manualMode) {
    if (input.shiftUp && state.gear < spec.gearCount) state.gear += 1;
    if (input.shiftDown && state.gear > -1) state.gear -= 1;
  }

  // Acceleration / braking / reverse
  state.braking = false;
  state.reversing = false;
  let accelCmd = 0;

  const clampedWet = Math.max(0.55, Math.min(1.0, wetGripMultiplier));

  if (input.throttle > 0) {
    if (forwardVel < -1.0) {
      accelCmd = spec.brakeForce * input.throttle * clampedWet;
      state.braking = true;
    } else {
      const speedRatio = Math.min(1, Math.abs(forwardVel) / (maxSpeedMs * nitroMult));
      const powerCurve = Math.max(0.18, 1 - speedRatio * 0.72);
      const gearMult =
        state.manualMode && state.gear === 0
          ? 0
          : state.manualMode && state.gear > 0
            ? 0.85 + 0.15 * (spec.gearCount - state.gear + 1) / spec.gearCount
            : 1;
      accelCmd = spec.accelRate * input.throttle * powerCurve * fuelFactor * nitroMult * gearMult * (0.85 + 0.15 * clampedWet);
      if (state.fuel > 0) {
        state.fuel = Math.max(0, state.fuel - (0.045 + 0.09 * input.throttle) * safeDt * (nitroActive ? 1.6 : 1));
      }
    }
  } else if (input.brake > 0) {
    if (forwardVel > 1.2) {
      accelCmd = -spec.brakeForce * input.brake * clampedWet;
      state.braking = true;
    } else {
      accelCmd = -spec.accelRate * 0.55 * input.brake * fuelFactor * (0.85 + 0.15 * clampedWet);
      state.reversing = true;
    }
  }

  if (input.handbrake) {
    state.braking = true;
    const hbDrag = 11.5 * clampedWet * safeDt;
    if (Math.abs(forwardVel) <= hbDrag) forwardVel = 0;
    else forwardVel -= Math.sign(forwardVel) * hbDrag;
  }

  forwardVel += accelCmd * safeDt;

  // Aerodynamic & rolling resistance
  const drag = 0.00075 * forwardVel * Math.abs(forwardVel) + 0.36 * forwardVel;
  forwardVel -= drag * safeDt;

  // Clamp speeds
  const allowedTop = maxSpeedMs * (nitroActive ? 1.18 : 1.0);
  if (forwardVel > allowedTop) forwardVel = allowedTop;
  if (forwardVel < -maxReverseMs) forwardVel = -maxReverseMs;
  if (Math.abs(forwardVel) < 0.06 && input.throttle === 0 && input.brake === 0) {
    forwardVel = 0;
  }

  // Smooth steering response scaled down gracefully at high speeds for stability
  const speedAbs = Math.abs(forwardVel);
  const highSpeedStability = 1 / (1 + speedAbs * 0.032);
  const maxSteer = 0.52 * highSpeedStability + 0.14;
  const targetSteer = input.steer * maxSteer;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, safeDt * 11);

  // Turning angular velocity
  if (speedAbs > 0.25) {
    const dirSign = forwardVel >= -0.05 ? 1 : -1;
    const speedFactor = Math.min(1, speedAbs / 6.5);
    const driftBoost = input.handbrake ? 1.48 : 1.0;
    const yawRate = state.steerAngle * spec.steerResponse * speedFactor * driftBoost * dirSign * (0.8 + 0.2 * clampedWet);
    state.heading += yawRate * safeDt;
  }

  // Lateral tire grip & realistic drifting (reduced on wet/stormy roads)
  const gripFactor = (input.handbrake
    ? spec.gripLateral * (1 - spec.driftSlip * 0.72)
    : spec.gripLateral * (speedAbs > 18 ? 0.92 : 1.0)) * clampedWet;
  const latDamping = Math.exp(-gripFactor * safeDt);
  lateralVel *= latDamping;

  // Detect active drift state
  state.isDrifting = speedAbs > 7 && (Math.abs(lateralVel) > 2.2 || (input.handbrake && Math.abs(input.steer) > 0.2));

  // Recombine into world coordinates
  const nfx = Math.sin(state.heading);
  const nfz = Math.cos(state.heading);
  const nrx = Math.cos(state.heading);
  const nrz = -Math.sin(state.heading);
  state.vx = nfx * forwardVel + nrx * lateralVel;
  state.vz = nfz * forwardVel + nrz * lateralVel;

  // Move position
  state.x += state.vx * safeDt;
  state.z += state.vz * safeDt;

  // World perimeter & ocean boundary enforcement
  const maxBound = WORLD_HALF_SIZE - 18;
  if (state.x > maxBound) { state.x = maxBound; state.vx *= -0.3; state.collidedIntensity = Math.min(1, Math.abs(state.vx) / 14); }
  if (state.x < -maxBound) { state.x = -maxBound; state.vx *= -0.3; state.collidedIntensity = Math.min(1, Math.abs(state.vx) / 14); }
  if (state.z < -maxBound) { state.z = -maxBound; state.vz *= -0.3; state.collidedIntensity = Math.min(1, Math.abs(state.vz) / 14); }
  if (state.z > COASTLINE_Z - 6) {
    state.z = COASTLINE_Z - 6;
    state.vz = Math.min(0, -state.vz * 0.25);
  }

  // Accurate per-vehicle OBB vs building / wall / fence / tree / lamp / sign / barrier / parked car collision
  const profile: VehicleColliderProfile =
    typeof carRadiusOrProfile === 'number'
      ? {
          vehicleId: 'fallback',
          halfW: Math.max(0.85, carRadiusOrProfile * 0.52),
          halfL: Math.max(1.8, carRadiusOrProfile * 1.15),
          bodyHeight: 1.45,
          clearance: 0.18,
          frontZ: carRadiusOrProfile * 1.15,
          rearZ: -carRadiusOrProfile * 1.15,
          wheelBase: 2.7,
          wheelRadius: 0.36,
          massKg: spec.massKg,
          broadPhaseRadius: Math.hypot(carRadiusOrProfile * 0.52, carRadiusOrProfile * 1.15),
        }
      : carRadiusOrProfile;

  const hit = resolveCarVsWorldColliders(state, profile, colliders);
  if (hit && hit.collided) {
    if (hit.impactSpeedMs > 1.8) {
      const hitNorm = Math.min(1, hit.impactSpeedMs / 24);
      state.collidedIntensity = Math.max(state.collidedIntensity, hitNorm);
      state.lastImpactZone = hit.zone;
      state.suspensionBounceVel = Math.min(1.6, state.suspensionBounceVel + hit.suspensionImpulse);
      // Slight subtle pitch recoil on front/rear impact (capped to stay realistic)
      const recoil = Math.min(0.06, hit.impactSpeedMs * 0.0028);
      if (hit.zone === 'front') state.bodyPitch = Math.max(-0.075, state.bodyPitch - recoil);
      else if (hit.zone === 'rear') state.bodyPitch = Math.min(0.075, state.bodyPitch + recoil);
      else if (hit.zone === 'left') state.bodyRoll = Math.min(0.095, state.bodyRoll + recoil);
      else state.bodyRoll = Math.max(-0.095, state.bodyRoll - recoil);
    }
    // Recompute signed forward speed after rebound
    forwardVel = state.vx * nfx + state.vz * nfz;
  }

  // Update telemetry readouts
  state.speedMs = forwardVel;
  state.speedKmh = Math.abs(forwardVel) * 3.6;
  state.wheelSpin += (forwardVel / Math.max(0.25, profile.wheelRadius)) * safeDt;

  // Automatic transmission & RPM curve
  if (!state.manualMode) {
    if (forwardVel < -0.5) {
      state.gear = -1;
    } else if (state.speedKmh < 1) {
      state.gear = 1;
    } else {
      const gSpeed = maxSpeedMs / spec.gearCount;
      state.gear = Math.max(1, Math.min(spec.gearCount, Math.floor(speedAbs / Math.max(1, gSpeed * 0.96)) + 1));
    }
  }
  const gearTop = Math.max(5, (maxSpeedMs / spec.gearCount) * Math.max(1, Math.abs(state.gear)));
  const gearRatio = Math.min(1, speedAbs / gearTop);
  const targetRpm = state.gear === 0 ? 1200 + input.throttle * 6500 : 1100 + gearRatio * 6800 + (nitroActive ? 600 : 0);
  state.rpm += (Math.min(8500, targetRpm) - state.rpm) * Math.min(1, safeDt * 12);

  // Suspension spring-damper vertical bounce & weight transfer roll/pitch
  const springK = 52 * spec.suspensionStiffness;
  const damperC = 9.5;
  const springAccel = -springK * state.suspensionBounce - damperC * state.suspensionBounceVel;
  state.suspensionBounceVel += springAccel * safeDt;
  state.suspensionBounce = THREE_CLAMP(state.suspensionBounce + state.suspensionBounceVel * safeDt, -0.14, 0.16);

  const targetRoll = THREE_CLAMP(lateralVel * 0.012 / spec.suspensionStiffness, -0.09, 0.09);
  const targetPitch = THREE_CLAMP(-accelCmd * 0.0038 / spec.suspensionStiffness, -0.065, 0.065);
  state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, safeDt * 9);
  state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, safeDt * 9);
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

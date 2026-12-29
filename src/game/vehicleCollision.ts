import type { VehicleSpec } from './vehicles';
import type { BuildingCollider } from './worldData';

export type ImpactZone = 'front' | 'rear' | 'left' | 'right';

export interface VehicleColliderProfile {
  vehicleId: string;
  halfW: number;
  halfL: number;
  bodyHeight: number;
  clearance: number;
  frontZ: number;
  rearZ: number;
  wheelBase: number;
  wheelRadius: number;
  massKg: number;
  /** Radius of bounding sphere in XZ plane for fast broad-phase rejection. */
  broadPhaseRadius: number;
}

export interface VehicleDamageState {
  frontBumper: number; // 0..100
  rearBumper: number;
  leftSide: number;
  rightSide: number;
  hood: number;
  trunk: number;
  scratches: number;
  headlightsBroken: boolean;
  taillightsBroken: boolean;
  overall: number; // 0..100
}

export interface CollisionHit {
  collided: boolean;
  zone: ImpactZone;
  impactSpeedMs: number;
  penetration: number;
  nx: number; // normal pointing FROM collider INTO car
  nz: number;
  colliderKind: NonNullable<BuildingCollider['kind']>;
  suspensionImpulse: number;
  damageAdded: number;
}

/**
 * Computes an exact, per-vehicle 3D collision profile directly from that car's
 * sculpted body dimensions (width, length, bodyHeight, groundClearance, wheelBase, mass).
 * Never uses a generic shared radius.
 */
export function buildVehicleColliderProfile(spec: VehicleSpec): VehicleColliderProfile {
  const { dna, physics } = spec;
  // Include subtle body trim/mirror clearance without inflating hitbox artificially
  const halfW = dna.width * 0.5 + 0.03;
  const halfL = dna.length * 0.5 + 0.04;
  const bodyHeight = dna.groundClearance + dna.bodyHeight + dna.cabinHeight * 0.85;
  return {
    vehicleId: spec.id,
    halfW,
    halfL,
    bodyHeight,
    clearance: dna.groundClearance,
    frontZ: halfL,
    rearZ: -halfL,
    wheelBase: dna.wheelBase,
    wheelRadius: dna.wheelRadius,
    massKg: Math.max(800, physics.massKg),
    broadPhaseRadius: Math.hypot(halfW, halfL),
  };
}

/** Builds a collider profile for non-player utility vehicles (bus, truck, motorcycle). */
export function buildUtilityColliderProfile(
  vehicleId: string,
  width: number,
  length: number,
  height: number,
  massKg: number,
): VehicleColliderProfile {
  const halfW = width * 0.5;
  const halfL = length * 0.5;
  return {
    vehicleId,
    halfW,
    halfL,
    bodyHeight: height,
    clearance: 0.25,
    frontZ: halfL,
    rearZ: -halfL,
    wheelBase: length * 0.62,
    wheelRadius: 0.42,
    massKg,
    broadPhaseRadius: Math.hypot(halfW, halfL),
  };
}

export function createDefaultDamageState(): VehicleDamageState {
  return {
    frontBumper: 0,
    rearBumper: 0,
    leftSide: 0,
    rightSide: 0,
    hood: 0,
    trunk: 0,
    scratches: 0,
    headlightsBroken: false,
    taillightsBroken: false,
    overall: 0,
  };
}

export function repairVehicleDamage(damage: VehicleDamageState): void {
  damage.frontBumper = 0;
  damage.rearBumper = 0;
  damage.leftSide = 0;
  damage.rightSide = 0;
  damage.hood = 0;
  damage.trunk = 0;
  damage.scratches = 0;
  damage.headlightsBroken = false;
  damage.taillightsBroken = false;
  damage.overall = 0;
}

/**
 * Classifies which zone of a car (front, rear, left, right) was hit
 * given the world-space normal pointing FROM the obstacle INTO the car.
 */
export function classifyImpactZone(
  carHeadingRad: number,
  nx: number,
  nz: number,
  halfW: number,
  halfL: number,
): ImpactZone {
  const sinH = Math.sin(carHeadingRad);
  const cosH = Math.cos(carHeadingRad);
  // Car's local forward vector is (+sinH, +cosH); local right vector is (+cosH, -sinH)
  // Vector FROM car center TOWARD impact point is (-nx, -nz)
  const hitDirX = -nx;
  const hitDirZ = -nz;
  const localForward = hitDirX * sinH + hitDirZ * cosH;
  const localRight = hitDirX * cosH - hitDirZ * sinH;

  // Normalize by aspect ratio so long cars classify side impacts fairly
  const normF = localForward / Math.max(0.5, halfL);
  const normR = localRight / Math.max(0.5, halfW);
  if (Math.abs(normF) >= Math.abs(normR)) {
    return localForward >= 0 ? 'front' : 'rear';
  }
  return localRight >= 0 ? 'left' : 'right';
}

export function recomputeOverallDamage(damage: VehicleDamageState): number {
  const avg =
    damage.frontBumper * 0.24 +
    damage.rearBumper * 0.20 +
    damage.leftSide * 0.16 +
    damage.rightSide * 0.16 +
    damage.hood * 0.14 +
    damage.trunk * 0.10;
  damage.overall = Math.min(100, Math.round(avg * 10) / 10);
  return damage.overall;
}

export function applyZoneDamage(
  damage: VehicleDamageState,
  zone: ImpactZone,
  impactSpeedMs: number,
  hardnessMultiplier = 1.0,
): number {
  if (impactSpeedMs < 1.8) return 0;
  // Smooth nonlinear scaling: minor parking bumps leave tiny scuffs; high-speed slams deform panels
  const raw = Math.min(36, Math.pow(impactSpeedMs - 1.2, 1.18) * 1.15 * hardnessMultiplier);
  if (raw <= 0) return 0;

  if (zone === 'front') {
    damage.frontBumper = Math.min(100, damage.frontBumper + raw * 1.05);
    if (impactSpeedMs > 7.5) {
      damage.hood = Math.min(100, damage.hood + raw * 0.65);
    }
    if (damage.frontBumper >= 36) damage.headlightsBroken = true;
  } else if (zone === 'rear') {
    damage.rearBumper = Math.min(100, damage.rearBumper + raw * 1.0);
    if (impactSpeedMs > 8.5) {
      damage.trunk = Math.min(100, damage.trunk + raw * 0.6);
    }
    if (damage.rearBumper >= 36) damage.taillightsBroken = true;
  } else if (zone === 'left') {
    damage.leftSide = Math.min(100, damage.leftSide + raw * 0.92);
  } else {
    damage.rightSide = Math.min(100, damage.rightSide + raw * 0.92);
  }
  damage.scratches = Math.min(100, damage.scratches + raw * 0.55);
  recomputeOverallDamage(damage);
  return raw;
}

/**
 * Exact 2D Oriented Bounding Box (car) vs Axis-Aligned Bounding Box (world obstacle)
 * OR circle obstacle (trees, street lamps, traffic signs) using SAT.
 * Returns null if separated; otherwise returns minimum translation vector pointing
 * FROM obstacle INTO the car.
 */
export function testObbVsCollider(
  carX: number,
  carZ: number,
  carHeading: number,
  profile: VehicleColliderProfile,
  col: BuildingCollider,
): { nx: number; nz: number; penetration: number } | null {
  // Fast broad-phase circle check
  const dx = carX - col.x;
  const dz = carZ - col.z;

  if (col.radius !== undefined && col.radius > 0) {
    const maxR = profile.broadPhaseRadius + col.radius;
    if (dx * dx + dz * dz > maxR * maxR) return null;

    // Transform circle center into car's local OBB space
    const sinH = Math.sin(carHeading);
    const cosH = Math.cos(carHeading);
    // local right (+X), local forward (+Z)
    const relX = col.x - carX;
    const relZ = col.z - carZ;
    const localR = relX * cosH - relZ * sinH;
    const localF = relX * sinH + relZ * cosH;

    const clampedR = Math.max(-profile.halfW, Math.min(profile.halfW, localR));
    const clampedF = Math.max(-profile.halfL, Math.min(profile.halfL, localF));
    const diffR = localR - clampedR;
    const diffF = localF - clampedF;
    const distSq = diffR * diffR + diffF * diffF;
    if (distSq >= col.radius * col.radius) return null;

    const dist = Math.sqrt(distSq);
    let lnx: number;
    let lnz: number;
    let penetration: number;
    if (dist > 1e-5) {
      // Normal from circle (obstacle) toward car
      lnx = -diffR / dist;
      lnz = -diffF / dist;
      penetration = col.radius - dist;
    } else {
      // Circle center is inside OBB: push out nearest face
      const pushW = profile.halfW - Math.abs(localR) + col.radius;
      const pushL = profile.halfL - Math.abs(localF) + col.radius;
      if (pushW < pushL) {
        lnx = localR >= 0 ? -1 : 1;
        lnz = 0;
        penetration = pushW;
      } else {
        lnx = 0;
        lnz = localF >= 0 ? -1 : 1;
        penetration = pushL;
      }
    }
    // Transform normal back to world space
    const nx = lnx * cosH + lnz * sinH;
    const nz = -lnx * sinH + lnz * cosH;
    return { nx, nz, penetration };
  }

  // Broad-phase check for AABB
  const colMaxR = Math.hypot(col.halfW, col.halfD);
  const maxR = profile.broadPhaseRadius + colMaxR;
  if (dx * dx + dz * dz > maxR * maxR) return null;

  const sinH = Math.sin(carHeading);
  const cosH = Math.cos(carHeading);
  const absCos = Math.abs(cosH);
  const absSin = Math.abs(sinH);

  // Car's local axes in world space:
  // uR = (cosH, -sinH), uF = (sinH, cosH)
  const axes: Array<[number, number]> = [
    [1, 0], // world X
    [0, 1], // world Z
    [cosH, -sinH], // car right
    [sinH, cosH], // car forward
  ];

  let minOverlap = Infinity;
  let bestNx = 0;
  let bestNz = 0;

  for (let i = 0; i < 4; i++) {
    const [ax, az] = axes[i];
    // Projected half-extents of AABB onto axis
    const rBox = col.halfW * Math.abs(ax) + col.halfD * Math.abs(az);
    // Projected half-extents of car OBB onto axis
    let rCar: number;
    if (i === 0) rCar = profile.halfW * absCos + profile.halfL * absSin;
    else if (i === 1) rCar = profile.halfW * absSin + profile.halfL * absCos;
    else if (i === 2) rCar = profile.halfW;
    else rCar = profile.halfL;

    const dist = dx * ax + dz * az;
    const overlap = rBox + rCar - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = dist >= 0 ? 1 : -1;
      bestNx = ax * sign;
      bestNz = az * sign;
    }
  }

  return { nx: bestNx, nz: bestNz, penetration: minOverlap };
}

function getKindPhysicsProps(kind: NonNullable<BuildingCollider['kind']>): {
  restitution: number;
  hardness: number;
} {
  switch (kind) {
    case 'barrier':
    case 'fence':
      return { restitution: 0.28, hardness: 0.65 };
    case 'sign':
    case 'lamp':
      return { restitution: 0.16, hardness: 0.55 };
    case 'tree':
      return { restitution: 0.22, hardness: 1.05 };
    case 'parked_car':
      return { restitution: 0.32, hardness: 0.9 };
    case 'garage_door':
      return { restitution: 0.20, hardness: 0.85 };
    case 'wall':
    case 'building':
    default:
      return { restitution: 0.24, hardness: 1.1 };
  }
}

/**
 * Resolves collisions between a car (with its exact OBB profile) and an array of world colliders.
 * Updates position/velocity in-place, prevents sticking, computes realistic suspension impulse,
 * and applies zone-accurate damage.
 */
export function resolveCarVsWorldColliders(
  state: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    heading: number;
    condition: number;
    damage?: VehicleDamageState;
  },
  profile: VehicleColliderProfile,
  colliders: BuildingCollider[],
): CollisionHit | null {
  let strongestHit: CollisionHit | null = null;
  // Two gentle iterations prevent wedging in corners
  for (let pass = 0; pass < 2; pass++) {
    let anyPassHit = false;
    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i];
      const hit = testObbVsCollider(state.x, state.z, state.heading, profile, col);
      if (!hit) continue;
      anyPassHit = true;

      // Push car strictly clear of obstacle (small epsilon avoids re-collision jitter)
      const push = hit.penetration + 0.015;
      state.x += hit.nx * push;
      state.z += hit.nz * push;

      // Velocity component moving INTO the obstacle
      const vn = state.vx * hit.nx + state.vz * hit.nz;
      const impactSpeedMs = vn < 0 ? -vn : 0;
      const kind = col.kind ?? 'building';
      const props = getKindPhysicsProps(kind);

      if (vn < 0) {
        // Elastic damped rebound (never launches or explodes the car!)
        const impulse = -(1 + props.restitution) * vn;
        state.vx += hit.nx * impulse;
        state.vz += hit.nz * impulse;
        // Tangential scrape friction along walls/barriers
        const tx = -hit.nz;
        const tz = hit.nx;
        const vt = state.vx * tx + state.vz * tz;
        const scrapeDrag = Math.min(0.28, 0.08 + impactSpeedMs * 0.008);
        state.vx -= tx * vt * scrapeDrag;
        state.vz -= tz * vt * scrapeDrag;
      }

      if (pass === 0 || !strongestHit || impactSpeedMs > strongestHit.impactSpeedMs) {
        const zone = classifyImpactZone(state.heading, hit.nx, hit.nz, profile.halfW, profile.halfL);
        let dmgAdded = 0;
        if (impactSpeedMs > 1.8) {
          // Mass resistance: heavier SUVs/trucks absorb minor poles slightly better
          const massFactor = Math.max(0.72, Math.min(1.18, 1750 / profile.massKg));
          dmgAdded = state.damage
            ? applyZoneDamage(state.damage, zone, impactSpeedMs, props.hardness * massFactor)
            : Math.min(30, impactSpeedMs * 0.9 * props.hardness);
          state.condition = Math.max(10, state.condition - dmgAdded * 0.45);
        }
        // Subtle vertical suspension jolt capped safely so car never flies off the road
        const suspensionImpulse = Math.min(1.6, impactSpeedMs * 0.065);
        if (!strongestHit || impactSpeedMs > strongestHit.impactSpeedMs) {
          strongestHit = {
            collided: true,
            zone,
            impactSpeedMs,
            penetration: hit.penetration,
            nx: hit.nx,
            nz: hit.nz,
            colliderKind: kind,
            suspensionImpulse,
            damageAdded: dmgAdded,
          };
        }
      }
    }
    if (!anyPassHit) break;
  }
  return strongestHit;
}

/**
 * Exact vehicle-vs-vehicle OBB-circle approximation with REAL mass/momentum exchange.
 * Heavier SUVs/trucks push lighter hypercars naturally without unrealistic explosions.
 */
export function resolveCarVsCarMomentum(
  a: { x: number; z: number; vx: number; vz: number; heading: number; condition: number; damage?: VehicleDamageState },
  profA: VehicleColliderProfile,
  b: { x: number; z: number; vx: number; vz: number; heading: number; condition?: number; damage?: VehicleDamageState },
  profB: VehicleColliderProfile,
  bIsStatic = false,
): {
  collided: boolean;
  impactSpeedMs: number;
  zoneA: ImpactZone;
  zoneB: ImpactZone;
  suspensionImpulseA: number;
  damageA: number;
} | null {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const maxR = profA.broadPhaseRadius + profB.broadPhaseRadius;
  if (dx * dx + dz * dz > maxR * maxR) return null;

  // Approximate vehicle B as an oriented box against vehicle A using 4-axis SAT
  const sinA = Math.sin(a.heading);
  const cosA = Math.cos(a.heading);
  const sinB = Math.sin(b.heading);
  const cosB = Math.cos(b.heading);

  const axes: Array<[number, number]> = [
    [cosA, -sinA],
    [sinA, cosA],
    [cosB, -sinB],
    [sinB, cosB],
  ];

  let minOverlap = Infinity;
  let bestNx = 0;
  let bestNz = 0;

  for (let i = 0; i < 4; i++) {
    const [ax, az] = axes[i];
    const rA =
      profA.halfW * Math.abs(cosA * ax - sinA * az) +
      profA.halfL * Math.abs(sinA * ax + cosA * az);
    const rB =
      profB.halfW * Math.abs(cosB * ax - sinB * az) +
      profB.halfL * Math.abs(sinB * ax + cosB * az);
    const dist = dx * ax + dz * az;
    const overlap = rA + rB - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = dist >= 0 ? 1 : -1;
      bestNx = ax * sign;
      bestNz = az * sign;
    }
  }

  const invMassA = 1 / profA.massKg;
  const invMassB = bIsStatic ? 0 : 1 / profB.massKg;
  const invMassSum = invMassA + invMassB;

  // Positional separation weighted by inverse mass
  const sep = minOverlap + 0.02;
  a.x += bestNx * sep * (invMassA / invMassSum);
  a.z += bestNz * sep * (invMassA / invMassSum);
  if (!bIsStatic) {
    b.x -= bestNx * sep * (invMassB / invMassSum);
    b.z -= bestNz * sep * (invMassB / invMassSum);
  }

  const rvx = a.vx - b.vx;
  const rvz = a.vz - b.vz;
  const relNormal = rvx * bestNx + rvz * bestNz;
  const impactSpeedMs = relNormal < 0 ? -relNormal : 0;

  if (relNormal < 0) {
    const restitution = 0.30;
    const j = (-(1 + restitution) * relNormal) / invMassSum;
    // Clamp impulse so extreme collisions never launch cars out of the map
    const maxJ = 34 * profA.massKg;
    const clampedJ = Math.min(maxJ, j);
    a.vx += clampedJ * invMassA * bestNx;
    a.vz += clampedJ * invMassA * bestNz;
    if (!bIsStatic) {
      b.vx -= clampedJ * invMassB * bestNx;
      b.vz -= clampedJ * invMassB * bestNz;
    }
  }

  const zoneA = classifyImpactZone(a.heading, bestNx, bestNz, profA.halfW, profA.halfL);
  const zoneB = classifyImpactZone(b.heading, -bestNx, -bestNz, profB.halfW, profB.halfL);

  let damageA = 0;
  if (impactSpeedMs > 2.0) {
    // Heavier striker inflicts more damage on lighter vehicle
    const ratioA = Math.max(0.55, Math.min(1.65, profB.massKg / profA.massKg));
    damageA = a.damage
      ? applyZoneDamage(a.damage, zoneA, impactSpeedMs, ratioA)
      : Math.min(28, impactSpeedMs * 0.85 * ratioA);
    a.condition = Math.max(10, a.condition - damageA * 0.45);
    if (b.damage) {
      const ratioB = Math.max(0.55, Math.min(1.65, profA.massKg / profB.massKg));
      applyZoneDamage(b.damage, zoneB, impactSpeedMs, ratioB);
    }
    if (b.condition !== undefined) {
      b.condition = Math.max(10, b.condition - damageA * 0.35);
    }
  }

  return {
    collided: true,
    impactSpeedMs,
    zoneA,
    zoneB,
    suspensionImpulseA: Math.min(1.45, impactSpeedMs * 0.06),
    damageA,
  };
}

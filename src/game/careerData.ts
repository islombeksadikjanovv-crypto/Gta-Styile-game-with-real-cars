export type EventType =
  | 'Street Race'
  | 'Circuit Race'
  | 'Drag Race'
  | 'Drift Competition'
  | 'Time Trial'
  | 'Off-Road Challenge'
  | 'Boss Challenge';

export interface CareerTier {
  level: number;
  name: string;
  minRep: number;
  perk: string;
}

export const CAREER_TIERS: CareerTier[] = [
  { level: 0, name: 'Beginner', minRep: 0, perk: 'Starter city races & garage access' },
  { level: 1, name: 'Amateur', minRep: 250, perk: 'Unlocks VeilSide Nissan Z, Corvette Sting Ray & Audi RS5 Avant' },
  { level: 2, name: 'Professional', minRep: 700, perk: 'Unlocks 1969 Ford Falcon XB GT & Corvette ZR-1 (C3)' },
  { level: 3, name: 'Expert', minRep: 1400, perk: 'Unlocks SLS AMG Electric Drive' },
  { level: 4, name: 'Elite', minRep: 2400, perk: 'Unlocks Apex Boss Showdown & full collection' },
];

export interface RaceCheckpoint {
  x: number;
  z: number;
  radius: number;
}

export interface CareerEvent {
  id: string;
  title: string;
  type: EventType;
  tier: number;
  regionName: string;
  rivalName: string;
  rewardMoney: number;
  rewardRep: number;
  timeLimitSec: number;
  description: string;
  startX: number;
  startZ: number;
  startHeading: number;
  checkpoints: RaceCheckpoint[];
  storyLine: string;
}

export const CAREER_EVENTS: CareerEvent[] = [
  {
    id: 'evt-street-1',
    title: 'Downtown Night Sprint',
    type: 'Street Race',
    tier: 0,
    regionName: 'Modern Downtown',
    rivalName: 'Rustam K.',
    rewardMoney: 22000,
    rewardRep: 140,
    timeLimitSec: 65,
    description: 'Blast down the main neon boulevard through downtown intersections to the park gates.',
    startX: 4,
    startZ: 100,
    startHeading: Math.PI,
    storyLine: "Local drivers gather every night near the plaza. Prove your Shotgun '67 Mustang owns the avenue.",
    checkpoints: [
      { x: 0, z: 0, radius: 14 },
      { x: 0, z: -150, radius: 14 },
      { x: 0, z: -300, radius: 14 },
      { x: 150, z: -300, radius: 14 },
      { x: 300, z: -300, radius: 16 },
    ],
  },
  {
    id: 'evt-drag-1',
    title: 'Sunset Strip Drag',
    type: 'Drag Race',
    tier: 0,
    regionName: 'Miami Sunset Coast',
    rivalName: 'Dina V.',
    rewardMoney: 18000,
    rewardRep: 120,
    timeLimitSec: 32,
    description: 'Flat-out quarter-mile sprint along the golden coastal highway beside the ocean.',
    startX: -280,
    startZ: 600,
    startHeading: Math.PI / 2,
    storyLine: 'Straight road, palm trees, and zero excuses. First to the beach boardwalk takes the pot.',
    checkpoints: [
      { x: -100, z: 600, radius: 16 },
      { x: 120, z: 600, radius: 16 },
      { x: 300, z: 600, radius: 18 },
    ],
  },
  {
    id: 'evt-time-1',
    title: 'Choyxona Express Run',
    type: 'Time Trial',
    tier: 0,
    regionName: 'Uzbek Hovli District',
    rivalName: 'Clock Target',
    rewardMoney: 16000,
    rewardRep: 110,
    timeLimitSec: 58,
    description: 'Navigate traditional Hovli lanes and Choyxona corners to deliver warm non before the timer hits zero.',
    startX: -300,
    startZ: 150,
    startHeading: Math.PI,
    storyLine: 'Beat the evening rush through Old Quarter and show sharp urban cornering.',
    checkpoints: [
      { x: -300, z: 0, radius: 14 },
      { x: -150, z: 0, radius: 14 },
      { x: 0, z: 0, radius: 14 },
      { x: 0, z: 300, radius: 16 },
    ],
  },
  {
    id: 'evt-circuit-1',
    title: 'Circuit Grand Prix',
    type: 'Circuit Race',
    tier: 1,
    regionName: 'Horizon Racing Circuit',
    rivalName: 'Marco Bellini',
    rewardMoney: 42000,
    rewardRep: 220,
    timeLimitSec: 75,
    description: 'High-speed closed track sprint around Horizon Circuit with sweeping apexes.',
    startX: -600,
    startZ: 115,
    startHeading: Math.PI,
    storyLine: 'Leave the streets behind and take on professional drivers on the asphalt loop.',
    checkpoints: [
      { x: -600, z: -110, radius: 16 },
      { x: -500, z: -220, radius: 16 },
      { x: -480, z: 0, radius: 16 },
      { x: -520, z: 180, radius: 16 },
      { x: -600, z: 95, radius: 18 },
    ],
  },
  {
    id: 'evt-drift-1',
    title: 'Mountain Drift Trial',
    type: 'Drift Competition',
    tier: 1,
    regionName: 'Chimgan Mountain Pass',
    rivalName: 'Kenji T.',
    rewardMoney: 38000,
    rewardRep: 200,
    timeLimitSec: 68,
    description: 'Slide through wide highway sweepers descending from the alpine ridge.',
    startX: -600,
    startZ: -440,
    startHeading: Math.PI,
    storyLine: 'Keep momentum smooth around the Chimgan overlook and own every apex.',
    checkpoints: [
      { x: -600, z: -600, radius: 18 },
      { x: -300, z: -600, radius: 18 },
      { x: -300, z: -300, radius: 18 },
      { x: 0, z: -300, radius: 18 },
    ],
  },
  {
    id: 'evt-offroad-1',
    title: 'Canyon Off-Road Raid',
    type: 'Off-Road Challenge',
    tier: 2,
    regionName: 'Red Canyon Off-Road',
    rivalName: 'Tariq M.',
    rewardMoney: 55000,
    rewardRep: 280,
    timeLimitSec: 70,
    description: 'Power across dusty canyon perimeter roads and industrial shortcut sectors.',
    startX: 540,
    startZ: -540,
    startHeading: -Math.PI / 2,
    storyLine: 'SUVs and AWD monsters thrive here. Hold throttle through the red dust.',
    checkpoints: [
      { x: 300, z: -600, radius: 18 },
      { x: 300, z: -300, radius: 18 },
      { x: 600, z: -300, radius: 18 },
      { x: 600, z: 0, radius: 18 },
    ],
  },
  {
    id: 'evt-boss-1',
    title: 'Apex Boss: Runway Top Speed',
    type: 'Boss Challenge',
    tier: 2,
    regionName: 'International Airport',
    rivalName: 'Viktor Vance',
    rewardMoney: 120000,
    rewardRep: 500,
    timeLimitSec: 82,
    description: 'Outrun the city syndicate boss from the airport tarmac all the way to Downtown Plaza.',
    startX: 600,
    startZ: 300,
    startHeading: Math.PI,
    storyLine: 'Beat Viktor Vance across the entire eastern corridor to claim the Sunset Horizon crown.',
    checkpoints: [
      { x: 600, z: 0, radius: 18 },
      { x: 300, z: 0, radius: 18 },
      { x: 300, z: 300, radius: 18 },
      { x: 0, z: 300, radius: 18 },
      { x: 0, z: 0, radius: 20 },
    ],
  },
];

export function getTierForRep(rep: number): CareerTier {
  let current = CAREER_TIERS[0];
  for (const t of CAREER_TIERS) {
    if (rep >= t.minRep) current = t;
  }
  return current;
}

export function getNextTier(rep: number): CareerTier | null {
  for (const t of CAREER_TIERS) {
    if (rep < t.minRep) return t;
  }
  return null;
}

export interface PoliceState {
  wantedLevel: number; // 0..5
  heatTimer: number; // seconds before losing a star when out of sight
  speedViolations: number;
  inChase: boolean;
}

export function updateWantedHeat(
  state: PoliceState,
  speedKmh: number,
  speedLimitKmh: number,
  collidedWithCarOrPed: boolean,
  nearestPoliceDist: number,
  dt: number,
): void {
  if (collidedWithCarOrPed) {
    state.wantedLevel = Math.min(5, Math.max(1, state.wantedLevel + 1));
    state.heatTimer = 18;
    state.inChase = true;
    return;
  }

  if (speedKmh > speedLimitKmh + 85) {
    state.speedViolations += dt;
    if (state.speedViolations > 4.0) {
      state.wantedLevel = Math.min(5, state.wantedLevel + 1);
      state.speedViolations = 0;
      state.heatTimer = 14;
      state.inChase = true;
    }
  } else {
    state.speedViolations = Math.max(0, state.speedViolations - dt * 0.5);
  }

  if (state.wantedLevel > 0) {
    const outOfSight = nearestPoliceDist > 85;
    if (outOfSight) {
      state.heatTimer -= dt;
      if (state.heatTimer <= 0) {
        state.wantedLevel = Math.max(0, state.wantedLevel - 1);
        state.heatTimer = state.wantedLevel > 0 ? 12 : 0;
        if (state.wantedLevel === 0) state.inChase = false;
      }
    } else {
      state.heatTimer = Math.max(state.heatTimer, 10);
      state.inChase = true;
    }
  }
}

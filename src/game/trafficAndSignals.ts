export type SignalPhase = 'NS_GREEN' | 'NS_YELLOW' | 'ALL_RED_1' | 'EW_GREEN' | 'EW_YELLOW' | 'ALL_RED_2';

export interface SignalState {
  phase: SignalPhase;
  nsCar: 'green' | 'yellow' | 'red';
  ewCar: 'green' | 'yellow' | 'red';
  nsPedWalk: boolean; // pedestrians crossing across NS road (walking EW)
  ewPedWalk: boolean; // pedestrians crossing across EW road (walking NS)
  timer: number;
}

const PHASE_DURATIONS: Record<SignalPhase, number> = {
  NS_GREEN: 12,
  NS_YELLOW: 2.5,
  ALL_RED_1: 1.5,
  EW_GREEN: 12,
  EW_YELLOW: 2.5,
  ALL_RED_2: 1.5,
};

const PHASE_ORDER: SignalPhase[] = [
  'NS_GREEN',
  'NS_YELLOW',
  'ALL_RED_1',
  'EW_GREEN',
  'EW_YELLOW',
  'ALL_RED_2',
];

const TOTAL_CYCLE = PHASE_ORDER.reduce((sum, p) => sum + PHASE_DURATIONS[p], 0);

/**
 * Computes deterministic coordinated traffic light + pedestrian walk state
 * for any intersection given world elapsed time and offset seed.
 */
export function getIntersectionSignal(elapsedSec: number, offsetSec = 0): SignalState {
  let t = ((elapsedSec + offsetSec) % TOTAL_CYCLE + TOTAL_CYCLE) % TOTAL_CYCLE;
  let phase: SignalPhase = 'NS_GREEN';
  let remaining = 0;

  for (const p of PHASE_ORDER) {
    const dur = PHASE_DURATIONS[p];
    if (t < dur) {
      phase = p;
      remaining = dur - t;
      break;
    }
    t -= dur;
  }

  let nsCar: 'green' | 'yellow' | 'red' = 'red';
  let ewCar: 'green' | 'yellow' | 'red' = 'red';
  let nsPedWalk = false;
  let ewPedWalk = false;

  switch (phase) {
    case 'NS_GREEN':
      nsCar = 'green';
      ewCar = 'red';
      // Pedestrians may safely cross the stopped EW road (walking NS alongside green NS cars)
      ewPedWalk = remaining > 2.5;
      break;
    case 'NS_YELLOW':
      nsCar = 'yellow';
      ewCar = 'red';
      break;
    case 'EW_GREEN':
      nsCar = 'red';
      ewCar = 'green';
      nsPedWalk = remaining > 2.5;
      break;
    case 'EW_YELLOW':
      nsCar = 'red';
      ewCar = 'yellow';
      break;
    default:
      nsCar = 'red';
      ewCar = 'red';
      break;
  }

  return { phase, nsCar, ewCar, nsPedWalk, ewPedWalk, timer: remaining };
}

/**
 * Calculates traffic & pedestrian density multipliers based on 24-hour clock.
 * Realistic rush hours at 08:00-09:30 and 17:30-19:30.
 */
export function getTimeOfDayActivity(hour: number): {
  trafficDensity: number;
  pedestrianDensity: number;
  isNight: boolean;
  isRushHour: boolean;
  label: string;
} {
  const h = ((hour % 24) + 24) % 24;
  const morningRush = h >= 7.5 && h <= 9.5;
  const eveningRush = h >= 17.0 && h <= 19.5;
  const isRushHour = morningRush || eveningRush;
  const isNight = h < 6 || h >= 19.5;

  let trafficDensity = 0.72;
  let pedestrianDensity = 0.78;
  let label = 'Midday';

  if (h >= 5 && h < 7.5) {
    trafficDensity = 0.45;
    pedestrianDensity = 0.45;
    label = 'Sunrise';
  } else if (morningRush) {
    trafficDensity = 1.0;
    pedestrianDensity = 0.95;
    label = 'Morning Rush';
  } else if (h > 9.5 && h < 12) {
    trafficDensity = 0.78;
    pedestrianDensity = 0.85;
    label = 'Morning';
  } else if (h >= 12 && h < 17) {
    trafficDensity = 0.8;
    pedestrianDensity = 0.92;
    label = 'Afternoon';
  } else if (eveningRush) {
    trafficDensity = 1.0;
    pedestrianDensity = 1.0;
    label = 'Sunset Rush';
  } else if (h >= 19.5 && h < 23) {
    trafficDensity = 0.55;
    pedestrianDensity = 0.62;
    label = 'Evening';
  } else {
    trafficDensity = 0.28;
    pedestrianDensity = 0.18;
    label = 'Late Night';
  }

  return { trafficDensity, pedestrianDensity, isNight, isRushHour, label };
}

export function shouldVehicleStopForSignal(
  carAxis: 'NS' | 'EW',
  distToIntersection: number,
  approaching: boolean,
  signal: SignalState,
): boolean {
  if (!approaching) return false;
  const light = carAxis === 'NS' ? signal.nsCar : signal.ewCar;
  if (light === 'green') return false;
  // Stop line is roughly 12m - 24m before center of intersection
  if (light === 'red' && distToIntersection > 11 && distToIntersection < 26) return true;
  if (light === 'yellow' && distToIntersection > 14 && distToIntersection < 28) return true;
  return false;
}

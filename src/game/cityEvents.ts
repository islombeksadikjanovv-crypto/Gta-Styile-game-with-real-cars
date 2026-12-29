export type ExtendedWeatherMode =
  | 'clear'
  | 'sunset'
  | 'cloudy'
  | 'rain'
  | 'heavy_rain'
  | 'fog'
  | 'wind'
  | 'storm';

export interface WeatherEffects {
  mode: ExtendedWeatherMode;
  label: string;
  gripMultiplier: number; // 0.58..1.0 affecting cornering/braking/acceleration traction
  fogDensity: number;
  rainIntensity: number; // 0..1
  windStrength: number; // 0..1 for tree/palm sway & rain slant
  roadWetness: number; // 0..1 for puddles & wet asphalt roughness
  pedUmbrellaRatio: number; // 0..1
  pedSpeedFactor: number; // NPCs hurry in rain/storms
  headlightsRequired: boolean;
  thunderEnabled: boolean;
}

export function getWeatherEffects(mode: ExtendedWeatherMode): WeatherEffects {
  switch (mode) {
    case 'cloudy':
      return {
        mode,
        label: 'Cloudy',
        gripMultiplier: 0.96,
        fogDensity: 0.0020,
        rainIntensity: 0,
        windStrength: 0.38,
        roadWetness: 0.1,
        pedUmbrellaRatio: 0,
        pedSpeedFactor: 1.0,
        headlightsRequired: false,
        thunderEnabled: false,
      };
    case 'rain':
      return {
        mode,
        label: 'Rain',
        gripMultiplier: 0.78,
        fogDensity: 0.0028,
        rainIntensity: 0.55,
        windStrength: 0.45,
        roadWetness: 0.75,
        pedUmbrellaRatio: 0.75,
        pedSpeedFactor: 1.28,
        headlightsRequired: true,
        thunderEnabled: false,
      };
    case 'heavy_rain':
      return {
        mode,
        label: 'Heavy Rain',
        gripMultiplier: 0.68,
        fogDensity: 0.0038,
        rainIntensity: 0.88,
        windStrength: 0.72,
        roadWetness: 1.0,
        pedUmbrellaRatio: 0.92,
        pedSpeedFactor: 1.42,
        headlightsRequired: true,
        thunderEnabled: false,
      };
    case 'storm':
      return {
        mode,
        label: 'Storm',
        gripMultiplier: 0.60,
        fogDensity: 0.0046,
        rainIntensity: 1.0,
        windStrength: 1.0,
        roadWetness: 1.0,
        pedUmbrellaRatio: 0.95,
        pedSpeedFactor: 1.55,
        headlightsRequired: true,
        thunderEnabled: true,
      };
    case 'fog':
      return {
        mode,
        label: 'Fog',
        gripMultiplier: 0.90,
        fogDensity: 0.0062,
        rainIntensity: 0,
        windStrength: 0.12,
        roadWetness: 0.25,
        pedUmbrellaRatio: 0,
        pedSpeedFactor: 0.95,
        headlightsRequired: true,
        thunderEnabled: false,
      };
    case 'wind':
      return {
        mode,
        label: 'Windy',
        gripMultiplier: 0.92,
        fogDensity: 0.0017,
        rainIntensity: 0,
        windStrength: 0.95,
        roadWetness: 0,
        pedUmbrellaRatio: 0,
        pedSpeedFactor: 1.08,
        headlightsRequired: false,
        thunderEnabled: false,
      };
    case 'sunset':
      return {
        mode,
        label: 'Sunset',
        gripMultiplier: 1.0,
        fogDensity: 0.00145,
        rainIntensity: 0,
        windStrength: 0.22,
        roadWetness: 0,
        pedUmbrellaRatio: 0,
        pedSpeedFactor: 1.0,
        headlightsRequired: false,
        thunderEnabled: false,
      };
    case 'clear':
    default:
      return {
        mode: 'clear',
        label: 'Sunny',
        gripMultiplier: 1.0,
        fogDensity: 0.00125,
        rainIntensity: 0,
        windStrength: 0.18,
        roadWetness: 0,
        pedUmbrellaRatio: 0,
        pedSpeedFactor: 1.0,
        headlightsRequired: false,
        thunderEnabled: false,
      };
  }
}

export type CityEventKind =
  | 'construction'
  | 'traffic_congestion'
  | 'delivery_stop'
  | 'street_cleaner'
  | 'bus_rush'
  | 'park_gathering'
  | 'market_rush'
  | 'breakdown';

export interface ActiveCityEvent {
  id: string;
  kind: CityEventKind;
  title: string;
  detail: string;
  x: number;
  z: number;
  timeRemainingSec: number;
}

const CITY_EVENT_TEMPLATES: Array<Omit<ActiveCityEvent, 'id' | 'timeRemainingSec'>> = [
  {
    kind: 'construction',
    title: 'Road Work Ahead',
    detail: 'Lane cones and crews active on Central Avenue',
    x: 4.5,
    z: -48,
  },
  {
    kind: 'breakdown',
    title: 'Disabled Vehicle',
    detail: 'Hazard lights flashing near Downtown Boulevard',
    x: -4.2,
    z: 66,
  },
  {
    kind: 'market_rush',
    title: 'Chorsu Market Rush',
    detail: 'Extra shoppers and vendors at the local bazaar',
    x: 242,
    z: 68,
  },
  {
    kind: 'park_gathering',
    title: 'Park Gathering',
    detail: 'Families and joggers enjoying Central Public Park',
    x: 0,
    z: 300,
  },
  {
    kind: 'bus_rush',
    title: 'Bus Station Rush',
    detail: 'Commuters boarding at Downtown Transit Stop',
    x: 18,
    z: -90,
  },
  {
    kind: 'delivery_stop',
    title: 'Delivery Unloading',
    detail: 'Cargo truck stopped outside Mega Market Plaza',
    x: -45,
    z: -245,
  },
  {
    kind: 'traffic_congestion',
    title: 'Rush-Hour Congestion',
    detail: 'Slow-moving traffic on Shopping Mile',
    x: 0,
    z: -288,
  },
  {
    kind: 'street_cleaner',
    title: 'Street Sweeper Active',
    detail: 'City cleaning truck operating on Sunset Coast',
    x: 40,
    z: 600,
  },
];

let eventSeq = 0;

/**
 * Picks the next natural city random event without repeating the previous event kind.
 */
export function pickNextCityEvent(previousKind?: CityEventKind, seedIndex?: number): ActiveCityEvent {
  const candidates = CITY_EVENT_TEMPLATES.filter((t) => t.kind !== previousKind);
  const idx =
    seedIndex !== undefined
      ? Math.abs(seedIndex) % candidates.length
      : Math.floor(Math.random() * candidates.length);
  const picked = candidates[idx];
  eventSeq += 1;
  return {
    ...picked,
    id: `city-evt-${eventSeq}-${picked.kind}`,
    timeRemainingSec: 38 + Math.floor(Math.random() * 24),
  };
}

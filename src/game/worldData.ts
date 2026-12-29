export type RegionId =
  | 'downtown'
  | 'luxury_villas'
  | 'uzbek_hovli'
  | 'villages'
  | 'industrial'
  | 'shopping'
  | 'choyxona'
  | 'restaurants'
  | 'public_park'
  | 'zoo'
  | 'airport'
  | 'mountains'
  | 'forest_lake'
  | 'beach_coast'
  | 'highways'
  | 'racing_circuit'
  | 'offroad'
  | 'dealership'
  | 'service_centers'
  | 'suburban';

export interface RegionInfo {
  id: RegionId;
  name: string;
  x: number;
  z: number;
  radius: number;
  groundColor: string;
  description: string;
}

export type PoiKind =
  | 'garage'
  | 'dealership'
  | 'gas_station'
  | 'choyxona'
  | 'restaurant'
  | 'shop'
  | 'park'
  | 'zoo'
  | 'mosque'
  | 'bazaar'
  | 'airport'
  | 'race_event'
  | 'beach'
  | 'circuit'
  | 'hospital'
  | 'school'
  | 'bus_stop'
  | 'taxi_stand'
  | 'car_wash'
  | 'cafe'
  | 'villa';

export interface WorldPoi {
  id: string;
  name: string;
  kind: PoiKind;
  regionId: RegionId;
  x: number;
  z: number;
  eventId?: string;
}

export interface RoadNode {
  id: string;
  x: number;
  z: number;
  isIntersection: boolean;
  hasTrafficLight: boolean;
}

export interface RoadSegment {
  from: string;
  to: string;
  width: number;
  speedLimitKmh: number;
  isHighway: boolean;
  isHorizontal: boolean;
}

export type ColliderKind =
  | 'building'
  | 'wall'
  | 'fence'
  | 'tree'
  | 'lamp'
  | 'sign'
  | 'barrier'
  | 'parked_car'
  | 'garage_door';

export interface BuildingCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  kind?: ColliderKind;
  /** Optional cylindrical collision radius for trees, lamps, and signs. */
  radius?: number;
}

export interface CrosswalkZone {
  id: string;
  nodeId: string;
  x: number;
  z: number;
  axis: 'NS' | 'EW'; // crossing direction for pedestrians
  roadWidth: number;
  length: number;
}

export const WORLD_HALF_SIZE = 840; // 1680m x 1680m seamless world (~10x typical 160m map)
export const ROAD_GRID_LINES = [-600, -300, 0, 300, 600];
export const ARTERIAL_WIDTH = 18;
export const SIDEWALK_WIDTH = 4.2;
export const LANE_OFFSET = 4.2;
export const COASTLINE_Z = 685; // Ocean starts past z = 685

export const REGIONS: RegionInfo[] = [
  { id: 'downtown', name: 'Modern Downtown', x: 0, z: 0, radius: 140, groundColor: '#2d333d', description: 'Glass towers, civic square, and bustling avenues.' },
  { id: 'luxury_villas', name: 'Luxury Villas', x: -300, z: -300, radius: 130, groundColor: '#486042', description: 'Gated hillside estates with turquoise pools.' },
  { id: 'uzbek_hovli', name: 'Uzbek Hovli District', x: -300, z: 0, radius: 135, groundColor: '#6f6552', description: 'Traditional courtyard homes with metal gates and orchards.' },
  { id: 'villages', name: 'Quiet Villages', x: -600, z: 300, radius: 120, groundColor: '#566b43', description: 'Peaceful residential hamlets with clay walls.' },
  { id: 'industrial', name: 'Industrial District', x: 600, z: -300, radius: 135, groundColor: '#4b4e54', description: 'Factories, cranes, warehouses, and cargo depots.' },
  { id: 'shopping', name: 'Shopping Plaza', x: 0, z: -300, radius: 130, groundColor: '#474c56', description: 'Supermarkets, retail arcades, and broad parking lots.' },
  { id: 'choyxona', name: 'Old Choyxona Quarter', x: -150, z: 150, radius: 85, groundColor: '#685f4b', description: 'Shaded tea houses with carved wood tapchan seating.' },
  { id: 'restaurants', name: 'Cafe & Dining Mile', x: 150, z: -150, radius: 90, groundColor: '#4a4e57', description: 'Lively restaurants, bakeries, and terrace cafes.' },
  { id: 'public_park', name: 'Central Public Park', x: 0, z: 300, radius: 135, groundColor: '#3d6e43', description: 'Fountains, walking paths, playgrounds, and joggers.' },
  { id: 'zoo', name: 'City Wildlife Zoo', x: 300, z: 300, radius: 135, groundColor: '#4b7346', description: 'Enclosures with lions, giraffes, elephants, and zebras.' },
  { id: 'airport', name: 'International Airport', x: 600, z: 300, radius: 150, groundColor: '#4e5560', description: 'Runway, control tower, passenger terminal, and jets.' },
  { id: 'mountains', name: 'Chimgan Mountain Pass', x: -600, z: -600, radius: 170, groundColor: '#645c50', description: 'High alpine ridges and winding lookout roads.' },
  { id: 'forest_lake', name: 'Pine Forest & Lake', x: -300, z: 600, radius: 120, groundColor: '#365a3c', description: 'Dense pines encircling a calm blue mountain lake.' },
  { id: 'beach_coast', name: 'Miami Sunset Coast', x: 0, z: 720, radius: 220, groundColor: '#d9b98b', description: 'Golden palms, boardwalk neon, and ocean waves.' },
  { id: 'highways', name: 'Grand Ring Highway', x: 0, z: -600, radius: 120, groundColor: '#4d535c', description: 'High-speed multi-lane perimeter expressway.' },
  { id: 'racing_circuit', name: 'Horizon Racing Circuit', x: -600, z: 0, radius: 135, groundColor: '#3c434d', description: 'Closed Grand Prix loop with kerbs and grandstands.' },
  { id: 'offroad', name: 'Red Canyon Off-Road', x: 600, z: -600, radius: 150, groundColor: '#9b6b43', description: 'Dusty dunes, rocks, and jump trails.' },
  { id: 'dealership', name: 'Auto Showroom Mile', x: 300, z: -300, radius: 130, groundColor: '#404552', description: 'Flagship glass dealerships displaying all 25 vehicles.' },
  { id: 'service_centers', name: 'Fuel & Service Hubs', x: 150, z: 300, radius: 60, groundColor: '#494e56', description: '24/7 gas pumps, quick repair bays, and garages.' },
  { id: 'suburban', name: 'Suburban Avenue', x: 300, z: 0, radius: 135, groundColor: '#506449', description: 'Apartments, school, hospital, bazaar, and mosque.' },
];

export const WORLD_POIS: WorldPoi[] = [
  { id: 'poi-garage-main', name: 'Main Garage & Tuning', kind: 'garage', regionId: 'downtown', x: 58, z: 42 },
  { id: 'poi-garage-coast', name: 'Sunset Beach Garage', kind: 'garage', regionId: 'beach_coast', x: 185, z: 625 },
  { id: 'poi-dealer-main', name: 'Horizon Showroom', kind: 'dealership', regionId: 'dealership', x: 240, z: -240 },
  { id: 'poi-dealer-dt', name: 'Downtown Motors', kind: 'dealership', regionId: 'downtown', x: -65, z: -62 },
  { id: 'poi-gas-1', name: 'Central Gas Station', kind: 'gas_station', regionId: 'service_centers', x: 145, z: 272 },
  { id: 'poi-gas-2', name: 'West Highway Fuel', kind: 'gas_station', regionId: 'uzbek_hovli', x: -332, z: -155 },
  { id: 'poi-gas-3', name: 'East Industrial Fuel', kind: 'gas_station', regionId: 'industrial', x: 455, z: -28 },
  { id: 'poi-gas-4', name: 'Airport Service Hub', kind: 'gas_station', regionId: 'airport', x: 565, z: 165 },
  { id: 'poi-choy-1', name: 'Chinor Choyxona', kind: 'choyxona', regionId: 'choyxona', x: -148, z: 135 },
  { id: 'poi-choy-2', name: 'Samarkand Choyxona', kind: 'choyxona', regionId: 'uzbek_hovli', x: -248, z: 75 },
  { id: 'poi-choy-3', name: 'Navruz Tea Garden', kind: 'choyxona', regionId: 'villages', x: -535, z: 240 },
  { id: 'poi-rest-1', name: 'Osh Center & Grill', kind: 'restaurant', regionId: 'restaurants', x: 140, z: -120 },
  { id: 'poi-rest-2', name: 'Breeze Coastal Cafe', kind: 'restaurant', regionId: 'beach_coast', x: -95, z: 625 },
  { id: 'poi-shop-1', name: 'Mega Market Plaza', kind: 'shop', regionId: 'shopping', x: -45, z: -245 },
  { id: 'poi-bazaar', name: 'Chorsu Local Bazaar', kind: 'bazaar', regionId: 'suburban', x: 242, z: 68 },
  { id: 'poi-mosque', name: 'Turquoise Dome Mosque', kind: 'mosque', regionId: 'suburban', x: 355, z: 58 },
  { id: 'poi-hospital', name: 'City Central Hospital', kind: 'hospital', regionId: 'suburban', x: 358, z: -64 },
  { id: 'poi-school', name: 'Horizon Public School', kind: 'school', regionId: 'suburban', x: 248, z: -72 },
  { id: 'poi-park', name: 'Central Public Park', kind: 'park', regionId: 'public_park', x: 0, z: 300 },
  { id: 'poi-zoo', name: 'City Wildlife Zoo', kind: 'zoo', regionId: 'zoo', x: 300, z: 300 },
  { id: 'poi-airport', name: 'International Airport', kind: 'airport', regionId: 'airport', x: 600, z: 300 },
  { id: 'poi-circuit', name: 'Horizon Racing Circuit', kind: 'circuit', regionId: 'racing_circuit', x: -600, z: 0 },
  { id: 'poi-beach', name: 'Miami Sunset Beach', kind: 'beach', regionId: 'beach_coast', x: 0, z: 640 },
  { id: 'poi-villa', name: 'Hillside Villa Estate', kind: 'villa', regionId: 'luxury_villas', x: -245, z: -248 },
  { id: 'poi-bus-1', name: 'Downtown Bus Stop', kind: 'bus_stop', regionId: 'downtown', x: 18, z: -90 },
  { id: 'poi-bus-2', name: 'Park Transit Stop', kind: 'bus_stop', regionId: 'public_park', x: -20, z: 242 },
  { id: 'poi-wash-1', name: 'Sparkle Car Wash & Spa', kind: 'car_wash', regionId: 'service_centers', x: 122, z: 274 },
  { id: 'poi-wash-2', name: 'Downtown Express Wash', kind: 'car_wash', regionId: 'downtown', x: -58, z: 48 },
  { id: 'poi-cafe-1', name: 'Oasis Street Cafe', kind: 'cafe', regionId: 'restaurants', x: 86, z: -138 },
  { id: 'poi-cafe-2', name: 'Sunset Boardwalk Cafe', kind: 'cafe', regionId: 'beach_coast', x: 64, z: 622 },
  { id: 'poi-taxi-1', name: 'Downtown Taxi Stand', kind: 'taxi_stand', regionId: 'downtown', x: -20, z: 96 },
  { id: 'poi-grocery-1', name: 'Mahalla Grocery Mart', kind: 'shop', regionId: 'uzbek_hovli', x: -215, z: 32 },
  // Racing event markers
  { id: 'poi-race-1', name: 'Downtown Night Sprint', kind: 'race_event', regionId: 'downtown', x: 0, z: -120, eventId: 'evt-street-1' },
  { id: 'poi-race-2', name: 'Circuit Grand Prix', kind: 'race_event', regionId: 'racing_circuit', x: -575, z: 125, eventId: 'evt-circuit-1' },
  { id: 'poi-race-3', name: 'Sunset Strip Drag', kind: 'race_event', regionId: 'beach_coast', x: -260, z: 600, eventId: 'evt-drag-1' },
  { id: 'poi-race-4', name: 'Mountain Drift Trial', kind: 'race_event', regionId: 'mountains', x: -580, z: -450, eventId: 'evt-drift-1' },
  { id: 'poi-race-5', name: 'Canyon Off-Road Raid', kind: 'race_event', regionId: 'offroad', x: 560, z: -480, eventId: 'evt-offroad-1' },
  { id: 'poi-race-6', name: 'Runway Top Speed Run', kind: 'race_event', regionId: 'airport', x: 585, z: 325, eventId: 'evt-boss-1' },
];

export function nodeIdFor(ix: number, iz: number): string {
  return `n_${ix}_${iz}`;
}

export function buildRoadGraph(): {
  nodes: RoadNode[];
  segments: RoadSegment[];
  nodeMap: Map<string, RoadNode>;
  adjacency: Map<string, string[]>;
  crosswalks: CrosswalkZone[];
} {
  const nodes: RoadNode[] = [];
  const nodeMap = new Map<string, RoadNode>();
  const segments: RoadSegment[] = [];
  const adjacency = new Map<string, string[]>();
  const crosswalks: CrosswalkZone[] = [];

  for (let ix = 0; ix < ROAD_GRID_LINES.length; ix++) {
    for (let iz = 0; iz < ROAD_GRID_LINES.length; iz++) {
      const id = nodeIdFor(ix, iz);
      const x = ROAD_GRID_LINES[ix];
      const z = ROAD_GRID_LINES[iz];
      const isOuter = ix === 0 || ix === 4 || iz === 0 || iz === 4;
      const node: RoadNode = {
        id,
        x,
        z,
        isIntersection: true,
        hasTrafficLight: !isOuter || (ix === 2 && iz === 4) || (ix === 2 && iz === 0),
      };
      nodes.push(node);
      nodeMap.set(id, node);
      adjacency.set(id, []);

      if (node.hasTrafficLight) {
        // 4 crosswalks around each signalized intersection
        const offset = ARTERIAL_WIDTH / 2 + 2.4;
        crosswalks.push(
          { id: `${id}_cw_n`, nodeId: id, x, z: z - offset, axis: 'EW', roadWidth: ARTERIAL_WIDTH, length: 3.4 },
          { id: `${id}_cw_s`, nodeId: id, x, z: z + offset, axis: 'EW', roadWidth: ARTERIAL_WIDTH, length: 3.4 },
          { id: `${id}_cw_w`, nodeId: id, x: x - offset, z, axis: 'NS', roadWidth: ARTERIAL_WIDTH, length: 3.4 },
          { id: `${id}_cw_e`, nodeId: id, x: x + offset, z, axis: 'NS', roadWidth: ARTERIAL_WIDTH, length: 3.4 },
        );
      }
    }
  }

  for (let ix = 0; ix < ROAD_GRID_LINES.length; ix++) {
    for (let iz = 0; iz < ROAD_GRID_LINES.length; iz++) {
      const from = nodeIdFor(ix, iz);
      if (ix + 1 < ROAD_GRID_LINES.length) {
        const to = nodeIdFor(ix + 1, iz);
        const isHighway = iz === 0 || iz === 4;
        segments.push({
          from,
          to,
          width: isHighway ? 22 : ARTERIAL_WIDTH,
          speedLimitKmh: isHighway ? 110 : 60,
          isHighway,
          isHorizontal: true,
        });
        adjacency.get(from)!.push(to);
        adjacency.get(to)!.push(from);
      }
      if (iz + 1 < ROAD_GRID_LINES.length) {
        const to = nodeIdFor(ix, iz + 1);
        const isHighway = ix === 0 || ix === 4;
        segments.push({
          from,
          to,
          width: isHighway ? 22 : ARTERIAL_WIDTH,
          speedLimitKmh: isHighway ? 110 : 60,
          isHighway,
          isHorizontal: false,
        });
        adjacency.get(from)!.push(to);
        adjacency.get(to)!.push(from);
      }
    }
  }

  return { nodes, segments, nodeMap, adjacency, crosswalks };
}

export const ROAD_GRAPH = buildRoadGraph();

export function findNearestRoadNode(x: number, z: number): RoadNode {
  let best = ROAD_GRAPH.nodes[0];
  let bestDist = Infinity;
  for (const node of ROAD_GRAPH.nodes) {
    const dx = node.x - x;
    const dz = node.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      best = node;
    }
  }
  return best;
}

/**
 * Road-following A* pathfinder. Never returns straight lines through buildings.
 */
export function computeRoadRoute(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
): Array<{ x: number; z: number }> {
  const startNode = findNearestRoadNode(startX, startZ);
  const endNode = findNearestRoadNode(endX, endZ);
  if (startNode.id === endNode.id) {
    return [
      { x: startX, z: startZ },
      { x: endX, z: endZ },
    ];
  }

  const openSet = new Set<string>([startNode.id]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startNode.id, 0]]);
  const fScore = new Map<string, number>([
    [startNode.id, Math.hypot(endNode.x - startNode.x, endNode.z - startNode.z)],
  ]);

  while (openSet.size > 0) {
    let current = '';
    let lowestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }
    if (current === endNode.id) {
      const path: Array<{ x: number; z: number }> = [{ x: endX, z: endZ }];
      let curr: string | undefined = current;
      while (curr) {
        const n = ROAD_GRAPH.nodeMap.get(curr)!;
        path.push({ x: n.x, z: n.z });
        curr = cameFrom.get(curr);
      }
      path.push({ x: startX, z: startZ });
      path.reverse();
      return path;
    }

    openSet.delete(current);
    const currNode = ROAD_GRAPH.nodeMap.get(current)!;
    const neighbors = ROAD_GRAPH.adjacency.get(current) ?? [];
    for (const nId of neighbors) {
      const nNode = ROAD_GRAPH.nodeMap.get(nId)!;
      const dist = Math.hypot(nNode.x - currNode.x, nNode.z - currNode.z);
      const tentativeG = (gScore.get(current) ?? Infinity) + dist;
      if (tentativeG < (gScore.get(nId) ?? Infinity)) {
        cameFrom.set(nId, current);
        gScore.set(nId, tentativeG);
        fScore.set(nId, tentativeG + Math.hypot(endNode.x - nNode.x, endNode.z - nNode.z));
        openSet.add(nId);
      }
    }
  }

  return [
    { x: startX, z: startZ },
    { x: endX, z: endZ },
  ];
}

export function getRouteLengthMeters(route: Array<{ x: number; z: number }>): number {
  let len = 0;
  for (let i = 1; i < route.length; i++) {
    len += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
  }
  return len;
}

export function getTurnHint(
  px: number,
  pz: number,
  headingRad: number,
  route: Array<{ x: number; z: number }>,
): { instruction: string; distanceM: number } {
  if (route.length < 2) return { instruction: 'No destination set', distanceM: 0 };
  const target = route[1];
  const dx = target.x - px;
  const dz = target.z - pz;
  const dist = Math.hypot(dx, dz);
  if (route.length === 2 && dist < 24) {
    return { instruction: 'Arriving at destination', distanceM: Math.round(dist) };
  }
  const desired = Math.atan2(dx, dz);
  let diff = desired - headingRad;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  let instruction = 'Continue straight';
  if (Math.abs(diff) > 2.35) instruction = 'Make a U-turn';
  else if (diff > 0.45) instruction = 'Turn left ahead';
  else if (diff < -0.45) instruction = 'Turn right ahead';

  return { instruction, distanceM: Math.round(dist) };
}

export function getRegionAt(x: number, z: number): RegionInfo {
  let closest = REGIONS[0];
  let best = Infinity;
  for (const r of REGIONS) {
    const d = Math.hypot(x - r.x, z - r.z) - r.radius * 0.25;
    if (d < best) {
      best = d;
      closest = r;
    }
  }
  return closest;
}

export function isOnRoad(x: number, z: number, margin = 0): boolean {
  for (const line of ROAD_GRID_LINES) {
    const hw = (Math.abs(line) === 600 ? 11 : ARTERIAL_WIDTH / 2) + margin;
    if (Math.abs(x - line) <= hw && z >= -620 && z <= 620) return true;
    if (Math.abs(z - line) <= hw && x >= -620 && x <= 620) return true;
  }
  return false;
}

export function groundHeightAt(x: number, z: number): number {
  // Keep roads & city flat so traffic, sidewalks, and buildings always sit perfectly flush
  if (isOnRoad(x, z, 22)) return 0;
  // Gentle rolling mountain terrain in NW corner outside road corridor
  const distMtn = Math.hypot(x + 690, z + 690);
  if (distMtn < 190) {
    const t = 1 - distMtn / 190;
    return t * t * 38;
  }
  // Gentle sand slope to ocean past z > 665
  if (z > 650) {
    return Math.max(-2.2, -(z - 650) * 0.032);
  }
  // Offroad dunes NE corner
  const distDune = Math.hypot(x - 710, z + 710);
  if (distDune < 130) {
    return (1 - distDune / 130) * 8 + Math.sin(x * 0.04) * Math.cos(z * 0.04) * 1.4;
  }
  return 0;
}

export function getSpawnPosition(): { x: number; z: number; heading: number } {
  // Open downtown boulevard facing north toward the civic plaza & skyscrapers
  return { x: LANE_OFFSET, z: 120, heading: Math.PI };
}

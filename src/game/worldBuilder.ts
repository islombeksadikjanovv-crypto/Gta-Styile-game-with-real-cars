import * as THREE from 'three';
import {
  WORLD_HALF_SIZE,
  ROAD_GRID_LINES,
  ARTERIAL_WIDTH,
  SIDEWALK_WIDTH,
  COASTLINE_Z,
  ROAD_GRAPH,
  BuildingCollider,
  ColliderKind,
  WORLD_POIS,
} from './worldData';
import { ProceduralTexturePack } from './textures';
import { VEHICLES, createDefaultCustomization } from './vehicles';
import { buildVehicleModel, BuiltVehicle } from './vehicleBuilder';
import { buildVehicleColliderProfile, VehicleColliderProfile } from './vehicleCollision';

export interface TrafficLightVisual {
  nodeId: string;
  x: number;
  z: number;
  nsRed: THREE.MeshStandardMaterial;
  nsYellow: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewYellow: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
  walkNS: THREE.MeshStandardMaterial;
  walkEW: THREE.MeshStandardMaterial;
}

export interface ZooAnimalActor {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  phase: number;
  speed: number;
  kind: 'lion' | 'giraffe' | 'elephant' | 'zebra';
}

export interface FlyingBird {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  cx: number;
  cz: number;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

export interface ButterflyActor {
  mesh: THREE.Mesh;
  cx: number;
  cz: number;
  phase: number;
}

export interface ParkedCarActor {
  x: number;
  z: number;
  heading: number;
  profile: VehicleColliderProfile;
  model: BuiltVehicle;
}

export interface CoastalBoatActor {
  group: THREE.Group;
  baseY: number;
  phase: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: BuildingCollider[];
  trafficLights: TrafficLightVisual[];
  streetLampBulbs: THREE.MeshStandardMaterial;
  buildingWindowMat: THREE.MeshStandardMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  ewAsphaltMat?: THREE.MeshStandardMaterial;
  nsAsphaltMat?: THREE.MeshStandardMaterial;
  extraWindowMats?: THREE.MeshStandardMaterial[];
  lampGlowMat?: THREE.MeshBasicMaterial;
  beaconMats?: THREE.MeshBasicMaterial[];
  searchlights?: THREE.Object3D[];
  boatGroups?: CoastalBoatActor[];
  windTurbineRotors?: THREE.Object3D[];
  radarDish?: THREE.Object3D;
  foamStrip?: THREE.Mesh;
  neonSignMats: THREE.MeshBasicMaterial[];
  oceanMesh: THREE.Mesh;
  oceanBaseY: Float32Array;
  zooAnimals: ZooAnimalActor[];
  poiBeacons: Map<string, THREE.Mesh>;
  puddleMesh: THREE.InstancedMesh;
  palmCrowns: THREE.Object3D[];
  birds: FlyingBird[];
  butterflies: ButterflyActor[];
  fountainJets: THREE.Mesh[];
  carWashBrushes: THREE.Object3D[];
  eventPropGroup: THREE.Group;
  parkedCars: ParkedCarActor[];
}

function buildAnimal(kind: 'lion' | 'giraffe' | 'elephant' | 'zebra'): THREE.Group {
  const g = new THREE.Group();
  const colorMap = { lion: 0xc28a3d, giraffe: 0xe3b14d, elephant: 0x6b7280, zebra: 0xf1f5f9 };
  const mat = new THREE.MeshStandardMaterial({ color: colorMap[kind], roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });

  const scale = kind === 'elephant' ? 1.5 : kind === 'giraffe' ? 1.25 : 0.95;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1 * scale, 0.85 * scale, 2.0 * scale), mat);
  body.position.y = kind === 'giraffe' ? 1.65 : 1.05 * scale;
  body.castShadow = true;
  g.add(body);

  const legH = kind === 'giraffe' ? 1.5 : 0.72 * scale;
  [[-0.38, 0.65], [0.38, 0.65], [-0.38, -0.65], [0.38, -0.65]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, legH, 0.22 * scale), mat);
    leg.position.set(lx * scale, legH * 0.5, lz * scale);
    g.add(leg);
  });

  if (kind === 'giraffe') {
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.9, 0.36), mat);
    neck.position.set(0, 2.8, 0.85);
    neck.rotation.x = 0.16;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.62), mat);
    head.position.set(0, 3.7, 1.15);
    g.add(head);
  } else if (kind === 'elephant') {
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.85), mat);
    head.position.set(0, 1.85, 1.55);
    g.add(head);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.2, 0.28), mat);
    trunk.position.set(0, 1.18, 2.05);
    trunk.rotation.x = -0.25;
    g.add(trunk);
    [-0.72, 0.72].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.14), mat);
      ear.position.set(ex, 1.95, 1.35);
      g.add(ear);
    });
  } else if (kind === 'lion') {
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.55), new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.92 }));
    mane.position.set(0, 1.15, 0.92);
    g.add(mane);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.6), mat);
    head.position.set(0, 1.15, 1.22);
    g.add(head);
  } else {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.78), mat);
    head.position.set(0, 1.48, 1.12);
    g.add(head);
    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.84, 0.14), darkMat);
      stripe.position.set(0, 1.0, i * 0.34);
      g.add(stripe);
    }
  }
  return g;
}

// Helper: Curved arched palm tree with segmented trunk & drooping multi-frond crown
function buildCurvedPalmTree(
  height: number,
  leanX: number,
  leanZ: number,
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  coconutMat: THREE.Material,
  sharedFrondGeo: THREE.BufferGeometry,
): { group: THREE.Group; crown: THREE.Group } {
  const g = new THREE.Group();
  const segs = 5;
  const segH = height / segs;
  let cx = 0;
  let cz = 0;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const nx = leanX * t1 * t1;
    const nz = leanZ * t1 * t1;
    const rBot = THREE.MathUtils.lerp(0.32, 0.17, t0);
    const rTop = THREE.MathUtils.lerp(0.32, 0.17, t1);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH * 1.12, 7), trunkMat);
    seg.position.set((cx + nx) * 0.5, (s + 0.5) * segH, (cz + nz) * 0.5);
    seg.rotation.z = -(nx - cx) / segH;
    seg.rotation.x = (nz - cz) / segH;
    seg.castShadow = true;
    g.add(seg);
    cx = nx;
    cz = nz;
  }

  const crown = new THREE.Group();
  crown.position.set(cx, height - 0.15, cz);

  // Small cluster of coconuts under crown
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), coconutMat);
    nut.position.set(Math.cos(ca) * 0.28, -0.25, Math.sin(ca) * 0.28);
    crown.add(nut);
  }

  // 8 arching layered fronds (outer lower ring + inner upper ring)
  for (let f = 0; f < 8; f++) {
    const ang = (f / 8) * Math.PI * 2 + (f % 2) * 0.18;
    const pivot = new THREE.Group();
    pivot.rotation.y = ang;
    const frond = new THREE.Mesh(sharedFrondGeo, frondMat);
    frond.position.z = 0.05;
    frond.rotation.x = f % 2 === 0 ? 0.28 : -0.08;
    const s = f % 2 === 0 ? 1.05 : 0.82;
    frond.scale.set(s, s, s);
    pivot.add(frond);
    crown.add(pivot);
  }
  g.add(crown);
  return { group: g, crown };
}

function makePalmFrondGeometry(): THREE.BufferGeometry {
  // Sculpted gently drooping curved blade
  const geo = new THREE.PlaneGeometry(0.95, 3.6, 2, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = Math.max(0, pos.getY(i) + 1.8); // 0..3.6 along length
    const t = Math.min(1, Math.max(0, vy / 3.6));
    const widthScale = Math.sin(Math.pow(t, 0.72) * Math.PI) * 1.15;
    const x = vx * widthScale;
    const z = vy;
    const y = Math.sin(t * Math.PI * 0.78) * 0.65 - t * t * 1.42 - Math.abs(vx) * 0.22;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Helper: Multi-tiered curved architectural double-arm LED streetlight
function buildSleekStreetLamp(
  poleMat: THREE.Material,
  bulbMat: THREE.Material,
  glowMat: THREE.Material,
  glowGeo: THREE.BufferGeometry,
  faceSignX: number,
  doubleArm = false,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8), poleMat);
  base.position.y = 0.32;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 7.2, 8), poleMat);
  shaft.position.y = 3.9;
  g.add(base, shaft);

  const armDirs = doubleArm ? [-1, 1] : [faceSignX];
  armDirs.forEach((dir) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.14), poleMat);
    arm.position.set(dir * 0.85, 7.45, 0);
    arm.rotation.z = dir * 0.14;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.36), poleMat);
    head.position.set(dir * 1.75, 7.52, 0);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.28), bulbMat);
    led.position.set(dir * 1.75, 7.42, 0);
    g.add(arm, head, led);

    // Subtle warm radial ground pool glow
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(dir * 1.85, 0.11, 0);
    g.add(glow);
  });
  return g;
}

export function buildOpenWorld(textures: ProceduralTexturePack): BuiltWorld {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const trafficLights: TrafficLightVisual[] = [];
  const neonSignMats: THREE.MeshBasicMaterial[] = [];
  const beaconMats: THREE.MeshBasicMaterial[] = [];
  const searchlights: THREE.Object3D[] = [];
  const boatGroups: CoastalBoatActor[] = [];
  const windTurbineRotors: THREE.Object3D[] = [];
  const zooAnimals: ZooAnimalActor[] = [];
  const poiBeacons = new Map<string, THREE.Mesh>();
  const palmCrowns: THREE.Object3D[] = [];

  const addBoxCollider = (id: string, x: number, z: number, w: number, d: number, h: number, kind: ColliderKind = 'building') => {
    colliders.push({ id, x, z, halfW: w * 0.5, halfD: d * 0.5, height: h, kind });
  };
  const addCircleCollider = (id: string, x: number, z: number, radius: number, h: number, kind: ColliderKind) => {
    colliders.push({ id, x, z, halfW: radius, halfD: radius, height: h, radius, kind });
  };

  // ==================== SHARED MATERIALS ====================
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.grass, roughness: 0.96 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.sand, roughness: 0.94 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.sidewalk, roughness: 0.82 });
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.plazaTile, roughness: 0.72, metalness: 0.08 });
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.woodBoardwalk, roughness: 0.82 });
  const uzbekMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.uzbekWall, roughness: 0.84 });
  const uzbekMosaicMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.uzbekTileMosaic, roughness: 0.35, metalness: 0.22 });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.82 });
  const roofTerracotta = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78 });
  const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.22, metalness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.88 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x9aa3af, roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3342, roughness: 0.38, metalness: 0.78 });

  // SEPARATE EW & NS asphalt textures so NEITHER road direction has stretched UVs & crisp near-camera grain!
  const ewTex = textures.asphalt.clone();
  ewTex.needsUpdate = true;
  ewTex.rotation = Math.PI / 2;
  ewTex.center.set(0.5, 0.5);
  ewTex.repeat.set(2, 110);
  const ewBump = textures.asphaltBump.clone();
  ewBump.needsUpdate = true;
  ewBump.rotation = Math.PI / 2;
  ewBump.center.set(0.5, 0.5);
  ewBump.repeat.set(2, 110);

  const nsTex = textures.asphalt.clone();
  nsTex.needsUpdate = true;
  nsTex.repeat.set(2, 110);
  const nsBump = textures.asphaltBump.clone();
  nsBump.needsUpdate = true;
  nsBump.repeat.set(2, 110);

  const interTex = textures.asphalt.clone();
  interTex.needsUpdate = true;
  interTex.repeat.set(2, 2);

  const ewAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ewTex,
    bumpMap: ewBump,
    bumpScale: 0.04,
    roughness: 0.78,
  });
  const nsAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: nsTex,
    bumpMap: nsBump,
    bumpScale: 0.04,
    roughness: 0.78,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: interTex,
    roughness: 0.78,
  });

  // Three rich architectural skyscraper curtain-wall materials
  const buildingWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.buildingWindowDay,
    emissive: 0xffffff,
    emissiveMap: textures.buildingWindowNight,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.58,
  });
  const towerBronzeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.towerGlassBronzeDay,
    emissive: 0xffffff,
    emissiveMap: textures.towerGlassBronzeNight,
    emissiveIntensity: 0.25,
    roughness: 0.26,
    metalness: 0.62,
  });
  const towerCyanMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.towerGlassCyanDay,
    emissive: 0xffffff,
    emissiveMap: textures.towerGlassCyanNight,
    emissiveIntensity: 0.28,
    roughness: 0.18,
    metalness: 0.66,
  });
  const extraWindowMats = [towerBronzeMat, towerCyanMat];
  const podiumGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2537,
    roughness: 0.12,
    metalness: 0.75,
    clearcoat: 1.0,
    emissive: 0x3b2f1e,
    emissiveIntensity: 0.22,
  });

  const streetLampBulbs = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffc966,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({
    map: textures.glowDisc,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lampGlowGeo = new THREE.PlaneGeometry(8.5, 8.5);

  // ==================== 1. TERRAIN, URBAN PADS, BEACH & OCEAN ====================
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_HALF_SIZE * 3.4, WORLD_HALF_SIZE * 3.4),
    grassMat,
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.10;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Paved urban ground pads under city districts (no skyscrapers standing on bright green grass!)
  const addUrbanPad = (cx: number, cz: number, w: number, d: number, mat: THREE.Material) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, -0.04, cz);
    pad.receiveShadow = true;
    group.add(pad);
  };
  addUrbanPad(0, 0, 560, 560, plazaMat); // Modern Downtown & Civic core
  addUrbanPad(-60, -238, 128, 86, plazaMat); // Shopping Center plaza
  addUrbanPad(595, -300, 260, 240, concreteMat); // Industrial district tarmac
  addUrbanPad(225, -240, 120, 80, plazaMat); // Dealership Mile pad
  addUrbanPad(675, 300, 175, 360, asphaltMat); // Airport tarmac apron

  // Red Canyon sandy ochre basin (NE corner)
  const canyon = new THREE.Mesh(
    new THREE.CircleGeometry(215, 28),
    new THREE.MeshStandardMaterial({ color: 0xb26d43, roughness: 0.96 }),
  );
  canyon.rotation.x = -Math.PI / 2;
  canyon.position.set(660, -0.04, -650);
  group.add(canyon);

  // Beach golden strip (south coast)
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2.6, 165), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, -0.02, COASTLINE_Z - 42);
  beach.receiveShadow = true;
  group.add(beach);

  // Shimmering Ocean with animated wave ripples + shallow turquoise gradient strip
  const oceanGeo = new THREE.PlaneGeometry(WORLD_HALF_SIZE * 3.4, 620, 64, 18);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0369a1,
    bumpMap: textures.waterBump,
    bumpScale: 0.16,
    roughness: 0.14,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, -0.55, COASTLINE_Z + 295);
  group.add(oceanMesh);
  const oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
  for (let i = 0; i < oceanBaseY.length; i++) oceanBaseY[i] = oceanGeo.attributes.position.getY(i);

  // Animated shoreline turquoise shallow band + white foam edge
  const shallowBand = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2.8, 36),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.36, depthWrite: false }),
  );
  shallowBand.rotation.x = -Math.PI / 2;
  shallowBand.position.set(0, -0.34, COASTLINE_Z + 8);
  group.add(shallowBand);

  const foamStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2.6, 4.8),
    new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  foamStrip.rotation.x = -Math.PI / 2;
  foamStrip.position.set(0, -0.26, COASTLINE_Z - 4);
  group.add(foamStrip);

  // Pine Forest Lake (SW region) with wooden dock
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(74, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x0d7a96,
      bumpMap: textures.waterBump,
      bumpScale: 0.1,
      roughness: 0.1,
      metalness: 0.55,
      clearcoat: 1.0,
    }),
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(-340, 0.04, 515);
  group.add(lake);
  const lakeRim = new THREE.Mesh(
    new THREE.RingGeometry(72, 79, 32),
    new THREE.MeshStandardMaterial({ color: 0xa18460, roughness: 0.94 }),
  );
  lakeRim.rotation.x = -Math.PI / 2;
  lakeRim.position.set(-340, 0.01, 515);
  group.add(lakeRim);
  const lakeDock = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.32, 18), boardwalkMat);
  lakeDock.position.set(-340, 0.35, 448);
  group.add(lakeDock);

  // ==================== 2. CRISP ROAD GRID, CURBS, LANE MARKINGS & GUARDRAILS ====================
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const shoulderMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72 });
  const stopBarMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
  const dashGeoH = new THREE.PlaneGeometry(5.8, 0.24);
  const dashGeoV = new THREE.PlaneGeometry(0.24, 5.8);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.38, metalness: 0.75 });
  const lineSpan = 1224;

  ROAD_GRID_LINES.forEach((coord) => {
    const isHwy = Math.abs(coord) === 600;
    const w = isHwy ? 22 : ARTERIAL_WIDTH;

    // EW Road (properly oriented horizontal asphalt texture!)
    const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(lineSpan, w), ewAsphaltMat);
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.position.set(0, 0.04, coord);
    ewRoad.receiveShadow = true;
    group.add(ewRoad);

    // NS Road (properly oriented vertical asphalt texture!)
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(w, lineSpan), nsAsphaltMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(coord, 0.05, 0);
    nsRoad.receiveShadow = true;
    group.add(nsRoad);

    // Subtle crisp white shoulder lines flanking each road
    const shOff = w * 0.5 - 0.55;
    [-shOff, shOff].forEach((off) => {
      const shE = new THREE.Mesh(new THREE.PlaneGeometry(lineSpan, 0.18), shoulderMat);
      shE.rotation.x = -Math.PI / 2;
      shE.position.set(0, 0.072, coord + off);
      group.add(shE);

      const shN = new THREE.Mesh(new THREE.PlaneGeometry(0.18, lineSpan), shoulderMat);
      shN.rotation.x = -Math.PI / 2;
      shN.position.set(coord + off, 0.074, 0);
      group.add(shN);
    });

    // Sidewalks + raised stone curb lip
    const swOff = w * 0.5 + SIDEWALK_WIDTH * 0.5;
    [-swOff, swOff].forEach((off) => {
      const swE = new THREE.Mesh(new THREE.BoxGeometry(lineSpan, 0.18, SIDEWALK_WIDTH), sidewalkMat);
      swE.position.set(0, 0.09, coord + off);
      swE.receiveShadow = true;
      group.add(swE);
      const swN = new THREE.Mesh(new THREE.BoxGeometry(SIDEWALK_WIDTH, 0.18, lineSpan), sidewalkMat);
      swN.position.set(coord + off, 0.09, 0);
      swN.receiveShadow = true;
      group.add(swN);

      const curbSign = off > 0 ? -1 : 1;
      const curbE = new THREE.Mesh(new THREE.BoxGeometry(lineSpan, 0.22, 0.28), curbMat);
      curbE.position.set(0, 0.11, coord + off + curbSign * (SIDEWALK_WIDTH * 0.5 - 0.14));
      group.add(curbE);
      const curbN = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, lineSpan), curbMat);
      curbN.position.set(coord + off + curbSign * (SIDEWALK_WIDTH * 0.5 - 0.14), 0.11, 0);
      group.add(curbN);
    });

    // Highway steel guardrails along outer edges of ±600 Grand Ring Highway
    if (isHwy) {
      const outerOff = (coord > 0 ? 1 : -1) * (w * 0.5 + SIDEWALK_WIDTH + 0.4);
      const gE = new THREE.Mesh(new THREE.BoxGeometry(lineSpan, 0.55, 0.26), railMat);
      gE.position.set(0, 0.65, coord + outerOff);
      const gN = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, lineSpan), railMat);
      gN.position.set(coord + outerOff, 0.65, 0);
      group.add(gE, gN);
    }

    // Center dashed yellow lines (skip intersections)
    for (let d = -580; d <= 580; d += 18) {
      if (ROAD_GRID_LINES.some((r) => Math.abs(d - r) < 16)) continue;
      if (isHwy) {
        // Double solid/dashed yellow lines on highway
        [-0.32, 0.32].forEach((o) => {
          const dh = new THREE.Mesh(dashGeoH, dashMat);
          dh.rotation.x = -Math.PI / 2;
          dh.position.set(d, 0.078, coord + o);
          group.add(dh);

          const dv = new THREE.Mesh(dashGeoV, dashMat);
          dv.rotation.x = -Math.PI / 2;
          dv.position.set(coord + o, 0.08, d);
          group.add(dv);
        });
      } else {
        const dh = new THREE.Mesh(dashGeoH, dashMat);
        dh.rotation.x = -Math.PI / 2;
        dh.position.set(d, 0.078, coord);
        group.add(dh);

        const dv = new THREE.Mesh(dashGeoV, dashMat);
        dv.rotation.x = -Math.PI / 2;
        dv.position.set(coord, 0.08, d);
        group.add(dv);
      }
    }
  });

  // Clean dark tarmac intersection squares + crisp white stop bars
  ROAD_GRID_LINES.forEach((rx) => {
    const isHwyX = Math.abs(rx) === 600;
    ROAD_GRID_LINES.forEach((rz) => {
      const isHwyZ = Math.abs(rz) === 600;
      const wx = isHwyX ? 22.2 : ARTERIAL_WIDTH + 0.2;
      const wz = isHwyZ ? 22.2 : ARTERIAL_WIDTH + 0.2;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(wx, wz), asphaltMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(rx, 0.062, rz);
      pad.receiveShadow = true;
      group.add(pad);

      // Stop bars before crosswalks
      const barOff = 14.2;
      const sbN = new THREE.Mesh(new THREE.PlaneGeometry(wx * 0.44, 0.55), stopBarMat);
      sbN.rotation.x = -Math.PI / 2;
      sbN.position.set(rx + wx * 0.24, 0.082, rz - barOff);
      const sbS = sbN.clone();
      sbS.position.set(rx - wx * 0.24, 0.082, rz + barOff);
      const sbE = new THREE.Mesh(new THREE.PlaneGeometry(0.55, wz * 0.44), stopBarMat);
      sbE.rotation.x = -Math.PI / 2;
      sbE.position.set(rx + barOff, 0.082, rz + wz * 0.24);
      const sbW = sbE.clone();
      sbW.position.set(rx - barOff, 0.082, rz - wz * 0.24);
      group.add(sbN, sbS, sbE, sbW);
    });
  });

  // Overhead Green Highway Directional Sign Gantries
  const hwySignMat = new THREE.MeshBasicMaterial({ map: textures.highwaySign });
  const buildHighwayGantry = (gx: number, gz: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    g.rotation.y = rotY;
    [-13.5, 13.5].forEach((ox) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 9.2, 8), railMat);
      leg.position.set(ox, 4.6, 0);
      g.add(leg);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(28.5, 0.65, 0.55), railMat);
    beam.position.y = 8.8;
    const board = new THREE.Mesh(new THREE.BoxGeometry(15.5, 3.6, 0.32), hwySignMat);
    board.position.set(0, 8.9, 0.36);
    const boardB = board.clone();
    boardB.position.z = -0.36;
    boardB.rotation.y = Math.PI;
    g.add(beam, board, boardB);
    group.add(g);
  };
  buildHighwayGantry(0, 540, 0);
  buildHighwayGantry(0, -540, 0);
  buildHighwayGantry(540, 0, Math.PI / 2);
  buildHighwayGantry(-540, 0, Math.PI / 2);

  // ==================== 3. ZEBRA CROSSINGS & TRAFFIC SIGNALS ====================
  const cwMat = new THREE.MeshBasicMaterial({ map: textures.crosswalk, polygonOffset: true, polygonOffsetFactor: -1 });
  ROAD_GRAPH.crosswalks.forEach((cw) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw.roadWidth, cw.length), cwMat);
    mesh.rotation.x = -Math.PI / 2;
    if (cw.axis === 'NS') mesh.rotation.z = Math.PI / 2;
    mesh.position.set(cw.x, 0.09, cw.z);
    group.add(mesh);
  });

  ROAD_GRAPH.nodes.forEach((node) => {
    if (!node.hasTrafficLight) return;
    const nsRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 });
    const nsYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.1 });
    const nsGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 });
    const ewRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.1 });
    const ewYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.1 });
    const ewGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.1 });
    const walkNS = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.1 });
    const walkEW = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.1 });

    [
      { dx: -11.5, dz: -11.5 },
      { dx: 11.5, dz: 11.5 },
    ].forEach(({ dx, dz }, idx) => {
      const mast = new THREE.Group();
      mast.position.set(node.x + dx, 0, node.z + dz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.4, 8), poleMat);
      pole.position.y = 3.2;
      mast.add(pole);

      const armDir = idx === 0 ? 1 : -1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 0.18), poleMat);
      arm.position.set(armDir * 1.8, 6.1, 0);
      mast.add(arm);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.55), poleMat);
      box.position.set(armDir * 3.1, 5.5, 0);
      mast.add(box);

      const rMat = idx === 0 ? nsRed : ewRed;
      const yMat = idx === 0 ? nsYellow : ewYellow;
      const gMat = idx === 0 ? nsGreen : ewGreen;
      const wMat = idx === 0 ? walkNS : walkEW;

      const lensGeo = new THREE.SphereGeometry(0.18, 8, 8);
      const rL = new THREE.Mesh(lensGeo, rMat); rL.position.set(armDir * 3.1, 5.98, 0.30);
      const yL = new THREE.Mesh(lensGeo, yMat); yL.position.set(armDir * 3.1, 5.50, 0.30);
      const gL = new THREE.Mesh(lensGeo, gMat); gL.position.set(armDir * 3.1, 5.02, 0.30);
      const rLB = rL.clone(); rLB.position.z *= -1;
      const yLB = yL.clone(); yLB.position.z *= -1;
      const gLB = gL.clone(); gLB.position.z *= -1;
      const wBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), wMat);
      wBox.position.set(0, 2.8, 0);
      mast.add(rL, yL, gL, rLB, yLB, gLB, wBox);
      group.add(mast);
    });

    trafficLights.push({ nodeId: node.id, x: node.x, z: node.z, nsRed, nsYellow, nsGreen, ewRed, ewYellow, ewGreen, walkNS, walkEW });
  });

  // ==================== 4. SLEEK CURVED STREET LAMPS (Outer Grid Instanced + Downtown Hero Lamps) ====================
  const outerLampPositions: Array<[number, number]> = [];
  for (const r of ROAD_GRID_LINES) {
    if (Math.abs(r) > 350) continue;
    for (let d = -540; d <= 540; d += 70) {
      if (ROAD_GRID_LINES.some((x) => Math.abs(d - x) < 28)) continue;
      if (Math.abs(r) === 0 && Math.abs(d) < 125) continue; // handled by hero boulevard lamps!
      outerLampPositions.push([r + 11.4, d], [d, r - 11.4]);
    }
  }
  const lampPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 7.0, 6), poleMat, outerLampPositions.length);
  const lampArmInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.12, 0.16), poleMat, outerLampPositions.length);
  const lampBulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.12, 0.32), streetLampBulbs, outerLampPositions.length);
  const dummy = new THREE.Object3D();
  outerLampPositions.forEach(([lx, lz], i) => {
    const onNS = ROAD_GRID_LINES.some((r) => Math.abs(lx - (r + 11.4)) < 1);
    dummy.position.set(lx, 3.5, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampPoleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(onNS ? lx - 0.65 : lx, 7.02, onNS ? lz : lz + 0.65);
    dummy.rotation.set(0, onNS ? 0 : Math.PI / 2, 0);
    dummy.updateMatrix();
    lampArmInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(onNS ? lx - 1.25 : lx, 6.95, onNS ? lz : lz + 1.25);
    dummy.updateMatrix();
    lampBulbInst.setMatrixAt(i, dummy.matrix);
  });
  lampPoleInst.computeBoundingSphere();
  lampArmInst.computeBoundingSphere();
  lampBulbInst.computeBoundingSphere();
  group.add(lampPoleInst, lampArmInst, lampBulbInst);

  // ==================== 5. MODERN DOWNTOWN METROPOLIS (Multi-Tiered Glass Skyscrapers + Infill + Arches + Billboards!) ====================
  const beaconMatA = new THREE.MeshBasicMaterial({ color: 0xff2244, fog: false });
  const beaconMatB = new THREE.MeshBasicMaterial({ color: 0xff3b30, fog: false });
  beaconMats.push(beaconMatA, beaconMatB);

  const buildSkyscraper = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    idx: number,
    registerCol = true,
  ) => {
    const style = idx % 3;
    const facadeMat = style === 0 ? buildingWindowMat : style === 1 ? towerBronzeMat : towerCyanMat;
    const accentColor = [0x06b6d4, 0xec4899, 0xf59e0b, 0x38bdf8][idx % 4];
    const neonMat = new THREE.MeshBasicMaterial({ color: accentColor, fog: false });
    neonSignMats.push(neonMat);

    // 1. Detailed Podium Lobby Base (lit curtain wall + steel colonnade columns + entrance awning!)
    const podH = Math.min(8.5, h * 0.16);
    const pod = new THREE.Mesh(new THREE.BoxGeometry(w + 3.6, podH, d + 3.6), facadeMat);
    pod.position.set(x, podH * 0.5, z);
    pod.castShadow = true;
    pod.receiveShadow = true;
    group.add(pod);

    const lobbyGlass = new THREE.Mesh(new THREE.BoxGeometry(w + 3.9, podH * 0.58, d + 3.9), podiumGlassMat);
    lobbyGlass.position.set(x, podH * 0.34, z);
    group.add(lobbyGlass);

    // Architectural colonnade piers framing the ground-floor lobby
    const pierStep = (w + 3.6) / 4;
    for (let pi = -2; pi <= 2; pi++) {
      const pierF = new THREE.Mesh(new THREE.BoxGeometry(0.9, podH, 0.9), poleMat);
      pierF.position.set(x + pi * pierStep, podH * 0.5, z + (d + 4.1) * 0.5);
      const pierB = pierF.clone();
      pierB.position.z = z - (d + 4.1) * 0.5;
      group.add(pierF, pierB);
    }
    for (let pi = -1; pi <= 1; pi++) {
      const pierL = new THREE.Mesh(new THREE.BoxGeometry(0.9, podH, 0.9), poleMat);
      pierL.position.set(x - (w + 4.1) * 0.5, podH * 0.5, z + pi * ((d + 3.6) / 3));
      const pierR = pierL.clone();
      pierR.position.x = x + (w + 4.1) * 0.5;
      group.add(pierL, pierR);
    }

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 5.2, 0.55, d + 5.2), poleMat);
    canopy.position.set(x, podH + 0.1, z);
    group.add(canopy);
    const podBand = new THREE.Mesh(new THREE.BoxGeometry(w + 5.4, 0.3, d + 5.4), neonMat);
    podBand.position.set(x, podH + 0.46, z);
    group.add(podBand);

    // 2. Main Glass Curtain-Wall Shaft
    const shaftH = h * 0.68;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, shaftH, d), facadeMat);
    shaft.position.set(x, podH + shaftH * 0.5, z);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    // Subtle corner architectural pilasters/fins for rich silhouette depth
    const finMat = style === 1 ? new THREE.MeshStandardMaterial({ color: 0x3e3229, roughness: 0.35, metalness: 0.7 }) : poleMat;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.95, shaftH + 1.2, 0.95), finMat);
      fin.position.set(x + sx * (w * 0.5), podH + shaftH * 0.5, z + sz * (d * 0.5));
      group.add(fin);
    });

    // 3. Tapered Upper Setback Tier
    const upperW = w * 0.76;
    const upperD = d * 0.76;
    const upperH = h * 0.24;
    const upperY = podH + shaftH;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(upperW, upperH, upperD), facadeMat);
    upper.position.set(x, upperY + upperH * 0.5, z);
    upper.castShadow = true;
    group.add(upper);

    // Glowing architectural crown ring + setback trim
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.55, d + 0.8), neonMat);
    midBand.position.set(x, upperY + 0.2, z);
    group.add(midBand);

    const crownY = upperY + upperH;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(upperW + 1.1, 1.35, upperD + 1.1), poleMat);
    crown.position.set(x, crownY + 0.5, z);
    const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(upperW + 1.5, 0.6, upperD + 1.5), neonMat);
    crownGlow.position.set(x, crownY + 1.2, z);
    group.add(crown, crownGlow);

    // Rooftop mechanical penthouse + spire + blinking red aviation beacon
    const mech = new THREE.Mesh(new THREE.BoxGeometry(upperW * 0.45, 3.2, upperD * 0.45), concreteMat);
    mech.position.set(x, crownY + 2.6, z);
    group.add(mech);

    if (h > 55) {
      const spireH = 12 + (idx % 4) * 4;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.48, spireH, 8), railMat);
      spire.position.set(x, crownY + 4 + spireH * 0.5, z);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), idx % 2 === 0 ? beaconMatA : beaconMatB);
      beacon.position.set(x, crownY + 4 + spireH + 0.4, z);
      group.add(spire, beacon);
    }

    if (registerCol) {
      addBoxCollider(`dt_tower_${idx}`, x, z, w + 3.2, d + 3.2, h);
    }
  };

  // Hero Downtown Towers (framing spawn looking straight north down x=0!)
  const towerSpecs: Array<[number, number, number, number, number]> = [
    [-46, -54, 24, 24, 88], [46, -54, 26, 26, 108], // Dramatic twin gateway towers right on spawn horizon!
    [-48, 48, 24, 24, 66], [48, 48, 24, 24, 72],
    [-92, -98, 28, 28, 96], [92, -98, 28, 28, 122],
    [-142, -125, 26, 26, 68], [142, -75, 28, 26, 78],
    [88, 95, 24, 24, 58], [-92, 92, 26, 26, 66],
    [-195, -90, 24, 24, 52], [185, -195, 28, 26, 54],
    [95, -190, 24, 24, 62], [-95, -195, 24, 24, 56],
    [-48, -148, 22, 22, 82], [48, -148, 22, 22, 74],
    [-150, 56, 22, 22, 48], [148, -152, 24, 24, 58],
    [46, -242, 22, 22, 46], [-145, -242, 26, 24, 44],
  ];
  towerSpecs.forEach(([x, z, w, d, h], i) => buildSkyscraper(x, z, w, d, h, i, true));

  // Dense Mid-Rise Infill City Blocks (gives the metropolis rich urban density in every direction!)
  const infillSpecs: Array<[number, number, number, number, number]> = [
    [-94, -46, 20, 18, 28], [94, -46, 20, 18, 32],
    [-94, 46, 20, 18, 26], [94, 46, 20, 18, 30],
    [-192, -46, 22, 18, 24], [-192, 46, 20, 18, 22],
    [192, -46, 20, 18, 26], [192, 46, 20, 18, 24],
    [-142, -52, 18, 18, 34], [142, 52, 20, 18, 28],
    [-46, 148, 22, 20, 24], [46, 148, 22, 20, 26],
    [-148, -192, 20, 18, 30], [148, -192, 20, 18, 32],
    [-48, -195, 18, 18, 36], [48, -195, 18, 18, 34],
  ];
  infillSpecs.forEach(([x, z, w, d, h], i) => {
    const mat = i % 2 === 0 ? towerBronzeMat : buildingWindowMat;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(x, h * 0.5, z);
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.8, d + 0.8), poleMat);
    roof.position.set(x, h + 0.4, z);
    group.add(roof);
    addBoxCollider(`dt_infill_${i}`, x, z, w, d, h);
  });

  // Iconic Illuminated Downtown Boulevard Gateway Arch (high overhead — completely clear driving!)
  const buildNeonArch = (az: number, colorA: number, colorB: number) => {
    const g = new THREE.Group();
    g.position.set(0, 0, az);
    const archGeo = new THREE.TorusGeometry(18.5, 0.72, 10, 36, Math.PI);
    const archMesh = new THREE.Mesh(archGeo, poleMat);
    archMesh.position.y = 4.2;
    const glowMatA = new THREE.MeshBasicMaterial({ color: colorA, fog: false });
    const glowMatB = new THREE.MeshBasicMaterial({ color: colorB, fog: false });
    neonSignMats.push(glowMatA, glowMatB);
    const stripA = new THREE.Mesh(new THREE.TorusGeometry(17.9, 0.24, 8, 36, Math.PI), glowMatA);
    stripA.position.set(0, 4.2, 0.55);
    const stripB = new THREE.Mesh(new THREE.TorusGeometry(19.1, 0.24, 8, 36, Math.PI), glowMatB);
    stripB.position.set(0, 4.2, -0.55);
    g.add(archMesh, stripA, stripB);
    [-18.5, 18.5].forEach((px) => {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 2.4), poleMat);
      ped.position.set(px, 2.4, 0);
      g.add(ped);
      addBoxCollider(`arch_ped_${az}_${px}`, px, az, 2.4, 2.4, 5.0, 'wall');
    });
    group.add(g);
  };
  buildNeonArch(-28, 0x06b6d4, 0xec4899);
  buildNeonArch(640, 0xf472b6, 0xfacc15); // Miami Beach entrance sunset arch!

  // Vibrant Glowing Freestanding City Billboards (cleanly clear of towers with steel support masts!)
  const mountBillboard = (bx: number, by: number, bz: number, rotY: number, w: number, h: number, tex: THREE.Texture) => {
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    g.rotation.y = rotY;
    // Steel support pylon grounded cleanly at y=0
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, by, 10), poleMat);
    pylon.position.y = by * 0.5;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, h + 0.9, 0.55), poleMat);
    frame.position.y = by;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, fog: true }),
    );
    face.position.set(0, by, 0.30);
    const faceB = face.clone();
    faceB.position.set(0, by, -0.30);
    faceB.rotation.y = Math.PI;
    g.add(pylon, frame, face, faceB);
    group.add(g);
  };
  mountBillboard(-24.5, 19, 64, 0.14, 13.5, 6.75, textures.billboardMiami);
  mountBillboard(24.5, 22, 18, -0.14, 14.5, 7.25, textures.billboardAuto);
  mountBillboard(-24.5, 18, -98, 0.18, 13.5, 6.75, textures.billboardMiami);
  mountBillboard(36, 15, 628, 0, 14, 7, textures.billboardMiami);

  // Subtle Soft-Fading Sweeping Skyline Searchlight Beams (widen gently upward!)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 16;
  beamCanvas.height = 128;
  const bCtx = beamCanvas.getContext('2d')!;
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 128);
  bGrad.addColorStop(0.0, 'rgba(200,245,255,0.0)');
  bGrad.addColorStop(0.45, 'rgba(200,245,255,0.12)');
  bGrad.addColorStop(0.88, 'rgba(255,235,190,0.42)');
  bGrad.addColorStop(1.0, 'rgba(255,245,215,0.65)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 16, 128);
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamGeo = new THREE.CylinderGeometry(14, 1.1, 130, 14, 1, true);
  beamGeo.translate(0, 65, 0);
  [[-46, 108, -54], [46, 118, -54], [92, 128, -98]].forEach(([sx, sy, sz], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, sy, sz);
    const cone = new THREE.Mesh(beamGeo, beamMat);
    cone.rotation.z = i % 2 === 0 ? 0.24 : -0.26;
    pivot.add(cone);
    group.add(pivot);
    searchlights.push(pivot);
  });

  // ==================== 6. TRADITIONAL UZBEK HOVLI NEIGHBORHOOD (-300, 0) ====================
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
  const buildUzbekHovli = (cx: number, cz: number, idPrefix: string) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(24, 3.0, 0.7), uzbekMat);
    backWall.position.set(0, 1.5, -10);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.0, 20), uzbekMat);
    leftWall.position.set(-12, 1.5, 0);
    const rightWall = leftWall.clone(); rightWall.position.x = 12;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.0, 0.7), uzbekMat);
    frontL.position.set(-7.75, 1.5, 10);
    const frontR = frontL.clone(); frontR.position.x = 7.75;
    // Ornate tile-capped metal gate
    const gate = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 0.28), gateMat);
    gate.position.set(0, 1.6, 10);
    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.8, 1.2), uzbekMosaicMat);
    gateArch.position.set(0, 3.4, 10);
    const gateCap = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 1.4), turquoiseMat);
    gateCap.position.set(0, 3.9, 10);

    // Living house + carved wooden ayvan veranda
    const house = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 7.5), uzbekMat);
    house.position.set(0, 2.3, -5.8);
    house.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 2.9, 4), roofTerracotta);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 6.0, -5.8);
    const veranda = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 3.2), woodMat);
    veranda.position.set(0, 3.8, -0.5);
    [-5.5, -1.8, 1.8, 5.5].forEach((vx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 8), woodMat);
      col.position.set(vx, 1.9, 0.9);
      g.add(col);
    });

    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(18, 9.5), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.04, 4.2);
    g.add(backWall, leftWall, rightWall, frontL, frontR, gate, gateArch, gateCap, house, roof, veranda, lawn);
    group.add(g);
    addBoxCollider(idPrefix, cx, cz - 5.8, 16, 7.5, 6);
  };
  [
    [-355, -80], [-355, -125], [-245, -80], [-245, -125],
    [-355, 80], [-355, 125], [-245, 125],
    [-555, 225], [-555, 345], [-645, 245],
  ].forEach(([hx, hz], idx) => buildUzbekHovli(hx, hz, `hovli_${idx}`));

  // ==================== 7. UZBEK CHOYXONAS (Tapchans, Carved Pillars & Warm Lanterns) ====================
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfcd34d });
  neonSignMats.push(lanternMat);
  const buildChoyxona = (cx: number, cz: number, idx: number) => {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(27, 0.28, 21), plazaMat);
    pad.position.y = 0.14;
    g.add(pad);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(24, 0.65, 14.5), roofTerracotta);
    roof.position.set(0, 4.7, -2);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.48, 14.9), uzbekMosaicMat);
    fascia.position.set(0, 4.28, -2);
    g.add(roof, fascia);
    [-10, -4, 4, 10].forEach((px) => {
      [-7.5, 3.5].forEach((pz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 4.4, 8), woodMat);
        col.position.set(px, 2.2, pz);
        g.add(col);
      });
      // Hanging warm tea lanterns
      const lant = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lanternMat);
      lant.position.set(px, 3.6, 4.5);
      g.add(lant);
    });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 });
    [-7, 0, 7].forEach((tx) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 3.4), woodMat);
      base.position.set(tx, 0.58, 5.2);
      const rug = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 3.0), rugMat);
      rug.position.set(tx, 0.96, 5.2);
      g.add(base, rug);
    });
    const signMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    neonSignMats.push(signMat);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.2, 0.35), signMat);
    sign.position.set(0, 5.6, 4.9);
    g.add(sign);
    group.add(g);
    addBoxCollider(`choyxona_${idx}`, cx, cz - 2, 22, 12, 5);
  };
  buildChoyxona(-148, 135, 0);
  buildChoyxona(-248, 75, 1);
  buildChoyxona(-535, 240, 2);

  // ==================== 8. REGISTAN-INSPIRED TURQUOISE DOME MOSQUE, BAZAAR, HOSPITAL & SCHOOL ====================
  const mosque = new THREE.Group();
  mosque.position.set(378, 0, 78);
  const mPlaza = new THREE.Mesh(new THREE.BoxGeometry(48, 0.32, 46), plazaMat);
  mPlaza.position.y = 0.16;
  const mBase = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 28), uzbekMat);
  mBase.position.y = 5.0;
  mBase.castShadow = true;
  // Tall tiled drum + ribbed turquoise dome + golden finial
  const mDrum = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.2, 4.6, 24), uzbekMosaicMat);
  mDrum.position.y = 12.2;
  const mDome = new THREE.Mesh(new THREE.SphereGeometry(9.6, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), turquoiseMat);
  mDome.scale.set(1, 1.22, 1);
  mDome.position.y = 14.0;
  const mFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 4.2, 8), goldMat);
  mFinial.position.y = 26.8;
  const mOrb = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), goldMat);
  mOrb.position.y = 26.5;
  // Grand arched pishtaq entrance portal with mosaic frame
  const mPortal = new THREE.Mesh(new THREE.BoxGeometry(12.5, 17, 3.8), uzbekMosaicMat);
  mPortal.position.set(0, 8.5, 14.5);
  const mArchRecess = new THREE.Mesh(new THREE.BoxGeometry(7.2, 11.5, 2.2), new THREE.MeshStandardMaterial({ color: 0x0c2d48, roughness: 0.7 }));
  mArchRecess.position.set(0, 5.75, 15.6);
  // Twin ornate ringed minarets
  [[-18, 15], [18, 15]].forEach(([mx, mz]) => {
    const min = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, 30, 14), uzbekMat);
    min.position.set(mx, 15, mz);
    min.castShadow = true;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.72, 2.4, 14), uzbekMosaicMat);
    band1.position.set(mx, 12, mz);
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.48, 2.2, 14), uzbekMosaicMat);
    band2.position.set(mx, 22, mz);
    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.65, 1.8, 14), turquoiseMat);
    balcony.position.set(mx, 29.8, mz);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), turquoiseMat);
    cap.position.set(mx, 31.4, mz);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.4, 6), goldMat);
    fin.position.set(mx, 33.4, mz);
    mosque.add(min, band1, band2, balcony, cap, fin);
  });
  mosque.add(mPlaza, mBase, mDrum, mDome, mFinial, mOrb, mPortal, mArchRecess);
  group.add(mosque);
  addBoxCollider('mosque', 378, 78, 30, 28, 16);

  // Bazaar awnings
  for (let i = 0; i < 4; i++) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(8, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xea580c : 0x0284c7, roughness: 0.72 }),
    );
    awning.position.set(220 + i * 11, 3.6, 86);
    group.add(awning);
  }

  // City Central Hospital (detailed modern medical center with glass window bands & awning)
  const hospPad = new THREE.Mesh(new THREE.PlaneGeometry(54, 42), plazaMat);
  hospPad.rotation.x = -Math.PI / 2;
  hospPad.position.set(378, -0.02, -78);
  const hosp = new THREE.Mesh(new THREE.BoxGeometry(34, 20, 22), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 }));
  hosp.position.set(378, 10, -78);
  hosp.castShadow = true;
  group.add(hospPad, hosp);
  for (let row = 0; row < 3; row++) {
    const wBand = new THREE.Mesh(new THREE.BoxGeometry(34.35, 2.2, 22.35), podiumGlassMat);
    wBand.position.set(378, 6.2 + row * 4.4, -78);
    group.add(wBand);
  }
  const hospBand = new THREE.Mesh(new THREE.BoxGeometry(34.6, 1.4, 22.6), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 }));
  hospBand.position.set(378, 19.3, -78);
  const hospCanopy = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 5.2), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 }));
  hospCanopy.position.set(378, 4.2, -64.8);
  group.add(hospBand, hospCanopy);
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const cH = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 0.4), crossMat); cH.position.set(378, 19.3, -66.5);
  const cV = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6, 0.4), crossMat); cV.position.set(378, 19.3, -66.5);
  group.add(cH, cV);
  addBoxCollider('hospital', 378, -78, 34, 22, 20);

  // Public School (with terracotta trim & window bands)
  const school = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 18), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.68 }));
  school.position.set(240, 5, -88);
  const sRoof = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.9, 19.2), roofTerracotta);
  sRoof.position.set(240, 10.2, -88);
  const sWin = new THREE.Mesh(new THREE.BoxGeometry(30.3, 2.2, 18.3), podiumGlassMat);
  sWin.position.set(240, 6.2, -88);
  group.add(school, sRoof, sWin);
  addBoxCollider('school', 240, -88, 30, 18, 10);

  // ==================== 9. LUXURY VILLAS WITH POOLS (-300, -300) ====================
  [[-245, -248], [-365, -248], [-245, -365], [-365, -365]].forEach(([vx, vz], i) => {
    const villaBase = new THREE.Mesh(new THREE.BoxGeometry(22, 4.6, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 }));
    villaBase.position.set(vx, 2.3, vz);
    villaBase.castShadow = true;
    const villaTop = new THREE.Mesh(new THREE.BoxGeometry(14, 3.8, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }));
    villaTop.position.set(vx - 2.5, 6.5, vz - 1.5);
    const terraceGlass = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.2, 0.25), podiumGlassMat);
    terraceGlass.position.set(vx + 2, 5.2, vz + 7.4);
    const pool = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.22, 6.5),
      new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.08, clearcoat: 1.0 }),
    );
    pool.position.set(vx, 0.14, vz + 14.5);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15, 0.12, 9.5), boardwalkMat);
    deck.position.set(vx, 0.06, vz + 14.5);
    group.add(villaBase, villaTop, terraceGlass, pool, deck);
    addBoxCollider(`villa_${i}`, vx, vz, 22, 16, 8);
  });

  // ==================== 10. INDUSTRIAL DISTRICT (Warehouses & Smokestacks) ====================
  [[520, -240], [520, -360], [670, -250], [670, -360]].forEach(([ix, iz], i) => {
    const wh = new THREE.Mesh(new THREE.BoxGeometry(38, 12.5, 24), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.42 }));
    wh.position.set(ix, 6.25, iz);
    wh.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(38.4, 1.0, 24.4), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }));
    stripe.position.set(ix, 10.5, iz);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.3, 30, 12), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
    stack.position.set(ix + 16, 15, iz);
    const redRing = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.72, 2.2, 12), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    redRing.position.set(ix + 16, 28, iz);
    group.add(wh, stripe, stack, redRing);
    addBoxCollider(`ind_${i}`, ix, iz, 38, 24, 12.5);
  });

  // ==================== 11. SHOPPING CENTER, DEALERSHIPS & GAS STATIONS ====================
  const mall = new THREE.Mesh(new THREE.BoxGeometry(58, 15, 34), towerCyanMat);
  mall.position.set(-60, 7.5, -238);
  mall.castShadow = true;
  group.add(mall);
  const mallTrim = new THREE.Mesh(new THREE.BoxGeometry(59, 1.2, 35), poleMat);
  mallTrim.position.set(-60, 15.2, -238);
  const mallSign = new THREE.Mesh(new THREE.BoxGeometry(28, 2.4, 0.5), new THREE.MeshBasicMaterial({ color: 0xec4899, fog: false }));
  mallSign.position.set(-60, 12.8, -220.6);
  neonSignMats.push(mallSign.material as THREE.MeshBasicMaterial);
  group.add(mallTrim, mallSign);
  addBoxCollider('mall', -60, -238, 58, 34, 15);

  WORLD_POIS.filter((p) => p.kind === 'dealership' || p.kind === 'garage').forEach((poi) => {
    const isDealer = poi.kind === 'dealership';
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(28, 9.5, 18),
      new THREE.MeshPhysicalMaterial({ color: isDealer ? 0x0f172a : 0x1f2937, roughness: 0.16, metalness: 0.65, clearcoat: 0.9 }),
    );
    bldg.position.set(poi.x, 4.75, poi.z - 16);
    group.add(bldg);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(28.6, 0.72, 18.6),
      new THREE.MeshBasicMaterial({ color: isDealer ? 0x06b6d4 : 0xf97316, fog: false }),
    );
    band.position.set(poi.x, 9.5, poi.z - 16);
    neonSignMats.push(band.material as THREE.MeshBasicMaterial);
    group.add(band);
    addBoxCollider(poi.id, poi.x, poi.z - 16, 28, 18, 9.5);
  });

  WORLD_POIS.filter((p) => p.kind === 'gas_station').forEach((poi) => {
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(21, 0.9, 13), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
    canopy.position.set(poi.x, 5.4, poi.z);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.25, 13.4), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    glow.position.set(poi.x, 4.92, poi.z);
    group.add(canopy, glow);
    [-8.5, 8.5].forEach((ox) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 5.4, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      col.position.set(poi.x + ox, 2.7, poi.z);
      group.add(col);
    });
    const pump = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 0.9), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
    pump.position.set(poi.x, 1.0, poi.z);
    group.add(pump);
  });

  // ==================== 12. CENTRAL PUBLIC PARK (Walkways, Fountain, Gazebo, Benches) ====================
  const parkGround = new THREE.Mesh(new THREE.PlaneGeometry(178, 178), grassMat);
  parkGround.rotation.x = -Math.PI / 2;
  parkGround.position.set(-90, 0.03, 210);
  group.add(parkGround);

  // Park stone cross walkways
  const pWalkA = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 165), sidewalkMat);
  pWalkA.rotation.x = -Math.PI / 2;
  pWalkA.position.set(-90, 0.05, 210);
  const pWalkB = new THREE.Mesh(new THREE.PlaneGeometry(165, 6.5), sidewalkMat);
  pWalkB.rotation.x = -Math.PI / 2;
  pWalkB.position.set(-90, 0.05, 210);
  group.add(pWalkA, pWalkB);

  // Ornate tiered park fountain
  const fRing = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.4, 1.15, 24), sidewalkMat);
  fRing.position.set(-90, 0.58, 210);
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.9, 24), new THREE.MeshPhysicalMaterial({ color: 0x22d3ee, roughness: 0.08, clearcoat: 1.0 }));
  fWater.position.set(-90, 0.65, 210);
  const fSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.3, 4.4, 12), sidewalkMat);
  fSpire.position.set(-90, 2.3, 210);
  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.0, 0.9, 16), sidewalkMat);
  fBowl.position.set(-90, 2.9, 210);
  group.add(fRing, fWater, fSpire, fBowl);

  // Wooden Gazebo in SE park corner
  const gz = new THREE.Group();
  gz.position.set(-48, 0, 248);
  const gzBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.8, 0.45, 8), boardwalkMat);
  gzBase.position.y = 0.22;
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.8, 8), roofTerracotta);
  gzRoof.position.y = 4.6;
  gz.add(gzBase, gzRoof);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.2, 6), woodMat);
    p.position.set(Math.cos(a) * 4.4, 1.85, Math.sin(a) * 4.4);
    gz.add(p);
  }
  group.add(gz);

  const benchMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 0.9), benchMat);
    bench.position.set(-90 + Math.cos(ang) * 16, 0.35, 210 + Math.sin(ang) * 16);
    bench.rotation.y = -ang + Math.PI / 2;
    group.add(bench);
  }

  // ==================== 13. REALISTIC ZOO (Enclosures + Animated Animals) ====================
  const zooArch = new THREE.Mesh(new THREE.BoxGeometry(16, 7.5, 2.2), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }));
  zooArch.position.set(220, 3.75, 240);
  group.add(zooArch);

  const enclosureSpecs: Array<{ x: number; z: number; kind: 'lion' | 'giraffe' | 'elephant' | 'zebra'; color: number }> = [
    { x: 245, z: 360, kind: 'lion', color: 0xc29f61 },
    { x: 355, z: 360, kind: 'giraffe', color: 0xb8a35a },
    { x: 245, z: 455, kind: 'elephant', color: 0x8f8876 },
    { x: 355, z: 455, kind: 'zebra', color: 0x6f9952 },
  ];
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.85 });
  enclosureSpecs.forEach((enc, i) => {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), new THREE.MeshStandardMaterial({ color: enc.color, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(enc.x, 0.04, enc.z);
    group.add(floor);
    [[0, -27, 54, 0.6], [0, 27, 54, 0.6], [-27, 0, 0.6, 54], [27, 0, 0.6, 54]].forEach(([ox, oz, w, d]) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, 2.1, d), fenceMat);
      f.position.set(enc.x + ox, 1.05, enc.z + oz);
      group.add(f);
    });
    for (let a = 0; a < 2; a++) {
      const animal = buildAnimal(enc.kind);
      animal.position.set(enc.x + (a === 0 ? -8 : 8), 0, enc.z + (a === 0 ? -6 : 6));
      group.add(animal);
      zooAnimals.push({
        group: animal,
        centerX: enc.x,
        centerZ: enc.z,
        radius: 13 + a * 4,
        phase: i * 1.6 + a * Math.PI,
        speed: 0.35 + a * 0.1,
        kind: enc.kind,
      });
    }
  });

  // ==================== 14. DETAILED AIRPORT (Runway Lights, Hangars, Radar Tower, Detailed Jetliner) ====================
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(40, 310), nsAsphaltMat);
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(700, 0.06, 300);
  group.add(runway);
  // Centerline + threshold piano keys + glowing edge lights
  for (let z = 175; z <= 425; z += 26) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 12), stopBarMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(700, 0.085, z);
    group.add(stripe);
  }
  [158, 442].forEach((tz) => {
    for (let px = -14; px <= 14; px += 4.6) {
      const key = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 11), stopBarMat);
      key.rotation.x = -Math.PI / 2;
      key.position.set(700 + px, 0.085, tz);
      group.add(key);
    }
  });
  const rwEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
  neonSignMats.push(rwEdgeMat);
  for (let z = 155; z <= 445; z += 24) {
    [-21, 21].forEach((ox) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), rwEdgeMat);
      bulb.position.set(700 + ox, 0.35, z);
      group.add(bulb);
    });
  }

  // Curved glass International Terminal + steel arch Hangars
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(36, 14, 92), towerCyanMat);
  terminal.position.set(640, 7, 290);
  terminal.castShadow = true;
  const termRoof = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 96, 14, 1, false, 0, Math.PI), railMat);
  termRoof.rotation.z = Math.PI / 2;
  termRoof.rotation.y = Math.PI / 2;
  termRoof.scale.set(1, 0.32, 1);
  termRoof.position.set(640, 14.1, 290);
  group.add(terminal, termRoof);
  addBoxCollider('airport_term', 640, 290, 36, 92, 14);

  // Control Tower + Spinning Radar Dish
  const towerStem = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 38, 12), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
  towerStem.position.set(645, 19, 365);
  const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 5.4, 5.8, 12), podiumGlassMat);
  towerCab.position.set(645, 40.5, 365);
  const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.8, 12), poleMat);
  towerCap.position.set(645, 43.8, 365);
  const radarDish = new THREE.Group();
  radarDish.position.set(645, 46.2, 365);
  const dishBar = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.1, 0.4), railMat);
  radarDish.add(dishBar);
  group.add(towerStem, towerCab, towerCap, radarDish);

  // Sleek Commercial Jet Airliner with turbofans & cockpit glass
  const jet = new THREE.Group();
  jet.position.set(700, 3.8, 240);
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.3, 34, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }));
  fuselage.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.5, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 19.6;
  const wings = new THREE.Mesh(new THREE.BoxGeometry(34, 0.55, 6.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
  const engMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
  [-8.5, 8.5].forEach((ex) => {
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.95, 4.4, 12), engMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(ex, -1.1, 0.8);
    jet.add(eng);
  });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.5, 5.6), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 }));
  tail.position.set(0, 4.4, -15);
  const tailH = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.4, 3.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  tailH.position.set(0, 1.1, -15.5);
  jet.add(fuselage, nose, wings, tail, tailH);
  group.add(jet);

  // ==================== 15. RACING CIRCUIT (Checkered Gantry, Grandstands, FIA Kerbs & Tire Barriers) ====================
  const gantry = new THREE.Group();
  gantry.position.set(-600, 0, 125);
  [-13.5, 13.5].forEach((gx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10.2, 1.4), poleMat);
    leg.position.set(gx, 5.1, 0);
    gantry.add(leg);
  });
  const archBanner = new THREE.Mesh(
    new THREE.BoxGeometry(29, 3.2, 1.8),
    new THREE.MeshBasicMaterial({ map: textures.circuitBanner }),
  );
  archBanner.position.y = 9.8;
  gantry.add(archBanner);
  // Start lights row
  for (let li = -2; li <= 2; li++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), beaconMatA);
    lamp.position.set(li * 2.2, 7.8, 1.0);
    gantry.add(lamp);
  }
  group.add(gantry);

  // Tiered covered grandstands
  const standGroup = new THREE.Group();
  standGroup.position.set(-636, 0, 45);
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(16, 8.5, 72), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }));
  standBase.position.y = 4.25;
  const standRoof = new THREE.Mesh(new THREE.BoxGeometry(20, 0.8, 76), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
  standRoof.position.set(2.5, 12.2, 0);
  const seatColors = [0xef4444, 0x38bdf8, 0xfacc15, 0xec4899];
  for (let tier = 0; tier < 4; tier++) {
    const row = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 68), new THREE.MeshStandardMaterial({ color: seatColors[tier], roughness: 0.8 }));
    row.position.set(3.2 - tier * 2.5, 8.8 + tier * 0.5, 0);
    standGroup.add(row);
  }
  standGroup.add(standBase, standRoof);
  group.add(standGroup);
  addBoxCollider('circuit_stand', -636, 45, 16, 72, 12);

  // Red/white FIA apex kerbs along racing straight
  const kerbRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
  const kerbWht = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  for (let kz = -40; kz <= 180; kz += 6) {
    const mat = (kz / 6) % 2 === 0 ? kerbRed : kerbWht;
    [-11.8, 11.8].forEach((kx) => {
      const k = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 5.8), mat);
      k.position.set(-600 + kx, 0.09, kz);
      group.add(k);
    });
  }

  // ==================== 16. EPIC CHIMGAN ALPINE MOUNTAINS (Sculpted Multi-Ridge Range, NO Pyramids!) ====================
  const mtnMat = new THREE.MeshStandardMaterial({ color: 0x4c4648, roughness: 0.94 });
  const mtnDark = new THREE.MeshStandardMaterial({ color: 0x36343a, roughness: 0.96 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.8 });
  const addAlpineMassif = (mx: number, mz: number, rad: number, ht: number, seed: number) => {
    // Cluster 3 overlapping asymmetrical ridged peaks for realistic mountain silhouettes
    const sub = [
      [0, 0, rad, ht],
      [-rad * 0.55, rad * 0.18, rad * 0.72, ht * 0.76],
      [rad * 0.52, -rad * 0.12, rad * 0.68, ht * 0.68],
    ];
    sub.forEach(([ox, oz, r, h], si) => {
      const geo = new THREE.ConeGeometry(r, h, 12, 3);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < pos.count; vi++) {
        const py = pos.getY(vi);
        if (py < h * 0.45 && py > -h * 0.48) {
          const ang = Math.atan2(pos.getZ(vi), pos.getX(vi));
          const jag = 1 + Math.sin(ang * 3 + seed + si) * 0.18 + Math.cos(ang * 5 + py * 0.08) * 0.12;
          pos.setX(vi, pos.getX(vi) * jag);
          pos.setZ(vi, pos.getZ(vi) * jag);
        }
      }
      geo.computeVertexNormals();
      const peak = new THREE.Mesh(geo, (seed + si) % 2 === 0 ? mtnMat : mtnDark);
      peak.position.set(mx + ox, h * 0.42, mz + oz);
      group.add(peak);
      if (si === 0 && h > 95) {
        const sGeo = new THREE.ConeGeometry(r * 0.34, h * 0.30, 12, 1);
        const snow = new THREE.Mesh(sGeo, snowMat);
        snow.position.set(mx + ox, h * 0.77, mz + oz);
        group.add(snow);
      }
    });
  };
  [
    [-730, -730, 120, 150, 1], [-580, -840, 115, 134, 2], [-840, -610, 110, 138, 3],
    [-390, -880, 125, 122, 4], [-170, -940, 135, 118, 5], [95, -930, 140, 128, 6],
    [320, -890, 120, 108, 7], [-790, -420, 102, 102, 8], [-860, -210, 94, 92, 9],
    [-890, 60, 96, 94, 10],
  ].forEach(([mx, mz, rad, ht, seed]) => addAlpineMassif(mx, mz, rad, ht, seed));

  // Dramatic Red Canyon layered terracotta mesas (NE off-road)
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.94 });
  const mesaCap = new THREE.MeshStandardMaterial({ color: 0xc26d3c, roughness: 0.9 });
  [[620, -620, 32, 22], [720, -690, 44, 34], [580, -720, 26, 18], [760, -560, 28, 20]].forEach(([cx, cz, rad, h]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.78, rad, h, 8), mesaMat);
    m.position.set(cx, h * 0.5, cz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad * 0.82, 3.2, 8), mesaCap);
    cap.position.set(cx, h + 1.5, cz);
    group.add(m, cap);
  });

  // Sleek Rotating Wind Turbines on the distant northern hills
  const wtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.2 });
  [[-160, -700], [-60, -715], [40, -705], [145, -720], [260, -700]].forEach(([wx, wz], idx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.35, 52, 10), wtMat);
    tower.position.set(wx, 26, wz);
    const hub = new THREE.Group();
    hub.position.set(wx, 52, wz + 1.4);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 8), wtMat);
    cone.rotation.x = Math.PI / 2;
    hub.add(cone);
    for (let b = 0; b < 3; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b / 3) * Math.PI * 2 + idx * 0.4;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.85, 22, 0.22), wtMat);
      blade.position.y = 11.5;
      arm.add(blade);
      hub.add(arm);
    }
    group.add(tower, hub);
    windTurbineRotors.push(hub);
  });

  // ==================== 17. SCULPTED MULTI-CLUSTER TREES & ARCHED MULTI-FROND PALMS ====================
  const treeCoords: Array<[number, number]> = [];
  for (let i = 0; i < 360; i++) {
    const angle = i * 2.39996;
    const rad = 58 + ((i * 53) % 700);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    if (tz > COASTLINE_Z - 35) continue;
    if (ROAD_GRID_LINES.some((r) => Math.abs(tx - r) < 20 || Math.abs(tz - r) < 20)) continue;
    if (tx > 590 && tz > 120 && tz < 480) continue; // clear airport
    if (Math.hypot(tx + 340, tz - 515) < 82) continue; // clear lake
    if (Math.abs(tx) < 160 && Math.abs(tz) < 160) continue; // keep dense downtown blocks clean
    treeCoords.push([tx, tz]);
  }

  // Natural multi-puff sculpted trees (3 rounded clusters per tree — ZERO blocky dodecahedron balls!)
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x52392b, roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.46, 4.2, 7), barkMat, treeCoords.length);
  const puffGeo = new THREE.SphereGeometry(1.9, 8, 6);
  const puffInst = new THREE.InstancedMesh(puffGeo, leafMat, treeCoords.length * 3);
  const tint = new THREE.Color();
  treeCoords.forEach(([tx, tz], i) => {
    const sc = 0.8 + ((i * 19) % 45) / 100;
    const yaw = (i * 1.1) % (Math.PI * 2);
    dummy.position.set(tx, 2.0 * sc, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const offsets = [
      [0, 4.9, 0, 1.15, 0.95],
      [Math.cos(yaw) * 1.1, 4.2, Math.sin(yaw) * 1.1, 0.88, 0.82],
      [-Math.cos(yaw + 0.7) * 0.95, 4.4, -Math.sin(yaw + 0.7) * 0.95, 0.82, 0.78],
    ];
    const baseHue = i % 11 === 0 ? 0.11 : 0.28 + ((i % 7) - 3) * 0.015; // Occasional golden autumn accent tree!
    const baseSat = i % 11 === 0 ? 0.65 : 0.46;
    offsets.forEach(([ox, oy, oz, sx, sy], k) => {
      const pi = i * 3 + k;
      dummy.position.set(tx + ox * sc, oy * sc, tz + oz * sc);
      dummy.rotation.set(0, yaw + k, 0);
      dummy.scale.set(sc * sx, sc * sy, sc * sx);
      dummy.updateMatrix();
      puffInst.setMatrixAt(pi, dummy.matrix);
      tint.setHSL(baseHue, baseSat, 0.24 + ((i + k) % 4) * 0.04);
      puffInst.setColorAt(pi, tint);
    });
  });
  trunkInst.computeBoundingSphere();
  puffInst.computeBoundingSphere();
  if (puffInst.instanceColor) puffInst.instanceColor.needsUpdate = true;
  group.add(trunkInst, puffInst);

  // Curved Arched Palm Trees lining Miami Sunset Beach AND Downtown Central Boulevard!
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4e38, roughness: 0.92 });
  const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x267a41, roughness: 0.66, side: THREE.DoubleSide });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.88 });
  const sharedFrondGeo = makePalmFrondGeometry();

  // Coastline palms
  for (let px = -560; px <= 560; px += 42) {
    const pz = COASTLINE_Z - 44 + ((Math.abs(px) % 3) * 6);
    const leanX = Math.sin(px * 0.1) * 1.4;
    const leanZ = 0.8 + (Math.abs(px) % 2) * 0.7;
    const h = 8.4 + ((Math.abs(px) * 7) % 28) / 10;
    const palm = buildCurvedPalmTree(h, leanX, leanZ, palmTrunkMat, palmFrondMat, coconutMat, sharedFrondGeo);
    palm.group.position.set(px, 0, pz);
    group.add(palm.group);
    palmCrowns.push(palm.crown);
    addCircleCollider(`palm_${px}`, px, pz, 0.42, h, 'tree');
  }

  // Register accurate trunk colliders for street-adjacent forest/park trees
  treeCoords.forEach(([tx, tz], i) => {
    if (Math.abs(tx) < 560 && Math.abs(tz) < 620) {
      addCircleCollider(`tree_${i}`, tx, tz, 0.52, 5.2, 'tree');
    }
  });

  // ==================== 18. MIAMI SUNSET COAST BOARDWALK, PIER, LIFEGUARD TOWERS & BOBBING YACHTS ====================
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(WORLD_HALF_SIZE * 1.6, 0.45, 11), boardwalkMat);
  boardwalk.position.set(0, 0.22, COASTLINE_Z - 14);
  boardwalk.receiveShadow = true;
  group.add(boardwalk);

  // Wooden Ocean Pier stretching out into shimmering water with warm string-light bollards
  const pier = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 92), boardwalkMat);
  pier.position.set(0, 1.35, COASTLINE_Z + 38);
  group.add(pier);
  for (let pz = COASTLINE_Z - 4; pz <= COASTLINE_Z + 80; pz += 14) {
    [-4.8, 4.8].forEach((ox) => {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.6, 8), woodMat);
      piling.position.set(ox, 0.1, pz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), streetLampBulbs);
      lamp.position.set(ox, 2.3, pz);
      group.add(piling, lamp);
    });
  }

  // Colorful Miami Lifeguard Watchtowers
  [[-150, 0x06b6d4], [150, 0xf43f5e], [-340, 0xfacc15]].forEach(([lx, col]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, COASTLINE_Z - 26);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 3.8), woodMat);
    legs.position.y = 1.6;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.0, 4.2), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    cabin.position.y = 4.6;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.4, 4), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.7;
    lg.add(legs, cabin, roof);
    group.add(lg);
  });

  // Offshore Luxury Sailboats & Yachts bobbing gently on the waves!
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, side: THREE.DoubleSide });
  const hullColors = [0xf8fafc, 0x0f172a, 0xe2e8f0, 0x06b6d4];
  [
    [-190, COASTLINE_Z + 125, 0.4], [-68, COASTLINE_Z + 150, -0.3],
    [85, COASTLINE_Z + 115, 0.2], [220, COASTLINE_Z + 165, -0.5],
    [340, COASTLINE_Z + 135, 0.15],
  ].forEach(([bx, bz, rotY], i) => {
    const boat = new THREE.Group();
    boat.position.set(bx, 0.2, bz);
    boat.rotation.y = rotY;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.9, 13.5), new THREE.MeshStandardMaterial({ color: hullColors[i % hullColors.length], roughness: 0.25 }));
    hull.position.y = 0.6;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 5.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 }));
    cabin.position.set(0, 2.2, -1.0);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 13.5, 6), railMat);
    mast.position.set(0, 8.2, 0.8);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(4.2, 11.5, 3), sailMat);
    sail.scale.set(0.12, 1, 1);
    sail.position.set(0, 8.6, -1.6);
    boat.add(hull, cabin, mast, sail);
    group.add(boat);
    boatGroups.push({ group: boat, baseY: 0.15, phase: i * 1.4 });
  });

  // ==================== 19. GLOWING INTERACTIVE WORLD MARKERS ====================
  WORLD_POIS.forEach((poi) => {
    if (!['garage', 'dealership', 'gas_station', 'race_event', 'car_wash', 'cafe', 'choyxona'].includes(poi.kind)) return;
    const color =
      poi.kind === 'garage'
        ? 0xf97316
        : poi.kind === 'dealership'
          ? 0x06b6d4
          : poi.kind === 'gas_station'
            ? 0x22c55e
            : poi.kind === 'car_wash'
              ? 0x38bdf8
              : poi.kind === 'cafe' || poi.kind === 'choyxona'
                ? 0xfbbf24
                : 0xec4899;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.2, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(poi.x, 0.22, poi.z);
    group.add(ring);
    poiBeacons.set(poi.id, ring);
  });

  // ==================== 20. ULTRA LIVING WORLD PROPS ====================
  // 20A. Car Wash Tunnels
  const carWashBrushes: THREE.Object3D[] = [];
  const washFrameMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 });
  const washCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const brushMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.9 });
  neonSignMats.push(washCyanMat);
  [
    { x: 122, z: 274 },
    { x: -58, z: 48 },
  ].forEach((cw, idx) => {
    const g = new THREE.Group();
    g.position.set(cw.x, 0, cw.z);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 11.5), washFrameMat);
    roof.position.y = 4.2;
    const neon = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.32, 0.22), washCyanMat);
    neon.position.set(0, 4.15, 5.82);
    const neonB = neon.clone(); neonB.position.z = -5.82;
    g.add(roof, neon, neonB);
    [-3.2, 3.2].forEach((wx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.0, 11.0), washFrameMat);
      wall.position.set(wx, 2.0, 0);
      g.add(wall);
      addBoxCollider(`wash_wall_${idx}_${wx}`, cw.x + wx, cw.z, 0.5, 11.0, 4.0, 'garage_door');
      const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.0, 10), brushMat);
      brush.position.set(wx * 0.58, 1.65, 0);
      g.add(brush);
      carWashBrushes.push(brush);
    });
    group.add(g);
  });

  // 20B. Bus Stops & Taxi Stand
  const shelterGlass = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.1, transparent: true, opacity: 0.45 });
  const benchWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
  [{ x: 18, z: -90 }, { x: -20, z: 242 }].forEach((bs, idx) => {
    const g = new THREE.Group();
    g.position.set(bs.x, 0, bs.z);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 5.4), shelterGlass);
    back.position.set(idx === 0 ? 1.1 : -1.1, 1.3, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 5.8), poleMat);
    top.position.set(0, 2.65, 0);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 3.4), benchWood);
    bench.position.set(idx === 0 ? 0.5 : -0.5, 0.35, 0);
    g.add(back, top, bench);
    group.add(g);
    addBoxCollider(`bus_stop_${idx}`, bs.x, bs.z, 2.4, 5.4, 2.6, 'barrier');
  });

  const taxiPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 8), poleMat);
  taxiPole.position.set(-20, 1.5, 96);
  const taxiSign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.12), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  taxiSign.position.set(-20, 2.95, 96);
  group.add(taxiPole, taxiSign);
  addCircleCollider('taxi_stand_pole', -20, 96, 0.28, 3.0, 'sign');

  // 20C. Outdoor Cafes & Terrace Umbrellas
  const umbPalette = [0xef4444, 0xf59e0b, 0x06b6d4, 0xec4899, 0x10b981];
  [{ x: 86, z: -138 }, { x: 64, z: 622 }, { x: -148, z: 135 }, { x: 140, z: -120 }].forEach((spot, si) => {
    for (let k = 0; k < 4; k++) {
      const tx = spot.x + (k % 2 === 0 ? -3.4 : 3.4);
      const tz = spot.z + (k < 2 ? -3.2 : 3.2);
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
      table.position.set(tx, 0.78, tz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.78, 8), poleMat);
      leg.position.set(tx, 0.39, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), poleMat);
      pole.position.set(tx, 1.9, tz);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 0.55, 8),
        new THREE.MeshStandardMaterial({ color: umbPalette[(si + k) % umbPalette.length], roughness: 0.7 }),
      );
      canopy.position.set(tx, 3.05, tz);
      group.add(table, leg, pole, canopy);
    }
  });

  // 20D. Bazaar Market Stalls
  const stallCanopies = [0x0ea5e9, 0xf97316, 0x22c55e, 0xe11d48, 0xfacc15];
  for (let i = 0; i < 6; i++) {
    const sx = 228 + (i % 3) * 11;
    const sz = 56 + Math.floor(i / 3) * 14;
    const g = new THREE.Group();
    g.position.set(sx, 0, sz);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.95, 2.2), benchWood);
    counter.position.y = 0.48;
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 3.2), new THREE.MeshStandardMaterial({ color: stallCanopies[i % stallCanopies.length], roughness: 0.75 }));
    top.position.y = 2.75; top.rotation.x = 0.14;
    [-2.5, 2.5].forEach((px) => {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 6), poleMat);
      p1.position.set(px, 1.38, -1.2);
      const p2 = p1.clone(); p2.position.z = 1.2;
      g.add(p1, p2);
    });
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.7), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    crate1.position.set(-1.3, 1.15, 0);
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.7), new THREE.MeshStandardMaterial({ color: 0x22c55e }));
    crate2.position.set(0.2, 1.15, 0);
    const crate3 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.7), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
    crate3.position.set(1.5, 1.15, 0);
    g.add(counter, top, crate1, crate2, crate3);
    group.add(g);
    addBoxCollider(`bazaar_stall_${i}`, sx, sz, 5.4, 2.4, 2.7, 'barrier');
  }

  // 20E. Detailed Construction Site (Concrete Multi-Floor Frame + Lattice Tower Crane + Hazard Beacons!)
  const craneYellow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.58 });
  const cX = 112;
  const cZ = -42;
  const sitePad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 20), concreteMat);
  sitePad.position.set(cX - 4, 0.17, cZ);
  group.add(sitePad);
  // 3-story exposed concrete building frame
  for (let fl = 0; fl < 3; fl++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(16, 0.55, 12), concreteMat);
    slab.position.set(cX - 6, 4.2 + fl * 4.2, cZ - 1);
    group.add(slab);
    [-13.2, -6, 1.2].forEach((cx) => {
      [-6.2, 4.2].forEach((cz) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.2, 0.65), concreteMat);
        col.position.set(cX + cx, 2.1 + fl * 4.2, cZ + cz);
        group.add(col);
      });
    });
  }
  // Proper lattice steel tower crane with operator cab, jib, counterweights & hanging hook
  for (let lv = 0; lv < 9; lv++) {
    const y0 = lv * 4.4;
    const ring = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 2.0), craneYellow);
    ring.position.set(cX + 5.5, y0 + 4.4, cZ);
    group.add(ring);
    [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].forEach(([ox, oz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.5, 0.24), craneYellow);
      leg.position.set(cX + 5.5 + ox, y0 + 2.25, cZ + oz);
      group.add(leg);
    });
  }
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.4), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  cab.position.set(cX + 4.4, 40.2, cZ + 1.1);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(34, 1.5, 1.5), craneYellow);
  boom.position.set(cX - 4.5, 41.2, cZ);
  const counterW = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.4, 2.2), concreteMat);
  counterW.position.set(cX + 12.2, 41.0, cZ);
  const hookLine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 15, 6), poleMat);
  hookLine.position.set(cX - 15.5, 33.4, cZ);
  const craneBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), beaconMatA);
  craneBeacon.position.set(cX + 5.5, 44.5, cZ);
  group.add(cab, boom, counterW, hookLine, craneBeacon);
  addBoxCollider('crane_base', cX + 5.5, cZ, 3.0, 3.0, 12, 'barrier');
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  for (let b = 0; b < 5; b++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.35), barrierMat);
    bar.position.set(cX - 13 + b * 3.8, 0.45, cZ + 9);
    group.add(bar);
    addBoxCollider(`site_barrier_${b}`, cX - 13 + b * 3.8, cZ + 9, 2.6, 0.4, 0.9, 'barrier');
  }

  // 20F. Animated Park Fountain Jets (near Central Plaza)
  const fountainJets: THREE.Mesh[] = [];
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 });
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.75, 24), new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.5 }));
  basin.position.set(0, 0.37, 300);
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(6.6, 24), new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.08, clearcoat: 1.0 }));
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.set(0, 0.72, 300);
  group.add(basin, waterDisc);
  addCircleCollider('park_fountain_basin', 0, 300, 7.4, 1.2, 'wall');
  for (let j = 0; j < 7; j++) {
    const ang = (j / 6) * Math.PI * 2;
    const rad = j === 0 ? 0 : 2.6;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, j === 0 ? 4.4 : 2.6, 8), jetMat);
    jet.position.set(Math.cos(ang) * rad, 2.0, 300 + Math.sin(ang) * rad);
    group.add(jet);
    fountainJets.push(jet);
  }

  // 20G. Instanced Flower Beds
  const flowerCount = 120;
  const flowerInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.38, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), flowerCount);
  const fColor = new THREE.Color();
  for (let i = 0; i < flowerCount; i++) {
    const cluster = i % 3;
    const cx = cluster === 0 ? 0 : cluster === 1 ? -40 : 40;
    const cz = cluster === 0 ? 286 : cluster === 1 ? 260 : 260;
    const ang = i * 2.39996;
    const rad = 2.0 + ((i * 17) % 14);
    dummy.position.set(cx + Math.cos(ang) * rad, 0.25, cz + Math.sin(ang) * rad);
    dummy.scale.setScalar(0.65 + (i % 4) * 0.16);
    dummy.rotation.set(0, i * 0.5, 0);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    fColor.setHex([0xf43f5e, 0xfacc15, 0xa855f7, 0xf97316, 0x38bdf8][i % 5]);
    flowerInst.setColorAt(i, fColor);
  }
  flowerInst.computeBoundingSphere();
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(flowerInst);

  // 20H. Beach Umbrellas & Loungers
  const sandLoungerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  for (let bx = -220; bx <= 220; bx += 34) {
    const bz = COASTLINE_Z - 26 + ((Math.abs(bx) % 2) * 5);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), poleMat);
    pole.position.set(bx, 1.25, bz);
    const umb = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 0.72, 8),
      new THREE.MeshStandardMaterial({ color: umbPalette[Math.abs(bx) % umbPalette.length], roughness: 0.72 }),
    );
    umb.position.set(bx, 2.55, bz);
    const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.28, 2.0), sandLoungerMat);
    lounger.position.set(bx + 1.5, 0.14, bz + 0.5);
    group.add(pole, umb, lounger);
  }

  // 20I. Instanced Street Signs
  const signPositions: Array<[number, number]> = [];
  for (let s = -240; s <= 240; s += 80) {
    if (s === 0) continue;
    signPositions.push([12.2, s], [-12.2, s], [s, 12.2], [s, -12.2]);
  }
  const sPoleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 2.8, 6), poleMat, signPositions.length);
  const signBoardGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 8);
  signBoardGeo.rotateX(Math.PI / 2);
  const sBoardInst = new THREE.InstancedMesh(signBoardGeo, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }), signPositions.length);
  signPositions.forEach(([sx, sz], i) => {
    const faceZ = Math.abs(sx) < 20;
    dummy.position.set(sx, 1.4, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    sPoleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(sx, 2.82, sz);
    dummy.rotation.set(0, faceZ ? 0 : Math.PI / 2, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    sBoardInst.setMatrixAt(i, dummy.matrix);
    addCircleCollider(`street_sign_${i}`, sx, sz, 0.25, 2.8, 'sign');
  });
  sPoleInst.computeBoundingSphere();
  sBoardInst.computeBoundingSphere();
  group.add(sPoleInst, sBoardInst);

  // 20I-2. HERO DOWNTOWN CENTRAL BOULEVARD — Arched Palm Trees, Sleek Curved LED Lamps, Planters & Benches (Framing Spawn!)
  const dtPlanterMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
  [-15.8, 15.8].forEach((sideX) => {
    const signX = sideX > 0 ? -1 : 1;
    for (let bz = -110; bz <= 116; bz += 26) {
      if (Math.abs(bz) < 20) continue;
      // Stone planter + soaring arched Miami palm tree!
      const planter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 2.4), dtPlanterMat);
      planter.position.set(sideX, 0.27, bz);
      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 2.0), barkMat);
      soil.position.set(sideX, 0.55, bz);
      group.add(planter, soil);

      const palm = buildCurvedPalmTree(
        7.8 + ((Math.abs(bz) % 3) * 0.75),
        signX * 0.85,
        Math.sin(bz) * 0.5,
        palmTrunkMat,
        palmFrondMat,
        coconutMat,
        sharedFrondGeo,
      );
      palm.group.position.set(sideX, 0.4, bz);
      group.add(palm.group);
      palmCrowns.push(palm.crown);
      addCircleCollider(`dt_blvd_tree_${sideX}_${bz}`, sideX, bz, 0.55, 7.8, 'tree');

      // Alternating sleek curved boulevard lamp + real slatted multi-part bench + low lush hedge border!
      if (bz + 13 <= 116 && Math.abs(bz + 13) > 20) {
        const lz = bz + 13;
        const lamp = buildSleekStreetLamp(poleMat, streetLampBulbs, lampGlowMat, lampGlowGeo, signX, false);
        lamp.position.set(sideX > 0 ? 11.8 : -11.8, 0, lz);
        group.add(lamp);
        addCircleCollider(`dt_blvd_lamp_${sideX}_${lz}`, lamp.position.x, lz, 0.24, 7.2, 'lamp');

        // Multi-part cast-iron & dark-wood slatted park bench facing the boulevard
        const bench = new THREE.Group();
        bench.position.set(sideX, 0, lz);
        bench.rotation.y = signX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        const darkBenchWood = new THREE.MeshStandardMaterial({ color: 0x5c341e, roughness: 0.8 });
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.58), darkBenchWood);
        seat.position.set(0, 0.48, 0);
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.48, 0.1), darkBenchWood);
        back.position.set(0, 0.78, -0.25);
        back.rotation.x = -0.15;
        [-1.0, 1.0].forEach((lx) => {
          const legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.1), poleMat);
          legF.position.set(lx, 0.23, 0.2);
          const legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), poleMat);
          legB.position.set(lx, 0.42, -0.22);
          bench.add(legF, legB);
        });
        bench.add(seat, back);
        group.add(bench);

        // Low landscaped greenery hedge strip behind the bench
        const hedgeBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.65, 5.2),
          new THREE.MeshStandardMaterial({ color: 0x1e5c36, roughness: 0.9 }),
        );
        hedgeBox.position.set(sideX - signX * 2.2, 0.34, lz);
        group.add(hedgeBox);
      }
    }
  });

  // 20J. Instanced Reflective Wet-Road Puddles
  const puddleCount = 46;
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.04,
    metalness: 0.82,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.58,
  });
  const puddleMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), puddleMat, puddleCount);
  puddleMesh.visible = false;
  for (let i = 0; i < puddleCount; i++) {
    const onNS = i % 2 === 0;
    const road = ROAD_GRID_LINES[(i * 2) % 3 + 1];
    const along = -420 + ((i * 87) % 840);
    const px = onNS ? road + ((i % 5) - 2) * 2.5 : along;
    const pz = onNS ? along : road + ((i % 5) - 2) * 2.5;
    dummy.position.set(px, 0.095, pz);
    dummy.rotation.set(-Math.PI / 2, 0, (i * 0.7) % Math.PI);
    dummy.scale.set(2.2 + (i % 4) * 0.7, 1.5 + (i % 3) * 0.6, 1);
    dummy.updateMatrix();
    puddleMesh.setMatrixAt(i, dummy.matrix);
  }
  puddleMesh.computeBoundingSphere();
  group.add(puddleMesh);

  // 20K. Flying Birds in the Sky
  const birds: FlyingBird[] = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.95, 0.28);
  for (let i = 0; i < 16; i++) {
    const bg = new THREE.Group();
    const wingL = new THREE.Mesh(wingGeo, birdMat); wingL.position.x = -0.45;
    const wingR = new THREE.Mesh(wingGeo, birdMat); wingR.position.x = 0.45;
    bg.add(wingL, wingR);
    group.add(bg);
    const anchor = i < 6 ? [0, 0] : i < 11 ? [0, 300] : [0, 620];
    birds.push({
      group: bg,
      wingL,
      wingR,
      cx: anchor[0],
      cz: anchor[1],
      radius: 28 + (i % 5) * 18,
      height: 36 + (i % 6) * 8,
      speed: 0.22 + (i % 4) * 0.06,
      phase: i * 1.15,
    });
  }

  // 20L. Park Butterflies
  const butterflies: ButterflyActor[] = [];
  const bfGeo = new THREE.PlaneGeometry(0.24, 0.16);
  for (let i = 0; i < 20; i++) {
    const bf = new THREE.Mesh(
      bfGeo,
      new THREE.MeshBasicMaterial({
        color: [0xfacc15, 0x38bdf8, 0xf472b6, 0xfb923c][i % 4],
        side: THREE.DoubleSide,
      }),
    );
    group.add(bf);
    butterflies.push({
      mesh: bf,
      cx: (i % 5 - 2) * 12,
      cz: 290 + Math.floor(i / 5 - 2) * 10,
      phase: i * 0.9,
    });
  }

  // 20M. Dynamic City Random Event Props Group
  const eventPropGroup = new THREE.Group();
  eventPropGroup.visible = false;
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  for (let c = -3; c <= 3; c++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 8), coneMat);
    cone.position.set(c === 0 ? -1.8 : 1.8, 0.42, c * 3.4);
    eventPropGroup.add(cone);
  }
  const evBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.35), barrierMat);
  evBar.position.set(0, 0.5, 0);
  eventPropGroup.add(evBar);
  group.add(eventPropGroup);

  // 19N. Parked Real-Prototype Cars along Curbs, Shopping Plaza, Choyxona & Beach
  const parkedSpots: Array<{ x: number; z: number; heading: number; vehicleIdx: number }> = [
    { x: -13.5, z: 72, heading: 0, vehicleIdx: 1 },
    { x: -13.5, z: 54, heading: 0, vehicleIdx: 10 },
    { x: 13.5, z: -26, heading: Math.PI, vehicleIdx: 4 },
    { x: 13.5, z: -46, heading: Math.PI, vehicleIdx: 7 },
    { x: -45, z: -222, heading: Math.PI / 2, vehicleIdx: 13 },
    { x: -35, z: -222, heading: Math.PI / 2, vehicleIdx: 19 },
    { x: -158, z: 122, heading: Math.PI, vehicleIdx: 22 },
    { x: 256, z: 78, heading: 0, vehicleIdx: 14 },
    { x: 215, z: -222, heading: Math.PI / 2, vehicleIdx: 2 },
    { x: 226, z: -222, heading: Math.PI / 2, vehicleIdx: 5 },
    { x: -82, z: 616, heading: Math.PI / 2, vehicleIdx: 15 },
    { x: 92, z: 616, heading: -Math.PI / 2, vehicleIdx: 8 },
    { x: 46, z: 54, heading: -Math.PI / 2, vehicleIdx: 24 },
    { x: -242, z: -234, heading: Math.PI / 2, vehicleIdx: 11 },
  ];
  const parkedCars: ParkedCarActor[] = [];
  parkedSpots.forEach((ps, i) => {
    const spec = VEHICLES[ps.vehicleIdx % VEHICLES.length];
    const cust = createDefaultCustomization(spec);
    cust.paintColor = spec.colorPalette[(i + 2) % spec.colorPalette.length];
    const model = buildVehicleModel(spec, cust, { lowDetail: true });
    model.group.position.set(ps.x, 0, ps.z);
    model.group.rotation.y = ps.heading;
    model.setNightLights(false, false);
    group.add(model.group);
    parkedCars.push({
      x: ps.x,
      z: ps.z,
      heading: ps.heading,
      profile: buildVehicleColliderProfile(spec),
      model,
    });
  });

  return {
    group,
    colliders,
    trafficLights,
    streetLampBulbs,
    buildingWindowMat,
    asphaltMat,
    ewAsphaltMat,
    nsAsphaltMat,
    extraWindowMats,
    lampGlowMat,
    beaconMats,
    searchlights,
    boatGroups,
    windTurbineRotors,
    radarDish,
    foamStrip,
    neonSignMats,
    oceanMesh,
    oceanBaseY,
    zooAnimals,
    poiBeacons,
    puddleMesh,
    palmCrowns,
    birds,
    butterflies,
    fountainJets,
    carWashBrushes,
    eventPropGroup,
    parkedCars,
  };
}

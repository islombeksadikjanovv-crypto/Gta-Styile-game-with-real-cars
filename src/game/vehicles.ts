export type VehicleCategory =
  | 'Supercar & GT'
  | 'Hypercar'
  | 'JDM & Drift'
  | 'Classic Legend';

export type BodyStyle =
  | 'hyper_wedge'
  | 'italian_mid'
  | 'horseshoe_hyper'
  | 'dihedral_aero'
  | 'sharp_stealth'
  | 'rear_engine_gt'
  | 'sport_suv'
  | 'luxury_suv'
  | 'boxy_offroad'
  | 'flagship_suv'
  | 'classic_muscle'
  | 'wide_muscle'
  | 'muscle_sedan'
  | 'exec_sedan'
  | 'sport_coupe'
  | 'long_hood_gt';

export type GrilleStyle =
  | 'splitter_wide'
  | 'trident_oval'
  | 'horseshoe'
  | 'twin_kidney'
  | 'panamericana'
  | 'single_frame'
  | 'split_muscle'
  | 'hex_mesh'
  | 'slat_chrome'
  | 'box_bar'
  | 'quad_blade';

export type HeadlightStyle =
  | 'boomerang'
  | 'vertical_blade'
  | 'quad_led'
  | 'hex_laser'
  | 'y_matrix'
  | 'round_halo'
  | 'angel_bar'
  | 'narrow_strip'
  | 'triple_bar'
  | 'vertical_stack';

export type TaillightStyle =
  | 'arc_strip'
  | 'twin_round'
  | 'full_bar'
  | 'y_tri'
  | 'quad_round'
  | 'l_hook'
  | 'triple_slash'
  | 'oval_halo';

export type ExhaustStyle =
  | 'center_high'
  | 'center_triple'
  | 'center_quad'
  | 'quad_dual'
  | 'side_exit'
  | 'dual_large'
  | 'quad_oval';

export type Drivetrain = 'AWD' | 'RWD' | 'FWD';

export interface SketchfabModelMeta {
  uid: string;
  author: string;
  authorUrl: string;
  likes: number;
  faces: number;
  license: string;
  viewerUrl: string;
  embedUrl: string;
  thumbnail: string;
}

export interface VehicleDNA {
  style: BodyStyle;
  grille: GrilleStyle;
  headlight: HeadlightStyle;
  taillight: TaillightStyle;
  exhaust: ExhaustStyle;
  wheelStyle: 'spoke5' | 'mesh10' | 'aero' | 'deepdish' | 'turbine' | 'rugged';
  hasHoodScoop: boolean;
  hasWidebody: boolean;
  hasRearLouvers: boolean;
  hasRoofRails: boolean;
  hasSpareWheel: boolean;
  hasSplitWindshieldTrim: boolean;
  defaultSpoiler: 'none' | 'lip' | 'gt' | 'active_wing' | 'swan_neck';
  length: number;
  width: number;
  bodyHeight: number;
  cabinHeight: number;
  cabinLength: number;
  cabinOffsetZ: number; // +Z is front, -Z is rear
  hoodSlope: number;
  groundClearance: number;
  wheelRadius: number;
  wheelWidth: number;
  wheelBase: number;
  trackWidth: number;
  noseTaper: number; // 0.65 - 0.98
  accentColor: string;
  interiorColor: string;
  caliperColor: string;
  rimColor: string;
}

export interface VehiclePhysicsSpec {
  massKg: number;
  powerHp: number;
  maxSpeedKmh: number;
  accelRate: number;      // m/s^2 base thrust
  brakeForce: number;     // m/s^2 braking
  gripLateral: number;    // lateral traction coefficient
  driftSlip: number;      // 0.25 (grippy) to 0.75 (slidey)
  steerResponse: number;  // turning crispness
  suspensionStiffness: number;
  drivetrain: Drivetrain;
  gearCount: number;
  engineBaseFreq: number; // Hz for Web Audio synth
  cylinders: number;
}

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  inspiration: string;
  price: number;
  unlockTier: number; // 0 Beginner .. 4 Elite
  defaultColor: string;
  colorPalette: string[];
  description: string;
  featuredInMenu?: boolean;
  /** Bundled real 3D .glb asset path inside /public/models/ */
  modelUrl: string;
  sketchfab: SketchfabModelMeta;
  dna: VehicleDNA;
  physics: VehiclePhysicsSpec;
}

export interface VehicleCustomization {
  paintColor: string;
  wheelIndex: number; // 0..5
  spoilerIndex: number; // 0 none, 1 lip, 2 gt, 3 swan_neck
  bodyKitLevel: number; // 0 stock, 1 street, 2 widebody
  engineLevel: number; // 0..3
  brakeLevel: number; // 0..3
  suspensionLevel: number; // 0..3
  tiresLevel: number; // 0..3
}

export const WHEEL_OPTIONS = [
  { id: 'spoke5', name: 'Forged 5-Spoke', price: 0 },
  { id: 'mesh10', name: 'Track Y-Mesh', price: 3200 },
  { id: 'aero', name: 'Carbon Aero', price: 5400 },
  { id: 'deepdish', name: 'Deep-Dish Alloy', price: 4100 },
  { id: 'turbine', name: 'Velocity Turbine', price: 4800 },
  { id: 'rugged', name: 'All-Terrain Beadlock', price: 3600 },
] as const;

export const SPOILER_OPTIONS = [
  { id: 'none', name: 'Clean Deck', price: 0 },
  { id: 'lip', name: 'Carbon Lip', price: 1800 },
  { id: 'gt', name: 'GT Track Wing', price: 4500 },
  { id: 'swan_neck', name: 'Swan-Neck Aero', price: 8200 },
] as const;

export const PAINT_SWATCHES = [
  '#c8102e', '#f97316', '#facc15', '#22c55e', '#06b6d4',
  '#1d4ed8', '#7c3aed', '#ec4899', '#f8fafc', '#94a3b8',
  '#334155', '#111827', '#0f766e', '#7f1d1d', '#1e3a8a',
];

/**
 * Complete roster powered 100% by real, artist-authored, CC-licensed 3D .glb
 * car models bundled locally in /public/models/ (Draco & WebP PBR).
 */
export const VEHICLES: VehicleSpec[] = [
  {
    id: 'ferrari-458',
    name: 'Ferrari 458 Italia',
    category: 'Supercar & GT',
    inspiration: '2010 Ferrari 458 Italia',
    price: 0, // Featured starter supercar
    unlockTier: 0,
    defaultColor: '#c8102e',
    colorPalette: ['#c8102e', '#facc15', '#111827', '#f8fafc', '#1d4ed8'],
    description: 'Naturally aspirated 4.5L V8 mid-engine Italian icon with sculpted Pininfarina aero and crisp steering.',
    featuredInMenu: true,
    modelUrl: '/models/ferrari-458.glb',
    sketchfab: {
      uid: 'threejs-ferrari-458',
      author: 'vicent091036',
      authorUrl: 'https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf',
      likes: 1200,
      faces: 118000,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://threejs.org/examples/webgl_materials_car.html',
      embedUrl: '',
      thumbnail: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/screenshots/webgl_materials_car.jpg',
    },
    dna: {
      style: 'italian_mid',
      grille: 'splitter_wide',
      headlight: 'vertical_blade',
      taillight: 'twin_round',
      exhaust: 'center_triple',
      wheelStyle: 'spoke5',
      hasHoodScoop: false,
      hasWidebody: false,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'none',
      length: 4.53,
      width: 1.94,
      bodyHeight: 0.56,
      cabinHeight: 0.48,
      cabinLength: 1.90,
      cabinOffsetZ: 0.08,
      hoodSlope: 0.22,
      groundClearance: 0.12,
      wheelRadius: 0.34,
      wheelWidth: 0.27,
      wheelBase: 2.65,
      trackWidth: 1.67,
      noseTaper: 0.78,
      accentColor: '#111827',
      interiorColor: '#1f2937',
      caliperColor: '#facc15',
      rimColor: '#cbd5e1',
    },
    physics: {
      massKg: 1485, powerHp: 562, maxSpeedKmh: 325, accelRate: 14.2,
      brakeForce: 22.0, gripLateral: 10.6, driftSlip: 0.44, steerResponse: 3.15,
      suspensionStiffness: 0.94, drivetrain: 'RWD', gearCount: 7, engineBaseFreq: 96, cylinders: 8,
    },
  },
  {
    id: 'nissan-skyline-r34',
    name: 'Nissan Skyline GT-R R34',
    category: 'JDM & Drift',
    inspiration: '1999 Nissan Skyline GT-R V-Spec (BNR34)',
    price: 0, // Starter JDM legend
    unlockTier: 0,
    defaultColor: '#1d4ed8',
    colorPalette: ['#1d4ed8', '#f8fafc', '#111827', '#c8102e', '#94a3b8'],
    description: 'Legendary twin-turbo RB26DETT street icon featuring ATTESA E-TS AWD launch and Bayside Blue finish.',
    featuredInMenu: true,
    modelUrl: '/models/nissan-skyline-r34.glb',
    sketchfab: {
      uid: 'ff8fb2251dfa4bb9979e7022c5a6666c',
      author: 'Lexyc16',
      authorUrl: 'https://sketchfab.com/Lexyc16',
      likes: 858,
      faces: 62484,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c',
      embedUrl: 'https://sketchfab.com/models/ff8fb2251dfa4bb9979e7022c5a6666c/embed',
      thumbnail: 'https://media.sketchfab.com/models/ff8fb2251dfa4bb9979e7022c5a6666c/thumbnails/5d94951eea044d9b92596e176378a968/e658a0287f0a47f383058b7ce79678ad.jpeg',
    },
    dna: {
      style: 'sport_coupe',
      grille: 'hex_mesh',
      headlight: 'narrow_strip',
      taillight: 'quad_round',
      exhaust: 'dual_large',
      wheelStyle: 'spoke5',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'gt',
      length: 4.60,
      width: 1.79,
      bodyHeight: 0.62,
      cabinHeight: 0.50,
      cabinLength: 2.08,
      cabinOffsetZ: -0.18,
      hoodSlope: 0.08,
      groundClearance: 0.14,
      wheelRadius: 0.33,
      wheelWidth: 0.25,
      wheelBase: 2.67,
      trackWidth: 1.56,
      noseTaper: 0.88,
      accentColor: '#111827',
      interiorColor: '#1f2937',
      caliperColor: '#eab308',
      rimColor: '#94a3b8',
    },
    physics: {
      massKg: 1560, powerHp: 320, maxSpeedKmh: 265, accelRate: 12.2,
      brakeForce: 19.6, gripLateral: 9.8, driftSlip: 0.42, steerResponse: 2.95,
      suspensionStiffness: 0.88, drivetrain: 'AWD', gearCount: 6, engineBaseFreq: 78, cylinders: 6,
    },
  },
  {
    id: 'nissan-silvia-s15',
    name: 'Nissan Silvia S15 Drift',
    category: 'JDM & Drift',
    inspiration: '2000 Nissan Silvia Spec-R (S15) Drift',
    price: 64000,
    unlockTier: 0,
    defaultColor: '#f8fafc',
    colorPalette: ['#f8fafc', '#f97316', '#c8102e', '#1d4ed8', '#111827'],
    description: 'Widebody SR20DET drift build with custom aero, deep-dish rims, and razor-sharp rear-wheel balance.',
    featuredInMenu: true,
    modelUrl: '/models/nissan-silvia-s15.glb',
    sketchfab: {
      uid: '18348c1698f74d9db1497a791bd21a2f',
      author: 'autoNgraphic',
      authorUrl: 'https://sketchfab.com/autoNgraphic',
      likes: 829,
      faces: 539751,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/nissan-s15-drift-free-18348c1698f74d9db1497a791bd21a2f',
      embedUrl: 'https://sketchfab.com/models/18348c1698f74d9db1497a791bd21a2f/embed',
      thumbnail: 'https://media.sketchfab.com/models/18348c1698f74d9db1497a791bd21a2f/thumbnails/6ed01973aefb47d6abb2112585b5ff48/a4790e9aa9834230b670b2b31e449371.jpeg',
    },
    dna: {
      style: 'sport_coupe',
      grille: 'splitter_wide',
      headlight: 'narrow_strip',
      taillight: 'arc_strip',
      exhaust: 'dual_large',
      wheelStyle: 'deepdish',
      hasHoodScoop: true,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'gt',
      length: 4.45,
      width: 1.88,
      bodyHeight: 0.56,
      cabinHeight: 0.46,
      cabinLength: 1.92,
      cabinOffsetZ: -0.22,
      hoodSlope: 0.14,
      groundClearance: 0.12,
      wheelRadius: 0.33,
      wheelWidth: 0.27,
      wheelBase: 2.53,
      trackWidth: 1.62,
      noseTaper: 0.84,
      accentColor: '#111827',
      interiorColor: '#1e1b24',
      caliperColor: '#ef4444',
      rimColor: '#facc15',
    },
    physics: {
      massKg: 1240, powerHp: 410, maxSpeedKmh: 272, accelRate: 12.8,
      brakeForce: 19.2, gripLateral: 9.0, driftSlip: 0.68, steerResponse: 3.12,
      suspensionStiffness: 0.90, drivetrain: 'RWD', gearCount: 6, engineBaseFreq: 86, cylinders: 4,
    },
  },
  {
    id: 'porsche-911-turbo-930',
    name: 'Porsche 911 Turbo (930)',
    category: 'Classic Legend',
    inspiration: '1975 Porsche 911 (930) Turbo',
    price: 118000,
    unlockTier: 1,
    defaultColor: '#1f2937',
    colorPalette: ['#1f2937', '#c8102e', '#f8fafc', '#1e3a8a', '#facc15'],
    description: 'Air-cooled flat-six icon defined by its wide rear haunches, Fuchs wheels, and unmistakable whale-tail wing.',
    featuredInMenu: true,
    modelUrl: '/models/porsche-911-turbo-930.glb',
    sketchfab: {
      uid: '8568d9d14a994b9cae59499f0dbed21e',
      author: 'Lionsharp Studios',
      authorUrl: 'https://sketchfab.com/lionsharp',
      likes: 7416,
      faces: 241265,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e',
      embedUrl: 'https://sketchfab.com/models/8568d9d14a994b9cae59499f0dbed21e/embed',
      thumbnail: 'https://media.sketchfab.com/models/8568d9d14a994b9cae59499f0dbed21e/thumbnails/091bbd9865ee4fd29ed5c29fe710c463/5020e56e6d404d0cbe24d45f7d755dde.jpeg',
    },
    dna: {
      style: 'rear_engine_gt',
      grille: 'splitter_wide',
      headlight: 'round_halo',
      taillight: 'full_bar',
      exhaust: 'dual_large',
      wheelStyle: 'spoke5',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'lip',
      length: 4.29,
      width: 1.78,
      bodyHeight: 0.56,
      cabinHeight: 0.48,
      cabinLength: 1.98,
      cabinOffsetZ: -0.18,
      hoodSlope: 0.18,
      groundClearance: 0.14,
      wheelRadius: 0.32,
      wheelWidth: 0.25,
      wheelBase: 2.27,
      trackWidth: 1.54,
      noseTaper: 0.80,
      accentColor: '#111827',
      interiorColor: '#3f2e21',
      caliperColor: '#111827',
      rimColor: '#cbd5e1',
    },
    physics: {
      massKg: 1140, powerHp: 260, maxSpeedKmh: 250, accelRate: 11.4,
      brakeForce: 18.8, gripLateral: 9.2, driftSlip: 0.56, steerResponse: 2.98,
      suspensionStiffness: 0.82, drivetrain: 'RWD', gearCount: 4, engineBaseFreq: 72, cylinders: 6,
    },
  },
  {
    id: 'porsche-911-carrera-4s',
    name: 'Porsche 911 Carrera 4S',
    category: 'Supercar & GT',
    inspiration: '2020 Porsche 911 Carrera 4S (992)',
    price: 142000,
    unlockTier: 1,
    defaultColor: '#94a3b8',
    colorPalette: ['#94a3b8', '#c8102e', '#111827', '#06b6d4', '#f8fafc'],
    description: 'Precision German AWD grand tourer boasting razor-sharp 992 proportions and relentless corner exit traction.',
    featuredInMenu: true,
    modelUrl: '/models/porsche-911-carrera-4s.glb',
    sketchfab: {
      uid: 'd01b254483794de3819786d93e0e1ebf',
      author: 'Karol Miklas / Lionsharp Studios',
      authorUrl: 'https://sketchfab.com/lionsharp',
      likes: 3680,
      faces: 652780,
      license: 'CC-BY-SA 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf',
      embedUrl: 'https://sketchfab.com/models/d01b254483794de3819786d93e0e1ebf/embed',
      thumbnail: 'https://media.sketchfab.com/models/d01b254483794de3819786d93e0e1ebf/thumbnails/f28bf7eb32e646019bbaf886ff705679/f0e429a46d164f78a9f4cf85ce88548b.jpeg',
    },
    dna: {
      style: 'rear_engine_gt',
      grille: 'splitter_wide',
      headlight: 'quad_led',
      taillight: 'full_bar',
      exhaust: 'quad_oval',
      wheelStyle: 'mesh10',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'active_wing',
      length: 4.52,
      width: 1.85,
      bodyHeight: 0.56,
      cabinHeight: 0.48,
      cabinLength: 2.02,
      cabinOffsetZ: -0.14,
      hoodSlope: 0.20,
      groundClearance: 0.13,
      wheelRadius: 0.34,
      wheelWidth: 0.27,
      wheelBase: 2.45,
      trackWidth: 1.62,
      noseTaper: 0.80,
      accentColor: '#111827',
      interiorColor: '#1f2937',
      caliperColor: '#ef4444',
      rimColor: '#94a3b8',
    },
    physics: {
      massKg: 1565, powerHp: 443, maxSpeedKmh: 306, accelRate: 13.5,
      brakeForce: 21.8, gripLateral: 10.4, driftSlip: 0.36, steerResponse: 3.12,
      suspensionStiffness: 0.92, drivetrain: 'AWD', gearCount: 8, engineBaseFreq: 84, cylinders: 6,
    },
  },
  {
    id: 'lamborghini-centenario',
    name: 'Lamborghini Centenario',
    category: 'Hypercar',
    inspiration: '2016 Lamborghini Centenario LP 770-4',
    price: 320000,
    unlockTier: 2,
    defaultColor: '#334155',
    colorPalette: ['#334155', '#111827', '#facc15', '#f97316', '#c8102e'],
    description: 'Carbon-monocoque V12 collector hypercar built for extreme downforce and screaming 8,600 RPM power delivery.',
    featuredInMenu: true,
    modelUrl: '/models/lamborghini-centenario.glb',
    sketchfab: {
      uid: 'd679af35b5694301a185c7454a700c73',
      author: 'SDC PERFORMANCE™️',
      authorUrl: 'https://sketchfab.com/Lambo_SC04',
      likes: 1395,
      faces: 325735,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/lamborghini-centenario-lp-770-interior-sdc-d679af35b5694301a185c7454a700c73',
      embedUrl: 'https://sketchfab.com/models/d679af35b5694301a185c7454a700c73/embed',
      thumbnail: 'https://media.sketchfab.com/models/d679af35b5694301a185c7454a700c73/thumbnails/055eba0397db44aa9d92ed20c7d83d7b/15844f9b53dd47ebbc08fd3063718edb.jpeg',
    },
    dna: {
      style: 'hyper_wedge',
      grille: 'splitter_wide',
      headlight: 'y_matrix',
      taillight: 'y_tri',
      exhaust: 'center_triple',
      wheelStyle: 'aero',
      hasHoodScoop: true,
      hasWidebody: true,
      hasRearLouvers: true,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'swan_neck',
      length: 4.92,
      width: 2.04,
      bodyHeight: 0.52,
      cabinHeight: 0.42,
      cabinLength: 1.98,
      cabinOffsetZ: 0.14,
      hoodSlope: 0.24,
      groundClearance: 0.11,
      wheelRadius: 0.35,
      wheelWidth: 0.30,
      wheelBase: 2.70,
      trackWidth: 1.76,
      noseTaper: 0.72,
      accentColor: '#facc15',
      interiorColor: '#111827',
      caliperColor: '#facc15',
      rimColor: '#18181b',
    },
    physics: {
      massKg: 1520, powerHp: 759, maxSpeedKmh: 350, accelRate: 15.8,
      brakeForce: 23.6, gripLateral: 11.2, driftSlip: 0.34, steerResponse: 3.24,
      suspensionStiffness: 0.96, drivetrain: 'AWD', gearCount: 7, engineBaseFreq: 108, cylinders: 12,
    },
  },
  {
    id: 'lamborghini-terzo',
    name: 'Lamborghini Terzo Millennio',
    category: 'Hypercar',
    inspiration: 'Lamborghini Terzo Millennio Concept',
    price: 480000,
    unlockTier: 3,
    defaultColor: '#f97316',
    colorPalette: ['#f97316', '#06b6d4', '#facc15', '#ec4899', '#c8102e'],
    description: 'Futuristic quad-motor electric hypercar sculpted around glowing light blades and active carbon aerodynamics.',
    featuredInMenu: true,
    modelUrl: '/models/lamborghini-terzo.glb',
    sketchfab: {
      uid: '7ad3dffa9d344c3c978eafcc220cb709',
      author: 'SDC PERFORMANCE™️',
      authorUrl: 'https://sketchfab.com/Lambo_SC04',
      likes: 1761,
      faces: 108340,
      license: 'CC-BY-NC 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/free-lamborghini-terzo-millennio-7ad3dffa9d344c3c978eafcc220cb709',
      embedUrl: 'https://sketchfab.com/models/7ad3dffa9d344c3c978eafcc220cb709/embed',
      thumbnail: 'https://media.sketchfab.com/models/7ad3dffa9d344c3c978eafcc220cb709/thumbnails/7aad0915b69e4c7bbe23cc7544c93db7/dfb491a66e3846388cf5d177c83405d3.jpeg',
    },
    dna: {
      style: 'dihedral_aero',
      grille: 'splitter_wide',
      headlight: 'y_matrix',
      taillight: 'y_tri',
      exhaust: 'center_quad',
      wheelStyle: 'aero',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'active_wing',
      length: 4.86,
      width: 2.08,
      bodyHeight: 0.48,
      cabinHeight: 0.40,
      cabinLength: 1.94,
      cabinOffsetZ: 0.16,
      hoodSlope: 0.25,
      groundClearance: 0.10,
      wheelRadius: 0.36,
      wheelWidth: 0.31,
      wheelBase: 2.74,
      trackWidth: 1.78,
      noseTaper: 0.68,
      accentColor: '#f97316',
      interiorColor: '#0f172a',
      caliperColor: '#f97316',
      rimColor: '#f97316',
    },
    physics: {
      massKg: 1400, powerHp: 840, maxSpeedKmh: 365, accelRate: 16.8,
      brakeForce: 24.4, gripLateral: 11.6, driftSlip: 0.31, steerResponse: 3.30,
      suspensionStiffness: 0.98, drivetrain: 'AWD', gearCount: 1, engineBaseFreq: 130, cylinders: 12,
    },
  },
  {
    id: 'aston-martin-db11',
    name: 'Aston Martin DB11',
    category: 'Supercar & GT',
    inspiration: '2018 Aston Martin DB11 V12',
    price: 175000,
    unlockTier: 1,
    defaultColor: '#64748b',
    colorPalette: ['#64748b', '#065f46', '#1e293b', '#991b1b', '#f8fafc'],
    description: 'Hand-sculpted British grand tourer pairing a twin-turbo V12 with effortless high-speed poise and aero-blade styling.',
    featuredInMenu: true,
    modelUrl: '/models/aston-martin-db11.glb',
    sketchfab: {
      uid: '0ce56f01b1ff40b3a4e36bc56873dbc7',
      author: 'Black Snow',
      authorUrl: 'https://sketchfab.com/BlackSnow02',
      likes: 620,
      faces: 112610,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/0ce56f01b1ff40b3a4e36bc56873dbc7',
      embedUrl: 'https://sketchfab.com/models/0ce56f01b1ff40b3a4e36bc56873dbc7/embed',
      thumbnail: '',
    },
    dna: {
      style: 'long_hood_gt',
      grille: 'slat_chrome',
      headlight: 'narrow_strip',
      taillight: 'arc_strip',
      exhaust: 'dual_large',
      wheelStyle: 'mesh10',
      hasHoodScoop: false,
      hasWidebody: false,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'none',
      length: 4.75,
      width: 1.95,
      bodyHeight: 0.56,
      cabinHeight: 0.45,
      cabinLength: 2.02,
      cabinOffsetZ: -0.26,
      hoodSlope: 0.16,
      groundClearance: 0.13,
      wheelRadius: 0.34,
      wheelWidth: 0.27,
      wheelBase: 2.80,
      trackWidth: 1.66,
      noseTaper: 0.80,
      accentColor: '#1e293b',
      interiorColor: '#3f2e21',
      caliperColor: '#eab308',
      rimColor: '#cbd5e1',
    },
    physics: {
      massKg: 1770, powerHp: 600, maxSpeedKmh: 322, accelRate: 14.2,
      brakeForce: 21.4, gripLateral: 10.2, driftSlip: 0.46, steerResponse: 3.04,
      suspensionStiffness: 0.86, drivetrain: 'RWD', gearCount: 8, engineBaseFreq: 96, cylinders: 12,
    },
  },
  {
    id: 'bmw-i8',
    name: 'BMW i8',
    category: 'Supercar & GT',
    inspiration: '2015 BMW i8 Hybrid Coupe',
    price: 132000,
    unlockTier: 1,
    defaultColor: '#e2e8f0',
    colorPalette: ['#e2e8f0', '#0284c7', '#111827', '#f97316', '#94a3b8'],
    description: 'Carbon-core plug-in hybrid sports coupe blending electric instant torque with sweeping aerodynamic channels.',
    featuredInMenu: true,
    modelUrl: '/models/bmw-i8.glb',
    sketchfab: {
      uid: 'b7108d20560c43e2b0a2d1473b311cfb',
      author: 'vecarz',
      authorUrl: 'https://sketchfab.com/heynic',
      likes: 1180,
      faces: 94582,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/b7108d20560c43e2b0a2d1473b311cfb',
      embedUrl: 'https://sketchfab.com/models/b7108d20560c43e2b0a2d1473b311cfb/embed',
      thumbnail: '',
    },
    dna: {
      style: 'dihedral_aero',
      grille: 'twin_kidney',
      headlight: 'hex_laser',
      taillight: 'l_hook',
      exhaust: 'dual_large',
      wheelStyle: 'turbine',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'none',
      length: 4.69,
      width: 1.94,
      bodyHeight: 0.54,
      cabinHeight: 0.44,
      cabinLength: 2.04,
      cabinOffsetZ: 0.04,
      hoodSlope: 0.22,
      groundClearance: 0.12,
      wheelRadius: 0.34,
      wheelWidth: 0.24,
      wheelBase: 2.80,
      trackWidth: 1.66,
      noseTaper: 0.78,
      accentColor: '#0284c7',
      interiorColor: '#0f172a',
      caliperColor: '#0284c7',
      rimColor: '#94a3b8',
    },
    physics: {
      massKg: 1535, powerHp: 369, maxSpeedKmh: 250, accelRate: 13.0,
      brakeForce: 20.4, gripLateral: 10.1, driftSlip: 0.38, steerResponse: 3.10,
      suspensionStiffness: 0.90, drivetrain: 'AWD', gearCount: 6, engineBaseFreq: 92, cylinders: 4,
    },
  },
  {
    id: 'bugatti-chiron',
    name: 'Bugatti Chiron Profilée',
    category: 'Hypercar',
    inspiration: '2023 Bugatti Chiron Profilée W16',
    price: 680000,
    unlockTier: 3,
    defaultColor: '#38bdf8',
    colorPalette: ['#38bdf8', '#1e3a8a', '#111827', '#c8102e', '#f8fafc'],
    description: 'Quad-turbo 8.0L W16 masterpiece featuring 1,500 PS, swept C-line air intakes, and blistering 380 km/h top end.',
    featuredInMenu: true,
    modelUrl: '/models/bugatti-chiron.glb',
    sketchfab: {
      uid: '6da5092ee455446cb050e4c6b4a3ac05',
      author: 'DisneyCars',
      authorUrl: 'https://sketchfab.com/supercarmodels',
      likes: 1540,
      faces: 99747,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/6da5092ee455446cb050e4c6b4a3ac05',
      embedUrl: 'https://sketchfab.com/models/6da5092ee455446cb050e4c6b4a3ac05/embed',
      thumbnail: '',
    },
    dna: {
      style: 'horseshoe_hyper',
      grille: 'horseshoe',
      headlight: 'quad_led',
      taillight: 'full_bar',
      exhaust: 'center_quad',
      wheelStyle: 'aero',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'lip',
      length: 4.54,
      width: 2.04,
      bodyHeight: 0.54,
      cabinHeight: 0.44,
      cabinLength: 1.94,
      cabinOffsetZ: 0.06,
      hoodSlope: 0.22,
      groundClearance: 0.11,
      wheelRadius: 0.35,
      wheelWidth: 0.31,
      wheelBase: 2.71,
      trackWidth: 1.74,
      noseTaper: 0.78,
      accentColor: '#1e3a8a',
      interiorColor: '#1f2937',
      caliperColor: '#38bdf8',
      rimColor: '#e2e8f0',
    },
    physics: {
      massKg: 1995, powerHp: 1479, maxSpeedKmh: 380, accelRate: 17.6,
      brakeForce: 25.0, gripLateral: 11.4, driftSlip: 0.30, steerResponse: 3.16,
      suspensionStiffness: 0.96, drivetrain: 'AWD', gearCount: 7, engineBaseFreq: 114, cylinders: 16,
    },
  },
  {
    id: 'ford-mustang',
    name: 'Ford Mustang Shelby GT500',
    category: 'Classic Legend',
    inspiration: '2020 Ford Mustang Shelby GT500',
    price: 88000,
    unlockTier: 0,
    defaultColor: '#1d4ed8',
    colorPalette: ['#1d4ed8', '#c8102e', '#f8fafc', '#111827', '#facc15'],
    description: 'Supercharged 5.2L V8 Predator muscle icon with brutal straight-line punch and crowd-commanding exhaust thunder.',
    featuredInMenu: true,
    modelUrl: '/models/ford-mustang.glb',
    sketchfab: {
      uid: '0eaa7a16796540f29461ddae05ecdeb3',
      author: 'Jiaxing',
      authorUrl: 'https://sketchfab.com/saitoyang',
      likes: 1890,
      faces: 174017,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/0eaa7a16796540f29461ddae05ecdeb3',
      embedUrl: 'https://sketchfab.com/models/0eaa7a16796540f29461ddae05ecdeb3/embed',
      thumbnail: '',
    },
    dna: {
      style: 'wide_muscle',
      grille: 'split_muscle',
      headlight: 'triple_bar',
      taillight: 'triple_slash',
      exhaust: 'quad_oval',
      wheelStyle: 'spoke5',
      hasHoodScoop: true,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'gt',
      length: 4.81,
      width: 1.95,
      bodyHeight: 0.62,
      cabinHeight: 0.48,
      cabinLength: 1.98,
      cabinOffsetZ: -0.28,
      hoodSlope: 0.12,
      groundClearance: 0.13,
      wheelRadius: 0.35,
      wheelWidth: 0.29,
      wheelBase: 2.72,
      trackWidth: 1.66,
      noseTaper: 0.86,
      accentColor: '#111827',
      interiorColor: '#111827',
      caliperColor: '#ef4444',
      rimColor: '#1f2937',
    },
    physics: {
      massKg: 1915, powerHp: 760, maxSpeedKmh: 290, accelRate: 14.8,
      brakeForce: 21.6, gripLateral: 9.8, driftSlip: 0.62, steerResponse: 2.94,
      suspensionStiffness: 0.88, drivetrain: 'RWD', gearCount: 7, engineBaseFreq: 66, cylinders: 8,
    },
  },
  {
    id: 'honda-nsx',
    name: 'Honda NSX (1990)',
    category: 'Classic Legend',
    inspiration: '1990 Honda NSX (NA1)',
    price: 96000,
    unlockTier: 1,
    defaultColor: '#c8102e',
    colorPalette: ['#c8102e', '#f8fafc', '#111827', '#facc15', '#1d4ed8'],
    description: 'F1-honed mid-engine Japanese exotic with aluminum monocoque balance, pop-up silhouette, and high-revving V6.',
    featuredInMenu: true,
    modelUrl: '/models/honda-nsx.glb',
    sketchfab: {
      uid: '1cc15628a00a4739a6b6c01128927c8d',
      author: 'Lexyc16',
      authorUrl: 'https://sketchfab.com/Lexyc16',
      likes: 1120,
      faces: 40495,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/1cc15628a00a4739a6b6c01128927c8d',
      embedUrl: 'https://sketchfab.com/models/1cc15628a00a4739a6b6c01128927c8d/embed',
      thumbnail: '',
    },
    dna: {
      style: 'italian_mid',
      grille: 'splitter_wide',
      headlight: 'narrow_strip',
      taillight: 'full_bar',
      exhaust: 'dual_large',
      wheelStyle: 'spoke5',
      hasHoodScoop: false,
      hasWidebody: false,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'lip',
      length: 4.43,
      width: 1.81,
      bodyHeight: 0.48,
      cabinHeight: 0.42,
      cabinLength: 1.88,
      cabinOffsetZ: 0.10,
      hoodSlope: 0.22,
      groundClearance: 0.13,
      wheelRadius: 0.31,
      wheelWidth: 0.24,
      wheelBase: 2.53,
      trackWidth: 1.54,
      noseTaper: 0.78,
      accentColor: '#111827',
      interiorColor: '#1f2937',
      caliperColor: '#111827',
      rimColor: '#cbd5e1',
    },
    physics: {
      massKg: 1365, powerHp: 270, maxSpeedKmh: 270, accelRate: 12.1,
      brakeForce: 19.4, gripLateral: 9.9, driftSlip: 0.46, steerResponse: 3.16,
      suspensionStiffness: 0.88, drivetrain: 'RWD', gearCount: 5, engineBaseFreq: 90, cylinders: 6,
    },
  },
  {
    id: 'lamborghini-revuelto',
    name: 'Lamborghini Revuelto',
    category: 'Hypercar',
    inspiration: '2024 Lamborghini Revuelto V12 HPEV',
    price: 520000,
    unlockTier: 3,
    defaultColor: '#f97316',
    colorPalette: ['#f97316', '#facc15', '#111827', '#06b6d4', '#f8fafc'],
    description: 'Sant’Agata’s flagship plug-in V12 hybrid uniting 1,001 hp with Y-shaped LED blades and ferocious AWD corner exit.',
    featuredInMenu: true,
    modelUrl: '/models/lamborghini-revuelto.glb',
    sketchfab: {
      uid: 'cf52245eb68f48daa909c7ad2a8deaa3',
      author: 'ALIEEEN',
      authorUrl: 'https://sketchfab.com/ALIEEEN',
      likes: 940,
      faces: 38326,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/none-cf52245eb68f48daa909c7ad2a8deaa3',
      embedUrl: 'https://sketchfab.com/models/cf52245eb68f48daa909c7ad2a8deaa3/embed',
      thumbnail: '',
    },
    dna: {
      style: 'hyper_wedge',
      grille: 'splitter_wide',
      headlight: 'y_matrix',
      taillight: 'y_tri',
      exhaust: 'center_high',
      wheelStyle: 'aero',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'active_wing',
      length: 4.95,
      width: 2.03,
      bodyHeight: 0.50,
      cabinHeight: 0.42,
      cabinLength: 1.98,
      cabinOffsetZ: 0.14,
      hoodSlope: 0.24,
      groundClearance: 0.11,
      wheelRadius: 0.35,
      wheelWidth: 0.30,
      wheelBase: 2.78,
      trackWidth: 1.76,
      noseTaper: 0.72,
      accentColor: '#111827',
      interiorColor: '#0f172a',
      caliperColor: '#f97316',
      rimColor: '#18181b',
    },
    physics: {
      massKg: 1772, powerHp: 1001, maxSpeedKmh: 350, accelRate: 16.9,
      brakeForce: 24.2, gripLateral: 11.4, driftSlip: 0.33, steerResponse: 3.26,
      suspensionStiffness: 0.96, drivetrain: 'AWD', gearCount: 8, engineBaseFreq: 112, cylinders: 12,
    },
  },
  {
    id: 'mclaren-570s',
    name: 'McLaren 570S Spider',
    category: 'Supercar & GT',
    inspiration: '2018 McLaren 570S Spider',
    price: 215000,
    unlockTier: 2,
    defaultColor: '#f97316',
    colorPalette: ['#f97316', '#f8fafc', '#06b6d4', '#111827', '#facc15'],
    description: 'Featherweight carbon-tub British convertible supercar delivering razor electro-hydraulic steering and twin-turbo V8 snap.',
    featuredInMenu: true,
    modelUrl: '/models/mclaren-570s.glb',
    sketchfab: {
      uid: 'a504090e516f44608e35160953b61fcd',
      author: 'Ddiaz Design',
      authorUrl: 'https://sketchfab.com/ddiaz-design',
      likes: 1240,
      faces: 37041,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/a504090e516f44608e35160953b61fcd',
      embedUrl: 'https://sketchfab.com/models/a504090e516f44608e35160953b61fcd/embed',
      thumbnail: '',
    },
    dna: {
      style: 'dihedral_aero',
      grille: 'splitter_wide',
      headlight: 'boomerang',
      taillight: 'arc_strip',
      exhaust: 'dual_large',
      wheelStyle: 'mesh10',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'lip',
      length: 4.53,
      width: 1.93,
      bodyHeight: 0.50,
      cabinHeight: 0.43,
      cabinLength: 1.88,
      cabinOffsetZ: 0.12,
      hoodSlope: 0.24,
      groundClearance: 0.12,
      wheelRadius: 0.34,
      wheelWidth: 0.28,
      wheelBase: 2.67,
      trackWidth: 1.66,
      noseTaper: 0.74,
      accentColor: '#111827',
      interiorColor: '#111827',
      caliperColor: '#f97316',
      rimColor: '#334155',
    },
    physics: {
      massKg: 1498, powerHp: 562, maxSpeedKmh: 328, accelRate: 14.9,
      brakeForce: 22.8, gripLateral: 10.8, driftSlip: 0.40, steerResponse: 3.24,
      suspensionStiffness: 0.94, drivetrain: 'RWD', gearCount: 7, engineBaseFreq: 98, cylinders: 8,
    },
  },
  {
    id: 'toyota-supra-mk4',
    name: 'Toyota Supra Mk4',
    category: 'JDM & Drift',
    inspiration: '1994 Toyota Supra RZ (A80)',
    price: 78000,
    unlockTier: 0,
    defaultColor: '#c8102e',
    colorPalette: ['#c8102e', '#f8fafc', '#111827', '#f97316', '#facc15'],
    description: 'Unbreakable 2JZ-GTE inline-six icon prized by street tuners for explosive boost build and sweeping rear-arch silhouette.',
    featuredInMenu: true,
    modelUrl: '/models/toyota-supra-mk4.glb',
    sketchfab: {
      uid: '8bebdee25b774067929bb33e648533ac',
      author: 'Black Snow',
      authorUrl: 'https://sketchfab.com/BlackSnow02',
      likes: 1650,
      faces: 123844,
      license: 'CC-BY 4.0',
      viewerUrl: 'https://sketchfab.com/3d-models/none-8bebdee25b774067929bb33e648533ac',
      embedUrl: 'https://sketchfab.com/models/8bebdee25b774067929bb33e648533ac/embed',
      thumbnail: '',
    },
    dna: {
      style: 'sport_coupe',
      grille: 'splitter_wide',
      headlight: 'narrow_strip',
      taillight: 'quad_round',
      exhaust: 'dual_large',
      wheelStyle: 'deepdish',
      hasHoodScoop: false,
      hasWidebody: true,
      hasRearLouvers: false,
      hasRoofRails: false,
      hasSpareWheel: false,
      hasSplitWindshieldTrim: false,
      defaultSpoiler: 'gt',
      length: 4.52,
      width: 1.81,
      bodyHeight: 0.56,
      cabinHeight: 0.46,
      cabinLength: 1.98,
      cabinOffsetZ: -0.24,
      hoodSlope: 0.14,
      groundClearance: 0.13,
      wheelRadius: 0.33,
      wheelWidth: 0.26,
      wheelBase: 2.55,
      trackWidth: 1.56,
      noseTaper: 0.82,
      accentColor: '#111827',
      interiorColor: '#1f2937',
      caliperColor: '#ef4444',
      rimColor: '#cbd5e1',
    },
    physics: {
      massKg: 1570, powerHp: 320, maxSpeedKmh: 280, accelRate: 12.6,
      brakeForce: 19.6, gripLateral: 9.4, driftSlip: 0.58, steerResponse: 3.00,
      suspensionStiffness: 0.88, drivetrain: 'RWD', gearCount: 6, engineBaseFreq: 76, cylinders: 6,
    },
  },
];

export const MENU_SHOWCASE_IDS = [
  'ferrari-458',
  'bugatti-chiron',
  'lamborghini-revuelto',
  'ford-mustang',
  'mclaren-570s',
  'toyota-supra-mk4',
  'nissan-skyline-r34',
  'aston-martin-db11',
  'porsche-911-carrera-4s',
  'lamborghini-centenario',
];

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

export function createDefaultCustomization(vehicle: VehicleSpec): VehicleCustomization {
  const spoilerIdx =
    vehicle.dna.defaultSpoiler === 'none'
      ? 0
      : vehicle.dna.defaultSpoiler === 'lip'
        ? 1
        : vehicle.dna.defaultSpoiler === 'gt'
          ? 2
          : 3;
  const wheelIdx = Math.max(
    0,
    WHEEL_OPTIONS.findIndex((w) => w.id === vehicle.dna.wheelStyle),
  );
  return {
    paintColor: vehicle.defaultColor,
    wheelIndex: wheelIdx,
    spoilerIndex: spoilerIdx,
    bodyKitLevel: vehicle.dna.hasWidebody ? 1 : 0,
    engineLevel: 0,
    brakeLevel: 0,
    suspensionLevel: 0,
    tiresLevel: 0,
  };
}

export function computeUpgradedPhysics(
  base: VehiclePhysicsSpec,
  cust: VehicleCustomization,
): VehiclePhysicsSpec {
  const eng = 1 + cust.engineLevel * 0.09;
  const brk = 1 + cust.brakeLevel * 0.12;
  const tir = 1 + cust.tiresLevel * 0.08;
  const sus = 1 + cust.suspensionLevel * 0.08;
  return {
    ...base,
    powerHp: Math.round(base.powerHp * eng),
    maxSpeedKmh: Math.round(base.maxSpeedKmh * (1 + cust.engineLevel * 0.045)),
    accelRate: base.accelRate * eng,
    brakeForce: base.brakeForce * brk,
    gripLateral: base.gripLateral * tir,
    steerResponse: base.steerResponse * sus,
    suspensionStiffness: base.suspensionStiffness * sus,
  };
}

export function getUpgradeCost(level: number, category: 'engine' | 'brakes' | 'suspension' | 'tires' | 'bodykit'): number {
  const base = category === 'engine' ? 9500 : category === 'bodykit' ? 7500 : category === 'tires' ? 5200 : 4800;
  return Math.round(base * (level + 1) * 1.35);
}

export function getSellValue(vehicle: VehicleSpec, cust?: VehicleCustomization): number {
  const baseValue = vehicle.price === 0 ? 0 : Math.round(vehicle.price * 0.72);
  if (!cust) return baseValue;
  const upgrades =
    (cust.engineLevel + cust.brakeLevel + cust.suspensionLevel + cust.tiresLevel + cust.bodyKitLevel) * 2800;
  return baseValue + upgrades;
}

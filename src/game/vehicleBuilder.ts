import * as THREE from 'three';
import { VehicleSpec, VehicleCustomization, WHEEL_OPTIONS } from './vehicles';

import type { VehicleDamageState } from './vehicleCollision';

export interface BuiltVehicle {
  group: THREE.Group;
  bodyTilt: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  doorLeftPivot: THREE.Object3D;
  doorRightPivot: THREE.Object3D;
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  paintMat: THREE.MeshPhysicalMaterial;
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  beaconMat?: THREE.MeshStandardMaterial;
  setNightLights: (on: boolean, braking: boolean) => void;
  setHazards?: (on: boolean) => void;
  applyDamage?: (damage: VehicleDamageState) => void;
}

interface CrossSection {
  z: number;
  botY: number;
  beltY: number;
  hoodY: number;       // center hood / trunk / bed-floor Y
  fenderPeakY: number; // outer fender ridge peak (higher than hood on Corvettes!)
  roofY: number;
  crown: number;
  lowerW: number;
  midW: number;
  shoulderW: number;
  beltW: number;
  roofW: number;
  bedDepth: number;    // >0 when inside El Camino pickup cargo bed!
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1e-6));
  return t * t * (3 - 2 * t);
}

function bump(x: number, center: number, width: number): number {
  const d = (x - center) / (width || 1e-6);
  if (Math.abs(d) >= 1) return 0;
  const c = 1 - d * d;
  return c * c;
}

/* -------------------------------------------------------------------------- */
/* Procedural High-Res PBR Textures (Zero external files / 404s)              */
/* -------------------------------------------------------------------------- */

interface VehicleTextureAtlas {
  honeycombMap: THREE.CanvasTexture;
  honeycombBump: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  rotorMap: THREE.CanvasTexture;
  tireBump: THREE.CanvasTexture;
  bedlinerBump: THREE.CanvasTexture;
  paintFlakeBump: THREE.CanvasTexture;
}

let cachedAtlas: VehicleTextureAtlas | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function getVehicleTextures(): VehicleTextureAtlas | null {
  if (cachedAtlas) return cachedAtlas;
  if (typeof document === 'undefined') return null;

  // 1. Honeycomb Grille Mesh (albedo + bump)
  const hcC = makeCanvas(256, 256);
  const hcB = makeCanvas(256, 256);
  if (!hcC || !hcB) return null;
  const [hcCanvas, hctx] = hcC;
  const [hcbCanvas, hbctx] = hcB;
  hctx.fillStyle = '#07090d';
  hctx.fillRect(0, 0, 256, 256);
  hbctx.fillStyle = '#000000';
  hbctx.fillRect(0, 0, 256, 256);

  const hexR = 12;
  const dx = hexR * 1.732;
  const dy = hexR * 1.5;
  const drawHex = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  for (let row = -1; row < 20; row++) {
    for (let col = -1; col < 16; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
      const cy = row * dy;
      drawHex(hctx, cx, cy, hexR * 0.88);
      hctx.strokeStyle = '#333b4a';
      hctx.lineWidth = 3.2;
      hctx.stroke();
      drawHex(hbctx, cx, cy, hexR * 0.88);
      hbctx.strokeStyle = '#e5e7eb';
      hbctx.lineWidth = 3.6;
      hbctx.stroke();
    }
  }
  const honeycombMap = new THREE.CanvasTexture(hcCanvas);
  honeycombMap.colorSpace = THREE.SRGBColorSpace;
  honeycombMap.wrapS = honeycombMap.wrapT = THREE.RepeatWrapping;
  honeycombMap.repeat.set(3.2, 1.2);
  honeycombMap.anisotropy = 4;

  const honeycombBump = new THREE.CanvasTexture(hcbCanvas);
  honeycombBump.wrapS = honeycombBump.wrapT = THREE.RepeatWrapping;
  honeycombBump.repeat.set(3.2, 1.2);

  // 2. 2x2 Twill Carbon Fiber Weave (albedo + bump)
  const cfC = makeCanvas(128, 128);
  const cfB = makeCanvas(128, 128);
  if (!cfC || !cfB) return null;
  const [cfCanvas, cctx] = cfC;
  const [cfbCanvas, cbctx] = cfB;
  const cell = 8;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 128; x += cell) {
      const phase = ((x / cell) + (y / cell)) % 4;
      const bright = phase < 2;
      const grad = cctx.createLinearGradient(x, y, x + (bright ? cell : 0), y + (bright ? 0 : cell));
      if (bright) {
        grad.addColorStop(0, '#14171d');
        grad.addColorStop(0.5, '#313742');
        grad.addColorStop(1, '#12151a');
      } else {
        grad.addColorStop(0, '#0c0e12');
        grad.addColorStop(0.5, '#222730');
        grad.addColorStop(1, '#0b0d11');
      }
      cctx.fillStyle = grad;
      cctx.fillRect(x, y, cell, cell);
      cbctx.fillStyle = bright ? '#b8b8b8' : '#585858';
      cbctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }
  const carbonMap = new THREE.CanvasTexture(cfCanvas);
  carbonMap.colorSpace = THREE.SRGBColorSpace;
  carbonMap.wrapS = carbonMap.wrapT = THREE.RepeatWrapping;
  carbonMap.repeat.set(6, 6);
  carbonMap.anisotropy = 4;

  const carbonBump = new THREE.CanvasTexture(cfbCanvas);
  carbonBump.wrapS = carbonBump.wrapT = THREE.RepeatWrapping;
  carbonBump.repeat.set(6, 6);

  // 3. Cross-Drilled Radial Brake Rotor Texture
  const rtC = makeCanvas(256, 256);
  if (!rtC) return null;
  const [rtCanvas, rctx] = rtC;
  const cx = 128;
  const cy = 128;
  const radG = rctx.createRadialGradient(cx, cy, 24, cx, cy, 126);
  radG.addColorStop(0, '#2a2e36');
  radG.addColorStop(0.42, '#3d434e');
  radG.addColorStop(0.45, '#9ea8b8');
  radG.addColorStop(0.76, '#b8c2d0');
  radG.addColorStop(0.95, '#8e98a8');
  radG.addColorStop(1, '#4b525e');
  rctx.fillStyle = radG;
  rctx.fillRect(0, 0, 256, 256);
  // Concentric brushed lathe rings
  for (let r = 60; r < 122; r += 3) {
    rctx.beginPath();
    rctx.arc(cx, cy, r, 0, Math.PI * 2);
    rctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(20,24,30,0.18)';
    rctx.lineWidth = 1;
    rctx.stroke();
  }
  // Cross-drilled vent holes + sweeping slots
  for (let i = 0; i < 12; i++) {
    const baseA = (i / 12) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const rr = 70 + k * 17;
      const a = baseA + k * 0.09;
      rctx.beginPath();
      rctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 3.2, 0, Math.PI * 2);
      rctx.fillStyle = '#0f131a';
      rctx.fill();
    }
    if (i % 2 === 0) {
      rctx.beginPath();
      rctx.moveTo(cx + Math.cos(baseA + 0.25) * 62, cy + Math.sin(baseA + 0.25) * 62);
      rctx.lineTo(cx + Math.cos(baseA + 0.42) * 116, cy + Math.sin(baseA + 0.42) * 116);
      rctx.strokeStyle = '#181c24';
      rctx.lineWidth = 2.4;
      rctx.stroke();
    }
  }
  const rotorMap = new THREE.CanvasTexture(rtCanvas);
  rotorMap.colorSpace = THREE.SRGBColorSpace;
  rotorMap.anisotropy = 4;

  // 4. Tire Tread Bump Map
  const trC = makeCanvas(256, 256);
  if (!trC) return null;
  const [trCanvas, tctx] = trC;
  tctx.fillStyle = '#d0d0d0';
  tctx.fillRect(0, 0, 256, 256);
  // Longitudinal circumferential rain grooves
  [48, 96, 160, 208].forEach((gy) => {
    tctx.fillStyle = '#1c1c1c';
    tctx.fillRect(0, gy - 5, 256, 10);
  });
  // Angled siping & shoulder blocks
  tctx.strokeStyle = '#262626';
  tctx.lineWidth = 5;
  for (let x = -32; x < 288; x += 24) {
    tctx.beginPath();
    tctx.moveTo(x, 0);
    tctx.lineTo(x + 28, 128);
    tctx.lineTo(x, 256);
    tctx.stroke();
  }
  const tireBump = new THREE.CanvasTexture(trCanvas);
  tireBump.wrapS = tireBump.wrapT = THREE.RepeatWrapping;
  tireBump.repeat.set(6, 1);

  // 5. Pickup Bed Ribbed Bedliner Bump
  const blC = makeCanvas(128, 128);
  if (!blC) return null;
  const [blCanvas, bctx] = blC;
  bctx.fillStyle = '#1e2024';
  bctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    bctx.fillStyle = '#787e8a';
    bctx.fillRect(x + 3, 0, 10, 128);
  }
  const bedlinerBump = new THREE.CanvasTexture(blCanvas);
  bedlinerBump.wrapS = bedlinerBump.wrapT = THREE.RepeatWrapping;
  bedlinerBump.repeat.set(4, 4);

  // 6. Subtle Metallic Clearcoat Flake Bump
  const flC = makeCanvas(128, 128);
  if (!flC) return null;
  const [flCanvas, fctx] = flC;
  const img = fctx.createImageData(128, 128);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 112 + Math.floor(rand() * 34);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  fctx.putImageData(img, 0, 0);
  const paintFlakeBump = new THREE.CanvasTexture(flCanvas);
  paintFlakeBump.wrapS = paintFlakeBump.wrapT = THREE.RepeatWrapping;
  paintFlakeBump.repeat.set(16, 16);

  cachedAtlas = {
    honeycombMap,
    honeycombBump,
    carbonMap,
    carbonBump,
    rotorMap,
    tireBump,
    bedlinerBump,
    paintFlakeBump,
  };
  return cachedAtlas;
}

/* -------------------------------------------------------------------------- */
/* Per-Vehicle 1:1 Silhouette Profiling (All 16 Sketchfab Cars)               */
/* -------------------------------------------------------------------------- */

interface CarProfileConfig {
  isWagon: boolean;
  isPickup: boolean;
  isCorvetteC2: boolean;
  isCorvetteC3: boolean;
  isSLS: boolean;
  isClassic: boolean;
  isFastback: boolean;
  isTwoToneTop: boolean;
  hasChromeBumpers: boolean;
  hasSplitBumper: boolean;
  hasSidePipes: boolean;
  hasWhitewall: boolean;
  hasRacingStripes: 'none' | 'black' | 'white' | 'stinger';
  frontOverhangSlope: number;
  noseTaper: number;
  tailTaper: number;
  rearHaunchFlare: number;
  frontFenderFlare: number;
  waistTuck: number;
  tumbleIn: number;
  fenderPeakLift: number; // height of outer fenders above center hood!
  hoodCenterDrop: number;
  cabRearSlopeStart: number;
  cabRearSlopeEnd: number;
  cabFrontSlopeStart: number;
  cabFrontSlopeEnd: number;
  cabRearT: number;
  cabFrontT: number;
}

function getCarProfile(spec: VehicleSpec): CarProfileConfig {
  const { dna, id } = spec;
  const halfL = dna.length * 0.5;
  const cabRearT = clamp01((dna.cabinOffsetZ - dna.cabinLength * 0.5 + halfL) / dna.length);
  const cabFrontT = clamp01((dna.cabinOffsetZ + dna.cabinLength * 0.5 + halfL) / dna.length);

  // Defaults
  const cfg: CarProfileConfig = {
    isWagon: false,
    isPickup: false,
    isCorvetteC2: false,
    isCorvetteC3: false,
    isSLS: false,
    isClassic: false,
    isFastback: false,
    isTwoToneTop: false,
    hasChromeBumpers: false,
    hasSplitBumper: false,
    hasSidePipes: false,
    hasWhitewall: false,
    hasRacingStripes: 'none',
    frontOverhangSlope: 0.16,
    noseTaper: 0.15,
    tailTaper: 0.12,
    rearHaunchFlare: 0.05,
    frontFenderFlare: 0.035,
    waistTuck: 0.025,
    tumbleIn: 0.78,
    fenderPeakLift: 0.0,
    hoodCenterDrop: 0.0,
    cabRearSlopeStart: cabRearT - 0.02,
    cabRearSlopeEnd: cabRearT + 0.12,
    cabFrontSlopeStart: cabFrontT - 0.12,
    cabFrontSlopeEnd: cabFrontT + 0.01,
    cabRearT,
    cabFrontT,
  };

  switch (id) {
    case 'shotgun-67-mustang':
      return {
        ...cfg,
        isClassic: true,
        isFastback: true,
        hasSidePipes: true,
        hasRacingStripes: 'black',
        noseTaper: 0.08,
        tailTaper: 0.08,
        rearHaunchFlare: 0.105,
        frontFenderFlare: 0.075,
        waistTuck: 0.038,
        tumbleIn: 0.76,
        fenderPeakLift: 0.025,
        frontOverhangSlope: 0.10,
        cabRearT: 0.08,
        cabFrontT: 0.59,
        cabRearSlopeStart: 0.07,
        cabRearSlopeEnd: 0.36,
        cabFrontSlopeStart: 0.49,
        cabFrontSlopeEnd: 0.60,
      };
    case 'chevrolet-impala-ss-64':
      return {
        ...cfg,
        isClassic: true,
        hasChromeBumpers: true,
        hasWhitewall: true,
        noseTaper: 0.05,
        tailTaper: 0.06,
        rearHaunchFlare: 0.025,
        frontFenderFlare: 0.02,
        waistTuck: 0.008,
        tumbleIn: 0.84,
        frontOverhangSlope: 0.04,
        cabRearT: 0.24,
        cabFrontT: 0.66,
        cabRearSlopeStart: 0.24,
        cabRearSlopeEnd: 0.32,
        cabFrontSlopeStart: 0.57,
        cabFrontSlopeEnd: 0.66,
      };
    case 'porsche-taycan-cross-turismo':
      return {
        ...cfg,
        isWagon: true,
        isTwoToneTop: true,
        noseTaper: 0.16,
        tailTaper: 0.14,
        rearHaunchFlare: 0.082,
        frontFenderFlare: 0.055,
        waistTuck: 0.036,
        tumbleIn: 0.78,
        fenderPeakLift: 0.030,
        hoodCenterDrop: 0.028,
        frontOverhangSlope: 0.17,
        cabRearT: 0.08,
        cabFrontT: 0.68,
        cabRearSlopeStart: 0.08,
        cabRearSlopeEnd: 0.21,
        cabFrontSlopeStart: 0.54,
        cabFrontSlopeEnd: 0.68,
      };
    case 'veilside-nissan-z-rz34':
      return {
        ...cfg,
        isFastback: true,
        isTwoToneTop: true,
        noseTaper: 0.14,
        tailTaper: 0.12,
        rearHaunchFlare: 0.095,
        frontFenderFlare: 0.070,
        waistTuck: 0.038,
        tumbleIn: 0.76,
        frontOverhangSlope: 0.15,
        cabRearT: 0.13,
        cabFrontT: 0.60,
        cabRearSlopeStart: 0.12,
        cabRearSlopeEnd: 0.36,
        cabFrontSlopeStart: 0.48,
        cabFrontSlopeEnd: 0.61,
      };
    case 'chevrolet-camaro-z28-79':
      return {
        ...cfg,
        isClassic: true,
        isFastback: true,
        hasRacingStripes: 'black',
        noseTaper: 0.14,
        tailTaper: 0.10,
        rearHaunchFlare: 0.065,
        frontFenderFlare: 0.045,
        waistTuck: 0.032,
        tumbleIn: 0.77,
        frontOverhangSlope: 0.19,
        cabRearT: 0.16,
        cabFrontT: 0.58,
        cabRearSlopeStart: 0.16,
        cabRearSlopeEnd: 0.33,
        cabFrontSlopeStart: 0.48,
        cabFrontSlopeEnd: 0.59,
      };
    case 'corvette-stingray-67':
      return {
        ...cfg,
        isClassic: true,
        isCorvetteC2: true,
        isFastback: true,
        hasChromeBumpers: true,
        hasSplitBumper: true,
        hasSidePipes: true,
        hasRacingStripes: 'stinger',
        noseTaper: 0.24,
        tailTaper: 0.20,
        rearHaunchFlare: 0.09,
        frontFenderFlare: 0.075,
        waistTuck: 0.055,
        tumbleIn: 0.74,
        fenderPeakLift: 0.052,
        hoodCenterDrop: 0.028,
        frontOverhangSlope: 0.16,
        cabRearT: 0.12,
        cabFrontT: 0.53,
        cabRearSlopeStart: 0.12,
        cabRearSlopeEnd: 0.33,
        cabFrontSlopeStart: 0.44,
        cabFrontSlopeEnd: 0.54,
      };
    case 'ford-falcon-xb-gt-69':
      return {
        ...cfg,
        isClassic: true,
        isFastback: true,
        hasRacingStripes: 'black',
        noseTaper: 0.09,
        tailTaper: 0.09,
        rearHaunchFlare: 0.09,
        frontFenderFlare: 0.065,
        waistTuck: 0.035,
        tumbleIn: 0.77,
        frontOverhangSlope: 0.11,
        cabRearT: 0.12,
        cabFrontT: 0.60,
        cabRearSlopeStart: 0.11,
        cabRearSlopeEnd: 0.35,
        cabFrontSlopeStart: 0.49,
        cabFrontSlopeEnd: 0.60,
      };
    case 'chevelle-ss-396-67':
      return {
        ...cfg,
        isClassic: true,
        hasChromeBumpers: true,
        noseTaper: 0.05,
        tailTaper: 0.05,
        rearHaunchFlare: 0.032,
        frontFenderFlare: 0.024,
        waistTuck: 0.012,
        tumbleIn: 0.83,
        frontOverhangSlope: 0.05,
        cabRearT: 0.22,
        cabFrontT: 0.64,
        cabRearSlopeStart: 0.22,
        cabRearSlopeEnd: 0.31,
        cabFrontSlopeStart: 0.55,
        cabFrontSlopeEnd: 0.64,
      };
    case 'chevrolet-camaro-z28-70':
      return {
        ...cfg,
        isClassic: true,
        isFastback: true,
        hasSplitBumper: true,
        hasChromeBumpers: true,
        noseTaper: 0.13,
        tailTaper: 0.10,
        rearHaunchFlare: 0.068,
        frontFenderFlare: 0.05,
        waistTuck: 0.035,
        tumbleIn: 0.77,
        frontOverhangSlope: 0.17,
        cabRearT: 0.15,
        cabFrontT: 0.58,
        cabRearSlopeStart: 0.15,
        cabRearSlopeEnd: 0.33,
        cabFrontSlopeStart: 0.48,
        cabFrontSlopeEnd: 0.59,
      };
    case 'audi-rs5-avant-2027':
      return {
        ...cfg,
        isWagon: true,
        noseTaper: 0.14,
        tailTaper: 0.10,
        rearHaunchFlare: 0.088,
        frontFenderFlare: 0.068,
        waistTuck: 0.03,
        tumbleIn: 0.79,
        frontOverhangSlope: 0.17,
        cabRearT: 0.05,
        cabFrontT: 0.68,
        cabRearSlopeStart: 0.05,
        cabRearSlopeEnd: 0.15,
        cabFrontSlopeStart: 0.55,
        cabFrontSlopeEnd: 0.68,
      };
    case 'bmw-i4-m50-xdrive':
      return {
        ...cfg,
        isFastback: true,
        noseTaper: 0.14,
        tailTaper: 0.12,
        rearHaunchFlare: 0.052,
        frontFenderFlare: 0.038,
        waistTuck: 0.025,
        tumbleIn: 0.78,
        frontOverhangSlope: 0.16,
        cabRearT: 0.13,
        cabFrontT: 0.66,
        cabRearSlopeStart: 0.13,
        cabRearSlopeEnd: 0.31,
        cabFrontSlopeStart: 0.54,
        cabFrontSlopeEnd: 0.66,
      };
    case 'chevrolet-camaro-ss-69':
      return {
        ...cfg,
        isClassic: true,
        hasChromeBumpers: true,
        hasRacingStripes: 'white',
        noseTaper: 0.09,
        tailTaper: 0.08,
        rearHaunchFlare: 0.072,
        frontFenderFlare: 0.045,
        waistTuck: 0.032,
        tumbleIn: 0.79,
        frontOverhangSlope: 0.09,
        cabRearT: 0.18,
        cabFrontT: 0.62,
        cabRearSlopeStart: 0.18,
        cabRearSlopeEnd: 0.31,
        cabFrontSlopeStart: 0.52,
        cabFrontSlopeEnd: 0.62,
      };
    case 'el-camino-ss-454-70':
      return {
        ...cfg,
        isClassic: true,
        isPickup: true,
        hasChromeBumpers: true,
        hasRacingStripes: 'white',
        noseTaper: 0.05,
        tailTaper: 0.04,
        rearHaunchFlare: 0.04,
        frontFenderFlare: 0.028,
        waistTuck: 0.012,
        tumbleIn: 0.85,
        frontOverhangSlope: 0.06,
        cabRearT: 0.37,
        cabFrontT: 0.68,
        cabRearSlopeStart: 0.37,
        cabRearSlopeEnd: 0.42,
        cabFrontSlopeStart: 0.59,
        cabFrontSlopeEnd: 0.68,
      };
    case 'corvette-zr1-c3-70':
      return {
        ...cfg,
        isClassic: true,
        isCorvetteC3: true,
        isFastback: true,
        hasChromeBumpers: true,
        hasSplitBumper: true,
        hasRacingStripes: 'stinger',
        noseTaper: 0.25,
        tailTaper: 0.19,
        rearHaunchFlare: 0.125,
        frontFenderFlare: 0.105,
        waistTuck: 0.085,
        tumbleIn: 0.73,
        fenderPeakLift: 0.068,
        hoodCenterDrop: 0.032,
        frontOverhangSlope: 0.16,
        cabRearT: 0.12,
        cabFrontT: 0.50,
        cabRearSlopeStart: 0.12,
        cabRearSlopeEnd: 0.29,
        cabFrontSlopeStart: 0.41,
        cabFrontSlopeEnd: 0.51,
      };
    case 'mercedes-a200l-2024':
      return {
        ...cfg,
        noseTaper: 0.16,
        tailTaper: 0.14,
        rearHaunchFlare: 0.036,
        frontFenderFlare: 0.028,
        waistTuck: 0.018,
        tumbleIn: 0.80,
        frontOverhangSlope: 0.20,
        cabRearT: 0.16,
        cabFrontT: 0.68,
        cabRearSlopeStart: 0.16,
        cabRearSlopeEnd: 0.29,
        cabFrontSlopeStart: 0.55,
        cabFrontSlopeEnd: 0.68,
      };
    case 'mercedes-sls-amg-electric':
      return {
        ...cfg,
        isSLS: true,
        isFastback: true,
        noseTaper: 0.20,
        tailTaper: 0.17,
        rearHaunchFlare: 0.115,
        frontFenderFlare: 0.068,
        waistTuck: 0.052,
        tumbleIn: 0.71,
        fenderPeakLift: 0.035,
        frontOverhangSlope: 0.14,
        cabRearT: 0.12,
        cabFrontT: 0.50,
        cabRearSlopeStart: 0.12,
        cabRearSlopeEnd: 0.30,
        cabFrontSlopeStart: 0.40,
        cabFrontSlopeEnd: 0.51,
      };
    default:
      return cfg;
  }
}

/**
 * Evaluates a high-precision automotive cross-section at normalized
 * coordinate t in [0 (rear bumper) .. 1 (front bumper)].
 */
function sampleStation(
  spec: VehicleSpec,
  t: number,
  widthBonus: number,
  cfg?: CarProfileConfig,
): CrossSection {
  const p = cfg ?? getCarProfile(spec);
  const { dna } = spec;
  const halfL = dna.length * 0.5;
  const z = -halfL + t * dna.length;
  const halfW = (dna.width + widthBonus) * 0.5;
  const h = dna.bodyHeight;
  const ch = dna.cabinHeight;
  const base = dna.groundClearance;

  // Wheel centers in normalized t
  const rearWheelT = (-dna.wheelBase * 0.5 + halfL) / dna.length;
  const frontWheelT = (dna.wheelBase * 0.5 + halfL) / dna.length;
  const archSpan = (dna.wheelRadius * 1.56) / dna.length;
  const frontArch = bump(t, frontWheelT, archSpan);
  const rearArch = bump(t, rearWheelT, archSpan);

  // Plan-view corner rounding (gentle, realistic automotive curves)
  const noseRound = smoothstep(0.83, 1.0, t);
  const tailRound = smoothstep(0.16, 0.0, t);
  const planScale = 1 - noseRound * noseRound * p.noseTaper - tailRound * tailRound * p.tailTaper;

  // Muscular wide haunches over rear & front wheels + Coke-bottle waist tuck
  const centerDoorBump = bump(t, 0.48, 0.25);
  const shoulderW =
    halfW *
    planScale *
    (1 + rearArch * p.rearHaunchFlare + frontArch * p.frontFenderFlare - centerDoorBump * p.waistTuck);
  const midW = shoulderW * (p.isClassic ? 1.01 : 1.028);
  const lowerW = shoulderW * (p.isClassic ? 0.94 : 0.915);

  // Underbody rocker curve (front splitter tuck & rear diffuser kickup)
  const frontKick = noseRound * (p.isClassic ? 0.055 : 0.035);
  const rearKick = tailRound * (p.isClassic ? 0.075 : 0.095);
  const botY = base + frontKick + rearKick;

  // Beltline (classic straight deck vs. sweeping haunches vs. Corvette C2/C3 shark arches!)
  let beltY = base + h * 0.96;
  const noseDrop = smoothstep(0.72, 1.0, t) * h * p.frontOverhangSlope;
  if (p.isCorvetteC2 || p.isCorvetteC3) {
    const sharkArches =
      frontArch * p.fenderPeakLift + rearArch * (p.fenderPeakLift * (p.isCorvetteC3 ? 1.05 : 0.85));
    beltY = base + h * 0.92 - noseDrop + sharkArches - tailRound * h * 0.14;
  } else if (p.isSLS) {
    beltY = base + h * 0.96 - noseDrop * 0.85 + frontArch * 0.045 + rearArch * 0.075 - tailRound * h * 0.12;
  } else if (p.isWagon) {
    beltY = base + h * 0.98 - noseDrop + frontArch * 0.035 + rearArch * 0.045;
  } else if (p.isClassic) {
    // Classic crisp horizontal shoulder line with gentle nose drop & rear Coke-bottle rise
    const cokeRise = p.isPickup ? 0.0 : rearArch * 0.04;
    beltY = base + h * 0.97 - noseDrop + cokeRise - tailRound * h * 0.04;
  } else {
    beltY = base + h * 0.97 - noseDrop + rearArch * 0.06 + frontArch * 0.035 - tailRound * h * 0.05;
  }
  beltY = Math.max(botY + 0.20, beltY);

  // Fender ridge peak vs sunken center hood (Corvettes, Taycan, Shotgun!)
  const inHood = smoothstep(p.cabFrontT - 0.02, p.cabFrontT + 0.06, t) * (1 - noseRound * 0.65);
  const fenderPeakY = beltY + inHood * p.fenderPeakLift * 0.45;
  const hoodY = beltY + (p.isClassic ? 0.035 : 0.028) * (1 - noseRound * 0.7) - inHood * p.hoodCenterDrop;

  // Open recessed pickup cargo bed behind the El Camino cab!
  let bedDepth = 0;
  if (p.isPickup) {
    bedDepth = smoothstep(0.035, 0.065, t) * (1 - smoothstep(0.355, 0.385, t)) * 0.28;
  }

  // Cabin blend profile (used by glasshouse + pillars + roof skin!)
  const cabBlend =
    smoothstep(p.cabRearSlopeStart, p.cabRearSlopeEnd, t) *
    (1 - smoothstep(p.cabFrontSlopeStart, p.cabFrontSlopeEnd, t));

  // Subtle natural dome across cabin roof
  const cabMidT = (p.cabRearT + p.cabFrontT) * 0.5;
  const cabTopY = base + h + ch * (p.isWagon ? 0.97 : p.isClassic ? 0.95 : 0.96) + 0.032 * bump(t, cabMidT, 0.28);
  const roofY = hoodY + (cabTopY - hoodY) * cabBlend;

  // Tumblehome (authentic inward lean of car pillars & glass)
  const beltW = shoulderW * (p.isClassic ? 0.945 : 0.925);
  const roofW = beltW * (1 - (1 - p.tumbleIn) * cabBlend);

  const crown = (p.isClassic ? 0.042 : 0.058) * (1 - Math.max(noseRound, tailRound) * 0.65);

  return {
    z,
    botY,
    beltY,
    hoodY,
    fenderPeakY,
    roofY,
    crown,
    lowerW,
    midW,
    shoulderW,
    beltW,
    roofW,
    bedDepth,
  };
}

/* -------------------------------------------------------------------------- */
/* High-Poly Lower Body Shell (with sculpted nose/tail domes & optional bed!) */
/* -------------------------------------------------------------------------- */

function buildLowerBodyGeometry(
  spec: VehicleSpec,
  cfg: CarProfileConfig,
  widthBonus: number,
  lowDetail: boolean,
): THREE.BufferGeometry {
  const { dna } = spec;
  const halfWB = dna.wheelBase * 0.5;
  const archR = dna.wheelRadius + 0.038;
  const numStations = lowDetail ? 26 : 72;
  const ringPts = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build compound-rounded end-cap ring stations in front and behind [0..1]
  const stationList: Array<{ s: CrossSection; zOff: number; xyScale: number; yPull: number; tUV: number }> = [];

  // Rear compound bevel rings (2 smooth curving rings wrapping into the tail)
  const rearEnd = sampleStation(spec, 0, widthBonus, cfg);
  stationList.push({ s: rearEnd, zOff: -0.068, xyScale: 0.78, yPull: 0.02, tUV: -0.02 });
  stationList.push({ s: rearEnd, zOff: -0.024, xyScale: 0.94, yPull: 0.008, tUV: -0.008 });

  for (let i = 0; i < numStations; i++) {
    const t = i / (numStations - 1);
    const s = sampleStation(spec, t, widthBonus, cfg);
    stationList.push({ s, zOff: 0, xyScale: 1.0, yPull: 0, tUV: t });
  }

  // Front compound bevel rings (smooth rounded nose bumper wrap!)
  const frontEnd = sampleStation(spec, 1, widthBonus, cfg);
  stationList.push({ s: frontEnd, zOff: 0.024, xyScale: 0.94, yPull: 0.008, tUV: 1.008 });
  stationList.push({ s: frontEnd, zOff: 0.068, xyScale: 0.76, yPull: 0.022, tUV: 1.02 });

  const totalRings = stationList.length;

  for (let i = 0; i < totalRings; i++) {
    const { s, zOff, xyScale, yPull, tUV } = stationList[i];
    const z = s.z + zOff;

    // Wheel-arch circular cutout height along the lower flank
    const dzF = Math.abs(z - halfWB);
    const dzR = Math.abs(z + halfWB);
    let archCutY = s.botY;
    if (xyScale > 0.98) {
      if (dzF < archR) {
        archCutY = Math.max(archCutY, dna.wheelRadius + Math.sqrt(Math.max(0, archR * archR - dzF * dzF)));
      }
      if (dzR < archR) {
        archCutY = Math.max(archCutY, dna.wheelRadius + Math.sqrt(Math.max(0, archR * archR - dzR * dzR)));
      }
    }
    const maxCut = Math.max(s.botY + 0.02, s.beltY - 0.065);
    const cutY = Math.min(maxCut, archCutY);
    const inArch = cutY > s.botY + 0.025;

    const archFlare = inArch ? 0.022 : 0;
    const midCenterY = (s.botY + s.beltY) * 0.5;
    const scaleY = (y: number) => midCenterY + (y - midCenterY) * xyScale + yPull;

    const bY = scaleY(s.botY);
    const underX = (inArch ? Math.max(0.42, s.shoulderW - 0.30) : s.lowerW * 0.85) * xyScale;
    const lowX = (inArch ? s.shoulderW + archFlare : s.lowerW) * xyScale;
    const midX = (inArch ? s.shoulderW + archFlare + 0.008 : s.midW) * xyScale;
    const shoulderX = (s.shoulderW + archFlare * 0.7) * xyScale;
    const beltX = s.beltW * xyScale;

    // Smoothly curved height interpolation along lower body flank
    const y0 = Math.max(bY + 0.006, scaleY(cutY));
    const y1 = Math.max(y0 + 0.014, scaleY(s.botY + (s.beltY - s.botY) * 0.24));
    const y2 = Math.max(y1 + 0.014, scaleY(s.botY + (s.beltY - s.botY) * 0.52));
    const y3 = Math.max(y2 + 0.012, scaleY(s.botY + (s.beltY - s.botY) * 0.78));
    const yBelt = Math.max(y3 + 0.01, scaleY(s.beltY));

    // Upper deck contour: Corvette peaked fenders vs smooth crown vs El Camino recessed cargo bed!
    const topInnerX1 = beltX * 0.78;
    const topInnerX2 = beltX * 0.52;
    const topInnerX3 = beltX * 0.26;
    const hoodC = scaleY(s.hoodY + s.crown * 0.75);
    const hoodM = scaleY(s.hoodY + s.crown * 0.55);
    const fPeak = scaleY(s.fenderPeakY);

    let deckInner1Y: number;
    let deckInner2Y: number;
    let deckInner3Y: number;
    let deckCenterY: number;

    if (s.bedDepth > 0.01) {
      // Actual open pickup cargo bed recess behind El Camino cab!
      const railY = yBelt + 0.015;
      const bedFloorY = yBelt - s.bedDepth;
      deckInner1Y = railY;
      deckInner2Y = bedFloorY;
      deckInner3Y = bedFloorY;
      deckCenterY = bedFloorY;
    } else {
      deckInner1Y = fPeak * 0.72 + hoodM * 0.28;
      deckInner2Y = fPeak * 0.20 + hoodM * 0.80;
      deckInner3Y = hoodC * 0.94 + hoodM * 0.06;
      deckCenterY = hoodC;
    }

    // 24-point closed ring: bottom -> +X flank -> top deck -> -X flank -> bottom
    const loop: Array<[number, number]> = [
      [0, bY],
      [underX * 0.40, bY],
      [underX * 0.76, bY],
      [underX, y0],
      [lowX, y1],
      [midX, y2],
      [shoulderX, y3],
      [beltX * 0.97, yBelt * 0.96 + y3 * 0.04],
      [beltX * 0.88, yBelt],
      [topInnerX1, deckInner1Y],
      [topInnerX2, deckInner2Y],
      [topInnerX3, deckInner3Y],
      [0, deckCenterY],
      [-topInnerX3, deckInner3Y],
      [-topInnerX2, deckInner2Y],
      [-topInnerX1, deckInner1Y],
      [-beltX * 0.88, yBelt],
      [-beltX * 0.97, yBelt * 0.96 + y3 * 0.04],
      [-shoulderX, y3],
      [-midX, y2],
      [-lowX, y1],
      [-underX, y0],
      [-underX * 0.76, bY],
      [-underX * 0.40, bY],
    ];

    for (let j = 0; j < ringPts; j++) {
      positions.push(loop[j][0], loop[j][1], z);
      uvs.push(j / ringPts, tUV);
    }
  }

  for (let i = 0; i < totalRings - 1; i++) {
    for (let j = 0; j < ringPts; j++) {
      const jn = (j + 1) % ringPts;
      const a = i * ringPts + j;
      const b = i * ringPts + jn;
      const c = (i + 1) * ringPts + j;
      const d = (i + 1) * ringPts + jn;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Smooth rounded rear bumper cap center
  const rearCenterIdx = positions.length / 3;
  positions.push(0, (rearEnd.botY + rearEnd.beltY) * 0.51 + 0.02, rearEnd.z - 0.088);
  uvs.push(0.5, -0.03);
  for (let j = 0; j < ringPts; j++) {
    const jn = (j + 1) % ringPts;
    indices.push(rearCenterIdx, jn, j);
  }

  // Smooth rounded front bumper cap center
  const lastBase = (totalRings - 1) * ringPts;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, (frontEnd.botY + frontEnd.beltY) * 0.51 + 0.02, frontEnd.z + 0.088);
  uvs.push(0.5, 1.03);
  for (let j = 0; j < ringPts; j++) {
    const jn = (j + 1) % ringPts;
    indices.push(frontCenterIdx, lastBase + j, lastBase + jn);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* -------------------------------------------------------------------------- */
/* Crisp Framed Greenhouse (Separate Glass, Roof Skin, A/B/C Pillars & Trim)  */
/* -------------------------------------------------------------------------- */

function buildGreenhouseGroup(
  spec: VehicleSpec,
  cfg: CarProfileConfig,
  widthBonus: number,
  bodyMat: THREE.Material,
  roofMat: THREE.Material,
  glassMat: THREE.Material,
  trimMat: THREE.Material,
  interiorMat: THREE.Material,
  lowDetail: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const { dna } = spec;
  const tStart = cfg.cabRearT;
  const tEnd = cfg.cabFrontT;
  const n = lowDetail ? 12 : 24;

  // 1. Curved Roof Cap Skin (body color or black/carbon on Taycan/VeilSide)
  const roofStart = cfg.cabRearSlopeEnd - 0.015;
  const roofEnd = cfg.cabFrontSlopeStart + 0.015;
  const roofCols = 11;
  const roofRows = lowDetail ? 6 : 12;
  const rPos: number[] = [];
  const rIdx: number[] = [];
  for (let i = 0; i < roofRows; i++) {
    const t = roofStart + (i / (roofRows - 1)) * (roofEnd - roofStart);
    const s = sampleStation(spec, t, widthBonus, cfg);
    for (let j = 0; j < roofCols; j++) {
      const f = -1 + (j / (roofCols - 1)) * 2;
      const x = f * (s.roofW * 0.99);
      const y = s.roofY + s.crown * (1 - f * f) + 0.014;
      rPos.push(x, y, s.z);
    }
  }
  for (let i = 0; i < roofRows - 1; i++) {
    for (let j = 0; j < roofCols - 1; j++) {
      const a = i * roofCols + j;
      const b = i * roofCols + j + 1;
      const c = (i + 1) * roofCols + j;
      const d = (i + 1) * roofCols + j + 1;
      rIdx.push(a, c, b, b, c, d);
    }
  }
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roofGeo.setIndex(rIdx);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.castShadow = !lowDetail;
  g.add(roofMesh);

  // 2. Curved Side Glass Windows (+X & -X) recessed slightly inside A/B/C pillars
  const makeSideGlass = (side: 1 | -1) => {
    const gp: number[] = [];
    const gi: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = tStart + 0.035 + (i / (n - 1)) * (tEnd - tStart - 0.065);
      const s = sampleStation(spec, t, widthBonus, cfg);
      const y0 = s.beltY - 0.025;
      const y1 = Math.max(y0 + 0.015, s.roofY - 0.008);
      const x0 = side * (s.beltW * 0.895);
      const x1 = side * (s.roofW * 0.945);
      gp.push(x0, y0, s.z, x1, y1, s.z);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      if (side === 1) gi.push(a, b, c, b, d, c);
      else gi.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    geo.setIndex(gi);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, glassMat);
    m.renderOrder = 3;
    return m;
  };
  g.add(makeSideGlass(1), makeSideGlass(-1));

  // 3. Curved Front Windshield & Rear Glass
  const makeEndGlass = (isFront: boolean) => {
    const gt0 = isFront ? cfg.cabFrontSlopeStart : cfg.cabRearSlopeStart;
    const gt1 = isFront ? cfg.cabFrontSlopeEnd : cfg.cabRearSlopeEnd;
    const rows = lowDetail ? 5 : 10;
    const cols = lowDetail ? 7 : 13;
    const gp: number[] = [];
    const gi: number[] = [];
    for (let i = 0; i < rows; i++) {
      const t = gt0 + (i / (rows - 1)) * (gt1 - gt0);
      const s = sampleStation(spec, t, widthBonus, cfg);
      const halfSpan = s.roofW * 0.96;
      for (let j = 0; j < cols; j++) {
        const f = -1 + (j / (cols - 1)) * 2;
        const x = f * halfSpan;
        const y = s.roofY + s.crown * (1 - f * f) + 0.008;
        const zCurve = isFront ? 0.022 * (1 - f * f) : -0.020 * (1 - f * f);
        gp.push(x, y, s.z + zCurve);
      }
    }
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = i * cols + j + 1;
        const c = (i + 1) * cols + j;
        const d = (i + 1) * cols + j + 1;
        gi.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    geo.setIndex(gi);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, glassMat);
    m.renderOrder = 3;
    return m;
  };
  g.add(makeEndGlass(true), makeEndGlass(false));

  // 4. Solid Painted C-Pillar Sail Panels bridging side window to rear glass cleanly!
  const makeCPillarSail = (side: 1 | -1) => {
    const t0 = cfg.cabRearSlopeStart;
    const t1 = cfg.cabRearSlopeEnd + 0.02;
    const segs = 8;
    const sp: number[] = [];
    const si: number[] = [];
    for (let i = 0; i < segs; i++) {
      const t = t0 + (i / (segs - 1)) * (t1 - t0);
      const s = sampleStation(spec, t, widthBonus, cfg);
      const innerX = side * (s.roofW * 0.90);
      const innerY = s.roofY + 0.012;
      const outerX = side * (s.beltW * 0.89);
      const outerY = s.beltY - 0.055;
      sp.push(outerX, outerY, s.z, innerX, innerY, s.z);
    }
    for (let i = 0; i < segs - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      if (side === 1) si.push(a, b, c, b, d, c);
      else si.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    geo.setIndex(si);
    geo.computeVertexNormals();
    const mat = cfg.isTwoToneTop ? roofMat : bodyMat;
    if (mat instanceof THREE.Material) {
      mat.side = THREE.DoubleSide;
    }
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !lowDetail;
    return m;
  };
  if (!cfg.isPickup) {
    g.add(makeCPillarSail(1), makeCPillarSail(-1));
  }

  // 5. Sculpted Painted A-Pillars, B-Pillars, C-Pillars (TubeGeometry along true tumblehome!)
  const makePillar = (tBot: number, tTop: number, side: 1 | -1, radius: number, mat: THREE.Material) => {
    const s0 = sampleStation(spec, tBot, widthBonus, cfg);
    const s1 = sampleStation(spec, (tBot + tTop) * 0.5, widthBonus, cfg);
    const s2 = sampleStation(spec, tTop, widthBonus, cfg);
    const p0 = new THREE.Vector3(side * (s0.beltW * 0.90), s0.beltY + 0.005, s0.z);
    const p1 = new THREE.Vector3(
      side * ((s1.beltW * 0.90 + s1.roofW * 0.95) * 0.5),
      (s1.beltY + s1.roofY) * 0.5 + 0.015,
      s1.z,
    );
    const p2 = new THREE.Vector3(side * (s2.roofW * 0.96), s2.roofY + 0.006, s2.z);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 10, radius, 8, false), mat);
  };

  [-1, 1].forEach((sideNum) => {
    const side = sideNum as 1 | -1;
    // A-pillar (front windshield frame)
    g.add(makePillar(cfg.cabFrontSlopeEnd, cfg.cabFrontSlopeStart, side, 0.036, roofMat));
    // B-pillar (slender dark door divider)
    const bT = (cfg.cabRearSlopeEnd + cfg.cabFrontSlopeStart) * 0.52;
    g.add(makePillar(bT, bT - 0.01, side, 0.024, trimMat));
    // C-pillar (wider muscular rear quarter pillar!)
    g.add(makePillar(cfg.cabRearSlopeStart + 0.005, cfg.cabRearSlopeEnd, side, cfg.isFastback ? 0.052 : 0.044, bodyMat));

    // Upper window drip rail / roof arch trim molding
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = cfg.cabRearSlopeEnd + (i / 10) * (cfg.cabFrontSlopeStart - cfg.cabRearSlopeEnd);
      const s = sampleStation(spec, t, widthBonus, cfg);
      railPts.push(new THREE.Vector3(side * (s.roofW * 0.98), s.roofY + 0.01, s.z));
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 12, 0.014, 6, false), trimMat));

    // Lower window beltline molding (chrome on classics/luxury!)
    const sillPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = tStart + 0.02 + (i / 10) * (tEnd - tStart - 0.04);
      const s = sampleStation(spec, t, widthBonus, cfg);
      sillPts.push(new THREE.Vector3(side * (s.beltW * 0.92), s.beltY + 0.008, s.z));
    }
    const sillCurve = new THREE.CatmullRomCurve3(sillPts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(sillCurve, 12, 0.012, 6, false), trimMat));
  });

  // 5. Crisp Interior Cabin (bucket seats, headrests, dash cowl, console, steering wheel!)
  if (!lowDetail) {
    const midS = sampleStation(spec, (tStart + tEnd) * 0.5, widthBonus, cfg);
    const dashS = sampleStation(spec, cfg.cabFrontSlopeStart + 0.01, widthBonus, cfg);
    const seatZ = (cfg.cabRearSlopeEnd + cfg.cabFrontSlopeStart) * 0.5 * dna.length - dna.length * 0.5;
    const floorY = midS.beltY - 0.16;

    // Dark opaque interior floor tub so you never see through the car to ground
    const floorTub = new THREE.Mesh(
      new THREE.BoxGeometry(midS.beltW * 1.68, 0.16, Math.max(0.8, dna.cabinLength * 0.72)),
      new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.96 }),
    );
    floorTub.position.set(0, floorY, dna.cabinOffsetZ);
    g.add(floorTub);

    // Dashboard cowl & center console
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(dashS.beltW * 1.56, 0.18, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.8 }),
    );
    dash.position.set(0, midS.beltY + 0.01, dashS.z - 0.12);
    g.add(dash);

    const consoleBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, Math.max(0.7, dna.cabinLength * 0.5)),
      new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.78 }),
    );
    consoleBox.position.set(0, floorY + 0.14, dna.cabinOffsetZ);
    g.add(consoleBox);

    // Steering wheel (+X left-hand drive)
    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.016, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.65 }),
    );
    wheelRim.position.set(midS.beltW * 0.38, midS.beltY + 0.08, dashS.z - 0.28);
    wheelRim.rotation.x = -0.35;
    g.add(wheelRim);

    // Twin sculpted sport bucket seats + headrests
    [-midS.beltW * 0.38, midS.beltW * 0.38].forEach((sx) => {
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.12), interiorMat);
      seatBack.position.set(sx, midS.beltY + 0.06, seatZ - 0.08);
      seatBack.rotation.x = -0.22;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.10), interiorMat);
      headrest.position.set(sx, midS.beltY + 0.30, seatZ - 0.14);
      g.add(seatBack, headrest);
    });

    // Windshield wiper blades at base of front glass
    const wiperS = sampleStation(spec, cfg.cabFrontSlopeEnd - 0.005, widthBonus, cfg);
    const wiperMat = new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.7 });
    [-0.24, 0.22].forEach((ox) => {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.02), wiperMat);
      blade.position.set(ox, wiperS.beltY + 0.025, wiperS.z + 0.01);
      blade.rotation.y = 0.08;
      g.add(blade);
    });
  }

  return g;
}

/**
 * Generates a curved ribbon stripe flush across hood, roof, or trunk.
 */
function buildBodyRibbonGeometry(
  spec: VehicleSpec,
  cfg: CarProfileConfig,
  widthBonus: number,
  tStart: number,
  tEnd: number,
  xCenter: number,
  ribbonWidth: number,
  useRoofY: boolean,
): THREE.BufferGeometry {
  const n = 22;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = tStart + (i / (n - 1)) * (tEnd - tStart);
    const s = sampleStation(spec, t, widthBonus, cfg);
    [-0.5, 0.5].forEach((side) => {
      const x = xCenter + side * ribbonWidth;
      const fx = Math.min(1, Math.abs(x) / Math.max(0.2, useRoofY ? s.roofW : s.beltW));
      const baseY = useRoofY ? s.roofY : s.hoodY;
      const y = baseY + s.crown * (useRoofY ? 1 - fx * fx : 0.78 - fx * fx * 0.25) + 0.022;
      positions.push(x, y, s.z);
    });
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* -------------------------------------------------------------------------- */
/* High-Poly Multi-Piece Wheels (40-seg Lathe Tire, Machined Spokes, Rotor)   */
/* -------------------------------------------------------------------------- */

function buildWheelMesh(
  radius: number,
  width: number,
  rimColor: string,
  caliperColor: string,
  style: string,
  whitewall = false,
  lowDetail = false,
): THREE.Group {
  const atlas = getVehicleTextures();
  const wheel = new THREE.Group();
  const hw = width * 0.5;
  const rimR = radius * 0.69;
  const radialSegs = lowDetail ? 20 : 40;

  // High-poly radial tire profile with bead lip, curved sidewall bulge & flat contact tread
  const tirePts = [
    new THREE.Vector2(rimR * 0.94, -hw * 0.90),
    new THREE.Vector2(rimR * 1.03, -hw * 0.96),
    new THREE.Vector2(rimR + (radius - rimR) * 0.42, -hw * 1.035),
    new THREE.Vector2(radius * 0.94, -hw * 0.95),
    new THREE.Vector2(radius * 0.99, -hw * 0.80),
    new THREE.Vector2(radius, -hw * 0.66),
    new THREE.Vector2(radius, hw * 0.66),
    new THREE.Vector2(radius * 0.99, hw * 0.80),
    new THREE.Vector2(radius * 0.94, hw * 0.95),
    new THREE.Vector2(rimR + (radius - rimR) * 0.42, hw * 1.035),
    new THREE.Vector2(rimR * 1.03, hw * 0.96),
    new THREE.Vector2(rimR * 0.94, hw * 0.90),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, radialSegs);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x13151a,
    roughness: 0.84,
    metalness: 0.06,
    bumpMap: atlas?.tireBump ?? null,
    bumpScale: 0.008,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = !lowDetail;
  wheel.add(tire);

  // Classic whitewall sidewall ring (1964 Impala SS!)
  if (whitewall) {
    const wwGeo = new THREE.RingGeometry(rimR * 1.09, rimR * 1.21, radialSegs);
    const wwMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62, side: THREE.DoubleSide });
    [-hw * 1.005, hw * 1.005].forEach((ox) => {
      const ww = new THREE.Mesh(wwGeo, wwMat);
      ww.rotation.y = Math.PI / 2;
      ww.position.x = ox;
      wheel.add(ww);
    });
  }

  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.20, metalness: 0.92 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.12, metalness: 0.98 });
  const innerDarkMat = new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.52, metalness: 0.68 });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e2,
    map: atlas?.rotorMap ?? null,
    roughness: 0.28,
    metalness: 0.90,
  });
  const caliperMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.26, metalness: 0.60 });

  // Deep inner barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, width * 0.86, radialSegs, 1, true),
    innerDarkMat,
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.material.side = THREE.DoubleSide;
  wheel.add(barrel);

  // Machined alloy deep-dish step lip rings
  const lipGeo = new THREE.TorusGeometry(rimR * 0.945, 0.017, 12, radialSegs);
  lipGeo.rotateY(Math.PI / 2);
  [-hw * 0.89, hw * 0.89].forEach((ox) => {
    const lip = new THREE.Mesh(lipGeo, style === 'deepdish' || style === 'rugged' ? lipMat : rimMat);
    lip.position.x = ox;
    wheel.add(lip);
  });

  // Cross-drilled metallic brake rotor inside barrel
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.74, rimR * 0.74, width * 0.18, radialSegs);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  wheel.add(rotor);

  // Sculpted curved 6-piston brake caliper wrapping outer rotor edge
  if (!lowDetail) {
    const calGeo = new THREE.TorusGeometry(rimR * 0.70, 0.036, 10, 14, Math.PI * 0.42);
    calGeo.rotateY(Math.PI / 2);
    calGeo.rotateX(0.35);
    [-1, 1].forEach((side) => {
      const cal = new THREE.Mesh(calGeo, caliperMat);
      cal.position.set(side * (width * 0.12), 0, 0);
      wheel.add(cal);
    });
  }

  // Distinct sculpted multi-spoke concave wheel face
  const spokeCount =
    style === 'mesh10' ? 5 : style === 'turbine' ? 10 : style === 'rugged' ? 6 : style === 'aero' ? 5 : 5;
  [-1, 1].forEach((sideSign) => {
    const faceX = sideSign * hw * (style === 'deepdish' ? 0.66 : 0.77);

    if (style === 'mesh10') {
      // Split Y-spoke design (true 10-spoke track mesh!)
      for (let i = 0; i < spokeCount; i++) {
        const baseA = (i / spokeCount) * Math.PI * 2;
        [-0.22, 0.22].forEach((spread) => {
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.028, rimR * 0.88, 0.026), rimMat);
          const a = baseA + spread * 0.55;
          const rOff = rimR * 0.50;
          sp.position.set(faceX, Math.cos(a) * rOff, Math.sin(a) * rOff);
          sp.rotation.x = baseA + spread;
          wheel.add(sp);
        });
      }
    } else if (style === 'aero') {
      // Wide directional turbine EV aero blades
      for (let i = 0; i < spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.030, rimR * 0.88, 0.088), rimMat);
        const rOff = rimR * 0.48;
        blade.position.set(faceX, Math.cos(a) * rOff, Math.sin(a) * rOff);
        blade.rotation.x = a + 0.18;
        wheel.add(blade);
      }
    } else {
      const spokeW = style === 'deepdish' ? 0.054 : style === 'rugged' ? 0.058 : style === 'turbine' ? 0.028 : 0.044;
      for (let i = 0; i < spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.034, rimR * 0.88, spokeW), rimMat);
        const rOff = rimR * 0.49;
        sp.position.set(faceX, Math.cos(a) * rOff, Math.sin(a) * rOff);
        sp.rotation.x = a + (style === 'turbine' ? 0.36 : 0);
        wheel.add(sp);
      }
    }

    // Center hub cap + 5 radial lug nuts
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.21, rimR * 0.24, 0.052, 18), lipMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = faceX + sideSign * 0.015;
    wheel.add(hub);

    if (!lowDetail) {
      const lugGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.026, 6);
      lugGeo.rotateZ(Math.PI / 2);
      for (let k = 0; k < 5; k++) {
        const la = (k / 5) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, lipMat);
        lug.position.set(
          faceX + sideSign * 0.026,
          Math.cos(la) * rimR * 0.135,
          Math.sin(la) * rimR * 0.135,
        );
        wheel.add(lug);
      }
    }
  });

  return wheel;
}

function buildExhaustTip(radius: number, outerMat: THREE.Material): THREE.Group {
  const tip = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, 0.18, 18), outerMat);
  outer.rotation.x = Math.PI / 2;
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.74, radius * 0.74, 0.19, 14),
    new THREE.MeshBasicMaterial({ color: 0x050608 }),
  );
  bore.rotation.x = Math.PI / 2;
  tip.add(outer, bore);
  return tip;
}

/* -------------------------------------------------------------------------- */
/* Main High-Poly Vehicle Builder                                             */
/* -------------------------------------------------------------------------- */

export function buildVehicleModel(
  spec: VehicleSpec,
  customization?: VehicleCustomization,
  options?: { isPolice?: boolean; isTaxi?: boolean; isStreetCleaner?: boolean; lowDetail?: boolean },
): BuiltVehicle {
  const atlas = getVehicleTextures();
  const cfg = getCarProfile(spec);
  const { dna } = spec;
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const lowDetail = Boolean(options?.lowDetail);
  const paintHex = options?.isPolice
    ? '#111827'
    : options?.isTaxi
      ? '#f59e0b'
      : options?.isStreetCleaner
        ? '#f97316'
        : customization?.paintColor ?? spec.defaultColor;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.70,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    envMapIntensity: 1.4,
    bumpMap: atlas?.paintFlakeBump ?? null,
    bumpScale: 0.0018,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b414d,
    map: atlas?.carbonMap ?? null,
    bumpMap: atlas?.carbonBump ?? null,
    bumpScale: 0.006,
    roughness: 0.42,
    metalness: 0.22,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const blackTrimMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    roughness: 0.48,
    metalness: 0.22,
  });
  const grilleMeshMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: atlas?.honeycombMap ?? null,
    bumpMap: atlas?.honeycombBump ?? null,
    bumpScale: 0.015,
    roughness: 0.56,
    metalness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe8edf4, roughness: 0.11, metalness: 0.98 });
  const darkHousingMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.34, metalness: 0.46 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x03050a,
    roughness: 0.05,
    metalness: 0.18,
    clearcoat: 0.92,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    envMapIntensity: 0.65,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: dna.interiorColor, roughness: 0.86, metalness: 0.02 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.95,
    roughness: 0.08,
    metalness: 0.18,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.20,
  });

  const bodyKitLvl = customization?.bodyKitLevel ?? (dna.hasWidebody ? 1 : 0);
  const widthBonus = bodyKitLvl * 0.065;
  const halfL = dna.length * 0.5;
  const halfWB = dna.wheelBase * 0.5;
  const halfTW = (dna.trackWidth + widthBonus * 0.85) * 0.5;

  // 1. High-Poly Sculpted Lower Body Shell (72 stations × 24 ring points + rounded bumper domes!)
  const bodyGeo = buildLowerBodyGeometry(spec, cfg, widthBonus, lowDetail);
  const mainBody = new THREE.Mesh(bodyGeo, paintMat);
  mainBody.castShadow = !lowDetail;
  mainBody.receiveShadow = true;
  bodyTilt.add(mainBody);

  // 2. Framed High-Poly Greenhouse (separate glass, painted A/B/C pillars, drip rails, visible interior!)
  const roofMat = cfg.isTwoToneTop ? carbonMat : paintMat;
  const windowTrimMat = cfg.hasChromeBumpers || spec.id === 'mercedes-a200l-2024' ? chromeMat : blackTrimMat;
  const greenhouse = buildGreenhouseGroup(
    spec,
    cfg,
    widthBonus,
    paintMat,
    roofMat,
    glassMat,
    windowTrimMat,
    interiorMat,
    lowDetail,
  );
  bodyTilt.add(greenhouse);

  // 3. Sculpted Inner Wheel-Well Arches + Flush Fender Lip Moldings (hug tires cleanly, never poke above hood!)
  const archR = dna.wheelRadius + 0.038;
  const wellMat = new THREE.MeshStandardMaterial({ color: 0x06080c, roughness: 0.96, metalness: 0.04, side: THREE.DoubleSide });
  const flareMat =
    spec.id === 'porsche-taycan-cross-turismo'
      ? blackTrimMat
      : cfg.hasChromeBumpers
        ? chromeMat
        : dna.hasWidebody
          ? paintMat
          : blackTrimMat;
  const archTubGeo = new THREE.CylinderGeometry(archR - 0.008, archR - 0.008, dna.wheelWidth * 1.14, 24, 1, true, 0, Math.PI);
  archTubGeo.rotateZ(Math.PI / 2);
  const flareTubeR = spec.id === 'shotgun-67-mustang' || spec.id === 'veilside-nissan-z-rz34' ? 0.020 : 0.013;
  const flareLipGeo = new THREE.TorusGeometry(archR - 0.002, flareTubeR, 10, 28, Math.PI);
  flareLipGeo.rotateY(Math.PI / 2);

  [halfWB, -halfWB].forEach((wz) => {
    const wt = clamp01((wz + halfL) / dna.length);
    const wS = sampleStation(spec, wt, widthBonus, cfg);
    // Guarantee arch flare lip never pokes above the front hood/fender ridge!
    const safeArchR = Math.min(archR, Math.max(dna.wheelRadius + 0.015, wS.beltY - dna.wheelRadius - 0.02));
    const lipScale = safeArchR / archR;
    [-1, 1].forEach((side) => {
      const liner = new THREE.Mesh(archTubGeo, wellMat);
      liner.position.set(side * (halfTW - dna.wheelWidth * 0.16), dna.wheelRadius, wz);
      liner.scale.set(1, lipScale, lipScale);
      bodyTilt.add(liner);

      const lip = new THREE.Mesh(flareLipGeo, flareMat);
      lip.position.set(side * (wS.shoulderW - 0.002), dna.wheelRadius, wz);
      lip.scale.set(1, lipScale, lipScale);
      bodyTilt.add(lip);
    });
  });

  // 4. Key Reference Stations
  const midS = sampleStation(spec, 0.48, widthBonus, cfg);
  const noseEndS = sampleStation(spec, 1.0, widthBonus, cfg);
  const rearS = sampleStation(spec, 0.0, widthBonus, cfg);
  const noseFrontZ = halfL + 0.088;
  const tailRearZ = -halfL - 0.088;

  // 5. El Camino Actual Pickup Cargo Bed Details (ribbed bedliner floor, dark bulkhead, chrome bed-rail caps!)
  if (cfg.isPickup) {
    const bedFloorMat = new THREE.MeshStandardMaterial({
      color: 0x161920,
      bumpMap: atlas?.bedlinerBump ?? null,
      bumpScale: 0.022,
      roughness: 0.90,
      metalness: 0.1,
    });
    const bedMidS = sampleStation(spec, 0.21, widthBonus, cfg);
    const bedLen = dna.length * 0.295;
    const bedZ = -halfL + dna.length * 0.205;
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(bedMidS.beltW * 1.48, 0.05, bedLen), bedFloorMat);
    bedFloor.position.set(0, bedMidS.beltY - 0.165, bedZ);
    bodyTilt.add(bedFloor);
    // Dark bed inner walls & front cab bulkhead
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(bedMidS.beltW * 1.50, 0.24, 0.06), bedFloorMat);
    bulkhead.position.set(0, bedMidS.beltY - 0.06, bedZ + bedLen * 0.48);
    bodyTilt.add(bulkhead);
    // Chrome bed-rail side caps wrapping around pickup opening
    [-1, 1].forEach((side) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, bedLen + 0.04), chromeMat);
      rail.position.set(side * (bedMidS.beltW * 0.78), bedMidS.beltY + 0.015, bedZ);
      bodyTilt.add(rail);
    });
    const rearRail = new THREE.Mesh(new THREE.BoxGeometry(bedMidS.beltW * 1.62, 0.024, 0.055), chromeMat);
    rearRail.position.set(0, bedMidS.beltY + 0.015, bedZ - bedLen * 0.5);
    bodyTilt.add(rearRail);
  }

  // 6. Signature Racing Stripes & Two-Tone Hood Accent (Shotgun, Camaro '69, Falcon, El Camino, Corvettes, VeilSide!)
  if (cfg.hasRacingStripes === 'black' || cfg.hasRacingStripes === 'white') {
    const stripeMat = new THREE.MeshStandardMaterial({
      color: cfg.hasRacingStripes === 'black' ? 0x11151d : 0xf8fafc,
      roughness: 0.24,
      metalness: 0.25,
    });
    [-0.17, 0.17].forEach((ox) => {
      bodyTilt.add(new THREE.Mesh(buildBodyRibbonGeometry(spec, cfg, widthBonus, cfg.cabFrontT + 0.01, 0.96, ox, 0.145, false), stripeMat));
      if (!cfg.isPickup) {
        bodyTilt.add(new THREE.Mesh(buildBodyRibbonGeometry(spec, cfg, widthBonus, cfg.cabRearSlopeEnd, cfg.cabFrontSlopeStart, ox, 0.145, true), stripeMat));
      }
      if (!cfg.isFastback && !cfg.isPickup) {
        bodyTilt.add(new THREE.Mesh(buildBodyRibbonGeometry(spec, cfg, widthBonus, 0.04, cfg.cabRearT - 0.01, ox, 0.145, false), stripeMat));
      }
    });
  } else if (cfg.hasRacingStripes === 'stinger') {
    const stingerMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.28, metalness: 0.35 });
    bodyTilt.add(new THREE.Mesh(buildBodyRibbonGeometry(spec, cfg, widthBonus, cfg.cabFrontT + 0.03, 0.86, 0, 0.36, false), stingerMat));
  }
  if (spec.id === 'veilside-nissan-z-rz34') {
    // Signature Han's VeilSide RZ34 black center hood panel!
    bodyTilt.add(new THREE.Mesh(buildBodyRibbonGeometry(spec, cfg, widthBonus, cfg.cabFrontT + 0.005, 0.95, 0, 0.96, false), carbonMat));
  }

  // Classic full-length chrome belt spear molding (Impala '64, Chevelle '67, El Camino '70)
  if (spec.id === 'chevrolet-impala-ss-64' || spec.id === 'chevelle-ss-396-67' || spec.id === 'el-camino-ss-454-70') {
    [-1, 1].forEach((side) => {
      const spear = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, dna.length * 0.90), chromeMat);
      spear.position.set(side * (midS.shoulderW + 0.008), midS.beltY - 0.095, 0);
      bodyTilt.add(spear);
    });
  }

  // Classic fender shark gills (Camaro '69, Corvette C2/C3, SLS AMG!)
  if (
    spec.id === 'chevrolet-camaro-ss-69' ||
    cfg.isCorvetteC2 ||
    cfg.isCorvetteC3 ||
    cfg.isSLS
  ) {
    [-1, 1].forEach((side) => {
      const gillZ = spec.id === 'chevrolet-camaro-ss-69' ? -halfWB + 0.56 : halfWB - 0.52;
      const gS = sampleStation(spec, clamp01((gillZ + halfL) / dna.length), widthBonus, cfg);
      const count = cfg.isSLS ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const gill = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, cfg.isSLS ? 0.028 : 0.14, cfg.isSLS ? 0.24 : 0.024),
          cfg.isSLS ? chromeMat : darkHousingMat,
        );
        gill.position.set(
          side * (gS.shoulderW + 0.006),
          gS.botY + (gS.beltY - gS.botY) * (cfg.isSLS ? 0.72 + i * 0.09 : 0.56),
          gillZ + i * (cfg.isSLS ? 0.0 : 0.075),
        );
        gill.rotation.x = cfg.isSLS ? 0 : 0.22;
        bodyTilt.add(gill);
      }
    });
  }

  // Police white door band contrast
  if (options?.isPolice) {
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.30, metalness: 0.25 });
    const doorBand = new THREE.Mesh(
      new THREE.BoxGeometry(midS.shoulderW * 2.02, (midS.beltY - midS.botY) * 0.72, dna.cabinLength * 0.86),
      stripeMat,
    );
    doorBand.position.set(0, (midS.beltY + midS.botY) * 0.48, dna.cabinOffsetZ);
    bodyTilt.add(doorBand);
  }

  // 7. Sculpted Flush Hinged Doors (mirrors perched cleanly at A-pillar beltline corner + slim handles)
  const doorLen = Math.min(1.16, dna.cabinLength * 0.52);
  const doorH = (midS.beltY - midS.botY) * 0.62;
  const makeDoor = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    const dS = sampleStation(spec, clamp01(cfg.cabFrontSlopeEnd - 0.045), widthBonus, cfg);
    const pivotY = (dS.beltY + dS.botY) * 0.54;
    pivot.position.set(side * (dS.shoulderW + 0.006), pivotY, dS.z);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.022, 0.15),
      cfg.hasChromeBumpers ? chromeMat : blackTrimMat,
    );
    handle.position.set(side * 0.01, doorH * 0.34, -doorLen * 0.72);
    pivot.add(handle);

    // Sculpted side mirror mounted accurately at base of A-pillar on the door shoulder!
    const mirrorBaseY = dS.beltY - pivotY + 0.022;
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.036), blackTrimMat);
    stalk.position.set(side * 0.042, mirrorBaseY, -0.06);
    stalk.rotation.z = side * 0.30;
    const mirrorCapGeo = new THREE.CapsuleGeometry(0.034, 0.085, 6, 12);
    mirrorCapGeo.rotateZ(Math.PI / 2);
    const mirrorCap = new THREE.Mesh(mirrorCapGeo, cfg.isTwoToneTop ? carbonMat : paintMat);
    mirrorCap.scale.set(1.0, 0.85, 1.35);
    mirrorCap.position.set(side * 0.115, mirrorBaseY + 0.032, -0.075);
    pivot.add(stalk, mirrorCap);

    const shut = new THREE.Mesh(new THREE.BoxGeometry(0.006, doorH * 0.92, 0.009), darkHousingMat);
    shut.position.set(side * 0.003, 0, -doorLen * 0.94);
    pivot.add(shut);
    bodyTilt.add(pivot);
    return pivot;
  };
  const doorLeftPivot = makeDoor(1);
  const doorRightPivot = makeDoor(-1);

  // 8. Front Bumpers (Chrome Classics / Split Bumperettes / Tucked Carbon Aero Splitter + Canards!)
  const baseSplitterY = noseEndS.botY + 0.015;
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(noseEndS.lowerW * 1.98, 0.034, 0.18),
    cfg.hasChromeBumpers ? chromeMat : blackTrimMat,
  );
  splitter.position.set(0, baseSplitterY, halfL - 0.02);
  bodyTilt.add(splitter);

  if (cfg.hasChromeBumpers) {
    if (cfg.hasSplitBumper) {
      [-1, 1].forEach((side) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(noseEndS.shoulderW * 0.58, 0.095, 0.11), chromeMat);
        b.position.set(side * (noseEndS.shoulderW * 0.66), noseEndS.botY + 0.16, noseFrontZ + 0.01);
        bodyTilt.add(b);
      });
    } else {
      const fb = new THREE.Mesh(new THREE.BoxGeometry(noseEndS.shoulderW * 1.98, 0.115, 0.12), chromeMat);
      fb.position.set(0, noseEndS.botY + 0.15, noseFrontZ + 0.01);
      bodyTilt.add(fb);
    }
    const rb = new THREE.Mesh(new THREE.BoxGeometry(rearS.shoulderW * 1.98, 0.115, 0.12), chromeMat);
    rb.position.set(0, rearS.botY + 0.16, tailRearZ - 0.01);
    bodyTilt.add(rb);
  }

  // VeilSide RZ34 / Shotgun front bumper aero canards
  if (spec.id === 'veilside-nissan-z-rz34' || spec.id === 'shotgun-67-mustang') {
    [-1, 1].forEach((side) => {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.22), carbonMat);
      canard.position.set(side * (noseEndS.shoulderW * 0.90), noseEndS.botY + 0.14, halfL - 0.02);
      canard.rotation.z = side * 0.25;
      bodyTilt.add(canard);
    });
  }

  // Side rocker skirts between wheels
  const skirtLen = dna.wheelBase - dna.wheelRadius * 2.16;
  if (skirtLen > 0.65) {
    [-1, 1].forEach((side) => {
      const skirt = new THREE.Mesh(
        new THREE.BoxGeometry(0.082, 0.052, skirtLen),
        cfg.hasChromeBumpers ? chromeMat : spec.id === 'porsche-taycan-cross-turismo' ? blackTrimMat : carbonMat,
      );
      skirt.position.set(side * (midS.lowerW + 0.008), midS.botY + 0.018, 0);
      bodyTilt.add(skirt);
    });
  }

  // Multi-Fin Rear Aero Diffuser
  const diffW = rearS.lowerW * 1.92;
  const diffH = 0.18;
  const diffY = rearS.botY + diffH * 0.48;
  const diffPanel = new THREE.Mesh(new THREE.BoxGeometry(diffW, diffH, 0.15), darkHousingMat);
  diffPanel.position.set(0, diffY, -halfL - 0.018);
  bodyTilt.add(diffPanel);
  const finCount = cfg.hasChromeBumpers ? 0 : 6;
  for (let i = 0; i < finCount; i++) {
    const fx = -diffW * 0.36 + (i / (finCount - 1)) * (diffW * 0.72);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, diffH * 0.88, 0.18), carbonMat);
    fin.position.set(fx, diffY, -halfL - 0.055);
    bodyTilt.add(fin);
  }

  // 9. Brand-Authentic 3D Recessed Front Grille & Intake Mouths (with Honeycomb Mesh Texture!)
  const grilleW = noseEndS.shoulderW * (spec.id === 'mercedes-sls-amg-electric' ? 1.24 : 1.08);
  const grilleH = Math.min(0.24, (noseEndS.beltY - noseEndS.botY) * 0.56);
  const grilleY = noseEndS.botY + (noseEndS.beltY - noseEndS.botY) * 0.42;
  const grilleZ = noseFrontZ - 0.008;

  if (spec.id === 'porsche-taycan-cross-turismo') {
    // Smooth EV nose: low wide splitter intake + vertical dark air curtains below headlamps!
    const lowMouth = new THREE.Mesh(new THREE.BoxGeometry(noseEndS.shoulderW * 1.32, 0.12, 0.06), grilleMeshMat);
    lowMouth.position.set(0, noseEndS.botY + 0.12, grilleZ);
    bodyTilt.add(lowMouth);
    [-1, 1].forEach((side) => {
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.06), darkHousingMat);
      curtain.position.set(side * (noseEndS.shoulderW * 0.66), noseEndS.botY + 0.24, grilleZ - 0.01);
      bodyTilt.add(curtain);
    });
  } else if (spec.id === 'mercedes-sls-amg-electric') {
    // Wide rounded low AMG mouth + bold center chrome wing bar & star emblem!
    const frame = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH * 0.96, 0.065), grilleMeshMat);
    frame.position.set(0, grilleY - 0.01, grilleZ);
    const wingBar = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.98, 0.032, 0.08), chromeMat);
    wingBar.position.set(0, grilleY - 0.01, grilleZ + 0.006);
    const star = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 22), chromeMat);
    star.position.set(0, grilleY - 0.01, grilleZ + 0.042);
    bodyTilt.add(frame, wingBar, star);
  } else if (spec.id === 'bmw-i4-m50-xdrive') {
    // Tall signature BMW double-kidney vertical grille with silver surround
    [-grilleW * 0.22, grilleW * 0.22].forEach((ox) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.36, grilleH * 1.48, 0.055), chromeMat);
      frame.position.set(ox, grilleY + 0.02, grilleZ);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.31, grilleH * 1.32, 0.066), darkHousingMat);
      inner.position.set(ox, grilleY + 0.02, grilleZ + 0.004);
      bodyTilt.add(frame, inner);
    });
  } else if (spec.id === 'audi-rs5-avant-2027') {
    // Massive wide Singleframe honeycomb mesh grille + quad chrome ring emblem
    const surround = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 1.06, grilleH * 1.24, 0.05), blackTrimMat);
    surround.position.set(0, grilleY + 0.01, grilleZ);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.98, grilleH * 1.12, 0.062), grilleMeshMat);
    inner.position.set(0, grilleY + 0.01, grilleZ + 0.005);
    bodyTilt.add(surround, inner);
    for (let r = 0; r < 4; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 16), chromeMat);
      ring.position.set(-0.075 + r * 0.05, grilleY + grilleH * 0.32, grilleZ + 0.04);
      bodyTilt.add(ring);
    }
  } else if (dna.grille === 'slat_chrome' || dna.grille === 'panamericana') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH, 0.055), grilleMeshMat);
    frame.position.set(0, grilleY + 0.01, grilleZ);
    bodyTilt.add(frame);
    if (dna.grille === 'panamericana') {
      // Mercedes diamond-pin horizontal chrome bar + star
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.96, 0.026, 0.068), chromeMat);
      hBar.position.set(0, grilleY + 0.01, grilleZ + 0.006);
      const star = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 8, 20), chromeMat);
      star.position.set(0, grilleY + 0.01, grilleZ + 0.038);
      bodyTilt.add(hBar, star);
    } else {
      // Classic horizontal twin chrome bars (Chevelle, Impala, El Camino, Camaro '69)
      [-0.04, 0.04].forEach((oy) => {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 0.98, 0.018, 0.07), chromeMat);
        hBar.position.set(0, grilleY + 0.01 + oy, grilleZ + 0.006);
        bodyTilt.add(hBar);
      });
    }
  } else {
    // Shotgun Mustang, VeilSide Z, Camaro '70/'79, Falcon XB GT deep honeycomb grille mouth
    const frame = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH * 1.08, 0.06), grilleMeshMat);
    frame.position.set(0, grilleY, grilleZ);
    bodyTilt.add(frame);
    if (spec.id === 'shotgun-67-mustang' || spec.id === 'chevrolet-camaro-z28-70') {
      const lipTrim = new THREE.Mesh(new THREE.BoxGeometry(grilleW * 1.04, 0.022, 0.072), spec.id === 'chevrolet-camaro-z28-70' ? chromeMat : blackTrimMat);
      lipTrim.position.set(0, grilleY + grilleH * 0.54, grilleZ + 0.004);
      const botTrim = lipTrim.clone();
      botTrim.position.y = grilleY - grilleH * 0.54;
      bodyTilt.add(lipTrim, botTrim);
    }
  }

  // Lower corner side intake ducts
  if (spec.id !== 'porsche-taycan-cross-turismo') {
    [-1, 1].forEach((side) => {
      const duct = new THREE.Mesh(new THREE.BoxGeometry(noseEndS.shoulderW * 0.30, grilleH * 0.72, 0.055), grilleMeshMat);
      duct.position.set(side * (noseEndS.shoulderW * 0.68), grilleY - 0.02, grilleZ - 0.012);
      bodyTilt.add(duct);
    });
  }

  // 10. Multi-Part Smoked-Housing Headlights (flush on curved front nose, always clearly visible!)
  const hlY = noseEndS.botY + (noseEndS.beltY - noseEndS.botY) * (spec.id === 'mercedes-sls-amg-electric' ? 0.76 : 0.66);
  const hlX = noseEndS.shoulderW * 0.60;
  const hlZ = noseFrontZ - 0.022;
  [-1, 1].forEach((side) => {
    if (dna.headlight === 'round_halo') {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.108, 0.11, 22), darkHousingMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * hlX, hlY, hlZ - 0.012);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.013, 10, 22), headlightMat);
      halo.position.set(side * hlX, hlY, hlZ + 0.044);
      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), headlightMat);
      proj.position.set(side * hlX, hlY, hlZ + 0.032);
      bodyTilt.add(pod, halo, proj);
    } else if (spec.id === 'porsche-taycan-cross-turismo') {
      // Iconic Porsche 4-point matrix LED cluster!
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.06), darkHousingMat);
      house.position.set(side * hlX, hlY + 0.02, hlZ - 0.01);
      bodyTilt.add(house);
      [
        [-0.07, 0.025], [0.07, 0.025], [-0.07, -0.025], [0.07, -0.025],
      ].forEach(([dx, dy]) => {
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.072), headlightMat);
        dot.position.set(side * (hlX + dx), hlY + 0.02 + dy, hlZ - 0.006);
        bodyTilt.add(dot);
      });
    } else if (dna.headlight === 'quad_led') {
      // Classic quad round chrome-ringed headlamps (Impala '64, Chevelle '67, El Camino '70, Falcon '69)
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.058), darkHousingMat);
      house.position.set(side * hlX, hlY, hlZ);
      bodyTilt.add(house);
      [-0.092, 0.092].forEach((ox) => {
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.012, 8, 18), cfg.hasChromeBumpers ? chromeMat : darkHousingMat);
        bezel.position.set(side * (hlX + ox), hlY, hlZ + 0.028);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.062, 16), headlightMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(side * (hlX + ox), hlY, hlZ + 0.012);
        bodyTilt.add(bezel, lamp);
      });
    } else {
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.088, 0.06), darkHousingMat);
      house.position.set(side * hlX, hlY, hlZ);
      house.rotation.z = side * (dna.headlight === 'angel_bar' || dna.headlight === 'hex_laser' ? 0.09 : 0.04);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.072), headlightMat);
      led.position.set(side * hlX, hlY + 0.014, hlZ + 0.008);
      led.rotation.z = house.rotation.z;
      bodyTilt.add(house, led);
    }
  });

  // 11. Smoked Rear Taillight Clusters + License Plate Recess
  const tlY = rearS.botY + (rearS.beltY - rearS.botY) * 0.72;
  const tlX = rearS.shoulderW * 0.62;
  const tlZ = tailRearZ + 0.008;

  const plateRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.15, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.72 }),
  );
  plateRecess.position.set(0, rearS.botY + (rearS.beltY - rearS.botY) * 0.44, tlZ);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.11, 0.042),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48 }),
  );
  plate.position.set(0, rearS.botY + (rearS.beltY - rearS.botY) * 0.44, tlZ - 0.003);
  bodyTilt.add(plateRecess, plate);

  if (spec.id === 'chevrolet-impala-ss-64') {
    // Iconic 1964 Impala TRIPLE round taillights per side!
    [-1, 1].forEach((side) => {
      [0, 0.145, 0.29].forEach((ox) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 18), taillightMat);
        ring.position.set(side * (tlX - ox * 0.92), tlY, tlZ - 0.012);
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 6, 18), chromeMat);
        bezel.position.set(side * (tlX - ox * 0.92), tlY, tlZ - 0.010);
        bodyTilt.add(ring, bezel);
      });
    });
  } else if (dna.taillight === 'full_bar' || dna.taillight === 'arc_strip') {
    const house = new THREE.Mesh(new THREE.BoxGeometry(rearS.shoulderW * 1.66, 0.10, 0.05), darkHousingMat);
    house.position.set(0, tlY, tlZ);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(rearS.shoulderW * 1.56, 0.042, 0.062), taillightMat);
    bar.position.set(0, tlY, tlZ - 0.006);
    bodyTilt.add(house, bar);
  } else if (dna.taillight === 'quad_round' || dna.taillight === 'twin_round') {
    [-1, 1].forEach((side) => {
      [0, 0.17].forEach((ox) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.018, 10, 20), taillightMat);
        r.position.set(side * (tlX - ox), tlY, tlZ - 0.012);
        bodyTilt.add(r);
      });
    });
  } else if (dna.taillight === 'triple_slash') {
    [-1, 1].forEach((side) => {
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.125, 0.05), darkHousingMat);
      house.position.set(side * tlX, tlY, tlZ);
      bodyTilt.add(house);
      [-0.09, 0, 0.09].forEach((ox) => {
        const sBar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.098, 0.062), taillightMat);
        sBar.position.set(side * (tlX + ox), tlY, tlZ - 0.006);
        bodyTilt.add(sBar);
      });
    });
  } else {
    [-1, 1].forEach((side) => {
      const house = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.05), darkHousingMat);
      house.position.set(side * tlX, tlY, tlZ);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.042, 0.062), taillightMat);
      bar.position.set(side * tlX, tlY, tlZ - 0.006);
      bodyTilt.add(house, bar);
    });
  }

  // 12. Exhaust Tips (Side-pipe tubes on Sting Ray & Shotgun! Clean EV diffuser on Taycan/i4/SLS!)
  const isEV =
    spec.id === 'porsche-taycan-cross-turismo' ||
    spec.id === 'bmw-i4-m50-xdrive' ||
    spec.id === 'mercedes-sls-amg-electric';
  if (!isEV) {
    if (cfg.hasSidePipes && spec.id === 'corvette-stingray-67') {
      [-1, 1].forEach((side) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, dna.wheelBase * 0.72, 16), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(side * (midS.lowerW + 0.048), midS.botY + 0.045, 0);
        bodyTilt.add(pipe);
      });
    } else if (dna.exhaust === 'side_exit') {
      [-1, 1].forEach((side) => {
        [-0.11, 0.11].forEach((oz) => {
          const tip = buildExhaustTip(0.044, chromeMat);
          tip.rotation.y = Math.PI / 2;
          tip.position.set(side * (midS.lowerW + 0.026), midS.botY + 0.06, -0.58 + oz);
          bodyTilt.add(tip);
        });
      });
    } else {
      [-1, 1].forEach((side) => {
        const tip = buildExhaustTip(spec.id === 'audi-rs5-avant-2027' ? 0.064 : 0.052, chromeMat);
        tip.position.set(side * (rearS.lowerW * 0.62), diffY, tailRearZ - 0.01);
        bodyTilt.add(tip);
        if (dna.exhaust === 'quad_dual' || (dna.exhaust === 'quad_oval' && spec.id !== 'audi-rs5-avant-2027')) {
          const tip2 = buildExhaustTip(0.048, chromeMat);
          tip2.position.set(side * (rearS.lowerW * 0.62 - 0.13), diffY, tailRearZ - 0.01);
          bodyTilt.add(tip2);
        }
      });
    }
  }

  // 13. Beveled Aerodynamic Hood Cowl Scoop + Hood Pins / Seated Wagon Roof Rails / Rear Louvers
  if (dna.hasHoodScoop) {
    const scS = sampleStation(spec, 0.73, widthBonus, cfg);
    const cowlShape = new THREE.Shape();
    cowlShape.moveTo(-0.38, 0);
    cowlShape.lineTo(0.38, 0);
    cowlShape.lineTo(0.34, 0.048);
    cowlShape.lineTo(-0.22, 0.062);
    cowlShape.closePath();
    const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.022,
      bevelSegments: 3,
    });
    cowlGeo.rotateY(Math.PI / 2);
    cowlGeo.translate(-0.23, 0, 0);
    const scoop = new THREE.Mesh(
      cowlGeo,
      cfg.isCorvetteC2 || cfg.isCorvetteC3 ? paintMat : blackTrimMat,
    );
    scoop.position.set(0, scS.hoodY + scS.crown * 0.58 - 0.01, scS.z);
    bodyTilt.add(scoop);

    if (spec.id === 'shotgun-67-mustang' || spec.id === 'ford-falcon-xb-gt-69') {
      const pinS = sampleStation(spec, 0.90, widthBonus, cfg);
      [-0.36, 0.36].forEach((px) => {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 12), chromeMat);
        pin.position.set(px, pinS.hoodY + pinS.crown * 0.6 + 0.022, pinS.z);
        bodyTilt.add(pin);
      });
    }
  }

  if (dna.hasRoofRails) {
    const r0 = sampleStation(spec, cfg.cabRearSlopeEnd + 0.02, widthBonus, cfg);
    const r1 = sampleStation(spec, cfg.cabFrontSlopeStart - 0.02, widthBonus, cfg);
    const railLen = Math.max(0.6, r1.z - r0.z);
    const railMidZ = (r0.z + r1.z) * 0.5;
    const railY = Math.min(r0.roofY, r1.roofY) + 0.026;
    const railX = Math.min(r0.roofW, r1.roofW) * 0.78;
    [-railX, railX].forEach((ox) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.030, railLen), blackTrimMat);
      rail.position.set(ox, railY, railMidZ);
      bodyTilt.add(rail);
    });
  }

  if (dna.hasRearLouvers) {
    for (let i = 0; i < 5; i++) {
      const lt = clamp01(cfg.cabRearSlopeEnd - 0.03 - i * 0.036);
      const lS = sampleStation(spec, lt, widthBonus, cfg);
      const lv = new THREE.Mesh(new THREE.BoxGeometry(lS.roofW * 1.48, 0.018, 0.105), blackTrimMat);
      lv.position.set(0, lS.roofY + 0.028, lS.z);
      lv.rotation.x = -0.22;
      bodyTilt.add(lv);
    }
  }

  // 14. Rear Spoiler / Wagon Hatch Roof Wing / Pedestal Carbon GT Wing
  const spoilerIdx =
    customization?.spoilerIndex ??
    (dna.defaultSpoiler === 'none' ? 0 : dna.defaultSpoiler === 'lip' ? 1 : dna.defaultSpoiler === 'gt' ? 2 : 3);
  if (spoilerIdx > 0 && !cfg.isPickup) {
    if (cfg.isWagon) {
      // Sleek hatch-top wagon spoiler cleanly aligned with Taycan/RS5 roofline!
      const roofEdgeS = sampleStation(spec, cfg.cabRearSlopeEnd - 0.01, widthBonus, cfg);
      const wingW = roofEdgeS.roofW * 1.92;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.030, 0.20), blackTrimMat);
      blade.position.set(0, roofEdgeS.roofY + 0.022, roofEdgeS.z - 0.08);
      blade.rotation.x = 0.16;
      bodyTilt.add(blade);
    } else {
      const wingS = sampleStation(spec, 0.04, widthBonus, cfg);
      const deckY = wingS.beltY;
      const wingW = wingS.shoulderW * (spoilerIdx === 1 ? 1.76 : 1.98);
      const wingY = deckY + (spoilerIdx === 1 ? 0.048 : spoilerIdx === 2 ? 0.20 : 0.29);
      const wingZ = -halfL + 0.16;
      const wingMat = spoilerIdx === 1 ? paintMat : blackTrimMat;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.028, spoilerIdx === 1 ? 0.12 : 0.23), wingMat);
      blade.position.set(0, wingY, wingZ);
      blade.rotation.x = spoilerIdx >= 2 ? 0.07 : 0.24;
      bodyTilt.add(blade);
      if (spoilerIdx >= 2) {
        [-wingW * 0.28, wingW * 0.28].forEach((sx) => {
          const strutH = wingY - deckY + 0.06;
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.030, strutH, 0.10), blackTrimMat);
          strut.position.set(sx, deckY + strutH * 0.5 - 0.03, wingZ + 0.02);
          strut.rotation.x = -0.18;
          bodyTilt.add(strut);
        });
        [-wingW * 0.5, wingW * 0.5].forEach((ex) => {
          const ep = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.26), wingMat);
          ep.position.set(ex, wingY - 0.01, wingZ);
          bodyTilt.add(ep);
        });
      }
    }
  }

  // Police Lightbar & Taxi / Street Cleaner beacons
  let policeRedMat: THREE.MeshStandardMaterial | undefined;
  let policeBlueMat: THREE.MeshStandardMaterial | undefined;
  if (options?.isPolice) {
    const pS = sampleStation(spec, 0.50, widthBonus, cfg);
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.24), blackTrimMat);
    barBase.position.set(0, pS.roofY + pS.crown + 0.05, pS.z);
    bodyTilt.add(barBase);
    policeRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.4, roughness: 0.2 });
    policeBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.4, roughness: 0.2 });
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.20), policeRedMat);
    redPod.position.set(0.30, pS.roofY + pS.crown + 0.11, pS.z);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.20), policeBlueMat);
    bluePod.position.set(-0.30, pS.roofY + pS.crown + 0.11, pS.z);
    bodyTilt.add(redPod, bluePod);
  }

  let beaconMat: THREE.MeshStandardMaterial | undefined;
  if (options?.isTaxi) {
    const tS = sampleStation(spec, 0.48, widthBonus, cfg);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.24), darkHousingMat);
    base.position.set(0, tS.roofY + tS.crown + 0.04, tS.z);
    beaconMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.0, roughness: 0.25 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.16, 0.18), beaconMat);
    sign.position.set(0, tS.roofY + tS.crown + 0.14, tS.z);
    bodyTilt.add(base, sign);
  } else if (options?.isStreetCleaner) {
    const cS = sampleStation(spec, 0.50, widthBonus, cfg);
    beaconMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 2.0, roughness: 0.2 });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 12), beaconMat);
    dome.position.set(0, cS.roofY + cS.crown + 0.12, cS.z);
    bodyTilt.add(dome);
  }

  // Visual Damage Overlays
  const dentMat = new THREE.MeshStandardMaterial({
    color: 0x1e2128,
    roughness: 0.88,
    metalness: 0.22,
    transparent: true,
    opacity: 0.0,
  });
  const frontDent = new THREE.Mesh(new THREE.BoxGeometry(noseEndS.shoulderW * 1.45, 0.22, 0.09), dentMat.clone());
  frontDent.position.set(0, noseEndS.botY + 0.24, noseFrontZ);
  frontDent.visible = false;
  const rearDent = new THREE.Mesh(new THREE.BoxGeometry(rearS.shoulderW * 1.45, 0.22, 0.09), dentMat.clone());
  rearDent.position.set(0, rearS.botY + 0.24, tailRearZ);
  rearDent.visible = false;
  const hoodS = sampleStation(spec, 0.72, widthBonus, cfg);
  const hoodDent = new THREE.Mesh(new THREE.BoxGeometry(hoodS.shoulderW * 0.95, 0.04, 0.82), dentMat.clone());
  hoodDent.position.set(0, hoodS.hoodY + 0.04, hoodS.z);
  hoodDent.visible = false;
  const trunkS = sampleStation(spec, 0.14, widthBonus, cfg);
  const trunkDent = new THREE.Mesh(new THREE.BoxGeometry(trunkS.shoulderW * 0.92, 0.04, 0.54), dentMat.clone());
  trunkDent.position.set(0, trunkS.beltY + 0.03, trunkS.z);
  trunkDent.visible = false;
  const sideLen = Math.max(1.2, dna.cabinLength * 0.68);
  const leftDent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, sideLen), dentMat.clone());
  leftDent.position.set(midS.shoulderW + 0.015, midS.botY + 0.34, 0);
  leftDent.visible = false;
  const rightDent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, sideLen), dentMat.clone());
  rightDent.position.set(-midS.shoulderW - 0.015, midS.botY + 0.34, 0);
  rightDent.visible = false;
  bodyTilt.add(frontDent, rearDent, hoodDent, trunkDent, leftDent, rightDent);

  const baseDiffY = diffPanel.position.y;

  // Hazard blinker amber lights
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
    roughness: 0.25,
  });
  const hazGroup = new THREE.Group();
  hazGroup.visible = false;
  [-1, 1].forEach((side) => {
    const hf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.06), hazardMat);
    hf.position.set(side * (noseEndS.shoulderW * 0.78), hlY - 0.075, hlZ + 0.016);
    const hr = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.06), hazardMat);
    hr.position.set(side * (rearS.shoulderW * 0.76), tlY - 0.075, tlZ - 0.016);
    hazGroup.add(hf, hr);
  });
  bodyTilt.add(hazGroup);

  // 15. Four High-Poly Multi-Piece Wheels grounded cleanly at y = 0
  const chosenWheelStyle =
    customization !== undefined
      ? WHEEL_OPTIONS[Math.max(0, Math.min(WHEEL_OPTIONS.length - 1, customization.wheelIndex))].id
      : dna.wheelStyle;
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  [
    { x: halfTW, z: halfWB, front: true },
    { x: -halfTW, z: halfWB, front: true },
    { x: halfTW, z: -halfWB, front: false },
    { x: -halfTW, z: -halfWB, front: false },
  ].forEach((pos) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(pos.x, dna.wheelRadius, pos.z);
    const wMesh = buildWheelMesh(
      dna.wheelRadius,
      dna.wheelWidth,
      dna.rimColor,
      dna.caliperColor,
      chosenWheelStyle,
      cfg.hasWhitewall,
      lowDetail,
    );
    steerPivot.add(wMesh);
    group.add(steerPivot);
    wheels.push(wMesh);
    if (pos.front) frontSteerPivots.push(steerPivot);
  });

  let headlightsBrokenState = false;
  let taillightsBrokenState = false;

  const setNightLights = (on: boolean, braking: boolean) => {
    headlightMat.emissiveIntensity = headlightsBrokenState ? 0.06 : on ? 2.5 : 0.65;
    headlightMat.color.setHex(headlightsBrokenState ? 0x334155 : 0xf8fafc);
    taillightMat.emissiveIntensity = taillightsBrokenState ? 0.08 : braking ? 2.8 : on ? 1.7 : 0.55;
    taillightMat.color.setHex(taillightsBrokenState ? 0x450a0a : 0xdc2626);
  };

  const setHazards = (on: boolean) => {
    hazGroup.visible = on;
    hazardMat.emissiveIntensity = on ? 3.2 : 0;
  };

  const applyDamage = (dmg: VehicleDamageState) => {
    headlightsBrokenState = dmg.headlightsBroken;
    taillightsBrokenState = dmg.taillightsBroken;

    const fb = dmg.frontBumper / 100;
    splitter.rotation.z = fb * 0.14;
    splitter.rotation.x = fb * 0.10;
    splitter.position.y = baseSplitterY - fb * 0.05;
    frontDent.visible = fb > 0.06;
    (frontDent.material as THREE.MeshStandardMaterial).opacity = Math.min(0.88, fb * 1.15);
    frontDent.rotation.z = -fb * 0.08;

    const rb = dmg.rearBumper / 100;
    diffPanel.rotation.z = -rb * 0.13;
    diffPanel.position.y = baseDiffY - rb * 0.05;
    rearDent.visible = rb > 0.06;
    (rearDent.material as THREE.MeshStandardMaterial).opacity = Math.min(0.88, rb * 1.15);
    rearDent.rotation.z = rb * 0.07;

    const hd = dmg.hood / 100;
    hoodDent.visible = hd > 0.06;
    (hoodDent.material as THREE.MeshStandardMaterial).opacity = Math.min(0.85, hd * 1.2);
    hoodDent.rotation.x = hd * 0.09;

    const tr = dmg.trunk / 100;
    trunkDent.visible = tr > 0.06;
    (trunkDent.material as THREE.MeshStandardMaterial).opacity = Math.min(0.85, tr * 1.2);
    trunkDent.rotation.x = -tr * 0.09;

    const ls = dmg.leftSide / 100;
    leftDent.visible = ls > 0.06;
    (leftDent.material as THREE.MeshStandardMaterial).opacity = Math.min(0.82, ls * 1.15);
    doorLeftPivot.rotation.z = ls * 0.05;

    const rs = dmg.rightSide / 100;
    rightDent.visible = rs > 0.06;
    (rightDent.material as THREE.MeshStandardMaterial).opacity = Math.min(0.82, rs * 1.15);
    doorRightPivot.rotation.z = -rs * 0.05;

    const sc = dmg.scratches / 100;
    paintMat.roughness = 0.17 + sc * 0.34;
    paintMat.clearcoatRoughness = 0.045 + sc * 0.32;
  };

  return {
    group,
    bodyTilt,
    wheels,
    frontSteerPivots,
    doorLeftPivot,
    doorRightPivot,
    headlightMats: [headlightMat],
    taillightMats: [taillightMat],
    paintMat,
    policeRedMat,
    policeBlueMat,
    beaconMat,
    setNightLights,
    setHazards,
    applyDamage,
  };
}

/**
 * Original non-car City Bus model for public transit traffic.
 */
export function buildCityBusModel(): BuiltVehicle {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);
  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0x059669, roughness: 0.32, metalness: 0.2, clearcoat: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x080d16, roughness: 0.08, metalness: 0.55, clearcoat: 1.0 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.8 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.6 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.35, 9.6), paintMat);
  hull.position.set(0, 1.58, 0);
  hull.castShadow = true;
  bodyTilt.add(hull);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.28, 9.4), trimMat);
  roof.position.set(0, 2.86, 0);
  bodyTilt.add(roof);

  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.60, 0.92, 8.6), glassMat);
  windows.position.set(0, 2.02, 0.1);
  bodyTilt.add(windows);

  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.1), hlMat);
  hlL.position.set(0.85, 0.85, 4.82);
  const hlR = hlL.clone(); hlR.position.x = -0.85;
  bodyTilt.add(hlL, hlR);

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.1), tlMat);
  tlL.position.set(0.85, 0.95, -4.82);
  const tlR = tlL.clone(); tlR.position.x = -0.85;
  bodyTilt.add(tlL, tlR);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  [-1.18, 1.18].forEach((x) => {
    [-3.0, 3.0].forEach((z) => {
      const p = new THREE.Group();
      p.position.set(x, 0.50, z);
      const w = buildWheelMesh(0.50, 0.34, '#94a3b8', '#1f2937', 'spoke5', false, true);
      p.add(w);
      group.add(p);
      wheels.push(w);
      if (z > 0) frontSteerPivots.push(p);
    });
  });

  return {
    group, bodyTilt, wheels, frontSteerPivots,
    doorLeftPivot: new THREE.Group(), doorRightPivot: new THREE.Group(),
    headlightMats: [hlMat], taillightMats: [tlMat], paintMat,
    setNightLights: (on, br) => {
      hlMat.emissiveIntensity = on ? 2.2 : 0.4;
      tlMat.emissiveIntensity = br ? 2.5 : on ? 1.4 : 0.4;
    },
  };
}

/**
 * Original non-car Delivery Cargo Truck model for realistic traffic.
 */
export function buildDeliveryTruckModel(): BuiltVehicle {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);
  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0x3b82f6, roughness: 0.38, metalness: 0.25 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x080d16, roughness: 0.08, metalness: 0.55, clearcoat: 1.0 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.8 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.6 });

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.85, 2.2), paintMat);
  cab.position.set(0, 1.4, 2.6);
  cab.castShadow = true;
  bodyTilt.add(cab);

  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.72, 0.1), glassMat);
  wind.position.set(0, 1.82, 3.68);
  bodyTilt.add(wind);

  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.35, 5.2), boxMat);
  cargo.position.set(0, 1.72, -1.2);
  cargo.castShadow = true;
  bodyTilt.add(cargo);

  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), hlMat);
  hlL.position.set(0.75, 0.85, 3.72);
  const hlR = hlL.clone(); hlR.position.x = -0.75;
  bodyTilt.add(hlL, hlR);

  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), tlMat);
  tlL.position.set(0.8, 0.72, -3.82);
  const tlR = tlL.clone(); tlR.position.x = -0.8;
  bodyTilt.add(tlL, tlR);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  [-1.08, 1.08].forEach((x) => {
    [-2.2, 2.4].forEach((z) => {
      const p = new THREE.Group();
      p.position.set(x, 0.45, z);
      const w = buildWheelMesh(0.45, 0.30, '#cbd5e1', '#1f2937', 'rugged', false, true);
      p.add(w);
      group.add(p);
      wheels.push(w);
      if (z > 0) frontSteerPivots.push(p);
    });
  });

  return {
    group, bodyTilt, wheels, frontSteerPivots,
    doorLeftPivot: new THREE.Group(), doorRightPivot: new THREE.Group(),
    headlightMats: [hlMat], taillightMats: [tlMat], paintMat,
    setNightLights: (on, br) => {
      hlMat.emissiveIntensity = on ? 2.2 : 0.4;
      tlMat.emissiveIntensity = br ? 2.5 : on ? 1.4 : 0.4;
    },
  };
}

/**
 * Sport / Street Motorcycle model with rider silhouette for living traffic.
 */
export function buildMotorcycleModel(colorHex = '#ef4444'): BuiltVehicle {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 });
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 1.0 });
  const tlMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.7 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 1.35), darkMat);
  frame.position.set(0, 0.56, 0);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.72), paintMat);
  tank.position.set(0, 0.80, 0.16);
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.48), paintMat);
  fairing.position.set(0, 0.86, 0.60);
  fairing.rotation.x = -0.35;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.12, 0.65), darkMat);
  seat.position.set(0, 0.74, -0.40);
  const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 0.05), chromeMat);
  handlebar.position.set(0, 0.98, 0.48);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.15;
  exhaust.position.set(0.22, 0.46, -0.48);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.08), hlMat);
  hl.position.set(0, 0.86, 0.84);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.06), tlMat);
  tl.position.set(0, 0.76, -0.78);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const helmetMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.18, clearcoat: 1.0 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.24), jacketMat);
  torso.position.set(0, 1.08, -0.14);
  torso.rotation.x = 0.28;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), helmetMat);
  head.position.set(0, 1.46, 0.04);

  bodyTilt.add(frame, tank, fairing, seat, handlebar, exhaust, hl, tl, torso, head);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  [0.72, -0.70].forEach((z) => {
    const p = new THREE.Group();
    p.position.set(0, 0.34, z);
    const w = buildWheelMesh(0.34, 0.16, '#94a3b8', '#ef4444', 'spoke5', false, true);
    p.add(w);
    group.add(p);
    wheels.push(w);
    if (z > 0) frontSteerPivots.push(p);
  });

  return {
    group, bodyTilt, wheels, frontSteerPivots,
    doorLeftPivot: new THREE.Group(), doorRightPivot: new THREE.Group(),
    headlightMats: [hlMat], taillightMats: [tlMat], paintMat,
    setNightLights: (on, br) => {
      hlMat.emissiveIntensity = on ? 2.6 : 0.75;
      tlMat.emissiveIntensity = br ? 2.8 : on ? 1.5 : 0.55;
    },
  };
}

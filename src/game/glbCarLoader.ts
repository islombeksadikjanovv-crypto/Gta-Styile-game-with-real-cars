import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { VehicleSpec, VehicleCustomization } from './vehicles';
import type { BuiltVehicle } from './vehicleBuilder';
import type { VehicleDamageState } from './vehicleCollision';

export interface ManifestModelConfig {
  url: string;
  flipForward?: boolean;
  paintMaterialNames?: string[];
  preserveAuthorTexture?: boolean;
  envMapIntensity?: number;
  hideNodes?: string[];
}

export type ManifestEntry = string | ManifestModelConfig;

export interface ImportedGlbMeta {
  vehicleId: string;
  fileName: string;
  sizeBytes: number;
  importedAt: number;
  /** True if rotated 180° around Y to flip forward direction */
  flippedForward?: boolean;
  /** True when loaded from bundled /public/models/manifest.json */
  isBundled?: boolean;
  /** Preferred body paint material names inside the GLB */
  paintMaterialNames?: string[];
  /** Preserve original diffuse livery texture when default color is selected */
  preserveAuthorTexture?: boolean;
  envMapIntensity?: number;
  hideNodes?: string[];
}

const DB_NAME = 'sunset_horizon_glb_models_v1';
const STORE_NAME = 'models';

THREE.Cache.enabled = true;

let sharedLoader: GLTFLoader | null = null;

function getSharedGltfLoader(): GLTFLoader {
  if (sharedLoader) return sharedLoader;
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/gltf/');
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  sharedLoader = loader;
  return loader;
}

export function normalizeManifestEntry(entry: ManifestEntry): ManifestModelConfig {
  if (typeof entry === 'string') {
    return { url: entry, flipForward: false };
  }
  return entry;
}

function openGlbDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'vehicleId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveImportedGlb(
  vehicleId: string,
  fileName: string,
  buffer: ArrayBuffer,
  flippedForward = false,
): Promise<ImportedGlbMeta> {
  const meta: ImportedGlbMeta = {
    vehicleId,
    fileName,
    sizeBytes: buffer.byteLength,
    importedAt: Date.now(),
    flippedForward,
    isBundled: false,
  };
  const db = await openGlbDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ ...meta, buffer });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return meta;
}

export async function deleteImportedGlb(vehicleId: string): Promise<void> {
  const db = await openGlbDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(vehicleId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadAllImportedGlbs(): Promise<
  Array<{ meta: ImportedGlbMeta; buffer: ArrayBuffer }>
> {
  try {
    const db = await openGlbDb();
    const rows = await new Promise<Array<ImportedGlbMeta & { buffer: ArrayBuffer }>>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.map((r) => ({
      meta: {
        vehicleId: r.vehicleId,
        fileName: r.fileName,
        sizeBytes: r.sizeBytes,
        importedAt: r.importedAt,
        flippedForward: r.flippedForward,
        isBundled: false,
      },
      buffer: r.buffer,
    }));
  } catch {
    return [];
  }
}

export async function loadBundledGlbManifest(): Promise<Record<string, ManifestEntry>> {
  try {
    const res = await fetch('/models/manifest.json', { cache: 'no-store' });
    if (!res.ok) return {};
    const data = (await res.json()) as { models?: Record<string, ManifestEntry> };
    return data?.models ?? {};
  } catch {
    return {};
  }
}

/**
 * Parses a raw .glb/.gltf ArrayBuffer with Three.js GLTFLoader + local DRACOLoader.
 */
export function parseGlbArrayBuffer(buffer: ArrayBuffer): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    const loader = getSharedGltfLoader();
    loader.parse(
      buffer,
      '',
      (gltf) => resolve(gltf.scene),
      (err) => reject(err ?? new Error('Failed to parse GLB model')),
    );
  });
}

/**
 * Loads a .glb/.gltf file from a same-origin URL (e.g. /models/ferrari-458.glb).
 */
export function loadGlbFromUrl(url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    const loader = getSharedGltfLoader();
    loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (err) => reject(err ?? new Error(`Failed to load GLB from ${url}`)),
    );
  });
}

function hasAncestorInSet(obj: THREE.Object3D, set: Set<THREE.Object3D>): boolean {
  let cur = obj.parent;
  while (cur) {
    if (set.has(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

function isPaintCandidate(matName: string, meshName: string, hints?: string[]): boolean {
  if (hints && hints.length > 0) {
    return hints.some((h) => matName.toLowerCase() === h.toLowerCase());
  }
  const ml = matName.toLowerCase();
  if (/caliper|brake|tire|tyre|wheel|rim|glass|window|seat|interior|leather|carpet/.test(ml)) {
    return false;
  }
  if (/^(paint-0|body_color|car_paint|carpaint|bodypaint|exterior|chassis_paint)$/.test(ml)) {
    return true;
  }
  const combined = `${ml} ${meshName.toLowerCase()}`;
  return /(^|[_-])(paint|body_color|car_paint|carpaint|exterior|chassis_body)($|[_-])/.test(combined);
}

export interface WrapGlbOptions {
  flipForward?: boolean;
  paintMaterialNames?: string[];
  preserveAuthorTexture?: boolean;
  envMapIntensity?: number;
  hideNodes?: string[];
  lowDetail?: boolean;
}

/**
 * Normalizes any real-world/Sketchfab GLTF scene into our game's exact
 * BuiltVehicle contract: auto-rotated forward (+Z), uniformly scaled to target
 * length, centered on XZ, grounded flush at y = 0, wheels, paint & lights wired.
 */
export function wrapGlbAsBuiltVehicle(
  rawScene: THREE.Group,
  spec: VehicleSpec,
  customization?: VehicleCustomization,
  options?: WrapGlbOptions,
): { built: BuiltVehicle; measuredWidth: number; measuredLength: number; measuredHeight: number } {
  const clone = rawScene.clone(true);

  // Remove any known stray/unposed helper nodes before computing bounding boxes & grounding
  if (options?.hideNodes && options.hideNodes.length > 0) {
    const hideSet = new Set(options.hideNodes.map((n) => n.toLowerCase()));
    const toRemove: THREE.Object3D[] = [];
    clone.traverse((obj) => {
      if (obj !== clone && hideSet.has(obj.name.toLowerCase())) {
        toRemove.push(obj);
      }
    });
    for (const obj of toRemove) {
      obj.removeFromParent();
    }
  }

  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const innerPivot = new THREE.Group();
  innerPivot.add(clone);
  bodyTilt.add(innerPivot);

  clone.updateMatrixWorld(true);

  // Measure initial bounding box
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);

  // Auto-align longest horizontal dimension along +Z (game forward axis)
  if (rawSize.x > rawSize.z * 1.12) {
    innerPivot.rotation.y = Math.PI / 2;
  }
  if (options?.flipForward) {
    innerPivot.rotation.y += Math.PI;
  }
  innerPivot.updateMatrixWorld(true);

  // Re-measure after orientation fix & scale uniformly to match VehicleSpec length
  const orientBox = new THREE.Box3().setFromObject(innerPivot);
  const orientSize = new THREE.Vector3();
  orientBox.getSize(orientSize);
  const targetLen = spec.dna.length;
  const maxHoriz = Math.max(0.01, orientSize.z);
  const scale = targetLen / maxHoriz;
  innerPivot.scale.setScalar(scale);
  innerPivot.updateMatrixWorld(true);

  // Center X & Z at 0, place exact bottom of tires flush on y = 0
  const scaledBox = new THREE.Box3().setFromObject(innerPivot);
  const center = new THREE.Vector3();
  const finalSize = new THREE.Vector3();
  scaledBox.getCenter(center);
  scaledBox.getSize(finalSize);
  innerPivot.position.x -= center.x;
  innerPivot.position.z -= center.z;
  innerPivot.position.y -= scaledBox.min.y;

  // Pass 1: locate clean 4-corner wheel nodes first (avoids double-spinning parent + child)
  const exactWheelNodes: THREE.Object3D[] = [];
  const exactWheelSet = new Set<THREE.Object3D>();
  clone.traverse((obj) => {
    if (obj === clone) return;
    const nm = obj.name.toLowerCase();
    if (/^wheel[-_]?(fl|fr|rl|rr)([-_].*)?$/.test(nm) && !/motion|glass|emissive|brake|caliper/.test(nm)) {
      if (!hasAncestorInSet(obj, exactWheelSet)) {
        exactWheelNodes.push(obj);
        exactWheelSet.add(obj);
      }
    }
  });

  const wheels: THREE.Object3D[] = [];
  const wheelSet = new Set<THREE.Object3D>();
  const frontSteerPivots: THREE.Object3D[] = [];
  if (exactWheelNodes.length > 0) {
    for (const wn of exactWheelNodes) {
      wheels.push(wn);
      wheelSet.add(wn);
    }
  } else {
    clone.traverse((obj) => {
      if (obj === clone) return;
      const nm = obj.name.toLowerCase();
      if (
        /(wheel|tire|tyre|roue|front_l|front_r|rear_l|rear_r)/.test(nm) &&
        !/(brake|caliper|disc|rotor|nut|centre|center|steering|bone_|motion|glass|emissive)/.test(nm)
      ) {
        if ((obj.children.length > 0 || (obj as THREE.Mesh).isMesh) && !hasAncestorInSet(obj, wheelSet)) {
          wheels.push(obj);
          wheelSet.add(obj);
        }
      }
    });
  }

  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const paintMats: THREE.MeshPhysicalMaterial[] = [];
  const defaultColor = spec.defaultColor.toLowerCase();
  const requestedColor = customization?.paintColor?.toLowerCase();
  const isCustomTint = Boolean(requestedColor && requestedColor !== defaultColor);
  const envIntensity = options?.envMapIntensity ?? 1.15;
  const castShadows = !options?.lowDetail;

  clone.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = castShadows;
    mesh.receiveShadow = !options?.lowDetail;

    const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = origMats.map((m) => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      const mn = m.name.toLowerCase();
      const combined = `${mn} ${mesh.name.toLowerCase()}`;

      const isPaint = isPaintCandidate(m.name, mesh.name, options?.paintMaterialNames);
      const isHeadlight =
        !isPaint &&
        /(headlight|head_light|drl|front_light|projector_glass|lumire_blanche|ligt_blc)/.test(combined);
      const isTaillight =
        !isPaint &&
        /(taillight|tail_light|rear_light|stop_light|lumire_rouge|ligt_red|thirdlight|^tail$)/.test(combined);

      // In lowDetail traffic mode, avoid cloning static non-paint materials to save VRAM/shaders
      if (options?.lowDetail && !isPaint && !isHeadlight && !isTaillight) {
        return m;
      }

      if (isPaint) {
        let pm: THREE.MeshPhysicalMaterial;
        if (m instanceof THREE.MeshPhysicalMaterial) {
          pm = m.clone();
          pm.clearcoat = Math.max(pm.clearcoat ?? 0, 1.0);
          pm.clearcoatRoughness = Math.min(pm.clearcoatRoughness ?? 0.15, 0.08);
          pm.metalness = Math.max(0.42, pm.metalness);
          pm.roughness = Math.min(0.26, pm.roughness);
        } else {
          pm = new THREE.MeshPhysicalMaterial({
            name: m.name,
            color: m.color.clone(),
            metalness: Math.max(0.42, m.metalness),
            roughness: Math.min(0.26, m.roughness),
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            map: m.map,
            normalMap: m.normalMap,
            roughnessMap: m.roughnessMap,
            metalnessMap: m.metalnessMap,
          });
        }
        pm.envMapIntensity = envIntensity;
        if (pm.map && options?.preserveAuthorTexture && !isCustomTint) {
          pm.color.set(0xffffff);
        } else if (customization?.paintColor) {
          pm.color.set(customization.paintColor);
        }
        paintMats.push(pm);
        return pm;
      }

      const mClone = m.clone();
      // Avoid extra per-frame transmission render passes on car glass (e.g. KHR_materials_transmission)
      if (mClone instanceof THREE.MeshPhysicalMaterial && (mClone.transmission ?? 0) > 0) {
        mClone.transmission = 0;
        mClone.transparent = true;
        mClone.opacity = Math.min(0.42, Math.max(0.28, mClone.opacity));
        mClone.depthWrite = false;
        mClone.clearcoat = 1.0;
        mClone.roughness = 0.08;
      }
      // Fix opaque chalky glass exported from FBX2glTF (e.g. Ferrari Glass_Gray & Projector_Glass)
      if (/^(glass_gray|projector_glass)$/.test(mn)) {
        const glassMat = new THREE.MeshPhysicalMaterial({
          name: m.name,
          color: mn === 'glass_gray' ? 0x0b1220 : 0xdbeafe,
          transparent: true,
          opacity: mn === 'glass_gray' ? 0.36 : 0.42,
          metalness: 0.15,
          roughness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.35,
          depthWrite: false,
        });
        return glassMat;
      }
      if (/^taillight_glass$/.test(mn)) {
        mClone.color.set(0x991b1b);
        mClone.emissive.set(0xef4444);
        mClone.roughness = 0.18;
        mClone.metalness = 0.15;
        taillightMats.push(mClone);
        return mClone;
      }
      if (/^(metal_gray|metal_chrome)$/.test(mn)) {
        mClone.metalness = 0.90;
        mClone.roughness = mn === 'metal_chrome' ? 0.12 : 0.24;
        mClone.envMapIntensity = 1.25;
        return mClone;
      }
      if (/^(tires|tire)$/.test(mn)) {
        mClone.metalness = 0.08;
        mClone.roughness = 0.86;
        mClone.color.multiplyScalar(0.55);
        return mClone;
      }
      mClone.envMapIntensity = /glass|chrome|metal|rim|silver/.test(mn) ? Math.max(envIntensity, 1.2) : 0.9;
      if (isHeadlight) {
        if (mClone.emissive.getHex() === 0) mClone.emissive.set(0xfff7e6);
        headlightMats.push(mClone);
      } else if (isTaillight) {
        if (mClone.emissive.getHex() === 0) mClone.emissive.set(0xef4444);
        taillightMats.push(mClone);
      }
      return mClone;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  // Fallback paint material if GLB didn't expose a recognized paint material
  const primaryPaintMat: THREE.MeshPhysicalMaterial =
    paintMats[0] ??
    new THREE.MeshPhysicalMaterial({
      color: customization?.paintColor ?? spec.defaultColor,
      metalness: 0.65,
      roughness: 0.2,
      clearcoat: 1.0,
    });

  // Wrap paintMat color setter sync so external paint updates tint all matched body panels
  const baseRoughness = primaryPaintMat.roughness;
  const baseClearcoatRough = primaryPaintMat.clearcoatRoughness;

  let hlBroken = false;
  let tlBroken = false;
  const setNightLights = (on: boolean, braking: boolean) => {
    for (const m of headlightMats) {
      m.emissiveIntensity = hlBroken ? 0.05 : on ? 2.1 : 0.45;
    }
    for (const m of taillightMats) {
      m.emissiveIntensity = tlBroken ? 0.05 : braking ? 2.8 : on ? 1.5 : 0.35;
    }
  };

  const applyDamage = (dmg: VehicleDamageState) => {
    hlBroken = dmg.headlightsBroken;
    tlBroken = dmg.taillightsBroken;
    const sc = dmg.scratches / 100;
    const tiltZ = ((dmg.leftSide - dmg.rightSide) / 100) * 0.045;
    const tiltX = ((dmg.frontBumper - dmg.rearBumper) / 100) * 0.035;
    innerPivot.rotation.z = tiltZ;
    innerPivot.rotation.x = tiltX;
    for (const pm of paintMats) {
      pm.roughness = Math.min(0.82, baseRoughness + sc * 0.44);
      pm.clearcoatRoughness = Math.min(0.68, baseClearcoatRough + sc * 0.42);
    }
  };

  return {
    built: {
      group,
      bodyTilt,
      wheels,
      frontSteerPivots,
      doorLeftPivot: new THREE.Group(),
      doorRightPivot: new THREE.Group(),
      headlightMats,
      taillightMats,
      paintMat: primaryPaintMat,
      setNightLights,
      applyDamage,
    },
    measuredWidth: finalSize.x,
    measuredLength: finalSize.z,
    measuredHeight: finalSize.y,
  };
}

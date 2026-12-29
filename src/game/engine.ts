import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { createMiamiMenuScene, MiamiMenuSceneHandle } from './menuScene';
import { buildOpenWorld, BuiltWorld } from './worldBuilder';
import { buildVehicleModel, buildCityBusModel, buildDeliveryTruckModel, buildMotorcycleModel, BuiltVehicle } from './vehicleBuilder';
import {
  ImportedGlbMeta,
  saveImportedGlb,
  deleteImportedGlb,
  loadAllImportedGlbs,
  loadBundledGlbManifest,
  normalizeManifestEntry,
  parseGlbArrayBuffer,
  loadGlbFromUrl,
  wrapGlbAsBuiltVehicle,
} from './glbCarLoader';
import { buildCharacterModel, ArticulatedCharacter } from './characterBuilder';
import {
  VEHICLES,
  VehicleCustomization,
  getVehicleById,
  createDefaultCustomization,
  computeUpgradedPhysics,
} from './vehicles';
import {
  ROAD_GRID_LINES,
  ROAD_GRAPH,
  WORLD_POIS,
  WorldPoi,
  LANE_OFFSET,
  computeRoadRoute,
  getRouteLengthMeters,
  getTurnHint,
  getRegionAt,
  getSpawnPosition,
  groundHeightAt,
} from './worldData';
import { createInitialCarState, stepCarPhysics, CarState } from './physics';
import {
  VehicleColliderProfile,
  ImpactZone,
  buildVehicleColliderProfile,
  buildUtilityColliderProfile,
  resolveCarVsCarMomentum,
  repairVehicleDamage,
} from './vehicleCollision';
import { getWeatherEffects, pickNextCityEvent, ActiveCityEvent } from './cityEvents';
import { getIntersectionSignal, getTimeOfDayActivity, shouldVehicleStopForSignal } from './trafficAndSignals';
import { CareerEvent, PoliceState, updateWantedHeat } from './careerData';
import { GameSettings } from './saveData';
import { GameAudioEngine } from './audio';

export type EngineMode = 'menu' | 'world' | 'garage';
export type CameraMode = 'third' | 'hood' | 'first';

export interface HudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number;
  fuel: number;
  condition: number;
  isDrifting: boolean;
  inCar: boolean;
  cameraMode: CameraMode;
  vehicleName: string;
  regionName: string;
  timeOfDay: number;
  timeLabel: string;
  weather: string;
  wantedLevel: number;
  playerX: number;
  playerZ: number;
  heading: number;
  gpsDistanceM: number;
  gpsInstruction: string;
  gpsTargetName: string;
  nearbyPoi: WorldPoi | null;
  activeEventTitle: string | null;
  eventCheckpointIdx: number;
  eventCheckpointTotal: number;
  eventTimeLeft: number;
  menuShowcaseName: string;
  doorsOpen: boolean;
  damageOverall: number;
  lastImpactZone: ImpactZone | null;
  damageZones: {
    front: number;
    rear: number;
    left: number;
    right: number;
    headlightsBroken: boolean;
    taillightsBroken: boolean;
  };
  weatherLabel: string;
  activeCityEventTitle: string | null;
  activeCityEventDetail: string | null;
}

interface TrafficActor {
  model: BuiltVehicle;
  profile: VehicleColliderProfile;
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  axis: 'EW' | 'NS';
  dir: 1 | -1;
  roadCoord: number;
  speed: number;
  targetSpeed: number;
  isPolice: boolean;
  isBusOrTruck: boolean;
  isTaxi: boolean;
  isStreetCleaner: boolean;
  isMotorcycle: boolean;
  specId?: string;
  paintColor?: string;
  turnCooldown: number;
  wheelSpin: number;
  knockCooldown: number;
}

interface PedestrianActor {
  model: ArticulatedCharacter;
  x: number;
  z: number;
  heading: number;
  speed: number;
  mode: 'sidewalk' | 'crossing' | 'park' | 'zoo' | 'choyxona' | 'bazaar' | 'bus_stop';
  axis: 'EW' | 'NS';
  dir: 1 | -1;
  roadCoord: number;
  crossNodeId?: string;
  phase: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onEventFinish: (event: CareerEvent, elapsedSec: number, won: boolean) => void;
  onInteractPoi: (poi: WorldPoi) => void;
  onTriggerCollisionHeat: () => void;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private textures: ProceduralTexturePack;
  private envMap: THREE.Texture | null = null;
  private audio = new GameAudioEngine();

  private mode: EngineMode = 'menu';
  private paused = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudTimer = 0;

  // Scenes
  private menuScene: MiamiMenuSceneHandle;
  private garageScene: THREE.Scene;
  private garageCamera: THREE.PerspectiveCamera;
  private garageTurntable: THREE.Group;
  private garageCarBuilt: BuiltVehicle | null = null;
  private garageCarSpecId = VEHICLES[0].id;
  private garageOrbitAngle = 0.65;
  private garageDragging = false;
  private garageLastX = 0;

  private worldScene: THREE.Scene;
  private worldCamera: THREE.PerspectiveCamera;
  private world: BuiltWorld;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private moonMesh: THREE.Mesh;
  private stars: THREE.Points;
  private rainLines: THREE.LineSegments;
  private skyDome!: THREE.Mesh;
  private skyUniforms!: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
    uCloudOpacity: { value: number };
    uSunIntensity: { value: number };
  };

  // Player & vehicle
  private playerCarBuilt: BuiltVehicle | null = null;
  private playerCarSpec = VEHICLES[0];
  private playerColliderProfile: VehicleColliderProfile = buildVehicleColliderProfile(VEHICLES[0]);
  private customGlbs = new Map<string, { rawScene: THREE.Group; meta: ImportedGlbMeta }>();
  private playerCust: VehicleCustomization = createDefaultCustomization(VEHICLES[0]);
  private carState: CarState;
  private playerChar: ArticulatedCharacter;
  private playerCharX = 0;
  private playerCharY = 0;
  private playerCharVy = 0;
  private playerCharZ = 0;
  private playerCharHeading = Math.PI;
  private inCar = true;
  private doorsOpen = false;
  private cameraMode: CameraMode = 'third';
  private cameraTrauma = 0;

  // AI traffic, NPCs & City Events
  private traffic: TrafficActor[] = [];
  private peds: PedestrianActor[] = [];
  private policeState: PoliceState = { wantedLevel: 0, heatTimer: 0, speedViolations: 0, inChase: false };
  private activeCityEvent: ActiveCityEvent | null = null;
  private cityEventCooldown = 6;
  private lightningFlash = 0;
  private lightningTimer = 8;

  // GPS & Race event state
  private gpsRoute: Array<{ x: number; z: number }> = [];
  private gpsTargetName = '';
  private gpsLineMesh: THREE.Line | null = null;
  private activeEvent: CareerEvent | null = null;
  private eventCheckpointIdx = 0;
  private eventTimer = 0;
  private eventElapsed = 0;
  private checkpointBeacon: THREE.Mesh;

  // Settings & Input
  private settings: GameSettings;
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private callbacks: EngineCallbacks;
  private resizeObserver: ResizeObserver;

  // Reusable scratch vectors (zero-GC loop)
  private _camPos = new THREE.Vector3();
  private _camLook = new THREE.Vector3();
  private _curLook = new THREE.Vector3();
  private _skyColor = new THREE.Color();
  private _tmpVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    initialVehicleId: string,
    initialCust: VehicleCustomization,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings, keyBindings: { ...initialSettings.keyBindings } };
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // Handle context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    // Studio environment map (on all devices for rich metallic car paint reflections)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      this.envMap = null;
    }

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // 1. Miami Vice Menu Scene
    this.menuScene = createMiamiMenuScene(this.textures, this.envMap);
    this.menuScene.setExternalVehicleBuilder((vehicleId) => {
      const entry = this.customGlbs.get(vehicleId);
      if (!entry) return null;
      const spec = getVehicleById(vehicleId);
      return wrapGlbAsBuiltVehicle(entry.rawScene, spec, createDefaultCustomization(spec), {
        flipForward: entry.meta.flippedForward,
        paintMaterialNames: entry.meta.paintMaterialNames,
        preserveAuthorTexture: entry.meta.preserveAuthorTexture,
        envMapIntensity: entry.meta.envMapIntensity,
        hideNodes: entry.meta.hideNodes,
      }).built;
    });

    // 2. Interactive 3D Garage Showroom Scene
    this.garageScene = new THREE.Scene();
    this.garageScene.background = new THREE.Color(0x111622);
    this.garageScene.fog = new THREE.FogExp2(0x111622, 0.025);
    if (this.envMap) this.garageScene.environment = this.envMap;
    this.garageCamera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 120);
    this.garageTurntable = new THREE.Group();
    this.garageScene.add(this.garageTurntable);
    this.buildGarageEnvironment();

    // 3. Open World Scene
    this.worldScene = new THREE.Scene();
    this.worldScene.background = new THREE.Color(0x87ceeb);
    this.worldScene.fog = new THREE.FogExp2(0x87ceeb, 0.00145);
    if (this.envMap) this.worldScene.environment = this.envMap;
    this.worldCamera = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 2400);

    // Custom Atmospheric Gradient Sky Dome with Sun Disc, Mie Halo & Drifting Cloud Wisps
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x2d1b4e) },
      uMidColor: { value: new THREE.Color(0x8e3b6e) },
      uHorizonColor: { value: new THREE.Color(0xf98f55) },
      uSunDir: { value: new THREE.Vector3(0.15, 0.16, -0.97).normalize() },
      uSunColor: { value: new THREE.Color(0xffe19c) },
      uTime: { value: 0 },
      uCloudOpacity: { value: 0.42 },
      uSunIntensity: { value: 1.0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        uniform float uCloudOpacity;
        uniform float uSunIntensity;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 4; i++) {
            v += amp * noise(p);
            p *= 2.04;
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // 3-stop rich atmospheric gradient
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));

          // Subtle lower hemisphere fill matching horizon
          if (dir.y < 0.0) {
            col = mix(uHorizonColor, uTopColor * 0.35, clamp(-dir.y * 4.0, 0.0, 1.0));
          }

          // Sun disc + soft radial Mie glow halo
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * 0.48 + pow(sunDot, 64.0) * 0.55;
          float disc = smoothstep(0.9965, 0.999, sunDot) * 2.1;
          col += uSunColor * (halo + disc) * uSunIntensity * smoothstep(-0.08, 0.05, dir.y);

          // Drifting feathered cloud wisps across upper sky
          if (dir.y > 0.03 && uCloudOpacity > 0.01) {
            vec2 uv = dir.xz / (dir.y + 0.18) * 1.45;
            uv.x += uTime * 0.012;
            uv.y += uTime * 0.004;
            float c = fbm(uv);
            float cloudMask = smoothstep(0.46, 0.78, c) * smoothstep(0.03, 0.24, dir.y) * uCloudOpacity;
            vec3 cloudLit = mix(uMidColor * 1.15, mix(uHorizonColor, uSunColor, 0.55), 0.55 + 0.45 * pow(sunDot, 3.0));
            col = mix(col, cloudLit, cloudMask);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(1750, 32, 20), skyMat);
    this.skyDome.frustumCulled = false;
    this.worldScene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x3b4d38, 0.9);
    this.worldScene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.left = -95;
    this.sunLight.shadow.camera.right = 95;
    this.sunLight.shadow.camera.top = 95;
    this.sunLight.shadow.camera.bottom = -95;
    this.sunLight.shadow.bias = -0.0005;
    this.worldScene.add(this.sunLight);
    this.worldScene.add(this.sunLight.target);

    // Moon & Starfield for night sky
    this.moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(28, 24),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false }),
    );
    this.moonMesh.position.set(-220, 260, -680);
    this.worldScene.add(this.moonMesh);

    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(320 * 3);
    for (let i = 0; i < 320; i++) {
      const th = (i * 2.39996) % (Math.PI * 2);
      const ph = 0.2 + ((i * 19) % 100) / 140;
      const r = 980;
      starPos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      starPos[i * 3 + 1] = Math.sin(ph) * r;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xf8fafc, size: 3.6, fog: false, transparent: true, opacity: 0 }));
    this.worldScene.add(this.stars);

    // Weather rain streak pool (crisp slanted LineSegments instead of square sprites)
    const rainCount = 520;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 42;
      const rz = (Math.random() - 0.5) * 90;
      rainPos[i * 6 + 0] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.14;
      rainPos[i * 6 + 4] = ry - 1.55;
      rainPos[i * 6 + 5] = rz;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.42 }),
    );
    this.rainLines.visible = false;
    this.worldScene.add(this.rainLines);

    // Build massive 10x open world
    this.world = buildOpenWorld(this.textures);
    this.worldScene.add(this.world.group);

    // Race checkpoint 3D beacon
    this.checkpointBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 8, 22, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.checkpointBeacon.visible = false;
    this.worldScene.add(this.checkpointBeacon);

    // Spawn player vehicle & character on clear downtown boulevard
    const spawn = getSpawnPosition();
    this.carState = createInitialCarState(spawn.x, spawn.z, spawn.heading);
    this.playerChar = buildCharacterModel();
    this.playerChar.group.visible = false;
    this.worldScene.add(this.playerChar.group);
    this.setPlayerVehicle(initialVehicleId, initialCust);
    this.setGarageVehicle(initialVehicleId, initialCust);
    this.snapWorldCamera();

    // Spawn living traffic & NPC pedestrian pools
    this.spawnTrafficPool();
    this.spawnPedestrianPool();

    // Update resize observer & listeners
    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);

    this.applyAudioSettings();
    this.startLoop();
    void this.hydrateCustomGlbs();
  }

  private async hydrateCustomGlbs(): Promise<void> {
    // 1. Load all bundled real 3D .glb car models in parallel from /public/models/manifest.json
    const manifest = await loadBundledGlbManifest();
    await Promise.all(
      Object.entries(manifest).map(async ([vehicleId, rawEntry]) => {
        if (this.disposed) return;
        const cfg = normalizeManifestEntry(rawEntry);
        try {
          const rawScene = await loadGlbFromUrl(cfg.url);
          if (this.disposed) return;
          this.customGlbs.set(vehicleId, {
            rawScene,
            meta: {
              vehicleId,
              fileName: cfg.url.split('/').pop() ?? cfg.url,
              sizeBytes: 0,
              importedAt: Date.now(),
              flippedForward: Boolean(cfg.flipForward),
              isBundled: true,
              paintMaterialNames: cfg.paintMaterialNames,
              preserveAuthorTexture: cfg.preserveAuthorTexture,
              envMapIntensity: cfg.envMapIntensity,
              hideNodes: cfg.hideNodes,
            },
          });
        } catch {
          // Ignore broken manifest entry without crashing world
        }
      }),
    );

    // 2. Restore user-imported Sketchfab .glb models from IndexedDB (overrides bundled if present)
    const stored = await loadAllImportedGlbs();
    for (const row of stored) {
      if (this.disposed) return;
      try {
        const rawScene = await parseGlbArrayBuffer(row.buffer);
        this.customGlbs.set(row.meta.vehicleId, { rawScene, meta: row.meta });
      } catch {
        // Ignore corrupted entry
      }
    }
    if (this.disposed) return;

    // 3. Upgrade player car, garage turntable, Main Menu showcase & civilian AI traffic to real GLBs
    if (this.customGlbs.has(this.playerCarSpec.id)) {
      this.setPlayerVehicle(this.playerCarSpec.id, this.playerCust);
    }
    if (this.customGlbs.has(this.garageCarSpecId)) {
      const gSpec = getVehicleById(this.garageCarSpecId);
      this.setGarageVehicle(
        this.garageCarSpecId,
        this.playerCarSpec.id === gSpec.id ? this.playerCust : createDefaultCustomization(gSpec),
      );
    }
    this.menuScene.refreshShowcase();
    this.upgradeTrafficToRealGlbs();
  }

  private upgradeTrafficToRealGlbs(): void {
    // Use lightweight real GLB models for civilian AI traffic cars so the whole city features real 3D cars smoothly
    const lightIds = ['nissan-skyline-r34', 'ferrari-458', 'lamborghini-terzo'].filter((id) =>
      this.customGlbs.has(id),
    );
    if (lightIds.length === 0) return;

    let upgraded = 0;
    for (const t of this.traffic) {
      if (t.isPolice || t.isTaxi || t.isBusOrTruck || t.isStreetCleaner || t.isMotorcycle) continue;
      const specId = lightIds[upgraded % lightIds.length];
      const entry = this.customGlbs.get(specId);
      if (!entry) continue;
      const spec = getVehicleById(specId);
      const cust = createDefaultCustomization(spec);
      cust.paintColor = t.paintColor ?? spec.colorPalette[upgraded % spec.colorPalette.length];
      const wrapped = wrapGlbAsBuiltVehicle(entry.rawScene, spec, cust, {
        flipForward: entry.meta.flippedForward,
        paintMaterialNames: entry.meta.paintMaterialNames,
        preserveAuthorTexture: entry.meta.preserveAuthorTexture,
        envMapIntensity: 0.95,
        hideNodes: entry.meta.hideNodes,
        lowDetail: true,
      });
      this.worldScene.remove(t.model.group);
      wrapped.built.group.position.set(t.x, 0, t.z);
      wrapped.built.group.rotation.y = t.heading;
      this.worldScene.add(wrapped.built.group);
      t.model = wrapped.built;
      t.profile = {
        ...buildVehicleColliderProfile(spec),
        halfW: Math.max(0.75, wrapped.measuredWidth * 0.5),
        halfL: Math.max(1.5, wrapped.measuredLength * 0.5),
        bodyHeight: wrapped.measuredHeight,
        frontZ: wrapped.measuredLength * 0.5,
        rearZ: -wrapped.measuredLength * 0.5,
        broadPhaseRadius: Math.hypot(wrapped.measuredWidth * 0.5, wrapped.measuredLength * 0.5),
      };
      t.specId = specId;
      upgraded++;
    }
  }

  public async importVehicleGlb(vehicleId: string, file: File): Promise<ImportedGlbMeta> {
    const buffer = await file.arrayBuffer();
    const rawScene = await parseGlbArrayBuffer(buffer);
    const meta = await saveImportedGlb(vehicleId, file.name, buffer, false);
    this.customGlbs.set(vehicleId, { rawScene, meta });
    if (this.playerCarSpec.id === vehicleId) {
      this.setPlayerVehicle(vehicleId, this.playerCust);
    }
    if (this.garageCarSpecId === vehicleId) {
      const gSpec = getVehicleById(vehicleId);
      this.setGarageVehicle(vehicleId, this.playerCarSpec.id === vehicleId ? this.playerCust : createDefaultCustomization(gSpec));
    }
    return meta;
  }

  public async flipVehicleGlbForward(vehicleId: string): Promise<boolean> {
    const entry = this.customGlbs.get(vehicleId);
    if (!entry) return false;
    entry.meta.flippedForward = !entry.meta.flippedForward;
    // Update stored flip preference if present in IndexedDB
    const stored = await loadAllImportedGlbs();
    const match = stored.find((s) => s.meta.vehicleId === vehicleId);
    if (match) {
      await saveImportedGlb(vehicleId, entry.meta.fileName, match.buffer, entry.meta.flippedForward);
    }
    if (this.playerCarSpec.id === vehicleId) {
      this.setPlayerVehicle(vehicleId, this.playerCust);
    }
    if (this.garageCarSpecId === vehicleId) {
      const gSpec = getVehicleById(vehicleId);
      this.setGarageVehicle(vehicleId, this.playerCarSpec.id === vehicleId ? this.playerCust : createDefaultCustomization(gSpec));
    }
    return Boolean(entry.meta.flippedForward);
  }

  public async removeVehicleGlb(vehicleId: string): Promise<void> {
    this.customGlbs.delete(vehicleId);
    await deleteImportedGlb(vehicleId).catch(() => {});
    // Restore bundled GLB manifest model if this vehicle ships with one
    const manifest = await loadBundledGlbManifest();
    if (manifest[vehicleId]) {
      const cfg = normalizeManifestEntry(manifest[vehicleId]);
      try {
        const rawScene = await loadGlbFromUrl(cfg.url);
        this.customGlbs.set(vehicleId, {
          rawScene,
          meta: {
            vehicleId,
            fileName: cfg.url.split('/').pop() ?? cfg.url,
            sizeBytes: 0,
            importedAt: Date.now(),
            flippedForward: Boolean(cfg.flipForward),
            isBundled: true,
            paintMaterialNames: cfg.paintMaterialNames,
            preserveAuthorTexture: cfg.preserveAuthorTexture,
            envMapIntensity: cfg.envMapIntensity,
            hideNodes: cfg.hideNodes,
          },
        });
      } catch {
        // Fall back to procedural if manifest unavailable
      }
    }
    if (this.playerCarSpec.id === vehicleId) {
      this.setPlayerVehicle(vehicleId, this.playerCust);
    }
    if (this.garageCarSpecId === vehicleId) {
      const gSpec = getVehicleById(vehicleId);
      this.setGarageVehicle(vehicleId, this.playerCarSpec.id === vehicleId ? this.playerCust : createDefaultCustomization(gSpec));
    }
    this.menuScene.refreshShowcase();
  }

  public getImportedGlbMeta(vehicleId: string): ImportedGlbMeta | null {
    return this.customGlbs.get(vehicleId)?.meta ?? null;
  }

  public getImportedGlbIds(): string[] {
    return Array.from(this.customGlbs.keys());
  }

  private buildGarageEnvironment(): void {
    const gHemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.2);
    this.garageScene.add(gHemi);
    const key = new THREE.DirectionalLight(0xfffaf0, 2.3);
    key.position.set(8, 12, 9);
    this.garageScene.add(key);
    const rim = new THREE.DirectionalLight(0xf472b6, 0.72);
    rim.position.set(-10, 6, -8);
    this.garageScene.add(rim);
    const cyan = new THREE.DirectionalLight(0x38bdf8, 0.9);
    cyan.position.set(9, 5, -9);
    this.garageScene.add(cyan);
    const frontFill = new THREE.DirectionalLight(0xe2e8f0, 0.85);
    frontFill.position.set(-6, 4, 10);
    this.garageScene.add(frontFill);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(42, 48),
      new THREE.MeshStandardMaterial({ color: 0x131722, roughness: 0.62, metalness: 0.25 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.22;
    this.garageScene.add(floor);

    // Elevated rotating plinth disc (matte dark charcoal concrete for clean studio contrast)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.1, 0.22, 40),
      new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.68, metalness: 0.22 }),
    );
    plinth.position.y = -0.11;
    this.garageTurntable.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.76, 3.88, 48),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.garageTurntable.add(ring);

    // Showroom overhead LED halo
    const overhead = new THREE.Mesh(
      new THREE.TorusGeometry(4.5, 0.08, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    overhead.rotation.x = Math.PI / 2;
    overhead.position.y = 4.6;
    this.garageScene.add(overhead);
  }

  private spawnTrafficPool(): void {
    const carCount = 42;
    for (let i = 0; i < carCount; i++) {
      const isPolice = i < 4;
      const isBus = i >= 4 && i < 7;
      const isTruck = i >= 7 && i < 10;
      const isStreetCleaner = i >= 10 && i < 12;
      const isTaxi = i >= 12 && i < 18;
      const isMotorcycle = i >= 18 && i < 24;
      const axis: 'EW' | 'NS' = i % 2 === 0 ? 'NS' : 'EW';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const roadCoord = ROAD_GRID_LINES[(i * 3) % ROAD_GRID_LINES.length];
      const along = -540 + ((i * 113) % 1080);

      let model: BuiltVehicle;
      let profile: VehicleColliderProfile;
      let trafficSpecId: string | undefined;
      let trafficPaintColor: string | undefined;
      if (isBus) {
        model = buildCityBusModel();
        profile = buildUtilityColliderProfile('city-bus', 2.55, 9.6, 2.9, 11000);
      } else if (isTruck) {
        model = buildDeliveryTruckModel();
        profile = buildUtilityColliderProfile('delivery-truck', 2.38, 7.6, 2.9, 6800);
      } else if (isMotorcycle) {
        const motoColors = ['#ef4444', '#06b6d4', '#facc15', '#a855f7', '#22c55e', '#f97316'];
        model = buildMotorcycleModel(motoColors[i % motoColors.length]);
        profile = buildUtilityColliderProfile('motorcycle', 0.85, 2.15, 1.45, 240);
      } else {
        const spec = VEHICLES[(i * 3) % VEHICLES.length];
        trafficSpecId = spec.id;
        const cust = createDefaultCustomization(spec);
        if (!isPolice && !isTaxi && !isStreetCleaner) {
          cust.paintColor = spec.colorPalette[i % spec.colorPalette.length];
          trafficPaintColor = cust.paintColor;
        }
        model = buildVehicleModel(spec, cust, { isPolice, isTaxi, isStreetCleaner, lowDetail: true });
        profile = buildVehicleColliderProfile(spec);
      }

      const x = axis === 'NS' ? roadCoord + (dir === 1 ? -LANE_OFFSET : LANE_OFFSET) : along;
      const z = axis === 'EW' ? roadCoord + (dir === 1 ? LANE_OFFSET : -LANE_OFFSET) : along;
      const heading = axis === 'NS' ? (dir === 1 ? 0 : Math.PI) : dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      model.group.position.set(x, 0, z);
      model.group.rotation.y = heading;
      this.worldScene.add(model.group);

      this.traffic.push({
        model,
        profile,
        x,
        z,
        vx: 0,
        vz: 0,
        heading,
        axis,
        dir,
        roadCoord,
        speed: isStreetCleaner ? 6 : 10,
        targetSpeed: isBus || isTruck
          ? 11
          : isStreetCleaner
            ? 7.5
            : isPolice
              ? 16
              : isMotorcycle
                ? 17 + (i % 4)
                : 13 + (i % 5),
        isPolice,
        isBusOrTruck: isBus || isTruck,
        isTaxi,
        isStreetCleaner,
        isMotorcycle,
        specId: trafficSpecId,
        paintColor: trafficPaintColor,
        turnCooldown: 0,
        wheelSpin: 0,
        knockCooldown: 0,
      });
    }
  }

  private spawnPedestrianPool(): void {
    const jacketPalette = [0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed, 0x0f766e, 0xf1f5f9, 0x1e293b, 0xec4899, 0x0284c7];
    const pantsPalette = [0x1e293b, 0x334155, 0x3f3f46, 0x1e3a8a, 0x78350f];
    const total = 88;

    for (let i = 0; i < total; i++) {
      const char = buildCharacterModel({
        jacketColor: jacketPalette[i % jacketPalette.length],
        shirtColor: jacketPalette[(i + 3) % jacketPalette.length],
        pantsColor: pantsPalette[i % pantsPalette.length],
        sunglasses: i % 3 === 0,
      });

      const mode: PedestrianActor['mode'] =
        i < 42
          ? 'sidewalk'
          : i < 54
            ? 'crossing'
            : i < 66
              ? 'park'
              : i < 72
                ? 'zoo'
                : i < 78
                  ? 'choyxona'
                  : i < 84
                    ? 'bazaar'
                    : 'bus_stop';

      let x = 0;
      let z = 0;
      let roadCoord = ROAD_GRID_LINES[i % ROAD_GRID_LINES.length];
      let axis: 'EW' | 'NS' = i % 2 === 0 ? 'NS' : 'EW';
      let crossNodeId: string | undefined;

      if (mode === 'sidewalk') {
        if (i < 8) {
          // Ensure vibrant pedestrian life right along the starting Downtown boulevard
          axis = 'NS';
          roadCoord = 0;
          const side = i % 2 === 0 ? 12.2 : -12.2;
          x = side;
          z = 42 + i * 9;
        } else {
          const along = -520 + ((i * 89) % 1040);
          const side = i % 4 < 2 ? 12.2 : -12.2;
          x = axis === 'NS' ? roadCoord + side : along;
          z = axis === 'EW' ? roadCoord + side : along;
        }
      } else if (mode === 'crossing') {
        const cw = ROAD_GRAPH.crosswalks[i % ROAD_GRAPH.crosswalks.length];
        x = cw.x;
        z = cw.z;
        axis = cw.axis;
        crossNodeId = cw.nodeId;
        roadCoord = axis === 'EW' ? cw.z : cw.x;
      } else if (mode === 'park') {
        x = Math.cos(i * 1.1) * 28;
        z = 300 + Math.sin(i * 1.1) * 28;
      } else if (mode === 'zoo') {
        x = 300 + (i % 2 === 0 ? -38 : 38);
        z = 360 + (i % 4 < 2 ? -10 : 50);
      } else if (mode === 'choyxona') {
        x = -148 + ((i % 6) - 2.5) * 4.5;
        z = 135 + 8 + (i % 2) * 3;
      } else if (mode === 'bazaar') {
        x = 232 + (i % 3) * 9;
        z = 60 + Math.floor((i - 78) / 3) * 10;
      } else {
        x = i % 2 === 0 ? 18 + (i % 4 - 1.5) * 0.8 : -20 + (i % 4 - 1.5) * 0.8;
        z = i % 2 === 0 ? -90 : 242;
      }

      char.group.position.set(x, 0, z);
      this.worldScene.add(char.group);

      this.peds.push({
        model: char,
        x,
        z,
        heading: i * 0.8,
        speed: mode === 'park' && i % 2 === 0 ? 3.2 : 1.45 + (i % 4) * 0.25,
        mode,
        axis,
        dir: i % 2 === 0 ? 1 : -1,
        roadCoord,
        crossNodeId,
        phase: i * 0.9,
      });
    }
  }

  public setMode(nextMode: EngineMode, userGesture = false): void {
    this.mode = nextMode;
    this.paused = false;
    this.keys.clear();
    if (userGesture) this.audio.init();
    this.audio.setMode(nextMode);
    if (nextMode === 'garage') {
      this.setGarageVehicle(this.playerCarSpec.id, this.playerCust);
    } else if (nextMode === 'world') {
      this.snapWorldCamera();
    }
  }

  private snapWorldCamera(): void {
    const fx = Math.sin(this.carState.heading);
    const fz = Math.cos(this.carState.heading);
    this._camPos.set(this.carState.x - fx * 8.4, this.carState.y + 3.25, this.carState.z - fz * 8.4);
    this._curLook.set(this.carState.x + fx * 6.5, this.carState.y + 1.2, this.carState.z + fz * 6.5);
    this.worldCamera.position.copy(this._camPos);
    this.worldCamera.lookAt(this._curLook);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.keys.clear();
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next, keyBindings: { ...next.keyBindings } };
    this.carState.manualMode = next.manualTransmission;
    this.applyAudioSettings();
  }

  private applyAudioSettings(): void {
    this.audio.setMuted(this.settings.audioMuted);
    this.audio.setVolumes(this.settings.musicVolume, this.settings.sfxVolume);
  }

  public setMenuShowcaseIndex(idx: number): void {
    this.menuScene.setShowcaseIndex(idx);
  }

  public setPlayerVehicle(vehicleId: string, cust: VehicleCustomization): void {
    const spec = getVehicleById(vehicleId);
    this.playerCarSpec = spec;
    this.playerColliderProfile = buildVehicleColliderProfile(spec);
    this.playerCust = { ...cust };
    if (this.playerCarBuilt) {
      this.worldScene.remove(this.playerCarBuilt.group);
    }
    const customEntry = this.customGlbs.get(vehicleId);
    if (customEntry) {
      const wrapped = wrapGlbAsBuiltVehicle(customEntry.rawScene, spec, cust, {
        flipForward: customEntry.meta.flippedForward,
        paintMaterialNames: customEntry.meta.paintMaterialNames,
        preserveAuthorTexture: customEntry.meta.preserveAuthorTexture,
        envMapIntensity: customEntry.meta.envMapIntensity,
        hideNodes: customEntry.meta.hideNodes,
      });
      this.playerCarBuilt = wrapped.built;
      // Match OBB collider dimensions directly to the imported real-world 3D mesh!
      this.playerColliderProfile = {
        ...this.playerColliderProfile,
        halfW: Math.max(0.75, wrapped.measuredWidth * 0.5),
        halfL: Math.max(1.5, wrapped.measuredLength * 0.5),
        bodyHeight: wrapped.measuredHeight,
        frontZ: wrapped.measuredLength * 0.5,
        rearZ: -wrapped.measuredLength * 0.5,
        broadPhaseRadius: Math.hypot(wrapped.measuredWidth * 0.5, wrapped.measuredLength * 0.5),
      };
    } else {
      this.playerCarBuilt = buildVehicleModel(spec, cust);
    }
    this.playerCarBuilt.group.position.set(this.carState.x, this.carState.y, this.carState.z);
    this.playerCarBuilt.group.rotation.y = this.carState.heading;
    this.playerCarBuilt.applyDamage?.(this.carState.damage);
    this.worldScene.add(this.playerCarBuilt.group);
  }

  public setGarageVehicle(vehicleId: string, cust: VehicleCustomization): void {
    this.garageCarSpecId = vehicleId;
    if (this.garageCarBuilt) {
      this.garageTurntable.remove(this.garageCarBuilt.group);
    }
    const spec = getVehicleById(vehicleId);
    const customEntry = this.customGlbs.get(vehicleId);
    if (customEntry) {
      this.garageCarBuilt = wrapGlbAsBuiltVehicle(customEntry.rawScene, spec, cust, {
        flipForward: customEntry.meta.flippedForward,
        paintMaterialNames: customEntry.meta.paintMaterialNames,
        preserveAuthorTexture: customEntry.meta.preserveAuthorTexture,
        envMapIntensity: customEntry.meta.envMapIntensity,
        hideNodes: customEntry.meta.hideNodes,
      }).built;
    } else {
      this.garageCarBuilt = buildVehicleModel(spec, cust);
    }
    this.garageCarBuilt.setNightLights(true, false);
    this.garageTurntable.add(this.garageCarBuilt.group);
  }

  public getGarageVehicleId(): string {
    return this.garageCarSpecId;
  }

  public setGpsDestination(x: number, z: number, name: string): void {
    const px = this.inCar ? this.carState.x : this.playerCharX;
    const pz = this.inCar ? this.carState.z : this.playerCharZ;
    this.gpsRoute = computeRoadRoute(px, pz, x, z);
    this.gpsTargetName = name;
    this.rebuildGpsLineMesh();
  }

  public clearGpsDestination(): void {
    this.gpsRoute = [];
    this.gpsTargetName = '';
    if (this.gpsLineMesh) {
      this.worldScene.remove(this.gpsLineMesh);
      this.gpsLineMesh.geometry.dispose();
      this.gpsLineMesh = null;
    }
  }

  private rebuildGpsLineMesh(): void {
    if (this.gpsLineMesh) {
      this.worldScene.remove(this.gpsLineMesh);
      this.gpsLineMesh.geometry.dispose();
      this.gpsLineMesh = null;
    }
    if (this.gpsRoute.length < 2) return;
    const pts = this.gpsRoute.map((p) => new THREE.Vector3(p.x, 0.35, p.z));
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    this.gpsLineMesh = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0x06b6d4, linewidth: 3 }),
    );
    this.worldScene.add(this.gpsLineMesh);
  }

  public fastTravel(x: number, z: number): void {
    this.carState.x = x;
    this.carState.z = z;
    this.carState.vx = 0;
    this.carState.vz = 0;
    this.carState.speedMs = 0;
    this.carState.speedKmh = 0;
    // Face iconic landmarks on arrival (Mosque grand portal faces +Z; Beach/Ocean Pier south along +Z)
    if (Math.hypot(x - 355, z - 58) < 20) {
      this.carState.x = 378;
      this.carState.z = 128;
      this.carState.heading = Math.PI; // straight at grand arched portal, turquoise dome & twin minarets!
    } else if (z > 600) {
      this.carState.heading = 0; // face ocean boardwalk, pier, palms & bobbing yachts!
    } else {
      this.carState.heading = Math.PI;
    }
    this.playerCharX = x + 3;
    this.playerCharZ = z;
    this.inCar = true;
    this.playerChar.group.visible = false;
    this.snapWorldCamera();
  }

  public serviceVehicle(): void {
    this.carState.fuel = 100;
    this.carState.condition = 100;
    this.carState.nitro = 100;
    repairVehicleDamage(this.carState.damage);
    this.carState.lastImpactZone = null;
    this.playerCarBuilt?.applyDamage?.(this.carState.damage);
    this.audio.playCash();
  }

  public startCareerEvent(evt: CareerEvent): void {
    this.activeEvent = evt;
    this.eventCheckpointIdx = 0;
    this.eventTimer = evt.timeLimitSec;
    this.eventElapsed = 0;
    this.inCar = true;
    this.playerChar.group.visible = false;
    this.carState.x = evt.startX;
    this.carState.z = evt.startZ;
    this.carState.heading = evt.startHeading;
    this.carState.vx = 0;
    this.carState.vz = 0;
    this.carState.speedMs = 0;
    this.carState.speedKmh = 0;
    this.carState.nitro = 100;
    this.carState.fuel = 100;
    const cp = evt.checkpoints[0];
    this.checkpointBeacon.visible = true;
    this.checkpointBeacon.position.set(cp.x, 11, cp.z);
    this.setGpsDestination(cp.x, cp.z, evt.title);
    this.setMode('world', true);
    this.snapWorldCamera();
  }

  public toggleDoors(): void {
    this.doorsOpen = !this.doorsOpen;
    this.audio.playDoor();
  }

  public cycleCamera(): void {
    this.cameraMode = this.cameraMode === 'third' ? 'hood' : this.cameraMode === 'hood' ? 'first' : 'third';
  }

  public getPlayerWorldCoords(): { x: number; z: number; heading: number } {
    return this.inCar
      ? { x: this.carState.x, z: this.carState.z, heading: this.carState.heading }
      : { x: this.playerCharX, z: this.playerCharZ, heading: this.playerCharHeading };
  }

  public getGpsRoute(): Array<{ x: number; z: number }> {
    return this.gpsRoute;
  }

  public getTrafficBlips(): Array<{ x: number; z: number; isPolice: boolean }> {
    return this.traffic.map((t) => ({ x: t.x, z: t.z, isPolice: t.isPolice }));
  }

  private getNearbyPoi(): WorldPoi | null {
    const pos = this.getPlayerWorldCoords();
    let best: WorldPoi | null = null;
    let bestD = 26;
    for (const poi of WORLD_POIS) {
      const d = Math.hypot(poi.x - pos.x, poi.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = poi;
      }
    }
    return best;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!this.keys.has(e.code)) this.justPressed.add(e.code);
    this.keys.add(e.code);
    this.audio.init();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'garage') return;
    this.garageDragging = true;
    this.garageLastX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.garageDragging || this.mode !== 'garage') return;
    const dx = e.clientX - this.garageLastX;
    this.garageLastX = e.clientX;
    this.garageOrbitAngle -= dx * 0.009;
  };

  private onPointerUp = () => {
    this.garageDragging = false;
  };

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    const aspect = w / Math.max(1, h);
    this.menuScene.camera.aspect = aspect;
    this.menuScene.camera.updateProjectionMatrix();
    this.garageCamera.aspect = aspect;
    this.garageCamera.updateProjectionMatrix();
    this.worldCamera.aspect = aspect;
    this.worldCamera.updateProjectionMatrix();
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      if (this.mode === 'menu') {
        this.menuScene.update(this.elapsed, dt);
        this.renderer.render(this.menuScene.scene, this.menuScene.camera);
      } else if (this.mode === 'garage') {
        if (!this.garageDragging) this.garageOrbitAngle += dt * 0.25;
        this.garageCamera.position.set(
          Math.sin(this.garageOrbitAngle) * 7.6,
          2.35,
          Math.cos(this.garageOrbitAngle) * 7.6,
        );
        this.garageCamera.lookAt(0, 0.9, 0);
        this.renderer.render(this.garageScene, this.garageCamera);
      } else {
        if (!this.paused) this.updateWorld(dt);
        this.renderer.render(this.worldScene, this.worldCamera);
      }

      this.justPressed.clear();
      this.hudTimer += dt;
      if (this.hudTimer >= 0.1) {
        this.hudTimer = 0;
        this.publishHud();
      }

      if (this.isSoftwareGl) afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    tick();
  }

  private updateWorld(dt: number): void {
    const kb = this.settings.keyBindings;

    // 1. Dynamic 24-hour Day / Night Cycle & Weather
    if (this.settings.autoCycleTime) {
      this.settings.timeOfDay = (this.settings.timeOfDay + dt * 0.032) % 24;
    }
    const tod = this.settings.timeOfDay;
    const todInfo = getTimeOfDayActivity(tod);
    this.updateSkyAndLights(tod, todInfo.isNight, dt);

    // 2. Traffic light signal updates
    ROAD_GRAPH.nodes.forEach((node, idx) => {
      if (!node.hasTrafficLight) return;
      const sig = getIntersectionSignal(this.elapsed, idx * 4.5);
      const vis = this.world.trafficLights.find((t) => t.nodeId === node.id);
      if (!vis) return;
      vis.nsRed.emissiveIntensity = sig.nsCar === 'red' ? 2.5 : 0.08;
      vis.nsYellow.emissiveIntensity = sig.nsCar === 'yellow' ? 2.5 : 0.08;
      vis.nsGreen.emissiveIntensity = sig.nsCar === 'green' ? 2.5 : 0.08;
      vis.ewRed.emissiveIntensity = sig.ewCar === 'red' ? 2.5 : 0.08;
      vis.ewYellow.emissiveIntensity = sig.ewCar === 'yellow' ? 2.5 : 0.08;
      vis.ewGreen.emissiveIntensity = sig.ewCar === 'green' ? 2.5 : 0.08;
      vis.walkNS.emissiveIntensity = sig.nsPedWalk ? 2.2 : 0.08;
      vis.walkEW.emissiveIntensity = sig.ewPedWalk ? 2.2 : 0.08;
    });

    // 3. Camera toggle & Door toggle
    if (this.justPressed.has(kb.camera)) this.cycleCamera();
    if (this.justPressed.has(kb.doors)) this.toggleDoors();

    // 4. Interaction / Enter-Exit vehicle
    if (this.justPressed.has(kb.interact)) {
      const poi = this.getNearbyPoi();
      if (poi && (!this.inCar || poi.kind === 'gas_station' || poi.kind === 'garage' || poi.kind === 'dealership' || poi.kind === 'race_event' || poi.kind === 'car_wash' || poi.kind === 'cafe' || poi.kind === 'choyxona' || poi.kind === 'restaurant')) {
        this.callbacks.onInteractPoi(poi);
      } else if (this.inCar && this.carState.speedKmh < 18) {
        // Exit vehicle smoothly beside driver door
        this.inCar = false;
        this.doorsOpen = true;
        this.playerCharX = this.carState.x + Math.cos(this.carState.heading) * 2.1;
        this.playerCharZ = this.carState.z - Math.sin(this.carState.heading) * 2.1;
        this.playerCharY = 0;
        this.playerCharHeading = this.carState.heading;
        this.playerChar.group.visible = true;
        this.audio.playDoor();
      } else if (!this.inCar) {
        const dCar = Math.hypot(this.playerCharX - this.carState.x, this.playerCharZ - this.carState.z);
        if (dCar < 5.0) {
          this.inCar = true;
          this.doorsOpen = false;
          this.playerChar.group.visible = false;
          this.audio.playDoor();
        }
      }
    }

    // 5. Player Car Driving OR On-Foot GTA Controls
    const weatherFx = getWeatherEffects(this.settings.weather);
    const forward = this.keys.has(kb.forward) || this.keys.has('ArrowUp');
    const backward = this.keys.has(kb.backward) || this.keys.has('ArrowDown');
    const left = this.keys.has(kb.left) || this.keys.has('ArrowLeft');
    const right = this.keys.has(kb.right) || this.keys.has('ArrowRight');
    const handbrake = this.keys.has(kb.handbrake);
    const nitro = this.keys.has(kb.nitro) || this.keys.has('ShiftRight');

    if (this.inCar) {
      const tunedSpec = computeUpgradedPhysics(this.playerCarSpec.physics, this.playerCust);
      stepCarPhysics(
        this.carState,
        {
          throttle: forward ? 1 : 0,
          brake: backward ? 1 : 0,
          steer: (left ? 1 : 0) - (right ? 1 : 0),
          handbrake,
          nitro,
          shiftUp: this.justPressed.has('KeyQ'),
          shiftDown: this.justPressed.has('KeyR'),
        },
        tunedSpec,
        dt,
        this.world.colliders,
        this.playerColliderProfile,
        weatherFx.gripMultiplier,
      );
      this.carState.y = groundHeightAt(this.carState.x, this.carState.z);

      // Parked cars real mass/momentum OBB collision check
      for (let pi = 0; pi < this.world.parkedCars.length; pi++) {
        const pc = this.world.parkedCars[pi];
        const hit = resolveCarVsCarMomentum(
          this.carState,
          this.playerColliderProfile,
          { x: pc.x, z: pc.z, vx: 0, vz: 0, heading: pc.heading },
          pc.profile,
          true,
        );
        if (hit && hit.impactSpeedMs > 1.8) {
          this.carState.collidedIntensity = Math.max(this.carState.collidedIntensity, Math.min(1, hit.impactSpeedMs / 22));
          this.carState.lastImpactZone = hit.zoneA;
          this.carState.suspensionBounceVel = Math.min(1.5, this.carState.suspensionBounceVel + hit.suspensionImpulseA);
        }
      }

      if (this.carState.collidedIntensity > 0.22) {
        this.audio.playCollision(this.carState.collidedIntensity);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + this.carState.collidedIntensity * 0.55);
      }
    } else {
      // On-foot movement, sprint, jump
      const speed = nitro ? 9.5 : 5.2;
      let moveX = 0;
      let moveZ = 0;
      if (left) this.playerCharHeading += 2.6 * dt;
      if (right) this.playerCharHeading -= 2.6 * dt;
      const moveDir = (forward ? 1 : 0) - (backward ? 1 : 0);
      if (moveDir !== 0) {
        moveX = Math.sin(this.playerCharHeading) * moveDir * speed;
        moveZ = Math.cos(this.playerCharHeading) * moveDir * speed;
        this.playerCharX += moveX * dt;
        this.playerCharZ += moveZ * dt;
      }
      if (this.justPressed.has(kb.handbrake) && this.playerCharY <= 0.01) {
        this.playerCharVy = 6.2;
      }
      this.playerCharVy -= 16 * dt;
      this.playerCharY += this.playerCharVy * dt;
      const gY = groundHeightAt(this.playerCharX, this.playerCharZ);
      if (this.playerCharY < gY) {
        this.playerCharY = gY;
        this.playerCharVy = 0;
      }
      this.playerChar.group.position.set(this.playerCharX, this.playerCharY, this.playerCharZ);
      this.playerChar.group.rotation.y = this.playerCharHeading;
      this.playerChar.setPoseLocomotion(moveDir !== 0 ? (nitro ? 1 : 0.5) : 0, this.elapsed, this.playerCharY > gY + 0.08);
    }

    // Update car mesh transform, suspension bounce, wheel spin, steering, door hinges, visual damage & night lights
    if (this.playerCarBuilt) {
      this.playerCarBuilt.group.position.set(
        this.carState.x,
        this.carState.y + this.carState.suspensionBounce,
        this.carState.z,
      );
      this.playerCarBuilt.group.rotation.y = this.carState.heading;
      this.playerCarBuilt.bodyTilt.rotation.z = this.carState.bodyRoll;
      this.playerCarBuilt.bodyTilt.rotation.x = this.carState.bodyPitch;
      this.playerCarBuilt.frontSteerPivots.forEach((p) => (p.rotation.y = this.carState.steerAngle));
      this.playerCarBuilt.wheels.forEach((w) => (w.rotation.x = this.carState.wheelSpin));
      const targetDoor = this.doorsOpen ? 0.95 : 0;
      this.carState.doorLeftOpen += (targetDoor - this.carState.doorLeftOpen) * Math.min(1, dt * 7);
      this.carState.doorRightOpen += (targetDoor - this.carState.doorRightOpen) * Math.min(1, dt * 7);
      this.playerCarBuilt.doorLeftPivot.rotation.y = -this.carState.doorLeftOpen;
      this.playerCarBuilt.doorRightPivot.rotation.y = this.carState.doorRightOpen;
      this.playerCarBuilt.applyDamage?.(this.carState.damage);
      this.playerCarBuilt.setNightLights(todInfo.isNight || weatherFx.headlightsRequired, this.carState.braking);
    }

    // 6. Update AI Traffic (obeys traffic lights, crosswalks, mass/momentum car-vs-car collisions, police pursuit)
    let nearestPoliceDist = 9999;
    let collidedWithAi = false;
    this.updateTraffic(dt, todInfo.isNight || weatherFx.headlightsRequired, todInfo.trafficDensity, (d) => {
      if (d < nearestPoliceDist) nearestPoliceDist = d;
    }, () => {
      collidedWithAi = true;
    });

    // 7. Update Pedestrians (sidewalks, crosswalks, park, zoo, choyxona, bazaar, bus stops)
    this.updatePedestrians(dt, weatherFx.pedSpeedFactor, todInfo.isNight);

    // 8. Animate Living World: Zoo animals, Birds, Butterflies, Fountain Jets, Car Wash Brushes, Wind Sway & Ocean Waves
    this.world.zooAnimals.forEach((a) => {
      const ang = this.elapsed * a.speed + a.phase;
      a.group.position.set(a.centerX + Math.cos(ang) * a.radius, 0, a.centerZ + Math.sin(ang) * a.radius);
      a.group.rotation.y = -ang;
    });
    this.world.birds.forEach((b) => {
      const ang = this.elapsed * b.speed + b.phase;
      b.group.position.set(
        b.cx + Math.cos(ang) * b.radius,
        b.height + Math.sin(this.elapsed * 0.9 + b.phase) * 2.2,
        b.cz + Math.sin(ang) * b.radius,
      );
      b.group.rotation.y = -ang;
      const flap = Math.sin(this.elapsed * 7.5 + b.phase) * 0.55;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    });
    this.world.butterflies.forEach((bf) => {
      const t = this.elapsed * 1.4 + bf.phase;
      bf.mesh.position.set(bf.cx + Math.sin(t) * 2.8, 1.3 + Math.sin(t * 2.1) * 0.5, bf.cz + Math.cos(t * 0.85) * 2.8);
      bf.mesh.rotation.y = t;
    });
    this.world.fountainJets.forEach((jet, j) => {
      jet.scale.y = 0.82 + Math.sin(this.elapsed * 4.5 + j * 0.9) * 0.22;
    });
    this.world.carWashBrushes.forEach((br, bi) => {
      br.rotation.y += dt * (bi % 2 === 0 ? 4.2 : -4.2);
    });
    const windAmt = weatherFx.windStrength * 0.14;
    this.world.palmCrowns.forEach((c, ci) => {
      c.rotation.z = Math.sin(this.elapsed * (1.6 + weatherFx.windStrength * 1.8) + ci * 0.8) * windAmt;
    });
    const oPos = this.world.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < oPos.count; i += 2) {
      oPos.setY(i, this.world.oceanBaseY[i] + Math.sin(oPos.getX(i) * 0.02 + this.elapsed * 1.2) * (0.42 + weatherFx.windStrength * 0.35));
    }
    oPos.needsUpdate = true;

    // 8A. Animate New Living Map Elements (beacons, searchlights, boats, turbines, radar, foam)
    if (this.world.beaconMats) {
      const pulseA = Math.sin(this.elapsed * 3.8) > 0.25 ? 0xff2244 : 0x550011;
      const pulseB = Math.sin(this.elapsed * 3.8 + Math.PI) > 0.25 ? 0xff2244 : 0x550011;
      if (this.world.beaconMats[0]) this.world.beaconMats[0].color.setHex(pulseA);
      if (this.world.beaconMats[1]) this.world.beaconMats[1].color.setHex(pulseB);
    }
    if (this.world.searchlights) {
      this.world.searchlights.forEach((sl, idx) => {
        sl.rotation.y = Math.sin(this.elapsed * (0.32 + idx * 0.09) + idx * 2.1) * 1.1;
        sl.rotation.x = Math.sin(this.elapsed * 0.25 + idx) * 0.16;
      });
    }
    if (this.world.boatGroups) {
      this.world.boatGroups.forEach((b) => {
        b.group.position.y = b.baseY + Math.sin(this.elapsed * 1.25 + b.phase) * 0.32;
        b.group.rotation.z = Math.sin(this.elapsed * 0.95 + b.phase) * 0.045;
      });
    }
    if (this.world.windTurbineRotors) {
      this.world.windTurbineRotors.forEach((r, idx) => {
        r.rotation.z -= dt * (1.2 + weatherFx.windStrength * 1.6 + (idx % 3) * 0.18);
      });
    }
    if (this.world.radarDish) {
      this.world.radarDish.rotation.y += dt * 1.4;
    }
    if (this.world.foamStrip) {
      this.world.foamStrip.position.z = 681 + Math.sin(this.elapsed * 1.4) * 2.2;
    }

    // 8B. Dynamic Random City Events Rotation
    if (this.activeCityEvent) {
      this.activeCityEvent.timeRemainingSec -= dt;
      if (this.activeCityEvent.kind === 'construction' || this.activeCityEvent.kind === 'breakdown') {
        this.world.eventPropGroup.visible = true;
        this.world.eventPropGroup.position.set(this.activeCityEvent.x, 0, this.activeCityEvent.z);
      } else {
        this.world.eventPropGroup.visible = false;
      }
      if (this.activeCityEvent.timeRemainingSec <= 0) {
        const prev = this.activeCityEvent.kind;
        this.activeCityEvent = null;
        this.world.eventPropGroup.visible = false;
        this.cityEventCooldown = 8;
        if (prev) this.cityEventCooldown = 6;
      }
    } else {
      this.cityEventCooldown -= dt;
      if (this.cityEventCooldown <= 0) {
        this.activeCityEvent = pickNextCityEvent();
      }
    }

    // 9. Police Wanted Heat Update
    if (collidedWithAi) this.callbacks.onTriggerCollisionHeat();
    updateWantedHeat(this.policeState, this.carState.speedKmh, 95, collidedWithAi, nearestPoliceDist, dt);

    // 10. Active Career Event Checkpoint & Timer Logic
    if (this.activeEvent) {
      this.eventElapsed += dt;
      this.eventTimer -= dt;
      const cp = this.activeEvent.checkpoints[this.eventCheckpointIdx];
      const pCoords = this.getPlayerWorldCoords();
      if (Math.hypot(pCoords.x - cp.x, pCoords.z - cp.z) < cp.radius) {
        this.audio.playCheckpoint();
        this.eventCheckpointIdx++;
        if (this.eventCheckpointIdx >= this.activeEvent.checkpoints.length) {
          const finished = this.activeEvent;
          this.activeEvent = null;
          this.checkpointBeacon.visible = false;
          this.clearGpsDestination();
          this.callbacks.onEventFinish(finished, this.eventElapsed, true);
        } else {
          const nextCp = this.activeEvent.checkpoints[this.eventCheckpointIdx];
          this.checkpointBeacon.position.set(nextCp.x, 11, nextCp.z);
          this.setGpsDestination(nextCp.x, nextCp.z, this.activeEvent.title);
        }
      } else if (this.eventTimer <= 0) {
        const failed = this.activeEvent;
        this.activeEvent = null;
        this.checkpointBeacon.visible = false;
        this.clearGpsDestination();
        this.callbacks.onEventFinish(failed, this.eventElapsed, false);
      }
    }

    // 11. GPS Auto-arrival check
    if (!this.activeEvent && this.gpsRoute.length > 0) {
      const end = this.gpsRoute[this.gpsRoute.length - 1];
      const pCoords = this.getPlayerWorldCoords();
      if (Math.hypot(pCoords.x - end.x, pCoords.z - end.z) < 20) {
        this.clearGpsDestination();
      }
    }

    // 12. Camera Rig with Exponential Damping & Speed FOV Kick
    this.updateWorldCamera(dt);

    // 13. Web Audio Live Driving Update
    this.audio.updateDriving(
      this.inCar,
      this.carState.rpm,
      forward ? 1 : 0,
      this.playerCarSpec.physics.engineBaseFreq,
      this.playerCarSpec.physics.cylinders,
      this.carState.isDrifting,
      this.policeState.wantedLevel > 0,
      this.elapsed,
      weatherFx.rainIntensity > 0.2,
    );
  }

  private updateTraffic(
    dt: number,
    isNight: boolean,
    density: number,
    onPoliceDist: (d: number) => void,
    onHitPlayer: () => void,
  ): void {
    const pCoords = this.getPlayerWorldCoords();
    const visibleCount = Math.max(12, Math.round(this.traffic.length * density));
    const blinkOn = Math.floor(this.elapsed * 3.5) % 2 === 0;

    this.traffic.forEach((t, idx) => {
      if (idx >= visibleCount && !t.isPolice) {
        t.model.group.visible = false;
        return;
      }

      // Police flashing lightbar
      if (t.isPolice && t.model.policeRedMat && t.model.policeBlueMat) {
        const chase = this.policeState.wantedLevel > 0;
        const flash = Math.floor(this.elapsed * 8) % 2 === 0;
        t.model.policeRedMat.emissiveIntensity = chase && flash ? 3.0 : 0.25;
        t.model.policeBlueMat.emissiveIntensity = chase && !flash ? 3.0 : 0.25;
        onPoliceDist(Math.hypot(t.x - pCoords.x, t.z - pCoords.z));
      }
      if (t.isStreetCleaner && t.model.beaconMat) {
        t.model.beaconMat.emissiveIntensity = blinkOn ? 2.6 : 0.35;
      }

      const distPlayer = Math.hypot(t.x - pCoords.x, t.z - pCoords.z);
      t.model.group.visible = distPlayer < 460 || t.isPolice;

      let mustStop = false;
      // Check traffic light signal ahead (skip distant vehicles for FPS)
      if (distPlayer < 260) {
        for (let ni = 0; ni < ROAD_GRAPH.nodes.length; ni++) {
          const node = ROAD_GRAPH.nodes[ni];
          if (!node.hasTrafficLight) continue;
          const dx = node.x - t.x;
          const dz = node.z - t.z;
          if (t.axis === 'NS' && Math.abs(dx) < 12) {
            const dist = Math.abs(dz);
            const approaching = t.dir === 1 ? dz > 0 : dz < 0;
            if (shouldVehicleStopForSignal('NS', dist, approaching, getIntersectionSignal(this.elapsed, ni * 4.5))) {
              mustStop = true;
              break;
            }
          } else if (t.axis === 'EW' && Math.abs(dz) < 12) {
            const dist = Math.abs(dx);
            const approaching = t.dir === 1 ? dx > 0 : dx < 0;
            if (shouldVehicleStopForSignal('EW', dist, approaching, getIntersectionSignal(this.elapsed, ni * 4.5))) {
              mustStop = true;
              break;
            }
          }
        }
      }

      // Real OBB mass/momentum collision with player vehicle!
      if (t.knockCooldown > 0) t.knockCooldown -= dt;
      if (this.inCar && distPlayer < this.playerColliderProfile.broadPhaseRadius + t.profile.broadPhaseRadius + 1.5) {
        const aiState = {
          x: t.x,
          z: t.z,
          vx: Math.sin(t.heading) * t.speed + t.vx,
          vz: Math.cos(t.heading) * t.speed + t.vz,
          heading: t.heading,
        };
        const hit = resolveCarVsCarMomentum(
          this.carState,
          this.playerColliderProfile,
          aiState,
          t.profile,
          false,
        );
        if (hit && hit.collided) {
          t.x = aiState.x;
          t.z = aiState.z;
          t.vx = (aiState.vx - Math.sin(t.heading) * t.speed) * 0.55;
          t.vz = (aiState.vz - Math.cos(t.heading) * t.speed) * 0.55;
          t.speed *= 0.4;
          t.knockCooldown = 1.2;
          mustStop = true;
          if (hit.impactSpeedMs > 2.2) {
            onHitPlayer();
            const norm = Math.min(1, hit.impactSpeedMs / 22);
            this.audio.playCollision(norm);
            this.cameraTrauma = Math.min(1, this.cameraTrauma + norm * 0.52);
            this.carState.lastImpactZone = hit.zoneA;
            this.carState.suspensionBounceVel = Math.min(1.5, this.carState.suspensionBounceVel + hit.suspensionImpulseA);
          }
        }
      }

      // Decay knockback impulse smoothly
      t.x += t.vx * dt;
      t.z += t.vz * dt;
      t.vx *= Math.exp(-3.8 * dt);
      t.vz *= Math.exp(-3.8 * dt);

      // Police chase steering if wanted
      if (t.isPolice && this.policeState.wantedLevel > 0 && distPlayer < 210 && distPlayer > 8) {
        const dx = pCoords.x - t.x;
        const dz = pCoords.z - t.z;
        const len = Math.hypot(dx, dz) || 1;
        const chaseSpeed = 18 + this.policeState.wantedLevel * 2.2;
        t.x += (dx / len) * chaseSpeed * dt;
        t.z += (dz / len) * chaseSpeed * dt;
        t.heading = Math.atan2(dx, dz);
      } else if (t.knockCooldown <= 0.3) {
        const tgt = mustStop ? 0 : t.targetSpeed;
        t.speed += (tgt - t.speed) * Math.min(1, dt * 4.5);
        if (t.axis === 'NS') {
          t.z += t.dir * t.speed * dt;
          if (t.z > 595) t.z = -595;
          if (t.z < -595) t.z = 595;
          t.heading = t.dir === 1 ? 0 : Math.PI;
        } else {
          t.x += t.dir * t.speed * dt;
          if (t.x > 595) t.x = -595;
          if (t.x < -595) t.x = 595;
          t.heading = t.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        }
      }

      t.model.group.position.set(t.x, 0, t.z);
      t.model.group.rotation.y = t.heading;
      if (distPlayer < 200) {
        t.wheelSpin += t.speed * dt * 2.4;
        t.model.wheels.forEach((w) => (w.rotation.x = t.wheelSpin));
      }
      t.model.setNightLights(isNight, mustStop);
      if (t.model.setHazards) t.model.setHazards(t.knockCooldown > 0 && blinkOn);
    });
  }

  private updatePedestrians(dt: number, weatherSpeedFactor = 1.0, isNight = false): void {
    const pCoords = this.getPlayerWorldCoords();
    this.peds.forEach((p, idx) => {
      // Quiet neighborhoods slightly at night (keep core downtown & choyxona lively)
      const nightHide = isNight && idx % 3 === 0 && p.mode !== 'choyxona';
      const dist = Math.hypot(p.x - pCoords.x, p.z - pCoords.z);
      if (nightHide || dist > 320) {
        p.model.group.visible = false;
        return;
      }
      p.model.group.visible = true;

      let moving = true;
      const spd = p.speed * weatherSpeedFactor;
      if (p.mode === 'sidewalk') {
        if (p.axis === 'NS') {
          p.z += p.dir * spd * dt;
          if (p.z > 580 || p.z < -580) p.dir = (p.dir * -1) as 1 | -1;
          p.heading = p.dir === 1 ? 0 : Math.PI;
        } else {
          p.x += p.dir * spd * dt;
          if (p.x > 580 || p.x < -580) p.dir = (p.dir * -1) as 1 | -1;
          p.heading = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        }
      } else if (p.mode === 'crossing' && p.crossNodeId) {
        const nodeIdx = ROAD_GRAPH.nodes.findIndex((n) => n.id === p.crossNodeId);
        const node = ROAD_GRAPH.nodes[nodeIdx];
        const sig = getIntersectionSignal(this.elapsed, nodeIdx * 4.5);
        const canWalk = p.axis === 'EW' ? sig.nsPedWalk : sig.ewPedWalk;
        const limit = 11.5;
        const offset = p.axis === 'EW' ? p.x - node.x : p.z - node.z;
        const nearCurb = Math.abs(offset) >= limit - 0.5;
        if (nearCurb && !canWalk) {
          moving = false;
        } else {
          if (p.axis === 'EW') {
            p.x += p.dir * spd * dt;
            if (Math.abs(p.x - node.x) > limit) p.dir = (p.dir * -1) as 1 | -1;
            p.heading = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            p.z += p.dir * spd * dt;
            if (Math.abs(p.z - node.z) > limit) p.dir = (p.dir * -1) as 1 | -1;
            p.heading = p.dir === 1 ? 0 : Math.PI;
          }
        }
      } else if (p.mode === 'park') {
        const ang = this.elapsed * (0.14 * weatherSpeedFactor) + p.phase;
        p.x = Math.cos(ang) * 28;
        p.z = 300 + Math.sin(ang) * 28;
        p.heading = -ang;
      } else if (p.mode === 'zoo') {
        const ang = this.elapsed * 0.12 + p.phase;
        p.x = 300 + Math.cos(ang) * 26;
        p.z = 408 + Math.sin(ang) * 44;
        p.heading = -ang;
      } else {
        moving = false;
      }

      p.model.group.position.set(p.x, 0, p.z);
      p.model.group.rotation.y = p.heading;
      if (dist < 140) {
        p.model.setPoseLocomotion(moving ? 0.55 * weatherSpeedFactor : 0, this.elapsed + p.phase, false);
      }
    });
  }

  private updateSkyAndLights(hour: number, isNight: boolean, dt: number): void {
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const sunY = Math.sin(sunAngle) * 260;
    const sunX = Math.cos(sunAngle) * 260;
    const daylight = Math.max(0, Math.sin(sunAngle));
    const fx = getWeatherEffects(this.settings.weather);

    const pCoords = this.getPlayerWorldCoords();
    this.sunLight.position.set(pCoords.x + sunX * 0.45, Math.max(25, sunY), pCoords.z + 95);
    this.sunLight.target.position.set(pCoords.x, 0, pCoords.z);

    // Storm lightning flash
    if (fx.thunderEnabled) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 7 + Math.random() * 10;
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.5);

    // Wet road sheen, dark tarmac tint & reflective puddles (synced across EW + NS + intersection pads)
    this.world.puddleMesh.visible = fx.roadWetness > 0.35;
    const roadRough = 0.78 - fx.roadWetness * 0.38;
    const tarmacShade = 1.0 - fx.roadWetness * 0.42;
    [this.world.asphaltMat, this.world.ewAsphaltMat, this.world.nsAsphaltMat].forEach((m) => {
      if (!m) return;
      m.roughness = roadRough;
      m.color.setRGB(tarmacShade * 0.96, tarmacShade * 0.98, tarmacShade);
    });

    const isSunset = hour >= 16.5 && hour <= 19.5;
    this.skyUniforms.uTime.value = this.elapsed;
    this.skyDome.position.set(pCoords.x, 0, pCoords.z);
    // Keep sun visually framed ahead along the northern horizon during golden sunset!
    this.skyUniforms.uSunDir.value
      .set(isSunset ? -0.18 : sunX / 260, isSunset ? 0.14 : Math.max(-0.2, sunY / 260), isSunset ? -0.97 : -0.55)
      .normalize();

    if (fx.rainIntensity > 0) {
      this._skyColor.setHex(fx.thunderEnabled ? 0x1e293b : 0x334155);
      this.skyUniforms.uTopColor.value.setHex(fx.thunderEnabled ? 0x0f172a : 0x1e293b);
      this.skyUniforms.uMidColor.value.setHex(fx.thunderEnabled ? 0x1e293b : 0x334155);
      this.skyUniforms.uHorizonColor.value.copy(this._skyColor);
      this.skyUniforms.uCloudOpacity.value = 0.85;
      this.skyUniforms.uSunIntensity.value = 0.08 + this.lightningFlash * 1.4;
      this.sunLight.intensity = 0.55 + this.lightningFlash * 2.8;
      this.hemiLight.intensity = 0.62 + this.lightningFlash * 1.1;
      this.rainLines.visible = true;
      this.rainLines.position.set(pCoords.x, 0, pCoords.z);
      const rArr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpeed = 34 + fx.rainIntensity * 22;
      const windDrift = fx.windStrength * 11;
      const streakLen = 1.35 + fx.rainIntensity * 0.75;
      const slantX = -0.18 - fx.windStrength * 0.38;
      for (let i = 0; i < rArr.count; i += 2) {
        let x = rArr.getX(i) + windDrift * dt;
        let y = rArr.getY(i) - fallSpeed * dt;
        const z = rArr.getZ(i);
        if (y < 0) y = 40;
        if (x > 45) x = -45;
        rArr.setXYZ(i, x, y, z);
        rArr.setXYZ(i + 1, x + slantX, y - streakLen, z);
      }
      rArr.needsUpdate = true;
    } else if (this.settings.weather === 'fog') {
      this._skyColor.setHex(0x9aa9bc);
      this.skyUniforms.uTopColor.value.setHex(0x64748b);
      this.skyUniforms.uMidColor.value.setHex(0x8899ad);
      this.skyUniforms.uHorizonColor.value.copy(this._skyColor);
      this.skyUniforms.uCloudOpacity.value = 0.65;
      this.skyUniforms.uSunIntensity.value = 0.28;
      this.sunLight.intensity = 0.85;
      this.hemiLight.intensity = 0.85;
      this.rainLines.visible = false;
    } else if (this.settings.weather === 'cloudy') {
      this._skyColor.setHex(0xa8b8cc);
      this.skyUniforms.uTopColor.value.setHex(0x4f647d);
      this.skyUniforms.uMidColor.value.setHex(0x7c8fa6);
      this.skyUniforms.uHorizonColor.value.copy(this._skyColor);
      this.skyUniforms.uCloudOpacity.value = 0.78;
      this.skyUniforms.uSunIntensity.value = 0.35;
      this.sunLight.intensity = 1.05;
      this.hemiLight.intensity = 0.92;
      this.rainLines.visible = false;
    } else if (isSunset) {
      // Iconic Miami Sunset: Deep violet zenith -> magenta-rose mid -> golden-amber horizon!
      this._skyColor.setHex(0xe88d67);
      this.skyUniforms.uTopColor.value.setHex(0x28184a);
      this.skyUniforms.uMidColor.value.setHex(0x9a3d72);
      this.skyUniforms.uHorizonColor.value.copy(this._skyColor);
      this.skyUniforms.uSunColor.value.setHex(0xffe19c);
      this.skyUniforms.uCloudOpacity.value = 0.46;
      this.skyUniforms.uSunIntensity.value = 1.15;
      this.sunLight.color.setHex(0xffab66);
      this.sunLight.intensity = 1.72;
      this.hemiLight.color.setHex(0xd68bb2);
      this.hemiLight.intensity = 0.88;
      this.rainLines.visible = false;
    } else if (isNight) {
      this._skyColor.setHex(0x16223d);
      this.skyUniforms.uTopColor.value.setHex(0x040712);
      this.skyUniforms.uMidColor.value.setHex(0x0b1530);
      this.skyUniforms.uHorizonColor.value.copy(this._skyColor);
      this.skyUniforms.uSunIntensity.value = 0.0;
      this.skyUniforms.uCloudOpacity.value = 0.22;
      this.sunLight.color.setHex(0x64748b);
      this.sunLight.intensity = 0.45;
      this.hemiLight.color.setHex(0x293b5e);
      this.hemiLight.intensity = 0.56;
      this.rainLines.visible = false;
    } else {
      // Crisp bright daylight azure sky
      this._skyColor.setHex(0x9ad4f5);
      this.skyUniforms.uTopColor.value.setHex(0x1d68b8);
      this.skyUniforms.uMidColor.value.setHex(0x5caee6);
      this.skyUniforms.uHorizonColor.value.copy(this._skyColor);
      this.skyUniforms.uSunColor.value.setHex(0xfff5d6);
      this.skyUniforms.uCloudOpacity.value = 0.36;
      this.skyUniforms.uSunIntensity.value = 0.9;
      this.sunLight.color.setHex(0xfff6e5);
      this.sunLight.intensity = 1.45 + daylight * 0.8;
      this.hemiLight.color.setHex(0xbae6fd);
      this.hemiLight.intensity = 0.88;
      this.rainLines.visible = false;
    }

    this.worldScene.background = this._skyColor;
    if (this.worldScene.fog instanceof THREE.FogExp2) {
      this.worldScene.fog.color.copy(this._skyColor);
      this.worldScene.fog.density = fx.fogDensity * (isSunset ? 0.72 : 0.82);
    }

    // Toggle street lights, warm glow pools, searchlights, tower windows, stars & moon
    const duskOrNight = isNight || isSunset;
    this.world.streetLampBulbs.emissiveIntensity = isNight ? 2.9 : isSunset ? 1.55 : 0.15;
    if (this.world.lampGlowMat) {
      this.world.lampGlowMat.opacity = isNight ? 0.52 : isSunset ? 0.30 : 0.04;
    }
    const winEmissive = isNight ? 1.45 : isSunset ? 0.62 : 0.10;
    this.world.buildingWindowMat.emissiveIntensity = winEmissive;
    if (this.world.extraWindowMats) {
      this.world.extraWindowMats.forEach((m) => (m.emissiveIntensity = winEmissive));
    }
    if (this.world.searchlights) {
      this.world.searchlights.forEach((sl) => (sl.visible = duskOrNight && fx.rainIntensity === 0));
    }
    (this.stars.material as THREE.PointsMaterial).opacity = isNight && fx.rainIntensity === 0 ? 0.9 : 0.0;
    this.moonMesh.visible = isNight && fx.rainIntensity === 0;
  }

  private updateWorldCamera(dt: number): void {
    const damp = 1 - Math.exp(-8.5 * dt);
    if (this.inCar) {
      const fx = Math.sin(this.carState.heading);
      const fz = Math.cos(this.carState.heading);
      if (this.cameraMode === 'third') {
        const dist = 8.4 + Math.min(2.6, this.carState.speedKmh * 0.008);
        this._camPos.set(this.carState.x - fx * dist, this.carState.y + 3.25, this.carState.z - fz * dist);
        this._camLook.set(this.carState.x + fx * 6.5, this.carState.y + 1.2, this.carState.z + fz * 6.5);
      } else if (this.cameraMode === 'hood') {
        this._camPos.set(this.carState.x + fx * 0.9, this.carState.y + 1.25, this.carState.z + fz * 0.9);
        this._camLook.set(this.carState.x + fx * 22, this.carState.y + 1.0, this.carState.z + fz * 22);
      } else {
        // First-person cockpit view
        this._camPos.set(this.carState.x - fx * 0.15, this.carState.y + 1.18, this.carState.z - fz * 0.15);
        this._camLook.set(this.carState.x + fx * 24, this.carState.y + 1.05, this.carState.z + fz * 24);
      }
      const targetFov = 60 + Math.min(18, this.carState.speedKmh * 0.055);
      if (Math.abs(this.worldCamera.fov - targetFov) > 0.1) {
        this.worldCamera.fov += (targetFov - this.worldCamera.fov) * damp;
        this.worldCamera.updateProjectionMatrix();
      }
    } else {
      const fx = Math.sin(this.playerCharHeading);
      const fz = Math.cos(this.playerCharHeading);
      if (this.cameraMode === 'first') {
        this._camPos.set(this.playerCharX, this.playerCharY + 1.65, this.playerCharZ);
        this._camLook.set(this.playerCharX + fx * 14, this.playerCharY + 1.55, this.playerCharZ + fz * 14);
      } else {
        this._camPos.set(this.playerCharX - fx * 5.2, this.playerCharY + 2.45, this.playerCharZ - fz * 5.2);
        this._camLook.set(this.playerCharX + fx * 4.5, this.playerCharY + 1.4, this.playerCharZ + fz * 4.5);
      }
    }

    // Apply decaying trauma shake on hard collisions
    if (this.cameraTrauma > 0.001) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.65;
      this._camPos.x += (Math.random() - 0.5) * shake;
      this._camPos.y += (Math.random() - 0.5) * shake;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.1);
    }

    this.worldCamera.position.lerp(this._camPos, damp);
    this._curLook.lerp(this._camLook, damp);
    this.worldCamera.lookAt(this._curLook);
    this._tmpVec.copy(this._camPos);
  }

  private publishHud(): void {
    const coords = this.getPlayerWorldCoords();
    const region = getRegionAt(coords.x, coords.z);
    const todInfo = getTimeOfDayActivity(this.settings.timeOfDay);
    const hint = getTurnHint(coords.x, coords.z, coords.heading, this.gpsRoute);
    this.callbacks.onHudUpdate({
      speedKmh: Math.round(this.carState.speedKmh),
      rpm: Math.round(this.carState.rpm),
      gear: this.carState.gear,
      nitro: Math.round(this.carState.nitro),
      fuel: Math.round(this.carState.fuel),
      condition: Math.round(this.carState.condition),
      isDrifting: this.carState.isDrifting,
      inCar: this.inCar,
      cameraMode: this.cameraMode,
      vehicleName: this.playerCarSpec.name,
      regionName: region.name,
      timeOfDay: this.settings.timeOfDay,
      timeLabel: todInfo.label,
      weather: this.settings.weather,
      wantedLevel: this.policeState.wantedLevel,
      playerX: coords.x,
      playerZ: coords.z,
      heading: coords.heading,
      gpsDistanceM: this.gpsRoute.length > 1 ? Math.round(getRouteLengthMeters(this.gpsRoute)) : 0,
      gpsInstruction: hint.instruction,
      gpsTargetName: this.gpsTargetName,
      nearbyPoi: this.getNearbyPoi(),
      activeEventTitle: this.activeEvent?.title ?? null,
      eventCheckpointIdx: this.eventCheckpointIdx,
      eventCheckpointTotal: this.activeEvent?.checkpoints.length ?? 0,
      eventTimeLeft: Math.max(0, Math.round(this.eventTimer)),
      menuShowcaseName: this.menuScene.getShowcaseVehicleName(),
      doorsOpen: this.doorsOpen,
      damageOverall: Math.round(this.carState.damage.overall),
      lastImpactZone: this.carState.lastImpactZone,
      damageZones: {
        front: Math.round(this.carState.damage.frontBumper),
        rear: Math.round(this.carState.damage.rearBumper),
        left: Math.round(this.carState.damage.leftSide),
        right: Math.round(this.carState.damage.rightSide),
        headlightsBroken: this.carState.damage.headlightsBroken,
        taillightsBroken: this.carState.damage.taillightsBroken,
      },
      weatherLabel: getWeatherEffects(this.settings.weather).label,
      activeCityEventTitle: this.activeCityEvent?.title ?? null,
      activeCityEventDetail: this.activeCityEvent?.detail ?? null,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.menuScene.dispose();
    this.textures.dispose();
    this.audio.dispose();
    if (this.envMap) this.envMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

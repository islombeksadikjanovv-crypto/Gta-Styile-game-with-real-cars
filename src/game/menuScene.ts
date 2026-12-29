import * as THREE from 'three';
import { MENU_SHOWCASE_IDS, getVehicleById, createDefaultCustomization } from './vehicles';
import { buildVehicleModel, BuiltVehicle } from './vehicleBuilder';
import { buildCharacterModel, ArticulatedCharacter } from './characterBuilder';
import { ProceduralTexturePack } from './textures';

export interface MiamiMenuSceneHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (elapsedSec: number, dt: number) => void;
  setShowcaseIndex: (idx: number) => void;
  setExternalVehicleBuilder: (builder: (vehicleId: string) => BuiltVehicle | null) => void;
  refreshShowcase: () => void;
  getShowcaseVehicleName: () => string;
  getShowcaseIndex: () => number;
  dispose: () => void;
}

function makePalmFrondGeo(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.85, 3.2, 2, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = Math.max(0, pos.getY(i) + 1.6);
    const t = Math.min(1, Math.max(0, vy / 3.2));
    const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * 1.1;
    pos.setXYZ(i, vx * w, Math.sin(t * Math.PI * 0.78) * 0.55 - t * t * 1.25 - Math.abs(vx) * 0.2, vy);
  }
  geo.computeVertexNormals();
  return geo;
}

function createPalmTree(
  height: number,
  leanX: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  coconutMat: THREE.Material,
  frondGeo: THREE.BufferGeometry,
): { group: THREE.Group; crown: THREE.Group } {
  const g = new THREE.Group();
  const segs = 6;
  const segH = height / segs;
  let px = 0;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const nx = leanX * t1 * t1;
    const rBot = THREE.MathUtils.lerp(0.28, 0.15, t0);
    const rTop = THREE.MathUtils.lerp(0.28, 0.15, t1);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH * 1.12, 7), trunkMat);
    seg.position.set((px + nx) * 0.5, (i + 0.5) * segH, 0);
    seg.rotation.z = -(nx - px) / segH;
    g.add(seg);
    px = nx;
  }
  const crown = new THREE.Group();
  crown.position.set(px, height - 0.1, 0);
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), coconutMat);
    nut.position.set(Math.cos(a) * 0.24, -0.2, Math.sin(a) * 0.24);
    crown.add(nut);
  }
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 8) * Math.PI * 2 + (i % 2) * 0.2;
    const f = new THREE.Mesh(frondGeo, leafMat);
    f.rotation.x = i % 2 === 0 ? 0.24 : -0.1;
    const sc = i % 2 === 0 ? 1.0 : 0.78;
    f.scale.setScalar(sc);
    pivot.add(f);
    crown.add(pivot);
  }
  g.add(crown);
  return { group: g, crown };
}

export function createMiamiMenuScene(
  textures: ProceduralTexturePack,
  envMap: THREE.Texture | null,
): MiamiMenuSceneHandle {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x28143e);
  scene.fog = new THREE.FogExp2(0x883b62, 0.0046);
  if (envMap) scene.environment = envMap;

  const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.2, 520);

  // Rich atmospheric sunset sky dome shader (matching the upgraded open world!)
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x180e3b) },
    uMidColor: { value: new THREE.Color(0x9a306d) },
    uHorizonColor: { value: new THREE.Color(0xf69259) },
    uSunDir: { value: new THREE.Vector3(0.08, 0.13, -0.99).normalize() },
    uSunColor: { value: new THREE.Color(0xffe5a8) },
    uTime: { value: 0 },
  };
  const skyGeo = new THREE.SphereGeometry(360, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.82, h));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sd, 10.0) * 0.52 + pow(sd, 56.0) * 0.6;
        float disc = smoothstep(0.9945, 0.9978, sd) * 2.0;
        col += uSunColor * (halo + disc) * smoothstep(-0.06, 0.05, d.y);

        if (d.y > 0.03) {
          vec2 uv = d.xz / (d.y + 0.16) * 1.4;
          uv.x += uTime * 0.015;
          float c = fbm(uv);
          float m = smoothstep(0.45, 0.78, c) * smoothstep(0.03, 0.24, d.y) * 0.48;
          vec3 cloudCol = mix(uMidColor * 1.15, mix(uHorizonColor, uSunColor, 0.58), 0.55 + 0.45 * pow(sd, 3.0));
          col = mix(col, cloudCol, m);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Lighting rig (balanced warm sunset key + crisp cyan rim so the Ferrari pops!)
  const hemi = new THREE.HemisphereLight(0xe292bc, 0x261538, 1.05);
  scene.add(hemi);
  const keySun = new THREE.DirectionalLight(0xffa463, 2.25);
  keySun.position.set(12, 10, -24);
  scene.add(keySun);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
  rimLight.position.set(-14, 9, 18);
  scene.add(rimLight);
  const frontFill = new THREE.DirectionalLight(0xfce7f3, 0.8);
  frontFill.position.set(8, 6, 14);
  scene.add(frontFill);

  // Crisp coastal asphalt road with raised concrete curbs & yellow dashes
  const menuAsphalt = textures.asphalt.clone();
  menuAsphalt.needsUpdate = true;
  menuAsphalt.rotation = Math.PI / 2;
  menuAsphalt.center.set(0.5, 0.5);
  menuAsphalt.repeat.set(2, 26);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: menuAsphalt,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.04,
    roughness: 0.36,
    metalness: 0.24,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(180, 12.5), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, 0);
  scene.add(road);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  [-6.4, 6.4].forEach((cz) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(180, 0.26, 0.45), curbMat);
    curb.position.set(0, 0.13, cz);
    scene.add(curb);
  });

  // Crisp white shoulder + yellow center dashed lines
  const shMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72 });
  [-5.6, 5.6].forEach((sz) => {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(180, 0.14), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.02, sz);
    scene.add(sh);
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const dashGeo = new THREE.PlaneGeometry(2.6, 0.16);
  for (let x = -54; x <= 54; x += 6) {
    const dash = new THREE.Mesh(dashGeo, lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.022, 0);
    scene.add(dash);
  }

  // Wooden Coastal Boardwalk Promenade separating the road from the sunset bay
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.woodBoardwalk, roughness: 0.8 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(200, 0.36, 5.5), boardwalkMat);
  boardwalk.position.set(0, 0.16, -9.2);
  scene.add(boardwalk);

  // Warm string-light bollards lining the boardwalk
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdf99, fog: false });
  const glowMat = new THREE.MeshBasicMaterial({
    map: textures.glowDisc,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let bx = -44; bx <= 44; bx += 11) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 8), poleMat);
    post.position.set(bx, 0.9, -11.4);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bulbMat);
    orb.position.set(bx, 1.65, -11.4);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), glowMat);
    gl.rotation.x = -Math.PI / 2;
    gl.position.set(bx, 0.36, -11.4);
    scene.add(post, orb, gl);
  }

  // Golden beach sand strip & shimmering sunset ocean bay
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.sand, roughness: 0.88 });
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(240, 20), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, -0.06, -21);
  scene.add(beach);

  const oceanGeo = new THREE.PlaneGeometry(380, 210, 48, 22);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c4a6e,
    bumpMap: textures.waterBump,
    bumpScale: 0.16,
    emissive: 0x2e1848,
    emissiveIntensity: 0.32,
    roughness: 0.14,
    metalness: 0.78,
    clearcoat: 1.0,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -0.35, -135);
  scene.add(ocean);
  const oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
  for (let i = 0; i < oceanBaseY.length; i++) oceanBaseY[i] = oceanGeo.attributes.position.getY(i);

  // Soft sunset sun-path shimmer across the water
  const shimmer = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 130),
    new THREE.MeshBasicMaterial({ map: textures.glowDisc, color: 0xffa65c, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  shimmer.rotation.x = -Math.PI / 2;
  shimmer.position.set(12, -0.14, -92);
  scene.add(shimmer);

  // Towering Glass Skyscraper Skyline across the Sunset Bay (mirrors the upgraded open world!)
  const facadeMats = [
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.buildingWindowDay,
      emissive: 0xffffff,
      emissiveMap: textures.buildingWindowNight,
      emissiveIntensity: 0.72,
      roughness: 0.24,
      metalness: 0.56,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.towerGlassBronzeDay,
      emissive: 0xffffff,
      emissiveMap: textures.towerGlassBronzeNight,
      emissiveIntensity: 0.72,
      roughness: 0.26,
      metalness: 0.62,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.towerGlassCyanDay,
      emissive: 0xffffff,
      emissiveMap: textures.towerGlassCyanNight,
      emissiveIntensity: 0.78,
      roughness: 0.18,
      metalness: 0.66,
    }),
  ];
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2244, fog: false });
  const skylineSpecs: Array<[number, number, number, number, number]> = [
    [-72, -118, 16, 14, 34], [-55, -110, 14, 12, 46], [-38, -106, 16, 14, 38],
    [-22, -114, 15, 14, 52], [-4, -122, 14, 12, 30], [42, -112, 16, 14, 48],
    [58, -106, 18, 14, 62], [76, -114, 16, 14, 42], [92, -120, 16, 14, 36],
  ];
  const searchlights: THREE.Object3D[] = [];
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 16; beamCanvas.height = 128;
  const bCtx = beamCanvas.getContext('2d')!;
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 128);
  bGrad.addColorStop(0.0, 'rgba(200,245,255,0.0)');
  bGrad.addColorStop(0.5, 'rgba(200,245,255,0.14)');
  bGrad.addColorStop(1.0, 'rgba(255,235,190,0.48)');
  bCtx.fillStyle = bGrad; bCtx.fillRect(0, 0, 16, 128);
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const beamGeo = new THREE.CylinderGeometry(8, 0.7, 72, 12, 1, true);
  beamGeo.translate(0, 36, 0);

  skylineSpecs.forEach(([tx, tz, tw, td, th], i) => {
    const fm = facadeMats[i % facadeMats.length];
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), fm);
    shaft.position.set(tx, th * 0.5 - 0.5, tz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.74, th * 0.24, td * 0.74), fm);
    upper.position.set(tx, th + th * 0.12 - 0.5, tz);
    const neonCol = [0x06b6d4, 0xec4899, 0xf59e0b][i % 3];
    const band = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.78, 0.55, td * 0.78), new THREE.MeshBasicMaterial({ color: neonCol, fog: false }));
    band.position.set(tx, th + th * 0.24 - 0.2, tz);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.32, 9, 6), poleMat);
    spire.position.set(tx, th + th * 0.24 + 4.2, tz);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), beaconMat);
    beacon.position.set(tx, th + th * 0.24 + 9.0, tz);
    scene.add(shaft, upper, band, spire, beacon);

    if (i === 3 || i === 6) {
      const piv = new THREE.Group();
      piv.position.set(tx, th + th * 0.24, tz);
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.rotation.z = i === 3 ? -0.22 : 0.24;
      piv.add(cone);
      scene.add(piv);
      searchlights.push(piv);
    }
  });

  // Layered Jagged Alpine Mountain Silhouette along the far horizon
  const mtnMat = new THREE.MeshStandardMaterial({ color: 0x3b2848, roughness: 0.96 });
  [[-120, -195, 58, 42], [-65, -205, 54, 36], [95, -200, 62, 46], [140, -190, 56, 38]].forEach(([mx, mz, mr, mh], i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 10), mtnMat);
    m.position.set(mx, mh * 0.44 - 1, mz);
    m.rotation.y = i * 0.8;
    scene.add(m);
  });

  // Distant Neon Sunset Arch across the water promenade
  const archGlowA = new THREE.MeshBasicMaterial({ color: 0x06b6d4, fog: false });
  const archGlowB = new THREE.MeshBasicMaterial({ color: 0xec4899, fog: false });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.35, 8, 32, Math.PI), archGlowA);
  arch.position.set(-22, -0.2, -52);
  const archB = new THREE.Mesh(new THREE.TorusGeometry(14.3, 0.22, 8, 32, Math.PI), archGlowB);
  archB.position.set(-22, -0.2, -52.5);
  scene.add(arch, archB);

  // Arched Multi-Frond Tropical Palm Trees lining the boardwalk & road
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c402f, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1a683d, roughness: 0.64, side: THREE.DoubleSide });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x402716, roughness: 0.88 });
  const frondGeo = makePalmFrondGeo();
  const palmCrowns: THREE.Object3D[] = [];
  const palmCoords: Array<[number, number, number, number]> = [
    [-22, -10.5, 8.8, -0.8], [-11.5, -10.2, 8.2, 0.9], [9.5, -10.0, 9.2, 1.1],
    [18.5, -10.8, 8.4, -0.9], [28, -11.0, 9.6, 0.8], [-33, -11.5, 8.6, 1.0],
  ];
  palmCoords.forEach(([px, pz, h, lean]) => {
    const p = createPalmTree(h, lean, trunkMat, leafMat, coconutMat, frondGeo);
    p.group.position.set(px, 0, pz);
    scene.add(p.group);
    palmCrowns.push(p.crown);
  });

  // Sidewalk promenade + Sleek LED Streetlamps framing the showcase road
  const walk = new THREE.Mesh(
    new THREE.BoxGeometry(180, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.sidewalk, roughness: 0.72 }),
  );
  walk.position.set(0, 0.12, 13.5);
  scene.add(walk);

  // Bobbing sailboat silhouettes out on the sunset bay
  const boats: Array<{ group: THREE.Group; phase: number }> = [];
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45, side: THREE.DoubleSide });
  [[-16, -68], [26, -78]].forEach(([bx, bz], i) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.0, bz);
    bg.rotation.y = i === 0 ? 0.5 : -0.4;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 6.2), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 6.5, 6), poleMat);
    mast.position.set(0, 3.4, 0.3);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.4, 3), sailMat);
    sail.scale.set(0.12, 1, 1);
    sail.position.set(0, 3.6, -0.9);
    bg.add(hull, mast, sail);
    scene.add(bg);
    boats.push({ group: bg, phase: i * 1.9 });
  });

  // Soft contact shadow disc underneath the hero car (car setup 100% untouched!)
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 3.6),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.62, depthWrite: false }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(2.4, 0.025, 0.6);
  scene.add(shadowDisc);

  const poolMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    color: 0xffe4b5,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-2.4, 0.03, -1.2);
  scene.add(pool);

  // Hero car showcase holder (EXACTLY UNTOUCHED!)
  const carPivot = new THREE.Group();
  carPivot.position.set(2.4, 0, 0.6);
  carPivot.rotation.y = -Math.PI * 0.62;
  scene.add(carPivot);

  let currentIndex = 0;
  let activeBuilt: BuiltVehicle | null = null;
  let rotateTimer = 0;
  let externalBuilder: ((vehicleId: string) => BuiltVehicle | null) | null = null;

  const heroChar: ArticulatedCharacter = buildCharacterModel();
  carPivot.add(heroChar.group);

  const loadCar = (idx: number) => {
    currentIndex = ((idx % MENU_SHOWCASE_IDS.length) + MENU_SHOWCASE_IDS.length) % MENU_SHOWCASE_IDS.length;
    if (activeBuilt) {
      carPivot.remove(activeBuilt.group);
    }
    const spec = getVehicleById(MENU_SHOWCASE_IDS[currentIndex]);
    activeBuilt =
      externalBuilder?.(spec.id) ??
      buildVehicleModel(spec, createDefaultCustomization(spec));
    activeBuilt.setNightLights(true, false);
    carPivot.add(activeBuilt.group);

    const sideOffset = spec.dna.width * 0.48 + 0.22;
    heroChar.group.position.set(sideOffset, 0, spec.dna.cabinOffsetZ - 0.1);
    heroChar.group.rotation.y = Math.PI * 0.56;
  };
  loadCar(0);

  const update = (elapsedSec: number, dt: number) => {
    rotateTimer += dt;
    if (rotateTimer > 11) {
      rotateTimer = 0;
      loadCar(currentIndex + 1);
    }

    skyUniforms.uTime.value = elapsedSec;

    // Gentle ocean wave animation
    const pos = oceanGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const ox = pos.getX(i);
      const oz = pos.getZ(i);
      pos.setY(i, oceanBaseY[i] + Math.sin(ox * 0.055 + elapsedSec * 1.4) * 0.36 + Math.cos(oz * 0.08 + elapsedSec * 1.1) * 0.22);
    }
    pos.needsUpdate = true;

    // Blinking skyline aviation beacons
    beaconMat.color.setHex(Math.sin(elapsedSec * 3.8) > 0.25 ? 0xff2244 : 0x550011);

    // Sweeping searchlight beams
    searchlights.forEach((sl, idx) => {
      sl.rotation.y = Math.sin(elapsedSec * 0.38 + idx * 2.2) * 0.9;
    });

    // Bobbing boats
    boats.forEach((b) => {
      b.group.position.y = Math.sin(elapsedSec * 1.3 + b.phase) * 0.18;
      b.group.rotation.z = Math.sin(elapsedSec * 0.9 + b.phase) * 0.04;
    });

    // Palm fronds gently swaying in coastal breeze
    palmCrowns.forEach((cr, i) => {
      cr.rotation.z = Math.sin(elapsedSec * 1.1 + i * 0.7) * 0.055;
      cr.rotation.x = Math.cos(elapsedSec * 0.8 + i * 0.5) * 0.035;
    });

    heroChar.setPoseLean(elapsedSec);

    // Slow cinematic camera drift keeping LEFT 35% clean calm negative space for menu buttons
    const sway = Math.sin(elapsedSec * 0.22);
    camera.position.set(
      -0.8 + sway * 1.3,
      2.2 + Math.cos(elapsedSec * 0.18) * 0.18,
      8.9 + Math.sin(elapsedSec * 0.14) * 0.6,
    );
    camera.lookAt(0.45, 1.35, -3.5);
  };

  return {
    scene,
    camera,
    update,
    setShowcaseIndex: (idx: number) => {
      rotateTimer = 0;
      loadCar(idx);
    },
    setExternalVehicleBuilder: (builder) => {
      externalBuilder = builder;
    },
    refreshShowcase: () => {
      loadCar(currentIndex);
    },
    getShowcaseVehicleName: () => getVehicleById(MENU_SHOWCASE_IDS[currentIndex]).name,
    getShowcaseIndex: () => currentIndex,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      beamTex.dispose();
      oceanGeo.dispose();
      oceanMat.dispose();
      frondGeo.dispose();
    },
  };
}

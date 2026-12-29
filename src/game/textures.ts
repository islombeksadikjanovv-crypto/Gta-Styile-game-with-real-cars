import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  uzbekWall: THREE.CanvasTexture;
  buildingWindowDay: THREE.CanvasTexture;
  buildingWindowNight: THREE.CanvasTexture;
  towerGlassBronzeDay: THREE.CanvasTexture;
  towerGlassBronzeNight: THREE.CanvasTexture;
  towerGlassCyanDay: THREE.CanvasTexture;
  towerGlassCyanNight: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  woodBoardwalk: THREE.CanvasTexture;
  uzbekTileMosaic: THREE.CanvasTexture;
  circuitBanner: THREE.CanvasTexture;
  billboardMiami: THREE.CanvasTexture;
  billboardAuto: THREE.CanvasTexture;
  highwaySign: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  glowDisc: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  carbon: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Fast deterministic pseudo-random helper so every procedural texture is stable & artifact-free
function hash2(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const textures: THREE.CanvasTexture[] = [];
  const register = (tex: THREE.CanvasTexture, isColor = true, repeatX = 1, repeatY = 1) => {
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  // 1. Crisp Dark Urban Asphalt Albedo (512x512) with subtle aggregate & tire-wear tracks
  const [asphC, asphCtx] = makeCanvas(512, 512);
  asphCtx.fillStyle = '#252932';
  asphCtx.fillRect(0, 0, 512, 512);
  // Subtle wheel-track tonal variation running along V (NS road direction)
  const trackGrad = asphCtx.createLinearGradient(0, 0, 512, 0);
  trackGrad.addColorStop(0.0, 'rgba(15,18,24,0.34)');
  trackGrad.addColorStop(0.18, 'rgba(55,62,74,0.12)');
  trackGrad.addColorStop(0.32, 'rgba(15,18,24,0.22)');
  trackGrad.addColorStop(0.5, 'rgba(46,52,62,0.10)');
  trackGrad.addColorStop(0.68, 'rgba(15,18,24,0.22)');
  trackGrad.addColorStop(0.82, 'rgba(55,62,74,0.12)');
  trackGrad.addColorStop(1.0, 'rgba(15,18,24,0.34)');
  asphCtx.fillStyle = trackGrad;
  asphCtx.fillRect(0, 0, 512, 512);
  // Fine stone aggregate flecks
  for (let i = 0; i < 24000; i++) {
    const x = Math.floor(hash2(i, 1, 3) * 512);
    const y = Math.floor(hash2(i, 2, 7) * 512);
    const v = 26 + Math.floor(hash2(i, 3, 11) * 34);
    const sz = hash2(i, 4, 13) > 0.85 ? 2 : 1;
    asphCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    asphCtx.fillRect(x, y, sz, sz);
  }
  // Subtle patched crack seams
  asphCtx.strokeStyle = 'rgba(16,18,22,0.35)';
  asphCtx.lineWidth = 1.5;
  for (let c = 0; c < 4; c++) {
    asphCtx.beginPath();
    let cx = hash2(c, 1, 21) * 512;
    let cy = hash2(c, 2, 23) * 512;
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash2(c, s, 29) - 0.5) * 44;
      cy += hash2(c, s, 31) * 34;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }
  const asphalt = register(new THREE.CanvasTexture(asphC), true, 1, 1);

  // 2. Asphalt Bump Map (512x512)
  const [asphBC, asphBCtx] = makeCanvas(512, 512);
  asphBCtx.fillStyle = '#808080';
  asphBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 20000; i++) {
    const x = Math.floor(hash2(i, 5, 41) * 512);
    const y = Math.floor(hash2(i, 6, 43) * 512);
    const v = 72 + Math.floor(hash2(i, 7, 47) * 110);
    asphBCtx.fillStyle = `rgb(${v},${v},${v})`;
    asphBCtx.fillRect(x, y, 2, 2);
  }
  const asphaltBump = register(new THREE.CanvasTexture(asphBC), false, 1, 1);

  // 3. Crisp Zebra Crosswalk (512x128)
  const [cwC, cwCtx] = makeCanvas(512, 128);
  cwCtx.fillStyle = '#242832';
  cwCtx.fillRect(0, 0, 512, 128);
  cwCtx.fillStyle = '#e5e7eb';
  for (let i = 0; i < 10; i++) {
    cwCtx.fillRect(14 + i * 50, 12, 28, 104);
  }
  cwCtx.fillStyle = 'rgba(255,255,255,0.08)';
  cwCtx.fillRect(0, 0, 512, 6);
  cwCtx.fillRect(0, 122, 512, 6);
  const crosswalk = register(new THREE.CanvasTexture(cwC), true, 1, 1);
  crosswalk.wrapS = THREE.ClampToEdgeWrapping;
  crosswalk.wrapT = THREE.ClampToEdgeWrapping;

  // 4. Natural Lush Olive-Emerald Grass (512x512)
  const [grC, grCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#335334';
  grCtx.fillRect(0, 0, 512, 512);
  // Soft organic lawn patches so distance looks richly natural instead of uniform mint
  for (let p = 0; p < 48; p++) {
    const px = hash2(p, 1, 53) * 512;
    const py = hash2(p, 2, 59) * 512;
    const pr = 40 + hash2(p, 3, 61) * 75;
    const g = grCtx.createRadialGradient(px, py, 4, px, py, pr);
    const warm = hash2(p, 4, 67) > 0.5;
    g.addColorStop(0, warm ? 'rgba(84,110,56,0.28)' : 'rgba(34,68,42,0.32)');
    g.addColorStop(1, 'rgba(51,83,52,0)');
    grCtx.fillStyle = g;
    grCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  // Micro grass blades
  for (let i = 0; i < 18000; i++) {
    const x = hash2(i, 1, 71) * 512;
    const y = hash2(i, 2, 73) * 512;
    const bright = 68 + Math.floor(hash2(i, 3, 79) * 48);
    grCtx.fillStyle = `rgb(${Math.floor(bright * 0.62)},${bright},${Math.floor(bright * 0.46)})`;
    grCtx.fillRect(x, y, 2, 4);
  }
  const grass = register(new THREE.CanvasTexture(grC), true, 96, 96);

  // 5. Wind-rippled Golden Coastal Sand (512x512)
  const [snC, snCtx] = makeCanvas(512, 512);
  snCtx.fillStyle = '#d9b583';
  snCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 6) {
    const wave = Math.sin(y * 0.08) * 14;
    snCtx.fillStyle = wave > 0 ? 'rgba(255,238,204,0.18)' : 'rgba(165,126,78,0.16)';
    snCtx.fillRect(0, y, 512, 3);
  }
  for (let i = 0; i < 14000; i++) {
    const x = hash2(i, 1, 83) * 512;
    const y = hash2(i, 2, 89) * 512;
    const v = Math.floor(hash2(i, 3, 97) * 34);
    snCtx.fillStyle = `rgb(${198 + v},${162 + v},${114 + Math.floor(v * 0.78)})`;
    snCtx.fillRect(x, y, 2, 2);
  }
  const sand = register(new THREE.CanvasTexture(snC), true, 64, 14);

  // 6. Bevelled Architectural Sidewalk Pavers (256x256)
  const [swC, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#8b929d';
  swCtx.fillRect(0, 0, 256, 256);
  const pSize = 64;
  for (let y = 0; y < 256; y += pSize) {
    for (let x = 0; x < 256; x += pSize) {
      const shade = 132 + Math.floor(hash2(x, y, 101) * 24);
      swCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      swCtx.fillRect(x + 2, y + 2, pSize - 4, pSize - 4);
      swCtx.strokeStyle = 'rgba(255,255,255,0.14)';
      swCtx.lineWidth = 1;
      swCtx.strokeRect(x + 3, y + 3, pSize - 6, pSize - 6);
    }
  }
  swCtx.strokeStyle = '#5f6773';
  swCtx.lineWidth = 3;
  for (let k = 0; k <= 256; k += pSize) {
    swCtx.beginPath(); swCtx.moveTo(k, 0); swCtx.lineTo(k, 256); swCtx.stroke();
    swCtx.beginPath(); swCtx.moveTo(0, k); swCtx.lineTo(256, k); swCtx.stroke();
  }
  const sidewalk = register(new THREE.CanvasTexture(swC), true, 4, 4);

  // 7. Urban Civic Plaza Tile Pattern (512x512)
  const [plC, plCtx] = makeCanvas(512, 512);
  plCtx.fillStyle = '#47505c';
  plCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const alt = ((x + y) / 64) % 2 === 0;
      const base = alt ? 88 : 74;
      const jitter = Math.floor(hash2(x, y, 107) * 14);
      plCtx.fillStyle = `rgb(${base + jitter},${base + jitter + 4},${base + jitter + 10})`;
      plCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  plCtx.strokeStyle = 'rgba(22,28,36,0.5)';
  plCtx.lineWidth = 2;
  for (let k = 0; k <= 512; k += 64) {
    plCtx.beginPath(); plCtx.moveTo(k, 0); plCtx.lineTo(k, 512); plCtx.stroke();
    plCtx.beginPath(); plCtx.moveTo(0, k); plCtx.lineTo(512, k); plCtx.stroke();
  }
  const plazaTile = register(new THREE.CanvasTexture(plC), true, 6, 6);

  // 8. Rich Samarkand Uzbek Brick & Majolica Wall (512x512)
  const [uwC, uwCtx] = makeCanvas(512, 512);
  uwCtx.fillStyle = '#d6be96';
  uwCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 24) {
    const shift = (y / 24) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 512; x += 48) {
      const v = Math.floor(hash2(x, y, 109) * 20) - 10;
      uwCtx.fillStyle = `rgb(${212 + v},${184 + v},${142 + Math.floor(v * 0.8)})`;
      uwCtx.fillRect(x + shift + 1, y + 1, 46, 22);
    }
  }
  // Ornate turquoise & cobalt top frieze with diamond stars
  const drawFrieze = (fy: number) => {
    uwCtx.fillStyle = '#1e3a8a';
    uwCtx.fillRect(0, fy, 512, 34);
    uwCtx.fillStyle = '#06b6d4';
    uwCtx.fillRect(0, fy + 4, 512, 26);
    uwCtx.fillStyle = '#1e3a8a';
    for (let x = 0; x < 512; x += 32) {
      uwCtx.beginPath();
      uwCtx.moveTo(x + 16, fy + 5);
      uwCtx.lineTo(x + 28, fy + 17);
      uwCtx.lineTo(x + 16, fy + 29);
      uwCtx.lineTo(x + 4, fy + 17);
      uwCtx.closePath();
      uwCtx.fill();
      uwCtx.fillStyle = '#fef3c7';
      uwCtx.fillRect(x + 13, fy + 14, 6, 6);
      uwCtx.fillStyle = '#1e3a8a';
    }
  };
  drawFrieze(12);
  drawFrieze(468);
  const uzbekWall = register(new THREE.CanvasTexture(uwC), true, 1, 1);

  // 9. Intricate Registan Tile Mosaic (256x256)
  const [umC, umCtx] = makeCanvas(256, 256);
  umCtx.fillStyle = '#0e4a7b';
  umCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      umCtx.fillStyle = '#0891b2';
      umCtx.beginPath();
      umCtx.moveTo(x + 16, y + 2);
      umCtx.lineTo(x + 30, y + 16);
      umCtx.lineTo(x + 16, y + 30);
      umCtx.lineTo(x + 2, y + 16);
      umCtx.closePath();
      umCtx.fill();
      umCtx.strokeStyle = '#fef3c7';
      umCtx.lineWidth = 1.6;
      umCtx.stroke();
      umCtx.fillStyle = '#1e3a8a';
      umCtx.fillRect(x + 12, y + 12, 8, 8);
      umCtx.fillStyle = '#fbbf24';
      umCtx.fillRect(x + 14, y + 14, 4, 4);
    }
  }
  const uzbekTileMosaic = register(new THREE.CanvasTexture(umC), true, 2, 2);

  // 10. High-Res Architectural Glass Skyscraper Facade Generator (512x512)
  const buildTowerTex = (
    spandrel: string,
    glassDark: string,
    glassSkyTop: string,
    glassSkyBot: string,
    mullion: string,
    warmTint: string,
    coolTint: string,
    seed: number,
  ): [THREE.CanvasTexture, THREE.CanvasTexture] => {
    const [dC, dCtx] = makeCanvas(512, 512);
    const [nC, nCtx] = makeCanvas(512, 512);
    dCtx.fillStyle = spandrel;
    dCtx.fillRect(0, 0, 512, 512);
    nCtx.fillStyle = '#000000';
    nCtx.fillRect(0, 0, 512, 512);

    const rows = 12;
    const cols = 10;
    const cw = 512 / cols;
    const rh = 512 / rows;

    for (let r = 0; r < rows; r++) {
      // Every 6th floor is a darker mechanical louver band
      if (r === 5) {
        dCtx.fillStyle = mullion;
        dCtx.fillRect(0, r * rh, 512, rh);
        dCtx.fillStyle = 'rgba(0,0,0,0.38)';
        for (let ly = r * rh + 4; ly < (r + 1) * rh; ly += 6) {
          dCtx.fillRect(0, ly, 512, 2);
        }
        continue;
      }

      for (let c = 0; c < cols; c++) {
        const x = c * cw + 3;
        const y = r * rh + 5;
        const w = cw - 6;
        const h = rh - 10;
        const rnd = hash2(c, r, seed);
        const lit = rnd < 0.56;
        const skyRefl = dCtx.createLinearGradient(x, y, x, y + h);
        skyRefl.addColorStop(0, rnd < 0.35 ? glassSkyTop : glassDark);
        skyRefl.addColorStop(1, glassSkyBot);
        dCtx.fillStyle = skyRefl;
        dCtx.fillRect(x, y, w, h);

        // Subtle interior ceiling reflection / blind strip
        if (hash2(c + 5, r + 9, seed) > 0.52) {
          dCtx.fillStyle = 'rgba(255,255,255,0.12)';
          dCtx.fillRect(x, y, w, h * 0.32);
        }
        // Subtle vertical window mullion
        dCtx.fillStyle = mullion;
        dCtx.fillRect(x + w * 0.5 - 1, y, 2, h);

        if (lit) {
          const isWarm = hash2(c * 2, r * 3, seed + 5) < 0.62;
          const intensity = 0.55 + hash2(c, r + 11, seed) * 0.45;
          nCtx.globalAlpha = intensity;
          nCtx.fillStyle = isWarm ? warmTint : coolTint;
          nCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
          // Interior silhouette divider
          nCtx.fillStyle = 'rgba(0,0,0,0.28)';
          nCtx.fillRect(x + w * 0.5 - 1, y + 2, 2, h - 4);
          nCtx.globalAlpha = 1;
        }
      }
      // Crisp floor slab ledge shadow
      dCtx.fillStyle = 'rgba(0,0,0,0.26)';
      dCtx.fillRect(0, r * rh, 512, 3);
      dCtx.fillStyle = 'rgba(255,255,255,0.1)';
      dCtx.fillRect(0, r * rh + rh - 2, 512, 2);
    }

    return [
      register(new THREE.CanvasTexture(dC), true, 1, 2),
      register(new THREE.CanvasTexture(nC), true, 1, 2),
    ];
  };

  // Classic sleek blue-silver curtain wall
  const [buildingWindowDay, buildingWindowNight] = buildTowerTex(
    '#1f2a38', '#2a4158', '#6da7cc', '#375875', '#17202c', '#ffd392', '#9be2ff', 113,
  );
  // Dark bronze/champagne corporate tower
  const [towerGlassBronzeDay, towerGlassBronzeNight] = buildTowerTex(
    '#2a2422', '#4a3d34', '#d6b08c', '#57463a', '#1e1917', '#ffe2ad', '#cbd5e1', 127,
  );
  // Miami luxury teal-cyan glass high-rise
  const [towerGlassCyanDay, towerGlassCyanNight] = buildTowerTex(
    '#1d3540', '#1f5366', '#67d1de', '#285e70', '#142933', '#ffc896', '#88f3ff', 149,
  );

  // 11. Warm Coastal Cedar Boardwalk Planks (512x512)
  const [bwC, bwCtx] = makeCanvas(512, 512);
  bwCtx.fillStyle = '#6f4c35';
  bwCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const shade = Math.floor(hash2(y, 1, 151) * 26) - 13;
    bwCtx.fillStyle = `rgb(${132 + shade},${92 + Math.floor(shade * 0.75)},${62 + Math.floor(shade * 0.6)})`;
    bwCtx.fillRect(0, y + 2, 512, 28);
    bwCtx.fillStyle = 'rgba(20,12,8,0.45)';
    bwCtx.fillRect(0, y, 512, 3);
    // Nail studs
    bwCtx.fillStyle = 'rgba(40,28,20,0.6)';
    for (let x = 24; x < 512; x += 128) {
      bwCtx.fillRect(x, y + 8, 4, 4);
      bwCtx.fillRect(x, y + 22, 4, 4);
    }
  }
  const woodBoardwalk = register(new THREE.CanvasTexture(bwC), true, 12, 2);

  // 12. Checkered Racing Start/Finish Gantry Banner (512x128)
  const [cbnC, cbnCtx] = makeCanvas(512, 128);
  cbnCtx.fillStyle = '#0f172a';
  cbnCtx.fillRect(0, 0, 512, 128);
  // Checkered sides
  for (let side = 0; side < 2; side++) {
    const ox = side === 0 ? 0 : 416;
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 96; x += 16) {
        cbnCtx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#f8fafc' : '#0f172a';
        cbnCtx.fillRect(ox + x, y, 16, 16);
      }
    }
  }
  // Neon trim
  cbnCtx.fillStyle = '#ec4899';
  cbnCtx.fillRect(96, 0, 320, 12);
  cbnCtx.fillStyle = '#06b6d4';
  cbnCtx.fillRect(96, 116, 320, 12);
  cbnCtx.fillStyle = '#f8fafc';
  cbnCtx.font = 'bold 46px system-ui, sans-serif';
  cbnCtx.textAlign = 'center';
  cbnCtx.textBaseline = 'middle';
  cbnCtx.fillText('SUNSET GP', 256, 66);
  const circuitBanner = register(new THREE.CanvasTexture(cbnC), true, 1, 1);
  circuitBanner.wrapS = THREE.ClampToEdgeWrapping;
  circuitBanner.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Stylized Miami Sunset City Billboard (512x256)
  const [bmC, bmCtx] = makeCanvas(512, 256);
  const bmG = bmCtx.createLinearGradient(0, 0, 0, 256);
  bmG.addColorStop(0, '#3b0764');
  bmG.addColorStop(0.55, '#be185d');
  bmG.addColorStop(1, '#fb923c');
  bmCtx.fillStyle = bmG;
  bmCtx.fillRect(0, 0, 512, 256);
  // Retro sun
  const sG = bmCtx.createLinearGradient(0, 50, 0, 210);
  sG.addColorStop(0, '#fef08a');
  sG.addColorStop(1, '#f43f5e');
  bmCtx.fillStyle = sG;
  bmCtx.beginPath();
  bmCtx.arc(256, 152, 72, 0, Math.PI * 2);
  bmCtx.fill();
  bmCtx.fillStyle = '#be185d';
  for (let sy = 152; sy < 224; sy += 16) bmCtx.fillRect(175, sy, 162, 5);
  bmCtx.fillStyle = '#ffffff';
  bmCtx.font = 'bold 34px system-ui, sans-serif';
  bmCtx.textAlign = 'center';
  bmCtx.fillText('SUNSET HORIZON', 256, 78);
  bmCtx.fillStyle = '#67e8f9';
  bmCtx.font = 'bold 18px system-ui, sans-serif';
  bmCtx.fillText('MIAMI BAY • CHIMGAN • TASHKENT', 256, 224);
  const billboardMiami = register(new THREE.CanvasTexture(bmC), true, 1, 1);
  billboardMiami.wrapS = THREE.ClampToEdgeWrapping;
  billboardMiami.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Modern Metro Billboard (512x256)
  const [baC, baCtx] = makeCanvas(512, 256);
  const baG = baCtx.createLinearGradient(0, 0, 512, 256);
  baG.addColorStop(0, '#0f172a');
  baG.addColorStop(1, '#0e7490');
  baCtx.fillStyle = baG;
  baCtx.fillRect(0, 0, 512, 256);
  baCtx.strokeStyle = '#38bdf8';
  baCtx.lineWidth = 6;
  baCtx.strokeRect(12, 12, 488, 232);
  baCtx.fillStyle = '#38bdf8';
  baCtx.font = 'bold 22px system-ui, sans-serif';
  baCtx.textAlign = 'center';
  baCtx.fillText('DOWNTOWN AUTO DISTRICT', 256, 86);
  baCtx.fillStyle = '#f8fafc';
  baCtx.font = 'bold 42px system-ui, sans-serif';
  baCtx.fillText('SPEED • STYLE', 256, 148);
  baCtx.fillStyle = '#facc15';
  baCtx.font = 'bold 18px system-ui, sans-serif';
  baCtx.fillText('SHOWROOMS OPEN 24/7', 256, 206);
  const billboardAuto = register(new THREE.CanvasTexture(baC), true, 1, 1);
  billboardAuto.wrapS = THREE.ClampToEdgeWrapping;
  billboardAuto.wrapT = THREE.ClampToEdgeWrapping;

  // 15. Green Overhead Highway Directional Gantry Sign (512x128)
  const [hsC, hsCtx] = makeCanvas(512, 128);
  hsCtx.fillStyle = '#065f46';
  hsCtx.fillRect(0, 0, 512, 128);
  hsCtx.strokeStyle = '#f8fafc';
  hsCtx.lineWidth = 5;
  hsCtx.strokeRect(8, 8, 496, 112);
  hsCtx.fillStyle = '#f8fafc';
  hsCtx.font = 'bold 21px system-ui, sans-serif';
  hsCtx.textAlign = 'center';
  hsCtx.fillText('← AIRPORT   |   DOWNTOWN   |   COAST →', 256, 54);
  hsCtx.fillStyle = '#fde047';
  hsCtx.font = 'bold 17px system-ui, sans-serif';
  hsCtx.fillText('GRAND RING HWY  •  120 KM/H', 256, 94);
  const highwaySign = register(new THREE.CanvasTexture(hsC), true, 1, 1);
  highwaySign.wrapS = THREE.ClampToEdgeWrapping;
  highwaySign.wrapT = THREE.ClampToEdgeWrapping;

  // 16. Soft Water Ripple Bump Texture (256x256)
  const [wbC, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const v =
        128 +
        Math.sin(x * 0.09 + y * 0.06) * 28 +
        Math.cos(x * 0.05 - y * 0.11) * 24 +
        Math.sin(x * 0.19 + y * 0.15) * 12;
      const iv = Math.max(0, Math.min(255, Math.floor(v)));
      wbCtx.fillStyle = `rgb(${iv},${iv},${iv})`;
      wbCtx.fillRect(x, y, 4, 4);
    }
  }
  const waterBump = register(new THREE.CanvasTexture(wbC), false, 18, 6);

  // 17. Soft Radial Light Glow Disc (128x128)
  const [glC, glCtx] = makeCanvas(128, 128);
  const glG = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  glG.addColorStop(0, 'rgba(255,232,175,0.62)');
  glG.addColorStop(0.35, 'rgba(255,196,112,0.28)');
  glG.addColorStop(0.7, 'rgba(255,168,88,0.08)');
  glG.addColorStop(1, 'rgba(255,168,88,0)');
  glCtx.fillStyle = glG;
  glCtx.fillRect(0, 0, 128, 128);
  const glowDisc = new THREE.CanvasTexture(glC);
  glowDisc.colorSpace = THREE.SRGBColorSpace;
  glowDisc.needsUpdate = true;
  textures.push(glowDisc);

  // 18. Soft Radial Contact Shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;
  textures.push(contactShadow);

  // 19. Carbon weave texture for wings / accents
  const [cbC, cbCtx] = makeCanvas(64, 64);
  cbCtx.fillStyle = '#14171d';
  cbCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      cbCtx.fillStyle = (x + y) % 16 === 0 ? '#222630' : '#12151a';
      cbCtx.fillRect(x, y, 4, 4);
      cbCtx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const carbon = register(new THREE.CanvasTexture(cbC), true, 4, 4);

  return {
    asphalt,
    asphaltBump,
    crosswalk,
    grass,
    sand,
    sidewalk,
    uzbekWall,
    buildingWindowDay,
    buildingWindowNight,
    towerGlassBronzeDay,
    towerGlassBronzeNight,
    towerGlassCyanDay,
    towerGlassCyanNight,
    plazaTile,
    woodBoardwalk,
    uzbekTileMosaic,
    circuitBanner,
    billboardMiami,
    billboardAuto,
    highwaySign,
    waterBump,
    glowDisc,
    contactShadow,
    carbon,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}

import * as THREE from 'three';

export interface ProceduralTextureSet {
  brassMap: THREE.CanvasTexture;
  brassRoughnessMap: THREE.CanvasTexture;
  brassNormalMap: THREE.CanvasTexture;
  walnutMap: THREE.CanvasTexture;
  walnutRoughnessMap: THREE.CanvasTexture;
  walnutNormalMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneNormalMap: THREE.CanvasTexture;
  stoneRoughnessMap: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  plasterNormalMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  roofTileNormalMap: THREE.CanvasTexture;
  roofTileRoughnessMap: THREE.CanvasTexture;
  fabricMap: THREE.CanvasTexture;
  fabricNormalMap: THREE.CanvasTexture;
  skinNormalMap: THREE.CanvasTexture;
  strataMap: THREE.CanvasTexture;
  strataBumpMap: THREE.CanvasTexture;
  mossMap: THREE.CanvasTexture;
  mossBumpMap: THREE.CanvasTexture;
  mossNormalMap: THREE.CanvasTexture;
  mossRoughnessMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBumpMap: THREE.CanvasTexture;
  barkNormalMap: THREE.CanvasTexture;
  leafMap: THREE.CanvasTexture;
  leafNormalMap: THREE.CanvasTexture;
  condensationMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  softGlowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.6): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // 3x3 Sobel filter with seamless wrap
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      let nx = -dx;
      let ny = dy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Aged Victorian Brass (albedo + brushed patina roughness + Sobel normal)
  const brassAlbedoCanvas = document.createElement('canvas');
  brassAlbedoCanvas.width = 256;
  brassAlbedoCanvas.height = 256;
  const bCtx = brassAlbedoCanvas.getContext('2d')!;
  const randB = seededRand(101);
  bCtx.fillStyle = '#c19a50';
  bCtx.fillRect(0, 0, 256, 256);

  const brassRoughCanvas = document.createElement('canvas');
  brassRoughCanvas.width = 256;
  brassRoughCanvas.height = 256;
  const brCtx = brassRoughCanvas.getContext('2d')!;
  brCtx.fillStyle = '#5c5c5c';
  brCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 850; i++) {
    const y = randB() * 256;
    const h = 1 + randB() * 1.5;
    bCtx.fillStyle =
      randB() > 0.45
        ? `rgba(232, 200, 134, ${0.07 + randB() * 0.14})`
        : `rgba(82, 60, 26, ${0.08 + randB() * 0.16})`;
    bCtx.fillRect(0, y, 256, h);

    const rv = Math.floor(58 + randB() * 88);
    brCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    brCtx.fillRect(0, y, 256, 1);
  }
  // Subtle verdigris & antique oxidized pockets
  for (let i = 0; i < 60; i++) {
    const x = randB() * 256;
    const y = randB() * 256;
    const r = 6 + randB() * 18;
    const grad = bCtx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, i % 5 === 0 ? 'rgba(66, 94, 72, 0.24)' : 'rgba(68, 56, 30, 0.24)');
    grad.addColorStop(1, 'rgba(68, 56, 30, 0)');
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }
  const brassMap = track(configureTexture(brassAlbedoCanvas, true, maxAnisotropy, 2, 2));
  const brassRoughnessMap = track(configureTexture(brassRoughCanvas, false, maxAnisotropy, 2, 2));
  const brassNormalMap = track(
    configureTexture(heightToNormalCanvas(brassRoughCanvas, 1.4), false, maxAnisotropy, 2, 2),
  );

  // 2. Dark Walnut & Aged Plank Timber (Albedo + Roughness + Normal)
  const walnutCanvas = document.createElement('canvas');
  walnutCanvas.width = 512;
  walnutCanvas.height = 512;
  const wCtx = walnutCanvas.getContext('2d')!;
  const walnutHeightCanvas = document.createElement('canvas');
  walnutHeightCanvas.width = 512;
  walnutHeightCanvas.height = 512;
  const whCtx = walnutHeightCanvas.getContext('2d')!;
  const randW = seededRand(202);

  wCtx.fillStyle = '#3b2416';
  wCtx.fillRect(0, 0, 512, 512);
  whCtx.fillStyle = '#888888';
  whCtx.fillRect(0, 0, 512, 512);

  // Wood plank bands + grain fibers
  const plankCount = 4;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    const tint = (randW() - 0.5) * 14;
    wCtx.fillStyle = `rgb(${58 + tint},${35 + tint * 0.6},${21 + tint * 0.4})`;
    wCtx.fillRect(0, py, 512, plankH);

    // Subtle groove between planks
    wCtx.fillStyle = 'rgba(14, 7, 4, 0.72)';
    wCtx.fillRect(0, py, 512, 3);
    whCtx.fillStyle = '#242424';
    whCtx.fillRect(0, py, 512, 3);
  }

  for (let y = 0; y < 512; y++) {
    const wave = Math.sin(y * 0.065) * 0.5 + 0.5;
    const alpha = 0.06 + wave * 0.1 + randW() * 0.06;
    wCtx.fillStyle = randW() > 0.35 ? `rgba(22, 12, 7, ${alpha})` : `rgba(88, 54, 33, ${alpha})`;
    wCtx.fillRect(0, y, 512, 1.5);

    const hv = Math.floor(110 + wave * 34 + (randW() - 0.5) * 28);
    whCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    whCtx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 40; i++) {
    const x = randW() * 512;
    const y = randW() * 512;
    const rx = 24 + randW() * 58;
    const ry = 4 + randW() * 8;
    wCtx.strokeStyle = 'rgba(18, 9, 5, 0.32)';
    wCtx.lineWidth = 1.2;
    wCtx.beginPath();
    wCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    wCtx.stroke();
  }

  const walnutRoughCanvas = document.createElement('canvas');
  walnutRoughCanvas.width = 256;
  walnutRoughCanvas.height = 256;
  const wrCtx = walnutRoughCanvas.getContext('2d')!;
  wrCtx.fillStyle = '#707070';
  wrCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.floor(92 + Math.sin(y * 0.16) * 22 + randW() * 24);
    wrCtx.fillStyle = `rgb(${v},${v},${v})`;
    wrCtx.fillRect(0, y, 256, 1);
  }

  const walnutMap = track(configureTexture(walnutCanvas, true, maxAnisotropy, 2, 2));
  const walnutRoughnessMap = track(configureTexture(walnutRoughCanvas, false, maxAnisotropy, 2, 2));
  const walnutNormalMap = track(
    configureTexture(heightToNormalCanvas(walnutHeightCanvas, 2.2), false, maxAnisotropy, 2, 2),
  );

  // 3. Natural Stone Masonry & Cobblestone (Albedo + Roughness + Normal)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const stCtx = stoneCanvas.getContext('2d')!;
  const stoneHeightCanvas = document.createElement('canvas');
  stoneHeightCanvas.width = 512;
  stoneHeightCanvas.height = 512;
  const sthCtx = stoneHeightCanvas.getContext('2d')!;
  const stoneRoughCanvas = document.createElement('canvas');
  stoneRoughCanvas.width = 512;
  stoneRoughCanvas.height = 512;
  const strCtx = stoneRoughCanvas.getContext('2d')!;
  const randSt = seededRand(606);

  // Mortar bed base
  stCtx.fillStyle = '#403f38';
  stCtx.fillRect(0, 0, 512, 512);
  sthCtx.fillStyle = '#2c2c2c';
  sthCtx.fillRect(0, 0, 512, 512);
  strCtx.fillStyle = '#dcdcdc';
  strCtx.fillRect(0, 0, 512, 512);

  // Coursed ashlar / river stone blocks
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 44;
    let cx = -offset;
    while (cx < 512) {
      const bw = 64 + Math.floor(randSt() * 52);
      const bh = rowH - 6;
      const tone = 98 + Math.floor(randSt() * 44);
      const warm = Math.floor(randSt() * 14);
      const bx = cx + 3;
      const by = r * rowH + 3;

      for (const wrapX of [bx, bx - 512, bx + 512]) {
        stCtx.fillStyle = `rgb(${tone + warm},${tone + Math.floor(warm * 0.6)},${tone - 4})`;
        stCtx.beginPath();
        stCtx.roundRect(wrapX, by, bw - 6, bh, 8);
        stCtx.fill();

        const hv = 165 + Math.floor(randSt() * 55);
        sthCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
        sthCtx.beginPath();
        sthCtx.roundRect(wrapX, by, bw - 6, bh, 8);
        sthCtx.fill();

        const rv = 148 + Math.floor(randSt() * 48);
        strCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        strCtx.beginPath();
        strCtx.roundRect(wrapX, by, bw - 6, bh, 8);
        strCtx.fill();
      }
      cx += bw;
    }
  }
  // Fine rock speckles & mossy weathering
  for (let i = 0; i < 3200; i++) {
    const x = randSt() * 512;
    const y = randSt() * 512;
    const rad = 0.8 + randSt() * 2.4;
    stCtx.fillStyle =
      randSt() > 0.88
        ? 'rgba(72, 100, 52, 0.28)'
        : randSt() > 0.45
          ? 'rgba(215, 210, 198, 0.14)'
          : 'rgba(26, 26, 24, 0.2)';
    stCtx.beginPath();
    stCtx.arc(x, y, rad, 0, Math.PI * 2);
    stCtx.fill();

    const bv = Math.floor(110 + randSt() * 120);
    sthCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    sthCtx.beginPath();
    sthCtx.arc(x, y, rad, 0, Math.PI * 2);
    sthCtx.fill();
  }

  const stoneMap = track(configureTexture(stoneCanvas, true, maxAnisotropy, 2, 2));
  const stoneRoughnessMap = track(configureTexture(stoneRoughCanvas, false, maxAnisotropy, 2, 2));
  const stoneNormalMap = track(
    configureTexture(heightToNormalCanvas(stoneHeightCanvas, 3.4), false, maxAnisotropy, 2, 2),
  );

  // 4. Lime Stucco Plaster Wall Texture (Albedo + Normal)
  const plasterCanvas = document.createElement('canvas');
  plasterCanvas.width = 256;
  plasterCanvas.height = 256;
  const pCtx = plasterCanvas.getContext('2d')!;
  const plasterHeightCanvas = document.createElement('canvas');
  plasterHeightCanvas.width = 256;
  plasterHeightCanvas.height = 256;
  const phCtx = plasterHeightCanvas.getContext('2d')!;
  const randP = seededRand(711);

  pCtx.fillStyle = '#ddd4c2';
  pCtx.fillRect(0, 0, 256, 256);
  phCtx.fillStyle = '#808080';
  phCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    const x = randP() * 256;
    const y = randP() * 256;
    const r = 8 + randP() * 26;
    const g = pCtx.createRadialGradient(x, y, 1, x, y, r);
    const bright = randP() > 0.5;
    g.addColorStop(0, bright ? 'rgba(244, 238, 224, 0.16)' : 'rgba(155, 144, 126, 0.16)');
    g.addColorStop(1, 'rgba(220, 212, 196, 0)');
    pCtx.fillStyle = g;
    pCtx.beginPath();
    pCtx.arc(x, y, r, 0, Math.PI * 2);
    pCtx.fill();

    const hg = phCtx.createRadialGradient(x, y, 1, x, y, r * 0.7);
    const hv = bright ? 168 : 96;
    hg.addColorStop(0, `rgba(${hv},${hv},${hv},0.22)`);
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    phCtx.fillStyle = hg;
    phCtx.beginPath();
    phCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    phCtx.fill();
  }
  for (let i = 0; i < 1800; i++) {
    const x = randP() * 256;
    const y = randP() * 256;
    const v = Math.floor(110 + randP() * 45);
    phCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    phCtx.fillRect(x, y, 1.5, 1.5);
  }
  const plasterMap = track(configureTexture(plasterCanvas, true, maxAnisotropy, 2, 2));
  const plasterNormalMap = track(
    configureTexture(heightToNormalCanvas(plasterHeightCanvas, 1.8), false, maxAnisotropy, 2, 2),
  );

  // 5. Overlapping Cedar / Slate Roof Shingles (Albedo + Normal + Roughness)
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 512;
  roofCanvas.height = 512;
  const rfCtx = roofCanvas.getContext('2d')!;
  const roofHeightCanvas = document.createElement('canvas');
  roofHeightCanvas.width = 512;
  roofHeightCanvas.height = 512;
  const rfhCtx = roofHeightCanvas.getContext('2d')!;
  const roofRoughCanvas = document.createElement('canvas');
  roofRoughCanvas.width = 512;
  roofRoughCanvas.height = 512;
  const rfrCtx = roofRoughCanvas.getContext('2d')!;
  const randRf = seededRand(812);

  rfCtx.fillStyle = '#362922';
  rfCtx.fillRect(0, 0, 512, 512);
  rfhCtx.fillStyle = '#404040';
  rfhCtx.fillRect(0, 0, 512, 512);
  rfrCtx.fillStyle = '#c8c8c8';
  rfrCtx.fillRect(0, 0, 512, 512);

  const shingleRows = 12;
  const shH = 512 / shingleRows;
  for (let r = 0; r < shingleRows; r++) {
    const y = r * shH;
    const offset = (r % 2) * 28;
    let x = -offset;
    while (x < 512) {
      const w = 44 + Math.floor(randRf() * 18);
      const base = 52 + Math.floor(randRf() * 34);
      const mossMix = randRf() > 0.84 ? 14 : 0;
      for (const wx of [x, x - 512, x + 512]) {
        const grad = rfCtx.createLinearGradient(0, y, 0, y + shH);
        grad.addColorStop(0, `rgb(${base + 14},${base + 6 + mossMix},${base - 2})`);
        grad.addColorStop(0.85, `rgb(${base + 4},${base + mossMix},${base - 6})`);
        grad.addColorStop(1, 'rgba(18, 12, 10, 0.92)');
        rfCtx.fillStyle = grad;
        rfCtx.fillRect(wx + 1.5, y, w - 3, shH - 2);

        const hGrad = rfhCtx.createLinearGradient(0, y, 0, y + shH);
        hGrad.addColorStop(0, '#6e6e6e');
        hGrad.addColorStop(0.88, '#dcdcdc');
        hGrad.addColorStop(1, '#222222');
        rfhCtx.fillStyle = hGrad;
        rfhCtx.fillRect(wx + 1.5, y, w - 3, shH - 2);

        const rv = Math.floor(155 + randRf() * 65);
        rfrCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rfrCtx.fillRect(wx + 1.5, y, w - 3, shH - 2);
      }
      x += w;
    }
  }
  const roofTileMap = track(configureTexture(roofCanvas, true, maxAnisotropy, 3, 3));
  const roofTileRoughnessMap = track(configureTexture(roofRoughCanvas, false, maxAnisotropy, 3, 3));
  const roofTileNormalMap = track(
    configureTexture(heightToNormalCanvas(roofHeightCanvas, 3.2), false, maxAnisotropy, 3, 3),
  );

  // 6. Woven Linen / Cotton / Burlap Fabric Texture (Albedo + Normal)
  const fabricCanvas = document.createElement('canvas');
  fabricCanvas.width = 256;
  fabricCanvas.height = 256;
  const fCtx = fabricCanvas.getContext('2d')!;
  const fabricHeightCanvas = document.createElement('canvas');
  fabricHeightCanvas.width = 256;
  fabricHeightCanvas.height = 256;
  const fhCtx = fabricHeightCanvas.getContext('2d')!;
  fCtx.fillStyle = '#f4f2ec';
  fCtx.fillRect(0, 0, 256, 256);
  fhCtx.fillStyle = '#808080';
  fhCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 4) {
    const shade = (i % 8 === 0 ? 1 : -1) * 10;
    fCtx.fillStyle = `rgba(${235 + shade},${232 + shade},${226 + shade},0.45)`;
    fCtx.fillRect(i, 0, 2, 256);
    fCtx.fillRect(0, i, 256, 2);

    const hv = i % 8 === 0 ? 160 : 100;
    fhCtx.fillStyle = `rgba(${hv},${hv},${hv},0.55)`;
    fhCtx.fillRect(i, 0, 2, 256);
    fhCtx.fillRect(0, i, 256, 2);
  }
  const fabricMap = track(configureTexture(fabricCanvas, true, maxAnisotropy, 4, 4));
  const fabricNormalMap = track(
    configureTexture(heightToNormalCanvas(fabricHeightCanvas, 1.8), false, maxAnisotropy, 4, 4),
  );

  // 7. Natural Skin Micro-Pore Normal Map
  const skinHeightCanvas = document.createElement('canvas');
  skinHeightCanvas.width = 128;
  skinHeightCanvas.height = 128;
  const skCtx = skinHeightCanvas.getContext('2d')!;
  const randSk = seededRand(909);
  skCtx.fillStyle = '#808080';
  skCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1600; i++) {
    const x = randSk() * 128;
    const y = randSk() * 128;
    const v = Math.floor(110 + randSk() * 38);
    skCtx.fillStyle = `rgb(${v},${v},${v})`;
    skCtx.fillRect(x, y, 1.4, 1.4);
  }
  const skinNormalMap = track(
    configureTexture(heightToNormalCanvas(skinHeightCanvas, 0.85), false, maxAnisotropy, 3, 3),
  );

  // 8. Layered Terrarium Soil / Charcoal / Drainage Pebble Strata
  const strataCanvas = document.createElement('canvas');
  strataCanvas.width = 512;
  strataCanvas.height = 256;
  const sCtx = strataCanvas.getContext('2d')!;
  const strataBumpCanvas = document.createElement('canvas');
  strataBumpCanvas.width = 512;
  strataBumpCanvas.height = 256;
  const sbCtx = strataBumpCanvas.getContext('2d')!;
  const randS = seededRand(303);

  sCtx.fillStyle = '#251a12';
  sCtx.fillRect(0, 0, 512, 256);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 512, 256);

  const mossGrad = sCtx.createLinearGradient(0, 0, 0, 38);
  mossGrad.addColorStop(0, '#365b2c');
  mossGrad.addColorStop(0.65, '#2b4722');
  mossGrad.addColorStop(1, '#251a12');
  sCtx.fillStyle = mossGrad;
  sCtx.fillRect(0, 0, 512, 38);

  for (let i = 0; i < 2400; i++) {
    const x = randS() * 512;
    const y = 26 + randS() * 155;
    const r = 0.8 + randS() * 2.2;
    const pick = randS();
    if (pick > 0.96) {
      sCtx.fillStyle = '#9a8e7c';
      sbCtx.fillStyle = '#c8c8c8';
    } else if (pick > 0.7) {
      sCtx.fillStyle = '#3b291c';
      sbCtx.fillStyle = '#a0a0a0';
    } else {
      sCtx.fillStyle = '#19110c';
      sbCtx.fillStyle = '#5a5a5a';
    }
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
    sbCtx.beginPath();
    sbCtx.arc(x, y, r, 0, Math.PI * 2);
    sbCtx.fill();
  }
  sCtx.fillStyle = 'rgba(15, 16, 18, 0.9)';
  sCtx.fillRect(0, 175, 512, 22);
  sCtx.fillStyle = '#3a342e';
  sCtx.fillRect(0, 196, 512, 60);
  for (let i = 0; i < 420; i++) {
    const x = randS() * 512;
    const y = 198 + randS() * 56;
    const rx = 3 + randS() * 6.5;
    const ry = 2.2 + randS() * 4.5;
    const angle = randS() * Math.PI;
    const tone = Math.floor(78 + randS() * 72);
    const warm = Math.floor(randS() * 18);
    sCtx.fillStyle = `rgb(${tone + warm},${tone + Math.floor(warm * 0.5)},${tone - 4})`;
    sCtx.beginPath();
    sCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    sCtx.fill();
    sbCtx.fillStyle = '#d4d4d4';
    sbCtx.beginPath();
    sbCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    sbCtx.fill();
  }
  const strataMap = track(configureTexture(strataCanvas, true, maxAnisotropy, 3, 1));
  const strataBumpMap = track(configureTexture(strataBumpCanvas, false, maxAnisotropy, 3, 1));

  // 9. Lush Rainforest Moss & Loam Ground (Albedo + Bump + Normal + Roughness)
  const mossCanvas = document.createElement('canvas');
  mossCanvas.width = 512;
  mossCanvas.height = 512;
  const mCtx = mossCanvas.getContext('2d')!;
  const mossBumpCanvas = document.createElement('canvas');
  mossBumpCanvas.width = 512;
  mossBumpCanvas.height = 512;
  const mbCtx = mossBumpCanvas.getContext('2d')!;
  const mossRoughCanvas = document.createElement('canvas');
  mossRoughCanvas.width = 512;
  mossRoughCanvas.height = 512;
  const mrCtx = mossRoughCanvas.getContext('2d')!;
  const randM = seededRand(404);

  mCtx.fillStyle = '#2d4b23';
  mCtx.fillRect(0, 0, 512, 512);
  mbCtx.fillStyle = '#707070';
  mbCtx.fillRect(0, 0, 512, 512);
  mrCtx.fillStyle = '#dadada';
  mrCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 95; i++) {
    const x = randM() * 512;
    const y = randM() * 512;
    const r = 18 + randM() * 44;
    const grad = mCtx.createRadialGradient(x, y, 2, x, y, r);
    const greenPick = randM();
    if (greenPick > 0.65) {
      grad.addColorStop(0, 'rgba(78, 122, 48, 0.45)');
      grad.addColorStop(1, 'rgba(78, 122, 48, 0)');
    } else if (greenPick > 0.25) {
      grad.addColorStop(0, 'rgba(46, 84, 34, 0.48)');
      grad.addColorStop(1, 'rgba(46, 84, 34, 0)');
    } else {
      grad.addColorStop(0, 'rgba(54, 41, 25, 0.4)');
      grad.addColorStop(1, 'rgba(54, 41, 25, 0)');
      // Damp soil spots are slightly glossier
      mrCtx.fillStyle = 'rgba(130, 130, 130, 0.35)';
      mrCtx.beginPath();
      mrCtx.arc(x, y, r * 0.65, 0, Math.PI * 2);
      mrCtx.fill();
    }
    mCtx.fillStyle = grad;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }

  for (let i = 0; i < 8000; i++) {
    const x = randM() * 512;
    const y = randM() * 512;
    const r = 0.7 + randM() * 1.9;
    const shade = randM();
    mCtx.fillStyle =
      shade > 0.72
        ? 'rgba(112, 158, 66, 0.56)'
        : shade > 0.3
          ? 'rgba(52, 92, 36, 0.55)'
          : 'rgba(28, 52, 20, 0.55)';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();

    const bv = Math.floor(85 + shade * 145);
    mbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    mbCtx.beginPath();
    mbCtx.arc(x, y, r, 0, Math.PI * 2);
    mbCtx.fill();
  }

  const mossMap = track(configureTexture(mossCanvas, true, maxAnisotropy, 2, 2));
  const mossBumpMap = track(configureTexture(mossBumpCanvas, false, maxAnisotropy, 2, 2));
  const mossNormalMap = track(
    configureTexture(heightToNormalCanvas(mossBumpCanvas, 2.5), false, maxAnisotropy, 2, 2),
  );
  const mossRoughnessMap = track(configureTexture(mossRoughCanvas, false, maxAnisotropy, 2, 2));

  // 10. Tree Bark & Bogwood Texture (Albedo + Bump + Normal)
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 256;
  const bkCtx = barkCanvas.getContext('2d')!;
  const barkBumpCanvas = document.createElement('canvas');
  barkBumpCanvas.width = 256;
  barkBumpCanvas.height = 256;
  const bkbCtx = barkBumpCanvas.getContext('2d')!;
  const randBk = seededRand(505);

  bkCtx.fillStyle = '#3f2d20';
  bkCtx.fillRect(0, 0, 256, 256);
  bkbCtx.fillStyle = '#757575';
  bkbCtx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 2) {
    const streak = Math.sin(x * 0.25) * 0.5 + 0.5;
    bkCtx.fillStyle =
      streak > 0.5
        ? `rgba(88, 66, 48, ${0.24 + randBk() * 0.2})`
        : `rgba(26, 18, 12, ${0.3 + randBk() * 0.22})`;
    bkCtx.fillRect(x, 0, 2, 256);

    const bv = Math.floor(55 + streak * 125 + randBk() * 40);
    bkbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bkbCtx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 55; i++) {
    const x = randBk() * 256;
    const y = randBk() * 256;
    const r = 4 + randBk() * 14;
    const g = bkCtx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(66, 108, 44, 0.58)');
    g.addColorStop(1, 'rgba(66, 108, 44, 0)');
    bkCtx.fillStyle = g;
    bkCtx.beginPath();
    bkCtx.arc(x, y, r, 0, Math.PI * 2);
    bkCtx.fill();
  }
  const barkMap = track(configureTexture(barkCanvas, true, maxAnisotropy, 1, 3));
  const barkBumpMap = track(configureTexture(barkBumpCanvas, false, maxAnisotropy, 1, 3));
  const barkNormalMap = track(
    configureTexture(heightToNormalCanvas(barkBumpCanvas, 3.0), false, maxAnisotropy, 1, 3),
  );

  // 11. Botanical Leaf Venation & Cuticle Normal Map
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lCtx = leafCanvas.getContext('2d')!;
  const leafHeightCanvas = document.createElement('canvas');
  leafHeightCanvas.width = 256;
  leafHeightCanvas.height = 256;
  const lhCtx = leafHeightCanvas.getContext('2d')!;

  const lGrad = lCtx.createLinearGradient(0, 256, 0, 0);
  lGrad.addColorStop(0, '#e6f2de');
  lGrad.addColorStop(0.5, '#ffffff');
  lGrad.addColorStop(1, '#eef7e6');
  lCtx.fillStyle = lGrad;
  lCtx.fillRect(0, 0, 256, 256);
  lhCtx.fillStyle = '#828282';
  lhCtx.fillRect(0, 0, 256, 256);

  // Midrib
  lCtx.strokeStyle = 'rgba(218, 244, 196, 0.8)';
  lCtx.lineWidth = 4;
  lCtx.beginPath();
  lCtx.moveTo(128, 256);
  lCtx.lineTo(128, 10);
  lCtx.stroke();

  lhCtx.strokeStyle = '#dadada';
  lhCtx.lineWidth = 4;
  lhCtx.beginPath();
  lhCtx.moveTo(128, 256);
  lhCtx.lineTo(128, 10);
  lhCtx.stroke();

  // Secondary & fine veins
  lCtx.lineWidth = 1.6;
  lhCtx.lineWidth = 1.8;
  for (let y = 26; y < 244; y += 20) {
    lCtx.strokeStyle = 'rgba(215, 240, 195, 0.65)';
    lhCtx.strokeStyle = '#b4b4b4';
    for (const sgn of [-1, 1]) {
      lCtx.beginPath();
      lCtx.moveTo(128, y);
      lCtx.quadraticCurveTo(128 + sgn * 44, y - 10, 128 + sgn * 96, y - 24);
      lCtx.stroke();

      lhCtx.beginPath();
      lhCtx.moveTo(128, y);
      lhCtx.quadraticCurveTo(128 + sgn * 44, y - 10, 128 + sgn * 96, y - 24);
      lhCtx.stroke();
    }
  }
  const leafMap = track(configureTexture(leafCanvas, true, maxAnisotropy));
  const leafNormalMap = track(
    configureTexture(heightToNormalCanvas(leafHeightCanvas, 1.9), false, maxAnisotropy),
  );

  // 12. Glass Condensation & Rain Droplet Mask (Linear)
  const condCanvas = document.createElement('canvas');
  condCanvas.width = 512;
  condCanvas.height = 512;
  const cCtx = condCanvas.getContext('2d')!;
  const randC = seededRand(707);
  cCtx.fillStyle = '#080808';
  cCtx.fillRect(0, 0, 512, 512);

  const hazeGrad = cCtx.createLinearGradient(0, 512, 0, 0);
  hazeGrad.addColorStop(0, 'rgba(180, 180, 180, 0.65)');
  hazeGrad.addColorStop(0.35, 'rgba(125, 125, 125, 0.35)');
  hazeGrad.addColorStop(1, 'rgba(70, 70, 70, 0.12)');
  cCtx.fillStyle = hazeGrad;
  cCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 950; i++) {
    const x = randC() * 512;
    const y = randC() * 512;
    const r = 0.8 + randC() * 2.6;
    cCtx.fillStyle = `rgba(245, 245, 245, ${0.25 + randC() * 0.55})`;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }
  for (let i = 0; i < 36; i++) {
    const x = randC() * 512;
    const y = randC() * 340;
    const len = 30 + randC() * 95;
    cCtx.strokeStyle = 'rgba(20, 20, 20, 0.5)';
    cCtx.lineWidth = 2.4;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + (randC() - 0.5) * 6, y + len);
    cCtx.stroke();

    cCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    cCtx.beginPath();
    cCtx.arc(x, y + len, 2.5, 0, Math.PI * 2);
    cCtx.fill();
  }
  const condensationMap = track(configureTexture(condCanvas, false, maxAnisotropy, 1, 1));

  // 13. Soft Radial Contact Shadow Map
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  shGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = track(configureTexture(shadowCanvas, false, 1));

  // 14. Soft Particle Glow / Mist Puff Map
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gCtx = glowCanvas.getContext('2d')!;
  const gGrad = gCtx.createRadialGradient(64, 64, 0, 64, 64, 62);
  gGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
  gGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 128, 128);
  const softGlowMap = track(configureTexture(glowCanvas, true, 1));

  return {
    brassMap,
    brassRoughnessMap,
    brassNormalMap,
    walnutMap,
    walnutRoughnessMap,
    walnutNormalMap,
    stoneMap,
    stoneNormalMap,
    stoneRoughnessMap,
    plasterMap,
    plasterNormalMap,
    roofTileMap,
    roofTileNormalMap,
    roofTileRoughnessMap,
    fabricMap,
    fabricNormalMap,
    skinNormalMap,
    strataMap,
    strataBumpMap,
    mossMap,
    mossBumpMap,
    mossNormalMap,
    mossRoughnessMap,
    barkMap,
    barkBumpMap,
    barkNormalMap,
    leafMap,
    leafNormalMap,
    condensationMap,
    contactShadowMap,
    softGlowMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}

import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export const PASTURE_POS = { x: 13.8, z: 5.2 };
export const PASTURE_BOUNDS = {
  minX: PASTURE_POS.x - 4.2, // 9.6
  maxX: PASTURE_POS.x + 4.2, // 18.0
  minZ: PASTURE_POS.z - 4.4, // 0.8
  maxZ: PASTURE_POS.z + 4.4, // 9.6
  gateMinZ: PASTURE_POS.z - 1.1, // 4.1
  gateMaxZ: PASTURE_POS.z + 1.1, // 6.3
};

export type CattleStationKind = 'feed' | 'trough' | 'milk' | 'cow';

export interface CowAgent {
  id: string;
  name: string;
  breed: string;
  group: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  legs: [THREE.Group, THREE.Group, THREE.Group, THREE.Group]; // FL, FR, BL, BR
  proxyMesh: THREE.Mesh;
  lx: number;
  lz: number;
  yaw: number;
  targetLx: number;
  targetLz: number;
  state: 'walk' | 'graze' | 'idle';
  stateTimer: number;
  walkPhase: number;
  hunger: number; // 0..1 (1 = full)
  hydration: number; // 0..1 (1 = hydrated)
  milkReady: number; // 0..1 (1 = ready to milk)
}

export interface CattleFarmHandle {
  group: THREE.Group;
  interactiveMeshes: THREE.Mesh[];
  cows: CowAgent[];
  getStationWorldPos: (kind: Exclude<CattleStationKind, 'cow'>, out?: THREE.Vector3) => THREE.Vector3;
  setTroughWaterLevel: (ratio: number) => void;
  setFeedTroughLevel: (ratio: number) => void;
  update: (dt: number, elapsed: number, nightFactor: number) => void;
  dispose: () => void;
}

function createCowCoatTexture(
  baseHex: string,
  patchHex: string | null,
  seed: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  let s = seed % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  if (patchHex) {
    ctx.fillStyle = patchHex;
    for (let i = 0; i < 16; i++) {
      const cx = rand() * 256;
      const cy = rand() * 256;
      const rx = 20 + rand() * 38;
      const ry = 16 + rand() * 32;
      const rot = rand() * Math.PI;
      for (const wx of [cx, cx - 256, cx + 256]) {
        for (const wy of [cy, cy - 256, cy + 256]) {
          ctx.beginPath();
          ctx.ellipse(wx, wy, rx, ry, rot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Subtle short fur grain
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function buildCattleFarm(
  textures: ProceduralTextureSet,
  x: number,
  y: number,
  z: number,
): CattleFarmHandle {
  const group = new THREE.Group();
  group.name = 'CattleFarmPasture';
  group.position.set(x, y, z);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const extraTextures: THREE.Texture[] = [];
  const interactiveMeshes: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- Calibrated PBR Materials ---
  const timberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b472b,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );

  const darkTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4c311d,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );

  const barnWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d3d2e,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.76,
      metalness: 0.04,
    }),
  );

  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4a3c33,
      map: textures.roofTileMap,
      normalMap: textures.roofTileNormalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: textures.roofTileRoughnessMap,
      roughness: 0.82,
      metalness: 0.06,
    }),
  );

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x878880,
      map: textures.stoneMap,
      normalMap: textures.stoneNormalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: textures.stoneRoughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const hayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd1ad58,
      map: textures.fabricMap,
      normalMap: textures.fabricNormalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a461,
      map: textures.brassMap,
      normalMap: textures.brassNormalMap,
      roughnessMap: textures.brassRoughnessMap,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.2,
    }),
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xaab4ba,
      normalMap: textures.brassNormalMap,
      roughnessMap: textures.brassRoughnessMap,
      roughness: 0.26,
      metalness: 0.9,
      envMapIntensity: 1.25,
    }),
  );

  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x267488,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.95,
    }),
  );

  const lanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffb454),
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );

  const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  // --- 1. Timber Split-Rail Pasture Fencing (8.4m W x 8.8m D) ---
  const postGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.18, 0.14));
  const addFenceRun = (x1: number, z1: number, x2: number, z2: number, posts: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;

    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const p = new THREE.Mesh(postGeo, darkTimberMat);
      p.position.set(THREE.MathUtils.lerp(x1, x2, t), 0.56, THREE.MathUtils.lerp(z1, z2, t));
      p.castShadow = true;
      p.receiveShadow = true;
      group.add(p);
    }

    const railGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.09, len));
    for (const ry of [0.46, 0.88]) {
      const rail = new THREE.Mesh(railGeo, timberMat);
      rail.position.set(mx, ry, mz);
      rail.rotation.y = angle;
      rail.castShadow = true;
      rail.receiveShadow = true;
      group.add(rail);
    }
  };

  // North, East, South solid fence runs + West fence with 2.2m Open Pasture Gate (lz in [-1.1, +1.1])
  addFenceRun(-4.2, -4.4, 4.2, -4.4, 6);
  addFenceRun(4.2, -4.4, 4.2, 4.4, 6);
  addFenceRun(-4.2, 4.4, 4.2, 4.4, 6);
  addFenceRun(-4.2, -4.4, -4.2, -1.1, 3);
  addFenceRun(-4.2, 1.1, -4.2, 4.4, 3);

  // Swung-Open West Timber Pasture Gate + Gatepost Lantern
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-4.2, 0, -1.1);
  gateGroup.rotation.y = -0.95; // swung open outward toward courtyard
  const gateFrameV = trackGeo(new THREE.BoxGeometry(0.1, 1.05, 0.1));
  for (const gz of [0.05, 2.05]) {
    const gv = new THREE.Mesh(gateFrameV, darkTimberMat);
    gv.position.set(0, 0.54, gz);
    gv.castShadow = true;
    gateGroup.add(gv);
  }
  const gateBarGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.08, 2.04));
  for (const gy of [0.38, 0.68, 0.96]) {
    const gb = new THREE.Mesh(gateBarGeo, timberMat);
    gb.position.set(0, gy, 1.05);
    gb.castShadow = true;
    gateGroup.add(gb);
  }
  group.add(gateGroup);

  const gateLantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 8, 8)), lanternMat);
  gateLantern.position.set(-4.2, 1.24, -1.1);
  group.add(gateLantern);

  // --- 2. Open-Front Timber Cattle Barn (Kandang Sapi) at North of Paddock ---
  // Centered at lx = 0.2, lz = -2.95 (4.8m W x 2.3m D)
  const barnGroup = new THREE.Group();
  barnGroup.position.set(0.2, 0, -2.95);

  const barnFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.9, 0.08, 2.4)), stoneMat);
  barnFloor.position.set(0, 0.04, 0);
  barnFloor.receiveShadow = true;
  barnGroup.add(barnFloor);

  // Barn Back & Half-Side Plank Walls
  const barnWallH = 2.45;
  const barnBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.76, barnWallH, 0.14)), barnWallMat);
  barnBack.position.set(0, 0.08 + barnWallH / 2, -1.12);
  barnBack.castShadow = true;
  barnBack.receiveShadow = true;
  barnGroup.add(barnBack);

  const barnSideGeo = trackGeo(new THREE.BoxGeometry(0.14, barnWallH * 0.72, 2.26));
  for (const sx of [-2.34, 2.34]) {
    const sw = new THREE.Mesh(barnSideGeo, barnWallMat);
    sw.position.set(sx, 0.08 + barnWallH * 0.36, 0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    barnGroup.add(sw);
  }

  // Timber Structural Posts (front open so cows can shelter freely)
  const barnPostGeo = trackGeo(new THREE.BoxGeometry(0.16, barnWallH + 0.1, 0.16));
  for (const [px, pz] of [
    [-2.34, -1.12],
    [2.34, -1.12],
    [-2.34, 1.1],
    [0, 1.1],
    [2.34, 1.1],
  ] as [number, number][]) {
    const bp = new THREE.Mesh(barnPostGeo, darkTimberMat);
    bp.position.set(px, 0.08 + barnWallH / 2, pz);
    bp.castShadow = true;
    barnGroup.add(bp);
  }

  // Sloped Barn Roof
  const barnRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.4, 0.15, 2.95)), roofMat);
  barnRoof.position.set(0, 0.08 + barnWallH + 0.16, 0.05);
  barnRoof.rotation.x = 0.16;
  barnRoof.castShadow = true;
  barnRoof.receiveShadow = true;
  barnGroup.add(barnRoof);

  // Golden Straw Bedding Mats & Stacked Hay Bales Inside Barn
  for (const bx of [-1.2, 1.2]) {
    const bedding = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.06, 1.5)), hayMat);
    bedding.position.set(bx, 0.11, -0.15);
    bedding.receiveShadow = true;
    barnGroup.add(bedding);
  }
  const baleGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.58, 12));
  baleGeo.rotateZ(Math.PI / 2);
  for (const [hx, hy, hz] of [
    [-1.75, 0.4, -0.68],
    [-1.1, 0.4, -0.68],
    [-1.42, 0.92, -0.68],
    [1.7, 0.4, -0.68],
  ] as [number, number, number][]) {
    const bale = new THREE.Mesh(baleGeo, hayMat);
    bale.position.set(hx, hy, hz);
    bale.castShadow = true;
    bale.receiveShadow = true;
    barnGroup.add(bale);
  }

  // Barn Warm Hanging Lantern & PointLight
  const barnBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), lanternMat);
  barnBulb.position.set(0, 2.28, 0.92);
  barnGroup.add(barnBulb);

  const barnLight = new THREE.PointLight(0xffb45c, 0.4, 10.0, 1.5);
  barnLight.position.set(0, 2.18, 0.45);
  barnGroup.add(barnLight);

  group.add(barnGroup);

  // --- 3. Interactive Station A: Palung Pakan Jerami (Hay Feeding Trough) ---
  const feedLocal = new THREE.Vector3(-1.85, 0, -0.25);
  const feedGroup = new THREE.Group();
  feedGroup.position.copy(feedLocal);

  const feedBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.48, 0.72)), timberMat);
  feedBox.position.y = 0.28;
  feedBox.castShadow = true;
  feedBox.receiveShadow = true;
  const feedLegGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.32, 0.1));
  for (const [fx, fz] of [
    [-0.72, -0.26],
    [0.72, -0.26],
    [-0.72, 0.26],
    [0.72, 0.26],
  ] as [number, number][]) {
    const fl = new THREE.Mesh(feedLegGeo, darkTimberMat);
    fl.position.set(fx, 0.16, fz);
    feedGroup.add(fl);
  }
  const hayMound = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.22, 0.54)), hayMat);
  hayMound.position.set(0, 0.54, 0);
  hayMound.castShadow = true;
  feedGroup.add(feedBox, hayMound);

  const feedProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.0, 1.1)), proxyMat);
  feedProxy.position.y = 0.5;
  feedProxy.layers.set(3);
  feedProxy.userData.stationKind = 'feed';
  feedGroup.add(feedProxy);
  interactiveMeshes.push(feedProxy);
  group.add(feedGroup);

  // --- 4. Interactive Station B: Palung Air Minum (Cattle Watering Trough) ---
  const troughLocal = new THREE.Vector3(2.15, 0, -0.25);
  const troughGroup = new THREE.Group();
  troughGroup.position.copy(troughLocal);

  const troughBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.46, 0.72)), stoneMat);
  troughBody.position.y = 0.23;
  troughBody.castShadow = true;
  troughBody.receiveShadow = true;
  const troughWater = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 0.08, 0.52)), waterMat);
  troughWater.position.set(0, 0.41, 0);
  troughGroup.add(troughBody, troughWater);

  const troughProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.95, 1.05)), proxyMat);
  troughProxy.position.y = 0.48;
  troughProxy.layers.set(3);
  troughProxy.userData.stationKind = 'trough';
  troughGroup.add(troughProxy);
  interactiveMeshes.push(troughProxy);
  group.add(troughGroup);

  // --- 5. Interactive Station C: Pos Pemerahan & Ember Susu (Milk Churn Stand) ---
  const milkLocal = new THREE.Vector3(-3.35, 0, -2.55);
  const milkGroup = new THREE.Group();
  milkGroup.position.copy(milkLocal);

  const milkBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.44, 0.58)), darkTimberMat);
  milkBench.position.y = 0.22;
  milkBench.castShadow = true;
  const churn1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 0.46, 14)), steelMat);
  churn1.position.set(-0.2, 0.67, 0);
  churn1.castShadow = true;
  const churnNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.12, 14)), brassMat);
  churnNeck.position.set(-0.2, 0.94, 0);
  const churn2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.38, 12)), steelMat);
  churn2.position.set(0.22, 0.63, 0.04);
  churn2.castShadow = true;
  milkGroup.add(milkBench, churn1, churnNeck, churn2);

  const milkProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 1.2, 0.95)), proxyMat);
  milkProxy.position.y = 0.6;
  milkProxy.layers.set(3);
  milkProxy.userData.stationKind = 'milk';
  milkGroup.add(milkProxy);
  interactiveMeshes.push(milkProxy);
  group.add(milkGroup);

  // --- 6. Three Articulated Lifelike Dairy Cows (Composite 10+ Part Models) ---
  const muzzleMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0xe8b5a6, roughness: 0.72, metalness: 0.0, sheen: 0.2 }),
  );
  const hornMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.55, metalness: 0.05 }),
  );
  const hoofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x241d19, roughness: 0.65, metalness: 0.05 }),
  );
  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0x161210, roughness: 0.12, clearcoat: 1.0 }),
  );
  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c3626, roughness: 0.78, metalness: 0.05 }),
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap: textures.contactShadowMap,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );

  // Shared geometries for cows
  const torsoGeo = trackGeo(new THREE.CapsuleGeometry(0.36, 0.78, 8, 14));
  torsoGeo.rotateX(Math.PI / 2);
  const legUpperGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.054, 0.52, 8));
  const hoofGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.065, 0.09, 8));
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.34, 10));
  const headGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.28, 0.36));
  const snoutGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.18));
  const earGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.08));
  const hornGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.16, 8));
  const cowEyeGeo = trackGeo(new THREE.SphereGeometry(0.026, 8, 6));
  const udderGeo = trackGeo(new THREE.SphereGeometry(0.15, 10, 8));
  const teatGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.012, 0.07, 6));
  const tailGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.015, 0.54, 6));
  const bellGeo = trackGeo(new THREE.ConeGeometry(0.052, 0.09, 8));
  const cowShadowGeo = trackGeo(new THREE.PlaneGeometry(1.3, 1.8));
  cowShadowGeo.rotateX(-Math.PI / 2);

  const cowSpecs: Array<{
    id: string;
    name: string;
    breed: string;
    baseHex: string;
    patchHex: string | null;
    seed: number;
    lx: number;
    lz: number;
    yaw: number;
  }> = [
    {
      id: 'cow-1',
      name: 'Bella',
      breed: 'Sapi Perah Holstein',
      baseHex: '#f0ece2',
      patchHex: '#232426',
      seed: 111,
      lx: -1.4,
      lz: 1.4,
      yaw: 0.4,
    },
    {
      id: 'cow-2',
      name: 'Surya',
      breed: 'Sapi Jersey',
      baseHex: '#b87642',
      patchHex: '#6b3e1f',
      seed: 222,
      lx: 1.5,
      lz: 1.9,
      yaw: -1.1,
    },
    {
      id: 'cow-3',
      name: 'Melati',
      breed: 'Sapi Belang Merah',
      baseHex: '#ebe4d6',
      patchHex: '#7e3c28',
      seed: 333,
      lx: 0.2,
      lz: 3.1,
      yaw: 2.3,
    },
  ];

  const cows: CowAgent[] = [];

  for (const spec of cowSpecs) {
    const coatTex = createCowCoatTexture(
      spec.baseHex,
      spec.patchHex,
      spec.seed,
      textures.walnutMap.anisotropy,
    );
    extraTextures.push(coatTex);
    const coatMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: coatTex,
        roughness: 0.86,
        metalness: 0.0,
        sheen: 0.35,
        sheenRoughness: 0.8,
      }),
    );

    const cowGroup = new THREE.Group();
    cowGroup.position.set(spec.lx, 0, spec.lz);
    cowGroup.rotation.y = spec.yaw;

    const shadow = new THREE.Mesh(cowShadowGeo, contactShadowMat);
    shadow.position.y = 0.015;
    cowGroup.add(shadow);

    // Barrel Torso
    const body = new THREE.Mesh(torsoGeo, coatMat);
    body.position.set(0, 0.86, 0);
    body.scale.set(0.95, 1.04, 1.02);
    body.castShadow = true;
    body.receiveShadow = true;
    cowGroup.add(body);

    // Pink Udder + Teats
    const udder = new THREE.Mesh(udderGeo, muzzleMat);
    udder.position.set(0, 0.56, -0.28);
    udder.scale.set(1.0, 0.72, 1.15);
    cowGroup.add(udder);
    for (const [tx, tz] of [
      [-0.05, -0.23],
      [0.05, -0.23],
      [-0.05, -0.33],
      [0.05, -0.33],
    ] as [number, number][]) {
      const teat = new THREE.Mesh(teatGeo, muzzleMat);
      teat.position.set(tx, 0.46, tz);
      cowGroup.add(teat);
    }

    // 4 Articulated Legs
    const legOffsets: Array<[number, number]> = [
      [-0.2, 0.38],
      [0.2, 0.38],
      [-0.2, -0.38],
      [0.2, -0.38],
    ];
    const legPivots: THREE.Group[] = [];
    for (const [lx, lz] of legOffsets) {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.62, lz);
      const upper = new THREE.Mesh(legUpperGeo, coatMat);
      upper.position.y = -0.26;
      upper.castShadow = true;
      const hoof = new THREE.Mesh(hoofGeo, hoofMat);
      hoof.position.y = -0.56;
      hoof.castShadow = true;
      lp.add(upper, hoof);
      cowGroup.add(lp);
      legPivots.push(lp);
    }

    // Articulated Neck, Head, Snout, Ears, Horns, Eyes & Brass Cowbell
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.94, 0.54);

    const neck = new THREE.Mesh(neckGeo, coatMat);
    neck.position.set(0, 0.08, 0.14);
    neck.rotation.x = Math.PI * 0.28;
    neck.castShadow = true;

    const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.025, 6, 14)), collarMat);
    collar.position.set(0, 0.04, 0.12);
    collar.rotation.x = Math.PI * 0.32;
    const bell = new THREE.Mesh(bellGeo, brassMat);
    bell.position.set(0, -0.1, 0.22);

    const skull = new THREE.Mesh(headGeo, coatMat);
    skull.position.set(0, 0.18, 0.32);
    skull.castShadow = true;

    const snout = new THREE.Mesh(snoutGeo, muzzleMat);
    snout.position.set(0, 0.11, 0.5);

    for (const sgn of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, coatMat);
      ear.position.set(sgn * 0.21, 0.24, 0.26);
      ear.rotation.z = sgn * -0.25;
      ear.rotation.y = sgn * -0.2;
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.position.set(sgn * 0.13, 0.36, 0.26);
      horn.rotation.z = sgn * -0.52;
      horn.rotation.x = 0.25;
      const eye = new THREE.Mesh(cowEyeGeo, eyeMat);
      eye.position.set(sgn * 0.145, 0.22, 0.39);
      headPivot.add(ear, horn, eye);
    }
    headPivot.add(neck, collar, bell, skull, snout);
    cowGroup.add(headPivot);

    // Swishing Tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.98, -0.68);
    const tailMesh = new THREE.Mesh(tailGeo, coatMat);
    tailMesh.position.set(0, -0.26, -0.04);
    tailMesh.rotation.x = 0.18;
    const tailTuft = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 6, 6)), hoofMat);
    tailTuft.position.set(0, -0.52, -0.09);
    tailPivot.add(tailMesh, tailTuft);
    cowGroup.add(tailPivot);

    // Interactive Raycast Proxy on Layer 3
    const cowProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.35, 1.75)), proxyMat);
    cowProxy.position.set(0, 0.68, 0.08);
    cowProxy.layers.set(3);
    cowProxy.userData.stationKind = 'cow';
    cowProxy.userData.cowId = spec.id;
    cowGroup.add(cowProxy);
    interactiveMeshes.push(cowProxy);

    group.add(cowGroup);

    cows.push({
      id: spec.id,
      name: spec.name,
      breed: spec.breed,
      group: cowGroup,
      headPivot,
      tailPivot,
      legs: legPivots as [THREE.Group, THREE.Group, THREE.Group, THREE.Group],
      proxyMesh: cowProxy,
      lx: spec.lx,
      lz: spec.lz,
      yaw: spec.yaw,
      targetLx: spec.lx,
      targetLz: spec.lz,
      state: 'graze',
      stateTimer: 1.5 + spec.seed * 0.01,
      walkPhase: spec.seed * 0.1,
      hunger: 0.72,
      hydration: 0.68,
      milkReady: 0.85,
    });
  }

  const pickNextTarget = (cow: CowAgent) => {
    // Keep within pasture open lawn area avoiding barn & troughs
    cow.targetLx = -3.1 + Math.random() * 6.4;
    cow.targetLz = 0.65 + Math.random() * 2.95;
  };

  return {
    group,
    interactiveMeshes,
    cows,
    getStationWorldPos: (kind, out = new THREE.Vector3()) => {
      const local =
        kind === 'feed' ? feedLocal : kind === 'trough' ? troughLocal : milkLocal;
      return out.set(x + local.x, y + local.y, z + local.z);
    },
    setTroughWaterLevel: (ratio) => {
      const r = THREE.MathUtils.clamp(ratio, 0, 1);
      troughWater.visible = r > 0.02;
      troughWater.position.y = 0.18 + r * 0.24;
    },
    setFeedTroughLevel: (ratio) => {
      const r = THREE.MathUtils.clamp(ratio, 0, 1);
      hayMound.visible = r > 0.02;
      hayMound.scale.y = 0.25 + r * 0.75;
    },
    update: (dt, elapsed, nightFactor) => {
      lanternMat.emissiveIntensity = 0.4 + nightFactor * 2.1;
      barnLight.intensity = 0.4 + nightFactor * 2.2;

      for (let i = 0; i < cows.length; i++) {
        const cow = cows[i];

        // Slow metabolic progression
        cow.hunger = Math.max(0.1, cow.hunger - dt * 0.004);
        cow.hydration = Math.max(0.1, cow.hydration - dt * 0.005);
        const wellness = (cow.hunger + cow.hydration) * 0.5;
        cow.milkReady = Math.min(1, cow.milkReady + dt * (0.008 + wellness * 0.012));

        cow.stateTimer -= dt;
        if (cow.stateTimer <= 0) {
          if (cow.state === 'walk') {
            cow.state = Math.random() > 0.35 ? 'graze' : 'idle';
            cow.stateTimer = 3.2 + Math.random() * 4.0;
          } else {
            pickNextTarget(cow);
            cow.state = 'walk';
            cow.stateTimer = 4.0 + Math.random() * 4.0;
          }
        }

        let speed = 0;
        if (cow.state === 'walk') {
          const dx = cow.targetLx - cow.lx;
          const dz = cow.targetLz - cow.lz;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.22) {
            cow.state = 'graze';
            cow.stateTimer = 3.0 + Math.random() * 3.5;
          } else {
            const desiredYaw = Math.atan2(dx, dz);
            let diff = ((desiredYaw - cow.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
            if (diff < -Math.PI) diff += Math.PI * 2;
            cow.yaw += diff * Math.min(1, dt * 3.2);
            speed = 0.78;
            cow.lx += (dx / dist) * speed * dt;
            cow.lz += (dz / dist) * speed * dt;
          }
        }

        cow.group.position.set(cow.lx, 0, cow.lz);
        cow.group.rotation.y = cow.yaw;

        // Tail gentle swish
        cow.tailPivot.rotation.z = Math.sin(elapsed * 2.4 + i * 1.7) * 0.24;

        if (speed > 0.05) {
          cow.walkPhase += dt * 4.8;
          const swing = Math.sin(cow.walkPhase) * 0.34;
          cow.legs[0].rotation.x = swing;
          cow.legs[3].rotation.x = swing;
          cow.legs[1].rotation.x = -swing;
          cow.legs[2].rotation.x = -swing;
          cow.headPivot.rotation.x = THREE.MathUtils.damp(cow.headPivot.rotation.x, 0.06, 6, dt);
          cow.headPivot.rotation.y = Math.sin(cow.walkPhase * 0.5) * 0.06;
        } else {
          for (const leg of cow.legs) {
            leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0, 8, dt);
          }
          if (cow.state === 'graze') {
            const chew = Math.sin(elapsed * 5.2 + i * 2.1) * 0.06;
            cow.headPivot.rotation.x = THREE.MathUtils.damp(
              cow.headPivot.rotation.x,
              0.72 + chew,
              5,
              dt,
            );
            cow.headPivot.rotation.y = Math.sin(elapsed * 0.7 + i) * 0.14;
          } else {
            cow.headPivot.rotation.x = THREE.MathUtils.damp(cow.headPivot.rotation.x, 0.02, 5, dt);
            cow.headPivot.rotation.y = Math.sin(elapsed * 0.55 + i * 1.3) * 0.22;
          }
        }
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
    },
  };
}

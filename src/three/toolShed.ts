import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export const SHED_POS = { x: -0.7, z: -8.4 };

export type ShedStationKind = 'hoe' | 'fertilizer' | 'bucket';

export interface ToolShedHandle {
  group: THREE.Group;
  interactiveMeshes: THREE.Mesh[];
  getStationWorldPos: (kind: ShedStationKind, out?: THREE.Vector3) => THREE.Vector3;
  updateNightGlow: (nightFactor: number) => void;
  dispose: () => void;
}

export function buildToolShed(
  textures: ProceduralTextureSet,
  x: number,
  y: number,
  z: number,
): ToolShedHandle {
  const group = new THREE.Group();
  group.name = 'GardenToolShed';
  group.position.set(x, y, z);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const interactiveMeshes: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Calibrated PBR Materials with Normal & Roughness Maps
  const plankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a5639,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.76,
      metalness: 0.04,
    }),
  );

  const frameTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x523522,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );

  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x455647,
      map: textures.roofTileMap,
      normalMap: textures.roofTileNormalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: textures.roofTileRoughnessMap,
      roughness: 0.76,
      metalness: 0.12,
    }),
  );

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x86877e,
      map: textures.stoneMap,
      normalMap: textures.stoneNormalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: textures.stoneRoughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4aa,
      normalMap: textures.brassNormalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: textures.brassRoughnessMap,
      roughness: 0.32,
      metalness: 0.86,
      envMapIntensity: 1.15,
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

  const burlapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa4895d,
      map: textures.fabricMap,
      normalMap: textures.fabricNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const compostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2e2116,
      normalMap: textures.mossNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const lanternMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe9b5,
      emissive: new THREE.Color(0xffb454),
      emissiveIntensity: 0.35,
      roughness: 0.25,
    }),
  );

  const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  // 1. Enlarged Stone Pad & Plank Floor (5.6m W x 4.2m D)
  const floorTopY = 0.1;
  const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.84, floorTopY, 4.44)), stoneMat);
  pad.position.set(0, floorTopY / 2, 0);
  pad.receiveShadow = true;
  group.add(pad);

  const floorDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.56, 0.02, 4.16)),
    plankMat,
  );
  floorDeck.position.set(0, floorTopY + 0.01, 0);
  floorDeck.receiveShadow = true;
  group.add(floorDeck);

  // 2. Enlarged Shed Walls (Open Front Double-Doorway lx in [-1.18, +1.18])
  const wallH = 2.85;
  const wallMidY = floorTopY + wallH / 2;

  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, wallH, 0.16)), plankMat);
  backWall.position.set(0, wallMidY, -2.06);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const sideWallGeo = trackGeo(new THREE.BoxGeometry(0.16, wallH, 4.2));
  for (const sx of [-2.76, 2.76]) {
    const sw = new THREE.Mesh(sideWallGeo, plankMat);
    sw.position.set(sx, wallMidY, 0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    group.add(sw);
  }

  // Front Wings
  const frontWingW = 1.6;
  const frontWingGeo = trackGeo(new THREE.BoxGeometry(frontWingW, wallH, 0.16));
  for (const sgn of [-1, 1]) {
    const fw = new THREE.Mesh(frontWingGeo, plankMat);
    fw.position.set(sgn * (1.18 + frontWingW / 2), wallMidY, 2.06);
    fw.castShadow = true;
    fw.receiveShadow = true;
    group.add(fw);
  }

  // Front doorway lintel header
  const doorHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.38, 0.18)), frameTimberMat);
  doorHeader.position.set(0, floorTopY + wallH - 0.19, 2.06);
  group.add(doorHeader);

  // Corner & Door Posts
  const postGeo = trackGeo(new THREE.BoxGeometry(0.18, wallH + 0.06, 0.18));
  for (const [px, pz] of [
    [-2.78, -2.06],
    [2.78, -2.06],
    [-2.78, 2.06],
    [2.78, 2.06],
    [-1.18, 2.06],
    [1.18, 2.06],
  ] as [number, number][]) {
    const post = new THREE.Mesh(postGeo, frameTimberMat);
    post.position.set(px, wallMidY, pz);
    post.castShadow = true;
    group.add(post);
  }

  // Swung-Open Double Barn Doors
  const barnDoorGeo = trackGeo(new THREE.BoxGeometry(1.12, 2.45, 0.08));
  for (const sgn of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sgn * 1.18, floorTopY, 2.08);
    pivot.rotation.y = sgn * -1.24;
    const door = new THREE.Mesh(barnDoorGeo, frameTimberMat);
    door.position.set(-sgn * 0.56, 1.225, 0);
    door.castShadow = true;
    pivot.add(door);
    group.add(pivot);
  }

  // Tall Pitched Sloped Shed Roof
  const roofMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.25, 0.16, 4.9)),
    roofMat,
  );
  roofMesh.position.set(0, floorTopY + wallH + 0.18, 0.06);
  roofMesh.rotation.x = 0.14;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Shed Porch Lantern & Interior Light
  const lanternBulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), lanternMat);
  lanternBulb.position.set(0, floorTopY + wallH - 0.14, 2.24);
  group.add(lanternBulb);

  const shedLight = new THREE.PointLight(0xffb862, 0.45, 9.5, 1.5);
  shedLight.position.set(0, floorTopY + wallH - 0.35, 0.45);
  group.add(shedLight);

  // Center Rear Potting Workbench (Back Wall: lx = 0, lz = -1.52)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(0, floorTopY, -1.52);
  const benchTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.08, 0.78)), plankMat);
  benchTop.position.y = 0.86;
  benchTop.castShadow = true;
  benchGroup.add(benchTop);
  const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.84, 0.09));
  for (const [bx, bz] of [
    [-0.92, -0.32],
    [0.92, -0.32],
    [-0.92, 0.32],
    [0.92, 0.32],
  ] as [number, number][]) {
    const leg = new THREE.Mesh(benchLegGeo, frameTimberMat);
    leg.position.set(bx, 0.42, bz);
    benchGroup.add(leg);
  }
  // Terracotta pots & brass watering pot on workbench
  for (const px of [-0.55, -0.25, 0.35]) {
    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.2, 10)),
      burlapMat,
    );
    pot.position.set(px, 1.0, 0.05);
    benchGroup.add(pot);
  }
  const brassKettle = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 12)),
    brassMat,
  );
  brassKettle.position.set(0.68, 1.02, -0.05);
  benchGroup.add(brassKettle);
  group.add(benchGroup);

  // --- 3. Interactive Supply Station A: Rak Cangkul & Batu Asah (Hoe Rack - Left Interior) ---
  const hoeStationLocal = new THREE.Vector3(-1.82, floorTopY, -0.78);
  const rackGroup = new THREE.Group();
  rackGroup.position.copy(hoeStationLocal);

  const rackFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 1.48, 0.3)), frameTimberMat);
  rackFrame.position.set(0, 0.74, -0.22);
  rackGroup.add(rackFrame);

  // 3 Resting Hoes (Cangkul) leaning on the rack
  for (const hx of [-0.4, 0.0, 0.4]) {
    const hoeObj = new THREE.Group();
    hoeObj.position.set(hx, 0.02, 0.04);
    hoeObj.rotation.x = -0.14;
    const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.03, 1.42, 8)), plankMat);
    handle.position.y = 0.71;
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.026)), steelMat);
    blade.position.set(0, 1.36, 0.11);
    blade.rotation.x = 0.45;
    hoeObj.add(handle, blade);
    rackGroup.add(hoeObj);
  }
  // Sharpening Whetstone Stand beside Hoe Rack
  const grindBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.62, 0.42)), frameTimberMat);
  grindBase.position.set(-0.2, 0.31, 0.42);
  const grindWheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 14)), stoneMat);
  grindWheel.rotation.z = Math.PI / 2;
  grindWheel.position.set(-0.2, 0.72, 0.42);
  rackGroup.add(grindBase, grindWheel);

  const hoeProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.65, 1.15)), proxyMat);
  hoeProxy.position.set(0, 0.82, 0.15);
  hoeProxy.layers.set(3);
  hoeProxy.userData.stationKind = 'hoe';
  rackGroup.add(hoeProxy);
  interactiveMeshes.push(hoeProxy);
  group.add(rackGroup);

  // --- 4. Interactive Supply Station B: Bak Pupuk & Baki Benih (Fertilizer & Seed Bin - Right Interior) ---
  const fertStationLocal = new THREE.Vector3(1.82, floorTopY, -0.68);
  const fertGroup = new THREE.Group();
  fertGroup.position.copy(fertStationLocal);

  const binBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.68, 0.88)), plankMat);
  binBox.position.y = 0.34;
  binBox.castShadow = true;
  const compostMound = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.46, 10, 8)), compostMat);
  compostMound.position.set(0, 0.64, 0);
  compostMound.scale.set(1.2, 0.45, 0.88);

  // Three Burlap Fertilizer & Seed Sacks beside the bin
  const sackGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 0.58, 10));
  for (const [sx, sz, tilt] of [
    [-0.32, 0.68, 0.08],
    [0.05, 0.7, -0.04],
    [0.38, 0.64, -0.1],
  ] as [number, number, number][]) {
    const sack = new THREE.Mesh(sackGeo, burlapMat);
    sack.position.set(sx, 0.29, sz);
    sack.rotation.z = tilt;
    fertGroup.add(sack);
  }
  fertGroup.add(binBox, compostMound);

  const fertProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 1.25, 1.5)), proxyMat);
  fertProxy.position.set(0, 0.62, 0.28);
  fertProxy.layers.set(3);
  fertProxy.userData.stationKind = 'fertilizer';
  fertGroup.add(fertProxy);
  interactiveMeshes.push(fertProxy);
  group.add(fertGroup);

  // --- 5. Interactive Supply Station C: Rak Ember & Gembor (Bucket Bench - Front Right Apron) ---
  const bucketStationLocal = new THREE.Vector3(1.94, floorTopY, 2.48);
  const bucketRack = new THREE.Group();
  bucketRack.position.copy(bucketStationLocal);

  const bench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.08, 0.4, 0.56)), frameTimberMat);
  bench.position.y = 0.2;
  bench.castShadow = true;
  bucketRack.add(bench);

  // Brass-rimmed Bucket (Ember) sitting on bench
  const bucketBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.32, 12)),
    steelMat,
  );
  bucketBody.position.set(-0.22, 0.56, 0);
  const bucketRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.016, 6, 16)), brassMat);
  bucketRim.rotation.x = Math.PI / 2;
  bucketRim.position.set(-0.22, 0.72, 0);

  // Brass Watering Can beside it
  const canBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 0.26, 10)),
    brassMat,
  );
  canBody.position.set(0.24, 0.53, 0);
  bucketRack.add(bucketBody, bucketRim, canBody);

  const bucketProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 1.05, 0.95)), proxyMat);
  bucketProxy.position.set(0, 0.52, 0);
  bucketProxy.layers.set(3);
  bucketProxy.userData.stationKind = 'bucket';
  bucketRack.add(bucketProxy);
  interactiveMeshes.push(bucketProxy);
  group.add(bucketRack);

  return {
    group,
    interactiveMeshes,
    getStationWorldPos: (kind, out = new THREE.Vector3()) => {
      const local =
        kind === 'hoe'
          ? hoeStationLocal
          : kind === 'fertilizer'
            ? fertStationLocal
            : bucketStationLocal;
      return out.set(x + local.x, y + local.y, z + local.z);
    },
    updateNightGlow: (nightFactor: number) => {
      lanternMat.emissiveIntensity = 0.35 + nightFactor * 2.1;
      shedLight.intensity = 0.45 + nightFactor * 2.3;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

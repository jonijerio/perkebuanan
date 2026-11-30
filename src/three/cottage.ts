import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface CottageHandle {
  group: THREE.Group;
  updateNightGlow: (nightFactor: number) => void;
  dispose: () => void;
}

export function buildBotanistCottage(
  textures: ProceduralTextureSet,
  x: number,
  y: number,
  z: number,
): CottageHandle {
  const group = new THREE.Group();
  group.name = 'BotanistCottage';
  group.position.set(x, y, z);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Calibrated PBR Materials with Normal & Roughness Maps
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d8d84,
      map: textures.stoneMap,
      normalMap: textures.stoneNormalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: textures.stoneRoughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const plasterWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3dac8,
      map: textures.plasterMap,
      normalMap: textures.plasterNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const interiorPlasterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ecdc,
      map: textures.plasterMap,
      normalMap: textures.plasterNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.88,
      metalness: 0.01,
    }),
  );

  const timberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3d28,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );

  const floorPlankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x764f33,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.58,
      metalness: 0.04,
    }),
  );

  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5d4539,
      map: textures.roofTileMap,
      normalMap: textures.roofTileNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: textures.roofTileRoughnessMap,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a461,
      map: textures.brassMap,
      normalMap: textures.brassNormalMap,
      roughnessMap: textures.brassRoughnessMap,
      roughness: 0.32,
      metalness: 0.86,
      envMapIntensity: 1.2,
    }),
  );

  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x82372b,
      map: textures.fabricMap,
      normalMap: textures.fabricNormalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const linenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3decf,
      map: textures.fabricMap,
      normalMap: textures.fabricNormalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const blanketMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b6345,
      map: textures.fabricMap,
      normalMap: textures.fabricNormalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const hearthEmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b1610,
      emissive: new THREE.Color(0xff6b24),
      emissiveIntensity: 1.35,
      roughness: 0.85,
    }),
  );

  const windowGlowMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffeacc,
      emissive: new THREE.Color(0xffb454),
      emissiveIntensity: 0.15,
      transparent: true,
      opacity: 0.44,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.92,
      side: THREE.DoubleSide,
    }),
  );

  const lanternBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffb454),
      emissiveIntensity: 0.6,
      roughness: 0.25,
    }),
  );

  // Enlarged Grand Cottage Footprint: 7.6m W x 5.8m D x 3.35m Wall Height
  const floorTopY = 0.3;

  // --- 1. Foundation Plinth, Interior Floor & Expanded Front Porch Steps ---
  const foundation = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.8, floorTopY, 6.0)),
    stoneMat,
  );
  foundation.position.set(0, floorTopY / 2, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  group.add(foundation);

  const interiorFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.4, 0.02, 5.6)),
    floorPlankMat,
  );
  interiorFloor.position.set(0, floorTopY + 0.01, 0);
  interiorFloor.receiveShadow = true;
  group.add(interiorFloor);

  // Front Porch Veranda Deck (+Z side: lz 2.98 .. 4.72)
  const porchDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.6, floorTopY, 1.75)),
    floorPlankMat,
  );
  porchDeck.position.set(0, floorTopY / 2, 3.85);
  porchDeck.castShadow = true;
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  // Smooth Porch Steps for walking up
  const step1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 0.11, 0.46)), stoneMat);
  step1.position.set(0, 0.055, 5.34);
  step1.receiveShadow = true;
  group.add(step1);

  const step2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.45, 0.21, 0.45)), stoneMat);
  step2.position.set(0, 0.105, 4.92);
  step2.receiveShadow = true;
  group.add(step2);

  // --- 2. Hollow Walk-In Cottage Walls (Widened Front Doorway lx in [-0.82, +0.82]) ---
  const wallH = 3.35;
  const wallCenterY = floorTopY + wallH / 2;
  const wallThick = 0.2;

  // Back wall (lz = -2.82)
  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.44, wallH, wallThick)),
    plasterWallMat,
  );
  backWall.position.set(0, wallCenterY, -2.82);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Interior wainscoting lining back wall
  const backWainscot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.16, wallH - 0.1, 0.04)),
    interiorPlasterMat,
  );
  backWainscot.position.set(0, wallCenterY, -2.7);
  backWainscot.receiveShadow = true;
  group.add(backWainscot);

  // Left & Right side walls (lx = ±3.72)
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(wallThick, wallH, 5.84));
  for (const sx of [-3.72, 3.72]) {
    const sw = new THREE.Mesh(sideWallGeo, plasterWallMat);
    sw.position.set(sx, wallCenterY, 0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    group.add(sw);
  }

  // Front Wall Wings (leaving doorway lx in [-0.82, +0.82], height 2.40m open)
  const wingW = 2.92;
  const wingGeo = trackGeo(new THREE.BoxGeometry(wingW, wallH, wallThick));
  for (const sgn of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, plasterWallMat);
    wing.position.set(sgn * (0.82 + wingW / 2), wallCenterY, 2.82);
    wing.castShadow = true;
    wing.receiveShadow = true;
    group.add(wing);
  }

  // Front Doorway Header Wall above 2.40m
  const doorOpenH = 2.4;
  const headerH = wallH - doorOpenH;
  const doorHeaderWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.68, headerH, wallThick)),
    plasterWallMat,
  );
  doorHeaderWall.position.set(0, floorTopY + doorOpenH + headerH / 2, 2.82);
  doorHeaderWall.castShadow = true;
  group.add(doorHeaderWall);

  // Corner & Doorway Timber Framing
  const beamGeo = trackGeo(new THREE.BoxGeometry(0.22, wallH + 0.06, 0.22));
  for (const bx of [-3.74, 3.74]) {
    for (const bz of [-2.82, 2.82]) {
      const beam = new THREE.Mesh(beamGeo, timberMat);
      beam.position.set(bx, wallCenterY, bz);
      beam.castShadow = true;
      group.add(beam);
    }
  }

  const doorJambGeo = trackGeo(new THREE.BoxGeometry(0.12, doorOpenH, 0.24));
  for (const dx of [-0.82, 0.82]) {
    const jamb = new THREE.Mesh(doorJambGeo, timberMat);
    jamb.position.set(dx, floorTopY + doorOpenH / 2, 2.82);
    group.add(jamb);
  }
  const doorLintel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.76, 0.14, 0.26)),
    timberMat,
  );
  doorLintel.position.set(0, floorTopY + doorOpenH, 2.82);
  group.add(doorLintel);

  // Swung-Open Wooden Cottage Door (anchored at left jamb, ajar inward)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.76, floorTopY, 2.74);
  doorPivot.rotation.y = 1.32;
  const doorLeaf = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.42, 2.26, 0.08)),
    roofMat,
  );
  doorLeaf.position.set(0.71, 1.13, 0);
  doorLeaf.castShadow = true;
  const doorKnob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), brassMat);
  doorKnob.position.set(1.24, 1.04, 0.07);
  doorPivot.add(doorLeaf, doorKnob);
  group.add(doorPivot);

  // Windows (front wings, dual side windows per wall, rear picture window)
  const addWindow = (wx: number, wy: number, wz: number, rotY = 0, w = 1.25, h = 1.28) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.24)), timberMat);
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 0.2, h - 0.2)), windowGlowMat);
    pane.position.z = 0.0;
    const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.14, 0.05, 0.26)), timberMat);
    const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, h - 0.14, 0.26)), timberMat);
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.1, 0.32)), timberMat);
    sill.position.set(0, -h / 2 - 0.02, 0.03);
    winGroup.add(frame, pane, crossH, crossV, sill);
    group.add(winGroup);
  };

  addWindow(-2.35, 1.98, 2.84, 0);
  addWindow(2.35, 1.98, 2.84, 0);
  addWindow(-3.74, 1.98, -1.25, -Math.PI / 2);
  addWindow(-3.74, 1.98, 1.25, -Math.PI / 2);
  addWindow(3.74, 1.98, -1.25, Math.PI / 2);
  addWindow(3.74, 1.98, 1.25, Math.PI / 2);
  addWindow(0, 2.02, -2.84, Math.PI, 1.85, 1.32);

  // --- 3. Spacious Furnished Interior ---
  // Woven Grand Center Rug
  const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.02, 3.6)), rugMat);
  rug.position.set(0, floorTopY + 0.02, 0.25);
  rug.receiveShadow = true;
  group.add(rug);

  // Stone Hearth Fireplace (Left Wall Midpoint: lx = -3.32, lz = -0.25)
  const hearthGroup = new THREE.Group();
  hearthGroup.position.set(-3.32, floorTopY, -0.25);
  const hearthBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.2, 1.48)), stoneMat);
  hearthBase.position.y = 0.1;
  const hearthBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 2.95, 1.26)), stoneMat);
  hearthBack.position.set(-0.08, 1.5, 0);
  const mantle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.12, 1.44)), timberMat);
  mantle.position.set(0.02, 1.38, 0);
  const embers = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.62)), hearthEmberMat);
  embers.position.set(0.1, 0.28, 0);
  hearthGroup.add(hearthBase, hearthBack, mantle, embers);
  group.add(hearthGroup);

  const hearthLight = new THREE.PointLight(0xff7d3b, 0.55, 6.2, 1.6);
  hearthLight.position.set(-2.9, floorTopY + 0.58, -0.25);
  group.add(hearthLight);

  // Botanist's Oak Writing Desk + Chair + Lamp + Journal (Back-Left: lx = -2.15, lz = -2.05)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-2.15, floorTopY, -2.05);
  const deskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.09, 0.85)), timberMat);
  deskTop.position.y = 0.78;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);
  const legGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.76, 0.09));
  for (const [lx, lz] of [
    [-0.74, -0.34],
    [0.74, -0.34],
    [-0.74, 0.34],
    [0.74, 0.34],
  ] as [number, number][]) {
    const leg = new THREE.Mesh(legGeo, timberMat);
    leg.position.set(lx, 0.38, lz);
    deskGroup.add(leg);
  }
  const book = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.3)), linenMat);
  book.position.set(-0.14, 0.85, 0.08);
  book.rotation.y = 0.18;
  const deskLamp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 8)), brassMat);
  deskLamp.position.set(0.55, 0.94, -0.18);
  const chairSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.07, 0.52)), timberMat);
  chairSeat.position.set(0, 0.46, 0.64);
  const chairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.52, 0.07)), timberMat);
  chairBack.position.set(0, 0.72, 0.87);
  deskGroup.add(book, deskLamp, chairSeat, chairBack);
  group.add(deskGroup);

  // Cozy Double Oak Bed (Back-Right Corner: lx = +2.35, lz = -1.45)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(2.35, floorTopY, -1.45);
  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.3, 2.25)), timberMat);
  bedFrame.position.y = 0.2;
  const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 1.0, 0.12)), timberMat);
  headboard.position.set(0, 0.62, -1.08);
  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.78, 0.18, 2.1)), linenMat);
  mattress.position.y = 0.42;
  const blanket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.82, 0.2, 1.45)), blanketMat);
  blanket.position.set(0, 0.43, 0.32);
  for (const px of [-0.42, 0.42]) {
    const pillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.14, 0.4)), linenMat);
    pillow.position.set(px, 0.55, -0.76);
    bedGroup.add(pillow);
  }
  bedGroup.add(bedFrame, headboard, mattress, blanket);
  group.add(bedGroup);

  // Tall Apothecary Bookcase (Right-Front Wall: lx = +3.28, lz = +1.45)
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(3.28, floorTopY, 1.45);
  shelfGroup.rotation.y = -Math.PI / 2;
  const shelfBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 2.25, 0.48)), timberMat);
  shelfBody.position.y = 1.12;
  shelfBody.castShadow = true;
  shelfGroup.add(shelfBody);
  group.add(shelfGroup);

  // Reading Armchair & Side Table (Left-Front Corner: lx = -2.35, lz = +1.45)
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(-2.35, floorTopY, 1.45);
  loungeGroup.rotation.y = 0.55;
  const armchairSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.4, 0.84)), rugMat);
  armchairSeat.position.y = 0.22;
  const armchairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.66, 0.16)), rugMat);
  armchairBack.position.set(0, 0.62, -0.34);
  const teaTable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.5, 10)), timberMat);
  teaTable.position.set(0.78, 0.25, 0.15);
  loungeGroup.add(armchairSeat, armchairBack, teaTable);
  group.add(loungeGroup);

  // Hanging Interior Brass Chandelier + Warm Interior PointLight
  const chandelierCord = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8)),
    brassMat,
  );
  chandelierCord.position.set(0, 3.3, 0);
  const chandelierRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.32, 0.025, 8, 18)),
    brassMat,
  );
  chandelierRing.rotation.x = Math.PI / 2;
  chandelierRing.position.set(0, 2.92, 0);
  const chandelierBulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.13, 10, 8)),
    lanternBulbMat,
  );
  chandelierBulb.position.set(0, 2.9, 0);
  group.add(chandelierCord, chandelierRing, chandelierBulb);

  const interiorLight = new THREE.PointLight(0xffb968, 0.85, 11.0, 1.4);
  interiorLight.position.set(0, 2.75, 0);
  group.add(interiorLight);

  // --- 4. Porch Columns & Sloped Porch Canopy ---
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.11, 2.85, 8));
  for (const px of [-3.52, -1.25, 1.25, 3.52]) {
    const post = new THREE.Mesh(postGeo, timberMat);
    post.position.set(px, 1.68, 4.55);
    post.castShadow = true;
    group.add(post);
  }
  const porchRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.0, 0.16, 2.25)),
    roofMat,
  );
  porchRoof.position.set(0, 3.12, 3.84);
  porchRoof.rotation.x = 0.2;
  porchRoof.castShadow = true;
  porchRoof.receiveShadow = true;
  group.add(porchRoof);

  // --- 5. Pitched Grand Gable Roof ---
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.25, 0);
  roofShape.lineTo(4.25, 0);
  roofShape.lineTo(0, 2.35);
  roofShape.closePath();
  const roofGeo = trackGeo(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 6.65,
      bevelEnabled: true,
      bevelSize: 0.07,
      bevelThickness: 0.07,
      bevelSegments: 2,
    }),
  );
  roofGeo.translate(0, 0, -3.325);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.set(0, floorTopY + wallH, 0);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // --- 6. Tall Stone Chimney (aligned over left hearth fireplace) ---
  const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 3.05, 0.92)), stoneMat);
  chimney.position.set(-3.28, 4.9, -0.25);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.16, 1.12)), stoneMat);
  chimneyCap.position.set(-3.28, 6.45, -0.25);
  group.add(chimneyCap);

  // --- 7. Hanging Porch Lantern + Warm Night PointLight ---
  const lanternBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.13, 0.09, 0.25, 8)),
    brassMat,
  );
  lanternBody.position.set(1.02, 2.75, 4.58);
  group.add(lanternBody);

  const porchLight = new THREE.PointLight(0xffb563, 0.3, 9.5, 1.5);
  porchLight.position.set(1.02, 2.65, 4.72);
  group.add(porchLight);

  return {
    group,
    updateNightGlow: (nightFactor: number) => {
      windowGlowMat.emissiveIntensity = 0.15 + nightFactor * 1.95;
      lanternBulbMat.emissiveIntensity = 0.55 + nightFactor * 2.2;
      interiorLight.intensity = 0.85 + nightFactor * 2.2;
      porchLight.intensity = 0.25 + nightFactor * 2.4;
      hearthLight.intensity = 0.5 + nightFactor * 1.1;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

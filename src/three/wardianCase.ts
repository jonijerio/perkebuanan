import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export const GLASSHOUSE_BOUNDS = {
  centerX: 5.4,
  centerZ: -3.8,
  caseWidth: 6.4,
  caseDepth: 4.6,
  innerHalfX: 3.04,
  innerHalfZ: 2.14,
  doorHalfWidth: 0.95,
  doorHeight: 2.35,
  floorY: 0.02,
  eaveY: 2.65,
  ridgeY: 3.85,
};

export interface WardianCaseHandle {
  group: THREE.Group;
  updateCondensation: (level: number) => void;
  updateLanternGlow: (nightFactor: number) => void;
  dispose: () => void;
}

export function buildWardianCase(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): WardianCaseHandle {
  const group = new THREE.Group();
  group.name = 'WardianGlasshouse';
  group.position.set(GLASSHOUSE_BOUNDS.centerX, 0, GLASSHOUSE_BOUNDS.centerZ);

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

  // --- Calibrated PBR Materials ---
  const brassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcda964,
      map: textures.brassMap,
      normalMap: textures.brassNormalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: textures.brassRoughnessMap,
      metalness: 0.9,
      roughness: 0.3,
      anisotropy: 0.72,
      clearcoat: 0.2,
      envMapIntensity: 1.25,
    }),
  );

  const darkBrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x82683a,
      map: textures.brassMap,
      normalMap: textures.brassNormalMap,
      roughnessMap: textures.brassRoughnessMap,
      metalness: 0.84,
      roughness: 0.44,
      envMapIntensity: 1.0,
    }),
  );

  const masonryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7e7d75,
      map: textures.stoneMap,
      normalMap: textures.stoneNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: textures.stoneRoughnessMap,
      metalness: 0.04,
      roughness: 0.88,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4faf7,
      metalness: 0.0,
      roughness: isSoftwareGl ? 0.08 : 0.04,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.2 : 1.0,
      ior: 1.52,
      thickness: 0.08,
      attenuationColor: new THREE.Color(0xdcece2),
      attenuationDistance: 6.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.9,
      envMapIntensity: 1.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const condensationMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaf4f0,
      alphaMap: textures.condensationMap,
      roughnessMap: textures.condensationMap,
      transparent: true,
      opacity: 0.14,
      roughness: 0.55,
      metalness: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const lanternBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.1,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );

  const hw = GLASSHOUSE_BOUNDS.caseWidth / 2; // 3.2
  const hd = GLASSHOUSE_BOUNDS.caseDepth / 2; // 2.3
  const doorHw = GLASSHOUSE_BOUNDS.doorHalfWidth; // 0.95
  const doorH = GLASSHOUSE_BOUNDS.doorHeight; // 2.35
  const eaveY = GLASSHOUSE_BOUNDS.eaveY; // 2.65
  const ridgeY = GLASSHOUSE_BOUNDS.ridgeY; // 3.85
  const plinthH = 0.28;
  const wallBaseY = plinthH;
  const wallHeight = eaveY - wallBaseY;
  const wallMidY = wallBaseY + wallHeight / 2;

  // --- 1. Low Victorian Stone Dwarf Wall Perimeter (Leaves front doorway open!) ---
  const backPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(GLASSHOUSE_BOUNDS.caseWidth + 0.16, plinthH, 0.22)),
    masonryMat,
  );
  backPlinth.position.set(0, plinthH / 2, -hd);
  backPlinth.castShadow = true;
  backPlinth.receiveShadow = true;
  group.add(backPlinth);

  const sidePlinthGeo = trackGeo(new THREE.BoxGeometry(0.22, plinthH, GLASSHOUSE_BOUNDS.caseDepth + 0.12));
  for (const sx of [-hw, hw]) {
    const sp = new THREE.Mesh(sidePlinthGeo, masonryMat);
    sp.position.set(sx, plinthH / 2, 0);
    sp.castShadow = true;
    sp.receiveShadow = true;
    group.add(sp);
  }

  // Front dwarf walls flanking open entryway
  const frontSideLen = hw - doorHw;
  const frontPlinthGeo = trackGeo(new THREE.BoxGeometry(frontSideLen, plinthH, 0.22));
  for (const sgn of [-1, 1]) {
    const fp = new THREE.Mesh(frontPlinthGeo, masonryMat);
    fp.position.set(sgn * (doorHw + frontSideLen / 2), plinthH / 2, hd);
    fp.castShadow = true;
    fp.receiveShadow = true;
    group.add(fp);
  }

  // Flush Brass Entry Threshold Sill
  const entryThreshold = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(doorHw * 2 + 0.18, 0.05, 0.42)),
    darkBrassMat,
  );
  entryThreshold.position.set(0, 0.025, hd);
  entryThreshold.receiveShadow = true;
  group.add(entryThreshold);

  // --- 2. Corner & Doorway Brass Posts, Glazing Mullions ---
  const cornerPostGeo = trackGeo(new THREE.BoxGeometry(0.11, eaveY + 0.05, 0.11));
  for (const [cx, cz] of [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ] as [number, number][]) {
    const post = new THREE.Mesh(cornerPostGeo, brassMat);
    post.position.set(cx, (eaveY + 0.05) / 2, cz);
    post.castShadow = true;
    group.add(post);
  }

  // Front doorway full-height brass pillars
  const doorPostGeo = trackGeo(new THREE.BoxGeometry(0.095, eaveY, 0.12));
  for (const dx of [-doorHw, doorHw]) {
    const dp = new THREE.Mesh(doorPostGeo, brassMat);
    dp.position.set(dx, eaveY / 2, hd);
    dp.castShadow = true;
    group.add(dp);
  }

  // Doorway header transom beam
  const doorHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(doorHw * 2 + 0.12, 0.09, 0.12)),
    brassMat,
  );
  doorHeader.position.set(0, doorH, hd);
  doorHeader.castShadow = true;
  group.add(doorHeader);

  // Vertical glazing mullions
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.055, wallHeight, 0.065));
  for (const mx of [-2.08, -0.95, 0, 0.95, 2.08]) {
    const backMullion = new THREE.Mesh(mullionGeo, brassMat);
    backMullion.position.set(mx, wallMidY, -hd);
    backMullion.castShadow = true;
    group.add(backMullion);
  }
  for (const mx of [-2.08, 2.08]) {
    const frontMullion = new THREE.Mesh(mullionGeo, brassMat);
    frontMullion.position.set(mx, wallMidY, hd);
    frontMullion.castShadow = true;
    group.add(frontMullion);
  }

  const sideMullionGeo = trackGeo(new THREE.BoxGeometry(0.065, wallHeight, 0.055));
  for (const sx of [-hw, hw]) {
    for (const mz of [-1.15, 0, 1.15]) {
      const sm = new THREE.Mesh(sideMullionGeo, brassMat);
      sm.position.set(sx, wallMidY, mz);
      sm.castShadow = true;
      group.add(sm);
    }
  }

  // Horizontal eave cornice beams & dwarf-wall sill caps
  const longBeamGeo = trackGeo(new THREE.BoxGeometry(GLASSHOUSE_BOUNDS.caseWidth + 0.16, 0.09, 0.12));
  const shortBeamGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.09, GLASSHOUSE_BOUNDS.caseDepth + 0.16));
  for (const mz of [-hd, hd]) {
    const eaveBeam = new THREE.Mesh(longBeamGeo, brassMat);
    eaveBeam.position.set(0, eaveY, mz);
    eaveBeam.castShadow = true;
    group.add(eaveBeam);
  }
  for (const mx of [-hw, hw]) {
    const eaveBeam = new THREE.Mesh(shortBeamGeo, brassMat);
    eaveBeam.position.set(mx, eaveY, 0);
    eaveBeam.castShadow = true;
    group.add(eaveBeam);

    const sillBeam = new THREE.Mesh(shortBeamGeo, darkBrassMat);
    sillBeam.position.set(mx, wallBaseY + 0.02, 0);
    group.add(sillBeam);
  }

  // Back & front flanking sill caps
  const backSill = new THREE.Mesh(longBeamGeo, darkBrassMat);
  backSill.position.set(0, wallBaseY + 0.02, -hd);
  group.add(backSill);

  const frontSillGeo = trackGeo(new THREE.BoxGeometry(frontSideLen + 0.04, 0.08, 0.12));
  for (const sgn of [-1, 1]) {
    const fs = new THREE.Mesh(frontSillGeo, darkBrassMat);
    fs.position.set(sgn * (doorHw + frontSideLen / 2), wallBaseY + 0.02, hd);
    group.add(fs);
  }

  // --- 3. Pitched Victorian Roof, Ridge Cresting & Turned Finials ---
  const roofRise = ridgeY - eaveY; // 1.20
  const slopeLen = Math.hypot(hd, roofRise); // ~2.59
  const slopeAngle = Math.atan2(roofRise, hd); // ~27.55 deg

  const ridgeBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(GLASSHOUSE_BOUNDS.caseWidth + 0.2, 0.1, 0.1)),
    brassMat,
  );
  ridgeBeam.position.set(0, ridgeY, 0);
  ridgeBeam.castShadow = true;
  group.add(ridgeBeam);

  // Cresting rail & vertical spires along roof ridge
  const crestRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(GLASSHOUSE_BOUNDS.caseWidth - 0.3, 0.03, 0.025)),
    darkBrassMat,
  );
  crestRail.position.set(0, ridgeY + 0.16, 0);
  group.add(crestRail);

  const spireGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.16, 6));
  const spireCount = 21;
  const spireInst = new THREE.InstancedMesh(spireGeo, brassMat, spireCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spireCount; i++) {
    const sx = -2.85 + (i / (spireCount - 1)) * 5.7;
    dummy.position.set(sx, ridgeY + 0.13, 0);
    dummy.updateMatrix();
    spireInst.setMatrixAt(i, dummy.matrix);
  }
  spireInst.instanceMatrix.needsUpdate = true;
  spireInst.computeBoundingSphere();
  group.add(spireInst);

  // Turned finials at gable peaks
  const finialProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.075, 0.0),
    new THREE.Vector2(0.055, 0.06),
    new THREE.Vector2(0.09, 0.14),
    new THREE.Vector2(0.04, 0.22),
    new THREE.Vector2(0.062, 0.28),
    new THREE.Vector2(0.02, 0.38),
    new THREE.Vector2(0.0, 0.45),
  ];
  const finialGeo = trackGeo(new THREE.LatheGeometry(finialProfile, 16));
  for (const fx of [-hw + 0.02, hw - 0.02]) {
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(fx, ridgeY + 0.03, 0);
    finial.castShadow = true;
    group.add(finial);
  }

  // Roof rafters
  const rafterGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.075, slopeLen + 0.12));
  for (const rx of [-hw, -2.08, -0.95, 0, 0.95, 2.08, hw]) {
    for (const side of [-1, 1]) {
      const rafter = new THREE.Mesh(rafterGeo, brassMat);
      rafter.position.set(rx, eaveY + roofRise / 2, (side * hd) / 2);
      rafter.rotation.x = side * slopeAngle;
      rafter.castShadow = true;
      group.add(rafter);
    }
  }

  // --- 4. Twin Hanging Brass Conservatory Lanterns + Warm Night PointLight ---
  const chainGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 8));
  const capGeo = trackGeo(new THREE.ConeGeometry(0.15, 0.12, 8));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.075, 12, 10));
  const baseGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.065, 0.05, 8));

  for (const lx of [-1.45, 1.45]) {
    const lg = new THREE.Group();
    lg.position.set(lx, ridgeY - 0.06, 0);
    const chain = new THREE.Mesh(chainGeo, darkBrassMat);
    chain.position.y = -0.28;
    const cap = new THREE.Mesh(capGeo, brassMat);
    cap.position.y = -0.58;
    const bulb = new THREE.Mesh(bulbGeo, lanternBulbMat);
    bulb.position.y = -0.68;
    const lBase = new THREE.Mesh(baseGeo, brassMat);
    lBase.position.y = -0.77;
    lg.add(chain, cap, bulb, lBase);
    group.add(lg);
  }

  const interiorLight = new THREE.PointLight(0xffb45c, 0.25, 11.5, 1.6);
  interiorLight.position.set(0, ridgeY - 0.85, 0);
  group.add(interiorLight);

  // --- 5. Optical Glass Panes + Condensation Overlay (Front Doorway Open) ---
  const glassPanels: Array<{
    geo: THREE.BufferGeometry;
    pos: [number, number, number];
    rot: [number, number, number];
  }> = [];

  // Rear full glass wall
  const backGlassGeo = trackGeo(
    new THREE.PlaneGeometry(GLASSHOUSE_BOUNDS.caseWidth - 0.08, wallHeight - 0.04),
  );
  glassPanels.push({ geo: backGlassGeo, pos: [0, wallMidY, -hd + 0.006], rot: [0, Math.PI, 0] });

  // Front left & right glass wings (leaving central doorway completely open to walk through!)
  const frontWingGlassGeo = trackGeo(new THREE.PlaneGeometry(frontSideLen - 0.06, wallHeight - 0.04));
  glassPanels.push({
    geo: frontWingGlassGeo,
    pos: [-(doorHw + frontSideLen / 2), wallMidY, hd - 0.006],
    rot: [0, 0, 0],
  });
  glassPanels.push({
    geo: frontWingGlassGeo,
    pos: [doorHw + frontSideLen / 2, wallMidY, hd - 0.006],
    rot: [0, 0, 0],
  });

  // Transom glass above doorway
  const transomH = eaveY - doorH;
  if (transomH > 0.08) {
    const transomGeo = trackGeo(new THREE.PlaneGeometry(doorHw * 2 - 0.06, transomH - 0.04));
    glassPanels.push({
      geo: transomGeo,
      pos: [0, doorH + transomH / 2, hd - 0.006],
      rot: [0, 0, 0],
    });
  }

  // Left & right full glass walls
  const sideGlassGeo = trackGeo(
    new THREE.PlaneGeometry(GLASSHOUSE_BOUNDS.caseDepth - 0.08, wallHeight - 0.04),
  );
  glassPanels.push({ geo: sideGlassGeo, pos: [-hw + 0.006, wallMidY, 0], rot: [0, -Math.PI / 2, 0] });
  glassPanels.push({ geo: sideGlassGeo, pos: [hw - 0.006, wallMidY, 0], rot: [0, Math.PI / 2, 0] });

  // Sloped roof glass panes
  const roofGlassGeo = trackGeo(
    new THREE.PlaneGeometry(GLASSHOUSE_BOUNDS.caseWidth - 0.08, slopeLen - 0.06),
  );
  glassPanels.push({
    geo: roofGlassGeo,
    pos: [0, eaveY + roofRise / 2, hd / 2],
    rot: [-Math.PI / 2 + slopeAngle, 0, 0],
  });
  glassPanels.push({
    geo: roofGlassGeo,
    pos: [0, eaveY + roofRise / 2, -hd / 2],
    rot: [Math.PI / 2 - slopeAngle, Math.PI, 0],
  });

  // Left & right triangular gable panes
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-hd + 0.06, 0);
  gableShape.lineTo(hd - 0.06, 0);
  gableShape.lineTo(0, roofRise - 0.04);
  gableShape.closePath();
  const gableGeo = trackGeo(new THREE.ShapeGeometry(gableShape));
  glassPanels.push({ geo: gableGeo, pos: [-hw + 0.01, eaveY, 0], rot: [0, -Math.PI / 2, 0] });
  glassPanels.push({ geo: gableGeo, pos: [hw - 0.01, eaveY, 0], rot: [0, Math.PI / 2, 0] });

  for (const panel of glassPanels) {
    const glassMesh = new THREE.Mesh(panel.geo, glassMat);
    glassMesh.position.set(...panel.pos);
    glassMesh.rotation.set(...panel.rot);
    glassMesh.renderOrder = 5;
    group.add(glassMesh);

    const condMesh = new THREE.Mesh(panel.geo, condensationMat);
    condMesh.position.set(...panel.pos);
    condMesh.rotation.set(...panel.rot);
    condMesh.scale.setScalar(0.997);
    condMesh.renderOrder = 6;
    group.add(condMesh);
  }

  return {
    group,
    updateCondensation: (level: number) => {
      condensationMat.opacity = THREE.MathUtils.clamp(level * 0.52, 0.02, 0.54);
    },
    updateLanternGlow: (nightFactor: number) => {
      lanternBulbMat.emissiveIntensity = 0.1 + nightFactor * 2.5;
      interiorLight.intensity = 0.25 + nightFactor * 2.8;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

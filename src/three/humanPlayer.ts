import * as THREE from 'three';
import type { AvatarCustomization } from '../types/terrarium';
import type { ProceduralTextureSet } from './textures';

export type HumanActionKind =
  | 'none'
  | 'plant'
  | 'water'
  | 'bucket'
  | 'milk'
  | 'hoe'
  | 'fertilize'
  | 'prune'
  | 'fetch';
export type EquippedToolVisual =
  | 'none'
  | 'plant'
  | 'water'
  | 'bucket'
  | 'hoe'
  | 'fertilize'
  | 'prune';

export type BucketContentsKind = 'empty' | 'water' | 'milk';

export interface HumanPlayerHandle {
  group: THREE.Group;
  setFirstPersonHidden: (hidden: boolean) => void;
  setBucketHasWater: (filled: boolean) => void;
  setBucketContents: (contents: BucketContentsKind) => void;
  applyCustomization: (custom: AvatarCustomization) => void;
  updateAnimation: (
    dt: number,
    speed: number,
    equippedTool: EquippedToolVisual,
    isAirborne?: boolean,
  ) => void;
  triggerAction: (kind: Exclude<HumanActionKind, 'none'>, targetPos: THREE.Vector3) => void;
  dispose: () => void;
}

export const DEFAULT_AVATAR_CUSTOMIZATION: AvatarCustomization = {
  skinColor: '#d9a882',
  hairStyle: 'short',
  hairColor: '#2c2019',
  hatStyle: 'sunhat',
  shirtColor: '#e6dfd1',
  apronColor: '#3b6345',
  trousersColor: '#453b31',
  hasGlasses: false,
  hasBackpack: true,
  showApron: true,
};

export function buildHumanPlayer(
  initialCustom: AvatarCustomization = DEFAULT_AVATAR_CUSTOMIZATION,
  textures?: ProceduralTextureSet,
): HumanPlayerHandle {
  const group = new THREE.Group();
  group.name = 'HumanGardener';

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

  // --- Customizable Lifelike PBR Materials ---
  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.skinColor),
      normalMap: textures?.skinNormalMap ?? null,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.62,
      metalness: 0.0,
      sheen: 0.28,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(0xffd2be),
    }),
  );
  const blushMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe28a7a,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.36,
    }),
  );
  const shirtMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.shirtColor),
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.35,
      sheenRoughness: 0.8,
    }),
  );
  const collarMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.shirtColor).multiplyScalar(0.92),
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.35,
    }),
  );
  const apronMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.apronColor),
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.84,
      metalness: 0.02,
      sheen: 0.3,
      side: THREE.DoubleSide,
    }),
  );
  const trousersMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.trousersColor),
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.25,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initialCustom.hairColor),
      normalMap: textures?.barkNormalMap ?? null,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.56,
      metalness: 0.06,
      sheen: 0.4,
      sheenRoughness: 0.5,
    }),
  );

  // --- Accent & Prop Materials ---
  const bootMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2b1e15,
      roughness: 0.44,
      metalness: 0.06,
      clearcoat: 0.25,
      clearcoatRoughness: 0.45,
    }),
  );
  const bootSoleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x191411, roughness: 0.92, metalness: 0.02 }),
  );
  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2618,
      roughness: 0.48,
      metalness: 0.08,
    }),
  );
  const hatStrawMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcab07b,
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const capMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x426146,
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      roughness: 0.84,
      metalness: 0.03,
    }),
  );
  const beretMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7a342a,
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      roughness: 0.88,
      sheen: 0.45,
    }),
  );
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b3a2c, roughness: 0.7, metalness: 0.05 }),
  );
  const packMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6d573e,
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const bedrollMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4e6e58,
      map: textures?.fabricMap ?? null,
      normalMap: textures?.fabricNormalMap ?? null,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a461,
      map: textures?.brassMap ?? null,
      normalMap: textures?.brassNormalMap ?? null,
      roughnessMap: textures?.brassRoughnessMap ?? null,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4aa,
      normalMap: textures?.brassNormalMap ?? null,
      roughnessMap: textures?.brassRoughnessMap ?? null,
      roughness: 0.3,
      metalness: 0.86,
    }),
  );
  const woodHandleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b4528,
      map: textures?.walnutMap ?? null,
      normalMap: textures?.walnutNormalMap ?? null,
      roughness: 0.72,
      metalness: 0.03,
    }),
  );
  const waterFillMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x399ec4,
      roughness: 0.08,
      metalness: 0.14,
      clearcoat: 1.0,
    }),
  );
  const scleraMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7f6f2,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 1.0,
    }),
  );
  const irisMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x32261e,
      roughness: 0.12,
      metalness: 0.04,
      clearcoat: 1.0,
    }),
  );
  const eyeSpecMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  const paperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.88, metalness: 0.0 }),
  );
  const leafAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4a8f49,
      normalMap: textures?.leafNormalMap ?? null,
      roughness: 0.5,
      metalness: 0.02,
    }),
  );

  // Soft Ground Contact Shadow directly beneath boots
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap: textures?.contactShadowMap ?? null,
      transparent: true,
      opacity: textures?.contactShadowMap ? 0.42 : 0.0,
      depthWrite: false,
    }),
  );
  const contactShadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.72, 0.72)),
    contactShadowMat,
  );
  contactShadowMesh.rotation.x = -Math.PI / 2;
  contactShadowMesh.position.y = 0.015;
  group.add(contactShadowMesh);

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // --- 1. Detailed Articulated Legs & Laced Explorer Boots ---
  const createLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.115, 0.78, 0);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.074, 0.44, 6, 12)),
      trousersMat,
    );
    thigh.position.y = -0.28;
    thigh.castShadow = true;
    legPivot.add(thigh);

    // Rolled trouser hem cuff above boot
    const hemCuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.078, 0.076, 0.055, 12)),
      trousersMat,
    );
    hemCuff.position.y = -0.52;
    legPivot.add(hemCuff);

    // Boot shaft + cuff + toe box + textured rubber sole
    const bootShaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.16, 12)),
      bootMat,
    );
    bootShaft.position.y = -0.61;
    bootShaft.castShadow = true;
    legPivot.add(bootShaft);

    const bootToe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.132, 0.105, 0.225)),
      bootMat,
    );
    bootToe.position.set(0, -0.71, 0.036);
    bootToe.castShadow = true;
    legPivot.add(bootToe);

    const bootSole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.142, 0.032, 0.24)),
      bootSoleMat,
    );
    bootSole.position.set(0, -0.765, 0.036);
    legPivot.add(bootSole);

    // Brass boot lace eyelets
    const laceDotGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.015, 0.012));
    for (const ly of [-0.61, -0.65]) {
      const lace = new THREE.Mesh(laceDotGeo, brassMat);
      lace.position.set(0, ly, 0.072);
      legPivot.add(lace);
    }

    return legPivot;
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  bodyRoot.add(leftLeg, rightLeg);

  // --- 2. Detailed Layered Torso, Collar, Buttons, Belt & Pocketed Apron ---
  const torsoGroup = new THREE.Group();
  bodyRoot.add(torsoGroup);

  const torso = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.185, 0.41, 8, 14)),
    shirtMat,
  );
  torso.position.set(0, 1.08, 0);
  torso.scale.set(1.06, 1.0, 0.74);
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Shirt Collar V-flaps & Neck
  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.066, 0.074, 0.14, 12)),
    skinMat,
  );
  neck.position.set(0, 1.4, 0);
  torsoGroup.add(neck);

  const collarRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.088, 0.022, 6, 16)),
    collarMat,
  );
  collarRing.rotation.x = Math.PI * 0.48;
  collarRing.position.set(0, 1.36, 0.015);
  torsoGroup.add(collarRing);

  // Shirt front placket buttons
  const buttonGeo = trackGeo(new THREE.SphereGeometry(0.014, 6, 6));
  for (const by of [1.26, 1.15, 1.04]) {
    const btn = new THREE.Mesh(buttonGeo, brassMat);
    btn.position.set(0, by, 0.142);
    torsoGroup.add(btn);
  }

  // Leather Waist Belt & Brass Buckle
  const belt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.192, 0.196, 0.062, 16)),
    beltMat,
  );
  belt.position.set(0, 0.85, 0);
  belt.scale.set(1.04, 1.0, 0.76);
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.075, 0.072, 0.025)),
    brassMat,
  );
  buckle.position.set(0, 0.85, 0.152);
  torsoGroup.add(buckle);

  // Toggleable Botanical Apron Group (Bib, Straps, Waist Skirt, Pocket + Seed Scroll)
  const apronGroup = new THREE.Group();
  const apronBib = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.03)),
    apronMat,
  );
  apronBib.position.set(0, 1.15, 0.14);
  apronBib.castShadow = true;

  const apronSkirt = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(0.195, 0.23, 0.44, 14, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
    ),
    apronMat,
  );
  apronSkirt.position.set(0, 0.83, 0.018);
  apronSkirt.scale.set(1.04, 1.0, 0.8);
  apronSkirt.castShadow = true;

  // Shoulder straps
  const strapGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.22, 0.24));
  for (const sx of [-0.1, 0.1]) {
    const strap = new THREE.Mesh(strapGeo, apronMat);
    strap.position.set(sx, 1.32, 0.02);
    apronGroup.add(strap);
  }

  // Front Apron Pocket + Rolled Botanical Seed Scroll + Brass Pin
  const pocket = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.16, 0.13, 0.025)),
    apronMat,
  );
  pocket.position.set(0, 0.98, 0.162);
  const seedPacket = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8)),
    paperMat,
  );
  seedPacket.position.set(-0.04, 1.04, 0.166);
  seedPacket.rotation.z = 0.22;
  const pocketClip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.025, 0.045, 0.015)),
    brassMat,
  );
  pocketClip.position.set(0.04, 1.04, 0.175);

  apronGroup.add(apronBib, apronSkirt, pocket, seedPacket, pocketClip);
  torsoGroup.add(apronGroup);

  // Toggleable Explorer Backpack Group
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 1.09, -0.19);
  const packBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.34, 0.16)),
    packMat,
  );
  packBody.castShadow = true;
  const packFlap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.29, 0.11, 0.17)),
    beltMat,
  );
  packFlap.position.set(0, 0.13, 0);
  const packBedroll = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.31, 10)),
    bedrollMat,
  );
  packBedroll.rotation.z = Math.PI / 2;
  packBedroll.position.set(0, 0.22, -0.01);
  const clasp1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.045, 0.02)), brassMat);
  clasp1.position.set(-0.08, 0.08, -0.09);
  const clasp2 = clasp1.clone();
  clasp2.position.x = 0.08;
  backpackGroup.add(packBody, packFlap, packBedroll, clasp1, clasp2);
  torsoGroup.add(backpackGroup);

  // --- 3. Detailed Arms, Rolled Cuffs, Wristband, Hands & Thumbs ---
  const createArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.245, 1.28, 0);

    const upperSleeve = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.058, 0.18, 6, 10)),
      shirtMat,
    );
    upperSleeve.position.y = -0.12;
    upperSleeve.castShadow = true;
    armPivot.add(upperSleeve);

    const rolledCuff = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.062, 0.06, 0.045, 10)),
      collarMat,
    );
    rolledCuff.position.y = -0.22;
    armPivot.add(rolledCuff);

    const forearm = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.046, 0.18, 6, 10)),
      skinMat,
    );
    forearm.position.y = -0.32;
    forearm.castShadow = true;
    armPivot.add(forearm);

    if (side === -1) {
      // Botanical brass watch/band on left wrist
      const wristBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.028, 10)),
        beltMat,
      );
      wristBand.position.y = -0.4;
      const watchFace = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10)),
        brassMat,
      );
      watchFace.rotation.z = Math.PI / 2;
      watchFace.position.set(-0.048, -0.4, 0);
      armPivot.add(wristBand, watchFace);
    }

    const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 10, 8)), skinMat);
    hand.position.y = -0.45;
    hand.scale.set(0.95, 1.15, 0.85);
    hand.castShadow = true;
    armPivot.add(hand);

    const thumb = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.016, 0.032, 4, 6)), skinMat);
    thumb.position.set(-side * 0.036, -0.44, 0.025);
    thumb.rotation.z = side * 0.45;
    armPivot.add(thumb);

    return armPivot;
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  bodyRoot.add(leftArm, rightArm);

  // --- Held Tools on Right Arm ---
  const wateringCan = new THREE.Group();
  wateringCan.position.set(0, -0.46, 0.08);
  const canBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 0.17, 10)),
    brassMat,
  );
  const canSpout = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.022, 0.2, 8)),
    brassMat,
  );
  canSpout.position.set(0, 0.04, 0.13);
  canSpout.rotation.x = Math.PI * 0.34;
  wateringCan.add(canBody, canSpout);
  wateringCan.visible = false;
  rightArm.add(wateringCan);

  const bucketGroup = new THREE.Group();
  bucketGroup.position.set(0, -0.58, 0.05);
  const bucketShell = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 12, 1, true)),
    steelMat,
  );
  const bucketBottom = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.1, 12)), steelMat);
  bucketBottom.rotation.x = -Math.PI / 2;
  bucketBottom.position.y = -0.12;
  const bucketRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.13, 0.013, 6, 14)),
    brassMat,
  );
  bucketRim.rotation.x = Math.PI / 2;
  bucketRim.position.y = 0.12;
  const bucketBail = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.125, 0.009, 6, 12, Math.PI)),
    brassMat,
  );
  bucketBail.position.y = 0.12;
  const bucketWaterDisk = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.118, 12)),
    waterFillMat,
  );
  bucketWaterDisk.rotation.x = -Math.PI / 2;
  bucketWaterDisk.position.y = 0.08;
  bucketGroup.add(bucketShell, bucketBottom, bucketRim, bucketBail, bucketWaterDisk);
  bucketGroup.visible = false;
  rightArm.add(bucketGroup);

  const hoeGroup = new THREE.Group();
  hoeGroup.position.set(0, -0.44, 0.06);
  hoeGroup.rotation.x = Math.PI * 0.42;
  const hoeShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.024, 1.05, 8)),
    woodHandleMat,
  );
  hoeShaft.position.y = 0.34;
  const hoeBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.13, 0.02)), steelMat);
  hoeBlade.position.set(0, 0.84, 0.075);
  hoeBlade.rotation.x = 0.55;
  hoeGroup.add(hoeShaft, hoeBlade);
  hoeGroup.visible = false;
  rightArm.add(hoeGroup);

  const fertScoopGroup = new THREE.Group();
  fertScoopGroup.position.set(0, -0.45, 0.08);
  const scoopBowl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 8)),
    woodHandleMat,
  );
  scoopBowl.rotation.x = Math.PI * 0.45;
  const scoopCompostMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b2a19, roughness: 0.95 }),
  );
  const scoopCompost = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.052, 8, 6)),
    scoopCompostMat,
  );
  scoopCompost.position.set(0, 0.02, 0.05);
  fertScoopGroup.add(scoopBowl, scoopCompost);
  fertScoopGroup.visible = false;
  rightArm.add(fertScoopGroup);

  const shearsGroup = new THREE.Group();
  shearsGroup.position.set(0, -0.44, 0.1);
  const shearBlade1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.03, 0.18)), steelMat);
  shearBlade1.rotation.y = 0.15;
  const shearBlade2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.03, 0.18)), steelMat);
  shearBlade2.rotation.y = -0.15;
  shearsGroup.add(shearBlade1, shearBlade2);
  shearsGroup.visible = false;
  rightArm.add(shearsGroup);

  // --- 4. Detailed Head, Expressive Face, Eyes, Ears, Glasses, 5 Hairstyles & 5 Hats ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.47, 0);
  bodyRoot.add(headGroup);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 18, 16)), skinMat);
  head.position.y = 0.1;
  head.scale.set(0.96, 1.04, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.032, 8, 8));
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(sx * 0.14, 0.095, -0.005);
    ear.scale.set(0.55, 1.0, 0.72);
    headGroup.add(ear);
  }

  // Sculpted Nose
  const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.021, 8, 8)), skinMat);
  nose.position.set(0, 0.085, 0.146);
  nose.scale.set(0.85, 1.0, 1.1);
  headGroup.add(nose);

  // Cheek Blush
  const cheekGeo = trackGeo(new THREE.CircleGeometry(0.025, 10));
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, blushMat);
    cheek.position.set(sx * 0.072, 0.068, 0.128);
    cheek.rotation.y = sx * 0.42;
    headGroup.add(cheek);
  }

  // Expressive Eyes (blinkable groups + sclera + iris + catchlight) & Eyebrows
  const eyeGroups: THREE.Group[] = [];
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.022, 10, 8));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.014, 10, 8));
  const specGeo = trackGeo(new THREE.SphereGeometry(0.005, 6, 6));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.011, 0.014));

  for (const sx of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(sx * 0.052, 0.112, 0.125);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.0, 1.1, 0.55);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.009);
    iris.scale.set(1.0, 1.05, 0.55);
    const spec = new THREE.Mesh(specGeo, eyeSpecMat);
    spec.position.set(0.005, 0.005, 0.015);
    eyePivot.add(sclera, iris, spec);
    headGroup.add(eyePivot);
    eyeGroups.push(eyePivot);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(sx * 0.052, 0.145, 0.128);
    brow.rotation.z = sx * -0.08;
    brow.rotation.y = sx * 0.22;
    headGroup.add(brow);
  }

  // Friendly Smile Arc
  const smileGeo = trackGeo(new THREE.TorusGeometry(0.024, 0.0045, 6, 12, Math.PI * 0.72));
  const smile = new THREE.Mesh(smileGeo, ribbonMat);
  smile.position.set(0, 0.048, 0.132);
  smile.rotation.z = Math.PI * 1.14;
  headGroup.add(smile);

  // Toggleable Round Brass Botanist Glasses
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.112, 0.148);
  const lensRimGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.0045, 6, 16));
  for (const sx of [-1, 1]) {
    const rim = new THREE.Mesh(lensRimGeo, brassMat);
    rim.position.set(sx * 0.052, 0, 0);
    glassesGroup.add(rim);
  }
  const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.005, 0.005)), brassMat);
  glassesGroup.add(bridge);
  headGroup.add(glassesGroup);

  // --- 5 Hairstyles ---
  const hairBaseCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    hairMat,
  );
  hairBaseCap.position.set(0, 0.11, -0.015);
  hairBaseCap.rotation.x = -0.25;
  headGroup.add(hairBaseCap);

  const hairGroups: Record<AvatarCustomization['hairStyle'], THREE.Group> = {
    short: new THREE.Group(),
    bun: new THREE.Group(),
    ponytail: new THREE.Group(),
    bob: new THREE.Group(),
    curly: new THREE.Group(),
  };

  // 1) Short neat fringe
  for (let i = -2; i <= 2; i++) {
    const tuft = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 8, 6)), hairMat);
    tuft.position.set(i * 0.035, 0.205, 0.095 - Math.abs(i) * 0.015);
    tuft.scale.set(1.0, 0.65, 0.85);
    hairGroups.short.add(tuft);
  }

  // 2) Botanical Top Bun
  const bunSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 10)), hairMat);
  bunSphere.position.set(0, 0.265, -0.07);
  const bunBand = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.052, 0.011, 6, 14)),
    ribbonMat,
  );
  bunBand.rotation.x = Math.PI * 0.42;
  bunBand.position.set(0, 0.235, -0.06);
  hairGroups.bun.add(bunSphere, bunBand);

  // 3) Flowing Ponytail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.15, -0.14),
    new THREE.Vector3(0, 0.08, -0.22),
    new THREE.Vector3(0, -0.05, -0.25),
    new THREE.Vector3(0, -0.16, -0.22),
  ]);
  const tailGeo = trackGeo(new THREE.TubeGeometry(tailCurve, 12, 0.044, 8, false));
  const tailMesh = new THREE.Mesh(tailGeo, hairMat);
  const tailTie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.042, 0.01, 6, 12)), ribbonMat);
  tailTie.position.set(0, 0.145, -0.145);
  hairGroups.ponytail.add(tailMesh, tailTie);

  // 4) Sleek Chin-Length Bob
  for (const sx of [-1, 1]) {
    const sideLock = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.048, 0.14, 6, 8)),
      hairMat,
    );
    sideLock.position.set(sx * 0.128, 0.075, -0.02);
    sideLock.rotation.z = sx * -0.12;
    hairGroups.bob.add(sideLock);
  }
  const backBob = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.142, 0.155, 0.18, 12, 1, false, Math.PI * 0.6, Math.PI * 0.8)),
    hairMat,
  );
  backBob.position.set(0, 0.06, -0.02);
  hairGroups.bob.add(backBob);

  // 5) Voluminous Curls
  const curlGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 6));
  const curlAngles = 10;
  for (let i = 0; i < curlAngles; i++) {
    const a = (i / curlAngles) * Math.PI * 2;
    const curl = new THREE.Mesh(curlGeo, hairMat);
    curl.position.set(Math.cos(a) * 0.12, 0.17 + (i % 2) * 0.04, Math.sin(a) * 0.12 - 0.01);
    hairGroups.curly.add(curl);
  }

  Object.values(hairGroups).forEach((hg) => headGroup.add(hg));

  // --- 5 Headwear / Hat Options ---
  const hatGroups: Record<Exclude<AvatarCustomization['hatStyle'], 'none'>, THREE.Group> = {
    sunhat: new THREE.Group(),
    cap: new THREE.Group(),
    beret: new THREE.Group(),
    headband: new THREE.Group(),
  };

  // 1) Wide-Brimmed Straw Sunhat
  const sunhatProfile = [
    new THREE.Vector2(0.0, 0.28),
    new THREE.Vector2(0.135, 0.27),
    new THREE.Vector2(0.155, 0.175),
    new THREE.Vector2(0.3, 0.145),
    new THREE.Vector2(0.32, 0.155),
  ];
  const sunhatMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(sunhatProfile, 24)), hatStrawMat);
  sunhatMesh.position.set(0, 0.05, 0);
  sunhatMesh.castShadow = true;
  const sunhatBand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.156, 0.16, 0.032, 18)),
    ribbonMat,
  );
  sunhatBand.position.set(0, 0.245, 0);
  hatGroups.sunhat.add(sunhatMesh, sunhatBand);

  // 2) Forester Peaked Field Cap
  const capDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.156, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    capMat,
  );
  capDome.position.set(0, 0.155, -0.01);
  capDome.castShadow = true;
  const capVisor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.15, 0.16, 0.018, 12, 1, false, -Math.PI * 0.38, Math.PI * 0.76)),
    capMat,
  );
  capVisor.position.set(0, 0.175, 0.09);
  capVisor.rotation.x = 0.18;
  const capBadge = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.024, 10)), brassMat);
  capBadge.position.set(0, 0.225, 0.142);
  hatGroups.cap.add(capDome, capVisor, capBadge);

  // 3) Classic Botanist Beret
  const beretBody = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.175, 16, 12)), beretMat);
  beretBody.position.set(0.02, 0.23, -0.02);
  beretBody.scale.set(1.12, 0.42, 1.12);
  beretBody.rotation.z = -0.18;
  beretBody.castShadow = true;
  const beretStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.04, 6)), beretMat);
  beretStem.position.set(0.035, 0.305, -0.02);
  hatGroups.beret.add(beretBody, beretStem);

  // 4) Explorer Cloth Headband + Small Leaf Sprig
  const headbandRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.15, 0.022, 8, 22)),
    apronMat,
  );
  headbandRing.rotation.x = Math.PI * 0.44;
  headbandRing.position.set(0, 0.18, -0.005);
  const sprigLeaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 8, 6)), leafAccentMat);
  sprigLeaf.scale.set(0.45, 1.35, 0.25);
  sprigLeaf.position.set(0.145, 0.215, 0.04);
  sprigLeaf.rotation.z = -0.55;
  hatGroups.headband.add(headbandRing, sprigLeaf);

  Object.values(hatGroups).forEach((hg) => headGroup.add(hg));

  // --- Multi-Purpose Burst Particles ---
  const splashCount = 26;
  const splashPositions = new Float32Array(splashCount * 3);
  const splashVel = new Float32Array(splashCount * 3);
  const splashGeo = trackGeo(new THREE.BufferGeometry());
  splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPositions, 3));
  const splashMat = trackMat(
    new THREE.PointsMaterial({
      color: 0x9be2ff,
      size: 0.075,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.visible = false;
  group.add(splashPoints);

  const applyCustomization = (custom: AvatarCustomization) => {
    skinMat.color.set(custom.skinColor);
    shirtMat.color.set(custom.shirtColor);
    collarMat.color.set(custom.shirtColor).multiplyScalar(0.9);
    apronMat.color.set(custom.apronColor);
    trousersMat.color.set(custom.trousersColor);
    hairMat.color.set(custom.hairColor);

    apronGroup.visible = custom.showApron;
    backpackGroup.visible = custom.hasBackpack;
    glassesGroup.visible = custom.hasGlasses;

    (Object.keys(hairGroups) as Array<keyof typeof hairGroups>).forEach((key) => {
      hairGroups[key].visible = key === custom.hairStyle;
    });
    (Object.keys(hatGroups) as Array<keyof typeof hatGroups>).forEach((key) => {
      hatGroups[key].visible = key === custom.hatStyle;
    });
  };

  applyCustomization(initialCustom);

  let walkPhase = 0;
  let actionTimer = 0;
  let activeAction: HumanActionKind = 'none';
  let blinkTimer = 2.8;

  const syncToolMeshes = (tool: EquippedToolVisual) => {
    wateringCan.visible = tool === 'water';
    bucketGroup.visible = tool === 'bucket';
    hoeGroup.visible = tool === 'hoe';
    fertScoopGroup.visible = tool === 'fertilize';
    shearsGroup.visible = tool === 'prune';
  };

  return {
    group,
    setFirstPersonHidden: (hidden) => {
      bodyRoot.visible = !hidden;
      contactShadowMesh.visible = !hidden;
    },
    setBucketHasWater: (filled) => {
      bucketWaterDisk.visible = filled;
      if (filled) waterFillMat.color.setHex(0x399ec4);
    },
    setBucketContents: (contents) => {
      if (contents === 'empty') {
        bucketWaterDisk.visible = false;
      } else if (contents === 'milk') {
        bucketWaterDisk.visible = true;
        waterFillMat.color.setHex(0xfbf6ea);
      } else {
        bucketWaterDisk.visible = true;
        waterFillMat.color.setHex(0x399ec4);
      }
    },
    applyCustomization,
    triggerAction: (kind, targetPos) => {
      activeAction = kind;
      actionTimer = 0.68;
      const dx = targetPos.x - group.position.x;
      const dz = targetPos.z - group.position.z;
      if (dx * dx + dz * dz > 0.001) {
        group.rotation.y = Math.atan2(dx, dz);
      }

      if (
        kind === 'water' ||
        kind === 'bucket' ||
        kind === 'milk' ||
        kind === 'hoe' ||
        kind === 'fertilize'
      ) {
        splashPoints.visible = true;
        splashMat.color.setHex(
          kind === 'hoe'
            ? 0x6b4b31
            : kind === 'fertilize'
              ? 0xc79647
              : kind === 'milk'
                ? 0xfbf6ea
                : 0x8be2ff,
        );
        for (let i = 0; i < splashCount; i++) {
          splashPositions[i * 3 + 0] = (Math.random() - 0.5) * 0.22;
          splashPositions[i * 3 + 1] =
            kind === 'hoe'
              ? 0.16 + Math.random() * 0.12
              : kind === 'milk'
                ? 0.52 + Math.random() * 0.16
                : 0.86 + Math.random() * 0.14;
          splashPositions[i * 3 + 2] = 0.45 + Math.random() * 0.22;
          splashVel[i * 3 + 0] = (Math.random() - 0.5) * 0.85;
          splashVel[i * 3 + 1] =
            (kind === 'hoe' ? 1.4 : kind === 'milk' ? 0.65 : 0.45) + Math.random() * 0.65;
          splashVel[i * 3 + 2] = (kind === 'hoe' ? 0.35 : 0.65) + Math.random() * 0.55;
        }
        splashGeo.attributes.position.needsUpdate = true;
      }
    },
    updateAnimation: (dt, speed, equippedTool, isAirborne = false) => {
      syncToolMeshes(equippedTool);

      // Subtle Natural Blink Cycle
      blinkTimer -= dt;
      let eyeScaleY = 1.0;
      if (blinkTimer <= 0) {
        const blinkProgress = -blinkTimer / 0.14;
        if (blinkProgress < 1.0) {
          eyeScaleY = Math.max(0.12, Math.abs(Math.cos(blinkProgress * Math.PI)));
        } else {
          blinkTimer = 2.6 + Math.random() * 2.4;
        }
      }
      eyeGroups.forEach((eg) => {
        eg.scale.y = eyeScaleY;
      });

      if (actionTimer > 0) {
        actionTimer = Math.max(0, actionTimer - dt);
        const p = 1 - actionTimer / 0.68;
        const swing = Math.sin(p * Math.PI);

        if (activeAction === 'water' || activeAction === 'bucket' || activeAction === 'fertilize') {
          rightArm.rotation.x = -1.15 * swing;
          bodyRoot.rotation.x = 0.16 * swing;
        } else if (activeAction === 'milk') {
          const pump = Math.sin(p * Math.PI * 3) * 0.18;
          bodyRoot.position.y = -0.22 * swing;
          bodyRoot.rotation.x = 0.28 * swing;
          rightArm.rotation.x = -0.82 * swing + pump;
          leftArm.rotation.x = -0.78 * swing - pump;
        } else if (activeAction === 'hoe') {
          const chop = Math.sin(p * Math.PI * 1.15);
          rightArm.rotation.x = -2.2 * Math.max(0, 1 - p * 1.4) + 0.9 * chop;
          leftArm.rotation.x = -1.2 * swing;
          bodyRoot.rotation.x = 0.32 * swing;
        } else {
          bodyRoot.position.y = -0.18 * swing;
          bodyRoot.rotation.x = 0.36 * swing;
          rightArm.rotation.x = -0.95 * swing;
          leftArm.rotation.x = -0.65 * swing;
        }

        if (splashPoints.visible) {
          const pos = splashGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < splashCount; i++) {
            splashVel[i * 3 + 1] -= 3.6 * dt;
            const nx = pos.getX(i) + splashVel[i * 3 + 0] * dt;
            const ny = Math.max(0.02, pos.getY(i) + splashVel[i * 3 + 1] * dt);
            const nz = pos.getZ(i) + splashVel[i * 3 + 2] * dt;
            pos.setXYZ(i, nx, ny, nz);
          }
          pos.needsUpdate = true;
          splashMat.opacity = Math.max(0, 0.92 * (1 - p));
        }

        if (actionTimer === 0) {
          activeAction = 'none';
          splashPoints.visible = false;
          bodyRoot.position.y = 0;
          bodyRoot.rotation.x = 0;
        }
        return;
      }

      splashPoints.visible = false;

      if (isAirborne) {
        leftLeg.rotation.x = 0.42;
        rightLeg.rotation.x = -0.32;
        leftArm.rotation.x = -1.1;
        rightArm.rotation.x = -0.95;
        bodyRoot.rotation.x = 0.04;
        return;
      }

      const armHoldAngle =
        equippedTool === 'water' || equippedTool === 'bucket'
          ? -0.35
          : equippedTool === 'hoe'
            ? -0.55
            : equippedTool === 'fertilize' || equippedTool === 'prune'
              ? -0.28
              : 0;

      if (speed > 0.12) {
        walkPhase += dt * (4.4 + speed * 1.45);
        const stride = Math.sin(walkPhase) * Math.min(0.6, speed * 0.14);
        leftLeg.rotation.x = stride;
        rightLeg.rotation.x = -stride;
        leftArm.rotation.x = -stride * 0.78;
        rightArm.rotation.x =
          equippedTool !== 'none' && equippedTool !== 'plant'
            ? armHoldAngle + stride * 0.22
            : stride * 0.78;
        bodyRoot.position.y = Math.abs(Math.cos(walkPhase)) * 0.032;
        bodyRoot.rotation.x = THREE.MathUtils.damp(bodyRoot.rotation.x, 0.06, 8, dt);
        headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.04;
      } else {
        const idle = Math.sin(performance.now() * 0.002) * 0.02;
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 10, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 10, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, idle, 10, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(
          rightArm.rotation.x,
          equippedTool !== 'none' && equippedTool !== 'plant' ? armHoldAngle : -idle,
          10,
          dt,
        );
        bodyRoot.position.y = THREE.MathUtils.damp(bodyRoot.position.y, 0, 10, dt);
        bodyRoot.rotation.x = THREE.MathUtils.damp(bodyRoot.rotation.x, 0, 10, dt);
        headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, 0, 8, dt);
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

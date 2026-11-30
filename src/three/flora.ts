import * as THREE from 'three';
import type { FloraSpecies } from '../types/terrarium';
import type { ProceduralTextureSet } from './textures';

export interface FloraWindUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
}

export interface FloraSpecimenInstance {
  id: string;
  species: FloraSpecies;
  group: THREE.Group;
  proxyMesh: THREE.Mesh;
  x: number;
  z: number;
  baseScale: number;
  currentScale: number;
  targetScale: number;
  scaleVelocity: number;
  pruning: boolean;
  seed: number;
  maturity: number; // 0..1
  hydration: number; // 0..1
  inspectHeight: number;
  matureCelebrated: boolean;
}

export type HighlightMode = 'inspect' | 'water' | 'prune';

export interface FloraFactory {
  createSpecimen: (
    id: string,
    species: FloraSpecies,
    x: number,
    y: number,
    z: number,
    seed: number,
    startCollapsed?: boolean,
  ) => FloraSpecimenInstance;
  setHighlight: (instance: FloraSpecimenInstance | null, mode?: HighlightMode) => void;
  updateWind: (time: number, breezeStrength: number) => void;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = (Math.floor(seed * 99991) + 12345) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function injectWindSway(
  mat: THREE.MeshStandardMaterial,
  windUniforms: FloraWindUniforms,
  swayScale = 1.0,
  subsurfaceTint?: THREE.Color,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float swayFactor = max(0.0, transformed.y - 0.03) * ${swayScale.toFixed(2)};
      float phase = uTime * (1.4 + uWindStrength * 2.2) + transformed.x * 3.1 + transformed.z * 2.7;
      transformed.x += sin(phase) * swayFactor * (0.012 + uWindStrength * 0.048);
      transformed.z += cos(phase * 0.83) * swayFactor * (0.009 + uWindStrength * 0.036);
      `,
    );
    if (subsurfaceTint) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        // Subtle sunlit backlit chlorophyll/petal translucency
        float sssWrap = clamp(0.45 - abs(dot(normalize(vNormal), vec3(0.0, 1.0, 0.0))) * 0.35, 0.0, 0.45);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(${subsurfaceTint.r.toFixed(2)}, ${subsurfaceTint.g.toFixed(2)}, ${subsurfaceTint.b.toFixed(2)}) * sssWrap * 0.22;
        `,
      );
    }
  };
  mat.customProgramCacheKey = () =>
    `wardian-wind-${swayScale.toFixed(2)}-${subsurfaceTint ? subsurfaceTint.getHexString() : 'none'}`;
}

// Curved glossy orchid basal leaf geometry
function createOrchidLeafGeo(): THREE.BufferGeometry {
  const segU = 6;
  const segV = 12;
  const geo = new THREE.PlaneGeometry(0.11, 0.34, segU, segV);
  geo.translate(0, 0.17, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i));
    const t = THREE.MathUtils.clamp(y / 0.34, 0, 1);
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI) * 1.15;
    const cup = Math.abs(x / 0.055) * 0.014;
    const archZ = Math.pow(t, 1.55) * 0.16;
    const droopY = y * (1 - t * 0.36);
    pos.setXYZ(i, x * widthProfile, droopY * 0.48 + cup, archZ);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Arching pinnate fern frond geometry (serrated leaflet silhouette)
function createFernFrondGeo(): THREE.BufferGeometry {
  const segU = 6;
  const segV = 20;
  const geo = new THREE.PlaneGeometry(0.16, 0.56, segU, segV);
  geo.translate(0, 0.28, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = Math.max(0, pos.getY(i));
    const t = THREE.MathUtils.clamp(y / 0.56, 0, 1);
    const envelope = Math.sin(Math.pow(t, 0.65) * Math.PI);
    const notch = Math.abs(x) > 0.015 ? 0.65 + 0.35 * Math.abs(Math.sin(t * Math.PI * 13)) : 1.0;
    const widthProfile = (0.14 + envelope * 0.92) * notch;
    const archZ = Math.pow(t, 1.45) * 0.38;
    const archY = Math.sin(t * Math.PI * 0.78) * 0.42 - t * t * 0.12;
    const vCup = Math.abs(x / 0.08) * 0.015;
    pos.setXYZ(i, x * widthProfile, Math.max(0.01, archY + vCup), archZ);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Fenestrated Monstera leaf blade geometry
function createMonsteraLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.02);
  s.bezierCurveTo(-0.08, -0.02, -0.15, 0.05, -0.16, 0.11);
  s.lineTo(-0.05, 0.13);
  s.lineTo(-0.165, 0.16);
  s.bezierCurveTo(-0.17, 0.19, -0.16, 0.22, -0.15, 0.24);
  s.lineTo(-0.045, 0.24);
  s.lineTo(-0.135, 0.27);
  s.bezierCurveTo(-0.11, 0.34, -0.04, 0.39, 0, 0.42);
  s.bezierCurveTo(0.04, 0.39, 0.11, 0.34, 0.135, 0.27);
  s.lineTo(0.045, 0.24);
  s.lineTo(0.15, 0.24);
  s.bezierCurveTo(0.16, 0.22, 0.17, 0.19, 0.165, 0.16);
  s.lineTo(0.05, 0.13);
  s.lineTo(0.16, 0.11);
  s.bezierCurveTo(0.15, 0.05, 0.08, -0.02, 0, 0.02);

  const geo = new THREE.ShapeGeometry(s, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.42, 0, 1);
    const zCurve = -Math.pow(t, 1.8) * 0.09 + Math.abs(x) * 0.12;
    pos.setXYZ(i, x, y, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

// Heart-shaped Philodendron vine leaf
function createHeartLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.015);
  s.bezierCurveTo(-0.045, -0.015, -0.085, 0.02, -0.078, 0.075);
  s.bezierCurveTo(-0.07, 0.12, -0.025, 0.155, 0, 0.185);
  s.bezierCurveTo(0.025, 0.155, 0.07, 0.12, 0.078, 0.075);
  s.bezierCurveTo(0.085, 0.02, 0.045, -0.015, 0, 0.015);
  const geo = new THREE.ShapeGeometry(s, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.185, 0, 1);
    pos.setZ(i, -t * t * 0.035 + Math.abs(x) * 0.16);
  }
  geo.computeVertexNormals();
  return geo;
}

// Orchid flower petal & sepal shapes
function createPetalGeo(w: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(-w * 0.9, h * 0.25, -w, h * 0.78, 0, h);
  s.bezierCurveTo(w, h * 0.78, w * 0.9, h * 0.25, 0, 0);
  const geo = new THREE.ShapeGeometry(s, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setZ(i, -Math.pow(y / h, 2) * 0.012);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createFloraFactory(textures: ProceduralTextureSet): FloraFactory {
  const windUniforms: FloraWindUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.22 },
  };

  const trackedGeometries: THREE.BufferGeometry[] = [];
  const trackedMaterials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    trackedGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    trackedMaterials.push(m);
    return m;
  };

  // Shared Geometries
  const orchidLeafGeo = trackGeo(createOrchidLeafGeo());
  const fernFrondGeo = trackGeo(createFernFrondGeo());
  const monsteraLeafGeo = trackGeo(createMonsteraLeafGeo());
  const heartLeafGeo = trackGeo(createHeartLeafGeo());
  const sepalGeo = trackGeo(createPetalGeo(0.024, 0.056));
  const petalGeo = trackGeo(createPetalGeo(0.042, 0.054));
  const lipGeo = trackGeo(new THREE.SphereGeometry(0.018, 10, 8));
  const columnGeo = trackGeo(new THREE.SphereGeometry(0.009, 8, 6));
  const crownGeo = trackGeo(new THREE.SphereGeometry(0.04, 8, 6));
  const proxyGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.3, 0.72, 8));
  proxyGeo.translate(0, 0.36, 0);

  const leafSSS = new THREE.Color(0x8bc354);
  const petalSSS = new THREE.Color(0xfff0e8);

  // Shared Waxy & Velvet Botanical Materials with Normal Maps + Subsurface Translucency
  const orchidLeafMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2c5e30,
      map: textures.leafMap,
      normalMap: textures.leafNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
    }),
  );
  injectWindSway(orchidLeafMat, windUniforms, 0.45, leafSSS);

  const fernMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x417e35,
      map: textures.leafMap,
      normalMap: textures.leafNormalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.56,
      metalness: 0.02,
      sheen: 0.2,
      side: THREE.DoubleSide,
    }),
  );
  injectWindSway(fernMat, windUniforms, 1.15, leafSSS);

  const monsteraMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x225a2e,
      map: textures.leafMap,
      normalMap: textures.leafNormalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.28,
      metalness: 0.03,
      clearcoat: 0.52,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    }),
  );
  injectWindSway(monsteraMat, windUniforms, 0.85, leafSSS);

  const vineLeafMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b7838,
      map: textures.leafMap,
      normalMap: textures.leafNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.28,
      clearcoatRoughness: 0.26,
      side: THREE.DoubleSide,
    }),
  );
  injectWindSway(vineLeafMat, windUniforms, 1.0, leafSSS);

  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x355c28,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  injectWindSway(stemMat, windUniforms, 0.6);

  const rootMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xaab59c,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  const crownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x392b1d,
      normalMap: textures.barkNormalMap,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  // Orchid Blossom Palettes with velvet petal sheen
  const orchidPalettes = [
    {
      petal: trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xfbf7f2,
          roughness: 0.4,
          metalness: 0.01,
          sheen: 0.45,
          sheenRoughness: 0.55,
          sheenColor: new THREE.Color(0xfff8f2),
          side: THREE.DoubleSide,
        }),
      ),
      lip: trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xb62865,
          roughness: 0.42,
          metalness: 0.02,
          sheen: 0.55,
        }),
      ),
    },
    {
      petal: trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xf4c7d6,
          roughness: 0.4,
          metalness: 0.01,
          sheen: 0.45,
          sheenRoughness: 0.55,
          sheenColor: new THREE.Color(0xffdce7),
          side: THREE.DoubleSide,
        }),
      ),
      lip: trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x8f1a4d,
          roughness: 0.42,
          metalness: 0.02,
          sheen: 0.55,
        }),
      ),
    },
    {
      petal: trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xf7dfc2,
          roughness: 0.4,
          metalness: 0.01,
          sheen: 0.45,
          sheenRoughness: 0.55,
          sheenColor: new THREE.Color(0xffecd4),
          side: THREE.DoubleSide,
        }),
      ),
      lip: trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xc24a2b,
          roughness: 0.42,
          metalness: 0.02,
          sheen: 0.55,
        }),
      ),
    },
  ];
  orchidPalettes.forEach((p) => {
    injectWindSway(p.petal, windUniforms, 0.75, petalSSS);
    injectWindSway(p.lip, windUniforms, 0.75, petalSSS);
  });

  const goldColumnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf2c64d,
      roughness: 0.35,
      metalness: 0.05,
    }),
  );

  const proxyMat = trackMat(
    new THREE.MeshBasicMaterial({
      visible: false,
    }),
  );

  const highlightRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe66752,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  const highlightRingGeo = trackGeo(new THREE.RingGeometry(0.24, 0.3, 24));
  highlightRingGeo.rotateX(-Math.PI / 2);
  const highlightRing = new THREE.Mesh(highlightRingGeo, highlightRingMat);
  highlightRing.visible = false;

  const buildOrchidGroup = (rand: () => number, g: THREE.Group, instanceGeos: THREE.BufferGeometry[]) => {
    // 1. Basal Crown
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.y = 0.02;
    crown.scale.set(0.9, 0.55, 0.9);
    g.add(crown);

    // 2. Thick Glossy Basal Leaves (5 leaves)
    const leafCount = 5;
    for (let i = 0; i < leafCount; i++) {
      const leaf = new THREE.Mesh(orchidLeafGeo, orchidLeafMat);
      leaf.rotation.y = (i / leafCount) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      leaf.rotation.x = 0.1 + (i % 2) * 0.14;
      leaf.scale.setScalar(0.82 + rand() * 0.32);
      leaf.position.y = 0.02;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }

    // 3. Silvery Aerial Roots (3 arching tubes)
    for (let i = 0; i < 3; i++) {
      const a = rand() * Math.PI * 2;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.02, 0.04, Math.sin(a) * 0.02),
        new THREE.Vector3(Math.cos(a) * 0.09, 0.06, Math.sin(a) * 0.09),
        new THREE.Vector3(Math.cos(a) * 0.14, 0.0, Math.sin(a) * 0.14),
      ]);
      const rGeo = new THREE.TubeGeometry(rootCurve, 8, 0.006, 5, false);
      instanceGeos.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, rootMat);
      g.add(rMesh);
    }

    // 4. Arching Flower Spike (TubeGeometry)
    const spikeLeanX = (rand() - 0.5) * 0.16;
    const spikeLeanZ = 0.18 + rand() * 0.12;
    const spikeHeight = 0.56 + rand() * 0.22;
    const spikeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(spikeLeanX * 0.3, spikeHeight * 0.48, spikeLeanZ * 0.25),
      new THREE.Vector3(spikeLeanX * 0.75, spikeHeight * 0.88, spikeLeanZ * 0.7),
      new THREE.Vector3(spikeLeanX, spikeHeight * 0.94, spikeLeanZ * 1.15),
    ]);
    const spikeGeo = new THREE.TubeGeometry(spikeCurve, 16, 0.009, 6, false);
    instanceGeos.push(spikeGeo);
    const spikeMesh = new THREE.Mesh(spikeGeo, stemMat);
    spikeMesh.castShadow = true;
    g.add(spikeMesh);

    // 5. Multi-Part Orchid Blossoms along upper spike
    const palette = orchidPalettes[Math.floor(rand() * orchidPalettes.length)];
    const bloomCount = 4;
    for (let b = 0; b < bloomCount; b++) {
      const t = 0.52 + (b / (bloomCount - 1)) * 0.46;
      const pt = spikeCurve.getPoint(t);
      const blossom = new THREE.Group();
      blossom.position.copy(pt);
      blossom.rotation.set(0.25, (b % 2 === 0 ? 1 : -1) * 0.45, 0);
      const bScale = 1.05 - b * 0.12;
      blossom.scale.setScalar(bScale);

      // Dorsal sepal + 2 lower lateral sepals
      const dorsal = new THREE.Mesh(sepalGeo, palette.petal);
      dorsal.castShadow = true;
      blossom.add(dorsal);

      for (const sgn of [-1, 1]) {
        const latSepal = new THREE.Mesh(sepalGeo, palette.petal);
        latSepal.rotation.z = sgn * 2.35;
        latSepal.castShadow = true;
        blossom.add(latSepal);

        const latPetal = new THREE.Mesh(petalGeo, palette.petal);
        latPetal.rotation.z = sgn * 1.32;
        latPetal.position.z = 0.004;
        latPetal.castShadow = true;
        blossom.add(latPetal);
      }

      // Sculpted Labellum Lip + Gold Column
      const lip = new THREE.Mesh(lipGeo, palette.lip);
      lip.position.set(0, -0.012, 0.012);
      lip.scale.set(0.9, 1.25, 0.75);
      blossom.add(lip);

      const col = new THREE.Mesh(columnGeo, goldColumnMat);
      col.position.set(0, 0.004, 0.014);
      blossom.add(col);

      g.add(blossom);
    }
  };

  const buildFernGroup = (rand: () => number, g: THREE.Group) => {
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.y = 0.025;
    crown.scale.set(1.1, 0.6, 1.1);
    g.add(crown);

    const frondCount = 11;
    const goldenAngle = 2.39996;
    for (let i = 0; i < frondCount; i++) {
      const frond = new THREE.Mesh(fernFrondGeo, fernMat);
      const ringProgress = i / frondCount;
      frond.rotation.y = i * goldenAngle + (rand() - 0.5) * 0.2;
      // Inner fronds stand upright, outer fronds arch gracefully
      frond.rotation.x = -0.15 + ringProgress * 0.52;
      const scale = 0.65 + (1 - Math.abs(ringProgress - 0.55)) * 0.52 + (rand() - 0.5) * 0.12;
      frond.scale.setScalar(scale);
      frond.position.y = 0.025;
      frond.castShadow = true;
      frond.receiveShadow = true;
      g.add(frond);
    }
  };

  const buildMonsteraGroup = (rand: () => number, g: THREE.Group, instanceGeos: THREE.BufferGeometry[]) => {
    const baseNode = new THREE.Mesh(crownGeo, stemMat);
    baseNode.position.y = 0.03;
    baseNode.scale.set(0.85, 0.9, 0.85);
    g.add(baseNode);

    const stemCount = 5;
    for (let i = 0; i < stemCount; i++) {
      const angle = (i / stemCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const reach = 0.18 + (i / stemCount) * 0.16;
      const height = 0.36 + (1 - i / stemCount) * 0.24 + rand() * 0.08;

      const tip = new THREE.Vector3(Math.cos(angle) * reach, height, Math.sin(angle) * reach);
      const mid = new THREE.Vector3(Math.cos(angle) * reach * 0.45, height * 0.62, Math.sin(angle) * reach * 0.45);
      const petioleCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.03, 0), mid, tip]);
      const pGeo = new THREE.TubeGeometry(petioleCurve, 10, 0.011, 6, false);
      instanceGeos.push(pGeo);
      const petiole = new THREE.Mesh(pGeo, stemMat);
      petiole.castShadow = true;
      g.add(petiole);

      const leaf = new THREE.Mesh(monsteraLeafGeo, monsteraMat);
      leaf.position.copy(tip);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = -angle + Math.PI / 2;
      leaf.rotation.x = Math.PI * 0.36 + (rand() - 0.5) * 0.18;
      leaf.scale.setScalar(0.85 + rand() * 0.32);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }
  };

  const buildVineGroup = (rand: () => number, g: THREE.Group, instanceGeos: THREE.BufferGeometry[]) => {
    const height = 0.68 + rand() * 0.28;
    const radius = 0.09 + rand() * 0.06;
    const turns = 1.6 + rand() * 0.7;
    const pts: THREE.Vector3[] = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * Math.PI * 2 * turns;
      const r = radius * (1 - t * 0.35);
      pts.push(new THREE.Vector3(Math.cos(a) * r, t * height, Math.sin(a) * r));
    }
    const vineCurve = new THREE.CatmullRomCurve3(pts);
    const vGeo = new THREE.TubeGeometry(vineCurve, 26, 0.01, 6, false);
    instanceGeos.push(vGeo);
    const vineMesh = new THREE.Mesh(vGeo, stemMat);
    vineMesh.castShadow = true;
    g.add(vineMesh);

    const leafCount = 11;
    for (let i = 1; i <= leafCount; i++) {
      const t = i / (leafCount + 1);
      const pt = vineCurve.getPoint(t);
      const leaf = new THREE.Mesh(heartLeafGeo, vineLeafMat);
      leaf.position.copy(pt);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = t * Math.PI * 2 * turns + (i % 2 === 0 ? 0.9 : -0.9);
      leaf.rotation.x = 0.85 + (rand() - 0.5) * 0.35;
      const s = 0.75 + (1 - t * 0.35) * 0.45;
      leaf.scale.setScalar(s);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
    }
  };

  return {
    createSpecimen: (id, species, x, y, z, seed, startCollapsed = false) => {
      const rand = seededRandom(seed);
      const g = new THREE.Group();
      g.position.set(x, y - 0.012, z);
      g.rotation.y = rand() * Math.PI * 2;

      const instanceGeos: THREE.BufferGeometry[] = [];

      if (species === 'orchid') buildOrchidGroup(rand, g, instanceGeos);
      else if (species === 'fern') buildFernGroup(rand, g);
      else if (species === 'monstera') buildMonsteraGroup(rand, g, instanceGeos);
      else buildVineGroup(rand, g, instanceGeos);

      // Raycast Proxy Cylinder for fast hover/pruning
      const proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
      proxyMesh.layers.set(2);
      proxyMesh.userData.specimenId = id;
      g.add(proxyMesh);

      g.userData.instanceGeos = instanceGeos;

      const baseScale = 1.25 + rand() * 0.35;
      const initialScale = startCollapsed ? 0.02 : baseScale;
      g.scale.setScalar(initialScale);

      const initialMaturity = startCollapsed ? 0.14 : 0.76 + rand() * 0.22;
      const initialHydration = 0.72 + rand() * 0.22;
      const inspectHeight =
        species === 'orchid'
          ? 0.54
          : species === 'vine'
            ? 0.62
            : species === 'monstera'
              ? 0.46
              : 0.36;

      return {
        id,
        species,
        group: g,
        proxyMesh,
        x,
        z,
        baseScale,
        currentScale: initialScale,
        targetScale: baseScale,
        scaleVelocity: 0,
        pruning: false,
        seed,
        maturity: initialMaturity,
        hydration: initialHydration,
        inspectHeight,
        matureCelebrated: initialMaturity >= 0.99,
      };
    },

    setHighlight: (instance, mode = 'prune') => {
      if (!instance) {
        highlightRing.visible = false;
        highlightRing.parent?.remove(highlightRing);
        return;
      }
      highlightRingMat.color.setHex(
        mode === 'inspect' ? 0xc9a461 : mode === 'water' ? 0x64bce0 : 0xe66752,
      );
      highlightRing.visible = true;
      highlightRing.position.set(0, 0.03, 0);
      instance.group.add(highlightRing);
    },

    updateWind: (time, breezeStrength) => {
      windUniforms.uTime.value = time;
      windUniforms.uWindStrength.value = breezeStrength;
    },

    dispose: () => {
      trackedGeometries.forEach((g) => g.dispose());
      trackedMaterials.forEach((m) => m.dispose());
    },
  };
}

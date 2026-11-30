import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import { PASTURE_BOUNDS, PASTURE_POS } from './cattleFarm';
import { SHED_POS } from './toolShed';
import { GLASSHOUSE_BOUNDS } from './wardianCase';

export const ESTATE_WALK_HALF_X = 20.5;
export const ESTATE_WALK_HALF_Z = 15.8;

export const COTTAGE_POS = { x: -8.2, z: -4.6 };
export const WELL_POS = { x: 0, z: -1.0, radius: 0.92 };

export interface PlantationBedRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const PLANTATION_BEDS: PlantationBedRect[] = [
  { id: 'nw', minX: -5.2, maxX: -1.4, minZ: 2.6, maxZ: 5.0 },
  { id: 'ne', minX: 1.4, maxX: 5.2, minZ: 2.6, maxZ: 5.0 },
  { id: 'sw', minX: -5.2, maxX: -1.4, minZ: 5.8, maxZ: 8.2 },
  { id: 'se', minX: 1.4, maxX: 5.2, minZ: 5.8, maxZ: 8.2 },
];

export function isInsidePlantationBed(x: number, z: number, margin = 0): boolean {
  for (const b of PLANTATION_BEDS) {
    if (
      x >= b.minX + margin &&
      x <= b.maxX - margin &&
      z >= b.minZ + margin &&
      z <= b.maxZ - margin
    ) {
      return true;
    }
  }
  return false;
}

export function isInsideGlasshouse(x: number, z: number, margin = 0): boolean {
  const hw = GLASSHOUSE_BOUNDS.caseWidth / 2 - margin;
  const hd = GLASSHOUSE_BOUNDS.caseDepth / 2 - margin;
  return (
    Math.abs(x - GLASSHOUSE_BOUNDS.centerX) <= hw &&
    Math.abs(z - GLASSHOUSE_BOUNDS.centerZ) <= hd
  );
}

function baseYardHeightAt(x: number, z: number): number {
  const micro =
    0.025 * Math.sin(x * 0.45 + 0.3) * Math.cos(z * 0.42 - 0.4) +
    0.012 * Math.sin(x * 1.3 - z * 1.1);

  const dx = Math.max(0, x > 0 ? x - 19.2 : -13.5 - x);
  const dz = Math.max(0, Math.abs(z) - 12.5);
  const edgeDist = Math.hypot(dx, dz);
  const hillRise =
    edgeDist > 0
      ? Math.min(4.8, Math.pow(edgeDist, 1.28) * 0.14) *
        (0.75 + 0.25 * Math.sin(x * 0.16 + z * 0.13))
      : 0;

  return micro + hillRise;
}

export function getCottageBaseY(): number {
  return baseYardHeightAt(COTTAGE_POS.x, COTTAGE_POS.z);
}

export function getShedBaseY(): number {
  return baseYardHeightAt(SHED_POS.x, SHED_POS.z);
}

export function getPastureBaseY(): number {
  return baseYardHeightAt(PASTURE_POS.x, PASTURE_POS.z);
}

export function groundHeightAt(x: number, z: number): number {
  let y = baseYardHeightAt(x, z);

  // Enlarged Cottage interior + veranda floor + smooth step ramp
  const cotLx = x - COTTAGE_POS.x;
  const cotLz = z - COTTAGE_POS.z;
  const cotBaseY = getCottageBaseY();
  if (Math.abs(cotLx) <= 3.78 && cotLz >= -2.92 && cotLz <= 4.75) {
    return cotBaseY + 0.31;
  }
  if (Math.abs(cotLx) <= 1.25 && cotLz > 4.75 && cotLz <= 5.58) {
    const t = THREE.MathUtils.clamp((5.58 - cotLz) / (5.58 - 4.75), 0, 1);
    return THREE.MathUtils.lerp(y, cotBaseY + 0.31, t);
  }

  // Enlarged Tool Shed plank floor (5.6m x 4.2m)
  const shedLx = x - SHED_POS.x;
  const shedLz = z - SHED_POS.z;
  if (Math.abs(shedLx) <= 2.82 && Math.abs(shedLz) <= 2.12) {
    return getShedBaseY() + 0.11;
  }

  // Cattle Barn stone floor pad (inside Pasture)
  const pasLx = x - PASTURE_POS.x;
  const pasLz = z - PASTURE_POS.z;
  if (pasLx >= -2.25 && pasLx <= 2.65 && pasLz >= -4.15 && pasLz <= -1.75) {
    return getPastureBaseY() + 0.09;
  }

  // Raised rich soil inside the 4 plantation beds
  for (const b of PLANTATION_BEDS) {
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      const cx = (b.minX + b.maxX) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      const rx = (b.maxX - b.minX) * 0.5;
      const rz = (b.maxZ - b.minZ) * 0.5;
      const nx = Math.abs(x - cx) / rx;
      const nz = Math.abs(z - cz) / rz;
      const dome = Math.max(0, 1 - Math.max(nx, nz) * 0.4);
      y += 0.18 + dome * 0.05;
      break;
    }
  }

  // Gentle mossy soil bed inside Glasshouse (flat along central entry aisle)
  if (isInsideGlasshouse(x, z, 0.25)) {
    const lx = x - GLASSHOUSE_BOUNDS.centerX;
    const lz = z - GLASSHOUSE_BOUNDS.centerZ;
    const aisleMask = THREE.MathUtils.smoothstep(Math.abs(lx), 0.55, 1.25);
    y += 0.06 + aisleMask * 0.08 * Math.exp(-(lz * lz) * 0.22);
  }

  return y;
}

export function groundNormalAt(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
  const eps = 0.08;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

export function isPlantableSpot(x: number, z: number): boolean {
  if (Math.abs(x) > ESTATE_WALK_HALF_X - 0.5 || Math.abs(z) > ESTATE_WALK_HALF_Z - 0.5) {
    return false;
  }
  if (
    x >= COTTAGE_POS.x - 4.3 &&
    x <= COTTAGE_POS.x + 4.3 &&
    z >= COTTAGE_POS.z - 3.4 &&
    z <= COTTAGE_POS.z + 5.6
  ) {
    return false;
  }
  if (
    x >= SHED_POS.x - 3.3 &&
    x <= SHED_POS.x + 3.3 &&
    z >= SHED_POS.z - 2.6 &&
    z <= SHED_POS.z + 2.9
  ) {
    return false;
  }
  if (Math.hypot(x - WELL_POS.x, z - WELL_POS.z) < WELL_POS.radius + 0.35) {
    return false;
  }
  const ghDx = Math.abs(x - GLASSHOUSE_BOUNDS.centerX);
  const ghDz = Math.abs(z - GLASSHOUSE_BOUNDS.centerZ);
  const hw = GLASSHOUSE_BOUNDS.caseWidth / 2;
  const hd = GLASSHOUSE_BOUNDS.caseDepth / 2;
  if (ghDx > hw - 0.32 && ghDx < hw + 0.38 && ghDz < hd + 0.38) return false;
  if (ghDz > hd - 0.32 && ghDz < hd + 0.38 && ghDx < hw + 0.38) return false;
  if (isInsideGlasshouse(x, z) && ghDx < 0.55 && z > GLASSHOUSE_BOUNDS.centerZ - 0.5) {
    return false;
  }

  if (
    x >= PASTURE_BOUNDS.minX - 0.35 &&
    x <= PASTURE_BOUNDS.maxX + 0.35 &&
    z >= PASTURE_BOUNDS.minZ - 0.35 &&
    z <= PASTURE_BOUNDS.maxZ + 0.35
  ) {
    return false;
  }

  return true;
}

function resolveBoxList(
  x: number,
  z: number,
  boxes: Array<[number, number, number, number]>,
): { x: number; z: number } {
  let outX = x;
  let outZ = z;
  for (const [minX, maxX, minZ, maxZ] of boxes) {
    if (outX > minX && outX < maxX && outZ > minZ && outZ < maxZ) {
      const dLeft = Math.abs(outX - minX);
      const dRight = Math.abs(maxX - outX);
      const dBack = Math.abs(outZ - minZ);
      const dFront = Math.abs(maxZ - outZ);
      const m = Math.min(dLeft, dRight, dBack, dFront);
      if (m === dLeft) outX = minX;
      else if (m === dRight) outX = maxX;
      else if (m === dBack) outZ = minZ;
      else outZ = maxZ;
    }
  }
  return { x: outX, z: outZ };
}

export function clampPlayerAndCheckZone(
  nextX: number,
  nextZ: number,
  _prevX: number,
  _prevZ: number,
): { x: number; z: number; zone: string } {
  let x = THREE.MathUtils.clamp(nextX, -ESTATE_WALK_HALF_X, ESTATE_WALK_HALF_X);
  let z = THREE.MathUtils.clamp(nextZ, -ESTATE_WALK_HALF_Z, ESTATE_WALK_HALF_Z);

  const r = 0.32;

  const cx = COTTAGE_POS.x;
  const cz = COTTAGE_POS.z;
  const cottageBoxes: Array<[number, number, number, number]> = [
    // Back wall (lz = -2.82)
    [cx - 3.85 - r, cx + 3.85 + r, cz - 2.95 - r, cz - 2.7 + r],
    // Left & right side walls (lx = ±3.72)
    [cx - 3.85 - r, cx - 3.6 + r, cz - 2.95 - r, cz + 2.95 + r],
    [cx + 3.6 - r, cx + 3.85 + r, cz - 2.95 - r, cz + 2.95 + r],
    // Front wall wings leaving wide doorway lx in [-0.82, +0.82]
    [cx - 3.85 - r, cx - 0.8 + r * 0.35, cz + 2.7 - r, cz + 2.94 + r],
    [cx + 0.8 - r * 0.35, cx + 3.85 + r, cz + 2.7 - r, cz + 2.94 + r],
    // Porch side edge posts
    [cx - 3.85 - r, cx - 3.55 + r, cz + 2.95, cz + 4.75 + r],
    [cx + 3.55 - r, cx + 3.85 + r, cz + 2.95, cz + 4.75 + r],
    // Left wall fireplace hearth
    [cx - 3.65 - r, cx - 2.92 + r, cz - 1.0 - r, cz + 0.5 + r],
    // Back-left botanist desk & chair
    [cx - 3.05 - r, cx - 1.25 + r, cz - 2.5 - r, cz - 1.4 + r],
    // Back-right double bed
    [cx + 1.35 + r * 0.2, cx + 3.35 + r, cz - 2.6 - r, cz - 0.35 + r],
    // Right-front tall bookcase
    [cx + 3.0 - r, cx + 3.62 + r, cz + 0.72 - r, cz + 2.18 + r],
    // Left-front reading armchair & tea table
    [cx - 2.85 - r, cx - 1.45 + r, cz + 0.95 - r, cz + 1.98 + r],
  ];
  ({ x, z } = resolveBoxList(x, z, cottageBoxes));

  const sx = SHED_POS.x;
  const sz = SHED_POS.z;
  const shedBoxes: Array<[number, number, number, number]> = [
    // Back wall (lz = -2.06)
    [sx - 2.9 - r, sx + 2.9 + r, sz - 2.2 - r, sz - 1.94 + r],
    // Side walls (lx = ±2.76)
    [sx - 2.9 - r, sx - 2.64 + r, sz - 2.15 - r, sz + 2.15 + r],
    [sx + 2.64 - r, sx + 2.9 + r, sz - 2.15 - r, sz + 2.15 + r],
    // Front wings leaving double doorway lx in [-1.18, +1.18]
    [sx - 2.9 - r, sx - 1.15 + r * 0.35, sz + 1.94 - r, sz + 2.18 + r],
    [sx + 1.15 - r * 0.35, sx + 2.9 + r, sz + 1.94 - r, sz + 2.18 + r],
    // Center rear workbench
    [sx - 1.05 - r, sx + 1.05 + r, sz - 1.94 - r, sz - 1.1 + r],
    // Left Hoe rack & grindstone
    [sx - 2.58 - r, sx - 1.1 + r, sz - 1.38 - r, sz - 0.12 + r],
    // Right fertilizer bin & burlap sacks
    [sx + 1.15 - r, sx + 2.55 + r, sz - 1.32 - r, sz + 0.2 + r],
    // Front-right bucket bench
    [sx + 1.35 - r, sx + 2.55 + r, sz + 2.18 - r, sz + 2.78 + r],
  ];
  ({ x, z } = resolveBoxList(x, z, shedBoxes));

  const wellDist = Math.hypot(x - WELL_POS.x, z - WELL_POS.z);
  const minWellDist = WELL_POS.radius + r;
  if (wellDist < minWellDist && wellDist > 0.0001) {
    const s = minWellDist / wellDist;
    x = WELL_POS.x + (x - WELL_POS.x) * s;
    z = WELL_POS.z + (z - WELL_POS.z) * s;
  }

  const ghCx = GLASSHOUSE_BOUNDS.centerX;
  const ghCz = GLASSHOUSE_BOUNDS.centerZ;
  const hw = GLASSHOUSE_BOUNDS.caseWidth / 2;
  const hd = GLASSHOUSE_BOUNDS.caseDepth / 2;
  const doorHw = GLASSHOUSE_BOUNDS.doorHalfWidth - 0.14;

  const ghBoxes: Array<[number, number, number, number]> = [
    [ghCx - hw - r, ghCx + hw + r, ghCz - hd - 0.15 - r, ghCz - hd + 0.15 + r],
    [ghCx - hw - 0.15 - r, ghCx - hw + 0.15 + r, ghCz - hd - r, ghCz + hd + r],
    [ghCx + hw - 0.15 - r, ghCx + hw + 0.15 + r, ghCz - hd - r, ghCz + hd + r],
    [ghCx - hw - r, ghCx - doorHw + r * 0.35, ghCz + hd - 0.15 - r, ghCz + hd + 0.15 + r],
    [ghCx + doorHw - r * 0.35, ghCx + hw + r, ghCz + hd - 0.15 - r, ghCz + hd + 0.15 + r],
  ];
  ({ x, z } = resolveBoxList(x, z, ghBoxes));

  // Cattle Pasture Fence, Barn, Troughs & Milk Stand Collisions (West Gate z in [4.1, 6.3] open)
  const px = PASTURE_POS.x;
  const pz = PASTURE_POS.z;
  const pastureBoxes: Array<[number, number, number, number]> = [
    // North, East, South fences
    [PASTURE_BOUNDS.minX - r, PASTURE_BOUNDS.maxX + r, PASTURE_BOUNDS.minZ - 0.15 - r, PASTURE_BOUNDS.minZ + 0.15 + r],
    [PASTURE_BOUNDS.maxX - 0.15 - r, PASTURE_BOUNDS.maxX + 0.15 + r, PASTURE_BOUNDS.minZ - r, PASTURE_BOUNDS.maxZ + r],
    [PASTURE_BOUNDS.minX - r, PASTURE_BOUNDS.maxX + r, PASTURE_BOUNDS.maxZ - 0.15 - r, PASTURE_BOUNDS.maxZ + 0.15 + r],
    // West fence flanking open gate
    [PASTURE_BOUNDS.minX - 0.15 - r, PASTURE_BOUNDS.minX + 0.15 + r, PASTURE_BOUNDS.minZ - r, PASTURE_BOUNDS.gateMinZ + r * 0.35],
    [PASTURE_BOUNDS.minX - 0.15 - r, PASTURE_BOUNDS.minX + 0.15 + r, PASTURE_BOUNDS.gateMaxZ - r * 0.35, PASTURE_BOUNDS.maxZ + r],
    // Barn back & side walls
    [px - 2.25 - r, px + 2.65 + r, pz - 4.18 - r, pz - 3.92 + r],
    [px - 2.25 - r, px - 2.02 + r, pz - 4.15 - r, pz - 1.85 + r],
    [px + 2.42 - r, px + 2.65 + r, pz - 4.15 - r, pz - 1.85 + r],
    // Hay feeding trough, water trough & milk stand
    [px - 2.7 - r, px - 1.0 + r, pz - 0.62 - r, pz + 0.12 + r],
    [px + 1.32 - r, px + 2.98 + r, pz - 0.62 - r, pz + 0.12 + r],
    [px - 3.9 - r, px - 2.8 + r, pz - 2.88 - r, pz - 2.22 + r],
  ];
  ({ x, z } = resolveBoxList(x, z, pastureBoxes));

  let zone = 'Estate Courtyard';
  if (isInsideGlasshouse(x, z, 0.1)) {
    zone = 'Wardian Glasshouse';
  } else if (
    x >= PASTURE_BOUNDS.minX &&
    x <= PASTURE_BOUNDS.maxX &&
    z >= PASTURE_BOUNDS.minZ &&
    z <= PASTURE_BOUNDS.maxZ
  ) {
    zone = 'Peternakan Sapi';
  } else if (Math.abs(x - cx) <= 3.7 && z >= cz - 2.85 && z <= cz + 2.85) {
    zone = 'Inside Botanist Cottage';
  } else if (Math.abs(x - sx) <= 2.75 && Math.abs(z - sz) <= 2.08) {
    zone = 'Garden Tool Shed';
  } else if (x >= -6.2 && x <= 6.2 && z >= 2.0 && z <= 9.2) {
    zone = 'Plantation Gardens';
  } else if (Math.abs(x - cx) <= 4.3 && z >= cz - 3.2 && z <= cz + 5.4) {
    zone = 'Cottage Veranda';
  } else if (x > 19.2 || x < -13.5 || Math.abs(z) > 12.2) {
    zone = 'Rainforest Perimeter';
  }

  return { x, z, zone };
}

export interface TerrainHandle {
  group: THREE.Group;
  plantableSurface: THREE.Mesh;
  wellInteractiveMesh: THREE.Mesh;
  updateEnvironment: (elapsed: number, breezeStrength: number, rainIntensity: number) => void;
  dispose: () => void;
}

function buildEstateGroundGeometry(): THREE.BufferGeometry {
  const size = 90;
  const segs = 128;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassCol = new THREE.Color(0x4c6b3a);
  const dryGrassCol = new THREE.Color(0x5b703a);
  const pathTintCol = new THREE.Color(0x51583e);
  const bedSoilCol = new THREE.Color(0x3a281a);
  const mossBedCol = new THREE.Color(0x3a6130);
  const hillCol = new THREE.Color(0x2d4b26);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const inCot =
      Math.abs(x - COTTAGE_POS.x) < 3.85 &&
      z > COTTAGE_POS.z - 2.95 &&
      z < COTTAGE_POS.z + 4.75;
    const inShed =
      Math.abs(x - SHED_POS.x) < 2.85 && Math.abs(z - SHED_POS.z) < 2.15;
    const y = inCot || inShed ? baseYardHeightAt(x, z) - 0.05 : groundHeightAt(x, z);
    pos.setY(i, y);

    const patchNoise = 0.5 + 0.5 * Math.sin(x * 0.38 + z * 0.29) * Math.cos(x * 0.21 - z * 0.44);
    tmpCol.copy(grassCol).lerp(dryGrassCol, patchNoise * 0.45);

    if (isInsidePlantationBed(x, z)) {
      tmpCol.copy(bedSoilCol);
    } else if (isInsideGlasshouse(x, z, 0.15)) {
      tmpCol.copy(mossBedCol);
    } else {
      // Subtle courtyard path wear near central promenade
      if (Math.abs(x) < 1.1 && z > -2 && z < 9) {
        tmpCol.lerp(pathTintCol, 0.35);
      } else if (
        x >= PASTURE_BOUNDS.minX + 0.2 &&
        x <= PASTURE_BOUNDS.maxX - 0.2 &&
        z >= PASTURE_BOUNDS.minZ + 0.2 &&
        z <= PASTURE_BOUNDS.maxZ - 0.2
      ) {
        tmpCol.lerp(dryGrassCol, 0.5);
      }
      const edge = Math.max(x > 0 ? x - 19 : -13 - x, Math.abs(z) - 12, 0);
      if (edge > 0) {
        tmpCol.lerp(hillCol, Math.min(1, edge / 10));
      }
    }
    colors[i * 3 + 0] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Builds a cluster of 4 natural curved grass blades per instance
function createGrassClumpGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bladeCount = 4;
  let vOffset = 0;

  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2 + b * 0.37;
    const ox = Math.cos(angle) * 0.035;
    const oz = Math.sin(angle) * 0.035;
    const lean = 0.09 + (b % 2) * 0.04;
    const h = 0.2 + (b % 3) * 0.055;
    const wBase = 0.022;

    const segs = 4;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const w = wBase * (1 - t * 0.92);
      const y = t * h;
      const bend = t * t * lean;
      const bx = ox + Math.cos(angle) * bend;
      const bz = oz + Math.sin(angle) * bend;
      const px = -Math.sin(angle) * w;
      const pz = Math.cos(angle) * w;

      positions.push(bx - px, y, bz - pz);
      positions.push(bx + px, y, bz + pz);

      const nx = Math.cos(angle) * 0.4;
      const ny = 0.85;
      const nz = Math.sin(angle) * 0.4;
      normals.push(nx, ny, nz, nx, ny, nz);
      uvs.push(0, t, 1, t);

      if (s < segs) {
        const i0 = vOffset + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Organic perturbed foliage bough geometry for realistic rainforest canopy trees
function createOrganicCrownGeo(radius: number, seedOffset: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const lump =
      0.86 +
      0.16 * Math.sin(x * 2.8 + seedOffset) * Math.cos(z * 2.6 - seedOffset) +
      0.1 * Math.sin(y * 3.7 + x * 2.1);
    pos.setXYZ(i, x * lump, y * (0.82 + lump * 0.14), z * lump);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildTerrain(textures: ProceduralTextureSet): TerrainHandle {
  const group = new THREE.Group();
  group.name = 'BotanicalEstateTerrain';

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

  const envUniforms = {
    uTime: { value: 0 },
    uWind: { value: 0.25 },
  };

  textures.mossMap.repeat.set(24, 24);
  textures.mossNormalMap.repeat.set(24, 24);
  textures.mossRoughnessMap.repeat.set(24, 24);

  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.mossMap,
      normalMap: textures.mossNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.mossRoughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3c27,
      map: textures.walnutMap,
      normalMap: textures.walnutNormalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.walnutRoughnessMap,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a461,
      map: textures.brassMap,
      normalMap: textures.brassNormalMap,
      roughnessMap: textures.brassRoughnessMap,
      roughness: 0.34,
      metalness: 0.85,
    }),
  );

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e918a,
      map: textures.stoneMap,
      normalMap: textures.stoneNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: textures.stoneRoughnessMap,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x614a37,
      map: textures.barkMap,
      normalMap: textures.barkNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.leafMap,
      normalMap: textures.leafNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  canopyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = envUniforms.uTime;
    shader.uniforms.uWind = envUniforms.uWind;
    shader.vertexShader = `uniform float uTime;\nuniform float uWind;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float treeSeed = 0.0;
      #ifdef USE_INSTANCING
        treeSeed = instanceMatrix[3].x * 0.45 + instanceMatrix[3].z * 0.37;
      #endif
      float sway = sin(uTime * (1.1 + uWind * 1.6) + treeSeed + position.x * 1.4) * (0.025 + uWind * 0.06);
      transformed.x += sway * max(0.0, position.y + 0.5);
      `,
    );
  };
  canopyMat.customProgramCacheKey = () => 'terrain-canopy-wind-v2';

  const grassBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  grassBladeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = envUniforms.uTime;
    shader.uniforms.uWind = envUniforms.uWind;
    shader.vertexShader = `uniform float uTime;\nuniform float uWind;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float grassSeed = 0.0;
      #ifdef USE_INSTANCING
        grassSeed = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z * 1.1;
      #endif
      float bladeTip = smoothstep(0.02, 0.22, position.y);
      float gust = sin(uTime * (2.0 + uWind * 2.8) + grassSeed + position.x * 4.0);
      transformed.x += gust * bladeTip * (0.015 + uWind * 0.055);
      transformed.z += cos(uTime * 1.7 + grassSeed * 0.8) * bladeTip * (0.01 + uWind * 0.035);
      `,
    );
  };
  grassBladeMat.customProgramCacheKey = () => 'terrain-grass-wind-v2';

  // 1. Sculpted 90m x 90m Estate Ground (Layer 1 for raycasting)
  const groundGeo = trackGeo(buildEstateGroundGeometry());
  const plantableSurface = new THREE.Mesh(groundGeo, groundMat);
  plantableSurface.receiveShadow = true;
  plantableSurface.layers.enable(1);
  plantableSurface.name = 'EstatePlantableTerrain';
  group.add(plantableSurface);

  // 2. Framed Raised Walnut Plantation Beds with Brass Corner Brackets
  const borderHeight = 0.28;
  const borderThick = 0.16;
  const cornerBracketGeo = trackGeo(new THREE.BoxGeometry(0.2, borderHeight + 0.02, 0.2));
  for (const bed of PLANTATION_BEDS) {
    const w = bed.maxX - bed.minX;
    const d = bed.maxZ - bed.minZ;
    const cx = (bed.minX + bed.maxX) * 0.5;
    const cz = (bed.minZ + bed.maxZ) * 0.5;
    const baseY = 0.12;

    const longBarGeo = trackGeo(new THREE.BoxGeometry(w + borderThick * 2, borderHeight, borderThick));
    const shortBarGeo = trackGeo(new THREE.BoxGeometry(borderThick, borderHeight, d));

    for (const sz of [bed.minZ - borderThick / 2, bed.maxZ + borderThick / 2]) {
      const bar = new THREE.Mesh(longBarGeo, walnutMat);
      bar.position.set(cx, baseY, sz);
      bar.castShadow = true;
      bar.receiveShadow = true;
      group.add(bar);
    }
    for (const sx of [bed.minX - borderThick / 2, bed.maxX + borderThick / 2]) {
      const bar = new THREE.Mesh(shortBarGeo, walnutMat);
      bar.position.set(sx, baseY, cz);
      bar.castShadow = true;
      bar.receiveShadow = true;
      group.add(bar);
    }
    for (const sx of [bed.minX - borderThick / 2, bed.maxX + borderThick / 2]) {
      for (const sz of [bed.minZ - borderThick / 2, bed.maxZ + borderThick / 2]) {
        const br = new THREE.Mesh(cornerBracketGeo, brassMat);
        br.position.set(sx, baseY, sz);
        br.castShadow = true;
        group.add(br);
      }
    }
  }

  // 3. Stone Water Well with Shingle Roof & Animated Rippling Water Shader
  const wellGroup = new THREE.Group();
  wellGroup.position.set(WELL_POS.x, baseYardHeightAt(WELL_POS.x, WELL_POS.z), WELL_POS.z);

  const wellWall = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.76, 0.84, 0.72, 24, 1, true)),
    stoneMat,
  );
  wellWall.position.y = 0.36;
  wellWall.castShadow = true;
  wellWall.receiveShadow = true;

  const wellRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.76, 0.11, 10, 26)), stoneMat);
  wellRim.rotation.x = Math.PI / 2;
  wellRim.position.y = 0.72;
  wellRim.castShadow = true;

  const wellRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c4637,
      map: textures.roofTileMap,
      normalMap: textures.roofTileNormalMap,
      roughnessMap: textures.roofTileRoughnessMap,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e5c64,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
      envMapIntensity: 1.45,
    }),
  );
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = envUniforms.uTime;
    shader.vertexShader = `varying vec2 vWaterUv;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vWaterUv = uv;
      `,
    );
    shader.fragmentShader = `uniform float uTime;\nvarying vec2 vWaterUv;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float rad = length(vWaterUv - vec2(0.5)) * 24.0;
      float ripple = 0.5 + 0.5 * sin(rad * 1.4 - uTime * 2.2) * cos(vWaterUv.x * 18.0 + uTime * 1.4);
      diffuseColor.rgb += vec3(0.05, 0.11, 0.13) * ripple;
      `,
    );
  };
  waterMat.customProgramCacheKey = () => 'well-water-ripple';

  const waterDisk = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.68, 24)),
    waterMat,
  );
  waterDisk.rotation.x = -Math.PI / 2;
  waterDisk.position.y = 0.52;

  const wellPostGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 10));
  for (const px of [-0.66, 0.66]) {
    const post = new THREE.Mesh(wellPostGeo, walnutMat);
    post.position.set(px, 1.38, 0);
    post.castShadow = true;
    wellGroup.add(post);
  }
  const crossbar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.45, 8)), walnutMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 2.02, 0);
  const rope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 6)), walnutMat);
  rope.position.set(0, 1.58, 0);
  const wellBucket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 12)), walnutMat);
  wellBucket.position.set(0, 1.1, 0);
  const wellBucketBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.135, 0.012, 6, 16)), brassMat);
  wellBucketBand.rotation.x = Math.PI / 2;
  wellBucketBand.position.set(0, 1.21, 0);

  const wellRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.14, 0.74, 4)), wellRoofMat);
  wellRoof.position.set(0, 2.42, 0);
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.castShadow = true;

  const wellInteractiveMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 2.4, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  wellInteractiveMesh.position.y = 1.2;
  wellInteractiveMesh.layers.set(3);
  wellInteractiveMesh.userData.stationKind = 'well';

  wellGroup.add(
    wellWall,
    wellRim,
    waterDisk,
    crossbar,
    rope,
    wellBucket,
    wellBucketBand,
    wellRoof,
    wellInteractiveMesh,
  );
  group.add(wellGroup);

  // 4. Flagstone Stepping Stone Pathways (Textured & Natural Irregularity)
  const stonePoints: Array<[number, number, number]> = [];
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    stonePoints.push([
      THREE.MathUtils.lerp(COTTAGE_POS.x, -1.3, t),
      THREE.MathUtils.lerp(COTTAGE_POS.z + 5.7, -0.4, t) + Math.sin(t * Math.PI) * 0.3,
      0.38 + (i % 2) * 0.06,
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    stonePoints.push([
      THREE.MathUtils.lerp(-0.4, SHED_POS.x, t),
      THREE.MathUtils.lerp(-2.2, SHED_POS.z + 2.45, t),
      0.38,
    ]);
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = t < 0.65 ? THREE.MathUtils.lerp(1.2, 5.4, t / 0.65) : 5.4;
    const z =
      t < 0.65
        ? THREE.MathUtils.lerp(-0.2, -1.3, t / 0.65)
        : THREE.MathUtils.lerp(-1.3, -3.6, (t - 0.65) / 0.35);
    stonePoints.push([x, z, 0.35]);
  }
  for (let i = 0; i < 12; i++) {
    const z = 0.7 + i * 0.72;
    stonePoints.push([i % 2 === 0 ? -0.22 : 0.22, z, 0.38]);
  }
  // Flagstone path from Plantation East side to Cattle Pasture Gate
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    stonePoints.push([
      THREE.MathUtils.lerp(5.7, PASTURE_BOUNDS.minX - 0.35, t),
      PASTURE_POS.z + (i % 2 === 0 ? -0.15 : 0.15),
      0.38,
    ]);
  }

  const flagstoneGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.04, 0.075, 9));
  const flagstoneInst = new THREE.InstancedMesh(flagstoneGeo, stoneMat, stonePoints.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  stonePoints.forEach(([sx, sz, rad], idx) => {
    const sy = baseYardHeightAt(sx, sz);
    dummy.position.set(sx, sy + 0.018, sz);
    dummy.rotation.set(0, idx * 0.95, 0);
    dummy.scale.set(rad, 1, rad * 0.84);
    dummy.updateMatrix();
    flagstoneInst.setMatrixAt(idx, dummy.matrix);
    const shade = 0.84 + ((idx * 17) % 10) * 0.025;
    col.setRGB(shade, shade * 0.99, shade * 0.95);
    flagstoneInst.setColorAt(idx, col);
  });
  flagstoneInst.instanceMatrix.needsUpdate = true;
  if (flagstoneInst.instanceColor) flagstoneInst.instanceColor.needsUpdate = true;
  flagstoneInst.receiveShadow = true;
  flagstoneInst.computeBoundingSphere();
  group.add(flagstoneInst);

  // 5. Bogwood Sculptural Centerpiece Inside Wardian Glasshouse
  const bogBaseX = GLASSHOUSE_BOUNDS.centerX - 1.55;
  const bogBaseZ = GLASSHOUSE_BOUNDS.centerZ - 0.35;
  const bogCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bogBaseX - 0.4, groundHeightAt(bogBaseX, bogBaseZ), bogBaseZ + 0.2),
    new THREE.Vector3(bogBaseX, 0.62, bogBaseZ),
    new THREE.Vector3(bogBaseX + 0.55, 1.25, bogBaseZ - 0.15),
    new THREE.Vector3(bogBaseX + 1.05, 1.65, bogBaseZ + 0.1),
  ]);
  const bogGeo = trackGeo(new THREE.TubeGeometry(bogCurve, 22, 0.13, 10, false));
  const bogMesh = new THREE.Mesh(bogGeo, barkMat);
  bogMesh.castShadow = true;
  bogMesh.receiveShadow = true;
  group.add(bogMesh);

  // 6. Realistic Perimeter Rainforest Trees (Tapered trunks, branches & multi-cluster organic canopies)
  const treeCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 104; i++) {
    const angle = (i / 104) * Math.PI * 2 + (i % 3) * 0.08;
    const ring = i % 3;
    const rx = 22.8 + ring * 5.2 + ((i * 19) % 7) * 0.65;
    const rz = 17.6 + ring * 5.0 + ((i * 19) % 7) * 0.65;
    const tx = Math.cos(angle) * rx;
    const tz = Math.sin(angle) * rz;
    if (tz > 11 && tz < 18 && Math.abs(tx) < 4) continue;
    const scale = 0.85 + ((i * 13) % 10) * 0.08;
    treeCoords.push([tx, tz, scale]);
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.34, 3.8, 10));
  trunkGeo.translate(0, 1.9, 0);
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 1.75, 7));
  branchGeo.translate(0, 0.85, 0);
  const crownGeo1 = trackGeo(createOrganicCrownGeo(1.75, 1.1));
  const crownGeo2 = trackGeo(createOrganicCrownGeo(1.3, 3.7));
  const crownGeo3 = trackGeo(createOrganicCrownGeo(1.15, 6.2));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCoords.length);
  const branchInst = new THREE.InstancedMesh(branchGeo, barkMat, treeCoords.length);
  const crownInst1 = new THREE.InstancedMesh(crownGeo1, canopyMat, treeCoords.length);
  const crownInst2 = new THREE.InstancedMesh(crownGeo2, canopyMat, treeCoords.length);
  const crownInst3 = new THREE.InstancedMesh(crownGeo3, canopyMat, treeCoords.length);

  treeCoords.forEach(([tx, tz, sc], idx) => {
    const ty = baseYardHeightAt(tx, tz) - 0.15;
    const yaw = idx * 1.17;
    const hScale = sc * (0.95 + (idx % 4) * 0.12);

    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sc, hScale, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // Side fork bough
    dummy.position.set(tx + Math.cos(yaw) * 0.1, ty + 2.4 * hScale, tz + Math.sin(yaw) * 0.1);
    dummy.rotation.set(0.48, yaw, 0.22);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    branchInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, ty + 3.85 * hScale, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sc * 1.18, sc * 0.86, sc * 1.18);
    dummy.updateMatrix();
    crownInst1.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx + Math.cos(yaw) * 0.72 * sc, ty + 4.45 * hScale, tz + Math.sin(yaw) * 0.72 * sc);
    dummy.scale.set(sc * 0.96, sc * 0.82, sc * 0.96);
    dummy.updateMatrix();
    crownInst2.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx - Math.cos(yaw) * 0.65 * sc, ty + 3.5 * hScale, tz - Math.sin(yaw) * 0.65 * sc);
    dummy.scale.set(sc * 0.92, sc * 0.76, sc * 0.92);
    dummy.updateMatrix();
    crownInst3.setMatrixAt(idx, dummy.matrix);

    const gShift = 0.78 + ((idx * 29) % 100) / 240;
    col.setRGB(0.22 * gShift, 0.44 * gShift, 0.19 * gShift);
    crownInst1.setColorAt(idx, col);
    crownInst2.setColorAt(idx, col.clone().multiplyScalar(1.14));
    crownInst3.setColorAt(idx, col.clone().multiplyScalar(0.9));
  });
  [trunkInst, branchInst, crownInst1, crownInst2, crownInst3].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
  });
  if (crownInst1.instanceColor) crownInst1.instanceColor.needsUpdate = true;
  if (crownInst2.instanceColor) crownInst2.instanceColor.needsUpdate = true;
  if (crownInst3.instanceColor) crownInst3.instanceColor.needsUpdate = true;
  group.add(trunkInst, branchInst, crownInst1, crownInst2, crownInst3);

  // 7. Mossy Yard Boulders & Wind-Swaying Multi-Blade Grass Tufts
  const rockGeo = trackGeo(new THREE.IcosahedronGeometry(0.5, 2));
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    const n = 0.84 + 0.22 * Math.sin(vx * 5.2 + vy * 4.1 + vz * 4.8);
    rPos.setXYZ(i, vx * n, vy * n, vz * n);
  }
  rockGeo.computeVertexNormals();

  const boulderSpots: Array<[number, number, number]> = [
    [-2.8, -2.5, 0.72],
    [2.3, -9.2, 0.92],
    [9.8, -2.4, 0.88],
    [-10.8, 2.6, 1.05],
    [7.8, 10.6, 0.78],
    [-6.8, 7.6, 0.95],
    [7.6, -0.4, 0.68],
  ];
  for (const [bx, bz, bs] of boulderSpots) {
    const by = baseYardHeightAt(bx, bz);
    const rock = new THREE.Mesh(rockGeo, stoneMat);
    rock.position.set(bx, by + 0.14 * bs, bz);
    rock.scale.set(bs * 1.25, bs * 0.7, bs);
    rock.rotation.y = bx * 0.7;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  const grassGeo = trackGeo(createGrassClumpGeometry());
  const tuftCount = 380;
  const tuftInst = new THREE.InstancedMesh(grassGeo, grassBladeMat, tuftCount);
  for (let i = 0; i < tuftCount; i++) {
    const a = i * 2.39996;
    const rad = 1.55 + Math.sqrt((i + 1) / tuftCount) * 16.2;
    const tx = Math.cos(a) * rad + 1.5;
    const tz = Math.sin(a) * rad * 0.78;
    if (!isPlantableSpot(tx, tz) || isInsidePlantationBed(tx, tz) || isInsideGlasshouse(tx, tz)) {
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const ty = groundHeightAt(tx, tz);
    const s = 0.75 + ((i * 17) % 10) * 0.085;
    dummy.position.set(tx, ty - 0.01, tz);
    dummy.rotation.set(0, a * 1.7, 0);
    dummy.scale.set(s * 1.15, s * (0.85 + (i % 3) * 0.2), s * 1.15);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);
    const gs = 0.78 + ((i * 31) % 100) / 260;
    col.setRGB(0.27 * gs, 0.52 * gs, 0.19 * gs);
    tuftInst.setColorAt(i, col);
  }
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  tuftInst.receiveShadow = true;
  tuftInst.computeBoundingSphere();
  group.add(tuftInst);

  return {
    group,
    plantableSurface,
    wellInteractiveMesh,
    updateEnvironment: (elapsed, breezeStrength, rainIntensity) => {
      envUniforms.uTime.value = elapsed;
      envUniforms.uWind.value = breezeStrength;
      // Realistic rain wetness sheen on ground & stones
      groundMat.roughness = THREE.MathUtils.lerp(0.94, 0.44, rainIntensity);
      stoneMat.roughness = THREE.MathUtils.lerp(0.86, 0.34, rainIntensity);
      walnutMat.roughness = THREE.MathUtils.lerp(0.68, 0.36, rainIntensity);
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

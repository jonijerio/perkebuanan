import * as THREE from 'three';

export type PlantParticleKind = 'mature' | 'fertilize';

export interface PlantParticleSystem {
  points: THREE.Points;
  emit: (kind: PlantParticleKind, x: number, y: number, z: number, heightHint?: number) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

const MAX_PARTICLES = 240;

function createSoftBotanicalSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlantParticleSystem(): PlantParticleSystem {
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const velocities = new Float32Array(MAX_PARTICLES * 3);
  const baseColors = new Float32Array(MAX_PARTICLES * 3);
  const ages = new Float32Array(MAX_PARTICLES);
  const lifetimes = new Float32Array(MAX_PARTICLES);
  const swirlSeeds = new Float32Array(MAX_PARTICLES);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    positions[i * 3 + 1] = -80;
    ages[i] = 0;
    lifetimes[i] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);

  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('color', colAttr);
  geometry.computeBoundingSphere();

  const spriteTex = createSoftBotanicalSprite();
  const material = new THREE.PointsMaterial({
    size: 0.11,
    map: spriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'PlantBotanicalParticles';
  points.frustumCulled = false;
  points.renderOrder = 12;

  let cursor = 0;
  let activeCount = 0;

  const spawnOne = (
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    life: number,
    seed: number,
  ) => {
    const idx = cursor;
    cursor = (cursor + 1) % MAX_PARTICLES;

    if (lifetimes[idx] <= 0) {
      activeCount++;
    }

    const i3 = idx * 3;
    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;

    velocities[i3] = vx;
    velocities[i3 + 1] = vy;
    velocities[i3 + 2] = vz;

    baseColors[i3] = r;
    baseColors[i3 + 1] = g;
    baseColors[i3 + 2] = b;

    colors[i3] = 0;
    colors[i3 + 1] = 0;
    colors[i3 + 2] = 0;

    ages[idx] = 0;
    lifetimes[idx] = life;
    swirlSeeds[idx] = seed;
  };

  const emit = (
    kind: PlantParticleKind,
    x: number,
    y: number,
    z: number,
    heightHint = 0.45,
  ) => {
    const count = kind === 'mature' ? 28 : 24;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const radius =
        kind === 'mature'
          ? 0.08 + Math.random() * 0.24
          : 0.1 + Math.random() * 0.26;
      const px = x + Math.cos(angle) * radius;
      const pz = z + Math.sin(angle) * radius;
      const py =
        kind === 'mature'
          ? y + 0.12 + Math.random() * Math.max(0.28, heightHint * 0.9)
          : y + 0.04 + Math.random() * 0.22;

      const radialSpeed = kind === 'mature' ? 0.05 + Math.random() * 0.08 : 0.08 + Math.random() * 0.14;
      const vx = Math.cos(angle) * radialSpeed;
      const vz = Math.sin(angle) * radialSpeed;
      const vy =
        kind === 'mature'
          ? 0.16 + Math.random() * 0.22
          : 0.24 + Math.random() * 0.3;

      let r: number;
      let g: number;
      let b: number;
      if (kind === 'mature') {
        // Soft sunlit gold & luminous spring chartreuse pollen motes
        if (i % 3 === 0) {
          r = 0.72;
          g = 0.96;
          b = 0.56;
        } else {
          r = 1.0;
          g = 0.89;
          b = 0.48;
        }
      } else {
        // Warm organic amber & rich chlorophyll emerald nutrient sparkles
        if (i % 2 === 0) {
          r = 0.95;
          g = 0.72;
          b = 0.3;
        } else {
          r = 0.44;
          g = 0.86;
          b = 0.52;
        }
      }

      const life =
        kind === 'mature'
          ? 1.35 + Math.random() * 0.75
          : 0.95 + Math.random() * 0.55;

      spawnOne(px, py, pz, vx, vy, vz, r, g, b, life, Math.random() * Math.PI * 2);
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  };

  const update = (dt: number, elapsed: number) => {
    if (activeCount <= 0) return;

    let anyUpdated = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const maxL = lifetimes[i];
      if (maxL <= 0) continue;

      anyUpdated = true;
      ages[i] += dt;
      const t = ages[i] / maxL;

      const i3 = i * 3;
      if (t >= 1) {
        lifetimes[i] = 0;
        activeCount = Math.max(0, activeCount - 1);
        positions[i3 + 1] = -80;
        colors[i3] = 0;
        colors[i3 + 1] = 0;
        colors[i3 + 2] = 0;
        continue;
      }

      const swirl = swirlSeeds[i] + elapsed * 2.4;
      const curlX = Math.cos(swirl) * 0.08;
      const curlZ = Math.sin(swirl) * 0.08;

      positions[i3] += (velocities[i3] + curlX) * dt;
      positions[i3 + 1] += velocities[i3 + 1] * dt;
      positions[i3 + 2] += (velocities[i3 + 2] + curlZ) * dt;

      // Gentle upward drag
      velocities[i3] *= Math.max(0, 1 - dt * 1.4);
      velocities[i3 + 1] = Math.max(0.06, velocities[i3 + 1] - dt * 0.08);
      velocities[i3 + 2] *= Math.max(0, 1 - dt * 1.4);

      // Smooth fade-in then fade-out intensity curve
      const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
      colors[i3] = baseColors[i3] * envelope;
      colors[i3 + 1] = baseColors[i3 + 1] * envelope;
      colors[i3 + 2] = baseColors[i3 + 2] * envelope;
    }

    if (anyUpdated) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
    spriteTex.dispose();
  };

  return {
    points,
    emit,
    update,
    dispose,
  };
}

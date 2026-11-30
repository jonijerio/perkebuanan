import * as THREE from 'three';
import type { WeatherSettings } from '../types/terrarium';
import type { ProceduralTextureSet } from './textures';
import { GLASSHOUSE_BOUNDS } from './wardianCase';

export interface AtmosphereHandle {
  update: (
    dt: number,
    elapsed: number,
    timeOfDay: number,
    weather: WeatherSettings,
  ) => { nightFactor: number; dayFactor: number };
  dispose: () => void;
}

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _zenith = new THREE.Color();
const _horizon = new THREE.Color();
const _fogColor = new THREE.Color();
const _keyColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _rimColor = new THREE.Color();
const _overcastColor = new THREE.Color(0x6e7d79);
const _sunDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const SKY_KEYFRAMES = [
  { h: 0, zenith: new THREE.Color(0x060b12), horizon: new THREE.Color(0x101920) },
  { h: 5.5, zenith: new THREE.Color(0x182638), horizon: new THREE.Color(0x525263) },
  { h: 7.2, zenith: new THREE.Color(0x476b87), horizon: new THREE.Color(0xdba07a) },
  { h: 12.0, zenith: new THREE.Color(0x4f84aa), horizon: new THREE.Color(0xcbe0d8) },
  { h: 17.5, zenith: new THREE.Color(0x436687), horizon: new THREE.Color(0xe0a56a) },
  { h: 19.2, zenith: new THREE.Color(0x1d283b), horizon: new THREE.Color(0xa65d49) },
  { h: 21.0, zenith: new THREE.Color(0x09111a), horizon: new THREE.Color(0x142028) },
  { h: 24.0, zenith: new THREE.Color(0x060b12), horizon: new THREE.Color(0x101920) },
];

function sampleSkyColors(hour: number, overcast: number): void {
  const h = ((hour % 24) + 24) % 24;
  let k0 = SKY_KEYFRAMES[0];
  let k1 = SKY_KEYFRAMES[1];
  for (let i = 0; i < SKY_KEYFRAMES.length - 1; i++) {
    if (h >= SKY_KEYFRAMES[i].h && h <= SKY_KEYFRAMES[i + 1].h) {
      k0 = SKY_KEYFRAMES[i];
      k1 = SKY_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.h - k0.h);
  const t = THREE.MathUtils.smoothstep((h - k0.h) / span, 0, 1);

  _zenith.copy(k0.zenith).lerp(k1.zenith, t);
  _horizon.copy(k0.horizon).lerp(k1.horizon, t);

  if (overcast > 0.01) {
    _zenith.lerp(_overcastColor, overcast * 0.48);
    _horizon.lerp(_overcastColor, overcast * 0.38);
  }
}

export function buildAtmosphere(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): AtmosphereHandle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Physical Sky Backdrop Dome with Sun/Moon Disc, Mie Scattering, Volumetric Clouds & Stars
  const skyGeo = new THREE.SphereGeometry(95, 40, 24);
  geometries.push(skyGeo);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x4f84aa) },
      uHorizon: { value: new THREE.Color(0xcbe0d8) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
      uNightFactor: { value: 0.0 },
      uOvercast: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      uniform float uOvercast;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.04 + vec2(17.3, 9.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        float t = smoothstep(-0.08, 0.62, h);
        vec3 col = mix(uHorizon, uZenith, t);

        // Solar Mie glow & disc
        float sunCos = max(0.0, dot(dir, normalize(uSunDir)));
        float sunHalo = pow(sunCos, 6.0) * (0.28 + (1.0 - uNightFactor) * 0.25) * (1.0 - uOvercast * 0.7);
        float sunDisc = smoothstep(0.9985, 0.9996, sunCos) * (1.0 - uOvercast * 0.85);
        vec3 sunGlowCol = mix(vec3(1.0, 0.78, 0.52), vec3(0.75, 0.85, 1.0), uNightFactor);
        col += sunGlowCol * sunHalo + sunGlowCol * sunDisc * (1.8 - uNightFactor * 0.9);

        // Drifting layered clouds above horizon
        if (h > 0.02) {
          vec2 cloudUv = dir.xz / (h + 0.16) * 1.15 + vec2(uTime * 0.011, uTime * 0.004);
          float c = fbm(cloudUv);
          float coverage = mix(0.52, 0.34, uOvercast);
          float cloudAlpha = smoothstep(coverage, coverage + 0.26, c) * smoothstep(0.02, 0.22, h) * 0.72;
          vec3 cloudLit = mix(vec3(0.96, 0.96, 0.94), uHorizon * 1.15, 0.38);
          cloudLit = mix(cloudLit, vec3(0.18, 0.22, 0.28), uNightFactor * 0.82);
          cloudLit += sunGlowCol * pow(sunCos, 4.0) * 0.35;
          col = mix(col, cloudLit, cloudAlpha);
        }

        // Subtle starfield at night
        if (uNightFactor > 0.15 && h > 0.08) {
          vec2 starGrid = floor(dir.xz / (h + 0.35) * 165.0);
          float starSeed = hash21(starGrid);
          if (starSeed > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + starSeed * 90.0);
            float starVis = uNightFactor * smoothstep(0.08, 0.35, h) * (1.0 - uOvercast * 0.9);
            col += vec3(0.85, 0.92, 1.0) * twinkle * starVis * 0.75;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  materials.push(skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Horizon-matched atmospheric haze
  const fog = new THREE.FogExp2(0xcbe0d8, 0.0125);
  scene.fog = fog;

  // 2. Estate Three-Point Lighting Rig
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
  keyLight.position.set(14, 20, 12);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2.0;
  keyLight.shadow.camera.far = 68.0;
  const d = 25.0;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.024;
  keyLight.shadow.radius = 2.6;
  keyLight.target.position.set(2.0, 0.5, 0.5);
  scene.add(keyLight);
  scene.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight(0x9bcce0, 0x2f3e27, 0.92);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xbbe0f2, 0.62);
  rimLight.position.set(-14, 11, -14);
  scene.add(rimLight);

  // 3. Estate-Wide Rain Particle System (InstancedMesh)
  const rainCount = 620;
  const rainGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.38, 4);
  geometries.push(rainGeo);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xd8eef7,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  materials.push(rainMat);
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  rainMesh.renderOrder = 7;

  const rainState = new Float32Array(rainCount * 4);
  for (let i = 0; i < rainCount; i++) {
    rainState[i * 4 + 0] = (Math.random() - 0.5) * 44;
    rainState[i * 4 + 1] = 0.2 + Math.random() * 11.5;
    rainState[i * 4 + 2] = (Math.random() - 0.5) * 34;
    rainState[i * 4 + 3] = 8.8 + Math.random() * 4.5;
  }
  scene.add(rainMesh);

  // 4. Estate & Glasshouse Mist System
  const mistCount = 52;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistSeeds = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) {
    if (i < 16) {
      mistPositions[i * 3 + 0] = GLASSHOUSE_BOUNDS.centerX + (Math.random() - 0.5) * 5.2;
      mistPositions[i * 3 + 1] = 0.6 + Math.random() * 1.8;
      mistPositions[i * 3 + 2] = GLASSHOUSE_BOUNDS.centerZ + (Math.random() - 0.5) * 3.8;
    } else {
      mistPositions[i * 3 + 0] = (Math.random() - 0.5) * 26;
      mistPositions[i * 3 + 1] = 0.6 + Math.random() * 2.4;
      mistPositions[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    mistSeeds[i] = Math.random() * Math.PI * 2;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  geometries.push(mistGeo);
  const mistMat = new THREE.PointsMaterial({
    color: 0xeaf4f0,
    map: textures.softGlowMap,
    size: 2.6,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  materials.push(mistMat);
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  mistPoints.renderOrder = 4;
  scene.add(mistPoints);

  // 5. Nocturnal Fireflies across Glasshouse & Plantation
  const fireflyCount = 46;
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyPhases = new Float32Array(fireflyCount);
  for (let i = 0; i < fireflyCount; i++) {
    const inGlasshouse = i < 16;
    const bx = inGlasshouse
      ? GLASSHOUSE_BOUNDS.centerX + (Math.random() - 0.5) * 5.0
      : (Math.random() - 0.5) * 18;
    const by = 0.45 + Math.random() * 1.95;
    const bz = inGlasshouse
      ? GLASSHOUSE_BOUNDS.centerZ + (Math.random() - 0.5) * 3.6
      : -5 + Math.random() * 15;
    fireflyBase[i * 3 + 0] = bx;
    fireflyBase[i * 3 + 1] = by;
    fireflyBase[i * 3 + 2] = bz;
    fireflyPos[i * 3 + 0] = bx;
    fireflyPos[i * 3 + 1] = by;
    fireflyPos[i * 3 + 2] = bz;
    fireflyPhases[i] = Math.random() * Math.PI * 2;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  geometries.push(fireflyGeo);
  const fireflyMat = new THREE.PointsMaterial({
    color: 0xffe484,
    map: textures.softGlowMap,
    size: 0.17,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(fireflyMat);
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.renderOrder = 4;
  scene.add(fireflies);

  return {
    update: (dt, elapsed, timeOfDay, weather) => {
      const hour = ((timeOfDay % 24) + 24) % 24;
      const overcast = THREE.MathUtils.clamp(
        weather.rainIntensity * 0.65 + weather.mistDensity * 0.35,
        0,
        1,
      );

      const sunAngle = ((hour - 6) / 24) * Math.PI * 2;
      const sunElev = Math.sin(sunAngle);
      const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.18, 0.28);
      const nightFactor = 1.0 - dayFactor;
      const goldenFactor = Math.exp(-Math.pow((sunElev - 0.08) * 5.2, 2));

      const activeAngle = dayFactor >= 0.4 ? sunAngle : sunAngle + Math.PI;
      const activeElev = Math.max(0.26, Math.abs(Math.sin(activeAngle)));
      const orbitX = Math.cos(activeAngle) * 18.0;
      const orbitY = 4.6 + activeElev * 18.0;
      const orbitZ = 10.0 + Math.sin(activeAngle * 0.5) * 6.0;
      keyLight.position.set(orbitX, orbitY, orbitZ);
      _sunDir.set(orbitX, orbitY, orbitZ).normalize();

      // Update Physical Sky & Horizon Fog
      sampleSkyColors(hour, overcast);
      skyMat.uniforms.uZenith.value.copy(_zenith);
      skyMat.uniforms.uHorizon.value.copy(_horizon);
      skyMat.uniforms.uSunDir.value.copy(_sunDir);
      skyMat.uniforms.uNightFactor.value = nightFactor;
      skyMat.uniforms.uOvercast.value = overcast;
      skyMat.uniforms.uTime.value = elapsed;

      _fogColor.copy(_horizon);
      fog.color.copy(_fogColor);
      fog.density = 0.012 + overcast * 0.011;

      _keyColor
        .setHex(0x88b2e8)
        .lerp(_overcastColor.setHex(0xfff1d8), dayFactor)
        .lerp(_fogColor.setHex(0xffa766), goldenFactor * 0.72);
      keyLight.color.copy(_keyColor);
      keyLight.intensity = THREE.MathUtils.lerp(0.88, 2.7, dayFactor) * (1 - overcast * 0.28);

      _hemiSky.setHex(0x284161).lerp(_overcastColor.setHex(0x9ed3e6), dayFactor);
      _hemiGround.setHex(0x161d17).lerp(_overcastColor.setHex(0x3a4f2f), dayFactor);
      hemiLight.color.copy(_hemiSky);
      hemiLight.groundColor.copy(_hemiGround);
      hemiLight.intensity = THREE.MathUtils.lerp(0.55, 1.08, dayFactor);

      _rimColor.setHex(0x527aa6).lerp(_overcastColor.setHex(0xd6eef7), dayFactor);
      rimLight.color.copy(_rimColor);
      rimLight.intensity = THREE.MathUtils.lerp(0.42, 0.76, dayFactor);

      // Update Rain
      const rainVis = weather.rainIntensity;
      rainMesh.visible = rainVis > 0.01;
      if (rainMesh.visible) {
        rainMat.opacity = rainVis * 0.44;
        const tilt = weather.breezeStrength * 0.22;
        const activeCount = Math.floor(rainCount * (0.2 + rainVis * 0.8));
        for (let i = 0; i < rainCount; i++) {
          if (i >= activeCount) {
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            rainMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const idx = i * 4;
          rainState[idx + 1] -= rainState[idx + 3] * (0.8 + rainVis * 0.6) * dt;
          rainState[idx + 0] += weather.breezeStrength * 1.8 * dt;
          if (rainState[idx + 1] < 0.1) {
            rainState[idx + 1] = 10.5 + Math.random() * 2.5;
            rainState[idx + 0] = (Math.random() - 0.5) * 32;
          }
          _dummy.position.set(rainState[idx + 0], rainState[idx + 1], rainState[idx + 2]);
          _dummy.rotation.set(0, 0, -tilt);
          _dummy.scale.set(1, 0.75 + rainVis * 0.55, 1);
          _dummy.updateMatrix();
          rainMesh.setMatrixAt(i, _dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Update Mist
      mistPoints.visible = weather.mistDensity > 0.01;
      if (mistPoints.visible) {
        mistMat.opacity = weather.mistDensity * 0.2;
        const mPos = mistGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < mistCount; i++) {
          const seed = mistSeeds[i];
          let x = mPos.getX(i) + (0.08 + weather.breezeStrength * 0.45) * Math.sin(elapsed * 0.3 + seed) * dt;
          const y = mPos.getY(i) + Math.sin(elapsed * 0.45 + seed) * 0.06 * dt;
          const z = mPos.getZ(i) + Math.cos(elapsed * 0.28 + seed) * 0.06 * dt;
          if (x > 14) x = -14;
          if (x < -14) x = 14;
          mPos.setXYZ(i, x, THREE.MathUtils.clamp(y, 0.4, 3.2), THREE.MathUtils.clamp(z, -12, 12));
        }
        mPos.needsUpdate = true;
      }

      // Update Nocturnal Fireflies
      fireflies.visible = nightFactor > 0.12;
      if (fireflies.visible) {
        fireflyMat.opacity =
          nightFactor * (0.62 + 0.35 * Math.sin(elapsed * 1.9)) * (1 - weather.rainIntensity * 0.55);
        const fPos = fireflyGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fireflyCount; i++) {
          const p = fireflyPhases[i];
          const bx = fireflyBase[i * 3 + 0];
          const by = fireflyBase[i * 3 + 1];
          const bz = fireflyBase[i * 3 + 2];
          fPos.setXYZ(
            i,
            bx + Math.sin(elapsed * 0.75 + p) * 0.28,
            by + Math.sin(elapsed * 1.15 + p * 1.7) * 0.18,
            bz + Math.cos(elapsed * 0.68 + p * 1.3) * 0.28,
          );
        }
        fPos.needsUpdate = true;
      }

      return { nightFactor, dayFactor };
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

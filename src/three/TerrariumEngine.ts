import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type {
  AvatarCustomization,
  CameraPreset,
  FloraSpecies,
  InspectedSpecimen,
  InventoryState,
  SpecimenHealthStatus,
  TerrariumTelemetry,
  ToolMode,
  WeatherSettings,
} from '../types/terrarium';
import { buildAtmosphere } from './atmosphere';
import { buildBotanistCottage } from './cottage';
import { createFloraFactory, type FloraSpecimenInstance } from './flora';
import { buildHumanPlayer, type EquippedToolVisual } from './humanPlayer';
import {
  buildCattleFarm,
  PASTURE_POS,
  type CattleStationKind,
  type CowAgent,
} from './cattleFarm';
import { createPlantParticleSystem } from './plantParticles';
import {
  buildTerrain,
  clampPlayerAndCheckZone,
  COTTAGE_POS,
  getCottageBaseY,
  getPastureBaseY,
  getShedBaseY,
  groundHeightAt,
  groundNormalAt,
  isPlantableSpot,
  WELL_POS,
} from './terrain';
import { createProceduralTextures } from './textures';
import { buildToolShed, SHED_POS, type ShedStationKind } from './toolShed';
import { buildWardianCase, GLASSHOUSE_BOUNDS } from './wardianCase';

export interface TerrariumEngineCallbacks {
  onTelemetryChange: (telemetry: TerrariumTelemetry) => void;
  onInspectChange?: (specimen: InspectedSpecimen | null) => void;
  onToolSync?: (mode: ToolMode) => void;
  onCameraSync?: (preset: CameraPreset) => void;
  onTimeTick?: (nextHour: number) => void;
  onContextLostChange?: (lost: boolean) => void;
}

export interface TerrariumEngineState {
  toolMode: ToolMode;
  timeOfDay: number;
  autoCycle: boolean;
  weather: WeatherSettings;
  avatar?: AvatarCustomization;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  follow: { pos: [0, 5.1, 8.2], target: [0, 1.52, 1.4] },
  'first-person': { pos: [0, 1.55, 1.75], target: [0, 1.52, 1.4] },
  overview: { pos: [1.8, 16.8, 21.2], target: [1.8, 0.8, -0.2] },
  conservatory: { pos: [5.4, 3.6, 3.4], target: [5.4, 1.25, -3.6] },
  plantation: { pos: [-5.8, 5.2, 10.6], target: [0, 0.5, 5.2] },
  pasture: { pos: [7.6, 5.0, 9.4], target: [13.8, 1.0, 5.0] },
};

const GH_CX = GLASSHOUSE_BOUNDS.centerX;
const GH_CZ = GLASSHOUSE_BOUNDS.centerZ;

const INITIAL_FLORA_LAYOUT: Array<{ species: FloraSpecies; x: number; z: number; seed: number }> = [
  { species: 'orchid', x: GH_CX - 1.65, z: GH_CZ + 0.85, seed: 101 },
  { species: 'orchid', x: GH_CX + 1.55, z: GH_CZ + 0.65, seed: 204 },
  { species: 'orchid', x: GH_CX - 1.25, z: GH_CZ - 1.15, seed: 309 },
  { species: 'orchid', x: GH_CX + 1.35, z: GH_CZ - 1.1, seed: 355 },
  { species: 'monstera', x: GH_CX + 2.1, z: GH_CZ - 1.25, seed: 412 },
  { species: 'monstera', x: GH_CX - 2.15, z: GH_CZ - 0.85, seed: 517 },
  { species: 'fern', x: GH_CX - 2.1, z: GH_CZ + 1.15, seed: 622 },
  { species: 'fern', x: GH_CX + 2.05, z: GH_CZ + 1.15, seed: 731 },
  { species: 'vine', x: GH_CX - 1.55, z: GH_CZ - 0.35, seed: 1063 },
  { species: 'vine', x: GH_CX + 0.45, z: GH_CZ - 1.4, seed: 1175 },

  { species: 'orchid', x: -3.2, z: 3.8, seed: 1301 },
  { species: 'fern', x: -4.2, z: 4.1, seed: 1405 },
  { species: 'monstera', x: -2.2, z: 3.4, seed: 1509 },
  { species: 'vine', x: 3.3, z: 3.8, seed: 1612 },
  { species: 'orchid', x: 2.3, z: 4.1, seed: 1718 },
  { species: 'fern', x: 4.3, z: 3.5, seed: 1824 },
  { species: 'monstera', x: -3.4, z: 6.9, seed: 1931 },
  { species: 'fern', x: -2.1, z: 7.2, seed: 2044 },
  { species: 'orchid', x: 3.2, z: 7.0, seed: 2152 },
  { species: 'vine', x: 4.2, z: 6.7, seed: 2268 },
];

type StationTargetKind = ShedStationKind | 'well' | CattleStationKind;

type PendingAction =
  | { kind: 'plant'; species: FloraSpecies; x: number; z: number }
  | { kind: 'hoe'; x: number; z: number }
  | { kind: 'water' | 'bucket' | 'fertilize' | 'prune'; targetId: string }
  | { kind: 'station'; station: StationTargetKind; cowId?: string };

// Pre-allocated scratch math objects (Zero GC in render loop)
const _pointerNdc = new THREE.Vector2();
const _upVec = new THREE.Vector3(0, 1, 0);
const _normalVec = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _actionTargetPos = new THREE.Vector3();
const _stationPos = new THREE.Vector3();

const SPECIES_LABELS: Record<FloraSpecies, string> = {
  orchid: 'Phalaenopsis Orchid',
  fern: 'Tropical Sword Fern',
  monstera: 'Monstera Deliciosa',
  vine: 'Climbing Philodendron',
};

function computeHealthStatus(maturity: number, hydration: number): SpecimenHealthStatus {
  if (maturity < 0.3) return 'Acclimating';
  if (hydration < 0.34) return 'Thirsty';
  if (hydration >= 0.62 && maturity >= 0.6) return 'Thriving';
  return 'Healthy';
}

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class TerrariumEngine {
  private container: HTMLElement;
  private callbacks: TerrariumEngineCallbacks;
  private state: TerrariumEngineState;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private composerRenderTarget: THREE.WebGLRenderTarget | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTarget: THREE.WebGLRenderTarget;

  private textures: ReturnType<typeof createProceduralTextures>;
  private wardianCase: ReturnType<typeof buildWardianCase>;
  private cottage: ReturnType<typeof buildBotanistCottage>;
  private toolShed: ReturnType<typeof buildToolShed>;
  private cattleFarm: ReturnType<typeof buildCattleFarm>;
  private terrain: ReturnType<typeof buildTerrain>;
  private floraFactory: ReturnType<typeof createFloraFactory>;
  private plantParticles: ReturnType<typeof createPlantParticleSystem>;
  private atmosphere: ReturnType<typeof buildAtmosphere>;
  private humanPlayer: ReturnType<typeof buildHumanPlayer>;

  private troughWaterRatio = 0.72;
  private feedTroughRatio = 0.82;

  private floraGroup = new THREE.Group();
  private tilledGroup = new THREE.Group();
  private tilledPlots: Array<{ x: number; z: number; mesh: THREE.Mesh }> = [];
  private tilledGeo: THREE.CylinderGeometry;
  private tilledMat: THREE.MeshStandardMaterial;

  private specimens: FloraSpecimenInstance[] = [];
  private nextId = 1;

  private inventory: InventoryState = {
    bucketWater: 3,
    maxBucketWater: 5,
    fertilizerCount: 5,
    maxFertilizer: 8,
    fertilizerDurability: 100,
    maxFertilizerDurability: 100,
    hoeDurability: 100,
    maxHoeDurability: 100,
    milkCount: 0,
    maxMilk: 12,
    cattleFeedCount: 6,
    maxCattleFeed: 8,
    seeds: {
      orchid: 6,
      fern: 6,
      monstera: 5,
      vine: 5,
    },
    hasHoe: true,
    hasBucket: true,
  };

  private playerPos = { x: 0, z: 1.4 };
  private playerJumpOffset = 0;
  private playerVerticalVel = 0;
  private currentZone = 'Estate Courtyard';
  private nearbyPrompt: string | null = null;
  private activeCameraPreset: CameraPreset = 'follow';
  private shiftLock = false;
  private isFirstPerson = false;

  private keysPressed = new Set<string>();
  private walkTarget: { x: number; z: number } | null = null;
  private pendingAction: PendingAction | null = null;

  private raycaster = new THREE.Raycaster();
  private reticleGroup: THREE.Group;
  private reticleRingMat: THREE.MeshBasicMaterial;
  private hoveredSpecimenTarget: FloraSpecimenInstance | null = null;
  private hoveredStationLabel: string | null = null;
  private selectedInspectTarget: FloraSpecimenInstance | null = null;
  private lastEmittedInspect = {
    id: '',
    x: -9999,
    y: -9999,
    maturity: -1,
    hydration: -1,
    health: '' as string,
    visible: false,
  };
  private lastRaycastMs = 0;

  private pointerDownPos = { x: 0, y: 0 };
  private cameraTransitionActive = false;

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedTime = 0;
  private contextLost = false;

  constructor(
    container: HTMLElement,
    initialState: TerrariumEngineState,
    callbacks: TerrariumEngineCallbacks,
  ) {
    this.container = container;
    this.state = { ...initialState, weather: { ...initialState.weather } };
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.08, 160);
    this.camera.position.set(...CAMERA_PRESETS.follow.pos);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Roblox-style OrbitControls: zoom right into First-Person (0.25m) or out to aerial, Left & Right drag orbit
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.follow.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.085;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.25;
    this.controls.maxDistance = 29.0;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.atmosphere = buildAtmosphere(this.scene, this.textures, this.isSoftwareGl);
    this.wardianCase = buildWardianCase(this.textures, this.isSoftwareGl);
    this.cottage = buildBotanistCottage(
      this.textures,
      COTTAGE_POS.x,
      getCottageBaseY(),
      COTTAGE_POS.z,
    );
    this.toolShed = buildToolShed(
      this.textures,
      SHED_POS.x,
      getShedBaseY(),
      SHED_POS.z,
    );
    this.cattleFarm = buildCattleFarm(
      this.textures,
      PASTURE_POS.x,
      getPastureBaseY(),
      PASTURE_POS.z,
    );
    this.cattleFarm.setTroughWaterLevel(this.troughWaterRatio);
    this.cattleFarm.setFeedTroughLevel(this.feedTroughRatio);
    this.terrain = buildTerrain(this.textures);
    this.floraFactory = createFloraFactory(this.textures);
    this.plantParticles = createPlantParticleSystem();
    this.humanPlayer = buildHumanPlayer(initialState.avatar, this.textures);
    this.humanPlayer.setBucketHasWater(this.inventory.bucketWater > 0);
    this.humanPlayer.group.position.set(
      this.playerPos.x,
      groundHeightAt(this.playerPos.x, this.playerPos.z),
      this.playerPos.z,
    );
    this.humanPlayer.group.rotation.y = Math.PI;

    // Shared tilled soil mound resources
    this.tilledGeo = new THREE.CylinderGeometry(0.42, 0.54, 0.08, 14);
    this.tilledMat = new THREE.MeshStandardMaterial({
      color: 0x342215,
      normalMap: this.textures.mossNormalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.96,
      metalness: 0.0,
    });

    this.scene.add(this.wardianCase.group);
    this.scene.add(this.cottage.group);
    this.scene.add(this.toolShed.group);
    this.scene.add(this.cattleFarm.group);
    this.scene.add(this.terrain.group);
    this.scene.add(this.tilledGroup);
    this.scene.add(this.floraGroup);
    this.scene.add(this.plantParticles.points);
    this.scene.add(this.humanPlayer.group);

    // Reticle Ring
    this.reticleGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.18, 0.23, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.reticleRingMat = new THREE.MeshBasicMaterial({
      color: 0x62c48a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, this.reticleRingMat);
    const dotGeo = new THREE.CircleGeometry(0.04, 16);
    dotGeo.rotateX(-Math.PI / 2);
    const dotMesh = new THREE.Mesh(dotGeo, this.reticleRingMat);
    this.reticleGroup.add(ringMesh, dotMesh);
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);

    this.populateInitialFlora();

    if (!this.isSoftwareGl) {
      const pr = this.renderer.getPixelRatio();
      this.composerRenderTarget = new THREE.WebGLRenderTarget(width * pr, height * pr, {
        type: THREE.HalfFloatType,
        samples: 4,
      });
      this.composer = new EffectComposer(this.renderer, this.composerRenderTarget);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.18,
        0.45,
        0.94,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.updateNearbyPrompt();
    this.startLoop();
  }

  private populateInitialFlora(): void {
    for (const item of INITIAL_FLORA_LAYOUT) {
      this.spawnSpecimen(item.species, item.x, item.z, item.seed, false);
    }
    this.emitTelemetry('Estate siap · WASD jalan · Space lompat · Drag putar POV');
  }

  private spawnSpecimen(
    species: FloraSpecies,
    x: number,
    z: number,
    seed: number,
    animateSpawn: boolean,
  ): void {
    const y = groundHeightAt(x, z);
    const id = `specimen-${this.nextId++}`;
    const instance = this.floraFactory.createSpecimen(id, species, x, y, z, seed, animateSpawn);
    // Tilled soil boosts initial maturity & hydration
    const onTilled = this.tilledPlots.some((p) => Math.hypot(p.x - x, p.z - z) < 0.6);
    if (onTilled) {
      instance.hydration = 0.92;
      instance.maturity = Math.min(1, instance.maturity + 0.14);
    }
    this.floraGroup.add(instance.group);
    this.specimens.push(instance);
  }

  private removeSpecimenInstance(instance: FloraSpecimenInstance): void {
    this.floraGroup.remove(instance.group);
    const perInstanceGeos = instance.group.userData.instanceGeos as THREE.BufferGeometry[] | undefined;
    perInstanceGeos?.forEach((g) => g.dispose());
    this.specimens = this.specimens.filter((s) => s.id !== instance.id);
    if (this.hoveredSpecimenTarget?.id === instance.id) {
      this.hoveredSpecimenTarget = null;
      this.floraFactory.setHighlight(null);
    }
    if (this.selectedInspectTarget?.id === instance.id) {
      this.clearInspectedSpecimen();
    }
  }

  private getStationPosition(
    station: StationTargetKind,
    out = new THREE.Vector3(),
    cowId?: string,
  ): THREE.Vector3 {
    if (station === 'well') {
      return out.set(WELL_POS.x, groundHeightAt(WELL_POS.x, WELL_POS.z), WELL_POS.z);
    }
    if (station === 'feed' || station === 'trough' || station === 'milk') {
      return this.cattleFarm.getStationWorldPos(station, out);
    }
    if (station === 'cow') {
      const cow =
        (cowId ? this.cattleFarm.cows.find((c) => c.id === cowId) : undefined) ??
        this.cattleFarm.cows[0];
      return out.set(
        PASTURE_POS.x + cow.lx,
        getPastureBaseY(),
        PASTURE_POS.z + cow.lz,
      );
    }
    return this.toolShed.getStationWorldPos(station, out);
  }

  private findNearestCow(maxDist: number): CowAgent | null {
    let best: CowAgent | null = null;
    let bestD = maxDist;
    for (const cow of this.cattleFarm.cows) {
      const wx = PASTURE_POS.x + cow.lx;
      const wz = PASTURE_POS.z + cow.lz;
      const d = Math.hypot(this.playerPos.x - wx, this.playerPos.z - wz);
      if (d <= bestD) {
        bestD = d;
        best = cow;
      }
    }
    return best;
  }

  private findNearbyStation(): { station: StationTargetKind; cowId?: string } | null {
    const wellDist = Math.hypot(this.playerPos.x - WELL_POS.x, this.playerPos.z - WELL_POS.z);
    if (wellDist <= 2.35) return { station: 'well' };

    for (const kind of ['hoe', 'fertilizer', 'bucket'] as ShedStationKind[]) {
      this.toolShed.getStationWorldPos(kind, _stationPos);
      if (Math.hypot(this.playerPos.x - _stationPos.x, this.playerPos.z - _stationPos.z) <= 2.1) {
        return { station: kind };
      }
    }

    for (const kind of ['feed', 'trough', 'milk'] as const) {
      this.cattleFarm.getStationWorldPos(kind, _stationPos);
      if (Math.hypot(this.playerPos.x - _stationPos.x, this.playerPos.z - _stationPos.z) <= 2.35) {
        return { station: kind };
      }
    }

    const nearCow = this.findNearestCow(2.45);
    if (nearCow) {
      return { station: 'cow', cowId: nearCow.id };
    }
    return null;
  }

  private updateNearbyPrompt(): boolean {
    const near = this.findNearbyStation();
    let nextPrompt: string | null = null;
    if (near?.station === 'well') {
      nextPrompt = `Tekan E · Ambil Air di Sumur (${this.inventory.bucketWater}/${this.inventory.maxBucketWater})`;
    } else if (near?.station === 'fertilizer') {
      nextPrompt = `Tekan E · Isi Pupuk (${this.inventory.fertilizerCount}/${this.inventory.maxFertilizer}), Pakan Jerami & Benih`;
    } else if (near?.station === 'hoe') {
      nextPrompt = `Tekan E · Asah & Ambil Cangkul (${this.inventory.hoeDurability}%) di Gudang`;
    } else if (near?.station === 'bucket') {
      nextPrompt = 'Tekan E · Ambil Ember dari Rak Gudang';
    } else if (near?.station === 'feed') {
      nextPrompt = `Tekan E · Isi Jerami Pakan Sapi (${this.inventory.cattleFeedCount}/${this.inventory.maxCattleFeed})`;
    } else if (near?.station === 'trough') {
      nextPrompt = `Tekan E · Tuang Air Minum Sapi (Ember ${this.inventory.bucketWater}/${this.inventory.maxBucketWater})`;
    } else if (near?.station === 'milk') {
      nextPrompt =
        this.state.toolMode === 'bucket'
          ? `Tekan E · Perah & Kumpulkan Susu pakai Ember (${this.inventory.milkCount}/${this.inventory.maxMilk})`
          : `Tekan E · Siapkan Ember Susu (${this.inventory.milkCount}/${this.inventory.maxMilk} botol)`;
    } else if (near?.station === 'cow') {
      const cow = this.cattleFarm.cows.find((c) => c.id === near.cowId);
      if (cow) {
        const milkPct = Math.round(cow.milkReady * 100);
        if (cow.milkReady >= 0.7) {
          nextPrompt =
            this.state.toolMode === 'bucket'
              ? `Tekan E / Klik · Perah Susu ${cow.name} pakai Ember (Siap ${milkPct}%)`
              : `Pilih alat Ember (atau klik Pos Susu) untuk memerah ${cow.name} (${milkPct}%)`;
        } else {
          nextPrompt = `Tekan E · Rawat & Beri Makan ${cow.name} (Susu ${milkPct}%)`;
        }
      }
    }
    if (nextPrompt !== this.nearbyPrompt) {
      this.nearbyPrompt = nextPrompt;
      return true;
    }
    return false;
  }

  private interactWithStation(station: StationTargetKind, cowId?: string): void {
    this.getStationPosition(station, _actionTargetPos, cowId);
    if (station !== 'cow' && station !== 'milk') {
      this.humanPlayer.triggerAction('fetch', _actionTargetPos);
    }

    if (station === 'well') {
      this.inventory.bucketWater = this.inventory.maxBucketWater;
      this.humanPlayer.setBucketContents('water');
      this.state.toolMode = 'bucket';
      this.callbacks.onToolSync?.('bucket');
      this.updateNearbyPrompt();
      this.emitTelemetry(`Ember terisi penuh (${this.inventory.bucketWater}/${this.inventory.maxBucketWater})`);
    } else if (station === 'fertilizer') {
      this.inventory.fertilizerCount = this.inventory.maxFertilizer;
      this.inventory.fertilizerDurability = this.inventory.maxFertilizerDurability;
      this.inventory.cattleFeedCount = this.inventory.maxCattleFeed;
      for (const sp of ['orchid', 'fern', 'monstera', 'vine'] as FloraSpecies[]) {
        this.inventory.seeds[sp] = Math.max(this.inventory.seeds[sp], 5);
      }
      this.state.toolMode = 'fertilize';
      this.callbacks.onToolSync?.('fertilize');
      this.updateNearbyPrompt();
      this.emitTelemetry(
        `Pupuk (${this.inventory.fertilizerCount}/${this.inventory.maxFertilizer}), jerami pakan (${this.inventory.cattleFeedCount}) & benih terisi`,
      );
    } else if (station === 'hoe') {
      this.inventory.hasHoe = true;
      this.inventory.hoeDurability = this.inventory.maxHoeDurability;
      this.state.toolMode = 'hoe';
      this.callbacks.onToolSync?.('hoe');
      this.updateNearbyPrompt();
      this.emitTelemetry('Cangkul diasah & diambil dari Rak Gudang (Ketahanan 100%)');
    } else if (station === 'bucket') {
      this.inventory.hasBucket = true;
      this.humanPlayer.setBucketContents(this.inventory.bucketWater > 0 ? 'water' : 'empty');
      this.state.toolMode = 'bucket';
      this.callbacks.onToolSync?.('bucket');
      this.updateNearbyPrompt();
      this.emitTelemetry('Mengambil Ember dari Gudang Peralatan');
    } else if (station === 'feed') {
      if (this.inventory.cattleFeedCount <= 0) {
        this.emitTelemetry('Pakan jerami habis! Ambil stok jerami di Gudang Peralatan Kebun (E)');
        return;
      }
      this.inventory.cattleFeedCount = Math.max(0, this.inventory.cattleFeedCount - 1);
      this.feedTroughRatio = 1.0;
      this.cattleFarm.setFeedTroughLevel(this.feedTroughRatio);
      for (const cow of this.cattleFarm.cows) {
        cow.hunger = Math.min(1, cow.hunger + 0.42);
        cow.milkReady = Math.min(1, cow.milkReady + 0.08);
      }
      const gainedCompost = this.inventory.fertilizerCount < this.inventory.maxFertilizer;
      if (gainedCompost) {
        this.inventory.fertilizerCount = Math.min(
          this.inventory.maxFertilizer,
          this.inventory.fertilizerCount + 1,
        );
      }
      this.updateNearbyPrompt();
      this.emitTelemetry(
        `Palung jerami diisi! Sapi makan lahap${gainedCompost ? ' (+1 Pupuk kompos kandang)' : ''}`,
      );
    } else if (station === 'trough') {
      if (this.inventory.bucketWater <= 0) {
        this.emitTelemetry('Ember kosong! Ambil air dulu di Sumur Batu (E)');
        return;
      }
      this.inventory.bucketWater = Math.max(0, this.inventory.bucketWater - 1);
      this.humanPlayer.setBucketContents(this.inventory.bucketWater > 0 ? 'water' : 'empty');
      this.troughWaterRatio = 1.0;
      this.cattleFarm.setTroughWaterLevel(this.troughWaterRatio);
      for (const cow of this.cattleFarm.cows) {
        cow.hydration = Math.min(1, cow.hydration + 0.48);
        cow.milkReady = Math.min(1, cow.milkReady + 0.06);
      }
      this.updateNearbyPrompt();
      this.emitTelemetry(
        `Palung minum sapi terisi segar (Sisa air ember: ${this.inventory.bucketWater})`,
      );
    } else if (station === 'milk' || station === 'cow') {
      const targetCow =
        (cowId ? this.cattleFarm.cows.find((c) => c.id === cowId) : undefined) ??
        [...this.cattleFarm.cows].sort((a, b) => b.milkReady - a.milkReady)[0];

      if (!targetCow) return;

      // Clicking Milk Stand when not holding Bucket equips the Bucket first
      if (station === 'milk' && this.state.toolMode !== 'bucket') {
        this.humanPlayer.triggerAction('fetch', _actionTargetPos);
        this.inventory.hasBucket = true;
        this.state.toolMode = 'bucket';
        this.callbacks.onToolSync?.('bucket');
        this.updateNearbyPrompt();
        this.emitTelemetry(
          'Ember disiapkan! Klik sapi yang siap atau gunakan Ember di kandang untuk memerah susu',
        );
        return;
      }

      if (targetCow.milkReady >= 0.7) {
        if (this.state.toolMode !== 'bucket') {
          this.humanPlayer.triggerAction('fetch', _actionTargetPos);
          this.emitTelemetry(
            `Gunakan alat Ember untuk memerah susu ${targetCow.name} (Siap ${Math.round(targetCow.milkReady * 100)}%)`,
          );
          return;
        }
        if (this.inventory.milkCount >= this.inventory.maxMilk) {
          this.humanPlayer.triggerAction('fetch', _actionTargetPos);
          this.emitTelemetry(
            `Ember susu penuh (${this.inventory.milkCount}/${this.inventory.maxMilk})! Cek Tas (I)`,
          );
          return;
        }
        this.inventory.milkCount += 1;
        targetCow.milkReady = 0.08;
        this.humanPlayer.setBucketContents('milk');
        this.humanPlayer.triggerAction('milk', _actionTargetPos);
        this.updateNearbyPrompt();
        this.emitTelemetry(
          `Memerah Susu Segar dari ${targetCow.name} pakai Ember (+1 Susu · Total: ${this.inventory.milkCount}/${this.inventory.maxMilk})`,
        );
      } else if (this.inventory.cattleFeedCount > 0 && targetCow.hunger < 0.86) {
        this.humanPlayer.triggerAction('fetch', _actionTargetPos);
        this.inventory.cattleFeedCount = Math.max(0, this.inventory.cattleFeedCount - 1);
        targetCow.hunger = Math.min(1, targetCow.hunger + 0.45);
        targetCow.milkReady = Math.min(1, targetCow.milkReady + 0.14);
        this.updateNearbyPrompt();
        this.emitTelemetry(
          `Memberi makan ${targetCow.name} dengan jerami (Susu ${Math.round(targetCow.milkReady * 100)}%)`,
        );
      } else {
        this.humanPlayer.triggerAction('fetch', _actionTargetPos);
        this.emitTelemetry(
          `${targetCow.name}: Kenyang ${Math.round(targetCow.hunger * 100)}% · Minum ${Math.round(targetCow.hydration * 100)}% · Susu ${Math.round(targetCow.milkReady * 100)}%`,
        );
      }
    }
  }

  private executePendingOrDirectAction(action: PendingAction): void {
    if (action.kind === 'station') {
      this.interactWithStation(action.station, action.cowId);
      return;
    }

    if (action.kind === 'hoe') {
      if (this.inventory.hoeDurability <= 0) {
        this.emitTelemetry('Cangkul tumpul (0%)! Asah kembali di Rak Cangkul Gudang (E)');
        return;
      }
      if (!isPlantableSpot(action.x, action.z)) {
        this.emitTelemetry('Cangkul hanya bisa digunakan di tanah kebun atau rumah kaca');
        return;
      }
      const gy = groundHeightAt(action.x, action.z);
      _actionTargetPos.set(action.x, gy, action.z);
      this.humanPlayer.triggerAction('hoe', _actionTargetPos);

      this.inventory.hoeDurability = Math.max(0, this.inventory.hoeDurability - 8);

      // Check if near an existing plant -> aerate soil & boost it
      const nearPlant = this.specimens.find(
        (s) => !s.pruning && Math.hypot(s.x - action.x, s.z - action.z) < 0.72,
      );
      if (nearPlant) {
        nearPlant.maturity = Math.min(1, nearPlant.maturity + 0.08);
        nearPlant.scaleVelocity += 1.6;
      }

      // Add tilled earth mound if not already tilled here
      const exists = this.tilledPlots.some((p) => Math.hypot(p.x - action.x, p.z - action.z) < 0.55);
      if (!exists) {
        const mound = new THREE.Mesh(this.tilledGeo, this.tilledMat);
        mound.position.set(action.x, gy + 0.02, action.z);
        mound.receiveShadow = true;
        this.tilledGroup.add(mound);
        this.tilledPlots.push({ x: action.x, z: action.z, mesh: mound });
      }
      this.updateNearbyPrompt();
      this.emitTelemetry(`Tanah dicangkul gembur (Cangkul ${this.inventory.hoeDurability}%)`);
      return;
    }

    if (action.kind === 'plant') {
      if (this.inventory.seeds[action.species] <= 0) {
        this.emitTelemetry(
          `Benih ${SPECIES_LABELS[action.species]} habis! Pangkas tanaman atau isi benih di Gudang`,
        );
        return;
      }
      if (!isPlantableSpot(action.x, action.z)) {
        this.emitTelemetry('Pilih tanah kebun atau rumah kaca untuk menanam');
        return;
      }
      this.inventory.seeds[action.species] = Math.max(0, this.inventory.seeds[action.species] - 1);
      const seed = Math.floor(Math.random() * 100000) + this.nextId * 37;
      _actionTargetPos.set(action.x, groundHeightAt(action.x, action.z), action.z);
      this.humanPlayer.triggerAction('plant', _actionTargetPos);
      this.spawnSpecimen(action.species, action.x, action.z, seed, true);
      this.emitTelemetry(
        `Menanam ${SPECIES_LABELS[action.species]} (Sisa benih: ${this.inventory.seeds[action.species]})`,
      );
      return;
    }

    const target = this.specimens.find((s) => s.id === action.targetId && !s.pruning);
    if (!target) return;

    _actionTargetPos.set(target.x, groundHeightAt(target.x, target.z), target.z);

    if (action.kind === 'bucket') {
      if (this.inventory.bucketWater <= 0) {
        this.emitTelemetry('Ember kosong! Ambil air dulu di Sumur Batu');
        return;
      }
      this.inventory.bucketWater = Math.max(0, this.inventory.bucketWater - 1);
      this.humanPlayer.setBucketContents(this.inventory.bucketWater > 0 ? 'water' : 'empty');
      this.humanPlayer.triggerAction('bucket', _actionTargetPos);
      target.hydration = 1.0;
      target.maturity = Math.min(1.0, target.maturity + 0.12);
      target.scaleVelocity += 2.6;
      this.updateNearbyPrompt();
      this.emitTelemetry(
        `Menyiram ${SPECIES_LABELS[target.species]} pakai Ember (Sisa air: ${this.inventory.bucketWater})`,
      );
    } else if (action.kind === 'water') {
      this.humanPlayer.triggerAction('water', _actionTargetPos);
      target.hydration = 1.0;
      target.maturity = Math.min(1.0, target.maturity + 0.08);
      target.scaleVelocity += 2.2;
      this.emitTelemetry(`Menyiram ${SPECIES_LABELS[target.species]}`);
    } else if (action.kind === 'fertilize') {
      if (this.inventory.fertilizerCount <= 0) {
        this.emitTelemetry('Pupuk habis! Ambil di Gudang Peralatan Kebun');
        return;
      }
      if (this.inventory.fertilizerDurability <= 0) {
        this.emitTelemetry('Sekop pupuk aus (0%)! Perbaiki di Gudang Peralatan Kebun (E)');
        return;
      }
      this.inventory.fertilizerCount = Math.max(0, this.inventory.fertilizerCount - 1);
      this.inventory.fertilizerDurability = Math.max(0, this.inventory.fertilizerDurability - 10);
      this.humanPlayer.triggerAction('fertilize', _actionTargetPos);
      target.maturity = Math.min(1.0, target.maturity + 0.18);
      target.hydration = Math.min(1.0, target.hydration + 0.15);
      target.scaleVelocity += 3.0;
      this.plantParticles.emit(
        'fertilize',
        target.x,
        groundHeightAt(target.x, target.z),
        target.z,
        target.inspectHeight * target.currentScale,
      );
      this.updateNearbyPrompt();
      this.emitTelemetry(
        `Memupuk ${SPECIES_LABELS[target.species]} (Pupuk: ${this.inventory.fertilizerCount} · Sekop ${this.inventory.fertilizerDurability}%)`,
      );
    } else if (action.kind === 'prune') {
      this.humanPlayer.triggerAction('prune', _actionTargetPos);
      const harvested = target.maturity >= 0.65 ? 2 : 1;
      this.inventory.seeds[target.species] += harvested;
      target.pruning = true;
      target.targetScale = 0;
      this.floraFactory.setHighlight(null);
      this.hoveredSpecimenTarget = null;
      this.emitTelemetry(
        `Memangkas ${SPECIES_LABELS[target.species]} · Panen +${harvested} benih!`,
      );
    }
  }

  private findNearestSpecimen(maxDist: number): FloraSpecimenInstance | null {
    let best: FloraSpecimenInstance | null = null;
    let bestD = maxDist;
    for (const s of this.specimens) {
      if (s.pruning) continue;
      const d = Math.hypot(s.x - this.playerPos.x, s.z - this.playerPos.z);
      if (d <= bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  private emitInspectedSpecimen(force = false): void {
    const target = this.selectedInspectTarget;
    if (!target || target.pruning) {
      if (this.lastEmittedInspect.id !== '' || force) {
        this.lastEmittedInspect.id = '';
        this.callbacks.onInspectChange?.(null);
      }
      return;
    }

    _projVec.set(
      target.group.position.x,
      target.group.position.y + target.inspectHeight * target.currentScale,
      target.group.position.z,
    );
    _projVec.project(this.camera);

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const screenX = ((_projVec.x + 1) * 0.5) * width;
    const screenY = ((-_projVec.y + 1) * 0.5) * height;
    const visible =
      _projVec.z >= -1 &&
      _projVec.z <= 1 &&
      screenX > -40 &&
      screenX < width + 40 &&
      screenY > -40 &&
      screenY < height + 40;

    const maturityPercent = Math.round(target.maturity * 100);
    const hydrationPercent = Math.round(target.hydration * 100);
    const healthStatus = computeHealthStatus(target.maturity, target.hydration);

    const moved =
      Math.abs(screenX - this.lastEmittedInspect.x) >= 0.5 ||
      Math.abs(screenY - this.lastEmittedInspect.y) >= 0.5;
    const changed =
      force ||
      this.lastEmittedInspect.id !== target.id ||
      this.lastEmittedInspect.maturity !== maturityPercent ||
      this.lastEmittedInspect.hydration !== hydrationPercent ||
      this.lastEmittedInspect.health !== healthStatus ||
      this.lastEmittedInspect.visible !== visible ||
      moved;

    if (!changed) return;

    this.lastEmittedInspect.id = target.id;
    this.lastEmittedInspect.x = screenX;
    this.lastEmittedInspect.y = screenY;
    this.lastEmittedInspect.maturity = maturityPercent;
    this.lastEmittedInspect.hydration = hydrationPercent;
    this.lastEmittedInspect.health = healthStatus;
    this.lastEmittedInspect.visible = visible;

    this.callbacks.onInspectChange?.({
      id: target.id,
      species: target.species,
      speciesLabel: SPECIES_LABELS[target.species],
      maturityPercent,
      healthStatus,
      hydrationPercent,
      screenX,
      screenY,
      visible,
    });
  }

  public clearInspectedSpecimen(): void {
    if (!this.selectedInspectTarget) return;
    this.selectedInspectTarget = null;
    if (this.state.toolMode === 'inspect') {
      this.floraFactory.setHighlight(null);
    }
    this.lastEmittedInspect.id = '';
    this.callbacks.onInspectChange?.(null);
  }

  private emitTelemetry(lastActionNote: string | null = null): void {
    const counts: Record<FloraSpecies, number> = {
      orchid: 0,
      fern: 0,
      monstera: 0,
      vine: 0,
    };
    for (const s of this.specimens) {
      if (!s.pruning) counts[s.species]++;
    }
    const total = counts.orchid + counts.fern + counts.monstera + counts.vine;
    let hoveredTarget: string | null = this.hoveredStationLabel;
    if (!hoveredTarget && this.hoveredSpecimenTarget) {
      hoveredTarget = SPECIES_LABELS[this.hoveredSpecimenTarget.species];
    }
    this.callbacks.onTelemetryChange({
      specimenCounts: counts,
      totalSpecimens: total,
      currentZone: this.currentZone,
      nearbyPrompt: this.nearbyPrompt,
      shiftLock: this.shiftLock,
      isFirstPerson: this.isFirstPerson,
      inventory: {
        ...this.inventory,
        seeds: { ...this.inventory.seeds },
      },
      hoveredTarget,
      lastActionNote,
    });
  }

  public toggleShiftLock(): void {
    this.shiftLock = !this.shiftLock;
    this.emitTelemetry(this.shiftLock ? 'Shift-Lock Aktif (POV Roblox)' : 'Shift-Lock Nonaktif');
  }

  public updateAvatar(custom: AvatarCustomization): void {
    this.state.avatar = custom;
    this.humanPlayer.applyCustomization(custom);
  }

  public focusAvatarPreview(): void {
    this.activeCameraPreset = 'follow';
    this.callbacks.onCameraSync?.('follow');
    this.controls.enablePan = false;
    const py = groundHeightAt(this.playerPos.x, this.playerPos.z);
    const yaw = this.humanPlayer.group.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    _camGoalTarget.set(this.playerPos.x, py + 1.18, this.playerPos.z);
    _camGoalPos.set(
      this.playerPos.x + fx * 2.35,
      py + 1.48,
      this.playerPos.z + fz * 2.35,
    );
    if (this.isSoftwareGl) {
      this.camera.position.copy(_camGoalPos);
      this.controls.target.copy(_camGoalTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
  }

  public updateState(next: Partial<TerrariumEngineState>): void {
    if (next.avatar !== undefined) {
      this.updateAvatar(next.avatar);
    }
    if (next.toolMode !== undefined) {
      this.state.toolMode = next.toolMode;
      this.reticleGroup.visible = false;
      this.pendingAction = null;
      if (
        next.toolMode !== 'prune' &&
        next.toolMode !== 'water' &&
        next.toolMode !== 'bucket' &&
        next.toolMode !== 'fertilize' &&
        this.hoveredSpecimenTarget
      ) {
        this.hoveredSpecimenTarget = null;
        this.floraFactory.setHighlight(null);
      }
      if (next.toolMode !== 'inspect' && this.selectedInspectTarget) {
        this.clearInspectedSpecimen();
      }
      this.renderer.domElement.style.cursor =
        next.toolMode === 'inspect' ? 'grab' : 'crosshair';
      if (this.updateNearbyPrompt()) {
        this.emitTelemetry();
      }
    }
    if (next.timeOfDay !== undefined) this.state.timeOfDay = next.timeOfDay;
    if (next.autoCycle !== undefined) this.state.autoCycle = next.autoCycle;
    if (next.weather !== undefined) this.state.weather = { ...next.weather };
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.activeCameraPreset = preset;
    this.callbacks.onCameraSync?.(preset);
    const py = groundHeightAt(this.playerPos.x, this.playerPos.z);

    if (preset === 'follow') {
      this.controls.enablePan = false;
      this.controls.minDistance = 0.25;
      _camGoalTarget.set(this.playerPos.x, py + 1.52, this.playerPos.z);
      _camGoalPos.set(this.playerPos.x, py + 4.4, this.playerPos.z + 6.4);
    } else if (preset === 'first-person') {
      this.controls.enablePan = false;
      this.controls.minDistance = 0.25;
      this.camera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() < 0.001) _camForward.set(0, 0, -1);
      _camForward.normalize();
      _camGoalTarget.set(this.playerPos.x, py + 1.56, this.playerPos.z);
      _camGoalPos.set(
        this.playerPos.x - _camForward.x * 0.34,
        py + 1.58,
        this.playerPos.z - _camForward.z * 0.34,
      );
    } else {
      this.controls.enablePan = true;
      const cfg = CAMERA_PRESETS[preset];
      _camGoalPos.set(...cfg.pos);
      _camGoalTarget.set(...cfg.target);
    }

    if (this.isSoftwareGl) {
      this.camera.position.copy(_camGoalPos);
      this.controls.target.copy(_camGoalTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
  }

  public resetFlora(): void {
    this.clearInspectedSpecimen();
    const existing = [...this.specimens];
    for (const s of existing) {
      this.removeSpecimenInstance(s);
    }
    for (const p of this.tilledPlots) {
      this.tilledGroup.remove(p.mesh);
    }
    this.tilledPlots = [];
    this.inventory = {
      bucketWater: 3,
      maxBucketWater: 5,
      fertilizerCount: 5,
      maxFertilizer: 8,
      fertilizerDurability: 100,
      maxFertilizerDurability: 100,
      hoeDurability: 100,
      maxHoeDurability: 100,
      milkCount: 0,
      maxMilk: 12,
      cattleFeedCount: 6,
      maxCattleFeed: 8,
      seeds: { orchid: 6, fern: 6, monstera: 5, vine: 5 },
      hasHoe: true,
      hasBucket: true,
    };
    this.troughWaterRatio = 0.72;
    this.feedTroughRatio = 0.82;
    this.cattleFarm.setTroughWaterLevel(this.troughWaterRatio);
    this.cattleFarm.setFeedTroughLevel(this.feedTroughRatio);
    this.humanPlayer.setBucketHasWater(true);
    this.populateInitialFlora();
    this.emitTelemetry('Kebun, peternakan sapi & perlengkapan dipulihkan');
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault(); // Clean Right-drag Roblox camera orbit without browser menu
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const key = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      this.keysPressed.add(key);
      this.walkTarget = null;
      this.pendingAction = null;
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (this.playerJumpOffset <= 0.02) {
        this.playerVerticalVel = 5.6;
      }
    } else if (key === 'e') {
      this.triggerContextualKeyAction();
    } else if (key === 'shift' && !e.repeat) {
      this.toggleShiftLock();
    } else if (key === 'v' && !e.repeat) {
      const nextCam: CameraPreset =
        this.isFirstPerson || this.activeCameraPreset === 'first-person' ? 'follow' : 'first-person';
      this.setCameraPreset(nextCam);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private onWindowBlur = (): void => {
    this.keysPressed.clear();
  };

  private triggerContextualKeyAction(): void {
    // Priority 1: Nearby Well / Tool Shed / Cattle Farm station or Cow
    const near = this.findNearbyStation();
    if (near) {
      this.interactWithStation(near.station, near.cowId);
      return;
    }

    const mode = this.state.toolMode;
    if (mode === 'water' || mode === 'bucket' || mode === 'fertilize' || mode === 'prune') {
      const nearest = this.findNearestSpecimen(2.6);
      if (nearest) {
        this.executePendingOrDirectAction({ kind: mode, targetId: nearest.id });
      } else {
        this.emitTelemetry('Dekati tanaman untuk merawatnya');
      }
      return;
    }

    if (mode === 'inspect') {
      const nearest = this.findNearestSpecimen(2.6);
      if (nearest) {
        this.selectedInspectTarget = nearest;
        this.floraFactory.setHighlight(nearest, 'inspect');
        this.emitInspectedSpecimen(true);
      }
      return;
    }

    const yaw = this.humanPlayer.group.rotation.y;
    const tx = this.playerPos.x + Math.sin(yaw) * 0.95;
    const tz = this.playerPos.z + Math.cos(yaw) * 0.95;
    if (mode === 'hoe') {
      this.executePendingOrDirectAction({ kind: 'hoe', x: tx, z: tz });
      return;
    }

    const species = mode.replace('plant-', '') as FloraSpecies;
    this.executePendingOrDirectAction({ kind: 'plant', species, x: tx, z: tz });
  }

  private updateNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    if (this.state.toolMode === 'inspect') {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerLeave = (): void => {
    this.reticleGroup.visible = false;
    let dirty = false;
    if (this.hoveredStationLabel) {
      this.hoveredStationLabel = null;
      dirty = true;
    }
    if (this.hoveredSpecimenTarget) {
      this.hoveredSpecimenTarget = null;
      this.floraFactory.setHighlight(null);
      dirty = true;
    }
    if (dirty) this.emitTelemetry();
  };

  private getInteractiveStationMeshes(): THREE.Mesh[] {
    return [
      this.terrain.wellInteractiveMesh,
      ...this.toolShed.interactiveMeshes,
      ...this.cattleFarm.interactiveMeshes,
    ];
  }

  private onPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastRaycastMs < 36) return;
    this.lastRaycastMs = now;

    this.updateNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);

    // Highlight cursor on Well, Shed & Cattle Farm stations/cows
    this.raycaster.layers.set(3);
    const stationHits = this.raycaster.intersectObjects(this.getInteractiveStationMeshes(), false);
    if (stationHits.length > 0) {
      this.reticleGroup.visible = false;
      this.renderer.domElement.style.cursor = 'pointer';
      const st = stationHits[0].object.userData.stationKind as StationTargetKind;
      const cid = stationHits[0].object.userData.cowId as string | undefined;
      let label: string | null = null;
      if (st === 'cow') {
        const cow = this.cattleFarm.cows.find((c) => c.id === cid);
        if (cow) label = `${cow.name} (Susu ${Math.round(cow.milkReady * 100)}%)`;
      } else if (st === 'milk') {
        label = 'Pos Ember Susu';
      } else if (st === 'trough') {
        label = 'Palung Air Minum Sapi';
      } else if (st === 'feed') {
        label = 'Palung Pakan Jerami';
      } else if (st === 'well') {
        label = 'Sumur Batu';
      }
      if (label !== this.hoveredStationLabel) {
        this.hoveredStationLabel = label;
        this.emitTelemetry();
      }
      return;
    }

    if (this.hoveredStationLabel) {
      this.hoveredStationLabel = null;
      this.emitTelemetry();
    }

    const mode = this.state.toolMode;

    if (mode === 'inspect') {
      this.reticleGroup.visible = false;
      this.raycaster.layers.set(2);
      const proxies = this.specimens.filter((s) => !s.pruning).map((s) => s.proxyMesh);
      const hits = this.raycaster.intersectObjects(proxies, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      return;
    }

    if (mode === 'prune' || mode === 'water' || mode === 'bucket' || mode === 'fertilize') {
      this.reticleGroup.visible = false;
      this.raycaster.layers.set(2);
      const proxies = this.specimens.filter((s) => !s.pruning).map((s) => s.proxyMesh);
      const hits = this.raycaster.intersectObjects(proxies, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.specimenId as string;
        const found = this.specimens.find((s) => s.id === hitId) ?? null;
        if (found !== this.hoveredSpecimenTarget) {
          this.hoveredSpecimenTarget = found;
          const hlMode = mode === 'prune' ? 'prune' : mode === 'water' || mode === 'bucket' ? 'water' : 'inspect';
          this.floraFactory.setHighlight(found, hlMode);
          this.emitTelemetry();
        }
        this.renderer.domElement.style.cursor = 'pointer';
      } else {
        if (this.hoveredSpecimenTarget) {
          this.hoveredSpecimenTarget = null;
          this.floraFactory.setHighlight(null);
          this.emitTelemetry();
        }
        this.renderer.domElement.style.cursor = 'crosshair';
      }
      return;
    }

    // Planting or Hoe mode -> raycast layer 1 (terrain & beds)
    this.raycaster.layers.set(1);
    const hits = this.raycaster.intersectObject(this.terrain.plantableSurface, false);
    if (hits.length > 0) {
      const pt = hits[0].point;
      const valid = isPlantableSpot(pt.x, pt.z);
      const gy = groundHeightAt(pt.x, pt.z);
      groundNormalAt(pt.x, pt.z, _normalVec);

      this.reticleRingMat.color.setHex(
        !valid ? 0xd96652 : mode === 'hoe' ? 0xd4a459 : 0x62c48a,
      );
      this.reticleGroup.position.set(pt.x, gy + 0.02, pt.z);
      this.reticleGroup.quaternion.setFromUnitVectors(_upVec, _normalVec);
      this.reticleGroup.visible = true;
      this.renderer.domElement.style.cursor = valid ? 'crosshair' : 'not-allowed';
    } else {
      this.reticleGroup.visible = false;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (this.state.toolMode === 'inspect') {
      this.renderer.domElement.style.cursor = 'grab';
    }
    if (dist > 6 || e.button === 2) return; // Ignore drags or right-button camera orbits

    this.updateNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);

    // 1. Check Well, Shed & Cattle Farm Interactive Stations/Cows first
    this.raycaster.layers.set(3);
    const stationHits = this.raycaster.intersectObjects(this.getInteractiveStationMeshes(), false);
    if (stationHits.length > 0) {
      const station = stationHits[0].object.userData.stationKind as StationTargetKind;
      const cowId = stationHits[0].object.userData.cowId as string | undefined;
      this.getStationPosition(station, _stationPos, cowId);
      const d = Math.hypot(_stationPos.x - this.playerPos.x, _stationPos.z - this.playerPos.z);
      if (d <= 2.45) {
        this.interactWithStation(station, cowId);
      } else {
        this.walkTarget = { x: _stationPos.x, z: _stationPos.z };
        this.pendingAction = { kind: 'station', station, cowId };
        this.emitTelemetry(
          station === 'cow' ? 'Berjalan menghampiri sapi…' : 'Berjalan menuju stasiun…',
        );
      }
      return;
    }

    const mode = this.state.toolMode;

    if (mode === 'inspect') {
      this.raycaster.layers.set(2);
      const proxies = this.specimens.filter((s) => !s.pruning).map((s) => s.proxyMesh);
      const specHits = this.raycaster.intersectObjects(proxies, false);
      if (specHits.length > 0) {
        const hitId = specHits[0].object.userData.specimenId as string;
        const target = this.specimens.find((s) => s.id === hitId) ?? null;
        this.selectedInspectTarget = target;
        this.floraFactory.setHighlight(target, 'inspect');
        this.emitInspectedSpecimen(true);
        return;
      }

      if (this.selectedInspectTarget) {
        this.clearInspectedSpecimen();
        return;
      }

      this.raycaster.layers.set(1);
      const groundHits = this.raycaster.intersectObject(this.terrain.plantableSurface, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        this.walkTarget = { x: pt.x, z: pt.z };
        this.pendingAction = null;
      }
      return;
    }

    if (mode === 'prune' || mode === 'water' || mode === 'bucket' || mode === 'fertilize') {
      this.raycaster.layers.set(2);
      const proxies = this.specimens.filter((s) => !s.pruning).map((s) => s.proxyMesh);
      const hits = this.raycaster.intersectObjects(proxies, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.specimenId as string;
        const target = this.specimens.find((s) => s.id === hitId);
        if (target && !target.pruning) {
          const d = Math.hypot(target.x - this.playerPos.x, target.z - this.playerPos.z);
          if (d <= 2.3) {
            this.executePendingOrDirectAction({ kind: mode, targetId: target.id });
          } else {
            this.walkTarget = { x: target.x, z: target.z };
            this.pendingAction = { kind: mode, targetId: target.id };
            this.emitTelemetry(`Menuju ${SPECIES_LABELS[target.species]}…`);
          }
          return;
        }
      }

      this.raycaster.layers.set(1);
      const groundHits = this.raycaster.intersectObject(this.terrain.plantableSurface, false);
      if (groundHits.length > 0) {
        const pt = groundHits[0].point;
        this.walkTarget = { x: pt.x, z: pt.z };
        this.pendingAction = null;
      }
      return;
    }

    // Hoe or Plant mode
    this.raycaster.layers.set(1);
    const hits = this.raycaster.intersectObject(this.terrain.plantableSurface, false);
    if (hits.length > 0) {
      const pt = hits[0].point;
      if (!isPlantableSpot(pt.x, pt.z)) {
        this.emitTelemetry('Pilih bedeng kebun, tanah rumah kaca, atau tepi rumput');
        return;
      }
      const d = Math.hypot(pt.x - this.playerPos.x, pt.z - this.playerPos.z);
      if (mode === 'hoe') {
        if (d <= 2.4) {
          this.executePendingOrDirectAction({ kind: 'hoe', x: pt.x, z: pt.z });
        } else {
          this.walkTarget = { x: pt.x, z: pt.z };
          this.pendingAction = { kind: 'hoe', x: pt.x, z: pt.z };
          this.emitTelemetry('Berjalan untuk mencangkul tanah…');
        }
      } else {
        const species = mode.replace('plant-', '') as FloraSpecies;
        if (d <= 2.5) {
          this.executePendingOrDirectAction({ kind: 'plant', species, x: pt.x, z: pt.z });
        } else {
          this.walkTarget = { x: pt.x, z: pt.z };
          this.pendingAction = { kind: 'plant', species, x: pt.x, z: pt.z };
          this.emitTelemetry(`Berjalan untuk menanam ${SPECIES_LABELS[species]}…`);
        }
      }
    }
  };

  private updateHumanMovement(dt: number): { speed: number; isAirborne: boolean } {
    let moveX = 0;
    let moveZ = 0;
    let speed = 0;
    const walkSpeed = 4.35;

    // 1. Jump Physics
    if (this.playerJumpOffset > 0 || this.playerVerticalVel > 0) {
      this.playerVerticalVel -= 16.5 * dt;
      this.playerJumpOffset += this.playerVerticalVel * dt;
      if (this.playerJumpOffset <= 0) {
        this.playerJumpOffset = 0;
        this.playerVerticalVel = 0;
      }
    }
    const isAirborne = this.playerJumpOffset > 0.04;

    // 2. Camera forward/right projection
    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() < 0.0001) _camForward.set(0, 0, -1);
    _camForward.normalize();
    _camRight.crossVectors(_camForward, _upVec).normalize();

    const forwardInput =
      (this.keysPressed.has('w') || this.keysPressed.has('arrowup') ? 1 : 0) -
      (this.keysPressed.has('s') || this.keysPressed.has('arrowdown') ? 1 : 0);
    const strafeInput =
      (this.keysPressed.has('d') || this.keysPressed.has('arrowright') ? 1 : 0) -
      (this.keysPressed.has('a') || this.keysPressed.has('arrowleft') ? 1 : 0);

    if (forwardInput !== 0 || strafeInput !== 0) {
      _moveVec
        .set(0, 0, 0)
        .addScaledVector(_camForward, forwardInput)
        .addScaledVector(_camRight, strafeInput)
        .normalize();

      moveX = _moveVec.x * walkSpeed * dt;
      moveZ = _moveVec.z * walkSpeed * dt;
      speed = walkSpeed;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.playerPos.x;
      const dz = this.walkTarget.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const stopRadius =
        this.pendingAction?.kind === 'station'
          ? 1.75
          : this.pendingAction
            ? 1.45
            : 0.25;

      if (dist <= stopRadius) {
        this.walkTarget = null;
        if (this.pendingAction) {
          const action = this.pendingAction;
          this.pendingAction = null;
          this.executePendingOrDirectAction(action);
        }
      } else {
        const step = Math.min(dist, walkSpeed * dt);
        moveX = (dx / dist) * step;
        moveZ = (dz / dist) * step;
        speed = walkSpeed;
      }
    }

    const prevGroundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    let actualDx = 0;
    let actualDz = 0;
    let zoneChanged = false;

    if (moveX !== 0 || moveZ !== 0) {
      const prevX = this.playerPos.x;
      const prevZ = this.playerPos.z;
      const clamped = clampPlayerAndCheckZone(prevX + moveX, prevZ + moveZ, prevX, prevZ);

      actualDx = clamped.x - prevX;
      actualDz = clamped.z - prevZ;
      const movedDist = Math.hypot(actualDx, actualDz);

      if (this.walkTarget && movedDist < 0.004 * dt * 60) {
        this.walkTarget = null;
        this.pendingAction = null;
      }

      this.playerPos.x = clamped.x;
      this.playerPos.z = clamped.z;

      if (clamped.zone !== this.currentZone) {
        this.currentZone = clamped.zone;
        zoneChanged = true;
      }
    }

    const newGroundY = groundHeightAt(this.playerPos.x, this.playerPos.z);
    const totalY = newGroundY + this.playerJumpOffset;
    const actualDy = newGroundY - prevGroundY;
    this.humanPlayer.group.position.set(this.playerPos.x, totalY, this.playerPos.z);

    // Roblox POV: detect First-Person zoom (< 0.85m) & align character facing in First-Person or Shift-Lock!
    const followCamActive =
      this.activeCameraPreset === 'follow' || this.activeCameraPreset === 'first-person';
    const camDist = this.camera.position.distanceTo(this.controls.target);
    const nowFirstPerson = followCamActive && camDist < 0.85;
    if (nowFirstPerson !== this.isFirstPerson) {
      this.isFirstPerson = nowFirstPerson;
      this.humanPlayer.setFirstPersonHidden(nowFirstPerson);
      zoneChanged = true;
    }

    if ((this.isFirstPerson || this.shiftLock) && followCamActive) {
      const camYaw = Math.atan2(_camForward.x, _camForward.z);
      this.humanPlayer.group.rotation.y +=
        shortestAngleDiff(this.humanPlayer.group.rotation.y, camYaw) * Math.min(1, dt * 18);
    } else if (Math.hypot(actualDx, actualDz) > 0.0005) {
      const targetYaw = Math.atan2(actualDx, actualDz);
      this.humanPlayer.group.rotation.y +=
        shortestAngleDiff(this.humanPlayer.group.rotation.y, targetYaw) * Math.min(1, dt * 12);
    }

    // Shift Follow/First-Person camera seamlessly with player motion + jump
    if (followCamActive && !this.cameraTransitionActive) {
      const targetHeadY = totalY + 1.52;
      const dyShift = THREE.MathUtils.damp(this.controls.target.y, targetHeadY, 14, dt) - this.controls.target.y;
      this.controls.target.x += actualDx;
      this.controls.target.z += actualDz;
      this.controls.target.y += dyShift;
      this.camera.position.x += actualDx;
      this.camera.position.z += actualDz;
      this.camera.position.y += dyShift + actualDy * 0.0;
    }

    const promptChanged = this.updateNearbyPrompt();
    if (zoneChanged || promptChanged) {
      this.emitTelemetry();
    }

    return { speed, isAirborne };
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
      this.bloomPass?.resolution.set(width, height);
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLostChange?.(true);
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLostChange?.(false);
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const dt = Math.min((now - this.lastTimeMs) / 1000, 0.08);
      this.lastTimeMs = now;
      this.elapsedTime += dt;

      if (!this.contextLost) {
        if (this.state.autoCycle) {
          this.state.timeOfDay = (this.state.timeOfDay + dt * 0.65) % 24;
          this.callbacks.onTimeTick?.(this.state.timeOfDay);
        }

        const { speed, isAirborne } = this.updateHumanMovement(dt);
        const mode = this.state.toolMode;
        const equippedTool: EquippedToolVisual =
          mode === 'water' ||
          mode === 'bucket' ||
          mode === 'hoe' ||
          mode === 'fertilize' ||
          mode === 'prune'
            ? mode
            : mode.startsWith('plant-')
              ? 'plant'
              : 'none';
        this.humanPlayer.updateAnimation(dt, speed, equippedTool, isAirborne);

        if (this.cameraTransitionActive) {
          const lambda = 6.2;
          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, lambda, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, lambda, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, lambda, dt);
          this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, lambda, dt);
          this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, lambda, dt);
          this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, lambda, dt);
          if (
            this.camera.position.distanceTo(_camGoalPos) < 0.03 &&
            this.controls.target.distanceTo(_camGoalTarget) < 0.03
          ) {
            this.cameraTransitionActive = false;
          }
        }

        this.controls.update();

        const { nightFactor, dayFactor } = this.atmosphere.update(
          dt,
          this.elapsedTime,
          this.state.timeOfDay,
          this.state.weather,
        );
        this.scene.environmentIntensity = THREE.MathUtils.lerp(0.32, 1.08, dayFactor);
        this.terrain.updateEnvironment(
          this.elapsedTime,
          this.state.weather.breezeStrength,
          this.state.weather.rainIntensity,
        );
        this.wardianCase.updateLanternGlow(nightFactor);
        this.cottage.updateNightGlow(nightFactor);
        this.toolShed.updateNightGlow(nightFactor);
        this.cattleFarm.update(dt, this.elapsedTime, nightFactor);
        this.troughWaterRatio = Math.max(0.05, this.troughWaterRatio - dt * 0.0025);
        this.feedTroughRatio = Math.max(0.08, this.feedTroughRatio - dt * 0.0022);
        this.cattleFarm.setTroughWaterLevel(this.troughWaterRatio);
        this.cattleFarm.setFeedTroughLevel(this.feedTroughRatio);
        this.wardianCase.updateCondensation(
          Math.max(
            this.state.weather.condensation,
            this.state.weather.rainIntensity * 0.72 + this.state.weather.mistDensity * 0.58,
          ),
        );
        this.floraFactory.updateWind(this.elapsedTime, this.state.weather.breezeStrength);

        const moistureGain =
          (this.state.weather.rainIntensity * 0.14 + this.state.weather.mistDensity * 0.08) * dt;
        const evaporation =
          (1 - Math.max(this.state.weather.rainIntensity, this.state.weather.mistDensity)) *
          0.008 *
          dt;

        for (let i = this.specimens.length - 1; i >= 0; i--) {
          const s = this.specimens[i];
          if (s.pruning) {
            s.currentScale = THREE.MathUtils.damp(s.currentScale, 0, 14, dt);
            s.group.scale.setScalar(Math.max(0.001, s.currentScale));
            if (s.currentScale < 0.025) {
              this.removeSpecimenInstance(s);
            }
          } else {
            s.hydration = THREE.MathUtils.clamp(s.hydration + moistureGain - evaporation, 0.22, 1.0);
            const growthRate = 0.012 * (0.5 + s.hydration * 0.6) * (1 - nightFactor * 0.45);
            s.maturity = Math.min(1.0, s.maturity + growthRate * dt);

            if (!s.matureCelebrated && s.maturity >= 0.99) {
              s.matureCelebrated = true;
              this.plantParticles.emit(
                'mature',
                s.x,
                groundHeightAt(s.x, s.z),
                s.z,
                s.inspectHeight * s.currentScale,
              );
            }

            if (Math.abs(s.currentScale - s.targetScale) > 0.002 || Math.abs(s.scaleVelocity) > 0.002) {
              const force = -150 * (s.currentScale - s.targetScale);
              const damp = -15 * s.scaleVelocity;
              s.scaleVelocity += (force + damp) * dt;
              s.currentScale += s.scaleVelocity * dt;
              s.group.scale.setScalar(Math.max(0.01, s.currentScale));
            }
          }
        }

        this.plantParticles.update(dt, this.elapsedTime);

        if (this.selectedInspectTarget) {
          this.emitInspectedSpecimen(false);
        }

        if (this.composer) {
          this.composer.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);

    for (const s of [...this.specimens]) {
      this.removeSpecimenInstance(s);
    }
    this.tilledGeo.dispose();
    this.tilledMat.dispose();
    this.reticleGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    this.reticleRingMat.dispose();

    this.humanPlayer.dispose();
    this.plantParticles.dispose();
    this.cattleFarm.dispose();
    this.toolShed.dispose();
    this.cottage.dispose();
    this.floraFactory.dispose();
    this.terrain.dispose();
    this.wardianCase.dispose();
    this.atmosphere.dispose();
    this.textures.dispose();
    this.envTarget.dispose();
    this.composerRenderTarget?.dispose();
    this.composer?.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

export type FloraSpecies = 'orchid' | 'fern' | 'monstera' | 'vine';

export type ToolMode =
  | 'inspect'
  | 'hoe'
  | 'plant-orchid'
  | 'plant-fern'
  | 'plant-monstera'
  | 'plant-vine'
  | 'bucket'
  | 'water'
  | 'fertilize'
  | 'prune';

export type LightingPreset = 'dawn' | 'midday' | 'golden' | 'midnight';

export type WeatherPreset = 'clear' | 'rain' | 'mist' | 'monsoon';

export type CameraPreset =
  | 'follow'
  | 'first-person'
  | 'overview'
  | 'conservatory'
  | 'plantation'
  | 'pasture';

export interface PlantedSpecimenInfo {
  id: string;
  species: FloraSpecies;
  x: number;
  z: number;
}

export interface WeatherSettings {
  preset: WeatherPreset;
  rainIntensity: number; // 0..1
  mistDensity: number; // 0..1
  breezeStrength: number; // 0..1
  condensation: number; // 0..1
}

export type SpecimenHealthStatus = 'Thriving' | 'Healthy' | 'Acclimating' | 'Thirsty';

export interface InspectedSpecimen {
  id: string;
  species: FloraSpecies;
  speciesLabel: string;
  maturityPercent: number;
  healthStatus: SpecimenHealthStatus;
  hydrationPercent: number;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface BotanicalEncyclopediaEntry {
  species: FloraSpecies;
  commonName: string;
  scientificName: string;
  nativeOrigin: string;
  facts: string[];
  sources: Array<{ title: string; uri: string }>;
}

export interface InventoryState {
  bucketWater: number; // 0..5
  maxBucketWater: number;
  fertilizerCount: number; // 0..8
  maxFertilizer: number;
  fertilizerDurability: number; // 0..100
  maxFertilizerDurability: number;
  hoeDurability: number; // 0..100
  maxHoeDurability: number;
  milkCount: number; // 0..12
  maxMilk: number;
  cattleFeedCount: number; // 0..8
  maxCattleFeed: number;
  seeds: Record<FloraSpecies, number>;
  hasHoe: boolean;
  hasBucket: boolean;
}

export type HairStyle = 'short' | 'bun' | 'ponytail' | 'bob' | 'curly';
export type HatStyle = 'sunhat' | 'cap' | 'beret' | 'headband' | 'none';

export interface AvatarCustomization {
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  hatStyle: HatStyle;
  shirtColor: string;
  apronColor: string;
  trousersColor: string;
  hasGlasses: boolean;
  hasBackpack: boolean;
  showApron: boolean;
}

export interface TerrariumTelemetry {
  specimenCounts: Record<FloraSpecies, number>;
  totalSpecimens: number;
  currentZone: string;
  nearbyPrompt: string | null;
  shiftLock: boolean;
  isFirstPerson: boolean;
  inventory: InventoryState;
  hoveredTarget: string | null;
  lastActionNote: string | null;
}

import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CloudFog,
  CloudRain,
  Compass,
  Droplet,
  Droplets,
  ExternalLink,
  Eye,
  Flower2,
  Loader2,
  Lock,
  Moon,
  Pickaxe,
  RotateCcw,
  Scissors,
  Shuffle,
  Sparkles,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  Unlock,
  User,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  AvatarCustomization,
  BotanicalEncyclopediaEntry,
  CameraPreset,
  FloraSpecies,
  HairStyle,
  HatStyle,
  InspectedSpecimen,
  LightingPreset,
  SpecimenHealthStatus,
  TerrariumTelemetry,
  ToolMode,
  WeatherPreset,
  WeatherSettings,
} from '../types/terrarium';

type DockTab = 'flora' | 'lighting' | 'weather' | 'camera' | 'avatar';
type InspectTab = 'status' | 'encyclopedia';

const SKIN_SWATCHES = ['#f2ccb0', '#d9a882', '#b87c56', '#8c5838', '#5c3824'];
const HAIR_SWATCHES = ['#2c2019', '#5c3a21', '#c99449', '#9c3f26', '#d4d6d9', '#243b38'];
const SHIRT_SWATCHES = ['#e6dfd1', '#c7d9c9', '#4a6b82', '#a84b3e', '#2c3330', '#d4b46a'];
const APRON_SWATCHES = ['#3b6345', '#6b442b', '#34495e', '#8a4236', '#bfa163', '#222624'];
const TROUSER_SWATCHES = ['#453b31', '#2f3e4e', '#6b5b47', '#242625'];

const HAIR_OPTIONS: Array<[HairStyle, string]> = [
  ['short', 'Short'],
  ['bun', 'Bun'],
  ['ponytail', 'Ponytail'],
  ['bob', 'Bob'],
  ['curly', 'Curly'],
];

const HAT_OPTIONS: Array<[HatStyle, string]> = [
  ['sunhat', 'Sunhat'],
  ['cap', 'Cap'],
  ['beret', 'Beret'],
  ['headband', 'Band'],
  ['none', 'None'],
];

const AVATAR_PRESETS: Array<{ label: string; config: AvatarCustomization }> = [
  {
    label: 'Botanist',
    config: {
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
    },
  },
  {
    label: 'Explorer',
    config: {
      skinColor: '#b87c56',
      hairStyle: 'ponytail',
      hairColor: '#5c3a21',
      hatStyle: 'cap',
      shirtColor: '#c7d9c9',
      apronColor: '#6b442b',
      trousersColor: '#6b5b47',
      hasGlasses: false,
      hasBackpack: true,
      showApron: false,
    },
  },
  {
    label: 'Curator',
    config: {
      skinColor: '#f2ccb0',
      hairStyle: 'bun',
      hairColor: '#9c3f26',
      hatStyle: 'beret',
      shirtColor: '#4a6b82',
      apronColor: '#222624',
      trousersColor: '#242625',
      hasGlasses: true,
      hasBackpack: false,
      showApron: true,
    },
  },
];

interface ControlOverlayProps {
  toolMode: ToolMode;
  onToolModeChange: (mode: ToolMode) => void;
  onResetFlora: () => void;
  timeOfDay: number;
  autoCycle: boolean;
  onTimeChange: (hour: number) => void;
  onAutoCycleToggle: () => void;
  onLightingPreset: (preset: LightingPreset) => void;
  weather: WeatherSettings;
  onWeatherPreset: (preset: WeatherPreset) => void;
  onWeatherChange: (patch: Partial<WeatherSettings>) => void;
  activeCamera: CameraPreset;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleShiftLock: () => void;
  avatar: AvatarCustomization;
  onAvatarChange: (patch: Partial<AvatarCustomization>) => void;
  onFocusAvatar: () => void;
  telemetry: TerrariumTelemetry;
  inspectedSpecimen: InspectedSpecimen | null;
  onClearInspect: () => void;
  encyclopediaEntry: BotanicalEncyclopediaEntry | null;
  encyclopediaLoading: boolean;
  encyclopediaError: string | null;
  onFetchEncyclopedia: (species: FloraSpecies, refresh?: boolean) => void;
  audioEnabled: boolean;
  audioVolume: number;
  onAudioToggle: () => void;
  onAudioVolumeChange: (vol: number) => void;
  inventoryOpen: boolean;
  onToggleInventory: () => void;
  dockCollapsed: boolean;
  onToggleDock: () => void;
}

function formatHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const hh = Math.floor(normalized);
  const mm = Math.floor((normalized - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function getToolHint(
  mode: ToolMode,
  hoveredTarget: string | null,
  bucketWater: number,
  fertilizerCount: number,
): string | null {
  switch (mode) {
    case 'hoe':
      return 'Cangkul: Klik tanah kebun/rumah kaca untuk menggemburkan tanah · WASD jalan';
    case 'plant-orchid':
      return 'Klik bedeng atau tanah rumah kaca untuk menanam Anggrek';
    case 'plant-fern':
      return 'Klik bedeng atau tanah rumah kaca untuk menanam Pakis';
    case 'plant-monstera':
      return 'Klik bedeng atau tanah rumah kaca untuk menanam Monstera';
    case 'plant-vine':
      return 'Klik bedeng atau tanah rumah kaca untuk menanam Sirih Rambat';
    case 'bucket':
      if (hoveredTarget) {
        return `Klik ${hoveredTarget} dengan Ember (Air: ${bucketWater})`;
      }
      if (bucketWater <= 0) {
        return 'Ember: Klik sapi siap perah untuk Susu · Isi air di Sumur Batu';
      }
      return `Ember (${bucketWater} air): Siram tanaman / palung minum · Perah susu sapi di kandang`;
    case 'water':
      return hoveredTarget
        ? `Klik untuk siram ${hoveredTarget}`
        : 'Gembor: Klik tanaman mana saja untuk menyiram';
    case 'fertilize':
      if (fertilizerCount <= 0) {
        return 'Pupuk habis — masuk ke Gudang Peralatan Kebun & tekan E di bak pupuk';
      }
      return hoveredTarget
        ? `Klik untuk memberi Pupuk pada ${hoveredTarget}`
        : `Pupuk Organik (${fertilizerCount}) · Klik tanaman untuk memupuk`;
    case 'prune':
      return hoveredTarget
        ? `Klik untuk pangkas ${hoveredTarget}`
        : 'Klik tanaman untuk memangkas';
    case 'inspect':
      return 'WASD jalan · Space lompat · Drag putar POV · Scroll zoom hingga First-Person';
    default:
      return null;
  }
}

function getHealthTextColor(status: SpecimenHealthStatus): string {
  switch (status) {
    case 'Thriving':
      return 'text-[#67c58d]';
    case 'Healthy':
      return 'text-[#9bd49c]';
    case 'Acclimating':
      return 'text-[#e3c074]';
    case 'Thirsty':
      return 'text-[#e08b67]';
  }
}

export function ControlOverlay({
  toolMode,
  onToolModeChange,
  onResetFlora,
  timeOfDay,
  autoCycle,
  onTimeChange,
  onAutoCycleToggle,
  onLightingPreset,
  weather,
  onWeatherPreset,
  onWeatherChange,
  activeCamera,
  onCameraPreset,
  onToggleShiftLock,
  avatar,
  onAvatarChange,
  onFocusAvatar,
  telemetry,
  inspectedSpecimen,
  onClearInspect,
  encyclopediaEntry,
  encyclopediaLoading,
  encyclopediaError,
  onFetchEncyclopedia,
  audioEnabled,
  audioVolume,
  onAudioToggle,
  onAudioVolumeChange,
  inventoryOpen,
  onToggleInventory,
  dockCollapsed,
  onToggleDock,
}: ControlOverlayProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('flora');
  const [inspectTab, setInspectTab] = useState<InspectTab>('status');
  const activeHint = getToolHint(
    toolMode,
    telemetry.hoveredTarget,
    telemetry.inventory.bucketWater,
    telemetry.inventory.fertilizerCount,
  );

  useEffect(() => {
    if (!inspectedSpecimen) {
      setInspectTab('status');
      return;
    }
    if (inspectTab === 'encyclopedia') {
      onFetchEncyclopedia(inspectedSpecimen.species);
    }
  }, [inspectedSpecimen?.id, inspectedSpecimen?.species, inspectTab, onFetchEncyclopedia]);

  const tabBtnClass = (tab: DockTab) =>
    `px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
      activeTab === tab
        ? 'bg-[#c9a461] text-[#111614]'
        : 'text-[#c9cfc8] hover:text-[#f4f2ec] hover:bg-white/5'
    }`;

  const toolBtnClass = (
    mode: ToolMode,
    tone: 'brass' | 'emerald' | 'water' | 'amber' | 'prune' = 'emerald',
  ) => {
    const isActive = toolMode === mode;
    if (!isActive) {
      return 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-white/10 text-[#d3d8d1] hover:text-white hover:border-white/25 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]';
    }
    const activeTone =
      tone === 'prune'
        ? 'bg-[#c85a48] text-white border-[#c85a48]'
        : tone === 'water'
          ? 'bg-[#4f9ec2] text-[#091418] border-[#4f9ec2]'
          : tone === 'amber'
            ? 'bg-[#d49b4b] text-[#141008] border-[#d49b4b]'
            : tone === 'brass'
              ? 'bg-[#c9a461] text-[#111614] border-[#c9a461]'
              : 'bg-[#4c9a6e] text-[#0c1410] border-[#4c9a6e]';
    return `inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${activeTone}`;
  };

  const presetBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
      active
        ? 'bg-[#c9a461] text-[#111614] border-[#c9a461]'
        : 'border-white/10 text-[#c9cfc8] hover:text-white hover:border-white/25 hover:bg-white/5'
    }`;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Minimal Top-Left Editorial Title + Resource Readout */}
      <header className="pointer-events-auto fixed top-5 left-6 max-w-lg">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#f4f1ea] drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
          Wardian Estate
        </h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#d6dbd4]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
          <span>{telemetry.currentZone}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{telemetry.totalSpecimens} tanaman</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Ember {telemetry.inventory.bucketWater}/{telemetry.inventory.maxBucketWater}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Pupuk {telemetry.inventory.fertilizerCount}/{telemetry.inventory.maxFertilizer}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Susu {telemetry.inventory.milkCount}/{telemetry.inventory.maxMilk}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{formatHour(timeOfDay)}</span>
        </div>
        {activeHint && (
          <p className="mt-1.5 text-xs font-medium text-[#e9cb8c] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
            {activeHint}
          </p>
        )}
      </header>

      {/* Roblox Shift-Lock / First-Person Center Crosshair */}
      {(telemetry.shiftLock || telemetry.isFirstPerson) && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <div className="h-3.5 w-3.5 rounded-full border border-[#f4f1ea]/80 bg-[#0e1311]/40 flex items-center justify-center">
            <div className="h-1 w-1 rounded-full bg-[#c9a461]" />
          </div>
        </div>
      )}

      {/* Nearby World Station Prompt (Well / Shed Supply Stations) */}
      {telemetry.nearbyPrompt && (
        <div className="pointer-events-none fixed bottom-36 left-1/2 -translate-x-1/2 z-20">
          <div className="rounded-md border border-[#c9a461]/55 bg-[#0e1311]/[0.94] px-3.5 py-1.5 text-xs font-medium text-[#f4e2b8] shadow-[0_10px_24px_rgba(0,0,0,0.55)] whitespace-nowrap">
            {telemetry.nearbyPrompt}
          </div>
        </div>
      )}

      {/* Floating Specimen Inspection Tooltip */}
      {inspectedSpecimen && inspectedSpecimen.visible && (
        <aside
          aria-label={`${inspectedSpecimen.speciesLabel} inspection`}
          style={{
            transform: `translate3d(${Math.round(
              Math.min(
                Math.max(inspectedSpecimen.screenX, inspectTab === 'encyclopedia' ? 168 : 136),
                Math.max(inspectTab === 'encyclopedia' ? 168 : 136, window.innerWidth - (inspectTab === 'encyclopedia' ? 168 : 136)),
              ),
            )}px, ${Math.round(
              Math.min(
                Math.max(
                  inspectedSpecimen.screenY - 14,
                  Math.min(inspectTab === 'encyclopedia' ? 320 : 156, window.innerHeight - 150),
                ),
                window.innerHeight - 150,
              ),
            )}px, 0) translate(-50%, -100%)`,
          }}
          className={`pointer-events-auto fixed top-0 left-0 z-20 rounded-lg border border-[#c9a461]/40 bg-[#0e1311]/[0.96] px-3.5 py-2.5 shadow-[0_14px_32px_rgba(0,0,0,0.6)] transition-[width] duration-150 ${
            inspectTab === 'encyclopedia' ? 'w-80' : 'w-60'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold leading-tight text-[#f4f1ea] truncate">
                {inspectedSpecimen.speciesLabel}
              </h2>
              {inspectTab === 'encyclopedia' && encyclopediaEntry ? (
                <p className="mt-0.5 text-[11px] italic text-[#9fa79e] truncate">
                  {encyclopediaEntry.scientificName} · {encyclopediaEntry.nativeOrigin}
                </p>
              ) : (
                <p className="mt-0.5 text-[11px] text-[#9fa79e]">Specimen Inspector</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClearInspect}
              aria-label="Close specimen inspection"
              className="rounded p-0.5 text-[#9fa79e] hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#c9a461]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 flex items-center gap-1 rounded-md bg-[#161c19] p-0.5">
            <button
              type="button"
              onClick={() => setInspectTab('status')}
              className={`flex-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                inspectTab === 'status'
                  ? 'bg-[#c9a461] text-[#111614]'
                  : 'text-[#b7beb6] hover:text-white'
              }`}
            >
              Status
            </button>
            <button
              type="button"
              onClick={() => setInspectTab('encyclopedia')}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                inspectTab === 'encyclopedia'
                  ? 'bg-[#c9a461] text-[#111614]'
                  : 'text-[#b7beb6] hover:text-white'
              }`}
            >
              <BookOpen className="h-3 w-3" />
              <span>Botanical Encyclopedia</span>
            </button>
          </div>

          {inspectTab === 'status' ? (
            <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8bfb7]">Growth Maturity</span>
                  <span className="font-mono-tabular font-medium text-[#f0ece3]">
                    {inspectedSpecimen.maturityPercent}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${inspectedSpecimen.maturityPercent}%` }}
                    className="h-full rounded-full bg-[#c9a461] transition-[width] duration-200"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[#b8bfb7]">Health</span>
                <span className={`font-medium ${getHealthTextColor(inspectedSpecimen.healthStatus)}`}>
                  {inspectedSpecimen.healthStatus}
                  <span className="ml-1.5 font-mono-tabular text-[11px] text-[#9fa79e]">
                    ({inspectedSpecimen.hydrationPercent}% moisture)
                  </span>
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-2.5 max-h-60 overflow-y-auto border-t border-white/10 pt-2 pr-1">
              {encyclopediaLoading && (
                <div className="flex items-center gap-2 py-3 text-xs text-[#c9cfc8]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#c9a461]" />
                  <span>Searching botanical records…</span>
                </div>
              )}

              {!encyclopediaLoading && encyclopediaError && (
                <div className="space-y-2 py-1 text-xs">
                  <p className="text-[#e08b67] break-words leading-relaxed">{encyclopediaError}</p>
                  <button
                    type="button"
                    onClick={() => onFetchEncyclopedia(inspectedSpecimen.species, true)}
                    className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-1 text-[11px] font-medium text-[#e9e6dd] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Retry lookup</span>
                  </button>
                </div>
              )}

              {!encyclopediaLoading && !encyclopediaError && encyclopediaEntry && (
                <div className="space-y-2">
                  <ul className="space-y-1.5 text-xs leading-relaxed text-[#d7dcd5]">
                    {encyclopediaEntry.facts.map((fact, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="font-mono-tabular text-[10px] text-[#c9a461] mt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span className="break-words">{fact}</span>
                      </li>
                    ))}
                  </ul>

                  {encyclopediaEntry.sources.length > 0 && (
                    <div className="border-t border-white/10 pt-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-[#9fa79e]">
                        <span>Sources:</span>
                        {encyclopediaEntry.sources.map((src, i) => (
                          <a
                            key={src.uri + i}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[#c9a461] hover:underline max-w-[130px] truncate"
                            title={src.title}
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2.5 left-1/2 h-2.5 w-px -translate-x-1/2 bg-[#c9a461]/55"
          />
        </aside>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 w-[min(940px,95vw)] transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%+16px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onToggleDock}
            aria-label={dockCollapsed ? 'Show Controls' : 'Hide Controls'}
            className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-[#c9a461]/25 bg-[#0e1311]/[0.94] px-3.5 py-1 text-[11px] font-medium text-[#d8ddd6] hover:text-[#f4f1ea] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-[#c9a461]" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-[#c9a461]" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        <section
          aria-label="Estate Controls"
          className="rounded-xl border border-[#c9a461]/25 bg-[#0e1311]/[0.94] px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-[#161c19] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('flora')}
                className={tabBtnClass('flora')}
              >
                Peralatan & Tanaman
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lighting')}
                className={tabBtnClass('lighting')}
              >
                Siang / Malam
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('weather')}
                className={tabBtnClass('weather')}
              >
                Cuaca
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('camera')}
                className={tabBtnClass('camera')}
              >
                POV Kamera
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('avatar')}
                className={tabBtnClass('avatar')}
              >
                Avatar
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden lg:inline text-[11px] text-[#9fa79e]">
                {telemetry.lastActionNote ?? 'WASD jalan · Space lompat · Shift Lock · E interaksi'}
              </span>

              <button
                type="button"
                onClick={onToggleInventory}
                aria-pressed={inventoryOpen}
                title="Buka Tas Perlengkapan & Benih (I)"
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                  inventoryOpen
                    ? 'bg-[#c9a461] text-[#111614] border-[#c9a461]'
                    : 'border-white/15 text-[#e9cb8c] hover:border-[#c9a461]/60 hover:text-white'
                }`}
              >
                <Backpack className="h-3 w-3" />
                <span>Tas (I)</span>
              </button>

              <button
                type="button"
                onClick={onToggleShiftLock}
                title="Toggle Shift-Lock POV (Shift)"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                  telemetry.shiftLock
                    ? 'bg-[#c9a461] text-[#111614] border-[#c9a461]'
                    : 'border-white/15 text-[#c9cfc8] hover:border-white/30 hover:text-white'
                }`}
              >
                {telemetry.shiftLock ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                <span>Shift-Lock</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onAudioToggle}
                  aria-pressed={audioEnabled}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                    audioEnabled
                      ? 'bg-[#4c9a6e] text-[#0c1410] border-[#4c9a6e]'
                      : 'border-white/15 text-[#c9cfc8] hover:border-white/30 hover:text-white'
                  }`}
                >
                  {audioEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
                </button>
                {audioEnabled && (
                  <input
                    aria-label="Ambient Sound Volume"
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={audioVolume}
                    onChange={(e) => onAudioVolumeChange(parseFloat(e.target.value))}
                    className="wardian-slider w-16"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="pt-2.5">
            {activeTab === 'flora' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToolModeChange('inspect')}
                    className={toolBtnClass('inspect', 'brass')}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Inspect</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('hoe')}
                    className={toolBtnClass('hoe', 'amber')}
                  >
                    <Pickaxe className="h-3.5 w-3.5" />
                    <span>Cangkul</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('bucket')}
                    className={toolBtnClass('bucket', 'water')}
                  >
                    <Droplet className="h-3.5 w-3.5" />
                    <span>
                      Ember ({telemetry.inventory.bucketWater}/{telemetry.inventory.maxBucketWater})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('water')}
                    className={toolBtnClass('water', 'water')}
                  >
                    <Droplets className="h-3.5 w-3.5" />
                    <span>Gembor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('fertilize')}
                    className={toolBtnClass('fertilize', 'amber')}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      Pupuk ({telemetry.inventory.fertilizerCount}/{telemetry.inventory.maxFertilizer})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('plant-orchid')}
                    className={toolBtnClass('plant-orchid')}
                  >
                    <Flower2 className="h-3.5 w-3.5" />
                    <span>Orchid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('plant-fern')}
                    className={toolBtnClass('plant-fern')}
                  >
                    <Sprout className="h-3.5 w-3.5" />
                    <span>Fern</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('plant-monstera')}
                    className={toolBtnClass('plant-monstera')}
                  >
                    <Sprout className="h-3.5 w-3.5" />
                    <span>Monstera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('plant-vine')}
                    className={toolBtnClass('plant-vine')}
                  >
                    <Sprout className="h-3.5 w-3.5" />
                    <span>Vine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToolModeChange('prune')}
                    className={toolBtnClass('prune', 'prune')}
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span>Prune</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onResetFlora}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 text-xs font-medium text-[#b9c0b7] hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            )}

            {activeTab === 'lighting' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onLightingPreset('dawn')}
                    className={presetBtnClass(timeOfDay >= 5.5 && timeOfDay < 9)}
                  >
                    <Sunrise className="h-3.5 w-3.5" />
                    <span>Dawn</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLightingPreset('midday')}
                    className={presetBtnClass(timeOfDay >= 9 && timeOfDay < 16)}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>Midday</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLightingPreset('golden')}
                    className={presetBtnClass(timeOfDay >= 16 && timeOfDay < 19.5)}
                  >
                    <Sunset className="h-3.5 w-3.5" />
                    <span>Golden</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLightingPreset('midnight')}
                    className={presetBtnClass(timeOfDay >= 19.5 || timeOfDay < 5.5)}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>Night</span>
                  </button>
                </div>

                <div className="flex flex-1 min-w-[200px] items-center gap-3">
                  <label htmlFor="time-slider" className="text-xs text-[#b7beb6] whitespace-nowrap">
                    Hour
                  </label>
                  <input
                    id="time-slider"
                    type="range"
                    min={0}
                    max={23.95}
                    step={0.05}
                    value={timeOfDay}
                    onChange={(e) => onTimeChange(parseFloat(e.target.value))}
                    className="wardian-slider flex-1"
                  />
                  <span className="font-mono-tabular w-11 text-right text-xs text-[#f0ece3]">
                    {formatHour(timeOfDay)}
                  </span>
                  <button
                    type="button"
                    onClick={onAutoCycleToggle}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                      autoCycle
                        ? 'bg-[#4c9a6e] text-[#0c1410] border-[#4c9a6e]'
                        : 'border-white/10 text-[#c9cfc8] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {autoCycle ? 'Cycle On' : 'Auto Cycle'}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'weather' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onWeatherPreset('clear')}
                    className={presetBtnClass(weather.preset === 'clear')}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onWeatherPreset('rain')}
                    className={presetBtnClass(weather.preset === 'rain')}
                  >
                    <CloudRain className="h-3.5 w-3.5" />
                    <span>Rain</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onWeatherPreset('mist')}
                    className={presetBtnClass(weather.preset === 'mist')}
                  >
                    <CloudFog className="h-3.5 w-3.5" />
                    <span>Mist</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onWeatherPreset('monsoon')}
                    className={presetBtnClass(weather.preset === 'monsoon')}
                  >
                    <Wind className="h-3.5 w-3.5" />
                    <span>Monsoon</span>
                  </button>
                </div>

                <div className="flex flex-1 flex-wrap items-center gap-4 min-w-[260px]">
                  <div className="flex flex-1 items-center gap-2 min-w-[105px]">
                    <span className="text-[11px] text-[#b7beb6] whitespace-nowrap">Rain</span>
                    <input
                      aria-label="Rain Intensity"
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={weather.rainIntensity}
                      onChange={(e) =>
                        onWeatherChange({ rainIntensity: parseFloat(e.target.value) })
                      }
                      className="wardian-slider flex-1"
                    />
                  </div>
                  <div className="flex flex-1 items-center gap-2 min-w-[105px]">
                    <span className="text-[11px] text-[#b7beb6] whitespace-nowrap">Mist</span>
                    <input
                      aria-label="Mist Density"
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={weather.mistDensity}
                      onChange={(e) =>
                        onWeatherChange({ mistDensity: parseFloat(e.target.value) })
                      }
                      className="wardian-slider flex-1"
                    />
                  </div>
                  <div className="flex flex-1 items-center gap-2 min-w-[105px]">
                    <span className="text-[11px] text-[#b7beb6] whitespace-nowrap">Breeze</span>
                    <input
                      aria-label="Breeze Strength"
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={weather.breezeStrength}
                      onChange={(e) =>
                        onWeatherChange({ breezeStrength: parseFloat(e.target.value) })
                      }
                      className="wardian-slider flex-1"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'camera' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['follow', 'Roblox 3rd Person'],
                      ['first-person', 'First-Person (V)'],
                      ['overview', 'Estate Aerial'],
                      ['conservatory', 'Glasshouse'],
                      ['plantation', 'Plantation'],
                      ['pasture', 'Peternakan Sapi'],
                    ] as Array<[CameraPreset, string]>
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onCameraPreset(preset)}
                      className={presetBtnClass(
                        preset === 'first-person'
                          ? telemetry.isFirstPerson || activeCamera === 'first-person'
                          : activeCamera === preset && !telemetry.isFirstPerson,
                      )}
                    >
                      <Compass className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <span className="text-xs text-[#9fa79e] whitespace-nowrap">
                  Scroll zoom ke dalam = First-Person · Shift = Lock · Space = Lompat
                </span>
              </div>
            )}

            {activeTab === 'avatar' && (
              <div className="space-y-2.5">
                {/* Row 1: Presets, Camera Focus & Accessory Toggles */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {AVATAR_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => onAvatarChange(p.config)}
                        className="rounded-md border border-white/12 px-2.5 py-1 text-[11px] font-medium text-[#d5dad3] hover:border-[#c9a461]/60 hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]"
                      >
                        {p.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onAvatarChange({
                          skinColor: SKIN_SWATCHES[Math.floor(Math.random() * SKIN_SWATCHES.length)],
                          hairStyle: HAIR_OPTIONS[Math.floor(Math.random() * HAIR_OPTIONS.length)][0],
                          hairColor: HAIR_SWATCHES[Math.floor(Math.random() * HAIR_SWATCHES.length)],
                          hatStyle: HAT_OPTIONS[Math.floor(Math.random() * HAT_OPTIONS.length)][0],
                          shirtColor: SHIRT_SWATCHES[Math.floor(Math.random() * SHIRT_SWATCHES.length)],
                          apronColor: APRON_SWATCHES[Math.floor(Math.random() * APRON_SWATCHES.length)],
                          trousersColor:
                            TROUSER_SWATCHES[Math.floor(Math.random() * TROUSER_SWATCHES.length)],
                          hasGlasses: Math.random() > 0.45,
                          hasBackpack: Math.random() > 0.35,
                          showApron: Math.random() > 0.3,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2.5 py-1 text-[11px] font-medium text-[#e9cb8c] hover:border-[#c9a461]/60 hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]"
                    >
                      <Shuffle className="h-3 w-3" />
                      <span>Acak</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAvatarChange({ hasGlasses: !avatar.hasGlasses })}
                      className={presetBtnClass(avatar.hasGlasses)}
                    >
                      <span>Kacamata</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAvatarChange({ hasBackpack: !avatar.hasBackpack })}
                      className={presetBtnClass(avatar.hasBackpack)}
                    >
                      <span>Ransel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onAvatarChange({ showApron: !avatar.showApron })}
                      className={presetBtnClass(avatar.showApron)}
                    >
                      <span>Celemek</span>
                    </button>
                    <button
                      type="button"
                      onClick={onFocusAvatar}
                      className="inline-flex items-center gap-1 rounded-md border border-[#c9a461]/45 bg-[#1a221e] px-2.5 py-1 text-[11px] font-medium text-[#e9cb8c] hover:bg-[#232d28] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]"
                    >
                      <User className="h-3 w-3" />
                      <span>Lihat Wajah</span>
                    </button>
                  </div>
                </div>

                {/* Row 2: Hairstyles & Hats */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[11px] text-[#9fa79e]">Rambut:</span>
                    {HAIR_OPTIONS.map(([style, label]) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => onAvatarChange({ hairStyle: style })}
                        className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          avatar.hairStyle === style
                            ? 'bg-[#c9a461] text-[#111614]'
                            : 'bg-[#161c19] text-[#c9cfc8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[11px] text-[#9fa79e]">Topi:</span>
                    {HAT_OPTIONS.map(([style, label]) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => onAvatarChange({ hatStyle: style })}
                        className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          avatar.hatStyle === style
                            ? 'bg-[#c9a461] text-[#111614]'
                            : 'bg-[#161c19] text-[#c9cfc8] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 3: Color Swatches (Skin, Hair, Shirt, Apron, Trousers) */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/10 pt-2">
                  {[
                    { label: 'Kulit', key: 'skinColor' as const, swatches: SKIN_SWATCHES },
                    { label: 'Rambut', key: 'hairColor' as const, swatches: HAIR_SWATCHES },
                    { label: 'Baju', key: 'shirtColor' as const, swatches: SHIRT_SWATCHES },
                    { label: 'Celemek', key: 'apronColor' as const, swatches: APRON_SWATCHES },
                    { label: 'Celana', key: 'trousersColor' as const, swatches: TROUSER_SWATCHES },
                  ].map((group) => (
                    <div key={group.key} className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[#9fa79e]">{group.label}</span>
                      <div className="flex items-center gap-1">
                        {group.swatches.map((hex) => {
                          const active = avatar[group.key].toLowerCase() === hex.toLowerCase();
                          return (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`${group.label} ${hex}`}
                              onClick={() => onAvatarChange({ [group.key]: hex })}
                              style={{ backgroundColor: hex }}
                              className={`h-4 w-4 rounded-full border transition-transform cursor-pointer ${
                                active
                                  ? 'scale-115 border-white ring-1 ring-[#c9a461]'
                                  : 'border-white/25 hover:scale-110'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

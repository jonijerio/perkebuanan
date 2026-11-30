import { useCallback, useEffect, useRef, useState } from 'react';
import { AmbientAudioEngine } from './audio/AmbientAudioEngine';
import { ControlOverlay } from './components/ControlOverlay';
import { InventoryModal } from './components/InventoryModal';
import { DEFAULT_AVATAR_CUSTOMIZATION } from './three/humanPlayer';
import { TerrariumEngine } from './three/TerrariumEngine';
import type {
  AvatarCustomization,
  BotanicalEncyclopediaEntry,
  CameraPreset,
  FloraSpecies,
  InspectedSpecimen,
  LightingPreset,
  TerrariumTelemetry,
  ToolMode,
  WeatherPreset,
  WeatherSettings,
} from './types/terrarium';

const WEATHER_PRESETS: Record<WeatherPreset, WeatherSettings> = {
  clear: {
    preset: 'clear',
    rainIntensity: 0,
    mistDensity: 0.14,
    breezeStrength: 0.18,
    condensation: 0.12,
  },
  rain: {
    preset: 'rain',
    rainIntensity: 0.72,
    mistDensity: 0.35,
    breezeStrength: 0.38,
    condensation: 0.65,
  },
  mist: {
    preset: 'mist',
    rainIntensity: 0,
    mistDensity: 0.88,
    breezeStrength: 0.14,
    condensation: 0.72,
  },
  monsoon: {
    preset: 'monsoon',
    rainIntensity: 1.0,
    mistDensity: 0.68,
    breezeStrength: 0.85,
    condensation: 0.92,
  },
};

const LIGHTING_PRESET_HOURS: Record<LightingPreset, number> = {
  dawn: 6.8,
  midday: 12.8,
  golden: 17.6,
  midnight: 22.8,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TerrariumEngine | null>(null);
  const audioRef = useRef<AmbientAudioEngine | null>(null);

  const [toolMode, setToolMode] = useState<ToolMode>('inspect');
  const [timeOfDay, setTimeOfDay] = useState<number>(11.2);
  const [autoCycle, setAutoCycle] = useState<boolean>(false);
  const [weather, setWeather] = useState<WeatherSettings>(WEATHER_PRESETS.clear);
  const [activeCamera, setActiveCamera] = useState<CameraPreset>('follow');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [inventoryOpen, setInventoryOpen] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [inspectedSpecimen, setInspectedSpecimen] = useState<InspectedSpecimen | null>(null);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [audioVolume, setAudioVolume] = useState<number>(0.65);
  const [avatar, setAvatar] = useState<AvatarCustomization>(() => {
    try {
      const saved = localStorage.getItem('wardian_avatar_v1');
      if (saved) {
        return { ...DEFAULT_AVATAR_CUSTOMIZATION, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage issues
    }
    return DEFAULT_AVATAR_CUSTOMIZATION;
  });

  const encyclopediaCacheRef = useRef<Partial<Record<FloraSpecies, BotanicalEncyclopediaEntry>>>({});
  const encyclopediaInFlightRef = useRef<
    Partial<Record<FloraSpecies, Promise<BotanicalEncyclopediaEntry>>>
  >({});
  const [encyclopediaEntry, setEncyclopediaEntry] = useState<BotanicalEncyclopediaEntry | null>(null);
  const [encyclopediaLoading, setEncyclopediaLoading] = useState<boolean>(false);
  const [encyclopediaError, setEncyclopediaError] = useState<string | null>(null);
  const activeLookupSpeciesRef = useRef<FloraSpecies | null>(null);

  const [telemetry, setTelemetry] = useState<TerrariumTelemetry>({
    specimenCounts: { orchid: 7, fern: 5, monstera: 4, vine: 4 },
    totalSpecimens: 20,
    currentZone: 'Estate Courtyard',
    nearbyPrompt: null,
    shiftLock: false,
    isFirstPerson: false,
    inventory: {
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
    },
    hoveredTarget: null,
    lastActionNote: null,
  });

  // Mount Three.js engine & ambient audio engine once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const audio = new AmbientAudioEngine();
    audioRef.current = audio;

    let engine: TerrariumEngine | null = null;
    try {
      engine = new TerrariumEngine(
        mountEl,
        {
          toolMode: 'inspect',
          timeOfDay: 11.2,
          autoCycle: false,
          weather: WEATHER_PRESETS.clear,
          avatar,
        },
        {
          onTelemetryChange: (next) => {
            setTelemetry(next);
          },
          onInspectChange: (specimen) => {
            setInspectedSpecimen(specimen);
          },
          onToolSync: (mode) => {
            setToolMode(mode);
          },
          onCameraSync: (preset) => {
            setActiveCamera(preset);
          },
          onTimeTick: (nextHour) => {
            setTimeOfDay(nextHour);
          },
          onContextLostChange: (lost) => {
            setContextLost(lost);
          },
        },
      );
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL conservatory.',
      );
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Synchronize ambient audio engine with weather & time of day
  useEffect(() => {
    audioRef.current?.updateEnvironment(timeOfDay, weather);
  }, [timeOfDay, weather]);

  // Clear stale encyclopedia error when inspection closes or changes species
  useEffect(() => {
    if (!inspectedSpecimen) {
      activeLookupSpeciesRef.current = null;
      setEncyclopediaLoading(false);
      setEncyclopediaError(null);
      return;
    }
    if (activeLookupSpeciesRef.current && activeLookupSpeciesRef.current !== inspectedSpecimen.species) {
      setEncyclopediaError(null);
    }
  }, [inspectedSpecimen?.id, inspectedSpecimen?.species]);

  // Keyboard shortcuts: 'I' toggles Inventory Modal, 'H' toggles Dock, 'Escape' closes modal/inspect
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'i' || e.key === 'I') {
        if (!e.repeat) {
          setInventoryOpen((prev) => !prev);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setInventoryOpen((openNow) => {
          if (openNow) return false;
          setToolMode('inspect');
          engineRef.current?.updateState({ toolMode: 'inspect' });
          engineRef.current?.clearInspectedSpecimen();
          return false;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToolModeChange = useCallback((mode: ToolMode) => {
    setToolMode(mode);
    engineRef.current?.updateState({ toolMode: mode });
  }, []);

  const handleResetFlora = useCallback(() => {
    engineRef.current?.resetFlora();
  }, []);

  const handleTimeChange = useCallback((hour: number) => {
    setAutoCycle(false);
    setTimeOfDay(hour);
    engineRef.current?.updateState({ timeOfDay: hour, autoCycle: false });
  }, []);

  const handleAutoCycleToggle = useCallback(() => {
    setAutoCycle((prev) => {
      const next = !prev;
      engineRef.current?.updateState({ autoCycle: next });
      return next;
    });
  }, []);

  const handleLightingPreset = useCallback((preset: LightingPreset) => {
    const hour = LIGHTING_PRESET_HOURS[preset];
    setAutoCycle(false);
    setTimeOfDay(hour);
    engineRef.current?.updateState({ timeOfDay: hour, autoCycle: false });
  }, []);

  const handleWeatherPreset = useCallback((preset: WeatherPreset) => {
    const next = WEATHER_PRESETS[preset];
    setWeather(next);
    engineRef.current?.updateState({ weather: next });
  }, []);

  const handleWeatherChange = useCallback((patch: Partial<WeatherSettings>) => {
    setWeather((prev) => {
      const next: WeatherSettings = {
        ...prev,
        ...patch,
        condensation: Math.min(
          1,
          Math.max(
            patch.condensation ?? prev.condensation,
            (patch.rainIntensity ?? prev.rainIntensity) * 0.72 +
              (patch.mistDensity ?? prev.mistDensity) * 0.58,
          ),
        ),
      };
      engineRef.current?.updateState({ weather: next });
      return next;
    });
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setActiveCamera(preset);
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleAudioToggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = !audioEnabled;
    audio.updateEnvironment(timeOfDay, weather);
    audio.setVolume(audioVolume);
    const active = await audio.setEnabled(next);
    setAudioEnabled(active);
  }, [audioEnabled, audioVolume, timeOfDay, weather]);

  const handleAudioVolumeChange = useCallback((vol: number) => {
    setAudioVolume(vol);
    audioRef.current?.setVolume(vol);
  }, []);

  const handleAvatarChange = useCallback((patch: Partial<AvatarCustomization>) => {
    setAvatar((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('wardian_avatar_v1', JSON.stringify(next));
      } catch {
        // ignore storage issues
      }
      engineRef.current?.updateAvatar(next);
      return next;
    });
  }, []);

  const handleFocusAvatar = useCallback(() => {
    engineRef.current?.focusAvatarPreview();
  }, []);

  const handleFetchEncyclopedia = useCallback(
    async (species: FloraSpecies, refresh = false) => {
      activeLookupSpeciesRef.current = species;

      if (!refresh && encyclopediaCacheRef.current[species]) {
        setEncyclopediaError(null);
        setEncyclopediaLoading(false);
        setEncyclopediaEntry(encyclopediaCacheRef.current[species] ?? null);
        return;
      }

      setEncyclopediaLoading(true);
      setEncyclopediaError(null);
      try {
        let pending = !refresh ? encyclopediaInFlightRef.current[species] : undefined;
        if (!pending) {
          pending = (async () => {
            const res = await fetch('/api/encyclopedia', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ species, refresh }),
            });
            const rawText = await res.text();
            let parsed: (Partial<BotanicalEncyclopediaEntry> & { error?: string }) | null = null;
            if (rawText) {
              try {
                parsed = JSON.parse(rawText) as Partial<BotanicalEncyclopediaEntry> & {
                  error?: string;
                };
              } catch {
                parsed = null;
              }
            }
            if (!res.ok) {
              throw new Error(
                parsed?.error || `Gagal memuat Botanical Encyclopedia (${res.status}).`,
              );
            }
            if (!parsed || !parsed.species || !Array.isArray(parsed.facts)) {
              throw new Error('Format data Botanical Encyclopedia tidak valid.');
            }
            const entry = parsed as BotanicalEncyclopediaEntry;
            encyclopediaCacheRef.current[species] = entry;
            return entry;
          })().finally(() => {
            if (encyclopediaInFlightRef.current[species] === pending) {
              delete encyclopediaInFlightRef.current[species];
            }
          });
          encyclopediaInFlightRef.current[species] = pending;
        }

        const data = await pending;
        if (activeLookupSpeciesRef.current === species) {
          setEncyclopediaEntry(data);
        }
      } catch (err) {
        if (activeLookupSpeciesRef.current === species) {
          setEncyclopediaError(
            err instanceof Error ? err.message : 'Tidak dapat terhubung ke Botanical Encyclopedia.',
          );
        }
      } finally {
        if (activeLookupSpeciesRef.current === species) {
          setEncyclopediaLoading(false);
        }
      }
    },
    [],
  );

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0d1210]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="h-full w-full"
        aria-label="3D Victorian Wardian Glass Terrarium Viewport"
      />

      {/* Graceful fallback if WebGL fails or context is lost */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0d1210]/90 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-[#c9a461]/30 bg-[#131916] p-6">
            <h2 className="font-display text-2xl font-semibold text-[#f4f1ea]">
              {contextLost ? 'Restoring 3D Conservatory' : '3D Graphics Unavailable'}
            </h2>
            <p className="mt-2 text-sm text-[#c2c8c0]">
              {webglError ??
                'The WebGL graphics context was temporarily interrupted and is restoring.'}
            </p>
          </div>
        </div>
      )}

      {/* Minimalist Collapsible HUD Overlay */}
      {!webglError && (
        <ControlOverlay
          toolMode={toolMode}
          onToolModeChange={handleToolModeChange}
          onResetFlora={handleResetFlora}
          timeOfDay={timeOfDay}
          autoCycle={autoCycle}
          onTimeChange={handleTimeChange}
          onAutoCycleToggle={handleAutoCycleToggle}
          onLightingPreset={handleLightingPreset}
          weather={weather}
          onWeatherPreset={handleWeatherPreset}
          onWeatherChange={handleWeatherChange}
          activeCamera={activeCamera}
          onCameraPreset={handleCameraPreset}
          onToggleShiftLock={() => engineRef.current?.toggleShiftLock()}
          avatar={avatar}
          onAvatarChange={handleAvatarChange}
          onFocusAvatar={handleFocusAvatar}
          telemetry={telemetry}
          inspectedSpecimen={inspectedSpecimen}
          onClearInspect={() => {
            activeLookupSpeciesRef.current = null;
            setEncyclopediaLoading(false);
            setEncyclopediaError(null);
            engineRef.current?.clearInspectedSpecimen();
          }}
          encyclopediaEntry={
            inspectedSpecimen
              ? encyclopediaEntry?.species === inspectedSpecimen.species
                ? encyclopediaEntry
                : encyclopediaCacheRef.current[inspectedSpecimen.species] ?? null
              : null
          }
          encyclopediaLoading={encyclopediaLoading}
          encyclopediaError={encyclopediaError}
          onFetchEncyclopedia={handleFetchEncyclopedia}
          audioEnabled={audioEnabled}
          audioVolume={audioVolume}
          onAudioToggle={handleAudioToggle}
          onAudioVolumeChange={handleAudioVolumeChange}
          inventoryOpen={inventoryOpen}
          onToggleInventory={() => setInventoryOpen((prev) => !prev)}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setDockCollapsed((prev) => !prev)}
        />
      )}

      {/* Visual Inventory Modal ('I') */}
      {!webglError && (
        <InventoryModal
          open={inventoryOpen}
          inventory={telemetry.inventory}
          activeTool={toolMode}
          onClose={() => setInventoryOpen(false)}
          onSelectTool={handleToolModeChange}
        />
      )}
    </main>
  );
}

import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine, HudSnapshot } from './game/engine';
import {
  loadSaveData,
  persistSaveData,
  PlayerSaveData,
  GameSettings,
} from './game/saveData';
import {
  VehicleCustomization,
  createDefaultCustomization,
  getVehicleById,
} from './game/vehicles';
import { CAREER_EVENTS, CareerEvent, getTierForRep } from './game/careerData';
import { WorldPoi } from './game/worldData';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { WorldMapModal } from './components/WorldMapModal';
import { GarageModal } from './components/GarageModal';
import { CareerModal } from './components/CareerModal';
import { SettingsModal } from './components/SettingsModal';
import { PauseModal } from './components/PauseModal';

type AppScreen = 'menu' | 'world' | 'garage' | 'collection';
type ActiveOverlay = 'none' | 'map' | 'career' | 'settings' | 'pause' | 'exit';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  rpm: 1000,
  gear: 1,
  nitro: 100,
  fuel: 100,
  condition: 100,
  isDrifting: false,
  inCar: true,
  cameraMode: 'third',
  vehicleName: 'Ferrari 458 Italia',
  regionName: 'Modern Downtown',
  timeOfDay: 17.6,
  timeLabel: 'Sunset Rush',
  weather: 'sunset',
  wantedLevel: 0,
  playerX: 4,
  playerZ: 120,
  heading: Math.PI,
  gpsDistanceM: 0,
  gpsInstruction: '',
  gpsTargetName: '',
  nearbyPoi: null,
  activeEventTitle: null,
  eventCheckpointIdx: 0,
  eventCheckpointTotal: 0,
  eventTimeLeft: 0,
  menuShowcaseName: 'Ferrari 458 Italia',
  doorsOpen: false,
  damageOverall: 0,
  lastImpactZone: null,
  damageZones: {
    front: 0,
    rear: 0,
    left: 0,
    right: 0,
    headlightsBroken: false,
    taillightsBroken: false,
  },
  weatherLabel: 'Sunset',
  activeCityEventTitle: null,
  activeCityEventDetail: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<PlayerSaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const [garagePreviewId, setGaragePreviewId] = useState(save.selectedVehicleId);
  const [glbRev, setGlbRev] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const saveRef = useRef(save);
  saveRef.current = save;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const updateSave = useCallback((updater: (prev: PlayerSaveData) => PlayerSaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  // Mount Three.js engine ONCE inside isolated container div
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const initialSave = saveRef.current;
    const initialCust =
      initialSave.customizations[initialSave.selectedVehicleId] ??
      createDefaultCustomization(getVehicleById(initialSave.selectedVehicleId));

    const engine = new GameEngine(el, initialSave.settings, initialSave.selectedVehicleId, initialCust, {
      onHudUpdate: (snap) => setHud(snap),
      onEventFinish: (evt, elapsedSec, won) => {
        if (won) {
          updateSave((prev) => {
            const best = prev.bestTimes[evt.id];
            return {
              ...prev,
              money: prev.money + evt.rewardMoney,
              reputation: prev.reputation + evt.rewardRep,
              completedEventIds: prev.completedEventIds.includes(evt.id)
                ? prev.completedEventIds
                : [...prev.completedEventIds, evt.id],
              bestTimes: {
                ...prev.bestTimes,
                [evt.id]: best === undefined ? elapsedSec : Math.min(best, elapsedSec),
              },
            };
          });
          showToast(`Victory! +$${evt.rewardMoney.toLocaleString()} · +${evt.rewardRep} REP (${elapsedSec.toFixed(1)}s)`);
        } else {
          showToast(`Event timed out — try again from Career Mode.`);
        }
      },
      onInteractPoi: (poi: WorldPoi) => {
        if (poi.kind === 'garage') {
          setGaragePreviewId(saveRef.current.selectedVehicleId);
          setScreen('garage');
          setOverlay('none');
          engineRef.current?.setMode('garage');
        } else if (poi.kind === 'dealership') {
          setGaragePreviewId(saveRef.current.selectedVehicleId);
          setScreen('collection');
          setOverlay('none');
          engineRef.current?.setMode('garage');
        } else if (poi.kind === 'gas_station') {
          engineRef.current?.serviceVehicle();
          showToast('Vehicle refueled, repaired & nitro topped up!');
        } else if (poi.kind === 'car_wash') {
          engineRef.current?.serviceVehicle();
          showToast(`${poi.name}: washed, polished & all body damage repaired!`);
        } else if (poi.kind === 'choyxona') {
          showToast(`Fresh green tea & plov at ${poi.name}!`);
        } else if (poi.kind === 'cafe' || poi.kind === 'restaurant') {
          showToast(`Enjoying a bite at ${poi.name}!`);
        } else if (poi.kind === 'race_event' && poi.eventId) {
          const evt = CAREER_EVENTS.find((e) => e.id === poi.eventId);
          if (evt) engineRef.current?.startCareerEvent(evt);
        } else {
          showToast(`Visited ${poi.name}`);
        }
      },
      onTriggerCollisionHeat: () => {
        showToast('Police alerted! Lose sight to clear Wanted Stars.');
      },
    });

    engineRef.current = engine;

    // Support ?autostart=1 for instant gameplay entry
    if (new URLSearchParams(window.location.search).get('autostart') === '1') {
      engine.setMode('world');
      setScreen('world');
      document.body.dataset.state = 'playing';
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [updateSave, showToast]);

  // Sync body dataset state for accessibility & state inspection
  useEffect(() => {
    if (screen === 'menu' && overlay === 'none') {
      document.body.dataset.state = 'title';
    } else if (overlay === 'pause') {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
    engineRef.current?.setPaused(overlay !== 'none');
  }, [screen, overlay]);

  // Global hotkeys (Enter/Space on Title, M map, Esc pause)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (screen === 'menu' && overlay === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        (document.activeElement as HTMLElement)?.blur();
        engineRef.current?.setMode('world');
        setScreen('world');
        return;
      }
      if (e.code === 'Escape') {
        if (overlay !== 'none') {
          setOverlay('none');
        } else if (screen === 'garage' || screen === 'collection') {
          engineRef.current?.setMode('world');
          setScreen('world');
        } else if (screen === 'world') {
          setOverlay('pause');
        }
      }
      if (screen === 'world' && e.code === saveRef.current.settings.keyBindings.map) {
        setOverlay((prev) => (prev === 'map' ? 'none' : 'map'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, overlay]);

  const enterWorld = () => {
    (document.activeElement as HTMLElement)?.blur();
    engineRef.current?.setMode('world', true);
    setScreen('world');
    setOverlay('none');
  };

  const openGarageScreen = (mode: 'garage' | 'collection') => {
    setGaragePreviewId(save.selectedVehicleId);
    engineRef.current?.setMode('garage', true);
    setScreen(mode);
    setOverlay('none');
  };

  const handleChangeSettings = (next: GameSettings) => {
    updateSave((prev) => ({ ...prev, settings: next }));
    engineRef.current?.updateSettings(next);
  };

  const tier = getTierForRep(save.reputation);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d14]">
      {/* Isolated WebGL Canvas Container (never unmounts on React HUD updates) */}
      <div ref={mountRef} data-testid="game-canvas-mount" className="fixed inset-0 w-full h-full" />

      {/* Main Menu Overlay */}
      {screen === 'menu' && overlay === 'none' && (
        <MainMenu
          activeShowcaseIndex={showcaseIdx}
          onChangeShowcase={(idx) => {
            const norm = ((idx % 5) + 5) % 5;
            setShowcaseIdx(norm);
            engineRef.current?.setMenuShowcaseIndex(norm);
          }}
          onPlay={enterWorld}
          onCareer={() => setOverlay('career')}
          onFreeRoam={enterWorld}
          onGarage={() => openGarageScreen('garage')}
          onCollection={() => openGarageScreen('collection')}
          onSettings={() => setOverlay('settings')}
          onExit={() => setOverlay('exit')}
          money={save.money}
          tierName={tier.name}
        />
      )}

      {/* Playing HUD */}
      {screen === 'world' && (
        <GameHUD
          hud={hud}
          money={save.money}
          reputation={save.reputation}
          tierName={tier.name}
          muted={save.settings.audioMuted}
          gpsRoute={engineRef.current?.getGpsRoute() ?? []}
          trafficBlips={engineRef.current?.getTrafficBlips() ?? []}
          onToggleMute={() => handleChangeSettings({ ...save.settings, audioMuted: !save.settings.audioMuted })}
          onOpenPause={() => setOverlay('pause')}
          onOpenMap={() => setOverlay('map')}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleDoors={() => engineRef.current?.toggleDoors()}
          onOpenGarage={() => openGarageScreen('garage')}
          onInteract={() => {
            if (hud.nearbyPoi) {
              const poi = hud.nearbyPoi;
              if (poi.kind === 'garage') openGarageScreen('garage');
              else if (poi.kind === 'dealership') openGarageScreen('collection');
              else if (poi.kind === 'gas_station') {
                engineRef.current?.serviceVehicle();
                showToast('Refueled, repaired & nitro topped up!');
              } else if (poi.kind === 'car_wash') {
                engineRef.current?.serviceVehicle();
                showToast(`${poi.name}: washed, polished & all body damage repaired!`);
              } else if (poi.kind === 'choyxona') {
                showToast(`Fresh green tea & plov at ${poi.name}!`);
              } else if (poi.kind === 'cafe' || poi.kind === 'restaurant') {
                showToast(`Enjoying a bite at ${poi.name}!`);
              } else if (poi.kind === 'race_event' && poi.eventId) {
                const evt = CAREER_EVENTS.find((e) => e.id === poi.eventId);
                if (evt) engineRef.current?.startCareerEvent(evt);
              } else {
                showToast(`Visited ${poi.name}`);
              }
            }
          }}
        />
      )}

      {/* Interactive 3D Garage & Car Collection */}
      {(screen === 'garage' || screen === 'collection') && (
        <GarageModal
          mode={screen}
          money={save.money}
          careerTier={tier.level}
          ownedIds={save.ownedVehicleIds}
          selectedId={save.selectedVehicleId}
          customizations={save.customizations}
          activePreviewId={garagePreviewId}
          onPreviewVehicle={(id, cust) => {
            setGaragePreviewId(id);
            engineRef.current?.setGarageVehicle(id, cust);
          }}
          onUpdateCustomization={(id, cust: VehicleCustomization, cost: number) => {
            updateSave((prev) => ({
              ...prev,
              money: Math.max(0, prev.money - cost),
              customizations: { ...prev.customizations, [id]: cust },
            }));
            engineRef.current?.setGarageVehicle(id, cust);
            if (id === save.selectedVehicleId) {
              engineRef.current?.setPlayerVehicle(id, cust);
            }
          }}
          onBuyVehicle={(id, price) => {
            const spec = getVehicleById(id);
            const cust = save.customizations[id] ?? createDefaultCustomization(spec);
            updateSave((prev) => ({
              ...prev,
              money: prev.money - price,
              ownedVehicleIds: prev.ownedVehicleIds.includes(id) ? prev.ownedVehicleIds : [...prev.ownedVehicleIds, id],
              selectedVehicleId: id,
              customizations: { ...prev.customizations, [id]: cust },
            }));
            engineRef.current?.setPlayerVehicle(id, cust);
            showToast(`Purchased ${spec.name}!`);
          }}
          onSellVehicle={(id, value) => {
            updateSave((prev) => {
              const remaining = prev.ownedVehicleIds.filter((x) => x !== id);
              const nextSel = remaining.includes(prev.selectedVehicleId) ? prev.selectedVehicleId : remaining[0];
              return {
                ...prev,
                money: prev.money + value,
                ownedVehicleIds: remaining,
                selectedVehicleId: nextSel,
              };
            });
            showToast(`Sold vehicle for $${value.toLocaleString()}`);
          }}
          onSelectVehicle={(id) => {
            const cust = save.customizations[id] ?? createDefaultCustomization(getVehicleById(id));
            updateSave((prev) => ({ ...prev, selectedVehicleId: id }));
            engineRef.current?.setPlayerVehicle(id, cust);
            showToast(`${getVehicleById(id).name} ready to drive.`);
          }}
          importedGlbName={
            glbRev >= 0
              ? engineRef.current?.getImportedGlbMeta(garagePreviewId)?.fileName ?? null
              : null
          }
          onImportGlb={(id, file) => {
            void engineRef.current
              ?.importVehicleGlb(id, file)
              .then((meta) => {
                setGlbRev((n) => n + 1);
                showToast(`Loaded ${meta.fileName} onto ${getVehicleById(id).name}!`);
              })
              .catch(() => {
                showToast('Could not read that .glb/.gltf file. Try a standard glTF 2.0 export.');
              });
          }}
          onFlipGlb={(id) => {
            void engineRef.current?.flipVehicleGlbForward(id).then(() => {
              setGlbRev((n) => n + 1);
              showToast('Rotated model orientation 180°.');
            });
          }}
          onRemoveGlb={(id) => {
            void engineRef.current?.removeVehicleGlb(id).then(() => {
              setGlbRev((n) => n + 1);
              showToast(`Restored built-in ${getVehicleById(id).name} model.`);
            });
          }}
          onClose={enterWorld}
        />
      )}

      {/* World Map & GPS Modal */}
      {overlay === 'map' && (
        <WorldMapModal
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          gpsRoute={engineRef.current?.getGpsRoute() ?? []}
          onSelectGps={(x, z, name) => {
            engineRef.current?.setGpsDestination(x, z, name);
            showToast(`GPS set to ${name}`);
          }}
          onClearGps={() => {
            engineRef.current?.clearGpsDestination();
            showToast('GPS route cleared');
          }}
          onFastTravel={(x, z, name) => {
            engineRef.current?.fastTravel(x, z);
            setOverlay('none');
            showToast(`Traveled to ${name}`);
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Career Mode Modal */}
      {overlay === 'career' && (
        <CareerModal
          reputation={save.reputation}
          completedIds={save.completedEventIds}
          bestTimes={save.bestTimes}
          onStartEvent={(evt: CareerEvent) => {
            setOverlay('none');
            setScreen('world');
            engineRef.current?.startCareerEvent(evt);
            showToast(`Started: ${evt.title}`);
          }}
          onSetGps={(evt: CareerEvent) => {
            engineRef.current?.setGpsDestination(evt.startX, evt.startZ, evt.title);
            setOverlay('none');
            if (screen === 'menu') enterWorld();
            showToast(`GPS set to ${evt.title}`);
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Settings Modal */}
      {overlay === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onChange={handleChangeSettings}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Pause Modal */}
      {overlay === 'pause' && (
        <PauseModal
          onResume={() => setOverlay('none')}
          onMap={() => setOverlay('map')}
          onGarage={() => openGarageScreen('garage')}
          onCareer={() => setOverlay('career')}
          onSettings={() => setOverlay('settings')}
          onMainMenu={() => {
            setOverlay('none');
            setScreen('menu');
            engineRef.current?.setMode('menu');
          }}
        />
      )}

      {/* Exit Game confirmation */}
      {overlay === 'exit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-sm w-full rounded-lg border border-white/15 bg-[#111526] p-6 text-center">
            <h2 className="font-display text-xl font-bold text-white mb-2">Progress Saved</h2>
            <p className="text-xs text-white/70 mb-5">
              Your career, money, and customized vehicles are automatically saved. You can safely close this tab or jump back into Sunset Horizon.
            </p>
            <button
              type="button"
              onClick={() => setOverlay('none')}
              className="px-5 py-2 rounded bg-[#ec4899] hover:bg-[#db2777] text-sm font-semibold text-white cursor-pointer"
            >
              Return to Menu
            </button>
          </div>
        </div>
      )}

      {/* Discreet Toast Notification */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md border border-pink-400/60 bg-[#140d21]/95 text-xs font-semibold text-white pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}

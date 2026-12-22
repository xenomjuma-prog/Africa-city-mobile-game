import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { CinematicOverlay } from './components/Cinematic/CinematicOverlay';
import { EndingCreditsOverlay } from './components/Cinematic/EndingCreditsOverlay';
import {
  MalikIndoorSceneOverlay,
  type ActiveMalikSceneState,
} from './components/Cinematic/MalikIndoorSceneOverlay';
import { DialogueOverlay } from './components/Dialogue/DialogueOverlay';
import { EngineDiagnosticsPanel } from './components/Diagnostics/EngineDiagnosticsPanel';
import { GameHUD } from './components/GameHUD/GameHUD';
import { AccommodationModal } from './components/Menus/AccommodationModal';
import { MainMenu } from './components/Menus/MainMenu';
import { PauseMenu, type PauseTab, type ShopSubTab } from './components/Menus/PauseMenu';
import { GameEngine } from './game/engine/GameEngine';
import { useAppUpdate, UpdateBanner } from './hooks/useAppUpdate';

const CharacterShowcaseModal = lazy(
  () => import('./components/Showcase/CharacterShowcaseModal'),
);
import { WorldAtlasModal } from './components/Echoes/WorldAtlasModal';
import { MemoryJournalModal } from './components/Echoes/MemoryJournalModal';
import { EpisodeChoiceModal } from './components/Echoes/EpisodeChoiceModal';
import { RegionInteriorModal } from './components/Echoes/RegionInteriorModal';
import type { EpisodeDef } from './game/story/EchoesBibleData';
import {
  DEFAULT_SETTINGS,
  type ActiveCinematicState,
  type EndingId,
  type GameMode,
  type GameSettings,
  type GameToast,
  type HudSnapshot,
  type MissionTitleCard,
  type SaveData,
} from './game/types';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { GeminiService } from './services/GeminiService';
import { SaveService } from './services/SaveService';
import { ACTIVE_ENTRY_MISSION_ID } from './game/story/StoryCatalog';
import { detectLegacyCampaignId } from './game/story/LEGACY_ARCHIVED_CAMPAIGNS';

function formatSavedTime(ts: number | null): string | null {
  if (!ts) return null;
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return null;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const titleCardTimerRef = useRef<number | null>(null);
  const savedDataRef = useRef<SaveData | null>(null);
  const [sprintToggled, setSprintToggled] = useState(false);

  const isOnline = useOnlineStatus();
  const updateState = useAppUpdate();
  const [aiConfigured, setAiConfigured] = useState(true);
  const [hasSave, setHasSave] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [mode, setMode] = useState<GameMode>('menu');
  const [activeNpcId, setActiveNpcId] = useState<string | null>(null);
  const [pauseTab, setPauseTab] = useState<PauseTab>('overview');
  const [shopTab, setShopTab] = useState<ShopSubTab>('wardrobe');
  const [menuSettingsOpen, setMenuSettingsOpen] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('inspect') === 'character';
    } catch {
      return false;
    }
  });
  const [settings, setSettings] = useState<GameSettings>({ ...DEFAULT_SETTINGS });
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [cinematicState, setCinematicState] = useState<ActiveCinematicState | null>(null);
  const [malikSceneState, setMalikSceneState] = useState<ActiveMalikSceneState | null>(null);
  const [housingModalOpen, setHousingModalOpen] = useState(false);
  const [housingRequired, setHousingRequired] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [activeChoiceEpisode, setActiveChoiceEpisode] = useState<EpisodeDef | null>(null);
  const [activeRegionInterior, setActiveRegionInterior] = useState<{
    id: string;
    name: string;
    summary: string;
  } | null>(null);
  const [titleCard, setTitleCard] = useState<MissionTitleCard | null>(null);
  const [activeEndingId, setActiveEndingId] = useState<EndingId | null>(null);
  const [interiorFading, setInteriorFading] = useState(false);
  const [buildings, setBuildings] = useState<
    Array<{ x: number; z: number; w: number; d: number; color: string }>
  >([]);
  const [toast, setToast] = useState<GameToast | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const modeRef = useRef<GameMode>('menu');
  modeRef.current = mode;
  const settingsRef = useRef<GameSettings>(settings);
  settingsRef.current = settings;
  const cinematicRef = useRef<ActiveCinematicState | null>(null);
  cinematicRef.current = cinematicState;
  const malikSceneRef = useRef<ActiveMalikSceneState | null>(null);
  malikSceneRef.current = malikSceneState;

  const pushToast = useCallback((nextToast: GameToast) => {
    setToast(nextToast);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const pushTitleCard = useCallback((card: MissionTitleCard) => {
    setTitleCard(card);
    if (titleCardTimerRef.current !== null) {
      window.clearTimeout(titleCardTimerRef.current);
    }
    const durationMs = card.tone === 'start' ? 5600 : 4200;
    titleCardTimerRef.current = window.setTimeout(() => {
      setTitleCard(null);
      titleCardTimerRef.current = null;
    }, durationMs);
  }, []);

  // Initialize Three.js GameEngine exactly once inside isolated container ref
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(el, {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onStartDialogue: (npcId) => {
          if (npcId === 'malik' && engineRef.current?.shouldRedirectMalikToCafe()) {
            engineRef.current.triggerMalikCafeCue();
            return;
          }
          setActiveNpcId(npcId);
          setMode('dialogue');
          engineRef.current?.setMode('dialogue', npcId);
        },
        onOpenShop: (sub) => {
          setHousingModalOpen(false);
          setShopTab(sub);
          setPauseTab('shop');
          setMode('paused');
          engineRef.current?.setMode('paused');
        },
        onOpenHousing: (required) => {
          setActiveNpcId(null);
          setMenuSettingsOpen(false);
          setHousingRequired(required);
          setHousingModalOpen(true);
          setMode('paused');
          engineRef.current?.setMode('paused');
        },
        onMalikSceneChange: (state) => {
          malikSceneRef.current = state;
          setMalikSceneState(state);
          if (state) {
            setHousingModalOpen(false);
            setActiveNpcId(null);
            setMenuSettingsOpen(false);
            setMode('cinematic');
          } else if (modeRef.current === 'cinematic' && !cinematicRef.current) {
            setMode('playing');
          }
        },
        onTogglePause: () => {
          const eng = engineRef.current;
          if (!eng) return;
          if (modeRef.current === 'playing') {
            setPauseTab('overview');
            setMode('paused');
            eng.setMode('paused');
          } else if (modeRef.current === 'paused') {
            setHousingModalOpen(false);
            setMode('playing');
            eng.setMode('playing');
          }
        },
        onToast: (t) => pushToast(t),
        onTitleCard: (card) => pushTitleCard(card),
        onCinematicChange: (state) => {
          cinematicRef.current = state;
          setCinematicState(state);
          if (state) {
            setHousingModalOpen(false);
            setActiveNpcId(null);
            setMenuSettingsOpen(false);
            setMode('cinematic');
          } else if (modeRef.current === 'cinematic' && !malikSceneRef.current) {
            setMode('playing');
          }
        },
        onEndingReached: (endingId) => {
          setCinematicState(null);
          setActiveEndingId(endingId);
          setMode('credits');
        },
        onAutoSave: (data) => {
          void SaveService.saveGame(data).then(() => {
            savedDataRef.current = data;
            setHasSave(true);
            setLastSavedAt(data.savedAt);
          });
        },
        onContextLost: (lost) => setContextLost(lost),
        onInteriorFade: (opaque) => setInteriorFading(opaque),
        onToggleDiagnostics: () => {
          const next = {
            ...settingsRef.current,
            showDiagnosticsPanel: !settingsRef.current.showDiagnosticsPanel,
          };
          settingsRef.current = next;
          setSettings(next);
          engineRef.current?.applySettings(next);
        },
      });
      engineRef.current = engine;
      setBuildings(engine.minimapBuildings);
    } catch (err) {
      console.error('WebGL initialization failed:', err);
      setWebglError('WebGL 3D rendering is unavailable on this browser or device.');
    }

    // Load any existing IndexedDB local save
    void SaveService.loadGame().then((saved) => {
      if (saved) {
        savedDataRef.current = saved;
        setHasSave(true);
        setLastSavedAt(saved.savedAt);
        setSettings(saved.settings);
        engine?.loadSaveData(saved);
      }
    });

    // Check backend Gemini API availability
    void GeminiService.checkHealth().then((info) => {
      setAiConfigured(info.aiConfigured);
    });

    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (titleCardTimerRef.current !== null) window.clearTimeout(titleCardTimerRef.current);
      engine?.dispose();
      engineRef.current = null;
    };
  }, [pushToast, pushTitleCard]);

  // Re-check backend health when device returns online
  useEffect(() => {
    if (isOnline) {
      void GeminiService.checkHealth().then((info) => setAiConfigured(info.aiConfigured));
    }
  }, [isOnline]);

  // Auto-save when player backgrounds the tab or app on Android
  useEffect(() => {
    const flushSave = () => {
      const eng = engineRef.current;
      if (!eng) return;
      if (
        modeRef.current === 'playing' ||
        modeRef.current === 'dialogue' ||
        modeRef.current === 'cinematic'
      ) {
        const data = eng.exportSaveData();
        savedDataRef.current = data;
        setHasSave(true);
        setLastSavedAt(data.savedAt);
        void SaveService.saveGame(data);
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flushSave);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flushSave);
    };
  }, []);

  const isLegacySave = Boolean(
    hasSave &&
      savedDataRef.current &&
      detectLegacyCampaignId({
        activeMissionId: savedDataRef.current.activeMissionId,
        completedMissionIds: savedDataRef.current.completedMissionIds,
        decisions: savedDataRef.current.story?.decisions,
      }) !== null &&
      !savedDataRef.current.story?.storyFlags?.migratedFromLegacyCampaign
  );

  const updateRequired =
    updateState.updateAvailable || updateState.isUpdating || updateState.updateSuccess;

  const handlePlay = () => {
    if (updateRequired) return;
    const eng = engineRef.current;
    if (!eng) return;
    eng.unlockAudio();
    setMenuSettingsOpen(false);
    const curSave = savedDataRef.current;
    const needsEchoesIntro =
      !hasSave ||
      (!isLegacySave &&
        curSave?.activeMissionId === ACTIVE_ENTRY_MISSION_ID &&
        (curSave?.completedMissionIds.length ?? 0) === 0 &&
        !curSave?.story?.seenCinematics.includes('echoes_game_intro'));
    if (needsEchoesIntro) {
      eng.startEchoesCampaign();
      return;
    }
    setMode('playing');
    eng.setMode('playing');
  };

  const handleMigrateLegacySave = async () => {
    if (updateRequired) return;
    const eng = engineRef.current;
    const cur = savedDataRef.current;
    if (!eng || !cur) return;
    eng.unlockAudio();
    setMenuSettingsOpen(false);
    const migrated = await SaveService.migrateLegacySaveToEchoes(cur);
    savedDataRef.current = migrated;
    setHasSave(true);
    setLastSavedAt(migrated.savedAt);
    setSettings(migrated.settings);
    eng.loadSaveData(migrated);
    eng.startEchoesCampaign();
  };

  const handleWatchIntro = () => {
    if (updateRequired) return;
    const eng = engineRef.current;
    if (!eng) return;
    eng.unlockAudio();
    setMenuSettingsOpen(false);
    if (!hasSave) {
      eng.startEchoesCampaign();
      return;
    }
    eng.replayIntroMovie();
  };

  const handleNewGame = async () => {
    if (updateRequired) return;
    const eng = engineRef.current;
    if (!eng) return;
    eng.unlockAudio();
    const fresh = await SaveService.resetGame();
    savedDataRef.current = fresh;
    setHasSave(false);
    setLastSavedAt(null);
    setSettings(fresh.settings);
    setSprintToggled(false);
    setActiveEndingId(null);
    setHousingModalOpen(false);
    setMalikSceneState(null);
    eng.setTouchSprint(false);
    eng.loadSaveData(fresh);
    setMenuSettingsOpen(false);
    eng.startEchoesCampaign();
  };

  const handleSave = async () => {
    const eng = engineRef.current;
    if (!eng) return;
    const data = eng.exportSaveData();
    await SaveService.saveGame(data);
    savedDataRef.current = data;
    setHasSave(true);
    setLastSavedAt(data.savedAt);
  };

  const handleResetSave = async () => {
    const eng = engineRef.current;
    if (!eng) return;
    const fresh = await SaveService.resetGame();
    savedDataRef.current = fresh;
    setHasSave(false);
    setLastSavedAt(null);
    setSettings(fresh.settings);
    setSprintToggled(false);
    setActiveEndingId(null);
    setHousingModalOpen(false);
    setMalikSceneState(null);
    eng.setTouchSprint(false);
    eng.loadSaveData(fresh);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    const eng = engineRef.current;
    if (eng) {
      eng.applySettings(next);
      void SaveService.saveGame(eng.exportSaveData());
    }
  };

  const handleOpenPause = (tab: PauseTab = 'overview') => {
    setPauseTab(tab);
    setMode('paused');
    engineRef.current?.setMode('paused');
  };

  const handleClosePause = () => {
    if (menuSettingsOpen) {
      setMenuSettingsOpen(false);
      return;
    }
    setMode('playing');
    engineRef.current?.setMode('playing');
  };

  const handleReturnToTitle = async () => {
    await handleSave();
    setMode('menu');
    setActiveNpcId(null);
    setCinematicState(null);
    setMalikSceneState(null);
    setHousingModalOpen(false);
    setActiveEndingId(null);
    engineRef.current?.setMode('menu');
    void updateState.checkForUpdates();
  };

  const handleToggleSprint = () => {
    setSprintToggled((prev) => {
      const next = !prev;
      engineRef.current?.setTouchSprint(next);
      return next;
    });
  };

  const handleReplayIntroFromPause = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.unlockAudio();
    eng.replayIntroMovie();
  };

  const handleReplayFinale = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.unlockAudio();
    setActiveEndingId(null);
    eng.replayFinaleForEnding();
  };

  const handleContinueFreeRoam = () => {
    const eng = engineRef.current;
    setActiveEndingId(null);
    setMode('playing');
    eng?.exitCreditsToFreeRoam();
  };

  const missionsList = engineRef.current?.getMissions() ?? [];

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-[#0d1117]">
      <UpdateBanner updateState={updateState} blockingGate={mode === 'menu'} />
      {/* Isolated WebGL mount container (never torn down by React HUD updates) */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Graceful fallback if WebGL unavailable or context lost */}
      {(webglError || contextLost) && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d1117] p-6 text-center">
          <h1 className="font-display text-4xl font-bold text-[#f3b444]">AFRICA CITY</h1>
          <p className="mt-3 max-w-md text-sm text-white/80">
            {webglError || 'Graphics context paused — waiting for GPU recovery.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-[#e59a24] px-5 py-2.5 text-sm font-semibold text-[#0d1117] cursor-pointer"
          >
            Reload City
          </button>
        </div>
      )}

      {/* Main Menu over live orbiting 3D Mji Mkuu */}
      {mode === 'menu' && !menuSettingsOpen && !showcaseOpen && (
        <MainMenu
          hasSave={hasSave}
          savedAtLabel={formatSavedTime(lastSavedAt)}
          isOnline={isOnline}
          isLegacySave={isLegacySave}
          updateRequired={updateRequired}
          onPlay={handlePlay}
          onWatchIntro={handleWatchIntro}
          onNewGame={() => void handleNewGame()}
          onOpenSettings={() => setMenuSettingsOpen(true)}
          onOpenCharacters={() => setShowcaseOpen(true)}
          onMigrateLegacySave={() => void handleMigrateLegacySave()}
        />
      )}

      {/* Lazy-loaded 3D Character Studio (zero impact on gameplay chunk) */}
      {showcaseOpen && (
        <Suspense fallback={null}>
          <CharacterShowcaseModal onClose={() => setShowcaseOpen(false)} />
        </Suspense>
      )}

      {/* Active Gameplay HUD & Touch Controls */}
      {mode === 'playing' && hud && (
        <GameHUD
          hud={hud}
          settings={settings}
          buildings={buildings}
          isOnline={isOnline}
          sprintToggled={sprintToggled}
          toast={toast}
          titleCard={titleCard}
          onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
          onToggleSprint={handleToggleSprint}
          onJumpChange={(pressed) => engineRef.current?.setTouchJump(pressed)}
          onInteract={() => engineRef.current?.triggerInteract()}
          onServiceAction={(service) => engineRef.current?.triggerServiceAction(service)}
          onExitInterior={() => engineRef.current?.exitInterior()}
          onVehicleToggle={() => engineRef.current?.triggerVehicleToggle()}
          onDriveUpdate={(t, r, s, b, h) => engineRef.current?.setTouchDrive(t, r, s, b, h)}
          onFlightUpdate={(next) => engineRef.current?.setTouchFlight(next)}
          onCycleTransportCamera={() => engineRef.current?.cycleTransportCamera()}
          onToggleTrainHold={() => engineRef.current?.toggleTrainHold()}
          onSelectTrainDestination={(id) => engineRef.current?.selectTrainDestination(id)}
          onSkipTrainStation={() => engineRef.current?.skipTrainToStation()}
          onTrainHorn={() => engineRef.current?.soundTrainHorn()}
          onAutoLineupAircraft={() => engineRef.current?.autoLineupAircraft()}
          onToggleAircraftGear={() => engineRef.current?.toggleAircraftGear()}
          onToggleAircraftSeat={() => engineRef.current?.toggleAircraftSeat()}
          onToggleMatatuMusic={() => engineRef.current?.toggleMatatuMusic()}
          onSkipMatatuStage={() => engineRef.current?.skipMatatuStage()}
          onMatatuHorn={() => engineRef.current?.soundMatatuHorn()}
          onExitTransport={() => engineRef.current?.exitActiveTransport()}
          onOpenHousing={() => engineRef.current?.openHousingFinder()}
          onOpenPause={handleOpenPause}
          onOpenAtlas={() => setAtlasOpen(true)}
          onOpenJournal={() => setJournalOpen(true)}
          onTriggerEchoPulse={() => engineRef.current?.triggerEchoPulse()}
          onCollectEchoItem={() => engineRef.current?.collectNearbyEchoItem()}
          onTalkRegionNpc={() => engineRef.current?.interactNearbyRegionNpc()}
          onEnterRegionInterior={() => {
            if (hud.nearbyRegionInterior) {
              setActiveRegionInterior({
                id: hud.nearbyRegionInterior.id,
                name: hud.nearbyRegionInterior.name,
                summary: hud.nearbyRegionInterior.summary,
              });
            }
          }}
          onSetupCamp={() => engineRef.current?.setupCampAndRest()}
          onUseTravelGate={() => {
            if (hud.nearbyTravelGate) {
              engineRef.current?.travelToRegion(
                hud.nearbyTravelGate.targetRegionId,
                hud.nearbyTravelGate.mode
              );
            }
          }}
          onBossAction={(befriend) => engineRef.current?.attackNearbyBoss(befriend)}
        />
      )}

      {/* Brief pure-opacity fade overlay for smooth building entry/exit transitions */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-40 bg-[#0d1117] transition-opacity duration-150 ${
          interiorFading ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Widescreen Cinematic Cutscene & Branching Decision Overlay */}
      {mode === 'cinematic' && cinematicState && (
        <CinematicOverlay
          state={cinematicState}
          onAdvance={() => engineRef.current?.advanceCutscene()}
          onSkip={() => engineRef.current?.skipCutscene()}
          onChooseDecision={(dId, optId) => engineRef.current?.chooseDecision(dId, optId)}
          onContinueAfterDecision={() => engineRef.current?.continueAfterDecision()}
        />
      )}

      {/* Central Station Café Sit-Down Conversation with Malik */}
      {mode === 'cinematic' && malikSceneState && (
        <MalikIndoorSceneOverlay
          state={malikSceneState}
          muted={settings.masterVolume <= 0.01 || settings.voiceVolume <= 0.01}
          onTogglePause={() => engineRef.current?.toggleMalikScenePause()}
          onReplayBeat={() => engineRef.current?.replayMalikSceneBeat()}
          onChooseOption={(opt) => engineRef.current?.chooseMalikSceneOption(opt)}
          onSkip={() => engineRef.current?.skipMalikScene()}
        />
      )}

      {/* Story Ending Recap & Scrolling Credits Overlay */}
      {mode === 'credits' && activeEndingId && hud && (
        <EndingCreditsOverlay
          endingId={activeEndingId}
          story={hud.story}
          completedMissionCount={hud.completedMissionIds.length}
          totalMissionCount={missionsList.length || 21}
          onContinueFreeRoam={handleContinueFreeRoam}
          onReplayFinale={handleReplayFinale}
        />
      )}

      {/* NPC AI Conversation & Voice Overlay */}
      {mode === 'dialogue' && activeNpcId && hud && engineRef.current && (
        <DialogueOverlay
          npcId={activeNpcId}
          hud={hud}
          story={hud.story}
          storySummary={engineRef.current.getStorySummaryForNpc(activeNpcId)}
          npcMemory={engineRef.current.getNpcMemoryEntry(activeNpcId)}
          settings={settings}
          isOnline={isOnline}
          aiConfigured={aiConfigured}
          onRecordInteraction={(id, fact, topic) =>
            engineRef.current?.recordNpcInteraction(id, fact, topic)
          }
          onEnd={() => {
            setActiveNpcId(null);
            setMode('playing');
            engineRef.current?.setMode('playing');
          }}
          onOpenShop={(sub) => {
            setActiveNpcId(null);
            setShopTab(sub);
            setPauseTab('shop');
            setMode('paused');
            engineRef.current?.setMode('paused');
          }}
          onToggleOfflineDialogue={(offline) =>
            handleUpdateSettings({
              ...settings,
              offlineDialogueOnly: offline,
              afiProviderMode: offline ? 'local-only' : 'auto-fallback',
            })
          }
        />
      )}

      {/* Juma's First Home Property Finder Modal */}
      {housingModalOpen && hud && engineRef.current && (
        <AccommodationModal
          currency={hud.currency}
          housing={hud.housing}
          isMissionRequired={housingRequired}
          onInspectProperty={(id: string) => engineRef.current?.inspectHousingProperty(id)}
          onRentProperty={(id: string) => engineRef.current!.rentHousingProperty(id)}
          onEnterRentedHome={(id: string) => {
            setHousingModalOpen(false);
            setMode('playing');
            engineRef.current?.setMode('playing');
            engineRef.current?.goToAndEnterRentedHome(id);
          }}
          onClose={() => {
            setHousingModalOpen(false);
            setMode('playing');
            engineRef.current?.setMode('playing');
          }}
        />
      )}

      {/* Pause / Story / Missions / Shops / Map / Settings Overlay */}
      {(mode === 'paused' || menuSettingsOpen) && !housingModalOpen && hud && engineRef.current && (
        <PauseMenu
          initialTab={menuSettingsOpen ? 'settings' : pauseTab}
          initialShopTab={shopTab}
          fromMainMenu={menuSettingsOpen}
          hud={hud}
          buildings={buildings}
          settings={settings}
          missions={missionsList}
          isMissionUnlocked={(m) => engineRef.current!.isMissionUnlocked(m)}
          lastSavedText={formatSavedTime(lastSavedAt)}
          onClose={handleClosePause}
          onSave={handleSave}
          onResetSave={handleResetSave}
          onReturnToTitle={() => void handleReturnToTitle()}
          onUpdateSettings={handleUpdateSettings}
          onSetTime={(h) => engineRef.current?.setTimeOfDay(h)}
          onSelectMission={(id) => engineRef.current?.selectMission(id)}
          onReplayIntro={handleReplayIntroFromPause}
          onReplayFinale={handleReplayFinale}
          onOpenHousing={() => engineRef.current?.openHousingFinder()}
          onReplayMalikScene={() => engineRef.current?.startMalikCafeScene(true)}
          onBuyOutfit={(id) => engineRef.current!.buyOrEquipOutfit(id)}
          onBuyVehicle={(type) => engineRef.current!.buyOrSummonVehicle(type)}
          onBuyFood={(id) => engineRef.current!.buyFood(id)}
          onFastTravel={(x, z, label) => engineRef.current?.fastTravelTo(x, z, label)}
        />
      )}

      {/* Engine 2.0 Diagnostics Overlay (toggled via F3 or Settings) */}
      {settings.showDiagnosticsPanel && hud && hud.mode !== 'menu' && (
        <EngineDiagnosticsPanel
          hud={hud}
          onClose={() => handleUpdateSettings({ ...settings, showDiagnosticsPanel: false })}
        />
      )}

      {/* Echoes of Mji Mkuu — Season 1 World Atlas (8 Regions) */}
      {atlasOpen && hud?.echoes && (
        <WorldAtlasModal
          echoes={hud.echoes}
          onTravel={(regionId, travelMode, spawn) => {
            engineRef.current?.travelToRegion(regionId, travelMode, spawn);
          }}
          onClose={() => setAtlasOpen(false)}
        />
      )}

      {/* Echoes of Mji Mkuu — Memory & Episode Journal (5 Acts, 25 Episodes, 6 Endings) */}
      {journalOpen && hud?.echoes && (
        <MemoryJournalModal
          echoes={hud.echoes}
          activeMissionId={hud.activeMission?.id ?? 'ep01_arrival'}
          completedMissionIds={hud.completedMissionIds}
          onSelectEpisode={(ep) => {
            engineRef.current?.selectMission(ep.id);
            if (ep.regionId !== hud.activeRegionId) {
              engineRef.current?.travelToRegion(ep.regionId, ep.regionId === 'northern_frontier' ? 'echo_flashback' : 'fast_travel', ep.targetPos);
            }
          }}
          onTriggerEpisodeChoice={(ep) => {
            if (ep.keyChoice) {
              setJournalOpen(false);
              setActiveChoiceEpisode(ep);
            }
          }}
          onCompleteEpisode={(ep) => {
            engineRef.current?.completeActiveEpisode(ep.id);
          }}
          onWeaveMemories={(ids) =>
            engineRef.current?.weaveEchoMemories(ids) ?? { ok: false, message: 'Engine unavailable.' }
          }
          onClose={() => setJournalOpen(false)}
        />
      )}

      {/* Canonical Episode Branching Choice Modal */}
      {activeChoiceEpisode && hud?.echoes && activeChoiceEpisode.keyChoice && (
        <EpisodeChoiceModal
          episode={activeChoiceEpisode}
          selectedOptionId={hud.echoes.episodeChoices[activeChoiceEpisode.keyChoice.id] ?? null}
          onChoose={(optId) => {
            engineRef.current?.submitEpisodeChoice(
              activeChoiceEpisode.id,
              activeChoiceEpisode.keyChoice!.id,
              optId
            );
          }}
          onClose={() => setActiveChoiceEpisode(null)}
        />
      )}

      {/* Regional Interior View Modal */}
      {activeRegionInterior && hud && (
        <RegionInteriorModal
          name={activeRegionInterior.name}
          summary={activeRegionInterior.summary}
          hasNearbyCollectible={Boolean(hud.nearbyCollectible)}
          onPulseInside={() => engineRef.current?.triggerEchoPulse()}
          onCollectNearby={() => engineRef.current?.collectNearbyEchoItem()}
          onClose={() => setActiveRegionInterior(null)}
        />
      )}
    </div>
  );
}

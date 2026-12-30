import * as THREE from 'three';
import { AFICore } from '../../afi';
import { AVECore } from '../../ave/AVECore';
import { AudioEngine } from '../audio/AudioEngine';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import {
  FOOD_CATALOG,
  OUTFIT_CATALOG,
  VEHICLE_SHOP_CATALOG,
  getOutfitById,
} from '../economy/EconomyCatalog';
import {
  HOUSING_CATALOG,
  attemptRentProperty,
  getHousingById,
  getHousingByInteriorId,
} from '../economy/HousingCatalog';
import { DayNightSystem, createEquatorialEnvironmentTexture } from '../environment/DayNightSystem';
import { MissionSystem, getObjectiveDisplayLabel } from '../missions/MissionSystem';
import type { VehicleObstacle } from '../npc/CrowdPopulationSystem';
import { NpcSystem } from '../npc/NpcSystem';
import { buildPublicSpaceProps, type PublicSpacePropsResult } from '../npc/PublicSpacePropsBuilder';
import { CollisionSystem } from '../physics/CollisionSystem';
import { PlayerController } from '../player/PlayerController';
import {
  ACTIVE_CAMPAIGN_SHORT_TITLE,
  ACTIVE_CAMPAIGN_SUBTITLE,
  ACTIVE_CAMPAIGN_TITLE,
  ACTIVE_ENDINGS,
  ACTIVE_ENTRY_MISSION_ID,
  ACTIVE_INTRO_CUTSCENE_ID,
  CUTSCENES,
  DECISIONS,
  ECHOES_COLLECTIBLES,
  ECHOES_EPISODES,
  ENDINGS,
  STORY_CHAPTERS,
  buildEndingCutscene,
  createDefaultEchoesState,
  createDefaultStoryState,
  evaluateAvailableEnding,
  getEpisodeById,
  getRegionById,
  getRelationshipTier,
} from '../story/StoryCatalog';
import {
  applyEpisodeChoice,
  applyEpisodeUnlocks,
  collectEchoItem,
  discoverLocation,
  getWeatherModifiers,
  photographWildlife,
  recordBossOutcome,
  tryTriggerEchoPulse,
  tryWeaveMemories,
  unlockEchoAbility,
  unlockRegion,
} from '../systems/EchoSystem';
import { RegionManager, type RegionInteractables } from '../world/regions/RegionManager';
import {
  RegionalInteriorManager,
  type RegionalInteriorInteractable,
} from '../world/regions/RegionalInteriorManager';
import {
  MALIK_SCENE_STAGE_A,
  MALIK_SCENE_STAGE_B,
  MALIK_SCENE_STAGE_D,
  MALIK_STAGE_C_CHOICE,
  buildMalikStageCResponse,
  type MalikChoiceOption,
  type MalikSceneBeat,
  type MalikSceneStage,
} from '../story/MalikIndoorScene';
import type { ActiveMalikSceneState } from '../../components/Cinematic/MalikIndoorSceneOverlay';
import { TrafficSystem } from '../traffic/TrafficSystem';
import { buildAirportFacilities, type AirportBuildResult } from '../transport/AirportBuilder';
import { AviationSystem, type AviationInput } from '../transport/AviationSystem';
import { MATATU_FARE_KSH, MatatuNetworkSystem } from '../transport/MatatuNetworkSystem';
import { RailwaySystem } from '../transport/RailwaySystem';
import { AIRPORTS, RAIL_STATIONS, RAIL_TICKET_FARE_KSH } from '../transport/TransportCatalog';
import {
  DEFAULT_SETTINGS,
  type ActiveCinematicState,
  type CutsceneDef,
  type DecisionId,
  type DistrictId,
  type EchoesState,
  type EndingId,
  type GameMode,
  type GameSettings,
  type GameToast,
  type GraphicsQuality,
  type HousingPropertyDef,
  type HousingState,
  type HudSnapshot,
  type InputState,
  type InteriorDoorInfo,
  type MiniMapEntity,
  type MissionDef,
  type MissionObjective,
  type MissionTitleCard,
  type NearbyInteraction,
  type NpcId,
  type NpcMemoryEntry,
  type RegionId,
  type RegionalWeatherId,
  type SaveData,
  type StoryState,
  type VehicleType,
} from '../types';
import { setVehicleQuality } from '../vehicles/VehicleBuilder';
import { VehicleSystem, isMatatuVehicleType } from '../vehicles/VehicleSystem';
import {
  DISTRICTS,
  GARAGE_REPAIR_POS,
  HIDDEN_LOCATIONS,
  INTERIOR_DOORS,
  LANDMARKS,
  PLAYER_SPAWN,
  getDistrictIdAt,
  getDistrictNameAt,
} from '../world/CityData';
import { clearAnisoRegistry } from '../world/AnisoRegistry';
import { getStreetAt } from '../world/StreetCatalog';
import { buildMjiMkuuCity, type CityBuildResult } from '../world/MjiMkuuBuilder';
import { InteriorManager } from '../world/InteriorManager';
import { createTextureLibrary, type TextureLibrary } from '../world/ProceduralTextures';
import { FixedStepLoop } from './FixedStepLoop';
import { ANR_PROFILES, AnrController } from './AnrController';
import { PostProcessingPipeline } from './PostProcessingPipeline';
import { VoiceService } from '../../services/VoiceService';
import { createDefaultHousingState, createDefaultSave } from '../../services/SaveService';

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onStartDialogue: (npcId: string) => void;
  onOpenShop: (tab: 'wardrobe' | 'restaurant' | 'vehicles') => void;
  onOpenHousing?: (required: boolean) => void;
  onMalikSceneChange?: (state: ActiveMalikSceneState | null) => void;
  onTogglePause: () => void;
  onToast: (toast: GameToast) => void;
  onAutoSave: (data: SaveData) => void;
  onContextLost: (lost: boolean) => void;
  onCinematicChange: (state: ActiveCinematicState | null) => void;
  onTitleCard: (card: MissionTitleCard) => void;
  onEndingReached: (endingId: EndingId) => void;
  onInteriorFade?: (opaque: boolean) => void;
  onToggleDiagnostics?: () => void;
}

function cloneStory(story: StoryState): StoryState {
  return {
    currentChapter: story.currentChapter,
    decisions: { ...story.decisions },
    missionOutcomes: { ...story.missionOutcomes },
    relationships: { ...story.relationships },
    visitedDistrictIds: [...story.visitedDistrictIds],
    discoveredSecrets: [...story.discoveredSecrets],
    seenCinematics: [...story.seenCinematics],
    rewardedMissionIds: [...story.rewardedMissionIds],
    completedEndingId: story.completedEndingId,
    unlockedEndings: [...story.unlockedEndings],
    storyFlags: story.storyFlags ? { ...story.storyFlags } : {},
  };
}

export class GameEngine {
  public readonly isSoftwareGl: boolean;
  public readonly minimapBuildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;

  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly maxAniso: number;
  private readonly textures: TextureLibrary;
  private readonly collisions = new CollisionSystem();
  private readonly emptyCollisions = new CollisionSystem();
  private readonly city: CityBuildResult;
  private readonly publicProps: PublicSpacePropsResult;
  private readonly dayNight: DayNightSystem;
  private readonly cameraRig: ThirdPersonCamera;
  private readonly player: PlayerController;
  private readonly vehicles: VehicleSystem;
  private readonly npcs: NpcSystem;
  private readonly traffic: TrafficSystem;
  private readonly airport: AirportBuildResult;
  private readonly railway: RailwaySystem;
  private readonly matatuNetwork: MatatuNetworkSystem;
  private readonly aviation: AviationSystem;
  private readonly interiors: InteriorManager;
  private readonly regionalInteriors: RegionalInteriorManager;
  private readonly missions: MissionSystem;
  private readonly regions: RegionManager;
  private readonly anr: AnrController;
  private readonly postPipeline: PostProcessingPipeline;
  private readonly audio = new AudioEngine();
  private resizeObserver: ResizeObserver | null = null;
  private ownedNganyaMusicOn = false;
  private readonly vehicleObstacleBuf: VehicleObstacle[] = [];
  private readonly focusPosBuf = new THREE.Vector3();
  private readonly aviationInputBuf: AviationInput = {
    steer: 0,
    forward: 0,
    climb: false,
    descend: false,
    throttleUp: false,
    throttleDown: false,
    brake: false,
  };
  private crowdAudioTimer = 0;
  private transportStats = {
    trainRides: 0,
    flightsCompleted: 0,
    visitedStations: [] as string[],
    matatuRides: 0,
    visitedStages: [] as string[],
  };

  private mode: GameMode = 'menu';
  private dialogueNpcId: string | null = null;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private currency = 2500;
  private xp = 0;
  private level = 1;
  private playerName = 'Juma';
  private equippedOutfitId = 'starter_tee';
  private ownedOutfitIds: string[] = ['starter_tee'];
  private ownedVehicleIds: VehicleType[] = ['sedan'];

  // Milestone 8: Story, Cinematic & Enterable Interior state
  private story: StoryState = createDefaultStoryState();
  private echoes: EchoesState = createDefaultEchoesState();
  private housing: HousingState = createDefaultHousingState();
  private regionInteractCache: RegionInteractables = {
    collectible: null,
    npc: null,
    travelGate: null,
    interior: null,
    camp: false,
    boss: null,
    wildlife: null,
    listenObject: null,
    discoveredNow: [],
  };
  private regionalInteriorInteractCache: RegionalInteriorInteractable | null = null;
  private lastRegionWeather: RegionalWeatherId | null = null;
  private baseRegionalFogFar = 280;
  private baseRegionalFogDensity = 0.0045;
  private weatherDamageAcc = 0;
  private npcMemory: Record<string, NpcMemoryEntry> = {};
  private activeCinematic: ActiveCinematicState | null = null;
  private activeMalikScene: {
    stage: MalikSceneStage;
    beats: MalikSceneBeat[];
    beatIndex: number;
    pauseRemaining: number;
    beatElapsed: number;
    paused: boolean;
    awaitingChoice: boolean;
    isReplay: boolean;
    voiceTriggered: boolean;
    voiceSettled: boolean;
  } | null = null;
  private malikVoicePlaying = false;
  private malikCafeApproach: {
    elapsed: number;
    duration: number;
    startX: number;
    startZ: number;
    targetX: number;
    targetZ: number;
  } | null = null;
  private pendingStartMalikInside = false;
  private pendingEndingId: EndingId | null = null;
  private activeInterior: InteriorDoorInfo | null = null;
  private pendingEnterDoorId: InteriorDoorInfo['id'] | null = null;
  private transitionTimerId: number | null = null;
  private housingPromptTimerId: number | null = null;
  private streamedDistricts: DistrictId[] = ['cbd', 'residential'];
  private lastDistrictId: DistrictId = 'cbd';
  private discoveredStreetIds: Set<string> = new Set();
  private worldElapsedSec = 0;
  private decisionCooldownSec = 0;
  private pendingPostDialogueCutscene: string | null = null;

  // Combined keyboard + touch input state
  private readonly keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchJump = false;
  private touchThrottle = 0;
  private touchReverse = 0;
  private touchSteer = 0;
  private touchBrake = false;
  private touchHorn = false;
  private touchFlightClimb = false;
  private touchFlightDescend = false;
  private touchFlightThrottleUp = false;
  private touchFlightThrottleDown = false;
  private touchFlightSteer = 0;
  private touchFlightForward = 0;
  private touchFlightBrake = false;

  private readonly inputState: InputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    brake: false,
    throttle: 0,
    reverse: 0,
    steer: 0,
    horn: false,
  };

  // Mouse camera drag state
  private isDraggingCam = false;
  private dragPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;

  // Loop & performance tracking (Engine 2.0 FixedStepLoop + Adaptive Governor)
  private readonly loop = new FixedStepLoop();
  private disposed = false;
  private isHidden = false;
  private pauseRenderDirty = true;
  private frameId = 0;
  private hudEmitAccum = 0;
  private hudEmitCount = 0;
  private effectiveQuality: GraphicsQuality = DEFAULT_SETTINGS.graphics;
  private dynamicPrScale = DEFAULT_SETTINGS.anrResolutionScale ?? 0.85;
  private viewDistanceScale = 1.0;
  private trafficDensityScale = 1.0;
  private allowTemporal = true;
  private adaptiveState: 'locked' | 'optimal' | 'throttled' | 'recovering' | 'software_gl' = 'optimal';
  private cachedSceneCounts = {
    totalObjects: 0,
    visibleObjects: 0,
    visibleMeshes: 0,
  };
  private readonly minimapBuf: MiniMapEntity[] = [];
  private nearestNpcCache: NearbyInteraction | null = null;
  private nearestVehicleCache: NearbyInteraction | null = null;
  private nearestServiceCache: NearbyInteraction | null = null;
  private lastObjectiveDist: number | null = null;
  private lastContextLost = false;
  private unsubVoiceDucking: (() => void) | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.settings.antialiasing && !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.anr = new AnrController(this.renderer, this.isSoftwareGl);
    const initLimits = this.anr.getConstrainedLimits(this.settings.graphics);
    this.renderer.setPixelRatio(this.computeTargetPixelRatio(this.settings.graphics));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = this.settings.shadowQuality !== 'off' && !this.isSoftwareGl;
    this.renderer.shadowMap.type =
      this.settings.shadowQuality === 'high' && initLimits.maxShadowSize > 1024
        ? THREE.PCFSoftShadowMap
        : THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.envRT = createEquatorialEnvironmentTexture(this.renderer);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.maxAniso = maxAniso;
    this.textures = createTextureLibrary(maxAniso);

    const enableShadows = !this.isSoftwareGl;
    this.city = buildMjiMkuuCity(this.textures, this.collisions, maxAniso, enableShadows);
    this.scene.add(this.city.group);
    this.minimapBuildings = this.city.minimapBuildings;

    this.publicProps = buildPublicSpaceProps(this.collisions, maxAniso, enableShadows);
    this.scene.add(this.publicProps.group);

    this.dayNight = new DayNightSystem(
      this.scene,
      this.city.streetlightPositions,
      this.city.nightEmissiveMaterials,
      this.isSoftwareGl
    );
    this.dayNight.setMobileConstraint(
      this.anr.capabilities.isAndroidDevice || this.anr.capabilities.isMaliG57Class
    );
    this.dayNight.registerWetSurfaces(this.city.wetSurfaces);
    this.dayNight.registerLampPoolMaterial(this.city.lampPoolMat, 0.36);
    this.dayNight.registerPuddleMaterial(this.city.puddleMat, 0.58);

    this.cameraRig = new ThirdPersonCamera(width / height);
    this.postPipeline = new PostProcessingPipeline(
      this.renderer,
      this.anr,
      width,
      height,
      this.renderer.getPixelRatio()
    );

    this.player = new PlayerController(
      getOutfitById(this.equippedOutfitId),
      this.textures.contactShadow,
      enableShadows
    );
    this.scene.add(this.player.rig.root);

    this.vehicles = new VehicleSystem(this.textures.contactShadow, enableShadows);
    this.scene.add(this.vehicles.group);

    this.npcs = new NpcSystem(this.textures.contactShadow, enableShadows);
    this.scene.add(this.npcs.group);

    this.traffic = new TrafficSystem(this.textures.contactShadow);
    this.scene.add(this.traffic.group);

    // Milestone 10: International Airport (MKIA), Pwani Airstrip, 4 Helipads, Metro-Rail Loop & Aviation
    this.airport = buildAirportFacilities(this.collisions, maxAniso, enableShadows, this.city.entrances);
    this.scene.add(this.airport.group);
    this.minimapBuildings = [...this.city.minimapBuildings, ...this.airport.minimapBuildings];

    this.railway = new RailwaySystem(maxAniso, enableShadows, this.city.entrances);
    this.railway.onStationArrival = (station, isPlayerAboard) => {
      if (!isPlayerAboard) return;
      if (!this.transportStats.visitedStations.includes(station.id)) {
        this.transportStats.visitedStations.push(station.id);
      }
      this.audio.playChime('ui');
      this.toast(`Arrived · ${station.shortName}`, `${station.code} · Doors open`, 'info');
      this.missions.notifyTransportAction(
        'arrive_station',
        station.id,
        (obj) => this.handleObjectiveComplete(obj),
        (m) => this.handleMissionComplete(m),
        this.story.decisions
      );
      this.triggerAutoSave();
      this.emitHud();
    };
    this.scene.add(this.railway.group);

    // Kenyan SACCO Matatu & Nganya Route Network
    this.matatuNetwork = new MatatuNetworkSystem(this.textures.contactShadow, enableShadows);
    this.matatuNetwork.onDoorToggle = (open, distToPlayer) => {
      if (distToPlayer < 26 && this.mode === 'playing' && !this.activeInterior) {
        this.audio.playDoorSlide(open);
      }
    };
    this.matatuNetwork.onStageArrival = (stage, isPlayerAboard, routeLabel) => {
      if (!isPlayerAboard) return;
      if (!this.transportStats.visitedStages.includes(stage.id)) {
        this.transportStats.visitedStages.push(stage.id);
      }
      this.audio.playChime('ui');
      this.toast(`Stage · ${stage.name}`, `${routeLabel} · Sliding door open`, 'info');
      this.triggerAutoSave();
      this.emitHud();
    };
    this.scene.add(this.matatuNetwork.group);

    this.aviation = new AviationSystem(this.textures.contactShadow, enableShadows);
    this.scene.add(this.aviation.group);

    this.interiors = new InteriorManager(this.textures.contactShadow, maxAniso, enableShadows);
    this.scene.add(this.interiors.group);

    this.regionalInteriors = new RegionalInteriorManager(maxAniso);
    this.scene.add(this.regionalInteriors.group);

    this.missions = new MissionSystem();
    this.scene.add(this.missions.beaconGroup);

    this.regions = new RegionManager(maxAniso);
    this.scene.add(this.regions.group);
    this.regions.loadRegion('mji_mkuu', this.echoes.martialLawActive, this.echoes);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraRig.camera);
    }

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__africaCityEngine = this;
    }

    this.bindEvents();
    this.unsubVoiceDucking = VoiceService.subscribeSpeakingChange((speaking) => {
      this.audio.setVoiceDucking(speaking);
    });
    this.enqueueWarmupTasks();
    this.applySettings(this.settings);
    this.sampleSceneObjectCounts();
    this.emitHud();
    this.loop.resetOnResume(performance.now());
    this.tick();
  }

  private enqueueWarmupTasks(): void {
    // Budgeted idle pre-warm tasks (keeps initial load snappy while warming spatial & lighting caches)
    this.loop.enqueueBackgroundTask('warm_collisions', 10, () => {
      this.collisions.getStats();
    });
    this.loop.enqueueBackgroundTask('warm_daynight', 8, () => {
      this.dayNight.syncSkyPosition(this.player.position.x, this.player.position.z);
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.lastContextLost = true;
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = (): void => {
    this.lastContextLost = false;
    this.callbacks.onContextLost(false);
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.cameraRig.resize(w / h);
    this.renderer.setSize(w, h);
    this.postPipeline.updateResolution(
      w,
      h,
      this.renderer.getPixelRatio(),
      this.anr.computeEffectiveInternalScale(this.settings)
    );
    this.pauseRenderDirty = true;
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.isDraggingCam = false;
    this.dragPointerId = null;
  };

  private onVisibilityChange = (): void => {
    const hidden = document.visibilityState === 'hidden';
    this.isHidden = hidden;
    if (hidden) {
      this.clearAllInputs();
      if (this.activeMalikScene && !this.activeMalikScene.awaitingChoice && !this.activeMalikScene.paused) {
        this.activeMalikScene.paused = true;
        VoiceService.pause();
        this.emitMalikSceneState();
      } else {
        VoiceService.stop();
      }
      this.audio.setVoiceDucking(false);
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    } else {
      VoiceService.resumeFromBackground();
      this.loop.resetOnResume(performance.now());
      this.postPipeline.invalidateTemporalHistory();
      this.pauseRenderDirty = true;
      if (!this.disposed) {
        this.scheduleNext();
      }
    }
    this.audio.setBackgrounded(hidden);
  };

  private clearAllInputs(): void {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchJump = false;
    this.touchThrottle = 0;
    this.touchReverse = 0;
    this.touchSteer = 0;
    this.touchBrake = false;
    this.touchHorn = false;
    this.touchFlightClimb = false;
    this.touchFlightDescend = false;
    this.touchFlightThrottleUp = false;
    this.touchFlightThrottleDown = false;
    this.touchFlightSteer = 0;
    this.touchFlightForward = 0;
    this.touchFlightBrake = false;
    this.isDraggingCam = false;
    this.dragPointerId = null;
  }

  private isTypingInInput(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.isTypingInInput(e.target)) return;
    const code = e.code;

    // Indoor Malik scene keyboard shortcuts
    if (this.activeMalikScene) {
      if (this.activeMalikScene.awaitingChoice) {
        const opts = MALIK_STAGE_C_CHOICE.options;
        if (code === 'Digit1' && opts[0]) {
          e.preventDefault();
          this.chooseMalikSceneOption(opts[0]);
        } else if (code === 'Digit2' && opts[1]) {
          e.preventDefault();
          this.chooseMalikSceneOption(opts[1]);
        }
        return;
      }
      if (code === 'Space' || code === 'Enter') {
        e.preventDefault();
        this.advanceMalikSceneBeat();
      } else if (code === 'Escape') {
        e.preventDefault();
        this.skipMalikScene();
      }
      return;
    }

    // Cinematic keyboard shortcuts
    if (this.mode === 'cinematic' && this.activeCinematic) {
      if (this.activeCinematic.awaitingDecision) {
        const opts = this.activeCinematic.awaitingDecision.options;
        if (code === 'Digit1' && opts[0]) {
          e.preventDefault();
          this.chooseDecision(this.activeCinematic.awaitingDecision.id, opts[0].id);
        } else if (code === 'Digit2' && opts[1]) {
          e.preventDefault();
          this.chooseDecision(this.activeCinematic.awaitingDecision.id, opts[1].id);
        } else if (code === 'Digit3' && opts[2]) {
          e.preventDefault();
          this.chooseDecision(this.activeCinematic.awaitingDecision.id, opts[2].id);
        }
        return;
      }
      if (code === 'Space' || code === 'Enter') {
        e.preventDefault();
        if (this.activeCinematic.followupLine) {
          this.continueAfterDecision();
        } else {
          this.advanceCutscene();
        }
      } else if (code === 'Escape') {
        e.preventDefault();
        this.skipCutscene();
      }
      return;
    }

    if (code === 'F3') {
      e.preventDefault();
      this.callbacks.onToggleDiagnostics?.();
      this.pauseRenderDirty = true;
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'playing' || this.mode === 'paused') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      }
      return;
    }

    if (this.mode !== 'playing') return;

    this.audio.unlock();

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    this.keys.add(code);

    if (code === 'KeyE') {
      this.triggerInteract();
    } else if (code === 'KeyF') {
      this.triggerVehicleToggle();
    } else if (
      code === 'KeyC' &&
      (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard())
    ) {
      this.cycleTransportCamera();
    } else if (code === 'KeyG' && this.aviation.getActiveMode() === 'aeroplane') {
      this.toggleAircraftGear();
    } else if (code === 'KeyV' && this.aviation.isActive()) {
      this.toggleAircraftSeat();
    } else if (code === 'KeyL' && this.aviation.getActiveMode() === 'aeroplane') {
      this.autoLineupAircraft();
    } else if (code === 'KeyM') {
      if (
        this.matatuNetwork.isPlayerAboard() ||
        this.vehicles.activeVehicle?.spec.type === 'nganya'
      ) {
        this.toggleMatatuMusic();
      }
    } else if (code === 'KeyH' && this.railway.isPlayerAboard()) {
      this.soundTrainHorn();
    } else if (code === 'KeyH' && this.matatuNetwork.isPlayerAboard()) {
      this.soundMatatuHorn();
    } else if (
      code === 'KeyK' &&
      !this.railway.isPlayerAboard() &&
      !this.aviation.isActive() &&
      !this.matatuNetwork.isPlayerAboard() &&
      !this.activeInterior
    ) {
      this.toggleCinematicCamera();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (this.dragPointerId !== null) return;
    this.isDraggingCam = true;
    this.dragPointerId = e.pointerId;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingCam || e.pointerId !== this.dragPointerId) return;
    if (this.mode !== 'playing') return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    if (this.railway.isPlayerAboard()) {
      this.railway.rotateLook(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    } else if (this.aviation.isActive()) {
      this.aviation.rotateLook(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    } else if (this.matatuNetwork.isPlayerAboard()) {
      this.matatuNetwork.rotateLook(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    } else {
      this.cameraRig.rotate(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragPointerId) {
      this.isDraggingCam = false;
      this.dragPointerId = null;
    }
  };

  // --- External Touch / UI Input API ---
  unlockAudio(): void {
    this.audio.unlock();
    VoiceService.unlock();
  }

  setJoystick(x: number, y: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  setTouchJump(active: boolean): void {
    this.touchJump = active;
  }

  setTouchDrive(throttle: number, reverse: number, steer: number, brake: boolean, horn: boolean): void {
    this.touchThrottle = throttle;
    this.touchReverse = reverse;
    this.touchSteer = steer;
    this.touchBrake = brake;
    this.touchHorn = horn;
  }

  rotateCameraBy(dx: number, dy: number): void {
    if (this.railway.isPlayerAboard()) {
      this.railway.rotateLook(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    } else if (this.aviation.isActive()) {
      this.aviation.rotateLook(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    } else if (this.matatuNetwork.isPlayerAboard()) {
      this.matatuNetwork.rotateLook(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    } else {
      this.cameraRig.rotate(dx, dy, this.settings.cameraSensitivity, this.settings.invertY);
    }
  }

  // --- Milestone 10: Metro-Rail & Aviation Public UI/Touch Controls ---
  setTouchFlight(next: {
    steer: number;
    forward: number;
    climb: boolean;
    descend: boolean;
    throttleUp: boolean;
    throttleDown: boolean;
    brake: boolean;
  }): void {
    this.touchFlightSteer = THREE.MathUtils.clamp(next.steer, -1, 1);
    this.touchFlightForward = THREE.MathUtils.clamp(next.forward, -1, 1);
    this.touchFlightClimb = next.climb;
    this.touchFlightDescend = next.descend;
    this.touchFlightThrottleUp = next.throttleUp;
    this.touchFlightThrottleDown = next.throttleDown;
    this.touchFlightBrake = next.brake;
  }

  cycleTransportCamera(): void {
    if (this.railway.isPlayerAboard()) {
      this.railway.cycleCameraMode();
      this.postPipeline.invalidateTemporalHistory();
      this.audio.playChime('ui');
      this.emitHud();
    } else if (this.matatuNetwork.isPlayerAboard()) {
      this.matatuNetwork.cycleCameraMode();
      this.postPipeline.invalidateTemporalHistory();
      this.audio.playChime('ui');
      this.emitHud();
    } else if (this.aviation.isActive()) {
      this.aviation.cycleCameraMode();
      this.postPipeline.invalidateTemporalHistory();
      this.audio.playChime('ui');
      this.emitHud();
    }
  }

  toggleCinematicCamera(): boolean {
    if (
      this.railway.isPlayerAboard() ||
      this.aviation.isActive() ||
      this.matatuNetwork.isPlayerAboard() ||
      this.activeInterior
    ) {
      this.cameraRig.setFreeCinematic(false);
      return false;
    }
    const next = this.cameraRig.toggleFreeCinematic();
    this.audio.playChime('ui');
    this.toast(
      next ? 'Cinematic Camera ON' : 'Cinematic Camera OFF',
      next ? 'Drag camera or press K to return' : 'Standard follow camera restored',
      'info'
    );
    return next;
  }

  toggleTrainHold(): void {
    if (!this.railway.isPlayerAboard()) return;
    this.railway.toggleHoldOrDepart();
    this.audio.playChime('ui');
    this.emitHud();
  }

  selectTrainDestination(stationId: string | null): void {
    if (!this.railway.isPlayerAboard()) return;
    this.railway.setTargetDestination(stationId);
    const stn = RAIL_STATIONS.find((s) => s.id === stationId);
    if (stn) {
      this.toast(`Destination · ${stn.shortName}`, 'Departing along Metro-Rail Line M', 'info');
    }
    this.audio.playChime('ui');
    this.emitHud();
  }

  skipTrainToStation(): void {
    if (!this.railway.isPlayerAboard()) return;
    const stn = this.railway.skipToNextOrTargetStation();
    if (stn) {
      this.audio.playTrainHorn();
      this.emitHud();
    }
  }

  soundTrainHorn(): void {
    if (!this.railway.isPlayerAboard()) return;
    this.audio.unlock();
    this.audio.playTrainHorn();
  }

  toggleMatatuMusic(): void {
    this.audio.unlock();
    if (this.matatuNetwork.isPlayerAboard()) {
      const on = this.matatuNetwork.toggleMusic();
      this.audio.setNganyaMusic(on);
      this.audio.playChime('ui');
      this.toast(on ? 'Nganya Sound System ON' : 'Nganya Sound System Muted', undefined, 'info');
      this.emitHud();
      return;
    }
    if (this.vehicles.activeVehicle?.spec.type === 'nganya') {
      this.ownedNganyaMusicOn = !this.ownedNganyaMusicOn;
      this.audio.setNganyaMusic(this.ownedNganyaMusicOn);
      this.audio.playChime('ui');
      this.toast(
        this.ownedNganyaMusicOn ? 'Nganya Sound System ON' : 'Nganya Sound System Muted',
        undefined,
        'info'
      );
      this.emitHud();
    }
  }

  skipMatatuStage(): void {
    if (!this.matatuNetwork.isPlayerAboard()) return;
    const stg = this.matatuNetwork.skipToNextStage();
    if (stg) {
      const act = this.matatuNetwork.getActiveMatatu();
      if (act) this.audio.playMatatuHorn(act.vehicleType);
      this.emitHud();
    }
  }

  soundMatatuHorn(): void {
    this.audio.unlock();
    if (this.matatuNetwork.isPlayerAboard()) {
      const act = this.matatuNetwork.getActiveMatatu();
      if (act) this.audio.playMatatuHorn(act.vehicleType);
      return;
    }
    if (this.vehicles.activeVehicle && isMatatuVehicleType(this.vehicles.activeVehicle.spec.type)) {
      this.audio.playMatatuHorn(this.vehicles.activeVehicle.spec.type);
    }
  }

  autoLineupAircraft(): void {
    const res = this.aviation.autoLineupOnRunway();
    if (res.ok) {
      this.audio.playChime('ui');
      this.toast('Lined Up on Runway', `${res.runwayLabel} · Increase throttle & pull UP`, 'info');
      this.emitHud();
    }
  }

  toggleAircraftGear(): void {
    const down = this.aviation.toggleGear();
    if (down !== null) {
      this.audio.playDoorToggle();
      this.toast(down ? 'Landing Gear Down' : 'Landing Gear Retracted', undefined, 'info');
      this.emitHud();
    }
  }

  toggleAircraftSeat(): void {
    const seat = this.aviation.toggleSeatMode();
    if (seat) {
      this.audio.playChime('ui');
      this.toast(seat === 'cockpit' ? 'Pilot Cockpit Seat' : 'Passenger Window Seat', undefined, 'info');
      this.emitHud();
    }
  }

  exitActiveTransport(force = false): boolean {
    if (this.railway.isPlayerAboard()) {
      const ex = this.railway.exitTrain();
      if (ex) {
        this.player.hiddenInCar = false;
        this.player.ridingBike = false;
        this.player.rig.root.rotation.order = 'XYZ';
        this.player.teleport(ex.x, ex.z, ex.yaw);
        this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
        this.postPipeline.invalidateTemporalHistory();
        this.audio.playDoorToggle();
        this.toast(`Disembarked · ${ex.station.shortName}`, undefined, 'info');
        this.emitHud();
        return true;
      }
    }
    if (this.matatuNetwork.isPlayerAboard()) {
      const ex = this.matatuNetwork.exitMatatu(this.collisions);
      if (ex) {
        this.player.hiddenInCar = false;
        this.player.ridingBike = false;
        this.player.rig.root.rotation.order = 'XYZ';
        this.player.teleport(ex.x, ex.z, ex.yaw);
        this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
        this.postPipeline.invalidateTemporalHistory();
        this.audio.setNganyaMusic(false);
        this.audio.playDoorSlide(true);
        this.toast(ex.stageName ? `Alighted · ${ex.stageName}` : 'Alighted Matatu', undefined, 'info');
        this.emitHud();
        return true;
      }
    }
    if (this.aviation.isActive()) {
      const ex = this.aviation.exitAircraft(force);
      if (!ex.ok) {
        this.toast('Cannot Exit Mid-Air', ex.reason, 'warn');
        return false;
      }
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
      const safe = { x: ex.x, z: ex.z, hitNormalX: 0, hitNormalZ: 0 };
      this.collisions.resolveCircle(ex.x, ex.z, 0.7, safe);
      this.player.teleport(safe.x, safe.z, ex.yaw);
      this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
      this.postPipeline.invalidateTemporalHistory();
      this.audio.playDoorToggle();
      this.emitHud();
      return true;
    }
    return false;
  }

  private boardTrainAtStation(stationId: string): void {
    const res = this.railway.boardAtStation(stationId);
    if (!res) return;
    let fareNote = 'Commuter Pass';
    if (this.currency >= RAIL_TICKET_FARE_KSH) {
      this.currency -= RAIL_TICKET_FARE_KSH;
      fareNote = `Ticket -KSh ${RAIL_TICKET_FARE_KSH}`;
    }
    this.transportStats.trainRides += 1;
    if (!this.transportStats.visitedStations.includes(res.station.id)) {
      this.transportStats.visitedStations.push(res.station.id);
    }
    this.player.hiddenInCar = true;
    this.player.ridingBike = false;
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorToggle();
    this.audio.playTrainHorn();
    this.toast(`Boarded ${res.train.spec.name}`, `${res.station.shortName} · ${fareNote} · C Camera`, 'green');
    this.missions.notifyTransportAction(
      'board_train',
      res.station.id,
      (obj) => this.handleObjectiveComplete(obj),
      (m) => this.handleMissionComplete(m),
      this.story.decisions
    );
    this.triggerAutoSave();
    this.emitHud();
  }

  private boardMatatuById(matatuId: string): void {
    const res = this.matatuNetwork.boardMatatu(matatuId);
    if (!res) return;
    let fareNote = 'Daily Pass';
    if (this.currency >= MATATU_FARE_KSH) {
      this.currency -= MATATU_FARE_KSH;
      fareNote = `Fare -KSh ${MATATU_FARE_KSH}`;
    }
    this.transportStats.matatuRides += 1;
    this.player.hiddenInCar = true;
    this.player.ridingBike = false;
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorSlide(true);
    this.audio.playMatatuHorn(res.vehicleType);
    this.audio.setNganyaMusic(res.isNganya);
    this.toast(
      `Boarded ${res.routeCode} · ${res.operatorName}`,
      `${fareNote} · C Camera · H Horn`,
      res.isNganya ? 'gold' : 'green'
    );
    this.triggerAutoSave();
    this.emitHud();
  }

  private enterAircraftById(aircraftId: string): void {
    const res = this.aviation.enterAircraft(aircraftId);
    if (!res.ok) return;
    this.player.hiddenInCar = true;
    this.player.ridingBike = false;
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorToggle();
    if (res.kind === 'helicopter') {
      this.toast(`Flying ${res.name}`, 'SPACE Climb · SHIFT Descend · WASD Move · C View', 'info');
      this.missions.notifyTransportAction(
        'enter_heli',
        aircraftId,
        (obj) => this.handleObjectiveComplete(obj),
        (m) => this.handleMissionComplete(m),
        this.story.decisions
      );
    } else {
      this.toast(`Boarded ${res.name}`, 'L Lineup Runway · W/R Throttle · SPACE Pitch Up · G Gear', 'info');
      this.missions.notifyTransportAction(
        'enter_plane',
        aircraftId,
        (obj) => this.handleObjectiveComplete(obj),
        (m) => this.handleMissionComplete(m),
        this.story.decisions
      );
    }
    this.emitHud();
  }

  // --- Story Summary for Gemini Dialogue ---
  getStorySummaryForNpc(npcId: string): string {
    const ch = STORY_CHAPTERS.find((c) => c.chapter === this.story.currentChapter) || STORY_CHAPTERS[0];
    const relScore = this.story.relationships[npcId as NpcId] ?? 0;
    const tier = getRelationshipTier(relScore);
    const decisionBits: string[] = [];
    for (const [dId, optId] of Object.entries(this.story.decisions)) {
      const def = DECISIONS[dId as DecisionId];
      const opt = def?.options.find((o) => o.id === optId);
      if (opt) decisionBits.push(opt.outcomeTag);
    }
    const endingText = this.story.completedEndingId
      ? `Completed ending: ${ENDINGS[this.story.completedEndingId]?.title ?? this.story.completedEndingId}.`
      : '';
    return [
      `Chapter ${ch.chapter} (${ch.title}).`,
      `Relationship with Juma: ${tier.label} (${relScore >= 0 ? '+' : ''}${relScore}).`,
      decisionBits.length ? `Key decisions made by Juma: ${decisionBits.join(', ')}.` : 'Juma has not made major story choices yet.',
      endingText,
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 410);
  }

  getNpcMemoryEntry(npcId: string): NpcMemoryEntry | null {
    return this.npcMemory[npcId] ?? null;
  }

  // --- Game Mode & State Transitions ---
  setMode(mode: GameMode, npcId: string | null = null): void {
    const prev = this.mode;
    this.mode = mode;
    this.dialogueNpcId = mode === 'dialogue' ? npcId : null;
    this.npcs.setDialogueNpc(this.dialogueNpcId);
    this.interiors.setActiveDialogueNpc(this.dialogueNpcId);

    if (mode === 'paused') {
      this.pauseRenderDirty = true;
    } else if (prev === 'paused') {
      this.loop.resetOnResume(performance.now());
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
      if (!this.disposed && !this.isHidden) {
        this.scheduleNext();
      }
    }

    if (mode !== 'playing') {
      this.clearAllInputs();
    }

    if (mode === 'playing' && (prev === 'menu' || prev === 'cinematic' || prev === 'credits')) {
      const targetPos = this.vehicles.activeVehicle
        ? this.vehicles.activeVehicle.position
        : this.player.position;
      const targetYaw = this.vehicles.activeVehicle
        ? this.vehicles.activeVehicle.yaw
        : this.player.yaw;
      this.cameraRig.snapBehind(targetPos, targetYaw, Boolean(this.activeInterior));
    }

    if (
      mode === 'dialogue' &&
      npcId === 'malik' &&
      !this.activeInterior &&
      this.isChroniclesPreCafeActive()
    ) {
      this.mode = 'playing';
      this.dialogueNpcId = null;
      this.npcs.setDialogueNpc(null);
      this.interiors.setActiveDialogueNpc(null);
      this.triggerMalikCafeCue();
      return;
    }

    if (mode === 'dialogue' && npcId) {
      this.audio.unlock();
      VoiceService.unlock();
      const np =
        (this.activeInterior ? this.interiors.getNpcPosition(npcId) : null) ||
        this.npcs.getNpcPosition(npcId);
      if (np) {
        this.player.yaw = Math.atan2(np.x - this.player.position.x, np.z - this.player.position.z);
        this.player.rig.root.rotation.y = this.player.yaw;
      }
      this.missions.notifyTalkedToNpc(
        npcId,
        (obj) => this.handleObjectiveComplete(obj, true),
        (m) => this.handleMissionComplete(m),
        this.story.decisions
      );
    }

    // If player just closed dialogue after completing a talk objective that triggers a story cutscene, play it now!
    if (prev === 'dialogue' && mode === 'playing' && this.pendingPostDialogueCutscene) {
      const cid = this.pendingPostDialogueCutscene;
      this.pendingPostDialogueCutscene = null;
      this.startCutscene(cid);
      return;
    }

    if (mode !== 'dialogue' && !this.activeMalikScene) {
      VoiceService.stop();
    }

    if (mode === 'playing' && !this.activeCinematic) {
      this.audio.setMusicMood('none');
      const nganyaPlaying =
        this.matatuNetwork.getActiveMatatu()?.musicOn ||
        (this.vehicles.activeVehicle?.spec.type === 'nganya' && this.ownedNganyaMusicOn);
      this.audio.setNganyaMusic(Boolean(nganyaPlaying));
    } else {
      this.audio.setNganyaMusic(false);
    }

    this.emitHud();
  }

  // --- Enterable 3D Building Interiors (lazy-loaded with full GPU disposal & outdoor culling) ---
  private setOutdoorVisibility(visible: boolean): void {
    const showMji = visible && this.echoes.activeRegionId === 'mji_mkuu';
    this.city.group.visible = showMji;
    this.publicProps.group.visible = showMji;
    this.vehicles.group.visible = showMji;
    this.npcs.group.visible = showMji;
    this.traffic.group.visible = showMji;
    this.airport.group.visible = showMji;
    this.railway.group.visible = showMji;
    this.matatuNetwork.group.visible = showMji;
    this.aviation.group.visible = showMji;
    this.regions.group.visible = visible;
  }

  private clearTransitionTimer(): void {
    if (this.transitionTimerId !== null) {
      window.clearTimeout(this.transitionTimerId);
      this.transitionTimerId = null;
    }
  }

  private performEnterInterior(door: InteriorDoorInfo): void {
    this.activeInterior = door;
    this.pendingEnterDoorId = null;
    this.setOutdoorVisibility(false);
    this.city.expansion.setActiveInterior(door.id);
    this.interiors.load(door);
    this.audio.setInteriorAmbience(door.category ?? null);
    this.player.interiorOverride = {
      floorY: door.floorY,
      bounds: door.insideBounds,
      resolveCollision: (x, z, y, r, out) => this.interiors.resolveCollision(x, z, y, r, out),
      getFloorYForPlayer: (x, z, cy) => this.interiors.getFloorYForPlayer(x, z, cy),
    };
    this.player.teleport(door.insideSpawn.x, door.insideSpawn.z, Math.PI, door.floorY);
    const cx = (door.insideBounds.minX + door.insideBounds.maxX) * 0.5;
    const cz = (door.insideBounds.minZ + door.insideBounds.maxZ) * 0.5;
    this.dayNight.setIndoorMode(true, cx, door.floorY, cz);
    this.cameraRig.snapBehind(this.player.position, this.player.yaw, true, door.insideBounds);
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorToggle();
    this.toast(`Entered ${door.name}`, door.subtitle, 'info');

    const homeProp = getHousingByInteriorId(door.id);
    if (homeProp && this.housing.paidHomeIds.includes(homeProp.id)) {
      if (!this.housing.visitedHomeIds.includes(homeProp.id)) {
        this.housing.visitedHomeIds.push(homeProp.id);
      }
      if (!this.housing.rentedHomeId) {
        this.housing.rentedHomeId = homeProp.id;
      }
      this.missions.notifyHousingAction(
        'entered_home',
        homeProp.doorPos,
        (obj) => this.handleObjectiveComplete(obj),
        (m) => this.handleMissionComplete(m),
        this.story.decisions
      );
      this.triggerAutoSave();
    }

    if (door.id === 'station_cafe' && this.isChroniclesPreCafeActive()) {
      this.missions.notifyEnteredStationCafe();
      this.interiors.triggerMalikBoothWave();
      this.pendingStartMalikInside = true;
    } else {
      this.pendingStartMalikInside = false;
    }
    this.syncMalikOutdoorGuideState();

    this.emitHud();
  }

  enterInterior(interiorId: InteriorDoorInfo['id'], immediate = false): void {
    const door = INTERIOR_DOORS.find((d) => d.id === interiorId);
    if (!door || this.vehicles.activeVehicle) return;
    this.clearTransitionTimer();
    this.pendingStartMalikInside = false;
    if (immediate || !this.callbacks.onInteriorFade) {
      this.performEnterInterior(door);
      if (this.pendingStartMalikInside) {
        this.pendingStartMalikInside = false;
        this.beginMalikCafeApproach(true);
      }
      return;
    }
    this.pendingEnterDoorId = door.id;
    this.audio.playDoorToggle();
    this.callbacks.onInteriorFade(true);
    this.transitionTimerId = window.setTimeout(() => {
      if (this.disposed) return;
      this.performEnterInterior(door);
      this.transitionTimerId = window.setTimeout(() => {
        this.transitionTimerId = null;
        if (this.disposed) return;
        this.callbacks.onInteriorFade?.(false);
        if (this.pendingStartMalikInside) {
          this.pendingStartMalikInside = false;
          this.beginMalikCafeApproach(false);
        }
      }, 60);
    }, 150);
  }

  private performExitInterior(): void {
    if (!this.activeInterior) return;
    const door = this.activeInterior;
    this.activeInterior = null;
    this.pendingEnterDoorId = null;
    this.player.standUp();
    this.interiors.unload();
    this.audio.setInteriorAmbience(null);
    this.city.expansion.setActiveInterior(null);
    this.setOutdoorVisibility(true);
    this.player.interiorOverride = null;
    this.dayNight.setIndoorMode(false);
    this.player.teleport(door.exitPos.x, door.exitPos.z, door.exitYaw);
    this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorToggle();
    this.emitHud();
  }

  exitInterior(immediate = false): void {
    if (!this.activeInterior) return;
    this.clearTransitionTimer();
    if (immediate || !this.callbacks.onInteriorFade) {
      this.performExitInterior();
      return;
    }
    this.callbacks.onInteriorFade(true);
    this.transitionTimerId = window.setTimeout(() => {
      if (this.disposed) return;
      this.performExitInterior();
      this.transitionTimerId = window.setTimeout(() => {
        this.transitionTimerId = null;
        if (!this.disposed) this.callbacks.onInteriorFade?.(false);
      }, 60);
    }, 140);
  }

  // --- Enterable 3D Regional Interiors (all 19 Story Bible locations across 8 regions) ---
  private performEnterRegionalInterior(locationId: string): void {
    const regionDef = getRegionById(this.echoes.activeRegionId);
    const loc = regionDef.locations.find((l) => l.id === locationId && l.enterable);
    if (!loc) return;
    if (this.activeInterior) {
      this.performExitInterior();
    }
    const exitPos = { x: loc.x, z: loc.z + 4.5 };
    const session = this.regionalInteriors.load(
      this.echoes.activeRegionId,
      loc,
      this.echoes,
      exitPos
    );
    this.setOutdoorVisibility(false);
    this.regionalInteriorInteractCache = null;
    this.audio.setRegionalInteriorAmbience(session.ambience);
    this.player.interiorOverride = {
      floorY: session.floorY,
      bounds: session.bounds,
      resolveCollision: (x, z, y, r, out) =>
        this.regionalInteriors.resolveCollision(x, z, y, r, out),
      getFloorYForPlayer: () => session.floorY,
    };
    this.player.teleport(session.spawn.x, session.spawn.z, session.spawn.yaw, session.floorY);
    const cx = (session.bounds.minX + session.bounds.maxX) * 0.5;
    const cz = (session.bounds.minZ + session.bounds.maxZ) * 0.5;
    this.dayNight.setIndoorMode(true, cx, session.floorY, cz);
    this.cameraRig.snapBehind(this.player.position, this.player.yaw, true, session.bounds);
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorToggle();
    if (discoverLocation(this.echoes, loc.id)) {
      this.xp += 45;
      this.level = 1 + Math.floor(this.xp / 250);
    }
    this.toast(`Entered ${loc.name}`, `${regionDef.name} · 3D Interior`, 'info');
    this.emitHud();
  }

  enterRegionalInterior(locationId?: string, immediate = false): boolean {
    if (this.vehicles.activeVehicle) return false;
    const targetId = locationId ?? this.regionInteractCache.interior?.location.id;
    if (!targetId) return false;
    // Preserve Mji Mkuu's existing Central Station Café interior without duplicating it
    if (targetId === 'loc_central_station_cafe') {
      this.enterInterior('station_cafe', immediate);
      return true;
    }
    const regionDef = getRegionById(this.echoes.activeRegionId);
    const loc = regionDef.locations.find((l) => l.id === targetId && l.enterable);
    if (!loc) return false;
    this.clearTransitionTimer();
    if (immediate || !this.callbacks.onInteriorFade) {
      this.performEnterRegionalInterior(loc.id);
      return true;
    }
    this.audio.playDoorToggle();
    this.callbacks.onInteriorFade(true);
    this.transitionTimerId = window.setTimeout(() => {
      if (this.disposed) return;
      this.performEnterRegionalInterior(loc.id);
      this.transitionTimerId = window.setTimeout(() => {
        this.transitionTimerId = null;
        if (!this.disposed) this.callbacks.onInteriorFade?.(false);
      }, 60);
    }, 150);
    return true;
  }

  private performExitRegionalInterior(): void {
    const session = this.regionalInteriors.getActiveSession();
    if (!session) return;
    this.regionalInteriors.unload();
    this.regionalInteriorInteractCache = null;
    this.audio.setRegionalInteriorAmbience(null);
    this.setOutdoorVisibility(true);
    this.player.interiorOverride = null;
    this.dayNight.setIndoorMode(false);
    const sy = this.regions.getGroundHeight(session.exitOutdoorPos.x, session.exitOutdoorPos.z);
    this.player.teleport(session.exitOutdoorPos.x, session.exitOutdoorPos.z, 0, sy);
    if (this.echoes.activeRegionId === 'mji_mkuu') {
      this.audio.setDistrictAmbience(getDistrictIdAt(session.exitOutdoorPos.x, session.exitOutdoorPos.z));
    } else {
      const regionDef = getRegionById(this.echoes.activeRegionId);
      if (this.scene.fog instanceof THREE.Fog || this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.set(regionDef.fogHex);
      }
      this.audio.setRegionalAmbience(this.echoes.activeRegionId, this.regions.activeWeather);
    }
    this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
    this.postPipeline.invalidateTemporalHistory();
    this.audio.playDoorToggle();
    this.emitHud();
  }

  exitRegionalInterior(immediate = false): void {
    if (!this.regionalInteriors.getActiveSession()) return;
    this.clearTransitionTimer();
    if (immediate || !this.callbacks.onInteriorFade) {
      this.performExitRegionalInterior();
      return;
    }
    this.callbacks.onInteriorFade(true);
    this.transitionTimerId = window.setTimeout(() => {
      if (this.disposed) return;
      this.performExitRegionalInterior();
      this.transitionTimerId = window.setTimeout(() => {
        this.transitionTimerId = null;
        if (!this.disposed) this.callbacks.onInteriorFade?.(false);
      }, 60);
    }, 140);
  }

  interactRegionalInterior(): boolean {
    const session = this.regionalInteriors.getActiveSession();
    if (!session) return false;
    const hit = this.regionalInteriors.findNearestInteractable(this.player.position);
    if (!hit) return false;
    if (hit.kind === 'exit') {
      this.exitRegionalInterior();
      return true;
    }
    if (hit.kind === 'npc' && hit.npc) {
      this.audio.playChime('ui');
      this.toast(`${hit.npc.name} · ${hit.npc.role}`, hit.npc.dialogue, 'info');
      return true;
    }
    if (hit.kind === 'collectible' && hit.collectible) {
      const res = collectEchoItem(this.echoes, hit.collectible);
      if (res.added) {
        this.regionalInteriors.syncCollected(hit.collectible.id);
        this.regions.syncCollectibleVisibility(this.echoes);
        this.audio.playChime('objective');
        this.xp += 120;
        this.level = 1 + Math.floor(this.xp / 250);
        this.toast(res.label, hit.collectible.memoryText, 'gold');
        this.triggerAutoSave();
        this.emitHud();
      }
      return true;
    }
    if (hit.kind === 'echo_pedestal') {
      const res = tryTriggerEchoPulse(this.echoes);
      if (!res.ok) {
        this.toast('Echo Resonance Low', res.reason, 'warn');
        return true;
      }
      this.regionalInteriors.triggerPulse(
        this.player.position.x,
        session.floorY,
        this.player.position.z
      );
      this.audio.playChime('objective');
      this.toast(hit.label, 'Echo resonance reveals memories lingering within these walls.', 'info');
      this.emitHud();
      return true;
    }
    if (hit.kind === 'prop') {
      this.audio.playChime('ui');
      this.toast(hit.label, hit.propDetail ?? hit.sublabel, 'info');
      return true;
    }
    return false;
  }

  getInteriorDebugStats(): {
    activeId: string | null;
    loadedCount: number;
    indoorNpcCount: number;
    lightMode: string;
    playerPos: { x: number; y: number; z: number; yaw: number };
    seated: boolean;
    outdoorVisible: boolean;
  } {
    return {
      activeId: this.interiors.getActiveId(),
      loadedCount: this.interiors.getLoadedCount(),
      indoorNpcCount: this.interiors.getIndoorNpcCount(),
      lightMode: this.interiors.getLightModeName(),
      playerPos: {
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        yaw: this.player.yaw,
      },
      seated: Boolean(this.player.seatedPose),
      outdoorVisible: this.city.group.visible,
    };
  }

  private handleInteriorPropAction(propId: string): boolean {
    if (propId === 'stand_up' && this.player.seatedPose) {
      this.player.standUp();
      this.audio.playChime('ui');
      this.emitHud();
      return true;
    }

    const greet = this.interiors.getNpcGreetingById(propId);
    if (greet) {
      this.audio.playChime('ui');
      this.toast(`${greet.name} · ${greet.role}`, greet.text, 'info');
      return true;
    }

    const item = this.interiors.getInteractableById(propId);
    if (!item) return false;
    const act = item.action;
    if (act.type === 'exit') {
      this.exitInterior();
      return true;
    }
    if (act.type === 'shop') {
      this.audio.playChime('ui');
      this.callbacks.onOpenShop(act.tab);
      return true;
    }
    if (act.type === 'light_switch') {
      const modeName = this.interiors.cycleLights();
      this.audio.playChime('ui');
      this.toast('Lighting Updated', `Mode: ${modeName}`, 'info');
      this.emitHud();
      return true;
    }
    if (act.type === 'door_toggle') {
      const isOpen = this.interiors.toggleHingedDoor(act.doorKey);
      this.audio.playDoorToggle();
      this.toast(item.label.replace(/^(Open|Close)\s+/, ''), isOpen ? 'Door opened' : 'Door closed', 'info');
      this.emitHud();
      return true;
    }
    if (act.type === 'sit') {
      this.player.sitAt(act);
      this.audio.playChime('ui');
      this.toast(`Seated · ${act.label}`, 'Move or tap Stand to get up', 'info');
      this.emitHud();
      return true;
    }
    if (act.type === 'rest') {
      this.player.health = 100;
      this.player.stamina = 100;
      this.audio.playChime('purchase');
      this.toast(act.title, act.detail, 'green');
      this.emitHud();
      return true;
    }
    if (act.type === 'info') {
      this.audio.playChime('ui');
      this.toast(act.title, act.detail, 'info');
      return true;
    }
    if (act.type === 'malik_booth') {
      const isReplay = !this.isChroniclesPreCafeActive();
      this.startMalikCafeScene(isReplay);
      return true;
    }
    return false;
  }

  triggerInteract(): void {
    if (this.mode !== 'playing') return;
    if (this.vehicles.activeVehicle) return;

    if (this.activeInterior) {
      if (this.player.seatedPose) {
        this.player.standUp();
        this.audio.playChime('ui');
        this.emitHud();
        return;
      }
      if (
        this.nearestNpcCache &&
        (!this.nearestServiceCache ||
          (this.nearestServiceCache.kind !== 'exit_interior' &&
            this.nearestNpcCache.distance <= this.nearestServiceCache.distance + 0.45))
      ) {
        this.audio.playChime('ui');
        this.callbacks.onStartDialogue(this.nearestNpcCache.id);
        return;
      }
      if (this.nearestServiceCache?.kind === 'exit_interior') {
        this.exitInterior();
        return;
      }
      if (this.nearestServiceCache?.kind === 'interior_prop') {
        this.handleInteriorPropAction(this.nearestServiceCache.id);
        return;
      }
      if (this.activeInterior.serviceTab) {
        this.audio.playChime('ui');
        this.callbacks.onOpenShop(this.activeInterior.serviceTab);
        return;
      }
    }

    if (this.regionalInteriors.getActiveSession()) {
      if (this.interactRegionalInterior()) return;
      return;
    }

    if (
      this.nearestServiceCache?.kind === 'interior' &&
      this.nearestServiceCache.id === 'station_cafe' &&
      !this.story.storyFlags?.malikCafeSceneCompleted
    ) {
      this.triggerServiceAction(this.nearestServiceCache);
      return;
    }

    if (this.nearestNpcCache) {
      if (this.nearestNpcCache.id === 'malik' && this.isChroniclesPreCafeActive()) {
        this.triggerMalikCafeCue();
        return;
      }
      this.audio.playChime('ui');
      this.callbacks.onStartDialogue(this.nearestNpcCache.id);
      return;
    }
    if (this.nearestServiceCache) {
      this.triggerServiceAction(this.nearestServiceCache);
      return;
    }
    if (this.regionInteractCache.interior) {
      this.enterRegionalInterior(this.regionInteractCache.interior.location.id);
      return;
    }
    if (this.nearestVehicleCache) {
      this.triggerVehicleToggle();
    }
  }

  triggerServiceAction(service: NearbyInteraction): void {
    if (service.kind === 'housing') {
      this.audio.playChime('ui');
      this.callbacks.onOpenHousing?.(false);
    } else if (service.kind === 'interior') {
      this.enterInterior(service.id as InteriorDoorInfo['id']);
    } else if (service.kind === 'exit_interior') {
      this.exitInterior();
    } else if (service.kind === 'interior_prop') {
      this.handleInteriorPropAction(service.id);
    } else if (service.kind === 'garage') {
      this.player.health = 100;
      this.player.stamina = 100;
      this.audio.playChime('purchase');
      this.toast('Enterprise Auto Garage', 'Health & stamina fully restored · Free Co-op tune-up', 'green');
      this.triggerAutoSave();
      this.emitHud();
    } else if (service.kind === 'shop') {
      this.audio.playChime('ui');
      this.callbacks.onOpenShop('wardrobe');
    } else if (service.kind === 'restaurant') {
      this.audio.playChime('ui');
      this.callbacks.onOpenShop('restaurant');
    } else if (service.kind === 'train_station') {
      this.boardTrainAtStation(service.id);
    } else if (service.kind === 'matatu_ride') {
      this.boardMatatuById(service.id);
    } else if (service.kind === 'helicopter' || service.kind === 'aeroplane') {
      this.enterAircraftById(service.id);
    }
  }

  triggerVehicleToggle(): void {
    if (this.mode !== 'playing' || this.activeInterior || this.regionalInteriors.getActiveSession()) return;
    this.audio.unlock();

    if (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard()) {
      this.exitActiveTransport(false);
      return;
    }

    if (this.vehicles.activeVehicle) {
      const wasMatatu = isMatatuVehicleType(this.vehicles.activeVehicle.spec.type);
      const exitSpot = this.vehicles.exitVehicle(this.collisions);
      if (exitSpot) {
        this.player.hiddenInCar = false;
        this.player.ridingBike = false;
        this.player.rig.root.rotation.order = 'XYZ';
        this.player.teleport(exitSpot.x, exitSpot.z, exitSpot.yaw, exitSpot.y);
        if (wasMatatu) {
          this.ownedNganyaMusicOn = false;
          this.audio.setNganyaMusic(false);
          this.audio.playDoorSlide(true);
        } else {
          this.audio.playDoorToggle();
        }
        this.postPipeline.invalidateTemporalHistory();
      }
      this.emitHud();
      return;
    }

    // Check nearby aircraft, Metro-Rail station, or circulating Matatu/Nganya
    const nearAircraft = this.aviation.findNearestAircraftPrompt(this.player.position.x, this.player.position.z);
    if (nearAircraft) {
      this.enterAircraftById(nearAircraft.id);
      return;
    }
    const nearStation = this.railway.findNearestStationPrompt(this.player.position, 11.5);
    if (nearStation) {
      this.boardTrainAtStation(nearStation.id);
      return;
    }

    const nearVeh = this.vehicles.findNearestVehicle(this.player.position, 5.0);
    const nearMatatu = this.matatuNetwork.findNearestBoardablePrompt(this.player.position, 10.5);
    if (nearMatatu && (!nearVeh || nearMatatu.distance <= nearVeh.distance + 2.5)) {
      this.boardMatatuById(nearMatatu.id);
      return;
    }

    if (nearVeh) {
      const entered = this.vehicles.enterVehicle(nearVeh.id);
      if (entered) {
        const isMatatu = isMatatuVehicleType(entered.spec.type);
        if (isMatatu) {
          this.audio.playDoorSlide(true);
        } else {
          this.audio.playDoorToggle();
        }
        if (entered.spec.type === 'motorcycle') {
          this.player.hiddenInCar = false;
          this.player.ridingBike = true;
        } else {
          this.player.hiddenInCar = true;
          this.player.ridingBike = false;
        }
        if (entered.spec.type === 'nganya') {
          this.ownedNganyaMusicOn = true;
          this.audio.setNganyaMusic(true);
          this.audio.playMatatuHorn('nganya');
        }
        this.postPipeline.invalidateTemporalHistory();
        this.missions.notifyEnteredVehicle(
          entered.spec.type,
          (obj) => this.handleObjectiveComplete(obj),
          (m) => this.handleMissionComplete(m),
          this.story.decisions
        );
        const driveHint =
          entered.spec.type === 'nganya'
            ? 'WASD Drive · H Horn · M Music'
            : isMatatu
            ? 'WASD Drive · H PSV Horn'
            : 'Use pedals / WASD to drive · H for horn';
        this.toast(`Entered ${entered.spec.displayName}`, driveHint, 'info');
      }
      this.emitHud();
    }
  }

  // --- Cinematic Cutscenes & Branching Decisions ---
  startCutscene(cutsceneId: string, customDef?: CutsceneDef): void {
    const def = customDef || CUTSCENES[cutsceneId];
    if (!def) return;

    // Exit interior cleanly before sweeping outdoor shots
    if (this.activeInterior) {
      this.exitInterior(true);
    }

    // Filter conditional shots against established story decisions
    const filteredShots = def.shots.filter((shot) => {
      if (!shot.requireDecision) return true;
      return this.story.decisions[shot.requireDecision.id] === shot.requireDecision.value;
    });
    const shots = filteredShots.length > 0 ? filteredShots : def.shots;

    if (def.id !== ACTIVE_INTRO_CUTSCENE_ID && !this.story.seenCinematics.includes(def.id)) {
      this.story.seenCinematics.push(def.id);
    }

    this.activeCinematic = {
      cutscene: def,
      shots,
      shotIndex: 0,
      elapsedInShot: 0,
      awaitingDecision: null,
      followupLine: null,
    };
    const prevMode = this.mode;
    this.mode = 'cinematic';
    if (prevMode === 'paused') {
      this.loop.resetOnResume(performance.now());
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
      if (!this.disposed && !this.isHidden) {
        this.scheduleNext();
      }
    }
    this.clearAllInputs();
    this.cameraRig.resetCinematicShot();
    this.postPipeline.invalidateTemporalHistory();
    this.audio.unlock();
    VoiceService.unlock();
    this.audio.setMusicMood(def.musicMood);

    const first = shots[0];
    if (first?.timeOfDayHint !== undefined) {
      this.dayNight.setTime(first.timeOfDayHint);
    }
    if (first?.sting) {
      this.audio.playSting(first.sting);
    }
    this.npcs.setCinematicSpeaker(
      first?.speakerId && first.speakerId !== 'juma' && first.speakerId !== 'narrator'
        ? first.speakerId
        : null
    );
    if (first) {
      this.triggerCutsceneShotVoice(first);
    }

    // Ensure district streaming covers the cutscene's camera focus immediately
    if (first?.camLook || first?.camPos) {
      const look = first.camLook || first.camPos!;
      this.streamedDistricts = [
        ...this.city.expansion.updateStreaming(look.x, look.z, this.effectiveQuality, 0, this.viewDistanceScale),
      ];
    } else if (first?.focusNpcId) {
      const np = this.npcs.getNpcPosition(first.focusNpcId);
      if (np) {
        this.streamedDistricts = [
          ...this.city.expansion.updateStreaming(np.x, np.z, this.effectiveQuality, 0, this.viewDistanceScale),
        ];
      }
    }

    this.emitCinematic();
    this.emitHud();
  }

  private triggerCutsceneShotVoice(shot: { speakerId?: string; speaker?: string; text?: string }): void {
    const clean = (shot.text || '').trim();
    if (!clean) return;
    const effectiveVol = this.settings.voiceVolume * this.settings.masterVolume;
    VoiceService.setVolume(effectiveVol);
    if (effectiveVol <= 0.01) {
      VoiceService.startOfflineCadence(clean);
      return;
    }
    const allowNetwork =
      !this.settings.offlineDialogueOnly && this.settings.afiProviderMode !== 'local-only';
    const speakerId = shot.speakerId || 'narrator';
    VoiceService.setOnSpeakingChange((speaking) => {
      this.audio.setVoiceDucking(speaking);
    });
    void VoiceService.speak(
      speakerId,
      clean,
      allowNetwork,
      {
        name: shot.speaker || undefined,
        language: this.settings.language,
        expression: {
          sceneType: 'cutscene',
          isTurnTransition: true,
        },
      },
      {
        mode: allowNetwork ? 'auto' : 'local-only',
      }
    );
  }

  advanceCutscene(): void {
    const ac = this.activeCinematic;
    if (!ac || ac.awaitingDecision) return;
    if (ac.followupLine) {
      this.continueAfterDecision();
      return;
    }

    const nextIdx = ac.shotIndex + 1;
    if (nextIdx < ac.shots.length) {
      ac.shotIndex = nextIdx;
      ac.elapsedInShot = 0;
      this.postPipeline.invalidateTemporalHistory();
      const shot = ac.shots[nextIdx];
      if (shot.timeOfDayHint !== undefined) {
        this.dayNight.setTime(shot.timeOfDayHint);
      }
      if (shot.sting) {
        this.audio.playSting(shot.sting);
      }
      this.npcs.setCinematicSpeaker(
        shot.speakerId && shot.speakerId !== 'juma' && shot.speakerId !== 'narrator'
          ? shot.speakerId
          : null
      );
      this.triggerCutsceneShotVoice(shot);
      if (shot.camLook || shot.camPos) {
        const focus = shot.camLook || shot.camPos!;
        this.streamedDistricts = [
          ...this.city.expansion.updateStreaming(focus.x, focus.z, this.effectiveQuality, 0, this.viewDistanceScale),
        ];
      } else if (shot.focusNpcId) {
        const np = this.npcs.getNpcPosition(shot.focusNpcId);
        if (np) {
          this.streamedDistricts = [
            ...this.city.expansion.updateStreaming(np.x, np.z, this.effectiveQuality, 0, this.viewDistanceScale),
          ];
        }
      }
      this.emitCinematic();
      return;
    }

    // Reached end of shots: open pending decision or finish cutscene
    if (ac.cutscene.decisionId) {
      const dec = DECISIONS[ac.cutscene.decisionId];
      if (dec) {
        ac.awaitingDecision = dec;
        this.audio.playSting('decision');
        this.emitCinematic();
        return;
      }
    }

    this.finishCutscene();
  }

  skipCutscene(): void {
    const ac = this.activeCinematic;
    if (!ac) return;
    VoiceService.stop();
    this.audio.setVoiceDucking(false);
    // Never allow skipping past a required branching decision — jump straight to it!
    if (ac.cutscene.decisionId && !ac.followupLine) {
      const dec = DECISIONS[ac.cutscene.decisionId];
      if (dec) {
        ac.shotIndex = ac.shots.length - 1;
        ac.awaitingDecision = dec;
        this.audio.playSting('decision');
        this.emitCinematic();
        return;
      }
    }
    if (ac.followupLine) {
      this.continueAfterDecision();
      return;
    }
    this.finishCutscene();
  }

  chooseDecision(decisionId: DecisionId, optionId: string): void {
    const def = DECISIONS[decisionId];
    const opt = def?.options.find((o) => o.id === optionId);
    if (!def || !opt) return;

    const alreadyMadeSame = this.story.decisions[decisionId] === optionId;
    const hadPreviousChoice = Boolean(this.story.decisions[decisionId]);
    this.story.decisions[decisionId] = optionId;
    this.story.missionOutcomes[def.missionId] = opt.outcomeTag;

    // Apply relationship shifts & financial/XP adjustments only on first choice (prevent infinite cash replay exploit!)
    if (!hadPreviousChoice) {
      for (const [npcKey, delta] of Object.entries(opt.relationshipDeltas)) {
        const key = npcKey as NpcId;
        const cur = this.story.relationships[key] ?? 0;
        const nextScore = THREE.MathUtils.clamp(cur + (delta ?? 0), -100, 100);
        this.story.relationships[key] = nextScore;
        if (delta) {
          AFICore.recordRelationshipChange(key, delta, nextScore, opt.outcomeTag);
        }
      }
      if (opt.cashDelta) {
        this.currency = Math.max(0, this.currency + opt.cashDelta);
      }
      if (opt.xpDelta) {
        this.xp += opt.xpDelta;
        this.level = 1 + Math.floor(this.xp / 250);
      }
    }

    if (opt.unlockOutfitId && !this.ownedOutfitIds.includes(opt.unlockOutfitId)) {
      this.ownedOutfitIds.push(opt.unlockOutfitId);
    }

    if (opt.endingId) {
      this.story.completedEndingId = opt.endingId;
      if (!this.story.unlockedEndings.includes(opt.endingId)) {
        this.story.unlockedEndings.push(opt.endingId);
      }
      this.pendingEndingId = opt.endingId;
    }

    this.missions.applyStoryBranches(this.story.decisions);
    this.missions.notifyDecisionCompleted(
      decisionId,
      (obj) => this.handleObjectiveComplete(obj),
      (m) => this.handleMissionComplete(m),
      this.story.decisions
    );
    this.syncChapterProgress();
    this.audio.playChime('objective');
    this.triggerAutoSave();

    if (this.activeCinematic) {
      this.activeCinematic.awaitingDecision = null;
      this.activeCinematic.followupLine = {
        speaker: opt.followupLine.speaker,
        text: opt.followupLine.text,
      };
      this.npcs.setCinematicSpeaker(
        opt.followupLine.speakerId &&
          opt.followupLine.speakerId !== 'juma' &&
          opt.followupLine.speakerId !== 'narrator'
          ? opt.followupLine.speakerId
          : null
      );
      this.triggerCutsceneShotVoice(opt.followupLine);
      this.emitCinematic();
    }
    this.emitHud();
  }

  continueAfterDecision(): void {
    const ending = this.pendingEndingId;
    this.pendingEndingId = null;
    if (ending && ACTIVE_ENDINGS[ending]) {
      this.npcs.setFinaleStaging(false);
      const endingScene = buildEndingCutscene(ending);
      this.startCutscene(endingScene.id, endingScene);
      return;
    }
    this.finishCutscene();
  }

  private finishCutscene(): void {
    const finished = this.activeCinematic?.cutscene;
    this.activeCinematic = null;
    VoiceService.setOnSpeakingChange(null);
    VoiceService.stop();
    this.audio.setVoiceDucking(false);
    this.npcs.setCinematicSpeaker(null);
    this.npcs.setLipSyncAmplitude(0);
    this.npcs.setFinaleStaging(false);
    this.decisionCooldownSec = 2.5;
    this.callbacks.onCinematicChange(null);

    if (finished && !this.story.seenCinematics.includes(finished.id)) {
      this.story.seenCinematics.push(finished.id);
    }

    if (finished?.endingId) {
      this.mode = 'credits';
      this.audio.setMusicMood(finished.musicMood);
      this.callbacks.onEndingReached(finished.endingId);
      this.emitHud();
      return;
    }

    this.mode = 'playing';
    this.audio.setMusicMood('none');
    const targetPos = this.vehicles.activeVehicle
      ? this.vehicles.activeVehicle.position
      : this.player.position;
    const targetYaw = this.vehicles.activeVehicle
      ? this.vehicles.activeVehicle.yaw
      : this.player.yaw;
    this.streamedDistricts = [
      ...this.city.expansion.updateStreaming(
        targetPos.x,
        targetPos.z,
        this.effectiveQuality,
        0,
        this.viewDistanceScale
      ),
    ];
    this.cameraRig.snapBehind(targetPos, targetYaw, Boolean(this.activeInterior));
    this.postPipeline.invalidateTemporalHistory();

    // Only after the opening cinematic finishes or is skipped, present the Echoes opening card
    const activeM = this.missions.getActiveMission();
    if (finished?.id === ACTIVE_INTRO_CUTSCENE_ID && activeM?.id === ACTIVE_ENTRY_MISSION_ID) {
      const activeObj = this.missions.getActiveObjective() || activeM.objectives[0];
      const objLabel = activeObj
        ? getObjectiveDisplayLabel(activeObj, this.story.decisions)
        : 'Explore Central Grand Station & Mji Mkuu';
      this.audio.playChime('ui');
      this.callbacks.onTitleCard({
        id: `start_${activeM.id}_${Date.now()}`,
        kicker: ACTIVE_CAMPAIGN_TITLE,
        title: `${ACTIVE_CAMPAIGN_SHORT_TITLE.toUpperCase()} — ${ACTIVE_CAMPAIGN_SUBTITLE.toUpperCase()}`,
        subtitle: `Objective: ${objLabel}.`,
        tone: 'start',
      });
    }

    this.triggerAutoSave();
    this.emitHud();
  }

  // --- Housing Finder & Rental Progression ---
  openHousingFinder(): void {
    this.audio.playChime('ui');
    this.callbacks.onOpenHousing?.(false);
  }

  inspectHousingProperty(propertyId: string): void {
    const prop = getHousingById(propertyId);
    if (!prop) return;
    if (!this.housing.inspectedHomeIds.includes(prop.id)) {
      this.housing.inspectedHomeIds.push(prop.id);
      this.triggerAutoSave();
      this.emitHud();
    }
  }

  rentHousingProperty(propertyId: string): {
    ok: boolean;
    message: string;
    property?: HousingPropertyDef;
  } {
    const res = attemptRentProperty(propertyId, this.currency, this.housing);
    if (!res.ok || !res.property) {
      if (res.reason === 'insufficient_funds' && res.property) {
        const deficit = res.property.monthlyRentKsh - this.currency;
        return {
          ok: false,
          message: `Unavailable right now — you need KSh ${deficit.toLocaleString()} more for ${res.property.name}.`,
        };
      }
      if (res.reason === 'already_rented' && res.property) {
        return {
          ok: false,
          message: `You are already settled in ${res.property.name}.`,
          property: res.property,
        };
      }
      return { ok: false, message: 'Property not available.' };
    }

    this.currency = res.currencyAfter;
    this.housing = res.housingAfter;
    this.story.storyFlags = {
      ...(this.story.storyFlags || {}),
      rentedHomeId: res.property.id,
    };
    this.audio.playChime('purchase');
    const chargeText =
      res.chargedAmount > 0
        ? `-KSh ${res.chargedAmount.toLocaleString()} · Step inside to drop your bags`
        : 'Moved back in · Already paid';
    this.toast(`Home Secured: ${res.property.name}`, chargeText, 'green');
    this.missions.notifyHousingAction(
      'rented',
      res.property.doorPos,
      (obj) => this.handleObjectiveComplete(obj),
      (m) => this.handleMissionComplete(m),
      this.story.decisions
    );
    this.triggerAutoSave();
    this.emitHud();
    return {
      ok: true,
      property: res.property,
      message:
        res.chargedAmount > 0
          ? `Leased ${res.property.name} for KSh ${res.chargedAmount.toLocaleString()}. Head to your door to step inside!`
          : `Moved back into ${res.property.name}.`,
    };
  }

  goToAndEnterRentedHome(propertyId: string): void {
    const prop = getHousingById(propertyId);
    if (!prop || !this.housing.paidHomeIds.includes(prop.id)) return;
    if (this.vehicles.activeVehicle) {
      this.vehicles.exitVehicle(this.collisions);
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
    }
    this.enterInterior(prop.interiorId);
  }

  // --- Central Station Café Indoor Scene Infrastructure (no legacy mission gating) ---
  private isChroniclesPreCafeActive(): boolean {
    return false;
  }

  shouldRedirectMalikToCafe(): boolean {
    return false;
  }

  private syncMalikOutdoorGuideState(): void {
    this.npcs.setMalikCafeGuideState('normal');
  }

  triggerMalikCafeCue(): void {
    this.audio.playChime('ui');
    this.toast(
      'Central Station Café',
      'Step through the Central Station Café entrance doors to visit inside.',
      'gold'
    );
    this.emitHud();
  }

  private beginMalikCafeApproach(immediate: boolean): void {
    if (!this.activeInterior || this.activeInterior.id !== 'station_cafe') return;
    const seats = this.interiors.getStationCafeSeats();
    if (!seats) return;

    this.missions.notifyEnteredStationCafe();
    this.syncMalikOutdoorGuideState();

    if (immediate) {
      this.startMalikCafeScene(false);
      return;
    }

    this.dialogueNpcId = null;
    this.npcs.setDialogueNpc(null);
    this.mode = 'cinematic';
    this.clearAllInputs();
    this.audio.unlock();
    VoiceService.unlock();
    this.audio.setMusicMood('warm');
    this.interiors.triggerMalikBoothWave();
    this.interiors.setMalikCafeSceneState(true, false, 0, 'warm');

    const startX = this.player.position.x;
    const startZ = this.player.position.z;
    const targetX = seats.jumaPos.x;
    const targetZ = seats.jumaPos.z + 0.55;
    this.player.yaw = Math.atan2(targetX - startX, targetZ - startZ);
    this.player.rig.root.rotation.set(0, this.player.yaw, 0);

    this.cameraRig.resetCinematicShot();
    this.cameraRig.updateIndoorDialogueShot(
      1,
      'cafe_wide',
      'malik_approach',
      seats.jumaPos,
      seats.malikPos,
      seats.tablePos,
      this.activeInterior.insideBounds
    );
    this.postPipeline.invalidateTemporalHistory();

    this.malikCafeApproach = {
      elapsed: 0,
      duration: 1.25,
      startX,
      startZ,
      targetX,
      targetZ,
    };
    this.emitHud();
  }

  private updateMalikCafeApproach(dt: number): void {
    const ap = this.malikCafeApproach;
    const seats = this.interiors.getStationCafeSeats();
    if (!ap || !seats) {
      this.malikCafeApproach = null;
      return;
    }
    ap.elapsed += dt;
    const t = Math.min(1, ap.elapsed / ap.duration);
    const smooth = t * t * (3 - 2 * t);
    const px = THREE.MathUtils.lerp(ap.startX, ap.targetX, smooth);
    const pz = THREE.MathUtils.lerp(ap.startZ, ap.targetZ, smooth);
    this.player.position.set(px, seats.floorY, pz);
    this.player.capturePrevState();
    this.player.yaw = Math.atan2(seats.malikPos.x - px, seats.malikPos.z - pz);
    this.player.rig.root.position.set(px, seats.floorY, pz);
    this.player.rig.root.rotation.set(0, this.player.yaw, 0);
    this.player.rig.update(dt, t < 0.92 ? 'walk' : 'idle', t < 0.92 ? 0.55 : 0, 0);
    this.interiors.setMalikCafeSceneState(true, false, 0, 'warm');

    if (t >= 1) {
      this.malikCafeApproach = null;
      this.startMalikCafeScene(false);
    }
  }

  private emitMalikSceneState(): void {
    if (!this.activeMalikScene) {
      this.callbacks.onMalikSceneChange?.(null);
      return;
    }
    const s = this.activeMalikScene;
    this.callbacks.onMalikSceneChange?.({
      stage: s.stage,
      beat: s.awaitingChoice ? null : s.beats[s.beatIndex] ?? null,
      beatIndex: s.beatIndex,
      totalBeatsInStage: s.beats.length,
      paused: s.paused,
      awaitingChoice: s.awaitingChoice,
      isReplay: s.isReplay,
      voiceActive: this.malikVoicePlaying,
    });
  }

  startMalikCafeScene(isReplay = false): void {
    this.malikCafeApproach = null;
    this.pendingStartMalikInside = false;
    if (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard()) {
      this.exitActiveTransport(true);
    }
    if (this.vehicles.activeVehicle) {
      this.vehicles.exitVehicle(this.collisions);
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
    }
    if (this.activeInterior && this.activeInterior.id !== 'station_cafe') {
      this.performExitInterior();
    }
    if (!this.activeInterior || this.activeInterior.id !== 'station_cafe') {
      const cafeDoor = INTERIOR_DOORS.find((d) => d.id === 'station_cafe');
      if (!cafeDoor) return;
      this.performEnterInterior(cafeDoor);
    }

    const seats = this.interiors.getStationCafeSeats();
    if (!seats) return;

    this.dialogueNpcId = null;
    this.npcs.setDialogueNpc(null);
    this.mode = 'cinematic';
    this.clearAllInputs();
    this.audio.unlock();
    VoiceService.unlock();
    this.audio.setMusicMood('warm');
    VoiceService.setVolume(this.settings.voiceVolume * this.settings.masterVolume);
    VoiceService.setOnSpeakingChange((speaking) => {
      this.malikVoicePlaying = speaking;
      this.audio.setVoiceDucking(speaking);
      this.emitMalikSceneState();
    });

    // Mark "Enter Central Station Café" step cleanly while advancing to the indoor conversation
    if (!isReplay) {
      this.missions.notifyEnteredStationCafe();
      this.syncMalikOutdoorGuideState();
    }

    this.player.teleport(seats.jumaPos.x, seats.jumaPos.z, seats.jumaPos.yaw, seats.floorY);
    this.player.sitAt({
      x: seats.jumaPos.x,
      y: seats.floorY,
      z: seats.jumaPos.z,
      yaw: seats.jumaPos.yaw,
      standX: seats.jumaPos.x,
      standZ: seats.jumaPos.z + 0.95,
      label: 'Station Café Booth',
    });
    this.player.rig.update(0.016, 'seated_talk', 0.08, 0, 0, 0, 0, 'warm');

    const firstBeat = MALIK_SCENE_STAGE_A[0];
    this.interiors.setMalikCafeSceneState(true, false, 0, firstBeat.expression);
    this.cameraRig.resetCinematicShot();
    this.cameraRig.updateIndoorDialogueShot(
      1,
      firstBeat.cameraAngle,
      `malik_${firstBeat.id}`,
      seats.jumaPos,
      seats.malikPos,
      seats.tablePos,
      this.activeInterior?.insideBounds ?? null
    );
    this.postPipeline.invalidateTemporalHistory();

    this.activeMalikScene = {
      stage: 'stage_a',
      beats: [...MALIK_SCENE_STAGE_A],
      beatIndex: 0,
      pauseRemaining: firstBeat.pauseBeforeSec,
      beatElapsed: 0,
      paused: false,
      awaitingChoice: false,
      isReplay,
      voiceTriggered: false,
      voiceSettled: false,
    };
    this.malikVoicePlaying = false;
    this.emitMalikSceneState();
    this.emitHud();
  }

  private triggerMalikBeatVoice(beat: MalikSceneBeat): void {
    const sceneRef = this.activeMalikScene;
    if (!sceneRef) return;
    sceneRef.voiceSettled = false;
    const effectiveVol = this.settings.voiceVolume * this.settings.masterVolume;
    VoiceService.setVolume(effectiveVol);
    if (effectiveVol <= 0.01) {
      VoiceService.startOfflineCadence(beat.text);
      sceneRef.voiceSettled = true;
      return;
    }
    const allowNetwork =
      !this.settings.offlineDialogueOnly && this.settings.afiProviderMode !== 'local-only';
    const prevBeat = sceneRef.beatIndex > 0 ? sceneRef.beats[sceneRef.beatIndex - 1] : null;
    void VoiceService.speak(
      beat.speakerId,
      beat.text,
      allowNetwork,
      {
        name: beat.speakerName,
        language: this.settings.language,
        expression: {
          sceneType: 'indoor',
          speakerExpression: beat.expression,
          previousSpeakerId: prevBeat?.speakerId ?? null,
          isTurnTransition: Boolean(prevBeat && prevBeat.speakerId !== beat.speakerId),
        },
      },
      {
        mode: allowNetwork ? 'auto' : 'local-only',
        onEnd: (res) => {
          if (this.activeMalikScene === sceneRef) {
            sceneRef.voiceSettled = true;
            this.malikVoicePlaying = false;
            this.audio.setVoiceDucking(false);
            if (!res.played) {
              this.emitMalikSceneState();
            }
          }
        },
      }
    );
  }

  toggleMalikScenePause(): void {
    if (!this.activeMalikScene || this.activeMalikScene.awaitingChoice) return;
    this.activeMalikScene.paused = !this.activeMalikScene.paused;
    if (this.activeMalikScene.paused) {
      VoiceService.pause();
      this.audio.setVoiceDucking(false);
    } else {
      VoiceService.resume();
    }
    this.emitMalikSceneState();
  }

  replayMalikSceneBeat(): void {
    const s = this.activeMalikScene;
    if (!s || s.awaitingChoice) return;
    const beat = s.beats[s.beatIndex];
    if (!beat) return;
    s.paused = false;
    s.pauseRemaining = 0;
    s.beatElapsed = 0;
    s.voiceTriggered = true;
    s.voiceSettled = false;
    this.triggerMalikBeatVoice(beat);
    this.emitMalikSceneState();
  }

  advanceMalikSceneBeat(): void {
    const s = this.activeMalikScene;
    if (!s || s.awaitingChoice) return;
    VoiceService.stop();
    this.audio.setVoiceDucking(false);
    this.malikVoicePlaying = false;

    const nextIdx = s.beatIndex + 1;
    if (nextIdx < s.beats.length) {
      s.beatIndex = nextIdx;
      const beat = s.beats[nextIdx];
      s.pauseRemaining = beat.pauseBeforeSec;
      s.beatElapsed = 0;
      s.voiceTriggered = false;
      s.voiceSettled = false;
      this.interiors.setMalikCafeSceneState(true, false, 0, beat.expression);
      this.emitMalikSceneState();
      return;
    }

    if (s.stage === 'stage_a') {
      s.stage = 'stage_b';
      s.beats = [...MALIK_SCENE_STAGE_B];
      s.beatIndex = 0;
      const b0 = s.beats[0];
      s.pauseRemaining = b0.pauseBeforeSec;
      s.beatElapsed = 0;
      s.voiceTriggered = false;
      s.voiceSettled = false;
      this.audio.setMusicMood('tension');
      this.interiors.setMalikCafeSceneState(true, false, 0, b0.expression);
      this.emitMalikSceneState();
      return;
    }

    if (s.stage === 'stage_b') {
      s.stage = 'stage_c_choice';
      s.awaitingChoice = true;
      s.paused = false;
      this.audio.playSting('decision');
      this.interiors.setMalikCafeSceneState(true, false, 0, 'serious');
      this.emitMalikSceneState();
      return;
    }

    if (s.stage === 'stage_c_response') {
      s.stage = 'stage_d';
      s.beats = [...MALIK_SCENE_STAGE_D];
      s.beatIndex = 0;
      const d0 = s.beats[0];
      s.pauseRemaining = d0.pauseBeforeSec;
      s.beatElapsed = 0;
      s.voiceTriggered = false;
      s.voiceSettled = false;
      this.audio.setMusicMood('mystery');
      this.interiors.setMalikCafeSceneState(true, false, 0, d0.expression);
      this.emitMalikSceneState();
      return;
    }

    this.finishMalikCafeScene();
  }

  chooseMalikSceneOption(option: MalikChoiceOption): void {
    const s = this.activeMalikScene;
    if (!s || !s.awaitingChoice) return;
    this.story.storyFlags = {
      ...(this.story.storyFlags || {}),
      askedMalikAboutFather: option.id,
    };
    const responseBeats = buildMalikStageCResponse(option);
    s.stage = 'stage_c_response';
    s.beats = responseBeats;
    s.beatIndex = 0;
    s.awaitingChoice = false;
    s.paused = false;
    s.pauseRemaining = responseBeats[0].pauseBeforeSec;
    s.beatElapsed = 0;
    s.voiceTriggered = false;
    s.voiceSettled = false;
    this.audio.playChime('objective');
    this.interiors.setMalikCafeSceneState(true, false, 0, responseBeats[0].expression);
    this.emitMalikSceneState();
  }

  skipMalikScene(): void {
    const s = this.activeMalikScene;
    if (!s) return;
    VoiceService.stop();
    this.malikVoicePlaying = false;
    if (s.stage === 'stage_a' || s.stage === 'stage_b') {
      // Never skip past asking Malik about Juma's late father — jump straight to Stage C choice
      s.stage = 'stage_c_choice';
      s.awaitingChoice = true;
      s.paused = false;
      this.audio.playSting('decision');
      this.interiors.setMalikCafeSceneState(true, false, 0, 'serious');
      this.emitMalikSceneState();
      return;
    }
    this.finishMalikCafeScene();
  }

  private finishMalikCafeScene(): void {
    const s = this.activeMalikScene;
    if (!s) return;
    const isReplay = s.isReplay;
    this.activeMalikScene = null;
    this.malikVoicePlaying = false;
    VoiceService.setOnSpeakingChange(null);
    VoiceService.stop();
    this.interiors.setMalikCafeSceneState(false, false, 0, 'warm');
    this.player.standUp();
    this.mode = 'playing';
    this.audio.setMusicMood('none');
    this.callbacks.onMalikSceneChange?.(null);

    this.story.storyFlags = {
      ...(this.story.storyFlags || {}),
      malikCafeSceneCompleted: true,
    };
    const prevMalikRel = this.story.relationships.malik ?? 10;
    if (!isReplay && prevMalikRel < 25) {
      this.story.relationships.malik = Math.min(100, prevMalikRel + 15);
    }

    if (!isReplay) {
      this.missions.notifyMalikCafeCompleted(
        (obj) => this.handleObjectiveComplete(obj),
        (m) => this.handleMissionComplete(m),
        this.story.decisions
      );
    }
    this.syncMalikOutdoorGuideState();

    this.cameraRig.snapBehind(
      this.player.position,
      this.player.yaw,
      Boolean(this.activeInterior),
      this.activeInterior?.insideBounds ?? null
    );
    this.postPipeline.invalidateTemporalHistory();
    this.triggerAutoSave();
    this.emitHud();
  }

  private updateMalikSceneSimulation(dt: number): void {
    const s = this.activeMalikScene;
    const seats = this.interiors.getStationCafeSeats();
    if (!s || !seats) return;

    this.player.position.set(seats.jumaPos.x, seats.floorY, seats.jumaPos.z);
    this.player.capturePrevState();
    this.player.yaw = seats.jumaPos.yaw;
    this.player.speed = 0;
    this.player.rig.root.position.copy(this.player.position);
    this.player.rig.root.rotation.set(0, seats.jumaPos.yaw, 0);

    const beat = s.beats[s.beatIndex];
    if (s.awaitingChoice || s.paused) {
      const expr = s.awaitingChoice ? 'serious' : beat?.expression ?? 'neutral';
      this.player.rig.update(dt, 'seated_talk', 0.06, 0, 0, 0, 0, expr);
      this.interiors.setMalikCafeSceneState(true, false, 0, expr);
      return;
    }

    if (!beat) {
      this.finishMalikCafeScene();
      return;
    }

    if (s.pauseRemaining > 0) {
      s.pauseRemaining = Math.max(0, s.pauseRemaining - dt);
      this.player.rig.update(dt, 'seated_talk', 0.06, 0, 0, 0, 0, beat.expression);
      this.interiors.setMalikCafeSceneState(true, false, 0, beat.expression);
      if (s.pauseRemaining === 0 && !s.voiceTriggered) {
        s.voiceTriggered = true;
        this.triggerMalikBeatVoice(beat);
      }
      return;
    }

    if (!s.voiceTriggered) {
      s.voiceTriggered = true;
      this.triggerMalikBeatVoice(beat);
    }

    s.beatElapsed += dt;
    const rawAmp = VoiceService.sampleAmplitude(dt);
    const activeAmp = this.malikVoicePlaying ? Math.max(0.22, rawAmp) : rawAmp;
    const malikSpeaking = beat.speakerId === 'malik';
    const jumaSpeaking = beat.speakerId === 'juma';

    this.player.rig.update(
      dt,
      'seated_talk',
      jumaSpeaking ? 1 : 0.08,
      jumaSpeaking ? activeAmp : 0,
      0,
      0,
      0,
      beat.expression
    );
    this.interiors.setMalikCafeSceneState(
      true,
      malikSpeaking,
      malikSpeaking ? activeAmp : 0,
      beat.expression
    );

    const audioDone =
      (s.voiceSettled && s.beatElapsed >= Math.min(2.2, beat.durationSec * 0.45)) ||
      (!this.malikVoicePlaying && s.beatElapsed >= beat.durationSec) ||
      s.beatElapsed >= beat.durationSec + 8.5;

    if (audioDone) {
      this.advanceMalikSceneBeat();
    }
  }

  recordNpcInteraction(npcId: string, summaryFact?: string, topic?: string): void {
    const prev = this.npcMemory[npcId];
    const now = Date.now();
    const facts = prev ? [...prev.sharedFacts] : [];
    const cleanFact = summaryFact?.trim().slice(0, 118);
    if (cleanFact && !facts.includes(cleanFact)) {
      facts.push(cleanFact);
      if (facts.length > 8) facts.shift();
    }
    const topics = prev ? [...prev.topicsAsked] : [];
    const cleanTopic = topic?.trim().slice(0, 64);
    if (cleanTopic && !topics.includes(cleanTopic)) {
      topics.push(cleanTopic);
      if (topics.length > 8) topics.shift();
    }
    this.npcMemory[npcId] = {
      interactionCount: (prev?.interactionCount ?? 0) + 1,
      lastSpokenAt: now,
      lastDistrictId: getDistrictIdAt(this.player.position.x, this.player.position.z),
      sharedFacts: facts,
      topicsAsked: topics,
    };
    this.triggerAutoSave();
    this.emitHud();
  }

  replayIntroMovie(): void {
    this.startCutscene(ACTIVE_INTRO_CUTSCENE_ID);
  }

  startEchoesCampaign(): void {
    this.malikCafeApproach = null;
    this.pendingStartMalikInside = false;
    if (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard()) {
      this.exitActiveTransport(true);
    }
    if (this.activeInterior) {
      this.exitInterior(true);
    }
    if (this.vehicles.activeVehicle) {
      this.vehicles.exitVehicle(this.collisions);
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
      this.ownedNganyaMusicOn = false;
      this.audio.setNganyaMusic(false);
    }
    this.story.storyFlags = {
      ...(this.story.storyFlags || {}),
      activeCampaignId: 'echoes_of_mji_mkuu',
    };
    this.selectMission(ACTIVE_ENTRY_MISSION_ID, true);
    this.syncMalikOutdoorGuideState();
    this.player.teleport(52, 104, Math.PI * 0.25, 0.14);
    this.dayNight.setTime(6.8);
    this.streamedDistricts = [
      ...this.city.expansion.updateStreaming(52, 104, this.effectiveQuality, 0, this.viewDistanceScale),
    ];
    this.startCutscene(ACTIVE_INTRO_CUTSCENE_ID);
  }

  replayFinaleForEnding(): void {
    this.player.teleport(52, 104, Math.PI * 0.25, 0.14);
    this.startCutscene(ACTIVE_INTRO_CUTSCENE_ID);
    this.toast(
      ACTIVE_CAMPAIGN_SHORT_TITLE,
      'Finale scenes are awaiting the full supplied story bible.',
      'info'
    );
  }

  exitCreditsToFreeRoam(): void {
    this.audio.setMusicMood('none');
    this.setMode('playing');
    this.toast('Free Roam Unlocked', 'Continue exploring all 10 districts of Mji Mkuu.', 'gold');
  }

  private emitCinematic(): void {
    if (!this.activeCinematic) {
      this.callbacks.onCinematicChange(null);
      return;
    }
    this.callbacks.onCinematicChange({ ...this.activeCinematic });
  }

  private syncChapterProgress(): void {
    const active = this.missions.getActiveMission();
    let maxCh = this.story.currentChapter;
    if (active && active.category === 'story' && active.chapter > maxCh) {
      maxCh = active.chapter;
    }
    for (const id of this.missions.completedMissionIds) {
      const m = this.missions.missions.find((x) => x.id === id);
      if (m && m.category === 'story' && m.chapter > maxCh) maxCh = m.chapter;
    }
    if (maxCh > this.story.currentChapter) {
      this.story.currentChapter = maxCh;
      const chDef = STORY_CHAPTERS.find((c) => c.chapter === maxCh);
      if (chDef) {
        this.callbacks.onTitleCard({
          id: `ch_${maxCh}_${Date.now()}`,
          kicker: `ACT ${maxCh}`,
          title: chDef.title,
          subtitle: chDef.subtitle,
          tone: 'chapter',
        });
      }
    }
  }

  // --- Echoes of Mji Mkuu Season 1 World & Story Systems ---
  public travelToRegion(
    regionId: RegionId,
    mode: 'road' | 'ferry' | 'air' | 'echo_flashback' | 'fast_travel' = 'fast_travel',
    spawnOverride?: { x: number; z: number }
  ): boolean {
    if (
      regionId === 'northern_frontier' &&
      mode !== 'echo_flashback' &&
      !this.echoes.unlockedRegionIds.includes('northern_frontier')
    ) {
      this.toast(
        'Flashback Region Locked',
        'Touch the Heart of the Mountain Echo Stone in Mount Nyota (Act 5) to enter the Northern Frontier memory.',
        'warn'
      );
      return false;
    }
    if (regionId !== 'mji_mkuu' && !this.echoes.unlockedRegionIds.includes(regionId)) {
      unlockRegion(this.echoes, regionId);
    }
    if (this.activeInterior) {
      this.exitInterior(true);
    }
    if (this.regionalInteriors.getActiveSession()) {
      this.performExitRegionalInterior();
    }
    if (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard()) {
      this.exitActiveTransport(true);
    }
    if (this.vehicles.activeVehicle) {
      this.vehicles.exitVehicle(this.collisions);
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
    }

    this.echoes.activeRegionId = regionId;
    const regionDef = this.regions.loadRegion(regionId, this.echoes.martialLawActive, this.echoes);
    this.lastRegionWeather = this.regions.activeWeather;
    this.setOutdoorVisibility(true);

    const sx = spawnOverride?.x ?? regionDef.spawn.x;
    const sz = spawnOverride?.z ?? regionDef.spawn.z;
    const sy = this.regions.getGroundHeight(sx, sz);

    this.player.teleport(sx, sz, regionDef.spawn.yaw, sy);
    this.dayNight.syncSkyPosition(sx, sz);
    if (regionId === 'mji_mkuu') {
      this.dayNight.setIndoorMode(false);
      this.audio.setDistrictAmbience(getDistrictIdAt(sx, sz));
    } else {
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.set(regionDef.fogHex);
        this.baseRegionalFogFar = Math.max(this.scene.fog.far, 260);
        const wMod = getWeatherModifiers(this.regions.activeWeather);
        this.scene.fog.far = Math.max(85, this.baseRegionalFogFar * wMod.fogMultiplier);
      } else if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.set(regionDef.fogHex);
        this.baseRegionalFogDensity = this.scene.fog.density || 0.0045;
        const wMod = getWeatherModifiers(this.regions.activeWeather);
        this.scene.fog.density = this.baseRegionalFogDensity / Math.max(0.35, wMod.fogMultiplier);
      }
      this.audio.setRegionalAmbience(regionId, this.regions.activeWeather);
    }
    this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
    this.audio.playChime('objective');

    const modeLabel =
      mode === 'road'
        ? 'Road Travel'
        : mode === 'ferry'
        ? 'Ferry Crossing'
        : mode === 'air'
        ? 'Regional Flight'
        : mode === 'echo_flashback'
        ? 'Echo Flashback'
        : 'Fast Travel';
    this.toast(`Arrived: ${regionDef.name}`, `${modeLabel} · ${regionDef.weatherPatternLabel}`, 'info');
    this.triggerAutoSave();
    this.emitHud();
    return true;
  }

  public triggerEchoPulse(): boolean {
    const res = tryTriggerEchoPulse(this.echoes);
    if (!res.ok) {
      this.toast('Echo Pulse Unavailable', res.reason, 'warn');
      return false;
    }
    this.regions.triggerEchoPulse(this.player.position.x, this.player.position.y, this.player.position.z);
    this.audio.playChime('ui');
    // Reveal any uncollected collectibles within 55m (pulsing highlight lasts 6s)
    const nearbyCount = ECHOES_COLLECTIBLES.filter(
      (c) =>
        c.regionId === this.echoes.activeRegionId &&
        Math.hypot(c.x - this.player.position.x, c.z - this.player.position.z) <= 55
    ).length;
    this.toast(
      'Echo Pulse Sent',
      nearbyCount > 0
        ? `${nearbyCount} memory echo${nearbyCount > 1 ? 'es' : ''} revealed nearby for 6s.`
        : 'No uncollected echoes within range.',
      'info'
    );
    this.emitHud();
    return true;
  }

  public collectNearbyEchoItem(): { collected: boolean; title?: string; memoryText?: string } {
    const near = this.regionInteractCache.collectible;
    if (!near) return { collected: false };
    const result = collectEchoItem(this.echoes, near.item);
    if (!result.added) return { collected: false };
    this.regions.syncCollectibleVisibility(this.echoes);
    this.audio.playChime('objective');
    this.xp += 120;
    this.level = 1 + Math.floor(this.xp / 250);
    this.toast(result.label, near.item.memoryText, 'gold');
    this.triggerAutoSave();
    this.emitHud();
    return { collected: true, title: near.item.title, memoryText: near.item.memoryText };
  }

  public interactNearbyRegionNpc(): { name: string; role: string; dialogue: string } | null {
    const near = this.regionInteractCache.npc;
    if (!near) return null;
    this.audio.playChime('ui');
    this.toast(near.npc.name, near.npc.dialogue, 'info');
    return { name: near.npc.name, role: near.npc.role, dialogue: near.npc.dialogue };
  }

  public setupCampAndRest(): void {
    this.player.health = 100;
    this.player.stamina = 100;
    this.echoes.echoEnergy = 100;
    this.echoes.campPos = {
      regionId: this.echoes.activeRegionId,
      x: this.player.position.x,
      z: this.player.position.z,
    };
    const rep = this.echoes.regionReputation[this.echoes.activeRegionId] ?? 0;
    const standing = rep >= 30 ? 'Trusted' : rep >= 10 ? 'Welcoming' : rep <= -10 ? 'Wary' : 'Neutral';
    const bonusNote = rep >= 20 ? ' Local allies share supplies (+150 KSh).' : '';
    if (rep >= 20) {
      this.currency += 150;
    }
    this.dayNight.setTime((this.dayNight.timeHours + 6) % 24);
    this.audio.playChime('objective');
    this.toast(
      'Rested at Camp',
      `Health, stamina, and Echo energy restored. Standing: ${standing}.${bonusNote}`,
      'green'
    );
    this.triggerAutoSave();
    this.emitHud();
  }

  public photographNearbyWildlife(): boolean {
    const near = this.regionInteractCache.wildlife;
    if (!near) return false;
    const added = photographWildlife(this.echoes, near.key);
    if (!added) return false;
    this.xp += 85;
    this.level = 1 + Math.floor(this.xp / 250);
    this.echoes.regionReputation = {
      ...this.echoes.regionReputation,
      [this.echoes.activeRegionId]: (this.echoes.regionReputation[this.echoes.activeRegionId] ?? 0) + 2,
    };
    this.audio.playChime('objective');
    this.toast(
      `Photographed: ${near.label}`,
      `Added to wildlife observations (${this.echoes.wildlifePhotographed.length} total). +85 XP`,
      'gold'
    );
    this.triggerAutoSave();
    this.emitHud();
    return true;
  }

  public listenToNearbyEcho(): boolean {
    const near = this.regionInteractCache.listenObject;
    if (!near) return false;
    const cost = near.def.energyCost;
    if (this.echoes.echoEnergy < cost) {
      this.toast(
        'Insufficient Echo Energy',
        `Need ${cost} Echo Energy to listen to ${near.def.label} (${Math.floor(this.echoes.echoEnergy)} available).`,
        'warn'
      );
      return false;
    }
    this.echoes.echoEnergy = Math.max(0, this.echoes.echoEnergy - cost);
    unlockEchoAbility(this.echoes, 'echo_listening');
    this.regions.markRelicListened(near.def.id);
    this.regions.triggerEchoPulse(this.player.position.x, this.player.position.y, this.player.position.z);
    this.xp += 75;
    this.level = 1 + Math.floor(this.xp / 250);
    this.echoes.regionReputation = {
      ...this.echoes.regionReputation,
      [this.echoes.activeRegionId]: (this.echoes.regionReputation[this.echoes.activeRegionId] ?? 0) + 2,
    };
    this.audio.playChime('objective');
    this.toast(`Echo Listening: ${near.def.label}`, near.def.memoryText, 'gold');
    this.triggerAutoSave();
    this.emitHud();
    return true;
  }

  public submitEpisodeChoice(episodeId: string, choiceId: string, optionId: string): boolean {
    const res = applyEpisodeChoice(this.echoes, episodeId, choiceId, optionId);
    if (!res.ok) return false;
    this.audio.playChime('objective');
    this.toast('Choice Recorded', res.effectNote ?? 'Story standing updated.', 'gold');
    this.triggerAutoSave();
    this.emitHud();
    return true;
  }

  public completeActiveEpisode(episodeId?: string): boolean {
    const id = episodeId ?? this.missions.activeMissionId;
    const ep = getEpisodeById(id);
    if (!ep) return false;
    const ok = this.missions.completeEpisode(
      id,
      (m) => this.handleMissionComplete(m),
      this.story.decisions
    );
    return ok;
  }

  public attackNearbyBoss(befriend = false): void {
    const near = this.regionInteractCache.boss;
    if (!near) return;
    if (befriend && near.id === 'boss_lake_monster') {
      recordBossOutcome(this.echoes, near.id, this.echoes.activeRegionId, true);
      this.regions.removeBoss(near.id);
      this.xp += 350;
      this.audio.playChime('mission');
      this.toast('Lake Monster Befriended', 'The ancient guardian bows and clears the path to the Drowned City.', 'green');
      this.triggerAutoSave();
      this.emitHud();
      return;
    }
    const res = this.regions.damageBoss(near.id, 65);
    if (!res.found) return;
    this.audio.playBump(1.0);
    if (res.defeated) {
      recordBossOutcome(this.echoes, near.id, this.echoes.activeRegionId, false);
      this.xp += 450;
      this.currency += 2500;
      this.audio.playChime('mission');
      this.toast(`${res.name} Defeated`, '+KSh 2,500 · +450 XP', 'gold');
      this.triggerAutoSave();
    } else {
      this.toast(`${res.name}`, `HP: ${res.hp}/${res.maxHp}`, 'warn');
    }
    this.emitHud();
  }

  public weaveEchoMemories(stoneIds: string[]): { ok: boolean; message: string } {
    const res = tryWeaveMemories(this.echoes, stoneIds);
    if (!res.ok) {
      this.toast('Echo Weaving Failed', res.reason, 'warn');
      return { ok: false, message: res.reason ?? 'Could not weave memories.' };
    }
    this.audio.playChime('mission');
    this.toast('Memories Woven', res.memoryText, 'gold');
    this.triggerAutoSave();
    this.emitHud();
    return { ok: true, message: res.memoryText ?? 'Memories woven.' };
  }

  public triggerSeasonEnding(): void {
    const chosen = evaluateAvailableEnding(this.echoes, this.missions.completedMissionIds);
    this.story.completedEndingId = chosen.id;
    if (!this.story.unlockedEndings.includes(chosen.id)) {
      this.story.unlockedEndings.push(chosen.id);
    }
    this.echoes.sawSeason2Teaser = true;
    this.triggerAutoSave();
    this.callbacks.onEndingReached(chosen.id);
  }

  public getEchoesState(): EchoesState {
    return this.echoes;
  }

  public getRegionEpisodes() {
    return ECHOES_EPISODES;
  }

  // --- Economy & Missions API ---
  getMissions() {
    return this.missions.missions;
  }

  isMissionUnlocked(mission: MissionDef): boolean {
    return this.missions.isMissionUnlocked(mission);
  }

  selectMission(missionId: string, silent = false): void {
    const m = this.missions.selectMission(missionId, this.story.decisions);
    if (!m) return;
    if (this.vehicles.activeVehicle) {
      this.missions.notifyEnteredVehicle(
        this.vehicles.activeVehicle.spec.type,
        (obj) => this.handleObjectiveComplete(obj),
        (done) => this.handleMissionComplete(done),
        this.story.decisions
      );
    }
    if (!silent) {
      this.audio.playChime('ui');
      const nextObj = this.missions.getActiveObjective() || m.objectives[0];
      const isEchoesEntry = m.id === ACTIVE_ENTRY_MISSION_ID;
      this.callbacks.onTitleCard({
        id: `start_${m.id}_${Date.now()}`,
        kicker: isEchoesEntry ? ACTIVE_CAMPAIGN_TITLE : `${m.code} · Chapter ${m.chapter}`,
        title: m.title,
        subtitle: nextObj
          ? `Objective: ${getObjectiveDisplayLabel(nextObj, this.story.decisions)}.`
          : m.summary,
        tone: 'start',
      });
    }
    this.emitHud();
  }

  buyOrEquipOutfit(outfitId: string): { ok: boolean; message: string } {
    const outfit = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!outfit) return { ok: false, message: 'Outfit not found.' };
    if (this.ownedOutfitIds.includes(outfitId)) {
      this.equippedOutfitId = outfitId;
      this.player.setOutfit(outfit);
      this.audio.playChime('ui');
      this.triggerAutoSave();
      this.emitHud();
      return { ok: true, message: `Equipped ${outfit.name}.` };
    }
    if (outfit.price === 0) {
      return { ok: false, message: 'Unlocked by completing the corresponding story ending.' };
    }
    if (this.currency < outfit.price) {
      return { ok: false, message: `Need KSh ${outfit.price - this.currency} more.` };
    }
    this.currency -= outfit.price;
    this.ownedOutfitIds.push(outfitId);
    this.equippedOutfitId = outfitId;
    this.player.setOutfit(outfit);
    this.audio.playChime('purchase');
    this.toast(`Purchased ${outfit.name}`, `-KSh ${outfit.price.toLocaleString()}`, 'green');
    this.triggerAutoSave();
    this.emitHud();
    return { ok: true, message: `Bought & equipped ${outfit.name}!` };
  }

  buyOrSummonVehicle(type: VehicleType): { ok: boolean; message: string } {
    if (this.activeInterior) {
      return { ok: false, message: 'Step outside first to summon your vehicle.' };
    }
    const item = VEHICLE_SHOP_CATALOG.find((v) => v.id === type);
    if (!item) return { ok: false, message: 'Vehicle not found.' };
    if (!this.ownedVehicleIds.includes(type)) {
      if (this.currency < item.price) {
        return { ok: false, message: `Need KSh ${item.price - this.currency} more.` };
      }
      this.currency -= item.price;
      this.ownedVehicleIds.push(type);
      this.audio.playChime('purchase');
      this.toast(`Purchased ${item.name}`, `Delivered nearby · -KSh ${item.price.toLocaleString()}`, 'green');
    } else {
      this.audio.playChime('ui');
      this.toast(`${item.name} Delivered`, 'Parked just ahead of you', 'info');
    }
    const basePos = this.vehicles.activeVehicle ? this.vehicles.activeVehicle.position : this.player.position;
    const baseYaw = this.vehicles.activeVehicle ? this.vehicles.activeVehicle.yaw : this.player.yaw;
    this.vehicles.summonVehicle(type, basePos, baseYaw, this.collisions);
    this.triggerAutoSave();
    this.emitHud();
    return { ok: true, message: `${item.name} is parked ahead of you.` };
  }

  buyFood(foodId: string): { ok: boolean; message: string } {
    const food = FOOD_CATALOG.find((f) => f.id === foodId);
    if (!food) return { ok: false, message: 'Dish not found.' };
    if (this.currency < food.price) {
      return { ok: false, message: `Need KSh ${food.price - this.currency} more.` };
    }
    this.currency -= food.price;
    this.player.health = Math.min(100, this.player.health + food.healthRestore);
    this.player.stamina = Math.min(100, this.player.stamina + food.staminaRestore);
    this.audio.playChime('purchase');
    this.toast(`Enjoyed ${food.name}`, 'Health & stamina restored', 'green');
    this.triggerAutoSave();
    this.emitHud();
    return { ok: true, message: `Ordered ${food.name}!` };
  }

  fastTravelTo(x: number, z: number, label: string): void {
    if (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard()) {
      this.exitActiveTransport(true);
    }
    if (this.activeInterior) {
      this.exitInterior(true);
    }
    if (this.vehicles.activeVehicle) {
      this.vehicles.exitVehicle(this.collisions);
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
      this.ownedNganyaMusicOn = false;
      this.audio.setNganyaMusic(false);
    }
    const safe = { x, z, hitNormalX: 0, hitNormalZ: 0 };
    this.collisions.resolveCircle(x, z, 0.75, safe);
    this.player.teleport(safe.x, safe.z);
    this.dayNight.syncSkyPosition(safe.x, safe.z);
    this.dayNight.update(0, safe.x, safe.z);
    this.renderer.toneMappingExposure = this.dayNight.recommendedExposure;
    this.city.expansion.streaming.resetVelocity(safe.x, safe.z);
    this.streamedDistricts = [
      ...this.city.expansion.updateStreaming(safe.x, safe.z, this.effectiveQuality, 0, this.viewDistanceScale),
    ];
    const destDistrict = getDistrictIdAt(safe.x, safe.z);
    if (destDistrict !== this.lastDistrictId) {
      this.lastDistrictId = destDistrict;
      this.audio.setDistrictAmbience(destDistrict);
    }
    if (!this.story.visitedDistrictIds.includes(destDistrict)) {
      this.story.visitedDistrictIds.push(destDistrict);
    }
    const curStreet = getStreetAt(safe.x, safe.z);
    if (curStreet) {
      this.discoveredStreetIds.add(curStreet.id);
    }
    this.lastObjectiveDist = this.missions.update(
      0,
      this.player.position,
      (id) => this.npcs.getNpcPosition(id),
      () => {},
      () => {},
      false,
      {
        decisions: this.story.decisions,
        pauseTimer: true,
        hideBeacon: false,
      }
    );
    this.cameraRig.snapBehind(this.player.position, this.player.yaw, false);
    this.postPipeline.invalidateTemporalHistory();
    this.loop.resetOnResume(performance.now());
    this.pauseRenderDirty = true;
    this.audio.playChime('ui');
    this.toast(`Arrived at ${label}`, undefined, 'info');
    this.emitHud();
  }

  // --- Settings, Graphics Presets & ANR 1.0 Adaptive Performance Governor ---
  private getDetailTier(): 'standard' | 'dense' | 'ultra' {
    return this.settings.environmentalDetail ?? 'dense';
  }

  private computeTargetPixelRatio(quality: GraphicsQuality): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    const texCap =
      this.settings.textureQuality === 'ultra' ? 2.5 : this.settings.textureQuality === 'high' ? 2.0 : 1.5;
    const profileCap = this.anr.getConstrainedLimits(quality).maxDpr;
    return Math.max(1.0, Math.min(dpr, texCap, profileCap));
  }

  private syncPostPipeline(): void {
    const profile = ANR_PROFILES[this.effectiveQuality];
    const limits = this.anr.getConstrainedLimits(this.effectiveQuality);
    const effectiveScale = this.anr.computeEffectiveInternalScale(this.settings);
    this.dynamicPrScale = effectiveScale;

    this.postPipeline.configure({
      anrEnabled: this.settings.anrEnabled !== false,
      antialiasing: this.settings.antialiasing,
      postProcessing: this.settings.postProcessing,
      temporalRequested:
        this.allowTemporal &&
        this.settings.anrTemporalEnabled !== false &&
        this.effectiveQuality !== 'low',
      sharpness: this.settings.anrSharpness ?? profile.defaultSharpness,
      desiredMsaa: limits.msaaWhenNoTemporal,
    });

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.postPipeline.updateResolution(w, h, this.renderer.getPixelRatio(), effectiveScale);
  }

  private applyEffectiveQuality(
    quality: GraphicsQuality,
    viewDistScale = 1.0,
    trafficScale = 1.0,
    allowTemporalOverride = true
  ): void {
    this.effectiveQuality = quality;
    this.viewDistanceScale = viewDistScale;
    this.trafficDensityScale = trafficScale;
    this.allowTemporal = allowTemporalOverride && this.settings.anrTemporalEnabled !== false;

    const limits = this.anr.getConstrainedLimits(quality);
    const aniso = !this.settings.anisotropicFiltering
      ? 1
      : quality === 'high' && this.settings.textureQuality === 'ultra' && limits.maxShadowSize > 1024
      ? Math.min(16, this.maxAniso)
      : Math.min(limits.maxAnisotropy, this.maxAniso);
    this.textures.setAnisotropy(aniso);
    this.city.applyQuality(quality, this.getDetailTier());
    setVehicleQuality(quality);
    this.dayNight.applyQuality(quality);
    this.dayNight.setViewDistanceScale(viewDistScale);
    this.dayNight.setShadowQuality(quality === 'low' ? 'off' : this.settings.shadowQuality);
    this.cameraRig.setViewDistanceScale(viewDistScale);
    this.npcs.applyQuality(quality);
    this.traffic.applyQuality(quality, trafficScale);
    this.airport.applyQuality(quality);
    this.railway.applyQuality(quality);
    this.matatuNetwork.applyQuality(quality);
    this.aviation.applyQuality(quality);

    if (!this.isSoftwareGl) {
      const targetPr = this.computeTargetPixelRatio(quality);
      this.renderer.setPixelRatio(targetPr);
      this.renderer.shadowMap.enabled = quality !== 'low' && this.settings.shadowQuality !== 'off';
      this.renderer.shadowMap.type =
        this.settings.shadowQuality === 'high' && limits.maxShadowSize > 1024
          ? THREE.PCFSoftShadowMap
          : THREE.PCFShadowMap;
    }
    this.syncPostPipeline();
    this.pauseRenderDirty = true;
  }

  private updateAdaptiveQuality(rawDt: number): void {
    const stats = this.loop.getMetrics();
    const activeActors =
      this.npcs.crowd.getStats().activeSimulated +
      this.npcs.npcs.length +
      this.vehicleObstacleBuf.length;
    const estGpuMemoryMb =
      Math.round(
        (this.renderer.info.memory.geometries * 0.045 +
          this.renderer.info.memory.textures * 0.42 +
          this.postPipeline.getStatus().estRtMemoryMb +
          (this.isSoftwareGl ? 8 : 24)) *
          10
      ) / 10;

    const decision = this.anr.evaluateAdaptiveBudget(
      this.settings,
      {
        rawDt,
        avgFrameMs: stats.avgFrameMs,
        p95FrameMs: stats.p95FrameMs,
        renderCostMs: stats.renderCostMs,
        drawCalls: this.renderer.info.render.calls,
        triangleCount: this.renderer.info.render.triangles,
        visibleMeshes: this.cachedSceneCounts.visibleMeshes,
        activeActors,
        estGpuMemoryMb,
      },
      this.mode === 'playing'
    );

    this.adaptiveState = decision.adaptiveState;
    this.allowTemporal = decision.allowTemporal;

    if (decision.qualityChanged) {
      this.applyEffectiveQuality(
        decision.effectiveQuality,
        decision.viewDistanceScale,
        decision.trafficDensityScale,
        decision.allowTemporal
      );
    } else if (decision.resolutionChanged) {
      this.syncPostPipeline();
    }
  }

  applySettings(next: GameSettings): void {
    const prevTemporal = this.settings.anrTemporalEnabled;
    const prevAnrEnabled = this.settings.anrEnabled;
    this.settings = { ...next };
    this.dayNight.autoCycle = next.autoTimeCycle;
    this.dayNight.weather = next.weather;
    this.anr.resetForSettings(this.settings);
    this.adaptiveState = this.isSoftwareGl
      ? 'software_gl'
      : next.adaptiveQuality === false
      ? 'locked'
      : 'optimal';
    this.applyEffectiveQuality(
      next.graphics,
      1.0,
      1.0,
      next.anrTemporalEnabled !== false
    );
    if (prevTemporal !== next.anrTemporalEnabled || prevAnrEnabled !== next.anrEnabled) {
      this.postPipeline.invalidateTemporalHistory();
    }
    this.audio.applySettings(next);
    VoiceService.setVolume(next.voiceVolume * next.masterVolume);
    const providerMode =
      next.offlineDialogueOnly
        ? 'local-only'
        : next.afiProviderMode ?? 'local-only';
    AFICore.setConfig({
      enabled: next.afiEnabled !== false,
      providerMode,
      defaultLanguage: next.language,
    });
    AVECore.setEnabled(next.aveEnabled !== false);

    const focus = this.activeInterior
      ? this.activeInterior.exitPos
      : this.vehicles.activeVehicle
      ? this.vehicles.activeVehicle.position
      : this.player.position;
    this.dayNight.update(0, focus.x, focus.z);
    this.renderer.toneMappingExposure = this.dayNight.recommendedExposure;
    this.pauseRenderDirty = true;
    this.emitHud();
  }

  setTimeOfDay(hours: number): void {
    this.dayNight.setTime(hours);
    const focus = this.activeInterior
      ? this.activeInterior.exitPos
      : this.vehicles.activeVehicle
      ? this.vehicles.activeVehicle.position
      : this.player.position;
    this.dayNight.update(0, focus.x, focus.z);
    this.renderer.toneMappingExposure = this.dayNight.recommendedExposure;
    this.pauseRenderDirty = true;
    this.emitHud();
  }

  // --- Save / Load (v2 with backward-compatible v1 migration) ---
  loadSaveData(data: SaveData): void {
    if (this.railway.isPlayerAboard() || this.aviation.isActive() || this.matatuNetwork.isPlayerAboard()) {
      this.exitActiveTransport(true);
    }
    this.ownedNganyaMusicOn = false;
    this.audio.setNganyaMusic(false);
    this.clearTransitionTimer();
    if (this.housingPromptTimerId !== null) {
      window.clearTimeout(this.housingPromptTimerId);
      this.housingPromptTimerId = null;
    }
    this.activeMalikScene = null;
    this.malikCafeApproach = null;
    this.pendingStartMalikInside = false;
    this.malikVoicePlaying = false;
    VoiceService.setOnSpeakingChange(null);
    this.callbacks.onMalikSceneChange?.(null);
    this.callbacks.onInteriorFade?.(false);
    if (this.activeInterior) {
      this.activeInterior = null;
      this.pendingEnterDoorId = null;
      this.player.standUp();
      this.interiors.unload();
      this.audio.setInteriorAmbience(null);
      this.city.expansion.setActiveInterior(null);
      this.setOutdoorVisibility(true);
      this.player.interiorOverride = null;
      this.dayNight.setIndoorMode(false);
    } else {
      this.audio.setInteriorAmbience(null);
    }
    if (this.vehicles.activeVehicle) {
      this.vehicles.exitVehicle(this.collisions);
      this.player.hiddenInCar = false;
      this.player.ridingBike = false;
      this.player.rig.root.rotation.order = 'XYZ';
    }
    this.activeCinematic = null;
    this.pendingEndingId = null;
    this.pendingPostDialogueCutscene = null;
    this.npcs.setFinaleStaging(false);
    this.npcs.setCinematicSpeaker(null);
    this.callbacks.onCinematicChange(null);

    this.playerName = data.playerName || 'Juma';
    this.currency = data.currency ?? 2500;
    this.xp = data.xp ?? 0;
    this.level = data.level ?? 1;
    this.player.health = data.health ?? 100;
    this.player.stamina = data.stamina ?? 100;
    this.equippedOutfitId = data.equippedOutfitId || 'starter_tee';
    this.ownedOutfitIds = data.ownedOutfitIds?.length ? [...data.ownedOutfitIds] : ['starter_tee'];
    this.ownedVehicleIds = data.ownedVehicleIds?.length ? [...data.ownedVehicleIds] : ['sedan'];
    this.story = data.story ? cloneStory(data.story) : createDefaultStoryState();
    this.echoes = data.echoes ? { ...createDefaultEchoesState(), ...data.echoes } : createDefaultEchoesState();
    this.regions.loadRegion(this.echoes.activeRegionId, this.echoes.martialLawActive, this.echoes);
    this.setOutdoorVisibility(!this.activeInterior);
    this.housing = data.housing
      ? {
          rentedHomeId: data.housing.rentedHomeId,
          paidHomeIds: [...data.housing.paidHomeIds],
          inspectedHomeIds: [...data.housing.inspectedHomeIds],
          visitedHomeIds: [...data.housing.visitedHomeIds],
          rentPaidAt: data.housing.rentPaidAt,
        }
      : createDefaultHousingState();
    this.npcMemory = data.npcMemory ? { ...data.npcMemory } : {};
    AFICore.reset(false);
    AFICore.syncFromSaveData({
      afiMemory: data.afiMemory,
      npcMemory: this.npcMemory,
      story: this.story,
      currency: this.currency,
      housing: this.housing,
      activeMissionId: data.activeMissionId,
      completedMissionIds: data.completedMissionIds,
    });
    this.discoveredStreetIds = new Set(data.discoveredStreetIds || []);
    this.transportStats = {
      trainRides: data.transportStats?.trainRides ?? 0,
      flightsCompleted: data.transportStats?.flightsCompleted ?? 0,
      visitedStations: [...(data.transportStats?.visitedStations ?? [])],
      matatuRides: data.transportStats?.matatuRides ?? 0,
      visitedStages: [...(data.transportStats?.visitedStages ?? [])],
    };

    // Ensure every already-completed mission is in rewardedMissionIds (strict duplicate-reward guard)
    for (const cid of data.completedMissionIds || []) {
      if (!this.story.rewardedMissionIds.includes(cid)) {
        this.story.rewardedMissionIds.push(cid);
      }
    }

    this.player.setOutfit(getOutfitById(this.equippedOutfitId));
    const safeSpawn = { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z, hitNormalX: 0, hitNormalZ: 0 };
    this.collisions.resolveCircle(
      data.playerPos?.x ?? PLAYER_SPAWN.x,
      data.playerPos?.z ?? PLAYER_SPAWN.z,
      0.55,
      safeSpawn
    );
    const savedY =
      data.playerPos?.y !== undefined && data.playerPos.y > 0.3 ? data.playerPos.y : undefined;
    this.player.teleport(safeSpawn.x, safeSpawn.z, data.playerPos?.yaw ?? PLAYER_SPAWN.yaw, savedY);
    this.dayNight.syncSkyPosition(safeSpawn.x, safeSpawn.z);
    this.lastDistrictId = getDistrictIdAt(safeSpawn.x, safeSpawn.z);
    if (!this.story.visitedDistrictIds.includes(this.lastDistrictId)) {
      this.story.visitedDistrictIds.push(this.lastDistrictId);
    }

    this.dayNight.setTime(data.timeOfDayHours ?? 9.8);
    this.missions.loadState(
      data.activeMissionId || ACTIVE_ENTRY_MISSION_ID,
      data.completedMissionIds || [],
      data.missionProgress || {},
      this.story.decisions,
      {
        malikCafeSceneCompleted: Boolean(this.story.storyFlags?.malikCafeSceneCompleted),
        rentedHomeId: this.housing.rentedHomeId,
        visitedHomeIds: this.housing.visitedHomeIds,
      }
    );
    this.syncMalikOutdoorGuideState();
    this.applySettings({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
    this.city.expansion.streaming.resetVelocity(safeSpawn.x, safeSpawn.z);
    this.streamedDistricts = [
      ...this.city.expansion.updateStreaming(
        safeSpawn.x,
        safeSpawn.z,
        this.effectiveQuality,
        0,
        this.viewDistanceScale
      ),
    ];
    if (
      data.interiorState &&
      !(data.interiorState.id === 'station_cafe' && this.isChroniclesPreCafeActive())
    ) {
      const door = INTERIOR_DOORS.find((d) => d.id === data.interiorState?.id);
      if (door) {
        this.enterInterior(door.id, true);
        const insidePos = {
          x: data.interiorState.x,
          z: data.interiorState.z,
          hitNormalX: 0,
          hitNormalZ: 0,
        };
        this.interiors.resolveCollision(
          data.interiorState.x,
          data.interiorState.z,
          data.interiorState.y,
          0.45,
          insidePos
        );
        this.player.teleport(insidePos.x, insidePos.z, data.interiorState.yaw, data.interiorState.y);
        this.cameraRig.snapBehind(this.player.position, this.player.yaw, true, door.insideBounds);
      }
    }
    this.loop.resetOnResume(performance.now());
    this.postPipeline.invalidateTemporalHistory();
    this.sampleSceneObjectCounts();
    this.emitHud();
  }

  exportSaveData(): SaveData {
    // Save a safe grounded coordinate inside ±280m when inside an interior, train, aircraft, or extended runway
    let saveX = this.player.position.x;
    let saveY = this.player.position.y;
    let saveZ = this.player.position.z;
    let yaw = this.player.yaw;

    const regSession = this.regionalInteriors.getActiveSession();
    if (this.activeInterior) {
      saveX = this.activeInterior.exitPos.x;
      saveY = 0.14;
      saveZ = this.activeInterior.exitPos.z;
      yaw = this.activeInterior.exitYaw;
    } else if (regSession) {
      saveX = regSession.exitOutdoorPos.x;
      saveY = this.regions.getGroundHeight(regSession.exitOutdoorPos.x, regSession.exitOutdoorPos.z);
      saveZ = regSession.exitOutdoorPos.z;
      yaw = 0;
    } else if (this.railway.isPlayerAboard()) {
      const tr = this.railway.getActiveTrain();
      const stn = tr ? RAIL_STATIONS[tr.currentStationIdx] : RAIL_STATIONS[0];
      saveX = stn.entrancePos.x;
      saveY = 0.14;
      saveZ = stn.entrancePos.z;
      yaw = 0;
    } else if (this.matatuNetwork.isPlayerAboard()) {
      const mat = this.matatuNetwork.getActiveMatatu();
      if (mat) {
        saveX = mat.position.x;
        saveY = 0.14;
        saveZ = mat.position.z;
        yaw = mat.yaw;
      }
    } else if (this.aviation.isActive()) {
      const safeAv = this.aviation.getSafeSavePosition();
      saveX = safeAv.x;
      saveY = 0.14;
      saveZ = safeAv.z;
      yaw = safeAv.yaw;
    } else if (this.vehicles.activeVehicle) {
      saveX = this.vehicles.activeVehicle.position.x;
      saveY = this.vehicles.activeVehicle.position.y;
      saveZ = this.vehicles.activeVehicle.position.z;
      yaw = this.vehicles.activeVehicle.yaw;
    }

    if (Math.abs(saveX) > 488 || Math.abs(saveZ) > 488) {
      const ap = saveX < 0 ? AIRPORTS[0] : AIRPORTS[1];
      saveX = ap.fastTravelPos.x;
      saveZ = ap.fastTravelPos.z;
      saveY = 0.14;
    }

    const mp = this.missions.exportProgress();
    return {
      ...createDefaultSave(),
      version: 2,
      savedAt: Date.now(),
      playerName: this.playerName,
      playerPos: { x: saveX, y: saveY, z: saveZ, yaw },
      currency: this.currency,
      xp: this.xp,
      level: this.level,
      health: Math.round(this.player.health),
      stamina: Math.round(this.player.stamina),
      equippedOutfitId: this.equippedOutfitId,
      ownedOutfitIds: [...this.ownedOutfitIds],
      ownedVehicleIds: [...this.ownedVehicleIds],
      discoveredStreetIds: [...this.discoveredStreetIds],
      activeMissionId: mp.activeMissionId,
      completedMissionIds: mp.completedMissionIds,
      missionProgress: mp.missionProgress,
      timeOfDayHours: this.dayNight.timeHours,
      settings: { ...this.settings },
      story: cloneStory(this.story),
      echoes: { ...this.echoes },
      housing: {
        rentedHomeId: this.housing.rentedHomeId,
        paidHomeIds: [...this.housing.paidHomeIds],
        inspectedHomeIds: [...this.housing.inspectedHomeIds],
        visitedHomeIds: [...this.housing.visitedHomeIds],
        rentPaidAt: this.housing.rentPaidAt,
      },
      npcMemory: AFICore.isEnabled()
        ? AFICore.exportMemoryForSave(this.npcMemory).npcMemory
        : { ...this.npcMemory },
      afiMemory: AFICore.exportMemoryForSave(this.npcMemory).afiMemory,
      transportStats: {
        trainRides: this.transportStats.trainRides,
        flightsCompleted: this.transportStats.flightsCompleted,
        visitedStations: [...this.transportStats.visitedStations],
        matatuRides: this.transportStats.matatuRides,
        visitedStages: [...this.transportStats.visitedStages],
      },
      interiorState:
        this.activeInterior && !this.activeMalikScene
          ? {
              id: this.activeInterior.id,
              x: this.player.position.x,
              y: this.player.position.y,
              z: this.player.position.z,
              yaw: this.player.yaw,
            }
          : null,
    };
  }

  private triggerAutoSave(): void {
    this.callbacks.onAutoSave(this.exportSaveData());
  }

  private handleObjectiveComplete(obj: MissionObjective, deferCutsceneUntilDialogueCloses = false): void {
    this.audio.playChime('objective');
    const next = this.missions.getActiveObjective();
    this.toast(
      'Objective Complete',
      next ? `Next: ${getObjectiveDisplayLabel(next, this.story.decisions)}` : obj.label,
      'gold'
    );
    if (obj.triggerCutsceneId) {
      if (deferCutsceneUntilDialogueCloses && this.mode === 'dialogue') {
        this.pendingPostDialogueCutscene = obj.triggerCutsceneId;
      } else {
        this.startCutscene(obj.triggerCutsceneId);
      }
    }
    this.triggerAutoSave();
    this.emitHud();
  }

  private handleMissionComplete(mission: MissionDef): void {
    const alreadyRewarded = this.story.rewardedMissionIds.includes(mission.id);
    if (!alreadyRewarded) {
      this.story.rewardedMissionIds.push(mission.id);
      this.currency += mission.rewardCash;
      this.xp += mission.rewardXp;
      this.level = 1 + Math.floor(this.xp / 250);
    }

    this.audio.playChime('mission');
    const rewardText = alreadyRewarded
      ? 'Replayed · Already Rewarded'
      : `+KSh ${mission.rewardCash.toLocaleString()} · +${mission.rewardXp} XP`;

    this.callbacks.onTitleCard({
      id: `done_${mission.id}_${Date.now()}`,
      kicker: `${mission.code} COMPLETE`,
      title: mission.title,
      subtitle: mission.chapterTitle,
      tone: 'complete',
      rewardText,
    });
    this.toast(`Mission Complete: ${mission.title}`, rewardText, 'gold');

    const unlockNotes = applyEpisodeUnlocks(this.echoes, mission.id);
    if (unlockNotes.length > 0) {
      for (const note of unlockNotes) {
        this.toast('New Unlock', note, 'info');
      }
      this.regions.setMartialLaw(this.echoes.martialLawActive);
    }

    this.syncChapterProgress();
    if (mission.id === 'ep25_long_way_home') {
      this.triggerSeasonEnding();
    }
    this.triggerAutoSave();
    this.emitHud();
  }

  private toast(title: string, detail: string | undefined, tone: GameToast['tone']): void {
    this.callbacks.onToast({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      detail,
      tone,
    });
  }

  // --- Main Render & Simulation Loop ---
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  get currentFps(): number {
    return this.loop.getMetrics().fps;
  }

  private sampleSceneObjectCounts(): void {
    let total = 0;
    let active = 0;
    let visibleMeshes = 0;
    const visit = (obj: THREE.Object3D, ancestorVisible: boolean): void => {
      total += 1;
      const effVisible = ancestorVisible && obj.visible;
      if (effVisible) {
        active += 1;
        if ((obj as THREE.Mesh).isMesh) {
          visibleMeshes += 1;
        }
      }
      const children = obj.children;
      for (let i = 0; i < children.length; i++) {
        visit(children[i], effVisible);
      }
    };
    visit(this.scene, true);
    this.cachedSceneCounts.totalObjects = total;
    this.cachedSceneCounts.visibleObjects = active;
    this.cachedSceneCounts.visibleMeshes = visibleMeshes;
  }

  private scheduleNext(): void {
    if (this.disposed || this.isHidden) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private readActionInputs(): void {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky -= 1;

    this.inputState.moveX = Math.abs(this.touchMoveX) > 0.04 ? this.touchMoveX : kx;
    this.inputState.moveY = Math.abs(this.touchMoveY) > 0.04 ? this.touchMoveY : ky;
    this.inputState.sprint = this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.inputState.jump = this.touchJump || this.keys.has('Space');
    this.inputState.brake = this.touchBrake || this.keys.has('Space');
    this.inputState.throttle = this.touchThrottle;
    this.inputState.reverse = this.touchReverse;
    this.inputState.steer = this.touchSteer;
    this.inputState.horn = this.touchHorn || this.keys.has('KeyH');
  }

  private tick = (): void => {
    if (this.disposed || this.isHidden) return;

    // Paused idle gating: skip fixed simulation and only re-render when scene/settings changed
    if (this.mode === 'paused') {
      if (!this.lastContextLost && this.pauseRenderDirty) {
        this.pauseRenderDirty = false;
        const tRender = performance.now();
        this.postPipeline.render(this.scene, this.cameraRig.camera, true);
        this.loop.recordRenderCost(performance.now() - tRender);
        this.emitHud();
      }
      if (!this.disposed && !this.isHidden) {
        this.frameId = window.setTimeout(this.tick, 120);
      }
      return;
    }

    const now = performance.now();
    const clampedDt = this.loop.beginFrame(now);
    const rawDt = this.loop.getRawDt();

    if (this.mode === 'playing') {
      this.readActionInputs();
    } else {
      this.inputState.moveX = 0;
      this.inputState.moveY = 0;
      this.inputState.throttle = 0;
      this.inputState.reverse = 0;
      this.inputState.steer = 0;
      this.inputState.jump = false;
      this.inputState.brake = false;
      this.inputState.horn = false;
    }

    if (!this.lastContextLost) {
      const { alpha } = this.loop.stepFixed(
        clampedDt,
        (fixedDt) => this.stepFixedSimulation(fixedDt),
        () => {
          this.player.capturePrevState();
          this.vehicles.capturePrevStates();
        }
      );

      this.player.applyVisualInterpolation(alpha);
      this.vehicles.applyVisualInterpolation(alpha);
      this.updateCameraFrame(clampedDt);

      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
        this.renderer.toneMappingExposure,
        this.dayNight.recommendedExposure,
        1 - Math.exp(-3.5 * clampedDt)
      );

      const tRender = performance.now();
      this.postPipeline.render(this.scene, this.cameraRig.camera);
      this.loop.recordRenderCost(performance.now() - tRender);

      this.updateAdaptiveQuality(rawDt);
      if (clampedDt < 0.035) {
        this.loop.processBackgroundTasks(1.6);
      }
    }

    this.hudEmitAccum += clampedDt;
    const hudInterval = this.effectiveQuality === 'low' ? 0.12 : 0.08;
    if (this.hudEmitAccum >= hudInterval) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNext();
  };

  private stepFixedSimulation(dt: number): void {
    const simDt = dt;
    this.worldElapsedSec += simDt;
    if (this.decisionCooldownSec > 0) this.decisionCooldownSec = Math.max(0, this.decisionCooldownSec - simDt);

    const inTrain = this.railway.isPlayerAboard();
    const inFlight = this.aviation.isActive();
    const inMatatu = this.matatuNetwork.isPlayerAboard();
    const focusPos = this.focusPosBuf;
    if (this.activeInterior) {
      focusPos.set(this.activeInterior.exitPos.x, 0, this.activeInterior.exitPos.z);
    } else if (inTrain) {
      const tr = this.railway.getActiveTrain();
      if (tr) focusPos.copy(tr.leadPos);
      else focusPos.copy(this.player.position);
    } else if (inMatatu) {
      const mat = this.matatuNetwork.getActiveMatatu();
      if (mat) focusPos.copy(mat.position);
      else focusPos.copy(this.player.position);
    } else if (inFlight) {
      this.aviation.getActivePosition(focusPos);
    } else if (this.vehicles.activeVehicle) {
      focusPos.copy(this.vehicles.activeVehicle.position);
    } else {
      focusPos.copy(this.player.position);
    }

    // 0. Distance-based district streaming with look-ahead, altitude boost & hysteresis, ocean waves, and hidden markers
    const streamX =
      this.mode === 'cinematic' && this.cameraRig.camera
        ? this.cameraRig.camera.position.x
        : focusPos.x;
    const streamZ =
      this.mode === 'cinematic' && this.cameraRig.camera
        ? this.cameraRig.camera.position.z
        : focusPos.z;
    const focusY = Math.max(focusPos.y, this.cameraRig.camera?.position.y ?? 0);
    this.streamedDistricts = [
      ...this.city.expansion.updateStreaming(
        streamX,
        streamZ,
        this.effectiveQuality,
        simDt,
        this.viewDistanceScale,
        focusY
      ),
    ];
    this.publicProps.updateDistrictVisibility(this.streamedDistricts);
    if (!this.activeInterior) {
      const windStrength =
        this.effectiveQuality === 'low' ? 0 : this.dayNight.weather === 'rain' ? 1.85 : 1.0;
      this.city.updateEnvironment(this.worldElapsedSec, windStrength, focusPos.x, focusPos.z);
      this.city.entrances.update(
        simDt,
        this.player.position.x,
        this.player.position.z,
        this.pendingEnterDoorId
      );
      this.city.expansion.updateWater(this.worldElapsedSec);
      this.city.expansion.updateSecretMarkers(this.worldElapsedSec, this.story.discoveredSecrets);
    } else {
      const indoorAmp = this.mode === 'dialogue' ? VoiceService.sampleAmplitude(dt) : 0;
      this.interiors.update(simDt, this.player.position, indoorAmp);
    }

    // 1. Update Day/Night, weather & rain wetness (filmic exposure & altitude fog relief update smoothly)
    const prevAuto = this.dayNight.autoCycle;
    if (this.mode === 'cinematic') this.dayNight.autoCycle = false;
    this.dayNight.update(simDt, focusPos.x, focusPos.z, focusY);
    this.dayNight.autoCycle = prevAuto;

    // 2. Update drivable road vehicles + Milestone 10 Airport, Metro-Rail, Kenyan Matatus & Aviation
    const av = this.vehicles.activeVehicle;
    if (simDt > 0) {
      if (!inTrain && !inFlight && !inMatatu) {
        this.vehicles.update(
          simDt,
          this.inputState,
          this.collisions,
          this.dayNight.nightFactor,
          (impact) => {
            this.audio.playBump(impact / 10);
            if (impact > 14) {
              this.player.health = Math.max(15, this.player.health - Math.round((impact - 12) * 0.7));
            }
          },
          this.dayNight.wetness,
          this.effectiveQuality !== 'low',
          !av ? this.player.position : undefined,
          this.viewDistanceScale
        );
      }

      this.airport.update(simDt, this.dayNight.nightFactor, focusPos);
      const doorEvents = this.railway.update(
        simDt,
        this.dayNight.nightFactor,
        focusPos,
        this.viewDistanceScale
      );
      if (doorEvents.length > 0) {
        this.npcs.crowd.syncTrainDoorEvents(doorEvents, this.dayNight.getTimePeriod());
      }
      this.matatuNetwork.update(
        simDt,
        focusPos,
        this.traffic.phase,
        this.dayNight.nightFactor,
        this.dayNight.getTimePeriod(),
        this.collisions,
        this.vehicles.vehicles,
        this.viewDistanceScale
      );

      // Build aviation arcade input without allocating
      const playingFlight = this.mode === 'playing' && inFlight;
      this.aviationInputBuf.steer = playingFlight
        ? Math.abs(this.touchFlightSteer) > 0.04
          ? this.touchFlightSteer
          : this.inputState.moveX
        : 0;
      this.aviationInputBuf.forward = playingFlight
        ? Math.abs(this.touchFlightForward) > 0.04
          ? this.touchFlightForward
          : this.inputState.moveY
        : 0;
      this.aviationInputBuf.climb = playingFlight && (this.touchFlightClimb || this.keys.has('Space'));
      this.aviationInputBuf.descend =
        playingFlight &&
        (this.touchFlightDescend || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
      this.aviationInputBuf.throttleUp =
        playingFlight && (this.touchFlightThrottleUp || this.keys.has('KeyR'));
      this.aviationInputBuf.throttleDown =
        playingFlight && (this.touchFlightThrottleDown || this.keys.has('KeyQ'));
      this.aviationInputBuf.brake = playingFlight && (this.touchFlightBrake || this.keys.has('KeyB'));

      this.aviation.update(
        simDt,
        this.aviationInputBuf,
        this.dayNight.nightFactor,
        focusPos,
        this.collisions,
        (ev) => {
          this.transportStats.flightsCompleted += 1;
          this.audio.playChime('objective');
          const apLabel =
            ev.airportId === 'mkia'
              ? 'MKIA Int’l Airport'
              : ev.airportId === 'pwani_strip'
              ? 'Pwani Airstrip'
              : ev.helipadId
              ? 'Helipad Touchdown'
              : 'Safe Landing';
          this.toast('Touchdown!', `${apLabel} · Flights: ${this.transportStats.flightsCompleted}`, 'green');
          if (ev.airportId) {
            this.missions.notifyTransportAction(
              'land_airport',
              ev.airportId,
              (obj) => this.handleObjectiveComplete(obj),
              (m) => this.handleMissionComplete(m),
              this.story.decisions
            );
          }
          this.triggerAutoSave();
          this.emitHud();
        },
        (msg) => {
          this.toast('Safety Recovery', msg, 'info');
        },
        focusY,
        this.viewDistanceScale
      );
    }

    // 3. Keep player synced if inside vehicle, train, matatu, aircraft, or seated on boda boda
    const activeMat = inMatatu ? this.matatuNetwork.getActiveMatatu() : null;
    if (inTrain) {
      const tr = this.railway.getActiveTrain();
      if (tr) {
        this.player.position.copy(tr.leadPos);
        this.player.yaw = tr.leadYaw;
        focusPos.copy(tr.leadPos);
      }
    } else if (activeMat) {
      this.player.position.copy(activeMat.position);
      this.player.yaw = activeMat.yaw;
      focusPos.copy(activeMat.position);
    } else if (inFlight) {
      this.aviation.getActivePosition(this.player.position);
      this.player.yaw = this.aviation.getActiveYaw();
      focusPos.copy(this.player.position);
    } else if (av) {
      if (av.spec.type === 'motorcycle' && av.mesh.riderSeatOffset) {
        const off = av.mesh.riderSeatOffset;
        const sinY = Math.sin(av.yaw);
        const cosY = Math.cos(av.yaw);
        this.player.position.set(
          av.position.x + sinY * off.z,
          av.position.y + off.y,
          av.position.z + cosY * off.z
        );
        this.player.yaw = av.yaw;
        this.player.rig.root.position.copy(this.player.position);
        this.player.rig.root.rotation.order = 'YXZ';
        this.player.rig.root.rotation.set(av.bodyPitch, av.yaw, av.bodyRoll);
      } else {
        this.player.position.copy(av.position);
        this.player.yaw = av.yaw;
      }
    }

    // 4. Update player controller (skip ground walking when seated inside train/matatu/aircraft or indoor Malik booth scene)
    const activeRegSession = this.regionalInteriors.getActiveSession();
    if (simDt > 0 && this.malikCafeApproach) {
      this.updateMalikCafeApproach(simDt);
    } else if (simDt > 0 && !inTrain && !inFlight && !inMatatu && !this.activeMalikScene) {
      const inOuterRegion = this.echoes.activeRegionId !== 'mji_mkuu' && !activeRegSession;
      const wMod = inOuterRegion ? getWeatherModifiers(this.regions.activeWeather) : { speedMultiplier: 1, hpDrainPerSec: 0, fogMultiplier: 1, label: 'Clear' };
      const scaledInput =
        wMod.speedMultiplier < 1
          ? {
              ...this.inputState,
              moveX: this.inputState.moveX * wMod.speedMultiplier,
              moveY: this.inputState.moveY * wMod.speedMultiplier,
            }
          : this.inputState;

      this.player.update(
        simDt,
        scaledInput,
        this.cameraRig.yaw,
        inOuterRegion ? this.regions.collisions : this.collisions,
        this.mode === 'dialogue' || this.mode === 'cinematic',
        (sprinting) => this.audio.playFootstep(sprinting),
        () => this.audio.playJump(),
        () => this.audio.playBump(0.45)
      );

      if (inOuterRegion) {
        const clamped = this.regions.resolveBounds(this.player.position.x, this.player.position.z);
        const gy = this.regions.getGroundHeight(clamped.x, clamped.z);
        this.player.position.set(clamped.x, gy, clamped.z);
        this.player.rig.root.position.set(clamped.x, gy, clamped.z);
        if (wMod.hpDrainPerSec > 0 && this.mode === 'playing') {
          this.weatherDamageAcc += wMod.hpDrainPerSec * simDt;
          if (this.weatherDamageAcc >= 1) {
            const dmg = Math.floor(this.weatherDamageAcc);
            this.weatherDamageAcc -= dmg;
            this.player.health = Math.max(10, this.player.health - dmg);
          }
        }
      }
    } else if (simDt > 0 && this.activeMalikScene) {
      this.updateMalikSceneSimulation(simDt);
    }

    // Update active RegionManager OR RegionalInteriorManager animations, weather particles & Echo Pulse
    if (simDt > 0 && activeRegSession) {
      this.regionalInteriors.update(simDt, this.worldElapsedSec);
      if (this.echoes.echoEnergy < 100) {
        this.echoes.echoEnergy = Math.min(100, this.echoes.echoEnergy + simDt * 3.5);
      }
      if (this.mode === 'playing') {
        this.regionalInteriorInteractCache = this.regionalInteriors.findNearestInteractable(
          this.player.position
        );
      }
    } else if (simDt > 0 && !this.activeInterior) {
      this.regions.update(simDt, this.player.position, performance.now() * 0.001);
      if (this.echoes.activeRegionId !== 'mji_mkuu' && this.regions.activeWeather !== this.lastRegionWeather) {
        this.lastRegionWeather = this.regions.activeWeather;
        this.audio.setRegionalAmbience(this.echoes.activeRegionId, this.regions.activeWeather);
        const wMod = getWeatherModifiers(this.regions.activeWeather);
        if (this.scene.fog instanceof THREE.Fog) {
          this.scene.fog.far = Math.max(85, this.baseRegionalFogFar * wMod.fogMultiplier);
        } else if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.density = this.baseRegionalFogDensity / Math.max(0.35, wMod.fogMultiplier);
        }
      }
      if (this.echoes.echoEnergy < 100) {
        this.echoes.echoEnergy = Math.min(100, this.echoes.echoEnergy + simDt * 3.5);
      }
      if (this.mode === 'playing') {
        this.regionInteractCache = this.regions.getNearestInteractables(this.player.position, this.echoes);
        if (this.regionInteractCache.discoveredNow.length > 0) {
          const regionDef = getRegionById(this.echoes.activeRegionId);
          for (const lid of this.regionInteractCache.discoveredNow) {
            if (discoverLocation(this.echoes, lid)) {
              const loc = regionDef.locations.find((l) => l.id === lid);
              if (loc) this.toast('Location Discovered', `${loc.name} · ${regionDef.name}`, 'gold');
            }
          }
        }
      }
    }

    // 5. Vehicle, Matatu, Metro-Rail & Aviation audio + district ambient surf
    this.audio.updateEngine(
      this.mode === 'playing' && Boolean(av || activeMat) && !inTrain && !inFlight,
      av ? Math.abs(av.speed) : activeMat ? Math.abs(activeMat.speedMs) : 0,
      av ? av.spec.type : activeMat ? activeMat.vehicleType : null,
      this.mode === 'playing' && Boolean(av) && this.inputState.horn
    );
    const activeTr = inTrain ? this.railway.getActiveTrain() : null;
    this.audio.updateTrainAudio(
      this.mode === 'playing' && Boolean(activeTr),
      activeTr ? activeTr.speedMs : 0
    );
    const avAudio = this.aviation.getAudioState();
    this.audio.updateAviationAudio(
      avAudio.kind,
      this.mode === 'playing' && avAudio.active,
      avAudio.rpm,
      avAudio.throttle,
      avAudio.speedMs
    );
    this.audio.updateWeatherAudio(
      this.dayNight.weather,
      this.dayNight.wetness,
      Boolean(this.activeInterior || activeRegSession),
      this.mode === 'playing' && av && !inTrain && !inFlight ? Math.abs(av.speed) : 0,
      this.mode === 'dialogue' || this.mode === 'cinematic'
    );

    if (
      this.mode === 'playing' &&
      !this.activeInterior &&
      !activeRegSession &&
      this.echoes.activeRegionId === 'mji_mkuu'
    ) {
      const curDistrict = getDistrictIdAt(focusPos.x, focusPos.z);
      if (curDistrict !== this.lastDistrictId) {
        this.lastDistrictId = curDistrict;
        this.audio.setDistrictAmbience(curDistrict);
        if (!this.story.visitedDistrictIds.includes(curDistrict)) {
          this.story.visitedDistrictIds.push(curDistrict);
          const dInfo = DISTRICTS.find((d) => d.id === curDistrict);
          if (dInfo) {
            this.audio.playSting('discovery');
            this.toast(
              `Discovered ${dInfo.name}`,
              `${this.story.visitedDistrictIds.length}/${DISTRICTS.length} districts explored`,
              'green'
            );
            this.triggerAutoSave();
          }
        }
      }

      // Check 6 hidden discovery locations
      for (const sec of HIDDEN_LOCATIONS) {
        if (this.story.discoveredSecrets.includes(sec.id)) continue;
        const dist = Math.hypot(focusPos.x - sec.x, focusPos.z - sec.z);
        if (dist <= sec.radius) {
          this.story.discoveredSecrets.push(sec.id);
          this.currency += sec.rewardCash;
          this.xp += sec.rewardXp;
          this.level = 1 + Math.floor(this.xp / 250);
          this.audio.playSting('discovery');
          this.toast(
            `Hidden Spot: ${sec.name}`,
            `+KSh ${sec.rewardCash.toLocaleString()} · +${sec.rewardXp} XP (${this.story.discoveredSecrets.length}/${HIDDEN_LOCATIONS.length})`,
            'green'
          );
          this.triggerAutoSave();
        }
      }
    }

    // 6. Lip-sync sampling + NPC daily routines + pedestrians
    if (this.mode === 'dialogue') {
      const amp = VoiceService.sampleAmplitude(dt);
      this.npcs.setLipSyncAmplitude(amp);
    } else if (this.mode === 'cinematic' && this.activeCinematic && !this.activeCinematic.awaitingDecision) {
      const amp = VoiceService.isSpeaking()
        ? VoiceService.sampleAmplitude(dt)
        : Math.max(0, Math.sin(this.worldElapsedSec * 14.5) * 0.55 + Math.sin(this.worldElapsedSec * 23.0) * 0.35 + 0.15) *
          (Math.sin(this.worldElapsedSec * 2.1) > -0.65 ? 0.85 : 0.08);
      this.npcs.setLipSyncAmplitude(amp);
    }
    if (simDt > 0) {
      const period = this.dayNight.getTimePeriod();
      // Populate reusable vehicle obstacle buffer (zero per-frame object allocations)
      let vCount = 0;
      const drivables = this.vehicles.vehicles;
      for (let i = 0; i < drivables.length; i++) {
        const dv = drivables[i];
        let slot = this.vehicleObstacleBuf[vCount];
        if (!slot) {
          slot = { x: 0, z: 0, yaw: 0, speed: 0, radius: 2.1 };
          this.vehicleObstacleBuf.push(slot);
        }
        slot.x = dv.position.x;
        slot.z = dv.position.z;
        slot.yaw = dv.yaw;
        slot.speed = dv.speed;
        slot.radius = dv.spec.type === 'motorcycle' ? 1.3 : dv.spec.type === 'minibus' ? 2.6 : 2.1;
        vCount++;
      }
      vCount = this.traffic.fillVehicleObstacles(this.vehicleObstacleBuf, vCount);
      vCount = this.matatuNetwork.fillVehicleObstacles(this.vehicleObstacleBuf, vCount);
      this.vehicleObstacleBuf.length = vCount;

      this.npcs.update(simDt, period, focusPos, this.collisions, {
        streamedDistricts: this.streamedDistricts,
        vehicles: this.vehicleObstacleBuf,
        isPlayerDriving: Boolean(av),
        playerSpeed: av ? Math.abs(av.speed) : 0,
      });
      this.traffic.update(
        simDt,
        focusPos,
        this.vehicles.vehicles,
        this.dayNight.nightFactor,
        this.viewDistanceScale
      );

      // Update location- and time-aware ambient crowd audio at ~4 Hz
      this.crowdAudioTimer -= simDt;
      if (this.crowdAudioTimer <= 0) {
        this.crowdAudioTimer = 0.25;
        const sample = this.npcs.crowd.sampleLocalCrowdAudio(focusPos.x, focusPos.z, period);
        this.audio.updateCrowdAmbience(
          sample.soundProfile,
          sample.crowdIntensity,
          period,
          Boolean(this.activeInterior),
          this.mode === 'dialogue' || this.mode === 'cinematic'
        );
      }
    }

    // 7. Mission beacon, timers, and objectives
    if (this.mode === 'playing' || this.mode === 'dialogue') {
      this.lastObjectiveDist = this.missions.update(
        simDt,
        focusPos,
        (id) => this.npcs.getNpcPosition(id),
        (obj) => this.handleObjectiveComplete(obj),
        (m) => this.handleMissionComplete(m),
        Boolean(av),
        {
          decisions: this.story.decisions,
          pauseTimer: this.mode !== 'playing',
          hideBeacon: Boolean(this.activeInterior),
          onDecisionTrigger: (obj) => {
            if (this.decisionCooldownSec > 0 || this.mode !== 'playing') return;
            if (obj.triggerCutsceneId) {
              this.startCutscene(obj.triggerCutsceneId);
            }
          },
          onTimerExpired: (mission) => {
            this.audio.playBump(1.2);
            this.toast(
              `Time Expired: ${mission.title}`,
              'Timer reset — try a faster route or grab a Boda Boda!',
              'warn'
            );
          },
        }
      );
    } else {
      this.missions.beaconGroup.visible = false;
    }

    if (simDt > 0) {
      this.syncMalikOutdoorGuideState();
    }

    // 8. Proximity interaction checks (NPCs, vehicles, enterable interiors, shops, auto garage)
    if (this.mode === 'playing' && this.activeInterior) {
      this.nearestNpcCache = this.player.seatedPose
        ? null
        : this.interiors.findNearestNpc(this.player.position);
      this.nearestVehicleCache = null;
      if (this.player.seatedPose) {
        this.nearestServiceCache = {
          kind: 'interior_prop',
          id: 'stand_up',
          label: `Stand Up`,
          sublabel: this.player.seatedPose.label,
          distance: 0,
        };
      } else {
        const nearestProp = this.interiors.findNearestInteraction(this.player.position);
        if (nearestProp) {
          this.nearestServiceCache = nearestProp;
        } else {
          const b = this.activeInterior.insideBounds;
          const exitDist = Math.hypot(
            this.player.position.x - (b.minX + b.maxX) * 0.5,
            this.player.position.z - (b.maxZ - 0.5)
          );
          this.nearestServiceCache =
            exitDist < 2.4
              ? {
                  kind: 'exit_interior',
                  id: this.activeInterior.id,
                  label: 'Exit to Street',
                  sublabel: this.activeInterior.name,
                  distance: exitDist,
                }
              : null;
        }
      }
    } else if (this.mode === 'playing' && !av && !inTrain && !inFlight && !inMatatu) {
      this.nearestNpcCache = this.npcs.findNearestNpc(this.player.position, 4.8);
      this.nearestVehicleCache = this.vehicles.findNearestVehicle(this.player.position, 4.9);

      // Priority: Enterable building doorway -> Aircraft / Helipad -> Metro-Rail Station -> Matatu Stage -> Garage -> Shop
      let bestService: NearbyInteraction | null = null;
      for (const door of INTERIOR_DOORS) {
        const dd = Math.hypot(
          this.player.position.x - door.entryPos.x,
          this.player.position.z - door.entryPos.z
        );
        if (dd < 3.4 && (!bestService || dd < bestService.distance)) {
          const homeProp = getHousingByInteriorId(door.id);
          const isLockedStarterHome =
            homeProp &&
            homeProp.id !== 'home_kilimani_terrace' &&
            !this.housing.paidHomeIds.includes(homeProp.id);
          if (isLockedStarterHome) {
            bestService = {
              kind: 'housing',
              id: homeProp.id,
              label: `Inspect / Rent ${homeProp.name}`,
              sublabel: `KSh ${homeProp.monthlyRentKsh.toLocaleString()}`,
              distance: dd,
            };
          } else {
            bestService = {
              kind: 'interior',
              id: door.id,
              label: `Enter ${door.name}`,
              sublabel: '3D Interior',
              distance: dd,
            };
          }
        }
      }

      if (!bestService) {
        const air = this.aviation.findNearestAircraftPrompt(this.player.position.x, this.player.position.z);
        const rail = this.railway.findNearestStationPrompt(this.player.position, 11.5);
        const mat = this.matatuNetwork.findNearestBoardablePrompt(this.player.position, 10.5);
        for (const cand of [air, rail, mat]) {
          if (cand && (!bestService || cand.distance < bestService.distance)) {
            bestService = cand;
          }
        }
      }

      if (!bestService) {
        const dGarage = Math.hypot(
          this.player.position.x - GARAGE_REPAIR_POS.x,
          this.player.position.z - GARAGE_REPAIR_POS.z
        );
        if (dGarage < GARAGE_REPAIR_POS.radius) {
          bestService = {
            kind: 'garage',
            id: 'enterprise_garage',
            label: 'Free Tune-Up & First Aid',
            sublabel: 'Enterprise Garage',
            distance: dGarage,
          };
        }
      }

      if (!bestService) {
        const dDuka = Math.hypot(this.player.position.x - -19, this.player.position.z - 18);
        const dRest = Math.hypot(this.player.position.x - 16, this.player.position.z - 20);
        if (dDuka < 5.5) {
          bestService = {
            kind: 'shop',
            id: 'brians_duka',
            label: "Brian's Duka",
            sublabel: 'Clothing Shop',
            distance: dDuka,
          };
        } else if (dRest < 6.0) {
          bestService = {
            kind: 'restaurant',
            id: 'aminas_kitchen',
            label: "Amina's Kitchen",
            sublabel: 'Food & Chai',
            distance: dRest,
          };
        }
      }
      if (
        bestService?.kind === 'interior' &&
        bestService.id === 'station_cafe' &&
        !this.story.storyFlags?.malikCafeSceneCompleted &&
        this.nearestNpcCache?.id === 'malik'
      ) {
        this.nearestNpcCache = null;
      }
      this.nearestServiceCache = bestService;
    } else {
      this.nearestNpcCache = null;
      this.nearestVehicleCache = null;
      this.nearestServiceCache = null;
    }
  }

  private updateCameraFrame(dt: number): void {
    if (this.mode === 'playing' && !this.aviation.isActive()) {
      if (this.keys.has('KeyQ')) this.cameraRig.rotate(-240 * dt, 0, this.settings.cameraSensitivity, false);
      if (this.keys.has('KeyR')) this.cameraRig.rotate(240 * dt, 0, this.settings.cameraSensitivity, false);
    }

    if (this.mode === 'menu' || this.mode === 'credits') {
      this.cameraRig.setFreeCinematic(false);
      this.cameraRig.updateMenuOrbit(dt);
    } else if (this.malikCafeApproach) {
      const seats = this.interiors.getStationCafeSeats();
      if (seats) {
        this.cameraRig.updateIndoorDialogueShot(
          dt,
          'cafe_wide',
          'malik_approach',
          seats.jumaPos,
          seats.malikPos,
          seats.tablePos,
          this.activeInterior?.insideBounds ?? null
        );
      }
    } else if (this.activeMalikScene) {
      const s = this.activeMalikScene;
      const beat = s.beats[s.beatIndex];
      const seats = this.interiors.getStationCafeSeats();
      if (beat && seats) {
        const angle = s.awaitingChoice ? 'over_shoulder_malik' : beat.cameraAngle;
        const shotKey = s.awaitingChoice ? 'malik_stage_c_choice' : `malik_${beat.id}`;
        this.cameraRig.updateIndoorDialogueShot(
          dt,
          angle,
          shotKey,
          seats.jumaPos,
          seats.malikPos,
          seats.tablePos,
          this.activeInterior?.insideBounds ?? null
        );
      }
    } else if (this.mode === 'cinematic' && this.activeCinematic) {
      this.cameraRig.setFreeCinematic(false);
      const ac = this.activeCinematic;
      const shot = ac.shots[ac.shotIndex];
      if (shot) {
        let npcPos: THREE.Vector3 | null = null;
        let npcYaw = 0;
        if (shot.focusNpcId) {
          const found = this.npcs.npcs.find((n) => n.profile.id === shot.focusNpcId);
          if (found) {
            npcPos = found.position;
            npcYaw = found.yaw;
          }
        }
        this.cameraRig.updateCinematic(dt, shot, ac.elapsedInShot, npcPos, npcYaw, this.player.position);
        if (!ac.awaitingDecision && !ac.followupLine) {
          ac.elapsedInShot += dt;
          const voiceStillActive = VoiceService.isSpeaking();
          const readyToAdvance =
            (ac.elapsedInShot >= shot.durationSec && !voiceStillActive) ||
            ac.elapsedInShot >= shot.durationSec + 6.5;
          if (readyToAdvance) {
            this.advanceCutscene();
          }
        }
      }
    } else if (this.mode === 'dialogue' && this.dialogueNpcId) {
      const np = this.npcs.getNpcPosition(this.dialogueNpcId);
      if (np) {
        this.cameraRig.updateDialogue(dt, this.player.position, np);
      }
    } else if (this.mode === 'playing') {
      if (this.railway.isPlayerAboard()) {
        this.railway.applyRideCamera(this.cameraRig.camera, dt);
      } else if (this.matatuNetwork.isPlayerAboard()) {
        this.matatuNetwork.applyRideCamera(this.cameraRig.camera, dt);
      } else if (this.aviation.isActive()) {
        this.aviation.applyFlightCamera(this.cameraRig.camera, dt);
      } else {
        const av = this.vehicles.activeVehicle;
        const camPos = av ? av.mesh.root.position : this.player.rig.root.position;
        const camYaw = av ? av.mesh.root.rotation.y : this.player.rig.root.rotation.y;
        const regCamSession = this.regionalInteriors.getActiveSession();
        this.cameraRig.updateFollow(
          dt,
          camPos,
          camYaw,
          av ? av.speed : this.player.speed,
          Boolean(av),
          this.player.isSprinting,
          Boolean(this.activeInterior || regCamSession),
          this.activeInterior?.insideBounds ?? regCamSession?.bounds ?? null
        );
      }
    }
  }

  private emitHud(): void {
    const av = this.vehicles.activeVehicle;
    const regSession = this.regionalInteriors.getActiveSession();
    const outdoorX = this.activeInterior
      ? this.activeInterior.exitPos.x
      : regSession
      ? regSession.exitOutdoorPos.x
      : av
      ? av.position.x
      : this.player.position.x;
    const outdoorZ = this.activeInterior
      ? this.activeInterior.exitPos.z
      : regSession
      ? regSession.exitOutdoorPos.z
      : av
      ? av.position.z
      : this.player.position.z;
    const speedMs = av ? Math.abs(av.speed) : this.player.speed;

    this.minimapBuf.length = 0;
    if (this.echoes.activeRegionId === 'mji_mkuu') {
      for (const lm of LANDMARKS) {
        if (lm.id === 'meeting_point') continue;
        this.minimapBuf.push({
          id: lm.id,
          x: lm.x,
          z: lm.z,
          kind: 'landmark',
          color: lm.color,
          label: lm.name,
        });
      }
      for (const door of INTERIOR_DOORS) {
        this.minimapBuf.push({
          id: `door_${door.id}`,
          x: door.entryPos.x,
          z: door.entryPos.z,
          kind: 'interior',
          color: door.accentColor,
          label: door.name,
        });
      }
      for (const sec of HIDDEN_LOCATIONS) {
        if (this.story.discoveredSecrets.includes(sec.id)) continue;
        this.minimapBuf.push({
          id: sec.id,
          x: sec.x,
          z: sec.z,
          kind: 'secret',
          color: '#2dd4bf',
          label: sec.name,
        });
      }

      this.traffic.appendMiniMapEntities(this.minimapBuf);
      this.vehicles.appendMiniMapEntities(this.minimapBuf);
      this.railway.appendMiniMapEntities(this.minimapBuf);
      this.matatuNetwork.appendMiniMapEntities(this.minimapBuf);
      this.aviation.appendMiniMapEntities(this.minimapBuf);
      this.npcs.appendMiniMapEntities(this.minimapBuf);
    } else {
      this.regions.appendMiniMapEntities(this.minimapBuf, this.echoes);
    }

    const activeObj = this.missions.getActiveObjective();
    if (activeObj && this.echoes.activeRegionId === 'mji_mkuu') {
      this.minimapBuf.push({
        id: 'active_waypoint',
        x: activeObj.targetPos.x,
        z: activeObj.targetPos.z,
        kind: 'waypoint',
        color: '#f3b444',
        label: getObjectiveDisplayLabel(activeObj, this.story.decisions),
      });
    }

    const districtId = getDistrictIdAt(outdoorX, outdoorZ);
    const currentStreet = getStreetAt(outdoorX, outdoorZ);
    if (currentStreet) {
      this.discoveredStreetIds.add(currentStreet.id);
    }

    this.hudEmitCount += 1;
    if (this.settings.showDiagnosticsPanel || this.hudEmitCount % 8 === 1) {
      this.sampleSceneObjectCounts();
    }

    const loopStats = this.loop.getMetrics();
    const sectorSum = this.city.expansion.getSectorSummary();
    const crowdStats = this.npcs.crowd.getStats();
    const collisionStats = this.collisions.getStats();
    const geoCount = this.renderer.info.memory.geometries;
    const texCount = this.renderer.info.memory.textures;
    const cssWidth = Math.max(1, this.container.clientWidth);
    const cssHeight = Math.max(1, this.container.clientHeight);
    const anrStatus = this.postPipeline.getStatus();
    const activeActors =
      crowdStats.activeSimulated + this.npcs.npcs.length + this.vehicleObstacleBuf.length;
    const estGpuMemoryMb =
      Math.round(
        (geoCount * 0.045 +
          texCount * 0.42 +
          anrStatus.estRtMemoryMb +
          (this.isSoftwareGl ? 8 : 24)) *
          10
      ) / 10;

    this.callbacks.onHudUpdate({
      mode: this.mode,
      playerX: outdoorX,
      playerZ: outdoorZ,
      playerYaw: av ? av.yaw : this.player.yaw,
      cameraYaw: this.cameraRig.yaw,
      speedKmh: Math.round(speedMs * 3.6),
      inVehicle: Boolean(av),
      vehicleName: av ? av.spec.displayName : null,
      vehicleType: av ? av.spec.type : null,
      health: Math.round(this.player.health),
      stamina: Math.round(this.player.stamina),
      currency: this.currency,
      xp: this.xp,
      level: this.level,
      districtId,
      districtName: this.activeInterior
        ? `${this.activeInterior.name} · Inside`
        : regSession
        ? `${regSession.location.name} · Inside`
        : this.echoes.activeRegionId === 'mji_mkuu'
        ? getDistrictNameAt(outdoorX, outdoorZ)
        : getRegionById(this.echoes.activeRegionId).name,
      currentStreetId: currentStreet ? currentStreet.id : null,
      currentStreetName: currentStreet ? currentStreet.name : null,
      currentStreetHierarchy: currentStreet ? currentStreet.hierarchy : null,
      discoveredStreetIds: [...this.discoveredStreetIds],
      activeInteriorId: this.activeInterior?.id ?? regSession?.location.id ?? null,
      activeInteriorName: this.activeInterior?.name ?? regSession?.location.name ?? null,
      timeHours: this.dayNight.timeHours,
      timeFormatted: this.dayNight.getFormattedTime(),
      timePeriod: this.dayNight.getTimePeriod(),
      weather: this.dayNight.weather,
      isSprinting: this.player.isSprinting,
      nearbyNpc: this.nearestNpcCache,
      nearbyVehicle: this.nearestVehicleCache,
      nearbyService: this.nearestServiceCache,
      activeMission: this.missions.getActiveMission(),
      activeObjective: activeObj
        ? { ...activeObj, label: getObjectiveDisplayLabel(activeObj, this.story.decisions) }
        : null,
      objectiveDistance: this.lastObjectiveDist !== null ? Math.round(this.lastObjectiveDist) : null,
      missionTimerSec: this.missions.missionTimerSec !== null ? Math.ceil(this.missions.missionTimerSec) : null,
      completedMissionIds: [...this.missions.completedMissionIds],
      minimapEntities: [...this.minimapBuf],
      equippedOutfitId: this.equippedOutfitId,
      ownedOutfitIds: [...this.ownedOutfitIds],
      ownedVehicleIds: [...this.ownedVehicleIds],
      story: cloneStory(this.story),
      housing: {
        rentedHomeId: this.housing.rentedHomeId,
        paidHomeIds: [...this.housing.paidHomeIds],
        inspectedHomeIds: [...this.housing.inspectedHomeIds],
        visitedHomeIds: [...this.housing.visitedHomeIds],
        rentPaidAt: this.housing.rentPaidAt,
      },
      npcMemoryCount: Object.keys(this.npcMemory).length,
      streamedDistricts: [...this.streamedDistricts],
      fps: loopStats.fps,
      frameTimeMs: loopStats.avgFrameMs,
      drawCalls: this.renderer.info.render.calls,
      triangleCount: this.renderer.info.render.triangles,
      geometryCount: geoCount,
      textureCount: texCount,
      loadedSectorsCount: sectorSum.loadedSectorsCount,
      jsHeapMb: (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize
        ? Math.round(
            (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize /
              1048576
          )
        : null,
      effectivePreset: this.effectiveQuality,
      resolutionScale: this.dynamicPrScale,
      isSoftwareGl: this.isSoftwareGl,
      diagnostics: {
        onePercentLowFps: loopStats.onePercentLowFps,
        avgFrameMs: loopStats.avgFrameMs,
        p95FrameMs: loopStats.p95FrameMs,
        minFrameMs: loopStats.minFrameMs,
        maxFrameMs: loopStats.maxFrameMs,
        simCostMs: loopStats.simCostMs,
        renderCostMs: loopStats.renderCostMs,
        simStepsPerFrame: loopStats.simStepsLastFrame,
        activeObjectCount: this.cachedSceneCounts.visibleObjects,
        visibleMeshCount: this.cachedSceneCounts.visibleMeshes,
        totalSceneObjects: this.cachedSceneCounts.totalObjects,
        detailSectorsCount: sectorSum.detailSectorsCount,
        dormantSectorsCount: sectorSum.dormantSectorsCount,
        backgroundQueueLen: loopStats.backgroundQueueLen,
        canvasWidth: this.renderer.domElement.width,
        canvasHeight: this.renderer.domElement.height,
        cssWidth,
        cssHeight,
        pixelRatio: Math.round(this.renderer.getPixelRatio() * 100) / 100,
        viewDistanceScale: Math.round(this.viewDistanceScale * 100) / 100,
        trafficDensityScale: Math.round(this.trafficDensityScale * 100) / 100,
        crowdSimulated: crowdStats.activeSimulated,
        crowdPooledRigs: crowdStats.pooledRigsActive,
        colliderCount: collisionStats.colliderCount,
        spatialCells: collisionStats.spatialCells,
        estGpuMemoryMb,
        adaptiveState: this.adaptiveState,
        anr: this.anr.buildTelemetry(this.settings, anrStatus, activeActors),
      },
      transport:
        this.railway.getHudState() ??
        this.matatuNetwork.getHudState() ??
        this.aviation.getHudState(),
      activeRegionId: this.echoes.activeRegionId,
      activeRegionName: getRegionById(this.echoes.activeRegionId).name,
      activeRegionWeather: this.regions.activeWeather,
      echoes: { ...this.echoes },
      echoPulseActive: this.regions.isEchoPulseActive(),
      nearbyCollectible: this.regionInteractCache.collectible
        ? {
            id: this.regionInteractCache.collectible.item.id,
            label: this.regionInteractCache.collectible.item.title,
            kind: this.regionInteractCache.collectible.item.kind,
            distance: Math.round(this.regionInteractCache.collectible.distance * 10) / 10,
          }
        : null,
      nearbyRegionNpc: this.regionInteractCache.npc
        ? {
            id: this.regionInteractCache.npc.npc.id,
            name: this.regionInteractCache.npc.npc.name,
            role: this.regionInteractCache.npc.npc.role,
            dialogue: this.regionInteractCache.npc.npc.dialogue,
            regionId: this.echoes.activeRegionId,
            distance: Math.round(this.regionInteractCache.npc.distance * 10) / 10,
          }
        : null,
      nearbyCamp: this.regionInteractCache.camp,
      nearbyBoss: this.regionInteractCache.boss
        ? {
            id: this.regionInteractCache.boss.id,
            name: this.regionInteractCache.boss.name,
            hp: this.regionInteractCache.boss.hp,
            maxHp: this.regionInteractCache.boss.maxHp,
            distance: Math.round(this.regionInteractCache.boss.distance * 10) / 10,
          }
        : null,
      nearbyWildlife: this.regionInteractCache.wildlife
        ? {
            key: this.regionInteractCache.wildlife.key,
            species: this.regionInteractCache.wildlife.species,
            label: this.regionInteractCache.wildlife.label,
            distance: Math.round(this.regionInteractCache.wildlife.distance * 10) / 10,
          }
        : null,
      nearbyListenObject: this.regionInteractCache.listenObject
        ? {
            id: this.regionInteractCache.listenObject.def.id,
            label: this.regionInteractCache.listenObject.def.label,
            regionId: this.regionInteractCache.listenObject.def.regionId,
            memoryText: this.regionInteractCache.listenObject.def.memoryText,
            energyCost: this.regionInteractCache.listenObject.def.energyCost,
            distance: Math.round(this.regionInteractCache.listenObject.distance * 10) / 10,
          }
        : null,
      nearbyTravelGate: this.regionInteractCache.travelGate
        ? {
            targetRegionId: this.regionInteractCache.travelGate.gate.targetRegionId,
            targetName: this.regionInteractCache.travelGate.targetName,
            mode: this.regionInteractCache.travelGate.gate.mode,
            label: this.regionInteractCache.travelGate.gate.label,
            distance: Math.round(this.regionInteractCache.travelGate.distance * 10) / 10,
          }
        : null,
      nearbyRegionInterior: !regSession && this.regionInteractCache.interior
        ? {
            id: this.regionInteractCache.interior.location.id,
            name: this.regionInteractCache.interior.location.name,
            summary:
              this.regionInteractCache.interior.location.interiorSummary ??
              this.regionInteractCache.interior.location.description,
            distance: Math.round(this.regionInteractCache.interior.distance * 10) / 10,
          }
        : null,
      activeRegionalInteriorId: regSession?.location.id ?? null,
      activeRegionalInteriorName: regSession?.location.name ?? null,
      nearbyRegionalInteriorProp: regSession && this.regionalInteriorInteractCache
        ? {
            kind: this.regionalInteriorInteractCache.kind,
            id: this.regionalInteriorInteractCache.id,
            label: this.regionalInteriorInteractCache.label,
            sublabel: this.regionalInteriorInteractCache.sublabel,
            distance: Math.round(this.regionalInteriorInteractCache.distance * 10) / 10,
          }
        : null,
    });
  }

  dispose(): void {
    this.disposed = true;
    this.loop.clearBackgroundTasks();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearTransitionTimer();
    if (this.housingPromptTimerId !== null) {
      window.clearTimeout(this.housingPromptTimerId);
      this.housingPromptTimerId = null;
    }
    if (import.meta.env.DEV) {
      const w = window as unknown as Record<string, unknown>;
      if (w.__africaCityEngine === this) delete w.__africaCityEngine;
    }

    this.unsubVoiceDucking?.();
    this.unsubVoiceDucking = null;
    VoiceService.stop();
    this.audio.dispose();
    this.interiors.dispose();
    this.regionalInteriors.dispose();
    this.regions.dispose();
    this.player.dispose();
    this.vehicles.dispose();
    this.npcs.dispose();
    this.traffic.dispose();
    this.railway.dispose();
    this.matatuNetwork.dispose();
    this.aviation.dispose();
    this.airport.dispose();
    this.missions.dispose();
    this.dayNight.dispose();
    this.publicProps.dispose();
    this.city.disposables.forEach((d) => d.dispose());
    this.textures.dispose();
    clearAnisoRegistry();
    this.postPipeline.dispose();
    this.anr.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

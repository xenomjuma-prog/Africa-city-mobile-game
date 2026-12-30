import type { AFIMemoryStoreData, AFIProviderMode } from '../afi/types/AFITypes';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type WeatherMode = 'clear' | 'rain';
export type TimePeriod = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type LanguagePreference = 'auto' | 'en' | 'sw' | 'sheng';
export type VehicleType = 'sedan' | 'suv' | 'motorcycle' | 'minibus' | 'taxi' | 'matatu' | 'nganya' | 'long_distance_matatu';
export type TransportMode = 'none' | 'train' | 'helicopter' | 'aeroplane' | 'matatu';
export type TransportCameraMode = 'external' | 'cockpit' | 'cabin_left' | 'cabin_right' | 'orbit';
export type GameMode = 'menu' | 'playing' | 'paused' | 'dialogue' | 'cinematic' | 'credits';

export type DistrictId =
  | 'cbd'
  | 'residential'
  | 'commercial'
  | 'industrial'
  | 'suburban'
  | 'coastal'
  | 'westlands'
  | 'upper_hill'
  | 'eastlands'
  | 'university_north';

export type NpcId =
  | 'brian'
  | 'amina'
  | 'kevin'
  | 'wanjiku'
  | 'david'
  | 'neema'
  | 'hassan'
  | 'zuri'
  | 'baraka'
  | 'grace'
  | 'omar'
  | 'malik'
  | 'nadia'
  | 'victor'
  | 'kito'
  | 'mama_zawadi'
  | 'juma';

export type DecisionId =
  | 'dec_loyalty'
  | 'dec_business'
  | 'dec_trust'
  | 'dec_david'
  | 'dec_final'
  | 'dec_saga_s1'
  | 'dec_chron_s1';

export type EchoesEndingId =
  | 'ending_keepers_sacrifice'
  | 'ending_survivor'
  | 'ending_revolution'
  | 'ending_reconciliation'
  | 'ending_architects_gambit'
  | 'ending_long_way_home';

export type EndingId =
  | EchoesEndingId
  | 'ending_people'
  | 'ending_empire'
  | 'ending_shadow';

export type RegionId =
  | 'mji_mkuu'
  | 'nakuru'
  | 'great_rift'
  | 'mount_nyota'
  | 'nyika'
  | 'ziwa_kubwa'
  | 'bandari'
  | 'northern_frontier';

export type FactionId =
  | 'mbele_family'
  | 'omondi_family'
  | 'third_family_descendants'
  | 'nyota_corp'
  | 'liberation_front'
  | 'ilmuran_people'
  | 'maasai'
  | 'bandari_community';

export type EchoAbilityId =
  | 'echo_vision'
  | 'echo_pulse'
  | 'echo_listening'
  | 'echo_weaving';

export type RegionalWeatherId =
  | 'clear'
  | 'rain'
  | 'fog'
  | 'sandstorm'
  | 'blizzard'
  | 'thunderstorm'
  | 'monsoon'
  | 'ash';

export interface EchoesState {
  activeRegionId: RegionId;
  unlockedRegionIds: RegionId[];
  discoveredLocations: string[];
  collectedEchoStones: string[];
  collectedGlyphs: string[];
  collectedPhotos: string[];
  collectedCityLore: string[];
  collectedRegionalLore: string[];
  wovenMemories: string[];
  regionReputation: Record<RegionId, number>;
  factionReputation: Record<FactionId, number>;
  episodeChoices: Record<string, string>;
  unlockedEchoAbilities: EchoAbilityId[];
  echoEnergy: number;
  defeatedBosses: string[];
  unlockedEchoVehicles: string[];
  campPos: { regionId: RegionId; x: number; z: number } | null;
  completedSideQuests: string[];
  martialLawActive: boolean;
  wildlifePhotographed: string[];
  /** Non-playable flag noting player completed Season 1 & saw Season 2 teaser epilogue */
  sawSeason2Teaser?: boolean;
}

export type MissionCategory = 'story' | 'side';
export type MissionStyle =
  | 'cinematic'
  | 'investigation'
  | 'driving'
  | 'encounter'
  | 'business'
  | 'exploration'
  | 'decision'
  | 'timed';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind: 'building' | 'prop' | 'boundary';
}

export interface LandmarkInfo {
  id: string;
  name: string;
  districtId: DistrictId;
  category:
    | 'plaza'
    | 'shop'
    | 'restaurant'
    | 'fuel'
    | 'market'
    | 'bus_stop'
    | 'apartment'
    | 'commercial'
    | 'parking'
    | 'hotel'
    | 'industrial'
    | 'park'
    | 'harbor'
    | 'entertainment'
    | 'civic'
    | 'campus'
    | 'museum'
    | 'hospital'
    | 'bridge';
  x: number;
  z: number;
  radius: number;
  color: string;
}

export interface HiddenLocationInfo {
  id: string;
  name: string;
  districtId: DistrictId;
  hint: string;
  description: string;
  x: number;
  z: number;
  radius: number;
  rewardCash: number;
  rewardXp: number;
}

export type InteriorCategory =
  | 'house'
  | 'apartment'
  | 'hotel'
  | 'cafe'
  | 'restaurant'
  | 'mall'
  | 'shop'
  | 'office'
  | 'bank'
  | 'police'
  | 'hospital'
  | 'government'
  | 'transit'
  | 'education'
  | 'entertainment'
  | 'museum';

export type InteriorId =
  | 'duka_interior'
  | 'kitchen_interior'
  | 'kibo_lobby'
  | 'pwani_cafe'
  | 'fortis_office'
  | 'kilimani_apartment'
  | 'westgate_mall'
  | 'pwani_hotel'
  | 'station_cafe'
  | 'juma_bedsitter'
  | 'juma_studio'
  | 'juma_executive_loft'
  | 'mji_central_bank'
  | 'civic_police_annex'
  | 'upper_hill_hospital'
  | 'parliament_hall'
  | 'university_hall'
  | 'benga_terrace'
  | 'central_station_concourse'
  | 'mkia_terminal'
  | 'savanna_hotel'
  | 'prism_mbele_office'
  | 'national_museum';

export interface InteriorDoorInfo {
  id: InteriorId;
  name: string;
  subtitle: string;
  districtId: DistrictId;
  category?: InteriorCategory;
  doorStyle?: 'sliding_glass' | 'double_swing';
  doorYaw?: number;
  entryPos: Vec2;
  exitPos: Vec2;
  exitYaw: number;
  insideSpawn: Vec2;
  insideBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  floorY: number;
  accentColor: string;
  serviceTab?: 'wardrobe' | 'restaurant' | 'vehicles';
}

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  status: 'playable' | 'expansion';
  description: string;
  direction: string;
  center: Vec2;
  accentColor: string;
}

export interface OutfitConfig {
  id: string;
  name: string;
  description: string;
  price: number;
  topColor: string;
  topPattern: 'solid' | 'kitenge' | 'stripe' | 'hoodie' | 'blazer' | 'buttondown';
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  hatColor?: string;
  shoeStyle?: 'solid' | 'panda';
  hasWatch?: boolean;
}

export interface VehicleShopItem {
  id: VehicleType;
  name: string;
  localName: string;
  description: string;
  price: number;
  topSpeedKmh: number;
  color: string;
}

export interface FoodItem {
  id: string;
  name: string;
  price: number;
  healthRestore: number;
  staminaRestore: number;
  description: string;
}

export interface DialogueMessage {
  id: string;
  role: 'player' | 'npc';
  text: string;
  timestamp: number;
  source?: 'gemini' | 'offline';
}

export interface MissionObjective {
  id: string;
  label: string;
  description: string;
  type: 'explore' | 'talk' | 'reach' | 'drive' | 'inspect' | 'decision';
  targetNpcId?: NpcId;
  targetVehicleType?: VehicleType;
  targetPos: Vec2;
  radius: number;
  completed: boolean;
  /** Optional cinematic cutscene ID triggered automatically when this objective completes */
  triggerCutsceneId?: string;
  /** Optional decision ID triggered immediately when reaching/activating this objective */
  decisionId?: DecisionId;
  /** Optional branch-specific text overrides evaluated against saved decisions */
  branchLabel?: Partial<Record<string, string>>;
}

export interface MissionDef {
  id: string;
  code: string;
  chapter: number;
  chapterTitle: string;
  category: MissionCategory;
  style: MissionStyle;
  title: string;
  giver: string;
  districtId: DistrictId;
  summary: string;
  rewardCash: number;
  rewardXp: number;
  /** Optional prerequisite mission IDs (for clean chapter pacing; side stories & intro are always open) */
  requires?: string[];
  /** Optional time limit in seconds (can adjust dynamically via branch decision) */
  timeLimitSec?: number;
  introCutsceneId?: string;
  outroCutsceneId?: string;
  decisionId?: DecisionId;
  objectives: MissionObjective[];
}

export type CinematicCameraMode =
  | 'orbit_landmark'
  | 'closeup_npc'
  | 'two_shot'
  | 'pan'
  | 'skyline';

export interface CinematicShot {
  id: string;
  speaker: string;
  speakerId?: NpcId | 'juma' | 'narrator';
  speakerRole?: string;
  accentColor?: string;
  text: string;
  swahiliTag?: string;
  cameraMode: CinematicCameraMode;
  camPos?: { x: number; y: number; z: number };
  camLook?: { x: number; y: number; z: number };
  camPanTo?: { x: number; y: number; z: number };
  focusNpcId?: NpcId;
  fov?: number;
  durationSec: number;
  timeOfDayHint?: number;
  titleCard?: {
    kicker: string;
    title: string;
    subtitle?: string;
  };
  sting?: 'chapter' | 'twist' | 'decision' | 'ending' | 'intro';
  /** Conditional filter: only play shot if player chose `decisionId === value` */
  requireDecision?: { id: DecisionId; value: string };
}

export interface DecisionOption {
  id: string;
  label: string;
  summary: string;
  consequenceHint: string;
  accentColor: string;
  cashDelta?: number;
  xpDelta?: number;
  relationshipDeltas: Partial<Record<NpcId, number>>;
  outcomeTag: string;
  recapText: string;
  unlockOutfitId?: string;
  endingId?: EndingId;
  followupLine: {
    speaker: string;
    speakerId?: NpcId | 'juma' | 'narrator';
    text: string;
  };
}

export interface DecisionDef {
  id: DecisionId;
  chapter: number;
  missionId: string;
  title: string;
  prompt: string;
  stakes: string;
  speakerId?: NpcId;
  options: DecisionOption[];
}

export interface CutsceneDef {
  id: string;
  title: string;
  kicker?: string;
  musicMood: 'warm' | 'tension' | 'mystery' | 'triumph' | 'coastal';
  shots: CinematicShot[];
  /** Optional decision shown right after the last shot */
  decisionId?: DecisionId;
  /** Optional ending trigger right after finishing */
  endingId?: EndingId;
  /** Whether player can press Skip to jump to the decision/end */
  skippable?: boolean;
}

export interface EndingDef {
  id: EndingId;
  roman: string;
  title: string;
  tagline: string;
  accentColor: string;
  epilogueParagraphs: string[];
  bonusCash: number;
  bonusXp: number;
  unlockOutfitId?: string;
  cityImpact: string;
}

export interface HousingPropertyDef {
  id: string;
  interiorId: InteriorId;
  name: string;
  neighborhood: string;
  districtId: DistrictId;
  monthlyRentKsh: number;
  sizeSqm: number;
  tierLabel: 'Starter Room' | 'Studio Flat' | '1-Bedroom Flat' | 'Executive Loft';
  description: string;
  inspectionSummary: string;
  amenities: string[];
  tradeoffs: string[];
  accentColor: string;
  doorPos: Vec2;
  spawnInside: Vec2;
}

export interface HousingState {
  rentedHomeId: string | null;
  paidHomeIds: string[];
  inspectedHomeIds: string[];
  visitedHomeIds: string[];
  rentPaidAt?: number;
}

export interface NpcMemoryEntry {
  interactionCount: number;
  lastSpokenAt: number;
  lastDistrictId?: DistrictId;
  sharedFacts: string[];
  topicsAsked: string[];
}

export interface StoryState {
  currentChapter: number;
  decisions: Partial<Record<DecisionId, string>>;
  missionOutcomes: Record<string, string>;
  relationships: Record<NpcId, number>;
  visitedDistrictIds: DistrictId[];
  discoveredSecrets: string[];
  seenCinematics: string[];
  rewardedMissionIds: string[];
  completedEndingId: EndingId | null;
  unlockedEndings: EndingId[];
  storyFlags?: Record<string, boolean | string>;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  textureQuality: 'medium' | 'high' | 'ultra';
  shadowQuality: 'off' | 'medium' | 'high';
  antialiasing: boolean;
  anisotropicFiltering: boolean;
  environmentalDetail: 'standard' | 'dense' | 'ultra';
  postProcessing: boolean;
  masterVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  ambientVolume: number;
  autoTimeCycle: boolean;
  weather: WeatherMode;
  cameraSensitivity: number;
  invertY: boolean;
  offlineDialogueOnly: boolean;
  language: LanguagePreference;
  showTouchControls: 'auto' | 'always' | 'hidden';
  adaptiveQuality?: boolean;
  showDiagnosticsPanel?: boolean;
  anrEnabled?: boolean;
  anrResolutionScale?: number;
  anrSharpness?: number;
  anrTemporalEnabled?: boolean;
  afiEnabled?: boolean;
  afiProviderMode?: AFIProviderMode;
  aveEnabled?: boolean;
}

export type StreetHierarchy =
  | 'avenue'
  | 'secondary'
  | 'residential'
  | 'local_lane'
  | 'service'
  | 'pedestrian'
  | 'connector'
  | 'roundabout'
  | 'flyover_access';

export interface StreetVec2 {
  x: number;
  z: number;
}

export interface StreetDef {
  id: string;
  name: string;
  districtId: DistrictId;
  hierarchy: StreetHierarchy;
  width: number;
  elevationY: number;
  isPedestrianOnly: boolean;
  hasSidewalks: boolean;
  surfaceStyle?: 'asphalt' | 'paver' | 'gravel_lane';
  speedLimitKmh: number;
  points: StreetVec2[];
  roundabout?: {
    center: StreetVec2;
    innerRadius: number;
    outerRadius: number;
  };
  busStageName?: string;
  oneWay?: boolean;
  /** True when the road's base asphalt plane is already built by legacy MjiMkuu/District builders; StreetNetworkBuilder adds markings/signs/poles without duplicating asphalt. */
  legacyBuilt?: boolean;
  /** True when rendered atop a raised sidewalk/plaza pad (elevationY = SIDEWALK_HEIGHT). */
  onSidewalkPad?: boolean;
}

export interface SaveData {
  version: number;
  savedAt: number;
  playerName: string;
  playerPos: { x: number; y: number; z: number; yaw: number };
  currency: number;
  xp: number;
  level: number;
  health: number;
  stamina: number;
  equippedOutfitId: string;
  ownedOutfitIds: string[];
  ownedVehicleIds: VehicleType[];
  activeMissionId: string;
  completedMissionIds: string[];
  missionProgress: Record<string, string[]>;
  timeOfDayHours: number; // 0..24
  settings: GameSettings;
  story?: StoryState;
  housing?: HousingState;
  npcMemory?: Record<string, NpcMemoryEntry>;
  afiMemory?: AFIMemoryStoreData;
  transportStats?: {
    trainRides: number;
    flightsCompleted: number;
    visitedStations: string[];
    matatuRides?: number;
    visitedStages?: string[];
  };
  discoveredStreetIds?: string[];
  interiorState?: {
    id: InteriorId;
    x: number;
    y: number;
    z: number;
    yaw: number;
  } | null;
  echoes?: EchoesState;
}

export interface MiniMapEntity {
  id: string;
  x: number;
  z: number;
  yaw?: number;
  kind:
    | 'npc'
    | 'vehicle'
    | 'traffic'
    | 'landmark'
    | 'waypoint'
    | 'secret'
    | 'interior'
    | 'train'
    | 'station'
    | 'helipad'
    | 'aircraft'
    | 'matatu_stage'
    | 'matatu';
  color: string;
  label?: string;
}

export interface NearbyInteraction {
  kind:
    | 'npc'
    | 'vehicle'
    | 'shop'
    | 'restaurant'
    | 'interior'
    | 'exit_interior'
    | 'interior_prop'
    | 'garage'
    | 'train_station'
    | 'helicopter'
    | 'aeroplane'
    | 'matatu_ride'
    | 'housing';
  id: string;
  label: string;
  sublabel?: string;
  distance: number;
}

export interface TransportHudState {
  mode: TransportMode;
  vehicleName: string;
  cameraMode: TransportCameraMode;
  cameraLabel: string;
  speedKmh: number;
  altitudeM: number;
  headingDeg: number;
  // Train-specific state
  trainId?: string;
  currentStationName?: string;
  nextStationName?: string;
  nextStationId?: string;
  isStoppedAtStation?: boolean;
  dwellRemainingSec?: number;
  expressHeld?: boolean;
  targetDestinationId?: string | null;
  // Matatu / Nganya route state
  matatuId?: string;
  routeCode?: string;
  saccoName?: string;
  isNganya?: boolean;
  currentStageName?: string;
  nextStageName?: string;
  isStoppedAtStage?: boolean;
  fareKsh?: number;
  musicOn?: boolean;
  doorOpen?: boolean;
  passengerCount?: number;
  // Aviation-specific state
  aircraftId?: string;
  throttlePct?: number;
  rotorRpmPct?: number;
  gearDown?: boolean;
  isGrounded?: boolean;
  canExitSafely?: boolean;
  seatMode?: 'cockpit' | 'cabin';
  flightPhase?: 'parked' | 'taxi' | 'takeoff' | 'cruise' | 'approach' | 'landed' | 'hover';
  nearBoundary?: boolean;
  canAutoLineup?: boolean;
  nearestAirportName?: string;
}

export interface ActiveCinematicState {
  cutscene: CutsceneDef;
  shots: CinematicShot[];
  shotIndex: number;
  elapsedInShot: number;
  awaitingDecision: DecisionDef | null;
  followupLine: { speaker: string; text: string } | null;
}

export interface MissionTitleCard {
  id: string;
  kicker: string;
  title: string;
  subtitle?: string;
  tone: 'start' | 'complete' | 'chapter';
  rewardText?: string;
}

export interface HudSnapshot {
  mode: GameMode;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  speedKmh: number;
  inVehicle: boolean;
  vehicleName: string | null;
  vehicleType: VehicleType | null;
  health: number;
  stamina: number;
  currency: number;
  xp: number;
  level: number;
  districtId: DistrictId;
  districtName: string;
  currentStreetId: string | null;
  currentStreetName: string | null;
  currentStreetHierarchy: StreetHierarchy | null;
  discoveredStreetIds: string[];
  activeInteriorId: string | null;
  activeInteriorName: string | null;
  timeHours: number;
  timeFormatted: string;
  timePeriod: TimePeriod;
  weather: WeatherMode;
  isSprinting: boolean;
  nearbyNpc: NearbyInteraction | null;
  nearbyVehicle: NearbyInteraction | null;
  nearbyService: NearbyInteraction | null;
  activeMission: MissionDef | null;
  activeObjective: MissionObjective | null;
  objectiveDistance: number | null;
  missionTimerSec: number | null;
  completedMissionIds: string[];
  minimapEntities: MiniMapEntity[];
  equippedOutfitId: string;
  ownedOutfitIds: string[];
  ownedVehicleIds: VehicleType[];
  story: StoryState;
  housing: HousingState;
  npcMemoryCount: number;
  streamedDistricts: DistrictId[];
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangleCount: number;
  geometryCount: number;
  textureCount: number;
  loadedSectorsCount: number;
  jsHeapMb: number | null;
  effectivePreset: GraphicsQuality;
  resolutionScale: number;
  isSoftwareGl: boolean;
  diagnostics?: EngineDiagnosticsSnapshot;
  transport: TransportHudState | null;
  activeRegionId?: RegionId;
  activeRegionName?: string;
  activeRegionWeather?: RegionalWeatherId;
  echoes?: EchoesState;
  echoPulseActive?: boolean;
  nearbyCollectible?: { id: string; label: string; kind: string; distance: number } | null;
  nearbyRegionNpc?: { id: string; name: string; role: string; dialogue: string; regionId: RegionId; distance: number } | null;
  nearbyCamp?: boolean;
  nearbyBoss?: { id: string; name: string; hp: number; maxHp: number; distance: number } | null;
  nearbyWildlife?: { key: string; species: string; label: string; distance: number } | null;
  nearbyListenObject?: {
    id: string;
    label: string;
    regionId: RegionId;
    memoryText: string;
    energyCost: number;
    distance: number;
  } | null;
  nearbyTravelGate?: { targetRegionId: RegionId; targetName: string; mode: 'road' | 'ferry' | 'air' | 'echo_flashback'; label: string; distance: number } | null;
  nearbyRegionInterior?: { id: string; name: string; summary: string; distance: number } | null;
  activeRegionalInteriorId?: string | null;
  activeRegionalInteriorName?: string | null;
  nearbyRegionalInteriorProp?: {
    kind: 'exit' | 'npc' | 'collectible' | 'echo_pedestal' | 'prop';
    id: string;
    label: string;
    sublabel: string;
    distance: number;
  } | null;
}

export interface EngineDiagnosticsSnapshot {
  onePercentLowFps?: number;
  avgFrameMs: number;
  p95FrameMs: number;
  minFrameMs?: number;
  maxFrameMs?: number;
  simCostMs: number;
  renderCostMs: number;
  simStepsPerFrame: number;
  activeObjectCount: number;
  visibleMeshCount: number;
  totalSceneObjects: number;
  detailSectorsCount: number;
  dormantSectorsCount: number;
  backgroundQueueLen: number;
  canvasWidth: number;
  canvasHeight: number;
  cssWidth: number;
  cssHeight: number;
  pixelRatio: number;
  viewDistanceScale: number;
  trafficDensityScale: number;
  crowdSimulated: number;
  crowdPooledRigs: number;
  colliderCount: number;
  spatialCells: number;
  estGpuMemoryMb: number;
  adaptiveState: 'locked' | 'optimal' | 'throttled' | 'recovering' | 'software_gl';
  anr?: AnrTelemetrySnapshot;
}

export type AnrStageMode = 'spatial+temporal' | 'spatial' | 'bypass';
export type AnrWebGpuStatus = 'unavailable' | 'available' | 'adapter_ready';
export type AnrMemoryPressure = 'normal' | 'moderate' | 'high' | 'unknown';

export interface AnrTelemetrySnapshot {
  enabled: boolean;
  mode: AnrStageMode;
  backend: 'webgl2' | 'webgl1' | 'software';
  webgpuStatus: AnrWebGpuStatus;
  gpuRenderer: string;
  deviceProfileLabel: string;
  internalWidth: number;
  internalHeight: number;
  displayWidth: number;
  displayHeight: number;
  userResolutionScale: number;
  effectiveResolutionScale: number;
  sharpness: number;
  temporalSupported: boolean;
  temporalActive: boolean;
  historyValid: boolean;
  historyAgeFrames: number;
  cutResetsCount: number;
  msaaSamples: number;
  halfFloatSupported: boolean;
  gpuTimeMs: number | null;
  memoryPressure: AnrMemoryPressure;
  adaptiveReason: string;
  activeActorWorkload: number;
  estRtMemoryMb: number;
  experimentalFeatures: string[];
}

export interface InputState {
  moveX: number; // -1 left .. +1 right (joystick or A/D)
  moveY: number; // -1 back .. +1 forward (joystick or S/W)
  sprint: boolean;
  jump: boolean;
  brake: boolean;
  throttle: number; // 0..1 mobile driving
  reverse: number; // 0..1 mobile driving
  steer: number; // -1..1 mobile driving
  horn: boolean;
}

export interface GameToast {
  id: string;
  title: string;
  detail?: string;
  tone: 'gold' | 'green' | 'info' | 'warn';
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'medium',
  textureQuality: 'high',
  shadowQuality: 'medium',
  antialiasing: true,
  anisotropicFiltering: true,
  environmentalDetail: 'dense',
  postProcessing: true,
  masterVolume: 0.75,
  sfxVolume: 0.8,
  voiceVolume: 0.95,
  ambientVolume: 0.45,
  autoTimeCycle: true,
  weather: 'clear',
  cameraSensitivity: 1.0,
  invertY: false,
  offlineDialogueOnly: false,
  language: 'auto',
  showTouchControls: 'auto',
  adaptiveQuality: true,
  showDiagnosticsPanel: false,
  anrEnabled: true,
  anrResolutionScale: 0.85,
  anrSharpness: 0.38,
  anrTemporalEnabled: true,
  afiEnabled: true,
  afiProviderMode: 'local-only',
  aveEnabled: true,
};

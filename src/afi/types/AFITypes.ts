import type {
  DistrictId,
  HudSnapshot,
  LanguagePreference,
  NpcId,
  NpcMemoryEntry,
  StoryState,
  TimePeriod,
  WeatherMode,
} from '../../game/types';

export type AFIProviderMode = 'local-only' | 'cloud-assisted' | 'auto-fallback';

export type AFILanguage = 'en' | 'sw' | 'sheng';

export type AFIIntent =
  | 'greeting'
  | 'question'
  | 'request_info'
  | 'mission'
  | 'relationship'
  | 'past_events'
  | 'directions'
  | 'farewell'
  | 'general';

export type AFIEmotion =
  | 'warm'
  | 'humorous'
  | 'serious'
  | 'cautious'
  | 'guarded'
  | 'proud'
  | 'neutral';

export type AFITopic =
  | 'father_records'
  | 'housing'
  | 'matatu_transit'
  | 'westlands_deal'
  | 'food_dining'
  | 'clothing_shop'
  | 'weather_time'
  | 'city_districts'
  | 'community_market'
  | 'malik_story'
  | 'nadia_story'
  | 'victor_story'
  | 'amina_story'
  | 'kito_story'
  | 'mama_zawadi_story'
  | 'general';

export interface AFIConfig {
  /** Master kill-switch so the game can cleanly disable AFI without crashing */
  enabled: boolean;
  /** Phase 1 defaults strictly to 'local-only' (zero Gemini/cloud requests) */
  providerMode: AFIProviderMode;
  defaultLanguage: LanguagePreference;
  maxHistoryPerConversation: number;
  maxSummariesPerNpc: number;
  maxQuestionsPerNpc: number;
  maxDiscoveriesPerNpc: number;
  responseCacheSize: number;
  enableMemoryPersistence: boolean;
}

export interface AFIContextSnapshot {
  playerId: string;
  playerName: string;
  missionId: string | null;
  missionTitle: string | null;
  objectiveId: string | null;
  objectiveLabel: string | null;
  districtId: DistrictId;
  districtName: string;
  timePeriod: TimePeriod;
  timeFormatted: string;
  weather: WeatherMode;
  currency: number;
  rentedHomeId: string | null;
  completedMissionIds: string[];
  story: StoryState;
  isOnline: boolean;
  aiConfigured: boolean;
}

export interface AFIRelationshipLink {
  targetNpcId: string;
  stance: string;
  trustBaseline: number;
}

export interface AFIProfileQuickPrompt {
  label: string;
  playerText: string;
  reply: string;
  lang: AFILanguage;
}

export interface AFINPCPersonalityProfile {
  npcId: string;
  name: string;
  occupation: string;
  roleTag: string;
  districtId: DistrictId;
  locationLabel: string;
  accentColor: string;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  isAmbient: boolean;
  traits: string[];
  speakingStyle: string;
  preferredLanguage: AFILanguage;
  knownStoryEvents: string[];
  relationships: AFIRelationshipLink[];
  currentTone: AFIEmotion;
  conversationPreferences: {
    favoredTopics: AFITopic[];
    avoidsTopics: string[];
    formality: 'casual' | 'respectful' | 'executive' | 'street';
    usesSwahiliPhrases: boolean;
    usesSheng: boolean;
  };
  knowledgeBoundaries: {
    maxChapterVisible: number;
    requiresCompletedMissionForSecrets: Record<string, string[]>;
    blockedSpoilerTopics: string[];
    restrictedKnowledgeNote: string;
  };
  hasShop?: 'wardrobe' | 'restaurant' | 'vehicles';
  greeting: string;
  quickPrompts: AFIProfileQuickPrompt[];
}

export interface AFIConversationSummaryRecord {
  conversationId: string;
  missionId: string | null;
  summary: string;
  timestamp: number;
}

export interface AFIPlayerQuestionRecord {
  question: string;
  topic: AFITopic;
  missionId: string | null;
  timestamp: number;
}

export interface AFIRelationshipChangeRecord {
  delta: number;
  scoreAfter: number;
  reason: string;
  timestamp: number;
}

export interface AFIDecisionMemoryRecord {
  decisionId: string;
  optionId: string;
  label: string;
}

export interface AFIMissionDiscoveryRecord {
  missionId: string;
  fact: string;
  timestamp: number;
}

export interface AFINPCMemoryRecord {
  npcId: string;
  interactionCount: number;
  lastSpokenAt: number;
  lastDistrictId?: DistrictId;
  conversationSummaries: AFIConversationSummaryRecord[];
  importantQuestions: AFIPlayerQuestionRecord[];
  relationshipHistory: AFIRelationshipChangeRecord[];
  relevantDecisions: AFIDecisionMemoryRecord[];
  missionDiscoveries: AFIMissionDiscoveryRecord[];
  conversationCompletedCount: number;
  lastConversationCompleted: boolean;
  lastConversationId?: string;
}

export interface AFIMemoryStoreData {
  version: number;
  updatedAt: number;
  npcs: Record<string, AFINPCMemoryRecord>;
}

export interface AFIMemoryQueryFilter {
  missionId?: string | null;
  storyChapter?: number;
  limit?: number;
}

export interface AFIConversationTurn {
  id: string;
  role: 'player' | 'npc';
  text: string;
  language: AFILanguage;
  intent?: AFIIntent;
  emotion?: AFIEmotion;
  source: 'afi-local' | 'gemini-adapter' | 'system';
  timestamp: number;
}

export interface AFIConversationSession {
  conversationId: string;
  npcId: string;
  playerId: string;
  missionId: string | null;
  preferredLanguage: LanguagePreference;
  active: boolean;
  startedAt: number;
  updatedAt: number;
  endedAt?: number;
  turns: AFIConversationTurn[];
  topicsDiscussed: AFITopic[];
  summary?: string;
}

export interface AFIChoiceOption {
  id: string;
  label: string;
  playerText: string;
  hint?: string;
}

export interface AFINarrativeEvent {
  type: 'follow_up_hint' | 'open_shop' | 'objective_nudge' | 'end_conversation';
  targetId?: string;
  detail?: string;
}

export interface AFIStoryRestriction {
  spoilerFree: boolean;
  blockedTopics: string[];
  knowledgeStage: string;
  reason?: string;
}

export interface AFIDialogueResponse {
  npcId: string;
  npcName: string;
  responseText: string;
  language: AFILanguage;
  conversationId: string;
  intent: AFIIntent;
  emotion: AFIEmotion;
  topic: AFITopic;
  providerUsed: 'afi-local' | 'gemini-adapter';
  nextDialogueEvent?: AFINarrativeEvent;
  playerChoices?: AFIChoiceOption[];
  storyRestrictions: AFIStoryRestriction;
  meta: {
    voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
    archetype: string;
    responseTimeMs: number;
    fromCache: boolean;
  };
}

export interface AFIStartConversationInput {
  npcId: string;
  playerId?: string;
  missionId?: string | null;
  language?: LanguagePreference;
  context?: Partial<AFIContextSnapshot>;
  existingTurns?: Array<{ role: 'player' | 'npc'; text: string; timestamp?: number; source?: string }>;
}

export interface AFIStartConversationResult {
  conversationId: string;
  npcId: string;
  npcName: string;
  greetingResponse: AFIDialogueResponse | null;
  resumed: boolean;
  history: AFIConversationTurn[];
  memory: AFINPCMemoryRecord | null;
}

export interface AFIProcessMessageInput {
  conversationId: string;
  message: string;
  context?: Partial<AFIContextSnapshot> & {
    hud?: HudSnapshot;
    story?: StoryState;
    legacyMemory?: NpcMemoryEntry | null;
  };
}

export interface AFIEndConversationResult {
  conversationId: string;
  npcId: string;
  summary: string;
  turnCount: number;
  memory: AFINPCMemoryRecord | null;
}

export interface AFIProviderRequest {
  session: AFIConversationSession;
  profile: AFINPCPersonalityProfile;
  context: AFIContextSnapshot;
  memory: AFINPCMemoryRecord | null;
  message: string;
  intent: AFIIntent;
  topic: AFITopic;
  language: AFILanguage;
  scopedFacts: string[];
  storyRestrictions: AFIStoryRestriction;
}

export interface AFIProviderResult {
  responseText: string;
  language: AFILanguage;
  emotion: AFIEmotion;
  providerUsed: 'afi-local' | 'gemini-adapter';
  nextDialogueEvent?: AFINarrativeEvent;
  playerChoices?: AFIChoiceOption[];
  fromCache?: boolean;
  error?: string;
}

export interface AFIProvider {
  readonly id: string;
  readonly isCloudProvider: boolean;
  isAvailable(config: AFIConfig, context: AFIContextSnapshot): boolean;
  generateReply(request: AFIProviderRequest): Promise<AFIProviderResult>;
}

export interface AFIHudContextInput {
  hud: HudSnapshot;
  story: StoryState;
  isOnline?: boolean;
  aiConfigured?: boolean;
}

export type LegacyNpcMemoryMap = Record<string, NpcMemoryEntry>;
export type { NpcId };

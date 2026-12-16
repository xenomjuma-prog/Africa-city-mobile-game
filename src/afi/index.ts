export { AFICore } from './core/AFICore';
export { DEFAULT_AFI_CONFIG, sanitizeAFIConfig, canUseCloudAdapter } from './core/AFIConfig';
export { buildAFIContextFromGameState, createDefaultAFIContext } from './core/AFIContext';

export { recognizeIntent, detectLanguage, detectTopic } from './dialogue/IntentRecognition';
export { generateLocalDialogueResponse, clearLocalResponseCache } from './dialogue/ResponseGenerator';
export { ConversationDirector } from './dialogue/ConversationDirector';
export { DialogueEngine } from './dialogue/DialogueEngine';

export {
  getNPCPersonalityProfile,
  listCoreStoryPersonalityIds,
  clearNPCPersonalityCache,
} from './npc/NPCPersonality';
export { buildScopedNpcKnowledge, checkNpcTopicAccess } from './npc/NPCKnowledge';
export { assessNPCRelationship } from './npc/NPCRelationship';

export { AFIMemory } from './memory/AFIMemory';
export { MemoryRepository } from './memory/MemoryRepository';
export {
  createEmptyAFIMemoryStore,
  createEmptyNpcMemoryRecord,
  migrateLegacyEntryToAFI,
  sanitizeAFIMemoryStore,
  syncAFIMemoryToLegacyMap,
} from './memory/MemoryMigration';

export {
  STORY_CANON_FACTS,
  computeStoryRestrictions,
  getUnlockedStoryFacts,
  isStoryFactUnlocked,
  isQuestionAskingForLockedSpoiler,
} from './knowledge/StoryKnowledge';
export { getMissionHintForContext } from './knowledge/MissionKnowledge';
export { WORLD_DISTRICTS, getDirectionHint } from './knowledge/WorldKnowledge';

export { GeminiAdapter } from './adapters/GeminiAdapter';

export * from './voice/VoiceTypes';
export {
  resolveCharacterVoiceProfile,
} from './voice/VoiceProfiles';
export {
  decodeAudioForPlayback,
  normalizeAudioBytes,
  tryDecodePcm16WavToAudioBuffer,
} from './voice/AudioBufferDecoder';
export { BrowserSpeechProvider } from './voice/BrowserSpeechProvider';

export * from './types/AFITypes';


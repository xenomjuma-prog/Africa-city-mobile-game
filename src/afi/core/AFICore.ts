import type { SaveData } from '../../game/types';
import { ConversationDirector } from '../dialogue/ConversationDirector';
import { DialogueEngine } from '../dialogue/DialogueEngine';
import { recognizeIntent } from '../dialogue/IntentRecognition';
import { AFIMemory } from '../memory/AFIMemory';
import { MemoryRepository } from '../memory/MemoryRepository';
import { buildScopedNpcKnowledge } from '../npc/NPCKnowledge';
import { getNPCPersonalityProfile } from '../npc/NPCPersonality';
import { assessNPCRelationship } from '../npc/NPCRelationship';
import type {
  AFIConfig,
  AFIContextSnapshot,
  AFIConversationTurn,
  AFIDialogueResponse,
  AFIEndConversationResult,
  AFIMemoryQueryFilter,
  AFIMemoryStoreData,
  AFINPCMemoryRecord,
  AFIProcessMessageInput,
  AFIStartConversationInput,
  AFIStartConversationResult,
  LegacyNpcMemoryMap,
} from '../types/AFITypes';
import { DEFAULT_AFI_CONFIG, sanitizeAFIConfig } from './AFIConfig';
import { buildAFIContextFromGameState, createDefaultAFIContext } from './AFIContext';

class AFICoreService {
  private config: AFIConfig = { ...DEFAULT_AFI_CONFIG };
  private initialized = false;
  private context: AFIContextSnapshot = createDefaultAFIContext();
  private readonly repo = new MemoryRepository();
  private readonly memory = new AFIMemory(this.repo);
  private readonly director = new ConversationDirector();
  private readonly dialogueEngine = new DialogueEngine(this.config);

  async initialize(
    config?: Partial<AFIConfig>,
    initialContext?: Partial<AFIContextSnapshot>
  ): Promise<{ initialized: boolean; config: AFIConfig }> {
    this.config = sanitizeAFIConfig(config);
    this.dialogueEngine.syncConfig(this.config);

    if (initialContext) {
      this.context = createDefaultAFIContext({ ...this.context, ...initialContext });
    }

    if (this.config.enabled && this.config.enableMemoryPersistence) {
      await this.repo.hydrateFromSaveService(this.context.story);
    }

    this.initialized = true;
    return { initialized: true, config: { ...this.config } };
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  getConfig(): AFIConfig {
    return { ...this.config };
  }

  setConfig(partial: Partial<AFIConfig>): AFIConfig {
    this.config = sanitizeAFIConfig({ ...this.config, ...partial });
    this.dialogueEngine.syncConfig(this.config);
    return { ...this.config };
  }

  updateContext(partial: Partial<AFIContextSnapshot>): AFIContextSnapshot {
    this.context = {
      ...this.context,
      ...partial,
      story: partial.story || this.context.story,
      completedMissionIds: partial.completedMissionIds
        ? [...partial.completedMissionIds]
        : this.context.completedMissionIds,
    };
    return this.context;
  }

  syncFromSaveData(save: Pick<SaveData, 'afiMemory' | 'npcMemory' | 'story' | 'currency' | 'housing' | 'activeMissionId' | 'completedMissionIds'>): void {
    this.repo.replaceStore(save.afiMemory, save.npcMemory, save.story);
    this.context = createDefaultAFIContext({
      ...this.context,
      currency: save.currency,
      rentedHomeId: save.housing?.rentedHomeId ?? null,
      missionId: save.activeMissionId,
      completedMissionIds: save.completedMissionIds || [],
      story: save.story || this.context.story,
    });
  }

  exportMemoryForSave(existingLegacyMap?: LegacyNpcMemoryMap | null): {
    afiMemory: AFIMemoryStoreData;
    npcMemory: LegacyNpcMemoryMap;
  } {
    return {
      afiMemory: this.memory.exportStore(),
      npcMemory: this.memory.exportLegacyMap(existingLegacyMap),
    };
  }

  async startConversation(
    input: AFIStartConversationInput
  ): Promise<AFIStartConversationResult> {
    if (!this.initialized) {
      await this.initialize();
    }

    if (!this.config.enabled) {
      throw new Error('AFI subsystem is currently disabled.');
    }

    const profile = getNPCPersonalityProfile(input.npcId);
    if (!profile) {
      throw new Error(`Unknown NPC profile for AFI: ${input.npcId}`);
    }

    const effectiveContext = createDefaultAFIContext({
      ...this.context,
      ...(input.context || {}),
      playerId: input.playerId || this.context.playerId,
      missionId:
        input.missionId !== undefined ? input.missionId : this.context.missionId,
    });
    this.context = effectiveContext;

    const language = input.language ?? this.config.defaultLanguage;
    const { session, resumed } = this.director.createOrResumeSession({
      npcId: profile.npcId,
      playerId: effectiveContext.playerId,
      missionId: effectiveContext.missionId,
      language,
      existingTurns: input.existingTurns,
      maxHistory: this.config.maxHistoryPerConversation,
    });

    const memoryRecord = this.memory.getNPCMemory(profile.npcId, {
      missionId: effectiveContext.missionId,
    });

    // If resuming existing turns, return without re-generating greeting
    if (resumed && session.turns.length > 0) {
      return {
        conversationId: session.conversationId,
        npcId: profile.npcId,
        npcName: profile.name,
        greetingResponse: null,
        resumed: true,
        history: [...session.turns],
        memory: memoryRecord,
      };
    }

    // Generate context-aware initial greeting locally without network dependency
    const t0 = performance.now();
    const scoped = buildScopedNpcKnowledge(profile, effectiveContext);
    const rel = assessNPCRelationship(profile, effectiveContext);
    const detectedLang = recognizeIntent(
      'habari',
      language,
      profile.preferredLanguage
    ).language;

    const greetResult = await this.dialogueEngine.processTurn(
      { ...this.config, providerMode: 'local-only' }, // Initial greeting never burns cloud quota
      {
        session,
        profile,
        context: effectiveContext,
        memory: memoryRecord,
        message: 'sasa',
        intent: 'greeting',
        topic: 'general',
        language: detectedLang,
        scopedFacts: scoped.scopedFacts,
        storyRestrictions: scoped.storyRestrictions,
      }
    );

    const npcTurn = this.director.appendTurn(
      session,
      {
        role: 'npc',
        text: greetResult.responseText,
        language: greetResult.language,
        intent: 'greeting',
        emotion: rel.effectiveTone,
        source: 'afi-local',
        timestamp: Date.now(),
      },
      'general',
      this.config.maxHistoryPerConversation
    );

    const updatedMem = this.memory.recordInteractionTurn({
      npcId: profile.npcId,
      topic: 'general',
      districtId: effectiveContext.districtId,
      missionId: effectiveContext.missionId,
      config: this.config,
      context: effectiveContext,
    });

    const greetingResponse: AFIDialogueResponse = {
      npcId: profile.npcId,
      npcName: profile.name,
      responseText: npcTurn.text,
      language: greetResult.language,
      conversationId: session.conversationId,
      intent: 'greeting',
      emotion: greetResult.emotion,
      topic: 'general',
      providerUsed: greetResult.providerUsed,
      nextDialogueEvent: greetResult.nextDialogueEvent,
      storyRestrictions: scoped.storyRestrictions,
      meta: {
        voiceName: profile.voiceName,
        archetype: profile.roleTag,
        responseTimeMs: Math.max(0, Math.round((performance.now() - t0) * 100) / 100),
        fromCache: Boolean(greetResult.fromCache),
      },
    };

    return {
      conversationId: session.conversationId,
      npcId: profile.npcId,
      npcName: profile.name,
      greetingResponse,
      resumed: false,
      history: [...session.turns],
      memory: updatedMem,
    };
  }

  async processMessage(input: AFIProcessMessageInput): Promise<AFIDialogueResponse> {
    if (!this.initialized) {
      await this.initialize();
    }

    if (!this.config.enabled) {
      throw new Error('AFI subsystem is currently disabled.');
    }

    const cleanMessage = (input.message || '').trim();
    if (!cleanMessage) {
      throw new Error('Cannot process an empty message.');
    }

    const session = this.director.getSession(input.conversationId);
    if (!session) {
      throw new Error(`AFI conversation not found: ${input.conversationId}`);
    }

    const profile = getNPCPersonalityProfile(session.npcId);
    if (!profile) {
      throw new Error(`NPC profile missing for ${session.npcId}`);
    }

    const effectiveContext = input.context?.hud
      ? buildAFIContextFromGameState({
          hud: input.context.hud,
          story: input.context.story,
          playerId: session.playerId,
          isOnline: input.context.isOnline,
          aiConfigured: input.context.aiConfigured,
          overrides: input.context,
        })
      : createDefaultAFIContext({
          ...this.context,
          ...(input.context || {}),
          playerId: session.playerId,
        });
    this.context = effectiveContext;

    const t0 = performance.now();
    const recognition = recognizeIntent(
      cleanMessage,
      session.preferredLanguage,
      profile.preferredLanguage
    );

    // Append player turn first
    this.director.appendTurn(
      session,
      {
        role: 'player',
        text: cleanMessage,
        language: recognition.language,
        intent: recognition.intent,
        source: 'system',
        timestamp: Date.now(),
      },
      recognition.topic,
      this.config.maxHistoryPerConversation
    );

    const scoped = buildScopedNpcKnowledge(profile, effectiveContext);
    const existingMem = this.memory.getNPCMemory(profile.npcId, {
      missionId: effectiveContext.missionId,
    });

    const result = await this.dialogueEngine.processTurn(this.config, {
      session,
      profile,
      context: effectiveContext,
      memory: existingMem,
      message: cleanMessage,
      intent: recognition.intent,
      topic: recognition.topic,
      language: recognition.language,
      scopedFacts: scoped.scopedFacts,
      storyRestrictions: scoped.storyRestrictions,
    });

    const choices =
      result.playerChoices ||
      this.director.getOptionalChoices(
        profile,
        effectiveContext,
        recognition.topic,
        recognition.intent
      );

    this.director.appendTurn(
      session,
      {
        role: 'npc',
        text: result.responseText,
        language: result.language,
        intent: recognition.intent,
        emotion: result.emotion,
        source: result.providerUsed,
        timestamp: Date.now(),
      },
      recognition.topic,
      this.config.maxHistoryPerConversation
    );

    this.memory.recordInteractionTurn({
      npcId: profile.npcId,
      playerQuestion: cleanMessage,
      topic: recognition.topic,
      districtId: effectiveContext.districtId,
      missionId: effectiveContext.missionId,
      summaryFact:
        recognition.topic !== 'general'
          ? `${profile.name}: ${result.responseText.slice(0, 110)}`
          : undefined,
      config: this.config,
      context: effectiveContext,
    });

    return {
      npcId: profile.npcId,
      npcName: profile.name,
      responseText: result.responseText,
      language: result.language,
      conversationId: session.conversationId,
      intent: recognition.intent,
      emotion: result.emotion,
      topic: recognition.topic,
      providerUsed: result.providerUsed,
      nextDialogueEvent: result.nextDialogueEvent,
      playerChoices: choices,
      storyRestrictions: scoped.storyRestrictions,
      meta: {
        voiceName: profile.voiceName,
        archetype: profile.roleTag,
        responseTimeMs: Math.max(0, Math.round((performance.now() - t0) * 100) / 100),
        fromCache: Boolean(result.fromCache),
      },
    };
  }

  getConversationHistory(conversationId: string): AFIConversationTurn[] {
    const session = this.director.getSession(conversationId);
    return session ? [...session.turns] : [];
  }

  async endConversation(
    conversationId: string,
    persistToSaveSlot = false
  ): Promise<AFIEndConversationResult> {
    const { session, summary } = this.director.endSession(conversationId);
    if (!session) {
      return {
        conversationId,
        npcId: '',
        summary: '',
        turnCount: 0,
        memory: null,
      };
    }

    const updatedMemory = this.memory.recordConversationCompletion({
      npcId: session.npcId,
      conversationId: session.conversationId,
      missionId: session.missionId,
      summary,
      config: this.config,
      persistToSaveSlot,
    });

    return {
      conversationId: session.conversationId,
      npcId: session.npcId,
      summary,
      turnCount: session.turns.length,
      memory: updatedMemory,
    };
  }

  getNPCMemory(npcId: string, filter?: AFIMemoryQueryFilter): AFINPCMemoryRecord | null {
    return this.memory.getNPCMemory(npcId, filter);
  }

  getMemoriesByMission(missionId: string): AFINPCMemoryRecord[] {
    return this.memory.getMemoriesByMission(missionId);
  }

  recordRelationshipChange(
    npcId: string,
    delta: number,
    scoreAfter: number,
    reason: string
  ): void {
    this.memory.recordRelationshipDelta({
      npcId,
      delta,
      scoreAfter,
      reason,
      config: this.config,
    });
  }

  reset(clearPersistentCache = false): void {
    this.director.clearAll();
    this.dialogueEngine.clearCaches();
    this.context = createDefaultAFIContext();
    this.initialized = false;
    if (clearPersistentCache) {
      this.repo.clearInMemory();
    }
  }
}

export const AFICore = new AFICoreService();

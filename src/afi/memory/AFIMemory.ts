import { DECISIONS } from '../../game/story/StoryCatalog';
import type { DecisionId, DistrictId, StoryState } from '../../game/types';
import type {
  AFIConfig,
  AFIContextSnapshot,
  AFIMemoryQueryFilter,
  AFIMemoryStoreData,
  AFINPCMemoryRecord,
  AFITopic,
  LegacyNpcMemoryMap,
} from '../types/AFITypes';
import { createEmptyNpcMemoryRecord, syncAFIMemoryToLegacyMap } from './MemoryMigration';
import { MemoryRepository } from './MemoryRepository';

export class AFIMemory {
  private readonly repo: MemoryRepository;

  constructor(repo: MemoryRepository) {
    this.repo = repo;
  }

  private getOrCreateRecord(npcId: string): AFINPCMemoryRecord {
    const store = this.repo.getStore();
    if (!store.npcs[npcId]) {
      store.npcs[npcId] = createEmptyNpcMemoryRecord(npcId);
    }
    return store.npcs[npcId];
  }

  getNPCMemory(npcId: string, filter?: AFIMemoryQueryFilter): AFINPCMemoryRecord | null {
    const rec = this.repo.getStore().npcs[npcId];
    if (!rec) return null;
    if (!filter) return rec;

    const limit = filter.limit ?? 8;
    const missionId = filter.missionId;

    return {
      ...rec,
      conversationSummaries: missionId
        ? rec.conversationSummaries
            .filter((s) => s.missionId === missionId || s.missionId === null)
            .slice(-limit)
        : rec.conversationSummaries.slice(-limit),
      importantQuestions: missionId
        ? rec.importantQuestions
            .filter((q) => q.missionId === missionId || q.missionId === null)
            .slice(-limit)
        : rec.importantQuestions.slice(-limit),
      missionDiscoveries: missionId
        ? rec.missionDiscoveries
            .filter((d) => d.missionId === missionId)
            .slice(-limit)
        : rec.missionDiscoveries.slice(-limit),
    };
  }

  getMemoriesByMission(missionId: string): AFINPCMemoryRecord[] {
    const out: AFINPCMemoryRecord[] = [];
    for (const rec of Object.values(this.repo.getStore().npcs)) {
      const hasMatch =
        rec.conversationSummaries.some((s) => s.missionId === missionId) ||
        rec.importantQuestions.some((q) => q.missionId === missionId) ||
        rec.missionDiscoveries.some((d) => d.missionId === missionId);
      if (hasMatch) {
        out.push(this.getNPCMemory(rec.npcId, { missionId })!);
      }
    }
    return out;
  }

  recordInteractionTurn(params: {
    npcId: string;
    playerQuestion?: string;
    topic: AFITopic;
    districtId: DistrictId;
    missionId: string | null;
    summaryFact?: string;
    config: AFIConfig;
    context: AFIContextSnapshot;
  }): AFINPCMemoryRecord {
    const {
      npcId,
      playerQuestion,
      topic,
      districtId,
      missionId,
      summaryFact,
      config,
      context,
    } = params;
    const rec = this.getOrCreateRecord(npcId);
    const now = Date.now();
    rec.interactionCount += 1;
    rec.lastSpokenAt = now;
    rec.lastDistrictId = districtId;

    const qText = playerQuestion?.trim().slice(0, 120);
    if (qText && qText.length >= 3) {
      const dup = rec.importantQuestions.some(
        (q) => q.question.toLowerCase() === qText.toLowerCase()
      );
      if (!dup) {
        rec.importantQuestions.push({
          question: qText,
          topic,
          missionId,
          timestamp: now,
        });
        while (rec.importantQuestions.length > config.maxQuestionsPerNpc) {
          rec.importantQuestions.shift();
        }
      }
    }

    if (summaryFact && missionId) {
      const clean = summaryFact.trim().slice(0, 140);
      if (clean && !rec.missionDiscoveries.some((d) => d.fact === clean)) {
        rec.missionDiscoveries.push({
          missionId,
          fact: clean,
          timestamp: now,
        });
        while (rec.missionDiscoveries.length > config.maxDiscoveriesPerNpc) {
          rec.missionDiscoveries.shift();
        }
      }
    }

    this.syncDecisionsFromStory(rec, context.story);
    if (config.enableMemoryPersistence) {
      void this.repo.persistStore(this.repo.getStore(), false);
    }
    return rec;
  }

  recordRelationshipDelta(params: {
    npcId: string;
    delta: number;
    scoreAfter: number;
    reason: string;
    config: AFIConfig;
  }): void {
    const rec = this.getOrCreateRecord(params.npcId);
    rec.relationshipHistory.push({
      delta: params.delta,
      scoreAfter: params.scoreAfter,
      reason: params.reason.slice(0, 100),
      timestamp: Date.now(),
    });
    if (rec.relationshipHistory.length > 10) {
      rec.relationshipHistory.shift();
    }
    if (params.config.enableMemoryPersistence) {
      void this.repo.persistStore(this.repo.getStore(), false);
    }
  }

  recordConversationCompletion(params: {
    npcId: string;
    conversationId: string;
    missionId: string | null;
    summary: string;
    config: AFIConfig;
    persistToSaveSlot?: boolean;
  }): AFINPCMemoryRecord {
    const rec = this.getOrCreateRecord(params.npcId);
    const now = Date.now();
    rec.conversationCompletedCount += 1;
    rec.lastConversationCompleted = true;
    rec.lastConversationId = params.conversationId;
    rec.lastSpokenAt = now;

    const cleanSummary = params.summary.trim().slice(0, 150);
    if (cleanSummary) {
      rec.conversationSummaries.push({
        conversationId: params.conversationId,
        missionId: params.missionId,
        summary: cleanSummary,
        timestamp: now,
      });
      while (rec.conversationSummaries.length > params.config.maxSummariesPerNpc) {
        rec.conversationSummaries.shift();
      }
    }

    if (params.config.enableMemoryPersistence) {
      void this.repo.persistStore(
        this.repo.getStore(),
        Boolean(params.persistToSaveSlot)
      );
    }
    return rec;
  }

  exportStore(): AFIMemoryStoreData {
    return this.repo.getStore();
  }

  exportLegacyMap(existing?: LegacyNpcMemoryMap | null): LegacyNpcMemoryMap {
    return syncAFIMemoryToLegacyMap(this.repo.getStore(), existing);
  }

  private syncDecisionsFromStory(rec: AFINPCMemoryRecord, story: StoryState): void {
    const next: Array<{ decisionId: string; optionId: string; label: string }> = [];
    for (const [dId, optId] of Object.entries(story.decisions)) {
      const def = DECISIONS[dId as DecisionId];
      const opt = def?.options.find((o) => o.id === optId);
      if (opt) {
        next.push({ decisionId: dId, optionId: optId, label: opt.outcomeTag });
      }
    }
    rec.relevantDecisions = next;
  }
}

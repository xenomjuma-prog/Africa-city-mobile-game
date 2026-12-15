import { DECISIONS } from '../../game/story/StoryCatalog';
import type { DecisionId, DistrictId, NpcMemoryEntry, StoryState } from '../../game/types';
import type {
  AFIMemoryStoreData,
  AFINPCMemoryRecord,
  AFITopic,
  LegacyNpcMemoryMap,
} from '../types/AFITypes';

const VALID_DISTRICTS = new Set<DistrictId>([
  'cbd',
  'residential',
  'commercial',
  'industrial',
  'suburban',
  'coastal',
  'westlands',
  'upper_hill',
  'eastlands',
  'university_north',
]);

export function createEmptyAFIMemoryStore(): AFIMemoryStoreData {
  return {
    version: 1,
    updatedAt: Date.now(),
    npcs: {},
  };
}

export function createEmptyNpcMemoryRecord(npcId: string): AFINPCMemoryRecord {
  return {
    npcId,
    interactionCount: 0,
    lastSpokenAt: 0,
    conversationSummaries: [],
    importantQuestions: [],
    relationshipHistory: [],
    relevantDecisions: [],
    missionDiscoveries: [],
    conversationCompletedCount: 0,
    lastConversationCompleted: false,
  };
}

export function migrateLegacyEntryToAFI(
  npcId: string,
  legacy: NpcMemoryEntry,
  story?: StoryState | null
): AFINPCMemoryRecord {
  const base = createEmptyNpcMemoryRecord(npcId);
  base.interactionCount = Math.max(0, Math.round(legacy.interactionCount || 0));
  base.lastSpokenAt = Number.isFinite(legacy.lastSpokenAt) ? legacy.lastSpokenAt : 0;
  base.lastDistrictId = legacy.lastDistrictId && VALID_DISTRICTS.has(legacy.lastDistrictId)
    ? legacy.lastDistrictId
    : undefined;

  if (Array.isArray(legacy.sharedFacts)) {
    base.conversationSummaries = legacy.sharedFacts
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .slice(-8)
      .map((fact, idx) => ({
        conversationId: `migrated_${npcId}_${idx}`,
        missionId: null,
        summary: fact.slice(0, 140),
        timestamp: base.lastSpokenAt || Date.now(),
      }));
  }

  if (Array.isArray(legacy.topicsAsked)) {
    base.importantQuestions = legacy.topicsAsked
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .slice(-12)
      .map((q) => ({
        question: q.slice(0, 120),
        topic: 'general' as AFITopic,
        missionId: null,
        timestamp: base.lastSpokenAt || Date.now(),
      }));
  }

  if (story) {
    for (const [dId, optId] of Object.entries(story.decisions)) {
      const def = DECISIONS[dId as DecisionId];
      const opt = def?.options.find((o) => o.id === optId);
      if (opt) {
        base.relevantDecisions.push({
          decisionId: dId,
          optionId: optId,
          label: opt.outcomeTag,
        });
      }
    }
  }

  return base;
}

export function sanitizeAFIMemoryStore(
  raw: unknown,
  legacyMap?: LegacyNpcMemoryMap | null,
  story?: StoryState | null
): AFIMemoryStoreData {
  const store = createEmptyAFIMemoryStore();
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Partial<AFIMemoryStoreData>;
    store.updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now();
    if (obj.npcs && typeof obj.npcs === 'object' && !Array.isArray(obj.npcs)) {
      for (const [npcId, entry] of Object.entries(obj.npcs).slice(0, 140)) {
        if (!npcId || !entry || typeof entry !== 'object') continue;
        const rec = entry as Partial<AFINPCMemoryRecord>;
        const clean = createEmptyNpcMemoryRecord(npcId);
        clean.interactionCount =
          typeof rec.interactionCount === 'number' && Number.isFinite(rec.interactionCount)
            ? Math.max(0, Math.round(rec.interactionCount))
            : 0;
        clean.lastSpokenAt =
          typeof rec.lastSpokenAt === 'number' && Number.isFinite(rec.lastSpokenAt)
            ? rec.lastSpokenAt
            : 0;
        clean.lastDistrictId =
          rec.lastDistrictId && VALID_DISTRICTS.has(rec.lastDistrictId)
            ? rec.lastDistrictId
            : undefined;
        clean.conversationSummaries = Array.isArray(rec.conversationSummaries)
          ? rec.conversationSummaries.slice(-8)
          : [];
        clean.importantQuestions = Array.isArray(rec.importantQuestions)
          ? rec.importantQuestions.slice(-12)
          : [];
        clean.relationshipHistory = Array.isArray(rec.relationshipHistory)
          ? rec.relationshipHistory.slice(-10)
          : [];
        clean.relevantDecisions = Array.isArray(rec.relevantDecisions)
          ? rec.relevantDecisions.slice(-8)
          : [];
        clean.missionDiscoveries = Array.isArray(rec.missionDiscoveries)
          ? rec.missionDiscoveries.slice(-10)
          : [];
        clean.conversationCompletedCount =
          typeof rec.conversationCompletedCount === 'number' &&
          Number.isFinite(rec.conversationCompletedCount)
            ? Math.max(0, Math.round(rec.conversationCompletedCount))
            : 0;
        clean.lastConversationCompleted = Boolean(rec.lastConversationCompleted);
        clean.lastConversationId =
          typeof rec.lastConversationId === 'string' ? rec.lastConversationId : undefined;
        store.npcs[npcId] = clean;
      }
    }
  }

  // Merge any Save v2 npcMemory entries missing in afiMemory (backwards compatibility)
  if (legacyMap && typeof legacyMap === 'object') {
    for (const [npcId, legacy] of Object.entries(legacyMap)) {
      if (!legacy || typeof legacy !== 'object') continue;
      if (!store.npcs[npcId]) {
        store.npcs[npcId] = migrateLegacyEntryToAFI(npcId, legacy, story);
      } else if ((legacy.interactionCount ?? 0) > store.npcs[npcId].interactionCount) {
        store.npcs[npcId].interactionCount = legacy.interactionCount;
      }
    }
  }

  return store;
}

/**
 * Projects AFI memory back into Save v2's `npcMemory` field so older code & save exports remain lossless.
 */
export function syncAFIMemoryToLegacyMap(
  store: AFIMemoryStoreData,
  existingLegacy?: LegacyNpcMemoryMap | null
): LegacyNpcMemoryMap {
  const out: LegacyNpcMemoryMap = existingLegacy ? { ...existingLegacy } : {};
  for (const [npcId, rec] of Object.entries(store.npcs)) {
    const prev = out[npcId];
    const sharedFacts = [
      ...(prev?.sharedFacts || []),
      ...rec.conversationSummaries.map((s) => s.summary),
      ...rec.missionDiscoveries.map((d) => d.fact),
    ]
      .filter((s, idx, arr) => Boolean(s) && arr.indexOf(s) === idx)
      .slice(-8);

    const topicsAsked = [
      ...(prev?.topicsAsked || []),
      ...rec.importantQuestions.map((q) => q.question.slice(0, 64)),
    ]
      .filter((s, idx, arr) => Boolean(s) && arr.indexOf(s) === idx)
      .slice(-8);

    out[npcId] = {
      interactionCount: Math.max(prev?.interactionCount ?? 0, rec.interactionCount),
      lastSpokenAt: Math.max(prev?.lastSpokenAt ?? 0, rec.lastSpokenAt),
      lastDistrictId: rec.lastDistrictId || prev?.lastDistrictId,
      sharedFacts,
      topicsAsked,
    };
  }
  return out;
}

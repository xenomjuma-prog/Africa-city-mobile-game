import { GeminiService } from '../../services/GeminiService';
import type { NpcIntelligenceMeta } from '../../game/npc/NpcIntelligence';
import type { DialogueMessage } from '../../game/types';
import { canUseCloudAdapter } from '../core/AFIConfig';
import type {
  AFIConfig,
  AFIContextSnapshot,
  AFIProvider,
  AFIProviderRequest,
  AFIProviderResult,
} from '../types/AFITypes';

/**
 * Strictly isolated, optional cloud adapter around GeminiService.
 * AFI Phase 1 never invokes this class when providerMode === 'local-only' or offline.
 */
export class GeminiAdapter implements AFIProvider {
  readonly id = 'gemini-adapter';
  readonly isCloudProvider = true;

  isAvailable(config: AFIConfig, context: AFIContextSnapshot): boolean {
    return canUseCloudAdapter(config, context);
  }

  async generateReply(request: AFIProviderRequest): Promise<AFIProviderResult> {
    const historyMsgs: DialogueMessage[] = request.session.turns.map((t) => ({
      id: t.id,
      role: t.role,
      text: t.text,
      timestamp: t.timestamp,
      source: t.source === 'gemini-adapter' ? 'gemini' : 'offline',
    }));

    const npcMeta: NpcIntelligenceMeta = {
      name: request.profile.name,
      archetype: request.profile.isAmbient ? 'pedestrian' : 'story_ally',
      occupation: request.profile.occupation,
      districtName: request.context.districtName,
      personality: request.profile.traits.join(', '),
      voiceName: request.profile.voiceName,
      speechStyle: request.profile.speakingStyle,
    };

    const memorySummary = request.memory
      ? `Spoke ${request.memory.interactionCount} times. Summaries: ${request.memory.conversationSummaries
          .slice(-2)
          .map((s) => s.summary)
          .join(' | ')}`
      : 'First time speaking with Juma.';

    const storySummary = [
      `District: ${request.context.districtName}. Time: ${request.context.timePeriod} (${request.context.timeFormatted}).`,
      `Stage: ${request.storyRestrictions.knowledgeStage}.`,
      request.scopedFacts.slice(0, 3).join(' '),
      'STRICT ANTI-SPOILER RULE: Never reveal future missions, Season 2, or uncompleted twists.',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 620);

    const res = await GeminiService.sendNpcMessage(
      request.profile.npcId,
      request.message,
      historyMsgs,
      {
        timeOfDay: request.context.timePeriod,
        weather: request.context.weather,
        activeObjective:
          request.context.objectiveLabel ||
          request.context.missionTitle ||
          'Exploring Mji Mkuu',
        playerName: request.context.playerName,
        currency: request.context.currency,
        language: request.session.preferredLanguage,
        storySummary,
        memorySummary,
      },
      npcMeta
    );

    if (!res.ok) {
      return {
        responseText: '',
        language: request.language,
        emotion: request.profile.currentTone,
        providerUsed: 'gemini-adapter',
        error: res.error,
      };
    }

    return {
      responseText: res.reply,
      language: request.language,
      emotion: request.profile.currentTone,
      providerUsed: 'gemini-adapter',
      fromCache: false,
    };
  }
}

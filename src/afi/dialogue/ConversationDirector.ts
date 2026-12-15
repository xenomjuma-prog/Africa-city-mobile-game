import type { LanguagePreference } from '../../game/types';
import type {
  AFIChoiceOption,
  AFIContextSnapshot,
  AFIConversationSession,
  AFIConversationTurn,
  AFIIntent,
  AFILanguage,
  AFINPCPersonalityProfile,
  AFITopic,
} from '../types/AFITypes';

export class ConversationDirector {
  private readonly sessions = new Map<string, AFIConversationSession>();
  private seq = 0;

  createOrResumeSession(params: {
    npcId: string;
    playerId: string;
    missionId: string | null;
    language: LanguagePreference;
    existingTurns?: Array<{ role: 'player' | 'npc'; text: string; timestamp?: number; source?: string }>;
    maxHistory: number;
  }): { session: AFIConversationSession; resumed: boolean } {
    const existingActive = [...this.sessions.values()].find(
      (s) => s.active && s.npcId === params.npcId && s.playerId === params.playerId
    );
    if (existingActive) {
      existingActive.missionId = params.missionId;
      existingActive.preferredLanguage = params.language;
      return { session: existingActive, resumed: true };
    }

    this.seq += 1;
    const now = Date.now();
    const conversationId = `afi_conv_${params.npcId}_${now}_${this.seq}`;
    const turns: AFIConversationTurn[] = (params.existingTurns || [])
      .slice(-params.maxHistory)
      .map((t, idx) => ({
        id: `hist_${now}_${idx}`,
        role: t.role,
        text: t.text,
        language: 'en' as AFILanguage,
        source:
          t.source === 'gemini' || t.source === 'gemini-adapter'
            ? 'gemini-adapter'
            : 'afi-local',
        timestamp: t.timestamp || now,
      }));

    const session: AFIConversationSession = {
      conversationId,
      npcId: params.npcId,
      playerId: params.playerId,
      missionId: params.missionId,
      preferredLanguage: params.language,
      active: true,
      startedAt: now,
      updatedAt: now,
      turns,
      topicsDiscussed: [],
    };
    this.sessions.set(conversationId, session);
    return { session, resumed: turns.length > 0 };
  }

  getSession(conversationId: string): AFIConversationSession | null {
    return this.sessions.get(conversationId) ?? null;
  }

  appendTurn(
    session: AFIConversationSession,
    turn: Omit<AFIConversationTurn, 'id'>,
    topic?: AFITopic,
    maxHistory = 28
  ): AFIConversationTurn {
    const created: AFIConversationTurn = {
      ...turn,
      id: `turn_${turn.role}_${Date.now()}_${session.turns.length + 1}`,
    };
    session.turns.push(created);
    if (session.turns.length > maxHistory) {
      session.turns.splice(0, session.turns.length - maxHistory);
    }
    session.updatedAt = created.timestamp;
    if (topic && !session.topicsDiscussed.includes(topic)) {
      session.topicsDiscussed.push(topic);
    }
    return created;
  }

  /**
   * Player choices appear ONLY when a genuine narrative fork or strategic prompt applies;
   * ordinary street or story dialogue continues automatically.
   */
  getOptionalChoices(
    profile: AFINPCPersonalityProfile,
    context: AFIContextSnapshot,
    topic: AFITopic,
    intent: AFIIntent
  ): AFIChoiceOption[] | undefined {
    if (
      profile.npcId === 'malik' &&
      context.missionId === 'chron_s1_01' &&
      context.objectiveId === 'chron_01_station_cafe' &&
      topic === 'father_records'
    ) {
      return [
        {
          id: 'ask_father_direct',
          label: 'Ask about my father’s records',
          playerText: 'What exactly did you keep from my father’s old route papers?',
          hint: 'Stay on facts',
        },
        {
          id: 'ask_father_enemies',
          label: 'Ask who fears those papers',
          playerText: 'Who in Mji Mkuu is still nervous about my father’s name?',
          hint: 'Press for suspects',
        },
      ];
    }

    if (
      profile.npcId === 'victor' &&
      context.missionId === 'chron_s1_04' &&
      (intent === 'question' || topic === 'westlands_deal') &&
      !context.story.decisions.dec_chron_s1
    ) {
      return [
        {
          id: 'probe_equity',
          label: 'Ask about ownership shares',
          playerText: 'What control do local operators keep under your Westlands terms?',
        },
        {
          id: 'compare_malik_nadia',
          label: 'Mention Malik & Nadia',
          playerText: 'Malik and Nadia say the corridors belong with local operators.',
        },
      ];
    }

    return undefined;
  }

  endSession(conversationId: string): {
    session: AFIConversationSession | null;
    summary: string;
  } {
    const session = this.sessions.get(conversationId) ?? null;
    if (!session) {
      return { session: null, summary: '' };
    }
    session.active = false;
    session.endedAt = Date.now();
    const lastNpc = [...session.turns].reverse().find((t) => t.role === 'npc');
    const topicsStr =
      session.topicsDiscussed.length > 0
        ? session.topicsDiscussed.filter((t) => t !== 'general').slice(-2).join(', ')
        : '';
    const summary =
      topicsStr && lastNpc
        ? `Discussed ${topicsStr}: ${lastNpc.text.slice(0, 90)}`
        : lastNpc
        ? lastNpc.text.slice(0, 120)
        : 'Brief exchange in Mji Mkuu.';
    session.summary = summary;
    return { session, summary };
  }

  clearAll(): void {
    this.sessions.clear();
  }
}

import type { NpcIntelligenceMeta } from '../game/npc/NpcIntelligence';
import type { DialogueMessage, LanguagePreference, TimePeriod, WeatherMode } from '../game/types';

export interface NpcChatContext {
  timeOfDay: TimePeriod;
  weather: WeatherMode;
  activeObjective: string;
  playerName: string;
  currency: number;
  language: LanguagePreference;
  storySummary?: string;
  memorySummary?: string;
}

export interface NpcChatResult {
  ok: true;
  reply: string;
  voiceName: string;
}

export interface NpcChatError {
  ok: false;
  error: string;
  code?: string;
}

export const GeminiService = {
  async checkHealth(): Promise<{ online: boolean; aiConfigured: boolean }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { online: false, aiConfigured: false };
    }
    try {
      const res = await fetch('/api/health', { method: 'GET' });
      if (!res.ok) return { online: true, aiConfigured: false };
      const data = (await res.json()) as { aiConfigured?: boolean };
      return { online: true, aiConfigured: Boolean(data.aiConfigured) };
    } catch {
      return { online: false, aiConfigured: false };
    }
  },

  async sendNpcMessage(
    npcId: string,
    message: string,
    history: DialogueMessage[],
    context: NpcChatContext,
    npcMeta?: NpcIntelligenceMeta
  ): Promise<NpcChatResult | NpcChatError> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, error: 'Device is offline. Connect to use live Gemini AI dialogue.', code: 'OFFLINE' };
    }
    try {
      const res = await fetch('/api/npc/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcId,
          message,
          history: history.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          context,
          npcMeta,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        voiceName?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.reply) {
        return {
          ok: false,
          error: data.error || `Dialogue service returned HTTP ${res.status}.`,
          code: data.code,
        };
      }
      return {
        ok: true,
        reply: data.reply,
        voiceName: data.voiceName || 'Puck',
      };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach the game backend. Switch to Offline Dialogue or check your connection.',
        code: 'NETWORK',
      };
    }
  },
};

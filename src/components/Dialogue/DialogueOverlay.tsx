import React, { useEffect, useRef, useState } from 'react';
import {
  History,
  Pause,
  Play,
  Send,
  ShoppingBag,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { AFICore, buildAFIContextFromGameState, type AFIChoiceOption, type AFIDialogueResponse } from '../../afi';
import {
  buildLiveEnvironmentSummary,
  buildNpcMemorySummary,
  generateIntelligentOfflineReply,
  resolveNpcForDialogue,
} from '../../game/npc/NpcIntelligence';
import { getRelationshipTier } from '../../game/story/StoryCatalog';
import type {
  DialogueMessage,
  GameSettings,
  HudSnapshot,
  NpcMemoryEntry,
  StoryState,
} from '../../game/types';
import { GeminiService } from '../../services/GeminiService';
import { SaveService } from '../../services/SaveService';
import { VoiceService, type VoicePlaybackResult } from '../../services/VoiceService';

function formatVoiceStatus(res: VoicePlaybackResult): string {
  if (res.source === 'ave-neural') return 'AVE neural voice';
  if (res.source === 'cache') return 'Cached voice';
  if (res.source === 'gemini-cloud') return 'Gemini cloud voice';
  if (res.source === 'browser-tts') return 'Device voice';
  if (res.code === 'QUOTA_EXHAUSTED') return 'Voice quota reached';
  if (res.code === 'AUTH_ERROR') return 'Voice unauthorized';
  if (res.code === 'NO_API_KEY') return 'Subtitles only';
  if (res.error) return 'Subtitles only';
  return 'Subtitles only';
}

interface DialogueOverlayProps {
  npcId: string;
  hud: HudSnapshot;
  story: StoryState;
  storySummary: string;
  npcMemory?: NpcMemoryEntry | null;
  settings: GameSettings;
  isOnline: boolean;
  aiConfigured: boolean;
  onRecordInteraction?: (npcId: string, summaryFact?: string, topic?: string) => void;
  onEnd: () => void;
  onOpenShop: (tab: 'wardrobe' | 'restaurant' | 'vehicles') => void;
  onToggleOfflineDialogue: (offline: boolean) => void;
}

export const DialogueOverlay: React.FC<DialogueOverlayProps> = ({
  npcId,
  hud,
  story,
  storySummary,
  npcMemory = null,
  settings,
  isOnline,
  aiConfigured,
  onRecordInteraction,
  onEnd,
  onOpenShop,
  onToggleOfflineDialogue,
}) => {
  const npc = resolveNpcForDialogue(npcId, hud, story, npcMemory);
  const [messages, setMessages] = useState<DialogueMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voicePaused, setVoicePaused] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [voiceQuotaNotice, setVoiceQuotaNotice] = useState<string | null>(null);
  const [pendingOfflineText, setPendingOfflineText] = useState<string | null>(null);
  const [afiChoices, setAfiChoices] = useState<AFIChoiceOption[] | undefined>(undefined);
  const [afiToneBadge, setAfiToneBadge] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const conversationIdRef = useRef<string | null>(null);
  const voiceMutedRef = useRef(voiceMuted);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const onRecordRef = useRef(onRecordInteraction);
  onRecordRef.current = onRecordInteraction;

  const settingsMuted = settings.masterVolume <= 0.01 || settings.voiceVolume <= 0.01;
  const effectivelyMuted = voiceMuted || settingsMuted;
  voiceMutedRef.current = effectivelyMuted;

  const afiActive = settings.afiEnabled !== false;
  const effectiveProviderMode = settings.offlineDialogueOnly
    ? 'local-only'
    : settings.afiProviderMode ?? 'local-only';
  const canUseGemini =
    isOnline &&
    aiConfigured &&
    !settings.offlineDialogueOnly &&
    effectiveProviderMode !== 'local-only';

  const closeAndFlushConversation = () => {
    VoiceService.stop();
    const convId = conversationIdRef.current;
    if (convId && afiActive) {
      conversationIdRef.current = null;
      void AFICore.endConversation(convId, false);
    }
    onEndRef.current();
  };

  useEffect(() => {
    VoiceService.setVolume(
      effectivelyMuted ? 0 : Math.max(0, Math.min(1, settings.masterVolume * settings.voiceVolume))
    );
    if (effectivelyMuted) {
      VoiceService.stop();
    }
  }, [effectivelyMuted, settings.masterVolume, settings.voiceVolume]);

  useEffect(() => {
    mountedRef.current = true;
    VoiceService.setOnSpeakingChange((isSpk) => {
      setSpeaking(isSpk);
      setVoicePaused(VoiceService.isPausedState());
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeAndFlushConversation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('keydown', onKeyDown);
      VoiceService.setOnSpeakingChange(null);
      VoiceService.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load persisted dialogue history, start AFI session (when enabled), & speak greeting on enter
  useEffect(() => {
    if (!npc) return;
    let cancelled = false;
    setApiError(null);
    setVoiceNote(null);
    setVoiceQuotaNotice(null);
    setPendingOfflineText(null);
    setAfiChoices(undefined);
    setAfiToneBadge(null);

    void SaveService.loadDialogueHistory(npc.id).then(async (saved) => {
      if (cancelled) return;

      let greetingText = npc.greeting;
      let greetingEmotionHint: string | null = null;
      if (afiActive) {
        try {
          AFICore.setConfig({
            enabled: true,
            providerMode: effectiveProviderMode,
            defaultLanguage: settings.language,
          });
          const startRes = await AFICore.startConversation({
            npcId: npc.id,
            playerId: 'juma',
            missionId: hud.activeMission?.id ?? null,
            language: settings.language,
            context: buildAFIContextFromGameState({
              hud,
              story,
              isOnline,
              aiConfigured,
            }),
            existingTurns: saved.map((m) => ({
              role: m.role,
              text: m.text,
              timestamp: m.timestamp,
              source: m.source,
            })),
          });
          if (cancelled) return;
          conversationIdRef.current = startRes.conversationId;
          if (startRes.greetingResponse) {
            greetingText = startRes.greetingResponse.responseText;
            greetingEmotionHint = startRes.greetingResponse.emotion || null;
            setAfiToneBadge(`${startRes.greetingResponse.emotion} · AFI`);
          }
        } catch {
          conversationIdRef.current = null;
        }
      }

      if (saved.length > 0) {
        setMessages(saved);
        const lastNpc = [...saved].reverse().find((m) => m.role === 'npc');
        if (lastNpc && !voiceMutedRef.current) {
          void VoiceService.speak(
            npc.id,
            lastNpc.text,
            false,
            { ...npc.meta, language: settings.language },
            { mode: effectiveProviderMode === 'local-only' ? 'local-only' : 'auto' }
          ).then((r) => {
            if (cancelled || voiceMutedRef.current) return;
            setVoiceNote(formatVoiceStatus(r));
          });
        } else if (lastNpc) {
          VoiceService.startOfflineCadence(lastNpc.text);
        }
        onRecordRef.current?.(npc.id);
      } else {
        const greetMsg: DialogueMessage = {
          id: `greet_${Date.now()}`,
          role: 'npc',
          text: greetingText,
          timestamp: Date.now(),
          source: 'offline',
        };
        setMessages([greetMsg]);
        void SaveService.saveDialogueHistory(npc.id, [greetMsg]);
        onRecordRef.current?.(npc.id, greetingText, 'greeting');
        if (!voiceMutedRef.current) {
          void VoiceService.speak(
            npc.id,
            greetingText,
            canUseGemini,
            {
              ...npc.meta,
              language: settings.language,
              expression: {
                sceneType: 'outdoor',
                emotionHint: greetingEmotionHint,
                relationshipScore: story.relationships[npc.id as keyof typeof story.relationships] ?? 0,
              },
            },
            { mode: effectiveProviderMode === 'local-only' ? 'local-only' : 'auto' }
          ).then((r) => {
            if (cancelled || voiceMutedRef.current) return;
            setVoiceNote(formatVoiceStatus(r));
            setVoiceQuotaNotice(r.code === 'QUOTA_EXHAUSTED' ? r.error || null : null);
          });
        } else {
          VoiceService.startOfflineCadence(greetingText);
          setVoiceNote('Subtitles only');
        }
      }
    });

    return () => {
      cancelled = true;
      VoiceService.stop();
      const convId = conversationIdRef.current;
      if (convId && afiActive) {
        conversationIdRef.current = null;
        void AFICore.endConversation(convId, false);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [npcId, afiActive]);

  useEffect(() => {
    if (showHistory && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, showHistory]);

  if (!npc) return null;

  const latestNpcMsg = [...messages].reverse().find((m) => m.role === 'npc');
  const liveStoryContext = [
    storySummary,
    buildLiveEnvironmentSummary({ npcId: npc.id, hud, story, memory: npcMemory }),
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 650);
  const memorySummary = buildNpcMemorySummary(npcMemory);

  const appendAndSpeakNpc = async (
    currentHistory: DialogueMessage[],
    replyText: string,
    source: 'gemini' | 'offline',
    allowNetworkVoice: boolean,
    topicText?: string
  ) => {
    const npcMsg: DialogueMessage = {
      id: `npc_${Date.now()}`,
      role: 'npc',
      text: replyText,
      timestamp: Date.now(),
      source,
    };
    const next = [...currentHistory, npcMsg];
    void SaveService.saveDialogueHistory(npc.id, next);
    onRecordRef.current?.(npc.id, replyText, topicText);
    if (!mountedRef.current) return;
    setMessages(next);

    if (!voiceMutedRef.current) {
      const res = await VoiceService.speak(
        npc.id,
        replyText,
        allowNetworkVoice,
        {
          ...npc.meta,
          language: settings.language,
          expression: {
            sceneType: 'outdoor',
            emotionHint: afiToneBadge?.split('·')[0]?.trim() || null,
            previousSpeakerId: 'juma',
            relationshipScore: relScore,
          },
        },
        { mode: effectiveProviderMode === 'local-only' ? 'local-only' : 'auto' }
      );
      if (!mountedRef.current || voiceMutedRef.current) return;
      setVoiceNote(formatVoiceStatus(res));
      setVoiceQuotaNotice(res.code === 'QUOTA_EXHAUSTED' ? res.error || null : null);
    } else {
      VoiceService.startOfflineCadence(replyText);
      setVoiceNote('Subtitles only');
    }
  };

  const handleSend = async (textToSend: string, forceOfflineReply?: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    setInput('');
    setApiError(null);
    setPendingOfflineText(null);
    setAfiChoices(undefined);
    VoiceService.stop();

    const playerMsg: DialogueMessage = {
      id: `pl_${Date.now()}`,
      role: 'player',
      text: trimmed,
      timestamp: Date.now(),
    };
    const withPlayer = [...messages, playerMsg];
    setMessages(withPlayer);
    void SaveService.saveDialogueHistory(npc.id, withPlayer);

    // Primary Path: AFRICA INTELLIGENCE (AFI) when enabled
    if (afiActive && conversationIdRef.current && !forceOfflineReply) {
      setLoading(true);
      try {
        AFICore.setConfig({
          enabled: true,
          providerMode: effectiveProviderMode,
          defaultLanguage: settings.language,
        });
        const afiRes: AFIDialogueResponse = await AFICore.processMessage({
          conversationId: conversationIdRef.current,
          message: trimmed,
          context: {
            hud,
            story,
            isOnline,
            aiConfigured,
          },
        });
        if (!mountedRef.current) return;
        setLoading(false);
        setAfiChoices(afiRes.playerChoices);
        setAfiToneBadge(
          `${afiRes.emotion} · ${afiRes.intent}${
            afiRes.providerUsed === 'gemini-adapter' ? ' · Cloud' : ' · AFI Offline'
          }`
        );
        const usedCloud = afiRes.providerUsed === 'gemini-adapter';
        await appendAndSpeakNpc(
          withPlayer,
          afiRes.responseText,
          usedCloud ? 'gemini' : 'offline',
          usedCloud,
          trimmed
        );
        return;
      } catch {
        if (!mountedRef.current) return;
        setLoading(false);
        // Safe fallback below if AFI threw unexpectedly
      }
    }

    // Fallback or AFI-Disabled Path: preserves full dialogue functionality even if AFI is turned off
    if (!canUseGemini || forceOfflineReply) {
      const reply =
        forceOfflineReply ||
        generateIntelligentOfflineReply(npc, trimmed, {
          hud,
          story,
          memory: npcMemory,
        });
      await appendAndSpeakNpc(withPlayer, reply, 'offline', false, trimmed);
      return;
    }

    setLoading(true);
    const res = await GeminiService.sendNpcMessage(
      npc.id,
      trimmed,
      messages,
      {
        timeOfDay: hud.timePeriod,
        weather: hud.weather,
        activeObjective: hud.activeObjective?.label || 'Exploring Mji Mkuu',
        playerName: 'Juma',
        currency: hud.currency,
        language: settings.language,
        storySummary: liveStoryContext,
        memorySummary,
      },
      npc.meta
    );
    if (!mountedRef.current) return;
    setLoading(false);

    if (res.ok) {
      await appendAndSpeakNpc(withPlayer, res.reply, 'gemini', true, trimmed);
    } else {
      setApiError(res.error);
      setPendingOfflineText(trimmed);
    }
  };

  const handleUseOfflineFallback = () => {
    if (!pendingOfflineText) return;
    const topic = pendingOfflineText;
    const reply = generateIntelligentOfflineReply(npc, topic, {
      hud,
      story,
      memory: npcMemory,
    });
    setApiError(null);
    setPendingOfflineText(null);
    void appendAndSpeakNpc(messages, reply, 'offline', false, topic);
  };

  const handleTogglePauseVoice = () => {
    if (VoiceService.isPausedState()) {
      VoiceService.resume();
      setVoicePaused(false);
    } else if (speaking) {
      VoiceService.pause();
      setVoicePaused(true);
    }
  };

  const handleReplayVoice = () => {
    if (!latestNpcMsg) return;
    VoiceService.unlock();
    if (speaking) {
      VoiceService.stop();
      return;
    }
    if (effectivelyMuted) {
      VoiceService.startOfflineCadence(latestNpcMsg.text);
      setVoiceNote('Subtitles only');
      return;
    }
    setVoiceNote(null);
    void VoiceService.speak(
      npc.id,
      latestNpcMsg.text,
      canUseGemini,
      {
        ...npc.meta,
        language: settings.language,
        expression: {
          sceneType: 'outdoor',
          emotionHint: afiToneBadge?.split('·')[0]?.trim() || null,
          relationshipScore: relScore,
        },
      },
      { mode: effectiveProviderMode === 'local-only' ? 'local-only' : 'auto' }
    ).then((r) => {
      if (!mountedRef.current || voiceMutedRef.current) return;
      setVoiceNote(formatVoiceStatus(r));
      setVoiceQuotaNotice(r.code === 'QUOTA_EXHAUSTED' ? r.error || null : null);
    });
  };

  const shopLabel =
    npc.hasShop === 'wardrobe'
      ? 'Open Duka Shop'
      : npc.hasShop === 'restaurant'
      ? 'Order Food'
      : npc.hasShop === 'vehicles'
      ? 'Vehicle Garage'
      : null;

  const relScore = story.relationships[npc.id as keyof typeof story.relationships] ?? 0;
  const relTier = getRelationshipTier(relScore);
  const afiMem = afiActive ? AFICore.getNPCMemory(npc.id) : null;
  const meetCount = Math.max(npcMemory?.interactionCount ?? 0, afiMem?.interactionCount ?? 0);

  return (
    <div className="pointer-events-none safe-inset-pad fixed inset-0 z-30 flex flex-col justify-between sm:p-5">
      {/* Top bar: speaker metadata + memory badge + close button */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto game-surface rounded-lg px-3.5 py-2 max-w-md">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span
              className="font-display text-xl font-bold tracking-wide leading-none"
              style={{ color: npc.accentColor }}
            >
              {npc.name}
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="text-xs text-white/85">{npc.occupation}</span>
            {!npc.isAmbient && (
              <>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="text-xs font-medium" style={{ color: relTier.color }}>
                  {relTier.label}{' '}
                  <span className="font-mono-num text-[11px] opacity-85">
                    ({relScore >= 0 ? `+${relScore}` : relScore})
                  </span>
                </span>
              </>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/60">
            <span>{npc.archetypeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{npc.locationLabel}</span>
            {meetCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300/85">Met {meetCount}×</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {afiActive
                ? afiToneBadge ||
                  (canUseGemini ? 'AFI + Cloud Assist' : 'AFI Offline Core')
                : canUseGemini
                ? 'Live AI Dialogue'
                : 'Offline Local Dialogue'}
            </span>
            {voiceNote && (
              <>
                <span aria-hidden="true">·</span>
                <span className="max-w-[180px] truncate">{voiceNote}</span>
              </>
            )}
          </div>
          {npc.decisionReaction && (
            <p className="mt-1.5 border-t border-white/10 pt-1 text-[11px] italic text-amber-200/85 line-clamp-2">
              “{npc.decisionReaction}”
            </p>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {npc.hasShop && shopLabel && (
            <button
              type="button"
              onClick={() => onOpenShop(npc.hasShop!)}
              className="flex h-10 items-center gap-1.5 rounded-lg bg-[#e59a24] px-3.5 text-xs font-semibold text-[#0d1117] hover:bg-[#f3b444] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{shopLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-pressed={showHistory}
            className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white/90 hover:border-white/35 cursor-pointer whitespace-nowrap"
          >
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">History</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !voiceMuted;
              setVoiceMuted(next);
              if (next) VoiceService.stop();
            }}
            aria-label={effectivelyMuted ? 'Unmute NPC voice' : 'Mute NPC voice'}
            className="game-surface flex h-10 w-10 items-center justify-center rounded-lg text-white/90 hover:border-white/35 cursor-pointer"
          >
            {effectivelyMuted ? (
              <VolumeX className="h-4 w-4 text-white/50" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#f3b444]" />
            )}
          </button>
          <button
            type="button"
            onClick={closeAndFlushConversation}
            className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white hover:border-[#e59a24] cursor-pointer whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            <span>End</span>
          </button>
        </div>
      </div>

      {/* Optional compact conversation history drawer */}
      {showHistory && (
        <div
          ref={scrollRef}
          className="pointer-events-auto self-end my-2 w-full max-w-md max-h-44 overflow-y-auto custom-scroll game-surface rounded-lg p-3 space-y-2 text-xs"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-white/60 pb-1 border-b border-white/10">
            <span>Conversation History ({messages.length})</span>
            <button
              type="button"
              onClick={() => onToggleOfflineDialogue(!settings.offlineDialogueOnly)}
              className="text-[#f3b444] hover:underline cursor-pointer"
            >
              {settings.offlineDialogueOnly ? 'Allow Cloud Assist' : 'Force Local Offline'}
            </button>
          </div>
          <div className="space-y-2">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'player' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[10px] text-white/45 mb-0.5">
                  {m.role === 'player' ? 'Juma' : npc.name}
                  {m.source === 'offline' ? ' · Offline' : m.source === 'gemini' ? ' · Cloud' : ''}
                </span>
                <p
                  className={`max-w-[85%] rounded-md px-2.5 py-1.5 leading-snug ${
                    m.role === 'player'
                      ? 'bg-[#e59a24]/20 text-[#f7e7c4]'
                      : 'bg-white/8 text-[#f4f1ea]'
                  }`}
                >
                  {m.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Cinematic Subtitle + Optional Narrative Choices + Quick Replies + Freeform Input */}
      <div className="pointer-events-auto mx-auto w-full max-w-3xl game-surface rounded-xl p-2.5 sm:p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {loading ? (
              <p className="text-sm sm:text-base text-white/65 italic">
                {npc.name} is thinking...
              </p>
            ) : (
              <p className="text-sm sm:text-base font-medium text-[#f9f6ef] leading-relaxed">
                “{latestNpcMsg?.text || npc.greeting}”
              </p>
            )}
          </div>
          {latestNpcMsg && !loading && (
            <div className="shrink-0 flex items-center gap-1.5">
              {(speaking || voicePaused) && (
                <button
                  type="button"
                  onClick={handleTogglePauseVoice}
                  title={voicePaused ? 'Resume voice' : 'Pause voice'}
                  className="flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-white/85 hover:bg-white/10 cursor-pointer"
                >
                  {voicePaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={handleReplayVoice}
                title={speaking ? 'Stop voice' : 'Play voice'}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  speaking
                    ? 'border-[#e59a24] bg-[#e59a24]/20 text-[#f7c85c]'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{speaking ? 'Stop' : 'Speak'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Narrative player choices shown only when genuinely prompted */}
        {afiChoices && afiChoices.length > 0 && !loading && (
          <div className="mt-2.5 flex flex-wrap gap-2 border-t border-white/10 pt-2">
            {afiChoices.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => void handleSend(ch.playerText)}
                className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 cursor-pointer"
              >
                {ch.label}
              </button>
            ))}
          </div>
        )}

        {(!isOnline || effectiveProviderMode === 'local-only') && (
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-amber-300/90">
            <span className="flex items-center gap-1.5">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              {afiActive
                ? 'AFI Local Intelligence active — running 100% offline with zero Gemini API dependency.'
                : !isOnline
                ? 'Internet offline — using built-in local responses.'
                : 'Offline dialogue mode active — zero cloud API calls.'}
            </span>
          </div>
        )}

        {canUseGemini && !effectivelyMuted && voiceQuotaNotice && !apiError && (
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300/90">
            <VolumeX className="h-3.5 w-3.5 shrink-0" />
            <span>{voiceQuotaNotice}</span>
          </div>
        )}

        {apiError && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-400/35 bg-red-950/60 px-3 py-1.5 text-xs text-red-200">
            <span>{apiError}</span>
            {pendingOfflineText && (
              <button
                type="button"
                onClick={handleUseOfflineFallback}
                className="rounded bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25 cursor-pointer"
              >
                Reply with offline line
              </button>
            )}
          </div>
        )}

        {/* Trilingual Quick Reply Buttons (English · Kiswahili · Sheng) */}
        <div className="no-scrollbar mt-2 sm:mt-3 flex flex-nowrap overflow-x-auto md:flex-wrap gap-1.5">
          {npc.quickPrompts.map((qp) => (
            <button
              key={qp.label}
              type="button"
              disabled={loading}
              onClick={() => void handleSend(qp.playerText)}
              className="shrink-0 rounded-lg border border-white/15 bg-white/6 px-2.5 py-1 sm:py-1.5 text-xs text-white/90 hover:border-[#e59a24]/70 hover:bg-[#e59a24]/15 transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {qp.label}
            </button>
          ))}
        </div>

        {/* Freeform Player Input */}
        <form
          className="mt-2.5 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend(input);
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={320}
            placeholder="Say something in English, Kiswahili, or Sheng..."
            className="h-10 flex-1 min-w-0 rounded-lg border border-white/15 bg-black/50 px-3 text-sm text-white placeholder:text-white/40 focus:border-[#e59a24] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-[#e59a24] px-4 text-xs font-semibold text-[#0d1117] hover:bg-[#f3b444] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};

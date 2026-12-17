import React, { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import {
  VoiceService,
  type VoiceDiagnosticsSnapshot,
  type VoicePlaybackResult,
} from '../../services/VoiceService';

interface AfiVoiceDiagnosticsCardProps {
  compact?: boolean;
  allowCloud?: boolean;
}

function formatProviderLabel(provider: VoiceDiagnosticsSnapshot['activeProvider']): string {
  switch (provider) {
    case 'cache':
      return 'Cached Audio';
    case 'browser-tts':
      return 'Device Speech';
    case 'gemini-cloud':
      return 'Gemini Cloud';
    case 'subtitle-fallback':
      return 'Subtitle Fallback';
    default:
      return 'None';
  }
}

export const AfiVoiceDiagnosticsCard: React.FC<AfiVoiceDiagnosticsCardProps> = ({
  compact = false,
  allowCloud = false,
}) => {
  const [diag, setDiag] = useState<VoiceDiagnosticsSnapshot>(() =>
    VoiceService.getDiagnostics()
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<VoicePlaybackResult | null>(null);

  useEffect(() => {
    void VoiceService.refreshCacheCount();
    return VoiceService.subscribeDiagnostics(setDiag);
  }, []);

  const handleTestPlayback = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await VoiceService.runDiagnosticsPlaybackTest(allowCloud);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className={compact ? 'rounded-lg border border-white/10 bg-black/30 p-3 space-y-2 text-[11px]' : 'border-t border-white/10 pt-2'}>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#f3b444]">
        <span className="whitespace-nowrap">AFI Voice Diagnostics</span>
        <span className="text-white/60 whitespace-nowrap truncate">
          {formatProviderLabel(diag.activeProvider)} · {diag.playbackStatus}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono-num">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Provider</span>
          <span className="text-right whitespace-nowrap text-white">
            {formatProviderLabel(diag.activeProvider)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Speech API</span>
          <span className="text-right whitespace-nowrap text-white">
            {diag.speechSynthesisSupported ? `Yes (${diag.browserVoicesCount})` : 'Unsupported'}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">AudioCtx</span>
          <span
            className={`text-right whitespace-nowrap ${
              diag.audioUnlocked ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            {diag.audioContextState}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">TTS Gen</span>
          <span className="text-right whitespace-nowrap text-white">{diag.generationStatus}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Decode</span>
          <span className="text-right whitespace-nowrap text-white truncate">
            {diag.decodingStatus}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Playback</span>
          <span
            className={`text-right whitespace-nowrap ${
              diag.playbackStatus === 'playing'
                ? 'text-emerald-400'
                : diag.playbackStatus === 'error'
                ? 'text-red-300'
                : 'text-white'
            }`}
          >
            {diag.playbackStatus}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Cached Clips</span>
          <span className="text-right whitespace-nowrap text-white">
            {diag.cachedClipCount}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Offline Voice</span>
          <span
            className={`text-right whitespace-nowrap ${
              diag.offlineVoiceReady ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            {diag.offlineVoiceReady ? `Ready (${diag.offlineBrowserVoicesCount})` : 'Not Ready'}
          </span>
        </div>
      </div>

      <div className="mt-1.5 space-y-0.5 text-[10px] text-white/60">
        {diag.lastSpokenSpeaker && (
          <div className="truncate">
            Speaker:{' '}
            <span className="text-white/90">
              {diag.lastSpokenSpeaker} ({diag.lastCharacterGender || 'neutral'})
            </span>
          </div>
        )}
        {diag.lastRequestedVoiceProfile && (
          <div className="truncate" title={diag.lastRequestedVoiceProfile}>
            Profile: <span className="text-white/85">{diag.lastRequestedVoiceProfile}</span>
          </div>
        )}
        {diag.lastSelectedOsVoice && (
          <div className="truncate">
            OS Voice:{' '}
            <span className="text-white/90">
              {diag.lastSelectedOsVoice} ({diag.lastSelectedOsLang || '?'}) · pool {diag.lastVoicePoolCount}
              {diag.sharedFallbackVoice ? ' [shared]' : ' [distinct]'}
            </span>
          </div>
        )}
        {diag.lastSpokenFormat && (
          <div className="truncate">
            Format: <span className="text-white/85">{diag.lastSpokenFormat}</span>
          </div>
        )}
        {diag.fallbackReason && (
          <div className="text-sky-200/85 break-words">
            Fallback: {diag.fallbackReason}
          </div>
        )}
        <div className="truncate" title={diag.offlineVoiceReason}>
          Offline Detail: <span className="text-white/80">{diag.offlineVoiceReason}</span>
        </div>
        {diag.lastError && (
          <div className="text-amber-300 break-words">
            Last Error: {diag.lastError}
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void handleTestPlayback()}
          disabled={testing}
          className="flex-1 flex items-center justify-center gap-1.5 rounded bg-[#e59a24]/20 hover:bg-[#e59a24]/30 border border-[#e59a24]/50 px-2.5 py-1.5 text-[11px] font-semibold text-[#f3b444] disabled:opacity-50 cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>{testing ? 'Testing Voice...' : 'Test Voice Playback'}</span>
        </button>

        {diag.playbackStatus === 'playing' && (
          <button
            type="button"
            onClick={() => VoiceService.stop()}
            aria-label="Stop voice test"
            className="flex items-center justify-center gap-1 rounded bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
          >
            <Square className="h-3 w-3" />
            <span>Stop</span>
          </button>
        )}
      </div>

      {testResult && (
        <div
          className={`mt-1.5 rounded px-2 py-1 text-[10px] ${
            testResult.played
              ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-200'
              : 'bg-amber-500/15 border border-amber-400/35 text-amber-200'
          }`}
        >
          {testResult.played
            ? `Audible playback started via ${formatProviderLabel(testResult.source)}${
                testResult.formatNote ? ` (${testResult.formatNote})` : ''
              }.`
            : `No audio started (${formatProviderLabel(testResult.source)}): ${
                testResult.error || 'Unavailable on this browser/device.'
              }`}
        </div>
      )}
    </div>
  );
};

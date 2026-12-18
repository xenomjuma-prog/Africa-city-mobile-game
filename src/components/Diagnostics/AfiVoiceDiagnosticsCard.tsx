import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Download,
  HardDrive,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import { AVECore } from '../../ave/AVECore';
import { AVEModelManager } from '../../ave/AVEModelManager';
import { listAVEModels } from '../../ave/AVEVoiceRegistry';
import type {
  AVEDiagnosticsSnapshot,
  AVEModelDownloadProgress,
  AVEVoiceModelId,
} from '../../ave/types/AVEVoiceTypes';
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
    case 'ave-neural':
      return 'AVE Neural (Offline)';
    case 'cache':
      return 'Cached Audio';
    case 'browser-tts':
      return 'Device Speech Fallback';
    case 'gemini-cloud':
      return 'Gemini Cloud';
    case 'subtitle-fallback':
      return 'Subtitle Fallback';
    default:
      return 'None';
  }
}

function formatAveEngineLabel(engine: AVEDiagnosticsSnapshot['activeVoiceEngine']): string {
  switch (engine) {
    case 'ave-piper-wasm':
      return 'AVE Piper WASM (Neural)';
    case 'cached-audio':
      return 'IndexedDB Cached WAV';
    case 'browser-tts':
      return 'Browser/Android OS Fallback';
    case 'gemini-cloud':
      return 'Gemini Cloud Fallback';
    case 'subtitle-fallback':
      return 'Subtitles Only Fallback';
    default:
      return 'Idle';
  }
}

function getAssignedRoleLabel(modelId: AVEVoiceModelId): string {
  switch (modelId) {
    case 'en_US-joe-medium':
      return 'Juma (Male)';
    case 'en_US-john-medium':
      return 'Malik (Male)';
    case 'en_GB-cori-medium':
      return 'Nadia (Female)';
    case 'sw_CD-lanfrica-medium':
      return 'Experimental sw_CD (DRC)';
  }
}

export const AfiVoiceDiagnosticsCard: React.FC<AfiVoiceDiagnosticsCardProps> = ({
  compact = false,
  allowCloud = false,
}) => {
  const [diag, setDiag] = useState<VoiceDiagnosticsSnapshot>(() =>
    VoiceService.getDiagnostics()
  );
  const [aveDiag, setAveDiag] = useState<AVEDiagnosticsSnapshot>(() =>
    AVECore.getDiagnostics()
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<VoicePlaybackResult | null>(null);
  const [activeProgress, setActiveProgress] = useState<AVEModelDownloadProgress | null>(null);
  const [compareStatus, setCompareStatus] = useState<string | null>(null);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);

  useEffect(() => {
    void VoiceService.refreshCacheCount();
    const unsubVoice = VoiceService.subscribeDiagnostics(setDiag);
    const unsubAve = AVECore.subscribeDiagnostics(setAveDiag);
    return () => {
      unsubVoice();
      unsubAve();
    };
  }, []);

  const handleTestPlayback = async () => {
    setTesting(true);
    setTestResult(null);
    setCompareStatus(null);
    try {
      const res = await VoiceService.runDiagnosticsPlaybackTest(allowCloud);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const handleTestCharacter = async (charId: 'juma' | 'malik' | 'nadia') => {
    setTesting(true);
    setTestResult(null);
    setCompareStatus(null);
    try {
      const res = await VoiceService.runAveCharacterTest(charId, allowCloud);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const handleCompareAllThree = () => {
    setTestResult(null);
    setTesting(true);
    setCompareStatus('Starting sequential comparison: Juma -> Malik -> Nadia...');
    VoiceService.runAveComparisonSequence(allowCloud, (step) => {
      if (step.done) {
        setTesting(false);
        setCompareStatus('Completed Juma -> Malik -> Nadia playback comparison.');
      } else {
        setCompareStatus(
          `Speaking [${step.displayName}] via ${
            step.provider ? formatProviderLabel(step.provider) : '...'
          }: "${step.text}"`
        );
      }
    });
  };

  const handleDownloadModel = async (modelId: AVEVoiceModelId) => {
    setDownloadErr(null);
    try {
      await AVEModelManager.downloadModel(modelId, (p) => {
        setActiveProgress(p);
      });
      setActiveProgress(null);
      await VoiceService.refreshCacheCount();
    } catch (err) {
      setActiveProgress(null);
      const isAbort = (err as Error)?.name === 'AbortError';
      if (!isAbort) {
        setDownloadErr(err instanceof Error ? err.message : 'Download interrupted.');
      }
    }
  };

  const handleDeleteModel = async (modelId: AVEVoiceModelId) => {
    setDownloadErr(null);
    if (aveDiag.activeLoadedModelId === modelId) {
      await AVECore.unloadActiveModel();
    }
    await AVEModelManager.deleteModel(modelId);
    await VoiceService.refreshCacheCount();
  };

  const models = listAVEModels();
  const availMb =
    aveDiag.storageInfo.availableBytes !== null
      ? `${(aveDiag.storageInfo.availableBytes / (1024 * 1024)).toFixed(0)} MB free`
      : 'Storage check OK';

  return (
    <div
      className={
        compact
          ? 'rounded-lg border border-white/10 bg-black/30 p-3 space-y-2.5 text-[11px]'
          : 'border-t border-white/10 pt-2 space-y-2'
      }
    >
      {/* Existing AFI / Audio Pipeline Readout */}
      <div className="mb-1 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#f3b444]">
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
          <span className="text-white/55 shrink-0 whitespace-nowrap">TTS Gen / Decode</span>
          <span className="text-right whitespace-nowrap text-white">
            {diag.generationStatus} / {diag.decodingStatus}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Cached Clips</span>
          <span className="text-right whitespace-nowrap text-white">{diag.cachedClipCount}</span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Offline Ready</span>
          <span
            className={`text-right whitespace-nowrap ${
              diag.offlineVoiceReady ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            {diag.offlineVoiceReady ? 'Ready' : 'Not Ready'}
          </span>
        </div>
      </div>

      {/* Dedicated AVE — Africa Voice Engine Section */}
      <div className="rounded-lg border border-sky-400/25 bg-[#0b1320]/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-sky-300">
            <Cpu className="h-3.5 w-3.5" />
            <span>AVE · Africa Voice Engine (Phase 1)</span>
          </div>
          <span className="text-[10px] text-white/65 font-mono-num">{availMb}</span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10.5px] font-mono-num">
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Active Engine</span>
            <span className="text-right text-sky-200 truncate">
              {formatAveEngineLabel(aveDiag.activeVoiceEngine)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Character</span>
            <span className="text-right text-white truncate">
              {aveDiag.selectedCharacter || '—'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Model</span>
            <span className="text-right text-white truncate">
              {aveDiag.selectedModel || '—'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Language</span>
            <span className="text-right text-white truncate">
              {aveDiag.selectedLanguage || '—'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Model Load</span>
            <span
              className={`text-right ${
                aveDiag.modelLoadStatus === 'ready'
                  ? 'text-emerald-300'
                  : aveDiag.modelLoadStatus === 'loading'
                  ? 'text-amber-300'
                  : 'text-white/80'
              }`}
            >
              {aveDiag.modelLoadStatus}
              {aveDiag.modelLoadLatencyMs !== null ? ` (${aveDiag.modelLoadLatencyMs}ms)` : ''}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Synth Latency</span>
            <span className="text-right text-white">
              {aveDiag.synthesisLatencyMs !== null ? `${aveDiag.synthesisLatencyMs}ms` : '—'}
              {aveDiag.audioDurationMs !== null ? ` / ${(aveDiag.audioDurationMs / 1000).toFixed(1)}s` : ''}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Playback</span>
            <span className="text-right text-white">{aveDiag.audioPlaybackStatus}</span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Heap / Mem</span>
            <span className="text-right text-white">
              {aveDiag.peakMemoryMb !== null ? `${aveDiag.peakMemoryMb} MB` : 'Unreported'}
              {aveDiag.lowMemoryMode ? ' (LowRAM)' : ''}
            </span>
          </div>
        </div>

        {aveDiag.activeLoadedModelId && (
          <div className="flex items-center justify-between gap-2 rounded bg-white/5 px-2 py-1 text-[10px]">
            <span className="text-emerald-300 truncate">
              Loaded in Worker RAM: {aveDiag.activeLoadedModelId}
            </span>
            <button
              type="button"
              onClick={() => void AVECore.unloadActiveModel()}
              className="rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 text-[10px] text-white cursor-pointer shrink-0"
            >
              Unload Model
            </button>
          </div>
        )}

        {aveDiag.lastLimitationWarning && (
          <div className="rounded bg-amber-500/10 border border-amber-400/25 px-2 py-1 text-[10px] text-amber-200 leading-snug">
            Note: {aveDiag.lastLimitationWarning}
          </div>
        )}
        {aveDiag.fallbackReason && (
          <div className="text-[10px] text-sky-200/85 break-words">
            Fallback Reason: {aveDiag.fallbackReason}
          </div>
        )}
        {downloadErr && (
          <div className="rounded bg-red-500/15 border border-red-400/30 px-2 py-1 text-[10px] text-red-200 break-words">
            {downloadErr}
          </div>
        )}
        {activeProgress && (
          <div className="rounded bg-sky-500/10 border border-sky-400/25 px-2 py-1 text-[10px] text-sky-200 space-y-1">
            <div className="flex justify-between">
              <span className="truncate">{activeProgress.message}</span>
              <span className="font-mono-num shrink-0">{activeProgress.percent}%</span>
            </div>
            <div className="h-1 w-full rounded bg-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all"
                style={{ width: `${activeProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* User-Controlled Model Downloads */}
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/65">
            <HardDrive className="h-3 w-3" />
            <span>Offline Neural Models (IndexedDB · Excluded from PWA Precache)</span>
          </div>

          {models.map((m) => {
            const st = aveDiag.modelDownloadStatus[m.modelId];
            const sizeMb = (m.onnxBytes / (1024 * 1024)).toFixed(1);
            const busyDownloading = st?.status === 'downloading' || st?.status === 'verifying';
            return (
              <div
                key={m.modelId}
                className="rounded border border-white/10 bg-black/35 px-2 py-1.5 text-[10px] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {getAssignedRoleLabel(m.modelId)} · {m.displayName}
                    </div>
                    <div className="text-[9.5px] text-white/55 truncate">
                      {sizeMb} MB · {m.license.label}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {st?.status === 'installed' ? (
                      <>
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] text-emerald-200">
                          <ShieldCheck className="h-3 w-3" />
                          Ready
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteModel(m.modelId)}
                          title="Delete cached model"
                          className="rounded bg-white/10 hover:bg-red-500/30 p-1 text-white/75 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    ) : busyDownloading ? (
                      <button
                        type="button"
                        onClick={() => AVEModelManager.cancelDownload(m.modelId)}
                        className="inline-flex items-center gap-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 px-1.5 py-0.5 text-[9.5px] text-amber-200 cursor-pointer"
                      >
                        <XCircle className="h-3 w-3" />
                        Pause ({st.progressPercent}%)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDownloadModel(m.modelId)}
                        className="inline-flex items-center gap-1 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 px-2 py-0.5 text-[9.5px] font-semibold text-sky-200 cursor-pointer"
                      >
                        {st?.status === 'interrupted' ? (
                          <RotateCcw className="h-3 w-3" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        {st?.status === 'interrupted' ? `Resume (${st.progressPercent}%)` : `Download`}
                      </button>
                    )}
                  </div>
                </div>
                {m.experimental && (
                  <div className="text-[9.5px] text-amber-200/80 leading-tight">
                    Congolese Swahili (sw_CD) evaluation model — not Kenyan-trained.
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Audition Controls for Juma, Malik, Nadia */}
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <div className="grid grid-cols-3 gap-1.5">
            {(['juma', 'malik', 'nadia'] as const).map((charId) => (
              <button
                key={charId}
                type="button"
                onClick={() => void handleTestCharacter(charId)}
                className="flex items-center justify-center gap-1 rounded bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-1 text-[10px] font-semibold text-white capitalize cursor-pointer"
              >
                <Play className="h-3 w-3 text-[#f3b444]" />
                <span>{charId}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCompareAllThree}
            className="w-full flex items-center justify-center gap-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 px-2.5 py-1.5 text-[10.5px] font-semibold text-sky-200 cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Play Consecutively: Juma → Malik → Nadia</span>
          </button>

          {compareStatus && (
            <div className="rounded bg-black/45 border border-sky-400/25 px-2 py-1 text-[10px] text-sky-100 leading-snug">
              {compareStatus}
            </div>
          )}
        </div>
      </div>

      {/* General Voice Playback Test */}
      <div className="mt-1.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => void handleTestPlayback()}
          disabled={testing}
          className="flex-1 flex items-center justify-center gap-1.5 rounded bg-[#e59a24]/20 hover:bg-[#e59a24]/30 border border-[#e59a24]/50 px-2.5 py-1.5 text-[11px] font-semibold text-[#f3b444] disabled:opacity-50 cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>{testing ? 'Testing Voice...' : 'Test Quick Playback'}</span>
        </button>

        {(diag.playbackStatus === 'playing' || testing) && (
          <button
            type="button"
            onClick={() => {
              VoiceService.stop();
              setTesting(false);
            }}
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

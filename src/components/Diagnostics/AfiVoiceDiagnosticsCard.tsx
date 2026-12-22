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
import {
  AVE_MAIN_CHARACTER_IDS,
  getAVEModelSpec,
  listAVECharacterBindings,
} from '../../ave/AVEVoiceRegistry';
import {
  NANO_SW_TOTAL_BYTES,
  NanoSwahiliModelManager,
  type NanoSwDownloadProgress,
  type NanoSwStatusSummary,
} from '../../ave/swahili/NanoSwahiliModelManager';
import {
  AVE_EMOTION_CATEGORIES,
  type AVEEmotionCategory,
} from '../../ave/expression/AVEExpressionTypes';
import type {
  AVEDiagnosticsSnapshot,
  AVEMainCharacterId,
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
      return 'AVE Piper WASM (English)';
    case 'ave-nano-swahili-wasm':
      return 'AVE Nano Swahili WASM (Baraka/Zawadi)';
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
  const [swStatusSummary, setSwStatusSummary] = useState<NanoSwStatusSummary>(() =>
    NanoSwahiliModelManager.getStatus()
  );
  const [swProgress, setSwProgress] = useState<NanoSwDownloadProgress | null>(null);
  const [swAuditionSpeaker, setSwAuditionSpeaker] = useState<AVEMainCharacterId>('juma');
  const [emoAudition, setEmoAudition] = useState<AVEEmotionCategory>('reassuring');
  const [compareStatus, setCompareStatus] = useState<string | null>(null);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);

  useEffect(() => {
    void VoiceService.refreshCacheCount();
    const unsubVoice = VoiceService.subscribeDiagnostics(setDiag);
    const unsubAve = AVECore.subscribeDiagnostics(setAveDiag);
    const unsubSw = NanoSwahiliModelManager.subscribe(setSwStatusSummary);
    return () => {
      unsubVoice();
      unsubAve();
      unsubSw();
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

  const handleVerifyAudibility = async () => {
    setTesting(true);
    setTestResult(null);
    setCompareStatus('Verifying actual audible playback start → completion...');
    try {
      const res = await VoiceService.runAudibilityVerificationTest(swAuditionSpeaker, allowCloud);
      setTestResult(res);
      setCompareStatus(
        res.played && res.ended
          ? `Verified start → end playback via ${res.playbackBackend || res.source} (gain ${
              res.effectiveGain?.toFixed(2) ?? '—'
            }, norm ${res.normalizationGain?.toFixed(2) ?? '—'}×, peak ${
              res.peakDb ?? '—'
            } dBFS).`
          : `Playback verification incomplete: ${res.error || 'Did not finish playback.'}`
      );
    } finally {
      setTesting(false);
    }
  };

  const handleTestCharacter = async (charId: AVEMainCharacterId) => {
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

  const handleCompareSequence = (
    chars: readonly AVEMainCharacterId[],
    label: string
  ) => {
    setTestResult(null);
    setTesting(true);
    setCompareStatus(`Starting sequential comparison: ${label}...`);
    VoiceService.runAveComparisonSequence(
      allowCloud,
      (step) => {
        if (step.done) {
          setTesting(false);
          setCompareStatus(`Completed consecutive playback: ${label}.`);
        } else {
          setCompareStatus(
            `Speaking [${step.displayName}] via ${
              step.provider ? formatProviderLabel(step.provider) : '...'
            }: "${step.text}"`
          );
        }
      },
      chars
    );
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

  const handleDeleteAllModels = async () => {
    setDownloadErr(null);
    await AVECore.unloadActiveModel();
    await AVEModelManager.deleteAllModels();
    await VoiceService.refreshCacheCount();
  };

  const handleDownloadNanoSwahili = async () => {
    setDownloadErr(null);
    try {
      await NanoSwahiliModelManager.download((p) => {
        setSwProgress(p);
      });
      setSwProgress(null);
    } catch (err) {
      setSwProgress(null);
      const isAbort = (err as Error)?.name === 'AbortError';
      if (!isAbort) {
        setDownloadErr(err instanceof Error ? err.message : 'Swahili pack download interrupted.');
      }
    }
  };

  const handleDeleteNanoSwahili = async () => {
    setDownloadErr(null);
    await AVECore.unloadSwahiliModel();
    await NanoSwahiliModelManager.deleteModel();
  };

  const handleLanguageSample = async (kind: 'sw_ke' | 'sheng' | 'mixed_sw' | 'mixed_sheng') => {
    setTesting(true);
    setTestResult(null);
    setCompareStatus(null);
    try {
      const res = await VoiceService.runAveLanguageSampleTest(kind, swAuditionSpeaker, allowCloud);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const handleEmotionSample = async () => {
    setTesting(true);
    setTestResult(null);
    setCompareStatus(null);
    try {
      const res = await VoiceService.runAveEmotionSampleTest(
        swAuditionSpeaker,
        emoAudition,
        allowCloud
      );
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const characterBindings = listAVECharacterBindings();
  const swModel = getAVEModelSpec('sw_CD-lanfrica-medium');
  const swStatus = aveDiag.modelDownloadStatus['sw_CD-lanfrica-medium'];
  const swDownloading = swStatus?.status === 'downloading' || swStatus?.status === 'verifying';
  const installedBytesMb = (aveDiag.totalInstalledBytes / (1024 * 1024)).toFixed(1);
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
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Playback Backend</span>
          <span className="text-right whitespace-nowrap text-sky-200">
            {diag.playbackBackend}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Buffer Duration</span>
          <span className="text-right whitespace-nowrap text-white">
            {diag.lastAudioDurationMs !== null ? `${(diag.lastAudioDurationMs / 1000).toFixed(2)}s` : '—'}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Effective Gain</span>
          <span className="text-right whitespace-nowrap text-white">
            {diag.effectiveGain.toFixed(2)} · norm {diag.normalizationGain.toFixed(2)}×
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-white/55 shrink-0 whitespace-nowrap">Signal (Pk/RMS)</span>
          <span
            className={`text-right whitespace-nowrap ${
              diag.speechSignalStatus === 'silent'
                ? 'text-red-300'
                : diag.speechSignalStatus === 'clipped'
                ? 'text-amber-300'
                : 'text-emerald-300'
            }`}
          >
            {diag.audioPeakDb !== null ? `${diag.audioPeakDb} / ${diag.audioRmsDb ?? '—'} dB` : '—'}
            {diag.speechSignalStatus !== 'none' ? ` (${diag.speechSignalStatus})` : ''}
          </span>
        </div>
      </div>

      {diag.playbackFailureReason && (
        <div className="rounded bg-red-500/15 border border-red-400/35 px-2 py-1 text-[10px] text-red-200 break-words">
          Playback Failure: {diag.playbackFailureReason}
        </div>
      )}

      {/* Dedicated AVE — Africa Voice Engine Section (Phase 2: 7 Main Characters) */}
      <div className="rounded-lg border border-sky-400/25 bg-[#0b1320]/70 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-sky-300">
            <Cpu className="h-3.5 w-3.5" />
            <span>AVE · Africa Voice Engine (Phase 4 · Expression & Timing)</span>
          </div>
          <span className="text-[10px] text-white/65 font-mono-num">
            {installedBytesMb} MB used · {availMb}
          </span>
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
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Lang Provider</span>
            <span className="text-right text-sky-200 truncate">
              {aveDiag.activeLanguageProvider}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Cache Hits</span>
            <span className="text-right text-emerald-300">{aveDiag.cacheHits}</span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Kenyan SW</span>
            <span className={`text-right ${aveDiag.kenyanSwahiliAvailable ? 'text-emerald-300' : 'text-amber-300'}`}>
              {aveDiag.kenyanSwahiliAvailable ? 'Installed' : 'Not Downloaded'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Active Voice</span>
            <span className="text-right text-white truncate">
              {aveDiag.activeVoiceLabel || '—'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Delivery Profile</span>
            <span className="text-right text-sky-100 truncate">
              {aveDiag.selectedDeliveryProfile || '—'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Emotion</span>
            <span className="text-right text-amber-200 uppercase truncate">
              {aveDiag.detectedEmotion || '—'}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Speed / Pause</span>
            <span className="text-right text-white truncate">
              {aveDiag.appliedSpeedScale !== null ? `${aveDiag.appliedSpeedScale.toFixed(2)}×` : '—'}
              {aveDiag.appliedSentencePauseMs !== null ? ` · ${aveDiag.appliedSentencePauseMs}ms` : ''}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-white/50">Turn Gap</span>
            <span className="text-right text-white truncate">
              {aveDiag.appliedTurnGapMs !== null ? `${aveDiag.appliedTurnGapMs}ms` : '—'}
            </span>
          </div>
        </div>

        <div className="rounded bg-white/5 px-2 py-1 text-[9.5px] text-white/75 space-y-0.5 leading-snug">
          <div>
            <span className="text-white/50">Emotion Reason: </span>
            {aveDiag.emotionReason || 'Waiting for next spoken line'}
          </div>
          <div>
            <span className="text-white/50">Sheng Routing: </span>
            {aveDiag.shengRoutingStatus}
          </div>
          <div>
            <span className="text-white/50">Last Played: </span>
            {aveDiag.lastSuccessfulPlaybackSummary
              ? `${aveDiag.lastSuccessfulPlaybackSummary} (${aveDiag.lastSuccessfulPlaybackAt ? new Date(aveDiag.lastSuccessfulPlaybackAt).toLocaleTimeString() : ''})`
              : 'None yet in this session'}
          </div>
          <div className="text-sky-200/80">
            {aveDiag.expressionLimitationNote ||
              'Delivery uses safe speed, punctuation-aware pauses, and turn-taking timing only — Piper and Nano Swahili models do not natively synthesize vocal emotion.'}
          </div>
          <div className="text-amber-200/75">
            Verification Scope: Automated Node/WASM tests verified; physical Tecno Spark 20 Pro+ playback check pending on device.
          </div>
        </div>

        {aveDiag.activeLoadedModelId && (
          <div className="flex items-center justify-between gap-2 rounded bg-white/5 px-2 py-1 text-[10px]">
            <span className="text-emerald-300 truncate">
              Single Session Active in Worker RAM: {aveDiag.activeLoadedModelId}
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

        {/* Per-Character Registry, Diagnostics & On-Demand Downloads (7 Main Cast) */}
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-white/65">
            <span className="flex items-center gap-1.5">
              <HardDrive className="h-3 w-3" />
              <span>7 Main Characters · On-Demand Offline Models</span>
            </span>
            {aveDiag.totalInstalledBytes > 0 && (
              <button
                type="button"
                onClick={() => void handleDeleteAllModels()}
                className="normal-case text-[9.5px] text-red-300/90 hover:text-red-200 underline cursor-pointer"
              >
                Free All Storage
              </button>
            )}
          </div>

          {characterBindings.map((b) => {
            const spec = getAVEModelSpec(b.modelId);
            const st = aveDiag.modelDownloadStatus[b.modelId];
            const cDiag = aveDiag.characterDiagnostics[b.characterId];
            const sizeMb = (spec.onnxBytes / (1024 * 1024)).toFixed(1);
            const busyDownloading = st?.status === 'downloading' || st?.status === 'verifying';
            return (
              <div
                key={b.characterId}
                className="rounded border border-white/10 bg-black/35 px-2 py-1.5 text-[10px] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-white truncate">
                      <span>{b.displayName}</span>
                      <span className="text-[9px] font-normal uppercase text-white/50">
                        {b.gender} · {b.speedScale.toFixed(2)}×
                      </span>
                      {b.protectedPhase1 && (
                        <span className="rounded bg-emerald-500/15 border border-emerald-400/30 px-1 py-0.2 text-[8.5px] text-emerald-200 font-normal">
                          Tested P1
                        </span>
                      )}
                    </div>
                    <div className="text-[9.5px] text-white/55 truncate">
                      {b.modelId} · {sizeMb} MB · {spec.license.label}
                    </div>
                    <div className="text-[9px] text-white/45 font-mono-num flex flex-wrap gap-x-2">
                      <span>Lang: {cDiag?.languageSupport || b.languageSupportLabel}</span>
                      <span>
                        Lat: {cDiag?.lastLatencyMs !== null && cDiag?.lastLatencyMs !== undefined ? `${cDiag.lastLatencyMs}ms` : '—'}
                      </span>
                      <span>Play: {cDiag?.lastPlaybackStatus || 'idle'}</span>
                      <span>
                        Mem: {cDiag?.lastMemoryMb !== null && cDiag?.lastMemoryMb !== undefined ? `${cDiag.lastMemoryMb}MB` : '—'}
                      </span>
                    </div>
                    {cDiag?.lastFallbackReason && (
                      <div className="text-[9px] text-amber-200/80 truncate">
                        Fallback: {cDiag.lastFallbackReason}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleTestCharacter(b.characterId)}
                      title={`Audition ${b.displayName}`}
                      className="rounded bg-white/10 hover:bg-white/20 p-1 text-[#f3b444] cursor-pointer"
                    >
                      <Play className="h-3 w-3" />
                    </button>
                    {st?.status === 'installed' ? (
                      <>
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] text-emerald-200">
                          <ShieldCheck className="h-3 w-3" />
                          Ready
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteModel(b.modelId)}
                          title="Delete cached model"
                          className="rounded bg-white/10 hover:bg-red-500/30 p-1 text-white/75 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    ) : busyDownloading ? (
                      <button
                        type="button"
                        onClick={() => AVEModelManager.cancelDownload(b.modelId)}
                        className="inline-flex items-center gap-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 px-1.5 py-0.5 text-[9.5px] text-amber-200 cursor-pointer"
                      >
                        <XCircle className="h-3 w-3" />
                        Pause ({st.progressPercent}%)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDownloadModel(b.modelId)}
                        className="inline-flex items-center gap-1 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/45 px-2 py-0.5 text-[9.5px] font-semibold text-sky-200 cursor-pointer"
                      >
                        {st?.status === 'interrupted' ? (
                          <RotateCcw className="h-3 w-3" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        {st?.status === 'interrupted' ? `Resume (${st.progressPercent}%)` : 'Download'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Phase 3: Dedicated Kenyan Kiswahili Provider (drmhse/nano-edge-tts-swahili-3M) */}
          <div className="rounded border border-emerald-400/30 bg-emerald-950/20 px-2 py-2 text-[10px] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-emerald-200 truncate">
                  Kenyan Kiswahili · nano-edge-tts-swahili-3M (Baraka & Zawadi)
                </div>
                <div className="text-[9.5px] text-white/60 truncate">
                  {(NANO_SW_TOTAL_BYTES / (1024 * 1024)).toFixed(1)} MB · 24 kHz mono · CC-BY-SA-4.0
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {swStatusSummary.status === 'installed' ? (
                  <>
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] text-emerald-200">
                      <ShieldCheck className="h-3 w-3" />
                      {aveDiag.swahiliLoaded ? 'Loaded' : 'Ready'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNanoSwahili()}
                      title="Delete Kenyan Swahili voice pack"
                      className="rounded bg-white/10 hover:bg-red-500/30 p-1 text-white/75 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                ) : swStatusSummary.status === 'downloading' || swStatusSummary.status === 'verifying' ? (
                  <button
                    type="button"
                    onClick={() => NanoSwahiliModelManager.cancelDownload()}
                    className="inline-flex items-center gap-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 px-1.5 py-0.5 text-[9.5px] text-amber-200 cursor-pointer"
                  >
                    <XCircle className="h-3 w-3" />
                    Pause ({swStatusSummary.progressPercent}%)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadNanoSwahili()}
                    className="inline-flex items-center gap-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/45 px-2 py-0.5 text-[9.5px] font-semibold text-emerald-200 cursor-pointer"
                  >
                    {swStatusSummary.status === 'interrupted' ? (
                      <RotateCcw className="h-3 w-3" />
                    ) : (
                      <Download className="h-3 w-3" />
                    )}
                    {swStatusSummary.status === 'interrupted'
                      ? `Resume (${swStatusSummary.progressPercent}%)`
                      : 'Download'}
                  </button>
                )}
              </div>
            </div>

            {swProgress && (
              <div className="rounded bg-black/35 px-2 py-1 text-[9.5px] text-emerald-100 space-y-1">
                <div className="flex justify-between">
                  <span className="truncate">{swProgress.message}</span>
                  <span className="font-mono-num shrink-0">{swProgress.percent}%</span>
                </div>
                <div className="h-1 w-full rounded bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${swProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="text-[9.5px] text-emerald-100/80 leading-tight">
              Male chars → Baraka · Female chars → Zawadi. Safe speed (0.75–1.35×) & punctuation pauses only — no emotion/style control.
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <select
                value={swAuditionSpeaker}
                onChange={(e) => setSwAuditionSpeaker(e.target.value as AVEMainCharacterId)}
                className="rounded bg-black/50 border border-white/15 px-1.5 py-0.5 text-[9.5px] text-white"
              >
                {characterBindings.map((cb) => (
                  <option key={cb.characterId} value={cb.characterId}>
                    {cb.displayName} ({cb.gender === 'female' ? 'Zawadi' : 'Baraka'})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleLanguageSample('sw_ke')}
                className="rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] text-emerald-100 cursor-pointer disabled:opacity-50"
              >
                Test Swahili
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleLanguageSample('sheng')}
                className="rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] text-emerald-100 cursor-pointer disabled:opacity-50"
              >
                Test Sheng
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleLanguageSample('mixed_sw')}
                className="rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 px-1.5 py-0.5 text-[9.5px] text-sky-100 cursor-pointer disabled:opacity-50"
              >
                Mixed EN/SW
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleLanguageSample('mixed_sheng')}
                className="rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 px-1.5 py-0.5 text-[9.5px] text-sky-100 cursor-pointer disabled:opacity-50"
              >
                Mixed EN/Sheng
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-0.5 border-t border-white/10">
              <span className="text-[9px] uppercase tracking-wider text-white/55">Emotion Preview</span>
              <select
                value={emoAudition}
                onChange={(e) => setEmoAudition(e.target.value as AVEEmotionCategory)}
                className="rounded bg-black/50 border border-white/15 px-1.5 py-0.5 text-[9.5px] text-white"
              >
                {AVE_EMOTION_CATEGORIES.map((emo) => (
                  <option key={emo} value={emo}>
                    {emo}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={testing}
                onClick={() => void handleEmotionSample()}
                className="rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 px-1.5 py-0.5 text-[9.5px] text-amber-100 cursor-pointer disabled:opacity-50"
              >
                Test Delivery
              </button>
            </div>
          </div>

          {/* Optional Experimental Swahili Evaluation Model */}
          <div className="rounded border border-amber-400/25 bg-amber-950/15 px-2 py-1.5 text-[10px] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-amber-200 truncate">
                  Experimental Swahili · {swModel.displayName}
                </div>
                <div className="text-[9.5px] text-white/55 truncate">
                  {(swModel.onnxBytes / (1024 * 1024)).toFixed(1)} MB · {swModel.license.label}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {swStatus?.status === 'installed' ? (
                  <>
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] text-emerald-200">
                      <ShieldCheck className="h-3 w-3" />
                      Ready
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteModel('sw_CD-lanfrica-medium')}
                      title="Delete experimental sw_CD model"
                      className="rounded bg-white/10 hover:bg-red-500/30 p-1 text-white/75 hover:text-white cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                ) : swDownloading ? (
                  <button
                    type="button"
                    onClick={() => AVEModelManager.cancelDownload('sw_CD-lanfrica-medium')}
                    className="inline-flex items-center gap-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 px-1.5 py-0.5 text-[9.5px] text-amber-200 cursor-pointer"
                  >
                    <XCircle className="h-3 w-3" />
                    Pause ({swStatus.progressPercent}%)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownloadModel('sw_CD-lanfrica-medium')}
                    className="inline-flex items-center gap-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 px-2 py-0.5 text-[9.5px] font-semibold text-amber-200 cursor-pointer"
                  >
                    {swStatus?.status === 'interrupted' ? (
                      <RotateCcw className="h-3 w-3" />
                    ) : (
                      <Download className="h-3 w-3" />
                    )}
                    {swStatus?.status === 'interrupted' ? `Resume (${swStatus.progressPercent}%)` : 'Download'}
                  </button>
                )}
              </div>
            </div>
            <div className="text-[9.5px] text-amber-200/80 leading-tight">
              Congolese Swahili (sw_CD, DRC) evaluation model only — no native Kenyan Kiswahili (sw-KE) Piper model is published yet.
            </div>
          </div>
        </div>

        {/* Consecutive Audition Controls */}
        <div className="space-y-1.5 pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() =>
              handleCompareSequence(
                AVE_MAIN_CHARACTER_IDS,
                'All 7 Voices (Juma → Malik → Nadia → Amina → Victor → Kito → Mama Zawadi)'
              )
            }
            className="w-full flex items-center justify-center gap-1.5 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 px-2.5 py-1.5 text-[10.5px] font-semibold text-sky-200 cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Play Consecutively: All 7 Main Voices</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleCompareSequence(['juma', 'malik', 'nadia'], 'Juma → Malik → Nadia (P1)')
              }
              className="rounded bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
            >
              Play P1 Trio (3)
            </button>
            <button
              type="button"
              onClick={() =>
                handleCompareSequence(['amina', 'victor', 'kito', 'mama_zawadi'], 'Amina → Victor → Kito → Mama Zawadi (New 4)')
              }
              className="rounded bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
            >
              Play New Cast (4)
            </button>
          </div>

          {compareStatus && (
            <div className="rounded bg-black/45 border border-sky-400/25 px-2 py-1 text-[10px] text-sky-100 leading-snug">
              {compareStatus}
            </div>
          )}
        </div>
      </div>

      {/* General Voice Playback Test */}
      <div className="mt-1.5 flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => void handleTestPlayback()}
          disabled={testing}
          className="flex-1 min-w-[130px] flex items-center justify-center gap-1.5 rounded bg-[#e59a24]/20 hover:bg-[#e59a24]/30 border border-[#e59a24]/50 px-2.5 py-1.5 text-[11px] font-semibold text-[#f3b444] disabled:opacity-50 cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span>{testing ? 'Testing Voice...' : 'Test Quick Playback'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleVerifyAudibility()}
          disabled={testing}
          className="flex-1 min-w-[150px] flex items-center justify-center gap-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 disabled:opacity-50 cursor-pointer"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{testing ? 'Verifying...' : 'Verify Start→End Playback'}</span>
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

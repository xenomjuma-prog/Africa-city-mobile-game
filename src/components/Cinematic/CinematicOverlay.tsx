import React, { useEffect, useState } from 'react';
import { ChevronRight, FastForward, Scale, Volume2, VolumeX } from 'lucide-react';
import type { ActiveCinematicState, DecisionId } from '../../game/types';
import { VoiceService, type VoiceDiagnosticsSnapshot } from '../../services/VoiceService';

interface CinematicOverlayProps {
  state: ActiveCinematicState;
  onAdvance: () => void;
  onSkip: () => void;
  onChooseDecision: (decisionId: DecisionId, optionId: string) => void;
  onContinueAfterDecision: () => void;
}

export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({
  state,
  onAdvance,
  onSkip,
  onChooseDecision,
  onContinueAfterDecision,
}) => {
  const { cutscene, shots, shotIndex, awaitingDecision, followupLine } = state;
  const shot = shots[shotIndex] || shots[0];
  const [voiceDiag, setVoiceDiag] = useState<VoiceDiagnosticsSnapshot>(() =>
    VoiceService.getDiagnostics()
  );

  useEffect(() => {
    return VoiceService.subscribeDiagnostics(setVoiceDiag);
  }, []);

  const showFallbackNotice =
    !awaitingDecision &&
    voiceDiag.activeProvider === 'subtitle-fallback' &&
    Boolean(voiceDiag.lastError);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-auto select-none"
      role="dialog"
      aria-label={cutscene.title}
    >
      {/* Top 2.35:1 widescreen letterbox bar */}
      <div
        className="w-full bg-[#06080c]/92 border-b border-white/10 px-4 sm:px-8 flex items-center justify-between gap-3"
        style={{
          paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
          paddingBottom: '0.65rem',
        }}
      >
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.22em] text-amber-400/90 font-semibold truncate">
            {cutscene.kicker || 'Story Scene'} · {cutscene.title}
          </div>
          <div className="flex items-center gap-1 mt-1">
            {shots.map((s, idx) => (
              <div
                key={s.id}
                className="h-[2px] w-4 sm:w-7 transition-colors duration-300"
                style={{
                  backgroundColor:
                    idx < shotIndex
                      ? '#e59a24'
                      : idx === shotIndex
                      ? '#f8f5ec'
                      : 'rgba(255,255,255,0.2)',
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!awaitingDecision && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded bg-white/5 px-2.5 py-1 text-[11px] text-white/75"
              title={voiceDiag.lastError || 'Cinematic voice & subtitles'}
            >
              {voiceDiag.activeProvider === 'subtitle-fallback' ? (
                <VolumeX className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <Volume2
                  className={`h-3.5 w-3.5 ${
                    voiceDiag.playbackStatus === 'playing' ? 'text-emerald-400' : 'text-white/60'
                  }`}
                />
              )}
              <span>
                {voiceDiag.playbackStatus === 'playing'
                  ? voiceDiag.activeProvider === 'ave-neural'
                    ? 'AVE Neural'
                    : 'Speaking'
                  : voiceDiag.activeProvider === 'subtitle-fallback'
                  ? 'Subtitles'
                  : 'Narration'}
              </span>
            </span>
          )}

          {!awaitingDecision && (
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[40px] px-3.5 py-1.5 bg-white/10 hover:bg-white/20 active:bg-white/25 text-[#f4f1ea] text-xs font-semibold tracking-wider uppercase flex items-center gap-1.5 rounded transition-colors cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>{cutscene.decisionId && !followupLine ? 'Skip to Choice' : 'Skip'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Center widescreen viewport area: Title card OR Branching Decision panel */}
      <div className="flex-1 flex items-center justify-center px-4 py-3 overflow-y-auto">
        {awaitingDecision ? (
          <div className="w-full max-w-2xl bg-[#0b0f16]/95 border border-amber-400/35 rounded-lg p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-[0.2em]">
              <Scale className="w-4 h-4 shrink-0" />
              <span>{awaitingDecision.title}</span>
            </div>
            <p className="mt-2.5 text-sm sm:text-base text-[#f4f1ea] leading-relaxed">
              {awaitingDecision.prompt}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              {awaitingDecision.stakes}
            </p>

            <div className="mt-4 grid gap-2.5">
              {awaitingDecision.options.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChooseDecision(awaitingDecision.id, opt.id)}
                  className="group w-full text-left min-h-[54px] p-3.5 sm:p-4 rounded bg-[#131924] hover:bg-[#1a2230] active:bg-[#222c3d] border border-white/15 hover:border-amber-400/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-amber-400 font-bold">
                          0{idx + 1}
                        </span>
                        <span className="font-semibold text-sm sm:text-base text-[#f8f5ec] group-hover:text-amber-300 transition-colors">
                          {opt.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-[13px] text-slate-300 leading-snug">
                        {opt.summary}
                      </p>
                      <p
                        className="mt-1.5 text-[11px] font-medium tracking-wide"
                        style={{ color: opt.accentColor }}
                      >
                        {opt.consequenceHint}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-300 shrink-0 mt-1" />
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-3 text-[11px] text-slate-400 text-right hidden sm:block">
              Press <span className="font-mono text-slate-200">1</span>–
              <span className="font-mono text-slate-200">{awaitingDecision.options.length}</span> or click to decide
            </div>
          </div>
        ) : shot?.titleCard && !followupLine ? (
          <div className="text-center max-w-2xl px-6 py-5 bg-[#06080c]/82 backdrop-blur-sm border border-white/15 rounded-lg shadow-2xl transition-opacity duration-300">
            <div className="text-[11px] sm:text-xs uppercase tracking-[0.3em] text-amber-400 font-semibold">
              {shot.titleCard.kicker}
            </div>
            <h1 className="mt-1.5 font-display text-3xl sm:text-5xl font-bold uppercase tracking-[0.05em] text-[#f8f5ec] leading-tight">
              {shot.titleCard.title}
            </h1>
            {shot.titleCard.subtitle && (
              <div className="mt-2 text-xs sm:text-sm tracking-[0.18em] uppercase text-slate-200 font-semibold">
                {shot.titleCard.subtitle}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Bottom 2.35:1 widescreen centered film subtitles */}
      <div
        className="w-full px-4 sm:px-8 flex flex-col items-center justify-end"
        style={{
          paddingTop: '0.5rem',
          paddingBottom: 'max(1.05rem, env(safe-area-inset-bottom))',
        }}
      >
        {awaitingDecision ? (
          <div className="rounded-lg bg-[#06080c]/88 backdrop-blur-md border border-white/10 px-4 py-2 text-center text-xs text-slate-300 tracking-wide">
            Permanent story decision · Shapes relationships, future dialogue, and the finale.
          </div>
        ) : followupLine ? (
          <div className="max-w-2xl w-full rounded-xl bg-[#06080c]/90 backdrop-blur-md border border-white/12 px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xl">
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="text-[11px] uppercase tracking-[0.18em] font-bold text-amber-400">
                {followupLine.speaker}
              </div>
              <p className="mt-1 text-sm sm:text-base font-medium text-[#f8f5ec] leading-snug">
                {followupLine.text}
              </p>
            </div>
            <button
              type="button"
              onClick={onContinueAfterDecision}
              className="min-h-[42px] px-5 py-2 bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-[#0b0f16] font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <span>Continue</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : shot?.text ? (
          <div
            key={shot.id}
            className="max-w-2xl w-full rounded-xl bg-[#06080c]/88 backdrop-blur-md border border-white/10 px-5 py-3.5 text-center shadow-2xl transition-opacity duration-300"
          >
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] uppercase tracking-[0.18em]">
              <span
                className="font-bold"
                style={{ color: shot.accentColor || '#f3b444' }}
              >
                {shot.speaker}
              </span>
              {shot.swahiliTag && (
                <span className="text-teal-300/90 italic normal-case tracking-normal">
                  · “{shot.swahiliTag}”
                </span>
              )}
              {shotIndex + 1 >= shots.length && cutscene.decisionId && (
                <button
                  type="button"
                  onClick={onAdvance}
                  className="ml-2 rounded bg-amber-500/20 border border-amber-400/50 px-2.5 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/35 cursor-pointer"
                >
                  Decide Now
                </button>
              )}
            </div>
            <p className="mt-1.5 text-sm sm:text-base font-medium text-[#f8f5ec] leading-snug line-clamp-3">
              {shot.text}
            </p>
            {showFallbackNotice && (
              <p className="mt-1.5 text-[11px] text-amber-300/85">
                Subtitles active · {voiceDiag.lastError}
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};


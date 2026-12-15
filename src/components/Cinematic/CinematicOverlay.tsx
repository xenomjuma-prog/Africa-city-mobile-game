import React from 'react';
import { ChevronRight, FastForward, Scale } from 'lucide-react';
import type { ActiveCinematicState, DecisionId } from '../../game/types';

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

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-auto select-none"
      role="dialog"
      aria-label={cutscene.title}
    >
      {/* Top 2.35:1 widescreen letterbox bar */}
      <div
        className="w-full bg-[#06080c] border-b border-white/10 px-4 sm:px-8 flex items-center justify-between"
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
                className="h-[2px] w-4 sm:w-7 transition-colors"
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
                        <span
                          className="font-semibold text-sm sm:text-base text-[#f8f5ec] group-hover:text-amber-300 transition-colors"
                        >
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
          <div className="text-center max-w-2xl px-6 py-5 bg-[#06080c]/80 border border-white/15 rounded-lg shadow-2xl">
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

      {/* Bottom 2.35:1 widescreen letterbox subtitle bar */}
      <div
        className="w-full bg-[#06080c] border-t border-white/10 px-4 sm:px-8"
        style={{
          paddingTop: '0.85rem',
          paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          {awaitingDecision ? (
            <div className="text-xs text-slate-400 tracking-wide">
              Permanent story decision · Shapes relationships, future dialogue, and the finale.
            </div>
          ) : followupLine ? (
            <>
              <div className="min-w-0 flex-1">
                <div className="text-xs uppercase tracking-[0.18em] font-bold text-amber-400">
                  {followupLine.speaker}
                </div>
                <p className="mt-1 text-sm sm:text-base text-[#f8f5ec] leading-relaxed">
                  “{followupLine.text}”
                </p>
              </div>
              <button
                type="button"
                onClick={onContinueAfterDecision}
                className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-[#0b0f16] font-bold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>Continue</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs uppercase tracking-[0.16em]">
                  <span
                    className="font-bold"
                    style={{ color: shot?.accentColor || '#f3b444' }}
                  >
                    {shot?.speaker}
                  </span>
                  {shot?.speakerRole && (
                    <span className="text-slate-400">· {shot.speakerRole}</span>
                  )}
                  {shot?.swahiliTag && (
                    <span className="text-teal-300/90 italic normal-case tracking-normal">
                      · “{shot.swahiliTag}”
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm sm:text-base text-[#f8f5ec] leading-relaxed">
                  {shot?.text}
                </p>
              </div>
              <button
                type="button"
                onClick={onAdvance}
                className="min-h-[44px] px-4 py-2 bg-white/12 hover:bg-white/22 active:bg-white/30 text-[#f8f5ec] font-semibold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-1 shrink-0 cursor-pointer"
              >
                <span>{shotIndex + 1 >= shots.length && cutscene.decisionId ? 'Decide' : 'Next'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

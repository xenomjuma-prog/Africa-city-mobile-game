import React from 'react';
import { ChevronRight, FastForward, MessageSquare, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import {
  MALIK_STAGE_C_CHOICE,
  type MalikChoiceOption,
  type MalikSceneBeat,
  type MalikSceneStage,
} from '../../game/story/MalikIndoorScene';

export interface ActiveMalikSceneState {
  stage: MalikSceneStage;
  beat: MalikSceneBeat | null;
  beatIndex: number;
  totalBeatsInStage: number;
  paused: boolean;
  awaitingChoice: boolean;
  isReplay: boolean;
  voiceActive: boolean;
}

interface MalikIndoorSceneOverlayProps {
  state: ActiveMalikSceneState;
  muted: boolean;
  onTogglePause: () => void;
  onNextBeat: () => void;
  onSkip: () => void;
  onChooseOption: (option: MalikChoiceOption) => void;
}

const STAGE_TITLES: Record<MalikSceneStage, string> = {
  stage_a: 'Part I · Catching Up at Station Café',
  stage_b: 'Part II · A Changed City',
  stage_c_choice: 'Part III · Ask Malik',
  stage_c_response: 'Part III · The Old Records',
  stage_d: 'Part IV · A Lead in Westgate',
};

export const MalikIndoorSceneOverlay: React.FC<MalikIndoorSceneOverlayProps> = ({
  state,
  muted,
  onTogglePause,
  onNextBeat,
  onSkip,
  onChooseOption,
}) => {
  const { stage, beat, beatIndex, totalBeatsInStage, paused, awaitingChoice, voiceActive } = state;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-auto select-none"
      role="dialog"
      aria-label="Conversation with Malik inside Central Station Café"
    >
      {/* Top letterbox bar */}
      <div
        className="w-full bg-[#06080c]/95 border-b border-white/10 px-4 sm:px-8 flex items-center justify-between gap-3"
        style={{
          paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
          paddingBottom: '0.65rem',
        }}
      >
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.2em] text-amber-400 font-semibold truncate">
            Central Station Café · {STAGE_TITLES[stage]}
          </div>
          {!awaitingChoice && totalBeatsInStage > 0 && (
            <div className="mt-1 flex items-center gap-1">
              {Array.from({ length: totalBeatsInStage }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[2px] w-4 sm:w-7 transition-colors"
                  style={{
                    backgroundColor:
                      idx < beatIndex
                        ? '#e59a24'
                        : idx === beatIndex
                        ? '#f8f5ec'
                        : 'rgba(255,255,255,0.2)',
                  }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="hidden sm:inline-flex items-center gap-1 rounded bg-white/5 px-2.5 py-1 text-[11px] text-white/70"
            title={muted ? 'Audio muted — subtitles active' : 'Subtitles & voice active'}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-amber-300" /> : <Volume2 className={`h-3.5 w-3.5 ${voiceActive ? 'text-emerald-400' : 'text-white/60'}`} />}
            <span>{muted ? 'Muted · Subtitles On' : voiceActive ? 'Speaking' : 'Dialogue'}</span>
          </span>

          {!awaitingChoice && (
            <button
              type="button"
              onClick={onTogglePause}
              className="min-h-[38px] px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#f4f1ea] flex items-center gap-1.5 cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSkip}
            className="min-h-[38px] px-3.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold uppercase tracking-wider text-[#f4f1ea] flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{stage === 'stage_a' || stage === 'stage_b' ? 'Skip to Question' : 'Skip Scene'}</span>
          </button>
        </div>
      </div>

      {/* Center Stage C Choice Gate */}
      <div className="flex-1 flex items-center justify-center px-4 py-3 overflow-y-auto">
        {awaitingChoice && (
          <div className="w-full max-w-xl rounded-xl border border-amber-400/40 bg-[#0b0f16]/94 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-amber-400">
              <MessageSquare className="h-4 w-4" />
              <span>Your Turn to Speak</span>
            </div>
            <p className="mt-2 text-sm sm:text-base text-[#f4f1ea] leading-relaxed">
              {MALIK_STAGE_C_CHOICE.prompt}
            </p>
            <p className="mt-1 text-xs text-slate-400">{MALIK_STAGE_C_CHOICE.hint}</p>

            <div className="mt-4 grid gap-2.5">
              {MALIK_STAGE_C_CHOICE.options.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChooseOption(opt)}
                  className="group w-full text-left rounded-lg border border-white/15 bg-[#141b27] hover:bg-[#1b2434] hover:border-amber-400/75 p-4 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-amber-400">
                          0{idx + 1}
                        </span>
                        <span className="text-sm sm:text-base font-semibold text-white group-hover:text-amber-300">
                          {opt.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{opt.subtext}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-amber-300 shrink-0" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Subtitle & Advance Bar (Always visible even when muted/offline) */}
      <div
        className="w-full bg-[#06080c]/95 border-t border-white/10 px-4 sm:px-8"
        style={{
          paddingTop: '0.85rem',
          paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          {awaitingChoice ? (
            <div className="text-xs text-slate-400 tracking-wide">
              Select a response above (or press 1–2) to ask Malik about your late father.
            </div>
          ) : beat ? (
            <>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs uppercase tracking-[0.16em]">
                  <span className="font-bold" style={{ color: beat.accentColor }}>
                    {beat.speakerName}
                  </span>
                  <span className="text-slate-400">· {beat.speakerRole}</span>
                  {beat.swahiliTag && (
                    <span className="text-teal-300/90 italic normal-case tracking-normal">
                      · “{beat.swahiliTag}”
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm sm:text-base text-[#f8f5ec] leading-relaxed">
                  “{beat.text}”
                </p>
              </div>
              <button
                type="button"
                onClick={onNextBeat}
                className="min-h-[42px] px-4 py-2 rounded bg-white/12 hover:bg-white/22 text-xs font-semibold uppercase tracking-wider text-[#f8f5ec] flex items-center justify-center gap-1 shrink-0 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

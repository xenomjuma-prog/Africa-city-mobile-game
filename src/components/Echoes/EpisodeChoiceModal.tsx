import React from 'react';
import { GitBranch, X } from 'lucide-react';
import type { EpisodeDef } from '../../game/story/EchoesBibleData';

interface EpisodeChoiceModalProps {
  episode: EpisodeDef;
  selectedOptionId?: string | null;
  onChoose: (optionId: string) => void;
  onClose: () => void;
}

export const EpisodeChoiceModal: React.FC<EpisodeChoiceModalProps> = ({
  episode,
  selectedOptionId,
  onChoose,
  onClose,
}) => {
  const choice = episode.keyChoice;
  if (!choice) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-amber-500/40 bg-[#111622] p-5 text-[#f4f1ea] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#f3b444]">
              <GitBranch className="h-3.5 w-3.5" />
              <span>
                {episode.code} · {episode.title}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-white mt-1">{choice.prompt}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Choice Modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/75 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {choice.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChoose(opt.id);
                  onClose();
                }}
                className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#f3b444] bg-amber-500/15'
                    : 'border-white/15 bg-white/[0.04] hover:border-amber-400/60 hover:bg-white/[0.08]'
                }`}
              >
                <div className="text-sm font-bold text-white">{opt.label}</div>
                <div className="text-xs text-white/65 mt-0.5">{opt.effectNote}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

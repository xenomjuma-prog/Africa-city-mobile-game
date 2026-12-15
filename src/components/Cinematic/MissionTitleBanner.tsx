import React from 'react';
import type { MissionTitleCard } from '../../game/types';

interface MissionTitleBannerProps {
  card: MissionTitleCard | null;
}

export const MissionTitleBanner: React.FC<MissionTitleBannerProps> = ({ card }) => {
  if (!card) return null;

  const accent =
    card.tone === 'complete'
      ? '#4ade80'
      : card.tone === 'chapter'
      ? '#f3b444'
      : '#38bdf8';

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 w-full max-w-lg">
      <div className="bg-[#0a0e14]/94 border border-white/15 rounded-md px-5 py-3.5 text-center shadow-2xl">
        <div
          className="text-[10px] sm:text-[11px] uppercase tracking-[0.24em] font-semibold"
          style={{ color: accent }}
        >
          {card.kicker}
        </div>
        <div className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-[#f8f5ec] leading-tight mt-0.5">
          {card.title}
        </div>
        {card.subtitle && (
          <div className="text-xs sm:text-sm text-slate-200 font-medium mt-1 leading-snug">
            {card.subtitle}
          </div>
        )}
        {card.rewardText && (
          <div className="text-xs font-mono text-amber-300 font-semibold mt-1">
            {card.rewardText}
          </div>
        )}
      </div>
    </div>
  );
};

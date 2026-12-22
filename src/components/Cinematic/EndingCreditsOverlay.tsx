import React, { useEffect, useRef, useState } from 'react';
import { Award, Pause, Play, RotateCcw, Compass, Film } from 'lucide-react';
import {
  ACTIVE_CAMPAIGN_SHORT_TITLE,
  ACTIVE_CAMPAIGN_SUBTITLE,
  ACTIVE_CAMPAIGN_TITLE,
  ACTIVE_DECISION_IDS,
  DECISIONS,
  ECHOES_ENDINGS,
  ECHOES_STORY_BIBLE_STATUS,
  ENDINGS,
  SEASON_2_TEASER_METADATA,
  getRelationshipTier,
} from '../../game/story/StoryCatalog';
import { NPC_CATALOG } from '../../game/npc/NpcCatalog';
import { DISTRICTS, HIDDEN_LOCATIONS } from '../../game/world/CityData';
import type { EndingId, StoryState } from '../../game/types';

interface EndingCreditsOverlayProps {
  endingId: EndingId;
  story: StoryState;
  completedMissionCount: number;
  totalMissionCount: number;
  onContinueFreeRoam: () => void;
  onReplayFinale: () => void;
}

const CREDIT_SECTIONS: Array<{ role: string; names: string[] }> = [
  { role: 'Created & Produced For', names: ['AFRICA CITY — Mji Mkuu Edition'] },
  {
    role: 'Official Main Campaign',
    names: [ACTIVE_CAMPAIGN_TITLE, `${ACTIVE_CAMPAIGN_SUBTITLE} · 5 Acts · 25 Episodes · 8 Regions · 6 Endings`],
  },
  {
    role: 'Core Narrative Pillars',
    names: [
      'The Mji Accord',
      'The Three Founding Families & The Erased Third Family',
      'The Echo Stones & The Listening Ability',
      'David "Mzee" Wanjiru’s Disappearance',
      'Juma’s Investigation & Transformation',
      'The Political & Historical Conspiracy Surrounding Mji Mkuu',
    ],
  },
  {
    role: 'Districts of Mji Mkuu',
    names: [
      'Central Business District & Uhuru Plaza',
      'Kilimani Residential Boulevard',
      'Westgate Commercial District',
      'Enterprise Industrial Yard',
      'Karen-Ridge Suburbs & Botanical Park',
      'Pwani Coastal Strip & Old Dhow Pier',
      'Westlands Hub & Acacia Roundabout',
      'Upper Hill Financial Skyline & Uhuru Park',
      'Eastlands Estates & Heritage Railway Museum',
      'University North & National Museum Grounds',
    ],
  },
  {
    role: 'Technology & Audio',
    names: [
      'React · TypeScript · Three.js · WebGL',
      'Africa Intelligence (AFI) & Africa Voice Engine (AVE)',
      'Trilingual Dialogue — English · Kiswahili · Sheng',
      'Offline-First IndexedDB Save Engine v2',
    ],
  },
  { role: 'Thank You For Playing', names: ['Asante sana kwa kucheza AFRICA CITY.'] },
];

export const EndingCreditsOverlay: React.FC<EndingCreditsOverlayProps> = ({
  endingId,
  story,
  completedMissionCount,
  totalMissionCount,
  onContinueFreeRoam,
  onReplayFinale,
}) => {
  const ending = ENDINGS[endingId];
  const [tab, setTab] = useState<'recap' | 'credits'>('recap');
  const [autoScroll, setAutoScroll] = useState(true);
  const creditsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tab !== 'credits' || !autoScroll) return;
    const el = creditsRef.current;
    if (!el) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      el.scrollTop += dt * 34;
      if (el.scrollTop + el.clientHeight < el.scrollHeight - 2) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [tab, autoScroll]);

  const decisionIds = ACTIVE_DECISION_IDS;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070a10]/94 flex flex-col text-[#f4f1ea]"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Header */}
      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <div
            className="text-xs uppercase tracking-[0.26em] font-semibold"
            style={{ color: ending?.accentColor ?? '#f3b444' }}
          >
            {ACTIVE_CAMPAIGN_SHORT_TITLE} · {ACTIVE_CAMPAIGN_SUBTITLE}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-wide leading-none mt-1">
            {ending?.title ?? ACTIVE_CAMPAIGN_SHORT_TITLE}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {ending?.tagline ?? ACTIVE_CAMPAIGN_TITLE}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('recap')}
            className={`min-h-[40px] px-3.5 text-xs uppercase tracking-wider font-semibold rounded flex items-center gap-1.5 cursor-pointer ${
              tab === 'recap'
                ? 'bg-amber-500 text-[#0b0f16]'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Story Recap</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('credits')}
            className={`min-h-[40px] px-3.5 text-xs uppercase tracking-wider font-semibold rounded flex items-center gap-1.5 cursor-pointer ${
              tab === 'credits'
                ? 'bg-amber-500 text-[#0b0f16]'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Credits</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      {tab === 'recap' ? (
        <div className="flex-1 overflow-y-auto max-w-4xl w-full mx-auto px-4 sm:px-6 py-4 space-y-5">
          {/* City impact + stats strip */}
          <div className="bg-[#101621] border border-white/10 rounded-lg p-4">
            <div className="text-[11px] uppercase tracking-[0.2em] text-amber-400 font-semibold">
              {ACTIVE_CAMPAIGN_TITLE}
            </div>
            <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">
              {ending?.epilogueParagraphs?.[0] ??
                ECHOES_ENDINGS.find((e) => e.id === endingId)?.description ??
                ECHOES_STORY_BIBLE_STATUS.missingSectionsNote}
            </p>
            <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300 font-mono">
              <span>Episodes {completedMissionCount}/{totalMissionCount}</span>
              <span>·</span>
              <span>Districts {story.visitedDistrictIds.length}/{DISTRICTS.length}</span>
              <span>·</span>
              <span>Endings {story.unlockedEndings.length}/6</span>
              <span>·</span>
              <span>Secrets {story.discoveredSecrets.length}/{HIDDEN_LOCATIONS.length}</span>
            </div>
          </div>

          {/* Non-playable Season 2 Epilogue Teaser */}
          <div className="bg-[#0e1320] border border-sky-400/25 rounded-lg p-4">
            <div className="text-[10px] uppercase tracking-[0.24em] text-sky-300 font-bold">
              Season 1 Epilogue · Non-Playable Teaser
            </div>
            <div className="font-display text-lg font-bold text-white mt-1">
              {SEASON_2_TEASER_METADATA.title}
            </div>
            <p className="text-xs italic text-slate-300 mt-1">
              Post-Credits: {SEASON_2_TEASER_METADATA.postCreditsLine}
            </p>
            <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
              {SEASON_2_TEASER_METADATA.teaserLine}
            </p>
            <div className="mt-2 pt-2 border-t border-white/10 text-[11px] text-amber-300 font-semibold">
              {SEASON_2_TEASER_METADATA.closingLines.join(' · ')}
            </div>
          </div>

          {/* Decisions Recap */}
          <div>
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400 font-semibold mb-2.5">
              Campaign Decisions
            </h2>
            {decisionIds.length === 0 ? (
              <div className="bg-[#101621] border border-white/10 rounded p-3.5 text-xs text-slate-300">
                All 25 Episode choices and 6 canonical endings are tracked inside the Echoes Journal.
              </div>
            ) : (
              <div className="space-y-2">
                {decisionIds.map((dId) => {
                  const def = DECISIONS[dId];
                  const chosenId = story.decisions[dId];
                  const opt = def?.options.find((o) => o.id === chosenId);
                  return (
                    <div
                      key={dId}
                      className="bg-[#101621] border border-white/10 rounded p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-amber-400">{def?.title ?? dId}</div>
                        {opt ? (
                          <>
                            <div className="text-sm font-semibold text-[#f8f5ec] mt-0.5">
                              {opt.outcomeTag}
                            </div>
                            <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                              {opt.recapText}
                            </p>
                          </>
                        ) : (
                          <div className="text-xs text-slate-400 mt-0.5">Not yet made</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Final Character Relationships */}
          <div>
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400 font-semibold mb-2.5">
              Character Relationships
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {NPC_CATALOG.map((npc) => {
                const score = story.relationships[npc.id] ?? 0;
                const tier = getRelationshipTier(score);
                return (
                  <div
                    key={npc.id}
                    className="bg-[#101621] border border-white/10 rounded p-2.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#f8f5ec] truncate">{npc.name}</span>
                      <span className="font-mono" style={{ color: tier.color }}>
                        {score >= 0 ? `+${score}` : score}
                      </span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: tier.color }}>
                      {tier.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 relative max-w-2xl w-full mx-auto px-4 overflow-hidden flex flex-col">
          <div className="flex justify-end py-2">
            <button
              type="button"
              onClick={() => setAutoScroll((s) => !s)}
              className="min-h-[36px] px-3 bg-white/10 hover:bg-white/20 text-xs rounded flex items-center gap-1.5 cursor-pointer"
            >
              {autoScroll ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoScroll ? 'Pause Scroll' : 'Resume Scroll'}</span>
            </button>
          </div>
          <div
            ref={creditsRef}
            className="flex-1 overflow-y-auto text-center py-12 space-y-10"
          >
            <div>
              <div className="text-xs tracking-[0.3em] uppercase text-amber-400">
                {ACTIVE_CAMPAIGN_SUBTITLE}
              </div>
              <div className="font-display text-5xl font-bold tracking-widest uppercase mt-1">
                AFRICA CITY
              </div>
            </div>
            {CREDIT_SECTIONS.map((sec) => (
              <div key={sec.role} className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-[0.26em] text-amber-400 font-semibold">
                  {sec.role}
                </div>
                {sec.names.map((n) => (
                  <div key={n} className="text-sm sm:text-base text-slate-200">
                    {n}
                  </div>
                ))}
              </div>
            ))}
            <div className="h-24" />
          </div>
        </div>
      )}

      {/* Footer CTAs */}
      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 pt-3 border-t border-white/10 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onReplayFinale}
          className="min-h-[44px] px-4 py-2 bg-white/10 hover:bg-white/20 text-[#f4f1ea] text-xs uppercase tracking-wider font-semibold rounded flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Replay Prologue</span>
        </button>
        <button
          type="button"
          onClick={onContinueFreeRoam}
          className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-[#0b0f16] text-xs uppercase tracking-wider font-bold rounded flex items-center gap-2 cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          <span>Continue Free Roam</span>
        </button>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Award, Pause, Play, RotateCcw, Compass, Film } from 'lucide-react';
import { DECISIONS, ENDINGS, getRelationshipTier } from '../../game/story/StoryCatalog';
import { NPC_CATALOG } from '../../game/npc/NpcCatalog';
import { DISTRICTS, HIDDEN_LOCATIONS } from '../../game/world/CityData';
import type { DecisionId, EndingId, StoryState } from '../../game/types';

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
  { role: 'Original Story & Screenplay', names: ['The Jacaranda Ledger', 'Chapters I–IV · Three Branching Endings'] },
  {
    role: 'Featuring the Cast of Mji Mkuu',
    names: [
      'Juma — Newcomer & Protagonist',
      'Neema — Investigative Journalist',
      'Hassan Karanja — CEO, Kibo Holdings',
      'Zuri Odhiambo — Director, Enterprise Co-op',
      'Baraka Mwangi — Harbor Broker, Pwani Pier',
      'Inspector Grace — Municipal Investigator',
      'Omar Bakari — Master Boatbuilder',
      'David — City Mentor, Uhuru Plaza',
      'Brian — Shopkeeper, Brian’s Duka',
      'Amina — Chef & Owner, Amina’s Kitchen',
      'Kevin — Taxi Operator, Central Rank',
      'Wanjiku — Fashion Designer, Soko Market',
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
      'Procedural Afro-Cinematic Web Audio Score',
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

  const decisionIds: DecisionId[] = [
    'dec_loyalty',
    'dec_business',
    'dec_trust',
    'dec_david',
    'dec_final',
  ];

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
            style={{ color: ending.accentColor }}
          >
            {ending.roman} · {story.unlockedEndings.length}/3 Endings Unlocked
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold uppercase tracking-wide leading-none mt-1">
            {ending.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">{ending.tagline}</p>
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
              Fate of Mji Mkuu
            </div>
            <p className="text-sm text-slate-200 mt-1.5 leading-relaxed">{ending.cityImpact}</p>
            <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300 font-mono">
              <span>Missions {completedMissionCount}/{totalMissionCount}</span>
              <span>·</span>
              <span>Districts {story.visitedDistrictIds.length}/{DISTRICTS.length}</span>
              <span>·</span>
              <span>Secrets {story.discoveredSecrets.length}/{HIDDEN_LOCATIONS.length}</span>
              <span>·</span>
              <span>Endings {story.unlockedEndings.length}/3</span>
            </div>
          </div>

          {/* Decisions Recap */}
          <div>
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400 font-semibold mb-2.5">
              Your Decisions & Consequences
            </h2>
            <div className="space-y-2">
              {decisionIds.map((dId) => {
                const def = DECISIONS[dId];
                const chosenId = story.decisions[dId];
                const opt = def.options.find((o) => o.id === chosenId);
                return (
                  <div
                    key={dId}
                    className="bg-[#101621] border border-white/10 rounded p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-amber-400">{def.title}</div>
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
                        <div className="text-xs text-slate-400 mt-0.5">Skipped or not yet made</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Final Character Relationships */}
          <div>
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400 font-semibold mb-2.5">
              Final Relationships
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
                Mji Mkuu Pictures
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
          <span>Replay Finale (Another Ending)</span>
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

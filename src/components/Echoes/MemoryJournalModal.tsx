import React, { useState } from 'react';
import { Award, BookOpen, Camera, CheckCircle2, Sparkles, Users, X } from 'lucide-react';
import {
  ECHOES_ABILITIES,
  ECHOES_ACTS,
  ECHOES_COLLECTIBLES,
  ECHOES_ENDINGS,
  ECHOES_EPISODES,
  ECHOES_FACTIONS,
  ECHOES_REGIONS,
  ECHOES_VEHICLES,
  evaluateAvailableEnding,
  type EpisodeDef,
} from '../../game/story/EchoesBibleData';
import type { EchoesState } from '../../game/types';

type JournalTab = 'episodes' | 'memories' | 'factions' | 'endings';

interface MemoryJournalModalProps {
  echoes: EchoesState;
  activeMissionId: string;
  completedMissionIds: string[];
  onSelectEpisode: (ep: EpisodeDef) => void;
  onTriggerEpisodeChoice: (ep: EpisodeDef) => void;
  onCompleteEpisode: (ep: EpisodeDef) => void;
  onWeaveMemories: (stoneIds: string[]) => { ok: boolean; message: string };
  onClose: () => void;
}

export const MemoryJournalModal: React.FC<MemoryJournalModalProps> = ({
  echoes,
  activeMissionId,
  completedMissionIds,
  onSelectEpisode,
  onTriggerEpisodeChoice,
  onCompleteEpisode,
  onWeaveMemories,
  onClose,
}) => {
  const [tab, setTab] = useState<JournalTab>('episodes');
  const [selectedWeave, setSelectedWeave] = useState<string[]>([]);
  const [weaveMsg, setWeaveMsg] = useState<string | null>(null);
  const [archiveFilter, setArchiveFilter] = useState<'glyph' | 'photo' | 'city_lore' | 'regional_lore'>('glyph');

  const collectedStones = ECHOES_COLLECTIBLES.filter(
    (c) => c.kind === 'echo_stone' && echoes.collectedEchoStones.includes(c.id)
  );
  const allStonesCount = ECHOES_COLLECTIBLES.filter((c) => c.kind === 'echo_stone').length;
  const allGlyphsCount = ECHOES_COLLECTIBLES.filter((c) => c.kind === 'glyph').length;
  const allPhotosCount = ECHOES_COLLECTIBLES.filter((c) => c.kind === 'photo').length;
  const allCityLoreCount = ECHOES_COLLECTIBLES.filter((c) => c.kind === 'city_lore').length;
  const allRegionalLoreCount = ECHOES_COLLECTIBLES.filter((c) => c.kind === 'regional_lore').length;
  const archiveItems = ECHOES_COLLECTIBLES.filter((c) => {
    if (c.kind !== archiveFilter) return false;
    if (c.kind === 'glyph') return echoes.collectedGlyphs.includes(c.id);
    if (c.kind === 'photo') return echoes.collectedPhotos.includes(c.id);
    if (c.kind === 'city_lore') return echoes.collectedCityLore.includes(c.id);
    return echoes.collectedRegionalLore.includes(c.id);
  });
  const totalCollectedAll =
    echoes.collectedEchoStones.length +
    echoes.collectedGlyphs.length +
    echoes.collectedPhotos.length +
    echoes.collectedCityLore.length +
    echoes.collectedRegionalLore.length;
  const availableEnding = evaluateAvailableEnding(echoes, completedMissionIds);

  const toggleWeave = (id: string) => {
    setSelectedWeave((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const tabs: Array<{ id: JournalTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'episodes', label: '25 Episodes', icon: BookOpen },
    { id: 'memories', label: 'Echo Journal', icon: Sparkles },
    { id: 'factions', label: 'Factions & Abilities', icon: Users },
    { id: 'endings', label: '6 Endings', icon: Award },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-3 sm:p-6">
      <div className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-sky-400/30 bg-[#0f151f] text-[#f4f1ea] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-white">
              Echoes of Mji Mkuu — Season 1 Journal
            </h2>
            <p className="text-[11px] text-white/60">
              5 Acts · 25 Episodes · {totalCollectedAll}/{ECHOES_COLLECTIBLES.length} Discoveries ({echoes.collectedEchoStones.length}/{allStonesCount} Stones) · Echo Energy {Math.floor(echoes.echoEnergy)}/100
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Memory Journal"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0b1018] px-4 py-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  active ? 'bg-sky-500 text-[#0b1018]' : 'text-white/70 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {tab === 'episodes' && (
            <div className="space-y-5">
              {ECHOES_ACTS.map((act) => {
                const eps = ECHOES_EPISODES.filter((e) => e.act === act.act);
                return (
                  <div key={act.act} className="space-y-2">
                    <div className="border-b border-white/10 pb-1.5">
                      <h3 className="font-display text-lg font-bold text-[#f3b444]">{act.title}</h3>
                      <p className="text-[11px] text-white/60 italic">
                        {act.theme} ({act.regionsSummary})
                      </p>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {eps.map((ep) => {
                        const isDone = completedMissionIds.includes(ep.id);
                        const isActive = activeMissionId === ep.id;
                        const choiceMade = ep.keyChoice ? echoes.episodeChoices[ep.keyChoice.id] : null;
                        return (
                          <div
                            key={ep.id}
                            className={`rounded-lg border p-3 flex flex-col gap-1.5 ${
                              isActive
                                ? 'border-[#f3b444]/80 bg-[#1a2230]'
                                : isDone
                                ? 'border-emerald-500/30 bg-emerald-950/20'
                                : 'border-white/10 bg-[#131a25]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                                  {ep.code} · {ep.setting}
                                </div>
                                <div className="font-display text-base font-bold text-white leading-tight">
                                  {ep.title}
                                </div>
                              </div>
                              {isDone && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                            </div>
                            <p className="text-[11px] text-white/70 leading-snug line-clamp-3">
                              {ep.summary}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 mt-auto">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectEpisode(ep);
                                  onClose();
                                }}
                                className="rounded bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[10px] font-semibold text-white cursor-pointer"
                              >
                                Track / Go
                              </button>
                              {ep.keyChoice && (
                                <button
                                  type="button"
                                  onClick={() => onTriggerEpisodeChoice(ep)}
                                  className={`rounded px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                                    choiceMade
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                                      : 'bg-amber-500 text-[#0d1117] hover:bg-amber-400'
                                  }`}
                                >
                                  {choiceMade ? 'Review Choice' : 'Make Choice'}
                                </button>
                              )}
                              {!isDone && (
                                <button
                                  type="button"
                                  onClick={() => onCompleteEpisode(ep)}
                                  className="rounded bg-emerald-600/80 hover:bg-emerald-500 px-2.5 py-1 text-[10px] font-semibold text-white cursor-pointer"
                                >
                                  Complete Beat
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'memories' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-sky-400/30 bg-sky-950/20 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Echo Weaving
                  </h4>
                  <p className="text-[11px] text-white/70">
                    Select 2–3 collected Echo Stones to weave hidden historical resonance (40 Echo Energy).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={selectedWeave.length < 2}
                  onClick={() => {
                    const res = onWeaveMemories(selectedWeave);
                    setWeaveMsg(res.message);
                    if (res.ok) setSelectedWeave([]);
                  }}
                  className="rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 px-3.5 py-1.5 text-xs font-bold text-[#0b1018] cursor-pointer"
                >
                  Weave ({selectedWeave.length}/3)
                </button>
              </div>

              {weaveMsg && (
                <div className="rounded-lg border border-amber-400/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
                  {weaveMsg}
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2">
                {collectedStones.length === 0 ? (
                  <p className="text-xs text-white/60 col-span-2">
                    Explore Mji Mkuu and the 7 outer regions to collect glowing Echo Stones. Use Echo Pulse to reveal nearby echoes.
                  </p>
                ) : (
                  collectedStones.map((stone) => {
                    const selected = selectedWeave.includes(stone.id);
                    return (
                      <button
                        key={stone.id}
                        type="button"
                        onClick={() => toggleWeave(stone.id)}
                        className={`text-left rounded-lg border p-3 cursor-pointer transition-colors ${
                          selected
                            ? 'border-sky-400 bg-sky-900/30'
                            : 'border-white/10 bg-[#131a25] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                          <span>{stone.title}</span>
                          <span className="text-[10px] text-white/45 uppercase">{stone.regionId}</span>
                        </div>
                        <p className="text-[11px] text-white/75 mt-1">{stone.memoryText}</p>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setArchiveFilter('glyph')}
                  className={`rounded p-2.5 text-left border cursor-pointer ${
                    archiveFilter === 'glyph' ? 'border-amber-400/70 bg-amber-950/30' : 'border-transparent bg-white/5'
                  }`}
                >
                  <div className="text-white/55 text-[10px]">Third Family Glyphs</div>
                  <div className="font-mono font-bold text-amber-300">
                    {echoes.collectedGlyphs.length}/{allGlyphsCount}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveFilter('photo')}
                  className={`rounded p-2.5 text-left border cursor-pointer ${
                    archiveFilter === 'photo' ? 'border-pink-400/70 bg-pink-950/30' : 'border-transparent bg-white/5'
                  }`}
                >
                  <div className="text-white/55 text-[10px]">Historical Photos</div>
                  <div className="font-mono font-bold text-pink-300">
                    {echoes.collectedPhotos.length}/{allPhotosCount}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveFilter('city_lore')}
                  className={`rounded p-2.5 text-left border cursor-pointer ${
                    archiveFilter === 'city_lore' ? 'border-emerald-400/70 bg-emerald-950/30' : 'border-transparent bg-white/5'
                  }`}
                >
                  <div className="text-white/55 text-[10px]">City Lore Docs</div>
                  <div className="font-mono font-bold text-emerald-300">
                    {echoes.collectedCityLore.length}/{allCityLoreCount}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveFilter('regional_lore')}
                  className={`rounded p-2.5 text-left border cursor-pointer ${
                    archiveFilter === 'regional_lore' ? 'border-violet-400/70 bg-violet-950/30' : 'border-transparent bg-white/5'
                  }`}
                >
                  <div className="text-white/55 text-[10px]">Regional Lore Docs</div>
                  <div className="font-mono font-bold text-violet-300">
                    {echoes.collectedRegionalLore.length}/{allRegionalLoreCount}
                  </div>
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {archiveItems.length === 0 ? (
                  <p className="text-[11px] text-white/50 col-span-2">
                    No entries discovered in this category yet. Explore all 8 regions and enter key buildings to uncover hidden records.
                  </p>
                ) : (
                  archiveItems.map((entry) => (
                    <div key={entry.id} className="rounded-lg border border-white/10 bg-[#131a25] p-3">
                      <div className="flex items-center justify-between text-xs font-bold text-white">
                        <span>{entry.title}</span>
                        <span className="text-[10px] text-white/45 uppercase">{entry.regionId}</span>
                      </div>
                      <p className="text-[11px] text-white/70 mt-1">{entry.memoryText}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                    <Camera className="h-3.5 w-3.5" />
                    <span>Wildlife Observations</span>
                  </h4>
                  <span className="font-mono text-[11px] text-white/60">
                    {echoes.wildlifePhotographed.length} photographed
                  </span>
                </div>
                {echoes.wildlifePhotographed.length === 0 ? (
                  <p className="text-[11px] text-white/50">
                    Approach wildlife herds in The Nyika or Mount Nyota to photograph animals before they flee.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {echoes.wildlifePhotographed.map((key) => {
                      const parts = key.split('_');
                      const species = parts[parts.length - 2] ?? 'wildlife';
                      const regionLabel = parts.slice(0, Math.max(1, parts.length - 2)).join(' ');
                      return (
                        <span
                          key={key}
                          className="rounded border border-cyan-400/30 bg-cyan-950/30 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 capitalize"
                        >
                          {species} · {regionLabel}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'factions' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 mb-2.5">
                  8 Factions
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {ECHOES_FACTIONS.map((fac) => {
                    const score = echoes.factionReputation[fac.id] ?? 0;
                    const pct = Math.max(0, Math.min(100, ((score + 100) / 200) * 100));
                    return (
                      <div key={fac.id} className="rounded-lg border border-white/10 bg-[#131a25] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold" style={{ color: fac.accentColor }}>
                            {fac.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-white">
                            {score >= 0 ? `+${score}` : score}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/65 mt-0.5">{fac.description}</p>
                        <div className="mt-2 h-1.5 w-full rounded bg-white/10 overflow-hidden">
                          <div
                            className="h-full"
                            style={{ width: `${pct}%`, backgroundColor: fac.accentColor }}
                          />
                        </div>
                        {fac.alwaysNegative && (
                          <div className="mt-1 text-[10px] text-red-300/90">Permanently Hostile</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 mb-2.5">
                  4 Echo Abilities
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {ECHOES_ABILITIES.map((ab) => {
                    const unlocked = echoes.unlockedEchoAbilities.includes(ab.id);
                    return (
                      <div
                        key={ab.id}
                        className={`rounded-lg border p-3 ${
                          unlocked ? 'border-white/20 bg-[#131a25]' : 'border-white/5 bg-white/[0.02] opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm" style={{ color: ab.accentColor }}>
                            {ab.name}
                          </span>
                          <span className="text-[10px] font-mono text-white/60">
                            {ab.energyCost} Energy
                          </span>
                        </div>
                        <p className="text-[11px] text-white/70 mt-1">{ab.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 mb-2.5">
                  8 Regional Standings
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ECHOES_REGIONS.map((reg) => {
                    const rep = echoes.regionReputation[reg.id] ?? 0;
                    const tier =
                      rep >= 30 ? 'Trusted' : rep >= 10 ? 'Welcoming' : rep <= -10 ? 'Wary' : 'Neutral';
                    return (
                      <div
                        key={reg.id}
                        className="rounded-lg border border-white/10 bg-[#131a25] p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-sm text-white">{reg.name}</div>
                          <div className="text-[10px] text-white/55">
                            {tier}
                            {rep >= 20 ? ' · Ally Rest Bonus' : ''}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-amber-300">
                          {rep >= 0 ? `+${rep}` : rep}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 mb-2.5">
                  7 Season 1 Vehicles
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ECHOES_VEHICLES.map((v) => {
                    const unlocked =
                      v.id === 'juma_car' || echoes.unlockedEchoVehicles.includes(v.id);
                    return (
                      <div
                        key={v.id}
                        className={`rounded-lg border p-3 ${
                          unlocked
                            ? 'border-emerald-500/30 bg-emerald-950/15'
                            : 'border-white/5 bg-white/[0.02] opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-white">{v.name}</span>
                          <span className="text-[10px] font-mono text-white/60">
                            {unlocked ? 'Unlocked' : `Act ${v.acquiredInAct}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/65 mt-0.5">{v.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'endings' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-amber-400/40 bg-amber-950/25 p-3.5">
                <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                  Currently Qualified Ending
                </div>
                <div className="font-display text-xl font-bold text-white mt-0.5">
                  Ending {availableEnding.number}: {availableEnding.title}
                </div>
                <p className="text-xs text-white/75 mt-1">{availableEnding.requirementsLabel}</p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {ECHOES_ENDINGS.map((end) => {
                  const qualified = availableEnding.id === end.id;
                  return (
                    <div
                      key={end.id}
                      className={`rounded-lg border p-3.5 ${
                        qualified
                          ? 'border-[#f3b444] bg-[#1a2230]'
                          : 'border-white/10 bg-[#131a25]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider" style={{ color: end.accentColor }}>
                          Ending {end.number} · {end.tier}
                        </span>
                        {qualified && (
                          <span className="text-[10px] font-bold text-amber-300">Active Path</span>
                        )}
                      </div>
                      <h4 className="font-display text-lg font-bold text-white mt-0.5">{end.title}</h4>
                      <p className="text-[11px] text-amber-200/80 mt-0.5">{end.requirementsLabel}</p>
                      <p className="text-[11px] text-white/70 mt-1.5 leading-relaxed">{end.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

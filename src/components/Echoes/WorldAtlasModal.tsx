import React from 'react';
import { Compass, Lock, MapPin, Navigation, Plane, Ship, Sparkles, X } from 'lucide-react';
import { ECHOES_REGIONS } from '../../game/story/EchoesBibleData';
import type { EchoesState, RegionId } from '../../game/types';

interface WorldAtlasModalProps {
  echoes: EchoesState;
  onTravel: (
    regionId: RegionId,
    mode: 'road' | 'ferry' | 'air' | 'echo_flashback' | 'fast_travel',
    spawnOverride?: { x: number; z: number }
  ) => void;
  onClose: () => void;
}

export const WorldAtlasModal: React.FC<WorldAtlasModalProps> = ({ echoes, onTravel, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6">
      <div className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-amber-500/30 bg-[#0f151f] text-[#f4f1ea] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-[#f3b444]" />
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide text-white">
                World Atlas · 8 Regions
              </h2>
              <p className="text-[11px] text-white/60">
                Season 1: The Long Way Home — Road, Ferry, Air &amp; Echo Flashback Travel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close World Atlas"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white/80 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid gap-3.5 sm:grid-cols-2">
          {ECHOES_REGIONS.map((region) => {
            const isCurrent = echoes.activeRegionId === region.id;
            const isUnlocked = region.id === 'mji_mkuu' || echoes.unlockedRegionIds.includes(region.id);
            const rep = echoes.regionReputation[region.id] ?? 0;
            const repTier =
              rep >= 30 ? 'Trusted' : rep >= 10 ? 'Welcoming' : rep <= -10 ? 'Wary' : 'Neutral';
            const frontierLocked = region.isFlashbackOnly && !isUnlocked;
            const airUnlocked =
              echoes.unlockedEchoVehicles.includes('plane') ||
              echoes.unlockedRegionIds.includes('mount_nyota') ||
              echoes.unlockedRegionIds.includes('nyika') ||
              echoes.unlockedRegionIds.includes('ziwa_kubwa');
            const discCount = region.locations.filter((l) =>
              echoes.discoveredLocations.includes(l.id)
            ).length;
            const defaultMode = region.isFlashbackOnly
              ? 'echo_flashback'
              : region.id === 'ziwa_kubwa' || region.id === 'bandari'
              ? 'ferry'
              : region.actIntroduced >= 3 && airUnlocked
              ? 'air'
              : 'road';

            return (
              <div
                key={region.id}
                className={`rounded-xl border p-4 flex flex-col gap-2.5 ${
                  isCurrent
                    ? 'border-[#f3b444]/80 bg-[#1a2230]'
                    : frontierLocked
                    ? 'border-fuchsia-500/20 bg-[#10131b]'
                    : 'border-white/10 bg-[#131a25]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: region.accentColor }}
                      />
                      <h3 className="font-display text-lg font-bold text-white leading-tight">
                        {region.name}
                      </h3>
                      {isCurrent && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#0d1117] bg-[#f3b444] px-1.5 py-0.5 rounded">
                          Here
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-white/60 mt-0.5">
                      Act {region.actIntroduced} · {region.subtitle}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-wider text-white/45">
                      {repTier}
                    </div>
                    <div className="font-mono text-xs font-semibold text-amber-300">
                      {rep >= 0 ? `+${rep}` : rep}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-white/75 leading-relaxed">{region.visualIdentity}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/60">
                  <span>Weather: {region.weatherPatternLabel}</span>
                  <span>·</span>
                  <span>
                    Discovered {discCount}/{region.locations.length}
                  </span>
                  {region.isFlashbackOnly && (
                    <>
                      <span>·</span>
                      <span className="text-fuchsia-300">Flashback Only</span>
                    </>
                  )}
                </div>

                {/* Discovered locations quick fast-travel */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {region.locations.map((loc) => {
                    const discovered = echoes.discoveredLocations.includes(loc.id);
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        disabled={frontierLocked}
                        onClick={() => {
                          onTravel(region.id, discovered ? 'fast_travel' : defaultMode, {
                            x: loc.x,
                            z: loc.z + 5,
                          });
                          onClose();
                        }}
                        title={
                          frontierLocked
                            ? 'Unlock via Heart of the Mountain Echo Stone (Act 5)'
                            : discovered
                            ? 'Fast Travel to discovered landmark'
                            : 'Travel toward landmark'
                        }
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] border transition-colors ${
                          frontierLocked
                            ? 'border-white/10 bg-white/5 text-white/30 cursor-not-allowed'
                            : discovered
                            ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer'
                            : 'border-white/10 bg-white/5 text-white/60 hover:text-white cursor-pointer'
                        }`}
                      >
                        <MapPin className="h-2.5 w-2.5" />
                        <span>{loc.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-auto pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-white/45 flex items-center gap-1">
                    {!isUnlocked && <Lock className="h-3 w-3" />}
                    {frontierLocked
                      ? 'Flashback Only · Unlock at Heart of the Mountain (Act 5)'
                      : isUnlocked
                      ? rep >= 20
                        ? 'Unlocked · Ally Rest Bonus'
                        : 'Unlocked'
                      : 'Route Available'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {region.isFlashbackOnly ? (
                      <button
                        type="button"
                        disabled={frontierLocked}
                        onClick={() => {
                          onTravel(region.id, 'echo_flashback');
                          onClose();
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          frontierLocked
                            ? 'bg-white/10 text-white/40 cursor-not-allowed'
                            : 'bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white cursor-pointer'
                        }`}
                      >
                        {frontierLocked ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span>{frontierLocked ? 'Locked Memory' : 'Echo Flashback'}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onTravel(region.id, 'road');
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Navigation className="h-3 w-3" />
                          <span>Road</span>
                        </button>
                        {(region.id === 'ziwa_kubwa' || region.id === 'bandari') && (
                          <button
                            type="button"
                            onClick={() => {
                              onTravel(region.id, 'ferry');
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-600/80 hover:bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            <Ship className="h-3 w-3" />
                            <span>Ferry</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onTravel(region.id, 'air');
                            onClose();
                          }}
                          title={airUnlocked ? 'Act 3 Regional Flight' : 'Charter Air Route'}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#e59a24] hover:bg-[#f3b444] px-2.5 py-1.5 text-[11px] font-bold text-[#0d1117] cursor-pointer"
                        >
                          <Plane className="h-3 w-3" />
                          <span>{airUnlocked ? 'Air' : 'Fly'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

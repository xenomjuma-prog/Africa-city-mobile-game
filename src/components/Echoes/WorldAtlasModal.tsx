import React, { useMemo, useState } from 'react';
import { Compass, Lock, MapPin, Navigation, Plane, Ship, Sparkles, X } from 'lucide-react';
import { ECHOES_REGIONS, getRegionById } from '../../game/story/EchoesBibleData';
import { WORLD_REGION_NODES } from '../../game/world/regions/RegionalGeography';
import type { EchoesState, RegionId } from '../../game/types';
import {
  ExpandedWorldMapCanvas,
  type ExpandedMapViewMode,
} from './ExpandedWorldMapCanvas';

interface WorldAtlasModalProps {
  echoes: EchoesState;
  playerX?: number;
  playerZ?: number;
  playerYaw?: number;
  onTravel: (
    regionId: RegionId,
    mode: 'road' | 'ferry' | 'air' | 'echo_flashback' | 'fast_travel',
    spawnOverride?: { x: number; z: number }
  ) => void;
  onClose: () => void;
}

export const WorldAtlasModal: React.FC<WorldAtlasModalProps> = ({
  echoes,
  playerX = 0,
  playerZ = 0,
  playerYaw = 0,
  onTravel,
  onClose,
}) => {
  const [selectedRegionId, setSelectedRegionId] = useState<RegionId>(echoes.activeRegionId);
  const [viewMode, setViewMode] = useState<ExpandedMapViewMode>('world');

  const selectedRegion = useMemo(() => getRegionById(selectedRegionId), [selectedRegionId]);
  const selectedNode = WORLD_REGION_NODES[selectedRegionId];
  const isCurrent = echoes.activeRegionId === selectedRegion.id;
  const isUnlocked =
    selectedRegion.id === 'mji_mkuu' || echoes.unlockedRegionIds.includes(selectedRegion.id);
  const frontierLocked = Boolean(selectedRegion.isFlashbackOnly && !isUnlocked);
  const rep = echoes.regionReputation[selectedRegion.id] ?? 0;
  const repTier =
    rep >= 30 ? 'Trusted' : rep >= 10 ? 'Welcoming' : rep <= -10 ? 'Wary' : 'Neutral';
  const airUnlocked =
    echoes.unlockedEchoVehicles.includes('plane') ||
    echoes.unlockedRegionIds.includes('mount_nyota') ||
    echoes.unlockedRegionIds.includes('nyika') ||
    echoes.unlockedRegionIds.includes('ziwa_kubwa');
  const discCount = selectedRegion.locations.filter((l) =>
    echoes.discoveredLocations.includes(l.id)
  ).length;
  const defaultMode = selectedRegion.isFlashbackOnly
    ? 'echo_flashback'
    : selectedRegion.id === 'ziwa_kubwa' || selectedRegion.id === 'bandari'
    ? 'ferry'
    : selectedRegion.actIntroduced >= 3 && airUnlocked
    ? 'air'
    : 'road';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-2.5 sm:p-5">
      <div className="flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-amber-500/30 bg-[#0f151f] text-[#f4f1ea] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 sm:px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-[#f3b444] shrink-0" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white leading-tight">
                World Atlas · 8 Regions
              </h2>
              <p className="text-[11px] text-white/60">
                Season 1: The Long Way Home — Interactive Map, Routes &amp; Regional Travel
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

        {/* Main split body: Interactive Geographic Map + Region Inspector */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <ExpandedWorldMapCanvas
              echoes={echoes}
              playerX={playerX}
              playerZ={playerZ}
              playerYaw={playerYaw}
              viewMode={viewMode}
              selectedRegionId={selectedRegionId}
              onSelectRegion={(rid) => {
                setSelectedRegionId(rid);
              }}
              onSelectLocation={(rid, loc) => {
                const targetDef = getRegionById(rid);
                const locked =
                  targetDef.isFlashbackOnly &&
                  rid !== 'mji_mkuu' &&
                  !echoes.unlockedRegionIds.includes(rid);
                if (locked) return;
                const discovered = echoes.discoveredLocations.includes(loc.id);
                onTravel(rid, discovered ? 'fast_travel' : defaultMode, {
                  x: loc.x,
                  z: loc.z + 5,
                });
                onClose();
              }}
              onChangeViewMode={setViewMode}
              heightClass="h-[320px] sm:h-[430px]"
            />

            {/* Selected Region Inspector */}
            <div className="rounded-xl border border-white/12 bg-[#131a25] p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: selectedRegion.accentColor }}
                    />
                    <h3 className="font-display text-lg font-bold text-white leading-tight">
                      {selectedRegion.name}
                    </h3>
                    {isCurrent && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0d1117] bg-[#f3b444] px-1.5 py-0.5 rounded">
                        Here
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/60 mt-0.5">
                    Act {selectedRegion.actIntroduced} · {selectedNode.elevationLabel}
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

              <p className="text-xs text-white/75 leading-relaxed">
                {selectedRegion.visualIdentity}
              </p>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-white/60">
                <span>Weather: {selectedRegion.weatherPatternLabel}</span>
                <span>·</span>
                <span>
                  {discCount}/{selectedRegion.locations.length} Discovered
                </span>
                {selectedRegion.isFlashbackOnly && (
                  <span className="text-fuchsia-300">· Flashback Only</span>
                )}
              </div>

              {/* Action buttons to inspect detail map or travel */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setViewMode(viewMode === 'world' ? 'region' : 'world')}
                  className="rounded-md border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {viewMode === 'world' ? `Inspect ${selectedRegion.name} Map` : 'Back to Country Map'}
                </button>
              </div>

              {/* Landmarks */}
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-white/50">
                  Locations &amp; Fast Travel
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-[155px] overflow-y-auto pr-1">
                  {selectedRegion.locations.map((loc) => {
                    const discovered = echoes.discoveredLocations.includes(loc.id);
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        disabled={frontierLocked}
                        onClick={() => {
                          onTravel(selectedRegion.id, discovered ? 'fast_travel' : defaultMode, {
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
                            : loc.enterable
                            ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 cursor-pointer'
                            : discovered
                            ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer'
                            : 'border-white/10 bg-white/5 text-white/70 hover:text-white cursor-pointer'
                        }`}
                      >
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                        <span>{loc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Travel Mode Bar */}
              <div className="mt-auto pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] text-white/50 flex items-center gap-1">
                  {frontierLocked && <Lock className="h-3 w-3 text-fuchsia-300" />}
                  {frontierLocked
                    ? 'Unlock via Act 5 Heart Echo'
                    : isUnlocked
                    ? rep >= 20
                      ? 'Ally Rest Bonus Active'
                      : 'Region Unlocked'
                    : 'Open Route'}
                </span>
                <div className="flex items-center gap-1.5">
                  {selectedRegion.isFlashbackOnly ? (
                    <button
                      type="button"
                      disabled={frontierLocked}
                      onClick={() => {
                        onTravel(selectedRegion.id, 'echo_flashback');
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
                      <span>{frontierLocked ? 'Locked' : 'Echo Flashback'}</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onTravel(selectedRegion.id, 'road');
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Road</span>
                      </button>
                      {(selectedRegion.id === 'ziwa_kubwa' || selectedRegion.id === 'bandari') && (
                        <button
                          type="button"
                          onClick={() => {
                            onTravel(selectedRegion.id, 'ferry');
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
                          onTravel(selectedRegion.id, 'air');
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
          </div>

          {/* Quick Region Selector Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
            {ECHOES_REGIONS.map((region) => {
              const selected = region.id === selectedRegionId;
              const current = region.id === echoes.activeRegionId;
              const unlocked =
                region.id === 'mji_mkuu' || echoes.unlockedRegionIds.includes(region.id);
              const lockedFrontier = Boolean(region.isFlashbackOnly && !unlocked);
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => setSelectedRegionId(region.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#f3b444] bg-[#1d2738]'
                      : lockedFrontier
                      ? 'border-fuchsia-500/20 bg-[#12131c]'
                      : 'border-white/10 bg-[#131a25] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: region.accentColor }}
                    />
                    <span className="text-[9px] font-mono text-white/45">
                      {current ? 'HERE' : lockedFrontier ? 'LOCK' : `A${region.actIntroduced}`}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-white truncate">
                    {WORLD_REGION_NODES[region.id].shortLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

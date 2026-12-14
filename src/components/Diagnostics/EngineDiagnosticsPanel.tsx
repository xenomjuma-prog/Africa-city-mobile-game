import React from 'react';
import { Activity, X } from 'lucide-react';
import type { HudSnapshot } from '../../game/types';

interface EngineDiagnosticsPanelProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const EngineDiagnosticsPanel: React.FC<EngineDiagnosticsPanelProps> = ({ hud, onClose }) => {
  const diag = hud.diagnostics;
  const adaptiveLabel =
    diag?.adaptiveState === 'software_gl'
      ? 'Software WebGL'
      : diag?.adaptiveState === 'locked'
      ? 'Manual Lock'
      : diag?.adaptiveState === 'throttled'
      ? 'Adaptive Scaled'
      : diag?.adaptiveState === 'recovering'
      ? 'Recovering'
      : 'Optimal';

  return (
    <aside
      aria-label="Engine Diagnostics Overlay"
      className="pointer-events-auto fixed bottom-3 left-3 z-40 w-[404px] max-w-[calc(100vw-24px)] rounded-lg border border-white/15 bg-[#0d1117]/95 text-[11px] text-white/90 shadow-2xl select-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="h-3.5 w-3.5 shrink-0 text-[#f3b444]" />
          <span className="font-display text-xs font-bold tracking-wider uppercase text-white whitespace-nowrap">
            Engine 2.0 Diagnostics
          </span>
          <span className="text-[10px] text-white/45 whitespace-nowrap">F3</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Diagnostics"
          className="rounded p-0.5 text-white/55 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-2.5 p-3 font-mono-num">
        {/* Measured Frame & Simulation */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#f3b444]">
            <span className="whitespace-nowrap">Measured Frame &amp; Loop</span>
            <span className="text-white/55 whitespace-nowrap truncate">
              {hud.effectivePreset.toUpperCase()} · {adaptiveLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">FPS / 1% Low</span>
              <span className="font-semibold text-white text-right whitespace-nowrap tabular-nums">
                {hud.fps}{diag?.onePercentLowFps !== undefined ? ` / ${diag.onePercentLowFps}` : ''}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Frame</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.avgFrameMs} / p95 ${diag.p95FrameMs}ms` : `${hud.frameTimeMs}ms`}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Sim / Render</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.simCostMs} / ${diag.renderCostMs}ms` : '—'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Fixed Step</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.simStepsPerFrame}/fr @60Hz` : '60Hz'}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 pt-2">
          <div className="mb-1.5 text-[10px] uppercase tracking-wider text-white/55">
            Measured Renderer &amp; Resolution
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Draw Calls</span>
              <span className="font-semibold text-white text-right whitespace-nowrap tabular-nums">
                {hud.drawCalls.toLocaleString()}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Triangles</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {(hud.triangleCount / 1000).toFixed(1)}k
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Canvas</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.canvasWidth}×${diag.canvasHeight}` : '—'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">View / DPR</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.cssWidth}×${diag.cssHeight} @${diag.pixelRatio.toFixed(2)}` : `${hud.resolutionScale.toFixed(2)}x`}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Geos / Texs</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {hud.geometryCount} / {hud.textureCount}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Vis / Total</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.activeObjectCount.toLocaleString()} / ${diag.totalSceneObjects.toLocaleString()}` : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 pt-2">
          <div className="mb-1.5 text-[10px] uppercase tracking-wider text-white/55">
            Measured World Streaming &amp; Memory
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Sectors</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {hud.loadedSectorsCount}/10{diag ? ` (${diag.detailSectorsCount} det)` : ''}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Crowd / Traf</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.crowdSimulated} (${diag.crowdPooledRigs}r) · ${Math.round(diag.trafficDensityScale * 100)}%` : '—'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">Colliders</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {diag ? `${diag.colliderCount} (${diag.spatialCells}c)` : '—'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-white/55 shrink-0 whitespace-nowrap">JS Heap</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {hud.jsHeapMb !== null ? `${hud.jsHeapMb} MB` : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {diag?.anr && (
          <div className="border-t border-white/10 pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#f3b444]">
              <span className="whitespace-nowrap">ANR 1.0 · Super-Res &amp; Temporal</span>
              <span className="text-white/55 whitespace-nowrap truncate">
                {diag.anr.backend.toUpperCase()} · GPU{' '}
                {diag.anr.gpuTimeMs !== null ? `${diag.anr.gpuTimeMs}ms` : 'N/A'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-white/55 shrink-0 whitespace-nowrap">Stage</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {diag.anr.mode === 'spatial+temporal'
                    ? 'Spatial+TAA'
                    : diag.anr.mode === 'spatial'
                    ? diag.anr.msaaSamples > 0
                      ? `Spatial+${diag.anr.msaaSamples}x`
                      : 'Spatial'
                    : 'Bypass'}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-white/55 shrink-0 whitespace-nowrap">Internal</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {diag.anr.internalWidth}×{diag.anr.internalHeight} (
                  {Math.round(diag.anr.effectiveResolutionScale * 100)}%)
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-white/55 shrink-0 whitespace-nowrap">History</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {diag.anr.temporalActive
                    ? `${diag.anr.historyValid ? 'Valid' : 'Reset'} ${diag.anr.historyAgeFrames}f · ${diag.anr.cutResetsCount}c`
                    : `Off · ${diag.anr.cutResetsCount}c`}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-white/55 shrink-0 whitespace-nowrap">Actors / Mem</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {diag.anr.activeActorWorkload} · {diag.anr.memoryPressure}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-white/55 shrink-0 whitespace-nowrap">RT / Sharp</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {diag.anr.estRtMemoryMb}MB · {Math.round(diag.anr.sharpness * 100)}%
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-white/55 shrink-0 whitespace-nowrap">WebGPU Probe</span>
                <span className="text-right whitespace-nowrap tabular-nums">
                  {diag.anr.webgpuStatus === 'adapter_ready'
                    ? 'Ready (Future)'
                    : diag.anr.webgpuStatus === 'available'
                    ? 'Detected'
                    : 'Unavailable'}
                </span>
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-white/50 truncate">
              <span className="truncate">{diag.anr.deviceProfileLabel}</span>
              <span className="shrink-0 whitespace-nowrap">{diag.anr.adaptiveReason}</span>
            </div>
          </div>
        )}

        {/* Explicitly labeled Estimated section */}
        <div className="border-t border-white/10 pt-2 flex items-center justify-between gap-2 text-[10px] text-white/60">
          <span className="whitespace-nowrap">Est. GPU Buffers (Geom+Tex+RT)</span>
          <span className="whitespace-nowrap tabular-nums">
            {diag ? `~${diag.estGpuMemoryMb} MB (est.)` : '—'}
          </span>
        </div>
      </div>
    </aside>
  );
};

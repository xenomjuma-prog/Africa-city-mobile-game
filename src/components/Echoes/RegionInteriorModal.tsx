import React from 'react';
import { DoorOpen, Sparkles, X } from 'lucide-react';

interface RegionInteriorModalProps {
  name: string;
  summary: string;
  onPulseInside: () => void;
  onCollectNearby: () => void;
  hasNearbyCollectible: boolean;
  onClose: () => void;
}

export const RegionInteriorModal: React.FC<RegionInteriorModalProps> = ({
  name,
  summary,
  onPulseInside,
  onCollectNearby,
  hasNearbyCollectible,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06090f]/86 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-sky-400/35 bg-[#101826] p-6 text-[#f4f1ea] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-sky-300">
              Inside Location
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">{name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Leave Interior"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white/75 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-white/85 leading-relaxed">{summary}</p>

        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onPulseInside}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2 text-xs font-bold text-[#0b1018] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Listen / Echo Pulse</span>
          </button>
          {hasNearbyCollectible && (
            <button
              type="button"
              onClick={onCollectNearby}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e59a24] hover:bg-[#f3b444] px-4 py-2 text-xs font-bold text-[#0d1117] cursor-pointer"
            >
              <span>Collect Echo Stone</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            <span>Return Outside</span>
          </button>
        </div>
      </div>
    </div>
  );
};

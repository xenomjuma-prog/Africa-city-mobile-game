import React, { useState } from 'react';
import { BookOpen, Film, History, Play, RotateCcw, Settings, Sparkles, Users, WifiOff } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  hasSave: boolean;
  savedAtLabel: string | null;
  isOnline: boolean;
  isLegacySave?: boolean;
  updateRequired?: boolean;
  onPlay: () => void;
  onNewGame: () => void;
  onWatchIntro: () => void;
  onOpenSettings: () => void;
  onOpenCharacters: () => void;
  onStartChroniclesFromLegacy?: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSave,
  savedAtLabel,
  isOnline,
  isLegacySave = false,
  updateRequired = false,
  onPlay,
  onNewGame,
  onWatchIntro,
  onOpenSettings,
  onOpenCharacters,
  onStartChroniclesFromLegacy,
}) => {
  const [showLegacyModal, setShowLegacyModal] = useState(false);

  const handlePrimaryClick = () => {
    if (updateRequired) return;
    if (hasSave && isLegacySave) {
      setShowLegacyModal(true);
      return;
    }
    onPlay();
  };

  return (
    <div className="safe-menu-pad fixed inset-0 z-30 flex flex-col justify-between overflow-y-auto bg-gradient-to-r from-[#0d1117]/95 via-[#0d1117]/65 to-transparent sm:p-10 md:p-14">
      {/* Top quiet header row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-white/75 tracking-wide">
          <span className="font-semibold text-[#f3b444]">Mji Mkuu</span>
          <span aria-hidden="true">·</span>
          <span>Ten Districts</span>
          <span aria-hidden="true">·</span>
          <span>The Mji Mkuu Chronicles</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#38bdf8]">Season 1: A New Beginning</span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {!isOnline && (
            <span className="flex items-center gap-1.5 text-xs text-amber-300">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Offline</span>
            </span>
          )}
          <PWAInstallButton />
        </div>
      </div>

      {/* Main Focal Editorial Lockup */}
      <div className="max-w-xl my-auto py-4">
        <div className="h-1 w-14 bg-[#e59a24] mb-4" />
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.26em] text-[#f3b444] font-semibold mb-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#38bdf8]" />
          <span>The Mji Mkuu Chronicles · Season 1</span>
        </div>
        <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-bold tracking-tight text-[#f9f6ef] leading-[0.9] text-balance drop-shadow-[0_6px_28px_rgba(0,0,0,0.6)]">
          AFRICA CITY
        </h1>
        <p className="mt-4 max-w-md text-sm sm:text-base text-white/85 leading-relaxed">
          Step into Mji Mkuu as Juma — an ambitious open-world African metropolis. Explore 10 connected districts, drive customized Nganyas, establish businesses, investigate confidential historical records, and make consequential decisions that shape the future.
        </p>

        {isLegacySave && (
          <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs">
            <History className="h-3.5 w-3.5" />
            <span>Archived Jacaranda Ledger save detected. Ready to start Chronicles or resume.</span>
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={updateRequired}
            onClick={handlePrimaryClick}
            className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-[#e59a24] px-7 text-base font-bold text-[#0d1117] hover:bg-[#f3b444] active:scale-[0.98] transition-all shadow-lg cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>
              {updateRequired
                ? 'Update Required'
                : !hasSave
                ? 'Start Chronicles'
                : isLegacySave
                ? 'Select Campaign'
                : 'Continue Chronicles'}
            </span>
          </button>

          <button
            type="button"
            disabled={updateRequired}
            onClick={onWatchIntro}
            className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-[#e59a24]/60 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Film className="h-4 w-4 text-[#38bdf8]" />
            <span>{hasSave ? 'Replay Introduction' : 'Watch Intro'}</span>
          </button>

          {hasSave && (
            <button
              type="button"
              disabled={updateRequired}
              onClick={onNewGame}
              className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <RotateCcw className="h-4 w-4 text-white/70" />
              <span>New Game</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCharacters}
            className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-[#e59a24]/60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="h-4 w-4 text-[#f3b444]" />
            <span>3D Characters</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings className="h-4 w-4 text-white/70" />
            <span>Settings</span>
          </button>
        </div>

        {hasSave && savedAtLabel && (
          <p className="mt-3 text-xs text-white/55 font-mono-num">
            Last saved locally · {savedAtLabel}
          </p>
        )}
      </div>

      {/* Legacy Campaign Selection Modal */}
      {showLegacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="max-w-md w-full bg-[#111620] border border-amber-500/40 rounded-xl p-6 shadow-2xl text-white">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold uppercase tracking-wider mb-2">
              <BookOpen className="h-4 w-4" />
              <span>Campaign Selection</span>
            </div>
            <h2 className="text-xl font-bold font-display text-white mb-2">
              The Mji Mkuu Chronicles is Ready
            </h2>
            <p className="text-sm text-white/80 leading-relaxed mb-6">
              We detected an existing save from the archived <em>Jacaranda Ledger</em>. You can begin Juma’s new 8-season master campaign or continue playing the legacy storyline.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setShowLegacyModal(false);
                  onStartChroniclesFromLegacy?.();
                }}
                className="w-full flex flex-col text-left p-3.5 rounded-lg bg-[#e59a24] text-[#0d1117] font-semibold hover:bg-[#f3b444] transition-colors cursor-pointer shadow-md"
              >
                <span className="text-base font-bold flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Start The Mji Mkuu Chronicles (Recommended)
                </span>
                <span className="text-xs text-[#0d1117]/85 mt-0.5">
                  Begins Season 1: A New Beginning at Central Station. Preserves your money, vehicles, and achievements.
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowLegacyModal(false);
                  onPlay();
                }}
                className="w-full flex flex-col text-left p-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 transition-colors cursor-pointer"
              >
                <span className="text-sm font-semibold text-white/95 flex items-center gap-2">
                  <History className="h-4 w-4 text-white/70" />
                  Continue Archived Jacaranda Ledger
                </span>
                <span className="text-xs text-white/60 mt-0.5">
                  Resume your previous Chapter progress in the original archived campaign.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowLegacyModal(false)}
                className="w-full py-2 text-xs text-white/50 hover:text-white/80 text-center transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom quiet footer metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/60">
        <div className="flex flex-wrap items-center gap-2">
          <span>Offline Single-Player</span>
          <span aria-hidden="true">·</span>
          <span>Touch Joystick &amp; Driving Controls</span>
          <span aria-hidden="true">·</span>
          <span>WASD / Mouse Orbit Supported</span>
        </div>
        <span>Original World · Fictional Currency (KSh)</span>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { BookOpen, Film, History, Play, RotateCcw, Settings, Sparkles, Users, WifiOff } from 'lucide-react';
import {
  ACTIVE_CAMPAIGN_SHORT_TITLE,
  ACTIVE_CAMPAIGN_SUBTITLE,
  ACTIVE_CAMPAIGN_TITLE,
} from '../../game/story/StoryCatalog';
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
  onMigrateLegacySave?: () => void;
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
  onMigrateLegacySave,
}) => {
  const [showMigrationModal, setShowMigrationModal] = useState(false);

  const handlePrimaryClick = () => {
    if (updateRequired) return;
    if (hasSave && isLegacySave) {
      setShowMigrationModal(true);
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
          <span>{ACTIVE_CAMPAIGN_SHORT_TITLE}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#38bdf8]">{ACTIVE_CAMPAIGN_SUBTITLE}</span>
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
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-[#f3b444] font-semibold mb-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#38bdf8]" />
          <span>{ACTIVE_CAMPAIGN_TITLE}</span>
        </div>
        <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-bold tracking-tight text-[#f9f6ef] leading-[0.9] text-balance drop-shadow-[0_6px_28px_rgba(0,0,0,0.6)]">
          AFRICA CITY
        </h1>
        <p className="mt-4 max-w-md text-sm sm:text-base text-white/85 leading-relaxed">
          Enter Mji Mkuu under the official campaign — <strong>{ACTIVE_CAMPAIGN_TITLE}</strong>. Explore all 10 districts, drive customized Nganyas, ride Metro-Rail and aircraft, step inside city buildings, and step into Juma’s investigation surrounding the Mji Accord, the erased Third Family, the Echo Stones, and David &ldquo;Mzee&rdquo; Wanjiru’s disappearance.
        </p>

        {isLegacySave && (
          <div className="mt-3.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs">
            <History className="h-3.5 w-3.5" />
            <span>Previous campaign save detected. Backup &amp; migrate safely to Echoes of Mji Mkuu.</span>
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
                ? 'Start Echoes of Mji Mkuu'
                : isLegacySave
                ? 'Migrate Save & Play'
                : 'Continue Echoes of Mji Mkuu'}
            </span>
          </button>

          <button
            type="button"
            disabled={updateRequired}
            onClick={onWatchIntro}
            className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-[#e59a24]/60 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Film className="h-4 w-4 text-[#38bdf8]" />
            <span>{hasSave ? 'Replay Prologue' : 'Watch Intro'}</span>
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

      {/* Non-destructive Legacy Save Migration Modal (Echoes is the sole active campaign) */}
      {showMigrationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="max-w-md w-full bg-[#111620] border border-amber-500/40 rounded-xl p-6 shadow-2xl text-white">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold uppercase tracking-wider mb-2">
              <BookOpen className="h-4 w-4" />
              <span>Save Migration</span>
            </div>
            <h2 className="text-xl font-bold font-display text-white mb-2">
              {ACTIVE_CAMPAIGN_TITLE}
            </h2>
            <p className="text-sm text-white/80 leading-relaxed mb-6">
              An existing save from an archived campaign was detected. Previous campaigns are preserved in archive storage and are no longer active. Migrating safely backs up your full original save first and keeps your cash, vehicles, outfits, housing, discovered streets, side missions, and settings intact.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setShowMigrationModal(false);
                  onMigrateLegacySave?.();
                }}
                className="w-full flex flex-col text-left p-3.5 rounded-lg bg-[#e59a24] text-[#0d1117] font-semibold hover:bg-[#f3b444] transition-colors cursor-pointer shadow-md"
              >
                <span className="text-base font-bold flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Backup &amp; Continue in Echoes of Mji Mkuu
                </span>
                <span className="text-xs text-[#0d1117]/85 mt-0.5">
                  Stores your previous save snapshot safely and launches the sole active campaign.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowMigrationModal(false)}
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

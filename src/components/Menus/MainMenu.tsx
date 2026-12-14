import React from 'react';
import { Film, Play, RotateCcw, Settings, Users, WifiOff } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  hasSave: boolean;
  savedAtLabel: string | null;
  isOnline: boolean;
  onPlay: () => void;
  onNewGame: () => void;
  onWatchIntro: () => void;
  onOpenSettings: () => void;
  onOpenCharacters: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSave,
  savedAtLabel,
  isOnline,
  onPlay,
  onNewGame,
  onWatchIntro,
  onOpenSettings,
  onOpenCharacters,
}) => {
  return (
    <div className="safe-menu-pad fixed inset-0 z-30 flex flex-col justify-between overflow-y-auto bg-gradient-to-r from-[#0d1117]/90 via-[#0d1117]/48 to-transparent sm:p-10 md:p-14">
      {/* Top quiet header row */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-white/75 tracking-wide">
          <span className="font-semibold text-[#f3b444]">Mji Mkuu</span>
          <span aria-hidden="true">·</span>
          <span>Six Districts</span>
          <span aria-hidden="true">·</span>
          <span>Branching Story Mode</span>
          <span aria-hidden="true">·</span>
          <span>18 Missions</span>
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
      <div className="max-w-lg my-auto py-4">
        <div className="h-1 w-14 bg-[#e59a24] mb-4" />
        <div className="text-xs uppercase tracking-[0.26em] text-[#f3b444] font-semibold mb-1.5">
          The Jacaranda Ledger
        </div>
        <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-bold tracking-tight text-[#f9f6ef] leading-[0.9] text-balance drop-shadow-[0_6px_28px_rgba(0,0,0,0.6)]">
          AFRICA CITY
        </h1>
        <p className="mt-4 max-w-md text-sm sm:text-base text-white/85 leading-relaxed">
          Six Districts · Branching Story Mode · 18 Missions. Step into Mji Mkuu as Juma, meet eleven original characters in English, Kiswahili, and Sheng, and shape the city’s future across three endings.
        </p>

        {/* Action buttons */}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onPlay}
            className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-[#e59a24] px-7 text-base font-bold text-[#0d1117] hover:bg-[#f3b444] active:scale-[0.98] transition-all shadow-lg cursor-pointer whitespace-nowrap"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>{hasSave ? 'Continue Game' : 'Start Story'}</span>
          </button>

          {hasSave && (
            <button
              type="button"
              onClick={onWatchIntro}
              className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-[#e59a24]/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Film className="h-4 w-4 text-[#f3b444]" />
              <span>Watch Intro</span>
            </button>
          )}

          {hasSave && (
            <button
              type="button"
              onClick={onNewGame}
              className="game-surface inline-flex h-12 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-white/90 hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap"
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

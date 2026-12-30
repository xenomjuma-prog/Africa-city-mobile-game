import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  BusFront,
  Camera,
  Clock,
  CloudRain,
  Compass,
  DoorOpen,
  Flame,
  Home,
  MapPin,
  Menu,
  Moon,
  Plane,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunset,
  TrainFront,
  Waves,
  WifiOff,
  X,
} from 'lucide-react';
import { getObjectiveDisplayLabel } from '../../game/missions/MissionSystem';
import type {
  GameSettings,
  GameToast,
  HudSnapshot,
  MissionTitleCard,
  NearbyInteraction,
} from '../../game/types';
import { MissionTitleBanner } from '../Cinematic/MissionTitleBanner';
import type { PauseTab } from '../Menus/PauseMenu';
import { MiniMap } from '../MiniMap/MiniMap';
import {
  DrivingControls,
  FlightControls,
  MatatuRideControls,
  OnFootActionButtons,
  TrainControls,
} from '../MobileControls/ActionButtons';
import { VirtualJoystick } from '../MobileControls/VirtualJoystick';

function formatTimer(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function formatServicePrompt(service: NearbyInteraction): string {
  if (service.kind === 'interior') return service.label.startsWith('Enter') ? service.label : `Enter ${service.label}`;
  if (service.kind === 'exit_interior') return service.label.startsWith('Exit') ? service.label : `Exit ${service.label}`;
  if (
    service.kind === 'interior_prop' ||
    service.kind === 'housing' ||
    service.kind === 'garage' ||
    service.kind === 'train_station' ||
    service.kind === 'matatu_ride' ||
    service.kind === 'helicopter' ||
    service.kind === 'aeroplane'
  ) {
    return service.label;
  }
  return `Open ${service.label}`;
}

interface GameHUDProps {
  hud: HudSnapshot;
  settings: GameSettings;
  buildings: Array<{ x: number; z: number; w: number; d: number; color: string }>;
  isOnline: boolean;
  sprintToggled: boolean;
  toast: GameToast | null;
  titleCard: MissionTitleCard | null;
  onJoystick: (x: number, y: number) => void;
  onToggleSprint: () => void;
  onJumpChange: (pressed: boolean) => void;
  onInteract: () => void;
  onServiceAction: (service: NearbyInteraction) => void;
  onExitInterior: () => void;
  onVehicleToggle: () => void;
  onDriveUpdate: (
    throttle: number,
    reverse: number,
    steer: number,
    brake: boolean,
    horn: boolean
  ) => void;
  onFlightUpdate: (next: {
    steer: number;
    forward: number;
    climb: boolean;
    descend: boolean;
    throttleUp: boolean;
    throttleDown: boolean;
    brake: boolean;
  }) => void;
  onCycleTransportCamera: () => void;
  onToggleTrainHold: () => void;
  onSelectTrainDestination: (stationId: string | null) => void;
  onSkipTrainStation: () => void;
  onTrainHorn: () => void;
  onAutoLineupAircraft: () => void;
  onToggleAircraftGear: () => void;
  onToggleAircraftSeat: () => void;
  onToggleMatatuMusic: () => void;
  onSkipMatatuStage: () => void;
  onMatatuHorn: () => void;
  onExitTransport: () => void;
  onOpenHousing: () => void;
  onOpenPause: (tab?: PauseTab) => void;
  onOpenAtlas?: () => void;
  onOpenJournal?: () => void;
  onTriggerEchoPulse?: () => void;
  onCollectEchoItem?: () => void;
  onTalkRegionNpc?: () => void;
  onEnterRegionInterior?: () => void;
  onInteractRegionalInteriorProp?: () => void;
  onSetupCamp?: () => void;
  onUseTravelGate?: () => void;
  onBossAction?: (befriend?: boolean) => void;
  onPhotographWildlife?: () => void;
  onListenEcho?: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  settings,
  buildings,
  isOnline,
  sprintToggled,
  toast,
  titleCard,
  onJoystick,
  onToggleSprint,
  onJumpChange,
  onInteract,
  onServiceAction,
  onExitInterior,
  onVehicleToggle,
  onDriveUpdate,
  onFlightUpdate,
  onCycleTransportCamera,
  onToggleTrainHold,
  onSelectTrainDestination,
  onSkipTrainStation,
  onTrainHorn,
  onAutoLineupAircraft,
  onToggleAircraftGear,
  onToggleAircraftSeat,
  onToggleMatatuMusic,
  onSkipMatatuStage,
  onMatatuHorn,
  onExitTransport,
  onOpenHousing,
  onOpenPause,
  onOpenAtlas,
  onOpenJournal,
  onTriggerEchoPulse,
  onCollectEchoItem,
  onTalkRegionNpc,
  onEnterRegionInterior,
  onInteractRegionalInteriorProp,
  onSetupCamp,
  onUseTravelGate,
  onBossAction,
  onPhotographWildlife,
  onListenEcho,
}) => {
  const [hideRotateHint, setHideRotateHint] = useState(false);
  const showTouch = settings.showTouchControls !== 'hidden';
  const transport = hud.transport && hud.transport.mode !== 'none' ? hud.transport : null;
  const inTransport = Boolean(transport);
  const TimeIcon =
    hud.weather === 'rain'
      ? CloudRain
      : hud.timePeriod === 'Night'
      ? Moon
      : hud.timePeriod === 'Evening'
      ? Sunset
      : Sun;

  const objectiveLabel = hud.activeObjective
    ? getObjectiveDisplayLabel(hud.activeObjective, hud.story.decisions)
    : 'All story missions completed — explore Mji Mkuu!';

  const timerUrgent = hud.missionTimerSec !== null && hud.missionTimerSec < 25;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* TOP BAR: Left Mini-Map + Mission | Right Wallet / Time / Actions */}
      <div className="safe-hud-top flex items-start justify-between gap-3 sm:p-4">
        {/* Top-Left: MiniMap + compact HP/Stamina + active objective */}
        <div className="flex items-start gap-2.5 sm:gap-3">
          <div className="flex flex-col gap-1">
            <MiniMap
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerYaw={hud.playerYaw}
              entities={hud.minimapEntities}
              buildings={buildings}
              activeRegionId={hud.activeRegionId}
              onClick={() => onOpenPause('map')}
              size={108}
            />
            {/* Health & Stamina slim bars directly aligned to minimap width */}
            <div className="grid grid-cols-2 gap-1" style={{ width: 108 }}>
              <div className="h-1.5 overflow-hidden rounded-xs bg-black/70" title={`Health ${hud.health}%`}>
                <div
                  className="h-full bg-[#2f7d4f] transition-transform origin-left"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.health / 100))})` }}
                />
              </div>
              <div className="h-1.5 overflow-hidden rounded-xs bg-black/70" title={`Stamina ${hud.stamina}%`}>
                <div
                  className="h-full bg-[#e59a24] transition-transform origin-left"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.stamina / 100))})` }}
                />
              </div>
            </div>
            {hud.activeRegionId && hud.activeRegionId !== 'mji_mkuu' && (
              <div
                className="truncate rounded-xs bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[#f3b444] text-center"
                style={{ width: 108 }}
              >
                {hud.activeRegionName ?? hud.activeRegionId}
              </div>
            )}
          </div>

          {/* Compact mission objective readout */}
          <div className="hidden sm:flex flex-col gap-1 max-w-[285px]">
            <button
              type="button"
              onClick={() => onOpenPause('missions')}
              className="pointer-events-auto game-surface rounded-lg px-3 py-2 text-left hover:border-[#e59a24]/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#f3b444] font-semibold">
                <span className="truncate">
                  Ch. {hud.story.currentChapter} ·{' '}
                  {hud.activeMission ? `${hud.activeMission.code} · ${hud.activeMission.title}` : 'Free Roam'}
                </span>
                {hud.objectiveDistance !== null && (
                  <span className="font-mono-num shrink-0 text-white/80">{hud.objectiveDistance}m</span>
                )}
              </div>
              <div className="mt-0.5 text-xs text-[#f4f1ea] leading-snug line-clamp-2">
                {objectiveLabel}
              </div>
              {hud.missionTimerSec !== null && (
                <div
                  className={`mt-1 flex items-center gap-1 font-mono-num text-[11px] font-semibold ${
                    timerUrgent ? 'text-red-300' : 'text-amber-300'
                  }`}
                >
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>Time remaining · {formatTimer(hud.missionTimerSec)}</span>
                </div>
              )}
            </button>

            <div className="flex items-center gap-2 px-1 text-[11px] text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <MapPin className="h-3 w-3 text-[#e59a24] shrink-0" />
              <span className="truncate">
                {hud.activeInteriorName
                  ? `${hud.activeInteriorName} · Indoors`
                  : hud.activeRegionId && hud.activeRegionId !== 'mji_mkuu'
                  ? `${hud.activeRegionName} · ${hud.activeRegionWeather ?? 'clear'}`
                  : hud.districtName}
              </span>
            </div>

            {hud.activeInteriorId && (
              <button
                type="button"
                onClick={onExitInterior}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-[#e59a24]/50 px-2.5 py-1 text-[11px] font-semibold text-[#f3b444] hover:border-[#e59a24] cursor-pointer"
              >
                <DoorOpen className="h-3.5 w-3.5" />
                <span>Exit to Street</span>
              </button>
            )}

            {!hud.housing.rentedHomeId && hud.activeMission?.id === 'ep02_place_to_call_home' && (
              <button
                type="button"
                onClick={onOpenHousing}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-[#e59a24]/60 px-2.5 py-1 text-[11px] font-semibold text-[#f3b444] hover:border-[#e59a24] cursor-pointer"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Open Housing Board</span>
              </button>
            )}

            {/* Contextual regional Echoes interactables */}
            {hud.nearbyCollectible && onCollectEchoItem && (
              <button
                type="button"
                onClick={onCollectEchoItem}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-sky-400/70 bg-sky-950/60 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:border-sky-300 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Collect {hud.nearbyCollectible.label}</span>
              </button>
            )}
            {hud.nearbyRegionNpc && onTalkRegionNpc && (
              <button
                type="button"
                onClick={onTalkRegionNpc}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-amber-400/60 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:border-amber-300 cursor-pointer"
              >
                <span>Talk: {hud.nearbyRegionNpc.name}</span>
              </button>
            )}
            {hud.nearbyRegionInterior && onEnterRegionInterior && (
              <button
                type="button"
                onClick={onEnterRegionInterior}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-emerald-400/60 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:border-emerald-300 cursor-pointer"
              >
                <DoorOpen className="h-3.5 w-3.5" />
                <span>Enter {hud.nearbyRegionInterior.name}</span>
              </button>
            )}
            {hud.nearbyRegionalInteriorProp && onInteractRegionalInteriorProp && (
              <button
                type="button"
                onClick={onInteractRegionalInteriorProp}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-sky-400/70 px-2.5 py-1 text-[11px] font-semibold text-sky-100 hover:border-sky-300 cursor-pointer"
              >
                <span>{hud.nearbyRegionalInteriorProp.label}</span>
              </button>
            )}
            {hud.nearbyCamp && onSetupCamp && (
              <button
                type="button"
                onClick={onSetupCamp}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-orange-400/60 px-2.5 py-1 text-[11px] font-semibold text-orange-200 hover:border-orange-300 cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>Rest &amp; Save at Camp</span>
              </button>
            )}
            {hud.nearbyTravelGate && onUseTravelGate && (
              <button
                type="button"
                onClick={onUseTravelGate}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-fuchsia-400/60 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-200 hover:border-fuchsia-300 cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>{hud.nearbyTravelGate.label}</span>
              </button>
            )}
            {hud.nearbyBoss && onBossAction && (
              <div className="pointer-events-auto flex items-center gap-1.5 mt-0.5">
                <button
                  type="button"
                  onClick={() => onBossAction(false)}
                  className="game-surface flex items-center gap-1 rounded-md border-red-400/70 bg-red-950/60 px-2.5 py-1 text-[11px] font-semibold text-red-200 hover:border-red-300 cursor-pointer"
                >
                  <span>Strike {hud.nearbyBoss.name} ({hud.nearbyBoss.hp})</span>
                </button>
                {hud.nearbyBoss.id === 'boss_lake_monster' && (
                  <button
                    type="button"
                    onClick={() => onBossAction(true)}
                    className="game-surface rounded-md border-teal-400/70 bg-teal-950/60 px-2.5 py-1 text-[11px] font-semibold text-teal-200 cursor-pointer"
                  >
                    Befriend
                  </button>
                )}
              </div>
            )}
            {hud.nearbyWildlife && onPhotographWildlife && (
              <button
                type="button"
                onClick={onPhotographWildlife}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-cyan-400/70 bg-cyan-950/60 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:border-cyan-300 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Photograph {hud.nearbyWildlife.label}</span>
              </button>
            )}
            {hud.nearbyListenObject && onListenEcho && (
              <button
                type="button"
                onClick={onListenEcho}
                className="pointer-events-auto self-start mt-0.5 game-surface flex items-center gap-1.5 rounded-md border-violet-400/70 bg-violet-950/60 px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:border-violet-300 cursor-pointer"
              >
                <Waves className="h-3.5 w-3.5" />
                <span>
                  Echo Listen: {hud.nearbyListenObject.label} ({hud.nearbyListenObject.energyCost})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Top-Right: Clean Player Wallet, Time, Story Journal, Shop & Pause buttons */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="game-surface flex items-center gap-2.5 sm:gap-3 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs">
              <span className="font-mono-num font-semibold text-[#f3b444] whitespace-nowrap">
                KSh {hud.currency.toLocaleString()}
              </span>
              <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>
              <span className="hidden md:inline font-mono-num text-white/80 whitespace-nowrap">
                Lvl {hud.level}
              </span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="flex items-center gap-1 font-mono-num text-white/90 whitespace-nowrap">
                <TimeIcon className="h-3.5 w-3.5 text-[#f3b444]" />
                {hud.timeFormatted}
              </span>
            </div>

            {onTriggerEchoPulse && (
              <button
                type="button"
                onClick={onTriggerEchoPulse}
                aria-label="Echo Pulse"
                title="Echo Pulse (20 Echo Energy)"
                className="pointer-events-auto game-surface flex h-9 w-9 items-center justify-center rounded-lg text-sky-300 hover:border-sky-400/70 hover:text-sky-200 transition-colors cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
              </button>
            )}

            {onOpenAtlas && (
              <button
                type="button"
                onClick={onOpenAtlas}
                aria-label="Open World Atlas"
                title="World Atlas (8 Regions)"
                className="pointer-events-auto game-surface flex h-9 w-9 items-center justify-center rounded-lg text-[#f3b444] hover:border-[#e59a24]/70 transition-colors cursor-pointer"
              >
                <Compass className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => (onOpenJournal ? onOpenJournal() : onOpenPause('story'))}
              aria-label="Open Echoes Journal"
              title="Echoes Journal (25 Episodes · 6 Endings)"
              className="pointer-events-auto game-surface flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:border-[#e59a24]/60 hover:text-[#f3b444] transition-colors cursor-pointer"
            >
              <BookOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenPause('shop')}
              aria-label="Open Shop and Wardrobe"
              title="Shops & Wardrobe"
              className="pointer-events-auto game-surface flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:border-[#e59a24]/60 hover:text-[#f3b444] transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenPause('overview')}
              aria-label="Pause Menu"
              className="pointer-events-auto game-surface flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-white hover:border-[#e59a24]/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Menu className="h-4 w-4" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>

          {/* Mobile compact objective + timer line */}
          {hud.activeObjective && (
            <button
              type="button"
              onClick={() => onOpenPause('missions')}
              className="pointer-events-auto sm:hidden game-surface rounded-md px-2.5 py-1 text-right text-[11px] text-[#f4f1ea] max-w-[215px]"
            >
              <div className="flex items-center justify-end gap-1.5 text-[#f3b444] font-semibold">
                <span>Ch.{hud.story.currentChapter}</span>
                {hud.objectiveDistance !== null && (
                  <span className="font-mono-num">· {hud.objectiveDistance}m</span>
                )}
                {hud.missionTimerSec !== null && (
                  <span className={`font-mono-num ${timerUrgent ? 'text-red-300' : 'text-amber-300'}`}>
                    · {formatTimer(hud.missionTimerSec)}
                  </span>
                )}
              </div>
              <div className="truncate">{objectiveLabel}</div>
            </button>
          )}

          {/* Mobile quick exit interior button */}
          {hud.activeInteriorId && (
            <button
              type="button"
              onClick={onExitInterior}
              className="pointer-events-auto sm:hidden game-surface flex items-center gap-1.5 rounded-md border-[#e59a24]/60 px-2.5 py-1.5 text-[11px] font-semibold text-[#f3b444] cursor-pointer"
            >
              <DoorOpen className="h-3.5 w-3.5" />
              <span>Exit Building</span>
            </button>
          )}

          {/* Mobile Housing Board button during Mission 01 home search */}
          {!hud.housing.rentedHomeId && hud.activeMission?.id === 'echoes_01_foundation' && (
            <button
              type="button"
              onClick={onOpenHousing}
              className="pointer-events-auto sm:hidden game-surface flex items-center gap-1.5 rounded-md border-[#e59a24]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#f3b444] cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Housing Board</span>
            </button>
          )}

          {!isOnline && (
            <div className="flex items-center gap-1.5 rounded-md bg-[#b45309] px-2.5 py-1 text-[11px] font-medium text-white">
              <WifiOff className="h-3 w-3 shrink-0" />
              <span>Offline Mode</span>
            </div>
          )}

          {/* Non-blocking portrait hint for phones held vertically */}
          {!hideRotateHint && (
            <div className="pointer-events-auto hidden max-sm:portrait:flex items-center gap-1.5 rounded-md border border-white/15 bg-[rgba(13,17,23,0.88)] px-2.5 py-1 text-[11px] text-white/85">
              <RotateCw className="h-3 w-3 text-[#f3b444] shrink-0" />
              <span>Rotate to landscape</span>
              <button
                type="button"
                aria-label="Dismiss rotate hint"
                onClick={() => setHideRotateHint(true)}
                className="ml-0.5 text-white/50 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* NON-BLOCKING CINEMATIC MISSION / CHAPTER TITLE BANNER */}
      <MissionTitleBanner card={titleCard} />

      {/* TOAST NOTIFICATION (Mission / Objective / Purchase) */}
      {toast && !titleCard && (
        <div className="pointer-events-none fixed left-1/2 top-16 sm:top-5 z-30 -translate-x-1/2">
          <div
            className={`rounded-lg px-4 py-2 text-center shadow-xl border ${
              toast.tone === 'gold'
                ? 'bg-[rgba(18,22,28,0.94)] border-[#e59a24] text-[#f7c85c]'
                : toast.tone === 'green'
                ? 'bg-[rgba(15,32,24,0.94)] border-[#2f7d4f] text-emerald-200'
                : toast.tone === 'warn'
                ? 'bg-[rgba(40,18,14,0.95)] border-red-400/70 text-red-200'
                : 'bg-[rgba(13,17,23,0.92)] border-white/20 text-[#f4f1ea]'
            }`}
          >
            <div className="font-display text-lg font-bold tracking-wide leading-tight whitespace-nowrap">
              {toast.title}
            </div>
            {toast.detail && (
              <div className="mt-0.5 text-xs text-white/85 whitespace-nowrap">{toast.detail}</div>
            )}
          </div>
        </div>
      )}

      {/* CONTEXTUAL KEYBOARD INTERACTION PROMPT (Bottom center, unobtrusive) */}
      {!hud.inVehicle && !inTransport && (hud.nearbyNpc || hud.nearbyVehicle || hud.nearbyService) && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-20 -translate-x-1/2 hidden md:flex items-center gap-3">
          {hud.nearbyNpc && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto game-surface flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs text-white hover:border-[#2f7d4f] cursor-pointer whitespace-nowrap"
            >
              <kbd className="rounded bg-[#2f7d4f] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-white">
                E
              </kbd>
              <span className="font-semibold">{hud.nearbyNpc.label}</span>
              {hud.nearbyNpc.sublabel && (
                <span className="text-white/60">· {hud.nearbyNpc.sublabel}</span>
              )}
            </button>
          )}
          {hud.nearbyVehicle && (
            <button
              type="button"
              onClick={onVehicleToggle}
              className="pointer-events-auto game-surface flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs text-white hover:border-[#e59a24] cursor-pointer whitespace-nowrap"
            >
              <kbd className="rounded bg-[#e59a24] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[#0d1117]">
                F
              </kbd>
              <span className="font-semibold">{hud.nearbyVehicle.label}</span>
            </button>
          )}
          {!hud.nearbyNpc && hud.nearbyService && (
            <button
              type="button"
              onClick={() => onServiceAction(hud.nearbyService!)}
              className="pointer-events-auto game-surface flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs text-white hover:border-[#e59a24] cursor-pointer whitespace-nowrap"
            >
              <kbd className="rounded bg-[#2f7d4f] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-white">
                E
              </kbd>
              <span className="font-semibold">{formatServicePrompt(hud.nearbyService)}</span>
              {hud.nearbyService.sublabel && (
                <span className="text-white/60">· {hud.nearbyService.sublabel}</span>
              )}
            </button>
          )}
        </div>
      )}

      {/* DIGITAL SPEEDOMETER WHEN DRIVING */}
      {hud.inVehicle && !inTransport && (
        <div className="pointer-events-none safe-bottom-center fixed left-1/2 z-20 -translate-x-1/2">
          <div className="game-surface flex items-baseline gap-2.5 rounded-lg px-4 py-1.5">
            <span className="font-display text-3xl font-bold leading-none text-[#f3b444] font-mono-num">
              {hud.speedKmh}
            </span>
            <span className="text-[11px] font-semibold text-white/65">km/h</span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-xs font-medium text-white/90 whitespace-nowrap">
              {hud.vehicleName}
            </span>
          </div>
        </div>
      )}

      {/* METRO-RAIL TELEMETRY BAR */}
      {transport?.mode === 'train' && (
        <div className="pointer-events-none fixed left-1/2 top-16 sm:top-4 z-20 -translate-x-1/2 max-w-[92vw]">
          <div className="game-surface flex items-center gap-2.5 rounded-lg px-3.5 py-1.5 text-xs">
            <TrainFront className="h-4 w-4 text-[#38bdf8] shrink-0" />
            <span className="font-semibold text-white whitespace-nowrap truncate max-w-[140px] sm:max-w-none">
              {transport.vehicleName}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-[11px] text-sky-200 whitespace-nowrap">
              {transport.isStoppedAtStation
                ? `At ${transport.currentStationName ?? 'Station'}${
                    typeof transport.dwellRemainingSec === 'number'
                      ? ` (${Math.max(0, Math.ceil(transport.dwellRemainingSec))}s)`
                      : ''
                  }`
                : `Next: ${transport.nextStationName ?? 'Loop'}`}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="font-mono-num font-bold text-[#f3b444] whitespace-nowrap">
              {transport.speedKmh} km/h
            </span>
          </div>
        </div>
      )}

      {/* KENYAN MATATU / NGANYA PASSENGER TELEMETRY BAR */}
      {transport?.mode === 'matatu' && (
        <div className="pointer-events-none fixed left-1/2 bottom-16 sm:bottom-[68px] z-20 -translate-x-1/2 max-w-[92vw]">
          <div className="game-surface flex items-center gap-2.5 rounded-lg px-3.5 py-1.5 text-xs">
            <BusFront
              className={`h-4 w-4 shrink-0 ${
                transport.isNganya ? 'text-fuchsia-400' : 'text-emerald-400'
              }`}
            />
            <span className="font-semibold text-white whitespace-nowrap truncate max-w-[155px] sm:max-w-none">
              {transport.vehicleName}
            </span>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="text-[11px] text-emerald-200 whitespace-nowrap">
              {transport.isStoppedAtStage
                ? `At ${transport.currentStageName ?? 'Stage'}${
                    typeof transport.dwellRemainingSec === 'number'
                      ? ` (${Math.max(0, Math.ceil(transport.dwellRemainingSec))}s)`
                      : ''
                  }`
                : `Next: ${transport.nextStageName ?? 'Stage Loop'}`}
            </span>
            {typeof transport.passengerCount === 'number' && (
              <>
                <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>
                <span className="hidden md:inline font-mono-num text-[11px] text-white/75 whitespace-nowrap">
                  {transport.passengerCount} pax
                </span>
              </>
            )}
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="font-mono-num font-bold text-[#f3b444] whitespace-nowrap">
              {transport.speedKmh} km/h
            </span>
          </div>
        </div>
      )}

      {/* AVIATION TELEMETRY BAR (HELICOPTER & AEROPLANE) */}
      {(transport?.mode === 'helicopter' || transport?.mode === 'aeroplane') && (
        <div className="pointer-events-none safe-bottom-center fixed left-1/2 z-15 -translate-x-1/2 flex flex-col items-center gap-1.5">
          {transport.nearBoundary && (
            <div className="flex items-center gap-1.5 rounded-md border border-amber-400/70 bg-[rgba(45,28,8,0.92)] px-2.5 py-1 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
              <AlertTriangle className="h-3.5 w-3.5 text-[#f3b444] shrink-0" />
              <span>Airspace boundary — turning back toward Mji Mkuu</span>
            </div>
          )}
          <div className="game-surface flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 rounded-lg px-3 py-1.5 text-[11px]">
            <span className="flex items-center gap-1 font-semibold text-white whitespace-nowrap">
              <Plane className="h-3.5 w-3.5 text-[#38bdf8]" />
              <span className="hidden md:inline">{transport.vehicleName}</span>
            </span>
            <span className="font-mono-num font-bold text-[#f3b444] whitespace-nowrap">
              {transport.speedKmh} <span className="font-normal text-white/60">km/h</span>
            </span>
            <span className="font-mono-num text-white/90 whitespace-nowrap">
              ALT <strong className="text-sky-300">{transport.altitudeM}m</strong>
            </span>
            <span className="hidden sm:inline font-mono-num text-white/80 whitespace-nowrap">
              HDG {String(transport.headingDeg).padStart(3, '0')}°
            </span>
            {transport.mode === 'helicopter' && typeof transport.rotorRpmPct === 'number' && (
              <span className="font-mono-num text-emerald-300 whitespace-nowrap">
                RPM {transport.rotorRpmPct}%
              </span>
            )}
            {transport.mode === 'aeroplane' && typeof transport.throttlePct === 'number' && (
              <span className="font-mono-num text-emerald-300 whitespace-nowrap">
                THR {transport.throttlePct}%
              </span>
            )}
            {transport.mode === 'aeroplane' && (
              <span
                className={`hidden sm:inline font-mono-num whitespace-nowrap ${
                  transport.gearDown ? 'text-emerald-300' : 'text-white/55'
                }`}
              >
                GEAR {transport.gearDown ? 'DN' : 'UP'}
              </span>
            )}
            {transport.flightPhase && (
              <span className="hidden md:inline uppercase tracking-wider text-[10px] font-semibold text-white/70 whitespace-nowrap">
                {transport.flightPhase}
              </span>
            )}
          </div>
          <div className="hidden lg:flex items-center gap-2 text-[10px] text-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
            {transport.mode === 'helicopter' ? (
              <>
                <span>W/S Move</span>
                <span aria-hidden="true">·</span>
                <span>A/D Turn</span>
                <span aria-hidden="true">·</span>
                <span>Space Climb</span>
                <span aria-hidden="true">·</span>
                <span>Shift Descend</span>
                <span aria-hidden="true">·</span>
                <span>C Cam</span>
                <span aria-hidden="true">·</span>
                <span>V Seat</span>
                <span aria-hidden="true">·</span>
                <span>F Exit</span>
              </>
            ) : (
              <>
                <span>W/S Throttle</span>
                <span aria-hidden="true">·</span>
                <span>A/D Turn</span>
                <span aria-hidden="true">·</span>
                <span>Space Lift</span>
                <span aria-hidden="true">·</span>
                <span>Shift Nose-</span>
                <span aria-hidden="true">·</span>
                <span>G Gear</span>
                <span aria-hidden="true">·</span>
                <span>L Runway</span>
                <span aria-hidden="true">·</span>
                <span>C Cam</span>
                <span aria-hidden="true">·</span>
                <span>F Exit</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* QUIET DESKTOP CONTROLS HINT (Bottom center when nothing nearby) */}
      {!hud.inVehicle && !inTransport && !hud.nearbyNpc && !hud.nearbyVehicle && !hud.nearbyService && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 z-10 hidden lg:flex -translate-x-1/2 items-center gap-2 text-[11px] text-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
          <span>WASD Move</span>
          <span aria-hidden="true">·</span>
          <span>Shift Run</span>
          <span aria-hidden="true">·</span>
          <span>Space Jump</span>
          <span aria-hidden="true">·</span>
          <span>Drag Camera</span>
          <span aria-hidden="true">·</span>
          <span>E Talk / Enter</span>
          <span aria-hidden="true">·</span>
          <span>F Drive</span>
        </div>
      )}

      {/* MOBILE / TOUCH CONTROLS */}
      {showTouch && !hud.inVehicle && !inTransport && (
        <div className="pointer-events-none safe-hud-bottom fixed inset-x-0 z-20 flex items-end justify-between sm:px-6">
          <VirtualJoystick onChange={onJoystick} size={118} />
          <OnFootActionButtons
            isSprinting={sprintToggled || hud.isSprinting}
            onToggleSprint={onToggleSprint}
            onJumpChange={onJumpChange}
            onInteract={onInteract}
            onServiceAction={onServiceAction}
            onVehicleToggle={onVehicleToggle}
            nearbyNpc={hud.nearbyNpc}
            nearbyVehicle={hud.nearbyVehicle}
            nearbyService={hud.nearbyService}
          />
        </div>
      )}

      {showTouch && hud.inVehicle && !inTransport && (
        <DrivingControls onDriveUpdate={onDriveUpdate} onExitVehicle={onVehicleToggle} />
      )}

      {transport?.mode === 'train' && (
        <TrainControls
          transport={transport}
          onSelectDestination={(stationId) =>
            onSelectTrainDestination(
              transport.targetDestinationId === stationId ? null : stationId
            )
          }
          onToggleHold={onToggleTrainHold}
          onSkipStation={onSkipTrainStation}
          onHorn={onTrainHorn}
          onCycleCamera={onCycleTransportCamera}
          onExit={onExitTransport}
        />
      )}

      {transport?.mode === 'matatu' && (
        <MatatuRideControls
          transport={transport}
          onToggleMusic={onToggleMatatuMusic}
          onSkipStage={onSkipMatatuStage}
          onHorn={onMatatuHorn}
          onCycleCamera={onCycleTransportCamera}
          onExit={onExitTransport}
        />
      )}

      {(transport?.mode === 'helicopter' || transport?.mode === 'aeroplane') && (
        <FlightControls
          transport={transport}
          showTouchPad={showTouch}
          onFlightUpdate={onFlightUpdate}
          onCycleCamera={onCycleTransportCamera}
          onToggleSeat={onToggleAircraftSeat}
          onToggleGear={onToggleAircraftGear}
          onAutoLineup={onAutoLineupAircraft}
          onExit={onExitTransport}
        />
      )}
    </div>
  );
};

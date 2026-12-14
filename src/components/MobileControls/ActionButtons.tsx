import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BusFront,
  Camera,
  Car,
  Compass,
  DoorOpen,
  FastForward,
  Footprints,
  MessageSquare,
  Music,
  Pause,
  Plane,
  Play,
  ShoppingBag,
  TrainFront,
  Volume2,
  Wrench,
} from 'lucide-react';
import { RAIL_STATIONS } from '../../game/transport/TransportCatalog';
import type { NearbyInteraction, TransportHudState } from '../../game/types';

interface OnFootButtonsProps {
  isSprinting: boolean;
  onToggleSprint: () => void;
  onJumpChange: (pressed: boolean) => void;
  onInteract: () => void;
  onServiceAction?: (service: NearbyInteraction) => void;
  onVehicleToggle: () => void;
  nearbyNpc: NearbyInteraction | null;
  nearbyVehicle: NearbyInteraction | null;
  nearbyService: NearbyInteraction | null;
}

export const OnFootActionButtons: React.FC<OnFootButtonsProps> = ({
  isSprinting,
  onToggleSprint,
  onJumpChange,
  onInteract,
  onServiceAction,
  onVehicleToggle,
  nearbyNpc,
  nearbyVehicle,
  nearbyService,
}) => {
  const [jumpHeld, setJumpHeld] = useState(false);
  const jumpPointerIdRef = useRef<number | null>(null);
  const onJumpChangeRef = useRef(onJumpChange);
  onJumpChangeRef.current = onJumpChange;

  useEffect(() => {
    return () => {
      jumpPointerIdRef.current = null;
      onJumpChangeRef.current(false);
    };
  }, []);

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (jumpPointerIdRef.current !== null) return;
    jumpPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setJumpHeld(true);
    onJumpChange(true);
  };
  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== jumpPointerIdRef.current) return;
    e.stopPropagation();
    jumpPointerIdRef.current = null;
    setJumpHeld(false);
    onJumpChange(false);
  };

  const serviceButtonLabel =
    nearbyService?.kind === 'interior'
      ? 'Enter'
      : nearbyService?.kind === 'exit_interior'
      ? 'Exit'
      : nearbyService?.kind === 'interior_prop'
      ? nearbyService.label.startsWith('Stand')
        ? 'Stand'
        : nearbyService.label.startsWith('Sit')
        ? 'Sit'
        : nearbyService.label.startsWith('Lights')
        ? 'Lights'
        : nearbyService.label.startsWith('Open ') || nearbyService.label.startsWith('Close ')
        ? 'Door'
        : nearbyService.label.startsWith('Rest') || nearbyService.label.startsWith('Check-In')
        ? 'Rest'
        : nearbyService.label.startsWith('Greet') || nearbyService.label.startsWith('Speak')
        ? 'Talk'
        : nearbyService.label.startsWith('Order')
        ? 'Order'
        : nearbyService.label.startsWith('Browse')
        ? 'Browse'
        : 'Use'
      : nearbyService?.kind === 'garage'
      ? 'Repair'
      : nearbyService?.kind === 'train_station'
      ? 'Board Train'
      : nearbyService?.kind === 'matatu_ride'
      ? 'Board Bus'
      : nearbyService?.kind === 'helicopter'
      ? 'Fly Heli'
      : nearbyService?.kind === 'aeroplane'
      ? 'Board Plane'
      : 'Open';

  return (
    <div className="touch-none-strict pointer-events-auto flex flex-col items-end gap-2.5">
      {/* Contextual Interact / Vehicle button row */}
      <div className="flex items-center gap-2.5">
        {nearbyVehicle && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onVehicleToggle();
            }}
            aria-label={nearbyVehicle.label}
            className="flex h-12 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-[#0d1117] bg-[#e59a24] active:scale-95 transition-transform whitespace-nowrap"
          >
            <Car className="h-4 w-4 shrink-0" />
            <span>Drive</span>
          </button>
        )}

        {(nearbyNpc || nearbyService) && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (nearbyNpc) {
                onInteract();
              } else if (nearbyService && onServiceAction) {
                onServiceAction(nearbyService);
              } else {
                onInteract();
              }
            }}
            aria-label={nearbyNpc ? nearbyNpc.label : nearbyService?.label}
            className="flex h-12 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white bg-[#2f7d4f] border border-white/20 active:scale-95 transition-transform whitespace-nowrap"
          >
            {nearbyNpc ? (
              <>
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span>Talk · {nearbyNpc.label.replace('Talk to ', '')}</span>
              </>
            ) : nearbyService?.kind === 'interior' || nearbyService?.kind === 'exit_interior' ? (
              <>
                <DoorOpen className="h-4 w-4 shrink-0" />
                <span>{serviceButtonLabel}</span>
              </>
            ) : nearbyService?.kind === 'garage' ? (
              <>
                <Wrench className="h-4 w-4 shrink-0" />
                <span>{serviceButtonLabel}</span>
              </>
            ) : nearbyService?.kind === 'train_station' ? (
              <>
                <TrainFront className="h-4 w-4 shrink-0" />
                <span>{serviceButtonLabel}</span>
              </>
            ) : nearbyService?.kind === 'matatu_ride' ? (
              <>
                <BusFront className="h-4 w-4 shrink-0" />
                <span>{serviceButtonLabel}</span>
              </>
            ) : nearbyService?.kind === 'helicopter' || nearbyService?.kind === 'aeroplane' ? (
              <>
                <Plane className="h-4 w-4 shrink-0" />
                <span>{serviceButtonLabel}</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span>{serviceButtonLabel}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Primary circular mobile thumb actions: Run toggle + Jump */}
      <div className="flex items-end gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onToggleSprint();
          }}
          aria-pressed={isSprinting}
          aria-label="Toggle Run"
          className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border text-[10px] font-semibold transition-colors active:scale-95 ${
            isSprinting
              ? 'bg-[#e59a24] text-[#0d1117] border-[#f7c85c]'
              : 'bg-[rgba(13,17,23,0.72)] text-white/90 border-white/25'
          }`}
        >
          <Footprints className="h-4 w-4" />
          <span className="mt-0.5 leading-none">Run</span>
        </button>

        <button
          type="button"
          onPointerDown={handleJumpDown}
          onPointerUp={handleJumpUp}
          onPointerCancel={handleJumpUp}
          aria-label="Jump"
          className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border text-[11px] font-semibold transition-colors active:scale-95 ${
            jumpHeld
              ? 'bg-[#e59a24] text-[#0d1117] border-[#f7c85c]'
              : 'bg-[rgba(13,17,23,0.76)] text-white border-white/30'
          }`}
        >
          <ArrowUp className="h-5 w-5" />
          <span className="mt-0.5 leading-none">Jump</span>
        </button>
      </div>
    </div>
  );
};

interface DrivingControlsProps {
  onDriveUpdate: (
    throttle: number,
    reverse: number,
    steer: number,
    brake: boolean,
    horn: boolean
  ) => void;
  onExitVehicle: () => void;
}

export const DrivingControls: React.FC<DrivingControlsProps> = ({
  onDriveUpdate,
  onExitVehicle,
}) => {
  const stateRef = useRef({
    left: false,
    right: false,
    gas: false,
    rev: false,
    brake: false,
    horn: false,
  });
  const pointerIdsRef = useRef<Partial<Record<keyof typeof stateRef.current, number>>>({});
  const onDriveUpdateRef = useRef(onDriveUpdate);
  onDriveUpdateRef.current = onDriveUpdate;
  const [pressed, setPressed] = useState(stateRef.current);

  useEffect(() => {
    return () => {
      pointerIdsRef.current = {};
      onDriveUpdateRef.current(0, 0, 0, false, false);
    };
  }, []);

  const setKey = (key: keyof typeof stateRef.current, val: boolean) => {
    if (stateRef.current[key] === val) return;
    const next = { ...stateRef.current, [key]: val };
    stateRef.current = next;
    setPressed(next);
    const steer = (next.right ? 1 : 0) - (next.left ? 1 : 0);
    onDriveUpdate(next.gas ? 1 : 0, next.rev ? 1 : 0, steer, next.brake, next.horn);
  };

  const bindHold = (key: keyof typeof stateRef.current) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (pointerIdsRef.current[key] !== undefined) return;
      pointerIdsRef.current[key] = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setKey(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (pointerIdsRef.current[key] !== e.pointerId) return;
      e.stopPropagation();
      delete pointerIdsRef.current[key];
      setKey(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (pointerIdsRef.current[key] !== e.pointerId) return;
      e.stopPropagation();
      delete pointerIdsRef.current[key];
      setKey(key, false);
    },
  });

  return (
    <div className="pointer-events-none safe-hud-bottom fixed inset-x-0 z-20 flex items-end justify-between sm:px-6">
      {/* Left side: Steer Left / Right */}
      <div className="touch-none-strict pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Steer Left"
          {...bindHold('left')}
          className={`flex h-15 w-16 items-center justify-center rounded-xl border transition-colors ${
            pressed.left
              ? 'bg-[#e59a24] text-[#0d1117] border-[#f7c85c]'
              : 'bg-[rgba(13,17,23,0.78)] text-white border-white/25'
          }`}
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          aria-label="Steer Right"
          {...bindHold('right')}
          className={`flex h-15 w-16 items-center justify-center rounded-xl border transition-colors ${
            pressed.right
              ? 'bg-[#e59a24] text-[#0d1117] border-[#f7c85c]'
              : 'bg-[rgba(13,17,23,0.78)] text-white border-white/25'
          }`}
        >
          <ArrowRight className="h-6 w-6" />
        </button>
      </div>

      {/* Right side: Exit, Horn, Brake/Rev, Gas */}
      <div className="touch-none-strict pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Horn"
            {...bindHold('horn')}
            className={`flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
              pressed.horn
                ? 'bg-[#facc15] text-[#0d1117] border-yellow-300'
                : 'bg-[rgba(13,17,23,0.8)] text-white/90 border-white/20'
            }`}
          >
            <Volume2 className="h-4 w-4" />
            <span>Horn</span>
          </button>
          <button
            type="button"
            aria-label="Exit Vehicle"
            onPointerDown={(e) => {
              e.stopPropagation();
              onExitVehicle();
            }}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-white/25 bg-[rgba(13,17,23,0.85)] px-3.5 text-xs font-semibold text-white active:scale-95 transition-transform"
          >
            <DoorOpen className="h-4 w-4 text-[#e59a24]" />
            <span>Exit</span>
          </button>
        </div>

        <div className="flex items-end gap-3">
          <button
            type="button"
            aria-label="Brake or Reverse"
            {...bindHold('rev')}
            className={`flex h-14 w-16 flex-col items-center justify-center rounded-xl border text-[10px] font-bold tracking-wide ${
              pressed.rev
                ? 'bg-[#dc2626] text-white border-red-300'
                : 'bg-[rgba(13,17,23,0.78)] text-red-300 border-red-400/40'
            }`}
          >
            <span>BRAKE</span>
            <span className="text-[9px] font-normal opacity-75">REV</span>
          </button>
          <button
            type="button"
            aria-label="Accelerate"
            {...bindHold('gas')}
            className={`flex h-20 w-16 flex-col items-center justify-center rounded-xl border text-xs font-bold tracking-wide ${
              pressed.gas
                ? 'bg-[#2f7d4f] text-white border-emerald-300'
                : 'bg-[rgba(13,17,23,0.82)] text-emerald-300 border-emerald-400/45'
            }`}
          >
            <ArrowUp className="h-5 w-5 mb-0.5" />
            <span>GAS</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface TrainControlsProps {
  transport: TransportHudState;
  onSelectDestination: (stationId: string) => void;
  onToggleHold: () => void;
  onSkipStation: () => void;
  onHorn: () => void;
  onCycleCamera: () => void;
  onExit: () => void;
}

export const TrainControls: React.FC<TrainControlsProps> = ({
  transport,
  onSelectDestination,
  onToggleHold,
  onSkipStation,
  onHorn,
  onCycleCamera,
  onExit,
}) => {
  return (
    <div className="pointer-events-none safe-hud-bottom fixed inset-x-0 z-20 flex flex-col items-center gap-2 px-3 sm:px-6">
      {/* Compact station quick-selector strip */}
      <div className="pointer-events-auto game-surface flex max-w-full items-center gap-1 overflow-x-auto rounded-lg px-2 py-1">
        {RAIL_STATIONS.map((stn) => {
          const isTarget = transport.targetDestinationId === stn.id;
          const isCurrent =
            transport.isStoppedAtStation && transport.currentStationName === stn.shortName;
          return (
            <button
              key={stn.id}
              type="button"
              onClick={() => onSelectDestination(stn.id)}
              className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isCurrent
                  ? 'bg-[#2f7d4f] text-white'
                  : isTarget
                  ? 'bg-[#e59a24] text-[#0d1117]'
                  : 'bg-white/5 text-white/80 hover:bg-white/15'
              }`}
            >
              {stn.code} {stn.shortName}
            </button>
          );
        })}
      </div>

      {/* Main interactive train action bar */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleHold}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white hover:border-[#e59a24] cursor-pointer"
        >
          {transport.isStoppedAtStation ? (
            <>
              <Play className="h-3.5 w-3.5 text-emerald-400" />
              <span>Depart</span>
            </>
          ) : (
            <>
              <Pause className="h-3.5 w-3.5 text-[#f3b444]" />
              <span>{transport.expressHeld ? 'Resume' : 'Hold Next'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onSkipStation}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#f3b444] hover:border-[#e59a24] cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          <span>Express Skip</span>
        </button>

        <button
          type="button"
          onClick={onHorn}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Horn</span>
        </button>

        <button
          type="button"
          onClick={onCycleCamera}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer"
        >
          <Camera className="h-3.5 w-3.5 text-[#38bdf8]" />
          <span>{transport.cameraLabel}</span>
        </button>

        <button
          type="button"
          onClick={onExit}
          className="flex h-10 items-center gap-1.5 rounded-lg border border-white/25 bg-[rgba(13,17,23,0.92)] px-3.5 text-xs font-semibold text-white hover:border-red-400 cursor-pointer"
        >
          <DoorOpen className="h-3.5 w-3.5 text-[#e59a24]" />
          <span>Exit Train</span>
        </button>
      </div>
    </div>
  );
};

interface MatatuRideControlsProps {
  transport: TransportHudState;
  onToggleMusic: () => void;
  onSkipStage: () => void;
  onHorn: () => void;
  onCycleCamera: () => void;
  onExit: () => void;
}

export const MatatuRideControls: React.FC<MatatuRideControlsProps> = ({
  transport,
  onToggleMusic,
  onSkipStage,
  onHorn,
  onCycleCamera,
  onExit,
}) => {
  return (
    <div className="pointer-events-none safe-hud-bottom fixed inset-x-0 z-20 flex flex-col items-center gap-2 px-3 sm:px-6">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onSkipStage}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#f3b444] hover:border-[#e59a24] cursor-pointer"
        >
          <FastForward className="h-3.5 w-3.5" />
          <span>Next Stage</span>
        </button>

        <button
          type="button"
          onClick={onToggleMusic}
          aria-pressed={Boolean(transport.musicOn)}
          className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer ${
            transport.musicOn
              ? 'border-fuchsia-400/70 bg-fuchsia-600/35 text-fuchsia-200'
              : 'game-surface text-white/80 hover:border-[#e59a24]'
          }`}
        >
          <Music className="h-3.5 w-3.5" />
          <span>{transport.musicOn ? 'Music ON' : 'Music OFF'}</span>
        </button>

        <button
          type="button"
          onClick={onHorn}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer"
        >
          <Volume2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Horn</span>
        </button>

        <button
          type="button"
          onClick={onCycleCamera}
          className="game-surface flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer"
        >
          <Camera className="h-3.5 w-3.5 text-[#38bdf8]" />
          <span>{transport.cameraLabel}</span>
        </button>

        <button
          type="button"
          onClick={onExit}
          className="flex h-10 items-center gap-1.5 rounded-lg border border-white/25 bg-[rgba(13,17,23,0.92)] px-3.5 text-xs font-semibold text-white hover:border-red-400 cursor-pointer"
        >
          <DoorOpen className="h-3.5 w-3.5 text-[#e59a24]" />
          <span>Alight</span>
        </button>
      </div>
    </div>
  );
};

interface FlightControlsProps {
  transport: TransportHudState;
  showTouchPad: boolean;
  onFlightUpdate: (next: {
    steer: number;
    forward: number;
    climb: boolean;
    descend: boolean;
    throttleUp: boolean;
    throttleDown: boolean;
    brake: boolean;
  }) => void;
  onCycleCamera: () => void;
  onToggleSeat: () => void;
  onToggleGear: () => void;
  onAutoLineup: () => void;
  onExit: () => void;
}

export const FlightControls: React.FC<FlightControlsProps> = ({
  transport,
  showTouchPad,
  onFlightUpdate,
  onCycleCamera,
  onToggleSeat,
  onToggleGear,
  onAutoLineup,
  onExit,
}) => {
  const isPlane = transport.mode === 'aeroplane';
  const stateRef = useRef({
    left: false,
    right: false,
    fwd: false,
    back: false,
    climb: false,
    descend: false,
    thrUp: false,
    thrDown: false,
    brake: false,
  });
  const pointerIdsRef = useRef<Partial<Record<keyof typeof stateRef.current, number>>>({});
  const cbRef = useRef(onFlightUpdate);
  cbRef.current = onFlightUpdate;
  const [pressed, setPressed] = useState(stateRef.current);

  useEffect(() => {
    return () => {
      pointerIdsRef.current = {};
      cbRef.current({
        steer: 0,
        forward: 0,
        climb: false,
        descend: false,
        throttleUp: false,
        throttleDown: false,
        brake: false,
      });
    };
  }, []);

  const setKey = (key: keyof typeof stateRef.current, val: boolean) => {
    if (stateRef.current[key] === val) return;
    const next = { ...stateRef.current, [key]: val };
    stateRef.current = next;
    setPressed(next);
    cbRef.current({
      steer: (next.right ? 1 : 0) - (next.left ? 1 : 0),
      forward: (next.fwd ? 1 : 0) - (next.back ? 1 : 0),
      climb: next.climb,
      descend: next.descend,
      throttleUp: next.thrUp,
      throttleDown: next.thrDown,
      brake: next.brake,
    });
  };

  const bindHold = (key: keyof typeof stateRef.current) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (pointerIdsRef.current[key] !== undefined) return;
      pointerIdsRef.current[key] = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setKey(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (pointerIdsRef.current[key] !== e.pointerId) return;
      e.stopPropagation();
      delete pointerIdsRef.current[key];
      setKey(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (pointerIdsRef.current[key] !== e.pointerId) return;
      e.stopPropagation();
      delete pointerIdsRef.current[key];
      setKey(key, false);
    },
  });

  return (
    <div className="pointer-events-none safe-hud-bottom fixed inset-x-0 z-20 flex items-end justify-between gap-2 px-3 sm:px-6">
      {/* Left side: Touch Flight Directional Pad */}
      {showTouchPad ? (
        <div className="touch-none-strict pointer-events-auto grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label={isPlane ? 'Throttle Up' : 'Fly Forward'}
            {...bindHold(isPlane ? 'thrUp' : 'fwd')}
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-lg border text-[9px] font-bold ${
              (isPlane ? pressed.thrUp : pressed.fwd)
                ? 'bg-[#2f7d4f] text-white border-emerald-300'
                : 'bg-[rgba(13,17,23,0.8)] text-white border-white/25'
            }`}
          >
            <ArrowUp className="h-4 w-4" />
            <span>{isPlane ? 'THR+' : 'FWD'}</span>
          </button>
          <div />
          <button
            type="button"
            aria-label="Turn Left"
            {...bindHold('left')}
            className={`flex h-12 w-12 items-center justify-center rounded-lg border ${
              pressed.left
                ? 'bg-[#e59a24] text-[#0d1117] border-[#f7c85c]'
                : 'bg-[rgba(13,17,23,0.8)] text-white border-white/25'
            }`}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={isPlane ? 'Throttle Down' : 'Fly Back'}
            {...bindHold(isPlane ? 'thrDown' : 'back')}
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-lg border text-[9px] font-bold ${
              (isPlane ? pressed.thrDown : pressed.back)
                ? 'bg-[#dc2626] text-white border-red-300'
                : 'bg-[rgba(13,17,23,0.8)] text-white/90 border-white/25'
            }`}
          >
            <ArrowDown className="h-4 w-4" />
            <span>{isPlane ? 'THR-' : 'REV'}</span>
          </button>
          <button
            type="button"
            aria-label="Turn Right"
            {...bindHold('right')}
            className={`flex h-12 w-12 items-center justify-center rounded-lg border ${
              pressed.right
                ? 'bg-[#e59a24] text-[#0d1117] border-[#f7c85c]'
                : 'bg-[rgba(13,17,23,0.8)] text-white border-white/25'
            }`}
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <div />
      )}

      {/* Right side: Quick utility actions (Runway Lineup, Gear, Seat, Cam, Exit) + Climb/Descend */}
      <div className="touch-none-strict pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-1.5">
          {isPlane && transport.canAutoLineup && (
            <button
              type="button"
              onClick={onAutoLineup}
              className="flex h-9 items-center gap-1 rounded-lg bg-[#e59a24] px-2.5 text-[11px] font-bold text-[#0d1117] active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Runway</span>
            </button>
          )}
          {isPlane && (
            <button
              type="button"
              onClick={onToggleGear}
              className={`game-surface flex h-9 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                transport.gearDown ? 'text-emerald-300 border-emerald-400/40' : 'text-white/80'
              }`}
            >
              <span>Gear {transport.gearDown ? 'DN' : 'UP'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSeat}
            className="game-surface flex h-9 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer whitespace-nowrap"
          >
            <span>{transport.seatMode === 'cabin' ? 'Cockpit' : 'Cabin'}</span>
          </button>
          <button
            type="button"
            onClick={onCycleCamera}
            aria-label="Switch Camera"
            className="game-surface flex h-9 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-white/90 hover:border-[#e59a24] cursor-pointer whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span className="hidden sm:inline">Cam</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            className={`flex h-9 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
              transport.canExitSafely
                ? 'border-[#e59a24]/70 bg-[rgba(13,17,23,0.9)] text-white'
                : 'border-white/15 bg-[rgba(13,17,23,0.55)] text-white/45'
            }`}
          >
            <DoorOpen className="h-3.5 w-3.5 text-[#e59a24]" />
            <span>Exit</span>
          </button>
        </div>

        {showTouchPad && (
          <div className="flex items-end gap-2">
            {isPlane && (
              <button
                type="button"
                aria-label="Brake"
                {...bindHold('brake')}
                className={`flex h-12 w-13 flex-col items-center justify-center rounded-lg border text-[9px] font-bold ${
                  pressed.brake
                    ? 'bg-[#dc2626] text-white border-red-300'
                    : 'bg-[rgba(13,17,23,0.82)] text-red-300 border-red-400/40'
                }`}
              >
                <span>BRK</span>
              </button>
            )}
            <button
              type="button"
              aria-label={isPlane ? 'Pitch Down' : 'Descend'}
              {...bindHold('descend')}
              className={`flex h-14 w-15 flex-col items-center justify-center rounded-lg border text-[10px] font-bold ${
                pressed.descend
                  ? 'bg-[#b45309] text-white border-amber-300'
                  : 'bg-[rgba(13,17,23,0.82)] text-amber-200 border-amber-400/40'
              }`}
            >
              <ArrowDown className="h-4 w-4" />
              <span>{isPlane ? 'NOSE-' : 'DOWN'}</span>
            </button>
            <button
              type="button"
              aria-label={isPlane ? 'Pitch Up' : 'Climb'}
              {...bindHold('climb')}
              className={`flex h-16 w-15 flex-col items-center justify-center rounded-lg border text-[10px] font-bold ${
                pressed.climb
                  ? 'bg-[#2f7d4f] text-white border-emerald-300'
                  : 'bg-[rgba(13,17,23,0.85)] text-emerald-300 border-emerald-400/45'
              }`}
            >
              <ArrowUp className="h-5 w-5" />
              <span>{isPlane ? 'LIFT+' : 'UP'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

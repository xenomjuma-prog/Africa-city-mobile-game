import React, { useEffect, useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  size?: number;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onChange, size = 124 }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  useEffect(() => {
    return () => {
      pointerIdRef.current = null;
      onChangeRef.current(0, 0);
    };
  }, []);

  const maxRadius = size * 0.36;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      const k = maxRadius / dist;
      dx *= k;
      dy *= k;
    }
    setKnob({ x: dx, y: dy });
    // Normalize: +X right, +Y forward (screen up is negative dy)
    const nx = Math.abs(dx) < 4 ? 0 : dx / maxRadius;
    const ny = Math.abs(dy) < 4 ? 0 : -dy / maxRadius;
    onChange(nx, ny);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic or restricted pointer capture errors
    }
    setActive(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Movement Joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="touch-none-strict relative flex items-center justify-center rounded-full pointer-events-auto cursor-grab active:cursor-grabbing"
      style={{
        width: size,
        height: size,
        backgroundColor: active ? 'rgba(13, 17, 23, 0.78)' : 'rgba(13, 17, 23, 0.56)',
        border: active
          ? '1.5px solid rgba(229, 154, 36, 0.75)'
          : '1.5px solid rgba(255, 255, 255, 0.22)',
      }}
    >
      {/* Subtle inner compass ticks */}
      <span className="pointer-events-none absolute top-2 text-[9px] font-semibold text-white/40">▲</span>
      <span className="pointer-events-none absolute bottom-2 text-[9px] font-semibold text-white/40">▼</span>
      <span className="pointer-events-none absolute left-2.5 text-[9px] font-semibold text-white/40">◀</span>
      <span className="pointer-events-none absolute right-2.5 text-[9px] font-semibold text-white/40">▶</span>

      <div
        className="pointer-events-none rounded-full"
        style={{
          width: size * 0.42,
          height: size * 0.42,
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          backgroundColor: active ? '#e59a24' : 'rgba(244, 241, 234, 0.85)',
          boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
          transition: active ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
    </div>
  );
};

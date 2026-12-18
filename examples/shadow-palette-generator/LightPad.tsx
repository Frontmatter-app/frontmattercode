import { type PointerEvent, useRef } from 'react';

interface LightPadProps {
  x: number;
  y: number;
  onChange: (x: number, y: number) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function LightPad({ x, y, onChange }: LightPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);

  const updateFromEvent = (e: PointerEvent<HTMLDivElement>) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    onChange(
      Number(clamp(normX, -1, 1).toFixed(2)),
      Number(clamp(normY, -1, 1).toFixed(2)),
    );
  };

  const sunLeft = `${((x + 1) / 2) * 100}%`;
  const sunTop = `${((y + 1) / 2) * 100}%`;

  return (
    <div
      ref={padRef}
      className="light-pad"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromEvent(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) updateFromEvent(e);
      }}
    >
      <svg viewBox="0 0 100 100" className="pad-grid" aria-hidden="true">
        <line x1="50" y1="0" x2="50" y2="100" />
        <line x1="0" y1="50" x2="100" y2="50" />
        <line
          x1={((x + 1) / 2) * 100}
          y1={((y + 1) / 2) * 100}
          x2="50"
          y2="50"
          className="ray-line"
        />
        <rect x="44" y="44" width="12" height="12" rx="3" className="pad-box" />
      </svg>
      <div className="sun-knob" style={{ left: sunLeft, top: sunTop }} />
    </div>
  );
}

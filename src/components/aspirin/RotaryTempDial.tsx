import React, { useCallback, useEffect, useRef, useState } from 'react';
import { labAudio } from '../../utils/audio';

export interface RotaryTempDialProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  safeMin?: number;
  safeMax?: number;
  unitLabel: string;
  ariaLabel: string;
  onChange: (nextVal: number) => void;
  testId?: string;
}

const MIN_ANGLE_DEG = -135;
const MAX_ANGLE_DEG = 135;
const SWEEP_DEG = MAX_ANGLE_DEG - MIN_ANGLE_DEG;

/**
 * Reusable anodized hardware rotary dial (mirrors Standard B RotaryRpmDial).
 * Supports dual-axis pointer drag, mouse wheel, and keyboard arrows.
 * Zero HTML <input type="range"> sliders!
 */
export const RotaryTempDial: React.FC<RotaryTempDialProps> = ({
  value,
  min,
  max,
  step = 1,
  safeMin,
  safeMax,
  unitLabel,
  ariaLabel,
  onChange,
  testId = 'rotary-temp-dial',
}) => {
  const [dragging, setDragging] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const cleanupRef = useRef<(() => void) | null>(null);

  const range = Math.max(1, max - min);
  const norm = Math.max(0, Math.min(1, (value - min) / range));
  const rotationDeg = MIN_ANGLE_DEG + norm * SWEEP_DEG;
  const isDanger =
    (safeMax !== undefined && value > safeMax) ||
    (safeMin !== undefined && value < safeMin && value > min + 5);

  const commit = useCallback(
    (raw: number) => {
      const clamped = Math.max(min, Math.min(max, raw));
      const snapped = Number((Math.round(clamped / step) * step).toFixed(step < 1 ? 1 : 0));
      onChangeRef.current(snapped);
    },
    [max, min, step]
  );

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    cleanupRef.current?.();

    const startX = e.clientX;
    const startY = e.clientY;
    const startVal = value;
    let lastBucket = Math.floor(value / Math.max(step * 4, 5));
    setDragging(true);

    const handleMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = startY - ev.clientY;
      const deltaPx = dx * 0.9 + dy * 1.15;
      const nextRaw = startVal + (deltaPx / 130) * range;
      const bucket = Math.floor(nextRaw / Math.max(step * 4, 5));
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        labAudio.playClockTick(0.9 + norm * 0.45);
      }
      commit(nextRaw);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      cleanupRef.current = null;
      setDragging(false);
    };

    cleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    commit(value + (e.deltaY < 0 ? step * 2 : -step * 2));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      commit(value + step);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commit(value - step);
    }
  };

  const r = 34;
  const circumference = 2 * Math.PI * r;
  const arcLen = circumference * (SWEEP_DEG / 360);
  const activeArcLen = arcLen * norm;

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value} ${unitLabel}`}
        data-testid={testId}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'none' }}
        className={`relative w-[76px] h-[76px] flex items-center justify-center select-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          dragging ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
        } transition-transform duration-100`}
      >
        <svg
          viewBox="0 0 84 84"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx={42}
            cy={42}
            r={r}
            fill="none"
            stroke="rgba(148,163,184,0.28)"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${arcLen} ${circumference}`}
            transform="rotate(135 42 42)"
          />
          {activeArcLen > 0.5 && (
            <circle
              cx={42}
              cy={42}
              r={r}
              fill="none"
              stroke={isDanger ? '#F43F5E' : '#F59E0B'}
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeDasharray={`${activeArcLen} ${circumference}`}
              transform="rotate(135 42 42)"
            />
          )}
        </svg>

        <div
          className="w-[52px] h-[52px] rounded-full bg-gradient-to-b from-slate-600 via-slate-800 to-slate-950 border border-slate-500/60 shadow-[0_5px_12px_rgba(2,6,23,0.45)] flex items-center justify-center relative"
          style={{ transform: `rotate(${rotationDeg}deg)` }}
        >
          <div className="w-[38px] h-[38px] rounded-full bg-gradient-to-tr from-slate-900 via-slate-700 to-slate-600 border border-white/10" />
          <span
            className={`absolute top-1.5 w-1.5 h-3 rounded-full ${
              isDanger ? 'bg-rose-400' : 'bg-amber-300'
            }`}
          />
        </div>
      </div>

      <span
        dir="ltr"
        className={`font-lab-mono text-xs font-black tabular-nums ${
          isDanger ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {value.toFixed(step < 1 ? 1 : 0)} {unitLabel}
      </span>
    </div>
  );
};

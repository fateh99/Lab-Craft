import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MOBILE_PHASE_TARGETS } from '../../engine/mobilePhaseEngine';
import { labAudio } from '../../utils/audio';

interface RotaryRpmDialProps {
  rpm: number;
  onChangeRpm: (nextRpm: number) => void;
  ariaLabel: string;
}

const MIN_ANGLE_DEG = -135;
const MAX_ANGLE_DEG = 135;
const SWEEP_DEG = MAX_ANGLE_DEG - MIN_ANGLE_DEG;

/**
 * Tactile Hardware Rotary RPM Dial (0 – 1200 RPM).
 * Supports continuous window-tracked dual-axis dragging, mouse wheel, and keyboard arrows
 * for effortless mouse and thumb control, with a glowing sky-blue safe arc (0–1000)
 * and rose cavitation danger arc (>1000 RPM).
 */
export function RotaryRpmDial({
  rpm,
  onChangeRpm,
  ariaLabel,
}: RotaryRpmDialProps) {
  const dialRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const onChangeRpmRef = useRef(onChangeRpm);
  onChangeRpmRef.current = onChangeRpm;

  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    startRpm: number;
    lastTickBucket: number;
  } | null>(null);

  const norm = Math.max(0, Math.min(1, rpm / MOBILE_PHASE_TARGETS.maxDialRpm));
  const rotationDeg = MIN_ANGLE_DEG + norm * SWEEP_DEG;
  const isOverRpm = rpm > MOBILE_PHASE_TARGETS.maxSafeRpm;

  const commitRpm = useCallback((raw: number) => {
    const snapped =
      Math.round(
        Math.max(0, Math.min(MOBILE_PHASE_TARGETS.maxDialRpm, raw)) / 10
      ) * 10;
    const bucket = Math.floor(snapped / 100);
    if (
      dragOriginRef.current &&
      bucket !== dragOriginRef.current.lastTickBucket
    ) {
      dragOriginRef.current.lastTickBucket = bucket;
      labAudio.playClockTick(0.85 + (snapped / 1200) * 0.65);
    }
    onChangeRpmRef.current(snapped);
  }, []);

  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    cleanupRef.current?.();

    const origin = {
      startX: e.clientX,
      startY: e.clientY,
      startRpm: rpm,
      lastTickBucket: Math.floor(rpm / 100),
    };
    dragOriginRef.current = origin;
    setDragging(true);

    const handleMove = (ev: PointerEvent) => {
      const dx = ev.clientX - origin.startX;
      const dy = origin.startY - ev.clientY;
      const deltaPx = dx * 0.9 + dy * 1.2;
      const rpmPerPx = MOBILE_PHASE_TARGETS.maxDialRpm / 135;
      commitRpm(origin.startRpm + deltaPx * rpmPerPx);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      dragOriginRef.current = null;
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
    const step = e.deltaY < 0 ? 50 : -50;
    commitRpm(rpm + step);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      commitRpm(rpm + 50);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      commitRpm(rpm - 50);
    } else if (e.key === 'Home') {
      e.preventDefault();
      commitRpm(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      commitRpm(MOBILE_PHASE_TARGETS.maxDialRpm);
    }
  };

  // Arc math for SVG LED collar ring (radius 36 around center 44,44)
  const r = 36;
  const cx = 44;
  const cy = 44;
  const circumference = 2 * Math.PI * r;
  const arcLen = circumference * (SWEEP_DEG / 360);
  const activeArcLen = arcLen * norm;
  const safeArcLen = arcLen * (MOBILE_PHASE_TARGETS.maxSafeRpm / MOBILE_PHASE_TARGETS.maxDialRpm);

  return (
    <div
      ref={dialRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={MOBILE_PHASE_TARGETS.maxDialRpm}
      aria-valuenow={rpm}
      aria-valuetext={`${rpm} RPM`}
      data-testid="rotary-rpm-dial"
      onPointerDown={handlePointerDown}
      onWheel={handleWheel}
      onKeyDown={handleKeyDown}
      className={`relative w-[80px] h-[80px] sm:w-[92px] sm:h-[92px] flex items-center justify-center select-none touch-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
        dragging ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
      } transition-transform duration-100`}
    >
      {/* Glowing LED Arc Track & Danger Zone (>1000 RPM) */}
      <svg
        viewBox="0 0 88 88"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {/* Background track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(148, 163, 184, 0.25)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${circumference}`}
          transform="rotate(135 44 44)"
        />
        {/* Danger red zone highlight (1000..1200 RPM) */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(244, 63, 94, 0.45)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${arcLen - safeArcLen} ${circumference}`}
          strokeDashoffset={-safeArcLen}
          transform="rotate(135 44 44)"
        />
        {/* Active glowing value arc */}
        {activeArcLen > 0.5 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={isOverRpm ? '#F43F5E' : '#38BDF8'}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={`${activeArcLen} ${circumference}`}
            transform="rotate(135 44 44)"
          />
        )}
      </svg>

      {/* Machined Anodized Hardware Knob */}
      <div
        className="w-[58px] h-[58px] sm:w-[62px] sm:h-[62px] rounded-full bg-gradient-to-b from-slate-600 via-slate-800 to-slate-900 border border-slate-500/60 shadow-[0_6px_14px_rgba(2,6,23,0.55),inset_0_1px_1px_rgba(255,255,255,0.28)] flex items-center justify-center relative"
        style={{ transform: `rotate(${rotationDeg}deg)` }}
      >
        {/* Inner brushed metal cap */}
        <div className="w-[42px] h-[42px] sm:w-[46px] sm:h-[46px] rounded-full bg-gradient-to-tr from-slate-900 via-slate-700 to-slate-600 border border-white/10" />
        {/* Crisp glowing indicator pointer notch */}
        <span
          className={`absolute top-1.5 w-1.5 h-3.5 rounded-full ${
            isOverRpm
              ? 'bg-rose-400 shadow-[0_0_8px_#FB7185]'
              : rpm > 0
                ? 'bg-sky-400 shadow-[0_0_8px_#38BDF8]'
                : 'bg-slate-300'
          }`}
        />
      </div>
    </div>
  );
}

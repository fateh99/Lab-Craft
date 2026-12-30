import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface PowderGrain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

/**
 * Shared HPLC-style falling crystalline powder particle canvas hook.
 * Used identically by HPLC Balance Scene and USP Dissolution Stage 1 weighing.
 */
export function usePowderGrainCanvas(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  isPouring: boolean
) {
  const grainsRef = useRef<PowderGrain[]>([]);
  const rafRef = useRef<number | null>(null);
  const pouringRef = useRef(false);
  pouringRef.current = isPouring;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const shouldRun = isPouring || grainsRef.current.length > 0;
    if (!shouldRun) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let alive = true;
    let lastTime = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (pouringRef.current) {
        for (let i = 0; i < 4; i++) {
          grainsRef.current.push({
            x: w * 0.5 + (Math.random() - 0.5) * 18,
            y: 10 + Math.random() * 6,
            vx: (Math.random() - 0.5) * 28,
            vy: 60 + Math.random() * 85,
            size: 1.5 + Math.random() * 1.8,
            alpha: 0.95,
          });
        }
      }

      const next: PowderGrain[] = [];
      for (const g of grainsRef.current) {
        g.vy += 320 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (g.y < h - 10) {
          next.push(g);
          ctx.fillStyle = `rgba(255, 255, 255, ${g.alpha})`;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      grainsRef.current = next;

      if (pouringRef.current || grainsRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      alive = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [canvasRef, isPouring]);
}

interface WeighBoatGraphicProps {
  label: string;
  moundRatio: number;
  highlightReady?: boolean;
  compact?: boolean;
}

/** Shared folded weigh boat + growing crystalline white powder mound. */
export function WeighBoatGraphic({
  label,
  moundRatio,
  highlightReady = false,
  compact = false,
}: WeighBoatGraphicProps) {
  return (
    <div className="flex flex-col items-center pointer-events-none">
      {moundRatio > 0 && (
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{
            scale: 0.6 + Math.min(1, moundRatio) * 0.55,
            opacity: 1,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className={`${
            compact ? 'w-16 h-6 -mb-2' : 'w-20 sm:w-24 h-7 sm:h-9 -mb-2.5'
          } rounded-t-full bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/80 shadow-xs relative z-10`}
        />
      )}
      <div
        className={`${
          compact ? 'w-24 h-7' : 'w-28 sm:w-36 h-8 sm:h-9'
        } rounded-b-xl rounded-t-xs bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 border border-slate-400 shadow-md flex items-center justify-center ${
          highlightReady ? 'ring-2 ring-emerald-400 shadow-emerald-200/60' : ''
        }`}
      >
        <span
          dir="ltr"
          className="font-lab-mono text-[9.5px] font-extrabold text-slate-700 tracking-wide whitespace-nowrap"
        >
          {label}
        </span>
      </div>
    </div>
  );
}

/** Shared brushed stainless steel laboratory spatula with optional loaded powder mound. */
export function StainlessSpatulaGraphic({
  loaded = false,
  compact = false,
}: {
  loaded?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={`${
        compact ? 'w-18' : 'w-20 sm:w-24'
      } h-2.5 rounded-full bg-gradient-to-r from-slate-500 via-slate-200 to-slate-400 border border-slate-400 shadow-xs relative flex items-center pointer-events-none`}
    >
      <div className="absolute -end-1 w-6 h-3.5 rounded-full bg-gradient-to-b from-slate-200 to-slate-400 border border-slate-500" />
      {loaded && (
        <div className="absolute -end-0.5 -top-2 w-4 h-3 rounded-t-full bg-white border border-slate-300 shadow-xs" />
      )}
    </div>
  );
}

interface AnalyticalBalanceChassisProps {
  chassisLabel: string;
  primaryReadout: string;
  secondaryReadout?: string;
  toneClass: string;
  tared: boolean;
  onTare: () => void;
  tareTestId?: string;
  displayTestId?: string;
  extraTopRight?: React.ReactNode;
  compact?: boolean;
}

/** Shared HPLC-style sleek analytical balance chassis, high-contrast LCD, and physical TARE key. */
export function AnalyticalBalanceChassis({
  chassisLabel,
  primaryReadout,
  secondaryReadout,
  toneClass,
  tared,
  onTare,
  tareTestId = 'balance-tare-key',
  displayTestId = 'balance-display-grams',
  extraTopRight,
  compact = false,
}: AnalyticalBalanceChassisProps) {
  return (
    <div
      className={`rounded-2xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border-2 border-slate-300 shadow-lg flex flex-col relative z-10 ${
        compact ? 'w-full max-w-[268px] px-2.5 py-1.5 gap-1' : 'w-64 sm:w-80 px-3.5 sm:px-4 py-2 sm:py-2.5 gap-1.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          dir="ltr"
          className="font-lab-mono text-[9px] sm:text-[10px] font-extrabold text-slate-600 tracking-tight whitespace-nowrap"
        >
          {chassisLabel}
        </span>
        {extraTopRight}
      </div>

      <div
        className={`rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 shadow-inner ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
        }`}
      >
        <div className="flex flex-col leading-none">
          <span
            dir="ltr"
            data-testid={displayTestId}
            className={`font-lab-mono ${
              compact ? 'text-lg' : 'text-xl sm:text-2xl'
            } font-extrabold tabular-nums ${toneClass}`}
          >
            {primaryReadout}
          </span>
          {secondaryReadout && (
            <span
              dir="ltr"
              className="font-lab-mono text-[10px] font-bold text-slate-400 tabular-nums mt-0.5"
            >
              {secondaryReadout}
            </span>
          )}
        </div>

        <button
          type="button"
          data-testid={tareTestId}
          onClick={onTare}
          className={`tactile-btn ${
            compact ? 'h-8 px-3 text-[11px]' : 'h-9 px-3.5 text-xs'
          } rounded-xl font-lab-mono font-extrabold cursor-pointer transition-colors ${
            tared
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : 'bg-sky-500 hover:bg-sky-400 border-sky-600 text-white ring-2 ring-sky-300/80'
          }`}
        >
          TARE
        </button>
      </div>
    </div>
  );
}

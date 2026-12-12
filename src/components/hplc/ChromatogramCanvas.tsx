import { useEffect, useRef } from 'react';
import {
  ChromatogramPoint,
  HPLC_RUN_DURATION_MIN,
  HPLC_TARGET_RT_MIN,
} from '../../engine/hplcEngine';

interface ChromatogramCanvasProps {
  points: ChromatogramPoint[];
  /** 0..1 progress of live chromatogram drawing sweep */
  progress: number;
  overpressureTriggered: boolean;
  stdLabel: string;
  smpLabel: string;
  /** Compact mode for the physical HPLC instrument built-in LCD screen */
  compact?: boolean;
}

export function ChromatogramCanvas({
  points,
  progress,
  overpressureTriggered,
  stdLabel,
  smpLabel,
  compact = false,
}: ChromatogramCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const sizeRef = useRef({ width: compact ? 150 : 320, height: compact ? 76 : 180 });
  const drawRef = useRef<() => void>(() => {});

  drawRef.current = () => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const rect = container.getBoundingClientRect();
    const minW = compact ? 96 : 240;
    const minH = compact ? 54 : 120;
    const width = Math.max(minW, Math.floor(rect.width || sizeRef.current.width));
    const height = Math.max(minH, Math.floor(rect.height || sizeRef.current.height));
    sizeRef.current = { width, height };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, width, height);

    const padLeft = compact ? 8 : 36;
    const padRight = compact ? 6 : 14;
    const padTop = compact ? 8 : 14;
    const padBottom = compact ? 10 : 24;
    const plotW = Math.max(30, width - padLeft - padRight);
    const plotH = Math.max(26, height - padTop - padBottom);

    const maxMau = 360;
    const minMau = -45;
    const mauSpan = maxMau - minMau;

    const xOf = (t: number) => padLeft + (t / HPLC_RUN_DURATION_MIN) * plotW;
    const yOf = (mau: number) => {
      const clamped = Math.max(minMau, Math.min(maxMau, mau));
      return padTop + plotH - ((clamped - minMau) / mauSpan) * plotH;
    };

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    const stepT = compact ? 2 : 1;
    for (let t = 0; t <= HPLC_RUN_DURATION_MIN; t += stepT) {
      const x = xOf(t);
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();
    }
    for (const mau of [0, 150, 300]) {
      const y = yOf(mau);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    }

    // Target Rt = 4.2 min dashed reference guide
    const rtX = xOf(HPLC_TARGET_RT_MIN);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.beginPath();
    ctx.moveTo(rtX, padTop);
    ctx.lineTo(rtX, padTop + plotH);
    ctx.stroke();
    ctx.restore();

    if (!compact) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Rt 4.2m', rtX, padTop + 26);

      // Axes ticks & labels
      ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      for (const mau of [0, 150, 300]) {
        ctx.fillText(`${mau}`, padLeft - 5, yOf(mau) + 3);
      }
      ctx.textAlign = 'center';
      for (let t = 0; t <= HPLC_RUN_DURATION_MIN; t += 2) {
        ctx.fillText(`${t}m`, xOf(t), padTop + plotH + 14);
      }
    }

    // Zero baseline
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.beginPath();
    ctx.moveTo(padLeft, yOf(0));
    ctx.lineTo(padLeft + plotW, yOf(0));
    ctx.stroke();

    // Draw traces up to current sweep progress
    if (points.length > 1 && progress > 0) {
      const effectiveProgress = overpressureTriggered
        ? Math.min(progress, 0.24)
        : progress;
      const maxIdx = Math.max(
        1,
        Math.floor(effectiveProgress * (points.length - 1))
      );

      // STD trace (Sky Blue)
      ctx.beginPath();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = compact ? 1.5 : 2;
      for (let i = 0; i <= maxIdx; i++) {
        const px = xOf(points[i].timeMin);
        const py = yOf(points[i].stdMau);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // SMP trace (Emerald, or Rose if overpressure)
      ctx.beginPath();
      ctx.strokeStyle = overpressureTriggered ? '#F43F5E' : '#10B981';
      ctx.lineWidth = compact ? 1.8 : 2.3;
      for (let i = 0; i <= maxIdx; i++) {
        const px = xOf(points[i].timeMin);
        const py = yOf(points[i].smpMau);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Live acquisition cursor dot
      const head = points[maxIdx];
      ctx.fillStyle = overpressureTriggered ? '#FB7185' : '#34D399';
      ctx.beginPath();
      ctx.arc(xOf(head.timeMin), yOf(head.smpMau), compact ? 2.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => drawRef.current());
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    drawRef.current();
  }, [points, progress, overpressureTriggered, compact]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      data-testid={compact ? 'hplc-mini-chromatogram' : 'hplc-chromatogram-container'}
      className={`relative w-full h-full rounded-lg overflow-hidden border border-slate-700 bg-slate-900 ${
        compact ? 'min-h-[54px]' : 'min-h-[150px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        data-testid={compact ? 'hplc-mini-canvas' : 'hplc-chromatogram-canvas'}
        className="block w-full h-full"
      />
      {!compact && (
        <div className="absolute top-2 right-2.5 flex items-center gap-2.5 px-2 py-0.5 rounded-md bg-slate-900/85 border border-slate-700/80 text-[10px] font-bold text-slate-200 pointer-events-none">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-0.5 bg-sky-400 rounded-full" />
            <span>{stdLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-0.5 bg-emerald-400 rounded-full" />
            <span>{smpLabel}</span>
          </span>
        </div>
      )}
    </div>
  );
}

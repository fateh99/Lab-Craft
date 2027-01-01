import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { RotaryRpmDial } from '../mobilePhase/RotaryRpmDial';

export { RotaryRpmDial };

/* -------------------------------------------------------------------------- */
/* Helpers — Auto-Scaled BORO 3.3 Volumetric Graduations                      */
/* -------------------------------------------------------------------------- */

export function computeBeakerTicks(maxVolumeMl: number): number[] {
  if (maxVolumeMl <= 150) return [20, 40, 60, 80, 100, 120];
  if (maxVolumeMl <= 250) return [50, 100, 150, 200];
  if (maxVolumeMl <= 500) return [100, 200, 300, 400];
  return [200, 400, 600, 800, 1000];
}

function roundBottomBeakerPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}

/* -------------------------------------------------------------------------- */
/* 1. Canonical HTML + High-DPI Canvas Component (Mobile Phase Prep Standard) */
/* -------------------------------------------------------------------------- */

export interface MagneticStirrerBeakerLabels {
  stirrerTitle: string;
  rpmLabel: string;
  volLabel: string;
  mixLabel: string;
  dialHint?: string;
  tempLabel?: string;
}

export interface MagneticStirrerBeakerProps {
  volumeMl: number;
  maxVolumeMl?: number;
  rpm: number;
  maxRpm?: number;
  maxSafeRpm?: number;
  onChangeRpm: (nextRpm: number) => void;
  homogeneityPct: number;
  mixedThresholdPct?: number;
  hasStirBar: boolean;
  stirBarDropTrigger?: number;
  /** Docks the glass pH electrode cleanly left-center inside liquid (clear of right ticks) */
  showElectrode?: boolean;
  electrodeDocked?: boolean;
  liquidColor?: [number, number, number];
  highlightTarget?: 'stirbar' | 'phprobe' | null;
  /** Optional hotplate temperature readout (°C) */
  showHeaterTemp?: boolean;
  heaterTempC?: number;
  targetHighlightMl?: number;
  compact?: boolean;
  isAr?: boolean;
  labels: MagneticStirrerBeakerLabels;
  beakerDropRef?: React.RefObject<HTMLDivElement | null>;
  /** Optional slot for specialized multi-reagent canvas (e.g. Mobile Phase Prep) */
  customCanvas?: React.ReactNode;
  /** Optional overlay slot for tilt-and-pour bottles, drops, ripples, or GhostDragCue */
  children?: React.ReactNode;
  testIds?: {
    chassis?: string;
    beaker?: string;
    rpmReadout?: string;
    volReadout?: string;
    mixReadout?: string;
    tempReadout?: string;
  };
}

/**
 * Built-in high-DPI canvas renderer for generic labs using `<MagneticStirrerBeaker />`.
 * Renders BORO 3.3 glass beaker, rising meniscus, parabolic V-shaped conical vortex funnel,
 * spinning white PTFE pill stir bar, clarity shading by homogeneityPct, and optional left-docked pH electrode.
 */
function GenericBeakerVortexCanvas({
  volumeMl,
  maxVolumeMl,
  rpm,
  maxRpm,
  maxSafeRpm,
  homogeneityPct,
  hasStirBar,
  stirBarDropTrigger = 0,
  showElectrode = false,
  liquidColor = [56, 189, 248],
  highlightTarget = null,
  targetHighlightMl,
}: {
  volumeMl: number;
  maxVolumeMl: number;
  rpm: number;
  maxRpm: number;
  maxSafeRpm: number;
  homogeneityPct: number;
  hasStirBar: boolean;
  stirBarDropTrigger?: number;
  showElectrode?: boolean;
  liquidColor?: [number, number, number];
  highlightTarget?: 'stirbar' | 'phprobe' | null;
  targetHighlightMl?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef({
    volumeMl,
    maxVolumeMl,
    rpm,
    maxRpm,
    maxSafeRpm,
    homogeneityPct,
    hasStirBar,
    showElectrode,
    liquidColor,
    highlightTarget,
    targetHighlightMl,
  });
  propsRef.current = {
    volumeMl,
    maxVolumeMl,
    rpm,
    maxRpm,
    maxSafeRpm,
    homogeneityPct,
    hasStirBar,
    showElectrode,
    liquidColor,
    highlightTarget,
    targetHighlightMl,
  };

  const animRef = useRef({
    barAngle: 0,
    barDropY: 0,
    barDropVel: 0,
    swirlPhase: 0,
    lastDropTrigger: stirBarDropTrigger,
  });
  const scheduleDrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (stirBarDropTrigger !== animRef.current.lastDropTrigger) {
      animRef.current.lastDropTrigger = stirBarDropTrigger;
      animRef.current.barDropY = 1.0;
      animRef.current.barDropVel = 0;
    }
    scheduleDrawRef.current?.();
  }, [
    stirBarDropTrigger,
    volumeMl,
    maxVolumeMl,
    rpm,
    homogeneityPct,
    hasStirBar,
    showElectrode,
    highlightTarget,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const scheduleDraw = () => {
      if (rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(draw);
      }
    };
    scheduleDrawRef.current = scheduleDraw;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      scheduleDraw();
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    function draw(now: number) {
      rafId = 0;
      if (!ctx || !canvas) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      if (w <= 0 || h <= 0) return;

      const p = propsRef.current;
      const anim = animRef.current;
      const mix = Math.max(0, Math.min(1, p.homogeneityPct / 100));
      const fillFraction = Math.min(0.96, Math.max(0, p.volumeMl / p.maxVolumeMl));

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const beakerW = Math.min(w * 0.72, 290);
      const beakerH = Math.min(h * 0.85, 326);
      const bx = (w - beakerW) / 2;
      const by = h - beakerH - 10;
      const bottomY = by + beakerH;
      const innerPad = 7;
      const innerX = bx + innerPad;
      const innerW = beakerW - innerPad * 2;
      const innerBottom = bottomY - 10;
      const usableLiquidH = beakerH - 28;
      const liquidH = fillFraction * usableLiquidH;
      const surfaceY = innerBottom - liquidH;

      const spinActive = p.hasStirBar && p.rpm > 0;
      const rpmNorm = Math.min(1, p.rpm / Math.max(1, p.maxRpm));
      const angularVel = spinActive ? (p.rpm / 60) * Math.PI * 0.85 : 0;
      anim.barAngle = (anim.barAngle + angularVel * dt) % (Math.PI * 2);
      anim.swirlPhase += (0.5 + rpmNorm * 6.5) * dt;

      if (anim.barDropY > 0) {
        anim.barDropVel += 6.2 * dt;
        anim.barDropY = Math.max(0, anim.barDropY - anim.barDropVel * dt);
        if (anim.barDropY === 0 && anim.barDropVel > 0.6) {
          anim.barDropVel = -anim.barDropVel * 0.28;
          anim.barDropY = 0.01;
        }
      }

      const canFormVortex = spinActive && p.volumeMl >= p.maxVolumeMl * 0.06;
      const vortexDepth = canFormVortex
        ? Math.min(liquidH * 0.72, Math.pow(rpmNorm, 1.45) * (p.rpm > p.maxSafeRpm ? 78 : 56))
        : 0;

      // Contact shadow
      const shadowGrad = ctx.createRadialGradient(w / 2, bottomY + 3, beakerW * 0.14, w / 2, bottomY + 3, beakerW * 0.62);
      shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
      shadowGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.08)');
      shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(w / 2, bottomY + 3, beakerW * 0.56, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Frosted back glass
      const backGrad = ctx.createLinearGradient(bx, by, bx + beakerW, by);
      backGrad.addColorStop(0, 'rgba(226, 232, 240, 0.42)');
      backGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.28)');
      backGrad.addColorStop(0.82, 'rgba(255, 255, 255, 0.22)');
      backGrad.addColorStop(1, 'rgba(203, 213, 225, 0.42)');
      ctx.fillStyle = backGrad;
      roundBottomBeakerPath(ctx, bx, by, beakerW, beakerH, 18);
      ctx.fill();

      // Inner clip
      ctx.save();
      roundBottomBeakerPath(ctx, innerX, by + 8, innerW, beakerH - 15, 14);
      ctx.clip();

      if (liquidH > 1.5) {
        const [br, bg, bb] = p.liquidColor;
        const traceMeniscus = () => {
          const steps = 44;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = innerX + t * innerW;
            const d = Math.abs(t - 0.5) * 2;
            const funnel = vortexDepth * Math.exp(-Math.pow(d * 2.35, 2));
            const edgeRise = vortexDepth * 0.18 * Math.pow(d, 2);
            const churn = spinActive ? Math.sin(t * 12 + anim.swirlPhase * 1.8) * 1.2 * rpmNorm : 0;
            const py = surfaceY + funnel - edgeRise + churn;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        };

        ctx.beginPath();
        traceMeniscus();
        ctx.lineTo(innerX + innerW, innerBottom + 12);
        ctx.lineTo(innerX, innerBottom + 12);
        ctx.closePath();

        ctx.save();
        ctx.clip();

        const alpha = 0.62 + (1 - mix) * 0.18;
        const bodyGrad = ctx.createLinearGradient(0, surfaceY, 0, innerBottom);
        bodyGrad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${(alpha * 0.88).toFixed(2)})`);
        bodyGrad.addColorStop(0.55, `rgba(${br}, ${bg}, ${bb}, ${alpha.toFixed(2)})`);
        bodyGrad.addColorStop(1, `rgba(${Math.max(0, br - 18)}, ${Math.max(0, bg - 14)}, ${Math.max(0, bb - 6)}, 0.86)`);
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(innerX, surfaceY - 14, innerW, liquidH + 28);

        // Real conical funnel vortex cavity + downward-tapering swirl lines
        if (vortexDepth > 4) {
          const funnelTopW = innerW * (0.14 + rpmNorm * 0.18);
          const funnelBotY = Math.min(innerBottom - 16, surfaceY + vortexDepth + 14);
          const funnelGrad = ctx.createLinearGradient(w / 2 - funnelTopW, surfaceY, w / 2 + funnelTopW, funnelBotY);
          funnelGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
          funnelGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.58)');
          funnelGrad.addColorStop(1, 'rgba(224, 242, 254, 0.15)');
          ctx.fillStyle = funnelGrad;
          ctx.beginPath();
          ctx.moveTo(w / 2 - funnelTopW, surfaceY);
          ctx.quadraticCurveTo(w / 2 - funnelTopW * 0.24, surfaceY + vortexDepth * 0.55, w / 2 - 2.5, funnelBotY);
          ctx.lineTo(w / 2 + 2.5, funnelBotY);
          ctx.quadraticCurveTo(w / 2 + funnelTopW * 0.24, surfaceY + vortexDepth * 0.55, w / 2 + funnelTopW, surfaceY);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 1.4;
          for (let ring = 0; ring < 5; ring++) {
            const frac = (ring / 5 + ((anim.swirlPhase * 0.25) % 1)) % 1;
            const ry = surfaceY + 6 + frac * (funnelBotY - surfaceY - 10);
            const rx = Math.max(3, funnelTopW * (1 - frac) * 0.78);
            ctx.beginPath();
            ctx.ellipse(w / 2, ry, rx, Math.max(1.5, rx * 0.24), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Crisp specular meniscus rim
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        traceMeniscus();
        ctx.stroke();
      }

      // White PTFE Magnetic Stir Bar
      if (p.hasStirBar) {
        const barCenterY = innerBottom - 10 - anim.barDropY * (beakerH - 42);
        const barFullLen = 54;
        const barHeight = 13;
        const cosA = Math.cos(anim.barAngle);
        const sinA = Math.sin(anim.barAngle);
        const visibleLen = Math.max(barHeight, Math.abs(cosA) * barFullLen);

        if (p.rpm >= 180 && anim.barDropY === 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + rpmNorm * 0.22})`;
          ctx.beginPath();
          ctx.ellipse(w / 2, barCenterY, barFullLen * 0.56, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.beginPath();
        ctx.ellipse(w / 2, barCenterY + 6, visibleLen * 0.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();

        const barGrad = ctx.createLinearGradient(w / 2, barCenterY - barHeight / 2, w / 2, barCenterY + barHeight / 2);
        barGrad.addColorStop(0, '#FFFFFF');
        barGrad.addColorStop(0.55, '#F1F5F9');
        barGrad.addColorStop(1, '#CBD5E1');
        ctx.fillStyle = barGrad;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(w / 2 - visibleLen / 2, barCenterY - barHeight / 2, visibleLen, barHeight, barHeight / 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.fillRect(w / 2 - 2 + sinA * 2, barCenterY - barHeight / 2 + 1, 4, barHeight - 2);
      }

      // Optional Glass pH Electrode docked LEFT-CENTER inside liquid (clear of BORO 3.3 & right graduations!)
      if (p.showElectrode) {
        const probeX = innerX + innerW * 0.41;
        const probeTopY = by - 8;
        const probeTipY = Math.min(innerBottom - 36, Math.max(by + 74, surfaceY + 52));
        const probeGrad = ctx.createLinearGradient(probeX - 7, 0, probeX + 7, 0);
        probeGrad.addColorStop(0, 'rgba(226, 232, 240, 0.9)');
        probeGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.96)');
        probeGrad.addColorStop(1, 'rgba(148, 163, 184, 0.85)');
        ctx.fillStyle = probeGrad;
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(probeX - 6.5, probeTopY, 13, probeTipY - probeTopY, 6);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(15, 118, 110, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(probeX, probeTopY + 14);
        ctx.lineTo(probeX, probeTipY - 12);
        ctx.stroke();

        ctx.fillStyle = 'rgba(16, 185, 129, 0.34)';
        ctx.strokeStyle = 'rgba(5, 150, 105, 0.8)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(probeX, probeTipY, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0284C7';
        ctx.beginPath();
        ctx.roundRect(probeX - 8, probeTopY, 16, 22, 4);
        ctx.fill();
      }

      ctx.restore(); // inner clip

      // Right-side auto-scaled graduations
      const marks = computeBeakerTicks(p.maxVolumeMl);
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const ml of marks) {
        const frac = ml / p.maxVolumeMl;
        const my = innerBottom - frac * usableLiquidH;
        const isTarget = p.targetHighlightMl !== undefined && ml === p.targetHighlightMl;
        const tickLen = isTarget ? 22 : 12;
        ctx.strokeStyle = isTarget ? 'rgba(14, 165, 233, 0.92)' : 'rgba(71, 85, 105, 0.55)';
        ctx.lineWidth = isTarget ? 2 : 1.25;
        ctx.beginPath();
        ctx.moveTo(bx + beakerW - 14 - tickLen, my);
        ctx.lineTo(bx + beakerW - 14, my);
        ctx.stroke();
        ctx.fillStyle = isTarget ? 'rgba(2, 132, 199, 0.95)' : 'rgba(71, 85, 105, 0.72)';
        ctx.fillText(`${ml}`, bx + beakerW - 18 - tickLen, my);
      }

      // BORO 3.3 Glass Print
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(100, 116, 139, 0.48)';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillText('BORO 3.3', bx + 16, by + 44);
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.fillText(`${p.maxVolumeMl} mL`, bx + 16, by + 56);

      // Glossy reflections & outer wall
      const leftGloss = ctx.createLinearGradient(bx + 10, 0, bx + 28, 0);
      leftGloss.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
      leftGloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = leftGloss;
      ctx.fillRect(bx + 10, by + 16, 18, beakerH - 32);

      const rightGloss = ctx.createLinearGradient(bx + beakerW - 22, 0, bx + beakerW - 8, 0);
      rightGloss.addColorStop(0, 'rgba(255, 255, 255, 0)');
      rightGloss.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
      ctx.fillStyle = rightGloss;
      ctx.fillRect(bx + beakerW - 22, by + 16, 14, beakerH - 32);

      ctx.strokeStyle = p.highlightTarget ? 'rgba(14, 165, 233, 0.95)' : 'rgba(148, 163, 184, 0.85)';
      ctx.lineWidth = p.highlightTarget ? 3 : 2.2;
      roundBottomBeakerPath(ctx, bx, by, beakerW, beakerH, 18);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeStyle = p.highlightTarget ? 'rgba(14, 165, 233, 0.95)' : 'rgba(148, 163, 184, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(w / 2, by + 2, beakerW / 2 + 4, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      if ((p.hasStirBar && p.rpm > 0) || anim.barDropY > 0.001) {
        rafId = requestAnimationFrame(draw);
      }
    }

    scheduleDraw();
    return () => {
      scheduleDrawRef.current = null;
      if (rafId !== 0) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block pointer-events-none" />;
}

/**
 * Canonical LabCraft **Magnetic Stirrer + Beaker + Conical Vortex (`دوامة مخروطية`)** component.
 * Extracted verbatim from Mobile Phase Prep (`Standard B`) as the single source of truth.
 */
export function MagneticStirrerBeaker({
  volumeMl,
  maxVolumeMl = 150,
  rpm,
  maxRpm = 1200,
  maxSafeRpm = 1000,
  onChangeRpm,
  homogeneityPct,
  mixedThresholdPct = 85,
  hasStirBar,
  stirBarDropTrigger = 0,
  showElectrode = false,
  electrodeDocked = false,
  liquidColor,
  highlightTarget = null,
  showHeaterTemp = false,
  heaterTempC,
  targetHighlightMl,
  compact = false,
  isAr = true,
  labels,
  beakerDropRef,
  customCanvas,
  children,
  testIds,
}: MagneticStirrerBeakerProps) {
  const mixPct = Math.round(Math.max(0, Math.min(100, homogeneityPct)));
  const isOverRpm = rpm > maxSafeRpm;
  const isMixed = mixPct >= mixedThresholdPct;
  const electrodeActive = showElectrode || electrodeDocked;
  const resolvedRpmLabel =
    labels.rpmLabel.trim().toUpperCase() === 'RPM'
      ? isAr
        ? 'السرعة'
        : 'SPEED'
      : labels.rpmLabel;
  const resolvedTempLabel =
    !labels.tempLabel || labels.tempLabel.trim() === '°C'
      ? isAr
        ? 'الحرارة'
        : 'TEMP'
      : labels.tempLabel;

  const canvasNode = customCanvas ?? (
    <GenericBeakerVortexCanvas
      volumeMl={volumeMl}
      maxVolumeMl={maxVolumeMl}
      rpm={rpm}
      maxRpm={maxRpm}
      maxSafeRpm={maxSafeRpm}
      homogeneityPct={mixPct}
      hasStirBar={hasStirBar}
      stirBarDropTrigger={stirBarDropTrigger}
      showElectrode={electrodeActive}
      liquidColor={liquidColor}
      highlightTarget={highlightTarget}
      targetHighlightMl={targetHighlightMl}
    />
  );

  if (compact) {
    return (
      <div className="relative flex flex-col items-center justify-end min-w-0 min-h-0 h-full">
        {children}

        {/* Beaker Canvas — flex-1 min-h-0 ensures ZERO overlap with top strip or stirrer */}
        <div
          ref={beakerDropRef}
          data-testid={testIds?.beaker ?? 'magnetic-stirrer-beaker-dropzone'}
          className="relative flex-1 min-h-0 w-full max-w-[270px] -mb-2 z-10"
        >
          {canvasNode}
        </div>

        {/* White Ceramic Stirrer Top Plate */}
        <div
          className="w-[184px] h-3.5 rounded-xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/80 shadow-xs relative z-[5] flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <div className="w-24 h-1 rounded-full bg-slate-200/80" />
        </div>

        {/* Compact Digital Magnetic Stirrer Chassis */}
        <div
          data-testid={testIds?.chassis ?? 'magnetic-stirrer-chassis'}
          className="w-full max-w-[296px] -mt-1 rounded-2xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border border-slate-600/80 px-2.5 py-2 shadow-xl relative z-[6] shrink-0"
        >
          <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 mb-1 px-0.5">
            <span className="truncate">{labels.stirrerTitle}</span>
            <span dir="ltr" className="font-lab-mono text-sky-400 shrink-0 ms-1 [unicode-bidi:isolate]">
              MAGNETIC STIRRER
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-700/90 px-2 py-1.5 shadow-inner space-y-1">
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[9px] font-bold text-slate-400 shrink-0">
                  {resolvedRpmLabel}
                </span>
                <div
                  dir="ltr"
                  data-testid={testIds?.rpmReadout ?? 'magnetic-stirrer-rpm-readout'}
                  className={`font-lab-mono text-sm font-extrabold tabular-nums leading-none whitespace-nowrap [unicode-bidi:isolate] ${
                    isOverRpm
                      ? 'text-rose-400'
                      : rpm > 0
                        ? 'text-sky-400'
                        : 'text-slate-300'
                  }`}
                >
                  {rpm}{' '}
                  <span className="text-[8.5px] font-bold text-slate-400">
                    RPM
                  </span>
                </div>
              </div>
              <div className={`grid ${showHeaterTemp ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 pt-1 border-t border-slate-800`}>
                <div className="min-w-0">
                  <div className="text-[8px] font-bold text-slate-500 truncate">
                    {labels.volLabel}
                  </div>
                  <div
                    dir="ltr"
                    data-testid={testIds?.volReadout ?? 'magnetic-stirrer-vol-readout'}
                    className="font-lab-mono text-[10.5px] font-extrabold text-emerald-400 tabular-nums whitespace-nowrap [unicode-bidi:isolate]"
                  >
                    {volumeMl.toFixed(1)} mL
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[8px] font-bold text-slate-500 truncate">
                    {labels.mixLabel}
                  </div>
                  <div
                    dir="ltr"
                    data-testid={testIds?.mixReadout ?? 'magnetic-stirrer-mix-readout'}
                    className={`font-lab-mono text-[10.5px] font-extrabold tabular-nums whitespace-nowrap [unicode-bidi:isolate] ${
                      isMixed ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {mixPct}%
                  </div>
                </div>
                {showHeaterTemp && (
                  <div className="min-w-0">
                    <div className="text-[8px] font-bold text-slate-500 truncate">
                      {resolvedTempLabel}
                    </div>
                    <div
                      dir="ltr"
                      data-testid={testIds?.tempReadout ?? 'magnetic-stirrer-temp-readout'}
                      className="font-lab-mono text-[10.5px] font-extrabold text-orange-300 tabular-nums whitespace-nowrap [unicode-bidi:isolate]"
                    >
                      {(heaterTempC ?? 25).toFixed(1)} °C
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center shrink-0 scale-[0.82] -my-2">
              <RotaryRpmDial
                rpm={rpm}
                onChangeRpm={onChangeRpm}
                ariaLabel={labels.rpmLabel}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-end shrink-0 h-full">
      {children}

      {/* Hero Borosilicate Glass Beaker Drop Zone */}
      <div
        ref={beakerDropRef}
        data-testid={testIds?.beaker ?? 'magnetic-stirrer-beaker-dropzone'}
        className="relative flex-1 min-h-[185px] max-h-[255px] sm:max-h-[385px] w-[198px] sm:w-[365px] -mb-3 z-10"
      >
        {canvasNode}
      </div>

      {/* White Ceramic Stirrer Top Plate */}
      <div
        className="w-[186px] sm:w-[322px] h-5 sm:h-7 rounded-2xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/80 shadow-[0_6px_16px_rgba(15,23,42,0.12)] relative z-[5] flex items-center justify-center"
        aria-hidden="true"
      >
        <div className="w-28 sm:w-48 h-1.5 rounded-full bg-slate-200/80" />
      </div>

      {/* Sleek Digital Magnetic Stirrer Chassis (Single-Hero Studio Aesthetic) */}
      <div
        data-testid={testIds?.chassis ?? 'magnetic-stirrer-chassis'}
        className="w-[214px] sm:w-[364px] -mt-1.5 rounded-3xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border border-slate-600/80 px-2.5 sm:px-5 pt-2.5 sm:pt-3.5 pb-2.5 sm:pb-3.5 shadow-[0_24px_45px_-12px_rgba(15,23,42,0.38),0_8px_18px_-6px_rgba(15,23,42,0.22)] relative z-[6]"
      >
        {/* Subtle top metallic trim */}
        <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold text-slate-400 mb-1.5 sm:mb-2 px-0.5">
          <span className="truncate">{labels.stirrerTitle}</span>
          <span dir="ltr" className="font-lab-mono text-sky-400 shrink-0 ms-1 [unicode-bidi:isolate]">
            MAGNETIC STIRRER
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Digital LED Readout Console */}
          <div className="flex-1 min-w-0 rounded-2xl bg-slate-950 border border-slate-700/90 p-2 sm:p-3 shadow-inner space-y-1.5 sm:space-y-2">
            {/* Live RPM Readout */}
            <div className="flex items-baseline justify-between gap-1.5">
              <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 shrink-0">
                {resolvedRpmLabel}
              </span>
              <div
                dir="ltr"
                data-testid={testIds?.rpmReadout ?? 'magnetic-stirrer-rpm-readout'}
                className={`font-lab-mono text-base sm:text-2xl font-extrabold tabular-nums leading-none whitespace-nowrap [unicode-bidi:isolate] ${
                  isOverRpm
                    ? 'text-rose-400'
                    : rpm > 0
                      ? 'text-sky-400'
                      : 'text-slate-300'
                }`}
              >
                {rpm}{' '}
                <span className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                  RPM
                </span>
              </div>
            </div>

            {/* Volume & Homogeneity Sub-Row */}
            <div className={`grid ${showHeaterTemp ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 sm:gap-2 pt-1.5 border-t border-slate-800`}>
              <div className="min-w-0">
                <div className="text-[8px] sm:text-[9px] font-bold text-slate-500 truncate">
                  {labels.volLabel}
                </div>
                <div
                  dir="ltr"
                  data-testid={testIds?.volReadout ?? 'magnetic-stirrer-vol-readout'}
                  className="font-lab-mono text-[10.5px] sm:text-sm font-extrabold text-emerald-400 tabular-nums whitespace-nowrap [unicode-bidi:isolate]"
                >
                  {volumeMl.toFixed(1)} mL
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[8px] sm:text-[9px] font-bold text-slate-500 truncate">
                  {labels.mixLabel}
                </div>
                <div
                  dir="ltr"
                  data-testid={testIds?.mixReadout ?? 'magnetic-stirrer-mix-readout'}
                  className={`font-lab-mono text-[10.5px] sm:text-sm font-extrabold tabular-nums whitespace-nowrap [unicode-bidi:isolate] ${
                    isMixed ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {mixPct}%
                </div>
              </div>
              {showHeaterTemp && (
                <div className="min-w-0">
                  <div className="text-[8px] sm:text-[9px] font-bold text-slate-500 truncate">
                    {resolvedTempLabel}
                  </div>
                  <div
                    dir="ltr"
                    data-testid={testIds?.tempReadout ?? 'magnetic-stirrer-temp-readout'}
                    className="font-lab-mono text-[10.5px] sm:text-sm font-extrabold text-orange-300 tabular-nums whitespace-nowrap [unicode-bidi:isolate]"
                  >
                    {(heaterTempC ?? 25).toFixed(1)} °C
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tactile Rotary RPM Dial */}
          <div className="flex flex-col items-center shrink-0">
            <RotaryRpmDial
              rpm={rpm}
              onChangeRpm={onChangeRpm}
              ariaLabel={labels.rpmLabel}
            />
            {labels.dialHint && (
              <span className="text-[9px] font-bold text-slate-400 -mt-0.5">
                {labels.dialHint}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Soft Studio Floor Contact Shadow directly beneath Stirrer Base */}
      <div
        className="w-[214px] sm:w-[392px] h-4 -mt-2 rounded-full bg-slate-900/18 blur-md pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Canonical SVG-Space Twin for Direct Pointer Drag-and-Drop SVG Benches   */
/*    (Exact Mobile Phase Prep chassis, cyan rotary knob, spinning pill bar,  */
/*     BORO 3.3 beaker/Erlenmeyer, and REAL parabolic conical funnel vortex!) */
/* -------------------------------------------------------------------------- */

export interface MagneticStirrerBeakerSvgProps {
  /** Center X of the ceramic plate / vessel base in SVG user units */
  cx: number;
  /** Y of the top surface of the ceramic stirrer plate (where the beaker floor rests) */
  plateTopY: number;
  /** Beaker inner width in SVG units (default 124) */
  beakerWidth?: number;
  /** Beaker height in SVG units (default 128) */
  beakerHeight?: number;
  /** Vessel glass silhouette: BORO 3.3 beaker or 250 mL Erlenmeyer flask */
  vesselShape?: 'beaker' | 'erlenmeyer';
  /** Current liquid volume (mL) */
  volumeMl: number;
  /** Maximum capacity (mL) — auto-scales volumetric graduations */
  maxVolumeMl: number;
  /** Current stirrer RPM */
  rpm: number;
  /** Dial maximum RPM (default 600) */
  maxRpm?: number;
  /** Minimum RPM required to visibly spin the PTFE bar & draw a vortex */
  minSpinRpm?: number;
  /** Homogeneity / dissolution clarity percentage (0–100) */
  homogeneityPct: number;
  /** Whether the white PTFE magnetic stir bar is seated inside the vessel */
  hasStirBar: boolean;
  /** Optional bounce offset (0..1) when stir bar drops in */
  stirBarDropBounce?: number;
  /** Animation phase in radians (incremented by parent rAF loop) */
  swirlPhase?: number;
  /** Base liquid color hex */
  liquidColor?: string;
  /** Liquid opacity override (e.g. for indicator transparency in titrations) */
  liquidOpacity?: number;
  /** Optional undissolved solute turbidity (0..1) */
  cloudOpacity?: number;
  /** Left-center docked glass pH electrode inside liquid (clear of right-side ticks) */
  showElectrode?: boolean;
  electrodeDocked?: boolean;
  electrodeBulbColor?: string;
  /** Optional hotplate temperature cell (°C) */
  showHeaterTemp?: boolean;
  heaterTempC?: number;
  /** Arabic vs English header labels */
  isAr?: boolean;
  /** Training-only dashed rim highlight while dragging tools */
  highlightDropZone?: boolean;
  /** Training-only glowing cue ring around rotary RPM knob */
  highlightRpmKnob?: boolean;
  knobDragging?: boolean;
  onKnobPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onKnobPointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onKnobPointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onKnobPointerCancel?: (e: React.PointerEvent<SVGGElement>) => void;
  onKnobLostPointerCapture?: (e: React.PointerEvent<SVGGElement>) => void;
  onKnobKeyDown?: (e: React.KeyboardEvent<SVGGElement>) => void;
  onKnobClick?: (e: React.MouseEvent<SVGGElement>) => void;
  onElectrodePointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  onElectrodePointerMove?: (e: React.PointerEvent<SVGGElement>) => void;
  onElectrodePointerUp?: (e: React.PointerEvent<SVGGElement>) => void;
  onElectrodePointerCancel?: (e: React.PointerEvent<SVGGElement>) => void;
  onElectrodeLostPointerCapture?: (e: React.PointerEvent<SVGGElement>) => void;
  testIds?: {
    chassis?: string;
    rpmReadout?: string;
    dial?: string;
    electrode?: string;
  };
  /** Optional overlay inside SVG (e.g. pouring stream, ripples, solute crystals) */
  children?: React.ReactNode;
}

/**
 * Shared SVG-native **Magnetic Stirrer + BORO 3.3 Beaker/Erlenmeyer + Conical Funnel Vortex**.
 * Used by interactive `<svg>` workbenches (e.g. USP `<711>` Stage 1, Acid-Base Titration) so
 * every magnetic stirring bench in LabCraft shares the exact same hardware silhouette & vortex physics.
 */
export function MagneticStirrerBeakerSvg({
  cx,
  plateTopY,
  beakerWidth = 124,
  beakerHeight = 128,
  vesselShape = 'beaker',
  volumeMl,
  maxVolumeMl,
  rpm,
  maxRpm = 600,
  minSpinRpm = 120,
  homogeneityPct,
  hasStirBar,
  stirBarDropBounce = 0,
  swirlPhase: externalSwirlPhase,
  liquidColor = '#38BDF8',
  liquidOpacity,
  cloudOpacity = 0,
  showElectrode = false,
  electrodeDocked = false,
  electrodeBulbColor = '#38BDF8',
  showHeaterTemp = false,
  heaterTempC = 25,
  isAr = true,
  highlightDropZone = false,
  highlightRpmKnob = false,
  knobDragging = false,
  onKnobPointerDown,
  onKnobPointerMove,
  onKnobPointerUp,
  onKnobPointerCancel,
  onKnobLostPointerCapture,
  onKnobKeyDown,
  onKnobClick,
  onElectrodePointerDown,
  onElectrodePointerMove,
  onElectrodePointerUp,
  onElectrodePointerCancel,
  onElectrodeLostPointerCapture,
  testIds,
  children,
}: MagneticStirrerBeakerSvgProps) {
  const uid = useId().replace(/:/g, '');
  const halfW = beakerWidth / 2;
  const xLeft = cx - halfW;
  const xRight = cx + halfW;
  const yBottom = plateTopY;
  const yTop = plateTopY - beakerHeight;
  const liquidBottom = yBottom - 4;
  const liquidTopFull = yTop + 12;
  const usableH = liquidBottom - liquidTopFull;
  const fillRatio = Math.max(0, Math.min(1, volumeMl / Math.max(1, maxVolumeMl)));
  const liquidTopY = liquidBottom - fillRatio * usableH;

  const spinning = hasStirBar && rpm >= minSpinRpm && volumeMl > maxVolumeMl * 0.04;
  const rpmNorm = Math.max(0, Math.min(1, rpm / Math.max(1, maxRpm)));
  const [autoPhase, setAutoPhase] = useState(0);
  useEffect(() => {
    if (externalSwirlPhase !== undefined || !spinning) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      setAutoPhase((p) => (p + dt * (2.6 + rpmNorm * 6.8)) % (Math.PI * 20));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [externalSwirlPhase, spinning, rpmNorm]);
  const swirlPhase = externalSwirlPhase ?? autoPhase;
  const mixPct = Math.round(Math.max(0, Math.min(100, homogeneityPct)));
  const mixFrac = mixPct / 100;
  const liquidH = liquidBottom - liquidTopY;

  // REAL Parabolic V-Shaped Conical Funnel Vortex geometry (never flat floating ovals!)
  const vortexDepth = spinning
    ? Math.min(liquidH * 0.68, Math.max(7, Math.pow(rpmNorm, 1.35) * (beakerHeight * 0.36)))
    : 0;
  const edgeRise = vortexDepth * 0.14;
  const funnelTopW =
    vesselShape === 'erlenmeyer'
      ? Math.min(halfW * (0.34 + 0.18 * (1 - fillRatio)), beakerWidth * 0.24)
      : halfW * (0.32 + rpmNorm * 0.26);
  const funnelTipY = Math.min(liquidBottom - 10, liquidTopY + vortexDepth + Math.min(14, liquidH * 0.22));

  const meniscusPath = useMemo(() => {
    const leftEdge = vesselShape === 'erlenmeyer' ? cx - (halfW * (0.38 + (1 - fillRatio) * 0.56)) : xLeft;
    const rightEdge = vesselShape === 'erlenmeyer' ? cx + (halfW * (0.38 + (1 - fillRatio) * 0.56)) : xRight;
    if (volumeMl <= 0) return '';
    const steps = 28;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = leftEdge + t * (rightEdge - leftEdge);
      const d = Math.abs(t - 0.5) * 2; // 0 center .. 1 wall
      const dip = vortexDepth * Math.exp(-Math.pow(d * 2.45, 2));
      const rise = edgeRise * Math.pow(d, 2);
      const ripple = spinning ? Math.sin(t * 14 + swirlPhase * 1.9) * 0.85 * rpmNorm : 0;
      const py = liquidTopY + dip - rise + ripple;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [cx, edgeRise, fillRatio, halfW, liquidTopY, rpmNorm, spinning, swirlPhase, vesselShape, volumeMl, vortexDepth, xLeft, xRight]);

  const liquidBodyPath = useMemo(() => {
    if (!meniscusPath) return '';
    const botR = xRight + (vesselShape === 'erlenmeyer' ? 2 : 0);
    const botL = xLeft - (vesselShape === 'erlenmeyer' ? 2 : 0);
    return `${meniscusPath} L ${botR} ${yBottom + 2} L ${botL} ${yBottom + 2} Z`;
  }, [meniscusPath, vesselShape, xLeft, xRight, yBottom]);

  // Helical downward-tapering swirl curve lines inside the conical funnel
  const helixPaths = useMemo(() => {
    if (!spinning || vortexDepth < 5) return [];
    const span = Math.max(8, funnelTipY - liquidTopY - 6);
    return [0, 1, 2, 3].map((idx) => {
      const frac = ((idx / 4) + ((swirlPhase * 0.28) % 1)) % 1;
      const ry = liquidTopY + 5 + frac * span;
      const rx = Math.max(3, funnelTopW * (1 - frac * 0.82));
      const ryRad = Math.max(1.2, rx * 0.24);
      // Curved front arc with subtle taper gives real 3D funnel rotation without flat static ovals
      const opacity = (1 - frac * 0.55) * (0.48 + rpmNorm * 0.36);
      return {
        d: `M ${(cx - rx).toFixed(1)} ${ry.toFixed(1)} Q ${cx.toFixed(1)} ${(ry + ryRad * 2.2).toFixed(1)} ${(cx + rx).toFixed(1)} ${ry.toFixed(1)}`,
        opacity,
        strokeW: Math.max(0.9, 1.8 - frac * 0.8),
      };
    });
  }, [cx, funnelTipY, funnelTopW, liquidTopY, rpmNorm, spinning, swirlPhase, vortexDepth]);

  // Chassis dimensions (exact dark navy metallic Mobile Phase Prep silhouette!)
  const chassisW = Math.max(170, beakerWidth + 48);
  const chassisH = 64;
  const chassisX = cx - chassisW / 2;
  const chassisY = plateTopY + 6;
  const lcdX = chassisX + 10;
  const lcdW = chassisW - 64;
  const knobCx = chassisX + chassisW - 28;
  const knobCy = chassisY + 33;

  // Rotary knob LED arc math
  const knobNorm = Math.max(0, Math.min(1, rpm / Math.max(1, maxRpm)));
  const knobDeg = -135 + knobNorm * 270;
  const knobR = 15.5;
  const knobCirc = 2 * Math.PI * knobR;
  const knobTrackLen = knobCirc * (270 / 360);
  const knobActiveLen = knobTrackLen * knobNorm;

  // Stir bar spin visual width
  const barFullW = Math.min(34, beakerWidth * 0.29);
  const barScaleX = spinning ? 0.32 + 0.68 * Math.abs(Math.cos(swirlPhase * 1.4)) : 1;
  const barY = yBottom - 8 - stirBarDropBounce * (beakerHeight * 0.58);

  // Volumetric graduation ticks auto-scaled to maxVolumeMl (right side, NEVER covered by electrode!)
  const ticks = computeBeakerTicks(maxVolumeMl).filter((ml) => ml <= maxVolumeMl);
  const resolvedLiquidOpacity = liquidOpacity ?? (0.42 + (1 - mixFrac) * 0.2);
  const electrodeActive = showElectrode || electrodeDocked;
  const electrodeX = cx - halfW * 0.22; // clear of BOTH BORO 3.3 / 150 mL left & graduation ticks right!

  // Beaker/Erlenmeyer outline paths
  const vesselClipPathD =
    vesselShape === 'erlenmeyer'
      ? `M ${cx - 16} ${yTop} L ${cx + 16} ${yTop} L ${cx + 16} ${yTop + 26} L ${xRight} ${yBottom - 4} Q ${xRight} ${yBottom} ${xRight - 6} ${yBottom} L ${xLeft + 6} ${yBottom} Q ${xLeft} ${yBottom} ${xLeft} ${yBottom - 4} L ${cx - 16} ${yTop + 26} Z`
      : `M ${xLeft} ${yTop} L ${xRight} ${yTop} L ${xRight} ${yBottom - 6} Q ${xRight} ${yBottom} ${xRight - 8} ${yBottom} L ${xLeft + 8} ${yBottom} Q ${xLeft} ${yBottom} ${xLeft} ${yBottom - 6} Z`;

  const vesselStrokePathD =
    vesselShape === 'erlenmeyer'
      ? `M ${cx - 18} ${yTop - 2} L ${cx - 15} ${yTop + 2} L ${cx - 15} ${yTop + 26} L ${xLeft} ${yBottom - 5} Q ${xLeft} ${yBottom} ${xLeft + 7} ${yBottom} L ${xRight - 7} ${yBottom} Q ${xRight} ${yBottom} ${xRight} ${yBottom - 5} L ${cx + 15} ${yTop + 26} L ${cx + 15} ${yTop + 2} L ${cx + 18} ${yTop - 2}`
      : `M ${xLeft - 6} ${yTop - 2} L ${xLeft} ${yTop + 2} L ${xLeft} ${yBottom - 6} Q ${xLeft} ${yBottom} ${xLeft + 8} ${yBottom} L ${xRight - 8} ${yBottom} Q ${xRight} ${yBottom} ${xRight} ${yBottom - 6} L ${xRight} ${yTop + 2} L ${xRight + 4} ${yTop - 2}`;

  return (
    <g>
      <defs>
        <clipPath id={`msb-clip-${uid}`}>
          <path d={vesselClipPathD} />
        </clipPath>
        <linearGradient id={`msb-liq-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={liquidColor} stopOpacity={Math.max(0.14, resolvedLiquidOpacity * 0.72)} />
          <stop offset="100%" stopColor={liquidColor} stopOpacity={Math.min(0.88, resolvedLiquidOpacity * 1.18)} />
        </linearGradient>
        <linearGradient id={`msb-vortex-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id={`msb-chassis-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="45%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={`msb-plate-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <filter id={`msb-cyan-glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Contact Shadow below Stirrer Chassis */}
      <ellipse
        cx={cx}
        cy={chassisY + chassisH + 2}
        rx={chassisW * 0.52}
        ry="5.5"
        fill="rgba(15,23,42,0.2)"
        className="pointer-events-none"
      />

      {/* White Ceramic Stirrer Top Plate */}
      <rect
        x={cx - (beakerWidth + 20) / 2}
        y={plateTopY}
        width={beakerWidth + 20}
        height={9}
        rx={4}
        fill={`url(#msb-plate-${uid})`}
        stroke="#CBD5E1"
        strokeWidth="1.2"
        pointerEvents="none"
      />
      <rect
        x={cx - beakerWidth * 0.28}
        y={plateTopY + 3.2}
        width={beakerWidth * 0.56}
        height={2.2}
        rx={1.1}
        fill="#CBD5E1"
        opacity="0.7"
        pointerEvents="none"
      />

      {/* Frosted Back Glass Body */}
      <path d={vesselClipPathD} fill="#FFFFFF" fillOpacity="0.52" pointerEvents="none" />

      {/* Training-only dashed drop-zone rim highlight */}
      {highlightDropZone && (
        <rect
          x={xLeft - 6}
          y={yTop - 8}
          width={beakerWidth + 12}
          height={beakerHeight + 10}
          rx={10}
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="2.2"
          strokeDasharray="6 4"
          opacity="0.78"
          className="pointer-events-none"
        />
      )}

      {/* LIQUID, REAL CONICAL FUNNEL VORTEX, TURBIDITY, STIR BAR */}
      <g clipPath={`url(#msb-clip-${uid})`}>
        {volumeMl > 0 && liquidBodyPath && (
          <>
            <path d={liquidBodyPath} fill={`url(#msb-liq-${uid})`} />

            {/* Real Conical Funnel Vortex Cavity (curving down from meniscus toward stir bar!) */}
            {spinning && vortexDepth >= 5 && (
              <g className="pointer-events-none">
                <path
                  d={`M ${(cx - funnelTopW).toFixed(1)} ${liquidTopY.toFixed(1)} Q ${(cx - funnelTopW * 0.22).toFixed(1)} ${(liquidTopY + vortexDepth * 0.58).toFixed(1)} ${(cx - 2.2).toFixed(1)} ${funnelTipY.toFixed(1)} L ${(cx + 2.2).toFixed(1)} ${funnelTipY.toFixed(1)} Q ${(cx + funnelTopW * 0.22).toFixed(1)} ${(liquidTopY + vortexDepth * 0.58).toFixed(1)} ${(cx + funnelTopW).toFixed(1)} ${liquidTopY.toFixed(1)} Z`}
                  fill={`url(#msb-vortex-${uid})`}
                />
                {/* Downward-tapering swirling funnel streamlines */}
                {helixPaths.map((h, i) => (
                  <path
                    key={i}
                    d={h.d}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={h.strokeW}
                    strokeLinecap="round"
                    opacity={h.opacity}
                  />
                ))}
                {/* Central vortex spine shimmer */}
                <line
                  x1={cx}
                  y1={liquidTopY + 3}
                  x2={cx}
                  y2={funnelTipY}
                  stroke="#E0F2FE"
                  strokeWidth="1.2"
                  strokeDasharray="5 4"
                  opacity="0.58"
                />
              </g>
            )}

            {/* Crisp specular meniscus rim */}
            <path
              d={meniscusPath}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2.4"
              opacity="0.92"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Undissolved solute crystals / cloudiness linked to cloudOpacity */}
        {cloudOpacity > 0.04 && (
          <g opacity={cloudOpacity} className="pointer-events-none">
            {[
              [-0.36, 0.92], [-0.24, 0.95], [-0.11, 0.9], [0.03, 0.95], [0.18, 0.91], [0.32, 0.94],
              [-0.26, 0.78], [-0.08, 0.73], [0.12, 0.76], [0.28, 0.72], [-0.18, 0.62], [0.08, 0.6],
            ].map(([fx, fy], idx) => {
              const driftX = spinning ? Math.sin(swirlPhase + idx * 0.9) * (halfW * 0.24) : 0;
              const driftY = spinning ? -(mixFrac * 18 + Math.cos(swirlPhase + idx) * 4) : 0;
              return (
                <circle
                  key={idx}
                  cx={cx + fx * beakerWidth + driftX}
                  cy={yTop + fy * beakerHeight + driftY}
                  r={volumeMl < maxVolumeMl * 0.08 ? 3 : 2.3}
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="0.6"
                />
              );
            })}
          </g>
        )}

        {/* Spinning White PTFE Pill Magnetic Stir Bar on floor */}
        {hasStirBar && (
          <g transform={`translate(${cx}, ${barY})`} className="pointer-events-none">
            {spinning && stirBarDropBounce < 0.05 && (
              <ellipse
                cx={0}
                cy={0}
                rx={barFullW * 0.56}
                ry={4.5}
                fill="rgba(255,255,255,0.28)"
              />
            )}
            <ellipse cx={0} cy={4} rx={barFullW * 0.45 * barScaleX} ry={2} fill="rgba(15,23,42,0.18)" />
            <g transform={`scale(${barScaleX}, 1)`}>
              <rect
                x={-barFullW / 2}
                y={-4}
                width={barFullW}
                height={8}
                rx={4}
                fill="#FFFFFF"
                stroke="#64748B"
                strokeWidth="1.2"
              />
              <line x1={0} y1={-3.4} x2={0} y2={3.4} stroke="#CBD5E1" strokeWidth="1.6" />
            </g>
          </g>
        )}

        {/* Extra caller content clipped inside liquid (ripples, custom crystals, etc.) */}
        {children}
      </g>

      {/* Left-Center Docked Glass pH Electrode (NEVER covers right-side graduation numbers!) */}
      {electrodeActive && (
        <g
          data-testid={testIds?.electrode}
          pointerEvents={onElectrodePointerDown ? 'auto' : 'none'}
          style={onElectrodePointerDown ? { cursor: 'grab', touchAction: 'none' } : undefined}
          onPointerDown={onElectrodePointerDown}
          onPointerMove={onElectrodePointerMove}
          onPointerUp={onElectrodePointerUp}
          onPointerCancel={onElectrodePointerCancel}
          onLostPointerCapture={onElectrodeLostPointerCapture}
        >
          {/* Generous invisible thumb hitbox for undocking electrode */}
          {onElectrodePointerDown && (
            <rect
              x={electrodeX - 18}
              y={yTop - 24}
              width={36}
              height={Math.max(82, beakerHeight * 0.78 + 26)}
              fill="transparent"
            />
          )}
          {/* Rim clamp */}
          <rect
            x={electrodeX - 7}
            y={yTop - 5}
            width={14}
            height={10}
            rx={3}
            fill="#475569"
            stroke="#1E293B"
            strokeWidth="1"
          />
          {/* Blue electrode cap collar */}
          <rect
            x={electrodeX - 5}
            y={yTop - 16}
            width={10}
            height={12}
            rx={2.5}
            fill="#0284C7"
          />
          {/* Borosilicate barrel */}
          <rect
            x={electrodeX - 4}
            y={yTop - 4}
            width={8}
            height={Math.max(54, beakerHeight * 0.72)}
            rx={3.5}
            fill="#E2E8F0"
            stroke="#334155"
            strokeWidth="1.1"
          />
          <rect
            x={electrodeX - 1.5}
            y={yTop + 8}
            width={3}
            height={Math.max(36, beakerHeight * 0.52)}
            fill="#0F766E"
            opacity="0.32"
          />
          {/* Glass pH bulb */}
          <circle
            cx={electrodeX}
            cy={yTop + Math.max(54, beakerHeight * 0.72)}
            r={5}
            fill={electrodeBulbColor}
            stroke="#0F172A"
            strokeWidth="1"
          />
        </g>
      )}

      {/* Front Borosilicate Glass Wall, Specular Reflections & Auto-Scaled Right Ticks */}
      <path
        d={vesselStrokePathD}
        fill="none"
        stroke="#475569"
        strokeWidth="2.4"
        strokeLinejoin="round"
        className="pointer-events-none"
      />
      {vesselShape === 'beaker' && (
        <>
          <line
            x1={xLeft + 6}
            y1={yTop + 8}
            x2={xLeft + 6}
            y2={yBottom - 10}
            stroke="#FFFFFF"
            strokeWidth="3.2"
            opacity="0.65"
            strokeLinecap="round"
            className="pointer-events-none"
          />
          <text
            x={xLeft + 11}
            y={yTop + 21}
            textAnchor="start"
            fill="#64748B"
            fontSize="6.4"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
            opacity="0.58"
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
            pointerEvents="none"
            className="pointer-events-none"
          >
            BORO 3.3
          </text>
          <text
            x={xLeft + 11}
            y={yTop + 29}
            textAnchor="start"
            fill="#64748B"
            fontSize="6"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
            opacity="0.52"
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
            pointerEvents="none"
            className="pointer-events-none"
          >
            {`\u2066${maxVolumeMl} mL\u2069`}
          </text>
          {/* Right-side graduations */}
          {ticks.map((ml) => {
            const ty = liquidBottom - (ml / maxVolumeMl) * usableH;
            return (
              <g key={ml} pointerEvents="none" className="pointer-events-none">
                <line
                  x1={xRight - 13}
                  y1={ty}
                  x2={xRight - 1}
                  y2={ty}
                  stroke="#475569"
                  strokeWidth="1.2"
                />
                <text
                  x={xRight - 16}
                  y={ty + 2.6}
                  textAnchor="end"
                  fill="#334155"
                  fontSize="7.4"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                  direction="ltr"
                  style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
                >
                  {ml}
                </text>
              </g>
            );
          })}
        </>
      )}

      {/* Dark Navy Metallic MAGNETIC STIRRER Chassis (Canonical Mobile Phase Prep look!) */}
      <g
        data-testid={testIds?.chassis ?? 'magnetic-stirrer-chassis'}
        direction="ltr"
        style={{ direction: 'ltr' }}
      >
        <rect
          x={chassisX}
          y={chassisY}
          width={chassisW}
          height={chassisH}
          rx={12}
          fill={`url(#msb-chassis-${uid})`}
          stroke="#475569"
          strokeWidth="1.3"
          pointerEvents="none"
        />
        {/* Crisp Header Strip — explicit LTR anchor prevents RTL spillover */}
        <text
          x={chassisX + 9}
          y={chassisY + 11.2}
          textAnchor="start"
          fill="#38BDF8"
          fontSize="5.9"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          MAGNETIC STIRRER
        </text>
        <text
          x={chassisX + chassisW - 9}
          y={chassisY + 11.2}
          textAnchor="end"
          fill="#CBD5E1"
          fontSize="5.9"
          fontWeight="700"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {isAr ? 'محرك مغناطيسي رقمي' : 'Digital Stirrer'}
        </text>

        {/* Dark LCD Readout Strip */}
        <rect
          x={lcdX}
          y={chassisY + 16}
          width={lcdW}
          height={39}
          rx={7.5}
          fill="#020617"
          stroke="#334155"
          strokeWidth="1"
          pointerEvents="none"
        />
        {/* Live RPM */}
        <text
          x={lcdX + 6}
          y={chassisY + 30.5}
          textAnchor="start"
          fill="#94A3B8"
          fontSize="6.1"
          fontWeight="700"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {isAr ? 'السرعة' : 'SPEED'}
        </text>
        <text
          x={lcdX + lcdW - 6}
          y={chassisY + 31}
          textAnchor="end"
          data-testid={testIds?.rpmReadout ?? 'magnetic-stirrer-rpm-readout'}
          fill={rpm > 0 ? '#38BDF8' : '#94A3B8'}
          fontSize="11.2"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {`\u2066${Math.round(rpm)} RPM\u2069`}
        </text>
        {/* Subtle horizontal LCD divider */}
        <line
          x1={lcdX + 5}
          y1={chassisY + 36}
          x2={lcdX + lcdW - 5}
          y2={chassisY + 36}
          stroke="#1E293B"
          strokeWidth="0.9"
          pointerEvents="none"
        />
        {/* Volume (mL) */}
        <text
          x={lcdX + 6}
          y={chassisY + 48}
          textAnchor="start"
          fill="#34D399"
          fontSize="7.4"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {`\u2066${volumeMl >= 100 ? Math.round(volumeMl) : volumeMl.toFixed(1)} mL\u2069`}
        </text>
        {/* Optional Temp (°C) */}
        {showHeaterTemp && (
          <text
            x={lcdX + lcdW * 0.54}
            y={chassisY + 48}
            textAnchor="middle"
            fill="#FDBA74"
            fontSize="7.1"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
            pointerEvents="none"
          >
            {`\u2066${heaterTempC.toFixed(0)} °C\u2069`}
          </text>
        )}
        {/* Homogeneity % */}
        <text
          x={lcdX + lcdW - 6}
          y={chassisY + 48}
          textAnchor="end"
          fill={mixPct >= 85 ? '#34D399' : '#FCD34D'}
          fontSize="7.4"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="800"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {`\u2066${mixPct}%\u2069`}
        </text>

        {/* Glowing Cyan Draggable Rotary RPM Knob */}
        <g
          transform={`translate(${knobCx}, ${knobCy})`}
          role="slider"
          tabIndex={0}
          aria-label={isAr ? 'أدر القرص لضبط سرعة التحريك RPM' : 'Turn knob to adjust stirrer RPM'}
          aria-valuemin={0}
          aria-valuemax={maxRpm}
          aria-valuenow={Math.round(rpm)}
          aria-valuetext={`${Math.round(rpm)} RPM`}
          data-testid={testIds?.dial ?? 'magnetic-stirrer-rpm-dial'}
          pointerEvents="auto"
          style={{ cursor: knobDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
          onPointerDown={onKnobPointerDown}
          onPointerMove={onKnobPointerMove}
          onPointerUp={onKnobPointerUp}
          onPointerCancel={onKnobPointerCancel}
          onLostPointerCapture={onKnobLostPointerCapture}
          onKeyDown={onKnobKeyDown}
          onClick={onKnobClick}
        >
          {/* Generous invisible hit area for mobile thumbs */}
          <circle r="24" fill="transparent" />
          {highlightRpmKnob && (
            <circle
              r="19.5"
              fill="rgba(56,189,248,0.14)"
              stroke="#38BDF8"
              strokeWidth="1.4"
              strokeDasharray="3.5 2.5"
              pointerEvents="none"
            />
          )}
          {/* LED track */}
          <circle
            cx="0"
            cy="0"
            r={knobR}
            fill="none"
            stroke="rgba(148,163,184,0.28)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={`${knobTrackLen} ${knobCirc}`}
            transform="rotate(135)"
            pointerEvents="none"
          />
          {knobActiveLen > 0.4 && (
            <circle
              cx="0"
              cy="0"
              r={knobR}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray={`${knobActiveLen} ${knobCirc}`}
              transform="rotate(135)"
              filter={rpm > 0 ? `url(#msb-cyan-glow-${uid})` : undefined}
              pointerEvents="none"
            />
          )}
          {/* Machined knob */}
          <circle
            cx="0"
            cy="0"
            r="11.5"
            fill="#1E293B"
            stroke={knobDragging || rpm > 0 ? '#38BDF8' : '#64748B'}
            strokeWidth="1.4"
            pointerEvents="none"
          />
          <circle cx="0" cy="0" r="8.6" fill="#0F172A" opacity="0.72" pointerEvents="none" />
          <g transform={`rotate(${knobDeg})`} pointerEvents="none">
            <line
              x1="0"
              y1="-2.8"
              x2="0"
              y2="-9.2"
              stroke={rpm > 0 ? '#38BDF8' : '#CBD5E1'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        </g>
        <text
          x={knobCx}
          y={chassisY + chassisH - 3.6}
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="5.4"
          fontWeight="700"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {isAr ? 'أدر القرص' : 'Turn'}
        </text>
      </g>
    </g>
  );
}

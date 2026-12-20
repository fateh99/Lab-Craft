import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { SterilityState } from '../../engine/sterilityEngine';
import { TACTILE_LAB_POLICY } from '../../constants/tactilePolicy';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  RubTrackerState,
  advanceHoldPour,
  advanceRubProgress,
  clientToSvgPoint,
  createRubTracker,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import {
  PORTRAIT_BENCH_VB,
  ZoneTransform,
  formatSvgTransform,
  mapLocalRectToRoot,
} from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface SterilityScene1FiltrationProps {
  state: SterilityState;
  onSanitizeVial: () => void;
  onPourSample: () => void;
  onPourFluidA: () => void;
  onTogglePump: () => void;
  onAdvanceToScene2: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

type DragToolId = 'ipa-swab' | 'vial' | 'fluid-a';

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 440;

// Resting coordinates on desktop landscape bench tray
const SWAB_HOME_DESKTOP: Point2D = { x: 118, y: 298 };
const VIAL_HOME_DESKTOP: Point2D = { x: 254, y: 274 };
const FLUID_A_HOME_DESKTOP: Point2D = { x: 394, y: 256 };

// Hit-test zones in local desktop coordinates
const VIAL_SEPTUM_CENTER_DESKTOP: Point2D = { x: 254, y: 222 };
const FUNNEL_POUR_ZONE_LOCAL = { x: 540, y: 26, width: 220, height: 158 };

/**
 * Scene 1 — Aseptic Filtration & Fluid A Rinse (USP <71> / EP 2.6.1).
 * 100% Zero-Button Tactile Bench:
 * - Drag 70% IPA Swab onto Vial stopper & rub back-and-forth (0 -> 100%).
 * - Drag Injectable Vial over funnel rim & hold/tilt to pour live liquid stream.
 * - Flip on-device physical Vacuum Toggle Switch directly on the filtration manifold.
 * - Drag Fluid A Rinse Bottle over funnel rim & hold/tilt to pour rinse, then run vacuum.
 */
export function SterilityScene1Filtration({
  state,
  onSanitizeVial,
  onPourSample,
  onPourFluidA,
  onTogglePump,
  onAdvanceToScene2,
  onWarn,
}: SterilityScene1FiltrationProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;

  // Responsive layout transforms: Top Zone (Filtration Unit) + Bottom Zone (3 Thumb-Friendly Tools)
  const manifoldXf: ZoneTransform = isPortrait
    ? { tx: -421, ty: -42, scale: 0.94 }
    : { tx: 0, ty: 0, scale: 1 };
  const funnelPourZone = mapLocalRectToRoot(FUNNEL_POUR_ZONE_LOCAL, manifoldXf);

  const swabHome: Point2D = isPortrait ? { x: 74, y: 462 } : SWAB_HOME_DESKTOP;
  const vialHome: Point2D = isPortrait ? { x: 206, y: 432 } : VIAL_HOME_DESKTOP;
  const fluidAHome: Point2D = isPortrait ? { x: 342, y: 414 } : FLUID_A_HOME_DESKTOP;
  const vialSeptumCenter: Point2D = isPortrait
    ? { x: 206, y: 374 }
    : VIAL_SEPTUM_CENTER_DESKTOP;
  const vialSeptumRadius = isPortrait ? 62 : 56;
  const toolScale = isPortrait ? 1.04 : 1;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<{
    tool: DragToolId;
    pointerId: number;
    pos: Point2D;
  } | null>(null);

  const rubTrackerRef = useRef<RubTrackerState>(createRubTracker());
  const [swabProgress, setSwabProgress] = useState(0);
  const [rubSparkleTick, setRubSparkleTick] = useState(0);

  // Continuous tilt-and-pour state while holding vial or Fluid A over funnel rim
  const [pourProgress, setPourProgress] = useState(0);
  const [pouringTool, setPouringTool] = useState<'vial' | 'fluid-a' | null>(null);
  const pourCompletedRef = useRef(false);
  const lastRubSoundRef = useRef(0);

  // Reset local gesture progress when whole simulation resets
  useEffect(() => {
    if (!state.vialSanitized && !state.samplePoured) {
      rubTrackerRef.current = createRubTracker();
      setSwabProgress(0);
    }
  }, [state.vialSanitized, state.samplePoured]);

  // Stop any continuous pour sound if unmounted or drag ends
  useEffect(() => {
    if (!pouringTool) {
      labAudio.stopPourLoop();
      return;
    }
    let currentProgress = 0;
    labAudio.startPourLoop(0);
    const interval = window.setInterval(() => {
      currentProgress = advanceHoldPour(
        currentProgress,
        45,
        TACTILE_LAB_POLICY.gestureThresholds.pourHoldDurationMs
      );
      labAudio.updatePourPitch(currentProgress);
      if (currentProgress >= 1 && !pourCompletedRef.current) {
        pourCompletedRef.current = true;
        window.clearInterval(interval);
        labAudio.stopPourLoop();
        setPourProgress(0);
        setPouringTool(null);
        setActiveDrag(null);
        if (pouringTool === 'vial') {
          onPourSample();
        } else {
          onPourFluidA();
        }
        return;
      }
      setPourProgress(currentProgress);
    }, 45);
    return () => {
      window.clearInterval(interval);
      labAudio.stopPourLoop();
    };
  }, [pouringTool, onPourSample, onPourFluidA]);

  const overFunnelRim =
    activeDrag !== null &&
    (activeDrag.tool === 'vial' || activeDrag.tool === 'fluid-a') &&
    isPointInRect(activeDrag.pos, funnelPourZone);

  const overVialSeptum =
    activeDrag?.tool === 'ipa-swab' &&
    isPointInCircle(
      activeDrag.pos,
      vialSeptumCenter.x,
      vialSeptumCenter.y,
      vialSeptumRadius
    );

  // Sync pouringTool based on continuous hover inside funnelPourZone
  useEffect(() => {
    if (!activeDrag) {
      setPouringTool(null);
      setPourProgress(0);
      pourCompletedRef.current = false;
      return;
    }
    if (activeDrag.tool === 'vial' && overFunnelRim) {
      if (state.samplePoured || state.sampleFiltered) {
        setPouringTool(null);
        return;
      }
      if (state.funnelFillPct > 0) {
        setPouringTool(null);
        return;
      }
      setPouringTool('vial');
    } else if (activeDrag.tool === 'fluid-a' && overFunnelRim) {
      if (!state.sampleFiltered || state.rinsePoured || state.rinseFiltered || state.funnelFillPct > 0) {
        setPouringTool(null);
        return;
      }
      setPouringTool('fluid-a');
    } else {
      setPouringTool(null);
      setPourProgress(0);
    }
  }, [
    activeDrag,
    overFunnelRim,
    state.samplePoured,
    state.sampleFiltered,
    state.rinsePoured,
    state.rinseFiltered,
    state.funnelFillPct,
  ]);

  const startToolDrag = (
    tool: DragToolId,
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (tool === 'vial' && (state.samplePoured || state.sampleFiltered)) {
      onWarn(
        { ar: 'تم سكب العينة الحقنية بالكامل مسبقاً.', en: 'Injectable vial has already been poured.' }
      );
      return;
    }
    if (tool === 'fluid-a' && !state.sampleFiltered) {
      onWarn(
        { ar: 'رشّح العينة الحقنية بالتفريغ أولاً قبل سكب محلول الغسيل Fluid A.', en: 'Filter the injectable sample with vacuum first before pouring Fluid A.' }
      );
      return;
    }
    if (tool === 'fluid-a' && (state.rinsePoured || state.rinseFiltered)) {
      onWarn(
        { ar: 'تم سكب محلول الغسيل Fluid A مسبقاً.', en: 'Fluid A rinse has already been poured.' }
      );
      return;
    }

    const svg = svgRef.current;
    safeSetPointerCapture(svg, e.pointerId);
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    pourCompletedRef.current = false;
    setPourProgress(0);
    setActiveDrag({ tool, pointerId: e.pointerId, pos: pt });
    labAudio.playClick();
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeDrag || activeDrag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );
    setActiveDrag((prev) => (prev ? { ...prev, pos: pt } : null));

    if (activeDrag.tool === 'ipa-swab' && !state.vialSanitized) {
      const inside = isPointInCircle(
        pt,
        vialSeptumCenter.x,
        vialSeptumCenter.y,
        vialSeptumRadius
      );
      const nextRub = advanceRubProgress(
        rubTrackerRef.current,
        pt,
        inside,
        TACTILE_LAB_POLICY.gestureThresholds.swabRubDistanceSvg
      );
      if (nextRub.accumulatedDist > rubTrackerRef.current.accumulatedDist) {
        const now = Date.now();
        if (now - lastRubSoundRef.current > 150) {
          lastRubSoundRef.current = now;
          labAudio.playSwabRub();
        }
        setRubSparkleTick((t) => t + 1);
      }
      rubTrackerRef.current = nextRub;
      setSwabProgress(nextRub.progress);

      if (nextRub.progress >= 1) {
        onSanitizeVial();
        setActiveDrag(null);
      }
    }
  };

  const resetDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setActiveDrag(null);
    setPouringTool(null);
    setPourProgress(0);
    labAudio.stopPourLoop();
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeDrag || activeDrag.pointerId !== e.pointerId) return;
    resetDrag(e.pointerId);
  };

  // Visual funnel liquid fill (combines committed engine fill + live rising pour animation)
  const displayedFillPct =
    state.funnelFillPct > 0
      ? state.funnelFillPct
      : pouringTool
        ? Math.round(pourProgress * 100)
        : 0;
  const displayedLiquidKind =
    state.funnelLiquidKind !== 'empty'
      ? state.funnelLiquidKind
      : pouringTool === 'vial'
        ? 'sample'
        : pouringTool === 'fluid-a'
          ? 'fluid-a'
          : 'empty';

  const liquidHeightPx = Math.round((displayedFillPct / 100) * 98);
  const liquidTopY = 192 - liquidHeightPx;
  const liquidFillColor =
    displayedLiquidKind === 'fluid-a' ? '#99F6E4' : '#7DD3FC';

  const swabPos = activeDrag?.tool === 'ipa-swab' ? activeDrag.pos : swabHome;
  const vialPos = activeDrag?.tool === 'vial' ? activeDrag.pos : vialHome;
  const fluidAPos = activeDrag?.tool === 'fluid-a' ? activeDrag.pos : fluidAHome;

  const vialTilt = pouringTool === 'vial' ? -66 : activeDrag?.tool === 'vial' ? -12 : 0;
  const fluidATilt =
    pouringTool === 'fluid-a' ? -64 : activeDrag?.tool === 'fluid-a' ? -10 : 0;

  const stepHint = !state.vialSanitized && !state.samplePoured
    ? isAr
      ? 'اسحب مسحة كحول 70% IPA إلى سدادة الفايال وافركها ذهاباً وإياباً حتى 100%'
      : 'Drag the 70% IPA Swab onto the vial septum and rub back-and-forth to 100%'
    : !state.samplePoured
      ? isAr
        ? 'امسك قارورة العينة الحقنية واسحبها فوق فوهة القمع وأبقِها مائلة للصبّ'
        : 'Grab the Injectable Vial, drag above the funnel rim, and hold tilted to pour'
      : !state.sampleFiltered
        ? isAr
          ? 'اضغط مفتاح التفريغ على جهاز الترشيح لسحب العينة عبر غشاء 0.45 µm'
          : 'Flip the physical Vacuum Switch on the filtration manifold to pull sample through'
        : !state.rinsePoured
          ? isAr
            ? 'امسك زجاجة Fluid A واسحبها فوق القمع وأبقِها مائلة لصب محلول الغسيل'
            : 'Grab the Fluid A Rinse Bottle, hold tilted over the funnel to pour rinse'
          : !state.rinseFiltered
            ? isAr
              ? 'اضغط مفتاح التفريغ على الجهاز لتصفية Fluid A ومعادلة المواد الحافظة'
              : 'Flip the Vacuum Switch on the unit to flush Fluid A and neutralize preservatives'
            : isAr
              ? 'اكتمل الترشيح والغسيل المعقّم — انتقل إلى قص الغشاء وتلقيح الأوساط'
              : 'Filtration & Fluid A rinse complete — proceed to membrane bisection';

  return (
    <div
      data-testid="sterility-scene-filtration"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col gap-2 overflow-hidden"
    >
      {/* Compact Live Bench Guidance Strip (Unboxed text-first telemetry) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
        <p
          data-testid="sterility-s1-hint"
          className="text-xs font-bold text-slate-800 leading-snug"
        >
          {stepHint}
        </p>
        <div
          dir="ltr"
          data-testid="sterility-vacuum-gauge"
          className={`font-lab-mono text-xs font-extrabold tabular-nums shrink-0 ${
            state.vacuumPumpOn ? 'text-sky-600' : 'text-slate-600'
          }`}
        >
          {state.vacuumPumpOn ? 'VAC −65 kPa · RUNNING' : 'VAC 0.0 kPa · STANDBY'}
        </div>
      </div>

      {/* SINGLE-HERO TACTILE SVG BENCH (touch-none, zero procedural buttons) */}
      <div
        data-tour="sterility-filtration-dock"
        className="flex-1 min-h-0 w-full rounded-3xl bg-white/92 border border-slate-200/90 shadow-xs overflow-hidden relative flex items-center justify-center touch-none"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={(e) => resetDrag(e.pointerId)}
          onLostPointerCapture={() => resetDrag()}
          className="w-full h-full touch-none select-none"
          role="application"
          aria-label={
            isAr
              ? 'منضدة الترشيح الغشائي المعقّم 0.45 ميكرومتر'
              : 'Aseptic 0.45 µm Membrane Filtration Bench'
          }
        >
          <defs>
            <linearGradient id="steril-bench-surface" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
            <linearGradient id="steril-steel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="50%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#64748B" />
            </linearGradient>
            <linearGradient id="steril-housing" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <clipPath id="steril-s1-funnel-clip">
              <path d="M598 92 L722 92 L710 192 L610 192 Z" />
            </clipPath>
          </defs>

          {/* Laminar Flow Cleanroom Backdrop & Stainless Bench Deck */}
          <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
          <rect
            x="0"
            y={isPortrait ? 336 : 344}
            width={vbW}
            height={isPortrait ? 224 : 96}
            fill="url(#steril-bench-surface)"
          />
          <line
            x1="0"
            y1={isPortrait ? 336 : 344}
            x2={vbW}
            y2={isPortrait ? 336 : 344}
            stroke="#CBD5E1"
            strokeWidth="2"
          />

          {/* Sterile Instrument Tray */}
          <rect
            x={isPortrait ? 14 : 38}
            y={isPortrait ? 486 : 326}
            width={isPortrait ? 392 : 436}
            height={isPortrait ? 24 : 36}
            rx="12"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1.8"
          />
          <rect
            x={isPortrait ? 22 : 46}
            y={isPortrait ? 490 : 330}
            width={isPortrait ? 376 : 420}
            height="8"
            rx="4"
            fill="#F8FAFC"
            opacity="0.8"
          />
          <text
            x={isPortrait ? 210 : 256}
            y={isPortrait ? 550 : 386}
            textAnchor="middle"
            fill="#334155"
            fontSize={isPortrait ? 13 : 12}
            fontWeight="700"
          >
            {isAr
              ? 'صينية الأدوات — اسحب الأدوات مباشرة'
              : 'Sterile Tool Tray — Grab & drag directly'}
          </text>

          {/* Subtle Glowing Target Hint ONLY when holding IPA Swab */}
          {activeDrag?.tool === 'ipa-swab' && !state.vialSanitized && (
            <g>
              <circle
                cx={vialSeptumCenter.x}
                cy={vialSeptumCenter.y}
                r="44"
                fill="rgba(14, 165, 233, 0.12)"
                stroke="#0284C7"
                strokeWidth="2.4"
                strokeDasharray="6 5"
              />
              {/* Live Rubbing Progress Arc 0 -> 100% */}
              <circle
                cx={vialSeptumCenter.x}
                cy={vialSeptumCenter.y}
                r="44"
                fill="none"
                stroke="#10B981"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={`${Math.round(swabProgress * 276)} 276`}
                transform={`rotate(-90 ${vialSeptumCenter.x} ${vialSeptumCenter.y})`}
              />
              <text
                x={vialSeptumCenter.x}
                y={vialSeptumCenter.y - 52}
                textAnchor="middle"
                fill="#0369A1"
                fontSize={isPortrait ? 15 : 12}
                fontWeight="800"
              >
                {isAr
                  ? `افرك السدادة (${Math.round(swabProgress * 100)}%)`
                  : `Rub septum (${Math.round(swabProgress * 100)}%)`}
              </text>
            </g>
          )}

          {/* ==================== HERO: VACUUM FILTRATION UNIT WITH ON-DEVICE SWITCH ==================== */}
          <g data-testid="sterility-funnel-target" transform={formatSvgTransform(manifoldXf)}>
            {(activeDrag?.tool === 'vial' || activeDrag?.tool === 'fluid-a') && (
              <g>
                <rect
                  x={FUNNEL_POUR_ZONE_LOCAL.x + 28}
                  y={FUNNEL_POUR_ZONE_LOCAL.y + 22}
                  width={FUNNEL_POUR_ZONE_LOCAL.width - 56}
                  height={FUNNEL_POUR_ZONE_LOCAL.height - 60}
                  rx="20"
                  fill={overFunnelRim ? 'rgba(14,165,233,0.14)' : 'rgba(14,165,233,0.06)'}
                  stroke={overFunnelRim ? '#0284C7' : '#38BDF8'}
                  strokeWidth="2.4"
                  strokeDasharray="7 5"
                />
                <text
                  x="660"
                  y="74"
                  textAnchor="middle"
                  fill="#0369A1"
                  fontSize={isPortrait ? 15.5 : 12}
                  fontWeight="800"
                >
                  {overFunnelRim
                    ? isAr
                      ? `أبقِ مائلاً للصبّ (${Math.round(pourProgress * 100)}%)`
                      : `Hold to pour (${Math.round(pourProgress * 100)}%)`
                    : isAr
                      ? 'اسحب فوق القمع وأبقِ مائلاً'
                      : 'Hold above funnel rim'}
                </text>
              </g>
            )}

            {/* Receiver Vacuum Base Housing */}
            <rect
              x="534"
              y="264"
              width="274"
              height="96"
              rx="18"
              fill="url(#steril-housing)"
              stroke="#475569"
              strokeWidth="2.4"
            />
            {/* Stainless Steel Manifold Deck */}
            <rect
              x="552"
              y="238"
              width="238"
              height="30"
              rx="10"
              fill="url(#steril-steel)"
              stroke="#475569"
              strokeWidth="2"
            />

            {/* Vacuum Gauge Dial on Left of Housing */}
            <circle
              cx="584"
              cy="312"
              r="24"
              fill="#0F172A"
              stroke="#64748B"
              strokeWidth="2.5"
            />
            <path
              d="M568 322 A 18 18 0 1 1 600 322"
              fill="none"
              stroke="#334155"
              strokeWidth="3"
            />
            <line
              x1="584"
              y1="312"
              x2={state.vacuumPumpOn ? 598 : 570}
              y2={state.vacuumPumpOn ? 300 : 318}
              stroke={state.vacuumPumpOn ? '#38BDF8' : '#94A3B8'}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="584" cy="312" r="3.5" fill="#E2E8F0" />
            <text
              x="584"
              y="350"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#E2E8F0"
              fontSize={isPortrait ? 13 : 9.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {state.vacuumPumpOn ? '-65 kPa' : '0 kPa'}
            </text>

            {/* Funnel Support Collar & 0.45 µm Membrane Disc */}
            <rect
              x="644"
              y="196"
              width="32"
              height="44"
              rx="5"
              fill="#CBD5E1"
              stroke="#475569"
              strokeWidth="2"
            />
            {/* Filter Funnel Clear Glass Wall */}
            <path
              d="M594 88 L726 88 L712 196 L608 196 Z"
              fill="rgba(255,255,255,0.88)"
              stroke="#64748B"
              strokeWidth="2.6"
            />
            {/* Funnel Top Rim */}
            <ellipse
              cx="660"
              cy="88"
              rx="66"
              ry="8"
              fill="#FFFFFF"
              stroke="#64748B"
              strokeWidth="2.4"
            />

            {/* Animated Pour Stream when holding Vial or Fluid A */}
            {pouringTool && (
              <g>
                <path
                  d={`M 652 72 Q 658 128 660 ${Math.max(104, liquidTopY + 4)}`}
                  fill="none"
                  stroke={pouringTool === 'fluid-a' ? '#2DD4BF' : '#38BDF8'}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  opacity="0.9"
                />
                <ellipse
                  cx="660"
                  cy={Math.max(104, liquidTopY + 4)}
                  rx="14"
                  ry="3.5"
                  fill={pouringTool === 'fluid-a' ? '#5EEAD4' : '#7DD3FC'}
                  opacity="0.8"
                />
              </g>
            )}

            {/* Liquid Inside Funnel */}
            <g clipPath="url(#steril-s1-funnel-clip)">
              {displayedFillPct > 0 && (
                <>
                  <rect
                    x="596"
                    y={liquidTopY}
                    width="128"
                    height={liquidHeightPx + 6}
                    fill={liquidFillColor}
                    opacity="0.82"
                  />
                  <ellipse
                    cx="660"
                    cy={liquidTopY}
                    rx="58"
                    ry="4.5"
                    fill="#FFFFFF"
                    opacity="0.55"
                  />
                  {state.vacuumPumpOn && (
                    <>
                      <circle cx="640" cy={liquidTopY + 22} r="3.5" fill="#FFFFFF" opacity="0.7" />
                      <circle cx="668" cy={liquidTopY + 34} r="2.8" fill="#FFFFFF" opacity="0.65" />
                      <circle cx="655" cy={liquidTopY + 15} r="2.2" fill="#FFFFFF" opacity="0.8" />
                    </>
                  )}
                </>
              )}
            </g>

            {/* Visible White 0.45 µm Sterile Membrane Disc at Base */}
            <ellipse
              cx="660"
              cy="194"
              rx="48"
              ry="5.5"
              fill={state.rinseFiltered ? '#ECFDF5' : '#FFFFFF'}
              stroke={state.rinseFiltered ? '#10B981' : '#38BDF8'}
              strokeWidth="2.4"
            />
            <rect
              x="604"
              y="209"
              width="112"
              height="20"
              rx="10"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.4"
            />
            <text
              x="660"
              y="223"
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize={isPortrait ? 12.5 : 10}
              fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
              fontWeight="800"
            >
              {isAr ? 'مرشّح 0.45 µm' : '0.45 µm FILTER'}
            </text>

            {/* Graduation Marks on Funnel */}
            {[114, 140, 166].map((gy, idx) => (
              <g key={gy}>
                <line x1="696" y1={gy} x2="710" y2={gy} stroke="#94A3B8" strokeWidth="1.6" />
                <text
                  x="728"
                  y={gy + 4}
                  textAnchor="start"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill="#334155"
                  fontSize={isPortrait ? 12.5 : 9}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {100 - idx * 30} mL
                </text>
              </g>
            ))}

            {/* ON-DEVICE PHYSICAL VACUUM ROCKER SWITCH (Hardware Switch — Permitted) */}
            <g
              role="button"
              tabIndex={0}
              data-testid="sterility-vacuum-switch"
              aria-label={isAr ? 'مفتاح مضخة التفريغ' : 'Vacuum Pump Hardware Switch'}
              aria-pressed={state.vacuumPumpOn}
              onClick={() => onTogglePump()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onTogglePump();
                }
              }}
              className="cursor-pointer"
            >
              <rect
                x="686"
                y="278"
                width="108"
                height="66"
                rx="12"
                fill={
                  state.vacuumPumpOn
                    ? '#0284C7'
                    : state.funnelFillPct > 0
                      ? '#0369A1'
                      : '#1E293B'
                }
                stroke={
                  state.vacuumPumpOn
                    ? '#7DD3FC'
                    : state.funnelFillPct > 0
                      ? '#38BDF8'
                      : '#475569'
                }
                strokeWidth="2.4"
              />
              {/* Physical Rocker Toggle Paddle */}
              <rect
                x="702"
                y={state.vacuumPumpOn ? 286 : 296}
                width="76"
                height="24"
                rx="6"
                fill={state.vacuumPumpOn ? '#E0F2FE' : '#CBD5E1'}
                stroke="#0F172A"
                strokeWidth="1.5"
              />
              <text
                x="740"
                y={state.vacuumPumpOn ? 302 : 312}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
                fill="#0F172A"
                fontSize={isPortrait ? 13 : 10}
                fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
                fontWeight="800"
              >
                {isAr
                  ? state.vacuumPumpOn
                    ? 'تشغيل'
                    : 'إيقاف'
                  : state.vacuumPumpOn
                    ? 'VAC ON'
                    : 'VAC OFF'}
              </text>
              <text
                x="740"
                y="336"
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize={isPortrait ? 12.5 : 9.5}
                fontWeight="700"
              >
                {isAr ? 'مفتاح التفريغ' : 'VAC SWITCH'}
              </text>
            </g>

            {/* Step Status Checklist Etched onto Manifold Front */}
            <text
              x="671"
              y="386"
              textAnchor="middle"
              fill="#0F172A"
              fontSize={isPortrait ? 14.5 : 11.5}
              fontWeight="800"
            >
              {isAr
                ? `العينة: ${state.sampleFiltered ? 'مُرشّحة ✓' : state.samplePoured ? 'بالقمع' : 'انتظار'} · Fluid A: ${state.rinseFiltered ? 'مُغسول ✓' : state.rinsePoured ? 'بالقمع' : 'انتظار'}`
                : `Sample: ${state.sampleFiltered ? 'Filtered ✓' : state.samplePoured ? 'In Funnel' : 'Pending'} · Fluid A: ${state.rinseFiltered ? 'Rinsed ✓' : state.rinsePoured ? 'In Funnel' : 'Pending'}`}
            </text>
          </g>

          {/* ==================== TOOL 2: DRAGGABLE INJECTABLE VIAL ==================== */}
          <g
            data-testid="sterility-vial-tool"
            transform={`translate(${vialPos.x}, ${vialPos.y}) rotate(${vialTilt}) scale(${toolScale})`}
            onPointerDown={(e) => startToolDrag('vial', e)}
            className={
              state.samplePoured || state.sampleFiltered
                ? 'opacity-55 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            {/* Invisible generous hit area for mobile thumbs */}
            <rect x="-52" y="-78" width="104" height="162" fill="transparent" />
            {/* Aluminum Crimp & Rubber Septum */}
            <rect
              x="-20"
              y="-58"
              width="40"
              height="14"
              rx="4"
              fill={state.vialSanitized ? '#10B981' : '#94A3B8'}
              stroke="#475569"
              strokeWidth="1.6"
            />
            <rect
              x="-13"
              y="-63"
              width="26"
              height="7"
              rx="2.5"
              fill={state.vialSanitized ? '#059669' : '#64748B'}
            />
            {/* Vial Neck */}
            <rect x="-15" y="-44" width="30" height="12" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Borosilicate Glass Body */}
            <rect
              x="-32"
              y="-32"
              width="64"
              height="92"
              rx="12"
              fill="#FFFFFF"
              stroke={state.vialSanitized ? '#10B981' : '#64748B'}
              strokeWidth="2.4"
            />
            {/* Injectable Solution Liquid Inside */}
            {!state.samplePoured && !state.sampleFiltered && (
              <rect
                x="-28"
                y={-2 + Math.round((pouringTool === 'vial' ? pourProgress : 0) * 52)}
                width="56"
                height={Math.max(4, 58 - Math.round((pouringTool === 'vial' ? pourProgress : 0) * 52))}
                rx="8"
                fill="#7DD3FC"
                opacity="0.82"
              />
            )}
            {/* Batch Label */}
            <rect x="-29" y="2" width="58" height="36" rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
            <text
              x="0"
              y="18"
              textAnchor="middle"
              direction={isPortrait && isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize={isPortrait ? 12 : 9}
              fontFamily={isPortrait && isAr ? undefined : 'JetBrains Mono, monospace'}
              fontWeight="800"
            >
              {isPortrait ? (isAr ? 'فايال حقن' : 'INJ VIAL') : state.batchId}
            </text>
            <text
              x="0"
              y="32"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0284C7"
              fontSize={isPortrait ? 11.5 : 8}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              20 mL
            </text>
            {/* Clean Sparkles when sanitized or rubbing */}
            {(state.vialSanitized || (overVialSeptum && rubSparkleTick > 0)) && (
              <g>
                <circle cx="-24" cy="-64" r="3.5" fill="#10B981" />
                <circle cx="24" cy="-60" r="3" fill="#38BDF8" />
                <circle cx="0" cy="-72" r="2.8" fill="#34D399" />
              </g>
            )}
            {activeDrag?.tool !== 'vial' && (
              <text
                x="0"
                y={isPortrait ? 92 : 84}
                textAnchor="middle"
                fill={state.vialSanitized ? '#047857' : '#0F172A'}
                fontSize={isPortrait ? 14.5 : 11}
                fontWeight="800"
              >
                {state.vialSanitized
                  ? isAr
                    ? 'فايال مُعقّم ✓'
                    : 'Sanitized ✓'
                  : isAr
                    ? 'العينة الحقنية'
                    : 'Sample Vial'}
              </text>
            )}
          </g>

          {/* ==================== TOOL 3: DRAGGABLE FLUID A RINSE BOTTLE ==================== */}
          <g
            data-testid="sterility-fluida-tool"
            transform={`translate(${fluidAPos.x}, ${fluidAPos.y}) rotate(${fluidATilt}) scale(${toolScale})`}
            onPointerDown={(e) => startToolDrag('fluid-a', e)}
            className={
              state.rinsePoured || state.rinseFiltered
                ? 'opacity-55 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-54" y="-88" width="108" height="190" fill="transparent" />
            {/* Screw Cap */}
            <rect x="-16" y="-76" width="32" height="16" rx="4" fill="#0D9488" stroke="#115E59" strokeWidth="1.6" />
            {/* Bottle Neck */}
            <rect x="-13" y="-60" width="26" height="14" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.4" />
            {/* Bottle Shoulder & Body */}
            <path
              d="M-13 -46 L-36 -24 L-36 72 Q-36 80 -28 80 L28 80 Q36 80 36 72 L36 -24 L13 -46 Z"
              fill="#FFFFFF"
              stroke={state.sampleFiltered && !state.rinsePoured ? '#0D9488' : '#64748B'}
              strokeWidth="2.4"
            />
            {/* Fluid A Buffer Solution Inside */}
            {!state.rinsePoured && !state.rinseFiltered && (
              <rect
                x="-32"
                y={-6 + Math.round((pouringTool === 'fluid-a' ? pourProgress : 0) * 70)}
                width="64"
                height={Math.max(4, 82 - Math.round((pouringTool === 'fluid-a' ? pourProgress : 0) * 70))}
                rx="8"
                fill="#99F6E4"
                opacity="0.8"
              />
            )}
            {/* Fluid A Label */}
            <rect x="-32" y="4" width="64" height="44" rx="5" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="1.5" />
            <text
              x="0"
              y="23"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0F766E"
              fontSize={isPortrait ? 13 : 10.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              FLUID A
            </text>
            <text
              x="0"
              y="40"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#334155"
              fontSize={isPortrait ? 12 : 8.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              100 mL
            </text>
            {activeDrag?.tool !== 'fluid-a' && (
              <text
                x="0"
                y={isPortrait ? 109 : 102}
                textAnchor="middle"
                fill="#0F766E"
                fontSize={isPortrait ? 14.5 : 11}
                fontWeight="800"
              >
                {isAr ? 'غسيل Fluid A' : 'Fluid A Rinse'}
              </text>
            )}
          </g>

          {/* ==================== TOOL 1: DRAGGABLE 70% IPA ALCOHOL SWAB (Top Layer) ==================== */}
          <g
            data-testid="sterility-swab-tool"
            transform={`translate(${swabPos.x}, ${swabPos.y}) rotate(${
              activeDrag?.tool === 'ipa-swab' ? -24 : -8
            }) scale(${toolScale})`}
            onPointerDown={(e) => startToolDrag('ipa-swab', e)}
            className={
              state.vialSanitized
                ? 'opacity-65 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-56" y="-48" width="112" height="106" fill="transparent" />
            {/* Sterile Alcohol Gauze Pad */}
            <rect
              x="-38"
              y="-24"
              width="76"
              height="48"
              rx="10"
              fill="#E0F2FE"
              stroke={state.vialSanitized ? '#10B981' : '#0284C7'}
              strokeWidth="2.4"
            />
            <rect
              x="-31"
              y="-17"
              width="62"
              height="34"
              rx="6"
              fill="#FFFFFF"
              stroke="#BAE6FD"
              strokeWidth="1.4"
            />
            <text
              x="0"
              y="0"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0369A1"
              fontSize={isPortrait ? 13 : 11}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              70% IPA
            </text>
            <text
              x="0"
              y="13"
              textAnchor="middle"
              fill="#0284C7"
              fontSize={isPortrait ? 11.5 : 8.5}
              fontWeight="700"
            >
              {isAr ? 'كحول' : 'SWAB'}
            </text>
            {activeDrag?.tool !== 'ipa-swab' && (
              <text
                x="0"
                y={isPortrait ? 62 : 58}
                textAnchor="middle"
                fill={state.vialSanitized ? '#047857' : '#0F172A'}
                fontSize={isPortrait ? 14.5 : 11}
                fontWeight="800"
              >
                {state.vialSanitized
                  ? isAr
                    ? 'تم التعقيم ✓'
                    : 'Sanitized ✓'
                  : isAr
                    ? 'مسحة IPA'
                    : '70% IPA Swab'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Navigation Footer (ONLY Navigation CTA allowed once sample is filtered) */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-1">
        <div className="text-[11px] font-bold text-slate-500 truncate">
          {state.rinseFiltered
            ? isAr
              ? 'غشاء 0.45 µm جاهز للقص والتلقيح المعقّم'
              : '0.45 µm membrane ready for aseptic bisection'
            : state.sampleFiltered
              ? isAr
                ? 'تنبيه: يُوصى بغسيل Fluid A قبل الانتقال لمعادلة الحافظات'
                : 'Tip: Rinse with Fluid A before proceeding to neutralize preservatives'
              : isAr
                ? 'اسحب الأدوات مباشرة على المنضدة دون أزرار'
                : 'Manipulate tools directly on the sterile bench'}
        </div>
        <button
          type="button"
          data-testid="sterility-to-scene2-btn"
          disabled={!state.sampleFiltered}
          onClick={onAdvanceToScene2}
          className={`h-11 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 shrink-0 transition-all cursor-pointer whitespace-nowrap ${
            !state.sampleFiltered
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
              : state.rinseFiltered
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                : 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm'
          }`}
        >
          {state.sampleFiltered && !state.rinseFiltered ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isAr ? 'التالي: قص الغشاء' : 'Next: Bisect Membrane'}</span>
          <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

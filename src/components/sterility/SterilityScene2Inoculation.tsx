import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  STERILITY_FTM_TEMP_RANGE,
  STERILITY_TSB_TEMP_RANGE,
  SterilityState,
  isInoculationComplete,
} from '../../engine/sterilityEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  LineSliceTrackerState,
  Point2D,
  advanceLineSlice,
  clientToSvgPoint,
  createLineSliceTracker,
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
  mapLocalPointToRoot,
  mapLocalRectToRoot,
} from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface SterilityScene2InoculationProps {
  state: SterilityState;
  onAdvanceCut: (progress01: number) => void;
  onTransferHalf: (half: 'half-1-ftm' | 'half-2-tsb') => void;
  onProceedToIncubation: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

type ToolKind = 'scissors' | 'forceps';
type HeldHalf = 'half-a' | 'half-b' | null;

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 440;

const SCISSORS_HOME_DESKTOP: Point2D = { x: 118, y: 162 };
const FORCEPS_HOME_DESKTOP: Point2D = { x: 118, y: 296 };

const MEMBRANE_CENTER: Point2D = { x: 382, y: 224 };
const MEMBRANE_R = 76;
const CUT_LINE_START_LOCAL: Point2D = { x: MEMBRANE_CENTER.x, y: MEMBRANE_CENTER.y - MEMBRANE_R - 8 };
const CUT_LINE_END_LOCAL: Point2D = { x: MEMBRANE_CENTER.x, y: MEMBRANE_CENTER.y + MEMBRANE_R + 8 };

const HALF_A_LOCAL: Point2D = { x: MEMBRANE_CENTER.x - 36, y: MEMBRANE_CENTER.y };
const HALF_B_LOCAL: Point2D = { x: MEMBRANE_CENTER.x + 36, y: MEMBRANE_CENTER.y };

const FTM_DROP_LOCAL = { x: 576, y: 72, width: 110, height: 246 };
const TSB_DROP_LOCAL = { x: 718, y: 72, width: 110, height: 246 };

/**
 * Scene 2 — Membrane Bisection & Media Inoculation (FTM & TSB).
 * 100% Zero-Button Tactile Bench:
 * - Step 1: Grab Sterile Scissors and drag across the center line of the 0.45 µm membrane to slice into Half A & Half B.
 * - Step 2: Grab Sterile Forceps, pick up Half A -> drag-drop into FTM (30–35 °C); pick up Half B -> drag-drop into TSB (20–25 °C).
 */
export function SterilityScene2Inoculation({
  state,
  onAdvanceCut,
  onTransferHalf,
  onProceedToIncubation,
  onWarn,
}: SterilityScene2InoculationProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;

  // Top Zone (Cutting Pad + FTM/TSB Tubes) & Bottom Zone (Thumb-friendly Scissors + Forceps Mat)
  const padXf: ZoneTransform = isPortrait
    ? { tx: -182, ty: -62, scale: 0.78 }
    : { tx: 0, ty: 0, scale: 1 };
  const tubesXf: ZoneTransform = isPortrait
    ? { tx: -158, ty: -44, scale: 0.68 }
    : { tx: 0, ty: 0, scale: 1 };

  const cutStart = mapLocalPointToRoot(CUT_LINE_START_LOCAL, padXf);
  const cutEnd = mapLocalPointToRoot(CUT_LINE_END_LOCAL, padXf);
  const halfAPos = mapLocalPointToRoot(HALF_A_LOCAL, padXf);
  const halfBPos = mapLocalPointToRoot(HALF_B_LOCAL, padXf);
  const ftmDropZone = mapLocalRectToRoot(FTM_DROP_LOCAL, tubesXf);
  const tsbDropZone = mapLocalRectToRoot(TSB_DROP_LOCAL, tubesXf);

  const scissorsHome: Point2D = isPortrait ? { x: 118, y: 428 } : SCISSORS_HOME_DESKTOP;
  const forcepsHome: Point2D = isPortrait ? { x: 302, y: 428 } : FORCEPS_HOME_DESKTOP;
  const toolScale = isPortrait ? 1.18 : 1;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const sliceTrackerRef = useRef<LineSliceTrackerState>(createLineSliceTracker());
  const lastSnipProgressRef = useRef(0);

  const [activeDrag, setActiveDrag] = useState<{
    tool: ToolKind;
    pointerId: number;
    pos: Point2D;
    heldHalf: HeldHalf;
  } | null>(null);
  const [bladePulse, setBladePulse] = useState(0);

  useEffect(() => {
    if (!state.membraneSliced && state.cutProgress === 0) {
      sliceTrackerRef.current = createLineSliceTracker();
      lastSnipProgressRef.current = 0;
    }
  }, [state.membraneSliced, state.cutProgress]);

  const startToolDrag = (
    tool: ToolKind,
    e: React.PointerEvent<SVGGElement>,
    initialHalf: HeldHalf = null
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (tool === 'scissors' && state.membraneSliced) {
      onWarn(
        { ar: 'تم قص الغشاء لنصفين بنجاح — استخدم الملقط المعقّم لنقلهما.', en: 'Membrane is already bisected — grab Sterile Forceps to transfer halves.' }
      );
      return;
    }

    if (tool === 'forceps' && !state.membraneSliced) {
      onWarn(
        { ar: 'استخدم المقص المعقّم أولاً لقص الغشاء من المنتصف إلى نصفين.', en: 'Use Sterile Scissors first to bisect the membrane across the center line.' }
      );
      return;
    }

    const svg = svgRef.current;
    safeSetPointerCapture(svg, e.pointerId);
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setActiveDrag({ tool, pointerId: e.pointerId, pos: pt, heldHalf: initialHalf });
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

    if (activeDrag.tool === 'scissors' && !state.membraneSliced) {
      const nextSlice = advanceLineSlice(
        sliceTrackerRef.current,
        pt,
        cutStart,
        cutEnd,
        44,
        0.85
      );
      if (nextSlice.progress > sliceTrackerRef.current.progress) {
        if (nextSlice.progress - lastSnipProgressRef.current >= 0.24 || nextSlice.complete) {
          lastSnipProgressRef.current = nextSlice.progress;
          labAudio.playScissorSnip();
          setBladePulse((p) => p + 1);
        }
        onAdvanceCut(nextSlice.progress);
      }
      sliceTrackerRef.current = nextSlice;
      if (nextSlice.complete) {
        setActiveDrag(null);
        return;
      }
      setActiveDrag((prev) => (prev ? { ...prev, pos: pt } : null));
      return;
    }

    if (activeDrag.tool === 'forceps' && state.membraneSliced) {
      let nextHeld = activeDrag.heldHalf;
      if (!nextHeld) {
        if (!state.half1InFtm && isPointInCircle(pt, halfAPos.x, halfAPos.y, 48)) {
          nextHeld = 'half-a';
          labAudio.playSoftPop();
        } else if (!state.half2InTsb && isPointInCircle(pt, halfBPos.x, halfBPos.y, 48)) {
          nextHeld = 'half-b';
          labAudio.playSoftPop();
        }
      }
      setActiveDrag((prev) => (prev ? { ...prev, pos: pt, heldHalf: nextHeld } : null));
    }
  };

  const resetDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setActiveDrag(null);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeDrag || activeDrag.pointerId !== e.pointerId) return;
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    const dropPt = clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

    if (activeDrag.tool === 'forceps' && activeDrag.heldHalf) {
      const overFtmNow = isPointInRect(dropPt, ftmDropZone);
      const overTsbNow = isPointInRect(dropPt, tsbDropZone);

      if (activeDrag.heldHalf === 'half-a' && overFtmNow && !state.half1InFtm) {
        labAudio.playLiquidDrop();
        onTransferHalf('half-1-ftm');
      } else if (activeDrag.heldHalf === 'half-b' && overTsbNow && !state.half2InTsb) {
        labAudio.playLiquidDrop();
        onTransferHalf('half-2-tsb');
      } else if (activeDrag.heldHalf === 'half-a' && overTsbNow && !state.half2InTsb) {
        labAudio.playLiquidDrop();
        onTransferHalf('half-2-tsb');
      } else if (activeDrag.heldHalf === 'half-b' && overFtmNow && !state.half1InFtm) {
        labAudio.playLiquidDrop();
        onTransferHalf('half-1-ftm');
      }
    }

    setActiveDrag(null);
  };

  const inoculationDone = isInoculationComplete(state);
  const scissorsPos = activeDrag?.tool === 'scissors' ? activeDrag.pos : scissorsHome;
  const forcepsPos = activeDrag?.tool === 'forceps' ? activeDrag.pos : forcepsHome;
  const overFtm =
    activeDrag?.tool === 'forceps' &&
    activeDrag.heldHalf !== null &&
    isPointInRect(activeDrag.pos, ftmDropZone);
  const overTsb =
    activeDrag?.tool === 'forceps' &&
    activeDrag.heldHalf !== null &&
    isPointInRect(activeDrag.pos, tsbDropZone);

  const splitOffset = state.membraneSliced ? 18 : Math.round(state.cutProgress * 5);

  const hintText = !state.membraneSliced
    ? isAr
      ? '1. امسك المقص المعقّم واسحبه عبر خط المنتصف على غشاء 0.45 µm لقصه إلى نصفين'
      : '1. Grab Sterile Scissors and drag across the center line of the 0.45 µm membrane to bisect it'
    : !inoculationDone
      ? activeDrag?.heldHalf
        ? isAr
          ? 'اسحب نصف الغشاء الممسوك بالملقط وأسقطه مباشرة داخل فوهة أنبوب FTM أو TSB'
          : 'Drag the gripped membrane half directly into the FTM or TSB media tube'
        : isAr
          ? '2. امسك الملقط المعقّم لالتقاط النصف A إلى أنبوب FTM والنصف B إلى أنبوب TSB'
          : '2. Grab Sterile Forceps to pick up Half A into FTM and Half B into TSB'
      : isAr
        ? 'تم تلقيح وسطَي FTM و TSB بنجاح — انتقل لحاضنات 14 يوماً'
        : 'Both FTM and TSB inoculated — proceed to 14-day incubators';

  return (
    <div
      data-testid="sterility-scene-inoculation"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col gap-2 overflow-hidden"
    >
      {/* Clean Live Bench Instruction */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
        <p
          data-testid="sterility-s2-hint"
          className="text-xs font-bold text-slate-800 leading-snug"
        >
          {hintText}
        </p>
        <div
          dir="ltr"
          className="font-lab-mono text-xs font-extrabold text-slate-600 tabular-nums shrink-0"
        >
          {state.membraneSliced
            ? `FTM ${state.half1InFtm ? '✓' : '—'} · TSB ${state.half2InTsb ? '✓' : '—'}`
            : `CUT ${Math.round(state.cutProgress * 100)}%`}
        </div>
      </div>

      {/* SINGLE-HERO TACTILE SVG LAMINAR-FLOW BENCH */}
      <div
        data-tour="sterility-cutting-stage"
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
              ? 'منضدة قص الغشاء المعقّم وتلقيح أوساط FTM و TSB'
              : 'Aseptic Membrane Bisection and FTM/TSB Inoculation Bench'
          }
        >
          <defs>
            <linearGradient id="steril-ftm-broth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F9A8D4" stopOpacity="0.65" />
              <stop offset="18%" stopColor="#FDE68A" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.72" />
            </linearGradient>
            <linearGradient id="steril-tsb-broth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.68" />
            </linearGradient>
          </defs>

          {/* Sterile Cleanroom Bench Backdrop */}
          <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
          <rect
            x="0"
            y={isPortrait ? 304 : 346}
            width={vbW}
            height={isPortrait ? 256 : 94}
            fill="#E2E8F0"
          />
          <line
            x1="0"
            y1={isPortrait ? 304 : 346}
            x2={vbW}
            y2={isPortrait ? 304 : 346}
            stroke="#CBD5E1"
            strokeWidth="2"
          />

          {/* Sterile Instrument Mat (Left on Desktop, Full-Width Bottom Zone on Portrait) */}
          <rect
            x={isPortrait ? 16 : 38}
            y={isPortrait ? 320 : 88}
            width={isPortrait ? 388 : 160}
            height={isPortrait ? 224 : 276}
            rx="18"
            fill="#F1F5F9"
            stroke="#CBD5E1"
            strokeWidth="1.8"
          />
          <text
            x={isPortrait ? 210 : 118}
            y={isPortrait ? 350 : 114}
            textAnchor="middle"
            fill="#334155"
            fontSize={isPortrait ? 15 : 11}
            fontWeight="800"
          >
            {isAr ? 'أدوات التعقيم — اسحب للقص والنقل' : 'STERILE TOOLS — GRAB & DRAG'}
          </text>

          {/* Center Sterile Cutting Pad + 0.45 µm Membrane */}
          <g data-testid="sterility-cutting-pad" transform={formatSvgTransform(padXf)}>
            <rect
              x="246"
              y="108"
              width="272"
              height="244"
              rx="22"
              fill="#FFFFFF"
              stroke={
                activeDrag?.tool === 'scissors' && !state.membraneSliced
                  ? '#0284C7'
                  : '#CBD5E1'
              }
              strokeWidth="2.4"
            />
            <text
              x="382"
              y="134"
              textAnchor="middle"
              fill="#0F172A"
              fontSize={isPortrait ? 19 : 11.5}
              fontWeight="800"
            >
              {isPortrait
                ? isAr
                  ? 'غشاء 0.45 µm'
                  : '0.45 µm Membrane'
                : isAr
                  ? 'لوح القص المعقّم (غشاء 0.45 µm)'
                  : 'Sterile Cutting Pad (0.45 µm Membrane)'}
            </text>

            {/* Half A (Left Semi-Circle) */}
            {!state.half1InFtm && activeDrag?.heldHalf !== 'half-a' && (
              <g
                data-testid="sterility-membrane-half-a"
                transform={`translate(${-splitOffset}, 0)`}
                onPointerDown={(e) => {
                  if (state.membraneSliced) {
                    startToolDrag('forceps', e, 'half-a');
                  }
                }}
                className={state.membraneSliced ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <path
                  d={`M ${MEMBRANE_CENTER.x} ${MEMBRANE_CENTER.y - MEMBRANE_R}
                      A ${MEMBRANE_R} ${MEMBRANE_R} 0 0 0 ${MEMBRANE_CENTER.x} ${MEMBRANE_CENTER.y + MEMBRANE_R}
                      Z`}
                  fill="#F8FAFC"
                  stroke={state.membraneSliced ? '#0284C7' : '#94A3B8'}
                  strokeWidth="2.4"
                />
                {[-44, -22, 0, 22, 44].map((dy) => (
                  <line
                    key={dy}
                    x1={MEMBRANE_CENTER.x - Math.sqrt(Math.max(0, MEMBRANE_R * MEMBRANE_R - dy * dy)) + 4}
                    y1={MEMBRANE_CENTER.y + dy}
                    x2={MEMBRANE_CENTER.x - 2}
                    y2={MEMBRANE_CENTER.y + dy}
                    stroke="#CBD5E1"
                    strokeWidth="0.9"
                  />
                ))}
                {state.membraneSliced && (
                  <text
                    x={MEMBRANE_CENTER.x - 36}
                    y={MEMBRANE_CENTER.y + 6}
                    textAnchor="middle"
                    fill="#0369A1"
                    fontSize={isPortrait ? 18 : 11}
                    fontWeight="800"
                  >
                    {isAr ? 'نصف A' : 'Half A'}
                  </text>
                )}
              </g>
            )}

            {/* Half B (Right Semi-Circle) */}
            {!state.half2InTsb && activeDrag?.heldHalf !== 'half-b' && (
              <g
                data-testid="sterility-membrane-half-b"
                transform={`translate(${splitOffset}, 0)`}
                onPointerDown={(e) => {
                  if (state.membraneSliced) {
                    startToolDrag('forceps', e, 'half-b');
                  }
                }}
                className={state.membraneSliced ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <path
                  d={`M ${MEMBRANE_CENTER.x} ${MEMBRANE_CENTER.y - MEMBRANE_R}
                      A ${MEMBRANE_R} ${MEMBRANE_R} 0 0 1 ${MEMBRANE_CENTER.x} ${MEMBRANE_CENTER.y + MEMBRANE_R}
                      Z`}
                  fill="#F8FAFC"
                  stroke={state.membraneSliced ? '#0D9488' : '#94A3B8'}
                  strokeWidth="2.4"
                />
                {[-44, -22, 0, 22, 44].map((dy) => (
                  <line
                    key={dy}
                    x1={MEMBRANE_CENTER.x + 2}
                    y1={MEMBRANE_CENTER.y + dy}
                    x2={MEMBRANE_CENTER.x + Math.sqrt(Math.max(0, MEMBRANE_R * MEMBRANE_R - dy * dy)) - 4}
                    y2={MEMBRANE_CENTER.y + dy}
                    stroke="#CBD5E1"
                    strokeWidth="0.9"
                  />
                ))}
                {state.membraneSliced && (
                  <text
                    x={MEMBRANE_CENTER.x + 36}
                    y={MEMBRANE_CENTER.y + 6}
                    textAnchor="middle"
                    fill="#0F766E"
                    fontSize={isPortrait ? 18 : 11}
                    fontWeight="800"
                  >
                    {isAr ? 'نصف B' : 'Half B'}
                  </text>
                )}
              </g>
            )}

            {/* Center Bisection Guide Line & Live Cut Progress Seam */}
            {!state.membraneSliced && (
              <g>
                <line
                  x1={MEMBRANE_CENTER.x}
                  y1={CUT_LINE_START_LOCAL.y}
                  x2={MEMBRANE_CENTER.x}
                  y2={CUT_LINE_END_LOCAL.y}
                  stroke={activeDrag?.tool === 'scissors' ? '#0284C7' : '#94A3B8'}
                  strokeWidth={activeDrag?.tool === 'scissors' ? '3.5' : '2.4'}
                  strokeDasharray="6 5"
                />
                {state.cutProgress > 0 && (
                  <line
                    x1={MEMBRANE_CENTER.x}
                    y1={CUT_LINE_START_LOCAL.y}
                    x2={MEMBRANE_CENTER.x}
                    y2={
                      CUT_LINE_START_LOCAL.y +
                      (CUT_LINE_END_LOCAL.y - CUT_LINE_START_LOCAL.y) * state.cutProgress
                    }
                    stroke="#10B981"
                    strokeWidth="4.6"
                    strokeLinecap="round"
                  />
                )}
              </g>
            )}

            {/* Desktop Caption inside Cutting Pad */}
            {!isPortrait && (
              <text
                x="382"
                y="334"
                textAnchor="middle"
                fill={state.membraneSliced ? '#047857' : '#64748B'}
                fontSize="11"
                fontWeight="700"
              >
                {state.membraneSliced
                  ? inoculationDone
                    ? isAr
                      ? 'تم نقل النصفين إلى الوسطين ✓'
                      : 'Both halves inoculated ✓'
                    : isAr
                      ? 'التقط النصفين بالملقط إلى FTM و TSB'
                      : 'Pick up halves with Forceps into FTM & TSB'
                  : isAr
                    ? 'اسحب المقص عبر الخط المتقطع لقص الغشاء'
                    : 'Drag scissors along dashed line to bisect'}
              </text>
            )}
          </g>

          {/* ==================== RIGHT: DUAL CULTURE MEDIA TUBES (FTM & TSB) ==================== */}
          <g transform={formatSvgTransform(tubesXf)}>
            {/* Tube Rack Base */}
            <rect
              x="564"
              y="314"
              width="276"
              height="38"
              rx="10"
              fill="#CBD5E1"
              stroke="#64748B"
              strokeWidth="2"
            />

            {/* FTM Tube (30-35 °C) */}
            <g data-testid="sterility-tube-ftm">
              {overFtm && !state.half1InFtm && (
                <rect
                  x="582"
                  y="78"
                  width="98"
                  height="232"
                  rx="20"
                  fill="rgba(14,165,233,0.12)"
                  stroke="#0284C7"
                  strokeWidth="2.8"
                  strokeDasharray="6 4"
                />
              )}
              <path
                d="M604 106 L658 106 L658 296 Q658 318 631 318 Q604 318 604 296 Z"
                fill="#FFFFFF"
                stroke={state.half1InFtm ? '#10B981' : '#64748B'}
                strokeWidth="2.6"
              />
              <path
                d="M607 166 L655 166 L655 294 Q655 314 631 314 Q607 314 607 294 Z"
                fill="url(#steril-ftm-broth)"
              />
              {state.half1InFtm && (
                <path
                  d="M618 242 Q631 232 644 246 L638 272 Q628 264 616 270 Z"
                  fill="#FFFFFF"
                  stroke="#0284C7"
                  strokeWidth="1.6"
                  opacity="0.92"
                />
              )}
              <ellipse cx="631" cy="106" rx="28" ry="5" fill="#F8FAFC" stroke="#64748B" strokeWidth="2.2" />
              <rect
                x={isPortrait ? 598 : 606}
                y={isPortrait ? 178 : 182}
                width={isPortrait ? 66 : 50}
                height={isPortrait ? 38 : 34}
                rx="5"
                fill="#FFFFFF"
                opacity="0.96"
              />
              <text
                x="631"
                y={isPortrait ? 204 : 197}
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#0F172A"
                fontSize={isPortrait ? 22 : 11}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                FTM
              </text>
              {!isPortrait && (
                <>
                  <text
                    x="631"
                    y="210"
                    textAnchor="middle"
                    direction="ltr"
                    unicodeBidi="isolate"
                    fill="#D97706"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {STERILITY_FTM_TEMP_RANGE}
                  </text>
                  <text
                    x="631"
                    y="376"
                    textAnchor="middle"
                    fill={state.half1InFtm ? '#047857' : '#334155'}
                    fontSize="11"
                    fontWeight="800"
                  >
                    {state.half1InFtm
                      ? isAr
                        ? 'FTM مُلقّح ✓'
                        : 'FTM Inoculated ✓'
                      : isAr
                        ? 'وسط FTM (النصف A)'
                        : 'FTM (Half A)'}
                  </text>
                </>
              )}
            </g>

            {/* TSB Tube (20-25 °C) */}
            <g data-testid="sterility-tube-tsb">
              {overTsb && !state.half2InTsb && (
                <rect
                  x="724"
                  y="78"
                  width="98"
                  height="232"
                  rx="20"
                  fill="rgba(13,148,136,0.12)"
                  stroke="#0D9488"
                  strokeWidth="2.8"
                  strokeDasharray="6 4"
                />
              )}
              <path
                d="M746 106 L800 106 L800 296 Q800 318 773 318 Q746 318 746 296 Z"
                fill="#FFFFFF"
                stroke={state.half2InTsb ? '#10B981' : '#64748B'}
                strokeWidth="2.6"
              />
              <path
                d="M749 166 L797 166 L797 294 Q797 314 773 314 Q749 314 749 294 Z"
                fill="url(#steril-tsb-broth)"
              />
              {state.half2InTsb && (
                <path
                  d="M760 244 Q773 234 786 248 L780 274 Q770 266 758 272 Z"
                  fill="#FFFFFF"
                  stroke="#0D9488"
                  strokeWidth="1.6"
                  opacity="0.92"
                />
              )}
              <ellipse cx="773" cy="106" rx="28" ry="5" fill="#F8FAFC" stroke="#64748B" strokeWidth="2.2" />
              <rect
                x={isPortrait ? 740 : 748}
                y={isPortrait ? 178 : 182}
                width={isPortrait ? 66 : 50}
                height={isPortrait ? 38 : 34}
                rx="5"
                fill="#FFFFFF"
                opacity="0.96"
              />
              <text
                x="773"
                y={isPortrait ? 204 : 197}
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#0F172A"
                fontSize={isPortrait ? 22 : 11}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                TSB
              </text>
              {!isPortrait && (
                <>
                  <text
                    x="773"
                    y="210"
                    textAnchor="middle"
                    direction="ltr"
                    unicodeBidi="isolate"
                    fill="#0284C7"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {STERILITY_TSB_TEMP_RANGE}
                  </text>
                  <text
                    x="773"
                    y="376"
                    textAnchor="middle"
                    fill={state.half2InTsb ? '#047857' : '#334155'}
                    fontSize="11"
                    fontWeight="800"
                  >
                    {state.half2InTsb
                      ? isAr
                        ? 'TSB مُلقّح ✓'
                        : 'TSB Inoculated ✓'
                      : isAr
                        ? 'وسط TSB (النصف B)'
                        : 'TSB (Half B)'}
                  </text>
                </>
              )}
            </g>
          </g>

          {/* Portrait Full-Scale Crisp Sub-Labels under Pad & Tubes */}
          {isPortrait && (
            <g>
              <text
                x="116"
                y="246"
                textAnchor="middle"
                fill={state.membraneSliced ? '#047857' : '#0F172A'}
                fontSize="14"
                fontWeight="800"
              >
                {state.membraneSliced
                  ? isAr
                    ? 'تم قص الغشاء ✓'
                    : 'Bisected ✓'
                  : isAr
                    ? 'اسحب المقص للقص'
                    : 'Slice along line'}
              </text>
              <text
                x="271"
                y="236"
                textAnchor="middle"
                fill={state.half1InFtm ? '#047857' : '#0F172A'}
                fontSize="14.5"
                fontWeight="800"
              >
                {state.half1InFtm ? 'FTM ✓' : 'FTM'}
              </text>
              <text
                x="271"
                y="256"
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#B45309"
                fontSize="12.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {STERILITY_FTM_TEMP_RANGE}
              </text>
              <text
                x="368"
                y="236"
                textAnchor="middle"
                fill={state.half2InTsb ? '#047857' : '#0F172A'}
                fontSize="14.5"
                fontWeight="800"
              >
                {state.half2InTsb ? 'TSB ✓' : 'TSB'}
              </text>
              <text
                x="368"
                y="256"
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#0284C7"
                fontSize="12.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {STERILITY_TSB_TEMP_RANGE}
              </text>
              <text
                x="210"
                y="286"
                textAnchor="middle"
                fill="#334155"
                fontSize="13.5"
                fontWeight="700"
              >
                {state.membraneSliced
                  ? isAr
                    ? 'انقل النصف A إلى FTM والنصف B إلى TSB'
                    : 'Transfer Half A -> FTM & Half B -> TSB'
                  : isAr
                    ? 'لوح القص المعقّم (غشاء 0.45 µm)'
                    : 'Sterile Cutting Pad & Media Tubes'}
              </text>
            </g>
          )}

          {/* ==================== DRAGGABLE STERILE SCISSORS ==================== */}
          <g
            data-testid="sterility-scissors-tool"
            transform={`translate(${scissorsPos.x}, ${scissorsPos.y}) rotate(${
              activeDrag?.tool === 'scissors' ? -16 + (bladePulse % 2) * 8 : -20
            }) scale(${toolScale})`}
            onPointerDown={(e) => startToolDrag('scissors', e)}
            className={
              state.membraneSliced
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-60" y="-48" width="120" height="106" fill="transparent" />
            {/* Stainless Steel Blades (Animated Snip Angle) */}
            <path
              d={`M -4 0 L 42 ${activeDrag?.tool === 'scissors' && bladePulse % 2 === 1 ? -4 : -13} L 38 2 Z`}
              fill="#CBD5E1"
              stroke="#475569"
              strokeWidth="1.8"
            />
            <path
              d={`M -4 0 L 42 ${activeDrag?.tool === 'scissors' && bladePulse % 2 === 1 ? 4 : 13} L 38 -2 Z`}
              fill="#E2E8F0"
              stroke="#475569"
              strokeWidth="1.8"
            />
            {/* Pivot Screw */}
            <circle cx="4" cy="0" r="3.5" fill="#0F172A" />
            {/* Ergonomic Finger Loops */}
            <ellipse cx="-28" cy="-14" rx="16" ry="10" fill="none" stroke="#0284C7" strokeWidth="4" />
            <ellipse cx="-28" cy="14" rx="16" ry="10" fill="none" stroke="#0284C7" strokeWidth="4" />
            <line x1="-12" y1="-10" x2="2" y2="-1" stroke="#475569" strokeWidth="3" />
            <line x1="-12" y1="10" x2="2" y2="1" stroke="#475569" strokeWidth="3" />
            {activeDrag?.tool !== 'scissors' && (
              <text
                x="0"
                y={isPortrait ? 58 : 46}
                textAnchor="middle"
                fill={state.membraneSliced ? '#047857' : '#0F172A'}
                fontSize={isPortrait ? 13.5 : 11}
                fontWeight="800"
              >
                {state.membraneSliced
                  ? isAr
                    ? 'تم القص ✓'
                    : 'Bisected ✓'
                  : isAr
                    ? 'مقص معقّم'
                    : 'Sterile Scissors'}
              </text>
            )}
          </g>

          {/* ==================== DRAGGABLE STERILE FORCEPS (With Pinched Half) ==================== */}
          <g
            data-testid="sterility-forceps-tool"
            transform={`translate(${forcepsPos.x}, ${forcepsPos.y}) rotate(${
              activeDrag?.tool === 'forceps' ? -32 : -18
            }) scale(${toolScale})`}
            onPointerDown={(e) => startToolDrag('forceps', e)}
            className={
              !state.membraneSliced || inoculationDone
                ? 'opacity-50 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-60" y="-48" width="120" height="106" fill="transparent" />
            {/* Held Membrane Half Pinched Between Forceps Tips */}
            {activeDrag?.tool === 'forceps' && activeDrag.heldHalf && (
              <path
                d="M 38 -20 A 22 22 0 0 1 38 20 Z"
                fill="#FFFFFF"
                stroke={activeDrag.heldHalf === 'half-a' ? '#0284C7' : '#0D9488'}
                strokeWidth="2.2"
              />
            )}
            {/* Precision Stainless Steel Tweezers Arms */}
            <path
              d={`M -44 -4 L 44 ${activeDrag?.heldHalf ? -3 : -10}`}
              fill="none"
              stroke="#475569"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d={`M -44 4 L 44 ${activeDrag?.heldHalf ? 3 : 10}`}
              fill="none"
              stroke="#64748B"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path d="M -46 -5 Q -54 0 -46 5" fill="none" stroke="#334155" strokeWidth="4.5" />
            {activeDrag?.tool !== 'forceps' && (
              <text
                x="0"
                y={isPortrait ? 58 : 46}
                textAnchor="middle"
                fill={state.membraneSliced && !inoculationDone ? '#0F172A' : '#475569'}
                fontSize={isPortrait ? 13.5 : 11}
                fontWeight="800"
              >
                {isAr ? 'ملقط معقّم' : 'Sterile Forceps'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Navigation Footer */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-1">
        <div className="text-[11px] font-bold text-slate-500 truncate">
          {inoculationDone
            ? isAr
              ? 'الأنبوبان جاهزان للوضع في حاضنات 30–35 °C و 20–25 °C'
              : 'Both tubes ready to load into 30–35 °C & 20–25 °C incubators'
            : isAr
              ? 'قص الغشاء بالمقص ثم انقل كل نصف بالملقط مباشرة للأنبوب'
              : 'Slice membrane with scissors, then transfer halves directly with forceps'}
        </div>
        <button
          type="button"
          data-testid="sterility-to-scene3-btn"
          disabled={!inoculationDone}
          onClick={onProceedToIncubation}
          className={`h-11 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 shrink-0 transition-all cursor-pointer whitespace-nowrap ${
            inoculationDone
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'التالي: حضن 14 يوماً' : 'Next: 14-Day Incubation'}</span>
          <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

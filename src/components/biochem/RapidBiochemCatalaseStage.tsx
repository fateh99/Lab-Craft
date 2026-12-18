import React, { useEffect, useRef, useState } from 'react';
import { Check, Hand, Sparkles } from 'lucide-react';
import {
  BiochemIsolateProfile,
  BiochemOutcome,
  RapidBiochemState,
  isCatalaseBubbling,
} from '../../engine/rapidBiochemEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  RubTrackerState,
  advanceRubProgress,
  clientToSvgPoint,
  createRubTracker,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

export interface RapidBiochemCatalaseStageProps {
  state: RapidBiochemState;
  isolate: BiochemIsolateProfile;
  onPickColony: () => void;
  onTransferColony: () => void;
  onDispenseH2O2: () => void;
  onRecord: (outcome: BiochemOutcome) => void;
}

const DESKTOP_W = 600;
const DESKTOP_H = 250;

const DISH_CENTER_DESKTOP = { x: 102, y: 142 };
const DISH_CENTER_PORTRAIT = { x: 114, y: 444 };

const SLIDE_DROP_DESKTOP = { x: 212, y: 88, width: 198, height: 96 };
const SLIDE_DROP_PORTRAIT = { x: 24, y: 70, width: 372, height: 146 };

const SLIDE_CENTER_DESKTOP = { x: 314, y: 138 };
const SLIDE_CENTER_PORTRAIT = { x: 234, y: 144 };

// Relative offsets from dishCenter
const COLONY_OFFSETS = [
  { dx: -22, dy: -8, r: 5.4 },
  { dx: -4, dy: -24, r: 4.8 },
  { dx: 16, dy: -10, r: 5.2 },
  { dx: -8, dy: 8, r: 4.6 },
  { dx: 12, dy: 12, r: 5.0 },
  { dx: -30, dy: 12, r: 4.1 },
  { dx: 28, dy: 2, r: 4.4 },
  { dx: 4, dy: -8, r: 5.8 },
];

// Relative offsets from slideCenter
const O2_BUBBLE_OFFSETS = [
  { dx: -12, dy: 2, r: 4.2, bdx: '-6px', delay: '0ms', dur: '0.82s' },
  { dx: -2, dy: 4, r: 5.0, bdx: '5px', delay: '120ms', dur: '0.74s' },
  { dx: 8, dy: 1, r: 3.6, bdx: '-4px', delay: '260ms', dur: '0.88s' },
  { dx: -8, dy: -4, r: 3.4, bdx: '7px', delay: '380ms', dur: '0.78s' },
  { dx: 3, dy: -3, r: 4.5, bdx: '-5px', delay: '510ms', dur: '0.85s' },
  { dx: 13, dy: 4, r: 3.8, bdx: '4px', delay: '190ms', dur: '0.92s' },
  { dx: -18, dy: 5, r: 3.2, bdx: '-7px', delay: '440ms', dur: '0.8s' },
  { dx: -4, dy: 0, r: 4.8, bdx: '2px', delay: '620ms', dur: '0.72s' },
];

type DragTool = 'stick' | 'dropper' | null;

/**
 * Test 1 — Catalase Assay (3% H₂O₂) fully tactile hands-on bench.
 * Zero procedural action buttons.
 */
export function RapidBiochemCatalaseStage({
  state,
  isolate,
  onPickColony,
  onTransferColony,
  onDispenseH2O2,
  onRecord,
}: RapidBiochemCatalaseStageProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const dishCenter = isPortrait ? DISH_CENTER_PORTRAIT : DISH_CENTER_DESKTOP;
  const dishRadius = isPortrait ? 64 : 56;
  const slideDropRect = isPortrait ? SLIDE_DROP_PORTRAIT : SLIDE_DROP_DESKTOP;
  const slideCenter = isPortrait ? SLIDE_CENTER_PORTRAIT : SLIDE_CENTER_DESKTOP;
  const slideSmearRadius = isPortrait ? 46 : 34;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<DragTool>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [hoverZone, setHoverZone] = useState<'dish' | 'slide' | null>(null);
  const [rubProgress, setRubProgress] = useState(0);
  const [squeezingDrop, setSqueezingDrop] = useState(false);

  const rubTrackerRef = useRef<RubTrackerState>(createRubTracker());
  const pickedDuringDragRef = useRef(false);
  const transferredDuringDragRef = useRef(false);
  const dispensedDuringHoldRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const dropsCountRef = useRef(state.catalaseH2O2Drops);
  dropsCountRef.current = state.catalaseH2O2Drops;

  const bubbling = isCatalaseBubbling(state);
  const canDispense = state.catalaseColonyOnSlide && state.catalaseH2O2Drops < 2;
  const canRecord = state.catalaseH2O2Drops > 0;

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setSqueezingDrop(false);
  };

  useEffect(() => {
    return () => clearHoldTimer();
  }, []);

  useEffect(() => {
    if (activeDrag !== 'dropper' || hoverZone !== 'slide' || !state.catalaseColonyOnSlide) {
      clearHoldTimer();
      return;
    }
    if (dropsCountRef.current >= 2) {
      clearHoldTimer();
      return;
    }
    setSqueezingDrop(true);
    holdTimerRef.current = window.setInterval(() => {
      if (dropsCountRef.current >= 2) {
        clearHoldTimer();
        return;
      }
      dispensedDuringHoldRef.current += 1;
      onDispenseH2O2();
    }, 420);
    return () => clearHoldTimer();
  }, [activeDrag, hoverZone, state.catalaseColonyOnSlide, onDispenseH2O2]);

  const toSvg = (e: React.PointerEvent) =>
    clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

  const handleStickDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.catalaseColonyOnSlide) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    pickedDuringDragRef.current = state.catalaseColonyPicked;
    transferredDuringDragRef.current = false;
    rubTrackerRef.current = createRubTracker();
    setRubProgress(0);
    setActiveDrag('stick');
    setDragPos(pt);
    setHoverZone(null);
  };

  const handleStickMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'stick') return;
    const pt = toSvg(e);
    setDragPos(pt);

    const hasColony = state.catalaseColonyPicked || pickedDuringDragRef.current;

    if (!hasColony) {
      const overDish = isPointInCircle(pt, dishCenter.x, dishCenter.y, dishRadius);
      setHoverZone(overDish ? 'dish' : null);
      if (overDish) {
        pickedDuringDragRef.current = true;
        onPickColony();
      }
      return;
    }

    if (!transferredDuringDragRef.current) {
      const overSlide = isPointInCircle(
        pt,
        slideCenter.x,
        slideCenter.y,
        slideSmearRadius + 16
      );
      setHoverZone(overSlide ? 'slide' : null);
      if (overSlide) {
        const nextRub = advanceRubProgress(rubTrackerRef.current, pt, true, 48);
        rubTrackerRef.current = nextRub;
        setRubProgress(nextRub.progress);
        if (nextRub.progress >= 1) {
          transferredDuringDragRef.current = true;
          onTransferColony();
          setActiveDrag(null);
          setDragPos(null);
          setHoverZone(null);
          setRubProgress(0);
        }
      } else {
        rubTrackerRef.current = advanceRubProgress(rubTrackerRef.current, pt, false, 48);
      }
    }
  };

  const handleStickUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'stick') return;
    const pt = toSvg(e);
    const hasColony = state.catalaseColonyPicked || pickedDuringDragRef.current;
    if (
      hasColony &&
      !transferredDuringDragRef.current &&
      isPointInRect(pt, slideDropRect)
    ) {
      transferredDuringDragRef.current = true;
      onTransferColony();
    }
    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);
    setRubProgress(0);
  };

  const handleDropperDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.catalaseH2O2Drops >= 2) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    dispensedDuringHoldRef.current = 0;
    setActiveDrag('dropper');
    setDragPos(pt);
    setHoverZone(isPointInRect(pt, slideDropRect) ? 'slide' : null);
  };

  const handleDropperMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'dropper') return;
    const pt = toSvg(e);
    setDragPos(pt);
    setHoverZone(isPointInRect(pt, slideDropRect) ? 'slide' : null);
  };

  const handleDropperUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'dropper') return;
    const pt = toSvg(e);
    const overSlide = isPointInRect(pt, slideDropRect);
    clearHoldTimer();
    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);

    if (overSlide && dispensedDuringHoldRef.current === 0) {
      onDispenseH2O2();
    }
  };

  const hasColonyOnStick = state.catalaseColonyPicked || pickedDuringDragRef.current;

  const stepPrompt = !state.catalaseColonyOnSlide
    ? !state.catalaseColonyPicked
      ? isAr
        ? '1) اسحب العود الخشبي المعقّم إلى طبق العزلة لالتقاط مستعمرة ثم امسحها على الشريحة'
        : '1) Drag the Sterile Wooden Stick into the Petri dish to pick a colony, then rub it onto the slide'
      : isAr
        ? '2) اسحب العود المحمّل بالمستعمرة وامسحها فوق دائرة الشريحة الزجاجية'
        : '2) Drag the colony-tipped stick and rub it onto the glass slide circle'
    : state.catalaseH2O2Drops === 0
      ? isAr
        ? '3) اسحب قطّارة 3% H₂O₂ فوق المسحة واضغط مطوّلاً لإسقاط 1–2 قطرة'
        : '3) Drag the 3% H₂O₂ dropper over the smear and hold to squeeze 1–2 drops'
      : state.recordedCatalase === null
        ? isAr
          ? '4) راقب فوران فقاعات O₂ (أو صفاء القطرة) وسجّل: إيجابي (+) أم سلبي (−)'
          : '4) Observe vigorous O₂ effervescence (or clear drop) and record Positive (+) or Negative (−)'
        : isAr
          ? 'تم تسجيل نتيجة الكاتالاز — انتقل إلى الاختبار 2: الأوكسيداز'
          : 'Catalase recorded — proceed to Test 2: Oxidase';

  const bubbleScale = isPortrait ? 1.35 : 1;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 sm:gap-2.5">
      {/* Compact live instruction header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/90">
        <p className="text-[11px] sm:text-xs font-extrabold text-slate-800 truncate">
          {stepPrompt}
        </p>
        <span
          dir="ltr"
          className="font-lab-mono text-[11px] font-extrabold text-sky-700 shrink-0 [direction:ltr] [unicode-bidi:isolate]"
        >
          H₂O₂: {state.catalaseH2O2Drops}/2
        </span>
      </div>

      {/* Hero Interactive Benchtop SVG Stage */}
      <div
        data-tour="biochem-stage"
        className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-b from-slate-50/95 via-white to-sky-50/60 border border-slate-200/90 flex items-center justify-center overflow-hidden p-1 sm:p-2"
      >
        <svg
          ref={svgRef}
          direction="ltr"
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full h-full max-h-full select-none touch-none"
          role="img"
          aria-label={
            isAr
              ? 'منضدة اختبار الكاتالاز التفاعلية'
              : 'Interactive Catalase 3% H2O2 Test Bench'
          }
        >
          <defs>
            <radialGradient id="catAgarGrad" cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#FEF9E7" />
              <stop offset="72%" stopColor="#F5E6B8" />
              <stop offset="100%" stopColor="#E6CF8B" />
            </radialGradient>
            <linearGradient id="catSlideGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.94" />
            </linearGradient>
            <linearGradient id="catAmberBottle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#78350F" />
              <stop offset="35%" stopColor="#B45309" />
              <stop offset="70%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
            <radialGradient id="catLiquidDrop" cx="38%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#BAE6FD" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.45" />
            </radialGradient>
          </defs>

          {/* Benchtop / Portrait 2-Zone Structure */}
          {isPortrait ? (
            <>
              <rect
                x="12"
                y="278"
                width="396"
                height="270"
                rx="22"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.6"
              />
              {/* Sterile Wooden Stick Rest Tray */}
              <rect
                x="26"
                y="292"
                width="368"
                height="62"
                rx="14"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.8"
              />
              <text
                x="210"
                y="314"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize="13.5"
                fontWeight="800"
                fill="#475569"
              >
                {isAr ? 'عود خشبي معقّم (اسحب للطبق ثم للشريحة)' : 'STERILE WOODEN STICK (DRAG)'}
              </text>
            </>
          ) : (
            <>
              <rect x="14" y="196" width="572" height="40" rx="14" fill="#E2E8F0" opacity="0.48" />
              <rect
                x="28"
                y="14"
                width="156"
                height="42"
                rx="12"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <text
                x="106"
                y="26"
                textAnchor="middle"
                className="fill-slate-400 font-extrabold text-[8.5px]"
              >
                {isAr ? 'عود خشبي معقّم (اسحب)' : 'STERILE STICK (DRAG)'}
              </text>
            </>
          )}

          {/* ==================== 1. UNKNOWN ISOLATE PETRI DISH ==================== */}
          <g data-testid="biochem-catalase-dish">
            <ellipse
              cx={dishCenter.x}
              cy={dishCenter.y + dishRadius}
              rx={dishRadius + 4}
              ry="11"
              fill="#0F172A"
              opacity="0.12"
            />
            {activeDrag === 'stick' && !hasColonyOnStick && (
              <circle
                cx={dishCenter.x}
                cy={dishCenter.y}
                r={dishRadius + 6}
                fill={hoverZone === 'dish' ? 'rgba(14, 165, 233, 0.12)' : 'none'}
                stroke="#0EA5E9"
                strokeWidth={hoverZone === 'dish' ? '3.5' : '2.4'}
                strokeDasharray="6 4"
                className="animate-pulse"
              />
            )}
            <circle cx={dishCenter.x} cy={dishCenter.y} r={dishRadius - 1} fill="#F1F5F9" stroke="#94A3B8" strokeWidth="2.5" />
            <circle cx={dishCenter.x} cy={dishCenter.y} r={dishRadius - 9} fill="url(#catAgarGrad)" stroke="#D4B872" strokeWidth="1.6" />
            {COLONY_OFFSETS.map((col, i) => {
              const cx = dishCenter.x + col.dx * (isPortrait ? 1.12 : 1);
              const cy = dishCenter.y + col.dy * (isPortrait ? 1.12 : 1);
              const r = col.r * (isPortrait ? 1.15 : 1);
              return (
                <g key={i}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={isolate.colonyFill}
                    stroke={isolate.colonyStroke}
                    strokeWidth="1.1"
                  />
                  <circle
                    cx={cx - 1.2}
                    cy={cy - 1.2}
                    r={r * 0.35}
                    fill={isolate.colonyHighlight}
                    opacity="0.85"
                  />
                </g>
              );
            })}
            <text
              x={dishCenter.x}
              y={isPortrait ? '534' : '222'}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '15' : '11'}
              fontWeight="800"
              fill="#0F172A"
            >
              {isAr ? 'عزلة بكتيرية مجهولة' : 'Unknown Isolate'}
            </text>
          </g>

          {/* ==================== 2. CLEAN GLASS MICROSCOPE SLIDE ==================== */}
          <g data-testid="biochem-catalase-slide">
            {isPortrait ? (
              <>
                <ellipse cx="210" cy="218" rx="164" ry="13" fill="#0F172A" opacity="0.12" />
                {((activeDrag === 'stick' && hasColonyOnStick && !state.catalaseColonyOnSlide) ||
                  (activeDrag === 'dropper' && canDispense)) && (
                  <rect
                    x="26"
                    y="72"
                    width="368"
                    height="142"
                    rx="16"
                    fill={hoverZone === 'slide' ? 'rgba(14, 165, 233, 0.12)' : 'none'}
                    stroke={hoverZone === 'slide' ? '#0284C7' : '#0EA5E9'}
                    strokeWidth={hoverZone === 'slide' ? '3.5' : '2.4'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}
                <rect
                  x="36"
                  y="82"
                  width="348"
                  height="122"
                  rx="10"
                  fill="url(#catSlideGrad)"
                  stroke="#94A3B8"
                  strokeWidth="2.4"
                />
                <rect x="39" y="85" width="54" height="116" rx="6" fill="#E2E8F0" opacity="0.86" />
                <text
                  x="66"
                  y="148"
                  textAnchor="middle"
                  transform="rotate(-90 66 148)"
                  fontSize="13.5"
                  fontWeight="800"
                  fill="#475569"
                  fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
                >
                  {isAr ? 'كاتالاز' : 'CATALASE'}
                </text>
                <circle
                  cx={slideCenter.x}
                  cy={slideCenter.y}
                  r="38"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.8"
                  strokeDasharray="4 4"
                />
              </>
            ) : (
              <>
                <ellipse cx="314" cy="190" rx="98" ry="11" fill="#0F172A" opacity="0.12" />
                {((activeDrag === 'stick' && hasColonyOnStick && !state.catalaseColonyOnSlide) ||
                  (activeDrag === 'dropper' && canDispense)) && (
                  <rect
                    x="208"
                    y="94"
                    width="210"
                    height="86"
                    rx="12"
                    fill={hoverZone === 'slide' ? 'rgba(14, 165, 233, 0.12)' : 'none'}
                    stroke={hoverZone === 'slide' ? '#0284C7' : '#0EA5E9'}
                    strokeWidth={hoverZone === 'slide' ? '3.2' : '2.2'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}
                <rect
                  x="216"
                  y="102"
                  width="194"
                  height="70"
                  rx="6"
                  fill="url(#catSlideGrad)"
                  stroke="#94A3B8"
                  strokeWidth="2"
                />
                <rect x="218" y="104" width="34" height="66" rx="4" fill="#E2E8F0" opacity="0.82" />
                <text
                  x="235"
                  y="141"
                  textAnchor="middle"
                  transform="rotate(-90 235 141)"
                  className="fill-slate-500 font-lab-mono font-bold text-[8.5px]"
                >
                  {isAr ? 'كاتالاز' : 'CATALASE'}
                </text>
                <circle
                  cx={slideCenter.x}
                  cy={slideCenter.y}
                  r="24"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="1.4"
                  strokeDasharray="3 3"
                />
              </>
            )}

            {/* Progressive smear streak while rubbing stick */}
            {activeDrag === 'stick' && rubProgress > 0 && !state.catalaseColonyOnSlide && (
              <g>
                <ellipse
                  cx={slideCenter.x}
                  cy={slideCenter.y}
                  rx={(5 + rubProgress * 6) * bubbleScale}
                  ry={(4 + rubProgress * 4) * bubbleScale}
                  fill={isolate.colonyFill}
                  opacity={0.35 + rubProgress * 0.55}
                />
                <rect
                  x={slideCenter.x - 56}
                  y={isPortrait ? 44 : 76}
                  width="112"
                  height={isPortrait ? 9 : 6}
                  rx="4.5"
                  fill="#E2E8F0"
                />
                <rect
                  x={slideCenter.x - 56}
                  y={isPortrait ? 44 : 76}
                  width={112 * rubProgress}
                  height={isPortrait ? 9 : 6}
                  rx="4.5"
                  fill="#0EA5E9"
                />
              </g>
            )}

            {/* Transferred colony smear */}
            {state.catalaseColonyOnSlide && (
              <g>
                <ellipse
                  cx={slideCenter.x}
                  cy={slideCenter.y}
                  rx={11 * bubbleScale}
                  ry={8 * bubbleScale}
                  fill={isolate.colonyFill}
                  stroke={isolate.colonyStroke}
                  strokeWidth="1.3"
                  opacity="0.92"
                />
                <ellipse
                  cx={slideCenter.x - 2}
                  cy={slideCenter.y - 2}
                  rx={4.5 * bubbleScale}
                  ry={3 * bubbleScale}
                  fill={isolate.colonyHighlight}
                  opacity="0.7"
                />
              </g>
            )}

            {/* Dispensed 3% H₂O₂ liquid drop */}
            {state.catalaseH2O2Drops > 0 && (
              <g data-testid="catalase-h2o2-puddle">
                <ellipse
                  cx={slideCenter.x}
                  cy={slideCenter.y}
                  rx={(state.catalaseH2O2Drops === 2 ? 23 : 19) * bubbleScale}
                  ry={(state.catalaseH2O2Drops === 2 ? 18 : 15) * bubbleScale}
                  fill="url(#catLiquidDrop)"
                  stroke="#38BDF8"
                  strokeWidth="1.6"
                />
                <path
                  d={`M ${slideCenter.x - 14 * bubbleScale} ${slideCenter.y - 8 * bubbleScale} A ${16 * bubbleScale} ${11 * bubbleScale} 0 0 1 ${slideCenter.x + 6 * bubbleScale} ${slideCenter.y - 14 * bubbleScale}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.88"
                />
              </g>
            )}

            {/* Live vigorous O₂ effervescence foam & rising bubbles (POSITIVE) */}
            {bubbling && (
              <g data-testid="catalase-bubbles-active">
                <circle cx={slideCenter.x - 9 * bubbleScale} cy={slideCenter.y - 2 * bubbleScale} r={6 * bubbleScale} fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.1" opacity="0.92" />
                <circle cx={slideCenter.x + 1 * bubbleScale} cy={slideCenter.y - 7 * bubbleScale} r={7 * bubbleScale} fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.1" opacity="0.95" />
                <circle cx={slideCenter.x + 10 * bubbleScale} cy={slideCenter.y - 1 * bubbleScale} r={5.5 * bubbleScale} fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.1" opacity="0.92" />
                <circle cx={slideCenter.x - 1 * bubbleScale} cy={slideCenter.y + 5 * bubbleScale} r={6.2 * bubbleScale} fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="1.1" opacity="0.9" />
                <circle cx={slideCenter.x + 6 * bubbleScale} cy={slideCenter.y + 4 * bubbleScale} r={4.8 * bubbleScale} fill="#FFFFFF" stroke="#7DD3FC" strokeWidth="1" opacity="0.88" />
                {O2_BUBBLE_OFFSETS.map((b, idx) => (
                  <circle
                    key={idx}
                    cx={slideCenter.x + b.dx * bubbleScale}
                    cy={slideCenter.y + b.dy * bubbleScale}
                    r={b.r * bubbleScale}
                    fill="#FFFFFF"
                    stroke="#38BDF8"
                    strokeWidth="1.3"
                    className="lc-catalase-bubble"
                    style={
                      {
                        '--bubble-dx': b.bdx,
                        animationDelay: b.delay,
                        animationDuration: b.dur,
                      } as React.CSSProperties
                    }
                  />
                ))}
                <g transform={isPortrait ? 'translate(310, 32)' : 'translate(356, 78)'}>
                  <rect x="0" y="0" width={isPortrait ? 66 : 46} height={isPortrait ? 28 : 20} rx="14" fill="#0284C7" />
                  <text
                    x={isPortrait ? 33 : 23}
                    y={isPortrait ? 19 : 13.5}
                    textAnchor="middle"
                    fontSize={isPortrait ? '14' : '10'}
                    fontWeight="800"
                    fill="#FFFFFF"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    O₂ ↑↑
                  </text>
                </g>
              </g>
            )}

            {/* Negative clear drop visual cue */}
            {state.catalaseH2O2Drops > 0 && !bubbling && (
              <g data-testid="catalase-clear-still">
                <text
                  x={isPortrait ? 210 : slideCenter.x}
                  y={isPortrait ? 52 : 86}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize={isPortrait ? '14.5' : '10.5'}
                  fontWeight="800"
                  fill="#475569"
                >
                  {isAr ? 'قطرة صافية — بلا فقاعات' : 'Clear drop — no effervescence'}
                </text>
              </g>
            )}

            <text
              x={isPortrait ? 210 : 314}
              y={isPortrait ? '250' : '222'}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '16' : '11'}
              fontWeight="800"
              fill="#0F172A"
            >
              {isAr ? 'شريحة زجاجية نظيفة' : 'Clean Glass Slide'}
            </text>
          </g>

          {/* ==================== 3. DRAGGABLE STERILE WOODEN STICK ==================== */}
          <g
            data-testid="biochem-catalase-drag-stick"
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={() => {
              setActiveDrag(null);
              setDragPos(null);
              setHoverZone(null);
            }}
            transform={
              activeDrag === 'stick' && dragPos
                ? isPortrait
                  ? `translate(${dragPos.x - 135}, ${dragPos.y - 4}) rotate(-22 135 4) scale(1.3)`
                  : `translate(${dragPos.x - 104}, ${dragPos.y - 3}) rotate(-22 104 3)`
                : isPortrait
                  ? 'translate(136, 330) scale(1.42)'
                  : 'translate(46, 36)'
            }
            className={
              state.catalaseColonyOnSlide
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing touch-none'
            }
          >
            <rect x="-14" y="-18" width="136" height="40" rx="12" fill="transparent" />
            <rect
              x="0"
              y="0"
              width="104"
              height="6"
              rx="3"
              fill="#D97706"
              stroke="#92400E"
              strokeWidth="1.2"
            />
            <rect x="6" y="1" width="84" height="1.6" rx="0.8" fill="#FDE68A" opacity="0.6" />
            {hasColonyOnStick && !state.catalaseColonyOnSlide && (
              <g>
                <circle
                  cx="104"
                  cy="3"
                  r="5.6"
                  fill={isolate.colonyFill}
                  stroke={isolate.colonyStroke}
                  strokeWidth="1.2"
                />
                <circle cx="102.5" cy="1.6" r="2" fill={isolate.colonyHighlight} opacity="0.9" />
              </g>
            )}
          </g>

          {/* ==================== 4. DRAGGABLE 3% H₂O₂ AMBER DROPPER BOTTLE ==================== */}
          <g
            data-testid="biochem-h2o2-dropper"
            onPointerDown={handleDropperDown}
            onPointerMove={handleDropperMove}
            onPointerUp={handleDropperUp}
            onPointerCancel={() => {
              clearHoldTimer();
              setActiveDrag(null);
              setDragPos(null);
              setHoverZone(null);
            }}
            transform={
              activeDrag === 'dropper' && dragPos
                ? isPortrait
                  ? `translate(${dragPos.x - 504 * 1.1}, ${dragPos.y - 108 * 1.1}) rotate(-32 ${504 * 1.1} ${108 * 1.1}) scale(1.1)`
                  : `translate(${dragPos.x - 504}, ${dragPos.y - 108}) rotate(-32 504 108)`
                : isPortrait
                  ? 'translate(-248, 304) scale(1.1)'
                  : undefined
            }
            className={
              state.catalaseH2O2Drops >= 2
                ? 'opacity-80 cursor-default'
                : 'cursor-grab active:cursor-grabbing touch-none'
            }
          >
            <rect x="460" y="50" width="88" height="156" rx="16" fill="transparent" />
            {activeDrag !== 'dropper' && (
              <ellipse cx="504" cy="198" rx="34" ry="9" fill="#0F172A" opacity="0.14" />
            )}

            <path d="M496 70 Q504 54 512 70 L512 86 L496 86 Z" fill="#1E293B" />
            <rect x="492" y="85" width="24" height="10" rx="3" fill="#475569" />
            <path
              d="M493 95 L515 95 L527 113 L527 184 Q527 192 519 192 L489 192 Q481 192 481 184 L481 113 Z"
              fill="url(#catAmberBottle)"
              stroke="#451A03"
              strokeWidth="1.8"
            />
            <rect x="484" y="122" width="40" height="48" rx="5" fill="#FFFBEB" stroke="#FDE68A" strokeWidth="1" />
            <text
              x="504"
              y="141"
              textAnchor="middle"
              fontSize={isPortrait ? '12.5' : '10'}
              fontWeight="800"
              fill="#78350F"
              fontFamily="JetBrains Mono, monospace"
            >
              3%
            </text>
            <text
              x="504"
              y="159"
              textAnchor="middle"
              fontSize={isPortrait ? '13' : '11'}
              fontWeight="800"
              fill="#0F172A"
              fontFamily="JetBrains Mono, monospace"
            >
              H₂O₂
            </text>
            <rect x="487" y="106" width="4" height="72" rx="2" fill="#FFFFFF" opacity="0.22" />

            {activeDrag === 'dropper' && hoverZone === 'slide' && canDispense && (
              <g>
                <path
                  d="M494 196 Q499 206 494 210 Q489 206 494 196 Z"
                  fill="#38BDF8"
                  className={squeezingDrop ? 'animate-bounce' : undefined}
                />
              </g>
            )}

            {activeDrag !== 'dropper' && (
              <text
                x="504"
                y={isPortrait ? '210' : '222'}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '13.6' : '11'}
                fontWeight="800"
                fill="#0F172A"
              >
                {isPortrait
                  ? isAr
                    ? 'قطّارة 3% H₂O₂'
                    : '3% H₂O₂ Dropper'
                  : isAr
                    ? 'قطّارة البيروكسيد (اسحب)'
                    : '3% H₂O₂ Dropper (Drag)'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Bottom Bar: Tactile Cue + Observation / Verdict Recording ONLY */}
      <div
        data-tour="biochem-tools"
        className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-1.5 sm:px-3"
      >
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-slate-600 px-1.5 min-w-0">
          <Hand className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {canRecord
              ? isAr
                ? 'سجّل قراءتك المخبرية بناءً على ما تراه على الشريحة:'
                : 'Record your bench observation from the slide:'
              : isAr
                ? 'تفاعل مباشر باللمس والسحب: عود ← طبق ← مسح الشريحة ← قطّارة H₂O₂'
                : 'Direct hands-on bench: Drag Stick → Dish → Rub Slide → Hold H₂O₂ Dropper'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:w-72">
          <button
            type="button"
            data-testid="biochem-catalase-record-positive"
            disabled={!canRecord}
            onClick={() => onRecord('positive')}
            className={`tactile-btn flex-1 h-10 sm:h-11 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 ${
              !canRecord
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : state.recordedCatalase === 'positive'
                  ? 'bg-emerald-600 border-emerald-800 text-white cursor-pointer'
                  : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-900 cursor-pointer'
            }`}
          >
            {state.recordedCatalase === 'positive' ? (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isAr ? 'إيجابي (+)' : 'Positive (+)'}</span>
          </button>

          <button
            type="button"
            data-testid="biochem-catalase-record-negative"
            disabled={!canRecord}
            onClick={() => onRecord('negative')}
            className={`tactile-btn flex-1 h-10 sm:h-11 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 ${
              !canRecord
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : state.recordedCatalase === 'negative'
                  ? 'bg-slate-800 border-slate-950 text-white cursor-pointer'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800 cursor-pointer'
            }`}
          >
            {state.recordedCatalase === 'negative' && (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isAr ? 'سلبي (−)' : 'Negative (−)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Check, Hand } from 'lucide-react';
import {
  BiochemIsolateProfile,
  BiochemOutcome,
  COAGULASE_ROCK_TARGET_SEC,
  RapidBiochemState,
  getCoagulaseClumpingIntensity,
} from '../../engine/rapidBiochemEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  RockTrackerState,
  SwirlTrackerState,
  advanceAlternatingRock,
  advanceCircularSwirl,
  clientToSvgPoint,
  createRockTracker,
  createSwirlTracker,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

export interface RapidBiochemCoagulaseStageProps {
  state: RapidBiochemState;
  isolate: BiochemIsolateProfile;
  onDispensePlasma: () => void;
  onPickColony: () => void;
  onEmulsifyColony: () => void;
  onRockSlide: (stepSec?: number) => void;
  onRecord: (outcome: BiochemOutcome) => void;
}

const DESKTOP_W = 600;
const DESKTOP_H = 250;

const DISH_CENTER_DESKTOP = { x: 98, y: 146 };
const DISH_CENTER_PORTRAIT = { x: 114, y: 444 };

const SLIDE_DROP_DESKTOP = { x: 206, y: 90, width: 206, height: 96 };
const SLIDE_DROP_PORTRAIT = { x: 24, y: 74, width: 372, height: 148 };

const SLIDE_WELL_DESKTOP = { x: 312, y: 139 };
const SLIDE_WELL_PORTRAIT = { x: 234, y: 146 };

const COLONY_OFFSETS = [
  { dx: -22, dy: -8, r: 5.4 },
  { dx: -4, dy: -24, r: 4.8 },
  { dx: 16, dy: -10, r: 5.2 },
  { dx: -8, dy: 8, r: 4.6 },
  { dx: 12, dy: 12, r: 5.0 },
  { dx: -28, dy: 10, r: 4.1 },
  { dx: 26, dy: 2, r: 4.4 },
  { dx: 3, dy: -8, r: 5.6 },
];

const FIBRIN_CLUMP_OFFSETS = [
  { dx: -12, dy: -4, rx: 4.4, ry: 3.1, rot: 14 },
  { dx: 0, dy: -10, rx: 5.1, ry: 3.4, rot: -18 },
  { dx: 11, dy: -2, rx: 4.2, ry: 2.9, rot: 26 },
  { dx: -6, dy: 6, rx: 4.8, ry: 3.2, rot: -12 },
  { dx: 6, dy: 7, rx: 3.9, ry: 2.7, rot: 32 },
  { dx: -1, dy: -1, rx: 5.5, ry: 3.6, rot: 6 },
  { dx: -15, dy: 3, rx: 3.3, ry: 2.3, rot: -24 },
  { dx: 15, dy: -8, rx: 3.2, ry: 2.4, rot: 19 },
];

type ActiveGesture = 'plasma' | 'stick' | 'slide' | null;

/**
 * Test 3 — Slide Coagulase (Rabbit Plasma) fully tactile hands-on bench.
 * Zero procedural action buttons.
 */
export function RapidBiochemCoagulaseStage({
  state,
  isolate,
  onDispensePlasma,
  onPickColony,
  onEmulsifyColony,
  onRockSlide,
  onRecord,
}: RapidBiochemCoagulaseStageProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const dishCenter = isPortrait ? DISH_CENTER_PORTRAIT : DISH_CENTER_DESKTOP;
  const dishRadius = isPortrait ? 62 : 52;
  const slideDropRect = isPortrait ? SLIDE_DROP_PORTRAIT : SLIDE_DROP_DESKTOP;
  const slideWellCenter = isPortrait ? SLIDE_WELL_PORTRAIT : SLIDE_WELL_DESKTOP;
  const slidePivotX = isPortrait ? 210 : 311;
  const slidePivotY = isPortrait ? 146 : 139;
  const dropScale = isPortrait ? 1.38 : 1;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeGesture, setActiveGesture] = useState<ActiveGesture>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [hoverZone, setHoverZone] = useState<'dish' | 'slide' | null>(null);
  const [swirlProgress, setSwirlProgress] = useState(0);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [sloshPx, setSloshPx] = useState(0);

  const swirlTrackerRef = useRef<SwirlTrackerState>(createSwirlTracker());
  const rockTrackerRef = useRef<RockTrackerState>(createRockTracker());
  const rockOriginXRef = useRef<number>(slideWellCenter.x);
  const pickedDuringDragRef = useRef(false);
  const emulsifiedDuringDragRef = useRef(false);
  const plasmaHoldTimerRef = useRef<number | null>(null);
  const plasmaDispensedDuringHoldRef = useRef(false);

  const clumpingIntensity = getCoagulaseClumpingIntensity(state);
  const rockDone = state.coagulaseRockSec >= COAGULASE_ROCK_TARGET_SEC;
  const rockPct = Math.min(
    100,
    (state.coagulaseRockSec / COAGULASE_ROCK_TARGET_SEC) * 100
  );

  const clearPlasmaTimer = () => {
    if (plasmaHoldTimerRef.current !== null) {
      window.clearTimeout(plasmaHoldTimerRef.current);
      plasmaHoldTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPlasmaTimer();
  }, []);

  useEffect(() => {
    if (
      activeGesture !== 'plasma' ||
      hoverZone !== 'slide' ||
      state.coagulasePlasmaDispensed
    ) {
      clearPlasmaTimer();
      return;
    }
    plasmaHoldTimerRef.current = window.setTimeout(() => {
      plasmaDispensedDuringHoldRef.current = true;
      onDispensePlasma();
      setActiveGesture(null);
      setDragPos(null);
      setHoverZone(null);
    }, 360);
    return () => clearPlasmaTimer();
  }, [activeGesture, hoverZone, state.coagulasePlasmaDispensed, onDispensePlasma]);

  const toSvg = (e: React.PointerEvent) =>
    clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

  // ==================== 1. RABBIT PLASMA DROPPER DRAG ====================
  const handlePlasmaDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.coagulasePlasmaDispensed) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    plasmaDispensedDuringHoldRef.current = false;
    setActiveGesture('plasma');
    setDragPos(pt);
    setHoverZone(isPointInRect(pt, slideDropRect) ? 'slide' : null);
  };

  const handlePlasmaMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeGesture !== 'plasma') return;
    const pt = toSvg(e);
    setDragPos(pt);
    setHoverZone(isPointInRect(pt, slideDropRect) ? 'slide' : null);
  };

  const handlePlasmaUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeGesture !== 'plasma') return;
    const pt = toSvg(e);
    const overSlide = isPointInRect(pt, slideDropRect);
    clearPlasmaTimer();
    setActiveGesture(null);
    setDragPos(null);
    setHoverZone(null);
    if (overSlide && !plasmaDispensedDuringHoldRef.current && !state.coagulasePlasmaDispensed) {
      onDispensePlasma();
    }
  };

  // ==================== 2. WOODEN STICK PICK + CIRCULAR SWIRL ====================
  const handleStickDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.coagulasePlasmaDispensed || state.coagulaseEmulsified) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    pickedDuringDragRef.current = state.coagulaseColonyPicked;
    emulsifiedDuringDragRef.current = false;
    swirlTrackerRef.current = createSwirlTracker();
    setSwirlProgress(0);
    setActiveGesture('stick');
    setDragPos(pt);
    setHoverZone(null);
  };

  const handleStickMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeGesture !== 'stick' || emulsifiedDuringDragRef.current) return;
    const pt = toSvg(e);
    setDragPos(pt);

    const hasColony = state.coagulaseColonyPicked || pickedDuringDragRef.current;

    if (!hasColony) {
      const overDish = isPointInCircle(pt, dishCenter.x, dishCenter.y, dishRadius);
      setHoverZone(overDish ? 'dish' : null);
      if (overDish) {
        pickedDuringDragRef.current = true;
        onPickColony();
      }
      return;
    }

    const swirlRadius = isPortrait ? 58 : 44;
    const overDrop = isPointInCircle(pt, slideWellCenter.x, slideWellCenter.y, swirlRadius);
    setHoverZone(overDrop ? 'slide' : null);

    if (overDrop) {
      const nextSwirl = advanceCircularSwirl(
        swirlTrackerRef.current,
        pt,
        slideWellCenter.x,
        slideWellCenter.y,
        swirlRadius,
        Math.PI * 2.1
      );
      swirlTrackerRef.current = nextSwirl;
      setSwirlProgress(nextSwirl.progress);
      if (nextSwirl.progress >= 1) {
        emulsifiedDuringDragRef.current = true;
        onEmulsifyColony();
        setActiveGesture(null);
        setDragPos(null);
        setHoverZone(null);
        setSwirlProgress(0);
      }
    }
  };

  const handleStickUp = () => {
    if (activeGesture !== 'stick') return;
    setActiveGesture(null);
    setDragPos(null);
    setHoverZone(null);
    setSwirlProgress(0);
  };

  // ==================== 3. PHYSICAL GLASS SLIDE ALTERNATING ROCKING ====================
  const handleSlideDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.coagulaseEmulsified || rockDone) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toSvg(e);
    rockOriginXRef.current = pt.x;
    rockTrackerRef.current = createRockTracker();
    const initial = advanceAlternatingRock(rockTrackerRef.current, pt.x, pt.x, 18);
    rockTrackerRef.current = initial.next;
    setActiveGesture('slide');
  };

  const handleSlideMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeGesture !== 'slide' || !state.coagulaseEmulsified || rockDone) return;
    const pt = toSvg(e);
    const { next, rockTriggered } = advanceAlternatingRock(
      rockTrackerRef.current,
      pt.x,
      rockOriginXRef.current,
      18
    );
    rockTrackerRef.current = next;
    setTiltDeg(next.tiltDeg);
    setSloshPx(next.sloshOffsetPx);

    if (rockTriggered) {
      onRockSlide(1.7);
    }
  };

  const handleSlideUp = () => {
    if (activeGesture !== 'slide') return;
    setActiveGesture(null);
    setTiltDeg(0);
    setSloshPx(0);
  };

  const hasColonyOnStick = state.coagulaseColonyPicked || pickedDuringDragRef.current;

  const stepPrompt = !state.coagulasePlasmaDispensed
    ? isAr
      ? '1) اسحب قطّارة بلازما الأرانب فوق الشريحة واضغط مطوّلاً لإضافة قطرة واحدة'
      : '1) Drag the Rabbit Plasma dropper over the slide and hold to squeeze a drop'
    : !state.coagulaseEmulsified
      ? !state.coagulaseColonyPicked
        ? isAr
          ? '2) اسحب العود الخشبي للطبق لالتقاط مستعمرة ثم حرّكه بحركة دائرية داخل قطرة البلازما'
          : '2) Drag the Wooden Stick to the dish to pick a colony, then swirl circularly inside the plasma drop'
        : isAr
          ? '3) حرّك العود بحركة دائرية داخل قطرة البلازما حتى اكتمال الاستحلاب (100%)'
          : '3) Swirl the stick in a circular motion inside the plasma drop until 100% emulsified'
      : !rockDone
        ? isAr
          ? '4) أمسك الشريحة الزجاجية واسحبها يميناً ويساراً بشكل متناوب (6 هزّات) لمراقبة التكتّل'
          : '4) Physically grab the glass slide and rock it left & right alternately (6 rocks) to inspect clumping'
        : state.recordedCoagulase === null
          ? isAr
            ? '5) افحص القطرة وسجّل: تكتّل حبيبي أبيض (+) أم معلّق حليبي ناعم (−)'
            : '5) Inspect the drop and record Positive (+) clumping or Negative (−) smooth milky'
          : isAr
            ? 'تم تسجيل الكوأغيولاز — انتقل إلى الخطوة 4: التشخيص النهائي'
            : 'Coagulase recorded — open Step 4: Final Identification';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 sm:gap-2.5">
      {/* Compact live instruction header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/90">
        <p className="text-[11px] sm:text-xs font-extrabold text-slate-800 truncate">
          {stepPrompt}
        </p>
        <span
          dir="ltr"
          className="font-lab-mono text-[11px] font-extrabold text-emerald-700 shrink-0 [direction:ltr] [unicode-bidi:isolate]"
        >
          {state.coagulaseRockSec.toFixed(1)}s / 10.0s
        </span>
      </div>

      {/* Hero Benchtop SVG Stage */}
      <div
        data-tour="biochem-stage"
        className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-b from-slate-50/95 via-white to-emerald-50/45 border border-slate-200/90 flex items-center justify-center overflow-hidden p-1 sm:p-2"
      >
        <svg
          ref={svgRef}
          direction="ltr"
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full h-full max-h-full select-none touch-none"
          role="img"
          aria-label={
            isAr
              ? 'منضدة اختبار الكوأغيولاز الشرائحي التفاعلية'
              : 'Interactive Slide Coagulase Bench'
          }
        >
          <defs>
            <radialGradient id="coagAgarGrad" cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#FEF9E7" />
              <stop offset="72%" stopColor="#F5E6B8" />
              <stop offset="100%" stopColor="#E6CF8B" />
            </radialGradient>
            <linearGradient id="coagSlideGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.94" />
            </linearGradient>
            <radialGradient id="coagPlasmaDrop" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0.95" />
              <stop offset="60%" stopColor="#FDE68A" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.34" />
            </radialGradient>
            <radialGradient id="coagMilkyDrop" cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="65%" stopColor="#F1F5F9" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.74" />
            </radialGradient>
          </defs>

          {/* Benchtop / Portrait 2-Zone Backdrop */}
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
                {isAr ? 'عود استحلاب معقّم (اسحب)' : 'STERILE EMULSIFY STICK (DRAG)'}
              </text>
            </>
          ) : (
            <>
              <rect x="14" y="196" width="572" height="40" rx="14" fill="#E2E8F0" opacity="0.48" />
              <rect
                x="24"
                y="14"
                width="156"
                height="42"
                rx="12"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <text
                x="102"
                y="26"
                textAnchor="middle"
                className="fill-slate-400 font-extrabold text-[8.5px]"
              >
                {isAr ? 'عود استحلاب معقّم (اسحب)' : 'STERILE STICK (DRAG)'}
              </text>
            </>
          )}

          {/* ==================== 1. UNKNOWN ISOLATE PETRI DISH ==================== */}
          <g data-testid="biochem-coagulase-dish">
            <ellipse
              cx={dishCenter.x}
              cy={dishCenter.y + dishRadius}
              rx={dishRadius + 4}
              ry="10"
              fill="#0F172A"
              opacity="0.12"
            />
            {activeGesture === 'stick' && !hasColonyOnStick && (
              <circle
                cx={dishCenter.x}
                cy={dishCenter.y}
                r={dishRadius + 6}
                fill={hoverZone === 'dish' ? 'rgba(5, 150, 105, 0.12)' : 'none'}
                stroke="#059669"
                strokeWidth={hoverZone === 'dish' ? '3.5' : '2.4'}
                strokeDasharray="6 4"
                className="animate-pulse"
              />
            )}
            <circle cx={dishCenter.x} cy={dishCenter.y} r={dishRadius} fill="#F1F5F9" stroke="#94A3B8" strokeWidth="2.4" />
            <circle cx={dishCenter.x} cy={dishCenter.y} r={dishRadius - 8} fill="url(#coagAgarGrad)" stroke="#D4B872" strokeWidth="1.5" />
            {COLONY_OFFSETS.map((col, i) => {
              const cx = dishCenter.x + col.dx * (isPortrait ? 1.12 : 1);
              const cy = dishCenter.y + col.dy * (isPortrait ? 1.12 : 1);
              const r = col.r * (isPortrait ? 1.14 : 1);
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
              y={isPortrait ? '534' : '224'}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '15' : '11'}
              fontWeight="800"
              fill="#0F172A"
            >
              {isAr ? 'عزلة بكتيرية مجهولة' : 'Unknown Isolate'}
            </text>
          </g>

          {/* ==================== 2. ROCKABLE SLIDE WITH RABBIT PLASMA ==================== */}
          <g
            data-testid="biochem-coagulase-slide"
            onPointerDown={handleSlideDown}
            onPointerMove={handleSlideMove}
            onPointerUp={handleSlideUp}
            onPointerCancel={handleSlideUp}
            className={
              state.coagulaseEmulsified && !rockDone
                ? 'cursor-grab active:cursor-grabbing touch-none'
                : 'cursor-default'
            }
          >
            {isPortrait ? (
              <>
                <rect x="20" y="72" width="380" height="150" rx="16" fill="transparent" />
                <ellipse
                  cx={210 + sloshPx * 0.5}
                  cy="220"
                  rx="168"
                  ry="12"
                  fill="#0F172A"
                  opacity="0.12"
                />
                <rect
                  x="28"
                  y="78"
                  width="364"
                  height="136"
                  rx="14"
                  fill="#1E293B"
                  opacity={state.coagulaseEmulsified ? 0.92 : 0.16}
                />
                {((activeGesture === 'plasma' && !state.coagulasePlasmaDispensed) ||
                  (activeGesture === 'stick' && hasColonyOnStick && !state.coagulaseEmulsified)) && (
                  <rect
                    x="22"
                    y="72"
                    width="376"
                    height="148"
                    rx="16"
                    fill={hoverZone === 'slide' ? 'rgba(5, 150, 105, 0.12)' : 'none'}
                    stroke={hoverZone === 'slide' ? '#047857' : '#10B981'}
                    strokeWidth={hoverZone === 'slide' ? '3.5' : '2.4'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}
              </>
            ) : (
              <>
                <rect x="200" y="88" width="222" height="102" rx="12" fill="transparent" />
                <ellipse
                  cx={311 + sloshPx * 0.5}
                  cy="191"
                  rx="98"
                  ry="11"
                  fill="#0F172A"
                  opacity="0.12"
                />
                <rect
                  x="210"
                  y="98"
                  width="202"
                  height="80"
                  rx="10"
                  fill="#1E293B"
                  opacity={state.coagulaseEmulsified ? 0.92 : 0.16}
                />
                {((activeGesture === 'plasma' && !state.coagulasePlasmaDispensed) ||
                  (activeGesture === 'stick' && hasColonyOnStick && !state.coagulaseEmulsified)) && (
                  <rect
                    x="206"
                    y="94"
                    width="210"
                    height="88"
                    rx="12"
                    fill={hoverZone === 'slide' ? 'rgba(5, 150, 105, 0.12)' : 'none'}
                    stroke={hoverZone === 'slide' ? '#047857' : '#10B981'}
                    strokeWidth={hoverZone === 'slide' ? '3.2' : '2.2'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}
              </>
            )}

            {/* 2.5D Tilting Glass Slide Assembly */}
            <g
              transform={`translate(${slidePivotX}, ${slidePivotY}) rotate(${tiltDeg}) scale(${1 - Math.abs(tiltDeg) * 0.004}, 1) translate(${-slidePivotX}, ${-slidePivotY})`}
            >
              {isPortrait ? (
                <>
                  <rect
                    x="38"
                    y="86"
                    width="344"
                    height="120"
                    rx="10"
                    fill="url(#coagSlideGrad)"
                    fillOpacity={state.coagulaseEmulsified ? 0.25 : 0.95}
                    stroke={activeGesture === 'slide' ? '#38BDF8' : '#94A3B8'}
                    strokeWidth={activeGesture === 'slide' ? '3' : '2.2'}
                  />
                  <rect x="41" y="89" width="54" height="114" rx="6" fill="#E2E8F0" opacity="0.88" />
                  <text
                    x="68"
                    y="150"
                    textAnchor="middle"
                    transform="rotate(-90 68 150)"
                    fontSize="12.5"
                    fontWeight="800"
                    fill="#475569"
                    fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
                  >
                    {isAr ? 'كوأغيولاز' : 'COAGULASE'}
                  </text>
                  <circle
                    cx={slideWellCenter.x}
                    cy={slideWellCenter.y}
                    r="38"
                    fill="none"
                    stroke={state.coagulaseEmulsified ? '#64748B' : '#94A3B8'}
                    strokeWidth="1.8"
                    strokeDasharray="4 4"
                  />
                </>
              ) : (
                <>
                  <rect
                    x="216"
                    y="104"
                    width="190"
                    height="70"
                    rx="6"
                    fill="url(#coagSlideGrad)"
                    fillOpacity={state.coagulaseEmulsified ? 0.25 : 0.95}
                    stroke={activeGesture === 'slide' ? '#38BDF8' : '#94A3B8'}
                    strokeWidth={activeGesture === 'slide' ? '2.5' : '2'}
                  />
                  <rect x="218" y="106" width="34" height="66" rx="4" fill="#E2E8F0" opacity="0.88" />
                  <text
                    x="235"
                    y="143"
                    textAnchor="middle"
                    transform="rotate(-90 235 143)"
                    className="fill-slate-600 font-lab-mono font-bold text-[8px]"
                  >
                    {isAr ? 'كوأغيولاز' : 'COAGULASE'}
                  </text>
                  <circle
                    cx={slideWellCenter.x}
                    cy={slideWellCenter.y}
                    r="24"
                    fill="none"
                    stroke={state.coagulaseEmulsified ? '#64748B' : '#CBD5E1'}
                    strokeWidth="1.4"
                    strokeDasharray="3 3"
                  />
                </>
              )}

              {/* Rabbit Plasma Drop (before emulsification) */}
              {state.coagulasePlasmaDispensed && !state.coagulaseEmulsified && (
                <g data-testid="coagulase-plasma-drop">
                  <ellipse
                    cx={slideWellCenter.x}
                    cy={slideWellCenter.y}
                    rx={20 * dropScale}
                    ry={16 * dropScale}
                    fill="url(#coagPlasmaDrop)"
                    stroke="#F59E0B"
                    strokeWidth="1.4"
                  />
                  {activeGesture === 'stick' && hasColonyOnStick && (
                    <g data-testid="coagulase-swirl-ring">
                      <circle
                        cx={slideWellCenter.x}
                        cy={slideWellCenter.y}
                        r={28 * dropScale}
                        fill="none"
                        stroke="#E2E8F0"
                        strokeWidth="4"
                      />
                      <circle
                        cx={slideWellCenter.x}
                        cy={slideWellCenter.y}
                        r={28 * dropScale}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray={`${2 * Math.PI * 28 * dropScale}`}
                        strokeDashoffset={`${2 * Math.PI * 28 * dropScale * (1 - swirlProgress)}`}
                        transform={`rotate(-90 ${slideWellCenter.x} ${slideWellCenter.y})`}
                      />
                      {swirlProgress > 0 && (
                        <ellipse
                          cx={slideWellCenter.x}
                          cy={slideWellCenter.y}
                          rx={(14 + swirlProgress * 7) * dropScale}
                          ry={(10 + swirlProgress * 6) * dropScale}
                          fill="#FFFFFF"
                          opacity={swirlProgress * 0.55}
                        />
                      )}
                    </g>
                  )}
                </g>
              )}

              {/* Emulsified Suspension + Liquid Slosh + Progressive Fibrin Clumping */}
              {state.coagulaseEmulsified && (
                <g
                  data-testid="coagulase-emulsified-drop"
                  transform={`translate(${sloshPx}, 0)`}
                >
                  <ellipse
                    cx={slideWellCenter.x}
                    cy={slideWellCenter.y}
                    rx={(23 + Math.abs(sloshPx) * 0.25) * dropScale}
                    ry={(18 - Math.abs(sloshPx) * 0.15) * dropScale}
                    fill={
                      clumpingIntensity > 0.25
                        ? 'rgba(226, 232, 240, 0.34)'
                        : 'url(#coagMilkyDrop)'
                    }
                    stroke="#CBD5E1"
                    strokeWidth="1.4"
                  />

                  {clumpingIntensity > 0 && (
                    <g data-testid="coagulase-clumps-active" opacity={clumpingIntensity}>
                      {FIBRIN_CLUMP_OFFSETS.map((clump, idx) => {
                        const cx = slideWellCenter.x + clump.dx * dropScale;
                        const cy = slideWellCenter.y + clump.dy * dropScale;
                        return (
                          <ellipse
                            key={idx}
                            cx={cx}
                            cy={cy}
                            rx={clump.rx * dropScale * (0.65 + clumpingIntensity * 0.45)}
                            ry={clump.ry * dropScale * (0.65 + clumpingIntensity * 0.45)}
                            transform={`rotate(${clump.rot} ${cx} ${cy})`}
                            fill="#FFFFFF"
                            stroke="#E2E8F0"
                            strokeWidth="0.9"
                          />
                        );
                      })}
                    </g>
                  )}
                </g>
              )}
            </g>

            {/* Swirl percentage hint above slide */}
            {activeGesture === 'stick' && swirlProgress > 0 && !state.coagulaseEmulsified && (
              <text
                x={slidePivotX}
                y={isPortrait ? 58 : 84}
                textAnchor="middle"
                fontSize={isPortrait ? '14.5' : '10'}
                fontWeight="800"
                fill="#047857"
                fontFamily="JetBrains Mono, monospace"
              >
                {isAr
                  ? `استحلاب دائري: ${Math.round(swirlProgress * 100)}%`
                  : `Circular Swirl: ${Math.round(swirlProgress * 100)}%`}
              </text>
            )}

            {/* Rocking progress bar above slide */}
            {state.coagulaseEmulsified && (
              <g>
                <rect
                  x={isPortrait ? 70 : 241}
                  y={isPortrait ? 24 : 64}
                  width={isPortrait ? 280 : 140}
                  height={isPortrait ? 11 : 8}
                  rx="5.5"
                  fill="#E2E8F0"
                />
                <rect
                  x={isPortrait ? 70 : 241}
                  y={isPortrait ? 24 : 64}
                  width={((isPortrait ? 280 : 140) * rockPct) / 100}
                  height={isPortrait ? 11 : 8}
                  rx="5.5"
                  fill={rockDone ? '#10B981' : '#0EA5E9'}
                />
                <text
                  x={slidePivotX}
                  y={isPortrait ? 58 : 86}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize={isPortrait ? '14' : '10.5'}
                  fontWeight="800"
                  fill={
                    rockDone
                      ? clumpingIntensity > 0.5
                        ? '#047857'
                        : '#475569'
                      : '#0369A1'
                  }
                >
                  {rockDone
                    ? clumpingIntensity > 0.5
                      ? isAr
                        ? 'تكتّل حبيبي أبيض واضح (+)'
                        : 'White Granular Clumping (+)'
                      : isAr
                        ? 'معلّق حليبي متجانس بلا تكتّل (−)'
                        : 'Smooth Milky (No Clumping −)'
                    : isAr
                      ? '← أمسك الشريحة وهزّها يميناً ويساراً →'
                      : '← Grab & Rock Slide Left / Right →'}
                </text>
              </g>
            )}

            <text
              x={slidePivotX}
              y={isPortrait ? '252' : '224'}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '15.5' : '11'}
              fontWeight="800"
              fill="#0F172A"
            >
              {isPortrait
                ? isAr
                  ? 'شريحة الكوأغيولاز (خلفية داكنة)'
                  : 'Coagulase Slide (Dark View)'
                : isAr
                  ? 'شريحة الكوأغيولاز (خلفية داكنة للفحص)'
                  : 'Coagulase Slide (Dark Contrast View)'}
            </text>
          </g>

          {/* ==================== 3. DRAGGABLE STERILE WOODEN STICK ==================== */}
          <g
            data-testid="biochem-coagulase-drag-stick"
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            transform={
              activeGesture === 'stick' && dragPos
                ? isPortrait
                  ? `translate(${dragPos.x - 135}, ${dragPos.y - 4}) rotate(-22 135 4) scale(1.3)`
                  : `translate(${dragPos.x - 104}, ${dragPos.y - 3}) rotate(-22 104 3)`
                : isPortrait
                  ? 'translate(136, 330) scale(1.42)'
                  : 'translate(42, 36)'
            }
            className={
              !state.coagulasePlasmaDispensed || state.coagulaseEmulsified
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
            {hasColonyOnStick && !state.coagulaseEmulsified && (
              <circle
                cx="104"
                cy="3"
                r="5.5"
                fill={isolate.colonyFill}
                stroke={isolate.colonyStroke}
                strokeWidth="1.2"
              />
            )}
          </g>

          {/* ==================== 4. DRAGGABLE RABBIT PLASMA DROPPER ==================== */}
          <g
            data-testid="biochem-coagulase-drag-plasma"
            onPointerDown={handlePlasmaDown}
            onPointerMove={handlePlasmaMove}
            onPointerUp={handlePlasmaUp}
            onPointerCancel={() => {
              clearPlasmaTimer();
              setActiveGesture(null);
              setDragPos(null);
              setHoverZone(null);
            }}
            transform={
              activeGesture === 'plasma' && dragPos
                ? isPortrait
                  ? `translate(${dragPos.x - 508 * 1.1}, ${dragPos.y - 108 * 1.1}) rotate(-32 ${508 * 1.1} ${108 * 1.1}) scale(1.1)`
                  : `translate(${dragPos.x - 508}, ${dragPos.y - 108}) rotate(-32 508 108)`
                : isPortrait
                  ? 'translate(-252, 304) scale(1.1)'
                  : undefined
            }
            className={
              state.coagulasePlasmaDispensed
                ? 'opacity-70 cursor-default'
                : 'cursor-grab active:cursor-grabbing touch-none'
            }
          >
            <rect x="464" y="50" width="88" height="156" rx="16" fill="transparent" />
            {activeGesture !== 'plasma' && (
              <ellipse cx="508" cy="198" rx="34" ry="9" fill="#0F172A" opacity="0.14" />
            )}
            <path d="M500 72 Q508 56 516 72 L516 88 L500 88 Z" fill="#0F766E" />
            <rect x="496" y="87" width="24" height="10" rx="3" fill="#14B8A6" />
            <path
              d="M497 97 L519 97 L531 115 L531 184 Q531 192 523 192 L493 192 Q485 192 485 184 L485 115 Z"
              fill="#FFFBEB"
              stroke="#94A3B8"
              strokeWidth="1.8"
            />
            <path
              d="M487 138 L529 138 L529 183 Q529 190 522 190 L494 190 Q487 190 487 183 Z"
              fill="#FDE68A"
              opacity="0.72"
            />
            <rect x="486" y="116" width="44" height="52" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
            <text
              x="508"
              y="136"
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '9.5' : '8'}
              fontWeight="800"
              fill="#115E59"
              fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
            >
              {isAr ? 'بلازما' : 'RABBIT'}
            </text>
            <text
              x="508"
              y="150"
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '10' : '8.5'}
              fontWeight="800"
              fill="#0F172A"
              fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
            >
              {isAr ? 'الأرنب' : 'PLASMA'}
            </text>
            <text
              x="508"
              y="163"
              textAnchor="middle"
              fontSize={isPortrait ? '9' : '7'}
              fontWeight="700"
              fill="#64748B"
              fontFamily="JetBrains Mono, monospace"
            >
              EDTA
            </text>

            {activeGesture === 'plasma' && hoverZone === 'slide' && !state.coagulasePlasmaDispensed && (
              <path
                d="M498 196 Q503 206 498 210 Q493 206 498 196 Z"
                fill="#F59E0B"
                className="animate-bounce"
              />
            )}

            {activeGesture !== 'plasma' && (
              <text
                x="508"
                y={isPortrait ? '210' : '224'}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '13.6' : '11'}
                fontWeight="800"
                fill="#0F172A"
              >
                {isPortrait
                  ? isAr
                    ? 'بلازما الأرانب'
                    : 'Rabbit Plasma'
                  : isAr
                    ? 'بلازما الأرانب (اسحب)'
                    : 'Rabbit Plasma (Drag)'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Bottom Bar: Tactile Cue + Observation Recording ONLY */}
      <div
        data-tour="biochem-tools"
        className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-1.5 sm:px-3"
      >
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-slate-600 px-1.5 min-w-0">
          <Hand className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {rockDone
              ? isAr
                ? 'سجّل ملاحظتك بعد الهزّ المتناوب للشريحة:'
                : 'Record your slide coagulase observation:'
              : isAr
                ? 'اسحب البلازما ← عود ودوران دائري داخل القطرة ← أمسك الشريحة وهزّها يميناً ويساراً'
                : 'Drag Plasma → Swirl Stick circularly in drop → Grab & Rock Slide left/right'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:w-72">
          <button
            type="button"
            data-testid="biochem-coagulase-record-positive"
            disabled={!rockDone}
            onClick={() => onRecord('positive')}
            className={`tactile-btn flex-1 h-10 sm:h-11 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 ${
              !rockDone
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : state.recordedCoagulase === 'positive'
                  ? 'bg-emerald-600 border-emerald-800 text-white cursor-pointer'
                  : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400 text-emerald-900 cursor-pointer'
            }`}
          >
            {state.recordedCoagulase === 'positive' && (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isAr ? 'إيجابي (+)' : 'Positive (+)'}</span>
          </button>

          <button
            type="button"
            data-testid="biochem-coagulase-record-negative"
            disabled={!rockDone}
            onClick={() => onRecord('negative')}
            className={`tactile-btn flex-1 h-10 sm:h-11 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 ${
              !rockDone
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : state.recordedCoagulase === 'negative'
                  ? 'bg-slate-800 border-slate-950 text-white cursor-pointer'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800 cursor-pointer'
            }`}
          >
            {state.recordedCoagulase === 'negative' && (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isAr ? 'سلبي (−)' : 'Negative (−)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

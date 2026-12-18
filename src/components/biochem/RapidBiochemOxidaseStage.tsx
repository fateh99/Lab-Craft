import React, { useRef, useState } from 'react';
import { AlertTriangle, Check, Hand, RotateCcw } from 'lucide-react';
import {
  BiochemIsolateProfile,
  BiochemOutcome,
  OXIDASE_TIMER_DURATION_SEC,
  OxidaseToolId,
  RapidBiochemState,
  getOxidasePurpleIntensity,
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

export interface RapidBiochemOxidaseStageProps {
  state: RapidBiochemState;
  isolate: BiochemIsolateProfile;
  onPickColony: (tool: Exclude<OxidaseToolId, null>) => void;
  onSmearStrip: (tool: Exclude<OxidaseToolId, null>) => void;
  onResetStrip: () => void;
  onRecord: (outcome: BiochemOutcome) => void;
}

const DESKTOP_W = 600;
const DESKTOP_H = 250;

const DISH_CENTER_DESKTOP = { x: 96, y: 150 };
const DISH_CENTER_PORTRAIT = { x: 96, y: 420 };

const STRIP_PAD_DESKTOP = { x: 256, y: 112, width: 132, height: 64 };
const STRIP_PAD_PORTRAIT = { x: 108, y: 120, width: 282, height: 100 };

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

type DragLoop = 'plastic-loop' | 'metal-loop' | null;

/**
 * Test 2 — Oxidase Assay (TMPD Filter Strip) fully tactile hands-on bench.
 * Zero procedural action buttons.
 */
export function RapidBiochemOxidaseStage({
  state,
  isolate,
  onPickColony,
  onSmearStrip,
  onResetStrip,
  onRecord,
}: RapidBiochemOxidaseStageProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const dishCenter = isPortrait ? DISH_CENTER_PORTRAIT : DISH_CENTER_DESKTOP;
  const dishRadius = isPortrait ? 60 : 52;
  const stripPadRect = isPortrait ? STRIP_PAD_PORTRAIT : STRIP_PAD_DESKTOP;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeLoop, setActiveLoop] = useState<DragLoop>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [hoverZone, setHoverZone] = useState<'dish' | 'strip' | null>(null);
  const [rubProgress, setRubProgress] = useState(0);

  const rubTrackerRef = useRef<RubTrackerState>(createRubTracker());
  const pickedWithRef = useRef<DragLoop>(null);
  const smearedDuringDragRef = useRef(false);

  const purpleIntensity = getOxidasePurpleIntensity(state);
  const timerDone = state.oxidaseTimerSec >= OXIDASE_TIMER_DURATION_SEC;
  const timerPct = Math.min(
    100,
    (state.oxidaseTimerSec / OXIDASE_TIMER_DURATION_SEC) * 100
  );

  const toSvg = (e: React.PointerEvent) =>
    clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

  const handleLoopDown = (
    loopType: Exclude<DragLoop, null>,
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (state.oxidaseSmeared) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    pickedWithRef.current =
      state.oxidaseColonyPicked && state.oxidaseTool === loopType ? loopType : null;
    smearedDuringDragRef.current = false;
    rubTrackerRef.current = createRubTracker();
    setRubProgress(0);
    setActiveLoop(loopType);
    setDragPos(pt);
    setHoverZone(null);
  };

  const handleLoopMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!activeLoop || smearedDuringDragRef.current) return;
    const pt = toSvg(e);
    setDragPos(pt);

    const hasColony = pickedWithRef.current === activeLoop;

    if (!hasColony) {
      const overDish = isPointInCircle(pt, dishCenter.x, dishCenter.y, dishRadius);
      setHoverZone(overDish ? 'dish' : null);
      if (overDish) {
        pickedWithRef.current = activeLoop;
        onPickColony(activeLoop);
      }
      if (activeLoop === 'metal-loop' && isPointInRect(pt, stripPadRect)) {
        smearedDuringDragRef.current = true;
        onPickColony('metal-loop');
        onSmearStrip('metal-loop');
        setActiveLoop(null);
        setDragPos(null);
        setHoverZone(null);
      }
      return;
    }

    const overStrip = isPointInRect(pt, stripPadRect);
    setHoverZone(overStrip ? 'strip' : null);

    if (overStrip) {
      if (activeLoop === 'metal-loop') {
        smearedDuringDragRef.current = true;
        onSmearStrip('metal-loop');
        setActiveLoop(null);
        setDragPos(null);
        setHoverZone(null);
        setRubProgress(0);
        return;
      }

      const nextRub = advanceRubProgress(rubTrackerRef.current, pt, true, 82);
      rubTrackerRef.current = nextRub;
      setRubProgress(nextRub.progress);
      if (nextRub.progress >= 1) {
        smearedDuringDragRef.current = true;
        onSmearStrip('plastic-loop');
        setActiveLoop(null);
        setDragPos(null);
        setHoverZone(null);
        setRubProgress(0);
      }
    } else {
      rubTrackerRef.current = advanceRubProgress(rubTrackerRef.current, pt, false, 82);
    }
  };

  const handleLoopUp = () => {
    if (!activeLoop) return;
    setActiveLoop(null);
    setDragPos(null);
    setHoverZone(null);
    setRubProgress(0);
  };

  const plasticHasColony =
    (activeLoop === 'plastic-loop' && pickedWithRef.current === 'plastic-loop') ||
    (state.oxidaseColonyPicked && state.oxidaseTool === 'plastic-loop');
  const metalHasColony =
    (activeLoop === 'metal-loop' && pickedWithRef.current === 'metal-loop') ||
    (state.oxidaseColonyPicked && state.oxidaseTool === 'metal-loop');

  const stepPrompt = !state.oxidaseSmeared
    ? isAr
      ? '1) اسحب العروة المناسبة إلى الطبق لالتقاط مستعمرة ثم افركها ذهاباً وإياباً على شريط TMPD (تجنّب المعدن!)'
      : '1) Drag the correct loop to the Petri dish, then rub back-and-forth across the TMPD strip (avoid metal!)'
    : !timerDone
      ? isAr
        ? 'المؤقت يعمل تلقائياً (10 ثوانٍ) — راقب تحوّل اللون على الشريط...'
        : '10-second timer running automatically — observe color development on the strip...'
      : state.recordedOxidase === null
        ? isAr
          ? 'انتهت 10 ثوانٍ — سجّل نتيجة الأوكسيداز: إيجابي (+) أم سلبي (−)'
          : '10.0s elapsed — record Oxidase Positive (+) or Negative (−)'
        : isAr
          ? 'تم تسجيل نتيجة الأوكسيداز — انتقل إلى الاختبار 3: الكوأغيولاز الشرائحي'
          : 'Oxidase recorded — proceed to Test 3: Slide Coagulase';

  const smearCx = isPortrait ? 248 : 325;
  const smearCy = isPortrait ? 172 : 144;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 sm:gap-2.5">
      {/* Compact prompt OR Metal-Loop False-Positive SOP Warning Banner */}
      {state.oxidaseFalsePositiveActive ? (
        <div
          data-testid="biochem-oxidase-metal-warning"
          className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <p className="text-[11px] sm:text-xs font-extrabold truncate">
              {isAr
                ? 'تحذير SOP: العروة المعدنية تُسبب أكسدة كاذبة بالحديد! استبدل الشريط واسحب العروة البلاستيكية.'
                : 'SOP Warning: Metal nichrome loop causes iron-catalyzed false positive! Replace with a Fresh Strip.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="biochem-oxidase-fresh-strip-btn"
            onClick={onResetStrip}
            className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{isAr ? 'شريط جديد' : 'Fresh Strip'}</span>
          </button>
        </div>
      ) : (
        <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/90">
          <p className="text-[11px] sm:text-xs font-extrabold text-slate-800 truncate">
            {stepPrompt}
          </p>
          <span
            dir="ltr"
            className="font-lab-mono text-[11px] font-extrabold text-indigo-700 shrink-0 [direction:ltr] [unicode-bidi:isolate]"
          >
            {state.oxidaseTimerSec.toFixed(1)}s / 10.0s
          </span>
        </div>
      )}

      {/* Hero Benchtop SVG Stage */}
      <div
        data-tour="biochem-stage"
        className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-b from-slate-50/95 via-white to-indigo-50/50 border border-slate-200/90 flex items-center justify-center overflow-hidden p-1 sm:p-2"
      >
        <svg
          ref={svgRef}
          direction="ltr"
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full h-full max-h-full select-none touch-none"
          role="img"
          aria-label={
            isAr
              ? 'منضدة اختبار الأوكسيداز التفاعلية'
              : 'Interactive Oxidase TMPD Filter Strip Bench'
          }
        >
          <defs>
            <radialGradient id="oxiAgarGrad" cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#FEF9E7" />
              <stop offset="72%" stopColor="#F5E6B8" />
              <stop offset="100%" stopColor="#E6CF8B" />
            </radialGradient>
            <radialGradient id="oxiPurpleStain" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#312E81" stopOpacity={purpleIntensity} />
              <stop offset="55%" stopColor="#4F46E5" stopOpacity={purpleIntensity * 0.88} />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Benchtop / Portrait 2-Zone Backdrop */}
          {isPortrait ? (
            <>
              <rect
                x="12"
                y="286"
                width="396"
                height="262"
                rx="22"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.6"
              />
              {/* Plastic Loop Tray (Bottom-Right Top) */}
              <rect x="180" y="302" width="216" height="106" rx="16" fill="#F0F9FF" stroke="#BAE6FD" strokeWidth="1.8" />
              <text
                x="288"
                y="328"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize="13.5"
                fontWeight="800"
                fill="#0369A1"
              >
                {isAr ? 'عروة بلاستيكية معقّمة' : 'STERILE PLASTIC LOOP'}
              </text>
              {/* Metal Loop Tray (Bottom-Right Bottom) */}
              <rect x="180" y="424" width="216" height="106" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.8" />
              <text
                x="288"
                y="450"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize="13.5"
                fontWeight="800"
                fill="#334155"
              >
                {isAr ? 'عروة نيكروم معدنية' : 'METAL NICHROME LOOP'}
              </text>
            </>
          ) : (
            <>
              <rect x="14" y="196" width="572" height="40" rx="14" fill="#E2E8F0" opacity="0.48" />
              <rect x="24" y="12" width="174" height="50" rx="12" fill="#F0F9FF" stroke="#BAE6FD" strokeWidth="1.5" />
              <text x="111" y="25" textAnchor="middle" className="fill-sky-700 font-extrabold text-[8.5px]">
                {isAr ? 'عروة بلاستيكية معقّمة (اسحب)' : 'STERILE PLASTIC LOOP (DRAG)'}
              </text>
              <rect x="212" y="12" width="174" height="50" rx="12" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
              <text x="299" y="25" textAnchor="middle" className="fill-slate-600 font-extrabold text-[8.5px]">
                {isAr ? 'عروة نيكروم معدنية (اسحب)' : 'METAL NICHROME LOOP (DRAG)'}
              </text>
            </>
          )}

          {/* ==================== 1. UNKNOWN ISOLATE PETRI DISH ==================== */}
          <g data-testid="biochem-oxidase-dish">
            <ellipse
              cx={dishCenter.x}
              cy={dishCenter.y + dishRadius}
              rx={dishRadius + 2}
              ry="10"
              fill="#0F172A"
              opacity="0.12"
            />
            {activeLoop && pickedWithRef.current !== activeLoop && (
              <circle
                cx={dishCenter.x}
                cy={dishCenter.y}
                r={dishRadius + 6}
                fill={hoverZone === 'dish' ? 'rgba(79, 70, 229, 0.12)' : 'none'}
                stroke="#4F46E5"
                strokeWidth={hoverZone === 'dish' ? '3.5' : '2.4'}
                strokeDasharray="6 4"
                className="animate-pulse"
              />
            )}
            <circle cx={dishCenter.x} cy={dishCenter.y} r={dishRadius} fill="#F1F5F9" stroke="#94A3B8" strokeWidth="2.4" />
            <circle cx={dishCenter.x} cy={dishCenter.y} r={dishRadius - 8} fill="url(#oxiAgarGrad)" stroke="#D4B872" strokeWidth="1.5" />
            {COLONY_OFFSETS.map((col, i) => {
              const cx = dishCenter.x + col.dx * (isPortrait ? 1.08 : 1);
              const cy = dishCenter.y + col.dy * (isPortrait ? 1.08 : 1);
              const r = col.r * (isPortrait ? 1.12 : 1);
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
              y={isPortrait ? '522' : '224'}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '14.5' : '11'}
              fontWeight="800"
              fill="#0F172A"
            >
              {isPortrait
                ? isAr
                  ? 'طبق العزلة'
                  : 'Isolate Dish'
                : isAr
                  ? 'عزلة بكتيرية مجهولة'
                  : 'Unknown Isolate'}
            </text>
          </g>

          {/* ==================== 2. WHITE OXIDASE FILTER STRIP (TMPD) ==================== */}
          <g data-testid="biochem-oxidase-strip">
            {isPortrait ? (
              <>
                <ellipse cx="210" cy="230" rx="166" ry="11" fill="#0F172A" opacity="0.11" />
                {activeLoop && pickedWithRef.current === activeLoop && !state.oxidaseSmeared && (
                  <rect
                    x="18"
                    y="118"
                    width="384"
                    height="108"
                    rx="16"
                    fill={hoverZone === 'strip' ? 'rgba(79, 70, 229, 0.10)' : 'none'}
                    stroke={hoverZone === 'strip' ? '#4338CA' : '#6366F1'}
                    strokeWidth={hoverZone === 'strip' ? '3.5' : '2.4'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}
                <rect x="26" y="126" width="368" height="92" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.4" />
                <rect x="29" y="129" width="78" height="86" rx="7" fill="#F1F5F9" />
                <text
                  x="68"
                  y="168"
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="800"
                  fill="#334155"
                  fontFamily="JetBrains Mono, monospace"
                >
                  TMPD
                </text>
                <text
                  x="68"
                  y="190"
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="700"
                  fill="#64748B"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {isAr ? 'شريط' : 'STRIP'}
                </text>
                <rect
                  x="118"
                  y="135"
                  width="264"
                  height="74"
                  rx="7"
                  fill="#F8FAFC"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              </>
            ) : (
              <>
                <ellipse cx="302" cy="190" rx="92" ry="10" fill="#0F172A" opacity="0.11" />
                {activeLoop && pickedWithRef.current === activeLoop && !state.oxidaseSmeared && (
                  <rect
                    x="202"
                    y="110"
                    width="198"
                    height="68"
                    rx="12"
                    fill={hoverZone === 'strip' ? 'rgba(79, 70, 229, 0.10)' : 'none'}
                    stroke={hoverZone === 'strip' ? '#4338CA' : '#6366F1'}
                    strokeWidth={hoverZone === 'strip' ? '3.2' : '2.2'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}
                <rect x="210" y="118" width="182" height="52" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
                <rect x="212" y="120" width="46" height="48" rx="4" fill="#F1F5F9" />
                <text x="235" y="141" textAnchor="middle" className="fill-slate-600 font-lab-mono font-extrabold text-[9.5px]">
                  TMPD
                </text>
                <text x="235" y="154" textAnchor="middle" className="fill-slate-400 font-lab-mono font-bold text-[8px]">
                  {isAr ? 'شريط' : 'STRIP'}
                </text>
                <rect
                  x="268"
                  y="123"
                  width="114"
                  height="42"
                  rx="4"
                  fill="#F8FAFC"
                  stroke="#E2E8F0"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                />
              </>
            )}

            {/* Live rubbing smear progress bar & streak */}
            {activeLoop === 'plastic-loop' && rubProgress > 0 && !state.oxidaseSmeared && (
              <g data-testid="oxidase-rub-progress">
                <ellipse
                  cx={smearCx}
                  cy={smearCy}
                  rx={(10 + rubProgress * 16) * (isPortrait ? 1.55 : 1)}
                  ry={(6 + rubProgress * 6) * (isPortrait ? 1.55 : 1)}
                  fill={isolate.colonyFill}
                  opacity={0.35 + rubProgress * 0.45}
                />
                <rect
                  x={isPortrait ? 118 : 268}
                  y={isPortrait ? 104 : 96}
                  width={isPortrait ? 200 : 114}
                  height={isPortrait ? 9 : 7}
                  rx="4.5"
                  fill="#E2E8F0"
                />
                <rect
                  x={isPortrait ? 118 : 268}
                  y={isPortrait ? 104 : 96}
                  width={(isPortrait ? 200 : 114) * rubProgress}
                  height={isPortrait ? 9 : 7}
                  rx="4.5"
                  fill="#4F46E5"
                />
                <text
                  x={isPortrait ? 218 : 325}
                  y={isPortrait ? 98 : 91}
                  textAnchor="middle"
                  fontSize={isPortrait ? '13.5' : '9.5'}
                  fontWeight="800"
                  fill="#4338CA"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {isAr
                    ? `فرك العينة: ${Math.round(rubProgress * 100)}%`
                    : `Rubbing smear: ${Math.round(rubProgress * 100)}%`}
                </text>
              </g>
            )}

            {/* Smeared colony mark & purple diffusion */}
            {state.oxidaseSmeared && (
              <g data-testid="oxidase-smear-spot">
                <ellipse
                  cx={smearCx}
                  cy={smearCy}
                  rx={isPortrait ? 40 : 24}
                  ry={isPortrait ? 20 : 12}
                  fill={isolate.colonyFill}
                  opacity={Math.max(0.18, 0.72 - purpleIntensity * 0.55)}
                />
                {purpleIntensity > 0 && (
                  <ellipse
                    data-testid="oxidase-purple-stain"
                    cx={smearCx}
                    cy={smearCy}
                    rx={(24 + purpleIntensity * 16) * (isPortrait ? 1.6 : 1)}
                    ry={(13 + purpleIntensity * 6) * (isPortrait ? 1.6 : 1)}
                    fill="url(#oxiPurpleStain)"
                  />
                )}
              </g>
            )}

            {/* Status text above strip once 10s completes */}
            {timerDone && (
              <text
                x={isPortrait ? 210 : 302}
                y={isPortrait ? 112 : 100}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '14' : '11'}
                fontWeight="800"
                fill={purpleIntensity > 0.5 ? '#4338CA' : '#475569'}
              >
                {purpleIntensity > 0.5
                  ? state.oxidaseFalsePositiveActive
                    ? isAr
                      ? 'لون بنفسجي كاذب (أكسدة حديدية)'
                      : 'False-Positive Purple (Iron)'
                    : isAr
                      ? 'لون بنفسجي نيلي عميق (5–10 ث)'
                      : 'Deep Purple / Indigo (5–10s)'
                  : isAr
                    ? 'شريط أبيض عديم اللون'
                    : 'Colorless Strip (No Change)'}
              </text>
            )}

            <text
              x={isPortrait ? 210 : 302}
              y={isPortrait ? '262' : '224'}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              fontSize={isPortrait ? '15.5' : '11'}
              fontWeight="800"
              fill="#0F172A"
            >
              {isAr ? 'شريط الأوكسيداز (افرك العينة هنا)' : 'Oxidase Filter Strip (Rub Here)'}
            </text>
          </g>

          {/* ==================== 3. AUTO-START DIGITAL 10-SECOND BENCH TIMER ==================== */}
          {isPortrait ? (
            <g>
              <rect
                x="26"
                y="16"
                width="368"
                height="66"
                rx="16"
                fill="#0F172A"
                stroke="#334155"
                strokeWidth="2.2"
              />
              <rect x="38" y="26" width="112" height="46" rx="10" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
              <text
                x="94"
                y="57"
                textAnchor="middle"
                data-testid="biochem-oxidase-timer-readout"
                fontSize="22"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
                fill={
                  timerDone ? '#34D399' : state.oxidaseTimerRunning ? '#38BDF8' : '#E2E8F0'
                }
              >
                {state.oxidaseTimerSec.toFixed(1)}s
              </text>
              <text
                x={isAr ? '272' : '166'}
                y="42"
                textAnchor={isAr ? 'middle' : 'start'}
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
                fontSize="13.5"
                fontWeight="800"
                fill="#CBD5E1"
                fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
              >
                {isAr ? 'مؤقت 10.0 ث التلقائي' : 'AUTO 10.0s TIMER'}
              </text>
              <rect x="166" y="54" width="212" height="10" rx="5" fill="#334155" />
              <rect
                x="166"
                y="54"
                width={(212 * timerPct) / 100}
                height="10"
                rx="5"
                fill={timerDone ? '#10B981' : '#38BDF8'}
              />
            </g>
          ) : (
            <g>
              <ellipse cx="502" cy="194" rx="52" ry="9" fill="#0F172A" opacity="0.12" />
              <rect
                x="448"
                y="84"
                width="108"
                height="104"
                rx="18"
                fill="#0F172A"
                stroke="#334155"
                strokeWidth="2.5"
              />
              <rect x="460" y="100" width="84" height="38" rx="8" fill="#1E293B" stroke="#475569" strokeWidth="1" />
              <text
                x="502"
                y="125"
                textAnchor="middle"
                data-testid="biochem-oxidase-timer-readout"
                className={`font-lab-mono font-extrabold text-[18px] ${
                  timerDone
                    ? 'fill-emerald-400'
                    : state.oxidaseTimerRunning
                      ? 'fill-sky-400'
                      : 'fill-slate-200'
                }`}
              >
                {state.oxidaseTimerSec.toFixed(1)}s
              </text>
              <rect x="462" y="148" width="80" height="8" rx="4" fill="#334155" />
              <rect
                x="462"
                y="148"
                width={(80 * timerPct) / 100}
                height="8"
                rx="4"
                fill={timerDone ? '#10B981' : '#38BDF8'}
              />
              <text
                x="502"
                y="174"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
                className="fill-slate-400 font-lab-mono font-bold text-[8.5px]"
              >
                {isAr ? 'مؤقت 10.0 ث' : 'AUTO 10.0s TIMER'}
              </text>
              <text
                x="502"
                y="224"
                textAnchor="middle"
                className="fill-slate-700 font-extrabold text-[11px]"
              >
                {isAr ? 'مؤقت تلقائي (10 ثوانٍ)' : 'Auto 10s Timer'}
              </text>
            </g>
          )}

          {/* ==================== 4. DRAGGABLE STERILE PLASTIC LOOP ==================== */}
          <g
            data-testid="biochem-oxidase-drag-plastic"
            onPointerDown={(e) => handleLoopDown('plastic-loop', e)}
            onPointerMove={handleLoopMove}
            onPointerUp={handleLoopUp}
            onPointerCancel={handleLoopUp}
            transform={
              activeLoop === 'plastic-loop' && dragPos
                ? isPortrait
                  ? `translate(${dragPos.x - 142}, ${dragPos.y - 5}) rotate(-18 142 5) scale(1.25)`
                  : `translate(${dragPos.x - 114}, ${dragPos.y - 4}) rotate(-18 114 4)`
                : isPortrait
                  ? 'translate(212, 360) scale(1.26)'
                  : 'translate(52, 40)'
            }
            className={
              state.oxidaseSmeared
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing touch-none'
            }
          >
            <rect x="-14" y="-20" width="146" height="46" rx="12" fill="transparent" />
            <rect x="0" y="0" width="96" height="7" rx="3.5" fill="#0284C7" stroke="#0369A1" strokeWidth="1.2" />
            <rect x="8" y="1.5" width="76" height="1.8" rx="0.9" fill="#BAE6FD" opacity="0.7" />
            <line x1="96" y1="3.5" x2="108" y2="3.5" stroke="#0EA5E9" strokeWidth="2.4" />
            <circle cx="114" cy="3.5" r="6" fill="none" stroke="#0EA5E9" strokeWidth="2.2" />
            {plasticHasColony && !state.oxidaseSmeared && (
              <circle cx="114" cy="3.5" r="4" fill={isolate.colonyFill} stroke={isolate.colonyStroke} strokeWidth="0.9" />
            )}
          </g>

          {/* ==================== 5. DRAGGABLE METAL NICHROME WIRE LOOP ==================== */}
          <g
            data-testid="biochem-oxidase-drag-metal"
            onPointerDown={(e) => handleLoopDown('metal-loop', e)}
            onPointerMove={handleLoopMove}
            onPointerUp={handleLoopUp}
            onPointerCancel={handleLoopUp}
            transform={
              activeLoop === 'metal-loop' && dragPos
                ? isPortrait
                  ? `translate(${dragPos.x - 142}, ${dragPos.y - 5}) rotate(-18 142 5) scale(1.25)`
                  : `translate(${dragPos.x - 114}, ${dragPos.y - 4}) rotate(-18 114 4)`
                : isPortrait
                  ? 'translate(212, 482) scale(1.26)'
                  : 'translate(240, 40)'
            }
            className={
              state.oxidaseSmeared
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing touch-none'
            }
          >
            <rect x="-14" y="-20" width="146" height="46" rx="12" fill="transparent" />
            <rect x="0" y="0" width="84" height="7" rx="3.5" fill="#64748B" stroke="#334155" strokeWidth="1.2" />
            <rect x="6" y="1.5" width="68" height="1.6" rx="0.8" fill="#E2E8F0" opacity="0.65" />
            <path d="M84 3.5 L108 3.5" stroke="#94A3B8" strokeWidth="2" />
            <circle cx="114" cy="3.5" r="6" fill="none" stroke="#475569" strokeWidth="2.2" />
            {metalHasColony && !state.oxidaseSmeared && (
              <circle cx="114" cy="3.5" r="4" fill={isolate.colonyFill} stroke={isolate.colonyStroke} strokeWidth="0.9" />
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
          <Hand className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {timerDone
              ? isAr
                ? 'سجّل قراءة شريط TMPD بعد 10 ثوانٍ:'
                : 'Record your 10-second TMPD strip observation:'
              : isAr
                ? 'اسحب العروة البلاستيكية للطبق ثم افركها ذهاباً وإياباً على الشريط حتى 100%'
                : 'Drag Plastic Loop → Petri Dish → Rub back-and-forth on TMPD strip to 100%'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:w-72">
          <button
            type="button"
            data-testid="biochem-oxidase-record-positive"
            disabled={!timerDone}
            onClick={() => onRecord('positive')}
            className={`tactile-btn flex-1 h-10 sm:h-11 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 ${
              !timerDone
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : state.recordedOxidase === 'positive'
                  ? 'bg-indigo-600 border-indigo-800 text-white cursor-pointer'
                  : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-400 text-indigo-900 cursor-pointer'
            }`}
          >
            {state.recordedOxidase === 'positive' && (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isAr ? 'إيجابي (+)' : 'Positive (+)'}</span>
          </button>

          <button
            type="button"
            data-testid="biochem-oxidase-record-negative"
            disabled={!timerDone}
            onClick={() => onRecord('negative')}
            className={`tactile-btn flex-1 h-10 sm:h-11 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 ${
              !timerDone
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : state.recordedOxidase === 'negative'
                  ? 'bg-slate-800 border-slate-950 text-white cursor-pointer'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800 cursor-pointer'
            }`}
          >
            {state.recordedOxidase === 'negative' && (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isAr ? 'سلبي (−)' : 'Negative (−)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

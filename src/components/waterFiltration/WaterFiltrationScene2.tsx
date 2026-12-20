import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Hand,
  Sparkles,
} from 'lucide-react';
import {
  WATER_R2A_INCUBATION_DAYS,
  WATER_R2A_TEMP_RANGE,
  WaterFiltrationState,
  countRemainingBubbles,
} from '../../engine/waterFiltrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import {
  PORTRAIT_BENCH_VB,
  ZoneTransform,
  formatSvgTransform,
  mapLocalRectToRoot,
} from '../../utils/responsiveSvgLayout';

export interface WaterFiltrationScene2Props {
  state: WaterFiltrationState;
  onPickMembrane: () => void;
  onAdvanceRoll: (progress01: number) => void;
  onAbruptDrop: () => void;
  onSmoothBubble: (bubbleId: string) => void;
  onCoverDish: () => void;
  onDropInIncubator: () => void;
  onProceedToCounting: () => void;
  incubating: boolean;
}

const DESKTOP_W = 680;
const DESKTOP_H = 340;

const MANIFOLD_CENTER_DESKTOP = { x: 108, y: 212 };
const MANIFOLD_CENTER_PORTRAIT = { x: 84, y: 440 };
const MANIFOLD_RADIUS = 56;

const R2A_CENTER_DESKTOP = { x: 340, y: 204 };
const R2A_CENTER_PORTRAIT = { x: 112, y: 158 };

const INCUBATOR_CHAMBER_LOCAL = { x: 492, y: 96, width: 162, height: 184 };
const IDENTITY_XF: ZoneTransform = { tx: 0, ty: 0, scale: 1 };
// Top-Right incubator in 420x560 portrait (local x=494..658 -> root x=224..395, local y=74..288 -> root y=36..258)
const INCUBATOR_XF_PORTRAIT: ZoneTransform = { tx: -290, ty: -41, scale: 1.04 };

const LID_HOME_DESKTOP = { x: 340, y: 54 };
const LID_HOME_PORTRAIT = { x: 216, y: 440 };

type ActiveDrag = 'forceps' | 'lid' | 'dish' | null;

/**
 * Scene 2 — Bubble-Free Membrane Transfer onto R2A Agar & 5-Day 30–35 °C Incubation.
 * Zero procedural action buttons.
 */
export function WaterFiltrationScene2({
  state,
  onPickMembrane,
  onAdvanceRoll,
  onAbruptDrop,
  onSmoothBubble,
  onCoverDish,
  onDropInIncubator,
  onProceedToCounting,
  incubating,
}: WaterFiltrationScene2Props) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const manifoldCenter = isPortrait ? MANIFOLD_CENTER_PORTRAIT : MANIFOLD_CENTER_DESKTOP;
  const r2aCenter = isPortrait ? R2A_CENTER_PORTRAIT : R2A_CENTER_DESKTOP;
  const r2aRadius = isPortrait ? 78 : 74;
  const incXf = isPortrait ? INCUBATOR_XF_PORTRAIT : IDENTITY_XF;
  const incubatorRect = mapLocalRectToRoot(INCUBATOR_CHAMBER_LOCAL, incXf);
  const lidHome = isPortrait ? LID_HOME_PORTRAIT : LID_HOME_DESKTOP;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [hoverZone, setHoverZone] = useState<
    'manifold' | 'r2a' | 'incubator' | null
  >(null);

  const pickedDuringDragRef = useRef(false);
  const rollStartXRef = useRef<number | null>(null);
  const rollMaxSpanRef = useRef<number>(0);

  const remainingBubbles = countRemainingBubbles(state);
  const hasMembrane = state.membranePicked || pickedDuringDragRef.current;

  const toSvg = (e: React.PointerEvent) =>
    clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

  // ==================== 1. STERILE FORCEPS: PICK MEMBRANE & ROLL ONTO R2A ====================
  const handleForcepsDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.membranePlacedOnR2A && remainingBubbles === 0) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    labAudio.playGlassClink();
    const pt = toSvg(e);
    pickedDuringDragRef.current = state.membranePicked;
    rollStartXRef.current = null;
    rollMaxSpanRef.current = 0;
    setActiveDrag('forceps');
    setDragPos(pt);
    setHoverZone(null);
  };

  const handleForcepsMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'forceps') return;
    const pt = toSvg(e);
    setDragPos(pt);

    // If smoothing trapped bubbles with forceps drag
    if (state.membranePlacedOnR2A && remainingBubbles > 0) {
      for (const bub of state.trappedBubbles) {
        if (bub.smoothed) continue;
        const bx = r2aCenter.x + bub.x * 54;
        const by = r2aCenter.y + bub.y * 54;
        if (isPointInCircle(pt, bx, by, bub.radius + 12)) {
          labAudio.playSoftPop();
          onSmoothBubble(bub.id);
        }
      }
      return;
    }

    const carrying = state.membranePicked || pickedDuringDragRef.current;

    if (!carrying) {
      const overManifold = isPointInCircle(
        pt,
        manifoldCenter.x,
        manifoldCenter.y,
        MANIFOLD_RADIUS
      );
      setHoverZone(overManifold ? 'manifold' : null);
      if (overManifold) {
        pickedDuringDragRef.current = true;
        onPickMembrane();
      }
      return;
    }

    const overR2A = isPointInCircle(pt, r2aCenter.x, r2aCenter.y, r2aRadius + 10);
    setHoverZone(overR2A ? 'r2a' : null);

    if (overR2A && !state.membranePlacedOnR2A) {
      if (rollStartXRef.current === null) {
        rollStartXRef.current = pt.x;
      }
      const span = Math.abs(pt.x - rollStartXRef.current);
      rollMaxSpanRef.current = Math.max(rollMaxSpanRef.current, span);
      const prog = Math.min(1, rollMaxSpanRef.current / 78);
      if (prog > state.rollProgress) {
        onAdvanceRoll(prog);
      }
      if (prog >= 0.92) {
        labAudio.playPaperFold();
        onAdvanceRoll(1);
        setActiveDrag(null);
        setDragPos(null);
        setHoverZone(null);
      }
    }
  };

  const handleForcepsUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'forceps') return;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    const pt = toSvg(e);
    const carrying = state.membranePicked || pickedDuringDragRef.current;
    const overR2A = isPointInCircle(pt, r2aCenter.x, r2aCenter.y, r2aRadius);
    const span = rollMaxSpanRef.current;

    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);
    rollStartXRef.current = null;
    rollMaxSpanRef.current = 0;

    if (carrying && !state.membranePlacedOnR2A && overR2A && span < 22) {
      onAbruptDrop();
    }
  };

  // ==================== 2. DRAGGABLE STERILE PETRI LID ====================
  const handleLidDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.membranePlacedOnR2A || state.dishCovered) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    setActiveDrag('lid');
    setDragPos(pt);
    setHoverZone(
      isPointInCircle(pt, r2aCenter.x, r2aCenter.y, r2aRadius + 16) ? 'r2a' : null
    );
  };

  const handleLidMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'lid') return;
    const pt = toSvg(e);
    setDragPos(pt);
    setHoverZone(
      isPointInCircle(pt, r2aCenter.x, r2aCenter.y, r2aRadius + 16) ? 'r2a' : null
    );
  };

  const handleLidUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'lid') return;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    const pt = toSvg(e);
    const overR2A = isPointInCircle(pt, r2aCenter.x, r2aCenter.y, r2aRadius + 18);
    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);
    if (overR2A) {
      onCoverDish();
    }
  };

  // ==================== 3. DRAGGABLE COVERED R2A DISH -> INCUBATOR ====================
  const handleDishDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.dishCovered || state.inIncubator) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    setActiveDrag('dish');
    setDragPos(pt);
    setHoverZone(isPointInRect(pt, incubatorRect) ? 'incubator' : null);
  };

  const handleDishMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'dish') return;
    const pt = toSvg(e);
    setDragPos(pt);
    setHoverZone(isPointInRect(pt, incubatorRect) ? 'incubator' : null);
  };

  const handleDishUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'dish') return;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    const pt = toSvg(e);
    const overIncubator = isPointInRect(pt, incubatorRect);
    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);
    if (overIncubator) {
      onDropInIncubator();
    }
  };

  const resetActiveDrag = (
    target?: Element | null,
    pointerId?: number
  ) => {
    if (target && pointerId !== undefined) {
      safeReleasePointerCapture(target, pointerId);
    }
    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);
    rollStartXRef.current = null;
    rollMaxSpanRef.current = 0;
  };

  const promptText = !state.membranePicked
    ? isAr
      ? '1) اسحب الملقط المعقّم فوق قاعدة الترشيح لرفع غشاء 0.45 µm من حافته الخارجية'
      : '1) Drag the Sterile Forceps over the Manifold Base to grip & lift the 0.45 µm membrane'
    : !state.membranePlacedOnR2A
      ? isAr
        ? '2) اسحب الغشاء بالملقط ومرّره بسلاسة أفقياً عبر طبق R2A للدحرجة بدون فقاعات هواء!'
        : '2) Drag the membrane with forceps and sweep smoothly edge-to-edge across the R2A dish!'
      : remainingBubbles > 0
        ? isAr
          ? `تنبيه! انحبست ${remainingBubbles} فقاعات هواء — اسحب الملقط فوقها (أو انقر عليها) لتسويتها`
          : `Warning! ${remainingBubbles} air bubbles trapped — press/sweep each bubble to smooth it out`
        : !state.dishCovered
          ? isAr
            ? '3) اسحب غطاء طبق بتري المعقّم وأنزله فوق طبق R2A لإغلاقه'
            : '3) Drag the sterile Petri lid onto the R2A agar dish to cover it'
          : !state.inIncubator
            ? isAr
              ? `4) اسحب طبق R2A المغطى مباشرة إلى داخل حاضنة ${WATER_R2A_TEMP_RANGE} لبدء حضن 5 أيام تلقائياً`
              : `4) Drag the covered R2A plate directly into the ${WATER_R2A_TEMP_RANGE} Incubator to start 5-day incubation`
            : !state.incubationComplete
              ? isAr
                ? `جاري الحضن المعجّل على وسط R2A — اليوم ${Math.round(state.incubationDay)} من ${WATER_R2A_INCUBATION_DAYS}...`
                : `Accelerated 5-Day R2A Incubation running — Day ${Math.round(state.incubationDay)} of ${WATER_R2A_INCUBATION_DAYS}...`
              : isAr
                ? 'اكتمل حضن 5 أيام على وسط R2A! انتقل الآن لعدّ المستعمرات على الشبكة'
                : '5-Day R2A incubation complete! Proceed to gridded colony counting';

  const incPct = (state.incubationDay / WATER_R2A_INCUBATION_DAYS) * 100;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 px-2 sm:px-6 pb-2 sm:pb-3 pt-1 overflow-hidden">
      {/* Compact Instruction Banner */}
      <div className="shrink-0 flex justify-center">
        <div
          data-testid="water-s2-prompt"
          className={`px-3 py-1.5 rounded-2xl border text-[11px] sm:text-xs font-bold text-center max-w-2xl transition-colors ${
            remainingBubbles > 0
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : state.incubationComplete
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white/90 border-slate-200 text-slate-700'
          }`}
        >
          {promptText}
        </div>
      </div>

      {/* Unified Tactile Transfer & Incubator SVG Bench */}
      <div
        data-tour="water-transfer-stage"
        className="flex-1 min-h-0 flex items-center justify-center relative"
      >
        <div className="w-full max-w-4xl h-full sm:max-h-[445px] rounded-3xl bg-white/90 border border-slate-200/90 shadow-xs flex items-center justify-center relative overflow-hidden px-1.5 sm:px-2 py-1 sm:py-1.5">
          <div className="absolute inset-x-0 bottom-0 h-[18%] bg-gradient-to-t from-sky-100/50 to-transparent pointer-events-none" />

          <svg
            ref={svgRef}
            viewBox={`0 0 ${vbW} ${vbH}`}
            direction="ltr"
            className="w-full h-full max-h-full select-none touch-none"
            role="img"
            aria-label={
              isAr
                ? 'منضدة نقل غشاء 0.45 ميكرومتر على وسط R2A والحاضنة'
                : 'Interactive 0.45 micron Membrane Transfer to R2A Agar and Incubator Bench'
            }
          >
            <defs>
              <linearGradient id="wf2-steel" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="45%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#64748B" />
              </linearGradient>
              <radialGradient id="wf2-r2a-gel" cx="42%" cy="38%" r="65%">
                <stop offset="0%" stopColor="#FEFCE8" />
                <stop offset="68%" stopColor="#FEF08A" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#FDE047" stopOpacity="0.58" />
              </radialGradient>
              <clipPath id="wf2-roll-clip">
                <rect
                  x={r2aCenter.x - 58}
                  y={r2aCenter.y - 58}
                  width={
                    state.membranePlacedOnR2A
                      ? 116
                      : Math.max(0, state.rollProgress * 116)
                  }
                  height="116"
                />
              </clipPath>
            </defs>

            {/* Bench Surface / Portrait 2-Zone Backdrop */}
            {isPortrait ? (
              <>
                <rect x="14" y="294" width="392" height="8" rx="4" fill="#CBD5E1" opacity="0.68" />
                <rect
                  x="12"
                  y="318"
                  width="396"
                  height="232"
                  rx="20"
                  fill="#F8FAFC"
                  stroke="#CBD5E1"
                  strokeWidth="1.6"
                />
                <text
                  x="210"
                  y="344"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize="14.5"
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {isAr ? 'قاعدة الغشاء والغطاء والملقط المعقّم' : 'Manifold Filter, Lid & Sterile Forceps'}
                </text>
                {/* Forceps Rest Card (Bottom-Right) */}
                <rect
                  x="284"
                  y="366"
                  width="112"
                  height="136"
                  rx="16"
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="1.8"
                />
                <text
                  x="340"
                  y="526"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize="14"
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {isAr ? 'ملقط مسطّح' : 'Forceps'}
                </text>
              </>
            ) : (
              <>
                <rect x="18" y="302" width="644" height="10" rx="5" fill="#CBD5E1" opacity="0.6" />
                {/* Forceps Sterile Rest Tray (Top-Left) */}
                <rect
                  x="28"
                  y="18"
                  width="160"
                  height="68"
                  rx="14"
                  fill="#F8FAFC"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                <text
                  x="108"
                  y="33"
                  textAnchor="middle"
                  className="fill-slate-500 font-extrabold text-[8.5px]"
                >
                  {isAr ? 'ملقط مسطّح معقّم (اسحب)' : 'STERILE FLAT-TIP FORCEPS (DRAG)'}
                </text>
              </>
            )}

            {/* ==================== 1. OPEN MANIFOLD BASE WITH 0.45 µm MEMBRANE ==================== */}
            <g data-testid="water-s2-manifold">
              <ellipse
                cx={manifoldCenter.x}
                cy={manifoldCenter.y + 56}
                rx="54"
                ry="9"
                fill="#0F172A"
                opacity="0.11"
              />
              {activeDrag === 'forceps' && !hasMembrane && (
                <circle
                  cx={manifoldCenter.x}
                  cy={manifoldCenter.y}
                  r="58"
                  fill={hoverZone === 'manifold' ? 'rgba(14, 165, 233, 0.14)' : 'none'}
                  stroke="#0284C7"
                  strokeWidth={hoverZone === 'manifold' ? '3.4' : '2.4'}
                  strokeDasharray="6 4"
                  className="animate-pulse"
                />
              )}
              <circle
                cx={manifoldCenter.x}
                cy={manifoldCenter.y}
                r="52"
                fill="url(#wf2-steel)"
                stroke="#64748B"
                strokeWidth="2.5"
              />
              <circle
                cx={manifoldCenter.x}
                cy={manifoldCenter.y}
                r="39"
                fill="#CBD5E1"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />

              {!hasMembrane ? (
                <g data-testid="water-s2-manifold-membrane">
                  <circle
                    cx={manifoldCenter.x}
                    cy={manifoldCenter.y}
                    r="37"
                    fill="#FFFFFF"
                    stroke="#0EA5E9"
                    strokeWidth="2.2"
                  />
                  {[-24, -12, 0, 12, 24].map((o) => (
                    <React.Fragment key={o}>
                      <line
                        x1={manifoldCenter.x + o}
                        y1={manifoldCenter.y - 31}
                        x2={manifoldCenter.x + o}
                        y2={manifoldCenter.y + 31}
                        stroke="#CBD5E1"
                        strokeWidth="1"
                      />
                      <line
                        x1={manifoldCenter.x - 31}
                        y1={manifoldCenter.y + o}
                        x2={manifoldCenter.x + 31}
                        y2={manifoldCenter.y + o}
                        stroke="#CBD5E1"
                        strokeWidth="1"
                      />
                    </React.Fragment>
                  ))}
                </g>
              ) : (
                <text
                  x={manifoldCenter.x}
                  y={manifoldCenter.y + 5}
                  textAnchor="middle"
                  fontSize={isPortrait ? '13.5' : '10'}
                  fontWeight="800"
                  fill="#334155"
                >
                  {isAr ? 'تم الرفع ✓' : 'Lifted ✓'}
                </text>
              )}

              <text
                x={manifoldCenter.x}
                y={isPortrait ? '526' : '292'}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '14' : '10.5'}
                fontWeight="800"
                fill="#0F172A"
              >
                {isPortrait
                  ? isAr
                    ? 'غشاء 0.45 µm'
                    : '0.45 µm Filter'
                  : isAr
                    ? 'قاعدة الترشيح (0.45 µm)'
                    : 'Manifold Base (0.45 µm)'}
              </text>
            </g>

            {/* ==================== 2. 30–35 °C INCUBATOR CHAMBER ==================== */}
            <g data-testid="water-s2-incubator" transform={formatSvgTransform(incXf)}>
              <rect
                x="494"
                y="74"
                width="164"
                height="214"
                rx="20"
                fill={
                  state.incubationComplete
                    ? '#ECFDF5'
                    : state.inIncubator
                      ? '#F0F9FF'
                      : '#F8FAFC'
                }
                stroke={
                  activeDrag === 'dish' && hoverZone === 'incubator'
                    ? '#0284C7'
                    : state.incubationComplete
                      ? '#10B981'
                      : state.inIncubator
                        ? '#38BDF8'
                        : '#CBD5E1'
                }
                strokeWidth={activeDrag === 'dish' && hoverZone === 'incubator' ? '3.5' : '2.4'}
              />

              {activeDrag === 'dish' && !state.inIncubator && (
                <rect
                  x="506"
                  y="142"
                  width="140"
                  height="98"
                  rx="14"
                  fill={
                    hoverZone === 'incubator'
                      ? 'rgba(14, 165, 233, 0.16)'
                      : 'rgba(14, 165, 233, 0.05)'
                  }
                  stroke="#0284C7"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  className="animate-pulse"
                />
              )}

              {/* Digital Temp & Day Readout */}
              <rect x="508" y="88" width="136" height="40" rx="10" fill="#0F172A" />
              <text
                x="544"
                y="113"
                textAnchor="middle"
                fontSize={isPortrait ? '14' : '12'}
                fontWeight="800"
                fill="#FCD34D"
                fontFamily="JetBrains Mono, monospace"
              >
                32.5°C
              </text>
              <text
                x="612"
                y="113"
                textAnchor="middle"
                data-testid="water-s2-day-readout"
                fontSize={isPortrait ? '14' : '12'}
                fontWeight="800"
                fill="#7DD3FC"
                fontFamily="JetBrains Mono, monospace"
              >
                D{Math.round(state.incubationDay)}/{WATER_R2A_INCUBATION_DAYS}
              </text>

              {/* Chamber Glass Window */}
              <rect
                x="510"
                y="142"
                width="132"
                height="96"
                rx="12"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.6"
              />
              <line x1="520" y1="212" x2="632" y2="212" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />

              {state.inIncubator ? (
                <g data-testid="water-s2-dish-in-incubator">
                  <ellipse cx="576" cy="204" rx="34" ry="9" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1.6" />
                  <ellipse cx="576" cy="200" rx="36" ry="8" fill="#E0F2FE" fillOpacity="0.65" stroke="#38BDF8" strokeWidth="1.4" />
                  <text
                    x="576"
                    y="174"
                    textAnchor="middle"
                    fontSize={isPortrait ? '12.5' : '10'}
                    fontWeight="800"
                    fill={state.incubationComplete ? '#047857' : '#0369A1'}
                  >
                    {state.incubationComplete
                      ? isAr
                        ? 'اكتمل 5 أيام ✓'
                        : '5 Days Done ✓'
                      : incubating
                        ? isAr
                          ? 'جاري الحضن...'
                          : 'Incubating...'
                        : isAr
                          ? 'بالداخل'
                          : 'Loaded'}
                  </text>
                </g>
              ) : (
                <text
                  x="576"
                  y="190"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize={isPortrait ? '12.5' : '10'}
                  fontWeight="700"
                  fill="#64748B"
                >
                  {isAr ? 'اسحب الطبق هنا' : 'Drop Dish Here'}
                </text>
              )}

              {/* 5-Day Progress Bar */}
              <rect x="512" y="250" width="128" height="9" rx="4.5" fill="#E2E8F0" />
              <rect
                x="512"
                y="250"
                width={(128 * incPct) / 100}
                height="9"
                rx="4.5"
                fill={state.incubationComplete ? '#10B981' : '#0EA5E9'}
              />
              <text
                x="576"
                y="278"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '12.5' : '9.5'}
                fontWeight="800"
                fill="#0F172A"
              >
                {isPortrait
                  ? isAr
                    ? 'حاضنة 32.5 °C'
                    : 'R2A Incubator'
                  : isAr
                    ? `حاضنة وسط R2A (${WATER_R2A_TEMP_RANGE})`
                    : `R2A Incubator (${WATER_R2A_TEMP_RANGE})`}
              </text>
            </g>

            {/* ==================== 3. R2A AGAR PETRI DISH (DRAGGABLE ONCE COVERED) ==================== */}
            {!state.inIncubator && (
              <g
                data-testid="water-s2-r2a-dish"
                onPointerDown={handleDishDown}
                onPointerMove={handleDishMove}
                onPointerUp={handleDishUp}
                onPointerCancel={(e) => resetActiveDrag(e.currentTarget, e.pointerId)}
                onLostPointerCapture={() => resetActiveDrag()}
                transform={
                  activeDrag === 'dish' && dragPos
                    ? `translate(${dragPos.x - r2aCenter.x}, ${dragPos.y - r2aCenter.y})`
                    : undefined
                }
                className={
                  state.dishCovered
                    ? 'cursor-grab active:cursor-grabbing touch-none'
                    : 'cursor-default'
                }
              >
                {activeDrag !== 'dish' && (
                  <ellipse
                    cx={r2aCenter.x}
                    cy={r2aCenter.y + 78}
                    rx="74"
                    ry="11"
                    fill="#0F172A"
                    opacity="0.12"
                  />
                )}

                {((activeDrag === 'forceps' && hasMembrane && !state.membranePlacedOnR2A) ||
                  (activeDrag === 'lid' && state.membranePlacedOnR2A && !state.dishCovered)) && (
                  <circle
                    cx={r2aCenter.x}
                    cy={r2aCenter.y}
                    r="82"
                    fill={hoverZone === 'r2a' ? 'rgba(14, 165, 233, 0.12)' : 'none'}
                    stroke="#0284C7"
                    strokeWidth={hoverZone === 'r2a' ? '3.5' : '2.4'}
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                )}

                <circle
                  cx={r2aCenter.x}
                  cy={r2aCenter.y}
                  r="74"
                  fill="#F1F5F9"
                  stroke={state.dishCovered ? '#0EA5E9' : '#94A3B8'}
                  strokeWidth="2.8"
                />
                <circle
                  cx={r2aCenter.x}
                  cy={r2aCenter.y}
                  r="66"
                  fill="url(#wf2-r2a-gel)"
                  stroke="#EAB308"
                  strokeWidth="1.5"
                />

                {(state.rollProgress > 0 || state.membranePlacedOnR2A) && (
                  <g clipPath="url(#wf2-roll-clip)" data-testid="water-s2-rolled-membrane">
                    <circle
                      cx={r2aCenter.x}
                      cy={r2aCenter.y}
                      r="56"
                      fill="#FFFFFF"
                      stroke="#0EA5E9"
                      strokeWidth="2"
                    />
                    {[-36, -24, -12, 0, 12, 24, 36].map((o) => (
                      <React.Fragment key={o}>
                        <line
                          x1={r2aCenter.x + o}
                          y1={r2aCenter.y - 49}
                          x2={r2aCenter.x + o}
                          y2={r2aCenter.y + 49}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          opacity="0.65"
                        />
                        <line
                          x1={r2aCenter.x - 49}
                          y1={r2aCenter.y + o}
                          x2={r2aCenter.x + 49}
                          y2={r2aCenter.y + o}
                          stroke="#94A3B8"
                          strokeWidth="1"
                          opacity="0.65"
                        />
                      </React.Fragment>
                    ))}
                  </g>
                )}

                {/* Trapped Air Bubbles */}
                {state.membranePlacedOnR2A &&
                  state.trappedBubbles
                    .filter((b) => !b.smoothed)
                    .map((bub) => {
                      const bx = r2aCenter.x + bub.x * 54;
                      const by = r2aCenter.y + bub.y * 54;
                      return (
                        <g
                          key={bub.id}
                          data-testid={`water-bubble-${bub.id}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            labAudio.playSoftPop();
                            onSmoothBubble(bub.id);
                          }}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={bx}
                            cy={by}
                            r={bub.radius}
                            fill="rgba(56, 189, 248, 0.45)"
                            stroke="#E11D48"
                            strokeWidth="2.2"
                          />
                          <circle cx={bx - 3} cy={by - 3} r="3" fill="#FFFFFF" opacity="0.85" />
                        </g>
                      );
                    })}

                {/* Translucent Covered Sterile Lid Overlay */}
                {state.dishCovered && (
                  <g>
                    <circle
                      cx={r2aCenter.x}
                      cy={r2aCenter.y}
                      r="76"
                      fill="rgba(224, 242, 254, 0.28)"
                      stroke="#38BDF8"
                      strokeWidth="2.5"
                    />
                    <path
                      d={`M ${r2aCenter.x - 46} ${r2aCenter.y - 36} A 58 58 0 0 1 ${r2aCenter.x + 34} ${r2aCenter.y - 48}`}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      opacity="0.85"
                    />
                    <rect
                      x={r2aCenter.x - 58}
                      y={r2aCenter.y + 30}
                      width="116"
                      height="24"
                      rx="12"
                      fill="#0F172A"
                      opacity="0.88"
                    />
                    <text
                      x={r2aCenter.x}
                      y={r2aCenter.y + 46}
                      textAnchor="middle"
                      fontSize={isPortrait ? '12.5' : '9'}
                      fontWeight="800"
                      fill="#FFFFFF"
                    >
                      {isAr ? 'اسحب للحاضنة →' : 'Drag to Incubator →'}
                    </text>
                  </g>
                )}

                {/* Rolling % Indicator while sweeping across R2A */}
                {activeDrag === 'forceps' &&
                  hasMembrane &&
                  !state.membranePlacedOnR2A &&
                  state.rollProgress > 0 && (
                    <g>
                      <rect
                        x={r2aCenter.x - 62}
                        y={r2aCenter.y - 104}
                        width="124"
                        height="24"
                        rx="12"
                        fill="#0284C7"
                      />
                      <text
                        x={r2aCenter.x}
                        y={r2aCenter.y - 88}
                        textAnchor="middle"
                        fontSize={isPortrait ? '13' : '9.5'}
                        fontWeight="800"
                        fill="#FFFFFF"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {isAr
                          ? `دحرجة ${Math.round(state.rollProgress * 100)}%`
                          : `Roll ${Math.round(state.rollProgress * 100)}%`}
                      </text>
                    </g>
                  )}

                {activeDrag !== 'dish' && (
                  <text
                    x={r2aCenter.x}
                    y={isPortrait ? '270' : '294'}
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    fontSize={isPortrait ? '15.5' : '11'}
                    fontWeight="800"
                    fill="#0C4A6E"
                  >
                    {isPortrait
                      ? isAr
                        ? 'طبق R2A Agar'
                        : 'R2A Agar Dish'
                      : isAr
                        ? 'طبق وسط R2A Agar (منخفض المغذيات)'
                        : 'R2A Agar Petri Dish (Low-Nutrient)'}
                  </text>
                )}
              </g>
            )}

            {/* ==================== 4. DRAGGABLE STERILE PETRI LID ==================== */}
            {!state.dishCovered && (
              <g
                data-testid="water-s2-lid"
                onPointerDown={handleLidDown}
                onPointerMove={handleLidMove}
                onPointerUp={handleLidUp}
                onPointerCancel={(e) => resetActiveDrag(e.currentTarget, e.pointerId)}
                onLostPointerCapture={() => resetActiveDrag()}
                transform={
                  activeDrag === 'lid' && dragPos
                    ? `translate(${dragPos.x - lidHome.x}, ${dragPos.y - lidHome.y})`
                    : undefined
                }
                className={
                  state.membranePlacedOnR2A
                    ? 'cursor-grab active:cursor-grabbing touch-none'
                    : 'opacity-55 cursor-default'
                }
              >
                <rect
                  x={lidHome.x - 68}
                  y={lidHome.y - 44}
                  width="136"
                  height="88"
                  rx="16"
                  fill="transparent"
                />
                <ellipse
                  cx={lidHome.x}
                  cy={lidHome.y}
                  rx={isPortrait ? 54 : 64}
                  ry={isPortrait ? 28 : 22}
                  fill="rgba(224, 242, 254, 0.78)"
                  stroke={state.membranePlacedOnR2A ? '#0284C7' : '#94A3B8'}
                  strokeWidth="2.4"
                />
                <path
                  d={`M ${lidHome.x - 38} ${lidHome.y - 10} A 44 16 0 0 1 ${lidHome.x + 28} ${lidHome.y - 14}`}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.9"
                />
                {activeDrag !== 'lid' && (
                  <text
                    x={lidHome.x}
                    y={isPortrait ? '526' : lidHome.y + 4}
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    fontSize={isPortrait ? '14' : '9.5'}
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    {isPortrait
                      ? isAr
                        ? 'غطاء معقّم'
                        : 'Sterile Lid'
                      : isAr
                        ? 'غطاء معقّم (اسحب للطبق)'
                        : 'Sterile Lid (Drag to Dish)'}
                  </text>
                )}
              </g>
            )}

            {/* ==================== 5. DRAGGABLE STERILE FLAT-TIP FORCEPS ==================== */}
            <g
              data-testid="water-s2-forceps"
              onPointerDown={handleForcepsDown}
              onPointerMove={handleForcepsMove}
              onPointerUp={handleForcepsUp}
              onPointerCancel={(e) => resetActiveDrag(e.currentTarget, e.pointerId)}
              onLostPointerCapture={() => resetActiveDrag()}
              transform={
                activeDrag === 'forceps' && dragPos
                  ? isPortrait
                    ? `translate(${dragPos.x - 22}, ${dragPos.y - 68}) rotate(-18 22 68) scale(1.22)`
                    : `translate(${dragPos.x - 18}, ${dragPos.y - 56}) rotate(-18 18 56)`
                  : isPortrait
                    ? 'translate(316, 386) scale(1.42)'
                    : 'translate(90, 38) rotate(82 18 26)'
              }
              className={
                state.membranePlacedOnR2A && remainingBubbles === 0
                  ? 'opacity-45 cursor-default'
                  : 'cursor-grab active:cursor-grabbing touch-none'
              }
            >
              <rect x="-18" y="-12" width="72" height="86" rx="14" fill="transparent" />
              <path
                d="M 16 0 L 6 54 L 12 60 L 18 14 L 24 60 L 30 54 L 20 0 Z"
                fill="url(#wf2-steel)"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <rect x="7" y="54" width="6" height="6" rx="1.5" fill="#94A3B8" stroke="#334155" strokeWidth="1" />
              <rect x="23" y="54" width="6" height="6" rx="1.5" fill="#94A3B8" stroke="#334155" strokeWidth="1" />

              {activeDrag === 'forceps' && hasMembrane && !state.membranePlacedOnR2A && (
                <g transform="translate(18, 60)">
                  <ellipse cx="0" cy="0" rx="34" ry="15" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="1.8" />
                  <line x1="-22" y1="-8" x2="-22" y2="8" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="-8" y1="-13" x2="-8" y2="13" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="8" y1="-13" x2="8" y2="13" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="22" y1="-8" x2="22" y2="8" stroke="#94A3B8" strokeWidth="0.9" />
                </g>
              )}
            </g>
          </svg>
        </div>
      </div>

      {/* Bottom Status & Navigation Strip */}
      <div className="shrink-0 max-w-4xl w-full mx-auto bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-2 sm:px-3 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold min-w-0 flex-1">
          {remainingBubbles > 0 ? (
            <>
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
              <span className="text-rose-700 truncate">
                {isAr
                  ? `${remainingBubbles} فقاعات محبوسة تحت الغشاء — مرّر الملقط فوقها لتسويتها`
                  : `${remainingBubbles} trapped air bubbles — press or sweep forceps over each bubble`}
              </span>
            </>
          ) : state.membranePlacedOnR2A && !state.incubationComplete ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span className="text-slate-700 truncate">
                {state.inIncubator
                  ? isAr
                    ? `الحاضنة تعمل تلقائياً (${WATER_R2A_TEMP_RANGE}) — اليوم ${Math.round(state.incubationDay)} / ${WATER_R2A_INCUBATION_DAYS}`
                    : `Incubator running automatically (${WATER_R2A_TEMP_RANGE}) — Day ${Math.round(state.incubationDay)} / ${WATER_R2A_INCUBATION_DAYS}`
                  : !state.dishCovered
                    ? isAr
                      ? 'ملامسة خالية من الفقاعات ✓ — اسحب الغطاء المعقّم فوق طبق R2A'
                      : 'Bubble-free R2A contact ✓ — drag the Sterile Lid onto the dish'
                    : isAr
                      ? 'الطبق مغطّى ✓ — اسحبه مباشرة إلى داخل الحاضنة لبدء الحضن تلقائياً'
                      : 'Dish covered ✓ — drag it straight into the Incubator chamber'}
              </span>
            </>
          ) : (
            <>
              <Hand className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
              <span className="text-slate-600 truncate">
                {isAr
                  ? 'بالسحب المباشر: ملقط ← رفع الغشاء ← دحرجة أفقية على R2A ← غطاء ← سحب للحاضنة'
                  : 'Direct drag bench: Forceps → Lift Membrane → Roll Across R2A → Lid → Drop in Incubator'}
              </span>
            </>
          )}
        </div>

        {state.incubationComplete && (
          <button
            type="button"
            data-testid="water-to-scene3-btn"
            onClick={onProceedToCounting}
            className="h-10 sm:h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'المرحلة 3: عدّ المستعمرات' : 'Stage 3: Count Colonies'}</span>
            <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

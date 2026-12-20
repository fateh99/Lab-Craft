import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Hand,
  LockOpen,
  Power,
} from 'lucide-react';
import {
  WATER_SAMPLE_VOLUME_ML,
  WaterFiltrationState,
} from '../../engine/waterFiltrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  distance2D,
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
  mapLocalPointToRoot,
  mapLocalRectToRoot,
} from '../../utils/responsiveSvgLayout';

export interface WaterFiltrationScene1Props {
  state: WaterFiltrationState;
  onBareHandTouch: () => void;
  onPlaceMembrane: (centered: boolean) => void;
  onAssembleFunnel: () => void;
  onPourDelta: (deltaMl: number) => void;
  onTogglePump: () => void;
  onUnlockFunnel: () => void;
  onProceedToTransfer: () => void;
}

const DESKTOP_W = 680;
const DESKTOP_H = 360;

// Desktop local interactive target geometry
const PACK_RECT_DESKTOP = { x: 18, y: 34, width: 90, height: 80 };
const PACK_RECT_PORTRAIT = { x: 18, y: 356, width: 126, height: 140 };
const MANIFOLD_SEAT_LOCAL = { x: 340, y: 178 };
const FUNNEL_SNAP_LOCAL = { x: 260, y: 36, width: 160, height: 174 };
const FUNNEL_POUR_LOCAL = { x: 256, y: 12, width: 170, height: 130 };

const IDENTITY_XF: ZoneTransform = { tx: 0, ty: 0, scale: 1 };
// Top-Left hero manifold in 420x560 portrait (local x=262..418 -> root x=56..196, local y=34..322 -> root y=42..300)
const MANIFOLD_XF_PORTRAIT: ZoneTransform = { tx: -178, ty: 12, scale: 0.89 };

type ActiveDrag =
  | 'forceps'
  | 'funnel-install'
  | 'funnel-remove'
  | 'bottle'
  | null;

/**
 * Scene 1 — Sterile Membrane Assembly & Vacuum Filtration of 100 mL WFI (USP <1231>).
 * Zero procedural action buttons:
 * 1. Drag Sterile Forceps over Membrane Pack -> pick 0.45 µm filter -> seat centered on Manifold Base.
 *    (Touching pack without forceps or dropping off-center logs aseptic contamination warning.)
 * 2. Drag Sterile Filtration Funnel down onto Manifold Base until it magnetically snaps/locks.
 * 3. Drag 100 mL WFI Bottle over funnel top & hold/tilt to physically pour 0 -> 100 mL.
 * 4. Flip physical Vacuum Pump Switch ON -> filter dry -> flip OFF -> drag Funnel upward off manifold.
 */
export function WaterFiltrationScene1({
  state,
  onBareHandTouch,
  onPlaceMembrane,
  onAssembleFunnel,
  onPourDelta,
  onTogglePump,
  onUnlockFunnel,
  onProceedToTransfer,
}: WaterFiltrationScene1Props) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const manifoldXf = isPortrait ? MANIFOLD_XF_PORTRAIT : IDENTITY_XF;
  const packRect = isPortrait ? PACK_RECT_PORTRAIT : PACK_RECT_DESKTOP;
  const manifoldSeat = mapLocalPointToRoot(MANIFOLD_SEAT_LOCAL, manifoldXf);
  const funnelSnapRect = mapLocalRectToRoot(FUNNEL_SNAP_LOCAL, manifoldXf);
  const funnelPourZone = mapLocalRectToRoot(FUNNEL_POUR_LOCAL, manifoldXf);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [holdingFilter, setHoldingFilter] = useState(false);
  const [hoverTarget, setHoverTarget] = useState<
    'pack' | 'manifold' | 'funnel-seat' | 'pour' | null
  >(null);
  const [pouringActive, setPouringActive] = useState(false);
  const [clampShake, setClampShake] = useState(false);
  const [removeDragDy, setRemoveDragDy] = useState(0);

  const removeStartYRef = useRef<number>(0);
  const pourRafRef = useRef<number | null>(null);
  const lastPourTimeRef = useRef<number>(0);
  const pouredMlRef = useRef(state.pouredVolumeMl);
  pouredMlRef.current = state.pouredVolumeMl;

  // Smooth liquid level currently visible inside the graduated funnel (0..100 mL)
  const funnelVolumeMl = Math.max(
    0,
    Math.min(WATER_SAMPLE_VOLUME_ML, state.pouredVolumeMl - state.filteredVolumeMl)
  );
  const funnelFillRatio = funnelVolumeMl / WATER_SAMPLE_VOLUME_ML;
  const filtrateRatio = state.filteredVolumeMl / WATER_SAMPLE_VOLUME_ML;
  const bottleRemainRatio = Math.max(
    0,
    (WATER_SAMPLE_VOLUME_ML - state.pouredVolumeMl) / WATER_SAMPLE_VOLUME_ML
  );

  // Continuous pour animation & audio loop while holding the WFI bottle over the funnel mouth
  useEffect(() => {
    if (!pouringActive || state.samplePoured) {
      labAudio.stopPourLoop();
      if (pourRafRef.current !== null) {
        cancelAnimationFrame(pourRafRef.current);
        pourRafRef.current = null;
      }
      if (state.samplePoured && pouringActive) {
        setPouringActive(false);
        setActiveDrag(null);
        setDragPos(null);
        setHoverTarget(null);
      }
      return;
    }

    labAudio.startPourLoop(pouredMlRef.current / WATER_SAMPLE_VOLUME_ML);
    lastPourTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastPourTimeRef.current) / 1000);
      lastPourTimeRef.current = now;
      onPourDelta(dtSec * 66); // ~1.5s smooth 0 -> 100 mL pour
      labAudio.updatePourPitch(pouredMlRef.current / WATER_SAMPLE_VOLUME_ML);
      pourRafRef.current = requestAnimationFrame(tick);
    };
    pourRafRef.current = requestAnimationFrame(tick);

    return () => {
      labAudio.stopPourLoop();
      if (pourRafRef.current !== null) {
        cancelAnimationFrame(pourRafRef.current);
        pourRafRef.current = null;
      }
    };
  }, [pouringActive, state.samplePoured, onPourDelta]);

  const toSvg = (e: React.PointerEvent) =>
    clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

  // ==================== 1. STERILE FORCEPS & MEMBRANE PLACEMENT ====================
  const handleForcepsDown = (e: React.PointerEvent<SVGGElement>) => {
    if (state.membranePlacedOnManifold) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    labAudio.playGlassClink();
    const pt = toSvg(e);
    setActiveDrag('forceps');
    setDragPos(pt);
    setHoverTarget(null);
  };

  const handleForcepsMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'forceps') return;
    const pt = toSvg(e);
    setDragPos(pt);

    if (!holdingFilter) {
      const overPack = isPointInRect(pt, packRect);
      setHoverTarget(overPack ? 'pack' : null);
      if (overPack) {
        setHoldingFilter(true);
        labAudio.playSoftPop();
      }
      return;
    }

    const distToSeat = distance2D(pt, manifoldSeat);
    setHoverTarget(distToSeat <= (isPortrait ? 48 : 44) ? 'manifold' : null);
  };

  const handleForcepsUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'forceps') return;
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    const pt = toSvg(e);
    const hadFilter = holdingFilter;
    setActiveDrag(null);
    setDragPos(null);
    setHoverTarget(null);
    setHoldingFilter(false);

    if (hadFilter && !state.membranePlacedOnManifold) {
      const dist = distance2D(pt, manifoldSeat);
      if (dist <= (isPortrait ? 48 : 44)) {
        onPlaceMembrane(true);
      } else if (dist <= 92) {
        // Dropped onto manifold rim off-center -> aseptic warning!
        onPlaceMembrane(false);
      }
    }
  };

  // ==================== 2. STERILE FILTRATION FUNNEL INSTALL / REMOVE ====================
  const handleFunnelDown = (e: React.PointerEvent<SVGGElement>) => {
    // Case A: Installing funnel from stand onto manifold base
    if (!state.funnelAssembled) {
      e.preventDefault();
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      labAudio.playClick();
      const pt = toSvg(e);
      setActiveDrag('funnel-install');
      setDragPos(pt);
      setHoverTarget(isPointInRect(pt, funnelSnapRect) ? 'funnel-seat' : null);
      return;
    }

    // Case B: Removing funnel upward after 100 mL filtration is complete
    if (state.sampleFiltered && !state.funnelClampOpen) {
      e.preventDefault();
      safeSetPointerCapture(e.currentTarget, e.pointerId);
      const pt = toSvg(e);
      removeStartYRef.current = pt.y;
      setRemoveDragDy(0);
      setActiveDrag('funnel-remove');
      setDragPos(pt);
    }
  };

  const handleFunnelMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag === 'funnel-install') {
      const pt = toSvg(e);
      setDragPos(pt);
      setHoverTarget(isPointInRect(pt, funnelSnapRect) ? 'funnel-seat' : null);
      return;
    }
    if (activeDrag === 'funnel-remove') {
      const pt = toSvg(e);
      const dy = Math.max(-52, Math.min(8, pt.y - removeStartYRef.current));
      setRemoveDragDy(dy);

      if (dy <= -26) {
        if (state.vacuumPumpOn) {
          setClampShake(true);
          window.setTimeout(() => setClampShake(false), 520);
          setRemoveDragDy(0);
          setActiveDrag(null);
          setDragPos(null);
          onUnlockFunnel();
        } else {
          setRemoveDragDy(0);
          setActiveDrag(null);
          setDragPos(null);
          onUnlockFunnel();
        }
      }
    }
  };

  const handleFunnelUp = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag === 'funnel-install') {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
      const pt = toSvg(e);
      const overSeat = isPointInRect(pt, funnelSnapRect);
      setActiveDrag(null);
      setDragPos(null);
      setHoverTarget(null);
      if (overSeat) {
        onAssembleFunnel();
      }
      return;
    }
    if (activeDrag === 'funnel-remove') {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
      setRemoveDragDy(0);
      setActiveDrag(null);
      setDragPos(null);
    }
  };

  // ==================== 3. DRAGGABLE 100 mL WFI SAMPLE BOTTLE ====================
  const handleBottleDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!state.funnelAssembled || state.samplePoured) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    setActiveDrag('bottle');
    setDragPos(pt);
    const overPour = isPointInRect(pt, funnelPourZone);
    setHoverTarget(overPour ? 'pour' : null);
    setPouringActive(overPour);
  };

  const handleBottleMove = (e: React.PointerEvent<SVGGElement>) => {
    if (activeDrag !== 'bottle') return;
    const pt = toSvg(e);
    setDragPos(pt);
    const overPour = isPointInRect(pt, funnelPourZone);
    setHoverTarget(overPour ? 'pour' : null);
    setPouringActive(overPour && !state.samplePoured);
  };

  const handleBottleUp = (e?: React.PointerEvent<SVGGElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    if (activeDrag !== 'bottle') return;
    setPouringActive(false);
    setActiveDrag(null);
    setDragPos(null);
    setHoverTarget(null);
  };

  const vacuumKpa = state.vacuumPumpOn ? (state.sampleFiltered ? -72 : -62) : 0;

  const promptText = !state.membranePlacedOnManifold
    ? isAr
      ? '1) اسحب الملقط المعقّم إلى عبوة أغشية 0.45 µm لالتقاط غشاء وتثبيته بدقة في مركز قاعدة الترشيح'
      : '1) Drag the Sterile Forceps to the 0.45 µm filter pack, then center-seat the membrane on the manifold base'
    : !state.funnelAssembled
      ? isAr
        ? '2) اسحب القمع الزجاجي المعقّم وأنزله فوق الغشاء حتى يثبت تلقائياً'
        : '2) Drag the Sterile Filtration Funnel downward onto the manifold base until it locks over the membrane'
      : !state.samplePoured
        ? isAr
          ? '3) اسحب قارورة مياه الحقن (100 mL WFI) فوق فوهة القمع وأمسكها مائلة لسكب كامل الحجم'
          : '3) Drag the 100 mL WFI bottle over the funnel mouth and hold to pour 0 → 100 mL'
        : !state.sampleFiltered
          ? state.vacuumPumpOn
            ? isAr
              ? 'جاري سحب 100 mL عبر غشاء 0.45 µm تحت التفريغ...'
              : 'Filtering 100 mL through the 0.45 µm gridded membrane under vacuum...'
            : isAr
              ? '4) شغّل مفتاح مضخة التفريغ (ON) لسحب العينة عبر الغشاء'
              : '4) Flip the Vacuum Pump switch ON to draw the 100 mL sample through the membrane'
          : state.vacuumPumpOn
            ? isAr
              ? '5) حرج: أطفئ مفتاح مضخة التفريغ (OFF) أولاً قبل سحب القمع للأعلى!'
              : '5) Critical: Flip the Vacuum Pump switch OFF before dragging the funnel upward!'
            : !state.funnelClampOpen
              ? isAr
                ? '6) أمسك القمع الزجاجي واسحبه للأعلى لتحرير غشاء 0.45 µm الشبكي'
                : '6) Grab the glass filtration funnel and drag it upward to unlock & expose the membrane'
              : isAr
                ? 'اكتمل الترشيح والتحرير بأمان! انتقل للمرحلة 2 لنقل الغشاء على وسط R2A'
                : 'Filtration & safe release complete! Proceed to Stage 2 for bubble-free R2A transfer';

  const funnelTransform = (() => {
    if (activeDrag === 'funnel-install' && dragPos) {
      const s = manifoldXf.scale;
      return `translate(${dragPos.x - 340 * s}, ${dragPos.y - 108 * s}) scale(${s})`;
    }
    if (!state.funnelAssembled) {
      return isPortrait
        ? 'translate(106, 10) scale(0.65)'
        : 'translate(235, -18) scale(0.84 0.84) translate(54, 16)';
    }
    const liftY = state.funnelClampOpen
      ? -34
      : activeDrag === 'funnel-remove'
        ? removeDragDy
        : 0;
    return `translate(${manifoldXf.tx}, ${manifoldXf.ty + liftY * manifoldXf.scale}) scale(${manifoldXf.scale})`;
  })();

  const bottleTransform = (() => {
    if (activeDrag === 'bottle' && dragPos) {
      if (pouringActive) {
        return isPortrait
          ? `translate(${manifoldXf.tx + 240 * manifoldXf.scale}, ${manifoldXf.ty + 22 * manifoldXf.scale}) scale(${manifoldXf.scale}) rotate(56 42 50)`
          : 'translate(240, 22) rotate(56 42 50)';
      }
      return isPortrait
        ? `translate(${dragPos.x - 42}, ${dragPos.y - 68}) rotate(14 42 68)`
        : `translate(${dragPos.x - 42}, ${dragPos.y - 68}) rotate(14 42 68)`;
    }
    return isPortrait ? 'translate(298, 366) scale(0.95)' : 'translate(56, 178)';
  })();

  const forcepsTransform = (() => {
    if (activeDrag === 'forceps' && dragPos) {
      const s = isPortrait ? 1.18 : 1;
      return `translate(${dragPos.x - 16 * s}, ${dragPos.y - 60 * s}) rotate(-18 ${16 * s} ${60 * s}) scale(${s})`;
    }
    return isPortrait ? 'translate(188, 378) scale(1.38)' : 'translate(148, 44)';
  })();

  const hosePath = isPortrait
    ? 'M 167 227 C 204 227, 212 232, 246 232'
    : 'M 388 242 C 442 242, 452 272, 504 272';

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 px-2 sm:px-6 pb-2 sm:pb-3 pt-1 overflow-hidden">
      {/* Compact Instruction Strip */}
      <div className="shrink-0 flex justify-center">
        <div
          data-testid="water-s1-prompt"
          className={`px-3 py-1.5 rounded-2xl border text-[11px] sm:text-xs font-bold text-center max-w-2xl transition-colors ${
            state.sampleFiltered && state.vacuumPumpOn
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : state.funnelClampOpen
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-white/90 border-slate-200 text-slate-700'
          }`}
        >
          {promptText}
        </div>
      </div>

      {/* Central Interactive Tactile SVG Stage */}
      <div
        data-tour="water-filtration-dock"
        className="flex-1 min-h-0 flex items-center justify-center relative"
      >
        <div className="w-full max-w-4xl h-full sm:max-h-[450px] rounded-3xl bg-white/90 border border-slate-200/90 shadow-xs flex items-center justify-center relative overflow-hidden px-1.5 sm:px-2 py-1 sm:py-1.5">
          <div className="absolute inset-x-0 bottom-0 h-[18%] bg-gradient-to-t from-sky-100/55 to-transparent pointer-events-none" />

          <svg
            ref={svgRef}
            viewBox={`0 0 ${vbW} ${vbH}`}
            direction="ltr"
            className="w-full h-full max-h-full select-none touch-none"
            role="img"
            aria-label={
              isAr
                ? 'منضدة الترشيح الغشائي التفاعلية لمياه الحقن 100 مل'
                : 'Interactive 100 mL WFI Vacuum Membrane Filtration Bench'
            }
          >
            <defs>
              <linearGradient id="wf-glass" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.55" />
                <stop offset="25%" stopColor="#FFFFFF" stopOpacity="0.85" />
                <stop offset="75%" stopColor="#F8FAFC" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.65" />
              </linearGradient>
              <linearGradient id="wf-water" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id="wf-steel" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="45%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#64748B" />
              </linearGradient>
              <linearGradient id="wf-amber-bottle" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#92400E" />
                <stop offset="40%" stopColor="#D97706" />
                <stop offset="75%" stopColor="#B45309" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
              <clipPath id="wf-funnel-clip">
                <rect x="285" y="42" width="110" height="114" rx="8" />
              </clipPath>
              <clipPath id="wf-flask-clip">
                <polygon points="312,226 368,226 398,314 282,314" />
              </clipPath>
            </defs>

            {/* Bench Surface / Portrait 2-Zone Division */}
            {isPortrait ? (
              <>
                <rect x="14" y="294" width="392" height="8" rx="4" fill="#CBD5E1" opacity="0.72" />
                <rect
                  x="12"
                  y="320"
                  width="396"
                  height="230"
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
                  {isAr ? 'صينية الأدوات وعينة WFI المعقّمة' : 'Sterile Tools & WFI Sample Tray'}
                </text>
              </>
            ) : (
              <rect x="18" y="320" width="644" height="10" rx="5" fill="#CBD5E1" opacity="0.65" />
            )}

            {/* Vacuum Hose connecting Manifold to Pump Unit */}
            <path
              d={hosePath}
              fill="none"
              stroke={state.vacuumPumpOn ? '#0284C7' : '#94A3B8'}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d={hosePath}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2.5"
              strokeDasharray={state.vacuumPumpOn ? '8 8' : 'none'}
              className={state.vacuumPumpOn ? 'animate-pulse' : ''}
            />

            {/* ==================== STERILE 0.45 µm MEMBRANE PACK ==================== */}
            <g
              data-testid="water-s1-filter-pack"
              onPointerDown={(e) => {
                if (!state.membranePlacedOnManifold && activeDrag !== 'forceps') {
                  e.preventDefault();
                  onBareHandTouch();
                }
              }}
              className={!state.membranePlacedOnManifold ? 'cursor-pointer' : 'cursor-default'}
            >
              {isPortrait ? (
                <>
                  <rect
                    x="22"
                    y="362"
                    width="118"
                    height="130"
                    rx="16"
                    fill="#F0F9FF"
                    stroke={
                      activeDrag === 'forceps' && !holdingFilter ? '#0284C7' : '#BAE6FD'
                    }
                    strokeWidth={activeDrag === 'forceps' && !holdingFilter ? '3' : '1.8'}
                    strokeDasharray={
                      activeDrag === 'forceps' && !holdingFilter ? '5 3' : undefined
                    }
                  />
                  <circle
                    cx="81"
                    cy="416"
                    r="34"
                    fill="#FFFFFF"
                    stroke="#0EA5E9"
                    strokeWidth="2.2"
                    opacity={state.membranePlacedOnManifold ? 0.35 : 1}
                  />
                  {!state.membranePlacedOnManifold &&
                    [-20, -10, 0, 10, 20].map((o) => (
                      <React.Fragment key={o}>
                        <line x1={81 + o} y1="386" x2={81 + o} y2="446" stroke="#CBD5E1" strokeWidth="1" />
                        <line x1="51" y1={416 + o} x2="111" y2={416 + o} stroke="#CBD5E1" strokeWidth="1" />
                      </React.Fragment>
                    ))}
                  <text
                    x="81"
                    y="476"
                    textAnchor="middle"
                    fontSize="13.5"
                    fontWeight="800"
                    fill="#0369A1"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    0.45 µm
                  </text>
                  <text
                    x="81"
                    y="524"
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    fontSize="14"
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    {isAr ? 'أغشية معقّمة' : 'Filter Pack'}
                  </text>
                </>
              ) : (
                <>
                  <rect
                    x="18"
                    y="34"
                    width="90"
                    height="80"
                    rx="12"
                    fill="#F0F9FF"
                    stroke={
                      activeDrag === 'forceps' && !holdingFilter ? '#0284C7' : '#BAE6FD'
                    }
                    strokeWidth={activeDrag === 'forceps' && !holdingFilter ? '2.5' : '1.6'}
                    strokeDasharray={
                      activeDrag === 'forceps' && !holdingFilter ? '5 3' : undefined
                    }
                  />
                  <circle
                    cx="63"
                    cy="66"
                    r="22"
                    fill="#FFFFFF"
                    stroke="#0EA5E9"
                    strokeWidth="1.8"
                    opacity={state.membranePlacedOnManifold ? 0.35 : 1}
                  />
                  {!state.membranePlacedOnManifold &&
                    [50, 57, 64, 71, 76].map((g) => (
                      <React.Fragment key={g}>
                        <line x1={g} y1="47" x2={g} y2="85" stroke="#CBD5E1" strokeWidth="0.9" />
                        <line x1="44" y1={g + 3} x2="82" y2={g + 3} stroke="#CBD5E1" strokeWidth="0.9" />
                      </React.Fragment>
                    ))}
                  <text
                    x="63"
                    y="102"
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="embed"
                    className="fill-sky-900 font-lab-mono font-extrabold text-[8.5px]"
                  >
                    {isAr ? 'عبوة 0.45 µm' : '0.45 µm PACK'}
                  </text>
                  <text
                    x="63"
                    y="128"
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    className="fill-slate-600 font-extrabold text-[9.5px]"
                  >
                    {isAr ? 'أغشية معقّمة (بالملقط)' : 'Sterile Pack'}
                  </text>
                </>
              )}
            </g>

            {/* Forceps Sterile Tray */}
            {isPortrait ? (
              <>
                <rect
                  x="152"
                  y="362"
                  width="116"
                  height="130"
                  rx="16"
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="1.8"
                />
                <text
                  x="210"
                  y="524"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize="14"
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {isAr ? 'ملقط معقّم' : 'Forceps'}
                </text>
              </>
            ) : (
              <>
                <rect
                  x="130"
                  y="34"
                  width="82"
                  height="80"
                  rx="12"
                  fill="#F8FAFC"
                  stroke="#CBD5E1"
                  strokeWidth="1.5"
                />
                <text
                  x="171"
                  y="128"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  className="fill-slate-600 font-extrabold text-[9.5px]"
                >
                  {isAr ? 'ملقط معقّم (اسحب)' : 'Forceps (Drag)'}
                </text>
              </>
            )}

            {/* ==================== CENTER / TOP-LEFT: VACUUM FLASK & MANIFOLD SUPPORT ==================== */}
            <g transform={formatSvgTransform(manifoldXf)}>
              {/* Receiving Vacuum Flask */}
              <path
                d="M 314 212 L 314 232 L 280 314 Q 278 320 286 320 L 394 320 Q 402 320 400 314 L 366 232 L 366 212 Z"
                fill="url(#wf-glass)"
                stroke="#64748B"
                strokeWidth="2.5"
              />
              <g clipPath="url(#wf-flask-clip)">
                <rect
                  x="278"
                  y={316 - filtrateRatio * 68}
                  width="124"
                  height={filtrateRatio * 68 + 4}
                  fill="url(#wf-water)"
                />
              </g>
              {state.vacuumPumpOn && state.samplePoured && !state.sampleFiltered && (
                <g fill="#0EA5E9">
                  <circle cx="340" cy="236" r="3" className="animate-bounce" />
                  <circle cx="340" cy="256" r="2.6" opacity="0.85" />
                  <circle cx="340" cy="276" r="2.2" opacity="0.7" />
                </g>
              )}
              <rect
                x="366"
                y="236"
                width="24"
                height="12"
                rx="4"
                fill="url(#wf-steel)"
                stroke="#475569"
                strokeWidth="1.5"
              />

              {/* Stainless Manifold Support Base + Sintered Frit */}
              <rect
                x="290"
                y="182"
                width="100"
                height="22"
                rx="6"
                fill="url(#wf-steel)"
                stroke="#475569"
                strokeWidth="2"
              />
              <rect x="308" y="204" width="64" height="14" rx="3" fill="#475569" />

              {/* Subtle glowing drop-zone on Manifold Base ONLY while holding filter with forceps */}
              {activeDrag === 'forceps' && holdingFilter && !state.membranePlacedOnManifold && (
                <g>
                  <ellipse
                    cx={MANIFOLD_SEAT_LOCAL.x}
                    cy={MANIFOLD_SEAT_LOCAL.y}
                    rx="44"
                    ry="14"
                    fill={
                      hoverTarget === 'manifold'
                        ? 'rgba(14, 165, 233, 0.25)'
                        : 'rgba(14, 165, 233, 0.08)'
                    }
                    stroke="#0284C7"
                    strokeWidth={hoverTarget === 'manifold' ? '3' : '2'}
                    strokeDasharray="5 4"
                    className="animate-pulse"
                  />
                  <circle cx={MANIFOLD_SEAT_LOCAL.x} cy={MANIFOLD_SEAT_LOCAL.y} r="3.5" fill="#0284C7" />
                </g>
              )}

              {/* Seated 0.45 µm Gridded Membrane on Manifold Frit */}
              {state.membranePlacedOnManifold && (
                <g data-testid="water-s1-seated-membrane">
                  <rect
                    x="296"
                    y="175"
                    width="88"
                    height="8"
                    rx="3"
                    fill="#FFFFFF"
                    stroke="#0EA5E9"
                    strokeWidth="1.6"
                  />
                  {[306, 316, 326, 336, 346, 356, 366, 374].map((gx) => (
                    <line
                      key={gx}
                      x1={gx}
                      y1="176"
                      x2={gx}
                      y2="182"
                      stroke="#94A3B8"
                      strokeWidth="0.9"
                    />
                  ))}
                  <text
                    x="340"
                    y="197"
                    textAnchor="middle"
                    fontSize={isPortrait ? '11.5' : '8.5'}
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    0.45 µm
                  </text>
                </g>
              )}

              {/* Subtle glowing snap-zone for Funnel Assembly ONLY while holding Funnel */}
              {activeDrag === 'funnel-install' && state.membranePlacedOnManifold && (
                <rect
                  x="280"
                  y="40"
                  width="120"
                  height="136"
                  rx="12"
                  fill={
                    hoverTarget === 'funnel-seat'
                      ? 'rgba(14, 165, 233, 0.14)'
                      : 'rgba(14, 165, 233, 0.04)'
                  }
                  stroke="#0284C7"
                  strokeWidth={hoverTarget === 'funnel-seat' ? '3' : '2'}
                  strokeDasharray="6 4"
                  className="animate-pulse"
                />
              )}

              {/* Subtle glowing pour zone above funnel ONLY while holding 100 mL WFI Bottle */}
              {activeDrag === 'bottle' && state.funnelAssembled && !state.samplePoured && (
                <rect
                  x="270"
                  y="18"
                  width="140"
                  height="104"
                  rx="14"
                  fill={
                    hoverTarget === 'pour'
                      ? 'rgba(14, 165, 233, 0.12)'
                      : 'rgba(14, 165, 233, 0.04)'
                  }
                  stroke="#0284C7"
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                  className="animate-pulse"
                />
              )}

              {/* Animated Pouring Water Stream while holding bottle over funnel */}
              {pouringActive && !state.samplePoured && (
                <path
                  data-testid="water-s1-pour-stream"
                  d="M 314 54 Q 332 62 338 98 L 338 154"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  opacity="0.86"
                />
              )}
            </g>

            {/* ==================== TOP-RIGHT STAND (BEFORE FUNNEL INSTALL) ==================== */}
            {!state.funnelAssembled && (
              <g>
                {isPortrait ? (
                  <>
                    <rect x="268" y="128" width="118" height="7" rx="3.5" fill="#CBD5E1" />
                    <text
                      x="327"
                      y="148"
                      textAnchor="middle"
                      direction={isAr ? 'rtl' : 'ltr'}
                      fontSize="13.5"
                      fontWeight="800"
                      fill="#0F172A"
                    >
                      {isAr ? 'قمع معقّم (اسحب)' : 'Funnel (Drag)'}
                    </text>
                  </>
                ) : (
                  <>
                    <rect x="520" y="156" width="110" height="8" rx="4" fill="#CBD5E1" />
                    <text
                      x="575"
                      y="174"
                      textAnchor="middle"
                      className="fill-slate-600 font-extrabold text-[9.5px]"
                    >
                      {isAr ? 'قمع ترشيح معقّم (اسحب)' : 'Sterile Funnel (Drag)'}
                    </text>
                  </>
                )}
              </g>
            )}

            {/* ==================== DRAGGABLE GRADUATED GLASS FILTRATION FUNNEL ==================== */}
            <g
              data-testid="water-s1-funnel"
              onPointerDown={handleFunnelDown}
              onPointerMove={handleFunnelMove}
              onPointerUp={handleFunnelUp}
              onPointerCancel={(e) => {
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
                setActiveDrag(null);
                setDragPos(null);
                setHoverTarget(null);
                setRemoveDragDy(0);
              }}
              onLostPointerCapture={() => {
                setActiveDrag(null);
                setDragPos(null);
                setHoverTarget(null);
                setRemoveDragDy(0);
              }}
              transform={funnelTransform}
              className={
                !state.funnelAssembled || (state.sampleFiltered && !state.funnelClampOpen)
                  ? 'cursor-grab active:cursor-grabbing touch-none'
                  : 'cursor-default'
              }
            >
              {/* Generous pointer grab box */}
              <rect x="270" y="30" width="140" height="154" fill="transparent" />

              {/* Liquid inside funnel */}
              <g clipPath="url(#wf-funnel-clip)">
                <rect
                  x="285"
                  y={156 - funnelFillRatio * 102}
                  width="110"
                  height={funnelFillRatio * 102 + 2}
                  fill="url(#wf-water)"
                />
                {funnelFillRatio > 0.02 && (
                  <ellipse
                    cx="340"
                    cy={156 - funnelFillRatio * 102}
                    rx="55"
                    ry="5"
                    fill="#BAE6FD"
                    opacity="0.85"
                  />
                )}
              </g>

              {/* Glass cylinder */}
              <rect
                x="285"
                y="42"
                width="110"
                height="114"
                rx="8"
                fill="url(#wf-glass)"
                stroke={state.funnelAssembled ? '#0284C7' : '#64748B'}
                strokeWidth="2.5"
              />
              <rect
                x="277"
                y="38"
                width="126"
                height="8"
                rx="4"
                fill={state.funnelAssembled ? '#E0F2FE' : '#F1F5F9'}
                stroke={state.funnelAssembled ? '#0284C7' : '#64748B'}
                strokeWidth="2"
              />
              <rect
                x="282"
                y="156"
                width="116"
                height="18"
                rx="5"
                fill="#E2E8F0"
                stroke="#64748B"
                strokeWidth="2"
              />

              {/* Graduations */}
              {[
                { label: '100', y: 54 },
                { label: '75', y: 79 },
                { label: '50', y: 105 },
                { label: '25', y: 130 },
              ].map((tick) => (
                <g key={tick.label}>
                  <line x1="288" y1={tick.y} x2="304" y2={tick.y} stroke="#334155" strokeWidth="1.5" />
                  <text
                    x="308"
                    y={tick.y + 3.5}
                    fontSize={isPortrait ? '12.5' : '9'}
                    fontWeight="700"
                    fill="#1E293B"
                  >
                    {tick.label} mL
                  </text>
                </g>
              ))}

              {/* Live Digital Volume Readout inside funnel */}
              {state.funnelAssembled && (
                <g>
                  <rect x="342" y="125" width="48" height="23" rx="6" fill="#0F172A" opacity="0.9" />
                  <text
                    x="366"
                    y="141"
                    textAnchor="middle"
                    fontSize={isPortrait ? '13' : '9.5'}
                    fontWeight="800"
                    fill="#38BDF8"
                  >
                    {Math.round(funnelVolumeMl)} mL
                  </text>
                </g>
              )}

              {/* Upward lift arrow cue once filtered & vacuum OFF */}
              {state.sampleFiltered && !state.funnelClampOpen && !state.vacuumPumpOn && (
                <g>
                  <rect x="278" y="4" width="124" height="26" rx="13" fill="#059669" />
                  <text
                    x="340"
                    y="21"
                    textAnchor="middle"
                    fontSize={isPortrait ? '13.5' : '9.5'}
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {isAr ? '↑ اسحب القمع للأعلى' : '↑ Drag Funnel Up'}
                  </text>
                </g>
              )}
            </g>

            {/* Stainless Funnel Clamp (mapped inside manifoldXf) */}
            {state.funnelAssembled && (
              <g transform={formatSvgTransform(manifoldXf)}>
                <g
                  transform={
                    clampShake
                      ? 'translate(5, 0)'
                      : state.funnelClampOpen
                        ? 'translate(-18, 0)'
                        : 'translate(0, 0)'
                  }
                >
                  <rect
                    x="262"
                    y="165"
                    width="26"
                    height="24"
                    rx="6"
                    fill={
                      clampShake
                        ? '#EF4444'
                        : state.funnelClampOpen
                          ? '#10B981'
                          : '#475569'
                    }
                  />
                  <rect
                    x="392"
                    y="165"
                    width="26"
                    height="24"
                    rx="6"
                    fill={
                      clampShake
                        ? '#EF4444'
                        : state.funnelClampOpen
                          ? '#10B981'
                          : '#475569'
                    }
                  />
                </g>
              </g>
            )}

            {/* ==================== DRAGGABLE 100 mL WFI BOTTLE ==================== */}
            <g
              data-testid="water-s1-bottle"
              onPointerDown={handleBottleDown}
              onPointerMove={handleBottleMove}
              onPointerUp={handleBottleUp}
              onPointerCancel={handleBottleUp}
              onLostPointerCapture={() => handleBottleUp()}
              transform={bottleTransform}
              className={
                state.funnelAssembled && !state.samplePoured
                  ? 'cursor-grab active:cursor-grabbing touch-none'
                  : 'opacity-70 cursor-default'
              }
            >
              <rect x="-8" y="-4" width="100" height="154" fill="transparent" />
              <rect x="28" y="8" width="28" height="22" rx="4" fill="#92400E" />
              <rect x="24" y="4" width="36" height="8" rx="3" fill="#0EA5E9" />
              <path
                d="M 28 30 L 10 52 L 10 132 Q 10 140 18 140 L 66 140 Q 74 140 74 132 L 74 52 L 56 30 Z"
                fill="url(#wf-amber-bottle)"
                stroke="#78350F"
                strokeWidth="2"
              />
              <rect
                x="16"
                y={58 + (1 - bottleRemainRatio) * 74}
                width="52"
                height={Math.max(0, bottleRemainRatio * 74)}
                rx="4"
                fill="#7DD3FC"
                opacity="0.45"
              />
              <rect x="12" y="60" width="60" height="52" rx="6" fill="#FFFFFF" opacity="0.96" />
              <text
                x="42"
                y="80"
                textAnchor="middle"
                fontSize={isPortrait ? '14' : '11'}
                fontWeight="800"
                fill="#0F172A"
              >
                WFI
              </text>
              <text
                x="42"
                y="98"
                textAnchor="middle"
                fontSize={isPortrait ? '12.5' : '9.5'}
                fontWeight="800"
                fill="#0284C7"
              >
                {Math.round(WATER_SAMPLE_VOLUME_ML - state.pouredVolumeMl)} mL
              </text>
              {!isPortrait && (
                <text x="42" y="108" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#64748B">
                  USP &lt;1231&gt;
                </text>
              )}
              {activeDrag !== 'bottle' && (
                <text
                  x="42"
                  y={isPortrait ? '166' : '156'}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize={isPortrait ? '13.8' : '9.5'}
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {isPortrait
                    ? isAr
                      ? 'عينة WFI'
                      : 'WFI Bottle'
                    : isAr
                      ? 'قارورة مياه الحقن (اسحب للسكب)'
                      : 'WFI Bottle (Drag to Pour)'}
                </text>
              )}
            </g>

            {/* ==================== VACUUM PUMP UNIT + PHYSICAL VALVE SWITCH ==================== */}
            <g transform={isPortrait ? 'translate(244, 158) scale(1.06)' : 'translate(502, 184)'}>
              <rect
                x="0"
                y="0"
                width="148"
                height="136"
                rx="18"
                fill="#F8FAFC"
                stroke={state.vacuumPumpOn ? '#0284C7' : '#CBD5E1'}
                strokeWidth="2.5"
              />
              <rect x="12" y="10" width="124" height="38" rx="10" fill="#0F172A" />
              <text
                x="74"
                y="24"
                textAnchor="middle"
                fontSize={isPortrait ? '10' : '8'}
                fontWeight="700"
                fill="#94A3B8"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr ? 'التفريغ' : 'VACUUM'}
              </text>
              <text
                x="74"
                y="42"
                textAnchor="middle"
                fontSize={isPortrait ? '14.5' : '12.5'}
                fontWeight="800"
                fill={state.vacuumPumpOn ? '#38BDF8' : '#94A3B8'}
              >
                {vacuumKpa} kPa
              </text>

              {/* Analog Pressure Dial */}
              <circle cx="44" cy="84" r="22" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.2" />
              <path
                d="M 28 91 A 18 18 0 1 1 60 91"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M 28 91 A 18 18 0 0 1 53 68"
                fill="none"
                stroke="#0EA5E9"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <line
                x1="44"
                y1="84"
                x2={state.vacuumPumpOn ? '58' : '32'}
                y2={state.vacuumPumpOn ? '72' : '93'}
                stroke={state.vacuumPumpOn ? '#EF4444' : '#334155'}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="44" cy="84" r="3.5" fill="#0F172A" />

              {/* Physical Rocker Valve Switch directly on Pump Face */}
              <g
                data-testid="water-pump-unit-switch"
                onClick={onTogglePump}
                className="cursor-pointer"
              >
                <rect
                  x="76"
                  y="58"
                  width="60"
                  height="52"
                  rx="11"
                  fill={
                    state.vacuumPumpOn
                      ? state.sampleFiltered
                        ? '#F59E0B'
                        : '#0284C7'
                      : '#E2E8F0'
                  }
                  stroke={state.vacuumPumpOn ? '#0369A1' : '#94A3B8'}
                  strokeWidth="2"
                />
                <text
                  x="106"
                  y="79"
                  textAnchor="middle"
                  fontSize={isPortrait ? '11.5' : '9.5'}
                  fontWeight="800"
                  fill={state.vacuumPumpOn ? '#FFFFFF' : '#334155'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? 'الصمام' : 'VALVE'}
                </text>
                <text
                  x="106"
                  y="98"
                  textAnchor="middle"
                  fontSize={isPortrait ? '14' : '11'}
                  fontWeight="900"
                  fill={state.vacuumPumpOn ? '#FFFFFF' : '#334155'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? (state.vacuumPumpOn ? 'تشغيل' : 'إيقاف') : state.vacuumPumpOn ? 'ON' : 'OFF'}
                </text>
              </g>

              <text
                x="74"
                y="127"
                textAnchor="middle"
                fontSize={isPortrait ? '11.5' : '8.5'}
                fontWeight="800"
                fill={state.vacuumPumpOn ? '#0284C7' : '#475569'}
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr
                  ? state.vacuumPumpOn
                    ? 'المضخة تعمل'
                    : 'المضخة متوقفة'
                  : state.vacuumPumpOn
                    ? 'VACUUM ON'
                    : 'VACUUM OFF'}
              </text>
            </g>

            {/* ==================== DRAGGABLE STERILE FLAT-TIP FORCEPS ==================== */}
            <g
              data-testid="water-s1-forceps"
              onPointerDown={handleForcepsDown}
              onPointerMove={handleForcepsMove}
              onPointerUp={handleForcepsUp}
              onPointerCancel={(e) => {
                safeReleasePointerCapture(e.currentTarget, e.pointerId);
                setActiveDrag(null);
                setDragPos(null);
                setHoldingFilter(false);
                setHoverTarget(null);
              }}
              onLostPointerCapture={() => {
                setActiveDrag(null);
                setDragPos(null);
                setHoldingFilter(false);
                setHoverTarget(null);
              }}
              transform={forcepsTransform}
              className={
                state.membranePlacedOnManifold
                  ? 'opacity-45 cursor-default'
                  : 'cursor-grab active:cursor-grabbing touch-none'
              }
            >
              <rect x="-18" y="-12" width="72" height="90" rx="14" fill="transparent" />
              <path
                d="M 16 0 L 6 54 L 12 60 L 18 14 L 24 60 L 30 54 L 20 0 Z"
                fill="url(#wf-steel)"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <rect x="7" y="54" width="6" height="6" rx="1.5" fill="#94A3B8" stroke="#334155" strokeWidth="1" />
              <rect x="23" y="54" width="6" height="6" rx="1.5" fill="#94A3B8" stroke="#334155" strokeWidth="1" />

              {/* Gripped 0.45 µm Gridded Membrane carried by forceps */}
              {activeDrag === 'forceps' && holdingFilter && (
                <g transform="translate(18, 60)">
                  <ellipse cx="0" cy="0" rx="28" ry="12" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="1.8" />
                  <line x1="-18" y1="-6" x2="-18" y2="6" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="-6" y1="-10" x2="-6" y2="10" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="6" y1="-10" x2="6" y2="10" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="18" y1="-6" x2="18" y2="6" stroke="#94A3B8" strokeWidth="0.9" />
                </g>
              )}
            </g>
          </svg>
        </div>
      </div>

      {/* Bottom Instrument Strip: ONLY Vacuum Switch (Instrument Control) + Navigation */}
      <div className="shrink-0 max-w-4xl w-full mx-auto bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-2 sm:px-3 shadow-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-slate-600 min-w-0 flex-1">
          <Hand className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isAr
              ? 'بالسحب المباشر: ملقط ← غشاء 0.45 µm ← قمع ← سكب WFI ← تفريغ ← رفع القمع'
              : 'Direct drag bench: Forceps → 0.45 µm Filter → Funnel → Pour WFI → Vacuum → Lift Funnel'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="water-pump-toggle"
            data-tour="water-vacuum-pump"
            onClick={onTogglePump}
            className={`h-10 sm:h-11 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              state.vacuumPumpOn
                ? state.sampleFiltered
                  ? 'bg-amber-500 hover:bg-amber-600 border-amber-600 text-white shadow-sm'
                  : 'bg-sky-600 hover:bg-sky-700 border-sky-700 text-white shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            }`}
          >
            <Power className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {state.vacuumPumpOn
                ? isAr
                  ? 'صمّام التفريغ: ON'
                  : 'Vacuum Valve: ON'
                : isAr
                  ? 'صمّام التفريغ: OFF'
                  : 'Vacuum Valve: OFF'}
            </span>
          </button>

          {state.funnelClampOpen && (
            <button
              type="button"
              data-testid="water-to-scene2-btn"
              onClick={onProceedToTransfer}
              className="h-10 sm:h-11 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <LockOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'المرحلة 2: نقل لـ R2A' : 'Stage 2: Transfer to R2A'}</span>
              <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  FlaskSolutionAppearance,
  INDICATOR_SPECS,
  StopcockFlowMode,
  TITRATION_BURETTE_MAX_ML,
  TITRATION_MAX_INDICATOR_DROPS,
  TITRATION_MIN_INDICATOR_DROPS,
  TitrationIndicatorId,
  TitrationState,
  computeStopcockAngleFromDrag,
  resolveStopcockFlowMode,
} from '../../engine/titrationEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  distance2D,
  isPointInRect,
} from '../../utils/kineticPointer';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

export interface TitrationBenchSvgProps {
  state: TitrationState;
  appearance: FlaskSolutionAppearance;
  stopcockAngleDeg: number;
  flowMode: StopcockFlowMode;
  fallingDropKey: number;
  indicatorDropAnim: { key: number; color: string } | null;
  nearEquivalence: boolean;
  onStopcockAngleChange: (angleDeg: number) => void;
  onStopcockSingleDrop: () => void;
  onAddIndicatorDrop: (indicator: Exclude<TitrationIndicatorId, 'none'>) => void;
  onSwirlFlask: (strength?: number) => void;
}

const INDICATOR_ORDER: Array<Exclude<TitrationIndicatorId, 'none'>> = [
  'phenolphthalein',
  'bromothymol_blue',
  'methyl_orange',
];

const DESKTOP_VB = { width: 820, height: 410 } as const;

type ActiveInteraction =
  | {
      kind: 'dropper';
      indicator: Exclude<TitrationIndicatorId, 'none'>;
      pos: Point2D;
      overFlask: boolean;
      squeezedCount: number;
      bulbSqueeze: boolean;
    }
  | {
      kind: 'stopcock';
      startPos: Point2D;
      startMs: number;
      maxMove: number;
    }
  | {
      kind: 'flask';
      lastX: number;
      accum: number;
      originX: number;
    };

/**
 * Tactile Zero-Button Acid-Base Titration SVG Bench.
 * - Responsive Portrait (420x560 on mobile < 640px) & Wide Landscape (820x410 on desktop)
 * - Unified Pointer Events with -24px touch Y-offset and touch-none
 * - Draggable indicator dropper bottles (drag over flask neck & hold/release to squeeze 2-3 drops)
 * - Direct physical PTFE burette stopcock (0° horizontal closed -> 45° slow drip -> 90° fast stream; quick tap = 1 single drop +0.05 mL)
 * - Physical Erlenmeyer flask drag-to-swirl on white porcelain tile
 * - Integrated optical Meniscus Zoom Lens with live 0.05 mL readout
 */
export function TitrationBenchSvg({
  state,
  appearance,
  stopcockAngleDeg,
  flowMode,
  fallingDropKey,
  indicatorDropAnim,
  nearEquivalence,
  onStopcockAngleChange,
  onStopcockSingleDrop,
  onAddIndicatorDrop,
  onSwirlFlask,
}: TitrationBenchSvgProps) {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [interaction, setInteraction] = useState<ActiveInteraction | null>(null);
  const [flaskTiltDeg, setFlaskTiltDeg] = useState(0);
  const [tapPulseDeg, setTapPulseDeg] = useState(0);

  const interactionRef = useRef<ActiveInteraction | null>(null);
  interactionRef.current = interaction;
  const squeezeTimerRef = useRef<number | null>(null);
  const onAddIndicatorDropRef = useRef(onAddIndicatorDrop);
  onAddIndicatorDropRef.current = onAddIndicatorDrop;
  const indicatorDropsRef = useRef(state.indicatorDrops);
  indicatorDropsRef.current = state.indicatorDrops;

  // Layout anchor coordinates (Portrait vs Desktop)
  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        buretteCx: 126,
        standRodX: 214,
        buretteTopY: 32,
        buretteBottomY: 168,
        stopcockPivot: { x: 138, y: 194 },
        nozzleTipY: 226,
        flaskCx: 126,
        flaskTopY: 244,
        flaskBaseY: 354,
        flaskDropZone: { x: 74, y: 204, width: 108, height: 84 } as Rect2D,
        loupeCenter: { x: 332, y: 112 },
        loupeRadius: 58,
        bottles: {
          phenolphthalein: { x: 82, y: 488 },
          bromothymol_blue: { x: 210, y: 488 },
          methyl_orange: { x: 338, y: 488 },
        },
      };
    }
    return {
      buretteCx: 418,
      standRodX: 522,
      buretteTopY: 32,
      buretteBottomY: 180,
      stopcockPivot: { x: 432, y: 208 },
      nozzleTipY: 244,
      flaskCx: 418,
      flaskTopY: 260,
      flaskBaseY: 374,
      flaskDropZone: { x: 364, y: 218, width: 112, height: 86 } as Rect2D,
      loupeCenter: { x: 700, y: 136 },
      loupeRadius: 72,
      bottles: {
        phenolphthalein: { x: 138, y: 98 },
        bromothymol_blue: { x: 138, y: 206 },
        methyl_orange: { x: 138, y: 314 },
      },
    };
  }, [isPortrait]);

  const stopSqueezeTimer = useCallback(() => {
    if (squeezeTimerRef.current !== null) {
      window.clearInterval(squeezeTimerRef.current);
      squeezeTimerRef.current = null;
    }
  }, []);

  useEffect(() => stopSqueezeTimer, [stopSqueezeTimer]);

  // Continuous hold-to-squeeze loop while a dropper bottle hovers over the flask mouth
  const isDropperOverFlask =
    interaction?.kind === 'dropper' && interaction.overFlask;
  const activeDropperId =
    interaction?.kind === 'dropper' ? interaction.indicator : null;

  useEffect(() => {
    stopSqueezeTimer();
    if (!isDropperOverFlask || !activeDropperId) return;

    const fireDrop = () => {
      if (
        state.flaskIndicator === activeDropperId &&
        indicatorDropsRef.current >= TITRATION_MAX_INDICATOR_DROPS
      ) {
        return;
      }
      onAddIndicatorDropRef.current(activeDropperId);
      setInteraction((prev) =>
        prev && prev.kind === 'dropper'
          ? {
              ...prev,
              squeezedCount: prev.squeezedCount + 1,
              bulbSqueeze: true,
            }
          : prev
      );
      window.setTimeout(() => {
        setInteraction((prev) =>
          prev && prev.kind === 'dropper' ? { ...prev, bulbSqueeze: false } : prev
        );
      }, 170);
    };

    // Quick first drop after 190ms dwell, then rhythmic squeeze every 460ms while held
    const initialTimeout = window.setTimeout(() => {
      fireDrop();
      squeezeTimerRef.current = window.setInterval(fireDrop, 460);
    }, 190);

    return () => {
      window.clearTimeout(initialTimeout);
      stopSqueezeTimer();
    };
  }, [isDropperOverFlask, activeDropperId, state.flaskIndicator, stopSqueezeTimer]);

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  // ================= POINTER HANDLERS =================

  const handleStartDropper = (
    indicator: Exclude<TitrationIndicatorId, 'none'>,
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    labAudio.playClick();
    const pt = toSvgPt(e);
    setInteraction({
      kind: 'dropper',
      indicator,
      pos: pt,
      overFlask: isPointInRect(pt, layout.flaskDropZone),
      squeezedCount: 0,
      bulbSqueeze: false,
    });
  };

  const handleStartStopcock = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setInteraction({
      kind: 'stopcock',
      startPos: pt,
      startMs: performance.now(),
      maxMove: 0,
    });
  };

  const handleStartFlaskSwirl = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setInteraction({
      kind: 'flask',
      lastX: pt.x,
      accum: 0,
      originX: pt.x,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = interactionRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'dropper') {
      const overFlask = isPointInRect(pt, layout.flaskDropZone);
      setInteraction({
        ...cur,
        pos: pt,
        overFlask,
      });
      return;
    }

    if (cur.kind === 'stopcock') {
      const moved = Math.max(cur.maxMove, distance2D(cur.startPos, pt));
      setInteraction({ ...cur, maxMove: moved });
      if (moved >= 7) {
        const angle = computeStopcockAngleFromDrag(layout.stopcockPivot, pt);
        onStopcockAngleChange(angle);
      }
      return;
    }

    if (cur.kind === 'flask') {
      const dx = pt.x - cur.lastX;
      const dxOrigin = pt.x - cur.originX;
      const nextAccum = cur.accum + Math.abs(dx);
      setFlaskTiltDeg(Math.max(-11, Math.min(11, dxOrigin * 0.24)));
      if (nextAccum >= 18) {
        onSwirlFlask(0.28);
        setInteraction({
          ...cur,
          lastX: pt.x,
          accum: 0,
        });
      } else {
        setInteraction({
          ...cur,
          lastX: pt.x,
          accum: nextAccum,
        });
      }
    }
  };

  const finishInteraction = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = interactionRef.current;
    if (!cur) return;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    stopSqueezeTimer();

    if (cur.kind === 'dropper') {
      // Quick drag-and-release over flask before 190ms dwell still releases 1 tactile drop!
      if (cur.overFlask && cur.squeezedCount === 0) {
        onAddIndicatorDrop(cur.indicator);
      }
    } else if (cur.kind === 'stopcock') {
      const elapsed = performance.now() - cur.startMs;
      if (cur.maxMove < 10 && elapsed < 320) {
        // Quick tap on stopcock -> exactly 1 single precision drop (+0.05 mL)!
        setTapPulseDeg(34);
        window.setTimeout(() => setTapPulseDeg(0), 170);
        onStopcockSingleDrop();
      }
      // Spring-close stopcock to 0° horizontal on release so user never overshoots
      onStopcockAngleChange(0);
    } else if (cur.kind === 'flask') {
      if (cur.accum < 8 && Math.abs(flaskTiltDeg) < 2) {
        labAudio.playGlassClink();
        setFlaskTiltDeg(7);
        window.setTimeout(() => setFlaskTiltDeg(-5), 110);
        window.setTimeout(() => setFlaskTiltDeg(0), 220);
        onSwirlFlask(0.38);
      } else {
        setFlaskTiltDeg(0);
      }
    }

    setInteraction(null);
  };

  const cancelInteraction = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = interactionRef.current;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (!cur) return;
    stopSqueezeTimer();
    if (cur.kind === 'stopcock') {
      onStopcockAngleChange(0);
    } else if (cur.kind === 'flask') {
      setFlaskTiltDeg(0);
    }
    setInteraction(null);
  };

  // ================= DERIVED GEOMETRY =================

  const buretteFillRatio = Math.max(
    0,
    Math.min(1, 1 - state.volumeDispensedMl / TITRATION_BURETTE_MAX_ML)
  );
  const buretteSpanY = layout.buretteBottomY - layout.buretteTopY;
  const buretteLiquidTopY = layout.buretteTopY + (1 - buretteFillRatio) * buretteSpanY;
  const flaskLiquidTopY =
    layout.flaskBaseY - 38 - Math.min(26, (state.volumeDispensedMl / 50) * 26);

  // Visual handle angle: 0° horizontal = closed, 45° = slow drip, 90° vertical = fast stream
  const displayStopcockAngle = Math.max(stopcockAngleDeg, tapPulseDeg);
  const activeValveMode = resolveStopcockFlowMode(stopcockAngleDeg);

  // Magnified Meniscus Loupe Ticks (0.1 mL graduations centered at loupeCenter.y)
  const loupeTicks = useMemo(() => {
    const pxPerMl = isPortrait ? 38 : 44;
    const minTenth = Math.max(0, Math.floor((state.volumeDispensedMl - 1.5) * 10));
    const maxTenth = Math.min(500, Math.ceil((state.volumeDispensedMl + 1.5) * 10));
    const result: Array<{ val: number; y: number; isMajor: boolean; isHalf: boolean }> = [];
    for (let tenth = minTenth; tenth <= maxTenth; tenth++) {
      const val = tenth / 10;
      const y = layout.loupeCenter.y + (val - state.volumeDispensedMl) * pxPerMl;
      result.push({
        val,
        y,
        isMajor: tenth % 10 === 0,
        isHalf: tenth % 5 === 0 && tenth % 10 !== 0,
      });
    }
    return result;
  }, [state.volumeDispensedMl, layout.loupeCenter.y, isPortrait]);

  const getIndicatorShortLabel = (id: Exclude<TitrationIndicatorId, 'none'>) => {
    if (id === 'phenolphthalein') return isAr ? 'فينول فثالين' : 'Phenolphth.';
    if (id === 'bromothymol_blue') return isAr ? 'بروموثيمول' : 'Bromothymol';
    return isAr ? 'ميثيل برتقالي' : 'Methyl Orange';
  };

  const getIndicatorRange = (id: Exclude<TitrationIndicatorId, 'none'>) => {
    if (id === 'phenolphthalein') return 'pH 8.2–10.0';
    if (id === 'bromothymol_blue') return 'pH 6.0–7.6';
    return 'pH 3.1–4.4';
  };

  const valveModeText =
    activeValveMode === 'fast'
      ? isAr
        ? '90° تدفق سريع'
        : '90° FAST STREAM'
      : activeValveMode === 'slow'
        ? isAr
          ? '45° تنقيط بطيء'
          : '45° SLOW DRIP'
        : isAr
          ? '0° مغلق (نقرة=قطرة)'
          : '0° CLOSED (TAP=DROP)';

  const renderDropperBottle = (
    id: Exclude<TitrationIndicatorId, 'none'>,
    cx: number,
    cy: number,
    isDragged: boolean,
    isOverFlask: boolean,
    bulbSqueezed: boolean
  ) => {
    const spec = INDICATOR_SPECS[id];
    const isInFlask = state.flaskIndicator === id && state.indicatorDrops > 0;

    return (
      <g
        transform={
          isDragged
            ? `translate(${cx}, ${cy}) rotate(${isOverFlask ? -26 : -10}) scale(1.06)`
            : `translate(${cx}, ${cy})`
        }
        style={{
          cursor: isDragged ? 'grabbing' : 'grab',
          pointerEvents: isDragged ? 'none' : 'auto',
        }}
      >
        {/* Subtle Tray Card Footprint when docked */}
        {!isDragged && (
          <rect
            x={isPortrait ? -56 : -102}
            y={isPortrait ? -54 : -44}
            width={isPortrait ? 112 : 204}
            height={isPortrait ? 108 : 88}
            rx="14"
            fill={isInFlask ? '#ECFDF5' : '#FFFFFF'}
            stroke={isInFlask ? '#10B981' : '#CBD5E1'}
            strokeWidth={isInFlask ? '2' : '1.5'}
          />
        )}

        {/* Bottle Graphic (Centered on Portrait, Left-side on Desktop horizontal card) */}
        <g transform={isDragged ? 'translate(0, 0)' : isPortrait ? 'translate(0, -12) scale(0.84)' : 'translate(-64, 4)'}>
          {/* Glass Pipette Tip & Dropper Collar */}
          <path
            d="M -3 -44 L 3 -44 L 1.6 -54 L -1.6 -54 Z"
            fill="#E2E8F0"
            stroke="#475569"
            strokeWidth="1.2"
          />
          {/* Squeeze Rubber Bulb */}
          <path
            d={
              bulbSqueezed
                ? 'M -6 -26 C -6 -37 -4 -43 0 -43 C 4 -43 6 -37 6 -26 Z'
                : 'M -8 -26 C -9 -39 -5 -44 0 -44 C 5 -44 9 -39 8 -26 Z'
            }
            fill={spec.bottleCapHex}
            stroke="#1E293B"
            strokeWidth="1.3"
          />
          {/* Screw Cap Collar */}
          <rect x="-10" y="-26" width="20" height="7" rx="2" fill="#334155" />
          {/* Amber / Frosted Dropper Bottle Body */}
          <path
            d="M -11 -19 L 11 -19 L 16 -10 L 16 20 Q 16 26 10 26 L -10 26 Q -16 26 -16 20 L -16 -10 Z"
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="1.6"
          />
          {/* Indicator Solution Fill */}
          <path
            d="M -14 -4 L 14 -4 L 14 19 Q 14 24 9 24 L -9 24 Q -14 24 -14 19 Z"
            fill={spec.bottleCapHex}
            fillOpacity="0.28"
          />
          {/* Bottle Label Stripe */}
          <rect x="-13" y="-2" width="26" height="15" rx="2.5" fill="#FFFFFF" stroke={spec.bottleCapHex} strokeWidth="1.2" />
          <circle cx="0" cy="5.5" r="4" fill={spec.bottleCapHex} />
        </g>

        {/* Crisp Legible Bottle Typography (hidden while actively dragged over flask) */}
        {!isDragged && (
          <g>
            <text
              x={isPortrait ? 0 : 22}
              y={isPortrait ? 31 : -6}
              textAnchor="middle"
              fill="#0F172A"
              fontSize={isPortrait ? '13.5' : '14'}
              fontWeight="800"
            >
              {getIndicatorShortLabel(id)}
            </text>
            <text
              x={isPortrait ? 0 : 22}
              y={isPortrait ? 47 : 14}
              textAnchor="middle"
              fill="#475569"
              fontSize={isPortrait ? '11.5' : '12'}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {getIndicatorRange(id)}
            </text>
            {isInFlask && (
              <g transform={isPortrait ? 'translate(36, -34)' : 'translate(78, -28)'}>
                <circle cx="0" cy="0" r="11" fill="#10B981" />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {state.indicatorDrops}
                </text>
              </g>
            )}
          </g>
        )}
      </g>
    );
  };

  const draggingDropper =
    interaction?.kind === 'dropper' ? interaction : null;

  return (
    <div
      dir="ltr"
      data-testid="titration-bench-canvas"
      className="w-full h-full flex items-center justify-center touch-none select-none overflow-hidden"
    >
      <svg
        ref={svgRef}
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox={`0 0 ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={handleSvgPointerMove}
        onPointerUp={finishInteraction}
        onPointerCancel={cancelInteraction}
        onLostPointerCapture={() => cancelInteraction()}
        className="w-full h-full block touch-none select-none"
        role="img"
        aria-label={
          isAr
            ? 'منضدة المعايرة التفاعلية: سحاحة 50 مل بصنبور دوار ودورق مخروطي وزجاجات الكواشف'
            : 'Interactive Acid-Base Titration Bench: 50 mL Burette with rotary stopcock, Erlenmeyer flask, and indicator dropper bottles'
        }
      >
        <defs>
          <linearGradient id="titrStandRod" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="45%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id="titrBuretteFluid" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.68" />
            <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.68" />
          </linearGradient>
          <clipPath id="titrFlaskClip">
            <path
              d={`M ${layout.flaskCx - 17} ${layout.flaskTopY + 2} L ${layout.flaskCx + 17} ${layout.flaskTopY + 2} L ${layout.flaskCx + 17} ${layout.flaskTopY + 32} L ${layout.flaskCx + 58} ${layout.flaskBaseY - 10} Q ${layout.flaskCx + 62} ${layout.flaskBaseY} ${layout.flaskCx + 48} ${layout.flaskBaseY} L ${layout.flaskCx - 48} ${layout.flaskBaseY} Q ${layout.flaskCx - 62} ${layout.flaskBaseY} ${layout.flaskCx - 58} ${layout.flaskBaseY - 10} L ${layout.flaskCx - 17} ${layout.flaskTopY + 32} Z`}
            />
          </clipPath>
          <clipPath id="titrLoupeClip">
            <circle
              cx={layout.loupeCenter.x}
              cy={layout.loupeCenter.y}
              r={layout.loupeRadius - 2}
            />
          </clipPath>
          <radialGradient id="titrSwirlPlume" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={appearance.swirlFillRgba} stopOpacity="1" />
            <stop offset="65%" stopColor={appearance.swirlFillRgba} stopOpacity="0.62" />
            <stop offset="100%" stopColor={appearance.swirlFillRgba} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Clean Lab Bench Surface Card */}
        <rect
          x="4"
          y="4"
          width={vbW - 8}
          height={vbH - 8}
          rx="20"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />

        {/* Zone Divider (Bottom Tray on Portrait / Left Tray on Desktop) */}
        {isPortrait ? (
          <g>
            <rect
              x="12"
              y="394"
              width={vbW - 24}
              height="158"
              rx="16"
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth="1.2"
            />
            <text
              x={vbW / 2}
              y="414"
              textAnchor="middle"
              fill="#475569"
              fontSize="12"
              fontWeight="800"
            >
              {isAr
                ? 'اسحب زجاجة الكاشف فوق الدورق لإضافة 2–3 قطرات'
                : 'Drag indicator bottle over flask & hold to squeeze 2–3 drops'}
            </text>
          </g>
        ) : (
          <g>
            <rect
              x="16"
              y="18"
              width="244"
              height="374"
              rx="16"
              fill="#F8FAFC"
              stroke="#E2E8F0"
              strokeWidth="1.2"
            />
            <text
              x="138"
              y="42"
              textAnchor="middle"
              fill="#334155"
              fontSize="13.5"
              fontWeight="800"
            >
              {isAr ? 'زجاجات الكواشف (اسحب للدورق)' : 'Indicator Bottles (Drag to Flask)'}
            </text>
          </g>
        )}

        {/* ================= HERO APPARATUS: RETORT STAND + BURETTE + FLASK ================= */}
        <g data-tour="titration-flask-hero">
          {/* Top Compact Reagent Label (Clean Chemical Formula, Zero Bidi Glitches) */}
          <text
            x={layout.buretteCx}
            y="21"
            textAnchor="middle"
            fill="#0F172A"
            fontSize="12"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {state.direction === 'acid-in-flask' ? '0.100 M NaOH' : '0.100 M HCl'}
          </text>

          {/* Retort Stand Base & Brushed Aluminum Rod */}
          <rect
            x={layout.flaskCx - 92}
            y={layout.flaskBaseY + 6}
            width="206"
            height="12"
            rx="4"
            fill="#CBD5E1"
            stroke="#64748B"
            strokeWidth="1.4"
          />
          <rect
            x={layout.standRodX}
            y="22"
            width="9"
            height={layout.flaskBaseY - 14}
            rx="3"
            fill="url(#titrStandRod)"
            stroke="#64748B"
            strokeWidth="1.1"
          />

          {/* White Porcelain Contrast Tile */}
          <polygon
            points={`${layout.flaskCx - 74},${layout.flaskBaseY + 4} ${layout.flaskCx + 74},${layout.flaskBaseY + 4} ${layout.flaskCx + 66},${layout.flaskBaseY - 6} ${layout.flaskCx - 66},${layout.flaskBaseY - 6}`}
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <rect
            x={layout.flaskCx - 74}
            y={layout.flaskBaseY + 4}
            width="148"
            height="6"
            rx="2"
            fill="#F1F5F9"
            stroke="#CBD5E1"
            strokeWidth="1.2"
          />

          {/* Double Burette Clamp */}
          <rect
            x={layout.buretteCx + 10}
            y={layout.buretteTopY + 66}
            width={layout.standRodX - layout.buretteCx - 6}
            height="9"
            rx="3"
            fill="#94A3B8"
            stroke="#475569"
            strokeWidth="1.1"
          />
          <rect
            x={layout.standRodX - 4}
            y={layout.buretteTopY + 62}
            width="17"
            height="17"
            rx="3"
            fill="#475569"
          />
          <rect
            x={layout.buretteCx - 12}
            y={layout.buretteTopY + 63}
            width="24"
            height="15"
            rx="4"
            fill="#64748B"
            stroke="#334155"
            strokeWidth="1.1"
          />

          {/* 50 mL Borosilicate Glass Burette Tube */}
          <rect
            x={layout.buretteCx - 10}
            y={layout.buretteTopY}
            width="20"
            height={buretteSpanY + 12}
            rx="2.5"
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="1.7"
          />
          {/* Titrant Liquid Column */}
          <rect
            x={layout.buretteCx - 8.5}
            y={buretteLiquidTopY}
            width="17"
            height={Math.max(0, layout.buretteBottomY + 11 - buretteLiquidTopY)}
            fill="url(#titrBuretteFluid)"
          />
          {/* Concave Meniscus inside Burette */}
          <path
            d={`M ${layout.buretteCx - 8.5} ${buretteLiquidTopY} Q ${layout.buretteCx} ${buretteLiquidTopY + 4} ${layout.buretteCx + 8.5} ${buretteLiquidTopY}`}
            fill="none"
            stroke="#0284C7"
            strokeWidth="1.8"
          />

          {/* Burette Major Graduation Ticks (0..50 mL) */}
          {[0, 10, 20, 30, 40, 50].map((mark) => {
            const y = layout.buretteTopY + (mark / 50) * buretteSpanY;
            return (
              <g key={mark}>
                <line
                  x1={layout.buretteCx - 9}
                  y1={y}
                  x2={layout.buretteCx + 1}
                  y2={y}
                  stroke="#334155"
                  strokeWidth="1.2"
                />
                <text
                  x={layout.buretteCx - 15}
                  y={y + 4}
                  textAnchor="end"
                  fill="#475569"
                  fontSize="11.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  {mark}
                </text>
              </g>
            );
          })}

          {/* Tapered Burette Nozzle */}
          <path
            d={`M ${layout.buretteCx - 8} ${layout.buretteBottomY + 12} L ${layout.buretteCx + 8} ${layout.buretteBottomY + 12} L ${layout.buretteCx + 3.2} ${layout.nozzleTipY} L ${layout.buretteCx - 3.2} ${layout.nozzleTipY} Z`}
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="1.5"
          />

          {/* PTFE Stopcock Valve Housing */}
          <rect
            x={layout.buretteCx - 12}
            y={layout.stopcockPivot.y - 8}
            width="24"
            height="16"
            rx="4"
            fill="#E2E8F0"
            stroke="#475569"
            strokeWidth="1.4"
          />

          {/* Interactive Protractor Guide Arc (Visible while dragging stopcock or subtly pulsing) */}
          <g
            opacity={interaction?.kind === 'stopcock' ? 0.95 : 0.48}
            pointerEvents="none"
          >
            <path
              d={`M ${layout.stopcockPivot.x + 31} ${layout.stopcockPivot.y} A 31 31 0 0 1 ${layout.stopcockPivot.x} ${layout.stopcockPivot.y + 31}`}
              fill="none"
              stroke={
                activeValveMode === 'fast'
                  ? '#0284C7'
                  : activeValveMode === 'slow'
                    ? '#06B6D4'
                    : '#64748B'
              }
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <text
              x={layout.stopcockPivot.x + 41}
              y={layout.stopcockPivot.y + 4}
              fill="#475569"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              0°
            </text>
            <text
              x={layout.stopcockPivot.x + 28}
              y={layout.stopcockPivot.y + 28}
              fill="#0891B2"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              45°
            </text>
            <text
              x={layout.stopcockPivot.x + 12}
              y={layout.stopcockPivot.y + 42}
              fill="#0284C7"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              90°
            </text>
          </g>

          {/* OVERSIZED INTERACTIVE STOPCOCK HANDLE (0° horizontal closed -> 45° slow drip -> 90° vertical fast stream) */}
          <g
            data-testid="titration-stopcock-handle"
            data-tour="titration-burette-controls"
            role="slider"
            tabIndex={0}
            aria-label={
              isAr
                ? 'صنبور السحاحة: اسحب للتدوير بين مغلق وتنقيط بطيء وتدفق سريع، أو انقر لقطرة واحدة'
                : 'Burette Stopcock: drag to rotate from 0° closed to 45° slow drip to 90° fast stream, or tap for 1 single drop'
            }
            aria-valuemin={0}
            aria-valuemax={90}
            aria-valuenow={stopcockAngleDeg}
            onPointerDown={handleStartStopcock}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStopcockSingleDrop();
              }
            }}
            style={{ cursor: interaction?.kind === 'stopcock' ? 'grabbing' : 'grab' }}
          >
            {/* Large Invisible Thumb Hit Target */}
            <circle
              cx={layout.stopcockPivot.x + 14}
              cy={layout.stopcockPivot.y + 8}
              r="34"
              fill="transparent"
            />
            {/* Rotating Butterfly Valve Wing */}
            <g
              transform={`translate(${layout.stopcockPivot.x}, ${layout.stopcockPivot.y}) rotate(${displayStopcockAngle})`}
            >
              <rect
                x="-6"
                y="-9"
                width="44"
                height="18"
                rx="9"
                fill={
                  activeValveMode === 'fast'
                    ? '#0284C7'
                    : activeValveMode === 'slow'
                      ? '#06B6D4'
                      : '#0EA5E9'
                }
                stroke="#0369A1"
                strokeWidth="2"
              />
              {/* Grip ridges on thumb paddle */}
              <line x1="16" y1="-5" x2="16" y2="5" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="22" y1="-5" x2="22" y2="5" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="28" y1="-5" x2="28" y2="5" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="0" cy="0" r="4.5" fill="#E0F2FE" stroke="#0369A1" strokeWidth="1.4" />
            </g>
          </g>

          {/* Continuous Fast Stream Jet */}
          {flowMode === 'fast' && (
            <motion.line
              x1={layout.buretteCx}
              y1={layout.nozzleTipY}
              x2={layout.buretteCx}
              y2={flaskLiquidTopY + 4}
              stroke="#38BDF8"
              strokeWidth="3.2"
              strokeDasharray="8 4"
              animate={{ strokeDashoffset: [0, -24] }}
              transition={{ duration: 0.32, repeat: Infinity, ease: 'linear' }}
            />
          )}

          {/* Falling Single / Slow Titrant Droplet */}
          {fallingDropKey > 0 && flowMode !== 'fast' && (
            <motion.path
              key={fallingDropKey}
              d={`M ${layout.buretteCx} ${layout.nozzleTipY} Q ${layout.buretteCx + 4.5} ${layout.nozzleTipY + 7} ${layout.buretteCx} ${layout.nozzleTipY + 11} Q ${layout.buretteCx - 4.5} ${layout.nozzleTipY + 7} ${layout.buretteCx} ${layout.nozzleTipY} Z`}
              fill="#0EA5E9"
              initial={{ y: 0, opacity: 1 }}
              animate={{ y: flaskLiquidTopY - layout.nozzleTipY, opacity: [1, 1, 0] }}
              transition={{ duration: 0.26, ease: 'easeIn' }}
            />
          )}

          {/* Falling Colored Indicator Drop */}
          {indicatorDropAnim && (
            <motion.circle
              key={indicatorDropAnim.key}
              cx={layout.flaskCx}
              cy={layout.flaskTopY + 2}
              r="4.5"
              fill={indicatorDropAnim.color}
              initial={{ y: 0, opacity: 1 }}
              animate={{ y: flaskLiquidTopY - layout.flaskTopY, opacity: [1, 1, 0] }}
              transition={{ duration: 0.34, ease: 'easeIn' }}
            />
          )}

          {/* Subtle Glowing Drop-Zone Ring ONLY when holding a valid indicator dropper bottle */}
          {draggingDropper && (
            <g pointerEvents="none">
              <ellipse
                cx={layout.flaskCx}
                cy={layout.flaskTopY + 2}
                rx="32"
                ry="12"
                fill={draggingDropper.overFlask ? '#0EA5E9' : '#38BDF8'}
                fillOpacity={draggingDropper.overFlask ? 0.22 : 0.1}
                stroke={draggingDropper.overFlask ? '#0284C7' : '#38BDF8'}
                strokeWidth="2.2"
                strokeDasharray="6 4"
              />
              <text
                x={layout.flaskCx}
                y={layout.flaskTopY - 14}
                textAnchor="middle"
                fill="#0369A1"
                fontSize="12"
                fontWeight="800"
              >
                {draggingDropper.overFlask
                  ? isAr
                    ? `يُقطّر (${state.indicatorDrops}/${TITRATION_MAX_INDICATOR_DROPS})`
                    : `Dripping (${state.indicatorDrops}/${TITRATION_MAX_INDICATOR_DROPS})`
                  : isAr
                    ? 'أفلت أو ثبّت هنا'
                    : 'Hold here to drip'}
              </text>
            </g>
          )}

          {/* 250 mL INTERACTIVE SWIRLABLE ERLENMEYER FLASK */}
          <motion.g
            data-testid="titration-flask-target"
            onPointerDown={handleStartFlaskSwirl}
            animate={{ rotate: flaskTiltDeg }}
            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
            style={{
              transformOrigin: `${layout.flaskCx}px ${layout.flaskBaseY}px`,
              cursor: interaction?.kind === 'flask' ? 'grabbing' : 'grab',
            }}
          >
            {/* Solution Fill + Localized Swirl Plume clipped to Flask Interior */}
            <g clipPath="url(#titrFlaskClip)">
              <rect
                x={layout.flaskCx - 66}
                y={flaskLiquidTopY}
                width="132"
                height={layout.flaskBaseY + 12 - flaskLiquidTopY}
                fill={appearance.bulkFillRgba}
                style={{ transition: 'fill 160ms ease-out' }}
              />
              <ellipse
                cx={layout.flaskCx}
                cy={flaskLiquidTopY}
                rx={38 + ((layout.flaskBaseY - 38 - flaskLiquidTopY) / 26) * 5}
                ry="4.8"
                fill={appearance.surfaceFillRgba}
              />

              {/* Localized Swirl Plume (lingers 2–3s near equivalence!) */}
              {state.swirlIntensity > 0.04 && (
                <g
                  data-testid="titration-swirl-plume"
                  opacity={Math.min(1, state.swirlIntensity * 1.15)}
                >
                  <ellipse
                    cx={layout.flaskCx}
                    cy={flaskLiquidTopY + 16}
                    rx={16 + state.swirlIntensity * 24}
                    ry={10 + state.swirlIntensity * 13}
                    fill="url(#titrSwirlPlume)"
                  />
                  <path
                    d={`M ${layout.flaskCx - 15} ${flaskLiquidTopY + 12} Q ${layout.flaskCx} ${flaskLiquidTopY + 26} ${layout.flaskCx + 16} ${flaskLiquidTopY + 14} T ${layout.flaskCx - 8} ${flaskLiquidTopY + 28}`}
                    fill="none"
                    stroke={appearance.swirlStrokeRgba}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    opacity={0.82}
                  />
                </g>
              )}
            </g>

            {/* Borosilicate Flask Outline */}
            <path
              d={`M ${layout.flaskCx - 17} ${layout.flaskTopY} L ${layout.flaskCx - 17} ${layout.flaskTopY + 32} L ${layout.flaskCx - 58} ${layout.flaskBaseY - 10} Q ${layout.flaskCx - 62} ${layout.flaskBaseY} ${layout.flaskCx - 48} ${layout.flaskBaseY} L ${layout.flaskCx + 48} ${layout.flaskBaseY} Q ${layout.flaskCx + 62} ${layout.flaskBaseY} ${layout.flaskCx + 58} ${layout.flaskBaseY - 10} L ${layout.flaskCx + 17} ${layout.flaskTopY + 32} L ${layout.flaskCx + 17} ${layout.flaskTopY}`}
              fill="transparent"
              stroke="#475569"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Flask Rim */}
            <rect
              x={layout.flaskCx - 22}
              y={layout.flaskTopY - 4}
              width="44"
              height="6"
              rx="3"
              fill="#F8FAFC"
              stroke="#475569"
              strokeWidth="1.6"
            />
            <text
              x={layout.flaskCx + 24}
              y={layout.flaskBaseY - 10}
              textAnchor="end"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              250 mL
            </text>
          </motion.g>

          {/* Subtle Drag-Flask-to-Swirl Hint */}
          <text
            x={layout.flaskCx}
            y={layout.flaskBaseY + 32}
            textAnchor="middle"
            fill={nearEquivalence ? '#B45309' : '#64748B'}
            fontSize="11.5"
            fontWeight="800"
          >
            {nearEquivalence
              ? isAr
                ? '⚠ قريب من التكافؤ — حرّك الدورق بلطف!'
                : '⚠ Near equivalence — swirl flask gently!'
              : isAr
                ? 'اسحب الدورق يميناً ويساراً للتحريك'
                : 'Drag flask side-to-side to swirl'}
          </text>
        </g>

        {/* ================= INTEGRATED OPTICAL MENISCUS ZOOM LENS & LIVE TELEMETRY ================= */}
        <g data-testid="titration-meniscus-loupe">
          {/* Loupe Title */}
          <text
            x={layout.loupeCenter.x}
            y={layout.loupeCenter.y - layout.loupeRadius - 12}
            textAnchor="middle"
            fill="#334155"
            fontSize="13"
            fontWeight="800"
          >
            {t('titration.loupeTitle')}
          </text>

          {/* Connector Sightline from Burette Meniscus to Loupe */}
          <line
            x1={layout.buretteCx + 12}
            y1={buretteLiquidTopY}
            x2={layout.loupeCenter.x - layout.loupeRadius - 4}
            y2={layout.loupeCenter.y}
            stroke="#0EA5E9"
            strokeWidth="1.4"
            strokeDasharray="4 3"
            opacity="0.65"
          />

          {/* Magnified Optical Lens Interior */}
          <g clipPath="url(#titrLoupeClip)">
            <rect
              x={layout.loupeCenter.x - layout.loupeRadius}
              y={layout.loupeCenter.y - layout.loupeRadius}
              width={layout.loupeRadius * 2}
              height={layout.loupeRadius * 2}
              fill="#F8FAFC"
            />
            <rect
              x={layout.loupeCenter.x - 36}
              y={layout.loupeCenter.y - layout.loupeRadius}
              width="72"
              height={layout.loupeRadius * 2}
              fill="#FFFFFF"
            />
            {/* Concave Liquid Column */}
            <path
              d={`M ${layout.loupeCenter.x - 36} ${layout.loupeCenter.y - 8} Q ${layout.loupeCenter.x} ${layout.loupeCenter.y + 8} ${layout.loupeCenter.x + 36} ${layout.loupeCenter.y - 8} L ${layout.loupeCenter.x + 36} ${layout.loupeCenter.y + layout.loupeRadius} L ${layout.loupeCenter.x - 36} ${layout.loupeCenter.y + layout.loupeRadius} Z`}
              fill="#38BDF8"
              fillOpacity="0.34"
            />
            {/* Concave Meniscus Rim (bottom tangent strictly at loupeCenter.y) */}
            <path
              d={`M ${layout.loupeCenter.x - 36} ${layout.loupeCenter.y - 8} Q ${layout.loupeCenter.x} ${layout.loupeCenter.y + 8} ${layout.loupeCenter.x + 36} ${layout.loupeCenter.y - 8}`}
              fill="none"
              stroke="#0369A1"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Glass Tube Walls */}
            <line
              x1={layout.loupeCenter.x - 36}
              y1={layout.loupeCenter.y - layout.loupeRadius}
              x2={layout.loupeCenter.x - 36}
              y2={layout.loupeCenter.y + layout.loupeRadius}
              stroke="#64748B"
              strokeWidth="2.2"
            />
            <line
              x1={layout.loupeCenter.x + 36}
              y1={layout.loupeCenter.y - layout.loupeRadius}
              x2={layout.loupeCenter.x + 36}
              y2={layout.loupeCenter.y + layout.loupeRadius}
              stroke="#64748B"
              strokeWidth="2.2"
            />
            {/* 0.1 mL Precision Graduations */}
            {loupeTicks.map((tk) => (
              <g key={tk.val.toFixed(1)}>
                <line
                  x1={layout.loupeCenter.x - 33}
                  y1={tk.y}
                  x2={layout.loupeCenter.x - (tk.isMajor ? 6 : tk.isHalf ? 14 : 21)}
                  y2={tk.y}
                  stroke="#0F172A"
                  strokeWidth={tk.isMajor ? 1.7 : 1}
                  opacity={tk.isMajor ? 0.92 : 0.65}
                />
                {tk.isMajor && (
                  <text
                    x={layout.loupeCenter.x + 12}
                    y={tk.y + 4.5}
                    fill="#0F172A"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    paintOrder="stroke"
                    fontSize="13"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {tk.val.toFixed(0)}
                  </text>
                )}
              </g>
            ))}
            {/* Red Eye-Level Calibration Reticle */}
            <line
              x1={layout.loupeCenter.x - layout.loupeRadius}
              y1={layout.loupeCenter.y}
              x2={layout.loupeCenter.x + layout.loupeRadius}
              y2={layout.loupeCenter.y}
              stroke="#EF4444"
              strokeWidth="1.4"
              strokeDasharray="4 2"
            />
          </g>

          {/* Outer Loupe Bezel Ring */}
          <circle
            cx={layout.loupeCenter.x}
            cy={layout.loupeCenter.y}
            r={layout.loupeRadius}
            fill="none"
            stroke="#1E293B"
            strokeWidth="3"
          />

          {/* Digital Volume Readout Badge */}
          <g data-testid="titration-meniscus-readout">
            <rect
              x={layout.loupeCenter.x - 58}
              y={layout.loupeCenter.y + layout.loupeRadius + 10}
              width="116"
              height="32"
              rx="10"
              fill="#0F172A"
              stroke="#334155"
              strokeWidth="1.5"
            />
            <text
              x={layout.loupeCenter.x}
              y={layout.loupeCenter.y + layout.loupeRadius + 31}
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="16"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              {state.volumeDispensedMl.toFixed(2)} mL
            </text>
          </g>

          {/* Live Stopcock Valve Status Readout */}
          <g>
            <rect
              x={layout.loupeCenter.x - 68}
              y={layout.loupeCenter.y + layout.loupeRadius + 50}
              width="136"
              height="28"
              rx="8"
              fill={
                activeValveMode === 'fast'
                  ? '#E0F2FE'
                  : activeValveMode === 'slow'
                    ? '#ECFEFF'
                    : '#F8FAFC'
              }
              stroke={
                activeValveMode === 'fast'
                  ? '#0284C7'
                  : activeValveMode === 'slow'
                    ? '#06B6D4'
                    : '#CBD5E1'
              }
              strokeWidth="1.4"
            />
            <text
              x={layout.loupeCenter.x}
              y={layout.loupeCenter.y + layout.loupeRadius + 68}
              textAnchor="middle"
              fill="#0F172A"
              fontSize="11.5"
              fontWeight="800"
            >
              {valveModeText}
            </text>
          </g>

          {/* Indicator Drops Status Chip */}
          <g data-testid="titration-indicator-status">
            <rect
              x={layout.loupeCenter.x - 68}
              y={layout.loupeCenter.y + layout.loupeRadius + 86}
              width="136"
              height="30"
              rx="8"
              fill={
                state.indicatorDrops >= TITRATION_MIN_INDICATOR_DROPS
                  ? '#ECFDF5'
                  : '#FFFBEB'
              }
              stroke={
                state.indicatorDrops >= TITRATION_MIN_INDICATOR_DROPS
                  ? '#10B981'
                  : '#F59E0B'
              }
              strokeWidth="1.4"
            />
            <text
              x={layout.loupeCenter.x}
              y={layout.loupeCenter.y + layout.loupeRadius + 105}
              textAnchor="middle"
              fill={
                state.indicatorDrops >= TITRATION_MIN_INDICATOR_DROPS
                  ? '#065F46'
                  : '#92400E'
              }
              fontSize="11.5"
              fontWeight="800"
            >
              {state.indicatorDrops > 0
                ? isAr
                  ? `الكاشف: ${state.indicatorDrops} قطرات ✓`
                  : `Indicator: ${state.indicatorDrops} drops ✓`
                : isAr
                  ? 'أضف 2–3 قطرات كاشف'
                  : 'Add 2–3 indicator drops'}
            </text>
          </g>
        </g>

        {/* ================= DOCKED INDICATOR DROPPER BOTTLES ================= */}
        {INDICATOR_ORDER.map((id) => {
          const home = layout.bottles[id];
          const isBeingDragged = draggingDropper?.indicator === id;
          return (
            <g
              key={id}
              data-testid={`titration-bottle-${id}`}
              opacity={isBeingDragged ? 0.25 : 1}
              onPointerDown={(e) => handleStartDropper(id, e)}
            >
              {renderDropperBottle(id, home.x, home.y, false, false, false)}
            </g>
          );
        })}

        {/* ================= ACTIVELY DRAGGED DROPPER BOTTLE (TOP Z-LAYER) ================= */}
        {draggingDropper &&
          renderDropperBottle(
            draggingDropper.indicator,
            draggingDropper.pos.x,
            draggingDropper.pos.y,
            true,
            draggingDropper.overFlask,
            draggingDropper.bulbSqueeze
          )}
      </svg>
    </div>
  );
}

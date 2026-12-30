import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  USP81_STOCK_VOLUME_ML,
  Usp81State,
  computeBalanceDisplayGrams,
  getUsp81Profile,
  isStockSolutionReady,
  isWeightInSpec,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  distance2D,
  isPointInRect,
} from '../../utils/kineticPointer';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface Usp81Scene1WeighingProps {
  state: Usp81State;
  onPlaceBoat: () => void;
  onTareBalance: () => void;
  onDispensePowder: () => 'dispensed' | 'no-boat' | 'not-tared' | 'already-transferred' | 'over-limit';
  onTransferPowder: () => 'transferred' | 'weight-out-of-spec' | 'already-transferred';
  onPourDiluent: (deltaMl: number) => 'poured' | 'filled' | 'no-powder';
  onSwirlFlask: (deltaProgress: number) => void;
  onProceedToDilution: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

type ActiveDragKind = 'boat' | 'spatula' | 'bottle' | 'flask';

interface ActiveDrag {
  kind: ActiveDragKind;
  pos: Point2D;
}

const DESKTOP_VB = { width: 820, height: 410 };

/**
 * Scene 1 — Analytical Weighing & 100 mL Stock Solution (400 µg/mL).
 * 100% Zero-Button Tactile Policy:
 * - Drag Weighing Boat onto Balance Pan -> tap real hardware TARE switch (0.0000 g).
 * - Drag Stainless Spatula into Reference Standard Vial -> hover/shake over Boat to dispense 40.0 mg (±0.5 mg).
 * - Drag weighed Boat over 100 mL Volumetric Flask to transfer powder.
 * - Drag USP Buffer Bottle over Flask & hold/tilt to bring to 100 mL mark.
 * - Drag/swirl Volumetric Flask gently to dissolve -> 400 µg/mL Stock Solution.
 */
export function Usp81Scene1Weighing({
  state,
  onPlaceBoat,
  onTareBalance,
  onDispensePowder,
  onTransferPowder,
  onPourDiluent,
  onSwirlFlask,
  onProceedToDilution,
  onWarn,
}: Usp81Scene1WeighingProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';

  const profile = getUsp81Profile(state.mode);
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;

  const [spatulaLoaded, setSpatulaLoaded] = useState(false);
  const [pouringStream, setPouringStream] = useState(false);
  const [powderFalling, setPowderFalling] = useState(false);
  const [flaskTiltDeg, setFlaskTiltDeg] = useState(0);

  const lastDispenseAtRef = useRef(0);
  const lastPourAtRef = useRef(0);
  const lastSwirlPtRef = useRef<Point2D | null>(null);
  const warnThrottleRef = useRef(0);

  const weightInSpec = isWeightInSpec(state.weighedMg, state.mode);
  const overWeighed = state.weighedMg > profile.targetWeightMg + profile.weightToleranceMg;
  const stockReady = isStockSolutionReady(state);
  const needsSwirl =
    state.powderInFlask && state.diluentVolMl >= USP81_STOCK_VOLUME_ML && !state.stockReady;
  const displayGrams = computeBalanceDisplayGrams(state);

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        balanceRect: { x: 14, y: 18, width: 214, height: 274 } as Rect2D,
        panCenter: { x: 121, y: 144 },
        panDropZone: { x: 36, y: 50, width: 170, height: 126 } as Rect2D,
        tareBtn: { x: 158, y: 218, width: 58, height: 34 } as Rect2D,
        flaskCenter: { x: 326, y: 174 },
        flaskMouthZone: { x: 256, y: 36, width: 140, height: 150 } as Rect2D,
        flaskHitZone: { x: 248, y: 50, width: 154, height: 230 } as Rect2D,
        tray: { x: 12, y: 306, width: 396, height: 242 } as Rect2D,
        boatHome: { x: 112, y: 374 },
        vialRect: { x: 218, y: 326, width: 178, height: 96 } as Rect2D,
        vialCenter: { x: 307, y: 374 },
        spatulaHome: { x: 112, y: 486 },
        bottleHome: { x: 307, y: 486 },
        cardW: 178,
        cardH: 96,
      };
    }
    return {
      balanceRect: { x: 28, y: 20, width: 350, height: 248 } as Rect2D,
      panCenter: { x: 203, y: 148 },
      panDropZone: { x: 80, y: 42, width: 246, height: 132 } as Rect2D,
      tareBtn: { x: 286, y: 202, width: 74, height: 38 } as Rect2D,
      flaskCenter: { x: 604, y: 162 },
      flaskMouthZone: { x: 516, y: 22, width: 176, height: 146 } as Rect2D,
      flaskHitZone: { x: 514, y: 36, width: 180, height: 224 } as Rect2D,
      tray: { x: 16, y: 284, width: 788, height: 114 } as Rect2D,
      boatHome: { x: 117, y: 341 },
      vialRect: { x: 220, y: 296, width: 182, height: 90 } as Rect2D,
      vialCenter: { x: 311, y: 341 },
      spatulaHome: { x: 506, y: 341 },
      bottleHome: { x: 700, y: 341 },
      cardW: 180,
      cardH: 90,
    };
  }, [isPortrait]);

  const safeWarn = useCallback(
    (msg: BilingualMessage) => {
      const now = Date.now();
      if (now - warnThrottleRef.current > 1100) {
        warnThrottleRef.current = now;
        labAudio.playFailureTone();
        onWarn(msg);
      }
    },
    [onWarn]
  );

  const safeCapture = (pointerId: number) => {
    safeSetPointerCapture(svgRef.current, pointerId);
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  // Continuous hold-to-dispense (spatula over boat) & hold-to-pour (bottle over flask)
  useEffect(() => {
    if (!drag) {
      setPouringStream(false);
      setPowderFalling(false);
      return;
    }

    if (drag.kind === 'spatula' && spatulaLoaded && state.boatOnPan && state.tared && !state.powderInFlask) {
      const overPan = isPointInRect(drag.pos, layout.panDropZone);
      const reachedTarget = state.weighedMg >= profile.targetWeightMg;
      setPowderFalling(overPan && !overWeighed && !reachedTarget);
      if (!overPan || reachedTarget) return;

      const timer = window.setInterval(() => {
        const cur = dragRef.current;
        if (!cur || cur.kind !== 'spatula') return;
        if (!isPointInRect(cur.pos, layout.panDropZone)) return;
        const now = Date.now();
        if (now - lastDispenseAtRef.current < 240) return;
        lastDispenseAtRef.current = now;
        const status = onDispensePowder();
        if (status === 'dispensed') {
          labAudio.playClick();
        } else if (status === 'over-limit') {
          safeWarn(
            {
              ar: `تجاوزت الوزن المستهدف (${profile.targetWeightMg.toFixed(1)} ± ${profile.weightToleranceMg} mg) — اضغط زر TARE لإعادة التصفير.`,
              en: `Exceeded target mass (${profile.targetWeightMg.toFixed(1)} ± ${profile.weightToleranceMg} mg) — press TARE to re-zero.`,
            }
          );
        }
      }, 130);
      return () => window.clearInterval(timer);
    }

    if (drag.kind === 'bottle' && state.powderInFlask && state.diluentVolMl < USP81_STOCK_VOLUME_ML) {
      const overFlask = isPointInRect(drag.pos, layout.flaskMouthZone);
      setPouringStream(overFlask);
      if (!overFlask) return;

      const timer = window.setInterval(() => {
        const cur = dragRef.current;
        if (!cur || cur.kind !== 'bottle') return;
        if (!isPointInRect(cur.pos, layout.flaskMouthZone)) return;
        const now = Date.now();
        if (now - lastPourAtRef.current < 110) return;
        lastPourAtRef.current = now;
        const status = onPourDiluent(12.5);
        if (status === 'poured' || status === 'filled') {
          labAudio.playLiquidPour();
        }
      }, 110);
      return () => window.clearInterval(timer);
    }

    setPouringStream(false);
    setPowderFalling(false);
  }, [
    drag,
    spatulaLoaded,
    state.boatOnPan,
    state.tared,
    state.powderInFlask,
    state.weighedMg,
    state.diluentVolMl,
    overWeighed,
    layout.panDropZone,
    layout.flaskMouthZone,
    onDispensePowder,
    onPourDiluent,
    safeWarn,
    profile.targetWeightMg,
    profile.weightToleranceMg,
    isAr,
  ]);

  const handleStartDrag = (kind: ActiveDragKind) => (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (stockReady) return;
    if (kind === 'boat' && state.powderInFlask) return;
    if (kind === 'boat' && state.boatOnPan && !weightInSpec) {
      safeWarn(
        { ar: state.tared
            ? 'أضف مسحوق المعيار بالملوق حتى تصل إلى 40.0 mg (±0.5 mg) قبل نقل القارب للدورق.'
            : 'اضغط زر TARE لتصفير الميزان أولاً، ثم زن 40.0 mg بالملوق.', en: state.tared
            ? 'Weigh 40.0 mg (±0.5 mg) with the spatula before transferring the boat to the flask.'
            : 'Press TARE on the balance first, then weigh 40.0 mg using the spatula.' }
      );
      return;
    }
    if (kind === 'flask' && !needsSwirl) return;

    safeCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvgPt(e);
    if (kind === 'flask') {
      lastSwirlPtRef.current = pt;
    }
    setDrag({ kind, pos: pt });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'spatula') {
      // Scoop powder when touching Reference Standard Vial
      if (!spatulaLoaded && distance2D(pt, layout.vialCenter) <= (isPortrait ? 52 : 58)) {
        setSpatulaLoaded(true);
        labAudio.playClick();
      } else if (spatulaLoaded && isPointInRect(pt, layout.panDropZone) && state.weighedMg < profile.targetWeightMg) {
        // Shake/oscillate over boat also triggers responsive dispensing
        const moveDist = distance2D(pt, cur.pos);
        const now = Date.now();
        if (moveDist > 4 && now - lastDispenseAtRef.current >= 220) {
          lastDispenseAtRef.current = now;
          const status = onDispensePowder();
          if (status === 'dispensed') {
            labAudio.playClick();
          } else if (status === 'not-tared') {
            safeWarn(
              { ar: 'اضغط زر TARE على الميزان لتصفير وزن القارب (0.0000 g) قبل إضافة المسحوق.', en: 'Press TARE on the balance to zero the boat (0.0000 g) before dispensing powder.' }
            );
          } else if (status === 'no-boat') {
            safeWarn(
              { ar: 'ضع قارب الوزن على كفة الميزان أولاً.', en: 'Place the weighing boat onto the balance pan first.' }
            );
          } else if (status === 'over-limit') {
            safeWarn(
              {
                ar: `تجاوزت ${(profile.targetWeightMg + profile.weightToleranceMg).toFixed(1)} mg — اضغط TARE على الميزان لإعادة التصفير.`,
                en: `Over ${(profile.targetWeightMg + profile.weightToleranceMg).toFixed(1)} mg — press TARE on the balance to reset.`,
              }
            );
          }
        }
      }
    } else if (cur.kind === 'bottle') {
      if (isPointInRect(pt, layout.flaskMouthZone)) {
        if (!state.powderInFlask) {
          safeWarn(
            { ar: 'انقل قارب الوزن الذي يحوي 40.0 mg من المسحوق إلى الدورق الحجمي أولاً.', en: 'Transfer the weighed 40.0 mg Reference Standard powder into the volumetric flask first.' }
          );
        }
      }
    } else if (cur.kind === 'flask' && needsSwirl) {
      const prev = lastSwirlPtRef.current ?? pt;
      const dx = pt.x - prev.x;
      const dist = Math.abs(dx) + Math.abs(pt.y - prev.y) * 0.4;
      setFlaskTiltDeg(Math.max(-14, Math.min(14, dx * 0.9)));
      if (dist >= 6) {
        lastSwirlPtRef.current = pt;
        onSwirlFlask(Math.min(20, dist * 0.48));
      }
    }

    setDrag({ kind: cur.kind, pos: pt });
  };

  const handleCancelDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    lastSwirlPtRef.current = null;
    setFlaskTiltDeg(0);
    setPouringStream(false);
    setPowderFalling(false);
    setDrag(null);
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }

    if (cur.kind === 'boat') {
      if (!state.boatOnPan && isPointInRect(cur.pos, layout.panDropZone)) {
        labAudio.playPipetteSnap();
        onPlaceBoat();
      } else if (state.boatOnPan && weightInSpec && isPointInRect(cur.pos, layout.flaskMouthZone)) {
        const res = onTransferPowder();
        if (res === 'transferred') {
          labAudio.playLiquidPour();
        }
      }
    } else if (cur.kind === 'spatula') {
      if (spatulaLoaded && isPointInRect(cur.pos, layout.panDropZone)) {
        const status = onDispensePowder();
        if (status === 'dispensed') labAudio.playClick();
      }
    } else if (cur.kind === 'bottle') {
      if (state.powderInFlask && isPointInRect(cur.pos, layout.flaskMouthZone)) {
        onPourDiluent(15);
      }
    }

    lastSwirlPtRef.current = null;
    setFlaskTiltDeg(0);
    setPouringStream(false);
    setPowderFalling(false);
    setDrag(null);
  };

  const draggingBoat = drag?.kind === 'boat';
  const draggingSpatula = drag?.kind === 'spatula';
  const draggingBottle = drag?.kind === 'bottle';
  const draggingFlask = drag?.kind === 'flask';

  const boatPos: Point2D = draggingBoat
    ? drag.pos
    : state.boatOnPan
      ? { x: layout.panCenter.x, y: layout.panCenter.y - 10 }
      : layout.boatHome;

  const spatulaPos: Point2D = draggingSpatula ? drag.pos : layout.spatulaHome;
  const bottlePos: Point2D = draggingBottle ? drag.pos : layout.bottleHome;
  const bottleTilted = draggingBottle && isPointInRect(bottlePos, layout.flaskMouthZone);
  const boatTilted =
    draggingBoat && state.boatOnPan && weightInSpec && isPointInRect(boatPos, layout.flaskMouthZone);

  const fillFrac = Math.min(1, state.diluentVolMl / USP81_STOCK_VOLUME_ML);
  const powderColor = state.mode === 'antifungal' ? '#FDE68A' : '#F8FAFC';
  const stockLiquidColor = state.mode === 'antifungal' ? '#F59E0B' : '#0284C7';

  // Next active target cue for clear visual affordance (hidden strictly in Exam mode)
  const stepCue = isExamMode
    ? 'none'
    : !state.boatOnPan && !state.powderInFlask
      ? 'place-boat'
      : state.boatOnPan && !state.tared
        ? 'tare'
        : state.boatOnPan && !weightInSpec
          ? 'weigh'
          : state.boatOnPan && weightInSpec
            ? 'transfer'
            : state.diluentVolMl < USP81_STOCK_VOLUME_ML
              ? 'pour'
              : !state.stockReady
                ? 'swirl'
                : 'done';

  return (
    <div
      data-testid="usp81-scene-1"
      className="flex-1 min-h-0 flex flex-col items-center justify-between gap-2 overflow-hidden"
    >
      <div
        data-tour="usp81-weigh"
        className="flex-1 min-h-0 w-full max-w-5xl flex items-center justify-center relative"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleFinishDrag}
          onPointerCancel={handleCancelDrag}
          onLostPointerCapture={() => handleCancelDrag()}
          className="w-full h-full max-h-full touch-none select-none rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm"
          role="img"
          aria-label={
            isAr
              ? 'طاولة الوزن التحليلي وتحضير المحلول الأم 400 ميكروغرام/مل'
              : 'Analytical weighing and 400 µg/mL stock solution preparation workbench'
          }
        >
          <defs>
            <linearGradient id="usp81FlaskGlass" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#F1F5F9" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.7" />
            </linearGradient>
            <clipPath id="usp81FlaskClip">
              <path
                d={`M ${layout.flaskCenter.x - 14} ${layout.flaskCenter.y - 102}
                   L ${layout.flaskCenter.x + 14} ${layout.flaskCenter.y - 102}
                   L ${layout.flaskCenter.x + 14} ${layout.flaskCenter.y - 26}
                   C ${layout.flaskCenter.x + 56} ${layout.flaskCenter.y - 6}
                     ${layout.flaskCenter.x + 62} ${layout.flaskCenter.y + 42}
                     ${layout.flaskCenter.x + 48} ${layout.flaskCenter.y + 68}
                   L ${layout.flaskCenter.x - 48} ${layout.flaskCenter.y + 68}
                   C ${layout.flaskCenter.x - 62} ${layout.flaskCenter.y + 42}
                     ${layout.flaskCenter.x - 56} ${layout.flaskCenter.y - 6}
                     ${layout.flaskCenter.x - 14} ${layout.flaskCenter.y - 26} Z`}
              />
            </clipPath>
          </defs>

          {/* ==================== TOP LEFT: ANALYTICAL BALANCE (0.0001 g) ==================== */}
          <g data-testid="usp81-analytical-balance">
            {/* Outer Balance Card */}
            <rect
              x={layout.balanceRect.x}
              y={layout.balanceRect.y}
              width={layout.balanceRect.width}
              height={layout.balanceRect.height}
              rx="18"
              fill="#F8FAFC"
              stroke={stepCue === 'place-boat' || stepCue === 'tare' || stepCue === 'weigh' ? '#0284C7' : '#CBD5E1'}
              strokeWidth="1.6"
            />
            {/* Balance Header Label */}
            <text
              x={layout.balanceRect.x + layout.balanceRect.width / 2}
              y={layout.balanceRect.y + 22}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize={isPortrait ? '13.5' : '14.5'}
              fontWeight="800"
            >
              {isAr ? 'ميزان تحليلي (0.0001 g)' : 'Analytical Balance (0.0001 g)'}
            </text>

            {/* Glass Draft Shield Chamber */}
            <rect
              x={layout.balanceRect.x + (isPortrait ? 18 : 44)}
              y={layout.balanceRect.y + 34}
              width={layout.balanceRect.width - (isPortrait ? 36 : 88)}
              height={isPortrait ? 128 : 118}
              rx="10"
              fill="#FFFFFF"
              fillOpacity="0.88"
              stroke={
                draggingBoat && !state.boatOnPan && isPointInRect(boatPos, layout.panDropZone)
                  ? '#0284C7'
                  : '#94A3B8'
              }
              strokeWidth={draggingBoat && !state.boatOnPan ? '2.4' : '1.6'}
              strokeDasharray={draggingBoat && !state.boatOnPan ? '6 4' : undefined}
            />
            {/* Stainless Pan Pedestal + Pan */}
            <rect
              x={layout.panCenter.x - 10}
              y={layout.panCenter.y + 4}
              width="20"
              height="16"
              fill="#94A3B8"
            />
            <ellipse
              cx={layout.panCenter.x}
              cy={layout.panCenter.y + 4}
              rx={isPortrait ? 52 : 64}
              ry="10"
              fill="#CBD5E1"
              stroke="#64748B"
              strokeWidth="1.6"
            />
            <ellipse
              cx={layout.panCenter.x}
              cy={layout.panCenter.y + 1}
              rx={isPortrait ? 46 : 58}
              ry="7.5"
              fill="#E2E8F0"
            />

            {/* Balance Front Console Base */}
            <rect
              x={layout.balanceRect.x + 12}
              y={layout.balanceRect.y + (isPortrait ? 174 : 162)}
              width={layout.balanceRect.width - 24}
              height={isPortrait ? 86 : 74}
              rx="14"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="1.6"
            />

            {/* Digital 4-Decimal LCD Readout */}
            <rect
              x={layout.balanceRect.x + 22}
              y={layout.balanceRect.y + (isPortrait ? 186 : 173)}
              width={layout.balanceRect.width - (isPortrait ? 98 : 122)}
              height={isPortrait ? 62 : 52}
              rx="9"
              fill="#0B1324"
              stroke={
                weightInSpec && state.boatOnPan
                  ? '#10B981'
                  : overWeighed
                    ? '#F59E0B'
                    : '#334155'
              }
              strokeWidth="1.6"
            />
            <text
              data-testid="usp81-balance-readout"
              x={layout.balanceRect.x + (isPortrait ? 28 : 32)}
              y={layout.balanceRect.y + (isPortrait ? 214 : 200)}
              textAnchor="start"
              direction="ltr"
              unicodeBidi="isolate"
              fill={
                weightInSpec && state.boatOnPan
                  ? '#34D399'
                  : overWeighed
                    ? '#FBBF24'
                    : '#38BDF8'
              }
              fontSize={isPortrait ? '17' : '21'}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              {`${displayGrams.toFixed(4)} g`}
            </text>
            <text
              x={layout.balanceRect.x + (isPortrait ? 28 : 32)}
              y={layout.balanceRect.y + (isPortrait ? 236 : 218)}
              textAnchor="start"
              direction={state.boatOnPan && !state.tared && isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#94A3B8"
              fontSize={isPortrait ? '10.5' : '12'}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {state.tared
                ? isExamMode
                  ? `${state.weighedMg.toFixed(1)} mg`
                  : `${state.weighedMg.toFixed(1)} / ${profile.targetWeightMg.toFixed(1)} mg`
                : state.boatOnPan
                  ? isAr
                    ? isPortrait
                      ? 'اضغط TARE'
                      : 'اضغط TARE للتصفير'
                    : 'Press TARE → 0.0000'
                  : isExamMode
                    ? '0.0000 g'
                    : isPortrait
                      ? `${profile.targetWeightMg.toFixed(1)} ±${profile.weightToleranceMg} mg`
                      : `Target: ${profile.targetWeightMg.toFixed(1)} ±${profile.weightToleranceMg} mg`}
            </text>

            {/* Real Hardware TARE Switch (Allowed Hardware Switch per tactilePolicy.ts) */}
            <g
              data-testid="usp81-balance-tare"
              role="button"
              tabIndex={0}
              aria-label={isAr ? 'زر تصفير الميزان TARE' : 'Balance hardware TARE key'}
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onClick={() => {
                labAudio.playClick();
                if (!state.boatOnPan) {
                  safeWarn(
                    { ar: 'ضع قارب الوزن على الكفة قبل الضغط على زر TARE.', en: 'Place the weighing boat on the pan before pressing TARE.' }
                  );
                  return;
                }
                onTareBalance();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onTareBalance();
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={layout.tareBtn.x}
                y={layout.tareBtn.y}
                width={layout.tareBtn.width}
                height={layout.tareBtn.height}
                rx="9"
                fill={stepCue === 'tare' || overWeighed ? '#0284C7' : '#334155'}
                stroke={stepCue === 'tare' || overWeighed ? '#38BDF8' : '#64748B'}
                strokeWidth="2"
              />
              <text
                x={layout.tareBtn.x + layout.tareBtn.width / 2}
                y={layout.tareBtn.y + layout.tareBtn.height / 2 + 5}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fill="#FFFFFF"
                fontSize={isPortrait ? '12.5' : '13.5'}
                fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
                fontWeight="800"
              >
                {isAr ? 'تصفير' : 'TARE'}
              </text>
            </g>
          </g>

          {/* ==================== TOP RIGHT: 100 mL VOLUMETRIC FLASK ==================== */}
          <g
            data-testid="usp81-volumetric-flask"
            onPointerDown={handleStartDrag('flask')}
            style={{ cursor: needsSwirl ? (draggingFlask ? 'grabbing' : 'grab') : 'default' }}
          >
            <rect
              x={isPortrait ? 238 : 412}
              y={isPortrait ? 18 : 20}
              width={isPortrait ? 170 : 380}
              height={isPortrait ? 274 : 248}
              rx="18"
              fill="#F8FAFC"
              stroke={
                stockReady
                  ? '#10B981'
                  : stepCue === 'transfer' || stepCue === 'pour' || stepCue === 'swirl'
                    ? '#0284C7'
                    : '#CBD5E1'
              }
              strokeWidth={stockReady || needsSwirl ? '2.2' : '1.6'}
            />

            <text
              x={isPortrait ? 323 : 602}
              y={isPortrait ? 40 : 42}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize={isPortrait ? '13.5' : '14.5'}
              fontWeight="800"
            >
              {isAr ? 'دورق حجمي 100 mL' : '100 mL Volumetric Flask'}
            </text>

            {/* Volumetric Flask Body (Rotates gently when swirling!) */}
            <g
              transform={`translate(${layout.flaskCenter.x}, ${layout.flaskCenter.y}) rotate(${flaskTiltDeg}) translate(${-layout.flaskCenter.x}, ${-layout.flaskCenter.y})`}
            >
              {/* Invisible Thumb Hit Box for Swirling */}
              <rect
                x={layout.flaskCenter.x - 74}
                y={layout.flaskCenter.y - 108}
                width="148"
                height="186"
                fill="transparent"
              />

              {/* Liquid Fill Clipped to Flask Interior */}
              <g clipPath="url(#usp81FlaskClip)">
                {fillFrac > 0 && (
                  <rect
                    x={layout.flaskCenter.x - 70}
                    y={layout.flaskCenter.y + 68 - fillFrac * 134}
                    width="140"
                    height={fillFrac * 134 + 8}
                    fill={stockLiquidColor}
                    fillOpacity={state.stockReady ? 0.36 : 0.22}
                  />
                )}
                {/* Powder Mound at Bottom before full dissolution */}
                {state.powderInFlask && !state.stockReady && (
                  <ellipse
                    cx={layout.flaskCenter.x}
                    cy={layout.flaskCenter.y + 63}
                    rx={Math.max(6, 22 * (1 - state.swirlProgress / 110))}
                    ry={Math.max(3, 8 * (1 - state.swirlProgress / 110))}
                    fill={powderColor}
                    stroke="#CBD5E1"
                    strokeWidth="1.2"
                  />
                )}
              </g>

              {/* Flask Glass Outline */}
              <path
                d={`M ${layout.flaskCenter.x - 14} ${layout.flaskCenter.y - 102}
                   L ${layout.flaskCenter.x + 14} ${layout.flaskCenter.y - 102}
                   L ${layout.flaskCenter.x + 14} ${layout.flaskCenter.y - 26}
                   C ${layout.flaskCenter.x + 56} ${layout.flaskCenter.y - 6}
                     ${layout.flaskCenter.x + 62} ${layout.flaskCenter.y + 42}
                     ${layout.flaskCenter.x + 48} ${layout.flaskCenter.y + 68}
                   L ${layout.flaskCenter.x - 48} ${layout.flaskCenter.y + 68}
                   C ${layout.flaskCenter.x - 62} ${layout.flaskCenter.y + 42}
                     ${layout.flaskCenter.x - 56} ${layout.flaskCenter.y - 6}
                     ${layout.flaskCenter.x - 14} ${layout.flaskCenter.y - 26} Z`}
                fill="url(#usp81FlaskGlass)"
                stroke="#334155"
                strokeWidth="2.2"
              />
              {/* Flask Lip */}
              <rect
                x={layout.flaskCenter.x - 18}
                y={layout.flaskCenter.y - 106}
                width="36"
                height="6"
                rx="3"
                fill="#E2E8F0"
                stroke="#334155"
                strokeWidth="1.6"
              />
              {/* 100 mL Calibration Mark on Neck */}
              <line
                x1={layout.flaskCenter.x - 16}
                y1={layout.flaskCenter.y - 66}
                x2={layout.flaskCenter.x + 16}
                y2={layout.flaskCenter.y - 66}
                stroke="#DC2626"
                strokeWidth="2.2"
              />
              <text
                x={layout.flaskCenter.x + 22}
                y={layout.flaskCenter.y - 62}
                textAnchor="start"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#DC2626"
                fontSize="11.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                100 mL
              </text>

              {/* Printed Flask Concentration Label */}
              <text
                x={layout.flaskCenter.x}
                y={layout.flaskCenter.y + 24}
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#0F172A"
                fontSize="13.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {state.stockReady
                  ? `${state.stockConcUgPerMl.toFixed(0)} µg/mL`
                  : `${Math.round(state.diluentVolMl)} mL`}
              </text>
              <text
                x={layout.flaskCenter.x}
                y={layout.flaskCenter.y + 42}
                textAnchor="middle"
                direction={
                  state.stockReady || needsSwirl ? (isAr ? 'rtl' : 'ltr') : 'ltr'
                }
                unicodeBidi="isolate"
                fill={state.stockReady ? '#047857' : '#475569'}
                fontSize="11.5"
                fontWeight="800"
              >
                {state.stockReady
                  ? isAr
                    ? 'محلول أم جاهز ✓'
                    : 'Stock Ready ✓'
                  : needsSwirl
                    ? isAr
                      ? `حرّك للإذابة ${state.swirlProgress}%`
                      : `Swirl ${state.swirlProgress}%`
                    : state.powderInFlask
                      ? `${state.weighedMg.toFixed(1)} mg`
                      : '100 mL'}
              </text>
            </g>

            {/* Animated Pouring Stream when Buffer Bottle is over Flask */}
            {pouringStream && (
              <line
                x1={layout.flaskCenter.x}
                y1={layout.flaskCenter.y - 110}
                x2={layout.flaskCenter.x}
                y2={layout.flaskCenter.y + 56 - fillFrac * 110}
                stroke={stockLiquidColor}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray="8 5"
                opacity="0.82"
              />
            )}

            {/* Status Caption at Bottom of Flask Card */}
            <text
              x={isPortrait ? 323 : 602}
              y={isPortrait ? 276 : 254}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill={state.stockReady ? '#047857' : '#0369A1'}
              fontSize={isPortrait ? '12' : '13'}
              fontWeight="800"
            >
              {state.stockReady
                ? isAr
                  ? `C = (${state.weighedMg.toFixed(1)}×${profile.certifiedPotencyUgPerMg})/100 = ${state.stockConcUgPerMl.toFixed(0)} µg/mL`
                  : `Stock Solution: ${state.stockConcUgPerMl.toFixed(0)} µg/mL ✓`
                : needsSwirl
                  ? isAr
                    ? 'اسحب الدورق يميناً ويساراً للإذابة'
                    : 'Drag flask side-to-side to swirl'
                  : state.powderInFlask
                    ? isAr
                      ? 'اسحب عبوة المنظم واملأ حتى 100 mL'
                      : 'Hold Buffer Bottle here to 100 mL'
                    : isExamMode
                      ? isAr
                        ? 'دورق حجمي للتحضير'
                        : 'Prepare stock solution'
                      : isAr
                        ? `انقل المسحوق (${profile.targetWeightMg.toFixed(1)} mg) هنا`
                        : `Transfer weighed ${profile.targetWeightMg.toFixed(1)} mg here`}
            </text>
          </g>

          {/* ==================== BOTTOM TRAY: BOAT, VIAL, SPATULA, USP BUFFER ==================== */}
          <rect
            x={layout.tray.x}
            y={layout.tray.y}
            width={layout.tray.width}
            height={layout.tray.height}
            rx="18"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* 1. Weighing Boat Home Slot */}
          <rect
            x={layout.boatHome.x - layout.cardW / 2}
            y={layout.boatHome.y - layout.cardH / 2}
            width={layout.cardW}
            height={layout.cardH}
            rx="14"
            fill="#FFFFFF"
            stroke={stepCue === 'place-boat' ? '#0284C7' : '#CBD5E1'}
            strokeWidth={stepCue === 'place-boat' ? '2.2' : '1.5'}
          />
          <text
            x={layout.boatHome.x}
            y={layout.boatHome.y + 24}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="13.5"
            fontWeight="800"
          >
            {isAr ? 'قارب الوزن' : 'Weighing Boat'}
          </text>
          <text
            x={layout.boatHome.x}
            y={layout.boatHome.y + 40}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#64748B"
            fontSize="11.5"
            fontWeight="700"
          >
            {state.powderInFlask
              ? isAr
                ? 'تم النقل ✓'
                : 'Transferred ✓'
              : state.boatOnPan
                ? isAr
                  ? 'على الكفة'
                  : 'On Balance Pan'
                : isAr
                  ? 'اسحب للكفة'
                  : 'Drag to Pan'}
          </text>

          {/* 2. Reference Standard Powder Vial */}
          <g data-testid="usp81-ref-std-vial">
            <rect
              x={layout.vialRect.x}
              y={layout.vialRect.y}
              width={layout.vialRect.width}
              height={layout.vialRect.height}
              rx="14"
              fill="#FFFFFF"
              stroke={stepCue === 'weigh' && !spatulaLoaded ? '#0284C7' : '#CBD5E1'}
              strokeWidth={stepCue === 'weigh' && !spatulaLoaded ? '2.4' : '1.5'}
            />
            {/* Amber Glass Reference Standard Vial */}
            <rect
              x={layout.vialCenter.x - 16}
              y={layout.vialCenter.y - 34}
              width="32"
              height="34"
              rx="5"
              fill="#92400E"
              fillOpacity="0.86"
              stroke="#78350F"
              strokeWidth="1.6"
            />
            <rect
              x={layout.vialCenter.x - 12}
              y={layout.vialCenter.y - 42}
              width="24"
              height="9"
              rx="2.5"
              fill="#1E293B"
            />
            <rect
              x={layout.vialCenter.x - 14}
              y={layout.vialCenter.y - 24}
              width="28"
              height="16"
              rx="2.5"
              fill="#FEF3C7"
            />
            <text
              x={layout.vialCenter.x}
              y={layout.vialCenter.y - 12}
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#78350F"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              RS
            </text>
            <text
              x={layout.vialCenter.x}
              y={layout.vialCenter.y + 18}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="13"
              fontWeight="800"
            >
              {isAr ? `معيار ${profile.mode === 'antibacterial' ? 'جنتاميسين' : 'نيستاتين'}` : `${profile.drugEn} Ref. Std`}
            </text>
            <text
              x={layout.vialCenter.x}
              y={layout.vialCenter.y + 36}
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0369A1"
              fontSize="12"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              {`${profile.certifiedPotencyUgPerMg} µg/mg · LOD ${profile.moisturePct}%`}
            </text>
          </g>

          {/* 3. Stainless Spatula Resting Card */}
          <rect
            x={layout.spatulaHome.x - layout.cardW / 2}
            y={layout.spatulaHome.y - layout.cardH / 2}
            width={layout.cardW}
            height={layout.cardH}
            rx="14"
            fill="#FFFFFF"
            stroke={stepCue === 'weigh' ? '#0284C7' : '#CBD5E1'}
            strokeWidth={stepCue === 'weigh' ? '2.2' : '1.5'}
          />
          <text
            x={layout.spatulaHome.x}
            y={layout.spatulaHome.y + 24}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="13.5"
            fontWeight="800"
          >
            {isAr ? 'ملوق فولاذي معقّم' : 'Stainless Spatula'}
          </text>
          <text
            x={layout.spatulaHome.x}
            y={layout.spatulaHome.y + 40}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill={spatulaLoaded ? '#0369A1' : '#64748B'}
            fontSize="11.5"
            fontWeight="700"
          >
            {spatulaLoaded
              ? isAr
                ? 'محمّل بالمسحوق · هُزّ فوق القارب'
                : 'Loaded · Shake over boat'
              : isAr
                ? 'اغرف من القارورة'
                : 'Scoop from vial'}
          </text>

          {/* 4. USP Buffer Bottle Resting Card */}
          <rect
            x={layout.bottleHome.x - layout.cardW / 2}
            y={layout.bottleHome.y - layout.cardH / 2}
            width={layout.cardW}
            height={layout.cardH}
            rx="14"
            fill="#FFFFFF"
            stroke={stepCue === 'pour' ? '#0284C7' : '#CBD5E1'}
            strokeWidth={stepCue === 'pour' ? '2.2' : '1.5'}
          />
          <text
            x={layout.bottleHome.x}
            y={layout.bottleHome.y + 24}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="13"
            fontWeight="800"
          >
            {isAr ? profile.diluentBottleShortAr : profile.diluentBottleShortEn}
          </text>
          <text
            x={layout.bottleHome.x}
            y={layout.bottleHome.y + 40}
            textAnchor="middle"
            direction="ltr"
            unicodeBidi="isolate"
            fill="#0369A1"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {profile.mediumPh}
          </text>

          {/* ==================== DRAGGABLE WEIGHING BOAT ==================== */}
          {!state.powderInFlask && (
            <g
              data-testid="usp81-weigh-boat"
              transform={`translate(${boatPos.x}, ${draggingBoat ? boatPos.y : state.boatOnPan ? boatPos.y : boatPos.y - 12})`}
              onPointerDown={handleStartDrag('boat')}
              style={{
                cursor:
                  !state.boatOnPan || weightInSpec
                    ? draggingBoat
                      ? 'grabbing'
                      : 'grab'
                    : 'default',
              }}
            >
              <rect x="-46" y="-28" width="92" height="52" fill="transparent" />
              <g transform={boatTilted ? 'rotate(-36)' : undefined}>
                <polygon
                  points="-30,-4 30,-4 22,12 -22,12"
                  fill="#FFFFFF"
                  stroke={weightInSpec ? '#10B981' : '#475569'}
                  strokeWidth="2"
                />
                {/* Powder Heap inside Boat */}
                {state.weighedMg > 0 && (
                  <ellipse
                    cx="0"
                    cy="2"
                    rx={Math.min(18, 6 + state.weighedMg * 0.3)}
                    ry={Math.min(7, 2 + state.weighedMg * 0.12)}
                    fill={powderColor}
                    stroke="#CBD5E1"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            </g>
          )}

          {/* ==================== DRAGGABLE STAINLESS SPATULA ==================== */}
          <g
            data-testid="usp81-spatula"
            transform={`translate(${spatulaPos.x}, ${draggingSpatula ? spatulaPos.y : spatulaPos.y - 14})`}
            onPointerDown={state.powderInFlask ? undefined : handleStartDrag('spatula')}
            opacity={state.powderInFlask ? 0.55 : 1}
            style={{
              cursor: state.powderInFlask ? 'default' : draggingSpatula ? 'grabbing' : 'grab',
            }}
          >
              <rect x="-56" y="-26" width="112" height="48" fill="transparent" />
              <g transform={draggingSpatula ? 'rotate(-18)' : 'rotate(-6)'}>
                {/* Metallic Handle + Tapered Scoop Blade */}
                <rect
                  x="-12"
                  y="-4"
                  width="54"
                  height="8"
                  rx="4"
                  fill="#94A3B8"
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                <path
                  d="M -12,-3 L -38,-6 C -46,-6 -46,6 -38,6 L -12,3 Z"
                  fill="#E2E8F0"
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                {/* Scooped Powder on Spatula Tip */}
                {spatulaLoaded && (
                  <ellipse
                    cx="-34"
                    cy="-4"
                    rx="7"
                    ry="4.5"
                    fill={powderColor}
                    stroke="#94A3B8"
                    strokeWidth="1"
                  />
                )}
              </g>
              {/* Falling Powder Grains when shaking over boat */}
              {powderFalling && (
                <g pointerEvents="none">
                  <circle cx="-30" cy="14" r="2.2" fill={powderColor} stroke="#94A3B8" strokeWidth="0.6" />
                  <circle cx="-24" cy="24" r="2" fill={powderColor} stroke="#94A3B8" strokeWidth="0.6" />
                  <circle cx="-34" cy="30" r="1.8" fill={powderColor} stroke="#94A3B8" strokeWidth="0.6" />
                </g>
              )}
          </g>

          {/* ==================== DRAGGABLE USP DILUENT / BUFFER BOTTLE ==================== */}
          <g
            data-testid="usp81-diluent-bottle"
            transform={`translate(${bottlePos.x}, ${draggingBottle ? bottlePos.y : bottlePos.y - 14})`}
            onPointerDown={stockReady ? undefined : handleStartDrag('bottle')}
            opacity={stockReady ? 0.6 : 1}
            style={{
              cursor: stockReady ? 'default' : draggingBottle ? 'grabbing' : 'grab',
            }}
          >
              <rect x="-42" y="-36" width="84" height="68" fill="transparent" />
              <g transform={bottleTilted ? 'rotate(-52)' : undefined}>
                {/* Bottle Neck & Blue/Amber Screw Cap */}
                <rect x="-8" y="-30" width="16" height="10" rx="2" fill="#E2E8F0" stroke="#334155" strokeWidth="1.4" />
                <rect x="-10" y="-36" width="20" height="8" rx="2.5" fill={stockLiquidColor} />
                {/* Bottle Body */}
                <rect
                  x="-18"
                  y="-20"
                  width="36"
                  height="38"
                  rx="7"
                  fill="#FFFFFF"
                  stroke="#334155"
                  strokeWidth="1.6"
                />
                <rect
                  x="-15"
                  y="-4"
                  width="30"
                  height="19"
                  rx="4"
                  fill={stockLiquidColor}
                  fillOpacity="0.32"
                />
                <text
                  x="0"
                  y="7"
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  USP
                </text>
              </g>
          </g>
        </svg>
      </div>

      {/* PROCEED TO SCENE 2 (SERIAL DILUTION) */}
      {stockReady && (
        <div className="shrink-0 w-full max-w-md px-3 pb-1">
          <button
            type="button"
            data-testid="usp81-proceed-dilution-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToDilution();
            }}
            className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition-transform active:scale-[0.99]"
          >
            <span>
              {isAr
                ? 'المتابعة إلى سلسلة التخفيفات القياسية (1:2)'
                : 'Proceed to 1:2 Serial Dilution Series'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  SALMONELLA_MATRICES,
  SalmonellaState,
  TARGET_SAMPLE_WEIGHT_G,
} from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';
import { LabInstructionBanner } from '../common/LabInstructionBanner';
import { LtrToken } from '../common/TrainingCoachKit';
import { useContinuousPour } from '../../hooks/useContinuousPour';
import { useTactileMixShake } from '../../hooks/useTactileMixShake';
import {
  BenchIncubatorSVG,
  MATRIX_VISUAL_SPECS,
  MatrixSampleContainerSVG,
  MatrixSamplingToolSVG,
  PrecisionBalanceSVG,
  SalmonellaSvgDefs,
  StomacherBagSVG,
  StomacherBlenderSVG,
} from './SalmonellaPrimitives';

export interface SalmonellaScene1PreEnrichmentProps {
  state: SalmonellaState;
  isExamMode?: boolean;
  onShowMe?: () => void;
  onPlaceBagOnBalance: () => void;
  onTareBalance: () => void;
  onDispenseScoop: (grams: number) => void;
  onHomogenizeBag: (deltaPct: number) => void;
  onIncubateBpw: () => void;
  onAdvanceToScene2: () => void;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

/**
 * Scene 1 — 100% Zero-Button Tactile Pre-Enrichment (ISO 6579-1:2017):
 * - Brand-neutral benchtop hardware (Top-Loading Balance 0.1 g, Stomacher Paddle Blender, 37.0 °C Incubator)
 * - Tailored realistic matrix containers & tools for all 3 matrices (raw-poultry, milk-powder, egg-product)
 * - Grab-offset + touch thumb-clearance drag-and-drop with useContinuousPour & useTactileMixShake
 */
export function SalmonellaScene1PreEnrichment({
  state,
  isExamMode = false,
  onShowMe,
  onPlaceBagOnBalance,
  onTareBalance,
  onDispenseScoop,
  onHomogenizeBag,
  onIncubateBpw,
  onAdvanceToScene2,
}: SalmonellaScene1PreEnrichmentProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const matrix = SALMONELLA_MATRICES[state.matrixId];
  const visual = MATRIX_VISUAL_SPECS[state.matrixId];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 548 : 492;

  // Top zone (~60%): Balance, Stomacher Blender, 37.0 °C Incubator
  const balancePos = isMobile ? { x: 84, y: 228 } : { x: 162, y: 230 };
  const balanceScale = isMobile ? 0.84 : 1;
  const bagOnPanPos = isMobile ? { x: 84, y: 148 } : { x: 162, y: 142 };
  const homogenizerRect = isMobile
    ? { x: 168, y: 80, width: 112, height: 186 }
    : { x: 334, y: 76, width: 198, height: 202 };
  const incubatorRect = isMobile
    ? { x: 294, y: 80, width: 108, height: 186 }
    : { x: 598, y: 76, width: 228, height: 202 };

  // Bottom sterile tray positions — collapse empty BPW slot once bag moves onto balance!
  const bagInTray = !state.bagOnBalance;
  const bagHome = isMobile ? { x: 82, y: 426 } : { x: 196, y: 410 };
  const jarPos = bagInTray
    ? isMobile
      ? { x: 214, y: 432 }
      : { x: 454, y: 414 }
    : isMobile
    ? { x: 142, y: 432 }
    : { x: 356, y: 414 };
  const toolHome = bagInTray
    ? isMobile
      ? { x: 334, y: 426 }
      : { x: 654, y: 408 }
    : isMobile
    ? { x: 286, y: 426 }
    : { x: 562, y: 408 };

  const [dragTool, setDragTool] = useState<'bag' | 'tool' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [toolTilted, setToolTilted] = useState(false);
  const [incubatingPct, setIncubatingPct] = useState(0);
  const [isIncubating, setIsIncubating] = useState(false);
  const [bagMixHint, setBagMixHint] = useState(false);

  const grabOffsetRef = useRef<Point2D>({ x: 0, y: 0 });
  const touchLiftRef = useRef(0);
  const pouredAccumRef = useRef(state.sampleWeightGrams);
  const lastStepBucketRef = useRef(Math.floor(state.sampleWeightGrams / 5));
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    pouredAccumRef.current = state.sampleWeightGrams;
    lastStepBucketRef.current = Math.floor(state.sampleWeightGrams / 5);
  }, [state.sampleWeightGrams]);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Continuous hold-and-tilt dispensing hook (smooth for pipette, scoop & forceps!)
  const pour = useContinuousPour<'bag-mouth'>({
    mode: isExamMode ? 'exam' : 'training',
    ratePerSec: visual.toolKind === 'pipette' ? 11.5 : 9.5,
    targetMl: TARGET_SAMPLE_WEIGHT_G,
    maxCapacityMl: 40,
    getCurrentMl: () => pouredAccumRef.current,
    onPourStep: (_target, nextVal) => {
      pouredAccumRef.current = nextVal;
      const curState = stateRef.current;
      if (!curState.balanceTared) {
        onDispenseScoop(5.0);
        pour.stopPour();
        return;
      }
      const nextBucket = Math.floor((nextVal + 0.01) / 5);
      if (nextBucket > lastStepBucketRef.current) {
        lastStepBucketRef.current = nextBucket;
        onDispenseScoop(5.0);
      }
    },
  });

  // Authentic gesture-driven shaking/homogenizing hook (NO tap-to-mix!)
  const mix = useTactileMixShake<'bpw-bag'>({
    axis: 'horizontal',
    minStartTravel: 20,
    strokeDistance: 24,
    requiredStrokes: 4,
    onProgress: (_id, snap, justCompleted) => {
      const targetPct = Math.round(snap.mixProgress * 100);
      const delta = targetPct - stateRef.current.homogenizePct;
      if (delta > 0) {
        onHomogenizeBag(delta);
      } else if (justCompleted && !stateRef.current.homogenized) {
        onHomogenizeBag(100);
      }
    },
  });

  // Sync mix progress if pre-filled state loaded
  useEffect(() => {
    mix.setTargetProgress('bpw-bag', state.homogenizePct / 100);
  }, [state.homogenizePct, mix]);

  // Accelerated 18 h ± 2 h BPW pre-enrichment timer
  useEffect(() => {
    if (!isIncubating) return;
    const timer = window.setInterval(() => {
      setIncubatingPct((prev) => Math.min(100, prev + 10));
    }, 145);
    return () => window.clearInterval(timer);
  }, [isIncubating]);

  useEffect(() => {
    if (isIncubating && incubatingPct >= 100) {
      setIsIncubating(false);
      onIncubateBpw();
    }
  }, [isIncubating, incubatingPct, onIncubateBpw]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const raw = toSvg(e);
    const pt: Point2D = {
      x: raw.x - grabOffsetRef.current.x,
      y: raw.y - grabOffsetRef.current.y - touchLiftRef.current,
    };
    setDragPos(pt);

    if (dragTool === 'bag') {
      // Phase A: Drop BPW bag onto Top-Loading Balance Pan
      if (!state.bagOnBalance) {
        if (Math.hypot(pt.x - bagOnPanPos.x, pt.y - bagOnPanPos.y) < 62) {
          onPlaceBagOnBalance();
          setDragTool(null);
          setDragPos(null);
        }
        return;
      }

      // Phase B: Authentic back-and-forth homogenization (in Stomacher or on bench)
      if (state.weightConfirmed && !state.homogenized) {
        mix.moveMix(pt.x, pt.y, e.timeStamp);
        return;
      }

      // Phase C: Drop homogenized bag into 37.0 °C Incubator
      if (state.homogenized && !state.bpwIncubated && !isIncubating) {
        const incCenter = {
          x: incubatorRect.x + incubatorRect.width / 2,
          y: incubatorRect.y + incubatorRect.height / 2,
        };
        if (Math.hypot(pt.x - incCenter.x, pt.y - incCenter.y) < 76) {
          setDragTool(null);
          setDragPos(null);
          setIncubatingPct(10);
          setIsIncubating(true);
        }
      }
      return;
    }

    if (dragTool === 'tool') {
      const mouthPt = { x: bagOnPanPos.x, y: bagOnPanPos.y - 52 };
      const overMouth = Math.hypot(pt.x - mouthPt.x, pt.y - mouthPt.y) < 62;
      setToolTilted(overMouth);

      const canPour =
        state.bagOnBalance && (isExamMode || !state.weightConfirmed);
      if (overMouth && canPour) {
        pour.updateOverTarget('bag-mouth');
      } else {
        pour.stopPour();
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    pour.stopPour();
    if (dragTool === 'bag' && state.weightConfirmed && !state.homogenized) {
      const prevSnap = mix.getSnapshot('bpw-bag', state.homogenizePct / 100);
      mix.endMix();
      if (!prevSnap.isMixing || state.homogenizePct < 100) {
        if (prevSnap.showTapHint) {
          setBagMixHint(true);
          window.setTimeout(() => setBagMixHint(false), 2400);
        }
      }
    }
    setDragTool(null);
    setDragPos(null);
    setToolTilted(false);
    touchLiftRef.current = 0;
  };

  const getInstruction = (): React.ReactNode => {
    if (!state.bagOnBalance) {
      return isAr ? (
        <>
          اسحب كيس التجانس (<LtrToken>225 mL BPW</LtrToken>) وضعه فوق كفّة الميزان المخبري العلوي
        </>
      ) : (
        <>
          Drag the <LtrToken>225 mL BPW</LtrToken> bag onto the top-loading balance pan
        </>
      );
    }
    if (!state.balanceTared) {
      return isAr ? (
        <>
          اضغط على مفتاح التصفير (<LtrToken>TARE</LtrToken>) لتصفير الميزان إلى{' '}
          <LtrToken>0.0 g</LtrToken>
        </>
      ) : (
        <>
          Tap <LtrToken>TARE</LtrToken> on the balance to zero to <LtrToken>0.0 g</LtrToken>
        </>
      );
    }
    if (!state.weightConfirmed) {
      return isAr ? (
        <>
          اسحب الأداة المعقّمة فوق فوهة الكيس وأمِلها لوزن <LtrToken>25.0 g</LtrToken> (
          <LtrToken>{`${state.sampleWeightGrams.toFixed(1)} / 25.0 g`}</LtrToken>)
        </>
      ) : (
        <>
          Drag &amp; hold the {visual.toolLabel.en} over the bag mouth to weigh{' '}
          <LtrToken>25.0 g</LtrToken> (
          <LtrToken>{`${state.sampleWeightGrams.toFixed(1)} / 25.0 g`}</LtrToken>)
        </>
      );
    }
    if (!state.homogenized) {
      if (bagMixHint) {
        return isAr ? (
          <>حرّك الكيس ذهاباً وإياباً داخل المجانس المجدافي لتجانس العيّنة (النقر لا يكفي)</>
        ) : (
          <>Rock the bag back and forth inside the Stomacher blender to homogenize (taps do not mix)</>
        );
      }
      return isAr ? (
        <>
          اسحب كيس <LtrToken>BPW</LtrToken> وحرّكه يميناً ويساراً داخل المجانس المجدافي للتجانس (
          <LtrToken>{`${state.homogenizePct}%`}</LtrToken>)
        </>
      ) : (
        <>
          Drag the <LtrToken>BPW</LtrToken> bag back &amp; forth inside the Stomacher blender (
          <LtrToken>{`${state.homogenizePct}%`}</LtrToken>)
        </>
      );
    }
    if (!state.bpwIncubated && !isIncubating) {
      return isAr ? (
        <>
          اسحب كيس <LtrToken>BPW</LtrToken> المتجانس داخل حاضنة{' '}
          <LtrToken>37.0 °C</LtrToken> للإثراء الأولي (<LtrToken>18 h ± 2 h</LtrToken>)
        </>
      ) : (
        <>
          Drag the homogenized <LtrToken>BPW</LtrToken> bag into the{' '}
          <LtrToken>37.0 °C</LtrToken> incubator (<LtrToken>18 h ± 2 h</LtrToken>)
        </>
      );
    }
    if (isIncubating) {
      return isAr ? (
        <>
          جارٍ الإثراء الأولي غير الانتقائي عند <LtrToken>37.0 °C</LtrToken>…{' '}
          <LtrToken>{`${incubatingPct}%`}</LtrToken>
        </>
      ) : (
        <>
          Pre-enriching in <LtrToken>BPW</LtrToken> at <LtrToken>37.0 °C</LtrToken>…{' '}
          <LtrToken>{`${incubatingPct}%`}</LtrToken>
        </>
      );
    }
    return isAr ? (
      <>
        اكتمل الإثراء الأولي في <LtrToken>BPW</LtrToken> (<LtrToken>18 h @ 37.0 °C</LtrToken>) ✓
      </>
    ) : (
      <>
        <LtrToken>BPW</LtrToken> pre-enrichment complete (<LtrToken>18 h @ 37.0 °C</LtrToken>) ✓
      </>
    );
  };

  const bagMixSnap = mix.getSnapshot('bpw-bag', state.homogenizePct / 100);
  const bagTiltDeg = dragTool === 'bag' && state.weightConfirmed && !state.homogenized
    ? bagMixSnap.tiltDeg * 1.15
    : 0;

  const renderBagPos: Point2D =
    dragTool === 'bag' && dragPos
      ? dragPos
      : state.bpwIncubated || isIncubating
      ? {
          x: incubatorRect.x + incubatorRect.width / 2,
          y: incubatorRect.y + incubatorRect.height / 2 + 12,
        }
      : state.homogenized
      ? {
          x: homogenizerRect.x + homogenizerRect.width / 2,
          y: homogenizerRect.y + homogenizerRect.height / 2 + 10,
        }
      : state.bagOnBalance
      ? bagOnPanPos
      : bagHome;

  const renderToolPos = dragTool === 'tool' && dragPos ? dragPos : toolHome;

  const balanceReadout = !state.bagOnBalance
    ? '0.0 g'
    : !state.balanceTared
    ? '232.4 g'
    : `${state.sampleWeightGrams.toFixed(1)} g`;

  const paddlesMoving =
    dragTool === 'bag' &&
    state.weightConfirmed &&
    !state.homogenized &&
    bagMixSnap.isMixing;

  const incHighlight = state.homogenized && !state.bpwIncubated && !isIncubating;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Unified Gold-Standard Top Instruction Banner */}
      <LabInstructionBanner
        mode={isExamMode ? 'exam' : 'training'}
        instruction={getInstruction()}
        onShowMe={isExamMode ? undefined : onShowMe}
        isAr={isAr}
        statusPill={`${state.sampleWeightGrams.toFixed(1)} / 25.0 g`}
        tone={state.bpwIncubated ? 'emerald' : 'sky'}
        testId="salmonella-s1-banner"
        showMeTestId="salmonella-show-me-btn"
      />

      {/* Subtle scientific note specifically for milk-powder dissolving */}
      {visual.swirlNote && state.sampleWeightGrams > 0 && !state.homogenized && (
        <div className="shrink-0 px-3 py-1 bg-amber-50 border-b border-amber-200 text-center text-[12px] font-bold text-amber-900">
          {visual.swirlNote[lang]}
        </div>
      )}

      {/* Main Tactile SVG Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
          data-testid="salmonella-scene1-svg"
          direction="ltr"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <SalmonellaSvgDefs />

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE: BENCHTOP INSTRUMENTS ================= */}
          <g data-tour="sal-bpw">
            <rect
              x={isMobile ? 10 : 20}
              y={isMobile ? 10 : 12}
              width={isMobile ? 400 : 840}
              height={isMobile ? 306 : 308}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            {/* Grounding bench surface edge */}
            <rect
              x={isMobile ? 12 : 22}
              y={isMobile ? 268 : 272}
              width={isMobile ? 396 : 836}
              height={isMobile ? 46 : 46}
              rx="0"
              fill="url(#salp-bench-top)"
              opacity="0.45"
            />
            <line
              x1={isMobile ? 12 : 22}
              y1={isMobile ? 268 : 272}
              x2={isMobile ? 408 : 858}
              y2={isMobile ? 268 : 272}
              stroke="#94a3b8"
              strokeWidth="1.4"
            />

            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 35 : 40}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13.5 : 15.5}
              fontWeight="800"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? (
                <>
                  الإثراء الأولي{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">(25 g + 225 mL BPW · </tspan>
                  نسبة{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">1:10)</tspan>
                </>
              ) : (
                'Pre-Enrichment (25 g + 225 mL BPW · 1:10 Ratio)'
              )}
            </text>

            {/* 1. Top-Loading Precision Balance (0.1 g) */}
            <PrecisionBalanceSVG
              x={balancePos.x}
              y={balancePos.y}
              scale={balanceScale}
              readout={balanceReadout}
              isAr={isAr}
              highlightDrop={!state.bagOnBalance}
              highlightTare={state.bagOnBalance && !state.balanceTared}
              weightConfirmed={state.weightConfirmed}
              stable={!pour.isPouring}
              onTare={onTareBalance}
            />

            {/* 2. Stomacher Paddle Blender */}
            <StomacherBlenderSVG
              x={homogenizerRect.x}
              y={homogenizerRect.y}
              width={homogenizerRect.width}
              height={homogenizerRect.height}
              homogenizePct={state.homogenizePct}
              homogenized={state.homogenized}
              paddlesMoving={paddlesMoving}
              highlight={state.weightConfirmed && !state.homogenized}
              isAr={isAr}
            />

            {/* 3. Pre-Enrichment Incubator (37.0 °C) */}
            <BenchIncubatorSVG
              x={incubatorRect.x}
              y={incubatorRect.y}
              width={incubatorRect.width}
              height={incubatorRect.height}
              tempLabel="37.0 °C"
              durationLabel={state.bpwIncubated ? '18 h ✓' : '18 h ± 2 h'}
              statusText={
                isIncubating
                  ? `${incubatingPct}% • 18 h`
                  : state.bpwIncubated
                  ? '18 h ✓ DONE'
                  : '18 h ± 2 h'
              }
              accentColor="#059669"
              ledColor="#34d399"
              activeHeat={isIncubating || state.bpwIncubated}
              highlight={incHighlight}
              titleText={isAr ? 'حاضنة 37.0 °C' : '37.0 °C Incubator'}
              testId="salmonella-scene1-incubator"
              isAr={isAr}
            />
          </g>

          {/* ================= BOTTOM ZONE: STERILE SAMPLE TRAY ================= */}
          <g>
            <rect
              x={isMobile ? 10 : 20}
              y={isMobile ? 328 : 332}
              width={isMobile ? 400 : 840}
              height={isMobile ? 208 : 148}
              rx="16"
              fill="#e0f2fe"
              fillOpacity="0.32"
              stroke="#94a3b8"
              strokeWidth="1.6"
            />
            <rect
              x={isMobile ? 18 : 30}
              y={isMobile ? 356 : 358}
              width={isMobile ? 384 : 820}
              height={isMobile ? 172 : 114}
              rx="12"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 348 : 350}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13 : 14.5}
              fontWeight="800"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr
                ? `صينية العينة والأدوات المعقّمة (${matrix.badge.ar})`
                : `Sterile Sample & Tool Tray (${matrix.badge.en})`}
            </text>

            {/* Matrix-Specific Sample Container (no empty BPW ghost box once lifted!) */}
            <MatrixSampleContainerSVG
              x={jarPos.x}
              y={jarPos.y}
              matrixId={state.matrixId}
              isAr={isAr}
            />
          </g>

          {/* ================= DRAGGABLE BPW BAG (RENDERED ABOVE TRAY) ================= */}
          {dragTool !== 'bag' && (
            <g
              transform={`translate(${renderBagPos.x}, ${renderBagPos.y}) scale(${
                state.bpwIncubated || isIncubating ? 0.62 : state.homogenized ? 0.78 : isMobile ? 0.88 : 0.94
              }) rotate(${bagTiltDeg})`}
              onPointerDown={(e) => {
                if (state.bpwIncubated || isIncubating) return;
                if (state.bagOnBalance && !state.weightConfirmed) return;
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                const pt = toSvg(e);
                grabOffsetRef.current = { x: pt.x - renderBagPos.x, y: pt.y - renderBagPos.y };
                touchLiftRef.current = e.pointerType === 'touch' ? 24 : 0;
                if (state.weightConfirmed && !state.homogenized) {
                  mix.startMix('bpw-bag', renderBagPos.x, renderBagPos.y, e.timeStamp);
                }
                setDragTool('bag');
                setDragPos(renderBagPos);
              }}
              data-testid="salmonella-bpw-bag"
              className={
                !state.bagOnBalance || (state.weightConfirmed && !state.bpwIncubated)
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }
            >
              <StomacherBagSVG
                matrixId={state.matrixId}
                sampleWeightGrams={state.sampleWeightGrams}
                homogenizePct={state.homogenizePct}
                homogenized={state.homogenized}
                bpwIncubated={state.bpwIncubated}
                pourFlash={pour.isPouring && state.balanceTared}
                isAr={isAr}
                showCaption={bagInTray}
              />
            </g>
          )}

          {/* ================= DRAGGABLE MATRIX SAMPLING TOOL ================= */}
          {(isExamMode || !state.weightConfirmed) && (
            <g
              transform={`translate(${renderToolPos.x}, ${renderToolPos.y}) scale(${
                isMobile ? 1.0 : 1.12
              })`}
              onPointerDown={(e) => {
                e.stopPropagation();
                safeSetPointerCapture(svgRef.current, e.pointerId);
                const pt = toSvg(e);
                grabOffsetRef.current = { x: pt.x - renderToolPos.x, y: pt.y - renderToolPos.y };
                touchLiftRef.current = e.pointerType === 'touch' ? 24 : 0;
                setDragTool('tool');
                setDragPos(renderToolPos);
              }}
              data-testid="salmonella-sample-scoop"
              className="cursor-grab active:cursor-grabbing"
            >
              <MatrixSamplingToolSVG
                matrixId={state.matrixId}
                tilted={toolTilted}
                isAr={isAr}
                showBadge={true}
                isDragging={dragTool === 'tool'}
              />
            </g>
          )}

          {/* Top Z-Order Active Dragged Bag (always directly under Ghost Hand) */}
          {dragTool === 'bag' && dragPos && (
            <g
              transform={`translate(${renderBagPos.x}, ${renderBagPos.y}) scale(${
                isMobile ? 0.88 : 0.94
              }) rotate(${bagTiltDeg})`}
              pointerEvents="none"
            >
              <StomacherBagSVG
                matrixId={state.matrixId}
                sampleWeightGrams={state.sampleWeightGrams}
                homogenizePct={state.homogenizePct}
                homogenized={state.homogenized}
                bpwIncubated={state.bpwIncubated}
                pourFlash={false}
                isAr={isAr}
                showCaption={false}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Advance Bar when 18 h BPW Pre-Enrichment finishes */}
      {state.bpwIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-[13px] sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr ? (
                <>
                  اكتمل إنعاش الخلايا في <LtrToken>BPW (18 h @ 37.0 °C)</LtrToken> ✓
                </>
              ) : (
                <>
                  <LtrToken>BPW</LtrToken> pre-enrichment complete (<LtrToken>18 h @ 37.0 °C</LtrToken>) ✓
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="salmonella-advance-scene2-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <span>
              {isAr ? (
                <>
                  المرحلة ٢: <LtrToken>RVS</LtrToken> و <LtrToken>MKTTn</LtrToken>
                </>
              ) : (
                'Scene 2: RVS & MKTTn'
              )}
            </span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

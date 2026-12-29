import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { SalmonellaState } from '../../engine/salmonellaIsoEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';
import { LabInstructionBanner } from '../common/LabInstructionBanner';
import { LtrToken } from '../common/TrainingCoachKit';
import { useTactileMixShake } from '../../hooks/useTactileMixShake';
import {
  BenchIncubatorSVG,
  BiohazardWasteBinSVG,
  ColorCodedTipRackSVG,
  IncubatedBpwFlaskSVG,
  SalmonellaSvgDefs,
  SelectiveBrothTubeSVG,
  VariableMicropipetteSVG,
} from './SalmonellaPrimitives';

export interface SalmonellaScene2SelectiveProps {
  state: SalmonellaState;
  isExamMode?: boolean;
  onShowMe?: () => void;
  onSetPipetteVolume: (vol: 0.1 | 1.0) => void;
  onAttachTip: () => void;
  onAspirateBpw: () => void;
  onDispenseTube: (target: 'rvs' | 'mkttn') => void;
  onEjectTip: () => void;
  onSwirlMkttn: (deltaPct: number) => void;
  onPlaceTubeInIncubator: (tube: 'rvs' | 'mkttn', chamberTempC: 41.5 | 37) => void;
  onCompleteSelectiveIncubation: () => void;
  onAdvanceToScene3: () => void;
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
 * Scene 2 — Dual Selective Enrichment (ISO 6579-1:2017):
 * - Coherent incubated BPW (18 h) flask tinted by active food matrix
 * - Realistic screw-cap RVS (cobalt blue, 0.1 mL) & MKTTn (olive green w/ CaCO3 precipitate, 1.0 mL) tubes
 * - Authentic gesture-driven MKTTn swirling via useTactileMixShake (NO tap-to-mix!)
 * - Side-by-side realistic benchtop incubators (41.5 °C left vs 37.0 °C right)
 * - Upgraded Variable Micropipette with wide non-clipped 100 µL / 1000 µL window
 * - Strictly uses 'أطراف معقّمة' / 'نفايات الأطراف' terminology
 */
export function SalmonellaScene2Selective({
  state,
  isExamMode = false,
  onShowMe,
  onSetPipetteVolume,
  onAttachTip,
  onAspirateBpw,
  onDispenseTube,
  onEjectTip,
  onSwirlMkttn,
  onPlaceTubeInIncubator,
  onCompleteSelectiveIncubation,
  onAdvanceToScene3,
}: SalmonellaScene2SelectiveProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 548 : 492;

  // Top Zone (~60%): BPW flask, RVS & MKTTn tube rack, side-by-side 41.5 °C & 37.0 °C incubators
  const bpwPos = isMobile ? { x: 52, y: 186 } : { x: 96, y: 190 };
  const rvsHome = isMobile ? { x: 120, y: 186 } : { x: 224, y: 190 };
  const mkttnHome = isMobile ? { x: 184, y: 186 } : { x: 344, y: 190 };

  const inc415Rect = isMobile
    ? { x: 226, y: 80, width: 88, height: 188 }
    : { x: 468, y: 74, width: 178, height: 204 };
  const inc37Rect = isMobile
    ? { x: 320, y: 80, width: 88, height: 188 }
    : { x: 660, y: 74, width: 178, height: 204 };

  // Bottom Zone (~40%): Color-coded tip box, Variable Micropipette, Segmented switch, Waste bin
  const tipRackPos = isMobile ? { x: 76, y: 444 } : { x: 186, y: 416 };
  const pipetteHome = isMobile ? { x: 210, y: 442 } : { x: 440, y: 414 };
  const ejectBinPos = isMobile ? { x: 346, y: 448 } : { x: 696, y: 420 };

  const [dragTool, setDragTool] = useState<'pipette' | 'rvs' | 'mkttn' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [fallingTipColor, setFallingTipColor] = useState<string | null>(null);
  const [incubatingPct, setIncubatingPct] = useState(0);
  const [isIncubating, setIsIncubating] = useState(false);
  const [swirlHint, setSwirlHint] = useState(false);

  const grabOffsetRef = useRef<Point2D>({ x: 0, y: 0 });
  const touchLiftRef = useRef(0);
  const lastActionMsRef = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Authentic back-and-forth swirling hook for MKTTn CaCO3 resuspension (NO tap-to-mix!)
  const mix = useTactileMixShake<'mkttn'>({
    axis: 'horizontal',
    minStartTravel: 20,
    strokeDistance: 22,
    requiredStrokes: 4,
    onProgress: (_id, snap, justCompleted) => {
      const targetPct = Math.round(snap.mixProgress * 100);
      const delta = targetPct - stateRef.current.mkttnSwirlPct;
      if (delta > 0) {
        onSwirlMkttn(delta);
      } else if (justCompleted && !stateRef.current.mkttnSwirled) {
        onSwirlMkttn(100);
      }
    },
  });

  useEffect(() => {
    mix.setTargetProgress('mkttn', state.mkttnSwirlPct / 100);
  }, [state.mkttnSwirlPct, mix]);

  // Accelerated 24 h ± 3 h dual incubation timer
  useEffect(() => {
    if (
      state.rvsInIncubator &&
      state.mkttnInIncubator &&
      !state.selectiveIncubated &&
      !isIncubating
    ) {
      setIncubatingPct(10);
      setIsIncubating(true);
    }
  }, [
    state.rvsInIncubator,
    state.mkttnInIncubator,
    state.selectiveIncubated,
    isIncubating,
  ]);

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
      onCompleteSelectiveIncubation();
    }
  }, [isIncubating, incubatingPct, onCompleteSelectiveIncubation]);

  const inRect = (pt: Point2D, r: { x: number; y: number; width: number; height: number }) =>
    pt.x >= r.x - 10 &&
    pt.x <= r.x + r.width + 10 &&
    pt.y >= r.y - 10 &&
    pt.y <= r.y + r.height + 10;

  const triggerFallingTip = useCallback((vol: 0.1 | 1.0) => {
    setFallingTipColor(vol === 0.1 ? '#facc15' : '#3b82f6');
    window.setTimeout(() => setFallingTipColor(null), 480);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragTool) return;
    const raw = toSvg(e);
    const pt: Point2D = {
      x: raw.x - grabOffsetRef.current.x,
      y: raw.y - grabOffsetRef.current.y - touchLiftRef.current,
    };
    setDragPos(pt);

    const now = Date.now();

    if (dragTool === 'pipette') {
      const tipPt = { x: pt.x, y: pt.y + 52 };

      // 1. Mount sterile tip from color-coded rack
      if (!state.tipAttached) {
        if (Math.hypot(tipPt.x - tipRackPos.x, tipPt.y - tipRackPos.y) < 52) {
          onAttachTip();
        }
        return;
      }

      // 2. Eject used tip into biohazard bin
      if (
        (state.tipContaminated || state.pipetteLoadedMl === 0) &&
        Math.hypot(tipPt.x - ejectBinPos.x, tipPt.y - ejectBinPos.y) < 56
      ) {
        if (state.tipContaminated) {
          triggerFallingTip(state.pipetteVolumeMl);
          onEjectTip();
          setDragTool(null);
          setDragPos(null);
        }
        return;
      }

      // 3. Aspirate from incubated BPW flask
      if (state.pipetteLoadedMl === 0) {
        if (Math.hypot(tipPt.x - bpwPos.x, tipPt.y - (bpwPos.y - 16)) < 50) {
          if (now - lastActionMsRef.current > 520) {
            lastActionMsRef.current = now;
            onAspirateBpw();
          }
        }
        return;
      }

      // 4. Dispense into RVS (cobalt blue) or MKTTn (olive green)
      if (state.pipetteLoadedMl > 0) {
        if (
          !state.rvsInoculated &&
          Math.hypot(tipPt.x - rvsHome.x, tipPt.y - (rvsHome.y - 26)) < 46
        ) {
          if (now - lastActionMsRef.current > 700) {
            lastActionMsRef.current = now;
            onDispenseTube('rvs');
          }
          return;
        }
        if (
          !state.mkttnInoculated &&
          Math.hypot(tipPt.x - mkttnHome.x, tipPt.y - (mkttnHome.y - 26)) < 46
        ) {
          if (now - lastActionMsRef.current > 700) {
            lastActionMsRef.current = now;
            onDispenseTube('mkttn');
          }
        }
      }
      return;
    }

    if (dragTool === 'rvs') {
      if (inRect(pt, inc415Rect)) {
        onPlaceTubeInIncubator('rvs', 41.5);
        setDragTool(null);
        setDragPos(null);
      } else if (inRect(pt, inc37Rect)) {
        if (now - lastActionMsRef.current > 750) {
          lastActionMsRef.current = now;
          onPlaceTubeInIncubator('rvs', 37);
          setDragTool(null);
          setDragPos(null);
        }
      }
      return;
    }

    if (dragTool === 'mkttn') {
      // Phase A: Authentic back-and-forth swirling to resuspend white CaCO3 sediment
      if (state.mkttnInoculated && !state.mkttnSwirled && !inRect(pt, inc37Rect) && !inRect(pt, inc415Rect)) {
        mix.moveMix(pt.x, pt.y, e.timeStamp);
        return;
      }

      // Phase B: Seat into incubator (Exam mode allows unswirled / wrong-temp drop!)
      if (state.mkttnSwirled || isExamMode) {
        if (inRect(pt, inc37Rect)) {
          onPlaceTubeInIncubator('mkttn', 37);
          setDragTool(null);
          setDragPos(null);
        } else if (inRect(pt, inc415Rect)) {
          if (now - lastActionMsRef.current > 750) {
            lastActionMsRef.current = now;
            onPlaceTubeInIncubator('mkttn', 41.5);
            setDragTool(null);
            setDragPos(null);
          }
        }
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (dragTool === 'mkttn' && state.mkttnInoculated && !state.mkttnSwirled) {
      const prevSnap = mix.getSnapshot('mkttn', state.mkttnSwirlPct / 100);
      mix.endMix();
      if (prevSnap.showTapHint) {
        setSwirlHint(true);
        window.setTimeout(() => setSwirlHint(false), 2400);
      }
    }
    setDragTool(null);
    setDragPos(null);
    touchLiftRef.current = 0;
  };

  const getInstruction = (): React.ReactNode => {
    if (!state.rvsInoculated) {
      if (state.pipetteVolumeMl !== 0.1) {
        return isAr ? (
          <>
            اضبط الماصة على <LtrToken>0.1 mL (100 µL)</LtrToken> لوسط <LtrToken>RVS</LtrToken>
          </>
        ) : (
          <>
            Switch the pipette to <LtrToken>0.1 mL (100 µL)</LtrToken> for <LtrToken>RVS</LtrToken>
          </>
        );
      }
      if (!state.tipAttached) {
        return isAr ? (
          <>
            اسحب الماصة (<LtrToken>0.1 mL</LtrToken>) إلى صندوق الأطراف لتركيب طرف معقّم
          </>
        ) : (
          <>
            Drag the <LtrToken>0.1 mL</LtrToken> pipette to the tip box to attach a yellow sterile tip
          </>
        );
      }
      if (state.pipetteLoadedMl === 0) {
        return isAr ? (
          <>
            اسحب <LtrToken>0.1 mL</LtrToken> من دورق <LtrToken>BPW</LtrToken> ثم فرّغها في أنبوب{' '}
            <LtrToken>RVS</LtrToken> الأزرق
          </>
        ) : (
          <>
            Aspirate <LtrToken>0.1 mL</LtrToken> from <LtrToken>BPW</LtrToken> into the cobalt-blue{' '}
            <LtrToken>RVS</LtrToken> tube
          </>
        );
      }
      return isAr ? (
        <>
          فرّغ <LtrToken>0.1 mL</LtrToken> داخل أنبوب <LtrToken>RVS</LtrToken> الأزرق
        </>
      ) : (
        <>
          Dispense <LtrToken>0.1 mL</LtrToken> into the cobalt-blue <LtrToken>RVS</LtrToken> tube
        </>
      );
    }
    if (state.tipContaminated) {
      return isAr ? (
        <>اسحب الماصة فوق نفايات الأطراف للتخلص من الطرف المستعمل قبل الأنبوب التالي</>
      ) : (
        <>Move the pipette over Tip Waste to eject the used tip before switching tubes</>
      );
    }
    if (!state.mkttnInoculated) {
      if (state.pipetteVolumeMl !== 1.0) {
        return isAr ? (
          <>
            اضبط الماصة على <LtrToken>1.0 mL (1000 µL)</LtrToken> لوسط <LtrToken>MKTTn</LtrToken>
          </>
        ) : (
          <>
            Switch the pipette to <LtrToken>1.0 mL (1000 µL)</LtrToken> for <LtrToken>MKTTn</LtrToken>
          </>
        );
      }
      if (!state.tipAttached) {
        return isAr ? (
          <>
            ركّب طرفاً معقّماً جديداً أزرق (<LtrToken>1000 µL</LtrToken>) من صندوق الأطراف
          </>
        ) : (
          <>
            Attach a fresh blue sterile tip (<LtrToken>1000 µL</LtrToken>) from the tip box
          </>
        );
      }
      if (state.pipetteLoadedMl === 0) {
        return isAr ? (
          <>
            اسحب <LtrToken>1.0 mL</LtrToken> من دورق <LtrToken>BPW</LtrToken> ثم فرّغها في أنبوب{' '}
            <LtrToken>MKTTn</LtrToken>
          </>
        ) : (
          <>
            Aspirate <LtrToken>1.0 mL</LtrToken> from <LtrToken>BPW</LtrToken> into{' '}
            <LtrToken>MKTTn</LtrToken>
          </>
        );
      }
      return isAr ? (
        <>
          فرّغ <LtrToken>1.0 mL</LtrToken> داخل أنبوب <LtrToken>MKTTn</LtrToken>
        </>
      ) : (
        <>
          Dispense <LtrToken>1.0 mL</LtrToken> into the <LtrToken>MKTTn</LtrToken> tube
        </>
      );
    }
    if (!state.mkttnSwirled) {
      if (swirlHint) {
        return isAr ? (
          <>
            اسحب أنبوب <LtrToken>MKTTn</LtrToken> يميناً ويساراً لتعليق راسب{' '}
            <LtrToken>CaCO₃</LtrToken> (النقر لا يكفي)
          </>
        ) : (
          <>
            Swirl <LtrToken>MKTTn</LtrToken> back and forth to resuspend <LtrToken>CaCO₃</LtrToken>{' '}
            (taps do not mix)
          </>
        );
      }
      return isAr ? (
        <>
          رجّ أنبوب <LtrToken>MKTTn</LtrToken> يميناً ويساراً لتعليق راسب{' '}
          <LtrToken>CaCO₃</LtrToken> (<LtrToken>{`${state.mkttnSwirlPct}%`}</LtrToken>)
        </>
      ) : (
        <>
          Swirl <LtrToken>MKTTn</LtrToken> side-to-side to suspend <LtrToken>CaCO₃</LtrToken> (
          <LtrToken>{`${state.mkttnSwirlPct}%`}</LtrToken>)
        </>
      );
    }
    if (!state.rvsInIncubator || !state.mkttnInIncubator) {
      return isAr ? (
        <>
          اسحب <LtrToken>RVS</LtrToken> إلى حاضنة <LtrToken>41.5 °C</LtrToken> و{' '}
          <LtrToken>MKTTn</LtrToken> إلى حاضنة <LtrToken>37.0 °C</LtrToken>
        </>
      ) : (
        <>
          Place <LtrToken>RVS</LtrToken> at <LtrToken>41.5 °C</LtrToken> &amp;{' '}
          <LtrToken>MKTTn</LtrToken> at <LtrToken>37.0 °C</LtrToken>
        </>
      );
    }
    if (isIncubating) {
      return isAr ? (
        <>
          جارٍ الإثراء الانتقائي المزدوج (<LtrToken>24 h ± 3 h</LtrToken>)…{' '}
          <LtrToken>{`${incubatingPct}%`}</LtrToken>
        </>
      ) : (
        <>
          Running dual selective incubation (<LtrToken>24 h ± 3 h</LtrToken>)…{' '}
          <LtrToken>{`${incubatingPct}%`}</LtrToken>
        </>
      );
    }
    return isAr ? (
      <>
        اكتمل الإثراء الانتقائي المزدوج (<LtrToken>RVS &amp; MKTTn</LtrToken>) ✓
      </>
    ) : (
      <>
        Dual selective enrichment complete (<LtrToken>RVS &amp; MKTTn</LtrToken>) ✓
      </>
    );
  };

  const rvsSlotCenter = state.rvsIncubatedTempC === 37 ? inc37Rect : inc415Rect;
  const mkttnSlotCenter = state.mkttnIncubatedTempC === 41.5 ? inc415Rect : inc37Rect;

  const renderPipettePos = dragTool === 'pipette' && dragPos ? dragPos : pipetteHome;
  const renderRvsPos: Point2D =
    dragTool === 'rvs' && dragPos
      ? dragPos
      : state.rvsInIncubator
      ? { x: rvsSlotCenter.x + rvsSlotCenter.width / 2, y: rvsSlotCenter.y + rvsSlotCenter.height / 2 + 12 }
      : rvsHome;
  const renderMkttnPos: Point2D =
    dragTool === 'mkttn' && dragPos
      ? dragPos
      : state.mkttnInIncubator
      ? { x: mkttnSlotCenter.x + mkttnSlotCenter.width / 2, y: mkttnSlotCenter.y + mkttnSlotCenter.height / 2 + 12 }
      : mkttnHome;

  const mkttnMixSnap = mix.getSnapshot('mkttn', state.mkttnSwirlPct / 100);
  const statusPill = state.rvsInIncubator && state.mkttnInIncubator
    ? '2 / 2 ✓'
    : state.rvsInIncubator || state.mkttnInIncubator
    ? '1 / 2'
    : `${state.pipetteVolumeMl === 0.1 ? '100 µL' : '1000 µL'}`;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Unified Gold-Standard Top Instruction Banner */}
      <LabInstructionBanner
        mode={isExamMode ? 'exam' : 'training'}
        instruction={getInstruction()}
        onShowMe={isExamMode ? undefined : onShowMe}
        isAr={isAr}
        statusPill={statusPill}
        tone={state.selectiveIncubated ? 'emerald' : 'sky'}
        testId="salmonella-s2-banner"
        showMeTestId="salmonella-show-me-btn"
      />

      {/* Main Tactile Interactive SVG Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
          data-testid="salmonella-scene2-svg"
          direction="ltr"
          className="w-full h-full max-w-[960px] select-none touch-none"
        >
          <SalmonellaSvgDefs />

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE: BPW FLASK + RACK + DUAL INCUBATORS ================= */}
          <g data-tour="sal-selective">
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
            {/* Bench grounding strip */}
            <rect
              x={isMobile ? 12 : 22}
              y={isMobile ? 268 : 272}
              width={isMobile ? 396 : 836}
              height={isMobile ? 46 : 46}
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
              y={isMobile ? 34 : 38}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13 : 15}
              fontWeight="800"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? (
                <>
                  الإثراء الانتقائي المزدوج{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">(RVS</tspan> عند{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">41.5 °C</tspan> و{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">MKTTn</tspan> عند{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">37.0 °C)</tspan>
                </>
              ) : (
                'Dual Selective Enrichment (RVS @ 41.5 °C & MKTTn @ 37.0 °C)'
              )}
            </text>

            {/* Wire/acrylic rack backing for RVS & MKTTn */}
            <g>
              <rect
                x={isMobile ? 92 : 178}
                y={isMobile ? 226 : 230}
                width={isMobile ? 122 : 212}
                height="12"
                rx="4"
                fill="#cbd5e1"
                stroke="#64748b"
                strokeWidth="1.2"
              />
              <rect
                x={isMobile ? 96 : 186}
                y={isMobile ? 168 : 172}
                width={isMobile ? 114 : 196}
                height="5"
                rx="2"
                fill="#94a3b8"
                opacity="0.7"
              />
            </g>

            {/* Coherent Incubated BPW (18 h) Flask tinted by active matrix */}
            <IncubatedBpwFlaskSVG
              x={bpwPos.x}
              y={bpwPos.y}
              matrixId={state.matrixId}
              isAr={isAr}
              highlight={state.tipAttached && !state.tipContaminated && state.pipetteLoadedMl === 0}
            />

            {/* Side-by-side realistic benchtop incubators */}
            <g data-testid="selective-dual-incubator">
              <BenchIncubatorSVG
                x={inc415Rect.x}
                y={inc415Rect.y}
                width={inc415Rect.width}
                height={inc415Rect.height}
                tempLabel="41.5 °C"
                durationLabel="24 h ± 3 h"
                statusText={isIncubating ? `${incubatingPct}% • 24 h` : '24 h ± 3 h'}
                accentColor="#0284c7"
                ledColor="#38bdf8"
                activeHeat={isIncubating || state.rvsInIncubator}
                highlight={state.rvsInoculated && !state.rvsInIncubator}
                titleText={isAr ? 'RVS • 41.5 °C' : 'RVS • 41.5 °C'}
                isAr={isAr}
              />
              <BenchIncubatorSVG
                x={inc37Rect.x}
                y={inc37Rect.y}
                width={inc37Rect.width}
                height={inc37Rect.height}
                tempLabel="37.0 °C"
                durationLabel="24 h ± 3 h"
                statusText={isIncubating ? `${incubatingPct}% • 24 h` : '24 h ± 3 h'}
                accentColor="#059669"
                ledColor="#34d399"
                activeHeat={isIncubating || state.mkttnInIncubator}
                highlight={state.mkttnSwirled && !state.mkttnInIncubator}
                titleText={isAr ? 'MKTTn • 37.0 °C' : 'MKTTn • 37.0 °C'}
                isAr={isAr}
              />
            </g>

            {/* Draggable RVS Tube (if not currently dragged on top) */}
            {dragTool !== 'rvs' && (
              <g
                transform={`translate(${renderRvsPos.x}, ${renderRvsPos.y}) scale(${
                  state.rvsInIncubator ? 0.66 : isMobile ? 0.86 : 0.96
                })`}
                onPointerDown={(e) => {
                  if (!state.rvsInoculated || state.rvsInIncubator) return;
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvg(e);
                  grabOffsetRef.current = { x: pt.x - renderRvsPos.x, y: pt.y - renderRvsPos.y };
                  touchLiftRef.current = e.pointerType === 'touch' ? 24 : 0;
                  setDragTool('rvs');
                  setDragPos(renderRvsPos);
                }}
                data-testid="selective-rvs-tube"
                className={
                  state.rvsInoculated && !state.rvsInIncubator
                    ? 'cursor-grab active:cursor-grabbing'
                    : ''
                }
              >
                <SelectiveBrothTubeSVG
                  kind="rvs"
                  inoculated={state.rvsInoculated}
                  mixPct={100}
                  inIncubator={state.rvsInIncubator}
                  isAr={isAr}
                />
              </g>
            )}

            {/* Draggable MKTTn Tube */}
            {dragTool !== 'mkttn' && (
              <g
                transform={`translate(${renderMkttnPos.x}, ${renderMkttnPos.y}) scale(${
                  state.mkttnInIncubator ? 0.66 : isMobile ? 0.86 : 0.96
                }) rotate(${mkttnMixSnap.tiltDeg})`}
                onPointerDown={(e) => {
                  if (!state.mkttnInoculated || state.mkttnInIncubator) return;
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvg(e);
                  grabOffsetRef.current = { x: pt.x - renderMkttnPos.x, y: pt.y - renderMkttnPos.y };
                  touchLiftRef.current = e.pointerType === 'touch' ? 24 : 0;
                  if (!state.mkttnSwirled) {
                    mix.startMix('mkttn', renderMkttnPos.x, renderMkttnPos.y, e.timeStamp);
                  }
                  setDragTool('mkttn');
                  setDragPos(renderMkttnPos);
                }}
                data-testid="selective-mkttn-tube"
                className={
                  state.mkttnInoculated && !state.mkttnInIncubator
                    ? 'cursor-grab active:cursor-grabbing'
                    : ''
                }
              >
                <SelectiveBrothTubeSVG
                  kind="mkttn"
                  inoculated={state.mkttnInoculated}
                  mixPct={state.mkttnSwirlPct}
                  sloshAngle={mkttnMixSnap.sloshAngle}
                  inIncubator={state.mkttnInIncubator}
                  isAr={isAr}
                />
              </g>
            )}
          </g>

          {/* ================= BOTTOM ZONE: PIPETTE, SEGMENTED DIAL, TIP BOX & WASTE BIN ================= */}
          <g>
            <rect
              x={isMobile ? 10 : 20}
              y={isMobile ? 328 : 332}
              width={isMobile ? 400 : 840}
              height={isMobile ? 208 : 148}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 350 : 352}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13 : 14.5}
              fontWeight="800"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? (
                <>
                  الماصة المتغيّرة{' '}
                  <tspan direction="ltr" unicodeBidi="isolate">(100 / 1000 µL)</tspan> والأطراف المعقّمة
                </>
              ) : (
                'Variable Micropipette (100 µL / 1000 µL), Sterile Tips & Waste Bin'
              )}
            </text>

            {/* Open Hinged Color-Coded Sterile Tip Box */}
            <ColorCodedTipRackSVG
              x={tipRackPos.x}
              y={tipRackPos.y}
              activeVolumeMl={state.pipetteVolumeMl}
              tipAttached={state.tipAttached}
              isAr={isAr}
              highlight={!state.tipAttached && (!state.rvsInoculated || !state.mkttnInoculated)}
            />

            {/* Segmented Volume Switch: 0.1 mL (صفراء) | 1.0 mL (زرقاء) */}
            <g
              transform={`translate(${isMobile ? 210 : 440}, ${isMobile ? 377 : 374})`}
              data-testid="selective-volume-dial"
            >
              <rect
                x="-94"
                y="-15"
                width="188"
                height="30"
                rx="9"
                fill="#f1f5f9"
                stroke="#94a3b8"
                strokeWidth="1.4"
              />
              <g
                onClick={(e) => {
                  e.stopPropagation();
                  onSetPipetteVolume(0.1);
                }}
                data-testid="dial-01ml-btn"
                className="cursor-pointer"
              >
                <rect
                  x="-91"
                  y="-12"
                  width="90"
                  height="24"
                  rx="7"
                  fill={state.pipetteVolumeMl === 0.1 ? '#eab308' : 'transparent'}
                />
                <text
                  x="-46"
                  y="4"
                  textAnchor="middle"
                  fill={state.pipetteVolumeMl === 0.1 ? '#0f172a' : '#475569'}
                  fontSize="10.5"
                  fontWeight="900"
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {isAr ? '0.1 mL • صفراء' : '0.1 mL • Yellow'}
                </text>
              </g>
              <g
                onClick={(e) => {
                  e.stopPropagation();
                  onSetPipetteVolume(1.0);
                }}
                data-testid="dial-10ml-btn"
                className="cursor-pointer"
              >
                <rect
                  x="1"
                  y="-12"
                  width="90"
                  height="24"
                  rx="7"
                  fill={state.pipetteVolumeMl === 1.0 ? '#2563eb' : 'transparent'}
                />
                <text
                  x="46"
                  y="4"
                  textAnchor="middle"
                  fill={state.pipetteVolumeMl === 1.0 ? '#ffffff' : '#475569'}
                  fontSize="10.5"
                  fontWeight="900"
                  direction="ltr"
                  unicodeBidi="isolate"
                >
                  {isAr ? '1.0 mL • زرقاء' : '1.0 mL • Blue'}
                </text>
              </g>
            </g>

            {/* Biohazard Tip Waste Bin ("نفايات الأطراف") */}
            <BiohazardWasteBinSVG
              x={ejectBinPos.x}
              y={ejectBinPos.y}
              highlight={state.tipContaminated}
              fallingTipColor={fallingTipColor}
              isAr={isAr}
            />

            {/* Variable Micropipette in tray (idle) */}
            {dragTool !== 'pipette' && (
              <g
                transform={`translate(${pipetteHome.x}, ${
                  isMobile ? pipetteHome.y + 8 : pipetteHome.y + 16
                }) scale(${isMobile ? 0.94 : 0.88})`}
                onPointerDown={(e) => {
                  if (state.rvsInoculated && state.mkttnInoculated && !state.tipAttached) return;
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvg(e);
                  grabOffsetRef.current = { x: pt.x - pipetteHome.x, y: pt.y - pipetteHome.y };
                  touchLiftRef.current = e.pointerType === 'touch' ? 24 : 0;
                  setDragTool('pipette');
                  setDragPos(pipetteHome);
                }}
                data-testid="selective-pipette"
                className="cursor-grab active:cursor-grabbing"
              >
                <VariableMicropipetteSVG
                  volumeMl={state.pipetteVolumeMl}
                  tipAttached={state.tipAttached}
                  loadedMl={state.pipetteLoadedMl}
                  isAr={isAr}
                  isDragging={false}
                />
              </g>
            )}
          </g>

          {/* ================= TOP Z-ORDER ACTIVE DRAGGED OBJECT ================= */}
          {dragTool === 'rvs' && dragPos && (
            <g transform={`translate(${renderRvsPos.x}, ${renderRvsPos.y}) scale(${isMobile ? 0.9 : 1})`} pointerEvents="none">
              <SelectiveBrothTubeSVG
                kind="rvs"
                inoculated={state.rvsInoculated}
                mixPct={100}
                inIncubator={false}
                isAr={isAr}
              />
            </g>
          )}
          {dragTool === 'mkttn' && dragPos && (
            <g
              transform={`translate(${renderMkttnPos.x}, ${renderMkttnPos.y}) scale(${isMobile ? 0.9 : 1}) rotate(${mkttnMixSnap.tiltDeg})`}
              pointerEvents="none"
            >
              <SelectiveBrothTubeSVG
                kind="mkttn"
                inoculated={state.mkttnInoculated}
                mixPct={state.mkttnSwirlPct}
                sloshAngle={mkttnMixSnap.sloshAngle}
                inIncubator={false}
                isAr={isAr}
              />
            </g>
          )}
          {dragTool === 'pipette' && dragPos && (
            <g transform={`translate(${renderPipettePos.x}, ${renderPipettePos.y}) scale(${isMobile ? 0.96 : 1})`} pointerEvents="none">
              <VariableMicropipetteSVG
                volumeMl={state.pipetteVolumeMl}
                tipAttached={state.tipAttached}
                loadedMl={state.pipetteLoadedMl}
                isAr={isAr}
                isDragging={true}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Advance to Scene 3 once Dual Selective Incubation completes */}
      {state.selectiveIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-[13px] sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr ? (
                <>
                  اكتمل الإثراء الانتقائي المزدوج (<LtrToken>RVS @ 41.5 °C</LtrToken> و{' '}
                  <LtrToken>MKTTn @ 37.0 °C</LtrToken>) ✓
                </>
              ) : (
                <>
                  Dual enrichment complete (<LtrToken>RVS @ 41.5 °C &amp; MKTTn @ 37.0 °C</LtrToken>) ✓
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="salmonella-advance-scene3-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <span>
              {isAr ? (
                <>
                  المرحلة ٣: <LtrToken>XLD</LtrToken> والتأكيد
                </>
              ) : (
                'Scene 3: XLD & Verdict'
              )}
            </span>
            <ForwardIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

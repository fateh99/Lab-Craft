import React, { useEffect, useRef, useState } from 'react';
import {
  BOD5_MATRICES,
  Bod5MatrixId,
  Bod5MistakeCode,
  Bod5Scene1State,
  advanceBottleSiphonFill,
  applyNeutralizerDrop,
  checkSamplePh,
  dispenseSampleToBottle,
  isScene1Complete,
  releaseBottleSiphon,
} from '../../engine/bod5Engine';
import { Language } from '../../types/lab';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { TOUCH_POINTER_Y_OFFSET_PX, isPointInCircle, Point2D } from '../../utils/kineticPointer';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { labAudio } from '../../utils/audio';
import {
  AeratedCarboySvg,
  Bod300BottleSvg,
  Bod5SvgDefs,
  GraduatedPipetteSvg,
  NeutralizerDropperSvg,
  PhMeterConsoleSvg,
  PhProbeSvg,
  SampleBeakerSvg,
  SiphonSpoutSvg,
  svgTextDir,
} from './Bod5Visuals';

interface Bod5Scene1PrepProps {
  lang: Language;
  matrixId: Bod5MatrixId;
  state: Bod5Scene1State;
  onChangeState: (updater: (prev: Bod5Scene1State) => Bod5Scene1State) => void;
  onMistakeAlert: (code: Bod5MistakeCode) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onComplete: () => void;
}

type DragTool = 'ph-probe' | 'dropper' | 'pipette' | 'siphon' | null;

export const Bod5Scene1Prep: React.FC<Bod5Scene1PrepProps> = ({
  lang,
  matrixId,
  state,
  onChangeState,
  onMistakeAlert,
  onStepFeedback,
  onComplete,
}) => {
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isRealistic = diagnostics?.mode === 'realistic';
  const matrix = BOD5_MATRICES[matrixId];
  const isIndustrial = matrixId === 'industrial-wastewater';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hasScheduledScene2Ref = useRef(false);
  const scene2TimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStepFeedbackRef = useRef(onStepFeedback);
  onStepFeedbackRef.current = onStepFeedback;

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Responsive layout coordinates: Mobile 420x560 (Top 58% bench / Bottom 42% tray) vs Desktop 960x500
  const vbW = isMobile ? 420 : 960;
  const vbH = isMobile ? 560 : 500;

  const layout = isMobile
    ? {
        beaker: { x: 80, y: 120, scale: 0.92 },
        phMeter: { x: 80, y: 20, scale: 0.88 },
        sampleBottle: { x: 214, y: 112, scale: 0.94 },
        blankBottle: { x: 340, y: 112, scale: 0.94 },
        carboy: { x: 364, y: 392, scale: 0.78 },
        trayY: 334,
        phProbeHome: { x: 46, y: 400 },
        dropperHome: { x: 118, y: 400 },
        pipetteHome: { x: 192, y: 400 },
        siphonHome: { x: 266, y: 406 },
      }
    : {
        beaker: { x: 175, y: 192, scale: 1.05 },
        phMeter: { x: 175, y: 82, scale: 1.02 },
        sampleBottle: { x: 430, y: 148, scale: 1.08 },
        blankBottle: { x: 605, y: 148, scale: 1.08 },
        carboy: { x: 825, y: 186, scale: 1.08 },
        trayY: 368,
        phProbeHome: { x: 220, y: 406 },
        dropperHome: { x: 380, y: 406 },
        pipetteHome: { x: 545, y: 406 },
        siphonHome: { x: 735, y: 406 },
      };

  const [activeTool, setActiveTool] = useState<DragTool>(null);
  const [dragPos, setDragPos] = useState<Point2D>({ x: 0, y: 0 });
  const [siphonTarget, setSiphonTarget] = useState<'sample' | 'blank' | null>(null);
  const [dropperOverBeaker, setDropperOverBeaker] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const activeToolRef = useRef<DragTool>(null);
  activeToolRef.current = activeTool;
  const siphonTargetRef = useRef<'sample' | 'blank' | null>(null);
  siphonTargetRef.current = siphonTarget;
  const dropperOverRef = useRef(false);
  dropperOverRef.current = dropperOverBeaker;

  // Continuous hold loop for Neutralizer Dropper & Siphon Filling
  useEffect(() => {
    if (activeTool !== 'siphon' && activeTool !== 'dropper') return;
    let lastTs = performance.now();
    let dropAccumMs = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;

      if (activeToolRef.current === 'siphon' && siphonTargetRef.current) {
        const target = siphonTargetRef.current;
        const deltaPct = (dt / 1000) * 44; // ~2.2s smooth fill to 100%
        onChangeState((prev) => advanceBottleSiphonFill(prev, target, deltaPct));
      }

      if (activeToolRef.current === 'dropper' && dropperOverRef.current) {
        dropAccumMs += dt;
        if (dropAccumMs >= 280) {
          dropAccumMs = 0;
          if (!stateRef.current.phNeutralized) {
            labAudio.playLiquidDrop();
            onChangeState((prev) => {
              const next = applyNeutralizerDrop(prev, matrixId, 0.4);
              if (!prev.phNeutralized && next.phNeutralized) {
                labAudio.playSuccess();
                onStepFeedback(
                  'ممتاز! تم ضبط الأس الهيدروجيني عند 7.0 ± 0.3 — اسحب الماصة المدرجة لنقل العينة إلى قارورة Sample.',
                  'pH stabilized at 7.0 ± 0.3 — drag the graduated pipette to dispense sample into the Sample BOD bottle.'
                );
              }
              return next;
            });
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTool, matrixId, onChangeState, onStepFeedback]);

  const scene1Ready = isScene1Complete(state, isRealistic);

  useEffect(() => {
    if (state.phNeutralized) {
      diagnostics?.markStepDone('check-neutralize-ph');
    }
    if (scene1Ready) {
      diagnostics?.markStepDone('bubble-free-siphon');
    }
  }, [state.phNeutralized, scene1Ready, diagnostics]);

  const handleAdvanceNow = () => {
    if (scene2TimerRef.current !== null) {
      window.clearTimeout(scene2TimerRef.current);
      scene2TimerRef.current = null;
    }
    onCompleteRef.current();
  };

  // Trigger scene completion automatically once both 300 mL bottles are filled bubble-free & stoppered
  // Depends ONLY on boolean scene1Ready so unrelated toast/pointer re-renders never cancel the 1200ms timeout.
  useEffect(() => {
    if (!scene1Ready) {
      hasScheduledScene2Ref.current = false;
      return;
    }
    if (hasScheduledScene2Ref.current) return;
    hasScheduledScene2Ref.current = true;
    labAudio.playSuccessFanfare();
    onStepFeedbackRef.current(
      'تم إغلاق القارورتين بإحكام دون فقاعات هواء — جارٍ الانتقال لقياس DO₁ والختم المائي...',
      'Both 300 mL BOD bottles filled bubble-free and stoppered! Advancing to DO₁ & Water Seal...'
    );
    scene2TimerRef.current = window.setTimeout(() => {
      scene2TimerRef.current = null;
      onCompleteRef.current();
    }, 1200);
  }, [scene1Ready]);

  useEffect(() => {
    return () => {
      if (scene2TimerRef.current !== null) {
        window.clearTimeout(scene2TimerRef.current);
        scene2TimerRef.current = null;
      }
    };
  }, []);

  // Determine next guided step for subtle dashed highlight cues
  const currentCue: 'ph-probe' | 'dropper' | 'pipette' | 'siphon-sample' | 'siphon-blank' | 'done' =
    scene1Ready
      ? 'done'
      : !state.phChecked
        ? 'ph-probe'
        : !state.phNeutralized
          ? 'dropper'
          : !state.sampleDispensed
            ? 'pipette'
            : !state.sampleStoppered || state.sampleHasAirBubble
              ? 'siphon-sample'
              : !state.blankStoppered || state.blankHasAirBubble
                ? 'siphon-blank'
                : 'done';

  const cueText = (() => {
    if (isRealistic && !scene1Ready) {
      return isAr
        ? 'اختبار واقعي — المشهد 1: جهّز العينة واملأ قارورتي BOD (Sample و Blank) وفق البروتوكول'
        : 'Realistic Mode — Scene 1: Prepare the sample and fill both 300 mL BOD bottles per SOP';
    }
    switch (currentCue) {
      case 'ph-probe':
        return isAr
          ? '1. اسحب مجس pH واغمره داخل كأس العينة للتحقق من الحموضة'
          : '1. Drag the pH probe into the sample beaker to verify sample pH';
      case 'dropper':
        return isAr
          ? `2. اسحب قطّارة ${matrix.neutralizerFormula} وأبقِها فوق كأس العينة حتى يصل pH إلى 7.0 ± 0.3`
          : `2. Hold the ${matrix.neutralizerFormula} neutralizer dropper over the sample beaker until pH reads 7.0 ± 0.3`;
      case 'pipette':
        return isAr
          ? `3. اسحب الماصة (${matrix.sampleVolumeMl} mL) لتوزيع العينة داخل قارورة Sample فقط (اترك Blank خالية)`
          : `3. Drag the ${matrix.sampleVolumeMl} mL pipette into the Sample bottle only (leave Blank sample-free)`;
      case 'siphon-sample':
        return state.sampleHasAirBubble
          ? isAr
            ? 'توجد فقاعة هواء! أعد سحب السيفون واستمر بالضغط على قارورة Sample حتى الامتلاء 100%'
            : 'Air bubble trapped! Hold the siphon spout on Sample bottle until 100% bubble-free'
          : isAr
            ? '4. اسحب سيفون ماء التخفيف المُهوّى واستمر بالضغط على جدار قارورة Sample حتى الحافة 100%'
            : '4. Drag & press-hold the aerated dilution siphon on the Sample bottle inner wall until 100% full';
      case 'siphon-blank':
        return state.blankHasAirBubble
          ? isAr
            ? 'توجد فقاعة هواء في الشاهد! أعد السيفون واستمر بالضغط على قارورة Blank حتى 100%'
            : 'Air bubble trapped in Blank! Hold siphon spout on Blank bottle until 100% bubble-free'
          : isAr
            ? '5. الآن املأ قارورة الشاهد (Blank) بماء التخفيف المُهوّى حتى 100% بدون فقاعات'
            : '5. Now press-hold the aerated siphon on the Blank bottle until 100% bubble-free';
      default:
        return isAr
          ? 'تم إغلاق القارورتين — جاري الانتقال لقياس DO₁... (اضغط هنا للمتابعة فوراً)'
          : 'Both bottles stoppered — advancing to DO₁... (Tap here to continue now)';
    }
  })();

  const toSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const startToolDrag = (tool: DragTool) => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setActiveTool(tool);
    setDragPos(pt);
    setSiphonTarget(null);
    setDropperOverBeaker(false);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeTool) return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    const beakerCenter = { x: layout.beaker.x, y: layout.beaker.y + 42 };
    const sampleNeck = { x: layout.sampleBottle.x, y: layout.sampleBottle.y + 34 };
    const blankNeck = { x: layout.blankBottle.x, y: layout.blankBottle.y + 34 };

    if (activeTool === 'ph-probe') {
      const tip = { x: pt.x, y: pt.y + 52 };
      if (!state.phChecked && isPointInCircle(tip, beakerCenter.x, beakerCenter.y, 58)) {
        labAudio.playSterileChime();
        onChangeState((prev) => checkSamplePh(prev));
        onStepFeedback(
          `قراءة pH الأولية = ${state.currentPh.toFixed(1)} (خارج النطاق الحيوي 6.7–7.3). عادِل العينة بقطّارة ${matrix.neutralizerFormula}.`,
          `Initial sample pH = ${state.currentPh.toFixed(1)} (outside 6.7–7.3). Neutralize with ${matrix.neutralizerFormula} dropper.`
        );
      }
    } else if (activeTool === 'dropper') {
      const tip = { x: pt.x, y: pt.y + 58 };
      const over = isPointInCircle(tip, beakerCenter.x, beakerCenter.y - 12, 62);
      setDropperOverBeaker(over);
    } else if (activeTool === 'siphon') {
      const tip = { x: pt.x, y: pt.y + 30 };
      if (isPointInCircle(tip, sampleNeck.x, sampleNeck.y, 58)) {
        setSiphonTarget('sample');
      } else if (isPointInCircle(tip, blankNeck.x, blankNeck.y, 58)) {
        setSiphonTarget('blank');
      } else {
        setSiphonTarget(null);
      }
    }
  };

  const cancelActiveDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setActiveTool(null);
    setSiphonTarget(null);
    setDropperOverBeaker(false);
  };

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (!activeTool) return;
    const tool = activeTool;
    const pos = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? toSvgPt(e) : dragPos;
    const currentSiphonTarget = siphonTarget;

    setActiveTool(null);
    setSiphonTarget(null);
    setDropperOverBeaker(false);

    const sampleNeck = { x: layout.sampleBottle.x, y: layout.sampleBottle.y + 42 };
    const blankNeck = { x: layout.blankBottle.x, y: layout.blankBottle.y + 42 };

    if (tool === 'pipette') {
      const tip = { x: pos.x, y: pos.y + 62 };
      if (isPointInCircle(tip, blankNeck.x, blankNeck.y, 62)) {
        if (!isRealistic) labAudio.playError();
        onChangeState((prev) => dispenseSampleToBottle(prev, 'blank').nextState);
        onMistakeAlert('sample-in-blank');
        return;
      }
      if (isPointInCircle(tip, sampleNeck.x, sampleNeck.y, 66)) {
        const res = dispenseSampleToBottle(stateRef.current, 'sample');
        onChangeState(() => res.nextState);
        if (res.alert) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.alert);
        } else {
          labAudio.playLiquidDrop();
          onStepFeedback(
            `تم نقل ${matrix.sampleVolumeMl} mL بدقة (P = ${matrix.dilutionFraction.toFixed(2)}) إلى قارورة Sample. الآن املأ القارورتين بماء التخفيف المُهوّى.`,
            `Dispensed ${matrix.sampleVolumeMl} mL (P = ${matrix.dilutionFraction.toFixed(2)}) into Sample bottle. Now fill both bottles with aerated dilution water.`
          );
        }
      }
    } else if (tool === 'siphon' && currentSiphonTarget) {
      const res = releaseBottleSiphon(stateRef.current, currentSiphonTarget, isRealistic);
      onChangeState(() => res.nextState);
      if (res.airBubbleAlert) {
        if (!isRealistic) labAudio.playError();
        onMistakeAlert('air-bubble-trapped');
      } else if (
        (currentSiphonTarget === 'sample' && res.nextState.sampleStoppered) ||
        (currentSiphonTarget === 'blank' && res.nextState.blankStoppered)
      ) {
        labAudio.playGlassClink();
      }
    }
  };

  // Compute live positions of draggable tools
  const phProbePos = activeTool === 'ph-probe' ? dragPos : layout.phProbeHome;
  const dropperPos = activeTool === 'dropper' ? dragPos : layout.dropperHome;
  const pipettePos = activeTool === 'pipette' ? dragPos : layout.pipetteHome;
  const siphonPos = activeTool === 'siphon' ? dragPos : layout.siphonHome;

  const carboyHoseOrigin = {
    x: layout.carboy.x - (isMobile ? 28 : 42),
    y: layout.carboy.y + 42,
  };

  return (
    <div
      data-tour="bod5-scene1-bench"
      data-spotlight="bod5-scene1-bench"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 select-none touch-none overflow-hidden"
    >
      {/* Compact live cue bar (becomes tappable pulsing fallback cue when Scene 1 hits 100%) */}
      <div
        className={`shrink-0 px-3 py-1.5 border-b flex items-center justify-between gap-2 transition-colors ${
          scene1Ready ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'
        }`}
      >
        {scene1Ready ? (
          <button
            type="button"
            data-testid="bod5-scene1-advance-btn"
            onClick={handleAdvanceNow}
            className="text-start text-xs sm:text-sm font-extrabold text-emerald-900 leading-snug underline decoration-emerald-500/60 underline-offset-2 animate-pulse cursor-pointer"
          >
            {cueText}
          </button>
        ) : (
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">{cueText}</p>
        )}
        <span
          dir="ltr"
          className="shrink-0 text-[11px] font-mono font-bold text-sky-700 bg-sky-50 border border-sky-200 rounded-md px-2 py-0.5"
        >
          P = {matrix.sampleVolumeMl}/300 = {matrix.dilutionFraction.toFixed(2)}
        </span>
      </div>

      {/* Main spacious interactive SVG canvas */}
      <div className="flex-1 min-h-0 w-full relative overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full block touch-none select-none"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={(e) => cancelActiveDrag(e.pointerId)}
          onLostPointerCapture={() => cancelActiveDrag()}
        >
          <Bod5SvgDefs />

          {/* Clean LabCraft bench background */}
          <rect x={0} y={0} width={vbW} height={vbH} fill="#F8FAFC" />
          {/* Upper hero bench surface */}
          <rect x={0} y={layout.trayY - 26} width={vbW} height={26} fill="#E2E8F0" />
          <line x1={0} y1={layout.trayY - 26} x2={vbW} y2={layout.trayY - 26} stroke="#CBD5E1" strokeWidth={2} />

          {/* Bottom thumb-friendly tactile tool tray */}
          <rect x={0} y={layout.trayY} width={vbW} height={vbH - layout.trayY} fill="#F1F5F9" />
          <line x1={0} y1={layout.trayY} x2={vbW} y2={layout.trayY} stroke="#CBD5E1" strokeWidth={2} />
          <text
            x={vbW / 2}
            y={layout.trayY + 21}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={800}
            fill="#475569"
            direction={svgTextDir(isAr ? 'صينية الأدوات التفاعلية — اسحب للأعلى' : 'TACTILE TOOL TRAY — DRAG TO BENCH')}
          >
            {isAr ? 'صينية الأدوات التفاعلية — اسحب للأعلى' : 'TACTILE TOOL TRAY — DRAG TO BENCH'}
          </text>

          {/* Benchtop pH Meter LCD */}
          <PhMeterConsoleSvg
            x={layout.phMeter.x}
            y={layout.phMeter.y}
            scale={layout.phMeter.scale}
            lang={lang}
            currentPh={state.currentPh}
            phChecked={state.phChecked}
            phNeutralized={state.phNeutralized}
          />

          {/* Sample Beaker */}
          <g data-cue="bod5-s1-beaker">
            <SampleBeakerSvg
              x={layout.beaker.x}
              y={layout.beaker.y}
              scale={layout.beaker.scale}
              label={isAr ? 'عينة المياه' : 'Sample'}
              isIndustrial={isIndustrial}
              currentPh={state.currentPh}
              phChecked={state.phChecked}
              phNeutralized={state.phNeutralized}
              highlight={currentCue === 'ph-probe' || currentCue === 'dropper'}
            />
          </g>

          {/* Sample 300 mL BOD Bottle */}
          <Bod300BottleSvg
            x={layout.sampleBottle.x}
            y={layout.sampleBottle.y}
            scale={layout.sampleBottle.scale}
            lang={lang}
            label={isAr ? 'العينة' : 'Sample'}
            subLabel={
              state.sampleStoppered
                ? isAr
                  ? '100% بدون فقاعات ✓'
                  : '100% Bubble-Free ✓'
                : `${Math.round(state.sampleFillPct)}%`
            }
            fillPct={state.sampleFillPct}
            isSample
            isIndustrial={isIndustrial}
            hasAirBubble={state.sampleHasAirBubble}
            stopperState={state.sampleStoppered ? 'seated' : 'off'}
            highlight={
              state.sampleHasAirBubble
                ? 'error'
                : state.sampleStoppered
                  ? 'done'
                  : currentCue === 'pipette' || currentCue === 'siphon-sample'
                    ? 'active'
                    : 'none'
            }
          />

          {/* Blank 300 mL BOD Bottle */}
          <Bod300BottleSvg
            x={layout.blankBottle.x}
            y={layout.blankBottle.y}
            scale={layout.blankBottle.scale}
            lang={lang}
            label={isAr ? 'الشاهد' : 'Blank'}
            subLabel={
              state.blankStoppered
                ? isAr
                  ? '100% بدون فقاعات ✓'
                  : '100% Bubble-Free ✓'
                : `${Math.round(state.blankFillPct)}%`
            }
            fillPct={state.blankFillPct}
            isSample={false}
            hasAirBubble={state.blankHasAirBubble}
            stopperState={state.blankStoppered ? 'seated' : 'off'}
            highlight={
              state.blankHasAirBubble
                ? 'error'
                : state.blankStoppered
                  ? 'done'
                  : currentCue === 'siphon-blank'
                    ? 'active'
                    : 'none'
            }
          />

          {/* Aerated Dilution Water Carboy */}
          <AeratedCarboySvg
            x={layout.carboy.x}
            y={layout.carboy.y}
            scale={layout.carboy.scale}
            lang={lang}
            label={isAr ? 'ماء تخفيف مُهوّى' : 'Dilution Carboy'}
            highlight={currentCue === 'siphon-sample' || currentCue === 'siphon-blank'}
          />

          {/* Flexible cable from pH meter to pH probe */}
          <path
            d={`M ${layout.phMeter.x + 36} ${layout.phMeter.y + 52} Q ${layout.phMeter.x + 70} ${layout.trayY - 24} ${phProbePos.x} ${phProbePos.y - 10}`}
            fill="none"
            stroke="#334155"
            strokeWidth={2.5}
            strokeLinecap="round"
            opacity={0.75}
          />

          {/* Flexible siphon hose from Carboy to draggable Siphon Spout */}
          <path
            d={`M ${carboyHoseOrigin.x} ${carboyHoseOrigin.y} C ${carboyHoseOrigin.x - 45} ${carboyHoseOrigin.y - 35} ${siphonPos.x + 28} ${siphonPos.y - 45} ${siphonPos.x} ${siphonPos.y - 4}`}
            fill="none"
            stroke="#38BDF8"
            strokeWidth={5}
            strokeLinecap="round"
            opacity={0.85}
          />
          <path
            d={`M ${carboyHoseOrigin.x} ${carboyHoseOrigin.y} C ${carboyHoseOrigin.x - 45} ${carboyHoseOrigin.y - 35} ${siphonPos.x + 28} ${siphonPos.y - 45} ${siphonPos.x} ${siphonPos.y - 4}`}
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.6}
            strokeDasharray="6 6"
          />

          {/* Tray labels */}
          <text
            x={layout.phProbeHome.x}
            y={layout.phProbeHome.y + 84}
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fill="#0F172A"
            direction={svgTextDir(isAr ? 'مجس pH' : 'pH Probe')}
          >
            {isAr ? 'مجس pH' : 'pH Probe'}
          </text>
          <text
            x={layout.dropperHome.x}
            y={layout.dropperHome.y + 84}
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fill="#0F172A"
            direction={svgTextDir(isAr ? `معادِلة ${matrix.neutralizerFormula}` : matrix.neutralizerFormula)}
          >
            {isAr ? `معادِلة ${matrix.neutralizerFormula}` : `Neutralizer`}
          </text>
          <text
            x={layout.pipetteHome.x}
            y={layout.pipetteHome.y + 84}
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fill="#0F172A"
            direction={svgTextDir(isAr ? `ماصة ${matrix.sampleVolumeMl} mL` : `${matrix.sampleVolumeMl} mL Pipette`)}
          >
            {isAr ? `ماصة ${matrix.sampleVolumeMl} mL` : `${matrix.sampleVolumeMl} mL`}
          </text>
          <text
            x={layout.siphonHome.x}
            y={layout.siphonHome.y + 66}
            textAnchor="middle"
            fontSize={12}
            fontWeight={800}
            fill="#0369A1"
            direction={svgTextDir(isAr ? 'سيفون الملء' : 'Fill Siphon')}
          >
            {isAr ? 'سيفون الملء' : 'Siphon'}
          </text>

          {/* Draggable Lab Tools (rendered on top for crisp z-order) */}
          <g data-cue="bod5-s1-ph-probe">
            <PhProbeSvg
              x={phProbePos.x}
              y={phProbePos.y}
              active={currentCue === 'ph-probe'}
              onPointerDown={startToolDrag('ph-probe')}
            />
          </g>

          <g data-cue="bod5-s1-dropper">
            <NeutralizerDropperSvg
              x={dropperPos.x}
              y={dropperPos.y}
              formula={matrix.neutralizerFormula}
              dripping={activeTool === 'dropper' && dropperOverBeaker && !state.phNeutralized}
              highlight={currentCue === 'dropper'}
              onPointerDown={startToolDrag('dropper')}
            />
          </g>

          <g data-cue="bod5-s1-pipette">
            <GraduatedPipetteSvg
              x={pipettePos.x}
              y={pipettePos.y}
              volumeMl={matrix.sampleVolumeMl}
              filled={!state.sampleDispensed}
              highlight={currentCue === 'pipette'}
              onPointerDown={startToolDrag('pipette')}
            />
          </g>

          <g data-cue="bod5-s1-siphon">
            <SiphonSpoutSvg
              x={siphonPos.x}
              y={siphonPos.y}
              pouring={activeTool === 'siphon' && siphonTarget !== null}
              highlight={currentCue === 'siphon-sample' || currentCue === 'siphon-blank'}
              onPointerDown={startToolDrag('siphon')}
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

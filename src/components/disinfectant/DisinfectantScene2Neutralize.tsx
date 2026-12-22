import React, { useEffect, useRef, useState } from 'react';
import {
  DisinfectantMistakeCode,
  DisinfectantProtocolId,
  DisinfectantScene2State,
  advanceNeutralizerShake,
  advanceTsaSpread,
  attemptDirectPlateFromTest,
  dispenseTsaRecoveryPlate,
  incubateTsaPlate,
  isContactWindowValid,
  isDisinfectantScene2Complete,
  tickContactTimer,
  transferToNeutralizer,
} from '../../engine/disinfectantEngine';
import { Language } from '../../types/lab';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import {
  RockTrackerState,
  RubTrackerState,
  TOUCH_POINTER_Y_OFFSET_PX,
  advanceAlternatingRock,
  advanceRubProgress,
  createRockTracker,
  createRubTracker,
  isPointInCircle,
  Point2D,
} from '../../utils/kineticPointer';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { labAudio } from '../../utils/audio';
import {
  ContactTimerDialSvg,
  DeNeutralizerTubeSvg,
  DisinfectantSvgDefs,
  IncubatorChamberSvg,
  MicropipetteSvg,
  ReactionTubeSvg,
  StainlessCouponCarrierSvg,
  SterileForcepsSvg,
  SterileSpreaderSvg,
  TsaPlateSvg,
  svgTextDir,
} from './DisinfectantVisuals';

interface DisinfectantScene2NeutralizeProps {
  lang: Language;
  protocolId: DisinfectantProtocolId;
  state: DisinfectantScene2State;
  onChangeState: (updater: (prev: DisinfectantScene2State) => DisinfectantScene2State) => void;
  onMistakeAlert: (code: DisinfectantMistakeCode) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onComplete: () => void;
}

type DragItem =
  | 'timer-dial'
  | 'forceps'
  | 'pipette'
  | 'de-shake'
  | 'spreader'
  | 'plate-control'
  | 'plate-test'
  | null;

export const DisinfectantScene2Neutralize: React.FC<DisinfectantScene2NeutralizeProps> = ({
  lang,
  protocolId,
  state,
  onChangeState,
  onMistakeAlert,
  onStepFeedback,
  onComplete,
}) => {
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isRealistic = diagnostics?.mode === 'realistic';
  const isSurface = protocolId === 'en13697-surface';
  const svgRef = useRef<SVGSVGElement | null>(null);

  const hasScheduledNextRef = useRef(false);
  const nextTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStepFeedbackRef = useRef(onStepFeedback);
  onStepFeedbackRef.current = onStepFeedback;
  const onMistakeRef = useRef(onMistakeAlert);
  onMistakeRef.current = onMistakeAlert;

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

  const vbW = isMobile ? 420 : 960;
  const vbH = isMobile ? 560 : 500;

  const layout = isMobile
    ? {
        timerDial: { x: 70, y: 74, scale: 0.78 },
        testSource: { x: 184, y: 92, scale: 0.85 },
        controlSource: { x: 320, y: 92, scale: 0.85 },
        deTube: { x: 100, y: 236, scale: 0.9 },
        tsaTest: { x: 232, y: 222, scale: 0.88 },
        tsaControl: { x: 344, y: 222, scale: 0.88 },
        trayY: 334,
        forcepsHome: { x: 76, y: 406 },
        pipetteHome: { x: 162, y: 416 },
        spreaderHome: { x: 244, y: 412 },
        incubator: { x: 346, y: 410, scale: 0.86 },
      }
    : {
        timerDial: { x: 112, y: 118, scale: 1.0 },
        testSource: { x: 278, y: 122, scale: 1.02 },
        controlSource: { x: 448, y: 122, scale: 1.02 },
        deTube: { x: 618, y: 130, scale: 1.02 },
        tsaTest: { x: 778, y: 98, scale: 0.98 },
        tsaControl: { x: 778, y: 228, scale: 0.98 },
        trayY: 342,
        forcepsHome: { x: 170, y: 414 },
        pipetteHome: { x: 340, y: 414 },
        spreaderHome: { x: 510, y: 414 },
        incubator: { x: 785, y: 414, scale: 1.0 },
      };

  const [dragging, setDragging] = useState<DragItem>(null);
  const [dragPos, setDragPos] = useState<Point2D>({ x: 0, y: 0 });
  const [holdingCoupon, setHoldingCoupon] = useState(false);
  const [pipetteHoldingTestRaw, setPipetteHoldingTestRaw] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const draggingRef = useRef<DragItem>(null);
  draggingRef.current = dragging;
  const rockTrackerRef = useRef<RockTrackerState>(createRockTracker());
  const rubControlRef = useRef<RubTrackerState>(createRubTracker());
  const rubTestRef = useRef<RubTrackerState>(createRubTracker());

  // Live Contact Timer (~28 simulated seconds per real second -> ~10.5s to 5:00; hold dial to accelerate!)
  useEffect(() => {
    if (!state.timerRunning || state.transferredToNeutralizer) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs) / 1000;
      lastTs = now;
      const speedMultiplier = draggingRef.current === 'timer-dial' ? 88 : 28;
      onChangeState((prev) => {
        const res = tickContactTimer(prev, dt * speedMultiplier);
        if (res.overexposedTriggered) {
          if (!isRealistic) labAudio.playError();
          onMistakeRef.current('overexposed-contact-time');
        }
        return res.next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [state.timerRunning, state.transferredToNeutralizer, onChangeState]);

  // Accelerated 48h 36 °C Incubation once both TSA plates are loaded
  const bothIncubated = state.controlIncubated && state.testIncubated;
  useEffect(() => {
    if (!bothIncubated || state.incubationHours >= 48) return;
    let lastTs = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs) / 1000;
      lastTs = now;
      onChangeState((prev) => {
        if (prev.incubationHours >= 48) return prev;
        return {
          ...prev,
          incubationHours: Math.min(48, Math.round(prev.incubationHours + dt * 32)),
        };
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [bothIncubated, state.incubationHours, onChangeState]);

  const scene2Ready = isDisinfectantScene2Complete(state, isRealistic);

  useEffect(() => {
    if (state.transferredToNeutralizer || state.testPlatedOnTsa) {
      diagnostics?.markStepDone('dose-disinfectant-time');
    }
    if (state.transferredToNeutralizer && state.neutralizerShakenPct >= 99) {
      diagnostics?.markStepDone('quench-in-de-broth');
    }
    if (state.controlIncubated && state.testIncubated) {
      diagnostics?.markStepDone('plate-and-spread');
    }
  }, [
    state.transferredToNeutralizer,
    state.testPlatedOnTsa,
    state.neutralizerShakenPct,
    state.controlIncubated,
    state.testIncubated,
    diagnostics,
  ]);

  const handleAdvanceNow = () => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    onCompleteRef.current();
  };

  useEffect(() => {
    if (!scene2Ready) {
      hasScheduledNextRef.current = false;
      return;
    }
    if (hasScheduledNextRef.current) return;
    hasScheduledNextRef.current = true;
    labAudio.playSuccessFanfare();
    onStepFeedbackRef.current(
      'اكتمل الحضن عند 36 °C لمدة 48 ساعة! جارٍ الانتقال لعدّ المستعمرات وحساب Log₁₀...',
      '48h incubation at 36 °C complete! Advancing to Colony Counting & Log₁₀ Verdict...'
    );
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      onCompleteRef.current();
    }, 1200);
  }, [scene2Ready]);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current);
        nextTimerRef.current = null;
      }
    };
  }, []);

  const toSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const startDrag = (item: DragItem, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setDragging(item);
    setDragPos(pt);
    if (item === 'de-shake') {
      rockTrackerRef.current = {
        ...rockTrackerRef.current,
        anchorX: pt.x,
      };
    }
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const pt = toSvgPt(e);
    setDragPos(pt);
    const cur = stateRef.current;

    // Forceps: hover over Test steel coupon picks it up automatically!
    if (dragging === 'forceps' && isSurface && !cur.transferredToNeutralizer && !holdingCoupon) {
      const tip = { x: pt.x, y: pt.y + 14 };
      if (isPointInCircle(tip, layout.testSource.x, layout.testSource.y, 48)) {
        labAudio.playClick();
        setHoldingCoupon(true);
      }
    }

    // D/E Tube side-to-side shaking
    if (dragging === 'de-shake' && cur.transferredToNeutralizer && cur.neutralizerShakenPct < 100) {
      const result = advanceAlternatingRock(
        rockTrackerRef.current,
        pt.x,
        layout.deTube.x,
        18
      );
      rockTrackerRef.current = result.next;
      if (result.rockTriggered) {
        labAudio.playGlassClink();
        onChangeState((prev) => {
          const next = advanceNeutralizerShake(prev, 20);
          if (prev.neutralizerShakenPct < 99 && next.neutralizerShakenPct >= 99) {
            labAudio.playSuccess();
            onStepFeedbackRef.current(
              'تمت المعادلة الكيميائية بالخرز الزجاجي 100%! ازرع الآن شاهد الماء ومحلول D/E على أطباق TSA.',
              '100% D/E glass-bead neutralization complete! Plate Water Control & Neutralized Test onto TSA.'
            );
          }
          return next;
        });
      }
    }

    // Sterile L-Spreader over Control or Test TSA plates
    if (dragging === 'spreader') {
      const tip = { x: pt.x, y: pt.y + 14 };
      const overControl = isPointInCircle(tip, layout.tsaControl.x, layout.tsaControl.y, 46);
      const overTest = isPointInCircle(tip, layout.tsaTest.x, layout.tsaTest.y, 46);

      if (cur.controlPlatedOnTsa && cur.controlSpreadPct < 100) {
        const nextRub = advanceRubProgress(rubControlRef.current, tip, overControl, 130);
        rubControlRef.current = nextRub;
        const targetPct = Math.round(nextRub.progress * 100);
        if (targetPct > cur.controlSpreadPct) {
          onChangeState((prev) =>
            advanceTsaSpread(prev, 'control', Math.max(0, targetPct - prev.controlSpreadPct))
          );
        }
      }
      if (cur.testPlatedOnTsa && cur.testSpreadPct < 100) {
        const nextRub = advanceRubProgress(rubTestRef.current, tip, overTest, 130);
        rubTestRef.current = nextRub;
        const targetPct = Math.round(nextRub.progress * 100);
        if (targetPct > cur.testSpreadPct) {
          onChangeState((prev) =>
            advanceTsaSpread(prev, 'test', Math.max(0, targetPct - prev.testSpreadPct))
          );
        }
      }
    }
  };

  const cancelActiveDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setHoldingCoupon(false);
    setDragging(null);
  };

  const handleSvgUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (!dragging) return;
    const cur = stateRef.current;
    const dropPos = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? toSvgPt(e) : dragPos;

    if (dragging === 'forceps' && isSurface) {
      const tip = { x: dropPos.x, y: dropPos.y + 14 };
      if (holdingCoupon) {
        // Check if dropped onto D/E Neutralizing Broth
        if (isPointInCircle(tip, layout.deTube.x, layout.deTube.y, 58)) {
          const res = transferToNeutralizer(cur, isRealistic);
          if (res.mistake === 'neutralized-too-early') {
            if (!isRealistic) labAudio.playError();
            onMistakeRef.current(res.mistake);
          } else {
            if (res.mistake) onMistakeRef.current(res.mistake);
            labAudio.playSterileChime();
            onStepFeedbackRef.current(
              'نُقل القرص إلى مرق D/E! امسك أنبوب D/E وهزّه جانبياً (Vortex) لتفكيك البكتيريا.',
              '316L coupon dropped into D/E Broth! Shake the D/E tube side-to-side (vortex) to 100%.'
            );
          }
          onChangeState(() => res.next);
        }
        // Check if accidentally dropped onto Test TSA directly without D/E neutralization!
        else if (isPointInCircle(tip, layout.tsaTest.x, layout.tsaTest.y, 54)) {
          if (!isRealistic) labAudio.playError();
          onMistakeRef.current('direct-plate-without-neutralizer');
          onChangeState((prev) => attemptDirectPlateFromTest(prev, isRealistic));
        }
      }
      setHoldingCoupon(false);
    }

    if (dragging === 'pipette') {
      const tip = { x: dragPos.x, y: dragPos.y + 46 };

      // A. Aspirating from Suspension Test Tube (EN 1276 mode)
      if (
        !isSurface &&
        !cur.transferredToNeutralizer &&
        isPointInCircle(tip, layout.testSource.x, layout.testSource.y, 54)
      ) {
        labAudio.playLiquidDrop();
        setPipetteHoldingTestRaw(true);
        onStepFeedbackRef.current(
          'تم سحب 1.0 mL من أنبوب الاختبار — فرّغه فوراً في مرق المعادلة D/E عند 5:00 min!',
          'Aspirated 1.0 mL from Test tube — dispense into D/E Neutralizing Broth at 5:00 min!'
        );
      }
      // B. Dropping raw Test Suspension into D/E Broth vs directly onto TSA
      else if (pipetteHoldingTestRaw && !cur.transferredToNeutralizer) {
        if (isPointInCircle(tip, layout.deTube.x, layout.deTube.y, 58)) {
          const res = transferToNeutralizer(cur, isRealistic);
          if (res.mistake === 'neutralized-too-early') {
            if (!isRealistic) labAudio.playError();
            onMistakeRef.current(res.mistake);
          } else {
            if (res.mistake) onMistakeRef.current(res.mistake);
            labAudio.playSterileChime();
            setPipetteHoldingTestRaw(false);
            onStepFeedbackRef.current(
              'نُقلت العينة إلى مرق D/E! امسك أنبوب D/E وهزّه جانبياً حتى 100%.',
              'Dispensed into D/E Broth! Shake the D/E tube side-to-side until 100%.'
            );
          }
          onChangeState(() => res.next);
        } else if (isPointInCircle(tip, layout.tsaTest.x, layout.tsaTest.y, 54)) {
          if (!isRealistic) labAudio.playError();
          setPipetteHoldingTestRaw(false);
          onMistakeRef.current('direct-plate-without-neutralizer');
          onChangeState((prev) => attemptDirectPlateFromTest(prev, isRealistic));
        } else {
          setPipetteHoldingTestRaw(false);
        }
      }
      // C. Aspirating Water Control -> Control TSA
      else if (isPointInCircle(tip, layout.controlSource.x, layout.controlSource.y, 54)) {
        labAudio.playLiquidDrop();
        onChangeState((prev) => ({ ...prev, pipetteLoad: 'water-control' }));
      }
      // D. Aspirating Neutralized Test from D/E Tube -> Test TSA
      else if (
        cur.transferredToNeutralizer &&
        isPointInCircle(tip, layout.deTube.x, layout.deTube.y, 54)
      ) {
        labAudio.playLiquidDrop();
        onChangeState((prev) => ({ ...prev, pipetteLoad: 'neutralized-test' }));
      }
      // E. Dispensing onto Control TSA
      else if (
        cur.pipetteLoad === 'water-control' &&
        isPointInCircle(tip, layout.tsaControl.x, layout.tsaControl.y, 54)
      ) {
        const res = dispenseTsaRecoveryPlate(cur, 'control', isRealistic);
        if (res.mistake) {
          if (!isRealistic) labAudio.playError();
          onMistakeRef.current(res.mistake);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.next);
      }
      // F. Dispensing onto Test TSA
      else if (
        cur.pipetteLoad === 'neutralized-test' &&
        isPointInCircle(tip, layout.tsaTest.x, layout.tsaTest.y, 54)
      ) {
        const res = dispenseTsaRecoveryPlate(cur, 'test', isRealistic);
        if (res.mistake) {
          if (!isRealistic) labAudio.playError();
          onMistakeRef.current(res.mistake);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.next);
      }
    }

    // Dragging spread TSA plates into 36 °C Incubator
    if (dragging === 'plate-control' || dragging === 'plate-test') {
      if (isPointInCircle(dragPos, layout.incubator.x, layout.incubator.y, 68)) {
        const target = dragging === 'plate-control' ? 'control' : 'test';
        const res = incubateTsaPlate(cur, target, isRealistic);
        if (res.mistake) {
          if (!isRealistic) labAudio.playError();
          onMistakeRef.current(res.mistake);
        } else {
          labAudio.playSuccess();
        }
        onChangeState(() => res.next);
      }
    }

    setDragging(null);
  };

  const stepCue = (() => {
    if (scene2Ready) {
      return isAr
        ? '✓ اكتمل الحضن 48 ساعة عند 36 °C! انقر هنا للانتقال الفوري لعدّ المستعمرات وحساب Log₁₀'
        : '✓ 48h incubation complete! Tap here to open Colony Counter & Log₁₀ Verdict';
    }
    if (isRealistic) {
      return isAr
        ? 'اختبار واقعي — المشهد 2: أدرِ زمن التلامس والمعادلة والزرع والحضن وفق البروتوكول'
        : 'Realistic Mode — Scene 2: Manage contact time, neutralization, recovery plating, and incubation';
    }
    if (!state.transferredToNeutralizer) {
      if (!isContactWindowValid(state.contactElapsedSec) && state.contactElapsedSec < 290) {
        return isAr
          ? '1. راقب مؤقت التلامس حتى المنطقة الخضراء (5:00 د) — اضغط مطولاً على القرص لتسريع الزمن'
          : '1. Watch Contact Timer enter green 5:00 min window — hold the dial to accelerate';
      }
      return isSurface
        ? isAr
          ? '2. الآن (5:00 د)! اسحب القرص بالملقط المعقم إلى مرق المعادلة D/E فوراً (لا تزرع على TSA مباشرة!)'
          : '2. At 5:00 min! Drag 316L coupon with Forceps into D/E Neutralizer immediately (never plate directly!)'
        : isAr
          ? '2. الآن (5:00 د)! اسحب 1.0 mL من الاختبار بالماصة إلى مرق المعادلة D/E فوراً'
          : '2. At 5:00 min! Pipette 1.0 mL from Test into D/E Neutralizing Broth immediately';
    }
    if (state.neutralizerShakenPct < 99) {
      return isAr
        ? `3. امسك أنبوب D/E ورجّه يميناً ويساراً لفك الأغشية الحيوية وإتمام التعادل (${Math.round(state.neutralizerShakenPct)}%)`
        : `3. Grab D/E Neutralizer tube and rock side-to-side to vortex glass beads (${Math.round(state.neutralizerShakenPct)}%)`;
    }
    if (!state.controlPlatedOnTsa || !state.testPlatedOnTsa) {
      return isAr
        ? '4. بالماصة انقل شاهد الماء ← طبق شاهد TSA، ومن مرق D/E ← طبق اختبار TSA'
        : '4. Pipette Water Control → TSA Control, and Neutralized D/E → TSA Test';
    }
    if (state.controlSpreadPct < 99 || state.testSpreadPct < 99) {
      return isAr
        ? '5. اسحب ناشر L المعقّم وافرده فوق طبقي اختبار وشاهد TSA حتى 100%'
        : '5. Sweep Sterile L-Spreader over both Test & Control TSA plates to 100%';
    }
    if (!state.controlIncubated || !state.testIncubated) {
      return isAr
        ? '6. اسحب طبقي TSA المفرودَين إلى الحاضنة عند 36 °C (48 ساعة)'
        : '6. Drag both spread TSA plates into the 36 °C Incubator (48h)';
    }
    return isAr
      ? `جارٍ التحضين عند 36 °C... (${state.incubationHours} / 48 س)`
      : `Incubating at 36 °C... (${state.incubationHours} / 48 h)`;
  })();

  const activeForcepsPos = dragging === 'forceps' ? dragPos : layout.forcepsHome;
  const activePipettePos = dragging === 'pipette' ? dragPos : layout.pipetteHome;
  const activeSpreaderPos = dragging === 'spreader' ? dragPos : layout.spreaderHome;
  const activeDePos = dragging === 'de-shake' ? dragPos : { x: layout.deTube.x, y: layout.deTube.y };
  const activeTsaTestPos = dragging === 'plate-test' ? dragPos : { x: layout.tsaTest.x, y: layout.tsaTest.y };
  const activeTsaCtrlPos = dragging === 'plate-control' ? dragPos : { x: layout.tsaControl.x, y: layout.tsaControl.y };

  return (
    <div
      data-tour="disinfectant-scene2"
      data-spotlight="disinfectant-scene2"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 select-none overflow-hidden"
    >
      {/* Top Guided Cue + Zero-Softlock Tappable Completion Banner */}
      <div
        role={scene2Ready ? 'button' : undefined}
        tabIndex={scene2Ready ? 0 : undefined}
        onClick={scene2Ready ? handleAdvanceNow : undefined}
        onKeyDown={
          scene2Ready
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') handleAdvanceNow();
              }
            : undefined
        }
        className={`shrink-0 px-3 sm:px-5 py-2 border-b text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition ${
          scene2Ready
            ? 'bg-emerald-600 text-white border-emerald-700 cursor-pointer animate-pulse shadow-sm'
            : 'bg-purple-50 text-purple-950 border-purple-200'
        }`}
      >
        <span>{stepCue}</span>
        <span
          dir="ltr"
          className="font-mono text-[11px] font-extrabold shrink-0 [unicode-bidi:isolate]"
        >
          {Math.floor(state.contactElapsedSec / 60)}:
          {Math.floor(state.contactElapsedSec % 60)
            .toString()
            .padStart(2, '0')}
        </span>
      </div>

      {/* Tactile SVG Stage */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          onPointerMove={handleSvgMove}
          onPointerUp={handleSvgUp}
          onPointerCancel={(e) => cancelActiveDrag(e.pointerId)}
          onLostPointerCapture={() => cancelActiveDrag()}
          className="w-full h-full max-w-5xl touch-none select-none rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <DisinfectantSvgDefs />
          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#de-bench-bg)" />

          {/* Bottom Tray */}
          <rect
            x={10}
            y={layout.trayY}
            width={vbW - 20}
            height={vbH - layout.trayY - 10}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.4}
          />
          <text
            x={vbW / 2}
            y={layout.trayY + 19}
            textAnchor="middle"
            className="fill-slate-500 font-bold"
            style={{ fontSize: '12px', ...svgTextDir(isAr ? 'أدوات المعادلة والزرع والحاضنة (36°م)' : 'Neutralization Tools, Spreader & 36 °C Incubator') }}
            pointerEvents="none"
          >
            {isAr ? 'أدوات المعادلة والزرع والحاضنة (36°م)' : 'Neutralization Tools, Spreader & 36 °C Incubator'}
          </text>

          {/* 1. Tactile Contact Timer Dial */}
          <g data-cue="dis-s2-timer" onPointerDown={(e) => startDrag('timer-dial', e)}>
            <ContactTimerDialSvg
              x={layout.timerDial.x}
              y={layout.timerDial.y}
              scale={layout.timerDial.scale}
              elapsedSec={state.contactElapsedSec}
              label={isAr ? 'مؤقت التلامس' : 'Contact Timer'}
              subLabel={isAr ? 'امسك للتسريع' : 'Hold to Speed'}
              active={dragging === 'timer-dial'}
              lang={lang}
            />
          </g>

          {/* 2. Test & Water Control Source Vessels */}
          {isSurface ? (
            <>
              <StainlessCouponCarrierSvg
                x={layout.testSource.x}
                y={layout.testSource.y}
                scale={layout.testSource.scale}
                label={isAr ? 'قرص الاختبار' : 'Test Coupon'}
                subLabel={
                  state.transferredToNeutralizer
                    ? isAr
                      ? 'نُقل لـ D/E ✓'
                      : 'In D/E ✓'
                    : isAr
                      ? 'المطهّر فعّال'
                      : 'Disinf. Active'
                }
                hasBsa
                hasInoculum
                driedPct={100}
                hasDisinfectant={!state.transferredToNeutralizer}
                couponRemoved={state.transferredToNeutralizer || holdingCoupon}
                highlight={!state.transferredToNeutralizer && isContactWindowValid(state.contactElapsedSec)}
              />
              <StainlessCouponCarrierSvg
                x={layout.controlSource.x}
                y={layout.controlSource.y}
                scale={layout.controlSource.scale}
                label={isAr ? 'شاهد الماء' : 'Water Control'}
                subLabel={isAr ? 'مرجع N₀' : 'N₀ Baseline'}
                hasBsa
                hasInoculum
                driedPct={100}
                hasDisinfectant={false}
                isControl
              />
            </>
          ) : (
            <>
              <ReactionTubeSvg
                x={layout.testSource.x}
                y={layout.testSource.y}
                scale={layout.testSource.scale}
                label={isAr ? 'أنبوب الاختبار' : 'Test Tube'}
                subLabel={
                  state.transferredToNeutralizer
                    ? isAr
                      ? 'عُودل ✓'
                      : 'Sampled ✓'
                    : isAr
                      ? 'اسحب 1.0 mL'
                      : 'Take 1.0 mL'
                }
                hasBsa
                hasInoculum
                hasDisinfectant
                highlight={!state.transferredToNeutralizer && isContactWindowValid(state.contactElapsedSec)}
              />
              <ReactionTubeSvg
                x={layout.controlSource.x}
                y={layout.controlSource.y}
                scale={layout.controlSource.scale}
                label={isAr ? 'شاهد الماء' : 'Water Control'}
                subLabel={isAr ? 'مرجع N₀' : 'N₀ Control'}
                hasBsa
                hasInoculum
                hasDisinfectant={false}
                isControl
              />
            </>
          )}

          {/* 3. Purple D/E Neutralizing Broth Tube (Draggable to Shake!) */}
          <g
            data-cue="dis-s2-neutralizer"
            onPointerDown={(e) => {
              if (state.transferredToNeutralizer && state.neutralizerShakenPct < 100) {
                startDrag('de-shake', e);
              }
            }}
            style={{
              cursor:
                state.transferredToNeutralizer && state.neutralizerShakenPct < 100
                  ? 'grab'
                  : 'default',
            }}
          >
            <DeNeutralizerTubeSvg
              x={activeDePos.x}
              y={activeDePos.y}
              scale={layout.deTube.scale}
              label={isAr ? 'مرق D/E المعادل' : 'D/E Neutralizer'}
              subLabel={
                state.neutralizerShakenPct >= 99
                  ? isAr
                    ? 'معادَل 100% ✓'
                    : 'Neutralized ✓'
                  : state.transferredToNeutralizer
                    ? isAr
                      ? `رجّ يميناً/يساراً (${Math.round(state.neutralizerShakenPct)}%)`
                      : `Shake Side-to-Side (${Math.round(state.neutralizerShakenPct)}%)`
                    : isAr
                      ? '+ خرز زجاجي'
                      : '+ Glass Beads'
              }
              hasSample={state.transferredToNeutralizer}
              hasSteelCoupon={isSurface && state.transferredToNeutralizer}
              shakenPct={state.neutralizerShakenPct}
              highlight={
                (isContactWindowValid(state.contactElapsedSec) && !state.transferredToNeutralizer) ||
                (state.transferredToNeutralizer && state.neutralizerShakenPct < 99)
              }
            />
          </g>

          {/* 4. TSA Recovery Plates (Test & Water Control) */}
          {!state.testIncubated && (
            <g
              data-cue="dis-s2-plate-test"
              onPointerDown={(e) => {
                if (state.testPlatedOnTsa && state.testSpreadPct >= 99) {
                  startDrag('plate-test', e);
                }
              }}
              style={{ cursor: state.testPlatedOnTsa && state.testSpreadPct >= 99 ? 'grab' : 'default' }}
            >
              <TsaPlateSvg
                x={activeTsaTestPos.x}
                y={activeTsaTestPos.y}
                scale={layout.tsaTest.scale}
                label={isAr ? 'اختبار TSA' : 'TSA Test'}
                subLabel={
                  state.testSpreadPct >= 99
                    ? isAr
                      ? 'اسحب للحاضنة ↘'
                      : 'Drag to Incub. ↘'
                    : state.testPlatedOnTsa
                      ? `${Math.round(state.testSpreadPct)}%`
                      : isAr
                        ? 'بعد D/E فقط'
                        : 'After D/E Only'
                }
                plated={state.testPlatedOnTsa}
                spreadPct={state.testSpreadPct}
                incubated={state.testIncubated}
                highlight={state.pipetteLoad === 'neutralized-test' || (state.testPlatedOnTsa && state.testSpreadPct < 99)}
              />
            </g>
          )}

          {!state.controlIncubated && (
            <g
              onPointerDown={(e) => {
                if (state.controlPlatedOnTsa && state.controlSpreadPct >= 99) {
                  startDrag('plate-control', e);
                }
              }}
              style={{ cursor: state.controlPlatedOnTsa && state.controlSpreadPct >= 99 ? 'grab' : 'default' }}
            >
              <TsaPlateSvg
                x={activeTsaCtrlPos.x}
                y={activeTsaCtrlPos.y}
                scale={layout.tsaControl.scale}
                label={isAr ? 'شاهد TSA' : 'TSA Control'}
                subLabel={
                  state.controlSpreadPct >= 99
                    ? isAr
                      ? 'اسحب للحاضنة ↘'
                      : 'Drag to Incub. ↘'
                    : state.controlPlatedOnTsa
                      ? `${Math.round(state.controlSpreadPct)}%`
                      : isAr
                        ? 'شاهد N₀'
                        : 'N₀ Control'
                }
                plated={state.controlPlatedOnTsa}
                spreadPct={state.controlSpreadPct}
                incubated={state.controlIncubated}
                highlight={state.pipetteLoad === 'water-control' || (state.controlPlatedOnTsa && state.controlSpreadPct < 99)}
              />
            </g>
          )}

          {/* 5. Incubator 36 °C */}
          <g data-cue="dis-s2-incubator">
            <IncubatorChamberSvg
              x={layout.incubator.x}
              y={layout.incubator.y}
              scale={layout.incubator.scale}
              title={isAr ? 'الحاضنة (36°م)' : '36 °C Incubator'}
              hours={state.incubationHours}
              platesInside={(state.controlIncubated ? 1 : 0) + (state.testIncubated ? 1 : 0)}
              highlight={state.controlSpreadPct >= 99 && state.testSpreadPct >= 99 && !bothIncubated}
              lang={lang}
            />
          </g>

          {/* 6. Tray Tools: Forceps, Pipette, Spreader */}
          {isSurface && (
            <g onPointerDown={(e) => startDrag('forceps', e)}>
              <SterileForcepsSvg
                x={activeForcepsPos.x}
                y={activeForcepsPos.y}
                holdingCoupon={holdingCoupon}
                label={isAr ? 'ملقط معقّم' : 'Sterile Forceps'}
                isDragging={dragging === 'forceps'}
              />
            </g>
          )}

          <g data-cue="dis-s2-pipette" onPointerDown={(e) => startDrag('pipette', e)}>
            <MicropipetteSvg
              x={activePipettePos.x}
              y={activePipettePos.y}
              hasTip={state.hasFreshTip}
              load={pipetteHoldingTestRaw ? 'disinfectant' : state.pipetteLoad}
              label={isAr ? 'الماصة' : 'Pipette'}
              isDragging={dragging === 'pipette'}
            />
          </g>

          <g data-cue="dis-s2-spreader" onPointerDown={(e) => startDrag('spreader', e)}>
            <SterileSpreaderSvg
              x={activeSpreaderPos.x}
              y={activeSpreaderPos.y}
              label={isAr ? 'ناشر L' : 'L-Spreader'}
              isDragging={dragging === 'spreader'}
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

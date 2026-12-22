import React, { useEffect, useRef, useState } from 'react';
import {
  Bod5MistakeCode,
  Bod5Scenario,
  Bod5Scene2State,
  advanceWaterSeal,
  closeIncubatorDoor,
  isScene2Complete,
  loadBottleIntoIncubator,
  lockInitialDo1,
  placeEvaporationCap,
  removeBottleStopper,
  reseatBottleStopper,
  setIncubationDayDial,
} from '../../engine/bod5Engine';
import { Language } from '../../types/lab';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import {
  TOUCH_POINTER_Y_OFFSET_PX,
  isPointInCircle,
  isPointInRect,
  Point2D,
} from '../../utils/kineticPointer';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { labAudio } from '../../utils/audio';
import {
  Bod300BottleSvg,
  Bod5SvgDefs,
  DarkIncubatorSvg,
  DoMeterConsoleSvg,
  DoProbeSvg,
  OverCapToolSvg,
  WashBottleSvg,
  svgTextDir,
} from './Bod5Visuals';

interface Bod5Scene2IncubateProps {
  lang: Language;
  scenario: Bod5Scenario;
  state: Bod5Scene2State;
  onChangeState: (updater: (prev: Bod5Scene2State) => Bod5Scene2State) => void;
  onMistakeAlert: (code: Bod5MistakeCode) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onComplete: () => void;
}

type DragItem =
  | 'do-probe'
  | 'wash-bottle'
  | 'over-cap'
  | 'bottle-blank'
  | 'bottle-sample'
  | 'dial'
  | null;

export const Bod5Scene2Incubate: React.FC<Bod5Scene2IncubateProps> = ({
  lang,
  scenario,
  state,
  onChangeState,
  onMistakeAlert,
  onStepFeedback,
  onComplete,
}) => {
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isRealistic = diagnostics?.mode === 'realistic';
  const isIndustrial = scenario.matrixId === 'industrial-wastewater';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const hasScheduledScene3Ref = useRef(false);
  const scene3TimerRef = useRef<number | null>(null);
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

  // Mobile portrait viewBox 420x560 (Top 58% hero bench / Bottom 42% tray) vs Desktop 960x500
  const vbW = isMobile ? 420 : 960;
  const vbH = isMobile ? 560 : 500;

  const layout = isMobile
    ? {
        doMeter: { x: 80, y: 12, scale: 0.86 },
        incubator: { x: 162, y: 8, width: 244, height: 148 },
        blankBottle: { x: 112, y: 174, scale: 0.88 },
        sampleBottle: { x: 274, y: 174, scale: 0.88 },
        trayY: 356,
        doProbeHome: { x: 86, y: 412 },
        washHome: { x: 210, y: 422 },
        capHome: { x: 334, y: 438 },
      }
    : {
        doMeter: { x: 150, y: 54, scale: 1.05 },
        blankBottle: { x: 320, y: 144, scale: 1.05 },
        sampleBottle: { x: 486, y: 144, scale: 1.05 },
        incubator: { x: 635, y: 106, width: 292, height: 224 },
        trayY: 364,
        doProbeHome: { x: 220, y: 400 },
        washHome: { x: 450, y: 408 },
        capHome: { x: 675, y: 422 },
      };

  const [dragItem, setDragItem] = useState<DragItem>(null);
  const [dragPos, setDragPos] = useState<Point2D>({ x: 0, y: 0 });
  const [probeHoverBottle, setProbeHoverBottle] = useState<'blank' | 'sample' | null>(null);
  const [probeHoldPct, setProbeHoldPct] = useState(0);
  const [washHoverBottle, setWashHoverBottle] = useState<'blank' | 'sample' | null>(null);
  const [lastLcdReading, setLastLcdReading] = useState<number | null>(null);
  const [lastLcdLocked, setLastLcdLocked] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const probeHoverRef = useRef<'blank' | 'sample' | null>(null);
  probeHoverRef.current = probeHoverBottle;
  const washHoverRef = useRef<'blank' | 'sample' | null>(null);
  washHoverRef.current = washHoverBottle;
  const dialLastAngleRef = useRef<number | null>(null);

  // Continuous hold loop for DO1 probe stabilization & Flared-collar Water Seal filling
  useEffect(() => {
    if (dragItem !== 'do-probe' && dragItem !== 'wash-bottle') return;
    let lastTs = performance.now();
    let holdProgress = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;

      if (dragItem === 'do-probe') {
        const target = probeHoverRef.current;
        if (target) {
          const alreadyMeasured =
            target === 'blank' ? stateRef.current.blankDo1Measured : stateRef.current.sampleDo1Measured;
          const targetReading = target === 'blank' ? scenario.blankDo1 : scenario.sampleDo1;
          if (!alreadyMeasured) {
            holdProgress = Math.min(100, holdProgress + (dt / 850) * 100);
            setProbeHoldPct(holdProgress);
            setLastLcdReading(Number((targetReading - (1 - holdProgress / 100) * 0.4).toFixed(1)));
            setLastLcdLocked(false);
            if (holdProgress >= 100) {
              labAudio.playSterileChime();
              setLastLcdReading(targetReading);
              setLastLcdLocked(true);
              onChangeState((prev) => lockInitialDo1(prev, target));
              onStepFeedback(
                target === 'blank'
                  ? `تم تثبيت قراءة DO₁ للشاهد (${scenario.blankDo1.toFixed(1)} mg/L)! أعد السدادة الزجاجية بإحكام.`
                  : `تم تثبيت قراءة DO₁ للعينة (${scenario.sampleDo1.toFixed(1)} mg/L)! أعد السدادة الزجاجية بإحكام.`,
                target === 'blank'
                  ? `Blank DO₁ locked at ${scenario.blankDo1.toFixed(1)} mg/L! Re-seat the glass stopper.`
                  : `Sample DO₁ locked at ${scenario.sampleDo1.toFixed(1)} mg/L! Re-seat the glass stopper.`
              );
            }
          } else {
            setLastLcdReading(targetReading);
            setLastLcdLocked(true);
          }
        } else {
          holdProgress = 0;
          setProbeHoldPct(0);
        }
      }

      if (dragItem === 'wash-bottle') {
        const target = washHoverRef.current;
        if (target) {
          const deltaPct = (dt / 1000) * 95; // ~1.05s to fill flared collar
          onChangeState((prev) => {
            const before = target === 'blank' ? prev.blankWaterSealPct : prev.sampleWaterSealPct;
            const next = advanceWaterSeal(prev, target, deltaPct);
            const after = target === 'blank' ? next.blankWaterSealPct : next.sampleWaterSealPct;
            if (before < 100 && after >= 100) {
              labAudio.playLiquidDrop();
              onStepFeedback(
                'تم ملء الختم المائي حول السدادة! الآن اسحب غطاء منع التبخر فوق الرقبة.',
                'Flared-collar water seal filled! Now drag an evaporation cap onto the bottle neck.'
              );
            }
            return next;
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [dragItem, scenario.blankDo1, scenario.sampleDo1, onChangeState, onStepFeedback]);

  const scene2Ready = isScene2Complete(state, isRealistic);

  useEffect(() => {
    if (scene2Ready) {
      diagnostics?.markStepDone('measure-do1-seal-incubate');
    }
  }, [scene2Ready, diagnostics]);

  const handleAdvanceNow = () => {
    if (scene3TimerRef.current !== null) {
      window.clearTimeout(scene3TimerRef.current);
      scene3TimerRef.current = null;
    }
    onCompleteRef.current();
  };

  // Complete Scene 2 once Day 5 is reached in dark incubator
  // Depends ONLY on boolean scene2Ready so unrelated toast/pointer re-renders never cancel the 1200ms timeout.
  useEffect(() => {
    if (!scene2Ready) {
      hasScheduledScene3Ref.current = false;
      return;
    }
    if (hasScheduledScene3Ref.current) return;
    hasScheduledScene3Ref.current = true;
    labAudio.playSuccessFanfare();
    onStepFeedbackRef.current(
      'اكتمل الحضن المظلم 5 أيام عند 20 °C! جارٍ الانتقال لقياس DO₅ وتدقيق الصلاحية...',
      '5-Day Dark 20 °C incubation complete! Advancing to DO₅ reading and APHA 5210B audit...'
    );
    scene3TimerRef.current = window.setTimeout(() => {
      scene3TimerRef.current = null;
      onCompleteRef.current();
    }, 1200);
  }, [scene2Ready]);

  useEffect(() => {
    return () => {
      if (scene3TimerRef.current !== null) {
        window.clearTimeout(scene3TimerRef.current);
        scene3TimerRef.current = null;
      }
    };
  }, []);

  // Guided step prompt
  const cueText = (() => {
    if (scene2Ready) {
      return isAr
        ? 'اكتمل الحضن المظلم 5 أيام — جاري الانتقال لقياس DO₅... (اضغط هنا للمتابعة فوراً)'
        : '5-day dark incubation complete — advancing to DO₅... (Tap here to continue now)';
    }
    if (isRealistic) {
      return isAr
        ? 'اختبار واقعي — المشهد 2: أجرِ قياس DO₁ وأكمل تحضير القارورتين والحضن المظلم 5 أيام'
        : 'Realistic Mode — Scene 2: Perform DO₁ measurement, bottle sealing, and 5-day dark incubation';
    }
    if (!state.blankStopperRemoved && !state.blankDo1Measured) {
      return isAr
        ? '1. اسحب السدادة الزجاجية عن قارورة Blank (أو Sample) ثم اغمر مجس DO لتسجيل DO₁'
        : '1. Tap/swipe the glass stopper off Blank (or Sample), then dip the DO probe to lock DO₁';
    }
    if (!state.blankDo1Measured || !state.sampleDo1Measured) {
      return isAr
        ? '2. اسحب مجس الأكسجين المذاب (DO) داخل عنق كل قارورة مفتوحة حتى تثبت قراءة DO₁'
        : '2. Hold the stirring DO probe vertically inside each uncapped bottle neck until DO₁ locks';
    }
    if (!state.blankStopperReseated || !state.sampleStopperReseated) {
      return isAr
        ? '3. اضغط أو اسحب السدادة المرفوعة لإعادة إحكام إغلاق القارورتين قبل الختم المائي'
        : '3. Tap/push each lifted glass stopper back down to re-seat it bubble-free';
    }
    if (state.blankWaterSealPct < 98 || state.sampleWaterSealPct < 98) {
      return isAr
        ? '4. اسحب زجاجة الغسيل dH₂O وأبقِها فوق الطوق الزجاجي المتسع لملء الختم المائي 100%'
        : '4. Hold the dH₂O wash bottle nozzle over each flared glass collar to fill the water seal';
    }
    if (!state.blankCapOn || !state.sampleCapOn) {
      return isAr
        ? '5. اسحب أغطية منع التبخر وضعها فوق فوهة كل قارورة مختومة بالماء'
        : '5. Drag an evaporation over-cap onto each water-sealed bottle neck';
    }
    if (!state.blankInIncubator || !state.sampleInIncubator) {
      return isAr
        ? '6. اسحب القارورتين المختومتين إلى داخل الحاضنة المظلمة 20 °C'
        : '6. Drag both sealed bottles into the Dark 20 °C BOD Incubator';
    }
    if (!state.incubatorDoorClosed) {
      return isAr
        ? '7. اسحب باب الحاضنة المظلمة لإغلاقه وتفعيل حالة الظلام التام (0 lux)'
        : '7. Tap/swipe the light-tight incubator door shut to verify 0 lux darkness';
    }
    return isAr
      ? `8. أدر قرص الـ 5 أيام باتجاه عقارب الساعة حتى Day 5 (الحالي: Day ${state.incubationDay.toFixed(1)})`
      : `8. Rotate the 5-Day rotary dial clockwise to Day 5 (Current: Day ${state.incubationDay.toFixed(1)})`;
  })();

  const handleStopperInteract = (bottle: 'blank' | 'sample') => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    const removed = bottle === 'blank' ? state.blankStopperRemoved : state.sampleStopperRemoved;
    const measured = bottle === 'blank' ? state.blankDo1Measured : state.sampleDo1Measured;
    const reseated = bottle === 'blank' ? state.blankStopperReseated : state.sampleStopperReseated;

    if (!removed) {
      labAudio.playGlassClink();
      onChangeState((prev) => removeBottleStopper(prev, bottle));
    } else if (measured && !reseated) {
      labAudio.playGlassClink();
      onChangeState((prev) => reseatBottleStopper(prev, bottle));
    }
  };

  const toSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const startDrag = (item: DragItem) => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setDragItem(item);
    setDragPos(pt);
    if (item === 'dial') {
      const dialCx = layout.incubator.x + layout.incubator.width - 46;
      const dialCy = layout.incubator.y + layout.incubator.height - 64;
      dialLastAngleRef.current = Math.atan2(pt.y - dialCy, pt.x - dialCx);
    }
  };

  const handleDoorInteract = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (state.blankInIncubator && state.sampleInIncubator && !state.incubatorDoorClosed) {
      labAudio.playCapTwist();
      onChangeState((prev) => closeIncubatorDoor(prev));
      onStepFeedback(
        'تم إغلاق الحاضنة المظلمة (0 lux عند 20 °C)! أدر قرص الـ 5 أيام باتجاه عقارب الساعة.',
        'Dark incubator sealed (0 lux at 20 °C)! Now rotate the 5-day dial clockwise.'
      );
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragItem) return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    const blankNeck = { x: layout.blankBottle.x, y: layout.blankBottle.y + 30 };
    const sampleNeck = { x: layout.sampleBottle.x, y: layout.sampleBottle.y + 30 };

    if (dragItem === 'do-probe') {
      const tip = { x: pt.x, y: pt.y + 66 };
      if (
        !state.blankInIncubator &&
        state.blankStopperRemoved &&
        !state.blankStopperReseated &&
        isPointInCircle(tip, blankNeck.x, blankNeck.y + 24, 52)
      ) {
        setProbeHoverBottle('blank');
      } else if (
        !state.sampleInIncubator &&
        state.sampleStopperRemoved &&
        !state.sampleStopperReseated &&
        isPointInCircle(tip, sampleNeck.x, sampleNeck.y + 24, 52)
      ) {
        setProbeHoverBottle('sample');
      } else {
        setProbeHoverBottle(null);
      }
    } else if (dragItem === 'wash-bottle') {
      const nozzle = { x: pt.x - 24, y: pt.y - 6 };
      if (
        !state.blankInIncubator &&
        state.blankStopperReseated &&
        isPointInCircle(nozzle, blankNeck.x, blankNeck.y, 58)
      ) {
        setWashHoverBottle('blank');
      } else if (
        !state.sampleInIncubator &&
        state.sampleStopperReseated &&
        isPointInCircle(nozzle, sampleNeck.x, sampleNeck.y, 58)
      ) {
        setWashHoverBottle('sample');
      } else {
        setWashHoverBottle(null);
      }
    } else if (dragItem === 'dial') {
      const dialCx = layout.incubator.x + layout.incubator.width - 46;
      const dialCy = layout.incubator.y + layout.incubator.height - 64;
      const angle = Math.atan2(pt.y - dialCy, pt.x - dialCx);
      if (dialLastAngleRef.current !== null) {
        let delta = angle - dialLastAngleRef.current;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        if (delta > 0.03) {
          const dayAdvance = (delta / (Math.PI * 1.45)) * 5;
          const res = setIncubationDayDial(
            stateRef.current,
            stateRef.current.incubationDay + dayAdvance,
            isRealistic
          );
          if (res.alert) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.alert);
          }
          if (!res.alert || isRealistic) {
            const prevFloor = Math.floor(stateRef.current.incubationDay);
            const nextFloor = Math.floor(res.nextState.incubationDay);
            if (nextFloor > prevFloor) {
              labAudio.playClockTick(1 + nextFloor * 0.08);
            }
            onChangeState(() => res.nextState);
          }
        }
      }
      dialLastAngleRef.current = angle;
    }
  };

  const resetDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setDragItem(null);
    setProbeHoverBottle(null);
    setProbeHoldPct(0);
    setWashHoverBottle(null);
    dialLastAngleRef.current = null;
  };

  const finishDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (!dragItem) return;
    const item = dragItem;
    const pos = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? toSvgPt(e) : dragPos;
    resetDrag();

    const blankNeck = { x: layout.blankBottle.x, y: layout.blankBottle.y + 24 };
    const sampleNeck = { x: layout.sampleBottle.x, y: layout.sampleBottle.y + 24 };
    const incRect = {
      x: layout.incubator.x - 10,
      y: layout.incubator.y - 10,
      width: layout.incubator.width + 20,
      height: layout.incubator.height + 20,
    };

    if (item === 'over-cap') {
      const target: 'blank' | 'sample' | null =
        !state.blankCapOn && isPointInCircle(pos, blankNeck.x, blankNeck.y, 58)
          ? 'blank'
          : !state.sampleCapOn && isPointInCircle(pos, sampleNeck.x, sampleNeck.y, 58)
            ? 'sample'
            : null;
      if (target) {
        const res = placeEvaporationCap(stateRef.current, target, isRealistic);
        onChangeState(() => res.nextState);
        if (res.alert) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.alert);
        } else {
          labAudio.playCapTwist();
        }
      }
    } else if (item === 'bottle-blank' || item === 'bottle-sample') {
      const target = item === 'bottle-blank' ? 'blank' : 'sample';
      if (isPointInRect(pos, incRect)) {
        const res = loadBottleIntoIncubator(stateRef.current, target, isRealistic);
        onChangeState(() => res.nextState);
        if (res.alert) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.alert);
        } else {
          labAudio.playGlassClink();
        }
      }
    }
  };

  const capsRemaining = (state.blankCapOn ? 0 : 1) + (state.sampleCapOn ? 0 : 1);
  const doProbePos = dragItem === 'do-probe' ? dragPos : layout.doProbeHome;
  const washPos = dragItem === 'wash-bottle' ? dragPos : layout.washHome;
  const capPos = dragItem === 'over-cap' ? dragPos : layout.capHome;
  const blankPos = dragItem === 'bottle-blank' ? dragPos : layout.blankBottle;
  const samplePos = dragItem === 'bottle-sample' ? dragPos : layout.sampleBottle;

  const needWaterSeal =
    (state.blankStopperReseated && state.blankWaterSealPct < 98) ||
    (state.sampleStopperReseated && state.sampleWaterSealPct < 98);
  const needCaps =
    (state.blankWaterSealPct >= 98 && !state.blankCapOn) ||
    (state.sampleWaterSealPct >= 98 && !state.sampleCapOn);
  const readyToLoad =
    (state.blankCapOn && !state.blankInIncubator) ||
    (state.sampleCapOn && !state.sampleInIncubator);

  return (
    <div
      data-tour="bod5-scene2-incubate"
      data-spotlight="bod5-scene2-incubate"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 select-none touch-none overflow-hidden"
    >
      <div
        className={`shrink-0 px-3 py-1.5 border-b flex items-center justify-between gap-2 transition-colors ${
          scene2Ready ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'
        }`}
      >
        {scene2Ready ? (
          <button
            type="button"
            data-testid="bod5-scene2-advance-btn"
            onClick={handleAdvanceNow}
            className="text-start text-xs sm:text-sm font-extrabold text-emerald-900 leading-snug underline decoration-emerald-500/60 underline-offset-2 animate-pulse cursor-pointer"
          >
            {cueText}
          </button>
        ) : (
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">{cueText}</p>
        )}
        <span
          dir={isAr ? 'rtl' : 'ltr'}
          className="shrink-0 text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-0.5"
        >
          {isAr
            ? `20 °C مظلم • يوم ${state.incubationDay.toFixed(1)}/5`
            : `20 °C Dark • Day ${state.incubationDay.toFixed(1)}/5`}
        </span>
      </div>

      <div className="flex-1 min-h-0 w-full relative overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full block touch-none select-none"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={(e) => resetDrag(e.pointerId)}
          onLostPointerCapture={() => resetDrag()}
        >
          <Bod5SvgDefs />

          <rect x={0} y={0} width={vbW} height={vbH} fill="#F8FAFC" />
          <rect x={0} y={layout.trayY - 22} width={vbW} height={22} fill="#E2E8F0" />
          <line x1={0} y1={layout.trayY - 22} x2={vbW} y2={layout.trayY - 22} stroke="#CBD5E1" strokeWidth={2} />

          {/* Bottom tactile tray */}
          <rect x={0} y={layout.trayY} width={vbW} height={vbH - layout.trayY} fill="#F1F5F9" />
          <line x1={0} y1={layout.trayY} x2={vbW} y2={layout.trayY} stroke="#CBD5E1" strokeWidth={2} />
          <text
            x={vbW / 2}
            y={layout.trayY + 21}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={800}
            fill="#475569"
            direction={svgTextDir(isAr ? 'أدوات DO₁ والختم المائي — اسحب للأعلى' : 'DO₁ & WATER-SEAL TRAY — DRAG TO BOTTLES')}
          >
            {isAr ? 'أدوات DO₁ والختم المائي — اسحب للأعلى' : 'DO₁ & WATER-SEAL TRAY — DRAG TO BOTTLES'}
          </text>

          {/* Benchtop DO Meter Console */}
          <DoMeterConsoleSvg
            x={layout.doMeter.x}
            y={layout.doMeter.y}
            scale={layout.doMeter.scale}
            lang={lang}
            readingMgL={lastLcdReading}
            label={isAr ? 'جهاز DO₁ المذاب' : 'DO METER'}
            locked={lastLcdLocked}
          />

          {/* Light-Tight Dark 20 °C BOD Incubator */}
          <g data-cue="bod5-s2-incubator">
            <DarkIncubatorSvg
              x={layout.incubator.x}
              y={layout.incubator.y}
              width={layout.incubator.width}
              height={layout.incubator.height}
              lang={lang}
              blankLoaded={state.blankInIncubator}
              sampleLoaded={state.sampleInIncubator}
              doorClosed={state.incubatorDoorClosed}
              incubationDay={state.incubationDay}
              highlightDrop={readyToLoad}
              highlightDoor={state.blankInIncubator && state.sampleInIncubator && !state.incubatorDoorClosed}
              highlightDial={state.incubatorDoorClosed && state.incubationDay < 4.95}
              onDoorPointerDown={handleDoorInteract}
              onDialPointerDown={startDrag('dial')}
            />
          </g>

          {/* Blank Bottle on bench until loaded into incubator */}
          {!state.blankInIncubator && (
            <Bod300BottleSvg
              x={blankPos.x}
              y={blankPos.y}
              scale={layout.blankBottle.scale}
              lang={lang}
              label={isAr ? 'الشاهد' : 'Blank'}
              subLabel={
                state.blankCapOn
                  ? isAr
                    ? 'اسحب للحاضنة →'
                    : 'Drag to Incubator →'
                  : state.blankWaterSealPct >= 98
                    ? isAr
                      ? 'ختم مائي ✓'
                      : 'Water Seal ✓'
                    : state.blankStopperReseated
                      ? isAr
                        ? `ختم ${Math.round(state.blankWaterSealPct)}%`
                        : `${Math.round(state.blankWaterSealPct)}% Seal`
                      : state.blankDo1Measured
                        ? isAr
                          ? 'اضغط السدادة للإغلاق'
                          : 'Tap Stopper to Seat'
                        : state.blankStopperRemoved
                          ? isAr
                            ? 'اغمر مجس DO'
                            : 'Dip DO Probe'
                          : isAr
                            ? 'اضغط السدادة للفتح'
                            : 'Tap Stopper'
              }
              fillPct={100}
              isSample={false}
              stopperState={
                state.blankStopperReseated ? 'seated' : state.blankStopperRemoved ? 'lifted' : 'seated'
              }
              waterSealPct={state.blankWaterSealPct}
              capOn={state.blankCapOn}
              readingBadge={state.blankDo1Measured ? `DO₁ ${scenario.blankDo1.toFixed(1)}` : undefined}
              highlight={state.blankCapOn ? 'done' : !state.blankDo1Measured ? 'active' : 'none'}
              onStopperPointerDown={handleStopperInteract('blank')}
              onBottlePointerDown={state.blankDo1Measured ? startDrag('bottle-blank') : undefined}
              bottleCursor={state.blankDo1Measured ? 'grab' : undefined}
            />
          )}

          {/* Sample Bottle on bench until loaded into incubator */}
          {!state.sampleInIncubator && (
            <Bod300BottleSvg
              x={samplePos.x}
              y={samplePos.y}
              scale={layout.sampleBottle.scale}
              lang={lang}
              label={isAr ? 'العينة' : 'Sample'}
              subLabel={
                state.sampleCapOn
                  ? isAr
                    ? 'اسحب للحاضنة →'
                    : 'Drag to Incubator →'
                  : state.sampleWaterSealPct >= 98
                    ? isAr
                      ? 'ختم مائي ✓'
                      : 'Water Seal ✓'
                    : state.sampleStopperReseated
                      ? isAr
                        ? `ختم ${Math.round(state.sampleWaterSealPct)}%`
                        : `${Math.round(state.sampleWaterSealPct)}% Seal`
                      : state.sampleDo1Measured
                        ? isAr
                          ? 'اضغط السدادة للإغلاق'
                          : 'Tap Stopper to Seat'
                        : state.sampleStopperRemoved
                          ? isAr
                            ? 'اغمر مجس DO'
                            : 'Dip DO Probe'
                          : isAr
                            ? 'اضغط السدادة للفتح'
                            : 'Tap Stopper'
              }
              fillPct={100}
              isSample
              isIndustrial={isIndustrial}
              stopperState={
                state.sampleStopperReseated ? 'seated' : state.sampleStopperRemoved ? 'lifted' : 'seated'
              }
              waterSealPct={state.sampleWaterSealPct}
              capOn={state.sampleCapOn}
              readingBadge={state.sampleDo1Measured ? `DO₁ ${scenario.sampleDo1.toFixed(1)}` : undefined}
              highlight={state.sampleCapOn ? 'done' : !state.sampleDo1Measured ? 'active' : 'none'}
              onStopperPointerDown={handleStopperInteract('sample')}
              onBottlePointerDown={state.sampleDo1Measured ? startDrag('bottle-sample') : undefined}
              bottleCursor={state.sampleDo1Measured ? 'grab' : undefined}
            />
          )}

          {/* DO Probe flexible cord */}
          <path
            d={`M ${layout.doMeter.x + 42} ${layout.doMeter.y + 62} Q ${layout.doMeter.x + 10} ${layout.trayY - 24} ${doProbePos.x} ${doProbePos.y - 12}`}
            fill="none"
            stroke="#0F172A"
            strokeWidth={2.8}
            strokeLinecap="round"
            opacity={0.75}
          />

          {/* Tray labels */}
          <text
            x={layout.doProbeHome.x}
            y={layout.doProbeHome.y + 92}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={800}
            fill="#0F172A"
            direction={svgTextDir(isAr ? 'مجس DO (DO₁)' : 'DO Probe')}
          >
            {isAr ? 'مجس DO' : 'DO Probe'}
          </text>

          {/* Draggable Optical/Clark DO Probe */}
          <g data-cue="bod5-s2-do-probe">
            <DoProbeSvg
              x={doProbePos.x}
              y={doProbePos.y}
              stirring={dragItem === 'do-probe' && probeHoverBottle !== null}
              highlight={!state.blankDo1Measured || !state.sampleDo1Measured}
              onPointerDown={startDrag('do-probe')}
            />
          </g>

          {/* Live probe stabilization progress bar when dipping */}
          {dragItem === 'do-probe' && probeHoverBottle && probeHoldPct > 0 && probeHoldPct < 100 && (
            <g transform={`translate(${doProbePos.x - 32}, ${doProbePos.y - 30})`}>
              <rect x={0} y={0} width={64} height={10} rx={5} fill="#0F172A" />
              <rect x={2} y={2} width={(60 * probeHoldPct) / 100} height={6} rx={3} fill="#2DD4BF" />
            </g>
          )}

          {/* Draggable Distilled Water Wash Bottle */}
          <g data-cue="bod5-s2-wash-bottle">
            <WashBottleSvg
              x={washPos.x}
              y={washPos.y}
              squeezing={dragItem === 'wash-bottle' && washHoverBottle !== null}
              highlight={needWaterSeal}
              label={isAr ? 'ختم مائي' : 'Water Seal'}
              onPointerDown={startDrag('wash-bottle')}
            />
          </g>

          {/* Draggable Evaporation Over-Caps */}
          <g data-cue="bod5-s2-over-cap">
            <OverCapToolSvg
              x={capPos.x}
              y={capPos.y}
              remaining={capsRemaining}
              highlight={needCaps}
              label={isAr ? 'غطاء تبخر' : 'Over-Cap'}
              onPointerDown={startDrag('over-cap')}
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

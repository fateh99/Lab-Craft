import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ArrowRight, ArrowLeft } from 'lucide-react';
import {
  LegionellaMistakeCode,
  LegionellaPlateId,
  LegionellaScene2State,
  adjustWaterBathTemp,
  advancePlateSpread,
  aspirateScene2Source,
  dispenseScene2Target,
  ejectScene2Tip,
  incubateCharcoalPlate,
  isLegionellaScene2Complete,
  mountScene2Tip,
  placeHeatTubeInBath,
} from '../../engine/legionellaEngine';
import { Language } from '../../types/lab';
import {
  TOUCH_POINTER_Y_OFFSET_PX,
  advanceRubProgress,
  createRubTracker,
  isPointInCircle,
  Point2D,
} from '../../utils/kineticPointer';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { labAudio } from '../../utils/audio';
import {
  AcidBufferBottleSvg,
  CharcoalAgarPlateSvg,
  HumidifiedIncubatorSvg,
  LegionellaSvgDefs,
  MicropipetteSvg,
  PagesSalineTubeSvg,
  PretreatTubeSvg,
  SterileLSpreaderSvg,
  SterileTipBoxSvg,
  ThermostaticWaterBathSvg,
  TipEjectBinSvg,
  svgTextDir,
} from './LegionellaVisuals';

interface LegionellaScene2PretreatProps {
  lang: Language;
  state: LegionellaScene2State;
  onChangeState: (updater: (prev: LegionellaScene2State) => LegionellaScene2State) => void;
  onMistakeAlert: (code: LegionellaMistakeCode) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onComplete: () => void;
}

type DragTarget =
  | 'pipette'
  | 'heat-tube'
  | 'spreader'
  | 'plate-bcye'
  | 'plate-gvpc-heat'
  | 'plate-gvpc-acid'
  | null;

export const LegionellaScene2Pretreat: React.FC<LegionellaScene2PretreatProps> = ({
  lang,
  state,
  onChangeState,
  onMistakeAlert,
  onStepFeedback,
  onComplete,
}) => {
  const isAr = lang === 'ar';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const diagnostics = useLabDiagnosticsOptional();
  const isRealistic = diagnostics?.mode === 'realistic';

  const hasScheduledNextRef = useRef(false);
  const nextTimerRef = useRef<number | null>(null);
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

  const vbW = isMobile ? 420 : 960;
  const vbH = isMobile ? 630 : 500;

  const layout = isMobile
    ? {
        eluate: { x: 46, y: 66 },
        acidBottle: { x: 112, y: 74 },
        untreatedTube: { x: 184, y: 66 },
        heatTube: { x: 266, y: 66 },
        acidTube: { x: 356, y: 66 },
        incubator: { x: 108, y: 230 },
        waterBath: { x: 312, y: 214 },
        bcyePlate: { x: 74, y: 360 },
        gvpcHeatPlate: { x: 210, y: 360 },
        gvpcAcidPlate: { x: 346, y: 360 },
        trayY: 446,
        tipBox: { x: 64, y: 518 },
        ejectBin: { x: 152, y: 518 },
        pipetteHome: { x: 256, y: 538 },
        spreaderHome: { x: 356, y: 536 },
      }
    : {
        eluate: { x: 78, y: 120 },
        acidBottle: { x: 162, y: 120 },
        untreatedTube: { x: 262, y: 112 },
        heatTube: { x: 350, y: 112 },
        acidTube: { x: 438, y: 112 },
        waterBath: { x: 600, y: 118 },
        incubator: { x: 826, y: 126 },
        bcyePlate: { x: 190, y: 274 },
        gvpcHeatPlate: { x: 385, y: 274 },
        gvpcAcidPlate: { x: 580, y: 274 },
        trayY: 352,
        tipBox: { x: 155, y: 422 },
        ejectBin: { x: 325, y: 422 },
        pipetteHome: { x: 540, y: 444 },
        spreaderHome: { x: 755, y: 440 },
      };

  const [dragging, setDragging] = useState<DragTarget>(null);
  const [dragPos, setDragPos] = useState<Point2D>({ x: 0, y: 0 });
  const rubTrackerRef = useRef(createRubTracker());

  const stateRef = useRef(state);
  stateRef.current = state;

  const complete = isLegionellaScene2Complete(state);

  // Accelerated 30 min Water Bath (50 C) timer
  useEffect(() => {
    if (!state.heatTubeInBath || state.heatDone) return;
    const id = window.setInterval(() => {
      onChangeState((prev) => {
        if (!prev.heatTubeInBath || prev.heatDone) return prev;
        const nextPct = Math.min(100, prev.heatProgressPct + 7);
        const heatDone = nextPct >= 100;
        if (heatDone && !prev.heatDone) {
          labAudio.playSterileChime();
          onStepFeedbackRef.current(
            'اكتملت المعالجة الحرارية (50 °C / 30 min)! بدّل الطرف ثم ازرع 0.1 mL على GVPC (Heat).',
            'Heat pretreatment (50 °C / 30 min) complete! Use a fresh tip to plate 0.1 mL onto GVPC (Heat).'
          );
        }
        return { ...prev, heatProgressPct: nextPct, heatDone };
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [state.heatTubeInBath, state.heatDone, onChangeState]);

  // Accelerated 5:00 min Acid Shock timer (HCl-KCl pH 2.2)
  useEffect(() => {
    if (!state.acidBufferAdded || state.platedGvpcAcidDrop) return;
    const id = window.setInterval(() => {
      onChangeState((prev) => {
        if (!prev.acidBufferAdded || prev.platedGvpcAcidDrop) return prev;
        // Slower drift once inside 4.8..6.0 optimal green window so user has time to plate comfortably
        const step =
          prev.acidElapsedMin >= 4.6 && prev.acidElapsedMin <= 6.2 ? 0.14 : 0.35;
        const nextMin = Math.min(8.5, Number((prev.acidElapsedMin + step).toFixed(2)));
        return { ...prev, acidElapsedMin: nextMin };
      });
    }, 220);
    return () => window.clearInterval(id);
  }, [state.acidBufferAdded, state.platedGvpcAcidDrop, onChangeState]);

  // Accelerated 7-10 days 36 C Humidified Box Incubation
  const allPlatesInIncubator =
    state.bcyeIncubated && state.gvpcHeatIncubated && state.gvpcAcidIncubated;

  useEffect(() => {
    if (!allPlatesInIncubator || state.incubationComplete) return;
    const id = window.setInterval(() => {
      onChangeState((prev) => {
        if (prev.incubationComplete) return prev;
        const nextDays = Math.min(8, prev.incubationDays + 1);
        const done = nextDays >= 8;
        if (done) labAudio.playSterileChime();
        return { ...prev, incubationDays: nextDays, incubationComplete: done };
      });
    }, 300);
    return () => window.clearInterval(id);
  }, [allPlatesInIncubator, state.incubationComplete, onChangeState]);

  // Zero-softlock transition to Scene 3
  useEffect(() => {
    if (!complete || hasScheduledNextRef.current) return;
    hasScheduledNextRef.current = true;
    diagnostics?.markStepDone('heat-and-acid-gvpc');
    labAudio.playSuccess();
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      onCompleteRef.current();
    }, 1050);
  }, [complete, diagnostics]);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current !== null) {
        window.clearTimeout(nextTimerRef.current);
      }
    };
  }, []);

  const handleForceAdvance = () => {
    if (!complete) return;
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    onCompleteRef.current();
  };

  const toSvgPt = (e: { clientX: number; clientY: number; pointerType: string }): Point2D =>
    getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      offsetY: e.pointerType === 'touch' ? TOUCH_POINTER_Y_OFFSET_PX : 0,
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const handlePointerDown = (target: DragTarget) => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setDragging(target);
    setDragPos(pt);
    if (target === 'spreader') {
      rubTrackerRef.current = createRubTracker();
    }
  };

  const handleTapMountTip = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    labAudio.playClick();
    onChangeState((prev) => mountScene2Tip(prev));
  };

  const handleTapEjectTip = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    labAudio.playClick();
    onChangeState((prev) => ejectScene2Tip(prev));
  };

  const handleWaterBathTemp = (delta: number) => {
    labAudio.playClick();
    const res = adjustWaterBathTemp(stateRef.current, delta);
    onChangeState(() => res.state);
    if (res.error) {
      if (!isRealistic) labAudio.playError();
      onMistakeAlert(res.error);
    }
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    if (dragging === 'spreader') {
      const plates: Array<{
        id: LegionellaPlateId;
        pos: Point2D;
        hasDrop: boolean;
        pct: number;
      }> = [
        {
          id: 'bcye',
          pos: layout.bcyePlate,
          hasDrop: stateRef.current.platedBcyeDrop,
          pct: stateRef.current.spreadBcyePct,
        },
        {
          id: 'gvpc-heat',
          pos: layout.gvpcHeatPlate,
          hasDrop: stateRef.current.platedGvpcHeatDrop,
          pct: stateRef.current.spreadGvpcHeatPct,
        },
        {
          id: 'gvpc-acid',
          pos: layout.gvpcAcidPlate,
          hasDrop: stateRef.current.platedGvpcAcidDrop,
          pct: stateRef.current.spreadGvpcAcidPct,
        },
      ];

      for (const p of plates) {
        if (p.hasDrop && p.pct < 100) {
          const inside = isPointInCircle(pt, p.pos.x, p.pos.y, 48);
          if (inside) {
            const nextRub = advanceRubProgress(rubTrackerRef.current, pt, true, 120);
            rubTrackerRef.current = nextRub;
            const rubPct = Math.round(nextRub.progress * 100);
            if (rubPct > 0) {
              const nextPct = Math.min(100, Math.max(p.pct, rubPct));
              if (nextPct >= 100 && p.pct < 100) {
                labAudio.playSterileChime();
              }
              onChangeState((prev) => advancePlateSpread(prev, p.id, nextPct));
            }
            break;
          }
        }
      }
    }
  };

  const resetActiveDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setDragging(null);
  };

  const handleSvgUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (!dragging) return;
    const s = stateRef.current;
    const dropPos = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? toSvgPt(e) : dragPos;

    if (dragging === 'pipette') {
      const tipPt = { x: dropPos.x, y: dropPos.y + 42 };

      // Mount / Eject checks
      if (isPointInCircle(tipPt, layout.tipBox.x, layout.tipBox.y, 52) || isPointInCircle(dropPos, layout.tipBox.x, layout.tipBox.y, 52)) {
        labAudio.playClick();
        onChangeState((prev) => mountScene2Tip(prev));
      } else if (isPointInCircle(tipPt, layout.ejectBin.x, layout.ejectBin.y, 52) || isPointInCircle(dropPos, layout.ejectBin.x, layout.ejectBin.y, 52)) {
        labAudio.playClick();
        onChangeState((prev) => ejectScene2Tip(prev));
      } else if (isPointInCircle(tipPt, layout.eluate.x, layout.eluate.y, 46)) {
        const res = aspirateScene2Source(s, 'eluate', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      } else if (isPointInCircle(tipPt, layout.acidBottle.x, layout.acidBottle.y, 46)) {
        const res = aspirateScene2Source(s, 'acid-buffer', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      } else if (isPointInCircle(tipPt, layout.untreatedTube.x, layout.untreatedTube.y, 44)) {
        if (s.aspiratedSource === null && s.untreatedAliquoted) {
          const res = aspirateScene2Source(s, 'untreated-tube', isRealistic);
          if (res.error) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.error);
          } else {
            labAudio.playLiquidDrop();
          }
          onChangeState(() => res.state);
        } else {
          const res = dispenseScene2Target(s, 'untreated-tube', isRealistic);
          if (res.error) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.error);
          } else {
            labAudio.playLiquidDrop();
          }
          onChangeState(() => res.state);
        }
      } else if (isPointInCircle(tipPt, layout.heatTube.x, layout.heatTube.y, 44)) {
        const res = dispenseScene2Target(s, 'heat-tube', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      } else if (isPointInCircle(tipPt, layout.waterBath.x, layout.waterBath.y - 10, 56)) {
        const res = aspirateScene2Source(s, 'heat-tube', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      } else if (isPointInCircle(tipPt, layout.acidTube.x, layout.acidTube.y, 44)) {
        if (s.aspiratedSource === null && s.acidBufferAdded) {
          const res = aspirateScene2Source(s, 'acid-tube', isRealistic);
          if (res.error) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.error);
          } else {
            labAudio.playLiquidDrop();
          }
          onChangeState(() => res.state);
        } else {
          const res = dispenseScene2Target(s, 'acid-tube', isRealistic);
          if (res.error) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.error);
          } else {
            labAudio.playLiquidDrop();
            if (res.state.acidBufferAdded && !s.acidBufferAdded) {
              onStepFeedbackRef.current(
                'بدأت ساعة الصدمة الحمضية (pH 2.2)! انتظر بلوغ 4.5–5.5 min ثم ازرع على GVPC (Acid).',
                'Acid shock timer started (pH 2.2)! Plate onto GVPC (Acid) inside the 4.5–5.5 min green window.'
              );
            }
          }
          onChangeState(() => res.state);
        }
      } else if (isPointInCircle(tipPt, layout.bcyePlate.x, layout.bcyePlate.y, 50)) {
        const res = dispenseScene2Target(s, 'bcye', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      } else if (isPointInCircle(tipPt, layout.gvpcHeatPlate.x, layout.gvpcHeatPlate.y, 50)) {
        const res = dispenseScene2Target(s, 'gvpc-heat', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      } else if (isPointInCircle(tipPt, layout.gvpcAcidPlate.x, layout.gvpcAcidPlate.y, 50)) {
        const res = dispenseScene2Target(s, 'gvpc-acid', isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playLiquidDrop();
        }
        onChangeState(() => res.state);
      }
    } else if (dragging === 'heat-tube') {
      if (isPointInCircle(dropPos, layout.waterBath.x, layout.waterBath.y, 76)) {
        const res = placeHeatTubeInBath(s, isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playGlassClink();
          onStepFeedbackRef.current(
            'تم وضع الأنبوب في حمام 50 °C (30 دقيقة مسرّعة). لا ترفع الحرارة فوق 55 °C!',
            'Tube placed in 50 °C Water Bath (30 min accelerated). Keep temperature ≤ 55 °C!'
          );
        }
        onChangeState(() => res.state);
      }
    } else if (
      dragging === 'plate-bcye' ||
      dragging === 'plate-gvpc-heat' ||
      dragging === 'plate-gvpc-acid'
    ) {
      if (isPointInCircle(dropPos, layout.incubator.x, layout.incubator.y, 88)) {
        const plateMap: Record<string, LegionellaPlateId> = {
          'plate-bcye': 'bcye',
          'plate-gvpc-heat': 'gvpc-heat',
          'plate-gvpc-acid': 'gvpc-acid',
        };
        const res = incubateCharcoalPlate(s, plateMap[dragging], isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
        } else {
          labAudio.playSterileChime();
        }
        onChangeState(() => res.state);
      }
    }

    setDragging(null);
  };

  let cueText = '';
  if (state.incubationComplete) {
    cueText = isAr
      ? 'اكتمل نمو المستعمرات! اضغط للفحص المائل وتأكيد L-Cysteine.'
      : 'Colonies grown! Advancing to Oblique Inspection & L-Cysteine Split Confirmation...';
  } else if (allPlatesInIncubator) {
    cueText = isAr
      ? `جاري التحضين في بيئة رطبة 36 °C — اليوم ${state.incubationDays} / 8...`
      : `Humidified 36 °C incubation running — Day ${state.incubationDays} / 8...`;
  } else if (isRealistic) {
    cueText = isAr
      ? 'نفّذ المعالجات الحرارية والحمضية الموازية وازرع الأوساط الفحمية في الحاضنة الرطبة (الوضع الواقعي).'
      : 'Execute parallel heat & acid pretreatments and incubate charcoal plates at 36 °C (Realistic Mode).';
  } else if (!state.untreatedAliquoted || !state.heatAliquoted || !state.acidAliquoted) {
    cueText = isAr
      ? '١) ركّب طرفاً معقماً واسحب من 10 mL Eluate إلى الأنابيب الثلاثة (Untreated / Heat / Acid).'
      : '1) Mount a sterile tip and aliquot 10 mL Eluate into Untreated, Heat & Acid tubes.';
  } else if (!state.heatTubeInBath || !state.acidBufferAdded) {
    cueText = isAr
      ? '٢) اسحب أنبوب Heat لحمام 50 °C، وبطرف جديد أضف HCl–KCl (pH 2.2) لأنبوب Acid.'
      : '2) Drag Heat tube into 50 °C Bath, eject tip, mount fresh tip & add HCl–KCl (pH 2.2) to Acid tube.';
  } else if (!state.platedBcyeDrop || !state.platedGvpcHeatDrop || !state.platedGvpcAcidDrop) {
    cueText = isAr
      ? '٣) بطرف جديد لكل أنبوب، ازرع 0.1 mL: Untreated → BCYE | Heat → GVPC | Acid (عند 5 min) → GVPC.'
      : '3) With a fresh tip per tube, plate 0.1 mL: Untreated → BCYE | Heat → GVPC | Acid (at ~5 min) → GVPC.';
  } else if (state.spreadBcyePct < 100 || state.spreadGvpcHeatPct < 100 || state.spreadGvpcAcidPct < 100) {
    cueText = isAr
      ? '٤) افرد القطرة بناشر L المعقم ذهاباً وإياباً فوق كل طبق فحمي حتى 100%.'
      : '4) Sweep the sterile L-spreader back-and-forth across each charcoal plate to 100%.';
  } else {
    cueText = isAr
      ? '٥) اسحب الأطباق الفحمية الثلاثة إلى الحاضنة الرطبة عند 36 °C (7–10 أيام).'
      : '5) Drag all 3 spread charcoal plates into the Humidified 36 °C Box (7–10 days).';
  }

  const pipettePos = dragging === 'pipette' ? dragPos : layout.pipetteHome;
  const spreaderPos = dragging === 'spreader' ? dragPos : layout.spreaderHome;
  const acidWindowOk = state.acidElapsedMin >= 4.2 && state.acidElapsedMin <= 6.5;
  const acidWindowDanger = state.acidElapsedMin > 7.0;

  return (
    <div
      data-tour="legionella-scene2"
      data-spotlight="legionella-scene2"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 touch-none select-none overflow-hidden"
    >
      <div className="shrink-0 px-3 sm:px-5 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleForceAdvance}
          disabled={!complete}
          className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-start transition ${
            complete
              ? 'bg-emerald-600 text-white shadow-md animate-pulse cursor-pointer'
              : 'bg-sky-50 text-sky-900 border border-sky-200 cursor-default'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className={`w-4 h-4 shrink-0 ${complete ? 'text-white' : 'text-sky-600'}`} />
            <span>{cueText}</span>
          </span>
          {complete && (
            <span className="inline-flex items-center gap-1 text-xs font-extrabold shrink-0">
              {isAr ? 'متابعة' : 'Next'}
              {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </span>
          )}
        </button>
      </div>

      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2 overflow-hidden touch-none select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full block touch-none select-none"
          onPointerMove={handleSvgMove}
          onPointerUp={handleSvgUp}
          onPointerCancel={(e) => resetActiveDrag(e.pointerId)}
          onLostPointerCapture={() => resetActiveDrag()}
        >
          <LegionellaSvgDefs />
          <rect x={0} y={0} width={vbW} height={vbH} fill="#F8FAFC" rx={14} />

          {/* Tray divider */}
          <rect x={0} y={layout.trayY} width={vbW} height={vbH - layout.trayY} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />

          {/* 10 mL Eluate Tube */}
          <g data-cue="leg-s2-eluate">
            <PagesSalineTubeSvg
              x={layout.eluate.x}
              y={layout.eluate.y}
              lang={lang}
              hasMembrane
              shakePct={100}
              highlight={state.untreatedAliquoted && state.heatAliquoted && state.acidAliquoted ? 'done' : 'active'}
            />
          </g>

          {/* Acid Buffer HCl-KCl pH 2.2 */}
          <g data-cue="leg-s2-acid-bottle">
            <AcidBufferBottleSvg
              x={layout.acidBottle.x}
              y={layout.acidBottle.y}
              lang={lang}
              highlight={!state.acidBufferAdded && state.acidAliquoted ? 'active' : 'idle'}
            />
          </g>

          {/* Tube 1: Untreated */}
          <g data-cue="leg-s2-untreated">
            <PretreatTubeSvg
              x={layout.untreatedTube.x}
              y={layout.untreatedTube.y}
              label={isAr ? 'دون معالجة' : 'Untreated'}
              subLabel={isAr ? 'بلا حرارة/حمض' : 'No Heat/Acid'}
              hasEluate={state.untreatedAliquoted}
              liquidColor="#38BDF8"
              highlight={state.platedBcyeDrop ? 'done' : state.untreatedAliquoted ? 'active' : 'idle'}
            />
          </g>

          {/* Tube 2: Heat (placed on rack until dragged to Water Bath) */}
          {!state.heatTubeInBath && (
            <g data-cue="leg-s2-heat">
              <PretreatTubeSvg
                x={dragging === 'heat-tube' ? dragPos.x : layout.heatTube.x}
                y={dragging === 'heat-tube' ? dragPos.y : layout.heatTube.y}
                label={isAr ? 'حراري' : 'Heat'}
                subLabel={isAr ? 'اسحب → 50 °C' : 'Drag → 50 °C'}
                hasEluate={state.heatAliquoted}
                liquidColor="#38BDF8"
                highlight={state.heatAliquoted ? 'active' : 'idle'}
                onPointerDown={state.heatAliquoted ? handlePointerDown('heat-tube') : undefined}
                cursor={state.heatAliquoted ? 'grab' : 'default'}
              />
            </g>
          )}

          {/* Tube 3: Acid */}
          <PretreatTubeSvg
            x={layout.acidTube.x}
            y={layout.acidTube.y}
            label={isAr ? 'حمضي pH 2.2' : 'Acid pH 2.2'}
            subLabel={
              state.acidLockedAtMin !== null
                ? isAr
                  ? `زُرِع @ ${state.acidLockedAtMin.toFixed(1)} د`
                  : `Plated @ ${state.acidLockedAtMin.toFixed(1)}m`
                : state.acidBufferAdded
                  ? isAr
                    ? `${state.acidElapsedMin.toFixed(1)} / 5.0 د`
                    : `${state.acidElapsedMin.toFixed(1)} / 5.0 min`
                  : isAr
                    ? 'أضف HCl–KCl'
                    : 'Add HCl–KCl'
            }
            hasEluate={state.acidAliquoted}
            liquidColor={state.acidBufferAdded ? '#FBBF24' : '#38BDF8'}
            badge={
              state.acidBufferAdded && state.acidLockedAtMin === null
                ? isAr
                  ? `${state.acidElapsedMin.toFixed(1)} د`
                  : `${state.acidElapsedMin.toFixed(1)} min`
                : undefined
            }
            highlight={
              acidWindowDanger
                ? 'warn'
                : state.platedGvpcAcidDrop || acidWindowOk
                  ? 'done'
                  : state.acidAliquoted
                    ? 'active'
                    : 'idle'
            }
          />

          {/* 50 C Thermostatic Water Bath */}
          <g data-cue="leg-s2-bath">
            <ThermostaticWaterBathSvg
              x={layout.waterBath.x}
              y={layout.waterBath.y}
              lang={lang}
              tempC={state.bathTempC}
              hasHeatTube={state.heatTubeInBath}
              progressPct={state.heatProgressPct}
              heatDone={state.heatDone}
              onTempChange={handleWaterBathTemp}
            />
          </g>

          {/* 36 C Humidified Box */}
          <g data-cue="leg-s2-incubator">
            <HumidifiedIncubatorSvg
              x={layout.incubator.x}
              y={layout.incubator.y}
              lang={lang}
              platesCount={
                (state.bcyeIncubated ? 1 : 0) +
                (state.gvpcHeatIncubated ? 1 : 0) +
                (state.gvpcAcidIncubated ? 1 : 0)
              }
              incubationDays={state.incubationDays}
              complete={state.incubationComplete}
            />
          </g>

          {/* 3 Jet-Black Charcoal Plates */}
          {!state.bcyeIncubated && (
            <CharcoalAgarPlateSvg
              x={dragging === 'plate-bcye' ? dragPos.x : layout.bcyePlate.x}
              y={dragging === 'plate-bcye' ? dragPos.y : layout.bcyePlate.y}
              radius={isMobile ? 32 : 40}
              plateId="bcye"
              label={isAr ? 'BCYE (غير معالج)' : 'BCYE (Untreated)'}
              subLabel={
                state.spreadBcyePct >= 100
                  ? isAr
                    ? 'اسحب → 36 °C'
                    : 'Drag → 36 °C'
                  : state.platedBcyeDrop
                    ? isAr
                      ? `فرد ${Math.round(state.spreadBcyePct)}%`
                      : `Spread ${Math.round(state.spreadBcyePct)}%`
                    : isAr
                      ? 'قطرة 0.1 mL'
                      : '0.1 mL Drop'
              }
              hasDrop={state.platedBcyeDrop}
              spreadPct={state.spreadBcyePct}
              incubated={false}
              highlight={state.spreadBcyePct >= 100 ? 'done' : state.platedBcyeDrop ? 'active' : 'idle'}
              onPointerDown={state.spreadBcyePct >= 100 ? handlePointerDown('plate-bcye') : undefined}
              cursor={state.spreadBcyePct >= 100 ? 'grab' : 'default'}
            />
          )}

          {!state.gvpcHeatIncubated && (
            <CharcoalAgarPlateSvg
              x={dragging === 'plate-gvpc-heat' ? dragPos.x : layout.gvpcHeatPlate.x}
              y={dragging === 'plate-gvpc-heat' ? dragPos.y : layout.gvpcHeatPlate.y}
              radius={isMobile ? 32 : 40}
              plateId="gvpc-heat"
              label={isAr ? 'GVPC (حرارة 50 °C)' : 'GVPC (Heat 50 °C)'}
              subLabel={
                state.spreadGvpcHeatPct >= 100
                  ? isAr
                    ? 'اسحب → 36 °C'
                    : 'Drag → 36 °C'
                  : state.platedGvpcHeatDrop
                    ? isAr
                      ? `فرد ${Math.round(state.spreadGvpcHeatPct)}%`
                      : `Spread ${Math.round(state.spreadGvpcHeatPct)}%`
                    : isAr
                      ? 'قطرة 0.1 mL'
                      : '0.1 mL Drop'
              }
              hasDrop={state.platedGvpcHeatDrop}
              spreadPct={state.spreadGvpcHeatPct}
              incubated={false}
              highlight={state.spreadGvpcHeatPct >= 100 ? 'done' : state.platedGvpcHeatDrop ? 'active' : 'idle'}
              onPointerDown={state.spreadGvpcHeatPct >= 100 ? handlePointerDown('plate-gvpc-heat') : undefined}
              cursor={state.spreadGvpcHeatPct >= 100 ? 'grab' : 'default'}
            />
          )}

          {!state.gvpcAcidIncubated && (
            <CharcoalAgarPlateSvg
              x={dragging === 'plate-gvpc-acid' ? dragPos.x : layout.gvpcAcidPlate.x}
              y={dragging === 'plate-gvpc-acid' ? dragPos.y : layout.gvpcAcidPlate.y}
              radius={isMobile ? 32 : 40}
              plateId="gvpc-acid"
              label={isAr ? 'GVPC (حمض pH 2.2)' : 'GVPC (Acid pH 2.2)'}
              subLabel={
                state.spreadGvpcAcidPct >= 100
                  ? isAr
                    ? 'اسحب → 36 °C'
                    : 'Drag → 36 °C'
                  : state.platedGvpcAcidDrop
                    ? isAr
                      ? `فرد ${Math.round(state.spreadGvpcAcidPct)}%`
                      : `Spread ${Math.round(state.spreadGvpcAcidPct)}%`
                    : isAr
                      ? 'قطرة 0.1 mL'
                      : '0.1 mL Drop'
              }
              hasDrop={state.platedGvpcAcidDrop}
              spreadPct={state.spreadGvpcAcidPct}
              incubated={false}
              highlight={state.spreadGvpcAcidPct >= 100 ? 'done' : state.platedGvpcAcidDrop ? 'active' : 'idle'}
              onPointerDown={state.spreadGvpcAcidPct >= 100 ? handlePointerDown('plate-gvpc-acid') : undefined}
              cursor={state.spreadGvpcAcidPct >= 100 ? 'grab' : 'default'}
            />
          )}

          {/* Tray Tools */}
          <g data-cue="leg-s2-tip-box">
            <SterileTipBoxSvg
              x={layout.tipBox.x}
              y={layout.tipBox.y}
              lang={lang}
              highlight={state.mountedTipId === null}
              onPointerDown={handleTapMountTip}
            />
          </g>
          <TipEjectBinSvg
            x={layout.ejectBin.x}
            y={layout.ejectBin.y}
            lang={lang}
            onPointerDown={handleTapEjectTip}
          />
          <g data-cue="leg-s2-pipette">
            <MicropipetteSvg
              x={pipettePos.x}
              y={pipettePos.y}
              hasTip={state.mountedTipId !== null}
              tipContaminated={state.tipContaminated}
              liquidColor={
                state.aspiratedSource === 'acid-buffer' || state.aspiratedSource === 'acid-tube'
                  ? '#FBBF24'
                  : state.aspiratedSource
                    ? '#38BDF8'
                    : undefined
              }
              onPointerDown={handlePointerDown('pipette')}
            />
          </g>
          <text
            x={layout.pipetteHome.x}
            y={vbH - 12}
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#0F172A"
            style={isAr ? { direction: 'rtl', unicodeBidi: 'embed' } : svgTextDir}
          >
            {isAr ? 'الماصة (100 µL)' : '100 µL Pipette'}
          </text>

          <g data-cue="leg-s2-spreader">
            <SterileLSpreaderSvg
              x={spreaderPos.x}
              y={spreaderPos.y}
              onPointerDown={handlePointerDown('spreader')}
            />
          </g>
          <text
            x={layout.spreaderHome.x}
            y={vbH - 12}
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#0F172A"
            style={isAr ? { direction: 'rtl', unicodeBidi: 'embed' } : svgTextDir}
          >
            {isAr ? 'الناشر المعقّم (L)' : 'L-Spreader'}
          </text>
        </svg>
      </div>
    </div>
  );
};

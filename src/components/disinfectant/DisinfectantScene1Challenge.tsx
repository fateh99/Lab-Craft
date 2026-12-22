import React, { useEffect, useRef, useState } from 'react';
import {
  DISINFECTANT_AGENTS,
  DISINFECTANT_SOILS,
  DISINFECTANT_STRAINS,
  DisinfectantAgentId,
  DisinfectantMistakeCode,
  DisinfectantProtocolId,
  DisinfectantScene1State,
  DisinfectantSoilId,
  DisinfectantStrainId,
  advanceCouponDrying,
  aspirateScene1Reagent,
  attachSterileTip,
  dispenseScene1ToVessel,
  ejectPipetteTip,
  isDisinfectantScene1Complete,
} from '../../engine/disinfectantEngine';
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
  DisinfectantSvgDefs,
  MicropipetteSvg,
  ReactionTubeSvg,
  ReagentVialSvg,
  StainlessCouponCarrierSvg,
  SterileTipBoxSvg,
  TipEjectBinSvg,
  svgTextDir,
} from './DisinfectantVisuals';

interface DisinfectantScene1ChallengeProps {
  lang: Language;
  protocolId: DisinfectantProtocolId;
  soilId: DisinfectantSoilId;
  agentId: DisinfectantAgentId;
  strainId: DisinfectantStrainId;
  state: DisinfectantScene1State;
  onChangeState: (updater: (prev: DisinfectantScene1State) => DisinfectantScene1State) => void;
  onMistakeAlert: (code: DisinfectantMistakeCode) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onComplete: () => void;
}

type DragTarget = 'pipette' | 'coupon-dryer' | null;

export const DisinfectantScene1Challenge: React.FC<DisinfectantScene1ChallengeProps> = ({
  lang,
  protocolId,
  soilId,
  agentId,
  strainId,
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
        testVessel: { x: 112, y: 114, scale: 0.94 },
        controlVessel: { x: 306, y: 114, scale: 0.94 },
        airflowZone: { x: 210, y: 228, w: 150, h: 48 },
        trayY: 298,
        tipBox: { x: 52, y: 364 },
        bsaVial: { x: 126, y: 364 },
        atccVial: { x: 204, y: 364 },
        disinfVial: { x: 284, y: 364 },
        ejectBin: { x: 368, y: 364 },
        pipetteHome: { x: 210, y: 494 },
      }
    : {
        testVessel: { x: 285, y: 144, scale: 1.08 },
        controlVessel: { x: 525, y: 144, scale: 1.08 },
        airflowZone: { x: 765, y: 130, w: 165, h: 96 },
        trayY: 318,
        tipBox: { x: 120, y: 396 },
        bsaVial: { x: 265, y: 396 },
        atccVial: { x: 405, y: 396 },
        disinfVial: { x: 545, y: 396 },
        ejectBin: { x: 830, y: 396 },
        pipetteHome: { x: 690, y: 416 },
      };

  const [dragging, setDragging] = useState<DragTarget>(null);
  const [dragPos, setDragPos] = useState<Point2D>({ x: 0, y: 0 });
  const [hoverDryZone, setHoverDryZone] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const hoverDryRef = useRef(false);
  hoverDryRef.current = hoverDryZone;

  // Continuous airflow drying loop when user holds inoculated steel coupon over Laminar Airflow Zone
  useEffect(() => {
    if (!isSurface || dragging !== 'coupon-dryer') return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (hoverDryRef.current && stateRef.current.inoculumInTest && stateRef.current.couponDriedPct < 100) {
        const deltaPct = (dt / 1000) * 62; // ~1.6s smooth dry to 100%
        onChangeState((prev) => {
          const next = advanceCouponDrying(prev, deltaPct);
          if (prev.couponDriedPct < 99 && next.couponDriedPct >= 99) {
            labAudio.playSuccess();
            onStepFeedbackRef.current(
              'تم تجفيف غشاء اللقاح + BSA تماماً على قرص 316L! بدّل الطرف المعقّم وأضف المطهّر على القرص المختبر فقط.',
              'ATCC + BSA film dried completely on the 316L coupon! Mount a fresh tip and dispense Disinfectant onto the Test coupon.'
            );
          }
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [dragging, isSurface, onChangeState]);

  const scene1Ready = isDisinfectantScene1Complete(state, protocolId, isRealistic);

  useEffect(() => {
    if (
      state.inoculumInTest &&
      state.inoculumInControl &&
      (!isSurface || state.couponDriedPct >= 99)
    ) {
      diagnostics?.markStepDone('prep-bsa-and-inoculum');
    }
  }, [state.inoculumInTest, state.inoculumInControl, state.couponDriedPct, isSurface, diagnostics]);

  const handleAdvanceNow = () => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    onCompleteRef.current();
  };

  useEffect(() => {
    if (!scene1Ready) {
      hasScheduledNextRef.current = false;
      return;
    }
    if (hasScheduledNextRef.current) return;
    hasScheduledNextRef.current = true;
    labAudio.playSuccessFanfare();
    onStepFeedbackRef.current(
      'اكتمل التلقيح وتطبيق المطهّر! جارٍ الانتقال لمؤقّت التلامس 5:00 min والمعادلة الكيميائية...',
      'Challenge applied! Advancing to 5:00 min Contact Timer & D/E Neutralization...'
    );
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      onCompleteRef.current();
    }, 1200);
  }, [scene1Ready]);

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

  const handlePipetteDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setDragging('pipette');
    setDragPos(pt);
  };

  const handleCouponDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!isSurface || !state.inoculumInTest || state.couponDriedPct >= 99) return;
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    setDragging('coupon-dryer');
    setDragPos(pt);
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    if (dragging === 'coupon-dryer') {
      const az = layout.airflowZone;
      const insideAir =
        pt.x >= az.x - az.w / 2 - 20 &&
        pt.x <= az.x + az.w / 2 + 20 &&
        pt.y >= az.y - 30 &&
        pt.y <= az.y + az.h + 25;
      setHoverDryZone(insideAir);
    }
  };

  const cancelActiveDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setHoverDryZone(false);
    setDragging(null);
  };

  const handleSvgUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (!dragging) return;
    const dropPos = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? toSvgPt(e) : dragPos;

    if (dragging === 'pipette') {
      const tipX = dropPos.x;
      const tipY = dropPos.y + (state.hasFreshTip ? 46 : 24);
      const hitPt = { x: tipX, y: tipY };
      const cur = stateRef.current;

      // 1. Tip Box -> mount fresh sterile tip
      if (isPointInCircle(hitPt, layout.tipBox.x, layout.tipBox.y, 48)) {
        if (!cur.hasFreshTip) {
          labAudio.playCapTwist();
          onChangeState((prev) => attachSterileTip(prev));
          onStepFeedbackRef.current(
            'تم تركيب طرف ماصة معقّم جديد.',
            'Fresh sterile pipette tip attached.'
          );
        }
      }
      // 2. Biohazard Eject Bin -> eject tip
      else if (isPointInCircle(hitPt, layout.ejectBin.x, layout.ejectBin.y, 48)) {
        if (cur.hasFreshTip) {
          labAudio.playClick();
          onChangeState((prev) => ejectPipetteTip(prev));
        }
      }
      // 3. BSA Soil Vial
      else if (isPointInCircle(hitPt, layout.bsaVial.x, layout.bsaVial.y, 48)) {
        if (!cur.hasFreshTip && !isRealistic) {
          onStepFeedbackRef.current(
            'ركّب طرفاً معقماً من علبة الأطراف أولاً!',
            'Mount a sterile tip from the tip box first!'
          );
        } else {
          if (!cur.hasFreshTip && isRealistic) {
            onMistakeAlert('reused-contaminated-tip');
          }
          const res = aspirateScene1Reagent(cur, 'bsa', isRealistic);
          if (res.mistake) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.mistake);
          } else {
            labAudio.playLiquidDrop();
            onStepFeedbackRef.current(
              `تم سحب BSA (${DISINFECTANT_SOILS[soilId].bsaConcLabel}) — وزّعه على الاختبار والشاهد.`,
              `Aspirated BSA (${DISINFECTANT_SOILS[soilId].bsaConcLabel}) — dispense to Test & Water Control.`
            );
          }
          onChangeState(() => res.next);
        }
      }
      // 4. ATCC Inoculum Vial
      else if (isPointInCircle(hitPt, layout.atccVial.x, layout.atccVial.y, 48)) {
        if (!cur.hasFreshTip && !isRealistic) {
          onStepFeedbackRef.current(
            'ركّب طرفاً معقماً جديداً أولاً!',
            'Mount a fresh sterile tip first!'
          );
        } else {
          if (!cur.hasFreshTip && isRealistic) {
            onMistakeAlert('reused-contaminated-tip');
          }
          const res = aspirateScene1Reagent(cur, 'atcc', isRealistic);
          if (res.mistake) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.mistake);
          } else {
            labAudio.playLiquidDrop();
            onStepFeedbackRef.current(
              `تم سحب لقاح ${DISINFECTANT_STRAINS[strainId].atccCode} — أضفه للاختبار وشاهد الماء.`,
              `Aspirated ${DISINFECTANT_STRAINS[strainId].atccCode} inoculum — dispense to Test & Control.`
            );
          }
          onChangeState(() => res.next);
        }
      }
      // 5. Disinfectant Bottle
      else if (isPointInCircle(hitPt, layout.disinfVial.x, layout.disinfVial.y, 48)) {
        if (!cur.hasFreshTip && !isRealistic) {
          onStepFeedbackRef.current(
            'ركّب طرفاً معقماً جديداً قبل سحب المطهّر!',
            'Mount a fresh sterile tip before aspirating disinfectant!'
          );
        } else {
          if (!cur.hasFreshTip && isRealistic) {
            onMistakeAlert('reused-contaminated-tip');
          }
          const res = aspirateScene1Reagent(cur, 'disinfectant', isRealistic);
          if (res.mistake) {
            if (!isRealistic) labAudio.playError();
            onMistakeAlert(res.mistake);
          } else {
            labAudio.playLiquidDrop();
            onStepFeedbackRef.current(
              `تم سحب ${DISINFECTANT_AGENTS[agentId].shortCode} — فرّغه على الاختبار فقط (وليس الشاهد)!`,
              `Aspirated ${DISINFECTANT_AGENTS[agentId].shortCode} — dispense onto Test ONLY (not Water Control)!`
            );
          }
          onChangeState(() => res.next);
        }
      }
      // 6. Test Vessel / Coupon
      else if (isPointInCircle(hitPt, layout.testVessel.x, layout.testVessel.y, 64)) {
        const res = dispenseScene1ToVessel(cur, protocolId, 'test', isRealistic);
        if (res.mistake) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.mistake);
        } else if (res.next !== cur) {
          labAudio.playSterileChime();
        }
        onChangeState(() => res.next);
      }
      // 7. Water Control Vessel / Coupon
      else if (isPointInCircle(hitPt, layout.controlVessel.x, layout.controlVessel.y, 64)) {
        const res = dispenseScene1ToVessel(cur, protocolId, 'control', isRealistic);
        if (res.mistake) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.mistake);
        } else if (res.next !== cur) {
          labAudio.playSterileChime();
        }
        onChangeState(() => res.next);
      }
    }

    setDragging(null);
    setHoverDryZone(false);
  };

  // Compute live guidance cue
  const stepCue = (() => {
    if (scene1Ready) {
      return isAr
        ? '✓ اكتمل التلقيح وتطبيق المطهّر! انقر هنا للانتقال الفوري إلى مؤقّت 5:00 د'
        : '✓ Challenge ready! Tap here to advance immediately to 5:00 min Timer';
    }
    if (isRealistic) {
      return isAr
        ? 'اختبار واقعي — المشهد 1: جهّز أنابيب/أقراص الاختبار والشاهد بالمواد القياسية وطبّق المطهّر'
        : 'Realistic Mode — Scene 1: Prepare test & control matrices and apply the disinfectant per SOP';
    }
    if (!state.bsaAddedToTest || !state.bsaAddedToControl) {
      return isAr
        ? `1. ركّب طرفاً معقماً، اسحب المادة المتداخلة (${DISINFECTANT_SOILS[soilId].bsaConcLabel}) ووزّعها على الاختبار وشاهد الماء`
        : `1. Mount sterile tip, aspirate ${DISINFECTANT_SOILS[soilId].bsaConcLabel} and add to both Test & Water Control`;
    }
    if (!state.inoculumInTest || !state.inoculumInControl) {
      return isAr
        ? `2. تخلّص من الطرف ← ركّب طرفاً جديداً ← أضف لقاح ${DISINFECTANT_STRAINS[strainId].atccCode} إلى الاختبار وشاهد الماء`
        : `2. Eject tip → attach fresh tip → dispense ${DISINFECTANT_STRAINS[strainId].atccCode} into Test & Water Control`;
    }
    if (isSurface && state.couponDriedPct < 99) {
      return isAr
        ? `3. اسحب القرص المختبر إلى منطقة التدفق الهوائي لتجفيف اللقاح (${Math.round(state.couponDriedPct)}%)`
        : `3. Drag Test 316L coupon into Laminar Airflow Zone to dry bacterial film (${Math.round(state.couponDriedPct)}%)`;
    }
    return isAr
      ? `4. بدّل الطرف، اسحب ${DISINFECTANT_AGENTS[agentId].shortCode} وأضفه إلى وعاء الاختبار فقط (أبقِ الشاهد خالياً من المطهّر)`
      : `4. Fresh tip → aspirate ${DISINFECTANT_AGENTS[agentId].shortCode} and apply to Test ONLY (keep Water Control untreated)`;
  })();

  const activePipettePos = dragging === 'pipette' ? dragPos : layout.pipetteHome;
  const activeTestPos =
    dragging === 'coupon-dryer' ? dragPos : { x: layout.testVessel.x, y: layout.testVessel.y };

  return (
    <div
      data-tour="disinfectant-scene1"
      data-spotlight="disinfectant-scene1"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 select-none overflow-hidden"
    >
      {/* Top Guided Cue & Fallback Advance Banner */}
      <div
        role={scene1Ready ? 'button' : undefined}
        tabIndex={scene1Ready ? 0 : undefined}
        onClick={scene1Ready ? handleAdvanceNow : undefined}
        onKeyDown={
          scene1Ready
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') handleAdvanceNow();
              }
            : undefined
        }
        className={`shrink-0 px-3 sm:px-5 py-2 border-b text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition ${
          scene1Ready
            ? 'bg-emerald-600 text-white border-emerald-700 cursor-pointer animate-pulse shadow-sm'
            : 'bg-sky-50 text-sky-950 border-sky-200'
        }`}
      >
        <span>{stepCue}</span>
        <span
          dir="ltr"
          className="font-mono text-[11px] font-extrabold shrink-0 opacity-90 [unicode-bidi:isolate]"
        >
          {DISINFECTANT_SOILS[soilId].bsaConcLabel}
        </span>
      </div>

      {/* Tactile SVG Workbench */}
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

          {/* Bottom Tools Tray Divider */}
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
            style={{ fontSize: '12px', ...svgTextDir(isAr ? 'حامل الكواشف والماصة الدقيقة' : 'Reagents & Micropipette Tray') }}
            pointerEvents="none"
          >
            {isAr ? 'حامل الكواشف والماصة الدقيقة' : 'Reagents & Micropipette Tray'}
          </text>

          {/* Laminar Airflow Drying Zone (Surface Carrier EN 13697 / USP <1072> only) */}
          {isSurface && (
            <g>
              <rect
                x={layout.airflowZone.x - layout.airflowZone.w / 2}
                y={layout.airflowZone.y}
                width={layout.airflowZone.w}
                height={layout.airflowZone.h}
                rx={12}
                fill="url(#de-airflow-glow)"
                stroke={hoverDryZone ? '#0284c7' : '#38bdf8'}
                strokeWidth={hoverDryZone ? 2.6 : 1.5}
                strokeDasharray="5 4"
              />
              <text
                x={layout.airflowZone.x}
                y={layout.airflowZone.y + 22}
                textAnchor="middle"
                className="fill-sky-900 font-extrabold"
                style={{ fontSize: '12.5px', ...svgTextDir(isAr ? 'منطقة التجفيف (LAF)' : 'Laminar Airflow Dry') }}
                pointerEvents="none"
              >
                {isAr ? 'منطقة التجفيف (LAF)' : 'Laminar Airflow Dry'}
              </text>
              <text
                x={layout.airflowZone.x}
                y={layout.airflowZone.y + 40}
                textAnchor="middle"
                className="fill-sky-700 font-mono font-bold"
                style={{ fontSize: '12px' }}
                pointerEvents="none"
              >
                {Math.round(state.couponDriedPct)}% {state.couponDriedPct >= 99 ? '✓' : ''}
              </text>
            </g>
          )}

          {/* Test & Water Control Vessels / 316L Coupons */}
          {isSurface ? (
            <>
              <StainlessCouponCarrierSvg
                x={layout.controlVessel.x}
                y={layout.controlVessel.y}
                scale={layout.controlVessel.scale}
                label={isAr ? 'شاهد الماء الصلب' : 'Water Control'}
                subLabel={
                  state.inoculumInControl
                    ? isAr
                      ? 'N₀ جاهز ✓'
                      : 'N₀ Ready ✓'
                    : state.bsaAddedToControl
                      ? 'BSA ✓'
                      : isAr
                        ? 'قرص 316L'
                        : '316L Coupon'
                }
                hasBsa={state.bsaAddedToControl}
                hasInoculum={state.inoculumInControl}
                driedPct={state.couponDriedPct}
                hasDisinfectant={false}
                isControl
              />

              <g data-cue="dis-s1-test-target" onPointerDown={handleCouponDown} style={{ cursor: state.inoculumInTest && state.couponDriedPct < 99 ? 'grab' : 'default' }}>
                <StainlessCouponCarrierSvg
                  x={activeTestPos.x}
                  y={activeTestPos.y}
                  scale={layout.testVessel.scale}
                  label={isAr ? 'قرص الاختبار' : 'Test 316L Coupon'}
                  subLabel={
                    state.disinfectantApplied
                      ? `${DISINFECTANT_AGENTS[agentId].shortCode} ✓`
                      : state.couponDriedPct >= 99 && state.inoculumInTest
                        ? isAr
                          ? 'جاف — أضف المطهّر'
                          : 'Dry — Add Disinf.'
                        : state.inoculumInTest
                          ? isAr
                            ? 'اسحب للتجفيف ↗'
                            : 'Drag to Dry ↗'
                          : state.bsaAddedToTest
                            ? 'BSA ✓'
                            : isAr
                              ? 'قرص 316L'
                              : '316L Coupon'
                  }
                  hasBsa={state.bsaAddedToTest}
                  hasInoculum={state.inoculumInTest}
                  driedPct={state.couponDriedPct}
                  hasDisinfectant={state.disinfectantApplied}
                  highlight={
                    (state.pipetteLoad === 'bsa' && !state.bsaAddedToTest) ||
                    (state.pipetteLoad === 'atcc' && !state.inoculumInTest) ||
                    (state.pipetteLoad === 'disinfectant' && state.couponDriedPct >= 99 && !state.disinfectantApplied)
                  }
                />
              </g>
            </>
          ) : (
            <>
              <g data-cue="dis-s1-test-target">
                <ReactionTubeSvg
                  x={layout.testVessel.x}
                  y={layout.testVessel.y}
                  scale={layout.testVessel.scale}
                  label={isAr ? 'أنبوب الاختبار' : 'Test Tube (10 mL)'}
                  subLabel={
                    state.disinfectantApplied
                      ? `${DISINFECTANT_AGENTS[agentId].shortCode} ✓`
                      : state.inoculumInTest
                        ? `${DISINFECTANT_STRAINS[strainId].atccCode} ✓`
                        : state.bsaAddedToTest
                          ? 'BSA ✓'
                          : isAr
                            ? 'فارغ'
                            : 'Empty'
                  }
                  hasBsa={state.bsaAddedToTest}
                  hasInoculum={state.inoculumInTest}
                  hasDisinfectant={state.disinfectantApplied}
                  highlight={
                    (state.pipetteLoad === 'bsa' && !state.bsaAddedToTest) ||
                    (state.pipetteLoad === 'atcc' && !state.inoculumInTest) ||
                    (state.pipetteLoad === 'disinfectant' && !state.disinfectantApplied)
                  }
                />
              </g>

              <ReactionTubeSvg
                x={layout.controlVessel.x}
                y={layout.controlVessel.y}
                scale={layout.controlVessel.scale}
                label={isAr ? 'شاهد الماء الصلب' : 'Water Control'}
                subLabel={
                  state.inoculumInControl
                    ? isAr
                      ? 'N₀ جاهز ✓'
                      : 'N₀ Ready ✓'
                    : state.bsaAddedToControl
                      ? 'BSA ✓'
                      : isAr
                        ? 'دون مطهّر'
                        : 'No Disinf.'
                }
                hasBsa={state.bsaAddedToControl}
                hasInoculum={state.inoculumInControl}
                hasDisinfectant={false}
                isControl
                highlight={
                  (state.pipetteLoad === 'bsa' && !state.bsaAddedToControl) ||
                  (state.pipetteLoad === 'atcc' && !state.inoculumInControl)
                }
              />
            </>
          )}

          {/* Tray Items: Tip Box, BSA, ATCC, Disinfectant, Biohazard Bin */}
          <g data-cue="dis-s1-tip-box">
            <SterileTipBoxSvg
              x={layout.tipBox.x}
              y={layout.tipBox.y}
              label={isAr ? 'أطراف معقمة' : 'Sterile Tips'}
              highlight={!state.hasFreshTip}
            />
          </g>

          <g data-cue="dis-s1-bsa">
            <ReagentVialSvg
              x={layout.bsaVial.x}
              y={layout.bsaVial.y}
              codeLabel="BSA"
              subLabel={DISINFECTANT_SOILS[soilId].bsaConcLabel}
              liquidFill="url(#de-bsa-liquid)"
              capFill="#d97706"
              highlight={state.hasFreshTip && state.pipetteLoad === null && (!state.bsaAddedToTest || !state.bsaAddedToControl)}
            />
          </g>

          <g data-cue="dis-s1-inoculum">
            <ReagentVialSvg
              x={layout.atccVial.x}
              y={layout.atccVial.y}
              codeLabel="ATCC"
              subLabel="10⁸ CFU/mL"
              liquidFill="url(#de-atcc-liquid)"
              capFill="#ca8a04"
              highlight={
                state.hasFreshTip &&
                state.pipetteLoad === null &&
                state.bsaAddedToTest &&
                state.bsaAddedToControl &&
                (!state.inoculumInTest || !state.inoculumInControl)
              }
            />
          </g>

          <g data-cue="dis-s1-agent">
            <ReagentVialSvg
              x={layout.disinfVial.x}
              y={layout.disinfVial.y}
              codeLabel={agentId === 'ipa70' ? 'IPA' : agentId === 'qac' ? 'QAC' : 'NaOCl'}
              subLabel={DISINFECTANT_AGENTS[agentId].shortCode}
              liquidFill="url(#de-disinfectant-liquid)"
              capFill="#0284c7"
              highlight={
                state.hasFreshTip &&
                state.pipetteLoad === null &&
                state.inoculumInTest &&
                state.inoculumInControl &&
                (!isSurface || state.couponDriedPct >= 99) &&
                !state.disinfectantApplied
              }
            />
          </g>

          <g data-cue="dis-s1-eject-bin">
            <TipEjectBinSvg
              x={layout.ejectBin.x}
              y={layout.ejectBin.y}
              label={isAr ? 'طرد الطرف' : 'Eject Tip'}
              highlight={state.hasFreshTip && state.tipContaminant !== null && state.pipetteLoad === null}
            />
          </g>

          {/* Draggable Micropipette */}
          <g data-cue="dis-s1-pipette" onPointerDown={handlePipetteDown}>
            <MicropipetteSvg
              x={activePipettePos.x}
              y={activePipettePos.y}
              hasTip={state.hasFreshTip}
              load={state.pipetteLoad}
              label={isAr ? 'الماصة الدقيقة' : 'Micropipette'}
              isDragging={dragging === 'pipette'}
            />
          </g>
        </svg>
      </div>
    </div>
  );
};

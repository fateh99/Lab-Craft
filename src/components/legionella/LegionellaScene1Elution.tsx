import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Droplets, ArrowRight, ArrowLeft } from 'lucide-react';
import {
  LEGIONELLA_MATRICES,
  LegionellaMistakeCode,
  LegionellaScene1State,
  advanceEluateShake,
  advanceVacuumFiltration,
  advanceWaterPour,
  isLegionellaScene1Complete,
  lockFiltrationFunnel,
  mountMembraneFilter,
  removeFiltrationFunnel,
  transferMembraneToEluate,
} from '../../engine/legionellaEngine';
import { Language } from '../../types/lab';
import {
  TOUCH_POINTER_Y_OFFSET_PX,
  advanceAlternatingRock,
  advanceHoldPour,
  createRockTracker,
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
  FiltrationManifoldSvg,
  LegionellaSvgDefs,
  PagesSalineTubeSvg,
  WaterSampleBottleSvg,
  svgDirStyle,
  svgTextDir,
} from './LegionellaVisuals';

interface LegionellaScene1ElutionProps {
  lang: Language;
  state: LegionellaScene1State;
  onChangeState: (updater: (prev: LegionellaScene1State) => LegionellaScene1State) => void;
  onMistakeAlert: (code: LegionellaMistakeCode) => void;
  onStepFeedback: (ar: string, en: string) => void;
  onComplete: () => void;
}

type DragTarget =
  | 'membrane-supply'
  | 'funnel-stand'
  | 'bottle'
  | 'manifold-funnel'
  | 'manifold-membrane'
  | 'eluate-tube'
  | null;

export const LegionellaScene1Elution: React.FC<LegionellaScene1ElutionProps> = ({
  lang,
  state,
  onChangeState,
  onMistakeAlert,
  onStepFeedback,
  onComplete,
}) => {
  const isAr = lang === 'ar';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const matrix = LEGIONELLA_MATRICES[state.matrixId];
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
  const vbH = isMobile ? 560 : 500;

  const layout = isMobile
    ? {
        manifold: { x: 148, y: 155, scale: 0.92 },
        eluateTube: { x: 332, y: 175 },
        trayY: 326,
        membraneSupply: { x: 68, y: 405 },
        funnelStand: { x: 162, y: 405 },
        bottle: { x: 262, y: 398 },
        vacuumValve: { x: 356, y: 408 },
      }
    : {
        manifold: { x: 340, y: 170, scale: 1.05 },
        eluateTube: { x: 680, y: 178 },
        trayY: 326,
        membraneSupply: { x: 150, y: 404 },
        funnelStand: { x: 320, y: 404 },
        bottle: { x: 520, y: 398 },
        vacuumValve: { x: 755, y: 406 },
      };

  const [dragging, setDragging] = useState<DragTarget>(null);
  const [dragPos, setDragPos] = useState<Point2D>({ x: 0, y: 0 });
  const [holdingVacuum, setHoldingVacuum] = useState(false);
  const [hoverPour, setHoverPour] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const hoverPourRef = useRef(false);
  hoverPourRef.current = hoverPour;
  const rockTrackerRef = useRef(createRockTracker());

  const complete = isLegionellaScene1Complete(state, isRealistic);

  // Continuous water pour when bottle held over locked filtration funnel
  useEffect(() => {
    if (dragging !== 'bottle') return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (hoverPourRef.current && stateRef.current.waterPouredPct < 100) {
        const nextNorm = advanceHoldPour(stateRef.current.waterPouredPct / 100, dt, 1100);
        const nextPct = nextNorm >= 0.995 ? 100 : Math.min(100, nextNorm * 100);
        const res = advanceWaterPour(stateRef.current, nextPct, isRealistic);
        if (res.error) {
          if (!isRealistic) {
            labAudio.playError();
            onMistakeAlert(res.error);
            setHoverPour(false);
            setDragging(null);
            return;
          }
          if (!stateRef.current.mistakes.includes(res.error)) {
            onMistakeAlert(res.error);
          }
        }
        stateRef.current = res.state;
        onChangeState(() => res.state);
        if (res.state.waterPouredPct >= 100) {
          labAudio.playSterileChime();
          setHoverPour(false);
          onStepFeedbackRef.current(
            `تم صب \u2066${matrix.volumeFilteredMl} mL\u2069 داخل القمع! اضغط مع الاستمرار على صمام التفريغ.`,
            `${matrix.volumeFilteredMl} mL poured into funnel! Press & hold the Vacuum Valve.`
          );
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [dragging, isRealistic, matrix.volumeFilteredMl, onChangeState, onMistakeAlert]);

  // Press-hold Vacuum Valve filtration loop
  useEffect(() => {
    if (!holdingVacuum) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (stateRef.current.vacuumFilteredPct < 100) {
        const nextNorm = advanceHoldPour(stateRef.current.vacuumFilteredPct / 100, dt, 1300);
        const nextPct = nextNorm >= 0.995 ? 100 : Math.min(100, nextNorm * 100);
        const res = advanceVacuumFiltration(stateRef.current, nextPct, isRealistic);
        if (res.error) {
          if (!isRealistic) {
            labAudio.playError();
            onMistakeAlert(res.error);
            setHoldingVacuum(false);
            return;
          }
          if (!stateRef.current.mistakes.includes(res.error)) {
            onMistakeAlert(res.error);
          }
        }
        stateRef.current = res.state;
        onChangeState(() => res.state);
        if (res.state.vacuumFilteredPct >= 100) {
          labAudio.playSterileChime();
          onStepFeedbackRef.current(
            'اكتمل الترشيح عبر غشاء \u20660.2 µm\u2069! اسحب القمع لفتحه ثم انقل الغشاء إلى أنبوب المحلول الدارئ (\u206610 mL\u2069).',
            '0.2 µm filtration complete! Lift off funnel and transfer membrane to 10 mL Page’s Buffer.'
          );
          setHoldingVacuum(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [holdingVacuum, isRealistic, onChangeState, onMistakeAlert]);

  // Zero-softlock transition to Scene 2
  useEffect(() => {
    if (!complete || hasScheduledNextRef.current) return;
    hasScheduledNextRef.current = true;
    diagnostics?.markStepDone('filter-and-elute');
    labAudio.playSuccess();
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      onCompleteRef.current();
    }, 1000);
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
    if (target === 'eluate-tube') {
      rockTrackerRef.current = createRockTracker();
    }
  };

  const handleSvgMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    if (dragging === 'bottle') {
      const funnelMouth = { x: layout.manifold.x, y: layout.manifold.y - 36 };
      setHoverPour(isPointInCircle(pt, funnelMouth.x, funnelMouth.y, 70));
    } else if (dragging === 'eluate-tube' && stateRef.current.membraneInEluate && stateRef.current.eluateShakenPct < 100) {
      const res = advanceAlternatingRock(
        rockTrackerRef.current,
        pt.x,
        layout.eluateTube.x,
        isMobile ? 10 : 14
      );
      rockTrackerRef.current = res.next;
      if (res.rockTriggered) {
        labAudio.playLiquidDrop();
        onChangeState((prev) => {
          const updated = advanceEluateShake(prev, 25);
          if (updated.eluateShakenPct >= 100 && prev.eluateShakenPct < 100) {
            labAudio.playSterileChime();
          }
          return updated;
        });
      }
    }
  };

  const resetActiveDrag = (pointerId?: number) => {
    if (pointerId !== undefined) {
      safeReleasePointerCapture(svgRef.current, pointerId);
    }
    setHoldingVacuum(false);
    setHoverPour(false);
    setDragging(null);
  };

  const handleSvgUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (holdingVacuum) setHoldingVacuum(false);
    if (!dragging) return;
    const dropPos = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) ? toSvgPt(e) : dragPos;

    const manifoldCenter = { x: layout.manifold.x, y: layout.manifold.y + 25 };

    if (dragging === 'membrane-supply') {
      if (isPointInCircle(dropPos, manifoldCenter.x, manifoldCenter.y, 72)) {
        labAudio.playGlassClink();
        onChangeState((prev) => mountMembraneFilter(prev));
        onStepFeedbackRef.current(
          'تم تثبيت غشاء الترشيح 0.2 µm! اسحب القمع الزجاجي الآن وأقفله فوق الحامل.',
          '0.2 µm membrane seated! Now drag and lock the glass funnel onto the manifold.'
        );
      }
    } else if (dragging === 'funnel-stand') {
      if (isPointInCircle(dropPos, layout.manifold.x, layout.manifold.y, 78)) {
        const res = lockFiltrationFunnel(stateRef.current, isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
          if (isRealistic) onChangeState(() => res.state);
        } else {
          stateRef.current = res.state;
          onChangeState(() => res.state);
          if (res.state.funnelLocked) {
            labAudio.playCapTwist();
            onStepFeedbackRef.current(
              `تم قفل القمع! اسحب قارورة العينة (\u2066${matrix.volumeFilteredMl} mL\u2069) فوق القمع لصب الماء.`,
              `Funnel locked! Drag the ${matrix.volumeFilteredMl} mL sample bottle over the funnel to pour.`
            );
          }
        }
      }
    } else if (dragging === 'bottle') {
      const funnelMouth = { x: layout.manifold.x, y: layout.manifold.y - 36 };
      if (stateRef.current.waterPouredPct < 100 && isPointInCircle(dropPos, funnelMouth.x, funnelMouth.y, 76)) {
        const res = advanceWaterPour(stateRef.current, 100, isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
          if (isRealistic) {
            stateRef.current = res.state;
            onChangeState(() => res.state);
          }
        } else {
          stateRef.current = res.state;
          onChangeState(() => res.state);
          labAudio.playSterileChime();
          onStepFeedbackRef.current(
            `تم صب \u2066${matrix.volumeFilteredMl} mL\u2069 داخل القمع! اضغط مع الاستمرار على صمام التفريغ.`,
            `${matrix.volumeFilteredMl} mL poured into funnel! Press & hold the Vacuum Valve.`
          );
        }
      }
    } else if (dragging === 'manifold-funnel') {
      if (isPointInCircle(dropPos, layout.funnelStand.x, layout.funnelStand.y, 80) || dropPos.y > layout.trayY - 20) {
        const res = removeFiltrationFunnel(stateRef.current, isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
          if (isRealistic) onChangeState(() => res.state);
        } else {
          labAudio.playCapTwist();
          onChangeState(() => res.state);
          onStepFeedbackRef.current(
            'تم فتح القمع! اسحب الغشاء بالملقط المعقم إلى أنبوب 10 mL Page’s Saline.',
            'Funnel removed! Drag the trapped-cell membrane into the 10 mL Page’s Saline tube.'
          );
        }
      }
    } else if (dragging === 'manifold-membrane') {
      if (isPointInCircle(dropPos, layout.eluateTube.x, layout.eluateTube.y, 78)) {
        const res = transferMembraneToEluate(stateRef.current, isRealistic);
        if (res.error) {
          if (!isRealistic) labAudio.playError();
          onMistakeAlert(res.error);
          if (isRealistic) onChangeState(() => res.state);
        } else {
          labAudio.playLiquidDrop();
          onChangeState(() => res.state);
          onStepFeedbackRef.current(
            'الغشاء داخل Page’s Saline! اسحب الأنبوب يميناً ويساراً للرجّ (Vortex) حتى 100%.',
            'Membrane in Page’s Saline! Shake the tube side-to-side (vortex) to 100%.'
          );
        }
      }
    }

    setHoverPour(false);
    setDragging(null);
  };

  let cueText = '';
  if (complete) {
    cueText = isAr
      ? 'اكتمل تركيز العينة (10 mL Eluate) — جاري الانتقال للمعالجة الحرارية والحمضية...'
      : 'Concentration complete (10 mL Eluate) — Advancing to Heat/Acid Pretreatment...';
  } else if (isRealistic) {
    cueText = isAr
      ? 'ركّز عينة المياه عبر غشاء 0.2 µm وأعد تعليقها في 10 mL Page’s Saline (الوضع الواقعي).'
      : 'Concentrate the water sample via 0.2 µm filtration and elute into 10 mL Page’s Saline (Realistic Mode).';
  } else if (!state.membraneMounted) {
    cueText = isAr
      ? '١) اسحب غشاء البولي كربونات 0.2 µm بالملقط وثبّته على حامل الترشيح.'
      : '1) Drag the 0.2 µm membrane filter with forceps onto the manifold base.';
  } else if (!state.funnelLocked) {
    cueText = isAr
      ? '٢) اسحب القمع الزجاجي من الحامل وأقفله فوق الغشاء.'
      : '2) Drag the glass funnel from its stand and lock it over the membrane.';
  } else if (state.waterPouredPct < 100) {
    cueText = isAr
      ? `٣) اسحب قارورة العينة (${matrix.volumeFilteredMl} mL) فوق القمع لصب الماء (${Math.round(state.waterPouredPct)}%).`
      : `3) Hold the ${matrix.volumeFilteredMl} mL sample bottle over the funnel to pour (${Math.round(state.waterPouredPct)}%).`;
  } else if (state.vacuumFilteredPct < 100) {
    cueText = isAr
      ? `٤) اضغط مع الاستمرار على صمام مضخة التفريغ حتى اكتمال الترشيح (${Math.round(state.vacuumFilteredPct)}%).`
      : `4) Press & hold the Vacuum Valve to draw water through the 0.2 µm membrane (${Math.round(state.vacuumFilteredPct)}%).`;
  } else if (!state.funnelRemoved) {
    cueText = isAr
      ? '٥) اسحب القمع الزجاجي لرفعه إلى الحامل وكشف غشاء الترشيح.'
      : '5) Drag the glass funnel back to its stand to expose the 0.2 µm filter.';
  } else if (!state.membraneInEluate) {
    cueText = isAr
      ? '٦) اسحب الغشاء الحامل للبكتيريا بالملقط إلى أنبوب 10 mL Page’s Saline.'
      : '6) Drag the cell-loaded membrane with forceps into the 10 mL Page’s Saline tube.';
  } else {
    cueText = isAr
      ? `٧) اسحب أنبوب Page’s Saline يميناً ويساراً لفصل الخلايا من الغشاء (${Math.round(state.eluateShakenPct)}%).`
      : `7) Rock the Page’s Saline tube side-to-side to elute Legionella (${Math.round(state.eluateShakenPct)}%).`;
  }

  const bottlePos = dragging === 'bottle' ? dragPos : layout.bottle;
  const eluatePos = dragging === 'eluate-tube' ? dragPos : layout.eluateTube;

  return (
    <div
      data-tour="legionella-scene1"
      data-spotlight="legionella-scene1"
      className="flex flex-col flex-1 min-h-0 w-full bg-slate-50 touch-none select-none overflow-hidden"
    >
      {/* Top Status & Zero-Softlock Completion Banner */}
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
            {complete ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-white" />
            ) : (
              <Droplets className="w-4 h-4 shrink-0 text-sky-600" />
            )}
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

      {/* Main Tactile SVG Bench */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-3 overflow-hidden touch-none select-none">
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

          {/* Clean Slate Bench Surface */}
          <rect x={0} y={layout.trayY - 58} width={vbW} height={58} fill="#E2E8F0" />
          {/* Bottom Tool Tray */}
          <rect x={0} y={layout.trayY} width={vbW} height={vbH - layout.trayY} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />
          <text
            x={vbW / 2}
            y={layout.trayY + 20}
            textAnchor="middle"
            fontSize="12"
            fontWeight="800"
            fill="#475569"
            style={svgDirStyle(isAr ? 'الأدوات المعقمة والعينة (اسحب للأعلى)' : 'Sterile Filtration Tools & Sample (Drag Up)')}
          >
            {isAr ? 'الأدوات المعقمة والعينة (اسحب للأعلى)' : 'Sterile Filtration Tools & Sample (Drag Up)'}
          </text>

          {/* Filtration Manifold */}
          <g data-cue="leg-s1-manifold">
            <FiltrationManifoldSvg
              x={layout.manifold.x}
              y={layout.manifold.y}
              scale={layout.manifold.scale}
              lang={lang}
              membraneMounted={state.membraneMounted}
              funnelLocked={state.funnelLocked}
              funnelRemoved={state.funnelRemoved}
              waterPct={state.waterPouredPct}
              vacuumPct={state.vacuumFilteredPct}
              highlight={state.membraneInEluate ? 'done' : 'active'}
              onFunnelPointerDown={
                state.funnelLocked && !state.funnelRemoved ? handlePointerDown('manifold-funnel') : undefined
              }
              onMembranePointerDown={
                state.membraneMounted && state.funnelRemoved && !state.membraneInEluate
                  ? handlePointerDown('manifold-membrane')
                  : undefined
              }
              funnelCursor={state.vacuumFilteredPct >= 100 ? 'grab' : 'default'}
            />
          </g>

          {/* 10 mL Page's Saline Elution Tube */}
          <g data-cue="leg-s1-eluate">
            <PagesSalineTubeSvg
              x={eluatePos.x}
              y={eluatePos.y}
              lang={lang}
              hasMembrane={state.membraneInEluate}
              shakePct={state.eluateShakenPct}
              highlight={
                state.eluateShakenPct >= 100 ? 'done' : state.funnelRemoved ? 'active' : 'idle'
              }
              onPointerDown={
                state.membraneInEluate && state.eluateShakenPct < 100
                  ? handlePointerDown('eluate-tube')
                  : undefined
              }
              cursor={state.membraneInEluate && state.eluateShakenPct < 100 ? 'grab' : 'default'}
            />
          </g>

          {/* Tray Item 1: 0.2 um Filter Supply + Forceps */}
          {!state.membraneMounted && (
            <g
              data-cue="leg-s1-membrane"
              transform={`translate(${layout.membraneSupply.x}, ${layout.membraneSupply.y})`}
              onPointerDown={handlePointerDown('membrane-supply')}
              style={{ cursor: 'grab' }}
              filter="url(#legSoftShadow)"
            >
              <rect x={-38} y={-24} width={76} height={48} rx={8} fill="#FFFFFF" stroke="#0284C7" strokeWidth={2} />
              <circle cx={0} cy={0} r={16} fill="#FFFFFF" stroke="#0EA5E9" strokeWidth={1.6} />
              <line x1={-11} y1={0} x2={11} y2={0} stroke="#CBD5E1" strokeWidth={0.9} />
              <line x1={0} y1={-11} x2={0} y2={11} stroke="#CBD5E1" strokeWidth={0.9} />
              <text
                x={0}
                y={42}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="800"
                fill="#0F172A"
                style={svgDirStyle(isAr ? 'غشاء 0.2 µm' : '0.2 µm Filter')}
              >
                {isAr ? 'غشاء 0.2 µm' : '0.2 µm Filter'}
              </text>
            </g>
          )}

          {/* Tray Item 2: Funnel Stand */}
          {(!state.funnelLocked || state.funnelRemoved) && (
            <g
              data-cue="leg-s1-funnel"
              transform={`translate(${layout.funnelStand.x}, ${layout.funnelStand.y})`}
              onPointerDown={!state.funnelLocked ? handlePointerDown('funnel-stand') : undefined}
              style={{ cursor: !state.funnelLocked ? 'grab' : 'default' }}
              filter="url(#legSoftShadow)"
            >
              <rect x={-32} y={24} width={64} height={8} rx={3} fill="#94A3B8" />
              <path
                d="M -26 -24 L 26 -24 L 20 24 Q 0 28 -20 24 Z"
                fill="url(#legGlassGrad)"
                stroke="#0284C7"
                strokeWidth={1.8}
              />
              <text
                x={0}
                y={48}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="800"
                fill="#0F172A"
                style={svgDirStyle(state.funnelRemoved ? (isAr ? 'تم فتح القمع ✓' : 'Funnel Done ✓') : isAr ? 'قمع زجاجي' : 'Glass Funnel')}
              >
                {state.funnelRemoved
                  ? isAr
                    ? 'تم فتح القمع ✓'
                    : 'Funnel Done ✓'
                  : isAr
                    ? 'قمع زجاجي'
                    : 'Glass Funnel'}
              </text>
            </g>
          )}

          {/* Tray Item 3: Sample Water Bottle */}
          <g data-cue="leg-s1-bottle">
            <WaterSampleBottleSvg
              x={bottlePos.x}
              y={bottlePos.y}
              lang={lang}
              volumeMl={matrix.volumeFilteredMl}
              waterPctRemaining={100 - state.waterPouredPct}
              tilted={dragging === 'bottle' && hoverPour}
              onPointerDown={state.waterPouredPct < 100 ? handlePointerDown('bottle') : undefined}
              cursor={state.waterPouredPct < 100 ? 'grab' : 'default'}
            />
          </g>

          {/* Pouring Water Stream */}
          {dragging === 'bottle' && hoverPour && state.waterPouredPct < 100 && (
            <path
              d={`M ${bottlePos.x - 24} ${bottlePos.y - 12} Q ${layout.manifold.x} ${bottlePos.y + 8} ${layout.manifold.x} ${layout.manifold.y - 36}`}
              fill="none"
              stroke="#38BDF8"
              strokeWidth={6}
              strokeLinecap="round"
              opacity={0.85}
            />
          )}

          {/* Tray Item 4: Hardware Vacuum Pump Valve (Press-and-Hold Switch) */}
          <g
            data-cue="leg-s1-vacuum"
            transform={`translate(${layout.vacuumValve.x}, ${layout.vacuumValve.y})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              safeSetPointerCapture(e.currentTarget, e.pointerId);
              labAudio.playClick();
              setHoldingVacuum(true);
            }}
            onPointerUp={(e) => {
              safeReleasePointerCapture(e.currentTarget, e.pointerId);
              setHoldingVacuum(false);
            }}
            onPointerCancel={(e) => {
              safeReleasePointerCapture(e.currentTarget, e.pointerId);
              setHoldingVacuum(false);
            }}
            onLostPointerCapture={() => setHoldingVacuum(false)}
            style={{ cursor: 'pointer' }}
            filter="url(#legSoftShadow)"
          >
            <rect
              x={-42}
              y={-28}
              width={84}
              height={56}
              rx={12}
              fill={holdingVacuum ? '#0284C7' : state.vacuumFilteredPct >= 100 ? '#10B981' : '#0F172A'}
              stroke={state.waterPouredPct >= 100 && state.vacuumFilteredPct < 100 ? '#38BDF8' : '#475569'}
              strokeWidth={2.4}
            />
            <circle cx={-18} cy={0} r={11} fill="#FFFFFF" stroke="#334155" strokeWidth={1.5} />
            <line
              x1={-18}
              y1={0}
              x2={holdingVacuum ? -11 : -24}
              y2={holdingVacuum ? -7 : -4}
              stroke="#DC2626"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            <text
              x={15}
              y={-4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="900"
              fill="#FFFFFF"
              style={svgDirStyle(isAr ? 'تفريغ' : 'VACUUM')}
            >
              {isAr ? 'تفريغ' : 'VACUUM'}
            </text>
            <text x={15} y={11} textAnchor="middle" fontSize="11" fontWeight="800" fill="#BAE6FD" style={svgTextDir}>
              {state.vacuumFilteredPct >= 100 ? '100% ✓' : `${Math.round(state.vacuumFilteredPct)}%`}
            </text>
            <text
              x={0}
              y={44}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#0F172A"
              style={svgDirStyle(isAr ? 'اضغط مطولاً للتفريغ' : 'Hold Vacuum Valve')}
            >
              {isAr ? 'اضغط مطولاً للتفريغ' : 'Hold Vacuum Valve'}
            </text>
          </g>

          {/* Dragged Ghosts for Membrane & Funnel */}
          {dragging === 'membrane-supply' && (
            <g transform={`translate(${dragPos.x}, ${dragPos.y})`} pointerEvents="none">
              <circle cx={0} cy={0} r={18} fill="#FFFFFF" stroke="#0284C7" strokeWidth={2} />
              <line x1={-12} y1={0} x2={12} y2={0} stroke="#CBD5E1" strokeWidth={1} />
              <line x1={0} y1={-12} x2={0} y2={12} stroke="#CBD5E1" strokeWidth={1} />
            </g>
          )}
          {dragging === 'manifold-membrane' && (
            <g transform={`translate(${dragPos.x}, ${dragPos.y})`} pointerEvents="none">
              <circle cx={0} cy={0} r={19} fill="#FFFFFF" stroke="#10B981" strokeWidth={2.2} />
              <circle cx={-5} cy={-3} r={2} fill="#0D9488" />
              <circle cx={5} cy={4} r={2} fill="#F59E0B" />
            </g>
          )}
          {(dragging === 'funnel-stand' || dragging === 'manifold-funnel') && (
            <g transform={`translate(${dragPos.x}, ${dragPos.y})`} pointerEvents="none" opacity={0.9}>
              <path
                d="M -32 -34 L 32 -34 L 25 32 Q 0 38 -25 32 Z"
                fill="url(#legGlassGrad)"
                stroke="#0284C7"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

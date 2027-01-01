import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CO2_BLOWOUT_THRESHOLD,
  getLayerOrder,
  getSolventDensity,
  getSolventFormula,
  performSepFunnelShake,
  ventSepFunnel,
  type DistillationLleState,
  type LayerPosition,
} from './distillationLleEngine';
import { labAudio } from '../../utils/audio';

interface SepFunnelStageProps {
  state: DistillationLleState;
  isAr: boolean;
  showCue: boolean;
  setState: React.Dispatch<React.SetStateAction<DistillationLleState>>;
  onToast: (text: string, tone: 'sky' | 'emerald' | 'amber' | 'rose') => void;
}

type SepDragKind =
  | null
  | 'organic'
  | 'nahco3'
  | 'brine'
  | 'waterdrop'
  | 'stopper'
  | 'funnel_shake';

function clientToSvg(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  if (!svg) return { x: 0, y: 0 };
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const out = pt.matrixTransform(ctm.inverse());
  return { x: out.x, y: out.y };
}

export const SepFunnelStage: React.FC<SepFunnelStageProps> = ({
  state,
  isAr,
  showCue,
  setState,
  onToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const ghostRef = useRef<SVGGElement | null>(null);
  const funnelGroupRef = useRef<SVGGElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const dragKindRef = useRef<SepDragKind>(null);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const shakeStartXRef = useRef<number>(0);
  const shakeCrossCountRef = useRef<number>(0);
  const shakeDirRef = useRef<number>(0);
  const pourIntervalRef = useRef<number | null>(null);
  const drainIntervalRef = useRef<number | null>(null);

  const [draggingKind, setDraggingKind] = useState<SepDragKind>(null);
  const [pouringNow, setPouringNow] = useState<'organic' | 'nahco3' | 'brine' | null>(null);
  const [activeFlaskUnderStem, setActiveFlaskUnderStem] = useState<'aqueous' | 'organic'>('aqueous');
  const [dropAnimY, setDropAnimY] = useState<number | null>(null);
  const [blowoutFlash, setBlowoutFlash] = useState(false);

  const solventFormula = getSolventFormula(state.caseConfig.solvent);
  const layerOrder = getLayerOrder(state.caseConfig.solvent);
  const totalVol = state.organicAddedMl + state.nahco3AddedMl + state.brineAddedMl;
  const remainingFrac = state.bottomLayerFullyDrained ? 0.52 : 1;
  const visualFillPx = Math.min(82, (totalVol / 85) * 82) * remainingFrac;
  const topColor = layerOrder.organic === 'top' ? '#fde68a' : '#bae6fd';
  const bottomColor = layerOrder.organic === 'bottom' ? '#fde68a' : '#bae6fd';
  const pressureAngle = -120 + Math.min(100, state.co2PressurePct) * 2.4;
  const showTrainingCues = state.mode === 'training' && showCue;

  const stopPourTimer = useCallback(() => {
    if (pourIntervalRef.current !== null) {
      window.clearInterval(pourIntervalRef.current);
      pourIntervalRef.current = null;
    }
    setPouringNow(null);
  }, []);

  const stopDrainTimer = useCallback(() => {
    if (drainIntervalRef.current !== null) {
      window.clearInterval(drainIntervalRef.current);
      drainIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPourTimer();
      stopDrainTimer();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [stopPourTimer, stopDrainTimer]);

  const beginPourOverMouth = useCallback(
    (bottle: 'organic' | 'nahco3' | 'brine') => {
      if (pourIntervalRef.current !== null) return;
      setPouringNow(bottle);
      pourIntervalRef.current = window.setInterval(() => {
        setState((prev) => {
          if (prev.stopperInserted) {
            return prev;
          }
          if (prev.stopcockState === 'open' && !prev.stopcockSpilled) {
            labAudio.playError();
            onToast(
              isAr
                ? 'انسكاب! أُضيف السائل والصنبور مفتوح — أغلقه أولاً!'
                : 'Spill! Added liquid with stopcock open — close it first!',
              'rose'
            );
            return {
              ...prev,
              stopcockSpilled: true,
              organicAddedMl: bottle === 'organic' ? Math.min(35, prev.organicAddedMl + 3) : prev.organicAddedMl,
            };
          }
          if (bottle === 'organic') {
            return { ...prev, organicAddedMl: Math.min(40, prev.organicAddedMl + 4) };
          }
          if (bottle === 'nahco3') {
            return { ...prev, nahco3AddedMl: Math.min(40, prev.nahco3AddedMl + 4) };
          }
          const nextBrine = Math.min(20, prev.brineAddedMl + 3);
          const clearEmulsion = nextBrine >= 5;
          if (prev.emulsionActive && clearEmulsion) {
            labAudio.playSuccess();
            onToast(
              isAr
                ? 'نجح المحلول الملحي المشبع في كسر المستحلب وفصل الطبقتين!'
                : 'Saturated brine broke the emulsion cleanly!',
              'emerald'
            );
          }
          return {
            ...prev,
            brineAddedMl: nextBrine,
            emulsionActive: clearEmulsion ? false : prev.emulsionActive,
          };
        });
      }, 160);
    },
    [isAr, onToast, setState]
  );

  const triggerShakePulse = useCallback(() => {
    setState((prev) => {
      if (!prev.stopperInserted || prev.organicAddedMl <= 0 || prev.nahco3AddedMl <= 0) {
        return prev;
      }
      const { nextState, didBlowout, emulsionJustFormed } = performSepFunnelShake(prev);
      if (didBlowout) {
        labAudio.playError();
        setBlowoutFlash(true);
        window.setTimeout(() => setBlowoutFlash(false), 900);
        onToast(
          isAr
            ? `انفلتت السدادة بسبب تراكم ضغط CO₂ بعد ${CO2_BLOWOUT_THRESHOLD} رجّات دون تنفيس!`
            : `Stopper blowout from unvented CO₂ after ${CO2_BLOWOUT_THRESHOLD} shakes!`,
          'rose'
        );
      } else if (emulsionJustFormed) {
        labAudio.playError();
        onToast(
          isAr
            ? 'تشكّل مستحلب ضبابي بين الطبقتين! اسحب زجاجة المحلول الملحي المشبع لكسره.'
            : 'Emulsion band formed! Pour saturated NaCl brine to break it.',
          'amber'
        );
      } else {
        labAudio.playClick();
      }
      return nextState;
    });
  }, [isAr, onToast, setState]);

  const scheduleDragVisual = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const kind = dragKindRef.current;
      const p = dragPosRef.current;
      if (!kind) return;

      if (kind === 'funnel_shake' && funnelGroupRef.current) {
        const dx = Math.max(-42, Math.min(42, p.x - shakeStartXRef.current));
        const angle = dx * 0.42;
        funnelGroupRef.current.setAttribute('transform', `rotate(${angle} 265 140) translate(${dx * 0.35}, 0)`);
        const dir = dx > 14 ? 1 : dx < -14 ? -1 : 0;
        if (dir !== 0 && dir !== shakeDirRef.current) {
          shakeDirRef.current = dir;
          shakeCrossCountRef.current += 1;
          if (shakeCrossCountRef.current >= 2) {
            shakeCrossCountRef.current = 0;
            triggerShakePulse();
          }
        }
        return;
      }

      if (ghostRef.current) {
        const overMouth = p.x > 215 && p.x < 318 && p.y > 16 && p.y < 108;
        const tilt =
          (kind === 'organic' || kind === 'nahco3' || kind === 'brine') && overMouth ? -58 : 0;
        ghostRef.current.setAttribute('transform', `translate(${p.x}, ${p.y}) rotate(${tilt})`);

        if (kind === 'organic' || kind === 'nahco3' || kind === 'brine') {
          if (overMouth) {
            beginPourOverMouth(kind);
          } else {
            stopPourTimer();
          }
        }
      }
    });
  }, [beginPourOverMouth, stopPourTimer, triggerShakePulse]);

  const finishDrag = useCallback(
    (clientX: number, clientY: number) => {
      const kind = dragKindRef.current;
      if (!kind) return;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      stopPourTimer();
      const p = clientToSvg(svgRef.current, clientX, clientY);

      if (kind === 'funnel_shake') {
        if (funnelGroupRef.current) {
          funnelGroupRef.current.setAttribute('transform', '');
        }
        // Single drag-shake stroke still counts if dragged far enough
        if (Math.abs(p.x - shakeStartXRef.current) > 26 && shakeCrossCountRef.current === 0) {
          triggerShakePulse();
        }
      } else if (kind === 'stopper') {
        const nearNeck = p.x > 220 && p.x < 310 && p.y > 18 && p.y < 102;
        if (nearNeck && !state.stopperInserted) {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, stopperInserted: true }));
          onToast(
            isAr
              ? 'تم إغلاق السدادة الزجاجية! اسحب القمع يميناً ويساراً للرجّ، ثم أدر الصنبور للتنفيس.'
              : 'Stopper seated! Drag the funnel side-to-side to shake, then turn stopcock to vent.',
            'emerald'
          );
        } else if (!nearNeck && state.stopperInserted) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, stopperInserted: false }));
          onToast(
            isAr ? 'أُزيلت السدادة الزجاجية — آمن الآن لتصريف الطبقة السفلى.' : 'Stopper removed — safe to drain bottom layer.',
            'sky'
          );
        }
      } else if (kind === 'waterdrop') {
        const nearNeck = p.x > 215 && p.x < 315 && p.y > 16 && p.y < 116;
        if (nearNeck && state.organicAddedMl > 0 && state.nahco3AddedMl > 0) {
          const sank = layerOrder.aqueous === 'bottom';
          setDropAnimY(88);
          window.setTimeout(() => setDropAnimY(sank ? 168 : 118), 80);
          window.setTimeout(() => setDropAnimY(null), 950);
          labAudio.playClick();
          setState((prev) => ({ ...prev, waterDropTestDone: true, waterDropSank: sank }));
          onToast(
            sank
              ? isAr
                ? 'اختبار قطرة الماء: غاصت القطرة للأسفل ← الطبقة المائية في الأسفل.'
                : 'Water drop test: sank down → aqueous layer is on the BOTTOM.'
              : isAr
                ? 'اختبار قطرة الماء: بقيت القطرة بالأعلى ← الطبقة المائية في الأعلى.'
                : 'Water drop test: stayed on top → aqueous layer is on the TOP.',
            'sky'
          );
        }
      }

      dragKindRef.current = null;
      setDraggingKind(null);
    },
    [isAr, layerOrder.aqueous, onToast, setState, state.nahco3AddedMl, state.organicAddedMl, state.stopperInserted, stopPourTimer, triggerShakePulse]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragKindRef.current) return;
      dragPosRef.current = clientToSvg(svgRef.current, e.clientX, e.clientY);
      scheduleDragVisual();
    };
    const onUp = (e: PointerEvent) => {
      if (!dragKindRef.current) return;
      finishDrag(e.clientX, e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [finishDrag, scheduleDragVisual]);

  const startDrag = (kind: SepDragKind, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const p = clientToSvg(svgRef.current, e.clientX, e.clientY);
    dragKindRef.current = kind;
    dragPosRef.current = p;
    if (kind === 'funnel_shake') {
      shakeStartXRef.current = p.x;
      shakeCrossCountRef.current = 0;
      shakeDirRef.current = 0;
    }
    setDraggingKind(kind);
    scheduleDragVisual();
  };

  // Click / drag stopcock cycle: closed -> vent (if gas pressure) or open (drain) -> closed
  const handleStopcockTurn = (target: 'vent' | 'open' | 'closed') => {
    if (target === 'vent') {
      stopDrainTimer();
      labAudio.playSuccess();
      setState((prev) => ventSepFunnel(prev));
      onToast(
        isAr ? 'تم تنفيس غاز CO₂ بأمان — الضغط الآن صفر!' : 'CO₂ vented safely — pressure reset to 0!',
        'emerald'
      );
      return;
    }
    if (target === 'closed') {
      stopDrainTimer();
      labAudio.playClick();
      setState((prev) => ({ ...prev, stopcockState: 'closed' }));
      return;
    }
    // target === 'open' -> drain bottom layer into flask currently under stem
    if (state.stopperInserted) {
      labAudio.playError();
      setState((prev) => ({ ...prev, vacuumErrorOccurred: true }));
      onToast(
        isAr
          ? 'انغلاق بالفراغ! اسحب السدادة الزجاجية العلوية أولاً قبل تصريف الطبقة السفلى.'
          : 'Vacuum lock! Remove the top glass stopper before draining.',
        'rose'
      );
      return;
    }
    if (totalVol <= 0) return;

    labAudio.playClick();
    setState((prev) => ({ ...prev, stopcockState: 'open' }));
    if (drainIntervalRef.current !== null) return;
    drainIntervalRef.current = window.setInterval(() => {
      setState((prev) => {
        if (prev.bottomLayerFullyDrained) {
          stopDrainTimer();
          return { ...prev, stopcockState: 'closed' };
        }
        const nextDrained = Math.min(40, prev.drainedBottomMl + 5);
        const done = nextDrained >= 40;
        if (done) {
          stopDrainTimer();
          const chosenPos: LayerPosition = 'bottom';
          const collectedAqueous = activeFlaskUnderStem === 'aqueous';
          const aqueousIsBottom = getLayerOrder(prev.caseConfig.solvent).aqueous === 'bottom';
          const wrongLayer =
            (collectedAqueous && !aqueousIsBottom) || (!collectedAqueous && aqueousIsBottom);
          labAudio.playSuccess();
          onToast(
            wrongLayer
              ? isAr
                ? 'تم التصريف! انتبه لاحقاً لأي طبقة تحتوي على البنزوات المائية.'
                : 'Drained! Double-check which layer holds aqueous benzoate.'
              : isAr
                ? 'تم فصل وتصريف الطبقة السفلى بنظافة!'
                : 'Bottom layer drained cleanly!',
            wrongLayer ? 'amber' : 'emerald'
          );
          return {
            ...prev,
            drainedBottomMl: nextDrained,
            bottomLayerFullyDrained: true,
            stopcockState: 'closed',
            collectedLayerChoice: chosenPos,
            wrongLayerCollected: prev.wrongLayerCollected || wrongLayer,
            extractionCompleted: true,
          };
        }
        return { ...prev, drainedBottomMl: nextDrained };
      });
    }, 180);
  };

  return (
    <div className="rounded-2xl border border-slate-300 bg-white overflow-hidden shadow-sm">
      <svg
        ref={svgRef}
        viewBox="0 0 600 356"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full block select-none bg-slate-100 ${draggingKind ? 'touch-none' : 'touch-pan-y'}`}
        role="img"
        aria-label={isAr ? 'قمع الفصل للاستخلاص السائل-السائل' : 'Separatory funnel liquid-liquid extraction workbench'}
      >
        <defs>
          <linearGradient id="sepBgGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="78%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id="sepGlassShade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.45" />
            <stop offset="26%" stopColor="#ffffff" stopOpacity="0.86" />
            <stop offset="68%" stopColor="#e0f2fe" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#475569" stopOpacity="0.48" />
          </linearGradient>
          <clipPath id="pearFunnelClip">
            <path d="M 248 88 L 282 88 L 284 106 C 320 132 320 176 280 206 L 273 218 L 257 218 L 250 206 C 210 176 210 132 246 106 Z" />
          </clipPath>
        </defs>

        {/* Background & Grounded Bench */}
        <rect x="0" y="0" width="600" height="292" fill="url(#sepBgGrad)" />
        <rect x="0" y="292" width="600" height="64" fill="#1e293b" />
        <line x1="0" y1="292" x2="600" y2="292" stroke="#64748b" strokeWidth="2" />

        {/* Retort Ring Stand */}
        <rect x="148" y="284" width="170" height="10" rx="3" fill="#0f172a" stroke="#475569" strokeWidth="1" />
        <rect x="166" y="34" width="8" height="252" rx="3" fill="#475569" />
        <rect x="166" y="160" width="90" height="7" rx="2" fill="#334155" />

        {/* Analog CO₂ Pressure Gauge (Top-Left, Arabic Localized) */}
        <g transform="translate(78, 86)">
          <rect x="-56" y="-58" width="112" height="118" rx="14" fill="#0f172a" stroke="#334155" strokeWidth="2" />
          <text x="0" y="-38" fontSize="9.5" fontWeight="800" fill="#cbd5e1" textAnchor="middle">
            {isAr ? (
              <>
                مقياس ضغط <tspan direction="ltr">CO₂</tspan>
              </>
            ) : (
              <tspan direction="ltr">CO₂ Gauge</tspan>
            )}
          </text>
          <circle cx="0" cy="4" r="30" fill="#1e293b" stroke={state.co2PressurePct >= 66 ? '#ef4444' : '#38bdf8'} strokeWidth="2.5" />
          <line x1="0" y1="4" x2="0" y2="-19" stroke={state.co2PressurePct >= 66 ? '#ef4444' : '#fbbf24'} strokeWidth="3" strokeLinecap="round" transform={`rotate(${pressureAngle} 0 4)`} />
          <circle cx="0" cy="4" r="3.5" fill="#f8fafc" />
          <text x="0" y="49" fontSize="9.5" fontWeight="800" fill={state.co2PressurePct >= 66 ? '#fca5a5' : '#94a3b8'} textAnchor="middle">
            {state.co2PressurePct > 0
              ? `${Math.min(100, state.co2PressurePct)}%`
              : isAr
                ? 'مغلق'
                : 'Closed'}
          </text>
        </g>

        {/* Funnel Contents Summary Card (Bottom-Left, Arabic + isolated LTR mL) */}
        <g transform="translate(20, 162)">
          <rect x="0" y="0" width="122" height="116" rx="12" fill="#0f172a" fillOpacity="0.9" stroke="#334155" strokeWidth="1.5" />
          <text x="61" y="20" fontSize="9.8" fontWeight="800" fill="#f8fafc" textAnchor="middle">
            {isAr ? 'محتويات القمع' : 'Funnel Contents'}
          </text>
          <line x1="12" y1="28" x2="110" y2="28" stroke="#334155" strokeWidth="1" />
          <text x="12" y="46" fontSize="9" fontWeight="700" fill="#fde68a">
            {isAr ? 'العضوي:' : 'Organic:'}
          </text>
          <text x="110" y="46" fontSize="9.2" fontWeight="800" fill="#ffffff" textAnchor="end" direction="ltr">
            {`${state.organicAddedMl} mL`}
          </text>

          <text x="12" y="65" fontSize="9" fontWeight="700" fill="#7dd3fc">
            <tspan direction="ltr">NaHCO₃:</tspan>
          </text>
          <text x="110" y="65" fontSize="9.2" fontWeight="800" fill="#ffffff" textAnchor="end" direction="ltr">
            {`${state.nahco3AddedMl} mL`}
          </text>

          <text x="12" y="84" fontSize="9" fontWeight="700" fill="#a7f3d0">
            {isAr ? 'الملحي:' : 'Brine:'}
          </text>
          <text x="110" y="84" fontSize="9.2" fontWeight="800" fill="#ffffff" textAnchor="end" direction="ltr">
            {`${state.brineAddedMl} mL`}
          </text>

          <text x="12" y="103" fontSize="9" fontWeight="700" fill="#cbd5e1">
            {isAr ? 'الرجّات:' : 'Shakes:'}
          </text>
          <text x="110" y="103" fontSize="9.2" fontWeight="800" fill="#fbbf24" textAnchor="end" direction="ltr">
            {`${state.totalShakes}`}
          </text>
        </g>

        {/* Pear-Shaped Separatory Funnel Group (drag directly to shake!) */}
        <g
          ref={funnelGroupRef}
          onPointerDown={(e) => {
            if (state.stopperInserted && state.organicAddedMl > 0 && state.nahco3AddedMl > 0) {
              startDrag('funnel_shake', e);
            }
          }}
          className={
            state.stopperInserted && state.organicAddedMl > 0 && state.nahco3AddedMl > 0
              ? 'cursor-grab active:cursor-grabbing'
              : ''
          }
          style={{ touchAction: 'none' }}
          data-testid="sep-funnel-body"
        >
          {/* Liquid Layers inside Funnel */}
          {visualFillPx > 0 && (
            <g clipPath="url(#pearFunnelClip)">
              {/* Bottom layer */}
              <rect
                x="208"
                y={216 - visualFillPx * 0.54}
                width="116"
                height={visualFillPx * 0.56}
                fill={bottomColor}
                fillOpacity="0.82"
              />
              {/* Top layer (disappears after draining bottom? keep top layer above!) */}
              {!state.bottomLayerFullyDrained ? (
                <rect
                  x="208"
                  y={216 - visualFillPx}
                  width="116"
                  height={visualFillPx * 0.46}
                  fill={topColor}
                  fillOpacity="0.82"
                />
              ) : (
                <rect
                  x="208"
                  y={216 - visualFillPx * 0.9}
                  width="116"
                  height={visualFillPx * 0.42}
                  fill={topColor}
                  fillOpacity="0.82"
                />
              )}
              {/* Phase boundary meniscus */}
              {!state.bottomLayerFullyDrained && (
                <line
                  x1="212"
                  y1={216 - visualFillPx * 0.54}
                  x2="318"
                  y2={216 - visualFillPx * 0.54}
                  stroke="#0f172a"
                  strokeOpacity="0.32"
                  strokeWidth="1.5"
                />
              )}
              {/* Cloudy emulsion band */}
              {state.emulsionActive && (
                <rect
                  x="208"
                  y={216 - visualFillPx * 0.54 - 8}
                  width="116"
                  height="16"
                  fill="#f8fafc"
                  fillOpacity="0.78"
                />
              )}
              {/* Water drop test animation */}
              {dropAnimY !== null && (
                <circle cx="265" cy={dropAnimY} r="4.5" fill="#0284c7" stroke="#ffffff" strokeWidth="1" />
              )}
            </g>
          )}

          {/* Glass Silhouette & Specular Reflections */}
          <path
            d="M 248 88 L 282 88 L 284 106 C 320 132 320 176 280 206 L 273 218 L 257 218 L 250 206 C 210 176 210 132 246 106 Z"
            fill="url(#sepGlassShade)"
            stroke="#334155"
            strokeWidth="2.2"
          />
          <path d="M 232 132 Q 222 154 236 184" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
          {/* Neck rim */}
          <ellipse cx="265" cy="88" rx="18" ry="4.5" fill="#e2e8f0" stroke="#334155" strokeWidth="1.8" />
          {/* Funnel stem */}
          <rect x="260" y="218" width="10" height="38" fill="url(#sepGlassShade)" stroke="#334155" strokeWidth="1.6" />

          {/* Training-only Layer Density Hint (HIDDEN in Exam Mode!) */}
          {state.mode === 'training' && totalVol > 10 && !state.bottomLayerFullyDrained && (
            <g pointerEvents="none">
              <text x="318" y="150" fontSize="8.5" fontWeight="800" fill="#1e293b">
                {layerOrder.organic === 'top' ? (
                  <tspan direction="ltr">{`${solventFormula} (${getSolventDensity(state.caseConfig.solvent).toFixed(2)})`}</tspan>
                ) : (
                  isAr ? 'طبقة مائية (بنزوات)' : 'Aqueous'
                )}
              </text>
              <text x="318" y="188" fontSize="8.5" fontWeight="800" fill="#0369a1">
                {layerOrder.organic === 'bottom' ? (
                  <tspan direction="ltr">{`${solventFormula} (${getSolventDensity(state.caseConfig.solvent).toFixed(2)})`}</tspan>
                ) : (
                  isAr ? 'طبقة مائية (بنزوات)' : 'Aqueous'
                )}
              </text>
            </g>
          )}

          {/* Seated Glass Stopper (drag away to remove before draining!) */}
          {state.stopperInserted && (
            <g
              onPointerDown={(e) => startDrag('stopper', e)}
              className="cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
            >
              <rect x="245" y="54" width="40" height="36" fill="transparent" />
              <path d="M 251 86 L 279 86 L 276 74 L 254 74 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.5" />
              <circle cx="265" cy="68" r="10" fill="#e2e8f0" stroke="#334155" strokeWidth="1.6" />
            </g>
          )}

          {/* Blowout puff visual */}
          {blowoutFlash && (
            <g pointerEvents="none">
              <circle cx="265" cy="54" r="24" fill="#fca5a5" fillOpacity="0.65" />
              <text x="265" y="57" fontSize="11" fontWeight="900" fill="#7f1d1d" textAnchor="middle" direction="ltr">
                CO₂!
              </text>
            </g>
          )}

          {/* Active drop zone cue around mouth */}
          {showTrainingCues && (totalVol < 10 || !state.stopperInserted) && (
            <ellipse cx="265" cy="84" rx="28" ry="12" fill="none" stroke="#0284c7" strokeWidth="2" strokeDasharray="4 3" />
          )}
        </g>

        {/* Stopcock Valve Handle (Direct Rotate/Tap Controls right on the stem!) */}
        <g transform="translate(265, 232)">
          {/* PTFE Barrel */}
          <rect x="-14" y="-6" width="28" height="12" rx="4" fill="#e2e8f0" stroke="#334155" strokeWidth="1.6" />
          {/* Rotating handle */}
          <rect
            x="-22"
            y="-3"
            width="44"
            height="6"
            rx="3"
            fill={state.stopcockState === 'open' ? '#ef4444' : state.stopcockState === 'vent' ? '#10b981' : '#0284c7'}
            transform={state.stopcockState === 'open' ? 'rotate(90)' : state.stopcockState === 'vent' ? 'rotate(-35)' : ''}
          />
          {/* Draining liquid stream */}
          {state.stopcockState === 'open' && (
            <line x1="0" y1="24" x2="0" y2="54" stroke={bottomColor} strokeWidth="4.5" strokeLinecap="round" />
          )}
          {/* Compact direct valve pills hugging the stopcock */}
          <g
            transform="translate(-96, -12)"
            onClick={() => handleStopcockTurn('vent')}
            className="cursor-pointer"
            data-testid="sep-stopcock-vent"
          >
            <rect x="0" y="0" width="76" height="24" rx="7" fill={state.co2PressurePct > 0 ? '#059669' : '#1e293b'} stroke="#a7f3d0" strokeWidth="1.2" />
            <text x="38" y="15.5" fontSize="8.8" fontWeight="800" fill="#ffffff" textAnchor="middle">
              {isAr ? (
                <>
                  تنفيس <tspan direction="ltr">CO₂</tspan>
                </>
              ) : (
                <tspan direction="ltr">Vent CO₂</tspan>
              )}
            </text>
          </g>
          <g
            transform="translate(22, -12)"
            onClick={() => handleStopcockTurn(state.stopcockState === 'open' ? 'closed' : 'open')}
            className="cursor-pointer"
            data-testid="sep-stopcock-drain"
          >
            <rect x="0" y="0" width="112" height="24" rx="7" fill={state.stopcockState === 'open' ? '#dc2626' : '#0284c7'} stroke="#e0f2fe" strokeWidth="1.2" />
            <text x="56" y="15.5" fontSize="8.6" fontWeight="800" fill="#ffffff" textAnchor="middle">
              {state.stopcockState === 'open'
                ? isAr
                  ? 'إغلاق الصنبور'
                  : 'Close Stopcock'
                : isAr
                  ? 'تصريف الطبقة السفلى'
                  : 'Drain Bottom Layer'}
            </text>
          </g>
        </g>

        {/* Two Labeled Receiving Flasks (Tap to slide under stem!) */}
        {([
          { id: 'aqueous' as const, labelAr: 'الطور المائي', labelEn: 'Aqueous', color: '#7dd3fc', offset: -64 },
          { id: 'organic' as const, labelAr: 'الطور العضوي', labelEn: 'Organic', color: '#fde68a', offset: 64 },
        ]).map((flask) => {
          const under = activeFlaskUnderStem === flask.id;
          const fx = under ? 265 : 265 + flask.offset;
          return (
            <g
              key={flask.id}
              transform={`translate(${fx}, 306)`}
              onClick={() => {
                labAudio.playClick();
                setActiveFlaskUnderStem(flask.id);
              }}
              className="cursor-pointer"
              data-testid={`sep-flask-${flask.id}`}
            >
              <path
                d="M -7 -30 L 7 -30 L 7 -18 L 22 6 Q 24 10 18 10 L -18 10 Q -24 10 -22 6 L -7 -18 Z"
                fill="url(#sepGlassShade)"
                stroke={under ? '#38bdf8' : '#94a3b8'}
                strokeWidth={under ? 2.4 : 1.4}
              />
              {state.bottomLayerFullyDrained && under && (
                <path d="M -14 -4 L 14 -4 L 19 8 L -19 8 Z" fill={bottomColor} fillOpacity="0.82" />
              )}
              <text x="0" y="25" fontSize="9.4" fontWeight="800" fill={under ? '#38bdf8' : '#e2e8f0'} textAnchor="middle">
                {isAr ? flask.labelAr : flask.labelEn}
              </text>
            </g>
          );
        })}

        {/* Active Pouring Stream while bottle tilted over funnel mouth */}
        {pouringNow && (
          <line
            x1="265"
            y1="62"
            x2="265"
            y2="160"
            stroke={pouringNow === 'organic' ? '#fbbf24' : pouringNow === 'nahco3' ? '#38bdf8' : '#6ee7b7'}
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}

        {/* Right Bench Shelf: Pure Drag-and-Hold Tilt-and-Pour Reagent Bottles + Stopper */}
        <g transform="translate(432, 34)">
          <rect x="0" y="0" width="152" height="248" rx="14" fill="#0f172a" fillOpacity="0.9" stroke="#334155" strokeWidth="1.5" />
          <text x="76" y="21" fontSize="9.8" fontWeight="800" fill="#f8fafc" textAnchor="middle">
            {isAr ? 'اسحب الكواشف للقمع' : 'Drag Reagents to Funnel'}
          </text>

          {/* 1. Organic Feed Bottle */}
          <g
            transform="translate(76, 62)"
            onPointerDown={(e) => startDrag('organic', e)}
            className="cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            data-testid="sep-bottle-organic"
          >
            <rect x="-60" y="-22" width="120" height="44" rx="10" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.6" />
            <rect x="-46" y="-12" width="18" height="24" rx="4" fill="#fde68a" stroke="#b45309" strokeWidth="1" />
            <text x="12" y="-3" fontSize="9.5" fontWeight="800" fill="#fde68a" textAnchor="middle" direction="ltr">
              {solventFormula}
            </text>
            <text x="12" y="12" fontSize="8.2" fontWeight="700" fill="#cbd5e1" textAnchor="middle">
              {isAr ? 'اسحب وأمسك للسكب' : 'Hold over mouth'}
            </text>
          </g>

          {/* 2. 5.0% w/v NaHCO3 Bottle */}
          <g
            transform="translate(76, 114)"
            onPointerDown={(e) => startDrag('nahco3', e)}
            className="cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            data-testid="sep-bottle-nahco3"
          >
            <rect x="-60" y="-22" width="120" height="44" rx="10" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.6" />
            <rect x="-46" y="-12" width="18" height="24" rx="4" fill="#bae6fd" stroke="#0284c7" strokeWidth="1" />
            <text x="12" y="-3" fontSize="9" fontWeight="800" fill="#bae6fd" textAnchor="middle" direction="ltr">
              5.0% w/v NaHCO₃
            </text>
            <text x="12" y="12" fontSize="8.2" fontWeight="700" fill="#cbd5e1" textAnchor="middle">
              {isAr ? 'اسحب وأمسك للسكب' : 'Hold over mouth'}
            </text>
          </g>

          {/* 3. Saturated Brine Bottle */}
          <g
            transform="translate(76, 166)"
            onPointerDown={(e) => startDrag('brine', e)}
            className="cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            data-testid="sep-bottle-brine"
          >
            <rect x="-60" y="-22" width="120" height="44" rx="10" fill={state.emulsionActive ? '#064e3b' : '#1e293b'} stroke="#34d399" strokeWidth={state.emulsionActive ? 2.6 : 1.6} />
            <rect x="-46" y="-12" width="18" height="24" rx="4" fill="#a7f3d0" stroke="#059669" strokeWidth="1" />
            <text x="12" y="-3" fontSize="9" fontWeight="800" fill="#a7f3d0" textAnchor="middle">
              {isAr ? 'محلول ملحي مشبع' : 'Sat. Brine'}
            </text>
            <text x="12" y="12" fontSize="8.2" fontWeight="700" fill="#cbd5e1" textAnchor="middle">
              {isAr ? 'كسر المستحلب' : 'Break emulsion'}
            </text>
          </g>

          {/* 4. Water Drop Test + Glass Stopper Row */}
          <g
            transform="translate(42, 218)"
            onPointerDown={(e) => startDrag('waterdrop', e)}
            className="cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            data-testid="sep-water-dropper"
          >
            <rect x="-32" y="-20" width="64" height="40" rx="9" fill="#1e293b" stroke="#60a5fa" strokeWidth="1.4" />
            <circle cx="0" cy="-6" r="5" fill="#38bdf8" />
            <text x="0" y="12" fontSize="8.2" fontWeight="800" fill="#e0f2fe" textAnchor="middle">
              {isAr ? 'قطرة ماء' : 'H₂O Drop'}
            </text>
          </g>

          <g
            transform="translate(110, 218)"
            onPointerDown={(e) => {
              if (!state.stopperInserted) startDrag('stopper', e);
            }}
            className={state.stopperInserted ? 'opacity-35' : 'cursor-grab active:cursor-grabbing'}
            style={{ touchAction: 'none' }}
            data-testid="sep-stopper-source"
          >
            <rect x="-32" y="-20" width="64" height="40" rx="9" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.4" />
            <circle cx="0" cy="-7" r="6" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
            <text x="0" y="12" fontSize="8.2" fontWeight="800" fill="#f8fafc" textAnchor="middle">
              {state.stopperInserted ? (isAr ? 'مغلق ✓' : 'On ✓') : isAr ? 'سدادة' : 'Stopper'}
            </text>
          </g>
        </g>

        {/* Silky 60fps Dragged Ghost (zero filter for mobile speed!) */}
        {draggingKind && draggingKind !== 'funnel_shake' && (
          <g ref={ghostRef} pointerEvents="none">
            {draggingKind === 'stopper' ? (
              <g>
                <path d="M -12 8 L 12 8 L 9 -3 L -9 -3 Z" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.4" />
                <circle cx="0" cy="-10" r="9" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.4" />
              </g>
            ) : draggingKind === 'waterdrop' ? (
              <path d="M 0 -14 C 8 -2 9 8 0 12 C -9 8 -8 -2 0 -14 Z" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.5" />
            ) : (
              <g>
                <rect x="-14" y="-22" width="28" height="40" rx="6" fill={draggingKind === 'organic' ? '#fde68a' : draggingKind === 'nahco3' ? '#bae6fd' : '#a7f3d0'} stroke="#0f172a" strokeWidth="1.8" />
                <rect x="-6" y="-32" width="12" height="11" rx="2" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.5" />
              </g>
            )}
          </g>
        )}
      </svg>

      {/* Brief calm helper line (ZERO flat action buttons!) */}
      <div className="bg-slate-50 border-t border-slate-200 px-3 py-2 text-[11.5px] font-bold text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span>
          {isAr
            ? 'اسحب الزجاجات فوق الفوهة للسكب، ضع السدادة واسحب القمع للرجّ، ثم نفّس CO₂ وأزل السدادة قبل التصريف.'
            : 'Drag bottles over the mouth to pour, insert stopper & drag funnel to shake, vent CO₂, and uncap before draining.'}
        </span>
        {state.extractionCompleted && (
          <span className="text-emerald-700 font-extrabold">
            {isAr ? 'تم الفصل ✓ — تابع للمرحلة 4' : 'Separated ✓ — Go to Stage 4'}
          </span>
        )}
      </div>
    </div>
  );
};

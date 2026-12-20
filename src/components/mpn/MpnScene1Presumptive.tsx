import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { Language } from '../../types/lab';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint as mapClientToSvg } from '../../utils/kineticPointer';
import {
  MPN_TRACKS,
  MpnState,
  areAllLstTubesInoculated,
  getLoadedSetIndex,
  isMpnScene1Complete,
} from '../../engine/mpnEngine';
import { MpnDurhamTubeSvg } from './MpnDurhamTubeSvg';

interface MpnScene1PresumptiveProps {
  lang: Language;
  state: MpnState;
  onExpelBubble: (tubeId: string) => void;
  onAttachTip: () => void;
  onAspirateSource: (setIndex: 0 | 1 | 2) => void;
  onDispenseTube: (tubeId: string) => void;
  onEjectTip: () => void;
  onIncubateRack: () => void;
  onAdvanceToScene2: () => void;
}

type S1DragTarget = 'pipette' | 'rack' | 'bubble_tube' | null;

type HoldTarget = { tubeId: string; cx: number; cy: number } | null;

const DESKTOP_VB = { w: 840, h: 420 };
const DISPENSE_HOLD_MS = 380;
const BUBBLE_SWIPE_DOWN_THRESHOLD = 20;

export const MpnScene1Presumptive: React.FC<MpnScene1PresumptiveProps> = ({
  lang,
  state,
  onExpelBubble,
  onAttachTip,
  onAspirateSource,
  onDispenseTube,
  onEjectTip,
  onIncubateRack,
  onAdvanceToScene2,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const track = MPN_TRACKS[state.trackId];

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.w;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.h;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<S1DragTarget>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [bubbleSwipeDy, setBubbleSwipeDy] = useState(0);
  const [holdTarget, setHoldTarget] = useState<HoldTarget>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [incubatingPct, setIncubatingPct] = useState<number | null>(null);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const holdStartMsRef = useRef<number | null>(null);
  const holdFiredRef = useRef(false);
  const holdTargetRef = useRef<HoldTarget>(null);

  const allInoculated = areAllLstTubesInoculated(state);
  const canDragRack = allInoculated && state.pipetteState === 'none' && !state.lstIncubated;
  const sceneComplete = isMpnScene1Complete(state);
  const loadedSet = getLoadedSetIndex(state.pipetteState);
  const bubbleTube = state.tubes.find((t) => t.hasPreExistingBubble && !t.bubbleExpelled);

  const layout = useMemo(() => {
    if (isPortrait) {
      // 0 0 420 560: Top zone (~58%) = 3..322; Bottom tray (~42%) = 326..556
      const tubePositions: Record<string, { x: number; y: number }> = {};
      const setCentersX = [74, 210, 346];
      for (const sIdx of [0, 1, 2] as const) {
        for (const rIdx of [0, 1, 2] as const) {
          tubePositions[`s${sIdx}-r${rIdx}`] = {
            x: setCentersX[sIdx] + (rIdx - 1) * 34,
            y: 120,
          };
        }
      }
      return {
        trayTop: 326,
        setCentersX,
        tubeScale: 0.94,
        tubePositions,
        rackCenter: { x: 210, y: 120 },
        incubator: { x: 210, y: 256, w: 356, h: 52 },
        // Bottom tray: Row 1 = 3 source vials; Row 2 = Tip Box, Pipette, Eject Bin
        sources: [
          { x: 76, y: 382 },
          { x: 210, y: 382 },
          { x: 344, y: 382 },
        ],
        tipBox: { x: 76, y: 492 },
        pipette: { x: 210, y: 492 },
        ejectBin: { x: 344, y: 492 },
      };
    }

    // Desktop 0 0 840 420
    const tubePositions: Record<string, { x: number; y: number }> = {};
    const setCentersX = [132, 316, 500];
    for (const sIdx of [0, 1, 2] as const) {
      for (const rIdx of [0, 1, 2] as const) {
        tubePositions[`s${sIdx}-r${rIdx}`] = {
          x: setCentersX[sIdx] + (rIdx - 1) * 44,
          y: 146,
        };
      }
    }
    return {
      trayTop: 262,
      setCentersX,
      tubeScale: 1.06,
      tubePositions,
      rackCenter: { x: 316, y: 146 },
      incubator: { x: 712, y: 136, w: 186, h: 170 },
      sources: [
        { x: 244, y: 338 },
        { x: 368, y: 338 },
        { x: 492, y: 338 },
      ],
      tipBox: { x: 102, y: 338 },
      pipette: { x: 618, y: 338 },
      ejectBin: { x: 742, y: 338 },
    };
  }, [isPortrait]);

  const clientToSvgPoint = (clientX: number, clientY: number, pointerType: string) =>
    mapClientToSvg(svgRef.current, clientX, clientY, pointerType, vbW, vbH);

  // Accelerated 24-48h 35°C incubation animation
  useEffect(() => {
    if (incubatingPct === null) return;
    if (incubatingPct >= 100) {
      onIncubateRack();
      const t = window.setTimeout(() => setIncubatingPct(null), 180);
      return () => window.clearTimeout(t);
    }
    const timer = window.setTimeout(() => {
      setIncubatingPct((p) => (p === null ? null : Math.min(100, p + 12)));
    }, 95);
    return () => window.clearTimeout(timer);
  }, [incubatingPct, onIncubateRack]);

  // Press-hold timer loop for dispensing smoothly into tubes
  useEffect(() => {
    if (!holdTarget || dragging !== 'pipette') {
      setHoldProgress(0);
      holdStartMsRef.current = null;
      holdFiredRef.current = false;
      return;
    }

    holdStartMsRef.current = performance.now();
    holdFiredRef.current = false;
    let rafId = 0;

    const tick = (now: number) => {
      if (!holdStartMsRef.current || holdFiredRef.current) return;
      const pct = Math.min(1, (now - holdStartMsRef.current) / DISPENSE_HOLD_MS);
      setHoldProgress(pct);
      if (pct >= 1) {
        holdFiredRef.current = true;
        const target = holdTargetRef.current;
        if (target) {
          onDispenseTube(target.tubeId);
        }
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [holdTarget, dragging, onDispenseTube]);

  const updateHoldTarget = (next: HoldTarget) => {
    const prev = holdTargetRef.current;
    if (prev?.tubeId !== next?.tubeId) {
      holdTargetRef.current = next;
      setHoldTarget(next);
    }
  };

  const findTubeNear = (x: number, y: number, radius: number) => {
    let best: { tubeId: string; cx: number; cy: number; dist: number } | null = null;
    for (const tube of state.tubes) {
      const pos = layout.tubePositions[tube.id];
      const d = Math.hypot(x - pos.x, y - (pos.y - 26));
      if (d <= radius && (!best || d < best.dist)) {
        best = { tubeId: tube.id, cx: pos.x, cy: pos.y - 34, dist: d };
      }
    }
    return best;
  };

  const startDrag = (target: S1DragTarget, e: React.PointerEvent<SVGGElement>) => {
    if (!target || incubatingPct !== null) return;
    if (target === 'rack' && !canDragRack) return;
    if (target === 'bubble_tube' && !bubbleTube) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);
    setDragging(target);
    setDragPos(pt);
    setBubbleSwipeDy(0);
    dragStartRef.current = pt;
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'bubble_tube' && bubbleTube) {
      const start = dragStartRef.current;
      if (start) {
        const dy = Math.max(-8, Math.min(34, pt.y - start.y));
        setBubbleSwipeDy(dy);
        if (dy >= BUBBLE_SWIPE_DOWN_THRESHOLD) {
          onExpelBubble(bubbleTube.id);
          setDragging(null);
          setDragPos(null);
          setBubbleSwipeDy(0);
          dragStartRef.current = null;
        }
      }
      return;
    }

    if (dragging === 'rack') {
      setDragPos(pt);
      return;
    }

    if (dragging === 'pipette') {
      setDragPos(pt);
      const tipX = pt.x - 13;
      const tipY = pt.y + 24;

      // Instant sterile tip snap on Tip Box contact
      if (
        state.pipetteState === 'none' &&
        Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 42
      ) {
        onAttachTip();
        return;
      }

      // Instant aspirate when dipping clean tip into a dilution source
      if (state.pipetteState === 'clean') {
        for (const sIdx of [0, 1, 2] as const) {
          const src = layout.sources[sIdx];
          if (Math.hypot(tipX - src.x, tipY - src.y) < 38) {
            onAspirateSource(sIdx);
            return;
          }
        }
      }

      // Press-hold dwell detection over uninoculated tube matching loadedSet
      if (loadedSet !== null) {
        const hit = findTubeNear(tipX, tipY, isPortrait ? 24 : 28);
        if (hit) {
          const tube = state.tubes.find((t) => t.id === hit.tubeId);
          if (tube && !tube.inoculated && tube.setIndex === loadedSet) {
            updateHoldTarget({ tubeId: hit.tubeId, cx: hit.cx, cy: hit.cy });
            return;
          }
        }
      }
      updateHoldTarget(null);
    }
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    updateHoldTarget(null);
    setDragging(null);
    setDragPos(null);
    setBubbleSwipeDy(0);
    dragStartRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    const pt = dragPos ?? clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'bubble_tube' && bubbleTube) {
      // Also allow a quick downward tap on the bubble tube to expel cleanly on mobile touch
      const start = dragStartRef.current;
      if (start && Math.hypot(pt.x - start.x, pt.y - start.y) < 14) {
        onExpelBubble(bubbleTube.id);
      }
    } else if (dragging === 'rack') {
      const inc = layout.incubator;
      const inInc =
        Math.abs(pt.x - inc.x) <= inc.w * 0.62 &&
        Math.abs(pt.y - inc.y) <= inc.h * 0.72;
      if (inInc && canDragRack) {
        setIncubatingPct(10);
      }
    } else if (dragging === 'pipette') {
      const tipX = pt.x - 13;
      const tipY = pt.y + 24;

      if (Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 46) {
        onAttachTip();
      } else if (Math.hypot(tipX - layout.ejectBin.x, tipY - layout.ejectBin.y) < 50) {
        onEjectTip();
      } else if (!holdFiredRef.current) {
        // Check sources (for mistake detection on tip reuse)
        let handledSource = false;
        for (const sIdx of [0, 1, 2] as const) {
          const src = layout.sources[sIdx];
          if (Math.hypot(tipX - src.x, tipY - src.y) < 42) {
            onAspirateSource(sIdx);
            handledSource = true;
            break;
          }
        }
        if (!handledSource) {
          const hit = findTubeNear(tipX, tipY, isPortrait ? 28 : 34);
          if (hit) {
            onDispenseTube(hit.tubeId);
          }
        }
      }
    }

    updateHoldTarget(null);
    setDragging(null);
    setDragPos(null);
    setBubbleSwipeDy(0);
    dragStartRef.current = null;
  };

  const guidanceText = useMemo(() => {
    if (incubatingPct !== null) {
      return isAr
        ? `جارٍ التحضين في الحاضنة 35 °C لمدة 24–48 ساعة (${incubatingPct}%)...`
        : `Incubating 3×3 LST rack at 35 °C for 24–48 h (${incubatingPct}%)...`;
    }
    if (sceneComplete) {
      return isAr
        ? 'اكتمل تحضين الاختبار الاحتمالي LST (35 °C) ✓ — انتقل لفحص الغاز والتأكيد في BGLB 2%'
        : 'Presumptive LST incubation complete (35 °C, 24–48 h) ✓ — proceed to Durham Gas Inspection & BGLB 2%';
    }
    if (bubbleTube) {
      return isAr
        ? 'فحص ما قبل التلقيح: اسحب الأنبوب ذي الفقاعة الحمراء للأسفل (أو انقره) لطرد فقاعة الهواء العالقة داخل أنبوب درهام أولاً'
        : 'SOP Pre-Check: Swipe/tap the highlighted tube downward to expel the pre-existing trapped air bubble from its Durham tube first';
    }
    if (canDragRack) {
      return isAr
        ? 'تم تلقيح الأنابيب التسعة (3×3) ✓ — أمسك حامل الأنابيب واسحبه داخل حاضنة 35 °C'
        : 'All 9 LST tubes inoculated (3×3) ✓ — grab the 3×3 rack and drag it into the 35 °C Incubator';
    }
    if (
      state.pipetteState === 'used_s0' ||
      state.pipetteState === 'used_s1' ||
      state.pipetteState === 'used_s2'
    ) {
      return isAr
        ? 'اكتملت 3 مكررات لهذه المجموعة ✓ — اسحب الماصة إلى سلة الأقماع لتفريغ القمع قبل التخفيف التالي'
        : '3 replicates inoculated ✓ — drag the pipette to the Tip Eject Bin before switching dilution sets';
    }
    if (state.pipetteState === 'none') {
      return isAr
        ? 'اسحب الماصة المعقّمة إلى صندوق الأقماع لتركيب قمع جديد معقّم'
        : 'Drag the micropipette onto the Sterile Tip Box to mount a fresh sterile tip';
    }
    if (state.pipetteState === 'clean') {
      const nextSet = ([0, 1, 2] as const).find(
        (idx) => !state.tubes.filter((t) => t.setIndex === idx).every((t) => t.inoculated)
      );
      const spec = track.sets[nextSet ?? 0];
      return isAr
        ? `اسحب الماصة إلى مصدر العينة (\u2066${spec.shortLabel}\u2069) لسحب اللقاح`
        : `Dip the sterile pipette into the ${spec.shortLabel} source vial to aspirate inoculum`;
    }
    const activeSpec = track.sets[loadedSet ?? 0];
    return isAr
      ? `مرّر الماصة فوق أنابيب مجموعة \u2066${activeSpec.volumeLabel}\u2069 الثلاثة وثبّت إصبعك للتلقيح`
      : `Hold the pipette over each of the 3 replicate tubes in ${activeSpec.volumeLabel} to dispense`;
  }, [incubatingPct, sceneComplete, bubbleTube, canDragRack, state, track, loadedSet, isAr]);

  const pipettePos = dragging === 'pipette' && dragPos ? dragPos : layout.pipette;
  const rackOffset =
    dragging === 'rack' && dragPos
      ? { x: dragPos.x - layout.rackCenter.x, y: dragPos.y - layout.rackCenter.y }
      : { x: 0, y: 0 };

  const tipLiquidColor =
    loadedSet === 0
      ? track.sets[0].accentHex
      : loadedSet === 1
      ? track.sets[1].accentHex
      : loadedSet === 2
      ? track.sets[2].accentHex
      : '#38bdf8';

  const inoculatedCount = state.tubes.filter((t) => t.inoculated).length;

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Live Guidance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              sceneComplete
                ? 'bg-emerald-500'
                : bubbleTube
                ? 'bg-rose-500'
                : canDragRack
                ? 'bg-amber-500'
                : 'bg-sky-500'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-2 leading-snug">
            {guidanceText}
          </p>
        </div>

        {sceneComplete && (
          <button
            type="button"
            data-testid="mpn-next-scene2"
            onClick={onAdvanceToScene2}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'التالي: فحص الغاز والتأكيد BGLB ←' : 'Next: Gas Inspection & BGLB 2% →'}
          </button>
        )}
      </div>

      {/* Tactile SVG Lab Bench */}
      <div className="flex-1 min-h-0 relative rounded-2xl sm:border sm:border-slate-200 bg-transparent sm:bg-slate-50 overflow-hidden sm:shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full touch-none select-none"
          data-testid="mpn-scene1-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={() => cancelPointer()}
        >
          <defs>
            <linearGradient id="mpnBenchGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="mpnSteelRack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="50%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <linearGradient id="mpnIncGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#mpnBenchGrad)" />

          {/* TOP ZONE (~58%): 3x3 LST Fermentation Rack & 35 °C Incubator */}
          <rect
            x={isPortrait ? 3 : 12}
            y={isPortrait ? 3 : 6}
            width={vbW - (isPortrait ? 6 : 24)}
            height={layout.trayTop - (isPortrait ? 9 : 14)}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.5}
          />

          <text
            x={isPortrait ? vbW / 2 : 316}
            y={isPortrait ? 24 : 25}
            textAnchor="middle"
            fontSize={isPortrait ? 14.5 : 15.5}
            fontWeight={800}
            fill="#0f172a"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr
              ? `حامل أنابيب \u20663×3 LST\u2069 وأنابيب درهام (${inoculatedCount}/9)`
              : `3×3 LST Rack & Inverted Durham Tubes (${inoculatedCount}/9)`}
          </text>

          {/* 35 °C INCUBATOR CHAMBER (Drag 3x3 Rack Here!) */}
          <g
            data-testid="mpn-s1-incubator"
            transform={`translate(${layout.incubator.x}, ${layout.incubator.y})`}
          >
            {canDragRack && (
              <rect
                x={-layout.incubator.w / 2 - 5}
                y={-layout.incubator.h / 2 - 5}
                width={layout.incubator.w + 10}
                height={layout.incubator.h + 10}
                rx={16}
                fill="#fef3c7"
                fillOpacity={0.65}
                stroke="#f59e0b"
                strokeWidth={2.4}
                strokeDasharray="6 4"
              />
            )}
            <rect
              x={-layout.incubator.w / 2}
              y={-layout.incubator.h / 2}
              width={layout.incubator.w}
              height={layout.incubator.h}
              rx={12}
              fill="url(#mpnIncGrad)"
              stroke={state.lstIncubated ? '#10b981' : canDragRack ? '#f59e0b' : '#334155'}
              strokeWidth={2}
            />
            {isPortrait ? (
              <>
                <rect x={-166} y={-17} width={76} height={34} rx={7} fill="#020617" stroke="#334155" />
                <text x={-128} y={-1} textAnchor="middle" fontSize={12} fontWeight={900} fill="#38bdf8" direction="ltr">
                  35 °C
                </text>
                <text x={-128} y={12} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#94a3b8" direction="ltr">
                  24–48 h
                </text>
                <text
                  x={36}
                  y={incubatingPct !== null ? -4 : 4}
                  textAnchor="middle"
                  fontSize={13.5}
                  fontWeight={800}
                  fill={state.lstIncubated ? '#34d399' : canDragRack ? '#fbbf24' : '#e2e8f0'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.lstIncubated
                    ? isAr
                      ? 'تم التحضين بنجاح ✓'
                      : 'Incubated 24–48 h ✓'
                    : incubatingPct !== null
                    ? isAr
                      ? `جارٍ التحضين (${incubatingPct}%)`
                      : `Incubating (${incubatingPct}%)`
                    : canDragRack
                    ? isAr
                      ? 'اسحب الحامل 3×3 إلى هنا ↓'
                      : 'Drop 3×3 Rack Here ↓'
                    : isAr
                    ? 'حاضنة المرق الاحتمالي (LST)'
                    : '35 °C Incubator (LST)'}
                </text>
                {incubatingPct !== null && (
                  <g>
                    <rect x={-72} y={7} width={216} height={8} rx={4} fill="#334155" />
                    <rect x={-72} y={7} width={(216 * incubatingPct) / 100} height={8} rx={4} fill="#38bdf8" />
                  </g>
                )}
              </>
            ) : (
              <>
                {/* Digital Temperature LED Strip */}
                <rect x={-78} y={-74} width={156} height={30} rx={7} fill="#020617" stroke="#334155" />
                <text x={0} y={-54} textAnchor="middle" fontSize={13.5} fontWeight={900} fill="#38bdf8" direction="ltr">
                  35.0 °C · 24–48 h
                </text>
                {/* Glass Window Chamber */}
                <rect
                  x={-78}
                  y={-36}
                  width={156}
                  height={92}
                  rx={8}
                  fill={state.lstIncubated || incubatingPct !== null ? '#064e3b' : '#1e293b'}
                  fillOpacity={0.75}
                  stroke="#475569"
                  strokeWidth={1.4}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize={13.5}
                  fontWeight={800}
                  fill={state.lstIncubated ? '#34d399' : canDragRack ? '#fbbf24' : '#cbd5e1'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.lstIncubated
                    ? isAr
                      ? 'اكتمل التحضين ✓'
                      : 'Incubated ✓'
                    : incubatingPct !== null
                    ? `${incubatingPct}%`
                    : canDragRack
                    ? isAr
                      ? 'اسحب الحامل إلى هنا'
                      : 'Drop 3×3 Rack Here'
                    : isAr
                    ? 'حاضنة المرق (LST)'
                    : '35 °C Incubator'}
                </text>
                <text
                  x={0}
                  y={24}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={700}
                  fill="#94a3b8"
                  direction="ltr"
                >
                  {track.standardCode}
                </text>
                {incubatingPct !== null && (
                  <g>
                    <rect x={-64} y={36} width={128} height={8} rx={4} fill="#334155" />
                    <rect x={-64} y={36} width={(128 * incubatingPct) / 100} height={8} rx={4} fill="#38bdf8" />
                  </g>
                )}
                <text
                  x={0}
                  y={74}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={800}
                  fill="#cbd5e1"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'حاضنة القولونيات' : 'Coliform Incubator'}
                </text>
              </>
            )}
          </g>

          {/* 3x3 LST TUBE RACK (Draggable to Incubator once all 9 tubes inoculated!) */}
          <g
            data-testid="mpn-s1-rack"
            data-tour="mpn-rack"
            transform={`translate(${rackOffset.x}, ${rackOffset.y})`}
            className={canDragRack ? 'cursor-grab active:cursor-grabbing' : ''}
            onPointerDown={(e) => {
              if (canDragRack) startDrag('rack', e);
            }}
          >
            {/* Color-coded dilution group headers & background cards */}
            {track.sets.map((spec) => {
              const cx = layout.setCentersX[spec.index];
              const groupW = isPortrait ? 124 : 162;
              const topY = isPortrait ? 40 : 42;
              const h = isPortrait ? 166 : 196;
              const isActiveSet = loadedSet === spec.index;
              return (
                <g key={spec.index}>
                  <rect
                    x={cx - groupW / 2}
                    y={topY}
                    width={groupW}
                    height={h}
                    rx={12}
                    fill={spec.bgTintHex}
                    fillOpacity={isActiveSet ? 0.65 : 0.34}
                    stroke={isActiveSet ? spec.accentHex : '#cbd5e1'}
                    strokeWidth={isActiveSet ? 2.2 : 1.2}
                  />
                  <text
                    x={cx}
                    y={topY + 18}
                    textAnchor="middle"
                    fontSize={isPortrait ? 13 : 14.5}
                    fontWeight={900}
                    fill="#0f172a"
                    direction="ltr"
                  >
                    {spec.volumeLabel}
                  </text>
                </g>
              );
            })}

            {/* Stainless Rack Back Rail */}
            <rect
              x={isPortrait ? 14 : 52}
              y={isPortrait ? 132 : 160}
              width={isPortrait ? 392 : 528}
              height={12}
              rx={4}
              fill="url(#mpnSteelRack)"
              stroke="#64748b"
              strokeWidth={1}
            />

            {/* 9 Fermentation Tubes (3 dilution sets × 3 replicates) */}
            {state.tubes.map((tube) => {
              const pos = layout.tubePositions[tube.id];
              const spec = track.sets[tube.setIndex];
              const isBubbleTarget = tube.hasPreExistingBubble && !tube.bubbleExpelled;
              const isSwipingThis = dragging === 'bubble_tube' && isBubbleTarget;

              const highlightStroke = isBubbleTarget
                ? '#e11d48'
                : state.lstIncubated && tube.isPresumptivePositive
                ? '#f59e0b'
                : loadedSet === tube.setIndex && !tube.inoculated
                ? spec.accentHex
                : undefined;

              return (
                <g
                  key={tube.id}
                  data-testid={`mpn-s1-tube-${tube.id}`}
                  transform={`translate(${pos.x}, ${pos.y + (isSwipingThis ? bubbleSwipeDy * 0.55 : 0)})`}
                  className={isBubbleTarget ? 'cursor-grab active:cursor-grabbing' : ''}
                  onPointerDown={(e) => {
                    if (isBubbleTarget) {
                      startDrag('bubble_tube', e);
                    }
                  }}
                >
                  {/* Generous touch zone on bubble tube */}
                  {isBubbleTarget && (
                    <rect x={-20} y={-50} width={40} height={95} fill="transparent" />
                  )}
                  <MpnDurhamTubeSvg
                    brothKind="lst"
                    doubleStrength={spec.brothStrength === '2x'}
                    turbid={state.lstIncubated && tube.lstTurbid}
                    gasPct={state.lstIncubated ? tube.lstGasPct : 0}
                    preExistingBubble={isBubbleTarget}
                    tiltDeg={isSwipingThis ? 24 : 0}
                    scale={layout.tubeScale}
                    inoculated={tube.inoculated}
                    highlightStroke={highlightStroke}
                    capColor={spec.accentHex}
                    capBadge={
                      tube.inoculated
                        ? '✓'
                        : spec.brothStrength === '2x'
                        ? '2×'
                        : '1×'
                    }
                  />
                  {/* Post-incubation Gas+ tag */}
                  {state.lstIncubated && tube.isPresumptivePositive && (
                    <text
                      x={0}
                      y={53}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={900}
                      fill="#b45309"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="embed"
                    >
                      {isAr ? 'غاز +' : 'Gas +'}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Stainless Rack Front Base Bar */}
            <rect
              x={isPortrait ? 14 : 52}
              y={isPortrait ? 154 : 186}
              width={isPortrait ? 392 : 528}
              height={11}
              rx={4}
              fill="url(#mpnSteelRack)"
              stroke="#64748b"
              strokeWidth={1.1}
            />

            {/* Pre-existing air bubble swipe-down cue rendered cleanly below front rack bar */}
            {bubbleTube && (() => {
              const pos = layout.tubePositions[bubbleTube.id];
              const isSwipingThis = dragging === 'bubble_tube';
              const badgeY = (isPortrait ? 170 : 202) + (isSwipingThis ? bubbleSwipeDy * 0.55 : 0);
              return (
                <g pointerEvents="none" transform={`translate(${pos.x}, ${badgeY})`}>
                  <rect
                    x={-28}
                    y={0}
                    width={56}
                    height={19}
                    rx={6}
                    fill="#e11d48"
                  />
                  <text
                    x={0}
                    y={13}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={900}
                    fill="#ffffff"
                    direction={isAr ? 'rtl' : 'ltr'}
                  >
                    {isAr ? 'فقاعة ↓' : 'Air ↓'}
                  </text>
                </g>
              );
            })()}

            {/* Drag-to-Incubator Grip Cue when ready */}
            {canDragRack && (
              <g transform={`translate(${layout.rackCenter.x}, ${isPortrait ? 193 : 225})`}>
                <rect x={-110} y={-13} width={220} height={24} rx={8} fill="#0284c7" />
                <text
                  x={0}
                  y={3}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={800}
                  fill="#ffffff"
                  direction={isAr ? 'rtl' : 'ltr'}
                >
                  {isAr ? 'أمسك الحامل واسحبه للحاضنة 35 °C' : 'Drag 3×3 Rack to 35 °C Incubator'}
                </text>
              </g>
            )}
          </g>

          {/* BOTTOM ZONE (~42%): Sample / Serial Dilutions + Sterile Pipette Tray */}
          <rect
            x={isPortrait ? 3 : 12}
            y={layout.trayTop}
            width={vbW - (isPortrait ? 6 : 24)}
            height={vbH - layout.trayTop - (isPortrait ? 4 : 6)}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.6}
          />
          <text
            x={vbW / 2}
            y={layout.trayTop + 19}
            textAnchor="middle"
            fontSize={14}
            fontWeight={800}
            fill="#475569"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr
              ? state.trackId === 'water'
                ? 'صينية عينة المياه (\u206610 / 1 / 0.1 mL\u2069) والماصة المعقّمة'
                : 'صينية تخفيفات العينة (\u206610⁻¹ / 10⁻² / 10⁻³\u2069) والماصة المعقّمة'
              : state.trackId === 'water'
              ? 'Water Sample Aliquots (10 / 1 / 0.1 mL) & Sterile Pipette Tray'
              : 'Serial Peptone Dilutions (10⁻¹ / 10⁻² / 10⁻³) & Sterile Pipette Tray'}
          </text>

          {/* 3 Sample / Serial Dilution Source Bottles/Tubes */}
          {track.sets.map((spec) => {
            const pos = layout.sources[spec.index];
            const setDone = state.tubes
              .filter((t) => t.setIndex === spec.index)
              .every((t) => t.inoculated);
            const activeSource = state.pipetteState === 'clean' && !setDone;
            return (
              <g
                key={spec.index}
                data-testid={`mpn-source-s${spec.index}`}
                transform={`translate(${pos.x}, ${pos.y})`}
              >
                <rect x={-12} y={-35} width={24} height={9} rx={3} fill={spec.accentHex} stroke="#0f172a" strokeWidth={1.1} />
                <rect
                  x={-20}
                  y={-26}
                  width={40}
                  height={46}
                  rx={8}
                  fill={track.sampleBottleFill}
                  stroke={activeSource ? spec.accentHex : setDone ? '#10b981' : '#64748b'}
                  strokeWidth={activeSource ? 2.4 : 1.6}
                />
                <rect x={-16} y={-6} width={32} height={22} rx={5} fill={track.sampleLiquidFill} />
                <rect x={-14} y={-22} width={3.5} height={36} rx={1.5} fill="#ffffff" fillOpacity={0.55} />
                <rect x={-16} y={-20} width={32} height={14} rx={3} fill="#0f172a" />
                <text
                  x={0}
                  y={-10}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight={900}
                  fill="#ffffff"
                  direction="ltr"
                >
                  {spec.shortLabel}
                </text>
                <text
                  x={0}
                  y={36}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction="ltr"
                >
                  {spec.shortLabel}
                </text>
                <text
                  x={0}
                  y={51}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={setDone ? '#059669' : spec.accentHex}
                  direction="ltr"
                >
                  {setDone ? '3/3 ✓' : spec.brothLabel}
                </text>
              </g>
            );
          })}

          {/* Sterile Tip Box */}
          <g
            data-testid="mpn-s1-tip-box"
            transform={`translate(${layout.tipBox.x}, ${layout.tipBox.y})`}
          >
            <path d="M -30 -20 L -24 -32 L 24 -32 L 30 -20 Z" fill="#bae6fd" fillOpacity={0.55} stroke="#0284c7" strokeWidth={1.2} />
            <rect
              x={-33}
              y={-20}
              width={66}
              height={38}
              rx={8}
              fill="#e0f2fe"
              stroke={state.pipetteState === 'none' && !allInoculated ? '#0284c7' : '#94a3b8'}
              strokeWidth={state.pipetteState === 'none' && !allInoculated ? 2.4 : 1.5}
            />
            {[0, 1, 2, 3].map((col) =>
              [0, 1].map((row) => (
                <circle key={`${col}-${row}`} cx={-19.5 + col * 13} cy={-8 + row * 13} r={4.2} fill="#0284c7" />
              ))
            )}
            <text
              x={0}
              y={35}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'أقماع معقّمة' : 'Tip Box'}
            </text>
            <text
              x={0}
              y={50}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#0369a1"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'قمع لكل تخفيف' : 'Fresh tips'}
            </text>
          </g>

          {/* Tip Eject Bin */}
          <g
            data-testid="mpn-s1-eject-bin"
            transform={`translate(${layout.ejectBin.x}, ${layout.ejectBin.y})`}
          >
            <path
              d="M -22 -18 L 22 -18 L 17 20 L -17 20 Z"
              fill={
                state.pipetteState.startsWith('used_') ? '#fef3c7' : '#f1f5f9'
              }
              stroke={
                state.pipetteState.startsWith('used_') ? '#d97706' : '#64748b'
              }
              strokeWidth={state.pipetteState.startsWith('used_') ? 2.5 : 1.6}
            />
            <rect x={-26} y={-25} width={52} height={7} rx={3} fill="#f59e0b" stroke="#b45309" strokeWidth={1.1} />
            <text
              x={0}
              y={4}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={900}
              fill="#92400e"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="embed"
            >
              {isAr ? 'طرد' : 'EJECT'}
            </text>
            <text
              x={0}
              y={35}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'سلة الأقماع' : 'Eject Bin'}
            </text>
            <text
              x={0}
              y={50}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#64748b"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'تخلّص معقّم' : 'Tip waste'}
            </text>
          </g>

          {/* Press-Hold Dispense Ring */}
          {holdTarget && holdProgress > 0 && (
            <g transform={`translate(${holdTarget.cx}, ${holdTarget.cy})`} pointerEvents="none">
              <circle cx={0} cy={0} r={22} fill="#0f172a" fillOpacity={0.14} stroke="#cbd5e1" strokeWidth={3.5} />
              <circle
                cx={0}
                cy={0}
                r={22}
                fill="none"
                stroke={tipLiquidColor}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 22}
                strokeDashoffset={2 * Math.PI * 22 * (1 - holdProgress)}
                transform="rotate(-90)"
              />
              <text x={0} y={4} textAnchor="middle" fontSize={10} fontWeight={900} fill="#0f172a" direction="ltr">
                {Math.round(holdProgress * 100)}%
              </text>
            </g>
          )}

          {/* Draggable Sterile Micropipette */}
          <g
            data-testid="mpn-s1-pipette"
            data-tour="mpn-pipette"
            transform={`translate(${pipettePos.x}, ${pipettePos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('pipette', e)}
          >
            <circle cx={0} cy={0} r={42} fill="transparent" />
            <g transform="translate(0, -13) rotate(22)">
              <rect x={-2.5} y={-33} width={5} height={10} fill="#94a3b8" />
              <rect x={-6.5} y={-39} width={13} height={9} rx={3} fill="#0284c7" stroke="#0369a1" strokeWidth={1.3} />
              <path d="M 8 -22 Q 16 -20 15 -13 Q 13 -9 8 -11 Z" fill="#e2e8f0" stroke="#334155" strokeWidth={1.2} />
              <rect x={-9} y={-25} width={18} height={34} rx={5} fill="#f8fafc" stroke="#1e293b" strokeWidth={1.8} />
              <rect x={-6.5} y={-19} width={13} height={16} rx={2.5} fill="#0f172a" />
              <text x={0} y={-8.5} textAnchor="middle" fontSize={5.8} fontWeight={900} fill="#38bdf8" direction="ltr">
                {loadedSet !== null ? track.sets[loadedSet].shortLabel : 'MPN'}
              </text>
              <rect x={-7.5} y={6} width={15} height={4} rx={1.5} fill="#0284c7" />
              <path d="M -6 10 L 6 10 L 4 21 L -4 21 Z" fill="#cbd5e1" stroke="#475569" strokeWidth={1.4} />
              {state.pipetteState !== 'none' && (
                <g>
                  <path
                    d="M -4 21 L 4 21 L 1.4 39 L -1.4 39 Z"
                    fill={state.pipetteState.startsWith('used_') ? '#fecaca' : '#e0f2fe'}
                    fillOpacity={0.88}
                    stroke="#0369a1"
                    strokeWidth={1.2}
                  />
                  {loadedSet !== null && (
                    <path
                      d="M -3.1 26 L 3.1 26 L 1.4 38 L -1.4 38 Z"
                      fill={tipLiquidColor}
                      fillOpacity={0.92}
                    />
                  )}
                </g>
              )}
            </g>

            {dragging !== 'pipette' && (
              <>
                <text
                  x={0}
                  y={35}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'الماصة المعقّمة' : 'Pipette'}
                </text>
                <text
                  x={0}
                  y={50}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={
                    state.pipetteState.startsWith('used_')
                      ? '#dc2626'
                      : loadedSet !== null
                      ? tipLiquidColor
                      : '#0369a1'
                  }
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.pipetteState === 'none'
                    ? isAr
                      ? 'بدون قمع'
                      : 'No Tip'
                    : state.pipetteState === 'clean'
                    ? isAr
                      ? 'قمع معقّم ✓'
                      : 'Clean Tip ✓'
                    : loadedSet !== null
                    ? isAr
                      ? `محمّلة ${track.sets[loadedSet].shortLabel}`
                      : `Loaded ${track.sets[loadedSet].shortLabel}`
                    : isAr
                    ? 'مستعمل — أفرغه'
                    : 'Used — Eject'}
                </text>
              </>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};

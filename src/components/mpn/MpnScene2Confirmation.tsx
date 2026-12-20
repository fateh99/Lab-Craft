import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { CheckCircle2, Eye, X } from 'lucide-react';
import { Language } from '../../types/lab';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint as mapClientToSvg } from '../../utils/kineticPointer';
import {
  MPN_GAS_THRESHOLD_PCT,
  MPN_TRACKS,
  MpnState,
  areAllBglbTubesInoculated,
  getPresumptivePositiveTubes,
  isMpnScene2Complete,
  isPresumptiveInspectionComplete,
} from '../../engine/mpnEngine';
import { MpnDurhamTubeSvg } from './MpnDurhamTubeSvg';

interface MpnScene2ConfirmationProps {
  lang: Language;
  state: MpnState;
  onInspectTube: (tubeId: string) => void;
  onTogglePresumptive: (tubeId: string) => void;
  onEnterBglbPhase: () => void;
  onHeatLoop: (deltaPct: number) => void;
  onCoolLoop: () => void;
  onDipLstTube: (tubeId: string) => void;
  onTransferBglbTube: (tubeId: string) => void;
  onIncubateBglb: () => void;
  onAdvanceToScene3: () => void;
}

type S2DragTarget = 'loop' | 'bglb_rack' | null;

const DESKTOP_VB = { w: 840, h: 420 };

export const MpnScene2Confirmation: React.FC<MpnScene2ConfirmationProps> = ({
  lang,
  state,
  onInspectTube,
  onTogglePresumptive,
  onEnterBglbPhase,
  onHeatLoop,
  onCoolLoop,
  onDipLstTube,
  onTransferBglbTube,
  onIncubateBglb,
  onAdvanceToScene3,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const track = MPN_TRACKS[state.trackId];

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.w;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.h;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [lensTubeId, setLensTubeId] = useState<string | null>(null);
  const [lensTiltDeg, setLensTiltDeg] = useState(0);
  const lensDragStartXRef = useRef<number | null>(null);

  const [dragging, setDragging] = useState<S2DragTarget>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [inFlame, setInFlame] = useState(false);
  const [bglbIncubatingPct, setBglbIncubatingPct] = useState<number | null>(null);

  const presTubes = useMemo(() => getPresumptivePositiveTubes(state), [state]);
  const inspectDone = isPresumptiveInspectionComplete(state);
  const allBglbInoculated = areAllBglbTubesInoculated(state);
  const canDragBglbRack = allBglbInoculated && !state.bglbIncubated;
  const sceneComplete = isMpnScene2Complete(state);
  const lensTube = lensTubeId ? state.tubes.find((t) => t.id === lensTubeId) ?? null : null;

  // Heat loop smoothly while held in blue Bunsen flame
  useEffect(() => {
    if (!inFlame || dragging !== 'loop' || state.s2Phase !== 'bglb') return;
    if (state.loopState === 'hot' || state.loopState === 'cooled') return;
    const timer = window.setInterval(() => {
      onHeatLoop(14);
    }, 85);
    return () => window.clearInterval(timer);
  }, [inFlame, dragging, state.s2Phase, state.loopState, onHeatLoop]);

  // Cool red-hot loop smoothly once pulled out of flame
  useEffect(() => {
    if (state.loopState !== 'hot' || inFlame) return;
    const timer = window.setTimeout(() => {
      onCoolLoop();
    }, 680);
    return () => window.clearTimeout(timer);
  }, [state.loopState, inFlame, onCoolLoop]);

  // Accelerated 24-48h BGLB 2% incubation progress
  useEffect(() => {
    if (bglbIncubatingPct === null) return;
    if (bglbIncubatingPct >= 100) {
      onIncubateBglb();
      const t = window.setTimeout(() => setBglbIncubatingPct(null), 180);
      return () => window.clearTimeout(t);
    }
    const timer = window.setTimeout(() => {
      setBglbIncubatingPct((p) => (p === null ? null : Math.min(100, p + 14)));
    }, 90);
    return () => window.clearTimeout(timer);
  }, [bglbIncubatingPct, onIncubateBglb]);

  const layout = useMemo(() => {
    // Inspection phase 3x3 layout
    const inspectTubes: Record<string, { x: number; y: number }> = {};
    const setCentersX = isPortrait ? [74, 210, 346] : [168, 420, 672];
    const tubeSpacing = isPortrait ? 34 : 52;
    const inspectY = isPortrait ? 148 : 160;
    for (const sIdx of [0, 1, 2] as const) {
      for (const rIdx of [0, 1, 2] as const) {
        inspectTubes[`s${sIdx}-r${rIdx}`] = {
          x: setCentersX[sIdx] + (rIdx - 1) * tubeSpacing,
          y: inspectY,
        };
      }
    }

    // BGLB confirmation phase layout (paired Presumptive+ LST on top-left & BGLB 2% on top-right or stacked)
    const count = Math.max(1, presTubes.length);
    const lstPairs: Record<string, { x: number; y: number }> = {};
    const bglbPairs: Record<string, { x: number; y: number }> = {};

    if (isPortrait) {
      const span = Math.min(340, count * 64);
      const startX = 210 - span / 2 + span / (count * 2);
      const stepX = span / count;
      presTubes.forEach((t, idx) => {
        const cx = startX + idx * stepX;
        lstPairs[t.id] = { x: cx, y: 92 };
        bglbPairs[t.id] = { x: cx, y: 206 };
      });
      return {
        trayTop: 326,
        setCentersX,
        inspectTubes,
        lstPairs,
        bglbPairs,
        bglbRackCenter: { x: 210, y: 206 },
        incubator: { x: 210, y: 286, w: 356, h: 48 },
        burner: { x: 112, y: 468 },
        loop: { x: 304, y: 466 },
      };
    }

    // Desktop 840x420 BGLB layout
    const span = Math.min(276, count * 56);
    const lstCenterX = 178;
    const bglbCenterX = 482;
    const stepX = span / count;
    const lstStartX = lstCenterX - span / 2 + stepX / 2;
    const bglbStartX = bglbCenterX - span / 2 + stepX / 2;
    presTubes.forEach((t, idx) => {
      lstPairs[t.id] = { x: lstStartX + idx * stepX, y: 146 };
      bglbPairs[t.id] = { x: bglbStartX + idx * stepX, y: 146 };
    });

    return {
      trayTop: 264,
      setCentersX,
      inspectTubes,
      lstPairs,
      bglbPairs,
      bglbRackCenter: { x: bglbCenterX, y: 146 },
      incubator: { x: 730, y: 140, w: 162, h: 162 },
      burner: { x: 256, y: 355 },
      loop: { x: 564, y: 352 },
    };
  }, [isPortrait, presTubes]);

  const clientToSvgPoint = (clientX: number, clientY: number, pointerType: string) =>
    mapClientToSvg(svgRef.current, clientX, clientY, pointerType, vbW, vbH);

  const startDrag = (target: S2DragTarget, e: React.PointerEvent<SVGGElement>) => {
    if (!target || bglbIncubatingPct !== null) return;
    if (target === 'bglb_rack' && !canDragBglbRack) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);
    setDragging(target);
    setDragPos(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);
    setDragPos(pt);

    if (dragging === 'loop') {
      const tipX = pt.x - 24;
      const tipY = pt.y - 26;
      const flameX = layout.burner.x;
      const flameY = layout.burner.y - 44;
      const touchingFlame = Math.hypot(tipX - flameX, tipY - flameY) < 42;
      setInFlame(touchingFlame);
    }
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setInFlame(false);
    setDragging(null);
    setDragPos(null);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    const pt = dragPos ?? clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'loop') {
      const tipX = pt.x - 24;
      const tipY = pt.y - 26;

      // Check Presumptive+ LST tubes
      let hitAny = false;
      for (const t of presTubes) {
        const pos = layout.lstPairs[t.id];
        if (pos && Math.hypot(tipX - pos.x, tipY - (pos.y - 10)) < 36) {
          onDipLstTube(t.id);
          hitAny = true;
          break;
        }
      }
      // Check matching emerald-green BGLB 2% tubes
      if (!hitAny) {
        for (const t of presTubes) {
          const pos = layout.bglbPairs[t.id];
          if (pos && Math.hypot(tipX - pos.x, tipY - (pos.y - 10)) < 36) {
            onTransferBglbTube(t.id);
            break;
          }
        }
      }
    } else if (dragging === 'bglb_rack') {
      const inc = layout.incubator;
      if (
        Math.abs(pt.x - inc.x) <= inc.w * 0.65 &&
        Math.abs(pt.y - inc.y) <= inc.h * 0.72 &&
        canDragBglbRack
      ) {
        setBglbIncubatingPct(12);
      }
    }

    setInFlame(false);
    setDragging(null);
    setDragPos(null);
  };

  const guidanceText = useMemo(() => {
    if (state.s2Phase === 'inspect') {
      if (inspectDone) {
        return isAr
          ? 'تم تحديد جميع الأنابيب الموجبة احتمالياً (تعكّر + غاز ≥ 10%) ✓ — انتقل الآن للتأكيد في وسط BGLB 2%'
          : 'All Presumptive+ tubes (Turbidity + Gas ≥ 10%) flagged ✓ — enter BGLB 2% Confirmation';
      }
      const flaggedCount = state.tubes.filter((t) => t.flaggedPresumptive).length;
      return isAr
        ? `انقر على أي أنبوب LST لفتح عدسة التكبير وتحديد الأنابيب ذات التعكّر والغاز (≥ 10% من أنبوب درهام) — المحدَّد: ${flaggedCount}`
        : `Tap any incubated LST tube to open the Magnifying Lens & flag tubes with Turbidity + Gas (≥ 10% Durham) — Flagged: ${flaggedCount}`;
    }

    if (bglbIncubatingPct !== null) {
      return isAr
        ? `تحضين أنابيب BGLB 2% عند 35 °C لمدة 24–48 ساعة (${bglbIncubatingPct}%)...`
        : `Incubating BGLB 2% confirmation rack at 35 °C for 24–48 h (${bglbIncubatingPct}%)...`;
    }
    if (sceneComplete) {
      return isAr
        ? 'اكتمل تأكيد BGLB 2% ✓ — لاحظ تثبيط الغاز الكاذب بالأخضر اللامع وأملاح الصفراء، وانتقل لجدول MPN'
        : 'BGLB 2% Confirmation complete ✓ — note the suppressed false-positive tube! Proceed to MPN Table & Verdict';
    }
    if (canDragBglbRack) {
      return isAr
        ? 'تم نقل جميع الأنابيب المحتملة إلى وسط BGLB 2% ✓ — اسحب حامل BGLB داخل حاضنة 35 °C'
        : 'All Presumptive+ tubes transferred into BGLB 2% ✓ — drag the BGLB rack into the 35 °C Incubator';
    }
    if (state.loopState === 'hot') {
      return isAr
        ? 'العروة متوهجة ومعقّمة! أخرجها من اللهب لتبرد ثانية قبل غمسها في أنبوب LST'
        : 'Loop is red-hot! Pull out of the flame briefly so it cools before dipping into LST';
    }
    if (state.loopState === 'cooled') {
      return isAr
        ? 'العروة معقّمة وباردة ✓ — اسحبها داخل أنبوب LST موجب محتمل لأخذ لقاح'
        : 'Sterile cooled loop ready ✓ — dip into an untransferred Presumptive+ LST tube';
    }
    if (state.loopState === 'loaded') {
      return isAr
        ? 'العروة محمّلة باللقاح ✓ — اسحبها داخل أنبوب BGLB 2% الأخضر المطابق لرقمها'
        : 'Loop loaded ✓ — transfer into the matching emerald-green BGLB 2% tube';
    }
    return isAr
      ? 'أمسك عروة التلقيح وثبّتها داخل لهب موقد بنزن الأزرق حتى تتوهج 100% قبل كل نقل'
      : 'Grab the Inoculating Loop and hold it inside the blue Bunsen flame until 100% red-hot before each transfer';
  }, [state, inspectDone, bglbIncubatingPct, sceneComplete, canDragBglbRack, isAr]);

  const loopPos = dragging === 'loop' && dragPos ? dragPos : layout.loop;
  const bglbRackOffset =
    dragging === 'bglb_rack' && dragPos
      ? { x: dragPos.x - layout.bglbRackCenter.x, y: dragPos.y - layout.bglbRackCenter.y }
      : { x: 0, y: 0 };

  const loopTipColor =
    state.loopState === 'hot' || (inFlame && state.loopHeatPct > 45)
      ? '#f97316'
      : state.loopState === 'cooled'
      ? '#38bdf8'
      : state.loopState === 'loaded'
      ? '#eab308'
      : '#64748b';

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2 relative">
      {/* Live Guidance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              sceneComplete || inspectDone
                ? 'bg-emerald-500'
                : state.loopState === 'hot'
                ? 'bg-orange-500'
                : 'bg-sky-500'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-2 leading-snug">
            {guidanceText}
          </p>
        </div>

        {state.s2Phase === 'inspect' && inspectDone && (
          <button
            type="button"
            data-testid="mpn-enter-bglb"
            onClick={onEnterBglbPhase}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'بدء التأكيد في BGLB 2% ←' : 'Start BGLB 2% Confirmation →'}
          </button>
        )}

        {sceneComplete && (
          <button
            type="button"
            data-testid="mpn-next-scene3"
            onClick={onAdvanceToScene3}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'التالي: جدول MPN والقرار ←' : 'Next: MPN Table & Verdict →'}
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
          data-testid="mpn-scene2-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={() => cancelPointer()}
        >
          <defs>
            <linearGradient id="mpnS2Bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="mpnFlameOuter" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="65%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity={0.65} />
            </linearGradient>
            <linearGradient id="mpnFlameInner" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#93c5fd" />
            </linearGradient>
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#mpnS2Bg)" />

          {/* PHASE 2A: MAGNIFIER INSPECTION OF INCUBATED 3x3 LST RACK */}
          {state.s2Phase === 'inspect' && (
            <>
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
                x={vbW / 2}
                y={isPortrait ? 25 : 27}
                textAnchor="middle"
                fontSize={isPortrait ? 13.5 : 16}
                fontWeight={800}
                fill="#0f172a"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isPortrait
                  ? isAr
                    ? 'افحص غاز درهام (≥ 10%) — انقر للتكبير'
                    : 'Inspect Durham Gas (≥ 10%) — Tap Tube'
                  : isAr
                  ? 'رصد الغاز (≥ 10%) في أنابيب درهام — انقر على أي أنبوب للتكبير'
                  : 'Inspect Durham Tubes (Gas ≥ 10% & Turbidity) — Tap Any Tube to Magnify'}
              </text>

              {track.sets.map((spec) => {
                const cx = layout.setCentersX[spec.index];
                const w = isPortrait ? 124 : 210;
                return (
                  <g key={spec.index}>
                    <rect
                      x={cx - w / 2}
                      y={isPortrait ? 44 : 46}
                      width={w}
                      height={isPortrait ? 236 : 194}
                      rx={14}
                      fill={spec.bgTintHex}
                      fillOpacity={0.38}
                      stroke="#cbd5e1"
                      strokeWidth={1.3}
                    />
                    <text
                      x={cx}
                      y={isPortrait ? 65 : 67}
                      textAnchor="middle"
                      fontSize={isPortrait ? 13.5 : 15}
                      fontWeight={900}
                      fill="#0f172a"
                      direction="ltr"
                    >
                      {spec.volumeLabel}
                    </text>
                  </g>
                );
              })}

              {state.tubes.map((tube) => {
                const pos = layout.inspectTubes[tube.id];
                const spec = track.sets[tube.setIndex];
                const highlight = tube.flaggedPresumptive
                  ? '#10b981'
                  : tube.isPresumptivePositive && !tube.inspected
                  ? '#f59e0b'
                  : undefined;
                return (
                  <g
                    key={tube.id}
                    data-testid={`mpn-inspect-tube-${tube.id}`}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      onInspectTube(tube.id);
                      setLensTiltDeg(0);
                      setLensTubeId(tube.id);
                    }}
                  >
                    <rect x={-18} y={-52} width={36} height={114} fill="transparent" />
                    <MpnDurhamTubeSvg
                      brothKind="lst"
                      doubleStrength={spec.brothStrength === '2x'}
                      turbid={tube.lstTurbid}
                      gasPct={tube.lstGasPct}
                      scale={isPortrait ? 1.05 : 1.18}
                      highlightStroke={highlight}
                      capColor={tube.flaggedPresumptive ? '#059669' : spec.accentHex}
                      capBadge={tube.flaggedPresumptive ? '+' : `${tube.repIndex + 1}`}
                    />
                    <text
                      x={0}
                      y={isPortrait ? 58 : 64}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={800}
                      fill={tube.flaggedPresumptive ? '#059669' : '#475569'}
                      direction={tube.flaggedPresumptive && isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="embed"
                    >
                      {tube.flaggedPresumptive
                        ? isAr
                          ? 'مفترض +'
                          : 'Pres +'
                        : `T${tube.repIndex + 1}`}
                    </text>
                  </g>
                );
              })}

              {/* Bottom Summary Zone in Inspection Phase */}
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
                y={layout.trayTop + 28}
                textAnchor="middle"
                fontSize={isPortrait ? 14 : 15}
                fontWeight={800}
                fill="#0f172a"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isPortrait
                  ? isAr
                    ? 'معيار القراءة (ISO 4831 / APHA 9221)'
                    : 'Presumptive Rule (ISO 4831 / APHA)'
                  : isAr
                  ? 'معيار القراءة الاحتمالية الصحيحة (ISO 4831 / APHA 9221)'
                  : 'Official Presumptive Reading Rule (ISO 4831 / APHA 9221)'}
              </text>
              {isPortrait ? (
                <>
                  <text
                    x={vbW / 2}
                    y={layout.trayTop + 56}
                    textAnchor="middle"
                    fontSize={12.5}
                    fontWeight={700}
                    fill="#0369a1"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr
                      ? 'موجب محتمل = تعكّر + غاز ≥ 10%'
                      : 'Presumptive + = Turbidity + Gas ≥ 10%'}
                  </text>
                  <text
                    x={vbW / 2}
                    y={layout.trayTop + 76}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={700}
                    fill="#0369a1"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr
                      ? 'محبوس داخل أنبوب درهام المقلوب'
                      : 'trapped inside the inverted Durham tube'}
                  </text>
                  <text
                    x={vbW / 2}
                    y={layout.trayTop + 106}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={700}
                    fill="#b45309"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr
                      ? 'تنبيه: التعكّر وحده بدون غاز يُعدّ سالباً!'
                      : 'Note: Turbidity without gas is NEGATIVE!'}
                  </text>
                  <text
                    x={vbW / 2}
                    y={layout.trayTop + 126}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={700}
                    fill="#b45309"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr
                      ? 'استخدم عدسة التكبير وأمِل الأنبوب للتحقق'
                      : 'Tap & tilt the tube in the lens to verify'}
                  </text>
                </>
              ) : (
                <>
                  <text
                    x={vbW / 2}
                    y={layout.trayTop + 56}
                    textAnchor="middle"
                    fontSize={13.5}
                    fontWeight={700}
                    fill="#0369a1"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr
                      ? 'موجب محتمل (Presumptive +) = تعكّر واضح + غاز محبوس ≥ 10% داخل أنبوب درهام'
                      : 'Presumptive + requires BOTH broth turbidity AND trapped gas ≥ 10% inside Durham tube'}
                  </text>
                  <text
                    x={vbW / 2}
                    y={layout.trayTop + 82}
                    textAnchor="middle"
                    fontSize={12.5}
                    fontWeight={700}
                    fill="#b45309"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {isAr
                      ? 'تنبيه: التعكّر وحده بدون غاز يُعدّ سالباً! استخدم عدسة التكبير وأمِل الأنبوب للتحقق'
                      : 'Note: Turbidity alone without trapped gas is NEGATIVE! Tilt the tube in the lens to verify'}
                  </text>
                </>
              )}
            </>
          )}

          {/* PHASE 2B: ASEPTIC LOOP FLAMING & BGLB 2% CONFIRMATION */}
          {state.s2Phase === 'bglb' && (
            <>
              {/* TOP ZONE (~58%): Presumptive+ LST Tubes + Emerald-Green BGLB 2% Rack + 35°C Incubator */}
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

              {/* Section headers */}
              <text
                x={isPortrait ? vbW / 2 : 178}
                y={isPortrait ? 22 : 26}
                textAnchor="middle"
                fontSize={14}
                fontWeight={800}
                fill="#b45309"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isAr ? 'أنابيب LST الموجبة احتمالياً' : 'Presumptive + LST Tubes'}
              </text>
              <text
                x={isPortrait ? vbW / 2 : 482}
                y={isPortrait ? 148 : 26}
                textAnchor="middle"
                fontSize={14}
                fontWeight={800}
                fill="#047857"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isAr ? 'أنابيب التأكيد الخضراء BGLB 2%' : 'Confirmed Phase: BGLB 2% Broth'}
              </text>

              {/* Presumptive+ LST Source Tubes */}
              {presTubes.map((t) => {
                const pos = layout.lstPairs[t.id];
                const isSelectedSource = state.loopLoadedTubeId === t.id;
                const setLabel = track.sets[t.setIndex].shortLabel;
                return (
                  <g
                    key={`lst-${t.id}`}
                    data-testid={`mpn-bglb-src-${t.id}`}
                    transform={`translate(${pos.x}, ${pos.y})`}
                  >
                    <MpnDurhamTubeSvg
                      brothKind="lst"
                      doubleStrength={track.sets[t.setIndex].brothStrength === '2x'}
                      turbid={true}
                      gasPct={t.lstGasPct}
                      scale={isPortrait ? 0.86 : 1.04}
                      highlightStroke={
                        isSelectedSource
                          ? '#0284c7'
                          : !t.bglbInoculated && state.loopState === 'cooled'
                          ? '#f59e0b'
                          : undefined
                      }
                      capColor={t.bglbInoculated ? '#94a3b8' : '#d97706'}
                      capBadge={t.bglbInoculated ? '✓' : `${t.setIndex + 1}.${t.repIndex + 1}`}
                    />
                    <text
                      x={0}
                      y={isPortrait ? 43 : 52}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={800}
                      fill="#475569"
                      direction="ltr"
                    >
                      {setLabel} #{t.repIndex + 1}
                    </text>
                  </g>
                );
              })}

              {/* Emerald-Green BGLB 2% Rack (Draggable to 35°C Incubator!) */}
              <g
                data-testid="mpn-bglb-rack"
                data-tour="mpn-bglb"
                transform={`translate(${bglbRackOffset.x}, ${bglbRackOffset.y})`}
                className={canDragBglbRack ? 'cursor-grab active:cursor-grabbing' : ''}
                onPointerDown={(e) => {
                  if (canDragBglbRack) startDrag('bglb_rack', e);
                }}
              >
                {/* Rack backing highlight when ready to incubate */}
                {canDragBglbRack && (
                  <rect
                    x={isPortrait ? 24 : 336}
                    y={isPortrait ? 156 : 74}
                    width={isPortrait ? 372 : 292}
                    height={isPortrait ? 92 : 148}
                    rx={12}
                    fill="#d1fae5"
                    fillOpacity={0.55}
                    stroke="#059669"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                )}

                {presTubes.map((t) => {
                  const pos = layout.bglbPairs[t.id];
                  const isTargetNow = state.loopLoadedTubeId === t.id;
                  const showConfirmedGas = state.bglbIncubated && t.isConfirmedPositive;
                  const showFalsePosSuppressed =
                    state.bglbIncubated && t.isFalsePositiveSuppressed;
                  return (
                    <g
                      key={`bglb-${t.id}`}
                      data-testid={`mpn-bglb-dest-${t.id}`}
                      transform={`translate(${pos.x}, ${pos.y})`}
                    >
                      <MpnDurhamTubeSvg
                        brothKind="bglb"
                        turbid={showConfirmedGas}
                        gasPct={showConfirmedGas ? t.bglbGasPct : 0}
                        scale={isPortrait ? 0.86 : 1.04}
                        inoculated={t.bglbInoculated}
                        highlightStroke={
                          isTargetNow
                            ? '#0284c7'
                            : showConfirmedGas
                            ? '#10b981'
                            : showFalsePosSuppressed
                            ? '#e11d48'
                            : undefined
                        }
                        capColor={
                          showFalsePosSuppressed
                            ? '#e11d48'
                            : showConfirmedGas
                            ? '#059669'
                            : '#047857'
                        }
                        capBadge={
                          showConfirmedGas
                            ? 'G+'
                            : showFalsePosSuppressed
                            ? '−'
                            : t.bglbInoculated
                            ? '✓'
                            : `${t.setIndex + 1}.${t.repIndex + 1}`
                        }
                      />
                      <text
                        x={0}
                        y={isPortrait ? 43 : 52}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={900}
                        fill={
                          showConfirmedGas
                            ? '#059669'
                            : showFalsePosSuppressed
                            ? '#e11d48'
                            : '#047857'
                        }
                        direction="ltr"
                      >
                        {showConfirmedGas
                          ? 'Gas +'
                          : showFalsePosSuppressed
                          ? 'BGLB −'
                          : t.bglbInoculated
                          ? 'BGLB ✓'
                          : 'BGLB 2%'}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* 35 °C Incubator for BGLB Rack */}
              <g
                data-testid="mpn-s2-incubator"
                transform={`translate(${layout.incubator.x}, ${layout.incubator.y})`}
              >
                {canDragBglbRack && (
                  <rect
                    x={-layout.incubator.w / 2 - 4}
                    y={-layout.incubator.h / 2 - 4}
                    width={layout.incubator.w + 8}
                    height={layout.incubator.h + 8}
                    rx={14}
                    fill="#fef3c7"
                    fillOpacity={0.65}
                    stroke="#f59e0b"
                    strokeWidth={2.2}
                    strokeDasharray="6 4"
                  />
                )}
                <rect
                  x={-layout.incubator.w / 2}
                  y={-layout.incubator.h / 2}
                  width={layout.incubator.w}
                  height={layout.incubator.h}
                  rx={11}
                  fill="#0f172a"
                  stroke={state.bglbIncubated ? '#10b981' : canDragBglbRack ? '#f59e0b' : '#334155'}
                  strokeWidth={2}
                />
                {isPortrait ? (
                  <>
                    <text x={-122} y={5} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#38bdf8" direction="ltr">
                      35 °C · 48 h
                    </text>
                    <text
                      x={46}
                      y={bglbIncubatingPct !== null ? -3 : 5}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight={800}
                      fill={state.bglbIncubated ? '#34d399' : canDragBglbRack ? '#fbbf24' : '#e2e8f0'}
                      direction={isAr ? 'rtl' : 'ltr'}
                    >
                      {state.bglbIncubated
                        ? isAr
                          ? 'تم تأكيد BGLB ✓'
                          : 'BGLB Incubated ✓'
                        : bglbIncubatingPct !== null
                        ? `${bglbIncubatingPct}%`
                        : canDragBglbRack
                        ? isAr
                          ? 'اسحب حامل BGLB هنا ↓'
                          : 'Drop BGLB Rack Here ↓'
                        : isAr
                        ? 'حاضنة التأكيد (BGLB)'
                        : '35 °C Incubator'}
                    </text>
                    {bglbIncubatingPct !== null && (
                      <g>
                        <rect x={-52} y={7} width={196} height={7} rx={3.5} fill="#334155" />
                        <rect x={-52} y={7} width={(196 * bglbIncubatingPct) / 100} height={7} rx={3.5} fill="#10b981" />
                      </g>
                    )}
                  </>
                ) : (
                  <>
                    <rect x={-66} y={-68} width={132} height={26} rx={6} fill="#020617" stroke="#334155" />
                    <text x={0} y={-50} textAnchor="middle" fontSize={12.5} fontWeight={900} fill="#38bdf8" direction="ltr">
                      35 °C · 24–48 h
                    </text>
                    <rect x={-66} y={-34} width={132} height={96} rx={8} fill={state.bglbIncubated ? '#064e3b' : '#1e293b'} stroke="#475569" />
                    <text
                      x={0}
                      y={10}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight={800}
                      fill={state.bglbIncubated ? '#34d399' : canDragBglbRack ? '#fbbf24' : '#cbd5e1'}
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="isolate"
                    >
                      {state.bglbIncubated
                        ? isAr
                          ? 'اكتمل التأكيد ✓'
                          : 'Confirmed ✓'
                        : bglbIncubatingPct !== null
                        ? `${bglbIncubatingPct}%`
                        : canDragBglbRack
                        ? isAr
                          ? 'اسحب BGLB هنا'
                          : 'Drop BGLB Here'
                        : isAr
                        ? 'حاضنة التأكيد'
                        : '35 °C Incubator'}
                    </text>
                    {bglbIncubatingPct !== null && (
                      <g>
                        <rect x={-52} y={28} width={104} height={8} rx={4} fill="#334155" />
                        <rect x={-52} y={28} width={(104 * bglbIncubatingPct) / 100} height={8} rx={4} fill="#10b981" />
                      </g>
                    )}
                  </>
                )}
              </g>

              {/* BOTTOM ZONE (~42%): Bunsen Burner & Sterile Inoculating Loop */}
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
                y={layout.trayTop + 18}
                textAnchor="middle"
                fontSize={isPortrait ? 13 : 14}
                fontWeight={800}
                fill="#475569"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {isPortrait
                  ? isAr
                    ? 'موقد بنزن وعروة التلقيح (لهّب العروة 100%)'
                    : 'Bunsen Burner & Loop (Flame Red-Hot)'
                  : isAr
                  ? 'موقد بنزن الأزرق وعروة التلقيح (لهّب العروة حتى 100% بين كل أنبوبين)'
                  : 'Bunsen Burner & Inoculating Loop (Flame Loop Red-Hot Between Transfers)'}
              </text>

              {/* Bunsen Burner */}
              <g
                data-testid="mpn-bunsen-burner"
                transform={`translate(${layout.burner.x}, ${layout.burner.y})`}
              >
                {/* Blue Oxidizing Flame Cone */}
                <path
                  d="M 0 -58 C 12 -40 12 -26 0 -20 C -12 -26 -12 -40 0 -58 Z"
                  fill="url(#mpnFlameOuter)"
                />
                <path
                  d="M 0 -46 C 6 -34 6 -26 0 -22 C -6 -26 -6 -34 0 -46 Z"
                  fill="url(#mpnFlameInner)"
                />
                {/* Chimney Barrel */}
                <rect x={-6.5} y={-22} width={13} height={34} rx={2} fill="#64748b" stroke="#1e293b" strokeWidth={1.3} />
                <rect x={-9} y={0} width={18} height={7} rx={2} fill="#475569" />
                {/* Weighted Base */}
                <path d="M -24 22 L -15 12 L 15 12 L 24 22 Z" fill="#1e293b" stroke="#0f172a" strokeWidth={1.2} />
                {/* Live Heating Progress Ring when Loop is in Flame */}
                {inFlame && state.loopHeatPct > 0 && state.loopState !== 'hot' && (
                  <g transform="translate(0, -48)">
                    <circle cx={0} cy={0} r={22} fill="none" stroke="#fed7aa" strokeWidth={3.5} />
                    <circle
                      cx={0}
                      cy={0}
                      r={22}
                      fill="none"
                      stroke="#f97316"
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 22}
                      strokeDashoffset={2 * Math.PI * 22 * (1 - state.loopHeatPct / 100)}
                      transform="rotate(-90)"
                    />
                  </g>
                )}
                <text
                  x={0}
                  y={42}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'موقد بنزن' : 'Bunsen Burner'}
                </text>
                <text
                  x={0}
                  y={57}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill="#0284c7"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'لهب أزرق معقّم' : 'Sterilizing Flame'}
                </text>
              </g>

              {/* Draggable Inoculating Loop */}
              <g
                data-testid="mpn-inoculating-loop"
                transform={`translate(${loopPos.x}, ${loopPos.y})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => startDrag('loop', e)}
              >
                <circle cx={0} cy={0} r={44} fill="transparent" />
                <g transform="translate(0, -8)">
                  {/* Insulated Ergonomic Handle */}
                  <line x1={26} y1={24} x2={-4} y2={-6} stroke="#0f172a" strokeWidth={7} strokeLinecap="round" />
                  <line x1={24} y1={22} x2={0} y2={-2} stroke="#0284c7" strokeWidth={3.2} strokeLinecap="round" />
                  {/* Nichrome Wire Stem */}
                  <line x1={-4} y1={-6} x2={-20} y2={-22} stroke={loopTipColor} strokeWidth={2.4} strokeLinecap="round" />
                  {/* Calibrated Loop Eye */}
                  <circle
                    cx={-24}
                    cy={-26}
                    r={5.5}
                    fill={state.loopState === 'loaded' ? '#fde047' : 'none'}
                    fillOpacity={state.loopState === 'loaded' ? 0.75 : 0}
                    stroke={loopTipColor}
                    strokeWidth={2.5}
                  />
                  {/* Red-hot thermal glow halo */}
                  {state.loopState === 'hot' && (
                    <circle cx={-24} cy={-26} r={11} fill="#fb923c" fillOpacity={0.42} />
                  )}
                </g>

                {dragging !== 'loop' && (
                  <>
                    <text
                      x={0}
                      y={42}
                      textAnchor="middle"
                      fontSize={14}
                      fontWeight={800}
                      fill="#0f172a"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="isolate"
                    >
                      {isAr ? 'عروة التلقيح' : 'Inoculating Loop'}
                    </text>
                    <text
                      x={0}
                      y={57}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill={
                        state.loopState === 'hot'
                          ? '#ea580c'
                          : state.loopState === 'cooled'
                          ? '#0284c7'
                          : state.loopState === 'loaded'
                          ? '#b45309'
                          : '#64748b'
                      }
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="isolate"
                    >
                      {state.loopState === 'unflamed'
                        ? isAr
                          ? 'لهّبها أولاً'
                          : 'Flame First'
                        : state.loopState === 'hot'
                        ? isAr
                          ? 'متوهجة — تبرد...'
                          : 'Red-Hot — Cooling...'
                        : state.loopState === 'cooled'
                        ? isAr
                          ? 'معقّمة وجاهزة ✓'
                          : 'Sterile Ready ✓'
                        : state.loopState === 'loaded'
                        ? isAr
                          ? 'محمّلة ← BGLB'
                          : 'Loaded → BGLB'
                        : isAr
                        ? 'أعد التلهيب'
                        : 'Re-flame Loop'}
                    </text>
                  </>
                )}
              </g>
            </>
          )}
        </svg>

        {/* MAGNIFIED DURHAM TUBE INSPECTION LENS OVERLAY (Phase 2A) */}
        {lensTube && state.s2Phase === 'inspect' && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="mpn-magnifier-lens"
            className="absolute inset-0 z-30 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3"
            onClick={() => setLensTubeId(null)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 text-white">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                  <Eye className="w-4 h-4 text-sky-400" />
                  <span>
                    {isAr
                      ? `عدسة تكبير أنبوب درهام — ${track.sets[lensTube.setIndex].shortLabel} (#${lensTube.repIndex + 1})`
                      : `Durham Inspection Lens — ${track.sets[lensTube.setIndex].shortLabel} (#${lensTube.repIndex + 1})`}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="mpn-lens-close"
                  onClick={() => setLensTubeId(null)}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  aria-label={isAr ? 'إغلاق العدسة' : 'Close Lens'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Interactive Tiltable Magnified Tube */}
              <div className="bg-slate-100 pt-2 pb-2.5 px-3 flex flex-col items-center gap-1.5">
                <div
                  className="relative w-full h-48 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => {
                    safeSetPointerCapture(e.currentTarget, e.pointerId);
                    lensDragStartXRef.current = e.clientX;
                  }}
                  onPointerMove={(e) => {
                    if (lensDragStartXRef.current === null) return;
                    const dx = e.clientX - lensDragStartXRef.current;
                    setLensTiltDeg(Math.max(-28, Math.min(28, dx * 0.35)));
                  }}
                  onPointerUp={(e) => {
                    safeReleasePointerCapture(e.currentTarget, e.pointerId);
                    lensDragStartXRef.current = null;
                  }}
                  onPointerCancel={(e) => {
                    safeReleasePointerCapture(e.currentTarget, e.pointerId);
                    lensDragStartXRef.current = null;
                  }}
                  onLostPointerCapture={() => {
                    lensDragStartXRef.current = null;
                  }}
                >
                  <svg viewBox="0 0 220 206" className="w-full h-full">
                    <circle cx={110} cy={103} r={90} fill="#ffffff" stroke="#0284c7" strokeWidth={3} />
                    <g transform="translate(110, 108)">
                      <MpnDurhamTubeSvg
                        brothKind="lst"
                        doubleStrength={track.sets[lensTube.setIndex].brothStrength === '2x'}
                        turbid={lensTube.lstTurbid}
                        gasPct={lensTube.lstGasPct}
                        tiltDeg={lensTiltDeg}
                        scale={2.05}
                        capColor={track.sets[lensTube.setIndex].accentHex}
                      />
                    </g>
                  </svg>
                </div>
                <p className="text-center text-[11px] font-bold text-slate-600 leading-snug">
                  {isAr
                    ? 'اسحب يميناً أو يساراً لإمالة الأنبوب وملاحظة حركة فقاعة الغاز'
                    : 'Drag left/right to gently tilt the tube & watch the Durham gas pocket shift'}
                </p>
              </div>

              {/* Optical Observations & Scientific Classification */}
              <div className="p-3.5 space-y-3 bg-white">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                    <div className="text-slate-500 font-semibold">
                      {isAr ? 'العكارة (النمو)' : 'Broth Turbidity'}
                    </div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {lensTube.lstTurbid
                        ? isAr
                          ? 'معكّر (نمو بكتيري)'
                          : 'Turbid (Growth)'
                        : isAr
                        ? 'رائق (لا نمو)'
                        : 'Clear (No Growth)'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
                    <div className="text-slate-500 font-semibold">
                      {isAr ? 'غاز أنبوب درهام' : 'Durham Gas Pocket'}
                    </div>
                    <div dir="ltr" className="font-lab-mono font-extrabold text-slate-900 mt-0.5">
                      {lensTube.lstGasPct >= MPN_GAS_THRESHOLD_PCT
                        ? `~${lensTube.lstGasPct}% (≥ 10% Gas +)`
                        : '0% (No Gas)'}
                    </div>
                  </div>
                </div>

                {/* Permitted SCIENTIFIC_VERDICT Classification Toggle */}
                <button
                  type="button"
                  data-testid="mpn-lens-flag-btn"
                  onClick={() => {
                    onTogglePresumptive(lensTube.id);
                    setLensTubeId(null);
                  }}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                    lensTube.flaggedPresumptive
                      ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {lensTube.flaggedPresumptive
                      ? isAr
                        ? 'إلغاء تحديد كموجب محتمل'
                        : 'Unmark Presumptive +'
                      : isAr
                      ? 'تحديد كموجب محتمل (Presumptive +)'
                      : 'Flag as Presumptive + (Turbid & Gas ≥ 10%)'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

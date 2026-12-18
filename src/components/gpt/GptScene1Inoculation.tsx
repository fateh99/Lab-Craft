import React, { useRef, useState } from 'react';
import { Thermometer } from 'lucide-react';
import { Language } from '../../types/lab';
import {
  GPT_PLATE_LIST,
  GPT_TRACKS,
  GptPlateId,
  GptState,
  areGptPlatesReadyForIncubation,
  countGptPlatesInIncubator,
} from '../../engine/gptEngine';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import { GptPlateVisual, getGptPlateShortLabel } from './GptPlateVisual';

interface GptScene1InoculationProps {
  lang: Language;
  state: GptState;
  onAttachTip: () => void;
  onAspirate: () => void;
  onDispensePlate: (plateId: GptPlateId) => void;
  onEjectTip: () => void;
  onGrabFreshSpreader: () => void;
  onSpreadPlate: (plateId: GptPlateId, deltaPct: number) => void;
  onLoadPlateIncubator: (plateId: GptPlateId) => void;
  onAdvanceToScene2: () => void;
}

type DragItem = 'pipette' | 'spreader' | GptPlateId | null;

export const GptScene1Inoculation: React.FC<GptScene1InoculationProps> = ({
  lang,
  state,
  onAttachTip,
  onAspirate,
  onDispensePlate,
  onEjectTip,
  onGrabFreshSpreader,
  onSpreadPlate,
  onLoadPlateIncubator,
  onAdvanceToScene2,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : 840;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : 420;
  const profile = GPT_TRACKS[state.trackId];

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<DragItem>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [spreaderAngle, setSpreaderAngle] = useState(0);

  const draggingRef = useRef<DragItem>(null);
  const lastMovePtRef = useRef<{ x: number; y: number } | null>(null);
  const actionCooldownRef = useRef<number>(0);

  const readyForIncubator = areGptPlatesReadyForIncubation(state);
  const inIncubatorCount = countGptPlatesInIncubator(state);

  const layout = isPortrait
    ? {
        trayTop: 332,
        plates: {
          test: { x: 80, y: 100, r: 45 },
          control: { x: 210, y: 100, r: 45 },
          negative: { x: 340, y: 100, r: 45 },
        },
        incubator: { x: 210, y: 256, w: 364, h: 106 },
        tipBox: { x: 86, y: 394 },
        vial: { x: 210, y: 394 },
        ejectBin: { x: 334, y: 394 },
        pipetteRest: { x: 118, y: 492 },
        spreaderRest: { x: 302, y: 492 },
      }
    : {
        trayTop: 260,
        plates: {
          test: { x: 118, y: 124, r: 52 },
          control: { x: 274, y: 124, r: 52 },
          negative: { x: 430, y: 124, r: 52 },
        },
        incubator: { x: 678, y: 132, w: 230, h: 184 },
        tipBox: { x: 104, y: 336 },
        vial: { x: 256, y: 336 },
        pipetteRest: { x: 418, y: 338 },
        ejectBin: { x: 576, y: 336 },
        spreaderRest: { x: 726, y: 338 },
      };

  const toSvg = (e: React.PointerEvent<SVGSVGElement | SVGGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
  };

  const triggerPipetteZones = (pt: { x: number; y: number }, allowCooldownBypass: boolean) => {
    const now = Date.now();
    if (!allowCooldownBypass && now - actionCooldownRef.current < 480) return;

    // Pipette tip is slightly below/left of grip center
    const tipX = pt.x - 14;
    const tipY = pt.y + 34;

    // 1. Sterile Tip Box
    if (Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 46 && state.tipState === 'none') {
      actionCooldownRef.current = now;
      onAttachTip();
      return;
    }

    // 2. <= 100 CFU ATCC Inoculum Vial
    if (
      Math.hypot(tipX - layout.vial.x, tipY - layout.vial.y) < 46 &&
      (state.tipState === 'sterile' || state.tipState === 'used')
    ) {
      actionCooldownRef.current = now;
      onAspirate();
      return;
    }

    // 3. Tip Eject Bin
    if (
      Math.hypot(tipX - layout.ejectBin.x, tipY - layout.ejectBin.y) < 48 &&
      state.tipState !== 'none'
    ) {
      actionCooldownRef.current = now;
      onEjectTip();
      return;
    }

    // 4. Agar Plates (Test, Control, Negative Control)
    if (state.tipState === 'loaded') {
      for (const pid of GPT_PLATE_LIST) {
        if (state.plates[pid].inIncubator) continue;
        const pPos = layout.plates[pid];
        if (Math.hypot(tipX - pPos.x, tipY - pPos.y) < pPos.r * 1.05) {
          actionCooldownRef.current = now;
          onDispensePlate(pid);
          return;
        }
      }
    }
  };

  const startDrag = (item: DragItem, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (
      (item === 'test' || item === 'control' || item === 'negative') &&
      (!readyForIncubator || state.plates[item].inIncubator || state.incubated)
    ) {
      return;
    }
    svgRef.current?.setPointerCapture(e.pointerId);
    const pt = toSvg(e);
    draggingRef.current = item;
    lastMovePtRef.current = pt;
    setDragging(item);
    setDragPos(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const active = draggingRef.current;
    if (!active) return;
    const pt = toSvg(e);
    const prev = lastMovePtRef.current ?? pt;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    lastMovePtRef.current = pt;
    setDragPos(pt);

    if (active === 'pipette') {
      triggerPipetteZones(pt, false);
      return;
    }

    if (active === 'spreader' && dist > 1.8) {
      const footX = pt.x - 14;
      const footY = pt.y + 24;
      const now = Date.now();
      for (const pid of GPT_PLATE_LIST) {
        if (state.plates[pid].inIncubator) continue;
        const pPos = layout.plates[pid];
        if (Math.hypot(footX - pPos.x, footY - pPos.y) < pPos.r * 0.98) {
          if (pid === 'negative') {
            if (now - actionCooldownRef.current > 1100) {
              actionCooldownRef.current = now;
              onSpreadPlate('negative', 0);
            }
            return;
          }
          if (state.plates[pid].dropletDeposited && !state.plates[pid].spreadDone) {
            setSpreaderAngle((a) => (a + dist * 2.4) % 360);
            onSpreadPlate(pid, Math.min(20, dist * 0.56));
          }
          return;
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const active = draggingRef.current;
    if (!active) return;
    const pt = toSvg(e);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }

    if (active === 'pipette') {
      triggerPipetteZones(pt, true);
    } else if (
      (active === 'test' || active === 'control' || active === 'negative') &&
      readyForIncubator &&
      !state.plates[active].inIncubator
    ) {
      const overInc =
        Math.abs(pt.x - layout.incubator.x) < layout.incubator.w * 0.58 &&
        Math.abs(pt.y - layout.incubator.y) < layout.incubator.h * 0.65;
      if (overInc) {
        onLoadPlateIncubator(active);
      }
    }

    draggingRef.current = null;
    lastMovePtRef.current = null;
    setDragging(null);
    setDragPos(null);
  };

  const pipettePos = dragging === 'pipette' && dragPos ? dragPos : layout.pipetteRest;
  const spreaderPos = dragging === 'spreader' && dragPos ? dragPos : layout.spreaderRest;

  const spreaderNeedsRefresh =
    (state.spreaderState === 'used_test' && !state.plates.control.spreadDone) ||
    (state.spreaderState === 'used_control' && !state.plates.test.spreadDone);

  const guidanceText = (() => {
    if (state.incubated) {
      return isAr
        ? `اكتمل الحضن (${profile.incubationTempLabel}) — انتقل للعدّ على عدّاد كيبيك المكبّر`
        : `Incubation complete (${profile.incubationTempLabel}) — open Quebec Colony Counter`;
    }
    if (inIncubatorCount === 3) {
      return isAr
        ? `جارٍ حضن الأطباق الثلاثة عند ${profile.incubationTempLabel} (${Math.round(state.incubationProgressPct)}%)...`
        : `Incubating all 3 plates at ${profile.incubationTempLabel} (${Math.round(state.incubationProgressPct)}%)...`;
    }
    if (readyForIncubator) {
      return isAr
        ? `اسحب الأطباق الثلاثة (الجديدة والمرجعية والشاهد السالب) داخل الحاضنة (${inIncubatorCount}/3)`
        : `Drag all 3 plates (Test, Control & Neg Control) into the ${profile.incubationTempLabel} Incubator (${inIncubatorCount}/3)`;
    }
    if (!state.plates.test.dropletDeposited || !state.plates.control.dropletDeposited) {
      if (state.tipState === 'none') {
        return isAr
          ? 'اسحب الماصة (100 µL) إلى صندوق الأقماع المعقّمة لتركيب قمع جديد'
          : 'Drag the 100 µL pipette to the Sterile Tip Box to attach a fresh tip';
      }
      if (state.tipState === 'sterile') {
        return isAr
          ? `اسحب الماصة إلى قارورة ${profile.atccCode} (≤ 100 CFU) لسحب 0.1 mL`
          : `Dip the pipette into the ${profile.atccCode} (≤ 100 CFU) vial to aspirate 0.1 mL`;
      }
      if (state.tipState === 'loaded') {
        const nextTarget = !state.plates.test.dropletDeposited
          ? isAr
            ? 'الدفعة الجديدة (Test)'
            : 'Test Batch'
          : isAr
          ? 'الدفعة المرجعية (Control)'
          : 'Control Batch';
        return isAr
          ? `قطّر 0.1 mL في مركز طبق ${nextTarget} (لا تلقّح الشاهد السالب!)`
          : `Dispense 0.1 mL onto ${nextTarget} (never inoculate Neg Control!)`;
      }
      return isAr
        ? 'تخلّص من القمع المستعمل بسحب الماصة إلى سلة التخلص من الأقماع'
        : 'Drag the pipette over the Tip Eject Bin to discard the used tip';
    }
    if (spreaderNeedsRefresh) {
      return isAr
        ? 'اضغط على ناشر L لتبديله بناشر معقّم جديد قبل نشر الطبق الثاني'
        : 'Tap the Fresh Spreader badge to swap a new sterile L-spreader for the second plate';
    }
    const nextSpread = !state.plates.test.spreadDone
      ? isAr
        ? 'الدفعة الجديدة'
        : 'Test Batch'
      : isAr
      ? 'الدفعة المرجعية'
      : 'Control Batch';
    return isAr
      ? `اسحب ناشر L المعقّم ولفّه دائرياً فوق طبق ${nextSpread} حتى 100%`
      : `Sweep the sterile L-Spreader circularly across ${nextSpread} until 100%`;
  })();

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Compact Guidance & Stage Advance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              state.incubated
                ? 'bg-emerald-500'
                : readyForIncubator
                ? 'bg-amber-500 animate-pulse'
                : 'bg-sky-500 animate-pulse'
            }`}
          />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-2 leading-snug">
            {guidanceText}
          </p>
        </div>

        {state.incubated && (
          <button
            type="button"
            data-testid="gpt-next-scene2"
            onClick={onAdvanceToScene2}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'العدّ على عدّاد كيبيك ←' : 'Next: Colony Counting →'}
          </button>
        )}
      </div>

      {/* Main Tactile SVG Bench */}
      <div className="flex-1 min-h-0 relative rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full touch-none select-none"
          data-testid="gpt-scene1-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <linearGradient id="gptBenchBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#gptBenchBg)" />

          {/* TOP ZONE: 3 Agar Plates + Incubator */}
          <rect
            x={isPortrait ? 10 : 14}
            y={8}
            width={vbW - (isPortrait ? 20 : 28)}
            height={layout.trayTop - 16}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.5}
          />
          <text
            x={vbW / 2}
            y={29}
            textAnchor="middle"
            fontSize={isPortrait ? 14.5 : 16}
            fontWeight={800}
            fill="#0f172a"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr
              ? `أطباق ${profile.mediumCode} وحاضنة \u2066${profile.incubationTempLabel}\u2069`
              : `${profile.mediumCode} Agar Plate Stage & ${profile.incubationTempLabel} Incubator`}
          </text>

          {/* Incubator Chamber */}
          <g
            data-testid="gpt-incubator"
            transform={`translate(${layout.incubator.x}, ${layout.incubator.y})`}
          >
            <rect
              x={-layout.incubator.w / 2}
              y={-layout.incubator.h / 2}
              width={layout.incubator.w}
              height={layout.incubator.h}
              rx={14}
              fill={
                state.incubated
                  ? '#ecfdf5'
                  : readyForIncubator
                  ? '#fffbeb'
                  : '#f8fafc'
              }
              stroke={
                state.incubated
                  ? '#10b981'
                  : readyForIncubator
                  ? '#f59e0b'
                  : '#94a3b8'
              }
              strokeWidth={readyForIncubator && !state.incubated ? 2.5 : 1.7}
              strokeDasharray={readyForIncubator && !state.incubated ? '6 4' : undefined}
            />

            {/* Digital LED Controller */}
            <rect
              x={-layout.incubator.w / 2 + 10}
              y={-layout.incubator.h / 2 + 8}
              width={layout.incubator.w - 20}
              height={24}
              rx={6}
              fill="#0f172a"
            />
            <text
              x={0}
              y={-layout.incubator.h / 2 + 24}
              textAnchor="middle"
              fontSize={12}
              fontWeight={900}
              fill={state.incubated ? '#34d399' : '#38bdf8'}
              direction="ltr"
              unicodeBidi="isolate"
            >
              {state.incubated
                ? `${profile.incubationTargetC} °C · ${profile.mediumCode} ✓`
                : `${profile.incubationTempLabel} · ${profile.incubationWindowLabel.en}`}
            </text>

            {/* Glass Chamber Window showing loaded plates */}
            <rect
              x={-layout.incubator.w / 2 + 12}
              y={-layout.incubator.h / 2 + 38}
              width={layout.incubator.w - 24}
              height={layout.incubator.h - 62}
              rx={8}
              fill="#e2e8f0"
              fillOpacity={0.55}
              stroke="#94a3b8"
              strokeWidth={1.3}
            />

            {inIncubatorCount > 0 ? (
              <g>
                {GPT_PLATE_LIST.map((pid, idx) => {
                  const loaded = state.plates[pid].inIncubator;
                  const slotX = isPortrait ? (idx - 1) * 96 : (idx - 1) * 62;
                  const slotY = isPortrait ? 6 : 6;
                  return (
                    <g key={pid} transform={`translate(${slotX}, ${slotY})`}>
                      <ellipse
                        cx={0}
                        cy={0}
                        rx={isPortrait ? 34 : 24}
                        ry={isPortrait ? 13 : 11}
                        fill={loaded ? profile.agarFill : '#f1f5f9'}
                        stroke={loaded ? profile.agarRim : '#94a3b8'}
                        strokeWidth={1.5}
                        strokeDasharray={loaded ? undefined : '4 3'}
                      />
                      <text
                        x={0}
                        y={4}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={900}
                        fill={loaded ? '#0f172a' : '#64748b'}
                        direction="ltr"
                        unicodeBidi="isolate"
                      >
                        {pid === 'test' ? 'TEST' : pid === 'control' ? 'CTRL' : 'NEG'}
                        {loaded ? ' ✓' : ''}
                      </text>
                    </g>
                  );
                })}
              </g>
            ) : (
              <text
                x={0}
                y={12}
                textAnchor="middle"
                fontSize={13}
                fontWeight={800}
                fill={readyForIncubator ? '#b45309' : '#64748b'}
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {readyForIncubator
                  ? isAr
                    ? 'اسحب الأطباق الـ 3 إلى هنا'
                    : 'Drop All 3 Plates Here'
                  : isAr
                  ? 'أكمل التلقيح والنشر أولاً'
                  : 'Inoculate & Spread First'}
              </text>
            )}

            {/* Incubation Progress Bar or Ready Label */}
            {inIncubatorCount === 3 && !state.incubated ? (
              <g transform={`translate(0, ${layout.incubator.h / 2 - 14})`}>
                <rect
                  x={-layout.incubator.w / 2 + 18}
                  y={-5}
                  width={layout.incubator.w - 36}
                  height={9}
                  rx={4.5}
                  fill="#cbd5e1"
                />
                <rect
                  x={-layout.incubator.w / 2 + 18}
                  y={-5}
                  width={((layout.incubator.w - 36) * state.incubationProgressPct) / 100}
                  height={9}
                  rx={4.5}
                  fill="#0284c7"
                />
              </g>
            ) : (
              <text
                x={0}
                y={layout.incubator.h / 2 - 8}
                textAnchor="middle"
                fontSize={12}
                fontWeight={800}
                fill={state.incubated ? '#047857' : '#475569'}
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
              >
                {state.incubated
                  ? isAr
                    ? 'اكتمل النمو — جاهز للعدّ ✓'
                    : 'Growth Complete — Ready ✓'
                  : isAr
                  ? `الحاضنة (${inIncubatorCount}/3 أطباق)`
                  : `Incubator (${inIncubatorCount}/3 Plates)`}
              </text>
            )}
          </g>

          {/* 3 Agar Plates (Test Batch, Control Batch, Negative Control) */}
          <g data-tour="gpt-plates">
            {GPT_PLATE_LIST.map((pid) => {
              const plateState = state.plates[pid];
              if (plateState.inIncubator) return null;

              const basePos = layout.plates[pid];
              const isDraggingThis = dragging === pid;
              const pos = isDraggingThis && dragPos ? dragPos : { x: basePos.x, y: basePos.y };

              const subText = (() => {
                if (readyForIncubator) {
                  return isAr ? 'اسحب للحاضنة' : 'Drag to Incubator';
                }
                if (pid === 'negative') {
                  return isAr ? 'لا يُلقّح (معقّم)' : 'Do NOT inoculate';
                }
                if (plateState.spreadDone) {
                  return isAr ? 'منشور 100% ✓' : 'Spread 100% ✓';
                }
                if (plateState.dropletDeposited) {
                  return plateState.spreadPct > 0
                    ? `${Math.round(plateState.spreadPct)}%`
                    : isAr
                    ? '0.1 mL · انشر الآن'
                    : '0.1 mL · Spread';
                }
                return isAr ? 'بانتظار 0.1 mL' : 'Needs 0.1 mL';
              })();

              const subColor =
                pid === 'negative'
                  ? '#475569'
                  : plateState.spreadDone
                  ? '#059669'
                  : plateState.dropletDeposited
                  ? '#0284c7'
                  : '#64748b';

              return (
                <g
                  key={pid}
                  data-testid={`gpt-plate-${pid}`}
                  className={readyForIncubator ? 'cursor-grab active:cursor-grabbing' : ''}
                  onPointerDown={(e) => startDrag(pid, e)}
                >
                  <GptPlateVisual
                    x={pos.x}
                    y={pos.y}
                    radius={basePos.r}
                    trackId={state.trackId}
                    plate={plateState}
                    incubated={false}
                    highlight={
                      readyForIncubator ||
                      (dragging === 'pipette' && state.tipState === 'loaded' && pid !== 'negative' && !plateState.dropletDeposited) ||
                      (dragging === 'spreader' && plateState.dropletDeposited && !plateState.spreadDone)
                    }
                    label={isDraggingThis ? undefined : getGptPlateShortLabel(pid, isAr)}
                    subLabel={isDraggingThis ? undefined : subText}
                    subLabelColor={subColor}
                    isAr={isAr}
                  />
                </g>
              );
            })}
          </g>

          {/* BOTTOM ZONE: Tools & <=100 CFU Inoculum Tray */}
          <rect
            x={isPortrait ? 10 : 14}
            y={layout.trayTop}
            width={vbW - (isPortrait ? 20 : 28)}
            height={vbH - layout.trayTop - 8}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.6}
          />
          <text
            x={vbW / 2}
            y={layout.trayTop + 21}
            textAnchor="middle"
            fontSize={14}
            fontWeight={800}
            fill="#475569"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
          >
            {isAr
              ? 'صينية اللقاح (\u2066≤ 100 CFU\u2069) والماصة والناشر المعقّم'
              : '≤ 100 CFU Inoculum, 100 µL Pipette & Sterile Spreader Tray'}
          </text>

          {/* 1. Sterile Tip Box */}
          <g
            data-testid="gpt-tip-box"
            transform={`translate(${layout.tipBox.x}, ${layout.tipBox.y})`}
          >
            <rect
              x={-34}
              y={-22}
              width={68}
              height={42}
              rx={8}
              fill="#e0f2fe"
              stroke={state.tipState === 'none' ? '#0284c7' : '#94a3b8'}
              strokeWidth={state.tipState === 'none' ? 2.2 : 1.5}
            />
            <rect x={-28} y={-14} width={56} height={26} rx={4} fill="#0284c7" opacity={0.18} />
            {[-18, -6, 6, 18].map((tx) => (
              <g key={tx}>
                <circle cx={tx} cy={-6} r={3.6} fill="#0284c7" />
                <circle cx={tx} cy={5} r={3.6} fill="#0284c7" />
              </g>
            ))}
            <text
              x={0}
              y={isPortrait ? 36 : 44}
              textAnchor="middle"
              fontSize={isPortrait ? 13.5 : 14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'أقماع معقّمة' : 'Sterile Tips'}
            </text>
            <text
              x={0}
              y={isPortrait ? 51 : 60}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#0369a1"
              direction="ltr"
              unicodeBidi="isolate"
            >
              100 µL
            </text>
          </g>

          {/* 2. Standardized <= 100 CFU ATCC Inoculum Vial */}
          <g
            data-tour="gpt-vial"
            data-testid="gpt-inoculum-vial"
            transform={`translate(${layout.vial.x}, ${layout.vial.y})`}
          >
            {/* Glass vial body */}
            <rect
              x={-18}
              y={-26}
              width={36}
              height={46}
              rx={7}
              fill="#ffffff"
              stroke={state.tipState === 'sterile' ? '#0284c7' : '#64748b'}
              strokeWidth={state.tipState === 'sterile' ? 2.4 : 1.8}
            />
            {/* Inoculum suspension fluid */}
            <rect x={-15} y={-4} width={30} height={21} rx={4} fill="#fef08a" opacity={0.85} />
            {/* Crimp cap */}
            <rect x={-14} y={-34} width={28} height={9} rx={3} fill="#0284c7" stroke="#0369a1" strokeWidth={1.2} />
            {/* Vial label */}
            <rect x={-16} y={-14} width={32} height={15} rx={2} fill="#0f172a" fillOpacity={0.88} />
            <text
              x={0}
              y={-4}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={900}
              fill="#ffffff"
              direction="ltr"
              unicodeBidi="isolate"
            >
              ≤100
            </text>

            <text
              x={0}
              y={isPortrait ? 36 : 44}
              textAnchor="middle"
              fontSize={isPortrait ? 13.5 : 14}
              fontWeight={800}
              fill="#0f172a"
              direction="ltr"
              unicodeBidi="isolate"
            >
              {profile.atccCode}
            </text>
            <text
              x={0}
              y={isPortrait ? 51 : 60}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#b45309"
              direction="ltr"
              unicodeBidi="isolate"
            >
              ≤ 100 CFU / 0.1 mL
            </text>
          </g>

          {/* 3. Tip Eject Bin */}
          <g
            data-testid="gpt-eject-bin"
            transform={`translate(${layout.ejectBin.x}, ${layout.ejectBin.y})`}
          >
            <path
              d="M -24 -18 L 24 -18 L 19 20 L -19 20 Z"
              fill={state.tipState === 'used' ? '#fef3c7' : '#f1f5f9'}
              stroke={state.tipState === 'used' ? '#d97706' : '#64748b'}
              strokeWidth={state.tipState === 'used' ? 2.4 : 1.6}
            />
            <rect x={-27} y={-24} width={54} height={7} rx={3} fill="#f59e0b" stroke="#b45309" strokeWidth={1.3} />
            <text
              x={0}
              y={6}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={900}
              fill="#92400e"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'طرد' : 'EJECT'}
            </text>
            <text
              x={0}
              y={isPortrait ? 36 : 44}
              textAnchor="middle"
              fontSize={isPortrait ? 13.5 : 14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'سلة الأقماع' : 'Tip Eject Bin'}
            </text>
            <text
              x={0}
              y={isPortrait ? 51 : 60}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill={state.tipState === 'used' ? '#d97706' : '#64748b'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {state.tipState === 'used'
                ? isAr
                  ? 'تخلّص من القمع'
                  : 'Drop used tip'
                : isAr
                ? 'مخلفات حيوية'
                : 'Biohazard tips'}
            </text>
          </g>

          {/* 4. Draggable 100 µL Micropipette */}
          <g
            data-tour="gpt-pipette"
            data-testid="gpt-pipette"
            transform={`translate(${pipettePos.x}, ${pipettePos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('pipette', e)}
          >
            <rect x={-48} y={-40} width={96} height={88} fill="transparent" />
            <g transform="rotate(20)">
              {/* Plunger button */}
              <rect x={-6} y={-36} width={12} height={9} rx={3} fill="#0284c7" stroke="#0369a1" strokeWidth={1.3} />
              {/* Main pipette body */}
              <rect x={-9} y={-27} width={18} height={36} rx={6} fill="#ffffff" stroke="#334155" strokeWidth={1.8} />
              {/* Volume window */}
              <rect x={-6} y={-18} width={12} height={15} rx={2} fill="#0f172a" />
              <text
                x={0}
                y={-8}
                textAnchor="middle"
                fontSize={7.5}
                fontWeight={900}
                fill="#38bdf8"
                direction="ltr"
              >
                100
              </text>
              {/* Shaft */}
              <path d="M -5 9 L 5 9 L 3 23 L -3 23 Z" fill="#94a3b8" stroke="#475569" strokeWidth={1.2} />
              {/* Attached Tip */}
              {state.tipState !== 'none' && (
                <g>
                  <path
                    d="M -3.5 23 L 3.5 23 L 1.2 42 L -1.2 42 Z"
                    fill={
                      state.tipState === 'loaded'
                        ? '#fde047'
                        : state.tipState === 'used'
                        ? '#cbd5e1'
                        : '#e0f2fe'
                    }
                    stroke={state.tipState === 'loaded' ? '#ca8a04' : '#0284c7'}
                    strokeWidth={1.3}
                  />
                </g>
              )}
            </g>

            {dragging !== 'pipette' && (
              <>
                <text
                  x={0}
                  y={isPortrait ? 38 : 42}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'ماصة 100 µL' : '100 µL Pipette'}
                </text>
                <text
                  x={0}
                  y={isPortrait ? 53 : 58}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={
                    state.tipState === 'loaded'
                      ? '#059669'
                      : state.tipState === 'used'
                      ? '#d97706'
                      : '#0369a1'
                  }
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.tipState === 'loaded'
                    ? isAr
                      ? '0.1 mL جاهز ✓'
                      : '0.1 mL Loaded ✓'
                    : state.tipState === 'sterile'
                    ? isAr
                      ? 'قمع معقّم ✓'
                      : 'Sterile Tip ✓'
                    : state.tipState === 'used'
                    ? isAr
                      ? 'قمع مستعمل'
                      : 'Used — Eject'
                    : isAr
                    ? 'بدون قمع'
                    : 'No Tip'}
                </text>
              </>
            )}
          </g>

          {/* 5. Draggable Sterile L-Shaped Spreader (+ Fresh Swapper Pill when used) */}
          <g
            data-tour="gpt-spreader"
            data-testid="gpt-spreader"
            transform={`translate(${spreaderPos.x}, ${spreaderPos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('spreader', e)}
          >
            <rect x={-52} y={-40} width={104} height={88} fill="transparent" />
            <g transform={`rotate(${dragging === 'spreader' ? spreaderAngle : -12})`}>
              {/* L-shaped sterile blue spreader handle + spreading foot */}
              <path
                d="M 16 -28 L 4 14 L -22 24"
                fill="none"
                stroke={state.spreaderState === 'fresh' ? '#0284c7' : '#94a3b8'}
                strokeWidth={7.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 16 -28 L 4 14 L -22 24"
                fill="none"
                stroke="#e0f2fe"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.75}
              />
            </g>

            {dragging !== 'spreader' && (
              <>
                <text
                  x={0}
                  y={isPortrait ? 38 : 42}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={800}
                  fill="#0f172a"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {isAr ? 'ناشر L معقّم' : 'L-Spreader'}
                </text>
                {spreaderNeedsRefresh ? (
                  <g
                    data-testid="gpt-fresh-spreader"
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onGrabFreshSpreader();
                    }}
                  >
                    <rect
                      x={-54}
                      y={isPortrait ? 42 : 46}
                      width={108}
                      height={19}
                      rx={6}
                      fill="#0284c7"
                    />
                    <text
                      x={0}
                      y={isPortrait ? 55 : 59}
                      textAnchor="middle"
                      fontSize={11.5}
                      fontWeight={800}
                      fill="#ffffff"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="isolate"
                    >
                      {isAr ? 'أخذ ناشر جديد ↻' : 'Fresh Spreader ↻'}
                    </text>
                  </g>
                ) : (
                  <text
                    x={0}
                    y={isPortrait ? 53 : 58}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={700}
                    fill={state.spreaderState === 'fresh' ? '#059669' : '#64748b'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                  >
                    {state.spreaderState === 'fresh'
                      ? isAr
                        ? 'معقّم — جاهز للنشر'
                        : 'Sterile — Ready'
                      : isAr
                      ? 'مستعمل'
                      : 'Used'}
                  </text>
                )}
              </>
            )}
          </g>
        </svg>

        {/* Subtle Temperature Corner Indicator */}
        {state.incubated && (
          <div className="pointer-events-none absolute top-2.5 end-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50/95 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-xs">
            <Thermometer className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              {profile.incubationTargetC} °C · {profile.mediumCode} ✓
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

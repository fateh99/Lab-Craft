import React, { useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { Language } from '../../types/lab';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { clientToSvgPoint as mapClientToSvg } from '../../utils/kineticPointer';
import {
  AET_CATEGORIES,
  AET_DAYS,
  AET_DIAL_ANGLES_DEG,
  AetState,
  countRecordedAetDays,
  getActiveAetDay,
  getRotaryDialAngleDeg,
  isAetScene2Complete,
  shouldRotaryDialSnapNext,
} from '../../engine/aetEngine';

interface AetScene2NeutralizationProps {
  lang: Language;
  state: AetState;
  carryoverAlertActive: boolean;
  onAttachTip: () => void;
  onAspirateProduct: () => void;
  onDispenseNeutralizer: () => void;
  onSwirlNeutralizer: (deltaDist: number) => void;
  onAspirateNeutralized: () => void;
  onPlateSample: () => void;
  onSpreadPlate: (deltaDist: number) => void;
  onEjectTip: () => void;
  onAdvanceDay: (targetDayIdx: number) => void;
  onAdvanceToScene3: () => void;
}

type S2DragTarget = 'pipette' | 'neutralizer' | 'spreader' | 'dial' | null;

const DESKTOP_VB = { w: 840, h: 420 };

export const AetScene2Neutralization: React.FC<AetScene2NeutralizationProps> = ({
  lang,
  state,
  carryoverAlertActive,
  onAttachTip,
  onAspirateProduct,
  onDispenseNeutralizer,
  onSwirlNeutralizer,
  onAspirateNeutralized,
  onPlateSample,
  onSpreadPlate,
  onEjectTip,
  onAdvanceDay,
  onAdvanceToScene3,
}) => {
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const profile = AET_CATEGORIES[state.categoryId];

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.w;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.h;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<S2DragTarget>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dialAngleOverride, setDialAngleOverride] = useState<number | null>(null);
  const [spreadTrail, setSpreadTrail] = useState<Array<{ x: number; y: number }>>([]);
  const lastMotionRef = useRef<{ x: number; y: number } | null>(null);

  const activeDay = getActiveAetDay(state);
  const dayState = state.days[activeDay];
  const recordedCount = countRecordedAetDays(state);
  const sceneComplete = isAetScene2Complete(state);
  const canTurnDial =
    dayState.plated &&
    state.s2TipState !== 'used' &&
    state.currentDayIndex < AET_DAYS.length - 1;
  const canSwirlNeut = dayState.deLoaded && !dayState.deNeutralized;
  const canSpreadPlate = dayState.dropDispensed && !dayState.plated;

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        trayTop: 322, // ~58% top bench, ~42% spacious bottom 2x2 tools tray
        dial: { cx: 100, cy: 84, r: 42 },
        miniCurve: { x: 184, y: 36, w: 222, h: 92 },
        product: { x: 74, y: 228 },
        neutralizer: { x: 204, y: 228 },
        plate: { x: 336, y: 228 },
        tipBox: { x: 110, y: 398 },
        pipette: { x: 310, y: 398 },
        spreader: { x: 110, y: 486 },
        ejectBin: { x: 310, y: 486 },
      };
    }
    return {
      trayTop: 264,
      dial: { cx: 118, cy: 136, r: 52 },
      miniCurve: { x: 206, y: 28, w: 604, h: 66 },
      product: { x: 288, y: 176 },
      neutralizer: { x: 492, y: 176 },
      plate: { x: 706, y: 176 },
      tipBox: { x: 130, y: 342 },
      pipette: { x: 324, y: 342 },
      spreader: { x: 520, y: 342 },
      ejectBin: { x: 714, y: 342 },
    };
  }, [isPortrait]);

  const clientToSvgPoint = (clientX: number, clientY: number, pointerType: string) =>
    mapClientToSvg(svgRef.current, clientX, clientY, pointerType, vbW, vbH);

  const pointerAngleFromTopDeg = (pt: { x: number; y: number }) => {
    const dx = pt.x - layout.dial.cx;
    const dy = pt.y - layout.dial.cy;
    // 0° = 12 o'clock, +90° = 3 o'clock, -90° = 9 o'clock
    return (Math.atan2(dx, -dy) * 180) / Math.PI;
  };

  const startDrag = (target: S2DragTarget, e: React.PointerEvent<SVGGElement>) => {
    if (!target) return;
    if (target === 'neutralizer' && !canSwirlNeut) return;
    if (target === 'dial' && !canTurnDial) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);
    setDragging(target);
    if (target === 'dial') {
      setDialAngleOverride(getRotaryDialAngleDeg(state.currentDayIndex));
    } else {
      setDragPos(pt);
      lastMotionRef.current = pt;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    const pt = clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'dial') {
      const rawDeg = pointerAngleFromTopDeg(pt);
      const currAngle = getRotaryDialAngleDeg(state.currentDayIndex);
      const nextAngle = getRotaryDialAngleDeg(state.currentDayIndex + 1);
      const clampedDeg = Math.max(currAngle - 8, Math.min(nextAngle + 6, rawDeg));
      setDialAngleOverride(clampedDeg);

      if (shouldRotaryDialSnapNext(rawDeg, state.currentDayIndex)) {
        onAdvanceDay(state.currentDayIndex + 1);
        setSpreadTrail([]);
        setDragging(null);
        setDialAngleOverride(null);
      }
      return;
    }

    if (dragging === 'neutralizer') {
      const base = layout.neutralizer;
      const clampedX = Math.max(base.x - 36, Math.min(base.x + 36, pt.x));
      const clampedY = Math.max(base.y - 16, Math.min(base.y + 16, pt.y));
      setDragPos({ x: clampedX, y: clampedY });

      const prev = lastMotionRef.current;
      if (prev) {
        const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
        if (dist >= 4) {
          onSwirlNeutralizer(dist);
          lastMotionRef.current = pt;
        }
      }
      return;
    }

    if (dragging === 'spreader') {
      setDragPos(pt);
      const bladeX = pt.x;
      const bladeY = pt.y + 18;
      const plateCy = layout.plate.y - 8;
      const distFromPlate = Math.hypot(bladeX - layout.plate.x, bladeY - plateCy);
      if (canSpreadPlate && distFromPlate <= 42) {
        const prev = lastMotionRef.current;
        if (prev) {
          const moveDist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
          if (moveDist >= 3.5) {
            onSpreadPlate(moveDist);
            setSpreadTrail((old) => [
              ...old.slice(-18),
              { x: bladeX - layout.plate.x, y: bladeY - plateCy },
            ]);
            lastMotionRef.current = pt;
          }
        }
      } else {
        lastMotionRef.current = pt;
      }
      return;
    }

    // Pipette dragging — also snap sterile tip immediately on Tip Box contact
    if (dragging === 'pipette') {
      const tipX = pt.x - 14;
      const tipY = pt.y + 24;
      if (
        state.s2TipState === 'none' &&
        !dayState.plated &&
        Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 46
      ) {
        onAttachTip();
      }
    }

    setDragPos(pt);
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragging(null);
    setDragPos(null);
    setDialAngleOverride(null);
    lastMotionRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    e.preventDefault();
    safeReleasePointerCapture(svgRef.current, e.pointerId);

    const pt = dragPos ?? clientToSvgPoint(e.clientX, e.clientY, e.pointerType);

    if (dragging === 'pipette') {
      const tipX = pt.x - 14;
      const tipY = pt.y + 24;

      if (Math.hypot(tipX - layout.tipBox.x, tipY - layout.tipBox.y) < 56) {
        onAttachTip();
      } else if (Math.hypot(tipX - layout.ejectBin.x, tipY - layout.ejectBin.y) < 58) {
        onEjectTip();
      } else if (Math.hypot(tipX - layout.product.x, tipY - layout.product.y) < 62) {
        onAspirateProduct();
      } else if (
        Math.hypot(tipX - layout.neutralizer.x, tipY - layout.neutralizer.y) < 62
      ) {
        if (state.s2TipState === 'loaded_product') {
          onDispenseNeutralizer();
        } else if (dayState.deNeutralized && !dayState.dropDispensed && !dayState.plated) {
          onAspirateNeutralized();
        }
      } else if (Math.hypot(tipX - layout.plate.x, tipY - layout.plate.y) < 64) {
        onPlateSample();
      }
    } else if (dragging === 'dial' && dialAngleOverride !== null) {
      if (shouldRotaryDialSnapNext(dialAngleOverride, state.currentDayIndex)) {
        onAdvanceDay(state.currentDayIndex + 1);
        setSpreadTrail([]);
      }
    }

    setDragging(null);
    setDragPos(null);
    setDialAngleOverride(null);
    lastMotionRef.current = null;
  };

  const guidanceText = useMemo(() => {
    if (sceneComplete) {
      return isAr
        ? 'تم سحب ومعادلة وفرد جميع أيام الاختبار (0، 7، 14، 28) ✓ — انتقل لحساب التناقص اللوغاريتمي'
        : 'All 4 USP <51> timepoints (Days 0, 7, 14, 28) neutralized & spread ✓ — proceed to Log₁₀ Verdict';
    }
    if (canSpreadPlate) {
      return isAr
        ? `أمسك الفاردة المعقّمة (L-Spreader) وامسح بحركة دائرية على الطبق حتى 100% (${dayState.spreadPct}%)`
        : `Grab the Sterile L-Spreader and sweep in circular motions across the agar (${dayState.spreadPct}%)`;
    }
    if (state.s2TipState === 'used') {
      return isAr
        ? `تم تسجيل تعداد اليوم ${activeDay} ✓ — أفرغ القمع المستعمل في سلة الأقماع أولاً`
        : `Day ${activeDay} viable counts plotted ✓ — drag pipette to Tip Eject Bin to discard used tip`;
    }
    if (canTurnDial) {
      const nextDay = AET_DAYS[state.currentDayIndex + 1];
      return isAr
        ? `أدِر قرص الحاضنة (\u206620–25 °C\u2069) باتجاه عقارب الساعة بإصبعك للانتقال إلى اليوم ${nextDay}`
        : `Rotate the 20–25 °C Incubator Dial clockwise with your finger to advance to Day ${nextDay}`;
    }
    if (canSwirlNeut) {
      return isAr
        ? `أمسك أنبوب مرق D/E المعادل وحرّكه يميناً ويساراً لإبطال المادة الحافظة (${dayState.deSwirlPct}%)`
        : `Grab and swirl the D/E Neutralizing Broth tube side-to-side to neutralize preservative (${dayState.deSwirlPct}%)`;
    }
    if (dayState.deNeutralized && state.s2TipState !== 'loaded_neutralized') {
      return isAr
        ? `اسحب الماصة إلى أنبوب D/E المعادل لأخذ \u20660.1 mL\u2069 معادَلة لليوم ${activeDay}`
        : `Drag the pipette to the neutralized D/E tube to aspirate 0.1 mL for Day ${activeDay}`;
    }
    if (state.s2TipState === 'loaded_neutralized') {
      return isAr
        ? `انقل \u20660.1 mL\u2069 المعادَلة إلى طبق TSA/SDA ثم افردها بالفاردة L-Spreader`
        : `Dispense the neutralized 0.1 mL onto the TSA/SDA plate, then sweep with the L-Spreader`;
    }
    if (state.s2TipState === 'loaded_product') {
      return isAr
        ? 'انقل 1.0 mL أولاً إلى أنبوب D/E Broth المعادل (تجنّب الزرع المباشر على الطبق!)'
        : 'Dispense 1.0 mL into D/E Neutralizing Broth FIRST (never plate un-neutralized product!)';
    }
    if (state.s2TipState === 'none') {
      return isAr
        ? `اليوم ${activeDay}: اسحب الماصة إلى صندوق الأقماع المعقّمة لتركيب قمع جديد`
        : `Day ${activeDay}: Drag the micropipette to the Sterile Tip Box to snap on a fresh tip`;
    }
    return isAr
      ? `اليوم ${activeDay}: اسحب 1.0 mL من عبوة المستحضر المحضونة (\u206620–25 °C\u2069)`
      : `Day ${activeDay}: Drag the pipette to the incubated product bottle to aspirate 1.0 mL`;
  }, [sceneComplete, canSpreadPlate, canTurnDial, canSwirlNeut, state, activeDay, dayState, isAr]);

  const pipettePos = dragging === 'pipette' && dragPos ? dragPos : layout.pipette;
  const spreaderPos = dragging === 'spreader' && dragPos ? dragPos : layout.spreader;
  const neutPos = dragging === 'neutralizer' && dragPos ? dragPos : layout.neutralizer;
  const neutTilt =
    dragging === 'neutralizer'
      ? Math.max(-18, Math.min(18, (neutPos.x - layout.neutralizer.x) * 0.48))
      : 0;
  const neutSlosh =
    dragging === 'neutralizer'
      ? Math.max(-5, Math.min(5, (neutPos.x - layout.neutralizer.x) * 0.16))
      : 0;

  const dialAngle =
    dragging === 'dial' && dialAngleOverride !== null
      ? dialAngleOverride
      : getRotaryDialAngleDeg(state.currentDayIndex);

  const pipetteVolumeLabel =
    dayState.deNeutralized || state.s2TipState === 'loaded_neutralized' ? '0.1mL' : '1.0mL';

  const spreadRingR = 45;
  const spreadRingCirc = 2 * Math.PI * spreadRingR;
  const spreadRingOffset = spreadRingCirc * (1 - dayState.spreadPct / 100);

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-2">
      {/* Live Guidance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              sceneComplete
                ? 'bg-emerald-500'
                : canTurnDial || canSwirlNeut || canSpreadPlate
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
            data-testid="aet-next-scene3"
            onClick={onAdvanceToScene3}
            className="shrink-0 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            {isAr ? 'التالي: التناقص اللوغاريتمي ←' : 'Next: Log₁₀ Reduction & Verdict →'}
          </button>
        )}
      </div>

      {/* Prominent Red SOP Carryover Alert Banner (when un-neutralized plating attempted) */}
      {carryoverAlertActive && (
        <div
          role="alert"
          data-testid="aet-carryover-alert"
          className="shrink-0 px-3.5 py-2 rounded-xl bg-rose-600 border-2 border-rose-800 text-white text-xs sm:text-sm font-extrabold text-center shadow-sm"
        >
          {isAr
            ? 'تحذير: بقاء المادة الحافظة يمنع النمو كاذباً — يجب المعادلة في أنبوب D/E أولاً!'
            : 'SOP ALERT: Residual preservative causes false-negative inhibition — neutralize in D/E Broth FIRST!'}
        </div>
      )}

      {/* Tactile SVG Bench */}
      <div className="flex-1 min-h-0 relative rounded-2xl sm:border sm:border-slate-200 bg-transparent sm:bg-slate-50 overflow-hidden sm:shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full touch-none select-none"
          data-testid="aet-scene2-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={() => cancelPointer()}
        >
          <defs>
            <linearGradient id="aetS2Bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="aetS2Glass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="45%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <radialGradient id="aetDialBezel" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="65%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
            <radialGradient id="aetDialKnob" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="60%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </radialGradient>
            <radialGradient id="aetAgarGrad" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="60%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#ca8a04" />
            </radialGradient>
            <clipPath id="aetDeTubeClip">
              <path d="M -16 -46 L 16 -46 L 16 11 A 16 16 0 0 1 -16 11 Z" />
            </clipPath>
          </defs>

          <rect x={0} y={0} width={vbW} height={vbH} fill="url(#aetS2Bg)" />

          {/* TOP ZONE (~58%): Rotary 28-Day Incubator Dial + Live Curve + Assay Bench */}
          <rect
            x={isPortrait ? 3 : 14}
            y={isPortrait ? 3 : 6}
            width={vbW - (isPortrait ? 6 : 28)}
            height={layout.trayTop - (isPortrait ? 9 : 14)}
            rx={16}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.5}
          />

          {/* Header title on Portrait */}
          {isPortrait && (
            <text
              x={vbW / 2}
              y={26}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr
                ? `حاضنة \u206620–25 °C\u2069 ومعادلة \u2066D/E\u2069 · اليوم ${activeDay}`
                : `20–25 °C Incubator & D/E Assay · Day ${activeDay}`}
            </text>
          )}

          {/* ROTATABLE PHYSICAL 28-DAY INCUBATOR DIAL */}
          <g
            data-testid="aet-rotary-dial"
            transform={`translate(${layout.dial.cx}, ${layout.dial.cy})`}
          >
            {/* Active turn cue halo */}
            {canTurnDial && (
              <circle
                cx={0}
                cy={0}
                r={layout.dial.r + 10}
                fill="#e0f2fe"
                fillOpacity={0.65}
                stroke="#0284c7"
                strokeWidth={2.2}
                strokeDasharray="6 4"
              />
            )}

            {/* Outer Machined Bezel */}
            <circle
              cx={0}
              cy={0}
              r={layout.dial.r}
              fill="url(#aetDialBezel)"
              stroke={canTurnDial ? '#38bdf8' : '#475569'}
              strokeWidth={2.4}
            />

            {/* 24 Perimeter Detent Ticks */}
            {Array.from({ length: 24 }).map((_, i) => {
              const ang = (i * 15 * Math.PI) / 180;
              const r1 = layout.dial.r - 4;
              const r2 = layout.dial.r - (i % 6 === 0 ? 10 : 7);
              return (
                <line
                  key={i}
                  x1={Math.sin(ang) * r1}
                  y1={-Math.cos(ang) * r1}
                  x2={Math.sin(ang) * r2}
                  y2={-Math.cos(ang) * r2}
                  stroke="#64748b"
                  strokeWidth={i % 6 === 0 ? 1.5 : 0.9}
                />
              );
            })}

            {/* 4 Day Detent Markers (Day 0, Day 7, Day 14, Day 28) */}
            {AET_DAYS.map((d, idx) => {
              const deg = AET_DIAL_ANGLES_DEG[idx];
              const rad = (deg * Math.PI) / 180;
              const dotR = layout.dial.r - 12;
              const lblR = layout.dial.r + (isPortrait ? 13 : 16);
              const done = state.days[d].plated;
              const isCurr = idx === state.currentDayIndex;
              return (
                <g key={d}>
                  <circle
                    cx={Math.sin(rad) * dotR}
                    cy={-Math.cos(rad) * dotR}
                    r={isCurr ? 5 : 3.8}
                    fill={done ? '#10b981' : isCurr ? '#38bdf8' : '#475569'}
                    stroke="#0f172a"
                    strokeWidth={1.2}
                  />
                  <text
                    x={Math.sin(rad) * lblR}
                    y={-Math.cos(rad) * lblR + 4}
                    textAnchor="middle"
                    fontSize={isPortrait ? 11.5 : 12.5}
                    fontWeight={800}
                    fill={done ? '#059669' : isCurr ? '#0284c7' : '#475569'}
                    direction="ltr"
                  >
                    D{d}
                  </text>
                </g>
              );
            })}

            {/* Rotatable Physical Knurled Knob */}
            <g
              data-testid="aet-dial-knob"
              transform={`rotate(${dialAngle})`}
              className={canTurnDial ? 'cursor-grab active:cursor-grabbing' : ''}
              onPointerDown={(e) => startDrag('dial', e)}
            >
              {/* Generous touch ring */}
              <circle cx={0} cy={0} r={layout.dial.r - 2} fill="transparent" />
              <circle
                cx={0}
                cy={0}
                r={layout.dial.r - 18}
                fill="url(#aetDialKnob)"
                stroke="#1e293b"
                strokeWidth={1.8}
              />
              {/* Pointer Needle / Indicator Notch */}
              <rect
                x={-3}
                y={-(layout.dial.r - 18)}
                width={6}
                height={14}
                rx={2.5}
                fill={canTurnDial ? '#0284c7' : '#0f172a'}
              />
              <circle cx={0} cy={0} r={10} fill="#0f172a" />
            </g>

            {/* Center Digital Day Readout (non-rotating) */}
            <text
              x={0}
              y={3.5}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={900}
              fill="#38bdf8"
              direction="ltr"
              pointerEvents="none"
            >
              D{activeDay}
            </text>

            {/* Label beneath Rotary Dial */}
            <text
              x={0}
              y={layout.dial.r + (isPortrait ? 31 : 35)}
              textAnchor="middle"
              fontSize={isPortrait ? 12 : 13.5}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="embed"
            >
              {isAr ? 'قرص 20–25 °C' : '20–25 °C Dial'}
            </text>
          </g>

          {/* LIVE SURVIVAL CURVE (Both Mobile Portrait & Desktop!) */}
          <g transform={`translate(${layout.miniCurve.x}, ${layout.miniCurve.y})`}>
            <rect
              x={0}
              y={0}
              width={layout.miniCurve.w}
              height={layout.miniCurve.h}
              rx={11}
              fill="#0f172a"
              stroke="#1e293b"
              strokeWidth={1.2}
            />
            <text
              x={10}
              y={16}
              fontSize={isPortrait ? 10.5 : 11.5}
              fontWeight={800}
              fill="#e2e8f0"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="embed"
            >
              {isAr
                ? isPortrait
                  ? `منحنى Log₁₀ (${recordedCount}/4)`
                  : `منحنى البقاء الحي — Log₁₀ CFU/mL (${recordedCount}/4 أيام)`
                : isPortrait
                  ? `Log₁₀ Curve (${recordedCount}/4)`
                  : `Live Survival Curve — Log₁₀ CFU/mL (${recordedCount}/4 Days Recorded)`}
            </text>
            <text
              x={layout.miniCurve.w - 10}
              y={16}
              textAnchor="end"
              fontSize={10}
              fontWeight={800}
              fill="#5eead4"
              direction="ltr"
            >
              PA · <tspan fill="#fbbf24">CA</tspan>
            </text>

            {/* Subtle horizontal reference lines */}
            {[2, 4, 6].map((lvl) => {
              const py = layout.miniCurve.h - 14 - ((lvl - 1) / 5.5) * (layout.miniCurve.h - 36);
              return (
                <line
                  key={lvl}
                  x1={14}
                  y1={py}
                  x2={layout.miniCurve.w - 14}
                  y2={py}
                  stroke="#334155"
                  strokeWidth={0.8}
                  strokeDasharray="3 3"
                />
              );
            })}

            {/* Day axis labels */}
            {AET_DAYS.map((d, idx) => {
              const px = 22 + (idx / 3) * (layout.miniCurve.w - 44);
              return (
                <text
                  key={d}
                  x={px}
                  y={layout.miniCurve.h - 3.5}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={700}
                  fill={state.days[d].plated ? '#38bdf8' : '#64748b'}
                  direction="ltr"
                >
                  D{d}
                </text>
              );
            })}

            {/* Plot recorded PA & CA points live */}
            {(['pa', 'ca'] as const).map((org) => {
              const color = org === 'pa' ? '#2dd4bf' : '#fbbf24';
              const pts = AET_DAYS.filter((d) => state.days[d].plated).map((d) => {
                const idx = AET_DAYS.indexOf(d);
                const px = 22 + (idx / 3) * (layout.miniCurve.w - 44);
                const val = state.curves[org][d];
                const py =
                  layout.miniCurve.h - 14 - ((val - 1) / 5.5) * (layout.miniCurve.h - 36);
                return { px, py, val };
              });
              const polyline = pts.map((p) => `${p.px},${p.py}`).join(' ');
              return (
                <g key={org}>
                  {pts.length >= 2 && (
                    <polyline
                      points={polyline}
                      fill="none"
                      stroke={color}
                      strokeWidth={2.2}
                    />
                  )}
                  {pts.map((p, k) => (
                    <circle
                      key={k}
                      cx={p.px}
                      cy={p.py}
                      r={3.8}
                      fill={color}
                      stroke="#0f172a"
                      strokeWidth={1.1}
                    />
                  ))}
                </g>
              );
            })}
          </g>

          {/* ASSAY STATION 1: Incubated Product Container (20 mL Source) */}
          <g
            data-testid="aet-s2-product"
            transform={`translate(${layout.product.x}, ${layout.product.y})`}
          >
            <ellipse cx={0} cy={30} rx={28} ry={4.5} fill="#0f172a" fillOpacity={0.1} />
            <rect x={-12} y={-58} width={24} height={13} rx={3} fill="#475569" stroke="#0f172a" strokeWidth={1.2} />
            <rect
              x={-31}
              y={-46}
              width={62}
              height={75}
              rx={13}
              fill={profile.bottleFill}
              stroke={
                state.s2TipState === 'clean' && !dayState.deLoaded
                  ? '#0284c7'
                  : profile.bottleStroke
              }
              strokeWidth={state.s2TipState === 'clean' && !dayState.deLoaded ? 2.6 : 1.8}
            />
            <rect x={-26} y={-20} width={52} height={44} rx={8} fill={profile.liquidFill} />
            {/* Meniscus & Glass Specular Reflection */}
            <path d="M -25 -20 Q 0 -17 25 -20" fill="none" stroke="#ffffff" strokeWidth={1.8} strokeOpacity={0.85} />
            <rect x={-25} y={-40} width={4.5} height={58} rx={2} fill="#ffffff" fillOpacity={0.5} />
            {/* Graduations */}
            {[-12, 0, 12].map((gy) => (
              <line key={gy} x1={18} y1={gy} x2={25} y2={gy} stroke="#475569" strokeWidth={1} strokeOpacity={0.7} />
            ))}
            <text
              x={0}
              y={-2}
              textAnchor="middle"
              fontSize={12}
              fontWeight={900}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="embed"
            >
              {isAr ? `يوم ${activeDay}` : `Day ${activeDay}`}
            </text>
            <text
              x={0}
              y={13}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={800}
              fill="#0369a1"
              direction="ltr"
            >
              1.0 mL
            </text>
            <text
              x={0}
              y={47}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'المستحضر' : 'Product'}
            </text>
            <text
              x={0}
              y={63}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#475569"
              direction="ltr"
            >
              20 mL
            </text>
          </g>

          {/* ASSAY STATION 2: High-Detail D/E Neutralizing Broth Tube (Grabbable to Swirl!) */}
          <g
            data-testid="aet-neutralizer-tube"
            data-tour="aet-neutralizer"
            transform={`translate(${neutPos.x}, ${neutPos.y}) rotate(${neutTilt})`}
            className={canSwirlNeut ? 'cursor-grab active:cursor-grabbing' : ''}
            onPointerDown={(e) => startDrag('neutralizer', e)}
          >
            {(canSwirlNeut || state.s2TipState === 'loaded_product') && (
              <rect
                x={-36}
                y={-60}
                width={72}
                height={96}
                rx={14}
                fill={canSwirlNeut ? '#f3e8ff' : '#e0f2fe'}
                fillOpacity={0.62}
                stroke={canSwirlNeut ? '#9333ea' : '#0284c7'}
                strokeWidth={2.2}
                strokeDasharray="5 4"
              />
            )}

            <ellipse cx={0} cy={31} rx={18} ry={4} fill="#0f172a" fillOpacity={0.1} />

            {/* Borosilicate Glass Tube Body */}
            <path
              d="M -18 -50 L 18 -50 L 18 11 A 18 18 0 0 1 -18 11 Z"
              fill="url(#aetS2Glass)"
              stroke={dayState.deNeutralized ? '#059669' : '#7e22ce'}
              strokeWidth={2.1}
            />
            {/* Tube Rim */}
            <rect x={-21} y={-54} width={42} height={5} rx={2.5} fill="#e2e8f0" stroke="#64748b" strokeWidth={1.2} />

            {/* Clipped Purple D/E Broth with Sloshing Meniscus */}
            <g clipPath="url(#aetDeTubeClip)">
              <path
                d={`M -20 ${-14 + neutSlosh} Q 0 ${-17 - neutSlosh * 0.7} 20 ${-14 - neutSlosh} L 20 32 L -20 32 Z`}
                fill={dayState.deNeutralized ? '#9333ea' : '#c084fc'}
                fillOpacity={0.86}
              />
              <path
                d={`M -16 ${-14 + neutSlosh} Q 0 ${-11 - neutSlosh * 0.4} 16 ${-14 - neutSlosh}`}
                fill="none"
                stroke={dayState.deNeutralized ? '#6ee7b7' : '#f5d0fe'}
                strokeWidth={2.2}
              />
            </g>

            {/* Tube Specular Shine & 9 mL Graduation Mark */}
            <rect x={-13} y={-44} width={3.5} height={54} rx={1.5} fill="#ffffff" fillOpacity={0.55} />
            <line x1={8} y1={-14} x2={15} y2={-14} stroke="#475569" strokeWidth={1.1} />

            <rect x={-15} y={-41} width={30} height={17} rx={4} fill="#0f172a" />
            <text
              x={0}
              y={-29.5}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={900}
              fill="#e9d5ff"
              direction="ltr"
            >
              D/E
            </text>

            <text
              x={0}
              y={47}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {isAr ? 'مرق D/E' : 'D/E Broth'}
            </text>
            <text
              x={0}
              y={63}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill={dayState.deNeutralized ? '#059669' : canSwirlNeut ? '#7e22ce' : '#64748b'}
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {dayState.deNeutralized
                ? isAr
                  ? 'معادَل ✓'
                  : 'Neutralized ✓'
                : dayState.deLoaded
                ? isAr
                  ? `رجّ (${dayState.deSwirlPct}%)`
                  : `Swirl (${dayState.deSwirlPct}%)`
                : isAr
                ? '9 mL معادل'
                : '9 mL Broth'}
            </text>
          </g>

          {/* ASSAY STATION 3: High-Detail TSA / SDA Agar Plate + L-Spread Progress Ring */}
          <g
            data-testid="aet-s2-plate"
            transform={`translate(${layout.plate.x}, ${layout.plate.y})`}
          >
            {/* L-Spreader Circular Progress Ring */}
            {dayState.dropDispensed && !dayState.plated && (
              <g>
                <circle cx={0} cy={-8} r={spreadRingR} fill="none" stroke="#e2e8f0" strokeWidth={5} />
                <circle
                  cx={0}
                  cy={-8}
                  r={spreadRingR}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray={spreadRingCirc}
                  strokeDashoffset={spreadRingOffset}
                  transform="rotate(-90 0 -8)"
                />
              </g>
            )}

            {/* Outer Beveled Petri Dish Rim */}
            <circle
              cx={0}
              cy={-8}
              r={40}
              fill="#f8fafc"
              stroke={
                dayState.plated
                  ? '#10b981'
                  : state.s2TipState === 'loaded_neutralized' || canSpreadPlate
                  ? '#0284c7'
                  : '#94a3b8'
              }
              strokeWidth={
                dayState.plated || state.s2TipState === 'loaded_neutralized' || canSpreadPlate
                  ? 2.6
                  : 1.8
              }
            />
            {/* Agar Surface */}
            <circle cx={0} cy={-8} r={34} fill="url(#aetAgarGrad)" fillOpacity={0.86} />
            {/* Glass Rim Specular Arc */}
            <path
              d="M -22 -30 A 30 30 0 0 1 18 -31"
              fill="none"
              stroke="#ffffff"
              strokeWidth={2.5}
              strokeOpacity={0.65}
              strokeLinecap="round"
            />

            {/* Glistening 0.1 mL Drop Before Complete Spreading */}
            {dayState.dropDispensed && !dayState.plated && (
              <g>
                <circle
                  cx={0}
                  cy={-8}
                  r={Math.max(5, 11 - (dayState.spreadPct / 100) * 6)}
                  fill="#a855f7"
                  fillOpacity={0.48}
                  stroke="#f5d0fe"
                  strokeWidth={1.2}
                />
                {spreadTrail.length >= 2 && (
                  <polyline
                    points={spreadTrail.map((p) => `${p.x},${-8 + p.y}`).join(' ')}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity={0.75}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </g>
            )}

            {/* Colony Dots Revealed Immediately Upon 100% L-Spreader Sweep */}
            {dayState.plated && (
              <g>
                {Array.from({
                  length: Math.max(4, Math.round(state.curves.pa[activeDay] * 3)),
                }).map((_, idx) => {
                  const angle = idx * 2.399;
                  const rad = Math.min(26, 5 + Math.sqrt(idx) * 5.2);
                  return (
                    <circle
                      key={idx}
                      cx={Math.cos(angle) * rad}
                      cy={-8 + Math.sin(angle) * rad}
                      r={2.2}
                      fill="#fef9c3"
                      stroke="#713f12"
                      strokeWidth={0.55}
                    />
                  );
                })}
              </g>
            )}

            <text
              x={0}
              y={47}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              fill="#0f172a"
              direction="ltr"
              unicodeBidi="isolate"
            >
              TSA / SDA
            </text>
            <text
              x={0}
              y={63}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill={dayState.plated ? '#059669' : canSpreadPlate ? '#0284c7' : '#64748b'}
              direction={isAr && canSpreadPlate ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
            >
              {dayState.plated
                ? `PA ${state.curves.pa[activeDay]} · CA ${state.curves.ca[activeDay]}`
                : canSpreadPlate
                ? isAr
                  ? `افرد (${dayState.spreadPct}%)`
                  : `Spread (${dayState.spreadPct}%)`
                : isAr
                  ? `يوم ${activeDay} · 0.1 mL`
                  : `Day ${activeDay} · 0.1 mL`}
            </text>
          </g>

          {/* BOTTOM ZONE (~42%): Tools Tray (Tip Box, Micropipette, L-Spreader, Eject Bin) */}
          <rect
            x={isPortrait ? 3 : 14}
            y={layout.trayTop}
            width={vbW - (isPortrait ? 6 : 28)}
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
              ? 'صينية الأدوات المعقّمة (الماصة والفاردة \u2066L-Spreader\u2069)'
              : 'Sterile Sampling Pipette, L-Spreader & Tip Tray'}
          </text>

          {/* 1. Sterile Tip Box */}
          <g
            data-testid="aet-s2-tip-box"
            transform={`translate(${layout.tipBox.x}, ${layout.tipBox.y})`}
          >
            <path
              d="M -32 -22 L -26 -34 L 26 -34 L 32 -22 Z"
              fill="#bae6fd"
              fillOpacity={0.55}
              stroke="#0284c7"
              strokeWidth={1.2}
            />
            <rect
              x={-35}
              y={-22}
              width={70}
              height={40}
              rx={8}
              fill="#e0f2fe"
              stroke={state.s2TipState === 'none' && !dayState.plated ? '#0284c7' : '#94a3b8'}
              strokeWidth={state.s2TipState === 'none' && !dayState.plated ? 2.5 : 1.5}
            />
            {[0, 1, 2, 3].map((col) =>
              [0, 1].map((row) => (
                <circle
                  key={`${col}-${row}`}
                  cx={-21 + col * 14}
                  cy={-9 + row * 13}
                  r={4.4}
                  fill="#0284c7"
                />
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
              y={51}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="#0369a1"
              direction="ltr"
            >
              1.0 / 0.1 mL
            </text>
          </g>

          {/* 2. Tip Eject Bin */}
          <g
            data-testid="aet-s2-eject-bin"
            transform={`translate(${layout.ejectBin.x}, ${layout.ejectBin.y})`}
          >
            <path
              d="M -23 -20 L 23 -20 L 18 20 L -18 20 Z"
              fill={state.s2TipState === 'used' ? '#fef3c7' : '#f1f5f9'}
              stroke={state.s2TipState === 'used' ? '#d97706' : '#64748b'}
              strokeWidth={state.s2TipState === 'used' ? 2.5 : 1.7}
            />
            <rect x={-27} y={-26} width={54} height={7} rx={3} fill="#f59e0b" stroke="#b45309" strokeWidth={1.1} />
            <text
              x={0}
              y={4}
              textAnchor="middle"
              fontSize={11}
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
              y={51}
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

          {/* 3. Draggable Sterile L-Spreader */}
          <g
            data-testid="aet-l-spreader"
            transform={`translate(${spreaderPos.x}, ${spreaderPos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('spreader', e)}
          >
            <circle cx={0} cy={0} r={42} fill="transparent" />
            {canSpreadPlate && dragging !== 'spreader' && (
              <rect
                x={-36}
                y={-28}
                width={72}
                height={52}
                rx={12}
                fill="#e0f2fe"
                fillOpacity={0.65}
                stroke="#0284c7"
                strokeWidth={2.2}
                strokeDasharray="5 4"
              />
            )}
            <g transform={dragging === 'spreader' ? 'rotate(-16)' : 'rotate(0)'}>
              {/* Sterile Polystyrene Handle + L-Shaped Spreading Blade */}
              <path
                d="M -6 -24 L 2 -24 L 2 14 L 24 14 Q 27 14 27 18 Q 27 22 24 22 L -4 22 Q -6 22 -6 19 Z"
                fill="#38bdf8"
                fillOpacity={0.88}
                stroke="#0369a1"
                strokeWidth={1.7}
                strokeLinejoin="round"
              />
              {/* Specular ridge highlight along L-spreader */}
              <line x1={-3} y1={-21} x2={-3} y2={16} stroke="#e0f2fe" strokeWidth={1.8} strokeLinecap="round" />
              <line x1={-1} y1={17} x2={22} y2={17} stroke="#e0f2fe" strokeWidth={1.8} strokeLinecap="round" />
            </g>
            {dragging !== 'spreader' && (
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
                  {isAr ? 'الفاردة L' : 'L-Spreader'}
                </text>
                <text
                  x={0}
                  y={51}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={canSpreadPlate ? '#0284c7' : '#64748b'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {canSpreadPlate
                    ? isAr
                      ? 'امسح الطبق دائرياً'
                      : 'Sweep agar!'
                    : isAr
                    ? 'فاردة معقّمة'
                    : 'Sterile blade'}
                </text>
              </>
            )}
          </g>

          {/* 4. Draggable High-Detail Sampling Micropipette */}
          <g
            data-testid="aet-s2-pipette"
            transform={`translate(${pipettePos.x}, ${pipettePos.y})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => startDrag('pipette', e)}
          >
            <circle cx={0} cy={0} r={42} fill="transparent" />
            <g transform="translate(0, -13) rotate(22)">
              {/* Plunger */}
              <rect x={-2.5} y={-34} width={5} height={10} fill="#94a3b8" />
              <rect
                x={-6.5}
                y={-40}
                width={13}
                height={9}
                rx={3}
                fill="#0284c7"
                stroke="#0369a1"
                strokeWidth={1.3}
              />
              {/* Finger Hook */}
              <path d="M 8 -22 Q 17 -20 16 -13 Q 14 -9 8 -11 Z" fill="#e2e8f0" stroke="#334155" strokeWidth={1.2} />
              {/* Barrel */}
              <rect
                x={-9}
                y={-25}
                width={18}
                height={34}
                rx={5}
                fill="#f8fafc"
                stroke="#1e293b"
                strokeWidth={1.8}
              />
              <rect x={-6.5} y={-19} width={13} height={16} rx={2.5} fill="#0f172a" />
              <text
                x={0}
                y={-8.5}
                textAnchor="middle"
                fontSize={5.4}
                fontWeight={900}
                fill="#38bdf8"
                direction="ltr"
              >
                {pipetteVolumeLabel}
              </text>
              <rect x={-7.5} y={6} width={15} height={4} rx={1.5} fill="#0284c7" />
              <path d="M -6 10 L 6 10 L 4 21 L -4 21 Z" fill="#cbd5e1" stroke="#475569" strokeWidth={1.4} />
              {state.s2TipState !== 'none' && (
                <g>
                  <path
                    d="M -4 21 L 4 21 L 1.4 39 L -1.4 39 Z"
                    fill={state.s2TipState === 'used' ? '#fecaca' : '#e0f2fe'}
                    fillOpacity={0.88}
                    stroke="#0369a1"
                    strokeWidth={1.2}
                  />
                  {(state.s2TipState === 'loaded_product' ||
                    state.s2TipState === 'loaded_neutralized') && (
                    <path
                      d="M -3.1 27 L 3.1 27 L 1.4 38 L -1.4 38 Z"
                      fill={state.s2TipState === 'loaded_product' ? '#38bdf8' : '#a855f7'}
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
                  y={36}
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
                  y={51}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={700}
                  fill={
                    state.s2TipState === 'loaded_neutralized'
                      ? '#7e22ce'
                      : state.s2TipState === 'loaded_product'
                      ? '#0284c7'
                      : state.s2TipState === 'used'
                      ? '#dc2626'
                      : '#475569'
                  }
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                >
                  {state.s2TipState === 'none'
                    ? isAr
                      ? 'بدون قمع'
                      : 'No Tip'
                    : state.s2TipState === 'clean'
                    ? isAr
                      ? 'قمع معقّم ✓'
                      : 'Clean Tip ✓'
                    : state.s2TipState === 'loaded_product'
                    ? isAr
                      ? 'مستحضر → D/E'
                      : 'Product → D/E'
                    : state.s2TipState === 'loaded_neutralized'
                    ? isAr
                      ? 'معادَل → الطبق'
                      : 'D/E → Plate'
                    : isAr
                    ? 'قمع مستعمل'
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

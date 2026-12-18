import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import {
  ELISA_INCUBATION_MINUTES,
  ELISA_INCUBATION_TEMP_C,
  ELISA_REQUIRED_WASH_CYCLES,
  ELISA_WELL_IDS,
  ElisaReagentId,
  ElisaWellId,
  SandwichElisaState,
  areSamplesDispensed,
  isHrpDispensed,
} from '../../engine/sandwichElisaEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  isPointInRect,
} from '../../utils/kineticPointer';

import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';

export interface SandwichElisaScene1Props {
  state: SandwichElisaState;
  incubating37: boolean;
  onAttachFreshTip: () => void;
  onEjectTip: () => void;
  onAspirate: (reagent: ElisaReagentId) => void;
  onDispenseWell: (wellId: ElisaWellId) => void;
  onStartIncubation37: () => void;
  onSelectWasher: () => void;
  onPerformWashCycle: () => void;
  onProceedToColorimetry: () => void;
}

const DESKTOP_VB_W = 880;
const DESKTOP_VB_H = 430;

const PIPETTE_HOME_DESKTOP: Point2D = { x: 112, y: 186 };
const PIPETTE_HOME_PORTRAIT: Point2D = { x: 262, y: 310 };
const WASHER_HOME_DESKTOP: Point2D = { x: 774, y: 210 };
const WASHER_HOME_PORTRAIT: Point2D = { x: 358, y: 312 };

const TIP_BOX_DESKTOP = { x: 46, y: 274, width: 124, height: 116 };
const TIP_BOX_PORTRAIT = { x: 14, y: 242, width: 96, height: 142 };
const WASTE_BIN_DESKTOP = { x: 186, y: 274, width: 114, height: 116 };
const WASTE_BIN_PORTRAIT = { x: 118, y: 242, width: 90, height: 142 };

const REAGENT_ZONES_DESKTOP: Record<
  ElisaReagentId,
  { rect: { x: number; y: number; width: number; height: number }; code: string; ar: string; en: string; cap: string; liquid: string }
> = {
  nc: { rect: { x: 326, y: 278, width: 88, height: 112 }, code: 'NC', ar: 'شاهد سالب', en: 'Neg. Ctrl', cap: '#0284C7', liquid: '#BAE6FD' },
  pc: { rect: { x: 428, y: 278, width: 88, height: 112 }, code: 'PC', ar: 'شاهد موجب', en: 'Pos. Ctrl', cap: '#4F46E5', liquid: '#C7D2FE' },
  sample: { rect: { x: 530, y: 278, width: 88, height: 112 }, code: 'S', ar: 'عينة المريض', en: 'Patient (S)', cap: '#059669', liquid: '#A7F3D0' },
  hrp: { rect: { x: 632, y: 278, width: 88, height: 112 }, code: 'HRP', ar: 'إنزيم HRP', en: 'HRP-Conj.', cap: '#D97706', liquid: '#FDE68A' },
};

const REAGENT_ZONES_PORTRAIT: Record<
  ElisaReagentId,
  { rect: { x: number; y: number; width: number; height: number }; code: string; ar: string; en: string; cap: string; liquid: string }
> = {
  nc: { rect: { x: 14, y: 416, width: 94, height: 130 }, code: 'NC', ar: 'سالب', en: 'Neg Ctrl', cap: '#0284C7', liquid: '#BAE6FD' },
  pc: { rect: { x: 114, y: 416, width: 94, height: 130 }, code: 'PC', ar: 'موجب', en: 'Pos Ctrl', cap: '#4F46E5', liquid: '#C7D2FE' },
  sample: { rect: { x: 214, y: 416, width: 94, height: 130 }, code: 'S', ar: 'العينة', en: 'Patient', cap: '#059669', liquid: '#A7F3D0' },
  hrp: { rect: { x: 314, y: 416, width: 94, height: 130 }, code: 'HRP', ar: 'إنزيم', en: 'HRP', cap: '#D97706', liquid: '#FDE68A' },
};

const WELL_ZONES_DESKTOP: Record<
  ElisaWellId,
  { rect: { x: number; y: number; width: number; height: number }; code: string; ar: string; en: string }
> = {
  blank: { rect: { x: 244, y: 68, width: 102, height: 146 }, code: 'Blank', ar: 'شاهد صفري', en: 'Blank' },
  nc: { rect: { x: 358, y: 68, width: 102, height: 146 }, code: 'NC', ar: 'شاهد سالب', en: 'Neg. Ctrl' },
  pc: { rect: { x: 472, y: 68, width: 102, height: 146 }, code: 'PC', ar: 'شاهد موجب', en: 'Pos. Ctrl' },
  sample: { rect: { x: 586, y: 68, width: 102, height: 146 }, code: 'S', ar: 'عينة المريض', en: 'Patient (S)' },
};

const WELL_ZONES_PORTRAIT: Record<
  ElisaWellId,
  { rect: { x: number; y: number; width: number; height: number }; code: string; ar: string; en: string }
> = {
  blank: { rect: { x: 18, y: 50, width: 94, height: 150 }, code: 'Blank', ar: 'صفري', en: 'Blank' },
  nc: { rect: { x: 115, y: 50, width: 94, height: 150 }, code: 'NC', ar: 'سالب', en: 'Neg' },
  pc: { rect: { x: 212, y: 50, width: 94, height: 150 }, code: 'PC', ar: 'موجب', en: 'Pos' },
  sample: { rect: { x: 309, y: 50, width: 94, height: 150 }, code: 'S', ar: 'المريض', en: 'Patient' },
};

const STRIP_WASH_DESKTOP = { x: 230, y: 48, width: 472, height: 174 };
const STRIP_WASH_PORTRAIT = { x: 10, y: 12, width: 400, height: 202 };

/**
 * Scene 1 — Tactile Direct-Manipulation Sandwich ELISA Pipetting, 37 °C Incubation & 3× Plate Wash.
 * Zero procedural action buttons:
 * - Drag the 100 µL Micropipette onto the Tip Box, Reagent Tubes, Microplate Wells, and Waste Bin.
 * - Drag the Plate Wash Bottle across the 4-well strip to execute 3 wash cycles.
 * - Only hardware switch (37 °C Incubator) and navigation CTA are buttons.
 */
export function SandwichElisaScene1({
  state,
  incubating37,
  onAttachFreshTip,
  onEjectTip,
  onAspirate,
  onDispenseWell,
  onStartIncubation37,
  onSelectWasher,
  onPerformWashCycle,
  onProceedToColorimetry,
}: SandwichElisaScene1Props) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB_H;
  const pipetteHome = isPortrait ? PIPETTE_HOME_PORTRAIT : PIPETTE_HOME_DESKTOP;
  const washerHome = isPortrait ? WASHER_HOME_PORTRAIT : WASHER_HOME_DESKTOP;
  const tipBoxZone = isPortrait ? TIP_BOX_PORTRAIT : TIP_BOX_DESKTOP;
  const wasteBinZone = isPortrait ? WASTE_BIN_PORTRAIT : WASTE_BIN_DESKTOP;
  const reagentZones = isPortrait ? REAGENT_ZONES_PORTRAIT : REAGENT_ZONES_DESKTOP;
  const wellZones = isPortrait ? WELL_ZONES_PORTRAIT : WELL_ZONES_DESKTOP;
  const stripWashZone = isPortrait ? STRIP_WASH_PORTRAIT : STRIP_WASH_DESKTOP;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{
    tool: 'pipette' | 'washer';
    pointerId: number;
    pos: Point2D;
  } | null>(null);
  const [washFlash, setWashFlash] = useState(false);

  const samplesReady = areSamplesDispensed(state);
  const hrpReady = isHrpDispensed(state);
  const washesComplete = state.washCycles >= ELISA_REQUIRED_WASH_CYCLES;

  const startToolDrag = (
    tool: 'pipette' | 'washer',
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (tool === 'washer' && !state.incubation37Complete) return;
    if (tool === 'washer' && state.activeTool !== 'washer') {
      onSelectWasher();
    }
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag({ tool, pointerId: e.pointerId, pos: pt });
    labAudio.playClick();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const pt = clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDrag((prev) => (prev ? { ...prev, pos: pt } : null));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      svgRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    const tipPt: Point2D = { x: drag.pos.x, y: drag.pos.y + 52 };

    if (drag.tool === 'pipette') {
      if (isPointInRect(tipPt, tipBoxZone) || isPointInRect(drag.pos, tipBoxZone)) {
        onAttachFreshTip();
      } else if (isPointInRect(tipPt, wasteBinZone) || isPointInRect(drag.pos, wasteBinZone)) {
        onEjectTip();
      } else {
        let hitReagent: ElisaReagentId | null = null;
        for (const rId of Object.keys(reagentZones) as ElisaReagentId[]) {
          if (isPointInRect(tipPt, reagentZones[rId].rect) || isPointInRect(drag.pos, reagentZones[rId].rect)) {
            hitReagent = rId;
            break;
          }
        }
        if (hitReagent) {
          onAspirate(hitReagent);
        } else {
          for (const wId of ELISA_WELL_IDS) {
            if (isPointInRect(tipPt, wellZones[wId].rect) || isPointInRect(drag.pos, wellZones[wId].rect)) {
              onDispenseWell(wId);
              break;
            }
          }
        }
      }
    } else if (drag.tool === 'washer') {
      if (isPointInRect(drag.pos, stripWashZone) && !washesComplete) {
        setWashFlash(true);
        onPerformWashCycle();
        window.setTimeout(() => setWashFlash(false), 420);
      }
    }

    setDrag(null);
  };

  const pipettePos = drag?.tool === 'pipette' ? drag.pos : pipetteHome;
  const washerPos = drag?.tool === 'washer' ? drag.pos : washerHome;

  const promptText = !samplesReady
    ? state.tipState === 'none'
      ? isAr
        ? '1. اسحب الماصة الدقيقة إلى صندوق الأطراف لتركيب طرف معقّم، ثم اسحب NC و PC و S إلى آبارها'
        : '1. Drag the Micropipette onto the Tip Box, then aspirate & dispense NC, PC, and S into wells'
      : state.loadedReagent
        ? isAr
          ? `اسحب الماصة المحمّلة (${state.loadedReagent.toUpperCase()}) وأسقطها فوق البئر المطابق`
          : `Drag loaded pipette (${state.loadedReagent.toUpperCase()}) over the matching well to dispense`
        : state.tipState === 'used'
          ? isAr
            ? 'اسحب الماصة إلى سلة النفايات لطرد الطرف المستعمل ثم التقط طرفاً جديداً'
            : 'Drag the pipette over the Waste Bin to eject the used tip before switching reagents'
          : isAr
            ? 'اسحب الماصة داخل أنبوب كاشف (NC أو PC أو S) لسحب 100 µL'
            : 'Drag the pipette into a reagent tube (NC, PC, or S) to aspirate 100 µL'
    : !hrpReady
      ? isAr
        ? '2. ركّب طرفاً نظيفاً بالماصة واسحب HRP لتوزيعه في NC و PC و S (اترك Blank فارغاً)'
        : '2. Mount a fresh tip, aspirate HRP-Conjugate, and dispense into NC, PC, and S'
      : !state.incubation37Complete
        ? incubating37
          ? isAr
            ? `جاري الحضن عند ${ELISA_INCUBATION_TEMP_C} °C — ${Math.round(state.incubation37Progress * ELISA_INCUBATION_MINUTES)} / ${ELISA_INCUBATION_MINUTES} د`
            : `Incubating at ${ELISA_INCUBATION_TEMP_C} °C — ${Math.round(state.incubation37Progress * ELISA_INCUBATION_MINUTES)} / ${ELISA_INCUBATION_MINUTES} min`
          : isAr
            ? `3. اضغط مفتاح الحاضنة ${ELISA_INCUBATION_TEMP_C} °C لبدء ارتباط شطيرة الأجسام المضادة`
            : `3. Press the ${ELISA_INCUBATION_TEMP_C} °C Incubator Switch to bind the antibody sandwich`
        : !washesComplete
          ? isAr
            ? `4. اسحب زجاجة الغسيل فوق شريط الآبار 3 مرات لإزالة HRP الحر (${state.washCycles}/3)`
            : `4. Drag the Plate Wash Bottle over the 4-well strip 3 times to rinse unbound HRP (${state.washCycles}/3)`
          : isAr
            ? 'اكتملت 3 دورات غسيل نظيفة! انتقل الآن إلى ركيزة TMB اللونية'
            : '3 clean wash cycles complete! Proceed to TMB chromogenic substrate';

  const loadedLiquidColor = state.loadedReagent
    ? reagentZones[state.loadedReagent].cap
    : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 px-3 sm:px-6 pb-2.5 pt-1 overflow-hidden">
      {/* Compact Guided Status Text */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 max-w-5xl w-full mx-auto">
        <p
          data-testid="elisa-s1-prompt"
          className={`text-xs font-bold leading-snug ${
            state.ncCrossContaminated
              ? 'text-rose-700'
              : washesComplete
                ? 'text-emerald-700'
                : 'text-slate-800'
          }`}
        >
          {promptText}
        </p>
        <span dir="ltr" className="font-lab-mono text-xs font-extrabold text-slate-600 tabular-nums shrink-0">
          {state.incubation37Progress > 0
            ? `37 °C · ${Math.round(state.incubation37Progress * ELISA_INCUBATION_MINUTES)}/${ELISA_INCUBATION_MINUTES}m · WASH ${state.washCycles}/3`
            : `TIP: ${state.tipState.toUpperCase()}`}
        </span>
      </div>

      {/* SINGLE-HERO TACTILE SVG BENCH (touch-none, draggable Micropipette & Wash Bottle) */}
      <div
        data-tour="elisa-pipette-dock"
        className="flex-1 min-h-0 w-full max-w-5xl mx-auto rounded-3xl bg-white/92 border border-slate-200/90 shadow-xs overflow-hidden relative flex items-center justify-center touch-none"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none select-none"
          role="application"
          aria-label={isAr ? 'منضدة التوزيع والغسيل لفحص إليزا' : 'Sandwich ELISA Pipetting & Washing Bench'}
        >
          <rect x="0" y="0" width={vbW} height={vbH} fill="#F8FAFC" />
          <rect
            x="0"
            y={isPortrait ? 224 : 366}
            width={vbW}
            height={isPortrait ? 336 : 64}
            fill="#E2E8F0"
          />

          {/* 4-WELL PRE-COATED MICROPLATE STRIP */}
          <g>
            <rect
              x={isPortrait ? 12 : 232}
              y={isPortrait ? 12 : 52}
              width={isPortrait ? 396 : 468}
              height={isPortrait ? 198 : 172}
              rx="22"
              fill={washFlash ? '#E0F2FE' : '#F1F5F9'}
              stroke={
                drag?.tool === 'washer' && isPointInRect(drag.pos, stripWashZone)
                  ? '#0284C7'
                  : '#CBD5E1'
              }
              strokeWidth="2.4"
            />
            <text
              x={isPortrait ? 210 : 466}
              y={isPortrait ? 36 : 72}
              textAnchor="middle"
              fill="#0F172A"
              fontSize={isPortrait ? 14.5 : 11}
              fontWeight="800"
            >
              {isAr ? 'شريط الآبار المطلي بالأجسام المضادة (4 آبار)' : 'Pre-Coated Capture Antibody Strip (4 Wells)'}
            </text>

            {ELISA_WELL_IDS.map((wId) => {
              const w = wellZones[wId];
              const well = state.wells[wId];
              const cx = w.rect.x + w.rect.width / 2;
              const liquidH = well.hrpAdded ? 64 : well.sampleAdded ? 42 : 0;
              const liquidFill = well.hrpAdded
                ? '#FDE68A'
                : wId === 'pc'
                  ? '#C7D2FE'
                  : wId === 'sample'
                    ? '#A7F3D0'
                    : '#BAE6FD';
              return (
                <g key={wId} data-testid={`elisa-well-${wId}`}>
                  <rect
                    x={w.rect.x + 4}
                    y={w.rect.y + (isPortrait ? 8 : 18)}
                    width={w.rect.width - 8}
                    height={isPortrait ? 140 : 118}
                    rx="14"
                    fill="#FFFFFF"
                    stroke={well.hrpAdded ? '#10B981' : well.sampleAdded ? '#0284C7' : '#CBD5E1'}
                    strokeWidth="2.2"
                  />
                  {/* Well Vessel */}
                  <rect
                    x={cx - 26}
                    y={w.rect.y + (isPortrait ? 40 : 44)}
                    width="52"
                    height="74"
                    rx="10"
                    fill="#F8FAFC"
                    stroke="#94A3B8"
                    strokeWidth="2"
                  />
                  {liquidH > 0 && (
                    <rect
                      x={cx - 24}
                      y={w.rect.y + (isPortrait ? 112 : 116) - liquidH}
                      width="48"
                      height={liquidH}
                      rx="8"
                      fill={liquidFill}
                    />
                  )}
                  <text
                    x={cx}
                    y={w.rect.y + (isPortrait ? 30 : 34)}
                    textAnchor="middle"
                    direction="ltr"
                    unicodeBidi="isolate"
                    fill="#0F172A"
                    fontSize={isPortrait ? 15 : 11.5}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {w.code}
                  </text>
                  <text
                    x={cx}
                    y={w.rect.y + (isPortrait ? 136 : 131)}
                    textAnchor="middle"
                    fill="#334155"
                    fontSize={isPortrait ? 12.5 : 9}
                    fontWeight="700"
                  >
                    {well.hrpAdded ? '+HRP ✓' : well.sampleAdded ? `${w.code} ✓` : isAr ? w.ar : w.en}
                  </text>
                </g>
              );
            })}
          </g>

          {/* STERILE TIP BOX */}
          <g data-testid="elisa-tip-box-zone">
            <rect
              x={tipBoxZone.x}
              y={tipBoxZone.y}
              width={tipBoxZone.width}
              height={tipBoxZone.height}
              rx="16"
              fill={state.tipState === 'none' ? '#E0F2FE' : '#FFFFFF'}
              stroke={state.tipState === 'none' ? '#0284C7' : '#CBD5E1'}
              strokeWidth="2.4"
            />
            {[0, 1, 2].map((i) => (
              <circle
                key={i}
                cx={tipBoxZone.x + (isPortrait ? 24 + i * 24 : 26 + i * 24)}
                cy={tipBoxZone.y + (isPortrait ? 44 : 42)}
                r="6.5"
                fill="#0284C7"
                opacity="0.8"
              />
            ))}
            {[0, 1, 2].map((i) => (
              <circle
                key={`b-${i}`}
                cx={tipBoxZone.x + (isPortrait ? 24 + i * 24 : 26 + i * 24)}
                cy={tipBoxZone.y + (isPortrait ? 70 : 66)}
                r="6.5"
                fill="#38BDF8"
                opacity="0.7"
              />
            ))}
            {!isPortrait && (
              <>
                <circle cx={tipBoxZone.x + 98} cy={tipBoxZone.y + 42} r="6.5" fill="#0284C7" opacity="0.8" />
                <circle cx={tipBoxZone.x + 98} cy={tipBoxZone.y + 66} r="6.5" fill="#38BDF8" opacity="0.7" />
              </>
            )}
            <text
              x={tipBoxZone.x + tipBoxZone.width / 2}
              y={tipBoxZone.y + (isPortrait ? 116 : 98)}
              textAnchor="middle"
              fill="#0369A1"
              fontSize={isPortrait ? 14 : 11}
              fontWeight="800"
            >
              {isPortrait ? (isAr ? 'الأطراف' : 'Tip Box') : isAr ? 'صندوق الأطراف' : 'Sterile Tip Box'}
            </text>
          </g>

          {/* TIP EJECTOR WASTE BIN */}
          <g data-testid="elisa-waste-bin-zone">
            <rect
              x={wasteBinZone.x}
              y={wasteBinZone.y}
              width={wasteBinZone.width}
              height={wasteBinZone.height}
              rx="16"
              fill={state.tipState === 'used' ? '#FEF3C7' : '#FFFFFF'}
              stroke={state.tipState === 'used' ? '#D97706' : '#CBD5E1'}
              strokeWidth="2.4"
            />
            <path
              d={`M ${wasteBinZone.x + 22} ${wasteBinZone.y + 34} L ${wasteBinZone.x + wasteBinZone.width - 22} ${wasteBinZone.y + 34} L ${wasteBinZone.x + wasteBinZone.width - 28} ${wasteBinZone.y + 82} L ${wasteBinZone.x + 28} ${wasteBinZone.y + 82} Z`}
              fill="#F59E0B"
              opacity="0.25"
              stroke="#B45309"
              strokeWidth="2"
            />
            <text
              x={wasteBinZone.x + wasteBinZone.width / 2}
              y={wasteBinZone.y + (isPortrait ? 116 : 98)}
              textAnchor="middle"
              fill="#92400E"
              fontSize={isPortrait ? 14 : 11}
              fontWeight="800"
            >
              {isPortrait ? (isAr ? 'الطرد' : 'Waste') : isAr ? 'سلة طرد الطرف' : 'Tip Waste Bin'}
            </text>
          </g>

          {/* 4 REAGENT TUBES (NC, PC, S, HRP) */}
          {(Object.keys(reagentZones) as ElisaReagentId[]).map((rId) => {
            const rz = reagentZones[rId];
            const cx = rz.rect.x + rz.rect.width / 2;
            const active = state.loadedReagent === rId;
            return (
              <g key={rId} data-testid={`elisa-reagent-${rId}`}>
                <rect
                  x={rz.rect.x}
                  y={rz.rect.y}
                  width={rz.rect.width}
                  height={rz.rect.height}
                  rx="14"
                  fill={active ? '#EFF6FF' : '#FFFFFF'}
                  stroke={active ? '#0284C7' : '#CBD5E1'}
                  strokeWidth="2.2"
                />
                <rect x={cx - 13} y={rz.rect.y + 12} width="26" height="10" rx="3" fill={rz.cap} />
                <rect x={cx - 15} y={rz.rect.y + 22} width="30" height="46" rx="6" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.8" />
                <rect x={cx - 13} y={rz.rect.y + 38} width="26" height="28" rx="4" fill={rz.liquid} />
                <text
                  x={cx}
                  y={rz.rect.y + (isPortrait ? 94 : 84)}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill="#0F172A"
                  fontSize={isPortrait ? 15.5 : 11}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {rz.code}
                </text>
                <text
                  x={cx}
                  y={rz.rect.y + (isPortrait ? 115 : 100)}
                  textAnchor="middle"
                  fill="#334155"
                  fontSize={isPortrait ? 12.5 : 9}
                  fontWeight="700"
                >
                  {isAr ? rz.ar : rz.en}
                </text>
              </g>
            );
          })}

          {/* DRAGGABLE PLATE WASH BOTTLE (Active after 37 °C incubation) */}
          <g
            data-testid="elisa-washer-tool"
            data-tour="elisa-washer-btn"
            transform={`translate(${washerPos.x}, ${washerPos.y}) rotate(${drag?.tool === 'washer' ? -36 : 0}) scale(${isPortrait ? 0.88 : 1})`}
            onPointerDown={(e) => startToolDrag('washer', e)}
            className={
              !state.incubation37Complete || washesComplete
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-54" y="-88" width="108" height="176" fill="transparent" />
            <path d="M 0 -58 C 0 -86, -34 -88, -42 -68" fill="none" stroke="#0284C7" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="-16" y="-60" width="32" height="14" rx="4" fill="#0369A1" />
            <rect x="-32" y="-46" width="64" height="108" rx="14" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.4" />
            <rect x="-28" y="-10" width="56" height="68" rx="10" fill="#BAE6FD" opacity="0.85" />
            <text
              x="0"
              y="22"
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0369A1"
              fontSize={isPortrait ? 14 : 10.5}
              fontFamily={isAr ? undefined : 'JetBrains Mono, monospace'}
              fontWeight="800"
            >
              {isAr ? 'غسيل' : 'WASH'}
            </text>
            <text
              x="0"
              y="40"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize={isPortrait ? 13 : 9.5}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {state.washCycles}/3
            </text>
            {drag?.tool !== 'washer' && (
              <text
                x="0"
                y="84"
                textAnchor="middle"
                fill="#0369A1"
                fontSize={isPortrait ? 15 : 11}
                fontWeight="800"
              >
                {isAr ? 'الغسيل' : 'Wash'}
              </text>
            )}
          </g>

          {/* DRAGGABLE 100 µL MICROPIPETTE (Top Layer) */}
          <g
            data-testid="elisa-pipette-tool"
            transform={`translate(${pipettePos.x}, ${pipettePos.y}) rotate(${drag?.tool === 'pipette' ? -8 : 0}) scale(${isPortrait ? 0.92 : 1})`}
            onPointerDown={(e) => startToolDrag('pipette', e)}
            className={
              state.incubation37Complete
                ? 'opacity-45 cursor-default'
                : 'cursor-grab active:cursor-grabbing'
            }
          >
            <rect x="-48" y="-92" width="96" height="184" fill="transparent" />
            <rect x="-8" y="-82" width="16" height="16" rx="4" fill="#0284C7" />
            <rect x="-15" y="-66" width="30" height="72" rx="10" fill="#0F172A" stroke="#334155" strokeWidth="2" />
            <rect x="-11" y="-44" width="22" height="24" rx="4" fill="#1E293B" />
            <text
              x="0"
              y="-28"
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#38BDF8"
              fontSize={isPortrait ? 10 : 8}
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              100
            </text>
            <path d="M -8 6 L 8 6 L 5 36 L -5 36 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.4" />
            {state.tipState !== 'none' && (
              <g>
                <path
                  d="M -6 36 L 6 36 L 2 66 L -2 66 Z"
                  fill={state.tipState === 'used' ? '#FEF3C7' : '#E0F2FE'}
                  stroke={state.tipState === 'used' ? '#D97706' : '#0284C7'}
                  strokeWidth="1.6"
                />
                {loadedLiquidColor && (
                  <path d="M -4 46 L 4 46 L 2 64 L -2 64 Z" fill={loadedLiquidColor} opacity="0.9" />
                )}
              </g>
            )}
            {drag?.tool !== 'pipette' && (
              <text
                x="0"
                y="88"
                textAnchor="middle"
                fill="#0F172A"
                fontSize={isPortrait ? 14.5 : 11}
                fontWeight="800"
              >
                {isAr ? 'ماصة 100µL' : '100µL'}
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Hardware Switch (37 °C Incubator) + Navigation Footer ONLY */}
      <div className="shrink-0 max-w-5xl w-full mx-auto flex items-center justify-between gap-2 pb-0.5">
        <button
          type="button"
          data-testid="elisa-incubate37-btn"
          onClick={onStartIncubation37}
          disabled={!hrpReady || incubating37 || state.incubation37Complete}
          className={`h-11 px-4 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            state.incubation37Complete
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
              : !hrpReady || incubating37
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-sky-600 hover:bg-sky-700 border-sky-700 text-white shadow-sm'
          }`}
        >
          <Thermometer className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {state.incubation37Complete
              ? isAr
                ? 'تم الحضن 37 °C ✓'
                : '37 °C Incubated ✓'
              : incubating37
                ? isAr
                  ? 'حضن 37 °C...'
                  : 'Incubating 37 °C...'
                : isAr
                  ? 'تشغيل حاضنة 37 °C'
                  : 'Run 37 °C Incubator'}
          </span>
        </button>

        <button
          type="button"
          data-testid="elisa-to-scene2-btn"
          onClick={onProceedToColorimetry}
          disabled={!state.incubation37Complete}
          className={`h-11 px-4 rounded-xl border text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            !state.incubation37Complete
              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              : washesComplete
                ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-700 text-white shadow-sm'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
          }`}
        >
          {state.incubation37Complete && !washesComplete ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isAr ? 'التالي: TMB والإيقاف' : 'Next: TMB & Stop'}</span>
          <ForwardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

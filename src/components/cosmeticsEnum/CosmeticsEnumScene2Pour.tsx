import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Flame } from 'lucide-react';
import {
  allFourPlatesIncubated,
  COSM_PLATE_META,
  COSM_PLATE_ORDER,
  CosmIncubatorChamberId,
  CosmMediumId,
  CosmPlateId,
  CosmScene2State,
  isWaterBathSafeForPouring,
} from '../../engine/cosmeticsEnumEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  CosmEnumSvgDefs,
  DualTempIncubatorSvg,
  EugonTubeSvg,
  MicropipetteSvg,
  MoltenAgarBottleSvg,
  PourPetriDishSvg,
  svgTextDir,
  TipBoxSvg,
  TipWasteBinSvg,
  WaterBathSvg,
} from './CosmeticsEnumVisuals';

interface CosmeticsEnumScene2Props {
  state: CosmScene2State;
  onAttachTip: () => void;
  onEjectTip: () => void;
  onAspirateAliquot: (dilution: '10-1' | '10-2') => void;
  onDispenseAliquot: (plateId: CosmPlateId) => void;
  onSetWaterBathTemp: (tempC: number) => void;
  onPourMoltenAgar: (medium: CosmMediumId, plateId: CosmPlateId) => void;
  onSwirlPlate: (plateId: CosmPlateId, deltaPct: number, speedPxPerFrame: number) => void;
  onLoadIncubator: (plateId: CosmPlateId, chamber: CosmIncubatorChamberId) => void;
  onAdvanceIncubation: (deltaPct: number) => void;
  onAdvanceToScene3: () => void;
}

type DragKind =
  | 'none'
  | 'pipette'
  | 'slider'
  | 'bottle-tsa'
  | 'bottle-sda'
  | `plate-${CosmPlateId}`;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function CosmeticsEnumScene2Pour({
  state,
  onAttachTip,
  onEjectTip,
  onAspirateAliquot,
  onDispenseAliquot,
  onSetWaterBathTemp,
  onPourMoltenAgar,
  onSwirlPlate,
  onLoadIncubator,
  onAdvanceIncubation,
  onAdvanceToScene3,
}: CosmeticsEnumScene2Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Automatically run dual-temperature incubation once all 4 swirled plates are seated
  const allIncubated = allFourPlatesIncubated(state);
  useEffect(() => {
    if (!allIncubated || state.incubationDone) return;
    const timer = window.setInterval(() => {
      onAdvanceIncubation(14);
    }, 260);
    return () => window.clearInterval(timer);
  }, [allIncubated, state.incubationDone, onAdvanceIncubation]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragKind, setDragKind] = useState<DragKind>('none');
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastMoveRef = useRef<{ x: number; y: number } | null>(null);
  const lastSoundTsRef = useRef(0);

  const vbW = isMobile ? 420 : 960;
  const vbH = isMobile ? 660 : 520;

  const layout = isMobile
    ? {
        plateRadius: 27,
        plates: {
          'tsa-10-1': { x: 58, y: 66 },
          'tsa-10-2': { x: 159, y: 66 },
          'sda-10-1': { x: 261, y: 66 },
          'sda-10-2': { x: 362, y: 66 },
        } as Record<CosmPlateId, { x: number; y: number }>,
        waterBath: { x: 14, y: 128, w: 392, h: 126 },
        tsaBottle: { x: 128, y: 186 },
        sdaBottle: { x: 292, y: 186 },
        incubator: { x: 14, y: 266, w: 392, h: 120 },
        trayY: 400,
        tube1: { x: 56, y: 522 },
        tube2: { x: 132, y: 522 },
        pipetteHome: { x: 226, y: 514 },
        tipBox: { x: 342, y: 472 },
        wasteBin: { x: 342, y: 574 },
      }
    : {
        plateRadius: 34,
        plates: {
          'tsa-10-1': { x: 120, y: 112 },
          'tsa-10-2': { x: 256, y: 112 },
          'sda-10-1': { x: 120, y: 242 },
          'sda-10-2': { x: 256, y: 242 },
        } as Record<CosmPlateId, { x: number; y: number }>,
        waterBath: { x: 366, y: 56, w: 280, h: 240 },
        tsaBottle: { x: 446, y: 162 },
        sdaBottle: { x: 566, y: 162 },
        incubator: { x: 672, y: 56, w: 270, h: 240 },
        trayY: 332,
        tube1: { x: 118, y: 426 },
        tube2: { x: 230, y: 426 },
        pipetteHome: { x: 416, y: 426 },
        tipBox: { x: 616, y: 428 },
        wasteBin: { x: 786, y: 428 },
      };

  const allAliquotsAdded = COSM_PLATE_ORDER.every((id) => state.aliquotsAdded[id]);
  const allAgarPoured = COSM_PLATE_ORDER.every((id) => state.agarPoured[id]);
  const allSwirled = COSM_PLATE_ORDER.every((id) => state.swirlDone[id]);
  const bathSafe = isWaterBathSafeForPouring(state.waterBathTempC);

  const getStepHint = (): string => {
    if (!allAliquotsAdded) {
      if (!state.pipetteHasTip) {
        return isAr
          ? '١. ركّب طرفاً معقماً ثم انقل 1.0 mL من 10⁻¹ إلى TSA 10⁻¹ و SDA 10⁻¹ (ثم بدّل الطرف لـ 10⁻²).'
          : '1. Attach a sterile tip and pipette 1.0 mL of 10⁻¹ into TSA 10⁻¹ & SDA 10⁻¹ (swap tip for 10⁻²).';
      }
      if (!state.aliquotsAdded['tsa-10-1'] || !state.aliquotsAdded['sda-10-1']) {
        return isAr
          ? 'انقل 1.0 mL من أنبوب 10⁻¹ إلى طبقي TSA 10⁻¹ و SDA 10⁻¹ الفارغين.'
          : 'Pipette 1.0 mL from 10⁻¹ into empty TSA 10⁻¹ and SDA 10⁻¹ dishes.';
      }
      if (state.pipetteTipForDilution === '10-1') {
        return isAr
          ? 'أفرغ الطرف المستعمل في حاوية الأطراف الحمراء وركّب طرفاً جديداً لتخفيف 10⁻² (منعاً للتلوث المتبادل).'
          : 'Eject the 10⁻¹ tip in the red bin and attach a fresh tip before aspirating 10⁻².';
      }
      return isAr
        ? 'انقل 1.0 mL من أنبوب 10⁻² إلى طبقي TSA 10⁻² و SDA 10⁻² الفارغين.'
        : 'Pipette 1.0 mL from 10⁻² into empty TSA 10⁻² and SDA 10⁻² dishes.';
    }
    if (!bathSafe && !allAgarPoured) {
      return isAr
        ? `٢. حرارة الحمام المائي ${state.waterBathTempC} °C ساخنة! اسحب شريط الحرارة لخفض الآغار المصهور إلى 44–46 °C.`
        : `2. Water Bath is ${state.waterBathTempC} °C (Too Hot)! Slide the temperature bar into the safe 44–46 °C zone.`;
    }
    if (!allAgarPoured) {
      return isAr
        ? '٣. اسحب زجاجة TSA + Neutralizers لصبها في طبقي TSA، وزجاجة SDA + Chloramphenicol في طبقي SDA.'
        : '3. Drag TSA + Neutralizers over TSA dishes and SDA + Chloramphenicol over SDA dishes to pour.';
    }
    if (!allSwirled) {
      return isAr
        ? '٤. أمسك كل طبق مصبوب وحرّكه برفق بحركة رقم ثمانية (∞) لمزج العينة دون تطاير الآغار على الغطاء.'
        : '4. Grab each poured dish and swirl gently in a figure-8 (∞) motion without splashing the lid.';
    }
    if (!allIncubated) {
      return isAr
        ? '٥. اسحب طبقي TSA إلى حجرة 32.5 °C (72 ساعة) وطبقي SDA إلى حجرة 25 °C (3–5 أيام).'
        : '5. Drag TSA plates into the 32.5 °C chamber (72 h) and SDA plates into the 25 °C chamber (3–5 d).';
    }
    if (!state.incubationDone) {
      return isAr
        ? `جاري الحضن المزدوج (32.5 °C لـ ISO 21149 و 25 °C لـ ISO 16212)... ${state.incubationPct}%`
        : `Dual incubation running (32.5 °C ISO 21149 & 25 °C ISO 16212)... ${state.incubationPct}%`;
    }
    return isAr
      ? 'اكتمل الحضن وظهرت المستعمرات ✓ — انتقل الآن لعدّاد المستعمرات وتقييم ISO 17516.'
      : 'Incubation complete ✓ — proceed to Dark-Field Colony Counter & ISO 17516 Verdict.';
  };

  const updateTempFromSvgX = (svgX: number) => {
    const trackLeft = layout.waterBath.x + 18;
    const trackWidth = layout.waterBath.w - 36;
    const norm = Math.max(0, Math.min(1, (svgX - trackLeft) / trackWidth));
    const tempC = 42 + norm * (60 - 42);
    onSetWaterBathTemp(tempC);
  };

  const startDrag = (kind: DragKind, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    const svg = svgRef.current;
    if (!svg) return;
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDragKind(kind);
    setDragPos(pt);
    lastMoveRef.current = pt;
    if (kind === 'slider') {
      updateTempFromSvgX(pt.x);
    } else {
      labAudio.playSoftPop();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragKind === 'none') return;
    const svg = svgRef.current;
    if (!svg) return;
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDragPos(pt);

    if (dragKind === 'slider') {
      updateTempFromSvgX(pt.x);
      return;
    }

    // Gentle figure-8 swirl when dragging an agar-poured, un-swirled plate
    if (dragKind.startsWith('plate-')) {
      const plateId = dragKind.replace('plate-', '') as CosmPlateId;
      if (state.agarPoured[plateId] && !state.swirlDone[plateId]) {
        const prev = lastMoveRef.current;
        if (prev) {
          const stepDist = dist(pt.x, pt.y, prev.x, prev.y);
          if (stepDist > 4) {
            onSwirlPlate(plateId, Math.min(16, stepDist * 0.42), stepDist);
            const now = Date.now();
            if (now - lastSoundTsRef.current > 320 && stepDist <= 46) {
              lastSoundTsRef.current = now;
              labAudio.playSoftPop();
            }
            lastMoveRef.current = pt;
          }
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragKind === 'none') return;
    const svg = svgRef.current;
    const pt = svg ? clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH) : dragPos;

    if (dragKind === 'pipette') {
      const tipX = pt.x;
      const tipY = pt.y + 42;
      if (!state.pipetteHasTip && dist(tipX, tipY, layout.tipBox.x, layout.tipBox.y) < 66) {
        onAttachTip();
      } else if (state.pipetteHasTip && dist(tipX, tipY, layout.wasteBin.x, layout.wasteBin.y) < 66) {
        onEjectTip();
      } else if (dist(tipX, tipY, layout.tube1.x, layout.tube1.y) < 62) {
        onAspirateAliquot('10-1');
      } else if (dist(tipX, tipY, layout.tube2.x, layout.tube2.y) < 62) {
        onAspirateAliquot('10-2');
      } else {
        for (const pId of COSM_PLATE_ORDER) {
          const p = layout.plates[pId];
          if (dist(tipX, tipY, p.x, p.y) < layout.plateRadius + 28) {
            onDispenseAliquot(pId);
            break;
          }
        }
      }
    } else if (dragKind === 'bottle-tsa' || dragKind === 'bottle-sda') {
      const medium: CosmMediumId = dragKind === 'bottle-tsa' ? 'tsa' : 'sda';
      for (const pId of COSM_PLATE_ORDER) {
        const p = layout.plates[pId];
        if (dist(pt.x, pt.y, p.x, p.y) < layout.plateRadius + 36) {
          onPourMoltenAgar(medium, pId);
          break;
        }
      }
    } else if (dragKind.startsWith('plate-')) {
      const plateId = dragKind.replace('plate-', '') as CosmPlateId;
      if (state.swirlDone[plateId] && !state.incubatedPlates[plateId]) {
        const inc = layout.incubator;
        if (
          pt.x >= inc.x - 16 &&
          pt.x <= inc.x + inc.w + 16 &&
          pt.y >= inc.y - 16 &&
          pt.y <= inc.y + inc.h + 16
        ) {
          const midX = inc.x + inc.w / 2;
          const chamber: CosmIncubatorChamberId = pt.x < midX ? 'bacteria-32-5' : 'fungi-25';
          onLoadIncubator(plateId, chamber);
        }
      }
    }

    setDragKind('none');
    lastMoveRef.current = null;
  };

  const isHoveringPlateForBottle =
    (dragKind === 'bottle-tsa' || dragKind === 'bottle-sda') &&
    COSM_PLATE_ORDER.some((pId) => dist(dragPos.x, dragPos.y, layout.plates[pId].x, layout.plates[pId].y) < 62);

  const benchHeader = isAr
    ? 'طاولة الصب المصهور 45 °C (Pour-Plate) والحاضنة الثنائية'
    : '45 °C Pour-Plate Bench & Dual-Temperature Incubator';
  const trayHeader = isAr ? 'التخفيفات (10⁻¹ / 10⁻²) والماصة المعقمة' : 'Dilutions (10⁻¹ / 10⁻²) & Sterile Pipette';

  return (
    <div
      data-testid="cosmetics-enum-scene2"
      data-tour="cosmetics-enum-scene2-pour"
      className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden"
    >
      {/* Active Instruction Banner */}
      <div className="shrink-0 bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Flame className="w-4 h-4 text-amber-600 shrink-0" />
          <p className="text-xs sm:text-sm font-extrabold text-slate-800 leading-snug line-clamp-2">
            {getStepHint()}
          </p>
        </div>
        {state.completed && (
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="cosmetics-enum-next-scene3"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'المرحلة 3: عدّ المستعمرات' : 'Stage 3: Colony Counter'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Tactile Interactive SVG Workspace */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          direction="ltr"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full max-w-[1040px] touch-none select-none rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs"
        >
          <CosmEnumSvgDefs />

          {/* Top Hero Bench Surface (~58% height) */}
          <rect x="0" y="0" width={vbW} height={layout.trayY} fill="#F8FAFC" />
          <rect x="0" y={layout.trayY - 6} width={vbW} height="6" fill="#E2E8F0" />
          <text
            x={vbW / 2}
            y="18"
            textAnchor="middle"
            fontSize={isMobile ? '11' : '12.5'}
            fontWeight="900"
            fill="#0F172A"
            direction={svgTextDir(benchHeader)}
          >
            {benchHeader}
          </text>

          {/* Bottom Equipment Tray (~42% height) */}
          <rect x="0" y={layout.trayY} width={vbW} height={vbH - layout.trayY} fill="#F1F5F9" />
          <text
            x={vbW / 2}
            y={layout.trayY + 15}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            fill="#475569"
            direction={svgTextDir(trayHeader)}
          >
            {trayHeader}
          </text>

          {/* 1. Thermostatic Water Bath with Tactile Temperature Slider */}
          <WaterBathSvg
            x={layout.waterBath.x}
            y={layout.waterBath.y}
            width={layout.waterBath.w}
            height={layout.waterBath.h}
            tempC={state.waterBathTempC}
            sliderDragging={dragKind === 'slider'}
            onSliderPointerDown={(e) => startDrag('slider', e)}
            isAr={isAr}
          />

          {/* 2. Dual-Temperature Incubator (32.5 °C / 25 °C) */}
          <DualTempIncubatorSvg
            x={layout.incubator.x}
            y={layout.incubator.y}
            width={layout.incubator.w}
            height={layout.incubator.h}
            incubatedPlates={state.incubatedPlates}
            incubationPct={state.incubationPct}
            incubationDone={state.incubationDone}
            highlightBacteria={
              dragKind === 'plate-tsa-10-1' ||
              dragKind === 'plate-tsa-10-2' ||
              (allSwirled && (!state.incubatedPlates['tsa-10-1'] || !state.incubatedPlates['tsa-10-2']))
            }
            highlightFungi={
              dragKind === 'plate-sda-10-1' ||
              dragKind === 'plate-sda-10-2' ||
              (allSwirled && (!state.incubatedPlates['sda-10-1'] || !state.incubatedPlates['sda-10-2']))
            }
            isAr={isAr}
          />

          {/* 3. Four Pour-Plate Petri Dishes (TSA 10⁻¹, TSA 10⁻², SDA 10⁻¹, SDA 10⁻²) */}
          {COSM_PLATE_ORDER.map((plateId) => {
            if (state.incubatedPlates[plateId]) return null;
            const home = layout.plates[plateId];
            const isDragging = dragKind === `plate-${plateId}`;
            const meta = COSM_PLATE_META[plateId];
            const canGrabPlate = state.agarPoured[plateId];
            const needsAliquot =
              !state.aliquotsAdded[plateId] &&
              ((state.pipetteLoadedDilution === '10-1' && plateId.endsWith('10-1')) ||
                (state.pipetteLoadedDilution === '10-2' && plateId.endsWith('10-2')));
            const needsPour =
              state.aliquotsAdded[plateId] && !state.agarPoured[plateId] && bathSafe;
            const needsSwirl = state.agarPoured[plateId] && !state.swirlDone[plateId];
            const needsIncubate = state.swirlDone[plateId] && !state.incubatedPlates[plateId];

            return (
              <g
                key={plateId}
                data-testid={`scene2-plate-${plateId}`}
                onPointerDown={canGrabPlate ? (e) => startDrag(`plate-${plateId}`, e) : undefined}
              >
                <PourPetriDishSvg
                  x={isDragging ? dragPos.x : home.x}
                  y={isDragging ? dragPos.y : home.y}
                  radius={layout.plateRadius}
                  plateId={plateId}
                  label={meta.shortLabel}
                  hasAliquot={state.aliquotsAdded[plateId]}
                  hasAgar={state.agarPoured[plateId]}
                  swirlPct={state.swirlPct[plateId]}
                  swirlDone={state.swirlDone[plateId]}
                  highlight={needsAliquot || needsPour || needsSwirl || needsIncubate}
                  dragging={isDragging}
                />
              </g>
            );
          })}

          {/* 4. Molten Agar Bottles (TSA + Neutralizers & SDA + Chloramphenicol) */}
          <g
            data-testid="scene2-bottle-tsa"
            onPointerDown={(e) => startDrag('bottle-tsa', e)}
          >
            <MoltenAgarBottleSvg
              x={dragKind === 'bottle-tsa' ? dragPos.x : layout.tsaBottle.x}
              y={dragKind === 'bottle-tsa' ? dragPos.y : layout.tsaBottle.y}
              medium="tsa"
              tilted={dragKind === 'bottle-tsa' && isHoveringPlateForBottle}
              pouring={dragKind === 'bottle-tsa' && isHoveringPlateForBottle && bathSafe}
              highlight={
                allAliquotsAdded &&
                bathSafe &&
                (!state.agarPoured['tsa-10-1'] || !state.agarPoured['tsa-10-2'])
              }
              dragging={dragKind === 'bottle-tsa'}
            />
          </g>

          <g
            data-testid="scene2-bottle-sda"
            onPointerDown={(e) => startDrag('bottle-sda', e)}
          >
            <MoltenAgarBottleSvg
              x={dragKind === 'bottle-sda' ? dragPos.x : layout.sdaBottle.x}
              y={dragKind === 'bottle-sda' ? dragPos.y : layout.sdaBottle.y}
              medium="sda"
              tilted={dragKind === 'bottle-sda' && isHoveringPlateForBottle}
              pouring={dragKind === 'bottle-sda' && isHoveringPlateForBottle && bathSafe}
              highlight={
                allAliquotsAdded &&
                bathSafe &&
                (!state.agarPoured['sda-10-1'] || !state.agarPoured['sda-10-2'])
              }
              dragging={dragKind === 'bottle-sda'}
            />
          </g>

          {/* 5. Bottom Tray: 10⁻¹ & 10⁻² Tubes, Tip Box, Waste Bin */}
          <g data-testid="scene2-tube-10-1">
            <EugonTubeSvg
              x={layout.tube1.x}
              y={layout.tube1.y}
              code="10⁻¹"
              hasGlassBeads
              homogenized
              filledMl={9}
              highlight={
                state.pipetteHasTip &&
                !state.pipetteLoadedDilution &&
                (!state.aliquotsAdded['tsa-10-1'] || !state.aliquotsAdded['sda-10-1'])
              }
            />
          </g>
          <g data-testid="scene2-tube-10-2">
            <EugonTubeSvg
              x={layout.tube2.x}
              y={layout.tube2.y}
              code="10⁻²"
              hasGlassBeads={false}
              homogenized
              filledMl={10}
              highlight={
                state.pipetteHasTip &&
                state.pipetteTipForDilution !== '10-1' &&
                !state.pipetteLoadedDilution &&
                (!state.aliquotsAdded['tsa-10-2'] || !state.aliquotsAdded['sda-10-2'])
              }
            />
          </g>

          <TipBoxSvg
            x={layout.tipBox.x}
            y={layout.tipBox.y}
            highlight={!allAliquotsAdded && !state.pipetteHasTip}
            isAr={isAr}
          />
          <TipWasteBinSvg
            x={layout.wasteBin.x}
            y={layout.wasteBin.y}
            highlight={
              state.aliquotsAdded['tsa-10-1'] &&
              state.aliquotsAdded['sda-10-1'] &&
              state.pipetteTipForDilution === '10-1'
            }
            isAr={isAr}
          />

          {/* 6. Micropipette (rendered on top when dragging) */}
          <g
            data-testid="scene2-pipette"
            onPointerDown={(e) => startDrag('pipette', e)}
          >
            <MicropipetteSvg
              x={dragKind === 'pipette' ? dragPos.x : layout.pipetteHome.x}
              y={dragKind === 'pipette' ? dragPos.y : layout.pipetteHome.y}
              hasTip={state.pipetteHasTip}
              loaded={state.pipetteLoadedDilution !== null}
              loadedLabel={state.pipetteLoadedDilution === '10-1' ? '10⁻¹' : '10⁻²'}
              dragging={dragKind === 'pipette'}
              highlight={!allAliquotsAdded}
              label={isAr ? 'ماصة 1.0 mL' : '1.0 mL Pipette'}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}

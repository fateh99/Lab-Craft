import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  USP81_DISPENSE_VOL_UL,
  USP81_PLATE_RADIUS_MM,
  USP81_WELL_DIAMETER_MM,
  USP81_WELL_SPECS,
  Usp81PlateOrientation,
  Usp81State,
  Usp81WellId,
  areAllWellsFilled,
  getUsp81Profile,
  getUsp81WellSpec,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  distance2D,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface Usp81Scene2PipettingProps {
  state: Usp81State;
  onAttachTip: () => void;
  onEjectTip: () => void;
  onAspirateVial: (vialId: Usp81WellId) => 'aspirated' | 'no-tip' | 'already-loaded' | 'cross-contamination';
  onDispenseWell: (wellId: Usp81WellId) => 'dispensed' | 'empty-pipette' | 'already-filled' | 'wrong-well';
  onChangePlateOrientation: (orientation: Usp81PlateOrientation) => void;
  onLoadPlateIntoIncubator: () => void;
  onProceedToScene3: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

type ActiveDrag =
  | { kind: 'pipette'; pos: Point2D }
  | { kind: 'plate'; pos: Point2D };

const DESKTOP_VB = { width: 820, height: 410 } as const;

/**
 * Scene 2 — Pipetting Standards (S1, S2, S3) & Sample (U) (100 µL each) + Incubation (35 °C / 30 °C).
 * - Zero procedural action buttons (strict tactilePolicy.ts compliance).
 * - Drag micropipette to Sterile Tip Box -> Vial -> matching Well -> Tip Eject Bin.
 * - Cross-contamination penalty if reusing tip across different vials.
 * - Drag closed filled plate into Incubator to grow Zones of Inhibition.
 */
export function Usp81Scene2Pipetting({
  state,
  onAttachTip,
  onEjectTip,
  onAspirateVial,
  onDispenseWell,
  onChangePlateOrientation,
  onLoadPlateIntoIncubator,
  onProceedToScene3,
  onWarn,
}: Usp81Scene2PipettingProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';

  const profile = getUsp81Profile(state.mode);
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;

  const lastActionAtRef = useRef(0);
  const allFilled = areAllWellsFilled(state);

  // Responsive coordinates: Top Zone (~55% plate/incubator), Bottom Zone (~45% tools & vials)
  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        plate: { cx: 210, cy: 156, r: 102 },
        tray: { x: 12, y: 282, width: 396, height: 268 },
        tipBox: { x: 24, y: 312, width: 112, height: 76 } as Rect2D,
        pipetteHome: { x: 210, y: 350 },
        ejectBin: { x: 284, y: 312, width: 112, height: 76 } as Rect2D,
        vials: {
          S1: { x: 64, y: 472 },
          S2: { x: 161, y: 472 },
          U1: { x: 259, y: 472 },
          U2: { x: 356, y: 472 },
        } as Record<Usp81WellId, Point2D>,
        incubator: { x: 32, y: 306, width: 356, height: 224 } as Rect2D,
      };
    }
    return {
      plate: { cx: 222, cy: 158, r: 108 },
      tray: { x: 14, y: 290, width: 792, height: 110 },
      tipBox: { x: 24, y: 304, width: 112, height: 84 } as Rect2D,
      pipetteHome: { x: 198, y: 346 },
      ejectBin: { x: 678, y: 304, width: 118, height: 84 } as Rect2D,
      vials: {
        S1: { x: 312, y: 346 },
        S2: { x: 404, y: 346 },
        U1: { x: 496, y: 346 },
        U2: { x: 588, y: 346 },
      } as Record<Usp81WellId, Point2D>,
      incubator: { x: 468, y: 32, width: 326, height: 240 } as Rect2D,
    };
  }, [isPortrait]);

  const pxPerMm = layout.plate.r / USP81_PLATE_RADIUS_MM;
  const wellRadiusPx = (USP81_WELL_DIAMETER_MM / 2) * pxPerMm * 1.18;

  const mmToPlatePx = useCallback(
    (xMm: number, yMm: number): Point2D => ({
      x: layout.plate.cx + xMm * pxPerMm,
      y: layout.plate.cy + yMm * pxPerMm,
    }),
    [layout.plate.cx, layout.plate.cy, pxPerMm]
  );

  const safeCapture = (pointerId: number) => {
    safeSetPointerCapture(svgRef.current, pointerId);
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const handleStartPipette = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (state.plateInIncubator) return;
    safeCapture(e.pointerId);
    labAudio.playClick();
    setDrag({ kind: 'pipette', pos: toSvgPt(e) });
  };

  const handleStartPlate = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!allFilled || state.plateInIncubator) return;
    safeCapture(e.pointerId);
    labAudio.playClick();
    setDrag({ kind: 'plate', pos: toSvgPt(e) });
  };

  const tryPipetteInteractions = useCallback(
    (pt: Point2D, isRelease: boolean) => {
      const now = Date.now();
      if (!isRelease && now - lastActionAtRef.current < 220) return;

      // 1. Attach fresh sterile tip over Tip Box
      if (!state.tipAttached && isPointInRect(pt, layout.tipBox)) {
        lastActionAtRef.current = now;
        labAudio.playPipetteSnap();
        onAttachTip();
        return;
      }

      // 2. Eject used tip over Tip Eject Bin (never accidentally eject an unused or loaded tip mid-flight)
      const canEjectHere =
        state.tipAttached &&
        isPointInRect(pt, layout.ejectBin) &&
        (isRelease || (state.tipUsedForVial !== null && state.loadedVial === null));
      if (canEjectHere) {
        lastActionAtRef.current = now;
        labAudio.playClick();
        onEjectTip();
        return;
      }

      // 3. Aspirate 100 µL from any of the 4 Vials (S1, S2, S3, U)
      for (const spec of USP81_WELL_SPECS) {
        const vPt = layout.vials[spec.id];
        if (distance2D(pt, vPt) <= (isPortrait ? 38 : 42)) {
          const wellAlreadyFilled = state.punchedWells.some(
            (w) => w.id === spec.id && w.filledVolUl >= USP81_DISPENSE_VOL_UL
          );
          // Do not let an already-finished vial hijack a fresh tip dragged past it to S2/S3/U
          if (wellAlreadyFilled && !isRelease) {
            continue;
          }
          if (state.loadedVial === null) {
            lastActionAtRef.current = now;
            const status = onAspirateVial(spec.id);
            if (status === 'no-tip') {
              labAudio.playFailureTone();
              onWarn(
                { ar: 'ثبّت طرفاً معقماً جديداً من علبة الأطراف أولاً قبل السحب من القارورة.', en: 'Attach a fresh sterile tip from the Tip Box before aspirating from a vial.' }
              );
            } else if (status === 'cross-contamination') {
              labAudio.playFailureTone();
              onWarn(
                { ar: `تحذير تلوث متقاطع! أعدت استخدام نفس الطرف في ${spec.id} — تخلّص من الطرف في السلة وبدّله قبل كل تركيز!`, en: `Cross-Contamination SOP Penalty! You reused a tip in ${spec.id} — eject and attach a fresh tip for every vial!` }
              );
            } else if (status === 'aspirated') {
              labAudio.playLiquidPour();
            }
          }
          return;
        }
      }

      // 4. Dispense 100 µL into matching punched agar well
      if (state.loadedVial !== null) {
        for (const well of state.punchedWells) {
          const wPt = mmToPlatePx(well.xMm, well.yMm);
          if (distance2D(pt, wPt) <= wellRadiusPx + 14) {
            lastActionAtRef.current = now;
            const status = onDispenseWell(well.id);
            if (status === 'dispensed') {
              labAudio.playLiquidPour();
            } else if (status === 'wrong-well') {
              labAudio.playFailureTone();
              onWarn(
                { ar: `بئر خاطئ! الماصة تحتوي على ${state.loadedVial} — فرّغها في البئر ${state.loadedVial} المطابق.`, en: `Wrong well! Pipette holds ${state.loadedVial} — dispense into matching well ${state.loadedVial}.` }
              );
            }
            return;
          }
        }
      }
    },
    [
      state.tipAttached,
      state.loadedVial,
      state.tipUsedForVial,
      state.punchedWells,
      layout.tipBox,
      layout.ejectBin,
      layout.vials,
      isPortrait,
      isAr,
      onAttachTip,
      onEjectTip,
      onAspirateVial,
      onDispenseWell,
      onWarn,
      mmToPlatePx,
      wellRadiusPx,
    ]
  );

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'plate') {
      setDrag({ kind: 'plate', pos: pt });
      return;
    }

    tryPipetteInteractions(pt, false);
    setDrag({ kind: 'pipette', pos: pt });
  };

  const handleCancelDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDrag(null);
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }

    if (cur.kind === 'pipette') {
      tryPipetteInteractions(cur.pos, true);
    } else if (cur.kind === 'plate') {
      if (isPointInRect(cur.pos, layout.incubator)) {
        labAudio.playThermalBeep();
        onLoadPlateIntoIncubator();
      }
    }
    setDrag(null);
  };

  const holdingPipette = drag?.kind === 'pipette';
  const draggingPlate = drag?.kind === 'plate';
  const pipettePos = drag?.kind === 'pipette' ? drag.pos : layout.pipetteHome;
  const growthProgress = Math.min(1, state.incubationHours / profile.incubationHours);
  const showIncubatorBay = !isPortrait || allFilled || state.plateInIncubator;
  const filledCount = state.punchedWells.filter((w) => w.filledVolUl >= USP81_DISPENSE_VOL_UL).length;

  const needsEject =
    !isExamMode &&
    state.tipAttached &&
    state.loadedVial === null &&
    state.tipUsedForVial !== null &&
    !allFilled;
  const needsFreshTip = !isExamMode && !state.tipAttached && !allFilled;

  const renderPlateVisual = (cx: number, cy: number, scale = 1, showZones = false) => {
    const r = layout.plate.r * scale;
    const localPxPerMm = r / USP81_PLATE_RADIUS_MM;
    const localWellR = (USP81_WELL_DIAMETER_MM / 2) * localPxPerMm * 1.18;

    return (
      <g>
        <circle cx={cx} cy={cy} r={r + 3.5} fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2.4" />
        <circle cx={cx} cy={cy} r={r - 2} fill={profile.agarFillMid} stroke="#D4BC7E" strokeWidth="1.5" />
        {/* Microbial growth lawn opacity deepens during incubation */}
        <circle
          cx={cx}
          cy={cy}
          r={r - 4}
          fill={profile.agarFillEdge}
          fillOpacity={showZones ? 0.25 + growthProgress * 0.55 : 0.2}
        />

        {/* Growing Zones of Inhibition during incubation */}
        {showZones &&
          growthProgress > 0.08 &&
          state.punchedWells.map((well) => {
            const wx = cx + well.xMm * localPxPerMm;
            const wy = cy + well.yMm * localPxPerMm;
            const zoneR = (profile.trueZoneMm[well.id] / 2) * localPxPerMm * growthProgress;
            return (
              <circle
                key={`zone-${well.id}`}
                cx={wx}
                cy={wy}
                r={Math.max(localWellR + 1.5, zoneR)}
                fill="#1E293B"
                fillOpacity={0.22 + growthProgress * 0.34}
                stroke="#0F172A"
                strokeOpacity="0.28"
                strokeWidth="1"
              />
            );
          })}

        {/* Punched Ø 8 mm Agar Wells (showing 100 µL liquid meniscus when filled) */}
        {state.punchedWells.map((well) => {
          const spec = getUsp81WellSpec(well.id);
          const wx = cx + well.xMm * localPxPerMm;
          const wy = cy + well.yMm * localPxPerMm;
          const isFilled = well.filledVolUl >= USP81_DISPENSE_VOL_UL;
          const isTargetHighlight =
            !isExamMode && holdingPipette && state.loadedVial === well.id && !isFilled;
          return (
            <g key={`s2-well-${well.id}`} data-testid={`usp81-s2-well-${well.id}`}>
              {isTargetHighlight && (
                <circle
                  cx={wx}
                  cy={wy}
                  r={localWellR + 7}
                  fill="none"
                  stroke={spec.accentHex}
                  strokeWidth="2.5"
                  strokeDasharray="5 3"
                />
              )}
              <circle
                cx={wx}
                cy={wy}
                r={localWellR}
                fill={isFilled ? spec.accentHex : '#E2E8F0'}
                fillOpacity={isFilled ? 0.78 : 1}
                stroke={isFilled ? spec.accentHex : '#64748B'}
                strokeWidth="2"
              />
              {isFilled && (
                <circle
                  cx={wx - 2 * scale}
                  cy={wy - 2 * scale}
                  r={localWellR * 0.35}
                  fill="#FFFFFF"
                  fillOpacity="0.45"
                />
              )}
              <text
                x={wx}
                y={wy + localWellR + (scale < 0.8 ? 11 : 14)}
                textAnchor="middle"
                fill="#0F172A"
                fontSize={scale < 0.8 ? '10' : '13'}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {well.id}
              </text>
            </g>
          );
        })}

        {/* Closed Lid Ring when all 4 wells are filled and ready to drag into Incubator */}
        {allFilled && (
          <circle
            cx={cx}
            cy={cy}
            r={r + 1}
            fill="#E0F2FE"
            fillOpacity="0.14"
            stroke="#0284C7"
            strokeWidth="2.5"
            strokeDasharray={state.plateInIncubator ? undefined : '8 5'}
            pointerEvents="none"
          />
        )}
      </g>
    );
  };

  return (
    <div
      data-testid="usp81-scene-2"
      data-tour="usp81-pipette"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col items-center justify-between gap-1.5 overflow-hidden select-none touch-none"
    >
      {/* Flat Upright vs Inverted Plate Placement Toggle (shown when ready to incubate) */}
      {allFilled && !state.plateInIncubator && (
        <div className="shrink-0 w-full max-w-lg px-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold">
            <span className="text-slate-700 truncate">
              {isAr ? 'وضعية الطبق داخل الحاضنة:' : 'Plate orientation:'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="usp81-orient-upright"
                onClick={() => {
                  labAudio.playClick();
                  onChangePlateOrientation('upright');
                }}
                className={`h-6 px-2 rounded-md text-[10.5px] font-extrabold border cursor-pointer ${
                  state.plateOrientation === 'upright'
                    ? 'bg-sky-600 border-sky-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {isAr ? 'مستوٍ للأعلى' : 'Flat Upright'}
              </button>
              <button
                type="button"
                data-testid="usp81-orient-inverted"
                onClick={() => {
                  labAudio.playClick();
                  onChangePlateOrientation('inverted');
                }}
                className={`h-6 px-2 rounded-md text-[10.5px] font-extrabold border cursor-pointer ${
                  state.plateOrientation === 'inverted'
                    ? 'bg-amber-500 border-amber-600 text-slate-950'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                {isAr ? 'مقلوب' : 'Inverted'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        dir="ltr"
        className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden touch-none"
      >
        <svg
          ref={svgRef}
          direction="ltr"
          style={{ direction: 'ltr' }}
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleFinishDrag}
          onPointerCancel={handleCancelDrag}
          onLostPointerCapture={() => handleCancelDrag()}
          className="w-full h-full block touch-none select-none"
          role="img"
          aria-label={
            isAr
              ? 'طاولة ملء آبار الآغار بالماصة الدقيقة 100 ميكرولتر وحاضنة النمو'
              : 'Agar well dosing bench with 100 µL micropipette, sterile tip box, reference vials, and incubator'
          }
        >
          <rect
            x="4"
            y="4"
            width={vbW - 8}
            height={vbH - 8}
            rx="22"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />

          {/* ==================== TOP HEADER + PUNCHED PLATE ==================== */}
          <text
            x={layout.plate.cx}
            y={isPortrait ? 22 : 25}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize={isPortrait ? '15' : '16'}
            fontWeight="800"
          >
            {state.plateInIncubator
              ? isAr
                ? 'تم وضع الطبق في الحاضنة'
                : 'Plate Loaded in Incubator'
              : allFilled
                ? isAr
                  ? 'اسحب الطبق المغلق إلى الحاضنة'
                  : 'Drag Closed Plate into Incubator'
                : isAr
                  ? `ملء الحفر بالماصة (100 µL) · ${filledCount} / 4`
                  : `Fill Wells (100 µL each) · ${filledCount} / 4`}
          </text>
          <text
            x={layout.plate.cx}
            y={isPortrait ? 40 : 42}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill={needsEject ? '#D97706' : '#475569'}
            fontSize="12.5"
            fontWeight="700"
          >
            {state.plateInIncubator
              ? isAr
                ? `${profile.atccStrain} · ${profile.incubationRangeLabel}`
                : `${profile.atccStrain} · ${profile.incubationRangeLabel}`
              : allFilled
                ? isAr
                  ? `الحاضنة المضبوطة: ${profile.incubationRangeLabel}`
                  : `Auto-Set Incubator: ${profile.incubationRangeLabel}`
                : needsEject
                  ? isAr
                    ? 'تخلّص من الطرف المستعمل في السلة قبل التركيز التالي!'
                    : 'Eject used tip into bin before aspirating next concentration!'
                  : isAr
                    ? 'بدّل الطرف العقيم بين كل قارورة لمنع التلوث المتقاطع'
                    : 'Use a fresh sterile tip for every vial to prevent cross-contamination'}
          </text>

          {/* Interactive Plate (becomes draggable once all 4 wells are filled) */}
          {!state.plateInIncubator && !draggingPlate && (
            <g
              data-testid="usp81-filled-plate-draggable"
              onPointerDown={handleStartPlate}
              style={{ cursor: allFilled ? 'grab' : 'default' }}
            >
              {renderPlateVisual(layout.plate.cx, layout.plate.cy, 1, false)}
            </g>
          )}

          {(state.plateInIncubator || draggingPlate) && (
            <circle
              cx={layout.plate.cx}
              cy={layout.plate.cy}
              r={layout.plate.r}
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
          )}

          {/* ==================== AUTO-SET INCUBATOR BAY (35 °C / 30 °C) ==================== */}
          {showIncubatorBay && (
            <g data-testid="usp81-incubator-bay">
              <rect
                x={layout.incubator.x}
                y={layout.incubator.y}
                width={layout.incubator.width}
                height={layout.incubator.height}
                rx="18"
                fill="#0F172A"
                stroke={
                  draggingPlate
                    ? '#0EA5E9'
                    : state.incubationComplete
                      ? '#10B981'
                      : state.incubationStarted
                        ? '#F59E0B'
                        : '#334155'
                }
                strokeWidth={draggingPlate ? '3.5' : '2.2'}
                strokeDasharray={draggingPlate ? '8 5' : undefined}
              />
              <rect
                x={layout.incubator.x + 12}
                y={layout.incubator.y + 10}
                width={layout.incubator.width - 24}
                height="32"
                rx="9"
                fill="#1E293B"
              />
              <text
                x={layout.incubator.x + 24}
                y={layout.incubator.y + 31}
                fill="#FBBF24"
                fontSize="14"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {`${profile.incubationTempC}.0 °C`}
              </text>
              <text
                x={layout.incubator.x + layout.incubator.width - 24}
                y={layout.incubator.y + 31}
                textAnchor="end"
                fill={state.incubationComplete ? '#34D399' : '#38BDF8'}
                fontSize="14"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {`${Math.round(state.incubationHours)} / ${profile.incubationHours} h`}
              </text>

              <rect
                x={layout.incubator.x + 16}
                y={layout.incubator.y + 50}
                width={layout.incubator.width - 32}
                height={layout.incubator.height - 64}
                rx="12"
                fill={state.incubationStarted ? '#1E293B' : '#0B1220'}
                stroke="#334155"
                strokeWidth="1.5"
              />

              {state.plateInIncubator ? (
                <g>
                  {renderPlateVisual(
                    layout.incubator.x + layout.incubator.width / 2,
                    layout.incubator.y + 50 + (layout.incubator.height - 64) / 2,
                    isPortrait ? 0.64 : 0.68,
                    true
                  )}
                </g>
              ) : (
                <g>
                  <text
                    x={layout.incubator.x + layout.incubator.width / 2}
                    y={
                      layout.incubator.y +
                      50 +
                      (layout.incubator.height - 64) / 2 -
                      (allFilled ? 0 : 7)
                    }
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                    fill={allFilled ? '#38BDF8' : '#CBD5E1'}
                    fontSize="14"
                    fontWeight="800"
                  >
                    {allFilled
                      ? isAr
                        ? 'أسقط الطبق المغلق هنا للحضن'
                        : 'Drop Closed Plate Here'
                      : isAr
                        ? 'الحاضنة الحرارية'
                        : 'Incubator Chamber'}
                  </text>
                  {!allFilled && (
                    <text
                      x={layout.incubator.x + layout.incubator.width / 2}
                      y={layout.incubator.y + 50 + (layout.incubator.height - 64) / 2 + 15}
                      textAnchor="middle"
                      direction="ltr"
                      unicodeBidi="isolate"
                      fill="#94A3B8"
                      fontSize="12.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {`${profile.incubationTempC} °C · ${profile.incubationHours} h`}
                    </text>
                  )}
                </g>
              )}
            </g>
          )}

          {/* ==================== BOTTOM TRAY: TIP BOX, PIPETTE, EJECT BIN & 4 VIALS ==================== */}
          {(!isPortrait || (!allFilled && !state.plateInIncubator)) && (
            <g>
              <rect
                x={layout.tray.x}
                y={layout.tray.y}
                width={layout.tray.width}
                height={layout.tray.height}
                rx="18"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              {isPortrait && (
                <text
                  x={layout.tray.x + layout.tray.width / 2}
                  y={layout.tray.y + 21}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill="#0F172A"
                  fontSize="13.5"
                  fontWeight="800"
                >
                  {isAr
                    ? 'علبة الأطراف ← القارورة ← البئر ← سلة التخلص'
                    : 'Tip Box → Vial → Well → Eject Bin'}
                </text>
              )}

              {/* 1. Sterile Tip Box */}
              <g data-testid="usp81-tip-box">
                <rect
                  x={layout.tipBox.x}
                  y={layout.tipBox.y}
                  width={layout.tipBox.width}
                  height={layout.tipBox.height}
                  rx="13"
                  fill={holdingPipette && needsFreshTip ? '#E0F2FE' : '#FFFFFF'}
                  stroke={holdingPipette && needsFreshTip ? '#0284C7' : '#94A3B8'}
                  strokeWidth={holdingPipette && needsFreshTip ? '2.6' : '1.6'}
                  strokeDasharray={holdingPipette && needsFreshTip ? '6 3' : undefined}
                />
                {/* 3x2 Sterile Tip Grid */}
                {[0, 1, 2, 3].map((col) => (
                  <circle
                    key={col}
                    cx={layout.tipBox.x + 24 + col * 22}
                    cy={layout.tipBox.y + 26}
                    r="5.5"
                    fill="#BAE6FD"
                    stroke="#0284C7"
                    strokeWidth="1.4"
                  />
                ))}
                <text
                  x={layout.tipBox.x + layout.tipBox.width / 2}
                  y={layout.tipBox.y + 54}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill="#0F172A"
                  fontSize="13"
                  fontWeight="800"
                >
                  {isAr ? 'أطراف معقمة' : 'Sterile Tips'}
                </text>
                <text
                  x={layout.tipBox.x + layout.tipBox.width / 2}
                  y={layout.tipBox.y + 70}
                  textAnchor="middle"
                  fill="#0369A1"
                  fontSize="11.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  100 µL
                </text>
              </g>

              {/* 2. Pipette Resting Slot */}
              <rect
                x={layout.pipetteHome.x - 56}
                y={layout.pipetteHome.y - 38}
                width="112"
                height="76"
                rx="13"
                fill="#FFFFFF"
                stroke={holdingPipette ? '#0284C7' : '#CBD5E1'}
                strokeWidth="1.6"
                strokeDasharray={holdingPipette ? '5 4' : undefined}
              />
              <text
                x={layout.pipetteHome.x}
                y={layout.pipetteHome.y + 28}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="isolate"
                fill="#475569"
                fontSize="11.5"
                fontWeight="700"
              >
                {isAr ? 'ماصة 100 µL' : '100 µL Pipette'}
              </text>

              {/* 3. Tip Eject Bin */}
              <g data-testid="usp81-eject-bin">
                <rect
                  x={layout.ejectBin.x}
                  y={layout.ejectBin.y}
                  width={layout.ejectBin.width}
                  height={layout.ejectBin.height}
                  rx="13"
                  fill={holdingPipette && needsEject ? '#FFFBEB' : '#FFFFFF'}
                  stroke={holdingPipette && needsEject ? '#D97706' : '#94A3B8'}
                  strokeWidth={holdingPipette && needsEject ? '2.6' : '1.6'}
                  strokeDasharray={holdingPipette && needsEject ? '6 3' : undefined}
                />
                <rect
                  x={layout.ejectBin.x + layout.ejectBin.width / 2 - 18}
                  y={layout.ejectBin.y + 14}
                  width="36"
                  height="22"
                  rx="4"
                  fill="#FEF3C7"
                  stroke="#D97706"
                  strokeWidth="1.6"
                />
                <text
                  x={layout.ejectBin.x + layout.ejectBin.width / 2}
                  y={layout.ejectBin.y + 54}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill="#0F172A"
                  fontSize="13"
                  fontWeight="800"
                >
                  {isAr ? 'سلة الأطراف' : 'Tip Eject Bin'}
                </text>
                <text
                  x={layout.ejectBin.x + layout.ejectBin.width / 2}
                  y={layout.ejectBin.y + 70}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill="#B45309"
                  fontSize="11.5"
                  fontWeight="700"
                >
                  {isAr ? 'إلقاء الطرف' : 'Drop Used Tip'}
                </text>
              </g>

              {/* 4. Standard & Sample Vials (S1, S2, S3, U) */}
              {USP81_WELL_SPECS.map((spec) => {
                const vPt = layout.vials[spec.id];
                const wellState = state.punchedWells.find((w) => w.id === spec.id);
                const done = Boolean(wellState && wellState.filledVolUl >= USP81_DISPENSE_VOL_UL);
                const cardW = isPortrait ? 86 : 84;
                const cardH = isPortrait ? 122 : 84;
                const highlightVial =
                  !isExamMode &&
                  holdingPipette &&
                  state.tipAttached &&
                  state.loadedVial === null &&
                  !done &&
                  state.tipUsedForVial === null;
                return (
                  <g key={spec.id} data-testid={`usp81-vial-${spec.id}`}>
                    <rect
                      x={vPt.x - cardW / 2}
                      y={vPt.y - cardH / 2}
                      width={cardW}
                      height={cardH}
                      rx="13"
                      fill="#FFFFFF"
                      stroke={done ? '#10B981' : highlightVial ? spec.accentHex : '#CBD5E1'}
                      strokeWidth={highlightVial ? '2.4' : '1.6'}
                      opacity={done ? 0.65 : 1}
                    />
                    {/* Clear Glass Vial with Colored Liquid */}
                    <rect
                      x={vPt.x - 14}
                      y={vPt.y - (isPortrait ? 46 : 32)}
                      width="28"
                      height={isPortrait ? 42 : 34}
                      rx="5"
                      fill="#F8FAFC"
                      stroke="#64748B"
                      strokeWidth="1.6"
                    />
                    <rect
                      x={vPt.x - 11}
                      y={vPt.y - (isPortrait ? 24 : 15)}
                      width="22"
                      height={isPortrait ? 17 : 14}
                      rx="2"
                      fill={spec.accentHex}
                      fillOpacity="0.45"
                    />
                    {/* Screw Cap */}
                    <rect
                      x={vPt.x - 12}
                      y={vPt.y - (isPortrait ? 53 : 38)}
                      width="24"
                      height="8"
                      rx="2.5"
                      fill={spec.accentHex}
                    />
                    {/* Primary Vial Code */}
                    <text
                      x={vPt.x}
                      y={vPt.y + (isPortrait ? 18 : 19)}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="14.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="800"
                    >
                      {spec.id}
                    </text>
                    {/* Concentration Sub-label */}
                    <text
                      x={vPt.x}
                      y={vPt.y + (isPortrait ? 36 : 34)}
                      textAnchor="middle"
                      fill={done ? '#047857' : '#475569'}
                      fontSize="11.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {done ? '100 µL ✓' : `${spec.concUgPerMl} µg/mL`}
                    </text>
                    {isPortrait && (
                      <text
                        x={vPt.x}
                        y={vPt.y + 52}
                        textAnchor="middle"
                        direction={isAr ? 'rtl' : 'ltr'}
                        unicodeBidi="isolate"
                        fill="#64748B"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        {spec.isUnknown ? (isAr ? 'عينة مجهولة' : 'Unknown') : isAr ? 'معيار' : 'Std'}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* FLOATING DRAGGED CLOSED PLATE */}
          {draggingPlate && (
            <g pointerEvents="none" opacity="0.92">
              {renderPlateVisual(drag.pos.x, drag.pos.y, 0.72, false)}
            </g>
          )}

          {/* ==================== INTERACTIVE DRAGGABLE 100 µL MICROPIPETTE ==================== */}
          {!state.plateInIncubator && !draggingPlate && (!isPortrait || !allFilled) && (
            <g
              data-testid="usp81-micropipette"
              transform={`translate(${pipettePos.x}, ${holdingPipette ? pipettePos.y : pipettePos.y + 14})`}
              onPointerDown={handleStartPipette}
              style={{ cursor: holdingPipette ? 'grabbing' : 'grab' }}
            >
              {/* Generous Invisible Thumb Hit Box */}
              <rect x="-42" y="-68" width="84" height="84" fill="transparent" />

              {/* Pipette Body (Tip point exactly at 0,0 for 1:1 well & vial targeting) */}
              <g transform={holdingPipette ? 'rotate(-16)' : 'scale(0.76) rotate(-14)'}>
                {/* Plunger Button */}
                <rect x="-5" y="-76" width="10" height="10" rx="3" fill="#0284C7" />
                {/* Ergonomic White/Blue Pipette Handle */}
                <rect
                  x="-9"
                  y="-66"
                  width="18"
                  height="38"
                  rx="6"
                  fill="#F8FAFC"
                  stroke="#334155"
                  strokeWidth="1.6"
                />
                <rect x="-9" y="-54" width="18" height="10" fill="#0284C7" />
                {/* Lower Tapered Shaft */}
                <polygon
                  points="-5,-28 5,-28 3,-14 -3,-14"
                  fill="#CBD5E1"
                  stroke="#475569"
                  strokeWidth="1.2"
                />
                {/* Attached Disposable Sterile Tip */}
                {state.tipAttached && (
                  <g>
                    <polygon
                      points="-3.8,-14 3.8,-14 1.2,2 -1.2,2"
                      fill="#E0F2FE"
                      fillOpacity="0.9"
                      stroke="#0284C7"
                      strokeWidth="1.2"
                    />
                    {/* Aspirated 100 µL Liquid Column inside Tip */}
                    {state.loadedVial && (
                      <polygon
                        points="-2.8,-9 2.8,-9 1.1,1.5 -1.1,1.5"
                        fill={getUsp81WellSpec(state.loadedVial).accentHex}
                        fillOpacity="0.9"
                      />
                    )}
                  </g>
                )}
              </g>

              {/* Floating Live Liquid Badge when Loaded */}
              {holdingPipette && state.loadedVial && (
                <g transform="translate(26, -38)" pointerEvents="none">
                  <rect
                    x="-22"
                    y="-12"
                    width="44"
                    height="20"
                    rx="10"
                    fill={getUsp81WellSpec(state.loadedVial).accentHex}
                  />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {state.loadedVial}
                  </text>
                </g>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* NAVIGATION CTA WHEN INCUBATION COMPLETES */}
      {state.incubationComplete && (
        <div className="shrink-0 w-full flex justify-center pb-1">
          <button
            type="button"
            data-testid="usp81-proceed-scene3-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToScene3();
            }}
            className="h-11 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer transition-transform active:scale-95"
          >
            <span>
              {isAr
                ? 'قياس هالات التثبيط ورسم المنحنى وحساب الفعالية'
                : 'Measure Zones, Semi-Log Curve & Potency'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

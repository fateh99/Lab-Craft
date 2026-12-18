import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  ANTIBIOTIC_DISCS,
  AntibioticDiscId,
  DiscPlacementValidation,
  KIRBY_INCUBATION_HOURS,
  KIRBY_INCUBATION_TEMP_C,
  KIRBY_MIN_DISC_SPACING_MM,
  KIRBY_MIN_RIM_CLEARANCE_MM,
  KIRBY_PLATE_RADIUS_MM,
  KirbyBauerState,
  areAllDiscsSeated,
  getAntibioticSpec,
  validateDiscPlacementMm,
} from '../../engine/kirbyBauerEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  distance2D,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface KirbyScene2DiscsIncubationProps {
  state: KirbyBauerState;
  onPlaceDisc: (discId: AntibioticDiscId, xMm: number, yMm: number) => DiscPlacementValidation;
  onPressDisc: (discId: AntibioticDiscId) => void;
  onLoadPlateIntoIncubator: () => void;
  onProceedToScene3: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

type ActiveDrag =
  | {
      kind: 'forceps';
      heldDiscId: AntibioticDiscId | null;
      pos: Point2D;
    }
  | {
      kind: 'plate';
      pos: Point2D;
    };

interface SpacingFlash {
  xPx: number;
  yPx: number;
  conflictX?: number;
  conflictY?: number;
  reason: 'too-close-disc' | 'too-close-rim';
  distMm: number;
}

const DESKTOP_VB = { width: 820, height: 410 } as const;

/**
 * Scene 2 — Antibiotic Disc Placement (Sterile Forceps + Real CLSI 24 mm / 15 mm Spacing Physics)
 * & 35 °C Accelerated 16–18 h Incubation revealing Zones of Inhibition.
 * - Zero procedural action buttons (strict tactilePolicy.ts compliance).
 * - Unified Pointer Events with -24px touch Y-offset and touch-none.
 */
export function KirbyScene2DiscsIncubation({
  state,
  onPlaceDisc,
  onPressDisc,
  onLoadPlateIntoIncubator,
  onProceedToScene3,
  onWarn,
}: KirbyScene2DiscsIncubationProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;

  const [spacingFlash, setSpacingFlash] = useState<SpacingFlash | null>(null);
  const [pressRippleId, setPressRippleId] = useState<AntibioticDiscId | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const allSeated = areAllDiscsSeated(state);
  const placedIds = useMemo(
    () => new Set(state.placedDiscs.map((d) => d.id)),
    [state.placedDiscs]
  );

  // Responsive layout coordinates
  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        plate: { cx: 210, cy: 162, r: 112 },
        tray: { x: 14, y: 316, width: 392, height: 234 },
        forcepsHome: { x: 210, y: 368 },
        // 2x2 generous disc dispenser grid on portrait
        discHomes: {
          AMP: { x: 112, y: 428 },
          CIP: { x: 308, y: 428 },
          GEN: { x: 112, y: 504 },
          CRO: { x: 308, y: 504 },
        } as Record<AntibioticDiscId, Point2D>,
        // Once all 4 discs are seated on portrait, bottom zone becomes the spacious 35 °C Incubator bay
        incubator: { x: 36, y: 332, width: 348, height: 204 } as Rect2D,
      };
    }
    return {
      plate: { cx: 230, cy: 158, r: 112 },
      tray: { x: 16, y: 294, width: 788, height: 104 },
      forcepsHome: { x: 112, y: 346 },
      discHomes: {
        AMP: { x: 280, y: 346 },
        CIP: { x: 430, y: 346 },
        GEN: { x: 580, y: 346 },
        CRO: { x: 730, y: 346 },
      } as Record<AntibioticDiscId, Point2D>,
      incubator: { x: 468, y: 34, width: 326, height: 242 } as Rect2D,
    };
  }, [isPortrait]);

  const pxPerMm = layout.plate.r / KIRBY_PLATE_RADIUS_MM;
  const discRadiusPx = 3 * pxPerMm * 1.45; // Slightly enlarged visual radius for crisp 14px-equivalent readability

  const mmToPlatePx = useCallback(
    (xMm: number, yMm: number): Point2D => ({
      x: layout.plate.cx + xMm * pxPerMm,
      y: layout.plate.cy + yMm * pxPerMm,
    }),
    [layout.plate.cx, layout.plate.cy, pxPerMm]
  );

  const platePxToMm = useCallback(
    (pt: Point2D): { xMm: number; yMm: number } => ({
      xMm: (pt.x - layout.plate.cx) / pxPerMm,
      yMm: (pt.y - layout.plate.cy) / pxPerMm,
    }),
    [layout.plate.cx, layout.plate.cy, pxPerMm]
  );

  const safeCapture = (pointerId: number) => {
    try {
      svgRef.current?.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic/canceled pointers
    }
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const triggerSpacingFlash = (flash: SpacingFlash) => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    setSpacingFlash(flash);
    flashTimerRef.current = window.setTimeout(() => setSpacingFlash(null), 2200);
  };

  const handleStartForceps = (
    e: React.PointerEvent<SVGGElement>,
    initialDiscId: AntibioticDiscId | null = null
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (state.plateInIncubator) return;
    safeCapture(e.pointerId);
    labAudio.playClick();
    setDrag({
      kind: 'forceps',
      heldDiscId: initialDiscId,
      pos: toSvgPt(e),
    });
  };

  const handleTapPlacedDiscToPress = (
    discId: AntibioticDiscId,
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (state.plateInIncubator) return;
    const placed = state.placedDiscs.find((d) => d.id === discId);
    if (!placed || placed.pressed) return;
    labAudio.playPipetteSnap();
    onPressDisc(discId);
    setPressRippleId(discId);
    window.setTimeout(() => {
      setPressRippleId((prev) => (prev === discId ? null : prev));
    }, 520);
  };

  const handleStartDragPlate = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!allSeated || state.plateInIncubator) return;
    safeCapture(e.pointerId);
    labAudio.playClick();
    setDrag({ kind: 'plate', pos: toSvgPt(e) });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'plate') {
      setDrag({ kind: 'plate', pos: pt });
      return;
    }

    if (cur.kind === 'forceps') {
      let heldDiscId = cur.heldDiscId;
      // Pick up an unplaced disc automatically when sweeping forceps over its tray dispenser
      if (!heldDiscId) {
        for (const spec of ANTIBIOTIC_DISCS) {
          if (placedIds.has(spec.id)) continue;
          const home = layout.discHomes[spec.id];
          if (distance2D(pt, home) <= 44) {
            heldDiscId = spec.id;
            labAudio.playClick();
            break;
          }
        }
      } else {
        // Also allow pressing an already-placed unseated disc when touching it with empty forceps
      }

      // If holding EMPTY forceps and pressing directly onto an unseated placed disc, seat it!
      if (!heldDiscId) {
        for (const placed of state.placedDiscs) {
          if (placed.pressed) continue;
          const pPx = mmToPlatePx(placed.xMm, placed.yMm);
          if (distance2D(pt, pPx) <= discRadiusPx + 12) {
            labAudio.playPipetteSnap();
            onPressDisc(placed.id);
            setPressRippleId(placed.id);
            window.setTimeout(() => {
              setPressRippleId((prev) => (prev === placed.id ? null : prev));
            }, 520);
            break;
          }
        }
      }

      setDrag({ kind: 'forceps', heldDiscId, pos: pt });
    }
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e && svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }

    if (cur.kind === 'forceps' && cur.heldDiscId) {
      const insidePlate = isPointInCircle(
        cur.pos,
        layout.plate.cx,
        layout.plate.cy,
        layout.plate.r - 2
      );
      if (insidePlate) {
        const { xMm, yMm } = platePxToMm(cur.pos);
        const validation = onPlaceDisc(cur.heldDiscId, xMm, yMm);
        if (!validation.valid) {
          labAudio.playFailureTone();
          const conflictDisc = validation.conflictingDiscId
            ? state.placedDiscs.find((d) => d.id === validation.conflictingDiscId)
            : undefined;
          const conflictPx = conflictDisc
            ? mmToPlatePx(conflictDisc.xMm, conflictDisc.yMm)
            : undefined;
          triggerSpacingFlash({
            xPx: cur.pos.x,
            yPx: cur.pos.y,
            conflictX: conflictPx?.x,
            conflictY: conflictPx?.y,
            reason: validation.reason === 'too-close-disc' ? 'too-close-disc' : 'too-close-rim',
            distMm:
              validation.reason === 'too-close-disc'
                ? validation.minNeighborDistMm
                : validation.rimClearanceMm,
          });
          onWarn(
            { ar: validation.reason === 'too-close-disc'
                ? `المسافة قريبة جداً (${validation.minNeighborDistMm} مم < ${KIRBY_MIN_DISC_SPACING_MM} مم) — خطر تداخل الهالات!`
                : `قريب جداً من الحافة (${validation.rimClearanceMm} مم < ${KIRBY_MIN_RIM_CLEARANCE_MM} مم) — ضعه أعمق داخل الطبق!`, en: validation.reason === 'too-close-disc'
                ? `Too close (${validation.minNeighborDistMm} mm < ${KIRBY_MIN_DISC_SPACING_MM} mm) — Zone overlap risk!`
                : `Too close to rim (${validation.rimClearanceMm} mm < ${KIRBY_MIN_RIM_CLEARANCE_MM} mm) — move inward!` }
          );
        } else {
          labAudio.playGlassClink();
        }
      }
    } else if (cur.kind === 'plate') {
      if (isPointInRect(cur.pos, layout.incubator)) {
        labAudio.playThermalBeep();
        onLoadPlateIntoIncubator();
      }
    }

    setDrag(null);
  };

  const holdingDisc = drag?.kind === 'forceps' && drag.heldDiscId !== null;
  const draggingPlate = drag?.kind === 'plate';
  const liveHoverValidation = useMemo(() => {
    if (drag?.kind !== 'forceps' || !drag.heldDiscId) return null;
    if (!isPointInCircle(drag.pos, layout.plate.cx, layout.plate.cy, layout.plate.r - 2)) {
      return null;
    }
    const { xMm, yMm } = platePxToMm(drag.pos);
    return validateDiscPlacementMm(state.placedDiscs, drag.heldDiscId, xMm, yMm);
  }, [drag, layout.plate.cx, layout.plate.cy, layout.plate.r, platePxToMm, state.placedDiscs]);

  const growthProgress = Math.min(1, state.incubationHours / KIRBY_INCUBATION_HOURS);
  const showIncubatorBay = !isPortrait || allSeated || state.plateInIncubator;

  const renderPlateVisual = (cx: number, cy: number, scale = 1, showZones = false) => {
    const r = layout.plate.r * scale;
    const localPxPerMm = r / KIRBY_PLATE_RADIUS_MM;
    const localDiscR = 3 * localPxPerMm * 1.45;
    const validInnerR = (KIRBY_PLATE_RADIUS_MM - KIRBY_MIN_RIM_CLEARANCE_MM) * localPxPerMm;

    return (
      <g>
        {/* Outer Dish Wall */}
        <circle cx={cx} cy={cy} r={r + 3} fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2.4" />
        {/* Mueller-Hinton Agar Base */}
        <circle cx={cx} cy={cy} r={r - 3} fill="#F3E5B8" stroke="#D4BC7E" strokeWidth="1.5" />

        {/* Confluent Bacterial Lawn overlay (brightens smoothly during 35 °C incubation) */}
        <circle
          cx={cx}
          cy={cy}
          r={r - 5}
          fill="#EDE0AF"
          fillOpacity={showZones ? 0.35 + growthProgress * 0.55 : 0.35}
        />

        {/* Subtle Glowing Valid Drop-Zone Ring (r <= 30 mm) ONLY while carrying a disc */}
        {holdingDisc && !showZones && (
          <circle
            cx={cx}
            cy={cy}
            r={validInnerR}
            fill="#0EA5E9"
            fillOpacity="0.08"
            stroke={liveHoverValidation && !liveHoverValidation.valid ? '#E11D48' : '#0284C7'}
            strokeWidth="2.2"
            strokeDasharray="6 4"
            pointerEvents="none"
          />
        )}

        {/* Zones of Inhibition growing around each seated disc during incubation */}
        {showZones &&
          growthProgress > 0.08 &&
          state.placedDiscs.map((placed) => {
            const spec = getAntibioticSpec(placed.id);
            const dx = cx + placed.xMm * localPxPerMm;
            const dy = cy + placed.yMm * localPxPerMm;
            const zoneR = (spec.trueZoneMm / 2) * localPxPerMm * growthProgress;
            return (
              <circle
                key={`zone-${placed.id}`}
                cx={dx}
                cy={dy}
                r={Math.max(localDiscR + 1, zoneR)}
                fill="#1E293B"
                fillOpacity={0.22 + growthProgress * 0.28}
                stroke="#0F172A"
                strokeOpacity="0.24"
                strokeWidth="1"
              />
            );
          })}

        {/* Placed Antibiotic Paper Discs */}
        {state.placedDiscs.map((placed) => {
          const spec = getAntibioticSpec(placed.id);
          const dx = cx + placed.xMm * localPxPerMm;
          const dy = cy + placed.yMm * localPxPerMm;
          const unseated = !placed.pressed;
          return (
            <g
              key={placed.id}
              data-testid={`kirby-placed-disc-${placed.id}`}
              onPointerDown={
                !showZones ? (e) => handleTapPlacedDiscToPress(placed.id, e) : undefined
              }
              style={{ cursor: !showZones && unseated ? 'pointer' : 'default' }}
            >
              {/* Generous hit target when awaiting gentle tap/press */}
              {!showZones && unseated && (
                <circle cx={dx} cy={dy} r={localDiscR + 14} fill="transparent" />
              )}

              {/* Subtle Agar Press Ripple */}
              {pressRippleId === placed.id && (
                <circle
                  cx={dx}
                  cy={dy}
                  r={localDiscR + 12}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                  opacity="0.7"
                />
              )}

              {/* Amber Unseated Ring Prompt */}
              {!showZones && unseated && (
                <circle
                  cx={dx}
                  cy={dy}
                  r={localDiscR + 5}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.4"
                  strokeDasharray="4 3"
                />
              )}

              {/* Crisp White 6 mm Filter Paper Antibiotic Disc */}
              <circle
                cx={dx}
                cy={dy}
                r={localDiscR}
                fill="#FFFFFF"
                stroke={placed.pressed ? spec.accentHex : '#F59E0B'}
                strokeWidth="2"
              />
              <text
                x={dx}
                y={dy + 4}
                textAnchor="middle"
                fill="#0F172A"
                fontSize={scale < 0.8 ? '8.5' : '9.5'}
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
                pointerEvents="none"
              >
                {placed.id}
              </text>
            </g>
          );
        })}

        {/* Closed Lid Gloss Sheen once all 4 discs are seated */}
        {allSeated && (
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
      data-testid="kirby-scene-2"
      data-tour="kirby-discs"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col items-center justify-between gap-1.5 overflow-hidden select-none touch-none"
    >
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
          onPointerCancel={handleFinishDrag}
          className="w-full h-full block touch-none select-none"
          role="img"
          aria-label={
            isAr
              ? 'طاولة وضع أقراص المضادات الحيوية بالملقط المعقم والحضن عند 35 درجة مئوية'
              : 'Antibiotic disc placement bench with sterile forceps, CLSI spacing validation, and 35 °C incubator'
          }
        >
          {/* Outer Bench Frame */}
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

          {/* ==================== HERO MHA PLATE ==================== */}
          <text
            x={layout.plate.cx}
            y={isPortrait ? 24 : 26}
            textAnchor="middle"
            fill="#0F172A"
            fontSize={isPortrait ? '15.5' : '16'}
            fontWeight="800"
          >
            {state.plateInIncubator
              ? isAr
                ? 'تم نقل الطبق إلى الحاضنة'
                : 'Plate Loaded in Incubator'
              : allSeated
                ? isAr
                  ? 'اسحب الطبق المغلق إلى الحاضنة'
                  : 'Drag Closed Plate into Incubator'
                : isAr
                  ? 'طبق مولر هنتون الملقّح'
                  : 'Inoculated MHA Plate (Ø 90 mm)'}
          </text>
          <text
            x={layout.plate.cx}
            y={isPortrait ? 42 : 43}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#475569"
            fontSize="12.5"
            fontWeight="700"
          >
            {state.plateInIncubator
              ? isAr
                ? `الحضن ${KIRBY_INCUBATION_TEMP_C} °C · ${Math.round(state.incubationHours)} / ${KIRBY_INCUBATION_HOURS} ساعة`
                : `Incubating at ${KIRBY_INCUBATION_TEMP_C}°C (${Math.round(state.incubationHours)} / ${KIRBY_INCUBATION_HOURS} h)`
              : isAr
                ? `المسافة ≥ 24 مم بين الأقراص و ≥ 15 مم عن الحافة`
                : `CLSI Spacing: ≥ 24 mm apart · ≥ 15 mm from rim`}
          </text>

          {/* Bench Plate (becomes draggable to Incubator once all 4 discs are seated!) */}
          {!state.plateInIncubator && !draggingPlate && (
            <g
              data-testid="kirby-closed-plate-draggable"
              onPointerDown={handleStartDragPlate}
              style={{ cursor: allSeated ? 'grab' : 'default' }}
            >
              {renderPlateVisual(layout.plate.cx, layout.plate.cy, 1, false)}
            </g>
          )}

          {/* Subtle Dashed Ghost Ring on Bench after Plate is Moved into Incubator */}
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

          {/* Live Red CLSI Spacing Violation Ring & Distance Line */}
          {spacingFlash && (
            <g pointerEvents="none">
              <circle
                cx={spacingFlash.xPx}
                cy={spacingFlash.yPx}
                r={discRadiusPx + 14}
                fill="#FFE4E6"
                fillOpacity="0.65"
                stroke="#E11D48"
                strokeWidth="3"
              />
              {spacingFlash.conflictX !== undefined && spacingFlash.conflictY !== undefined && (
                <line
                  x1={spacingFlash.xPx}
                  y1={spacingFlash.yPx}
                  x2={spacingFlash.conflictX}
                  y2={spacingFlash.conflictY}
                  stroke="#E11D48"
                  strokeWidth="2.6"
                  strokeDasharray="5 3"
                />
              )}
              <rect
                x={spacingFlash.xPx - 46}
                y={spacingFlash.yPx - 34}
                width="92"
                height="22"
                rx="11"
                fill="#E11D48"
              />
              <text
                x={spacingFlash.xPx}
                y={spacingFlash.yPx - 19}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="12"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {spacingFlash.distMm} mm ✕
              </text>
            </g>
          )}

          {/* ==================== 35 °C INCUBATOR CHAMBER ==================== */}
          {showIncubatorBay && (
            <g data-testid="kirby-incubator-bay">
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
              {/* Digital Temp & Timer Header */}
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
                35.0 °C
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
                {`${Math.round(state.incubationHours)} / ${KIRBY_INCUBATION_HOURS} h`}
              </text>

              {/* Chamber Viewing Window */}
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

              {/* Incubating Plate with Growing Zones of Inhibition */}
              {state.plateInIncubator ? (
                <g>
                  {renderPlateVisual(
                    layout.incubator.x + layout.incubator.width / 2,
                    layout.incubator.y + 50 + (layout.incubator.height - 64) / 2,
                    isPortrait ? 0.56 : 0.68,
                    true
                  )}
                </g>
              ) : (
                <text
                  x={layout.incubator.x + layout.incubator.width / 2}
                  y={layout.incubator.y + 50 + (layout.incubator.height - 64) / 2 + 5}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill={allSeated ? '#38BDF8' : '#94A3B8'}
                  fontSize="14"
                  fontWeight="800"
                >
                  {allSeated
                    ? isAr
                      ? 'أسقط الطبق المغلق هنا للحضن'
                      : 'Drop Closed Plate Here (35 °C)'
                    : isAr
                      ? 'الحاضنة الهوائية · 35 °C'
                      : '35 °C Aerobic Incubator'}
                </text>
              )}
            </g>
          )}

          {/* ==================== TOOLS & ANTIBIOTIC DISCS TRAY ==================== */}
          {(!isPortrait || (!allSeated && !state.plateInIncubator)) && (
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
                  y={layout.tray.y + 22}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="14"
                  fontWeight="800"
                >
                  {isAr
                    ? 'اسحب القرص بالملقط ثم اضغط عليه فوق الآغار'
                    : 'Drag Disc with Forceps, then Press Flat on Agar'}
                </text>
              )}

              {/* Sterile Forceps Slot */}
              <g
                data-testid="kirby-sterile-forceps"
                onPointerDown={(e) => handleStartForceps(e, null)}
                style={{ cursor: 'grab' }}
              >
                <rect
                  x={layout.forcepsHome.x - (isPortrait ? 132 : 82)}
                  y={layout.forcepsHome.y - (isPortrait ? 22 : 34)}
                  width={isPortrait ? 264 : 164}
                  height={isPortrait ? 44 : 68}
                  rx="14"
                  fill="#FFFFFF"
                  stroke="#94A3B8"
                  strokeWidth="1.6"
                />
                {/* Metallic Forceps Icon */}
                <g
                  transform={`translate(${layout.forcepsHome.x - (isPortrait ? 84 : 0)}, ${layout.forcepsHome.y - (isPortrait ? 0 : 8)})`}
                >
                  <path
                    d="M -26 6 L 20 -3 M -26 -6 L 20 3"
                    stroke="#475569"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle cx="-26" cy="0" r="4" fill="#64748B" />
                </g>
                <text
                  x={layout.forcepsHome.x + (isPortrait ? 18 : 0)}
                  y={layout.forcepsHome.y + (isPortrait ? 5 : 22)}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="14"
                  fontWeight="800"
                >
                  {isAr ? 'ملقط معقم' : 'Sterile Forceps'}
                </text>
              </g>

              {/* 4 Labeled Antibiotic Discs */}
              {ANTIBIOTIC_DISCS.map((spec) => {
                const home = layout.discHomes[spec.id];
                const isPlaced = placedIds.has(spec.id);
                const isHeld = drag?.kind === 'forceps' && drag.heldDiscId === spec.id;
                const cardW = isPortrait ? 176 : 136;
                const cardH = isPortrait ? 64 : 68;
                return (
                  <g
                    key={spec.id}
                    data-testid={`kirby-tray-disc-${spec.id}`}
                    onPointerDown={
                      !isPlaced ? (e) => handleStartForceps(e, spec.id) : undefined
                    }
                    style={{ cursor: isPlaced ? 'default' : 'grab', opacity: isPlaced ? 0.48 : 1 }}
                  >
                    <rect
                      x={home.x - cardW / 2}
                      y={home.y - cardH / 2}
                      width={cardW}
                      height={cardH}
                      rx="14"
                      fill="#FFFFFF"
                      stroke={isPlaced ? '#10B981' : spec.accentHex}
                      strokeWidth="1.8"
                    />
                    {/* Disc Graphic */}
                    {!isHeld && (
                      <g
                        transform={`translate(${home.x - cardW / 2 + (isPortrait ? 28 : 23)}, ${home.y})`}
                      >
                        <circle
                          cx="0"
                          cy="0"
                          r={isPortrait ? 17 : 15}
                          fill="#FFFFFF"
                          stroke={spec.accentHex}
                          strokeWidth="2.4"
                        />
                        <text
                          x="0"
                          y="3.5"
                          textAnchor="middle"
                          fill="#0F172A"
                          fontSize={isPortrait ? '10.5' : '9.5'}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="800"
                        >
                          {spec.id}
                        </text>
                      </g>
                    )}
                    {/* Primary Code + Sub-Label */}
                    <text
                      x={home.x + (isPortrait ? 18 : 22)}
                      y={home.y - 4}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="14.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="800"
                    >
                      {spec.code}
                    </text>
                    <text
                      x={home.x + (isPortrait ? 18 : 22)}
                      y={home.y + 15}
                      textAnchor="middle"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="isolate"
                      fill={isPlaced ? '#047857' : '#475569'}
                      fontSize={isPortrait ? '12' : '11'}
                      fontWeight="700"
                    >
                      {isPlaced
                        ? isAr
                          ? 'موضوع ✓'
                          : 'Placed ✓'
                        : isAr
                          ? spec.nameAr
                          : spec.nameEn}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* FLOATING DRAGGED PLATE OVERLAY */}
          {draggingPlate && (
            <g pointerEvents="none" opacity="0.92">
              {renderPlateVisual(drag.pos.x, drag.pos.y, 0.72, false)}
            </g>
          )}

          {/* FLOATING STERILE FORCEPS (+ HELD ANTIBIOTIC DISC) OVERLAY */}
          {drag?.kind === 'forceps' && (
            <g transform={`translate(${drag.pos.x}, ${drag.pos.y})`} pointerEvents="none">
              {/* Live Valid/Invalid Ring Halo under Held Disc when over Plate */}
              {liveHoverValidation && (
                <circle
                  cx="0"
                  cy="0"
                  r={discRadiusPx + 8}
                  fill={liveHoverValidation.valid ? '#10B981' : '#E11D48'}
                  fillOpacity="0.2"
                  stroke={liveHoverValidation.valid ? '#10B981' : '#E11D48'}
                  strokeWidth="2.4"
                />
              )}
              {/* Held Disc Centered Exactly at Forceps Tip (0,0) */}
              {drag.heldDiscId && (
                <g>
                  <circle
                    cx="0"
                    cy="0"
                    r={discRadiusPx}
                    fill="#FFFFFF"
                    stroke={getAntibioticSpec(drag.heldDiscId).accentHex}
                    strokeWidth="2.4"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {drag.heldDiscId}
                  </text>
                </g>
              )}
              {/* Forceps Jaws Angle Extending Up-Right from Tip */}
              <path
                d="M 4 -4 L 46 -44 M -4 -4 L 38 -52"
                stroke="#334155"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="43" cy="-49" r="5" fill="#475569" />
            </g>
          )}
        </svg>
      </div>

      {/* NAVIGATION CTA WHEN 18 h INCUBATION COMPLETES */}
      {state.incubationComplete && (
        <div className="shrink-0 w-full flex justify-center pb-1">
          <button
            type="button"
            data-testid="kirby-proceed-scene3-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToScene3();
            }}
            className="h-11 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer transition-transform active:scale-95"
          >
            <span>
              {isAr
                ? 'قياس هالات التثبيط وتصنيف CLSI (S / I / R)'
                : 'Measure Inhibition Zones & CLSI Verdict'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

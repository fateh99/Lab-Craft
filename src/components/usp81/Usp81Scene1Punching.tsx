import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  USP81_MIN_RIM_CLEARANCE_MM,
  USP81_MIN_WELL_SPACING_MM,
  USP81_PLATE_RADIUS_MM,
  USP81_SEED_AGAR_MAX_C,
  USP81_SEED_AGAR_MIN_C,
  USP81_WELL_DIAMETER_MM,
  USP81_WELL_SPECS,
  Usp81State,
  Usp81WellId,
  WellPunchValidation,
  areAllWellsPunchedAndCleared,
  getUsp81Profile,
  isSeedAgarTempInSpec,
  validateWellPunchMm,
} from '../../engine/usp81Engine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  isPointInCircle,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { BilingualMessage } from '../../utils/bilingualToast';

export interface Usp81Scene1PunchingProps {
  state: Usp81State;
  onChangeAgarTemp: (tempC: number) => void;
  onPunchWell: (xMm: number, yMm: number) => {
    validation: WellPunchValidation;
    punchedId: Usp81WellId | null;
    blockedByPlug: boolean;
  };
  onDiscardPlug: () => void;
  onProceedToScene2: () => void;
  onWarn: (msg: BilingualMessage) => void;
}

interface SpacingFlash {
  xPx: number;
  yPx: number;
  conflictX?: number;
  conflictY?: number;
  distMm: number;
  reason: 'too-close-rim' | 'too-close-well';
}

const DESKTOP_VB = { width: 820, height: 410 } as const;
const PUNCH_HOLD_MS = 380;

/**
 * Scene 1 — Punching Agar Wells (Ø 8 mm Sterile Cork Borer + Biohazard Agar Plug Dish).
 * - Zero procedural action buttons (strict tactilePolicy.ts compliance).
 * - Unified Pointer Events with -24px touch Y-offset and touch-none.
 * - Portrait (420x560) & Desktop (820x410) responsive SVG bench.
 */
export function Usp81Scene1Punching({
  state,
  onChangeAgarTemp,
  onPunchWell,
  onDiscardPlug,
  onProceedToScene2,
  onWarn,
}: Usp81Scene1PunchingProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const agarTempOk = isSeedAgarTempInSpec(state.agarInocTempC);

  const profile = getUsp81Profile(state.mode);
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [borerPos, setBorerPos] = useState<Point2D | null>(null);
  const borerPosRef = useRef<Point2D | null>(null);
  borerPosRef.current = borerPos;

  const [punchProgress, setPunchProgress] = useState(0); // 0..1 while pressing/twisting cork borer on agar
  const [spacingFlash, setSpacingFlash] = useState<SpacingFlash | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const punchHoldStartRef = useRef<number | null>(null);
  const punchAnchorRef = useRef<Point2D | null>(null);
  const lastBlockedWarnRef = useRef(0);

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        plate: { cx: 210, cy: 170, r: 108 },
        tray: { x: 14, y: 316, width: 392, height: 232 },
        borerHome: { x: 114, y: 444 },
        wasteDish: { x: 220, y: 368, width: 168, height: 156 } as Rect2D,
      };
    }
    return {
      plate: { cx: 266, cy: 214, r: 132 },
      tray: { x: 468, y: 20, width: 334, height: 370 },
      borerHome: { x: 635, y: 140 },
      wasteDish: { x: 506, y: 222, width: 258, height: 148 } as Rect2D,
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

  const platePxToMm = useCallback(
    (pt: Point2D): { xMm: number; yMm: number } => ({
      xMm: (pt.x - layout.plate.cx) / pxPerMm,
      yMm: (pt.y - layout.plate.cy) / pxPerMm,
    }),
    [layout.plate.cx, layout.plate.cy, pxPerMm]
  );

  const triggerSpacingFlash = useCallback((flash: SpacingFlash) => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    setSpacingFlash(flash);
    flashTimerRef.current = window.setTimeout(() => setSpacingFlash(null), 2000);
  }, []);

  const executePunchAt = useCallback(
    (pt: Point2D) => {
      const { xMm, yMm } = platePxToMm(pt);
      const res = onPunchWell(xMm, yMm);
      if (res.blockedByPlug) {
        const now = Date.now();
        if (now - lastBlockedWarnRef.current > 1100) {
          lastBlockedWarnRef.current = now;
          labAudio.playFailureTone();
          onWarn(
            { ar: 'أفرغ سدادة الآغار المقطوعة في طبق النفايات الحيوية أولاً قبل حفر البئر التالي.', en: 'Drop the removed agar plug into the Biohazard Plug Dish before punching the next well.' }
          );
        }
        return;
      }

      if (!res.validation.valid) {
        labAudio.playFailureTone();
        const conflictWell = res.validation.conflictingWellId
          ? state.punchedWells.find((w) => w.id === res.validation.conflictingWellId)
          : undefined;
        const conflictPx = conflictWell
          ? mmToPlatePx(conflictWell.xMm, conflictWell.yMm)
          : undefined;
        triggerSpacingFlash({
          xPx: pt.x,
          yPx: pt.y,
          conflictX: conflictPx?.x,
          conflictY: conflictPx?.y,
          distMm:
            res.validation.reason === 'too-close-well'
              ? res.validation.minNeighborDistMm
              : res.validation.rimClearanceMm,
          reason:
            res.validation.reason === 'too-close-well'
              ? 'too-close-well'
              : 'too-close-rim',
        });
        onWarn(
          { ar: res.validation.reason === 'too-close-well'
              ? `البئر قريب جداً (${res.validation.minNeighborDistMm} مم < ${USP81_MIN_WELL_SPACING_MM} مم) — خطر تداخل الهالات!`
              : `قريب جداً من حافة الطبق (${res.validation.rimClearanceMm} مم < ${USP81_MIN_RIM_CLEARANCE_MM} مم) — ابتعد عن الحافة!`, en: res.validation.reason === 'too-close-well'
              ? `Well too close (${res.validation.minNeighborDistMm} mm < ${USP81_MIN_WELL_SPACING_MM} mm) — zone overlap risk!`
              : `Too close to rim (${res.validation.rimClearanceMm} mm < ${USP81_MIN_RIM_CLEARANCE_MM} mm) — punch further inward!` }
        );
        return;
      }

      if (res.punchedId) {
        labAudio.playPipetteSnap();
      }
    },
    [
      platePxToMm,
      onPunchWell,
      isAr,
      onWarn,
      state.punchedWells,
      mmToPlatePx,
      triggerSpacingFlash,
    ]
  );

  // Continuous hold-and-twist cutter timer while cork borer stays pressed over agar
  useEffect(() => {
    if (!borerPos) {
      punchHoldStartRef.current = null;
      punchAnchorRef.current = null;
      setPunchProgress(0);
      return;
    }

    const insidePlate = isPointInCircle(
      borerPos,
      layout.plate.cx,
      layout.plate.cy,
      layout.plate.r - 4
    );
    const allPunched = state.punchedWells.length >= USP81_WELL_SPECS.length;

    if (!insidePlate || allPunched || state.borerCarryingPlugFor !== null) {
      punchHoldStartRef.current = null;
      punchAnchorRef.current = null;
      setPunchProgress(0);
      return;
    }

    if (punchHoldStartRef.current === null) {
      punchHoldStartRef.current = performance.now();
      punchAnchorRef.current = borerPos;
    }

    const interval = window.setInterval(() => {
      const curPos = borerPosRef.current;
      if (!curPos || punchHoldStartRef.current === null) return;
      // If user dragged far away (> 22 SVG units), restart hold anchor at new spot
      if (
        punchAnchorRef.current &&
        Math.hypot(curPos.x - punchAnchorRef.current.x, curPos.y - punchAnchorRef.current.y) > 22
      ) {
        punchHoldStartRef.current = performance.now();
        punchAnchorRef.current = curPos;
      }
      const elapsed = performance.now() - punchHoldStartRef.current;
      const pct = Math.min(1, elapsed / PUNCH_HOLD_MS);
      setPunchProgress(pct);
      if (pct >= 1) {
        punchHoldStartRef.current = null;
        punchAnchorRef.current = null;
        setPunchProgress(0);
        executePunchAt(curPos);
      }
    }, 40);

    return () => window.clearInterval(interval);
  }, [
    borerPos,
    layout.plate.cx,
    layout.plate.cy,
    layout.plate.r,
    state.punchedWells.length,
    state.borerCarryingPlugFor,
    executePunchAt,
  ]);

  const safeCapture = (pointerId: number) => {
    safeSetPointerCapture(svgRef.current, pointerId);
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const handleStartBorer = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.pointerId);
    labAudio.playClick();
    setBorerPos(toSvgPt(e));
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!borerPosRef.current) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    // Automatically discard agar plug when sweeping over Biohazard Agar Plug Dish
    if (state.borerCarryingPlugFor !== null && isPointInRect(pt, layout.wasteDish)) {
      labAudio.playGlassClink();
      onDiscardPlug();
    }

    setBorerPos(pt);
  };

  const handleCancelDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setBorerPos(null);
    setPunchProgress(0);
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = borerPosRef.current;
    if (!cur) return;
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }

    if (state.borerCarryingPlugFor !== null && isPointInRect(cur, layout.wasteDish)) {
      labAudio.playGlassClink();
      onDiscardPlug();
    } else if (
      state.borerCarryingPlugFor === null &&
      state.punchedWells.length < USP81_WELL_SPECS.length &&
      isPointInCircle(cur, layout.plate.cx, layout.plate.cy, layout.plate.r - 4) &&
      punchProgress >= 0.45
    ) {
      executePunchAt(cur);
    }

    setBorerPos(null);
    setPunchProgress(0);
  };

  const holdingBorer = borerPos !== null;
  const displayedBorer = borerPos ?? layout.borerHome;
  const carryingPlug = state.borerCarryingPlugFor !== null;
  const allCleared = areAllWellsPunchedAndCleared(state);

  const liveValidation = useMemo(() => {
    if (!borerPos || carryingPlug || state.punchedWells.length >= USP81_WELL_SPECS.length) {
      return null;
    }
    if (!isPointInCircle(borerPos, layout.plate.cx, layout.plate.cy, layout.plate.r - 4)) {
      return null;
    }
    const { xMm, yMm } = platePxToMm(borerPos);
    return validateWellPunchMm(state.punchedWells, xMm, yMm);
  }, [
    borerPos,
    carryingPlug,
    state.punchedWells,
    layout.plate.cx,
    layout.plate.cy,
    layout.plate.r,
    platePxToMm,
  ]);

  const punchedIds = useMemo(
    () => new Set(state.punchedWells.map((w) => w.id)),
    [state.punchedWells]
  );

  return (
    <div
      data-testid="usp81-scene-1"
      data-tour="usp81-punch"
      className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col items-center justify-between gap-1.5 overflow-hidden select-none touch-none"
    >
      {/* Compact Seeded Agar Cooling Temp Check (48–50 °C) */}
      <div className="shrink-0 w-full max-w-2xl px-2">
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1 text-[11px] font-bold ${
            state.agarInocTempC > 52
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : !isExamMode && agarTempOk
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          <span className="truncate">
            {isAr
              ? isExamMode
                ? 'حرارة تبريد الآغار قبل التلقيح:'
                : `تبريد الآغار المنصهر (${USP81_SEED_AGAR_MIN_C}–${USP81_SEED_AGAR_MAX_C} °C):`
              : isExamMode
                ? 'Melted seed agar temp:'
                : `Seed agar temp (${USP81_SEED_AGAR_MIN_C}–${USP81_SEED_AGAR_MAX_C} °C):`}
          </span>
          <div dir="ltr" className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="usp81-agar-temp-minus"
              onClick={() => {
                labAudio.playClick();
                onChangeAgarTemp(state.agarInocTempC - 1);
              }}
              aria-label="Decrease seed agar temperature"
              className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-900 font-lab-mono text-xs font-extrabold cursor-pointer"
            >
              −
            </button>
            <span
              data-testid="usp81-agar-temp-value"
              className="min-w-[46px] text-center font-lab-mono text-xs font-extrabold tabular-nums"
            >
              {state.agarInocTempC.toFixed(0)} °C
            </span>
            <button
              type="button"
              data-testid="usp81-agar-temp-plus"
              onClick={() => {
                labAudio.playClick();
                onChangeAgarTemp(state.agarInocTempC + 1);
              }}
              aria-label="Increase seed agar temperature"
              className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-900 font-lab-mono text-xs font-extrabold cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>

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
          onPointerMove={handlePointerMove}
          onPointerUp={handleFinishDrag}
          onPointerCancel={handleCancelDrag}
          onLostPointerCapture={() => handleCancelDrag()}
          className="w-full h-full block touch-none select-none"
          role="img"
          aria-label={
            isAr
              ? 'طاولة حفر آبار الآغار بثاقب الفلين المعقم قطر 8 مم وطبق التخلص من سدادات الآغار'
              : 'Agar well punching bench with seeded agar plate, Ø 8 mm sterile cork borer, and biohazard plug dish'
          }
        >
          <defs>
            <radialGradient id="usp81-seeded-agar" cx="42%" cy="36%" r="68%">
              <stop offset="0%" stopColor={profile.agarFillTop} />
              <stop offset="68%" stopColor={profile.agarFillMid} />
              <stop offset="100%" stopColor={profile.agarFillEdge} />
            </radialGradient>
          </defs>

          {/* Clean Outer Bench Surface */}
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

          {/* ==================== TOP / LEFT ZONE: SEEDED AGAR PLATE ==================== */}
          <text
            x={layout.plate.cx}
            y={isPortrait ? 22 : 28}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize={isPortrait ? '15' : '16.5'}
            fontWeight="800"
          >
            {isAr
              ? `${profile.mediumShortAr} · ${profile.atccStrain}`
              : `${profile.mediumShortEn} · ${profile.atccStrain}`}
          </text>
          <text
            x={layout.plate.cx}
            y={isPortrait ? 41 : 47}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill={carryingPlug ? '#D97706' : '#475569'}
            fontSize={isPortrait ? '12.5' : '13'}
            fontWeight="700"
          >
            {allCleared
              ? isAr
                ? 'تم حفر الآبار الأربعة (Ø 8 مم) والتخلص من السدادات ✓'
                : 'All 4 Wells Punched (Ø 8 mm) & Plugs Cleared ✓'
              : carryingPlug
                ? isAr
                  ? 'أسقط سدادة الآغار في طبق النفايات الحيوية'
                  : 'Drop the removed agar plug into the Biohazard Dish'
                : isAr
                  ? `الآبار المحفورة: ${state.punchedWells.length} / 4 · ثبّت ثاقب الفلين للحفر`
                  : `Punched Wells: ${state.punchedWells.length} / 4 · Hold Cork Borer to Cut`}
          </text>

          {/* Petri Dish Outer Glass Wall & Seeded Agar */}
          <circle
            cx={layout.plate.cx}
            cy={layout.plate.cy}
            r={layout.plate.r + 4}
            fill="#F8FAFC"
            stroke="#94A3B8"
            strokeWidth="2.5"
          />
          <circle
            cx={layout.plate.cx}
            cy={layout.plate.cy}
            r={layout.plate.r - 2}
            fill="url(#usp81-seeded-agar)"
            stroke="#D4BC7E"
            strokeWidth="1.6"
          />
          {/* Subtle Printed ATCC Reference Strain Caption on Plate Rim */}
          <text
            x={layout.plate.cx}
            y={layout.plate.cy + layout.plate.r - (isPortrait ? 13 : 16)}
            textAnchor="middle"
            direction="ltr"
            unicodeBidi="isolate"
            fill="#64748B"
            fontSize={isPortrait ? '10.5' : '11.5'}
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            {`${profile.mode === 'antibacterial' ? 'S. epidermidis' : 'S. cerevisiae'} · ${profile.atccStrain}`}
          </text>

          {/* Subtle Valid Punching Perimeter Ring ONLY in Training mode while holding unloaded cork borer */}
          {!isExamMode && holdingBorer && !carryingPlug && state.punchedWells.length < 4 && (
            <circle
              cx={layout.plate.cx}
              cy={layout.plate.cy}
              r={(USP81_PLATE_RADIUS_MM - USP81_MIN_RIM_CLEARANCE_MM) * pxPerMm}
              fill="none"
              stroke={liveValidation && !liveValidation.valid ? '#E11D48' : '#0284C7'}
              strokeWidth="2"
              strokeDasharray="6 4"
              opacity="0.7"
              pointerEvents="none"
            />
          )}

          {/* 4 Balanced 2+2 Guide Crosshairs for Unpunched Wells (S1, S2, U1, U2) — hidden in Exam mode */}
          {!isExamMode && USP81_WELL_SPECS.map((spec) => {
            if (punchedIds.has(spec.id)) return null;
            const gPt = mmToPlatePx(spec.guideXMm, spec.guideYMm);
            const highlight = holdingBorer && !carryingPlug;
            return (
              <g key={`guide-${spec.id}`} pointerEvents="none">
                <circle
                  cx={gPt.x}
                  cy={gPt.y}
                  r={wellRadiusPx + 2}
                  fill={highlight ? '#E0F2FE' : 'none'}
                  fillOpacity={highlight ? '0.45' : '0'}
                  stroke={highlight ? '#0284C7' : '#94A3B8'}
                  strokeWidth={highlight ? '2' : '1.4'}
                  strokeDasharray="4 3"
                />
                <line
                  x1={gPt.x - 5}
                  y1={gPt.y}
                  x2={gPt.x + 5}
                  y2={gPt.y}
                  stroke={highlight ? '#0284C7' : '#64748B'}
                  strokeWidth="1.2"
                />
                <line
                  x1={gPt.x}
                  y1={gPt.y - 5}
                  x2={gPt.x}
                  y2={gPt.y + 5}
                  stroke={highlight ? '#0284C7' : '#64748B'}
                  strokeWidth="1.2"
                />
                <text
                  x={gPt.x}
                  y={gPt.y + wellRadiusPx + 15}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="13.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {spec.id}
                </text>
              </g>
            );
          })}

          {/* Crisp Punched Ø 8 mm Circular Wells Cut into the Agar */}
          {state.punchedWells.map((well) => {
            const wPt = mmToPlatePx(well.xMm, well.yMm);
            return (
              <g key={`well-${well.id}`} data-testid={`usp81-punched-well-${well.id}`}>
                {/* Recessed Cut Well Shadow Rim */}
                <circle
                  cx={wPt.x}
                  cy={wPt.y}
                  r={wellRadiusPx}
                  fill="#E2E8F0"
                  stroke="#64748B"
                  strokeWidth="2.2"
                />
                <circle
                  cx={wPt.x + 1}
                  cy={wPt.y + 1.5}
                  r={wellRadiusPx - 2.5}
                  fill="#F8FAFC"
                />
                <text
                  x={wPt.x}
                  y={wPt.y + wellRadiusPx + 15}
                  textAnchor="middle"
                  fill="#0F172A"
                  fontSize="13.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  {well.id}
                </text>
              </g>
            );
          })}

          {/* Live Red Spacing Violation Feedback */}
          {spacingFlash && (
            <g pointerEvents="none">
              <circle
                cx={spacingFlash.xPx}
                cy={spacingFlash.yPx}
                r={wellRadiusPx + 10}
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
                  strokeWidth="2.5"
                  strokeDasharray="5 3"
                />
              )}
              <rect
                x={spacingFlash.xPx - 44}
                y={spacingFlash.yPx - 32}
                width="88"
                height="22"
                rx="11"
                fill="#E11D48"
              />
              <text
                x={spacingFlash.xPx}
                y={spacingFlash.yPx - 17}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="11.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {spacingFlash.distMm} mm ✕
              </text>
            </g>
          )}

          {/* ==================== BOTTOM / RIGHT ZONE: TOOLS & PLUG WASTE TRAY ==================== */}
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
          <text
            x={layout.tray.x + layout.tray.width / 2}
            y={layout.tray.y + 26}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="14.5"
            fontWeight="800"
          >
            {isAr ? 'أدوات حفر الآبار المعقمة' : 'Sterile Well Punching Tray'}
          </text>

          {/* 1. Cork Borer Resting Slot Card */}
          <rect
            x={isPortrait ? 32 : 506}
            y={isPortrait ? 368 : 66}
            width={isPortrait ? 168 : 258}
            height={isPortrait ? 156 : 132}
            rx="16"
            fill="#FFFFFF"
            stroke={holdingBorer ? '#0284C7' : '#CBD5E1'}
            strokeWidth="1.8"
            strokeDasharray={holdingBorer ? '5 4' : undefined}
          />
          <text
            x={layout.borerHome.x}
            y={isPortrait ? 492 : 172}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="14"
            fontWeight="800"
          >
            {isAr ? 'ثاقب فلين معقم' : 'Sterile Cork Borer'}
          </text>
          <text
            x={layout.borerHome.x}
            y={isPortrait ? 511 : 190}
            textAnchor="middle"
            fill="#0369A1"
            fontSize="12.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="800"
          >
            Ø 8 mm
          </text>

          {/* 2. Biohazard Agar Plug Waste Dish */}
          <g data-testid="usp81-plug-waste-dish">
            <rect
              x={layout.wasteDish.x}
              y={layout.wasteDish.y}
              width={layout.wasteDish.width}
              height={layout.wasteDish.height}
              rx="16"
              fill={carryingPlug ? '#FFFBEB' : '#FFFFFF'}
              stroke={carryingPlug ? '#D97706' : '#CBD5E1'}
              strokeWidth={carryingPlug ? '2.6' : '1.8'}
              strokeDasharray={carryingPlug ? '7 4' : undefined}
            />
            {/* Waste Dish Circle */}
            <circle
              cx={layout.wasteDish.x + layout.wasteDish.width / 2}
              cy={layout.wasteDish.y + 56}
              r="34"
              fill="#FEF3C7"
              stroke="#D97706"
              strokeWidth="2"
            />
            {/* Render accumulated discarded agar plugs inside dish */}
            {Array.from({ length: state.discardedPlugsCount }).map((_, idx) => {
              const offsets = [
                [-12, -8],
                [12, -8],
                [-10, 12],
                [11, 11],
              ];
              const [ox, oy] = offsets[idx % offsets.length];
              return (
                <circle
                  key={`plug-${idx}`}
                  cx={layout.wasteDish.x + layout.wasteDish.width / 2 + ox}
                  cy={layout.wasteDish.y + 56 + oy}
                  r="8"
                  fill={profile.agarFillMid}
                  stroke="#B45309"
                  strokeWidth="1.4"
                />
              );
            })}
            <text
              x={layout.wasteDish.x + layout.wasteDish.width / 2}
              y={layout.wasteDish.y + 114}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="13.5"
              fontWeight="800"
            >
              {isAr ? 'طبق سدادات الآغار' : 'Biohazard Plug Dish'}
            </text>
            <text
              x={layout.wasteDish.x + layout.wasteDish.width / 2}
              y={layout.wasteDish.y + 133}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill={carryingPlug ? '#B45309' : '#475569'}
              fontSize="12"
              fontWeight="700"
            >
              {carryingPlug
                ? isAr
                  ? 'أفلت السدادة هنا ↓'
                  : 'Drop Plug Here ↓'
                : isAr
                  ? `سدادات مفرّغة: ${state.discardedPlugsCount} / 4`
                  : `Discarded Plugs: ${state.discardedPlugsCount} / 4`}
            </text>
          </g>

          {/* ==================== INTERACTIVE DRAGGABLE STAINLESS CORK BORER ==================== */}
          <g
            data-testid="usp81-cork-borer"
            transform={`translate(${displayedBorer.x}, ${displayedBorer.y})`}
            onPointerDown={handleStartBorer}
            style={{ cursor: holdingBorer ? 'grabbing' : 'grab' }}
          >
            {/* Generous Invisible Thumb Hit Box */}
            <rect x="-42" y="-76" width="84" height="104" fill="transparent" />

            {/* Live Cutting Progress Ring around Cutting Tip (0,0) while holding/twisting on agar */}
            {punchProgress > 0 && (
              <circle
                cx="0"
                cy="0"
                r={wellRadiusPx + 6}
                fill="none"
                stroke={liveValidation && !liveValidation.valid ? '#E11D48' : '#0284C7'}
                strokeWidth="3.5"
                strokeDasharray={`${Math.round(punchProgress * 108)} 120`}
                transform="rotate(-90)"
                pointerEvents="none"
              />
            )}

            {/* Metallic Cork Borer Barrel (Tip centered at 0,0 for 1:1 well cutting precision) */}
            <g transform={holdingBorer ? `rotate(${-18 + punchProgress * 45})` : 'rotate(-16)'}>
              {/* T-Handle Crossbar */}
              <rect
                x="-22"
                y="-64"
                width="44"
                height="11"
                rx="5.5"
                fill="#475569"
                stroke="#1E293B"
                strokeWidth="1.4"
              />
              {/* Stainless Hollow Tube */}
              <rect
                x="-6"
                y="-54"
                width="12"
                height="50"
                rx="2"
                fill="#CBD5E1"
                stroke="#475569"
                strokeWidth="1.5"
              />
              {/* Specular Steel Highlight */}
              <rect x="-3" y="-52" width="3" height="46" fill="#F8FAFC" opacity="0.7" />
              {/* Beveled Sharp Circular Cutting Tip */}
              <ellipse
                cx="0"
                cy="0"
                rx="8.5"
                ry="5"
                fill={carryingPlug ? profile.agarFillMid : '#E2E8F0'}
                stroke="#334155"
                strokeWidth="2"
              />
              {/* Visible Agar Plug Stuck Inside Borer Tip Until Discarded */}
              {carryingPlug && (
                <ellipse
                  cx="0"
                  cy="3"
                  rx="7.5"
                  ry="6.5"
                  fill={profile.agarFillMid}
                  stroke="#B45309"
                  strokeWidth="1.8"
                />
              )}
            </g>
          </g>
        </svg>
      </div>

      {/* BOTTOM NAVIGATION CTA (Appears ONLY when all 4 wells are punched & all plugs discarded) */}
      {allCleared && (
        <div className="shrink-0 w-full flex justify-center pb-1">
          <button
            type="button"
            data-testid="usp81-proceed-scene2-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToScene2();
            }}
            className="h-11 px-6 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer transition-transform active:scale-95"
          >
            <span>
              {isAr
                ? 'الانتقال إلى ملء الحفر بالماصة الدقيقة والحضن'
                : 'Proceed to Micropipette Dosing & Incubation'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

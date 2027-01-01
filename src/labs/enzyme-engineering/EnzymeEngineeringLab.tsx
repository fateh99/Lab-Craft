import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Beaker,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Filter,
  FlaskConical,
  Info,
  RefreshCw,
  RotateCcw,
  Snowflake,
  Sparkles,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { ChemText, renderChemBidi } from '../../components/common/ChemText';
import { LabCalculatorDrawer } from '../../components/common/LabCalculatorDrawer';
import { UnifiedLabPadModal } from '../../components/UnifiedLabPadModal';
import {
  AnalyticalBalanceChassis,
  StainlessSpatulaGraphic,
  WeighBoatGraphic,
  usePowderGrainCanvas,
} from '../../components/common/AnalyticalBalanceKit';
import { MagneticStirrerBeaker } from '../../components/bench/MagneticStirrerBeaker';
import {
  RealityBridgeImageSlot,
  RealityBridgeViewer,
} from '../../components/common/RealityBridgeViewer';
import { REALITY_CREDITS } from '../../data/realityCredits';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import enzymeCatalaseFoamImg from '../../assets/images/enzyme_catalase_foam_1798795662355.jpg';
import enzymeColorimetricImg from '../../assets/images/enzyme_colorimetric_assays_1798795661838.jpg';
import {
  DIAGNOSTIC_SUBSTRATE_TUBES,
  ENZYME_PRESETS,
  ENZYME_PRESET_MAP,
  PURE_ENZYME_PRESETS,
  type EnzymePreset,
  type EnzymePresetId,
  type PresetGroup,
  type SubstrateTubeId,
} from './enzymePresets';
import {
  BOAT_TARE_OFFSET_G,
  computeAssayTubeSignal,
  computeBeerLambertRateUmolMin,
  computeCitrusClearingPct,
  computeDiagnosticSubstrateSignal,
  computeExtractionIntegrity,
  computeLineweaverBurkPoints,
  computeLipaseTitrationActivityUml,
  computeMichaelisMentenRate,
  computePctInhibition,
  computePhFactor,
  computeRemainingActivityPct,
  computeSpecificActivityUmg,
  computeThermalFactor,
  createInitialEnzymeState,
  evaluateEnzymeRun,
  getApparentKinetics,
  pickNextMysteryCase,
  pickNextPresetId,
  type EnzymeLabMode,
  type EnzymeLabState,
  type EnzymeStage,
  type EnzymeTrainingStyle,
  type InhibitorMode,
  type MysteryFault,
  type PpoInhibitorChoice,
} from './enzymeEngine';

export interface EnzymeEngineeringLabProps {
  mode?: EnzymeLabMode;
  muted?: boolean;
  onToggleMute?: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

const STAGES: readonly { id: EnzymeStage; label: { ar: string; en: string } }[] = [
  { id: 'structure', label: { ar: '1. البنية', en: '1. Structure' } },
  { id: 'extract', label: { ar: '2. الاستخلاص', en: '2. Extract' } },
  { id: 'assay', label: { ar: '3. المقايسة', en: '3. Assay' } },
  { id: 'kinetics', label: { ar: '4. الحركية', en: '4. Kinetics' } },
  { id: 'report', label: { ar: '5. التقرير', en: '5. Report' } },
];

const FAULT_OPTIONS: readonly { id: MysteryFault; label: { ar: string; en: string } }[] = [
  { id: 'none', label: { ar: 'دفعة سليمة نشطة', en: 'Healthy Active Batch' } },
  { id: 'boiled', label: { ar: 'مغلي / متمسّخ حرارياً', en: 'Boiled / Heat-Denatured' } },
  { id: 'wrong-ph', label: { ar: 'خلل pH حاد', en: 'Extreme / Wrong pH' } },
  { id: 'competitive', label: { ar: 'مثبّط تنافسي', en: 'Competitive Inhibitor' } },
  { id: 'noncompetitive', label: { ar: 'مثبّط غير تنافسي', en: 'Non-Competitive Inhibitor' } },
];

function clientToSvgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const transformed = pt.matrixTransform(ctm.inverse());
  return { x: transformed.x, y: transformed.y };
}

/* -------------------------------------------------------------------------- */
/* Tactile SVG Rotary Dial (replaces flat stacked HTML range sliders)         */
/* -------------------------------------------------------------------------- */

interface TactileRotaryDialProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  accentHex?: string;
  testId: string;
  onChange: (next: number) => void;
}

const TactileRotaryDial: React.FC<TactileRotaryDialProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  accentHex = '#0EA5E9',
  testId,
  onChange,
}) => {
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startX: number;
    startVal: number;
  } | null>(null);

  const norm = Math.max(0, Math.min(1, (value - min) / Math.max(0.001, max - min)));
  const deg = -135 + norm * 270;
  const r = 24;
  const circ = 2 * Math.PI * r;
  const arcLen = circ * 0.75;
  const activeLen = arcLen * norm;

  const clampStep = useCallback(
    (raw: number) => {
      const snapped = Math.round(raw / step) * step;
      return Number(Math.max(min, Math.min(max, snapped)).toFixed(2));
    },
    [max, min, step]
  );

  return (
    <div
      data-testid={testId}
      className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-slate-900/95 px-2.5 py-2 text-white shadow-sm min-w-0"
    >
      <span className="text-[10.5px] font-bold text-slate-300 truncate max-w-full">
        {label}
      </span>
      <svg
        viewBox="-34 -34 68 68"
        className="w-16 h-16 cursor-grab active:cursor-grabbing select-none"
        style={{ touchAction: 'none' }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={(e) => {
          e.preventDefault();
          safeSetPointerCapture(e.currentTarget, e.pointerId);
          dragRef.current = {
            pointerId: e.pointerId,
            startY: e.clientY,
            startX: e.clientX,
            startVal: value,
          };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d || d.pointerId !== e.pointerId) return;
          const delta = (d.startY - e.clientY) + (e.clientX - d.startX) * 0.5;
          onChange(clampStep(d.startVal + (delta / 130) * (max - min)));
        }}
        onPointerUp={(e) => {
          if (dragRef.current?.pointerId === e.pointerId) {
            safeReleasePointerCapture(e.currentTarget, e.pointerId);
            dragRef.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (dragRef.current?.pointerId === e.pointerId) {
            safeReleasePointerCapture(e.currentTarget, e.pointerId);
            dragRef.current = null;
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(clampStep(value + step));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(clampStep(value - step));
          }
        }}
      >
        <circle
          cx={0}
          cy={0}
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.28)"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${circ}`}
          transform="rotate(135)"
        />
        {activeLen > 0.5 && (
          <circle
            cx={0}
            cy={0}
            r={r}
            fill="none"
            stroke={accentHex}
            strokeWidth={4.2}
            strokeLinecap="round"
            strokeDasharray={`${activeLen} ${circ}`}
            transform="rotate(135)"
          />
        )}
        <circle cx={0} cy={0} r={17.5} fill="#1E293B" stroke="#64748B" strokeWidth={1.5} />
        <g transform={`rotate(${deg})`}>
          <line
            x1={0}
            y1={-4}
            x2={0}
            y2={-13.5}
            stroke={accentHex}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      </svg>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(clampStep(value - step))}
          className="w-6 h-5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-slate-200 cursor-pointer"
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span
          dir="ltr"
          className="font-lab-mono text-[11px] font-extrabold tabular-nums text-sky-300 min-w-[54px] text-center [unicode-bidi:isolate]"
        >
          {step < 1 ? value.toFixed(1) : Math.round(value)} {unit}
        </span>
        <button
          type="button"
          onClick={() => onChange(clampStep(value + step))}
          className="w-6 h-5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-extrabold text-slate-200 cursor-pointer"
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Standard A Reusable Balance Sub-Panel (Draft Shield + TARE + Spatula)      */
/* -------------------------------------------------------------------------- */

interface StandardABalanceCardProps {
  title: string;
  boatLabel: string;
  targetG: number;
  maxG: number;
  stepCoarse: number;
  stepFine: number;
  massG: number;
  tared: boolean;
  transferred: boolean;
  isExam: boolean;
  isAr: boolean;
  testId: string;
  onTare: () => void;
  onChangeMass: (nextG: number, skippedTare: boolean) => void;
  onTransfer: () => void;
}

const StandardABalanceCard: React.FC<StandardABalanceCardProps> = ({
  title,
  boatLabel,
  targetG,
  maxG,
  stepCoarse,
  stepFine,
  massG,
  tared,
  transferred,
  isExam,
  isAr,
  testId,
  onTare,
  onChangeMass,
  onTransfer,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pouring, setPouring] = useState(false);
  const [fineMode, setFineMode] = useState(false);
  const timerRef = useRef<number | null>(null);
  const massRef = useRef(massG);
  massRef.current = massG;
  const taredRef = useRef(tared);
  taredRef.current = tared;

  usePowderGrainCanvas(canvasRef, pouring);

  const stopPour = useCallback(() => {
    setPouring(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopPour(), [stopPour]);

  const startPour = useCallback(() => {
    if (transferred) return;
    setPouring(true);
    if (timerRef.current !== null) return;
    timerRef.current = window.setInterval(() => {
      const step = fineMode ? stepFine : stepCoarse;
      const next = Number(Math.min(maxG, massRef.current + step).toFixed(3));
      onChangeMass(next, !taredRef.current);
    }, 95);
  }, [fineMode, maxG, onChangeMass, stepCoarse, stepFine, transferred]);

  const scoopBack = useCallback(() => {
    if (transferred || massG <= 0) return;
    const step = fineMode ? stepFine : stepCoarse;
    const next = Number(Math.max(0, massG - step).toFixed(3));
    onChangeMass(next, !tared);
  }, [fineMode, massG, onChangeMass, stepCoarse, stepFine, tared, transferred]);

  const displayedG = tared ? massG : massG + BOAT_TARE_OFFSET_G;
  const tol = Math.max(0.08, targetG * 0.08);
  const withinTarget = tared && Math.abs(massG - targetG) <= tol;
  const toneClass = transferred
    ? 'text-emerald-400'
    : !isExam && withinTarget
      ? 'text-emerald-400'
      : !tared
        ? 'text-amber-300'
        : 'text-sky-300';

  return (
    <div
      data-testid={testId}
      className="rounded-2xl border border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200/80 p-2.5 flex flex-col items-center gap-2 min-w-0"
    >
      <div className="w-full flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-800">
        <span className="truncate">{title}</span>
        {!isExam && (
          <ChemText className="text-[10.5px] font-bold text-sky-800 bg-sky-100 border border-sky-200 px-1.5 py-0.5 rounded-md">
            Target: {targetG.toFixed(2)} g
          </ChemText>
        )}
      </div>

      {/* Draft-Shield Weighing Chamber */}
      <div className="relative w-full max-w-[260px] h-[94px] rounded-t-2xl rounded-b-md border-2 border-slate-300/90 bg-gradient-to-b from-white/75 via-sky-50/25 to-slate-200/45 flex flex-col items-center justify-end pb-2 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={240}
          height={90}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
        <div className="absolute top-2 end-4 pointer-events-none">
          <StainlessSpatulaGraphic loaded={pouring || massG > 0} compact />
        </div>
        <WeighBoatGraphic
          label={boatLabel}
          moundRatio={Math.min(1.15, massG / Math.max(0.2, targetG))}
          highlightReady={!isExam && withinTarget && !transferred}
          compact
        />
      </div>

      {/* Shared HPLC Analytical Balance Chassis */}
      <AnalyticalBalanceChassis
        chassisLabel="ANALYTICAL BALANCE · ±0.001 g"
        primaryReadout={`${displayedG.toFixed(3)} g`}
        secondaryReadout={!tared ? (isAr ? 'شامل القارب (اضغط TARE)' : 'Includes boat (press TARE)') : 'NET · TARED'}
        toneClass={toneClass}
        tared={tared}
        onTare={onTare}
        tareTestId={`${testId}-tare`}
        displayTestId={`${testId}-display`}
        compact
      />

      {/* Hold-to-dose Spatula + Fine Mode + Overshoot Scoop-back + Transfer */}
      <div className="w-full flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={transferred}
          data-testid={`${testId}-spatula`}
          onPointerDown={startPour}
          onPointerUp={stopPour}
          onPointerLeave={stopPour}
          onPointerCancel={stopPour}
          style={{ touchAction: 'none' }}
          className="tactile-btn h-8 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-[11px] font-extrabold cursor-pointer"
        >
          {isAr ? 'ملعقة (اضغط باستمرار)' : 'Hold Spatula'}
        </button>
        <button
          type="button"
          disabled={transferred}
          onClick={() => setFineMode((v) => !v)}
          className={`h-8 px-2 rounded-lg border text-[10.5px] font-extrabold cursor-pointer ${
            fineMode
              ? 'bg-indigo-600 border-indigo-700 text-white'
              : 'bg-white border-slate-300 text-slate-700'
          }`}
        >
          {fineMode ? (isAr ? 'دقيق' : 'Fine') : isAr ? 'عادي' : 'Coarse'}
        </button>
        <button
          type="button"
          disabled={transferred || massG <= 0}
          onClick={scoopBack}
          className="h-8 px-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-900 text-[10.5px] font-extrabold cursor-pointer"
        >
          {isAr ? 'إرجاع زيادة' : 'Scoop Back'}
        </button>
        <button
          type="button"
          disabled={transferred || massG <= 0}
          data-testid={`${testId}-transfer`}
          onClick={onTransfer}
          className={`tactile-btn h-8 px-2.5 rounded-lg text-[11px] font-extrabold cursor-pointer ${
            transferred
              ? 'bg-emerald-100 border border-emerald-300 text-emerald-800'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40'
          }`}
        >
          {transferred
            ? isAr
              ? '✓ في الدورق'
              : '✓ Added'
            : isAr
              ? 'انقل للدورق'
              : 'Transfer Boat'}
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tilt-and-Pour Reagent Button (Standard B continuous hold-to-pour)          */
/* -------------------------------------------------------------------------- */

interface HoldPourBottleProps {
  label: string;
  formula: string;
  colorClass: string;
  disabled?: boolean;
  testId?: string;
  onTick: () => void;
}

const HoldPourBottle: React.FC<HoldPourBottleProps> = ({
  label,
  formula,
  colorClass,
  disabled = false,
  testId,
  onTick,
}) => {
  const [tilted, setTilted] = useState(false);
  const timerRef = useRef<number | null>(null);
  const tickRef = useRef(onTick);
  tickRef.current = onTick;

  const stop = useCallback(() => {
    setTilted(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => stop(), [stop]);

  const start = useCallback(() => {
    if (disabled) return;
    setTilted(true);
    tickRef.current();
    if (timerRef.current !== null) return;
    timerRef.current = window.setInterval(() => tickRef.current(), 95);
  }, [disabled]);

  return (
    <button
      type="button"
      disabled={disabled}
      data-testid={testId}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      style={{ touchAction: 'none' }}
      className={`tactile-btn flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-extrabold transition-transform cursor-pointer disabled:opacity-40 ${colorClass} ${
        tilted ? '-rotate-12 scale-95 ring-2 ring-sky-400' : ''
      }`}
    >
      <Droplets className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
      <ChemText className="text-[10px] opacity-85">{formula}</ChemText>
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* Stage 3 Preset-Specific Dynamic Assay Tube SVG                             */
/* -------------------------------------------------------------------------- */

function AssayTubeSvg({
  preset,
  label,
  signal,
  reacted,
  showTilt,
  tubeRole,
  isAr,
}: {
  preset: EnzymePreset;
  label: string;
  signal: number;
  reacted: boolean;
  showTilt?: boolean;
  tubeRole?: 'fresh' | 'boiled' | 'blank' | 'diagnostic';
  isAr: boolean;
}) {
  // Authentic preset visual encodings (Phase 1 Core + Phase 2 Extended)
  const foamH = preset.assayType === 'o2-foam' && reacted ? Math.round(signal * 72) : 0;
  const lugolHex =
    preset.assayType === 'lugol-shift' && reacted
      ? signal > 0.7
        ? '#F59E0B' // amber-yellow cleared
        : signal > 0.35
          ? '#92400E' // brown intermediate
          : signal > 0.12
            ? '#581C87' // violet
            : '#1E1B4B' // deep blue-black starch
      : '#1E1B4B';
  const benedictHex =
    preset.assayType === 'benedict-shift' && reacted
      ? signal > 0.7
        ? '#B91C1C' // brick-red Cu2O
        : signal > 0.35
          ? '#EA580C' // orange
          : signal > 0.15
            ? '#16A34A' // green
            : '#0284C7' // crisp blue control
      : '#0284C7';
  const ppoHex =
    preset.assayType === 'browning-slice' && reacted
      ? signal > 0.68
        ? '#451A03' // dark oxidized o-quinone brown
        : signal > 0.35
          ? '#92400E' // deep amber
          : signal > 0.14
            ? '#D97706' // light golden tan
            : '#FEF9C3' // pale unbrowned apple
      : '#FEF9C3';
  const lipaseHex =
    preset.assayType === 'phenolphthalein-fade' && reacted
      ? signal > 0.7
        ? '#F1F5F9' // faded clear (high FFA)
        : signal > 0.35
          ? '#FCE7F3' // pale blush
          : signal > 0.14
            ? '#F9A8D4' // soft pink
            : '#EC4899' // alkaline pink pH 8.5
      : '#EC4899';
  const loxHex =
    preset.assayType === 'lox-a234-aroma' && reacted
      ? signal > 0.7
        ? '#D97706' // rich hydroperoxide amber
        : signal > 0.35
          ? '#F59E0B'
          : signal > 0.12
            ? '#FCD34D'
            : '#FEF9C3'
      : '#FEF9C3';
  const citrusHex =
    preset.assayType === 'citrus-stain-tiles' && reacted
      ? signal > 0.7
        ? '#EA580C'
        : signal > 0.35
          ? '#F59E0B'
          : '#FDE68A'
      : '#FDE68A';

  const isGelSolid = preset.assayType === 'gelatin-liquefaction' && (!reacted || signal < 0.35);

  // Alliinase yeast CO2 balloon:
  // When active allicin inhibits yeast (high signal), balloon stays DEFLATED.
  // When blank, boiled, uncrushed, or non-match diagnostic (low signal), yeast ferments and INFLATES balloon!
  const balloonInflated =
    preset.assayType === 'alliinase-crush-balloon' &&
    reacted &&
    (tubeRole === 'blank' || tubeRole === 'boiled' || signal < 0.25);

  const liquidHex =
    preset.assayType === 'o2-foam'
      ? '#FEF3C7'
      : preset.assayType === 'lugol-shift'
        ? lugolHex
        : preset.assayType === 'benedict-shift'
          ? benedictHex
          : preset.assayType === 'browning-slice'
            ? ppoHex
            : preset.assayType === 'phenolphthalein-fade'
              ? lipaseHex
              : preset.assayType === 'lox-a234-aroma'
                ? loxHex
                : preset.assayType === 'alliinase-crush-balloon'
                  ? '#FEF3C7'
                  : preset.assayType === 'citrus-stain-tiles'
                    ? citrusHex
                    : '#A7F3D0';

  const tiltDeg = showTilt && preset.assayType === 'gelatin-liquefaction' ? 28 : 0;
  const a234Val = reacted ? Number((0.08 + signal * 0.76).toFixed(2)) : 0.08;
  const clearingPct =
    tubeRole === 'boiled'
      ? computeCitrusClearingPct('boiled')
      : tubeRole === 'blank'
        ? computeCitrusClearingPct('water')
        : Math.round(signal * 100);

  return (
    <div className="flex flex-col items-center gap-1 min-w-0">
      <svg viewBox="-36 -28 72 142" className="w-16 sm:w-20 h-28 sm:h-32 overflow-visible">
        <g transform={`rotate(${tiltDeg} 0 88)`}>
          {/* Alliinase Yeast CO2 Balloon atop tube */}
          {preset.assayType === 'alliinase-crush-balloon' && (
            <g>
              {balloonInflated ? (
                <>
                  <ellipse cx={0} cy={-16} rx={15} ry={12} fill="#38BDF8" fillOpacity={0.85} stroke="#0284C7" strokeWidth={1.3} />
                  <ellipse cx={-5} cy={-20} rx={3.5} ry={2.2} fill="#E0F2FE" opacity={0.75} />
                  <path d="M -5 -4 L 5 -4 L 3 0 L -3 0 Z" fill="#0284C7" />
                </>
              ) : (
                <path
                  d="M -5 -2 Q -11 -9 -4 -11 Q 0 -13 4 -11 Q 10 -8 5 -2 Z"
                  fill={reacted ? '#F43F5E' : '#94A3B8'}
                  fillOpacity={0.85}
                  stroke={reacted ? '#BE123C' : '#64748B'}
                  strokeWidth={1.1}
                />
              )}
            </g>
          )}

          {/* Glass tube body */}
          <path
            d="M -16 0 L -16 78 A 16 16 0 0 0 16 78 L 16 0 Z"
            fill="#F8FAFC"
            fillOpacity={0.78}
            stroke="#64748B"
            strokeWidth={2}
          />
          {/* Liquid fill */}
          {preset.assayType === 'gelatin-liquefaction' ? (
            <path
              d={
                isGelSolid
                  ? 'M -15 36 L 15 36 L 15 78 A 15 15 0 0 1 -15 78 Z'
                  : 'M -15 44 Q 0 38 15 44 L 15 78 A 15 15 0 0 1 -15 78 Z'
              }
              transform={tiltDeg > 0 && !isGelSolid ? `rotate(${-tiltDeg} 0 68)` : undefined}
              fill={isGelSolid ? '#10B981' : '#6EE7B7'}
              fillOpacity={isGelSolid ? 0.78 : 0.62}
            />
          ) : (
            <path
              d="M -15 46 L 15 46 L 15 78 A 15 15 0 0 1 -15 78 Z"
              fill={liquidHex}
              fillOpacity={0.9}
            />
          )}

          {/* PPO Apple slice disk suspended in catechol medium */}
          {preset.assayType === 'browning-slice' && (
            <ellipse
              cx={0}
              cy={62}
              rx={10.5}
              ry={6.5}
              fill={reacted && signal > 0.35 ? '#78350F' : reacted && signal > 0.14 ? '#D97706' : '#FEFCE8'}
              stroke="#78350F"
              strokeOpacity={0.55}
              strokeWidth={1.1}
            />
          )}

          {/* Catalase effervescent O2 foam column */}
          {foamH > 2 && (
            <g>
              <rect
                x={-14.5}
                y={46 - foamH}
                width={29}
                height={foamH + 4}
                rx={6}
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth={0.9}
              />
              {[0.2, 0.45, 0.7, 0.88].map((f, idx) => (
                <circle
                  key={idx}
                  cx={idx % 2 === 0 ? -5 : 5}
                  cy={46 - foamH * f}
                  r={2.5}
                  fill="#E0F2FE"
                >
                  <animate
                    attributeName="cy"
                    values={`${46 - foamH * f};${42 - foamH * f};${46 - foamH * f}`}
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                </circle>
              ))}
            </g>
          )}

          {/* LOX UV 234 nm absorbance mini-meter bar */}
          {preset.assayType === 'lox-a234-aroma' && (
            <g>
              <rect x={21} y={14} width={6} height={62} rx={3} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.8} />
              <rect
                x={21.6}
                y={75 - Math.max(4, Math.round(signal * 58))}
                width={4.8}
                height={reacted ? Math.max(4, Math.round(signal * 58)) : 4}
                rx={2}
                fill="#7C3AED"
              />
            </g>
          )}

          {/* Invertase Cu2O precipitate settled at tube bottom */}
          {preset.assayType === 'benedict-shift' && reacted && signal > 0.5 && (
            <ellipse cx={0} cy={84} rx={11} ry={5} fill="#7F1D1D" opacity={0.88} />
          )}

          {/* Alliinase yeast bubbles when CO2 ferments freely */}
          {balloonInflated && (
            <>
              <circle cx={-5} cy={66} r={1.8} fill="#FFFFFF" opacity={0.8} />
              <circle cx={4} cy={56} r={2} fill="#FFFFFF" opacity={0.85} />
              <circle cx={-1} cy={49} r={1.5} fill="#FFFFFF" opacity={0.75} />
            </>
          )}

          {/* Glass rim & highlight */}
          <rect x={-19} y={-3} width={38} height={5} rx={2.5} fill="#E2E8F0" stroke="#64748B" strokeWidth={1.4} />
          <line x1={-10} y1={8} x2={-10} y2={70} stroke="#FFFFFF" strokeWidth={2.6} opacity={0.65} strokeLinecap="round" />
        </g>
      </svg>
      <span className="text-[10.5px] font-extrabold text-slate-800 text-center leading-tight">
        {label}
      </span>
      {reacted && preset.assayType === 'o2-foam' && (
        <ChemText className="text-[10px] font-bold text-sky-800">
          {Math.round(signal * 72)} mm O₂
        </ChemText>
      )}
      {reacted && preset.assayType === 'gelatin-liquefaction' && (
        <span className="text-[10px] font-bold text-emerald-800">
          {isGelSolid
            ? isAr
              ? 'صلب (متمسّخ/شاهد)'
              : 'Solid gel'
            : isAr
              ? 'سائل متميّع ✓'
              : 'Liquefied ✓'}
        </span>
      )}
      {reacted && preset.assayType === 'browning-slice' && (
        <ChemText className="text-[10px] font-bold text-amber-900">
          A₄₂₀ {(0.06 + signal * 0.82).toFixed(2)}
        </ChemText>
      )}
      {reacted && preset.assayType === 'phenolphthalein-fade' && (
        <ChemText className="text-[10px] font-bold text-pink-800">
          pH {(8.5 - signal * 2.1).toFixed(1)}
        </ChemText>
      )}
      {reacted && preset.assayType === 'lox-a234-aroma' && (
        <ChemText className="text-[10px] font-bold text-violet-800">
          A₂₃₄ {a234Val.toFixed(2)}
        </ChemText>
      )}
      {reacted && preset.assayType === 'alliinase-crush-balloon' && (
        <span className={`text-[10px] font-bold ${balloonInflated ? 'text-sky-700' : 'text-rose-700'}`}>
          {balloonInflated
            ? isAr
              ? 'CO₂ نشط (منتفخ)'
              : 'CO₂ active'
            : isAr
              ? 'تثبيط خميرة ✓'
              : 'Yeast inhibited ✓'}
        </span>
      )}
      {reacted && preset.assayType === 'citrus-stain-tiles' && (
        <ChemText className="text-[10px] font-bold text-amber-800">
          {clearingPct}% clear
        </ChemText>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Enzyme Engineering, Frugal Extraction & Kinetics Lab                  */
/* -------------------------------------------------------------------------- */

export const EnzymeEngineeringLab: React.FC<EnzymeEngineeringLabProps> = ({
  mode: initialMode = 'training',
  muted = false,
  onToggleMute,
  onExit,
  onCompleted,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [state, setState] = useState<EnzymeLabState>(() =>
    createInitialEnzymeState(initialMode, 'extraction', 'catalase', null)
  );
  const [presetGroup, setPresetGroup] = useState<PresetGroup>('core');
  const [modeBarCollapsed, setModeBarCollapsed] = useState(false);
  const [padOpen, setPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [substrateDragPos, setSubstrateDragPos] = useState<{ x: number; y: number } | null>(null);
  const structureSvgRef = useRef<SVGSVGElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Homogenization loop while stirring with stir bar & liquid
  useEffect(() => {
    if (!state.stirBarInBeaker || state.stirRpm < 150 || state.bufferVolumeMl < 25) return;
    if (state.homogeneityPct >= 100) return;
    const id = window.setInterval(() => {
      setState((prev) => {
        if (!prev.stirBarInBeaker || prev.stirRpm < 150 || prev.homogeneityPct >= 100) return prev;
        const gain = Math.min(8, (prev.stirRpm / 120) * 1.6);
        return {
          ...prev,
          homogeneityPct: Math.min(100, prev.homogeneityPct + gain),
        };
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [state.stirBarInBeaker, state.stirRpm, state.bufferVolumeMl, state.homogeneityPct]);

  const preset = ENZYME_PRESET_MAP[state.presetId];
  const isExam = state.labMode === 'exam';
  const hideMysteryIdentity = state.trainingStyle === 'mystery' && !state.submitted;
  const extractionIntegrity = useMemo(() => computeExtractionIntegrity(state), [state]);
  const evaluation = useMemo(() => evaluateEnzymeRun(state), [state]);

  const switchTrainingStyle = useCallback(
    (style: EnzymeTrainingStyle) => {
      setSelectedHotspotId(null);
      setState((prev) => {
        if (style === 'mystery') {
          const nextCase = pickNextMysteryCase(prev.mysteryCase?.key ?? null);
          return createInitialEnzymeState(prev.labMode, 'mystery', nextCase.presetId, nextCase);
        }
        return createInitialEnzymeState(prev.labMode, style, prev.presetId, null);
      });
      setModeBarCollapsed(true);
    },
    []
  );

  const switchPreset = useCallback((id: EnzymePresetId) => {
    setSelectedHotspotId(null);
    setPresetGroup(ENZYME_PRESET_MAP[id].group);
    setState((prev) => createInitialEnzymeState(prev.labMode, prev.trainingStyle, id, null));
  }, []);

  const startNewRandomChallenge = useCallback(() => {
    setSelectedHotspotId(null);
    setState((prev) => {
      if (prev.trainingStyle === 'mystery') {
        const nextCase = pickNextMysteryCase(prev.mysteryCase?.key ?? null);
        return createInitialEnzymeState(prev.labMode, 'mystery', nextCase.presetId, nextCase);
      }
      const nextId = pickNextPresetId(prev.presetId);
      setPresetGroup(ENZYME_PRESET_MAP[nextId].group);
      return createInitialEnzymeState(prev.labMode, prev.trainingStyle, nextId, null);
    });
    showToast(isAr ? 'تم تحميل تحدٍّ جديد دون تكرار!' : 'Loaded a fresh non-repeating challenge!');
  }, [isAr, showToast]);

  const switchLabMode = useCallback((labMode: EnzymeLabMode) => {
    setState((prev) => ({ ...prev, labMode }));
  }, []);

  const handleSetStage = useCallback((stage: EnzymeStage) => {
    setState((prev) => ({ ...prev, stage }));
    setModeBarCollapsed(true);
  }, []);

  const handleSubmit = useCallback(() => {
    setState((prev) => ({ ...prev, submitted: true, stage: 'report' }));
    onCompleted?.(evaluation.score, evaluation.passed);
    showToast(
      isAr
        ? `تم اعتماد التقرير! النتيجة: ${evaluation.score}%`
        : `Report submitted! Score: ${evaluation.score}%`
    );
  }, [evaluation.passed, evaluation.score, isAr, onCompleted, showToast]);

  /* ------------------ Stage 4 Plot Data ------------------ */
  const bellCurveData = useMemo(() => {
    const tempPts: { x: number; y: number }[] = [];
    for (let t = 0; t <= 90; t += 3) {
      tempPts.push({ x: t, y: computeThermalFactor(t, preset) });
    }
    const phPts: { x: number; y: number }[] = [];
    for (let p = 2; p <= 11; p += 0.3) {
      phPts.push({ x: p, y: computePhFactor(p, preset) });
    }
    return { tempPts, phPts };
  }, [preset]);

  const apparentKinetics = useMemo(
    () => getApparentKinetics(preset.vmaxUml, preset.kmMm, state.inhibitor),
    [preset.kmMm, preset.vmaxUml, state.inhibitor]
  );

  const currentRate = useMemo(() => {
    const base = computeMichaelisMentenRate(
      state.substrateConcMm,
      preset.vmaxUml,
      preset.kmMm,
      state.inhibitor
    );
    return (
      base *
      computeThermalFactor(state.kineticTempC, preset) *
      computePhFactor(state.kineticPh, preset)
    );
  }, [preset, state.inhibitor, state.kineticPh, state.kineticTempC, state.substrateConcMm]);

  const lbBasePts = useMemo(
    () => computeLineweaverBurkPoints(preset.vmaxUml, preset.kmMm, 'none', [2, 3, 5, 10, 20, 40]),
    [preset.kmMm, preset.vmaxUml]
  );
  const lbInhPts = useMemo(
    () =>
      computeLineweaverBurkPoints(
        preset.vmaxUml,
        preset.kmMm,
        state.inhibitor,
        [2, 3, 5, 10, 20, 40]
      ),
    [preset.kmMm, preset.vmaxUml, state.inhibitor]
  );

  const maxSPlot = Math.max(50, preset.kmMm * 4);
  const lbMaxX = 0.55;
  const lbMaxY = Math.max(
    ...lbBasePts.map((p) => p.invV),
    ...lbInhPts.map((p) => p.invV),
    0.08
  ) * 1.15;

  const activeHotspot =
    preset.hotspots.find((h) => h.id === selectedHotspotId) ?? null;

  const remainingPct = Math.round(computeRemainingActivityPct(state));

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] w-full bg-slate-100 text-slate-900 flex flex-col"
    >
      {/* ===================== COMPACT TOP HEADER ===================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'رجوع' : 'Back'}
            className="w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {isAr ? 'هندسة الإنزيمات والاستخلاص والحركية' : 'Enzyme Engineering & Kinetics Lab'}
            </h1>
            <p className="text-[10.5px] font-semibold text-slate-500 truncate">
              {hideMysteryIdentity
                ? isAr
                  ? 'عيّنة مجهولة (U) — شخّص الإنزيم والخلل'
                  : 'Unknown Extract (U) — Diagnose Enzyme & Fault'
                : renderChemBidi(`${preset.name[isAr ? 'ar' : 'en']} · ${preset.ecNumber}`, isAr)}
            </p>
          </div>
        </div>

        {/* Single header tool cluster — ONE LabPad icon, NO duplicate floating FAB! */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setModeBarCollapsed((v) => !v)}
            className="h-8 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10.5px] font-extrabold text-slate-700 flex items-center gap-1 cursor-pointer"
            title={isAr ? 'تبديل النمط والإنزيم' : 'Switch Mode / Enzyme'}
          >
            <FlaskConical className="w-3.5 h-3.5 text-sky-600" />
            <span className="hidden sm:inline">{isAr ? 'الأنماط' : 'Modes'}</span>
            {modeBarCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => setCalcOpen((v) => !v)}
            aria-label={isAr ? 'الآلة الحاسبة العلمية' : 'Scientific Calculator'}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              calcOpen
                ? 'bg-sky-600 border-sky-700 text-white'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Calculator className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPadOpen(true)}
            aria-label={isAr ? 'دفتر المختبر LabPad' : 'LabPad'}
            className="w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-emerald-700 flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* ===================== AUTO-COLLAPSIBLE MODE BAR ===================== */}
      {!modeBarCollapsed && (
        <div className="bg-white border-b border-slate-200 px-2.5 sm:px-4 py-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'extraction', ar: 'A: الاستخلاص والفعالية', en: 'A: Extraction' },
                  { id: 'kinetics', ar: 'B: العوامل والحركية', en: 'B: Kinetics #46' },
                  { id: 'mystery', ar: 'C: تحدّي التشخيص', en: 'C: Mystery Hunt' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`enzyme-style-${m.id}`}
                  onClick={() => switchTrainingStyle(m.id)}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-extrabold border cursor-pointer transition-colors ${
                    state.trainingStyle === m.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {isAr ? m.ar : m.en}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              {(['training', 'exam'] as const).map((lm) => (
                <button
                  key={lm}
                  type="button"
                  onClick={() => switchLabMode(lm)}
                  className={`h-6 px-2 rounded-md text-[10.5px] font-extrabold cursor-pointer ${
                    state.labMode === lm ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  {lm === 'training' ? (isAr ? 'تدريب' : 'Training') : isAr ? 'امتحان' : 'Exam'}
                </button>
              ))}
            </div>
          </div>

          {/* Grouped scrollable preset selector (hidden in Mode C Mystery until submitted) */}
          {state.trainingStyle !== 'mystery' && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'core' as const, ar: 'إنزيمات أساسية (4)', en: 'Core Enzymes (4)' },
                    { id: 'extended' as const, ar: 'توسعة واستخدامات (5)', en: 'Extended & Applied (5)' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    data-testid={`enzyme-group-${g.id}`}
                    onClick={() => setPresetGroup(g.id)}
                    className={`h-6 px-2 rounded-md border text-[10.5px] font-extrabold cursor-pointer transition-colors ${
                      presetGroup === g.id
                        ? 'bg-sky-600 border-sky-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {isAr ? g.ar : g.en}
                  </button>
                ))}
              </div>
              <div className="flex flex-nowrap overflow-x-auto items-center gap-1.5 pb-0.5">
                {ENZYME_PRESETS.filter((p) => p.group === presetGroup).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`enzyme-preset-${p.id}`}
                    onClick={() => switchPreset(p.id)}
                    className={`shrink-0 h-7 px-2.5 rounded-lg border text-[11px] font-extrabold cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                      state.presetId === p.id
                        ? `${p.badgeBgClass} ${p.badgeTextClass} ring-1 ring-current`
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{isAr ? p.shortName.ar : p.shortName.en}</span>
                    {!isExam && (
                      <ChemText className="text-[9.5px] opacity-75">{p.ecNumber}</ChemText>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================== 5-TAB UNCLIPPED MOBILE DOCK ===================== */}
      <nav
        aria-label={isAr ? 'مراحل التجربة' : 'Lab Stages'}
        className="bg-slate-50 border-b border-slate-200 px-1.5 sm:px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto"
      >
        {STAGES.map((st) => (
          <button
            key={st.id}
            type="button"
            data-testid={`enzyme-tab-${st.id}`}
            onClick={() => handleSetStage(st.id)}
            className={`flex-1 min-w-[66px] h-8 px-1.5 rounded-xl text-[10.5px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
              state.stage === st.id
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {isAr ? st.label.ar : st.label.en}
          </button>
        ))}
      </nav>

      {/* ===================== TOAST ===================== */}
      {toast && (
        <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
          <div className="rounded-xl bg-slate-900/95 text-white text-xs font-bold px-3.5 py-2 shadow-lg border border-slate-700">
            {toast}
          </div>
        </div>
      )}

      {/* ===================== MAIN NATURAL-SCROLLING WORKSPACE ===================== */}
      <main className="flex-1 w-full max-w-5xl mx-auto p-2.5 sm:p-4 space-y-3 pb-10">
        {/* Scientific Honesty Banner for Multi-Enzyme Crude Extracts (e.g. citrus_cleaner) */}
        {preset.honestyLabel && !hideMysteryIdentity && (
          <div
            data-testid="enzyme-honesty-banner"
            className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 flex items-start gap-2 text-[11.5px] font-bold text-amber-950"
          >
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{renderChemBidi(isAr ? preset.honestyLabel.ar : preset.honestyLabel.en, isAr)}</span>
          </div>
        )}

        {/* ---------- STAGE 1: STRUCTURE & ACTIVE SITE ---------- */}
        {state.stage === 'structure' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? '1. استكشاف البنية والموقع الفعّال (التلاؤم المستحث)'
                    : '1. Active-Site Structure & Induced Fit Explorer'}
                </h2>
                <p className="text-[11.5px] font-semibold text-slate-500">
                  {hideMysteryIdentity
                    ? isAr
                      ? 'اسحب الركيزة نحو الجيب التحفيزي وقارن أثر الحرارة وpH.'
                      : 'Drag the substrate into the pocket and compare heat/pH unfolding.'
                    : renderChemBidi(
                        `${preset.reactionEquation} · ${preset.activeSiteResidues}`,
                        isAr
                      )}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'native', ar: 'طبيعي', en: 'Native' },
                    { id: 'heat', ar: 'حرارة مفرطة', en: 'Heat Denatured' },
                    { id: 'ph', ar: 'خلل pH', en: 'Extreme pH' },
                  ] as const
                ).map((cond) => (
                  <button
                    key={cond.id}
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        structureCondition: cond.id,
                        substrateDocked: cond.id === 'native' ? prev.substrateDocked : false,
                      }))
                    }
                    className={`h-7 px-2.5 rounded-lg border text-[11px] font-extrabold cursor-pointer ${
                      state.structureCondition === cond.id
                        ? cond.id === 'native'
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-rose-600 border-rose-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {isAr ? cond.ar : cond.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex flex-col items-center">
              <svg
                ref={structureSvgRef}
                viewBox="0 0 340 190"
                preserveAspectRatio="xMidYMid meet"
                className="w-full max-w-[520px] min-h-[210px] sm:min-h-[240px]"
                style={{ touchAction: 'none' }}
              >
                {/* Folded vs unfolded enzyme protein silhouette */}
                <path
                  d={
                    state.structureCondition === 'native'
                      ? 'M 62 152 C 42 128 48 64 96 48 C 122 38 134 52 138 78 C 142 108 198 108 202 78 C 206 52 218 38 244 48 C 292 64 298 128 278 152 C 254 172 86 172 62 152 Z'
                      : state.structureCondition === 'heat'
                        ? 'M 40 130 C 80 40 130 165 170 72 C 210 155 260 55 305 135 C 285 162 210 156 170 112 C 130 156 60 168 40 130 Z'
                        : 'M 60 148 C 52 96 76 52 110 56 C 122 58 120 118 148 118 C 188 118 190 50 228 52 C 276 58 296 112 276 148 C 250 172 90 172 60 148 Z'
                  }
                  fill={
                    state.structureCondition === 'native'
                      ? `${preset.accentHex}22`
                      : '#FEE2E2'
                  }
                  stroke={state.structureCondition === 'native' ? preset.accentHex : '#E11D48'}
                  strokeWidth={2.5}
                />

                {/* Active-site catalytic hotspots */}
                {preset.hotspots.map((h) => {
                  const shiftX = state.structureCondition === 'heat' ? (h.cx > 170 ? 22 : -22) : 0;
                  const shiftY = state.structureCondition === 'ph' ? -14 : 0;
                  return (
                    <g
                      key={h.id}
                      transform={`translate(${h.cx + shiftX}, ${h.cy + shiftY})`}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedHotspotId(h.id);
                        setState((prev) => ({
                          ...prev,
                          inspectedHotspots: prev.inspectedHotspots.includes(h.id)
                            ? prev.inspectedHotspots
                            : [...prev.inspectedHotspots, h.id],
                        }));
                      }}
                    >
                      <circle r={12} fill={h.color} opacity={0.2} />
                      <circle r={7} fill={h.color} stroke="#FFFFFF" strokeWidth={1.6} />
                      {!isExam && !hideMysteryIdentity && (
                        <text
                          y={22}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontWeight={800}
                          fill="#0F172A"
                          direction="ltr"
                        >
                          {h.label.en.split(' ')[0]}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Pocket target glow in training */}
                {!isExam && state.structureCondition === 'native' && !state.substrateDocked && (
                  <ellipse
                    cx={170}
                    cy={76}
                    rx={26}
                    ry={14}
                    fill="none"
                    stroke="#0EA5E9"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                  />
                )}

                {/* Draggable Substrate shape (Lock & Key / Induced Fit) */}
                {(() => {
                  const sx =
                    substrateDragPos?.x ?? (state.substrateDocked ? 170 : 170);
                  const sy =
                    substrateDragPos?.y ?? (state.substrateDocked ? 78 : 26);
                  return (
                    <g
                      data-testid="enzyme-substrate-drag"
                      transform={`translate(${sx}, ${sy})`}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                      onPointerDown={(e) => {
                        if (!structureSvgRef.current) return;
                        e.preventDefault();
                        safeSetPointerCapture(e.currentTarget, e.pointerId);
                        const pt = clientToSvgPoint(
                          structureSvgRef.current,
                          e.clientX,
                          e.clientY
                        );
                        setSubstrateDragPos({ x: pt.x, y: pt.y - (e.pointerType === 'touch' ? 14 : 0) });
                      }}
                      onPointerMove={(e) => {
                        if (!substrateDragPos || !structureSvgRef.current) return;
                        const pt = clientToSvgPoint(
                          structureSvgRef.current,
                          e.clientX,
                          e.clientY
                        );
                        setSubstrateDragPos({ x: pt.x, y: pt.y - (e.pointerType === 'touch' ? 14 : 0) });
                      }}
                      onPointerUp={(e) => {
                        safeReleasePointerCapture(e.currentTarget, e.pointerId);
                        if (substrateDragPos && Math.hypot(substrateDragPos.x - 170, substrateDragPos.y - 78) < 38) {
                          if (state.structureCondition === 'native') {
                            setState((prev) => ({ ...prev, substrateDocked: true }));
                            showToast(
                              isAr
                                ? 'تطابق ممتاز! تم ارتباط الركيزة بالموقع الفعّال.'
                                : 'Induced fit achieved! Substrate docked in the active site.'
                            );
                          } else {
                            showToast(
                              isAr
                                ? 'الجيب متمسّخ! لا تستطيع الركيزة الارتباط.'
                                : 'Pocket denatured! Substrate cannot bind.'
                            );
                          }
                        }
                        setSubstrateDragPos(null);
                      }}
                    >
                      <polygon
                        points="-22,-10 22,-10 14,14 -14,14"
                        fill={state.substrateDocked ? '#10B981' : '#F59E0B'}
                        stroke="#78350F"
                        strokeWidth={1.6}
                      />
                      <text
                        y={4}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={900}
                        fill="#FFFFFF"
                        direction="ltr"
                      >
                        {hideMysteryIdentity ? 'S' : preset.substrateFormula}
                      </text>
                    </g>
                  );
                })()}

                {/* Condition caption inside SVG */}
                <text
                  x={170}
                  y={178}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={800}
                  fill={state.structureCondition === 'native' ? '#0F766E' : '#BE123C'}
                >
                  {state.structureCondition === 'native'
                    ? isAr
                      ? state.substrateDocked
                        ? 'معقّد E–S تشكّل بنجاح (تلاؤم مستحث)'
                        : 'اسحب الركيزة (S) داخل الجيب الفعّال'
                      : state.substrateDocked
                        ? 'E–S complex formed (induced fit)'
                        : 'Drag substrate (S) into the active site'
                    : state.structureCondition === 'heat'
                      ? isAr
                        ? 'تفكك حراري — انفتح الجيب التحفيزي'
                        : 'Heat unfolded — catalytic pocket destroyed'
                      : isAr
                        ? 'خلل pH — تغيّر شحنات الثنائية التحفيزية'
                        : 'pH shift — broken catalytic charge pair'}
                </text>
              </svg>
            </div>

            {!isExam && activeHotspot && !hideMysteryIdentity && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-2.5 text-xs">
                <span className="font-extrabold text-sky-900">
                  {renderChemBidi(isAr ? activeHotspot.label.ar : activeHotspot.label.en, isAr)}:{' '}
                </span>
                <span className="font-semibold text-sky-950">
                  {renderChemBidi(isAr ? activeHotspot.role.ar : activeHotspot.role.en, isAr)}
                </span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleSetStage('extract')}
                className="tactile-btn h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'التالي: 2. الاستخلاص البارد ←' : 'Next: 2. Cold Extraction →'}
              </button>
            </div>
          </section>
        )}

        {/* ---------- STAGE 2: EXTRACTION (STANDARD A + STANDARD B) ---------- */}
        {state.stage === 'extract' && (
          <section className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* STANDARD A: Dual HPLC Analytical Balances */}
              <div className="space-y-3">
                <StandardABalanceCard
                  title={isAr ? `وزن ملح المنظّم (${preset.extractionBuffer.saltFormula})` : `Buffer Salt (${preset.extractionBuffer.saltFormula})`}
                  boatLabel={preset.extractionBuffer.saltFormula}
                  targetG={preset.extractionBuffer.targetSaltG}
                  maxG={2.0}
                  stepCoarse={0.05}
                  stepFine={0.01}
                  massG={state.saltMassG}
                  tared={state.saltBalanceTared}
                  transferred={state.saltTransferred}
                  isExam={isExam}
                  isAr={isAr}
                  testId="enzyme-salt-balance"
                  onTare={() => setState((prev) => ({ ...prev, saltBalanceTared: true }))}
                  onChangeMass={(nextG, skipped) =>
                    setState((prev) => ({
                      ...prev,
                      saltMassG: nextG,
                      skippedTarePenalty: prev.skippedTarePenalty || skipped,
                    }))
                  }
                  onTransfer={() =>
                    setState((prev) => ({ ...prev, saltTransferred: true }))
                  }
                />

                <StandardABalanceCard
                  title={
                    hideMysteryIdentity
                      ? isAr
                        ? 'وزن العيّنة الخام المجهولة (U)'
                        : 'Raw Unknown Sample (U)'
                      : isAr
                        ? `وزن المصدر الحيوي (${preset.source.ar})`
                        : `Raw Source (${preset.source.en})`
                  }
                  boatLabel={hideMysteryIdentity ? 'SAMPLE U' : preset.shortName.en.toUpperCase()}
                  targetG={preset.targetSampleMassG}
                  maxG={15.0}
                  stepCoarse={0.5}
                  stepFine={0.1}
                  massG={state.sampleMassG}
                  tared={state.sampleBalanceTared}
                  transferred={state.sampleTransferred}
                  isExam={isExam}
                  isAr={isAr}
                  testId="enzyme-sample-balance"
                  onTare={() => setState((prev) => ({ ...prev, sampleBalanceTared: true }))}
                  onChangeMass={(nextG, skipped) =>
                    setState((prev) => ({
                      ...prev,
                      sampleMassG: nextG,
                      skippedTarePenalty: prev.skippedTarePenalty || skipped,
                    }))
                  }
                  onTransfer={() =>
                    setState((prev) => ({ ...prev, sampleTransferred: true }))
                  }
                />
              </div>

              {/* STANDARD B: Canonical MagneticStirrerBeaker Verbatim + Tilt-and-Pour + Filtration */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3 flex flex-col gap-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    <Beaker className="w-4 h-4 text-sky-600" />
                    <span>
                      {isAr
                        ? 'المزج والتحريك المغناطيسي ومعايرة pH'
                        : 'Magnetic Mixing, Stirring & pH Adjustment'}
                    </span>
                  </div>
                  <ChemText className="text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-slate-900 text-emerald-400">
                    pH {state.phProbeDocked ? state.bufferPh.toFixed(2) : '--.--'}
                  </ChemText>
                </div>

                {/* Mandatory Single Source-of-Truth MagneticStirrerBeaker (Mobile Phase Prep Standard) */}
                <div className="h-[300px] sm:h-[325px] w-full flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 rounded-2xl border border-slate-200 p-2 overflow-hidden">
                  <MagneticStirrerBeaker
                    volumeMl={state.bufferVolumeMl}
                    maxVolumeMl={150}
                    rpm={state.stirRpm}
                    maxRpm={1200}
                    maxSafeRpm={900}
                    onChangeRpm={(rpm) => setState((prev) => ({ ...prev, stirRpm: rpm }))}
                    homogeneityPct={state.homogeneityPct}
                    hasStirBar={state.stirBarInBeaker}
                    showElectrode={state.phProbeDocked}
                    showHeaterTemp
                    heaterTempC={state.extractTempC}
                    compact
                    isAr={isAr}
                    labels={{
                      stirrerTitle: isAr ? 'محرك مغناطيسي بارد' : 'Cold Stirrer',
                      rpmLabel: 'RPM',
                      volLabel: isAr ? 'الحجم' : 'Vol',
                      mixLabel: isAr ? 'التجانس' : 'Mix',
                      tempLabel: '°C',
                    }}
                    testIds={{
                      chassis: 'enzyme-stirrer-chassis',
                      beaker: 'enzyme-beaker-dropzone',
                      rpmReadout: 'enzyme-rpm-readout',
                    }}
                  />
                </div>

                {/* Standard B Tilt-and-Pour Bottles + Hardware Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <HoldPourBottle
                    label={isAr ? 'اسكب المنظّم البارد' : 'Pour Cold Buffer'}
                    formula="+mL"
                    colorClass="bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100"
                    testId="enzyme-pour-buffer"
                    onTick={() =>
                      setState((prev) => ({
                        ...prev,
                        bufferVolumeMl: Math.min(150, prev.bufferVolumeMl + 8),
                      }))
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, stirBarInBeaker: !prev.stirBarInBeaker }))
                    }
                    className={`tactile-btn h-9 px-2.5 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                      state.stirBarInBeaker
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    {state.stirBarInBeaker
                      ? isAr
                        ? '✓ قضيب التحريك بالداخل'
                        : '✓ Stir Bar In'
                      : isAr
                        ? 'أضف قضيب التحريك'
                        : 'Drop Stir Bar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({ ...prev, phProbeDocked: !prev.phProbeDocked }))
                    }
                    className={`tactile-btn h-9 px-2.5 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                      state.phProbeDocked
                        ? 'bg-teal-50 border-teal-300 text-teal-800'
                        : 'bg-slate-50 border-slate-300 text-slate-700'
                    }`}
                  >
                    {state.phProbeDocked
                      ? isAr
                        ? '✓ قطب pH مُركّب'
                        : '✓ pH Probe In'
                      : isAr
                        ? 'أدخل قطب pH'
                        : 'Dock pH Probe'}
                  </button>
                  <HoldPourBottle
                    label="NaOH"
                    formula="0.2 M ↑pH"
                    colorClass="bg-cyan-50 border-cyan-300 text-cyan-900 hover:bg-cyan-100"
                    disabled={state.bufferVolumeMl < 20}
                    onTick={() =>
                      setState((prev) => ({
                        ...prev,
                        bufferPh: Number(Math.min(11, prev.bufferPh + 0.15).toFixed(2)),
                      }))
                    }
                  />
                  <HoldPourBottle
                    label="HCl"
                    formula="0.2 M ↓pH"
                    colorClass="bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                    disabled={state.bufferVolumeMl < 20}
                    onTick={() =>
                      setState((prev) => ({
                        ...prev,
                        bufferPh: Number(Math.max(2, prev.bufferPh - 0.15).toFixed(2)),
                      }))
                    }
                  />
                </div>

                {/* Cold-Chain Ice Bath vs Warm Trap + Filtration */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="enzyme-ice-bath"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          iceBathUsed: true,
                          extractTempC: 4,
                        }))
                      }
                      className={`tactile-btn h-8 px-2.5 rounded-xl border text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                        state.iceBathUsed
                          ? 'bg-sky-600 border-sky-700 text-white'
                          : 'bg-sky-50 border-sky-300 text-sky-900'
                      }`}
                    >
                      <Snowflake className="w-3.5 h-3.5" />
                      <ChemText>{isAr ? 'حمّام ثلجي 0–4 °C' : 'Ice Bath 0–4 °C'}</ChemText>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          iceBathUsed: false,
                          extractTempC: Math.min(80, prev.extractTempC + 18),
                        }))
                      }
                      className="h-8 px-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Thermometer className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تسخين (اختبار التلف)' : 'Warm Trap'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="enzyme-filter-btn"
                      onClick={() => setState((prev) => ({ ...prev, filtered: true }))}
                      className={`tactile-btn h-8 px-2.5 rounded-xl border text-[11px] font-extrabold flex items-center gap-1 cursor-pointer ${
                        state.filtered
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-slate-50 border-slate-300 text-slate-800'
                      }`}
                    >
                      <Filter className="w-3.5 h-3.5" />
                      <span>{state.filtered ? (isAr ? '✓ مُرشّح' : '✓ Filtered') : isAr ? 'ترشيح بالشاش' : 'Filter Mesh'}</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <ChemText className="text-[11px] font-bold text-slate-600">
                      Integrity: {Math.round(extractionIntegrity * 100)}%
                    </ChemText>
                    <button
                      type="button"
                      onClick={() => handleSetStage('assay')}
                      className="tactile-btn h-8 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      {isAr ? 'التالي: 3. المقايسة ←' : 'Next: 3. Assay →'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ---------- STAGE 3: ASSAY (3-Tube Proof OR Mode C Mystery Screening) ---------- */}
        {state.stage === 'assay' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {state.trainingStyle === 'mystery'
                    ? isAr
                      ? '3. فحص العيّنة المجهولة (U) عبر الأنابيب الثمانية'
                      : '3. Screen Unknown Extract (U) Across 8 Substrate Tubes'
                    : isAr
                      ? '3. إثبات الفعالية (طازج مقابل مغلي مقابل شاهد سالب)'
                      : '3. 3-Tube Proof of Activity (Fresh vs. Boiled vs. Blank)'}
                </h2>
                <p className="text-[11.5px] font-semibold text-slate-500">
                  {state.trainingStyle === 'mystery'
                    ? isAr
                      ? 'اختبر المستخلص المجهول في كل ركيزة ثم أجرِ اختبار الحرارة لتشخيص الإنزيم والخلل.'
                      : 'Add unknown extract (U) to each substrate tube and run the heat test to identify it.'
                    : renderChemBidi(isAr ? preset.assayLabel.ar : preset.assayLabel.en, isAr)}
                </p>
              </div>
              {state.trainingStyle === 'mystery' && (
                <button
                  type="button"
                  onClick={startNewRandomChallenge}
                  className="h-8 px-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'عيّنة جديدة' : 'New Mystery'}</span>
                </button>
              )}
            </div>

            {state.trainingStyle === 'mystery' && state.mysteryCase ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {DIAGNOSTIC_SUBSTRATE_TUBES.map((tube) => {
                    const tested = Boolean(state.mysteryTubesTested[tube.id]);
                    const targetPreset = ENZYME_PRESETS.find((p) => p.assayTubeId === tube.id)!;
                    const sig = computeDiagnosticSubstrateSignal(
                      state.mysteryCase!.presetId,
                      tube.id,
                      state.mysteryCase!.fault
                    );
                    return (
                      <div
                        key={tube.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 flex flex-col items-center gap-1.5"
                      >
                        <AssayTubeSvg
                          preset={targetPreset}
                          label={isAr ? tube.label.ar : tube.label.en}
                          signal={sig}
                          reacted={tested}
                          showTilt={tested}
                          tubeRole="diagnostic"
                          isAr={isAr}
                        />
                        <button
                          type="button"
                          data-testid={`mystery-tube-${tube.id}`}
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              mysteryTubesTested: {
                                ...prev.mysteryTubesTested,
                                [tube.id]: true,
                              },
                            }))
                          }
                          className={`tactile-btn h-7 px-2.5 rounded-lg text-[10.5px] font-extrabold cursor-pointer ${
                            tested
                              ? 'bg-emerald-100 border border-emerald-300 text-emerald-800'
                              : 'bg-sky-600 hover:bg-sky-500 text-white'
                          }`}
                        >
                          {tested
                            ? isAr
                              ? '✓ تم الاختبار'
                              : '✓ Tested'
                            : isAr
                              ? 'أضف المستخلص U'
                              : 'Pipette U'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Thermal & Inhibition Screening Clues */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, mysteryThermalTested: true }))}
                    className="tactile-btn h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-[11px] cursor-pointer"
                  >
                    {isAr ? 'فحص الحرارة والتشخيص الحركي' : 'Run Thermal & Kinetic Screen'}
                  </button>
                  {state.mysteryThermalTested && (
                    <span className="font-bold text-amber-950">
                      {renderChemBidi(
                        state.mysteryCase.fault === 'none'
                          ? isAr
                            ? 'المستخلص قوي وينهار بالغليان — طبيعي (Vmax و Km قياسيان).'
                            : 'Strong signal lost on boiling — healthy native batch.'
                          : state.mysteryCase.fault === 'boiled'
                            ? isAr
                              ? 'الفعالية معدومة (~1%) قبل الغليان وبعده → تمسّخ حراري!'
                              : 'Near-zero (~1%) activity even before boiling → heat-denatured!'
                            : state.mysteryCase.fault === 'wrong-ph'
                              ? isAr
                                ? 'الفعالية ضعيفة لكنها تستعيد ~95% عند تعديل pH → خلل pH!'
                                : 'Weak signal that recovers when pH is adjusted → extreme pH fault!'
                              : state.mysteryCase.fault === 'competitive'
                                ? isAr
                                  ? 'عند زيادة [S] العالية يعود Vmax لطبيعته مع ارتفاع Km → مثبّط تنافسي!'
                                  : 'High [S] restores Vmax while Km_app increases → competitive inhibitor!'
                                : isAr
                                  ? 'ينخفض Vmax للنصف رغم زيادة [S] ويبقى Km ثابتاً → مثبّط غير تنافسي!'
                                  : 'Vmax drops even at saturating [S] while Km stays fixed → non-competitive!',
                        isAr
                      )}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                  {(
                    [
                      { id: 'fresh', ar: 'طازج (Fresh)', en: 'Fresh Extract' },
                      { id: 'boiled', ar: 'مغلي (شاهد تمسّخ)', en: 'Boiled Control' },
                      { id: 'blank', ar: 'شاهد سالب (Blank)', en: 'Blank Control' },
                    ] as const
                  ).map((t) => {
                    const tubeState = state.tubes[t.id];
                    const sig = computeAssayTubeSignal(
                      preset,
                      t.id,
                      extractionIntegrity,
                      'none',
                      {
                        ppoInhibitor: state.ppoInhibitor,
                        garlicCrushed: state.garlicCrushed,
                      }
                    );
                    return (
                      <div
                        key={t.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-2 sm:p-3 flex flex-col items-center gap-2"
                      >
                        <AssayTubeSvg
                          preset={preset}
                          label={isAr ? t.ar : t.en}
                          signal={sig}
                          reacted={tubeState.reacted}
                          showTilt={tubeState.reacted}
                          tubeRole={t.id}
                          isAr={isAr}
                        />
                        <button
                          type="button"
                          data-testid={`enzyme-run-tube-${t.id}`}
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              tubes: {
                                ...prev.tubes,
                                [t.id]: {
                                  substrateAdded: true,
                                  enzymeAdded: true,
                                  reacted: true,
                                },
                              },
                            }))
                          }
                          className={`tactile-btn h-8 px-2.5 rounded-xl text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer ${
                            tubeState.reacted
                              ? 'bg-emerald-100 border border-emerald-300 text-emerald-800'
                              : 'bg-sky-600 hover:bg-sky-500 text-white'
                          }`}
                        >
                          {tubeState.reacted
                            ? isAr
                              ? '✓ اكتمل التفاعل'
                              : '✓ Done'
                            : isAr
                              ? 'أضف الركيزة والإنزيم'
                              : 'Pipette & Run'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Phase 2 Compact Preset-Specific Contextual Controls */}
                {preset.id === 'ppo' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-amber-950">
                      {isAr ? 'مضاد تسمّر مضاف للأنبوب الطازج:' : 'Anti-browning Additive (Fresh Tube):'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'none', ar: 'بدون', en: 'None' },
                          { id: 'ascorbic', ar: 'Ascorbic', en: 'Ascorbic' },
                          { id: 'citric', ar: 'Citric', en: 'Citric' },
                          { id: 'edta', ar: 'EDTA', en: 'EDTA' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`ppo-inh-${opt.id}`}
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              ppoInhibitor: opt.id as PpoInhibitorChoice,
                            }))
                          }
                          className={`h-7 px-2.5 rounded-lg border text-[10.5px] font-extrabold cursor-pointer ${
                            state.ppoInhibitor === opt.id
                              ? 'bg-amber-700 border-amber-800 text-white'
                              : 'bg-white border-amber-300 text-slate-800 hover:bg-amber-100'
                          }`}
                        >
                          {isAr ? opt.ar : opt.en}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {preset.id === 'lipase' && state.tubes.fresh.reacted && (() => {
                  const sig = computeAssayTubeSignal(preset, 'fresh', extractionIntegrity);
                  const naohMl = Number((sig * 1.2).toFixed(2));
                  const uml = computeLipaseTitrationActivityUml({
                    naohVolumeMl: naohMl,
                    naohNormality: 0.01,
                    timeMin: 10,
                    enzymeVolMl: 1.0,
                    dilutionFactor: 5,
                  });
                  return (
                    <div className="rounded-xl border border-pink-200 bg-pink-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-pink-950">
                      <span>{isAr ? 'معايرة الأحماض الدهنية الحرّة (FFA):' : 'FFA Titration Readout:'}</span>
                      <ChemText className="font-lab-mono text-pink-900">
                        V_NaOH = {naohMl.toFixed(2)} mL (0.010 N) · {uml.toFixed(2)} U/mL
                      </ChemText>
                    </div>
                  );
                })()}

                {preset.id === 'lox' && state.tubes.fresh.reacted && (() => {
                  const sig = computeAssayTubeSignal(preset, 'fresh', extractionIntegrity);
                  const deltaA = Number((0.05 * sig).toFixed(3));
                  const rate = computeBeerLambertRateUmolMin({
                    deltaAbsPerMin: deltaA,
                    totalVolumeL: 0.003,
                    epsilonMInvCmInv: 25000,
                  });
                  const aroma =
                    sig > 0.72
                      ? isAr
                        ? 'أخضر عشبي طازج'
                        : 'Fresh green/grassy'
                      : sig > 0.35
                        ? isAr
                          ? 'بقولي خفيف'
                          : 'Mild beany'
                        : isAr
                          ? 'محايد'
                          : 'Neutral';
                  return (
                    <div className="rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-violet-950">
                      <span>
                        {isAr ? 'الطيف والمركّبات العطرية:' : 'UV & Aroma Profile:'}{' '}
                        <span className="px-2 py-0.5 rounded-md bg-white border border-violet-200 text-violet-900">
                          {aroma}
                        </span>
                      </span>
                      <ChemText className="font-lab-mono text-violet-900">
                        ΔA₂₃₄/min = {deltaA.toFixed(3)} · {rate.toFixed(4)} µmol/min
                      </ChemText>
                    </div>
                  );
                })()}

                {preset.id === 'alliinase' && (() => {
                  const freshSig = computeAssayTubeSignal(
                    preset,
                    'fresh',
                    extractionIntegrity,
                    'none',
                    { garlicCrushed: state.garlicCrushed }
                  );
                  const pctInh = computePctInhibition(100, (1 - freshSig * 0.78) * 100);
                  return (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-rose-950">
                          {isAr ? 'حالة نسيج الثوم:' : 'Tissue Prep:'}
                        </span>
                        <button
                          type="button"
                          data-testid="alliinase-toggle-crush"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              garlicCrushed: !prev.garlicCrushed,
                            }))
                          }
                          className={`tactile-btn h-7 px-3 rounded-lg border text-[11px] font-extrabold cursor-pointer ${
                            state.garlicCrushed
                              ? 'bg-rose-600 border-rose-700 text-white'
                              : 'bg-white border-slate-300 text-slate-800'
                          }`}
                        >
                          {state.garlicCrushed
                            ? isAr
                              ? 'مهروس ✓'
                              : 'Crushed ✓'
                            : isAr
                              ? 'سليم'
                              : 'Intact'}
                        </button>
                      </div>
                      {state.tubes.fresh.reacted && (
                        <ChemText className="font-lab-mono font-bold text-rose-900">
                          Inhibition: {pctInh.toFixed(1)}%
                        </ChemText>
                      )}
                    </div>
                  );
                })()}

                {preset.id === 'citrus_cleaner' && (
                  <div
                    data-testid="citrus-tile-comparison"
                    className="rounded-xl border border-orange-200 bg-orange-50/70 p-2.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-extrabold text-orange-950">
                      <span>{isAr ? 'مقارنة إزالة الدهون (4 شواهد علمية):' : '4-Tile Grease Clearing Comparison:'}</span>
                      {!isExam && (
                        <span className="text-[10px] font-bold text-orange-800">
                          {isAr
                            ? 'المغلي يحتفظ بجزء من الفاعلية بسبب الأحماض والـ D-limonene'
                            : 'Boiled extract retains partial clearing from acids + D-limonene'}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'raw', ar: 'خام', en: 'Raw', cls: 'bg-emerald-600' },
                          { id: 'boiled', ar: 'مغلي', en: 'Boiled', cls: 'bg-amber-500' },
                          { id: 'acid', ar: 'حمض مخفّف', en: 'Acid Ctrl', cls: 'bg-orange-400' },
                          { id: 'water', ar: 'ماء', en: 'Water', cls: 'bg-slate-400' },
                        ] as const
                      ).map((tile) => {
                        const pct = computeCitrusClearingPct(tile.id, extractionIntegrity);
                        return (
                          <div key={tile.id} className="rounded-lg border border-orange-200 bg-white p-1.5 text-center space-y-1">
                            <div className="text-[10px] font-extrabold text-slate-800">
                              {isAr ? tile.ar : tile.en}
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                              <div className={`h-full ${tile.cls}`} style={{ width: `${pct}%` }} />
                            </div>
                            <ChemText className="text-[10px] font-bold text-slate-700">
                              {pct}%
                            </ChemText>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleSetStage('kinetics')}
                className="tactile-btn h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'التالي: 4. العوامل والحركية ←' : 'Next: 4. Kinetics →'}
              </button>
            </div>
          </section>
        )}

        {/* ---------- STAGE 4: OPTIMIZATION & KINETICS (#46) ---------- */}
        {state.stage === 'kinetics' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? '4. تحسين الظروف وحركية Michaelis–Menten و Lineweaver–Burk'
                    : '4. Optimization & Michaelis–Menten / Lineweaver–Burk (#46)'}
                </h2>
                <p className="text-[11px] font-semibold text-slate-500">
                  {renderChemBidi(
                    isExam
                      ? 'اضبط الأقراص الدوّارة وقدّر Km و Vmax باستخدام الآلة الحاسبة.'
                      : `v = (Vmax·[S])/(Km+[S]) · v ≈ ${currentRate.toFixed(1)} U/mL · ${remainingPct}%`,
                    isAr
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-0.5 border border-slate-200">
                {(
                  [
                    { id: 'none', ar: 'بدون مثبّط', en: 'No Inhibitor' },
                    { id: 'competitive', ar: 'تنافسي', en: 'Competitive' },
                    { id: 'noncompetitive', ar: 'غير تنافسي', en: 'Non-Comp' },
                  ] as const
                ).map((inh) => (
                  <button
                    key={inh.id}
                    type="button"
                    data-testid={`enzyme-inhibitor-${inh.id}`}
                    onClick={() => setState((prev) => ({ ...prev, inhibitor: inh.id }))}
                    className={`h-7 px-2 rounded-lg text-[10.5px] font-extrabold cursor-pointer ${
                      state.inhibitor === inh.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    {isAr ? inh.ar : inh.en}
                  </button>
                ))}
              </div>
            </div>

            {/* 3 Tactile Rotary Dials (NO stacked HTML range sliders!) */}
            <div className="grid grid-cols-3 gap-2">
              <TactileRotaryDial
                label={isAr ? 'الحرارة' : 'Temp'}
                value={state.kineticTempC}
                min={0}
                max={90}
                step={1}
                unit="°C"
                accentHex="#F97316"
                testId="dial-temp"
                onChange={(v) => setState((prev) => ({ ...prev, kineticTempC: v }))}
              />
              <TactileRotaryDial
                label="pH"
                value={state.kineticPh}
                min={2}
                max={11}
                step={0.1}
                unit="pH"
                accentHex="#10B981"
                testId="dial-ph"
                onChange={(v) => setState((prev) => ({ ...prev, kineticPh: v }))}
              />
              <TactileRotaryDial
                label={isAr ? 'الركيزة [S]' : 'Substrate [S]'}
                value={state.substrateConcMm}
                min={1}
                max={Math.max(50, Math.round(preset.kmMm * 4))}
                step={1}
                unit="mM"
                accentHex="#38BDF8"
                testId="dial-substrate"
                onChange={(v) => setState((prev) => ({ ...prev, substrateConcMm: v }))}
              />
            </div>

            {/* Dual Tightly Cropped SVG Plots */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Plot 1: Temp & pH Bell Curve */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-800">
                  <span>{isAr ? 'منحنى الفعالية مقابل الحرارة / pH' : 'Activity vs. Temp (°C) & pH'}</span>
                  {!isExam && !hideMysteryIdentity && (
                    <ChemText className="text-[10px] text-emerald-700">
                      Opt: {preset.optTempRangeLabel}
                    </ChemText>
                  )}
                </div>
                <svg viewBox="0 0 300 175" preserveAspectRatio="xMidYMid meet" className="w-full min-h-[165px]">
                  <rect x={36} y={14} width={250} height={128} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1} />
                  {/* Temp curve (orange) */}
                  <path
                    d={bellCurveData.tempPts
                      .map((p, i) => {
                        const x = 36 + (p.x / 90) * 250;
                        const y = 142 - p.y * 116;
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth={2.5}
                  />
                  {/* pH bell curve (emerald dashed) */}
                  <path
                    d={bellCurveData.phPts
                      .map((p, i) => {
                        const x = 36 + ((p.x - 2) / 9) * 250;
                        const y = 142 - p.y * 116;
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                  />
                  {/* Current Temp marker */}
                  <circle
                    cx={36 + (state.kineticTempC / 90) * 250}
                    cy={142 - computeThermalFactor(state.kineticTempC, preset) * 116}
                    r={5}
                    fill="#EA580C"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  {/* Current pH marker */}
                  <circle
                    cx={36 + ((state.kineticPh - 2) / 9) * 250}
                    cy={142 - computePhFactor(state.kineticPh, preset) * 116}
                    r={5}
                    fill="#059669"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  <text x={161} y={162} textAnchor="middle" fontSize={11} fontWeight={700} fill="#475569" direction="ltr">
                    0–90 °C (solid) · pH 2–11 (dashed)
                  </text>
                  <text x={16} y={82} textAnchor="middle" fontSize={11} fontWeight={700} fill="#475569" transform="rotate(-90 16 82)" direction="ltr">
                    % Act
                  </text>
                </svg>
              </div>

              {/* Plot 2: Michaelis-Menten <-> Lineweaver-Burk */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-800">
                  <span>
                    {state.kineticsPlotMode === 'mm' ? 'Michaelis–Menten' : 'Lineweaver–Burk'}
                  </span>
                  <div className="flex gap-1">
                    {(['mm', 'lb'] as const).map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        data-testid={`plot-mode-${pm}`}
                        onClick={() => setState((prev) => ({ ...prev, kineticsPlotMode: pm }))}
                        className={`h-6 px-2 rounded-md border text-[10px] font-extrabold cursor-pointer ${
                          state.kineticsPlotMode === pm
                            ? 'bg-sky-600 border-sky-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        {pm === 'mm' ? 'v vs [S]' : '1/v vs 1/[S]'}
                      </button>
                    ))}
                  </div>
                </div>
                {state.kineticsPlotMode === 'mm' ? (
                  <svg viewBox="0 0 300 175" preserveAspectRatio="xMidYMid meet" className="w-full min-h-[165px]">
                    <rect x={42} y={14} width={244} height={128} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1} />
                    {/* Baseline no inhibitor */}
                    <path
                      d={Array.from({ length: 30 }, (_, i) => {
                        const s = (i / 29) * maxSPlot;
                        const v = computeMichaelisMentenRate(s, preset.vmaxUml, preset.kmMm, 'none');
                        const x = 42 + (s / maxSPlot) * 244;
                        const y = 142 - (v / (preset.vmaxUml * 1.1)) * 120;
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      }).join(' ')}
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth={2.5}
                    />
                    {/* Inhibited overlay */}
                    {state.inhibitor !== 'none' && (
                      <path
                        d={Array.from({ length: 30 }, (_, i) => {
                          const s = (i / 29) * maxSPlot;
                          const v = computeMichaelisMentenRate(
                            s,
                            preset.vmaxUml,
                            preset.kmMm,
                            state.inhibitor
                          );
                          const x = 42 + (s / maxSPlot) * 244;
                          const y = 142 - (v / (preset.vmaxUml * 1.1)) * 120;
                          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                        }).join(' ')}
                        fill="none"
                        stroke="#E11D48"
                        strokeWidth={2.4}
                        strokeDasharray="6 3"
                      />
                    )}
                    {/* Current [S] marker */}
                    <circle
                      cx={42 + Math.min(1, state.substrateConcMm / maxSPlot) * 244}
                      cy={
                        142 -
                        (computeMichaelisMentenRate(
                          state.substrateConcMm,
                          preset.vmaxUml,
                          preset.kmMm,
                          state.inhibitor
                        ) /
                          (preset.vmaxUml * 1.1)) *
                          120
                      }
                      r={5}
                      fill="#0EA5E9"
                      stroke="#FFFFFF"
                      strokeWidth={1.6}
                    />
                    <text x={164} y={162} textAnchor="middle" fontSize={11} fontWeight={700} fill="#475569" direction="ltr">
                      [S] (mM) — {state.inhibitor === 'none' ? 'Uninhibited' : `${state.inhibitor} (dashed)`}
                    </text>
                    <text x={18} y={82} textAnchor="middle" fontSize={11} fontWeight={700} fill="#475569" transform="rotate(-90 18 82)" direction="ltr">
                      v (U/mL)
                    </text>
                  </svg>
                ) : (
                  <svg viewBox="0 0 300 175" preserveAspectRatio="xMidYMid meet" className="w-full min-h-[165px]">
                    <rect x={42} y={14} width={244} height={128} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1} />
                    {/* Y axis at 1/[S] = 0 */}
                    <line x1={74} y1={14} x2={74} y2={142} stroke="#94A3B8" strokeWidth={1.2} />
                    {/* Baseline Lineweaver-Burk */}
                    {(() => {
                      const slope0 = preset.kmMm / preset.vmaxUml;
                      const int0 = 1 / preset.vmaxUml;
                      const mapX = (ix: number) => 74 + (ix / lbMaxX) * 204;
                      const mapY = (iy: number) => 142 - (iy / lbMaxY) * 120;
                      const slopeI = apparentKinetics.kmApp / apparentKinetics.vmaxApp;
                      const intI = 1 / apparentKinetics.vmaxApp;
                      return (
                        <>
                          <line
                            x1={mapX(-int0 / slope0 * 0.45)}
                            y1={mapY(int0 + slope0 * (-int0 / slope0 * 0.45))}
                            x2={mapX(lbMaxX * 0.92)}
                            y2={mapY(int0 + slope0 * lbMaxX * 0.92)}
                            stroke="#0284C7"
                            strokeWidth={2.5}
                          />
                          {state.inhibitor !== 'none' && (
                            <line
                              x1={mapX(-intI / slopeI * 0.45)}
                              y1={mapY(intI + slopeI * (-intI / slopeI * 0.45))}
                              x2={mapX(lbMaxX * 0.92)}
                              y2={mapY(intI + slopeI * lbMaxX * 0.92)}
                              stroke="#E11D48"
                              strokeWidth={2.4}
                              strokeDasharray="6 3"
                            />
                          )}
                        </>
                      );
                    })()}
                    <text x={164} y={162} textAnchor="middle" fontSize={11} fontWeight={700} fill="#475569" direction="ltr">
                      1/[S] (mM⁻¹)
                    </text>
                    <text x={18} y={82} textAnchor="middle" fontSize={11} fontWeight={700} fill="#475569" transform="rotate(-90 18 82)" direction="ltr">
                      1/v
                    </text>
                  </svg>
                )}
              </div>
            </div>

            {/* Student Estimate Inputs (Km / Vmax) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
              <label className="flex flex-col gap-1 text-[11px] font-extrabold text-slate-700">
                <span>
                  {isAr ? 'تقدير Km الظاهري (mM)' : 'Estimated Apparent Km (mM)'}
                </span>
                <input
                  type="number"
                  step="0.5"
                  dir="ltr"
                  data-testid="input-km-estimate"
                  value={state.estimatedKmInput}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, estimatedKmInput: e.target.value }))
                  }
                  placeholder={!isExam ? `${apparentKinetics.kmApp.toFixed(1)}` : '—'}
                  className="h-9 rounded-xl border border-slate-300 px-3 font-lab-mono text-xs font-bold bg-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] font-extrabold text-slate-700">
                <span>
                  {isAr ? 'تقدير Vmax الظاهري (U/mL)' : 'Estimated Apparent Vmax (U/mL)'}
                </span>
                <input
                  type="number"
                  step="1"
                  dir="ltr"
                  data-testid="input-vmax-estimate"
                  value={state.estimatedVmaxInput}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, estimatedVmaxInput: e.target.value }))
                  }
                  placeholder={!isExam ? `${apparentKinetics.vmaxApp.toFixed(1)}` : '—'}
                  className="h-9 rounded-xl border border-slate-300 px-3 font-lab-mono text-xs font-bold bg-white"
                />
              </label>
              <button
                type="button"
                onClick={() => handleSetStage('report')}
                className="tactile-btn h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'التالي: 5. التقرير والحكم ←' : 'Next: 5. Report →'}
              </button>
            </div>
          </section>
        )}

        {/* ---------- STAGE 5: REPORT, MYSTERY VERDICT & REALITY BRIDGE ---------- */}
        {state.stage === 'report' && (
          <section className="space-y-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3 shadow-xs">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr
                  ? '5. التقرير النهائي والفعالية النوعية والتطبيق الحيوي'
                  : '5. Final Report, Specific Activity & Application Match'}
              </h2>

              {/* Mystery Guess Selector (Mode C) */}
              {state.trainingStyle === 'mystery' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-amber-50/70 border border-amber-200 p-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold text-amber-950">
                      {isAr ? 'تحديد هوية الإنزيم المجهول (U)' : 'Identify Unknown Enzyme (U)'}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {PURE_ENZYME_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setState((prev) => ({ ...prev, mysteryGuessEnzymeId: p.id }))
                          }
                          className={`h-7 px-2.5 rounded-lg border text-[11px] font-extrabold cursor-pointer ${
                            state.mysteryGuessEnzymeId === p.id
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-amber-300 text-slate-800'
                          }`}
                        >
                          {isAr ? p.shortName.ar : p.shortName.en}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold text-amber-950">
                      {isAr ? 'تشخيص سبب تغيّر الفعالية' : 'Diagnose Batch Fault'}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {FAULT_OPTIONS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            setState((prev) => ({ ...prev, mysteryGuessFault: f.id }))
                          }
                          className={`h-7 px-2 rounded-lg border text-[10.5px] font-extrabold cursor-pointer ${
                            state.mysteryGuessFault === f.id
                              ? 'bg-amber-700 border-amber-800 text-white'
                              : 'bg-white border-amber-300 text-slate-800'
                          }`}
                        >
                          {isAr ? f.label.ar : f.label.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Real-world Application Match */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] font-extrabold text-slate-800">
                  {isAr
                    ? 'اختر التطبيق التقاني الحيوي الأنسب لهذا الإنزيم:'
                    : 'Match this enzyme to its real-world biotechnological application:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {ENZYME_PRESETS.map((p) => (
                    <button
                      key={p.application.id}
                      type="button"
                      data-testid={`app-choice-${p.application.id}`}
                      onClick={() =>
                        setState((prev) => ({ ...prev, selectedAppId: p.application.id }))
                      }
                      className={`text-start rounded-xl border p-2 text-[11px] font-bold cursor-pointer ${
                        state.selectedAppId === p.application.id
                          ? 'bg-sky-50 border-sky-500 text-sky-950 ring-1 ring-sky-400'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? p.application.title.ar : p.application.title.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  data-testid="enzyme-new-challenge-btn"
                  onClick={startNewRandomChallenge}
                  className="h-9 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? 'جرّب إنزيماً / تحدّياً جديداً' : 'Try New Enzyme / Challenge'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="enzyme-submit-btn"
                  onClick={handleSubmit}
                  className="tactile-btn h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isAr ? 'اعتماد التقرير النهائي' : 'Submit Final Report'}</span>
                </button>
              </div>

              {/* Metrics + Error Autopsy (revealed upon submission OR in training) */}
              {(!isExam || state.submitted) && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        label: isAr ? 'النتيجة' : 'Score',
                        val: `${evaluation.score}%`,
                        cls: evaluation.passed ? 'text-emerald-700' : 'text-rose-700',
                      },
                      {
                        label: isAr ? 'الفعالية' : 'Activity',
                        val: `${evaluation.activityUml} U/mL`,
                        cls: 'text-sky-700',
                      },
                      {
                        label: isAr ? 'الفعالية النوعية' : 'Specific Activity',
                        val: `${computeSpecificActivityUmg(evaluation.activityUml, preset.proteinConcMgMl).toFixed(1)} U/mg`,
                        cls: 'text-indigo-700',
                      },
                      {
                        label: isAr ? 'المتبقي' : 'Remaining',
                        val: `${evaluation.remainingPct}%`,
                        cls: 'text-amber-700',
                      },
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-center"
                      >
                        <div className="text-[10px] font-bold text-slate-500">{m.label}</div>
                        <ChemText className={`font-lab-mono text-sm font-extrabold ${m.cls}`}>
                          {m.val}
                        </ChemText>
                      </div>
                    ))}
                  </div>

                  {evaluation.errors.length > 0 ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 space-y-1">
                      <div className="text-xs font-extrabold text-rose-900">
                        {isAr ? 'تشريح الأخطاء' : 'Error Autopsy'}
                      </div>
                      <ul className="space-y-1 text-[11px] font-semibold text-rose-950 list-disc ps-4">
                        {evaluation.errors.map((err) => (
                          <li key={err.code}>
                            {renderChemBidi(isAr ? err.ar : err.en, isAr)}{' '}
                            <ChemText className="text-rose-700 font-bold">(-{err.deduction})</ChemText>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>
                        {isAr
                          ? 'أداء مثالي! استخلاص بارد سليم وحسابات حركية دقيقة.'
                          : 'Outstanding run! Clean cold extraction and accurate kinetics.'}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Reality Bridge Viewer (Strictly locked in Exam Mode until submit!) */}
            <RealityBridgeViewer
              isAr={isAr}
              mode={state.labMode}
              submitted={state.submitted}
              subtitle={
                isAr
                  ? 'قارن نتيجة المحاكاة مع صور مخبرية توضيحية واقعية مولّدة بالذكاء الاصطناعي'
                  : 'Compare your bench tubes with photorealistic AI-generated laboratory references'
              }
            >
              <RealityBridgeImageSlot
                credit={{
                  ...REALITY_CREDITS['enzyme-catalase-foam'],
                  path: enzymeCatalaseFoamImg,
                }}
                isAr={isAr}
                alt={isAr ? 'رغوة الأكسجين للكاتالاز مقابل الشاهد المغلي' : 'Catalase O2 foam vs boiled control'}
                heading={isAr ? 'رغوة الكاتالاز O₂ مقابل الشاهد المغلي' : 'Catalase O₂ Foam vs. Boiled Control'}
                fallbackSvg={<div className="w-full h-full bg-slate-800" />}
              />
              <RealityBridgeImageSlot
                credit={{
                  ...REALITY_CREDITS['enzyme-colorimetric'],
                  path: enzymeColorimetricImg,
                }}
                isAr={isAr}
                alt={isAr ? 'تحولات Lugol و Benedict اللونية' : 'Lugol starch & Benedict sugar colorimetric shifts'}
                heading={isAr ? 'تدرّج Lugol و Benedict اللوني' : 'Lugol & Benedict Colorimetric Shifts'}
                fallbackSvg={<div className="w-full h-full bg-slate-800" />}
              />
            </RealityBridgeViewer>
          </section>
        )}
      </main>

      {/* Shared Non-Blocking Dockable Scientific Calculator */}
      <LabCalculatorDrawer open={calcOpen} onClose={() => setCalcOpen(false)} />

      {/* Single Shared LabPad Modal */}
      <UnifiedLabPadModal
        open={padOpen}
        onClose={() => setPadOpen(false)}
        labId="enzyme-engineering-lab"
        mode={isExam ? 'realistic' : 'guided'}
      />
    </div>
  );
};

export default EnzymeEngineeringLab;

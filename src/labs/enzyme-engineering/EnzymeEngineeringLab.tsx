import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Beaker,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Info,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { ChemText, renderChemBidi } from '../../components/common/ChemText';
import { LabCalculatorDrawer } from '../../components/common/LabCalculatorDrawer';
import { LabInstructionBanner } from '../../components/common/LabInstructionBanner';
import { UnifiedLabPadModal } from '../../components/UnifiedLabPadModal';
import { MagneticStirrerBeakerSvg } from '../../components/bench/MagneticStirrerBeaker';
import {
  RealityBridgeImageSlot,
  RealityBridgeViewer,
} from '../../components/common/RealityBridgeViewer';
import { REALITY_CREDITS } from '../../data/realityCredits';
import {
  getSvgPoint,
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
  computeKineticReadout,
  computeLineweaverBurkPoints,
  computeLipaseTitrationActivityUml,
  computeMichaelisMentenRate,
  computePctInhibition,
  computePhFactor,
  computeRemainingActivityPct,
  computeSpecificActivityUmg,
  computeThermalFactor,
  createInitialEnzymeState,
  describeExtractionIntegrityIssues,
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
          {unit === 'pH'
            ? `pH ${value.toFixed(1)}`
            : `${step < 1 ? value.toFixed(1) : Math.round(value)} ${unit}`}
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
/* Stage 2 Standard A: Single Tactile HPLC Analytical Balance (Drag-and-Drop) */
/* -------------------------------------------------------------------------- */

interface HplcTactileBalanceStationProps {
  preset: EnzymePreset;
  state: EnzymeLabState;
  isExam: boolean;
  isAr: boolean;
  hideMysteryIdentity: boolean;
  showCue?: boolean;
  onTare: (step: 'salt' | 'sample') => void;
  onChangeMass: (step: 'salt' | 'sample', nextG: number, skippedTare: boolean) => void;
  onTransfer: (step: 'salt' | 'sample') => void;
  showToast: (msg: string) => void;
}

interface BalanceDragSession {
  tool: 'boat' | 'spatula';
  pointerId: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  touchLift: number;
  mode: 'none' | 'pour' | 'fine' | 'scoop-back';
  warnedNoBoat: boolean;
}

const HplcTactileBalanceStation: React.FC<HplcTactileBalanceStationProps> = ({
  preset,
  state,
  isExam,
  isAr,
  hideMysteryIdentity,
  showCue = false,
  onTare,
  onChangeMass,
  onTransfer,
  showToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeStep, setActiveStep] = useState<'salt' | 'sample'>(
    state.saltTransferred && !state.sampleTransferred ? 'sample' : 'salt'
  );
  const [boatOnPan, setBoatOnPan] = useState<{ salt: boolean; sample: boolean }>({
    salt: false,
    sample: false,
  });
  const [dragTool, setDragTool] = useState<'boat' | 'spatula' | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dosingState, setDosingState] = useState<'none' | 'pour' | 'fine' | 'scoop-back'>('none');
  const [pourFlash, setPourFlash] = useState(false);

  const dragRef = useRef<BalanceDragSession | null>(null);
  const doseTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const activeStepRef = useRef(activeStep);
  activeStepRef.current = activeStep;
  const stateRef = useRef(state);
  stateRef.current = state;
  const boatOnPanRef = useRef(boatOnPan);
  boatOnPanRef.current = boatOnPan;
  const onChangeMassRef = useRef(onChangeMass);
  onChangeMassRef.current = onChangeMass;
  const onTransferRef = useRef(onTransfer);
  onTransferRef.current = onTransfer;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const isSalt = activeStep === 'salt';
  const massG = isSalt ? state.saltMassG : state.sampleMassG;
  const tared = isSalt ? state.saltBalanceTared : state.sampleBalanceTared;
  const transferred = isSalt ? state.saltTransferred : state.sampleTransferred;
  const isOnPan = boatOnPan[activeStep];
  const targetG = isSalt ? preset.extractionBuffer.targetSaltG : preset.targetSampleMassG;

  // Dynamic biological source label on weigh boat (NEVER shows enzyme name like "CATALASE"!)
  const boatDisplayLabel = isSalt
    ? preset.extractionBuffer.saltFormula
    : hideMysteryIdentity
      ? isAr
        ? 'عيّنة U'
        : 'SAMPLE U'
      : isAr
        ? preset.source.ar
        : preset.source.en;

  const jarLabel = isSalt
    ? preset.extractionBuffer.saltFormula
    : hideMysteryIdentity
      ? isAr
        ? 'مصدر U'
        : 'Raw U'
      : isAr
        ? preset.source.ar
        : preset.source.en;

  const stopDosing = useCallback(() => {
    setDosingState('none');
    if (dragRef.current) dragRef.current.mode = 'none';
    if (doseTimerRef.current !== null) {
      window.clearInterval(doseTimerRef.current);
      doseTimerRef.current = null;
    }
  }, []);

  const resetDrag = useCallback(() => {
    const prev = dragRef.current;
    if (prev && svgRef.current) {
      safeReleasePointerCapture(svgRef.current, prev.pointerId);
    }
    dragRef.current = null;
    stopDosing();
    setDragTool(null);
    setDragPos(null);
  }, [stopDosing]);

  useEffect(() => {
    return () => {
      stopDosing();
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, [stopDosing]);

  // Reset boat placement and any stale drag whenever preset switches
  useEffect(() => {
    resetDrag();
    setBoatOnPan({ salt: false, sample: false });
    setActiveStep('salt');
  }, [preset.id, resetDrag]);

  // Global window pointer cleanup so a canceled gesture never leaves dragging stuck
  useEffect(() => {
    const handleGlobalEnd = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      resetDrag();
    };
    window.addEventListener('pointerup', handleGlobalEnd);
    window.addEventListener('pointercancel', handleGlobalEnd);
    return () => {
      window.removeEventListener('pointerup', handleGlobalEnd);
      window.removeEventListener('pointercancel', handleGlobalEnd);
    };
  }, [resetDrag]);

  const startDosingLoop = useCallback((mode: 'pour' | 'fine' | 'scoop-back') => {
    if (dragRef.current) dragRef.current.mode = mode;
    setDosingState(mode);
    if (doseTimerRef.current !== null) return;
    doseTimerRef.current = window.setInterval(() => {
      const activeMode = dragRef.current?.mode ?? 'none';
      if (activeMode === 'none') return;
      const step = activeStepRef.current;
      const st = stateRef.current;
      const isS = step === 'salt';
      const curMass = isS ? st.saltMassG : st.sampleMassG;
      const curTared = isS ? st.saltBalanceTared : st.sampleBalanceTared;
      const curTransferred = isS ? st.saltTransferred : st.sampleTransferred;
      if (curTransferred) return;
      const coarse = isS ? 0.05 : 0.5;
      const fine = isS ? 0.01 : 0.1;
      const cap = isS ? 2.0 : 15.0;
      if (activeMode === 'scoop-back') {
        if (curMass <= 0) return;
        const next = Number(Math.max(0, curMass - coarse).toFixed(3));
        onChangeMassRef.current(step, next, !curTared);
      } else {
        const delta = activeMode === 'fine' ? fine : coarse;
        const next = Number(Math.min(cap, curMass + delta).toFixed(3));
        onChangeMassRef.current(step, next, !curTared);
      }
    }, 105);
  }, []);

  const evaluateSpatulaZone = useCallback(
    (x: number, y: number) => {
      const d = dragRef.current;
      if (!d || d.tool !== 'spatula') return;
      const step = activeStepRef.current;
      const st = stateRef.current;
      const isS = step === 'salt';
      const curTransferred = isS ? st.saltTransferred : st.sampleTransferred;
      const curOnPan = boatOnPanRef.current[step];
      const curMass = isS ? st.saltMassG : st.sampleMassG;

      if (curTransferred) {
        stopDosing();
        return;
      }

      // Over balance draft-shield chamber -> pour (or fine micro-dose near upper half)
      const overChamber = x >= 132 && x <= 302 && y >= 24 && y <= 152;
      if (overChamber) {
        if (!curOnPan) {
          stopDosing();
          if (!d.warnedNoBoat) {
            d.warnedNoBoat = true;
            showToastRef.current(
              isAr ? 'ضع قارب الوزن على الكفة أولاً!' : 'Place the weigh boat on the pan first!'
            );
          }
          return;
        }
        const mode = y < 86 ? 'fine' : 'pour';
        if (d.mode !== mode) {
          startDosingLoop(mode);
        }
        return;
      }

      // Over reagent/sample jar -> overshoot scoop-back
      if (x <= 112 && y >= 48 && y <= 178 && curMass > 0) {
        if (d.mode !== 'scoop-back') {
          startDosingLoop('scoop-back');
        }
        return;
      }

      stopDosing();
    },
    [isAr, startDosingLoop, stopDosing]
  );

  const handleStepTransfer = useCallback(
    (step: 'salt' | 'sample') => {
      onTransferRef.current(step);
      setPourFlash(true);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setPourFlash(false), 680);
      showToastRef.current(
        step === 'salt'
          ? isAr
            ? 'تم نقل الملح إلى كأس الاستخلاص — انتقل تلقائياً للمصدر الحيوي!'
            : 'Buffer salt transferred — switched to raw sample!'
          : isAr
            ? 'تم نقل المصدر الحيوي إلى كأس الاستخلاص بنجاح!'
            : 'Biological sample transferred to beaker!'
      );
      if (step === 'salt' && !stateRef.current.sampleTransferred) {
        setActiveStep('sample');
      }
    },
    [isAr]
  );

  // Boat & spatula resting coordinates (inside widened viewBox 0 0 392 246)
  const boatHomeX = isOnPan ? 220 : 344;
  const boatHomeY = isOnPan ? 120 : 126;
  const spatHomeX = 58;
  const spatHomeY = 66;

  const beginDrag = useCallback(
    (tool: 'boat' | 'spatula', e: React.PointerEvent<SVGGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;
      if (dragRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      const lift = e.pointerType === 'touch' ? 14 : 0;
      const hx = tool === 'boat' ? boatHomeX : spatHomeX;
      const hy = tool === 'boat' ? boatHomeY : spatHomeY;
      // Keep item responsive right under finger (clamped offset prevents wild jump)
      const offsetX = Math.max(-24, Math.min(24, pt.x - hx));
      const offsetY = Math.max(-18, Math.min(18, pt.y - hy));
      const nx = pt.x - offsetX;
      const ny = pt.y - offsetY - lift;

      safeSetPointerCapture(svg, e.pointerId);
      dragRef.current = {
        tool,
        pointerId: e.pointerId,
        offsetX,
        offsetY,
        x: nx,
        y: ny,
        touchLift: lift,
        mode: 'none',
        warnedNoBoat: false,
      };
      setDragTool(tool);
      setDragPos({ x: nx, y: ny });
      if (tool === 'spatula') {
        evaluateSpatulaZone(nx, ny);
      }
    },
    [boatHomeX, boatHomeY, evaluateSpatulaZone]
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const d = dragRef.current;
      const svg = svgRef.current;
      if (!d || !svg || d.pointerId !== e.pointerId) return;
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      const nx = Math.max(18, Math.min(374, pt.x - d.offsetX));
      const ny = Math.max(16, Math.min(230, pt.y - d.offsetY - d.touchLift));
      d.x = nx;
      d.y = ny;
      setDragPos({ x: nx, y: ny });
      if (d.tool === 'spatula') {
        evaluateSpatulaZone(nx, ny);
      }
    },
    [evaluateSpatulaZone]
  );

  const finishSvgDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const d = dragRef.current;
      const svg = svgRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      if (svg) safeReleasePointerCapture(svg, e.pointerId);

      const step = activeStepRef.current;
      const st = stateRef.current;
      const curOnPan = boatOnPanRef.current[step];
      const curMass = step === 'salt' ? st.saltMassG : st.sampleMassG;

      if (d.tool === 'boat' && e.type === 'pointerup') {
        // Forgiving drop onto balance pan
        if (!curOnPan && d.x >= 128 && d.x <= 308 && d.y >= 26 && d.y <= 168) {
          setBoatOnPan((prev) => ({ ...prev, [step]: true }));
        } else if (curOnPan && d.y >= 170 && d.x >= 108 && d.x <= 336) {
          if (curMass > 0) {
            handleStepTransfer(step);
          } else {
            showToastRef.current(
              isAr ? 'أضف المادة بالملعقة قبل النقل!' : 'Scoop powder/sample with the spatula first!'
            );
          }
        }
      }

      dragRef.current = null;
      stopDosing();
      setDragTool(null);
      setDragPos(null);
    },
    [handleStepTransfer, isAr, stopDosing]
  );

  const displayedG = !isOnPan
    ? 0
    : tared
      ? massG
      : Number((massG + BOAT_TARE_OFFSET_G).toFixed(3));
  const tol = Math.max(0.08, targetG * 0.08);
  const withinTarget = tared && Math.abs(massG - targetG) <= tol;
  const lcdColor = transferred
    ? '#34D399'
    : !isOnPan
      ? '#94A3B8'
      : !isExam && withinTarget
        ? '#34D399'
        : !tared
          ? '#FCD34D'
          : '#38BDF8';

  const lcdShortStatus = transferred
    ? isAr
      ? '✓ تم النقل'
      : '✓ Transferred'
    : !isOnPan
      ? isAr
        ? 'بانتظار القارب'
        : 'Awaiting boat'
      : !tared
        ? isAr
          ? 'غير مُصفّر · اضغط TARE'
          : 'NOT TARED · TAP TARE'
        : isAr
          ? 'صافٍ · مُصفّر'
          : 'NET · TARED';

  const boatX = dragTool === 'boat' && dragPos ? dragPos.x : boatHomeX;
  const boatY = dragTool === 'boat' && dragPos ? dragPos.y : boatHomeY;
  const overPan = dragTool === 'boat' && !isOnPan && dragPos !== null && dragPos.x >= 128 && dragPos.x <= 308 && dragPos.y >= 26 && dragPos.y <= 168;
  const overChute = dragTool === 'boat' && isOnPan && dragPos !== null && dragPos.y >= 170 && dragPos.x >= 108 && dragPos.x <= 336;
  const boatTilt = overChute ? -34 : 0;

  const spatX = dragTool === 'spatula' && dragPos ? dragPos.x : spatHomeX;
  const spatY = dragTool === 'spatula' && dragPos ? dragPos.y : spatHomeY;

  // Determine training GhostDragCue (strictly hidden in Exam Mode!)
  const nextCue: 'boat-to-pan' | 'tare' | 'spatula-to-boat' | 'boat-to-chute' | null =
    isExam || transferred
      ? null
      : !isOnPan
        ? 'boat-to-pan'
        : !tared
          ? 'tare'
          : !withinTarget
            ? 'spatula-to-boat'
            : 'boat-to-chute';

  // Subtle mound visual inside weigh boat
  const moundRatio = Math.min(1.15, massG / Math.max(0.2, targetG));
  const moundColor = isSalt ? '#F8FAFC' : preset.accentHex;
  const grainColor = isSalt ? '#E2E8F0' : preset.accentHex;

  // Dynamic font fit for biological source labels inside widened 80px boat
  const boatFontSize = boatDisplayLabel.length > 13 ? 6.4 : 7.0;

  const renderWeighBoat = () => (
    <g
      data-testid="enzyme-weigh-boat"
      transform={`translate(${boatX}, ${boatY}) rotate(${boatTilt})`}
      filter={dragTool === 'boat' ? 'url(#enz-bal-shadow)' : undefined}
      style={{ cursor: dragTool === 'boat' ? 'grabbing' : 'grab', touchAction: 'none' }}
      onPointerDown={(e) => beginDrag('boat', e)}
      pointerEvents={dragTool === 'boat' ? 'none' : 'auto'}
    >
      {/* Generous invisible thumb hit area (>= 44x44 effective px on 390px phone!) */}
      <rect x={-46} y={-28} width={92} height={52} rx={8} fill="transparent" />
      {/* Powder / sample mound */}
      {massG > 0 && (
        <path
          d={`M -25 -2 Q 0 ${-6 - moundRatio * 18} 25 -2 Z`}
          fill={moundColor}
          stroke="#94A3B8"
          strokeWidth={0.9}
          pointerEvents="none"
        />
      )}
      {/* Widened boat tray so Arabic labels like الكوسا الطازجة sit comfortably inside */}
      <path
        d="M -40 -2 L 40 -2 L 34 11 Q 0 13 -34 11 Z"
        fill="#CBD5E1"
        stroke={!isExam && withinTarget ? '#10B981' : '#475569'}
        strokeWidth={!isExam && withinTarget ? 2.2 : 1.3}
        pointerEvents="none"
      />
      <text
        x={0}
        y={7.6}
        textAnchor="middle"
        fontSize={boatFontSize}
        fontWeight={900}
        fill="#0F172A"
        direction="ltr"
        style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
        pointerEvents="none"
      >
        {boatDisplayLabel}
      </text>
    </g>
  );

  const renderSpatula = () => (
    <g
      data-testid="enzyme-spatula"
      transform={`translate(${spatX}, ${spatY}) rotate(${dosingState === 'pour' || dosingState === 'fine' ? 28 : dosingState === 'scoop-back' ? -24 : 0})`}
      filter={dragTool === 'spatula' ? 'url(#enz-bal-shadow)' : undefined}
      style={{ cursor: dragTool === 'spatula' ? 'grabbing' : 'grab', touchAction: 'none' }}
      onPointerDown={(e) => beginDrag('spatula', e)}
      pointerEvents={dragTool === 'spatula' ? 'none' : 'auto'}
    >
      {/* Generous touch target (>= 44x44 effective px) */}
      <rect x={-38} y={-23} width={76} height={46} rx={8} fill="transparent" />
      {/* Stainless handle */}
      <rect x={-26} y={-3} width={44} height={6} rx={3} fill="#94A3B8" stroke="#475569" strokeWidth={1.1} pointerEvents="none" />
      {/* Spoon bowl */}
      <ellipse cx={22} cy={0} rx={10.5} ry={5.2} fill="#E2E8F0" stroke="#475569" strokeWidth={1.1} pointerEvents="none" />
      {/* Loaded mound on spatula */}
      <path d="M 13.5 -1 Q 22 -10 30.5 -1 Z" fill={moundColor} stroke="#94A3B8" strokeWidth={0.7} pointerEvents="none" />
    </g>
  );

  return (
    <div
      data-testid="enzyme-hplc-balance-station"
      className="rounded-2xl border border-slate-200 bg-white p-2.5 sm:p-3 flex flex-col gap-2 shadow-xs"
    >
      {/* Compact 2-Step Segmented Pill (auto-advances after transferring Step 1) */}
      <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1 border border-slate-200">
        {(
          [
            {
              id: 'salt' as const,
              label: isAr
                ? `1. ملح المنظّم (${preset.extractionBuffer.saltFormula})`
                : `1. Buffer Salt (${preset.extractionBuffer.saltFormula})`,
              done: state.saltTransferred,
              tgt: `${preset.extractionBuffer.targetSaltG.toFixed(2)} g`,
            },
            {
              id: 'sample' as const,
              label: hideMysteryIdentity
                ? isAr
                  ? '2. العيّنة المجهولة (U)'
                  : '2. Unknown Sample (U)'
                : isAr
                  ? `2. المصدر الحيوي (${preset.source.ar})`
                  : `2. Raw Source (${preset.source.en})`,
              done: state.sampleTransferred,
              tgt: `${preset.targetSampleMassG.toFixed(1)} g`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`balance-step-${tab.id}`}
            onClick={() => {
              resetDrag();
              setActiveStep(tab.id);
            }}
            className={`flex-1 min-w-0 rounded-lg px-2 py-1.5 text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer flex items-center justify-center gap-1 transition-colors ${
              activeStep === tab.id
                ? 'bg-slate-900 text-white shadow-xs'
                : tab.done
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'text-slate-600 hover:bg-white'
            }`}
          >
            <span className="truncate">{tab.done ? `✓ ${tab.label}` : tab.label}</span>
            {!isExam && (
              <span
                dir="ltr"
                className={`hidden sm:inline font-lab-mono text-[9.5px] shrink-0 [unicode-bidi:isolate] ${
                  activeStep === tab.id ? 'text-sky-300' : 'text-slate-500'
                }`}
              >
                {tab.tgt}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Interactive HPLC Analytical Balance SVG (Standard A — pan-y on empty space!) */}
      <svg
        ref={svgRef}
        viewBox="0 0 392 246"
        preserveAspectRatio="xMidYMid meet"
        style={{ touchAction: 'pan-y', direction: 'ltr' }}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={finishSvgDrag}
        onPointerCancel={finishSvgDrag}
        className="w-full min-h-[222px] sm:min-h-[242px] rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 via-slate-100/70 to-slate-200/70 select-none"
      >
        <defs>
          <linearGradient id="enz-bal-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id="enz-bal-glass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.44" />
          </linearGradient>
          <filter id="enz-bal-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.24" />
          </filter>
          <marker id="enz-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#0EA5E9" />
          </marker>
        </defs>

        {/* Benchtop horizon line */}
        <line x1={0} y1={184} x2={392} y2={184} stroke="#CBD5E1" strokeWidth={1.5} pointerEvents="none" />

        {/* === LEFT: REAGENT / SAMPLE JAR (purely decorative drop zone!) === */}
        <g pointerEvents="none">
          <ellipse cx={58} cy={176} rx={36} ry={5} fill="rgba(15,23,42,0.14)" />
          <rect
            x={24}
            y={114}
            width={68}
            height={58}
            rx={8}
            fill={isSalt ? '#F1F5F9' : `${preset.accentHex}40`}
          />
          {!isSalt && (
            <>
              <circle cx={40} cy={148} r={7} fill={preset.accentHex} opacity={0.7} />
              <circle cx={58} cy={156} r={8.5} fill={preset.accentHex} opacity={0.8} />
              <circle cx={76} cy={145} r={6.5} fill={preset.accentHex} opacity={0.65} />
              <circle cx={50} cy={132} r={6} fill={preset.accentHex} opacity={0.55} />
              <circle cx={70} cy={128} r={5.5} fill={preset.accentHex} opacity={0.6} />
            </>
          )}
          <rect
            x={22}
            y={86}
            width={72}
            height={88}
            rx={10}
            fill="url(#enz-bal-glass)"
            stroke={dragTool === 'spatula' && massG > 0 && dosingState === 'scoop-back' ? '#0EA5E9' : '#64748B'}
            strokeWidth={dragTool === 'spatula' && massG > 0 && dosingState === 'scoop-back' ? 2.4 : 1.8}
          />
          <rect x={26} y={78} width={64} height={9} rx={3} fill="#CBD5E1" stroke="#475569" strokeWidth={1.3} />
          <rect x={27} y={118} width={62} height={26} rx={4} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={0.9} opacity={0.94} />
          <text
            x={58}
            y={134}
            textAnchor="middle"
            fontSize={jarLabel.length > 12 ? 7.4 : 8.5}
            fontWeight={800}
            fill="#0F172A"
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            {jarLabel}
          </text>
          {/* Wide padded scoop-back caption badge (never collides with balance or jar edges!) */}
          <rect x={6} y={190} width={106} height={29} rx={7} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1} />
          <text x={59} y={202.5} textAnchor="middle" fontSize={7.6} fontWeight={800} fill="#334155" direction="ltr">
            {isAr ? 'اسحب الملعقة هنا' : 'Scoop back over'}
          </text>
          <text x={59} y={213.5} textAnchor="middle" fontSize={7.6} fontWeight={800} fill="#475569" direction="ltr">
            {isAr ? 'للاسترجاع' : 'the reagent jar'}
          </text>
        </g>

        {/* === CENTER: HPLC DRAFT-SHIELD ANALYTICAL BALANCE (non-interactive housing!) === */}
        <g pointerEvents="none">
          {/* Side resting ledge for Weigh Boat (widened) */}
          <rect x={306} y={132} width={76} height={7} rx={3} fill="#CBD5E1" stroke="#94A3B8" strokeWidth={1} />
          <text x={344} y={151} textAnchor="middle" fontSize={7.8} fontWeight={800} fill="#475569" direction="ltr">
            {isAr ? 'رف القارب' : 'Boat Tray'}
          </text>

          {/* Draft-shield glass chamber */}
          <rect
            x={140}
            y={28}
            width={160}
            height={102}
            rx={8}
            fill="url(#enz-bal-glass)"
            stroke={overPan ? (isExam ? '#64748B' : '#10B981') : '#94A3B8'}
            strokeWidth={overPan ? 2.4 : 1.8}
            strokeDasharray={overPan ? '5 3' : undefined}
          />
          <line x1={148} y1={34} x2={292} y2={34} stroke="#FFFFFF" strokeWidth={2.5} opacity={0.75} />
          <line
            x1={146}
            y1={86}
            x2={294}
            y2={86}
            stroke="#38BDF8"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={dosingState === 'fine' ? 0.95 : 0.35}
          />
          {!isExam && (
            <text x={220} y={46} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#0369A1" opacity={0.9} direction={isAr ? 'rtl' : 'ltr'}>
              {isAr ? 'منطقة دقيقة (فوق الخط)' : 'Fine dose zone (above line)'}
            </text>
          )}
          {/* Target pill above chamber (training ONLY, isolated LTR value) */}
          {!isExam && (
            <g>
              <rect x={162} y={7} width={116} height={18} rx={9} fill="#E0F2FE" stroke="#7DD3FC" strokeWidth={1} />
              <text x={220} y={19} textAnchor="middle" fontSize={8.4} fontWeight={800} fill="#0369A1" direction={isAr ? 'rtl' : 'ltr'}>
                {isAr ? (
                  <>
                    <tspan>{'الهدف: '}</tspan>
                    <tspan direction="ltr" fontFamily="JetBrains Mono, monospace">
                      {`${targetG.toFixed(isSalt ? 2 : 1)} g`}
                    </tspan>
                  </>
                ) : (
                  <tspan direction="ltr" fontFamily="JetBrains Mono, monospace">
                    {`Target: ${targetG.toFixed(isSalt ? 2 : 1)} g`}
                  </tspan>
                )}
              </text>
            </g>
          )}

          {/* Open-space pan prompt pill cleanly ABOVE pan (never collides with LCD or jar!) */}
          {!isOnPan && !transferred && (
            <g>
              <rect x={156} y={62} width={128} height={17} rx={8.5} fill="#F8FAFC" fillOpacity={0.92} stroke="#94A3B8" strokeWidth={0.9} strokeDasharray="3 2" />
              <text x={220} y={73.5} textAnchor="middle" fontSize={7.8} fontWeight={800} fill="#334155" direction="ltr">
                {isAr ? 'ضع القارب على الكفة' : 'Place weigh boat on pan'}
              </text>
            </g>
          )}

          {/* Weighing Pan */}
          <ellipse cx={220} cy={126} rx={46} ry={5} fill="#94A3B8" stroke="#475569" strokeWidth={1.2} />
          <rect x={213} y={126} width={14} height={6} fill="#64748B" />

          {/* Balance Metallic Chassis */}
          <rect
            x={124}
            y={131}
            width={192}
            height={48}
            rx={11}
            fill="url(#enz-bal-body)"
            stroke="#94A3B8"
            strokeWidth={1.6}
          />
          <text
            x={135}
            y={141.5}
            textAnchor="start"
            fontSize={6.1}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={800}
            fill="#475569"
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            {'ANALYTICAL BALANCE · ±0.001 g'}
          </text>

          {/* Dark High-Contrast LCD */}
          <rect x={133} y={145} width={126} height={28} rx={6} fill="#020617" stroke="#334155" strokeWidth={1} />
          <text
            x={141}
            y={159.5}
            textAnchor="start"
            fontSize={12.4}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={800}
            fill={lcdColor}
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
            data-testid="enzyme-balance-display"
          >
            {`${displayedG.toFixed(3)} g`}
          </text>
          <text
            x={141}
            y={169.5}
            textAnchor="start"
            fontSize={6.3}
            fontWeight={700}
            fill="#94A3B8"
            direction="ltr"
            style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          >
            {lcdShortStatus}
          </text>
        </g>

        {/* Physical Clickable TARE Key (separate interactive layer — NOT swallowed by SVG capture!) */}
        <g
          data-testid="enzyme-balance-tare"
          role="button"
          tabIndex={0}
          aria-label="TARE"
          pointerEvents="auto"
          style={{ cursor: 'pointer', touchAction: 'manipulation' }}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (!isOnPan) {
              showToast(
                isAr
                  ? 'ضع قارب الوزن على الكفة أولاً قبل TARE!'
                  : 'Place the weigh boat on the pan first!'
              );
              return;
            }
            onTare(activeStep);
          }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && isOnPan) {
              e.preventDefault();
              onTare(activeStep);
            }
          }}
        >
          {/* Generous invisible tap target */}
          <rect x={261} y={141} width={52} height={36} rx={8} fill="transparent" />
          <rect
            x={265}
            y={145}
            width={43}
            height={28}
            rx={7}
            fill={tared ? '#059669' : isOnPan ? '#0EA5E9' : '#64748B'}
            stroke={tared ? '#047857' : isOnPan ? '#7DD3FC' : '#475569'}
            strokeWidth={isOnPan && !tared ? 2.2 : 1.2}
          />
          <text
            x={286.5}
            y={162.5}
            textAnchor="middle"
            fontSize={9}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={900}
            fill="#FFFFFF"
            direction="ltr"
            pointerEvents="none"
          >
            TARE
          </text>
        </g>

        {/* === BOTTOM TRANSFER CHUTE TO EXTRACTION BEAKER === */}
        <g pointerEvents="none">
          <rect
            x={124}
            y={192}
            width={198}
            height={34}
            rx={10}
            fill={overChute ? '#DCFCE7' : transferred ? '#ECFDF5' : '#F0F9FF'}
            stroke={overChute ? (isExam ? '#64748B' : '#10B981') : transferred ? '#34D399' : '#38BDF8'}
            strokeWidth={overChute ? 2.4 : 1.5}
            strokeDasharray={transferred ? undefined : '5 3'}
          />
          <text
            x={223}
            y={212.5}
            textAnchor="middle"
            fontSize={9.0}
            fontWeight={800}
            fill={overChute || transferred ? '#065F46' : '#0369A1'}
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {transferred
              ? isAr
                ? '✓ تم إفراغ القارب في كأس الاستخلاص'
                : '✓ Boat emptied into beaker'
              : isAr
                ? '↓ اسحب القارب المملوء هنا للإفراغ في الكأس'
                : '↓ Drag filled boat here to empty into beaker'}
          </text>
          {pourFlash && (
            <g>
              {[0, 1, 2, 3, 4].map((i) => (
                <circle key={i} cx={202 + i * 10} cy={188 + (i % 2) * 8} r={2.5} fill={grainColor} />
              ))}
            </g>
          )}
        </g>

        {/* === RESTING INTERACTIVE TOOLS (below dragged layer) === */}
        {!transferred && dragTool !== 'boat' && renderWeighBoat()}
        {!transferred && dragTool !== 'spatula' && renderSpatula()}

        {/* === ANIMATED POWDER / SAMPLE STREAM WHEN DOSING === */}
        {(dosingState === 'pour' || dosingState === 'fine') && (
          <g pointerEvents="none">
            {[0, 1, 2, 3, 4].map((idx) => (
              <circle
                key={idx}
                cx={spatX + 20 + (idx % 2 === 0 ? -2 : 2)}
                cy={spatY + 8 + idx * 8}
                r={dosingState === 'fine' ? 1.5 : 2.3}
                fill={grainColor}
                stroke="#94A3B8"
                strokeWidth={0.4}
              >
                <animate
                  attributeName="cy"
                  values={`${spatY + 6};${116}`}
                  dur={dosingState === 'fine' ? '0.55s' : '0.35s'}
                  begin={`${idx * 0.06}s`}
                  repeatCount="indefinite"
                />
              </circle>
            ))}
          </g>
        )}

        {/* === TOP Z-LAYER: ACTIVELY DRAGGED TOOL === */}
        {!transferred && dragTool === 'boat' && renderWeighBoat()}
        {!transferred && dragTool === 'spatula' && renderSpatula()}

        {/* === TRAINING-ONLY GHOST DRAG CUE (Strictly hidden in Exam Mode!) === */}
        {nextCue && !dragTool && (
          <g
            pointerEvents="none"
            opacity={showCue ? 1 : 0.84}
            className={showCue ? 'animate-pulse' : undefined}
          >
            {nextCue === 'boat-to-pan' && (
              <path d="M 326 112 Q 282 78 242 104" fill="none" stroke={showCue ? '#0284C7' : '#0EA5E9'} strokeWidth={showCue ? 3 : 2} strokeDasharray="5 3" markerEnd="url(#enz-arrow)" />
            )}
            {nextCue === 'tare' && (
              <circle cx={286.5} cy={159} r={showCue ? 26 : 24} fill="none" stroke={showCue ? '#0284C7' : '#0EA5E9'} strokeWidth={showCue ? 3 : 2} strokeDasharray="4 3" />
            )}
            {nextCue === 'spatula-to-boat' && (
              <path d="M 92 60 Q 152 44 202 82" fill="none" stroke={showCue ? '#0284C7' : '#0EA5E9'} strokeWidth={showCue ? 3 : 2} strokeDasharray="5 3" markerEnd="url(#enz-arrow)" />
            )}
            {nextCue === 'boat-to-chute' && (
              <path d="M 220 134 L 220 186" fill="none" stroke="#10B981" strokeWidth={showCue ? 3.2 : 2.2} strokeDasharray="5 3" markerEnd="url(#enz-arrow)" />
            )}
          </g>
        )}
      </svg>

      {/* Compact single-line caption with strict LTR Bidi isolation (NO flat action buttons!) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-slate-500 px-0.5">
        <span>
          {isAr
            ? 'اسحب القارب للكفة ← اضغط TARE ← اسحب الملعقة فوق القارب ← أفرغه في الكأس'
            : 'Drag boat to pan → tap TARE → drag spatula over boat → empty into beaker'}
        </span>
        {!isExam && (
          <span className="inline-flex items-center gap-1 text-sky-700 font-extrabold whitespace-nowrap">
            <span>{isAr ? 'المُضاف:' : 'Added:'}</span>
            <span dir="ltr" className="font-lab-mono tabular-nums [unicode-bidi:isolate]">
              {`${massG.toFixed(isSalt ? 2 : 1)} / ${targetG.toFixed(isSalt ? 2 : 1)} g`}
            </span>
          </span>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Stage 2 Standard B: Tactile SVG Bench wrapping MagneticStirrerBeakerSvg    */
/* -------------------------------------------------------------------------- */

type BenchDragTool =
  | 'stirbar'
  | 'buffer'
  | 'naoh'
  | 'hcl'
  | 'probe'
  | 'beaker'
  | 'knob'
  | null;

interface BenchDragSession {
  tool: Exclude<BenchDragTool, null>;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  touchLift: number;
  startClientX: number;
  startClientY: number;
  startRpm: number;
  pouring: 'buffer' | 'naoh' | 'hcl' | null;
  warnedEmpty: boolean;
}

interface ExtractionTactileBenchSvgProps {
  preset: EnzymePreset;
  state: EnzymeLabState;
  extractionIntegrity: number;
  isExam: boolean;
  isAr: boolean;
  showCue?: boolean;
  onChangeState: (updater: (prev: EnzymeLabState) => EnzymeLabState) => void;
  showToast: (msg: string) => void;
}

const ExtractionTactileBenchSvg: React.FC<ExtractionTactileBenchSvgProps> = ({
  preset,
  state,
  extractionIntegrity,
  isExam,
  isAr,
  showCue = false,
  onChangeState,
  showToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeTool, setActiveTool] = useState<BenchDragTool>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [pouringKind, setPouringKind] = useState<'buffer' | 'naoh' | 'hcl' | null>(null);
  const [filteringAnim, setFilteringAnim] = useState(false);

  const dragRef = useRef<BenchDragSession | null>(null);
  const pourTimerRef = useRef<number | null>(null);
  const filterTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const onChangeStateRef = useRef(onChangeState);
  onChangeStateRef.current = onChangeState;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Beaker geometry centered inside SVG bench
  const beakerCx = 204;
  const plateTopY = 190;
  const beakerW = 118;
  const beakerH = 124;

  const overBeakerRim = (x: number, y: number) =>
    x >= beakerCx - 78 && x <= beakerCx + 78 && y >= 10 && y <= 142;
  const overBeakerBody = (x: number, y: number) =>
    x >= beakerCx - 74 && x <= beakerCx + 74 && y >= 38 && y <= 202;
  const overIcePad = (x: number, y: number) => x >= 8 && x <= 136 && y >= 250 && y <= 340;
  const overHeatPad = (x: number, y: number) => x >= 136 && x <= 258 && y >= 250 && y <= 340;
  const overFilterFunnel = (x: number, y: number) => x >= 270 && x <= 426 && y >= 216 && y <= 340;

  // Reagent bottle resting coords on left shelf
  const homes = {
    stirbar: { x: 52, y: 42 },
    buffer: { x: 54, y: 112 },
    naoh: { x: 35, y: 198 },
    hcl: { x: 91, y: 198 },
    probe: { x: 374, y: 112 },
  };

  const stopPour = useCallback(() => {
    setPouringKind(null);
    if (dragRef.current) dragRef.current.pouring = null;
    if (pourTimerRef.current !== null) {
      window.clearInterval(pourTimerRef.current);
      pourTimerRef.current = null;
    }
  }, []);

  const resetDrag = useCallback(() => {
    const d = dragRef.current;
    if (d && svgRef.current) {
      safeReleasePointerCapture(svgRef.current, d.pointerId);
    }
    dragRef.current = null;
    stopPour();
    setActiveTool(null);
    setPos(null);
  }, [stopPour]);

  useEffect(() => {
    return () => {
      stopPour();
      if (filterTimerRef.current !== null) window.clearTimeout(filterTimerRef.current);
    };
  }, [stopPour]);

  // Global pointer cleanup guarantees gestures never get stuck on mobile
  useEffect(() => {
    const handleGlobalEnd = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      resetDrag();
    };
    window.addEventListener('pointerup', handleGlobalEnd);
    window.addEventListener('pointercancel', handleGlobalEnd);
    return () => {
      window.removeEventListener('pointerup', handleGlobalEnd);
      window.removeEventListener('pointercancel', handleGlobalEnd);
    };
  }, [resetDrag]);

  const startPour = useCallback((kind: 'buffer' | 'naoh' | 'hcl') => {
    if (dragRef.current) dragRef.current.pouring = kind;
    setPouringKind(kind);
    if (pourTimerRef.current !== null) return;
    pourTimerRef.current = window.setInterval(() => {
      const activeKind = dragRef.current?.pouring;
      if (!activeKind) return;
      onChangeStateRef.current((prev) => {
        if (activeKind === 'buffer') {
          return {
            ...prev,
            bufferVolumeMl: Math.min(150, prev.bufferVolumeMl + 5),
          };
        }
        if (prev.bufferVolumeMl < 15) return prev;
        // Gentle Henderson–Hasselbalch-style damped step near neutral buffering region
        const step = activeKind === 'naoh' ? 0.16 : -0.16;
        return {
          ...prev,
          bufferPh: Number(Math.max(2.0, Math.min(11.0, prev.bufferPh + step)).toFixed(2)),
        };
      });
    }, 105);
  }, []);

  const checkBottlePour = useCallback(
    (kind: 'buffer' | 'naoh' | 'hcl', x: number, y: number) => {
      const d = dragRef.current;
      if (!d) return;
      if (overBeakerRim(x, y)) {
        if (kind !== 'buffer' && stateRef.current.bufferVolumeMl < 15) {
          stopPour();
          if (!d.warnedEmpty) {
            d.warnedEmpty = true;
            showToastRef.current(
              isAr ? 'اسكب المنظّم البارد أولاً قبل تعديل pH!' : 'Pour cold buffer first before adjusting pH!'
            );
          }
          return;
        }
        if (d.pouring !== kind) startPour(kind);
      } else {
        stopPour();
      }
    },
    [isAr, startPour, stopPour]
  );

  const beginBenchDrag = useCallback(
    (
      tool: Exclude<BenchDragTool, null>,
      e: React.PointerEvent<Element>,
      initialHome?: { x: number; y: number }
    ) => {
      const svg = svgRef.current;
      if (!svg || dragRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      const lift = e.pointerType === 'touch' && tool !== 'knob' ? 14 : 0;
      const hx = initialHome?.x ?? pt.x;
      const hy = initialHome?.y ?? pt.y;
      const offsetX = tool === 'knob' ? 0 : Math.max(-22, Math.min(22, pt.x - hx));
      const offsetY = tool === 'knob' ? 0 : Math.max(-18, Math.min(18, pt.y - hy));
      const nx = pt.x - offsetX;
      const ny = pt.y - offsetY - lift;

      // Capture on parent <svg> so docking/undocking child nodes (like pH probe!) NEVER breaks tracking
      safeSetPointerCapture(svg, e.pointerId);

      dragRef.current = {
        tool,
        pointerId: e.pointerId,
        offsetX,
        offsetY,
        x: nx,
        y: ny,
        touchLift: lift,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRpm: stateRef.current.stirRpm,
        pouring: null,
        warnedEmpty: false,
      };

      setActiveTool(tool);
      setPos({ x: nx, y: ny });

      if (tool === 'probe' && stateRef.current.phProbeDocked) {
        onChangeStateRef.current((prev) => ({ ...prev, phProbeDocked: false }));
      }
      if (tool === 'buffer' || tool === 'naoh' || tool === 'hcl') {
        checkBottlePour(tool, nx, ny);
      }
    },
    [checkBottlePour]
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const d = dragRef.current;
      const svg = svgRef.current;
      if (!d || !svg || d.pointerId !== e.pointerId) return;

      if (d.tool === 'knob') {
        const delta = d.startClientY - e.clientY + (e.clientX - d.startClientX) * 0.5;
        const next = Math.round(Math.max(0, Math.min(1200, d.startRpm + delta * 6)) / 10) * 10;
        onChangeStateRef.current((prev) => ({ ...prev, stirRpm: next }));
        return;
      }

      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      const nx = Math.max(16, Math.min(416, pt.x - d.offsetX));
      const ny = Math.max(16, Math.min(328, pt.y - d.offsetY - d.touchLift));
      d.x = nx;
      d.y = ny;
      setPos({ x: nx, y: ny });

      if (d.tool === 'buffer' || d.tool === 'naoh' || d.tool === 'hcl') {
        checkBottlePour(d.tool, nx, ny);
      }
    },
    [checkBottlePour]
  );

  const finishSvgDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const d = dragRef.current;
      const svg = svgRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      if (svg) safeReleasePointerCapture(svg, e.pointerId);

      if (e.type === 'pointerup') {
        if (d.tool === 'stirbar' && overBeakerBody(d.x, d.y)) {
          onChangeStateRef.current((prev) => ({ ...prev, stirBarInBeaker: true }));
          showToastRef.current(
            isAr ? '✓ أُسقط قضيب التحريك — أدر قرص RPM للدوامة!' : '✓ Stir bar added — turn RPM dial!'
          );
        } else if (d.tool === 'probe' && overBeakerBody(d.x, d.y)) {
          onChangeStateRef.current((prev) => ({ ...prev, phProbeDocked: true }));
          showToastRef.current(
            isAr ? '✓ غُمر قطب pH الزجاجي داخل المحلول!' : '✓ pH electrode docked in liquid!'
          );
        } else if (d.tool === 'beaker') {
          const hasLiquid = stateRef.current.bufferVolumeMl >= 15;
          if (overIcePad(d.x, d.y)) {
            if (!hasLiquid) {
              showToastRef.current(isAr ? 'اسكب المنظّم أولاً!' : 'Pour buffer first!');
            } else {
              onChangeStateRef.current((prev) => ({ ...prev, iceBathUsed: true, extractTempC: 4 }));
              showToastRef.current(
                isAr ? '✓ نُقل المستخلص إلى الحمام الثلجي (4 °C)!' : '✓ Placed on Ice Bath (4 °C)!'
              );
            }
          } else if (overHeatPad(d.x, d.y)) {
            if (!hasLiquid) {
              showToastRef.current(isAr ? 'اسكب المنظّم أولاً!' : 'Pour buffer first!');
            } else {
              onChangeStateRef.current((prev) => ({
                ...prev,
                iceBathUsed: false,
                extractTempC: Math.min(80, prev.extractTempC + 18),
              }));
              showToastRef.current(
                isAr
                  ? 'تم التسخين — راقب أثر التمسّخ على سلامة الإنزيم!'
                  : 'Heated extract — observe thermal impact!'
              );
            }
          } else if (overFilterFunnel(d.x, d.y)) {
            if (!hasLiquid) {
              showToastRef.current(isAr ? 'اسكب المنظّم أولاً!' : 'Pour buffer first!');
            } else {
              setFilteringAnim(true);
              if (filterTimerRef.current !== null) window.clearTimeout(filterTimerRef.current);
              filterTimerRef.current = window.setTimeout(() => {
                setFilteringAnim(false);
                onChangeStateRef.current((prev) => ({ ...prev, filtered: true }));
                showToastRef.current(
                  isAr
                    ? '✓ اكتمل الترشيح بالشاش في الأنبوب المبرّد!'
                    : '✓ Slurry filtered cleanly through mesh!'
                );
              }, 750);
            }
          }
        }
      }

      dragRef.current = null;
      stopPour();
      setActiveTool(null);
      setPos(null);
    },
    [isAr, stopPour]
  );

  const getToolXY = (tool: 'stirbar' | 'buffer' | 'naoh' | 'hcl' | 'probe') =>
    activeTool === tool && pos ? pos : homes[tool];

  const isBeakerDragged = activeTool === 'beaker' && pos !== null;
  const isWarm = state.extractTempC > 22 && !state.iceBathUsed;

  const liquidHex = isWarm
    ? '#F59E0B'
    : state.iceBathUsed
      ? '#0EA5E9'
      : '#38BDF8';

  const probeBulbColor =
    state.bufferPh < 5.5 ? '#F59E0B' : state.bufferPh > 8.0 ? '#0D9488' : '#10B981';

  // Training-only GhostDragCue (strictly hidden in Exam Mode!)
  const benchCue = isExam
    ? null
    : !state.stirBarInBeaker
      ? isAr
        ? 'اسحب قضيب التحريك ← الكأس'
        : 'Drag stir bar → beaker'
      : state.bufferVolumeMl < 60
        ? isAr
          ? 'اسحب المنظّم البارد فوق الكأس'
          : 'Tilt & pour buffer → beaker'
        : !state.phProbeDocked
          ? isAr
            ? 'اسحب قطب pH ← الكأس'
            : 'Dock pH electrode → beaker'
          : !state.iceBathUsed
            ? isAr
              ? 'اسحب الكأس ← الحمام الثلجي'
              : 'Drag beaker → Ice Bath'
            : !state.filtered
              ? isAr
                ? 'اسحب الكأس ← قمع الشاش'
                : 'Pour beaker → Filter funnel'
              : null;

  const renderStirBar = () => {
    const sb = getToolXY('stirbar');
    return (
      <g
        data-testid="enzyme-stirbar-drag"
        transform={`translate(${sb.x}, ${sb.y})`}
        filter={activeTool === 'stirbar' ? 'url(#enz-bench-shadow)' : undefined}
        style={{ cursor: activeTool === 'stirbar' ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={activeTool === 'stirbar' ? 'none' : 'auto'}
        onPointerDown={(e) => beginBenchDrag('stirbar', e, homes.stirbar)}
      >
        <rect x={-32} y={-20} width={64} height={40} rx={8} fill="transparent" />
        <rect x={-16} y={-4.5} width={32} height={9} rx={4.5} fill="#FFFFFF" stroke="#475569" strokeWidth={1.3} pointerEvents="none" />
        <line x1={0} y1={-3.5} x2={0} y2={3.5} stroke="#94A3B8" strokeWidth={1.6} pointerEvents="none" />
      </g>
    );
  };

  const renderProbe = () => {
    const pr = getToolXY('probe');
    return (
      <g
        data-testid="enzyme-probe-drag"
        transform={`translate(${pr.x}, ${pr.y})`}
        filter={activeTool === 'probe' ? 'url(#enz-bench-shadow)' : undefined}
        style={{ cursor: activeTool === 'probe' ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={activeTool === 'probe' ? 'none' : 'auto'}
        onPointerDown={(e) => beginBenchDrag('probe', e, homes.probe)}
      >
        <rect x={-24} y={-50} width={48} height={100} rx={8} fill="transparent" />
        <rect x={-5.5} y={-46} width={11} height={14} rx={2.5} fill="#0284C7" pointerEvents="none" />
        <rect x={-4} y={-32} width={8} height={68} rx={3.5} fill="#E2E8F0" stroke="#334155" strokeWidth={1.1} pointerEvents="none" />
        <rect x={-1.5} y={-20} width={3} height={46} fill="#0F766E" opacity={0.35} pointerEvents="none" />
        <circle cx={0} cy={38} r={5} fill={probeBulbColor} stroke="#0F172A" strokeWidth={1} pointerEvents="none" />
      </g>
    );
  };

  const renderBufferBottle = () => {
    const b = getToolXY('buffer');
    const tilted = pouringKind === 'buffer';
    return (
      <g
        data-testid="enzyme-pour-buffer"
        transform={`translate(${b.x}, ${b.y}) rotate(${tilted ? 42 : 0})`}
        filter={activeTool === 'buffer' ? 'url(#enz-bench-shadow)' : undefined}
        style={{ cursor: activeTool === 'buffer' ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={activeTool === 'buffer' ? 'none' : 'auto'}
        onPointerDown={(e) => beginBenchDrag('buffer', e, homes.buffer)}
      >
        <rect x={-28} y={-36} width={56} height={74} rx={8} fill="transparent" />
        <rect x={-16} y={-14} width={32} height={42} rx={6} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.6} pointerEvents="none" />
        <rect x={-14} y={2} width={28} height={24} rx={4} fill="#7DD3FC" opacity={0.75} pointerEvents="none" />
        <rect x={-8} y={-24} width={16} height={11} rx={2} fill="#0284C7" pointerEvents="none" />
        <rect x={-13} y={-5} width={26} height={18} rx={3} fill="#FFFFFF" opacity={0.92} pointerEvents="none" />
        <text
          x={0}
          y={6.5}
          textAnchor="middle"
          fontSize={6.2}
          fontWeight={900}
          fill="#0369A1"
          direction="ltr"
          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
          pointerEvents="none"
        >
          {preset.extractionBuffer.saltFormula.slice(0, 6)}
        </text>
        <text
          x={0}
          y={39.5}
          textAnchor="middle"
          fontSize={7.8}
          fontWeight={800}
          fill="#0C4A6E"
          direction="ltr"
          pointerEvents="none"
        >
          {isAr ? 'المنظّم البارد' : 'Cold Buffer'}
        </text>
      </g>
    );
  };

  const renderNaohDropper = () => {
    const n = getToolXY('naoh');
    const tilted = pouringKind === 'naoh';
    return (
      <g
        data-testid="enzyme-dropper-naoh"
        transform={`translate(${n.x}, ${n.y}) rotate(${tilted ? 40 : 0})`}
        filter={activeTool === 'naoh' ? 'url(#enz-bench-shadow)' : undefined}
        style={{ cursor: activeTool === 'naoh' ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={activeTool === 'naoh' ? 'none' : 'auto'}
        onPointerDown={(e) => beginBenchDrag('naoh', e, homes.naoh)}
      >
        <rect x={-25} y={-30} width={50} height={68} rx={8} fill="transparent" />
        <rect x={-12} y={-10} width={24} height={32} rx={5} fill="#CCFBF1" stroke="#0F766E" strokeWidth={1.5} pointerEvents="none" />
        <path d="M -5 -10 L -2 -22 L 2 -22 L 5 -10 Z" fill="#0D9488" pointerEvents="none" />
        <text x={0} y={7.5} textAnchor="middle" fontSize={6.4} fontWeight={900} fill="#115E59" direction="ltr" pointerEvents="none">
          NaOH
        </text>
        <text x={0} y={16.5} textAnchor="middle" fontSize={5.8} fontWeight={800} fill="#0F766E" direction="ltr" pointerEvents="none">
          {'0.2 M ↑'}
        </text>
        <text
          x={0}
          y={34}
          textAnchor="middle"
          fontSize={8.2}
          fontWeight={800}
          fill="#0F766E"
          direction={isAr ? 'rtl' : 'ltr'}
          pointerEvents="none"
        >
          {isAr ? (
            <>
              <tspan>{'رفع '}</tspan>
              <tspan direction="ltr" fontFamily="JetBrains Mono, monospace">pH</tspan>
            </>
          ) : (
            '↑ pH'
          )}
        </text>
      </g>
    );
  };

  const renderHclDropper = () => {
    const h = getToolXY('hcl');
    const tilted = pouringKind === 'hcl';
    return (
      <g
        data-testid="enzyme-dropper-hcl"
        transform={`translate(${h.x}, ${h.y}) rotate(${tilted ? 40 : 0})`}
        filter={activeTool === 'hcl' ? 'url(#enz-bench-shadow)' : undefined}
        style={{ cursor: activeTool === 'hcl' ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={activeTool === 'hcl' ? 'none' : 'auto'}
        onPointerDown={(e) => beginBenchDrag('hcl', e, homes.hcl)}
      >
        <rect x={-25} y={-30} width={50} height={68} rx={8} fill="transparent" />
        <rect x={-12} y={-10} width={24} height={32} rx={5} fill="#FEF3C7" stroke="#B45309" strokeWidth={1.5} pointerEvents="none" />
        <path d="M -5 -10 L -2 -22 L 2 -22 L 5 -10 Z" fill="#D97706" pointerEvents="none" />
        <text x={0} y={7.5} textAnchor="middle" fontSize={6.8} fontWeight={900} fill="#78350F" direction="ltr" pointerEvents="none">
          HCl
        </text>
        <text x={0} y={16.5} textAnchor="middle" fontSize={5.8} fontWeight={800} fill="#B45309" direction="ltr" pointerEvents="none">
          {'0.2 M ↓'}
        </text>
        <text
          x={0}
          y={34}
          textAnchor="middle"
          fontSize={8.2}
          fontWeight={800}
          fill="#92400E"
          direction={isAr ? 'rtl' : 'ltr'}
          pointerEvents="none"
        >
          {isAr ? (
            <>
              <tspan>{'خفض '}</tspan>
              <tspan direction="ltr" fontFamily="JetBrains Mono, monospace">pH</tspan>
            </>
          ) : (
            '↓ pH'
          )}
        </text>
      </g>
    );
  };

  const dockedElectrodeX = beakerCx - (beakerW / 2) * 0.22;

  return (
    <div
      data-testid="enzyme-standard-b-bench"
      className="rounded-2xl border border-slate-200 bg-white p-2.5 sm:p-3 flex flex-col gap-2 shadow-xs"
    >
      {/* Compact Readout Header Strip (ZERO flat action buttons!) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
          <Beaker className="w-4 h-4 text-sky-600" aria-hidden="true" />
          <span>
            {isAr
              ? 'منصة المزج والتحريك ومعايرة pH'
              : 'Stirring, pH & Filtration Bench'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-lg border inline-flex items-center gap-1 ${
              state.iceBathUsed
                ? 'bg-sky-50 border-sky-300 text-sky-900'
                : isWarm
                  ? 'bg-rose-50 border-rose-300 text-rose-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {state.iceBathUsed ? (isAr ? 'ثلجي' : 'Ice') : isWarm ? (isAr ? 'دافئ' : 'Warm') : null}
            <span dir="ltr" className="font-lab-mono tabular-nums [unicode-bidi:isolate]">
              {`${state.extractTempC} °C`}
            </span>
          </span>
          <span
            dir="ltr"
            className="font-lab-mono tabular-nums text-[10.5px] font-extrabold px-2 py-0.5 rounded-lg bg-slate-900 text-emerald-400 [unicode-bidi:isolate]"
          >
            {`pH ${state.phProbeDocked ? state.bufferPh.toFixed(2) : '--.--'}`}
          </span>
        </div>
      </div>

      {/* Single Tactile Interactive SVG Bench wrapping canonical MagneticStirrerBeakerSvg */}
      <svg
        ref={svgRef}
        viewBox="0 0 432 342"
        preserveAspectRatio="xMidYMid meet"
        style={{ touchAction: 'pan-y', direction: 'ltr' }}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={finishSvgDrag}
        onPointerCancel={finishSvgDrag}
        className="w-full min-h-[304px] sm:min-h-[332px] rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-100 select-none"
      >
        <defs>
          <linearGradient id="enz-ice-pad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
          <linearGradient id="enz-heat-pad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="100%" stopColor="#FED7AA" />
          </linearGradient>
          <filter id="enz-bench-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.24" />
          </filter>
        </defs>

        {/* Subtle bench surface divider */}
        <line x1={0} y1={258} x2={432} y2={258} stroke="#CBD5E1" strokeWidth={1.3} pointerEvents="none" />

        {/* === TOP-LEFT: STIR BAR SIDE TRAY (decorative) === */}
        <g pointerEvents="none">
          <rect x={16} y={24} width={74} height={32} rx={8} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.2} />
          <text x={53} y={18} textAnchor="middle" fontSize={8.0} fontWeight={800} fill="#475569" direction="ltr">
            {isAr ? 'قضيب التحريك' : 'Stir Bar'}
          </text>
        </g>

        {/* === RIGHT STAND FOR pH ELECTRODE (decorative) === */}
        <g pointerEvents="none">
          <rect x={346} y={208} width={62} height={8} rx={3} fill="#64748B" />
          <rect x={392} y={40} width={6} height={170} rx={2} fill="#94A3B8" stroke="#475569" strokeWidth={0.9} />
          <rect x={364} y={62} width={34} height={6} rx={2} fill="#475569" />
          <text x={374} y={32} textAnchor="middle" fontSize={8.0} fontWeight={800} fill="#475569" direction="ltr">
            {isAr ? 'حامل القطب' : 'pH Stand'}
          </text>
        </g>

        {/* === BOTTOM-LEFT: THERMAL PADS (ICE BATH vs HEAT PAD — drop zones) === */}
        <g data-testid="enzyme-ice-bath" pointerEvents="none">
          <rect
            x={14}
            y={268}
            width={116}
            height={60}
            rx={12}
            fill="url(#enz-ice-pad)"
            stroke={
              state.iceBathUsed || (isBeakerDragged && pos && overIcePad(pos.x, pos.y))
                ? isExam
                  ? '#475569'
                  : '#0284C7'
                : '#7DD3FC'
            }
            strokeWidth={state.iceBathUsed || (isBeakerDragged && pos && overIcePad(pos.x, pos.y)) ? 2.6 : 1.5}
          />
          <rect x={28} y={281} width={14} height={12} rx={3} fill="#FFFFFF" stroke="#38BDF8" strokeWidth={1} opacity={0.9} />
          <rect x={46} y={285} width={12} height={10} rx={2.5} fill="#F0F9FF" stroke="#38BDF8" strokeWidth={1} opacity={0.9} />
          <rect x={96} y={283} width={13} height={11} rx={2.5} fill="#FFFFFF" stroke="#38BDF8" strokeWidth={1} opacity={0.9} />
          <text x={72} y={309} textAnchor="middle" fontSize={9.6} fontWeight={800} fill="#0C4A6E" direction="ltr">
            {isAr ? 'حمام ثلجي' : 'Ice Bath'}
          </text>
          <text x={72} y={322} textAnchor="middle" fontSize={8.4} fontFamily="JetBrains Mono, monospace" fontWeight={800} fill="#0369A1" direction="ltr">
            {'0–4 °C'}
          </text>
        </g>

        <g data-testid="enzyme-heat-pad" pointerEvents="none">
          <rect
            x={140}
            y={268}
            width={112}
            height={60}
            rx={12}
            fill="url(#enz-heat-pad)"
            stroke={
              isWarm || (isBeakerDragged && pos && overHeatPad(pos.x, pos.y))
                ? isExam
                  ? '#475569'
                  : '#EA580C'
                : '#FDBA74'
            }
            strokeWidth={isWarm || (isBeakerDragged && pos && overHeatPad(pos.x, pos.y)) ? 2.6 : 1.5}
          />
          <path d="M 164 287 Q 176 279 188 287 T 212 287 T 228 287" fill="none" stroke="#EA580C" strokeWidth={2.2} strokeLinecap="round" opacity={0.75} />
          <text x={196} y={309} textAnchor="middle" fontSize={9.6} fontWeight={800} fill="#9A3412" direction="ltr">
            {isAr ? 'تسخين' : 'Heat Pad'}
          </text>
          {!isExam && (
            <text x={196} y={322} textAnchor="middle" fontSize={7.6} fontWeight={700} fill="#C2410C" direction="ltr">
              {isAr ? 'اختبار التلف الحراري' : 'Denaturation trap'}
            </text>
          )}
        </g>

        {/* === BOTTOM-RIGHT: CHEESECLOTH FILTRATION FUNNEL + CHILLED TUBE === */}
        <g data-testid="enzyme-filter-station" pointerEvents="none">
          <rect
            x={280}
            y={264}
            width={138}
            height={64}
            rx={12}
            fill="#F8FAFC"
            stroke={
              state.filtered || (isBeakerDragged && pos && overFilterFunnel(pos.x, pos.y))
                ? isExam
                  ? '#475569'
                  : '#10B981'
                : '#CBD5E1'
            }
            strokeWidth={state.filtered || (isBeakerDragged && pos && overFilterFunnel(pos.x, pos.y)) ? 2.5 : 1.4}
          />
          <path
            d="M 332 282 L 332 316 A 14 14 0 0 0 360 316 L 360 282 Z"
            fill="#E0F2FE"
            fillOpacity={0.55}
            stroke="#64748B"
            strokeWidth={1.6}
          />
          {(state.filtered || filteringAnim) && (
            <path
              d="M 333.5 300 L 358.5 300 L 358.5 316 A 12.5 12.5 0 0 1 333.5 316 Z"
              fill="#F59E0B"
              fillOpacity={0.78}
            />
          )}
          <path d="M 314 252 L 378 252 L 352 282 L 340 282 Z" fill="#FEF3C7" fillOpacity={0.85} stroke="#92400E" strokeWidth={1.3} />
          <line x1={322} y1={258} x2={370} y2={258} stroke="#B45309" strokeWidth={0.8} strokeDasharray="2 2" />
          <line x1={328} y1={266} x2={364} y2={266} stroke="#B45309" strokeWidth={0.8} strokeDasharray="2 2" />
          {filteringAnim && (
            <>
              <circle cx={346} cy={288} r={2.2} fill="#D97706">
                <animate attributeName="cy" values="284;310" dur="0.45s" repeatCount="indefinite" />
              </circle>
              <circle cx={346} cy={296} r={1.8} fill="#F59E0B">
                <animate attributeName="cy" values="286;312" dur="0.55s" repeatCount="indefinite" />
              </circle>
            </>
          )}
          <text x={346} y={244} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={state.filtered ? '#047857' : '#334155'} direction={isAr ? 'rtl' : 'ltr'}>
            {state.filtered ? (isAr ? '✓ الترشيح بالشاش' : '✓ Filtered') : isAr ? 'الترشيح بالشاش' : 'Filter Mesh'}
          </text>
        </g>

        {/* === CANONICAL MAGNETIC STIRRER + BORO 3.3 BEAKER + CONICAL VORTEX (VERBATIM!) === */}
        <MagneticStirrerBeakerSvg
          cx={beakerCx}
          plateTopY={plateTopY}
          beakerWidth={beakerW}
          beakerHeight={beakerH}
          vesselShape="beaker"
          volumeMl={state.bufferVolumeMl}
          maxVolumeMl={150}
          rpm={state.stirRpm}
          maxRpm={1200}
          minSpinRpm={140}
          homogeneityPct={state.homogeneityPct}
          hasStirBar={state.stirBarInBeaker}
          liquidColor={liquidHex}
          cloudOpacity={state.saltTransferred && state.homogeneityPct < 80 ? 0.55 : 0}
          electrodeDocked={state.phProbeDocked}
          electrodeBulbColor={probeBulbColor}
          showHeaterTemp
          heaterTempC={state.extractTempC}
          isAr={isAr}
          highlightDropZone={
            !isExam &&
            (activeTool === 'stirbar' ||
              activeTool === 'buffer' ||
              activeTool === 'naoh' ||
              activeTool === 'hcl' ||
              activeTool === 'probe')
          }
          highlightRpmKnob={!isExam && state.stirBarInBeaker && state.bufferVolumeMl >= 25 && state.stirRpm < 150}
          knobDragging={activeTool === 'knob'}
          onKnobPointerDown={(e) => beginBenchDrag('knob', e)}
          onKnobKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
              e.preventDefault();
              onChangeState((prev) => ({ ...prev, stirRpm: Math.min(1200, prev.stirRpm + 50) }));
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
              e.preventDefault();
              onChangeState((prev) => ({ ...prev, stirRpm: Math.max(0, prev.stirRpm - 50) }));
            }
          }}
          onElectrodePointerDown={(e) => {
            beginBenchDrag('probe', e, { x: dockedElectrodeX, y: plateTopY - beakerH + 38 });
          }}
          testIds={{
            chassis: 'enzyme-stirrer-chassis',
            rpmReadout: 'enzyme-rpm-readout',
            dial: 'enzyme-rpm-dial',
            electrode: 'enzyme-docked-electrode',
          }}
        >
          {state.iceBathUsed && (
            <rect
              x={beakerCx - beakerW / 2}
              y={plateTopY - beakerH}
              width={beakerW}
              height={beakerH}
              fill="#BAE6FD"
              fillOpacity={0.14}
              pointerEvents="none"
            />
          )}
        </MagneticStirrerBeakerSvg>

        {/* Transparent Beaker Drag Handle — ALWAYS active, and leaves docked pH electrode column unobstructed! */}
        <rect
          data-testid="enzyme-beaker-drag-handle"
          x={state.phProbeDocked ? beakerCx - 4 : beakerCx - beakerW / 2 + 6}
          y={plateTopY - beakerH + 12}
          width={state.phProbeDocked ? beakerW / 2 - 2 : beakerW - 12}
          height={beakerH - 18}
          rx={6}
          fill="transparent"
          style={{ cursor: isBeakerDragged ? 'grabbing' : 'grab', touchAction: 'none' }}
          onPointerDown={(e) => beginBenchDrag('beaker', e, { x: beakerCx, y: plateTopY - beakerH / 2 })}
        />

        {/* Extra left-lower beaker strip clear of docked electrode collar so either side grabs easily */}
        {state.phProbeDocked && (
          <rect
            x={beakerCx - beakerW / 2 + 6}
            y={plateTopY - 34}
            width={beakerW / 2 - 12}
            height={28}
            fill="transparent"
            style={{ cursor: isBeakerDragged ? 'grabbing' : 'grab', touchAction: 'none' }}
            onPointerDown={(e) => beginBenchDrag('beaker', e, { x: beakerCx, y: plateTopY - beakerH / 2 })}
          />
        )}

        {/* Dedicated top grab hitbox over docked pH electrode so users can ALWAYS pull it out */}
        {state.phProbeDocked && activeTool !== 'probe' && (
          <rect
            x={dockedElectrodeX - 18}
            y={plateTopY - beakerH - 22}
            width={36}
            height={beakerH * 0.72 + 18}
            fill="transparent"
            style={{ cursor: 'grab', touchAction: 'none' }}
            onPointerDown={(e) =>
              beginBenchDrag('probe', e, { x: dockedElectrodeX, y: plateTopY - beakerH + 38 })
            }
          />
        )}

        {/* === RESTING INTERACTIVE TOOLS === */}
        {!state.stirBarInBeaker && activeTool !== 'stirbar' && renderStirBar()}
        {!state.phProbeDocked && activeTool !== 'probe' && renderProbe()}
        {activeTool !== 'buffer' && renderBufferBottle()}
        {activeTool !== 'naoh' && renderNaohDropper()}
        {activeTool !== 'hcl' && renderHclDropper()}

        {/* === ANIMATED POURING STREAM & DROPS OVER BEAKER === */}
        {pouringKind === 'buffer' && pos && (
          <g pointerEvents="none">
            <path
              d={`M ${(pos.x + 18).toFixed(1)} ${(pos.y + 12).toFixed(1)} Q ${(pos.x + 28).toFixed(1)} ${(pos.y + 56).toFixed(1)} ${beakerCx} ${plateTopY - 30}`}
              fill="none"
              stroke="#38BDF8"
              strokeWidth={4.5}
              strokeLinecap="round"
              opacity={0.78}
            />
            <ellipse cx={beakerCx} cy={plateTopY - 30} rx={12} ry={3} fill="none" stroke="#E0F2FE" strokeWidth={1.5}>
              <animate attributeName="rx" values="6;22" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0.1" dur="0.5s" repeatCount="indefinite" />
            </ellipse>
          </g>
        )}
        {(pouringKind === 'naoh' || pouringKind === 'hcl') && pos && (
          <g pointerEvents="none">
            {[0, 1].map((idx) => (
              <circle
                key={idx}
                cx={pos.x + 16}
                cy={pos.y + 18 + idx * 14}
                r={2.8}
                fill={pouringKind === 'naoh' ? '#14B8A6' : '#F59E0B'}
              >
                <animate
                  attributeName="cy"
                  values={`${pos.y + 14};${plateTopY - 26}`}
                  dur="0.45s"
                  begin={`${idx * 0.18}s`}
                  repeatCount="indefinite"
                />
              </circle>
            ))}
          </g>
        )}

        {/* === TOP Z-LAYER: ACTIVELY DRAGGED TOOL === */}
        {!state.stirBarInBeaker && activeTool === 'stirbar' && renderStirBar()}
        {activeTool === 'probe' && renderProbe()}
        {activeTool === 'buffer' && renderBufferBottle()}
        {activeTool === 'naoh' && renderNaohDropper()}
        {activeTool === 'hcl' && renderHclDropper()}

        {/* === DRAGGABLE BEAKER GHOST WHEN MOVING TO ICE BATH / HEAT / FILTRATION === */}
        {isBeakerDragged && pos && (
          <g
            transform={`translate(${pos.x}, ${pos.y}) rotate(${overFilterFunnel(pos.x, pos.y) ? 44 : 0})`}
            opacity={0.92}
            filter="url(#enz-bench-shadow)"
            pointerEvents="none"
          >
            <rect x={-26} y={-30} width={52} height={58} rx={7} fill="#FFFFFF" fillOpacity={0.74} stroke="#0284C7" strokeWidth={2} />
            <rect x={-24} y={-4} width={48} height={30} rx={5} fill={liquidHex} fillOpacity={0.78} />
          </g>
        )}

        {/* === TRAINING-ONLY SUBTLE HINT PILL (Strictly hidden in Exam Mode!) === */}
        {benchCue && !activeTool && (
          <g pointerEvents="none" className={showCue ? 'animate-pulse' : undefined}>
            <rect
              x={106}
              y={7}
              width={218}
              height={20}
              rx={10}
              fill={showCue ? '#0284C7' : '#0F172A'}
              opacity={showCue ? 0.96 : 0.86}
            />
            <text x={215} y={20.2} textAnchor="middle" fontSize={8.4} fontWeight={800} fill={showCue ? '#FFFFFF' : '#38BDF8'} direction={isAr ? 'rtl' : 'ltr'}>
              {benchCue}
            </text>
          </g>
        )}
      </svg>

      {/* Bottom Readout Line with strict LTR Bidi isolation (NO action buttons!) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-bold text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span>{isAr ? 'سلامة الإنزيم:' : 'Enzyme Integrity:'}</span>
            <span
              dir="ltr"
              className="font-lab-mono font-extrabold text-slate-900 tabular-nums [unicode-bidi:isolate]"
            >
              {`${Math.round(extractionIntegrity * 100)}%`}
            </span>
          </span>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-teal-800 whitespace-nowrap">
            <span dir="ltr" className="font-lab-mono font-extrabold [unicode-bidi:isolate]">
              NaOH 0.2 M
            </span>
            <span>
              {isAr ? (
                <>
                  {'(رفع '}
                  <span dir="ltr" className="inline-block font-lab-mono [unicode-bidi:isolate]">
                    pH ↑
                  </span>
                  {')'}
                </>
              ) : (
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  (↑ pH)
                </span>
              )}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-800 whitespace-nowrap">
            <span dir="ltr" className="font-lab-mono font-extrabold [unicode-bidi:isolate]">
              HCl 0.2 M
            </span>
            <span>
              {isAr ? (
                <>
                  {'(خفض '}
                  <span dir="ltr" className="inline-block font-lab-mono [unicode-bidi:isolate]">
                    pH ↓
                  </span>
                  {')'}
                </>
              ) : (
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  (↓ pH)
                </span>
              )}
            </span>
          </span>
        </div>
      </div>
    </div>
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
/* Stage 3 Tactile Pipette & 3-Tube Rack SVG Bench (parent-SVG capture!)      */
/* -------------------------------------------------------------------------- */

type AssayReagentKind = 'substrate' | 'fresh' | 'boiled' | 'blank';
type AssayDragTool = AssayReagentKind | 'pipette' | null;

interface AssayDragSession {
  tool: Exclude<AssayDragTool, null>;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  touchLift: number;
  loaded: AssayReagentKind | null;
}

interface AssayTactileBenchSvgProps {
  preset: EnzymePreset;
  state: EnzymeLabState;
  extractionIntegrity: number;
  isExam: boolean;
  isAr: boolean;
  showCue?: boolean;
  onDispense: (tube: 'fresh' | 'boiled' | 'blank', reagent: AssayReagentKind) => void;
  showToast: (msg: string) => void;
}

function getShortSubstrateLabel(preset: EnzymePreset, isAr: boolean): string {
  switch (preset.id) {
    case 'catalase':
      return 'H₂O₂ 3%';
    case 'amylase':
      return isAr ? 'نشا' : 'Starch';
    case 'bromelain':
      return isAr ? 'جيلاتين' : 'Gelatin';
    case 'invertase':
      return isAr ? 'سكروز' : 'Sucrose';
    case 'ppo':
      return isAr ? 'كاتيكول' : 'Catechol';
    case 'lipase':
      return isAr ? 'دهون' : 'Lipid';
    case 'lox':
      return isAr ? 'لينولييت' : 'Linoleate';
    case 'alliinase':
      return isAr ? 'أليين' : 'Alliin';
    case 'citrus_cleaner':
      return isAr ? 'شحوم' : 'Grease';
    default:
      return preset.substrateFormula.slice(0, 8);
  }
}

function getAssayReagentColor(reagent: AssayReagentKind | null, preset: EnzymePreset): string {
  if (reagent === 'substrate') {
    if (preset.assayType === 'lugol-shift') return '#1E3A8A';
    if (preset.assayType === 'benedict-shift') return '#0284C7';
    if (preset.assayType === 'phenolphthalein-fade') return '#EC4899';
    return '#38BDF8';
  }
  if (reagent === 'fresh') return '#10B981';
  if (reagent === 'boiled') return '#F59E0B';
  if (reagent === 'blank') return '#94A3B8';
  return '#E2E8F0';
}

const AssayTactileBenchSvg: React.FC<AssayTactileBenchSvgProps> = ({
  preset,
  state,
  extractionIntegrity,
  isExam,
  isAr,
  showCue = false,
  onDispense,
  showToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeTool, setActiveTool] = useState<AssayDragTool>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [pipetteLoaded, setPipetteLoaded] = useState<AssayReagentKind | null>(null);
  const [splashInfo, setSplashInfo] = useState<{
    tube: 'fresh' | 'boiled' | 'blank';
    color: string;
    key: number;
  } | null>(null);

  const dragRef = useRef<AssayDragSession | null>(null);
  const splashTimerRef = useRef<number | null>(null);
  const onDispenseRef = useRef(onDispense);
  onDispenseRef.current = onDispense;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const loadedRef = useRef<AssayReagentKind | null>(null);
  loadedRef.current = pipetteLoaded;

  const homes: Record<Exclude<AssayDragTool, null>, { x: number; y: number }> = {
    substrate: { x: 64, y: 54 },
    fresh: { x: 148, y: 54 },
    boiled: { x: 232, y: 54 },
    blank: { x: 316, y: 54 },
    pipette: { x: 392, y: 56 },
  };

  const tubeCoords: { id: 'fresh' | 'boiled' | 'blank'; cx: number; ar: string; en: string }[] = [
    { id: 'fresh', cx: preset.assayType === 'o2-foam' ? 128 : 112, ar: 'طازج', en: 'Fresh' },
    { id: 'boiled', cx: preset.assayType === 'o2-foam' ? 238 : 220, ar: 'مغلي', en: 'Boiled' },
    { id: 'blank', cx: preset.assayType === 'o2-foam' ? 348 : 328, ar: 'شاهد سالب', en: 'Blank' },
  ];

  const tubeTopY = 148;
  const tubeBottomY = 290;
  const tubeH = tubeBottomY - tubeTopY; // 142px tall crisp tubes!
  const tubeW = 46;

  useEffect(() => {
    return () => {
      if (splashTimerRef.current !== null) window.clearTimeout(splashTimerRef.current);
    };
  }, []);

  const triggerSplash = useCallback((tube: 'fresh' | 'boiled' | 'blank', reagent: AssayReagentKind) => {
    setSplashInfo({ tube, color: getAssayReagentColor(reagent, preset), key: Date.now() });
    if (splashTimerRef.current !== null) window.clearTimeout(splashTimerRef.current);
    splashTimerRef.current = window.setTimeout(() => setSplashInfo(null), 550);
  }, [preset]);

  const findTubeHit = (x: number, y: number): 'fresh' | 'boiled' | 'blank' | null => {
    if (y < 118 || y > 304) return null;
    for (const tc of tubeCoords) {
      if (Math.abs(x - tc.cx) <= 44) return tc.id;
    }
    return null;
  };

  const findBottleHit = (x: number, y: number): AssayReagentKind | null => {
    if (y < 10 || y > 96) return null;
    for (const k of ['substrate', 'fresh', 'boiled', 'blank'] as const) {
      if (Math.abs(x - homes[k].x) <= 36) return k;
    }
    return null;
  };

  const resetDrag = useCallback(() => {
    const d = dragRef.current;
    if (d && svgRef.current) {
      safeReleasePointerCapture(svgRef.current, d.pointerId);
    }
    dragRef.current = null;
    setActiveTool(null);
    setPos(null);
  }, []);

  useEffect(() => {
    const handleGlobalEnd = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      resetDrag();
    };
    window.addEventListener('pointerup', handleGlobalEnd);
    window.addEventListener('pointercancel', handleGlobalEnd);
    return () => {
      window.removeEventListener('pointerup', handleGlobalEnd);
      window.removeEventListener('pointercancel', handleGlobalEnd);
    };
  }, [resetDrag]);

  const beginDrag = (tool: Exclude<AssayDragTool, null>, e: React.PointerEvent<SVGGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    e.preventDefault();
    e.stopPropagation();
    const raw = getSvgPoint(svg, e.clientX, e.clientY);
    const home = homes[tool];
    const touchLift = e.pointerType === 'touch' ? 14 : 0;
    const session: AssayDragSession = {
      tool,
      pointerId: e.pointerId,
      offsetX: home.x - raw.x,
      offsetY: home.y - raw.y,
      x: home.x,
      y: home.y,
      touchLift,
      loaded: tool === 'pipette' ? loadedRef.current : tool,
    };
    dragRef.current = session;
    safeSetPointerCapture(svg, e.pointerId);
    setActiveTool(tool);
    setPos({ x: home.x, y: home.y });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    const svg = svgRef.current;
    if (!d || !svg || d.pointerId !== e.pointerId) return;
    const raw = getSvgPoint(svg, e.clientX, e.clientY);
    const nx = Math.max(24, Math.min(408, raw.x + d.offsetX));
    const ny = Math.max(24, Math.min(312, raw.y + d.offsetY - d.touchLift));
    d.x = nx;
    d.y = ny;
    setPos({ x: nx, y: ny });

    if (d.tool === 'pipette') {
      const bottle = findBottleHit(nx, ny);
      if (bottle && d.loaded !== bottle) {
        d.loaded = bottle;
        setPipetteLoaded(bottle);
      }
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const svg = svgRef.current;
    if (svg) safeReleasePointerCapture(svg, e.pointerId);

    const hitTube = findTubeHit(d.x, d.y);
    const reagentToAdd: AssayReagentKind | null = d.tool === 'pipette' ? d.loaded : d.tool;

    if (hitTube && reagentToAdd) {
      onDispenseRef.current(hitTube, reagentToAdd);
      triggerSplash(hitTube, reagentToAdd);
      if (d.tool === 'pipette') {
        setPipetteLoaded(null);
      }
    } else if (hitTube && d.tool === 'pipette' && !reagentToAdd) {
      showToastRef.current(
        isAr
          ? 'اسحب الماصة فوق إحدى الزجاجات أولاً لتحميلها!'
          : 'Dip pipette into a reagent bottle first!'
      );
    }

    dragRef.current = null;
    setActiveTool(null);
    setPos(null);
  };

  // Next guided step (Training Mode ONLY — strictly hidden in Exam Mode!)
  const nextCueTarget = useMemo(() => {
    if (isExam) return null;
    for (const id of ['fresh', 'boiled', 'blank'] as const) {
      const t = state.tubes[id];
      if (!t.substrateAdded) return { reagent: 'substrate' as AssayReagentKind, tube: id };
      if (!t.enzymeAdded) return { reagent: id as AssayReagentKind, tube: id };
    }
    return null;
  }, [isExam, state.tubes]);

  const bottleMeta: { id: AssayReagentKind; label: string; color: string; stroke: string }[] = [
    { id: 'substrate', label: getShortSubstrateLabel(preset, isAr), color: '#E0F2FE', stroke: '#0284C7' },
    { id: 'fresh', label: isAr ? 'طازج' : 'Fresh', color: '#D1FAE5', stroke: '#059669' },
    { id: 'boiled', label: isAr ? 'مغلي' : 'Boiled', color: '#FEF3C7', stroke: '#D97706' },
    { id: 'blank', label: isAr ? 'منظّم' : 'Buffer', color: '#F1F5F9', stroke: '#64748B' },
  ];

  const renderBottle = (meta: (typeof bottleMeta)[number]) => {
    const isDragged = activeTool === meta.id;
    const xy = isDragged && pos ? pos : homes[meta.id];
    const hitTube = isDragged && pos ? findTubeHit(pos.x, pos.y) : null;
    const liqColor = getAssayReagentColor(meta.id, preset);
    const isCueBottle = Boolean(showCue && !isExam && nextCueTarget?.reagent === meta.id);
    return (
      <g
        key={meta.id}
        data-testid={`enzyme-assay-bottle-${meta.id}`}
        transform={`translate(${xy.x}, ${xy.y}) rotate(${hitTube ? 38 : 0})`}
        filter={isDragged ? 'url(#enz-assay-shadow)' : undefined}
        style={{ cursor: isDragged ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={isDragged ? 'none' : 'auto'}
        onPointerDown={(e) => beginDrag(meta.id, e)}
      >
        <rect x={-34} y={-34} width={68} height={68} rx={10} fill="transparent" />
        {isCueBottle && !isDragged && (
          <rect
            x={-28}
            y={-28}
            width={56}
            height={58}
            rx={11}
            fill="none"
            stroke="#0284C7"
            strokeWidth={2.6}
            strokeDasharray="4 3"
            className="animate-pulse"
            pointerEvents="none"
          />
        )}
        <rect x={-18} y={-12} width={36} height={38} rx={7} fill={meta.color} stroke={meta.stroke} strokeWidth={1.6} pointerEvents="none" />
        <rect x={-15} y={4} width={30} height={19} rx={4} fill={liqColor} opacity={0.78} pointerEvents="none" />
        <rect x={-8} y={-23} width={16} height={12} rx={2.5} fill={meta.stroke} pointerEvents="none" />
        <rect x={-16} y={-4} width={32} height={15} rx={3} fill="#FFFFFF" opacity={0.94} pointerEvents="none" />
        <text
          x={0}
          y={6}
          textAnchor="middle"
          fontSize={meta.label.length > 7 ? 6.4 : 7.5}
          fontWeight={900}
          fill="#0F172A"
          direction={meta.id === 'substrate' ? 'ltr' : isAr ? 'rtl' : 'ltr'}
          pointerEvents="none"
        >
          {meta.label}
        </text>
      </g>
    );
  };

  const renderPipette = () => {
    const isDragged = activeTool === 'pipette';
    const xy = isDragged && pos ? pos : homes.pipette;
    const tipColor = getAssayReagentColor(pipetteLoaded, preset);
    return (
      <g
        data-testid="enzyme-pipette-drag"
        transform={`translate(${xy.x}, ${xy.y}) rotate(${isDragged ? -24 : 0})`}
        filter={isDragged ? 'url(#enz-assay-shadow)' : undefined}
        style={{ cursor: isDragged ? 'grabbing' : 'grab', touchAction: 'none' }}
        pointerEvents={isDragged ? 'none' : 'auto'}
        onPointerDown={(e) => beginDrag('pipette', e)}
      >
        <rect x={-26} y={-34} width={52} height={74} rx={10} fill="transparent" />
        {/* Rubber bulb */}
        <path d="M -8 -28 Q 0 -36 8 -28 L 7 -12 L -7 -12 Z" fill="#0F172A" pointerEvents="none" />
        {/* Glass barrel */}
        <rect x={-5.5} y={-12} width={11} height={32} rx={3} fill="#F8FAFC" stroke="#475569" strokeWidth={1.3} pointerEvents="none" />
        {/* Loaded reagent meniscus inside pipette */}
        {pipetteLoaded && (
          <rect x={-3.6} y={2} width={7.2} height={16} rx={1.8} fill={tipColor} opacity={0.9} pointerEvents="none" />
        )}
        {/* Tapered tip */}
        <polygon points="-4,20 4,20 1.4,34 -1.4,34" fill={pipetteLoaded ? tipColor : '#E2E8F0'} stroke="#475569" strokeWidth={1.1} pointerEvents="none" />
        <text
          x={0}
          y={45}
          textAnchor="middle"
          fontSize={7.2}
          fontWeight={800}
          fill="#334155"
          direction={isAr ? 'rtl' : 'ltr'}
          pointerEvents="none"
        >
          {isAr ? 'ماصّة' : 'Pipette'}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-2">
      <svg
        ref={svgRef}
        data-testid="enzyme-assay-bench-svg"
        viewBox="0 0 432 332"
        preserveAspectRatio="xMidYMid meet"
        style={{ touchAction: 'pan-y', direction: 'ltr' }}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={resetDrag}
        className="w-full min-h-[360px] h-[clamp(360px,52dvh,470px)] rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-100 select-none"
      >
        <defs>
          <linearGradient id="enz-rack-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="45%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id="enz-foam-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#F0F9FF" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
          <filter id="enz-assay-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.24" />
          </filter>
        </defs>

        {/* Upper reagent shelf */}
        <rect x={14} y={84} width={404} height={9} rx={4} fill="#CBD5E1" stroke="#94A3B8" strokeWidth={1} pointerEvents="none" />
        <rect x={14} y={93} width={404} height={4} rx={2} fill="#94A3B8" opacity={0.45} pointerEvents="none" />

        {/* Subtle metallic tube rack base + upper guide bar */}
        <rect x={68} y={288} width={324} height={14} rx={5} fill="url(#enz-rack-metal)" stroke="#475569" strokeWidth={1.2} pointerEvents="none" />
        <rect x={76} y={196} width={308} height={7} rx={3} fill="url(#enz-rack-metal)" stroke="#475569" strokeWidth={1} opacity={0.82} pointerEvents="none" />
        <rect x={76} y={196} width={8} height={92} rx={2} fill="#64748B" pointerEvents="none" />
        <rect x={376} y={196} width={8} height={92} rx={2} fill="#64748B" pointerEvents="none" />

        {/* Crisp 0–60 mm Millimeter Ruler for Catalase O2 Foam */}
        {preset.assayType === 'o2-foam' && (
          <g data-testid="catalase-foam-ruler" pointerEvents="none">
            <rect x={28} y={142} width={34} height={148} rx={4} fill="#FEFCE8" stroke="#CA8A04" strokeWidth={1.2} />
            {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((mm) => {
              const y = 278 - (mm / 60) * 124;
              const isMajor = mm % 10 === 0;
              return (
                <g key={mm}>
                  <line
                    x1={isMajor ? 48 : 54}
                    y1={y}
                    x2={62}
                    y2={y}
                    stroke="#713F12"
                    strokeWidth={isMajor ? 1.2 : 0.7}
                  />
                  {isMajor && (
                    <text
                      x={45}
                      y={y + 3}
                      textAnchor="end"
                      fontSize={7.8}
                      fontWeight={800}
                      fontFamily="JetBrains Mono, monospace"
                      fill="#713F12"
                      direction="ltr"
                    >
                      {mm}
                    </text>
                  )}
                </g>
              );
            })}
            <text x={45} y={150} textAnchor="middle" fontSize={6.8} fontWeight={900} fill="#854D0E" direction="ltr">
              mm
            </text>
          </g>
        )}

        {/* 3 Tall Glass Test Tubes in Rack */}
        {tubeCoords.map((tc) => {
          const tubeState = state.tubes[tc.id];
          const sig = computeAssayTubeSignal(
            preset,
            tc.id,
            extractionIntegrity,
            'none',
            {
              ppoInhibitor: state.ppoInhibitor,
              garlicCrushed: state.garlicCrushed,
            }
          );
          const reacted = tubeState.reacted;
          const isHovered =
            activeTool !== null && pos !== null && findTubeHit(pos.x, pos.y) === tc.id;
          const isCueTube = Boolean(showCue && !isExam && nextCueTarget?.tube === tc.id);
          const foamMm = reacted ? Math.min(60, Math.round(sig * 72)) : 0;
          const foamPx = (foamMm / 60) * 114;

          let liquidFill = '#E0F2FE';
          let liquidOpacity = 0.48;
          if (!tubeState.substrateAdded && !tubeState.enzymeAdded) {
            liquidFill = '#F1F5F9';
            liquidOpacity = 0.25;
          } else if (reacted) {
            if (preset.assayType === 'lugol-shift') {
              liquidFill = sig > 0.5 ? '#FDE68A' : '#1E3A8A';
              liquidOpacity = sig > 0.5 ? 0.58 : 0.88;
            } else if (preset.assayType === 'benedict-shift') {
              liquidFill = sig > 0.55 ? '#B91C1C' : sig > 0.2 ? '#D97706' : '#0284C7';
              liquidOpacity = 0.88;
            } else if (preset.assayType === 'browning-slice') {
              liquidFill = sig > 0.55 ? '#78350F' : sig > 0.2 ? '#D97706' : '#FEF3C7';
              liquidOpacity = 0.86;
            } else if (preset.assayType === 'phenolphthalein-fade') {
              liquidFill = sig > 0.55 ? '#F8FAFC' : '#EC4899';
              liquidOpacity = sig > 0.55 ? 0.52 : 0.82;
            } else if (preset.assayType === 'citrus-stain-tiles') {
              liquidFill = sig > 0.6 ? '#10B981' : sig > 0.25 ? '#F59E0B' : '#CBD5E1';
              liquidOpacity = 0.72;
            } else if (preset.assayType === 'gelatin-liquefaction') {
              liquidFill = sig > 0.45 ? '#FDE68A' : '#F59E0B';
              liquidOpacity = 0.8;
            } else {
              liquidFill = '#BAE6FD';
              liquidOpacity = 0.68;
            }
          } else if (tubeState.substrateAdded) {
            liquidFill = getAssayReagentColor('substrate', preset);
            liquidOpacity = 0.55;
          } else if (tubeState.enzymeAdded) {
            liquidFill = getAssayReagentColor(tc.id, preset);
            liquidOpacity = 0.52;
          }

          const liquidH = tubeState.substrateAdded && tubeState.enzymeAdded ? 56 : tubeState.substrateAdded || tubeState.enzymeAdded ? 30 : 12;
          const liquidY = tubeBottomY - 12 - liquidH;
          const isGelSolid = preset.assayType === 'gelatin-liquefaction' && reacted && sig <= 0.35;
          const balloonInflated = preset.assayType === 'alliinase-crush-balloon' && reacted && sig < 0.25;
          const clipId = `enz-rack-clip-${tc.id}`;
          const isSplash = splashInfo?.tube === tc.id;

          return (
            <g
              key={tc.id}
              data-testid={`enzyme-rack-tube-${tc.id}`}
              transform={`translate(${tc.cx}, 0) rotate(${isGelSolid ? 0 : preset.assayType === 'gelatin-liquefaction' && reacted ? 16 : 0} ${tc.cx} ${tubeBottomY - 20})`}
            >
              <defs>
                <clipPath id={clipId}>
                  <path d={`M ${-tubeW / 2 + 2} ${tubeTopY + 3} L ${tubeW / 2 - 2} ${tubeTopY + 3} L ${tubeW / 2 - 2} ${tubeBottomY - 22} Q ${tubeW / 2 - 2} ${tubeBottomY - 4} 0 ${tubeBottomY - 4} Q ${-tubeW / 2 + 2} ${tubeBottomY - 4} ${-tubeW / 2 + 2} ${tubeBottomY - 22} Z`} />
                </clipPath>
              </defs>

              {/* Drop zone highlight ring */}
              {(isHovered || isCueTube) && (
                <rect
                  x={-tubeW / 2 - 7}
                  y={tubeTopY - 10}
                  width={tubeW + 14}
                  height={tubeH + 14}
                  rx={18}
                  fill={isHovered ? 'rgba(14,165,233,0.10)' : 'none'}
                  stroke={isHovered ? '#0284C7' : '#0EA5E9'}
                  strokeWidth={2.2}
                  strokeDasharray="5 3"
                  className={isCueTube && !isHovered ? 'animate-pulse' : undefined}
                  pointerEvents="none"
                />
              )}

              {/* Alliinase CO2 balloon above tube */}
              {preset.assayType === 'alliinase-crush-balloon' && reacted && (
                <g pointerEvents="none">
                  <ellipse
                    cx={0}
                    cy={balloonInflated ? tubeTopY - 28 : tubeTopY - 14}
                    rx={balloonInflated ? 18 : 10}
                    ry={balloonInflated ? 24 : 11}
                    fill={balloonInflated ? '#38BDF8' : '#FCA5A5'}
                    stroke={balloonInflated ? '#0369A1' : '#991B1B'}
                    strokeWidth={1.3}
                  />
                </g>
              )}

              {/* Glass interior fill */}
              <g clipPath={`url(#${clipId})`} pointerEvents="none">
                <rect x={-tubeW / 2} y={tubeTopY} width={tubeW} height={tubeH} fill="#FFFFFF" fillOpacity={0.76} />
                {/* Liquid */}
                {(tubeState.substrateAdded || tubeState.enzymeAdded) && (
                  <rect
                    x={-tubeW / 2}
                    y={liquidY}
                    width={tubeW}
                    height={liquidH + 22}
                    fill={liquidFill}
                    opacity={liquidOpacity}
                  />
                )}
                {/* Catalase bright dense white effervescent O2 foam column */}
                {preset.assayType === 'o2-foam' && foamPx > 1 && (
                  <g>
                    <rect
                      x={-tubeW / 2}
                      y={liquidY - foamPx}
                      width={tubeW}
                      height={foamPx + 6}
                      fill="url(#enz-foam-grad)"
                      stroke="#7DD3FC"
                      strokeWidth={0.9}
                    />
                    {[0.12, 0.28, 0.44, 0.62, 0.78, 0.9].map((f, idx) => (
                      <circle
                        key={idx}
                        cx={idx % 3 === 0 ? -10 : idx % 3 === 1 ? 0 : 10}
                        cy={liquidY - foamPx * f}
                        r={idx % 2 === 0 ? 3.4 : 2.5}
                        fill="#FFFFFF"
                        stroke="#7DD3FC"
                        strokeWidth={0.7}
                      >
                        <animate
                          attributeName="cy"
                          values={`${liquidY - foamPx * f};${liquidY - foamPx * f - 4};${liquidY - foamPx * f}`}
                          dur={`${1.1 + (idx % 3) * 0.25}s`}
                          repeatCount="indefinite"
                        />
                      </circle>
                    ))}
                  </g>
                )}
                {/* Benedict brick-red precipitate */}
                {preset.assayType === 'benedict-shift' && reacted && sig > 0.5 && (
                  <ellipse cx={0} cy={tubeBottomY - 12} rx={17} ry={7} fill="#7F1D1D" opacity={0.92} />
                )}
                {/* PPO apple slice disc */}
                {preset.assayType === 'browning-slice' && (
                  <circle cx={0} cy={tubeBottomY - 34} r={11} fill={reacted && sig > 0.4 ? '#92400E' : '#FEF3C7'} stroke="#78350F" strokeWidth={1.1} />
                )}
                {/* Splash ring */}
                {isSplash && (
                  <circle cx={0} cy={liquidY + 2} r={14} fill={splashInfo.color} opacity={0.5}>
                    <animate attributeName="r" values="4;20" dur="0.45s" fill="freeze" />
                    <animate attributeName="opacity" values="0.7;0" dur="0.45s" fill="freeze" />
                  </circle>
                )}
              </g>

              {/* LOX A234 vertical bar beside active tube */}
              {preset.assayType === 'lox-a234-aroma' && (
                <g pointerEvents="none">
                  <rect x={tubeW / 2 + 5} y={tubeTopY + 12} width={7} height={116} rx={3.5} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.9} />
                  <rect
                    x={tubeW / 2 + 6}
                    y={tubeTopY + 126 - (reacted ? Math.max(8, Math.round(sig * 108)) : 6)}
                    width={5}
                    height={reacted ? Math.max(8, Math.round(sig * 108)) : 6}
                    rx={2.5}
                    fill="#7C3AED"
                  />
                </g>
              )}

              {/* Borosilicate glass outline + rim */}
              <path
                d={`M ${-tubeW / 2} ${tubeTopY + 2} L ${tubeW / 2} ${tubeTopY + 2} L ${tubeW / 2} ${tubeBottomY - 22} Q ${tubeW / 2} ${tubeBottomY} 0 ${tubeBottomY} Q ${-tubeW / 2} ${tubeBottomY} ${-tubeW / 2} ${tubeBottomY - 22} Z`}
                fill="none"
                stroke="#475569"
                strokeWidth={2}
                pointerEvents="none"
              />
              <rect x={-tubeW / 2 - 4} y={tubeTopY - 3} width={tubeW + 8} height={6} rx={3} fill="#E2E8F0" stroke="#475569" strokeWidth={1.3} pointerEvents="none" />
              <line x1={-tubeW / 2 + 7} y1={tubeTopY + 14} x2={-tubeW / 2 + 7} y2={tubeBottomY - 32} stroke="#FFFFFF" strokeWidth={3} opacity={0.68} strokeLinecap="round" pointerEvents="none" />

              {/* Subtle status label under rack */}
              <text
                x={0}
                y={316}
                textAnchor="middle"
                fontSize={10}
                fontWeight={900}
                fill="#0F172A"
                direction={isAr ? 'rtl' : 'ltr'}
                pointerEvents="none"
              >
                {isAr ? tc.ar : tc.en}
              </text>
              {reacted && (
                <circle cx={tubeW / 2 + 8} cy={tubeTopY + 6} r={5} fill="#10B981" stroke="#FFFFFF" strokeWidth={1.4} pointerEvents="none" />
              )}
            </g>
          );
        })}

        {/* Resting tools then actively dragged tool on top layer */}
        {bottleMeta.filter((m) => activeTool !== m.id).map(renderBottle)}
        {activeTool !== 'pipette' && renderPipette()}
        {activeTool && activeTool !== 'pipette' && renderBottle(bottleMeta.find((m) => m.id === activeTool)!)}
        {activeTool === 'pipette' && renderPipette()}

        {/* Training-only arrow cue connecting next bottle to target tube */}
        {showCue && !isExam && nextCueTarget && !activeTool && (
          <path
            d={`M ${homes[nextCueTarget.reagent].x} ${homes[nextCueTarget.reagent].y + 28} Q ${(homes[nextCueTarget.reagent].x + tubeCoords.find((t) => t.id === nextCueTarget.tube)!.cx) / 2} 116 ${tubeCoords.find((t) => t.id === nextCueTarget.tube)!.cx} 142`}
            fill="none"
            stroke="#0284C7"
            strokeWidth={2.5}
            strokeDasharray="5 3"
            className="animate-pulse"
            pointerEvents="none"
          />
        )}
      </svg>

      {/* Compact Drag Hint + Quick Reset/Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-slate-500 px-0.5">
        <span>
          {isAr
            ? 'اسحب زجاجة الركيزة ثم اسحب زجاجة المستخلص (أو استخدم الماصّة) فوق كل أنبوب'
            : 'Drag the substrate bottle, then fresh/boiled/buffer (or use the pipette) onto each tube'}
        </span>
        {!isExam && nextCueTarget && (
          <span className="text-sky-700 font-extrabold whitespace-nowrap">
            {isAr
              ? `التالي: ${nextCueTarget.reagent === 'substrate' ? 'الركيزة' : nextCueTarget.reagent === 'fresh' ? 'طازج' : nextCueTarget.reagent === 'boiled' ? 'مغلي' : 'منظّم'} ← ${nextCueTarget.tube === 'fresh' ? 'طازج' : nextCueTarget.tube === 'boiled' ? 'مغلي' : 'شاهد سالب'}`
              : `Next: ${nextCueTarget.reagent} → ${nextCueTarget.tube}`}
          </span>
        )}
      </div>
    </div>
  );
};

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
  const [showCue, setShowCue] = useState(false);
  const [bellPlotTab, setBellPlotTab] = useState<'temp' | 'ph'>('temp');
  const [estimateFeedback, setEstimateFeedback] = useState<{
    kmOk: boolean;
    vmaxOk: boolean;
    kmVal: number | null;
    vmaxVal: number | null;
  } | null>(null);
  const structureSvgRef = useRef<SVGSVGElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const cueTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const triggerShowCue = useCallback(() => {
    setShowCue(true);
    if (cueTimerRef.current !== null) window.clearTimeout(cueTimerRef.current);
    cueTimerRef.current = window.setTimeout(() => setShowCue(false), 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (cueTimerRef.current !== null) window.clearTimeout(cueTimerRef.current);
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
    for (let t = 0; t <= 90; t += 1) {
      tempPts.push({ x: t, y: computeThermalFactor(t, preset) });
    }
    const phPts: { x: number; y: number }[] = [];
    for (let p = 2; p <= 11.001; p += 0.1) {
      phPts.push({ x: Math.min(11, p), y: computePhFactor(Math.min(11, p), preset) });
    }
    return { tempPts, phPts };
  }, [preset]);

  const apparentKinetics = useMemo(
    () => getApparentKinetics(preset.vmaxUml, preset.kmMm, state.inhibitor),
    [preset.kmMm, preset.vmaxUml, state.inhibitor]
  );

  const kineticReadout = useMemo(() => computeKineticReadout(state), [state]);
  const integrityIssues = useMemo(() => describeExtractionIntegrityIssues(state), [state]);
  const currentRate = kineticReadout.rateUml;
  const relativeVmaxPct = Math.round(kineticReadout.relativeToVmaxPct);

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
  const lbMinX = -Math.max(0.06, (1 / Math.max(1, preset.kmMm)) * 1.45);
  const lbMaxX = Math.max(0.18, (1 / Math.max(1, preset.kmMm)) * 2.6);
  const lbMaxY =
    Math.max(
      ...lbBasePts.slice(2).map((p) => p.invV),
      ...lbInhPts.slice(2).map((p) => p.invV),
      (1 / Math.max(1, apparentKinetics.vmaxApp)) * 3.0
    ) * 1.15;

  const activeHotspot =
    preset.hotspots.find((h) => h.id === selectedHotspotId) ?? null;

  const remainingPct = Math.round(computeRemainingActivityPct(state));

  // Clear estimate feedback whenever preset or inhibitor changes
  useEffect(() => {
    setEstimateFeedback(null);
  }, [state.presetId, state.inhibitor]);

  const stageIndex = STAGES.findIndex((s) => s.id === state.stage) + 1;
  const bannerStatusPill = `${stageIndex}/${STAGES.length}`;
  const bannerInstruction = useMemo<React.ReactNode>(() => {
    if (state.stage === 'structure') {
      return isAr
        ? 'الهدف: اسحب الركيزة نحو الجيب التحفيزي وقارن أثر الحرارة وpH.'
        : 'Goal: Drag the substrate into the active pocket and compare heat/pH unfolding.';
    }
    if (state.stage === 'extract') {
      if (!state.saltTransferred) {
        return renderChemBidi(
          isAr
            ? `الهدف: زن ${preset.extractionBuffer.targetSaltG.toFixed(2)} g من ${preset.extractionBuffer.saltFormula} (اضغط TARE أولاً) ثم أفرغه في الكأس.`
            : `Goal: Weigh ${preset.extractionBuffer.targetSaltG.toFixed(2)} g of ${preset.extractionBuffer.saltFormula} (press TARE first) and empty into beaker.`,
          isAr
        );
      }
      if (!state.sampleTransferred) {
        const src = hideMysteryIdentity
          ? isAr
            ? 'العيّنة U'
            : 'Sample U'
          : isAr
            ? preset.source.ar
            : preset.source.en;
        return renderChemBidi(
          isAr
            ? `الهدف: زن ${preset.targetSampleMassG.toFixed(1)} g من ${src} ثم أفرغها في الكأس.`
            : `Goal: Weigh ${preset.targetSampleMassG.toFixed(1)} g of ${src} and transfer into beaker.`,
          isAr
        );
      }
      if (!state.stirBarInBeaker) {
        return isAr
          ? 'الهدف: اسحب قضيب التحريك الأبيض داخل كأس الاستخلاص.'
          : 'Goal: Drag the white magnetic stir bar into the extraction beaker.';
      }
      if (state.bufferVolumeMl < 60) {
        return isAr
          ? 'الهدف: اسحب زجاجة المنظّم البارد فوق الكأس وصب حتى 100 mL.'
          : 'Goal: Tilt and pour Cold Buffer into the beaker up to 100 mL.';
      }
      if (!state.phProbeDocked) {
        return renderChemBidi(
          isAr
            ? `الهدف: اسحب قطب pH داخل الكأس وعاير المحلول نحو pH ${preset.optPh.toFixed(1)}.`
            : `Goal: Dock the pH electrode and adjust buffer toward pH ${preset.optPh.toFixed(1)}.`,
          isAr
        );
      }
      if (Math.abs(state.bufferPh - preset.optPh) > 0.45 && !isExam) {
        const bottle = state.bufferPh < preset.optPh ? 'NaOH 0.2 M' : 'HCl 0.2 M';
        return renderChemBidi(
          isAr
            ? `الهدف: عاير المحلول باستخدام ${bottle} للوصول إلى pH ${preset.optPh.toFixed(1)}.`
            : `Goal: Adjust buffer with ${bottle} to reach pH ${preset.optPh.toFixed(1)}.`,
          isAr
        );
      }
      if (!state.iceBathUsed) {
        return isAr
          ? 'الهدف: اسحب الكأس نحو الحمام الثلجي (0–4 °C) لحماية الإنزيم.'
          : 'Goal: Drag the beaker onto the Ice Bath (0–4 °C) to protect the enzyme.';
      }
      if (!state.filtered) {
        return isAr
          ? 'الهدف: اسحب الكأس فوق قمع الشاش لترشيح المستخلص الخام.'
          : 'Goal: Pour the beaker through the cheesecloth funnel to clarify extract.';
      }
      return isAr
        ? '✓ اكتمل الاستخلاص البارد! انتقل إلى المرحلة 3 للمقايسة.'
        : '✓ Cold extraction complete! Advance to Stage 3 Assay.';
    }
    if (state.stage === 'assay') {
      return state.trainingStyle === 'mystery'
        ? isAr
          ? 'الهدف: اختبر المستخلص المجهول (U) عبر الأنابيب الثمانية ثم شخّص الإنزيم.'
          : 'Goal: Screen unknown extract (U) across all 8 tubes and run the heat test.'
        : isAr
          ? 'الهدف: اسحب الركيزة ثم طازج/مغلي/منظّم (أو الماصّة) إلى الأنابيب الثلاثة لإثبات الفعالية.'
          : 'Goal: Add substrate and fresh/boiled/buffer to all 3 tubes to prove activity.';
    }
    if (state.stage === 'kinetics') {
      return renderChemBidi(
        isExam
          ? isAr
            ? 'الهدف: اضبط الأقراص واقرأ Km و Vmax من المحورين دون تلميحات.'
            : 'Goal: Adjust dials and read apparent Km & Vmax from the axes.'
          : isAr
            ? 'الهدف: اختبر أثر الحرارة وpH والمثبّط ثم قدّر Km و Vmax من المنحنى.'
            : 'Goal: Explore T/pH/inhibitor effects and estimate apparent Km & Vmax.',
        isAr
      );
    }
    return isAr
      ? 'الهدف: راجع الفعالية النوعية واختر التطبيق الحيوي ثم اعتمد التقرير.'
      : 'Goal: Review specific activity, match application, and submit your report.';
  }, [hideMysteryIdentity, isAr, isExam, preset, state]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] w-full bg-slate-100 text-slate-900 flex flex-col"
    >
      {/* ===================== SHARED LAB HEADER ===================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-2 sm:px-4 py-1.5 flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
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
              {isAr ? 'هندسة الإنزيمات' : 'Enzyme Lab'}
            </h1>
            <p className="text-[10px] font-semibold text-slate-500 truncate">
              {hideMysteryIdentity
                ? isAr
                  ? 'عيّنة مجهولة (U)'
                  : 'Unknown (U)'
                : renderChemBidi(`${preset.shortName[isAr ? 'ar' : 'en']} · ${preset.ecNumber}`, isAr)}
            </p>
          </div>
        </div>

        {/* Shared Training/Exam Pill + Single LabPad/Calc Tool Cluster */}
        <div className="flex items-center gap-1 shrink-0">
          <div
            className="flex items-center gap-0.5 bg-slate-100 rounded-xl p-0.5 border border-slate-200"
            role="group"
            aria-label={isAr ? 'نمط المختبر' : 'Lab Mode'}
          >
            {(['training', 'exam'] as const).map((lm) => (
              <button
                key={lm}
                type="button"
                data-testid={`enzyme-mode-${lm}`}
                onClick={() => switchLabMode(lm)}
                className={`h-7 px-2 rounded-lg text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  state.labMode === lm
                    ? lm === 'exam'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {lm === 'training' ? (isAr ? 'تدريب' : 'Train') : isAr ? 'امتحان' : 'Exam'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setModeBarCollapsed((v) => !v)}
            className="h-8 px-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10.5px] font-extrabold text-slate-700 flex items-center gap-0.5 cursor-pointer"
            title={isAr ? 'تبديل الإنزيم والمسار' : 'Switch Enzyme / Track'}
          >
            <FlaskConical className="w-3.5 h-3.5 text-sky-600" />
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
              className="w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hidden sm:flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* ===================== AUTO-COLLAPSIBLE MODE BAR ===================== */}
      {!modeBarCollapsed && (
        <div className="bg-white border-b border-slate-200 px-2.5 sm:px-4 py-2 space-y-2">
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

      {/* ===================== 5-TAB UNCLIPPED MOBILE DOCK (matches TLC/USP) ===================== */}
      <nav
        aria-label={isAr ? 'مراحل التجربة' : 'Lab Stages'}
        className="shrink-0 bg-white border-b border-slate-200 px-1.5 py-1.5"
      >
        <div className="max-w-5xl mx-auto grid grid-cols-5 gap-1">
          {STAGES.map((st) => (
            <button
              key={st.id}
              type="button"
              data-testid={`enzyme-tab-${st.id}`}
              onClick={() => handleSetStage(st.id)}
              className={`py-1.5 px-1 rounded-xl text-[10.5px] sm:text-xs font-extrabold text-center whitespace-nowrap cursor-pointer transition-colors ${
                state.stage === st.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isAr ? st.label.ar : st.label.en}
            </button>
          ))}
        </div>
      </nav>

      {/* ===================== SHARED LAB INSTRUCTION BANNER (? أرني hidden in Exam!) ===================== */}
      <LabInstructionBanner
        mode={state.labMode}
        isAr={isAr}
        instruction={bannerInstruction}
        statusPill={bannerStatusPill}
        onShowMe={!isExam ? triggerShowCue : undefined}
        tone={
          state.stage === 'assay'
            ? 'emerald'
            : state.stage === 'kinetics'
              ? 'purple'
              : 'sky'
        }
      />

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

        {/* ---------- STAGE 2: EXTRACTION (STANDARD A + STANDARD B — ZERO FLAT BUTTONS!) ---------- */}
        {state.stage === 'extract' && (
          <section className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* STANDARD A: ONE Real Tactile HPLC Analytical Balance Station */}
              <HplcTactileBalanceStation
                preset={preset}
                state={state}
                isExam={isExam}
                isAr={isAr}
                hideMysteryIdentity={hideMysteryIdentity}
                showCue={showCue}
                onTare={(step) =>
                  setState((prev) =>
                    step === 'salt'
                      ? { ...prev, saltBalanceTared: true }
                      : { ...prev, sampleBalanceTared: true }
                  )
                }
                onChangeMass={(step, nextG, skipped) =>
                  setState((prev) => ({
                    ...prev,
                    ...(step === 'salt' ? { saltMassG: nextG } : { sampleMassG: nextG }),
                    skippedTarePenalty: prev.skippedTarePenalty || skipped,
                  }))
                }
                onTransfer={(step) =>
                  setState((prev) =>
                    step === 'salt'
                      ? { ...prev, saltTransferred: true }
                      : { ...prev, sampleTransferred: true }
                  )
                }
                showToast={showToast}
              />

              {/* STANDARD B: Canonical MagneticStirrerBeakerSvg Tactile Bench */}
              <ExtractionTactileBenchSvg
                preset={preset}
                state={state}
                extractionIntegrity={extractionIntegrity}
                isExam={isExam}
                isAr={isAr}
                showCue={showCue}
                onChangeState={setState}
                showToast={showToast}
              />
            </div>

            {/* Training-only transparent explanation for Stage 2 integrity < 100% */}
            {!isExam && integrityIssues.length > 0 && (
              <div
                data-testid="enzyme-integrity-explanation"
                className="rounded-xl border border-amber-200 bg-amber-50/75 px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-amber-950"
              >
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span>{isAr ? 'سبب انخفاض السلامة (' : 'Integrity factors ('}</span>
                  <span dir="ltr" className="font-lab-mono font-extrabold [unicode-bidi:isolate]">
                    {`${Math.round(extractionIntegrity * 100)}%`}
                  </span>
                  <span>{'):'}</span>
                </span>
                {integrityIssues.map((iss) => (
                  <span
                    key={iss.code}
                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/90 border border-amber-200 text-amber-900"
                  >
                    {renderChemBidi(isAr ? iss.ar : iss.en, isAr)}
                  </span>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleSetStage('assay')}
                className="tactile-btn h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
              >
                {isAr ? (
                  <>
                    التالي:{' '}
                    <span dir="ltr" className="[unicode-bidi:isolate]">
                      3.
                    </span>{' '}
                    المقايسة ←
                  </>
                ) : (
                  'Next: 3. Assay →'
                )}
              </button>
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
                {/* Full-Width Tactile Pipette & 3-Tube Rack Bench (NO flat buttons, zero white void!) */}
                <AssayTactileBenchSvg
                  preset={preset}
                  state={state}
                  extractionIntegrity={extractionIntegrity}
                  isExam={isExam}
                  isAr={isAr}
                  showCue={showCue}
                  onDispense={(tubeId, reagent) => {
                    setState((prev) => {
                      const cur = prev.tubes[tubeId];
                      const nextSub = cur.substrateAdded || reagent === 'substrate';
                      const nextEnz =
                        cur.enzymeAdded ||
                        (reagent !== 'substrate' &&
                          (reagent === tubeId || tubeId === 'blank'));
                      return {
                        ...prev,
                        tubes: {
                          ...prev.tubes,
                          [tubeId]: {
                            substrateAdded: nextSub,
                            enzymeAdded: nextEnz,
                            reacted: nextSub && nextEnz,
                          },
                        },
                      };
                    });
                    if (reagent !== 'substrate' && reagent !== tubeId && tubeId !== 'blank') {
                      showToast(
                        isAr
                          ? 'ملاحظة: أضف المستخلص المطابق لهذا الأنبوب (طازج/مغلي/منظّم).'
                          : 'Tip: Match each tube with its own bottle (Fresh / Boiled / Buffer).'
                      );
                    }
                  }}
                  showToast={showToast}
                />

                {/* Compact 3-Tile Bottom Comparison Strip */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'fresh', ar: 'طازج', en: 'Fresh' },
                      { id: 'boiled', ar: 'مغلي', en: 'Boiled' },
                      { id: 'blank', ar: 'شاهد سالب', en: 'Blank' },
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
                    const readingLabel = !tubeState.reacted
                      ? isAr
                        ? 'بانتظار الإضافة'
                        : 'Pending'
                      : preset.assayType === 'o2-foam'
                        ? `${Math.min(60, Math.round(sig * 72))} mm O₂`
                        : preset.assayType === 'gelatin-liquefaction'
                          ? sig > 0.35
                            ? isAr
                              ? 'سائل متميّع ✓'
                              : 'Liquefied ✓'
                            : isAr
                              ? 'صلب'
                              : 'Solid'
                          : preset.assayType === 'browning-slice'
                            ? `A₄₂₀ ${(0.06 + sig * 0.82).toFixed(2)}`
                            : preset.assayType === 'phenolphthalein-fade'
                              ? `pH ${(8.5 - sig * 2.1).toFixed(1)}`
                              : preset.assayType === 'lox-a234-aroma'
                                ? `A₂₃₄ ${(0.08 + sig * 1.45).toFixed(2)}`
                                : preset.assayType === 'citrus-stain-tiles'
                                  ? `${Math.round(sig * 100)}% clear`
                                  : `${Math.round(sig * 100)}%`;
                    return (
                      <div
                        key={t.id}
                        data-testid={`enzyme-assay-tile-${t.id}`}
                        className={`rounded-xl border px-2 py-1.5 text-center space-y-0.5 ${
                          tubeState.reacted
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold text-slate-800 flex items-center justify-center gap-1">
                          <span>{isAr ? t.ar : t.en}</span>
                          {tubeState.reacted && (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" aria-hidden="true" />
                          )}
                        </div>
                        <ChemText className="text-[10.5px] font-extrabold text-sky-800">
                          {readingLabel}
                        </ChemText>
                      </div>
                    );
                  })}
                </div>

                {/* Live Combined Activity Pill */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span>{isAr ? 'الفعالية المتبقية:' : 'Remaining Activity:'}</span>
                    <span
                      dir="ltr"
                      className="font-lab-mono font-extrabold text-sky-800 [unicode-bidi:isolate]"
                    >
                      {`${remainingPct}%`}
                    </span>
                  </span>
                  {!isExam && (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <span>{isAr ? 'سلامة المستخلص:' : 'Integrity:'}</span>
                      <span dir="ltr" className="font-lab-mono font-extrabold text-slate-800 [unicode-bidi:isolate]">
                        {`${kineticReadout.extractionIntegrityPct}%`}
                      </span>
                    </span>
                  )}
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
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <h2 className="text-sm font-extrabold text-slate-900 leading-tight">
                  {isAr
                    ? '4. تحسين الظروف والحركية'
                    : '4. Optimization & Enzyme Kinetics'}
                </h2>
                <p
                  dir="ltr"
                  className="text-[11px] font-bold text-slate-500 font-lab-mono [unicode-bidi:isolate] text-start"
                >
                  Michaelis–Menten · Lineweaver–Burk
                </p>
                {!isExam && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[11px] font-bold text-slate-700">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <span>{isAr ? 'الفعالية النسبية:' : 'Relative rate:'}</span>
                      <span
                        dir="ltr"
                        data-testid="enzyme-relative-vmax-pct"
                        className="font-lab-mono font-extrabold text-sky-700 [unicode-bidi:isolate]"
                      >
                        {`${relativeVmaxPct}%`}
                      </span>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span dir="ltr" className="font-lab-mono font-bold text-slate-600 [unicode-bidi:isolate]">
                      {`v = (Vmax·[S])/(Km+[S]) ≈ ${currentRate.toFixed(1)} U/mL`}
                    </span>
                    {kineticReadout.extractionIntegrityPct < 99 && (
                      <span
                        data-testid="enzyme-integrity-pill"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10.5px] font-extrabold whitespace-nowrap"
                      >
                        <span>{isAr ? 'سلامة المستخلص:' : 'Extract integrity:'}</span>
                        <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
                          {`${kineticReadout.extractionIntegrityPct}%`}
                        </span>
                        <span className="text-amber-400">·</span>
                        <span>{isAr ? 'الكلّي:' : 'Combined:'}</span>
                        <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
                          {`${remainingPct}%`}
                        </span>
                      </span>
                    )}
                  </div>
                )}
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

            {/* Dual Publication-Grade Numbered SVG Plots */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Plot 1: Temp OR pH Bell Curve (2-pill toggle, 90+ pts, numbered axes, training-only optimum band!) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-extrabold text-slate-800">
                  <div className="flex gap-1">
                    {(['temp', 'ph'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        data-testid={`bell-tab-${tab}`}
                        onClick={() => setBellPlotTab(tab)}
                        className={`h-6 px-2 rounded-md border text-[10px] font-extrabold cursor-pointer ${
                          bellPlotTab === tab
                            ? tab === 'temp'
                              ? 'bg-orange-600 border-orange-700 text-white'
                              : 'bg-emerald-600 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        {tab === 'temp' ? (isAr ? 'الحرارة (°C)' : 'Temp (°C)') : 'pH'}
                      </button>
                    ))}
                  </div>
                  {!isExam && !hideMysteryIdentity && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 whitespace-nowrap">
                      <span>{isAr ? 'الأمثل:' : 'Opt:'}</span>
                      <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
                        {bellPlotTab === 'temp'
                          ? preset.optTempRangeLabel
                          : `pH ${(preset.optPh - 0.5).toFixed(1)}–${(preset.optPh + 0.5).toFixed(1)}`}
                      </span>
                    </span>
                  )}
                </div>
                {(() => {
                  const pL = 42;
                  const pR = 326;
                  const pT = 16;
                  const pB = 164;
                  const pW = pR - pL;
                  const pH = pB - pT;
                  const isTemp = bellPlotTab === 'temp';
                  const xMin = isTemp ? 0 : 2;
                  const xMax = isTemp ? 90 : 11;
                  const mapX = (val: number) => pL + ((val - xMin) / (xMax - xMin)) * pW;
                  const mapY = (frac: number) => pB - frac * pH;
                  const xTicks = isTemp ? [0, 20, 40, 60, 80, 90] : [2, 4, 6, 7, 8, 10, 11];
                  const yTicks = [0, 25, 50, 75, 100];
                  const pts = isTemp ? bellCurveData.tempPts : bellCurveData.phPts;
                  const curXVal = isTemp ? state.kineticTempC : state.kineticPh;
                  const curYVal = isTemp
                    ? computeThermalFactor(state.kineticTempC, preset)
                    : computePhFactor(state.kineticPh, preset);
                  const bandLo = isTemp ? Math.max(0, preset.optTempC - 6) : Math.max(2, preset.optPh - 0.6);
                  const bandHi = isTemp ? Math.min(90, preset.optTempC + 6) : Math.min(11, preset.optPh + 0.6);
                  const strokeCol = isTemp ? '#EA580C' : '#059669';

                  return (
                    <svg viewBox="0 0 340 198" preserveAspectRatio="xMidYMid meet" className="w-full min-h-[190px]">
                      <rect x={pL} y={pT} width={pW} height={pH} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.1} />
                      {/* Gridlines */}
                      {yTicks.map((yt) => (
                        <g key={yt}>
                          <line x1={pL} y1={mapY(yt / 100)} x2={pR} y2={mapY(yt / 100)} stroke="#E2E8F0" strokeWidth={0.8} strokeDasharray={yt === 0 ? undefined : '3 3'} />
                          <text x={pL - 5} y={mapY(yt / 100) + 3} textAnchor="end" fontSize={8.5} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                            {yt}
                          </text>
                        </g>
                      ))}
                      {xTicks.map((xt) => (
                        <g key={xt}>
                          <line x1={mapX(xt)} y1={pT} x2={mapX(xt)} y2={pB} stroke="#F1F5F9" strokeWidth={0.8} />
                          <text x={mapX(xt)} y={pB + 12} textAnchor="middle" fontSize={8.5} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                            {xt}
                          </text>
                        </g>
                      ))}
                      {/* Training-only shaded optimum band (strictly hidden in Exam!) */}
                      {!isExam && !hideMysteryIdentity && (
                        <rect
                          x={mapX(bandLo)}
                          y={pT}
                          width={Math.max(4, mapX(bandHi) - mapX(bandLo))}
                          height={pH}
                          fill={isTemp ? '#FDBA74' : '#6EE7B7'}
                          opacity={0.22}
                        />
                      )}
                      {/* Smooth 90+ point curve */}
                      <path
                        d={pts
                          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`)
                          .join(' ')}
                        fill="none"
                        stroke={strokeCol}
                        strokeWidth={2.6}
                        strokeLinejoin="round"
                      />
                      {/* Glowing live marker */}
                      <circle cx={mapX(curXVal)} cy={mapY(curYVal)} r={9} fill={strokeCol} opacity={0.18} />
                      <circle cx={mapX(curXVal)} cy={mapY(curYVal)} r={5} fill={strokeCol} stroke="#FFFFFF" strokeWidth={1.6} />
                      <text x={(pL + pR) / 2} y={190} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155" direction="ltr">
                        {isTemp ? 'Temperature (°C)' : 'pH'}
                      </text>
                      <text x={13} y={(pT + pB) / 2} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155" transform={`rotate(-90 13 ${(pT + pB) / 2})`} direction="ltr">
                        Relative Activity (%)
                      </text>
                    </svg>
                  );
                })()}
              </div>

              {/* Plot 2: Michaelis-Menten <-> Lineweaver-Burk */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-extrabold text-slate-800">
                  <span className="font-lab-mono text-[10.5px]">
                    {state.kineticsPlotMode === 'mm' ? 'Michaelis–Menten' : 'Lineweaver–Burk'}
                  </span>
                  <div className="flex gap-1">
                    {(['mm', 'lb'] as const).map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        data-testid={`plot-mode-${pm}`}
                        onClick={() => setState((prev) => ({ ...prev, kineticsPlotMode: pm }))}
                        dir="ltr"
                        className={`h-6 px-2 rounded-md border text-[10px] font-extrabold font-lab-mono [unicode-bidi:isolate] cursor-pointer ${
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
                  (() => {
                    const pL = 44;
                    const pR = 326;
                    const pT = 16;
                    const pB = 164;
                    const pW = pR - pL;
                    const pH = pB - pT;
                    const vMaxAxis = preset.vmaxUml * 1.15;
                    const mapX = (s: number) => pL + (s / maxSPlot) * pW;
                    const mapY = (v: number) => pB - (v / vMaxAxis) * pH;
                    const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((f) => Math.round(preset.vmaxUml * f));
                    const xStep = Math.max(10, Math.round(maxSPlot / 4 / 5) * 5);
                    const xTicks = [0, xStep, xStep * 2, xStep * 3, Math.round(maxSPlot)].filter(
                      (val, idx, arr) => val <= maxSPlot && arr.indexOf(val) === idx
                    );
                    const curV = computeMichaelisMentenRate(
                      state.substrateConcMm,
                      preset.vmaxUml,
                      preset.kmMm,
                      state.inhibitor
                    );

                    return (
                      <svg viewBox="0 0 340 198" preserveAspectRatio="xMidYMid meet" className="w-full min-h-[190px]">
                        <rect x={pL} y={pT} width={pW} height={pH} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.1} />
                        {yTicks.map((yv) => (
                          <g key={yv}>
                            <line x1={pL} y1={mapY(yv)} x2={pR} y2={mapY(yv)} stroke="#E2E8F0" strokeWidth={0.8} strokeDasharray={yv === 0 ? undefined : '3 3'} />
                            <text x={pL - 5} y={mapY(yv) + 3} textAnchor="end" fontSize={8.2} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                              {yv}
                            </text>
                          </g>
                        ))}
                        {xTicks.map((xv) => (
                          <g key={xv}>
                            <line x1={mapX(xv)} y1={pT} x2={mapX(xv)} y2={pB} stroke="#F1F5F9" strokeWidth={0.8} />
                            <text x={mapX(xv)} y={pB + 12} textAnchor="middle" fontSize={8.2} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                              {xv}
                            </text>
                          </g>
                        ))}
                        {/* Training-only dashed Vmax, Vmax/2 & Km guides (strictly hidden in Exam!) */}
                        {!isExam && !hideMysteryIdentity && (
                          <g pointerEvents="none">
                            <line x1={pL} y1={mapY(apparentKinetics.vmaxApp)} x2={pR} y2={mapY(apparentKinetics.vmaxApp)} stroke="#64748B" strokeWidth={1} strokeDasharray="4 3" />
                            <text x={pR - 3} y={mapY(apparentKinetics.vmaxApp) - 3} textAnchor="end" fontSize={7.8} fontWeight={800} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                              Vmax
                            </text>
                            <line x1={pL} y1={mapY(apparentKinetics.vmaxApp / 2)} x2={mapX(Math.min(maxSPlot, apparentKinetics.kmApp))} y2={mapY(apparentKinetics.vmaxApp / 2)} stroke="#0EA5E9" strokeWidth={1} strokeDasharray="3 3" />
                            <line x1={mapX(Math.min(maxSPlot, apparentKinetics.kmApp))} y1={mapY(apparentKinetics.vmaxApp / 2)} x2={mapX(Math.min(maxSPlot, apparentKinetics.kmApp))} y2={pB} stroke="#0EA5E9" strokeWidth={1} strokeDasharray="3 3" />
                            <text x={mapX(Math.min(maxSPlot, apparentKinetics.kmApp))} y={pB - 4} textAnchor="middle" fontSize={7.5} fontWeight={900} fontFamily="JetBrains Mono, monospace" fill="#0369A1" direction="ltr">
                              Km
                            </text>
                          </g>
                        )}
                        {/* Baseline uninhibited curve (dashed reference when inhibitor active!) */}
                        <path
                          d={Array.from({ length: 80 }, (_, i) => {
                            const s = (i / 79) * maxSPlot;
                            const v = computeMichaelisMentenRate(s, preset.vmaxUml, preset.kmMm, 'none');
                            return `${i === 0 ? 'M' : 'L'} ${mapX(s).toFixed(1)} ${mapY(v).toFixed(1)}`;
                          }).join(' ')}
                          fill="none"
                          stroke={state.inhibitor === 'none' ? '#0284C7' : '#94A3B8'}
                          strokeWidth={state.inhibitor === 'none' ? 2.6 : 1.9}
                          strokeDasharray={state.inhibitor === 'none' ? undefined : '5 3'}
                        />
                        {/* Active inhibited curve */}
                        {state.inhibitor !== 'none' && (
                          <path
                            d={Array.from({ length: 80 }, (_, i) => {
                              const s = (i / 79) * maxSPlot;
                              const v = computeMichaelisMentenRate(s, preset.vmaxUml, preset.kmMm, state.inhibitor);
                              return `${i === 0 ? 'M' : 'L'} ${mapX(s).toFixed(1)} ${mapY(v).toFixed(1)}`;
                            }).join(' ')}
                            fill="none"
                            stroke="#E11D48"
                            strokeWidth={2.6}
                          />
                        )}
                        {/* Live [S] marker dot */}
                        <circle cx={mapX(Math.min(maxSPlot, state.substrateConcMm))} cy={mapY(curV)} r={9} fill="#0284C7" opacity={0.18} />
                        <circle cx={mapX(Math.min(maxSPlot, state.substrateConcMm))} cy={mapY(curV)} r={5} fill="#0284C7" stroke="#FFFFFF" strokeWidth={1.6} />
                        <text x={(pL + pR) / 2} y={190} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155" direction="ltr">
                          [S] (mM)
                        </text>
                        <text x={13} y={(pT + pB) / 2} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155" transform={`rotate(-90 13 ${(pT + pB) / 2})`} direction="ltr">
                          v (U/mL)
                        </text>
                      </svg>
                    );
                  })()
                ) : (
                  (() => {
                    const pL = 44;
                    const pR = 326;
                    const pT = 16;
                    const pB = 164;
                    const pW = pR - pL;
                    const pH = pB - pT;
                    const mapX = (ix: number) => pL + ((ix - lbMinX) / (lbMaxX - lbMinX)) * pW;
                    const mapY = (iy: number) => pB - (iy / lbMaxY) * pH;
                    const xZero = mapX(0);
                    const slope0 = preset.kmMm / preset.vmaxUml;
                    const int0 = 1 / preset.vmaxUml;
                    const xInt0 = -int0 / slope0;
                    const slopeI = apparentKinetics.kmApp / apparentKinetics.vmaxApp;
                    const intI = 1 / apparentKinetics.vmaxApp;
                    const xIntI = -intI / slopeI;
                    const xRight = lbMaxX * 0.96;
                    const yTickVals = [0, 0.25, 0.5, 0.75, 1].map((f) => Number((lbMaxY * f).toFixed(3)));
                    const xTickVals = [xInt0, 0, Number((lbMaxX * 0.45).toFixed(2)), Number((lbMaxX * 0.9).toFixed(2))];

                    return (
                      <svg viewBox="0 0 340 198" preserveAspectRatio="xMidYMid meet" className="w-full min-h-[190px]">
                        <rect x={pL} y={pT} width={pW} height={pH} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.1} />
                        {yTickVals.map((yv) => (
                          <g key={yv}>
                            <line x1={pL} y1={mapY(yv)} x2={pR} y2={mapY(yv)} stroke="#E2E8F0" strokeWidth={0.8} strokeDasharray={yv === 0 ? undefined : '3 3'} />
                            <text x={pL - 4} y={mapY(yv) + 3} textAnchor="end" fontSize={7.8} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                              {yv === 0 ? '0' : yv.toFixed(3)}
                            </text>
                          </g>
                        ))}
                        {xTickVals.map((xv, idx) => (
                          <text key={idx} x={Math.max(pL + 10, Math.min(pR - 8, mapX(xv)))} y={pB + 12} textAnchor="middle" fontSize={7.8} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#475569" direction="ltr">
                            {xv === 0 ? '0' : xv.toFixed(2)}
                          </text>
                        ))}
                        {/* Axes crossing at (0,0) */}
                        <line x1={xZero} y1={pT} x2={xZero} y2={pB} stroke="#475569" strokeWidth={1.4} />
                        <line x1={pL} y1={pB} x2={pR} y2={pB} stroke="#475569" strokeWidth={1.4} />
                        {/* Uninhibited line */}
                        <line
                          x1={mapX(Math.max(lbMinX, xInt0))}
                          y1={mapY(Math.max(0, int0 + slope0 * Math.max(lbMinX, xInt0)))}
                          x2={mapX(xRight)}
                          y2={mapY(Math.min(lbMaxY, int0 + slope0 * xRight))}
                          stroke={state.inhibitor === 'none' ? '#0284C7' : '#64748B'}
                          strokeWidth={state.inhibitor === 'none' ? 2.5 : 1.9}
                          strokeDasharray={state.inhibitor === 'none' ? undefined : '5 3'}
                        />
                        {/* Inhibited line */}
                        {state.inhibitor !== 'none' && (
                          <line
                            x1={mapX(Math.max(lbMinX, xIntI))}
                            y1={mapY(Math.max(0, intI + slopeI * Math.max(lbMinX, xIntI)))}
                            x2={mapX(xRight)}
                            y2={mapY(Math.min(lbMaxY, intI + slopeI * xRight))}
                            stroke="#E11D48"
                            strokeWidth={2.5}
                          />
                        )}
                        {/* Intercept dots + Training labels */}
                        <circle cx={mapX(Math.max(lbMinX, xInt0))} cy={pB} r={3.6} fill="#0284C7" />
                        <circle cx={xZero} cy={mapY(int0)} r={3.6} fill="#0284C7" />
                        {!isExam && !hideMysteryIdentity && (
                          <>
                            <text x={Math.max(pL + 16, mapX(Math.max(lbMinX, xInt0)))} y={pB - 6} textAnchor="middle" fontSize={7.8} fontWeight={900} fontFamily="JetBrains Mono, monospace" fill="#0369A1" direction="ltr">
                              −1/Km
                            </text>
                            <text x={xZero + 6} y={mapY(int0) - 4} textAnchor="start" fontSize={7.8} fontWeight={900} fontFamily="JetBrains Mono, monospace" fill="#0369A1" direction="ltr">
                              1/Vmax
                            </text>
                          </>
                        )}
                        <text x={(pL + pR) / 2} y={190} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155" direction="ltr">
                          1/[S] (mM⁻¹)
                        </text>
                        <text x={13} y={(pT + pB) / 2} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155" transform={`rotate(-90 13 ${(pT + pB) / 2})`} direction="ltr">
                          1/v (mL/U)
                        </text>
                      </svg>
                    );
                  })()
                )}
              </div>
            </div>

            {/* Un-Spoiled Student Estimate Inputs (Km / Vmax) with ±10% Check Button */}
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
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
                    onChange={(e) => {
                      setEstimateFeedback(null);
                      setState((prev) => ({ ...prev, estimatedKmInput: e.target.value }));
                    }}
                    placeholder={isAr ? 'أدخل القيمة من المحور...' : 'Read from plot...'}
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
                    onChange={(e) => {
                      setEstimateFeedback(null);
                      setState((prev) => ({ ...prev, estimatedVmaxInput: e.target.value }));
                    }}
                    placeholder={isAr ? 'أدخل القيمة من المحور...' : 'Read from plot...'}
                    className="h-9 rounded-xl border border-slate-300 px-3 font-lab-mono text-xs font-bold bg-white"
                  />
                </label>
                <button
                  type="button"
                  data-testid="btn-check-estimate"
                  onClick={() => {
                    const kmParsed = parseFloat(state.estimatedKmInput);
                    const vmaxParsed = parseFloat(state.estimatedVmaxInput);
                    const kmVal = Number.isFinite(kmParsed) ? kmParsed : null;
                    const vmaxVal = Number.isFinite(vmaxParsed) ? vmaxParsed : null;
                    const kmOk =
                      kmVal !== null &&
                      Math.abs(kmVal - apparentKinetics.kmApp) / apparentKinetics.kmApp <= 0.1;
                    const vmaxOk =
                      vmaxVal !== null &&
                      Math.abs(vmaxVal - apparentKinetics.vmaxApp) / apparentKinetics.vmaxApp <= 0.1;
                    if (isExam) {
                      showToast(
                        isAr
                          ? 'تم حفظ تقديرك وسيُقيّم عند تسليم التقرير.'
                          : 'Estimate saved — graded upon report submission.'
                      );
                      return;
                    }
                    setEstimateFeedback({ kmOk, vmaxOk, kmVal, vmaxVal });
                  }}
                  className="tactile-btn h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  {isAr ? 'تحقّق من التقدير' : 'Check Estimate'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSetStage('report')}
                  className="tactile-btn h-9 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  {isAr ? 'التالي: 5. التقرير ←' : 'Next: 5. Report →'}
                </button>
              </div>
              {!isExam && estimateFeedback && (
                <div
                  data-testid="estimate-feedback-banner"
                  className={`rounded-xl border px-3 py-2 text-[11px] font-bold flex flex-wrap items-center gap-x-3 gap-y-1 ${
                    estimateFeedback.kmOk && estimateFeedback.vmaxOk
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <span>{estimateFeedback.kmOk ? '✓ Km:' : '△ Km:'}</span>
                    <span>
                      {estimateFeedback.kmOk
                        ? isAr
                          ? 'دقيق (ضمن ±10%)'
                          : 'Accurate (±10%)'
                        : isAr
                          ? 'أعد القراءة عند نصف Vmax'
                          : 'Re-read [S] at Vmax/2'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span>{estimateFeedback.vmaxOk ? '✓ Vmax:' : '△ Vmax:'}</span>
                    <span>
                      {estimateFeedback.vmaxOk
                        ? isAr
                          ? 'دقيق (ضمن ±10%)'
                          : 'Accurate (±10%)'
                        : isAr
                          ? 'أعد قراءة خط التشبّع العلوي'
                          : 'Re-read upper saturation plateau'}
                    </span>
                  </span>
                </div>
              )}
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

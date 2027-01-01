import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Beaker,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FlaskConical,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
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
import { EnzymeActiveSiteDiagram } from './EnzymeActiveSiteDiagram';
import {
  BOAT_TARE_OFFSET_G,
  aspiratePipetteReagent,
  buildEnzymeReport,
  computeAssayRemainingActivityPct,
  computeMeasuredAssayRemainingPct,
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
  countAssayAdditions,
  createInitialEnzymeState,
  createInitialPipetteState,
  describeExtractionIntegrityIssues,
  dispensePipetteToTube,
  ejectPipetteTip,
  evaluateEnzymeRun,
  getApparentKinetics,
  pickNextMysteryCase,
  pickNextPresetId,
  pickPipetteTip,
  shuffleApplicationChoices,
  type EnzymeLabMode,
  type EnzymeLabState,
  type EnzymeStage,
  type EnzymeTrainingStyle,
  type InhibitorMode,
  type MysteryFault,
  type PipetteReagent,
  type PipetteState,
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
/* Stage 3 Hero Micropipette, Tip Box, Waste Bin & Twin-Tier Rack SVG Bench   */
/* -------------------------------------------------------------------------- */

interface AssayDragSession {
  pointerId: number;
  offsetX: number;
  offsetY: number;
  x: number;
  y: number;
  touchLift: number;
}

interface AssayTactileBenchSvgProps {
  preset: EnzymePreset;
  state: EnzymeLabState;
  pipette: PipetteState;
  extractionIntegrity: number;
  isExam: boolean;
  isAr: boolean;
  showCue?: boolean;
  resetSignal?: number;
  onPipetteChange: (next: PipetteState) => void;
  onDispense: (
    tube: 'fresh' | 'boiled' | 'blank',
    reagent: PipetteReagent,
    contaminated: boolean
  ) => void;
  onCrossContaminate: (fromReagent: PipetteReagent, intoReagent: PipetteReagent) => void;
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

function getAssayReagentTint(reagent: PipetteReagent | null, preset: EnzymePreset): string {
  if (reagent === 'substrate') {
    if (preset.id === 'catalase') return '#E0F2FE';
    if (preset.assayType === 'lugol-shift') return '#1E3A8A';
    if (preset.assayType === 'benedict-shift') return '#0EA5E9';
    if (preset.assayType === 'phenolphthalein-fade') return '#EC4899';
    return '#BAE6FD';
  }
  if (reagent === 'fresh') return '#6EE7B7';
  if (reagent === 'boiled') return '#FCD34D';
  if (reagent === 'blank') return '#CBD5E1';
  return '#E2E8F0';
}

function getAssayFoamMm(
  sig: number,
  reacted: boolean,
  contaminated: boolean,
  tubeId: 'fresh' | 'boiled' | 'blank'
): number {
  if (!reacted) return 0;
  if (tubeId === 'fresh') return Math.min(60, Math.max(0, Math.round(sig * 60)));
  if (tubeId === 'boiled') return contaminated ? 9 : Math.max(1, Math.round(sig * 60));
  return contaminated ? 7 : 0;
}

const AssayTactileBenchSvg: React.FC<AssayTactileBenchSvgProps> = ({
  preset,
  state,
  pipette,
  extractionIntegrity,
  isExam,
  isAr,
  showCue = false,
  resetSignal = 0,
  onPipetteChange,
  onDispense,
  onCrossContaminate,
  showToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pipetteGroupRef = useRef<SVGGElement | null>(null);
  const guideArrowRef = useRef<SVGPathElement | null>(null);

  // React state ONLY updates on discrete changes (hover target swap, drop, anims) — ZERO re-renders during drag!
  const [dragging, setDragging] = useState(false);
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null);
  const [plungerPressed, setPlungerPressed] = useState(false);
  const [tipSnapFlash, setTipSnapFlash] = useState(false);
  const [ejectAnim, setEjectAnim] = useState<{ x: number; y: number; key: number } | null>(null);
  const [dropAnim, setDropAnim] = useState<{
    cx: number;
    topY: number;
    bottomY: number;
    color: string;
    key: number;
  } | null>(null);

  // Tightly cropped geometry (viewBox="0 0 444 334") eliminating dead top/bottom space & clearing rack leg
  const shelfY = 82;
  const bottleCenters: Record<PipetteReagent, number> = {
    substrate: 44,
    fresh: 112,
    boiled: 180,
    blank: 248,
  };
  const tipBox = { cx: 320, topY: 40, bottomY: 82 };
  const wasteBin = { cx: 398, topY: 44, bottomY: 82 };
  const pipetteDock = { x: 394, y: 174 };

  // Twin-tier stainless rack shifted left (right leg ends at x=320; dock starts at x=374 -> 54u clear gap!)
  const isCatalase = preset.assayType === 'o2-foam';
  const tubeCoords: { id: 'fresh' | 'boiled' | 'blank'; cx: number; ar: string; en: string }[] = [
    { id: 'fresh', cx: isCatalase ? 102 : 88, ar: 'طازج', en: 'Fresh' },
    { id: 'boiled', cx: isCatalase ? 188 : 180, ar: 'مغلي', en: 'Boiled' },
    { id: 'blank', cx: isCatalase ? 274 : 272, ar: 'شاهد سالب', en: 'Blank' },
  ];
  const tubeTopY = 128;
  const tubeBottomY = 278;
  const tubeW = 48;
  const meniscusZeroY = 240;
  const pxPerMm = 1.62; // 60 mm -> 240 - 97.2 = 142.8 (safely inside tube rim at 128!)

  // Persistent free-parked pipette coordinates (survive misses — only resetSignal docks back!)
  const parkedPosRef = useRef<{ x: number; y: number }>({ x: pipetteDock.x, y: pipetteDock.y });
  const pendingRafRef = useRef<number | null>(null);
  const hoveredTargetRef = useRef<string | null>(null);
  const dragRef = useRef<AssayDragSession | null>(null);
  const pipetteRef = useRef(pipette);
  pipetteRef.current = pipette;
  const onPipetteChangeRef = useRef(onPipetteChange);
  onPipetteChangeRef.current = onPipetteChange;
  const onDispenseRef = useRef(onDispense);
  onDispenseRef.current = onDispense;
  const onCrossRef = useRef(onCrossContaminate);
  onCrossRef.current = onCrossContaminate;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const isArRef = useRef(isAr);
  isArRef.current = isAr;

  const applyPipetteTransform = useCallback((x: number, y: number, tilt: number) => {
    const g = pipetteGroupRef.current;
    if (g) {
      g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${tilt})`);
    }
  }, []);

  // Reset pipette neatly to its dock ONLY when resetSignal changes (e.g. إعادة الأنابيب / preset switch)
  const prevResetRef = useRef(resetSignal);
  useEffect(() => {
    if (prevResetRef.current !== resetSignal) {
      prevResetRef.current = resetSignal;
      parkedPosRef.current = { x: pipetteDock.x, y: pipetteDock.y };
      applyPipetteTransform(pipetteDock.x, pipetteDock.y, 0);
    }
  }, [resetSignal, pipetteDock.x, pipetteDock.y, applyPipetteTransform]);

  const timersRef = useRef<number[]>([]);
  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      if (pendingRafRef.current !== null) {
        cancelAnimationFrame(pendingRafRef.current);
        pendingRafRef.current = null;
      }
      if (svgRef.current) {
        svgRef.current.style.touchAction = 'pan-y';
      }
    };
  }, []);

  // Convert pipette anchor center (x, y) to its tip point (for intuitive aiming)
  const getTipPoint = (px: number, py: number) => ({
    x: px,
    y: py + (pipetteRef.current.hasTip ? 72 : 48),
  });

  const hitTestZone = (tipX: number, tipY: number):
    | { kind: 'tipbox' }
    | { kind: 'waste' }
    | { kind: 'bottle'; reagent: PipetteReagent }
    | { kind: 'tube'; tube: 'fresh' | 'boiled' | 'blank' }
    | null => {
    // Generous mobile thumb hitboxes
    if (tipX >= tipBox.cx - 34 && tipX <= tipBox.cx + 34 && tipY >= 8 && tipY <= 92) {
      return { kind: 'tipbox' };
    }
    if (tipX >= wasteBin.cx - 34 && tipX <= wasteBin.cx + 38 && tipY >= 8 && tipY <= 96) {
      return { kind: 'waste' };
    }
    for (const k of ['substrate', 'fresh', 'boiled', 'blank'] as const) {
      const bx = bottleCenters[k];
      if (tipX >= bx - 30 && tipX <= bx + 30 && tipY >= 6 && tipY <= 94) {
        return { kind: 'bottle', reagent: k };
      }
    }
    for (const tc of tubeCoords) {
      if (Math.abs(tipX - tc.cx) <= 38 && tipY >= 104 && tipY <= 284) {
        return { kind: 'tube', tube: tc.id };
      }
    }
    return null;
  };

  const finishDragSession = useCallback(
    (clientX: number | null, clientY: number | null, executeDrop: boolean) => {
      const d = dragRef.current;
      if (!d) return;

      if (pendingRafRef.current !== null) {
        cancelAnimationFrame(pendingRafRef.current);
        pendingRafRef.current = null;
      }

      const svg = svgRef.current;
      if (svg) {
        safeReleasePointerCapture(svg, d.pointerId);
        svg.style.touchAction = 'pan-y';
      }

      // Compute final coordinates live on pointerup if pointer coordinates provided
      if (svg && clientX !== null && clientY !== null) {
        const raw = getSvgPoint(svg, clientX, clientY);
        d.x = Math.max(24, Math.min(420, raw.x + d.offsetX));
        d.y = Math.max(12, Math.min(252, raw.y + d.offsetY - d.touchLift));
      }

      // FREE PARKING: Always keep pipette right where the user released it!
      parkedPosRef.current = { x: d.x, y: d.y };
      applyPipetteTransform(d.x, d.y, 0);

      if (executeDrop) {
        const tip = getTipPoint(d.x, d.y);
        const hit = hitTestZone(tip.x, tip.y);
        const cur = pipetteRef.current;
        const ar = isArRef.current;

        if (hit?.kind === 'tipbox') {
          const res = pickPipetteTip(cur);
          if (res.ok) {
            onPipetteChangeRef.current(res.next);
            setTipSnapFlash(true);
            schedule(() => setTipSnapFlash(false), 380);
          } else {
            showToastRef.current(
              ar
                ? 'يوجد رأس مركّب بالفعل! تخلّص منه في السلة الحمراء أولاً.'
                : 'Tip already attached! Eject it into the red waste bin first.'
            );
          }
        } else if (hit?.kind === 'waste') {
          if (cur.hasTip) {
            setEjectAnim({ x: wasteBin.cx, y: wasteBin.topY - 6, key: Date.now() });
            schedule(() => setEjectAnim(null), 520);
            onPipetteChangeRef.current(ejectPipetteTip(cur));
          }
        } else if (hit?.kind === 'bottle') {
          if (!cur.hasTip) {
            showToastRef.current(
              ar
                ? 'التقط رأساً نظيفاً من صندوق الرؤوس أولاً!'
                : 'Attach a clean disposable tip from the Tip Box first!'
            );
          } else if (cur.loadedReagent !== null) {
            showToastRef.current(
              ar
                ? 'الماصّة مملوءة! أضف السائل إلى الأنبوب أولاً.'
                : 'Tip already filled! Dispense into a test tube first.'
            );
          } else {
            const res = aspiratePipetteReagent(cur, hit.reagent);
            if (res.ok) {
              onPipetteChangeRef.current(res.next);
              if (res.contaminated && cur.dirtyFrom) {
                onCrossRef.current(cur.dirtyFrom, hit.reagent);
              }
              setPlungerPressed(true);
              schedule(() => setPlungerPressed(false), 260);
            }
          }
        } else if (hit?.kind === 'tube') {
          if (!cur.hasTip) {
            showToastRef.current(
              ar
                ? 'التقط رأساً نظيفاً ثم اسحب أحد الكواشف!'
                : 'Attach a clean tip and aspirate a reagent first!'
            );
          } else if (!cur.loadedReagent) {
            showToastRef.current(
              ar
                ? 'الماصّة فارغة! اغمر الرأس في إحدى الزجاجات أولاً.'
                : 'Tip is empty! Dip into a reagent bottle first.'
            );
          } else {
            const res = dispensePipetteToTube(cur, hit.tube);
            if (res.ok && res.dispensed) {
              const tc = tubeCoords.find((t) => t.id === hit.tube)!;
              setPlungerPressed(true);
              schedule(() => setPlungerPressed(false), 320);
              setDropAnim({
                cx: tc.cx,
                topY: tubeTopY + 6,
                bottomY: meniscusZeroY,
                color: getAssayReagentTint(res.dispensed, presetRef.current),
                key: Date.now(),
              });
              schedule(() => setDropAnim(null), 500);
              onPipetteChangeRef.current(res.next);
              onDispenseRef.current(hit.tube, res.dispensed, res.contaminated);
            }
          }
        }
      }

      dragRef.current = null;
      hoveredTargetRef.current = null;
      setHoveredTarget(null);
      setDragging(false);
    },
    [applyPipetteTransform, schedule, tubeCoords]
  );

  // Window-level listeners during active drag for unbreakable 60fps Android touch tracking
  useEffect(() => {
    const onWinMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const svg = svgRef.current;
      if (!d || !svg || d.pointerId !== e.pointerId) return;
      if (e.cancelable) e.preventDefault();

      // Recompute live SVG CTM on every move event (never stale across scroll/resize)
      const raw = getSvgPoint(svg, e.clientX, e.clientY);
      const nx = Math.max(24, Math.min(420, raw.x + d.offsetX));
      const ny = Math.max(12, Math.min(252, raw.y + d.offsetY - d.touchLift));
      d.x = nx;
      d.y = ny;

      if (pendingRafRef.current === null) {
        pendingRafRef.current = requestAnimationFrame(() => {
          pendingRafRef.current = null;
          const active = dragRef.current;
          if (!active) return;

          const tip = getTipPoint(active.x, active.y);
          const hit = hitTestZone(tip.x, tip.y);
          const nextHover = !hit
            ? null
            : hit.kind === 'tipbox'
              ? 'tipbox'
              : hit.kind === 'waste'
                ? 'waste'
                : hit.kind === 'bottle'
                  ? `bottle-${hit.reagent}`
                  : `tube-${hit.tube}`;

          const tilt = nextHover?.startsWith('bottle-') ? -12 : -6;
          applyPipetteTransform(active.x, active.y, tilt);

          // React setState ONLY when hovered target actually changes!
          if (hoveredTargetRef.current !== nextHover) {
            hoveredTargetRef.current = nextHover;
            setHoveredTarget(nextHover);
          }
        });
      }
    };

    const onWinUp = (e: PointerEvent) => {
      if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
      finishDragSession(e.clientX, e.clientY, true);
    };

    const onWinCancel = (e: PointerEvent) => {
      if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
      finishDragSession(null, null, false);
    };

    window.addEventListener('pointermove', onWinMove, { passive: false });
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinCancel);
    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinCancel);
    };
  }, [applyPipetteTransform, finishDragSession]);

  const handlePipetteDown = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();

    const raw = getSvgPoint(svg, e.clientX, e.clientY);
    const touchLift = e.pointerType === 'touch' ? 28 : 0;
    const startX = parkedPosRef.current.x;
    const startY = parkedPosRef.current.y;

    dragRef.current = {
      pointerId: e.pointerId,
      offsetX: startX - raw.x,
      offsetY: startY - raw.y,
      x: startX,
      y: startY,
      touchLift,
    };
    svg.style.touchAction = 'none';
    safeSetPointerCapture(svg, e.pointerId);
    setDragging(true);
    applyPipetteTransform(startX, startY, -6);
  };

  // Next guided target strictly in Training mode (hidden in Exam!)
  const nextCue = useMemo<{
    target: string;
    x: number;
    y: number;
  } | null>(() => {
    if (isExam) return null;
    if (!pipette.hasTip) return { target: 'tipbox', x: tipBox.cx, y: tipBox.topY + 8 };

    const order: { reagent: PipetteReagent; tube: 'fresh' | 'boiled' | 'blank' }[] = [
      { reagent: 'substrate', tube: 'fresh' },
      { reagent: 'substrate', tube: 'boiled' },
      { reagent: 'substrate', tube: 'blank' },
      { reagent: 'fresh', tube: 'fresh' },
      { reagent: 'boiled', tube: 'boiled' },
      { reagent: 'blank', tube: 'blank' },
    ];
    const nextNeed = order.find((o) =>
      o.reagent === 'substrate'
        ? !state.tubes[o.tube].substrateAdded
        : !state.tubes[o.tube].enzymeAdded
    );
    if (!nextNeed) {
      return pipette.hasTip ? { target: 'waste', x: wasteBin.cx, y: wasteBin.topY + 8 } : null;
    }

    if (pipette.loadedReagent) {
      const match =
        order.find(
          (o) =>
            o.reagent === pipette.loadedReagent &&
            (o.reagent === 'substrate'
              ? !state.tubes[o.tube].substrateAdded
              : !state.tubes[o.tube].enzymeAdded)
        ) ?? nextNeed;
      const tc = tubeCoords.find((t) => t.id === match.tube)!;
      return { target: `tube-${tc.id}`, x: tc.cx, y: tubeTopY - 8 };
    }

    if (pipette.dirtyFrom && pipette.dirtyFrom !== nextNeed.reagent) {
      return { target: 'waste', x: wasteBin.cx, y: wasteBin.topY + 8 };
    }

    return {
      target: `bottle-${nextNeed.reagent}`,
      x: bottleCenters[nextNeed.reagent],
      y: shelfY - 46,
    };
  }, [isExam, pipette, state.tubes, tubeCoords]);

  const wasteOpen = hoveredTarget === 'waste' && pipette.hasTip;
  const loadedTint = getAssayReagentTint(pipette.loadedReagent, preset);
  const pipIdlePos = parkedPosRef.current;

  const bottleMeta: {
    id: PipetteReagent;
    label: string;
    capFill: string;
    capStroke: string;
    glassGrad: string;
    liqFill: string;
    isAmber?: boolean;
    chilled?: boolean;
  }[] = [
    {
      id: 'substrate',
      label: getShortSubstrateLabel(preset, isAr),
      capFill: isCatalase ? '#1E293B' : '#0284C7',
      capStroke: '#0F172A',
      glassGrad: isCatalase ? 'url(#enz-amber-glass)' : 'url(#enz-clear-glass)',
      liqFill: isCatalase ? '#92400E' : getAssayReagentTint('substrate', preset),
      isAmber: isCatalase,
    },
    {
      id: 'fresh',
      label: isAr ? 'طازج' : 'Fresh',
      capFill: '#059669',
      capStroke: '#064E3B',
      glassGrad: 'url(#enz-clear-glass)',
      liqFill: '#6EE7B7',
      chilled: true,
    },
    {
      id: 'boiled',
      label: isAr ? 'مغلي' : 'Boiled',
      capFill: '#D97706',
      capStroke: '#78350F',
      glassGrad: 'url(#enz-clear-glass)',
      liqFill: '#FCD34D',
    },
    {
      id: 'blank',
      label: isAr ? 'منظّم' : 'Buffer',
      capFill: '#0891B2',
      capStroke: '#155E75',
      glassGrad: 'url(#enz-clear-glass)',
      liqFill: '#BAE6FD',
    },
  ];

  return (
    <svg
      ref={svgRef}
      data-testid="enzyme-assay-bench-svg"
      viewBox="0 0 444 334"
      preserveAspectRatio="xMidYMid meet"
      style={{ touchAction: 'pan-y', direction: 'ltr' }}
      className="w-full min-h-[340px] h-[clamp(330px,50dvh,470px)] [@media(max-height:560px)]:min-h-[250px] [@media(max-height:560px)]:h-auto rounded-2xl border border-slate-300 bg-gradient-to-b from-slate-100 via-slate-50 to-slate-200 shadow-inner select-none"
    >
      <defs>
        <linearGradient id="enz-shelf-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="55%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id="enz-bench-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="28%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="enz-steel-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="35%" stopColor="#94A3B8" />
          <stop offset="70%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="enz-clear-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="25%" stopColor="#E2E8F0" stopOpacity="0.55" />
          <stop offset="78%" stopColor="#F8FAFC" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.62" />
        </linearGradient>
        <linearGradient id="enz-amber-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B45309" stopOpacity="0.94" />
          <stop offset="22%" stopColor="#78350F" stopOpacity="0.92" />
          <stop offset="72%" stopColor="#92400E" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#451A03" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="enz-foam-cream" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="28%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#FFFDF7" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="enz-pipette-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="28%" stopColor="#475569" />
          <stop offset="65%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <radialGradient id="enz-frost-halo" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
        </radialGradient>
        <filter id="enz-stage3-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.2" floodColor="#0F172A" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* Subtle brushed-slate lab backwall grid lines */}
      <g opacity={0.35} pointerEvents="none">
        {[34, 70, 108, 146, 184, 222, 260].map((gy) => (
          <line key={gy} x1={0} y1={gy} x2={444} y2={gy} stroke="#CBD5E1" strokeWidth={0.6} />
        ))}
      </g>

      {/* Ambient shadow under reagent shelf */}
      <rect x={10} y={shelfY + 7} width={424} height={9} rx={4.5} fill="#0F172A" opacity={0.1} pointerEvents="none" />
      {/* Upper Reagent Shelf */}
      <rect x={8} y={shelfY} width={428} height={8} rx={3.5} fill="url(#enz-shelf-grad)" stroke="#64748B" strokeWidth={0.9} pointerEvents="none" />

      {/* Lower Brushed Slate Lab Bench Surface */}
      <rect x={0} y={278} width={444} height={56} fill="url(#enz-bench-top)" pointerEvents="none" />
      <line x1={0} y1={278} x2={444} y2={278} stroke="#94A3B8" strokeWidth={1.3} pointerEvents="none" />

      {/* === 4 REALISTIC SHADED CYLINDRICAL GLASS REAGENT BOTTLES === */}
      {bottleMeta.map((b) => {
        const cx = bottleCenters[b.id];
        const isHot = hoveredTarget === `bottle-${b.id}`;
        const isCueBottle = Boolean(showCue && !isExam && nextCue?.target === `bottle-${b.id}`);
        return (
          <g
            key={b.id}
            data-testid={`enzyme-assay-bottle-${b.id}`}
            transform={`translate(${cx}, ${shelfY})`}
            pointerEvents="none"
          >
            {/* Subtle frost halo on chilled Fresh bottle */}
            {b.chilled && <ellipse cx={0} cy={-26} rx={30} ry={34} fill="url(#enz-frost-halo)" />}

            {/* Contact shadow */}
            <ellipse cx={0} cy={0} rx={22} ry={3.5} fill="#0F172A" opacity={0.22} />

            {/* Highlight ring on hover / training cue */}
            {(isHot || isCueBottle) && (
              <rect
                x={-26}
                y={-72}
                width={52}
                height={74}
                rx={12}
                fill={isHot ? 'rgba(14,165,233,0.12)' : 'none'}
                stroke={isHot ? '#0284C7' : '#0EA5E9'}
                strokeWidth={2.4}
                strokeDasharray="4 3"
                className={isCueBottle && !isHot ? 'animate-pulse' : undefined}
              />
            )}

            {/* Glass cylindrical body + sloped shoulder + neck */}
            <path
              d="M -20 -4 L -20 -40 Q -20 -50 -9 -54 L -9 -62 L 9 -62 L 9 -54 Q 20 -50 20 -40 L 20 -4 Q 20 0 0 0 Q -20 0 -20 -4 Z"
              fill={b.glassGrad}
              stroke={b.isAmber ? '#451A03' : '#475569'}
              strokeWidth={1.3}
            />
            {/* Liquid inside bottle */}
            <path
              d="M -18 -5 L -18 -24 L 18 -24 L 18 -5 Q 18 -2 0 -2 Q -18 -2 -18 -5 Z"
              fill={b.liqFill}
              opacity={b.isAmber ? 0.52 : 0.72}
            />
            <ellipse cx={0} cy={-24} rx={18} ry={2.2} fill="#FFFFFF" opacity={0.4} />
            {/* Curved specular glass highlight */}
            <line x1={-12} y1={-44} x2={-12} y2={-8} stroke="#FFFFFF" strokeWidth={2.4} opacity={b.isAmber ? 0.42 : 0.75} strokeLinecap="round" />

            {/* Molded ridged bottle cap */}
            <rect x={-11} y={-70} width={22} height={9} rx={2.5} fill={b.capFill} stroke={b.capStroke} strokeWidth={1.1} />
            <line x1={-6} y1={-69} x2={-6} y2={-62} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.35} />
            <line x1={0} y1={-69} x2={0} y2={-62} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.35} />
            <line x1={6} y1={-69} x2={6} y2={-62} stroke="#FFFFFF" strokeWidth={0.8} opacity={0.35} />

            {/* Crisp printed wrap-around label */}
            <rect x={-18} y={-40} width={36} height={19} rx={2.5} fill="#FFFBEB" opacity={0.96} stroke={b.isAmber ? '#B45309' : '#CBD5E1'} strokeWidth={0.8} />
            <text
              x={0}
              y={-27.5}
              textAnchor="middle"
              fontSize={b.label.length > 7 ? 6.4 : 7.6}
              fontWeight={900}
              fontFamily={b.id === 'substrate' && isCatalase ? 'JetBrains Mono, monospace' : undefined}
              fill="#0F172A"
              direction={b.id === 'substrate' ? 'ltr' : isAr ? 'rtl' : 'ltr'}
            >
              {b.label}
            </text>
          </g>
        );
      })}

      {/* === TIP BOX (صندوق الرؤوس) === */}
      <g
        data-testid="enzyme-tip-box"
        transform={`translate(${tipBox.cx}, ${shelfY})`}
        pointerEvents="none"
      >
        {(hoveredTarget === 'tipbox' || (showCue && !isExam && nextCue?.target === 'tipbox')) && (
          <rect
            x={-29}
            y={-52}
            width={58}
            height={55}
            rx={10}
            fill={hoveredTarget === 'tipbox' ? 'rgba(14,165,233,0.12)' : 'none'}
            stroke="#0284C7"
            strokeWidth={2.4}
            strokeDasharray="4 3"
            className={hoveredTarget !== 'tipbox' ? 'animate-pulse' : undefined}
          />
        )}
        <rect x={-24} y={-32} width={48} height={32} rx={4} fill="#0284C7" stroke="#0C4A6E" strokeWidth={1.2} />
        <rect x={-22} y={-38} width={44} height={9} rx={2} fill="#BAE6FD" stroke="#0369A1" strokeWidth={1} />
        {/* Grid of crisp disposable translucent tips */}
        {[-15, -5, 5, 15].map((tx) => (
          <g key={tx}>
            <polygon points={`${tx - 2.4},-35 ${tx + 2.4},-35 ${tx + 1.1},-45 ${tx - 1.1},-45`} fill="#F0F9FF" stroke="#38BDF8" strokeWidth={0.7} />
            <ellipse cx={tx} cy={-35} rx={2.5} ry={1.1} fill="#FFFFFF" opacity={0.9} />
          </g>
        ))}
        {tipSnapFlash && (
          <circle cx={0} cy={-36} r={18} fill="#38BDF8" opacity={0.4}>
            <animate attributeName="r" values="8;26" dur="0.35s" fill="freeze" />
            <animate attributeName="opacity" values="0.65;0" dur="0.35s" fill="freeze" />
          </circle>
        )}
        <text x={0} y={-13} textAnchor="middle" fontSize={7.3} fontWeight={900} fill="#FFFFFF" direction={isAr ? 'rtl' : 'ltr'}>
          {isAr ? 'صندوق الرؤوس' : 'Tip Box'}
        </text>
      </g>

      {/* === RED BIO-WASTE TIP BIN (سلة الرؤوس) === */}
      <g
        data-testid="enzyme-tip-waste"
        transform={`translate(${wasteBin.cx}, ${shelfY})`}
        pointerEvents="none"
      >
        {(wasteOpen || (showCue && !isExam && nextCue?.target === 'waste')) && (
          <rect
            x={-30}
            y={-54}
            width={60}
            height={57}
            rx={10}
            fill={wasteOpen ? 'rgba(225,29,72,0.12)' : 'none'}
            stroke="#E11D48"
            strokeWidth={2.3}
            strokeDasharray="4 3"
            className={!wasteOpen ? 'animate-pulse' : undefined}
          />
        )}
        {/* Hinged red lid (opens smoothly on hover!) */}
        <g transform={`translate(-26, -34) rotate(${wasteOpen ? -48 : 0})`}>
          <rect x={0} y={-6} width={52} height={6} rx={2.5} fill="#BE123C" stroke="#881337" strokeWidth={1} />
          <rect x={18} y={-10} width={16} height={4} rx={1.5} fill="#9F1239" />
        </g>
        {/* Widened waste bin body so "سلة الرؤوس" fits comfortably with side padding */}
        <path d="M -26 -34 L 26 -34 L 22 0 L -22 0 Z" fill="#E11D48" stroke="#881337" strokeWidth={1.2} />
        <text x={0} y={-13.5} textAnchor="middle" fontSize={6.2} fontWeight={900} fill="#FFFFFF" direction={isAr ? 'rtl' : 'ltr'}>
          {isAr ? 'سلة الرؤوس' : 'Waste'}
        </text>
      </g>

      {/* Ejected tip falling animation */}
      {ejectAnim && (
        <g key={ejectAnim.key} transform={`translate(${ejectAnim.x}, ${ejectAnim.y})`} pointerEvents="none">
          <polygon points="-3,0 3,0 1,18 -1,18" fill="#BAE6FD" stroke="#0284C7" strokeWidth={0.9}>
            <animateTransform attributeName="transform" type="translate" values="0 -14; 0 24" dur="0.45s" fill="freeze" />
            <animate attributeName="opacity" values="1;0" dur="0.45s" fill="freeze" />
          </polygon>
        </g>
      )}

      {/* === TWIN-TIER STAINLESS-STEEL TEST TUBE RACK (shifted left, wide clearance from pipette dock) === */}
      <g pointerEvents="none">
        {/* Back struts */}
        <rect x={48} y={168} width={7} height={110} rx={2} fill="#64748B" />
        <rect x={313} y={168} width={7} height={110} rx={2} fill="#64748B" />
        {/* Lower stainless support plate */}
        <rect x={42} y={268} width={284} height={11} rx={4} fill="url(#enz-steel-grad)" stroke="#334155" strokeWidth={1.1} />
        {/* Middle stainless guide tier */}
        <rect x={44} y={166} width={280} height={8} rx={3} fill="url(#enz-steel-grad)" stroke="#334155" strokeWidth={1} />
      </g>

      {/* === EXACT MENISCUS-ALIGNED 0–60 mm MILLIMETER RULER (Catalase ONLY) === */}
      {isCatalase && (
        <g data-testid="catalase-foam-ruler" pointerEvents="none">
          <rect x={10} y={132} width={36} height={122} rx={4} fill="#FFFBEB" stroke="#B45309" strokeWidth={1.3} />
          {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map((mm) => {
            const y = meniscusZeroY - mm * pxPerMm;
            const isMajor = mm % 10 === 0;
            return (
              <g key={mm}>
                <line
                  x1={isMajor ? 33 : 39}
                  y1={y}
                  x2={46}
                  y2={y}
                  stroke="#713F12"
                  strokeWidth={isMajor ? 1.25 : 0.75}
                />
                {isMajor && (
                  <text
                    x={30}
                    y={y + 3}
                    textAnchor="end"
                    fontSize={7.5}
                    fontWeight={900}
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
          {/* Reference guide tick connecting 0 mm directly to liquid surface */}
          <line x1={46} y1={meniscusZeroY} x2={78} y2={meniscusZeroY} stroke="#0284C7" strokeWidth={1.1} strokeDasharray="3 2" opacity={0.85} />
          <text x={28} y={250} textAnchor="middle" fontSize={6.2} fontWeight={900} fill="#92400E" direction="ltr">
            mm O₂
          </text>
        </g>
      )}

      {/* === 3 TALL BOROSILICATE TEST TUBES (NO floating green corner dots!) === */}
      {tubeCoords.map((tc) => {
        const tubeState = state.tubes[tc.id];
        const contaminated = Boolean(tubeState.contaminated);
        const sig = computeAssayTubeSignal(
          preset,
          tc.id,
          extractionIntegrity,
          'none',
          {
            ppoInhibitor: state.ppoInhibitor,
            garlicCrushed: state.garlicCrushed,
            contaminated,
          }
        );
        const reacted = tubeState.reacted;
        const foamMm = getAssayFoamMm(sig, reacted, contaminated, tc.id);
        const foamPx = foamMm * pxPerMm;
        const isHovered = hoveredTarget === `tube-${tc.id}`;
        const isCueTube = Boolean(showCue && !isExam && nextCue?.target === `tube-${tc.id}`);

        let liquidFill = '#E0F2FE';
        let liquidOpacity = 0.42;
        if (reacted) {
          if (preset.assayType === 'lugol-shift') {
            liquidFill = sig > 0.5 ? '#FDE68A' : '#1E3A8A';
            liquidOpacity = sig > 0.5 ? 0.65 : 0.9;
          } else if (preset.assayType === 'benedict-shift') {
            liquidFill = sig > 0.55 ? '#B91C1C' : sig > 0.2 ? '#D97706' : '#0284C7';
            liquidOpacity = 0.9;
          } else if (preset.assayType === 'browning-slice') {
            liquidFill = sig > 0.55 ? '#78350F' : sig > 0.2 ? '#D97706' : '#FEF3C7';
            liquidOpacity = 0.88;
          } else if (preset.assayType === 'phenolphthalein-fade') {
            liquidFill = sig > 0.55 ? '#F8FAFC' : '#EC4899';
            liquidOpacity = sig > 0.55 ? 0.56 : 0.84;
          } else if (preset.assayType === 'citrus-stain-tiles') {
            liquidFill = sig > 0.6 ? '#10B981' : sig > 0.25 ? '#F59E0B' : '#CBD5E1';
            liquidOpacity = 0.78;
          } else if (preset.assayType === 'gelatin-liquefaction') {
            liquidFill = sig > 0.45 ? '#FDE68A' : '#F59E0B';
            liquidOpacity = 0.82;
          } else {
            liquidFill = tc.id === 'fresh' ? '#A7F3D0' : tc.id === 'boiled' ? '#FDE68A' : '#BAE6FD';
            liquidOpacity = 0.64;
          }
        } else if (tubeState.substrateAdded) {
          liquidFill = getAssayReagentTint('substrate', preset);
          liquidOpacity = 0.62;
        } else if (tubeState.enzymeAdded) {
          liquidFill = getAssayReagentTint(tc.id, preset);
          liquidOpacity = 0.62;
        }

        const hasAny = tubeState.substrateAdded || tubeState.enzymeAdded;
        // Meniscus aligns STRICTLY to meniscusZeroY (240) once both reagents are added; empty tubes show zero liquid!
        const liqTopY =
          tubeState.substrateAdded && tubeState.enzymeAdded
            ? meniscusZeroY
            : hasAny
              ? 258
              : tubeBottomY;
        const isGelSolid = preset.assayType === 'gelatin-liquefaction' && reacted && sig <= 0.35;
        const balloonInflated = preset.assayType === 'alliinase-crush-balloon' && reacted && sig < 0.25;
        const clipId = `enz-hero-clip-${tc.id}`;

        return (
          <g
            key={tc.id}
            data-testid={`enzyme-rack-tube-${tc.id}`}
            transform={`translate(${tc.cx}, 0) rotate(${isGelSolid ? 0 : preset.assayType === 'gelatin-liquefaction' && reacted ? 16 : 0} ${tc.cx} ${tubeBottomY - 18})`}
            pointerEvents="none"
          >
            <defs>
              <clipPath id={clipId}>
                <path d={`M ${-tubeW / 2 + 2} ${tubeTopY + 3} L ${tubeW / 2 - 2} ${tubeTopY + 3} L ${tubeW / 2 - 2} ${tubeBottomY - 24} Q ${tubeW / 2 - 2} ${tubeBottomY - 3} 0 ${tubeBottomY - 3} Q ${-tubeW / 2 + 2} ${tubeBottomY - 3} ${-tubeW / 2 + 2} ${tubeBottomY - 24} Z`} />
              </clipPath>
            </defs>

            {/* Hover / Training Cue Glow */}
            {(isHovered || isCueTube) && (
              <rect
                x={-tubeW / 2 - 7}
                y={tubeTopY - 10}
                width={tubeW + 14}
                height={tubeBottomY - tubeTopY + 14}
                rx={16}
                fill={isHovered ? 'rgba(14,165,233,0.12)' : 'none'}
                stroke="#0284C7"
                strokeWidth={2.4}
                strokeDasharray="5 3"
                className={isCueTube && !isHovered ? 'animate-pulse' : undefined}
              />
            )}

            {/* Alliinase CO2 balloon */}
            {preset.assayType === 'alliinase-crush-balloon' && reacted && (
              <ellipse
                cx={0}
                cy={balloonInflated ? tubeTopY - 24 : tubeTopY - 12}
                rx={balloonInflated ? 17 : 10}
                ry={balloonInflated ? 22 : 10}
                fill={balloonInflated ? '#38BDF8' : '#FCA5A5'}
                stroke={balloonInflated ? '#0369A1' : '#991B1B'}
                strokeWidth={1.3}
              />
            )}

            {/* Tube glass body & internal liquid/foam (crystal clear neutral when empty — ZERO phantom blue!) */}
            <g clipPath={`url(#${clipId})`}>
              <rect x={-tubeW / 2} y={tubeTopY} width={tubeW} height={tubeBottomY - tubeTopY} fill="#F8FAFC" fillOpacity={0.44} />

              {/* Subtle borosilicate volume graduations */}
              {[164, 190, 215, 240].map((gy) => (
                <line key={gy} x1={12} y1={gy} x2={22} y2={gy} stroke="#64748B" strokeWidth={0.8} opacity={0.45} />
              ))}

              {/* Liquid column (strictly hidden until reagent is actually dispensed!) */}
              {hasAny && (
                <>
                  <rect
                    x={-tubeW / 2}
                    y={liqTopY}
                    width={tubeW}
                    height={tubeBottomY - liqTopY + 4}
                    fill={liquidFill}
                    opacity={liquidOpacity}
                  />
                  <ellipse cx={0} cy={liqTopY} rx={tubeW / 2 - 2} ry={2.4} fill="#FFFFFF" opacity={0.55} />
                </>
              )}

              {/* DRAMATIC OPAQUE CREAMY-WHITE CATALASE O2 FOAM (measured from meniscusZeroY = 0 mm!) */}
              {isCatalase && foamPx > 0.5 && (
                <g>
                  <rect
                    x={-tubeW / 2}
                    y={liqTopY - foamPx}
                    width={tubeW}
                    height={foamPx + 2}
                    fill="url(#enz-foam-cream)"
                    stroke="#94A3B8"
                    strokeWidth={0.8}
                  />
                  {/* Wet-foam dome cap */}
                  <ellipse
                    cx={0}
                    cy={liqTopY - foamPx}
                    rx={tubeW / 2 - 1}
                    ry={Math.min(7, 2 + foamMm * 0.08)}
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth={0.8}
                  />
                  {/* Dense packed micro-bubbles */}
                  {foamMm >= 5 &&
                    Array.from({ length: Math.min(24, Math.max(4, Math.round(foamMm / 2.5))) }, (_, idx) => {
                      const bx = ((idx * 17) % 36) - 18;
                      const by = liqTopY - 4 - ((idx * 13) % Math.max(6, foamPx - 6));
                      const br = idx % 3 === 0 ? 3.2 : idx % 2 === 0 ? 2.1 : 1.5;
                      return (
                        <circle
                          key={idx}
                          cx={bx}
                          cy={by}
                          r={br}
                          fill="#FFFFFF"
                          stroke="#94A3B8"
                          strokeWidth={0.55}
                          opacity={0.95}
                        >
                          <animate
                            attributeName="cy"
                            values={`${by};${by - 2.5};${by}`}
                            dur={`${0.9 + (idx % 4) * 0.28}s`}
                            repeatCount="indefinite"
                          />
                        </circle>
                      );
                    })}
                </g>
              )}

              {/* Benedict brick-red Cu2O precipitate */}
              {preset.assayType === 'benedict-shift' && reacted && sig > 0.5 && (
                <ellipse cx={0} cy={tubeBottomY - 12} rx={18} ry={8} fill="#7F1D1D" opacity={0.94} />
              )}
              {/* PPO apple slice disc */}
              {preset.assayType === 'browning-slice' && (
                <circle cx={0} cy={tubeBottomY - 26} r={11} fill={reacted && sig > 0.4 ? '#92400E' : '#FEF3C7'} stroke="#78350F" strokeWidth={1.1} />
              )}
            </g>

            {/* LOX A234 absorbance vertical bar */}
            {preset.assayType === 'lox-a234-aroma' && (
              <g>
                <rect x={tubeW / 2 + 4} y={tubeTopY + 12} width={6} height={116} rx={3} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={0.8} />
                <rect
                  x={tubeW / 2 + 4.8}
                  y={tubeTopY + 126 - (reacted ? Math.max(8, Math.round(sig * 108)) : 6)}
                  width={4.4}
                  height={reacted ? Math.max(8, Math.round(sig * 108)) : 6}
                  rx={2.2}
                  fill="#7C3AED"
                />
              </g>
            )}

            {/* Training-only reading guide line on Catalase Fresh tube */}
            {isCatalase && reacted && tc.id === 'fresh' && !isExam && foamMm >= 5 && (
              <g>
                <line
                  x1={-tubeW / 2 - (tc.cx - 60)}
                  y1={liqTopY - foamPx}
                  x2={-tubeW / 2}
                  y2={liqTopY - foamPx}
                  stroke="#059669"
                  strokeWidth={1.3}
                  strokeDasharray="3 2"
                />
              </g>
            )}

            {/* Glass walls, rim & crisp vertical specular reflection */}
            <path
              d={`M ${-tubeW / 2} ${tubeTopY + 2} L ${tubeW / 2} ${tubeTopY + 2} L ${tubeW / 2} ${tubeBottomY - 24} Q ${tubeW / 2} ${tubeBottomY} 0 ${tubeBottomY} Q ${-tubeW / 2} ${tubeBottomY} ${-tubeW / 2} ${tubeBottomY - 24} Z`}
              fill="none"
              stroke="#334155"
              strokeWidth={1.9}
            />
            <rect x={-tubeW / 2 - 4} y={tubeTopY - 3} width={tubeW + 8} height={6} rx={3} fill="#F1F5F9" stroke="#334155" strokeWidth={1.2} />
            <line x1={-tubeW / 2 + 8} y1={tubeTopY + 12} x2={-tubeW / 2 + 8} y2={tubeBottomY - 28} stroke="#FFFFFF" strokeWidth={3} opacity={0.72} strokeLinecap="round" />

            {/* Clean label on slate bench + 2 non-overlapping mini-status pips (ركيزة + عينة) */}
            <text
              x={0}
              y={297}
              textAnchor="middle"
              fontSize={9.6}
              fontWeight={900}
              fill="#F8FAFC"
              direction={isAr ? 'rtl' : 'ltr'}
            >
              {isAr ? tc.ar : tc.en}
            </text>
            <g transform="translate(0, 315)">
              {/* Substrate pip (strict clear gap between dot and label in both AR RTL and EN LTR!) */}
              <circle
                cx={isAr ? -34 : -26}
                cy={0}
                r={3.2}
                fill={
                  tubeState.substrateAdded
                    ? isExam
                      ? '#94A3B8'
                      : '#38BDF8'
                    : '#475569'
                }
                stroke="#94A3B8"
                strokeWidth={0.8}
              />
              <text
                x={isAr ? -5 : -20}
                y={2.8}
                textAnchor={isAr ? 'end' : 'start'}
                fontSize={7.0}
                fontWeight={700}
                fill="#E2E8F0"
                direction="ltr"
              >
                {isAr ? 'ركيزة' : 'S'}
              </text>
              {/* Sample pip */}
              <circle
                cx={isAr ? 8 : 8}
                cy={0}
                r={3.2}
                fill={
                  tubeState.enzymeAdded
                    ? isExam
                      ? '#94A3B8'
                      : contaminated
                        ? '#FB7185'
                        : '#34D399'
                    : '#475569'
                }
                stroke="#94A3B8"
                strokeWidth={0.8}
              />
              <text
                x={isAr ? 34 : 14}
                y={2.8}
                textAnchor={isAr ? 'end' : 'start'}
                fontSize={7.0}
                fontWeight={700}
                fill="#E2E8F0"
                direction="ltr"
              >
                {isAr ? 'عينة' : 'E'}
              </text>
            </g>
          </g>
        );
      })}

      {/* Dispensed liquid stream / falling drops animation */}
      {dropAnim && (
        <g key={dropAnim.key} pointerEvents="none">
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={dropAnim.cx} cy={dropAnim.topY} r={2.8} fill={dropAnim.color} stroke="#475569" strokeWidth={0.4}>
              <animate
                attributeName="cy"
                values={`${dropAnim.topY};${dropAnim.bottomY}`}
                dur="0.42s"
                begin={`${i * 0.08}s`}
                fill="freeze"
              />
              <animate attributeName="opacity" values="1;0" dur="0.44s" begin={`${i * 0.08}s`} fill="freeze" />
            </circle>
          ))}
        </g>
      )}

      {/* Micropipette vertical docking cradle (clear of rack leg; label sits cleanly ABOVE plunger!) */}
      <g transform={`translate(${pipetteDock.x}, ${pipetteDock.y})`} pointerEvents="none">
        <text x={0} y={-60} textAnchor="middle" fontSize={7.6} fontWeight={900} fill="#334155" direction={isAr ? 'rtl' : 'ltr'}>
          {isAr ? 'ماصّة دقيقة' : 'Micropipette'}
        </text>
        <rect x={-20} y={-52} width={40} height={126} rx={10} fill="rgba(148,163,184,0.14)" stroke="#94A3B8" strokeWidth={1.1} strokeDasharray="4 3" />
      </g>

      {/* Training-only dashed guide arrow pointing from parked pipette to next step */}
      {showCue && !isExam && nextCue && !dragging && (
        <path
          ref={guideArrowRef}
          d={`M ${pipIdlePos.x - 10} ${pipIdlePos.y - 24} Q ${(pipIdlePos.x + nextCue.x) / 2} ${Math.min(pipIdlePos.y, nextCue.y) - 30} ${nextCue.x} ${nextCue.y}`}
          fill="none"
          stroke="#0284C7"
          strokeWidth={2.4}
          strokeDasharray="5 3"
          className="animate-pulse"
          pointerEvents="none"
        />
      )}

      {/* === HERO DRAGGABLE 100–1000 µL MICROPIPETTE (60fps ref+rAF transform, ZERO filter recompute!) === */}
      <g
        ref={pipetteGroupRef}
        data-testid="enzyme-pipette-drag"
        transform={`translate(${pipIdlePos.x}, ${pipIdlePos.y}) rotate(0)`}
        style={{ cursor: dragging ? 'grabbing' : 'grab', willChange: 'transform' }}
      >
        {/* Generous invisible mobile thumb hit area (>= 64×152 SVG units, touch-action: none always!) */}
        <rect
          x={-32}
          y={-64}
          width={64}
          height={152}
          rx={14}
          fill="transparent"
          style={{ touchAction: 'none' }}
          onPointerDown={handlePipetteDown}
        />

        {/* Plunger thumb cap (depresses on aspirate/dispense) */}
        <g transform={`translate(0, ${plungerPressed ? 7 : 0})`} pointerEvents="none">
          <rect x={-7.5} y={-52} width={15} height={7} rx={3} fill="#0284C7" stroke="#0C4A6E" strokeWidth={0.9} />
          <rect x={-3.5} y={-45} width={7} height={11} fill="#94A3B8" stroke="#334155" strokeWidth={0.7} />
        </g>

        {/* Ergonomic hook finger rest */}
        <path d="M 8 -34 Q 18 -34 18 -25 L 8 -23 Z" fill="#0F172A" pointerEvents="none" />

        {/* Contoured dark barrel body */}
        <path
          d="M -9 -34 L 9 -34 L 7.5 14 L -7.5 14 Z"
          fill="url(#enz-pipette-body)"
          stroke="#0F172A"
          strokeWidth={1}
          pointerEvents="none"
        />
        {/* Crisp digital volume window */}
        <rect x={-6} y={-24} width={12} height={22} rx={2} fill="#0F172A" stroke="#64748B" strokeWidth={0.8} pointerEvents="none" />
        <text x={0} y={-14} textAnchor="middle" fontSize={5.4} fontWeight={900} fontFamily="JetBrains Mono, monospace" fill="#38BDF8" direction="ltr" pointerEvents="none">
          1000
        </text>
        <text x={0} y={-6} textAnchor="middle" fontSize={4.8} fontWeight={700} fontFamily="JetBrains Mono, monospace" fill="#94A3B8" direction="ltr" pointerEvents="none">
          µL
        </text>

        {/* Brushed metal ejector collar & shaft cone */}
        <rect x={-6.5} y={14} width={13} height={20} rx={2} fill="#CBD5E1" stroke="#475569" strokeWidth={0.9} pointerEvents="none" />
        <polygon points="-5,34 5,34 2.4,50 -2.4,50" fill="#64748B" stroke="#1E293B" strokeWidth={0.8} pointerEvents="none" />

        {/* Attached translucent disposable tip + live liquid meniscus inside! */}
        {pipette.hasTip && (
          <g data-testid="enzyme-pipette-attached-tip" pointerEvents="none">
            <polygon
              points="-4.2,46 4.2,46 1.2,74 -1.2,74"
              fill={pipette.tipContaminated ? '#FECDD3' : '#E0F2FE'}
              fillOpacity={0.78}
              stroke={pipette.tipContaminated ? '#BE123C' : '#0284C7'}
              strokeWidth={1}
            />
            {pipette.loadedReagent && (
              <polygon
                points="-3.0,55 3.0,55 1.1,73 -1.1,73"
                fill={loadedTint}
                opacity={0.95}
              />
            )}
          </g>
        )}
      </g>
    </svg>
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
  const [pipette, setPipette] = useState<PipetteState>(() => createInitialPipetteState());
  const [roundSeed, setRoundSeed] = useState(1);
  const [presetGroup, setPresetGroup] = useState<PresetGroup>('core');
  const [modeBarCollapsed, setModeBarCollapsed] = useState(false);
  const [padOpen, setPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [showCue, setShowCue] = useState(false);
  const [bellPlotTab, setBellPlotTab] = useState<'temp' | 'ph'>('temp');
  const [estimateFeedback, setEstimateFeedback] = useState<{
    kmOk: boolean;
    vmaxOk: boolean;
    kmVal: number | null;
    vmaxVal: number | null;
  } | null>(null);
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
  const report = useMemo(() => buildEnzymeReport(state), [state]);
  const evaluation = report.evaluation;
  const assayRemainingPct = useMemo(() => computeMeasuredAssayRemainingPct(state), [state]);
  const [pipetteResetSignal, setPipetteResetSignal] = useState(0);
  const assayAdditions = useMemo(() => countAssayAdditions(state.tubes), [state.tubes]);
  const shuffledAppChoices = useMemo(
    () =>
      shuffleApplicationChoices(
        `${state.presetId}-${state.trainingStyle}-${roundSeed}-${state.mysteryCase?.key ?? 'std'}`
      ),
    [state.presetId, state.trainingStyle, roundSeed, state.mysteryCase?.key]
  );

  const handleResetAssayTubes = useCallback(() => {
    setPipette(createInitialPipetteState());
    setPipetteResetSignal((n) => n + 1);
    setState((prev) => ({
      ...prev,
      crossContaminated: false,
      tubes: {
        fresh: { substrateAdded: false, enzymeAdded: false, reacted: false, contaminated: false },
        boiled: { substrateAdded: false, enzymeAdded: false, reacted: false, contaminated: false },
        blank: { substrateAdded: false, enzymeAdded: false, reacted: false, contaminated: false },
      },
    }));
    showToast(isAr ? 'تم تفريغ الأنابيب وإعادة ضبط الماصّة.' : 'Tubes cleared and micropipette reset.');
  }, [isAr, showToast]);

  const switchTrainingStyle = useCallback(
    (style: EnzymeTrainingStyle) => {
      setSelectedHotspotId(null);
      setPipette(createInitialPipetteState());
      setRoundSeed((n) => n + 1);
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
    setPipette(createInitialPipetteState());
    setRoundSeed((n) => n + 1);
    setPresetGroup(ENZYME_PRESET_MAP[id].group);
    setState((prev) => createInitialEnzymeState(prev.labMode, prev.trainingStyle, id, null));
  }, []);

  const startNewRandomChallenge = useCallback(() => {
    setSelectedHotspotId(null);
    setPipette(createInitialPipetteState());
    setRoundSeed((n) => n + 1);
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
    if (!state.selectedAppId) {
      showToast(
        isAr
          ? 'اختر التطبيق التقاني الحيوي الأنسب قبل اعتماد التقرير!'
          : 'Please choose a biotechnological application before submitting!'
      );
      return;
    }
    setState((prev) => ({ ...prev, submitted: true, stage: 'report' }));
    onCompleted?.(evaluation.score, evaluation.passed);
    showToast(
      isAr
        ? `تم اعتماد التقرير! النتيجة: ${evaluation.score}%`
        : `Report submitted! Score: ${evaluation.score}%`
    );
  }, [evaluation.passed, evaluation.score, isAr, onCompleted, showToast, state.selectedAppId]);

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

  const remainingPct = Math.round(computeRemainingActivityPct(state));

  // Clear estimate feedback whenever preset or inhibitor changes
  useEffect(() => {
    setEstimateFeedback(null);
  }, [state.presetId, state.inhibitor]);

  const stageIndex = STAGES.findIndex((s) => s.id === state.stage) + 1;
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
      if (state.trainingStyle === 'mystery') {
        return isAr
          ? 'الهدف: اختبر المستخلص المجهول (U) عبر الأنابيب الثمانية ثم شخّص الإنزيم.'
          : 'Goal: Screen unknown extract (U) across all 8 tubes and run the heat test.';
      }
      if (assayAdditions >= 6) {
        return isAr
          ? '✓ اكتملت الإضافات الست! قارن قراءة الطازج مقابل المغلي والشاهد السالب ثم تابع.'
          : '✓ All 6 additions done! Compare Fresh vs. Boiled vs. Blank, then continue.';
      }
      if (!pipette.hasTip) {
        return isAr
          ? 'الهدف: اسحب الماصّة نحو صندوق الرؤوس لتركيب رأس نظيف.'
          : 'Goal: Drag the micropipette to the Tip Box to mount a clean tip.';
      }
      if (pipette.loadedReagent) {
        const loadedName =
          pipette.loadedReagent === 'substrate'
            ? preset.id === 'catalase'
              ? 'H₂O₂ 3%'
              : isAr
                ? 'الركيزة'
                : 'Substrate'
            : pipette.loadedReagent === 'fresh'
              ? isAr
                ? 'المستخلص الطازج'
                : 'Fresh extract'
              : pipette.loadedReagent === 'boiled'
                ? isAr
                  ? 'المستخلص المغلي'
                  : 'Boiled extract'
                : isAr
                  ? 'المنظّم السالب'
                  : 'Blank buffer';
        return renderChemBidi(
          isAr
            ? `الهدف: أفرغ ${loadedName} داخل الأنبوب المناسب.`
            : `Goal: Dispense ${loadedName} into the matching tube.`,
          isAr
        );
      }
      const nextSubTube = (['fresh', 'boiled', 'blank'] as const).find(
        (id) => !state.tubes[id].substrateAdded
      );
      const nextEnzTube = (['fresh', 'boiled', 'blank'] as const).find(
        (id) => !state.tubes[id].enzymeAdded
      );
      const needed: PipetteReagent = nextSubTube ? 'substrate' : nextEnzTube ?? 'fresh';
      if (pipette.dirtyFrom && pipette.dirtyFrom !== needed) {
        return isAr
          ? 'الهدف: تخلّص من الرأس المستعمل في السلة الحمراء لمنع التلوّث المتبادل.'
          : 'Goal: Eject the used tip into the red waste bin to prevent cross-contamination.';
      }
      const nextLabel =
        needed === 'substrate'
          ? preset.id === 'catalase'
            ? 'H₂O₂ 3%'
            : isAr
              ? 'زجاجة الركيزة'
              : 'Substrate bottle'
          : needed === 'fresh'
            ? isAr
              ? 'المستخلص الطازج'
              : 'Fresh extract'
            : needed === 'boiled'
              ? isAr
                ? 'المستخلص المغلي'
                : 'Boiled extract'
              : isAr
                ? 'المنظّم السالب'
                : 'Blank buffer';
      return renderChemBidi(
        isAr
          ? `الهدف: اسحب ${nextLabel} بالماصّة لإضافته للأنبوب.`
          : `Goal: Aspirate ${nextLabel} with the micropipette.`,
        isAr
      );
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
      ? state.submitted
        ? 'الهدف: راجع تشريح الأخطاء والحسابات أو ابدأ تحدّياً جديداً.'
        : 'الهدف: اختر التطبيق الحيوي الأنسب ثم اضغط اعتماد التقرير النهائي.'
      : state.submitted
        ? 'Goal: Review Error Autopsy and calculations or launch a new challenge.'
        : 'Goal: Choose the best biotechnological application and submit your report.';
  }, [assayAdditions, hideMysteryIdentity, isAr, isExam, pipette, preset, state]);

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
              {hideMysteryIdentity ? (
                isAr ? 'عيّنة مجهولة (U)' : 'Unknown (U)'
              ) : preset.headerShortBadge ? (
                isAr ? preset.headerShortBadge.ar : preset.headerShortBadge.en
              ) : (
                <>
                  <span>{preset.shortName[isAr ? 'ar' : 'en']}</span>
                  <span className="mx-1 opacity-60">·</span>
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                    {preset.ecNumber}
                  </span>
                </>
              )}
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
              <div className="relative">
                <div className="flex flex-nowrap overflow-x-auto items-center gap-1.5 pb-0.5 pe-4">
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
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 end-0 w-5 bg-gradient-to-l from-white to-transparent"
                />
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

      {/* ===================== SHARED DARK NAVY LAB INSTRUCTION BANNER ===================== */}
      <div className="px-2 sm:px-4 pt-2 max-w-5xl w-full mx-auto">
        <LabInstructionBanner
          mode={state.labMode}
          isAr={isAr}
          instruction={bannerInstruction}
          className="!bg-slate-900 !border-slate-800 !text-white rounded-2xl shadow-sm [&_p]:!text-white [&_p]:text-[12.5px] sm:[&_p]:text-[13.5px] [&_svg]:!text-sky-400 !static"
          rightSlot={
            <div className="flex items-center gap-1.5 shrink-0">
              {state.stage === 'assay' && state.trainingStyle !== 'mystery' ? (
                <span
                  data-testid="enzyme-assay-additions-pill"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-extrabold text-sky-300 whitespace-nowrap"
                >
                  <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
                    {`${assayAdditions}/6`}
                  </span>
                  <span>{isAr ? 'إضافات' : 'added'}</span>
                </span>
              ) : state.stage === 'report' ? (
                <span
                  data-testid="enzyme-report-status-pill"
                  className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-extrabold whitespace-nowrap ${
                    state.submitted
                      ? 'border-emerald-600/60 bg-emerald-900/60 text-emerald-200'
                      : 'border-amber-500/50 bg-amber-950/70 text-amber-200'
                  }`}
                >
                  {state.submitted
                    ? isAr
                      ? 'تم الاعتماد'
                      : 'Submitted'
                    : isAr
                      ? 'بانتظار الاعتماد'
                      : 'Pending'}
                </span>
              ) : (
                <span
                  dir="ltr"
                  className="inline-block [unicode-bidi:isolate] rounded-lg border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11.5px] font-black font-lab-mono text-sky-300 whitespace-nowrap"
                >
                  {`${stageIndex}/${STAGES.length}`}
                </span>
              )}

              {!isExam && (
                <button
                  type="button"
                  data-testid="lab-show-me-btn"
                  onClick={triggerShowCue}
                  className="h-8 px-2.5 rounded-xl border border-teal-500/40 bg-teal-600 hover:bg-teal-500 active:scale-95 text-white text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'أرني ؟' : 'Show Me ?'}</span>
                </button>
              )}
            </div>
          }
          tone={
            state.stage === 'assay'
              ? 'emerald'
              : state.stage === 'kinetics'
                ? 'purple'
                : 'sky'
          }
        />
      </div>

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
                <p className="text-[11.5px] font-semibold text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {hideMysteryIdentity ? (
                    isAr
                      ? 'اسحب الركيزة نحو الجيب التحفيزي وقارن أثر الحرارة وpH.'
                      : 'Drag the substrate into the pocket and compare heat/pH unfolding.'
                  ) : (
                    <>
                      <span
                        dir="ltr"
                        data-testid="enzyme-stage1-equation"
                        className="inline-block [unicode-bidi:isolate] whitespace-nowrap font-lab-mono font-bold text-slate-700"
                      >
                        {preset.equationLtr}
                      </span>
                      {preset.diagramVariant !== 'synergy_mixture' && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span
                            dir="ltr"
                            className="inline-block [unicode-bidi:isolate] whitespace-nowrap text-slate-600"
                          >
                            {preset.activeSiteResidues}
                          </span>
                        </>
                      )}
                    </>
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

            <EnzymeActiveSiteDiagram
              preset={preset}
              condition={state.structureCondition}
              substrateDocked={state.substrateDocked}
              isExam={isExam}
              hideMysteryIdentity={hideMysteryIdentity}
              isAr={isAr}
              selectedNodeId={selectedHotspotId}
              onSelectNode={(nodeId) => {
                setSelectedHotspotId(nodeId);
                if (nodeId) {
                  setState((prev) => ({
                    ...prev,
                    inspectedHotspots: prev.inspectedHotspots.includes(nodeId)
                      ? prev.inspectedHotspots
                      : [...prev.inspectedHotspots, nodeId],
                  }));
                }
              }}
              onDockChange={(docked) =>
                setState((prev) => ({ ...prev, substrateDocked: docked }))
              }
              showToast={showToast}
            />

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
              {state.trainingStyle === 'mystery' ? (
                <button
                  type="button"
                  onClick={startNewRandomChallenge}
                  className="h-8 px-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'عيّنة جديدة' : 'New Mystery'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="enzyme-reset-tubes-btn"
                  onClick={handleResetAssayTubes}
                  className="h-8 px-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-extrabold text-slate-700 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إعادة الأنابيب' : 'Reset Tubes'}</span>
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
                {/* Full-Width Hero Draggable Micropipette & 3-Tube Rack Bench */}
                <AssayTactileBenchSvg
                  preset={preset}
                  state={state}
                  pipette={pipette}
                  extractionIntegrity={extractionIntegrity}
                  isExam={isExam}
                  isAr={isAr}
                  showCue={showCue}
                  resetSignal={pipetteResetSignal}
                  onPipetteChange={setPipette}
                  onCrossContaminate={() => {
                    setState((prev) => ({ ...prev, crossContaminated: true }));
                    if (!isExam) {
                      showToast(
                        isAr
                          ? 'تحذير تلوّث متبادل! تخلّص من الرأس المستعمل في السلة الحمراء قبل تغيير الكاشف.'
                          : 'Cross-contamination warning! Eject dirty tip into the waste bin before switching reagents.'
                      );
                    }
                  }}
                  onDispense={(tubeId, reagent, contaminated) => {
                    setState((prev) => {
                      const cur = prev.tubes[tubeId];
                      const nextSub = cur.substrateAdded || reagent === 'substrate';
                      const nextEnz =
                        cur.enzymeAdded ||
                        (reagent !== 'substrate' &&
                          (reagent === tubeId || tubeId === 'blank'));
                      const nextContam = Boolean(cur.contaminated || contaminated);
                      return {
                        ...prev,
                        crossContaminated: prev.crossContaminated || contaminated,
                        tubes: {
                          ...prev.tubes,
                          [tubeId]: {
                            substrateAdded: nextSub,
                            enzymeAdded: nextEnz,
                            reacted: nextSub && nextEnz,
                            contaminated: nextContam,
                          },
                        },
                      };
                    });
                    if (reagent !== 'substrate' && reagent !== tubeId && tubeId !== 'blank' && !isExam) {
                      showToast(
                        isAr
                          ? 'ملاحظة: أضف المستخلص المطابق لهذا الأنبوب (طازج/مغلي/منظّم).'
                          : 'Tip: Match each tube with its own bottle (Fresh / Boiled / Buffer).'
                      );
                    }
                  }}
                  showToast={showToast}
                />

                {/* Compact 3-Tile Bottom Comparison Strip (neutral in Exam mode!) */}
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
                        contaminated: Boolean(tubeState.contaminated),
                      }
                    );
                    const readingLabel = !tubeState.reacted
                      ? tubeState.substrateAdded && !tubeState.enzymeAdded
                        ? isAr
                          ? 'أُضيفت الركيزة (1/2)'
                          : 'Substrate (1/2)'
                        : tubeState.enzymeAdded && !tubeState.substrateAdded
                          ? isAr
                            ? 'أُضيفت العينة (1/2)'
                            : 'Sample (1/2)'
                          : isAr
                            ? 'بانتظار الإضافة'
                            : 'Pending'
                      : preset.assayType === 'o2-foam'
                        ? `${getAssayFoamMm(sig, tubeState.reacted, Boolean(tubeState.contaminated), t.id)} mm O₂`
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

                    const tileTone = isExam
                      ? 'bg-slate-50 border-slate-200'
                      : !tubeState.reacted
                        ? 'bg-slate-50 border-slate-200'
                        : tubeState.contaminated
                          ? 'bg-rose-50 border-rose-300'
                          : t.id === 'fresh'
                            ? 'bg-emerald-50/80 border-emerald-200'
                            : t.id === 'boiled'
                              ? 'bg-amber-50/80 border-amber-200'
                              : 'bg-slate-100 border-slate-300';
                    return (
                      <div
                        key={t.id}
                        data-testid={`enzyme-assay-tile-${t.id}`}
                        className={`rounded-xl border px-2 py-1.5 text-center space-y-0.5 ${tileTone}`}
                      >
                        <div className="text-[11px] font-extrabold text-slate-800 flex items-center justify-center gap-1">
                          <span>{isAr ? t.ar : t.en}</span>
                          {!isExam && tubeState.reacted && !tubeState.contaminated && (
                            <span
                              className={`w-2 h-2 rounded-full inline-block ${
                                t.id === 'fresh'
                                  ? 'bg-emerald-500'
                                  : t.id === 'boiled'
                                    ? 'bg-amber-500'
                                    : 'bg-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          {!isExam && tubeState.contaminated && (
                            <span className="w-2 h-2 rounded-full inline-block bg-rose-500" aria-hidden="true" />
                          )}
                        </div>
                        <ChemText className="text-[10.5px] font-extrabold text-sky-900">
                          {readingLabel}
                        </ChemText>
                      </div>
                    );
                  })}
                </div>

                {/* Live Stage 3 Remaining Activity Pill (extract-accurate, NOT Stage 4 [S]=Km 50%!) */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <span>{isAr ? 'الفعالية المتبقية:' : 'Remaining Activity:'}</span>
                    <span
                      dir="ltr"
                      data-testid="enzyme-assay-remaining-pct"
                      className="font-lab-mono font-extrabold text-sky-800 [unicode-bidi:isolate]"
                    >
                      {assayRemainingPct === null ? '—' : `${assayRemainingPct}%`}
                    </span>
                    {assayRemainingPct === null && (
                      <span className="text-[10.5px] font-bold text-slate-500">
                        {isAr ? '(بانتظار المقايسة)' : '(pending assay)'}
                      </span>
                    )}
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

        {/* ---------- STAGE 5: FULL LABCRAFT REPORT, ERROR AUTOPSY & REALITY BRIDGE ---------- */}
        {state.stage === 'report' && (
          <section className="space-y-3">
            {/* Selection & Submission Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? '5. التقرير النهائي والفعالية النوعية والتطبيق الحيوي'
                    : '5. Final Report, Specific Activity & Application Match'}
                </h2>
                {!hideMysteryIdentity && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-extrabold text-slate-700">
                    <span>{isAr ? preset.shortName.ar : preset.shortName.en}</span>
                    <span className="text-slate-300">·</span>
                    <ChemText className="text-sky-800">{preset.ecNumber}</ChemText>
                  </span>
                )}
              </div>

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

              {/* Disambiguated & Shuffled Real-World Application Match (no default pre-selection!) */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="text-[11.5px] font-extrabold text-slate-800">
                    {isAr
                      ? 'اختر التطبيق التقاني الحيوي الأنسب لهذا الإنزيم:'
                      : 'Match this enzyme to its real-world biotechnological application:'}
                  </div>
                  {!state.selectedAppId && (
                    <span className="text-[10.5px] font-bold text-amber-700">
                      {isAr ? 'يلزم اختيار واحد قبل الاعتماد' : 'Select one before submitting'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5" data-testid="app-choices-grid">
                  {shuffledAppChoices.map((choice) => {
                    const selected = state.selectedAppId === choice.id;
                    const showVerdict = state.submitted && selected;
                    const isRight = choice.id === preset.application.id;
                    const btnCls = selected
                      ? isExam && !state.submitted
                        ? 'bg-slate-200 border-slate-500 text-slate-950 ring-1 ring-slate-400'
                        : showVerdict
                          ? isRight
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-400'
                            : 'bg-rose-50 border-rose-500 text-rose-950 ring-1 ring-rose-400'
                          : 'bg-sky-50 border-sky-500 text-sky-950 ring-1 ring-sky-400'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100';
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        data-testid={`app-choice-${choice.id}`}
                        onClick={() =>
                          setState((prev) => ({ ...prev, selectedAppId: choice.id }))
                        }
                        className={`text-start rounded-xl border px-2.5 py-2 text-[11px] font-bold cursor-pointer leading-snug transition-colors ${btnCls}`}
                      >
                        {isAr ? choice.title.ar : choice.title.en}
                      </button>
                    );
                  })}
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
                  className={`tactile-btn h-9 px-5 rounded-xl text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    state.selectedAppId
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-slate-400 hover:bg-slate-500'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {state.submitted
                      ? isAr
                        ? 'تحديث التقرير المعتمد'
                        : 'Update Submitted Report'
                      : isAr
                        ? 'اعتماد التقرير النهائي'
                        : 'Submit Final Report'}
                  </span>
                </button>
              </div>
            </div>

            {/* FULL REPORT & ERROR AUTOPSY (Strictly hidden before submit in Exam Mode!) */}
            {(!isExam || state.submitted) && (
              <div data-testid="enzyme-full-report" className="space-y-3">
                {/* 1. Outcome Hero Card */}
                {(() => {
                  const pct = report.evaluation.score;
                  const passed = report.evaluation.passed;
                  const r = 30;
                  const circ = 2 * Math.PI * r;
                  const dashOffset = circ * (1 - pct / 100);
                  return (
                    <div
                      className={`rounded-2xl border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs ${
                        passed
                          ? 'border-emerald-300 bg-gradient-to-l from-emerald-50 via-white to-sky-50'
                          : 'border-amber-300 bg-gradient-to-l from-amber-50 via-white to-rose-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-[72px] h-[72px] shrink-0">
                          <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                            <circle cx={36} cy={36} r={r} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={6} />
                            <circle
                              cx={36}
                              cy={36}
                              r={r}
                              fill="none"
                              stroke={passed ? '#059669' : '#D97706'}
                              strokeWidth={6}
                              strokeLinecap="round"
                              strokeDasharray={circ}
                              strokeDashoffset={dashOffset}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span
                              dir="ltr"
                              data-testid="enzyme-report-score"
                              className={`font-lab-mono text-base font-black [unicode-bidi:isolate] ${
                                passed ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {`${pct}%`}
                            </span>
                          </div>
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-white ${
                                passed ? 'bg-emerald-600' : 'bg-amber-600'
                              }`}
                            >
                              <Award className="w-3.5 h-3.5" aria-hidden="true" />
                              {passed
                                ? isAr
                                  ? 'اجتياز متميّز'
                                  : 'Passed'
                                : isAr
                                  ? 'يحتاج مراجعة'
                                  : 'Needs Review'}
                            </span>
                            <span
                              dir="ltr"
                              className="inline-flex items-center rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-800 [unicode-bidi:isolate]"
                            >
                              {`+${report.xpEarned} XP`}
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                            {isAr ? preset.name.ar : preset.name.en}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <ChemText className="font-bold text-slate-800">{preset.ecNumber}</ChemText>
                            <span>·</span>
                            <span>{isAr ? preset.source.ar : preset.source.en}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-center">
                          <div className="text-[9.5px] font-bold text-slate-500">
                            {isAr ? 'الفعالية المتبقية' : 'Remaining'}
                          </div>
                          <span
                            dir="ltr"
                            data-testid="enzyme-report-remaining-pct"
                            className="font-lab-mono text-sm font-black text-emerald-700 [unicode-bidi:isolate]"
                          >
                            {`${report.calculations.remainingActivityPct}%`}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Per-Stage Score Breakdown Grid (Compact 2-Column Tiles) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-sky-600" aria-hidden="true" />
                      <span>{isAr ? 'تفصيل الدرجات حسب المراحل' : 'Score Breakdown by Stage'}</span>
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {report.stageScores.map((st) => {
                      const ratio = st.max > 0 ? Math.min(100, Math.round((st.earned / st.max) * 100)) : 100;
                      const good = ratio >= 80;
                      const mid = ratio >= 50 && ratio < 80;
                      return (
                        <div
                          key={st.id}
                          data-testid={`report-stage-${st.id}`}
                          className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-slate-900 truncate">
                              {isAr ? st.title.ar : st.title.en}
                            </span>
                            <span
                              dir="ltr"
                              className={`font-lab-mono text-[11px] font-black shrink-0 [unicode-bidi:isolate] ${
                                !st.applicable
                                  ? 'text-slate-400'
                                  : good
                                    ? 'text-emerald-700'
                                    : mid
                                      ? 'text-amber-700'
                                      : 'text-rose-700'
                              }`}
                            >
                              {st.applicable ? `${st.earned}/${st.max}` : isAr ? '—' : 'N/A'}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                !st.applicable
                                  ? 'bg-slate-300'
                                  : good
                                    ? 'bg-emerald-500'
                                    : mid
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                              }`}
                              style={{ width: `${st.applicable ? ratio : 100}%` }}
                            />
                          </div>
                          <p className="text-[10.5px] font-semibold text-slate-600 leading-snug">
                            {renderChemBidi(isAr ? st.detail.ar : st.detail.en, isAr)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Full Error Autopsy Panel (تشريح الأخطاء وما أتقنته) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-3 shadow-xs">
                  <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    <span>
                      {isAr ? 'تشريح الأخطاء وما أتقنته' : 'Error Autopsy & Verified Strengths'}
                    </span>
                  </h3>

                  {report.mistakes.length > 0 && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 space-y-2" data-testid="report-mistakes">
                      <div className="text-[11px] font-extrabold text-rose-900 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                        <span>
                          {isAr
                            ? `ملاحظات وأخطاء مرصودة (${report.mistakes.length})`
                            : `Observed Errors & Warnings (${report.mistakes.length})`}
                        </span>
                      </div>
                      <ul className="space-y-2">
                        {report.mistakes.map((m) => (
                          <li
                            key={m.code}
                            className={`rounded-lg border p-2 text-[11px] space-y-0.5 ${
                              m.severity === 'warning'
                                ? 'bg-amber-50 border-amber-200 text-amber-950'
                                : 'bg-white border-rose-200 text-rose-950'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 font-extrabold">
                              <span>{isAr ? m.title.ar : m.title.en}</span>
                              {m.deduction ? (
                                <ChemText className="text-rose-700 font-lab-mono shrink-0">{`-${m.deduction}`}</ChemText>
                              ) : (
                                <span className="text-[10px] font-bold text-amber-700 shrink-0">
                                  {isAr ? 'تنبيه' : 'Note'}
                                </span>
                              )}
                            </div>
                            <p className="font-semibold opacity-90 leading-snug">
                              {renderChemBidi(isAr ? m.detail.ar : m.detail.en, isAr)}
                            </p>
                            {m.fix && (
                              <p className="text-[10.5px] font-bold text-slate-700 leading-snug pt-0.5">
                                {isAr ? 'التصحيح: ' : 'Fix: '}
                                {renderChemBidi(isAr ? m.fix.ar : m.fix.en, isAr)}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 space-y-1.5" data-testid="report-strengths">
                    <div className="text-[11px] font-extrabold text-emerald-900 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>
                        {report.mistakes.length === 0
                          ? isAr
                            ? 'قائمة التحقّق المكتملة — لماذا استحققت الدرجة الكاملة:'
                            : 'Verified Technique Checklist:'
                          : isAr
                            ? 'نقاط القوة التي أتقنتها:'
                            : 'Verified Strengths:'}
                      </span>
                    </div>
                    <ul className="space-y-1.5">
                      {(report.strengths.length > 0
                        ? report.strengths
                        : [
                            {
                              code: 'started',
                              title: { ar: 'إكمال التجربة والوصول للتقرير', en: 'Completed Workflow' },
                              detail: {
                                ar: 'راجع الأخطاء أعلاه وأعد المحاولة لتثبيت المهارات المخبرية.',
                                en: 'Review the items above and retry to lock in lab technique.',
                              },
                            },
                          ]
                      ).map((sItem) => (
                        <li key={sItem.code} className="text-[11px] leading-snug flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <span className="font-extrabold text-emerald-950">
                              {isAr ? sItem.title.ar : sItem.title.en}:{' '}
                            </span>
                            <span className="font-semibold text-emerald-900/90">
                              {renderChemBidi(isAr ? sItem.detail.ar : sItem.detail.en, isAr)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 4. Transparent Enzymatic Calculation & Comparison Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-2.5 shadow-xs">
                  <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'الحسابات الإنزيمية التفصيلية وخطوات الاشتقاق'
                        : 'Transparent Enzymatic Calculation Steps'}
                    </span>
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        label: isAr ? 'الفعالية (v)' : 'Activity (v)',
                        val: `${report.calculations.activityUml.toFixed(1)} U/mL`,
                        cls: 'text-sky-700',
                      },
                      {
                        label: isAr ? 'تركيز البروتين' : 'Protein Conc',
                        val: `${report.calculations.proteinConcMgMl.toFixed(1)} mg/mL`,
                        cls: 'text-slate-800',
                      },
                      {
                        label: isAr ? 'الفعالية النوعية' : 'Specific Activity',
                        val: `${report.calculations.specificActivityUmg.toFixed(1)} U/mg`,
                        cls: 'text-indigo-700',
                      },
                      {
                        label: isAr ? 'الفعالية المتبقية' : 'Remaining Activity',
                        val: `${report.calculations.remainingActivityPct}%`,
                        cls: 'text-emerald-700',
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

                  {/* Step-by-step derivation block (strict LTR isolated formulas!) */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2.5 space-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-1.5">
                      <span className="font-bold text-slate-600">
                        {isAr ? 'مقارنة أنابيب المقايسة:' : 'Assay Tube Comparison:'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-extrabold">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                          {isAr ? 'طازج: ' : 'Fresh: '}
                          <ChemText>{report.calculations.freshReadout}</ChemText>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          {isAr ? 'مغلي: ' : 'Boiled: '}
                          <ChemText>{report.calculations.boiledReadout}</ChemText>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                          {isAr ? 'شاهد: ' : 'Blank: '}
                          <ChemText>{report.calculations.blankReadout}</ChemText>
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 font-lab-mono text-[11px] font-bold text-slate-800" dir="ltr">
                      <div className="[unicode-bidi:isolate]">
                        {`DF = ${report.calculations.dilutionFactor}×   ·   V_enz = ${report.calculations.enzymeVolMl.toFixed(2)} mL   ·   [S] = ${report.calculations.substrateConcMm.toFixed(1)} mM (Km = ${report.calculations.kmAppMm.toFixed(1)} mM)`}
                      </div>
                      <div className="[unicode-bidi:isolate]">
                        {`Activity (U/mL) = (${report.calculations.umolPerMinRaw.toFixed(2)} µmol/min ÷ ${report.calculations.enzymeVolMl.toFixed(2)} mL) × ${report.calculations.dilutionFactor} = ${report.calculations.activityUml.toFixed(1)} U/mL`}
                      </div>
                      <div className="[unicode-bidi:isolate] text-indigo-800">
                        {`Specific Activity (U/mg) = ${report.calculations.activityUml.toFixed(1)} U/mL ÷ ${report.calculations.proteinConcMgMl.toFixed(1)} mg/mL = ${report.calculations.specificActivityUmg.toFixed(1)} U/mg`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Compact Enzyme Scientific Reference Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-2 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Beaker className="w-4 h-4 text-sky-600" aria-hidden="true" />
                      <span>{isAr ? 'البطاقة المرجعية للإنزيم' : 'Enzyme Scientific Reference Card'}</span>
                    </h3>
                    <ChemText className="text-[10.5px] font-extrabold text-slate-600">
                      {preset.ecNumber}
                    </ChemText>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                      <span className="font-bold text-slate-500 block">{isAr ? 'المصدر الحيوي' : 'Source'}</span>
                      <span className="font-extrabold text-slate-900">{isAr ? preset.source.ar : preset.source.en}</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                      <span className="font-bold text-slate-500 block">{isAr ? 'الموقع الفعّال / المرافق' : 'Active Site / Cofactor'}</span>
                      <ChemText className="font-extrabold text-slate-900">{preset.activeSiteResidues}</ChemText>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2 sm:col-span-2">
                      <span className="font-bold text-slate-500 block">{isAr ? 'معادلة التفاعل' : 'Reaction Equation'}</span>
                      <ChemText className="font-extrabold text-sky-900">{preset.reactionEquation}</ChemText>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                      <span className="font-bold text-slate-500 block">{isAr ? 'المدى الأمثل للحرارة و pH' : 'Indicative Optimum T & pH'}</span>
                      <ChemText className="font-extrabold text-slate-900">
                        {`${preset.optTempRangeLabel}  ·  ${preset.optPhRangeLabel}`}
                      </ChemText>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                      <span className="font-bold text-slate-500 block">{isAr ? 'الأثر الواقعي' : 'Real-World Application'}</span>
                      <span className="font-semibold text-slate-800 leading-snug">
                        {isAr ? preset.application.summary.ar : preset.application.summary.en}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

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

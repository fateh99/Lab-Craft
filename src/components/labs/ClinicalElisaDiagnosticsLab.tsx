import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import {
  CLINICAL_DECISION_OPTIONS,
  LAB_VERDICT_OPTIONS,
  TRAINING_CASE_IDS,
  VACUTAINER_ORDER,
  VACUTAINER_TUBES,
  getMolecularCase,
  selectExamCaseId,
  type MolecularCaseId,
  type VacutainerTubeType,
} from '../../data/molecularCases';
import {
  ELISA_QC_NC_MAX_OD,
  ELISA_QC_PC_MIN_OD,
  REQUIRED_INVERSIONS,
  REQUIRED_WASH_PASSES,
  applyDispenseToWell,
  areSamplesLoaded,
  computeElisaOdReadings,
  createInitialClinicalElisaState,
  evaluateClinicalElisa,
  getElisaAssayPhase,
  getSerumQualityStatus,
  isConjugateComplete,
  isStopComplete,
  isTmbComplete,
  isWash1Complete,
  isWash2Complete,
  type ClinicalElisaSceneId,
  type ClinicalElisaState,
  type ElisaWellId,
  type PipetteTipState,
} from '../../engine/clinicalElisaEngine';
import type { LocalizedText } from '../../types/lab';
import { toLabMode, toLabRunMode, type LabMode } from '../../types/labDiagnostics';
import type { CalcContextValue } from '../../engine/labCalculator';
import { labAudio } from '../../utils/audio';
import { getSvgPoint } from '../chem/chemEngine';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { LabCalculatorDrawer } from '../common/LabCalculatorDrawer';
import { LabModeToggle } from '../common/LabModeToggle';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  AlcoholSwabSVG,
  ButterflyNeedleSVG,
  ElisaReaderSVG,
  ElisaRealityBridgeCard,
  ElisaStripPlateSVG,
  ElisaWashCombSVG,
  EmptyDashedSlotSVG,
  MicropipetteSVG,
  MiniCentrifugeSVG,
  PhlebotomyArmSVG,
  SterileGauzeSVG,
  TipBoxSVG,
  TourniquetBandSVG,
  VacutainerTubeSVG,
  WasteBinSVG,
  getPhysicalDragStyle,
} from '../molecular/MolecularPrimitives';

export interface ElisaJourneyRoomSummary {
  score: number;
  passed: boolean;
  tubeUsed: 'yellow-sst' | 'green-heparin' | 'purple-edta';
  odBlank: number;
  odNc: number;
  odPc: number;
  odPtMean: number;
  scoRatio: number;
  verdict: ClinicalElisaState['labVerdictChoice'];
  clinicalDecision: ClinicalElisaState['clinicalActionChoice'];
  errors: string[];
}

export interface ClinicalElisaDiagnosticsLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  /** Optional seamless integration props for FullPatientJourneyLab (Batch 4B) */
  journeyMode?: boolean;
  injectedTubeState?: {
    tubeType: 'yellow-sst' | 'green-heparin' | 'purple-edta';
    hemolyzed: boolean;
    clsiOrderOk: boolean;
  };
  fixedCaseId?: MolecularCaseId;
  hideStandalonePhlebotomy?: boolean;
  onJourneyRoomComplete?: (summary: ElisaJourneyRoomSummary) => void;
}

type DragItem =
  | 'tourniquet'
  | 'tourniquet-remove'
  | 'alcohol'
  | 'tube-sst-yellow'
  | 'tube-heparin-green'
  | 'tube-edta-purple'
  | 'needle'
  | 'needle-remove'
  | 'gauze'
  | 'filled-tube-mix'
  | 'scene2-sample'
  | 'scene2-balance'
  | 'scene2-lid'
  | 'pipette'
  | 'wash-comb'
  | 'elisa-plate';

interface ReagentBottleSpec {
  id: Exclude<PipetteTipState, 'none' | 'clean'>;
  x: number;
  y: number;
  label: string;
  color: string;
  textColor: string;
}

const REAGENT_BOTTLES: readonly ReagentBottleSpec[] = [
  { id: 'nc', x: 24, y: 246, label: 'NC', color: '#E2E8F0', textColor: '#0F172A' },
  { id: 'pc', x: 86, y: 246, label: 'PC', color: '#F59E0B', textColor: '#FFFFFF' },
  { id: 'patient', x: 148, y: 246, label: 'PT', color: '#FDE047', textColor: '#0F172A' },
  { id: 'conjugate', x: 210, y: 246, label: 'HRP', color: '#FB923C', textColor: '#FFFFFF' },
  { id: 'tmb', x: 272, y: 246, label: 'TMB', color: '#2563EB', textColor: '#FFFFFF' },
  { id: 'stop', x: 334, y: 246, label: 'H₂SO₄', color: '#0F172A', textColor: '#FFFFFF' },
];

const SCENE_TABS: Array<{ id: ClinicalElisaSceneId; num: number; title: LocalizedText }> = [
  { id: 'scene1', num: 1, title: { ar: 'السحب', en: 'Draw' } },
  { id: 'scene2', num: 2, title: { ar: 'الطرد', en: 'Spin' } },
  { id: 'scene3', num: 3, title: { ar: 'ELISA', en: 'ELISA' } },
  { id: 'scene4', num: 4, title: { ar: 'القرار', en: 'Report' } },
];

const WELL_CENTERS: Record<ElisaWellId, { x: number; y: number }> = {
  blank: { x: 82, y: 174 },
  nc: { x: 146, y: 174 },
  pc: { x: 210, y: 174 },
  pt1: { x: 274, y: 174 },
  pt2: { x: 338, y: 174 },
};

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export const ClinicalElisaDiagnosticsLab: React.FC<ClinicalElisaDiagnosticsLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  journeyMode = false,
  injectedTubeState,
  fixedCaseId,
  hideStandalonePhlebotomy = false,
  onJourneyRoomComplete,
}) => {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();

  const initialMode: LabMode = diagCtx ? toLabMode(diagCtx.mode) : 'training';
  const [localMode, setLocalMode] = useState<LabMode>(initialMode);
  const mode: LabMode = diagCtx ? toLabMode(diagCtx.mode) : localMode;

  const mapTube = (t: 'yellow-sst' | 'green-heparin' | 'purple-edta'): VacutainerTubeType =>
    t === 'green-heparin' ? 'heparin-green' : t === 'purple-edta' ? 'edta-purple' : 'sst-yellow';

  const makeInitialElisa = useCallback(
    (targetMode: LabMode, targetCase: MolecularCaseId): ClinicalElisaState => {
      const base = createInitialClinicalElisaState(targetMode, targetCase);
      if (hideStandalonePhlebotomy && injectedTubeState) {
        return {
          ...base,
          scene: 'scene2',
          barcodeVerified: true,
          tourniquetApplied: true,
          tourniquetRemoved: true,
          alcoholWiped: true,
          needleInserted: true,
          needleRemoved: true,
          gauzeApplied: true,
          selectedTube: mapTube(injectedTubeState.tubeType),
          tubeFillPct: 100,
          inversionCount: 5,
          hemolyzed: injectedTubeState.hemolyzed,
        };
      }
      return base;
    },
    [hideStandalonePhlebotomy, injectedTubeState]
  );

  const [state, setState] = useState<ClinicalElisaState>(() => {
    const startCase: MolecularCaseId =
      fixedCaseId ?? (initialMode === 'exam' ? selectExamCaseId() : 'down-tsh');
    return makeInitialElisa(initialMode, startCase);
  });

  // Sync mode switches cleanly (skip random reset in journeyMode)
  useEffect(() => {
    if (journeyMode) return;
    setState((prev) => {
      if (prev.mode === mode) return prev;
      const nextCase: MolecularCaseId =
        fixedCaseId ?? (mode === 'exam' ? selectExamCaseId() : TRAINING_CASE_IDS[0]);
      return makeInitialElisa(mode, nextCase);
    });
  }, [mode, journeyMode, fixedCaseId, makeInitialElisa]);

  const caseData = useMemo(() => getMolecularCase(state.caseId), [state.caseId]);
  const assayPhase = useMemo(() => getElisaAssayPhase(state), [state]);
  const serumStatus = useMemo(() => getSerumQualityStatus(state), [state]);
  const evaluation = useMemo(() => evaluateClinicalElisa(state), [state]);

  // Dragging & animation refs
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<DragItem | null>(null);
  const [dragPt, setDragPt] = useState<{ x: number; y: number } | null>(null);
  const [needleOffset, setNeedleOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [flipAngle, setFlipAngle] = useState<0 | 180>(0);
  const [pipettePos, setPipettePos] = useState<{ x: number; y: number }>({ x: 354, y: 378 });
  const [washPos, setWashPos] = useState<{ x: number; y: number }>({ x: 154, y: 80 });
  const [toast, setToast] = useState<string | null>(null);
  const [showMeTrigger, setShowMeTrigger] = useState(0);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState<CalcContextValue[]>([]);

  // Shake / inversion velocity tracking (smooth vertical 0°↔180° flip)
  const mixLastYRef = useRef<number | null>(null);
  const mixDirRef = useRef<1 | -1 | 0>(0);
  const mixLastTimeRef = useRef<number>(0);
  const mixDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const mixMovedRef = useRef(false);
  const washPassedPlateRef = useRef(false);
  const completionFiredRef = useRef(false);

  const triggerGentleFlip = useCallback(() => {
    setFlipAngle((prev) => (prev === 0 ? 180 : 0));
    setState((prev) => {
      if (prev.inversionCount >= REQUIRED_INVERSIONS) return prev;
      const nextCount = Math.min(REQUIRED_INVERSIONS, prev.inversionCount + 1);
      if (nextCount >= REQUIRED_INVERSIONS) {
        window.setTimeout(() => setFlipAngle(0), 260);
      }
      return {
        ...prev,
        inversionCount: nextCount,
      };
    });
    labAudio.playClick();
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Tourniquet >60s live timer
  useEffect(() => {
    if (
      state.scene !== 'scene1' ||
      !state.tourniquetApplied ||
      state.tourniquetRemoved
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setState((prev) => {
        if (!prev.tourniquetApplied || prev.tourniquetRemoved) return prev;
        const nextSec = prev.tourniquetSeconds + 1;
        return {
          ...prev,
          tourniquetSeconds: nextSec,
          tourniquetExceeded60s: nextSec > 60 ? true : prev.tourniquetExceeded60s,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.scene, state.tourniquetApplied, state.tourniquetRemoved]);

  // rAF: Tube blood filling after needle insertion
  useEffect(() => {
    if (!state.needleInserted || !state.selectedTube || state.tubeFillPct >= 100) {
      return;
    }
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        if (prev.tubeFillPct >= 100) {
          done = true;
          return prev;
        }
        const next = Math.min(100, prev.tubeFillPct + dt * 42);
        if (next >= 100) done = true;
        return { ...prev, tubeFillPct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.needleInserted, state.selectedTube, state.tubeFillPct >= 100]);

  // rAF: Scene 2 Clotting timer (~2.5s)
  useEffect(() => {
    if (!state.tubeOnClotRack || state.clotProgressPct >= 100) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        const next = Math.min(100, prev.clotProgressPct + dt * 44);
        if (next >= 100) done = true;
        return { ...prev, clotProgressPct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.tubeOnClotRack, state.clotProgressPct >= 100]);

  // rAF: Scene 2 Centrifuge spin (~2.8s)
  useEffect(() => {
    if (!state.centrifugeRunning || state.centrifugeProgressPct >= 100) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        const next = Math.min(100, prev.centrifugeProgressPct + dt * 38);
        if (next >= 100) {
          done = true;
          labAudio.playSuccess();
          return {
            ...prev,
            centrifugeProgressPct: 100,
            centrifugeRunning: false,
            serumSeparated: true,
          };
        }
        return { ...prev, centrifugeProgressPct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.centrifugeRunning, state.centrifugeProgressPct >= 100]);

  // rAF: Scene 3 Incubator 37 °C rounds (~2.5s)
  useEffect(() => {
    if (!state.plateInIncubator) return;
    const isRound1 = !state.incubation1Done;
    const isRound2 = state.incubation1Done && !state.incubation2Done;
    if (!isRound1 && !isRound2) return;

    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        if (isRound1) {
          const next = Math.min(100, prev.incubation1Pct + dt * 42);
          if (next >= 100) {
            done = true;
            labAudio.playSuccess();
            return {
              ...prev,
              incubation1Pct: 100,
              incubation1Done: true,
              plateInIncubator: false,
            };
          }
          return { ...prev, incubation1Pct: next };
        }
        const next = Math.min(100, prev.incubation2Pct + dt * 42);
        if (next >= 100) {
          done = true;
          labAudio.playSuccess();
          return {
            ...prev,
            incubation2Pct: 100,
            incubation2Done: true,
            plateInIncubator: false,
          };
        }
        return { ...prev, incubation2Pct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.plateInIncubator, state.incubation1Done, state.incubation2Done]);

  const handleModeChange = useCallback(
    (nextMode: LabMode) => {
      setLocalMode(nextMode);
      diagCtx?.setMode(toLabRunMode(nextMode));
      const nextCase: MolecularCaseId =
        nextMode === 'exam' ? selectExamCaseId() : TRAINING_CASE_IDS[0];
      completionFiredRef.current = false;
      setState(createInitialClinicalElisaState(nextMode, nextCase));
      setNeedleOffset({ x: 0, y: 0 });
      setFlipAngle(0);
      setPipettePos({ x: 354, y: 378 });
      setWashPos({ x: 154, y: 80 });
    },
    [diagCtx]
  );

  const handleReset = useCallback(() => {
    labAudio.playClick();
    completionFiredRef.current = false;
    const nextCase: MolecularCaseId =
      mode === 'exam' ? selectExamCaseId() : state.caseId;
    setState(createInitialClinicalElisaState(mode, nextCase));
    setNeedleOffset({ x: 0, y: 0 });
    setFlipAngle(0);
    setPipettePos({ x: 354, y: 378 });
    setWashPos({ x: 154, y: 80 });
  }, [mode, state.caseId]);

  const handleCaseSelect = useCallback(
    (nextId: MolecularCaseId) => {
      if (mode === 'exam') return;
      labAudio.playClick();
      completionFiredRef.current = false;
      setState(createInitialClinicalElisaState('training', nextId));
      setNeedleOffset({ x: 0, y: 0 });
      setFlipAngle(0);
      setPipettePos({ x: 354, y: 378 });
      setWashPos({ x: 154, y: 80 });
    },
    [mode]
  );

  // Trigger final Plate Reading when dropped into Reader
  const performPlateRead = useCallback(() => {
    setState((prev) => {
      const stopDone = isStopComplete(prev);
      const od = computeElisaOdReadings({
        ...prev,
        skippedStopSolution: !stopDone,
      });
      labAudio.playSuccess();
      return {
        ...prev,
        plateInReader: true,
        readComplete: true,
        skippedStopSolution: !stopDone,
        measuredOd: od,
        scene: 'scene4',
      };
    });
  }, []);

  // Compute current step instruction & Training-only GhostDragCue
  const stepGuidance = useMemo<{
    instruction: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    label?: string;
    stepKey: string;
  } | null>(() => {
    if (state.scene === 'scene1') {
      if (!state.barcodeVerified) {
        return {
          stepKey: 's1-barcode',
          instruction: isAr ? 'انقر شريط الهوية للتحقق من المريض' : 'Tap patient wristband barcode to verify ID',
          from: { x: 346, y: 44 },
          to: { x: 346, y: 44 },
          actionType: 'tap',
          label: isAr ? 'تأكيد الهوية' : 'Verify ID',
        };
      }
      if (!state.tourniquetApplied) {
        return {
          stepKey: 's1-tourniquet',
          instruction: isAr ? 'اسحب الرباط الضاغط فوق موقع المرفق' : 'Drag tourniquet onto upper forearm',
          from: { x: 64, y: 348 },
          to: { x: 122, y: 185 },
          actionType: 'drag',
          label: isAr ? 'رباط ضاغط' : 'Tourniquet',
        };
      }
      if (!state.alcoholWiped) {
        return {
          stepKey: 's1-alcohol',
          instruction: isAr ? 'اسحب مسحة الكحول 70% لتطهير الوريد' : 'Wipe median cubital vein with alcohol swab',
          from: { x: 160, y: 348 },
          to: { x: 224, y: 188 },
          actionType: 'swirl',
          label: isAr ? 'مسحة كحول' : 'Alcohol',
        };
      }
      if (!state.selectedTube) {
        return {
          stepKey: 's1-tube',
          instruction: isAr
            ? mode === 'training'
              ? 'اسحب الأنبوب الأصفر SST لمنفذ السحب'
              : 'اسحب الأنبوب المناسب لتحليل ELISA'
            : mode === 'training'
              ? 'Drag yellow SST tube into draw dock'
              : 'Drag the appropriate ELISA blood tube',
          from: { x: 64, y: 432 },
          to: { x: 319, y: 274 },
          actionType: 'drag',
          label: mode === 'training' ? 'SST' : undefined,
        };
      }
      if (!state.needleInserted) {
        return {
          stepKey: 's1-needle',
          instruction: isAr ? 'اسحب الإبرة نحو الوريد لسحب الدم' : 'Drag Vacutainer needle into vein',
          from: { x: 256, y: 348 },
          to: { x: 224, y: 188 },
          actionType: 'drag',
          label: isAr ? 'الإبرة' : 'Needle',
        };
      }
      if (state.tubeFillPct < 100) {
        return {
          stepKey: 's1-fill',
          instruction: isAr ? 'يتدفق الدم الوريدي — انتظر الامتلاء' : 'Venous blood filling — hold steady',
          from: { x: 319, y: 274 },
          to: { x: 319, y: 274 },
          actionType: 'tap',
        };
      }
      if (!state.tourniquetRemoved) {
        return {
          stepKey: 's1-tourniquet-off',
          instruction: isAr ? 'اسحب الرباط الضاغط بعيداً عن الذراع الآن' : 'Drag tourniquet off the arm now',
          from: { x: 122, y: 185 },
          to: { x: 64, y: 348 },
          actionType: 'drag',
          label: isAr ? 'فكّ الرباط' : 'Release',
        };
      }
      if (!state.needleRemoved) {
        return {
          stepKey: 's1-needle-out',
          instruction: isAr ? 'اسحب الإبرة خارج الوريد أولاً' : 'Pull the needle out of the vein first',
          from: { x: 224, y: 188 },
          to: { x: 150, y: 146 },
          actionType: 'drag',
          label: isAr ? 'سحب الإبرة' : 'Pull out',
        };
      }
      if (!state.gauzeApplied) {
        return {
          stepKey: 's1-gauze',
          instruction: isAr ? 'اسحب الشاش المعقّم على موضع الوخز' : 'Drag sterile gauze over puncture site',
          from: { x: 348, y: 348 },
          to: { x: 224, y: 188 },
          actionType: 'drag',
          label: isAr ? 'شاش معقم' : 'Gauze',
        };
      }
      if (state.inversionCount < REQUIRED_INVERSIONS) {
        return {
          stepKey: 's1-invert',
          instruction: isAr
            ? `انقر أو مرّر الأنبوب لقلبه بلطف (${REQUIRED_INVERSIONS}×)`
            : `Tap or swipe tube vertically to invert (${REQUIRED_INVERSIONS}×)`,
          from: { x: 319, y: 288 },
          to: { x: 319, y: 238 },
          actionType: 'swirl',
          label: isAr ? 'قلب لطيف' : 'Gentle flip',
        };
      }
      return {
        stepKey: 's1-next',
        instruction: isAr ? 'اسحب الأنبوب إلى بوابة الطرد المركزي' : 'Drag filled tube to Centrifuge bay',
        from: { x: 319, y: 274 },
        to: { x: 339, y: 439 },
        actionType: 'drag',
        label: isAr ? 'المرحلة 2' : 'Scene 2',
      };
    }

    if (state.scene === 'scene2') {
      if (!state.tubeOnClotRack) {
        return {
          stepKey: 's2-clot',
          instruction: isAr ? 'اسحب الأنبوب إلى حامل التجلّط' : 'Drag blood tube onto clotting rack',
          from: { x: 68, y: 372 },
          to: { x: 158, y: 372 },
          actionType: 'drag',
          label: isAr ? 'تجلّط' : 'Clot',
        };
      }
      if (state.clotProgressPct < 100) {
        return {
          stepKey: 's2-clotting',
          instruction: isAr ? 'يكتمل التجلّط قبل الطرد المركزي…' : 'Clotting in progress before centrifugation…',
          from: { x: 158, y: 372 },
          to: { x: 158, y: 372 },
          actionType: 'tap',
        };
      }
      if (!state.sampleLoadedInRotor) {
        return {
          stepKey: 's2-load-sample',
          instruction: isAr ? 'اسحب أنبوب المريض إلى التجويف A' : 'Drag patient tube into rotor well A',
          from: { x: 158, y: 372 },
          to: { x: 166, y: 192 },
          actionType: 'drag',
          label: 'Well A',
        };
      }
      if (!state.balanceLoadedInRotor) {
        return {
          stepKey: 's2-load-balance',
          instruction: isAr ? 'اسحب أنبوب موازنة الماء للتجويف B' : 'Drag water counterbalance to well B',
          from: { x: 266, y: 372 },
          to: { x: 254, y: 192 },
          actionType: 'drag',
          label: 'H₂O → B',
        };
      }
      if (!state.rotorLidClosed) {
        return {
          stepKey: 's2-lid',
          instruction: isAr ? 'اسحب غطاء جهاز الطرد لإغلاقه' : 'Drag centrifuge lid down to close',
          from: { x: 210, y: 136 },
          to: { x: 210, y: 192 },
          actionType: 'drag',
          label: isAr ? 'إغلاق' : 'Close',
        };
      }
      if (!state.serumSeparated) {
        return {
          stepKey: 's2-start',
          instruction: isAr ? 'انقر زر GO لبدء فصل المصل' : 'Tap GO switch to spin serum',
          from: { x: 271, y: 255 },
          to: { x: 271, y: 255 },
          actionType: 'tap',
          label: 'GO',
        };
      }
      return {
        stepKey: 's2-next',
        instruction: isAr ? 'اسحب أنبوب المصل المفصول لمنضدة ELISA' : 'Drag separated serum tube to ELISA bench',
        from: { x: 166, y: 192 },
        to: { x: 350, y: 376 },
        actionType: 'drag',
        label: 'ELISA →',
      };
    }

    if (state.scene === 'scene3') {
      if (assayPhase === 'sample-loading') {
        const nextWell: ElisaWellId = !state.wells.nc.sampleAdded
          ? 'nc'
          : !state.wells.pc.sampleAdded
            ? 'pc'
            : !state.wells.pt1.sampleAdded
              ? 'pt1'
              : 'pt2';
        const neededReagent = nextWell === 'nc' ? 'nc' : nextWell === 'pc' ? 'pc' : 'patient';

        if (state.tipState === 'none') {
          return {
            stepKey: `s3-tip-${nextWell}`,
            instruction: isAr ? 'اسحب الماصّة لعلبة الأطراف لتركيب طرف نظيف' : 'Drag pipette to tip box for fresh tip',
            from: { x: pipettePos.x, y: pipettePos.y },
            to: { x: 65, y: 382 },
            actionType: 'drag',
            label: isAr ? 'طرف جديد' : 'New tip',
          };
        }
        if (state.tipState !== 'clean' && state.tipState !== neededReagent) {
          return {
            stepKey: `s3-eject-${nextWell}`,
            instruction: isAr ? 'اسحب الماصّة لسلة النفايات لتغيير الطرف' : 'Drag pipette to waste bin to eject tip',
            from: { x: pipettePos.x, y: pipettePos.y },
            to: { x: 158, y: 382 },
            actionType: 'drag',
            label: isAr ? 'تخلّص' : 'Eject',
          };
        }
        if (state.tipState === 'clean') {
          const bottle = REAGENT_BOTTLES.find((b) => b.id === neededReagent)!;
          return {
            stepKey: `s3-asp-${neededReagent}`,
            instruction: isAr ? `اسحب الماصّة لزجاجة ${bottle.label} للشفط` : `Aspirate ${bottle.label} with micropipette`,
            from: { x: pipettePos.x, y: pipettePos.y },
            to: { x: bottle.x + 25, y: bottle.y + 22 },
            actionType: 'drag',
            label: bottle.label,
          };
        }
        return {
          stepKey: `s3-disp-${nextWell}`,
          instruction: isAr ? `وزّع ${neededReagent.toUpperCase()} في البئر ${nextWell.toUpperCase()}` : `Dispense into ${nextWell.toUpperCase()} well`,
          from: { x: pipettePos.x, y: pipettePos.y },
          to: WELL_CENTERS[nextWell],
          actionType: 'drag',
          label: nextWell.toUpperCase(),
        };
      }

      if (assayPhase === 'incubate-1' || assayPhase === 'incubate-2') {
        return {
          stepKey: `s3-${assayPhase}`,
          instruction: isAr ? 'اسحب شريحة ELISA إلى حاضنة 37 °C' : 'Drag ELISA strip into 37 °C incubator',
          from: { x: 210, y: 174 },
          to: { x: 274, y: 444 },
          actionType: 'drag',
          label: '37 °C',
        };
      }

      if (assayPhase === 'wash-1' || assayPhase === 'wash-2') {
        return {
          stepKey: `s3-${assayPhase}`,
          instruction: isAr ? 'مرّر مشط الغسيل PBST فوق الآبار (3×)' : 'Swipe PBST wash comb across wells (3×)',
          from: { x: washPos.x + 56, y: washPos.y + 18 },
          to: { x: 210, y: 174 },
          actionType: 'drag',
          label: isAr ? 'غسيل 3×' : 'Wash 3×',
        };
      }

      if (assayPhase === 'conjugate' || assayPhase === 'tmb' || assayPhase === 'stop') {
        const reagentId = assayPhase === 'conjugate' ? 'conjugate' : assayPhase === 'tmb' ? 'tmb' : 'stop';
        const bottle = REAGENT_BOTTLES.find((b) => b.id === reagentId)!;
        const nextWell = (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).find((id) =>
          reagentId === 'conjugate'
            ? !state.wells[id].conjugateAdded
            : reagentId === 'tmb'
              ? !state.wells[id].tmbAdded
              : !state.wells[id].stopAdded
        )!;
        if (state.tipState === 'none') {
          return {
            stepKey: `s3-tip-${reagentId}`,
            instruction: isAr ? `ركّب طرفاً نظيفاً قبل إضافة ${bottle.label}` : `Mount fresh tip for ${bottle.label}`,
            from: { x: pipettePos.x, y: pipettePos.y },
            to: { x: 65, y: 382 },
            actionType: 'drag',
          };
        }
        if (state.tipState !== 'clean' && state.tipState !== reagentId) {
          return {
            stepKey: `s3-eject-${reagentId}`,
            instruction: isAr ? 'ارمِ الطرف المستعمل في النفايات' : 'Eject previous tip into waste bin',
            from: { x: pipettePos.x, y: pipettePos.y },
            to: { x: 158, y: 382 },
            actionType: 'drag',
          };
        }
        if (state.tipState === 'clean') {
          return {
            stepKey: `s3-asp-${reagentId}`,
            instruction: isAr ? `اشفط ${bottle.label} من الزجاجة` : `Aspirate ${bottle.label} reagent`,
            from: { x: pipettePos.x, y: pipettePos.y },
            to: { x: bottle.x + 25, y: bottle.y + 22 },
            actionType: 'drag',
            label: bottle.label,
          };
        }
        return {
          stepKey: `s3-disp-${reagentId}-${nextWell}`,
          instruction: isAr ? `أضف ${bottle.label} إلى البئر ${nextWell.toUpperCase()}` : `Dispense ${bottle.label} into ${nextWell.toUpperCase()}`,
          from: { x: pipettePos.x, y: pipettePos.y },
          to: WELL_CENTERS[nextWell],
          actionType: 'drag',
          label: nextWell.toUpperCase(),
        };
      }

      return {
        stepKey: 's3-read',
        instruction: isAr ? 'اسحب شريحة ELISA إلى قارئ 450 nm' : 'Drag ELISA strip into 450 nm reader',
        from: { x: 210, y: 174 },
        to: { x: 98, y: 448 },
        actionType: 'drag',
        label: '450 nm',
      };
    }

    return null;
  }, [assayPhase, isAr, mode, pipettePos, state, washPos]);

  // Unified SVG pointer handlers
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      setDragPt(pt);

      if (activeDrag === 'pipette') {
        setPipettePos(pt);
      } else if (activeDrag === 'needle-remove') {
        setNeedleOffset({
          x: pt.x - 224,
          y: pt.y - 188,
        });
      } else if (activeDrag === 'wash-comb') {
        setWashPos({ x: pt.x - 56, y: pt.y - 12 });
        if (pt.y > 142 && pt.y < 214 && pt.x > 70 && pt.x < 350) {
          washPassedPlateRef.current = true;
        } else if (washPassedPlateRef.current && (pt.y < 126 || pt.y > 228)) {
          washPassedPlateRef.current = false;
          setState((prev) => {
            const p = getElisaAssayPhase(prev);
            if (p !== 'wash-1' && p !== 'wash-2') return prev;
            labAudio.playClick();
            const key = p === 'wash-1' ? 'washCount1' : 'washCount2';
            const nextWells = { ...prev.wells };
            (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).forEach((id) => {
              nextWells[id] = {
                ...nextWells[id],
                [key]: Math.min(REQUIRED_WASH_PASSES, nextWells[id][key] + 1),
              };
            });
            return { ...prev, wells: nextWells };
          });
        }
      } else if (activeDrag === 'filled-tube-mix' && state.inversionCount < REQUIRED_INVERSIONS) {
        const startPt = mixDragStartRef.current;
        if (startPt && Math.hypot(pt.x - startPt.x, pt.y - startPt.y) > 12) {
          mixMovedRef.current = true;
        }
        const now = performance.now();
        const prevY = mixLastYRef.current;
        if (prevY != null) {
          const dy = pt.y - prevY;
          const dt = Math.max(16, now - mixLastTimeRef.current);
          const speed = Math.abs(dy) / dt; // px/ms
          const dir: 1 | -1 | 0 = dy > 16 ? 1 : dy < -16 ? -1 : 0;
          if (dir !== 0 && dir !== mixDirRef.current) {
            mixDirRef.current = dir;
            if (speed > 1.35) {
              // Erratic violent shake → hemolysis!
              setState((prev) => ({
                ...prev,
                vigorousShakeCount: prev.vigorousShakeCount + 1,
                hemolyzed: prev.vigorousShakeCount + 1 >= 2 ? true : prev.hemolyzed,
                violations:
                  prev.vigorousShakeCount + 1 >= 2 && !prev.violations.includes('hemolysis')
                    ? [...prev.violations, 'hemolysis']
                    : prev.violations,
              }));
              showToast(
                isAr
                  ? 'تحذير: رجّ عنيف يسبب انحلال الدم (Hemolysis)!'
                  : 'Warning: vigorous shaking causes hemolysis!'
              );
            } else {
              triggerGentleFlip();
            }
            mixLastYRef.current = pt.y;
            mixLastTimeRef.current = now;
          }
        } else {
          mixLastYRef.current = pt.y;
          mixLastTimeRef.current = now;
        }
      }
    },
    [activeDrag, isAr, showToast, state.inversionCount, triggerGentleFlip]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });

      if (activeDrag === 'tourniquet') {
        if (dist(pt, { x: 122, y: 185 }) < 75) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tourniquetApplied: true, tourniquetRemoved: false }));
        }
      } else if (activeDrag === 'tourniquet-remove') {
        if (pt.y > 265 || pt.x < 80) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tourniquetRemoved: true }));
        }
      } else if (activeDrag === 'alcohol') {
        if (dist(pt, { x: 224, y: 188 }) < 68) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, alcoholWiped: true }));
        }
      } else if (
        activeDrag === 'tube-sst-yellow' ||
        activeDrag === 'tube-heparin-green' ||
        activeDrag === 'tube-edta-purple'
      ) {
        const tubeId = activeDrag.replace('tube-', '') as VacutainerTubeType;
        if (dist(pt, { x: 318, y: 274 }) < 80) {
          labAudio.playClick();
          setState((prev) => ({
            ...prev,
            selectedTube: tubeId,
            violations:
              tubeId !== 'sst-yellow' && !prev.violations.includes('wrong-tube')
                ? [...prev.violations, 'wrong-tube']
                : prev.violations,
          }));
          if (mode === 'training' && tubeId !== 'sst-yellow') {
            showToast(
              isAr
                ? 'تنبيه: تحليل ELISA يتطلب أنبوب أصفر SST للمصل.'
                : 'Tip: ELISA requires the Yellow SST serum tube.'
            );
          }
        }
      } else if (activeDrag === 'needle') {
        if (dist(pt, { x: 224, y: 188 }) < 72 && state.selectedTube) {
          labAudio.playClick();
          setState((prev) => ({
            ...prev,
            needleInserted: true,
            needleInsertedWithoutAlcohol: !prev.alcoholWiped,
            tourniquetLeftOnDuringDraw: !prev.tourniquetApplied,
          }));
        } else if (!state.selectedTube) {
          showToast(
            isAr ? 'اختر الأنبوب وركّبه في منفذ السحب أولاً.' : 'Mount a Vacutainer tube in the dock first.'
          );
        }
      } else if (activeDrag === 'needle-remove') {
        if (dist(pt, { x: 224, y: 188 }) > 44 || pt.x < 185 || pt.y < 145) {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, needleRemoved: true }));
        }
        setNeedleOffset({ x: 0, y: 0 });
      } else if (activeDrag === 'gauze') {
        if (dist(pt, { x: 224, y: 188 }) < 72) {
          if (state.needleInserted && !state.needleRemoved) {
            showToast(
              isAr
                ? 'اسحب الإبرة خارج الوريد أولاً قبل وضع الشاش.'
                : 'Pull the needle out of the vein before applying gauze.'
            );
          } else {
            labAudio.playSuccess();
            setState((prev) => ({ ...prev, gauzeApplied: true }));
          }
        }
      } else if (activeDrag === 'filled-tube-mix') {
        if (state.inversionCount < REQUIRED_INVERSIONS && !mixMovedRef.current) {
          triggerGentleFlip();
        } else if (dist(pt, { x: 339, y: 439 }) < 78 && state.tubeFillPct >= 100) {
          labAudio.playSuccess();
          setFlipAngle(0);
          setState((prev) => ({ ...prev, scene: 'scene2' }));
        }
      } else if (activeDrag === 'scene2-sample') {
        if (!state.tubeOnClotRack && dist(pt, { x: 158, y: 372 }) < 68) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tubeOnClotRack: true }));
        } else if (
          state.tubeOnClotRack &&
          !state.sampleLoadedInRotor &&
          dist(pt, { x: 166, y: 192 }) < 62
        ) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, sampleLoadedInRotor: true }));
        } else if (state.serumSeparated && dist(pt, { x: 350, y: 376 }) < 78) {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, scene: 'scene3' }));
        }
      } else if (activeDrag === 'scene2-balance') {
        if (dist(pt, { x: 254, y: 192 }) < 64) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, balanceLoadedInRotor: true }));
        }
      } else if (activeDrag === 'scene2-lid') {
        if (pt.y > 160) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, rotorLidClosed: true }));
        }
      } else if (activeDrag === 'pipette') {
        // 1. Tip box mount
        if (dist(pt, { x: 65, y: 382 }) < 52) {
          labAudio.playClick();
          setState((prev) => ({
            ...prev,
            tipState: 'clean',
            tipsUsedCount: prev.tipsUsedCount + 1,
          }));
        }
        // 2. Waste bin eject
        else if (dist(pt, { x: 158, y: 382 }) < 52) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'none' }));
        }
        // 3. Reagent aspiration
        else {
          const hitBottle = REAGENT_BOTTLES.find(
            (b) => dist(pt, { x: b.x + 25, y: b.y + 24 }) < 34
          );
          if (hitBottle) {
            if (state.tipState === 'none') {
              showToast(
                isAr ? 'ركّب طرفاً معقّماً (Tip) أولاً!' : 'Mount a fresh sterile tip first!'
              );
            } else {
              labAudio.playClick();
              setState((prev) => ({ ...prev, tipState: hitBottle.id }));
            }
          } else {
            // 4. Well dispense
            const hitWell = (Object.keys(WELL_CENTERS) as ElisaWellId[]).find(
              (id) => dist(pt, WELL_CENTERS[id]) < 34
            );
            if (hitWell && state.tipState !== 'none' && state.tipState !== 'clean') {
              const reagent = state.tipState;
              // Training guard warns; Exam permits cross-contamination!
              const caseObj = getMolecularCase(state.caseId);
              const isPositiveTip =
                reagent === 'pc' ||
                (reagent === 'patient' && caseObj.elisa.cleanExpectedVerdict === 'valid-positive');
              if (mode === 'training' && isPositiveTip && (hitWell === 'nc' || hitWell === 'blank')) {
                showToast(
                  isAr
                    ? 'حظر في التدريب: تخلّص من الطرف قبل ملامسة NC!'
                    : 'Training guard: eject tip before touching NC!'
                );
              } else {
                labAudio.playClick();
                setState((prev) => applyDispenseToWell(prev, hitWell, reagent));
              }
            }
          }
        }
      } else if (activeDrag === 'wash-comb') {
        washPassedPlateRef.current = false;
        setWashPos({ x: 154, y: 80 });
      } else if (activeDrag === 'elisa-plate') {
        // Incubator drop
        if (dist(pt, { x: 274, y: 444 }) < 78) {
          if (areSamplesLoaded(state) && !state.incubation1Done) {
            labAudio.playClick();
            setState((prev) => ({ ...prev, plateInIncubator: true }));
          } else if (isConjugateComplete(state) && !state.incubation2Done) {
            labAudio.playClick();
            setState((prev) => ({ ...prev, plateInIncubator: true }));
          }
        }
        // Reader drop
        else if (dist(pt, { x: 98, y: 448 }) < 84) {
          if (isTmbComplete(state)) {
            if (mode === 'training' && !isStopComplete(state)) {
              showToast(
                isAr
                  ? 'أضف محلول الإيقاف H₂SO₄ أولاً لتحويل اللون إلى الأصفر.'
                  : 'Add H₂SO₄ stop solution first to turn wells yellow.'
              );
            } else {
              performPlateRead();
            }
          } else {
            showToast(
              isAr ? 'أكمل خطوات التحضين والغسيل وTMB أولاً.' : 'Complete incubation, wash & TMB steps first.'
            );
          }
        }
      }

      mixLastYRef.current = null;
      mixDirRef.current = 0;
      mixDragStartRef.current = null;
      mixMovedRef.current = false;
      setNeedleOffset({ x: 0, y: 0 });
      setActiveDrag(null);
      setDragPt(null);
    },
    [activeDrag, isAr, mode, performPlateRead, showToast, state, triggerGentleFlip]
  );

  const startDrag = useCallback(
    (item: DragItem) => (e: React.PointerEvent) => {
      e.stopPropagation();
      svgRef.current?.setPointerCapture?.(e.pointerId);
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      if (item === 'filled-tube-mix') {
        mixDragStartRef.current = pt;
        mixMovedRef.current = false;
        mixLastYRef.current = pt.y;
        mixLastTimeRef.current = performance.now();
        mixDirRef.current = 0;
      }
      setActiveDrag(item);
      setDragPt(pt);
    },
    []
  );

  const handleCentrifugePower = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      if (!state.sampleLoadedInRotor || !state.rotorLidClosed || state.centrifugeRunning) {
        if (!state.rotorLidClosed) {
          showToast(isAr ? 'أغلق غطاء جهاز الطرد أولاً.' : 'Close the centrifuge lid first.');
        }
        return;
      }
      if (!state.balanceLoadedInRotor) {
        if (mode === 'training') {
          showToast(
            isAr
              ? 'أضف أنبوب موازنة بالماء في التجويف B أولاً!'
              : 'Load water counterbalance in well B first!'
          );
          return;
        }
        // Exam Mode allows unbalanced run with violation logged
        setState((prev) => ({
          ...prev,
          centrifugeUnbalanced: true,
          centrifugeRunning: true,
          violations: prev.violations.includes('unbalanced-rotor')
            ? prev.violations
            : [...prev.violations, 'unbalanced-rotor'],
        }));
        labAudio.playClick();
        return;
      }
      labAudio.playClick();
      setState((prev) => ({ ...prev, centrifugeRunning: true }));
    },
    [isAr, mode, showToast, state.balanceLoadedInRotor, state.centrifugeRunning, state.rotorLidClosed, state.sampleLoadedInRotor]
  );

  const handleSubmitReport = useCallback(() => {
    if (!state.labVerdictChoice || !state.clinicalActionChoice) {
      showToast(
        isAr
          ? 'اختر قرار المختبر والقرار السريري قبل التسليم.'
          : 'Select both the Lab Verdict and Clinical Action before submitting.'
      );
      return;
    }
    const nextState: ClinicalElisaState = { ...state, submitted: true };
    const result = evaluateClinicalElisa(nextState);
    setState(nextState);
    if (result.passed) {
      labAudio.playSuccess();
    } else {
      labAudio.playClick();
    }
    if (!completionFiredRef.current) {
      completionFiredRef.current = true;
      onCompleted(result.score, result.passed);
      if (onJourneyRoomComplete) {
        const od = nextState.measuredOd ?? computeElisaOdReadings(nextState);
        const ptMean = Number(((od.pt1 + od.pt2) / 2).toFixed(2));
        const cutoff = getMolecularCase(nextState.caseId).elisa.cutoffOd;
        onJourneyRoomComplete({
          score: result.score,
          passed: result.passed,
          tubeUsed: injectedTubeState?.tubeType ?? (nextState.selectedTube === 'heparin-green' ? 'green-heparin' : nextState.selectedTube === 'edta-purple' ? 'purple-edta' : 'yellow-sst'),
          odBlank: od.blank,
          odNc: od.nc,
          odPc: od.pc,
          odPtMean: ptMean,
          scoRatio: Number((ptMean / Math.max(0.01, cutoff)).toFixed(2)),
          verdict: nextState.labVerdictChoice,
          clinicalDecision: nextState.clinicalActionChoice,
          errors: result.autopsyFindings.map((a) => a.title[lang]),
        });
      }
    }
  }, [injectedTubeState?.tubeType, isAr, lang, onCompleted, onJourneyRoomComplete, showToast, state]);

  const liveOd = state.measuredOd ?? computeElisaOdReadings(state);
  const liveMean = ((liveOd.pt1 + liveOd.pt2) / 2).toFixed(2);
  const calcChips: CalcContextValue[] = useMemo(
    () => [
      { label: 'Pt-1 OD₄₅₀', value: liveOd.pt1.toFixed(2) },
      { label: 'Pt-2 OD₄₅₀', value: liveOd.pt2.toFixed(2) },
      { label: isAr ? 'متوسط المريض' : 'Pt Mean', value: liveMean },
      { label: 'Cutoff OD₄₅₀', value: caseData.elisa.cutoffOd.toFixed(2) },
    ],
    [caseData.elisa.cutoffOd, isAr, liveMean, liveOd.pt1, liveOd.pt2]
  );

  const isZeroScrollScene = state.scene !== 'scene4';

  return (
    <div
      data-testid="clinical-elisa-diagnostics-lab"
      className={`${
        isZeroScrollScene ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      } flex flex-col bg-slate-50 text-slate-900 select-none`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Compact Clinical Top Bar */}
      <header className="shrink-0 h-12 px-2.5 sm:px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'العودة' : 'Back'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate leading-tight">
              {isAr ? 'تحليل ELISA' : 'Clinical ELISA & Phlebotomy'}
            </h1>
            <p className="text-[10px] font-semibold text-slate-500 truncate">
              {caseData.patientName[lang]} ({caseData.patientAge[lang]}) •{' '}
              <ChemText className="font-mono">{caseData.elisa.targetCode}</ChemText>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <LabModeToggle
            labMode={mode}
            onLabModeChange={handleModeChange}
            compact
            hideCalculatorButton
            testIdPrefix="elisa-clinical-mode"
          />
          <button
            type="button"
            onClick={() => {
              setCalcContext(calcChips);
              setCalcOpen(true);
            }}
            aria-label={isAr ? 'الآلة الحاسبة' : 'Calculator'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <Calculator className="w-4 h-4 text-teal-700" />
          </button>
          <button
            type="button"
            onClick={() => setLabPadOpen(true)}
            aria-label={isAr ? 'دليل المختبر' : 'LabPad'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isAr ? 'الصوت' : 'Audio'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-teal-700" />}
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label={isAr ? 'إعادة' : 'Reset'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-slate-700" />
          </button>
        </div>
      </header>

      {/* Scene Stepper */}
      <nav className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-4 py-1.5 flex items-center justify-between gap-1 overflow-x-auto">
        <div className="flex items-center gap-1 w-full sm:w-auto">
          {SCENE_TABS.map((tab) => {
            const active = state.scene === tab.id;
            const disabled =
              tab.id === 'scene4' && !state.readComplete && mode === 'exam';
            return (
              <button
                key={tab.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  labAudio.playClick();
                  setState((prev) => ({ ...prev, scene: tab.id }));
                }}
                className={`min-w-0 flex-1 sm:flex-initial px-1.5 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap truncate cursor-pointer transition-colors ${
                  active
                    ? 'bg-teal-600 text-white'
                    : disabled
                      ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="font-mono tabular-nums">{tab.num}.</span> {tab.title[lang]}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Pinned Step Guidance Banner (Scenes 1–3 only) */}
      {isZeroScrollScene && stepGuidance && (
        <div className="shrink-0 px-2.5 pt-1.5">
          <PinnedStepBanner
            mode={mode}
            isAr={isAr}
            tone="emerald"
            instruction={renderChemBidi(stepGuidance.instruction, isAr, 'font-mono')}
            onShowMe={() => setShowMeTrigger((v) => v + 1)}
            testId="elisa-clinical-step-banner"
            showMeTestId="elisa-clinical-show-me"
          />
        </div>
      )}

      {/* Subtle transient feedback toast */}
      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* ======================== SCENES 1–3: ZERO-SCROLL SVG BENCH ======================== */}
      {isZeroScrollScene ? (
        <main className="flex-1 min-h-0 flex flex-col items-center justify-start px-1.5 pt-1 pb-1.5 sm:px-2 sm:pt-1.5 gap-1 overflow-hidden">
          {mode === 'training' && !fixedCaseId && (
            <div className="shrink-0 w-full max-w-[460px] flex items-center justify-center gap-1.5">
              {TRAINING_CASE_IDS.map((cid) => {
                const c = getMolecularCase(cid);
                const selected = state.caseId === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    data-testid={`case-select-${cid}`}
                    onClick={() => handleCaseSelect(cid)}
                    className={`px-2.5 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      selected
                        ? 'border-sky-600 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {c.patientName[lang]} • <ChemText>{c.elisa.targetCode}</ChemText>
                  </button>
                );
              })}
            </div>
          )}
          <svg
            ref={svgRef}
            viewBox="0 0 420 500"
            preserveAspectRatio="xMidYMin meet"
            direction="ltr"
            className="w-full flex-1 min-h-0 max-w-[460px] rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-100 shadow-sm"
            style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
          >
            {/* ================= SCENE 1: PATIENT ID & PHLEBOTOMY ================= */}
            {state.scene === 'scene1' && (
              <g>
                {/* Patient wristband / Barcode verification target */}
                <g
                  data-testid="patient-barcode-check"
                  style={{ cursor: 'pointer' }}
                  onPointerDown={() => {
                    labAudio.playSuccess();
                    setState((prev) => ({ ...prev, barcodeVerified: true }));
                  }}
                >
                  <rect
                    x="18"
                    y="14"
                    width="384"
                    height="68"
                    rx="14"
                    fill={state.barcodeVerified ? '#F0FDF4' : '#FFFFFF'}
                    stroke={state.barcodeVerified ? '#16A34A' : '#0284C7'}
                    strokeWidth="2"
                  />
                  <text
                    x={isAr ? 294 : 34}
                    y="37"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="12"
                    fontWeight="900"
                    fill="#0F172A"
                  >
                    {caseData.patientName[lang]} — {caseData.patientAge[lang]}
                  </text>
                  <text
                    x={isAr ? 294 : 34}
                    y="54"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction="ltr"
                    unicodeBidi="plaintext"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#475569"
                  >
                    {caseData.mrn} • {caseData.elisa.targetCode}
                  </text>
                  <text
                    x={isAr ? 294 : 34}
                    y="70"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="#64748B"
                  >
                    {caseData.keyClues[0][lang]}
                  </text>
                  {/* Scannable barcode */}
                  <g transform="translate(306, 24)">
                    <rect x="0" y="0" width="80" height="32" rx="5" fill={state.barcodeVerified ? '#DCFCE7' : '#F1F5F9'} stroke="#94A3B8" strokeWidth="1" />
                    {[6, 12, 16, 22, 26, 33, 38, 44, 48, 55, 62, 69].map((bx, i) => (
                      <line key={bx} x1={bx} y1="6" x2={bx} y2="26" stroke="#0F172A" strokeWidth={i % 3 === 0 ? 2.4 : 1.2} />
                    ))}
                    <text
                      x="40"
                      y="45"
                      textAnchor="middle"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="plaintext"
                      fontSize="8"
                      fontWeight="800"
                      fill={state.barcodeVerified ? '#15803D' : '#0369A1'}
                    >
                      {state.barcodeVerified ? (isAr ? 'تم التحقق ✓' : 'VERIFIED ✓') : (isAr ? 'انقر للتحقق' : 'TAP TO SCAN')}
                    </text>
                  </g>
                </g>

                {/* Phlebotomy Forearm */}
                <PhlebotomyArmSVG
                  x={20}
                  y={94}
                  tourniquetApplied={state.tourniquetApplied}
                  tourniquetRemoved={state.tourniquetRemoved}
                  tourniquetSeconds={state.tourniquetSeconds}
                  alcoholWiped={state.alcoholWiped}
                  needleInserted={state.needleInserted}
                  needleRemoved={state.needleRemoved}
                  canRemoveNeedle={
                    state.tubeFillPct >= 100 && state.tourniquetRemoved && !state.needleRemoved
                  }
                  needleOffset={needleOffset}
                  onNeedlePointerDown={
                    state.needleInserted && !state.needleRemoved
                      ? startDrag('needle-remove')
                      : undefined
                  }
                  bloodFlash={state.tubeFillPct > 4}
                  gauzeApplied={state.gauzeApplied}
                  isAr={isAr}
                  highlightZone={
                    !state.tourniquetApplied && state.barcodeVerified
                      ? 'tourniquet'
                      : state.tourniquetApplied && !state.needleInserted
                        ? 'vein'
                        : state.tubeFillPct >= 100 && state.tourniquetRemoved && !state.needleRemoved
                          ? 'remove-needle'
                          : null
                  }
                />

                {/* Draggable handle over applied tourniquet so user can pull it OFF */}
                {state.tourniquetApplied && !state.tourniquetRemoved && (
                  <rect
                    x="100"
                    y="128"
                    width="48"
                    height="108"
                    fill="transparent"
                    style={{ cursor: 'grab' }}
                    onPointerDown={startDrag('tourniquet-remove')}
                  />
                )}

                {/* Blood Draw Vacutainer Dock */}
                <g transform="translate(278, 224)">
                  <rect
                    x="0"
                    y="0"
                    width="82"
                    height="100"
                    rx="12"
                    fill="#F8FAFC"
                    stroke={state.selectedTube ? '#0D9488' : '#0284C7'}
                    strokeWidth="2"
                    strokeDasharray={state.selectedTube ? undefined : '5 3'}
                  />
                  <text
                    x="41"
                    y="15"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="800"
                    fill="#334155"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? 'منفذ الأنبوب' : 'Draw Dock'}
                  </text>
                  {state.selectedTube ? (
                    (() => {
                      const canMixOrDrag = state.tubeFillPct >= 100 && state.gauzeApplied;
                      const readyToTransfer = state.inversionCount >= REQUIRED_INVERSIONS;
                      const isFreeDragging =
                        activeDrag === 'filled-tube-mix' && readyToTransfer && dragPt;
                      if (isFreeDragging) {
                        return (
                          <rect
                            x="20"
                            y="24"
                            width="42"
                            height="68"
                            rx="10"
                            fill="none"
                            stroke="#CBD5E1"
                            strokeWidth="1.4"
                            strokeDasharray="4 3"
                          />
                        );
                      }
                      const currentAngle = readyToTransfer ? 0 : flipAngle;
                      return (
                        <g
                          style={{ cursor: canMixOrDrag ? 'grab' : 'default' }}
                          onPointerDown={canMixOrDrag ? startDrag('filled-tube-mix') : undefined}
                        >
                          <g
                            style={{
                              transformOrigin: '41px 54px',
                              transform: `rotate(${currentAngle}deg)`,
                              transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                          >
                            <VacutainerTubeSVG
                              type={state.selectedTube}
                              x={41}
                              y={20}
                              scale={0.78}
                              fillPct={state.tubeFillPct}
                              hemolyzed={state.hemolyzed}
                            />
                          </g>
                          <rect x="8" y="16" width="66" height="80" fill="transparent" />
                        </g>
                      );
                    })()
                  ) : (
                    <text
                      x="41"
                      y="58"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#94A3B8"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="plaintext"
                    >
                      {isAr ? 'ضع الأنبوب' : 'Drop Tube'}
                    </text>
                  )}
                </g>

                {/* Status telemetry (compact, non-blocking) */}
                <g transform="translate(22, 250)">
                  <rect x="0" y="0" width="240" height="62" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <text
                    x={isAr ? 226 : 14}
                    y="18"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="10"
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    {isAr ? 'حالة العينة:' : 'Specimen Status:'}
                  </text>
                  <text
                    x={isAr ? 226 : 14}
                    y="35"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#0369A1"
                  >
                    {isAr ? (
                      <>
                        {'الامتلاء: '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                          {`${Math.round(state.tubeFillPct)}%`}
                        </tspan>
                        {' • القلب: '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                          {`${state.inversionCount}/${REQUIRED_INVERSIONS}`}
                        </tspan>
                      </>
                    ) : (
                      <tspan direction="ltr" fontFamily="ui-monospace, monospace">
                        {`Fill: ${Math.round(state.tubeFillPct)}%  •  Tilt: ${state.inversionCount}/${REQUIRED_INVERSIONS}`}
                      </tspan>
                    )}
                  </text>
                  <text
                    x={isAr ? 226 : 14}
                    y="52"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="8.8"
                    fontWeight="700"
                    fill={state.hemolyzed ? '#DC2626' : '#475569'}
                  >
                    {state.hemolyzed
                      ? isAr
                        ? '⚠ تم رصد انحلال دموي (Hemolysis)'
                        : '⚠ Hemolysis detected (vigorous shake)'
                      : state.tubeFillPct >= 100 && state.tourniquetRemoved && !state.needleRemoved
                        ? isAr
                          ? 'اسحب الإبرة خارج الوريد ثم ضع الشاش'
                          : 'Pull needle out, then apply sterile gauze'
                        : state.gauzeApplied
                          ? state.inversionCount >= REQUIRED_INVERSIONS
                            ? isAr
                              ? 'جاهز! اسحب الأنبوب لبوابة الطرد المركزي'
                              : 'Ready! Drag tube to Centrifuge bay'
                            : isAr
                              ? `انقر أو مرّر الأنبوب لقلبه (${REQUIRED_INVERSIONS}×)`
                              : `Tap or swipe gently (${REQUIRED_INVERSIONS}×) then transfer`
                          : isAr
                            ? 'اتبع تسلسل السحب الآمن خطوة بخطوة'
                            : 'Follow safe venipuncture sequence'}
                  </text>
                </g>

                {/* Tool Tray: Tourniquet, 70% Alcohol Swab, Needle, Gauze */}
                <rect x="16" y="318" width="388" height="62" rx="12" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />

                {/* Tourniquet tool (real elastic band + clasp, dashed slot when airborne) */}
                {activeDrag === 'tourniquet' && dragPt ? (
                  <EmptyDashedSlotSVG x={64} y={348} w={56} h={28} rx={8} isAr={isAr} />
                ) : (
                  <TourniquetBandSVG
                    x={64}
                    y={348}
                    opacity={state.tourniquetApplied && !state.tourniquetRemoved ? 0.35 : 1}
                    isAr={isAr}
                    onPointerDown={startDrag('tourniquet')}
                    testId="elisa-tool-tourniquet"
                  />
                )}

                {/* 70% Alcohol Swab */}
                {activeDrag === 'alcohol' && dragPt ? (
                  <EmptyDashedSlotSVG x={160} y={348} w={42} h={30} rx={6} isAr={isAr} />
                ) : (
                  <AlcoholSwabSVG
                    x={160}
                    y={348}
                    isAr={isAr}
                    onPointerDown={startDrag('alcohol')}
                    testId="elisa-tool-alcohol"
                  />
                )}

                {/* Vacutainer Butterfly Needle */}
                {activeDrag === 'needle' && dragPt ? (
                  <EmptyDashedSlotSVG x={256} y={348} w={58} h={26} rx={7} isAr={isAr} />
                ) : (
                  <ButterflyNeedleSVG
                    x={256}
                    y={348}
                    opacity={state.needleInserted ? 0.35 : 1}
                    isAr={isAr}
                    onPointerDown={startDrag('needle')}
                    testId="elisa-tool-needle"
                  />
                )}

                {/* Sterile Gauze */}
                {activeDrag === 'gauze' && dragPt ? (
                  <EmptyDashedSlotSVG x={348} y={348} w={40} h={30} rx={6} isAr={isAr} />
                ) : (
                  <SterileGauzeSVG
                    x={348}
                    y={348}
                    opacity={state.gauzeApplied ? 0.35 : 1}
                    isAr={isAr}
                    onPointerDown={startDrag('gauze')}
                    testId="elisa-tool-gauze"
                  />
                )}

                {/* Vacutainer Tube Rack (drawn or airborne tube becomes an empty dashed slot — zero duplicate!) */}
                <rect x="16" y="390" width="246" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {VACUTAINER_ORDER.map((tid, idx) => {
                  const tx = 64 + idx * 74;
                  const ty = 398;
                  const isInDock = state.selectedTube === tid;
                  const isDragging = activeDrag === `tube-${tid}` && dragPt;
                  if (isInDock || isDragging) {
                    return (
                      <g key={tid}>
                        <rect
                          x={tx - 16}
                          y={400}
                          width="32"
                          height="66"
                          rx="8"
                          fill="#F8FAFC"
                          stroke="#CBD5E1"
                          strokeWidth="1.4"
                          strokeDasharray="4 3"
                          opacity={isDragging ? 0.45 : 1}
                        />
                        <text x={tx} y="479" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="#94A3B8" direction="ltr">
                          {VACUTAINER_TUBES[tid].capLabel}
                        </text>
                      </g>
                    );
                  }
                  return (
                    <g
                      key={tid}
                      style={getPhysicalDragStyle(false, 'grab')}
                      onPointerDown={startDrag(`tube-${tid}`)}
                    >
                      <VacutainerTubeSVG
                        type={tid}
                        x={tx}
                        y={ty}
                        scale={0.78}
                      />
                      <text x={tx} y="479" textAnchor="middle" fontSize="8" fontWeight="800" fill="#334155" direction="ltr">
                        {VACUTAINER_TUBES[tid].capLabel}
                      </text>
                    </g>
                  );
                })}

                {/* Drop portal to Scene 2 */}
                <g data-testid="scene1-next-portal">
                  <rect
                    x="274"
                    y="390"
                    width="130"
                    height="98"
                    rx="14"
                    fill={state.inversionCount >= REQUIRED_INVERSIONS ? '#ECFDF5' : '#F8FAFC'}
                    stroke={state.inversionCount >= REQUIRED_INVERSIONS ? '#059669' : '#94A3B8'}
                    strokeWidth="2"
                    strokeDasharray="6 3"
                  />
                  <text
                    x="339"
                    y="434"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="900"
                    fill={state.inversionCount >= REQUIRED_INVERSIONS ? '#047857' : '#64748B'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? 'للطرد المركزي ←' : 'Centrifuge →'}
                  </text>
                  <text
                    x="339"
                    y="452"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#64748B"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? 'اسحب الأنبوب هنا' : 'Drop mixed tube'}
                  </text>
                </g>

                {/* Free-dragging upright filled tube overlay (1:1 tracking to Centrifuge portal!) */}
                {activeDrag === 'filled-tube-mix' && state.selectedTube && state.inversionCount >= REQUIRED_INVERSIONS && dragPt && (
                  <g pointerEvents="none">
                    <VacutainerTubeSVG
                      type={state.selectedTube}
                      x={dragPt.x}
                      y={dragPt.y - 38}
                      scale={0.82}
                      fillPct={state.tubeFillPct}
                      hemolyzed={state.hemolyzed}
                      rotationDeg={0}
                    />
                  </g>
                )}
              </g>
            )}

            {/* ================= SCENE 2: CLOTTING & CENTRIFUGATION ================= */}
            {state.scene === 'scene2' && (
              <g>
                <text x="210" y="34" textAnchor="middle" fontSize="13" fontWeight="900" fill="#0F172A">
                  {isAr ? 'التجلّط وفصل المصل بالطرد المركزي' : 'Clotting & Balanced Centrifugation'}
                </text>
                <text x="210" y="52" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#64748B">
                  {state.selectedTube
                    ? VACUTAINER_TUBES[state.selectedTube].additive[lang]
                    : isAr
                      ? 'لم يتم اختيار أنبوب بعد'
                      : 'No tube drawn yet'}
                </text>

                {/* Centrifuge */}
                <g onPointerDown={handleCentrifugePower}>
                  <MiniCentrifugeSVG
                    x={105}
                    y={114}
                    sampleLoaded={state.sampleLoadedInRotor}
                    balanceLoaded={state.balanceLoadedInRotor}
                    lidClosed={state.rotorLidClosed}
                    running={state.centrifugeRunning}
                    progressPct={state.centrifugeProgressPct}
                    unbalanced={state.centrifugeUnbalanced}
                    tubeType={state.selectedTube ?? 'sst-yellow'}
                    isAr={isAr}
                  />
                </g>

                {/* Draggable Lid Overlay when open */}
                {!state.rotorLidClosed && (
                  <rect
                    x="134"
                    y="116"
                    width="152"
                    height="44"
                    fill="transparent"
                    style={{ cursor: 'grab' }}
                    onPointerDown={startDrag('scene2-lid')}
                  />
                )}

                {/* Clot Rack & Transfer Bench */}
                <rect x="20" y="316" width="380" height="164" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />

                {/* Clot rack zone */}
                <rect
                  x="116"
                  y="330"
                  width="86"
                  height="136"
                  rx="12"
                  fill={state.tubeOnClotRack ? '#FEFCE8' : '#F8FAFC'}
                  stroke="#0284C7"
                  strokeWidth="1.6"
                  strokeDasharray="5 3"
                />
                <text x="159" y="458" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#334155">
                  {state.tubeOnClotRack
                    ? `${Math.round(state.clotProgressPct)}% ${isAr ? 'تجلّط' : 'Clot'}`
                    : isAr
                      ? 'حامل التجلّط'
                      : 'Clot Rack'}
                </text>

                {/* Patient Sample Tube (dashed slot while airborne, hoisted to top layer!) */}
                {!state.sampleLoadedInRotor || state.serumSeparated ? (
                  activeDrag === 'scene2-sample' && dragPt ? (
                    <EmptyDashedSlotSVG
                      x={state.serumSeparated ? 166 : state.tubeOnClotRack ? 159 : 68}
                      y={state.serumSeparated ? 196 : 380}
                      w={34}
                      h={72}
                      rx={8}
                      isAr={isAr}
                    />
                  ) : (
                    <g
                      style={getPhysicalDragStyle(false, 'grab')}
                      onPointerDown={startDrag('scene2-sample')}
                    >
                      <VacutainerTubeSVG
                        type={state.selectedTube ?? 'sst-yellow'}
                        x={
                          state.serumSeparated
                            ? 166
                            : state.tubeOnClotRack
                              ? 159
                              : 68
                        }
                        y={state.serumSeparated ? 158 : 342}
                        scale={0.9}
                        fillPct={100}
                        separated={state.serumSeparated}
                        hemolyzed={state.hemolyzed}
                      />
                    </g>
                  )
                ) : null}

                {/* Water Counterbalance Tube */}
                {!state.balanceLoadedInRotor &&
                  (activeDrag === 'scene2-balance' && dragPt ? (
                    <EmptyDashedSlotSVG x={266} y={380} w={34} h={72} rx={8} label={isAr ? 'موازنة' : 'Balance'} isAr={isAr} />
                  ) : (
                    <g
                      style={getPhysicalDragStyle(false, 'grab')}
                      onPointerDown={startDrag('scene2-balance')}
                    >
                      <VacutainerTubeSVG
                        type="sst-yellow"
                        x={266}
                        y={342}
                        scale={0.86}
                        fillPct={88}
                        label="H₂O"
                      />
                      <text x="266" y="458" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0369A1">
                        {isAr ? 'موازنة' : 'Balance'}
                      </text>
                    </g>
                  ))}

                {/* Serum result indicator + Scene 3 Transfer Portal */}
                <g data-testid="scene2-next-portal">
                  <rect
                    x="306"
                    y="330"
                    width="84"
                    height="136"
                    rx="12"
                    fill={state.serumSeparated ? '#ECFDF5' : '#F8FAFC'}
                    stroke={state.serumSeparated ? '#059669' : '#94A3B8'}
                    strokeWidth="2"
                    strokeDasharray="5 3"
                  />
                  <text x="348" y="388" textAnchor="middle" fontSize="10" fontWeight="900" fill={state.serumSeparated ? '#047857' : '#64748B'}>
                    {isAr ? 'منضدة ELISA' : 'ELISA →'}
                  </text>
                  <text x="348" y="406" textAnchor="middle" fontSize="8" fontWeight="700" fill={serumStatus === 'hemolyzed' ? '#DC2626' : '#475569'}>
                    {serumStatus === 'hemolyzed'
                      ? isAr
                        ? 'مصل منحَلّ!'
                        : 'Hemolyzed!'
                      : serumStatus === 'plasma-interference'
                        ? isAr
                          ? 'تداخل بلازما!'
                          : 'Plasma bias!'
                        : serumStatus === 'normal'
                          ? isAr
                            ? 'مصل نقي ✓'
                            : 'Clear serum ✓'
                          : isAr
                            ? 'انتظر الفصل'
                            : 'Spin first'}
                  </text>
                </g>
              </g>
            )}

            {/* ================= SCENE 3: 96-WELL ELISA EXECUTION ================= */}
            {state.scene === 'scene3' && (
              <g>
                {/* Compact Assay Phase Header */}
                <rect x="18" y="12" width="384" height="36" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                <text x="210" y="34" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#0F172A">
                  {assayPhase === 'sample-loading'
                    ? isAr
                      ? 'الخطوة 1: توزيع NC و PC و Pt-1 و Pt-2 (طرف جديد لكل بئر)'
                      : 'Step 1: Load NC, PC, Pt-1 & Pt-2 (fresh tip each)'
                    : assayPhase === 'incubate-1' || assayPhase === 'incubate-2'
                      ? isAr
                        ? 'التحضين عند 37 °C — اسحب الصفيحة للحاضنة'
                        : '37 °C Incubation — drag strip into incubator'
                      : assayPhase === 'wash-1' || assayPhase === 'wash-2'
                        ? isAr
                          ? 'مرّر مشط الغسيل PBST فوق الصفيحة 3 مرات'
                          : 'Swipe PBST wash comb across strip 3×'
                        : assayPhase === 'conjugate'
                          ? isAr
                            ? 'أضف كاشف HRP-Conjugate للآبار'
                            : 'Add HRP-Conjugate to wells'
                          : assayPhase === 'tmb'
                            ? isAr
                              ? 'أضف ركيزة TMB (يتحوّل اللون للأزرق)'
                              : 'Add TMB substrate (develops blue)'
                            : assayPhase === 'stop'
                              ? isAr
                                ? 'أضف حمض الإيقاف H₂SO₄ (أصفر ثابت)'
                                : 'Add H₂SO₄ stop solution (turns yellow)'
                              : isAr
                                ? 'اسحب الصفيحة لقارئ 450 nm'
                                : 'Drag strip into 450 nm reader'}
                </text>

                {/* Draggable PBST Wash Comb */}
                <g
                  style={getPhysicalDragStyle(activeDrag === 'wash-comb', 'grab')}
                  onPointerDown={startDrag('wash-comb')}
                >
                  <ElisaWashCombSVG
                    x={washPos.x}
                    y={washPos.y}
                    isAr={isAr}
                    active={assayPhase === 'wash-1' || assayPhase === 'wash-2'}
                  />
                </g>

                {/* Draggable 5-Well ELISA Strip Plate */}
                <g
                  style={getPhysicalDragStyle(activeDrag === 'elisa-plate', 'grab')}
                  onPointerDown={startDrag('elisa-plate')}
                >
                  <ElisaStripPlateSVG
                    x={activeDrag === 'elisa-plate' && dragPt ? dragPt.x - 170 : 40}
                    y={activeDrag === 'elisa-plate' && dragPt ? dragPt.y - 46 : 128}
                    wells={state.wells}
                    phase={assayPhase}
                    hemolyzedSerum={state.hemolyzed}
                    highlightWell={
                      assayPhase === 'wash-1' || assayPhase === 'wash-2' ? 'all' : null
                    }
                    measuredOd={state.measuredOd}
                  />
                </g>

                {/* Reagents Row: NC, PC, PT, HRP, TMB, H₂SO₄ */}
                {REAGENT_BOTTLES.map((b) => (
                  <g key={b.id} data-testid={`reagent-bottle-${b.id}`}>
                    <rect
                      x={b.x}
                      y={b.y}
                      width="52"
                      height="62"
                      rx="10"
                      fill={b.color}
                      stroke="#334155"
                      strokeWidth="1.5"
                    />
                    <rect x={b.x + 12} y={b.y - 8} width="28" height="10" rx="3" fill="#475569" />
                    <text
                      x={b.x + 26}
                      y={b.y + 36}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="900"
                      fontFamily="ui-monospace, monospace"
                      fill={b.textColor}
                      direction="ltr"
                    >
                      {b.label}
                    </text>
                  </g>
                ))}

                {/* Tip Box & Waste Bin */}
                <TipBoxSVG x={28} y={338} isAr={isAr} highlight={state.tipState === 'none'} />
                <WasteBinSVG x={126} y={338} isAr={isAr} highlight={state.tipState !== 'none' && state.tipState !== 'clean'} />

                {/* Active Tip Status Card */}
                <rect x="206" y="338" width="112" height="58" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                <text
                  x="262"
                  y="357"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#475569"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr ? 'حالة الطرف' : 'Tip Status'}
                </text>
                <text
                  x="262"
                  y="376"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="900"
                  fill="#0F172A"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr
                    ? state.tipState === 'none'
                      ? 'بدون طرف'
                      : state.tipState === 'clean'
                        ? 'طرف نظيف'
                        : state.tipState === 'patient'
                          ? 'مصل المريض'
                          : state.tipState === 'conjugate'
                            ? 'كاشف HRP'
                            : state.tipState === 'stop'
                              ? 'حمض H₂SO₄'
                              : state.tipState.toUpperCase()
                    : state.tipState.toUpperCase()}
                </text>

                {/* Bottom Row: 450 nm Reader & 37 °C Incubator */}
                <ElisaReaderSVG
                  x={24}
                  y={416}
                  plateInserted={state.plateInReader}
                  ready={assayPhase === 'read'}
                  isAr={isAr}
                />

                <g data-testid="elisa-incubator-unit">
                  <rect
                    x="194"
                    y="416"
                    width="158"
                    height="66"
                    rx="10"
                    fill={state.plateInIncubator ? '#FFFBEB' : '#F8FAFC'}
                    stroke={
                      assayPhase === 'incubate-1' || assayPhase === 'incubate-2'
                        ? '#D97706'
                        : '#64748B'
                    }
                    strokeWidth="2"
                  />
                  <rect x="204" y="426" width="138" height="20" rx="5" fill="#0F172A" />
                  <text
                    x="273"
                    y="439"
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="900"
                    fill="#FCD34D"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {state.plateInIncubator ? (
                      <tspan direction="ltr" fontFamily="ui-monospace, monospace">
                        {`37.0 °C • ${Math.round(!state.incubation1Done ? state.incubation1Pct : state.incubation2Pct)}%`}
                      </tspan>
                    ) : isAr ? (
                      <>
                        {'الحاضنة • '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">
                          {'37 °C'}
                        </tspan>
                      </>
                    ) : (
                      <tspan direction="ltr" fontFamily="ui-monospace, monospace">
                        {'INCUBATOR • 37 °C'}
                      </tspan>
                    )}
                  </text>
                  <text
                    x="273"
                    y="468"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="800"
                    fill="#334155"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? 'اسحب الشريحة للتحضين' : 'Drop Strip to Incubate'}
                  </text>
                </g>

                {/* Draggable Micropipette */}
                <g
                  style={getPhysicalDragStyle(activeDrag === 'pipette', 'grab')}
                  onPointerDown={startDrag('pipette')}
                >
                  <MicropipetteSVG
                    x={pipettePos.x}
                    y={pipettePos.y}
                    tipState={state.tipState}
                    angleDeg={activeDrag === 'pipette' ? -18 : 0}
                  />
                </g>
              </g>
            )}

            {/* Top SVG layer: hoisted real dragged tool (glides above racks, arm, centrifuge & tubes!) */}
            {activeDrag && dragPt && state.scene === 'scene1' && (
              <g pointerEvents="none">
                {activeDrag === 'tourniquet' && (
                  <TourniquetBandSVG
                    x={dragPt.x}
                    y={dragPt.y}
                    dragging
                    showLabel={false}
                    tiltDeg={dist(dragPt, { x: 122, y: 185 }) < 75 ? -10 : 0}
                    isAr={isAr}
                  />
                )}
                {activeDrag === 'alcohol' && (
                  <AlcoholSwabSVG
                    x={dragPt.x}
                    y={dragPt.y}
                    dragging
                    showLabel={false}
                    tiltDeg={dist(dragPt, { x: 224, y: 188 }) < 68 ? -14 : 0}
                    isAr={isAr}
                  />
                )}
                {activeDrag === 'needle' && (
                  <ButterflyNeedleSVG
                    x={dragPt.x}
                    y={dragPt.y}
                    dragging
                    showLabel={false}
                    tiltDeg={dist(dragPt, { x: 224, y: 188 }) < 72 ? -18 : 0}
                    isAr={isAr}
                  />
                )}
                {activeDrag === 'gauze' && (
                  <SterileGauzeSVG
                    x={dragPt.x}
                    y={dragPt.y}
                    dragging
                    showLabel={false}
                    tiltDeg={dist(dragPt, { x: 224, y: 188 }) < 72 ? 8 : 0}
                    isAr={isAr}
                  />
                )}
                {(activeDrag === 'tube-sst-yellow' ||
                  activeDrag === 'tube-heparin-green' ||
                  activeDrag === 'tube-edta-purple') && (
                  <g style={getPhysicalDragStyle(true)}>
                    <VacutainerTubeSVG
                      type={activeDrag.replace('tube-', '') as VacutainerTubeType}
                      x={dragPt.x}
                      y={dragPt.y - 40}
                      scale={0.84}
                      rotationDeg={dist(dragPt, { x: 318, y: 274 }) < 80 ? -12 : 0}
                    />
                  </g>
                )}
              </g>
            )}

            {activeDrag && dragPt && state.scene === 'scene2' && (
              <g pointerEvents="none" style={getPhysicalDragStyle(true)}>
                {activeDrag === 'scene2-sample' && (
                  <VacutainerTubeSVG
                    type={state.selectedTube ?? 'sst-yellow'}
                    x={dragPt.x}
                    y={dragPt.y - 44}
                    scale={0.95}
                    fillPct={100}
                    separated={state.serumSeparated}
                    hemolyzed={state.hemolyzed}
                    rotationDeg={dist(dragPt, { x: 166, y: 192 }) < 62 ? -14 : 0}
                  />
                )}
                {activeDrag === 'scene2-balance' && (
                  <VacutainerTubeSVG
                    type="sst-yellow"
                    x={dragPt.x}
                    y={dragPt.y - 44}
                    scale={0.91}
                    fillPct={88}
                    label="H₂O"
                    rotationDeg={dist(dragPt, { x: 254, y: 192 }) < 64 ? 14 : 0}
                  />
                )}
              </g>
            )}

            {/* Training-only GhostDragCue (strictly null in Exam Mode!) */}
            {mode === 'training' && stepGuidance && !activeDrag && (
              <GhostDragCue
                active
                from={stepGuidance.from}
                to={stepGuidance.to}
                actionType={stepGuidance.actionType}
                targetLabel={stepGuidance.label}
                stepKey={stepGuidance.stepKey}
                idleDelayMs={6000}
                forceShowTrigger={showMeTrigger}
                labelDir={isAr ? 'rtl' : 'ltr'}
                testId="elisa-clinical-ghost-cue"
              />
            )}
          </svg>
        </main>
      ) : (
        /* ======================== SCENE 4: REPORT, DUAL DECISION, AUTOPSY & REALITY BRIDGE ======================== */
        <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-5 space-y-4 pb-10">
          {/* Live OD₄₅₀ Table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'نتائج قارئ المطياف عند 450 nm (OD₄₅₀)' : '450 nm Microplate Reader Results (OD₄₅₀)'}
                </h2>
                <p className="text-[11px] font-medium text-slate-500">
                  <ChemText>{caseData.elisa.cutoffDisplay}</ChemText> • {caseData.elisa.referenceRange[lang]}
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                {caseData.elisa.targetCode}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 px-2 text-start font-bold">{isAr ? 'البئر' : 'Well'}</th>
                    <th className="py-1.5 px-2 text-end font-bold font-mono">OD₄₅₀</th>
                    <th className="py-1.5 px-2 text-start font-bold">{isAr ? 'الحد المرجعي' : 'QC Limit'}</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums divide-y divide-slate-100">
                  <tr>
                    <td className="py-1.5 px-2 font-sans font-bold text-slate-800">Blank</td>
                    <td className="py-1.5 px-2 text-end">{liveOd.blank.toFixed(2)}</td>
                    <td className="py-1.5 px-2 text-slate-500 font-sans">&lt; 0.10</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2 font-sans font-bold text-slate-800">NC ({isAr ? 'سلبي' : 'Neg Control'})</td>
                    <td className={`py-1.5 px-2 text-end font-extrabold ${liveOd.nc > ELISA_QC_NC_MAX_OD ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {liveOd.nc.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 text-slate-500 font-sans">≤ 0.20</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2 font-sans font-bold text-slate-800">PC ({isAr ? 'إيجابي' : 'Pos Control'})</td>
                    <td className={`py-1.5 px-2 text-end font-extrabold ${liveOd.pc < ELISA_QC_PC_MIN_OD ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {liveOd.pc.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 text-slate-500 font-sans">≥ 1.00</td>
                  </tr>
                  <tr className="bg-sky-50/60">
                    <td className="py-1.5 px-2 font-sans font-extrabold text-slate-900">Pt-1 / Pt-2</td>
                    <td className="py-1.5 px-2 text-end font-extrabold text-sky-900">
                      {liveOd.pt1.toFixed(2)} / {liveOd.pt2.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 font-sans text-slate-600">
                      {isAr ? `المتوسط: ${liveMean}` : `Mean: ${liveMean}`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* InlineCalcCoach — hidden completely in Exam Mode before submission */}
            <InlineCalcCoach
              mode={mode}
              lang={lang}
              forceShowPostSubmit={state.submitted}
              title={{ ar: 'حساب نسبة S/CO', en: 'Calculate S/CO Ratio' }}
              formula="S/CO = Mean OD₄₅₀ / Cutoff OD₄₅₀"
              steps={[
                {
                  label: { ar: 'متوسط المريض Pt-1 و Pt-2', en: 'Mean of Pt-1 and Pt-2' },
                  expression: `(${liveOd.pt1.toFixed(2)} + ${liveOd.pt2.toFixed(2)}) / 2 = ${liveMean}`,
                },
                {
                  label: { ar: 'القسمة على قيمة Cutoff', en: 'Divide by Cutoff OD₄₅₀' },
                  expression: `${liveMean} / ${caseData.elisa.cutoffOd.toFixed(2)} = ${evaluation.computedSco.toFixed(2)}`,
                },
              ]}
              contextValues={calcChips}
              onOpenCalculator={(vals) => {
                setCalcContext(vals);
                setCalcOpen(true);
              }}
              defaultExpanded={mode === 'training'}
              testId="elisa-sco-coach"
            />

            <div className="flex flex-col sm:flex-row sm:items-end gap-2">
              <label className="flex-1 space-y-1">
                <span className="text-xs font-extrabold text-slate-800">
                  {isAr ? 'أدخل قيمة S/CO المحسوبة:' : 'Enter calculated S/CO ratio:'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  data-testid="elisa-sco-input"
                  value={state.enteredSco}
                  onChange={(e) => setState((prev) => ({ ...prev, enteredSco: e.target.value }))}
                  disabled={state.submitted}
                  placeholder="e.g. 3.60"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </label>
              {evaluation.estimatedTshValue != null && state.submitted && (
                <div className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-900">
                  <ChemText>TSH ≈ {evaluation.estimatedTshValue.toFixed(1)} mIU/L</ChemText>
                </div>
              )}
            </div>
          </section>

          {/* Dual Decision Panel */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Decision 1: Lab Quality Verdict */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr ? 'القرار 1: حكم جودة المختبر (QC)' : 'Decision 1: Lab Quality Verdict'}
              </h3>
              <div className="space-y-1.5">
                {LAB_VERDICT_OPTIONS.map((opt) => {
                  const selected = state.labVerdictChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={state.submitted}
                      data-testid={`lab-verdict-${opt.id}`}
                      onClick={() => setState((prev) => ({ ...prev, labVerdictChoice: opt.id }))}
                      className={`w-full text-start rounded-xl border p-2.5 cursor-pointer transition-colors ${
                        selected
                          ? 'border-teal-600 bg-teal-50 text-teal-950'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.label[lang]}</div>
                      <div className="text-[10.5px] font-medium text-slate-500">{opt.description[lang]}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Decision 2: Clinical Next Step */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr ? 'القرار 2: الخطوة السريرية التالية' : 'Decision 2: Clinical Next Step'}
              </h3>
              <div className="space-y-1.5">
                {CLINICAL_DECISION_OPTIONS.map((opt) => {
                  const selected = state.clinicalActionChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={state.submitted}
                      data-testid={`clinical-decision-${opt.id}`}
                      onClick={() => setState((prev) => ({ ...prev, clinicalActionChoice: opt.id }))}
                      className={`w-full text-start rounded-xl border p-2.5 cursor-pointer transition-colors ${
                        selected
                          ? 'border-sky-600 bg-sky-50 text-sky-950'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.label[lang]}</div>
                      <div className="text-[10.5px] font-medium text-slate-500">{opt.description[lang]}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Submit CTA */}
          {!state.submitted && (
            <button
              type="button"
              data-testid="elisa-submit-report-btn"
              onClick={handleSubmitReport}
              className="w-full h-11 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold cursor-pointer transition-colors flex items-center justify-center gap-2"
            >
              <FlaskConical className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? 'اعتماد التقرير المخبري والقرار السريري' : 'Submit Lab Report & Clinical Decision'}</span>
            </button>
          )}

          {/* Post-Lab Autopsy (shown after submission) */}
          {state.submitted && (
            <section
              data-testid="elisa-post-lab-autopsy"
              className={`rounded-2xl border p-4 space-y-3 ${
                evaluation.passed
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-amber-200 bg-amber-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {evaluation.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  )}
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {evaluation.passed
                      ? isAr
                        ? 'أداء مخبري وسريري معتمد'
                        : 'Certified Lab & Clinical Run'
                      : isAr
                        ? 'التشريح التحليلي للأخطاء'
                        : 'Post-Lab Error Autopsy'}
                  </h3>
                </div>
                <span className="font-mono tabular-nums text-base font-black text-slate-900">
                  {evaluation.score}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <div className="font-bold text-slate-500">S/CO</div>
                  <div className={`font-mono font-black ${evaluation.scoEnteredCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {evaluation.computedSco.toFixed(2)} {evaluation.scoEnteredCorrect ? '✓' : '✗'}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <div className="font-bold text-slate-500">{isAr ? 'حكم QC' : 'QC Verdict'}</div>
                  <div className={`font-extrabold ${evaluation.labVerdictCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {evaluation.labVerdictCorrect ? (isAr ? 'صحيح ✓' : 'Correct ✓') : (isAr ? 'راجع الحكم ✗' : 'Review ✗')}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <div className="font-bold text-slate-500">{isAr ? 'القرار السريري' : 'Clinical Action'}</div>
                  <div className={`font-extrabold ${evaluation.clinicalActionCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {evaluation.clinicalActionCorrect ? (isAr ? 'صحيح ✓' : 'Correct ✓') : (isAr ? 'راجع القرار ✗' : 'Review ✗')}
                  </div>
                </div>
              </div>

              {evaluation.autopsyFindings.length > 0 && (
                <div className="space-y-2">
                  {evaluation.autopsyFindings.map((f) => (
                    <article key={f.code} className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${f.severity === 'critical' ? 'text-rose-600' : 'text-amber-600'}`} />
                        <span>{f.title[lang]}</span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-700">{f.whatHappened[lang]}</p>
                      <p className="text-[11px] font-semibold text-rose-800">{f.whyItMatters[lang]}</p>
                      <p className="text-[11px] font-bold text-emerald-800">{f.correctAction[lang]}</p>
                    </article>
                  ))}
                </div>
              )}

              {/* Future Pathway Link (Batch 3 & 4 continuity preview) */}
              <div className="rounded-xl border border-slate-200 bg-white/90 p-3 text-[11px] text-slate-700">
                <span className="font-extrabold text-slate-900">
                  {isAr ? 'استمرار مسار المريض (الدفعة 3 و 4): ' : 'Patient Pathway Continuity (Batch 3 & 4): '}
                </span>
                {caseData.futurePathway.pcrTarget[lang]} •{' '}
                <ChemText className="font-mono font-bold">{caseData.futurePathway.karyotypeFormula}</ChemText>
              </div>
            </section>
          )}

          {/* Reality Bridge — rendered ONLY in Scene 4, locked until submit in Exam Mode */}
          <ElisaRealityBridgeCard lang={lang} mode={mode} submitted={state.submitted} />
        </main>
      )}

      {/* Shared Calculator Drawer */}
      <LabCalculatorDrawer
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        contextValues={calcContext}
        onApplyResult={(formatted) => {
          setState((prev) => ({ ...prev, enteredSco: formatted }));
          setCalcOpen(false);
        }}
        applyTargetLabel={{ ar: 'إدخال S/CO', en: 'Apply to S/CO' }}
      />

      {/* Shared LabPad Modal */}
      {labPadOpen && (
        <UnifiedLabPadModal
          open={labPadOpen}
          labId="clinical-elisa-diagnostics"
          onClose={() => setLabPadOpen(false)}
        />
      )}
    </div>
  );
};

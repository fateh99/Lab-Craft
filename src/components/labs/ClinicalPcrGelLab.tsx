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
  PCR_CLINICAL_DECISION_OPTIONS,
  PCR_LAB_VERDICT_OPTIONS,
  PCR_TRAINING_CASE_IDS,
  VACUTAINER_ORDER,
  VACUTAINER_TUBES,
  getMolecularCase,
  selectExamCaseId,
  type MolecularCaseId,
  type VacutainerTubeType,
} from '../../data/molecularCases';
import {
  OPTIMAL_ANNEALING_C,
  REQUIRED_EDTA_INVERSIONS,
  arePcrMasterMixLoaded,
  arePcrTemplatesLoaded,
  computeGelSimulation,
  computeMicroUvReadings,
  createInitialClinicalPcrState,
  evaluateClinicalPcr,
  isElectrodePolarityCorrect,
  isElectrodePolarityReversed,
  migrationFractionToBp,
  type ClinicalPcrSceneId,
  type ClinicalPcrState,
  type GelWellId,
  type PcrTipState,
  type PcrTubeId,
} from '../../engine/clinicalPcrEngine';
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
  EmptyDashedSlotSVG,
  MicropipetteSVG,
  PhlebotomyArmSVG,
  SterileGauzeSVG,
  TipBoxSVG,
  TourniquetBandSVG,
  VacutainerTubeSVG,
  WasteBinSVG,
  getPhysicalDragStyle,
} from '../molecular/MolecularPrimitives';
import {
  AgaroseGelTankSVG,
  ElectrodePlugSVG,
  IceBlockPcrRackSVG,
  MicroUvMiniSVG,
  MicrocentrifugeTubeSVG,
  PcrRealityBridgeCard,
  PcrThreeTubeStripSVG,
  ReagentScrewBottleSVG,
  SpinColumnExtractionSVG,
  ThermalCyclerSVG,
  UVTransilluminatorSVG,
} from '../molecular/PcrGelPrimitives';

export interface PcrJourneyRoomSummary {
  score: number;
  passed: boolean;
  tubeUsed: 'yellow-sst' | 'green-heparin' | 'purple-edta';
  purityRatio: number;
  concNgUl: number;
  patientBandsBp: number[];
  verdict: ClinicalPcrState['labVerdictChoice'];
  clinicalDecision: ClinicalPcrState['clinicalActionChoice'];
  errors: string[];
}

export interface ClinicalPcrGelLabProps {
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
  onJourneyRoomComplete?: (summary: PcrJourneyRoomSummary) => void;
}

type PcrDragItem =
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
  | 'ext-buffy'
  | 'ext-lysis'
  | 'ext-ethanol'
  | 'ext-elution'
  | 'ext-balance'
  | 'ext-dna-drop'
  | 'pipette-s2'
  | 'pcr-strip'
  | 'cycler-lid'
  | 'annealing-dial'
  | 'gel-comb'
  | 'pipette-s3'
  | 'plug-black'
  | 'plug-red'
  | 'gel-slab'
  | 'uv-ruler';

const SCENE_TABS: Array<{ id: ClinicalPcrSceneId; num: number; title: LocalizedText }> = [
  { id: 'scene1', num: 1, title: { ar: 'السحب والاستخلاص', en: 'Draw & DNA' } },
  { id: 'scene2', num: 2, title: { ar: 'PCR', en: 'PCR' } },
  { id: 'scene3', num: 3, title: { ar: 'الرحلان وUV', en: 'Gel & UV' } },
  { id: 'scene4', num: 4, title: { ar: 'القرار', en: 'Report' } },
];

/* -------------------------------------------------------------------------- */
/* Single Source of Truth: ELEMENT_ANCHORS (drives rendering, hits & cues)    */
/* -------------------------------------------------------------------------- */

const S1A_ANCHORS = {
  barcode: { x: 210, y: 48 },
  armOrigin: { x: 20, y: 94 },
  tourniquetOnArm: { x: 122, y: 185 },
  vein: { x: 224, y: 188 },
  drawDockOrigin: { x: 278, y: 224 },
  drawDockCenter: { x: 319, y: 274 },
  tourniquetTool: { x: 64, y: 348 },
  alcoholTool: { x: 160, y: 348 },
  needleTool: { x: 256, y: 348 },
  gauzeTool: { x: 348, y: 348 },
  tubes: {
    'sst-yellow': { x: 64, y: 434 },
    'heparin-green': { x: 138, y: 434 },
    'edta-purple': { x: 212, y: 434 },
  } as Record<VacutainerTubeType, { x: number; y: number }>,
  nextPortal: { x: 339, y: 439 },
};

const S1B_ANCHORS = {
  benchOrigin: { x: 0, y: 48 },
  spinColumn: { x: 81, y: 124 },
  rotorCol: { x: 193, y: 114 },
  rotorBal: { x: 247, y: 114 },
  spinBtn: { x: 220, y: 166 },
  uvOrigin: { x: 308, y: 60 },
  uvPedestal: { x: 357, y: 152 },
  elutedSlot: { x: 156, y: 240 },
  reagents: {
    'ext-buffy': { x: 58, y: 336 },
    'ext-lysis': { x: 134, y: 336 },
    'ext-ethanol': { x: 210, y: 336 },
    'ext-elution': { x: 286, y: 336 },
    'ext-balance': { x: 362, y: 336 },
  } as Record<'ext-buffy' | 'ext-lysis' | 'ext-ethanol' | 'ext-elution' | 'ext-balance', { x: number; y: number }>,
  nextPortal: { x: 210, y: 444 },
};

const S1B_REAGENT_SPECS: Array<{
  id: 'ext-buffy' | 'ext-lysis' | 'ext-ethanol' | 'ext-elution' | 'ext-balance';
  kind: 'tube' | 'bottle';
  code: string;
  subLabel: LocalizedText;
  capColor: string;
  bodyColor?: string;
  liquidColor: string;
}> = [
  {
    id: 'ext-buffy',
    kind: 'tube',
    code: 'BC',
    subLabel: { ar: 'بافي كوت', en: 'Buffy' },
    capColor: '#7C3AED',
    liquidColor: '#991B1B',
  },
  {
    id: 'ext-lysis',
    kind: 'bottle',
    code: 'LYS',
    subLabel: { ar: 'محلول تحلّل', en: 'Lysis' },
    capColor: '#B45309',
    bodyColor: '#FEF3C7',
    liquidColor: '#D97706',
  },
  {
    id: 'ext-ethanol',
    kind: 'bottle',
    code: 'EtOH',
    subLabel: { ar: 'إيثانول', en: 'EtOH' },
    capColor: '#0369A1',
    bodyColor: '#E0F2FE',
    liquidColor: '#38BDF8',
  },
  {
    id: 'ext-elution',
    kind: 'tube',
    code: 'ELU',
    subLabel: { ar: 'استخلاص', en: 'Elute' },
    capColor: '#0F766E',
    liquidColor: '#5EEAD4',
  },
  {
    id: 'ext-balance',
    kind: 'tube',
    code: 'BAL',
    subLabel: { ar: 'موازنة', en: 'Balance' },
    capColor: '#475569',
    liquidColor: '#CBD5E1',
  },
];

const S2_ANCHORS = {
  stripOrigin: { x: 14, y: 22 },
  stripCenter: { x: 113, y: 74 },
  tubeCenters: {
    ntc: { x: 54, y: 70 },
    pc: { x: 114, y: 70 },
    pt: { x: 174, y: 70 },
  } as Record<PcrTubeId, { x: number; y: number }>,
  cyclerOrigin: { x: 222, y: 24 },
  cyclerSlot: { x: 314, y: 65 },
  cyclerLidOpen: { x: 314, y: 36 },
  cyclerDial: { x: 314, y: 160 },
  cyclerRunBtn: { x: 314, y: 185 },
  pipetteRest: { x: 57, y: 376 },
  tipBoxOrigin: { x: 120, y: 330 },
  tipBoxCenter: { x: 157, y: 359 },
  wasteBinOrigin: { x: 218, y: 330 },
  wasteBinCenter: { x: 250, y: 359 },
  nextPortal: { x: 210, y: 448 },
};

const S2_REAGENTS: Array<{
  id: PcrTipState;
  x: number;
  y: number;
  label: string;
  subLabel: LocalizedText;
  capColor: string;
  liquidColor: string;
}> = [
  { id: 'master-mix', x: 58, y: 250, label: 'MM', subLabel: { ar: 'خليط التفاعل', en: 'Master Mix' }, capColor: '#0284C7', liquidColor: '#7DD3FC' },
  { id: 'taq', x: 134, y: 250, label: 'Taq', subLabel: { ar: 'إنزيم Taq', en: 'Taq Enz.' }, capColor: '#0D9488', liquidColor: '#5EEAD4' },
  { id: 'h2o', x: 210, y: 250, label: 'H₂O', subLabel: { ar: 'ماء معقّم', en: 'Nuclease-Free' }, capColor: '#64748B', liquidColor: '#E0F2FE' },
  { id: 'pc-dna', x: 286, y: 250, label: 'PC', subLabel: { ar: 'شاهد موجب', en: 'Pos. Ctrl' }, capColor: '#D97706', liquidColor: '#FCD34D' },
  { id: 'pt-dna', x: 362, y: 250, label: 'Pt', subLabel: { ar: 'DNA المريض', en: 'Patient DNA' }, capColor: '#7C3AED', liquidColor: '#C4B5FD' },
];

const S2_TUBE_CENTERS = S2_ANCHORS.tubeCenters;

const S3_ANCHORS = {
  tankOrigin: { x: 16, y: 20 },
  tankCenter: { x: 138, y: 118 },
  comb: { x: 138, y: 69 },
  socketTop: { x: 138, y: 38 },
  socketBottom: { x: 138, y: 199 },
  powerBtn: { x: 223, y: 200 },
  plugBlackHome: { x: 339, y: 92 },
  plugRedHome: { x: 339, y: 154 },
  wellCenters: {
    ladder: { x: 70, y: 74 },
    ntc: { x: 114, y: 74 },
    pc: { x: 158, y: 74 },
    pt: { x: 202, y: 74 },
  } as Record<GelWellId, { x: number; y: number }>,
  pipetteRest: { x: 57, y: 378 },
  tipBoxOrigin: { x: 120, y: 332 },
  tipBoxCenter: { x: 157, y: 361 },
  wasteBinOrigin: { x: 218, y: 332 },
  wasteBinCenter: { x: 250, y: 361 },
  uvDropTarget: { x: 210, y: 448 },
};

const S3_SAMPLES: Array<{
  id: PcrTipState;
  x: number;
  y: number;
  label: string;
  subLabel: LocalizedText;
  capColor: string;
  liquidColor: string;
}> = [
  { id: 'gel-ladder', x: 68, y: 260, label: 'L', subLabel: { ar: 'مسطّرة DNA', en: 'Ladder' }, capColor: '#0F766E', liquidColor: '#2DD4BF' },
  { id: 'gel-ntc', x: 162, y: 260, label: 'NTC', subLabel: { ar: 'شاهد سلبي', en: 'Neg. Ctrl' }, capColor: '#475569', liquidColor: '#94A3B8' },
  { id: 'gel-pc', x: 256, y: 260, label: 'PC', subLabel: { ar: 'شاهد موجب', en: 'Pos. Ctrl' }, capColor: '#D97706', liquidColor: '#FBBF24' },
  { id: 'gel-pt', x: 350, y: 260, label: 'Pt', subLabel: { ar: 'عيّنة المريض', en: 'Patient' }, capColor: '#7C3AED', liquidColor: '#A78BFA' },
];

const S3_WELL_CENTERS = S3_ANCHORS.wellCenters;

function getTipStatusLabel(tip: PcrTipState, isAr: boolean): string {
  switch (tip) {
    case 'none':
      return isAr ? 'بدون طرف' : 'NONE';
    case 'clean':
      return isAr ? 'طرف معقّم' : 'CLEAN TIP';
    case 'master-mix':
      return isAr ? 'خليط التفاعل' : 'MASTER MIX';
    case 'taq':
      return 'Taq';
    case 'h2o':
      return 'H₂O';
    case 'pc-dna':
      return 'PC DNA';
    case 'pt-dna':
      return 'Pt DNA';
    case 'gel-ladder':
      return 'Ladder';
    case 'gel-ntc':
      return 'NTC';
    case 'gel-pc':
      return 'PC';
    case 'gel-pt':
      return 'Pt';
    default:
      return tip.toUpperCase();
  }
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export const ClinicalPcrGelLab: React.FC<ClinicalPcrGelLabProps> = ({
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

  const makeInitialPcr = useCallback(
    (targetMode: LabMode, targetCase: MolecularCaseId): ClinicalPcrState => {
      const base = createInitialClinicalPcrState(targetMode, targetCase);
      if (hideStandalonePhlebotomy && injectedTubeState) {
        return {
          ...base,
          scene: 'scene1',
          scene1Stage: 'extraction',
          barcodeVerified: true,
          tourniquetApplied: true,
          tourniquetRemoved: true,
          alcoholWiped: true,
          needleInserted: true,
          gauzeApplied: true,
          selectedTube: mapTube(injectedTubeState.tubeType),
          tubeFillPct: 100,
          inversionCount: REQUIRED_EDTA_INVERSIONS,
          hemolyzed: injectedTubeState.hemolyzed,
        };
      }
      return base;
    },
    [hideStandalonePhlebotomy, injectedTubeState]
  );

  const [state, setState] = useState<ClinicalPcrState>(() => {
    const startCase: MolecularCaseId =
      fixedCaseId ?? (initialMode === 'exam' ? selectExamCaseId() : PCR_TRAINING_CASE_IDS[0]);
    return makeInitialPcr(initialMode, startCase);
  });

  useEffect(() => {
    if (journeyMode) return;
    setState((prev) => {
      if (prev.mode === mode) return prev;
      const nextCase: MolecularCaseId =
        fixedCaseId ?? (mode === 'exam' ? selectExamCaseId() : PCR_TRAINING_CASE_IDS[0]);
      return makeInitialPcr(mode, nextCase);
    });
  }, [mode, journeyMode, fixedCaseId, makeInitialPcr]);

  const caseData = useMemo(() => getMolecularCase(state.caseId), [state.caseId]);
  const microUv = useMemo(() => computeMicroUvReadings(state), [state]);
  const gelResult = useMemo(() => computeGelSimulation(state), [state]);
  const evaluation = useMemo(() => evaluateClinicalPcr(state), [state]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<PcrDragItem | null>(null);
  const [dragPt, setDragPt] = useState<{ x: number; y: number } | null>(null);
  const [pipettePos, setPipettePos] = useState<{ x: number; y: number }>(S2_ANCHORS.pipetteRest);
  const [needleRemoved, setNeedleRemoved] = useState<boolean>(Boolean(hideStandalonePhlebotomy));
  const [needleOffset, setNeedleOffset] = useState<{ x: number; y: number } | undefined>(undefined);
  const [flipAngle, setFlipAngle] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [showMeTrigger, setShowMeTrigger] = useState(0);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState<CalcContextValue[]>([]);

  const mixLastYRef = useRef<number | null>(null);
  const mixDirRef = useRef<1 | -1 | 0>(0);
  const mixLastTimeRef = useRef<number>(0);
  const mixDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const mixMovedRef = useRef<boolean>(false);
  const flipTimeoutRef = useRef<number | null>(null);
  const completionFiredRef = useRef(false);

  const triggerGentleFlip = useCallback(() => {
    if (flipTimeoutRef.current) window.clearTimeout(flipTimeoutRef.current);
    labAudio.playClick();
    setFlipAngle(180);
    setState((prev) => ({
      ...prev,
      inversionCount: Math.min(REQUIRED_EDTA_INVERSIONS, prev.inversionCount + 1),
    }));
    flipTimeoutRef.current = window.setTimeout(() => {
      setFlipAngle(0);
      flipTimeoutRef.current = null;
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current) window.clearTimeout(flipTimeoutRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => setToast(msg), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Tourniquet live timer (>60s)
  useEffect(() => {
    if (
      state.scene !== 'scene1' ||
      state.scene1Stage !== 'phlebotomy' ||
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
  }, [state.scene, state.scene1Stage, state.tourniquetApplied, state.tourniquetRemoved]);

  // rAF: Blood fill
  useEffect(() => {
    if (!state.needleInserted || !state.selectedTube || state.tubeFillPct >= 100) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        const next = Math.min(100, prev.tubeFillPct + dt * 48);
        if (next >= 100) done = true;
        return { ...prev, tubeFillPct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.needleInserted, state.selectedTube, state.tubeFillPct >= 100]);

  // rAF: Scene 1B Spin Column Extraction
  useEffect(() => {
    if (!state.extractionSpinning) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        const next = Math.min(100, prev.extractionSpinPct + dt * 44);
        if (next >= 100) {
          done = true;
          labAudio.playSuccess();
          return {
            ...prev,
            extractionSpinning: false,
            extractionSpinPct: 100,
            columnSpun: true,
            dnaEluted: true,
            skippedEthanolWash: !prev.ethanolAdded,
          };
        }
        return { ...prev, extractionSpinPct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.extractionSpinning]);

  // rAF: Scene 2 Thermal Cycler (35 cycles ~4s)
  useEffect(() => {
    if (!state.cyclerRunning) return;
    let rafId = 0;
    let last = performance.now();
    let accum = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      accum += dt * 9.2;
      let done = false;
      setState((prev) => {
        const nextCycle = Math.min(35, Math.floor(accum));
        if (nextCycle >= 35) {
          done = true;
          labAudio.playSuccess();
          return { ...prev, currentCycle: 35, cyclerRunning: false, cyclerComplete: true };
        }
        return nextCycle === prev.currentCycle ? prev : { ...prev, currentCycle: nextCycle };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.cyclerRunning]);

  // rAF: Scene 3 Electrophoresis 100 V Migration (~4s)
  useEffect(() => {
    if (!state.electrophoresisRunning) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setState((prev) => {
        const next = Math.min(100, prev.electrophoresisProgressPct + dt * 28);
        if (next >= 100) {
          done = true;
          labAudio.playSuccess();
          return {
            ...prev,
            electrophoresisProgressPct: 100,
            electrophoresisRunning: false,
            electrophoresisComplete: true,
          };
        }
        return { ...prev, electrophoresisProgressPct: next };
      });
      if (!done) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [state.electrophoresisRunning]);

  const handleModeChange = useCallback(
    (nextMode: LabMode) => {
      setLocalMode(nextMode);
      diagCtx?.setMode(toLabRunMode(nextMode));
      const nextCase: MolecularCaseId =
        nextMode === 'exam' ? selectExamCaseId() : PCR_TRAINING_CASE_IDS[0];
      completionFiredRef.current = false;
      setState(createInitialClinicalPcrState(nextMode, nextCase));
      setNeedleRemoved(false);
      setNeedleOffset(undefined);
      setFlipAngle(0);
      setPipettePos(S2_ANCHORS.pipetteRest);
    },
    [diagCtx]
  );

  const handleReset = useCallback(() => {
    labAudio.playClick();
    completionFiredRef.current = false;
    const nextCase: MolecularCaseId =
      mode === 'exam' ? selectExamCaseId() : state.caseId;
    setState(createInitialClinicalPcrState(mode, nextCase));
    setNeedleRemoved(false);
    setNeedleOffset(undefined);
    setFlipAngle(0);
    setPipettePos(S2_ANCHORS.pipetteRest);
  }, [mode, state.caseId]);

  const handleCaseSelect = useCallback(
    (nextId: MolecularCaseId) => {
      if (mode === 'exam') return;
      labAudio.playClick();
      completionFiredRef.current = false;
      setState(createInitialClinicalPcrState('training', nextId));
      setNeedleRemoved(false);
      setNeedleOffset(undefined);
      setFlipAngle(0);
      setPipettePos(S2_ANCHORS.pipetteRest);
    },
    [mode]
  );

  // Training-only GhostDragCue guidance — 100% driven by ELEMENT_ANCHORS!
  const stepGuidance = useMemo<{
    stepKey: string;
    instruction: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    label?: string;
  } | null>(() => {
    if (state.scene === 'scene1' && state.scene1Stage === 'phlebotomy') {
      if (!state.barcodeVerified) {
        return {
          stepKey: 'pcr-s1-barcode',
          instruction: isAr ? 'انقر باركود المريض لتأكيد الهوية' : 'Tap patient barcode to verify ID',
          from: S1A_ANCHORS.barcode,
          to: S1A_ANCHORS.barcode,
          actionType: 'tap',
        };
      }
      if (!state.tourniquetApplied) {
        return {
          stepKey: 'pcr-s1-tq',
          instruction: isAr ? 'اسحب الرباط الضاغط فوق المرفق' : 'Drag tourniquet onto upper forearm',
          from: S1A_ANCHORS.tourniquetTool,
          to: S1A_ANCHORS.tourniquetOnArm,
          actionType: 'drag',
        };
      }
      if (!state.alcoholWiped) {
        return {
          stepKey: 'pcr-s1-alc',
          instruction: isAr ? 'امسح الوريد بالكحول 70%' : 'Wipe vein with 70% alcohol swab',
          from: S1A_ANCHORS.alcoholTool,
          to: S1A_ANCHORS.vein,
          actionType: 'swirl',
        };
      }
      if (!state.selectedTube) {
        return {
          stepKey: 'pcr-s1-tube',
          instruction: isAr
            ? mode === 'training'
              ? 'اسحب الأنبوب البنفسجي EDTA لاستخلاص DNA'
              : 'اسحب الأنبوب المناسب لفحص PCR'
            : mode === 'training'
              ? 'Drag Purple EDTA tube for DNA extraction'
              : 'Drag the appropriate PCR blood tube',
          from: S1A_ANCHORS.tubes['edta-purple'],
          to: S1A_ANCHORS.drawDockCenter,
          actionType: 'drag',
          label: mode === 'training' ? 'EDTA' : undefined,
        };
      }
      if (!state.needleInserted) {
        return {
          stepKey: 'pcr-s1-needle',
          instruction: isAr ? 'اسحب الإبرة إلى الوريد لسحب الدم' : 'Drag needle into median cubital vein',
          from: S1A_ANCHORS.needleTool,
          to: S1A_ANCHORS.vein,
          actionType: 'drag',
        };
      }
      if (state.tubeFillPct < 100) {
        return {
          stepKey: 'pcr-s1-fill',
          instruction: isAr ? 'جارٍ امتلاء أنبوب الدم الوريدي…' : 'Filling blood tube…',
          from: S1A_ANCHORS.drawDockCenter,
          to: S1A_ANCHORS.drawDockCenter,
          actionType: 'tap',
        };
      }
      if (!state.tourniquetRemoved) {
        return {
          stepKey: 'pcr-s1-tq-off',
          instruction: isAr ? 'فكّ الرباط الضاغط بسحبه بعيداً عن الذراع' : 'Drag tourniquet off the arm now',
          from: S1A_ANCHORS.tourniquetOnArm,
          to: S1A_ANCHORS.tourniquetTool,
          actionType: 'drag',
        };
      }
      if (!needleRemoved) {
        return {
          stepKey: 'pcr-s1-needle-out',
          instruction: isAr ? 'اسحب الإبرة للخارج من الوريد برفق' : 'Pull the needle smoothly out of the vein',
          from: S1A_ANCHORS.vein,
          to: { x: 148, y: 128 },
          actionType: 'drag',
          label: isAr ? 'سحب الإبرة' : 'Pull needle',
        };
      }
      if (!state.gauzeApplied) {
        return {
          stepKey: 'pcr-s1-gauze',
          instruction: isAr ? 'اسحب الشاش المعقم على موضع الوخز' : 'Place sterile gauze on puncture site',
          from: S1A_ANCHORS.gauzeTool,
          to: S1A_ANCHORS.vein,
          actionType: 'drag',
        };
      }
      if (state.inversionCount < REQUIRED_EDTA_INVERSIONS) {
        return {
          stepKey: 'pcr-s1-inv',
          instruction: isAr ? 'انقر أو اسحب الأنبوب عمودياً للقلب (8×)' : 'Tap or swipe tube vertically to invert (8×)',
          from: S1A_ANCHORS.drawDockCenter,
          to: { x: S1A_ANCHORS.drawDockCenter.x, y: S1A_ANCHORS.drawDockCenter.y - 54 },
          actionType: 'drag',
        };
      }
      return {
        stepKey: 'pcr-s1-to-ext',
        instruction: isAr ? 'اسحب الأنبوب المعتدل إلى بوابة استخلاص DNA' : 'Drag upright tube into DNA Extraction bay',
        from: S1A_ANCHORS.drawDockCenter,
        to: S1A_ANCHORS.nextPortal,
        actionType: 'drag',
      };
    }

    if (state.scene === 'scene1' && state.scene1Stage === 'extraction') {
      if (!state.buffyLoaded) {
        return {
          stepKey: 'pcr-ext-buffy',
          instruction: isAr ? 'اسحب أنبوب بافي كوت لعمود السيليكا' : 'Drag Buffy Coat tube onto spin column',
          from: S1B_ANCHORS.reagents['ext-buffy'],
          to: S1B_ANCHORS.spinColumn,
          actionType: 'drag',
        };
      }
      if (!state.lysisAdded) {
        return {
          stepKey: 'pcr-ext-lysis',
          instruction: isAr ? 'أضف محلول التحلّل إلى العمود' : 'Drag Lysis Buffer bottle onto spin column',
          from: S1B_ANCHORS.reagents['ext-lysis'],
          to: S1B_ANCHORS.spinColumn,
          actionType: 'drag',
        };
      }
      if (!state.ethanolAdded) {
        return {
          stepKey: 'pcr-ext-eth',
          instruction: isAr ? 'أضف الإيثانول البارد لغسل البروتينات' : 'Drag Cold Ethanol onto spin column',
          from: S1B_ANCHORS.reagents['ext-ethanol'],
          to: S1B_ANCHORS.spinColumn,
          actionType: 'drag',
        };
      }
      if (!state.extractionBalanceLoaded) {
        return {
          stepKey: 'pcr-ext-bal',
          instruction: isAr ? 'ضع أنبوب موازنة داخل الطارد الدقيق' : 'Drag balance tube into rotor slot',
          from: S1B_ANCHORS.reagents['ext-balance'],
          to: S1B_ANCHORS.rotorBal,
          actionType: 'drag',
        };
      }
      if (!state.dnaEluted) {
        return {
          stepKey: 'pcr-ext-spin',
          instruction: isAr ? 'انقر طرد 12,000×g لاستخلاص DNA' : 'Tap SPIN 12,000g to elute DNA',
          from: S1B_ANCHORS.spinBtn,
          to: S1B_ANCHORS.spinBtn,
          actionType: 'tap',
        };
      }
      if (!state.microUvMeasured) {
        return {
          stepKey: 'pcr-ext-nd',
          instruction: isAr ? 'اسحب أنبوب DNA إلى منصة قارئ النقاوة' : 'Drag eluted DNA tube to Micro-UV pedestal',
          from: S1B_ANCHORS.elutedSlot,
          to: S1B_ANCHORS.uvPedestal,
          actionType: 'drag',
        };
      }
      return {
        stepKey: 'pcr-ext-next',
        instruction: isAr ? 'اسحب أنبوب DNA من القارئ لمنضدة PCR' : 'Drag DNA tube from reader to PCR bench',
        from: S1B_ANCHORS.uvPedestal,
        to: S1B_ANCHORS.nextPortal,
        actionType: 'drag',
      };
    }

    if (state.scene === 'scene2') {
      if (!arePcrMasterMixLoaded(state) || !arePcrTemplatesLoaded(state)) {
        if (state.tipState === 'none') {
          return {
            stepKey: 'pcr-s2-tip',
            instruction: isAr ? 'اسحب الماصّة لعلبة الأطراف لتركيب طرف معقّم' : 'Drag pipette to tip box for fresh tip',
            from: pipettePos,
            to: S2_ANCHORS.tipBoxCenter,
            actionType: 'drag',
          };
        }
        // Choose exact next reagent & target tube
        let targetReagent = S2_REAGENTS[0];
        let targetTube: PcrTubeId = 'ntc';
        if (!state.pcrTubes.ntc.masterMixAdded || !state.pcrTubes.pc.masterMixAdded || !state.pcrTubes.pt.masterMixAdded) {
          targetReagent = S2_REAGENTS.find((r) => r.id === 'master-mix')!;
          targetTube = !state.pcrTubes.ntc.masterMixAdded ? 'ntc' : !state.pcrTubes.pc.masterMixAdded ? 'pc' : 'pt';
        } else if (!state.pcrTubes.ntc.taqAdded || !state.pcrTubes.pc.taqAdded || !state.pcrTubes.pt.taqAdded) {
          targetReagent = S2_REAGENTS.find((r) => r.id === 'taq')!;
          targetTube = !state.pcrTubes.ntc.taqAdded ? 'ntc' : !state.pcrTubes.pc.taqAdded ? 'pc' : 'pt';
        } else if (!state.pcrTubes.ntc.templateAdded) {
          targetReagent = S2_REAGENTS.find((r) => r.id === 'h2o')!;
          targetTube = 'ntc';
        } else if (!state.pcrTubes.pc.templateAdded) {
          targetReagent = S2_REAGENTS.find((r) => r.id === 'pc-dna')!;
          targetTube = 'pc';
        } else {
          targetReagent = S2_REAGENTS.find((r) => r.id === 'pt-dna')!;
          targetTube = 'pt';
        }

        if (state.tipState === 'clean' || state.tipState !== targetReagent.id) {
          if (state.tipState !== 'clean' && state.tipState !== targetReagent.id && (state.tipState === 'pc-dna' || state.tipState === 'pt-dna' || targetReagent.id === 'h2o' || targetReagent.id === 'pc-dna' || targetReagent.id === 'pt-dna')) {
            return {
              stepKey: 'pcr-s2-eject',
              instruction: isAr ? 'ارمِ الطرف المستعمل في سلة النفايات' : 'Eject used tip into waste bin',
              from: pipettePos,
              to: S2_ANCHORS.wasteBinCenter,
              actionType: 'drag',
            };
          }
          return {
            stepKey: `pcr-s2-asp-${targetReagent.id}`,
            instruction: isAr
              ? `اسحب الماصّة لأنبوب ${targetReagent.subLabel.ar}`
              : `Aspirate ${targetReagent.label} reagent tube`,
            from: pipettePos,
            to: { x: targetReagent.x, y: targetReagent.y },
            actionType: 'drag',
          };
        }
        return {
          stepKey: `pcr-s2-disp-${targetReagent.id}-${targetTube}`,
          instruction: isAr
            ? `أضف ${targetReagent.subLabel.ar} في الأنبوب ${targetTube.toUpperCase()}`
            : `Dispense ${targetReagent.label} into ${targetTube.toUpperCase()}`,
          from: pipettePos,
          to: S2_ANCHORS.tubeCenters[targetTube],
          actionType: 'drag',
        };
      }
      if (!state.stripInCycler) {
        return {
          stepKey: 'pcr-s2-strip',
          instruction: isAr ? 'اسحب شريط الأنابيب للمبرمج الحراري' : 'Drag 3-tube strip into thermal cycler',
          from: S2_ANCHORS.stripCenter,
          to: S2_ANCHORS.cyclerSlot,
          actionType: 'drag',
        };
      }
      if (!state.cyclerLidClosed) {
        return {
          stepKey: 'pcr-s2-lid',
          instruction: isAr ? 'اسحب غطاء المبرمج الحراري لإغلاقه' : 'Drag thermal cycler lid shut',
          from: S2_ANCHORS.cyclerLidOpen,
          to: S2_ANCHORS.cyclerSlot,
          actionType: 'drag',
        };
      }
      if (!state.cyclerComplete) {
        return {
          stepKey: 'pcr-s2-run',
          instruction:
            state.annealingTempC !== OPTIMAL_ANNEALING_C
              ? isAr
                ? 'اضبط الحرارة على 58 °C ثم شغّل 35 دورة'
                : 'Dial 58 °C annealing then run 35 cycles'
              : isAr
                ? 'انقر تشغيل 35 دورة لبدء التضخيم'
                : 'Tap RUN 35 CYCLES to amplify DNA',
          from: state.annealingTempC !== OPTIMAL_ANNEALING_C ? S2_ANCHORS.cyclerDial : S2_ANCHORS.cyclerRunBtn,
          to: state.annealingTempC !== OPTIMAL_ANNEALING_C ? S2_ANCHORS.cyclerDial : S2_ANCHORS.cyclerRunBtn,
          actionType: 'tap',
        };
      }
      return {
        stepKey: 'pcr-s2-next',
        instruction: isAr ? 'اسحب الشريط المكتمل من الجهاز إلى الهلام' : 'Drag completed PCR strip to Gel & UV bay',
        from: S2_ANCHORS.cyclerSlot,
        to: S2_ANCHORS.nextPortal,
        actionType: 'drag',
      };
    }

    if (state.scene === 'scene3') {
      if (!state.combRemoved) {
        return {
          stepKey: 'pcr-s3-comb',
          instruction: isAr ? 'اسحب مشط الهلام للأعلى لكشف الآبار' : 'Pull gel comb upward to open wells',
          from: S3_ANCHORS.comb,
          to: { x: S3_ANCHORS.comb.x, y: 12 },
          actionType: 'drag',
        };
      }
      const nextWellOrder: GelWellId[] = ['ladder', 'ntc', 'pc', 'pt'];
      const nextWell = nextWellOrder.find((w) => !state.gelWells[w].loaded);
      if (nextWell) {
        const sample = S3_SAMPLES.find((s) => s.id === `gel-${nextWell}`)!;
        if (state.tipState === 'none') {
          return {
            stepKey: 'pcr-s3-tip',
            instruction: isAr ? 'ركّب طرفاً معقّماً من علبة الأطراف' : 'Mount a fresh sterile tip',
            from: pipettePos,
            to: S3_ANCHORS.tipBoxCenter,
            actionType: 'drag',
          };
        }
        if (state.tipState !== sample.id) {
          if (state.tipState !== 'clean') {
            return {
              stepKey: 'pcr-s3-eject',
              instruction: isAr ? 'ارمِ الطرف المستعمل في سلة النفايات' : 'Eject used tip into waste bin',
              from: pipettePos,
              to: S3_ANCHORS.wasteBinCenter,
              actionType: 'drag',
            };
          }
          return {
            stepKey: `pcr-s3-asp-${nextWell}`,
            instruction: isAr ? `اسحب الماصّة لأنبوب ${sample.subLabel.ar}` : `Aspirate ${sample.label} sample tube`,
            from: pipettePos,
            to: { x: sample.x, y: sample.y },
            actionType: 'drag',
          };
        }
        return {
          stepKey: `pcr-s3-load-${nextWell}`,
          instruction: isAr ? `حمّل ${sample.label} في البئر المخصّص` : `Dispense ${sample.label} into gel well`,
          from: pipettePos,
          to: S3_ANCHORS.wellCenters[nextWell],
          actionType: 'drag',
        };
      }
      if (!isElectrodePolarityCorrect(state) && !isElectrodePolarityReversed(state)) {
        const blackNeeded = state.blackPlugSocket !== 'top';
        return {
          stepKey: 'pcr-s3-plugs',
          instruction: blackNeeded
            ? isAr ? 'صِل القابس الأسود (−) بالمقبس العلوي' : 'Plug Black (−) into top socket'
            : isAr ? 'صِل القابس الأحمر (+) بالمقبس السفلي' : 'Plug Red (+) into bottom socket',
          from: blackNeeded ? S3_ANCHORS.plugBlackHome : S3_ANCHORS.plugRedHome,
          to: blackNeeded ? S3_ANCHORS.socketTop : S3_ANCHORS.socketBottom,
          actionType: 'drag',
        };
      }
      if (!state.electrophoresisComplete) {
        return {
          stepKey: 'pcr-s3-run',
          instruction: isAr ? 'انقر زر 100 V لبدء الرحلان الكهربائي' : 'Tap 100 V switch to start migration',
          from: S3_ANCHORS.powerBtn,
          to: S3_ANCHORS.powerBtn,
          actionType: 'tap',
        };
      }
      if (!state.gelOnUv) {
        return {
          stepKey: 'pcr-s3-uv',
          instruction: isAr ? 'اسحب الهلام إلى جهاز UV للفحص' : 'Drag completed gel onto UV box',
          from: S3_ANCHORS.tankCenter,
          to: S3_ANCHORS.uvDropTarget,
          actionType: 'drag',
        };
      }
      return null;
    }

    return null;
  }, [isAr, mode, needleRemoved, pipettePos, state]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      setDragPt(pt);

      if (activeDrag === 'pipette-s2' || activeDrag === 'pipette-s3') {
        setPipettePos(pt);
      } else if (activeDrag === 'needle-remove') {
        setNeedleOffset({ x: pt.x - S1A_ANCHORS.vein.x, y: pt.y - S1A_ANCHORS.vein.y });
      } else if (activeDrag === 'annealing-dial') {
        const localX = pt.x - S2_ANCHORS.cyclerOrigin.x;
        const pct = Math.max(0, Math.min(1, (localX - 24) / 126));
        const temp = Math.round(42 + pct * 30);
        setState((prev) => ({ ...prev, annealingTempC: temp }));
      } else if (activeDrag === 'uv-ruler') {
        const localY = pt.y - 24;
        const frac = Math.max(0.12, Math.min(0.9, (localY - 38) / 164));
        const bp = migrationFractionToBp(frac);
        setState((prev) => ({ ...prev, rulerBp: bp }));
      } else if (activeDrag === 'filled-tube-mix') {
        const start = mixDragStartRef.current;
        if (start && Math.hypot(pt.x - start.x, pt.y - start.y) > 10) {
          mixMovedRef.current = true;
        }
        // Only perform smooth vertical flip-inversion BEFORE 8× inversions are reached!
        if (state.inversionCount < REQUIRED_EDTA_INVERSIONS) {
          const now = performance.now();
          const prevY = mixLastYRef.current;
          if (prevY != null) {
            const dy = pt.y - prevY;
            const dt = Math.max(16, now - mixLastTimeRef.current);
            const speed = Math.abs(dy) / dt;
            const dir: 1 | -1 | 0 = dy > 14 ? 1 : dy < -14 ? -1 : 0;
            if (dir !== 0 && dir !== mixDirRef.current) {
              mixDirRef.current = dir;
              if (speed > 1.45) {
                setState((prev) => ({
                  ...prev,
                  vigorousShakeCount: prev.vigorousShakeCount + 1,
                  hemolyzed: prev.vigorousShakeCount + 1 >= 2 ? true : prev.hemolyzed,
                }));
                showToast(isAr ? 'تحذير: رجّ عنيف يسبب انحلال الدم!' : 'Warning: vigorous shake causes hemolysis!');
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

      if (activeDrag === 'tourniquet' && dist(pt, S1A_ANCHORS.tourniquetOnArm) < 75) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, tourniquetApplied: true, tourniquetRemoved: false }));
      } else if (activeDrag === 'tourniquet-remove' && (pt.y > 265 || pt.x < 80)) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, tourniquetRemoved: true }));
      } else if (activeDrag === 'alcohol' && dist(pt, S1A_ANCHORS.vein) < 68) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, alcoholWiped: true }));
      } else if (activeDrag.startsWith('tube-') && dist(pt, S1A_ANCHORS.drawDockCenter) < 82) {
        const tid = activeDrag.replace('tube-', '') as VacutainerTubeType;
        labAudio.playClick();
        setState((prev) => ({ ...prev, selectedTube: tid }));
        if (mode === 'training' && tid !== 'edta-purple') {
          showToast(
            isAr
              ? 'تنبيه: استخلاص DNA يتطلب أنبوب EDTA البنفسجي.'
              : 'Tip: DNA extraction & PCR require the Purple EDTA tube.'
          );
        }
      } else if (activeDrag === 'needle' && dist(pt, S1A_ANCHORS.vein) < 72 && state.selectedTube) {
        labAudio.playClick();
        setNeedleRemoved(false);
        setNeedleOffset(undefined);
        setState((prev) => ({
          ...prev,
          needleInserted: true,
          needleInsertedWithoutAlcohol: !prev.alcoholWiped,
        }));
      } else if (activeDrag === 'needle-remove') {
        if (dist(pt, S1A_ANCHORS.vein) > 44 || pt.x < 185 || pt.y < 145) {
          labAudio.playClick();
          setNeedleRemoved(true);
        }
        setNeedleOffset(undefined);
      } else if (activeDrag === 'gauze' && dist(pt, S1A_ANCHORS.vein) < 72) {
        if (!needleRemoved && state.needleInserted) {
          showToast(
            isAr
              ? 'اسحب الإبرة للخارج من الوريد أولاً قبل وضع الشاش.'
              : 'Pull the needle out of the vein before applying gauze.'
          );
        } else {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, gauzeApplied: true }));
        }
      } else if (activeDrag === 'filled-tube-mix') {
        if (dist(pt, S1A_ANCHORS.nextPortal) < 82 && state.tubeFillPct >= 100) {
          labAudio.playSuccess();
          setFlipAngle(0);
          setState((prev) => ({ ...prev, scene1Stage: 'extraction' }));
        } else if (!mixMovedRef.current && state.inversionCount < REQUIRED_EDTA_INVERSIONS) {
          // Simple tap-to-flip triggers smooth vertical 0° <-> 180° inversion
          triggerGentleFlip();
        }
      } else if (activeDrag === 'ext-buffy' && dist(pt, S1B_ANCHORS.spinColumn) < 78) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, buffyLoaded: true }));
      } else if (activeDrag === 'ext-lysis' && dist(pt, S1B_ANCHORS.spinColumn) < 78) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, lysisAdded: true }));
      } else if (activeDrag === 'ext-ethanol' && dist(pt, S1B_ANCHORS.spinColumn) < 78) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, ethanolAdded: true }));
      } else if (activeDrag === 'ext-elution' && dist(pt, S1B_ANCHORS.spinColumn) < 78) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, elutionAdded: true }));
      } else if (activeDrag === 'ext-balance' && dist(pt, S1B_ANCHORS.rotorBal) < 78) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, extractionBalanceLoaded: true }));
      } else if (activeDrag === 'ext-dna-drop') {
        if (state.dnaEluted && !state.microUvMeasured && dist(pt, S1B_ANCHORS.uvPedestal) < 78) {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, microUvLoaded: true, microUvMeasured: true }));
        } else if (state.microUvMeasured && dist(pt, S1B_ANCHORS.nextPortal) < 120) {
          labAudio.playSuccess();
          setPipettePos(S2_ANCHORS.pipetteRest);
          setState((prev) => ({ ...prev, scene: 'scene2', tipState: 'none' }));
        }
      } else if (activeDrag === 'pipette-s2') {
        if (dist(pt, S2_ANCHORS.tipBoxCenter) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'clean', tipsUsedCount: prev.tipsUsedCount + 1 }));
        } else if (dist(pt, S2_ANCHORS.wasteBinCenter) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'none' }));
        } else {
          const hitReagent = S2_REAGENTS.find((r) => dist(pt, { x: r.x, y: r.y }) < 34);
          if (hitReagent) {
            if (state.tipState === 'none') {
              showToast(isAr ? 'ركّب طرفاً معقّماً أولاً!' : 'Mount a fresh sterile tip first!');
            } else {
              labAudio.playClick();
              setState((prev) => ({ ...prev, tipState: hitReagent.id }));
            }
          } else {
            const hitTube = (Object.keys(S2_TUBE_CENTERS) as PcrTubeId[]).find(
              (id) => dist(pt, S2_TUBE_CENTERS[id]) < 34
            );
            if (hitTube && state.tipState !== 'none' && state.tipState !== 'clean') {
              const reagent = state.tipState;
              if (mode === 'training' && (reagent === 'pc-dna' || reagent === 'pt-dna') && hitTube === 'ntc') {
                showToast(isAr ? 'حظر في التدريب: بدّل الطرف قبل لمس NTC!' : 'Training guard: eject tip before NTC!');
              } else {
                labAudio.playClick();
                setState((prev) => {
                  const t = { ...prev.pcrTubes[hitTube] };
                  if (reagent === 'master-mix') t.masterMixAdded = true;
                  else if (reagent === 'taq') t.taqAdded = true;
                  else if (reagent === 'h2o') {
                    t.templateAdded = true;
                    t.templateSource = 'h2o';
                  } else if (reagent === 'pc-dna' || reagent === 'pt-dna') {
                    t.templateAdded = true;
                    t.templateSource = reagent;
                    if (hitTube === 'ntc') {
                      t.contaminatedByPositive = true;
                    }
                  }
                  return {
                    ...prev,
                    reusedTipEvents:
                      hitTube === 'ntc' && (reagent === 'pc-dna' || reagent === 'pt-dna')
                        ? prev.reusedTipEvents + 1
                        : prev.reusedTipEvents,
                    pcrTubes: { ...prev.pcrTubes, [hitTube]: t },
                  };
                });
              }
            }
          }
        }
      } else if (activeDrag === 'pcr-strip') {
        if (!state.stripInCycler && dist(pt, S2_ANCHORS.cyclerSlot) < 88) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, stripInCycler: true }));
        } else if (state.cyclerComplete && dist(pt, S2_ANCHORS.nextPortal) < 115) {
          labAudio.playSuccess();
          setPipettePos(S3_ANCHORS.pipetteRest);
          setState((prev) => ({ ...prev, scene: 'scene3', tipState: 'none' }));
        }
      } else if (activeDrag === 'cycler-lid' && pt.y > 54) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, cyclerLidClosed: true }));
      } else if (activeDrag === 'gel-comb' && pt.y < 36) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, combRemoved: true }));
      } else if (activeDrag === 'pipette-s3') {
        if (dist(pt, S3_ANCHORS.tipBoxCenter) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'clean', tipsUsedCount: prev.tipsUsedCount + 1 }));
        } else if (dist(pt, S3_ANCHORS.wasteBinCenter) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'none' }));
        } else {
          const hitSample = S3_SAMPLES.find((s) => dist(pt, { x: s.x, y: s.y }) < 34);
          if (hitSample) {
            if (state.tipState === 'none') {
              showToast(isAr ? 'ركّب طرفاً معقّماً أولاً!' : 'Mount a fresh tip first!');
            } else {
              labAudio.playClick();
              setState((prev) => ({ ...prev, tipState: hitSample.id }));
            }
          } else {
            const hitWell = (Object.keys(S3_WELL_CENTERS) as GelWellId[]).find(
              (id) => dist(pt, S3_WELL_CENTERS[id]) < 32
            );
            if (hitWell && state.combRemoved && state.tipState.startsWith('gel-')) {
              const source = state.tipState.replace('gel-', '') as GelWellId;
              labAudio.playClick();
              setState((prev) => ({
                ...prev,
                gelWells: { ...prev.gelWells, [hitWell]: { loaded: true, source } },
              }));
            } else if (hitWell && !state.combRemoved) {
              showToast(isAr ? 'اسحب مشط الهلام للأعلى أولاً!' : 'Pull the gel comb out first!');
            }
          }
        }
      } else if (activeDrag === 'plug-black') {
        if (dist(pt, S3_ANCHORS.socketTop) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, blackPlugSocket: 'top' }));
        } else if (dist(pt, S3_ANCHORS.socketBottom) < 48) {
          if (mode === 'training') {
            showToast(isAr ? 'الأسود (−) يُوصل بالأعلى قرب الآبار (Run to Red).' : 'Black (−) belongs at the top well end (Run to Red).');
          } else {
            labAudio.playClick();
            setState((prev) => ({ ...prev, blackPlugSocket: 'bottom' }));
          }
        }
      } else if (activeDrag === 'plug-red') {
        if (dist(pt, S3_ANCHORS.socketBottom) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, redPlugSocket: 'bottom' }));
        } else if (dist(pt, S3_ANCHORS.socketTop) < 48) {
          if (mode === 'training') {
            showToast(isAr ? 'الأحمر (+) يُوصل بالأسفل بعيداً عن الآبار!' : 'Red (+) belongs at the far bottom socket!');
          } else {
            labAudio.playClick();
            setState((prev) => ({ ...prev, redPlugSocket: 'top' }));
          }
        }
      } else if (activeDrag === 'gel-slab' && state.electrophoresisComplete && pt.y > 240) {
        labAudio.playSuccess();
        setState((prev) => ({ ...prev, gelOnUv: true }));
      }

      mixLastYRef.current = null;
      mixDirRef.current = 0;
      mixDragStartRef.current = null;
      mixMovedRef.current = false;
      setActiveDrag(null);
      setDragPt(null);
    },
    [activeDrag, isAr, mode, needleRemoved, showToast, state, triggerGentleFlip]
  );

  const startDrag = useCallback(
    (item: PcrDragItem) => (e: React.PointerEvent) => {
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

  const handleExtractionSpin = useCallback(() => {
    if (!state.buffyLoaded) {
      showToast(isAr ? 'أضف Buffy Coat أولاً!' : 'Load Buffy Coat first!');
      return;
    }
    if (!state.extractionBalanceLoaded && mode === 'training') {
      showToast(isAr ? 'ضع أنبوب موازنة في الطارد أولاً!' : 'Load counterbalance tube first!');
      return;
    }
    labAudio.playClick();
    setState((prev) => ({
      ...prev,
      extractionSpinning: true,
      unbalancedExtractionSpin: !prev.extractionBalanceLoaded,
      skippedEthanolWash: !prev.ethanolAdded,
    }));
  }, [isAr, mode, showToast, state.buffyLoaded, state.extractionBalanceLoaded]);

  const handleRunCycler = useCallback(() => {
    if (!state.stripInCycler || !state.cyclerLidClosed) {
      showToast(isAr ? 'أدخل الشريط وأغلق الغطاء أولاً!' : 'Load PCR strip and shut lid first!');
      return;
    }
    labAudio.playClick();
    setState((prev) => ({ ...prev, cyclerRunning: true, currentCycle: 1 }));
  }, [isAr, showToast, state.cyclerLidClosed, state.stripInCycler]);

  const handleRunElectrophoresis = useCallback(() => {
    if (!state.blackPlugSocket || !state.redPlugSocket) {
      showToast(isAr ? 'صِل القابسين الأسود والأحمر أولاً!' : 'Plug both Black (−) and Red (+) leads first!');
      return;
    }
    labAudio.playClick();
    setState((prev) => ({ ...prev, electrophoresisRunning: true }));
  }, [isAr, showToast, state.blackPlugSocket, state.redPlugSocket]);

  const handleSubmitReport = useCallback(() => {
    if (!state.labVerdictChoice || !state.clinicalActionChoice) {
      showToast(
        isAr
          ? 'اختر قرار المختبر والقرار السريري قبل التسليم.'
          : 'Select both the Lab Verdict and Clinical Action first.'
      );
      return;
    }
    const next = { ...state, submitted: true };
    const result = evaluateClinicalPcr(next);
    setState(next);
    if (result.passed) labAudio.playSuccess();
    else labAudio.playClick();
    if (!completionFiredRef.current) {
      completionFiredRef.current = true;
      onCompleted(result.score, result.passed);
      if (onJourneyRoomComplete) {
        const uv = computeMicroUvReadings(next);
        const gel = computeGelSimulation(next);
        onJourneyRoomComplete({
          score: result.score,
          passed: result.passed,
          tubeUsed: injectedTubeState?.tubeType ?? (next.selectedTube === 'heparin-green' ? 'green-heparin' : next.selectedTube === 'sst-yellow' ? 'yellow-sst' : 'purple-edta'),
          purityRatio: uv.purityRatio,
          concNgUl: uv.concNgUl,
          patientBandsBp: gel.pt.bands.map((b) => b.bp),
          verdict: next.labVerdictChoice,
          clinicalDecision: next.clinicalActionChoice,
          errors: result.autopsyFindings.map((a) => a.title[lang]),
        });
      }
    }
  }, [injectedTubeState?.tubeType, isAr, lang, onCompleted, onJourneyRoomComplete, showToast, state]);

  const calcChips: CalcContextValue[] = useMemo(
    () => [
      { label: 'A₂₆₀', value: microUv.a260.toFixed(2) },
      { label: 'A₂₈₀', value: microUv.a280.toFixed(2) },
      { label: 'ng/µL', value: microUv.concNgUl.toFixed(1) },
    ],
    [microUv]
  );

  const isZeroScroll = state.scene !== 'scene4';

  return (
    <div
      data-testid="clinical-pcr-electrophoresis-lab"
      className={`${
        isZeroScroll ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      } flex flex-col bg-slate-50 text-slate-900 select-none`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Top Bar */}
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
              {isAr ? 'PCR والرحلان' : 'DNA Extraction, PCR & Gel Electrophoresis'}
            </h1>
            <p className="text-[10px] font-semibold text-slate-500 truncate">
              {caseData.patientName[lang]} ({caseData.patientAge[lang]}) •{' '}
              <ChemText className="font-mono">{caseData.pcr.targetCode}</ChemText>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <LabModeToggle
            labMode={mode}
            onLabModeChange={handleModeChange}
            compact
            hideCalculatorButton
            testIdPrefix="pcr-clinical-mode"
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
            <Calculator className="w-4 h-4 text-violet-700" />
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
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-violet-700" />}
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

      {/* Scene Tabs (clean 4-tab bar, no clipped case pills at 390px) */}
      <nav className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-4 py-1.5 flex items-center justify-between sm:justify-start gap-1">
        {SCENE_TABS.map((tab) => {
          const active = state.scene === tab.id;
          const disabled =
            tab.id === 'scene4' && !state.gelOnUv && mode === 'exam';
          return (
            <button
              key={tab.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                labAudio.playClick();
                setState((prev) => ({ ...prev, scene: tab.id }));
              }}
              className={`min-w-0 flex-1 sm:flex-initial px-1.5 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-bold whitespace-nowrap truncate cursor-pointer ${
                active
                  ? 'bg-violet-600 text-white'
                  : disabled
                    ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <span className="font-mono tabular-nums">{tab.num}.</span> {tab.title[lang]}
            </button>
          );
        })}
      </nav>

      {/* PinnedStepBanner (Scenes 1–3) */}
      {isZeroScroll && stepGuidance && (
        <div className="shrink-0 px-2.5 pt-1.5">
          <PinnedStepBanner
            mode={mode}
            isAr={isAr}
            tone="purple"
            instruction={renderChemBidi(stepGuidance.instruction, isAr, 'font-mono')}
            onShowMe={() => setShowMeTrigger((v) => v + 1)}
            testId="pcr-clinical-step-banner"
            showMeTestId="pcr-clinical-show-me"
          />
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-slate-900 text-white px-3.5 py-2 text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* ================= SCENES 1–3: ZERO-SCROLL SVG WORKBENCH ================= */}
      {isZeroScroll ? (
        <main className="flex-1 min-h-0 flex flex-col items-center justify-start px-1.5 pt-1 pb-1.5 sm:px-2 sm:pt-1.5 gap-1 overflow-hidden">
          {/* Training-only Case Switcher pills directly above Patient Card */}
          {mode === 'training' && !fixedCaseId && (
            <div className="shrink-0 w-full max-w-[460px] flex items-center justify-center gap-1.5">
              {PCR_TRAINING_CASE_IDS.map((cid) => {
                const c = getMolecularCase(cid);
                const selected = state.caseId === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    data-testid={`pcr-case-${cid}`}
                    onClick={() => handleCaseSelect(cid)}
                    className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      selected
                        ? 'border-violet-600 bg-violet-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {renderChemBidi(c.pcr.shortLabel[lang], isAr, 'font-mono')}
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
            {/* ---------------- SCENE 1A: PHLEBOTOMY ---------------- */}
            {state.scene === 'scene1' && state.scene1Stage === 'phlebotomy' && (
              <g>
                <g
                  data-testid="pcr-barcode-check"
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
                    stroke={state.barcodeVerified ? '#16A34A' : '#7C3AED'}
                    strokeWidth="2"
                  />
                  <text
                    x={isAr ? 294 : 34}
                    y="36"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="11.5"
                    fontWeight="900"
                    fill="#0F172A"
                  >
                    {caseData.patientName[lang]} — {caseData.patientAge[lang]}
                  </text>
                  <text
                    x={isAr ? 294 : 34}
                    y="53"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction="ltr"
                    fontSize="9.2"
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                    fill="#475569"
                  >
                    {caseData.mrn} • {caseData.pcr.targetCode}
                  </text>
                  <text
                    x={isAr ? 294 : 34}
                    y="69"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="8.2"
                    fontWeight="600"
                    fill="#64748B"
                  >
                    {caseData.keyClues[0][lang]}
                  </text>
                  <g transform="translate(306, 24)">
                    <rect x="0" y="0" width="80" height="32" rx="5" fill={state.barcodeVerified ? '#DCFCE7' : '#F1F5F9'} stroke="#94A3B8" strokeWidth="1" />
                    {[6, 12, 16, 22, 28, 34, 40, 47, 54, 62, 70].map((bx, i) => (
                      <line key={bx} x1={bx} y1="6" x2={bx} y2="26" stroke="#0F172A" strokeWidth={i % 3 === 0 ? 2.4 : 1.2} />
                    ))}
                    <text
                      x="40"
                      y="45"
                      textAnchor="middle"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="plaintext"
                      fontSize="7.8"
                      fontWeight="800"
                      fill={state.barcodeVerified ? '#15803D' : '#6D28D9'}
                    >
                      {state.barcodeVerified ? (isAr ? 'تم التحقق ✓' : 'VERIFIED ✓') : (isAr ? 'انقر للتحقق' : 'TAP TO SCAN')}
                    </text>
                  </g>
                </g>

                <PhlebotomyArmSVG
                  x={S1A_ANCHORS.armOrigin.x}
                  y={S1A_ANCHORS.armOrigin.y}
                  tourniquetApplied={state.tourniquetApplied}
                  tourniquetRemoved={state.tourniquetRemoved}
                  tourniquetSeconds={state.tourniquetSeconds}
                  alcoholWiped={state.alcoholWiped}
                  needleInserted={state.needleInserted}
                  needleRemoved={needleRemoved}
                  canRemoveNeedle={state.tubeFillPct >= 100 && state.tourniquetRemoved && !needleRemoved}
                  needleOffset={needleOffset}
                  onNeedlePointerDown={
                    state.needleInserted && !needleRemoved ? startDrag('needle-remove') : undefined
                  }
                  bloodFlash={state.tubeFillPct > 4}
                  gauzeApplied={state.gauzeApplied}
                  isAr={isAr}
                  highlightZone={
                    !state.tourniquetApplied && state.barcodeVerified
                      ? 'tourniquet'
                      : state.tourniquetApplied && !state.needleInserted
                        ? 'vein'
                        : state.tubeFillPct >= 100 && state.tourniquetRemoved && !needleRemoved
                          ? 'remove-needle'
                          : null
                  }
                />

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

                {/* Vacutainer Draw Dock */}
                <g transform={`translate(${S1A_ANCHORS.drawDockOrigin.x}, ${S1A_ANCHORS.drawDockOrigin.y})`}>
                  <rect
                    x="0"
                    y="0"
                    width="82"
                    height="100"
                    rx="12"
                    fill="#F8FAFC"
                    stroke={state.selectedTube ? '#7C3AED' : '#0284C7'}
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
                      const readyToTransfer = state.inversionCount >= REQUIRED_EDTA_INVERSIONS;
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
                          style={{
                            cursor: canMixOrDrag ? 'grab' : 'default',
                          }}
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
                          {/* Subtle hit target for smooth tap/swipe inversion */}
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

                {/* Status Box */}
                <g transform="translate(22, 250)">
                  <rect x="0" y="0" width="240" height="62" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <text
                    x={isAr ? 226 : 14}
                    y="18"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="9.8"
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
                    fontSize="9.2"
                    fontWeight="700"
                    fill="#6D28D9"
                  >
                    {isAr ? (
                      <>
                        {'الامتلاء: '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">{`${Math.round(state.tubeFillPct)}%`}</tspan>
                        {' • القلب: '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">{`${state.inversionCount}/${REQUIRED_EDTA_INVERSIONS}`}</tspan>
                      </>
                    ) : (
                      `Fill: ${Math.round(state.tubeFillPct)}%  •  Invert: ${state.inversionCount}/${REQUIRED_EDTA_INVERSIONS}`
                    )}
                  </text>
                  <text
                    x={isAr ? 226 : 14}
                    y="51"
                    textAnchor={isAr ? 'end' : 'start'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                    fontSize="8.2"
                    fontWeight="700"
                    fill={state.hemolyzed ? '#DC2626' : '#475569'}
                  >
                    {state.hemolyzed
                      ? isAr
                        ? '⚠ تم رصد انحلال دموي'
                        : '⚠ Hemolysis detected'
                      : state.inversionCount >= REQUIRED_EDTA_INVERSIONS
                        ? isAr
                          ? 'اسحب الأنبوب المعتدل لبوابة استخلاص DNA'
                          : 'Drag upright tube to DNA Extraction'
                        : state.gauzeApplied
                          ? isAr
                            ? 'انقر أو اسحب الأنبوب عمودياً للقلب (8×)'
                            : 'Tap/swipe tube vertically to invert (8×)'
                          : state.tubeFillPct >= 100 && state.tourniquetRemoved && !needleRemoved
                            ? isAr
                              ? 'اسحب الإبرة للخارج قبل وضع الشاش'
                              : 'Pull needle out before applying gauze'
                            : isAr
                              ? 'اتبع تسلسل السحب الآمن خطوة بخطوة'
                              : 'Follow safe venipuncture sequence'}
                  </text>
                </g>

                {/* Tool Row: Real Phlebotomy Tool SVGs (dashed slot while airborne) */}
                <rect x="16" y="318" width="388" height="62" rx="12" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />
                {activeDrag === 'tourniquet' && dragPt ? (
                  <EmptyDashedSlotSVG x={S1A_ANCHORS.tourniquetTool.x} y={S1A_ANCHORS.tourniquetTool.y} w={56} h={28} rx={8} isAr={isAr} />
                ) : (
                  <TourniquetBandSVG
                    x={S1A_ANCHORS.tourniquetTool.x}
                    y={S1A_ANCHORS.tourniquetTool.y}
                    opacity={state.tourniquetApplied && !state.tourniquetRemoved ? 0.35 : 1}
                    isAr={isAr}
                    onPointerDown={startDrag('tourniquet')}
                    testId="pcr-tool-tourniquet"
                  />
                )}
                {activeDrag === 'alcohol' && dragPt ? (
                  <EmptyDashedSlotSVG x={S1A_ANCHORS.alcoholTool.x} y={S1A_ANCHORS.alcoholTool.y} w={42} h={30} rx={6} isAr={isAr} />
                ) : (
                  <AlcoholSwabSVG
                    x={S1A_ANCHORS.alcoholTool.x}
                    y={S1A_ANCHORS.alcoholTool.y}
                    isAr={isAr}
                    onPointerDown={startDrag('alcohol')}
                    testId="pcr-tool-alcohol"
                  />
                )}
                {activeDrag === 'needle' && dragPt ? (
                  <EmptyDashedSlotSVG x={S1A_ANCHORS.needleTool.x} y={S1A_ANCHORS.needleTool.y} w={58} h={26} rx={7} isAr={isAr} />
                ) : (
                  <ButterflyNeedleSVG
                    x={S1A_ANCHORS.needleTool.x}
                    y={S1A_ANCHORS.needleTool.y}
                    opacity={state.needleInserted && !needleRemoved ? 0.35 : 1}
                    isAr={isAr}
                    onPointerDown={startDrag('needle')}
                    testId="pcr-tool-needle"
                  />
                )}
                {activeDrag === 'gauze' && dragPt ? (
                  <EmptyDashedSlotSVG x={S1A_ANCHORS.gauzeTool.x} y={S1A_ANCHORS.gauzeTool.y} w={40} h={30} rx={6} isAr={isAr} />
                ) : (
                  <SterileGauzeSVG
                    x={S1A_ANCHORS.gauzeTool.x}
                    y={S1A_ANCHORS.gauzeTool.y}
                    opacity={state.gauzeApplied ? 0.35 : 1}
                    isAr={isAr}
                    onPointerDown={startDrag('gauze')}
                    testId="pcr-tool-gauze"
                  />
                )}

                {/* 3 Vacutainer Tubes (drawn or airborne tube becomes an empty dashed slot — zero duplicate!) */}
                <rect x="16" y="390" width="246" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {VACUTAINER_ORDER.map((tid) => {
                  const tx = S1A_ANCHORS.tubes[tid].x;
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
                    <g key={tid} style={getPhysicalDragStyle(false, 'grab')} onPointerDown={startDrag(`tube-${tid}`)}>
                      <VacutainerTubeSVG
                        type={tid}
                        x={tx}
                        y={398}
                        scale={0.78}
                      />
                      <text x={tx} y="479" textAnchor="middle" fontSize="8" fontWeight="800" fill="#334155" direction="ltr">
                        {VACUTAINER_TUBES[tid].capLabel}
                      </text>
                    </g>
                  );
                })}

                <g data-testid="pcr-s1a-next-portal">
                  <rect
                    x="274"
                    y="390"
                    width="130"
                    height="98"
                    rx="14"
                    fill={state.inversionCount >= REQUIRED_EDTA_INVERSIONS ? '#F5F3FF' : '#F8FAFC'}
                    stroke={state.inversionCount >= REQUIRED_EDTA_INVERSIONS ? '#7C3AED' : '#94A3B8'}
                    strokeWidth="2"
                    strokeDasharray="6 3"
                  />
                  <text x="339" y="434" textAnchor="middle" fontSize="10.2" fontWeight="900" fill="#5B21B6" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {isAr ? (
                      <>
                        {'استخلاص '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">DNA</tspan>
                        {' ←'}
                      </>
                    ) : (
                      'Extract DNA →'
                    )}
                  </text>
                  <text x="339" y="452" textAnchor="middle" fontSize="8.4" fontWeight="700" fill="#64748B" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {isAr ? 'اسحب الأنبوب هنا' : 'Drop mixed tube'}
                  </text>
                </g>

                {/* Free-dragging upright filled tube overlay (1:1 finger tracking straight to Extraction portal!) */}
                {activeDrag === 'filled-tube-mix' && state.selectedTube && state.inversionCount >= REQUIRED_EDTA_INVERSIONS && dragPt && (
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

            {/* ---------------- SCENE 1B: SPIN COLUMN & MICRO-UV ---------------- */}
            {state.scene === 'scene1' && state.scene1Stage === 'extraction' && (
              <g>
                <text
                  x="210"
                  y="30"
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="900"
                  fill="#0F172A"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr ? (
                    <>
                      {'استخلاص '}
                      <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">DNA</tspan>
                      {' وقياس النقاء ('}
                      <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">Micro-UV</tspan>
                      {')'}
                    </>
                  ) : (
                    'DNA Spin-Column Extraction & Micro-UV'
                  )}
                </text>

                <g onPointerDown={handleExtractionSpin}>
                  <SpinColumnExtractionSVG
                    x={S1B_ANCHORS.benchOrigin.x}
                    y={S1B_ANCHORS.benchOrigin.y}
                    buffyLoaded={state.buffyLoaded}
                    lysisAdded={state.lysisAdded}
                    ethanolAdded={state.ethanolAdded}
                    elutionAdded={state.elutionAdded}
                    dnaEluted={state.dnaEluted}
                    spinning={state.extractionSpinning}
                    spinPct={state.extractionSpinPct}
                    balanceLoaded={state.extractionBalanceLoaded}
                    isAr={isAr}
                  />
                </g>

                <MicroUvMiniSVG
                  x={S1B_ANCHORS.uvOrigin.x}
                  y={S1B_ANCHORS.uvOrigin.y}
                  loaded={state.microUvLoaded}
                  measured={state.microUvMeasured}
                  readings={microUv}
                  isAr={isAr}
                />

                {/* Pop-up rack slot for the single continuous Eluted DNA microtube */}
                <g pointerEvents="none">
                  <rect
                    x="30"
                    y="200"
                    width="376"
                    height="82"
                    rx="14"
                    fill="#F0FDFA"
                    stroke={state.dnaEluted ? '#0D9488' : '#CBD5E1'}
                    strokeWidth="1.4"
                    strokeDasharray={state.dnaEluted ? undefined : '5 3'}
                  />
                  <text
                    x={isAr ? 392 : 44}
                    y="222"
                    textAnchor={isAr ? 'end' : 'start'}
                    fontSize="8.5"
                    fontWeight="800"
                    fill={state.dnaEluted ? '#0F766E' : '#64748B'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {state.microUvMeasured
                      ? isAr
                        ? 'اسحب أنبوب الـ DNA من منصة القارئ إلى الأسفل لمنضدة PCR'
                        : 'Drag DNA microtube off the pedestal to Scene 2 below'
                      : state.dnaEluted
                        ? isAr
                          ? 'جاهز: اسحب أنبوب DNA إلى منصة قارئ النقاوة UV'
                          : 'Ready: drag eluted DNA tube to Micro-UV pedestal'
                        : isAr
                          ? 'سيظهر أنبوب DNA المستخلص هنا بعد الطرد المركزي'
                          : 'Eluted DNA microtube pops up here after spinning'}
                  </text>
                  <text
                    x={isAr ? 392 : 44}
                    y="238"
                    textAnchor={isAr ? 'end' : 'start'}
                    fontSize="7.8"
                    fontWeight="700"
                    fill="#64748B"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? (
                      <>
                        {'الخطوة: أضف الكواشف للعمود ← الموازنة ← طرد '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">12,000×g</tspan>
                      </>
                    ) : (
                      'Add reagents to column → Balance → Spin 12,000g'
                    )}
                  </text>
                </g>

                {/* Reagents Row: Authentic SVG Tubes & Screw-Cap Bottles (dashed slot when airborne) */}
                <rect x="18" y="294" width="384" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {S1B_REAGENT_SPECS.map((v) => {
                  const home = S1B_ANCHORS.reagents[v.id];
                  const isDragging = activeDrag === v.id && dragPt;
                  const done =
                    v.id === 'ext-buffy'
                      ? state.buffyLoaded
                      : v.id === 'ext-lysis'
                        ? state.lysisAdded
                        : v.id === 'ext-ethanol'
                          ? state.ethanolAdded
                          : v.id === 'ext-elution'
                            ? state.elutionAdded
                            : state.extractionBalanceLoaded;
                  if (isDragging) {
                    return (
                      <EmptyDashedSlotSVG
                        key={v.id}
                        x={home.x}
                        y={home.y}
                        w={32}
                        h={48}
                        rx={8}
                        label={v.code}
                        isAr={false}
                      />
                    );
                  }
                  return v.kind === 'bottle' ? (
                    <ReagentScrewBottleSVG
                      key={v.id}
                      x={home.x}
                      y={home.y}
                      capColor={v.capColor}
                      bodyColor={v.bodyColor ?? '#F8FAFC'}
                      liquidColor={v.liquidColor}
                      code={v.code}
                      subLabel={v.subLabel[lang]}
                      isAr={isAr}
                      done={done}
                      testId={`ext-reagent-${v.id}`}
                      onPointerDown={startDrag(v.id)}
                    />
                  ) : (
                    <MicrocentrifugeTubeSVG
                      key={v.id}
                      x={home.x}
                      y={home.y}
                      capColor={v.capColor}
                      liquidColor={v.liquidColor}
                      code={v.code}
                      subLabel={v.subLabel[lang]}
                      isAr={isAr}
                      done={done}
                      testId={`ext-reagent-${v.id}`}
                      onPointerDown={startDrag(v.id)}
                    />
                  );
                })}

                {/* Portal to Scene 2 PCR Setup */}
                <g data-testid="pcr-s1b-next-portal">
                  <rect
                    x="24"
                    y="408"
                    width="372"
                    height="74"
                    rx="14"
                    fill={state.microUvMeasured ? '#F5F3FF' : '#F8FAFC'}
                    stroke={state.microUvMeasured ? '#7C3AED' : '#94A3B8'}
                    strokeWidth="2"
                    strokeDasharray="6 3"
                  />
                  <text
                    x="210"
                    y="439"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="900"
                    fill={state.microUvMeasured ? '#5B21B6' : '#64748B'}
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {isAr ? (
                      <>
                        {'اسحب أنبوب الـ '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">DNA</tspan>
                        {' إلى منضدة '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">PCR</tspan>
                        {' ←'}
                      </>
                    ) : (
                      'Drag DNA Microtube to Scene 2 PCR Setup →'
                    )}
                  </text>
                  <text
                    x="210"
                    y="460"
                    textAnchor="middle"
                    fontSize="8.8"
                    fontWeight="700"
                    fill="#475569"
                    direction={isAr && !state.microUvMeasured ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {state.microUvMeasured
                      ? `A₂₆₀=${microUv.a260.toFixed(2)}  •  A₂₈₀=${microUv.a280.toFixed(2)}  •  ${microUv.concNgUl.toFixed(1)} ng/µL`
                      : isAr
                        ? 'اقرأ النقاوة أولاً'
                        : 'Read Micro-UV first'}
                  </text>
                </g>

                {/* SINGLE CONTINUOUS DRAGGABLE Eluted DNA Microtube (dashed slot when airborne, hoisted above portals!) */}
                {state.dnaEluted &&
                  (activeDrag === 'ext-dna-drop' && dragPt ? (
                    <EmptyDashedSlotSVG
                      x={state.microUvMeasured ? S1B_ANCHORS.uvPedestal.x : S1B_ANCHORS.elutedSlot.x}
                      y={state.microUvMeasured ? S1B_ANCHORS.uvPedestal.y - 6 : S1B_ANCHORS.elutedSlot.y}
                      w={28}
                      h={46}
                      rx={8}
                      label="DNA"
                      isAr={false}
                    />
                  ) : (
                    <MicrocentrifugeTubeSVG
                      x={state.microUvMeasured ? S1B_ANCHORS.uvPedestal.x : S1B_ANCHORS.elutedSlot.x}
                      y={state.microUvMeasured ? S1B_ANCHORS.uvPedestal.y - 6 : S1B_ANCHORS.elutedSlot.y}
                      capColor="#0D9488"
                      liquidColor="#38BDF8"
                      code="DNA"
                      subLabel={
                        state.microUvMeasured
                          ? isAr
                            ? 'مقروء ✓'
                            : 'Read ✓'
                          : isAr
                            ? 'DNA نقي'
                            : 'Eluted DNA'
                      }
                      fillPct={58}
                      isAr={isAr}
                      glow={mode === 'training'}
                      scale={state.microUvMeasured ? 0.78 : 0.92}
                      testId="eluted-dna-drop"
                      onPointerDown={startDrag('ext-dna-drop')}
                    />
                  ))}
              </g>
            )}

            {/* ---------------- SCENE 2: ICE-BLOCK PCR & THERMAL CYCLER ---------------- */}
            {state.scene === 'scene2' && (
              <g>
                {/* Band 1 Left Top: 0–4 °C Ice Block PCR Strip */}
                {!state.stripInCycler ? (
                  <g onPointerDown={startDrag('pcr-strip')} style={{ cursor: 'grab' }}>
                    <IceBlockPcrRackSVG
                      x={activeDrag === 'pcr-strip' && dragPt ? dragPt.x - 99 : S2_ANCHORS.stripOrigin.x}
                      y={activeDrag === 'pcr-strip' && dragPt ? dragPt.y - 50 : S2_ANCHORS.stripOrigin.y}
                      tubes={state.pcrTubes}
                      isAr={isAr}
                    />
                  </g>
                ) : (
                  <g transform={`translate(${S2_ANCHORS.stripOrigin.x}, ${S2_ANCHORS.stripOrigin.y + 18})`}>
                    <rect x="0" y="0" width="198" height="84" rx="12" fill="#F0FDF4" stroke="#16A34A" strokeWidth="1.6" strokeDasharray="5 3" />
                    <text x="99" y="38" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#15803D" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                      {state.cyclerComplete
                        ? isAr
                          ? 'اكتمل التضخيم ✓'
                          : 'Amplification Complete ✓'
                        : isAr
                          ? 'الشريط داخل المبرمج الحراري'
                          : 'Strip loaded in Thermal Cycler'}
                    </text>
                    <text x="99" y="56" textAnchor="middle" fontSize="7.8" fontWeight="700" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                      {state.cyclerComplete
                        ? isAr
                          ? 'اسحب الشريط من الجهاز للأسفل'
                          : 'Drag strip off cycler below'
                        : isAr
                          ? 'أغلق الغطاء واضبط الحرارة وشغّل'
                          : 'Shut lid, dial 58 °C & run'}
                    </text>
                  </g>
                )}

                {/* Band 1 Left Lower: Localized Tip & Temperature Summary */}
                <rect x="14" y="136" width="198" height="66" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.3" />
                <text x="113" y="156" textAnchor="middle" fontSize="8.4" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                  {isAr ? 'حالة الطرف:' : 'Active Tip:'}
                </text>
                <text x="113" y="175" textAnchor="middle" fontSize="10" fontWeight="900" fill="#0F172A" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                  {getTipStatusLabel(state.tipState, isAr)}
                </text>
                <text
                  x="113"
                  y="193"
                  textAnchor="middle"
                  fontSize="8.4"
                  fontWeight="800"
                  fill={state.annealingTempC === OPTIMAL_ANNEALING_C ? '#15803D' : '#B45309'}
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="plaintext"
                >
                  {isAr ? (
                    <>
                      {'حرارة الالتحام: '}
                      <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">{`${state.annealingTempC} °C`}</tspan>
                    </>
                  ) : (
                    `Annealing: ${state.annealingTempC} °C`
                  )}
                </text>

                {/* Band 1 Right: Thermal Cycler (with directly draggable completed PCR strip!) */}
                <ThermalCyclerSVG
                  x={S2_ANCHORS.cyclerOrigin.x}
                  y={S2_ANCHORS.cyclerOrigin.y}
                  stripLoaded={state.stripInCycler}
                  lidClosed={state.cyclerLidClosed}
                  annealingTempC={state.annealingTempC}
                  running={state.cyclerRunning}
                  currentCycle={state.currentCycle}
                  complete={state.cyclerComplete}
                  isAr={isAr}
                  onLidPointerDown={startDrag('cycler-lid')}
                  onDialPointerDown={startDrag('annealing-dial')}
                  onRunPointerDown={handleRunCycler}
                  onStripPointerDown={startDrag('pcr-strip')}
                />

                {/* Band 2 Full Width: 5 Authentic Capped Microcentrifuge Reagent Tubes */}
                <rect x="16" y="214" width="388" height="88" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {S2_REAGENTS.map((r) => (
                  <MicrocentrifugeTubeSVG
                    key={r.id}
                    x={r.x}
                    y={r.y}
                    capColor={r.capColor}
                    liquidColor={r.liquidColor}
                    code={r.label}
                    subLabel={r.subLabel[lang]}
                    isAr={isAr}
                    glow={mode === 'training' && state.tipState === r.id}
                    testId={`pcr-reagent-${r.id}`}
                  />
                ))}

                {/* Band 3: Dedicated Left Pipette Park Dock + Tip Box + Waste Bin + Strip Badge */}
                <g>
                  <rect x="16" y="316" width="82" height="86" rx="12" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.3" strokeDasharray="4 3" />
                  <text x="57" y="396" textAnchor="middle" fontSize="6.8" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {isAr ? 'حامل الماصّة' : 'Pipette Dock'}
                  </text>
                </g>

                <TipBoxSVG x={S2_ANCHORS.tipBoxOrigin.x} y={S2_ANCHORS.tipBoxOrigin.y} isAr={isAr} highlight={state.tipState === 'none'} />
                <WasteBinSVG x={S2_ANCHORS.wasteBinOrigin.x} y={S2_ANCHORS.wasteBinOrigin.y} isAr={isAr} highlight={state.tipState !== 'none' && state.tipState !== 'clean'} />

                <rect x="302" y="328" width="102" height="62" rx="12" fill={state.cyclerComplete ? '#ECFDF5' : '#F8FAFC'} stroke={state.cyclerComplete ? '#10B981' : '#CBD5E1'} strokeWidth="1.3" />
                <text x="353" y="352" textAnchor="middle" fontSize="8" fontWeight="800" fill={state.cyclerComplete ? '#047857' : '#475569'} direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                  {state.cyclerComplete
                    ? isAr
                      ? 'الشريط جاهز ✓'
                      : 'Strip Ready ✓'
                    : isAr
                      ? 'الأطراف المستخدمة'
                      : 'Tips Used'}
                </text>
                <text x="353" y="373" textAnchor="middle" fontSize="13" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#0F172A" direction="ltr">
                  {state.cyclerComplete ? '35/35' : `${state.tipsUsedCount}`}
                </text>

                {/* Band 4: Full-width Portal to Scene 3 Gel */}
                <g data-testid="pcr-s2-next-portal">
                  <rect x="20" y="414" width="380" height="70" rx="14" fill={state.cyclerComplete ? '#F5F3FF' : '#F8FAFC'} stroke={state.cyclerComplete ? '#7C3AED' : '#94A3B8'} strokeWidth="2" strokeDasharray="6 3" />
                  <text x="210" y="445" textAnchor="middle" fontSize="11" fontWeight="900" fill={state.cyclerComplete ? '#5B21B6' : '#64748B'} direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {isAr ? (
                      <>
                        {'اسحب الشريط للهلام و'}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">UV</tspan>
                        {' ←'}
                      </>
                    ) : (
                      'Drop Strip for Gel & UV →'
                    )}
                  </text>
                  <text x="210" y="464" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {state.cyclerComplete ? (isAr ? 'اكتملت 35 دورة ✓' : '35 Cycles Complete ✓') : (isAr ? 'أكمل التشغيل الحراري أولاً' : 'Run cycler first')}
                  </text>
                </g>

                {/* Dragged authentic 3-tube PCR strip lifted off Thermal Cycler */}
                {activeDrag === 'pcr-strip' && state.stripInCycler && dragPt && (
                  <PcrThreeTubeStripSVG
                    x={dragPt.x}
                    y={dragPt.y - 22}
                    complete={state.cyclerComplete}
                    dragging
                  />
                )}

                <g
                  style={getPhysicalDragStyle(activeDrag === 'pipette-s2', 'grab')}
                  onPointerDown={startDrag('pipette-s2')}
                >
                  <MicropipetteSVG
                    x={pipettePos.x}
                    y={pipettePos.y}
                    scale={activeDrag === 'pipette-s2' ? 0.88 : 0.66}
                    tipState={state.tipState === 'none' ? 'none' : state.tipState === 'clean' ? 'clean' : 'patient'}
                    angleDeg={activeDrag === 'pipette-s2' ? -18 : 0}
                  />
                </g>
              </g>
            )}

            {/* ---------------- SCENE 3: AGAROSE GEL & UV ---------------- */}
            {state.scene === 'scene3' && !state.gelOnUv && (
              <g>
                <g onPointerDown={state.electrophoresisComplete ? startDrag('gel-slab') : undefined} style={{ cursor: state.electrophoresisComplete ? 'grab' : 'default' }}>
                  <AgaroseGelTankSVG
                    x={activeDrag === 'gel-slab' && dragPt ? dragPt.x - 122 : S3_ANCHORS.tankOrigin.x}
                    y={activeDrag === 'gel-slab' && dragPt ? dragPt.y - 98 : S3_ANCHORS.tankOrigin.y}
                    combRemoved={state.combRemoved}
                    wells={state.gelWells}
                    blackPlugSocket={state.blackPlugSocket}
                    redPlugSocket={state.redPlugSocket}
                    running={state.electrophoresisRunning}
                    progressPct={state.electrophoresisProgressPct}
                    isAr={isAr}
                    onCombPointerDown={startDrag('gel-comb')}
                    onRunPowerPointerDown={handleRunElectrophoresis}
                  />
                </g>

                {/* Electrode Plugs Rack */}
                <rect x="274" y="34" width="130" height="164" rx="14" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.3" />
                <text x="339" y="54" textAnchor="middle" fontSize="8.2" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                  {isAr ? 'أقطاب الكهرباء' : 'Electrode Leads'}
                </text>

                {/* Draggable authentic Black (−) & Red (+) Banana-Plug Electrodes (dashed slot while airborne) */}
                {activeDrag === 'plug-black' && dragPt ? (
                  <EmptyDashedSlotSVG x={S3_ANCHORS.plugBlackHome.x} y={S3_ANCHORS.plugBlackHome.y} w={84} h={28} rx={8} isAr={isAr} />
                ) : (
                  <ElectrodePlugSVG
                    x={S3_ANCHORS.plugBlackHome.x}
                    y={S3_ANCHORS.plugBlackHome.y}
                    polarity="negative"
                    isAr={isAr}
                    onPointerDown={startDrag('plug-black')}
                    testId="draggable-plug-black"
                  />
                )}
                {activeDrag === 'plug-red' && dragPt ? (
                  <EmptyDashedSlotSVG x={S3_ANCHORS.plugRedHome.x} y={S3_ANCHORS.plugRedHome.y} w={84} h={28} rx={8} isAr={isAr} />
                ) : (
                  <ElectrodePlugSVG
                    x={S3_ANCHORS.plugRedHome.x}
                    y={S3_ANCHORS.plugRedHome.y}
                    polarity="positive"
                    isAr={isAr}
                    onPointerDown={startDrag('plug-red')}
                    testId="draggable-plug-red"
                  />
                )}

                {/* Authentic Sample Microtubes Row: L, NTC, PC, Pt */}
                <rect x="16" y="226" width="388" height="84" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {S3_SAMPLES.map((s) => (
                  <MicrocentrifugeTubeSVG
                    key={s.id}
                    x={s.x}
                    y={s.y}
                    capColor={s.capColor}
                    liquidColor={s.liquidColor}
                    code={s.label}
                    subLabel={s.subLabel[lang]}
                    isAr={isAr}
                    glow={mode === 'training' && state.tipState === s.id}
                    testId={`gel-vial-${s.id}`}
                  />
                ))}

                {/* Dedicated Left Pipette Park Dock + Tip Box + Waste Bin + Tip Status */}
                <g>
                  <rect x="16" y="320" width="82" height="82" rx="12" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.3" strokeDasharray="4 3" />
                  <text x="57" y="396" textAnchor="middle" fontSize="6.8" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {isAr ? 'حامل الماصّة' : 'Pipette Dock'}
                  </text>
                </g>

                <TipBoxSVG x={S3_ANCHORS.tipBoxOrigin.x} y={S3_ANCHORS.tipBoxOrigin.y} isAr={isAr} highlight={state.tipState === 'none'} />
                <WasteBinSVG x={S3_ANCHORS.wasteBinOrigin.x} y={S3_ANCHORS.wasteBinOrigin.y} isAr={isAr} highlight={state.tipState !== 'none' && state.tipState !== 'clean'} />

                <rect x="302" y="328" width="102" height="66" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.3" />
                <text x="353" y="352" textAnchor="middle" fontSize="8" fontWeight="800" fill="#475569" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                  {isAr ? 'حالة الطرف:' : 'Active Tip:'}
                </text>
                <text x="353" y="374" textAnchor="middle" fontSize="9.8" fontWeight="900" fill="#0F172A" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                  {getTipStatusLabel(state.tipState, isAr)}
                </text>

                {/* Full-width UV Transilluminator Drop Target */}
                <g data-testid="uv-drop-target">
                  <rect x="20" y="414" width="380" height="70" rx="14" fill="#09090B" stroke={state.electrophoresisComplete ? '#A855F7' : '#475569'} strokeWidth="2" strokeDasharray={state.electrophoresisComplete ? '6 3' : undefined} />
                  <text x="210" y="445" textAnchor="middle" fontSize="11" fontWeight="900" fill="#E9D5FF" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {isAr ? (
                      <>
                        {'جهاز '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">UV (312 nm)</tspan>
                        {' — اسحب الهلام هنا'}
                      </>
                    ) : (
                      'UV Transilluminator — Drop Gel Here'
                    )}
                  </text>
                  <text x="210" y="464" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#A78BFA" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                    {state.electrophoresisComplete ? (isAr ? 'اكتمل الفصل ✓' : 'Run complete ✓') : isAr ? (
                      <>
                        {'شغّل '}
                        <tspan direction="ltr" unicodeBidi="isolate" fontFamily="ui-monospace, monospace">100 V</tspan>
                        {' أولاً'}
                      </>
                    ) : (
                      'Run 100 V first'
                    )}
                  </text>
                </g>

                <g onPointerDown={startDrag('pipette-s3')}>
                  <MicropipetteSVG
                    x={pipettePos.x}
                    y={pipettePos.y}
                    scale={activeDrag === 'pipette-s3' ? 0.88 : 0.66}
                    tipState={state.tipState === 'none' ? 'none' : state.tipState === 'clean' ? 'clean' : 'tmb'}
                    angleDeg={activeDrag === 'pipette-s3' ? -18 : 0}
                  />
                </g>
              </g>
            )}

            {/* Expanded UV Transilluminator once gel is dropped onto it */}
            {state.scene === 'scene3' && state.gelOnUv && (
              <g>
                <UVTransilluminatorSVG
                  x={67}
                  y={24}
                  gel={gelResult}
                  gelLoaded
                  shieldClosed={state.uvShieldClosed}
                  rulerBp={state.rulerBp}
                  isAr={isAr}
                  onShieldPointerDown={() => {
                    labAudio.playClick();
                    setState((prev) => ({ ...prev, uvShieldClosed: true }));
                  }}
                  onRulerPointerDown={startDrag('uv-ruler')}
                />

                <rect x="34" y="274" width="352" height="106" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                <text x="210" y="302" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0F172A">
                  {isAr ? 'اسحب المسطّرة الصفراء لقياس أحجام الحزم (bp)' : 'Drag the Yellow bp Ruler to Measure Bands'}
                </text>
                <text x="210" y="328" textAnchor="middle" fontSize="15" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#6D28D9" direction="ltr">
                  {`${state.rulerBp} bp`}
                </text>
                <text x="210" y="352" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">
                  {isAr
                    ? `الشاهد الداخلي: ${caseData.pcr.internalControlName} (${caseData.pcr.internalControlBp} bp)`
                    : `Internal control: ${caseData.pcr.internalControlName} (${caseData.pcr.internalControlBp} bp)`}
                </text>

                {/* SVG gesture target to proceed to Scene 4 Report */}
                <g
                  style={{ cursor: 'pointer' }}
                  data-testid="uv-proceed-scene4"
                  onPointerDown={() => {
                    labAudio.playSuccess();
                    setState((prev) => ({ ...prev, scene: 'scene4' }));
                  }}
                >
                  <rect x="54" y="402" width="312" height="62" rx="14" fill="#6D28D9" />
                  <text x="210" y="438" textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFFFFF">
                    {isAr ? 'الانتقال للتقرير والقرار السريري ←' : 'Continue to Report & Dual Decision →'}
                  </text>
                </g>
              </g>
            )}

            {/* Top SVG layer: hoisted real dragged tool (zero clipping behind racks/devices!) */}
            {activeDrag && dragPt && state.scene === 'scene1' && state.scene1Stage === 'phlebotomy' && (
              <g pointerEvents="none">
                {activeDrag === 'tourniquet' && (
                  <TourniquetBandSVG x={dragPt.x} y={dragPt.y} dragging showLabel={false} tiltDeg={dist(dragPt, S1A_ANCHORS.tourniquetOnArm) < 75 ? -10 : 0} isAr={isAr} />
                )}
                {activeDrag === 'alcohol' && (
                  <AlcoholSwabSVG x={dragPt.x} y={dragPt.y} dragging showLabel={false} tiltDeg={dist(dragPt, S1A_ANCHORS.vein) < 68 ? -14 : 0} isAr={isAr} />
                )}
                {activeDrag === 'needle' && (
                  <ButterflyNeedleSVG x={dragPt.x} y={dragPt.y} dragging showLabel={false} tiltDeg={dist(dragPt, S1A_ANCHORS.vein) < 72 ? -18 : 0} isAr={isAr} />
                )}
                {activeDrag === 'gauze' && (
                  <SterileGauzeSVG x={dragPt.x} y={dragPt.y} dragging showLabel={false} tiltDeg={dist(dragPt, S1A_ANCHORS.vein) < 72 ? 8 : 0} isAr={isAr} />
                )}
                {activeDrag.startsWith('tube-') && (
                  <g style={getPhysicalDragStyle(true)}>
                    <VacutainerTubeSVG
                      type={activeDrag.replace('tube-', '') as VacutainerTubeType}
                      x={dragPt.x}
                      y={dragPt.y - 40}
                      scale={0.84}
                      rotationDeg={dist(dragPt, S1A_ANCHORS.drawDockCenter) < 82 ? -12 : 0}
                    />
                  </g>
                )}
              </g>
            )}

            {activeDrag && dragPt && state.scene === 'scene1' && state.scene1Stage === 'extraction' && (
              <g pointerEvents="none">
                {(() => {
                  const spec = S1B_REAGENT_SPECS.find((s) => s.id === activeDrag);
                  if (spec) {
                    const overCol = dist(dragPt, S1B_ANCHORS.spinColumn) < 78;
                    const overBal = dist(dragPt, S1B_ANCHORS.rotorBal) < 78;
                    const tilt = spec.id === 'ext-balance' ? (overBal ? 18 : 0) : overCol ? -22 : 0;
                    return spec.kind === 'bottle' ? (
                      <ReagentScrewBottleSVG
                        x={dragPt.x}
                        y={dragPt.y - 10}
                        capColor={spec.capColor}
                        bodyColor={spec.bodyColor ?? '#F8FAFC'}
                        liquidColor={spec.liquidColor}
                        code={spec.code}
                        isAr={isAr}
                        dragging
                        tiltDeg={tilt}
                      />
                    ) : (
                      <MicrocentrifugeTubeSVG
                        x={dragPt.x}
                        y={dragPt.y - 10}
                        capColor={spec.capColor}
                        liquidColor={spec.liquidColor}
                        code={spec.code}
                        isAr={isAr}
                        dragging
                        tiltDeg={tilt}
                      />
                    );
                  }
                  if (activeDrag === 'ext-dna-drop' && state.dnaEluted) {
                    const overUv = !state.microUvMeasured && dist(dragPt, S1B_ANCHORS.uvPedestal) < 78;
                    return (
                      <MicrocentrifugeTubeSVG
                        x={dragPt.x}
                        y={dragPt.y - 12}
                        capColor="#0D9488"
                        liquidColor="#38BDF8"
                        code="DNA"
                        fillPct={58}
                        isAr={isAr}
                        dragging
                        tiltDeg={overUv ? -20 : 0}
                        scale={state.microUvMeasured ? 0.86 : 0.96}
                      />
                    );
                  }
                  return null;
                })()}
              </g>
            )}

            {activeDrag && dragPt && state.scene === 'scene3' && !state.gelOnUv && (
              <g pointerEvents="none">
                {activeDrag === 'plug-black' && (
                  <ElectrodePlugSVG
                    x={dragPt.x}
                    y={dragPt.y}
                    polarity="negative"
                    isAr={isAr}
                    dragging
                    tiltDeg={dist(dragPt, S3_ANCHORS.socketTop) < 62 ? -8 : 0}
                  />
                )}
                {activeDrag === 'plug-red' && (
                  <ElectrodePlugSVG
                    x={dragPt.x}
                    y={dragPt.y}
                    polarity="positive"
                    isAr={isAr}
                    dragging
                    tiltDeg={dist(dragPt, S3_ANCHORS.socketBottom) < 62 ? -8 : 0}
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
                testId="pcr-clinical-ghost-cue"
              />
            )}
          </svg>
        </main>
      ) : (
        /* ================= SCENE 4: REPORT, DUAL DECISION, AUTOPSY & REALITY BRIDGE ================= */
        <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-5 space-y-4 pb-10">
          {/* UV Snapshot + MicroUv Metrics */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <svg viewBox="0 0 286 224" className="w-full max-w-[300px] mx-auto rounded-xl">
              <UVTransilluminatorSVG
                x={0}
                y={0}
                gel={gelResult}
                gelLoaded
                shieldClosed
                rulerBp={state.rulerBp}
                isAr={isAr}
              />
            </svg>

            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'قراءات النقاء (Micro-UV) وأحجام الحزم' : 'Micro-UV Purity & Fragment Sizing'}
                </h2>
                <p className="text-[11px] font-medium text-slate-500">
                  <ChemText>
                    A₂₆₀ = {microUv.a260.toFixed(2)} • A₂₈₀ = {microUv.a280.toFixed(2)} • {microUv.concNgUl.toFixed(1)} ng/µL
                  </ChemText>
                </p>
              </div>

              <InlineCalcCoach
                mode={mode}
                lang={lang}
                forceShowPostSubmit={state.submitted}
                title={{ ar: 'حساب نقاء الحمض النووي A₂₆₀/A₂₈₀', en: 'DNA Purity Ratio (A₂₆₀/A₂₈₀)' }}
                formula="Purity = A₂₆₀ ÷ A₂₈₀  (Pure: 1.80–2.00)"
                steps={[
                  {
                    label: { ar: 'قسمة A₂₆₀ على A₂₈₀', en: 'Divide A₂₆₀ by A₂₈₀' },
                    expression: `${microUv.a260.toFixed(2)} ÷ ${microUv.a280.toFixed(2)} = ${microUv.purityRatio.toFixed(2)}`,
                  },
                ]}
                contextValues={calcChips}
                onOpenCalculator={(vals) => {
                  setCalcContext(vals);
                  setCalcOpen(true);
                }}
                defaultExpanded={mode === 'training'}
                testId="pcr-purity-coach"
              />

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-extrabold text-slate-800">
                    {isAr ? 'نسبة A₂₆₀/A₂₈₀' : 'A₂₆₀/A₂₈₀ Ratio'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    data-testid="pcr-purity-input"
                    value={state.enteredPurity}
                    disabled={state.submitted}
                    onChange={(e) => setState((prev) => ({ ...prev, enteredPurity: e.target.value }))}
                    placeholder="1.85"
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-xs font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-extrabold text-slate-800">
                    {isAr ? 'الحزمة المستهدفة (bp)' : 'Target Band (bp)'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    data-testid="pcr-target-bp-input"
                    value={state.enteredTargetBp}
                    disabled={state.submitted}
                    onChange={(e) => setState((prev) => ({ ...prev, enteredTargetBp: e.target.value }))}
                    placeholder="385"
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white font-mono tabular-nums text-xs font-bold"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* Dual Decision Panel */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr ? 'القرار 1: قرار المختبر (ضبط الجودة)' : 'Decision 1: Lab Quality Verdict'}
              </h3>
              <div className="space-y-1.5">
                {PCR_LAB_VERDICT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={state.submitted}
                    data-testid={`pcr-verdict-${opt.id}`}
                    onClick={() => setState((prev) => ({ ...prev, labVerdictChoice: opt.id }))}
                    className={`w-full text-start rounded-xl border p-2.5 cursor-pointer ${
                      state.labVerdictChoice === opt.id
                        ? 'border-violet-600 bg-violet-50 text-violet-950'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.label[lang]}</div>
                    <div className="text-[10.5px] font-medium text-slate-500">{opt.description[lang]}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr ? 'القرار 2: القرار السريري للمريض' : 'Decision 2: Clinical Next Step'}
              </h3>
              <div className="space-y-1.5">
                {PCR_CLINICAL_DECISION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={state.submitted}
                    data-testid={`pcr-clinical-${opt.id}`}
                    onClick={() => setState((prev) => ({ ...prev, clinicalActionChoice: opt.id }))}
                    className={`w-full text-start rounded-xl border p-2.5 cursor-pointer ${
                      state.clinicalActionChoice === opt.id
                        ? 'border-sky-600 bg-sky-50 text-sky-950'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.label[lang]}</div>
                    <div className="text-[10.5px] font-medium text-slate-500">{opt.description[lang]}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {!state.submitted && (
            <button
              type="button"
              data-testid="pcr-submit-report-btn"
              onClick={handleSubmitReport}
              className="w-full h-11 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-extrabold cursor-pointer flex items-center justify-center gap-2"
            >
              <FlaskConical className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? 'اعتماد التقرير الجزيئي والقرار السريري' : 'Submit Molecular Report & Clinical Decision'}</span>
            </button>
          )}

          {/* Post-Lab Autopsy */}
          {state.submitted && (
            <section
              data-testid="pcr-post-lab-autopsy"
              className={`rounded-2xl border p-4 space-y-3 ${
                evaluation.passed ? 'border-emerald-200 bg-emerald-50/70' : 'border-amber-200 bg-amber-50/70'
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
                        ? 'تشخيص جزيئي معتمد'
                        : 'Certified Molecular Run'
                      : isAr
                        ? 'التشريح التحليلي للأخطاء الجزيئية'
                        : 'Post-Lab Molecular Error Autopsy'}
                  </h3>
                </div>
                <span className="font-mono tabular-nums text-base font-black text-slate-900">
                  {evaluation.score}%
                </span>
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

              <div className="rounded-xl border border-slate-200 bg-white/90 p-3 text-[11px] text-slate-700">
                <span className="font-extrabold text-slate-900">
                  {isAr ? 'المرحلة التالية (الدفعة 4 — التنميط النووي): ' : 'Next Stage (Batch 4 — Karyotyping): '}
                </span>
                <ChemText className="font-mono font-bold">{caseData.futurePathway.karyotypeFormula}</ChemText>
              </div>
            </section>
          )}

          {/* Reality Bridge — ONLY in Scene 4, locked until submit in Exam Mode */}
          <PcrRealityBridgeCard lang={lang} mode={mode} submitted={state.submitted} />
        </main>
      )}

      <LabCalculatorDrawer
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        contextValues={calcContext}
        onApplyResult={(formatted) => {
          setState((prev) => ({ ...prev, enteredPurity: formatted }));
          setCalcOpen(false);
        }}
        applyTargetLabel={{ ar: 'إدخال A₂₆₀/A₂₈₀', en: 'Apply to Purity' }}
      />

      {labPadOpen && (
        <UnifiedLabPadModal
          open={labPadOpen}
          labId="clinical-pcr-electrophoresis"
          onClose={() => setLabPadOpen(false)}
        />
      )}
    </div>
  );
};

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
  MicropipetteSVG,
  PhlebotomyArmSVG,
  TipBoxSVG,
  VacutainerTubeSVG,
  WasteBinSVG,
} from '../molecular/MolecularPrimitives';
import {
  AgaroseGelTankSVG,
  IceBlockPcrRackSVG,
  MicroUvMiniSVG,
  PcrRealityBridgeCard,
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

const S2_REAGENTS: Array<{ id: PcrTipState; x: number; y: number; label: string; color: string; textColor: string }> = [
  { id: 'master-mix', x: 20, y: 158, label: 'MM', color: '#0284C7', textColor: '#FFFFFF' },
  { id: 'taq', x: 74, y: 158, label: 'Taq', color: '#0D9488', textColor: '#FFFFFF' },
  { id: 'h2o', x: 128, y: 158, label: 'H₂O', color: '#E2E8F0', textColor: '#0F172A' },
  { id: 'pc-dna', x: 20, y: 230, label: 'PC', color: '#F59E0B', textColor: '#FFFFFF' },
  { id: 'pt-dna', x: 74, y: 230, label: 'Pt', color: '#7C3AED', textColor: '#FFFFFF' },
];

const S2_TUBE_CENTERS: Record<PcrTubeId, { x: number; y: number }> = {
  ntc: { x: 64, y: 74 },
  pc: { x: 124, y: 74 },
  pt: { x: 184, y: 74 },
};

const S3_SAMPLES: Array<{ id: PcrTipState; x: number; y: number; label: string; color: string }> = [
  { id: 'gel-ladder', x: 20, y: 266, label: 'L', color: '#0F766E' },
  { id: 'gel-ntc', x: 74, y: 266, label: 'NTC', color: '#64748B' },
  { id: 'gel-pc', x: 128, y: 266, label: 'PC', color: '#D97706' },
  { id: 'gel-pt', x: 182, y: 266, label: 'Pt', color: '#7C3AED' },
];

const S3_WELL_CENTERS: Record<GelWellId, { x: number; y: number }> = {
  ladder: { x: 70, y: 80 },
  ntc: { x: 114, y: 80 },
  pc: { x: 158, y: 80 },
  pt: { x: 202, y: 80 },
};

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
  const [pipettePos, setPipettePos] = useState<{ x: number; y: number }>({ x: 364, y: 376 });
  const [toast, setToast] = useState<string | null>(null);
  const [showMeTrigger, setShowMeTrigger] = useState(0);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState<CalcContextValue[]>([]);

  const mixLastYRef = useRef<number | null>(null);
  const mixDirRef = useRef<1 | -1 | 0>(0);
  const mixLastTimeRef = useRef<number>(0);
  const completionFiredRef = useRef(false);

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
      setPipettePos({ x: 364, y: 376 });
    },
    [diagCtx]
  );

  const handleReset = useCallback(() => {
    labAudio.playClick();
    completionFiredRef.current = false;
    const nextCase: MolecularCaseId =
      mode === 'exam' ? selectExamCaseId() : state.caseId;
    setState(createInitialClinicalPcrState(mode, nextCase));
    setPipettePos({ x: 364, y: 376 });
  }, [mode, state.caseId]);

  const handleCaseSelect = useCallback(
    (nextId: MolecularCaseId) => {
      if (mode === 'exam') return;
      labAudio.playClick();
      completionFiredRef.current = false;
      setState(createInitialClinicalPcrState('training', nextId));
      setPipettePos({ x: 364, y: 376 });
    },
    [mode]
  );

  // Training-only GhostDragCue guidance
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
          from: { x: 210, y: 48 },
          to: { x: 210, y: 48 },
          actionType: 'tap',
        };
      }
      if (!state.tourniquetApplied) {
        return {
          stepKey: 'pcr-s1-tq',
          instruction: isAr ? 'اسحب الرباط الضاغط فوق المرفق' : 'Drag tourniquet onto upper forearm',
          from: { x: 64, y: 348 },
          to: { x: 122, y: 185 },
          actionType: 'drag',
        };
      }
      if (!state.alcoholWiped) {
        return {
          stepKey: 'pcr-s1-alc',
          instruction: isAr ? 'امسح الوريد بالكحول 70%' : 'Wipe vein with 70% alcohol swab',
          from: { x: 160, y: 348 },
          to: { x: 224, y: 188 },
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
          from: { x: 212, y: 432 },
          to: { x: 318, y: 274 },
          actionType: 'drag',
          label: mode === 'training' ? 'EDTA' : undefined,
        };
      }
      if (!state.needleInserted) {
        return {
          stepKey: 'pcr-s1-needle',
          instruction: isAr ? 'اسحب الإبرة إلى الوريد لسحب الدم' : 'Drag needle into median cubital vein',
          from: { x: 256, y: 348 },
          to: { x: 224, y: 188 },
          actionType: 'drag',
        };
      }
      if (state.tubeFillPct < 100) {
        return {
          stepKey: 'pcr-s1-fill',
          instruction: isAr ? 'جارٍ امتلاء أنبوب الدم الوريدي…' : 'Filling blood tube…',
          from: { x: 318, y: 274 },
          to: { x: 318, y: 274 },
          actionType: 'tap',
        };
      }
      if (!state.tourniquetRemoved) {
        return {
          stepKey: 'pcr-s1-tq-off',
          instruction: isAr ? 'فكّ الرباط الضاغط بسحبه بعيداً عن الذراع' : 'Drag tourniquet off the arm now',
          from: { x: 122, y: 185 },
          to: { x: 64, y: 348 },
          actionType: 'drag',
        };
      }
      if (!state.gauzeApplied) {
        return {
          stepKey: 'pcr-s1-gauze',
          instruction: isAr ? 'اسحب الشاش المعقم على موضع الوخز' : 'Place sterile gauze on puncture site',
          from: { x: 348, y: 348 },
          to: { x: 224, y: 188 },
          actionType: 'drag',
        };
      }
      if (state.inversionCount < REQUIRED_EDTA_INVERSIONS) {
        return {
          stepKey: 'pcr-s1-inv',
          instruction: isAr ? 'اقلب أنبوب EDTA بلطف (8×)' : 'Gently invert EDTA tube (8×)',
          from: { x: 318, y: 274 },
          to: { x: 318, y: 196 },
          actionType: 'swirl',
        };
      }
      return {
        stepKey: 'pcr-s1-to-ext',
        instruction: isAr ? 'اسحب الأنبوب إلى بوابة استخلاص DNA' : 'Drag tube into DNA Extraction bay',
        from: { x: 318, y: 274 },
        to: { x: 339, y: 440 },
        actionType: 'drag',
      };
    }

    if (state.scene === 'scene1' && state.scene1Stage === 'extraction') {
      if (!state.buffyLoaded) {
        return {
          stepKey: 'pcr-ext-buffy',
          instruction: isAr ? 'اسحب طبقة Buffy Coat لعمود السيليكا' : 'Drag Buffy Coat onto spin column',
          from: { x: 60, y: 342 },
          to: { x: 96, y: 136 },
          actionType: 'drag',
        };
      }
      if (!state.lysisAdded) {
        return {
          stepKey: 'pcr-ext-lysis',
          instruction: isAr ? 'أضف Lysis Buffer إلى العمود' : 'Drag Lysis Buffer onto spin column',
          from: { x: 140, y: 342 },
          to: { x: 96, y: 136 },
          actionType: 'drag',
        };
      }
      if (!state.ethanolAdded) {
        return {
          stepKey: 'pcr-ext-eth',
          instruction: isAr ? 'أضف الإيثانول البارد لغسل البروتينات' : 'Drag Cold Ethanol onto spin column',
          from: { x: 220, y: 342 },
          to: { x: 96, y: 136 },
          actionType: 'drag',
        };
      }
      if (!state.extractionBalanceLoaded) {
        return {
          stepKey: 'pcr-ext-bal',
          instruction: isAr ? 'ضع أنبوب موازنة في الطارد الدقيق' : 'Drag counterbalance tube into rotor',
          from: { x: 300, y: 342 },
          to: { x: 262, y: 132 },
          actionType: 'drag',
        };
      }
      if (!state.dnaEluted) {
        return {
          stepKey: 'pcr-ext-spin',
          instruction: isAr ? 'انقر زر SPIN لاستخلاص DNA النقي' : 'Tap SPIN 12,000g to elute DNA',
          from: { x: 236, y: 178 },
          to: { x: 236, y: 178 },
          actionType: 'tap',
        };
      }
      if (!state.microUvMeasured) {
        return {
          stepKey: 'pcr-ext-nd',
          instruction: isAr ? 'اسحب قطرة 2 µL DNA لقارئ Micro-UV' : 'Drag 2 µL DNA drop to Micro-UV',
          from: { x: 96, y: 172 },
          to: { x: 356, y: 164 },
          actionType: 'drag',
        };
      }
      return {
        stepKey: 'pcr-ext-next',
        instruction: isAr ? 'اسحب DNA النقي إلى منضدة PCR' : 'Drag DNA drop to Scene 2 PCR bench',
        from: { x: 356, y: 164 },
        to: { x: 210, y: 444 },
        actionType: 'drag',
      };
    }

    if (state.scene === 'scene2') {
      if (!arePcrMasterMixLoaded(state) || !arePcrTemplatesLoaded(state)) {
        return {
          stepKey: 'pcr-s2-setup',
          instruction: isAr
            ? 'ركّب Tip، أضف MM وTaq، ثم بدّل الطرف لـ H₂O وPC وPt'
            : 'Mount tip, add MM & Taq, then fresh tips for H₂O, PC & Pt',
          from: { x: pipettePos.x, y: pipettePos.y },
          to: state.tipState === 'none' ? { x: 58, y: 374 } : { x: 45, y: 186 },
          actionType: 'drag',
        };
      }
      if (!state.stripInCycler) {
        return {
          stepKey: 'pcr-s2-strip',
          instruction: isAr ? 'اسحب شريط الأنابيب للمبرمج الحراري' : 'Drag 3-tube strip into thermal cycler',
          from: { x: 124, y: 76 },
          to: { x: 312, y: 128 },
          actionType: 'drag',
        };
      }
      if (!state.cyclerLidClosed) {
        return {
          stepKey: 'pcr-s2-lid',
          instruction: isAr ? 'اسحب غطاء المبرمج الحراري لإغلاقه' : 'Drag thermal cycler lid shut',
          from: { x: 312, y: 92 },
          to: { x: 312, y: 132 },
          actionType: 'drag',
        };
      }
      if (!state.cyclerComplete) {
        return {
          stepKey: 'pcr-s2-run',
          instruction: isAr ? 'اضبط الحرارة على 58 °C وانقر RUN 35 CYCLES' : 'Dial 58 °C annealing & tap RUN',
          from: { x: 312, y: 215 },
          to: { x: 312, y: 244 },
          actionType: 'tap',
        };
      }
      return {
        stepKey: 'pcr-s2-next',
        instruction: isAr ? 'اسحب الشريط المكتمل إلى الهلام (المرحلة 3)' : 'Drag PCR strip to Gel & UV bay',
        from: { x: 312, y: 140 },
        to: { x: 312, y: 444 },
        actionType: 'drag',
      };
    }

    if (state.scene === 'scene3') {
      if (!state.combRemoved) {
        return {
          stepKey: 'pcr-s3-comb',
          instruction: isAr ? 'اسحب مشط الهلام للأعلى لكشف الآبار' : 'Pull gel comb upward to open wells',
          from: { x: 138, y: 76 },
          to: { x: 138, y: 18 },
          actionType: 'drag',
        };
      }
      if (!state.gelWells.ladder.loaded || !state.gelWells.pt.loaded) {
        return {
          stepKey: 'pcr-s3-load',
          instruction: isAr ? 'حمّل L وNTC وPC وPt بالماصة الدقيقة' : 'Pipette Ladder, NTC, PC & Pt into wells',
          from: { x: pipettePos.x, y: pipettePos.y },
          to: state.tipState === 'none' ? { x: 58, y: 374 } : { x: 45, y: 292 },
          actionType: 'drag',
        };
      }
      if (!isElectrodePolarityCorrect(state) && !isElectrodePolarityReversed(state)) {
        return {
          stepKey: 'pcr-s3-plugs',
          instruction: isAr ? 'صِل الأسود (−) بالأعلى والأحمر (+) بالأسفل' : 'Plug Black (−) top & Red (+) bottom',
          from: { x: 318, y: 108 },
          to: { x: 138, y: 44 },
          actionType: 'drag',
        };
      }
      if (!state.electrophoresisComplete) {
        return {
          stepKey: 'pcr-s3-run',
          instruction: isAr ? 'انقر زر 100 V لبدء الرحلان الكهربائي' : 'Tap 100 V switch to start migration',
          from: { x: 223, y: 206 },
          to: { x: 223, y: 206 },
          actionType: 'tap',
        };
      }
      if (!state.gelOnUv) {
        return {
          stepKey: 'pcr-s3-uv',
          instruction: isAr ? 'اسحب الهلام إلى جهاز UV للفحص' : 'Drag completed gel onto UV box',
          from: { x: 138, y: 120 },
          to: { x: 210, y: 380 },
          actionType: 'drag',
        };
      }
      return null;
    }

    return null;
  }, [isAr, mode, pipettePos, state]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      setDragPt(pt);

      if (activeDrag === 'pipette-s2' || activeDrag === 'pipette-s3') {
        setPipettePos(pt);
      } else if (activeDrag === 'annealing-dial') {
        const localX = pt.x - 220;
        const pct = Math.max(0, Math.min(1, (localX - 24) / 126));
        const temp = Math.round(42 + pct * 30);
        setState((prev) => ({ ...prev, annealingTempC: temp }));
      } else if (activeDrag === 'uv-ruler') {
        const localY = pt.y - 24;
        const frac = Math.max(0.12, Math.min(0.9, (localY - 38) / 164));
        const bp = migrationFractionToBp(frac);
        setState((prev) => ({ ...prev, rulerBp: bp }));
      } else if (activeDrag === 'filled-tube-mix') {
        const now = performance.now();
        const prevY = mixLastYRef.current;
        if (prevY != null) {
          const dy = pt.y - prevY;
          const dt = Math.max(16, now - mixLastTimeRef.current);
          const speed = Math.abs(dy) / dt;
          const dir: 1 | -1 | 0 = dy > 10 ? 1 : dy < -10 ? -1 : 0;
          if (dir !== 0 && dir !== mixDirRef.current) {
            mixDirRef.current = dir;
            if (speed > 1.35) {
              setState((prev) => ({
                ...prev,
                vigorousShakeCount: prev.vigorousShakeCount + 1,
                hemolyzed: prev.vigorousShakeCount + 1 >= 2 ? true : prev.hemolyzed,
              }));
              showToast(isAr ? 'تحذير: رجّ عنيف يسبب انحلال الدم!' : 'Warning: vigorous shake causes hemolysis!');
            } else {
              labAudio.playClick();
              setState((prev) => ({ ...prev, inversionCount: Math.min(8, prev.inversionCount + 1) }));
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
    [activeDrag, isAr, showToast]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });

      if (activeDrag === 'tourniquet' && dist(pt, { x: 122, y: 185 }) < 75) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, tourniquetApplied: true, tourniquetRemoved: false }));
      } else if (activeDrag === 'tourniquet-remove' && (pt.y > 265 || pt.x < 80)) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, tourniquetRemoved: true }));
      } else if (activeDrag === 'alcohol' && dist(pt, { x: 224, y: 188 }) < 68) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, alcoholWiped: true }));
      } else if (activeDrag.startsWith('tube-') && dist(pt, { x: 318, y: 274 }) < 80) {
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
      } else if (activeDrag === 'needle' && dist(pt, { x: 224, y: 188 }) < 72 && state.selectedTube) {
        labAudio.playClick();
        setState((prev) => ({
          ...prev,
          needleInserted: true,
          needleInsertedWithoutAlcohol: !prev.alcoholWiped,
        }));
      } else if (activeDrag === 'gauze' && dist(pt, { x: 224, y: 188 }) < 72) {
        labAudio.playSuccess();
        setState((prev) => ({ ...prev, gauzeApplied: true }));
      } else if (activeDrag === 'filled-tube-mix' && dist(pt, { x: 339, y: 440 }) < 78 && state.tubeFillPct >= 100) {
        labAudio.playSuccess();
        setState((prev) => ({ ...prev, scene1Stage: 'extraction' }));
      } else if (activeDrag === 'ext-buffy' && dist(pt, { x: 96, y: 136 }) < 76) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, buffyLoaded: true }));
      } else if (activeDrag === 'ext-lysis' && dist(pt, { x: 96, y: 136 }) < 76) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, lysisAdded: true }));
      } else if (activeDrag === 'ext-ethanol' && dist(pt, { x: 96, y: 136 }) < 76) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, ethanolAdded: true }));
      } else if (activeDrag === 'ext-elution' && dist(pt, { x: 96, y: 136 }) < 76) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, elutionAdded: true }));
      } else if (activeDrag === 'ext-balance' && dist(pt, { x: 240, y: 136 }) < 78) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, extractionBalanceLoaded: true }));
      } else if (activeDrag === 'ext-dna-drop') {
        if (state.dnaEluted && dist(pt, { x: 356, y: 164 }) < 78) {
          labAudio.playSuccess();
          setState((prev) => ({ ...prev, microUvLoaded: true, microUvMeasured: true }));
        } else if (state.microUvMeasured && dist(pt, { x: 210, y: 444 }) < 110) {
          labAudio.playSuccess();
          setPipettePos({ x: 364, y: 376 });
          setState((prev) => ({ ...prev, scene: 'scene2', tipState: 'none' }));
        }
      } else if (activeDrag === 'pipette-s2') {
        if (dist(pt, { x: 58, y: 374 }) < 50) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'clean', tipsUsedCount: prev.tipsUsedCount + 1 }));
        } else if (dist(pt, { x: 148, y: 374 }) < 50) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'none' }));
        } else {
          const hitReagent = S2_REAGENTS.find((r) => dist(pt, { x: r.x + 22, y: r.y + 24 }) < 34);
          if (hitReagent) {
            if (state.tipState === 'none') {
              showToast(isAr ? 'ركّب طرفاً معقّماً (Tip) أولاً!' : 'Mount a fresh sterile tip first!');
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
                showToast(isAr ? 'حظر في التدريب: لا تلمس NTC بطرف ملوّث!' : 'Training guard: eject tip before NTC!');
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
        if (dist(pt, { x: 312, y: 128 }) < 84) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, stripInCycler: true }));
        } else if (state.cyclerComplete && dist(pt, { x: 312, y: 444 }) < 88) {
          labAudio.playSuccess();
          setPipettePos({ x: 364, y: 376 });
          setState((prev) => ({ ...prev, scene: 'scene3', tipState: 'none' }));
        }
      } else if (activeDrag === 'cycler-lid' && pt.y > 110) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, cyclerLidClosed: true }));
      } else if (activeDrag === 'gel-comb' && pt.y < 36) {
        labAudio.playClick();
        setState((prev) => ({ ...prev, combRemoved: true }));
      } else if (activeDrag === 'pipette-s3') {
        if (dist(pt, { x: 58, y: 374 }) < 50) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'clean', tipsUsedCount: prev.tipsUsedCount + 1 }));
        } else if (dist(pt, { x: 148, y: 374 }) < 50) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'none' }));
        } else {
          const hitSample = S3_SAMPLES.find((s) => dist(pt, { x: s.x + 22, y: s.y + 24 }) < 34);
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
        if (dist(pt, { x: 138, y: 44 }) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, blackPlugSocket: 'top' }));
        } else if (dist(pt, { x: 138, y: 205 }) < 48) {
          if (mode === 'training') {
            showToast(isAr ? 'الأسود (−) يُوصل بالأعلى قرب الآبار (Run to Red).' : 'Black (−) belongs at the top well end (Run to Red).');
          } else {
            labAudio.playClick();
            setState((prev) => ({ ...prev, blackPlugSocket: 'bottom' }));
          }
        }
      } else if (activeDrag === 'plug-red') {
        if (dist(pt, { x: 138, y: 205 }) < 48) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, redPlugSocket: 'bottom' }));
        } else if (dist(pt, { x: 138, y: 44 }) < 48) {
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
      setActiveDrag(null);
      setDragPt(null);
    },
    [activeDrag, isAr, mode, showToast, state]
  );

  const startDrag = useCallback(
    (item: PcrDragItem) => (e: React.PointerEvent) => {
      e.stopPropagation();
      svgRef.current?.setPointerCapture?.(e.pointerId);
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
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
              {isAr ? 'استخلاص DNA و PCR والرحلان الكهربائي' : 'DNA Extraction, PCR & Gel Electrophoresis'}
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

      {/* Scene Tabs & Training Case Switcher */}
      <nav className="shrink-0 bg-white border-b border-slate-200 px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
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
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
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
        </div>

        {mode === 'training' && (
          <div className="flex items-center gap-1 shrink-0">
            {PCR_TRAINING_CASE_IDS.map((cid) => {
              const c = getMolecularCase(cid);
              const selected = state.caseId === cid;
              return (
                <button
                  key={cid}
                  type="button"
                  data-testid={`pcr-case-${cid}`}
                  onClick={() => handleCaseSelect(cid)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer ${
                    selected
                      ? 'border-violet-600 bg-violet-50 text-violet-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {c.pcr.shortLabel[lang]}
                </button>
              );
            })}
          </div>
        )}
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
        <main className="flex-1 min-h-0 flex items-center justify-center p-1.5 sm:p-2 overflow-hidden">
          <svg
            ref={svgRef}
            viewBox="0 0 420 500"
            className="w-full h-full max-w-[460px] rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-100 shadow-sm"
            style={{ touchAction: 'none', userSelect: 'none' }}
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
                  <text x="34" y="37" fontSize="12" fontWeight="900" fill="#0F172A">
                    {caseData.patientName[lang]} — {caseData.patientAge[lang]}
                  </text>
                  <text x="34" y="54" fontSize="9.5" fontWeight="700" fill="#475569">
                    {caseData.mrn} • {caseData.pcr.targetCode}
                  </text>
                  <text x="34" y="70" fontSize="8.5" fontWeight="600" fill="#64748B">
                    {caseData.keyClues[0][lang]}
                  </text>
                  <g transform="translate(306, 24)">
                    <rect x="0" y="0" width="80" height="32" rx="5" fill={state.barcodeVerified ? '#DCFCE7' : '#F1F5F9'} stroke="#94A3B8" strokeWidth="1" />
                    {[6, 12, 16, 22, 28, 34, 40, 47, 54, 62, 70].map((bx, i) => (
                      <line key={bx} x1={bx} y1="6" x2={bx} y2="26" stroke="#0F172A" strokeWidth={i % 3 === 0 ? 2.4 : 1.2} />
                    ))}
                    <text x="40" y="45" textAnchor="middle" fontSize="8" fontWeight="800" fill={state.barcodeVerified ? '#15803D' : '#6D28D9'}>
                      {state.barcodeVerified ? (isAr ? 'تم التحقق ✓' : 'VERIFIED ✓') : (isAr ? 'انقر للتحقق' : 'TAP TO SCAN')}
                    </text>
                  </g>
                </g>

                <PhlebotomyArmSVG
                  x={20}
                  y={94}
                  tourniquetApplied={state.tourniquetApplied}
                  tourniquetRemoved={state.tourniquetRemoved}
                  tourniquetSeconds={state.tourniquetSeconds}
                  alcoholWiped={state.alcoholWiped}
                  needleInserted={state.needleInserted}
                  bloodFlash={state.tubeFillPct > 4}
                  gauzeApplied={state.gauzeApplied}
                  isAr={isAr}
                  highlightZone={
                    !state.tourniquetApplied && state.barcodeVerified
                      ? 'tourniquet'
                      : state.tourniquetApplied && !state.needleInserted
                        ? 'vein'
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
                <g transform="translate(278, 224)">
                  <rect x="0" y="0" width="82" height="100" rx="12" fill="#F8FAFC" stroke={state.selectedTube ? '#7C3AED' : '#0284C7'} strokeWidth="2" strokeDasharray={state.selectedTube ? undefined : '5 3'} />
                  <text x="41" y="15" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#334155">
                    {isAr ? 'منفذ الأنبوب' : 'Draw Dock'}
                  </text>
                  {state.selectedTube ? (
                    <g
                      style={{ cursor: 'grab' }}
                      onPointerDown={state.tubeFillPct >= 100 && state.gauzeApplied ? startDrag('filled-tube-mix') : undefined}
                    >
                      <VacutainerTubeSVG
                        type={state.selectedTube}
                        x={41}
                        y={20}
                        scale={0.78}
                        fillPct={state.tubeFillPct}
                        hemolyzed={state.hemolyzed}
                        rotationDeg={activeDrag === 'filled-tube-mix' && dragPt ? Math.max(-65, Math.min(65, (270 - dragPt.y) * 0.9)) : 0}
                      />
                    </g>
                  ) : (
                    <text x="41" y="58" textAnchor="middle" fontSize="9" fontWeight="700" fill="#94A3B8">
                      {isAr ? 'ضع الأنبوب' : 'Drop Tube'}
                    </text>
                  )}
                </g>

                {/* Status Box */}
                <g transform="translate(22, 240)">
                  <rect x="0" y="0" width="240" height="72" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  <text x="14" y="20" fontSize="10" fontWeight="800" fill="#0F172A">
                    {isAr ? 'حالة عينة PCR:' : 'PCR Specimen Status:'}
                  </text>
                  <text x="14" y="38" fontSize="9.5" fontWeight="700" fontFamily="ui-monospace, monospace" fill="#6D28D9" direction="ltr">
                    {`Fill: ${Math.round(state.tubeFillPct)}%  •  Invert: ${state.inversionCount}/${REQUIRED_EDTA_INVERSIONS}`}
                  </text>
                  <text x="14" y="56" fontSize="9" fontWeight="700" fill="#475569">
                    {isAr ? 'اقلب الأنبوب بلطف 8× ثم اسحبه للاستخلاص' : 'Invert gently 8× then drag to Extraction'}
                  </text>
                </g>

                {/* Tool Row */}
                <rect x="16" y="318" width="388" height="62" rx="12" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />
                <g transform={activeDrag === 'tourniquet' && dragPt ? `translate(${dragPt.x}, ${dragPt.y})` : 'translate(64, 348)'} style={{ cursor: 'grab' }} onPointerDown={startDrag('tourniquet')}>
                  <rect x="-32" y="-12" width="64" height="24" rx="8" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.4" />
                  <text x="0" y="3" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF">{isAr ? 'رباط' : 'Tourniquet'}</text>
                </g>
                <g transform={activeDrag === 'alcohol' && dragPt ? `translate(${dragPt.x}, ${dragPt.y})` : 'translate(160, 348)'} style={{ cursor: 'grab' }} onPointerDown={startDrag('alcohol')}>
                  <rect x="-26" y="-15" width="52" height="30" rx="6" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.4" />
                  <text x="0" y="2" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#0C4A6E">{isAr ? 'كحول 70%' : '70% Alc'}</text>
                </g>
                <g transform={activeDrag === 'needle' && dragPt ? `translate(${dragPt.x}, ${dragPt.y})` : 'translate(256, 348)'} style={{ cursor: 'grab' }} onPointerDown={startDrag('needle')}>
                  <rect x="-30" y="-11" width="44" height="22" rx="6" fill="#0D9488" stroke="#115E59" strokeWidth="1.4" />
                  <line x1="14" y1="0" x2="32" y2="0" stroke="#334155" strokeWidth="2.4" />
                  <text x="-8" y="3" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#FFFFFF">{isAr ? 'إبرة' : 'Needle'}</text>
                </g>
                <g transform={activeDrag === 'gauze' && dragPt ? `translate(${dragPt.x}, ${dragPt.y})` : 'translate(348, 348)'} style={{ cursor: 'grab' }} onPointerDown={startDrag('gauze')}>
                  <rect x="-24" y="-15" width="48" height="30" rx="5" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.4" />
                  <text x="0" y="2" textAnchor="middle" fontSize="8" fontWeight="900" fill="#334155">{isAr ? 'شاش' : 'Gauze'}</text>
                </g>

                {/* 3 Vacutainer Tubes + Extraction Portal */}
                <rect x="16" y="390" width="246" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {VACUTAINER_ORDER.map((tid, idx) => {
                  const tx = 64 + idx * 74;
                  const isDragging = activeDrag === `tube-${tid}` && dragPt;
                  return (
                    <g key={tid} style={{ cursor: 'grab' }} onPointerDown={startDrag(`tube-${tid}`)}>
                      <VacutainerTubeSVG
                        type={tid}
                        x={isDragging ? dragPt.x : tx}
                        y={isDragging ? dragPt.y - 40 : 398}
                        scale={0.78}
                        selected={state.selectedTube === tid}
                      />
                      <text x={tx} y="479" textAnchor="middle" fontSize="8" fontWeight="800" fill="#334155">
                        {VACUTAINER_TUBES[tid].capLabel}
                      </text>
                    </g>
                  );
                })}

                <g data-testid="pcr-s1a-next-portal">
                  <rect x="274" y="390" width="130" height="98" rx="14" fill={state.inversionCount >= REQUIRED_EDTA_INVERSIONS ? '#F5F3FF' : '#F8FAFC'} stroke={state.inversionCount >= REQUIRED_EDTA_INVERSIONS ? '#7C3AED' : '#94A3B8'} strokeWidth="2" strokeDasharray="6 3" />
                  <text x="339" y="434" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#5B21B6">
                    {isAr ? 'استخلاص DNA ←' : 'Extract DNA →'}
                  </text>
                  <text x="339" y="452" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B">
                    {isAr ? 'اسحب الأنبوب هنا' : 'Drop mixed tube'}
                  </text>
                </g>
              </g>
            )}

            {/* ---------------- SCENE 1B: SPIN COLUMN & MICRO-UV ---------------- */}
            {state.scene === 'scene1' && state.scene1Stage === 'extraction' && (
              <g>
                <text x="210" y="36" textAnchor="middle" fontSize="13" fontWeight="900" fill="#0F172A">
                  {isAr ? 'استخلاص DNA وقياس النقاء (Micro-UV)' : 'DNA Spin-Column Extraction & Micro-UV'}
                </text>

                <g onPointerDown={handleExtractionSpin}>
                  <SpinColumnExtractionSVG
                    x={0}
                    y={64}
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
                  x={308}
                  y={76}
                  loaded={state.microUvLoaded}
                  measured={state.microUvMeasured}
                  readings={microUv}
                  isAr={isAr}
                />

                {/* Draggable 2 µL eluted DNA drop */}
                {state.dnaEluted && (
                  <g
                    style={{ cursor: 'grab' }}
                    onPointerDown={startDrag('ext-dna-drop')}
                    data-testid="eluted-dna-drop"
                  >
                    <circle
                      cx={activeDrag === 'ext-dna-drop' && dragPt ? dragPt.x : 83}
                      cy={activeDrag === 'ext-dna-drop' && dragPt ? dragPt.y : 226}
                      r="16"
                      fill="#0EA5E9"
                      stroke="#0C4A6E"
                      strokeWidth="2"
                    />
                    <text
                      x={activeDrag === 'ext-dna-drop' && dragPt ? dragPt.x : 83}
                      y={(activeDrag === 'ext-dna-drop' && dragPt ? dragPt.y : 226) + 3.5}
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="900"
                      fill="#FFFFFF"
                      direction="ltr"
                    >
                      DNA
                    </text>
                  </g>
                )}

                {/* Reagents Row: Buffy Coat, Lysis, Cold Ethanol, Elution, Balance */}
                <rect x="18" y="294" width="384" height="98" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
                {[
                  { id: 'ext-buffy' as PcrDragItem, x: 56, label: 'Buffy', color: '#991B1B', done: state.buffyLoaded },
                  { id: 'ext-lysis' as PcrDragItem, x: 132, label: 'Lysis', color: '#D97706', done: state.lysisAdded },
                  { id: 'ext-ethanol' as PcrDragItem, x: 208, label: 'EtOH', color: '#0284C7', done: state.ethanolAdded },
                  { id: 'ext-elution' as PcrDragItem, x: 284, label: 'Elute', color: '#0D9488', done: state.elutionAdded },
                  { id: 'ext-balance' as PcrDragItem, x: 360, label: 'BAL', color: '#475569', done: state.extractionBalanceLoaded },
                ].map((v) => {
                  const isDragging = activeDrag === v.id && dragPt;
                  return (
                    <g key={v.id} style={{ cursor: 'grab' }} onPointerDown={startDrag(v.id)}>
                      <rect
                        x={(isDragging ? dragPt.x : v.x) - 24}
                        y={(isDragging ? dragPt.y : 342) - 26}
                        width="48"
                        height="52"
                        rx="9"
                        fill={v.color}
                        stroke={v.done ? '#16A34A' : '#0F172A'}
                        strokeWidth={v.done ? 2.4 : 1.2}
                      />
                      <text
                        x={isDragging ? dragPt.x : v.x}
                        y={(isDragging ? dragPt.y : 342) + 4}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                        fill="#FFFFFF"
                        direction="ltr"
                      >
                        {v.label}
                      </text>
                    </g>
                  );
                })}

                {/* Portal to Scene 2 PCR Setup */}
                <g data-testid="pcr-s1b-next-portal">
                  <rect x="34" y="408" width="352" height="72" rx="14" fill={state.microUvMeasured ? '#F5F3FF' : '#F8FAFC'} stroke={state.microUvMeasured ? '#7C3AED' : '#94A3B8'} strokeWidth="2" strokeDasharray="6 3" />
                  <text x="210" y="440" textAnchor="middle" fontSize="11.5" fontWeight="900" fill={state.microUvMeasured ? '#5B21B6' : '#64748B'}>
                    {isAr ? 'اسحب قطرة DNA إلى منضدة PCR (المرحلة 2) ←' : 'Drop DNA Here for Scene 2 PCR Setup →'}
                  </text>
                  <text x="210" y="460" textAnchor="middle" fontSize="9" fontWeight="700" fontFamily="ui-monospace, monospace" fill="#475569" direction="ltr">
                    {state.microUvMeasured
                      ? `A260=${microUv.a260.toFixed(2)}  •  A280=${microUv.a280.toFixed(2)}  •  ${microUv.concNgUl.toFixed(1)} ng/µL`
                      : 'Read Micro-UV first'}
                  </text>
                </g>
              </g>
            )}

            {/* ---------------- SCENE 2: ICE-BLOCK PCR & THERMAL CYCLER ---------------- */}
            {state.scene === 'scene2' && (
              <g>
                <g onPointerDown={startDrag('pcr-strip')} style={{ cursor: 'grab' }}>
                  <IceBlockPcrRackSVG
                    x={activeDrag === 'pcr-strip' && dragPt ? dragPt.x - 99 : 14}
                    y={activeDrag === 'pcr-strip' && dragPt ? dragPt.y - 50 : 28}
                    tubes={state.pcrTubes}
                    isAr={isAr}
                  />
                </g>

                <ThermalCyclerSVG
                  x={220}
                  y={92}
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
                />

                {/* Reagents: MM, Taq, H₂O, PC, Pt */}
                {S2_REAGENTS.map((r) => (
                  <g key={r.id} data-testid={`pcr-reagent-${r.id}`}>
                    <rect x={r.x} y={r.y} width="44" height="52" rx="9" fill={r.color} stroke="#334155" strokeWidth="1.4" />
                    <text x={r.x + 22} y={r.y + 30} textAnchor="middle" fontSize="9.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill={r.textColor} direction="ltr">
                      {r.label}
                    </text>
                  </g>
                ))}

                <TipBoxSVG x={22} y={338} isAr={isAr} highlight={state.tipState === 'none'} />
                <WasteBinSVG x={116} y={338} isAr={isAr} highlight={state.tipState !== 'none' && state.tipState !== 'clean'} />

                {/* Tip Status & Temperature Summary */}
                <rect x="20" y="410" width="186" height="72" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                <text x="113" y="432" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#475569">
                  {isAr ? 'حالة الـ Tip' : 'Active Tip'}
                </text>
                <text x="113" y="454" textAnchor="middle" fontSize="10.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#0F172A" direction="ltr">
                  {state.tipState.toUpperCase()}
                </text>
                <text x="113" y="472" textAnchor="middle" fontSize="8.5" fontWeight="700" fill={state.annealingTempC === OPTIMAL_ANNEALING_C ? '#15803D' : '#B45309'} direction="ltr">
                  {`T_ann = ${state.annealingTempC} °C`}
                </text>

                {/* Portal to Scene 3 Gel */}
                <g data-testid="pcr-s2-next-portal">
                  <rect x="220" y="410" width="184" height="72" rx="12" fill={state.cyclerComplete ? '#F5F3FF' : '#F8FAFC'} stroke={state.cyclerComplete ? '#7C3AED' : '#94A3B8'} strokeWidth="2" strokeDasharray="6 3" />
                  <text x="312" y="444" textAnchor="middle" fontSize="10.5" fontWeight="900" fill={state.cyclerComplete ? '#5B21B6' : '#64748B'}>
                    {isAr ? 'اسحب الشريط للهلام وUV ←' : 'Drop Strip for Gel & UV →'}
                  </text>
                  <text x="312" y="462" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#64748B">
                    {state.cyclerComplete ? (isAr ? 'اكتملت 35 دورة ✓' : '35 Cycles Complete ✓') : (isAr ? 'أكمل التشغيل الحراري' : 'Run cycler first')}
                  </text>
                </g>

                <g onPointerDown={startDrag('pipette-s2')}>
                  <MicropipetteSVG x={pipettePos.x} y={pipettePos.y} tipState={state.tipState === 'none' ? 'none' : state.tipState === 'clean' ? 'clean' : 'patient'} angleDeg={activeDrag === 'pipette-s2' ? -18 : 0} />
                </g>
              </g>
            )}

            {/* ---------------- SCENE 3: AGAROSE GEL & UV ---------------- */}
            {state.scene === 'scene3' && !state.gelOnUv && (
              <g>
                <g onPointerDown={state.electrophoresisComplete ? startDrag('gel-slab') : undefined} style={{ cursor: state.electrophoresisComplete ? 'grab' : 'default' }}>
                  <AgaroseGelTankSVG
                    x={activeDrag === 'gel-slab' && dragPt ? dragPt.x - 122 : 16}
                    y={activeDrag === 'gel-slab' && dragPt ? dragPt.y - 98 : 26}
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

                {/* Draggable Black (−) & Red (+) Electrode Plugs */}
                <g transform={activeDrag === 'plug-black' && dragPt ? `translate(${dragPt.x}, ${dragPt.y})` : 'translate(332, 92)'} style={{ cursor: 'grab' }} onPointerDown={startDrag('plug-black')} data-testid="draggable-plug-black">
                  <rect x="-44" y="-18" width="88" height="36" rx="10" fill="#0F172A" stroke="#64748B" strokeWidth="1.6" />
                  <text x="0" y="4" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF" direction="ltr">
                    {isAr ? 'أسود (−)' : 'Black (−)'}
                  </text>
                </g>
                <g transform={activeDrag === 'plug-red' && dragPt ? `translate(${dragPt.x}, ${dragPt.y})` : 'translate(332, 152)'} style={{ cursor: 'grab' }} onPointerDown={startDrag('plug-red')} data-testid="draggable-plug-red">
                  <rect x="-44" y="-18" width="88" height="36" rx="10" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.6" />
                  <text x="0" y="4" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#FFFFFF" direction="ltr">
                    {isAr ? 'أحمر (+)' : 'Red (+)'}
                  </text>
                </g>

                {/* Sample Vials: L, NTC, PC, Pt */}
                {S3_SAMPLES.map((s) => (
                  <g key={s.id} data-testid={`gel-vial-${s.id}`}>
                    <rect x={s.x} y={s.y} width="44" height="50" rx="9" fill={s.color} stroke="#334155" strokeWidth="1.4" />
                    <text x={s.x + 22} y={s.y + 29} textAnchor="middle" fontSize="9.5" fontWeight="900" fontFamily="ui-monospace, monospace" fill="#FFFFFF" direction="ltr">
                      {s.label}
                    </text>
                  </g>
                ))}

                <TipBoxSVG x={22} y={338} isAr={isAr} highlight={state.tipState === 'none'} />
                <WasteBinSVG x={116} y={338} isAr={isAr} highlight={state.tipState !== 'none' && state.tipState !== 'clean'} />

                {/* Compact UV Transilluminator Drop Target */}
                <g data-testid="uv-drop-target">
                  <rect x="20" y="410" width="286" height="72" rx="14" fill="#09090B" stroke={state.electrophoresisComplete ? '#A855F7' : '#475569'} strokeWidth="2" strokeDasharray={state.electrophoresisComplete ? '6 3' : undefined} />
                  <text x="163" y="442" textAnchor="middle" fontSize="11" fontWeight="900" fill="#E9D5FF">
                    {isAr ? 'جهاز UV (312 nm) — اسحب الهلام هنا' : 'UV Transilluminator — Drop Gel Here'}
                  </text>
                  <text x="163" y="460" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#A78BFA">
                    {state.electrophoresisComplete ? (isAr ? 'اكتمل الفصل ✓' : 'Run complete ✓') : (isAr ? 'شغّل 100 V أولاً' : 'Run 100 V first')}
                  </text>
                </g>

                <g onPointerDown={startDrag('pipette-s3')}>
                  <MicropipetteSVG x={pipettePos.x} y={pipettePos.y} tipState={state.tipState === 'none' ? 'none' : state.tipState === 'clean' ? 'clean' : 'tmb'} angleDeg={activeDrag === 'pipette-s3' ? -18 : 0} />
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

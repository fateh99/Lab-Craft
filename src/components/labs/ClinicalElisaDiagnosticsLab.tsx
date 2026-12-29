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
  ElisaIncubatorSVG,
  ElisaReaderSVG,
  ElisaRealityBridgeCard,
  ElisaStripPlateSVG,
  ElisaWashCombSVG,
  EmptyDashedSlotSVG,
  MicropipetteSVG,
  MiniCentrifugeSVG,
  SharedPhlebotomyStage,
  TipBoxSVG,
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
  /** Suppresses duplicated inner header/icons when embedded inside FullPatientJourneyLab */
  embeddedInJourney?: boolean;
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

export interface ReagentBottleSpec {
  id: Exclude<PipetteTipState, 'none' | 'clean'>;
  x: number;
  y: number;
  label: string;
  roleLabel: LocalizedText;
  capColor: string;
  glassColor: string;
  liquidColor: string;
  textColor: string;
  amberGlass?: boolean;
  acidRing?: boolean;
}

/** Single shared coordinate map for ELISA Scene 3 (viewBox="0 0 420 600"). */
export const S3_ANCHORS = {
  stripOrigin: { x: 40, y: 74 },
  stripCenter: { x: 210, y: 121 },
  /** Wash comb parked directly above the 4 washed wells (NC, PC, Pt-1, Pt-2; Blank NOT washed). */
  washCombDock: { x: 132, y: 12 },
  wells: {
    blank: { x: 82, y: 120 },
    nc: { x: 146, y: 120 },
    pc: { x: 210, y: 120 },
    pt1: { x: 274, y: 120 },
    pt2: { x: 338, y: 120 },
  } as Record<ElisaWellId, { x: number; y: number }>,
  tipBoxOrigin: { x: 22, y: 298 },
  tipBoxCenter: { x: 59, y: 323 },
  wasteBinOrigin: { x: 126, y: 298 },
  wasteBinCenter: { x: 158, y: 323 },
  tipStatusCard: { x: 214, y: 298, w: 108, h: 52 },
  /** Dedicated right-side stand strictly clear of reagent bottles (y<=274) and strip (y<=168). */
  pipetteStand: { x: 368, y: 336 },
  readerOrigin: { x: 20, y: 416 },
  /** Dead-center inside the protruding motorized 5-well carrier tray opening. */
  readerSlot: { x: 108, y: 522 },
  /** Generous drop target center covering full reader chassis front face. */
  readerCenter: { x: 108, y: 492 },
  incubatorOrigin: { x: 216, y: 416 },
  /** Dead-center inside the recessed thermal chamber strip bay. */
  incubatorSlot: { x: 304, y: 520 },
  /** Generous drop target center covering full incubator chassis front face. */
  incubatorCenter: { x: 308, y: 492 },
} as const;

export const REAGENT_BOTTLES: readonly ReagentBottleSpec[] = [
  {
    id: 'nc',
    x: 20,
    y: 198,
    label: 'NC',
    roleLabel: { ar: 'سالب', en: 'Neg Ctrl' },
    capColor: '#64748B',
    glassColor: '#F8FAFC',
    liquidColor: '#CBD5E1',
    textColor: '#0F172A',
  },
  {
    id: 'pc',
    x: 84,
    y: 198,
    label: 'PC',
    roleLabel: { ar: 'موجب', en: 'Pos Ctrl' },
    capColor: '#D97706',
    glassColor: '#FFFBEB',
    liquidColor: '#FDE68A',
    textColor: '#78350F',
  },
  {
    id: 'patient',
    x: 148,
    y: 198,
    label: 'PT',
    roleLabel: { ar: 'المريض', en: 'Patient' },
    capColor: '#EAB308',
    glassColor: '#FEFCE8',
    liquidColor: '#FACC15',
    textColor: '#713F12',
  },
  {
    id: 'conjugate',
    x: 212,
    y: 198,
    label: 'HRP',
    roleLabel: { ar: 'مقترن', en: 'Conjugate' },
    capColor: '#EA580C',
    glassColor: '#FFF7ED',
    liquidColor: '#FB923C',
    textColor: '#7C2D12',
  },
  {
    id: 'tmb',
    x: 276,
    y: 198,
    label: 'TMB',
    roleLabel: { ar: 'ركيزة', en: 'Substrate' },
    capColor: '#2563EB',
    glassColor: '#78350F',
    liquidColor: '#451A03',
    textColor: '#FEF3C7',
    amberGlass: true,
  },
  {
    id: 'stop',
    x: 340,
    y: 198,
    label: 'H₂SO₄',
    roleLabel: { ar: 'موقّف', en: 'Stop Acid' },
    capColor: '#0F172A',
    glassColor: '#334155',
    liquidColor: '#475569',
    textColor: '#F8FAFC',
    acidRing: true,
  },
];

/** Strict phase gating: ELISA strip drag is ONLY unlocked when moving to incubator or reader! */
export function isElisaStripDragAllowed(phase: ReturnType<typeof getElisaAssayPhase>): boolean {
  return phase === 'incubate-1' || phase === 'incubate-2' || phase === 'read';
}

const SCENE_TABS: Array<{ id: ClinicalElisaSceneId; num: number; title: LocalizedText }> = [
  { id: 'scene1', num: 1, title: { ar: 'السحب', en: 'Draw' } },
  { id: 'scene2', num: 2, title: { ar: 'الطرد', en: 'Spin' } },
  { id: 'scene3', num: 3, title: { ar: 'ELISA', en: 'ELISA' } },
  { id: 'scene4', num: 4, title: { ar: 'القرار', en: 'Report' } },
];

const WELL_CENTERS: Record<ElisaWellId, { x: number; y: number }> = S3_ANCHORS.wells;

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
  embeddedInJourney,
  onJourneyRoomComplete,
}) => {
  const isEmbedded = embeddedInJourney ?? journeyMode;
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
  const [pipettePos, setPipettePos] = useState<{ x: number; y: number }>(S3_ANCHORS.pipetteStand);
  const [washPos, setWashPos] = useState<{ x: number; y: number }>(S3_ANCHORS.washCombDock);
  const [washStreaming, setWashStreaming] = useState(false);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const [dropletFx, setDropletFx] = useState<{ x: number; y: number; color: string; id: number } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanPct, setScanPct] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [showMeTrigger, setShowMeTrigger] = useState(0);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState<CalcContextValue[]>([]);

  // Initial grab offset so objects never jump sideways on touch-down
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dropletTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  // Shake / inversion velocity tracking (smooth vertical 0°↔180° flip)
  const mixLastYRef = useRef<number | null>(null);
  const mixDirRef = useRef<1 | -1 | 0>(0);
  const mixLastTimeRef = useRef<number>(0);
  const mixDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const mixMovedRef = useRef(false);
  const washPassedPlateRef = useRef(false);
  const completionFiredRef = useRef(false);

  useEffect(() => {
    return () => {
      if (dropletTimerRef.current !== null) window.clearTimeout(dropletTimerRef.current);
      if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
    };
  }, []);

  // Automatically park micropipette safely in stand when strip-moving phase begins
  useEffect(() => {
    if (state.scene === 'scene3' && isElisaStripDragAllowed(assayPhase) && activeDrag !== 'pipette') {
      setPipettePos(S3_ANCHORS.pipetteStand);
    }
  }, [state.scene, assayPhase, activeDrag]);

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

  // rAF: Scene 3 Microplate Reader 450 nm optical scan sweep (~1.45s) before revealing OD values
  useEffect(() => {
    if (!isScanning) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setScanPct((prevPct) => {
        const next = Math.min(100, prevPct + dt * 68);
        if (next >= 100) {
          done = true;
          return 100;
        }
        return next;
      });
      if (done) {
        setIsScanning(false);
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
          };
        });
        if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          setState((prev) => (prev.scene === 'scene3' ? { ...prev, scene: 'scene4' } : prev));
        }, 900);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isScanning]);

  const handleModeChange = useCallback(
    (nextMode: LabMode) => {
      setLocalMode(nextMode);
      diagCtx?.setMode(toLabRunMode(nextMode));
      const nextCase: MolecularCaseId =
        nextMode === 'exam' ? selectExamCaseId() : TRAINING_CASE_IDS[0];
      completionFiredRef.current = false;
      if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
      setIsScanning(false);
      setScanPct(0);
      setState(createInitialClinicalElisaState(nextMode, nextCase));
      setNeedleOffset({ x: 0, y: 0 });
      setFlipAngle(0);
      setPipettePos(S3_ANCHORS.pipetteStand);
      setWashPos(S3_ANCHORS.washCombDock);
    },
    [diagCtx]
  );

  const handleReset = useCallback(() => {
    labAudio.playClick();
    completionFiredRef.current = false;
    if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
    setIsScanning(false);
    setScanPct(0);
    const nextCase: MolecularCaseId =
      mode === 'exam' ? selectExamCaseId() : state.caseId;
    setState(createInitialClinicalElisaState(mode, nextCase));
    setNeedleOffset({ x: 0, y: 0 });
    setFlipAngle(0);
    setPipettePos(S3_ANCHORS.pipetteStand);
    setWashPos(S3_ANCHORS.washCombDock);
  }, [mode, state.caseId]);

  const handleCaseSelect = useCallback(
    (nextId: MolecularCaseId) => {
      if (mode === 'exam') return;
      labAudio.playClick();
      completionFiredRef.current = false;
      if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
      setIsScanning(false);
      setScanPct(0);
      setState(createInitialClinicalElisaState('training', nextId));
      setNeedleOffset({ x: 0, y: 0 });
      setFlipAngle(0);
      setPipettePos(S3_ANCHORS.pipetteStand);
      setWashPos(S3_ANCHORS.washCombDock);
    },
    [mode]
  );

  // Trigger optical 450 nm Plate Scan when dropped into Reader (OD revealed strictly AFTER completion)
  const performPlateRead = useCallback(() => {
    if (isScanning || state.readComplete) return;
    labAudio.playClick();
    setState((prev) => ({ ...prev, plateInReader: true }));
    setScanPct(0);
    setIsScanning(true);
  }, [isScanning, state.readComplete]);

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
      const standOrigin = S3_ANCHORS.pipetteStand;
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
            instruction: isAr ? 'اسحب الماصّة 50 µL لعلبة الأطراف لتركيب طرف نظيف' : 'Drag 50 µL pipette to tip box for fresh tip',
            from: standOrigin,
            to: S3_ANCHORS.tipBoxCenter,
            actionType: 'drag',
            label: isAr ? 'طرف جديد' : 'New tip',
          };
        }
        if (state.tipState !== 'clean' && state.tipState !== neededReagent) {
          return {
            stepKey: `s3-eject-${nextWell}`,
            instruction: isAr ? 'اسحب الماصّة لسلة النفايات لتغيير الطرف' : 'Drag pipette to waste bin to eject tip',
            from: standOrigin,
            to: S3_ANCHORS.wasteBinCenter,
            actionType: 'drag',
            label: isAr ? 'تخلّص' : 'Eject',
          };
        }
        if (state.tipState === 'clean') {
          const bottle = REAGENT_BOTTLES.find((b) => b.id === neededReagent)!;
          return {
            stepKey: `s3-asp-${neededReagent}`,
            instruction: isAr ? `اسحب الماصّة لزجاجة ${bottle.label} للشفط` : `Aspirate ${bottle.label} with micropipette`,
            from: standOrigin,
            to: { x: bottle.x + 27, y: bottle.y + 12 },
            actionType: 'drag',
            label: bottle.label,
          };
        }
        return {
          stepKey: `s3-disp-${nextWell}`,
          instruction: isAr
            ? `وزّع ${neededReagent === 'patient' ? 'PT' : neededReagent.toUpperCase()} في البئر ${nextWell === 'pt1' ? 'Pt-1' : nextWell === 'pt2' ? 'Pt-2' : nextWell.toUpperCase()}`
            : `Dispense into ${nextWell.toUpperCase()} well`,
          from: standOrigin,
          to: WELL_CENTERS[nextWell],
          actionType: 'drag',
          label: nextWell === 'pt1' ? 'Pt-1' : nextWell === 'pt2' ? 'Pt-2' : nextWell.toUpperCase(),
        };
      }

      if (assayPhase === 'incubate-1' || assayPhase === 'incubate-2') {
        return {
          stepKey: `s3-${assayPhase}`,
          instruction: isAr ? 'اسحب شريحة ELISA إلى الحاضنة عند 37.0 °C' : 'Drag ELISA strip into 37.0 °C incubator',
          from: S3_ANCHORS.stripCenter,
          to: S3_ANCHORS.incubatorSlot,
          actionType: 'drag',
          label: '37.0 °C',
        };
      }

      if (assayPhase === 'wash-1' || assayPhase === 'wash-2') {
        return {
          stepKey: `s3-${assayPhase}`,
          instruction: isAr ? 'مرّر مشط الغسيل PBST فوق NC و PC و Pt-1 و Pt-2 (3×)' : 'Swipe PBST wash comb across NC–Pt-2 (3×)',
          from: { x: S3_ANCHORS.washCombDock.x + 110, y: S3_ANCHORS.washCombDock.y + 18 },
          to: { x: 242, y: S3_ANCHORS.stripCenter.y },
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
        const wellLabel = nextWell === 'pt1' ? 'Pt-1' : nextWell === 'pt2' ? 'Pt-2' : nextWell.toUpperCase();
        if (state.tipState === 'none') {
          return {
            stepKey: `s3-tip-${reagentId}`,
            instruction: isAr
              ? reagentId === 'conjugate'
                ? 'ركّب طرفاً نظيفاً لإضافة كاشف HRP-Conjugate للآبار'
                : `ركّب طرفاً نظيفاً قبل إضافة ${bottle.label}`
              : `Mount fresh tip for ${bottle.label}`,
            from: standOrigin,
            to: S3_ANCHORS.tipBoxCenter,
            actionType: 'drag',
            label: isAr ? 'طرف جديد' : 'New tip',
          };
        }
        if (state.tipState !== 'clean' && state.tipState !== reagentId) {
          return {
            stepKey: `s3-eject-${reagentId}`,
            instruction: isAr ? 'ارمِ الطرف المستعمل في النفايات' : 'Eject previous tip into waste bin',
            from: standOrigin,
            to: S3_ANCHORS.wasteBinCenter,
            actionType: 'drag',
            label: isAr ? 'تخلّص' : 'Eject',
          };
        }
        if (state.tipState === 'clean') {
          return {
            stepKey: `s3-asp-${reagentId}`,
            instruction: isAr
              ? reagentId === 'conjugate'
                ? 'أضف كاشف HRP-Conjugate للآبار — اشفط من زجاجة HRP'
                : `اشفط ${bottle.label} من الزجاجة`
              : `Aspirate ${bottle.label} reagent`,
            from: standOrigin,
            to: { x: bottle.x + 27, y: bottle.y + 12 },
            actionType: 'drag',
            label: bottle.label,
          };
        }
        return {
          stepKey: `s3-disp-${reagentId}-${nextWell}`,
          instruction: isAr
            ? `أضف ${reagentId === 'conjugate' ? 'كاشف HRP-Conjugate' : bottle.label} إلى البئر ${wellLabel}`
            : `Dispense ${bottle.label} into ${wellLabel}`,
          from: standOrigin,
          to: WELL_CENTERS[nextWell],
          actionType: 'drag',
          label: wellLabel,
        };
      }

      if (isScanning) {
        return {
          stepKey: 's3-scanning',
          instruction: isAr ? 'جاري قراءة الشريحة ضوئياً عند 450 nm…' : 'Scanning strip optically at 450 nm…',
          from: S3_ANCHORS.readerSlot,
          to: S3_ANCHORS.readerSlot,
          actionType: 'tap',
          label: '450 nm',
        };
      }

      if (state.readComplete) {
        return {
          stepKey: 's3-read-complete',
          instruction: isAr
            ? 'اكتملت القراءة ✓ — افتح تبويب القرار لإدخال نسبة S/CO'
            : 'Read complete ✓ — open Report tab to enter S/CO',
          from: S3_ANCHORS.readerSlot,
          to: S3_ANCHORS.readerSlot,
          actionType: 'tap',
          label: '✓',
        };
      }

      return {
        stepKey: 's3-read',
        instruction: isAr ? 'اسحب شريحة ELISA إلى قارئ OD • 450 nm' : 'Drag ELISA strip into OD • 450 nm reader',
        from: S3_ANCHORS.stripCenter,
        to: S3_ANCHORS.readerSlot,
        actionType: 'drag',
        label: '450 nm',
      };
    }

    return null;
  }, [assayPhase, isAr, isScanning, mode, state]);

  // Unified SVG pointer handlers
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!activeDrag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      setDragPt(pt);

      if (activeDrag === 'pipette') {
        const nextX = pt.x - dragOffsetRef.current.x;
        const nextY = pt.y - dragOffsetRef.current.y;
        setPipettePos({ x: nextX, y: nextY });
        const tipPt = { x: nextX, y: nextY + 30 };
        if (dist(tipPt, S3_ANCHORS.tipBoxCenter) < 48) {
          setHoverTarget('tip-box');
        } else if (dist(tipPt, S3_ANCHORS.wasteBinCenter) < 48) {
          setHoverTarget('waste-bin');
        } else {
          const b = REAGENT_BOTTLES.find((bt) => dist(tipPt, { x: bt.x + 27, y: bt.y + 24 }) < 34);
          if (b) setHoverTarget(`bottle-${b.id}`);
          else {
            const w = (Object.keys(WELL_CENTERS) as ElisaWellId[]).find((id) => dist(tipPt, WELL_CENTERS[id]) < 34);
            setHoverTarget(w ? `well-${w}` : null);
          }
        }
      } else if (activeDrag === 'needle-remove') {
        setNeedleOffset({
          x: pt.x - 224,
          y: pt.y - 188,
        });
      } else if (activeDrag === 'wash-comb') {
        const cx = pt.x - dragOffsetRef.current.x;
        const cy = pt.y - dragOffsetRef.current.y;
        setWashPos({ x: cx, y: cy });
        const overStrip = cy > 46 && cy < 138 && cx + 110 > 120 && cx + 110 < 360;
        setWashStreaming(overStrip);
        if (overStrip) {
          washPassedPlateRef.current = true;
        } else if (washPassedPlateRef.current && (cy < 32 || cy > 152)) {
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
      } else if (activeDrag === 'elisa-plate') {
        if (dist(pt, S3_ANCHORS.incubatorCenter) < 96 || dist(pt, S3_ANCHORS.incubatorSlot) < 96) {
          setHoverTarget('incubator');
        } else if (dist(pt, S3_ANCHORS.readerCenter) < 96 || dist(pt, S3_ANCHORS.readerSlot) < 96) {
          setHoverTarget('reader');
        } else {
          setHoverTarget(null);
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
        // Hit-test via pipette tip mouth (exact match with visual tip coordinate!)
        const tipPt = {
          x: pt.x - dragOffsetRef.current.x,
          y: pt.y - dragOffsetRef.current.y + 30,
        };
        // 1. Tip box mount
        if (dist(tipPt, S3_ANCHORS.tipBoxCenter) < 52 || dist(pt, S3_ANCHORS.tipBoxCenter) < 52) {
          labAudio.playClick();
          setState((prev) => ({
            ...prev,
            tipState: 'clean',
            tipsUsedCount: prev.tipsUsedCount + 1,
          }));
        }
        // 2. Waste bin eject
        else if (dist(tipPt, S3_ANCHORS.wasteBinCenter) < 52 || dist(pt, S3_ANCHORS.wasteBinCenter) < 52) {
          labAudio.playClick();
          setState((prev) => ({ ...prev, tipState: 'none' }));
        }
        // 3. Reagent aspiration
        else {
          const hitBottle = REAGENT_BOTTLES.find(
            (b) =>
              dist(tipPt, { x: b.x + 27, y: b.y + 24 }) < 34 ||
              dist(pt, { x: b.x + 27, y: b.y + 24 }) < 34
          );
          if (hitBottle) {
            if (state.tipState === 'none') {
              showToast(
                isAr ? 'ركّب طرفاً معقّماً أولاً!' : 'Mount a fresh sterile tip first!'
              );
            } else {
              labAudio.playClick();
              setState((prev) => ({ ...prev, tipState: hitBottle.id }));
            }
          } else {
            // 4. Well dispense (passive geometric hit-testing against WELL_CENTERS!)
            const hitWell = (Object.keys(WELL_CENTERS) as ElisaWellId[]).find(
              (id) => dist(tipPt, WELL_CENTERS[id]) < 36 || dist(pt, WELL_CENTERS[id]) < 32
            );
            if (hitWell && state.tipState !== 'none' && state.tipState !== 'clean') {
              const reagent = state.tipState;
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
                const bottleColor =
                  REAGENT_BOTTLES.find((b) => b.id === reagent)?.liquidColor ?? '#38BDF8';
                setDropletFx({
                  x: WELL_CENTERS[hitWell].x,
                  y: WELL_CENTERS[hitWell].y,
                  color: bottleColor,
                  id: Date.now(),
                });
                if (dropletTimerRef.current !== null) window.clearTimeout(dropletTimerRef.current);
                dropletTimerRef.current = window.setTimeout(() => setDropletFx(null), 460);
              }
            }
          }
        }
        // Smoothly park pipette back in its dedicated right-hand stand so it never gets stuck over the strip!
        setPipettePos(S3_ANCHORS.pipetteStand);
      } else if (activeDrag === 'wash-comb') {
        washPassedPlateRef.current = false;
        setWashStreaming(false);
        setWashPos(S3_ANCHORS.washCombDock);
      } else if (activeDrag === 'elisa-plate') {
        // Incubator drop (generous full-chassis hit-box)
        if (dist(pt, S3_ANCHORS.incubatorCenter) < 96 || dist(pt, S3_ANCHORS.incubatorSlot) < 96) {
          if (areSamplesLoaded(state) && !state.incubation1Done) {
            labAudio.playClick();
            setState((prev) => ({ ...prev, plateInIncubator: true }));
          } else if (isConjugateComplete(state) && !state.incubation2Done) {
            labAudio.playClick();
            setState((prev) => ({ ...prev, plateInIncubator: true }));
          }
        }
        // Reader drop (generous full-chassis hit-box)
        else if (dist(pt, S3_ANCHORS.readerCenter) < 96 || dist(pt, S3_ANCHORS.readerSlot) < 96) {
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
      setHoverTarget(null);
      setNeedleOffset({ x: 0, y: 0 });
      setActiveDrag(null);
      setDragPt(null);
    },
    [activeDrag, isAr, mode, performPlateRead, showToast, state, triggerGentleFlip]
  );

  const startDrag = useCallback(
    (item: DragItem) => (e: React.PointerEvent) => {
      // Strict phase gating: never allow grabbing the ELISA strip during pipetting or washing!
      if (item === 'elisa-plate' && !isElisaStripDragAllowed(assayPhase)) {
        return;
      }
      e.stopPropagation();
      svgRef.current?.setPointerCapture?.(e.pointerId);
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      if (item === 'pipette') {
        dragOffsetRef.current = { x: pt.x - pipettePos.x, y: pt.y - pipettePos.y };
      } else if (item === 'wash-comb') {
        dragOffsetRef.current = { x: pt.x - washPos.x, y: pt.y - washPos.y };
      } else if (item === 'elisa-plate') {
        dragOffsetRef.current = {
          x: pt.x - S3_ANCHORS.stripCenter.x,
          y: pt.y - S3_ANCHORS.stripCenter.y,
        };
      } else {
        dragOffsetRef.current = { x: 0, y: 0 };
      }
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
    [assayPhase, pipettePos, washPos]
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
        isEmbedded
          ? 'h-full min-h-0 overflow-hidden'
          : isZeroScrollScene
            ? 'h-[100dvh] overflow-hidden safe-area-lab lab-safe-scroll-landscape'
            : 'min-h-[100dvh] safe-area-lab'
      } flex flex-col bg-slate-50 text-slate-900 select-none`}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Compact Clinical Top Bar (suppressed when embedded inside FullPatientJourneyLab!) */}
      {!isEmbedded && (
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
      )}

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
                  if (autoAdvanceTimerRef.current !== null) window.clearTimeout(autoAdvanceTimerRef.current);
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
          {state.scene === 'scene1' ? (
            <div className="w-full flex-1 min-h-0 max-w-[460px] flex flex-col">
              <SharedPhlebotomyStage
                mode={mode}
                isAr={isAr}
                requiredTube="SST"
                requiredTubeReasonAr="الأنبوب الأصفر (SST) يفصل المصل الصافي لتحليل ELISA"
                requiredTubeReasonEn="Yellow SST separates clean serum required for ELISA assays"
                hasTourniquet
                requiresBarcode
                barcodeVerified={state.barcodeVerified}
                onVerifyBarcode={() => setState((prev) => ({ ...prev, barcodeVerified: true }))}
                patientName={`${caseData.patientName[lang]} — ${caseData.patientAge[lang]}`}
                patientSubline={`${caseData.mrn} • ${caseData.elisa.targetCode}`}
                tourniquetApplied={state.tourniquetApplied}
                tourniquetRemoved={state.tourniquetRemoved}
                tourniquetSeconds={state.tourniquetSeconds}
                alcoholWiped={state.alcoholWiped}
                needleInserted={state.needleInserted}
                needleRemoved={state.needleRemoved}
                selectedTube={state.selectedTube}
                tubeFillPct={state.tubeFillPct}
                gauzeApplied={state.gauzeApplied}
                inversionCount={state.inversionCount}
                requiredInversions={REQUIRED_INVERSIONS}
                hemolyzed={state.hemolyzed}
                showMeTrigger={showMeTrigger}
                onTourniquetApply={() =>
                  setState((prev) => ({ ...prev, tourniquetApplied: true, tourniquetRemoved: false }))
                }
                onTourniquetRemove={() => setState((prev) => ({ ...prev, tourniquetRemoved: true }))}
                onAlcoholComplete={() => setState((prev) => ({ ...prev, alcoholWiped: true }))}
                onNeedleInsert={() =>
                  setState((prev) => ({
                    ...prev,
                    needleInserted: true,
                    needleInsertedWithoutAlcohol: !prev.alcoholWiped,
                    tourniquetLeftOnDuringDraw: !prev.tourniquetApplied,
                  }))
                }
                onNeedleRemove={() => setState((prev) => ({ ...prev, needleRemoved: true }))}
                onTubeMount={(tubeId, isWrong) =>
                  setState((prev) => ({
                    ...prev,
                    selectedTube: tubeId,
                    violations:
                      isWrong && !prev.violations.includes('wrong-tube')
                        ? [...prev.violations, 'wrong-tube']
                        : prev.violations,
                  }))
                }
                onGauzeApply={() => setState((prev) => ({ ...prev, gauzeApplied: true }))}
                onInvertStep={(vigorous) => {
                  if (vigorous) {
                    setState((prev) => ({
                      ...prev,
                      hemolyzed: true,
                      violations: prev.violations.includes('hemolysis')
                        ? prev.violations
                        : [...prev.violations, 'hemolysis'],
                    }));
                  }
                  triggerGentleFlip();
                }}
                onNotice={(text) => showToast(text)}
                nextButtonLabel={isAr ? 'إلى الطرد المركزي' : 'To Centrifuge'}
                onNextStage={() => {
                  setFlipAngle(0);
                  setState((prev) => ({ ...prev, scene: 'scene2' }));
                }}
              />
            </div>
          ) : (
          <svg
            ref={svgRef}
            viewBox={state.scene === 'scene3' ? '0 0 420 600' : '0 0 420 500'}
            preserveAspectRatio="xMidYMin meet"
            direction="ltr"
            className="w-full flex-1 min-h-0 max-w-[460px] rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-100 shadow-sm"
            style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
          >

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

            {/* ================= SCENE 3: 96-WELL ELISA EXECUTION (STRICT 5-LAYER Z-ORDER) ================= */}
            {state.scene === 'scene3' && (() => {
              const stripDragAllowed =
                isElisaStripDragAllowed(assayPhase) && !isScanning && !state.readComplete;
              const requiredReagentId: Exclude<PipetteTipState, 'none' | 'clean'> | null =
                mode !== 'training'
                  ? null
                  : assayPhase === 'sample-loading'
                    ? !state.wells.nc.sampleAdded
                      ? 'nc'
                      : !state.wells.pc.sampleAdded
                        ? 'pc'
                        : 'patient'
                    : assayPhase === 'conjugate'
                      ? 'conjugate'
                      : assayPhase === 'tmb'
                        ? 'tmb'
                        : assayPhase === 'stop'
                          ? 'stop'
                          : null;
              const incPct = Math.round(
                !state.incubation1Done ? state.incubation1Pct : state.incubation2Pct
              );
              const tipStatusLabel = isAr
                ? state.tipState === 'none'
                  ? 'بلا طرف'
                  : state.tipState === 'clean'
                    ? 'طرف نظيف'
                    : state.tipState === 'patient'
                      ? 'مصل PT'
                      : state.tipState === 'conjugate'
                        ? 'كاشف HRP'
                        : state.tipState === 'stop'
                          ? 'حمض H₂SO₄'
                          : state.tipState === 'tmb'
                            ? 'ركيزة TMB'
                            : state.tipState.toUpperCase()
                : state.tipState.toUpperCase();

              return (
                <g data-testid="elisa-scene3-root">
                  {/* ---------- LAYER 1: Bench, Hardware, Tip Box, Waste Bin, Stand, Bottles ---------- */}
                  {/* Subtle recessed bench tray lines */}
                  <rect
                    x="12"
                    y="186"
                    width="396"
                    height="94"
                    rx="14"
                    fill="#F1F5F9"
                    stroke="#CBD5E1"
                    strokeWidth="1"
                  />

                  {/* Realistic 6 Reagent Bottles Row */}
                  {REAGENT_BOTTLES.map((b) => {
                    const isReq = requiredReagentId === b.id;
                    const isHovered = hoverTarget === `bottle-${b.id}`;
                    return (
                      <g
                        key={b.id}
                        data-testid={`reagent-bottle-${b.id}`}
                        transform={`translate(${b.x}, ${b.y})`}
                      >
                        {/* Training-only glowing halo on active reagent bottle */}
                        {(isReq || isHovered) && (
                          <rect
                            x="-4"
                            y="-12"
                            width="62"
                            height="76"
                            rx="12"
                            fill={isHovered ? 'rgba(13,148,136,0.16)' : 'rgba(14,165,233,0.12)'}
                            stroke={isHovered ? '#0D9488' : '#0284C7'}
                            strokeWidth="2"
                            strokeDasharray={isHovered ? undefined : '4 3'}
                            pointerEvents="none"
                          />
                        )}
                        {/* Ribbed screw cap */}
                        <rect
                          x="15"
                          y="-8"
                          width="24"
                          height="10"
                          rx="2.5"
                          fill={b.capColor}
                          stroke="#0F172A"
                          strokeWidth="1"
                        />
                        <line x1="20" y1="-7" x2="20" y2="1" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.4" />
                        <line x1="27" y1="-7" x2="27" y2="1" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.4" />
                        <line x1="34" y1="-7" x2="34" y2="1" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.4" />
                        {/* Acid hazard collar ring for H₂SO₄ */}
                        {b.acidRing && (
                          <rect x="13" y="2" width="28" height="3.5" rx="1.5" fill="#DC2626" />
                        )}
                        {/* Rounded glass bottle body */}
                        <path
                          d="M 16 2 L 38 2 L 48 16 Q 50 19 50 24 L 50 50 Q 50 56 44 56 L 10 56 Q 4 56 4 50 L 4 24 Q 4 19 6 16 Z"
                          fill={b.glassColor}
                          stroke={b.amberGlass ? '#451A03' : '#334155'}
                          strokeWidth="1.4"
                        />
                        {/* Liquid fill inside bottle */}
                        <path
                          d="M 6 26 L 48 26 L 48 49 Q 48 54 43 54 L 11 54 Q 6 54 6 49 Z"
                          fill={b.liquidColor}
                          opacity={b.amberGlass ? 0.55 : 0.85}
                        />
                        <line x1="6" y1="26" x2="48" y2="26" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.65" />
                        {/* Crisp centered glass sheen */}
                        <path d="M 11 18 Q 10 34 11 48" stroke="#FFFFFF" strokeWidth="2" opacity="0.45" strokeLinecap="round" fill="none" />
                        {/* White/contrast front label */}
                        <rect
                          x="9"
                          y="31"
                          width="36"
                          height="16"
                          rx="3"
                          fill={b.amberGlass ? '#451A03' : b.acidRing ? '#1E293B' : '#FFFFFF'}
                          opacity="0.92"
                        />
                        <text
                          x="27"
                          y="42.5"
                          textAnchor="middle"
                          fontSize="8.8"
                          fontWeight="900"
                          fontFamily="ui-monospace, monospace"
                          fill={b.amberGlass || b.acidRing ? '#FFFFFF' : '#0F172A'}
                          direction="ltr"
                          unicodeBidi="isolate"
                        >
                          {b.label}
                        </text>
                        {/* Informative Arabic/English role caption below bottle (de-duplicated from glass print) */}
                        <text
                          x="27"
                          y="70"
                          textAnchor="middle"
                          fontSize="8.8"
                          fontWeight="800"
                          fill={isReq ? '#0369A1' : '#334155'}
                          direction={isAr ? 'rtl' : 'ltr'}
                          unicodeBidi="plaintext"
                        >
                          {b.roleLabel[lang]}
                        </text>
                      </g>
                    );
                  })}

                  {/* Tip Box (blanking consumed tips, label below!) */}
                  <TipBoxSVG
                    x={S3_ANCHORS.tipBoxOrigin.x}
                    y={S3_ANCHORS.tipBoxOrigin.y}
                    isAr={isAr}
                    highlight={state.tipState === 'none' || hoverTarget === 'tip-box'}
                    usedSlots={state.tipsUsedCount + (state.tipState !== 'none' ? 1 : 0)}
                  />

                  {/* Benchtop Waste Bin (hinged red lid, label below!) */}
                  <WasteBinSVG
                    x={S3_ANCHORS.wasteBinOrigin.x}
                    y={S3_ANCHORS.wasteBinOrigin.y}
                    isAr={isAr}
                    highlight={
                      (state.tipState !== 'none' && state.tipState !== 'clean') ||
                      hoverTarget === 'waste-bin'
                    }
                  />

                  {/* Active Tip Status Card (strictly clear of pipette stand!) */}
                  <rect
                    x={S3_ANCHORS.tipStatusCard.x}
                    y={S3_ANCHORS.tipStatusCard.y}
                    width={S3_ANCHORS.tipStatusCard.w}
                    height={S3_ANCHORS.tipStatusCard.h}
                    rx="10"
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth="1.3"
                  />
                  <text
                    x={S3_ANCHORS.tipStatusCard.x + S3_ANCHORS.tipStatusCard.w / 2}
                    y={S3_ANCHORS.tipStatusCard.y + 18}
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
                    x={S3_ANCHORS.tipStatusCard.x + S3_ANCHORS.tipStatusCard.w / 2}
                    y={S3_ANCHORS.tipStatusCard.y + 38}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="900"
                    fill="#0F172A"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="plaintext"
                  >
                    {tipStatusLabel}
                  </text>

                  {/* Dedicated Micropipette Stand Base (strictly separated from strip & tip card) */}
                  <g data-testid="elisa-pipette-stand" pointerEvents="none">
                    <rect x="342" y="360" width="52" height="10" rx="4" fill="#334155" />
                    <rect x="354" y="352" width="28" height="10" rx="3" fill="#475569" />
                    <text
                      x="368"
                      y="383"
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="800"
                      fill="#334155"
                      direction={isAr ? 'rtl' : 'ltr'}
                      unicodeBidi="plaintext"
                    >
                      {isAr ? 'حامل الماصة' : 'Pipette Stand'}
                    </text>
                  </g>

                  {/* Grounded Laboratory Countertop Plane & Back Edge beneath bottom instruments */}
                  <g data-testid="elisa-bench-countertop" pointerEvents="none">
                    <defs>
                      <linearGradient id="elisa-counter-top" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.65" />
                        <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.45" />
                      </linearGradient>
                    </defs>
                    {/* Back wall-to-bench edge seam */}
                    <line x1="0" y1="406" x2="420" y2="406" stroke="#CBD5E1" strokeWidth="1.2" />
                    {/* Subtle perspective tabletop surface */}
                    <polygon points="0,406 420,406 420,578 0,578" fill="url(#elisa-counter-top)" />
                    {/* Subtle front countertop chamfer lip */}
                    <rect x="0" y="578" width="420" height="8" fill="#CBD5E1" opacity="0.7" />
                    <rect x="0" y="586" width="420" height="14" fill="#94A3B8" opacity="0.22" />
                    <line x1="0" y1="578" x2="420" y2="578" stroke="#94A3B8" strokeWidth="1" opacity="0.6" />
                  </g>

                  {/* Bottom Row: Realistic Brand-Neutral 450 nm Microplate Reader & 37.0 °C Incubator */}
                  <ElisaReaderSVG
                    x={S3_ANCHORS.readerOrigin.x}
                    y={S3_ANCHORS.readerOrigin.y}
                    plateInserted={state.plateInReader}
                    ready={assayPhase === 'read' || hoverTarget === 'reader'}
                    isAr={isAr}
                    measuredOd={state.readComplete ? state.measuredOd : null}
                    readComplete={state.readComplete}
                    isScanning={isScanning}
                    scanPct={scanPct}
                    showTrainingGlow={mode === 'training'}
                  />

                  <ElisaIncubatorSVG
                    x={S3_ANCHORS.incubatorOrigin.x}
                    y={S3_ANCHORS.incubatorOrigin.y}
                    plateInserted={state.plateInIncubator}
                    ready={
                      assayPhase === 'incubate-1' ||
                      assayPhase === 'incubate-2' ||
                      hoverTarget === 'incubator'
                    }
                    isAr={isAr}
                    progressPct={incPct}
                    bothRoundsDone={state.incubation1Done && state.incubation2Done}
                    showTrainingGlow={mode === 'training'}
                  />

                  {/* Recessed strip cradle backdrop */}
                  <rect
                    x={S3_ANCHORS.stripOrigin.x - 6}
                    y={S3_ANCHORS.stripOrigin.y - 6}
                    width="352"
                    height="106"
                    rx="15"
                    fill="#E2E8F0"
                    opacity="0.55"
                    stroke="#94A3B8"
                    strokeWidth="1.2"
                    strokeDasharray="5 3"
                    pointerEvents="none"
                  />

                  {/* ---------- LAYER 2: ELISA 5-Well Strip (pointer-events: none during pipetting/washing!) ---------- */}
                  <g
                    data-testid="elisa-strip-drag-layer"
                    data-drag-enabled={stripDragAllowed ? 'true' : 'false'}
                    pointerEvents={stripDragAllowed ? 'auto' : 'none'}
                    style={
                      stripDragAllowed
                        ? getPhysicalDragStyle(activeDrag === 'elisa-plate', 'grab')
                        : { pointerEvents: 'none' }
                    }
                    onPointerDown={stripDragAllowed ? startDrag('elisa-plate') : undefined}
                  >
                    <ElisaStripPlateSVG
                      x={
                        activeDrag === 'elisa-plate' && dragPt
                          ? dragPt.x - dragOffsetRef.current.x - 170
                          : S3_ANCHORS.stripOrigin.x
                      }
                      y={
                        activeDrag === 'elisa-plate' && dragPt
                          ? dragPt.y - dragOffsetRef.current.y - 47
                          : S3_ANCHORS.stripOrigin.y
                      }
                      wells={state.wells}
                      phase={assayPhase}
                      hemolyzedSerum={state.hemolyzed}
                      highlightWell={
                        assayPhase === 'wash-1' || assayPhase === 'wash-2'
                          ? 'washed'
                          : hoverTarget?.startsWith('well-')
                            ? (hoverTarget.replace('well-', '') as ElisaWellId)
                            : null
                      }
                      measuredOd={state.readComplete ? state.measuredOd : null}
                      readComplete={state.readComplete}
                      isAr={isAr}
                      dragReady={stripDragAllowed}
                      showDragGripHint={stripDragAllowed && mode === 'training'}
                    />
                  </g>

                  {/* Crisp falling droplet animation on dispense */}
                  {dropletFx && (
                    <circle
                      key={dropletFx.id}
                      cx={dropletFx.x}
                      cy={dropletFx.y - 12}
                      r="4"
                      fill={dropletFx.color}
                      stroke="#FFFFFF"
                      strokeWidth="0.8"
                      pointerEvents="none"
                    >
                      <animate attributeName="cy" from={dropletFx.y - 24} to={dropletFx.y} dur="0.38s" fill="freeze" />
                      <animate attributeName="opacity" from="1" to="0" dur="0.44s" fill="freeze" />
                    </circle>
                  )}

                  {/* ---------- LAYER 3: PBST Wash Comb (ALWAYS ABOVE ELISA Strip!) ---------- */}
                  <g
                    data-testid="elisa-wash-comb-layer"
                    style={getPhysicalDragStyle(activeDrag === 'wash-comb', 'grab')}
                    onPointerDown={startDrag('wash-comb')}
                  >
                    <ElisaWashCombSVG
                      x={washPos.x}
                      y={washPos.y}
                      isAr={isAr}
                      active={assayPhase === 'wash-1' || assayPhase === 'wash-2'}
                      streaming={washStreaming}
                      showGuide={
                        mode === 'training' &&
                        (assayPhase === 'wash-1' || assayPhase === 'wash-2') &&
                        !activeDrag
                      }
                    />
                  </g>

                  {/* ---------- LAYER 4: Micropipette (50 µL) ALWAYS ABOVE Strip, Comb, Bottles, Tip Box, Waste ---------- */}
                  <g
                    data-testid="elisa-pipette-drag-layer"
                    style={getPhysicalDragStyle(activeDrag === 'pipette', 'grab')}
                    onPointerDown={startDrag('pipette')}
                  >
                    <MicropipetteSVG
                      x={pipettePos.x}
                      y={pipettePos.y}
                      tipState={state.tipState}
                      scale={0.86}
                      angleDeg={activeDrag === 'pipette' ? -14 : 0}
                    />
                  </g>
                </g>
              );
            })()}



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

            {/* Training-only GhostDragCue (strictly null in Exam Mode & hidden during scan/after read!) */}
            {mode === 'training' &&
              stepGuidance &&
              !activeDrag &&
              !(state.scene === 'scene3' && (isScanning || state.readComplete)) && (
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
          )}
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

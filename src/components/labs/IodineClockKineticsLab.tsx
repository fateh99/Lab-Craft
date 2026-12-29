import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LocalizedText } from '../../types/lab';
import {
  toLabMode,
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { shouldShowGuidedAlert } from '../../engine/labDiagnosticsEngine';
import { LabModeToggle } from '../common/LabModeToggle';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  ChemPostLabAutopsy,
  type AutopsyComparisonCard,
} from '../chem/ChemPrimitives';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { DigitalThermometerSVG } from '../chem/ThermoPrimitives';
import {
  ArrheniusPlotSVG,
  DigitalStopwatchSVG,
  KineticsRealityBridgeCard,
  ReactionFlaskClockSVG,
  ReagentBottleSVG,
  ThermostaticWaterBathSVG,
  type StopwatchLapItem,
} from '../chem/KineticsPrimitives';
import { getSvgPoint, type SvgCoordinatePoint } from '../chem/chemEngine';
import {
  K_REF_25C,
  KINETICS_QC_TOLERANCE_PCT,
  RUN_RECIPES,
  TARGET_TOTAL_VOLUME_ML,
  TRUE_EA_KJ_MOL,
  buildRecordedTrial,
  computeArrheniusRegression,
  computeRunPhysics,
  computeTotalVolumeMl,
  evaluateKineticsExperiment,
  formatSciRate,
  type KineticsFlaskVolumes,
  type KineticsRunId,
  type KineticsSceneId,
  type RecordedRunTrial,
} from '../chem/kineticsEngine';
import { labAudio } from '../../utils/audio';
import {
  toLocalizedToast,
  type BilingualToastState,
} from '../../utils/bilingualToast';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import type { VoiceCueId } from '../../data/voiceScripts';

export interface IodineClockKineticsLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

const SCENES: ReadonlyArray<{
  id: KineticsSceneId;
  num: number;
  title: LocalizedText;
}> = [
  { id: 'scene1', num: 1, title: { ar: 'الأساسي', en: 'Run 1' } },
  { id: 'scene2', num: 2, title: { ar: 'الرتب', en: 'Orders' } },
  { id: 'scene3', num: 3, title: { ar: 'الحمام', en: 'Bath' } },
  { id: 'scene4', num: 4, title: { ar: 'التحليل', en: 'Analysis' } },
];

type ReagentKey = keyof KineticsFlaskVolumes;

interface ShelfBottleSpec {
  key: ReagentKey;
  formula: string;
  labelAr: string;
  subtitle: string;
  liquidColor: string;
  bandColor: string;
  capColor: string;
  streamColor: string;
  targetFlask: 'A' | 'B';
  pourRateMlPerSec: number;
  maxFlaskMl: number;
  shelfX: number;
}

const SHELF_BOTTLES: ReadonlyArray<ShelfBottleSpec> = [
  {
    key: 'kiMl',
    formula: 'KI',
    labelAr: 'KI',
    subtitle: '0.20 M',
    liquidColor: '#BAE6FD',
    bandColor: '#0284C7',
    capColor: '#0369A1',
    streamColor: '#38BDF8',
    targetFlask: 'A',
    pourRateMlPerSec: 9.0,
    maxFlaskMl: 35,
    shelfX: 11,
  },
  {
    key: 's2o3Ml',
    formula: 'Na₂S₂O₃',
    labelAr: 'Na₂S₂O₃',
    subtitle: '0.004 M',
    liquidColor: '#C7D2FE',
    bandColor: '#4F46E5',
    capColor: '#3730A3',
    streamColor: '#818CF8',
    targetFlask: 'A',
    pourRateMlPerSec: 4.5,
    maxFlaskMl: 15,
    shelfX: 93,
  },
  {
    key: 'starchMl',
    formula: 'Starch',
    labelAr: 'نشا',
    subtitle: '1%',
    liquidColor: '#FDE68A',
    bandColor: '#D97706',
    capColor: '#B45309',
    streamColor: '#FBBF24',
    targetFlask: 'A',
    pourRateMlPerSec: 3.0,
    maxFlaskMl: 10,
    shelfX: 175,
  },
  {
    key: 'waterMl',
    formula: 'H₂O',
    labelAr: 'ماء',
    subtitle: 'DI',
    liquidColor: '#A5F3FC',
    bandColor: '#0891B2',
    capColor: '#0E7490',
    streamColor: '#22D3EE',
    targetFlask: 'A',
    pourRateMlPerSec: 12.0,
    maxFlaskMl: 40,
    shelfX: 257,
  },
  {
    key: 's2o8Ml',
    formula: 'Na₂S₂O₈',
    labelAr: 'Na₂S₂O₈',
    subtitle: '0.10 M',
    liquidColor: '#DDD6FE',
    bandColor: '#7C3AED',
    capColor: '#5B21B6',
    streamColor: '#A78BFA',
    targetFlask: 'B',
    pourRateMlPerSec: 9.0,
    maxFlaskMl: 35,
    shelfX: 339,
  },
];

const EMPTY_VOLUMES: KineticsFlaskVolumes = {
  kiMl: 0,
  s2o8Ml: 0,
  s2o3Ml: 0,
  starchMl: 0,
  waterMl: 0,
};

const RUN_DISPLAY_LABEL: Readonly<Record<KineticsRunId, LocalizedText>> = {
  run1: { ar: 'تشغيل 1', en: 'Run 1' },
  run2: { ar: 'تشغيل 2', en: 'Run 2' },
  run3: { ar: 'تشغيل 3', en: 'Run 3' },
  run4: { ar: 'تشغيل 4', en: 'Run 4' },
  run5: { ar: 'تشغيل 5', en: 'Run 5' },
};

// Fixed single-screen mobile-first tabletop coordinates (viewBox 0 0 420 500)
const SVG_W = 420;
const SVG_H = 500;
const SHELF_Y = 382;

// Scenes 1 & 2 flask homes (center around rim targets)
const S12_FLASK_A = { x: 46, y: 122, scale: 1.18 };
const S12_FLASK_B = { x: 244, y: 134, scale: 1.06 };
const S12_RIM_A = { x: S12_FLASK_A.x + 58 * S12_FLASK_A.scale, y: S12_FLASK_A.y + 18 * S12_FLASK_A.scale };
const S12_RIM_B = { x: S12_FLASK_B.x + 58 * S12_FLASK_B.scale, y: S12_FLASK_B.y + 18 * S12_FLASK_B.scale };

// Scene 3 bath + bench flask homes
const S3_BATH = { x: 16, y: 82, scale: 0.98 };
const S3_WELL_A_CENTER = { x: S3_BATH.x + 66 * S3_BATH.scale, y: S3_BATH.y + 72 * S3_BATH.scale };
const S3_WELL_B_CENTER = { x: S3_BATH.x + 154 * S3_BATH.scale, y: S3_BATH.y + 72 * S3_BATH.scale };
const S3_FLASK_A_BENCH = { x: 48, y: 292, scale: 1.08 };
const S3_FLASK_B_BENCH = { x: 244, y: 300, scale: 1.0 };
const S3_FLASK_A_DOCKED = { x: 38, y: 80, scale: 0.72 };
const S3_FLASK_B_DOCKED = { x: 124, y: 80, scale: 0.72 };

function getFlaskRimForScene3(docked: boolean, which: 'A' | 'B'): SvgCoordinatePoint {
  const f =
    which === 'A'
      ? docked
        ? S3_FLASK_A_DOCKED
        : S3_FLASK_A_BENCH
      : docked
        ? S3_FLASK_B_DOCKED
        : S3_FLASK_B_BENCH;
  return { x: f.x + 58 * f.scale, y: f.y + 18 * f.scale };
}

export const IodineClockKineticsLab: React.FC<IodineClockKineticsLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();

  const [localMode, setLocalMode] = useState<LabRunMode>(diagCtx?.mode ?? 'guided');
  const mode: LabRunMode = diagCtx?.mode ?? localMode;
  const labMode: LabMode = diagCtx?.labMode ?? toLabMode(mode);

  const [scene, setScene] = useState<KineticsSceneId>('scene1');
  const [scene2Run, setScene2Run] = useState<'run2' | 'run3'>('run2');
  const [scene3Run, setScene3Run] = useState<'run4' | 'run5'>('run4');

  const activeRunId: KineticsRunId =
    scene === 'scene1'
      ? 'run1'
      : scene === 'scene2'
        ? scene2Run
        : scene === 'scene3'
          ? scene3Run
          : 'run1';

  const [volumes, setVolumes] = useState<KineticsFlaskVolumes>({ ...EMPTY_VOLUMES });
  const volumesRef = useRef<KineticsFlaskVolumes>(volumes);
  volumesRef.current = volumes;
  const [mixed, setMixed] = useState(false);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stirPct, setStirPct] = useState(0);
  const [swirlingVisual, setSwirlingVisual] = useState(false);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);

  // Scene 3 Water Bath state
  const [bathSetpointC, setBathSetpointC] = useState<25 | 35 | 45>(35);
  const [liquidTempC, setLiquidTempC] = useState(25.0);
  const [flaskADocked, setFlaskADocked] = useState(false);
  const [flaskBDocked, setFlaskBDocked] = useState(false);
  const [thermInserted, setThermInserted] = useState(false);

  // Recorded trials across all 5 runs
  const [trials, setTrials] = useState<Partial<Record<KineticsRunId, RecordedRunTrial>>>({});

  // Scene 4 student submission
  const [orderM, setOrderM] = useState<number | null>(null);
  const [orderN, setOrderN] = useState<number | null>(null);
  const [k25InputStr, setK25InputStr] = useState('');
  const [eaInputStr, setEaInputStr] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(true);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const handleShowMe = useCallback(() => {
    labAudio.playClick();
    setGhostTrigger((t) => t + 1);
  }, []);

  // Interactive Drag & Pour state
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingBottleKey, setDraggingBottleKey] = useState<ReagentKey | null>(null);
  const [bottleDragPos, setBottleDragPos] = useState<SvgCoordinatePoint | null>(null);
  const [pouringTarget, setPouringTarget] = useState<{
    key: ReagentKey;
    flask: 'A' | 'B';
    addedMl: number;
  } | null>(null);

  const [draggingFlaskA, setDraggingFlaskA] = useState(false);
  const [flaskADragPos, setFlaskADragPos] = useState<SvgCoordinatePoint | null>(null);
  const [draggingFlaskB, setDraggingFlaskB] = useState(false);
  const [flaskBDragPos, setFlaskBDragPos] = useState<SvgCoordinatePoint | null>(null);
  const [pouringFlaskBProgress, setPouringFlaskBProgress] = useState<number | null>(null); // 0..1

  const [draggingTherm, setDraggingTherm] = useState(false);
  const [thermDragPos, setThermDragPos] = useState<SvgCoordinatePoint | null>(null);
  const [flaskATiltDeg, setFlaskATiltDeg] = useState(0);

  // Track refs for smooth rAF loops (zero stale closure issues)
  const pouringTargetRef = useRef<{ key: ReagentKey; flask: 'A' | 'B'; addedMl: number } | null>(null);
  const lastSwirlPosRef = useRef<SvgCoordinatePoint | null>(null);
  const reactionStartMsRef = useRef<number | null>(null);
  const stopwatchStartMsRef = useRef<number | null>(null);
  const reactionRafRef = useRef<number | null>(null);
  const pourRafRef = useRef<number | null>(null);
  const mixPourRafRef = useRef<number | null>(null);
  const bathRafRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hasCompletedRef = useRef(false);

  const [reactionClockSec, setReactionClockSec] = useState(0);

  const activeRecipe = RUN_RECIPES[activeRunId];

  const showToast = useCallback(
    (
      tone: BilingualToastState['tone'],
      ar: string,
      en: string,
      isProceduralWarning = false
    ) => {
      if (isProceduralWarning && !shouldShowGuidedAlert(mode)) return;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), tone, message: toLocalizedToast(ar, en) });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
    },
    [mode]
  );

  const handleLabModeChange = (nextLabMode: LabMode) => {
    const nextRunMode = toLabRunMode(nextLabMode);
    if (diagCtx) diagCtx.setLabMode(nextLabMode);
    else setLocalMode(nextRunMode);
  };

  // Cleanup all rAF & timers on unmount
  useEffect(() => {
    return () => {
      if (reactionRafRef.current !== null) cancelAnimationFrame(reactionRafRef.current);
      if (pourRafRef.current !== null) cancelAnimationFrame(pourRafRef.current);
      if (mixPourRafRef.current !== null) cancelAnimationFrame(mixPourRafRef.current);
      if (bathRafRef.current !== null) cancelAnimationFrame(bathRafRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      stopNarration();
    };
  }, []);

  const stopReagentPour = useCallback(() => {
    if (pourRafRef.current !== null) {
      cancelAnimationFrame(pourRafRef.current);
      pourRafRef.current = null;
    }
    pouringTargetRef.current = null;
    setPouringTarget(null);
  }, []);

  const resetActiveRunBench = useCallback(
    (nextScene: KineticsSceneId, nextRun: KineticsRunId) => {
      if (reactionRafRef.current !== null) {
        cancelAnimationFrame(reactionRafRef.current);
        reactionRafRef.current = null;
      }
      if (mixPourRafRef.current !== null) {
        cancelAnimationFrame(mixPourRafRef.current);
        mixPourRafRef.current = null;
      }
      stopReagentPour();
      setMixed(false);
      setStopwatchRunning(false);
      setElapsedSec(0);
      setReactionClockSec(0);
      setStirPct(0);
      setSwirlingVisual(false);
      setDraggingBottleKey(null);
      setBottleDragPos(null);
      setDraggingFlaskA(false);
      setFlaskADragPos(null);
      setDraggingFlaskB(false);
      setFlaskBDragPos(null);
      setPouringFlaskBProgress(null);
      setDraggingTherm(false);
      setThermDragPos(null);
      setFlaskATiltDeg(0);
      reactionStartMsRef.current = null;
      stopwatchStartMsRef.current = null;

      if (nextScene === 'scene3') {
        const target = nextRun === 'run5' ? 45 : 35;
        setVolumes({ ...RUN_RECIPES[nextRun] });
        setBathSetpointC(target);
        setLiquidTempC(25.0);
        setFlaskADocked(false);
        setFlaskBDocked(false);
        setThermInserted(false);
      } else {
        setVolumes({ ...EMPTY_VOLUMES });
        setLiquidTempC(25.0);
      }
    },
    [stopReagentPour]
  );

  const handleSelectScene = (nextScene: KineticsSceneId) => {
    labAudio.playClick();
    setScene(nextScene);
    setLogDrawerOpen(false);
    if (nextScene === 'scene1') resetActiveRunBench('scene1', 'run1');
    else if (nextScene === 'scene2') resetActiveRunBench('scene2', scene2Run);
    else if (nextScene === 'scene3') resetActiveRunBench('scene3', scene3Run);
  };

  // Water-bath smooth equilibration rAF (~4s from 25°C to setpoint)
  useEffect(() => {
    if (scene !== 'scene3' || mixed) return;
    const targetTemp = flaskADocked && flaskBDocked ? bathSetpointC : 25.0;
    if (Math.abs(liquidTempC - targetTemp) < 0.08) return;

    let lastTs = performance.now();
    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setLiquidTempC((prev) => {
        const diff = targetTemp - prev;
        if (Math.abs(diff) < 0.08) return targetTemp;
        const speed = thermInserted ? 5.2 : 3.2;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dtSec);
        return prev + step;
      });
      bathRafRef.current = requestAnimationFrame(tick);
    };
    bathRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (bathRafRef.current !== null) {
        cancelAnimationFrame(bathRafRef.current);
        bathRafRef.current = null;
      }
    };
  }, [scene, mixed, bathSetpointC, flaskADocked, flaskBDocked, thermInserted]);

  // Smooth rAF loop driving both live reaction clock and stopwatch
  useEffect(() => {
    if (!mixed && !stopwatchRunning) return;
    const tick = () => {
      const now = performance.now();
      if (mixed && reactionStartMsRef.current !== null) {
        setReactionClockSec((now - reactionStartMsRef.current) / 1000);
      }
      if (stopwatchRunning && stopwatchStartMsRef.current !== null) {
        setElapsedSec((now - stopwatchStartMsRef.current) / 1000);
      }
      reactionRafRef.current = requestAnimationFrame(tick);
    };
    reactionRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (reactionRafRef.current !== null) {
        cancelAnimationFrame(reactionRafRef.current);
        reactionRafRef.current = null;
      }
    };
  }, [mixed, stopwatchRunning]);

  // Sync completed steps to shared LabDiagnosticsContext
  useEffect(() => {
    if (!diagCtx) return;
    if (trials.run1) diagCtx.markStepsUpToOrderDone(1);
    if (trials.run2 && trials.run3) diagCtx.markStepsUpToOrderDone(2);
    if (trials.run4 && trials.run5) diagCtx.markStepsUpToOrderDone(3);
    if (submitted) diagCtx.markStepsUpToOrderDone(4);
  }, [diagCtx, trials, submitted]);

  const currentTempC = scene === 'scene3' ? liquidTempC : 25.0;
  const flaskAVolMl =
    volumes.kiMl + volumes.s2o3Ml + volumes.starchMl + volumes.waterMl;
  const flaskBVolMl = volumes.s2o8Ml;
  const targetFlaskAMl =
    activeRecipe.kiMl + activeRecipe.s2o3Ml + activeRecipe.starchMl + activeRecipe.waterMl;
  const targetFlaskBMl = activeRecipe.s2o8Ml;
  const totalVolMl = computeTotalVolumeMl(volumes);

  const runPhysics = useMemo(
    () => computeRunPhysics(volumes, currentTempC, stirPct),
    [volumes, currentTempC, stirPct]
  );

  // Smooth optical snap transition
  const colorTransition = useMemo(() => {
    if (!mixed) return 0;
    const tFlash = runPhysics.actualFlashTimeSec;
    if (!Number.isFinite(tFlash)) return 0;
    if (runPhysics.missingStarch) {
      return Math.max(0, Math.min(1, (reactionClockSec - tFlash * 0.65) / 1.8));
    }
    return Math.max(0, Math.min(1, (reactionClockSec - tFlash) / 0.35));
  }, [mixed, reactionClockSec, runPhysics]);

  const equilibrationPct = useMemo(() => {
    const span = Math.max(1, bathSetpointC - 25.0);
    return Math.max(0, Math.min(100, ((liquidTempC - 25.0) / span) * 100));
  }, [liquidTempC, bathSetpointC]);

  // Determine the next guided reagent bottle for Training Mode pulsing
  const nextGuidedBottleKey = useMemo<ReagentKey | null>(() => {
    if (labMode !== 'training' || mixed || scene === 'scene3') return null;
    for (const b of SHELF_BOTTLES) {
      if (volumes[b.key] < activeRecipe[b.key] - 0.15) return b.key;
    }
    return null;
  }, [labMode, mixed, scene, volumes, activeRecipe]);

  const allReagentsReady = useMemo(() => {
    if (scene === 'scene3') return volumes.kiMl > 0 && volumes.s2o8Ml > 0;
    return SHELF_BOTTLES.every((b) => Math.abs(volumes[b.key] - activeRecipe[b.key]) <= 0.3);
  }, [scene, volumes, activeRecipe]);

  // Continuous rAF reagent pouring engine
  const startReagentPour = useCallback(
    (spec: ShelfBottleSpec, flask: 'A' | 'B') => {
      if (pouringTargetRef.current?.key === spec.key && pouringTargetRef.current?.flask === flask) {
        return;
      }
      if (labMode === 'training' && flask !== spec.targetFlask) {
        showToast(
          'warning',
          `اسكب ${spec.formula} في الدورق ${spec.targetFlask} فقط.`,
          `Pour ${spec.formula} into Flask ${spec.targetFlask} only.`,
          true
        );
        return;
      }

      stopReagentPour();
      pouringTargetRef.current = { key: spec.key, flask, addedMl: 0 };
      setPouringTarget({ key: spec.key, flask, addedMl: 0 });
      labAudio.playLiquidPour?.();

      let lastTs = performance.now();
      const targetMl = activeRecipe[spec.key];

      const step = (now: number) => {
        const current = pouringTargetRef.current;
        if (!current) return;
        const dt = Math.min(0.08, (now - lastTs) / 1000);
        lastTs = now;

        const curVal = volumesRef.current[spec.key];
        if (labMode === 'training' && spec.targetFlask === flask) {
          if (curVal >= targetMl - 0.02) {
            setVolumes((prev) => ({ ...prev, [spec.key]: targetMl }));
            stopReagentPour();
            return;
          }
          const nextVal = Math.min(targetMl, curVal + spec.pourRateMlPerSec * dt);
          const added = current.addedMl + (nextVal - curVal);
          const nextVolumes = { ...volumesRef.current, [spec.key]: nextVal };
          volumesRef.current = nextVolumes;
          pouringTargetRef.current = { ...current, addedMl: added };
          setVolumes(nextVolumes);
          setPouringTarget({ key: spec.key, flask, addedMl: added });
          if (nextVal >= targetMl - 0.02) {
            stopReagentPour();
            return;
          }
        } else {
          // Exam mode: completely free pour up to physical cap (allows over-pouring!)
          if (curVal >= spec.maxFlaskMl) {
            stopReagentPour();
            return;
          }
          const nextVal = Math.min(spec.maxFlaskMl, curVal + spec.pourRateMlPerSec * dt);
          const added = current.addedMl + (nextVal - curVal);
          const nextVolumes = { ...volumesRef.current, [spec.key]: nextVal };
          volumesRef.current = nextVolumes;
          pouringTargetRef.current = { ...current, addedMl: added };
          setVolumes(nextVolumes);
          setPouringTarget({ key: spec.key, flask, addedMl: added });
        }

        pourRafRef.current = requestAnimationFrame(step);
      };

      pourRafRef.current = requestAnimationFrame(step);
    },
    [activeRecipe, labMode, showToast, stopReagentPour]
  );

  // Reagent bottle pointer drag handlers
  const handleBottlePointerDown = (
    spec: ShelfBottleSpec,
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (mixed || !svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setDraggingBottleKey(spec.key);
    setBottleDragPos(pt);
  };

  const handleBottlePointerMove = (
    spec: ShelfBottleSpec,
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (draggingBottleKey !== spec.key || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setBottleDragPos(pt);

    const distA = Math.hypot(pt.x - S12_RIM_A.x, pt.y - S12_RIM_A.y);
    const distB = Math.hypot(pt.x - S12_RIM_B.x, pt.y - S12_RIM_B.y);
    if (distA < 86) {
      startReagentPour(spec, 'A');
    } else if (distB < 80) {
      startReagentPour(spec, 'B');
    } else if (pouringTargetRef.current) {
      stopReagentPour();
    }
  };

  const handleBottlePointerUp = () => {
    stopReagentPour();
    setDraggingBottleKey(null);
    setBottleDragPos(null);
  };

  // Continuous rAF Flask B -> Flask A pour mix (NO mix button!)
  const initiateFlaskBPourIntoA = useCallback(() => {
    if (mixed || pouringFlaskBProgress !== null) return;
    if (volumes.kiMl <= 0.1 || volumes.s2o8Ml <= 0.1) {
      showToast(
        'warning',
        'اسكب KI في الدورق A و Na₂S₂O₈ في الدورق B أولاً.',
        'Pour KI into Flask A and Na₂S₂O₈ into Flask B first.',
        false
      );
      return;
    }

    if (labMode === 'training') {
      if (volumes.s2o3Ml <= 0.1) {
        showToast(
          'warning',
          'اسكب 5.0 mL من Na₂S₂O₃ في الدورق A لمنع الوميض الفوري.',
          'Pour 5.0 mL Na₂S₂O₃ into Flask A to prevent an instant flash.',
          true
        );
        return;
      }
      if (volumes.starchMl <= 0.1) {
        showToast(
          'warning',
          'اسكب 2.0 mL من كاشف النشا في الدورق A لرؤية الوميض الحاد.',
          'Pour 2.0 mL Starch into Flask A for a sharp blue-black flash.',
          true
        );
        return;
      }
      if (Math.abs(totalVolMl - TARGET_TOTAL_VOLUME_ML) > 0.6) {
        showToast(
          'warning',
          `الحجم الكلي ${totalVolMl.toFixed(1)} mL ≠ 50.0 mL. عدّل حجم الماء.`,
          `Total volume is ${totalVolMl.toFixed(1)} mL ≠ 50.0 mL. Adjust water volume.`,
          true
        );
        return;
      }
      if (scene === 'scene3' && Math.abs(liquidTempC - activeRecipe.targetTempC) > 0.9) {
        showToast(
          'warning',
          `اسحب الدورقين إلى الحمام المائي وانتظر بلوغ ${activeRecipe.targetTempC.toFixed(1)} °C.`,
          `Dock both flasks in the bath until T reaches ${activeRecipe.targetTempC.toFixed(1)} °C.`,
          true
        );
        return;
      }
    }

    labAudio.playLiquidPour?.();
    const startMs = performance.now();
    const durationMs = 680;
    setPouringFlaskBProgress(0);

    const tick = (now: number) => {
      const p = Math.min(1, (now - startMs) / durationMs);
      setPouringFlaskBProgress(p);
      if (p < 1) {
        mixPourRafRef.current = requestAnimationFrame(tick);
      } else {
        mixPourRafRef.current = null;
        setPouringFlaskBProgress(null);
        reactionStartMsRef.current = performance.now();
        setReactionClockSec(0);
        setMixed(true);

        if (runPhysics.instantFlashNoThiosulfate && labMode === 'training') {
          showToast(
            'warning',
            'وميض فوري بسبب غياب Na₂S₂O₃!',
            'Instant blue-black flash due to missing Na₂S₂O₃!',
            true
          );
        } else if (labMode === 'training') {
          showToast(
            'info',
            'اضغط ابدأ على ساعة الإيقاف، حرّك الدورق A دائرياً، ثم اضغط إيقاف عند الوميض.',
            'Tap START on the stopwatch, swirl Flask A, then tap STOP on the flash!'
          );
        }
      }
    };
    mixPourRafRef.current = requestAnimationFrame(tick);
  }, [
    mixed,
    pouringFlaskBProgress,
    volumes,
    labMode,
    totalVolMl,
    scene,
    liquidTempC,
    activeRecipe.targetTempC,
    runPhysics.instantFlashNoThiosulfate,
    showToast,
  ]);

  // Rinse handlers for Flask A and Flask B
  const handleRinseFlaskA = () => {
    if (mixed) return;
    labAudio.playClick();
    setVolumes((prev) => ({
      ...prev,
      kiMl: 0,
      s2o3Ml: 0,
      starchMl: 0,
      waterMl: 0,
    }));
    showToast('info', 'تم تفريغ وغسل الدورق A.', 'Flask A rinsed clean.');
  };

  const handleRinseFlaskB = () => {
    if (mixed) return;
    labAudio.playClick();
    setVolumes((prev) => ({ ...prev, s2o8Ml: 0 }));
    showToast('info', 'تم تفريغ وغسل الدورق B.', 'Flask B rinsed clean.');
  };

  // Stopwatch handlers
  const handleStopwatchStartStop = () => {
    labAudio.playClick();
    if (!stopwatchRunning) {
      if (elapsedSec > 0 && !mixed) setElapsedSec(0);
      stopwatchStartMsRef.current = performance.now() - elapsedSec * 1000;
      setStopwatchRunning(true);
      return;
    }

    const finalElapsed =
      stopwatchStartMsRef.current !== null
        ? (performance.now() - stopwatchStartMsRef.current) / 1000
        : elapsedSec;
    setStopwatchRunning(false);
    setElapsedSec(finalElapsed);

    if (mixed) {
      const equilibrated =
        scene !== 'scene3' ||
        Math.abs(liquidTempC - activeRecipe.targetTempC) <= 0.8;
      const recorded = buildRecordedTrial(
        activeRunId,
        volumes,
        currentTempC,
        finalElapsed,
        stirPct,
        equilibrated
      );
      setTrials((prev) => ({ ...prev, [activeRunId]: recorded }));
      showToast(
        'success',
        `تم تسجيل ${RUN_DISPLAY_LABEL[activeRunId].ar}: ${finalElapsed.toFixed(2)} s (${formatSciRate(recorded.measuredRateMps)} M/s).`,
        `Recorded ${RUN_DISPLAY_LABEL[activeRunId].en}: ${finalElapsed.toFixed(2)} s (${formatSciRate(recorded.measuredRateMps)} M/s).`
      );
    }
  };

  const handleStopwatchReset = () => {
    labAudio.playClick();
    setStopwatchRunning(false);
    setElapsedSec(0);
    stopwatchStartMsRef.current = null;
  };

  // Pointer drag handlers for Flask A (drag to bath in Scene 3 OR swirl after mix)
  const handleFlaskAPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    if (mixed) {
      lastSwirlPosRef.current = pt;
      setSwirlingVisual(true);
    } else if (scene === 'scene3') {
      setDraggingFlaskA(true);
      setFlaskADragPos(pt);
    }
  };

  const handleFlaskAPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    if (swirlingVisual && lastSwirlPosRef.current) {
      const dx = pt.x - lastSwirlPosRef.current.x;
      const dy = pt.y - lastSwirlPosRef.current.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.5) {
        setStirPct((prev) => Math.min(100, prev + dist * 0.52));
        setFlaskATiltDeg(Math.max(-9, Math.min(9, dx * 0.6)));
        lastSwirlPosRef.current = pt;
      }
    } else if (draggingFlaskA) {
      setFlaskADragPos(pt);
    }
  };

  const handleFlaskAPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (swirlingVisual) {
      setSwirlingVisual(false);
      setFlaskATiltDeg(0);
      lastSwirlPosRef.current = null;
      return;
    }
    if (draggingFlaskA && svgRef.current) {
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      setDraggingFlaskA(false);
      setFlaskADragPos(null);
      if (Math.hypot(pt.x - S3_WELL_A_CENTER.x, pt.y - S3_WELL_A_CENTER.y) < 76 || pt.y < 235) {
        setFlaskADocked(true);
        labAudio.playClick();
      } else {
        setFlaskADocked(false);
      }
    }
  };

  // Pointer drag handlers for Flask B (dock into bath in Scene 3 OR pour into Flask A)
  const handleFlaskBPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (mixed || pouringFlaskBProgress !== null || !svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingFlaskB(true);
    setFlaskBDragPos(getSvgPoint(svgRef.current, e.clientX, e.clientY));
  };

  const handleFlaskBPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingFlaskB || !svgRef.current) return;
    setFlaskBDragPos(getSvgPoint(svgRef.current, e.clientX, e.clientY));
  };

  const handleFlaskBPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingFlaskB || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setDraggingFlaskB(false);
    setFlaskBDragPos(null);

    const rimA =
      scene === 'scene3' ? getFlaskRimForScene3(flaskADocked, 'A') : S12_RIM_A;

    // Dropped over Flask A -> continuous rAF pour mix!
    if (Math.hypot(pt.x - rimA.x, pt.y - (rimA.y + 42)) < 98) {
      initiateFlaskBPourIntoA();
      return;
    }

    // In Scene 3: dropped over Well B -> dock inside water bath
    if (scene === 'scene3') {
      if (Math.hypot(pt.x - S3_WELL_B_CENTER.x, pt.y - S3_WELL_B_CENTER.y) < 76 || pt.y < 225) {
        setFlaskBDocked(true);
        labAudio.playClick();
      } else {
        setFlaskBDocked(false);
      }
    }
  };

  // Thermometer drag in Scene 3
  const handleThermPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTherm(true);
    setThermDragPos(getSvgPoint(svgRef.current, e.clientX, e.clientY));
  };
  const handleThermPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingTherm || !svgRef.current) return;
    setThermDragPos(getSvgPoint(svgRef.current, e.clientX, e.clientY));
  };
  const handleThermPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingTherm || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setDraggingTherm(false);
    setThermDragPos(null);
    if (pt.x < 245 && pt.y > 75 && pt.y < 245) {
      setThermInserted(true);
      labAudio.playClick();
    } else {
      setThermInserted(false);
    }
  };

  const handleResetAll = () => {
    labAudio.playClick();
    setTrials({});
    setOrderM(null);
    setOrderN(null);
    setK25InputStr('');
    setEaInputStr('');
    setSubmitted(false);
    hasCompletedRef.current = false;
    setLogDrawerOpen(false);
    setScene('scene1');
    resetActiveRunBench('scene1', 'run1');
    diagCtx?.resetDiagnostics();
  };

  const regression = useMemo(() => computeArrheniusRegression(trials), [trials]);
  const evaluation = useMemo(
    () =>
      evaluateKineticsExperiment(
        trials,
        { orderM, orderN, k25InputStr, eaInputStr },
        mode
      ),
    [trials, orderM, orderN, k25InputStr, eaInputStr, mode]
  );

  const calcContextValues = useMemo(() => {
    const r1 = trials.run1;
    const chips: Array<{ label: string; value: string }> = [
      { label: 'R', value: '8.314' },
    ];
    if (r1) {
      chips.push(
        { label: 't₁', value: r1.recordedTimeSec.toFixed(2) },
        { label: '[I⁻]', value: r1.concIodideM.toFixed(3) },
        { label: '[S₂O₈²⁻]', value: r1.concPersulfateM.toFixed(3) },
        { label: 'Δ[S₂O₈²⁻]', value: (0.5 * r1.concThiosulfateM).toFixed(5) },
        { label: 'k₁', value: r1.measuredK.toFixed(5) }
      );
    }
    if (regression.points.length >= 2) {
      chips.push(
        { label: 'slope', value: regression.slope.toFixed(3) },
        { label: 'E_a', value: regression.eaKjMol.toFixed(2) }
      );
    }
    return chips;
  }, [trials, regression]);

  useEffect(() => {
    diagCtx?.setCalculatorContextValues(calcContextValues);
  }, [diagCtx, calcContextValues]);

  const handleSubmit = () => {
    labAudio.playClick();
    setSubmitted(true);
    if (!hasCompletedRef.current) {
      hasCompletedRef.current = true;
      onCompleted?.(evaluation.score, evaluation.passed);
    }
    narrateCue(
      (evaluation.passed ? 'verdict_kinetics_pass' : 'verdict_kinetics_fail') as VoiceCueId,
      lang
    );
  };

  const laps: StopwatchLapItem[] = useMemo(() => {
    const out: StopwatchLapItem[] = [];
    for (const id of ['run1', 'run2', 'run3', 'run4', 'run5'] as KineticsRunId[]) {
      const tr = trials[id];
      if (tr) {
        out.push({
          runId: id,
          shortLabel: RUN_RECIPES[id].shortLabel,
          timeSec: tr.recordedTimeSec,
          deltaSec: tr.timingDeltaSec,
        });
      }
    }
    return out;
  }, [trials]);

  const autopsyCards: AutopsyComparisonCard[] = useMemo(
    () => [
      {
        labelAr: 'ثابت السرعة k(25 °C)',
        labelEn: 'Rate Constant k(25 °C)',
        targetFormatted: `${K_REF_25C.toFixed(5)} M⁻¹s⁻¹`,
        actualFormatted:
          evaluation.studentK25 !== null
            ? `${evaluation.studentK25.toFixed(5)} M⁻¹s⁻¹`
            : '—',
        errorPct: evaluation.studentKErrorPct ?? 0,
        inSpec:
          evaluation.studentKErrorPct !== null &&
          Math.abs(evaluation.studentKErrorPct) <= KINETICS_QC_TOLERANCE_PCT,
      },
      {
        labelAr: 'طاقة التنشيط E_a',
        labelEn: 'Activation Energy E_a',
        targetFormatted: `${TRUE_EA_KJ_MOL.toFixed(2)} kJ/mol`,
        actualFormatted:
          evaluation.studentEaKjMol !== null
            ? `${evaluation.studentEaKjMol.toFixed(2)} kJ/mol`
            : '—',
        errorPct: evaluation.studentEaErrorPct ?? 0,
        inSpec:
          evaluation.studentEaErrorPct !== null &&
          Math.abs(evaluation.studentEaErrorPct) <= KINETICS_QC_TOLERANCE_PCT,
      },
    ],
    [evaluation]
  );

  // Clean JSX pinned banner content with shared <ChemText /> for formulas/units
  const bannerNode = useMemo<React.ReactNode>(() => {
    const L = (text: string) => <ChemText className="font-lab-mono">{text}</ChemText>;

    if (scene === 'scene4') {
      return isAr ? (
        labMode === 'exam' ? (
          <>استنتج {L('m, n')} واحسب {L('k(25 °C)')} و{L('E_a')} من منحنى أرينيوس ثم سلّم.</>
        ) : (
          <>حدّد {L('m, n')} وأدخل {L('k(25 °C)')} و{L('E_a')} ثم اعتمد التقرير.</>
        )
      ) : labMode === 'exam' ? (
        'Determine orders m & n, calculate k(25 °C) and E_a, and submit.'
      ) : (
        'Select orders m & n, enter k(25 °C) and E_a, then submit for QC Autopsy.'
      );
    }

    if (labMode === 'exam') {
      if (scene === 'scene3') {
        return isAr
          ? 'اسحب الدورقين للحمام عند الحرارة المطلوبة، ثم اسكب B فوق A وقِس الزمن.'
          : 'Drag flasks into the bath, equilibrate, then drag Flask B over A to mix.';
      }
      return isAr
        ? 'اسحب القوارير بحرية لملء الدورقين، ثم اسكب B فوق A وقِس الوميض.'
        : 'Freely drag bottles to fill Flasks A & B, pour B over A, and time the flash.';
    }

    if (mixed) {
      return isAr
        ? 'اضغط ابدأ، حرّك الدورق A دائرياً، واضغط إيقاف عند الوميض.'
        : 'Tap START, swirl Flask A circularly, and tap STOP on the flash.';
    }

    if (scene === 'scene3') {
      if (!flaskADocked || !flaskBDocked) {
        return isAr ? (
          <>اسحب الدورقين للحمام المائي ({L(`${activeRecipe.targetTempC.toFixed(0)} °C`)}).</>
        ) : (
          `Drag both flasks into the water bath wells (${activeRecipe.targetTempC.toFixed(0)} °C).`
        );
      }
      if (Math.abs(liquidTempC - activeRecipe.targetTempC) > 0.9) {
        return isAr ? (
          <>انتظر اتزان الحرارة إلى {L(`${activeRecipe.targetTempC.toFixed(0)} °C`)} (أو أدخل المحرار).</>
        ) : (
          `Wait for thermal equilibration to ${activeRecipe.targetTempC.toFixed(0)} °C.`
        );
      }
      return isAr
        ? 'تم الاتزان! اسحب الدورق B فوق الدورق A للسكب والخلط.'
        : 'Equilibrated! Drag Flask B over Flask A to pour & start the clock.';
    }

    if (nextGuidedBottleKey) {
      const bottle = SHELF_BOTTLES.find((b) => b.key === nextGuidedBottleKey)!;
      const targetMl = activeRecipe[bottle.key];
      return isAr ? (
        <>اسحب {L(bottle.formula)} فوق الدورق {L(bottle.targetFlask)} لسكب {L(`${targetMl} mL`)}.</>
      ) : (
        `Drag ${bottle.formula} over Flask ${bottle.targetFlask} to pour ${targetMl} mL.`
      );
    }

    return isAr
      ? 'ممتاز! اسحب الدورق B فوق الدورق A للسكب وبدء التفاعل.'
      : 'Ready! Drag Flask B over Flask A to pour and start the reaction.';
  }, [
    isAr,
    scene,
    labMode,
    mixed,
    flaskADocked,
    flaskBDocked,
    liquidTempC,
    activeRecipe,
    nextGuidedBottleKey,
  ]);

  const ghostCue = useMemo<{
    stepKey: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    targetLabel: string;
  } | null>(() => {
    if (labMode !== 'training' || scene === 'scene4' || submitted) return null;
    const pourLbl = isAr ? 'اسكب هنا' : 'Pour here';
    const dropLbl = isAr ? 'أفلت هنا' : 'Drop here';
    const rimAPt = scene === 'scene3' ? getFlaskRimForScene3(flaskADocked, 'A') : S12_RIM_A;
    const rimBPt = scene === 'scene3' ? getFlaskRimForScene3(flaskBDocked, 'B') : S12_RIM_B;

    if (mixed) {
      const aBody = { x: rimAPt.x, y: rimAPt.y + 62 };
      return {
        stepKey: `${scene}-swirl`,
        from: aBody,
        to: aBody,
        actionType: 'swirl',
        targetLabel: isAr ? 'حرّك دائرياً' : 'Swirl',
      };
    }

    if (scene === 'scene3') {
      if (!flaskADocked) {
        return {
          stepKey: 's3-dock-a',
          from: { x: S3_FLASK_A_BENCH.x + 58 * S3_FLASK_A_BENCH.scale, y: S3_FLASK_A_BENCH.y + 54 * S3_FLASK_A_BENCH.scale },
          to: S3_WELL_A_CENTER,
          actionType: 'drag',
          targetLabel: dropLbl,
        };
      }
      if (!flaskBDocked) {
        return {
          stepKey: 's3-dock-b',
          from: { x: S3_FLASK_B_BENCH.x + 58 * S3_FLASK_B_BENCH.scale, y: S3_FLASK_B_BENCH.y + 54 * S3_FLASK_B_BENCH.scale },
          to: S3_WELL_B_CENTER,
          actionType: 'drag',
          targetLabel: dropLbl,
        };
      }
      if (Math.abs(liquidTempC - activeRecipe.targetTempC) > 0.9) {
        return null;
      }
      return {
        stepKey: 's3-mix',
        from: { x: rimBPt.x, y: rimBPt.y + 24 },
        to: rimAPt,
        actionType: 'drag',
        targetLabel: pourLbl,
      };
    }

    if (nextGuidedBottleKey) {
      const bottle = SHELF_BOTTLES.find((b) => b.key === nextGuidedBottleKey)!;
      return {
        stepKey: `${scene}-bottle-${bottle.key}`,
        from: { x: bottle.shelfX + 34, y: SHELF_Y + 36 },
        to: bottle.targetFlask === 'A' ? rimAPt : rimBPt,
        actionType: 'drag',
        targetLabel: pourLbl,
      };
    }

    return {
      stepKey: `${scene}-mix-b-a`,
      from: { x: rimBPt.x, y: rimBPt.y + 30 },
      to: rimAPt,
      actionType: 'drag',
      targetLabel: pourLbl,
    };
  }, [labMode, scene, submitted, mixed, flaskADocked, flaskBDocked, liquidTempC, activeRecipe.targetTempC, nextGuidedBottleKey, isAr]);

  const recordedCount = Object.keys(trials).length;
  const activeRunRecorded = Boolean(trials[activeRunId]);

  const flaskADisplayVol =
    pouringFlaskBProgress !== null
      ? flaskAVolMl + flaskBVolMl * pouringFlaskBProgress
      : mixed
        ? totalVolMl
        : flaskAVolMl;
  const flaskBDisplayVol =
    pouringFlaskBProgress !== null
      ? flaskBVolMl * (1 - pouringFlaskBProgress)
      : flaskBVolMl;

  // Compute rendered positions for Flask A and Flask B
  const baseFlaskA =
    scene === 'scene3'
      ? flaskADocked
        ? S3_FLASK_A_DOCKED
        : S3_FLASK_A_BENCH
      : S12_FLASK_A;
  const baseFlaskB =
    scene === 'scene3'
      ? flaskBDocked
        ? S3_FLASK_B_DOCKED
        : S3_FLASK_B_BENCH
      : S12_FLASK_B;

  const rimA =
    scene === 'scene3' ? getFlaskRimForScene3(flaskADocked, 'A') : S12_RIM_A;
  const rimB =
    scene === 'scene3' ? getFlaskRimForScene3(flaskBDocked, 'B') : S12_RIM_B;

  const renderFlaskAX = draggingFlaskA && flaskADragPos
    ? flaskADragPos.x - 58 * baseFlaskA.scale
    : baseFlaskA.x;
  const renderFlaskAY = draggingFlaskA && flaskADragPos
    ? flaskADragPos.y - 72 * baseFlaskA.scale
    : baseFlaskA.y;

  const renderFlaskBX =
    pouringFlaskBProgress !== null
      ? rimA.x + 8
      : draggingFlaskB && flaskBDragPos
        ? flaskBDragPos.x - 58 * baseFlaskB.scale
        : baseFlaskB.x;
  const renderFlaskBY =
    pouringFlaskBProgress !== null
      ? rimA.y - 90
      : draggingFlaskB && flaskBDragPos
        ? flaskBDragPos.y - 72 * baseFlaskB.scale
        : baseFlaskB.y;
  const renderFlaskBTilt =
    pouringFlaskBProgress !== null ? -54 : draggingFlaskB ? -18 : 0;

  // Active pouring stream coordinates (from bottle mouth OR Flask B mouth)
  const activeStream = useMemo<{
    x: number;
    topY: number;
    bottomY: number;
    color: string;
  } | null>(() => {
    if (pouringFlaskBProgress !== null) {
      return {
        x: rimA.x,
        topY: rimA.y - 34,
        bottomY: rimA.y + 42,
        color: '#A78BFA',
      };
    }
    if (pouringTarget) {
      const spec = SHELF_BOTTLES.find((b) => b.key === pouringTarget.key)!;
      const targetRim = pouringTarget.flask === 'A' ? rimA : rimB;
      return {
        x: targetRim.x,
        topY: targetRim.y - 36,
        bottomY: targetRim.y + 38,
        color: spec.streamColor,
      };
    }
    return null;
  }, [pouringFlaskBProgress, pouringTarget, rimA, rimB]);

  const showNextScenePill =
    (scene === 'scene1' && Boolean(trials.run1)) ||
    (scene === 'scene2' && Boolean(trials.run2 && trials.run3)) ||
    (scene === 'scene3' && Boolean(trials.run4 && trials.run5));

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="iodine-clock-kinetics-lab"
      data-lab-mode={labMode}
      className={
        scene !== 'scene4'
          ? 'h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 select-none safe-area-lab lab-safe-scroll-landscape'
          : 'min-h-screen flex flex-col bg-slate-50 text-slate-900 safe-area-lab'
      }
    >
      {/* Ultra-Compact Top Header + Scene Tabs */}
      <header className="shrink-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-2 sm:px-4 py-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label={isAr ? 'العودة إلى المكتبة' : 'Back to library'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {isRtl ? (
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <div className="min-w-0 flex items-center gap-1">
              <Timer className="w-3.5 h-3.5 text-indigo-600 shrink-0 hidden sm:inline" aria-hidden="true" />
              <h1 className="text-[11px] sm:text-sm font-extrabold text-slate-900 whitespace-nowrap">
                {isAr ? 'ساعة اليود' : 'Iodine Clock'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LabModeToggle
              labMode={labMode}
              onLabModeChange={handleLabModeChange}
              compact
              testIdPrefix="kinetics-mode-toggle"
            />
            <button
              type="button"
              data-testid="kinetics-labpad-trigger"
              onClick={() => {
                labAudio.playClick();
                setLabPadOpen(true);
              }}
              aria-label={isAr ? 'فتح دليل LabPad' : 'Open LabPad guide'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">LabPad</span>
            </button>
            <button
              type="button"
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              className="h-7 sm:h-8 px-1.5 sm:px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer shrink-0"
            >
              {isAr ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? (isAr ? 'إلغاء كتم الصوت' : 'Unmute audio') : isAr ? 'كتم الصوت' : 'Mute audio'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {onRequestTour && (
              <button
                type="button"
                onClick={onRequestTour}
                aria-label={isAr ? 'جولة إرشادية' : 'Guided tour'}
                className="hidden sm:inline-flex w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 items-center justify-center cursor-pointer shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              data-testid="kinetics-reset-btn"
              onClick={handleResetAll}
              aria-label={isAr ? 'إعادة ضبط المختبر' : 'Reset laboratory'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Compact Scene Stepper */}
        <div className="max-w-5xl mx-auto px-2 sm:px-4 pb-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            {SCENES.map((sc) => {
              const active = scene === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`kinetics-scene-tab-${sc.id}`}
                  onClick={() => handleSelectScene(sc.id)}
                  className={`h-7 px-1.5 sm:px-2.5 rounded-lg text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full text-[9px] font-black inline-flex items-center justify-center ${
                      active ? 'bg-indigo-400 text-slate-950' : 'bg-white text-slate-700'
                    }`}
                  >
                    {sc.num}
                  </span>
                  <span>{sc.title[lang]}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="kinetics-log-drawer-btn"
            onClick={() => {
              labAudio.playClick();
              setLogDrawerOpen(true);
            }}
            aria-label={isAr ? `سجل القراءات (${recordedCount}/5)` : `Data log (${recordedCount}/5)`}
            className="h-7 px-1.5 sm:px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ClipboardList className="w-3 h-3 text-sky-600 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{isAr ? 'السجل' : 'Log'}</span>
            <span dir="ltr" data-testid="kinetics-progress-badge" className="font-lab-mono text-sky-700">
              {recordedCount}/5
            </span>
          </button>
        </div>
      </header>

      {/* Permanently Pinned Current-Step Instruction Bar */}
      <PinnedStepBanner
        mode={labMode}
        isAr={isAr}
        testId="kinetics-pinned-banner"
        showMeTestId="kinetics-show-me-btn"
        tone="sky"
        className="shrink-0 z-30 border-t-0 border-b"
        instruction={bannerNode}
        onShowMe={ghostCue ? handleShowMe : undefined}
        rightSlot={
          <>
            {scene !== 'scene4' && (
              <span
                dir="ltr"
                data-testid="kinetics-volume-pill"
                className={`px-1.5 py-0.5 rounded-md border font-lab-mono text-[10px] font-extrabold whitespace-nowrap ${
                  scene === 'scene3'
                    ? Math.abs(liquidTempC - activeRecipe.targetTempC) <= 0.9
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                      : 'bg-orange-100 border-orange-300 text-orange-900'
                    : Math.abs(totalVolMl - TARGET_TOTAL_VOLUME_ML) <= 0.5
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                      : 'bg-white border-slate-300 text-slate-800'
                }`}
              >
                {scene === 'scene3'
                  ? `T: ${liquidTempC.toFixed(1)}°C`
                  : `A:${flaskAVolMl.toFixed(0)}/${targetFlaskAMl} • B:${flaskBVolMl.toFixed(0)}/${targetFlaskBMl}`}
              </span>
            )}
            {showNextScenePill && (
              <button
                type="button"
                data-testid="kinetics-next-scene-btn"
                onClick={() =>
                  handleSelectScene(
                    scene === 'scene1' ? 'scene2' : scene === 'scene2' ? 'scene3' : 'scene4'
                  )
                }
                className="h-6 px-2 rounded-md bg-slate-900 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'التالي' : 'Next'}
              </button>
            )}
          </>
        }
      />

      {/* Floating Compact Toast (never pushes SVG height!) */}
      {toast && (
        <div
          role="status"
          data-testid="kinetics-toast"
          className={`fixed bottom-3 inset-x-3 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:max-w-md z-40 rounded-xl border px-3 py-2 text-[11.5px] font-extrabold shadow-lg text-center pointer-events-none ${
            toast.tone === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : toast.tone === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-sky-50 border-sky-300 text-sky-950'
          }`}
        >
          {renderChemBidi(toast.message[lang], isAr, 'font-lab-mono')}
        </div>
      )}

      {/* SCENES 1–3: Single-Screen Zero-Scroll Responsive Tabletop SVG */}
      {scene !== 'scene4' && (
        <main className="flex-1 min-h-0 w-full flex items-center justify-center p-1.5 sm:p-2.5 overflow-hidden">
          <div className="w-full h-full max-w-2xl rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs overflow-hidden flex items-center justify-center">
            <svg
              ref={svgRef}
              data-tour="kinetics-workbench-svg"
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-full block select-none"
              style={{ touchAction: 'none', userSelect: 'none' }}
            >
              {/* Crisp tabletop background */}
              <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="#F8FAFC" />

              {/* Top-left Sub-Run Chips (Scenes 2 & 3) OR Run 1 Label */}
              {scene === 'scene1' && (
                <g transform="translate(12, 16)">
                  <rect x="0" y="0" width="218" height="50" rx="12" fill="#EEF2FF" stroke="#C7D2FE" strokeWidth="1.2" />
                  <text x="109" y="21" textAnchor="middle" fontSize="10" fontWeight="900" fill="#312E81">
                    {isAr ? 'التشغيل 1 · القياسي' : 'Run 1 · Baseline'}
                  </text>
                  <text x="109" y="38" textAnchor="middle" direction="ltr" fontSize="8.5" fontWeight="800" fill="#4338CA">
                    {activeRunRecorded
                      ? `✓ ${trials.run1!.recordedTimeSec.toFixed(2)} s`
                      : `25.0 °C • ${targetFlaskAMl + targetFlaskBMl}.0 mL`}
                  </text>
                </g>
              )}

              {scene === 'scene2' && (
                <g transform="translate(10, 14)">
                  {(['run2', 'run3'] as const).map((rid, idx) => {
                    const active = scene2Run === rid;
                    const done = Boolean(trials[rid]);
                    return (
                      <g
                        key={rid}
                        transform={`translate(${idx * 112}, 0)`}
                        data-testid={`kinetics-select-${rid}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          labAudio.playClick();
                          setScene2Run(rid);
                          resetActiveRunBench('scene2', rid);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x="0"
                          y="0"
                          width="106"
                          height="52"
                          rx="11"
                          fill={active ? '#4F46E5' : '#FFFFFF'}
                          stroke={done ? '#059669' : active ? '#3730A3' : '#CBD5E1'}
                          strokeWidth={active || done ? 1.8 : 1.2}
                        />
                        <text
                          x="53"
                          y="22"
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="900"
                          fill={active ? '#FFFFFF' : '#1E293B'}
                        >
                          {rid === 'run2'
                            ? isAr ? 'تشغيل 2' : 'Run 2'
                            : isAr ? 'تشغيل 3' : 'Run 3'}
                          {done ? ' ✓' : ''}
                        </text>
                        <text
                          x="53"
                          y="38"
                          textAnchor="middle"
                          direction="ltr"
                          fontSize="8.2"
                          fontWeight="800"
                          fill={active ? '#E0E7FF' : '#475569'}
                        >
                          {rid === 'run2' ? '2× [I⁻]' : '2× [S₂O₈²⁻]'}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {scene === 'scene3' && (
                <g transform="translate(10, 14)">
                  {(['run4', 'run5'] as const).map((rid, idx) => {
                    const active = scene3Run === rid;
                    const done = Boolean(trials[rid]);
                    return (
                      <g
                        key={rid}
                        transform={`translate(${idx * 112}, 0)`}
                        data-testid={`kinetics-select-${rid}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          labAudio.playClick();
                          setScene3Run(rid);
                          resetActiveRunBench('scene3', rid);
                        }}
                        className="cursor-pointer"
                      >
                        <rect
                          x="0"
                          y="0"
                          width="106"
                          height="52"
                          rx="11"
                          fill={active ? '#EA580C' : '#FFFFFF'}
                          stroke={done ? '#059669' : active ? '#C2410C' : '#CBD5E1'}
                          strokeWidth={active || done ? 1.8 : 1.2}
                        />
                        <text
                          x="53"
                          y="22"
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="900"
                          fill={active ? '#FFFFFF' : '#1E293B'}
                        >
                          {rid === 'run4'
                            ? isAr ? 'تشغيل 4' : 'Run 4'
                            : isAr ? 'تشغيل 5' : 'Run 5'}
                          {done ? ' ✓' : ''}
                        </text>
                        <text
                          x="53"
                          y="38"
                          textAnchor="middle"
                          direction="ltr"
                          fontSize="8.6"
                          fontWeight="800"
                          fill={active ? '#FFEDD5' : '#475569'}
                        >
                          {rid === 'run4' ? '35.0 °C' : '45.0 °C'}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Top-Right Compact Digital Stopwatch (ALWAYS accessible!) */}
              <DigitalStopwatchSVG
                x={244}
                y={10}
                scale={1}
                compact
                lang={lang}
                elapsedSec={elapsedSec}
                running={stopwatchRunning}
                laps={laps}
                highlightStart={labMode === 'training' && mixed && !stopwatchRunning && elapsedSec === 0}
                highlightStop={labMode === 'training' && stopwatchRunning && colorTransition >= 0.85}
                onStartStop={handleStopwatchStartStop}
                onReset={handleStopwatchReset}
              />

              {/* Bench Horizon & Surface */}
              {scene !== 'scene3' ? (
                <>
                  <rect x="0" y="294" width={SVG_W} height="86" fill="#E2E8F0" />
                  <line x1="0" y1="294" x2={SVG_W} y2="294" stroke="#CBD5E1" strokeWidth="2" />
                  {/* Bottom Reagent Shelf Tray */}
                  <rect x="0" y="362" width={SVG_W} height="138" fill="#F1F5F9" />
                  <line x1="0" y1="362" x2={SVG_W} y2="362" stroke="#94A3B8" strokeWidth="1.5" />
                  <rect x="6" y="468" width={SVG_W - 12} height="10" rx="5" fill="#CBD5E1" />
                  <text
                    x={SVG_W / 2}
                    y="491"
                    textAnchor="middle"
                    fontSize="8.2"
                    fontWeight="800"
                    fill="#475569"
                  >
                    {isAr
                      ? 'اسحب أي قارورة إلى الدورق للسكب • اسحب الدورق B فوق A للخلط'
                      : 'Drag any bottle over a flask to pour • Drag Flask B over A to mix'}
                  </text>
                </>
              ) : (
                <>
                  <rect x="0" y="424" width={SVG_W} height="76" fill="#E2E8F0" />
                  <line x1="0" y1="424" x2={SVG_W} y2="424" stroke="#CBD5E1" strokeWidth="2" />
                  <text
                    x={SVG_W / 2}
                    y="482"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="800"
                    fill="#475569"
                  >
                    {isAr
                      ? 'اسحب الدورقين للحمام المائي • بعد الاتزان اسحب B فوق A للخلط'
                      : 'Drag both flasks into the bath • After equilibration, drag B over A'}
                  </text>
                </>
              )}

              {/* Scene 3 Water Bath & Draggable Thermometer */}
              {scene === 'scene3' && (
                <>
                  <ThermostaticWaterBathSVG
                    x={S3_BATH.x}
                    y={S3_BATH.y}
                    scale={S3_BATH.scale}
                    lang={lang}
                    setpointC={bathSetpointC}
                    currentTempC={liquidTempC}
                    flaskADocked={flaskADocked}
                    flaskBDocked={flaskBDocked}
                    equilibrationPct={equilibrationPct}
                    onSelectSetpoint={(t) => setBathSetpointC(t)}
                    highlightWells={
                      (labMode === 'training' && (!flaskADocked || !flaskBDocked)) ||
                      draggingFlaskA ||
                      draggingFlaskB
                    }
                  />
                  <DigitalThermometerSVG
                    x={
                      draggingTherm && thermDragPos
                        ? thermDragPos.x
                        : thermInserted
                          ? 226
                          : 332
                    }
                    y={
                      draggingTherm && thermDragPos
                        ? thermDragPos.y
                        : thermInserted
                          ? 150
                          : 162
                    }
                    lang={lang}
                    temperatureC={liquidTempC}
                    trend={
                      liquidTempC < bathSetpointC - 0.1
                        ? 'up'
                        : liquidTempC > bathSetpointC + 0.1
                          ? 'down'
                          : 'flat'
                    }
                    highlight={labMode === 'training' && !thermInserted && flaskADocked && flaskBDocked}
                    onPointerDown={handleThermPointerDown}
                    onPointerMove={handleThermPointerMove}
                    onPointerUp={handleThermPointerUp}
                  />
                </>
              )}

              {/* Visible Liquid Pouring Stream */}
              {activeStream && (
                <g data-testid="kinetics-pouring-stream">
                  <line
                    x1={activeStream.x}
                    y1={activeStream.topY}
                    x2={activeStream.x}
                    y2={activeStream.bottomY}
                    stroke={activeStream.color}
                    strokeWidth="4.6"
                    strokeLinecap="round"
                    opacity="0.92"
                  />
                  <circle cx={activeStream.x} cy={activeStream.bottomY - 2} r="5.5" fill={activeStream.color} opacity="0.6" />
                </g>
              )}

              {/* Reaction Flask A */}
              <ReactionFlaskClockSVG
                x={renderFlaskAX}
                y={renderFlaskAY}
                scale={baseFlaskA.scale}
                lang={lang}
                label={isAr ? 'الدورق A (ساعة اليود)' : 'Flask A (Clock)'}
                volumeMl={flaskADisplayVol}
                colorTransition={colorTransition}
                amberEndpoint={runPhysics.missingStarch}
                swirling={swirlingVisual}
                stirPct={stirPct}
                tiltDeg={flaskATiltDeg}
                highlight={
                  (labMode === 'training' && mixed && stirPct < 55) ||
                  (draggingBottleKey !== null &&
                    pouringTarget?.flask === 'A') ||
                  draggingFlaskB
                }
                showStirMeter={mixed}
                floatingDeltaLabel={
                  pouringTarget?.flask === 'A'
                    ? `+${pouringTarget.addedMl.toFixed(1)} mL`
                    : pouringFlaskBProgress !== null
                      ? `+${(flaskBVolMl * pouringFlaskBProgress).toFixed(1)} mL`
                      : null
                }
                canRinse={!mixed && scene !== 'scene3'}
                onRinse={handleRinseFlaskA}
                onPointerDown={handleFlaskAPointerDown}
                onPointerMove={handleFlaskAPointerMove}
                onPointerUp={handleFlaskAPointerUp}
                testId="kinetics-flask-a"
              />

              {/* Flask B (hidden after pour finishes) */}
              {!mixed && (
                <ReactionFlaskClockSVG
                  x={renderFlaskBX}
                  y={renderFlaskBY}
                  scale={baseFlaskB.scale}
                  lang={lang}
                  label={isAr ? 'الدورق B' : 'Flask B'}
                  volumeMl={flaskBDisplayVol}
                  maxVolumeMl={35}
                  colorTransition={0}
                  tiltDeg={renderFlaskBTilt}
                  baseTint="rgba(221,214,254,0.52)"
                  highlight={
                    (labMode === 'training' && allReagentsReady && scene !== 'scene3') ||
                    (scene === 'scene3' &&
                      labMode === 'training' &&
                      flaskADocked &&
                      flaskBDocked &&
                      Math.abs(liquidTempC - activeRecipe.targetTempC) <= 0.9) ||
                    (draggingBottleKey !== null && pouringTarget?.flask === 'B')
                  }
                  floatingDeltaLabel={
                    pouringTarget?.flask === 'B'
                      ? `+${pouringTarget.addedMl.toFixed(1)} mL`
                      : null
                  }
                  canRinse={!mixed && scene !== 'scene3' && pouringFlaskBProgress === null}
                  onRinse={handleRinseFlaskB}
                  onPointerDown={handleFlaskBPointerDown}
                  onPointerMove={handleFlaskBPointerMove}
                  onPointerUp={handleFlaskBPointerUp}
                  testId="kinetics-flask-b"
                />
              )}

              {/* Bottom Reagent Shelf Bottles (Scenes 1 & 2) */}
              {scene !== 'scene3' &&
                SHELF_BOTTLES.map((spec) => {
                  const isDragging = draggingBottleKey === spec.key;
                  const isPouring = pouringTarget?.key === spec.key;
                  const targetRim = pouringTarget?.flask === 'A' ? rimA : rimB;

                  const bx = isPouring
                    ? targetRim.x + 22
                    : isDragging && bottleDragPos
                      ? bottleDragPos.x - 34
                      : spec.shelfX;
                  const by = isPouring
                    ? targetRim.y - 84
                    : isDragging && bottleDragPos
                      ? bottleDragPos.y - 42
                      : SHELF_Y;
                  const isComplete =
                    labMode === 'training' &&
                    Math.abs(volumes[spec.key] - activeRecipe[spec.key]) <= 0.25;

                  return (
                    <ReagentBottleSVG
                      key={spec.key}
                      x={bx}
                      y={by}
                      scale={isDragging || isPouring ? 1.02 : 0.96}
                      lang={lang}
                      formula={spec.formula}
                      subtitle={spec.subtitle}
                      liquidColor={spec.liquidColor}
                      bandColor={spec.bandColor}
                      capColor={spec.capColor}
                      targetFlaskLabel={labMode === 'training' ? spec.targetFlask : undefined}
                      highlight={nextGuidedBottleKey === spec.key}
                      complete={isComplete}
                      tiltDeg={isPouring ? -52 : isDragging ? -16 : 0}
                      pouring={isPouring}
                      dimmed={mixed}
                      onPointerDown={(e) => handleBottlePointerDown(spec, e)}
                      onPointerMove={(e) => handleBottlePointerMove(spec, e)}
                      onPointerUp={handleBottlePointerUp}
                      onPointerCancel={handleBottlePointerUp}
                      testId={`reagent-bottle-${spec.key}`}
                    />
                  );
                })}
              <GhostDragCue
                active={labMode === 'training' && Boolean(ghostCue)}
                from={ghostCue?.from ?? { x: 0, y: 0 }}
                to={ghostCue?.to ?? { x: 0, y: 0 }}
                actionType={ghostCue?.actionType}
                targetLabel={ghostCue?.targetLabel}
                stepKey={ghostCue?.stepKey}
                idleDelayMs={6000}
                forceShowTrigger={ghostTrigger}
                labelDir={isAr ? 'rtl' : 'ltr'}
                testId="kinetics-ghost-drag-cue"
              />
            </svg>
          </div>
        </main>
      )}

      {/* SCENE 4: Scrollable Final Analysis, Arrhenius Plot, Autopsy & Reality Bridge */}
      {scene === 'scene4' && (
        <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-3 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 space-y-3">
              <ArrheniusPlotSVG lang={lang} regression={regression} />

              {/* Clean 5-Run Summary Table (zero duplicated °C!) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 overflow-x-auto">
                <h3 className="text-xs font-extrabold text-slate-900 mb-2">
                  {isAr ? 'ملخص التجارب الخمس وحسابات ثابت السرعة' : '5-Run Summary & Experimental k(T)'}
                </h3>
                <table className="w-full text-[11px]" dir="ltr">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold">
                      <th className="py-1.5 text-start">{isAr ? 'التشغيل' : 'Run'}</th>
                      <th className="py-1.5 text-end">T (°C)</th>
                      <th className="py-1.5 text-end">[I⁻] (M)</th>
                      <th className="py-1.5 text-end">[S₂O₈²⁻] (M)</th>
                      <th className="py-1.5 text-end">t (s)</th>
                      <th className="py-1.5 text-end">k (M⁻¹s⁻¹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-lab-mono font-bold">
                    {(['run1', 'run2', 'run3', 'run4', 'run5'] as KineticsRunId[]).map((rid) => {
                      const tr = trials[rid];
                      return (
                        <tr key={rid} className={tr ? 'text-slate-900' : 'text-slate-400'}>
                          <td className="py-1.5 text-start">{RUN_DISPLAY_LABEL[rid][lang]}</td>
                          <td className="py-1.5 text-end">
                            {tr ? tr.actualTempC.toFixed(1) : RUN_RECIPES[rid].targetTempC.toFixed(1)}
                          </td>
                          <td className="py-1.5 text-end">{tr ? tr.concIodideM.toFixed(3) : '—'}</td>
                          <td className="py-1.5 text-end">{tr ? tr.concPersulfateM.toFixed(3) : '—'}</td>
                          <td className="py-1.5 text-end">{tr ? tr.recordedTimeSec.toFixed(2) : '—'}</td>
                          <td className="py-1.5 text-end">{tr ? tr.measuredK.toFixed(5) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Submission Form */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'اعتماد قانون السرعة ومعاملات أرينيوس' : 'Submit Rate Law & Arrhenius Parameters'}
              </h2>

              <div className="space-y-2">
                <InlineCalcCoach
                  mode={labMode}
                  lang={lang}
                  testId="kinetics-rate-coach"
                  title={{
                    ar: 'سرعة التفاعل وثابت السرعة',
                    en: 'Initial Rate & k(25 °C)',
                  }}
                  formula="k(25°C) = (Δ[S₂O₈²⁻] / t₀) / ([I⁻][S₂O₈²⁻])"
                  defaultExpanded={formulaOpen}
                  steps={
                    trials.run1
                      ? [
                          {
                            label: {
                              ar: 'سرعة التفاعل الابتدائي من التجربة 1',
                              en: 'Initial rate from Run 1',
                            },
                            expression: `Rate = ${(0.5 * trials.run1.concThiosulfateM).toFixed(5)} / ${trials.run1.recordedTimeSec.toFixed(2)} = ${trials.run1.measuredRateMps.toExponential(2)} M/s`,
                          },
                          {
                            label: {
                              ar: 'القسمة على حاصل التراكيز [I⁻][S₂O₈²⁻]',
                              en: 'Divide by [I⁻][S₂O₈²⁻]',
                            },
                            expression: `k(25°C) ≈ ${trials.run1.measuredK.toFixed(5)} M⁻¹s⁻¹`,
                          },
                        ]
                      : [
                          {
                            label: {
                              ar: 'أكمل التجربة 1 لحساب السرعة الابتدائية',
                              en: 'Complete Run 1 to populate values',
                            },
                            expression: 'Rate = Δ[S₂O₈²⁻] / t₀',
                          },
                        ]
                  }
                  contextValues={calcContextValues}
                  onOpenCalculator={(values, targetLabel) =>
                    diagCtx?.openCalculator({
                      contextValues: values,
                      applyTargetLabel: targetLabel,
                      onApplyResult: (formatted) => setK25InputStr(formatted),
                    })
                  }
                />

                <InlineCalcCoach
                  mode={labMode}
                  lang={lang}
                  testId="kinetics-ea-coach"
                  title={{
                    ar: 'طاقة التنشيط من أرينيوس',
                    en: 'Arrhenius Activation Energy (E_a)',
                  }}
                  formula="E_a (kJ/mol) = −slope × 8.314"
                  defaultExpanded={formulaOpen}
                  steps={
                    regression.points.length >= 2
                      ? [
                          {
                            label: {
                              ar: 'ميل خط ln(k) مقابل 1000/T',
                              en: 'Slope of ln(k) vs 1000/T',
                            },
                            expression: `slope = ${regression.slope.toFixed(3)}`,
                          },
                          {
                            label: {
                              ar: 'اضرب في −R (8.314) للحصول على kJ/mol',
                              en: 'Multiply by −R (8.314) for kJ/mol',
                            },
                            expression: `E_a = −(${regression.slope.toFixed(3)}) × 8.314 ≈ ${regression.eaKjMol.toFixed(2)} kJ/mol`,
                          },
                        ]
                      : [
                          {
                            label: {
                              ar: 'أكمل تجربتين على الأقل عند حرارتين مختلفتين',
                              en: 'Complete at least 2 temperatures for the slope',
                            },
                            expression: 'E_a = −slope × 8.314',
                          },
                        ]
                  }
                  contextValues={calcContextValues}
                  onOpenCalculator={(values, targetLabel) =>
                    diagCtx?.openCalculator({
                      contextValues: values,
                      applyTargetLabel: targetLabel,
                      onApplyResult: (formatted) => setEaInputStr(formatted),
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                    {isAr ? <>الرتبة <ChemText className="font-lab-mono">m</ChemText> في <ChemText className="font-lab-mono">[I⁻]</ChemText></> : 'Order m in [I⁻]'}
                  </label>
                  <div className="flex gap-1">
                    {[0, 1, 2].map((val) => (
                      <button
                        key={val}
                        type="button"
                        data-testid={`submit-order-m-${val}`}
                        onClick={() => setOrderM(val)}
                        className={`flex-1 h-9 rounded-xl font-lab-mono text-xs font-extrabold cursor-pointer ${
                          orderM === val
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                    {isAr ? <>الرتبة <ChemText className="font-lab-mono">n</ChemText> في <ChemText className="font-lab-mono">[S₂O₈²⁻]</ChemText></> : 'Order n in [S₂O₈²⁻]'}
                  </label>
                  <div className="flex gap-1">
                    {[0, 1, 2].map((val) => (
                      <button
                        key={val}
                        type="button"
                        data-testid={`submit-order-n-${val}`}
                        onClick={() => setOrderN(val)}
                        className={`flex-1 h-9 rounded-xl font-lab-mono text-xs font-extrabold cursor-pointer ${
                          orderN === val
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                  {isAr ? <>ثابت السرعة <ChemText className="font-lab-mono">k(25 °C) (M⁻¹s⁻¹)</ChemText></> : 'Rate Constant k(25 °C) (M⁻¹s⁻¹)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    data-testid="submit-k25-input"
                    value={k25InputStr}
                    onChange={(e) => setK25InputStr(e.target.value)}
                    placeholder="0.00000"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white font-lab-mono text-sm font-bold"
                  />
                  <button
                    type="button"
                    data-testid="kinetics-k25-calc-btn"
                    aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                    title={isAr ? 'آلة حاسبة' : 'Calculator'}
                    onClick={() =>
                      diagCtx?.openCalculator({
                        contextValues: calcContextValues,
                        applyTargetLabel: { ar: 'ثابت السرعة k', en: 'k(25 °C)' },
                        onApplyResult: (formatted) => setK25InputStr(formatted),
                      })
                    }
                    className="w-10 h-10 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                  {isAr ? <>طاقة التنشيط <ChemText className="font-lab-mono">E_a (kJ/mol)</ChemText></> : 'Activation Energy E_a (kJ/mol)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    data-testid="submit-ea-input"
                    value={eaInputStr}
                    onChange={(e) => setEaInputStr(e.target.value)}
                    placeholder="0.00"
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white font-lab-mono text-sm font-bold"
                  />
                  <button
                    type="button"
                    data-testid="kinetics-ea-calc-btn"
                    aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                    title={isAr ? 'آلة حاسبة' : 'Calculator'}
                    onClick={() =>
                      diagCtx?.openCalculator({
                        contextValues: calcContextValues,
                        applyTargetLabel: { ar: 'طاقة التنشيط E_a', en: 'E_a (kJ/mol)' },
                        onApplyResult: (formatted) => setEaInputStr(formatted),
                      })
                    }
                    className="w-10 h-10 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                data-testid="kinetics-submit-btn"
                onClick={handleSubmit}
                className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isAr ? 'اعتماد النتائج وإصدار التقرير' : 'Submit & Run QC Autopsy'}</span>
              </button>
            </div>
          </div>

          {submitted && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    {evaluation.passed
                      ? isAr
                        ? 'مقبول ضمن حدود ضبط الجودة (±6.0%)'
                        : 'QC PASS (±6.0% Tolerance)'
                      : isAr
                        ? 'مرفوض — يحتاج مراجعة إجرائية وحسابية'
                        : 'QC FAIL — Review Kinetics Autopsy'}
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {isAr
                      ? 'تحليل الأثر الكمي لكل خطأ في التراكيز أو التوقيت أو الحرارة.'
                      : 'Quantitative impact breakdown for volume, stopwatch, and thermal deviations.'}
                  </p>
                </div>
                <div className="text-end" dir="ltr">
                  <div className="text-[10px] font-bold text-slate-500">{isAr ? 'الدرجة' : 'SCORE'}</div>
                  <div data-testid="kinetics-final-score" className="font-lab-mono text-2xl font-black text-slate-900">
                    {evaluation.score}%
                  </div>
                </div>
              </div>

              <ChemPostLabAutopsy
                evaluation={{ passed: evaluation.passed, findings: evaluation.findings }}
                mode={mode}
                lang={lang}
                hintsUsedCount={diagCtx?.hintsUsedCount ?? 0}
                comparisonCards={autopsyCards}
                flawlessTitle={{
                  ar: 'تحليل حركي مثالي لساعة اليود',
                  en: 'Flawless Kinetics Execution',
                }}
                flawlessDescription={{
                  ar: 'حققت الرتب الصحيحة (m=1, n=1) وقيم k(25 °C) و E_a ضمن هامش ضبط الجودة ±6.0%.',
                  en: 'Verified exact orders (m=1, n=1) and accurate k(25 °C) & E_a within ±6.0% QC limits.',
                }}
                workedCalculations={
                  ((evaluation.studentKErrorPct === null ||
                    Math.abs(evaluation.studentKErrorPct) > KINETICS_QC_TOLERANCE_PCT) ||
                    (evaluation.studentEaErrorPct === null ||
                      Math.abs(evaluation.studentEaErrorPct) > KINETICS_QC_TOLERANCE_PCT)) && (
                    <>
                      {(evaluation.studentKErrorPct === null ||
                        Math.abs(evaluation.studentKErrorPct) > KINETICS_QC_TOLERANCE_PCT) && (
                        <InlineCalcCoach
                          mode={labMode}
                          lang={lang}
                          forceShowPostSubmit
                          defaultExpanded
                          testId="kinetics-autopsy-k25-coach"
                          title={{
                            ar: 'الحساب الصحيح لثابت السرعة k(25 °C)',
                            en: 'Worked k(25 °C) Calculation',
                          }}
                          formula="k(25°C) = (Δ[S₂O₈²⁻] / t₀) / ([I⁻][S₂O₈²⁻])"
                          steps={[
                            ...(trials.run1
                              ? [
                                  {
                                    label: {
                                      ar: 'من بيانات التجربة 1 المسجّلة',
                                      en: 'From recorded Run 1 data',
                                    },
                                    expression: `Rate = ${(0.5 * trials.run1.concThiosulfateM).toFixed(5)} / ${trials.run1.recordedTimeSec.toFixed(2)} = ${trials.run1.measuredRateMps.toExponential(2)} M/s`,
                                  },
                                ]
                              : []),
                            {
                              label: {
                                ar: 'القيمة المرجعية الدقيقة عند 25 °C',
                                en: 'Reference value at 25 °C',
                              },
                              expression: `k(25°C) = ${K_REF_25C.toFixed(5)} M⁻¹s⁻¹`,
                            },
                          ]}
                        />
                      )}
                      {(evaluation.studentEaErrorPct === null ||
                        Math.abs(evaluation.studentEaErrorPct) > KINETICS_QC_TOLERANCE_PCT) && (
                        <InlineCalcCoach
                          mode={labMode}
                          lang={lang}
                          forceShowPostSubmit
                          defaultExpanded
                          testId="kinetics-autopsy-ea-coach"
                          title={{
                            ar: 'الحساب الصحيح لطاقة التنشيط E_a',
                            en: 'Worked E_a Calculation',
                          }}
                          formula="E_a = −slope × 8.314 kJ/mol"
                          steps={[
                            ...(regression.points.length >= 2
                              ? [
                                  {
                                    label: {
                                      ar: 'من منحنى أرينيوس التجريبي',
                                      en: 'From experimental Arrhenius slope',
                                    },
                                    expression: `−(${regression.slope.toFixed(3)}) × 8.314 = ${regression.eaKjMol.toFixed(2)} kJ/mol`,
                                  },
                                ]
                              : []),
                            {
                              label: {
                                ar: 'طاقة التنشيط المرجعية',
                                en: 'Reference activation energy',
                              },
                              expression: `E_a = ${TRUE_EA_KJ_MOL.toFixed(2)} kJ/mol`,
                            },
                          ]}
                        />
                      )}
                    </>
                  )
                }
              />
            </section>
          )}

          {/* Reality Bridge rendered ONLY in Scene 4 */}
          <KineticsRealityBridgeCard lang={lang} mode={mode} submitted={submitted} />
        </main>
      )}

      {/* Recorded Data Log Overlay Drawer */}
      {logDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2.5 sm:p-4"
          data-testid="kinetics-log-drawer"
          onClick={() => setLogDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-sky-600" aria-hidden="true" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'سجل القراءات المسجّلة' : 'Recorded Data Log'}
                </h2>
              </div>
              <button
                type="button"
                data-testid="kinetics-log-drawer-close"
                onClick={() => setLogDrawerOpen(false)}
                aria-label={isAr ? 'إغلاق السجل' : 'Close log'}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 max-h-[60vh] overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold">
                    <th className="py-1.5 text-start">{isAr ? 'التشغيل' : 'Run'}</th>
                    <th className="py-1.5 text-end">{isAr ? 'الحرارة' : 'Temp'}</th>
                    <th className="py-1.5 text-end">{isAr ? 'الحجم الكلي' : 'Total Vol'}</th>
                    <th className="py-1.5 text-end">{isAr ? 'الزمن (s)' : 'Time (s)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(['run1', 'run2', 'run3', 'run4', 'run5'] as KineticsRunId[]).map((rid) => {
                    const tr = trials[rid];
                    return (
                      <tr key={rid} className={tr ? 'text-slate-900 font-bold' : 'text-slate-400'}>
                        <td className="py-2 text-start">{RUN_DISPLAY_LABEL[rid][lang]}</td>
                        <td className="py-2 text-end font-lab-mono" dir="ltr">
                          {RUN_RECIPES[rid].targetTempC.toFixed(0)}°C
                        </td>
                        <td className="py-2 text-end font-lab-mono" dir="ltr">
                          {tr ? `${tr.totalVolumeMl.toFixed(0)} mL` : '—'}
                        </td>
                        <td className="py-2 text-end font-lab-mono" dir="ltr">
                          {tr ? tr.recordedTimeSec.toFixed(2) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600">
                {isAr ? `المكتمل: ${recordedCount}/5` : `Completed: ${recordedCount}/5`}
              </span>
              {scene !== 'scene4' && (
                <button
                  type="button"
                  onClick={() => {
                    setLogDrawerOpen(false);
                    handleSelectScene('scene4');
                  }}
                  className="h-8 px-3 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                >
                  {isAr ? 'منحنى أرينيوس والتقييم' : 'Arrhenius & Submit'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <UnifiedLabPadModal
        open={labPadOpen}
        labId="iodine-clock-kinetics"
        onClose={() => setLabPadOpen(false)}
        mode={mode}
        testId="kinetics-labpad-modal"
      />
    </div>
  );
};

export default IodineClockKineticsLab;

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LocalizedText } from '../../types/lab';
import {
  toLabMode,
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { shouldShowGuidedAlert } from '../../engine/labDiagnosticsEngine';
import { LabModeToggle } from '../common/LabModeToggle';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  ChemPostLabAutopsy,
  type AutopsyComparisonCard,
} from '../chem/ChemPrimitives';
import { DigitalThermometerSVG } from '../chem/ThermoPrimitives';
import {
  ArrheniusPlotSVG,
  DigitalStopwatchSVG,
  KineticsRealityBridgeCard,
  ReactionFlaskClockSVG,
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
  { id: 'scene1', num: 1, title: { ar: 'التشغيل الأساسي', en: 'Baseline Run 1' } },
  { id: 'scene2', num: 2, title: { ar: 'الرتب (2 و3)', en: 'Orders (Runs 2–3)' } },
  { id: 'scene3', num: 3, title: { ar: 'الحمام الحراري', en: 'Water Bath' } },
  { id: 'scene4', num: 4, title: { ar: 'أرينيوس والتحليل', en: 'Arrhenius & QC' } },
];

const EMPTY_VOLUMES: KineticsFlaskVolumes = {
  kiMl: 0,
  s2o8Ml: 0,
  s2o3Ml: 0,
  starchMl: 0,
  waterMl: 0,
};

const QUICK_ADD_REAGENTS: ReadonlyArray<{
  key: keyof KineticsFlaskVolumes;
  label: LocalizedText;
  options: number[];
  flask: 'A' | 'B';
  accent: string;
}> = [
  {
    key: 'kiMl',
    label: { ar: 'KI (0.200 M)', en: 'KI (0.200 M)' },
    options: [0, 10, 20],
    flask: 'A',
    accent: 'border-sky-200 bg-sky-50 text-sky-900',
  },
  {
    key: 's2o3Ml',
    label: { ar: 'Na₂S₂O₃ (0.0040 M)', en: 'Na₂S₂O₃ (0.0040 M)' },
    options: [0, 5],
    flask: 'A',
    accent: 'border-indigo-200 bg-indigo-50 text-indigo-900',
  },
  {
    key: 'starchMl',
    label: { ar: 'نشا (1%)', en: 'Starch (1%)' },
    options: [0, 2],
    flask: 'A',
    accent: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  {
    key: 'waterMl',
    label: { ar: 'ماء مقطّر H₂O', en: 'Distilled H₂O' },
    options: [0, 13, 23],
    flask: 'A',
    accent: 'border-cyan-200 bg-cyan-50 text-cyan-900',
  },
  {
    key: 's2o8Ml',
    label: { ar: 'Na₂S₂O₈ (0.100 M)', en: 'Na₂S₂O₈ (0.100 M)' },
    options: [0, 10, 20],
    flask: 'B',
    accent: 'border-violet-200 bg-violet-50 text-violet-900',
  },
];

export const IodineClockKineticsLab: React.FC<IodineClockKineticsLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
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
  const [mixed, setMixed] = useState(false);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stirPct, setStirPct] = useState(0);
  const [swirlingVisual, setSwirlingVisual] = useState(false);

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

  // Pointer drag state for Flask B pouring & Flask A circular swirling
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingFlaskB, setDraggingFlaskB] = useState(false);
  const [flaskBDragPos, setFlaskBDragPos] = useState<SvgCoordinatePoint | null>(null);
  const [flaskATiltDeg, setFlaskATiltDeg] = useState(0);
  const lastSwirlPosRef = useRef<SvgCoordinatePoint | null>(null);
  const reactionStartMsRef = useRef<number | null>(null);
  const stopwatchStartMsRef = useRef<number | null>(null);
  const reactionRafRef = useRef<number | null>(null);
  const bathRafRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hasCompletedRef = useRef(false);

  // Live reaction clock (tracks true elapsed time since pouring separately from stopwatch!)
  const [reactionClockSec, setReactionClockSec] = useState(0);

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
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3600);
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
      if (bathRafRef.current !== null) cancelAnimationFrame(bathRafRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      stopNarration();
    };
  }, []);

  // Reset bench cleanly when changing active run or scene
  const resetActiveRunBench = useCallback(
    (nextScene: KineticsSceneId, nextRun: KineticsRunId) => {
      if (reactionRafRef.current !== null) {
        cancelAnimationFrame(reactionRafRef.current);
        reactionRafRef.current = null;
      }
      setMixed(false);
      setStopwatchRunning(false);
      setElapsedSec(0);
      setReactionClockSec(0);
      setStirPct(0);
      setSwirlingVisual(false);
      setDraggingFlaskB(false);
      setFlaskBDragPos(null);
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
    []
  );

  const handleSelectScene = (nextScene: KineticsSceneId) => {
    labAudio.playClick();
    setScene(nextScene);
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
        const speed = thermInserted ? 5.2 : 3.2; // °C/s accelerated smoothly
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

  const activeRecipe = RUN_RECIPES[activeRunId];
  const currentTempC = scene === 'scene3' ? liquidTempC : 25.0;
  const flaskAVolMl =
    volumes.kiMl + volumes.s2o3Ml + volumes.starchMl + volumes.waterMl;
  const flaskBVolMl = volumes.s2o8Ml;
  const totalVolMl = computeTotalVolumeMl(volumes);

  const runPhysics = useMemo(
    () => computeRunPhysics(volumes, currentTempC, stirPct),
    [volumes, currentTempC, stirPct]
  );

  // Smooth optical snap transition: ~0.35s for starch flash, slower ~1.8s for pale amber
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

  const handleSetReagentVolume = (key: keyof KineticsFlaskVolumes, ml: number) => {
    if (mixed) return;
    labAudio.playClick();
    if (labMode === 'training') {
      const target = activeRecipe[key];
      if (ml !== target && ml !== 0) {
        showToast(
          'warning',
          `في وضع التدريب يُنصح بضبط ${key === 'waterMl' ? 'الماء' : key} على ${target} mL للحفاظ على V_total = 50.0 mL.`,
          `In Training Mode, set this reagent to ${target} mL to maintain V_total = 50.0 mL.`,
          true
        );
      }
    }
    setVolumes((prev) => ({ ...prev, [key]: ml }));
  };

  const handleFillRecipePreset = () => {
    if (mixed) return;
    labAudio.playClick();
    setVolumes({ ...activeRecipe });
    showToast(
      'info',
      `تمت تعبئة مقادير ${activeRecipe.label.ar} (V_total = 50.0 mL).`,
      `Dispensed exact ${activeRecipe.label.en} volumes (V_total = 50.0 mL).`
    );
  };

  const handlePourMix = () => {
    if (mixed) return;
    if (volumes.kiMl <= 0 || volumes.s2o8Ml <= 0) {
      showToast(
        'warning',
        'أضف محلول KI إلى الدورق A وNa₂S₂O₈ إلى الدورق B أولاً.',
        'Add KI to Flask A and Na₂S₂O₈ to Flask B before pouring.',
        false
      );
      return;
    }

    if (labMode === 'training') {
      if (volumes.s2o3Ml <= 0) {
        showToast(
          'warning',
          'وضع التدريب: لا تنسَ إضافة 5.0 mL من Na₂S₂O₃ لمنع الوميض الفوري.',
          'Training Mode: add 5.0 mL Na₂S₂O₃ to prevent an instant flash.',
          true
        );
        return;
      }
      if (volumes.starchMl <= 0) {
        showToast(
          'warning',
          'وضع التدريب: أضف 2.0 mL من كاشف النشا 1% لرؤية وميض أزرق-أسود حاد.',
          'Training Mode: add 2.0 mL 1% Starch for a sharp blue-black endpoint.',
          true
        );
        return;
      }
      if (Math.abs(totalVolMl - TARGET_TOTAL_VOLUME_ML) > 0.5) {
        showToast(
          'warning',
          `وضع التدريب: الحجم الكلي ${totalVolMl.toFixed(1)} mL ≠ 50.0 mL. عدّل حجم الماء المقطّر.`,
          `Training Mode: V_total is ${totalVolMl.toFixed(1)} mL ≠ 50.0 mL. Adjust distilled water.`,
          true
        );
        return;
      }
      if (scene === 'scene3' && Math.abs(liquidTempC - activeRecipe.targetTempC) > 0.8) {
        showToast(
          'warning',
          `وضع التدريب: ضع الدورقين في الحمام وانتظر حتى تصل الحرارة إلى ${activeRecipe.targetTempC.toFixed(1)} °C.`,
          `Training Mode: dock both flasks in the water bath until T reaches ${activeRecipe.targetTempC.toFixed(1)} °C.`,
          true
        );
        return;
      }
    }

    labAudio.playLiquidPour?.();
    const now = performance.now();
    reactionStartMsRef.current = now;
    setReactionClockSec(0);
    setMixed(true);

    // Log instant warning in Training Mode only
    if (runPhysics.instantFlashNoThiosulfate && labMode === 'training') {
      showToast(
        'warning',
        'وميض فوري بسبب غياب الثيوكبريتات Na₂S₂O₃!',
        'Instant blue-black flash due to missing Na₂S₂O₃!',
        true
      );
    } else if (labMode === 'training') {
      showToast(
        'info',
        'اضغط START على ساعة الإيقاف الآن وحرّك الدورق دائرياً ثم اضغط STOP عند الوميض.',
        'Tap START on the stopwatch immediately, swirl Flask A, then hit STOP on the flash!'
      );
    }
  };

  const handleStopwatchStartStop = () => {
    labAudio.playClick();
    if (!stopwatchRunning) {
      if (elapsedSec > 0 && !mixed) setElapsedSec(0);
      stopwatchStartMsRef.current = performance.now() - elapsedSec * 1000;
      setStopwatchRunning(true);
      return;
    }

    // Stopping the stopwatch -> record trial!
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
        `تم تسجيل ${activeRecipe.shortLabel}: ${finalElapsed.toFixed(2)} s (Rate = ${formatSciRate(recorded.measuredRateMps)} M/s).`,
        `Recorded ${activeRecipe.shortLabel}: ${finalElapsed.toFixed(2)} s (Rate = ${formatSciRate(recorded.measuredRateMps)} M/s).`
      );
    }
  };

  const handleStopwatchReset = () => {
    labAudio.playClick();
    setStopwatchRunning(false);
    setElapsedSec(0);
    stopwatchStartMsRef.current = null;
  };

  // Pointer drag handlers for swirling Flask A
  const handleFlaskAPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!mixed || !svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastSwirlPosRef.current = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setSwirlingVisual(true);
  };

  const handleFlaskAPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!swirlingVisual || !svgRef.current || !lastSwirlPosRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    const dx = pt.x - lastSwirlPosRef.current.x;
    const dy = pt.y - lastSwirlPosRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1.5) {
      setStirPct((prev) => Math.min(100, prev + dist * 0.45));
      setFlaskATiltDeg(Math.max(-9, Math.min(9, dx * 0.6)));
      lastSwirlPosRef.current = pt;
    }
  };

  const handleFlaskAPointerUp = () => {
    setSwirlingVisual(false);
    setFlaskATiltDeg(0);
    lastSwirlPosRef.current = null;
  };

  // Pointer drag handlers for Flask B -> Flask A pouring
  const handleFlaskBPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (mixed || !svgRef.current) return;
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
    // Drop over Flask A zone triggers pour
    const targetX = isPortrait
      ? scene === 'scene3'
        ? 110
        : 125
      : scene === 'scene3'
        ? 402
        : 162;
    const targetY = isPortrait
      ? scene === 'scene3'
        ? 295
        : 135
      : scene === 'scene3'
        ? 105
        : 132;
    if (Math.hypot(pt.x - targetX, pt.y - targetY) < 110) {
      handlePourMix();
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

  const bannerText = useMemo<LocalizedText>(() => {
    if (labMode === 'exam') {
      if (scene === 'scene1') {
        return {
          ar: 'المرحلة 1 (امتحان): حضّر مقادير التشغيل 1 (\u206650.0 mL\u2069)، اسكب الدورق B، ابدأ ساعة الإيقاف وتوقف عند الوميض.',
          en: 'Scene 1 (Exam): Prepare Run 1 (50.0 mL), mix Flask B into A, start stopwatch, and stop on the flash.',
        };
      }
      if (scene === 'scene2') {
        return {
          ar: 'المرحلة 2 (امتحان): نفّذ التشغيل 2 (\u20662× KI\u2069) والتشغيل 3 (\u20662× Na₂S₂O₈\u2069) مع الحفاظ على ثبات الحجم الكلي.',
          en: 'Scene 2 (Exam): Record Run 2 (2× KI) and Run 3 (2× Na₂S₂O₈) while keeping V_total constant.',
        };
      }
      if (scene === 'scene3') {
        return {
          ar: 'المرحلة 3 (امتحان): عاير حرارة الدورقين في الحمام المائي عند \u206635.0 °C\u2069 و\u206645.0 °C\u2069 وقِس زمني الوميض.',
          en: 'Scene 3 (Exam): Equilibrate flasks in the bath at 35.0 °C and 45.0 °C and record flash times.',
        };
      }
      return {
        ar: 'المرحلة 4 (امتحان): استنتج الرتبتين m وn واحسب \u2066k(25 °C)\u2069 و\u2066E_a\u2069 من منحنى أرينيوس ثم سلّم النتيجة.',
        en: 'Scene 4 (Exam): Determine orders m & n, calculate k(25 °C) and E_a from Arrhenius fit, and submit.',
      };
    }

    if (scene === 'scene1') {
      if (!mixed) {
        return {
          ar: '1) عبّئ الدورق A (\u206610 KI + 5 Na₂S₂O₃ + 2 Starch + 23 H₂O\u2069) والدورق B (\u206610 Na₂S₂O₈\u2069) ثم اسكب B في A.',
          en: '1) Fill Flask A (10 KI + 5 Na₂S₂O₃ + 2 Starch + 23 H₂O) and Flask B (10 Na₂S₂O₈), then pour B into A.',
        };
      }
      return {
        ar: '2) اضغط START، حرّك الدورق A دائرياً، واضغط STOP لحظة الوميض الأزرق-الأسود (\u2066~20.00 s\u2069).',
        en: '2) Tap START, swirl Flask A circularly, and hit STOP the instant it snaps blue-black (~20.00 s).',
      };
    }
    if (scene === 'scene2') {
      return {
        ar: `نفّذ ${RUN_RECIPES[scene2Run].label.ar} — اخفض الماء إلى \u206613.0 mL\u2069 للحفاظ على \u206650.0 mL\u2069 (وميض \u2066~10.00 s\u2069).`,
        en: `Run ${RUN_RECIPES[scene2Run].label.en} — lower H₂O to 13.0 mL so V_total stays 50.0 mL (~10.00 s flash).`,
      };
    }
    if (scene === 'scene3') {
      return {
        ar: `ثبّت الدورقين داخل الحمام المائي وانتظر بلوغ \u2066${activeRecipe.targetTempC.toFixed(1)} °C\u2069، ثم اسكب وقِس الزمن.`,
        en: `Dock both flasks in the bath until T reaches ${activeRecipe.targetTempC.toFixed(1)} °C, then mix and time the flash.`,
      };
    }
    return {
      ar: 'حدّد الرتبتين m وn وأدخل \u2066k(25 °C)\u2069 وطاقة التنشيط \u2066E_a (kJ/mol)\u2069 ثم اعتمد تقرير ضبط الجودة.',
      en: 'Select orders m & n, enter k(25 °C) and E_a (kJ/mol), then submit for QC Autopsy.',
    };
  }, [labMode, scene, scene2Run, mixed, activeRecipe.targetTempC]);

  const recordedCount = Object.keys(trials).length;
  const vbWidth = isPortrait ? 420 : 640;
  const vbHeight = isPortrait
    ? scene === 'scene3'
      ? 578
      : 410
    : scene === 'scene3'
      ? 368
      : 300;
  const benchLineY = isPortrait
    ? scene === 'scene3'
      ? 398
      : 226
    : scene === 'scene3'
      ? 198
      : 220;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="iodine-clock-kinetics-lab"
      data-lab-mode={labMode}
      className="min-h-screen flex flex-col bg-slate-50 text-slate-900"
    >
      {/* Top Studio Header Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label={isAr ? 'العودة إلى المكتبة' : 'Back to library'}
              className="h-9 px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {isRtl ? (
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isAr ? 'المكتبة' : 'Library'}</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Timer className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  {isAr
                    ? 'تفاعل ساعة اليود وحركية التفاعل الكيميائي'
                    : 'Iodine Clock Reaction & Chemical Kinetics'}
                </h1>
              </div>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                {isAr ? (
                  <>
                    الكيمياء التحليلية والعامة ·{' '}
                    <span dir="ltr" className="inline-block font-lab-mono">
                      Rate = k[I⁻]ᵐ[S₂O₈²⁻]ⁿ · Arrhenius Kinetics
                    </span>
                  </>
                ) : (
                  'Analytical & General Chemistry · Rate = k[I⁻]ᵐ[S₂O₈²⁻]ⁿ · Arrhenius Kinetics'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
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
              className="h-8 px-2 sm:px-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">LabPad</span>
            </button>
            <button
              type="button"
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              className="h-8 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-extrabold cursor-pointer"
            >
              {isAr ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? (isAr ? 'إلغاء كتم الصوت' : 'Unmute audio') : isAr ? 'كتم الصوت' : 'Mute audio'}
              className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            {onRequestTour && (
              <button
                type="button"
                onClick={onRequestTour}
                aria-label={isAr ? 'جولة إرشادية سريعة' : 'Quick guided tour'}
                className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              data-testid="kinetics-reset-btn"
              onClick={handleResetAll}
              aria-label={isAr ? 'إعادة ضبط المختبر' : 'Reset laboratory'}
              className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scene Stepper */}
        <div className="max-w-7xl mx-auto px-3 sm:px-5 pb-2 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            {SCENES.map((sc) => {
              const active = scene === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`kinetics-scene-tab-${sc.id}`}
                  onClick={() => handleSelectScene(sc.id)}
                  className={`h-8 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] font-black inline-flex items-center justify-center ${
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
          <span
            dir="ltr"
            data-testid="kinetics-progress-badge"
            className="font-lab-mono text-[11px] font-extrabold text-slate-600 shrink-0"
          >
            {recordedCount}/5 runs
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-3 space-y-3">
        {/* Contextual Guidance Banner */}
        <div
          className={`rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold flex items-center gap-2 ${
            labMode === 'exam'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-sky-200 bg-sky-50 text-sky-950'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="leading-snug">{bannerText[lang]}</span>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            data-testid="kinetics-toast"
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
              toast.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : toast.tone === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            {toast.message[lang]}
          </div>
        )}

        {/* SCENES 1–3: Interactive SVG Workbench + Reagent Strip */}
        {scene !== 'scene4' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* SVG Bench */}
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              {/* Sub-run tabs inside Scene 2 & Scene 3 */}
              {scene === 'scene2' && (
                <div className="px-3 py-2 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {(['run2', 'run3'] as const).map((rid) => (
                      <button
                        key={rid}
                        type="button"
                        data-testid={`kinetics-select-${rid}`}
                        onClick={() => {
                          setScene2Run(rid);
                          resetActiveRunBench('scene2', rid);
                        }}
                        className={`h-8 px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                          scene2Run === rid
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {rid === 'run2' ? 'Run 2 · 2× [I⁻]' : 'Run 3 · 2× [S₂O₈²⁻]'}
                        {trials[rid] ? ' ✓' : ''}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => resetActiveRunBench('scene2', scene2Run)}
                    className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    {isAr ? 'إعادة التشغيل' : 'Repeat Run'}
                  </button>
                </div>
              )}

              {scene === 'scene3' && (
                <div className="px-3 py-2 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {(['run4', 'run5'] as const).map((rid) => (
                      <button
                        key={rid}
                        type="button"
                        data-testid={`kinetics-select-${rid}`}
                        onClick={() => {
                          setScene3Run(rid);
                          resetActiveRunBench('scene3', rid);
                        }}
                        className={`h-8 px-3 rounded-lg text-xs font-extrabold cursor-pointer ${
                          scene3Run === rid
                            ? 'bg-orange-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {rid === 'run4' ? 'Run 4 · 35.0 °C' : 'Run 5 · 45.0 °C'}
                        {trials[rid] ? ' ✓' : ''}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => resetActiveRunBench('scene3', scene3Run)}
                    className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    {isAr ? 'إعادة التشغيل' : 'Repeat Run'}
                  </button>
                </div>
              )}

              <svg
                ref={svgRef}
                data-tour="kinetics-workbench-svg"
                viewBox={`0 0 ${vbWidth} ${vbHeight}`}
                className="w-full h-auto block select-none"
                style={{ touchAction: 'none', userSelect: 'none' }}
              >
                {/* Bench surface */}
                <rect x="0" y="0" width={vbWidth} height={vbHeight} fill="#F8FAFC" />
                <rect
                  x="0"
                  y={benchLineY}
                  width={vbWidth}
                  height={vbHeight - benchLineY}
                  fill="#E2E8F0"
                />
                <line
                  x1="0"
                  y1={benchLineY}
                  x2={vbWidth}
                  y2={benchLineY}
                  stroke="#CBD5E1"
                  strokeWidth="2"
                />

                {/* Scene 3 Water Bath */}
                {scene === 'scene3' && (
                  <>
                    <ThermostaticWaterBathSVG
                      x={isPortrait ? 20 : 18}
                      y={isPortrait ? 18 : 16}
                      scale={isPortrait ? 1.0 : 0.96}
                      lang={lang}
                      setpointC={bathSetpointC}
                      currentTempC={liquidTempC}
                      flaskADocked={flaskADocked}
                      flaskBDocked={flaskBDocked}
                      equilibrationPct={equilibrationPct}
                      onSelectSetpoint={(t) => setBathSetpointC(t)}
                      highlightWells={labMode === 'training' && (!flaskADocked || !flaskBDocked)}
                    />
                    <DigitalThermometerSVG
                      x={isPortrait ? 316 : 284}
                      y={isPortrait ? 78 : 78}
                      lang={lang}
                      temperatureC={liquidTempC}
                      trend={
                        liquidTempC < bathSetpointC - 0.1
                          ? 'up'
                          : liquidTempC > bathSetpointC + 0.1
                            ? 'down'
                            : 'flat'
                      }
                      highlight={labMode === 'training' && !thermInserted}
                    />
                  </>
                )}

                {/* Reaction Flask A (Primary clock vessel) */}
                <ReactionFlaskClockSVG
                  x={isPortrait ? (scene === 'scene3' ? 48 : 58) : scene === 'scene3' ? 344 : 102}
                  y={isPortrait ? (scene === 'scene3' ? 222 : 52) : scene === 'scene3' ? 36 : 58}
                  scale={isPortrait ? (scene === 'scene3' ? 1.05 : 1.12) : scene === 'scene3' ? 0.96 : 1.06}
                  lang={lang}
                  label={isAr ? 'الدورق A (ساعة اليود)' : 'Flask A (Clock)'}
                  volumeMl={mixed ? totalVolMl : flaskAVolMl}
                  colorTransition={colorTransition}
                  amberEndpoint={runPhysics.missingStarch}
                  swirling={swirlingVisual}
                  stirPct={stirPct}
                  tiltDeg={flaskATiltDeg}
                  highlight={labMode === 'training' && mixed && stirPct < 55}
                  showStirMeter={mixed}
                  onPointerDown={handleFlaskAPointerDown}
                  onPointerMove={handleFlaskAPointerMove}
                  onPointerUp={handleFlaskAPointerUp}
                  testId="kinetics-flask-a"
                />

                {/* Flask B (Persulfate Na2S2O8, draggable to pour into Flask A) */}
                {!mixed && (
                  <ReactionFlaskClockSVG
                    x={
                      draggingFlaskB && flaskBDragPos
                        ? flaskBDragPos.x - 58
                        : isPortrait
                          ? scene === 'scene3'
                            ? 244
                            : 236
                          : scene === 'scene3'
                            ? 494
                            : 264
                    }
                    y={
                      draggingFlaskB && flaskBDragPos
                        ? flaskBDragPos.y - 72
                        : isPortrait
                          ? scene === 'scene3'
                            ? 226
                            : 58
                          : scene === 'scene3'
                            ? 42
                            : 64
                    }
                    scale={isPortrait ? 1.0 : scene === 'scene3' ? 0.9 : 0.96}
                    lang={lang}
                    label={isAr ? 'الدورق B (Na₂S₂O₈)' : 'Flask B (S₂O₈²⁻)'}
                    volumeMl={flaskBVolMl}
                    maxVolumeMl={30}
                    colorTransition={0}
                    tiltDeg={draggingFlaskB ? -30 : 0}
                    baseTint="rgba(221,214,254,0.48)"
                    highlight={
                      labMode === 'training' &&
                      flaskBVolMl >= activeRecipe.s2o8Ml &&
                      flaskAVolMl >= activeRecipe.kiMl
                    }
                    onPointerDown={handleFlaskBPointerDown}
                    onPointerMove={handleFlaskBPointerMove}
                    onPointerUp={handleFlaskBPointerUp}
                    testId="kinetics-flask-b"
                  />
                )}

                {/* Digital Stopwatch */}
                <DigitalStopwatchSVG
                  x={isPortrait ? 136 : scene === 'scene3' ? 250 : 450}
                  y={isPortrait ? (scene === 'scene3' ? 412 : 242) : scene === 'scene3' ? 212 : 122}
                  scale={isPortrait ? 1.02 : scene === 'scene3' ? 0.96 : 1.06}
                  lang={lang}
                  elapsedSec={elapsedSec}
                  running={stopwatchRunning}
                  laps={laps}
                  highlightStart={labMode === 'training' && mixed && !stopwatchRunning && elapsedSec === 0}
                  highlightStop={labMode === 'training' && stopwatchRunning && colorTransition >= 0.85}
                  onStartStop={handleStopwatchStartStop}
                  onReset={handleStopwatchReset}
                />
              </svg>

              {/* Accessible Quick Action Bar beneath SVG */}
              <div className="px-3 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {scene === 'scene3' && !mixed && (
                    <>
                      <button
                        type="button"
                        data-testid="dock-flasks-btn"
                        onClick={() => {
                          labAudio.playClick();
                          setFlaskADocked(true);
                          setFlaskBDocked(true);
                        }}
                        className={`h-8 px-3 rounded-xl text-xs font-extrabold cursor-pointer ${
                          flaskADocked && flaskBDocked
                            ? 'bg-emerald-100 border border-emerald-300 text-emerald-900'
                            : 'bg-orange-600 text-white'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5 inline me-1" />
                        {flaskADocked && flaskBDocked
                          ? isAr
                            ? 'الدورقان في الحمام ✓'
                            : 'Flasks Docked ✓'
                          : isAr
                            ? 'ضع الدورقين بالحمام'
                            : 'Dock Both Flasks'}
                      </button>
                      <button
                        type="button"
                        data-testid="insert-therm-btn"
                        onClick={() => {
                          labAudio.playClick();
                          setThermInserted(true);
                        }}
                        className="h-8 px-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-extrabold cursor-pointer"
                      >
                        {thermInserted
                          ? isAr
                            ? 'الميزان الحراري ✓'
                            : 'Probe In ✓'
                          : isAr
                            ? 'أدخل الميزان الحراري'
                            : 'Insert Probe'}
                      </button>
                    </>
                  )}
                  {!mixed ? (
                    <button
                      type="button"
                      data-testid="kinetics-pour-btn"
                      onClick={handlePourMix}
                      className="h-9 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Droplets className="w-4 h-4" />
                      <span>
                        {isAr ? 'اسكب الدورق B في A' : 'Pour Flask B → A'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="kinetics-swirl-btn"
                      onClick={() => {
                        labAudio.playClick();
                        setSwirlingVisual(true);
                        setStirPct((p) => Math.min(100, p + 35));
                        window.setTimeout(() => setSwirlingVisual(false), 450);
                      }}
                      className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      {isAr ? `حرّك الدورق (${Math.round(stirPct)}%)` : `Swirl Flask (${Math.round(stirPct)}%)`}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[11px] font-lab-mono font-extrabold text-slate-700" dir="ltr">
                  <span
                    className={`px-2 py-1 rounded-lg border ${
                      Math.abs(totalVolMl - 50) <= 0.5
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-300 text-amber-900'
                    }`}
                  >
                    V_tot: {totalVolMl.toFixed(1)} mL
                  </span>
                  {scene === 'scene3' && (
                    <span className="px-2 py-1 rounded-lg bg-orange-50 border border-orange-200 text-orange-800">
                      T: {liquidTempC.toFixed(1)}°C
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right / Bottom Reagent Controls & Live Table */}
            <div className="lg:col-span-4 space-y-3">
              {scene !== 'scene3' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-extrabold text-slate-900">
                      {isAr ? 'مقادير المحاليل' : 'Reagent Dispensing'}
                    </h2>
                    {labMode === 'training' && (
                      <button
                        type="button"
                        data-testid="kinetics-preset-btn"
                        onClick={handleFillRecipePreset}
                        className="h-7 px-2.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[10.5px] font-extrabold cursor-pointer"
                      >
                        {isAr ? 'تعبئة الوصفة القياسية' : 'Auto-Fill Recipe'}
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {QUICK_ADD_REAGENTS.map((r) => (
                      <div key={r.key} className={`rounded-xl border p-2 ${r.accent}`}>
                        <div className="flex items-center justify-between text-[11px] font-extrabold mb-1.5">
                          <span dir="ltr">{r.label[lang]}</span>
                          <span className="font-lab-mono" dir="ltr">
                            {volumes[r.key].toFixed(1)} mL → {r.flask}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {r.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              disabled={mixed}
                              data-testid={`reagent-${r.key}-${opt}`}
                              onClick={() => handleSetReagentVolume(r.key, opt)}
                              className={`h-7 px-2.5 rounded-lg font-lab-mono text-[11px] font-extrabold cursor-pointer transition-colors disabled:opacity-50 ${
                                volumes[r.key] === opt
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100'
                              }`}
                            >
                              {opt} mL
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Compact Recorded Runs Strip */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {isAr ? 'جدول البيانات المسجّلة' : 'Recorded Kinetics Table'}
                  </h2>
                  <span className="font-lab-mono text-[10.5px] font-extrabold text-sky-700" dir="ltr">
                    {recordedCount}/5
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-bold">
                        <th className="py-1 text-start">Run</th>
                        <th className="py-1 text-end">T</th>
                        <th className="py-1 text-end">V_tot</th>
                        <th className="py-1 text-end">t (s)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-lab-mono" dir="ltr">
                      {(['run1', 'run2', 'run3', 'run4', 'run5'] as KineticsRunId[]).map((rid) => {
                        const tr = trials[rid];
                        return (
                          <tr key={rid} className={tr ? 'text-slate-900 font-bold' : 'text-slate-400'}>
                            <td className="py-1.5 text-start">{RUN_RECIPES[rid].shortLabel}</td>
                            <td className="py-1.5 text-end">{RUN_RECIPES[rid].targetTempC.toFixed(0)}°</td>
                            <td className="py-1.5 text-end">{tr ? `${tr.totalVolumeMl.toFixed(0)}` : '—'}</td>
                            <td className="py-1.5 text-end">{tr ? tr.recordedTimeSec.toFixed(2) : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {scene === 'scene1' && trials.run1 && (
                  <button
                    type="button"
                    onClick={() => handleSelectScene('scene2')}
                    className="w-full h-9 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isAr ? 'التالي: الرتب (2 و3) →' : 'Next: Orders (Runs 2–3) →'}
                  </button>
                )}
                {scene === 'scene2' && trials.run2 && trials.run3 && (
                  <button
                    type="button"
                    onClick={() => handleSelectScene('scene3')}
                    className="w-full h-9 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isAr ? 'التالي: الحمام الحراري →' : 'Next: Water Bath →'}
                  </button>
                )}
                {scene === 'scene3' && trials.run4 && trials.run5 && (
                  <button
                    type="button"
                    onClick={() => handleSelectScene('scene4')}
                    className="w-full h-9 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                  >
                    {isAr ? 'التالي: أرينيوس والتقييم →' : 'Next: Arrhenius & Submit →'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* SCENE 4: Arrhenius Plot, Submission & Post-Lab Autopsy */}
        {scene === 'scene4' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-7 space-y-3">
                <ArrheniusPlotSVG lang={lang} regression={regression} />

                {/* 5-run Summary Table */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 overflow-x-auto">
                  <h3 className="text-xs font-extrabold text-slate-900 mb-2">
                    {isAr ? 'ملخص التجارب الخمس وحسابات k(T)' : '5-Run Summary & Experimental k(T)'}
                  </h3>
                  <table className="w-full text-[11px]" dir="ltr">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-bold">
                        <th className="py-1.5 text-start">Run</th>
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
                            <td className="py-1.5 text-start">{RUN_RECIPES[rid].shortLabel}</td>
                            <td className="py-1.5 text-end">{tr ? tr.actualTempC.toFixed(1) : '—'}</td>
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

                {labMode === 'training' && (
                  <div className="rounded-xl border border-sky-200 bg-sky-50/80 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setFormulaOpen((v) => !v)}
                      className="w-full px-3 py-2 flex items-center justify-between text-xs font-extrabold text-sky-900 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Calculator className="w-3.5 h-3.5" />
                        {isAr ? 'مساعد المعادلات' : 'Formula Helper'}
                      </span>
                      {formulaOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {formulaOpen && (
                      <div className="px-3 pb-2.5 text-[11px] font-lab-mono text-slate-700 space-y-1" dir="ltr">
                        <div>Rate = Δ[S₂O₈²⁻] / t_flash</div>
                        <div>k(25°C) = Rate / ([I⁻][S₂O₈²⁻])</div>
                        <div>E_a (kJ/mol) = -slope × 8.314</div>
                        {regression.points.length >= 2 && (
                          <div className="text-sky-800 font-bold">
                            Auto fit E_a ≈ {regression.eaKjMol.toFixed(2)} kJ/mol
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                      {isAr ? 'الرتبة m في [I⁻]' : 'Order m in [I⁻]'}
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
                      {isAr ? 'الرتبة n في [S₂O₈²⁻]' : 'Order n in [S₂O₈²⁻]'}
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
                    {isAr ? 'ثابت السرعة k(25 °C) (M⁻¹s⁻¹)' : 'Rate Constant k(25 °C) (M⁻¹s⁻¹)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    data-testid="submit-k25-input"
                    value={k25InputStr}
                    onChange={(e) => setK25InputStr(e.target.value)}
                    placeholder="0.00000"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-lab-mono text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 mb-1">
                    {isAr ? 'طاقة التنشيط E_a (kJ/mol)' : 'Activation Energy E_a (kJ/mol)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    inputMode="decimal"
                    data-testid="submit-ea-input"
                    value={eaInputStr}
                    onChange={(e) => setEaInputStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white font-lab-mono text-sm font-bold"
                  />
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
                    <div className="text-[10px] font-bold text-slate-500">SCORE</div>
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
                    ar: 'حققت الرتب الصحيحة (m=1, n=1) وقيم k(25 °C) وE_a ضمن هامش ضبط الجودة ±6.0%.',
                    en: 'Verified exact orders (m=1, n=1) and accurate k(25 °C) & E_a within ±6.0% QC limits.',
                  }}
                />
              </section>
            )}
          </div>
        )}

        {/* Reality Bridge */}
        <KineticsRealityBridgeCard lang={lang} mode={mode} submitted={submitted} />
      </main>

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

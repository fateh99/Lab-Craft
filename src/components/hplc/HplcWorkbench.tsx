import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Activity, FlaskConical, Scale } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import {
  FirstPersonHplcState,
  HplcColumnId,
  HplcEvaluationResult,
  advanceFilterPaperFold,
  createInitialFirstPersonHplcState,
  dispenseSyringeIntoVial,
  drawFiltrateIntoSyringe,
  evaluateFirstPersonHplc,
  getHplcColumnSpec,
  placeConeInFunnel,
  pourFlaskIntoFunnel,
  pourPowderGrainOntoFoil,
  pourSolventIntoFlask,
  scoopPowderWithSpatula,
  selectHplcColumn,
  toHplcWorkflowLog,
  transferFoilToFlask,
} from '../../engine/hplcBenchEngine';
import {
  HplcFaultCode,
  generateChromatogramSeries,
} from '../../engine/hplcEngine';
import { getUnlockedTheoryNotes } from '../../engine/lab3dEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import {
  HplcStudioSceneId,
  computeHplcAccuracyScore,
  resolveHplcStudioBackAction,
} from '../../engine/studioScoring';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { StudioTopBar } from '../studio/StudioTopBar';
import { StudioLabPadFab } from '../studio/StudioLabPadFab';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { ChromatogramCanvas } from './ChromatogramCanvas';
import { HplcLabPadModal, HplcLabPadTab } from './HplcLabPadModal';
import { HplcBalanceScene } from './HplcBalanceScene';
import { HplcPrepFiltrationScene } from './HplcPrepFiltrationScene';
import { HplcInstrumentScene } from './HplcInstrumentScene';

interface HplcWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

const SCENE_ORDER: HplcStudioSceneId[] = ['balance', 'prep', 'hplc'];

export function HplcWorkbench({
  muted,
  onToggleMute,
  onExit,
}: HplcWorkbenchProps) {
  const { lang, t } = useI18n();
  const diagnostics = useLabDiagnosticsOptional();
  const { logMistakeByCode, markStepDone } = useLabToastAndDiagnostics();
  const resolvedLabId = diagnostics?.labId ?? 'chem-hplc-paracetamol-assay';
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  // Core HPLC physical simulation state
  const [bench, setBench] = useState<FirstPersonHplcState>(() =>
    createInitialFirstPersonHplcState()
  );

  // Unified 3 Single-Hero Tactile Scenes + Scene 4 Blurred Result Overlay
  const [activeScene, setActiveScene] = useState<HplcStudioSceneId>('balance');
  const [prepSubStage, setPrepSubStage] = useState<'dilution' | 'filtration'>(
    'dilution'
  );

  // Corner LabPad modal & unread theory badge
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [labPadTab, setLabPadTab] = useState<HplcLabPadTab>('mission');
  const [seenNotesCount, setSeenNotesCount] = useState(1);

  // Live HPLC analysis & chromatogram state
  const [runStatus, setRunStatus] = useState<
    'idle' | 'running' | 'complete' | 'alarm_overpressure'
  >('idle');
  const [chromProgress, setChromProgress] = useState(0);
  const [livePressureBar, setLivePressureBar] = useState(0);
  const [evaluation, setEvaluation] = useState<HplcEvaluationResult | null>(
    null
  );
  const [showReportSheet, setShowReportSheet] = useState(false);

  const benchRef = useRef(bench);
  benchRef.current = bench;

  const navStateRef = useRef({
    showReportSheet,
    labPadOpen,
    activeScene,
  });
  navStateRef.current = {
    showReportSheet,
    labPadOpen,
    activeScene,
  };

  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const isMountedRef = useRef(true);
  const bathRafRef = useRef<number | null>(null);
  const runRafRef = useRef<number | null>(null);
  const reportTimeoutRef = useRef<number | null>(null);

  const stopActiveAnimations = useCallback(() => {
    if (bathRafRef.current !== null) {
      cancelAnimationFrame(bathRafRef.current);
      bathRafRef.current = null;
    }
    if (runRafRef.current !== null) {
      cancelAnimationFrame(runRafRef.current);
      runRafRef.current = null;
    }
    if (reportTimeoutRef.current !== null) {
      window.clearTimeout(reportTimeoutRef.current);
      reportTimeoutRef.current = null;
    }
    labAudio.stopAllLoops();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopActiveAnimations();
    };
  }, [stopActiveAnimations]);

  // ================= HISTORY API BACK-GESTURE STACK =================
  useEffect(() => {
    const cur = window.history.state;
    if (!isLabCraftHistoryState(cur)) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
      window.history.pushState(
        createHistoryState(1, 'hplc_station', { station: 'weighing' }),
        ''
      );
    } else if (cur.depth === 0) {
      window.history.pushState(
        createHistoryState(1, 'hplc_station', { station: 'weighing' }),
        ''
      );
    }

    const handlePopState = () => {
      const action = resolveHplcStudioBackAction(navStateRef.current);
      switch (action.type) {
        case 'close_report':
          setShowReportSheet(false);
          break;
        case 'close_labpad':
          setLabPadOpen(false);
          break;
        case 'prev_scene':
          labAudio.playClick();
          setActiveScene(action.target);
          break;
        case 'exit_to_dashboard':
          labAudio.playClick();
          onExitRef.current();
          break;
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const triggerUnifiedBack = useCallback(() => {
    const action = resolveHplcStudioBackAction(navStateRef.current);
    switch (action.type) {
      case 'close_report':
        setShowReportSheet(false);
        break;
      case 'close_labpad':
        setLabPadOpen(false);
        break;
      case 'prev_scene':
        setActiveScene(action.target);
        break;
      case 'exit_to_dashboard':
        onExitRef.current();
        break;
    }
    const cur = window.history.state;
    if (isLabCraftHistoryState(cur) && cur.depth > 0) {
      window.history.replaceState(
        createHistoryState(Math.max(0, cur.depth - 1), cur.depth <= 1 ? 'dashboard' : 'hplc_overview'),
        ''
      );
    }
  }, []);

  const pushOverlayHistory = useCallback((overlay: string) => {
    const cur = window.history.state;
    const baseDepth = isLabCraftHistoryState(cur) ? cur.depth : 1;
    window.history.pushState(
      createHistoryState(baseDepth + 1, 'hplc_overlay', { overlay }),
      ''
    );
  }, []);

  const goToScene = useCallback((target: HplcStudioSceneId) => {
    const prev = navStateRef.current.activeScene;
    if (target === prev) return;
    const prevIdx = SCENE_ORDER.indexOf(prev);
    const nextIdx = SCENE_ORDER.indexOf(target);
    const cur = window.history.state;
    const curDepth = isLabCraftHistoryState(cur) ? cur.depth : 1;

    if (nextIdx > prevIdx) {
      window.history.pushState(
        createHistoryState(curDepth + 1, 'hplc_station', {
          station:
            target === 'balance'
              ? 'weighing'
              : target === 'prep'
                ? 'prep'
                : 'hplc',
        }),
        ''
      );
    }
    setActiveScene(target);
  }, []);

  const unlockedNotes = useMemo(() => getUnlockedTheoryNotes(bench), [bench]);
  const hasUnreadLabPadNote = unlockedNotes.length > seenNotesCount;

  const openLabPad = (tab?: HplcLabPadTab) => {
    if (tab) setLabPadTab(tab);
    setSeenNotesCount(unlockedNotes.length);
    if (!labPadOpen) {
      pushOverlayHistory('labpad');
      setLabPadOpen(true);
    }
  };

  // ================= PHYSICAL SIMULATION HANDLERS =================
  const handleTare = useCallback(() => {
    if (benchRef.current.foilTransferredToFlask) return;
    setBench((prev) => ({ ...prev, balanceTared: true }));
  }, []);

  const handleOpenCap = useCallback(() => {
    setBench((prev) => ({ ...prev, bottleCapOpen: true }));
  }, []);

  const handleScoopPowder = useCallback(() => {
    setBench((prev) => scoopPowderWithSpatula(prev));
  }, []);

  const handlePourGrain = useCallback((amountMg: number) => {
    setBench((prev) => pourPowderGrainOntoFoil(prev, amountMg));
  }, []);

  const handleClearFoil = useCallback(() => {
    setBench((prev) => ({ ...prev, foilPowderMg: 0 }));
  }, []);

  const handleTransferFoilToFlask = useCallback(() => {
    setBench((prev) => transferFoilToFlask(prev));
    setPrepSubStage('dilution');
    goToScene('prep');
  }, [goToScene]);

  const handlePourSolvent = useCallback((amountMl: number) => {
    setBench((prev) => {
      if (prev.flaskSolventMl >= 100) return prev;
      const next = pourSolventIntoFlask(prev, amountMl);
      if (next.flaskSolventMl >= 100 && !prev.solventEduShown) {
        return { ...next, solventEduShown: true };
      }
      return next;
    });
  }, []);

  const handlePlaceFlaskInBath = useCallback(() => {
    setBench((prev) => ({ ...prev, flaskInBath: true }));
  }, []);

  const handleFlipBathSwitch = useCallback(() => {
    const cur = benchRef.current;
    if (!cur.flaskInBath || cur.bathSwitchOn || cur.sonicated) return;
    if (bathRafRef.current !== null) {
      cancelAnimationFrame(bathRafRef.current);
      bathRafRef.current = null;
    }
    setBench((prev) => ({ ...prev, bathSwitchOn: true, sonicateProgress: 0 }));
    labAudio.playUltrasonicHum(2.4);

    const startedAt = performance.now();
    const durationMs = 2300;
    let lastEmit = 0;

    const tick = (now: number) => {
      if (!isMountedRef.current) return;
      const pct = Math.min(
        100,
        Math.round(((now - startedAt) / durationMs) * 100)
      );
      if (now - lastEmit >= 45 || pct >= 100) {
        lastEmit = now;
        setBench((prev) => ({ ...prev, sonicateProgress: pct }));
      }
      if (pct < 100) {
        bathRafRef.current = requestAnimationFrame(tick);
      } else {
        bathRafRef.current = null;
        setBench((prev) => ({
          ...prev,
          flaskInBath: false,
          bathSwitchOn: false,
          sonicateProgress: 100,
          sonicated: true,
        }));
        labAudio.playQuizChime(true);
      }
    };
    bathRafRef.current = requestAnimationFrame(tick);
  }, []);

  const handleAdvanceFilterFold = useCallback(() => {
    setBench((prev) => advanceFilterPaperFold(prev));
  }, []);

  const handlePlaceConeInFunnel = useCallback(() => {
    setBench((prev) => placeConeInFunnel(prev));
  }, []);

  const handlePourFlaskIntoFunnel = useCallback((amountPct: number) => {
    setBench((prev) => pourFlaskIntoFunnel(prev, amountPct));
  }, []);

  const handleDrawSyringe = useCallback((pct: number) => {
    setBench((prev) => drawFiltrateIntoSyringe(prev, pct));
  }, []);

  const handleAttachFilter045 = useCallback(() => {
    setBench((prev) => ({ ...prev, syringeFilterAttached: true }));
  }, []);

  const handleDispenseToVial = useCallback((pct: number) => {
    setBench((prev) => {
      const next = dispenseSyringeIntoVial(prev, pct);
      if (next.vialFilteredWith045 && !prev.filterEduShown) {
        return { ...next, filterEduShown: true };
      }
      return next;
    });
  }, []);

  const handleSelectColumn = useCallback(
    (columnId: HplcColumnId) => {
      if (runStatus === 'running') return;
      setBench((prev) => selectHplcColumn(prev, columnId));
      // Clear stale run readout when changing columns so the next injection reflects the new column
      if (runStatus !== 'idle' || evaluation) {
        setRunStatus('idle');
        setChromProgress(0);
        setLivePressureBar(0);
        setEvaluation(null);
        setShowReportSheet(false);
      }
    },
    [runStatus, evaluation]
  );

  const handleLoadVial = useCallback(() => {
    setBench((prev) => ({ ...prev, vialLoadedInHplc: true }));
  }, []);

  const handlePressRun = useCallback(() => {
    if (!benchRef.current.vialLoadedInHplc || runStatus === 'running') return;
    if (runRafRef.current !== null) {
      cancelAnimationFrame(runRafRef.current);
      runRafRef.current = null;
    }
    if (reportTimeoutRef.current !== null) {
      window.clearTimeout(reportTimeoutRef.current);
      reportTimeoutRef.current = null;
    }

    const activeSpec = getHplcColumnSpec(benchRef.current.selectedColumn);
    const result = evaluateFirstPersonHplc(benchRef.current, { isExamMode });
    setEvaluation(result);
    if (result.overpressureTriggered) {
      logMistakeByCode?.('unfiltered-hplc-sample');
    }
    if (result.faults.includes('column_mismatch')) {
      logMistakeByCode?.('hplc-column-mismatch', {
        severity: 'major',
        stepNumber: 3,
        whatWentWrong: {
          ar: `تم الحقن باستخدام عمود \u2066${activeSpec.id} (${activeSpec.mode})\u2069 غير المتوافق مع معايرة \u2066Paracetamol\u2069 المائية.`,
          en: `Injected using ${activeSpec.id} (${activeSpec.mode}), which is mismatched for the aqueous Paracetamol assay.`,
        },
        whyThisHappened: {
          ar: 'الطور الثابت المختار يضعف استبقاء الدواء ويعرّض القمة للتوسع أو تغيّر زمن الاستبقاء خارج مواصفات \u2066RP-HPLC\u2069.',
          en: 'The selected stationary phase provides poor retention chemistry for this aqueous assay, broadening peaks and shifting tR.',
        },
        whatIsCorrect: {
          ar: 'اختر عمود طور معكوس \u2066RP-HPLC\u2069 مثل \u2066C18\u2069 (الخيار الأمثل) أو \u2066C8\u2069 / \u2066PFP\u2069 ضمن حد الضغط المسموح.',
          en: 'Select an RP-HPLC column such as C18 (optimal) or C8/PFP within the column pressure limit.',
        },
      });
    }
    if (result.faults.includes('incomplete_dissolution')) {
      logMistakeByCode?.('incomplete-sonication', {
        severity: 'major',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'تم تحضير العينة دون إتمام الذوبان بالموجات فوق الصوتية (Sonication).',
          en: 'Sample solution was processed without complete ultrasonic bath dissolution.',
        },
        whyThisHappened: {
          ar: 'عدم استكمال التفكيك فوق الصوتي يترك جزءاً من المادة الفعالة غير ذائب فيخفض نسبة المعايرة (% Assay).',
          en: 'Incomplete sonication leaves active API undissolved, yielding falsely low peak area and % Assay.',
        },
        whatIsCorrect: {
          ar: 'ضع الدورق الحجمي في حمام الموجات فوق الصوتية وشغّله حتى 100% قبل الترشيح عبر 0.45 µm.',
          en: 'Place the volumetric flask in the ultrasonic bath and run to 100% prior to 0.45 µm filtration.',
        },
      });
    }
    if (
      !benchRef.current.balanceTared ||
      result.faults.includes('oos_over_weighed') ||
      result.faults.includes('oos_under_weighed')
    ) {
      logMistakeByCode?.('unzeroed-balance-or-wrong-weight');
    }
    setRunStatus('running');
    setChromProgress(0);
    setShowReportSheet(false);

    const startedAt = performance.now();
    // Slower sample travel so Autosampler -> Tubing -> Column -> Detector stages are clear on mobile
    const totalDurationMs = result.overpressureTriggered ? 3800 : 6400;
    let lastPulse = 0;
    let lastEmit = 0;

    const step = (now: number) => {
      if (!isMountedRef.current) return;
      const elapsed = Math.max(0, now - startedAt);
      const pct = Math.min(1, elapsed / totalDurationMs);

      if (now - lastEmit >= 40 || pct >= 1) {
        lastEmit = now;
        setChromProgress(pct);
        if (result.overpressureTriggered) {
          const rampStart = activeSpec.nominalPressureBar;
          const rampTarget = result.peakPressureBar;
          const pressureCurve = pct < 0.48
            ? Math.round((pct / 0.48) * rampStart)
            : Math.round(
                rampStart + ((pct - 0.48) / 0.52) * (rampTarget - rampStart)
              );
          setLivePressureBar(pressureCurve);
        } else {
          const targetP = activeSpec.nominalPressureBar;
          const pressureVal =
            pct < 0.25
              ? Math.round((pct / 0.25) * targetP)
              : Math.round(targetP + Math.sin(pct * Math.PI * 3) * 3);
          setLivePressureBar(pressureVal);
        }
      }

      if (now - lastPulse > 560 && pct < 0.94) {
        lastPulse = now;
        labAudio.playHplcPumpPulse();
      }

      if (pct < 1) {
        runRafRef.current = requestAnimationFrame(step);
      } else if (result.overpressureTriggered) {
        runRafRef.current = null;
        setRunStatus('alarm_overpressure');
        setLivePressureBar(result.peakPressureBar);
        labAudio.playOverpressureAlarm();
        reportTimeoutRef.current = window.setTimeout(() => {
          reportTimeoutRef.current = null;
          if (!isMountedRef.current) return;
          pushOverlayHistory('report_sheet');
          setShowReportSheet(true);
        }, 420);
      } else {
        runRafRef.current = null;
        setRunStatus('complete');
        setLivePressureBar(result.peakPressureBar);
        pushOverlayHistory('report_sheet');
        setShowReportSheet(true);
        if (result.passed) {
          labAudio.playSuccessFanfare();
          void narrateCue('verdict_hplc_pass', lang);
          try {
            confetti({
              particleCount: 75,
              spread: 64,
              origin: { y: 0.6 },
            });
          } catch {
            // Non-fatal in headless environments
          }
        } else {
          labAudio.playFailureTone();
          void narrateCue('verdict_hplc_fail', lang);
        }
      }
    };

    runRafRef.current = requestAnimationFrame(step);
  }, [lang, runStatus, isExamMode, pushOverlayHistory, logMistakeByCode]);

  const handleReset = useCallback(() => {
    stopNarration();
    stopActiveAnimations();
    diagnostics?.resetDiagnostics();
    setBench(createInitialFirstPersonHplcState());
    setRunStatus('idle');
    setChromProgress(0);
    setLivePressureBar(0);
    setEvaluation(null);
    setShowReportSheet(false);
    setLabPadOpen(false);
    setSeenNotesCount(1);
    setPrepSubStage('dilution');
    setActiveScene('balance');
    window.history.replaceState(
      createHistoryState(1, 'hplc_station', { station: 'weighing' }),
      ''
    );
  }, [stopActiveAnimations, diagnostics]);

  useEffect(() => {
    if (
      (bench.flaskPowderMg > 0 || bench.foilTransferredToFlask) &&
      bench.flaskSolventMl >= 100
    ) {
      markStepDone?.('weigh-and-dilute');
    }
    if (bench.vialFilteredWith045 && bench.vialVolumePct >= 100) {
      markStepDone?.('filter-sample-vial');
    }
    if (evaluation) {
      markStepDone?.('inject-and-calculate');
    }
  }, [
    bench.flaskPowderMg,
    bench.foilTransferredToFlask,
    bench.flaskSolventMl,
    bench.vialFilteredWith045,
    bench.vialVolumePct,
    evaluation,
    markStepDone,
  ]);

  const liveSeries = useMemo(() => {
    if (evaluation) return evaluation.chromatogram;
    return generateChromatogramSeries(toHplcWorkflowLog(bench), 160);
  }, [evaluation, bench]);

  // Dynamic single-line objective pill matching the active scene
  const currentGoalText = useMemo(() => {
    if (activeScene === 'balance') return t('hplcStudio.goalBalance');
    if (activeScene === 'prep') {
      return prepSubStage === 'dilution'
        ? t('hplcStudio.goalPrepDilute')
        : t('hplcStudio.goalPrepFilter');
    }
    return t('hplcStudio.goalHplc');
  }, [activeScene, prepSubStage, t]);

  const currentGoalIcon =
    activeScene === 'balance' ? (
      <Scale className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
    ) : activeScene === 'prep' ? (
      <FlaskConical
        className="w-3.5 h-3.5 text-sky-400 shrink-0"
        aria-hidden="true"
      />
    ) : (
      <Activity
        className="w-3.5 h-3.5 text-sky-400 shrink-0"
        aria-hidden="true"
      />
    );

  // Unified Target vs. Yours + Accuracy % payload for Scene 4 Result Overlay
  const studioReport = useMemo(() => {
    if (!evaluation) return null;
    const metrics = computeHplcAccuracyScore(bench, evaluation);

    const rows: StudioComparisonRow[] = [
      {
        id: 'mass',
        parameter: t('hplcStudio.rowSampleMass'),
        target: t('hplcStudio.targetMass'),
        yours: `${metrics.recordedMassMg.toFixed(1)} mg`,
        inSpec: metrics.massInSpec,
      },
      {
        id: 'sonication',
        parameter: t('hplcStudio.rowSonication'),
        target: t('hplcStudio.targetSonication'),
        yours: metrics.sonicatedInSpec
          ? t('hplcStudio.statusSonicated')
          : t('hplcStudio.statusSkipped'),
        inSpec: metrics.sonicatedInSpec,
        monoValues: false,
      },
      {
        id: 'filter045',
        parameter: t('hplcStudio.rowFilter045'),
        target: t('hplcStudio.targetFilter'),
        yours: metrics.filteredInSpec
          ? t('hplcStudio.statusFiltered')
          : t('hplcStudio.statusUnfiltered'),
        inSpec: metrics.filteredInSpec,
        monoValues: false,
      },
      {
        id: 'column',
        parameter: lang === 'ar' ? 'العمود الكروماتوغرافي' : 'Column Chemistry',
        target: 'RP-HPLC (C18 / C8)',
        yours: `${evaluation.columnId} (${getHplcColumnSpec(evaluation.columnId).mode})`,
        inSpec: metrics.columnInSpec,
      },
      {
        id: 'pressure',
        parameter: lang === 'ar' ? 'ضغط العمود (السلامة)' : 'Column Pressure (Safety)',
        target: `≤ ${evaluation.columnMaxPressureBar} bar`,
        yours: `${evaluation.peakPressureBar} bar`,
        inSpec:
          !evaluation.overpressureTriggered &&
          evaluation.peakPressureBar <= evaluation.columnMaxPressureBar,
      },
      {
        id: 'potency',
        parameter: t('hplcStudio.rowPotency'),
        target: t('hplcStudio.targetPotency'),
        yours: evaluation.overpressureTriggered
          ? lang === 'ar'
            ? 'غير متاح (أُلغي الحقن)'
            : 'N/A (aborted)'
          : `${evaluation.assayPercent.toFixed(1)}%`,
        inSpec: metrics.potencyInSpec,
        monoValues: !evaluation.overpressureTriggered,
      },
    ];

    const faultMap = (code: HplcFaultCode): StudioDiagnosisItem => {
      switch (code) {
        case 'overpressure_unfiltered':
          return {
            id: code,
            severity: 'error',
            title: t('hplc.faultOverpressureTitle'),
            body: t('hplc.faultOverpressureExplain'),
          };
        case 'column_mismatch':
          return {
            id: code,
            severity: 'error',
            title:
              lang === 'ar'
                ? 'عمود غير متوافق مع الطريقة'
                : 'Column Chemistry Mismatch',
            body:
              lang === 'ar'
                ? `تم استخدام \u2066${evaluation.columnId}\u2069 في مقايسة مائية للباراسيتامول؛ يُوصى باستخدام عمود \u2066RP-HPLC (C18 / C8)\u2069 مع الالتزام بحد الضغط \u2066${evaluation.columnMaxPressureBar} bar\u2069.`
                : `${evaluation.columnId} is unsuitable for this aqueous Paracetamol assay. Select an RP-HPLC column (C18 or C8) within its ${evaluation.columnMaxPressureBar} bar limit.`,
          };
        case 'incomplete_dissolution':
          return {
            id: code,
            severity: 'warning',
            title: t('hplc.faultSonicateTitle'),
            body: t('hplc.faultSonicateExplain'),
          };
        case 'oos_over_weighed':
          return {
            id: code,
            severity: 'error',
            title: t('hplc.faultOverWeighTitle'),
            body: t('hplc.faultOverWeighExplain', {
              smpMg: metrics.recordedMassMg.toFixed(1),
            }),
          };
        case 'oos_under_weighed':
        default:
          return {
            id: code,
            severity: 'error',
            title: t('hplc.faultUnderWeighTitle'),
            body: t('hplc.faultUnderWeighExplain', {
              smpMg: metrics.recordedMassMg.toFixed(1),
            }),
          };
      }
    };

    const diagnoses: StudioDiagnosisItem[] = evaluation.passed
      ? [
          {
            id: 'pass',
            severity: 'success',
            body: t('hplc.debriefSuccess'),
          },
        ]
      : evaluation.faults.map(faultMap);

    return { metrics, rows, diagnoses };
  }, [bench, evaluation, lang, t]);

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    const isAr = lang === 'ar';
    if (showReportSheet || labPadOpen) return null;

    if (activeScene === 'balance') {
      if (!bench.balanceTared) {
        return {
          stepKey: 'hplc-tare',
          fromSelector: '[data-testid="balance-tare-key"]',
          actionType: 'tap',
          label: isAr ? 'صفّر الميزان' : 'Tare balance',
        };
      }
      if (!bench.bottleCapOpen) {
        return {
          stepKey: 'hplc-cap',
          fromSelector: '[data-testid="hplc-bottle-cap"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Open cap',
        };
      }
      if (
        bench.foilPowderMg < 45 &&
        bench.spatulaPowderMg <= 0 &&
        !bench.foilTransferredToFlask
      ) {
        return {
          stepKey: 'hplc-scoop',
          fromSelector: '[data-testid="hplc-spatula-tool"]',
          toSelector: '[data-testid="hplc-bottle-zone"]',
          actionType: 'drag',
          label: isAr ? 'اغرف العينة' : 'Scoop sample',
        };
      }
      if (bench.spatulaPowderMg > 0 && !bench.foilTransferredToFlask) {
        return {
          stepKey: 'hplc-pour-grain',
          fromSelector: '[data-testid="hplc-spatula-tool"]',
          toSelector: '[data-testid="hplc-balance-pan"]',
          actionType: 'drag',
          label: isAr ? 'اسكب هنا' : 'Pour here',
        };
      }
      if (bench.foilPowderMg >= 45 && !bench.foilTransferredToFlask) {
        return {
          stepKey: 'hplc-foil-transfer',
          fromSelector: '[data-testid="hplc-foil-boat"]',
          toSelector: '[data-testid="hplc-transfer-flask-target"]',
          actionType: 'drag',
          label: isAr ? 'انقل للدورق' : 'To flask',
        };
      }
      return {
        stepKey: 'hplc-goto-prep',
        fromSelector: '[data-testid="hplc-step-prep"]',
        actionType: 'tap',
        label: isAr ? 'التالي: التحضير' : 'Next: Prep',
      };
    }

    if (activeScene === 'prep') {
      if (prepSubStage === 'dilution') {
        if (bench.flaskSolventMl < 99) {
          return {
            stepKey: 'hplc-pour-solvent',
            fromSelector: '[data-testid="hplc-solvent-bottle"]',
            toSelector: '[data-testid="hplc-volumetric-flask"]',
            actionType: 'drag',
            label: isAr ? 'اسكب المذيب' : 'Pour diluent',
          };
        }
        if (!bench.flaskInBath) {
          return {
            stepKey: 'hplc-to-bath',
            fromSelector: '[data-testid="hplc-volumetric-flask"]',
            toSelector: '[data-testid="hplc-ultrasonic-bath"]',
            actionType: 'drag',
            label: isAr ? 'ضع في الحمّام' : 'Into bath',
          };
        }
        if (!bench.bathSwitchOn && !bench.sonicated) {
          return {
            stepKey: 'hplc-bath-switch',
            fromSelector: '[data-testid="bath-power-switch"]',
            actionType: 'tap',
            label: isAr ? 'شغّل الموجات' : 'Start bath',
          };
        }
        if (bench.sonicated) {
          return {
            stepKey: 'hplc-goto-filtration',
            fromSelector: '[data-testid="proceed-to-filtration-btn"]',
            actionType: 'tap',
            label: isAr ? 'التالي: الترشيح' : 'Next: Filter',
          };
        }
        return null;
      }

      if (bench.filterFoldStage < 2) {
        return {
          stepKey: 'hplc-fold-filter',
          fromSelector: '[data-testid="inline-filter-paper-swipe"]',
          actionType: 'tap',
          label: isAr ? 'اطوِ الورقة' : 'Fold paper',
        };
      }
      if (!bench.conePlacedInFunnel) {
        return {
          stepKey: 'hplc-cone-funnel',
          fromSelector: '[data-testid="inline-folded-cone"]',
          toSelector: '[data-testid="inline-funnel-target"]',
          actionType: 'drag',
          label: isAr ? 'ضع في القمع' : 'Drop in funnel',
        };
      }
      if (bench.beakerFiltratePct < 50) {
        return {
          stepKey: 'hplc-pour-funnel',
          fromSelector: '[data-testid="pour-flask-funnel-btn"]',
          toSelector: '[data-testid="inline-funnel-target"]',
          actionType: 'drag',
          label: isAr ? 'رشّح هنا' : 'Pour here',
        };
      }
      if (bench.syringeVolumePct < 50) {
        return {
          stepKey: 'hplc-draw-syringe',
          fromSelector: '[data-testid="inline-syringe-plunger"]',
          toSelector: '[data-testid="inline-syringe-barrel"]',
          actionType: 'drag',
          label: isAr ? 'اسحب الرشيح' : 'Draw filtrate',
        };
      }
      if (!bench.syringeFilterAttached) {
        return {
          stepKey: 'hplc-attach-045',
          fromSelector: '[data-testid="inline-filter-045-disc"]',
          toSelector: '[data-testid="inline-syringe-tip"]',
          actionType: 'drag',
          label: isAr ? 'ركّب 0.45 µm' : 'Attach 0.45 µm',
        };
      }
      if (bench.vialVolumePct < 100) {
        return {
          stepKey: 'hplc-fill-vial',
          fromSelector: '[data-testid="inline-syringe-barrel"]',
          toSelector: '[data-testid="inline-hplc-vial"]',
          actionType: 'drag',
          label: isAr ? 'املأ القارورة' : 'Fill vial',
        };
      }
      return {
        stepKey: 'hplc-goto-inject',
        fromSelector: '[data-testid="hplc-step-hplc"]',
        actionType: 'tap',
        label: isAr ? 'التالي: الحقن' : 'Next: Inject',
      };
    }

    if (!bench.vialLoadedInHplc) {
      return {
        stepKey: 'hplc-load-vial',
        fromSelector: '[data-testid="hplc-vial-draggable"]',
        toSelector: '[data-testid="hplc-autosampler-slot"]',
        actionType: 'drag',
        label: isAr ? 'حمّل العينة' : 'Load vial',
      };
    }
    if (runStatus === 'idle') {
      return {
        stepKey: 'hplc-run-inject',
        fromSelector: '[data-testid="hplc-run-switch"]',
        actionType: 'tap',
        label: isAr ? 'ابدأ الحقن' : 'Inject',
      };
    }
    if (runStatus === 'complete' || runStatus === 'alarm_overpressure') {
      return {
        stepKey: 'hplc-open-report',
        fromSelector: '[data-testid="hplc-open-report-btn"]',
        actionType: 'tap',
        label: isAr ? 'عرض التقرير' : 'Open report',
      };
    }
    return null;
  }, [activeScene, bench, labPadOpen, lang, prepSubStage, runStatus, showReportSheet]);

  return (
    <div
      data-testid="hplc-workbench"
      className="h-dvh w-screen overflow-hidden flex flex-col select-none studio-backdrop text-slate-900"
    >
      {/* Unified Single-Hero Studio Top Bar */}
      <StudioTopBar
        backLabel={t('mobilePhase.backToLabs')}
        onBack={triggerUnifiedBack}
        onReset={handleReset}
        resetLabel={t('mobilePhase.resetBtn')}
        goalText={currentGoalText}
        goalIcon={currentGoalIcon}
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="hplc-back-btn"
        resetTestId="hplc-reset-btn"
        goalTestId="hplc-goal-pill"
        muteTestId="hplc-mute-btn"
        langTestId="hplc-lang-toggle"
      />

      {/* Open Single-Hero Tactile Stage (~90% open viewport) */}
      <main data-tour="hplc-3d-stage" className="flex-1 min-h-0 relative overflow-hidden">
        <AnimatePresence mode="wait">
          {activeScene === 'balance' && (
            <motion.div
              key="scene-balance"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="w-full h-full"
            >
              <HplcBalanceScene
                bench={bench}
                onTare={handleTare}
                onOpenCap={handleOpenCap}
                onScoopPowder={handleScoopPowder}
                onPourGrain={handlePourGrain}
                onClearFoil={handleClearFoil}
                onTransferFoilToFlask={handleTransferFoilToFlask}
              />
            </motion.div>
          )}

          {activeScene === 'prep' && (
            <motion.div
              key="scene-prep"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="w-full h-full"
            >
              <HplcPrepFiltrationScene
                bench={bench}
                subStage={prepSubStage}
                onChangeSubStage={setPrepSubStage}
                onPourSolvent={handlePourSolvent}
                onPlaceFlaskInBath={handlePlaceFlaskInBath}
                onFlipBathSwitch={handleFlipBathSwitch}
                onAdvanceFilterFold={handleAdvanceFilterFold}
                onPlaceConeInFunnel={handlePlaceConeInFunnel}
                onPourFlaskIntoFunnel={handlePourFlaskIntoFunnel}
                onDrawSyringe={handleDrawSyringe}
                onAttachFilter045={handleAttachFilter045}
                onDispenseToVial={handleDispenseToVial}
                onCompleteToHplc={() => goToScene('hplc')}
              />
            </motion.div>
          )}

          {activeScene === 'hplc' && (
            <motion.div
              key="scene-hplc"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22 }}
              className="w-full h-full"
            >
              <HplcInstrumentScene
                bench={bench}
                liveSeries={liveSeries}
                chromProgress={chromProgress}
                runStatus={runStatus}
                livePressureBar={livePressureBar}
                evaluation={evaluation}
                isExamMode={isExamMode}
                onSelectColumn={handleSelectColumn}
                onLoadVial={handleLoadVial}
                onPressRun={handlePressRun}
                onOpenReport={() => {
                  pushOverlayHistory('report_sheet');
                  setShowReportSheet(true);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Bottom Scene Stepper Dock */}
        <div
          data-testid="station-camera-dock"
          data-tour="hplc-station-dock"
          className="fixed bottom-3 sm:bottom-4 start-3 sm:start-auto sm:left-1/2 sm:-translate-x-1/2 z-30 flex items-center gap-1 px-1.5 py-1 rounded-2xl bg-slate-900/92 border border-slate-700/80 shadow-xl max-w-[calc(100vw-78px)] sm:max-w-none"
        >
          {(
            [
              {
                id: 'balance' as const,
                label: t('hplcStudio.sceneBalance'),
                unlocked: true,
              },
              {
                id: 'prep' as const,
                label: t('hplcStudio.scenePrep'),
                unlocked: bench.foilTransferredToFlask || bench.foilPowderMg > 0,
              },
              {
                id: 'hplc' as const,
                label: t('hplcStudio.sceneHplc'),
                unlocked: bench.vialVolumePct >= 100 || bench.flaskSolventMl >= 100,
              },
            ]
          ).map((step) => {
            const active = activeScene === step.id;
            return (
              <button
                key={step.id}
                type="button"
                data-testid={`hplc-step-${step.id}`}
                onClick={() => {
                  labAudio.playClick();
                  goToScene(step.id);
                }}
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-white shadow-xs'
                    : step.unlocked
                      ? 'text-slate-200 hover:bg-slate-800'
                      : 'text-slate-400 hover:bg-slate-800/70'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </div>

        {/* Corner LabPad Trigger */}
        <StudioLabPadFab
          onClick={() => openLabPad()}
          hasUnread={hasUnreadLabPadNote}
          label={t('lab3d.labPadTitle')}
          testId="labpad-open-btn"
        />
      </main>

      {/* Glassmorphic LabPad Modal (Mission Checklist / Theory / Data) */}
      <HplcLabPadModal
        open={labPadOpen}
        labId={resolvedLabId}
        activeTab={labPadTab}
        onChangeTab={setLabPadTab}
        onClose={triggerUnifiedBack}
        bench={bench}
        hasRunHplc={evaluation !== null}
        evaluation={evaluation}
        liveSeries={liveSeries}
        chromProgress={chromProgress}
        overpressureTriggered={runStatus === 'alarm_overpressure'}
        selectedColumn={bench.selectedColumn}
        onSelectStation={(st) => {
          triggerUnifiedBack();
          goToScene(
            st === 'weighing' ? 'balance' : st === 'prep' ? 'prep' : 'hplc'
          );
        }}
      />

      {/* Scene 4: Unified Blurred Result Overlay (Target vs. Yours + Accuracy % + Diagnosis) */}
      {evaluation && studioReport && (
        <StudioResultModal
          open={showReportSheet}
          labId={resolvedLabId}
          testId="hplc-result-modal"
          passed={evaluation.passed}
          title={
            evaluation.passed
              ? t('hplc.resultPassTitle')
              : t('hplc.resultFailTitle')
          }
          subtitle={`${evaluation.columnId} · Rt = ${(evaluation.retentionTimeMin || getHplcColumnSpec(evaluation.columnId).rtMin).toFixed(2)} min · ${evaluation.peakPressureBar}/${evaluation.columnMaxPressureBar} bar · 254 nm`}
          accuracyScore={studioReport.metrics.accuracyScore}
          rows={studioReport.rows}
          diagnoses={studioReport.diagnoses}
          visualSlot={
            <div className="h-40 sm:h-44 w-full rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
              <ChromatogramCanvas
                points={evaluation.chromatogram}
                progress={1}
                overpressureTriggered={evaluation.overpressureTriggered}
                stdLabel={t('hplc.legendStd')}
                smpLabel={t('hplc.legendSmp')}
              />
            </div>
          }
          onClose={triggerUnifiedBack}
          onRetry={handleReset}
          onBack={onExit}
          retryLabel={t('hplcBench.resetBench')}
          backLabel={t('hplc.finishBtn')}
          scoreTestId="hplc-result-score"
        />
      )}

      {/* Training-Only Universal Ghost-Hand Guidance Overlay */}
      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={lang === 'ar' ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="hplc-ghost-cue"
      />
    </div>
  );
}

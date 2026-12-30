import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Activity,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Gauge,
} from 'lucide-react';
import {
  DISSOLUTION_BUFFER_TARGET_PH,
  DISSOLUTION_DURATION_MIN,
  DISSOLUTION_TARGET_TEMP_C,
  DISSOLUTION_TARGET_VOLUME_ML,
  DissolutionAcidChoice,
  DissolutionAnalyzerId,
  DissolutionBenchMode,
  DissolutionSceneId,
  DissolutionState,
  addBaseDropToPrepBeaker,
  addRescueAcidDropToPrepBeaker,
  adjustBathTempC,
  adjustPaddleRpm,
  advanceDegassingStep,
  advanceHplcSeparationProgress,
  advanceSaltDissolutionStep,
  clearAcidHazardVapor,
  configureDissolutionTest,
  createInitialDissolutionState,
  dropStirBarIntoPrepBeaker,
  dropTabletIntoVessel,
  evaluateDissolutionRun,
  getFormulationProfile,
  insertAndReadUvSample,
  insertAndZeroUvBlank,
  isBathTempInSpec,
  isMediaVolumeInSpec,
  isQuantificationComplete,
  loadHplcVialIntoAutosampler,
  lowerPaddleHead,
  openDissolutionSaltJarCap,
  placeBoatOnDissolutionBalance,
  placeDosageUnitOnBalance,
  pourDissolutionMediaStep,
  pourPrepWaterToBeakerStep,
  pourSaltFromSpatulaToBoat,
  pullSamplingSyringeByDeltaPct,
  recordDosageUnitToLog,
  resetBufferPrep,
  resolveDissolutionBackAction,
  returnSaltFromBoatToJar,
  scoopSaltIntoSpatula,
  selectAcidReagent,
  selectAnalyticalInstrument,
  setDissolutionBenchMode,
  setPhElectrodeInBeaker,
  setPrepStirrerRpm,
  tareDissolutionBalance,
  transferAliquotToHplcVial,
  transferBufferToDissolutionVesselStep,
  transferWeighedSaltBoatToBeaker,
  wipeQuartzCuvette,
} from '../../engine/dissolutionEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import { labAudio } from '../../utils/audio';
import { StudioTopBar } from '../studio/StudioTopBar';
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
import { DissolutionMediaScene } from './DissolutionMediaScene';
import { DissolutionPaddleScene } from './DissolutionPaddleScene';
import { DissolutionQuantifyScene } from './DissolutionQuantifyScene';
import {
  DissolutionProfileChartSvg,
  DissolutionProfileScene,
} from './DissolutionProfileScene';
import {
  DissolutionLabPadModal,
  DissolutionLabPadTab,
} from './DissolutionLabPadModal';

interface DissolutionWorkbenchProps {
  muted: boolean;
  launchedFromInstruments?: boolean;
  startAtUvVisBench?: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

export function DissolutionWorkbench({
  muted,
  launchedFromInstruments = false,
  startAtUvVisBench = false,
  onToggleMute,
  onExit,
  onCompleted,
}: DissolutionWorkbenchProps) {
  const { lang, t, dir } = useI18n();
  const diagnostics = useLabDiagnosticsOptional();
  const { logMistakeByCode, markStepDone } = useLabToastAndDiagnostics();

  const [state, setState] = useState<DissolutionState>(() =>
    createInitialDissolutionState({ startAtUvVisBench })
  );
  const [activeScene, setActiveScene] = useState<DissolutionSceneId>(
    startAtUvVisBench ? 'quantify' : 'media'
  );
  const [degassingActive, setDegassingActive] = useState(false);
  const [viewedProfile, setViewedProfile] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [labPadTab, setLabPadTab] = useState<DissolutionLabPadTab>('mission');
  const [showResult, setShowResult] = useState(false);

  const activeSceneRef = useRef(activeScene);
  const labPadOpenRef = useRef(labPadOpen);
  const showResultRef = useRef(showResult);
  const onExitRef = useRef(onExit);
  const degasTimerRef = useRef<number | null>(null);
  const runTimerRef = useRef<number | null>(null);
  const hplcTimerRef = useRef<number | null>(null);

  activeSceneRef.current = activeScene;
  labPadOpenRef.current = labPadOpen;
  showResultRef.current = showResult;
  onExitRef.current = onExit;

  const isExamMode = diagnostics?.mode === 'realistic';
  const hazardLoggedRef = useRef(false);
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const evaluation = useMemo(() => evaluateDissolutionRun(state), [state]);
  const formulation = useMemo(
    () => getFormulationProfile(state.dosageForm, state.formulationType),
    [state.dosageForm, state.formulationType]
  );

  const stopTimers = useCallback(() => {
    if (degasTimerRef.current !== null) {
      window.clearInterval(degasTimerRef.current);
      degasTimerRef.current = null;
    }
    if (runTimerRef.current !== null) {
      window.clearInterval(runTimerRef.current);
      runTimerRef.current = null;
    }
    if (hplcTimerRef.current !== null) {
      window.clearInterval(hplcTimerRef.current);
      hplcTimerRef.current = null;
    }
    setDegassingActive(false);
    labAudio.stopPourLoop();
  }, []);

  // ================= HISTORY API MULTI-LEVEL BACK STACK =================
  useEffect(() => {
    const cur = window.history.state;
    const initialDepth = startAtUvVisBench ? 3 : 1;
    if (!isLabCraftHistoryState(cur)) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
      window.history.pushState(
        createHistoryState(initialDepth, 'dissolution_scene'),
        ''
      );
    } else if (cur.depth === 0) {
      window.history.pushState(
        createHistoryState(initialDepth, 'dissolution_scene'),
        ''
      );
    }

    const handlePopState = () => {
      const action = resolveDissolutionBackAction({
        showResult: showResultRef.current,
        labPadOpen: labPadOpenRef.current,
        activeScene: activeSceneRef.current,
      });

      if (action.type === 'close_result') {
        setShowResult(false);
        return;
      }
      if (action.type === 'close_labpad') {
        setLabPadOpen(false);
        return;
      }
      if (action.type === 'prev_scene') {
        setActiveScene(action.target);
        return;
      }
      stopTimers();
      onExitRef.current();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      stopTimers();
    };
  }, [stopTimers, startAtUvVisBench]);

  const navigateToScene = useCallback((target: DissolutionSceneId) => {
    if (target === 'profile') setViewedProfile(true);
    if (activeSceneRef.current === target) return;
    activeSceneRef.current = target;
    setActiveScene(target);
    const depth =
      target === 'media'
        ? 1
        : target === 'paddle'
          ? 2
          : target === 'quantify'
            ? 3
            : 4;
    try {
      window.history.pushState(
        createHistoryState(depth, 'dissolution_scene'),
        ''
      );
    } catch {
      // Ignore iframe history API restrictions
    }
  }, []);

  const triggerUnifiedBack = useCallback(() => {
    const action = resolveDissolutionBackAction({
      showResult: showResultRef.current,
      labPadOpen: labPadOpenRef.current,
      activeScene: activeSceneRef.current,
    });
    if (action.type === 'close_result') {
      setShowResult(false);
      return;
    }
    if (action.type === 'close_labpad') {
      setLabPadOpen(false);
      return;
    }
    if (action.type === 'prev_scene') {
      setActiveScene(action.target);
      return;
    }
    stopTimers();
    const cur = window.history.state;
    if (isLabCraftHistoryState(cur) && cur.depth > 0) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
    }
    onExitRef.current();
  }, [stopTimers]);

  // ================= SCENE 1: VACUUM DEGASSING ANIMATION =================
  const handleStartDegas = useCallback(() => {
    if (degasTimerRef.current !== null) return;
    setDegassingActive(true);
    degasTimerRef.current = window.setInterval(() => {
      setState((prev) => {
        const next = advanceDegassingStep(prev, 12);
        if (next.degassed) {
          if (degasTimerRef.current !== null) {
            window.clearInterval(degasTimerRef.current);
            degasTimerRef.current = null;
          }
          setDegassingActive(false);
          labAudio.playThermalBeep();
        }
        return next;
      });
    }, 110);
  }, []);

  // ================= SCENE 2: 30-MINUTE ACCELERATED DISSOLUTION TIME-LAPSE =================
  const handleStartRun = useCallback(() => {
    if (runTimerRef.current !== null) return;
    setState((prev) => ({
      ...prev,
      runStatus: 'running',
      elapsedMin: 0.5,
    }));

    const startMs = performance.now();
    const durationMs = 2800;

    runTimerRef.current = window.setInterval(() => {
      const tNorm = Math.min(1, (performance.now() - startMs) / durationMs);
      const mins = Number((tNorm * DISSOLUTION_DURATION_MIN).toFixed(1));
      setState((prev) => {
        if (tNorm >= 1) {
          if (runTimerRef.current !== null) {
            window.clearInterval(runTimerRef.current);
            runTimerRef.current = null;
          }
          labAudio.playThermalBeep();
          return {
            ...prev,
            runStatus: 'complete',
            elapsedMin: DISSOLUTION_DURATION_MIN,
          };
        }
        return { ...prev, elapsedMin: mins };
      });
    }, 60);
  }, []);

  // ================= SCENE 3: HPLC CHROMATOGRAPHIC SEPARATION ANIMATION =================
  const handleRunHplcSeparation = useCallback(() => {
    if (hplcTimerRef.current !== null) return;
    setState((prev) => advanceHplcSeparationProgress(prev, 4));

    const startMs = performance.now();
    const durationMs = 1400;

    hplcTimerRef.current = window.setInterval(() => {
      const tNorm = Math.min(1, (performance.now() - startMs) / durationMs);
      const pct = Math.round(tNorm * 100);
      setState((prev) => {
        const next = advanceHplcSeparationProgress(prev, pct);
        if (tNorm >= 1) {
          if (hplcTimerRef.current !== null) {
            window.clearInterval(hplcTimerRef.current);
            hplcTimerRef.current = null;
          }
          labAudio.playThermalBeep();
        }
        return next;
      });
    }, 50);
  }, []);

  const handleResetAnalyzerChoice = useCallback(() => {
    if (hplcTimerRef.current !== null) {
      window.clearInterval(hplcTimerRef.current);
      hplcTimerRef.current = null;
    }
    setState((prev) => ({
      ...prev,
      selectedAnalyzer: null,
      uvOverlapWarningShown: false,
      uvCuvetteWiped: false,
      uvBlankInserted: false,
      uvBlankZeroed: false,
      uvSampleInserted: false,
      uvMeasuredWithSmudge: false,
      uvMeasuredAbs: null,
      hplcVialFilled: false,
      hplcVialInAutosampler: false,
      hplcRunStatus: 'idle',
      hplcProgressPct: 0,
    }));
  }, []);

  // ================= RESULT OVERLAY & RESET =================
  const handleOpenResult = useCallback(() => {
    if (evaluation.faults.includes('uv_not_wiped')) {
      logMistakeByCode?.('dirty-cuvette-fingerprints');
    }
    if (evaluation.faults.includes('uv_not_zeroed')) {
      logMistakeByCode?.('missed-blank-zero');
    }
    if (
      evaluation.faults.includes('not_degassed') ||
      evaluation.faults.includes('temp_low') ||
      evaluation.faults.includes('temp_high') ||
      evaluation.faults.includes('rpm_low') ||
      evaluation.faults.includes('rpm_high')
    ) {
      logMistakeByCode?.('dissolution-hydrodynamic-deviation', {
        severity: 'critical',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'انحراف في شروط الوسط أو الهيدروديناميكية (نقص التفريغ / حرارة \u206637 °C\u2069 / سرعة \u2066RPM\u2069).',
          en: 'Media degassing, 37.0 °C bath temperature, or paddle RPM deviated from USP <711> specification.',
        },
        whyThisHappened: {
          ar: 'فقاعات الغاز المذاب أو اختلال الحرارة/السرعة يغيّر طبقة الانتشار المحيطة بالقرص ويشوّه منحنى التحرر الدوائي.',
          en: 'Dissolved gas bubbles or off-spec bath temperature/RPM alter the diffusion boundary layer around the tablet.',
        },
        whatIsCorrect: {
          ar: 'فرّغ الوسط \u2066100%\u2069، ثبّت الحمام عند \u206637.0 ± 0.5 °C\u2069 واضبط سرعة الدوران المطلوبة وفق الدستور.',
          en: 'Degas media 100%, stabilize bath at 37.0 ± 0.5 °C, and set exact compendial RPM.',
        },
      });
    }
    setShowResult(true);
    window.history.pushState(
      createHistoryState(5, 'dissolution_overlay', { overlay: 'result' }),
      ''
    );
    onCompleted?.(evaluation.accuracyScore, evaluation.passed);

    if (evaluation.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_dissolution_pass', lang);
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.62 },
        });
      } catch {
        // Ignore headless canvas restrictions
      }
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_dissolution_fail', lang);
    }
  }, [evaluation, lang, logMistakeByCode, onCompleted]);

  const handleReset = useCallback(() => {
    stopNarration();
    stopTimers();
    diagnostics?.resetDiagnostics();
    hazardLoggedRef.current = false;
    setState(createInitialDissolutionState({ startAtUvVisBench }));
    setActiveScene(startAtUvVisBench ? 'quantify' : 'media');
    setViewedProfile(false);
    setShowResult(false);
    setLabPadOpen(false);
  }, [stopTimers, startAtUvVisBench, diagnostics]);

  useEffect(() => {
    if (state.waterOnAcidHazardTriggered && !hazardLoggedRef.current) {
      hazardLoggedRef.current = true;
      logMistakeByCode?.('water-on-concentrated-acid', {
        severity: 'critical',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'تم صبّ الماء النقي مباشرةً فوق حمض مركز (HCl / H₃PO₄).',
          en: 'Purified water was poured directly onto concentrated acid (HCl / H₃PO₄).',
        },
        whyThisHappened: {
          ar: 'تفاعل تخفيف الحمض المركز طارد للحرارة بشدة وقد يسبب غلياناً فورياً وأبخرة حارقة.',
          en: 'Diluting concentrated acid with water added on top releases intense heat, vapor, and splash hazards.',
        },
        whatIsCorrect: {
          ar: 'أضف الماء النقي أولاً ثم أضف الحمض المركز ببطء مع التحريك والتبريد (AAW: Acid into Water).',
          en: 'Always add purified water first, then carefully add concentrated acid into water with mixing.',
        },
      });
    }
  }, [state.waterOnAcidHazardTriggered, logMistakeByCode]);

  useEffect(() => {
    if (
      isMediaVolumeInSpec(state.mediaVolumeMl) &&
      state.degassed &&
      isBathTempInSpec(state.bathTempC)
    ) {
      markStepDone?.('equilibrate-medium');
    }
    if (state.runStatus === 'complete' && state.sampleWithdrawn) {
      markStepDone?.('drop-tablet-run-paddle');
    }
    if (isQuantificationComplete(state)) {
      markStepDone?.('uv-quantify-release');
    }
  }, [state, markStepDone]);

  const apparatusName =
    state.apparatus === 'basket'
      ? t('dissolution.apparatusBasket')
      : t('dissolution.apparatusPaddle');

  const goalText =
    activeScene === 'media'
      ? t('dissolution.goalMedia')
      : activeScene === 'paddle'
        ? t('dissolution.goalPaddle', {
            rpm: String(evaluation.targetRpm),
            apparatus: apparatusName,
          })
        : activeScene === 'quantify'
          ? t('dissolution.goalQuantify')
          : t('dissolution.goalProfile');

  const recommendedApparatusName =
    formulation.recommendedApparatus === 'basket'
      ? t('dissolution.apparatusBasket')
      : t('dissolution.apparatusPaddle');

  const dosageName =
    state.dosageForm === 'capsule'
      ? t('dissolution.dosageCapsule')
      : t('dissolution.dosageTablet');
  const cleanDosageName = dosageName.replace(/\s*\([^)]*\)\s*/g, '').trim();

  const targetAnalyzerLabel =
    formulation.recommendedAnalyzer === 'hplc' ? 'HPLC / GC' : 'UV-Vis';
  const chosenAnalyzerLabel =
    state.selectedAnalyzer === 'uv_vis'
      ? 'UV-Vis'
      : state.selectedAnalyzer === 'hplc'
        ? 'HPLC'
        : '—';

  const resultRows: StudioComparisonRow[] = [
    {
      id: 'apparatus',
      parameter: t('dissolution.rowApparatus'),
      target: recommendedApparatusName,
      yours: `${apparatusName} · ${cleanDosageName}`,
      inSpec: evaluation.apparatusAppropriate,
      monoValues: false,
    },
    {
      id: 'routing',
      parameter: t('dissolution.rowRouting'),
      target: targetAnalyzerLabel,
      yours: chosenAnalyzerLabel,
      inSpec: evaluation.routingValid && evaluation.quantificationComplete,
      monoValues: false,
    },
    {
      id: 'volume',
      parameter: t('dissolution.rowVolume'),
      target: `${DISSOLUTION_TARGET_VOLUME_ML} mL`,
      yours: `${Math.round(state.mediaVolumeMl)} mL`,
      inSpec: evaluation.volumeInSpec,
    },
    {
      id: 'degassing',
      parameter: t('dissolution.rowDegassing'),
      target: t('dissolution.statusYes'),
      yours: state.degassed
        ? t('dissolution.statusYes')
        : t('dissolution.statusNo'),
      inSpec: state.degassed,
      monoValues: false,
    },
    {
      id: 'temp',
      parameter: t('dissolution.rowTemp'),
      target: `${DISSOLUTION_TARGET_TEMP_C.toFixed(1)} ± 0.5 °C`,
      yours: `${state.bathTempC.toFixed(1)} °C`,
      inSpec: evaluation.tempInSpec,
    },
    {
      id: 'rpm',
      parameter: t('dissolution.rowRpm'),
      target: `${evaluation.targetRpm} RPM`,
      yours: `${state.rpm} RPM`,
      inSpec: evaluation.rpmInSpec,
    },
    {
      id: 'sampling',
      parameter: t('dissolution.rowSampling'),
      target: '10.0 mL',
      yours: `${evaluation.sampledVolumeMl.toFixed(1)} mL`,
      inSpec: evaluation.sampleWithdrawn,
    },
    {
      id: 'release30',
      parameter: t('dissolution.rowRelease30'),
      target: '≥ 85% (Q+5%)',
      yours:
        evaluation.releaseApi2At30MinPct !== null
          ? `${evaluation.releaseAt30MinPct.toFixed(1)}% / ${evaluation.releaseApi2At30MinPct.toFixed(1)}%`
          : `${evaluation.releaseAt30MinPct.toFixed(1)}%`,
      inSpec: evaluation.releasePctInSpec,
    },
    ...(state.bufferPrepActive
      ? [
          {
            id: 'buffer_ph',
            parameter: lang === 'ar' ? 'الأس الهيدروجيني للمحلول (pH)' : 'Buffer Medium pH',
            target: `${DISSOLUTION_BUFFER_TARGET_PH.toFixed(2)} ± 0.05`,
            yours: state.bufferPh.toFixed(2),
            inSpec: evaluation.bufferPhInSpec,
          },
        ]
      : []),
    ...(state.bufferPrepActive || state.waterOnAcidHazardTriggered
      ? [
          {
            id: 'acid_safety',
            parameter: lang === 'ar' ? 'سلامة التخفيف (الحمض/الماء)' : 'Acid Dilution Safety',
            target: lang === 'ar' ? 'إضافة الحمض للماء' : 'Acid into Water',
            yours: state.waterOnAcidHazardTriggered
              ? lang === 'ar'
                ? 'ماء على حمض مركز!'
                : 'Water on Acid!'
              : lang === 'ar'
                ? 'آمن (الحمض للماء)'
                : 'Safe (Acid to Water)',
            inSpec: !state.waterOnAcidHazardTriggered,
            monoValues: false,
          },
        ]
      : []),
    ...(state.sampleLog.length > 0
      ? [
          {
            id: 'sample_log',
            parameter: lang === 'ar' ? 'سجل وزن العينات' : 'Sample Weight Log',
            target: lang === 'ar' ? '≥ 1 وحدة مسجلة' : '≥ 1 logged unit',
            yours: `${state.sampleLog.length} (${state.sampleLog[state.sampleLog.length - 1].massMg.toFixed(1)} mg)`,
            inSpec: true,
          },
        ]
      : []),
  ];

  const resultDiagnoses: StudioDiagnosisItem[] = useMemo(() => {
    const items: StudioDiagnosisItem[] = [];

    if (evaluation.passed) {
      items.push({
        id: 'perfect',
        severity: 'success',
        title: t('dissolution.diagPerfectTitle'),
        body: t('dissolution.diagPerfectBody'),
      });
      if (evaluation.hplcSingleApiAdvisory) {
        items.push({
          id: 'hplc_single_tip',
          severity: 'warning',
          title: t('dissolution.diagHplcSingleTipTitle'),
          body: t('dissolution.diagHplcSingleTipBody'),
        });
      }
      return items;
    }

    if (evaluation.faults.includes('water_on_concentrated_acid')) {
      items.push({
        id: 'water_on_concentrated_acid',
        severity: 'error',
        title:
          lang === 'ar'
            ? 'مخالفة سلامة حرجة: صب الماء على حمض مركز'
            : 'Critical Safety Violation: Water onto Concentrated Acid',
        body:
          lang === 'ar'
            ? 'أدى إضافة الماء فوق الحمض المركز (HCl / H₃PO₄) إلى توليد أبخرة طاردة للحرارة. يجب دائماً إضافة الحمض إلى الماء ببطء.'
            : 'Adding water directly onto concentrated acid (HCl / H₃PO₄) generated exothermic vapor. Always add acid slowly into water.',
      });
    }
    if (evaluation.faults.includes('buffer_ph_off')) {
      items.push({
        id: 'buffer_ph_off',
        severity: 'warning',
        title:
          lang === 'ar'
            ? 'انحراف الأس الهيدروجيني للمحلول الدارئ'
            : 'Buffer Medium pH Out of Spec',
        body:
          lang === 'ar'
            ? 'يجب ضبط pH محلول الفوسفات عند 5.80 ± 0.05 والتحقق منه قبل بدء اختبار الذوبان.'
            : 'Phosphate buffer pH must be adjusted and verified at 5.80 ± 0.05 before starting dissolution.',
      });
    }
    if (evaluation.faults.includes('capsule_floating_paddle')) {
      items.push({
        id: 'capsule_floating_paddle',
        severity: 'error',
        title: t('dissolution.diagFloatingTitle'),
        body: t('dissolution.diagFloatingBody'),
      });
    }
    if (evaluation.faults.includes('uv_not_wiped')) {
      items.push({
        id: 'uv_not_wiped',
        severity: 'error',
        title: t('dissolution.diagUvSmudgeTitle'),
        body: t('dissolution.diagUvSmudgeBody'),
      });
    }
    if (evaluation.faults.includes('uv_not_zeroed')) {
      items.push({
        id: 'uv_not_zeroed',
        severity: 'error',
        title: t('dissolution.diagUvUnzeroedTitle'),
        body: t('dissolution.diagUvUnzeroedBody'),
      });
    }
    if (evaluation.faults.includes('not_degassed')) {
      items.push({
        id: 'not_degassed',
        severity: 'error',
        title: t('dissolution.diagNotDegassedTitle'),
        body: t('dissolution.diagNotDegassedBody'),
      });
    }
    if (
      evaluation.faults.includes('temp_low') ||
      evaluation.faults.includes('temp_high')
    ) {
      items.push({
        id: 'temp',
        severity: 'error',
        title: t('dissolution.diagTempTitle'),
        body: t('dissolution.diagTempBody'),
      });
    }
    if (
      evaluation.faults.includes('rpm_low') ||
      evaluation.faults.includes('rpm_high')
    ) {
      items.push({
        id: 'rpm',
        severity: 'error',
        title: t('dissolution.diagRpmTitle'),
        body: t('dissolution.diagRpmBody'),
      });
    }
    if (evaluation.faults.includes('volume_off')) {
      items.push({
        id: 'volume',
        severity: 'warning',
        title: t('dissolution.diagVolumeTitle'),
        body: t('dissolution.diagVolumeBody'),
      });
    }
    if (evaluation.faults.includes('not_sampled')) {
      items.push({
        id: 'sampling',
        severity: 'warning',
        title: t('dissolution.diagSampleTitle'),
        body: t('dissolution.diagSampleBody'),
      });
    }
    if (evaluation.faults.includes('not_quantified')) {
      items.push({
        id: 'not_quantified',
        severity: 'warning',
        title: t('dissolution.diagNotQuantifiedTitle'),
        body: t('dissolution.diagNotQuantifiedBody'),
      });
    }
    if (evaluation.hplcSingleApiAdvisory) {
      items.push({
        id: 'hplc_single_tip',
        severity: 'warning',
        title: t('dissolution.diagHplcSingleTipTitle'),
        body: t('dissolution.diagHplcSingleTipBody'),
      });
    }
    return items;
  }, [evaluation, t]);

  const stagesNav: Array<{
    id: DissolutionSceneId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    done: boolean;
  }> = [
    {
      id: 'media',
      label: t('dissolution.stageMedia'),
      icon: Droplets,
      done:
        isMediaVolumeInSpec(state.mediaVolumeMl) &&
        state.degassed &&
        isBathTempInSpec(state.bathTempC),
    },
    {
      id: 'paddle',
      label: t('dissolution.stagePaddle'),
      icon: Gauge,
      done: state.runStatus === 'complete' && state.sampleWithdrawn,
    },
    {
      id: 'quantify',
      label: t('dissolution.stageQuantify'),
      icon: FlaskConical,
      done: isQuantificationComplete(state),
    },
    {
      id: 'profile',
      label: t('dissolution.stageProfile'),
      icon: Activity,
      done:
        viewedProfile &&
        state.runStatus === 'complete' &&
        isQuantificationComplete(state),
    },
  ];

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    const isAr = lang === 'ar';
    if (showResult || labPadOpen) return null;

    if (activeScene === 'media') {
      if (state.benchMode === 'pharmacopeial') {
        if (!state.saltAddedToVessel) {
          if (!state.boatOnPan) {
            return {
              stepKey: 'diss-place-boat',
              fromSelector: '[data-testid="diss-weigh-boat-source"]',
              toSelector: '[data-testid="diss-balance-pan"]',
              actionType: 'drag',
              label: isAr ? 'ضع قارب الوزن' : 'Place weigh boat',
            };
          }
          if (!state.balanceTared) {
            return {
              stepKey: 'diss-tare-balance',
              fromSelector: '[data-testid="diss-balance-tare-btn"]',
              actionType: 'tap',
              label: isAr ? 'صفّر الميزان' : 'Tap TARE',
            };
          }
          if (!state.jarCapOpen) {
            return {
              stepKey: 'diss-open-jar',
              fromSelector: '[data-testid="diss-jar-cap-btn"]',
              actionType: 'tap',
              label: isAr ? 'افتح العبوة' : 'Open KH₂PO₄',
            };
          }
          if (state.saltWeighedG < 6.6) {
            return {
              stepKey: 'diss-scoop-salt',
              fromSelector: '[data-testid="diss-spatula-tool"]',
              toSelector: '[data-testid="diss-balance-pan"]',
              actionType: 'drag',
              label: isAr ? 'اسحب الملعقة' : 'Scoop to pan',
            };
          }
          return {
            stepKey: 'diss-transfer-salt',
            fromSelector: '[data-testid="diss-weigh-boat-pan"]',
            toSelector: '[data-testid="diss-prep-beaker-drop"]',
            actionType: 'drag',
            label: isAr ? 'انقل للكأس' : 'Transfer to beaker',
          };
        }
        if (state.solventVolumeMl < 900) {
          return {
            stepKey: 'diss-pour-water',
            fromSelector: '[data-testid="diss-upw-bottle"]',
            toSelector: '[data-testid="diss-stirrer-chassis"]',
            actionType: 'drag',
            label: isAr ? 'اسكب الماء' : 'Pour UPW',
          };
        }
        if (!state.stirBarInBeaker) {
          return {
            stepKey: 'diss-drop-stirbar',
            fromSelector: '[data-testid="diss-stirbar-tool"]',
            toSelector: '[data-testid="diss-stirrer-chassis"]',
            actionType: 'drag',
            label: isAr ? 'أسقط قضيب التحريك' : 'Drop stir bar',
          };
        }
        if ((state.dissolutionPct ?? 0) < 95) {
          return {
            stepKey: 'diss-stir-rpm',
            fromSelector: '[data-testid="diss-stir-rpm-dial"]',
            actionType: 'tap',
            label: isAr ? 'أدر قرص RPM' : 'Turn RPM knob',
          };
        }
        if (!state.phProbeInBeaker) {
          return {
            stepKey: 'diss-ph-probe',
            fromSelector: '[data-testid="diss-ph-probe-tool"]',
            toSelector: '[data-testid="diss-stirrer-chassis"]',
            actionType: 'drag',
            label: isAr ? 'اسحب قطب pH' : 'Drag pH probe',
          };
        }
        if (state.bufferPh < 5.75) {
          return {
            stepKey: 'diss-base-drop',
            fromSelector: '[data-testid="diss-base-dropper-btn"]',
            toSelector: '[data-testid="diss-stirrer-chassis"]',
            actionType: 'drag',
            label: isAr ? 'قطّر NaOH' : 'Drip NaOH',
          };
        }
        if (state.bufferPh > 5.85) {
          return {
            stepKey: 'diss-acid-rescue',
            fromSelector: '[data-testid="diss-acid-dropper-btn"]',
            actionType: 'tap',
            label: isAr ? 'قطرة حمض' : 'Rescue drop',
          };
        }
      } else if (!isMediaVolumeInSpec(state.mediaVolumeMl)) {
        return {
          stepKey: 'diss-pour-media',
          fromSelector: '[data-testid="diss-pour-btn"]',
          actionType: 'tap',
          label: isAr ? 'اسكب 900 mL' : 'Pour 900 mL',
        };
      }

      if (!state.degassed) {
        return {
          stepKey: 'diss-degas',
          fromSelector: '[data-testid="diss-degas-btn"]',
          actionType: 'tap',
          label: isAr ? 'انزع الغازات' : 'Degas',
        };
      }
      if (!isMediaVolumeInSpec(state.mediaVolumeMl)) {
        return {
          stepKey: 'diss-transfer-900',
          fromSelector: '[data-testid="diss-transfer-900-btn"]',
          actionType: 'tap',
          label: isAr ? 'انقل 900 mL' : 'Pour 900 mL',
        };
      }
      if (!isBathTempInSpec(state.bathTempC)) {
        return {
          stepKey: 'diss-temp',
          fromSelector: '[data-testid="diss-temp-controller"]',
          actionType: 'tap',
          label: isAr ? 'اضبط 37°C' : 'Set 37°C',
        };
      }
      return {
        stepKey: 'diss-goto-paddle',
        fromSelector: '[data-testid="diss-nav-paddle"]',
        actionType: 'tap',
        label: isAr ? 'التالي: الذوبان' : 'Next: Run',
      };
    }

    if (activeScene === 'paddle') {
      if (!state.tabletDropped) {
        return {
          stepKey: 'diss-drop-unit',
          fromSelector: '[data-testid="diss-tablet-drag"]',
          toSelector: '[data-testid="diss-vessel-dropzone"]',
          actionType: 'drag',
          label: isAr ? 'أسقط الوحدة' : 'Drop unit',
        };
      }
      if (!state.paddleLowered) {
        return {
          stepKey: 'diss-lower-shaft',
          fromSelector: '[data-testid="diss-lower-paddle-btn"]',
          actionType: 'tap',
          label: isAr ? 'أنزل المجذاف' : 'Lower shaft',
        };
      }
      if (state.runStatus === 'idle') {
        return {
          stepKey: 'diss-start-run',
          fromSelector: '[data-testid="diss-start-run-btn"]',
          actionType: 'tap',
          label: isAr ? 'ابدأ الذوبان' : 'Start run',
        };
      }
      if (state.runStatus === 'complete' && !state.sampleWithdrawn) {
        return {
          stepKey: 'diss-withdraw-sample',
          fromSelector: '[data-testid="diss-syringe-plunger"]',
          toSelector: '[data-testid="diss-syringe-ml"]',
          actionType: 'drag',
          label: isAr ? 'اسحب 10 mL' : 'Draw 10 mL',
        };
      }
      if (state.sampleWithdrawn) {
        return {
          stepKey: 'diss-goto-quantify',
          fromSelector: '[data-testid="diss-goto-quantify"]',
          actionType: 'tap',
          label: isAr ? 'التالي: القياس' : 'Next: Analyze',
        };
      }
      return null;
    }

    if (activeScene === 'quantify') {
      if (!state.selectedAnalyzer) {
        const recTestId =
          formulation.recommendedAnalyzer === 'hplc'
            ? 'diss-route-hplc'
            : 'diss-route-uv';
        return {
          stepKey: `diss-pick-${formulation.recommendedAnalyzer}`,
          fromSelector: `[data-testid="${recTestId}"]`,
          actionType: 'tap',
          label: isAr ? 'اختر الجهاز' : 'Pick analyzer',
        };
      }
      if (state.selectedAnalyzer === 'uv_vis') {
        if (!state.uvCuvetteWiped) {
          return {
            stepKey: 'diss-uv-wipe',
            fromSelector: '[data-testid="diss-uv-tool-tissue"]',
            toSelector: '[data-testid="diss-uv-cuvette-sample"]',
            actionType: 'drag',
            label: isAr ? 'امسح الخلية' : 'Wipe cuvette',
          };
        }
        if (!state.uvBlankZeroed) {
          return {
            stepKey: 'diss-uv-zero',
            fromSelector: '[data-testid="diss-uv-cuvette-blank"]',
            toSelector: '[data-testid="diss-uv-hw-zero-btn"]',
            actionType: 'drag',
            label: isAr ? 'صفّر بالبلانك' : 'Zero blank',
          };
        }
        if (!state.uvSampleInserted) {
          return {
            stepKey: 'diss-uv-read',
            fromSelector: '[data-testid="diss-uv-cuvette-sample"]',
            toSelector: '[data-testid="diss-uv-hw-read-btn"]',
            actionType: 'drag',
            label: isAr ? 'اقرأ العينة' : 'Read sample',
          };
        }
        return {
          stepKey: 'diss-uv-profile',
          fromSelector: '[data-testid="diss-goto-profile"]',
          actionType: 'tap',
          label: isAr ? 'عرض المنحنى' : 'View profile',
        };
      }
      if (!state.hplcVialFilled) {
        return {
          stepKey: 'diss-hplc-fill',
          fromSelector: '[data-testid="diss-hplc-syringe"]',
          toSelector: '[data-testid="diss-hplc-vial-zone"]',
          actionType: 'drag',
          label: isAr ? 'املأ القارورة' : 'Fill vial',
        };
      }
      if (!state.hplcVialInAutosampler) {
        return {
          stepKey: 'diss-hplc-load',
          fromSelector: '[data-testid="diss-hplc-vial"]',
          toSelector: '[data-testid="diss-hplc-autosampler-slot"]',
          actionType: 'drag',
          label: isAr ? 'حمّل العينة' : 'Load vial',
        };
      }
      if (state.hplcRunStatus === 'idle') {
        return {
          stepKey: 'diss-hplc-inject',
          fromSelector: '[data-testid="diss-hplc-inject-btn"]',
          actionType: 'tap',
          label: isAr ? 'ابدأ الحقن' : 'Inject',
        };
      }
      if (state.hplcRunStatus === 'complete') {
        return {
          stepKey: 'diss-hplc-profile',
          fromSelector: '[data-testid="diss-goto-profile"]',
          actionType: 'tap',
          label: isAr ? 'عرض المنحنى' : 'View profile',
        };
      }
      return null;
    }

    return {
      stepKey: 'diss-inspect-report',
      fromSelector: '[data-testid="diss-inspect-report-btn"]',
      actionType: 'tap',
      label: isAr ? 'افتح التقرير' : 'Open report',
    };
  }, [activeScene, formulation.recommendedAnalyzer, labPadOpen, lang, showResult, state]);

  return (
    <div
      dir={dir}
      data-testid="dissolution-workbench"
      className="h-dvh w-screen overflow-hidden flex flex-col select-none touch-none studio-backdrop text-slate-900"
    >
      {/* UNIFIED SINGLE-HERO STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={
          launchedFromInstruments
            ? t('dissolution.backToInstruments')
            : t('dissolution.backToLabs')
        }
        onBack={triggerUnifiedBack}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={
          <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        onOpenLabPad={() => {
          window.history.pushState(
            createHistoryState(5, 'dissolution_overlay', { overlay: 'labpad' }),
            ''
          );
          setLabPadOpen(true);
        }}
        labPadTestId="diss-labpad-btn"
        backTestId="diss-back-btn"
        resetTestId="diss-reset-btn"
        goalTestId="diss-goal-pill"
        muteTestId="diss-mute-btn"
        langTestId="diss-lang-toggle"
      />

      {/* ACTIVE SCENE STAGE (100dvh ZERO-SCROLL, NON-BLOCKING TRANSITION) */}
      <main data-tour="diss-hero-stage" className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <motion.div
          key={activeScene}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="flex-1 min-h-0 flex flex-col"
        >
          {activeScene === 'media' && (
            <DissolutionMediaScene
              state={state}
              isExamMode={isExamMode}
              degassingActive={degassingActive}
              onConfigure={(patch) =>
                setState((prev) => configureDissolutionTest(prev, patch))
              }
              onSetBenchMode={(benchMode: DissolutionBenchMode) =>
                setState((prev) => setDissolutionBenchMode(prev, benchMode))
              }
              onPourStep={(dt) =>
                setState((prev) => pourDissolutionMediaStep(prev, dt))
              }
              onPlaceBoat={() =>
                setState((prev) => placeBoatOnDissolutionBalance(prev))
              }
              onTare={() =>
                setState((prev) => tareDissolutionBalance(prev))
              }
              onOpenJarCap={() =>
                setState((prev) => openDissolutionSaltJarCap(prev))
              }
              onScoopSalt={(amt) =>
                setState((prev) => scoopSaltIntoSpatula(prev, amt))
              }
              onPourSaltGrain={(dropG) =>
                setState((prev) => pourSaltFromSpatulaToBoat(prev, dropG))
              }
              onReturnSaltToJar={(rmG) =>
                setState((prev) => returnSaltFromBoatToJar(prev, rmG))
              }
              onTransferBoatToBeaker={() =>
                setState((prev) => transferWeighedSaltBoatToBeaker(prev))
              }
              onPourPrepWaterStep={(dt) =>
                setState((prev) => pourPrepWaterToBeakerStep(prev, dt, isExamMode))
              }
              onDropStirBar={() =>
                setState((prev) => dropStirBarIntoPrepBeaker(prev))
              }
              onSetStirRpm={(rpm) =>
                setState((prev) => setPrepStirrerRpm(prev, rpm))
              }
              onAdvanceDissolution={(dt) =>
                setState((prev) => advanceSaltDissolutionStep(prev, dt))
              }
              onTogglePhProbe={(inBeaker) =>
                setState((prev) => setPhElectrodeInBeaker(prev, inBeaker))
              }
              onAddBaseDrop={(drops = 1) =>
                setState((prev) => addBaseDropToPrepBeaker(prev, drops))
              }
              onSelectAcid={(acid: DissolutionAcidChoice) =>
                setState((prev) => selectAcidReagent(prev, acid))
              }
              onAddRescueAcidDrop={(acid: DissolutionAcidChoice, drops = 1) =>
                setState((prev) => addRescueAcidDropToPrepBeaker(prev, acid, drops))
              }
              onTransferToVesselStep={(dt) =>
                setState((prev) => transferBufferToDissolutionVesselStep(prev, dt))
              }
              onDismissVapor={() =>
                setState((prev) => clearAcidHazardVapor(prev))
              }
              onResetBufferPrep={() => {
                hazardLoggedRef.current = false;
                setState((prev) => resetBufferPrep(prev));
              }}
              onStartDegas={handleStartDegas}
              onAdjustTemp={(delta) =>
                setState((prev) => adjustBathTempC(prev, delta))
              }
              onProceedToPaddle={() => navigateToScene('paddle')}
            />
          )}

          {activeScene === 'paddle' && (
            <DissolutionPaddleScene
              state={state}
              onAdjustRpm={(delta) =>
                setState((prev) => adjustPaddleRpm(prev, delta))
              }
              onPlaceUnitOnBalance={() =>
                setState((prev) => placeDosageUnitOnBalance(prev))
              }
              onRecordSampleLog={(note) =>
                setState((prev) => recordDosageUnitToLog(prev, note))
              }
              onDropTablet={(opts) =>
                setState((prev) => dropTabletIntoVessel(prev, opts))
              }
              onLowerPaddle={() => setState((prev) => lowerPaddleHead(prev))}
              onStartRun={handleStartRun}
              onPullSyringeDelta={(deltaPct) =>
                setState((prev) => pullSamplingSyringeByDeltaPct(prev, deltaPct))
              }
              onProceedToQuantify={() => navigateToScene('quantify')}
            />
          )}

          {activeScene === 'quantify' && (
            <DissolutionQuantifyScene
              state={state}
              evaluation={evaluation}
              onSelectAnalyzer={(analyzer: DissolutionAnalyzerId) =>
                setState((prev) => selectAnalyticalInstrument(prev, analyzer))
              }
              onResetAnalyzerChoice={handleResetAnalyzerChoice}
              onWipeCuvette={() =>
                setState((prev) => wipeQuartzCuvette(prev))
              }
              onZeroUvBlank={() =>
                setState((prev) => insertAndZeroUvBlank(prev))
              }
              onReadUvSample={() =>
                setState((prev) => insertAndReadUvSample(prev))
              }
              onTransferHplcVial={() =>
                setState((prev) => transferAliquotToHplcVial(prev))
              }
              onLoadHplcAutosampler={() =>
                setState((prev) => loadHplcVialIntoAutosampler(prev))
              }
              onRunHplcSeparation={handleRunHplcSeparation}
              onProceedToProfile={() => navigateToScene('profile')}
            />
          )}

          {activeScene === 'profile' && (
            <DissolutionProfileScene
              state={state}
              evaluation={evaluation}
              onOpenResult={handleOpenResult}
            />
          )}
        </motion.div>
      </main>

      {/* BOTTOM 4-STAGE NAVIGATION BAR (Full 390px width — LabPad lives cleanly in header!) */}
      <footer className="shrink-0 px-2 sm:px-5 pb-2.5 sm:pb-3.5 pt-1 flex items-center justify-center z-20">
        <nav
          data-tour="diss-stage-nav"
          aria-label={t('dissolution.title')}
          className="inline-flex items-center gap-0.5 sm:gap-1.5 p-1 rounded-2xl border border-slate-200 bg-white/92 shadow-sm max-w-full"
        >
          {stagesNav.map(({ id, label, icon: Icon, done }) => {
            const active = activeScene === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`diss-nav-${id}`}
                onClick={() => {
                  labAudio.playClick();
                  navigateToScene(id);
                }}
                className={`h-8 sm:h-9 px-2 sm:px-3 rounded-xl text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                  active
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                {id === 'profile' ? (
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                    {'4. <711>'}
                  </span>
                ) : (
                  <span>{label}</span>
                )}
                {done && (
                  <CheckCircle2
                    className={`w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0 ${
                      active ? 'text-white' : 'text-emerald-500'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </footer>

      <DissolutionLabPadModal
        open={labPadOpen}
        activeTab={labPadTab}
        onChangeTab={setLabPadTab}
        onClose={() => setLabPadOpen(false)}
        state={state}
        evaluation={evaluation}
        viewedProfile={viewedProfile}
        onSelectScene={navigateToScene}
      />

      {/* STANDARDIZED BLURRED RESULT OVERLAY WITH DISSOLUTION PROFILE VISUAL */}
      <StudioResultModal
        open={showResult}
        labId="usp-dissolution-paddle"
        testId="diss-result-modal"
        passed={evaluation.passed}
        title={
          evaluation.passed
            ? t('dissolution.resultTitlePass')
            : t('dissolution.resultTitleFail')
        }
        subtitle={
          evaluation.passed
            ? t('dissolution.resultSubtitlePass')
            : t('dissolution.resultSubtitleFail')
        }
        accuracyScore={evaluation.accuracyScore}
        xpBadge={evaluation.passed ? '+400 XP' : undefined}
        wideLayout
        visualSlot={
          <DissolutionProfileChartSvg
            evaluation={evaluation}
            actualLabel={t('dissolution.legendActual')}
            actualApi2Label={t('dissolution.legendActualApi2')}
            targetLabel={t('dissolution.legendTarget')}
            uspQLabel={t('dissolution.legendUspQ')}
          />
        }
        rows={resultRows}
        diagnoses={resultDiagnoses}
        onClose={() => setShowResult(false)}
        onRetry={handleReset}
        onBack={() => {
          stopTimers();
          onExitRef.current();
        }}
        scoreTestId="diss-result-score"
        closeTestId="diss-result-close-btn"
        retryTestId="diss-result-retry-btn"
        backTestId="diss-result-back-btn"
      />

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
        testId="diss-ghost-cue"
      />
    </div>
  );
}

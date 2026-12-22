import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ShieldCheck } from 'lucide-react';
import {
  IncubatorChamberId,
  STERILITY_COMPENDIAL_REFERENCE,
  STERILITY_FTM_TEMP_RANGE,
  STERILITY_TSB_TEMP_RANGE,
  SterilityEvaluationResult,
  SterilityState,
  SterilityTubeId,
  SterilityVerdictId,
  TubeClarityObservation,
  advanceIncubationDays,
  advanceMembraneCut,
  advanceToInoculationScene,
  areAllSterilityTubesInspected,
  assignTubeToIncubator,
  computeTubeObservations,
  createInitialSterilityState,
  enterIncubationScene,
  evaluateSterilityRun,
  inspectSterilityTube,
  isInoculationComplete,
  liftMembraneToCuttingPad,
  pourFluidARinse,
  pourSampleIntoFunnel,
  sanitizeInjectableVial,
  startSterilityIncubation,
  stepVacuumFiltration,
  toggleVacuumPump,
  transferMembraneHalf,
} from '../../engine/sterilityEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import { StudioTopBar } from '../studio/StudioTopBar';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { SterilityLabPadModal } from './SterilityLabPadModal';
import { SterilityScene1Filtration } from './SterilityScene1Filtration';
import { SterilityScene2Inoculation } from './SterilityScene2Inoculation';
import { SterilityScene3Incubation } from './SterilityScene3Incubation';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface SterilityWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

/**
 * Hands-on 3-Scene Pharmaceutical QC Simulation:
 * Sterility Testing — Membrane Filtration Method (USP <71> / EP 2.6.1).
 * Strictly complies with LabCraft's Zero-Button Tactile Lab Policy:
 * direct pointer manipulation across all 3 scenes, 100dvh, brand-neutral & bilingual.
 */
export function SterilityWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: SterilityWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<SterilityState>(() =>
    createInitialSterilityState()
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] =
    useState<SterilityEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // History API back-gesture management
  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);

  const showToast = useCallback(
    (tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
      setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'sterility_overlay'),
        ''
      );
      overlayHistoryDepthRef.current += 1;
    } catch {
      // Ignore restricted iframe history
    }
  }, []);

  const closeOverlayCleanly = useCallback((closeFn: () => void) => {
    closeFn();
    if (overlayHistoryDepthRef.current > 0) {
      overlayHistoryDepthRef.current -= 1;
      ignoringPopRef.current = true;
      try {
        window.history.back();
      } catch {
        ignoringPopRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (resultModalOpen) {
        overlayHistoryDepthRef.current = Math.max(
          0,
          overlayHistoryDepthRef.current - 1
        );
        setResultModalOpen(false);
        return;
      }
      if (labPadOpen) {
        overlayHistoryDepthRef.current = Math.max(
          0,
          overlayHistoryDepthRef.current - 1
        );
        setLabPadOpen(false);
        return;
      }
      if (!isLabCraftHistoryState(e.state) || e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [labPadOpen, resultModalOpen, onExit]);

  // Scene 1: Smooth vacuum pump liquid filtration loop (pure state updates)
  useEffect(() => {
    if (!state.vacuumPumpOn || state.funnelFillPct <= 0) return;
    const timer = window.setInterval(() => {
      setState((prev) => stepVacuumFiltration(prev, 12.5));
    }, 110);
    return () => window.clearInterval(timer);
  }, [state.vacuumPumpOn, state.funnelFillPct]);

  // Scene 1: Trigger audio/narration cleanly when filtration milestones complete
  const prevSampleFilteredRef = useRef(state.sampleFiltered);
  const prevRinseFilteredRef = useRef(state.rinseFiltered);
  useEffect(() => {
    if (state.sampleFiltered && !prevSampleFilteredRef.current) {
      labAudio.playGlassClink();
    }
    if (state.rinseFiltered && !prevRinseFilteredRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_sterility_filtered', lang);
    }
    prevSampleFilteredRef.current = state.sampleFiltered;
    prevRinseFilteredRef.current = state.rinseFiltered;
  }, [state.sampleFiltered, state.rinseFiltered, lang]);

  // Scene 3: Accelerated 14-day incubation progression loop (pure state updates)
  useEffect(() => {
    if (
      state.scene !== 'incubation' ||
      !state.incubationStarted ||
      state.incubationComplete
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setState((prev) => advanceIncubationDays(prev, 0.75));
    }, 105);
    return () => window.clearInterval(timer);
  }, [state.scene, state.incubationStarted, state.incubationComplete]);

  // Scene 3: Trigger audio/narration cleanly when 14-day incubation completes
  const prevIncubationCompleteRef = useRef(state.incubationComplete);
  useEffect(() => {
    if (state.incubationComplete && !prevIncubationCompleteRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_sterility_incubated', lang);
    }
    prevIncubationCompleteRef.current = state.incubationComplete;
  }, [state.incubationComplete, lang]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleSanitizeVial = useCallback(() => {
    if (state.vialSanitized) return;
    labAudio.playSuccess();
    setState((prev) => sanitizeInjectableVial(prev));
    showToast(
      'success',
      { ar: 'تم تعقيم سدادة الفايال بمسحة 70% IPA بنسبة 100% ✓', en: 'Vial septum 100% sanitized with 70% IPA swab ✓' }
    );
  }, [state.vialSanitized, isAr, showToast]);

  const handlePourSample = useCallback(() => {
    const res = pourSampleIntoFunnel(state);
    if (!res.accepted) return;
    setState(res.nextState);
    labAudio.playGlassClink();
    if (res.reason === 'unsterile-vial-risk') {
      logMistakeByCode?.('sterility-skipped-ipa-swab', {
        severity: 'critical',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'تم صب العينة الحقنية قبل مسح سدادة الفايال بكحول 70% IPA.',
          en: 'Injectable vial was poured into the funnel before disinfecting the septum with 70% IPA.',
        },
        whyThisHappened: {
          ar: 'إهمال تعقيم السدادة ينقل ملوثات السطح إلى الغشاء ويُحدث نمواً بكتيرياً إيجابياً كاذباً في FTM/TSB.',
          en: 'Unwiped septum flora enters the filtration funnel and generates false-positive turbidity in FTM/TSB.',
        },
        whatIsCorrect: {
          ar: 'امسح سدادة الفايال بمسحة 70% IPA بنسبة 100% واتركها تجف قبل الصب في القمع.',
          en: 'Scrub the vial rubber septum to 100% with the 70% IPA swab prior to pouring.',
        },
      });
      if (shouldShowAlert) {
        labAudio.playFailureTone();
        showToast(
          'warning',
          { ar: 'تحذير تعقيم: صببت الفايال قبل تعقيم السدادة بـ 70% IPA — خطر تلوث إيجابي كاذب!', en: 'Aseptic Breach: Vial poured before 70% IPA swab — false-positive contamination risk!' }
        );
      }
    } else {
      showToast(
        'info',
        { ar: 'تم صب العينة الحقنية — شغّل مفتاح التفريغ على الجهاز الآن.', en: 'Sample poured — flip the Vacuum Switch on the filtration manifold.' }
      );
    }
  }, [state, showToast, shouldShowAlert, logMistakeByCode]);

  const handlePourFluidA = useCallback(() => {
    const res = pourFluidARinse(state);
    if (!res.accepted) return;
    setState(res.nextState);
    labAudio.playGlassClink();
    showToast(
      'info',
      { ar: 'تم صب محلول Fluid A — شغّل مفتاح التفريغ لمعادلة المواد الحافظة.', en: 'Fluid A poured — flip the Vacuum Switch to flush preservatives.' }
    );
  }, [state, showToast]);

  const handleTogglePump = useCallback(() => {
    if (!state.vacuumPumpOn && state.funnelFillPct <= 0) {
      if (shouldShowAlert) {
        showToast(
          'warning',
          { ar: 'القمع فارغ — اسحب الفايال أو Fluid A لصب السائل أولاً.', en: 'Funnel is empty — drag the vial or Fluid A over the funnel to pour first.' }
        );
      }
      return;
    }
    labAudio.playClick();
    setState((prev) => toggleVacuumPump(prev));
  }, [state.vacuumPumpOn, state.funnelFillPct, showToast, shouldShowAlert]);

  const handleAdvanceToScene2 = useCallback(() => {
    const res = advanceToInoculationScene(state);
    if (!res.accepted) return;
    labAudio.playClick();
    if (res.skippedRinseWarning) {
      logMistakeByCode?.('sterility-skipped-fluid-a-rinse', {
        severity: 'critical',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'تم الانتقال من الترشيح دون غسل الغشاء بمحلول المعادلة Fluid A.',
          en: 'Advanced past filtration without rinsing the 0.45 µm membrane with sterile Fluid A.',
        },
        whyThisHappened: {
          ar: 'بقاء المواد الحافظة أو المضادات الميكروبية على الغشاء يثبط نمو الجراثيم الحية ويعطي سلبية كاذبة (False Negative).',
          en: 'Residual antimicrobial preservatives trapped on the filter inhibit viable microbes during the 14-day incubation, causing a false-negative result.',
        },
        whatIsCorrect: {
          ar: 'اسكب محلول Fluid A ورشّحه عبر الغشاء بعد تصفية العينة الحقنية لمعادلة المواد الحافظة وفق USP <71>.',
          en: 'Pour and filter sterile Fluid A after sample filtration to neutralize preservatives per USP <71>.',
        },
      });
      if (shouldShowAlert) {
        showToast(
          'warning',
          { ar: 'تنبيه SOP: تم تخطي غسيل Fluid A — قد تبقى مواد حافظة تسبب سلبية كاذبة!', en: 'SOP Caution: Fluid A rinse skipped — residual antimicrobials risk a false-negative!' }
        );
      }
    }
    setState(liftMembraneToCuttingPad(res.nextState));
  }, [state, showToast, shouldShowAlert, logMistakeByCode]);

  // ==================== SCENE 2 HANDLERS ====================
  const handleAdvanceCut = useCallback(
    (progress01: number) => {
      const next = advanceMembraneCut(state, progress01);
      setState(next);
      if (next.membraneSliced && !state.membraneSliced) {
        labAudio.playSuccess();
        showToast(
          'success',
          { ar: 'تم قص الغشاء لنصفين (A و B) — استخدم الملقط لنقلهما إلى FTM و TSB.', en: 'Membrane cleanly bisected (Half A & Half B) — transfer with Forceps into FTM & TSB.' }
        );
      }
    },
    [state, isAr, showToast]
  );

  const handleTransferHalf = useCallback(
    (half: 'half-1-ftm' | 'half-2-tsb') => {
      const next = transferMembraneHalf(state, half);
      if (next === state) return;
      setState(next);
      showToast(
        'success',
        { ar: half === 'half-1-ftm'
            ? 'تم غمر النصف A داخل أنبوب FTM (30–35 °C) ✓'
            : 'تم غمر النصف B داخل أنبوب TSB (20–25 °C) ✓', en: half === 'half-1-ftm'
            ? 'Half A transferred into FTM (30–35 °C) ✓'
            : 'Half B transferred into TSB (20–25 °C) ✓' }
      );
    },
    [state, isAr, showToast]
  );

  const handleProceedToIncubation = useCallback(() => {
    if (!isInoculationComplete(state)) return;
    labAudio.playClick();
    setState((prev) => enterIncubationScene(prev));
  }, [state]);

  // ==================== SCENE 3 HANDLERS ====================
  const handleAssignTubeToChamber = useCallback(
    (tube: 'ftm' | 'tsb', chamber: IncubatorChamberId) => {
      let next = assignTubeToIncubator(state, tube, chamber);
      if (next.ftmChamber !== null && next.tsbChamber !== null) {
        next = startSterilityIncubation(next);
      }
      setState(next);
      const chamberLabel =
        chamber === 'chamber-30-35'
          ? STERILITY_FTM_TEMP_RANGE
          : STERILITY_TSB_TEMP_RANGE;
      showToast(
        'info',
        { ar: `تم وضع أنبوب ${tube.toUpperCase()} داخل حاضنة ${chamberLabel}.`, en: `${tube.toUpperCase()} placed inside ${chamberLabel} incubator.` }
      );
    },
    [state, isAr, showToast]
  );

  const handleInspectTube = useCallback(
    (tube: SterilityTubeId, tiltDeg: number) => {
      setState((prev) => inspectSterilityTube(prev, tube, tiltDeg));
    },
    []
  );

  const handleSubmitVerdict = useCallback(
    (verdict: SterilityVerdictId) => {
      const res = evaluateSterilityRun(state, verdict);
      if (!res.incubationTempsOk) {
        logMistakeByCode?.('sterility-swapped-incubator-temps', {
          severity: 'major',
          stepNumber: 3,
          whatWentWrong: {
            ar: 'تم عكس درجات حرارة الحاضنات بين أنبوبي FTM و TSB.',
            en: 'Incubator temperatures were swapped between FTM and TSB tubes.',
          },
          whyThisHappened: {
            ar: 'يتطلب FTM حرارة 30–35 °C لنمو البكتيريا اللاهوائية والهوائية، بينما يتطلب TSB حرارة 20–25 °C لنمو الفطريات والخمائر.',
            en: 'FTM requires 30–35 °C for anaerobic/aerobic bacteria, whereas TSB requires 20–25 °C for fungi and yeasts per USP <71>.',
          },
          whatIsCorrect: {
            ar: 'ضع FTM في حاضنة 30–35 °C و TSB في حاضنة 20–25 °C لمدة 14 يوماً.',
            en: 'Assign FTM to 30–35 °C and TSB to 20–25 °C for the 14-day incubation.',
          },
        });
      }
      if (!res.passed) {
        logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
      }
      setState((prev) => ({ ...prev, submittedVerdict: verdict }));
      setEvaluation(res);
      setResultModalOpen(true);
      pushOverlayHistory();
      if (res.passed) {
        labAudio.playSuccess();
        void narrateCue('verdict_sterility_pass', lang);
      } else {
        labAudio.playError();
        void narrateCue('verdict_sterility_fail', lang);
      }
      onCompleted(res.accuracyScore, res.passed);
    },
    [state, pushOverlayHistory, lang, onCompleted, logMistakeByCode]
  );

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopAllLoops();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setState(createInitialSterilityState());
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [diagnostics]);

  const observations = useMemo(() => computeTubeObservations(state), [state]);
  const allInspected = areAllSterilityTubesInspected(state);
  const inoculationDone = isInoculationComplete(state);

  useEffect(() => {
    if (state.sampleFiltered || state.scene !== 'filtration') {
      markStepDone?.('sanitize-and-filter');
    }
    if (inoculationDone || state.scene === 'incubation') {
      markStepDone?.('rinse-and-fill-media');
    }
    if (state.submittedVerdict !== null && evaluation !== null) {
      markStepDone?.('incubate-14d-inspect');
    }
  }, [
    state.sampleFiltered,
    state.scene,
    inoculationDone,
    state.submittedVerdict,
    evaluation,
    markStepDone,
  ]);

  const goalText = useMemo(() => {
    if (state.scene === 'filtration') {
      if (!state.vialSanitized && !state.samplePoured) {
        return isAr
          ? '1. افرك سدادة الفايال بمسحة 70% IPA'
          : '1. Rub vial septum with 70% IPA swab';
      }
      if (!state.samplePoured) {
        return isAr
          ? '2. اسحب الفايال فوق القمع وأمِله للصبّ'
          : '2. Tilt & pour vial into 0.45 µm funnel';
      }
      if (!state.sampleFiltered) {
        return isAr
          ? '3. شغّل مفتاح التفريغ على الجهاز'
          : '3. Flip Vacuum Switch on filtration unit';
      }
      if (!state.rinsePoured) {
        return isAr
          ? '4. اسكب محلول Fluid A فوق القمع'
          : '4. Tilt & pour Fluid A rinse solution';
      }
      if (!state.rinseFiltered) {
        return isAr
          ? '5. شغّل مفتاح التفريغ لتصفية Fluid A'
          : '5. Flip Vacuum Switch to filter Fluid A';
      }
      return isAr ? 'اكتمل الترشيح — انتقل لقص الغشاء' : 'Filtration complete — bisect membrane';
    }

    if (state.scene === 'inoculation') {
      if (!state.membraneSliced) {
        return isAr
          ? '1. اسحب المقص عبر منتصف غشاء 0.45 µm'
          : '1. Drag Scissors across membrane center';
      }
      if (!inoculationDone) {
        return isAr
          ? '2. انقل النصفين بالملقط إلى FTM و TSB'
          : '2. Drag halves with Forceps to FTM & TSB';
      }
      return isAr ? 'تم التلقيح — انتقل لحضن 14 يوماً' : 'Inoculated — enter 14-day incubation';
    }

    if (state.ftmChamber === null || state.tsbChamber === null) {
      return isAr
        ? '1. اسحب FTM (30–35 °C) و TSB (20–25 °C) للحاضنات'
        : '1. Drag FTM (30–35 °C) & TSB (20–25 °C) to incubators';
    }
    if (!state.incubationComplete) {
      return isAr
        ? `حضن 14 يوماً — اليوم ${Math.round(state.incubationDay)} / 14`
        : `14-Day Incubation — Day ${Math.round(state.incubationDay)} / 14`;
    }
    if (!allInspected) {
      return isAr
        ? '2. المس وأمِل كل أنبوب لفحص العكارة'
        : '2. Touch & tilt each tube to check turbidity';
    }
    return isAr ? '3. أصدر قرار العقامة (PASS / FAIL)' : '3. Submit Sterility Verdict (PASS / FAIL)';
  }, [state, isAr, inoculationDone, allInspected]);

  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }

    const clarityLabel = (obs: TubeClarityObservation) => {
      if (obs === 'clear') return isAr ? 'شفاف (Clear)' : 'Clear';
      if (obs === 'turbid-pellicle') return isAr ? 'عكارة + غشاء' : 'Turbid + Pellicle';
      return isAr ? 'عكارة + راسب' : 'Turbid + Sediment';
    };

    const rows: StudioComparisonRow[] = [
      {
        id: 'ipa',
        parameter: isAr ? 'تعقيم الفايال بـ 70% IPA' : '70% IPA Vial Disinfection',
        target: isAr ? 'قبل الفتح' : 'Before opening',
        yours: evaluation.disinfectionOk
          ? isAr
            ? 'مُعقّم'
            : 'Sanitized'
          : isAr
            ? 'تم تخطيه'
            : 'Skipped',
        inSpec: evaluation.disinfectionOk,
        monoValues: false,
      },
      {
        id: 'rinse',
        parameter: isAr ? 'غسيل المعادلة (Fluid A)' : 'Fluid A Neutralizing Rinse',
        target: isAr ? 'مرشّح بعد العينة' : 'Filtered post-sample',
        yours: evaluation.rinseOk
          ? isAr
            ? 'مكتمل'
            : 'Completed'
          : isAr
            ? 'تم تخطيه'
            : 'Skipped',
        inSpec: evaluation.rinseOk,
        monoValues: false,
      },
      {
        id: 'temps',
        parameter: isAr ? 'حرارة الحاضنات (FTM / TSB)' : 'Incubator Temps (FTM / TSB)',
        target: '30–35 / 20–25 °C',
        yours: `${state.ftmChamber === 'chamber-30-35' ? '30–35' : '20–25'} / ${state.tsbChamber === 'chamber-20-25' ? '20–25' : '30–35'} °C`,
        inSpec: evaluation.incubationTempsOk,
        monoValues: true,
      },
      {
        id: 'ftm-clarity',
        parameter: isAr ? 'نتيجة أنبوب FTM (اليوم 14)' : 'FTM Tube (Day 14)',
        target:
          evaluation.trueBatchVerdict === 'pass'
            ? isAr
              ? 'شفاف'
              : 'Clear'
            : isAr
              ? 'رصد العكارة'
              : 'Detect growth',
        yours: clarityLabel(evaluation.observations.ftm),
        inSpec:
          !evaluation.observations.falsePositiveFromSkippedIpa &&
          !evaluation.observations.falseNegativeFromSkippedRinse,
        monoValues: false,
      },
      {
        id: 'tsb-clarity',
        parameter: isAr ? 'نتيجة أنبوب TSB (اليوم 14)' : 'TSB Tube (Day 14)',
        target:
          evaluation.trueBatchVerdict === 'pass'
            ? isAr
              ? 'شفاف'
              : 'Clear'
            : isAr
              ? 'رصد العكارة'
              : 'Detect growth',
        yours: clarityLabel(evaluation.observations.tsb),
        inSpec: !evaluation.observations.falseNegativeFromSkippedRinse,
        monoValues: false,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'قرار مراقبة الجودة' : 'QC Release Verdict',
        target:
          evaluation.expectedObservedVerdict === 'pass'
            ? isAr
              ? 'عقيم (PASS)'
              : 'Sterile (PASS)'
            : isAr
              ? 'ملوث (FAIL)'
              : 'Non-Sterile (FAIL)',
        yours:
          evaluation.submittedVerdict === 'pass'
            ? isAr
              ? 'عقيم (PASS)'
              : 'Sterile (PASS)'
            : isAr
              ? 'ملوث (FAIL)'
              : 'Non-Sterile (FAIL)',
        inSpec: evaluation.verdictMatchesObserved,
        monoValues: false,
      },
    ];

    const diags: StudioDiagnosisItem[] = [];
    if (evaluation.passed) {
      diags.push({
        id: 'pass-summary',
        severity: 'success',
        title: isAr
          ? 'تطبيق مثالي لدستور الأدوية USP <71> / EP 2.6.1'
          : 'Textbook USP <71> / EP 2.6.1 Execution',
        body: isAr
          ? 'أدّيت جميع خطوات التعقيم والترشيح والغسيل بمحلول Fluid A والقص المعقّم والحضن المزدوج بدقة كاملة، وأصدرت قرار العقامة الصحيح.'
          : 'You completed 70% IPA disinfection, 0.45 µm filtration, Fluid A preservative neutralization, sterile membrane bisection, and dual-temperature incubation accurately.',
      });
    }
    if (!evaluation.disinfectionOk) {
      diags.push({
        id: 'err-ipa',
        severity: 'error',
        title: isAr
          ? 'تخطي تعقيم السدادة بـ 70% IPA (خطر إيجابية كاذبة)'
          : 'Skipped 70% IPA Septum Disinfection (False-Positive Risk)',
        body: isAr
          ? 'صب العينة دون فرك سدادة الفايال بمسحة 70% IPA ينقل الجراثيم السطحية إلى القمع ويسبب تلوثاً إيجابياً كاذباً.'
          : 'Pouring before scrubbing the rubber stopper with 70% IPA transfers surface flora into the funnel and risks a false-positive contamination.',
      });
    }
    if (!evaluation.rinseOk) {
      diags.push({
        id: 'err-rinse',
        severity: 'error',
        title: isAr
          ? 'تخطي غسيل Fluid A (خطر سلبية كاذبة)'
          : 'Skipped Fluid A Rinse (False-Negative Trap)',
        body: isAr
          ? 'إهمال غسيل الغشاء بمحلول Fluid A يترك بقايا المواد الحافظة على الغشاء فتثبّط نمو الجراثيم وتخفي التلوث.'
          : 'Skipping sterile Fluid A leaves antimicrobial preservatives trapped on the membrane, suppressing microbial growth and masking contamination.',
      });
    }
    if (!evaluation.incubationTempsOk) {
      diags.push({
        id: 'err-temps',
        severity: 'warning',
        title: isAr
          ? 'تبديل حرارة الحاضنتين (FTM / TSB)'
          : 'Swapped Incubator Temperatures (FTM / TSB)',
        body: isAr
          ? 'وفق USP <71> يُحضن FTM عند 30–35 °C ويُحضن TSB عند 20–25 °C.'
          : 'Per USP <71>, FTM must incubate at 30–35 °C and TSB at 20–25 °C.',
      });
    }
    if (!evaluation.verdictMatchesObserved) {
      diags.push({
        id: 'err-verdict',
        severity: 'error',
        title: isAr
          ? 'عدم تطابق قرار العقامة مع قراءة الأنابيب'
          : 'QC Verdict Mismatches Visual Turbidity Reading',
        body: isAr
          ? 'ظهور أي عكارة أو راسب أو غشاء في FTM أو TSB يستوجب رفض التشغيلة (FAIL)، والصفاء التام يستوجب القبول (PASS).'
          : 'Any turbidity, sediment, or pellicle in FTM or TSB requires Non-Sterile FAIL; crystal-clear tubes correspond to Sterile PASS.',
      });
    }

    return { resultRows: rows, resultDiagnoses: diags };
  }, [evaluation, isAr, state.ftmChamber, state.tsbChamber]);

  const sceneSteps: Array<{
    id: SterilityState['scene'];
    num: string;
    ar: string;
    en: string;
  }> = [
    { id: 'filtration', num: '1', ar: 'الترشيح و Fluid A', en: 'Filtration' },
    { id: 'inoculation', num: '2', ar: 'القص والتلقيح', en: 'Cut & Media' },
    { id: 'incubation', num: '3', ar: 'حضن 14 يوماً', en: '14-Day Read' },
  ];

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (resultModalOpen || labPadOpen) return null;

    if (state.scene === 'filtration') {
      if (!state.vialSanitized) {
        return {
          stepKey: 'ster-sanitize',
          fromSelector: '[data-testid="sterility-swab-tool"]',
          toSelector: '[data-testid="sterility-vial-tool"]',
          actionType: 'drag',
          label: isAr ? 'عقّم الفيال' : 'Sanitize vial',
        };
      }
      if (!state.samplePoured) {
        return {
          stepKey: 'ster-pour-sample',
          fromSelector: '[data-testid="sterility-vial-tool"]',
          toSelector: '[data-testid="sterility-funnel-target"]',
          actionType: 'drag',
          label: isAr ? 'اسكب العينة' : 'Pour sample',
        };
      }
      if (!state.sampleFiltered && !state.vacuumPumpOn) {
        return {
          stepKey: 'ster-pump-1',
          fromSelector: '[data-testid="sterility-vacuum-switch"]',
          actionType: 'tap',
          label: isAr ? 'شغّل التفريغ' : 'Start vacuum',
        };
      }
      if (state.sampleFiltered && !state.rinsePoured) {
        return {
          stepKey: 'ster-pour-fluida',
          fromSelector: '[data-testid="sterility-fluida-tool"]',
          toSelector: '[data-testid="sterility-funnel-target"]',
          actionType: 'drag',
          label: isAr ? 'اشطف بـ Fluid A' : 'Rinse Fluid A',
        };
      }
      if (state.rinsePoured && !state.rinseFiltered && !state.vacuumPumpOn) {
        return {
          stepKey: 'ster-pump-2',
          fromSelector: '[data-testid="sterility-vacuum-switch"]',
          actionType: 'tap',
          label: isAr ? 'شغّل التفريغ' : 'Start vacuum',
        };
      }
      if (state.rinseFiltered) {
        return {
          stepKey: 'ster-to-s2',
          fromSelector: '[data-testid="sterility-to-scene2-btn"]',
          actionType: 'tap',
          label: isAr ? 'التالي: القص' : 'Next: Cut',
        };
      }
      return null;
    }

    if (state.scene === 'inoculation') {
      if (!state.membraneSliced) {
        return {
          stepKey: 'ster-cut',
          fromSelector: '[data-testid="sterility-scissors-tool"]',
          toSelector: '[data-testid="sterility-cutting-pad"]',
          actionType: 'drag',
          label: isAr ? 'قص الغشاء' : 'Cut filter',
        };
      }
      if (!state.half1InFtm) {
        return {
          stepKey: 'ster-half-ftm',
          fromSelector: '[data-testid="sterility-membrane-half-a"]',
          toSelector: '[data-testid="sterility-tube-ftm"]',
          actionType: 'drag',
          label: isAr ? 'انقل لـ FTM' : 'To FTM',
        };
      }
      if (!state.half2InTsb) {
        return {
          stepKey: 'ster-half-tsb',
          fromSelector: '[data-testid="sterility-membrane-half-b"]',
          toSelector: '[data-testid="sterility-tube-tsb"]',
          actionType: 'drag',
          label: isAr ? 'انقل لـ TSB' : 'To TSB',
        };
      }
      return {
        stepKey: 'ster-to-s3',
        fromSelector: '[data-testid="sterility-to-scene3-btn"]',
        actionType: 'tap',
        label: isAr ? 'التالي: الحضن' : 'Next: Incubate',
      };
    }

    if (!state.ftmChamber) {
      return {
        stepKey: 'ster-inc-ftm',
        fromSelector: '[data-testid="sterility-s3-tube-ftm"]',
        toSelector: '[data-testid="sterility-incubator-30-35"]',
        actionType: 'drag',
        label: isAr ? 'حضن 30–35°C' : '30–35°C',
      };
    }
    if (!state.tsbChamber) {
      return {
        stepKey: 'ster-inc-tsb',
        fromSelector: '[data-testid="sterility-s3-tube-tsb"]',
        toSelector: '[data-testid="sterility-incubator-20-25"]',
        actionType: 'drag',
        label: isAr ? 'حضن 20–25°C' : '20–25°C',
      };
    }
    if (state.incubationComplete && !areAllSterilityTubesInspected(state)) {
      const nextTube: SterilityTubeId = !state.inspectedTubes.ftm
        ? 'ftm'
        : !state.inspectedTubes.tsb
          ? 'tsb'
          : 'neg-ctrl';
      return {
        stepKey: `ster-inspect-${nextTube}`,
        fromSelector: `[data-testid="sterility-s3-tube-${nextTube}"]`,
        actionType: 'tap',
        label: isAr ? 'افحص العكارة' : 'Inspect',
      };
    }
    if (state.incubationComplete && state.submittedVerdict === null) {
      return {
        stepKey: 'ster-verdict',
        fromSelector: '[data-testid="sterility-verdict-pass-btn"]',
        actionType: 'tap',
        label: isAr ? 'سجّل القرار' : 'Submit verdict',
      };
    }
    return null;
  }, [isAr, labPadOpen, resultModalOpen, state]);

  return (
    <div
      data-testid="sterility-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={
          <ShieldCheck
            className="w-3.5 h-3.5 text-sky-400 shrink-0"
            aria-hidden="true"
          />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="sterility-back-btn"
        resetTestId="sterility-reset-btn"
        goalTestId="sterility-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="sterility-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              setLabPadOpen(true);
              pushOverlayHistory();
            }}
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-400/70 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-transform duration-150 active:scale-95"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* COMPACT 3-SCENE STEP INDICATOR */}
      <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
          {sceneSteps.map((step) => {
            const isCurrent = state.scene === step.id;
            const isPast =
              (step.id === 'filtration' && state.scene !== 'filtration') ||
              (step.id === 'inoculation' && state.scene === 'incubation');
            return (
              <div
                key={step.id}
                data-testid={`sterility-step-${step.id}`}
                className={`px-2.5 py-1 rounded-xl text-[10.5px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isCurrent
                    ? 'bg-sky-600 text-white shadow-xs'
                    : isPast
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'text-slate-500'
                }`}
              >
                <span
                  dir="ltr"
                  className={`w-4 h-4 rounded-full font-lab-mono text-[10px] flex items-center justify-center shrink-0 ${
                    isCurrent
                      ? 'bg-white/20 text-white'
                      : isPast
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isPast ? '✓' : step.num}
                </span>
                <span>{isAr ? step.ar : step.en}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* FLOATING TOAST NOTIFICATION */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="sterility-toast"
          className={`fixed bottom-16 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
            toast.tone === 'success'
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : toast.tone === 'warning'
                ? 'bg-amber-400 border-amber-600 text-slate-950'
                : toast.tone === 'error'
                  ? 'bg-rose-600 border-rose-700 text-white'
                  : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* MAIN TACTILE WORKBENCH STAGE */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-3 sm:px-6 pb-2 pt-1">
        {state.scene === 'filtration' && (
          <SterilityScene1Filtration
            state={state}
            onSanitizeVial={handleSanitizeVial}
            onPourSample={handlePourSample}
            onPourFluidA={handlePourFluidA}
            onTogglePump={handleTogglePump}
            onAdvanceToScene2={handleAdvanceToScene2}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {state.scene === 'inoculation' && (
          <SterilityScene2Inoculation
            state={state}
            onAdvanceCut={handleAdvanceCut}
            onTransferHalf={handleTransferHalf}
            onProceedToIncubation={handleProceedToIncubation}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {state.scene === 'incubation' && (
          <SterilityScene3Incubation
            state={state}
            observations={observations}
            onAssignTubeToChamber={handleAssignTubeToChamber}
            onInspectTube={handleInspectTube}
            onSubmitVerdict={handleSubmitVerdict}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <SterilityLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="sterility-membrane-filtration"
          testId="sterility-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? '+380 XP' : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير اختبار العقامة (USP <71>) — مطابق ✓'
                : 'USP <71> Sterility Report — Passed ✓'
              : isAr
                ? 'تقرير اختبار العقامة (USP <71>) — يتطلب مراجعة'
                : 'USP <71> Sterility Report — Review Needed'
          }
          subtitle={
            isAr
              ? `التشغيلة ${state.batchId} · قرارك: ${evaluation.submittedVerdict === 'pass' ? 'عقيم (PASS)' : 'ملوث (FAIL)'}`
              : `Batch ${state.batchId} · Your Verdict: ${evaluation.submittedVerdict === 'pass' ? 'Sterile (PASS)' : 'Non-Sterile (FAIL)'}`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={STERILITY_COMPENDIAL_REFERENCE}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            handleReset();
          }}
          onBack={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            onExit();
          }}
          retryLabel={isAr ? 'إعادة التجربة بعينة جديدة' : 'Retry with New Batch'}
          backLabel={isAr ? 'العودة إلى قائمة التجارب' : 'Return to Lab Catalog'}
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
        labelDir={isAr ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="sterility-ghost-cue"
      />
    </div>
  );
}

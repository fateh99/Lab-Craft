import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Info,
  XCircle,
} from 'lucide-react';
import {
  ELISA_COMPENDIAL_REFERENCE,
  ELISA_NC_MAX_VALID_OD,
  ELISA_PC_MIN_VALID_OD,
  ELISA_REQUIRED_WASH_CYCLES,
  ELISA_WAVELENGTH_NM,
  ElisaReagentId,
  ElisaScene,
  ElisaVerdictId,
  ElisaWellId,
  SandwichElisaEvaluationResult,
  SandwichElisaState,
  advanceToColorimetryScene,
  advanceToReaderScene,
  aspirateReagent,
  attachFreshTip,
  completeReaderScan,
  createInitialElisaState,
  dispenseColorReagentIntoWell,
  dispenseIntoWell,
  ejectPipetteTip,
  evaluateSandwichElisaRun,
  insertStripIntoReader,
  isStopDispensedAll,
  performWashCycle,
  selectColorReagent,
  selectElisaTool,
  stepDarkIncubation,
  stepIncubation37,
} from '../../engine/sandwichElisaEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import { StudioTopBar } from '../studio/StudioTopBar';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { SandwichElisaLabPadModal } from './SandwichElisaLabPadModal';
import { SandwichElisaScene1 } from './SandwichElisaScene1';
import { SandwichElisaScene2 } from './SandwichElisaScene2';
import { SandwichElisaScene3 } from './SandwichElisaScene3';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';

export interface SandwichElisaWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

/**
 * Hands-on 3-Scene Clinical & Biopharma Immunoassay Simulation:
 * Sandwich ELISA (USP <1103> / ISO 15189 / CLSI EP12).
 * Strict 100dvh zero-scroll Single-Hero Tactile Studio, 100% brand-neutral & bilingual.
 */
export function SandwichElisaWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: SandwichElisaWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<SandwichElisaState>(() =>
    createInitialElisaState()
  );
  const [incubating37, setIncubating37] = useState(false);
  const [darkIncubating, setDarkIncubating] = useState(false);
  const [scanningReader, setScanningReader] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] =
    useState<SandwichElisaEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const hasNarratedWashedRef = useRef(false);
  const hasNarratedStoppedRef = useRef(false);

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
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Cleanup audio & voiceover on unmount
  useEffect(() => {
    return () => {
      labAudio.stopAllLoops();
      stopNarration();
    };
  }, []);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'elisa_overlay'),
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
      if (!isLabCraftHistoryState(e.state) || e.state.depth <= 0) {
        onExit();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [resultModalOpen, labPadOpen, onExit]);

  // Scene 1: Accelerated 37 °C incubation timer
  useEffect(() => {
    if (!incubating37 || state.incubation37Complete) {
      if (state.incubation37Complete && incubating37) {
        setIncubating37(false);
        labAudio.playSterileChime();
        showToast(
          'success',
          { ar: 'اكتمل الحضن عند 37 °C! نفّذ الآن 3 دورات غسيل بمحلول Wash Buffer', en: '37 °C incubation complete! Perform 3 plate wash cycles now' }
        );
      }
      return;
    }
    const timer = window.setInterval(() => {
      labAudio.playClockTick(1.1);
      setState((prev) => stepIncubation37(prev, 0.14));
    }, 180);
    return () => window.clearInterval(timer);
  }, [incubating37, state.incubation37Complete, isAr, showToast]);

  // Scene 1: Voiceover cue once 3 clean washes complete
  useEffect(() => {
    if (
      state.washCycles >= ELISA_REQUIRED_WASH_CYCLES &&
      !hasNarratedWashedRef.current
    ) {
      hasNarratedWashedRef.current = true;
      labAudio.playSuccess();
      showToast(
        'success',
        { ar: 'اكتملت 3 دورات غسيل نظيفة! انتقل الآن إلى ركيزة TMB اللونية', en: '3 clean wash cycles complete! Proceed to TMB chromogenic substrate' }
      );
      if (!muted) {
        void narrateCue('step_elisa_washed', lang);
      }
    }
  }, [state.washCycles, isAr, lang, muted, showToast]);

  // Scene 2: Accelerated 15-min Dark Incubation (Clear -> Deep Royal Blue)
  useEffect(() => {
    if (!darkIncubating || state.darkIncubationComplete) {
      if (state.darkIncubationComplete && darkIncubating) {
        setDarkIncubating(false);
        labAudio.playSterileChime();
        showToast(
          'success',
          { ar: 'اكتمل تطوّر اللون الأزرق! أضف الآن 50 µL من 1M H₂SO₄ لإيقاف التفاعل', en: 'Blue chromophore developed! Dispense 50 µL of 1M H₂SO₄ Stop Solution into all 4 wells' }
        );
      }
      return;
    }
    const timer = window.setInterval(() => {
      labAudio.playClockTick(1.0);
      setState((prev) => stepDarkIncubation(prev, 0.125));
    }, 180);
    return () => window.clearInterval(timer);
  }, [darkIncubating, state.darkIncubationComplete, isAr, showToast]);

  // Scene 2: Voiceover cue once all 4 wells receive Stop Solution (Blue -> Yellow)
  const stopAllDone = isStopDispensedAll(state);
  useEffect(() => {
    if (
      (state.wells.nc.sampleAdded &&
        state.wells.pc.sampleAdded &&
        state.wells.sample.sampleAdded) ||
      state.scene !== 'pipetting'
    ) {
      markStepDone?.('dispense-controls-sample');
    }
    if (
      (state.wells.nc.hrpAdded &&
        state.wells.pc.hrpAdded &&
        state.wells.sample.hrpAdded &&
        state.washCycles >= ELISA_REQUIRED_WASH_CYCLES) ||
      state.scene !== 'pipetting'
    ) {
      markStepDone?.('hrp-and-3x-wash');
    }
    if (stopAllDone || state.scene === 'reader') {
      markStepDone?.('tmb-and-stop');
    }
    if (evaluation !== null) {
      markStepDone?.('read-450-verdict');
    }
  }, [
    state.wells.nc.sampleAdded,
    state.wells.pc.sampleAdded,
    state.wells.sample.sampleAdded,
    state.wells.nc.hrpAdded,
    state.wells.pc.hrpAdded,
    state.wells.sample.hrpAdded,
    state.washCycles,
    state.scene,
    stopAllDone,
    evaluation,
    markStepDone,
  ]);

  useEffect(() => {
    if (stopAllDone && !hasNarratedStoppedRef.current) {
      hasNarratedStoppedRef.current = true;
      labAudio.playSuccess();
      showToast(
        'success',
        { ar: 'تحوّل فوري إلى الأصفر الساطع! أدخل الشريط الآن في قارئ الإليزا عند 450 nm', en: 'Instant shift to bright yellow! Proceed to the 450 nm Microplate Reader' }
      );
      if (!muted) {
        void narrateCue('step_elisa_stopped', lang);
      }
    }
  }, [stopAllDone, isAr, lang, muted, showToast]);

  // Scene 3: 450 nm Optical Reader Sweep
  useEffect(() => {
    if (!scanningReader || state.readerScanComplete) return;
    const timer = window.setTimeout(() => {
      setScanningReader(false);
      setState((prev) => completeReaderScan(prev));
      labAudio.playSterileChime();
      showToast(
        'success',
        { ar: 'اكتملت قراءة OD 450 nm — قارن العينة بالعتبة (Cut-Off) وأصدر الحكم السريري', en: '450 nm OD scan complete — compare Sample S against Cut-Off and submit your verdict' }
      );
    }, 850);
    return () => window.clearTimeout(timer);
  }, [scanningReader, state.readerScanComplete, isAr, showToast]);

  const handleReset = useCallback(() => {
    labAudio.stopAllLoops();
    stopNarration();
    diagnostics?.resetDiagnostics();
    hasNarratedWashedRef.current = false;
    hasNarratedStoppedRef.current = false;
    setIncubating37(false);
    setDarkIncubating(false);
    setScanningReader(false);
    setEvaluation(null);
    setResultModalOpen(false);
    setState(createInitialElisaState());
    showToast(
      'info',
      { ar: 'تم تجهيز عينة مريض جديدة وشريط إليزا معقّم', en: 'New randomized patient specimen and fresh ELISA strip initialized' }
    );
  }, [diagnostics, showToast]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleAttachFreshTip = useCallback(() => {
    labAudio.playPipetteSnap();
    setState((prev) => attachFreshTip(prev));
  }, []);

  const handleEjectTip = useCallback(() => {
    labAudio.playTipEject();
    setState((prev) => ejectPipetteTip(prev));
  }, []);

  const handleAspirate = useCallback(
    (reagent: ElisaReagentId) => {
      setState((prev) => {
        const res = aspirateReagent(prev, reagent);
        if (!res.accepted) {
          labAudio.playFailureTone();
          if (res.warning === 'need-pipette' || res.warning === 'need-tip') {
            showToast(
              'warning',
              { ar: 'ركّب طرف ماصة معقّم جديد أولاً من الشريط السفلي', en: 'Mount a fresh sterile pipette tip first from the bottom dock' }
            );
          } else if (res.warning === 'need-samples-first') {
            showToast(
              'warning',
              { ar: 'وزّع NC و PC وعينة المريض (S) أولاً قبل سحب إنزيم HRP', en: 'Dispense NC, PC, and Patient Sample (S) first before aspirating HRP' }
            );
          }
          return res.nextState;
        }

        if (res.warning === 'tip-cross-contamination') {
          logMistakeByCode?.('elisa-carryover-or-wash', { stepNumber: 1 });
          if (shouldShowAlert) {
            labAudio.playOverpressureAlarm();
            showToast(
              'error',
              { ar: 'تحذير تلوث متبادل! استخدام نفس الطرف بعد العينة الموجبة لوّث الشاهد السالب (NC) وسيبطل الفحص!', en: 'Cross-contamination alert! Reusing a positive tip contaminated NC and will invalidate the assay!' }
            );
          } else {
            labAudio.playLiquidDrop();
          }
        } else if (res.warning === 'tip-reused') {
          logMistakeByCode?.('elisa-carryover-or-wash', { stepNumber: 1 });
          if (shouldShowAlert) {
            labAudio.playFailureTone();
            showToast(
              'warning',
              { ar: 'تنبيه SOP: أعدت استخدام طرف مستعمل لكاشف مختلف — اطرد الطرف دائماً بين الكواشف!', en: 'SOP Warning: Reused a contaminated tip across reagents — always eject tips between reagents!' }
            );
          } else {
            labAudio.playLiquidDrop();
          }
        } else {
          labAudio.playLiquidDrop();
        }
        return res.nextState;
      });
    },
    [showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleDispenseWell = useCallback(
    (wellId: ElisaWellId) => {
      setState((prev) => {
        const res = dispenseIntoWell(prev, wellId);
        if (!res.accepted) {
          labAudio.playFailureTone();
          if (res.warning === 'need-pipette' || res.warning === 'need-tip') {
            showToast(
              'warning',
              { ar: 'ركّب طرفاً معقّماً واسحب الكاشف أولاً', en: 'Attach a fresh sterile tip and aspirate a reagent first' }
            );
          } else if (res.warning === 'need-reagent') {
            showToast(
              'warning',
              { ar: 'انقر على أحد أنابيب الكواشف (NC أو PC أو S أو HRP) للسحب أولاً', en: 'Tap a reagent tube (NC, PC, S, or HRP) to aspirate first' }
            );
          } else if (res.warning === 'blank-no-sample') {
            showToast(
              'info',
              { ar: 'البئر Blank يبقى فارغاً حتى مرحلة ركيزة TMB ومحلول الإيقاف', en: 'Blank well stays empty until TMB substrate and Stop Solution' }
            );
          } else if (res.warning === 'wrong-well') {
            showToast(
              'warning',
              { ar: 'هذا الكاشف مخصّص لبئر آخر — طابق اسم الكاشف مع البئر', en: 'Mismatch: dispense each reagent into its matching well' }
            );
          }
          return res.nextState;
        }

        if (res.warning === 'tip-cross-contamination') {
          logMistakeByCode?.('elisa-carryover-or-wash', { stepNumber: 1 });
          if (shouldShowAlert) {
            labAudio.playOverpressureAlarm();
            showToast(
              'error',
              { ar: 'تلوّث الشاهد السالب (NC) بمستضد موجب! سيظهر إيجابياً كاذباً في قارئ 450 nm', en: 'Negative Control (NC) cross-contaminated! Expect an INVALID high NC readout at 450 nm' }
            );
          } else {
            labAudio.playLiquidDrop();
          }
        } else {
          labAudio.playLiquidDrop();
        }
        return res.nextState;
      });
    },
    [showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleStartIncubation37 = useCallback(() => {
    labAudio.playUvSwitch(true);
    setIncubating37(true);
  }, []);

  const handleSelectWasher = useCallback(() => {
    labAudio.playClick();
    setState((prev) => selectElisaTool(prev, 'washer'));
    showToast(
      'info',
      { ar: 'تم تجهيز زجاجة الغسيل — انقر «تنفيذ دورة غسيل» أو انقر على الصفيحة 3 مرات', en: 'Plate Washer armed — tap Run Wash Cycle (or tap the strip) 3 times' }
    );
  }, [isAr, showToast]);

  const handlePerformWashCycle = useCallback(() => {
    setState((prev) => {
      const res = performWashCycle(prev);
      if (res.accepted) {
        labAudio.playLiquidPour();
      } else {
        labAudio.playFailureTone();
      }
      return res.nextState;
    });
  }, []);

  const handleProceedToColorimetry = useCallback(() => {
    setState((prev) => {
      const res = advanceToColorimetryScene(prev);
      if (!res.accepted) {
        labAudio.playFailureTone();
        return res.nextState;
      }
      if (res.warning === 'incomplete-wash-warning') {
        logMistakeByCode?.('elisa-carryover-or-wash', { stepNumber: 2 });
        if (shouldShowAlert) {
          labAudio.playOverpressureAlarm();
          showToast(
            'error',
            { ar: 'تحذير غسيل غير مكتمل! بقاء إنزيم HRP الحر سيسبب تلوّناً خلفياً وإيجابية كاذبة في NC!', en: 'Incomplete wash warning! Unbound HRP left in wells will cause false-positive NC background!' }
          );
        } else {
          labAudio.playClick();
        }
      } else {
        labAudio.playClick();
      }
      return res.nextState;
    });
  }, [showToast, logMistakeByCode, shouldShowAlert]);

  // ==================== SCENE 2 HANDLERS ====================
  const handleSelectColorReagent = useCallback((reagent: 'tmb' | 'stop') => {
    labAudio.playClick();
    setState((prev) => selectColorReagent(prev, reagent));
  }, []);

  const handleDispenseColorWell = useCallback(
    (wellId: ElisaWellId) => {
      setState((prev) => {
        const res = dispenseColorReagentIntoWell(prev, wellId);
        if (!res.accepted) {
          labAudio.playFailureTone();
          if (res.warning === 'need-dark-incubation') {
            showToast(
              'warning',
              { ar: 'نفّذ الحضن المظلم (15 دقيقة) أولاً قبل إضافة محلول الإيقاف H₂SO₄', en: 'Complete the 15-min Dark Incubation first before adding Stop Solution' }
            );
          }
          return res.nextState;
        }
        labAudio.playLiquidDrop();
        return res.nextState;
      });
    },
    [isAr, showToast]
  );

  const handleStartDarkIncubation = useCallback(() => {
    labAudio.playUvSwitch(true);
    setDarkIncubating(true);
  }, []);

  const handleProceedToReader = useCallback(() => {
    setState((prev) => {
      const res = advanceToReaderScene(prev);
      if (res.accepted) {
        labAudio.playClick();
      } else {
        labAudio.playFailureTone();
      }
      return res.nextState;
    });
  }, []);

  // ==================== SCENE 3 HANDLERS ====================
  const handleInsertStrip = useCallback(() => {
    labAudio.playGlassClink();
    setState((prev) => insertStripIntoReader(prev));
    setScanningReader(true);
  }, []);

  const handleSubmitVerdict = useCallback(
    (verdict: ElisaVerdictId) => {
      const result = evaluateSandwichElisaRun(state, verdict);
      if (!result.passed) {
        logMistakeByCode?.(
          !result.tipHygieneOk || !result.washCompleteOk
            ? 'elisa-carryover-or-wash'
            : 'wrong-submission-verdict',
          { stepNumber: 4 }
        );
      }
      setState((prev) => ({ ...prev, submittedVerdict: verdict }));
      setEvaluation(result);
      setResultModalOpen(true);
      pushOverlayHistory();
      onCompleted(result.accuracyScore, result.passed);

      if (result.passed) {
        labAudio.playSuccessFanfare();
        if (!muted) {
          void narrateCue('verdict_elisa_pass', lang);
        }
      } else {
        labAudio.playFailureTone();
        if (!muted) {
          void narrateCue('verdict_elisa_fail', lang);
        }
      }
    },
    [state, pushOverlayHistory, onCompleted, muted, lang, logMistakeByCode]
  );

  // ==================== RESULT MODAL TABLE & DIAGNOSIS ====================
  const verdictLabel = useCallback(
    (v: ElisaVerdictId) => {
      if (v === 'positive') return isAr ? 'إيجابي / POSITIVE' : 'POSITIVE';
      if (v === 'negative') return isAr ? 'سلبي / NEGATIVE' : 'NEGATIVE';
      return isAr ? 'غير صالح / INVALID' : 'INVALID';
    },
    [isAr]
  );

  const comparisonRows = useMemo<StudioComparisonRow[]>(() => {
    if (!evaluation) return [];
    const { od } = evaluation;
    return [
      {
        id: 'od-blank',
        parameter: isAr ? 'Blank (OD 450 nm)' : 'Blank Well (OD 450 nm)',
        target: '< 0.120',
        yours: od.blank.toFixed(3),
        inSpec: od.blank < 0.12,
      },
      {
        id: 'od-nc',
        parameter: isAr ? 'الشاهد السالب NC (450 nm)' : 'Negative Control NC (450 nm)',
        target: `< ${ELISA_NC_MAX_VALID_OD.toFixed(3)}`,
        yours: od.nc.toFixed(3),
        inSpec: od.ncValid,
      },
      {
        id: 'od-pc',
        parameter: isAr ? 'الشاهد الموجب PC (450 nm)' : 'Positive Control PC (450 nm)',
        target: `≥ ${ELISA_PC_MIN_VALID_OD.toFixed(3)}`,
        yours: od.pc.toFixed(3),
        inSpec: od.pcValid,
      },
      {
        id: 'od-sample',
        parameter: isAr
          ? `عينة المريض S (العتبة ${od.cutOff.toFixed(3)})`
          : `Patient Sample S (Cut-Off ${od.cutOff.toFixed(3)})`,
        target:
          od.expectedVerdict === 'positive'
            ? `≥ ${od.cutOff.toFixed(3)}`
            : od.expectedVerdict === 'negative'
              ? `< ${od.cutOff.toFixed(3)}`
              : isAr
                ? 'فحص غير صالح'
                : 'Assay Invalid',
        yours: od.sample.toFixed(3),
        inSpec: od.assayValid,
      },
      {
        id: 'wash-hygiene',
        parameter: isAr ? 'أطراف معقّمة + 3× غسيل' : 'Fresh Tips + 3× Plate Wash',
        target: isAr ? '0 تلوث · 3/3 غسيل' : '0 reuse · 3/3 washes',
        yours:
          evaluation.tipHygieneOk && evaluation.washCompleteOk
            ? isAr
              ? 'مطابق للـ SOP'
              : 'SOP Compliant'
            : !evaluation.tipHygieneOk
              ? isAr
                ? 'إعادة استخدام / تلوث'
                : 'Tip Reuse / Contamination'
              : isAr
                ? `غسيل ناقص (${state.washCycles}/3)`
                : `Incomplete Wash (${state.washCycles}/3)`,
        inSpec: evaluation.tipHygieneOk && evaluation.washCompleteOk,
        monoValues: false,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'التفسير السريري النهائي' : 'Clinical Verdict',
        target: verdictLabel(evaluation.expectedVerdict),
        yours: verdictLabel(evaluation.submittedVerdict),
        inSpec: evaluation.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [evaluation, isAr, state.washCycles, verdictLabel]);

  const diagnoses = useMemo<StudioDiagnosisItem[]>(() => {
    if (!evaluation) return [];
    const items: StudioDiagnosisItem[] = [];

    if (evaluation.passed) {
      items.push({
        id: 'elisa-pass',
        severity: 'success',
        title: isAr
          ? 'تنفيذ وتفسير سريري متقن لاختبار Sandwich ELISA'
          : 'Textbook Sandwich ELISA Execution & Verdict',
        body: isAr
          ? `جميع الضوابط صالحة (NC = ${evaluation.od.nc.toFixed(3)}, PC = ${evaluation.od.pc.toFixed(3)})، العتبة Cut-Off = ${evaluation.od.cutOff.toFixed(3)}، وحكمك (${verdictLabel(evaluation.submittedVerdict)}) مطابق تماماً لقراءة عينة المريض (S = ${evaluation.od.sample.toFixed(3)}).`
          : `Both controls are valid (NC = ${evaluation.od.nc.toFixed(3)}, PC = ${evaluation.od.pc.toFixed(3)}), Cut-Off = ${evaluation.od.cutOff.toFixed(3)}, and your ${verdictLabel(evaluation.submittedVerdict)} verdict matches Patient S = ${evaluation.od.sample.toFixed(3)}.`,
      });
    } else if (!evaluation.verdictCorrect) {
      items.push({
        id: 'elisa-wrong-verdict',
        severity: 'error',
        title: isAr
          ? 'القرار السريري لا يطابق معادلة العتبة أو صلاحية الضوابط'
          : 'Clinical Verdict Mismatches Cut-Off or Control Validity',
        body: isAr
          ? `قراءة العينة S = ${evaluation.od.sample.toFixed(3)} مقارنة بالعتبة Cut-Off = ${evaluation.od.cutOff.toFixed(3)} (NC = ${evaluation.od.nc.toFixed(3)}). النتيجة الصحيحة هي ${verdictLabel(evaluation.expectedVerdict)}.`
          : `Sample S = ${evaluation.od.sample.toFixed(3)} vs. Cut-Off = ${evaluation.od.cutOff.toFixed(3)} (NC = ${evaluation.od.nc.toFixed(3)}). Expected verdict: ${verdictLabel(evaluation.expectedVerdict)}.`,
      });
    }

    if (!evaluation.tipHygieneOk) {
      items.push({
        id: 'elisa-tip-warn',
        severity: 'error',
        title: isAr
          ? 'تلوث متبادل بسبب إعادة استخدام طرف الماصة'
          : 'Pipette Tip Reuse & Cross-Contamination',
        body: isAr
          ? 'يجب طرد طرف الماصة المعقّم وتركيب طرف جديد بعد كل كاشف أو عينة؛ نقل آثار من PC إلى NC يرفع OD الشاهد السالب ويبطل الفحص بالكامل.'
          : 'Always eject and mount a fresh sterile tip between reagents; carrying PC traces into NC spikes negative background and invalidates the run.',
      });
    }

    if (!evaluation.washCompleteOk) {
      items.push({
        id: 'elisa-wash-warn',
        severity: 'error',
        title: isAr
          ? 'دورات الغسيل غير مكتملة (< 3 دورات)'
          : 'Incomplete Plate Washing (< 3 Cycles)',
        body: isAr
          ? `تم تنفيذ ${state.washCycles} من أصل 3 دورات غسيل. بقاء إنزيم HRP الحر غير المرتبط يتفاعل مع TMB ويسبب خلفية صفراء كاذبة في الآبار السالبة.`
          : `Only ${state.washCycles}/3 wash cycles were performed. Residual unbound HRP oxidizes TMB and generates false-positive background in negative wells.`,
      });
    }

    return items;
  }, [evaluation, isAr, state.washCycles, verdictLabel]);

  const scenes: Array<{ id: ElisaScene; num: number; ar: string; en: string }> = [
    { id: 'pipetting', num: 1, ar: 'السحب والغسيل 3×', en: 'Pipetting & 3× Wash' },
    { id: 'colorimetry', num: 2, ar: 'TMB والإيقاف H₂SO₄', en: 'TMB & H₂SO₄ Stop' },
    { id: 'reader', num: 3, ar: 'قارئ 450 nm والقرار', en: '450 nm Reader' },
  ];

  const activeSceneIdx = scenes.findIndex((s) => s.id === state.scene);

  return (
    <div
      data-testid="sandwich-elisa-workbench"
      className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-gradient-to-b from-[#F8FAFC] to-[#EFF6FF] flex flex-col select-none"
    >
      {/* Unified Single-Hero Studio Top Bar */}
      <StudioTopBar
        backLabel={isAr ? 'المكتبة' : 'Library'}
        onBack={() => {
          labAudio.stopAllLoops();
          stopNarration();
          onExit();
        }}
        onReset={handleReset}
        goalText={
          isAr
            ? `اختبار الإليزا الشطيري (Sandwich ELISA · 450 nm) · ${state.sampleCode}`
            : `Sandwich ELISA Immunoassay (${ELISA_WAVELENGTH_NM} nm) · ${state.sampleCode}`
        }
        goalIcon={
          <FlaskConical
            className="w-3.5 h-3.5 text-sky-400 shrink-0"
            aria-hidden="true"
          />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            data-testid="elisa-labpad-trigger"
            data-tour="labpad-trigger"
            aria-label="LabPad"
            onClick={() => {
              labAudio.playClick();
              setLabPadOpen(true);
              pushOverlayHistory();
            }}
            className="h-9 px-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* Compact 3-Scene Stepper Rail */}
      <div className="shrink-0 px-3 sm:px-6 pt-2 pb-1 flex items-center justify-center">
        <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-white/90 border border-slate-200 rounded-2xl px-2.5 py-1 shadow-2xs">
          {scenes.map((sc, idx) => {
            const active = idx === activeSceneIdx;
            const done = idx < activeSceneIdx;
            return (
              <div
                key={sc.id}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-xl text-[11px] font-extrabold transition-colors ${
                  active
                    ? 'bg-sky-600 text-white'
                    : done
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-400'
                }`}
              >
                <span className="font-lab-mono">{done ? '✓' : sc.num}</span>
                <span className="hidden xs:inline sm:inline whitespace-nowrap">
                  {isAr ? sc.ar : sc.en}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Transient Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="elisa-toast"
          className="fixed top-16 sm:top-18 inset-x-0 z-40 flex justify-center px-4 pointer-events-none"
        >
          <div
            className={`px-3.5 py-2 rounded-2xl border shadow-lg text-xs font-extrabold inline-flex items-center gap-2 max-w-md pointer-events-auto ${
              toast.tone === 'error'
                ? 'bg-rose-600 border-rose-700 text-white'
                : toast.tone === 'warning'
                  ? 'bg-amber-500 border-amber-600 text-white'
                  : toast.tone === 'success'
                    ? 'bg-emerald-600 border-emerald-700 text-white'
                    : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            {toast.tone === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : toast.tone === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message[lang]}</span>
          </div>
        </div>
      )}

      {/* Active Studio Scene */}
      {state.scene === 'pipetting' && (
        <SandwichElisaScene1
          state={state}
          incubating37={incubating37}
          onAttachFreshTip={handleAttachFreshTip}
          onEjectTip={handleEjectTip}
          onAspirate={handleAspirate}
          onDispenseWell={handleDispenseWell}
          onStartIncubation37={handleStartIncubation37}
          onSelectWasher={handleSelectWasher}
          onPerformWashCycle={handlePerformWashCycle}
          onProceedToColorimetry={handleProceedToColorimetry}
        />
      )}

      {state.scene === 'colorimetry' && (
        <SandwichElisaScene2
          state={state}
          darkIncubating={darkIncubating}
          onSelectColorReagent={handleSelectColorReagent}
          onDispenseColorWell={handleDispenseColorWell}
          onStartDarkIncubation={handleStartDarkIncubation}
          onProceedToReader={handleProceedToReader}
        />
      )}

      {state.scene === 'reader' && (
        <SandwichElisaScene3
          state={state}
          scanning={scanningReader}
          onInsertStrip={handleInsertStrip}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      {/* 3-Tab LabPad Reference Modal */}
      <SandwichElisaLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* Standardized Debrief Modal with Global Reference Box */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="sandwich-elisa"
          testId="elisa-result-modal"
          passed={evaluation.passed}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير Sandwich ELISA مطابق للمعايير العالمية'
                : 'Sandwich ELISA Assay Complete'
              : isAr
                ? 'يحتاج مراجعة في البروتوكول أو التفسير السريري'
                : 'Protocol or Clinical Interpretation Needs Review'
          }
          subtitle={
            isAr
              ? `عينة ${state.sampleCode} · OD 450 nm · Cut-Off = ${evaluation.od.cutOff.toFixed(3)} · النتيجة: ${verdictLabel(evaluation.expectedVerdict)}`
              : `Sample ${state.sampleCode} · OD 450 nm · Cut-Off = ${evaluation.od.cutOff.toFixed(3)} · Expected: ${verdictLabel(evaluation.expectedVerdict)}`
          }
          accuracyScore={evaluation.accuracyScore}
          accuracyLabel={isAr ? 'دقة SOP والتشخيص' : 'SOP & Assay Accuracy'}
          xpBadge={evaluation.passed ? '+420 XP' : undefined}
          rows={comparisonRows}
          diagnoses={diagnoses}
          compendialReference={ELISA_COMPENDIAL_REFERENCE}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            handleReset();
          }}
          onBack={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            onExit();
          }}
        />
      )}
    </div>
  );
}

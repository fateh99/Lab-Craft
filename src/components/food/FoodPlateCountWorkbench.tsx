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
  DilutionLevelId,
  FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE,
  FoodBatchVerdict,
  FoodCountScene,
  FoodPlateCountEvaluation,
  FoodPlateCountState,
  addFoodSample25g,
  clearCountedColonyDots,
  createInitialFoodPlateCountState,
  ejectTip,
  evaluateFoodPlateCountRun,
  formatScientificCfu,
  inoculatePourPlate,
  invertAndStartIncubation,
  loadBagIntoBlender,
  mountFreshTip,
  placeBagOnBalance,
  pourBpw225ml,
  pourMoltenPcaAllPlates,
  scanSelectedPlateCounter,
  selectCountPlate,
  startPaddleBlender,
  stepFigure8Swirl,
  stepIncubation,
  stepPaddleBlender,
  tareBalance,
  toggleBlenderDoor,
  toggleCountedColonyDot,
  transferSerialDilution1mL,
  vortexDilutionTube,
} from '../../engine/foodPlateCountEngine';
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
import { FoodCountLabPadModal } from './FoodCountLabPadModal';
import { FoodHomogenizationScene } from './FoodHomogenizationScene';
import { FoodSerialDilutionScene } from './FoodSerialDilutionScene';
import { FoodPlateCountScene } from './FoodPlateCountScene';
import { getFoodNextGhostCue } from './foodGhostCue';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';

export interface FoodPlateCountWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

/**
 * Dedicated Hands-On Food Homogenization, Serial Dilution & Plate Count Studio
 * (ISO 6887-1 / ISO 4833-1 / USP <61>).
 * Strict 100dvh zero-scroll Single-Hero Tactile Studio, 100% bilingual & brand-neutral.
 */
export function FoodPlateCountWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: FoodPlateCountWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<FoodPlateCountState>(() =>
    createInitialFoodPlateCountState()
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] =
    useState<FoodPlateCountEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isScene2Dragging, setIsScene2Dragging] = useState(false);
  const [scene2AspiratedSource, setScene2AspiratedSource] = useState<
    '10-1' | DilutionLevelId | null
  >(null);
  const [scene2LoadedPlates, setScene2LoadedPlates] = useState<
    Record<DilutionLevelId, boolean>
  >({
    '10-2': false,
    '10-3': false,
    '10-4': false,
  });

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const narratedBlendDoneRef = useRef(false);
  const narratedIncubDoneRef = useRef(false);

  const ghostCue = useMemo(
    () =>
      getFoodNextGhostCue({
        state,
        isAr,
        isExamMode,
        isBlocked: resultModalOpen || labPadOpen || state.submitted || isScene2Dragging,
        aspiratedSource: scene2AspiratedSource,
        loadedPlatesInIncubator: scene2LoadedPlates,
      }),
    [
      state,
      isAr,
      isExamMode,
      resultModalOpen,
      labPadOpen,
      isScene2Dragging,
      scene2AspiratedSource,
      scene2LoadedPlates,
    ]
  );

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

  // Cleanup loops & voiceover on unmount
  useEffect(() => {
    return () => {
      labAudio.stopAllLoops();
      stopNarration();
    };
  }, []);

  // Multi-level History API back stack for overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(
          overlayHistoryDepthRef.current + 2,
          'food_count_overlay'
        ),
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

  // Accelerated 60s Paddle Blender loop (~2.4s real time with rhythmic gentle thump)
  useEffect(() => {
    if (!state.blenderRunning) return;
    const interval = window.setInterval(() => {
      labAudio.playHplcPumpPulse();
      setState((prev) => stepPaddleBlender(prev, 3));
    }, 120);
    return () => window.clearInterval(interval);
  }, [state.blenderRunning]);

  useEffect(() => {
    if (state.homogenizationDone && !narratedBlendDoneRef.current) {
      narratedBlendDoneRef.current = true;
      labAudio.playSterileChime();
      if (!muted) {
        void narrateCue('step_food_homogenized', lang);
      }
      showToast(
        'success',
        { ar: 'اكتملت مجانسة 60 ثانية — المعلّق الابتدائي 10⁻¹ جاهز للتخفيفات العشرية!', en: '60s paddle homogenization complete — primary 10⁻¹ suspension ready!' }
      );
    }
  }, [state.homogenizationDone, isAr, lang, muted, showToast]);

  // Accelerated 72h 30°C Incubation loop (~2.4s real time)
  useEffect(() => {
    if (!state.incubating) return;
    const interval = window.setInterval(() => {
      labAudio.playClockTick(1.08);
      setState((prev) => stepIncubation(prev, 4));
    }, 125);
    return () => window.clearInterval(interval);
  }, [state.incubating]);

  useEffect(() => {
    if (state.incubationDone && !narratedIncubDoneRef.current) {
      narratedIncubDoneRef.current = true;
      labAudio.playSterileChime();
      if (!muted) {
        void narrateCue('step_food_incubated', lang);
      }
      showToast(
        'success',
        { ar: 'انتهى حضن 72 ساعة عند 30 °C — انتقل لاختيار الطبق الصالح وعدّ المستعمرات!', en: '72-hour incubation at 30 °C complete — proceed to colony counting!' }
      );
    }
  }, [state.incubationDone, isAr, lang, muted, showToast]);

  useEffect(() => {
    if (state.homogenizationDone) {
      markStepDone?.('weigh-and-homogenize');
    }
    if (state.incubationDone) {
      markStepDone?.('serial-dilute-and-pour');
    }
    if (state.submitted) {
      markStepDone?.('count-25-250-verdict');
    }
  }, [state.homogenizationDone, state.incubationDone, state.submitted, markStepDone]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopAllLoops();
    diagnostics?.resetDiagnostics();
    narratedBlendDoneRef.current = false;
    narratedIncubDoneRef.current = false;
    setState(createInitialFoodPlateCountState());
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
    setIsScene2Dragging(false);
    setScene2AspiratedSource(null);
    setScene2LoadedPlates({ '10-2': false, '10-3': false, '10-4': false });
    showToast(
      'info',
      { ar: 'تم تحميل عينة غذائية عشوائية جديدة على المنضدة', en: 'New randomized food batch loaded on the bench' }
    );
  }, [diagnostics, showToast]);

  const handleSwitchScene = (scene: FoodCountScene) => {
    if (scene === 2 && !state.homogenizationDone) {
      labAudio.playError();
      showToast(
        'warning',
        { ar: 'أكمل تحضير ومجانسة المعلّق الابتدائي 10⁻¹ أولاً', en: 'Complete the 10⁻¹ primary homogenate in Scene 1 first' }
      );
      return;
    }
    if (scene === 3 && !state.incubationDone) {
      labAudio.playError();
      showToast(
        'warning',
        { ar: 'أكمل التخفيفات العشرية وحضن 72 ساعة أولاً', en: 'Complete serial dilutions and 72h incubation in Scene 2 first' }
      );
      return;
    }
    labAudio.playClick();
    setToast(null);
    setState((prev) => ({ ...prev, scene }));
  };

  // ==================== SCENE 1 HANDLERS ====================
  const handlePlaceBag = () => {
    labAudio.playPaperFold();
    setState((prev) => placeBagOnBalance(prev));
  };

  const handleTareBalance = () => {
    labAudio.playBalanceBeep(true);
    setState((prev) => tareBalance(prev));
    showToast(
      'info',
      { ar: 'تم تصفير الميزان التحليلي (0.0 g)', en: 'Analytical balance tared to 0.0 g' }
    );
  };

  const handleAddSample = () => {
    const skipped = !state.balanceTared;
    setState((prev) => addFoodSample25g(prev));
    if (skipped) {
      logMistakeByCode?.('unzeroed-balance-or-wrong-weight', { stepNumber: 1 });
      if (shouldShowAlert) {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'تنبيه SOP: لم تصفر الميزان (TARE) قبل التوزين — وزن الكيس دخل في القراءة (−15%)', en: 'SOP Warning: Balance was not tared — empty bag mass included in reading (−15%)' }
        );
      } else {
        labAudio.playBalanceBeep(false);
      }
    } else {
      labAudio.playBalanceBeep(false);
      showToast(
        'info',
        { ar: 'تم توزين 25.0 g بدقة — أضف الآن 225 mL من BPW', en: '25.0 g sample weighed accurately — add 225 mL BPW next' }
      );
    }
  };

  const handlePourBpw = () => {
    labAudio.playLiquidPour();
    setState((prev) => pourBpw225ml(prev));
    showToast(
      'info',
      { ar: 'تم سكب 225 mL BPW بنسبة 1:10 (10⁻¹) — انقل الكيس للمجانس المجدافي', en: '225 mL BPW added (1:10 ratio) — load bag into the Paddle Blender' }
    );
  };

  const handleLoadBlender = () => {
    labAudio.playPaperFold();
    setState((prev) => loadBagIntoBlender(prev));
  };

  const handleToggleDoor = () => {
    labAudio.playCapTwist();
    setState((prev) => toggleBlenderDoor(prev));
  };

  const handleStartBlender = () => {
    const { next, blockedByInterlock } = startPaddleBlender(state);
    setState(next);
    if (blockedByInterlock) {
      labAudio.playError();
      showToast(
        'warning',
        { ar: 'قفل الأمان: أغلق باب المجانس المجدافي قبل التشغيل!', en: 'Safety Interlock: Close and latch the Paddle Blender door first!' }
      );
    } else {
      labAudio.playClick();
    }
  };

  // ==================== SCENE 2 HANDLERS ====================
  const handleMountTip = () => {
    labAudio.playPipetteSnap();
    setState((prev) => mountFreshTip(prev));
  };

  const handleEjectTip = () => {
    labAudio.playTipEject();
    setState((prev) => ejectTip(prev));
  };

  const handleTransferTube = (target: DilutionLevelId) => {
    const res = transferSerialDilution1mL(state, target);
    if (res.error === 'no-tip') {
      labAudio.playError();
      showToast(
        'warning',
        { ar: 'ركّب طرف ماصة عقيم أولاً', en: 'Mount a fresh sterile tip first' }
      );
      return;
    }
    if (res.error === 'vortex-first') {
      labAudio.playError();
      showToast(
        'warning',
        { ar: 'امزج الأنبوب السابق على الـ Vortex قبل الانتقال للتخفيف التالي', en: 'Vortex the previous dilution tube before transferring to the next' }
      );
      return;
    }
    if (res.error === 'wrong-order') {
      labAudio.playError();
      return;
    }
    setState(res.next);
    if (res.reusedContaminatedTip) {
      logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 2 });
      if (shouldShowAlert) {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'تلوث مرحّل! أعدت استخدام طرف ملوّث دون طرده — احرص على تبديل الطرف لكل تخفيف', en: 'Carryover warning! You reused a contaminated tip — eject and mount a fresh tip each step' }
        );
      } else {
        labAudio.playLiquidDrop();
      }
    } else {
      labAudio.playLiquidDrop();
    }
  };

  const handleVortexTube = (tube: DilutionLevelId) => {
    labAudio.playSoftPop();
    setState((prev) => vortexDilutionTube(prev, tube));
  };

  const handleInoculatePlate = (dilution: DilutionLevelId) => {
    const res = inoculatePourPlate(state, dilution);
    if (res.error === 'no-tip') {
      labAudio.playError();
      showToast(
        'warning',
        { ar: 'ركّب طرفاً عقيماً قبل التلقيح', en: 'Mount a sterile tip before inoculating' }
      );
      return;
    }
    if (res.error) return;
    labAudio.playLiquidDrop();
    setState(res.next);
  };

  const handlePourPca = () => {
    labAudio.playLiquidPour();
    setState((prev) => pourMoltenPcaAllPlates(prev));
    showToast(
      'info',
      { ar: 'تم صب وسط PCA (45 °C) — دوّر الأطباق بشكل 8 قبل التصلّب', en: 'Molten 45 °C PCA poured — perform a gentle figure-8 swirl to mix evenly' }
    );
  };

  const handleSwirlStep = (delta: number) => {
    labAudio.playSoftPop();
    setState((prev) => {
      const next = stepFigure8Swirl(prev, delta);
      const prevDone = prev.plates['10-2'].swirled && prev.plates['10-3'].swirled && prev.plates['10-4'].swirled;
      const nextDone = next.plates['10-2'].swirled && next.plates['10-3'].swirled && next.plates['10-4'].swirled;
      if (!prevDone && nextDone) {
        labAudio.playSterileChime();
      }
      return next;
    });
  };

  const handleStartIncubation = () => {
    labAudio.playClick();
    setState((prev) => invertAndStartIncubation(prev));
  };

  // ==================== SCENE 3 HANDLERS ====================
  const handleSelectPlate = (dilution: DilutionLevelId) => {
    labAudio.playClick();
    setState((prev) => selectCountPlate(prev, dilution));
  };

  const handleToggleDot = (dotId: string) => {
    labAudio.playClick();
    setState((prev) => toggleCountedColonyDot(prev, dotId));
  };

  const handleScanCounter = () => {
    labAudio.playBalanceBeep(true);
    setState((prev) => scanSelectedPlateCounter(prev));
  };

  const handleClearDots = () => {
    labAudio.playClick();
    setState((prev) => clearCountedColonyDots(prev));
  };

  const handleSelectCfuChoice = (value: number) => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, selectedCfuOption: value }));
  };

  const handleSelectVerdict = (verdict: FoodBatchVerdict) => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, selectedVerdict: verdict }));
  };

  const handleSubmitVerdict = () => {
    const result = evaluateFoodPlateCountRun(state);
    if (!result.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(result);
    pushOverlayHistory();
    setResultModalOpen(true);

    if (result.passed) {
      labAudio.playSuccess();
      if (!muted) {
        void narrateCue('verdict_food_pass', lang);
      }
    } else {
      labAudio.playError();
      if (!muted) {
        void narrateCue('verdict_food_fail', lang);
      }
    }
    onCompleted(result.accuracyScore, result.passed);
  };

  // ==================== RESULT MODAL ROWS ====================
  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!evaluation) return [];
    return [
      {
        id: 'tare',
        parameter: isAr ? 'تصفير الميزان ونسبة 1:10' : 'Balance Tare & 1:10 Ratio',
        target: '\u200E0.0 g · 25 g + 225 mL\u200E',
        yours: evaluation.taredProperly
          ? isAr ? 'مُصفّر بدقة (10⁻¹)' : 'Tared Cleanly (10⁻¹)'
          : isAr ? 'تم تجاوز TARE' : 'Skipped TARE',
        inSpec: evaluation.taredProperly && evaluation.ratioExact,
        monoValues: false,
      },
      {
        id: 'tips',
        parameter: isAr ? 'تبديل أطراف التخفيفات' : 'Fresh-Tip Discipline',
        target: isAr ? 'طرف جديد لكل تخفيف' : 'Fresh Tip Per Dilution',
        yours: evaluation.tipDisciplineClean
          ? isAr ? 'نظيف (0 تلوث)' : 'Clean (0 Carryover)'
          : isAr
            ? `${state.tipReuseMistakes} إعادة استخدام`
            : `${state.tipReuseMistakes} Reused Tip(s)`,
        inSpec: evaluation.tipDisciplineClean,
        monoValues: false,
      },
      {
        id: 'plate',
        parameter: isAr ? 'اختيار الطبق (30–300 CFU)' : 'Valid Plate (30–300 CFU)',
        target: `10⁻³ (${state.batch.countableCount} CFU)`,
        yours: state.selectedPlate
          ? `${state.batch.plates[state.selectedPlate].label} (${evaluation.effectiveUserCount} CFU)`
          : '—',
        inSpec: evaluation.plateSelectionCorrect,
        monoValues: false,
      },
      {
        id: 'cfu',
        parameter: isAr ? 'التعداد المحسوب (CFU/g)' : 'Calculated Load (CFU/g)',
        target: formatScientificCfu(evaluation.actualCfuPerG),
        yours: evaluation.selectedCfuPerG
          ? formatScientificCfu(evaluation.selectedCfuPerG)
          : '—',
        inSpec: evaluation.cfuCalculationCorrect,
        monoValues: false,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'قرار المطابقة (≤ 10⁵)' : 'QC Verdict (≤ 10⁵ CFU/g)',
        target:
          evaluation.expectedVerdict === 'pass'
            ? isAr ? 'مطابق (PASS)' : 'PASS'
            : isAr ? 'مرفوض (FAIL / OOS)' : 'FAIL (OOS)',
        yours:
          evaluation.selectedVerdict === 'pass'
            ? isAr ? 'مطابق (PASS)' : 'PASS'
            : evaluation.selectedVerdict === 'fail'
              ? isAr ? 'مرفوض (FAIL / OOS)' : 'FAIL (OOS)'
              : '—',
        inSpec: evaluation.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [evaluation, isAr, state.batch, state.selectedPlate, state.tipReuseMistakes]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!evaluation) return [];
    return evaluation.diagnoses.map((d) => ({
      id: d.id,
      severity:
        d.severity === 'ok'
          ? 'success'
          : d.severity === 'warn'
            ? 'warning'
            : 'error',
      title: d.title[lang],
      body: d.body[lang],
    }));
  }, [evaluation, lang]);

  const sceneTabs: { id: FoodCountScene; num: string; label: string; done: boolean }[] = [
    {
      id: 1,
      num: '1',
      label: isAr ? 'التجانس' : 'Homogenize',
      done: state.homogenizationDone,
    },
    {
      id: 2,
      num: '2',
      label: isAr ? 'التخفيفات والصب' : 'Dilute & Pour',
      done: state.incubationDone,
    },
    {
      id: 3,
      num: '3',
      label: isAr ? 'العدّ والحساب' : 'Count & CFU',
      done: state.submitted,
    },
  ];

  return (
    <div
      data-testid="food-plate-count-workbench"
      className="h-[100dvh] w-full overflow-hidden studio-backdrop text-slate-900 flex flex-col select-none"
    >
      {/* Unified Studio Top Bar */}
      <StudioTopBar
        backLabel={isAr ? 'المكتبة' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'عينة جديدة' : 'New Batch'}
        goalText={
          isAr
            ? 'التجانس والتخفيفات العشرية والتعداد الميكروبي — \u200EISO 4833-1 / ISO 6887\u200E'
            : 'Homogenization, Serial Dilution & Plate Count — ISO 4833-1 / ISO 6887'
        }
        goalIcon={
          <FlaskConical className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            data-tour="labpad-trigger"
            data-testid="food-labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              pushOverlayHistory();
              setLabPadOpen(true);
            }}
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {isAr ? 'LabPad المرجعي' : 'LabPad'}
            </span>
          </button>
        }
      />

      {/* Main 100dvh Zero-Scroll Workspace */}
      <main className="flex-1 min-h-0 flex flex-col px-2.5 sm:px-5 py-2 sm:py-3 max-w-5xl w-full mx-auto gap-2">
        {/* 3-Scene Tactile Progression Bar */}
        <nav
          data-tour="food-tabs"
          aria-label={isAr ? 'مراحل فحص التعداد الميكروبي' : 'Plate Count Workflow Scenes'}
          className="shrink-0 grid grid-cols-3 gap-1.5 sm:gap-2 bg-white/90 border border-slate-200 rounded-2xl p-1.5 shadow-2xs"
        >
          {sceneTabs.map((tab) => {
            const active = state.scene === tab.id;
            const unlocked =
              tab.id === 1 ||
              (tab.id === 2 && state.homogenizationDone) ||
              (tab.id === 3 && state.incubationDone);
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`food-scene-tab-${tab.id}`}
                onClick={() => handleSwitchScene(tab.id)}
                className={`h-9 sm:h-10 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs cursor-pointer'
                    : tab.done
                      ? 'bg-sky-50 text-sky-900 hover:bg-sky-100 cursor-pointer'
                      : unlocked
                        ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 cursor-pointer'
                        : 'bg-slate-50 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[10px] font-lab-mono font-extrabold inline-flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-sky-500 text-white'
                      : tab.done
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {tab.done ? '✓' : tab.num}
                </span>
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Single-Hero Studio Card */}
        <section className="relative flex-1 min-h-0 rounded-3xl bg-white border-2 border-slate-200 border-b-4 shadow-xs p-2.5 sm:p-3.5 flex flex-col overflow-hidden">
          {state.scene === 1 && (
            <FoodHomogenizationScene
              state={state}
              onPlaceBag={handlePlaceBag}
              onTareBalance={handleTareBalance}
              onAddSample={handleAddSample}
              onPourBpw={handlePourBpw}
              onLoadBlender={handleLoadBlender}
              onToggleDoor={handleToggleDoor}
              onStartBlender={handleStartBlender}
              onProceedScene2={() => handleSwitchScene(2)}
            />
          )}

          {state.scene === 2 && (
            <FoodSerialDilutionScene
              state={state}
              onMountTip={handleMountTip}
              onEjectTip={handleEjectTip}
              onTransferTube={handleTransferTube}
              onVortexTube={handleVortexTube}
              onInoculatePlate={handleInoculatePlate}
              onPourPca={handlePourPca}
              onSwirlStep={handleSwirlStep}
              onStartIncubation={handleStartIncubation}
              onProceedScene3={() => handleSwitchScene(3)}
              onDragStateChange={setIsScene2Dragging}
              onAspiratedSourceChange={setScene2AspiratedSource}
              onLoadedPlatesChange={setScene2LoadedPlates}
            />
          )}

          {state.scene === 3 && (
            <FoodPlateCountScene
              state={state}
              onSelectPlate={handleSelectPlate}
              onToggleDot={handleToggleDot}
              onClearDots={handleClearDots}
              onScanCounter={handleScanCounter}
              onSelectCfuChoice={handleSelectCfuChoice}
              onSelectVerdict={handleSelectVerdict}
              onSubmit={handleSubmitVerdict}
            />
          )}

          {/* Non-blocking Floating Toast positioned cleanly centered below top prompt bar */}
          {toast && (
            <div
              role="status"
              data-testid="food-toast"
              className={`pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-xl border shadow-md text-[11px] sm:text-xs font-extrabold flex items-center gap-2 max-w-[92%] sm:max-w-lg ${
                toast.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : toast.tone === 'warning'
                    ? 'bg-amber-50 border-amber-300 text-amber-950'
                    : toast.tone === 'error'
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'bg-slate-900/95 border-slate-700 text-white'
              }`}
            >
              {toast.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : toast.tone === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              ) : toast.tone === 'error' ? (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{toast.message[lang]}</span>
            </div>
          )}
        </section>
      </main>

      {/* Informational LabPad Modal */}
      <FoodCountLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* Standardized Debrief Result Modal + Compendial Reference Box */}
      <StudioResultModal
        open={resultModalOpen && Boolean(evaluation)}
        labId="food-plate-count"
        testId="food-result-modal"
        passed={Boolean(evaluation?.passed)}
        title={
          evaluation?.passed
            ? isAr
              ? 'تقرير التعداد الميكروبي المعتمد'
              : 'Verified Microbial Plate Count'
            : isAr
              ? 'مراجعة التعداد الميكروبي للأغذية'
              : 'Food Plate Count Review'
        }
        subtitle={
          evaluation
            ? isAr
              ? `${state.batch.sampleName.ar} · \u200E${formatScientificCfu(evaluation.actualCfuPerG)}\u200E`
              : `${state.batch.sampleName.en} · ${formatScientificCfu(evaluation.actualCfuPerG)}`
            : ''
        }
        accuracyScore={evaluation?.accuracyScore ?? 0}
        accuracyLabel={isAr ? 'دقة الـ SOP' : 'SOP Accuracy'}
        xpBadge={evaluation?.passed ? '+430 XP' : undefined}
        rows={comparisonRows}
        diagnoses={diagnosisItems}
        compendialReference={FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE}
        onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
        onRetry={() => {
          closeOverlayCleanly(() => setResultModalOpen(false));
          handleReset();
        }}
        onBack={() => {
          closeOverlayCleanly(() => setResultModalOpen(false));
          onExit();
        }}
        retryLabel={isAr ? 'عينة غذائية جديدة' : 'New Food Batch'}
        backLabel={isAr ? 'العودة لمكتبة المختبرات' : 'Back to Lab Catalog'}
      />

      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        idleDelayMs={6000}
        forceShowTrigger={triggerCount}
        testId="food-ghost-cue"
      />
    </div>
  );
}

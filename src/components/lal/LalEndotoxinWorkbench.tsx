import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Droplets,
  Flame,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  LAL_COMPENDIAL_REFERENCE,
  LAL_INCUBATION_TARGET_MIN,
  LAL_TARGET_TEMP_C,
  LalEndotoxinState,
  LalEvaluationResult,
  LalSourceId,
  LalTubeId,
  LalVerdictId,
  advanceIncubationMinutes,
  applyIncubationVibration,
  areAllLalTubesInverted,
  areAllLalTubesPrepared,
  attachPyrogenFreeTip,
  computeMvd,
  computePhysicalTubeClots,
  createInitialLalState,
  dispenseIntoLalTube,
  ejectPipetteTip,
  evaluateLalRun,
  placeRackInDryBlock,
  setTubeInversionAngle,
  aspirateLalSource,
} from '../../engine/lalEndotoxinEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { applyTouchPointerOffset } from '../../utils/kineticPointer';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import { StudioTopBar } from '../studio/StudioTopBar';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { LalLabPadModal } from './LalLabPadModal';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface LalEndotoxinWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastMessage = BilingualToastState;

const SOURCE_CONFIG: ReadonlyArray<{
  id: LalSourceId;
  shortLabel: string;
  ar: string;
  en: string;
  subAr: string;
  subEn: string;
  liquidColor: string;
  capColor: string;
  borderColor: string;
}> = [
  {
    id: 'lrw',
    shortLabel: 'LRW',
    ar: 'ماء LRW',
    en: 'LRW Water',
    subAr: 'شاهد سالب NC',
    subEn: 'For NC',
    liquidColor: '#E0F2FE',
    capColor: '#0284C7',
    borderColor: 'border-sky-200 hover:border-sky-400',
  },
  {
    id: 'cse',
    shortLabel: 'CSE 2λ',
    ar: 'شاهد CSE 2λ',
    en: 'CSE (2λ)',
    subAr: 'شاهد موجب PC',
    subEn: 'For PC',
    liquidColor: '#FEF3C7',
    capColor: '#D97706',
    borderColor: 'border-amber-200 hover:border-amber-400',
  },
  {
    id: 'sample',
    shortLabel: 'SAMPLE',
    ar: 'العينة الحقنية',
    en: 'Injectable Sample',
    subAr: 'تمديد 1:8 → S',
    subEn: '1:8 → Tube S',
    liquidColor: '#CCFBF1',
    capColor: '#0D9488',
    borderColor: 'border-teal-200 hover:border-teal-400',
  },
  {
    id: 'lal',
    shortLabel: 'LAL',
    ar: 'كاشف LAL',
    en: 'LAL Reagent',
    subAr: '100 µL للكل',
    subEn: '100 µL × 3',
    liquidColor: '#EDE9FE',
    capColor: '#7C3AED',
    borderColor: 'border-violet-200 hover:border-violet-400',
  },
];

const TUBE_CONFIG: Record<
  LalTubeId,
  {
    code: string;
    ar: string;
    en: string;
    expectedHintAr: string;
    expectedHintEn: string;
    collar: string;
  }
> = {
  nc: {
    code: 'NC',
    ar: 'شاهد سالب',
    en: 'Neg. Control',
    expectedHintAr: 'LRW + LAL',
    expectedHintEn: 'LRW + LAL',
    collar: '#0284C7',
  },
  pc: {
    code: 'PC',
    ar: 'شاهد موجب',
    en: 'Pos. Control',
    expectedHintAr: 'CSE + LAL',
    expectedHintEn: 'CSE + LAL',
    collar: '#D97706',
  },
  s: {
    code: 'S',
    ar: 'عينة حقنية',
    en: 'Drug Sample',
    expectedHintAr: 'Sample + LAL',
    expectedHintEn: 'Sample + LAL',
    collar: '#0D9488',
  },
};

function getLiquidTintForTube(
  baseSource: 'lrw' | 'cse' | 'sample' | null,
  lalAdded: boolean
): string {
  if (!baseSource && !lalAdded) return 'transparent';
  if (lalAdded && baseSource) return '#DDD6FE';
  if (baseSource === 'lrw') return '#BAE6FD';
  if (baseSource === 'cse') return '#FDE68A';
  if (baseSource === 'sample') return '#99F6E4';
  return '#DDD6FE';
}

function getSourceTint(source: LalSourceId | null): string {
  if (!source) return 'transparent';
  return SOURCE_CONFIG.find((s) => s.id === source)?.liquidColor ?? '#BAE6FD';
}

/**
 * Hands-On Single-Hero Tactile Studio for USP <85> / EP 2.6.14
 * Bacterial Endotoxins Test — LAL Gel-Clot Method.
 * Zero action buttons, strict 100dvh zero-scroll, 100% bilingual & brand-neutral.
 */
export function LalEndotoxinWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: LalEndotoxinWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<LalEndotoxinState>(() =>
    createInitialLalState()
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<LalEvaluationResult | null>(null);
  const [activeTubeId, setActiveTubeId] = useState<LalTubeId>('nc');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [wobbleTick, setWobbleTick] = useState(0);
  const [splashTubeId, setSplashTubeId] = useState<LalTubeId | null>(null);

  // Dragging prepared rack into 37 °C Dry-Block bay in Scene 1
  const [draggingRack, setDraggingRack] = useState(false);
  const [rackDragOffset, setRackDragOffset] = useState({ x: 0, y: 0 });
  const rackDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const incubatorBayRef = useRef<HTMLDivElement | null>(null);

  // Draggable 100 µL Pyrogen-Free Micropipette in Scene 1 (Zero-Button Tactile Policy)
  const [pipetteDrag, setPipetteDrag] = useState<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);

  // Direct vertical/arc pointer drag on the hero 180° inversion tube
  const invertDragRef = useRef<{ startY: number; startAngle: number } | null>(
    null
  );

  const toastSeqRef = useRef(0);
  const ignoringPopRef = useRef(false);

  const showToast = useCallback(
    (tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
      toastSeqRef.current += 1;
      const id = toastSeqRef.current;
      setToast({ id, tone, message: toLocalizedToast(msgOrAr, en) });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === toast.id ? null : prev));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // History API back-gesture sync
  useEffect(() => {
    const current = window.history.state;
    const baseDepth = isLabCraftHistoryState(current) ? current.depth : 0;
    window.history.pushState(createHistoryState(baseDepth + 1, 'lal_scene'), '');

    const onPopState = () => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (resultModalOpen) {
        setResultModalOpen(false);
        return;
      }
      if (labPadOpen) {
        setLabPadOpen(false);
        return;
      }
      onExit();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [labPadOpen, resultModalOpen, onExit]);

  const openOverlayWithHistory = useCallback((openFn: () => void) => {
    const current = window.history.state;
    const depth = isLabCraftHistoryState(current) ? current.depth : 1;
    window.history.pushState(createHistoryState(depth + 1, 'lal_overlay'), '');
    openFn();
  }, []);

  const closeOverlayCleanly = useCallback((closeFn: () => void) => {
    if (
      isLabCraftHistoryState(window.history.state) &&
      window.history.state.route === 'lal_overlay'
    ) {
      ignoringPopRef.current = true;
      window.history.back();
    }
    closeFn();
  }, []);

  // Accelerated 60-minute incubation timer at 37.0 °C (~4.2s total, pure state updates)
  useEffect(() => {
    if (
      state.scene !== 'incubate' ||
      !state.incubationRunning ||
      state.incubationComplete
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev.incubationRunning || prev.incubationComplete) return prev;
        const nextMin = Math.min(
          LAL_INCUBATION_TARGET_MIN,
          prev.incubationMinutes + 2
        );
        return advanceIncubationMinutes(prev, nextMin);
      });
    }, 140);
    return () => window.clearInterval(interval);
  }, [state.scene, state.incubationRunning, state.incubationComplete]);

  // Trigger audio and voice narration cleanly outside render when incubation finishes
  const prevIncubationCompleteRef = useRef(state.incubationComplete);
  useEffect(() => {
    if (state.incubationComplete && !prevIncubationCompleteRef.current) {
      labAudio.playSuccessFanfare();
      void narrateCue('step_lal_incubated', lang);
    }
    prevIncubationCompleteRef.current = state.incubationComplete;
  }, [state.incubationComplete, lang]);

  const allPrepared = useMemo(() => areAllLalTubesPrepared(state), [state]);
  const allInverted = useMemo(() => areAllLalTubesInverted(state), [state]);
  const clots = useMemo(() => computePhysicalTubeClots(state), [state]);
  const mvd = useMemo(
    () => computeMvd(state.endotoxinLimitEuMl, state.lambdaEuMl),
    [state.endotoxinLimitEuMl, state.lambdaEuMl]
  );

  useEffect(() => {
    if (allPrepared || state.scene !== 'setup') {
      markStepDone?.('prepare-tubes-ppc');
    }
    if (state.incubationComplete || state.scene === 'read') {
      markStepDone?.('incubate-37c-undisturbed');
    }
    if (allInverted && evaluation !== null) {
      markStepDone?.('invert-180-read');
    }
  }, [allPrepared, allInverted, state.scene, state.incubationComplete, evaluation, markStepDone]);

  const handleReset = useCallback(() => {
    stopNarration();
    diagnostics?.resetDiagnostics();
    setState(createInitialLalState());
    setLabPadOpen(false);
    setResultModalOpen(false);
    setEvaluation(null);
    setActiveTubeId('nc');
    setToast(null);
    setDraggingRack(false);
    setRackDragOffset({ x: 0, y: 0 });
  }, [diagnostics]);

  // Pipette actions
  const handleAttachTip = useCallback(() => {
    labAudio.playPipetteSnap();
    setState((prev) => attachPyrogenFreeTip(prev));
    showToast(
      'info',
      { ar: 'تم تركيب طرف معقّم خالٍ من البيروجينات (100 µL).', en: 'Fresh pyrogen-free 100 µL tip mounted.' }
    );
  }, [isAr, showToast]);

  const handleEjectTip = useCallback(() => {
    if (!state.pipette.hasTip) {
      labAudio.playError();
      return;
    }
    labAudio.playTipEject();
    setState((prev) => ejectPipetteTip(prev));
    showToast(
      'info',
      { ar: 'تم طرد الطرف المستعمل في حاوية النفايات.', en: 'Used tip ejected into waste bin.' }
    );
  }, [isAr, showToast, state.pipette.hasTip]);

  const handleAspirate = useCallback(
    (sourceId: LalSourceId) => {
      const outcome = aspirateLalSource(state, sourceId);
      if (!outcome.ok) {
        if (outcome.code === 'need_tip') {
          logMistakeByCode?.('no-sterile-tip', { stepNumber: 1 });
        }
        if (shouldShowAlert) {
          labAudio.playError();
          if (outcome.code === 'need_tip') {
            showToast(
              'warning',
              { ar: 'ركّب طرفاً معقّماً خالياً من البيروجينات من صندوق الأطراف أولاً!', en: 'Mount a fresh pyrogen-free tip from the Tip Box first!' }
            );
          }
        }
        return;
      }

      setState(outcome.nextState);
      if (outcome.code === 'cross_contamination') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'تحذير: أعدت استخدام طرف سابق على محلول مختلف — خطر تلوث متبادل!', en: 'Warning: Reused tip on a different reagent — cross-contamination risk!' }
          );
        }
      } else {
        labAudio.playSoftPop();
        const label = SOURCE_CONFIG.find((s) => s.id === sourceId);
        showToast(
          'info',
          { ar: `تم سحب 100 µL من ${label?.ar ?? sourceId} — انقر على الأنبوب المستهدف للتفريغ.`, en: `Aspirated 100 µL ${label?.en ?? sourceId} — tap target tube to dispense.` }
        );
      }
    },
    [showToast, state, shouldShowAlert, logMistakeByCode]
  );

  const handleDispenseTube = useCallback(
    (tubeId: LalTubeId) => {
      const outcome = dispenseIntoLalTube(state, tubeId);
      if (!outcome.ok) {
        if (shouldShowAlert) {
          labAudio.playError();
          if (outcome.code === 'need_tip') {
            showToast(
              'warning',
              { ar: 'ركّب طرفاً معقّماً ثم اسحب 100 µL من أحد المحاليل أولاً.', en: 'Attach a sterile tip and aspirate 100 µL from a vial first.' }
            );
          } else if (outcome.code === 'tip_empty') {
            showToast(
              'warning',
              { ar: 'الطرف فارغ — اسحب 100 µL من قارورة المحلول أو كاشف LAL أولاً.', en: 'Tip is empty — aspirate 100 µL from a reagent vial first.' }
            );
          } else if (outcome.code === 'already_has_base') {
            showToast(
              'warning',
              { ar: `الأنبوب ${tubeId.toUpperCase()} يحتوي بالفعل على 100 µL من المحلول الأساسي — أضف كاشف LAL الآن.`, en: `Tube ${tubeId.toUpperCase()} already has 100 µL base solution — add LAL Reagent next.` }
            );
          } else if (outcome.code === 'already_has_lal') {
            showToast(
              'info',
              { ar: `تمت إضافة كاشف LAL إلى الأنبوب ${tubeId.toUpperCase()} مسبقاً.`, en: `LAL Reagent was already dispensed into tube ${tubeId.toUpperCase()}.` }
            );
          }
        }
        return;
      }

      setState(outcome.nextState);
      setSplashTubeId(tubeId);
      window.setTimeout(() => {
        setSplashTubeId((prev) => (prev === tubeId ? null : prev));
      }, 420);

      if (outcome.code === 'cross_contamination') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: `تلوث متبادل في الأنبوب ${tubeId.toUpperCase()} بسبب طرف ملوث بـ CSE!`, en: `Cross-contamination into tube ${tubeId.toUpperCase()} from an un-ejected CSE tip!` }
          );
        }
      } else if (outcome.code === 'wrong_base_warning') {
        logMistakeByCode?.('lal-wrong-tube-solution', {
          severity: 'critical',
          stepNumber: 1,
          whatWentWrong: {
            ar: `تم تفريغ محلول غير مطابق في أنبوب ${tubeId.toUpperCase()}.`,
            en: `An incorrect base solution was dispensed into LAL tube ${tubeId.toUpperCase()}.`,
          },
          whyThisHappened: {
            ar: 'خلط محاليل NC (ماء LRW) و PC (شاهد CSE 2λ) و S يفسد صلاحية الضوابط أو ينتج إيجابية/سلبية كاذبة.',
            en: 'Mixing LRW (NC), CSE 2λ (PC), and Drug Sample (S) invalidates control criteria or produces false results.',
          },
          whatIsCorrect: {
            ar: 'وزّع LRW في NC، و CSE 2λ في PC، والعينة الممددة في S مع تبديل الطرف الخالي من البيروجينات بين كل أنبوب.',
            en: 'Dispense LRW into NC, CSE 2λ into PC, and diluted sample into S using a fresh pyrogen-free tip each time.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: `تنبيه: المحلول المضاف للأنبوب ${tubeId.toUpperCase()} لا يطابق بطاقة الأنبوب.`, en: `Warning: Solution dispensed into ${tubeId.toUpperCase()} does not match its label.` }
          );
        }
      } else {
        labAudio.playLiquidDrop();
        const readyNow = areAllLalTubesPrepared(outcome.nextState);
        showToast(
          'success',
          { ar: readyNow
              ? 'اكتملت الأنابيب الثلاثة (200 µL لكل أنبوب)! اسحب الحامل إلى الحاضنة الجافة 37.0 °C.'
              : `تم التفريغ في ${tubeId.toUpperCase()} — تذكّر طرد الطرف قبل سحب محلول جديد.`, en: readyNow
              ? 'All 3 tubes prepared (200 µL each)! Drag or place the rack into the 37.0 °C Dry-Block.'
              : `Dispensed into ${tubeId.toUpperCase()} — eject tip before switching reagents.` }
        );
      }
    },
    [showToast, state, shouldShowAlert, logMistakeByCode]
  );

  // Place prepared rack into 37 °C Dry-Block Incubator
  const handleEnterIncubator = useCallback(() => {
    if (!allPrepared) {
      if (shouldShowAlert) {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'أكمل تجهيز الأنابيب الثلاثة (100 µL محلول + 100 µL كاشف LAL لكل أنبوب) قبل الحضن.', en: 'Finish filling all 3 tubes (100 µL base + 100 µL LAL each) before incubating.' }
        );
      }
      return;
    }
    labAudio.playClick();
    setState((prev) => placeRackInDryBlock(prev));
    showToast(
      'info',
      { ar: 'بدأ الحضن عند 37.0 °C لمدة 60 دقيقة — تجنب لمس أو هز الحاضنة!', en: 'Incubating at 37.0 °C for 60 min — do NOT tap or vibrate the dry-block!' }
    );
  }, [allPrepared, showToast, shouldShowAlert]);

  // Tactile drag of prepared rack onto incubator bay in Scene 1
  const handleRackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!allPrepared || state.scene !== 'setup') return;
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    setDraggingRack(true);
    rackDragStartRef.current = { x: e.clientX, y: e.clientY };
    setRackDragOffset({ x: 0, y: 0 });
  };

  const handleRackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRack || !rackDragStartRef.current) return;
    setRackDragOffset({
      x: e.clientX - rackDragStartRef.current.x,
      y: e.clientY - rackDragStartRef.current.y,
    });
  };

  const handleRackPointerCancel = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    setDraggingRack(false);
    setRackDragOffset({ x: 0, y: 0 });
    rackDragStartRef.current = null;
  };

  const handleRackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    if (!draggingRack) return;
    setDraggingRack(false);
    setRackDragOffset({ x: 0, y: 0 });
    rackDragStartRef.current = null;

    const bayRect = incubatorBayRef.current?.getBoundingClientRect();
    if (bayRect) {
      const margin = 48;
      if (
        e.clientX >= bayRect.left - margin &&
        e.clientX <= bayRect.right + margin &&
        e.clientY >= bayRect.top - margin &&
        e.clientY <= bayRect.bottom + margin
      ) {
        handleEnterIncubator();
      }
    }
  };

  // Mistake physics: bumping/tapping the dry-block during active incubation
  const handleIncubatorBump = useCallback(() => {
    if (state.scene !== 'incubate' || state.incubationComplete) return;
    logMistakeByCode?.('lal-incubation-vibration', {
      severity: 'critical',
      stepNumber: 2,
      whatWentWrong: {
        ar: 'تعرضت الحاضنة الجافة للاهتزاز أو اللمس أثناء تحضين أنابيب LAL لمدة 60 دقيقة.',
        en: 'The 37.0 °C dry-block incubator was vibrated or bumped during the 60-min LAL incubation.',
      },
      whyThisHappened: {
        ar: 'الجلطة البروتينية (Coagulin Gel) المتشكّلة بتفاعل LAL هشة ميكانيكياً وأي اهتزاز يكسّر شبكتها مسبباً سلبية كاذبة.',
        en: 'The coagulin gel matrix is mechanically fragile; vibration shears the forming clot and causes false-negative flow upon inversion.',
      },
      whatIsCorrect: {
        ar: 'اترك أنابيب الاختبار ساكنة تماماً في الحاضنة الجافة 37.0 ± 1.0 °C طوال الـ 60 دقيقة دون لمس أو اهتزاز.',
        en: 'Keep tubes completely undisturbed in the 37.0 ± 1.0 °C dry-block for the entire 60-minute incubation.',
      },
    });
    setWobbleTick((t) => t + 1);
    setState((prev) => applyIncubationVibration(prev));
    if (shouldShowAlert) {
      labAudio.playError();
      showToast(
        'error',
        { ar: 'اهتزاز الحاضنة! تكسّرت شبكة الجلطة الهلامية الهشّة أثناء الحضن (نتيجة سلبية كاذبة).', en: 'Dry-block vibrated! Fragile coagulin gel matrix disrupted during incubation.' }
      );
    }
  }, [showToast, state.incubationComplete, state.scene, shouldShowAlert, logMistakeByCode]);

  // Lift rack out of incubator after 60 min -> Scene 3 (180° Inversion)
  const handleLiftRackToRead = useCallback(() => {
    if (!state.incubationComplete) return;
    labAudio.playClick();
    setActiveTubeId('nc');
    setState((prev) => ({ ...prev, scene: 'read' }));
    showToast(
      'info',
      { ar: 'اقلب كل أنبوب بسلاسة بزاوية 180° (NC ثم PC ثم S) لفحص ثبات الجلطة الهلامية.', en: 'Smoothly invert each tube 180° (NC, PC, S) to observe gel-clot integrity.' }
    );
  }, [isAr, showToast, state.incubationComplete]);

  // Smooth 180° tube inversion via direct pointer drag on the hero tube
  const handleTubeInvertPointerDown = (
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    invertDragRef.current = {
      startY: e.clientY,
      startAngle: state.tubes[activeTubeId].inversionAngleDeg,
    };
  };

  const handleTubeInvertPointerMove = (
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!invertDragRef.current) return;
    const dy = e.clientY - invertDragRef.current.startY;
    // Dragging downward OR upward smoothly rotates the tube 0° -> 180°
    const deltaAngle = dy * 1.35;
    const nextAngle = Math.max(
      0,
      Math.min(180, Math.round(invertDragRef.current.startAngle + deltaAngle))
    );
    const prevRead = state.tubes[activeTubeId].invertedRead;
    if (!prevRead && nextAngle >= 165) {
      labAudio.playClick();
    }
    setState((prev) => setTubeInversionAngle(prev, activeTubeId, nextAngle));
  };

  const handleTubeInvertPointerUp = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
    invertDragRef.current = null;
  };

  const handleSubmitVerdict = useCallback(
    (verdict: LalVerdictId) => {
      const nextState: LalEndotoxinState = {
        ...state,
        selectedVerdict: verdict,
      };
      setState(nextState);
      const evalResult = evaluateLalRun(nextState, verdict);
      if (!evalResult.passed) {
        logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
      }
      setEvaluation(evalResult);
      if (evalResult.passed) {
        labAudio.playSuccessFanfare();
        void narrateCue(
          evalResult.expectedVerdict === 'fail'
            ? 'verdict_lal_fail'
            : 'verdict_lal_pass',
          lang
        );
      } else {
        labAudio.playError();
        void narrateCue('verdict_lal_invalid', lang);
      }
      onCompleted(evalResult.accuracyScore, evalResult.passed);
      openOverlayWithHistory(() => setResultModalOpen(true));
    },
    [lang, onCompleted, openOverlayWithHistory, state, logMistakeByCode]
  );

  // Dynamic top-bar goal string
  const goalText = useMemo(() => {
    if (state.scene === 'setup') {
      if (allPrepared) {
        return isAr
          ? 'اسحب حامل الأنابيب إلى الحاضنة الجافة 37.0 °C'
          : 'Transfer tube rack into the 37.0 °C Dry-Block Incubator';
      }
      return isAr
        ? 'ركّب طرفاً معقّماً وانقل 100 µL لكل أنبوب + 100 µL كاشف LAL'
        : 'Mount pyrogen-free tips & dispense 100 µL solution + 100 µL LAL';
    }
    if (state.scene === 'incubate') {
      if (state.incubationComplete) {
        return isAr
          ? 'اكتمل الحضن 60 دقيقة — ارفع الحامل لاختبار القلب 180°'
          : '60 min incubation complete — lift rack for 180° inversion test';
      }
      return isAr
        ? 'الحضن عند 37.0 °C (60 دقيقة) — تجنب الاهتزاز تماماً'
        : 'Incubating at 37.0 °C (60 min) — avoid any vibration';
    }
    if (!allInverted) {
      return isAr
        ? 'اقلب كل أنبوب (NC، PC، S) بزاوية 180° لقراءة الجلطة'
        : 'Smoothly invert NC, PC, and S tubes 180° to read gel clot';
    }
    return isAr
      ? 'اختر قرار مراقبة الجودة النهائي (PASS / FAIL / INVALID)'
      : 'Select final QC release verdict (PASS / FAIL / INVALID)';
  }, [allInverted, allPrepared, isAr, state.incubationComplete, state.scene]);

  // Comparison table rows for StudioResultModal
  const resultRows = useMemo<StudioComparisonRow[]>(() => {
    if (!evaluation) return [];
    const formatVerdict = (v: LalVerdictId | null) => {
      if (v === 'pass') return isAr ? 'مطابق (PASS)' : 'PASS';
      if (v === 'fail') return isAr ? 'مرفوض (FAIL)' : 'FAIL';
      if (v === 'invalid') return isAr ? 'غير صالح (INVALID)' : 'INVALID';
      return '—';
    };
    return [
      {
        id: 'nc',
        parameter: isAr ? 'الشاهد السالب NC (LRW)' : 'Negative Control (NC)',
        target: '− (Liquid)',
        yours: evaluation.clots.nc ? '+ Clot' : '− Liquid',
        inSpec: evaluation.ncValid,
      },
      {
        id: 'pc',
        parameter: isAr ? 'الشاهد الموجب PC (CSE 2λ)' : 'Positive Control (PC)',
        target: '+ (Gel Clot)',
        yours: evaluation.clots.pc ? '+ Clot' : '− Liquid',
        inSpec: evaluation.pcValid,
      },
      {
        id: 'sample',
        parameter: isAr ? 'العينة الحقنية S (1:8)' : 'Injectable Sample (S)',
        target: state.sampleContaminated ? '+ Clot (OOS)' : '− Liquid (Clean)',
        yours: evaluation.clots.s ? '+ Clot' : '− Liquid',
        inSpec: evaluation.controlsValid,
      },
      {
        id: 'hygiene',
        parameter: isAr ? 'نظافة الأطراف والحضن' : 'Tip Hygiene & Incubation',
        target: isAr ? '0 تلوث · 0 اهتزاز' : '0 Reuse · 0 Vibration',
        yours:
          evaluation.tipHygieneClean && evaluation.vibrationFree
            ? isAr
              ? 'مطابق'
              : 'Clean'
            : isAr
              ? 'خلل تقني'
              : 'Fault',
        inSpec: evaluation.tipHygieneClean && evaluation.vibrationFree,
        monoValues: false,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'قرار مراقبة الجودة' : 'QC Release Verdict',
        target: formatVerdict(evaluation.expectedVerdict),
        yours: formatVerdict(evaluation.userVerdict),
        inSpec: evaluation.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [evaluation, isAr, state.sampleContaminated]);

  const resultDiagnoses = useMemo<StudioDiagnosisItem[]>(() => {
    if (!evaluation) return [];
    return evaluation.diagnoses.map((d) => ({
      id: d.id,
      severity: d.severity,
      title: isAr ? d.title.ar : d.title.en,
      body: isAr ? d.body.ar : d.body.en,
    }));
  }, [evaluation, isAr]);

  const tipNeedsEjectWarning =
    state.pipette.hasTip &&
    state.pipette.loadedSource === null &&
    state.pipette.tipContactHistory.length > 0;

  const activeTube = state.tubes[activeTubeId];
  const activeTubeHasClot = clots[activeTubeId];
  const flowProgress = Math.max(
    0,
    Math.min(1, (activeTube.inversionAngleDeg - 75) / 95)
  );

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (resultModalOpen || labPadOpen) return null;

    if (state.scene === 'setup') {
      if (areAllLalTubesPrepared(state)) {
        return {
          stepKey: 'lal-rack-to-incubator',
          fromSelector: '[data-testid="lal-tube-rack"]',
          toSelector: '[data-testid="lal-incubator-bay"]',
          actionType: 'drag',
          label: isAr ? 'ضع في الحاضنة' : 'Incubate 37°C',
        };
      }
      if (!state.pipette.hasTip) {
        return {
          stepKey: 'lal-attach-tip',
          fromSelector: '[data-testid="lal-tip-box"]',
          actionType: 'tap',
          label: isAr ? 'ركّب طرفاً' : 'Attach tip',
        };
      }
      if (state.pipette.loadedSource === null) {
        if (tipNeedsEjectWarning) {
          return {
            stepKey: 'lal-eject-tip',
            fromSelector: '[data-testid="lal-eject-tip"]',
            actionType: 'tap',
            label: isAr ? 'تخلّص من الطرف' : 'Eject tip',
          };
        }
        const neededSource: LalSourceId =
          state.tubes.nc.baseSource === null
            ? 'lrw'
            : state.tubes.pc.baseSource === null
              ? 'cse'
              : state.tubes.s.baseSource === null
                ? 'sample'
                : 'lal';
        return {
          stepKey: `lal-asp-${neededSource}`,
          fromSelector: `[data-testid="lal-vial-${neededSource}"]`,
          toSelector: '[data-testid="lal-draggable-pipette"]',
          actionType: 'drag',
          label: isAr ? 'اسحب المحلول' : 'Aspirate',
        };
      }
      const targetTube: LalTubeId =
        state.pipette.loadedSource === 'lrw'
          ? 'nc'
          : state.pipette.loadedSource === 'cse'
            ? 'pc'
            : state.pipette.loadedSource === 'sample'
              ? 's'
              : !state.tubes.nc.lalAdded
                ? 'nc'
                : !state.tubes.pc.lalAdded
                  ? 'pc'
                  : 's';
      return {
        stepKey: `lal-disp-${state.pipette.loadedSource}-${targetTube}`,
        fromSelector: '[data-testid="lal-draggable-pipette"]',
        toSelector: `[data-testid="lal-tube-${targetTube}"]`,
        actionType: 'drag',
        label: isAr ? 'أفرغ هنا' : 'Dispense here',
      };
    }

    if (state.scene === 'incubate') {
      if (state.incubationComplete) {
        return {
          stepKey: 'lal-lift-rack',
          fromSelector: '[data-testid="lal-lift-rack"]',
          actionType: 'tap',
          label: isAr ? 'أخرج الحامل' : 'Lift rack',
        };
      }
      return null;
    }

    const unreadTube = (['nc', 'pc', 's'] as LalTubeId[]).find(
      (id) => !state.tubes[id].invertedRead
    );
    if (unreadTube) {
      if (activeTubeId !== unreadTube) {
        return {
          stepKey: `lal-select-${unreadTube}`,
          fromSelector: `[data-testid="lal-select-tube-${unreadTube}"]`,
          actionType: 'tap',
          label: isAr ? 'اختر الأنبوب' : 'Select tube',
        };
      }
      return {
        stepKey: `lal-invert-${unreadTube}`,
        fromSelector: '[data-testid="lal-inversion-slider"]',
        toSelector: '[data-testid="lal-inversion-tube"]',
        actionType: 'drag',
        label: isAr ? 'اقلب 180°' : 'Invert 180°',
      };
    }
    if (state.selectedVerdict === null) {
      return {
        stepKey: 'lal-verdict',
        fromSelector: '[data-testid="lal-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'سجّل القرار' : 'Submit verdict',
      };
    }
    return null;
  }, [activeTubeId, isAr, labPadOpen, resultModalOpen, state, tipNeedsEjectWarning]);

  return (
    <div
      data-testid="lal-workbench"
      className="h-[100dvh] w-full flex flex-col overflow-hidden studio-backdrop text-slate-900 select-none"
    >
      {/* Top Studio Bar */}
      <StudioTopBar
        backLabel={isAr ? 'الاختبارات' : 'Tests'}
        onBack={onExit}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={
          <Thermometer className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="lal-back-btn"
        resetTestId="lal-reset-btn"
        extraRightSlot={
          <button
            type="button"
            data-testid="lal-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              openOverlayWithHistory(() => setLabPadOpen(true));
            }}
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-800 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
            <span>LabPad</span>
          </button>
        }
      />

      {/* Compact 3-Scene Step Strip */}
      <div className="shrink-0 px-3 sm:px-5 pt-2 pb-1 flex items-center justify-center gap-1.5 sm:gap-2.5">
        {(
          [
            {
              id: 'setup',
              step: '1',
              ar: 'التجهيز والسحب 100 µL',
              en: '1. Setup & Pipette',
            },
            {
              id: 'incubate',
              step: '2',
              ar: 'الحضن 37 °C (60 د)',
              en: '2. 37 °C Incubation',
            },
            {
              id: 'read',
              step: '3',
              ar: 'القلب 180° والتقييم',
              en: '3. 180° Inversion',
            },
          ] as const
        ).map((s) => {
          const active = state.scene === s.id;
          const completed =
            (s.id === 'setup' && state.scene !== 'setup') ||
            (s.id === 'incubate' && state.scene === 'read');
          return (
            <div
              key={s.id}
              className={`px-2.5 sm:px-3.5 py-1 rounded-full text-[10.5px] sm:text-xs font-extrabold border transition-colors inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                  : completed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-white/80 border-slate-200 text-slate-500'
              }`}
            >
              {completed && (
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{isAr ? s.ar : s.en}</span>
            </div>
          );
        })}
      </div>

      {/* Floating Feedback Toast (fixed overlay — never clips or shifts layout) */}
      <div className="fixed top-[56px] sm:top-[62px] inset-x-0 z-40 flex justify-center pointer-events-none px-3">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              className={`px-4 py-2 rounded-2xl border shadow-lg text-[11px] sm:text-xs font-extrabold max-w-[92vw] sm:max-w-lg text-center backdrop-blur-md leading-snug ${
                toast.tone === 'error'
                  ? 'bg-rose-50/95 border-rose-300 text-rose-900'
                  : toast.tone === 'warning'
                    ? 'bg-amber-50/95 border-amber-300 text-amber-900'
                    : toast.tone === 'success'
                      ? 'bg-emerald-50/95 border-emerald-300 text-emerald-900'
                      : 'bg-white/95 border-sky-200 text-slate-800'
              }`}
            >
              {toast.message[lang]}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* MAIN SINGLE-HERO WORKBENCH STAGE */}
      <main className="flex-1 min-h-0 flex flex-col justify-between px-3 sm:px-6 pb-3 pt-1 gap-2 sm:gap-3 overflow-hidden">
        {/* ==================== SCENE 1: SETUP & MICROPIPETTING ==================== */}
        {state.scene === 'setup' && (
          <>
            {/* Center Hero Benchtop: Depyrogenated Tube Rack + Adjacent 37 °C Dry-Block Bay */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-6 max-w-5xl w-full mx-auto">
              {/* Hero 3-Tube Depyrogenated Rack */}
              <div
                data-tour="lal-tube-rack"
                data-testid="lal-tube-rack"
                onPointerDown={handleRackPointerDown}
                onPointerMove={handleRackPointerMove}
                onPointerUp={handleRackPointerUp}
                onPointerCancel={handleRackPointerCancel}
                onLostPointerCapture={() => handleRackPointerCancel()}
                style={
                  draggingRack
                    ? {
                        transform: `translate3d(${rackDragOffset.x}px, ${rackDragOffset.y}px, 0) scale(1.03)`,
                        zIndex: 40,
                      }
                    : undefined
                }
                className={`relative flex-1 w-full max-w-md sm:max-w-lg rounded-3xl bg-white/90 border shadow-lg p-3 sm:p-4 flex flex-col items-center justify-center gap-2 touch-none transition-shadow ${
                  allPrepared
                    ? 'border-sky-400 ring-2 ring-sky-400/30 cursor-grab active:cursor-grabbing'
                    : 'border-slate-200/90'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-2 text-[11px] font-extrabold text-slate-500">
                  <span>
                    {isAr
                      ? 'حامل الأنابيب منزوع البيروجينات (250 °C)'
                      : 'Depyrogenated Glass Tube Rack'}
                  </span>
                  <span
                    dir="ltr"
                    className="font-lab-mono text-[10.5px] text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg [direction:ltr]"
                  >
                    λ = {state.lambdaEuMl.toFixed(2)} · MVD {mvd.toFixed(1)}
                  </span>
                </div>

                {/* 3 Interactive Glass Reaction Tubes */}
                <div className="w-full grid grid-cols-3 gap-2 sm:gap-4 items-end pt-1">
                  {(['nc', 'pc', 's'] as const).map((id) => {
                    const tube = state.tubes[id];
                    const cfg = TUBE_CONFIG[id];
                    const hasBase = tube.baseSource !== null;
                    const fillPct = (hasBase ? 44 : 0) + (tube.lalAdded ? 44 : 0);
                    const liquidFill = getLiquidTintForTube(
                      tube.baseSource,
                      tube.lalAdded
                    );
                    const canReceive =
                      state.pipette.hasTip && state.pipette.loadedSource !== null;
                    const isSplashing = splashTubeId === id;

                    return (
                      <div
                        key={id}
                        data-testid={`lal-tube-${id}`}
                        className={`group flex flex-col items-center gap-1 p-2 rounded-2xl border transition-all touch-none ${
                          canReceive && pipetteDrag
                            ? 'bg-sky-50/80 border-sky-400 ring-2 ring-sky-300/60'
                            : canReceive
                              ? 'bg-sky-50/50 border-sky-300'
                              : 'bg-slate-50/70 border-slate-200'
                        }`}
                      >
                        {/* Borosilicate Glass Tube SVG */}
                        <div className="relative h-24 sm:h-36 w-12 sm:w-16 flex items-center justify-center">
                          <svg
                            viewBox="0 0 64 148"
                            className="w-full h-full drop-shadow-xs overflow-visible"
                            aria-hidden="true"
                          >
                            {/* Tube Rim */}
                            <ellipse
                              cx="32"
                              cy="14"
                              rx="18"
                              ry="4.5"
                              fill="#F8FAFC"
                              stroke="#94A3B8"
                              strokeWidth="2"
                            />
                            {/* Color-coded identification collar */}
                            <rect
                              x="14"
                              y="24"
                              width="36"
                              height="14"
                              rx="3"
                              fill={cfg.collar}
                              opacity="0.92"
                            />
                            <text
                              x="32"
                              y="34.5"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="10"
                              fontWeight="800"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {cfg.code}
                            </text>

                            {/* Clip path for interior liquid */}
                            <defs>
                              <clipPath id={`tube-clip-${id}`}>
                                <path d="M16 14 L16 118 A16 16 0 0 0 48 118 L48 14 Z" />
                              </clipPath>
                            </defs>

                            {/* Glass body backdrop */}
                            <path
                              d="M15 14 L15 118 A17 17 0 0 0 49 118 L49 14"
                              fill="rgba(255,255,255,0.65)"
                              stroke="#64748B"
                              strokeWidth="2"
                            />

                            {/* Liquid Column */}
                            {fillPct > 0 && (
                              <g clipPath={`url(#tube-clip-${id})`}>
                                <rect
                                  x="15"
                                  y={134 - fillPct * 0.68}
                                  width="34"
                                  height={fillPct * 0.68 + 8}
                                  fill={liquidFill}
                                  className="transition-all duration-300"
                                />
                                <ellipse
                                  cx="32"
                                  cy={134 - fillPct * 0.68}
                                  rx="16"
                                  ry="3"
                                  fill="#FFFFFF"
                                  opacity="0.55"
                                />
                              </g>
                            )}

                            {/* Droplet splash indicator */}
                            {isSplashing && (
                              <circle
                                cx="32"
                                cy="62"
                                r="5"
                                fill={cfg.collar}
                                opacity="0.8"
                              />
                            )}

                            {/* Etched volume marks */}
                            <line
                              x1="18"
                              y1="104"
                              x2="26"
                              y2="104"
                              stroke="#94A3B8"
                              strokeWidth="1.2"
                            />
                            <line
                              x1="18"
                              y1="74"
                              x2="28"
                              y2="74"
                              stroke="#94A3B8"
                              strokeWidth="1.2"
                            />

                            {/* Glass vertical specular sheen */}
                            <path
                              d="M21 20 L21 115"
                              stroke="#FFFFFF"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              opacity="0.7"
                            />
                          </svg>
                        </div>

                        {/* Label & Fill Badges */}
                        <div className="text-center leading-tight">
                          <div className="text-xs font-extrabold text-slate-900">
                            {isAr ? cfg.ar : cfg.en}
                          </div>
                          <div
                            dir="ltr"
                            className="mt-0.5 flex items-center justify-center gap-1 font-lab-mono text-[11px] font-bold"
                          >
                            <span
                              className={`px-1.5 py-0.5 rounded-md ${
                                hasBase
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200/80 text-slate-500'
                              }`}
                            >
                              {tube.baseSource
                                ? tube.baseSource.toUpperCase()
                                : '0 µL'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md ${
                                tube.lalAdded
                                  ? 'bg-violet-100 text-violet-800'
                                  : 'bg-slate-200/80 text-slate-500'
                              }`}
                            >
                              {tube.lalAdded ? '+LAL' : 'LAL'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tactile Acrylic Rack Base Bar */}
                <div className="w-full h-3 rounded-xl bg-gradient-to-r from-slate-300 via-slate-200 to-slate-300 border border-slate-300/90" />

                {allPrepared && (
                  <div className="text-[11px] font-extrabold text-sky-700 text-center">
                    {isAr
                      ? 'اسحب الحامل نحو الحاضنة الجافة 37.0 °C أو انقر على فتحات الحاضنة ←'
                      : 'Drag this rack into the 37.0 °C Dry-Block or tap the heating wells →'}
                  </div>
                )}
              </div>

              {/* Adjacent 37.0 °C Benchtop Dry-Block Bay (also Spotlight target 3) */}
              <div
                ref={incubatorBayRef}
                data-tour="lal-water-bath"
                data-testid="lal-incubator-bay"
                onClick={handleEnterIncubator}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleEnterIncubator();
                  }
                }}
                className={`w-full md:w-56 shrink-0 rounded-3xl border p-3 sm:p-4 flex md:flex-col items-center justify-between md:justify-center gap-3 transition-all cursor-pointer touch-none ${
                  allPrepared
                    ? 'bg-gradient-to-b from-amber-50 to-orange-50/80 border-amber-400 shadow-lg ring-2 ring-amber-400/40 hover:scale-[1.02]'
                    : 'bg-white/85 border-slate-200/90 shadow-sm hover:border-slate-300'
                }`}
              >
                <div className="flex items-center md:flex-col gap-2.5 text-start md:text-center">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      allPrepared
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-slate-900 text-amber-400'
                    }`}
                  >
                    <Thermometer className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      {isAr ? 'حاضنة جافة 37.0 °C' : 'Dry-Block Incubator'}
                    </div>
                    <div
                      dir="ltr"
                      className="font-lab-mono text-[11px] font-extrabold text-amber-700 [direction:ltr]"
                    >
                      37.0 °C · 60 min
                    </div>
                  </div>
                </div>

                {/* 3 Aluminum Dry-Block Wells Graphic */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-800 border border-slate-700 shadow-inner">
                  {['NC', 'PC', 'S'].map((code) => (
                    <div
                      key={code}
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center font-lab-mono text-[8.5px] font-extrabold ${
                        allPrepared
                          ? 'border-amber-400 bg-amber-950/60 text-amber-200 animate-pulse'
                          : 'border-slate-600 bg-slate-950 text-slate-500'
                      }`}
                    >
                      {code}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Tactile Pipette & Reagent Dock (Spotlight target 1) */}
            <div
              data-tour="lal-pipette-dock"
              data-testid="lal-pipette-dock"
              className="shrink-0 w-full max-w-5xl mx-auto rounded-3xl bg-white/95 border border-slate-200/90 shadow-lg p-2.5 sm:p-3.5 flex flex-col gap-2 touch-none"
            >
              {/* Row 1: Draggable 100 µL Micropipette + Sterile Tip Box & Tip Ejector Drop Zones */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Draggable 100 µL Micropipette Handle */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    data-testid="lal-draggable-pipette"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      safeSetPointerCapture(e.currentTarget, e.pointerId);
                      const adj = applyTouchPointerOffset(e.clientX, e.clientY, e.pointerType);
                      labAudio.playClick();
                      setPipetteDrag({ pointerId: e.pointerId, x: adj.x, y: adj.y });
                    }}
                    onPointerMove={(e) => {
                      if (!pipetteDrag || pipetteDrag.pointerId !== e.pointerId) return;
                      const adj = applyTouchPointerOffset(e.clientX, e.clientY, e.pointerType);
                      setPipetteDrag({ pointerId: e.pointerId, x: adj.x, y: adj.y });
                    }}
                    onPointerUp={(e) => {
                      if (!pipetteDrag || pipetteDrag.pointerId !== e.pointerId) return;
                      safeReleasePointerCapture(e.currentTarget, e.pointerId);
                      const adj = applyTouchPointerOffset(e.clientX, e.clientY, e.pointerType);
                      const hit = (testId: string) => {
                        const el = document.querySelector(`[data-testid="${testId}"]`);
                        if (!el) return false;
                        const r = el.getBoundingClientRect();
                        return (
                          adj.x >= r.left - 14 &&
                          adj.x <= r.right + 14 &&
                          adj.y >= r.top - 14 &&
                          adj.y <= r.bottom + 14
                        );
                      };
                      if (hit('lal-tip-box')) {
                        handleAttachTip();
                      } else if (hit('lal-eject-tip')) {
                        handleEjectTip();
                      } else {
                        let matched = false;
                        for (const src of SOURCE_CONFIG) {
                          if (hit(`lal-vial-${src.id}`)) {
                            handleAspirate(src.id);
                            matched = true;
                            break;
                          }
                        }
                        if (!matched) {
                          for (const tId of ['nc', 'pc', 's'] as const) {
                            if (hit(`lal-tube-${tId}`)) {
                              handleDispenseTube(tId);
                              break;
                            }
                          }
                        }
                      }
                      setPipetteDrag(null);
                    }}
                    onPointerCancel={(e) => {
                      safeReleasePointerCapture(e.currentTarget, e.pointerId);
                      setPipetteDrag(null);
                    }}
                    onLostPointerCapture={() => setPipetteDrag(null)}
                    className="h-11 px-3 rounded-xl bg-slate-900 text-sky-300 border-2 border-sky-400/70 flex items-center gap-2 shrink-0 relative cursor-grab active:cursor-grabbing touch-none shadow-sm"
                  >
                    <Droplets className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-[11px] font-extrabold text-white whitespace-nowrap">
                      {isAr ? 'اسحب الماصة 100 µL' : 'Drag 100 µL Pipette'}
                    </span>
                    {state.pipette.loadedSource && (
                      <span
                        className="w-3 h-3 rounded-full border border-white shrink-0"
                        style={{
                          backgroundColor: getSourceTint(state.pipette.loadedSource),
                        }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11px] sm:text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <span
                        dir="ltr"
                        data-testid="lal-pipette-status"
                        className={`font-lab-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                          !state.pipette.hasTip
                            ? 'bg-slate-100 text-slate-500'
                            : state.pipette.loadedSource
                              ? 'bg-sky-100 text-sky-800'
                              : tipNeedsEjectWarning
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {!state.pipette.hasTip
                          ? isAr
                            ? 'بلا طرف'
                            : 'No Tip'
                          : state.pipette.loadedSource
                            ? `100 µL ${state.pipette.loadedSource.toUpperCase()}`
                            : tipNeedsEjectWarning
                              ? isAr
                                ? 'طرف مستعمل'
                                : 'Used Tip'
                              : isAr
                                ? 'طرف معقّم ✓'
                                : 'Sterile Tip ✓'}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 truncate">
                      {!state.pipette.hasTip
                        ? isAr
                          ? 'اسحب الماصة إلى صندوق الأطراف لتركيب طرف جديد'
                          : 'Drag pipette onto Tip Box to mount a fresh pyrogen-free tip'
                        : state.pipette.loadedSource
                          ? isAr
                            ? 'اسحب الماصة إلى الأنبوب المستهدف (NC / PC / S) للتفريغ'
                            : 'Drag pipette onto target glass tube (NC / PC / S) to dispense'
                          : tipNeedsEjectWarning
                            ? isAr
                              ? 'اسحب الماصة إلى سلة الطرد قبل سحب محلول مختلف!'
                              : 'Drag pipette onto Waste Bin before switching liquids!'
                            : isAr
                              ? 'اسحب الماصة إلى قارورة المحلول بالأسفل لسحب 100 µL'
                              : 'Drag pipette onto a reagent vial below to aspirate 100 µL'}
                    </p>
                  </div>
                </div>

                {/* Pyrogen-Free Tip Box & Tip Ejector Bin Drop Zones */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <div
                    data-testid="lal-tip-box"
                    className={`h-9 px-2.5 sm:px-3 rounded-xl border-2 border-dashed text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                      !state.pipette.hasTip
                        ? 'bg-sky-50 border-sky-500 text-sky-900'
                        : 'bg-slate-50 border-slate-300 text-slate-600'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'صندوق الأطراف' : 'Tip Box'}</span>
                  </div>

                  <div
                    data-testid="lal-eject-tip"
                    className={`h-9 px-2.5 sm:px-3 rounded-xl border-2 border-dashed text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                      tipNeedsEjectWarning
                        ? 'bg-amber-50 border-amber-500 text-amber-900'
                        : 'bg-slate-50 border-slate-300 text-slate-600'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'سلة الطرد' : 'Waste Bin'}</span>
                  </div>
                </div>
              </div>

              {/* Row 2: 4 Depyrogenated Reagent Vial Drop Targets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2.5">
                {SOURCE_CONFIG.map((src) => {
                  const isLoaded = state.pipette.loadedSource === src.id;
                  return (
                    <div
                      key={src.id}
                      data-testid={`lal-vial-${src.id}`}
                      className={`rounded-2xl border px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 text-start transition-all touch-none ${
                        isLoaded
                          ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-400/30'
                          : `bg-slate-50/70 ${src.borderColor}`
                      }`}
                    >
                      <svg
                        viewBox="0 0 28 38"
                        className="w-5 h-7 sm:w-6 sm:h-8 shrink-0"
                        aria-hidden="true"
                      >
                        <rect x="8" y="2" width="12" height="6" rx="2" fill={src.capColor} />
                        <rect
                          x="5"
                          y="10"
                          width="18"
                          height="25"
                          rx="4"
                          fill="#FFFFFF"
                          stroke="#94A3B8"
                          strokeWidth="1.5"
                        />
                        <rect
                          x="6.5"
                          y="18"
                          width="15"
                          height="15.5"
                          rx="2.5"
                          fill={src.liquidColor}
                        />
                      </svg>
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {isAr ? src.ar : src.en}
                        </div>
                        <div className="text-[11px] font-bold text-slate-600 truncate">
                          {isAr ? src.subAr : src.subEn}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Floating Visual Pipette Cursor During Active Drag */}
              {pipetteDrag && (
                <div
                  className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full"
                  style={{ left: pipetteDrag.x, top: pipetteDrag.y }}
                >
                  <svg viewBox="0 0 40 96" className="w-9 h-20 drop-shadow-md" aria-hidden="true">
                    <rect x="14" y="4" width="12" height="12" rx="3" fill="#0284C7" />
                    <rect x="10" y="16" width="20" height="40" rx="7" fill="#0F172A" />
                    <path d="M 15 56 L 25 56 L 23 72 L 17 72 Z" fill="#CBD5E1" />
                    {state.pipette.hasTip && (
                      <path
                        d="M 16 72 L 24 72 L 21 94 L 19 94 Z"
                        fill={
                          state.pipette.loadedSource
                            ? getSourceTint(state.pipette.loadedSource)
                            : '#E0F2FE'
                        }
                        stroke="#0284C7"
                        strokeWidth="1.4"
                      />
                    )}
                  </svg>
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== SCENE 2: 37.0 °C VIBRATION-FREE INCUBATION ==================== */}
        {state.scene === 'incubate' && (
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 max-w-2xl w-full mx-auto">
            {/* Vibration Warning Banner */}
            <div
              className={`w-full max-w-lg rounded-2xl border px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-extrabold ${
                state.vibrationDisrupted
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : state.incubationComplete
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              {state.vibrationDisrupted ? (
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
              ) : state.incubationComplete ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
              )}
              <span>
                {state.vibrationDisrupted
                  ? isAr
                    ? 'تم رصد اهتزاز أثناء الحضن! قد يتكسر الجل الهلامي عند القراءة.'
                    : 'Vibration recorded during incubation! Fragile coagulin clot may fail.'
                  : state.incubationComplete
                    ? isAr
                      ? 'اكتمل الحضن 60 دقيقة عند 37.0 °C بنجاح! ارفع الحامل بلطف لاختبار القلب 180°.'
                      : '60 min @ 37.0 °C complete! Gently lift the rack for the 180° inversion test.'
                    : isAr
                      ? 'تجنب الاهتزاز أثناء الحضن — لا تنقر أو تحرّك الحاضنة حتى يكتمل العدّ!'
                      : 'Avoid Vibration During Incubation — do not tap or shake the block!'}
              </span>
            </div>

            {/* Hero Brand-Neutral Benchtop Dry-Block Incubator */}
            <motion.div
              key={wobbleTick}
              animate={
                wobbleTick > 0
                  ? { x: [0, -10, 10, -7, 7, -3, 0] }
                  : { x: 0 }
              }
              transition={{ duration: 0.4 }}
              data-tour="lal-water-bath"
              data-testid="lal-dry-block"
              onClick={
                state.incubationComplete
                  ? handleLiftRackToRead
                  : handleIncubatorBump
              }
              className="relative w-full max-w-lg rounded-[2rem] bg-gradient-to-b from-slate-100 to-slate-200/90 border-2 border-slate-300 shadow-2xl p-5 sm:p-6 flex flex-col items-center gap-4 cursor-pointer touch-none"
            >
              {/* Digital Instrument Panel */}
              <div className="w-full rounded-2xl bg-slate-900 border border-slate-700 p-3.5 flex items-center justify-between gap-3 shadow-inner">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {isAr ? 'حرارة البلوك الجاف' : 'DRY-BLOCK TEMP'}
                  </div>
                  <div
                    dir="ltr"
                    className="font-lab-mono text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums"
                  >
                    {LAL_TARGET_TEMP_C.toFixed(1)} °C
                  </div>
                </div>

                <div className="text-end">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {isAr ? 'زمن الحضن (USP <85>)' : 'INCUBATION TIMER'}
                  </div>
                  <div
                    dir="ltr"
                    data-testid="lal-incubation-timer"
                    className={`font-lab-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${
                      state.incubationComplete
                        ? 'text-emerald-400'
                        : 'text-sky-300'
                    }`}
                  >
                    {String(state.incubationMinutes).padStart(2, '0')} /{' '}
                    {LAL_INCUBATION_TARGET_MIN} min
                  </div>
                </div>
              </div>

              {/* Heated Aluminum Block + 3 Seated Reaction Tubes */}
              <div className="w-full rounded-2xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border border-slate-600 p-4 flex flex-col items-center gap-3 relative overflow-hidden">
                {/* Subtle thermal shimmer */}
                <div className="absolute inset-0 bg-gradient-to-t from-amber-500/15 via-transparent to-transparent pointer-events-none" />

                <div className="relative z-10 w-full grid grid-cols-3 gap-4 items-end px-4">
                  {(['nc', 'pc', 's'] as const).map((id) => {
                    const cfg = TUBE_CONFIG[id];
                    return (
                      <div key={id} className="flex flex-col items-center gap-1">
                        <div className="w-11 h-24 rounded-b-full rounded-t-md bg-white/25 border-2 border-slate-300/80 relative overflow-hidden flex flex-col justify-end">
                          <div
                            className="w-full h-12 transition-all duration-500"
                            style={{
                              backgroundColor: '#DDD6FE',
                              opacity: 0.85,
                            }}
                          />
                          <div
                            className="absolute top-1.5 inset-x-1 py-0.5 rounded text-center font-lab-mono text-[9px] font-extrabold text-white"
                            style={{ backgroundColor: cfg.collar }}
                          >
                            {cfg.code}
                          </div>
                        </div>
                        <div className="w-14 h-2 rounded-full bg-slate-950/90 border border-amber-500/40" />
                      </div>
                    );
                  })}
                </div>

                {/* Progress Bar */}
                <div className="relative z-10 w-full h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-700">
                  <div
                    className={`h-full transition-all duration-150 ${
                      state.vibrationDisrupted
                        ? 'bg-rose-500'
                        : state.incubationComplete
                          ? 'bg-emerald-400'
                          : 'bg-amber-400'
                    }`}
                    style={{
                      width: `${(state.incubationMinutes / LAL_INCUBATION_TARGET_MIN) * 100}%`,
                    }}
                  />
                </div>
              </div>

              {/* Tactile Lift Prompt once 60 min complete */}
              {state.incubationComplete ? (
                <div
                  data-testid="lal-lift-rack"
                  className="w-full rounded-2xl bg-emerald-600 text-white py-2.5 px-4 text-center text-xs sm:text-sm font-extrabold shadow-md animate-pulse"
                >
                  {isAr
                    ? 'انقر لرفع حامل الأنابيب برفق والانتقال إلى اختبار القلب 180° ←'
                    : 'Tap to gently lift the rack for the 180° Inversion Test →'}
                </div>
              ) : (
                <div className="text-[11px] font-bold text-slate-500 text-center">
                  {isAr
                    ? 'الحاضنة في وضع السكون التام (عدم اللمس يحمي شبكة الجلطة الهلامية)'
                    : 'Benchtop dry-block stabilized — keep hands off until 60 / 60 min'}
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* ==================== SCENE 3: 180° INVERSION & QC VERDICT ==================== */}
        {state.scene === 'read' && (
          <>
            {/* Top Compact 3-Tube Selector Strip */}
            <div
              data-tour="lal-tube-rack"
              className="shrink-0 w-full max-w-3xl mx-auto grid grid-cols-3 gap-2 sm:gap-3"
            >
              {(['nc', 'pc', 's'] as const).map((id) => {
                const tube = state.tubes[id];
                const cfg = TUBE_CONFIG[id];
                const selected = activeTubeId === id;
                const isClot = clots[id];
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`lal-select-tube-${id}`}
                    onClick={() => {
                      labAudio.playClick();
                      setActiveTubeId(id);
                    }}
                    className={`rounded-2xl border px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-all ${
                      selected
                        ? 'bg-slate-900 border-slate-900 text-white shadow-md'
                        : 'bg-white/90 border-slate-200 text-slate-800 hover:border-sky-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        dir="ltr"
                        className="w-7 h-7 rounded-xl font-lab-mono text-xs font-extrabold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: cfg.collar }}
                      >
                        {cfg.code}
                      </span>
                      <span className="text-[11px] sm:text-xs font-extrabold truncate">
                        {isAr ? cfg.ar : cfg.en}
                      </span>
                    </div>

                    <span
                      dir="ltr"
                      data-testid={`lal-tube-readout-${id}`}
                      className={`font-lab-mono text-[10.5px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0 ${
                        !tube.invertedRead
                          ? selected
                            ? 'bg-slate-700 text-slate-300'
                            : 'bg-slate-100 text-slate-500'
                          : isClot
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {!tube.invertedRead
                        ? `${tube.inversionAngleDeg}°`
                        : isClot
                          ? '+ CLOT'
                          : '− FLOW'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Center Hero Interactive 180° Inversion Tube */}
            <div
              data-tour="lal-water-bath"
              data-testid="lal-inversion-stage"
              className="flex-1 min-h-0 w-full max-w-3xl mx-auto rounded-3xl bg-white/95 border border-slate-200/90 shadow-lg p-3 sm:p-4 flex flex-col items-center justify-between gap-2 overflow-hidden"
            >
              <div className="w-full flex items-center justify-between gap-2 text-xs font-extrabold">
                <span className="text-slate-600 inline-flex items-center gap-1.5">
                  <RotateCw className="w-4 h-4 text-sky-600" aria-hidden="true" />
                  <span>
                    {isAr
                      ? `اسحب الأنبوب ${TUBE_CONFIG[activeTubeId].code} أو شريط الزاوية لقلبه 180°`
                      : `Drag tube ${TUBE_CONFIG[activeTubeId].code} or the angle dial smoothly to 180°`}
                  </span>
                </span>

                <span
                  dir="ltr"
                  data-testid="lal-active-angle"
                  className="font-lab-mono text-sm font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-xl tabular-nums"
                >
                  {activeTube.inversionAngleDeg}°
                </span>
              </div>

              {/* Rotatable Hero SVG Tube */}
              <div
                data-testid="lal-inversion-tube"
                onPointerDown={handleTubeInvertPointerDown}
                onPointerMove={handleTubeInvertPointerMove}
                onPointerUp={handleTubeInvertPointerUp}
                onPointerCancel={handleTubeInvertPointerUp}
                onLostPointerCapture={() => handleTubeInvertPointerUp()}
                className="flex-1 min-h-0 w-full flex items-center justify-center relative touch-none cursor-ns-resize"
              >
                <div
                  className="transition-transform duration-75 will-change-transform"
                  style={{
                    transform: `rotate(${activeTube.inversionAngleDeg}deg)`,
                  }}
                >
                  <svg
                    viewBox="0 0 110 220"
                    className="h-44 sm:h-52 w-auto drop-shadow-md overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <clipPath id="hero-invert-clip">
                        <path d="M31 24 L31 174 A24 24 0 0 0 79 174 L79 24 Z" />
                      </clipPath>
                    </defs>

                    {/* Glass Rim */}
                    <ellipse
                      cx="55"
                      cy="24"
                      rx="26"
                      ry="6"
                      fill="#F8FAFC"
                      stroke="#64748B"
                      strokeWidth="2.5"
                    />

                    {/* Outer Borosilicate Tube */}
                    <path
                      d="M30 24 L30 174 A25 25 0 0 0 80 174 L80 24"
                      fill="rgba(248,250,252,0.85)"
                      stroke="#475569"
                      strokeWidth="2.5"
                    />

                    {/* Tube Collar Badge */}
                    <rect
                      x="29"
                      y="44"
                      width="52"
                      height="22"
                      rx="4"
                      fill={TUBE_CONFIG[activeTubeId].collar}
                    />
                    <text
                      x="55"
                      y="59"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="13"
                      fontWeight="800"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {TUBE_CONFIG[activeTubeId].code}
                    </text>

                    {/* Physical Interior: Firm Gel Clot (+) vs Flowing Liquid (-) */}
                    <g clipPath="url(#hero-invert-clip)">
                      {activeTubeHasClot ? (
                        /* POSITIVE (+): Firm opaque pearlescent gel clot locked solidly at bottom (now top at 180°) */
                        <g>
                          <path
                            d="M31 132 Q55 126 79 132 L79 200 L31 200 Z"
                            fill="#F1F5F9"
                            stroke="#CBD5E1"
                            strokeWidth="1.5"
                          />
                          <path
                            d="M31 134 Q55 129 79 134 L79 198 L31 198 Z"
                            fill="#DDD6FE"
                            opacity="0.78"
                          />
                          {/* Firm gel matrix speckles */}
                          <circle cx="44" cy="156" r="2.2" fill="#FFFFFF" opacity="0.85" />
                          <circle cx="64" cy="166" r="2.5" fill="#FFFFFF" opacity="0.8" />
                          <circle cx="52" cy="178" r="2" fill="#FFFFFF" opacity="0.75" />
                          <path
                            d="M35 135 Q55 131 75 135"
                            stroke="#7C3AED"
                            strokeWidth="2"
                            fill="none"
                            opacity="0.45"
                          />
                        </g>
                      ) : (
                        /* NEGATIVE (-): Liquid slides & flows smoothly down the tube wall toward rim as angle passes 85° */
                        <g>
                          <rect
                            x="31"
                            y={132 - flowProgress * 98}
                            width="48"
                            height={68 - flowProgress * 10}
                            fill="#BAE6FD"
                            opacity="0.78"
                          />
                          {flowProgress > 0.12 && (
                            /* Visible streaming meniscus down the glass wall */
                            <path
                              d={`M34 ${132 - flowProgress * 96} Q55 ${124 - flowProgress * 94} 76 ${132 - flowProgress * 96} L76 ${152 - flowProgress * 82} Q55 ${144 - flowProgress * 78} 34 ${152 - flowProgress * 82} Z`}
                              fill="#7DD3FC"
                              opacity="0.65"
                            />
                          )}
                        </g>
                      )}
                    </g>

                    {/* Glass specular reflection */}
                    <path
                      d="M38 34 L38 170"
                      stroke="#FFFFFF"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      opacity="0.75"
                    />
                  </svg>
                </div>

                {/* Live Result Pill overlaid cleanly to side when >= 165° */}
                {activeTube.invertedRead && (
                  <div
                    data-testid="lal-active-observation"
                    className={`absolute bottom-1 end-2 px-3 py-1.5 rounded-2xl border text-xs font-extrabold shadow-xs inline-flex items-center gap-1.5 ${
                      activeTubeHasClot
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    }`}
                  >
                    {activeTubeHasClot ? (
                      <>
                        <ShieldAlert className="w-4 h-4 text-rose-600" aria-hidden="true" />
                        <span>
                          {isAr ? '+ جلطة هلامية متماسكة' : '+ Firm Gel Clot'}
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                        <span>
                          {isAr ? '− سائل متدفق (لا جلطة)' : '− Liquid Flows (No Clot)'}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Tactile 0° -> 180° Precision Inversion Slider */}
              <div className="w-full max-w-md flex items-center gap-3">
                <span dir="ltr" className="font-lab-mono text-[11px] font-bold text-slate-500">
                  0°
                </span>
                <input
                  type="range"
                  min={0}
                  max={180}
                  step={1}
                  data-testid="lal-inversion-slider"
                  aria-label={isAr ? 'زاوية قلب الأنبوب' : 'Tube inversion angle'}
                  value={activeTube.inversionAngleDeg}
                  onChange={(e) => {
                    const angle = Number(e.target.value);
                    const wasRead = activeTube.invertedRead;
                    if (!wasRead && angle >= 165) {
                      labAudio.playClick();
                    }
                    setState((prev) =>
                      setTubeInversionAngle(prev, activeTubeId, angle)
                    );
                  }}
                  className="flex-1 accent-sky-600 h-2.5 rounded-lg cursor-pointer"
                />
                <span dir="ltr" className="font-lab-mono text-[11px] font-extrabold text-sky-700">
                  180°
                </span>
              </div>
            </div>

            {/* Bottom QC Verdict Decision Bar (Unlocks once NC, PC, S are all inverted >= 165°) */}
            <div className="shrink-0 w-full max-w-3xl mx-auto">
              {allInverted ? (
                <div
                  data-testid="lal-verdict-panel"
                  className="grid grid-cols-3 gap-2 sm:gap-3"
                >
                  <button
                    type="button"
                    data-testid="lal-verdict-pass"
                    onClick={() => handleSubmitVerdict('pass')}
                    className="tactile-btn rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-emerald-700 text-white py-2.5 px-2 sm:px-4 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span className="text-[11px] sm:text-xs font-extrabold">
                      {isAr ? 'مطابق (PASS)' : 'PASS'}
                    </span>
                    <span className="text-[9.5px] opacity-90 font-semibold hidden sm:inline">
                      {isAr ? 'خالٍ من السموم الداخلية' : 'Pyrogen-Free Batch'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="lal-verdict-fail"
                    onClick={() => handleSubmitVerdict('fail')}
                    className="tactile-btn rounded-2xl bg-rose-600 hover:bg-rose-700 border-rose-700 text-white py-2.5 px-2 sm:px-4 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    <span className="text-[11px] sm:text-xs font-extrabold">
                      {isAr ? 'مرفوض (FAIL)' : 'FAIL'}
                    </span>
                    <span className="text-[9.5px] opacity-90 font-semibold hidden sm:inline">
                      {isAr ? 'ملوث بالسموم الداخلية' : 'Endotoxin Contaminated'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="lal-verdict-invalid"
                    onClick={() => handleSubmitVerdict('invalid')}
                    className="tactile-btn rounded-2xl bg-amber-500 hover:bg-amber-600 border-amber-600 text-white py-2.5 px-2 sm:px-4 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    <span className="text-[11px] sm:text-xs font-extrabold">
                      {isAr ? 'غير صالح (INVALID)' : 'INVALID'}
                    </span>
                    <span className="text-[9.5px] opacity-90 font-semibold hidden sm:inline">
                      {isAr ? 'فشل الضوابط NC أو PC' : 'Control Failure'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-white/85 border border-slate-200 px-4 py-2.5 text-center text-xs font-bold text-slate-600">
                  {isAr
                    ? 'اقلب الأنابيب الثلاثة (NC، PC، S) بزاوية 180° لتفعيل قرار مراقبة الجودة النهائي.'
                    : 'Invert all 3 tubes (NC, PC, S) to 180° to unlock the final QC release verdict.'}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* LabPad Reference Modal */}
      <LalLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* Standardized StudioResultModal with Compendial Reference Box */}
      <StudioResultModal
        open={resultModalOpen && evaluation !== null}
        labId="lal-gel-clot"
        testId="lal-result-modal"
        passed={Boolean(evaluation?.passed)}
        title={
          evaluation?.passed
            ? isAr
              ? 'اكتمل اختبار السموم الداخلية (LAL Gel-Clot)'
              : 'LAL Gel-Clot Assay Completed'
            : isAr
              ? 'يتطلب مراجعة دستورية — USP <85>'
              : 'Compendial Review Required — USP <85>'
        }
        subtitle={
          isAr
            ? 'مراقبة الجودة الميكروبيولوجية الدوائية · USP <85> / EP 2.6.14'
            : 'Pharmaceutical Microbiology QC · USP <85> / EP 2.6.14'
        }
        accuracyScore={evaluation?.accuracyScore ?? 0}
        xpBadge={evaluation?.passed ? '+360 XP' : undefined}
        rows={resultRows}
        diagnoses={resultDiagnoses}
        compendialReference={LAL_COMPENDIAL_REFERENCE}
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
        testId="lal-ghost-cue"
      />
    </div>
  );
}

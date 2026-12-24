import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  XCircle,
} from 'lucide-react';
import {
  LalMicropipetteSvg,
  LalReactionTubeSvg,
  LalReagentVialSvg,
  LalTipBoxSvg,
  LalWasteBinSvg,
} from './LalBenchSvgs';
import { getLalNextGhostCue } from './lalGhostCue';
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

const TOUCH_LIFT_PX = 22;

const IsoLtr: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <span dir="ltr" className={`inline-block [unicode-bidi:isolate] ${className}`}>
    {children}
  </span>
);

const SOURCE_CONFIG: ReadonlyArray<{
  id: LalSourceId;
  shortLabel: string;
  bottleCode: string;
  arNamePrefix: string;
  arNameLtr: string;
  en: string;
  subArPrefix?: string;
  subArLtr: string;
  subEn: string;
  liquidColor: string;
  capColor: string;
  ringColor: string;
}> = [
  {
    id: 'lrw',
    shortLabel: 'LRW',
    bottleCode: 'LRW',
    arNamePrefix: 'ماء',
    arNameLtr: 'LRW',
    en: 'LRW Water',
    subArLtr: 'NC',
    subEn: 'For NC',
    liquidColor: '#BAE6FD',
    capColor: '#0284C7',
    ringColor: 'ring-sky-400',
  },
  {
    id: 'cse',
    shortLabel: '2λ CSE',
    bottleCode: '2λ CSE',
    arNamePrefix: 'شاهد',
    arNameLtr: '2λ CSE',
    en: '2λ CSE',
    subArLtr: 'PC',
    subEn: 'For PC',
    liquidColor: '#FDE68A',
    capColor: '#D97706',
    ringColor: 'ring-amber-400',
  },
  {
    id: 'sample',
    shortLabel: 'S',
    bottleCode: '1:8',
    arNamePrefix: 'العينة',
    arNameLtr: 'S',
    en: 'Sample S',
    subArPrefix: 'تمديد',
    subArLtr: '1:8',
    subEn: '1:8 dil.',
    liquidColor: '#99F6E4',
    capColor: '#0D9488',
    ringColor: 'ring-teal-400',
  },
  {
    id: 'lal',
    shortLabel: 'LAL',
    bottleCode: 'LAL',
    arNamePrefix: 'كاشف',
    arNameLtr: 'LAL',
    en: 'LAL Reagent',
    subArLtr: '100 µL',
    subEn: '100 µL',
    liquidColor: '#DDD6FE',
    capColor: '#7C3AED',
    ringColor: 'ring-violet-400',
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

  // Real-object 1:1 draggable 100 µL Micropipette + spring-back & tactile feedback
  const [pipetteDrag, setPipetteDrag] = useState<{
    pointerId: number;
    x: number;
    y: number;
    originX: number;
    originY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    thumbLiftY: number;
    tiltDeg: number;
    hoverTarget: string | null;
  } | null>(null);
  const [pipetteSpringBack, setPipetteSpringBack] = useState<{
    x: number;
    y: number;
    toX: number;
    toY: number;
    settled: boolean;
  } | null>(null);
  const [pipettePopTick, setPipettePopTick] = useState(0);
  const [ejectingTip, setEjectingTip] = useState(false);

  // Real-object individual tube transfer into Dry-Block wells once all 3 tubes are prepared
  const [seatedInIncubator, setSeatedInIncubator] = useState<
    Record<LalTubeId, boolean>
  >({ nc: false, pc: false, s: false });
  const [tubeDrag, setTubeDrag] = useState<{
    tubeId: LalTubeId;
    pointerId: number;
    x: number;
    y: number;
    originX: number;
    originY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    thumbLiftY: number;
    hoverWell: LalTubeId | null;
  } | null>(null);
  const [tubeSpringBack, setTubeSpringBack] = useState<{
    tubeId: LalTubeId;
    x: number;
    y: number;
    toX: number;
    toY: number;
    settled: boolean;
  } | null>(null);

  const pipetteStandRef = useRef<HTMLDivElement | null>(null);
  const pipetteSpringTimerRef = useRef<number | null>(null);
  const tubeSpringTimerRef = useRef<number | null>(null);
  const ejectTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);

  // Direct vertical/arc pointer drag on the hero 180° inversion tube
  const invertDragRef = useRef<{ startY: number; startAngle: number } | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (pipetteSpringTimerRef.current) window.clearTimeout(pipetteSpringTimerRef.current);
      if (tubeSpringTimerRef.current) window.clearTimeout(tubeSpringTimerRef.current);
      if (ejectTimerRef.current) window.clearTimeout(ejectTimerRef.current);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    };
  }, []);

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
    setPipetteDrag(null);
    setPipetteSpringBack(null);
    setTubeDrag(null);
    setTubeSpringBack(null);
    setSeatedInIncubator({ nc: false, pc: false, s: false });
    setEjectingTip(false);
  }, [diagnostics]);

  // Pipette actions
  const handleAttachTip = useCallback(() => {
    labAudio.playPipetteSnap();
    setState((prev) => attachPyrogenFreeTip(prev));
    setPipettePopTick((t) => t + 1);
    if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    popTimerRef.current = window.setTimeout(() => {
      setPipettePopTick(0);
    }, 220);
    showToast(
      'info',
      { ar: 'تم تركيب طرف معقّم خالٍ من البيروجينات (100 µL).', en: 'Fresh pyrogen-free 100 µL tip mounted.' }
    );
  }, [showToast]);

  const handleEjectTip = useCallback(() => {
    if (!state.pipette.hasTip) {
      labAudio.playError();
      return;
    }
    labAudio.playTipEject();
    setEjectingTip(true);
    if (ejectTimerRef.current) window.clearTimeout(ejectTimerRef.current);
    ejectTimerRef.current = window.setTimeout(() => {
      setEjectingTip(false);
    }, 260);
    setState((prev) => ejectPipetteTip(prev));
    showToast(
      'info',
      { ar: 'تم طرد الطرف المستعمل في سلة الطرد.', en: 'Used tip ejected into waste bin.' }
    );
  }, [showToast, state.pipette.hasTip]);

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
        const labelAr = label ? `${label.arNamePrefix} ${label.arNameLtr}` : sourceId;
        showToast(
          'info',
          { ar: `تم سحب 100 µL من ${labelAr} — اسحب الماصة إلى الأنبوب المستهدف.`, en: `Aspirated 100 µL ${label?.en ?? sourceId} — drag pipette to target tube.` }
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
    setSeatedInIncubator({ nc: true, pc: true, s: true });
    setState((prev) => placeRackInDryBlock(prev));
    showToast(
      'info',
      { ar: 'بدأ الحضن عند 37.0 °C لمدة 60 د — تجنب لمس أو هز الحاضنة!', en: 'Incubating at 37.0 °C for 60 min — do NOT tap or vibrate the dry-block!' }
    );
  }, [allPrepared, showToast, shouldShowAlert]);

  const handleSeatTubeInIncubator = useCallback(
    (tubeId: LalTubeId) => {
      if (!allPrepared) return;
      labAudio.playSoftPop();
      setSeatedInIncubator((prev) => {
        const next = { ...prev, [tubeId]: true };
        if (next.nc && next.pc && next.s) {
          window.setTimeout(() => {
            labAudio.playClick();
            setState((cur) => (cur.scene === 'setup' ? placeRackInDryBlock(cur) : cur));
            showToast(
              'info',
              {
                ar: 'بدأ الحضن عند 37.0 °C لمدة 60 د — تجنب لمس أو هز الحاضنة!',
                en: 'Incubating at 37.0 °C for 60 min — do NOT tap or vibrate the dry-block!',
              }
            );
          }, 180);
        }
        return next;
      });
    },
    [allPrepared, showToast]
  );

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

  const filledStepsCount = useMemo(() => {
    return (['nc', 'pc', 's'] as const).reduce(
      (acc, id) =>
        acc + (state.tubes[id].baseSource !== null ? 1 : 0) + (state.tubes[id].lalAdded ? 1 : 0),
      0
    );
  }, [state.tubes]);

  const isAnyDragActive =
    pipetteDrag !== null ||
    pipetteSpringBack !== null ||
    tubeDrag !== null ||
    tubeSpringBack !== null ||
    draggingRack;

  const ghostCue = useMemo(
    () =>
      getLalNextGhostCue({
        state,
        activeTubeId,
        seatedInIncubator,
        isAr,
        isExamMode,
        isBlocked: resultModalOpen || labPadOpen || isAnyDragActive,
      }),
    [activeTubeId, isAnyDragActive, isAr, isExamMode, labPadOpen, resultModalOpen, seatedInIncubator, state]
  );

  // Subtle training-only pulsing ring strictly on the next required vial/target (never shown in Exam Mode)
  const nextRequiredTargetId = useMemo(() => {
    if (isExamMode || !ghostCue?.toSelector) return null;
    const match = ghostCue.toSelector.match(/data-testid="([^"]+)"/);
    return match ? match[1] : null;
  }, [ghostCue, isExamMode]);

  const detectPipetteTarget = useCallback((tipX: number, tipY: number): string | null => {
    const candidates = [
      'lal-tip-box',
      'lal-eject-tip',
      ...SOURCE_CONFIG.map((s) => `lal-vial-${s.id}`),
      'lal-tube-nc',
      'lal-tube-pc',
      'lal-tube-s',
    ];
    for (const testId of candidates) {
      const el = document.querySelector(`[data-testid="${testId}"]`);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const pad = 12;
      if (
        tipX >= r.left - pad &&
        tipX <= r.right + pad &&
        tipY >= r.top - pad &&
        tipY <= r.bottom + pad
      ) {
        return testId;
      }
    }
    return null;
  }, []);

  const detectIncubatorWell = useCallback((x: number, y: number): LalTubeId | null => {
    for (const id of ['nc', 'pc', 's'] as const) {
      const el = document.querySelector(`[data-testid="lal-incubator-well-${id}"]`);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left - 18 && x <= r.right + 18 && y >= r.top - 18 && y <= r.bottom + 18) {
        return id;
      }
    }
    const bayEl = incubatorBayRef.current;
    if (bayEl) {
      const r = bayEl.getBoundingClientRect();
      if (x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12) {
        return (['nc', 'pc', 's'] as const).find((id) => !seatedInIncubator[id]) ?? null;
      }
    }
    return null;
  }, [seatedInIncubator]);

  const startPipetteSpringBack = useCallback((fromX: number, fromY: number, toX: number, toY: number) => {
    if (pipetteSpringTimerRef.current) window.clearTimeout(pipetteSpringTimerRef.current);
    setPipetteSpringBack({ x: fromX, y: fromY, toX, toY, settled: false });
    requestAnimationFrame(() => {
      setPipetteSpringBack((prev) => (prev ? { ...prev, settled: true } : null));
    });
    pipetteSpringTimerRef.current = window.setTimeout(() => {
      setPipetteSpringBack(null);
    }, 190);
  }, []);

  const startTubeSpringBack = useCallback(
    (tubeId: LalTubeId, fromX: number, fromY: number, toX: number, toY: number) => {
      if (tubeSpringTimerRef.current) window.clearTimeout(tubeSpringTimerRef.current);
      setTubeSpringBack({ tubeId, x: fromX, y: fromY, toX, toY, settled: false });
      requestAnimationFrame(() => {
        setTubeSpringBack((prev) => (prev ? { ...prev, settled: true } : null));
      });
      tubeSpringTimerRef.current = window.setTimeout(() => {
        setTubeSpringBack(null);
      }, 190);
    },
    []
  );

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
      <div className="shrink-0 px-2.5 sm:px-5 pt-1.5 pb-1 flex items-center justify-center gap-1 sm:gap-2.5">
        {(
          [
            {
              id: 'setup',
              node: isAr ? (
                <>
                  التجهيز <IsoLtr className="tabular-nums">100 µL</IsoLtr>
                </>
              ) : (
                '1. Setup & Pipette'
              ),
            },
            {
              id: 'incubate',
              node: isAr ? (
                <>
                  الحضن <IsoLtr className="tabular-nums">37 °C</IsoLtr> (<IsoLtr className="tabular-nums">60 د</IsoLtr>)
                </>
              ) : (
                <>
                  2. <IsoLtr>37 °C</IsoLtr> Incubate
                </>
              ),
            },
            {
              id: 'read',
              node: isAr ? (
                <>
                  القلب <IsoLtr className="tabular-nums">180°</IsoLtr>
                </>
              ) : (
                <>
                  3. <IsoLtr>180°</IsoLtr> Invert
                </>
              ),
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
              className={`px-2 sm:px-3.5 py-1 rounded-full text-[10.5px] sm:text-xs font-extrabold border transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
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
              <span>{s.node}</span>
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
      <main className="flex-1 min-h-0 flex flex-col justify-between px-2.5 sm:px-6 pb-2 sm:pb-3 pt-0.5 sm:pt-1 gap-1.5 sm:gap-2.5 overflow-hidden">
        {/* ==================== SCENE 1: SETUP & MICROPIPETTING ==================== */}
        {state.scene === 'setup' && (
          <>
            {/* Center Hero Benchtop: Depyrogenated Tube Rack + Compact Dry-Block Incubator */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row items-stretch md:items-center justify-center gap-1.5 sm:gap-5 max-w-5xl w-full mx-auto">
              {/* Hero 3-Tube Depyrogenated Borosilicate Rack */}
              <div
                data-tour="lal-tube-rack"
                data-testid="lal-tube-rack"
                onPointerDown={(e) => {
                  // Only start whole-rack drag if user didn't grab an individual tube
                  if ((e.target as HTMLElement).closest('[data-lal-tube-handle="true"]')) return;
                  handleRackPointerDown(e);
                }}
                onPointerMove={handleRackPointerMove}
                onPointerUp={handleRackPointerUp}
                onPointerCancel={handleRackPointerCancel}
                onLostPointerCapture={() => handleRackPointerCancel()}
                style={
                  draggingRack
                    ? {
                        transform: `translate3d(${rackDragOffset.x}px, ${rackDragOffset.y}px, 0) scale(1.02)`,
                        zIndex: 40,
                      }
                    : undefined
                }
                className={`relative flex-1 min-h-0 w-full max-w-md sm:max-w-lg mx-auto rounded-2xl sm:rounded-3xl bg-white/95 border shadow-md px-2.5 py-2 sm:p-4 flex flex-col items-center justify-between gap-1.5 sm:gap-2 touch-none transition-shadow ${
                  allPrepared
                    ? 'border-sky-400 ring-2 ring-sky-400/25 cursor-grab active:cursor-grabbing'
                    : 'border-slate-200/90'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px] font-extrabold text-slate-600">
                  <span className="truncate">
                    {isAr ? (
                      <>
                        حامل الأنابيب منزوع البيروجينات (<IsoLtr className="tabular-nums">250 °C</IsoLtr>)
                      </>
                    ) : (
                      'Depyrogenated Glass Tube Rack'
                    )}
                  </span>
                  <IsoLtr className="font-lab-mono text-[10px] sm:text-[10.5px] text-sky-800 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded-md tabular-nums shrink-0 whitespace-nowrap">
                    λ = {state.lambdaEuMl.toFixed(2)} · MVD {mvd.toFixed(1)}
                  </IsoLtr>
                </div>

                {/* 3 Interactive Borosilicate Glass Reaction Tubes */}
                <div className="w-full flex-1 min-h-0 grid grid-cols-3 gap-2 sm:gap-3.5 items-end px-0.5 sm:px-2">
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
                    const isPipetteHovering = pipetteDrag?.hoverTarget === `lal-tube-${id}`;
                    const isSeated = seatedInIncubator[id];
                    const isTubeAirborne =
                      tubeDrag?.tubeId === id || tubeSpringBack?.tubeId === id;
                    const isHintTarget =
                      !isExamMode &&
                      (nextRequiredTargetId === `lal-tube-${id}` ||
                        (allPrepared && !isSeated && ghostCue?.stepId === `lal-transfer-${id}`));

                    return (
                      <div
                        key={id}
                        data-testid={`lal-tube-${id}`}
                        data-lal-tube-handle={allPrepared && !isSeated ? 'true' : undefined}
                        onPointerDown={(e) => {
                          if (!allPrepared || isSeated || state.scene !== 'setup') return;
                          e.stopPropagation();
                          e.preventDefault();
                          safeSetPointerCapture(e.currentTarget, e.pointerId);
                          const rect = e.currentTarget.getBoundingClientRect();
                          const cx = rect.left + rect.width / 2;
                          const cy = rect.top + rect.height / 2;
                          const thumbLiftY = e.pointerType === 'touch' ? TOUCH_LIFT_PX : 0;
                          labAudio.playSoftPop();
                          setTubeDrag({
                            tubeId: id,
                            pointerId: e.pointerId,
                            x: cx,
                            y: cy,
                            originX: cx,
                            originY: cy,
                            grabOffsetX: e.clientX - cx,
                            grabOffsetY: e.clientY - cy,
                            thumbLiftY,
                            hoverWell: null,
                          });
                        }}
                        onPointerMove={(e) => {
                          if (!tubeDrag || tubeDrag.tubeId !== id || tubeDrag.pointerId !== e.pointerId) return;
                          const nx = e.clientX - tubeDrag.grabOffsetX;
                          const ny = e.clientY - tubeDrag.grabOffsetY - tubeDrag.thumbLiftY;
                          const well = detectIncubatorWell(nx, ny);
                          setTubeDrag((prev) =>
                            prev && prev.tubeId === id ? { ...prev, x: nx, y: ny, hoverWell: well } : prev
                          );
                        }}
                        onPointerUp={(e) => {
                          if (!tubeDrag || tubeDrag.tubeId !== id || tubeDrag.pointerId !== e.pointerId) return;
                          safeReleasePointerCapture(e.currentTarget, e.pointerId);
                          const nx = e.clientX - tubeDrag.grabOffsetX;
                          const ny = e.clientY - tubeDrag.grabOffsetY - tubeDrag.thumbLiftY;
                          const well = detectIncubatorWell(nx, ny);
                          const originX = tubeDrag.originX;
                          const originY = tubeDrag.originY;
                          setTubeDrag(null);
                          if (well) {
                            handleSeatTubeInIncubator(id);
                          } else {
                            startTubeSpringBack(id, nx, ny, originX, originY);
                          }
                        }}
                        onPointerCancel={(e) => {
                          if (!tubeDrag || tubeDrag.tubeId !== id) return;
                          safeReleasePointerCapture(e.currentTarget, e.pointerId);
                          startTubeSpringBack(id, tubeDrag.x, tubeDrag.y, tubeDrag.originX, tubeDrag.originY);
                          setTubeDrag(null);
                        }}
                        onLostPointerCapture={() => {
                          if (tubeDrag && tubeDrag.tubeId === id) {
                            setTubeDrag(null);
                          }
                        }}
                        className={`group flex flex-col items-center justify-end gap-1 px-1.5 py-1.5 sm:p-2 rounded-2xl border transition-all touch-none ${
                          allPrepared && !isSeated ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          isPipetteHovering
                            ? 'bg-sky-100/90 border-sky-500 ring-2 ring-sky-400 scale-[1.03]'
                            : isHintTarget
                              ? 'bg-sky-50/75 border-sky-400 ring-2 ring-sky-400/50 animate-pulse'
                              : canReceive && pipetteDrag
                                ? 'bg-sky-50/60 border-sky-300'
                                : 'bg-slate-50/75 border-slate-200'
                        }`}
                      >
                        {/* Borosilicate Glass Tube (shows dashed empty slot while airborne or seated in incubator) */}
                        <div className="relative h-[86px] sm:h-32 w-12 sm:w-16 flex items-end justify-center">
                          {isSeated ? (
                            <div className="w-10 h-16 rounded-b-full rounded-t-md border border-dashed border-emerald-400 bg-emerald-50/70 flex items-center justify-center">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            </div>
                          ) : isTubeAirborne ? (
                            <div className="w-10 h-20 rounded-b-full rounded-t-md border-2 border-dashed border-sky-300 bg-sky-50/50" />
                          ) : (
                            <LalReactionTubeSvg
                              id={id}
                              code={cfg.code}
                              collarColor={cfg.collar}
                              fillPct={fillPct}
                              liquidColor={liquidFill}
                              splashing={isSplashing}
                              className="h-[86px] sm:h-32 w-auto"
                            />
                          )}
                        </div>

                        {/* Label & Bright Fill Mini-Badges */}
                        <div className="text-center leading-tight w-full">
                          <div className="text-[11px] sm:text-xs font-extrabold text-slate-900 truncate">
                            {isAr ? cfg.ar : cfg.en}
                          </div>
                          <div className="mt-0.5 flex items-center justify-center gap-1 font-lab-mono text-[9.5px] sm:text-[10.5px] font-extrabold tabular-nums">
                            <IsoLtr
                              className={`px-1 py-0.5 rounded transition-colors ${
                                hasBase
                                  ? 'bg-emerald-500 text-white shadow-xs'
                                  : 'bg-slate-200/80 text-slate-500'
                              }`}
                            >
                              {tube.baseSource
                                ? '100 µL'
                                : '0 µL'}
                            </IsoLtr>
                            <IsoLtr
                              className={`px-1 py-0.5 rounded transition-colors ${
                                tube.lalAdded
                                  ? 'bg-violet-600 text-white shadow-xs'
                                  : 'bg-slate-200/80 text-slate-500'
                              }`}
                            >
                              LAL
                            </IsoLtr>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Brushed-Aluminum Acrylic Rack Base + Slim Fill Progress Counter */}
                <div className="w-full space-y-1">
                  <div className="w-full h-2.5 sm:h-3 rounded-lg bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400/90 border border-slate-400/70 shadow-inner" />
                  <div className="flex items-center gap-2 px-0.5">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          allPrepared ? 'bg-emerald-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${(filledStepsCount / 6) * 100}%` }}
                      />
                    </div>
                    <IsoLtr className="font-lab-mono text-[10px] font-extrabold text-slate-600 tabular-nums shrink-0">
                      {filledStepsCount}/6
                    </IsoLtr>
                  </div>
                </div>
              </div>

              {/* Realistic Compact Aluminum/Slate Dry-Block Incubator */}
              <div
                ref={incubatorBayRef}
                data-tour="lal-water-bath"
                data-testid="lal-incubator-bay"
                onClick={() => {
                  if (allPrepared) handleEnterIncubator();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (allPrepared) handleEnterIncubator();
                  }
                }}
                className={`w-full md:w-56 shrink-0 rounded-2xl sm:rounded-3xl border px-3 py-2 sm:p-3.5 flex md:flex-col items-center justify-between md:justify-center gap-2.5 transition-all cursor-pointer touch-none bg-gradient-to-b from-slate-200 via-slate-100 to-slate-300/90 ${
                  allPrepared
                    ? 'border-amber-400 shadow-lg ring-2 ring-amber-400/40'
                    : 'border-slate-300 shadow-sm hover:border-slate-400'
                }`}
              >
                {/* Left/Top: Recessed LED Readout */}
                <div className="flex md:flex-col items-center gap-2 min-w-0">
                  <div className="rounded-xl bg-slate-950 border border-slate-700 px-2.5 py-1.5 shadow-inner flex items-center gap-2 shrink-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        allPrepared ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="font-lab-mono leading-none tabular-nums">
                      <IsoLtr className="text-xs sm:text-sm font-extrabold text-amber-400">
                        37.0 °C
                      </IsoLtr>
                      <span className="mx-1 text-slate-600 text-[10px]">|</span>
                      <IsoLtr className="text-[10.5px] sm:text-xs font-extrabold text-sky-300">
                        {isAr ? '60 د' : '60 min'}
                      </IsoLtr>
                    </div>
                  </div>
                  <div className="text-[10.5px] sm:text-xs font-extrabold text-slate-800 whitespace-nowrap">
                    {isAr ? 'حاضنة جافة' : 'Dry-Block Incubator'}
                  </div>
                </div>

                {/* Right/Bottom: Recessed Aluminum Block with 3 Cylindrical Heating Wells */}
                <div className="rounded-xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border border-slate-600 px-2.5 py-2 shadow-inner flex items-center gap-2 shrink-0">
                  {(['nc', 'pc', 's'] as const).map((id) => {
                    const cfg = TUBE_CONFIG[id];
                    const seated = seatedInIncubator[id];
                    const wellHover = tubeDrag?.hoverWell === id;
                    return (
                      <div
                        key={id}
                        data-testid={`lal-incubator-well-${id}`}
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-lab-mono text-[9px] font-extrabold transition-all ${
                          seated
                            ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.4)]'
                            : wellHover
                              ? 'border-amber-300 bg-amber-900/80 text-amber-100 scale-110'
                              : allPrepared
                                ? 'border-amber-400/90 bg-amber-950/70 text-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                                : 'border-slate-500 bg-slate-950 text-slate-400'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full me-0.5 shrink-0"
                          style={{ backgroundColor: cfg.collar, opacity: seated ? 1 : 0.65 }}
                          aria-hidden="true"
                        />
                        <IsoLtr>{cfg.code}</IsoLtr>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Pipetting Bench: Real SVG Micropipette, Tip Box, Waste Bin + 4 Standing Vials */}
            <div
              data-tour="lal-pipette-dock"
              data-testid="lal-pipette-dock"
              className="shrink-0 w-full max-w-5xl mx-auto rounded-2xl sm:rounded-3xl bg-white/95 border border-slate-200/90 shadow-md px-2 py-2 sm:p-3 flex flex-col gap-2 touch-none"
            >
              {/* Row 1: Real Draggable 100 µL Micropipette | Open Sterile Tip Box | Flip-Top Waste Bin */}
              <div className="grid grid-cols-[1.25fr_1fr_1fr] items-end gap-1.5 sm:gap-3">
                {/* 1. Real Draggable SVG Micropipette Seated in Stand */}
                <div className="flex flex-col items-center justify-end gap-0.5">
                  <div
                    ref={pipetteStandRef}
                    data-testid="lal-draggable-pipette"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      safeSetPointerCapture(e.currentTarget, e.pointerId);
                      const rect = e.currentTarget.getBoundingClientRect();
                      const cx = rect.left + rect.width / 2;
                      const cy = rect.top + rect.height / 2;
                      const thumbLiftY = e.pointerType === 'touch' ? TOUCH_LIFT_PX : 0;
                      labAudio.playClick();
                      setPipetteDrag({
                        pointerId: e.pointerId,
                        x: cx,
                        y: cy,
                        originX: cx,
                        originY: cy,
                        grabOffsetX: e.clientX - cx,
                        grabOffsetY: e.clientY - cy,
                        thumbLiftY,
                        tiltDeg: 0,
                        hoverTarget: null,
                      });
                    }}
                    onPointerMove={(e) => {
                      if (!pipetteDrag || pipetteDrag.pointerId !== e.pointerId) return;
                      const nx = e.clientX - pipetteDrag.grabOffsetX;
                      const ny = e.clientY - pipetteDrag.grabOffsetY - pipetteDrag.thumbLiftY;
                      // Tip nozzle lies near the bottom center of the floating 64x134 SVG (~56px below center)
                      const tipX = nx;
                      const tipY = ny + 54;
                      const hoverTarget = detectPipetteTarget(tipX, tipY);
                      const isOverVial = Boolean(hoverTarget?.startsWith('lal-vial-'));
                      const dx = nx - pipetteDrag.x;
                      const targetTilt = isOverVial
                        ? -16
                        : Math.max(-10, Math.min(10, dx * 0.65));
                      setPipetteDrag((prev) =>
                        prev
                          ? { ...prev, x: nx, y: ny, tiltDeg: targetTilt, hoverTarget }
                          : null
                      );
                    }}
                    onPointerUp={(e) => {
                      if (!pipetteDrag || pipetteDrag.pointerId !== e.pointerId) return;
                      safeReleasePointerCapture(e.currentTarget, e.pointerId);
                      const nx = e.clientX - pipetteDrag.grabOffsetX;
                      const ny = e.clientY - pipetteDrag.grabOffsetY - pipetteDrag.thumbLiftY;
                      const tipX = nx;
                      const tipY = ny + 54;
                      const target = detectPipetteTarget(tipX, tipY);
                      const originX = pipetteDrag.originX;
                      const originY = pipetteDrag.originY;
                      setPipetteDrag(null);

                      if (target === 'lal-tip-box') {
                        handleAttachTip();
                      } else if (target === 'lal-eject-tip') {
                        handleEjectTip();
                      } else if (target && target.startsWith('lal-vial-')) {
                        const srcId = target.replace('lal-vial-', '') as LalSourceId;
                        handleAspirate(srcId);
                      } else if (target && target.startsWith('lal-tube-')) {
                        const tId = target.replace('lal-tube-', '') as LalTubeId;
                        handleDispenseTube(tId);
                      } else {
                        startPipetteSpringBack(nx, ny, originX, originY);
                      }
                    }}
                    onPointerCancel={(e) => {
                      if (!pipetteDrag) return;
                      safeReleasePointerCapture(e.currentTarget, e.pointerId);
                      startPipetteSpringBack(
                        pipetteDrag.x,
                        pipetteDrag.y,
                        pipetteDrag.originX,
                        pipetteDrag.originY
                      );
                      setPipetteDrag(null);
                    }}
                    onLostPointerCapture={() => setPipetteDrag(null)}
                    className={`relative w-full h-[76px] sm:h-[88px] rounded-2xl border flex items-center justify-center cursor-grab active:cursor-grabbing touch-none transition-colors ${
                      pipetteDrag || pipetteSpringBack
                        ? 'bg-slate-50/70 border-2 border-dashed border-sky-300'
                        : 'bg-gradient-to-b from-slate-50 to-slate-100/90 border-slate-200 hover:border-sky-300'
                    }`}
                    aria-label={isAr ? 'الماصة الدقيقة 100 µL' : '100 µL Micropipette'}
                  >
                    {/* Faint stand slot base */}
                    <div className="absolute bottom-1.5 w-14 h-2 rounded-full bg-slate-300/60 pointer-events-none" />
                    {pipetteDrag || pipetteSpringBack ? (
                      <div className="w-7 h-14 rounded-lg border-2 border-dashed border-slate-300/80 pointer-events-none" />
                    ) : (
                      <LalMicropipetteSvg
                        hasTip={state.pipette.hasTip}
                        liquidColor={
                          state.pipette.loadedSource
                            ? getSourceTint(state.pipette.loadedSource)
                            : null
                        }
                        volumeText="100"
                        className="w-11 h-[74px] sm:w-12 sm:h-[84px] drop-shadow-xs"
                        popScale={pipettePopTick > 0}
                        ejectingTip={ejectingTip}
                      />
                    )}
                  </div>
                  <span
                    data-testid="lal-pipette-status"
                    className={`text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-md whitespace-nowrap leading-none ${
                      !state.pipette.hasTip
                        ? 'bg-slate-100 text-slate-600'
                        : state.pipette.loadedSource
                          ? 'bg-sky-100 text-sky-900'
                          : tipNeedsEjectWarning
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {!state.pipette.hasTip ? (
                      isAr ? 'بلا طرف' : 'No tip'
                    ) : state.pipette.loadedSource ? (
                      <IsoLtr className="font-lab-mono tabular-nums">100 µL</IsoLtr>
                    ) : tipNeedsEjectWarning ? (
                      isAr ? 'طرف مستعمل' : 'Used tip'
                    ) : (
                      isAr ? 'طرف معقّم' : 'Sterile tip'
                    )}
                  </span>
                </div>

                {/* 2. Real SVG Open Hinged Sterile Tip Box */}
                <div
                  data-testid="lal-tip-box"
                  className={`flex flex-col items-center justify-end gap-0.5 px-1 py-1 rounded-2xl border transition-all ${
                    pipetteDrag?.hoverTarget === 'lal-tip-box'
                      ? 'bg-sky-100/90 border-sky-500 ring-2 ring-sky-400 scale-[1.03]'
                      : !isExamMode && nextRequiredTargetId === 'lal-tip-box'
                        ? 'bg-sky-50/80 border-sky-400 ring-2 ring-sky-400/50 animate-pulse'
                        : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <LalTipBoxSvg
                    hasEmptySlot={state.pipette.hasTip}
                    emptyCount={state.pipette.tipsUsedCount}
                    highlight={!isExamMode && nextRequiredTargetId === 'lal-tip-box'}
                    hoverActive={pipetteDrag?.hoverTarget === 'lal-tip-box'}
                    className="w-[74px] h-[60px] sm:w-[86px] sm:h-[68px]"
                  />
                  <span className="text-[10.5px] sm:text-[11px] font-extrabold text-slate-800 whitespace-nowrap leading-none">
                    {isAr ? 'صندوق الأطراف' : 'Tip Box'}
                  </span>
                </div>

                {/* 3. Real SVG Benchtop Tip Waste Bin */}
                <div
                  data-testid="lal-eject-tip"
                  className={`flex flex-col items-center justify-end gap-0.5 px-1 py-1 rounded-2xl border transition-all ${
                    pipetteDrag?.hoverTarget === 'lal-eject-tip'
                      ? 'bg-rose-100/90 border-rose-500 ring-2 ring-rose-400 scale-[1.03]'
                      : !isExamMode && nextRequiredTargetId === 'lal-eject-tip'
                        ? 'bg-rose-50/80 border-rose-400 ring-2 ring-rose-400/50 animate-pulse'
                        : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <LalWasteBinSvg
                    highlight={!isExamMode && nextRequiredTargetId === 'lal-eject-tip'}
                    hoverActive={pipetteDrag?.hoverTarget === 'lal-eject-tip'}
                    lidOpen={ejectingTip}
                    className="w-[58px] h-[60px] sm:w-[66px] sm:h-[68px]"
                  />
                  <span className="text-[10.5px] sm:text-[11px] font-extrabold text-slate-800 whitespace-nowrap leading-none">
                    {isAr ? 'سلة الطرد' : 'Waste Bin'}
                  </span>
                </div>
              </div>

              {/* Row 2: 4 Standing Borosilicate Reagent Vials (Balanced grid-cols-4) */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 pt-1 border-t border-slate-100">
                {SOURCE_CONFIG.map((src) => {
                  const isLoaded = state.pipette.loadedSource === src.id;
                  const isHovered = pipetteDrag?.hoverTarget === `lal-vial-${src.id}`;
                  const isNextVial =
                    !isExamMode && nextRequiredTargetId === `lal-vial-${src.id}`;

                  return (
                    <div
                      key={src.id}
                      data-testid={`lal-vial-${src.id}`}
                      className={`rounded-2xl border px-0.5 py-1 sm:px-2 sm:py-1.5 flex flex-col items-center justify-center gap-0.5 text-center transition-all touch-none ${
                        isHovered
                          ? `bg-sky-50 border-sky-500 ring-2 ${src.ringColor} scale-[1.04]`
                          : isNextVial
                            ? `bg-white border-sky-400 ring-2 ${src.ringColor} animate-pulse`
                            : isLoaded
                              ? 'bg-sky-50/70 border-sky-400'
                              : 'bg-slate-50/60 border-slate-200'
                      }`}
                    >
                      <LalReagentVialSvg
                        capColor={src.capColor}
                        liquidColor={src.liquidColor}
                        labelCode={src.bottleCode}
                        className="w-10 h-12 sm:w-12 sm:h-14"
                      />
                      <div className="leading-tight w-full min-w-0">
                        <div className="text-[10px] sm:text-[11px] font-extrabold text-slate-900 truncate">
                          {isAr ? (
                            <>
                              {src.arNamePrefix}{' '}
                              <IsoLtr className="font-lab-mono">{src.arNameLtr}</IsoLtr>
                            </>
                          ) : (
                            <IsoLtr>{src.en}</IsoLtr>
                          )}
                        </div>
                        <div className="text-[9.5px] sm:text-[10px] font-bold text-slate-500 truncate">
                          {isAr ? (
                            src.subArPrefix ? (
                              <>
                                {src.subArPrefix}{' '}
                                <IsoLtr className="font-lab-mono tabular-nums">
                                  {src.subArLtr}
                                </IsoLtr>
                              </>
                            ) : (
                              <IsoLtr className="font-lab-mono tabular-nums">
                                {src.subArLtr}
                              </IsoLtr>
                            )
                          ) : (
                            <IsoLtr className="tabular-nums">{src.subEn}</IsoLtr>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Topmost 1:1 GPU Portal Layers for Real-Object Dragging & 180 ms Spring-Back */}
            {typeof document !== 'undefined' &&
              (pipetteDrag || pipetteSpringBack) &&
              createPortal(
                <div className="fixed inset-0 z-50 pointer-events-none" aria-hidden="true">
                  {pipetteDrag && (
                    <div
                      style={{
                        position: 'fixed',
                        left: 0,
                        top: 0,
                        transform: `translate3d(${pipetteDrag.x}px, ${pipetteDrag.y}px, 0) translate(-50%, -50%)`,
                        willChange: 'transform',
                      }}
                    >
                      <LalMicropipetteSvg
                        hasTip={state.pipette.hasTip}
                        liquidColor={
                          state.pipette.loadedSource
                            ? getSourceTint(state.pipette.loadedSource)
                            : null
                        }
                        volumeText="100"
                        angleDeg={pipetteDrag.tiltDeg}
                        className="w-16 h-[132px] drop-shadow-xl"
                      />
                    </div>
                  )}
                  {pipetteSpringBack && (
                    <div
                      style={{
                        position: 'fixed',
                        left: 0,
                        top: 0,
                        transform: `translate3d(${
                          pipetteSpringBack.settled ? pipetteSpringBack.toX : pipetteSpringBack.x
                        }px, ${
                          pipetteSpringBack.settled ? pipetteSpringBack.toY : pipetteSpringBack.y
                        }px, 0) translate(-50%, -50%) scale(${pipetteSpringBack.settled ? 0.65 : 1})`,
                        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                        willChange: 'transform',
                      }}
                    >
                      <LalMicropipetteSvg
                        hasTip={state.pipette.hasTip}
                        liquidColor={
                          state.pipette.loadedSource
                            ? getSourceTint(state.pipette.loadedSource)
                            : null
                        }
                        volumeText="100"
                        className="w-16 h-[132px] drop-shadow-lg"
                      />
                    </div>
                  )}
                </div>,
                document.body
              )}

            {typeof document !== 'undefined' &&
              (tubeDrag || tubeSpringBack) &&
              createPortal(
                <div className="fixed inset-0 z-50 pointer-events-none" aria-hidden="true">
                  {tubeDrag && (
                    <div
                      style={{
                        position: 'fixed',
                        left: 0,
                        top: 0,
                        transform: `translate3d(${tubeDrag.x}px, ${tubeDrag.y}px, 0) translate(-50%, -50%) scale(1.06)`,
                        willChange: 'transform',
                      }}
                    >
                      <LalReactionTubeSvg
                        id={`drag-${tubeDrag.tubeId}`}
                        code={TUBE_CONFIG[tubeDrag.tubeId].code}
                        collarColor={TUBE_CONFIG[tubeDrag.tubeId].collar}
                        fillPct={88}
                        liquidColor={getLiquidTintForTube(
                          state.tubes[tubeDrag.tubeId].baseSource,
                          state.tubes[tubeDrag.tubeId].lalAdded
                        )}
                        className="w-14 h-28 drop-shadow-xl"
                      />
                    </div>
                  )}
                  {tubeSpringBack && (
                    <div
                      style={{
                        position: 'fixed',
                        left: 0,
                        top: 0,
                        transform: `translate3d(${
                          tubeSpringBack.settled ? tubeSpringBack.toX : tubeSpringBack.x
                        }px, ${
                          tubeSpringBack.settled ? tubeSpringBack.toY : tubeSpringBack.y
                        }px, 0) translate(-50%, -50%)`,
                        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                        willChange: 'transform',
                      }}
                    >
                      <LalReactionTubeSvg
                        id={`spring-${tubeSpringBack.tubeId}`}
                        code={TUBE_CONFIG[tubeSpringBack.tubeId].code}
                        collarColor={TUBE_CONFIG[tubeSpringBack.tubeId].collar}
                        fillPct={88}
                        liquidColor={getLiquidTintForTube(
                          state.tubes[tubeSpringBack.tubeId].baseSource,
                          state.tubes[tubeSpringBack.tubeId].lalAdded
                        )}
                        className="w-14 h-28 drop-shadow-lg"
                      />
                    </div>
                  )}
                </div>,
                document.body
              )}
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
                {state.vibrationDisrupted ? (
                  isAr
                    ? 'تم رصد اهتزاز أثناء الحضن! قد يتكسر الجل الهلامي عند القراءة.'
                    : 'Vibration recorded during incubation! Fragile coagulin clot may fail.'
                ) : state.incubationComplete ? (
                  isAr ? (
                    <>
                      اكتمل الحضن (<IsoLtr className="tabular-nums">60 د</IsoLtr>) عند{' '}
                      <IsoLtr className="tabular-nums">37.0 °C</IsoLtr> بنجاح! ارفع الحامل بلطف للقلب{' '}
                      <IsoLtr className="tabular-nums">180°</IsoLtr>.
                    </>
                  ) : (
                    <>
                      <IsoLtr className="tabular-nums">60 min</IsoLtr> @{' '}
                      <IsoLtr className="tabular-nums">37.0 °C</IsoLtr> complete! Gently lift the rack
                      for the <IsoLtr className="tabular-nums">180°</IsoLtr> inversion test.
                    </>
                  )
                ) : isAr ? (
                  'تجنب الاهتزاز أثناء الحضن — لا تنقر أو تحرّك الحاضنة حتى يكتمل العدّ!'
                ) : (
                  'Avoid Vibration During Incubation — do not tap or shake the block!'
                )}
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
                  <IsoLtr className="font-lab-mono text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums">
                    {LAL_TARGET_TEMP_C.toFixed(1)} °C
                  </IsoLtr>
                </div>

                <div className="text-end">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {isAr ? (
                      <>
                        زمن الحضن (<IsoLtr>USP &lt;85&gt;</IsoLtr>)
                      </>
                    ) : (
                      'INCUBATION TIMER'
                    )}
                  </div>
                  <IsoLtr
                    className={`font-lab-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${
                      state.incubationComplete
                        ? 'text-emerald-400'
                        : 'text-sky-300'
                    }`}
                  >
                    <span data-testid="lal-incubation-timer">
                      {String(state.incubationMinutes).padStart(2, '0')} /{' '}
                      {LAL_INCUBATION_TARGET_MIN} {isAr ? 'د' : 'min'}
                    </span>
                  </IsoLtr>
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
                    {isAr ? (
                      <>
                        اسحب الأنبوب <IsoLtr className="font-lab-mono">{TUBE_CONFIG[activeTubeId].code}</IsoLtr> أو شريط الزاوية لقلبه{' '}
                        <IsoLtr className="tabular-nums">180°</IsoLtr>
                      </>
                    ) : (
                      <>
                        Drag tube <IsoLtr className="font-lab-mono">{TUBE_CONFIG[activeTubeId].code}</IsoLtr> or the angle dial smoothly to{' '}
                        <IsoLtr className="tabular-nums">180°</IsoLtr>
                      </>
                    )}
                  </span>
                </span>

                <IsoLtr className="font-lab-mono text-sm font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-xl tabular-nums">
                  <span data-testid="lal-active-angle">{activeTube.inversionAngleDeg}°</span>
                </IsoLtr>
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
                  {isAr ? (
                    <>
                      اقلب الأنابيب الثلاثة (<IsoLtr>NC</IsoLtr>، <IsoLtr>PC</IsoLtr>، <IsoLtr>S</IsoLtr>) بزاوية{' '}
                      <IsoLtr className="tabular-nums">180°</IsoLtr> لتفعيل قرار مراقبة الجودة النهائي.
                    </>
                  ) : (
                    <>
                      Invert all 3 tubes (<IsoLtr>NC, PC, S</IsoLtr>) to{' '}
                      <IsoLtr className="tabular-nums">180°</IsoLtr> to unlock the final QC release verdict.
                    </>
                  )}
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

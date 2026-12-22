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
  BiochemIsolateId,
  BiochemOutcome,
  BiochemTestTab,
  COAGULASE_ROCK_TARGET_SEC,
  OXIDASE_TIMER_DURATION_SEC,
  OxidaseToolId,
  RAPID_BIOCHEM_COMPENDIAL_REFERENCE,
  RapidBiochemEvaluationResult,
  RapidBiochemState,
  UNKNOWN_ISOLATES,
  areAllThreeTestsRecorded,
  createInitialBiochemState,
  dispenseCatalaseH2O2Drop,
  dispenseRabbitPlasma,
  emulsifyCoagulaseColony,
  evaluateRapidBiochemRun,
  isCatalaseBubbling,
  pickCatalaseColony,
  pickCoagulaseColony,
  pickOxidaseColony,
  recordCatalaseResult,
  recordCoagulaseResult,
  recordOxidaseResult,
  resetOxidaseStrip,
  rockCoagulaseSlide,
  selectCatalaseTool,
  selectCoagulaseTool,
  selectOxidaseTool,
  smearOxidaseStrip,
  startOxidaseTimer,
  stepOxidaseTimer,
  transferCatalaseColonyToSlide,
} from '../../engine/rapidBiochemEngine';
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
import { RapidBiochemLabPadModal } from './RapidBiochemLabPadModal';
import { RapidBiochemCatalaseStage } from './RapidBiochemCatalaseStage';
import { RapidBiochemOxidaseStage } from './RapidBiochemOxidaseStage';
import { RapidBiochemCoagulaseStage } from './RapidBiochemCoagulaseStage';
import { RapidBiochemIdentifyPanel } from './RapidBiochemIdentifyPanel';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';

export interface RapidBiochemWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function formatOutcomeShort(
  outcome: BiochemOutcome | null,
  isAr: boolean
): string {
  if (outcome === 'positive') return isAr ? 'إيجابي (+)' : 'Positive (+)';
  if (outcome === 'negative') return isAr ? 'سلبي (−)' : 'Negative (−)';
  return '—';
}

/**
 * Dedicated Hands-On Rapid Biochemical Identification Bench
 * (Catalase 3% H₂O₂ · Oxidase TMPD Strip · Slide Coagulase Rabbit Plasma).
 * Strict 100dvh zero-scroll Single-Hero Tactile Studio, 100% bilingual & brand-neutral.
 */
export function RapidBiochemWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: RapidBiochemWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<RapidBiochemState>(() =>
    createInitialBiochemState()
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] =
    useState<RapidBiochemEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const narratedOxidaseDoneRef = useRef(false);

  const isolate = UNKNOWN_ISOLATES[state.isolateId];

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || resultModalOpen || labPadOpen || state.submitted) {
      return null;
    }

    if (state.activeTab === 'catalase') {
      if (!state.catalaseColonyPicked) {
        return {
          stepKey: 'biochem-cat-pick',
          fromSelector: '[data-testid="biochem-catalase-drag-stick"]',
          toSelector: '[data-testid="biochem-catalase-dish"]',
          actionType: 'drag',
          label: isAr ? 'التقط مستعمرة' : 'Pick colony',
        };
      }
      if (!state.catalaseColonyOnSlide) {
        return {
          stepKey: 'biochem-cat-slide',
          fromSelector: '[data-testid="biochem-catalase-drag-stick"]',
          toSelector: '[data-testid="biochem-catalase-slide"]',
          actionType: 'drag',
          label: isAr ? 'انقل للشريحة' : 'Place on slide',
        };
      }
      if (state.catalaseH2O2Drops < 1) {
        return {
          stepKey: 'biochem-cat-h2o2',
          fromSelector: '[data-testid="biochem-h2o2-dropper"]',
          toSelector: '[data-testid="biochem-catalase-slide"]',
          actionType: 'drag',
          label: isAr ? 'أضف H₂O₂' : 'Add H₂O₂',
        };
      }
      if (!state.recordedCatalase) {
        return {
          stepKey: 'biochem-cat-record',
          fromSelector: isCatalaseBubbling(state)
            ? '[data-testid="biochem-catalase-record-positive"]'
            : '[data-testid="biochem-catalase-record-negative"]',
          actionType: 'tap',
          label: isAr ? 'سجّل النتيجة' : 'Record result',
        };
      }
      if (!state.recordedOxidase) {
        const nextTab: BiochemTestTab = 'oxidase';
        return {
          stepKey: 'biochem-cat-to-ox',
          fromSelector: `[data-testid="biochem-tab-${nextTab}"]`,
          actionType: 'tap',
          label: isAr ? 'انتقل للأوكسيداز' : 'Next: Oxidase',
        };
      }
      if (!state.recordedCoagulase) {
        const nextTab: BiochemTestTab = 'coagulase';
        return {
          stepKey: 'biochem-cat-to-coag',
          fromSelector: `[data-testid="biochem-tab-${nextTab}"]`,
          actionType: 'tap',
          label: isAr ? 'انتقل للمخثّرة' : 'Next: Coagulase',
        };
      }
      const idTab: BiochemTestTab = 'identify';
      return {
        stepKey: 'biochem-cat-to-id',
        fromSelector: `[data-testid="biochem-tab-${idTab}"]`,
        actionType: 'tap',
        label: isAr ? 'شخّص العزلة' : 'Identify isolate',
      };
    }

    if (state.activeTab === 'oxidase') {
      if (state.oxidaseFalsePositiveActive) {
        return {
          stepKey: 'biochem-ox-reset',
          fromSelector: '[data-testid="biochem-oxidase-fresh-strip-btn"]',
          actionType: 'tap',
          label: isAr ? 'شريط جديد' : 'Fresh strip',
        };
      }
      if (!state.oxidaseColonyPicked) {
        return {
          stepKey: 'biochem-ox-pick',
          fromSelector: '[data-testid="biochem-oxidase-drag-plastic"]',
          toSelector: '[data-testid="biochem-oxidase-dish"]',
          actionType: 'drag',
          label: isAr ? 'استخدم العصا البلاستيكية' : 'Use plastic stick',
        };
      }
      if (!state.oxidaseSmeared) {
        return {
          stepKey: 'biochem-ox-smear',
          fromSelector: '[data-testid="biochem-oxidase-drag-plastic"]',
          toSelector: '[data-testid="biochem-oxidase-strip"]',
          actionType: 'drag',
          label: isAr ? 'امسح على الشريط' : 'Smear on strip',
        };
      }
      if (state.oxidaseTimerSec < OXIDASE_TIMER_DURATION_SEC) {
        return {
          stepKey: 'biochem-ox-wait',
          fromSelector: '[data-testid="biochem-oxidase-strip"]',
          actionType: 'tap',
          label: isAr ? 'انتظر 10 ثوانٍ' : 'Wait 10 s',
        };
      }
      if (!state.recordedOxidase) {
        return {
          stepKey: 'biochem-ox-record',
          fromSelector: '[data-testid="biochem-oxidase-record-positive"]',
          actionType: 'tap',
          label: isAr ? 'سجّل الملاحظة' : 'Record result',
        };
      }
      if (!state.recordedCoagulase) {
        const nextTab: BiochemTestTab = 'coagulase';
        return {
          stepKey: 'biochem-ox-to-coag',
          fromSelector: `[data-testid="biochem-tab-${nextTab}"]`,
          actionType: 'tap',
          label: isAr ? 'انتقل للمخثّرة' : 'Next: Coagulase',
        };
      }
      if (!state.recordedCatalase) {
        const nextTab: BiochemTestTab = 'catalase';
        return {
          stepKey: 'biochem-ox-to-cat',
          fromSelector: `[data-testid="biochem-tab-${nextTab}"]`,
          actionType: 'tap',
          label: isAr ? 'انتقل للكاتالاز' : 'Next: Catalase',
        };
      }
      const idTab: BiochemTestTab = 'identify';
      return {
        stepKey: 'biochem-ox-to-id',
        fromSelector: `[data-testid="biochem-tab-${idTab}"]`,
        actionType: 'tap',
        label: isAr ? 'شخّص العزلة' : 'Identify isolate',
      };
    }

    if (state.activeTab === 'coagulase') {
      if (!state.coagulasePlasmaDispensed) {
        return {
          stepKey: 'biochem-coag-plasma',
          fromSelector: '[data-testid="biochem-coagulase-drag-plasma"]',
          toSelector: '[data-testid="biochem-coagulase-slide"]',
          actionType: 'drag',
          label: isAr ? 'أضف البلازما' : 'Add plasma',
        };
      }
      if (!state.coagulaseColonyPicked) {
        return {
          stepKey: 'biochem-coag-pick',
          fromSelector: '[data-testid="biochem-coagulase-drag-stick"]',
          toSelector: '[data-testid="biochem-coagulase-dish"]',
          actionType: 'drag',
          label: isAr ? 'التقط مستعمرة' : 'Pick colony',
        };
      }
      if (!state.coagulaseEmulsified) {
        return {
          stepKey: 'biochem-coag-emulsify',
          fromSelector: '[data-testid="biochem-coagulase-drag-stick"]',
          toSelector: '[data-testid="biochem-coagulase-slide"]',
          actionType: 'drag',
          label: isAr ? 'امزج بالشريحة' : 'Emulsify on slide',
        };
      }
      if (state.coagulaseRockSec < COAGULASE_ROCK_TARGET_SEC) {
        return {
          stepKey: 'biochem-coag-rock',
          fromSelector: '[data-testid="biochem-coagulase-slide"]',
          actionType: 'tap',
          label: isAr ? 'حرّك الشريحة' : 'Rock slide',
        };
      }
      if (!state.recordedCoagulase) {
        return {
          stepKey: 'biochem-coag-record',
          fromSelector: '[data-testid="biochem-coagulase-record-positive"]',
          actionType: 'tap',
          label: isAr ? 'سجّل الملاحظة' : 'Record result',
        };
      }
      if (!state.recordedCatalase) {
        const nextTab: BiochemTestTab = 'catalase';
        return {
          stepKey: 'biochem-coag-to-cat',
          fromSelector: `[data-testid="biochem-tab-${nextTab}"]`,
          actionType: 'tap',
          label: isAr ? 'انتقل للكاتالاز' : 'Next: Catalase',
        };
      }
      if (!state.recordedOxidase) {
        const nextTab: BiochemTestTab = 'oxidase';
        return {
          stepKey: 'biochem-coag-to-ox',
          fromSelector: `[data-testid="biochem-tab-${nextTab}"]`,
          actionType: 'tap',
          label: isAr ? 'انتقل للأوكسيداز' : 'Next: Oxidase',
        };
      }
      const idTab: BiochemTestTab = 'identify';
      return {
        stepKey: 'biochem-coag-to-id',
        fromSelector: `[data-testid="biochem-tab-${idTab}"]`,
        actionType: 'tap',
        label: isAr ? 'شخّص العزلة' : 'Identify isolate',
      };
    }

    if (!state.recordedCatalase) {
      const tab: BiochemTestTab = 'catalase';
      return {
        stepKey: 'biochem-id-need-cat',
        fromSelector: `[data-testid="biochem-tab-${tab}"]`,
        actionType: 'tap',
        label: isAr ? 'أكمل الكاتالاز' : 'Complete Catalase',
      };
    }
    if (!state.recordedOxidase) {
      const tab: BiochemTestTab = 'oxidase';
      return {
        stepKey: 'biochem-id-need-ox',
        fromSelector: `[data-testid="biochem-tab-${tab}"]`,
        actionType: 'tap',
        label: isAr ? 'أكمل الأوكسيداز' : 'Complete Oxidase',
      };
    }
    if (!state.recordedCoagulase) {
      const tab: BiochemTestTab = 'coagulase';
      return {
        stepKey: 'biochem-id-need-coag',
        fromSelector: `[data-testid="biochem-tab-${tab}"]`,
        actionType: 'tap',
        label: isAr ? 'أكمل المخثّرة' : 'Complete Coagulase',
      };
    }
    if (!state.selectedIsolateId) {
      const firstId: BiochemIsolateId = 's-aureus';
      return {
        stepKey: 'biochem-id-select',
        fromSelector: `[data-testid="biochem-identify-card-${firstId}"]`,
        actionType: 'tap',
        label: isAr ? 'اختر العزلة المطابقة' : 'Select isolate',
      };
    }
    return {
      stepKey: 'biochem-id-submit',
      fromSelector: '[data-testid="biochem-submit-id-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التشخيص' : 'Submit ID',
    };
  }, [isExamMode, resultModalOpen, labPadOpen, isAr, state]);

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

  useEffect(() => {
    if (state.recordedCatalase !== null) {
      markStepDone?.('catalase-test');
    }
    if (state.recordedOxidase !== null) {
      markStepDone?.('oxidase-test');
    }
    if (state.recordedCoagulase !== null && state.submitted) {
      markStepDone?.('coagulase-and-id');
    }
  }, [
    state.recordedCatalase,
    state.recordedOxidase,
    state.recordedCoagulase,
    state.submitted,
    markStepDone,
  ]);

  // Multi-level History API back stack for overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(
          overlayHistoryDepthRef.current + 2,
          'rapid_biochem_overlay'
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

  // Test 2 Oxidase crisp accelerated 10-second timer (completes smoothly in ~2.5s real time while ticking to 10.0s)
  useEffect(() => {
    if (!state.oxidaseTimerRunning) return;
    const interval = window.setInterval(() => {
      labAudio.playClockTick(1.15);
      setState((prev) => stepOxidaseTimer(prev, 0.5));
    }, 125);
    return () => window.clearInterval(interval);
  }, [state.oxidaseTimerRunning]);

  // Notify when Oxidase 10.0s timer reaches completion
  useEffect(() => {
    if (
      state.oxidaseTimerSec >= OXIDASE_TIMER_DURATION_SEC &&
      !narratedOxidaseDoneRef.current
    ) {
      narratedOxidaseDoneRef.current = true;
      labAudio.playSterileChime();
      showToast(
        'info',
        { ar: 'انتهت 10 ثوانٍ على شريط TMPD! راقب اللون وسجّل النتيجة', en: '10.0s elapsed on the TMPD strip! Observe color and record your result' }
      );
    }
  }, [state.oxidaseTimerSec, isAr, showToast]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopAllLoops();
    diagnostics?.resetDiagnostics();
    narratedOxidaseDoneRef.current = false;
    setState(createInitialBiochemState());
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
    showToast(
      'info',
      { ar: 'تم تحميل عزلة بكتيرية مجهولة جديدة', en: 'New randomized unknown isolate loaded on the bench' }
    );
  }, [diagnostics, showToast]);

  const handleSwitchTab = (tab: BiochemTestTab) => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeTab: tab }));
  };

  // ==================== TEST 1 HANDLERS ====================
  const handlePickCatalaseColony = useCallback(() => {
    labAudio.playSoftPop();
    setState((prev) => pickCatalaseColony(selectCatalaseTool(prev, 'wooden-stick')));
  }, []);

  const handleTransferCatalaseColony = useCallback(() => {
    labAudio.playSoftPop();
    setState((prev) => transferCatalaseColonyToSlide(prev));
    showToast(
      'info',
      { ar: 'تم مسح المستعمرة على الشريحة — اسحب الآن قطّارة 3% H₂O₂ فوقها واضغط مطوّلاً', en: 'Colony smeared on slide — drag the 3% H₂O₂ dropper over it and hold to squeeze drops' }
    );
  }, [isAr, showToast]);

  const handleDispenseH2O2 = useCallback(() => {
    setState((prev) => {
      if (!prev.catalaseColonyOnSlide) {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'انقل مستعمرة بكتيرية بالعود الخشبي إلى الشريحة أولاً قبل إضافة 3% H₂O₂', en: 'Smear a colony onto the slide with the wooden stick before adding 3% H₂O₂' }
        );
        return prev;
      }
      if (prev.catalaseH2O2Drops >= 2) return prev;
      const next = dispenseCatalaseH2O2Drop(prev);
      labAudio.playLiquidDrop();
      if (isCatalaseBubbling(next)) {
        labAudio.playCatalaseFizz(1.4);
        showToast(
          'success',
          { ar: 'فوران فوري واضح لفقاعات O₂ على الشريحة!', en: 'Vigorous O₂ effervescence bubbles rising immediately!' }
        );
      } else {
        showToast(
          'info',
          { ar: 'بقيت قطرة 3% H₂O₂ صافية وهادئة بلا أي فقاعات', en: 'The 3% H₂O₂ drop remains completely clear and still' }
        );
      }
      return next;
    });
  }, [isAr, showToast]);

  const handleRecordCatalase = useCallback(
    (outcome: BiochemOutcome) => {
      labAudio.playSuccess();
      setState((prev) => recordCatalaseResult(prev, outcome));
      if (!muted) {
        void narrateCue('step_biochem_catalase', lang);
      }
      showToast(
        'success',
        { ar: `تم تسجيل الكاتالاز: ${formatOutcomeShort(outcome, true)} — انتقل لاختبار الأوكسيداز`, en: `Catalase recorded: ${formatOutcomeShort(outcome, false)} — proceed to Test 2: Oxidase` }
      );
    },
    [isAr, lang, muted, showToast]
  );

  // ==================== TEST 2 HANDLERS ====================
  const handlePickOxidaseColony = useCallback(
    (tool: Exclude<OxidaseToolId, null>) => {
      labAudio.playSoftPop();
      setState((prev) => pickOxidaseColony(selectOxidaseTool(prev, tool)));
    },
    []
  );

  const handleSmearOxidaseStrip = useCallback(
    (tool: Exclude<OxidaseToolId, null>) => {
      narratedOxidaseDoneRef.current = false;
      setState((prev) => {
        const prepared = prev.oxidaseColonyPicked
          ? prev
          : pickOxidaseColony(selectOxidaseTool(prev, tool));
        const smeared = smearOxidaseStrip(prepared);
        const withTimer = startOxidaseTimer(smeared);
        if (withTimer.oxidaseFalsePositiveActive) {
          logMistakeByCode?.('metal-loop-oxidase-false-positive', {
            severity: 'critical',
            stepNumber: 2,
            whatWentWrong: {
              ar: 'استُخدمت عروة نيكروم معدنية لفرك المستعمرة على شريط الأوكسيداز TMPD.',
              en: 'A metal nichrome wire loop was used to smear the colony onto the TMPD oxidase strip.',
            },
            whyThisHappened: {
              ar: 'أيونات الحديد في سبيكة النيكروم تؤكسد صبغة TMPD كيميائياً وتُظهر لوناً بنفسجياً إيجابياً كاذباً.',
              en: 'Iron in nichrome wire chemically oxidizes TMPD dye, triggering a false-positive purple reaction.',
            },
            whatIsCorrect: {
              ar: 'استخدم دائماً عروة بلاستيكية أو عوداً خشبياً غير معدني عند إجراء اختبار الأوكسيداز.',
              en: 'Always use a sterile plastic loop or non-metallic applicator for the TMPD oxidase test.',
            },
          });
          if (shouldShowAlert) {
            labAudio.playError();
            showToast(
              'warning',
              { ar: 'تنبيه SOP! العروة المعدنية تؤكسد TMPD كاذباً بالحديد — اضغط "شريط جديد" واستخدم العروة البلاستيكية', en: 'SOP Warning! Metal nichrome wire triggers false-positive iron oxidation — use Fresh Strip + Plastic Loop' }
            );
          } else {
            labAudio.playSoftPop();
            showToast(
              'info',
              { ar: 'اكتمل فرك العينة على شريط TMPD — بدأ مؤقت 10 ثوانٍ تلقائياً', en: 'Colony rubbed onto TMPD strip — 10-second timer started automatically' }
            );
          }
        } else {
          labAudio.playSoftPop();
          showToast(
            'info',
            { ar: 'اكتمل فرك العينة على شريط TMPD — بدأ مؤقت 10 ثوانٍ تلقائياً', en: 'Colony rubbed onto TMPD strip — 10-second timer started automatically' }
          );
        }
        return withTimer;
      });
    },
    [showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleResetOxidaseStrip = useCallback(() => {
    labAudio.playClick();
    narratedOxidaseDoneRef.current = false;
    setState((prev) => resetOxidaseStrip(prev));
    showToast(
      'info',
      { ar: 'تم تجهيز شريط أوكسيداز جديد — اسحب العروة البلاستيكية المعقّمة الآن', en: 'Fresh white oxidase strip placed — drag the Sterile Plastic Loop now' }
    );
  }, [isAr, showToast]);

  const handleRecordOxidase = useCallback(
    (outcome: BiochemOutcome) => {
      labAudio.playSuccess();
      setState((prev) => recordOxidaseResult(prev, outcome));
      if (!muted) {
        void narrateCue('step_biochem_oxidase', lang);
      }
      showToast(
        'success',
        { ar: `تم تسجيل الأوكسيداز: ${formatOutcomeShort(outcome, true)} — انتقل لاختبار الكوأغيولاز`, en: `Oxidase recorded: ${formatOutcomeShort(outcome, false)} — proceed to Test 3: Coagulase` }
      );
    },
    [isAr, lang, muted, showToast]
  );

  // ==================== TEST 3 HANDLERS ====================
  const handleDispensePlasma = useCallback(() => {
    labAudio.playLiquidDrop();
    setState((prev) => dispenseRabbitPlasma(prev));
    showToast(
      'info',
      { ar: 'تم تقطير بلازما الأرانب — اسحب العود الخشبي للطبق ثم دوّره دائرياً داخل القطرة', en: 'Rabbit Plasma dispensed — drag the Wooden Stick to pick a colony and swirl inside the drop' }
    );
  }, [isAr, showToast]);

  const handlePickCoagulaseColony = useCallback(() => {
    labAudio.playSoftPop();
    setState((prev) => pickCoagulaseColony(selectCoagulaseTool(prev, 'wooden-stick')));
  }, []);

  const handleEmulsifyCoagulase = useCallback(() => {
    labAudio.playSoftPop();
    setState((prev) => emulsifyCoagulaseColony(prev));
    showToast(
      'info',
      { ar: 'اكتمل الاستحلاب — أمسك الشريحة واسحبها يميناً ويساراً بشكل متناوب لمراقبة التكتّل', en: 'Colony emulsified — grab the slide and rock it left & right alternately to inspect clumping' }
    );
  }, [isAr, showToast]);

  const handleRockSlide = useCallback((stepSec = 1.7) => {
    labAudio.playClick();
    setState((prev) => {
      const next = rockCoagulaseSlide(prev, stepSec);
      if (prev.coagulaseRockSec < 10 && next.coagulaseRockSec >= 10) {
        labAudio.playSterileChime();
      }
      return next;
    });
  }, []);

  const handleRecordCoagulase = useCallback(
    (outcome: BiochemOutcome) => {
      labAudio.playSuccess();
      setState((prev) => recordCoagulaseResult(prev, outcome));
      if (!muted) {
        void narrateCue('step_biochem_coagulase', lang);
      }
      showToast(
        'success',
        { ar: `تم تسجيل الكوأغيولاز: ${formatOutcomeShort(outcome, true)} — انتقل للتشخيص النهائي`, en: `Coagulase recorded: ${formatOutcomeShort(outcome, false)} — open Step 4: Identify` }
      );
    },
    [isAr, lang, muted, showToast]
  );

  // ==================== STEP 4 FINAL ID HANDLERS ====================
  const handleSelectIsolate = (id: BiochemIsolateId) => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, selectedIsolateId: id }));
  };

  const handleSubmitFinalId = () => {
    const result = evaluateRapidBiochemRun(state);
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
        void narrateCue('verdict_biochem_pass', lang);
      }
    } else {
      labAudio.playError();
      if (!muted) {
        void narrateCue('verdict_biochem_fail', lang);
      }
    }
    onCompleted(result.accuracyScore, result.passed);
  };

  // ==================== RESULT MODAL DATA ====================
  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!evaluation) return [];
    const targetIso = evaluation.isolate;
    return [
      {
        id: 'catalase',
        parameter: isAr ? 'الكاتالاز (3% H₂O₂)' : 'Catalase (3% H₂O₂)',
        target: formatOutcomeShort(targetIso.catalase, isAr),
        yours: formatOutcomeShort(state.recordedCatalase, isAr),
        inSpec: evaluation.catalaseCorrect,
        monoValues: false,
      },
      {
        id: 'oxidase',
        parameter: isAr ? 'الأوكسيداز (شريط TMPD)' : 'Oxidase (TMPD Strip)',
        target: formatOutcomeShort(targetIso.oxidase, isAr),
        yours: formatOutcomeShort(state.recordedOxidase, isAr),
        inSpec: evaluation.oxidaseCorrect,
        monoValues: false,
      },
      {
        id: 'oxidase-loop',
        parameter: isAr ? 'أداة الأوكسيداز (SOP)' : 'Oxidase Loop Discipline',
        target: isAr ? 'بلاستيكية (لا معدن)' : 'Non-Metal Loop',
        yours: evaluation.usedMetalLoopOnOxidase
          ? isAr
            ? 'عروة نيكروم معدنية'
            : 'Metal Nichrome Used'
          : isAr
            ? 'عروة بلاستيكية نظيفة'
            : 'Sterile Plastic Loop',
        inSpec: !evaluation.usedMetalLoopOnOxidase,
        monoValues: false,
      },
      {
        id: 'coagulase',
        parameter: isAr ? 'الكوأغيولاز الشرائحي' : 'Slide Coagulase',
        target: formatOutcomeShort(targetIso.coagulase, isAr),
        yours: formatOutcomeShort(state.recordedCoagulase, isAr),
        inSpec: evaluation.coagulaseCorrect,
        monoValues: false,
      },
      {
        id: 'final-id',
        parameter: isAr ? 'التشخيص النهائي' : 'Final Organism ID',
        target: targetIso.scientificName,
        yours: evaluation.selectedIsolate?.scientificName ?? '—',
        inSpec: evaluation.finalIdCorrect,
        monoValues: false,
      },
    ];
  }, [evaluation, isAr, state.recordedCatalase, state.recordedOxidase, state.recordedCoagulase]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!evaluation) return [];
    return evaluation.diagnoses.map((d) => ({
      id: d.id,
      severity: d.severity,
      title: d.title[lang],
      body: d.body[lang],
    }));
  }, [evaluation, lang]);

  const allThreeDone = areAllThreeTestsRecorded(state);

  const tabs: {
    id: BiochemTestTab;
    num: string;
    label: string;
    done: boolean;
  }[] = [
    {
      id: 'catalase',
      num: '1',
      label: isAr ? 'الكاتالاز' : 'Catalase',
      done: state.recordedCatalase !== null,
    },
    {
      id: 'oxidase',
      num: '2',
      label: isAr ? 'الأوكسيداز' : 'Oxidase',
      done: state.recordedOxidase !== null,
    },
    {
      id: 'coagulase',
      num: '3',
      label: isAr ? 'الكوأغيولاز' : 'Coagulase',
      done: state.recordedCoagulase !== null,
    },
    {
      id: 'identify',
      num: '4',
      label: isAr ? 'التشخيص' : 'Identify',
      done: state.submitted,
    },
  ];

  return (
    <div
      data-testid="rapid-biochem-workbench"
      className="h-[100dvh] w-full overflow-hidden studio-backdrop text-slate-900 flex flex-col select-none"
    >
      {/* Unified Studio Top Bar */}
      <StudioTopBar
        backLabel={isAr ? 'المكتبة' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'عزلة جديدة' : 'New Isolate'}
        goalText={
          isAr
            ? 'منضدة الاختبارات الكيميائية الحيوية السريعة — CLSI M35-A2'
            : 'Rapid Biochemical Identification Bench — CLSI M35-A2'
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
            data-testid="biochem-labpad-trigger"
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

      {/* Main 100dvh Zero-Scroll Single-Hero Studio Workspace */}
      <main className="flex-1 min-h-0 flex flex-col px-2.5 sm:px-5 py-2 sm:py-3 max-w-5xl w-full mx-auto gap-2">
        {/* 4-Step Tactile Progression Bar */}
        <nav
          data-tour="biochem-tabs"
          aria-label={isAr ? 'مراحل الاختبار السريع' : 'Rapid Biochemical Test Steps'}
          className="shrink-0 grid grid-cols-4 gap-1.5 sm:gap-2 bg-white/90 border border-slate-200 rounded-2xl p-1.5 shadow-2xs"
        >
          {tabs.map((tab) => {
            const active = state.activeTab === tab.id;
            const highlightIdentify = tab.id === 'identify' && allThreeDone && !active;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`biochem-tab-${tab.id}`}
                onClick={() => handleSwitchTab(tab.id)}
                className={`h-9 sm:h-10 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : highlightIdentify
                      ? 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : tab.done
                        ? 'bg-sky-50 text-sky-900 hover:bg-sky-100'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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

        {/* Hero Bench Card */}
        <section className="relative flex-1 min-h-0 rounded-3xl bg-white border-2 border-slate-200 border-b-4 shadow-xs p-2.5 sm:p-3.5 flex flex-col overflow-hidden">
          {state.activeTab === 'catalase' && (
            <RapidBiochemCatalaseStage
              state={state}
              isolate={isolate}
              onPickColony={handlePickCatalaseColony}
              onTransferColony={handleTransferCatalaseColony}
              onDispenseH2O2={handleDispenseH2O2}
              onRecord={handleRecordCatalase}
            />
          )}

          {state.activeTab === 'oxidase' && (
            <RapidBiochemOxidaseStage
              state={state}
              isolate={isolate}
              onPickColony={handlePickOxidaseColony}
              onSmearStrip={handleSmearOxidaseStrip}
              onResetStrip={handleResetOxidaseStrip}
              onRecord={handleRecordOxidase}
            />
          )}

          {state.activeTab === 'coagulase' && (
            <RapidBiochemCoagulaseStage
              state={state}
              isolate={isolate}
              onDispensePlasma={handleDispensePlasma}
              onPickColony={handlePickCoagulaseColony}
              onEmulsifyColony={handleEmulsifyCoagulase}
              onRockSlide={handleRockSlide}
              onRecord={handleRecordCoagulase}
            />
          )}

          {state.activeTab === 'identify' && (
            <RapidBiochemIdentifyPanel
              state={state}
              onSelectIsolate={handleSelectIsolate}
              onSubmit={handleSubmitFinalId}
            />
          )}

          {/* Non-blocking compact floating toast */}
          {toast && (
            <div
              role="status"
              data-testid="biochem-toast"
              className={`pointer-events-none absolute top-12 sm:top-13 inset-x-3 sm:inset-x-auto sm:end-4 z-20 px-3 py-2 rounded-xl border shadow-md text-[11px] sm:text-xs font-extrabold flex items-center gap-2 max-w-md ${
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

      {/* Purely Informational LabPad Modal */}
      <RapidBiochemLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* Standardized Compendial Debrief Result Modal */}
      <StudioResultModal
        open={resultModalOpen && Boolean(evaluation)}
        labId="rapid-biochem-id"
        testId="biochem-result-modal"
        passed={Boolean(evaluation?.passed)}
        title={
          evaluation?.passed
            ? isAr
              ? `تم التشخيص: ${evaluation.isolate.scientificName}`
              : `Identified: ${evaluation.isolate.scientificName}`
            : isAr
              ? 'مراجعة التشخيص الكيميائي الحيوي'
              : 'Biochemical Identification Review'
        }
        subtitle={
          evaluation
            ? isAr
              ? `${evaluation.isolate.arabicName} · \u200ECLSI M35-A2 / USP <1113>\u200E`
              : `${evaluation.isolate.gramHint.en} · CLSI M35-A2 / USP <1113>`
            : ''
        }
        accuracyScore={evaluation?.accuracyScore ?? 0}
        accuracyLabel={isAr ? 'دقة الـ SOP' : 'SOP Accuracy'}
        xpBadge={evaluation?.passed ? '+410 XP' : undefined}
        rows={comparisonRows}
        diagnoses={diagnosisItems}
        compendialReference={RAPID_BIOCHEM_COMPENDIAL_REFERENCE}
        onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
        onRetry={() => {
          closeOverlayCleanly(() => setResultModalOpen(false));
          handleReset();
        }}
        onBack={() => {
          closeOverlayCleanly(() => setResultModalOpen(false));
          onExit();
        }}
        retryLabel={isAr ? 'عزلة مجهولة جديدة' : 'New Unknown Isolate'}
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
        testId="biochem-ghost-cue"
      />
    </div>
  );
}

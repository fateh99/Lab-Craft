import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';
import {
  AET_CATEGORIES,
  AET_DAYS,
  AET_OFFICIAL_STRAINS,
  AET_XP_REWARD,
  AetCategoryId,
  AetEvaluationResult,
  AetOrganismId,
  AetState,
  AetVerdictChoice,
  advanceAetDayIndex,
  aspirateAetChallenge,
  aspirateAetNeutralizedSample,
  aspirateAetProductForDay,
  attachAetScene1Tip,
  attachAetScene2Tip,
  createInitialAetState,
  dispenseAetIntoBottle,
  dispenseAetIntoNeutralizer,
  ejectAetScene1Tip,
  ejectAetScene2Tip,
  evaluateAetRun,
  getActiveAetDay,
  parseAetCategoryOverride,
  parseAetScenarioOverride,
  parseAetSceneOverride,
  plateAetSampleOntoAgar,
  selectAetCategory,
  selectAetDay14Reduction,
  selectAetVerdict,
  shakeAetBottle,
  spreadAetAgarPlate,
  swirlAetNeutralizerTube,
  uncapAetBottle,
} from '../../engine/aetEngine';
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
import { AetLabPadModal } from './AetLabPadModal';
import { AetScene1Inoculation } from './AetScene1Inoculation';
import { AetScene2Neutralization } from './AetScene2Neutralization';
import { AetScene3Verdict } from './AetScene3Verdict';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';

export interface AetWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function resolveAetQueryParams() {
  if (typeof window === 'undefined') {
    return { category: null, scenario: null, scene: null, autostart: false };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    category: parseAetCategoryOverride(params.get('category')),
    scenario: parseAetScenarioOverride(params.get('scenario')),
    scene: parseAetSceneOverride(params.get('scene')),
    autostart: params.get('autostart') === '1',
  };
}

/**
 * 100% Tactile Pharmaceutical QC Simulation:
 * Antimicrobial Effectiveness Testing (AET — USP <51>).
 */
export function AetWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: AetWorkbenchProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<AetState>(() => {
    const q = resolveAetQueryParams();
    if (q.autostart) {
      return createInitialAetState(q.category ?? 'cat1', q.scene ?? 1, q.scenario);
    }
    return createInitialAetState(q.category ?? 'cat1', 'category-select', q.scenario);
  });

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<AetEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [carryoverAlertActive, setCarryoverAlertActive] = useState(false);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const lastSpreadSoundMsRef = useRef(0);

  const profile = AET_CATEGORIES[state.categoryId];

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
      setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Welcome narration on mount & cleanup
  useEffect(() => {
    void narrateCue('welcome_aet_usp51', lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  useEffect(() => {
    if (
      state.activeScene === 2 ||
      state.activeScene === 3 ||
      (state.bottles.pa.homogenized && state.bottles.ca.homogenized)
    ) {
      markStepDone?.('inoculate-5-strains');
    }
    if (state.activeScene === 3) {
      markStepDone?.('neutralize-sample-points');
    }
    if (evaluation !== null) {
      markStepDone?.('evaluate-log-reduction');
    }
  }, [
    state.activeScene,
    state.bottles.pa.homogenized,
    state.bottles.ca.homogenized,
    evaluation,
    markStepDone,
  ]);

  // History API integration for overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'aet_overlay'),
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
        setResultModalOpen(false);
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        return;
      }
      if (labPadOpen) {
        setLabPadOpen(false);
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        return;
      }
      if (!isLabCraftHistoryState(e.state) || e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [resultModalOpen, labPadOpen, onExit]);

  // Category selector handler
  const handleSelectCategory = useCallback(
    (categoryId: AetCategoryId) => {
      labAudio.playClick();
      const q = resolveAetQueryParams();
      setState((prev) => selectAetCategory(prev, categoryId, q.scenario));
      showToast(
        'info',
        { ar: `تم اختيار ${AET_CATEGORIES[categoryId].title.ar}`, en: `Selected ${AET_CATEGORIES[categoryId].title.en}` }
      );
      void narrateCue('aet_scene1_start', lang);
    },
    [isAr, lang, showToast]
  );

  // ============================================================================
  // SCENE 1 HANDLERS
  // ============================================================================

  const handleS1UncapBottle = useCallback(
    (bottleId: AetOrganismId) => {
      setState((prev) => {
        const res = uncapAetBottle(prev, bottleId);
        if (res.changed) {
          labAudio.playCapTwist();
          showToast(
            'info',
            { ar: `تم فتح غطاء عبوة ${bottleId.toUpperCase()} (20 mL) ✓ — ركّب قمعاً معقّماً واسحب 100 µL`, en: `${bottleId.toUpperCase()} (20 mL) bottle uncapped ✓ — attach sterile tip & aspirate 100 µL` }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleS1AttachTip = useCallback(() => {
    const res = attachAetScene1Tip(state);
    if (res.changed) {
      labAudio.playPipetteSnap();
      setState(res.next);
      showToast(
        'info',
        { ar: 'تم تركيب قمع معقّم (100 µL) ✓ — ثبّت الماصة في قارورة التحدي للسحب', en: 'Sterile 100 µL tip snapped on ✓ — press-hold inside challenge vial to aspirate' }
      );
    } else if (res.reason === 'eject_first') {
      labAudio.playBeep(440, 0.08);
      showToast(
        'warning',
        { ar: 'أفرغ القمع المستعمل في سلة الأقماع أولاً!', en: 'Eject the used tip into the Tip Eject Bin first!' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS1Aspirate = useCallback(
    (organism: AetOrganismId) => {
      const res = aspirateAetChallenge(state, organism);
      setState(res.next);
      const strain = organism === 'pa' ? 'P. aeruginosa (ATCC 9027)' : 'C. albicans (ATCC 10231)';
      if (res.status === 'aspirated') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: `تم سحب 100 µL (0.5%) من ${strain} ✓`, en: `Aspirated 100 µL (0.5% vol) of ${strain} ✓` }
        );
      } else if (res.status === 'reused_tip_violation') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'تلوث متبادل! ممنوع إعادة استخدام القمع بين سلالات ATCC — تخلّص منه أولاً!', en: 'Cross-contamination! Never reuse a tip across ATCC strains — eject it first!' }
          );
        } else {
          labAudio.playLiquidDrop();
        }
      } else if (res.status === 'no_tip') {
        labAudio.playBeep(440, 0.08);
        showToast(
          'warning',
          { ar: 'ركّب قمعاً معقّماً من صندوق الأقماع أولاً!', en: 'Attach a sterile tip from the Tip Box first!' }
        );
      }
    },
    [state, showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleS1Dispense = useCallback(
    (bottleId: AetOrganismId) => {
      const res = dispenseAetIntoBottle(state, bottleId);
      setState(res.next);
      if (res.status === 'dispensed') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: `تم تلقيح عبوة ${bottleId.toUpperCase()} (20 mL) وإغلاقها — أفرغ القمع ثم هزّ العبوة أفقياً`, en: `Inoculated & sealed ${bottleId.toUpperCase()} bottle (20 mL) — eject tip & shake horizontally` }
        );
      } else if (res.status === 'bottle_capped') {
        labAudio.playBeep(440, 0.08);
        showToast(
          'warning',
          { ar: 'العبوة مغلقة! اسحب غطاء العبوة للأعلى لفتحها أولاً', en: 'Bottle is capped! Swipe the bottle cap upward to uncap it first' }
        );
      } else if (res.status === 'wrong_bottle') {
        logMistakeByCode?.('wrong-aet-bottle', {
          severity: 'major',
          stepNumber: 1,
          whatWentWrong: {
            ar: 'تم توزيع لقاح السلالة في عبوة التحدي غير المطابقة لاسمها.',
            en: 'Challenge strain inoculum was dispensed into the wrong labeled bottle.',
          },
          whyThisHappened: {
            ar: 'خلط سلالات التحدي يُفسد منحنى التناقص اللوغاريتمي المستقل لكل كائن وفق USP <51>.',
            en: 'Mixing challenge strains corrupts organism-specific Log₁₀ kill curves required by USP <51>.',
          },
          whatIsCorrect: {
            ar: 'طابق اسم كل سلالة ATCC مع عبوتها المخصصة فقط (PA مع PA و CA مع CA).',
            en: 'Dispense each ATCC strain exclusively into its matching labeled bottle.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'عبوة خاطئة! أفرغ كل سلالة في العبوة المطابقة لاسمها فقط', en: 'Wrong bottle! Dispense each challenge strain only into its matching labeled container' }
          );
        }
      }
    },
    [state, showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleS1EjectTip = useCallback(() => {
    const res = ejectAetScene1Tip(state);
    if (res.ejected) {
      labAudio.playTipEject();
      setState(res.next);
      showToast(
        'info',
        { ar: 'تم التخلص من القمع المستعمل في السلة ✓', en: 'Used tip ejected into biohazard bin ✓' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS1ShakeBottle = useCallback(
    (bottleId: AetOrganismId, deltaDist: number) => {
      setState((prev) => {
        const res = shakeAetBottle(prev, bottleId, deltaDist);
        if (res.status === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: `اكتمل مزج عبوة ${bottleId.toUpperCase()} بتجانس 100% (10⁵–10⁶ CFU/mL) ✓`, en: `${bottleId.toUpperCase()} bottle 100% homogenized (10⁵–10⁶ CFU/mL) ✓` }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 2 }));
    void narrateCue('aet_scene2_neutralize', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS
  // ============================================================================

  const handleS2AttachTip = useCallback(() => {
    const res = attachAetScene2Tip(state);
    if (res.changed) {
      labAudio.playPipetteSnap();
      setState(res.next);
      showToast(
        'info',
        { ar: 'تم تركيب قمع سحب معقّم (1.0 mL) ✓', en: 'Sterile 1.0 mL sampling tip attached ✓' }
      );
    } else if (res.reason === 'eject_first') {
      labAudio.playBeep(440, 0.08);
      showToast(
        'warning',
        { ar: 'أفرغ القمع المستعمل أولاً!', en: 'Eject the used tip first!' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS2AspirateProduct = useCallback(() => {
    const res = aspirateAetProductForDay(state);
    setState(res.next);
    if (res.status === 'aspirated') {
      labAudio.playLiquidDrop();
      showToast(
        'info',
        { ar: 'تم سحب 1.0 mL — انقلها أولاً إلى أنبوب D/E Broth لمعادلة المادة الحافظة', en: 'Aspirated 1.0 mL — transfer to D/E Neutralizing Broth FIRST before plating' }
      );
    } else if (res.status === 'reused_tip_violation') {
      logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 2 });
      if (shouldShowAlert) {
        labAudio.playError();
        showToast(
          'error',
          { ar: 'ممنوع إعادة استخدام القمع بين أيام السحب!', en: 'Never reuse a pipette tip across sampling days!' }
        );
      } else {
        labAudio.playLiquidDrop();
      }
    } else if (res.status === 'no_tip') {
      labAudio.playBeep(440, 0.08);
      showToast(
        'warning',
        { ar: 'ركّب قمعاً معقّماً أولاً!', en: 'Attach a sterile tip first!' }
      );
    }
  }, [state, showToast, logMistakeByCode, shouldShowAlert]);

  const handleS2DispenseNeutralizer = useCallback(() => {
    const res = dispenseAetIntoNeutralizer(state);
    setState(res.next);
    if (res.status === 'neutralizer_loaded') {
      setCarryoverAlertActive(false);
      labAudio.playLiquidDrop();
      showToast(
        'success',
        { ar: 'أُضيفت العينة إلى مرق D/E المعادل ✓ — أمسك الأنبوب ورجّه لإبطال الحافظة', en: 'Dispensed into D/E Neutralizing Broth ✓ — grab & swirl tube to neutralize preservative' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS2SwirlNeutralizer = useCallback(
    (deltaDist: number) => {
      setState((prev) => {
        const res = swirlAetNeutralizerTube(prev, deltaDist);
        if (res.status === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتملت معادلة المادة الحافظة ✓ — اسحب 0.1 mL المعادَلة وضعها على TSA/SDA', en: 'Preservative fully neutralized ✓ — aspirate 0.1 mL neutralized broth onto TSA/SDA' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleS2AspirateNeutralized = useCallback(() => {
    const res = aspirateAetNeutralizedSample(state);
    setState(res.next);
    if (res.status === 'aspirated') {
      labAudio.playLiquidDrop();
      showToast(
        'info',
        { ar: 'تم سحب 0.1 mL معادَلة ✓ — أفرغها على طبق TSA/SDA ثم افردها بالفاردة L-Spreader', en: 'Neutralized 0.1 mL aspirated ✓ — dispense onto TSA/SDA plate then sweep with L-Spreader' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS2PlateSample = useCallback(() => {
    const res = plateAetSampleOntoAgar(state);
    setState(res.next);
    if (res.status === 'drop_dispensed') {
      setCarryoverAlertActive(false);
      labAudio.playLiquidDrop();
      showToast(
        'info',
        { ar: 'وُضعت 0.1 mL على الطبق ✓ — أمسك الفاردة المعقّمة L-Spreader وامسح دائرياً حتى 100%', en: '0.1 mL dispensed onto agar ✓ — grab the Sterile L-Spreader and sweep in circles to 100%' }
      );
    } else if (res.status === 'carryover_violation') {
      logMistakeByCode?.('direct-plate-without-neutralizer', { stepNumber: 2 });
      if (shouldShowAlert) {
        labAudio.playError();
        setCarryoverAlertActive(true);
        showToast(
          'error',
          { ar: 'تحذير: بقاء المادة الحافظة يمنع النمو كاذباً — يجب المعادلة في أنبوب D/E أولاً!', en: 'SOP Alert: Residual preservative inhibits growth falsely — neutralize in D/E Broth FIRST!' }
        );
        void narrateCue('aet_carryover_warning', lang);
      } else {
        labAudio.playLiquidDrop();
      }
    }
  }, [state, lang, showToast, logMistakeByCode, shouldShowAlert]);

  const handleS2SpreadPlate = useCallback(
    (deltaDist: number) => {
      const now = performance.now();
      if (now - lastSpreadSoundMsRef.current > 240) {
        lastSpreadSoundMsRef.current = now;
        labAudio.playSwabRub();
      }
      setState((prev) => {
        const res = spreadAetAgarPlate(prev, deltaDist);
        if (res.status === 'completed') {
          const day = getActiveAetDay(prev);
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: `اكتمل فرد اليوم ${day} وتُسجّل النتيجة على المنحنى (PA: ${prev.curves.pa[day]} · CA: ${prev.curves.ca[day]} log) ✓`, en: `Day ${day} spread complete & plotted live (PA: ${prev.curves.pa[day]} · CA: ${prev.curves.ca[day]} log) ✓` }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleS2EjectTip = useCallback(() => {
    const res = ejectAetScene2Tip(state);
    if (res.ejected) {
      labAudio.playTipEject();
      setState(res.next);
      showToast(
        'info',
        { ar: 'تم التخلص من القمع المستعمل ✓', en: 'Used tip discarded ✓' }
      );
    }
  }, [state, isAr, showToast]);

  const handleS2AdvanceDay = useCallback(
    (targetIdx: number) => {
      const res = advanceAetDayIndex(state, targetIdx);
      if (res.status === 'advanced') {
        labAudio.playClockTick(1.18);
        labAudio.playSoftPop();
        setCarryoverAlertActive(false);
        setState(res.next);
        const newDay = AET_DAYS[res.next.currentDayIndex];
        showToast(
          'info',
          { ar: `تقدّم قرص الحاضنة (20–25 °C) إلى اليوم ${newDay} ✓`, en: `20–25 °C Incubator Dial clicked to Day ${newDay} ✓` }
        );
      } else if (res.status === 'eject_tip_first') {
        labAudio.playBeep(440, 0.08);
        showToast(
          'warning',
          { ar: 'أفرغ القمع المستعمل قبل تدوير قرص الحاضنة', en: 'Eject the used tip before rotating the dial' }
        );
      }
    },
    [state, isAr, showToast]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 3 }));
    void narrateCue('aet_scene3_verdict', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS
  // ============================================================================

  const handleSelectReduction = useCallback((val: number) => {
    labAudio.playClick();
    setState((prev) => selectAetDay14Reduction(prev, val));
  }, []);

  const handleSelectVerdict = useCallback((verdict: AetVerdictChoice) => {
    labAudio.playClick();
    setState((prev) => selectAetVerdict(prev, verdict));
  }, []);

  const handleSubmitVerdict = useCallback(() => {
    const res = evaluateAetRun(state);
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_aet_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_aet_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, pushOverlayHistory, lang, onCompleted, logMistakeByCode]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    const q = resolveAetQueryParams();
    setState(createInitialAetState(state.categoryId, 'category-select', q.scenario));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
    setCarryoverAlertActive(false);
  }, [state.categoryId, diagnostics]);

  const goalText = useMemo(() => {
    if (state.activeScene === 'category-select') {
      return isAr
        ? 'اختر فئة \u2066USP <51>\u2069 (الفئة 1 قطرة عينية أو الفئة 3 شراب فموي)'
        : 'Select USP <51> Product Category (Cat 1 Ophthalmic or Cat 3 Oral)';
    }
    if (state.activeScene === 1) {
      return isAr
        ? 'المرحلة 1: تلقيح \u20660.1 mL (0.5% ≤ 1%)\u2069 · مزج عبوات \u206620 mL\u2069'
        : 'Stage 1: 0.1 mL (0.5% ≤ 1%) Challenge Inoculation · Homogenization';
    }
    if (state.activeScene === 2) {
      return isAr
        ? 'المرحلة 2: معادلة \u2066D/E Broth\u2069 وسحب أيام \u20660، 7، 14، 28\u2069'
        : 'Stage 2: D/E Neutralization & 28-Day Sampling (Days 0, 7, 14, 28)';
    }
    return isAr
      ? 'المرحلة 3: حساب التناقص اللوغاريتمي (\u2066Log₁₀\u2069) وقرار \u2066USP <51>\u2069'
      : 'Stage 3: Log₁₀ Reduction Math & USP <51> Preservative Verdict';
  }, [state.activeScene, isAr]);

  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }
    const rows: StudioComparisonRow[] = evaluation.rows.map((r, idx) => ({
      id: `aet-row-${idx}`,
      parameter: r.label[lang],
      target: r.target[lang],
      yours: r.yours[lang],
      inSpec: r.inSpec,
      monoValues: r.monoValues,
    }));
    const diagnoses: StudioDiagnosisItem[] = evaluation.diagnoses.map((d, idx) => ({
      id: `aet-diag-${idx}`,
      severity:
        d.severity === 'critical'
          ? 'error'
          : d.severity === 'ok'
          ? 'success'
          : 'warning',
      title: d.title[lang],
      body: d.body[lang],
    }));
    return { resultRows: rows, resultDiagnoses: diagnoses };
  }, [evaluation, lang]);

  const sceneSteps = [
    { id: 1, num: '1', ar: 'التلقيح والمزج', en: 'Inoculate & Mix' },
    { id: 2, num: '2', ar: 'معادلة 28 يوماً', en: '28-Day D/E Assay' },
    { id: 3, num: '3', ar: 'التناقص والقرار', en: 'Log₁₀ & Verdict' },
  ] as const;

  const numericScene = state.activeScene === 'category-select' ? 0 : state.activeScene;

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || resultModalOpen || labPadOpen) return null;

    if (state.activeScene === 'category-select') {
      return {
        stepKey: 'aet-select-category',
        fromSelector: '[data-testid="aet-select-cat1"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.activeScene === 1) {
      const pa = state.bottles.pa;
      const ca = state.bottles.ca;
      if (!pa.uncapped) {
        return {
          stepKey: 'aet-s1-uncap-pa',
          fromSelector: '[data-testid="aet-cap-pa"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Uncap here',
        };
      }
      if (!pa.inoculated) {
        if (state.s1TipState === 'none') {
          return {
            stepKey: 'aet-s1-tip-pa',
            fromSelector: '[data-testid="aet-pipette"]',
            toSelector: '[data-testid="aet-tip-box"]',
            actionType: 'drag',
            label: isAr ? 'ركّب هنا' : 'Attach tip',
          };
        }
        if (state.s1TipState === 'clean') {
          return {
            stepKey: 'aet-s1-asp-pa',
            fromSelector: '[data-testid="aet-pipette"]',
            toSelector: '[data-testid="aet-vial-pa"]',
            actionType: 'drag',
            label: isAr ? 'اسحب هنا' : 'Aspirate here',
          };
        }
        if (state.s1TipState === 'loaded_pa') {
          return {
            stepKey: 'aet-s1-disp-pa',
            fromSelector: '[data-testid="aet-pipette"]',
            toSelector: '[data-testid="aet-bottle-pa"]',
            actionType: 'drag',
            label: isAr ? 'اسكب هنا' : 'Dispense here',
          };
        }
        return {
          stepKey: 'aet-s1-eject-wrong-pa',
          fromSelector: '[data-testid="aet-pipette"]',
          toSelector: '[data-testid="aet-eject-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص هنا' : 'Eject here',
        };
      }
      if (!pa.homogenized) {
        return {
          stepKey: 'aet-s1-shake-pa',
          fromSelector: '[data-testid="aet-bottle-pa"]',
          actionType: 'tap',
          label: isAr ? 'رجّ الزجاجة' : 'Shake bottle',
        };
      }
      if (state.s1TipState === 'used_pa') {
        return {
          stepKey: 'aet-s1-eject-pa',
          fromSelector: '[data-testid="aet-pipette"]',
          toSelector: '[data-testid="aet-eject-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص هنا' : 'Eject here',
        };
      }
      if (!ca.uncapped) {
        return {
          stepKey: 'aet-s1-uncap-ca',
          fromSelector: '[data-testid="aet-cap-ca"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Uncap here',
        };
      }
      if (!ca.inoculated) {
        if (state.s1TipState === 'none') {
          return {
            stepKey: 'aet-s1-tip-ca',
            fromSelector: '[data-testid="aet-pipette"]',
            toSelector: '[data-testid="aet-tip-box"]',
            actionType: 'drag',
            label: isAr ? 'ركّب هنا' : 'Attach tip',
          };
        }
        if (state.s1TipState === 'clean') {
          return {
            stepKey: 'aet-s1-asp-ca',
            fromSelector: '[data-testid="aet-pipette"]',
            toSelector: '[data-testid="aet-vial-ca"]',
            actionType: 'drag',
            label: isAr ? 'اسحب هنا' : 'Aspirate here',
          };
        }
        if (state.s1TipState === 'loaded_ca') {
          return {
            stepKey: 'aet-s1-disp-ca',
            fromSelector: '[data-testid="aet-pipette"]',
            toSelector: '[data-testid="aet-bottle-ca"]',
            actionType: 'drag',
            label: isAr ? 'اسكب هنا' : 'Dispense here',
          };
        }
        return {
          stepKey: 'aet-s1-eject-wrong-ca',
          fromSelector: '[data-testid="aet-pipette"]',
          toSelector: '[data-testid="aet-eject-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص هنا' : 'Eject here',
        };
      }
      if (!ca.homogenized) {
        return {
          stepKey: 'aet-s1-shake-ca',
          fromSelector: '[data-testid="aet-bottle-ca"]',
          actionType: 'tap',
          label: isAr ? 'رجّ الزجاجة' : 'Shake bottle',
        };
      }
      return {
        stepKey: 'aet-s1-next',
        fromSelector: '[data-testid="aet-next-scene2"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.activeScene === 2) {
      const currentDay = AET_DAYS[state.currentDayIndex] ?? AET_DAYS[0];
      const daySample = state.days[currentDay];
      if (!daySample.plated) {
        if (state.s2TipState === 'used') {
          return {
            stepKey: `aet-s2-eject-${currentDay}`,
            fromSelector: '[data-testid="aet-s2-pipette"]',
            toSelector: '[data-testid="aet-s2-eject-bin"]',
            actionType: 'drag',
            label: isAr ? 'تخلّص هنا' : 'Eject here',
          };
        }
        if (!daySample.deLoaded) {
          if (state.s2TipState === 'none') {
            return {
              stepKey: `aet-s2-tip1-${currentDay}`,
              fromSelector: '[data-testid="aet-s2-pipette"]',
              toSelector: '[data-testid="aet-s2-tip-box"]',
              actionType: 'drag',
              label: isAr ? 'ركّب هنا' : 'Attach tip',
            };
          }
          if (state.s2TipState === 'clean') {
            return {
              stepKey: `aet-s2-asp-prod-${currentDay}`,
              fromSelector: '[data-testid="aet-s2-pipette"]',
              toSelector: '[data-testid="aet-s2-product"]',
              actionType: 'drag',
              label: isAr ? 'اسحب هنا' : 'Aspirate here',
            };
          }
          return {
            stepKey: `aet-s2-disp-de-${currentDay}`,
            fromSelector: '[data-testid="aet-s2-pipette"]',
            toSelector: '[data-testid="aet-neutralizer-tube"]',
            actionType: 'drag',
            label: isAr ? 'اسكب هنا' : 'Dispense here',
          };
        }
        if (!daySample.deNeutralized) {
          return {
            stepKey: `aet-s2-swirl-de-${currentDay}`,
            fromSelector: '[data-testid="aet-neutralizer-tube"]',
            actionType: 'tap',
            label: isAr ? 'حرّك هنا' : 'Swirl here',
          };
        }
        if (!daySample.dropDispensed) {
          if (state.s2TipState === 'none') {
            return {
              stepKey: `aet-s2-tip2-${currentDay}`,
              fromSelector: '[data-testid="aet-s2-pipette"]',
              toSelector: '[data-testid="aet-s2-tip-box"]',
              actionType: 'drag',
              label: isAr ? 'ركّب هنا' : 'Attach tip',
            };
          }
          if (state.s2TipState === 'clean') {
            return {
              stepKey: `aet-s2-asp-de-${currentDay}`,
              fromSelector: '[data-testid="aet-s2-pipette"]',
              toSelector: '[data-testid="aet-neutralizer-tube"]',
              actionType: 'drag',
              label: isAr ? 'اسحب هنا' : 'Aspirate here',
            };
          }
          return {
            stepKey: `aet-s2-disp-plate-${currentDay}`,
            fromSelector: '[data-testid="aet-s2-pipette"]',
            toSelector: '[data-testid="aet-s2-plate"]',
            actionType: 'drag',
            label: isAr ? 'اسكب هنا' : 'Dispense here',
          };
        }
        return {
          stepKey: `aet-s2-spread-${currentDay}`,
          fromSelector: '[data-testid="aet-l-spreader"]',
          toSelector: '[data-testid="aet-s2-plate"]',
          actionType: 'drag',
          label: isAr ? 'انشر هنا' : 'Spread here',
        };
      }
      if (state.currentDayIndex < AET_DAYS.length - 1) {
        return {
          stepKey: `aet-s2-dial-${currentDay}`,
          fromSelector: '[data-testid="aet-dial-knob"]',
          actionType: 'tap',
          label: isAr ? 'أدر القرص' : 'Turn dial',
        };
      }
      return {
        stepKey: 'aet-s2-next',
        fromSelector: '[data-testid="aet-next-scene3"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.selectedDay14Reduction === null) {
      return {
        stepKey: 'aet-s3-chart',
        fromSelector: '[data-testid="aet-survival-chart"]',
        actionType: 'tap',
        label: isAr ? 'راجع المنحنى' : 'Review curve',
      };
    }
    if (state.selectedVerdict === null) {
      return {
        stepKey: 'aet-s3-verdict',
        fromSelector: '[data-testid="aet-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'aet-s3-submit',
      fromSelector: '[data-testid="aet-submit-verdict"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [
    isExamMode,
    resultModalOpen,
    labPadOpen,
    isAr,
    state.activeScene,
    state.bottles,
    state.s1TipState,
    state.currentDayIndex,
    state.days,
    state.s2TipState,
    state.selectedDay14Reduction,
    state.selectedVerdict,
  ]);

  return (
    <div
      data-testid="aet-workbench"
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
          <FlaskConical className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="aet-back-btn"
        resetTestId="aet-reset-btn"
        goalTestId="aet-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="aet-labpad-btn"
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
      {state.activeScene !== 'category-select' && (
        <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
            {sceneSteps.map((step) => {
              const isCurrent = numericScene === step.id;
              const isPast = numericScene > step.id;
              return (
                <div
                  key={step.id}
                  data-testid={`aet-step-${step.id}`}
                  className={`px-2.5 py-1 rounded-xl text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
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
      )}

      {/* FLOATING TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="aet-toast"
          className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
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

      {/* MAIN WORKSPACE STAGE */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-1.5 sm:px-5 pb-1.5 sm:pb-2 pt-1">
        {state.activeScene === 'category-select' && (
          <div className="flex-1 min-h-0 overflow-y-auto pb-8 flex items-start sm:items-center justify-center">
            <div className="w-full max-w-4xl mx-auto py-3 space-y-5">
              <div className="text-center space-y-1.5">
                <div className="text-xs font-extrabold text-sky-700 tracking-wide">
                  USP &lt;51&gt; · Antimicrobial Effectiveness Testing (AET)
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {isAr
                    ? 'اختبار فعالية المواد الحافظة (\u2066AET — USP <51>\u2069)'
                    : 'Antimicrobial Effectiveness Testing (AET — USP <51>)'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
                  {isAr
                    ? 'اختر فئة المستحضر الدوائي لبدء اختبار التحدي الميكروبي لمدة 28 يوماً مع المعادلة الكيميائية بمرق \u2066D/E\u2069 وحساب التناقص اللوغاريتمي:'
                    : 'Select an official USP <51> Product Category to run the 28-day preservative challenge assay with D/E neutralization and Log₁₀ reduction analysis:'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['cat1', 'cat3'] as const).map((cid) => {
                  const c = AET_CATEGORIES[cid];
                  return (
                    <button
                      key={cid}
                      type="button"
                      data-testid={`aet-select-${cid}`}
                      onClick={() => handleSelectCategory(cid)}
                      className="group text-start rounded-2xl bg-white border-2 border-slate-200 hover:border-sky-500 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500">
                          <span className="text-sky-700 font-extrabold">{c.categoryCode}</span>
                          <span>{c.severityLabel[lang]}</span>
                        </div>

                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">
                          {c.title[lang]}
                        </h2>

                        <div className="space-y-1.5 text-xs text-slate-700 pt-1">
                          <div>
                            <span className="font-extrabold text-slate-900">
                              {isAr ? 'المادة الحافظة: ' : 'Preservative: '}
                            </span>
                            <span>{c.preservativeSystem[lang]}</span>
                          </div>
                          <div>
                            <span className="font-extrabold text-teal-800">
                              {isAr ? 'معيار البكتيريا: ' : 'Bacteria Spec: '}
                            </span>
                            <span>{c.bacteriaCriteria[lang]}</span>
                          </div>
                          <div>
                            <span className="font-extrabold text-amber-800">
                              {isAr ? 'معيار الخمائر والأعفان: ' : 'Yeast & Mold Spec: '}
                            </span>
                            <span>{c.yeastCriteria[lang]}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-sky-700">
                        <span>
                          {isAr ? 'ابدأ اختبار \u2066USP <51>\u2069 الآن' : 'Start USP <51> Challenge Assay'}
                        </span>
                        <ForwardIcon className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 5 Official USP <51> ATCC Challenge Strains Reference Strip */}
              <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-sky-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'سلالات التحدي الخمس المعتمدة في \u2066USP <51>\u2069 (تمثيل المنضدة: \u2066P. aeruginosa + C. albicans\u2069)'
                      : '5 Official USP <51> ATCC Challenge Strains (Bench Pair: P. aeruginosa + C. albicans)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-[11px]">
                  {AET_OFFICIAL_STRAINS.map((st) => (
                    <div
                      key={st.id}
                      className={`rounded-lg px-2.5 py-2 border ${
                        st.id === 'pa' || st.id === 'ca'
                          ? 'bg-sky-950/80 border-sky-500/60 text-white'
                          : 'bg-slate-800/70 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="font-extrabold italic truncate">{st.shortName}</div>
                      <div dir="ltr" className="font-lab-mono text-sky-300 font-bold">
                        {st.atcc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {state.activeScene === 1 && (
          <AetScene1Inoculation
            lang={lang}
            state={state}
            onUncapBottle={handleS1UncapBottle}
            onAttachTip={handleS1AttachTip}
            onAspirateChallenge={handleS1Aspirate}
            onDispenseBottle={handleS1Dispense}
            onEjectTip={handleS1EjectTip}
            onShakeBottle={handleS1ShakeBottle}
            onAdvanceToScene2={handleAdvanceToScene2}
          />
        )}

        {state.activeScene === 2 && (
          <AetScene2Neutralization
            lang={lang}
            state={state}
            carryoverAlertActive={carryoverAlertActive}
            onAttachTip={handleS2AttachTip}
            onAspirateProduct={handleS2AspirateProduct}
            onDispenseNeutralizer={handleS2DispenseNeutralizer}
            onSwirlNeutralizer={handleS2SwirlNeutralizer}
            onAspirateNeutralized={handleS2AspirateNeutralized}
            onPlateSample={handleS2PlateSample}
            onSpreadPlate={handleS2SpreadPlate}
            onEjectTip={handleS2EjectTip}
            onAdvanceDay={handleS2AdvanceDay}
            onAdvanceToScene3={handleAdvanceToScene3}
          />
        )}

        {state.activeScene === 3 && (
          <AetScene3Verdict
            lang={lang}
            state={state}
            onSelectDay14Reduction={handleSelectReduction}
            onSelectVerdict={handleSelectVerdict}
            onSubmitVerdict={handleSubmitVerdict}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <AetLabPadModal
        open={labPadOpen}
        lang={lang}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED USP <51> RESULT & SOP DEBRIEF MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="antimicrobial-effectiveness-test"
          testId="aet-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? `+${AET_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? `تم اعتماد تقرير USP <51> بنجاح (${evaluation.paDay14Reduction.toFixed(1)} log)`
                : `USP <51> Preservative Efficacy Report Verified (${evaluation.paDay14Reduction.toFixed(1)} log)`
              : isAr
              ? 'تقييم USP <51> غير مكتمل — راجع معايير التناقص اللوغاريتمي'
              : 'USP <51> Assessment Needs Review — Check Log Reduction Specs'
          }
          subtitle={`USP <51> · ${profile.categoryCode} · P. aeruginosa (ATCC 9027) & C. albicans (ATCC 10231)`}
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={{
            standardCode: 'USP <51> · EP 5.1.3',
            standardTitle: {
              ar: 'اختبار فعالية المواد الحافظة الدوائية (Antimicrobial Effectiveness Testing)',
              en: 'Antimicrobial Effectiveness Testing (Preservative Efficacy Challenge)',
            },
            summary: {
              ar: 'يُحقن المستحضر الدوائي بـ 5 سلالات ATCC مرجعية بحجم لا يتجاوز 1% للوصول إلى 10⁵–10⁶ CFU/mL، ثم تُسحب عينات في الأيام 0 و7 و14 و28 مع معادلة إلزامية في مرق D/E Broth قبل الزرع للتحقق من الاختزال اللوغاريتمي وشرط عدم الزيادة (NI ≤ +0.5 log₁₀).',
              en: 'Multi-dose pharmaceuticals are challenged with 5 compendial ATCC strains at ≤ 1% inoculum volume (10⁵–10⁶ CFU/mL) and sampled on Days 0, 7, 14, and 28 with mandatory D/E Broth preservative neutralization prior to plating to verify Log₁₀ reduction and No Increase (NI ≤ +0.5 log₁₀).',
            },
            whyWeTest: {
              ar: 'يضمن اختبار AET حماية المستحضرات متعددة الجرعات كالقطرات العينية والشرابات الفموية من التكاثر الميكروبي طوال فترة استخدام المريض.',
              en: 'AET verifies that multi-dose formulations such as ophthalmic drops and oral syrups resist microbial proliferation introduced during repeated patient dosing.',
            },
            industries: {
              ar: 'مختبرات مراقبة الجودة الدوائية · تطوير التركيبات العقيمة · مستحضرات العيون والشرابات الدوائية',
              en: 'Pharmaceutical QC Labs · Sterile Formulation R&D · Ophthalmic & Oral Liquid Manufacturing',
            },
          }}
          retryLabel={isAr ? 'اختبار تحدٍّ جديد عشوائي' : 'New Random AET Challenge'}
          backLabel={isAr ? 'العودة إلى المختبرات' : 'Back to Labs'}
          onRetry={() => closeOverlayCleanly(handleReset)}
          onBack={() => closeOverlayCleanly(onExit)}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
        />
      )}

      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isRtl ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="aet-ghost-cue"
      />
    </div>
  );
}

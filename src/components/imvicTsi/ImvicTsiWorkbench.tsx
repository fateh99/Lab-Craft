import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FlaskConical } from 'lucide-react';
import {
  IMVIC_COMPENDIAL_REFERENCE,
  ImvicOrganismId,
  ImvicReagentId,
  ImvicSign,
  ImvicToolId,
  ImvicTsiEvaluation,
  ImvicTsiState,
  ImvicTubeId,
  REQUIRED_REAGENT_DROPS,
  TsiSlantButtCode,
  advanceToReadingScene,
  advanceToReagentsScene,
  aerateVpTube,
  areAllFiveTubesInoculated,
  areAllReagentsComplete,
  coolToolInAir,
  countInoculatedTubes,
  createInitialImvicTsiState,
  dispenseReagentDrop,
  evaluateImvicTsiRun,
  getImvicOrganismProfile,
  heatToolInFlame,
  incubateRack,
  inoculateTsiTube,
  isReadyToSubmitImvicTsi,
  pickColonyWithTool,
  recordImvicSign,
  recordTsiGas,
  recordTsiH2s,
  recordTsiSlantButt,
  selectImvicOrganism,
  setInspectedTube,
  streakCitrateSlant,
  swirlBrothTube,
  toggleBunsenBurner,
} from '../../engine/imvicTsiEngine';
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
import { ImvicTsiLabPadModal } from './ImvicTsiLabPadModal';
import { ImvicTsiScene1Inoculation } from './ImvicTsiScene1Inoculation';
import { ImvicTsiScene2Reagents } from './ImvicTsiScene2Reagents';
import { ImvicTsiScene3Reading } from './ImvicTsiScene3Reading';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';

export interface ImvicTsiWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function resolveInitialIsolateOverride(): ImvicOrganismId | undefined {
  if (typeof window === 'undefined') return undefined;
  const param = new URLSearchParams(window.location.search).get('isolate');
  if (param === 'e_coli' || param === 'salmonella' || param === 'e_aerogenes') {
    return param;
  }
  return undefined;
}

/**
 * Complete 3-Scene Tactile Microbiology Simulation:
 * Enterobacteriaceae Biochemical Identification — IMViC Series & TSI Agar
 * (USP <62> / ISO 21528 / FDA BAM).
 */
export function ImvicTsiWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: ImvicTsiWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<ImvicTsiState>(() =>
    createInitialImvicTsiState(resolveInitialIsolateOverride())
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<ImvicTsiEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const prevMistakeCountsRef = useRef({
    aseptic: 0,
    citrate: 0,
    order: 0,
    wrongTube: 0,
  });

  const profile = getImvicOrganismProfile(state.targetOrganism);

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

    if (state.scene === 'inoculation') {
      if (!state.burnerOn) {
        return {
          stepKey: 'imvic-s1-burner',
          fromSelector: '[data-testid="imvic-burner-toggle"]',
          actionType: 'tap',
          label: isAr ? 'أشعل الموقد' : 'Light burner',
        };
      }

      const nextTube: ImvicTubeId | null = !state.tryptoneInoculated
        ? 'tryptone'
        : !state.mrInoculated
          ? 'mr'
          : !state.vpInoculated
            ? 'vp'
            : !state.citrateInoculated
              ? 'citrate'
              : !state.tsiStabbed || !state.tsiStreaked
                ? 'tsi'
                : null;

      if (nextTube) {
        const toolId: ImvicToolId = nextTube === 'tsi' ? 'needle' : 'loop';
        const toolState = state.tools[toolId];
        const toolSelector =
          toolId === 'needle'
            ? '[data-testid="imvic-tool-needle"]'
            : '[data-testid="imvic-tool-loop"]';
        if (!toolState.sterile) {
          return {
            stepKey: `imvic-s1-flame-${nextTube}`,
            fromSelector: toolSelector,
            toSelector: '[data-testid="imvic-bunsen-burner"]',
            actionType: 'drag',
            label: isAr ? 'عقّم باللهب' : 'Flame sterilize',
          };
        }
        if (!toolState.loadedWithColony) {
          return {
            stepKey: `imvic-s1-pick-${nextTube}`,
            fromSelector: toolSelector,
            toSelector: '[data-testid="imvic-isolate-plate"]',
            actionType: 'drag',
            label: isAr ? 'التقط مستعمرة' : 'Pick colony',
          };
        }
        return {
          stepKey: `imvic-s1-inoc-${nextTube}`,
          fromSelector: toolSelector,
          toSelector: `[data-testid="imvic-s1-tube-${nextTube}"]`,
          actionType: 'drag',
          label: isAr ? 'لقّح الأنبوب' : 'Inoculate tube',
        };
      }

      if (!state.rackInIncubator) {
        return {
          stepKey: 'imvic-s1-incubate',
          fromSelector: '[data-testid="imvic-rack-draggable"]',
          toSelector: '[data-testid="imvic-incubator-bay"]',
          actionType: 'drag',
          label: isAr ? 'أدخل الحاضنة' : 'Incubate rack',
        };
      }
      if (state.incubationComplete) {
        return {
          stepKey: 'imvic-s1-next',
          fromSelector: '[data-testid="imvic-proceed-reagents-btn"]',
          actionType: 'tap',
          label: isAr ? 'أضف الكواشف' : 'Add reagents',
        };
      }
      return null;
    }

    if (state.scene === 'reagents') {
      if (state.kovacsDrops < REQUIRED_REAGENT_DROPS) {
        const reagent: ImvicReagentId = 'kovacs';
        const tube: ImvicTubeId = 'tryptone';
        return {
          stepKey: 'imvic-s2-kovacs',
          fromSelector: `[data-testid="imvic-dropper-${reagent}"]`,
          toSelector: `[data-testid="imvic-s2-tube-${tube}"]`,
          actionType: 'drag',
          label: isAr ? 'أضف كوفاكس' : "Add Kovac's",
        };
      }
      if (state.mrDrops < REQUIRED_REAGENT_DROPS) {
        const reagent: ImvicReagentId = 'methyl_red';
        const tube: ImvicTubeId = 'mr';
        return {
          stepKey: 'imvic-s2-mr',
          fromSelector: `[data-testid="imvic-dropper-${reagent}"]`,
          toSelector: `[data-testid="imvic-s2-tube-${tube}"]`,
          actionType: 'drag',
          label: isAr ? 'أضف أحمر الميثيل' : 'Add MR',
        };
      }
      if (state.barrittsADrops < REQUIRED_REAGENT_DROPS) {
        const reagent: ImvicReagentId = 'barritts_a';
        return {
          stepKey: 'imvic-s2-vpa',
          fromSelector: `[data-testid="imvic-dropper-${reagent}"]`,
          toSelector: '[data-testid="imvic-s2-vp-shake"]',
          actionType: 'drag',
          label: isAr ? 'أضف باريت A' : "Add Barritt's A",
        };
      }
      if (state.barrittsBDrops < REQUIRED_REAGENT_DROPS) {
        const reagent: ImvicReagentId = 'barritts_b';
        return {
          stepKey: 'imvic-s2-vpb',
          fromSelector: `[data-testid="imvic-dropper-${reagent}"]`,
          toSelector: '[data-testid="imvic-s2-vp-shake"]',
          actionType: 'drag',
          label: isAr ? 'أضف باريت B' : "Add Barritt's B",
        };
      }
      if (!state.vpAerated) {
        return {
          stepKey: 'imvic-s2-aerate',
          fromSelector: '[data-testid="imvic-s2-vp-shake"]',
          actionType: 'tap',
          label: isAr ? 'هزّ للتهوية' : 'Shake to aerate',
        };
      }
      return {
        stepKey: 'imvic-s2-next',
        fromSelector: '[data-testid="imvic-proceed-reading-btn"]',
        actionType: 'tap',
        label: isAr ? 'اقرأ النتائج' : 'Read results',
      };
    }

    if (!state.inspectedTube) {
      const firstTube: ImvicTubeId = 'tryptone';
      return {
        stepKey: 'imvic-s3-inspect',
        fromSelector: `[data-testid="imvic-s3-tube-${firstTube}"]`,
        actionType: 'tap',
        label: isAr ? 'افحص الأنبوب' : 'Inspect tube',
      };
    }
    if (!isReadyToSubmitImvicTsi(state)) {
      return {
        stepKey: 'imvic-s3-record',
        fromSelector: '[data-testid="imvic-verdict-panel"]',
        actionType: 'tap',
        label: isAr ? 'سجّل القراءات' : 'Record readings',
      };
    }
    return {
      stepKey: 'imvic-s3-submit',
      fromSelector: '[data-testid="imvic-submit-verdict-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التشخيص' : 'Submit ID',
    };
  }, [isExamMode, resultModalOpen, labPadOpen, isAr, state]);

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

  // Welcome narration on launch
  useEffect(() => {
    void narrateCue('welcome_imvic_tsi', lang);
    return () => {
      stopNarration();
      labAudio.stopFlameLoop();
    };
  }, [lang]);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'imvic_overlay'),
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
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
        setResultModalOpen(false);
        return;
      }
      if (labPadOpen) {
        overlayHistoryDepthRef.current = Math.max(0, overlayHistoryDepthRef.current - 1);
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

  // Milestone narration cues
  const prevIncubatedRef = useRef(false);
  const prevReagentsDoneRef = useRef(false);

  useEffect(() => {
    const reagentsDone = areAllReagentsComplete(state);
    if (state.incubationComplete && !prevIncubatedRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_imvic_incubated', lang);
    }
    if (reagentsDone && !prevReagentsDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_imvic_reagents_ready', lang);
    }
    prevIncubatedRef.current = state.incubationComplete;
    prevReagentsDoneRef.current = reagentsDone;

    if (areAllFiveTubesInoculated(state) || state.scene !== 'inoculation') {
      markStepDone?.('inoculate-imvic-tsi');
    }
    if (reagentsDone || state.scene === 'reading') {
      markStepDone?.('incubate-add-reagents');
    }
    if (state.submitted) {
      markStepDone?.('interpret-tsi-imvic');
    }

    const asepticTotal = state.asepticViolations + state.hotKillCount;
    if (asepticTotal > prevMistakeCountsRef.current.aseptic) {
      logMistakeByCode?.('unsterile-loop-or-sizzle', { stepNumber: 1 });
    }
    if (state.citrateStabMistakes > prevMistakeCountsRef.current.citrate) {
      logMistakeByCode?.('citrate-stab-mistake', {
        severity: 'major',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'تم وخز قعر أنبوب سترات سيمونز بدلاً من الاقتصار على مسح السطح المائل.',
          en: 'Simmons Citrate agar butt was stabbed instead of streaking only the aerobic slant.',
        },
        whyThisHappened: {
          ar: 'استقلاب السترات عملية هوائية تتطلب وجود الأكسجين على السطح المائل فقط.',
          en: 'Citrate utilization is strictly aerobic; stabbing the anaerobic butt misses surface O₂.',
        },
        whatIsCorrect: {
          ar: 'امسح السطح المائل لسترات سيمونز بحركة متعرجة بالإبرة المعقمة دون وخز القعر.',
          en: 'Fishtail-streak only the slanted aerobic surface of Simmons Citrate agar.',
        },
      });
    }
    if (state.reagentOrderViolations > prevMistakeCountsRef.current.order) {
      logMistakeByCode?.('vp-barritts-order', {
        severity: 'critical',
        stepNumber: 2,
        whatWentWrong: {
          ar: "تمت إضافة كاشف Barritt's B قبل Barritt's A إلى أنبوب VP.",
          en: "Barritt's B (40% KOH) was added before Barritt's A (α-naphthol) in the VP tube.",
        },
        whyThisHappened: {
          ar: 'يتطلب اختبار فوغس-بروسكاور تهيئة وسط ألفا-نافثول أولاً قبل القلوية المؤكسِدة لإنتاج اللون الأحمر.',
          en: "Voges-Proskauer reaction requires α-naphthol (Barritt's A) before KOH oxidation.",
        },
        whatIsCorrect: {
          ar: "أضف 5 قطرات من Barritt's A أولاً ثم Barritt's B ورجّ الأنبوب للتهوية.",
          en: "Add 5 drops of Barritt's A FIRST, then Barritt's B, and shake gently to aerate.",
        },
      });
    }
    if (state.wrongTubeViolations > prevMistakeCountsRef.current.wrongTube) {
      logMistakeByCode?.('wrong-imvic-reagent-tube', {
        severity: 'major',
        stepNumber: 2,
        whatWentWrong: {
          ar: 'تم تقطير كاشف كيميائي في الأنبوب غير المطابق في سلسلة IMViC.',
          en: 'An IMViC reagent dropper was dispensed into the wrong biochemical tube.',
        },
        whyThisHappened: {
          ar: "يُضاف كاشف Kovac's لأنبوب التربتون و Methyl Red لأنبوب MR و Barritt's لأنبوب VP حصراً.",
          en: "Kovac's targets Tryptone, Methyl Red targets MR, and Barritt's A/B target VP specifically.",
        },
        whatIsCorrect: {
          ar: 'طابق اسم القطّارة مع الأنبوب المستهدف في الحامل قبل التقطير.',
          en: 'Match each reagent dropper strictly to its labeled biochemical tube.',
        },
      });
    }
    prevMistakeCountsRef.current = {
      aseptic: asepticTotal,
      citrate: state.citrateStabMistakes,
      order: state.reagentOrderViolations,
      wrongTube: state.wrongTubeViolations,
    };
  }, [state, lang, markStepDone, logMistakeByCode]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleToggleBurner = useCallback(() => {
    setState((prev) => {
      const next = toggleBunsenBurner(prev);
      if (next.burnerOn) {
        labAudio.startFlameLoop();
      } else {
        labAudio.stopFlameLoop();
      }
      return next;
    });
  }, []);

  const handleHeatTool = useCallback(
    (toolId: ImvicToolId, deltaProgress: number) => {
      let out = heatToolInFlame(state, toolId, deltaProgress);
      setState((prev) => {
        const res = heatToolInFlame(prev, toolId, deltaProgress);
        out = res;
        return res.nextState;
      });
      return out.status;
    },
    [state]
  );

  const handleCoolTool = useCallback((toolId: ImvicToolId, deltaTempC: number) => {
    setState((prev) => coolToolInAir(prev, toolId, deltaTempC));
  }, []);

  const handlePickColony = useCallback(
    (toolId: ImvicToolId) => {
      let out = pickColonyWithTool(state, toolId);
      setState((prev) => {
        const res = pickColonyWithTool(prev, toolId);
        out = res;
        return res.nextState;
      });
      if (out.status === 'picked') {
        showToast(
          'success',
          { ar: toolId === 'loop'
              ? 'تم التقاط المستعمرة بالعروة المعقّمة ✓ — لقّح الآن أنابيب المرق (Tryptone و MR و VP).'
              : 'تم التقاط المستعمرة بالإبرة المعقّمة ✓ — لقّح سطح Citrate أو اغرز وامسح TSI.', en: toolId === 'loop'
              ? 'Colony picked on sterile loop ✓ — swirl into Tryptone, MR, or VP broth.'
              : 'Colony picked on sterile needle ✓ — streak Citrate slant or stab-and-streak TSI.' }
        );
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleSwirlBroth = useCallback(
    (tube: 'tryptone' | 'mr' | 'vp', toolId: ImvicToolId, deltaProgress: number) => {
      let out = swirlBrothTube(state, tube, toolId, deltaProgress);
      setState((prev) => {
        const res = swirlBrothTube(prev, tube, toolId, deltaProgress);
        out = res;
        return res.nextState;
      });
      if (out.status === 'inoculated') {
        const name = tube === 'tryptone' ? 'Tryptone' : tube === 'mr' ? 'MR' : 'VP';
        showToast(
          'success',
          { ar: `تم تلقيح أنبوب ${name} بنجاح ✓ — التقط مستعمرة جديدة للأنبوب التالي.`, en: `${name} broth inoculated ✓ — pick fresh inoculum for the next tube.` }
        );
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleStreakCitrate = useCallback(
    (toolId: ImvicToolId, deltaProgress: number, isInButtZone: boolean) => {
      let out = streakCitrateSlant(state, toolId, deltaProgress, isInButtZone);
      setState((prev) => {
        const res = streakCitrateSlant(prev, toolId, deltaProgress, isInButtZone);
        out = res;
        return res.nextState;
      });
      if (out.status === 'inoculated') {
        showToast(
          'success',
          { ar: 'تم تلقيح سطح سترات سيمونز المائل بنجاح ✓ — انتقل الآن إلى وسط TSI.', en: 'Simmons Citrate slant streaked cleanly ✓ — proceed to TSI stab-and-streak.' }
        );
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleInoculateTsi = useCallback(
    (
      toolId: ImvicToolId,
      action: { kind: 'stab'; depthPct: number } | { kind: 'streak'; deltaProgress: number }
    ) => {
      let out = inoculateTsiTube(state, toolId, action);
      setState((prev) => {
        const res = inoculateTsiTube(prev, toolId, action);
        out = res;
        return res.nextState;
      });
      if (out.status === 'stabbed') {
        showToast(
          'info',
          { ar: 'تم وخز قعر TSI اللاهوائي ✓ — اسحب الإبرة للأعلى وامسح السطح المائل بحركة متعرجة.', en: 'TSI deep anaerobic butt stabbed ✓ — withdraw and fishtail-streak the slant.' }
        );
      } else if (out.status === 'complete') {
        showToast(
          'success',
          { ar: 'اكتمل وخز ومسح وسط TSI بنجاح ✓', en: 'TSI butt stab & slant streak complete ✓' }
        );
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleIncubateRack = useCallback(() => {
    let out = incubateRack(state);
    setState((prev) => {
      const res = incubateRack(prev);
      out = res;
      return res.nextState;
    });
    if (out.status === 'incubated') {
      labAudio.stopFlameLoop();
      showToast(
        'success',
        { ar: 'اكتمل حضن الأنابيب الخمسة (35–37 °C لمدة 18–24 ساعة) ✓ — انتقل لإضافة الكواشف.', en: '5-tube rack incubated at 35–37 °C for 18–24 h ✓ — proceed to chemical reagents.' }
      );
    }
    return out.status;
  }, [state, isAr, showToast]);

  const handleProceedToReagents = useCallback(() => {
    setState((prev) => advanceToReagentsScene(prev));
  }, []);

  // ==================== SCENE 2 HANDLERS ====================
  const handleDispenseDrop = useCallback(
    (reagent: ImvicReagentId, targetTube: ImvicTubeId) => {
      let out = dispenseReagentDrop(state, reagent, targetTube);
      setState((prev) => {
        const res = dispenseReagentDrop(prev, reagent, targetTube);
        out = res;
        return res.nextState;
      });
      if (out.status === 'reagent-complete') {
        const msgAr: Record<ImvicReagentId, string> = {
          kovacs: "اكتمل تقطير كاشف Kovac's (5/5) في أنبوب الإندول ✓",
          methyl_red: 'اكتمل تقطير أحمر الميثيل (5/5) في أنبوب MR ✓',
          barritts_a: "اكتمل Barritt's A (5/5) ✓ — أضف الآن Barritt's B (40% KOH) إلى VP.",
          barritts_b: "اكتمل Barritt's B (5/5) ✓ — أمسك أنبوب VP ورجّه يميناً ويساراً للتهوية!",
        };
        const msgEn: Record<ImvicReagentId, string> = {
          kovacs: "Kovac's reagent added (5/5) to Tryptone tube ✓",
          methyl_red: 'Methyl Red added (5/5) to MR tube ✓',
          barritts_a: "Barritt's A added (5/5) ✓ — now add Barritt's B (40% KOH) to VP.",
          barritts_b: "Barritt's B added (5/5) ✓ — grab & shake the VP tube gently to aerate!",
        };
        showToast('success', { ar: msgAr[reagent], en: msgEn[reagent] });
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleAerateVp = useCallback(
    (deltaProgress: number) => {
      let out = aerateVpTube(state, deltaProgress);
      setState((prev) => {
        const res = aerateVpTube(prev, deltaProgress);
        out = res;
        return res.nextState;
      });
      if (out.status === 'aerated') {
        showToast(
          'success',
          { ar: 'اكتملت تهوية أنبوب VP وأكسدة الأسيتوين ✓ — انتقل لفحص الأنابيب وتسجيل النتائج.', en: 'VP tube aerated & oxidized ✓ — proceed to inspect tubes and record results.' }
        );
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleProceedToReading = useCallback(() => {
    setState((prev) => advanceToReadingScene(prev));
  }, []);

  // ==================== SCENE 3 HANDLERS ====================
  const handleInspectTube = useCallback((tube: ImvicTubeId) => {
    setState((prev) => setInspectedTube(prev, tube));
  }, []);

  const handleRecordImvic = useCallback((key: 'I' | 'M' | 'Vi' | 'C', sign: ImvicSign) => {
    setState((prev) => recordImvicSign(prev, key, sign));
  }, []);

  const handleRecordTsiSlantButt = useCallback((code: TsiSlantButtCode) => {
    setState((prev) => recordTsiSlantButt(prev, code));
  }, []);

  const handleRecordTsiGas = useCallback((sign: ImvicSign) => {
    setState((prev) => recordTsiGas(prev, sign));
  }, []);

  const handleRecordTsiH2s = useCallback((sign: ImvicSign) => {
    setState((prev) => recordTsiH2s(prev, sign));
  }, []);

  const handleSelectOrganism = useCallback((org: ImvicOrganismId) => {
    setState((prev) => selectImvicOrganism(prev, org));
  }, []);

  const handleSubmitVerdict = useCallback(() => {
    if (!isReadyToSubmitImvicTsi(state)) return;
    const res = evaluateImvicTsiRun(state);
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_imvic_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_imvic_fail', lang);
    }
    onCompleted(res.score, res.passed);
  }, [state, pushOverlayHistory, lang, onCompleted, logMistakeByCode]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopFlameLoop();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    prevMistakeCountsRef.current = {
      aseptic: 0,
      citrate: 0,
      order: 0,
      wrongTube: 0,
    };
    setState(createInitialImvicTsiState(resolveInitialIsolateOverride()));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [diagnostics]);

  // ==================== LIVE GOAL BANNER ====================
  const goalText = useMemo(() => {
    if (state.scene === 'inoculation') {
      if (!state.burnerOn && !areAllFiveTubesInoculated(state)) {
        return isAr
          ? 'أشعل موقد بنزن ثم عقّم العروة والإبرة باللهب قبل تلقيح الأنابيب الخمسة'
          : 'Ignite Bunsen burner, flame & cool loop/needle, then inoculate all 5 tubes';
      }
      if (!areAllFiveTubesInoculated(state)) {
        const n = countInoculatedTubes(state);
        return isAr
          ? `لقّح الأنابيب الخمسة (${n}/5): المرق بالعروة · Citrate مسحة فقط · TSI وخز + مسحة`
          : `Inoculate 5 tubes (${n}/5): Broths with Loop · Citrate slant · TSI stab + streak`;
      }
      if (!state.incubationComplete) {
        return isAr
          ? 'اسحب حامل الأنابيب الخمسة إلى الحاضنة (35–37 °C لمدة 18–24 ساعة)'
          : 'Drag the 5-tube rack into the 35–37 °C Incubator (18–24 h)';
      }
      return isAr
        ? 'اكتمل الحضن ✓ — انتقل إلى مرحلة إضافة الكواشف الكيميائية'
        : 'Incubation complete ✓ — proceed to chemical reagents';
    }
    if (state.scene === 'reagents') {
      if (state.kovacsDrops < 5) {
        return isAr
          ? "اسحب قطّارة Kovac's فوق أنبوب الإندول (5 قطرات)"
          : "Drag Kovac's dropper over Tryptone tube (5 drops)";
      }
      if (state.mrDrops < 5) {
        return isAr
          ? 'اسحب قطّارة Methyl Red فوق أنبوب MR (5 قطرات)'
          : 'Drag Methyl Red dropper over MR tube (5 drops)';
      }
      if (state.barrittsADrops < 5) {
        return isAr
          ? "أضف Barritt's A أولاً (5 قطرات) إلى أنبوب VP"
          : "Add Barritt's A FIRST (5 drops) to VP tube";
      }
      if (state.barrittsBDrops < 5) {
        return isAr
          ? "أضف Barritt's B ثانياً (5 قطرات) إلى أنبوب VP"
          : "Add Barritt's B SECOND (5 drops) to VP tube";
      }
      if (!state.vpAerated) {
        return isAr
          ? 'أمسك أنبوب VP ورجّه يميناً ويساراً للتهوية وأكسدة الأسيتوين'
          : 'Grab & shake the VP tube side-to-side to aerate and develop color';
      }
      return isAr
        ? 'اكتملت الكواشف ✓ — انتقل لفحص الأنابيب وتسجيل IMViC و TSI'
        : 'Reagents complete ✓ — inspect tubes and record IMViC + TSI';
    }
    return isAr
      ? 'انقر كل أنبوب لفحصه بالتكبير وسجّل \u200EIMViC\u200E و \u200ETSI\u200E والتعريف النهائي'
      : 'Tap each tube to inspect magnified, log IMViC + TSI, and identify the isolate';
  }, [state, isAr]);

  // ==================== RESULT MODAL DATA ====================
  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }

    const userImvic = `${state.recordedImvic.I ?? '?'} ${state.recordedImvic.M ?? '?'} ${state.recordedImvic.Vi ?? '?'} ${state.recordedImvic.C ?? '?'}`;
    const userTsi = `${state.recordedTsiSlantButt ?? '?'}, Gas ${state.recordedTsiGas ?? '?'}, H₂S ${state.recordedTsiH2s ?? '?'}`;
    const chosenOrgProfile = state.selectedOrganism
      ? getImvicOrganismProfile(state.selectedOrganism)
      : null;

    const rows: StudioComparisonRow[] = [
      {
        id: 'imvic-code',
        parameter: isAr ? 'نتيجة سلسلة IMViC' : 'IMViC Biochemical Code',
        target: profile.imvicCode,
        yours: userImvic,
        inSpec: evaluation.imvicAllOk,
        monoValues: true,
      },
      {
        id: 'tsi-code',
        parameter: isAr ? 'تفاعل وسط TSI ثلاثي السكر' : 'TSI Agar Reaction Code',
        target: profile.tsiCode,
        yours: userTsi,
        inSpec: evaluation.tsiAllOk,
        monoValues: true,
      },
      {
        id: 'organism-id',
        parameter: isAr ? 'التعريف النهائي للعزلة' : 'Final Organism ID',
        target: `${profile.nameEn} (${profile.atccStrain})`,
        yours: chosenOrgProfile
          ? `${chosenOrgProfile.nameEn} (${chosenOrgProfile.atccStrain})`
          : '—',
        inSpec: evaluation.organismOk,
        monoValues: false,
      },
      {
        id: 'aseptic-tech',
        parameter: isAr ? 'تقنية التلقيح العقيم و TSI' : 'Aseptic Technique & TSI Stab',
        target: isAr ? '0 مخالفات' : '0 violations',
        yours: isAr
          ? `${state.asepticViolations + state.hotKillCount + state.citrateStabMistakes} مخالفات`
          : `${state.asepticViolations + state.hotKillCount + state.citrateStabMistakes} flags`,
        inSpec:
          state.asepticViolations === 0 &&
          state.hotKillCount === 0 &&
          state.citrateStabMistakes === 0,
        monoValues: false,
      },
      {
        id: 'reagent-order',
        parameter: isAr ? "ترتيب الكواشف (Barritt's A→B)" : "Reagent Order (Barritt's A→B)",
        target: isAr ? 'ترتيب صحيح' : 'Correct Order',
        yours:
          state.reagentOrderViolations === 0 && state.wrongTubeViolations === 0
            ? isAr
              ? 'صحيح ✓'
              : 'Correct ✓'
            : isAr
              ? `${state.reagentOrderViolations + state.wrongTubeViolations} أخطاء`
              : `${state.reagentOrderViolations + state.wrongTubeViolations} errors`,
        inSpec: state.reagentOrderViolations === 0 && state.wrongTubeViolations === 0,
        monoValues: false,
      },
    ];

    const diags: StudioDiagnosisItem[] = [];
    if (evaluation.passed) {
      diags.push({
        id: 'imvic-pass',
        severity: 'success',
        title: isAr
          ? `تم التعريف الدستوري الدقيق لـ ${profile.nameEn} (${profile.atccStrain})`
          : `Accurate Compendial ID: ${profile.nameEn} (${profile.atccStrain})`,
        body: isAr ? profile.clinicalNoteAr : profile.clinicalNoteEn,
      });
    }
    if (state.asepticViolations > 0 || state.hotKillCount > 0) {
      diags.push({
        id: 'imvic-aseptic',
        severity: 'warning',
        title: isAr ? 'ملاحظة على التعقيم باللهب والتبريد' : 'Flame Sterilization & Cooling Note',
        body: isAr
          ? 'احرص على تسخين العروة أو الإبرة في المخروط الأزرق حتى الاحمرار ثم تبريدها بضع ثوانٍ في الهواء قبل لمس المستعمرة لتفادي قتل البكتيريا أو تلويثها.'
          : 'Flame the loop or needle red-hot in the inner blue cone and allow brief air cooling before touching the colony to prevent heat-killing cells or cross-contamination.',
      });
    }
    if (state.citrateStabMistakes > 0) {
      diags.push({
        id: 'imvic-citrate',
        severity: 'warning',
        title: isAr ? 'تنبيه تلقيح سترات سيمونز' : 'Simmons Citrate Inoculation Note',
        body: isAr
          ? 'يُلقّح وسط سترات سيمونز بمسحة متعرجة على السطح المائل الهوائي فقط دون وخز القعر لأن استقلاب السترات يتطلب الأكسجين.'
          : 'Simmons Citrate agar must be fishtail-streaked across the aerobic slant surface ONLY without stabbing the anaerobic butt.',
      });
    }
    if (state.reagentOrderViolations > 0) {
      diags.push({
        id: 'imvic-vp-order',
        severity: 'error',
        title: isAr ? "ترتيب كواشف VP (Barritt's A ثم B)" : "VP Reagent Sequence (Barritt's A → B)",
        body: isAr
          ? "في اختبار فوغس-بروسكاور يجب إضافة كاشف Barritt's A (ألفا-نافثول) أولاً قبل Barritt's B (40% KOH) ثم رجّ الأنبوب للتهوية."
          : "In the Voges-Proskauer test, Barritt's A (α-naphthol) must always precede Barritt's B (40% KOH), followed by gentle aeration shaking.",
      });
    }
    if (!evaluation.imvicAllOk || !evaluation.tsiAllOk || !evaluation.organismOk) {
      diags.push({
        id: 'imvic-mismatch',
        severity: 'error',
        title: isAr ? 'فروقات في قراءة الأنابيب أو المطابقة' : 'Tube Reading or Matrix Mismatch',
        body: isAr
          ? `البصمة الصحيحة للعزلة (${profile.nameEn}) هي IMViC: ${profile.imvicCode} و TSI: ${profile.tsiCode}. راجع جدول التفريق في LabPad.`
          : `Expected profile for ${profile.nameEn} (${profile.atccStrain}): IMViC ${profile.imvicCode} and TSI ${profile.tsiCode}. Review the LabPad matrix.`,
      });
    }

    return { resultRows: rows, resultDiagnoses: diags };
  }, [evaluation, isAr, profile, state]);

  const activeStepIndex =
    state.scene === 'inoculation' ? 0 : state.scene === 'reagents' ? 1 : 2;

  const sceneSteps = [
    { id: 'inoculation', num: '1', ar: 'التلقيح والحضن', en: 'Inoculate & Incubate' },
    { id: 'reagents', num: '2', ar: 'الكواشف والتهوية', en: 'Reagents & VP Shake' },
    { id: 'reading', num: '3', ar: 'القراءة والتعريف', en: 'Read & Identify' },
  ] as const;

  return (
    <div
      data-testid="imvic-tsi-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={<FlaskConical className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />}
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="imvic-back-btn"
        resetTestId="imvic-reset-btn"
        goalTestId="imvic-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="imvic-labpad-btn"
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
          {sceneSteps.map((step, idx) => {
            const isCurrent = idx === activeStepIndex;
            const isPast = idx < activeStepIndex;
            return (
              <div
                key={step.id}
                data-testid={`imvic-step-${step.id}`}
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

      {/* FLOATING TOAST FEEDBACK */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="imvic-toast"
          className={`fixed bottom-20 sm:bottom-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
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
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-2.5 sm:px-5 pb-2 pt-1">
        {state.scene === 'inoculation' && (
          <ImvicTsiScene1Inoculation
            state={state}
            onToggleBurner={handleToggleBurner}
            onHeatTool={handleHeatTool}
            onCoolTool={handleCoolTool}
            onPickColony={handlePickColony}
            onSwirlBroth={handleSwirlBroth}
            onStreakCitrate={handleStreakCitrate}
            onInoculateTsi={handleInoculateTsi}
            onIncubateRack={handleIncubateRack}
            onProceedToReagents={handleProceedToReagents}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {state.scene === 'reagents' && (
          <ImvicTsiScene2Reagents
            state={state}
            onDispenseDrop={handleDispenseDrop}
            onAerateVp={handleAerateVp}
            onProceedToReading={handleProceedToReading}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('error', msg);
            }}
          />
        )}

        {state.scene === 'reading' && (
          <ImvicTsiScene3Reading
            state={state}
            isExamMode={isExamMode}
            onInspectTube={handleInspectTube}
            onRecordImvic={handleRecordImvic}
            onRecordTsiSlantButt={handleRecordTsiSlantButt}
            onRecordTsiGas={handleRecordTsiGas}
            onRecordTsiH2s={handleRecordTsiH2s}
            onSelectOrganism={handleSelectOrganism}
            onSubmitVerdict={handleSubmitVerdict}
            onOpenLabPad={() => {
              setLabPadOpen(true);
              pushOverlayHistory();
            }}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <ImvicTsiLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="imvic-tsi-id"
          testId="imvic-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.score}
          xpBadge={evaluation.passed ? '+440 XP' : undefined}
          title={
            evaluation.passed
              ? isAr
                ? `تقرير تعريف الأمعائيات معتمد (${profile.shortName})`
                : `Enterobacteriaceae ID Verified (${profile.shortName})`
              : isAr
                ? 'راجع قراءة IMViC و TSI وإجراءات التعقيم'
                : 'Review IMViC / TSI Reading & SOP Steps'
          }
          subtitle={
            isAr
              ? `${IMVIC_COMPENDIAL_REFERENCE.standardCode} · ${profile.nameAr} (${profile.atccStrain})`
              : `${IMVIC_COMPENDIAL_REFERENCE.standardCode} · ${profile.nameEn} (${profile.atccStrain})`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={{
            standardCode: IMVIC_COMPENDIAL_REFERENCE.standardCode,
            standardTitle: IMVIC_COMPENDIAL_REFERENCE.standardTitle,
            summary: IMVIC_COMPENDIAL_REFERENCE.summary,
            whyWeTest: IMVIC_COMPENDIAL_REFERENCE.whyWeTest,
            industries: {
              ar: IMVIC_COMPENDIAL_REFERENCE.industries.ar.join(' · '),
              en: IMVIC_COMPENDIAL_REFERENCE.industries.en.join(' · '),
            },
          }}
          retryLabel={isAr ? 'عزلة جديدة عشوائية' : 'New Unknown Isolate'}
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
        labelDir={isAr ? 'rtl' : 'ltr'}
        idleDelayMs={6000}
        forceShowTrigger={triggerCount}
        testId="imvic-ghost-cue"
      />
    </div>
  );
}

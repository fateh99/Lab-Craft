import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Microscope } from 'lucide-react';
import {
  ZN_SPECIMENS,
  ZN_XP_REWARD,
  ZnAfbResult,
  ZnEvaluationResult,
  ZnState,
  ZnWhoGrade,
  adjustZnFineFocus,
  applyZnAcidAlcohol,
  applyZnCarbolFuchsin,
  applyZnImmersionOil,
  applyZnMethyleneBlue,
  applyZnWaterRinse,
  createInitialZnState,
  dipZnLoopInSample,
  evaluateZiehlNeelsenRun,
  isZnScene1Complete,
  isZnScene2Complete,
  mountZnSlideOnStage,
  panZnMicroscopeField,
  parseZnSpecimenOverride,
  registerZnHeatFixPass,
  rubZnSmear,
  selectZnVerdict,
  tickZnFlameDwell,
  tickZnSteaming,
  toggleZnBurner,
} from '../../engine/ziehlNeelsenEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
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
import { ZnLabPadModal } from './ZnLabPadModal';
import { ZnScene1SmearFix } from './ZnScene1SmearFix';
import { ZnScene2HotStaining } from './ZnScene2HotStaining';
import { ZnScene3Microscopy } from './ZnScene3Microscopy';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';

export interface ZnWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function resolveSampleParam() {
  if (typeof window === 'undefined') return undefined;
  const param = new URLSearchParams(window.location.search).get('sample');
  return parseZnSpecimenOverride(param) ?? undefined;
}

/**
 * 3-Scene 100% Tactile Clinical Microbiology Simulation:
 * Ziehl-Neelsen Acid-Fast Staining (WHO / CLSI M48).
 */
export function ZnWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: ZnWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<ZnState>(() =>
    createInitialZnState(resolveSampleParam())
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<ZnEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const lastSoundRef = useRef(0);

  const specimen = ZN_SPECIMENS[state.specimenId];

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

    if (state.activeScene === 1) {
      if (!state.burnerOn) {
        return {
          stepKey: 'zn-s1-burner',
          fromSelector: '[data-testid="zn-burner-toggle"]',
          actionType: 'tap',
          label: isAr ? 'أشعل الموقد' : 'Light burner',
        };
      }
      if (!state.loopDipped) {
        return {
          stepKey: 'zn-s1-dip',
          fromSelector: '[data-testid="zn-applicator-loop"]',
          toSelector: '[data-testid="zn-specimen-vial"]',
          actionType: 'drag',
          label: isAr ? 'اغمس في البلغم' : 'Dip in specimen',
        };
      }
      if (!state.smearDone) {
        return {
          stepKey: 'zn-s1-smear',
          fromSelector: '[data-testid="zn-applicator-loop"]',
          toSelector: '[data-testid="zn-glass-slide"]',
          actionType: 'drag',
          label: isAr ? 'افرد المسحة' : 'Spread smear',
        };
      }
      if (state.fixPasses < 3) {
        return {
          stepKey: `zn-s1-fix-${state.fixPasses}`,
          fromSelector: '[data-testid="zn-glass-slide"]',
          toSelector: '[data-testid="zn-burner-toggle"]',
          actionType: 'drag',
          label: isAr ? 'مرّر باللهب 3×' : 'Heat-fix 3×',
        };
      }
      return {
        stepKey: 'zn-s1-next',
        fromSelector: '[data-testid="zn-next-scene2"]',
        actionType: 'tap',
        label: isAr ? 'إلى التلوين' : 'To staining',
      };
    }

    if (state.activeScene === 2) {
      switch (state.stainStage) {
        case 'flood_cf':
          return {
            stepKey: 'zn-s2-cf',
            fromSelector: '[data-testid="zn-bottle-carbol"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'اغطِ بكاربول فوكسين' : 'Flood Carbol Fuchsin',
          };
        case 'steam_slide':
          return {
            stepKey: 'zn-s2-steam',
            fromSelector: '[data-testid="zn-handheld-torch"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'سخّن حتى البخار' : 'Heat to steam',
          };
        case 'rinse_1':
          return {
            stepKey: 'zn-s2-rinse1',
            fromSelector: '[data-testid="zn-bottle-water"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'اشطف بالماء' : 'Rinse gently',
          };
        case 'decolorize':
          return {
            stepKey: 'zn-s2-acid',
            fromSelector: '[data-testid="zn-bottle-acid"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'أزل اللون بحمض-كحول' : 'Decolorize',
          };
        case 'rinse_2':
          return {
            stepKey: 'zn-s2-rinse2',
            fromSelector: '[data-testid="zn-bottle-water"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'اشطف بالماء' : 'Rinse gently',
          };
        case 'counterstain':
          return {
            stepKey: 'zn-s2-mb',
            fromSelector: '[data-testid="zn-bottle-methylene"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'أضف أزرق الميثيلين' : 'Counterstain',
          };
        case 'rinse_3':
          return {
            stepKey: 'zn-s2-rinse3',
            fromSelector: '[data-testid="zn-bottle-water"]',
            toSelector: '[data-testid="zn-scene2-svg"]',
            actionType: 'drag',
            label: isAr ? 'شطف أخير' : 'Final rinse',
          };
        case 'complete':
          return {
            stepKey: 'zn-s2-next',
            fromSelector: '[data-testid="zn-next-scene3"]',
            actionType: 'tap',
            label: isAr ? 'إلى المجهر' : 'To microscopy',
          };
      }
    }

    if (!state.slideMounted) {
      return {
        stepKey: 'zn-s3-mount',
        fromSelector: '[data-testid="zn-stained-slide"]',
        toSelector: '[data-testid="zn-microscope-stage"]',
        actionType: 'drag',
        label: isAr ? 'ثبّت الشريحة' : 'Mount slide',
      };
    }
    if (!state.oilApplied) {
      return {
        stepKey: 'zn-s3-oil',
        fromSelector: '[data-testid="zn-oil-dropper"]',
        toSelector: '[data-testid="zn-microscope-stage"]',
        actionType: 'drag',
        label: isAr ? 'أضف زيت الغمر' : 'Add immersion oil',
      };
    }
    if (!state.focusLocked) {
      return {
        stepKey: 'zn-s3-focus',
        fromSelector: '[data-testid="zn-fine-focus-wheel"]',
        actionType: 'tap',
        label: isAr ? 'اضبط البؤرة' : 'Fine focus',
      };
    }
    if (state.selectedGrade === null) {
      return {
        stepKey: 'zn-s3-grade',
        fromSelector: '[data-testid="zn-optical-field"]',
        actionType: 'tap',
        label: isAr ? 'افحص واختر الدرجة' : 'Read & grade',
      };
    }
    return {
      stepKey: 'zn-s3-submit',
      fromSelector: '[data-testid="zn-submit-verdict"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit verdict',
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

  // Welcome narration on launch & cleanup
  useEffect(() => {
    void narrateCue('welcome_ziehl_neelsen', lang);
    return () => {
      stopNarration();
      labAudio.stopFlameLoop();
    };
  }, [lang]);

  // History API integration for back gesture / overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'zn_overlay'),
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

  // Milestone voice cues
  const prevS1DoneRef = useRef(false);
  const prevS2DoneRef = useRef(false);
  useEffect(() => {
    const s1Done = isZnScene1Complete(state);
    const s2Done = isZnScene2Complete(state);
    if (s1Done && !prevS1DoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_zn_fixed', lang);
    }
    if (s2Done && !prevS2DoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_zn_stained', lang);
    }
    if (s1Done || state.activeScene > 1) {
      markStepDone?.('heat-carbol-fuchsin');
    }
    if (s2Done || state.activeScene > 2) {
      markStepDone?.('acid-alcohol-and-methylene');
    }
    if (state.submitted) {
      markStepDone?.('oil-immersion-who-grade');
    }
    prevS1DoneRef.current = s1Done;
    prevS2DoneRef.current = s2Done;
  }, [state, lang, markStepDone]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleToggleBurner = useCallback(() => {
    setState((prev) => {
      const next = toggleZnBurner(prev);
      if (next.burnerOn) {
        labAudio.startFlameLoop();
      } else {
        labAudio.stopFlameLoop();
      }
      return next;
    });
  }, []);

  const handleDipLoop = useCallback(() => {
    setState((prev) => {
      const res = dipZnLoopInSample(prev);
      if (res.event === 'dipped') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: 'تم التقاط عينة البلغم بالحلقة ✓ — افردها بحركة بيضاوية على الشريحة.', en: 'Sputum collected on sterile loop ✓ — rub in an oval smear on the slide.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleRubSmear = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = rubZnSmear(prev, deltaPct);
        if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتمل فرد المسحة البيضاوية ✓ — أشعل اللهب ومرّر الشريحة بالملقط 3 مرات.', en: 'Oval smear complete ✓ — ignite burner and pass slide 3 times through flame.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleHeatFixPass = useCallback(() => {
    setState((prev) => {
      const res = registerZnHeatFixPass(prev);
      if (res.event === 'pass') {
        labAudio.playClick();
        showToast(
          'info',
          { ar: `تمريرة تثبيت حراري ${res.state.fixPasses}/3 ✓`, en: `Heat fixation pass ${res.state.fixPasses}/3 ✓` }
        );
      } else if (res.event === 'completed') {
        labAudio.stopFlameLoop();
        showToast(
          'success',
          { ar: 'تم التثبيت الحراري 3/3 بنجاح ✓ — انتقل إلى التلوين الساخن.', en: 'Heat fixation complete (3/3) ✓ — proceed to Hot Carbol Fuchsin Staining.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleFlameDwell = useCallback(
    (dtMs: number, stationaryInFlame: boolean) => {
      let scorched = false;
      setState((prev) => {
        const res = tickZnFlameDwell(prev, dtMs, stationaryInFlame);
        if (res.scorched) {
          scorched = true;
        }
        return res.state;
      });
      if (scorched) {
        logMistakeByCode?.('zn-flame-scorch', {
          stepNumber: 1,
          severity: 'major',
          whatWentWrong: {
            ar: 'تثبيت الشريحة طويلاً فوق اللهب أدى إلى احتراق المسحة وتشويه جدار العصيات.',
            en: 'Holding the slide stationary over the flame scorched the sputum smear.',
          },
          whyThisHappened: {
            ar: 'الحرارة المفرطة تحطّم طبقة أحماض الميكوليك الشمعية فتفقد المتفطرات مقاومتها لإزالة اللون وتظهر كاذبة سلبية.',
            en: 'Overheating ruptures waxy mycolic-acid cell walls, preventing acid-fast retention and causing false negatives.',
          },
          whatIsCorrect: {
            ar: 'مرّر الشريحة 3 مرات سريعة وسلسة عبر مخروط اللهب دون تثبيت.',
            en: 'Pass the slide smoothly 3 times through the flame cone without dwelling.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playSizzle();
          showToast(
            'error',
            { ar: 'تحذير: احتراق المسحة! حرّك الشريحة بسلاسة ولا تثبّتها فوق اللهب.', en: 'Scorch warning! Keep the slide moving smoothly across the flame.' }
          );
        }
      }
    },
    [logMistakeByCode, shouldShowAlert, showToast]
  );

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.stopFlameLoop();
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 2, burnerOn: false }));
  }, []);

  // ==================== SCENE 2 HANDLERS ====================
  const playSoftPourSound = useCallback(() => {
    const now = Date.now();
    if (now - lastSoundRef.current > 450) {
      lastSoundRef.current = now;
      labAudio.playLiquidDrop();
    }
  }, []);

  const handleApplyCarbol = useCallback(
    (deltaPct: number) => {
      let wrongStage = false;
      setState((prev) => {
        const res = applyZnCarbolFuchsin(prev, deltaPct);
        if (res.event === 'flooding') {
          playSoftPourSound();
        } else if (res.event === 'ready-to-steam') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تم غمر الشريحة بكاربول فوكسين ✓ — حرّك اللهب اليدوي أسفل الشريحة للتبخير (60–70°م).', en: 'Slide flooded with Carbol Fuchsin ✓ — sweep handheld flame gently underneath (60–70 °C).' }
          );
        } else if (res.event === 'wrong-stage') {
          wrongStage = true;
        }
        return res.state;
      });
      if (wrongStage) {
        logMistakeByCode?.('zn-wrong-stage', {
          stepNumber: 2,
          severity: 'minor',
          whatWentWrong: {
            ar: 'أُضيفت صبغة كاربول فوكسين في مرحلة غير مخصصة للغمر الأولي.',
            en: 'Carbol Fuchsin was applied outside the primary flooding stage.',
          },
          whyThisHappened: {
            ar: 'تعتمد صبغة تسيل–نيلسن تسلسلاً صارماً: كاربول فوكسين الساخن ← شطف ← حمض-كحول 3% ← شطف ← أزرق الميثيلين.',
            en: 'Ziehl-Neelsen requires strict sequence: hot Carbol Fuchsin → rinse → 3% Acid-Alcohol → rinse → Methylene Blue.',
          },
          whatIsCorrect: {
            ar: 'نفّذ كل كاشف في مرحلته المحددة دون خلط الترتيب.',
            en: 'Apply each reagent strictly in its proper Ziehl-Neelsen sequence.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'تُستخدم صبغة كاربول فوكسين في مرحلة الغمر الأولي فقط.', en: 'Carbol Fuchsin is applied during the primary flooding stage.' }
          );
        }
      }
    },
    [logMistakeByCode, playSoftPourSound, shouldShowAlert, showToast]
  );

  const handleTickSteam = useCallback(
    (dtMs: number, flameUnderSlide: boolean, isSweeping: boolean) => {
      let boiled = false;
      setState((prev) => {
        const res = tickZnSteaming(prev, dtMs, flameUnderSlide, isSweeping);
        if (res.event === 'boiled') {
          boiled = true;
        } else if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتمل التبخير اللطيف 5 دقائق دون غليان ✓ — اشطف بالماء المقطر الآن.', en: 'Gentle 5-min steaming complete ✓ — rinse excess stain with Distilled Water.' }
          );
        }
        return res.state;
      });
      if (boiled) {
        logMistakeByCode?.('zn-stain-boiled', {
          stepNumber: 2,
          severity: 'major',
          whatWentWrong: {
            ar: 'ارتفعت الحرارة حتى غليان صبغة كاربول فوكسين وجفافها على الشريحة.',
            en: 'Carbol Fuchsin stain boiled dry on the slide during heating.',
          },
          whyThisHappened: {
            ar: 'غليان الصبغة يخلّف رواسب بلورية حمراء تلتبس على الفاحص مع العصيات المقاومة للحمض (AFB).',
            en: 'Boiling precipitates red dye crystals across the smear that mimic AFB and obscure true bacilli.',
          },
          whatIsCorrect: {
            ar: 'حرّك اللهب ذهاباً وإياباً لتبخير لطيف عند 60–70 °C لمدة 5 دقائق دون السماح بالغليان أو الجفاف.',
            en: 'Sweep the flame gently back and forth for steaming at 60–70 °C without boiling or drying.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playSizzle();
          showToast(
            'error',
            { ar: 'غليان الصبغة — ترسّب كاذب! أعد الغمر بكاربول فوكسين وحرّك اللهب ذهاباً وإياباً.', en: 'Stain boiled dry — false precipitate! Re-flood with Carbol Fuchsin and keep flame sweeping.' }
          );
        }
      }
    },
    [logMistakeByCode, shouldShowAlert, showToast]
  );

  const handleApplyWater = useCallback(
    (deltaPct: number) => {
      let timingErr: 'under' | 'over' | null = null;
      let wrongStage = false;
      setState((prev) => {
        const res = applyZnWaterRinse(prev, deltaPct);
        if (res.event === 'rinsing') {
          playSoftPourSound();
        } else if (res.event === 'rinse1-done') {
          labAudio.playSuccess();
          showToast(
            'info',
            { ar: 'تم الشطف الأول ✓ — اسحب الآن حمض–كحول 3% لمدة 15–30 ثانية.', en: 'Rinse 1 complete ✓ — decolorize with 3% Acid-Alcohol (15–30 s).' }
          );
        } else if (res.event === 'rinse2-done-optimal') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'إزالة لون مثالية وشطف نظيف ✓ — لوّن الآن بأزرق الميثيلين (0.3%).', en: 'Optimal decolorization & rinse ✓ — apply 0.3% Methylene Blue counterstain.' }
          );
        } else if (res.event === 'rinse2-done-under') {
          timingErr = 'under';
        } else if (res.event === 'rinse2-done-over') {
          timingErr = 'over';
        } else if (res.event === 'rinse3-done') {
          showToast(
            'success',
            { ar: 'اكتملت جميع خطوات تسيل–نيلسن ✓ — انتقل إلى الفحص بالعدسة الزيتية 100×.', en: 'All Ziehl-Neelsen staining steps complete ✓ — proceed to 100× Oil Microscopy.' }
          );
        } else if (res.event === 'wrong-stage') {
          wrongStage = true;
        }
        return res.state;
      });
      if (timingErr) {
        logMistakeByCode?.('zn-decolorization-timing', {
          stepNumber: 2,
          severity: 'major',
          whatWentWrong: {
            ar:
              timingErr === 'under'
                ? 'تم الشطف بعد حمض–كحول 3% مبكراً (< 15 ثانية).'
                : 'طالت مدة التعرّض لحمض–كحول 3% فوق 30 ثانية قبل الشطف.',
            en:
              timingErr === 'under'
                ? '3% Acid-Alcohol was rinsed too early (< 15 s).'
                : '3% Acid-Alcohol decolorization exceeded 30 s before rinsing.',
          },
          whyThisHappened: {
            ar: 'قِصَر الإزالة يترك خلفية غير مقاومة للحمض حمراء، وإطالتها قد تجرّد حتى العصيات الضعيفة من لونها.',
            en: 'Under-decolorization leaves red background cells (false positives), whereas over-decolorization risks stripping AFB.',
          },
          whatIsCorrect: {
            ar: 'أزِل اللون بحمض–كحول 3% ضمن النافذة القياسية 15–30 ثانية حتى يصبح الجريان شبه شفاف ثم اشطف فوراً.',
            en: 'Decolorize with 3% Acid-Alcohol for 15–30 s until run-off clears, then rinse promptly.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            {
              ar:
                timingErr === 'under'
                  ? 'تم الشطف مبكراً (<15 ث) — أكمل التلوين المضاد بأزرق الميثيلين.'
                  : 'طالت مدة الحمض–كحول (>30 ث) — أكمل التلوين المضاد بأزرق الميثيلين.',
              en:
                timingErr === 'under'
                  ? 'Rinsed early (<15 s) — proceed with 0.3% Methylene Blue counterstain.'
                  : 'Extended decolorization (>30 s) — proceed with 0.3% Methylene Blue counterstain.',
            }
          );
        }
      } else if (wrongStage) {
        logMistakeByCode?.('zn-wrong-stage', { stepNumber: 2, severity: 'minor' });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'أكمل الخطوة الكيميائية الحالية قبل الشطف بالماء المقطر.', en: 'Complete the active staining step before rinsing with Distilled Water.' }
          );
        }
      }
    },
    [logMistakeByCode, playSoftPourSound, shouldShowAlert, showToast]
  );

  const handleApplyAcidAlcohol = useCallback(
    (deltaSec: number) => {
      let overDecolorized = false;
      let wrongStage = false;
      setState((prev) => {
        const res = applyZnAcidAlcohol(prev, deltaSec);
        if (res.event === 'decolorizing' || res.event === 'optimal-window') {
          playSoftPourSound();
        } else if (res.event === 'over-decolorized') {
          overDecolorized = true;
        } else if (res.event === 'wrong-stage') {
          wrongStage = true;
        }
        return res.state;
      });
      if (overDecolorized) {
        logMistakeByCode?.('zn-decolorization-timing', { stepNumber: 2, severity: 'major' });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'تجاوزت 30 ثانية! ارفع الزجاجة واشطف بالماء المقطر فوراً.', en: 'Exceeded 30 s! Lift bottle and rinse with Distilled Water immediately.' }
          );
        }
      } else if (wrongStage) {
        logMistakeByCode?.('zn-wrong-stage', { stepNumber: 2, severity: 'minor' });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'يُضاف حمض–كحول 3% فقط بعد التبخير اللطيف والشطف الأول بالماء.', en: 'Apply 3% Acid-Alcohol only after gentle steaming and the first water rinse.' }
          );
        }
      }
    },
    [logMistakeByCode, playSoftPourSound, shouldShowAlert, showToast]
  );

  const handleApplyMethyleneBlue = useCallback(
    (deltaPct: number) => {
      let wrongStage = false;
      setState((prev) => {
        const res = applyZnMethyleneBlue(prev, deltaPct);
        if (res.event === 'flooding') {
          playSoftPourSound();
        } else if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتمل التلوين المضاد بأزرق الميثيلين ✓ — نفّذ الشطف النهائي بالماء المقطر.', en: 'Methylene Blue counterstain complete ✓ — perform final gentle water rinse.' }
          );
        } else if (res.event === 'wrong-stage') {
          wrongStage = true;
        }
        return res.state;
      });
      if (wrongStage) {
        logMistakeByCode?.('zn-wrong-stage', { stepNumber: 2, severity: 'minor' });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'أكمل إزالة اللون بحمض–كحول 3% والشطف بالماء قبل إضافة أزرق الميثيلين.', en: 'Complete 3% Acid-Alcohol decolorization and rinsing before Methylene Blue.' }
          );
        }
      }
    },
    [logMistakeByCode, playSoftPourSound, shouldShowAlert, showToast]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 3 }));
  }, []);

  // ==================== SCENE 3 HANDLERS ====================
  const handleApplyOil = useCallback(() => {
    setState((prev) => {
      const res = applyZnImmersionOil(prev);
      if (res.event === 'applied') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: 'تم وضع قطرة زيت الغمر ✓ — اسحب الشريحة الآن إلى منضدة المجهر.', en: '1 drop of Immersion Oil applied ✓ — drag slide onto Microscope Stage.' }
        );
      }
      return res.state;
    });
  }, [showToast]);

  const handleMountSlide = useCallback(() => {
    let needsOil = false;
    setState((prev) => {
      const res = mountZnSlideOnStage(prev);
      if (res.event === 'mounted') {
        labAudio.playPipetteSnap();
        showToast(
          'success',
          { ar: 'الشريحة جاهزة تحت عدسة 100× الزيتية ✓ — اسحب عجلة الضابط الدقيق للتوضيح.', en: 'Slide mounted under 100× oil objective ✓ — drag Fine Focus Wheel vertically.' }
        );
      } else if (res.event === 'needs-oil') {
        needsOil = true;
      }
      return res.state;
    });
    if (needsOil) {
      logMistakeByCode?.('zn-missing-immersion-oil', {
        stepNumber: 3,
        severity: 'minor',
        whatWentWrong: {
          ar: 'تمت محاولة تثبيت الشريحة تحت عدسة 100× الزيتية قبل إضافة قطرة زيت الغمر.',
          en: 'Slide mounting under the 100× objective was attempted without applying Immersion Oil.',
        },
        whyThisHappened: {
          ar: 'زيت الغمر (معامل انكسار 1.515) ضروري لمنع انكسار الضوء وفقدان الدقة تحت عدسة 100× عند فحص العصيات الدقيقة.',
          en: 'Immersion oil (n = 1.515) eliminates air-glass refraction required to resolve slender acid-fast bacilli at 1000×.',
        },
        whatIsCorrect: {
          ar: 'ضع قطرة واحدة من زيت الغمر فوق المسحة الجافة ثم ثبّت الشريحة على المنضدة.',
          en: 'Place 1 drop of Immersion Oil onto the dried smear before mounting on the microscope stage.',
        },
      });
      if (shouldShowAlert) {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'ضع قطرة زيت الغمر على الشريحة أولاً!', en: 'Apply 1 drop of Immersion Oil to the slide first!' }
        );
      }
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handleAdjustFocus = useCallback((nextFocus: number) => {
    setState((prev) => adjustZnFineFocus(prev, nextFocus));
  }, []);

  const handlePanField = useCallback((nextX: number, nextY: number) => {
    setState((prev) => panZnMicroscopeField(prev, nextX, nextY));
  }, []);

  const handleSelectVerdict = useCallback(
    (result: ZnAfbResult | null, grade: ZnWhoGrade | null) => {
      labAudio.playClick();
      setState((prev) => selectZnVerdict(prev, result, grade));
    },
    []
  );

  const handleSubmitVerdict = useCallback(() => {
    if (state.selectedResult === null || state.selectedGrade === null) return;
    const res = evaluateZiehlNeelsenRun(state);
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_zn_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_zn_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, logMistakeByCode, pushOverlayHistory, lang, onCompleted]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopFlameLoop();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setState(createInitialZnState(resolveSampleParam()));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [diagnostics]);

  // Top bar compact goal text
  const goalText = useMemo(() => {
    if (state.activeScene === 1) {
      return isAr
        ? 'المرحلة 1: فرد مسحة البلغم البيضاوية وتثبيتها باللهب 3 مرات'
        : 'Stage 1: Spread oval sputum smear & heat-fix with 3 flame passes';
    }
    if (state.activeScene === 2) {
      return isAr
        ? 'المرحلة 2: كاربول فوكسين الساخن (60–70°م) · حمض–كحول 3% · أزرق الميثيلين'
        : 'Stage 2: Hot Carbol Fuchsin (60–70 °C) · 3% Acid-Alcohol · Methylene Blue';
    }
    return isAr
      ? 'المرحلة 3: الفحص بالعدسة الزيتية 100× وتحديد درجة WHO / IUATLD'
      : 'Stage 3: 100× Oil-Immersion Microscopy & WHO / IUATLD Smear Grading';
  }, [state.activeScene, isAr]);

  // Standardized StudioResultModal rows & diagnoses
  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }

    const rows: StudioComparisonRow[] = evaluation.rows.map((r, idx) => ({
      id: `zn-row-${idx}`,
      parameter: r.label[lang],
      target:
        idx === 0
          ? specimen.afbResult === 'positive'
            ? 'AFB Positive'
            : 'AFB Negative'
          : idx === 1
          ? specimen.whoGrade.toUpperCase()
          : idx === 2
          ? '3/3 (0 scorch)'
          : idx === 3
          ? '60–70 °C (0 boil)'
          : idx === 4
          ? '15–30 s'
          : '≥ 2 / 5 fields',
      yours: r.value[lang],
      inSpec: r.status === 'good',
      monoValues: idx === 1 || idx === 4,
    }));

    const diags: StudioDiagnosisItem[] = evaluation.diagnoses.map((d, idx) => ({
      id: `zn-diag-${idx}`,
      severity: d.severity,
      title:
        idx === 0
          ? isAr
            ? 'التفسير الميكروبيولوجي — أحماض الميكوليك (WHO / CLSI M48)'
            : 'Microbiological Basis — Mycolic Acids (WHO / CLSI M48)'
          : isAr
          ? 'ملاحظة ضبط الجودة المخبرية'
          : 'Laboratory QC SOP Note',
      body: d.text[lang],
    }));

    return { resultRows: rows, resultDiagnoses: diags };
  }, [evaluation, isAr, lang, specimen]);

  const sceneSteps = [
    { id: 1, num: '1', ar: 'المسحة والتثبيت', en: 'Smear & Fix' },
    { id: 2, num: '2', ar: 'التلوين الساخن', en: 'Hot Staining' },
    { id: 3, num: '3', ar: 'مجهر 100× و WHO', en: '100× Oil & WHO' },
  ] as const;

  return (
    <div
      data-testid="zn-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={<Microscope className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />}
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="zn-back-btn"
        resetTestId="zn-reset-btn"
        goalTestId="zn-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="zn-labpad-btn"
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
            const isCurrent = state.activeScene === step.id;
            const isPast = state.activeScene > step.id;
            return (
              <div
                key={step.id}
                data-testid={`zn-step-${step.id}`}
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
          data-testid="zn-toast"
          className={`fixed bottom-20 sm:bottom-14 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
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
        {state.activeScene === 1 && (
          <ZnScene1SmearFix
            lang={lang}
            state={state}
            onToggleBurner={handleToggleBurner}
            onDipLoop={handleDipLoop}
            onRubSmear={handleRubSmear}
            onHeatFixPass={handleHeatFixPass}
            onFlameDwell={handleFlameDwell}
            onAdvanceToScene2={handleAdvanceToScene2}
            onToast={(msg, tone) => {
              const t = tone ?? 'info';
              if (t === 'warning' && !shouldShowAlert) return;
              showToast(t, msg);
            }}
          />
        )}

        {state.activeScene === 2 && (
          <ZnScene2HotStaining
            lang={lang}
            state={state}
            onApplyCarbol={handleApplyCarbol}
            onTickSteam={handleTickSteam}
            onApplyWater={handleApplyWater}
            onApplyAcidAlcohol={handleApplyAcidAlcohol}
            onApplyMethyleneBlue={handleApplyMethyleneBlue}
            onAdvanceToScene3={handleAdvanceToScene3}
          />
        )}

        {state.activeScene === 3 && (
          <ZnScene3Microscopy
            lang={lang}
            state={state}
            onApplyOil={handleApplyOil}
            onMountSlide={handleMountSlide}
            onAdjustFocus={handleAdjustFocus}
            onPanField={handlePanField}
            onSelectVerdict={handleSelectVerdict}
            onSubmitVerdict={handleSubmitVerdict}
            onToast={(msg, tone) => {
              const t = tone ?? 'info';
              if (t === 'warning' && !shouldShowAlert) return;
              showToast(t, msg);
            }}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <ZnLabPadModal
        open={labPadOpen}
        lang={lang}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="ziehl-neelsen-afb"
          testId="zn-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? `+${ZN_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? `تقرير صبغة تسيل–نيلسن معتمد (${specimen.whoGrade.toUpperCase()})`
                : `Ziehl-Neelsen AFB Report Verified (${specimen.whoGrade.toUpperCase()})`
              : isAr
              ? 'راجع قراءة العصيات المقاومة للحمض أو خطوات التلوين'
              : 'Review AFB Smear Grading & Staining SOP'
          }
          subtitle={
            isAr
              ? `WHO / CLSI M48 · ${specimen.organismName.ar} (${specimen.sampleCode})`
              : `WHO / CLSI M48 · ${specimen.organismName.en} (${specimen.sampleCode})`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={{
            standardCode: 'WHO / IUATLD · CLSI M48',
            standardTitle: {
              ar: 'الفحص المجهري المباشر للعصيات المقاومة للحمض بصبغة تسيل–نيلسن',
              en: 'Direct Acid-Fast Bacilli (AFB) Microscopy — Ziehl-Neelsen Method',
            },
            summary: {
              ar: 'يعتمد التلوين الساخن بكاربول فوكسين على تليين أحماض الميكوليك الشمعية في جدار المتفطرات ثم مقاومة إزالة اللون بحمض–كحول 3% وتلوين الخلفية بأزرق الميثيلين.',
              en: 'Hot Carbol Fuchsin softens waxy mycolic acids in mycobacterial cell walls so bacilli resist 3% Acid-Alcohol decolorization and contrast sharply against Methylene Blue.',
            },
            whyWeTest: {
              ar: 'يُعد الفحص المجهري لصبغة تسيل–نيلسن الأداة المرجعية السريعة لتشخيص السل الرئوي وتقدير شدة العدوى عبر مقياس WHO / IUATLD.',
              en: 'Ziehl-Neelsen smear microscopy provides rapid point-of-care detection of pulmonary tuberculosis and quantifies bacillary burden via WHO / IUATLD grading.',
            },
            industries: {
              ar: 'المختبرات السريرية · مستشفيات الأمراض الصدرية · الصحة العامة والجامعات',
              en: 'Clinical Microbiology · TB Reference Labs · Public Health & University Teaching',
            },
          }}
          retryLabel={isAr ? 'عينة بلغم جديدة عشوائية' : 'New Random Sputum Sample'}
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
        testId="zn-ghost-cue"
      />
    </div>
  );
}

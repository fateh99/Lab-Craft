import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Factory,
  FlaskConical,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  SURFACE_HYGIENE_XP_REWARD,
  SURFACE_INDUSTRIES,
  SURFACE_SCENARIOS,
  SurfaceAssayMethod,
  SurfaceHygieneEvaluation,
  SurfaceHygieneState,
  SurfaceIndustryId,
  SurfaceVerdictChoice,
  advanceToAssayScene,
  advanceToVerdictScene,
  aspirateNeutralizedBroth,
  attachCultureTip,
  confirmVisualColonyCount,
  createInitialSurfaceHygieneState,
  dispenseOntoAgarPlate,
  ejectCultureTip,
  evaluateSurfaceHygieneRun,
  incubateCulturePlate,
  insertSwabInNeutralizer,
  insertTubeInLuminometer,
  parseIndustryOverride,
  parseMethodOverride,
  parseScenarioOverride,
  parseSceneOverride,
  placeSurfaceTemplate,
  recordOutsideTemplateViolation,
  recordSwabStroke,
  reinsertAtpSwab,
  selectCalculatedCfuChoice,
  selectSurfaceVerdict,
  setLuminometerLidOpen,
  shakeAtpTube,
  shakeNeutralizerTube,
  snapAtpValve,
  spreadCulturePlate,
  squeezeAtpBulb,
  startSurfaceMatrixRun,
  tickLuminometerCountdown,
  toggleCountedColony,
  uncapSurfaceSwab,
} from '../../engine/surfaceHygieneEngine';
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
import { SurfaceHygieneLabPadModal } from './SurfaceHygieneLabPadModal';
import { SurfaceHygieneScene1Swab } from './SurfaceHygieneScene1Swab';
import { SurfaceHygieneScene2Atp } from './SurfaceHygieneScene2Atp';
import { SurfaceHygieneScene2Culture } from './SurfaceHygieneScene2Culture';
import { SurfaceHygieneScene3Verdict } from './SurfaceHygieneScene3Verdict';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface SurfaceHygieneWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function resolveSurfaceQueryParams() {
  if (typeof window === 'undefined') {
    return {
      industry: null,
      method: null,
      scenario: null,
      scene: null,
      autostart: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    industry: parseIndustryOverride(params.get('industry')),
    method: parseMethodOverride(params.get('method')),
    scenario: parseScenarioOverride(params.get('scenario')),
    scene: parseSceneOverride(params.get('scene')),
    autostart: params.get('autostart') === '1',
  };
}

/**
 * 100% Tactile Zero-Button Simulation:
 * Production Line Surface Hygiene Swabbing (ISO 18593 & ATP Bioluminescence)
 * — Pharmaceutical GMP (316L) & Food/Dairy HACCP (304).
 */
export function SurfaceHygieneWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: SurfaceHygieneWorkbenchProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [pendingIndustry, setPendingIndustry] = useState<SurfaceIndustryId>(() => {
    const q = resolveSurfaceQueryParams();
    return q.industry ?? 'pharma';
  });
  const [pendingMethod, setPendingMethod] = useState<SurfaceAssayMethod>(() => {
    const q = resolveSurfaceQueryParams();
    return q.method ?? 'atp';
  });

  const [state, setState] = useState<SurfaceHygieneState>(() => {
    const q = resolveSurfaceQueryParams();
    if (q.autostart) {
      return createInitialSurfaceHygieneState(
        q.industry ?? 'pharma',
        q.method ?? 'atp',
        q.scene ?? 1,
        q.scenario
      );
    }
    return createInitialSurfaceHygieneState(
      q.industry ?? 'pharma',
      q.method ?? 'atp',
      'setup',
      q.scenario
    );
  });

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<SurfaceHygieneEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const lastSwabAudioMsRef = useRef(0);

  const industry = SURFACE_INDUSTRIES[state.industryId];
  const scenario = SURFACE_SCENARIOS[state.scenarioId];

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
    void narrateCue('welcome_surface_hygiene', lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  useEffect(() => {
    if (state.scene === 2 || state.scene === 3) {
      markStepDone?.('swab-100cm2-template');
    }
    if (
      state.scene === 3 ||
      state.luminometerReadingDone ||
      state.cultureCountRecorded !== null
    ) {
      markStepDone?.('rodac-press-and-plate');
    }
    if (state.submitted) {
      markStepDone?.('calculate-cfu-per-cm2');
    }
  }, [
    markStepDone,
    state.scene,
    state.luminometerReadingDone,
    state.cultureCountRecorded,
    state.submitted,
  ]);

  // Accelerated 15-second ATP Luminometer countdown loop (~240ms per simulated second)
  useEffect(() => {
    if (!state.luminometerMeasuring || state.luminometerReadingDone) return;
    const timer = window.setInterval(() => {
      setState((prev) => {
        const res = tickLuminometerCountdown(prev, 1);
        if (res.finishedNow) {
          labAudio.playSuccessFanfare();
          showToast(
            'success',
            { ar: `اكتمل قياس ATP: ${res.next.measuredRlu} RLU`, en: `ATP Bioluminescence Complete: ${res.next.measuredRlu} RLU` }
          );
        } else {
          labAudio.playClockTick(1.1);
        }
        return res.next;
      });
    }, 220);
    return () => window.clearInterval(timer);
  }, [state.luminometerMeasuring, state.luminometerReadingDone, isAr, showToast]);

  // Browser history management for LabPad / Result Modal
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'surface_hygiene_overlay'),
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

  // Start Run from Pre-Bench Matrix Selector
  const handleStartMatrix = useCallback(() => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    const q = resolveSurfaceQueryParams();
    setState(startSurfaceMatrixRun(pendingIndustry, pendingMethod, q.scenario));
    showToast(
      'info',
      { ar: `بدأت جلسة ${SURFACE_INDUSTRIES[pendingIndustry].badge.ar} — ثبّت إطار 10×10 سم أولاً`, en: `Started ${SURFACE_INDUSTRIES[pendingIndustry].badge.en} run — seat the 10×10 cm template first` }
    );
    void narrateCue('sh_scene1_start', lang);
  }, [diagnostics, pendingIndustry, pendingMethod, lang, showToast]);

  // ============================================================================
  // SCENE 1 HANDLERS
  // ============================================================================

  const handlePlaceTemplate = useCallback(() => {
    setState((prev) => {
      const res = placeSurfaceTemplate(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'success',
          { ar: 'تم تثبيت إطار التحديد 10×10 سم (100 cm²) ✓ — اسحب المسحة من الغلاف', en: '10×10 cm (100 cm²) template seated flat ✓ — pull swab out of sleeve' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleUncapSwab = useCallback(() => {
    let needTemplate = false;
    setState((prev) => {
      const res = uncapSurfaceSwab(prev);
      if (res.changed) {
        labAudio.playSoftPop();
        showToast(
          'info',
          { ar: 'تم فتح المسحة المعقّمة — امسح أفقياً ↔ ثم عمودياً ↕ ثم قطرياً ↗↙ داخل الإطار', en: 'Sterile swab uncapped — scrub Horizontal ↔, Vertical ↕, then Diagonal ↗↙' }
        );
      } else if (res.reason === 'need_template') {
        needTemplate = true;
      }
      return res.next;
    });
    if (needTemplate) {
      logMistakeByCode?.('surface-no-template', {
        stepNumber: 1,
        severity: 'major',
        whatWentWrong: {
          ar: 'تم فتح المسحة ومحاولة المسح قبل تثبيت إطار التحديد 10×10 سم (100 cm²).',
          en: 'Swab was uncapped before seating the 10×10 cm (100 cm²) delimiting template.',
        },
        whyThisHappened: {
          ar: 'يفرض معيار ISO 18593 تحديد مساحة 100 cm² بإطار معقّم لحساب الحمل الميكروبي بدقة بوحدة CFU/100 cm².',
          en: 'ISO 18593 mandates delimiting an exact 100 cm² area so viable counts can be expressed accurately as CFU/100 cm².',
        },
        whatIsCorrect: {
          ar: 'ثبّت إطار 10×10 سم المعقّم على سطح الفولاذ المقاوم للصدأ أولاً ثم افتح المسحة.',
          en: 'Place the sterile 10×10 cm template squarely on the stainless surface before uncapping the swab.',
        },
      });
      if (shouldShowAlert) {
        labAudio.playFailureTone();
        showToast(
          'warning',
          { ar: 'مخالفة ISO 18593! يجب تثبيت إطار 10×10 سم لتحديد المساحة قبل المسح', en: 'ISO 18593 SOP Warning! Place the 10×10 cm delimiting template before swabbing' }
        );
      }
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handleSwabStroke = useCallback(
    (dx: number, dy: number) => {
      setState((prev) => {
        const res = recordSwabStroke(prev, dx, dy);
        if (res.progressed) {
          const now = Date.now();
          if (now - lastSwabAudioMsRef.current > 240) {
            lastSwabAudioMsRef.current = now;
            labAudio.playSwabRub();
          }
          if (res.phaseCompleted === 'horizontal') {
            labAudio.playSterileChime();
            showToast(
              'info',
              { ar: 'اكتمل المسار الأفقي (33%) ✓ — انتقل الآن للحركات العمودية ↕', en: 'Horizontal Pass 1 complete (33%) ✓ — switch to Vertical ↕ strokes' }
            );
          } else if (res.phaseCompleted === 'vertical') {
            labAudio.playSterileChime();
            showToast(
              'info',
              { ar: 'اكتمل المسار العمودي (66%) ✓ — أكمِل بحركات قطرية ↗↙ مع تدوير المسحة', en: 'Vertical Pass 2 complete (66%) ✓ — finish with Diagonal ↗↙ strokes' }
            );
          } else if (res.phaseCompleted === 'diagonal') {
            labAudio.playSuccessFanfare();
            showToast(
              'success',
              { ar: 'اكتمل المسح المتقاطع 100% وفق ISO 18593 ✓', en: 'ISO 18593 3-pass cross-hatch swabbing complete (100%) ✓' }
            );
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleOutsideTemplateViolation = useCallback(() => {
    setState((prev) => recordOutsideTemplateViolation(prev));
    logMistakeByCode?.('surface-outside-template', {
      stepNumber: 1,
      severity: 'minor',
      whatWentWrong: {
        ar: 'خرجت المسحة خارج حدود إطار التحديد المعايَر 10×10 سم.',
        en: 'Swab strokes strayed outside the calibrated 10×10 cm template boundary.',
      },
      whyThisHappened: {
        ar: 'مسح مساحة أكبر من 100 cm² يضخّم الحصيلة الميكروبية أو الـ RLU فوق القيمة الحقيقية للمساحة المعايرة.',
        en: 'Swabbing beyond the 100 cm² perimeter over-collects soil/flora and skews CFU/100 cm² and RLU upward.',
      },
      whatIsCorrect: {
        ar: 'حافظ على حركة المسحة (أفقياً وعمودياً وقطرياً) محصورة تماماً داخل إطار 10×10 سم.',
        en: 'Confine horizontal, vertical, and diagonal swab strokes strictly within the 10×10 cm template.',
      },
    });
    if (shouldShowAlert) {
      labAudio.playBeep(360, 0.1);
      showToast(
        'warning',
        { ar: 'تحذير! خرجت المسحة خارج حدود 10×10 سم (تجاوز المساحة المعايرة)', en: 'Area overflow warning! Keep swab strictly inside the 10×10 cm template frame' }
      );
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToAssayScene(prev));
    void narrateCue(state.method === 'atp' ? 'sh_scene2_atp' : 'sh_scene2_culture', lang);
  }, [state.method, lang]);

  // ============================================================================
  // SCENE 2A (ATP) HANDLERS
  // ============================================================================

  const handleReinsertAtpSwab = useCallback(() => {
    setState((prev) => {
      const res = reinsertAtpSwab(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'info',
          { ar: 'أُعيدت المسحة إلى الأنبوب ✓ — اثنِ الصمام العنبري جانبياً لكسره', en: 'Swab reinserted ✓ — swipe/bend the amber Snap-Valve sideways to break' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleSnapAtpValve = useCallback(() => {
    setState((prev) => {
      const res = snapAtpValve(prev);
      if (res.changed) {
        labAudio.playScissorSnip();
        showToast(
          'success',
          { ar: 'انكسر صمام Snap-Valve ✓ — اضغط باستمرار على البصلة لعصر كاشف لوسيفيرين', en: 'Snap-Valve clicked open ✓ — press & hold bulb to dispense Luciferin reagent' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleSqueezeAtpBulb = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = squeezeAtpBulb(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playLiquidDrop();
          showToast(
            'success',
            { ar: 'نزل الكاشف إلى رأس المسحة ✓ — أمسِك الأنبوب ورجّه يميناً ويساراً (5 ثوانٍ)', en: 'Reagent flushed onto swab tip ✓ — grab & shake tube side-to-side (5 s)' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleShakeAtpTube = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = shakeAtpTube(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'تم التفاعل (100%) ✓ — افتح غطاء جهاز ATP Luminometer وأدخل الأنبوب', en: 'Reaction mixed (100%) ✓ — swipe open Luminometer lid & insert tube' }
          );
        } else if (res.next.atpShakePct > prev.atpShakePct) {
          labAudio.playLiquidDrop();
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleSetLuminometerLid = useCallback(
    (open: boolean) => {
      setState((prev) => {
        const res = setLuminometerLidOpen(prev, open);
        if (res.changed) {
          labAudio.playCapTwist();
          if (res.startedCountdown) {
            showToast(
              'info',
              { ar: 'تم إغلاق الحجرة — بدء العد التنازلي 15 ثانية لقياس RLU...', en: 'Chamber sealed — 15-second bioluminescence RLU read started...' }
            );
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleInsertInLuminometer = useCallback(() => {
    let reason: string | undefined;
    setState((prev) => {
      const res = insertTubeInLuminometer(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'success',
          { ar: 'أُدخل الأنبوب داخل الحجرة ✓ — اسحب الغطاء للأسفل لإغلاقه وبدء القياس', en: 'Tube seated in chamber ✓ — swipe lid shut to start 15 s measurement' }
        );
      } else {
        reason = res.reason;
      }
      return res.next;
    });
    if (reason === 'not_mixed') {
      logMistakeByCode?.('surface-atp-not-mixed', {
        stepNumber: 2,
        severity: 'major',
        whatWentWrong: {
          ar: 'أُدخل أنبوب ATP إلى جهاز Luminometer قبل كسر صمام Snap-Valve وعصر الكاشف والرجّ 5 ثوانٍ.',
          en: 'ATP swab was inserted into the Luminometer before breaking Snap-Valve, flushing reagent, and shaking 5 s.',
        },
        whyThisHappened: {
          ar: 'بدون تفاعل كاشف لوسيفيرين–لوسيفيريز مع الـ ATP المحرَّر عبر الرجّ، تصبح قراءة RLU منخفضة كاذباً.',
          en: 'Without Luciferin-Luciferase enzymatic mixing, bioluminescence fails to reach peak emission, causing false-low RLU.',
        },
        whatIsCorrect: {
          ar: 'اكسر صمام Snap-Valve ثم اعصر البصلة ورجّ الأنبوب 5 ثوانٍ قبل إدخاله في الجهاز.',
          en: 'Snap the valve, squeeze the bulb to flush reagent, and shake for 5 s before chamber insertion.',
        },
      });
      if (shouldShowAlert) {
        labAudio.playFailureTone();
        showToast(
          'warning',
          { ar: 'أكمِل كسر الصمام وعصر الكاشف والرجّ قبل إدخال المسحة في الجهاز!', en: 'Snap the valve, dispense reagent, and shake for 5 s before inserting!' }
        );
      }
    } else if (reason === 'lid_closed') {
      logMistakeByCode?.('surface-atp-lid-closed', {
        stepNumber: 2,
        severity: 'minor',
        whatWentWrong: {
          ar: 'تمت محاولة إدخال أنبوب ATP بينما غطاء حجرة Luminometer ما زال مغلقاً.',
          en: 'ATP tube insertion was attempted while the Luminometer chamber lid remained closed.',
        },
        whyThisHappened: {
          ar: 'يجب فتح الحجرة المعتمة وإغلاقها بعد إدخال الأنبوب لحجب الضوء الخارجي أثناء عدّ الفوتونات.',
          en: 'Opening and sealing the light-tight chamber protects the photomultiplier from ambient light interference.',
        },
        whatIsCorrect: {
          ar: 'افتح غطاء جهاز ATP Luminometer أولاً، أدخل الأنبوب، ثم أغلقه لبدء عدّ 15 ثانية.',
          en: 'Swipe open the Luminometer flip-top lid first, insert the swab, then close it to start the 15 s read.',
        },
      });
      if (shouldShowAlert) {
        labAudio.playBeep(440, 0.08);
        showToast(
          'warning',
          { ar: 'افتح غطاء جهاز ATP Luminometer أولاً قبل إدخال الأنبوب!', en: 'Swipe open the Luminometer flip-top lid first!' }
        );
      }
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  // ============================================================================
  // SCENE 2B (CULTURE) HANDLERS
  // ============================================================================

  const handleInsertSwabNeutralizer = useCallback(() => {
    setState((prev) => {
      const res = insertSwabInNeutralizer(prev);
      if (res.changed) {
        labAudio.playSoftPop();
        showToast(
          'success',
          { ar: 'كُسر طرف المسحة داخل 10 mL من مرق التعادل ✓ — رجّ الأنبوب يميناً ويساراً', en: 'Swab tip released into 10 mL neutralizer ✓ — grab & shake tube side-to-side' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleShakeNeutralizer = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = shakeNeutralizerTube(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'تم فصل الميكروبات ومعادلة بقايا المطهر (100%) ✓ — ركّب قمعاً على الماصة', en: 'Microbes eluted & sanitizers neutralized (100%) ✓ — mount a sterile pipette tip' }
          );
        } else if (res.next.neutralizerShakePct > prev.neutralizerShakePct) {
          labAudio.playLiquidDrop();
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleCultureAttachTip = useCallback(() => {
    setState((prev) => {
      const res = attachCultureTip(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'info',
          { ar: 'تم تركيب قمع معقّم ✓ — اسحب 1.0 mL من أنبوب مرق التعادل', en: 'Sterile tip attached ✓ — aspirate 1.0 mL from neutralized broth tube' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCultureAspirate = useCallback(() => {
    let needMix = false;
    setState((prev) => {
      const res = aspirateNeutralizedBroth(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          { ar: 'تم سحب 1.0 mL ✓ — فرّغ العينة فوق طبق الآغار', en: 'Aspirated 1.0 mL ✓ — dispense onto the agar plate' }
        );
      } else if (res.reason === 'need_neutralizer_mix') {
        needMix = true;
      }
      return res.next;
    });
    if (needMix) {
      logMistakeByCode?.('insufficient-neutralizer-shake', { stepNumber: 2 });
      if (shouldShowAlert) {
        labAudio.playFailureTone();
        showToast(
          'warning',
          { ar: 'رجّ أنبوب مرق التعادل أولاً لفصل الخلايا ومعادلة بقايا المطهر!', en: 'Shake the 10 mL neutralizer tube to 100% before aspirating!' }
        );
      }
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handleCultureDispense = useCallback(() => {
    setState((prev) => {
      const res = dispenseOntoAgarPlate(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: 'تم توزيع 1.0 mL على الطبق ✓ — تخلّص من القمع المستعمل في سلة الأقماع', en: 'Dispensed 1.0 mL onto agar ✓ — eject used tip into the Eject Bin' }
        );
      }
      return res.next;
    });
  }, [showToast]);

  const handleCultureEjectTip = useCallback(() => {
    setState((prev) => {
      const res = ejectCultureTip(prev);
      if (res.changed) {
        labAudio.playTipEject();
        showToast(
          'info',
          { ar: 'تم طرد القمع المستعمل ✓ — استخدم ناشر L المعقّم للنشر الدائري', en: 'Used tip ejected ✓ — grab the Sterile L-Spreader to sweep in circles' }
        );
      }
      return res.next;
    });
  }, [showToast]);

  const handleCultureSpread = useCallback(
    (deltaPct: number) => {
      let needEject = false;
      setState((prev) => {
        const res = spreadCulturePlate(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'اكتمل النشر المتجانس (100%) ✓ — اسحب الطبق إلى حاضنة 30 °C', en: 'Uniform spread complete (100%) ✓ — drag plate into 30 °C Incubator' }
          );
        } else if (res.reason === 'eject_tip_first') {
          needEject = true;
        }
        return res.next;
      });
      if (needEject) {
        logMistakeByCode?.('reused-contaminated-tip', {
          stepNumber: 2,
          severity: 'minor',
          whatWentWrong: {
            ar: 'بدأت عملية النشر بالناشر قبل التخلص من طرف الماصة المستعمل في السلة.',
            en: 'Plate spreading was attempted before ejecting the used pipette tip into the waste bin.',
          },
          whyThisHappened: {
            ar: 'إبقاء الأطراف الملوّثة على الماصة يعرض سطح الطاولة والأدوات للتلوث المتقاطع.',
            en: 'Leaving used tips mounted increases cross-contamination risk on the sterile bench.',
          },
          whatIsCorrect: {
            ar: 'اطرد الطرف المستعمل في حاوية المخلفات أولاً ثم افرد العينة بناشر L المعقم.',
            en: 'Eject the used pipette tip into the bin first, then spread the inoculum with the sterile L-spreader.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            { ar: 'تخلّص من قمع الماصة المستعمل في السلة قبل النشر!', en: 'Eject the used pipette tip into the Eject Bin before spreading!' }
          );
        }
      }
    },
    [logMistakeByCode, shouldShowAlert, showToast]
  );

  const handleCultureIncubate = useCallback(() => {
    setState((prev) => {
      const res = incubateCulturePlate(prev);
      if (res.changed) {
        labAudio.playSuccessFanfare();
        showToast(
          'success',
          { ar: 'اكتمل التحضين عند 30 °C (48–72 ساعة) ✓ — انقر على الطبق لعدّ المستعمرات', en: 'Incubation complete at 30 °C (48–72 h) ✓ — tap plate to count colonies' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleToggleColony = useCallback((colonyId: string) => {
    labAudio.playClick();
    setState((prev) => toggleCountedColony(prev, colonyId));
  }, []);

  const handleConfirmColonyCount = useCallback(
    (count: number) => {
      labAudio.playSterileChime();
      setState((prev) => confirmVisualColonyCount(prev, count));
      showToast(
        'success',
        { ar: `تم تسجيل العدّ البصري: N = ${count} مستعمرة ✓`, en: `Visual colony count saved: N = ${count} CFU ✓` }
      );
    },
    [isAr, showToast]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToVerdictScene(prev));
    void narrateCue('sh_scene3_verdict', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 SUBMISSION & COMPENDIAL DEBRIEF MODAL
  // ============================================================================

  const handleSubmitVerdict = useCallback(() => {
    const ev = evaluateSurfaceHygieneRun(state);
    if (!ev.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setEvaluation(ev);
    setState((prev) => ({ ...prev, submitted: true }));
    pushOverlayHistory();
    setResultModalOpen(true);

    if (ev.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_surface_hygiene_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_surface_hygiene_fail', lang);
    }
    onCompleted(ev.score, ev.passed);
  }, [state, logMistakeByCode, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewScenario = useCallback(() => {
    closeOverlayCleanly(() => {
      diagnostics?.resetDiagnostics();
      setResultModalOpen(false);
      setEvaluation(null);
      setState(
        createInitialSurfaceHygieneState(state.industryId, state.method, 'setup', null)
      );
    });
  }, [closeOverlayCleanly, diagnostics, state.industryId, state.method]);

  const verdictLabel = (v: SurfaceVerdictChoice | null): string => {
    if (v === 'pass') return isAr ? 'إفراج عن الخط (PASS)' : 'Release Line (PASS)';
    if (v === 'caution') return isAr ? 'تحذير — إعادة فحص (CAUTION)' : 'Caution — Re-Test';
    if (v === 'fail') return isAr ? 'إيقاف الخط وإعادة CIP (FAIL)' : 'Hold & Re-Clean (FAIL)';
    return '—';
  };

  const comparisonRows: StudioComparisonRow[] = evaluation
    ? [
        {
          id: 'industry',
          parameter: isAr ? 'القطاع والسطح' : 'Industry & Surface',
          yours: `${industry.badge[lang]} (${industry.alloyGrade})`,
          target: industry.standardRef,
          inSpec: true,
          monoValues: false,
        },
        ...(state.method === 'atp'
          ? [
              {
                id: 'atp-rlu',
                parameter: isAr ? 'قراءة ATP Luminometer' : 'ATP Luminometer Readout',
                yours: `${evaluation.measuredRlu} RLU`,
                target: industry.atpLimits.label.en,
                inSpec: true,
                monoValues: true,
              },
            ]
          : [
              {
                id: 'iso-cfu',
                parameter: isAr ? 'حساب ISO 18593 (CFU / 100 cm²)' : 'ISO 18593 (CFU / 100 cm²)',
                yours:
                  state.selectedCfuChoice !== null
                    ? `${state.selectedCfuChoice} CFU / 100 cm²`
                    : '—',
                target: `${evaluation.expectedCfuPer100Cm2} CFU / 100 cm² (${evaluation.expectedCfuPerCm2} CFU/cm²)`,
                inSpec: evaluation.cfuCalculationCorrect,
                monoValues: true,
              },
            ]),
        {
          id: 'capa-verdict',
          parameter: isAr ? 'قرار خط الإنتاج (CAPA)' : 'Line Release Verdict (CAPA)',
          yours: verdictLabel(state.selectedVerdict),
          target: verdictLabel(evaluation.expectedVerdict),
          inSpec: evaluation.verdictCorrect,
          monoValues: false,
        },
      ]
    : [];

  const diagnosisItems: StudioDiagnosisItem[] = evaluation
    ? [
        {
          id: 'root-cause',
          severity: evaluation.passed ? 'success' : 'warning',
          title: isAr ? 'تحليل حالة السطح' : 'Surface Condition Finding',
          body: scenario.rootCauseNote[lang],
        },
        {
          id: 'compendial-compare',
          severity: 'success',
          title: isAr ? 'المقارنة الدستورية: ATP مقابل الزرع' : 'Compendial Note: Rapid ATP vs. Viable Culture',
          body: isAr
            ? 'يوفر فحص ATP نتيجة فورية خلال 15 ثانية لكشف البقايا العضوية والميكروبية قبل تشغيل الخط، بينما يوثّق الزرع الميكروبي (ISO 18593) الأحياء الدقيقة الحية بوحدة CFU/100 cm² مع ضرورة مرق التعادل (D/E أو Letheen) لإبطال بقايا المطهرات.'
            : 'Rapid ATP delivers 15-second pre-op verification of total organic + microbial soil, while ISO 18593 culture quantifies viable CFU/100 cm² using D/E or Letheen neutralizer to prevent sanitizer-carryover false negatives.',
        },
        ...evaluation.penalties.map((p) => ({
          id: p.code,
          severity: 'error' as const,
          title: isAr ? 'خصم بروتوكول' : 'Protocol Deduction',
          body: `${p.label[lang]} (−${p.points})`,
        })),
      ]
    : [];

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || resultModalOpen || labPadOpen || state.submitted) return null;

    if (state.scene === 'setup') {
      return {
        stepKey: 'sh-setup-start',
        fromSelector: '[data-testid="surface-start-run-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.scene === 1) {
      if (!state.templatePlaced) {
        return {
          stepKey: 'sh-s1-template',
          fromSelector: '[data-testid="draggable-template"]',
          toSelector: '[data-testid="surface-scene1-svg"]',
          actionType: 'drag',
          label: isAr ? 'ضع القالب هنا' : 'Place template',
        };
      }
      if (state.swabCoveragePct < 100) {
        return {
          stepKey: 'sh-s1-swab',
          fromSelector: '[data-testid="draggable-swab"]',
          toSelector: '[data-testid="seated-template"]',
          actionType: 'drag',
          label: isAr ? 'امسح هنا' : 'Swab here',
        };
      }
      return {
        stepKey: 'sh-s1-next',
        fromSelector: '[data-testid="sh-advance-scene2-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.scene === 2) {
      if (state.method === 'atp') {
        if (!state.atpSwabReinserted) {
          return {
            stepKey: 'sh-s2a-insert-swab',
            fromSelector: '[data-testid="atp-used-swab"]',
            toSelector: '[data-testid="atp-reaction-tube"]',
            actionType: 'drag',
            label: isAr ? 'أعد المسحة' : 'Reinsert swab',
          };
        }
        if (!state.atpValveSnapped || !state.atpReagentDispensed) {
          return {
            stepKey: 'sh-s2a-snap',
            fromSelector: '[data-testid="atp-snap-bulb"]',
            actionType: 'tap',
            label: isAr ? 'اكسر الصمام' : 'Snap & squeeze',
          };
        }
        if (!state.atpMixed) {
          return {
            stepKey: 'sh-s2a-shake',
            fromSelector: '[data-testid="atp-reaction-tube"]',
            actionType: 'tap',
            label: isAr ? 'رجّ الأنبوب' : 'Shake tube',
          };
        }
        if (!state.luminometerLidOpen) {
          return {
            stepKey: 'sh-s2a-lid',
            fromSelector: '[data-testid="atp-luminometer-lid"]',
            actionType: 'tap',
            label: isAr ? 'افتح الغطاء' : 'Open lid',
          };
        }
        if (!state.luminometerTubeInserted) {
          return {
            stepKey: 'sh-s2a-load-tube',
            fromSelector: '[data-testid="atp-reaction-tube"]',
            toSelector: '[data-testid="atp-lcd-rlu"]',
            actionType: 'drag',
            label: isAr ? 'أدخل الأنبوب' : 'Insert tube',
          };
        }
        if (!state.luminometerReadingDone) {
          return {
            stepKey: 'sh-s2a-read',
            fromSelector: '[data-testid="atp-lcd-rlu"]',
            actionType: 'tap',
            label: isAr ? 'اقرأ النتيجة' : 'Read RLU',
          };
        }
        return {
          stepKey: 'sh-s2a-next',
          fromSelector: '[data-testid="sh-advance-scene3-btn"]',
          actionType: 'tap',
          label: isAr ? 'اضغط هنا' : 'Tap here',
        };
      }

      if (!state.swabInNeutralizer) {
        return {
          stepKey: 'sh-s2b-swab',
          fromSelector: '[data-testid="culture-used-swab"]',
          toSelector: '[data-testid="culture-neutralizer-tube"]',
          actionType: 'drag',
          label: isAr ? 'أفلت هنا' : 'Drop here',
        };
      }
      if (!state.neutralizerMixed) {
        return {
          stepKey: 'sh-s2b-mix',
          fromSelector: '[data-testid="culture-neutralizer-tube"]',
          actionType: 'tap',
          label: isAr ? 'رجّ الأنبوب' : 'Mix tube',
        };
      }
      if (!state.culturePlateInoculated) {
        if (!state.cultureTipAttached) {
          return {
            stepKey: 'sh-s2b-tip',
            fromSelector: '[data-testid="culture-pipette"]',
            toSelector: '[data-testid="culture-tip-rack"]',
            actionType: 'drag',
            label: isAr ? 'ركّب هنا' : 'Attach tip',
          };
        }
        if (state.culturePipetteVolumeMl < 1) {
          return {
            stepKey: 'sh-s2b-asp',
            fromSelector: '[data-testid="culture-pipette"]',
            toSelector: '[data-testid="culture-neutralizer-tube"]',
            actionType: 'drag',
            label: isAr ? 'اسحب هنا' : 'Aspirate here',
          };
        }
        return {
          stepKey: 'sh-s2b-disp',
          fromSelector: '[data-testid="culture-pipette"]',
          toSelector: '[data-testid="culture-agar-plate"]',
          actionType: 'drag',
          label: isAr ? 'اسكب هنا' : 'Dispense here',
        };
      }
      if (!state.cultureTipEjected) {
        return {
          stepKey: 'sh-s2b-eject',
          fromSelector: '[data-testid="culture-pipette"]',
          toSelector: '[data-testid="culture-eject-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص هنا' : 'Eject here',
        };
      }
      if (!state.culturePlateSpread) {
        return {
          stepKey: 'sh-s2b-spread',
          fromSelector: '[data-testid="culture-spreader"]',
          toSelector: '[data-testid="culture-agar-plate"]',
          actionType: 'drag',
          label: isAr ? 'انشر هنا' : 'Spread here',
        };
      }
      if (!state.culturePlateIncubated) {
        return {
          stepKey: 'sh-s2b-inc',
          fromSelector: '[data-testid="culture-agar-plate"]',
          toSelector: '[data-testid="culture-incubator"]',
          actionType: 'drag',
          label: isAr ? 'أفلت هنا' : 'Drop here',
        };
      }
      if (state.cultureCountRecorded === null) {
        return {
          stepKey: 'sh-s2b-count',
          fromSelector: '[data-testid="culture-agar-plate"]',
          actionType: 'tap',
          label: isAr ? 'عدّ المستعمرات' : 'Count CFU',
        };
      }
      return {
        stepKey: 'sh-s2b-next',
        fromSelector: '[data-testid="sh-advance-scene3-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.selectedVerdict === null) {
      return {
        stepKey: 'sh-s3-verdict',
        fromSelector: '[data-testid="verdict-btn-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'sh-s3-submit',
      fromSelector: '[data-testid="surface-submit-verdict-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [
    isExamMode,
    resultModalOpen,
    labPadOpen,
    isAr,
    state.submitted,
    state.scene,
    state.method,
    state.templatePlaced,
    state.swabCoveragePct,
    state.atpSwabReinserted,
    state.atpValveSnapped,
    state.atpReagentDispensed,
    state.atpMixed,
    state.luminometerLidOpen,
    state.luminometerTubeInserted,
    state.luminometerReadingDone,
    state.swabInNeutralizer,
    state.neutralizerMixed,
    state.culturePlateInoculated,
    state.cultureTipAttached,
    state.culturePipetteVolumeMl,
    state.cultureTipEjected,
    state.culturePlateSpread,
    state.culturePlateIncubated,
    state.cultureCountRecorded,
    state.selectedVerdict,
  ]);

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-slate-50 overflow-hidden">
      {/* Unified Studio Top Bar */}
      <StudioTopBar
        backLabel={isAr ? 'الكتالوج' : 'Catalog'}
        onBack={onExit}
        onReset={() => {
          labAudio.playClick();
          diagnostics?.resetDiagnostics();
          setEvaluation(null);
          setResultModalOpen(false);
          setState(
            createInitialSurfaceHygieneState(state.industryId, state.method, 'setup', null)
          );
        }}
        goalText={
          state.scene === 'setup'
            ? isAr
              ? 'مسح نظافة الأسطح (ISO 18593 & ATP)'
              : 'Surface Hygiene Swabbing (ISO 18593 & ATP)'
            : `${industry.badge[lang]} · ${
                state.method === 'atp' ? 'ATP (RLU)' : 'ISO 18593 (CFU)'
              }`
        }
        goalIcon={
          state.method === 'atp' ? (
            <Zap className="w-4 h-4 text-amber-400" />
          ) : (
            <FlaskConical className="w-4 h-4 text-teal-400" />
          )
        }
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              pushOverlayHistory();
              setLabPadOpen(true);
            }}
            data-tour="sh-labpad"
            data-testid="sh-labpad-btn"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-sky-600" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* 3-Step Workflow Strip (Visible during active scenes 1–3) */}
      {state.scene !== 'setup' && (
        <div className="shrink-0 px-3 sm:px-4 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-center gap-2 sm:gap-4 text-[11px] sm:text-xs font-extrabold">
          {[
            {
              step: 1 as const,
              label: isAr ? '١. إطار 10×10 سم والمسح' : '1. 10×10 cm Swab',
            },
            {
              step: 2 as const,
              label:
                state.method === 'atp'
                  ? isAr
                    ? '٢. صمام ATP و Luminometer'
                    : '2. ATP & Luminometer'
                  : isAr
                  ? '٢. التعادل والزرع والعدّ'
                  : '2. Neutralize & Count',
            },
            {
              step: 3 as const,
              label: isAr ? '٣. الحساب وقرار CAPA' : '3. Limits & CAPA',
            },
          ].map((item) => {
            const active = state.scene === item.step;
            const completed = typeof state.scene === 'number' && state.scene > item.step;
            return (
              <div
                key={item.step}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                  active
                    ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                    : completed
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-500 border-slate-200'
                }`}
              >
                {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Toast Notification Overlay */}
      {toast && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl shadow-lg border text-xs sm:text-sm font-extrabold max-w-[92vw] text-center pointer-events-none transition-all"
          style={{
            backgroundColor:
              toast.tone === 'success'
                ? '#ecfdf5'
                : toast.tone === 'warning'
                ? '#fffbeb'
                : toast.tone === 'error'
                ? '#fff1f2'
                : '#f0f9ff',
            borderColor:
              toast.tone === 'success'
                ? '#6ee7b7'
                : toast.tone === 'warning'
                ? '#fcd34d'
                : toast.tone === 'error'
                ? '#fda4af'
                : '#7dd3fc',
            color:
              toast.tone === 'success'
                ? '#065f46'
                : toast.tone === 'warning'
                ? '#92400e'
                : toast.tone === 'error'
                ? '#9f1239'
                : '#0c4a6e',
          }}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* ================= PRE-BENCH MATRIX SELECTOR (INDUSTRY × ASSAY METHOD) ================= */}
      {state.scene === 'setup' && (
        <div
          className="flex-1 min-h-0 overflow-y-auto pb-8 px-3 sm:px-6 py-4 sm:py-6"
          data-testid="surface-matrix-selector"
        >
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sky-700 text-xs font-extrabold mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>ISO 18593 · GMP Annex 1 · HACCP Pre-Op Verification</span>
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900">
                {isAr
                  ? 'اختر قطاع الإنتاج وطريقة التحقق من نظافة الأسطح'
                  : 'Select Production Industry & Surface Hygiene Assay Method'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {isAr
                  ? 'حدّد خط الإنتاج (دوائي GMP أو أغذية وألبان HACCP) ثم اختر بين التوهّج الحيوي الفوري (ATP / 15 ثانية) أو الزرع الميكروبي الكمي (ISO 18593 / CFU).'
                  : 'Configure the production surface (Pharmaceutical GMP 316L or Food/Dairy HACCP 304) and choose Instant ATP Bioluminescence (15 s / RLU) or ISO 18593 Microbiological Culture (CFU / 100 cm²).'}
              </p>
            </div>

            {/* Step 1: Industry Selector */}
            <div className="space-y-2.5">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-700 uppercase tracking-wide">
                {isAr ? '١. قطاع خط الإنتاج والحدود المعتمدة' : '1. Production Line Industry & Acceptance Limits'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['pharma', 'food'] as const).map((indId) => {
                  const spec = SURFACE_INDUSTRIES[indId];
                  const active = pendingIndustry === indId;
                  const Icon = indId === 'pharma' ? Building2 : Factory;
                  return (
                    <button
                      key={indId}
                      type="button"
                      onClick={() => {
                        labAudio.playClick();
                        setPendingIndustry(indId);
                      }}
                      data-testid={`select-industry-${indId}`}
                      className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer space-y-2 ${
                        active
                          ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                              active ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-extrabold text-sm text-slate-900">
                              {spec.title[lang]}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500" dir="ltr">
                              {spec.alloyGrade} · {spec.agarMedium}
                            </div>
                          </div>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-600">{spec.subtitle[lang]}</p>
                      <div className="pt-1 border-t border-slate-200/70 space-y-1 text-[11px] font-bold">
                        <div className="text-amber-800" dir="ltr">
                          ATP: {spec.atpLimits.label.en}
                        </div>
                        <div className="text-teal-800" dir="ltr">
                          ISO 18593: {spec.cultureLimits.label.en}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Assay Method Selector */}
            <div className="space-y-2.5">
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-700 uppercase tracking-wide">
                {isAr ? '٢. طريقة التحليل المخبري' : '2. Surface Verification Assay Method'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'atp' as const,
                    icon: Zap,
                    title: isAr
                      ? 'التوهّج الحيوي الفوري — ATP (15 ثانية / RLU)'
                      : 'Instant ATP Bioluminescence (15 s / RLU)',
                    desc: isAr
                      ? 'صمام Snap-Valve بكاشف Luciferin–Luciferase، رجّ 5 ثوانٍ، وقياس رقمي فوري في جهاز Luminometer قبل تشغيل الخط.'
                      : 'Snap-Valve Luciferin–Luciferase reagent activation, 5 s kinetic shake, and 15 s handheld digital Luminometer RLU readout.',
                    tag: '15 sec · RLU',
                  },
                  {
                    id: 'culture' as const,
                    icon: FlaskConical,
                    title: isAr
                      ? 'الزرع الميكروبي القياسي — ISO 18593 (CFU / 100 cm²)'
                      : 'ISO 18593 Microbiological Culture (CFU / 100 cm²)',
                    desc: isAr
                      ? 'تفريغ في \u206610 mL\u2069 مرق تعادل (\u2066D/E / Letheen\u2069)، زرع \u20661.0 mL\u2069 بالناشر المعقّم، تحضين \u206630 °C\u2069، وعدّ المستعمرات بالحقل المظلم.'
                      : '10 mL D/E / Letheen sanitizer neutralization, 1.0 mL spread plate on TSA/PCA, 30 °C incubation, and Dark-Field Colony Counter.',
                    tag: '48–72 h · CFU/100 cm²',
                  },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = pendingMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        labAudio.playClick();
                        setPendingMethod(m.id);
                      }}
                      data-testid={`select-method-${m.id}`}
                      className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer space-y-2 ${
                        active
                          ? 'bg-teal-50 border-teal-600 ring-2 ring-teal-200 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-teal-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                              active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="font-extrabold text-sm text-slate-900">
                            {m.title}
                          </span>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{m.desc}</p>
                      <span
                        className="inline-block px-2 py-0.5 rounded-md bg-slate-900 text-teal-300 text-[11px] font-mono font-bold"
                        dir="ltr"
                      >
                        {m.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Launch Button */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleStartMatrix}
                data-testid="surface-start-run-btn"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm sm:text-base font-extrabold shadow-md transition-colors cursor-pointer"
              >
                <span>
                  {isAr ? 'ابدأ المسح الميداني للسطح' : 'Launch Surface Swabbing Bench'}
                </span>
                <ForwardIcon className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1: 10×10 CM TEMPLATE & CROSS-HATCH SWABBING ================= */}
      {state.scene === 1 && (
        <SurfaceHygieneScene1Swab
          state={state}
          onPlaceTemplate={handlePlaceTemplate}
          onUncapSwab={handleUncapSwab}
          onSwabStroke={handleSwabStroke}
          onOutsideTemplateViolation={handleOutsideTemplateViolation}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2A: ATP BIOLUMINESCENCE ================= */}
      {state.scene === 2 && state.method === 'atp' && (
        <SurfaceHygieneScene2Atp
          state={state}
          onReinsertSwab={handleReinsertAtpSwab}
          onSnapValve={handleSnapAtpValve}
          onSqueezeBulb={handleSqueezeAtpBulb}
          onShakeTube={handleShakeAtpTube}
          onSetLidOpen={handleSetLuminometerLid}
          onInsertInLuminometer={handleInsertInLuminometer}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 2B: ISO 18593 MICROBIOLOGICAL CULTURE ================= */}
      {state.scene === 2 && state.method === 'culture' && (
        <SurfaceHygieneScene2Culture
          state={state}
          onInsertSwabInNeutralizer={handleInsertSwabNeutralizer}
          onShakeNeutralizer={handleShakeNeutralizer}
          onAttachTip={handleCultureAttachTip}
          onAspirateBroth={handleCultureAspirate}
          onDispenseOnPlate={handleCultureDispense}
          onEjectTip={handleCultureEjectTip}
          onSpreadPlate={handleCultureSpread}
          onIncubatePlate={handleCultureIncubate}
          onToggleColony={handleToggleColony}
          onConfirmColonyCount={handleConfirmColonyCount}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3: CALCULATION, LIMITS & CAPA VERDICT ================= */}
      {state.scene === 3 && (
        <SurfaceHygieneScene3Verdict
          state={state}
          onSelectCfuChoice={(val) => {
            labAudio.playClick();
            setState((prev) => selectCalculatedCfuChoice(prev, val));
          }}
          onSelectVerdict={(v) => {
            labAudio.playClick();
            setState((prev) => selectSurfaceVerdict(prev, v));
          }}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      {/* LabPad Reference Modal */}
      <SurfaceHygieneLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        state={state}
      />

      {/* Compendial Result & CAPA Debrief Modal */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="surface-hygiene-swabbing"
          passed={evaluation.passed}
          accuracyScore={evaluation.score}
          xpBadge={evaluation.passed ? `+${SURFACE_HYGIENE_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير نظافة الأسطح معتمد'
                : 'Surface Hygiene Verified'
              : isAr
              ? 'يتطلب مراجعة CAPA'
              : 'Hygiene Review Required'
          }
          subtitle={`${industry.badge[lang]} · ${
            state.method === 'atp' ? 'ATP Bioluminescence' : 'ISO 18593 Culture'
          }`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'ISO 18593 / EU GMP Annex 1 / HACCP',
            standardTitle: {
              ar: 'أخذ العينات السطحية بمسحات التحديد (100 cm²) والتوهّج الحيوي ATP',
              en: 'Horizontal Surface Sampling (100 cm²) & Rapid ATP Bioluminescence',
            },
            summary: {
              ar: 'يحدد معيار ISO 18593 أخذ العينات بمسح ثلاثي الاتجاهات داخل إطار 10×10 سم وتعادل بقايا المطهرات بمرق D/E أو Letheen قبل الزرع، بينما يوفر ATP فحصاً فورياً خلال 15 ثانية قبل تشغيل الخط.',
              en: 'ISO 18593 defines 3-pass cross-hatch swabbing inside a 10×10 cm template with D/E or Letheen neutralizer elution prior to culture, while ATP provides 15-second pre-op sanitation verification.',
            },
            whyWeTest: {
              ar: 'منع التلوث المتقاطع والأغشية الحيوية على أسطح الفولاذ المقاوم للصدأ 316L/304 قبل الإفراج عن خط الإنتاج الدوائي أو الغذائي.',
              en: 'Prevents microbial cross-contamination and biofilm buildup on 316L/304 stainless-steel product-contact surfaces prior to line release.',
            },
            industries: {
              ar: 'التصنيع الدوائي (GMP)، الألبان والأغذية (HACCP)، وتعبئة المشروبات المعقّمة.',
              en: 'Pharmaceutical GMP Manufacturing, Food & Dairy HACCP, and Aseptic Bottling Lines.',
            },
          }}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={handleRetryNewScenario}
          onBack={() => {
            setResultModalOpen(false);
            onExit();
          }}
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
        testId="surface-ghost-cue"
      />
    </div>
  );
}

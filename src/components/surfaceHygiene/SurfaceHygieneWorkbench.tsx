import React, { useCallback, useEffect, useRef, useState } from 'react';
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

export interface SurfaceHygieneWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

interface ToastState {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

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

  const showToast = useCallback((tone: ToastState['tone'], text: string) => {
    setToast({ id: Date.now(), tone, text });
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
            isAr
              ? `اكتمل قياس ATP: ${res.next.measuredRlu} RLU`
              : `ATP Bioluminescence Complete: ${res.next.measuredRlu} RLU`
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
    const q = resolveSurfaceQueryParams();
    setState(startSurfaceMatrixRun(pendingIndustry, pendingMethod, q.scenario));
    showToast(
      'info',
      isAr
        ? `بدأت جلسة ${SURFACE_INDUSTRIES[pendingIndustry].badge.ar} — ثبّت إطار 10×10 سم أولاً`
        : `Started ${SURFACE_INDUSTRIES[pendingIndustry].badge.en} run — seat the 10×10 cm template first`
    );
    void narrateCue('sh_scene1_start', lang);
  }, [pendingIndustry, pendingMethod, isAr, lang, showToast]);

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
          isAr
            ? 'تم تثبيت إطار التحديد 10×10 سم (100 cm²) ✓ — اسحب المسحة من الغلاف'
            : '10×10 cm (100 cm²) template seated flat ✓ — pull swab out of sleeve'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleUncapSwab = useCallback(() => {
    setState((prev) => {
      const res = uncapSurfaceSwab(prev);
      if (res.changed) {
        labAudio.playSoftPop();
        showToast(
          'info',
          isAr
            ? 'تم فتح المسحة المعقّمة — امسح أفقياً ↔ ثم عمودياً ↕ ثم قطرياً ↗↙ داخل الإطار'
            : 'Sterile swab uncapped — scrub Horizontal ↔, Vertical ↕, then Diagonal ↗↙'
        );
      } else if (res.reason === 'need_template') {
        labAudio.playFailureTone();
        showToast(
          'warning',
          isAr
            ? 'مخالفة ISO 18593! يجب تثبيت إطار 10×10 سم لتحديد المساحة قبل المسح'
            : 'ISO 18593 SOP Warning! Place the 10×10 cm delimiting template before swabbing'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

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
              isAr
                ? 'اكتمل المسار الأفقي (33%) ✓ — انتقل الآن للحركات العمودية ↕'
                : 'Horizontal Pass 1 complete (33%) ✓ — switch to Vertical ↕ strokes'
            );
          } else if (res.phaseCompleted === 'vertical') {
            labAudio.playSterileChime();
            showToast(
              'info',
              isAr
                ? 'اكتمل المسار العمودي (66%) ✓ — أكمِل بحركات قطرية ↗↙ مع تدوير المسحة'
                : 'Vertical Pass 2 complete (66%) ✓ — finish with Diagonal ↗↙ strokes'
            );
          } else if (res.phaseCompleted === 'diagonal') {
            labAudio.playSuccessFanfare();
            showToast(
              'success',
              isAr
                ? 'اكتمل المسح المتقاطع 100% وفق ISO 18593 ✓'
                : 'ISO 18593 3-pass cross-hatch swabbing complete (100%) ✓'
            );
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleOutsideTemplateViolation = useCallback(() => {
    labAudio.playBeep(360, 0.1);
    setState((prev) => recordOutsideTemplateViolation(prev));
    showToast(
      'warning',
      isAr
        ? 'تحذير! خرجت المسحة خارج حدود 10×10 سم (تجاوز المساحة المعايرة)'
        : 'Area overflow warning! Keep swab strictly inside the 10×10 cm template frame'
    );
  }, [isAr, showToast]);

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
          isAr
            ? 'أُعيدت المسحة إلى الأنبوب ✓ — اثنِ الصمام العنبري جانبياً لكسره'
            : 'Swab reinserted ✓ — swipe/bend the amber Snap-Valve sideways to break'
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
          isAr
            ? 'انكسر صمام Snap-Valve ✓ — اضغط باستمرار على البصلة لعصر كاشف لوسيفيرين'
            : 'Snap-Valve clicked open ✓ — press & hold bulb to dispense Luciferin reagent'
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
            isAr
              ? 'نزل الكاشف إلى رأس المسحة ✓ — أمسِك الأنبوب ورجّه يميناً ويساراً (5 ثوانٍ)'
              : 'Reagent flushed onto swab tip ✓ — grab & shake tube side-to-side (5 s)'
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
            isAr
              ? 'تم التفاعل (100%) ✓ — افتح غطاء جهاز ATP Luminometer وأدخل الأنبوب'
              : 'Reaction mixed (100%) ✓ — swipe open Luminometer lid & insert tube'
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
              isAr
                ? 'تم إغلاق الحجرة — بدء العد التنازلي 15 ثانية لقياس RLU...'
                : 'Chamber sealed — 15-second bioluminescence RLU read started...'
            );
          }
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleInsertInLuminometer = useCallback(() => {
    setState((prev) => {
      const res = insertTubeInLuminometer(prev);
      if (res.changed) {
        labAudio.playPipetteSnap();
        showToast(
          'success',
          isAr
            ? 'أُدخل الأنبوب داخل الحجرة ✓ — اسحب الغطاء للأسفل لإغلاقه وبدء القياس'
            : 'Tube seated in chamber ✓ — swipe lid shut to start 15 s measurement'
        );
      } else if (res.reason === 'not_mixed') {
        labAudio.playFailureTone();
        showToast(
          'warning',
          isAr
            ? 'أكمِل كسر الصمام وعصر الكاشف والرجّ قبل إدخال المسحة في الجهاز!'
            : 'Snap the valve, dispense reagent, and shake for 5 s before inserting!'
        );
      } else if (res.reason === 'lid_closed') {
        labAudio.playBeep(440, 0.08);
        showToast(
          'warning',
          isAr
            ? 'افتح غطاء جهاز ATP Luminometer أولاً قبل إدخال الأنبوب!'
            : 'Swipe open the Luminometer flip-top lid first!'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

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
          isAr
            ? 'كُسر طرف المسحة داخل 10 mL من مرق التعادل ✓ — رجّ الأنبوب يميناً ويساراً'
            : 'Swab tip released into 10 mL neutralizer ✓ — grab & shake tube side-to-side'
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
            isAr
              ? 'تم فصل الميكروبات ومعادلة بقايا المطهر (100%) ✓ — ركّب قمعاً على الماصة'
              : 'Microbes eluted & sanitizers neutralized (100%) ✓ — mount a sterile pipette tip'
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
          isAr
            ? 'تم تركيب قمع معقّم ✓ — اسحب 1.0 mL من أنبوب مرق التعادل'
            : 'Sterile tip attached ✓ — aspirate 1.0 mL from neutralized broth tube'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCultureAspirate = useCallback(() => {
    setState((prev) => {
      const res = aspirateNeutralizedBroth(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'info',
          isAr
            ? 'تم سحب 1.0 mL ✓ — فرّغ العينة فوق طبق الآغار'
            : 'Aspirated 1.0 mL ✓ — dispense onto the agar plate'
        );
      } else if (res.reason === 'need_neutralizer_mix') {
        labAudio.playFailureTone();
        showToast(
          'warning',
          isAr
            ? 'رجّ أنبوب مرق التعادل أولاً لفصل الخلايا ومعادلة بقايا المطهر!'
            : 'Shake the 10 mL neutralizer tube to 100% before aspirating!'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCultureDispense = useCallback(() => {
    setState((prev) => {
      const res = dispenseOntoAgarPlate(prev);
      if (res.changed) {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          isAr
            ? 'تم توزيع 1.0 mL على الطبق ✓ — تخلّص من القمع المستعمل في سلة الأقماع'
            : 'Dispensed 1.0 mL onto agar ✓ — eject used tip into the Eject Bin'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCultureEjectTip = useCallback(() => {
    setState((prev) => {
      const res = ejectCultureTip(prev);
      if (res.changed) {
        labAudio.playTipEject();
        showToast(
          'info',
          isAr
            ? 'تم طرد القمع المستعمل ✓ — استخدم ناشر L المعقّم للنشر الدائري'
            : 'Used tip ejected ✓ — grab the Sterile L-Spreader to sweep in circles'
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleCultureSpread = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = spreadCulturePlate(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            isAr
              ? 'اكتمل النشر المتجانس (100%) ✓ — اسحب الطبق إلى حاضنة 30 °C'
              : 'Uniform spread complete (100%) ✓ — drag plate into 30 °C Incubator'
          );
        } else if (res.reason === 'eject_tip_first') {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            isAr
              ? 'تخلّص من قمع الماصة المستعمل في السلة قبل النشر!'
              : 'Eject the used pipette tip into the Eject Bin before spreading!'
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleCultureIncubate = useCallback(() => {
    setState((prev) => {
      const res = incubateCulturePlate(prev);
      if (res.changed) {
        labAudio.playSuccessFanfare();
        showToast(
          'success',
          isAr
            ? 'اكتمل التحضين عند 30 °C (48–72 ساعة) ✓ — انقر على الطبق لعدّ المستعمرات'
            : 'Incubation complete at 30 °C (48–72 h) ✓ — tap plate to count colonies'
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
        isAr
          ? `تم تسجيل العدّ البصري: N = ${count} مستعمرة ✓`
          : `Visual colony count saved: N = ${count} CFU ✓`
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
  }, [state, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewScenario = useCallback(() => {
    closeOverlayCleanly(() => {
      setResultModalOpen(false);
      setEvaluation(null);
      setState(
        createInitialSurfaceHygieneState(state.industryId, state.method, 'setup', null)
      );
    });
  }, [closeOverlayCleanly, state.industryId, state.method]);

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

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-slate-50 overflow-hidden">
      {/* Unified Studio Top Bar */}
      <StudioTopBar
        backLabel={isAr ? 'الكتالوج' : 'Catalog'}
        onBack={onExit}
        onReset={() => {
          labAudio.playClick();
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
          {toast.text}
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
    </div>
  );
}

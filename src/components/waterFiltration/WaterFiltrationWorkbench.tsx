import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Droplets,
  Info,
  XCircle,
} from 'lucide-react';
import {
  WATER_FILTRATION_COMPENDIAL_REFERENCE,
  WATER_R2A_INCUBATION_DAYS,
  WATER_SAMPLE_VOLUME_ML,
  WATER_WFI_ACTION_LIMIT_CFU,
  WaterFiltrationEvaluationResult,
  WaterFiltrationScene,
  WaterFiltrationState,
  WaterVerdictId,
  advanceMembraneRoll,
  advanceR2AIncubationDays,
  advanceSamplePour,
  advanceToCountingScene,
  advanceToTransferScene,
  assembleFiltrationFunnel,
  clearColonyMarks,
  countRemainingBubbles,
  coverR2ADish,
  createInitialWaterFiltrationState,
  dropMembraneAbruptly,
  equipSterileForceps,
  evaluateWaterFiltrationRun,
  openFunnelClamp,
  pickMembraneEdge,
  placeDishInIncubator,
  placeMembraneOnManifold,
  recordBareHandMembraneTouch,
  smoothTrappedBubble,
  stepWaterVacuumFiltration,
  toggleColonyMark,
  toggleWaterVacuumPump,
} from '../../engine/waterFiltrationEngine';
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
import { WaterFiltrationLabPadModal } from './WaterFiltrationLabPadModal';
import { WaterFiltrationScene1 } from './WaterFiltrationScene1';
import { WaterFiltrationScene2 } from './WaterFiltrationScene2';
import { WaterFiltrationScene3 } from './WaterFiltrationScene3';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface WaterFiltrationWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

/**
 * Hands-on 3-Scene Industrial & Pharmaceutical QC Simulation:
 * Pharmaceutical Water Membrane Filtration (USP <1231> / ISO 9308-1 — PW / WFI).
 * Strict 100dvh zero-scroll Single-Hero Tactile Studio, 100% brand-neutral & bilingual.
 */
export function WaterFiltrationWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: WaterFiltrationWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<WaterFiltrationState>(() =>
    createInitialWaterFiltrationState()
  );
  const [incubating, setIncubating] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] =
    useState<WaterFiltrationEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // History API back-gesture management
  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const hasNarratedFilteredRef = useRef(false);
  const hasNarratedIncubatedRef = useRef(false);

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

  // Cleanup audio & narration when leaving workbench
  useEffect(() => {
    return () => {
      labAudio.stopAllLoops();
      stopNarration();
    };
  }, []);

  useEffect(() => {
    if (state.scene === 'transfer' || state.scene === 'counting') {
      markStepDone?.('aseptic-membrane-mount');
    }
    if (state.incubationComplete || state.scene === 'counting') {
      markStepDone?.('bubble-free-r2a-transfer');
    }
    if (state.submittedVerdict !== null) {
      markStepDone?.('count-wfi-limit');
    }
  }, [
    markStepDone,
    state.scene,
    state.incubationComplete,
    state.submittedVerdict,
  ]);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'water_overlay'),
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

  // Scene 1: Vacuum filtration draining interval while pump is ON & sample is poured
  useEffect(() => {
    if (
      state.scene !== 'filtration' ||
      !state.vacuumPumpOn ||
      !state.samplePoured ||
      state.sampleFiltered
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      setState((prev) => stepWaterVacuumFiltration(prev, 9));
    }, 115);
    return () => window.clearInterval(interval);
  }, [state.scene, state.vacuumPumpOn, state.samplePoured, state.sampleFiltered]);

  // Cue narration when 100 mL sample finishes draining
  useEffect(() => {
    if (state.sampleFiltered && !hasNarratedFilteredRef.current) {
      hasNarratedFilteredRef.current = true;
      labAudio.playSterileChime();
      showToast(
        'info',
        { ar: 'اكتمل ترشيح 100 mL — أطفئ مضخة التفريغ قبل فتح مشبك القمع!', en: '100 mL filtered — switch the vacuum pump OFF before opening the clamp!' }
      );
      if (!muted) {
        void narrateCue('step_water_filtered', lang);
      }
    }
  }, [state.sampleFiltered, isAr, lang, muted, showToast]);

  // Scene 2: Accelerated 5-Day R2A Incubation loop
  useEffect(() => {
    if (!incubating || state.incubationComplete) {
      if (state.incubationComplete && incubating) {
        setIncubating(false);
      }
      return;
    }
    const interval = window.setInterval(() => {
      labAudio.playClockTick(1.1);
      setState((prev) => advanceR2AIncubationDays(prev, 0.5));
    }, 240);
    return () => window.clearInterval(interval);
  }, [incubating, state.incubationComplete]);

  // Cue narration when 5-Day R2A incubation finishes
  useEffect(() => {
    if (state.incubationComplete && !hasNarratedIncubatedRef.current) {
      hasNarratedIncubatedRef.current = true;
      labAudio.playSuccess();
      showToast(
        'success',
        { ar: 'انتهت مدة حضن 5 أيام على R2A — انتقل الآن لعدّ المستعمرات على الشبكة!', en: '5-Day R2A incubation complete — proceed to count colonies on the gridded membrane!' }
      );
      if (!muted) {
        void narrateCue('step_water_incubated', lang);
      }
    }
  }, [state.incubationComplete, isAr, lang, muted, showToast]);

  const handleReset = useCallback(() => {
    labAudio.stopAllLoops();
    stopNarration();
    diagnostics?.resetDiagnostics();
    hasNarratedFilteredRef.current = false;
    hasNarratedIncubatedRef.current = false;
    setIncubating(false);
    setEvaluation(null);
    setResultModalOpen(false);
    setState(createInitialWaterFiltrationState());
    showToast(
      'info',
      { ar: 'تم توليد عينة مياه حقن (WFI) جديدة', en: 'New randomized WFI sample batch initialized' }
    );
  }, [diagnostics, showToast]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleBareHandTouch = useCallback(() => {
    setState((prev) => recordBareHandMembraneTouch(prev));
    logMistakeByCode?.('bare-hand-membrane', { stepNumber: 1 });
    if (shouldShowAlert) {
      labAudio.playFailureTone();
      showToast(
        'error',
        { ar: 'تحذير تعقيم! يُمنع لمس غشاء 0.45 µm باليد — اسحب الملقط المعقّم لالتقاطه.', en: 'Aseptic contamination warning! Never touch the 0.45 µm filter bare-handed — drag the Sterile Forceps!' }
      );
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handlePlaceMembrane = useCallback(
    (centered: boolean) => {
      let offCenter = false;
      setState((prev) => {
        const res = placeMembraneOnManifold(prev, centered);
        if (res.placed) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'تم تثبيت غشاء 0.45 µm في مركز القاعدة ✓ — اسحب الآن القمع الزجاجي فوقه', en: '0.45 µm gridded membrane centered on manifold ✓ — drag the Sterile Funnel down to lock' }
          );
        } else if (res.reason === 'off-center') {
          offCenter = true;
        }
        return res.nextState;
      });
      if (offCenter) {
        logMistakeByCode?.('water-membrane-off-center', {
          stepNumber: 1,
          severity: 'major',
          whatWentWrong: {
            ar: 'وُضع غشاء 0.45 µm خارج مركز قرص الترشيح الداعم.',
            en: 'The 0.45 µm membrane filter was seated off-center on the manifold frit.',
          },
          whyThisHappened: {
            ar: 'انحراف الغشاء عن المركز يترك فجوة جانبية تسمح بمرور مياه WFI دون ترشيح كامل عند الحافة.',
            en: 'Off-center placement breaks the perimeter gasket seal, letting sample bypass the 0.45 µm pores.',
          },
          whatIsCorrect: {
            ar: 'ضع الغشاء بالملقط المعقّم متمركزاً تماماً فوق القاعدة المسامية قبل إغلاق القمع.',
            en: 'Center the membrane squarely over the porous support frit with sterile forceps before locking the funnel.',
          },
        });
        if (shouldShowAlert) {
          labAudio.playFailureTone();
          showToast(
            'warning',
            { ar: 'تحذير تعقيم! تم إسقاط الغشاء خارج المركز — التقطه بالملقط وضعه بدقة وسط القاعدة.', en: 'Aseptic warning! Membrane dropped off-center — use forceps to center it on the manifold frit.' }
          );
        }
      }
    },
    [logMistakeByCode, shouldShowAlert, showToast]
  );

  const handleAssembleFunnel = useCallback(() => {
    let noMembrane = false;
    setState((prev) => {
      const res = assembleFiltrationFunnel(prev);
      if (res.assembled) {
        labAudio.playGlassClink();
        showToast(
          'success',
          { ar: 'تم تثبيت القمع المعقّم فوق الغشاء ✓ — اسحب قارورة 100 mL WFI لسكب العينة', en: 'Sterile funnel magnetically locked over membrane ✓ — drag the 100 mL WFI bottle to pour' }
        );
      } else if (res.reason === 'no-membrane') {
        noMembrane = true;
      }
      return res.nextState;
    });
    if (noMembrane) {
      logMistakeByCode?.('unsealed-filtration-funnel', { stepNumber: 1 });
      if (shouldShowAlert) {
        labAudio.playFailureTone();
        showToast(
          'warning',
          { ar: 'ضع غشاء 0.45 µm المعقّم على قاعدة الترشيح بالملقط قبل تركيب القمع!', en: 'Seat a sterile 0.45 µm membrane on the manifold base with forceps before locking the funnel!' }
        );
      }
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handlePourDelta = useCallback(
    (deltaMl: number) => {
      setState((prev) => {
        const res = advanceSamplePour(prev, deltaMl);
        return res.nextState;
      });
    },
    []
  );

  const handleTogglePump = useCallback(() => {
    setState((prev) => {
      const next = toggleWaterVacuumPump(prev);
      if (next.vacuumPumpOn) {
        labAudio.playUltrasonicHum(1.8);
      } else {
        labAudio.playClick();
      }
      return next;
    });
  }, []);

  const handleOpenClamp = useCallback(() => {
    let reason: string | undefined;
    setState((prev) => {
      const res = openFunnelClamp(prev);
      if (!res.opened) {
        reason = res.reason;
      } else {
        labAudio.playGlassClink();
        showToast(
          'success',
          { ar: 'تم فتح مشبك القمع بأمان بعد إطفاء التفريغ ✓', en: 'Funnel clamp released safely with vacuum OFF ✓' }
        );
      }
      return res.nextState;
    });
    if (reason === 'vacuum-still-on') {
      logMistakeByCode?.('unlocked-funnel-under-vacuum', { stepNumber: 1 });
      if (shouldShowAlert) {
        labAudio.playOverpressureAlarm();
        showToast(
          'error',
          { ar: 'خطر تمزّق الغشاء! مضخة التفريغ ما زالت تعمل — أطفئ المضخة أولاً قبل فتح القمع.', en: 'Membrane lock/tear warning! Vacuum pump is still ON — switch it OFF before opening the clamp.' }
        );
      }
    } else if (reason === 'not-filtered') {
      logMistakeByCode?.('unlocked-funnel-under-vacuum', { stepNumber: 1 });
      if (shouldShowAlert) {
        labAudio.playFailureTone();
        showToast(
          'warning',
          { ar: 'أكمل ترشيح 100 mL من العينة أولاً.', en: 'Finish filtering the full 100 mL sample first.' }
        );
      }
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handleProceedToTransfer = useCallback(() => {
    let vacOn = false;
    setState((prev) => {
      const res = advanceToTransferScene(prev);
      if (res.accepted) {
        labAudio.playClick();
      } else if (res.reason === 'vacuum-still-on') {
        vacOn = true;
      }
      return res.nextState;
    });
    if (vacOn) {
      logMistakeByCode?.('unlocked-funnel-under-vacuum', { stepNumber: 1 });
      if (shouldShowAlert) {
        labAudio.playOverpressureAlarm();
      }
    }
  }, [logMistakeByCode, shouldShowAlert]);

  // ==================== SCENE 2 HANDLERS ====================
  const handlePickMembrane = useCallback(() => {
    setState((prev) => {
      const prepared = equipSterileForceps(prev);
      const res = pickMembraneEdge(prepared);
      if (res.accepted) {
        labAudio.playSoftPop();
        showToast(
          'success',
          { ar: 'تم رفع الغشاء من الحافة بالملقط — اسحبه أفقياً فوق طبق R2A للدحرجة بدون فقاعات', en: 'Membrane gripped by outer edge — sweep across R2A dish edge-to-edge to roll bubble-free' }
        );
      }
      return res.nextState;
    });
  }, [isAr, showToast]);

  const handleAdvanceRoll = useCallback(
    (progress01: number) => {
      setState((prev) => {
        const next = advanceMembraneRoll(prev, progress01);
        if (!prev.membranePlacedOnR2A && next.membranePlacedOnR2A) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'دحرجة مثالية بدون فقاعات على وسط R2A ✓ — اسحب الغطاء المعقّم فوق الطبق', en: 'Bubble-free roll onto R2A Agar complete ✓ — drag the Sterile Lid onto the dish' }
          );
        }
        return next;
      });
    },
    [isAr, showToast]
  );

  const handleAbruptDrop = useCallback(() => {
    setState((prev) => dropMembraneAbruptly(prev));
    logMistakeByCode?.('water-membrane-air-bubbles', {
      stepNumber: 2,
      severity: 'major',
      whatWentWrong: {
        ar: 'تم إسقاط الغشاء فجأة على وسط R2A بدلاً من دحرجته من الحافة، مما حبس فقاعات هواء تحته.',
        en: 'Membrane was dropped flat onto R2A agar instead of rolling from one edge, trapping air bubbles underneath.',
      },
      whyThisHappened: {
        ar: 'فقاعات الهواء المحبوسة تمنع انتشار المغذيات من وسط R2A إلى سطح الغشاء وقد تقلّل عدد المستعمرات الظاهرة.',
        en: 'Trapped air pockets insulate filter areas from R2A nutrient diffusion and cause false-low CFU counts.',
      },
      whatIsCorrect: {
        ar: 'دحرج الغشاء بلطف من طرف إلى آخر على R2A أو سوِّ أي فقاعات بالملقط المسطح المعقّم.',
        en: 'Roll the membrane gently edge-to-edge onto R2A agar and smooth out any trapped bubbles with sterile forceps.',
      },
    });
    if (shouldShowAlert) {
      labAudio.playFailureTone();
      showToast(
        'error',
        { ar: 'إسقاط مفاجئ! انحبست 3 فقاعات هواء تحت الغشاء — مرّر الملقط فوق كل فقاعة لتسويتها', en: 'Abrupt drop trapped 3 air bubbles underneath — press or sweep forceps over each bubble!' }
      );
    }
  }, [logMistakeByCode, shouldShowAlert, showToast]);

  const handleSmoothBubble = useCallback(
    (bubbleId: string) => {
      setState((prev) => {
        const next = smoothTrappedBubble(prev, bubbleId);
        if (countRemainingBubbles(next) === 0) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'تمت تسوية جميع الفقاعات بنجاح! اسحب غطاء طبق R2A المعقّم لإغلاقه', en: 'All air bubbles smoothed out! Drag the sterile lid onto the R2A dish' }
          );
        }
        return next;
      });
    },
    [isAr, showToast]
  );

  const handleCoverDish = useCallback(() => {
    labAudio.playGlassClink();
    setState((prev) => coverR2ADish(prev));
    showToast(
      'info',
      { ar: 'تم إغلاق طبق R2A ✓ — اسحب الطبق مباشرة إلى داخل حاضنة 30–35 °C', en: 'R2A dish covered ✓ — drag the closed plate directly into the 30–35 °C Incubator' }
    );
  }, [isAr, showToast]);

  const handleDropInIncubator = useCallback(() => {
    labAudio.playUvSwitch(true);
    setState((prev) => placeDishInIncubator(prev));
    setIncubating(true);
    showToast(
      'info',
      { ar: 'تم إدخال طبق R2A إلى الحاضنة — بدأ حضن 5 أيام المعجّل تلقائياً', en: 'R2A dish loaded into chamber — 5-day accelerated incubation started automatically' }
    );
  }, [isAr, showToast]);

  const handleProceedToCounting = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToCountingScene(prev));
  }, []);

  // ==================== SCENE 3 HANDLERS ====================
  const handleToggleColony = useCallback((colonyId: string) => {
    setState((prev) => toggleColonyMark(prev, colonyId));
  }, []);

  const handleClearMarks = useCallback(() => {
    setState((prev) => clearColonyMarks(prev));
  }, []);

  const handleSubmitVerdict = useCallback(
    (verdict: WaterVerdictId) => {
      const result = evaluateWaterFiltrationRun(state, verdict);
      if (!result.passed) {
        logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
      }
      setState((prev) => ({ ...prev, submittedVerdict: verdict }));
      setEvaluation(result);
      setResultModalOpen(true);
      pushOverlayHistory();
      onCompleted(result.accuracyScore, result.passed);

      if (result.passed) {
        labAudio.playSuccessFanfare();
        if (!muted) {
          void narrateCue('verdict_water_pass', lang);
        }
      } else {
        labAudio.playFailureTone();
        if (!muted) {
          void narrateCue('verdict_water_fail', lang);
        }
      }
    },
    [state, logMistakeByCode, pushOverlayHistory, onCompleted, muted, lang]
  );

  // ==================== RESULT MODAL DATA ====================
  const comparisonRows = useMemo<StudioComparisonRow[]>(() => {
    if (!evaluation) return [];
    return [
      {
        id: 'colony-count',
        parameter: isAr ? 'عدّ المستعمرات (CFU / 100 mL)' : 'Colony Count (CFU / 100 mL)',
        target: `${evaluation.actualCount} CFU`,
        yours: `${evaluation.userCount} CFU`,
        inSpec: evaluation.countDelta <= 1,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'قرار مطابقة USP <1231> (WFI ≤ 10)' : 'USP <1231> WFI Verdict (≤ 10)',
        target:
          evaluation.expectedVerdict === 'pass'
            ? isAr
              ? 'مطابق / PASS'
              : 'PASS'
            : isAr
              ? 'تجاوز الحد / FAIL (OOS)'
              : 'FAIL (OOS)',
        yours:
          evaluation.submittedVerdict === 'pass'
            ? isAr
              ? 'مطابق / PASS'
              : 'PASS'
            : isAr
              ? 'تجاوز الحد / FAIL (OOS)'
              : 'FAIL (OOS)',
        inSpec: evaluation.verdictCorrect,
        monoValues: false,
      },
      {
        id: 'vacuum-safety',
        parameter: isAr ? 'إطفاء التفريغ قبل فتح القمع' : 'Vacuum Pump OFF Before Unclamping',
        target: isAr ? 'إطفاء كامل قبل الفتح' : 'OFF before release',
        yours: evaluation.vacuumSafetyOk
          ? isAr
            ? 'آمن 100%'
            : 'Safe 100%'
          : isAr
            ? 'محاولة فتح تحت التفريغ'
            : 'Attempted under vacuum',
        inSpec: evaluation.vacuumSafetyOk,
        monoValues: false,
      },
      {
        id: 'r2a-placement',
        parameter: isAr ? 'نقل الغشاء على R2A بدون فقاعات' : 'Bubble-Free R2A Membrane Roll',
        target: isAr ? '0 فقاعات (دحرجة ناعمة)' : '0 bubbles (smooth roll)',
        yours: evaluation.bubbleFreeOk
          ? isAr
            ? 'دحرجة ناعمة بلا فقاعات'
            : 'Smooth bubble-free roll'
          : evaluation.bubblesSmoothedAfterDrop
            ? isAr
              ? 'إسقاط ثم تسوية الفقاعات'
              : 'Dropped then smoothed'
            : isAr
              ? 'فقاعات هواء غير مسوّاة'
              : 'Unsmoothed air bubbles',
        inSpec: evaluation.bubbleFreeOk,
        monoValues: false,
      },
    ];
  }, [evaluation, isAr]);

  const diagnoses = useMemo<StudioDiagnosisItem[]>(() => {
    if (!evaluation) return [];
    const items: StudioDiagnosisItem[] = [];

    if (evaluation.verdictCorrect && evaluation.countAccurate) {
      items.push({
        id: 'exact-count',
        severity: 'success',
        title: isAr ? 'دقة عدّ وقرار USP <1231> ممتازة' : 'Exact Colony Count & USP <1231> Verdict',
        body: isAr
          ? `تم عدّ ${evaluation.actualCount} CFU / 100 mL بدقة تامة ومقارنتها بحد مياه الحقن (≤ ${WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL).`
          : `Accurately enumerated ${evaluation.actualCount} CFU / 100 mL and applied the WFI action limit (≤ ${WATER_WFI_ACTION_LIMIT_CFU} CFU / 100 mL).`,
      });
    } else if (!evaluation.verdictCorrect) {
      items.push({
        id: 'wrong-verdict',
        severity: 'error',
        title: isAr ? 'قرار المطابقة غير مطابق لحد USP <1231>' : 'QC Verdict Mismatches USP <1231> Limit',
        body: isAr
          ? `الحمل الميكروبي الفعلي هو ${evaluation.actualCount} CFU / 100 mL. الحد الأقصى لمياه الحقن (WFI) هو ≤ 10 CFU / 100 mL، لذا القرار الصحيح هو ${evaluation.expectedVerdict === 'pass' ? 'مطابق (PASS)' : 'مرفوض (FAIL / OOS)'}.`
          : `Actual bioburden is ${evaluation.actualCount} CFU / 100 mL. Because WFI requires ≤ 10 CFU / 100 mL, the required verdict is ${evaluation.expectedVerdict.toUpperCase()}.`,
      });
    } else if (evaluation.countDelta > 0) {
      items.push({
        id: 'count-delta',
        severity: evaluation.countDelta === 1 ? 'warning' : 'error',
        title: isAr ? 'فارق في عدّ المستعمرات' : 'Colony Enumeration Discrepancy',
        body: isAr
          ? `قمت بعدّ ${evaluation.userCount} بينما العدد الفعلي على الشبكة هو ${evaluation.actualCount} CFU / 100 mL. افحص مربعات الشبكة (A–F) بانتظام لتفادي نسيان أي مستعمرة.`
          : `You counted ${evaluation.userCount} vs. ${evaluation.actualCount} actual CFU / 100 mL. Scan grid columns A–F systematically so no colony is missed.`,
      });
    }

    if (!evaluation.vacuumSafetyOk) {
      items.push({
        id: 'vac-warn',
        severity: 'warning',
        title: isAr ? 'محاولة فتح القمع أثناء تشغيل التفريغ' : 'Clamp Opened Under Active Vacuum',
        body: isAr
          ? 'تأكّد دائماً من إطفاء مضخة التفريغ قبل فك مشبك القمع لحماية غشاء نترات السليلوز (0.45 µm) من التمزّق.'
          : 'Always switch the vacuum pump OFF before releasing the funnel clamp to prevent tearing or vacuum-locking the 0.45 µm filter.',
      });
    }

    if (!evaluation.bubbleFreeOk) {
      items.push({
        id: 'bubble-warn',
        severity: evaluation.bubblesSmoothedAfterDrop ? 'warning' : 'error',
        title: isAr ? 'انحباس فقاعات هواء تحت الغشاء' : 'Air Bubbles Trapped on R2A Agar',
        body: evaluation.bubblesSmoothedAfterDrop
          ? isAr
            ? 'أحسنت بتسوية الفقاعات بالملقط المسطّح، لكن الأفضل دحرجة الغشاء تدريجياً من الحافة لتجنّب تكوّنها أصلاً.'
            : 'Good recovery smoothing the bubbles out, though rolling gradually from one edge prevents air pockets entirely.'
          : isAr
            ? 'الفقاعات المحبوسة تعزل الغشاء عن وسط R2A وتمنع وصول المغذيات للبكتيريا، مما قد يعطي عدداً منخفضاً كاذباً.'
            : 'Trapped air bubbles block nutrient diffusion from R2A agar to the filter surface, risking false-low bioburden counts.',
      });
    }

    if (!evaluation.asepticHandlingOk) {
      items.push({
        id: 'aseptic-warn',
        severity: 'warning',
        title: isAr ? 'مخالفة تعقيم أثناء وضع غشاء 0.45 µm' : 'Aseptic Handling Deviation on 0.45 µm Filter',
        body: isAr
          ? 'يجب استخدام الملقط المسطّح المعقّم لالتقاط الغشاء وتثبيته بدقة في مركز قاعدة الترشيح دون لمسه باليد أو إسقاطه خارج المركز.'
          : 'Always handle the 0.45 µm gridded filter exclusively with sterile forceps and seat it squarely in the center of the manifold support.',
      });
    }

    if (!evaluation.sanitizationOk) {
      items.push({
        id: 'sanitize-warn',
        severity: 'warning',
        title: isAr ? 'تجميع غير مكتمل للقمع المعقّم' : 'Incomplete Sterile Funnel Assembly',
        body: isAr
          ? 'تثبيت القمع المعقّم بإحكام فوق الغشاء قبل سكب عينة WFI ضروري لمنع التلوث العرضي الخارجي.'
          : 'Locking the sterile filtration funnel cleanly over the membrane prior to pouring WFI prevents extraneous environmental contamination.',
      });
    }

    return items;
  }, [evaluation, isAr]);

  const scenes: Array<{ id: WaterFiltrationScene; num: number; ar: string; en: string }> = [
    { id: 'filtration', num: 1, ar: 'ترشيح 100 mL', en: '100 mL Filtration' },
    { id: 'transfer', num: 2, ar: 'نقل R2A وحضن 5 أيام', en: 'R2A Roll & 5d Incub.' },
    { id: 'counting', num: 3, ar: 'عدّ الشبكة والقرار', en: 'Grid Count & Verdict' },
  ];

  const activeSceneIdx = scenes.findIndex((s) => s.id === state.scene);

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (resultModalOpen || labPadOpen) return null;

    if (state.scene === 'filtration') {
      if (!state.membranePlacedOnManifold) {
        return {
          stepKey: 'water-mount-filter',
          fromSelector: '[data-testid="water-s1-forceps"]',
          toSelector: '[data-testid="water-s1-filter-pack"]',
          actionType: 'drag',
          label: isAr ? 'التقط الغشاء' : 'Mount filter',
        };
      }
      if (!state.funnelAssembled) {
        return {
          stepKey: 'water-attach-funnel',
          fromSelector: '[data-testid="water-s1-funnel"]',
          toSelector: '[data-testid="water-s1-seated-membrane"]',
          actionType: 'drag',
          label: isAr ? 'ركّب القمع' : 'Attach funnel',
        };
      }
      if (!state.samplePoured) {
        return {
          stepKey: 'water-pour-100ml',
          fromSelector: '[data-testid="water-s1-bottle"]',
          toSelector: '[data-testid="water-s1-funnel"]',
          actionType: 'drag',
          label: isAr ? 'اسكب 100 mL' : 'Pour 100 mL',
        };
      }
      if (!state.sampleFiltered && !state.vacuumPumpOn) {
        return {
          stepKey: 'water-start-vacuum',
          fromSelector: '[data-testid="water-pump-toggle"]',
          actionType: 'tap',
          label: isAr ? 'شغّل التفريغ' : 'Start vacuum',
        };
      }
      if (state.sampleFiltered && state.vacuumPumpOn) {
        return {
          stepKey: 'water-stop-vacuum',
          fromSelector: '[data-testid="water-pump-toggle"]',
          actionType: 'tap',
          label: isAr ? 'أطفئ التفريغ' : 'Stop vacuum',
        };
      }
      if (state.sampleFiltered && !state.vacuumPumpOn && !state.funnelClampOpen) {
        return {
          stepKey: 'water-open-clamp',
          fromSelector: '[data-testid="water-s1-funnel"]',
          actionType: 'tap',
          label: isAr ? 'افتح المشبك' : 'Open clamp',
        };
      }
      if (state.funnelClampOpen) {
        return {
          stepKey: 'water-to-scene2',
          fromSelector: '[data-testid="water-to-scene2-btn"]',
          actionType: 'tap',
          label: isAr ? 'التالي: النقل' : 'Next: Transfer',
        };
      }
      return null;
    }

    if (state.scene === 'transfer') {
      if (!state.membranePicked) {
        return {
          stepKey: 'water-pick-membrane',
          fromSelector: '[data-testid="water-s2-forceps"]',
          toSelector: '[data-testid="water-s2-manifold-membrane"]',
          actionType: 'drag',
          label: isAr ? 'انقل الغشاء' : 'Pick filter',
        };
      }
      if (!state.membranePlacedOnR2A) {
        return {
          stepKey: 'water-roll-r2a',
          fromSelector: '[data-testid="water-s2-manifold-membrane"]',
          toSelector: '[data-testid="water-s2-r2a-dish"]',
          actionType: 'drag',
          label: isAr ? 'دحرج على R2A' : 'Roll on R2A',
        };
      }
      if (countRemainingBubbles(state) > 0) {
        return {
          stepKey: 'water-smooth-bubbles',
          fromSelector: '[data-testid="water-s2-r2a-dish"]',
          actionType: 'tap',
          label: isAr ? 'سوِّ الفقاعات' : 'Smooth bubbles',
        };
      }
      if (!state.dishCovered) {
        return {
          stepKey: 'water-cover-dish',
          fromSelector: '[data-testid="water-s2-lid"]',
          toSelector: '[data-testid="water-s2-r2a-dish"]',
          actionType: 'drag',
          label: isAr ? 'غطِّ الطبق' : 'Cover dish',
        };
      }
      if (!state.inIncubator) {
        return {
          stepKey: 'water-to-incubator',
          fromSelector: '[data-testid="water-s2-r2a-dish"]',
          toSelector: '[data-testid="water-s2-incubator"]',
          actionType: 'drag',
          label: isAr ? 'ضع في الحاضنة' : 'To incubator',
        };
      }
      if (state.incubationComplete) {
        return {
          stepKey: 'water-to-scene3',
          fromSelector: '[data-testid="water-to-scene3-btn"]',
          actionType: 'tap',
          label: isAr ? 'التالي: العدّ' : 'Next: Count',
        };
      }
      return null;
    }

    if (state.markedColonyIds.length === 0) {
      return {
        stepKey: 'water-open-magnifier',
        fromSelector: '[data-testid="water-open-magnifier-btn"]',
        actionType: 'tap',
        label: isAr ? 'عدّ المستعمرات' : 'Count colonies',
      };
    }
    if (state.submittedVerdict === null) {
      return {
        stepKey: 'water-submit-verdict',
        fromSelector: '[data-testid="water-verdict-pass-btn"]',
        actionType: 'tap',
        label: isAr ? 'سجّل القرار' : 'Submit verdict',
      };
    }
    return null;
  }, [isAr, labPadOpen, resultModalOpen, state]);

  return (
    <div
      data-testid="water-filtration-workbench"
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
            ? `ترشيح مياه الحقن WFI (USP <1231>) · ${state.sampleCode}`
            : `WFI Membrane Filtration (USP <1231>) · ${state.sampleCode}`
        }
        goalIcon={<Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />}
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            data-testid="water-labpad-trigger"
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

      {/* Floating Transient Toast Notification (never clips layout) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="water-toast"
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
      {state.scene === 'filtration' && (
        <WaterFiltrationScene1
          state={state}
          onBareHandTouch={handleBareHandTouch}
          onPlaceMembrane={handlePlaceMembrane}
          onAssembleFunnel={handleAssembleFunnel}
          onPourDelta={handlePourDelta}
          onTogglePump={handleTogglePump}
          onUnlockFunnel={handleOpenClamp}
          onProceedToTransfer={handleProceedToTransfer}
        />
      )}

      {state.scene === 'transfer' && (
        <WaterFiltrationScene2
          state={state}
          onPickMembrane={handlePickMembrane}
          onAdvanceRoll={handleAdvanceRoll}
          onAbruptDrop={handleAbruptDrop}
          onSmoothBubble={handleSmoothBubble}
          onCoverDish={handleCoverDish}
          onDropInIncubator={handleDropInIncubator}
          onProceedToCounting={handleProceedToCounting}
          incubating={incubating}
        />
      )}

      {state.scene === 'counting' && (
        <WaterFiltrationScene3
          state={state}
          onToggleColony={handleToggleColony}
          onClearMarks={handleClearMarks}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      {/* 3-Tab LabPad Reference Modal */}
      <WaterFiltrationLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* Standardized Debrief Modal with Compendial Reference Box */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="water-membrane-filtration"
          testId="water-result-modal"
          passed={evaluation.passed}
          title={
            evaluation.passed
              ? isAr
                ? 'تقييم مطابق وفق USP <1231>'
                : 'USP <1231> Water QC Complete'
              : isAr
                ? 'يحتاج مراجعة في SOP أو القرار'
                : 'SOP or QC Verdict Needs Review'
          }
          subtitle={
            isAr
              ? `عينة ${state.sampleCode} (${WATER_SAMPLE_VOLUME_ML} mL WFI) · حضن ${WATER_R2A_INCUBATION_DAYS} أيام على R2A · العدد الفعلي ${evaluation.actualCount} CFU / 100 mL`
              : `Sample ${state.sampleCode} (${WATER_SAMPLE_VOLUME_ML} mL WFI) · ${WATER_R2A_INCUBATION_DAYS}-Day R2A · Actual ${evaluation.actualCount} CFU / 100 mL`
          }
          accuracyScore={evaluation.accuracyScore}
          accuracyLabel={isAr ? 'دقة SOP والعدّ' : 'SOP & Count Accuracy'}
          xpBadge={evaluation.passed ? '+390 XP' : undefined}
          rows={comparisonRows}
          diagnoses={diagnoses}
          compendialReference={WATER_FILTRATION_COMPENDIAL_REFERENCE}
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
        testId="water-ghost-cue"
      />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  BookOpen,
  CheckCircle2,
  Droplets,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  URINE_CULTURE_XP_REWARD,
  URINE_ORDERS,
  URINE_SCENARIOS,
  UrineCultureEvaluation,
  UrineCultureState,
  UrineOrderId,
  UrineScenarioId,
  UrineSceneId,
  advanceCenterDiameterLine,
  advanceDenseCrossStreak,
  advanceFinalSpreadPass,
  advanceToCountingScene,
  advanceToStreakScene,
  completeCledIncubation,
  createInitialUrineCultureState,
  dipCalibratedLoop,
  evaluateUrineCultureReport,
  formatScientificCfu,
  markCledPlateInspected,
  rotateCledPlate,
  selectUrineCfuOption,
  selectUrineMorphology,
  selectUrineVerdict,
  startUrineCultureRun,
  swirlUrineSpecimenCup,
  toggleTappedColony,
  uncapUrineCup,
} from '../../engine/urineCledEngine';
import { createHistoryState, isLabCraftHistoryState } from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { UrineCledLabPadModal } from './UrineCledLabPadModal';
import { UrineScene1Dip } from './UrineScene1Dip';
import { UrineScene2CledStreak } from './UrineScene2CledStreak';
import { UrineScene3Report } from './UrineScene3Report';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface UrineCledWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ToastState = BilingualToastState;

function resolveUrineQueryParams(): {
  scene: UrineSceneId;
  order: UrineOrderId;
  scenario: UrineScenarioId | null;
} {
  if (typeof window === 'undefined') {
    return { scene: 'setup', order: 'midstream-1ul', scenario: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawOrder = params.get('order');
  const order: UrineOrderId =
    rawOrder === 'midstream-1ul' || rawOrder === 'catheter-10ul'
      ? rawOrder
      : 'midstream-1ul';

  const rawScenario = params.get('scenario');
  const scenario: UrineScenarioId | null =
    rawScenario === 'uti-ecoli' ||
    rawScenario === 'uti-proteus' ||
    rawScenario === 'mixed-contamination' ||
    rawScenario === 'negative-insignificant'
      ? rawScenario
      : null;

  const rawScene = params.get('scene');
  if (rawScene === '1') return { scene: 1, order, scenario };
  if (rawScene === '2') return { scene: 2, order, scenario };
  if (rawScene === '3') return { scene: 3, order, scenario };
  return { scene: 'setup', order, scenario };
}

export function UrineCledWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}: UrineCledWorkbenchProps) {
  const { lang, toggleLang } = useI18n();
  const isAr = lang === 'ar';

  const initialCfg = useMemo(() => resolveUrineQueryParams(), []);
  const [pendingOrder, setPendingOrder] = useState<UrineOrderId>(initialCfg.order);
  const [state, setState] = useState<UrineCultureState>(() =>
    createInitialUrineCultureState(initialCfg.order, initialCfg.scene, initialCfg.scenario)
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<UrineCultureEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount, triggerShowMe } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const order = URINE_ORDERS[state.orderId];
  const scenario = URINE_SCENARIOS[state.scenarioId];

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
    if ((tone === 'warning' || tone === 'error') && !shouldShowAlert) return;
    setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
  }, [shouldShowAlert]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Welcome narration on mount & cleanup
  useEffect(() => {
    void narrateCue('welcome_urine_cled', lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'urine_cled_overlay'),
        ''
      );
      overlayHistoryDepthRef.current += 1;
    } catch {
      // ignore iframe restrictions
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

  useEffect(() => {
    if (state.loopDipped) {
      markStepDone?.('vertical-loop-dip');
    }
    if (state.cledIncubated) {
      markStepDone?.('center-lawn-streak');
    }
    if (evaluation !== null) {
      markStepDone?.('count-multiply-verdict');
    }
  }, [markStepDone, state.loopDipped, state.cledIncubated, evaluation]);

  const handleStartOrder = useCallback(() => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    const q = resolveUrineQueryParams();
    setState(startUrineCultureRun(pendingOrder, q.scenario));
    showToast(
      'info',
      { ar: `بدأت جلسة ${URINE_ORDERS[pendingOrder].shortBadge.ar} — امزج كوب البول المغلق أولاً قبل فتحه`, en: `Started ${URINE_ORDERS[pendingOrder].shortBadge.en} — swirl the closed urine cup first` }
    );
    void narrateCue('urine_scene1_mix_dip', lang);
  }, [diagnostics, pendingOrder, lang, showToast]);

  // ============================================================================
  // SCENE 1 HANDLERS
  // ============================================================================

  const handleSwirlCup = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = swirlUrineSpecimenCup(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'تجانست عينة البول 100% ✓ — اسحب الغطاء للأعلى ثم اغمس اللوب عمودياً بزاوية 90°', en: 'Urine homogenized 100% ✓ — swipe cap off and dip calibrated loop vertically at 90°' }
          );
        } else if (res.next.mixPct > prev.mixPct) {
          labAudio.playLiquidDrop();
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleUncapCup = useCallback(() => {
    setState((prev) => {
      const res = uncapUrineCup(prev);
      if (res.changed) {
        if (res.unmixedWarning) {
          if (!isRealistic) {
            labAudio.playFailureTone();
            void narrateCue('urine_unmixed_warning', lang);
          }
          logMistake?.({
            id: 'mistake-urine-unmixed-cup',
            code: 'urine-unmixed-cup',
            severity: 'major',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تم فتح كوب البول وأخذ العينة قبل مزج البول جيداً لتوزيع الجراثيم المترسبة.',
              en: 'Urine cup was uncapped before swirling to resuspend settled bacteria.',
            },
            whyThisHappened: {
              ar: 'الترسّب الطبيعي للبكتيريا في القاع يجعل الطبقة السطحية فقيرة بالخلايا ويعطي عدّاً منخفضاً كاذباً.',
              en: 'Bacteria settle to the bottom on standing; sampling an unmixed surface underestimates true CFU/mL.',
            },
            whatIsCorrect: {
              ar: 'أدر ومزّج كوب البول المغلق بلطف إلى 100% قبل فتح الغطاء وغمس اللوب المعايَر.',
              en: 'Swirl the closed urine cup gently to 100% before uncapping and dipping the calibrated loop.',
            },
          });
          showToast(
            'warning',
            { ar: 'تحذير SOP! فتحت العينة قبل مزجها — الجراثيم المترسبة تسبب نتيجة منخفضة كاذبة!', en: 'SOP Warning! Uncapped before mixing — bacterial settling risks false-low CFU/mL!' }
          );
        } else {
          labAudio.playSoftPop();
          showToast(
            'info',
            { ar: 'فُتح الكوب المعقّم ✓ — أنزل اللوب عمودياً (90°) تحت السطح مباشرةً', en: 'Cup uncapped ✓ — lower loop vertically (90°) just beneath the liquid meniscus' }
          );
        }
      }
      return res.next;
    });
  }, [isRealistic, lang, logMistake, showToast]);

  const handleDipLoop = useCallback(
    (angleDeg: number, depthPct: number) => {
      setState((prev) => {
        const res = dipCalibratedLoop(prev, angleDeg, depthPct);
        if (res.changed) {
          labAudio.playSuccessFanfare();
          showToast(
            'success',
            { ar: `تم التقاط الغشاء المعايَر (${URINE_ORDERS[prev.orderId].loopVolumeUl} µL) بزاوية 90° ✓`, en: `Captured calibrated ${URINE_ORDERS[prev.orderId].loopVolumeUl} µL film at 90° ✓` }
          );
        } else if (res.reason === 'deep_or_tilted_warning') {
          if (!isRealistic) {
            labAudio.playFailureTone();
            void narrateCue('urine_deep_dip_warning', lang);
          }
          logMistake?.({
            id: 'mistake-urine-deep-or-tilted-dip',
            code: 'urine-deep-or-tilted-dip',
            severity: 'critical',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تم غمس اللوب المعايَر بزاوية مائلة أو بعمق زائد داخل البول بدل الغمس العمودي 90° عند السطح.',
              en: 'Calibrated loop was dipped deeply or tilted instead of a vertical 90° meniscus dip.',
            },
            whyThisHappened: {
              ar: 'الغمس المائل أو غمر الساق يرفع الحجم المنقول بأضعاف 1 µL أو 10 µL فيضخّم عدد المستعمرات كاذباً.',
              en: 'Tilted or deep shaft immersion carries extra fluid above calibrated volume, falsely inflating CFU/mL.',
            },
            whatIsCorrect: {
              ar: 'أمسك اللوب عمودياً (90°) واغمس الحلقة فقط أسفل السطح مباشرة ثم اسحب للأعلى.',
              en: 'Hold the calibrated loop vertically (90°) and dip just the ring below the meniscus.',
            },
          });
          showToast(
            'error',
            { ar: 'الغمس العميق أو المائل يحمل كمية زائدة على الساق ويشوّه الحساب الكمي!', en: 'Deep shaft plunge or tilted dip carries excess urine and overestimates CFU/mL!' }
          );
        }
        return res.next;
      });
    },
    [isRealistic, lang, logMistake, showToast]
  );

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToStreakScene(prev));
    void narrateCue('urine_scene2_cled_streak', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS
  // ============================================================================

  const handleCenterLine = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = advanceCenterDiameterLine(prev, deltaPct);
        if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'اكتمل الخط المركزي العمودي ✓ — خطّط الآن أفقياً ذهاباً وإياباً عبره (65%)', en: 'Central vertical line complete ✓ — cross-streak tightly back-and-forth across it (65%)' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleCrossStreak = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = advanceDenseCrossStreak(prev, deltaPct);
        if (res.reason === 'need_center_line') {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            { ar: 'ارسم الخط المركزي العمودي من الأعلى للأسفل أولاً قبل التخطيط العرضي!', en: 'Draw the central vertical diameter line from top to bottom first!' }
          );
        } else if (res.completedNow) {
          labAudio.playSterileChime();
          showToast(
            'success',
            { ar: 'وصلت للتغطية 65% ✓ — أمسك حافة طبق CLED وأدِره بيدك بزاوية 90°', en: 'Cross-streak 65% done ✓ — grab the CLED plate rim and rotate it 90°' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleRotatePlate = useCallback(
    (deg: number) => {
      setState((prev) => {
        const res = rotateCledPlate(prev, deg);
        if (res.completedNow) {
          labAudio.playPipetteSnap();
          showToast(
            'success',
            { ar: 'تم تدوير الطبق 90° ✓ — مرّر الآن تمريرة نهائية خفيفة باللوب (65% → 100%)', en: 'Plate rotated 90° ✓ — perform a light final spread pass (65% → 100%)' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleFinalPass = useCallback(
    (deltaPct: number) => {
      setState((prev) => {
        const res = advanceFinalSpreadPass(prev, deltaPct);
        if (res.reason === 'need_rotate_90') {
          labAudio.playBeep(440, 0.08);
          showToast(
            'warning',
            { ar: 'أمسك حافة الطبق وأدِره بزاوية 90° أولاً قبل التمريرة النهائية!', en: 'Physically rotate the CLED plate rim 90° before the final pass!' }
          );
        } else if (res.completedNow) {
          labAudio.playSuccessFanfare();
          showToast(
            'success',
            { ar: 'اكتمل التخطيط الكمي 100% ✓ — اسحب طبق CLED إلى حاضنة 35–37 °C', en: 'Quantitative spread 100% complete ✓ — drag CLED plate to 35–37 °C Incubator' }
          );
        }
        return res.next;
      });
    },
    [isAr, showToast]
  );

  const handleCompleteIncubation = useCallback(() => {
    setState((prev) => {
      const res = completeCledIncubation(prev);
      if (res.changed) {
        labAudio.playSuccessFanfare();
        showToast(
          'success',
          { ar: 'اكتمل تحضين CLED (18–24 ساعة @ 35–37 °C) ✓ — انتقل للعدّ وحساب CFU/mL', en: 'CLED incubated (18–24 h @ 35–37 °C) ✓ — advance to Magnified Counting & CFU/mL' }
        );
      }
      return res.next;
    });
  }, [isAr, showToast]);

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToCountingScene(prev));
    void narrateCue('urine_scene3_count_report', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS & EVALUATION
  // ============================================================================

  const handleToggleTapColony = useCallback((colonyId: string) => {
    labAudio.playSoftPop();
    setState((prev) => toggleTappedColony(prev, colonyId));
  }, []);

  const handleSubmitReport = useCallback(() => {
    const res = evaluateUrineCultureReport(state);
    for (const v of res.evaluation.violations) {
      logMistake?.({
        id: `mistake-urine-${v.code}`,
        code: v.code,
        severity: v.points >= 15 ? 'critical' : 'major',
        pointsLost: v.points,
        whatWentWrong: v.label,
        whyThisHappened: {
          ar: 'انحراف الغمس المعايَر أو إغفال المزج الأولي يغيّر الحجم المنقول على CLED ويشوّه حساب CFU/mL.',
          en: 'Uncalibrated dipping or skipping urine mixing alters plated inoculum volume and skews CFU/mL.',
        },
        whatIsCorrect: {
          ar: 'امزج البول 100%، اغمس اللوب عمودياً (90°) عند السطح، وطبّق معامل الضرب الصحيح (×1,000 أو ×100).',
          en: 'Swirl urine 100%, dip loop vertically at 90°, and multiply colony count by the exact loop factor.',
        },
      });
    }
    if (!res.evaluation.cfuMathCorrect || !res.evaluation.verdictCorrect || !res.evaluation.morphologyCorrect) {
      logMistake?.({
        id: 'mistake-urine-verdict',
        code: 'wrong-submission-verdict',
        severity: 'critical',
        stepNumber: 3,
        whatWentWrong: {
          ar: 'حساب CFU/mL أو قراءة مورفولوجيا CLED أو القرار السريري لم يطابق المستعمرات ومعامل اللوب.',
          en: 'Calculated CFU/mL, CLED morphology reading, or clinical verdict did not match colony count and loop factor.',
        },
        whyThisHappened: {
          ar: 'الخلط بين معامل لوب 1 µL (×1,000) ولوب 10 µL (×100) أو تجاهل النمو المختلط (≥ 3 أشكال) يؤدي لعلاج خاطئ.',
          en: 'Confusing 1 µL (×1,000) vs 10 µL (×100) loop factors or missing mixed contamination triggers misdiagnosis.',
        },
        whatIsCorrect: {
          ar: 'اضرب N × 1,000 (لـ 1 µL) أو N × 100 (لـ 10 µL) وقارن مع عتبة كاس والمورفولوجيا النقية/المختلطة.',
          en: 'Compute N × 1,000 (1 µL) or N × 100 (10 µL) and evaluate purity vs. mixed contamination.',
        },
      });
    }
    setState(res.next);
    setEvaluation(res.evaluation);
    pushOverlayHistory();
    setResultModalOpen(true);

    if (res.evaluation.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_urine_cled_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_urine_cled_fail', lang);
    }
    onCompleted(res.evaluation.score, res.evaluation.passed);
  }, [state, logMistake, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewSample = useCallback(() => {
    closeOverlayCleanly(() => setResultModalOpen(false));
    diagnostics?.resetDiagnostics();
    setEvaluation(null);
    setState(createInitialUrineCultureState(state.orderId, 'setup', null));
  }, [closeOverlayCleanly, diagnostics, state.orderId]);

  const morphLabel = (m: UrineCultureState['selectedMorphology']) => {
    if (m === 'pure-yellow-lf') return isAr ? 'نقي أصفر مخمّر للاكتوز (LF+)' : 'Pure Yellow LF+';
    if (m === 'pure-blue-nlf')
      return isAr ? 'نقي أزرق/رمادي غير مخمّر (NLF−) دون زحف' : 'Pure Blue/Grey NLF− (No Swarming)';
    if (m === 'mixed-3plus') return isAr ? 'مختلط (≥ 3 أشكال مستعمرات)' : 'Mixed ≥ 3 Morphotypes';
    if (m === 'scant-negative') return isAr ? 'نمو شحيح / غير مهم' : 'Scant / Insignificant';
    return '—';
  };

  const verdictLabel = (v: UrineCultureState['selectedVerdict']) => {
    if (v === 'significant-uti')
      return isAr ? 'إنتان بولي حقيقي (ID & AST)' : 'Significant Bacteriuria — True UTI (ID & AST)';
    if (v === 'mixed-contamination')
      return isAr ? 'تلوث مختلط — رفض وإعادة العينة' : 'Mixed Flora Contamination — Reject & Repeat';
    if (v === 'no-significant-growth')
      return isAr ? 'لا يوجد نمو مهم سريرياً (سلبي)' : 'No Significant Growth (Negative)';
    return '—';
  };

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!evaluation) return [];
    const expectedCfuText = formatScientificCfu(evaluation.actualCfuMl);
    return [
      {
        id: 'order-loop',
        parameter: isAr ? 'نوع العينة واللوب المعايَر' : 'Order & Calibrated Loop',
        target: `${order.shortBadge[lang]} · N = ${evaluation.actualColonyCount}`,
        yours: scenario.organismName,
        inSpec: true,
        monoValues: false,
      },
      {
        id: 'cled-morph',
        parameter: isAr ? 'مورفولوجيا وسط CLED Agar' : 'CLED Agar Morphology',
        target: morphLabel(evaluation.expectedMorphology),
        yours: morphLabel(state.selectedMorphology),
        inSpec: evaluation.morphologyCorrect,
        monoValues: false,
      },
      {
        id: 'cfu-ml',
        parameter: isAr ? 'التعداد الكمي (CFU/mL)' : 'Calculated CFU/mL',
        target: expectedCfuText,
        yours: evaluation.cfuMathCorrect
          ? expectedCfuText
          : evaluation.pickedFactorDistractor
          ? isAr
            ? 'خطأ معامل 10× (خلط بين 1 µL و 10 µL)'
            : '10× Loop Factor Error (1 µL vs 10 µL)'
          : isAr
          ? 'قيمة غير صحيحة'
          : 'Incorrect value',
        inSpec: evaluation.cfuMathCorrect,
      },
      {
        id: 'clinical-verdict',
        parameter: isAr ? 'التقرير السريري النهائي' : 'Clinical Report Verdict',
        target: verdictLabel(evaluation.expectedVerdict),
        yours: verdictLabel(state.selectedVerdict),
        inSpec: evaluation.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [evaluation, order, scenario, state, lang, isAr]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!evaluation) return [];
    const items: StudioDiagnosisItem[] = [
      {
        id: 'clinical-assessment',
        severity: evaluation.verdictCorrect ? 'success' : 'error',
        title: isAr ? 'التقييم السريري الميكروبيولوجي' : 'Clinical Microbiology Assessment',
        body: scenario.clinicalDebrief[lang],
      },
      {
        id: 'cled-rationale',
        severity: 'success',
        title: isAr
          ? 'لماذا وسط CLED Agar ومعايرة اللوب (1 µL مقابل 10 µL)؟'
          : 'Why CLED Agar & 1 µL vs 10 µL Calibrated Loops?',
        body: isAr
          ? 'وسط CLED فقير بالشوارد فيمنع زحف Proteus mirabilis تماماً ليسمح بالعدّ الكمي الدقيق، بينما يفرّق مشعر بروموثيمول الأزرق بين مخمّرات اللاكتوز (أصفر) وغير المخمّرات (أزرق). يُستخدم لوب 1 µL (×1,000) لبول منتصف التبول (عتبة كاس ≥ 10⁵ CFU/mL)، ويُستخدم لوب 10 µL (×100) للقثطرة والأطفال لرفع حساسية الكشف عند ≥ 10³–10⁴ CFU/mL.'
          : 'Electrolyte-deficient CLED Agar prevents Proteus swarming for accurate colony counting while Bromothymol Blue differentiates yellow lactose fermenters from blue non-fermenters. A 1 µL loop (×1,000) targets Kass ≥ 10⁵ CFU/mL in midstream urine, whereas a 10 µL loop (×100) boosts sensitivity 10-fold for ≥ 10³–10⁴ CFU/mL in catheterized or pediatric specimens.',
      },
    ];
    for (const v of evaluation.violations) {
      items.push({
        id: `violation-${v.code}`,
        severity: 'warning',
        title: isAr ? `مخالفة بروتوكول (−${v.points} نقطة)` : `SOP Deviation (−${v.points} pts)`,
        body: v.label[lang],
      });
    }
    return items;
  }, [evaluation, scenario, lang, isAr]);

  const progressSteps = [
    { id: 1 as const, label: isAr ? '١. المزج والغمس 90°' : '1. Mix & 90° Dip' },
    { id: 2 as const, label: isAr ? '٢. التخطيط على CLED' : '2. CLED Streak' },
    { id: 3 as const, label: isAr ? '٣. العدّ و CFU/mL' : '3. Count & CFU/mL' },
  ];

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isRealistic || resultModalOpen || labPadOpen || state.submitted) return null;

    if (state.scene === 'setup') {
      return {
        stepKey: 'urine-setup-start',
        fromSelector: '[data-testid="urine-start-run-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.scene === 1) {
      if (!state.mixed) {
        return {
          stepKey: 'urine-s1-mix',
          fromSelector: '[data-testid="urine-specimen-cup"]',
          actionType: 'tap',
          label: isAr ? 'امزج العينة' : 'Mix sample',
        };
      }
      if (!state.capOpen) {
        return {
          stepKey: 'urine-s1-cap',
          fromSelector: '[data-testid="urine-cup-cap"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Open cap',
        };
      }
      if (!state.loopDipped) {
        return {
          stepKey: 'urine-s1-dip',
          fromSelector: '[data-testid="urine-calibrated-loop"]',
          toSelector: '[data-testid="urine-specimen-cup"]',
          actionType: 'drag',
          label: isAr ? 'اغمس عمودياً' : 'Dip vertically',
        };
      }
      return {
        stepKey: 'urine-s1-next',
        fromSelector: '[data-testid="urine-advance-scene2-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.scene === 2) {
      if (!state.centerLineDone || !state.crossStreakDone) {
        return {
          stepKey: state.centerLineDone ? 'urine-s2-cross' : 'urine-s2-center',
          fromSelector: '[data-testid="cled-streak-loop"]',
          toSelector: '[data-testid="cled-agar-plate"]',
          actionType: 'drag',
          label: isAr ? 'خطّط هنا' : 'Streak here',
        };
      }
      if (!state.plateRotated90) {
        return {
          stepKey: 'urine-s2-rotate',
          fromSelector: '[data-testid="cled-rotate-handle"]',
          actionType: 'tap',
          label: isAr ? 'دوّر 90°' : 'Rotate 90°',
        };
      }
      if (!state.streakingComplete) {
        return {
          stepKey: 'urine-s2-final',
          fromSelector: '[data-testid="cled-streak-loop"]',
          toSelector: '[data-testid="cled-agar-plate"]',
          actionType: 'drag',
          label: isAr ? 'خطّط هنا' : 'Streak here',
        };
      }
      if (!state.cledIncubated) {
        return {
          stepKey: 'urine-s2-incubate',
          fromSelector: '[data-testid="cled-agar-plate"]',
          toSelector: '[data-testid="cled-incubator"]',
          actionType: 'drag',
          label: isAr ? 'أفلت هنا' : 'Drop here',
        };
      }
      return {
        stepKey: 'urine-s2-next',
        fromSelector: '[data-testid="urine-advance-scene3-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (!state.plateInspected) {
      return {
        stepKey: 'urine-s3-inspect',
        fromSelector: '[data-testid="urine-open-lens-btn"]',
        actionType: 'tap',
        label: isAr ? 'افتح العدسة' : 'Open lens',
      };
    }
    if (
      state.selectedMorphology === null ||
      state.selectedCfuOptionId === null ||
      state.selectedVerdict === null
    ) {
      return {
        stepKey: 'urine-s3-report',
        fromSelector: '[data-testid="urine-clinical-report-panel"]',
        actionType: 'tap',
        label: isAr ? 'أكمل التقرير' : 'Complete report',
      };
    }
    return {
      stepKey: 'urine-s3-submit',
      fromSelector: '[data-testid="urine-submit-report-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [
    isRealistic,
    resultModalOpen,
    labPadOpen,
    isAr,
    state.submitted,
    state.scene,
    state.mixed,
    state.capOpen,
    state.loopDipped,
    state.centerLineDone,
    state.crossStreakDone,
    state.plateRotated90,
    state.streakingComplete,
    state.cledIncubated,
    state.plateInspected,
    state.selectedMorphology,
    state.selectedCfuOptionId,
    state.selectedVerdict,
  ]);

  return (
    <div
      className="h-[100dvh] w-full flex flex-col bg-slate-50 overflow-hidden select-none"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* ================= TOP NAVIGATION HEADER ================= */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            data-testid="urine-exit-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{isAr ? 'الكتالوج' : 'Catalog'}</span>
          </button>

          {state.scene !== 'setup' && (
            <button
              type="button"
              onClick={() => setState(createInitialUrineCultureState(state.orderId, 'setup', null))}
              title={isAr ? 'تبديل نوع العينة' : 'Switch Specimen Order'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isAr ? 'تبديل العينة' : 'Switch Order'}</span>
            </button>
          )}
        </div>

        {/* Center Clinical Order Readout */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold truncate max-w-[40%]">
          <Droplets className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span className="truncate">{order.shortBadge[lang]} · CLED</span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="urine-header-mode" />
          </div>

          {!isRealistic && state.scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="urine-show-me-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer"
            >
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              pushOverlayHistory();
              setLabPadOpen(true);
            }}
            data-tour="labpad-trigger"
            data-testid="urine-labpad-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {onRequestTour && (
            <button
              type="button"
              onClick={onRequestTour}
              title={isAr ? 'دليل المختبر' : 'Lab Guide'}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'دليل' : 'Guide'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              diagnostics?.resetDiagnostics();
              setState(
                state.scene === 'setup'
                  ? createInitialUrineCultureState(pendingOrder, 'setup', null)
                  : startUrineCultureRun(state.orderId, null)
              );
            }}
            title={isAr ? 'إعادة التجربة' : 'Reset'}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sky-700 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold cursor-pointer"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>
        </div>
      </header>

      {/* Mobile Compact Order Strip */}
      <div className="sm:hidden shrink-0 bg-slate-100 border-b border-slate-200 px-3 py-1 flex items-center justify-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-extrabold">
          <Droplets className="w-3 h-3 text-teal-400" />
          <span>{order.shortBadge[lang]} · CLED</span>
        </span>
      </div>

      {/* 3-Stage Progress Strip */}
      {state.scene !== 'setup' && (
        <div className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-4 py-1.5 flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto">
          {progressSteps.map((item) => {
            const active = state.scene === item.id;
            const completed = typeof state.scene === 'number' && state.scene > item.id;
            return (
              <div
                key={item.id}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-xs font-extrabold border whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                    : completed
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Toast Notification (bottom-16 so it never covers bottom banners or submit CTA) */}
      {toast && (
        <div
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl shadow-lg border text-xs sm:text-sm font-extrabold max-w-[92vw] text-center pointer-events-none"
          style={{
            backgroundColor:
              toast.tone === 'success'
                ? '#ecfdf5'
                : toast.tone === 'warning'
                ? '#fffbeb'
                : toast.tone === 'error'
                ? '#fff1f2'
                : '#f0fdfa',
            borderColor:
              toast.tone === 'success'
                ? '#6ee7b7'
                : toast.tone === 'warning'
                ? '#fcd34d'
                : toast.tone === 'error'
                ? '#fda4af'
                : '#5eead4',
            color:
              toast.tone === 'success'
                ? '#065f46'
                : toast.tone === 'warning'
                ? '#92400e'
                : toast.tone === 'error'
                ? '#9f1239'
                : '#115e59',
          }}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* ================= PRE-BENCH CLINICAL ORDER & CALIBRATED LOOP SELECTOR ================= */}
      {state.scene === 'setup' && (
        <div
          className="flex-1 min-h-0 overflow-y-auto pb-8 px-3 sm:px-6 py-4 sm:py-6"
          data-testid="urine-order-selector"
        >
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="flex items-center gap-2 text-teal-700 text-xs font-extrabold mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span dir="ltr">ASM CMPH · UK SMI B 41 · CLSI · CLED Agar</span>
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900">
                {isAr
                  ? 'اختر طلب زرع البول السريري واللوب المعايَر (1 µL أو 10 µL)'
                  : 'Select Clinical Urine Culture Order & Calibrated Loop (1 µL or 10 µL)'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                {isAr
                  ? 'تُخصّص كل جلسة بشكل عشوائي إحدى 4 نتائج سريرية حقيقية على وسط CLED Agar: إنتان بولي نقي بـ E. coli (أصفر LF+)، إنتان بـ Proteus mirabilis (أزرق NLF− دون زحف)، تلوث مختلط (≥ 3 أشكال)، أو نمو شحيح غير مهم.'
                  : 'Each run randomizes among 4 authentic clinical outcomes on CLED Agar: pure E. coli UTI (yellow LF+), pure Proteus mirabilis UTI (blue NLF− with zero swarming), mixed urogenital contamination (≥ 3 morphotypes), or insignificant scant growth.'}
              </p>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="urine-setup-mode" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {(['midstream-1ul', 'catheter-10ul'] as const).map((oId) => {
                const spec = URINE_ORDERS[oId];
                const active = pendingOrder === oId;
                const Icon = oId === 'midstream-1ul' ? Droplets : Baby;
                return (
                  <button
                    key={oId}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      setPendingOrder(oId);
                    }}
                    data-testid={`urine-order-${oId}`}
                    className={`p-4 rounded-2xl border-2 text-start transition-all cursor-pointer space-y-2.5 ${
                      active
                        ? 'bg-teal-50 border-teal-600 ring-2 ring-teal-200 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border"
                        style={{
                          backgroundColor: `${spec.loopColorHex}22`,
                          borderColor: spec.loopStrokeHex,
                          color: spec.loopStrokeHex,
                        }}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span
                        className="font-mono font-black text-xs px-2.5 py-1 rounded-lg bg-slate-900 text-white"
                        dir="ltr"
                      >
                        {spec.loopVolumeUl} µL · ×{spec.multiplier.toLocaleString('en-US')}
                      </span>
                    </div>
                    <div className="text-sm sm:text-base font-black text-slate-900">
                      {spec.title[lang]}
                    </div>
                    <div className="text-xs font-extrabold text-teal-800">
                      {spec.thresholdLabel[lang]}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {spec.clinicalNote[lang]}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Compact Protocol Summary Strip */}
            <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-teal-300">
                  {isAr ? 'مراحل المختبر اليدوي (100% باللمس والسحب):' : '100% Tactile Clinical Workflow:'}
                </div>
                <div className="text-xs text-slate-300 font-mono" dir="ltr">
                  1. Swirl & 90° Meniscus Dip → 2. Center Line + Cross + 90° Rotate → 3. Count N ×{' '}
                  {URINE_ORDERS[pendingOrder].multiplier.toLocaleString('en-US')} CFU/mL
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartOrder}
                data-testid="urine-start-run-btn"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-black shadow-md cursor-pointer transition-colors"
              >
                <span>{isAr ? 'بدء زرع البول الكمي' : 'Start Quantitative Urine Culture'}</span>
                {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1 ================= */}
      {state.scene === 1 && (
        <UrineScene1Dip
          state={state}
          onSwirlCup={handleSwirlCup}
          onUncapCup={handleUncapCup}
          onDipLoop={handleDipLoop}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2 ================= */}
      {state.scene === 2 && (
        <UrineScene2CledStreak
          state={state}
          onAdvanceCenterLine={handleCenterLine}
          onAdvanceCrossStreak={handleCrossStreak}
          onRotatePlate={handleRotatePlate}
          onAdvanceFinalPass={handleFinalPass}
          onCompleteIncubation={handleCompleteIncubation}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3 ================= */}
      {state.scene === 3 && (
        <UrineScene3Report
          state={state}
          onMarkInspected={() => setState((prev) => markCledPlateInspected(prev))}
          onToggleTapColony={handleToggleTapColony}
          onSelectMorphology={(m) => {
            labAudio.playClick();
            setState((prev) => selectUrineMorphology(prev, m));
          }}
          onSelectCfuOption={(optId) => {
            labAudio.playClick();
            setState((prev) => selectUrineCfuOption(prev, optId));
          }}
          onSelectVerdict={(v) => {
            labAudio.playClick();
            setState((prev) => selectUrineVerdict(prev, v));
          }}
          onSubmitReport={handleSubmitReport}
        />
      )}

      {/* Bilingual LabPad Modal */}
      <UrineCledLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        state={state}
      />

      {/* ASM CMPH / UK SMI B 41 Clinical Debrief Result Modal */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="urine-culture-cled"
          passed={evaluation.passed}
          accuracyScore={evaluation.score}
          xpBadge={evaluation.passed ? `+${URINE_CULTURE_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير زرع البول الكمي معتمد'
                : 'Clinical Urine Culture Report Approved'
              : isAr
              ? 'يتطلب مراجعة بروتوكول زرع البول'
              : 'Urine Culture Protocol Review Required'
          }
          subtitle={`${order.shortBadge[lang]} · ${scenario.organismName}`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'ASM CMPH / UK SMI B 41 / CLSI',
            standardTitle: {
              ar: 'زرع البول الكمي باللوب المعايَر (1 µL / 10 µL) على وسط CLED Agar',
              en: 'Quantitative Urine Culture — Calibrated Loop (1 µL / 10 µL) on CLED Agar',
            },
            summary: {
              ar: 'يُقاس الحمل الجرثومي البولي عبر غمس لوب معايَر عمودياً (90°) تحت سطح البول الممزوج، ثم التخطيط الكمي (خط مركزي + تعامد كثيف + تدوير 90° + تمريرة نهائية) على وسط CLED Agar المضاد لزحف البروتوس، يلي ذلك ضرب عدد المستعمرات N في 1,000 (للّوب 1 µL) أو 100 (للّوب 10 µL).',
              en: 'Quantitative urine bacteriuria is assessed via vertical 90° calibrated-loop dipping in homogenized uncentrifuged urine, quantitative cross-streaking with 90° plate rotation on electrolyte-deficient CLED Agar (suppressing Proteus swarming), and multiplying colony count N by 1,000 (1 µL) or 100 (10 µL).',
            },
            whyWeTest: {
              ar: 'للتمييز الحاسم بين إنتان المسالك البولية الحقيقي الذي يتطلب علاجاً موجّهاً (ID & AST) وبين التلوث المختلط من الفلورا الطبيعية أو الاستعمار غير المهم سريرياً، منعاً لصرف المضادات الحيوية بلا مبرر.',
              en: 'To reliably distinguish true urinary tract infection requiring targeted ID & AST from periurethral mixed contamination or clinically insignificant bacteriuria, preventing unnecessary antibiotic therapy.',
            },
            industries: {
              ar: 'المخابر الطبية والسريرية، مستشفيات الطوارئ، مختبرات الأحياء الدقيقة السريرية، ومختبرات طب الأطفال والمسالك البولية',
              en: 'Clinical Microbiology & Hospital Diagnostic Laboratories, Urology, Pediatrics & Outpatient Medical Labs',
            },
          }}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={handleRetryNewSample}
          onBack={onExit}
        />
      )}

      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="urine-ghost-cue"
      />
    </div>
  );
}

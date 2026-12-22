import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FlaskConical,
  ShieldCheck,
} from 'lucide-react';
import {
  GPT_TRACKS,
  GPT_XP_REWARD,
  GptEvaluationResult,
  GptPlateId,
  GptState,
  GptTrackId,
  GptVerdictChoice,
  aspirateGptInoculum,
  attachGptTip,
  confirmGptNegativeControl,
  confirmGptPlateCount,
  countGptPlatesInIncubator,
  createInitialGptState,
  dispenseGptOntoPlate,
  ejectGptTip,
  evaluateGptRun,
  grabFreshGptSpreader,
  isGptReadyToSubmit,
  isGptScene2Complete,
  loadGptPlateIntoIncubator,
  opticalScanGptPlate,
  parseGptScenarioOverride,
  parseGptTrackOverride,
  selectGptRecoveryChoice,
  selectGptTrack,
  selectGptVerdict,
  spreadGptPlate,
  stepGptIncubation,
  toggleGptColonyMark,
  clearGptColonyMarks,
} from '../../engine/gptEngine';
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
import { GptLabPadModal } from './GptLabPadModal';
import { GptScene1Inoculation } from './GptScene1Inoculation';
import { GptScene2Counting } from './GptScene2Counting';
import { GptScene3Verdict } from './GptScene3Verdict';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';

export interface GptWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

function resolveGptQueryParams() {
  if (typeof window === 'undefined') {
    return { track: null, scenario: null, autostart: false };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    track: parseGptTrackOverride(params.get('track')),
    scenario: parseGptScenarioOverride(params.get('scenario')),
    autostart: params.get('autostart') === '1',
  };
}

/**
 * 100% Tactile Pharmaceutical QC Simulation:
 * Growth Promotion Test of Culture Media (GPT — USP <61> / USP <71> / ISO 11133).
 */
export function GptWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: GptWorkbenchProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<GptState>(() => {
    const q = resolveGptQueryParams();
    if (q.track && q.autostart) {
      return createInitialGptState(q.track, 1, q.scenario);
    }
    return createInitialGptState(q.track ?? 'tsa', 'track-select', q.scenario);
  });

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<GptEvaluationResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);

  const profile = GPT_TRACKS[state.trackId];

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
    void narrateCue('welcome_gpt_usp61', lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  // History API integration for overlays
  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'gpt_overlay'),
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

  // Accelerated incubation loop once all 3 plates are dragged into the Incubator
  const inIncubatorCount = countGptPlatesInIncubator(state);
  useEffect(() => {
    if (state.activeScene !== 1 || inIncubatorCount < 3 || state.incubated) {
      return;
    }
    const timer = window.setInterval(() => {
      setState((prev) => stepGptIncubation(prev, 16));
    }, 115);
    return () => window.clearInterval(timer);
  }, [state.activeScene, inIncubatorCount, state.incubated]);

  // Milestone audio & narration cues
  const prevIncubatedRef = useRef(false);
  const prevCountedRef = useRef(false);
  useEffect(() => {
    const s2Done = isGptScene2Complete(state);
    if (state.incubated && !prevIncubatedRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_gpt_incubated', lang);
    }
    if (s2Done && !prevCountedRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_gpt_counted', lang);
    }
    if (
      state.activeScene === 2 ||
      state.activeScene === 3 ||
      (state.plates.test.spreadPct >= 100 &&
        state.plates.control.spreadPct >= 100)
    ) {
      markStepDone?.('verify-inoculum-dose');
    }
    if (state.incubated || state.activeScene === 2 || state.activeScene === 3) {
      markStepDone?.('incubate-strains');
    }
    if (state.submitted) {
      markStepDone?.('compute-recovery-ratio');
    }
    prevIncubatedRef.current = state.incubated;
    prevCountedRef.current = s2Done;
  }, [state, lang, markStepDone]);

  // ==================== TRACK SELECT ====================
  const handleSelectTrack = useCallback((trackId: GptTrackId) => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    const q = resolveGptQueryParams();
    setState(selectGptTrack(trackId, q.scenario));
    setEvaluation(null);
    setResultModalOpen(false);
  }, [diagnostics]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleAttachTip = useCallback(() => {
    setState((prev) => {
      const res = attachGptTip(prev);
      if (res.event === 'attached') {
        labAudio.playPipetteSnap();
        showToast(
          'info',
          { ar: 'تم تركيب قمع معقّم (100 µL) ✓ — اسحب 0.1 mL من قارورة اللقاح.', en: 'Sterile 100 µL tip attached ✓ — aspirate 0.1 mL from ATCC vial.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleAspirate = useCallback(() => {
    setState((prev) => {
      const res = aspirateGptInoculum(prev);
      if (res.event === 'aspirated') {
        labAudio.playLiquidDrop();
        showToast(
          'success',
          { ar: 'تم سحب 0.1 mL (≤ 100 CFU) ✓ — قطّر في مركز الدفعة الجديدة أو المرجعية.', en: 'Aspirated 0.1 mL (≤ 100 CFU) ✓ — dispense onto Test or Control plate.' }
        );
      } else if (res.event === 'tip-reused') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
        if (shouldShowAlert) {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'تحذير SOP: أعدت استخدام قمع مستعمل! تخلّص دائماً من القمع وركّب قمعاً جديداً.', en: 'SOP warning: Reused a used tip! Always eject used tips and attach a fresh tip.' }
          );
        } else {
          labAudio.playLiquidDrop();
        }
      }
      return res.state;
    });
  }, [showToast, logMistakeByCode, shouldShowAlert]);

  const handleDispensePlate = useCallback(
    (plateId: GptPlateId) => {
      setState((prev) => {
        const res = dispenseGptOntoPlate(prev, plateId);
        if (res.event === 'dispensed') {
          labAudio.playLiquidDrop();
          showToast(
            'success',
            { ar: `تم تقطير 0.1 mL على ${plateId === 'test' ? 'الدفعة الجديدة' : 'الدفعة المرجعية'} ✓ — تخلّص من القمع الآن.`, en: `Dispensed 0.1 mL onto ${plateId === 'test' ? 'Test Batch' : 'Control Batch'} ✓ — eject used tip.` }
          );
        } else if (res.event === 'neg-control-error') {
          logMistakeByCode?.('gpt-neg-control-inoculated', {
            severity: 'critical',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تم تلقيح طبق الشاهد السالب (Negative Control) بلقاح التحدي البكتيري/الفطري.',
              en: 'The uninoculated Negative Control plate was dosed with challenge inoculum.',
            },
            whyThisHappened: {
              ar: 'الشاهد السالب يثبت عقامة دفعة الوسط الجديدة؛ تلويثه يُبطل الاختبار ويرفض التشغيلة.',
              en: 'The Negative Control verifies baseline agar sterility; inoculating it produces false contamination and invalidates GPT.',
            },
            whatIsCorrect: {
              ar: 'لقّح فقط طبقي الدفعة الجديدة (Test) والدفعة المرجعية (Control) واترك الشاهد السالب معقماً.',
              en: 'Dispense inoculum strictly onto Test Batch and Reference Control plates, leaving Negative Control untouched.',
            },
          });
          if (shouldShowAlert) {
            labAudio.playError();
            showToast(
              'error',
              { ar: 'خطأ بروتوكول! لا يجوز تلقيح الشاهد السالب (Negative Control) أبداً!', en: 'Protocol Error! Never inoculate the Negative Control plate!' }
            );
          } else {
            labAudio.playLiquidDrop();
          }
        }
        return res.state;
      });
    },
    [showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleEjectTip = useCallback(() => {
    setState((prev) => {
      const res = ejectGptTip(prev);
      if (res.event === 'ejected') {
        labAudio.playClick();
        showToast(
          'info',
          { ar: 'تم التخلص من القمع المستعمل ✓', en: 'Ejected used tip cleanly ✓' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleGrabFreshSpreader = useCallback(() => {
    labAudio.playPipetteSnap();
    setState((prev) => grabFreshGptSpreader(prev));
    showToast(
      'success',
      { ar: 'تم أخذ ناشر L معقّم جديد ✓', en: 'Fresh sterile L-spreader ready ✓' }
    );
  }, [isAr, showToast]);

  const handleSpreadPlate = useCallback(
    (plateId: GptPlateId, deltaPct: number) => {
      setState((prev) => {
        const res = spreadGptPlate(prev, plateId, deltaPct);
        if (res.event === 'completed') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: `اكتمل النشر المتجانس على ${plateId === 'test' ? 'الدفعة الجديدة' : 'الدفعة المرجعية'} (100%) ✓`, en: `Uniform spreading complete on ${plateId === 'test' ? 'Test Batch' : 'Control Batch'} (100%) ✓` }
          );
        } else if (res.event === 'neg-control-error') {
          logMistakeByCode?.('gpt-neg-control-inoculated', {
            severity: 'critical',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تمت ملامسة الشاهد السالب بناشر L الملوث باللقاح.',
              en: 'The Negative Control plate was touched with an inoculum-bearing L-spreader.',
            },
            whyThisHappened: {
              ar: 'نقل الخلايا إلى الشاهد السالب يفشل شرط 0 CFU ويُبطل صلاحية اختبار GPT.',
              en: 'Transferring cells onto the Negative Control violates the 0 CFU sterility check.',
            },
            whatIsCorrect: {
              ar: 'أبقِ الشاهد السالب مغلقاً ومعقماً تماماً واستخدم ناشراً معقماً لكل طبق مُلقّح.',
              en: 'Keep the Negative Control completely untouched and use a fresh spreader per inoculated plate.',
            },
          });
          if (shouldShowAlert) {
            labAudio.playError();
            showToast(
              'error',
              { ar: 'لا تلمس الشاهد السالب بالناشر — يجب أن يبقى معقماً!', en: 'Do not touch the Negative Control with the spreader!' }
            );
          }
        } else if (res.event === 'spreader-reused') {
          logMistakeByCode?.('reused-contaminated-tip', {
            stepNumber: 1,
            whatWentWrong: {
              ar: 'أُعيد استخدام نفس ناشر L بين طبق الدفعة الجديدة وطبق الدفعة المرجعية.',
              en: 'The same L-spreader was reused across Test and Reference Control plates.',
            },
            whyThisHappened: {
              ar: 'إعادة استخدام الناشر تنقل اللقاح من طبق إلى آخر وتشوّه عدّ المستعمرات الفعلي في كل دفعة.',
              en: 'Reusing a spreader transfers inoculum between batches and distorts true recovery ratios.',
            },
            whatIsCorrect: {
              ar: 'استخدم ناشر L معقماً جديداً لكل طبق من أطباق الاختبار.',
              en: 'Grab a fresh sterile L-spreader for every individual plate.',
            },
          });
          if (shouldShowAlert) {
            labAudio.playError();
            showToast(
              'warning',
              { ar: 'ملاحظة: استخدم ناشراً معقماً جديداً لكل طبق لتفادي النقل المتبادل.', en: 'Note: Grab a fresh sterile L-spreader for each plate.' }
            );
          }
        }
        return res.state;
      });
    },
    [showToast, logMistakeByCode, shouldShowAlert]
  );

  const handleLoadPlateIncubator = useCallback(
    (plateId: GptPlateId) => {
      setState((prev) => {
        const res = loadGptPlateIntoIncubator(prev, plateId);
        if (res.event === 'loaded') {
          labAudio.playPipetteSnap();
        } else if (res.event === 'all-loaded') {
          labAudio.playSuccess();
          showToast(
            'info',
            { ar: `بدأ حضن الأطباق الثلاثة عند ${GPT_TRACKS[prev.trackId].incubationTempLabel}...`, en: `Incubating all 3 plates at ${GPT_TRACKS[prev.trackId].incubationTempLabel}...` }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  // ==================== SCENE 2 & 3 HANDLERS ====================
  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 2 }));
  }, []);

  const handleToggleColonyMark = useCallback((plateId: 'test' | 'control', colonyId: string) => {
    setState((prev) => toggleGptColonyMark(prev, plateId, colonyId));
  }, []);

  const handleClearMarks = useCallback((plateId: 'test' | 'control') => {
    setState((prev) => clearGptColonyMarks(prev, plateId));
  }, []);

  const handleOpticalScan = useCallback((plateId: 'test' | 'control') => {
    labAudio.playSterileChime();
    setState((prev) => opticalScanGptPlate(prev, plateId));
  }, []);

  const handleConfirmPlateCount = useCallback(
    (plateId: 'test' | 'control') => {
      setState((prev) => confirmGptPlateCount(prev, plateId));
    },
    []
  );

  const handleConfirmNegativeControl = useCallback(
    (observedSterile: boolean) => {
      labAudio.playClick();
      setState((prev) => confirmGptNegativeControl(prev, observedSterile));
    },
    []
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => ({ ...prev, activeScene: 3 }));
  }, []);

  const handleSelectRecoveryPct = useCallback((pct: number) => {
    labAudio.playClick();
    setState((prev) => selectGptRecoveryChoice(prev, pct));
  }, []);

  const handleSelectVerdict = useCallback((verdict: GptVerdictChoice) => {
    labAudio.playClick();
    setState((prev) => selectGptVerdict(prev, verdict));
  }, []);

  const handleSubmitVerdict = useCallback(() => {
    if (!isGptReadyToSubmit(state)) return;
    const res = evaluateGptRun(state);
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_gpt_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_gpt_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, pushOverlayHistory, lang, onCompleted, logMistakeByCode]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    const q = resolveGptQueryParams();
    setState(createInitialGptState(state.trackId, 'track-select', q.scenario));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [state.trackId, diagnostics]);

  const goalText = useMemo(() => {
    if (state.activeScene === 'track-select') {
      return isAr
        ? 'اختر مسار USP <61> (آغار TSA للبكتيريا أو SDA للفطريات)'
        : 'Select USP <61> GPT Track (TSA Bacterial or SDA Fungal)';
    }
    if (state.activeScene === 1) {
      return isAr
        ? `المرحلة 1: تلقيح \u20660.1 mL (≤ 100 CFU)\u2069 · نشر بناشر L · حضن \u2066${profile.incubationTempLabel}\u2069`
        : `Stage 1: 0.1 mL (≤ 100 CFU) Inoculation · L-Spreader · ${profile.incubationTempLabel} Incubation`;
    }
    if (state.activeScene === 2) {
      return isAr
        ? 'المرحلة 2: عدّ مستعمرات الدفعة الجديدة والمرجعية وفحص الشاهد السالب'
        : 'Stage 2: Quebec Colony Counter (Test & Control) & Negative Control Check';
    }
    return isAr
      ? 'المرحلة 3: حساب نسبة الاسترداد (\u206650%–200%\u2069) وإصدار قرار الإفراج عن الدفعة'
      : 'Stage 3: % Recovery Ratio (50%–200%) & QC Batch Disposition';
  }, [state.activeScene, isAr, profile.incubationTempLabel]);

  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }
    const rows: StudioComparisonRow[] = evaluation.rows.map((r, idx) => ({
      id: `gpt-row-${idx}`,
      parameter: r.label[lang],
      target: r.target[lang],
      yours: r.yours[lang],
      inSpec: r.inSpec,
      monoValues: r.monoValues,
    }));
    const diagnoses: StudioDiagnosisItem[] = evaluation.diagnoses.map((d, idx) => ({
      id: `gpt-diag-${idx}`,
      severity: d.severity,
      title: d.title[lang],
      body: d.body[lang],
    }));
    return { resultRows: rows, resultDiagnoses: diagnoses };
  }, [evaluation, lang]);

  const sceneSteps = [
    { id: 1, num: '1', ar: 'التلقيح والنشر', en: 'Inoculate & Spread' },
    { id: 2, num: '2', ar: 'عدّاد كيبيك', en: 'Quebec Counter' },
    { id: 3, num: '3', ar: 'الاسترداد والقرار', en: '% Recovery & QC' },
  ] as const;

  const numericScene = state.activeScene === 'track-select' ? 0 : state.activeScene;

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || resultModalOpen || labPadOpen || state.submitted) return null;

    if (state.activeScene === 'track-select') {
      return {
        stepKey: 'gpt-select-track',
        fromSelector: '[data-testid="gpt-select-track-tsa"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.activeScene === 1) {
      for (const pid of ['test', 'control'] as const) {
        const plate = state.plates[pid];
        if (!plate.dropletDeposited) {
          if (state.tipState === 'used') {
            return {
              stepKey: `gpt-s1-eject-${pid}`,
              fromSelector: '[data-testid="gpt-pipette"]',
              toSelector: '[data-testid="gpt-eject-bin"]',
              actionType: 'drag',
              label: isAr ? 'تخلّص هنا' : 'Eject here',
            };
          }
          if (state.tipState === 'none') {
            return {
              stepKey: `gpt-s1-tip-${pid}`,
              fromSelector: '[data-testid="gpt-pipette"]',
              toSelector: '[data-testid="gpt-tip-box"]',
              actionType: 'drag',
              label: isAr ? 'ركّب هنا' : 'Attach tip',
            };
          }
          if (state.tipState === 'sterile') {
            return {
              stepKey: `gpt-s1-asp-${pid}`,
              fromSelector: '[data-testid="gpt-pipette"]',
              toSelector: '[data-testid="gpt-inoculum-vial"]',
              actionType: 'drag',
              label: isAr ? 'اسحب هنا' : 'Aspirate here',
            };
          }
          return {
            stepKey: `gpt-s1-disp-${pid}`,
            fromSelector: '[data-testid="gpt-pipette"]',
            toSelector: `[data-testid="gpt-plate-${pid}"]`,
            actionType: 'drag',
            label: isAr ? 'اسكب هنا' : 'Dispense here',
          };
        }
        if (!plate.spreadDone) {
          const needsFresh =
            (pid === 'control' && state.spreaderState === 'used_test') ||
            (pid === 'test' && state.spreaderState === 'used_control');
          if (needsFresh) {
            return {
              stepKey: `gpt-s1-fresh-spreader-${pid}`,
              fromSelector: '[data-testid="gpt-fresh-spreader"]',
              actionType: 'tap',
              label: isAr ? 'موزّع جديد' : 'Fresh spreader',
            };
          }
          return {
            stepKey: `gpt-s1-spread-${pid}`,
            fromSelector: '[data-testid="gpt-spreader"]',
            toSelector: `[data-testid="gpt-plate-${pid}"]`,
            actionType: 'drag',
            label: isAr ? 'انشر هنا' : 'Spread here',
          };
        }
      }
      const unincPlate = (['test', 'control', 'negative'] as const).find(
        (pid) => !state.plates[pid].inIncubator
      );
      if (unincPlate) {
        return {
          stepKey: `gpt-s1-inc-${unincPlate}`,
          fromSelector: `[data-testid="gpt-plate-${unincPlate}"]`,
          toSelector: '[data-testid="gpt-incubator"]',
          actionType: 'drag',
          label: isAr ? 'أفلت هنا' : 'Drop here',
        };
      }
      if (!state.incubated) {
        return {
          stepKey: 'gpt-s1-incubate',
          fromSelector: '[data-testid="gpt-incubator"]',
          actionType: 'tap',
          label: isAr ? 'اضغط هنا' : 'Incubate here',
        };
      }
      return {
        stepKey: 'gpt-s1-next',
        fromSelector: '[data-testid="gpt-next-scene2"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.activeScene === 2) {
      if (state.plates.test.confirmedCount === null) {
        return {
          stepKey: 'gpt-s2-count-test',
          fromSelector: '[data-testid="gpt-count-card-test"]',
          actionType: 'tap',
          label: isAr ? 'عدّ الطبق' : 'Count plate',
        };
      }
      if (state.plates.control.confirmedCount === null) {
        return {
          stepKey: 'gpt-s2-count-control',
          fromSelector: '[data-testid="gpt-count-card-control"]',
          actionType: 'tap',
          label: isAr ? 'عدّ الطبق' : 'Count plate',
        };
      }
      if (state.negativeObservedSterile === null) {
        return {
          stepKey: 'gpt-s2-count-neg',
          fromSelector: '[data-testid="gpt-count-card-negative"]',
          actionType: 'tap',
          label: isAr ? 'افحص الضابط' : 'Inspect control',
        };
      }
      return {
        stepKey: 'gpt-s2-next',
        fromSelector: '[data-testid="gpt-next-scene3"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (state.selectedRecoveryPct === null) {
      return {
        stepKey: 'gpt-s3-recovery',
        fromSelector: '[data-testid="gpt-summary-test-cfu"]',
        actionType: 'tap',
        label: isAr ? 'اختر الاسترداد' : 'Pick % recovery',
      };
    }
    if (state.selectedVerdict === null) {
      return {
        stepKey: 'gpt-s3-verdict',
        fromSelector: '[data-testid="gpt-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'gpt-s3-submit',
      fromSelector: '[data-testid="gpt-submit-verdict"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [
    isExamMode,
    resultModalOpen,
    labPadOpen,
    isAr,
    state.submitted,
    state.activeScene,
    state.plates,
    state.tipState,
    state.spreaderState,
    state.incubated,
    state.negativeObservedSterile,
    state.selectedRecoveryPct,
    state.selectedVerdict,
  ]);

  return (
    <div
      data-testid="gpt-workbench"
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
        backTestId="gpt-back-btn"
        resetTestId="gpt-reset-btn"
        goalTestId="gpt-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="gpt-labpad-btn"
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
      {state.activeScene !== 'track-select' && (
        <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
            {sceneSteps.map((step) => {
              const isCurrent = numericScene === step.id;
              const isPast = numericScene > step.id;
              return (
                <div
                  key={step.id}
                  data-testid={`gpt-step-${step.id}`}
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
          data-testid="gpt-toast"
          className={`fixed bottom-3 sm:bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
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
        {state.activeScene === 'track-select' && (
          <div className="flex-1 min-h-0 overflow-y-auto pb-8 flex items-start sm:items-center justify-center">
            <div className="w-full max-w-4xl mx-auto py-3 space-y-5">
              <div className="text-center space-y-1.5">
                <div className="text-xs font-extrabold text-sky-700 tracking-wide">
                  USP &lt;61&gt; · USP &lt;71&gt; · ISO 11133
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {isAr
                    ? 'اختبار إنماء الأوساط الغذائية (Growth Promotion Test)'
                    : 'Growth Promotion Test of Culture Media (GPT)'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto">
                  {isAr
                    ? 'اختر مسار الدستور الدوائي لبدء التحقق من كفاءة دفعة وسط غذائي جديدة باستخدام لقاح معياري (≤ 100 CFU) ومعامل استرداد 50%–200%:'
                    : 'Choose an official pharmacopoeial media track to qualify a new culture media batch with ≤ 100 CFU ATCC inoculum and 50%–200% recovery:'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['tsa', 'sda'] as const).map((tid) => {
                  const t = GPT_TRACKS[tid];
                  return (
                    <button
                      key={tid}
                      type="button"
                      data-testid={`gpt-select-track-${tid}`}
                      onClick={() => handleSelectTrack(tid)}
                      className="group text-start rounded-2xl bg-white border-2 border-slate-200 hover:border-sky-500 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-sky-700">
                            {t.categoryLabel[lang]}
                          </span>
                          <span
                            dir="ltr"
                            className="font-lab-mono text-xs font-extrabold text-slate-700"
                          >
                            {t.mediumCode} · {t.atccCode}
                          </span>
                        </div>

                        <div>
                          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">
                            {t.mediumName[lang]}
                          </h2>
                          <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1">
                            {isAr ? 'السلالة المرجعية: ' : 'Reference Strain: '}
                            <span className="text-slate-900">{t.strainDisplay[lang]}</span>
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 font-semibold">
                              {isAr ? 'ظروف الحضن:' : 'Incubation:'}
                            </span>
                            <span dir="ltr" className="font-lab-mono font-bold text-slate-900">
                              {t.incubationTempLabel} · {t.incubationWindowLabel[lang]}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 font-semibold">
                              {isAr ? 'شرط اللقاح:' : 'Inoculum:'}
                            </span>
                            <span dir="ltr" className="font-lab-mono font-bold text-amber-700">
                              ≤ 100 CFU / 0.1 mL
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                            {isAr ? 'سلالات دستورية أخرى: ' : 'Other USP <61> strains: '}
                            <span dir="ltr">{t.additionalStrains}</span>
                          </div>
                        </div>
                      </div>

                      <div className="w-full py-2.5 px-4 rounded-xl bg-slate-900 group-hover:bg-sky-600 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          {isAr
                            ? `بدء اختبار ${t.mediumCode}`
                            : `Start ${t.mediumCode} Qualification`}
                        </span>
                        <ForwardIcon className="w-4 h-4 shrink-0" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {state.activeScene === 1 && (
          <GptScene1Inoculation
            lang={lang}
            state={state}
            onAttachTip={handleAttachTip}
            onAspirate={handleAspirate}
            onDispensePlate={handleDispensePlate}
            onEjectTip={handleEjectTip}
            onGrabFreshSpreader={handleGrabFreshSpreader}
            onSpreadPlate={handleSpreadPlate}
            onLoadPlateIncubator={handleLoadPlateIncubator}
            onAdvanceToScene2={handleAdvanceToScene2}
          />
        )}

        {state.activeScene === 2 && (
          <GptScene2Counting
            lang={lang}
            state={state}
            onToggleColonyMark={handleToggleColonyMark}
            onClearMarks={handleClearMarks}
            onOpticalScan={handleOpticalScan}
            onConfirmPlateCount={handleConfirmPlateCount}
            onConfirmNegativeControl={handleConfirmNegativeControl}
            onAdvanceToScene3={handleAdvanceToScene3}
          />
        )}

        {state.activeScene === 3 && (
          <GptScene3Verdict
            lang={lang}
            state={state}
            onSelectRecoveryPct={handleSelectRecoveryPct}
            onSelectVerdict={handleSelectVerdict}
            onSubmitVerdict={handleSubmitVerdict}
            onBackToCounting={() => setState((prev) => ({ ...prev, activeScene: 2 }))}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <GptLabPadModal
        open={labPadOpen}
        lang={lang}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="growth-promotion-test"
          testId="gpt-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? `+${GPT_XP_REWARD} XP` : undefined}
          title={
            evaluation.passed
              ? isAr
                ? `تقرير اختبار إنماء الأوساط معتمد (${evaluation.expectedRecoveryPct.toFixed(1)}%)`
                : `GPT Media Qualification Report Verified (${evaluation.expectedRecoveryPct.toFixed(1)}%)`
              : isAr
              ? 'راجع عدّ المستعمرات أو حساب نسبة الاسترداد أو قرار الدفعة'
              : 'Review Colony Counts, % Recovery or QC Batch Disposition'
          }
          subtitle={
            isAr
              ? `USP <61> / ISO 11133 · ${profile.mediumCode} · ${profile.primaryStrain} (${profile.atccCode})`
              : `USP <61> / ISO 11133 · ${profile.mediumCode} · ${profile.primaryStrain} (${profile.atccCode})`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={{
            standardCode: 'USP <61> · USP <71> · ISO 11133',
            standardTitle: {
              ar: 'اختبار كفاءة إنماء الأوساط الغذائية (Growth Promotion Test of Culture Media)',
              en: 'Growth Promotion Test of Aerobes, Yeasts & Molds (Culture Media QC)',
            },
            summary: {
              ar: 'تُختبر كل دفعة جديدة من TSA و SDA بلقاح معياري (≤ 100 CFU / 0.1 mL) بالتوازي مع دفعة مرجعية معتمدة وشاهد سالب غير ملقّح؛ وتُقبل الدفعة فقط عند تحقيق استرداد 50%–200% وخلو الشاهد السالب تماماً (0 CFU).',
              en: 'Every new TSA or SDA lot is challenged with ≤ 100 CFU / 0.1 mL alongside a previously approved batch and uninoculated negative control; release requires 50%–200% recovery (factor of 2) and strictly 0 CFU sterility.',
            },
            whyWeTest: {
              ar: 'يضمن اختبار GPT عدم إعطاء نتائج سلبية كاذبة في فحوصات العقامة (USP <71>) والتعداد الميكروبي (USP <61>) نتيجة تلف الوسط الغذائي أو فرط تعقيمه.',
              en: 'GPT prevents false-negative sterility (USP <71>) and microbial enumeration (USP <61>) results caused by degraded, inhibited, or over-autoclaved culture media.',
            },
            industries: {
              ar: 'مختبرات مراقبة الجودة الدوائية · تصنيع الأوساط الغذائية · مختبرات الأغذية والمياه',
              en: 'Pharmaceutical QC Labs · Culture Media Manufacturing · Food & Water Microbiology',
            },
          }}
          retryLabel={isAr ? 'دفعة وسط غذائي جديدة عشوائية' : 'New Random Media Batch'}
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
        testId="gpt-ghost-cue"
      />
    </div>
  );
}

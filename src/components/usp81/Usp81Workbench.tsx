import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, FlaskConical, Microscope, ShieldCheck } from 'lucide-react';
import {
  USP81_ASSAY_PROFILES,
  USP81_COMPENDIAL_REFERENCE,
  USP81_STOCK_VOLUME_ML,
  Usp81AssayMode,
  Usp81DilutionSource,
  Usp81DilutionTarget,
  Usp81Evaluation,
  Usp81PlateOrientation,
  Usp81State,
  Usp81VerdictChoice,
  Usp81WellId,
  advanceToPipettingScene,
  advanceToPotencyScene,
  advanceToPunchingScene,
  advanceToSerialDilutionScene,
  areAllDilutionsPrepared,
  areAllWellsFilled,
  areAllWellsPunchedAndCleared,
  aspirateDilutionSource,
  aspirateFromVial,
  attachDilutionTip,
  attachSterileTip,
  createInitialUsp81State,
  discardAgarPlug,
  dispenseDilutionTarget,
  dispenseIntoWell,
  dispensePowderIncrement,
  ejectDilutionTip,
  ejectPipetteTip,
  evaluateUsp81Run,
  getUsp81Profile,
  isReadyToSubmitUsp81,
  isSeedAgarTempInSpec,
  isStockSolutionReady,
  isWeightInSpec,
  logUsp81ZoneMm,
  placeBoatOnBalance,
  pourDiluentIntoFlask,
  punchAgarWell,
  selectUsp81AssayMode,
  selectUsp81PotencyChoice,
  selectUsp81Verdict,
  setPlateOrientation,
  setSeedAgarTempC,
  startUsp81Incubation,
  stepUsp81Incubation,
  swirlVolumetricFlask,
  tareAnalyticalBalance,
  transferPowderToFlask,
} from '../../engine/usp81Engine';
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
import { Usp81LabPadModal } from './Usp81LabPadModal';
import { Usp81Scene1Weighing } from './Usp81Scene1Weighing';
import { Usp81Scene2Dilution } from './Usp81Scene2Dilution';
import { Usp81Scene1Punching } from './Usp81Scene1Punching';
import { Usp81Scene2Pipetting } from './Usp81Scene2Pipetting';
import { Usp81Scene3Potency } from './Usp81Scene3Potency';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';

export interface Usp81WorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

/**
 * Complete End-to-End 4-Scene Pharmacopoeial QC Simulation:
 * Microbiological Assay of Antibiotics & Antifungals (USP <81> / Ph. Eur. 2.7.2).
 * Note: USP <81> formally specifies stainless-steel/porcelain cylinders (cylinder-plate);
 * punched Ø 8 mm agar wells/cavities are explicitly recognized in Ph. Eur. 2.7.2 & adapted QC assays.
 * - Official Tracks:
 *   1) Antibacterial: Gentamicin · S. epidermidis ATCC 12228 · Medium No. 11 (pH 8.0) · Buffer No. 3 (pH 8.0) · 32–35 °C (16–18 h)
 *   2) Antifungal: Nystatin · S. cerevisiae ATCC 2601 · Medium No. 19 (pH 6.0) · DMF -> Buffer No. 6 (pH 6.0) · 29–31 °C (18–24 h)
 * - 4 Hands-On Kinetic Scenes:
 *   1) RS Potency/LOD-Corrected Weighing & 100 mL Stock Solution (400 µg/mL)
 *   2) 2+2 Dilution Series (RS Stock -> S2 20 -> S1 10; Sample U2 20 -> U1 10 µg/mL)
 *   3) Seed Agar Temp (48–50 °C), Ø 8 mm Wells, 100 µL Dosing & Flat Upright Incubation
 *   4) 0.1 mm Caliper, Ph. Eur. 2.7.2 2+2 Parallel-Line Plot & Potency Verdict
 */
export function Usp81Workbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: Usp81WorkbenchProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [state, setState] = useState<Usp81State>(() =>
    createInitialUsp81State('antibacterial', 'mode-select')
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<Usp81Evaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);

  const profile = getUsp81Profile(state.mode);

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (
      isExamMode ||
      resultModalOpen ||
      labPadOpen ||
      state.submitted ||
      state.scene === 'mode-select'
    ) {
      return null;
    }

    if (state.scene === 'weighing-stock') {
      if (!state.boatOnPan) {
        return {
          stepKey: 'usp81-s1-boat',
          fromSelector: '[data-testid="usp81-weigh-boat"]',
          toSelector: '[data-testid="usp81-analytical-balance"]',
          actionType: 'drag',
          label: isAr ? 'ضع قارب الوزن' : 'Place weigh boat',
        };
      }
      if (!state.tared) {
        return {
          stepKey: 'usp81-s1-tare',
          fromSelector: '[data-testid="usp81-balance-tare"]',
          actionType: 'tap',
          label: isAr ? 'صفّر الميزان' : 'Tare balance',
        };
      }
      if (state.weighedMg < profile.targetWeightMg - profile.weightToleranceMg) {
        return {
          stepKey: 'usp81-s1-weigh',
          fromSelector: '[data-testid="usp81-spatula"]',
          toSelector: '[data-testid="usp81-weigh-boat"]',
          actionType: 'drag',
          label: isAr
            ? `زن ${profile.targetWeightMg.toFixed(1)} مغ`
            : `Weigh ${profile.targetWeightMg.toFixed(1)} mg`,
        };
      }
      if (!state.powderInFlask) {
        return {
          stepKey: 'usp81-s1-flask',
          fromSelector: '[data-testid="usp81-weigh-boat"]',
          toSelector: '[data-testid="usp81-volumetric-flask"]',
          actionType: 'drag',
          label: isAr ? 'انقل للدورق' : 'Transfer to flask',
        };
      }
      if (state.diluentVolMl < 100) {
        return {
          stepKey: 'usp81-s1-diluent',
          fromSelector: '[data-testid="usp81-diluent-bottle"]',
          toSelector: '[data-testid="usp81-volumetric-flask"]',
          actionType: 'drag',
          label: isAr ? 'أكمل لـ 100 مل' : 'Fill to 100 mL',
        };
      }
      if (!state.stockReady) {
        return {
          stepKey: 'usp81-s1-swirl',
          fromSelector: '[data-testid="usp81-volumetric-flask"]',
          actionType: 'tap',
          label: isAr ? 'رجّ للذوبان' : 'Swirl to dissolve',
        };
      }
      return {
        stepKey: 'usp81-s1-next',
        fromSelector: '[data-testid="usp81-proceed-dilution-btn"]',
        actionType: 'tap',
        label: isAr ? 'إلى التخفيف' : '2+2 Dilutions',
      };
    }

    if (state.scene === 'serial-dilution') {
      const steps: readonly {
        target: Usp81DilutionTarget;
        source: Usp81DilutionSource;
      }[] = [
        { target: 'S2', source: 'STOCK' },
        { target: 'S1', source: 'S2' },
        { target: 'U1', source: 'U2' },
      ];
      const nextStep = steps.find((s) => !state.preparedStandards[s.target]);
      if (!nextStep) {
        return {
          stepKey: 'usp81-s2-next',
          fromSelector: '[data-testid="usp81-proceed-plate-btn"]',
          actionType: 'tap',
          label: isAr ? 'إلى التثقيب' : 'To punching',
        };
      }
      if (!state.dilutionTipAttached) {
        return {
          stepKey: `usp81-dil-tip-${nextStep.target}`,
          fromSelector: '[data-testid="usp81-dil-pipette"]',
          toSelector: '[data-testid="usp81-dil-tip-box"]',
          actionType: 'drag',
          label: isAr ? 'ركّب رأساً' : 'Mount tip',
        };
      }
      if (
        state.dilutionTipUsedFor !== null &&
        state.dilutionTipUsedFor !== nextStep.source
      ) {
        return {
          stepKey: `usp81-dil-eject-${nextStep.target}`,
          fromSelector: '[data-testid="usp81-dil-pipette"]',
          toSelector: '[data-testid="usp81-dil-eject-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص من الرأس' : 'Eject tip',
        };
      }
      if (state.dilutionLoadedSource !== nextStep.source) {
        return {
          stepKey: `usp81-dil-asp-${nextStep.target}`,
          fromSelector: '[data-testid="usp81-dil-pipette"]',
          toSelector:
            nextStep.source === 'STOCK' || nextStep.source === 'U2'
              ? `[data-testid="usp81-dil-source-${nextStep.source}"]`
              : `[data-testid="usp81-dil-tube-${nextStep.source}"]`,
          actionType: 'drag',
          label: isAr ? 'اسحب المحلول' : 'Aspirate',
        };
      }
      return {
        stepKey: `usp81-dil-disp-${nextStep.target}`,
        fromSelector: '[data-testid="usp81-dil-pipette"]',
        toSelector: `[data-testid="usp81-dil-tube-${nextStep.target}"]`,
        actionType: 'drag',
        label: isAr ? 'وزّع بالأنبوب' : 'Dispense',
      };
    }

    if (state.scene === 'punching') {
      if (state.borerCarryingPlugFor !== null) {
        return {
          stepKey: 'usp81-punch-discard',
          fromSelector: '[data-testid="usp81-cork-borer"]',
          toSelector: '[data-testid="usp81-plug-waste-dish"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص من السدادة' : 'Discard plug',
        };
      }
      if (state.punchedWells.length < 4) {
        return {
          stepKey: `usp81-punch-${state.punchedWells.length}`,
          fromSelector: '[data-testid="usp81-cork-borer"]',
          actionType: 'tap',
          label: isAr ? 'اثقب 4 آبار' : 'Punch 4 wells',
        };
      }
      return {
        stepKey: 'usp81-punch-next',
        fromSelector: '[data-testid="usp81-proceed-scene2-btn"]',
        actionType: 'tap',
        label: isAr ? 'إلى التقطير' : 'To pipetting',
      };
    }

    if (state.scene === 'pipetting-incubation') {
      const nextWell = state.punchedWells.find((w) => w.filledFromVial === null);
      if (nextWell) {
        if (!state.tipAttached) {
          return {
            stepKey: `usp81-pip-tip-${nextWell.id}`,
            fromSelector: '[data-testid="usp81-micropipette"]',
            toSelector: '[data-testid="usp81-tip-box"]',
            actionType: 'drag',
            label: isAr ? 'ركّب رأساً' : 'Mount tip',
          };
        }
        if (
          state.tipUsedForVial !== null &&
          state.tipUsedForVial !== nextWell.id
        ) {
          return {
            stepKey: `usp81-pip-eject-${nextWell.id}`,
            fromSelector: '[data-testid="usp81-micropipette"]',
            toSelector: '[data-testid="usp81-eject-bin"]',
            actionType: 'drag',
            label: isAr ? 'تخلّص من الرأس' : 'Eject tip',
          };
        }
        if (state.loadedVial !== nextWell.id) {
          return {
            stepKey: `usp81-pip-asp-${nextWell.id}`,
            fromSelector: '[data-testid="usp81-micropipette"]',
            toSelector: `[data-testid="usp81-vial-${nextWell.id}"]`,
            actionType: 'drag',
            label: isAr ? 'اسحب العينة' : 'Aspirate vial',
          };
        }
        return {
          stepKey: `usp81-pip-disp-${nextWell.id}`,
          fromSelector: '[data-testid="usp81-micropipette"]',
          toSelector: `[data-testid="usp81-s2-well-${nextWell.id}"]`,
          actionType: 'drag',
          label: isAr ? 'قطّر بالبئر' : 'Dispense well',
        };
      }
      if (!state.plateInIncubator) {
        return {
          stepKey: 'usp81-incubate-plate',
          fromSelector: '[data-testid="usp81-filled-plate-draggable"]',
          toSelector: '[data-testid="usp81-incubator-bay"]',
          actionType: 'drag',
          label: isAr ? 'أدخل الحاضنة' : 'Incubate plate',
        };
      }
      if (state.incubationComplete) {
        return {
          stepKey: 'usp81-to-potency',
          fromSelector: '[data-testid="usp81-proceed-scene3-btn"]',
          actionType: 'tap',
          label: isAr ? 'قس الهالات' : 'Measure zones',
        };
      }
      return null;
    }

    const firstUnlogged = (['S1', 'S2', 'U1', 'U2'] as const).find(
      (id) => state.loggedMm[id] === null
    );
    if (firstUnlogged) {
      return {
        stepKey: `usp81-log-${firstUnlogged}`,
        fromSelector: `[data-testid="usp81-log-btn-${firstUnlogged}"]`,
        actionType: 'tap',
        label: isAr ? 'سجّل القطر (0.1 مم)' : 'Log zone (0.1 mm)',
      };
    }
    if (state.selectedVerdict === null) {
      return {
        stepKey: 'usp81-verdict',
        fromSelector: '[data-testid="usp81-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'usp81-submit',
      fromSelector: '[data-testid="usp81-submit-verdict-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [isExamMode, resultModalOpen, labPadOpen, isAr, profile.targetWeightMg, profile.weightToleranceMg, state]);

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

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'usp81_overlay'),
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

  // Accelerated incubation loop (18 h for Gentamicin at 35 °C; 24 h for Nystatin at 30 °C)
  useEffect(() => {
    if (
      state.scene !== 'pipetting-incubation' ||
      !state.incubationStarted ||
      state.incubationComplete
    ) {
      return;
    }
    const stepHours = profile.incubationHours / 18;
    const timer = window.setInterval(() => {
      setState((prev) => stepUsp81Incubation(prev, stepHours));
    }, 115);
    return () => window.clearInterval(timer);
  }, [
    state.scene,
    state.incubationStarted,
    state.incubationComplete,
    profile.incubationHours,
  ]);

  // Milestone voice & audio cues across all 4 scenes
  const prevStockDoneRef = useRef(false);
  const prevDilutionsDoneRef = useRef(false);
  const prevPunchedDoneRef = useRef(false);
  const prevIncubatedDoneRef = useRef(false);

  useEffect(() => {
    const stockDone = isStockSolutionReady(state);
    const dilutionsDone = areAllDilutionsPrepared(state);
    const punchedDone = areAllWellsPunchedAndCleared(state);

    if (stockDone && !prevStockDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_usp81_stock_ready', lang);
    }
    if (dilutionsDone && !prevDilutionsDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_usp81_dilutions_ready', lang);
    }
    if (punchedDone && !prevPunchedDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_usp81_punched', lang);
    }
    if (state.incubationComplete && !prevIncubatedDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_usp81_incubated', lang);
    }

    prevStockDoneRef.current = stockDone;
    prevDilutionsDoneRef.current = dilutionsDone;
    prevPunchedDoneRef.current = punchedDone;
    prevIncubatedDoneRef.current = state.incubationComplete;
  }, [state, lang]);

  const allPunched = areAllWellsPunchedAndCleared(state);
  const allFilled = areAllWellsFilled(state);

  useEffect(() => {
    if (
      allFilled ||
      state.incubationStarted ||
      state.scene === 'potency'
    ) {
      markStepDone?.('dose-2plus2-wells');
    }
    if (state.incubationComplete || state.scene === 'potency') {
      markStepDone?.('incubate-zones');
    }
    if (state.submitted) {
      markStepDone?.('measure-compute-potency');
    }
  }, [
    allFilled,
    markStepDone,
    state.incubationStarted,
    state.incubationComplete,
    state.scene,
    state.submitted,
  ]);

  // ==================== HANDLERS ====================
  const handleChooseMode = useCallback(
    (mode: Usp81AssayMode) => {
      labAudio.playClick();
      diagnostics?.resetDiagnostics();
      setState(selectUsp81AssayMode(mode));
      setEvaluation(null);
      setResultModalOpen(false);
      setToast(null);
    },
    [diagnostics]
  );

  // --- Scene 1: Analytical Weighing & Stock Solution ---
  const handlePlaceBoat = useCallback(() => {
    setState((prev) => placeBoatOnBalance(prev));
    showToast(
      'info',
      { ar: 'تم وضع قارب الوزن على الكفة — اضغط زر TARE على الميزان لتصفير القراءة (0.0000 g).', en: 'Weighing boat placed on pan — press the hardware TARE key to zero (0.0000 g).' }
    );
  }, [isAr, showToast]);

  const handleTareBalance = useCallback(() => {
    setState((prev) => tareAnalyticalBalance(prev));
    showToast(
      'success',
      {
        ar: `تم التصفير (0.0000 g) ✓ — اغرف المعيار المرجعي (${profile.certifiedPotencyUgPerMg} µg/mg · LOD ${profile.moisturePct}%) بالملوق وزن ${profile.targetWeightMg.toFixed(1)} mg (±${profile.weightToleranceMg.toFixed(1)} mg).`,
        en: `Balance tared to 0.0000 g ✓ — weigh potency-corrected RS (${profile.certifiedPotencyUgPerMg} µg/mg · LOD ${profile.moisturePct}%): target ${profile.targetWeightMg.toFixed(1)} mg (±${profile.weightToleranceMg.toFixed(1)} mg).`,
      }
    );
  }, [profile.certifiedPotencyUgPerMg, profile.moisturePct, profile.targetWeightMg, profile.weightToleranceMg, showToast]);

  const handleDispensePowder = useCallback(() => {
    let out = dispensePowderIncrement(state);
    setState((prev) => {
      const res = dispensePowderIncrement(prev);
      out = res;
      return res.nextState;
    });
    return out.status;
  }, [state]);

  const handleTransferPowder = useCallback(() => {
    let out = transferPowderToFlask(state);
    setState((prev) => {
      const res = transferPowderToFlask(prev);
      out = res;
      return res.nextState;
    });
    if (out.status === 'transferred') {
      showToast(
        'success',
        { ar: `تم نقل المعيار الموزون إلى الدورق الحجمي 100 mL ✓ — أضف ${profile.diluentBottleShortAr} حتى العلامة.`, en: `Weighed Reference Standard transferred to 100 mL flask ✓ — bring to volume with ${profile.diluentBottleShortEn}.` }
      );
    }
    return out.status;
  }, [state, isAr, profile.diluentBottleShortAr, profile.diluentBottleShortEn, showToast]);

  const handlePourDiluent = useCallback(
    (deltaMl: number) => {
      let out = pourDiluentIntoFlask(state, deltaMl);
      setState((prev) => {
        const res = pourDiluentIntoFlask(prev, deltaMl);
        out = res;
        return res.nextState;
      });
      if (out.status === 'filled') {
        showToast(
          'info',
          { ar: 'وصل السائل إلى علامة 100 mL ✓ — اسحب الدورق يميناً ويساراً بلطف لإذابة المحلول الأم.', en: 'Meniscus reached 100 mL calibration mark ✓ — swirl flask gently to dissolve Stock Solution.' }
        );
      }
      return out.status;
    },
    [state, isAr, showToast]
  );

  const handleSwirlFlask = useCallback((deltaProgress: number) => {
    setState((prev) => swirlVolumetricFlask(prev, deltaProgress));
  }, []);

  const handleProceedToDilution = useCallback(() => {
    setState((prev) => advanceToSerialDilutionScene(prev));
  }, []);

  // --- Scene 2: 1:2 Serial Dilution Series ---
  const handleAttachDilutionTip = useCallback(() => {
    setState((prev) => attachDilutionTip(prev));
    showToast(
      'info',
      { ar: 'تم تثبيت طرف معقم جديد — اسحب من المحلول المصدر لتنفيذ التخفيف.', en: 'Fresh sterile tip attached — aspirate from the source solution.' }
    );
  }, [isAr, showToast]);

  const handleEjectDilutionTip = useCallback(() => {
    setState((prev) => ejectDilutionTip(prev));
    showToast(
      'success',
      { ar: 'تم التخلص من الطرف المستعمل ✓ — التقط طرفاً جديداً للتخفيف التالي.', en: 'Used tip ejected ✓ — attach a fresh sterile tip for the next dilution.' }
    );
  }, [isAr, showToast]);

  const handleAspirateDilutionSource = useCallback(
    (source: Usp81DilutionSource) => {
      let out = aspirateDilutionSource(state, source);
      setState((prev) => {
        const res = aspirateDilutionSource(prev, source);
        out = res;
        return res.nextState;
      });
      if (out.status === 'aspirated') {
        const nextTube =
          source === 'STOCK'
            ? 'S2 (20 µg/mL)'
            : source === 'S2'
              ? 'S1 (10 µg/mL)'
              : 'U1 (10 µg/mL*)';
        showToast(
          'info',
          { ar: `تم السحب من ${source} — فرّغ الآن في الأنبوب ${nextTube}.`, en: `Aspirated from ${source} — dispense into tube ${nextTube}.` }
        );
      } else if (out.status === 'no-tip') {
        logMistakeByCode?.('no-sterile-tip', { stepNumber: 1 });
      } else if (out.status === 'carryover-contamination') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
      } else if (out.status === 'source-not-ready') {
        logMistakeByCode?.('usp81-dilution-order', {
          stepNumber: 1,
          severity: 'major',
          whatWentWrong: {
            ar: `تمت محاولة السحب من المحلول ${source} قبل إكمال تحضير التركيز الأعلى السابق له.`,
            en: `Attempted to aspirate from ${source} before completing the preceding serial dilution.`,
          },
          whyThisHappened: {
            ar: 'سلسلة المعايير 2+2 (Stock 400 → S2 20 → S1 10 µg/mL) تعتمد على تحضير S2 أولاً قبل S1.',
            en: 'The 2+2 standard series (Stock 400 → S2 20 → S1 10 µg/mL) requires preparing S2 before diluting to S1.',
          },
          whatIsCorrect: {
            ar: 'اتبع الترتيب: Stock (400) ← S2 (20) ← S1 (10)، و U2 (20) ← U1 (10 µg/mL*) مع تبديل الطرف.',
            en: 'Follow strict order: Stock (400) → S2 (20) → S1 (10), and U2 (20) → U1 (10 µg/mL*) with fresh tips.',
          },
        });
      }
      return out.status;
    },
    [state, logMistakeByCode, showToast]
  );

  const handleDispenseDilutionTarget = useCallback(
    (target: Usp81DilutionTarget) => {
      let out = dispenseDilutionTarget(state, target);
      setState((prev) => {
        const res = dispenseDilutionTarget(prev, target);
        out = res;
        return res.nextState;
      });
      if (out.status === 'dispensed') {
        showToast(
          'success',
          { ar: `تم تحضير المحلول ${target} بنجاح ✓ — ألقِ الطرف في السلة لمنع التلوث الانتقالي.`, en: `Solution ${target} diluted cleanly ✓ — eject tip into bin to prevent carryover.` }
        );
      } else if (out.status === 'wrong-tube') {
        logMistakeByCode?.('usp81-dilution-order', {
          stepNumber: 1,
          severity: 'major',
          whatWentWrong: {
            ar: `تم التفريغ في الأنبوب غير المطابق (${target}) أثناء تحضير محاليل 2+2.`,
            en: `Dispensed into the wrong dilution tube (${target}) during the 2+2 dilution prep.`,
          },
          whyThisHappened: {
            ar: 'تفريغ تركيز خاطئ يخلّ بنسبة الجرعات R = 2 ويفسد معادلة الخطوط المتوازية (2+2).',
            en: 'Dispensing into the wrong tube breaks the R = 2 dose ratio and invalidates the 2+2 parallel-line assay.',
          },
          whatIsCorrect: {
            ar: 'فرّغ من Stock → S2، ومن S2 → S1، ومن U2 → U1 بالترتيب مع طرف جديد لكل نقل.',
            en: 'Dispense sequentially: Stock → S2, S2 → S1, and U2 → U1 with a fresh sterile tip each time.',
          },
        });
      }
      return out.status;
    },
    [state, logMistakeByCode, showToast]
  );

  const handleProceedToPlateAssay = useCallback(() => {
    setState((prev) => advanceToPunchingScene(prev));
  }, []);

  // --- Scene 3: Well Punching, Pipetting & Incubation ---
  const handlePunchWell = useCallback(
    (xMm: number, yMm: number) => {
      let out = punchAgarWell(state, xMm, yMm);
      setState((prev) => {
        const res = punchAgarWell(prev, xMm, yMm);
        out = res;
        return res.nextState;
      });
      if (out.punchedId) {
        showToast(
          'info',
          { ar: `تم قطع البئر ${out.punchedId} (Ø 8 مم) — اسحب ثاقب الفلين لإلقاء سدادة الآغار في طبق النفايات.`, en: `Well ${out.punchedId} cut (Ø 8 mm) — drop the agar plug into the Biohazard Plug Dish.` }
        );
      } else if (!out.validation.valid && !out.blockedByPlug) {
        logMistakeByCode?.('usp81-well-spacing-violation', {
          stepNumber: 1,
          severity: 'major',
          whatWentWrong: {
            ar: 'تم ثقب بئر آغار قريب جداً من حافة الطبق (< 14 مم) أو من بئر مجاور (< 22 مم).',
            en: 'Agar well was punched too close to the plate rim (< 14 mm) or an adjacent well (< 22 mm).',
          },
          whyThisHappened: {
            ar: 'تقارب الآبار يسبب تداخل هالات التثبيط وتشوه القطر عند حافة الطبق.',
            en: 'Insufficient spacing causes overlapping inhibition halos and distorted zone edges against the dish wall.',
          },
          whatIsCorrect: {
            ar: 'احفر الآبار الأربعة بمسافة ≥ 22 مم بين المراكز و ≥ 14 مم عن الحافة.',
            en: 'Punch all 4 wells ≥ 22 mm center-to-center and ≥ 14 mm from the plate rim.',
          },
        });
      }
      return {
        validation: out.validation,
        punchedId: out.punchedId,
        blockedByPlug: out.blockedByPlug,
      };
    },
    [state, logMistakeByCode, showToast]
  );

  const handleChangeAgarTemp = useCallback(
    (tempC: number) => {
      setState((prev) => setSeedAgarTempC(prev, tempC));
      if (tempC > 52) {
        logMistakeByCode?.('usp81-agar-overheat', {
          stepNumber: 1,
          severity: 'major',
          whatWentWrong: {
            ar: `تم ضبط حرارة الآغار المنصهر عند ${tempC.toFixed(0)} °C قبل التلقيح (> 52 °C).`,
            en: `Melted seed agar was set to ${tempC.toFixed(0)} °C prior to inoculation (> 52 °C).`,
          },
          whyThisHappened: {
            ar: 'الحرارة المرتفعة فوق 52 °C تقتل السلالة المرجعية الحساسة وتنتج نمواً غير منتظم أو هالات ضبابية.',
            en: 'Temperatures above 52 °C thermally shock or kill the sensitive test organism, ruining zone definition.',
          },
          whatIsCorrect: {
            ar: 'برّد الآغار المنصهر إلى 48–50 °C تماماً قبل التلقيح وصب الطبق.',
            en: 'Cool melted seed agar to 48–50 °C before inoculating and pouring the assay plate.',
          },
        });
        showToast('warning', {
          ar: `تحذير: ${tempC.toFixed(0)} °C أعلى من 52 °C وتقتل اللقاح! برّد الآغار إلى 48–50 °C.`,
          en: `Warning: ${tempC.toFixed(0)} °C (> 52 °C) kills the inoculum! Cool agar to 48–50 °C.`,
        });
      }
    },
    [logMistakeByCode, showToast]
  );

  const handleDiscardPlug = useCallback(() => {
    setState((prev) => discardAgarPlug(prev));
    showToast(
      'success',
      { ar: 'تم التخلص من سدادة الآغار ✓ — ثاقب الفلين جاهز للبئر التالي.', en: 'Agar plug discarded cleanly ✓ — cork borer ready for next well.' }
    );
  }, [isAr, showToast]);

  const handleProceedToPipetting = useCallback(() => {
    setState((prev) => advanceToPipettingScene(prev));
  }, []);

  const handleAttachTip = useCallback(() => {
    setState((prev) => attachSterileTip(prev));
    showToast(
      'info',
      { ar: 'تم تثبيت طرف معقّم جديد (100 µL) — اسحب الماصة إلى الأنبوب المطلوب.', en: 'Fresh sterile 100 µL tip attached — dip into target standard or sample tube.' }
    );
  }, [isAr, showToast]);

  const handleEjectTip = useCallback(() => {
    setState((prev) => ejectPipetteTip(prev));
    showToast(
      'success',
      { ar: 'تم إلقاء الطرف المستعمل في السلة ✓ — التقط طرفاً معقماً جديداً للتركيز التالي.', en: 'Used tip ejected cleanly ✓ — attach a fresh sterile tip for the next concentration.' }
    );
  }, [isAr, showToast]);

  const handleAspirateVial = useCallback(
    (vialId: Usp81WellId) => {
      let out = aspirateFromVial(state, vialId);
      setState((prev) => {
        const res = aspirateFromVial(prev, vialId);
        out = res;
        return res.nextState;
      });
      if (out.status === 'aspirated') {
        showToast(
          'info',
          { ar: `تم سحب 100 µL من ${vialId} — فرّغها الآن في البئر ${vialId} المطابق.`, en: `Aspirated 100 µL of ${vialId} — dispense into matching agar well ${vialId}.` }
        );
      } else if (out.status === 'no-tip') {
        logMistakeByCode?.('no-sterile-tip', { stepNumber: 1 });
      } else if (out.status === 'cross-contamination') {
        logMistakeByCode?.('reused-contaminated-tip', { stepNumber: 1 });
      }
      return out.status;
    },
    [state, logMistakeByCode, showToast]
  );

  const handleDispenseWell = useCallback(
    (wellId: Usp81WellId) => {
      let out = dispenseIntoWell(state, wellId);
      setState((prev) => {
        const res = dispenseIntoWell(prev, wellId);
        out = res;
        return res.nextState;
      });
      if (out.status === 'dispensed') {
        showToast(
          'success',
          { ar: `تم ملء البئر ${wellId} بـ 100 µL ✓ — تخلّص من الطرف في السلة.`, en: `Well ${wellId} filled with 100 µL ✓ — eject tip into bin.` }
        );
      } else if (out.status === 'wrong-well') {
        logMistakeByCode?.('usp81-wrong-well-dosing', {
          stepNumber: 1,
          severity: 'critical',
          whatWentWrong: {
            ar: `تم تفريغ المحلول المسحوب في البئر غير المطابق (${wellId}).`,
            en: `Loaded antibiotic solution was dispensed into the mismatched agar well (${wellId}).`,
          },
          whyThisHappened: {
            ar: 'وضع تركيز في غير بئره المرمّز (S1/S2/U1/U2) يبدّل أقطار الهالات ويُفسد حساب الخطوط المتوازية 2+2 والفعالية.',
            en: 'Swapping wells misassigns zone diameters to wrong doses, invalidating the 2+2 parallel-line calculation and % potency.',
          },
          whatIsCorrect: {
            ar: 'فرّغ كل محلول داخل البئر المطابق لرمزه بالضبط ثم اطرد الطرف قبل الأنبوب التالي.',
            en: 'Dispense each vial strictly into its matching well ID and eject the tip before the next concentration.',
          },
        });
      }
      return out.status;
    },
    [state, logMistakeByCode, showToast]
  );

  const handleChangePlateOrientation = useCallback((orientation: Usp81PlateOrientation) => {
    setState((prev) => setPlateOrientation(prev, orientation));
    if (orientation === 'inverted') {
      showToast('warning', {
        ar: 'تنبيه: قلب الطبق وفيه آبار سائلة (100 µL) سيسكب المحاليل داخل الغطاء ويفسد الهالات!',
        en: 'Caution: Inverting a plate with liquid wells (100 µL) will spill antibiotic solutions into the lid!',
      });
    }
  }, [showToast]);

  const handleLoadPlateIntoIncubator = useCallback(() => {
    if (state.plateOrientation === 'inverted') {
      logMistakeByCode?.('usp81-inverted-plate', {
        stepNumber: 2,
        severity: 'critical',
        whatWentWrong: {
          ar: 'تم إدخال الطبق مقلوباً في الحاضنة أثناء وجود 100 µL سائل داخل الآبار.',
          en: 'Plate was placed inverted into the incubator while containing 100 µL liquid per well.',
        },
        whyThisHappened: {
          ar: 'على خلاف أطباق الزرع الصلبة العادية، آبار الآغار المعبأة بسائل تتسرب عند قلب الطبق وتتداخل الهالات.',
          en: 'Unlike solid streak plates, liquid-filled agar wells spill on inversion, causing cross-mixing and distorted halos.',
        },
        whatIsCorrect: {
          ar: 'احضن الطبق مسطّحاً ومستوياً (Flat Upright — غير مقلوب) عند درجة الحرارة الدستورية.',
          en: 'Incubate strictly flat and upright (non-inverted) at the compendial temperature.',
        },
      });
      showToast('error', {
        ar: 'خطأ جسيم: أُدخل الطبق مقلوباً! يجب حضن أطباق الآبار السائلة مستوية (Upright).',
        en: 'Critical SOP error: Plate loaded inverted! Liquid-well plates must incubate flat upright.',
      });
    } else {
      showToast(
        'info',
        { ar: `بدأ حضن ${profile.atccStrain} مستوياً (Upright) عند ${profile.incubationTempC} °C لمدة ${profile.incubationHours} ساعة.`, en: `Incubating ${profile.atccStrain} flat upright at ${profile.incubationTempC} °C for ${profile.incubationHours} hours.` }
      );
    }
    setState((prev) => startUsp81Incubation(prev));
  }, [logMistakeByCode, profile.atccStrain, profile.incubationTempC, profile.incubationHours, showToast, state.plateOrientation]);

  const handleProceedToPotency = useCallback(() => {
    setState((prev) => advanceToPotencyScene(prev));
  }, []);

  // --- Scene 4: Ruler, Curve & Verdict ---
  const handleLogZoneMm = useCallback((wellId: Usp81WellId, mm: number) => {
    setState((prev) => logUsp81ZoneMm(prev, wellId, mm));
  }, []);

  const handleSelectPotency = useCallback((pct: number) => {
    setState((prev) => selectUsp81PotencyChoice(prev, pct));
  }, []);

  const handleSelectVerdict = useCallback((verdict: Usp81VerdictChoice) => {
    setState((prev) => selectUsp81Verdict(prev, verdict));
  }, []);

  const handleSubmitVerdict = useCallback(() => {
    if (!isReadyToSubmitUsp81(state)) return;
    const res = evaluateUsp81Run(state);
    if (!res.weighingOk) {
      logMistakeByCode?.('unzeroed-balance-or-wrong-weight', { stepNumber: 1 });
    }
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_usp81_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_usp81_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, logMistakeByCode, pushOverlayHistory, lang, onCompleted]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopAllLoops();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setState(createInitialUsp81State('antibacterial', 'mode-select'));
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [diagnostics]);

  // ==================== LIVE GOAL TEXT ====================

  const goalText = useMemo(() => {
    if (state.scene === 'mode-select') {
      return isAr
        ? 'اختر مسار المعايرة الميكروبيولوجية (USP <81> / Ph. Eur. 2.7.2)'
        : 'Select Official Reference Strain & Assay Track (USP <81> / Ph. Eur. 2.7.2)';
    }
    if (state.scene === 'weighing-stock') {
      if (!state.boatOnPan && !state.powderInFlask) {
        return isAr
          ? 'اسحب قارب الوزن إلى كفة الميزان التحليلي ثم اضغط TARE'
          : 'Drag weighing boat onto analytical balance pan, then press TARE';
      }
      if (state.boatOnPan && !state.tared) {
        return isAr
          ? 'اضغط زر TARE على الميزان لتصفير القراءة (0.0000 g)'
          : 'Press hardware TARE key on balance to zero (0.0000 g)';
      }
      if (state.boatOnPan && !isWeightInSpec(state.weighedMg, state.mode)) {
        return isAr
          ? `زن ${profile.targetWeightMg.toFixed(1)} mg (±${profile.weightToleranceMg.toFixed(1)} mg) مصحّحة للفعالية (${state.weighedMg.toFixed(1)} mg)`
          : `Weigh potency-corrected RS: ${profile.targetWeightMg.toFixed(1)} mg (±${profile.weightToleranceMg.toFixed(1)} mg) (${state.weighedMg.toFixed(1)} mg)`;
      }
      if (state.boatOnPan && isWeightInSpec(state.weighedMg, state.mode)) {
        return isAr
          ? 'انقل قارب الوزن الموزون إلى الدورق الحجمي 100 mL'
          : 'Drag weighed boat over 100 mL Volumetric Flask to transfer powder';
      }
      if (state.diluentVolMl < USP81_STOCK_VOLUME_ML) {
        return isAr
          ? `أضف ${profile.diluentBottleShortAr} حتى علامة 100 mL (${Math.round(state.diluentVolMl)} mL)`
          : `Pour ${profile.diluentBottleShortEn} to the 100 mL mark (${Math.round(state.diluentVolMl)} mL)`;
      }
      if (!state.stockReady) {
        return isAr
          ? `حرّك الدورق الحجمي للإذابة (${state.swirlProgress}%) → 400 µg/mL`
          : `Swirl volumetric flask gently to dissolve (${state.swirlProgress}%) → 400 µg/mL`;
      }
      return isAr
        ? 'تم تحضير المحلول الأم 400 µg/mL — انتقل إلى تخفيفات 2+2'
        : '400 µg/mL Stock Solution ready — proceed to 2+2 dilutions';
    }
    if (state.scene === 'serial-dilution') {
      if (!state.preparedStandards.S2) {
        return isAr
          ? 'تخفيف 1:20 — اسحب من المحلول الأم (400) إلى S2 (20 µg/mL)'
          : '1:20 Dilution — transfer Stock (400) → S2 (20 µg/mL) with fresh tip';
      }
      if (!state.preparedStandards.S1) {
        return isAr
          ? 'بدّل الطرف العقيم ثم انقل 1:2 من S2 إلى S1 (10 µg/mL)'
          : 'Swap to fresh sterile tip, then dilute 1:2 from S2 → S1 (10 µg/mL)';
      }
      if (!state.preparedStandards.U1) {
        return isAr
          ? 'بدّل الطرف العقيم ثم انقل 1:2 من U2 (20*) إلى U1 (10 µg/mL*)'
          : 'Swap to fresh sterile tip, then dilute 1:2 from U2 (20*) → U1 (10 µg/mL*)';
      }
      return isAr
        ? 'اكتملت محاليل 2+2 (S1, S2, U1, U2) — انتقل إلى حفر آبار الآغار'
        : '2+2 solutions ready (S1, S2, U1, U2) — proceed to agar well assay';
    }
    if (state.scene === 'punching') {
      if (!isSeedAgarTempInSpec(state.agarInocTempC)) {
        return isAr
          ? `اضبط حرارة الآغار المنصهر عند 48–50 °C قبل التلقيح (الحالية: ${state.agarInocTempC.toFixed(0)} °C)`
          : `Cool melted seed agar to 48–50 °C before inoculation (${state.agarInocTempC.toFixed(0)} °C)`;
      }
      if (state.borerCarryingPlugFor) {
        return isAr
          ? 'أفرغ سدادة الآغار في طبق النفايات الحيوية'
          : 'Drop removed agar plug into Biohazard Plug Dish';
      }
      if (!allPunched) {
        return isAr
          ? `احفر الآبار الأربعة بثاقب الفلين (${state.punchedWells.length}/4 · ${profile.atccStrain})`
          : `Punch 4 Ø 8 mm wells on ${profile.atccStrain} plate (${state.punchedWells.length}/4)`;
      }
      return isAr ? 'اكتمل الحفر — انتقل لملء الحفر بالماصة' : 'Wells ready — proceed to micropipette dosing';
    }
    if (state.scene === 'pipetting-incubation') {
      if (!allFilled) {
        const filled = state.punchedWells.filter((w) => w.filledVolUl >= 100).length;
        return isAr
          ? `املأ الحفر بـ 100 µL مع تبديل الطرف لكل أنبوب (${filled}/4)`
          : `Pipette 100 µL per well with fresh sterile tips (${filled}/4)`;
      }
      if (!state.plateInIncubator) {
        return isAr
          ? `أدخل طبق ${profile.atccStrain} مستوياً (Upright) إلى حاضنة ${profile.incubationTempC} °C`
          : `Load ${profile.atccStrain} plate flat upright into ${profile.incubationTempC} °C Incubator`;
      }
      if (!state.incubationComplete) {
        return isAr
          ? `حضن ${profile.atccStrain} · ${Math.round(state.incubationHours)} / ${profile.incubationHours} ساعة`
          : `Incubating ${profile.atccStrain} · ${Math.round(state.incubationHours)} / ${profile.incubationHours} h`;
      }
      return isAr ? 'اكتمل الحضن — قِس الهالات (0.1 مم) واحسب الفعالية' : 'Incubated — measure zones (0.1 mm) & compute potency';
    }
    return isAr
      ? 'قِس أقطار الهالات (0.1 مم) واحسب الفعالية بمعادلة الخطوط المتوازية (2+2)'
      : 'Measure zones (0.1 mm), verify 2+2 parallel lines & compute % Potency';
  }, [state, isAr, allPunched, allFilled, profile]);

  // ==================== RESULT MODAL ROWS & DIAGNOSES ====================
  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }

    const rows: StudioComparisonRow[] = [
      {
        id: 'weighing-stock',
        parameter: isAr ? 'الوزن التحليلي والمحلول الأم (مصحّح للفعالية)' : 'RS-Corrected Weight & Stock',
        target: `${profile.targetWeightMg.toFixed(1)} mg (±${profile.weightToleranceMg.toFixed(1)}) · 400 µg/mL`,
        yours: `${state.weighedMg.toFixed(1)} mg · ${state.stockConcUgPerMl.toFixed(1)} µg/mL`,
        inSpec: evaluation.weighingOk,
        monoValues: true,
      },
      {
        id: 'serial-dilutions',
        parameter: isAr ? 'تحضير محاليل 2+2 (S2, S1, U1)' : '2+2 Dilution Prep (S2, S1, U1)',
        target: isAr ? 'Stock→S2→S1 & U2→U1 (0 تلوث)' : 'Stock→S2→S1 & U2→U1 (0 carryover)',
        yours: isAr
          ? `${state.dilutionCarryoverCount} تلوث انتقالي`
          : `${state.dilutionCarryoverCount} carryover`,
        inSpec: evaluation.dilutionAsepticOk,
        monoValues: false,
      },
      {
        id: 'seed-agar-temp',
        parameter: isAr ? 'حرارة تبريد الآغار قبل التلقيح' : 'Seed Agar Cooling Temp',
        target: '48–50 °C (≤ 52 °C)',
        yours: `${state.agarInocTempC.toFixed(1)} °C`,
        inSpec: evaluation.agarTempOk,
        monoValues: true,
      },
      {
        id: 'plate-orientation',
        parameter: isAr ? 'وضعية الطبق داخل الحاضنة' : 'Plate Incubation Orientation',
        target: isAr ? 'مسطّح مستوٍ (Upright)' : 'Flat Upright (non-inverted)',
        yours:
          state.invertedPlateHazardCount > 0 || state.plateOrientation === 'inverted'
            ? isAr
              ? 'مقلوب (خطر سكب!)'
              : 'Inverted (spill hazard!)'
            : isAr
              ? 'مسطّح مستوٍ ✓'
              : 'Flat Upright ✓',
        inSpec: evaluation.plateOrientationOk,
        monoValues: false,
      },
      ...evaluation.wellRows.map((row) => ({
        id: `well-${row.id}`,
        parameter: `${row.id} (${row.concUgPerMl} µg/mL${row.id.startsWith('U') ? ' Lbl' : ''})`,
        target: `${row.trueZoneMm.toFixed(1)} mm (±0.5)`,
        yours: row.loggedMm !== null ? `${row.loggedMm.toFixed(1)} mm` : '—',
        inSpec: row.measurementOk,
        monoValues: true,
      })),
      {
        id: 'potency-pct',
        parameter: isAr ? 'الفعالية المحسوبة (% Potency)' : 'Calculated % Potency',
        target: `${evaluation.expectedPotencyPct.toFixed(1)}%`,
        yours:
          state.selectedPotencyPct !== null ? `${state.selectedPotencyPct.toFixed(1)}%` : '—',
        inSpec: evaluation.potencyChoiceOk,
        monoValues: true,
      },
      {
        id: 'qc-verdict',
        parameter: isAr ? 'قرار المطابقة (90.0%–115.0%)' : 'QC Verdict (90.0%–115.0%)',
        target:
          evaluation.expectedVerdict === 'PASS'
            ? isAr
              ? 'مطابق · PASS'
              : 'In Spec · PASS'
            : isAr
              ? 'خارج المواصفة · OOS FAIL'
              : 'Out of Spec · OOS FAIL',
        yours:
          state.selectedVerdict === 'PASS'
            ? isAr
              ? 'مطابق · PASS'
              : 'In Spec · PASS'
            : state.selectedVerdict === 'FAIL'
              ? isAr
                ? 'خارج المواصفة · OOS FAIL'
                : 'Out of Spec · OOS FAIL'
              : '—',
        inSpec: evaluation.verdictOk,
        monoValues: false,
      },
    ];

    const diags: StudioDiagnosisItem[] = [];
    if (evaluation.passed) {
      diags.push({
        id: 'usp81-pass',
        severity: 'success',
        title: isAr
          ? `تقرير معايرة ميكروبيولوجية دقيق وفق Ph. Eur. 2.7.2 / USP <81> (${profile.atccStrain})`
          : `Accurate 2+2 Potency QC Report (${profile.atccStrain})`,
        body:
          evaluation.expectedVerdict === 'PASS'
            ? isAr
              ? `أتممت الوزن المصحّح للفعالية (${profile.targetWeightMg.toFixed(1)} mg)، وتحضير محاليل 2+2، وحضن الطبق مستوياً، وقياس الهالات بدقة 0.1 mm لمقايسة ${profile.drugAr} (${profile.batchCode}) بفعالية ${evaluation.expectedPotencyPct.toFixed(1)}% ضمن 90.0%–115.0%.`
              : `You completed RS potency-corrected weighing (${profile.targetWeightMg.toFixed(1)} mg), 2+2 dilutions, flat upright incubation, and 0.1 mm caliper reads for ${profile.drugEn} (${profile.batchCode}), confirming ${evaluation.expectedPotencyPct.toFixed(1)}% potency within 90.0%–115.0%.`
            : isAr
              ? `اكتشفت بدقة أن دُفعة ${profile.drugAr} (${profile.batchCode}) ضد ${profile.atccStrain} ضعيفة الفعالية (${evaluation.expectedPotencyPct.toFixed(1)}% < 90.0%) وأصدرت حكم رفض خارج المواصفة (OOS FAIL).`
              : `You accurately identified sub-potent ${profile.drugEn} batch ${profile.batchCode} against ${profile.atccStrain} at ${evaluation.expectedPotencyPct.toFixed(1)}% (< 90.0%) and issued the required OOS FAIL verdict.`,
      });
    }
    if (!evaluation.agarTempOk) {
      diags.push({
        id: 'usp81-agar-temp',
        severity: 'error',
        title: isAr ? 'ارتفاع حرارة الآغار المنصهر (> 52 °C)' : 'Seed Agar Overheating (> 52 °C)',
        body: isAr
          ? 'تُؤدي حرارة الآغار فوق 52 °C عند التلقيح إلى إجهاد أو قتل السلالة القياسية؛ يجب التبريد إلى 48–50 °C قبل الصب.'
          : 'Inoculating seed agar above 52 °C kills or stresses the sensitive test organism; always cool to 48–50 °C first.',
      });
    }
    if (!evaluation.plateOrientationOk) {
      diags.push({
        id: 'usp81-inverted',
        severity: 'error',
        title: isAr ? 'قلب الطبق مع آبار سائلة (خطر سكب)' : 'Inverted Liquid-Well Incubation',
        body: isAr
          ? 'يجب حضن أطباق آبار الآغار المعبأة بسائل (100 µL) مستوية (Flat Upright) غير مقلوبة لمنع انسكاب المحاليل واختلاط الهالات.'
          : 'Agar-well plates holding 100 µL liquid per well must incubate flat and upright (non-inverted) to prevent spills.',
      });
    }
    if (evaluation.totalCarryoverCount > 0) {
      diags.push({
        id: 'usp81-carryover',
        severity: 'error',
        title: isAr
          ? 'تلوث انتقالي بسبب إعادة استخدام طرف الماصة'
          : 'Pipette Tip Carryover / Cross-Contamination',
        body: isAr
          ? 'إعادة استخدام الطرف نفسه بين التخفيفات أو بين قوارير المعايير يفسد دقة التراكيز وتوازي الخطوط 2+2؛ يجب إلقاء الطرف بعد كل نقل.'
          : 'Reusing a pipette tip across serial dilutions or vials compromises dose accuracy and 2+2 parallelism; always swap tips.',
      });
    }
    if (!evaluation.spacingOk) {
      diags.push({
        id: 'usp81-spacing',
        severity: 'warning',
        title: isAr ? 'مخالفة تباعد الآبار المحفورة' : 'Agar Well Spacing Violation',
        body: isAr
          ? 'تأكد من حفر الآبار (Ø 8 مم) بمسافة ≥ 22 مم عن بعضها و ≥ 14 مم عن حافة الطبق لتجنب تداخل هالات الانتشار.'
          : 'Punch Ø 8 mm wells ≥ 22 mm center-to-center and ≥ 14 mm from the plate rim to prevent overlapping inhibition halos.',
      });
    }
    if (!evaluation.allMeasurementsOk || !evaluation.potencyChoiceOk || !evaluation.verdictOk) {
      diags.push({
        id: 'usp81-math',
        severity: 'error',
        title: isAr
          ? 'فروقات في قياس الأقطار أو حساب الفعالية (2+2)'
          : 'Zone Measurement or 2+2 Potency Discrepancy',
        body: isAr
          ? 'قِس أقطار الهالات الأربعة بدقة ±0.5 mm (تدرج 0.1 mm)، ثم طبّق معادلة الخطوط المتوازية (2+2): M = (V/W)×log₁₀(R) حيث %P = 10^M × 100.'
          : 'Measure all four zones within ±0.5 mm (0.1 mm caliper steps), then apply Ph. Eur. 2.7.2 2+2: M = (V/W)×log₁₀(R) and %P = 10^M × 100.',
      });
    }

    return { resultRows: rows, resultDiagnoses: diags };
  }, [
    evaluation,
    isAr,
    profile,
    state.weighedMg,
    state.stockConcUgPerMl,
    state.agarInocTempC,
    state.invertedPlateHazardCount,
    state.plateOrientation,
    state.dilutionCarryoverCount,
    state.selectedPotencyPct,
    state.selectedVerdict,
  ]);

  const activeStepIndex =
    state.scene === 'weighing-stock'
      ? 0
      : state.scene === 'serial-dilution'
        ? 1
        : state.scene === 'punching' || state.scene === 'pipetting-incubation'
          ? 2
          : 3;

  const sceneSteps: Array<{ id: string; num: string; ar: string; en: string }> = [
    { id: 'weighing-stock', num: '1', ar: 'الوزن والمحلول الأم', en: 'Weigh & Stock' },
    { id: 'serial-dilution', num: '2', ar: 'تخفيفات 2+2', en: '2+2 Dilutions' },
    { id: 'plate-assay', num: '3', ar: 'الآبار والحضن', en: 'Wells & Incubate' },
    { id: 'potency', num: '4', ar: 'الفعالية 2+2', en: '2+2 Potency' },
  ];

  return (
    <div
      data-testid="usp81-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={<ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />}
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="usp81-back-btn"
        resetTestId="usp81-reset-btn"
        goalTestId="usp81-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="usp81-labpad-btn"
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

      {/* COMPACT 4-SCENE STEP INDICATOR */}
      {state.scene !== 'mode-select' && (
        <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
            {sceneSteps.map((step, idx) => {
              const isCurrent = idx === activeStepIndex;
              const isPast = idx < activeStepIndex;
              return (
                <div
                  key={step.id}
                  data-testid={`usp81-step-${step.id}`}
                  className={`px-2 sm:px-2.5 py-1 rounded-xl text-[10px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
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

      {/* FLOATING TOAST NOTIFICATION */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="usp81-toast"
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

      {/* MAIN CONTENT STAGE */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-3 sm:px-6 pb-2 pt-1">
        {/* PRE-BENCH OFFICIAL USP <81> ATCC TRACK SELECTOR */}
        {state.scene === 'mode-select' && (
          <div
            data-testid="usp81-mode-select"
            className="flex-1 min-h-0 overflow-y-auto flex items-start sm:items-center justify-center py-3 sm:py-4 pb-8"
          >
            <div className="w-full max-w-4xl space-y-4 sm:space-y-5">
              <div className="text-center space-y-1.5 px-2">
                <p className="text-xs font-lab-mono font-bold text-sky-700">
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">USP &lt;81&gt; · Ph. Eur. 2.7.2</span> ·{' '}
                  {isAr ? 'مختبر ضبط الجودة الدوائي — سلالات ATCC المرجعية' : 'Official Pharmacopoeial ATCC Reference Assays'}
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 text-balance">
                  {isAr ? (
                    <>
                      اختر مسار المعايرة الميكروبيولوجية (
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate]">2+2</span>)
                    </>
                  ) : (
                    'Select Official 2+2 Microbiological Assay Track'
                  )}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-slate-600 max-w-2xl mx-auto leading-relaxed">
                  {isAr ? (
                    <>
                      تصميم متوازن <span dir="ltr" className="inline-block font-lab-mono [unicode-bidi:isolate]">2+2 (S1, S2, U1, U2 · R = 2)</span> وفق{' '}
                      <span dir="ltr" className="inline-block font-lab-mono [unicode-bidi:isolate]">Ph. Eur. 2.7.2</span>: يعتمد{' '}
                      <span dir="ltr" className="inline-block font-lab-mono [unicode-bidi:isolate]">USP &lt;81&gt;</span> رسمياً على أسطوانات معدنية/خزفية (Cylinder-Plate)، بينما تُعتمَد آبار الآغار المثقوبة (Ø 8 mm) في{' '}
                      <span dir="ltr" className="inline-block font-lab-mono [unicode-bidi:isolate]">Ph. Eur. 2.7.2</span> ومختبرات ضبط الجودة.
                    </>
                  ) : (
                    'Balanced 2+2 parallel-line layout (S1, S2, U1, U2 · R = 2): USP <81> formally specifies stainless-steel/porcelain cylinders (cylinder-plate), whereas punched Ø 8 mm agar wells/cavities are explicitly recognized in Ph. Eur. 2.7.2 and adapted QC assays.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(['antibacterial', 'antifungal'] as const).map((modeKey) => {
                  const p = USP81_ASSAY_PROFILES[modeKey];
                  const isBacteria = modeKey === 'antibacterial';
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      data-testid={`usp81-select-${modeKey}`}
                      onClick={() => handleChooseMode(modeKey)}
                      className="group text-start rounded-3xl bg-white border border-slate-200 hover:border-sky-500 p-5 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                              isBacteria
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isBacteria ? (
                              <FlaskConical className="w-5 h-5" aria-hidden="true" />
                            ) : (
                              <Microscope className="w-5 h-5" aria-hidden="true" />
                            )}
                          </div>
                          <span
                            dir="ltr"
                            className="font-lab-mono text-xs font-extrabold text-slate-600 inline-block"
                          >
                            {p.incubationRangeLabel}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs font-extrabold text-sky-700">
                            {isBacteria
                              ? isAr
                                ? 'مسار 1 · المعايرة الجرثومية (Antibacterial)'
                                : 'Track 1 · Antibacterial Assay'
                              : isAr
                                ? 'مسار 2 · المعايرة الفطرية (Antifungal)'
                                : 'Track 2 · Antifungal Assay'}
                          </div>
                          <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                            {isAr ? p.drugAr : p.drugEn}
                          </h2>
                          <p className="text-xs font-bold text-slate-700">
                            <span>{isAr ? p.organismAr : p.organismEn}</span>{' '}
                            <span dir="ltr" className="font-lab-mono font-extrabold text-sky-800 inline-block">
                              {p.atccStrain}
                            </span>
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 text-xs font-medium text-slate-600 space-y-1.5">
                          <div>
                            <span className="font-bold text-slate-800">
                              {isAr ? 'الوسط: ' : 'Medium: '}
                            </span>
                            <span>{isAr ? p.mediumAr : p.mediumEn}</span>
                          </div>
                          <div>
                            <span className="font-bold text-slate-800">
                              {isAr ? 'الممدّد: ' : 'Diluent: '}
                            </span>
                            <span>{isAr ? p.diluentAr : p.diluentEn}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-500">
                            <span>
                              {isAr ? 'الدفعة: ' : 'Batch: '}
                              <span dir="ltr" className="font-lab-mono font-bold text-slate-700 inline-block">
                                {p.batchCode}
                              </span>
                            </span>
                            <span dir="ltr" className="font-lab-mono font-bold text-slate-700 inline-block [unicode-bidi:isolate]">
                              RS {p.certifiedPotencyUgPerMg} µg/mg · LOD {p.moisturePct}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="h-10 px-4 rounded-xl bg-sky-600 group-hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors">
                        <span>{isAr ? 'ابدأ المعايرة الدستورية (4 مراحل)' : 'Start 4-Stage Assay'}</span>
                        <ForwardIcon className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SCENE 1 — ANALYTICAL WEIGHING & STOCK SOLUTION */}
        {state.scene === 'weighing-stock' && (
          <Usp81Scene1Weighing
            state={state}
            onPlaceBoat={handlePlaceBoat}
            onTareBalance={handleTareBalance}
            onDispensePowder={handleDispensePowder}
            onTransferPowder={handleTransferPowder}
            onPourDiluent={handlePourDiluent}
            onSwirlFlask={handleSwirlFlask}
            onProceedToDilution={handleProceedToDilution}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {/* SCENE 2 — 1:2 SERIAL DILUTION SERIES */}
        {state.scene === 'serial-dilution' && (
          <Usp81Scene2Dilution
            state={state}
            onAttachTip={handleAttachDilutionTip}
            onEjectTip={handleEjectDilutionTip}
            onAspirateSource={handleAspirateDilutionSource}
            onDispenseTarget={handleDispenseDilutionTarget}
            onProceedToPlateAssay={handleProceedToPlateAssay}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('error', msg);
            }}
          />
        )}

        {/* SCENE 3A — SEED AGAR TEMP (48–50 °C) & PUNCHING Ø 8 mm AGAR WELLS */}
        {state.scene === 'punching' && (
          <Usp81Scene1Punching
            state={state}
            onChangeAgarTemp={handleChangeAgarTemp}
            onPunchWell={handlePunchWell}
            onDiscardPlug={handleDiscardPlug}
            onProceedToScene2={handleProceedToPipetting}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {/* SCENE 3B — FILLING 100 µL & FLAT UPRIGHT INCUBATION */}
        {state.scene === 'pipetting-incubation' && (
          <Usp81Scene2Pipetting
            state={state}
            onAttachTip={handleAttachTip}
            onEjectTip={handleEjectTip}
            onAspirateVial={handleAspirateVial}
            onDispenseWell={handleDispenseWell}
            onChangePlateOrientation={handleChangePlateOrientation}
            onLoadPlateIntoIncubator={handleLoadPlateIntoIncubator}
            onProceedToScene3={handleProceedToPotency}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('error', msg);
            }}
          />
        )}

        {/* SCENE 4 — MILLIMETER RULER, SEMI-LOG CURVE & USP <81> POTENCY VERDICT */}
        {state.scene === 'potency' && (
          <Usp81Scene3Potency
            state={state}
            onLogZoneMm={handleLogZoneMm}
            onSelectPotency={handleSelectPotency}
            onSelectVerdict={handleSelectVerdict}
            onSubmitVerdict={handleSubmitVerdict}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <Usp81LabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="usp81-well-diffusion"
          testId="usp81-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? '+460 XP' : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير المعايرة الميكروبيولوجية (USP <81>) — مطابق ✓'
                : 'USP <81> Potency QC Report — Passed ✓'
              : isAr
                ? 'تقرير المعايرة الميكروبيولوجية (USP <81>) — يتطلب مراجعة'
                : 'USP <81> Potency QC Report — Review Needed'
          }
          subtitle={
            isAr
              ? `${profile.drugAr} · ${profile.atccStrain} · الدفعة ${profile.batchCode} · الدقة ${evaluation.accuracyScore}%`
              : `${profile.drugEn} · ${profile.atccStrain} · Batch ${profile.batchCode} · Accuracy ${evaluation.accuracyScore}%`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={USP81_COMPENDIAL_REFERENCE}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            handleReset();
          }}
          onBack={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            onExit();
          }}
          retryLabel={isAr ? 'تجربة مسار آخر أو إعادة الاختبار' : 'Switch Assay Track / Retry'}
          backLabel={isAr ? 'العودة إلى قائمة التجارب' : 'Return to Lab Catalog'}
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
        testId="usp81-ghost-cue"
      />
    </div>
  );
}

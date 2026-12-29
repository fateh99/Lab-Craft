import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Droplets,
  Gauge,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { useViewportLayout } from '../../hooks/useViewportLayout';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  DiagnosisIssue,
  MOBILE_PHASE_TARGETS,
  MobilePhaseEvaluation,
  MobilePhaseState,
  ReagentKind,
  computeLiveProbePh,
  createInitialMobilePhaseState,
  dispenseReagentStep,
  dropStirBarInBeaker,
  evaluateMobilePhase,
  getTotalVolumeMl,
  setPhProbeDipped,
  setStirrerRpm,
  stepStirrerPhysics,
} from '../../engine/mobilePhaseEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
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
import { BeakerVortexCanvas } from './BeakerVortexCanvas';
import { RotaryRpmDial } from './RotaryRpmDial';

interface MobilePhaseWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

interface FloatingDragState {
  kind: 'stirbar' | 'phprobe';
  clientX: number;
  clientY: number;
  overBeaker: boolean;
}

const REAGENT_CONFIG: Array<{
  id: ReagentKind;
  labelKey:
    | 'mobilePhase.reagentMethanol'
    | 'mobilePhase.reagentWater'
    | 'mobilePhase.reagentAcid'
    | 'mobilePhase.reagentBase';
  formula: string;
  accentBg: string;
  accentRing: string;
  nozzleTint: string;
  activeBg: string;
  dotColor: string;
}> = [
  {
    id: 'methanol',
    labelKey: 'mobilePhase.reagentMethanol',
    formula: 'CH₃OH',
    accentBg: 'bg-sky-50 border-sky-200 text-sky-900',
    accentRing: 'ring-sky-300',
    nozzleTint: 'from-sky-100 to-sky-200',
    activeBg: 'bg-sky-500 text-white border-sky-600',
    dotColor: 'bg-sky-300',
  },
  {
    id: 'water',
    labelKey: 'mobilePhase.reagentWater',
    formula: 'H₂O',
    accentBg: 'bg-cyan-50 border-cyan-200 text-cyan-950',
    accentRing: 'ring-cyan-300',
    nozzleTint: 'from-cyan-100 to-cyan-200',
    activeBg: 'bg-cyan-500 text-white border-cyan-600',
    dotColor: 'bg-cyan-400',
  },
  {
    id: 'acidBuffer',
    labelKey: 'mobilePhase.reagentAcid',
    formula: 'H⁺',
    accentBg: 'bg-amber-50 border-amber-200 text-amber-950',
    accentRing: 'ring-amber-300',
    nozzleTint: 'from-amber-100 to-amber-200',
    activeBg: 'bg-amber-500 text-white border-amber-600',
    dotColor: 'bg-amber-400',
  },
  {
    id: 'baseBuffer',
    labelKey: 'mobilePhase.reagentBase',
    formula: 'OH⁻',
    accentBg: 'bg-violet-50 border-violet-200 text-violet-950',
    accentRing: 'ring-violet-300',
    nozzleTint: 'from-violet-100 to-violet-200',
    activeBg: 'bg-violet-500 text-white border-violet-600',
    dotColor: 'bg-violet-400',
  },
];

export function MobilePhaseWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: MobilePhaseWorkbenchProps) {
  const { t, dir } = useI18n();
  const vp = useViewportLayout();
  const isShortLandscape = vp.isShortLandscape;
  const isAr = dir === 'rtl';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();

  const [lab, setLab] = useState<MobilePhaseState>(() =>
    createInitialMobilePhaseState()
  );
  const [activePour, setActivePour] = useState<ReagentKind | null>(null);
  const [floatingDrag, setFloatingDrag] = useState<FloatingDragState | null>(
    null
  );
  const [stirBarDropTrigger, setStirBarDropTrigger] = useState(0);
  const [livePh, setLivePh] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<MobilePhaseEvaluation | null>(
    null
  );
  const [labPadOpen, setLabPadOpen] = useState(false);

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || evaluation !== null || labPadOpen) {
      return null;
    }

    if (lab.methanolMl < 58) {
      const id: ReagentKind = 'methanol';
      return {
        stepKey: 'mp-pour-meoh',
        fromSelector: `[data-testid="nozzle-${id}"]`,
        toSelector: '[data-testid="mp-beaker-dropzone"]',
        actionType: 'drag',
        label: isAr ? 'اسكب 60 مل ميثانول' : 'Pour 60 mL MeOH',
      };
    }
    if (lab.waterMl < 38) {
      const id: ReagentKind = 'water';
      return {
        stepKey: 'mp-pour-water',
        fromSelector: `[data-testid="nozzle-${id}"]`,
        toSelector: '[data-testid="mp-beaker-dropzone"]',
        actionType: 'drag',
        label: isAr ? 'اسكب 40 مل ماء' : 'Pour 40 mL water',
      };
    }
    if (!lab.stirBarInBeaker) {
      return {
        stepKey: 'mp-drop-stirbar',
        fromSelector: '[data-testid="mp-stirbar-tool"]',
        toSelector: '[data-testid="mp-beaker-dropzone"]',
        actionType: 'drag',
        label: isAr ? 'أسقط كبسولة التحريك' : 'Drop stir bar',
      };
    }
    if (lab.mixHomogeneity < 0.85) {
      return {
        stepKey: 'mp-stir-mix',
        fromSelector: '[data-testid="rotary-rpm-dial"]',
        actionType: 'tap',
        label: isAr ? 'شغّل المحرك ≤ 1000' : 'Stir ≤ 1000 RPM',
      };
    }
    if (!lab.hasMeasuredPh && !lab.phProbeDipped) {
      return {
        stepKey: 'mp-dip-ph',
        fromSelector: '[data-testid="mp-ph-probe-tool"]',
        toSelector: '[data-testid="mp-beaker-dropzone"]',
        actionType: 'drag',
        label: isAr ? 'اغمس مجس pH' : 'Dip pH probe',
      };
    }
    if (lab.lastReadPh !== null && lab.lastReadPh < 6.7) {
      const id: ReagentKind = 'baseBuffer';
      return {
        stepKey: 'mp-adjust-base',
        fromSelector: `[data-testid="nozzle-${id}"]`,
        toSelector: '[data-testid="mp-beaker-dropzone"]',
        actionType: 'drag',
        label: isAr ? 'عدّل بقاعدة' : 'Adjust with base',
      };
    }
    if (lab.lastReadPh !== null && lab.lastReadPh > 6.9) {
      const id: ReagentKind = 'acidBuffer';
      return {
        stepKey: 'mp-adjust-acid',
        fromSelector: `[data-testid="nozzle-${id}"]`,
        toSelector: '[data-testid="mp-beaker-dropzone"]',
        actionType: 'drag',
        label: isAr ? 'عدّل بحمض' : 'Adjust with acid',
      };
    }
    return {
      stepKey: 'mp-check-result',
      fromSelector: '[data-testid="mp-check-result-btn"]',
      actionType: 'tap',
      label: isAr ? 'تحقق من النتيجة' : 'Check result',
    };
  }, [isExamMode, evaluation, labPadOpen, isAr, lab]);

  const beakerZoneRef = useRef<HTMLDivElement>(null);
  const activePourRef = useRef<ReagentKind | null>(null);
  const labRef = useRef(lab);
  const evalOpenRef = useRef(false);
  const labPadOpenRef = useRef(false);
  const onExitRef = useRef(onExit);
  const highRpmLoggedRef = useRef(false);

  activePourRef.current = activePour;
  labPadOpenRef.current = labPadOpen;
  labRef.current = lab;
  evalOpenRef.current = evaluation !== null;
  onExitRef.current = onExit;

  // ================= HISTORY API BACK-GESTURE STACK =================
  useEffect(() => {
    const cur = window.history.state;
    if (!isLabCraftHistoryState(cur)) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
      window.history.pushState(createHistoryState(1, 'mobile_phase_studio'), '');
    } else if (cur.depth === 0) {
      window.history.pushState(createHistoryState(1, 'mobile_phase_studio'), '');
    }

    const handlePopState = () => {
      if (evalOpenRef.current) {
        setEvaluation(null);
        return;
      }
      labAudio.stopPourLoop();
      labAudio.stopStirrerHum();
      onExitRef.current();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      labAudio.stopPourLoop();
      labAudio.stopStirrerHum();
    };
  }, []);

  const triggerUnifiedBack = useCallback(() => {
    labAudio.playClick();
    if (evalOpenRef.current) {
      setEvaluation(null);
      return;
    }
    labAudio.stopPourLoop();
    labAudio.stopStirrerHum();
    const cur = window.history.state;
    if (isLabCraftHistoryState(cur) && cur.depth > 0) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
    }
    onExitRef.current();
  }, []);

  // ================= 60 FPS CHEMISTRY & STIRRER SIMULATION LOOP (ON-DEMAND) =================
  const needsSimLoop =
    activePour !== null ||
    (lab.stirBarInBeaker && lab.rpm > 0) ||
    lab.bubbleIntensity > 0 ||
    lab.phProbeDipped;

  useEffect(() => {
    if (!needsSimLoop) {
      setLivePh((prev) => (prev === null ? prev : null));
      return;
    }

    let rafId = 0;
    let prevMs = performance.now();
    let elapsedSec = 0;
    let accumDt = 0;
    let lastPhEmitMs = 0;
    let lastPhVal: number | null = null;

    const step = (now: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (now - prevMs) / 1000));
      prevMs = now;
      elapsedSec += dt;
      accumDt += dt;

      if (accumDt >= 0.045) {
        const stepDt = accumDt;
        accumDt = 0;
        const pour = activePourRef.current;
        setLab((prev) => {
          let next = prev;
          if (pour) {
            next = dispenseReagentStep(next, pour, stepDt);
            const ratio =
              getTotalVolumeMl(next) / MOBILE_PHASE_TARGETS.maxBeakerCapacityMl;
            labAudio.updatePourPitch(ratio);
          }
          next = stepStirrerPhysics(next, stepDt);
          labRef.current = next;
          return next;
        });
      }

      if (now - lastPhEmitMs > 140) {
        lastPhEmitMs = now;
        const reading = computeLiveProbePh(labRef.current, elapsedSec);
        if (reading !== lastPhVal) {
          lastPhVal = reading;
          setLivePh(reading);
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [needsSimLoop]);

  // Sync continuous magnetic stirrer Web Audio hum with live RPM & mute state
  useEffect(() => {
    if (muted || evaluation !== null) {
      labAudio.stopStirrerHum();
      return;
    }
    labAudio.updateStirrerHum(lab.rpm, lab.stirBarInBeaker);
  }, [lab.rpm, lab.stirBarInBeaker, muted, evaluation]);

  // Global pointer-up safety net so holding a nozzle never sticks if pointer leaves window
  useEffect(() => {
    if (!activePour) return;
    const stopAll = () => {
      setActivePour(null);
      labAudio.stopPourLoop();
    };
    window.addEventListener('pointerup', stopAll);
    window.addEventListener('pointercancel', stopAll);
    window.addEventListener('blur', stopAll);
    return () => {
      window.removeEventListener('pointerup', stopAll);
      window.removeEventListener('pointercancel', stopAll);
      window.removeEventListener('blur', stopAll);
    };
  }, [activePour]);

  const startPouring = useCallback((reagent: ReagentKind) => {
    setActivePour(reagent);
    const ratio =
      getTotalVolumeMl(labRef.current) /
      MOBILE_PHASE_TARGETS.maxBeakerCapacityMl;
    labAudio.startPourLoop(ratio);
  }, []);

  const stopPouring = useCallback(() => {
    setActivePour(null);
    labAudio.stopPourLoop();
  }, []);

  // ================= PHYSICAL DRAG & DROP FOR PTFE STIR BAR & pH ELECTRODE =================
  const isPointOverBeaker = useCallback((x: number, y: number): boolean => {
    const rect = beakerZoneRef.current?.getBoundingClientRect();
    if (!rect) return false;
    const pad = 26;
    return (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    );
  }, []);

  const beginToolDrag = (
    kind: 'stirbar' | 'phprobe',
    e: React.PointerEvent
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (kind === 'stirbar' && lab.stirBarInBeaker) return;

    const over = isPointOverBeaker(e.clientX, e.clientY);
    setFloatingDrag({
      kind,
      clientX: e.clientX,
      clientY: e.clientY,
      overBeaker: over,
    });
  };

  useEffect(() => {
    if (!floatingDrag) return;

    const handleMove = (e: PointerEvent) => {
      const over = isPointOverBeaker(e.clientX, e.clientY);
      setFloatingDrag((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              overBeaker: over,
            }
          : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      const over = isPointOverBeaker(e.clientX, e.clientY);
      const kind = floatingDrag.kind;
      setFloatingDrag(null);

      if (kind === 'stirbar' && over) {
        labAudio.playGlassClink();
        setStirBarDropTrigger((c) => c + 1);
        setLab((prev) => dropStirBarInBeaker(prev));
      } else if (kind === 'phprobe') {
        if (over && !labRef.current.phProbeDipped) {
          labAudio.playLiquidDrop();
          setLab((prev) => setPhProbeDipped(prev, true));
        } else if (!over && labRef.current.phProbeDipped) {
          labAudio.playClick();
          setLab((prev) => setPhProbeDipped(prev, false));
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [floatingDrag, isPointOverBeaker]);

  // ================= LIVE LABPAD STEP TRACKING & HIGH-RPM MISTAKE LOGGING =================
  useEffect(() => {
    const meohDiff = Math.abs(lab.methanolMl - MOBILE_PHASE_TARGETS.methanolMl);
    const waterDiff = Math.abs(lab.waterMl - MOBILE_PHASE_TARGETS.waterMl);
    if (meohDiff <= 4 && waterDiff <= 4 && lab.methanolMl > 0 && lab.waterMl > 0) {
      markStepDone?.('weigh-and-dissolve');
    }
    if (
      lab.phProbeDipped &&
      lab.mixHomogeneity >= MOBILE_PHASE_TARGETS.minHomogeneityForMixed
    ) {
      markStepDone?.('adjust-target-ph');
    }
    if (evaluation !== null) {
      markStepDone?.('filter-and-degas');
    }
  }, [
    markStepDone,
    lab.methanolMl,
    lab.waterMl,
    lab.phProbeDipped,
    lab.mixHomogeneity,
    evaluation,
  ]);

  useEffect(() => {
    if (lab.rpm > MOBILE_PHASE_TARGETS.maxSafeRpm && !highRpmLoggedRef.current) {
      highRpmLoggedRef.current = true;
      logMistake?.({
        id: 'mistake-mp-high-rpm-bubbles',
        code: 'mp-high-rpm-bubbles',
        severity: 'major',
        stepNumber: 2,
        whatWentWrong: {
          ar: 'تم رفع سرعة المحرك المغناطيسي فوق 1000 RPM مما سبب تجوفاً وفقاعات هواء داخل الطور المتحرك.',
          en: 'Magnetic stirrer exceeded 1000 RPM, causing vortex cavitation and air entrainment in the mobile phase.',
        },
        whyThisHappened: {
          ar: 'الفقاعات الذائبة والمحتبسة في الطور المتحرك تتجمع في رأس مضخة HPLC وتنتج قمم ضوضاء حادة.',
          en: 'Entrained air bubbles collect in HPLC pump check-valves, producing unstable baseline noise and flow loss.',
        },
        whatIsCorrect: {
          ar: 'حافظ على سرعة مزج معتدلة بين 300 و 800 RPM حتى بلوغ تجانس ≥ 85% دون فقاعات.',
          en: 'Maintain a smooth stirring speed between 300 and 800 RPM until ≥ 85% homogeneity without cavitation.',
        },
      });
    }
  }, [lab.rpm, logMistake]);

  // ================= ACTIONS: RESET & CHECK RESULT =================
  const handleReset = useCallback(() => {
    labAudio.playClick();
    labAudio.stopPourLoop();
    labAudio.stopStirrerHum();
    highRpmLoggedRef.current = false;
    diagnostics?.resetDiagnostics();
    setActivePour(null);
    setFloatingDrag(null);
    setLivePh(null);
    setEvaluation(null);
    setLab(createInitialMobilePhaseState());
  }, [diagnostics]);

  const handleCheckResult = useCallback(() => {
    labAudio.stopPourLoop();
    labAudio.stopStirrerHum();
    setActivePour(null);
    const result = evaluateMobilePhase(labRef.current);
    setEvaluation(result);
    if (!result.passed) {
      for (const issue of result.issues) {
        logMistake?.({
          id: `mistake-mp-${issue.code}`,
          code: `mp-${issue.code}`,
          severity: issue.severity === 'error' ? 'critical' : 'major',
          whatWentWrong: {
            ar: formatDiagnosisText(issue, 'ar'),
            en: formatDiagnosisText(issue, 'en'),
          },
          whyThisHappened: {
            ar: 'انحراف نسبة الميثانول/الماء أو الـ pH يغيّر زمن الاستبقاء (Rt) ومطابقة التماثل في عمود HPLC C18.',
            en: 'Deviating organic/aqueous ratio or buffer pH shifts HPLC C18 retention time (Rt) and peak tailing.',
          },
          whatIsCorrect: {
            ar: 'أضف 60.0 mL ميثانول + 40.0 mL ماء (بنسبة 60:40)، امزج فوق 85%، واضبط pH = 6.80 ± 0.10.',
            en: 'Dispense 60.0 mL Methanol + 40.0 mL Water (60:40), mix to ≥ 85%, and adjust pH to 6.80 ± 0.10.',
          },
        });
      }
    }
    onCompleted?.(result.score, result.passed);

    window.history.pushState(
      createHistoryState(2, 'mobile_phase_result', { overlay: 'result' }),
      ''
    );

    if (result.passed) {
      labAudio.playSuccessFanfare();
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.62 },
        });
      } catch {
        // Ignore headless canvas restrictions
      }
    } else {
      labAudio.playFailureTone();
    }
  }, [logMistake, onCompleted]);

  const formatDiagnosis = (issue: DiagnosisIssue): string => {
    switch (issue.code) {
      case 'methanol_over':
        return t('mobilePhase.errMethanolOver', {
          delta: (issue.deltaMl ?? 0).toFixed(1),
        });
      case 'methanol_under':
        return t('mobilePhase.errMethanolUnder', {
          delta: (issue.deltaMl ?? 0).toFixed(1),
        });
      case 'water_over':
        return t('mobilePhase.errWaterOver', {
          delta: (issue.deltaMl ?? 0).toFixed(1),
        });
      case 'water_under':
        return t('mobilePhase.errWaterUnder', {
          delta: (issue.deltaMl ?? 0).toFixed(1),
        });
      case 'ph_acidic':
        return t('mobilePhase.errPhAcidic', {
          delta: (issue.deltaPh ?? 0).toFixed(2),
        });
      case 'ph_alkaline':
        return t('mobilePhase.errPhAlkaline', {
          delta: (issue.deltaPh ?? 0).toFixed(2),
        });
      case 'missing_stir_bar':
        return t('mobilePhase.errMissingStirBar');
      case 'unmixed_solution':
        return t('mobilePhase.errUnmixed');
      case 'measured_before_mixing':
        return t('mobilePhase.errMeasuredBeforeMix');
      case 'air_bubbles_high_rpm':
        return t('mobilePhase.errHighRpmBubbles');
      case 'ph_not_checked':
        return t('mobilePhase.errPhNotChecked');
    }
  };

  const totalMl = getTotalVolumeMl(lab);
  const mixPct = Math.round(lab.mixHomogeneity * 100);
  const isOverRpm = lab.rpm > MOBILE_PHASE_TARGETS.maxSafeRpm;
  const isMixed = lab.mixHomogeneity >= MOBILE_PHASE_TARGETS.minHomogeneityForMixed;
  const getReagentAmount = (kind: ReagentKind): number => {
    switch (kind) {
      case 'methanol':
        return lab.methanolMl;
      case 'water':
        return lab.waterMl;
      case 'acidBuffer':
        return lab.acidBufferMl;
      case 'baseBuffer':
        return lab.baseBufferMl;
    }
  };

  const resultRows: StudioComparisonRow[] = evaluation
    ? [
        {
          id: 'methanol',
          parameter: t('mobilePhase.rowMethanol'),
          target: '60.0 mL',
          yours: `${evaluation.methanolMl.toFixed(1)} mL`,
          inSpec: evaluation.methanolInSpec,
        },
        {
          id: 'water',
          parameter: t('mobilePhase.rowWater'),
          target: '40.0 mL',
          yours: `${evaluation.waterMl.toFixed(1)} mL`,
          inSpec: evaluation.waterInSpec,
        },
        {
          id: 'ph',
          parameter: t('mobilePhase.rowPh'),
          target: '6.80 ± 0.10',
          yours:
            evaluation.totalVolumeMl >= 5 ? evaluation.finalPh.toFixed(2) : '--',
          inSpec: evaluation.phInSpec,
        },
        {
          id: 'mix',
          parameter: t('mobilePhase.rowMix'),
          target: '≥ 85%',
          yours: `${evaluation.mixPercent}%`,
          inSpec: evaluation.mixedInSpec,
        },
      ]
    : [];

  const resultDiagnoses: StudioDiagnosisItem[] = evaluation
    ? evaluation.issues.length === 0
      ? [
          {
            id: 'perfect',
            severity: 'success',
            body: t('mobilePhase.diagnosisPerfect'),
          },
        ]
      : evaluation.issues.map((issue) => ({
          id: issue.code,
          severity: issue.severity === 'error' ? 'error' : 'warning',
          body: formatDiagnosis(issue),
        }))
    : [];

  return (
    <div
      dir={dir}
      data-testid="mobile-phase-workbench"
      className="h-dvh w-screen overflow-hidden flex flex-col select-none touch-none studio-backdrop text-slate-900"
    >
      {/* ==================== UNIFIED SINGLE-HERO STUDIO TOP BAR ==================== */}
      <StudioTopBar
        backLabel={t('mobilePhase.backToLabs')}
        onBack={() => {
          if (labPadOpenRef.current) {
            setLabPadOpen(false);
            return;
          }
          triggerUnifiedBack();
        }}
        onReset={handleReset}
        resetLabel={t('mobilePhase.resetBtn')}
        goalText={t('mobilePhase.goalPill')}
        goalIcon={
          <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        onOpenLabPad={() => setLabPadOpen(true)}
        labPadTestId="mp-labpad-btn"
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="mp-back-btn"
        resetTestId="mp-reset-btn"
        goalTestId="mp-goal-pill"
        muteTestId="mp-mute-btn"
        langTestId="mp-lang-toggle"
      />

      {/* ==================== SINGLE-HERO TACTILE STUDIO STAGE ==================== */}
      {isShortLandscape ? (
        <main className="flex-1 min-h-0 w-full relative grid grid-cols-[minmax(196px,26%)_minmax(0,1fr)_minmax(184px,25%)] gap-2.5 px-3 py-1.5 overflow-hidden items-stretch">
          {/* COLUMN 1: 2x2 REAGENT NOZZLE GRID + CHECK RESULT CTA */}
          <section
            aria-label={t('mobilePhase.holdToPour')}
            data-testid="mp-nozzle-rack"
            data-tour="mp-nozzle-rack"
            className="flex flex-col justify-between gap-1.5 min-w-0 min-h-0 z-10"
          >
            <div className="space-y-1.5 min-h-0">
              <div className="grid grid-cols-2 gap-1.5 w-full">
                {REAGENT_CONFIG.map((cfg) => {
                  const pouring = activePour === cfg.id;
                  const amount = getReagentAmount(cfg.id);
                  return (
                    <button
                      key={cfg.id}
                      type="button"
                      data-testid={`nozzle-${cfg.id}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        startPouring(cfg.id);
                      }}
                      onPointerUp={stopPouring}
                      onPointerLeave={() => {
                        if (pouring) stopPouring();
                      }}
                      onPointerCancel={stopPouring}
                      onKeyDown={(e) => {
                        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                          e.preventDefault();
                          startPouring(cfg.id);
                        }
                      }}
                      onKeyUp={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          stopPouring();
                        }
                      }}
                      className={`w-full rounded-xl border-2 border-b-[3px] px-1.5 py-2 flex flex-col items-center gap-0.5 transition-all duration-100 cursor-pointer touch-none ${
                        pouring
                          ? `${cfg.activeBg} translate-y-0.5 border-b-2 shadow-inner`
                          : `${cfg.accentBg} hover:brightness-[0.98] shadow-xs`
                      }`}
                    >
                      <div className="flex items-center gap-1 max-w-full">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            pouring ? 'bg-white' : cfg.dotColor
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-[10.5px] font-extrabold leading-tight truncate">
                          {t(cfg.labelKey)}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        data-testid={`nozzle-vol-${cfg.id}`}
                        className={`font-lab-mono text-[11.5px] font-extrabold tabular-nums whitespace-nowrap ${
                          pouring ? 'text-white' : 'text-slate-800'
                        }`}
                      >
                        {amount.toFixed(1)} mL
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-slate-600 font-bold text-center leading-tight">
                {t('mobilePhase.holdToPour')}
              </p>
            </div>

            <button
              type="button"
              data-testid="mp-check-result-btn"
              onClick={handleCheckResult}
              className="tactile-btn h-10 w-full px-3 rounded-xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('mobilePhase.checkResultBtn')}</span>
            </button>
          </section>

          {/* COLUMN 2: HERO 100 mL BEAKER SEATED ON MAGNETIC STIRRER */}
          <div
            data-tour="mp-stirrer-hero"
            className="relative flex flex-col items-center justify-end min-w-0 min-h-0 h-full"
          >
            {/* OVER-RPM Warning Toast */}
            <AnimatePresence>
              {isOverRpm && shouldShowAlert && (
                <motion.div
                  data-testid="mp-high-rpm-warning"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className="absolute top-1 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-xl bg-rose-600 text-white shadow-lg border border-rose-400 flex items-center gap-1.5 text-[11px] font-extrabold whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-200" />
                  <span>{t('mobilePhase.highRpmWarning')}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Beaker Canvas — flex-1 min-h-0 ensures ZERO overlap with top strip or stirrer */}
            <div
              ref={beakerZoneRef}
              data-testid="mp-beaker-dropzone"
              className="relative flex-1 min-h-0 w-full max-w-[270px] -mb-2 z-10"
            >
              <BeakerVortexCanvas
                state={lab}
                activePour={activePour}
                dropHighlight={
                  floatingDrag?.overBeaker ? floatingDrag.kind : null
                }
                stirBarDropTrigger={stirBarDropTrigger}
              />
            </div>

            {/* White Ceramic Stirrer Top Plate */}
            <div
              className="w-[184px] h-3.5 rounded-xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/80 shadow-xs relative z-[5] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <div className="w-24 h-1 rounded-full bg-slate-200/80" />
            </div>

            {/* Compact Digital Magnetic Stirrer Chassis */}
            <div
              data-testid="mp-stirrer-chassis"
              className="w-full max-w-[296px] -mt-1 rounded-2xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border border-slate-600/80 px-2.5 py-2 shadow-xl relative z-[6] shrink-0"
            >
              <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 mb-1 px-0.5">
                <span className="truncate">{t('mobilePhase.stirrerTitle')}</span>
                <span dir="ltr" className="font-lab-mono text-sky-400 shrink-0 ms-1">
                  MAGNETIC STIRRER
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-700/90 px-2 py-1.5 shadow-inner space-y-1">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-[9px] font-bold text-slate-400 shrink-0">
                      {t('mobilePhase.rpmLabel')}
                    </span>
                    <div
                      dir="ltr"
                      data-testid="mp-rpm-readout"
                      className={`font-lab-mono text-sm font-extrabold tabular-nums leading-none whitespace-nowrap ${
                        isOverRpm
                          ? 'text-rose-400'
                          : lab.rpm > 0
                            ? 'text-sky-400'
                            : 'text-slate-300'
                      }`}
                    >
                      {lab.rpm}{' '}
                      <span className="text-[8.5px] font-bold text-slate-400">
                        RPM
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800">
                    <div className="min-w-0">
                      <div className="text-[8px] font-bold text-slate-500 truncate">
                        {t('mobilePhase.volLabel')}
                      </div>
                      <div
                        dir="ltr"
                        data-testid="mp-total-vol-readout"
                        className="font-lab-mono text-[10.5px] font-extrabold text-emerald-400 tabular-nums whitespace-nowrap"
                      >
                        {totalMl.toFixed(1)} mL
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[8px] font-bold text-slate-500 truncate">
                        {t('mobilePhase.mixLabel')}
                      </div>
                      <div
                        dir="ltr"
                        data-testid="mp-mix-readout"
                        className={`font-lab-mono text-[10.5px] font-extrabold tabular-nums whitespace-nowrap ${
                          isMixed ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {mixPct}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-center shrink-0 scale-[0.82] -my-2">
                  <RotaryRpmDial
                    rpm={lab.rpm}
                    onChangeRpm={(nextRpm) =>
                      setLab((prev) => setStirrerRpm(prev, nextRpm))
                    }
                    ariaLabel={t('mobilePhase.rpmLabel')}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* COLUMN 3: FULL pH METER + GLASS ELECTRODE + PTFE STIR BAR */}
          <div className="flex flex-col justify-between gap-2 min-w-0 min-h-0">
            <div
              data-testid="mp-ph-meter"
              data-tour="mp-ph-meter"
              className="w-full rounded-2xl bg-white/92 border border-slate-200/90 shadow-xs p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-extrabold text-slate-800 leading-tight">
                  {t('mobilePhase.phMeterLabel')}
                </span>
                <Gauge className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 px-2 py-1.5 text-center">
                <div
                  dir="ltr"
                  data-testid="mp-ph-readout"
                  className={`font-lab-mono text-base font-extrabold tabular-nums ${
                    livePh === null
                      ? 'text-slate-500'
                      : Math.abs(livePh - MOBILE_PHASE_TARGETS.phTarget) <=
                          MOBILE_PHASE_TARGETS.phTolerance && isMixed
                        ? 'text-emerald-400'
                        : 'text-sky-300'
                  }`}
                >
                  {livePh !== null ? `pH ${livePh.toFixed(2)}` : 'pH --.--'}
                </div>
                <div
                  data-testid="mp-ph-status"
                  className={`text-[9.5px] font-bold ${
                    !lab.phProbeDipped
                      ? 'text-slate-400'
                      : isMixed
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                  }`}
                >
                  {!lab.phProbeDipped
                    ? t('mobilePhase.phStatusDry')
                    : isMixed
                      ? t('mobilePhase.phStatusStable')
                      : t('mobilePhase.phStatusUnmixed')}
                </div>
              </div>

              <button
                type="button"
                data-testid="mp-ph-probe-tool"
                onPointerDown={(e) => beginToolDrag('phprobe', e)}
                className={`w-full rounded-xl border px-2 py-1.5 flex items-center justify-center gap-2 transition-colors cursor-grab active:cursor-grabbing touch-none ${
                  lab.phProbeDipped
                    ? 'bg-sky-50 border-sky-300 text-sky-900'
                    : 'bg-slate-50 border-dashed border-slate-300 hover:border-sky-400 text-slate-700'
                }`}
              >
                <div className="w-2.5 h-6 rounded-full bg-gradient-to-b from-sky-600 via-sky-500 to-emerald-400 border border-slate-400/50 shrink-0" aria-hidden="true" />
                <div className="text-start min-w-0">
                  <span className="text-[11px] font-extrabold leading-tight block">
                    {t('mobilePhase.phProbeLabel')}
                  </span>
                  <span className="text-[9.5px] font-semibold text-slate-500 leading-tight block">
                    {lab.phProbeDipped
                      ? t('mobilePhase.phProbeDippedHint')
                      : t('mobilePhase.phProbeDragHint')}
                  </span>
                </div>
              </button>
            </div>

            <div
              data-testid="mp-stirbar-tray"
              className="w-full rounded-2xl bg-white/92 border border-slate-200/90 shadow-xs px-2 py-2 flex flex-col items-center gap-1.5"
            >
              <span className="text-[10.5px] font-extrabold text-slate-700 text-center leading-tight">
                {t('mobilePhase.stirBarLabel')}
              </span>

              {!lab.stirBarInBeaker ? (
                <button
                  type="button"
                  data-testid="mp-stirbar-tool"
                  onPointerDown={(e) => beginToolDrag('stirbar', e)}
                  aria-label={t('mobilePhase.stirBarDragHint')}
                  className="group relative w-full h-10 rounded-xl bg-slate-50 border border-dashed border-slate-300 hover:border-sky-400 hover:bg-sky-50/40 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none transition-colors"
                >
                  <div className="w-14 h-3.5 rounded-full bg-gradient-to-b from-white via-slate-100 to-slate-300 border border-slate-300 shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
                    <span className="w-1 h-full bg-slate-300/80" />
                  </div>
                </button>
              ) : (
                <div
                  data-testid="mp-stirbar-placed"
                  className="w-full h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[10.5px] font-extrabold text-emerald-700 text-center px-1"
                >
                  {t('mobilePhase.stirBarInBeaker')}
                </div>
              )}
            </div>
          </div>
        </main>
      ) : (
      <main className="flex-1 min-h-0 relative flex flex-col items-center justify-between px-2 sm:px-6 pt-2 sm:pt-2.5 pb-3 sm:pb-4 overflow-hidden">
        {/* 1) OVERHEAD 4 HOLD-TO-DISPENSE REAGENT NOZZLES */}
        <section
          aria-label={t('mobilePhase.holdToPour')}
          data-testid="mp-nozzle-rack"
          data-tour="mp-nozzle-rack"
          className="w-full max-w-2xl z-10 flex flex-col items-center"
        >
          <div className="grid grid-cols-4 gap-2 sm:gap-3 w-full">
            {REAGENT_CONFIG.map((cfg) => {
              const pouring = activePour === cfg.id;
              const amount = getReagentAmount(cfg.id);
              return (
                <div key={cfg.id} className="flex flex-col items-center">
                  <button
                    type="button"
                    data-testid={`nozzle-${cfg.id}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      startPouring(cfg.id);
                    }}
                    onPointerUp={stopPouring}
                    onPointerLeave={() => {
                      if (pouring) stopPouring();
                    }}
                    onPointerCancel={stopPouring}
                    onKeyDown={(e) => {
                      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                        e.preventDefault();
                        startPouring(cfg.id);
                      }
                    }}
                    onKeyUp={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        stopPouring();
                      }
                    }}
                    className={`w-full rounded-2xl border-2 border-b-4 px-1.5 py-1.5 sm:px-3 sm:py-2.5 flex flex-col items-center gap-0.5 transition-all duration-100 cursor-pointer touch-none ${
                      pouring
                        ? `${cfg.activeBg} translate-y-0.5 border-b-2 shadow-inner`
                        : `${cfg.accentBg} hover:brightness-[0.98] shadow-xs`
                    }`}
                  >
                    <div className="flex items-center gap-1 max-w-full">
                      <span
                        className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${
                          pouring ? 'bg-white' : cfg.dotColor
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-[10px] sm:text-xs font-extrabold leading-tight truncate">
                        {t(cfg.labelKey)}
                      </span>
                    </div>
                    <div
                      dir="ltr"
                      data-testid={`nozzle-vol-${cfg.id}`}
                      className={`font-lab-mono text-[11px] sm:text-sm font-extrabold tabular-nums whitespace-nowrap ${
                        pouring ? 'text-white' : 'text-slate-800'
                      }`}
                    >
                      {amount.toFixed(1)} mL
                    </div>
                  </button>

                  {/* Sleek Stainless Dispenser Spout Tip pointing toward Beaker */}
                  <div
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-b-lg bg-gradient-to-b ${cfg.nozzleTint} border-x border-b border-slate-300/90 shadow-xs relative`}
                    aria-hidden="true"
                  >
                    {pouring && (
                      <span className="absolute left-1/2 -translate-x-1/2 -bottom-2 w-1.5 h-2.5 rounded-full bg-sky-400/90" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">
            {t('mobilePhase.holdToPour')}
          </p>
        </section>

        {/* OVER-RPM CAVITATION WARNING TOAST (>1000 RPM) */}
        <AnimatePresence>
          {isOverRpm && shouldShowAlert && (
            <motion.div
              data-testid="mp-high-rpm-warning"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="absolute top-[118px] sm:top-[126px] left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-rose-600 text-white shadow-lg border border-rose-400 flex items-center gap-2 text-xs sm:text-sm font-extrabold whitespace-nowrap max-w-[92vw]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-200" />
              <span className="truncate">{t('mobilePhase.highRpmWarning')}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2) CENTER STUDIO BENCH: PTFE STIR BAR | HERO BEAKER + MAGNETIC STIRRER | DIGITAL pH PROBE */}
        <div className="flex-1 min-h-0 w-full max-w-5xl flex items-end justify-center gap-1.5 sm:gap-7 lg:gap-12 pb-1">
          {/* START SIDE: DRAGGABLE WHITE PTFE MAGNETIC STIR BAR ON SILICONE TRAY */}
          <div className="flex flex-col items-center gap-2 w-[84px] sm:w-36 shrink-0 pb-1 sm:pb-2">
            <div
              data-testid="mp-stirbar-tray"
              className="w-full rounded-2xl bg-white/88 border border-slate-200/90 shadow-xs px-1.5 sm:px-2.5 py-2 sm:py-3 flex flex-col items-center gap-1.5 sm:gap-2"
            >
              <span className="text-[9px] sm:text-xs font-extrabold text-slate-700 text-center leading-tight">
                {t('mobilePhase.stirBarLabel')}
              </span>

              {!lab.stirBarInBeaker ? (
                <button
                  type="button"
                  data-testid="mp-stirbar-tool"
                  onPointerDown={(e) => beginToolDrag('stirbar', e)}
                  aria-label={t('mobilePhase.stirBarDragHint')}
                  className="group relative w-full h-11 sm:h-12 rounded-xl bg-slate-50 border border-dashed border-slate-300 hover:border-sky-400 hover:bg-sky-50/40 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none transition-colors"
                >
                  {/* Realistic Glossy White PTFE Capsule */}
                  <div className="w-11 sm:w-14 h-3.5 rounded-full bg-gradient-to-b from-white via-slate-100 to-slate-300 border border-slate-300 shadow-[0_3px_8px_rgba(15,23,42,0.18)] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <span className="w-1 h-full bg-slate-300/80" />
                  </div>
                </button>
              ) : (
                <div
                  data-testid="mp-stirbar-placed"
                  className="w-full h-11 sm:h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold text-emerald-700 text-center px-1"
                >
                  {t('mobilePhase.stirBarInBeaker')}
                </div>
              )}

              <span className="text-[9px] sm:text-[10px] font-semibold text-slate-500 text-center leading-snug">
                {lab.stirBarInBeaker
                  ? t('mobilePhase.dialHint')
                  : t('mobilePhase.stirBarDragHint')}
              </span>
            </div>
          </div>

          {/* SINGLE HERO CENTERPIECE: BOROSILICATE BEAKER + DIGITAL MAGNETIC STIRRER HOTPLATE */}
          <div
            data-tour="mp-stirrer-hero"
            className="relative flex flex-col items-center justify-end shrink-0 h-full"
          >
            {/* Hero Borosilicate Glass Beaker Drop Zone */}
            <div
              ref={beakerZoneRef}
              data-testid="mp-beaker-dropzone"
              className="relative flex-1 min-h-[185px] max-h-[255px] sm:max-h-[385px] w-[198px] sm:w-[365px] -mb-3 z-10"
            >
              <BeakerVortexCanvas
                state={lab}
                activePour={activePour}
                dropHighlight={
                  floatingDrag?.overBeaker ? floatingDrag.kind : null
                }
                stirBarDropTrigger={stirBarDropTrigger}
              />
            </div>

            {/* White Ceramic Stirrer Top Plate */}
            <div
              className="w-[186px] sm:w-[322px] h-5 sm:h-7 rounded-2xl bg-gradient-to-b from-white via-slate-50 to-slate-200 border border-slate-300/80 shadow-[0_6px_16px_rgba(15,23,42,0.12)] relative z-[5] flex items-center justify-center"
              aria-hidden="true"
            >
              <div className="w-28 sm:w-48 h-1.5 rounded-full bg-slate-200/80" />
            </div>

            {/* Sleek Digital Magnetic Stirrer Chassis (Single-Hero Studio Aesthetic) */}
            <div
              data-testid="mp-stirrer-chassis"
              className="w-[214px] sm:w-[364px] -mt-1.5 rounded-3xl bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border border-slate-600/80 px-2.5 sm:px-5 pt-2.5 sm:pt-3.5 pb-2.5 sm:pb-3.5 shadow-[0_24px_45px_-12px_rgba(15,23,42,0.38),0_8px_18px_-6px_rgba(15,23,42,0.22)] relative z-[6]"
            >
              {/* Subtle top metallic trim */}
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold text-slate-400 mb-1.5 sm:mb-2 px-0.5">
                <span className="truncate">{t('mobilePhase.stirrerTitle')}</span>
                <span dir="ltr" className="font-lab-mono text-sky-400 shrink-0 ms-1">
                  MAGNETIC STIRRER
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 sm:gap-3">
                {/* Digital LED Readout Console */}
                <div className="flex-1 min-w-0 rounded-2xl bg-slate-950 border border-slate-700/90 p-2 sm:p-3 shadow-inner space-y-1.5 sm:space-y-2">
                  {/* Live RPM Readout */}
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 shrink-0">
                      {t('mobilePhase.rpmLabel')}
                    </span>
                    <div
                      dir="ltr"
                      data-testid="mp-rpm-readout"
                      className={`font-lab-mono text-base sm:text-2xl font-extrabold tabular-nums leading-none whitespace-nowrap ${
                        isOverRpm
                          ? 'text-rose-400'
                          : lab.rpm > 0
                            ? 'text-sky-400'
                            : 'text-slate-300'
                      }`}
                    >
                      {lab.rpm}{' '}
                      <span className="text-[9px] sm:text-[10px] font-bold text-slate-400">
                        RPM
                      </span>
                    </div>
                  </div>

                  {/* Volume & Homogeneity Sub-Row */}
                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2 pt-1.5 border-t border-slate-800">
                    <div className="min-w-0">
                      <div className="text-[8px] sm:text-[9px] font-bold text-slate-500 truncate">
                        {t('mobilePhase.volLabel')}
                      </div>
                      <div
                        dir="ltr"
                        data-testid="mp-total-vol-readout"
                        className="font-lab-mono text-[10.5px] sm:text-sm font-extrabold text-emerald-400 tabular-nums whitespace-nowrap"
                      >
                        {totalMl.toFixed(1)} mL
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[8px] sm:text-[9px] font-bold text-slate-500 truncate">
                        {t('mobilePhase.mixLabel')}
                      </div>
                      <div
                        dir="ltr"
                        data-testid="mp-mix-readout"
                        className={`font-lab-mono text-[10.5px] sm:text-sm font-extrabold tabular-nums whitespace-nowrap ${
                          isMixed ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {mixPct}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tactile Rotary RPM Dial (0–1200 RPM) */}
                <div className="flex flex-col items-center shrink-0">
                  <RotaryRpmDial
                    rpm={lab.rpm}
                    onChangeRpm={(nextRpm) =>
                      setLab((prev) => setStirrerRpm(prev, nextRpm))
                    }
                    ariaLabel={t('mobilePhase.rpmLabel')}
                  />
                  <span className="text-[9px] font-bold text-slate-400 -mt-0.5">
                    {t('mobilePhase.dialHint')}
                  </span>
                </div>
              </div>
            </div>

            {/* Soft Studio Floor Contact Shadow directly beneath Stirrer Base */}
            <div
              className="w-[214px] sm:w-[392px] h-4 -mt-2 rounded-full bg-slate-900/18 blur-md pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* END SIDE: BENCH DIGITAL pH METER & DRAGGABLE GLASS pH ELECTRODE */}
          <div className="flex flex-col items-center gap-2 w-[90px] sm:w-40 shrink-0 pb-1 sm:pb-2">
            {/* Digital pH Meter Bezel */}
            <div
              data-testid="mp-ph-meter"
              data-tour="mp-ph-meter"
              className="w-full rounded-2xl bg-white/90 border border-slate-200/90 shadow-xs p-1.5 sm:p-3 space-y-1.5 sm:space-y-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] sm:text-xs font-extrabold text-slate-700 leading-tight">
                  {t('mobilePhase.phMeterLabel')}
                </span>
                <Gauge className="w-3.5 h-3.5 text-sky-600 shrink-0 hidden sm:block" aria-hidden="true" />
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 px-1.5 sm:px-2.5 py-1.5 sm:py-2 text-center">
                <div
                  dir="ltr"
                  data-testid="mp-ph-readout"
                  className={`font-lab-mono text-xs sm:text-xl font-extrabold tabular-nums ${
                    livePh === null
                      ? 'text-slate-500'
                      : Math.abs(livePh - MOBILE_PHASE_TARGETS.phTarget) <=
                          MOBILE_PHASE_TARGETS.phTolerance && isMixed
                        ? 'text-emerald-400'
                        : 'text-sky-300'
                  }`}
                >
                  {livePh !== null ? `pH ${livePh.toFixed(2)}` : 'pH --.--'}
                </div>
                <div
                  data-testid="mp-ph-status"
                  className={`text-[10px] font-bold mt-0.5 ${
                    !lab.phProbeDipped
                      ? 'text-slate-400'
                      : isMixed
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                  }`}
                >
                  {!lab.phProbeDipped
                    ? t('mobilePhase.phStatusDry')
                    : isMixed
                      ? t('mobilePhase.phStatusStable')
                      : t('mobilePhase.phStatusUnmixed')}
                </div>
              </div>

              {/* Draggable Glass pH Electrode Handle */}
              <button
                type="button"
                data-testid="mp-ph-probe-tool"
                onPointerDown={(e) => beginToolDrag('phprobe', e)}
                className={`w-full rounded-xl border px-2 py-2 flex flex-col items-center gap-1 transition-colors cursor-grab active:cursor-grabbing touch-none ${
                  lab.phProbeDipped
                    ? 'bg-sky-50 border-sky-300 text-sky-900'
                    : 'bg-slate-50 border-dashed border-slate-300 hover:border-sky-400 text-slate-700'
                }`}
              >
                {/* Stylized Vertical Glass Electrode Icon */}
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <div className="w-2.5 h-7 rounded-full bg-gradient-to-b from-sky-600 via-sky-500 to-emerald-400 border border-slate-400/50 shadow-xs" />
                  <span className="text-[11px] font-extrabold leading-tight">
                    {t('mobilePhase.phProbeLabel')}
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500 leading-tight text-center">
                  {lab.phProbeDipped
                    ? t('mobilePhase.phProbeDippedHint')
                    : t('mobilePhase.phProbeDragHint')}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* 3) BOTTOM ACTION ROW: SYMMETRIC CENTERED CHECK RESULT CTA */}
        <div className="w-full max-w-5xl flex items-center justify-center z-10 pt-1">
          <button
            type="button"
            data-testid="mp-check-result-btn"
            onClick={handleCheckResult}
            className="tactile-btn h-11 px-6 sm:px-8 rounded-2xl bg-sky-500 hover:bg-sky-600 border-sky-600 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-md cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('mobilePhase.checkResultBtn')}</span>
          </button>
        </div>
      </main>
      )}

      {/* ==================== FLOATING DRAGGED TOOL GHOST (POINTER TRACKED) ==================== */}
      {floatingDrag && (
        <div
          style={{
            left: `${floatingDrag.clientX}px`,
            top: `${floatingDrag.clientY}px`,
            transform: 'translate(-50%, -50%)',
          }}
          className="fixed z-50 pointer-events-none"
        >
          {floatingDrag.kind === 'stirbar' ? (
            <div
              className={`w-16 h-4.5 rounded-full bg-gradient-to-b from-white via-slate-100 to-slate-300 border-2 shadow-xl transition-transform ${
                floatingDrag.overBeaker
                  ? 'border-sky-500 scale-110'
                  : 'border-slate-400 scale-105'
              }`}
            />
          ) : (
            <div
              className={`flex flex-col items-center transition-transform ${
                floatingDrag.overBeaker ? 'scale-110' : 'scale-105'
              }`}
            >
              <div className="w-5 h-7 rounded-t-md bg-sky-600 border border-sky-700 shadow-md" />
              <div className="w-3.5 h-20 rounded-b-full bg-gradient-to-r from-slate-200 via-white to-slate-300 border border-slate-400/80 shadow-lg flex items-end justify-center pb-1">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 border border-emerald-600" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== LABPAD THEORY OVERLAY (Trigger moved to StudioTopBar) ==================== */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="chem-mobile-phase-prep"
        onClose={() => setLabPadOpen(false)}
        testId="mp-labpad-modal"
      />

      {/* ==================== UNIFIED BLURRED RESULT OVERLAY ==================== */}
      <StudioResultModal
        open={evaluation !== null}
        testId="mp-result-modal"
        labId="chem-mobile-phase-prep"
        passed={evaluation?.passed ?? false}
        title={
          evaluation?.passed
            ? t('mobilePhase.resultTitlePass')
            : t('mobilePhase.resultTitleFail')
        }
        subtitle={t('mobilePhase.title')}
        accuracyScore={evaluation?.score ?? 0}
        accuracyLabel={t('mobilePhase.accuracyLabel')}
        rows={resultRows}
        diagnoses={resultDiagnoses}
        onClose={triggerUnifiedBack}
        onRetry={handleReset}
        onBack={() => {
          labAudio.stopPourLoop();
          labAudio.stopStirrerHum();
          onExitRef.current();
        }}
        retryLabel={t('mobilePhase.retryBtn')}
        backLabel={t('mobilePhase.backCatalogBtn')}
        scoreTestId="mp-result-score"
        closeTestId="mp-result-close-btn"
        retryTestId="mp-result-retry-btn"
        backTestId="mp-result-back-btn"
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
        testId="mp-ghost-cue"
      />
    </div>
  );
}

function formatDiagnosisText(issue: DiagnosisIssue, lang: 'ar' | 'en'): string {
  const deltaMl = (issue.deltaMl ?? 0).toFixed(1);
  const deltaPh = (issue.deltaPh ?? 0).toFixed(2);
  switch (issue.code) {
    case 'methanol_over':
      return lang === 'ar'
        ? `كمية الميثانول زائدة بمقدار ${deltaMl} mL عن 60.0 mL.`
        : `Methanol volume is ${deltaMl} mL above target (60.0 mL).`;
    case 'methanol_under':
      return lang === 'ar'
        ? `كمية الميثانول ناقصة بمقدار ${deltaMl} mL عن 60.0 mL.`
        : `Methanol volume is ${deltaMl} mL below target (60.0 mL).`;
    case 'water_over':
      return lang === 'ar'
        ? `كمية الماء المقطر زائدة بمقدار ${deltaMl} mL عن 40.0 mL.`
        : `Purified water volume is ${deltaMl} mL above target (40.0 mL).`;
    case 'water_under':
      return lang === 'ar'
        ? `كمية الماء المقطر ناقصة بمقدار ${deltaMl} mL عن 40.0 mL.`
        : `Purified water volume is ${deltaMl} mL below target (40.0 mL).`;
    case 'ph_acidic':
      return lang === 'ar'
        ? `الوسط حامضي منخفض عن 6.80 بمقدار ${deltaPh}.`
        : `Mobile phase pH is ${deltaPh} units too acidic (< 6.80).`;
    case 'ph_alkaline':
      return lang === 'ar'
        ? `الوسط قاعدي مرتفع عن 6.80 بمقدار ${deltaPh}.`
        : `Mobile phase pH is ${deltaPh} units too alkaline (> 6.80).`;
    case 'missing_stir_bar':
      return lang === 'ar'
        ? 'لم تُسقَط كبسولة التحريك المغناطيسي (PTFE Stir Bar) داخل الدورق.'
        : 'PTFE magnetic stir bar was not placed inside the beaker.';
    case 'unmixed_solution':
      return lang === 'ar'
        ? 'الطور المتحرك غير متجانس (< 85%) لعدم تشغيل المحرك المغناطيسي كافياً.'
        : 'Mobile phase homogeneity is below 85% due to insufficient stirring.';
    case 'measured_before_mixing':
      return lang === 'ar'
        ? 'قِيسَ الأس الهيدروجيني قبل مزج المحلول بنسبة ≥ 85%.'
        : 'pH was probed before solution reached ≥ 85% homogeneity.';
    case 'air_bubbles_high_rpm':
      return lang === 'ar'
        ? 'تكوّنت فقاعات هواء وتجوف دوّامي بسبب سرعة تقليب تفوق 1000 RPM.'
        : 'Vortex cavitation (>1000 RPM) trapped air bubbles in the mobile phase.';
    case 'ph_not_checked':
      return lang === 'ar'
        ? 'لم يُغمس مجس pH الزجاجي للتحقق من الأس الهيدروجيني قبل التسليم.'
        : 'Glass pH electrode was not dipped to verify final pH.';
  }
}

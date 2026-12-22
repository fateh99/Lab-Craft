import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Eye,
  Focus,
  Maximize2,
  Microscope,
  Power,
  RotateCcw,
  RotateCw,
  Tablet,
  Tag,
  X,
} from 'lucide-react';
import {
  MITOSIS_PHASES,
  MitosisMicrographRef,
  MitosisPhaseId,
  MitosisSpecimenId,
  getMitosisSpecimen,
} from '../../data/mitosisSpecimens';
import {
  Microscope3DPartId,
  ProjectedLabelPoint,
  clampPopoverPosition,
} from '../../engine/microscope3dLabels';
import { MicroscopeState, ObjectivePower } from '../../engine/microscopeEngine';
import {
  MITOSIS_OBJECTIVES,
  MitosisSlidePrepState,
  computeMitosisFocusSharpness,
  computeMitosisTagSummary,
  createInitialMitosisMicroscopeState,
  createInitialMitosisPrep,
  evaluateMitosisLab,
  generateMitosisCellField,
} from '../../engine/mitosisEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { playError, playSuccess } from '../../utils/soundEngine';
import {
  Microscope3DCanvas,
  Microscope3DCanvasHandle,
} from '../microscope/Microscope3DCanvas';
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
import { MitosisLabPadModal } from './MitosisLabPadModal';
import { MitosisMicrographGallery } from './MitosisMicrographGallery';
import { MitosisOcularCanvas } from './MitosisOcularCanvas';
import { MitosisSlidePrepScene } from './MitosisSlidePrepScene';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';

export interface MitosisWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
  onCompleted?: (
    score: number,
    passed: boolean,
    specimenId: MitosisSpecimenId
  ) => void;
}

/**
 * Tactile directional arrow button supporting single tap and press-and-hold.
 */
function HoldArrowButton({
  onStep,
  ariaLabel,
  testId,
  className = '',
  children,
}: {
  onStep: () => void;
  ariaLabel: string;
  testId: string;
  className?: string;
  children: React.ReactNode;
}) {
  const timerRef = useRef<number | null>(null);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;

  const stopHold = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => stopHold, [stopHold]);

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        stepRef.current();
        stopHold();
        timerRef.current = window.setInterval(() => {
          stepRef.current();
        }, 65);
      }}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          stepRef.current();
        }
      }}
      className={`touch-none select-none cursor-pointer active:scale-95 transition-transform flex items-center justify-center ${className}`}
    >
      {children}
    </button>
  );
}

const PART_LABELS: Record<Microscope3DPartId, { ar: string; en: string }> = {
  power: { ar: 'مفتاح التشغيل', en: 'Power Switch' },
  'light-dial': { ar: 'قرص الإضاءة (▲▼)', en: 'Light Intensity (▲▼)' },
  stage: { ar: 'المنضدة الميكانيكية (▲▼◀▶)', en: 'Mechanical Stage (▲▼◀▶)' },
  nosepiece: { ar: 'قرص العدسات (4x / 10x / 40x)', en: 'Nosepiece (4x / 10x / 40x)' },
  'coarse-knob': { ar: 'الضابط الكبير (▲▼)', en: 'Coarse Focus (▲▼)' },
  'fine-knob': { ar: 'الضابط الدقيق (▲▼)', en: 'Fine Focus (▲▼)' },
  ocular: { ar: 'العدسة العينية', en: 'Ocular Eyepiece' },
};

export function MitosisWorkbench({
  muted,
  onToggleMute,
  onBack,
  onCompleted,
}: MitosisWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();

  const [scene, setScene] = useState<'prep' | 'microscope'>('prep');
  const [prep, setPrep] = useState<MitosisSlidePrepState>(() =>
    createInitialMitosisPrep('onion-root')
  );
  const [microscopeState, setMicroscopeState] = useState<MicroscopeState>(() =>
    createInitialMitosisMicroscopeState()
  );
  const [taggedCells, setTaggedCells] = useState<Record<string, MitosisPhaseId>>({});
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);

  // Scene 2 3D overlays
  const [selectedPart, setSelectedPart] = useState<Microscope3DPartId | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [ocularExpanded, setOcularExpanded] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [activeLightbox, setActiveLightbox] = useState<MitosisMicrographRef | null>(null);
  const [projectedPoints, setProjectedPoints] = useState<ProjectedLabelPoint[]>([]);
  const [canvasDims, setCanvasDims] = useState({ width: 900, height: 600 });

  const canvasHandleRef = useRef<Microscope3DCanvasHandle | null>(null);
  const ignoringPopRef = useRef(false);
  const completedReportedRef = useRef(false);

  const spec = getMitosisSpecimen(prep.specimenId);

  const { cells, bubbles } = useMemo(
    () => generateMitosisCellField(prep),
    [prep]
  );

  const sharpness = useMemo(
    () => computeMitosisFocusSharpness(microscopeState),
    [microscopeState]
  );

  const tagSummary = useMemo(
    () => computeMitosisTagSummary(cells, taggedCells),
    [cells, taggedCells]
  );

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isExamMode || showReport || labPadOpen) {
      return null;
    }

    if (scene === 'prep') {
      if (prep.specimenId === 'onion-root') {
        if (prep.cutZone !== 'apical-meristem') {
          return {
            stepKey: 'mitosis-cut',
            fromSelector: '[data-testid="mitosis-tool-scalpel"]',
            toSelector: '[data-testid="mitosis-root-cut-zone"]',
            actionType: 'drag',
            label: isAr ? 'اقطع القمة النامية' : 'Cut root tip',
          };
        }
        if (!prep.hclApplied) {
          return {
            stepKey: 'mitosis-hcl',
            fromSelector: '[data-testid="mitosis-tool-hcl"]',
            toSelector: '[data-testid="mitosis-glass-slide"]',
            actionType: 'drag',
            label: isAr ? 'أضف HCl' : 'Add HCl',
          };
        }
        if (!prep.rinsed) {
          return {
            stepKey: 'mitosis-rinse',
            fromSelector: '[data-testid="mitosis-tool-water"]',
            toSelector: '[data-testid="mitosis-glass-slide"]',
            actionType: 'drag',
            label: isAr ? 'اشطف بالماء' : 'Rinse slide',
          };
        }
        if (!prep.stainApplied) {
          return {
            stepKey: 'mitosis-stain',
            fromSelector: '[data-testid="mitosis-tool-stain"]',
            toSelector: '[data-testid="mitosis-glass-slide"]',
            actionType: 'drag',
            label: isAr ? 'أضف الصبغة' : 'Add stain',
          };
        }
        if (!prep.coverslipPlaced) {
          return {
            stepKey: 'mitosis-cover',
            fromSelector: '[data-testid="mitosis-tool-coverslip"]',
            toSelector: '[data-testid="mitosis-glass-slide"]',
            actionType: 'drag',
            label: isAr ? 'ضع الساتر' : 'Add coverslip',
          };
        }
        if (prep.squashPressurePct < 35) {
          return {
            stepKey: 'mitosis-squash',
            fromSelector: '[data-testid="mitosis-squash-gauge"]',
            actionType: 'tap',
            label: isAr ? 'اسحق بلطف' : 'Gentle squash',
          };
        }
        return {
          stepKey: 'mitosis-to-scope',
          fromSelector: '[data-testid="mitosis-proceed-microscope-btn"]',
          actionType: 'tap',
          label: isAr ? 'افحص بالمجهر' : 'Inspect scope',
        };
      }

      if (!prep.sectionMounted) {
        return {
          stepKey: 'mitosis-blastula',
          fromSelector: '[data-testid="mitosis-tool-blastula"]',
          toSelector: '[data-testid="mitosis-glass-slide"]',
          actionType: 'drag',
          label: isAr ? 'ضع الشريحة' : 'Mount section',
        };
      }
      if (!prep.rinsed) {
        return {
          stepKey: 'mitosis-rinse-animal',
          fromSelector: '[data-testid="mitosis-tool-water"]',
          toSelector: '[data-testid="mitosis-glass-slide"]',
          actionType: 'drag',
          label: isAr ? 'اشطف بالماء' : 'Rinse slide',
        };
      }
      if (!prep.stainApplied) {
        return {
          stepKey: 'mitosis-stain-animal',
          fromSelector: '[data-testid="mitosis-tool-stain"]',
          toSelector: '[data-testid="mitosis-glass-slide"]',
          actionType: 'drag',
          label: isAr ? 'أضف الصبغة' : 'Add stain',
        };
      }
      if (!prep.coverslipPlaced) {
        return {
          stepKey: 'mitosis-cover-animal',
          fromSelector: '[data-testid="mitosis-tool-coverslip"]',
          toSelector: '[data-testid="mitosis-glass-slide"]',
          actionType: 'drag',
          label: isAr ? 'ضع الساتر' : 'Add coverslip',
        };
      }
      return {
        stepKey: 'mitosis-to-scope-animal',
        fromSelector: '[data-testid="mitosis-proceed-microscope-btn"]',
        actionType: 'tap',
        label: isAr ? 'افحص بالمجهر' : 'Inspect scope',
      };
    }

    if (!ocularExpanded) {
      if (tagSummary.totalTagged >= 4) {
        return {
          stepKey: 'mitosis-submit-report',
          fromSelector: '[data-testid="mitosis-submit-report-btn"]',
          actionType: 'tap',
          label: isAr ? 'اعتمد التقرير' : 'Submit report',
        };
      }
      return {
        stepKey: 'mitosis-open-ocular',
        fromSelector: '[data-testid="mitosis-expand-ocular-btn"]',
        actionType: 'tap',
        label: isAr ? 'افتح العينية' : 'Open eyepiece',
      };
    }
    if (tagSummary.totalTagged >= 4) {
      return {
        stepKey: 'mitosis-ocular-done',
        fromSelector: '[data-testid="mitosis-ocular-finish-btn"]',
        actionType: 'tap',
        label: isAr ? 'أنهِ الوسم' : 'Finish tagging',
      };
    }
    return {
      stepKey: 'mitosis-tag-cell',
      fromSelector: '[data-testid="mitosis-ocular-interactive-canvas"]',
      actionType: 'tap',
      label: isAr ? 'وسّم الخلايا' : 'Tag a cell',
    };
  }, [
    isExamMode,
    showReport,
    labPadOpen,
    scene,
    prep,
    ocularExpanded,
    tagSummary.totalTagged,
    isAr,
  ]);

  const evaluation = useMemo(
    () => evaluateMitosisLab(prep, microscopeState, cells, taggedCells),
    [prep, microscopeState, cells, taggedCells]
  );

  // History API multi-level back stack
  useEffect(() => {
    window.history.pushState(createHistoryState(1, 'mitosis_scene'), '');
  }, []);

  useEffect(() => {
    const handlePop = () => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (activeLightbox) {
        setActiveLightbox(null);
        return;
      }
      if (showReport) {
        setShowReport(false);
        return;
      }
      if (labPadOpen) {
        setLabPadOpen(false);
        return;
      }
      if (ocularExpanded) {
        setOcularExpanded(false);
        return;
      }
      if (scene === 'microscope') {
        setScene('prep');
        return;
      }
      labAudio.stopAllLoops();
      onBack();
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [activeLightbox, labPadOpen, ocularExpanded, onBack, scene, showReport]);

  useEffect(() => {
    return () => {
      labAudio.stopAllLoops();
    };
  }, []);

  const handleBackNavigation = () => {
    if (scene === 'microscope') {
      setOcularExpanded(false);
      setSelectedPart(null);
      setScene('prep');
      return;
    }
    labAudio.stopAllLoops();
    const shouldPop =
      isLabCraftHistoryState(window.history.state) &&
      window.history.state.depth > 0;
    onBack();
    if (shouldPop) {
      ignoringPopRef.current = true;
      window.history.back();
      window.setTimeout(() => {
        ignoringPopRef.current = false;
      }, 250);
    }
  };

  const handleReset = () => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setPrep(createInitialMitosisPrep(prep.specimenId));
    setMicroscopeState(createInitialMitosisMicroscopeState());
    setTaggedCells({});
    setSelectedCellId(null);
    setSelectedPart(null);
    setOcularExpanded(false);
    setShowReport(false);
    setActiveLightbox(null);
    setScene('prep');
    completedReportedRef.current = false;
  };

  const handleSelectSpecimen = (specimenId: MitosisSpecimenId) => {
    diagnostics?.resetDiagnostics();
    setPrep(createInitialMitosisPrep(specimenId));
    setMicroscopeState(createInitialMitosisMicroscopeState());
    setTaggedCells({});
    setSelectedCellId(null);
    setShowReport(false);
    completedReportedRef.current = false;
  };

  const handleProceedToMicroscope = () => {
    window.history.pushState(createHistoryState(2, 'mitosis_scene'), '');
    setScene('microscope');
    setSelectedPart('stage');
  };

  const handleStepObjective = (dir: 1 | -1) => {
    labAudio.playClick();
    setMicroscopeState((prev) => {
      const idx = MITOSIS_OBJECTIVES.indexOf(prev.objective as ObjectivePower);
      const safeIdx = idx >= 0 ? idx : 0;
      const nextIdx =
        (safeIdx + dir + MITOSIS_OBJECTIVES.length) % MITOSIS_OBJECTIVES.length;
      const nextObj = MITOSIS_OBJECTIVES[nextIdx];
      const visited = prev.visitedObjectives.includes(nextObj)
        ? prev.visitedObjectives
        : [...prev.visitedObjectives, nextObj];
      return { ...prev, objective: nextObj, visitedObjectives: visited };
    });
  };

  useEffect(() => {
    if (scene === 'microscope') {
      markStepDone?.('excise-and-stain');
    }
    if (
      microscopeState.slideMounted &&
      microscopeState.powerOn &&
      microscopeState.objective === 40 &&
      sharpness >= 80
    ) {
      markStepDone?.('focus-microscope');
    }
    if (showReport || tagSummary.totalTagged >= 5) {
      markStepDone?.('tag-phases-and-mi');
    }
  }, [
    scene,
    microscopeState.slideMounted,
    microscopeState.powerOn,
    microscopeState.objective,
    sharpness,
    showReport,
    tagSummary.totalTagged,
    markStepDone,
  ]);

  const handleTagSelectedCell = (phase: MitosisPhaseId) => {
    if (!selectedCellId) return;
    const cell = cells.find((c) => c.id === selectedCellId);
    if (cell && cell.truePhase === phase && shouldShowAlert) {
      playSuccess();
    } else {
      labAudio.playClick();
    }
    setTaggedCells((prev) => ({ ...prev, [selectedCellId]: phase }));
    setSelectedCellId(null);
  };

  const handleFinishAndEvaluate = () => {
    if (evaluation.prepScore < 75) {
      logMistakeByCode?.('mitosis-slide-prep-deviation', {
        severity: 'major',
        stepNumber: 1,
        whatWentWrong: {
          ar: 'انحراف في خطوات تحضير وتلوين الشريحة (القص/التحلل الحمضي HCl/صبغة الأسيتو-أورسين/السحق اللطيف).',
          en: 'Deviation during mitosis slide preparation (excision, 1N HCl maceration, stain, or squash).',
        },
        whyThisHappened: {
          ar: 'سوء التحلل الحمضي أو الضغط غير المتوازن يخلّ بطبقة الخلايا الأحادية ويشوّه رؤية الكروموسومات.',
          en: 'Incomplete HCl maceration or poor squashing leaves overlapping cell layers and obscures mitotic chromosomes.',
        },
        whatIsCorrect: {
          ar: 'اتبع تسلسل التحضير المحدد (المنطقة القمية/الجنينية، التليين، الصبغ، والضغط اللطيف بغطاء الشريحة).',
          en: 'Follow the exact slide prep sequence (meristem selection, maceration, staining, and gentle monolayer squash).',
        },
      });
    }
    if (!evaluation.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    window.history.pushState(
      createHistoryState(3, 'mitosis_overlay', { overlay: 'result' }),
      ''
    );
    setOcularExpanded(false);
    setShowReport(true);
    if (evaluation.passed) {
      playSuccess();
    } else {
      playError();
    }
    if (!completedReportedRef.current) {
      completedReportedRef.current = true;
      onCompleted?.(evaluation.overallScore, evaluation.passed, prep.specimenId);
    }
  };

  const highlightedParts = useMemo<Microscope3DPartId[]>(() => {
    if (!microscopeState.slideMounted) return ['stage'];
    if (!microscopeState.powerOn) return ['power'];
    if (microscopeState.objective !== 40) return ['nosepiece'];
    if (sharpness < 80) return ['coarse-knob', 'fine-knob'];
    return ['ocular'];
  }, [
    microscopeState.objective,
    microscopeState.powerOn,
    microscopeState.slideMounted,
    sharpness,
  ]);

  const goalText = useMemo(() => {
    if (scene === 'prep') {
      return isAr
        ? `تحضير شريحة ${spec.name.ar}`
        : `Prepare ${spec.name.en} Slide`;
    }
    if (!microscopeState.slideMounted) {
      return isAr
        ? 'اضغط على المنضدة الميكانيكية لتركيب الشريحة المحضّرة'
        : 'Tap the Mechanical Stage to mount your prepared slide';
    }
    if (!microscopeState.powerOn) {
      return isAr
        ? 'اضغط على مفتاح التشغيل لتشغيل إضاءة المجهر'
        : 'Tap Power Switch to illuminate the optical field';
    }
    if (microscopeState.objective !== 40) {
      return isAr
        ? `اضغط قرص العدسات للانتقال إلى 40x (الحالية: ${microscopeState.objective}x)`
        : `Rotate Nosepiece to 40x High-Dry (Current: ${microscopeState.objective}x)`;
    }
    if (sharpness < 80) {
      return isAr
        ? `اضبط البؤرة بالضابط الكبير والدقيق (${sharpness}%)`
        : `Focus with Coarse & Fine arrows (${sharpness}% sharp)`;
    }
    return isAr
      ? `افتح العدسة العينية لوسم الأطوار الخمسة (${tagSummary.phasesCoveredCount}/5 · MI ${tagSummary.mitoticIndexPct}%)`
      : `Open Ocular View to tag all 5 phases (${tagSummary.phasesCoveredCount}/5 · MI ${tagSummary.mitoticIndexPct}%)`;
  }, [
    isAr,
    microscopeState.objective,
    microscopeState.powerOn,
    microscopeState.slideMounted,
    scene,
    sharpness,
    spec.name.ar,
    spec.name.en,
    tagSummary.mitoticIndexPct,
    tagSummary.phasesCoveredCount,
  ]);

  const selectedAnchor = useMemo(
    () => projectedPoints.find((p) => p.partId === selectedPart) ?? null,
    [projectedPoints, selectedPart]
  );

  const popoverPos = useMemo(() => {
    if (!selectedAnchor) return null;
    return clampPopoverPosition(
      selectedAnchor.x,
      selectedAnchor.y,
      canvasDims.width,
      canvasDims.height,
      216,
      152
    );
  }, [canvasDims.height, canvasDims.width, selectedAnchor]);

  const handleProjectedPositions = useCallback(
    (points: ProjectedLabelPoint[], width: number, height: number) => {
      setProjectedPoints(points);
      setCanvasDims((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    },
    []
  );

  const comparisonRows: StudioComparisonRow[] = [
    {
      id: 'prep',
      parameter: isAr ? 'تحضير الشريحة (Slide Prep)' : 'Slide Preparation Score',
      target: '100%',
      yours: `${evaluation.prepScore}%`,
      inSpec: evaluation.prepScore >= 75,
    },
    {
      id: 'accuracy',
      parameter: isAr ? 'دقة تحديد الأطوار (Accuracy)' : 'Phase Identification Accuracy',
      target: '≥ 80% (5/5)',
      yours: `${evaluation.identificationAccuracy}% (${evaluation.phasesCoveredCount}/5)`,
      inSpec: evaluation.identificationAccuracy >= 75,
    },
    {
      id: 'mi',
      parameter: isAr ? 'المؤشر الانقسامي (Mitotic Index)' : 'Computed Mitotic Index (MI)',
      target: `${spec.expectedMitoticIndexRange[0]}–${spec.expectedMitoticIndexRange[1]}%`,
      yours: `${evaluation.mitoticIndexPct}%`,
      inSpec: evaluation.totalTagged >= 5,
    },
    {
      id: 'focus',
      parameter: isAr ? 'الضبط البصري 3D (40x Focus)' : '3D Optical Focusing (40x)',
      target: '≥ 80%',
      yours: `${evaluation.microscopeScore}%`,
      inSpec: evaluation.microscopeScore >= 75,
    },
  ];

  const modalDiagnoses: StudioDiagnosisItem[] = evaluation.diagnoses.map((d, idx) => ({
    id: `diag-${idx}`,
    severity: d.severity === 'ok' ? 'success' : d.severity === 'warn' ? 'warning' : 'error',
    title: isAr ? d.title.ar : d.title.en,
    body: isAr ? d.detail.ar : d.detail.en,
  }));

  return (
    <div
      data-testid="mitosis-workbench"
      className="h-[100dvh] w-full overflow-hidden studio-backdrop flex flex-col text-slate-900 select-none"
    >
      <StudioTopBar
        backLabel={
          scene === 'microscope'
            ? isAr
              ? 'الشريحة'
              : 'Slide Prep'
            : isAr
              ? 'المختبر'
              : 'Lab'
        }
        onBack={handleBackNavigation}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={<Microscope className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            data-testid="mitosis-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              window.history.pushState(
                createHistoryState(3, 'mitosis_overlay', { overlay: 'labpad' }),
                ''
              );
              setLabPadOpen(true);
            }}
            className="h-9 px-2.5 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-800 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Tablet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {scene === 'prep' ? (
        <MitosisSlidePrepScene
          prep={prep}
          onSelectSpecimen={handleSelectSpecimen}
          onUpdatePrep={setPrep}
          onProceedToMicroscope={handleProceedToMicroscope}
        />
      ) : (
        /* Scene 2: 3D Compound Optical Microscope + Floating Labels + Directional Arrows + Interactive Ocular */
        <div
          data-testid="mitosis-microscope-scene"
          data-tour="mitosis-stage"
          className="relative flex-1 min-h-0 w-full overflow-hidden touch-none"
        >
          {/* Three.js 3D Compound Optical Microscope */}
          <Microscope3DCanvas
            ref={canvasHandleRef}
            state={microscopeState}
            selectedPart={selectedPart}
            highlightedParts={highlightedParts}
            externalHoverPart={null}
            onSelectPart={(part) => {
              labAudio.playClick();
              setSelectedPart(part);
              if (
                part === 'ocular' &&
                microscopeState.powerOn &&
                microscopeState.slideMounted
              ) {
                setOcularExpanded(true);
              }
            }}
            onProjectedPositions={handleProjectedPositions}
          />

          {/* Floating 3D Projected Part Labels */}
          {showLabels &&
            projectedPoints.map((pt) => {
              if (!pt.visible) return null;
              const isSelected = selectedPart === pt.partId;
              const isHighlighted = highlightedParts.includes(pt.partId);
              const labelText = isAr
                ? PART_LABELS[pt.partId].ar
                : PART_LABELS[pt.partId].en;
              return (
                <button
                  key={pt.partId}
                  type="button"
                  data-testid={`mitosis-3d-label-${pt.partId}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    labAudio.playClick();
                    setSelectedPart(pt.partId);
                    if (
                      pt.partId === 'ocular' &&
                      microscopeState.powerOn &&
                      microscopeState.slideMounted
                    ) {
                      setOcularExpanded(true);
                    }
                  }}
                  style={{
                    left: `${pt.x}px`,
                    top: `${pt.y}px`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute z-20 px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-extrabold border-2 shadow-md transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-sky-600 border-white text-white'
                      : isHighlighted
                        ? 'bg-emerald-600 border-white text-white'
                        : 'bg-white/95 border-slate-300 text-slate-800 hover:border-sky-400'
                  }`}
                >
                  {labelText}
                </button>
              );
            })}

          {/* Contextual Tap-to-Control Directional Arrows Popover Anchored Next to Selected 3D Part */}
          {selectedPart && popoverPos && (
            <div
              data-testid={`mitosis-control-popover-${selectedPart}`}
              style={{
                left: `${popoverPos.x}px`,
                top: `${popoverPos.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              onClick={(e) => e.stopPropagation()}
              className="absolute z-30 w-[216px] rounded-2xl bg-white/95 border-2 border-slate-200 border-b-4 shadow-xl p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-extrabold text-slate-900 truncate">
                  {isAr ? PART_LABELS[selectedPart].ar : PART_LABELS[selectedPart].en}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPart(null)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {(selectedPart === 'power' || selectedPart === 'light-dial') && (
                <div className="space-y-2">
                  <button
                    type="button"
                    data-testid="mitosis-power-toggle"
                    onClick={() => {
                      labAudio.playClick();
                      setMicroscopeState((prev) => ({
                        ...prev,
                        powerOn: !prev.powerOn,
                      }));
                    }}
                    className={`w-full py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                      microscopeState.powerOn
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-white'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {microscopeState.powerOn
                        ? isAr
                          ? 'مُشغّل (ON)'
                          : 'Power ON'
                        : isAr
                          ? 'تشغيل الإضاءة'
                          : 'Turn Power ON'}
                    </span>
                  </button>
                  <div className="flex items-center justify-between gap-1.5">
                    <HoldArrowButton
                      testId="mitosis-light-down"
                      ariaLabel={isAr ? 'خفض الإضاءة' : 'Decrease Light'}
                      onStep={() =>
                        setMicroscopeState((p) => ({
                          ...p,
                          illuminationPct: Math.max(15, p.illuminationPct - 5),
                        }))
                      }
                      className="w-9 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </HoldArrowButton>
                    <span className="font-lab-mono text-xs font-extrabold text-slate-800">
                      {microscopeState.illuminationPct}%
                    </span>
                    <HoldArrowButton
                      testId="mitosis-light-up"
                      ariaLabel={isAr ? 'رفع الإضاءة' : 'Increase Light'}
                      onStep={() =>
                        setMicroscopeState((p) => ({
                          ...p,
                          illuminationPct: Math.min(100, p.illuminationPct + 5),
                        }))
                      }
                      className="w-9 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </HoldArrowButton>
                  </div>
                </div>
              )}

              {selectedPart === 'stage' && (
                <div className="space-y-2">
                  {!microscopeState.slideMounted ? (
                    <button
                      type="button"
                      data-testid="mitosis-mount-slide-btn"
                      onClick={() => {
                        labAudio.playClick();
                        setMicroscopeState((prev) => ({
                          ...prev,
                          slideMounted: true,
                        }));
                      }}
                      className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      {isAr ? 'تثبيت الشريحة على المنضدة' : 'Mount Prepared Slide'}
                    </button>
                  ) : (
                    <div className="grid grid-cols-3 gap-1 place-items-center" dir="ltr">
                      <div />
                      <HoldArrowButton
                        testId="mitosis-stage-up"
                        ariaLabel="Pan Up"
                        onStep={() =>
                          setMicroscopeState((p) => ({
                            ...p,
                            stageY: Math.max(-1, Number((p.stageY - 0.1).toFixed(2))),
                          }))
                        }
                        className="w-10 h-8 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </HoldArrowButton>
                      <div />
                      <HoldArrowButton
                        testId="mitosis-stage-left"
                        ariaLabel="Pan Left"
                        onStep={() =>
                          setMicroscopeState((p) => ({
                            ...p,
                            stageX: Math.max(-1, Number((p.stageX - 0.1).toFixed(2))),
                          }))
                        }
                        className="w-10 h-8 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </HoldArrowButton>
                      <span className="text-[10px] font-lab-mono font-bold text-slate-500">
                        X/Y
                      </span>
                      <HoldArrowButton
                        testId="mitosis-stage-right"
                        ariaLabel="Pan Right"
                        onStep={() =>
                          setMicroscopeState((p) => ({
                            ...p,
                            stageX: Math.min(1, Number((p.stageX + 0.1).toFixed(2))),
                          }))
                        }
                        className="w-10 h-8 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </HoldArrowButton>
                      <div />
                      <HoldArrowButton
                        testId="mitosis-stage-down"
                        ariaLabel="Pan Down"
                        onStep={() =>
                          setMicroscopeState((p) => ({
                            ...p,
                            stageY: Math.min(1, Number((p.stageY + 0.1).toFixed(2))),
                          }))
                        }
                        className="w-10 h-8 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-800"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </HoldArrowButton>
                      <div />
                    </div>
                  )}
                </div>
              )}

              {selectedPart === 'nosepiece' && (
                <div className="flex items-center justify-between gap-2" dir="ltr">
                  <button
                    type="button"
                    data-testid="mitosis-obj-prev"
                    onClick={() => handleStepObjective(-1)}
                    aria-label={isAr ? 'العدسة السابقة' : 'Previous Objective'}
                    className="w-10 h-9 rounded-xl bg-slate-100 hover:bg-sky-100 text-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <div className="text-center">
                    <div className="text-sm font-lab-mono font-extrabold text-sky-700">
                      {microscopeState.objective}x
                    </div>
                    <div className="text-[9px] font-bold text-slate-500">
                      {isAr ? `الإجمالي ${microscopeState.objective * 10}×` : `${microscopeState.objective * 10}× Total`}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="mitosis-obj-next"
                    onClick={() => handleStepObjective(1)}
                    aria-label={isAr ? 'العدسة التالية' : 'Next Objective'}
                    className="w-10 h-9 rounded-xl bg-slate-100 hover:bg-sky-100 text-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>
              )}

              {(selectedPart === 'coarse-knob' || selectedPart === 'fine-knob') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2" dir="ltr">
                    <HoldArrowButton
                      testId={`mitosis-${selectedPart}-down`}
                      ariaLabel={isAr ? 'خفض الضبط البؤري' : 'Focus Down'}
                      onStep={() =>
                        setMicroscopeState((p) =>
                          selectedPart === 'coarse-knob'
                            ? { ...p, coarseFocus: Math.max(0, p.coarseFocus - 2) }
                            : { ...p, fineFocus: Math.max(0, p.fineFocus - 3) }
                        )
                      }
                      className="w-11 h-9 rounded-xl bg-slate-100 hover:bg-sky-100 text-slate-800"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </HoldArrowButton>
                    <div className="text-center">
                      <div className="text-xs font-lab-mono font-extrabold text-slate-900">
                        {sharpness}%
                      </div>
                      <div className="text-[9px] font-bold text-slate-500">
                        {isAr ? 'الحدة البصرية' : 'Sharpness'}
                      </div>
                    </div>
                    <HoldArrowButton
                      testId={`mitosis-${selectedPart}-up`}
                      ariaLabel={isAr ? 'رفع الضبط البؤري' : 'Focus Up'}
                      onStep={() =>
                        setMicroscopeState((p) =>
                          selectedPart === 'coarse-knob'
                            ? { ...p, coarseFocus: Math.min(100, p.coarseFocus + 2) }
                            : { ...p, fineFocus: Math.min(100, p.fineFocus + 3) }
                        )
                      }
                      className="w-11 h-9 rounded-xl bg-slate-100 hover:bg-sky-100 text-slate-800"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </HoldArrowButton>
                  </div>
                </div>
              )}

              {selectedPart === 'ocular' && (
                <button
                  type="button"
                  data-testid="mitosis-open-ocular-from-popover"
                  onClick={() => {
                    labAudio.playClick();
                    setOcularExpanded(true);
                  }}
                  className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isAr ? 'فحص ووسم الخلايا' : 'Inspect & Tag Cells'}</span>
                </button>
              )}
            </div>
          )}

          {/* Top-Start Compact Utility Chips (Toggle 3D Labels + Live MI Counter) */}
          <div className="absolute top-2.5 start-2.5 z-20 flex flex-col gap-1.5">
            <button
              type="button"
              data-testid="mitosis-toggle-labels"
              onClick={() => {
                labAudio.playClick();
                setShowLabels((v) => !v);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white/95 border border-slate-200 text-slate-800 text-[11px] font-extrabold shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5 text-sky-600" />
              <span>
                {showLabels
                  ? isAr
                    ? 'إخفاء التسميات'
                    : 'Hide Labels'
                  : isAr
                    ? 'تسميات 3D'
                    : '3D Labels'}
              </span>
            </button>

            <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 text-white text-[11px] font-bold shadow-xs space-y-0.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">{isAr ? 'الأطوار' : 'Phases'}</span>
                <span className="font-lab-mono font-extrabold text-emerald-300">
                  {tagSummary.phasesCoveredCount}/5
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300">MI</span>
                <span className="font-lab-mono font-extrabold text-sky-300">
                  {tagSummary.mitoticIndexPct}%
                </span>
              </div>
            </div>
          </div>

          {/* Floating Circular Ocular Eyepiece PiP (Tap to Expand for Cell Tagging) */}
          <div className="absolute bottom-3 end-3 z-20 flex flex-col items-end gap-2">
            <button
              type="button"
              data-testid="mitosis-expand-ocular-btn"
              onClick={() => {
                labAudio.playClick();
                window.history.pushState(
                  createHistoryState(3, 'mitosis_overlay', { overlay: 'ocular' }),
                  ''
                );
                setOcularExpanded(true);
              }}
              aria-label={
                isAr
                  ? 'تكبير العدسة العينية لوسم الخلايا'
                  : 'Expand ocular view to tag cells'
              }
              className="group relative rounded-full p-1 bg-slate-900 shadow-2xl border-2 border-white/80 hover:scale-[1.03] transition-transform cursor-pointer"
            >
              <MitosisOcularCanvas
                prep={prep}
                microscopeState={microscopeState}
                cells={cells}
                bubbles={bubbles}
                taggedCells={taggedCells}
                selectedCellId={null}
                interactive={false}
                sizePx={136}
              />
              <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-950/90 text-white text-[9.5px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                <Maximize2 className="w-2.5 h-2.5" />
                <span>{isAr ? 'تكبير ووسم' : 'Zoom & Tag'}</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="mitosis-submit-report-btn"
              onClick={handleFinishAndEvaluate}
              className="tactile-btn px-3.5 py-2 rounded-xl bg-emerald-600 border-emerald-700 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'تقييم النتائج والصور الحقيقية'
                  : 'Grade & View Real Micrographs'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Expanded Interactive Ocular View Modal (Pan Stage + Direct Tap-on-Cell Phase Tagging) */}
      {ocularExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="mitosis-ocular-expanded-modal"
          className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-md flex flex-col items-center justify-between p-3 sm:p-5 overflow-hidden"
        >
          {/* Top Bar inside Ocular View */}
          <div className="w-full max-w-2xl flex items-center justify-between gap-2 text-white">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold truncate">
                {isAr ? spec.name.ar : spec.name.en} · {microscopeState.objective}x (
                {microscopeState.objective * 10}×)
              </div>
              <div className="text-[11px] font-bold text-sky-300">
                {isAr
                  ? `اضغط مباشرة على أي خلية لوسم طورها · الموسومة: ${tagSummary.totalTagged} · المؤشر الانقسامي: ${tagSummary.mitoticIndexPct}%`
                  : `Tap any cell directly to tag its phase · Tagged: ${tagSummary.totalTagged} · Mitotic Index: ${tagSummary.mitoticIndexPct}%`}
              </div>
            </div>
            <button
              type="button"
              data-testid="mitosis-close-ocular-btn"
              onClick={() => {
                labAudio.playClick();
                setOcularExpanded(false);
              }}
              aria-label={isAr ? 'العودة للمجهر 3D' : 'Return to 3D Microscope'}
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center Interactive Ocular Canvas + Stage Pan & Focus Controls */}
          <div className="flex-1 min-h-0 flex flex-col sm:flex-row items-center justify-center gap-4 my-2">
            <div className="relative">
              <MitosisOcularCanvas
                prep={prep}
                microscopeState={microscopeState}
                cells={cells}
                bubbles={bubbles}
                taggedCells={taggedCells}
                selectedCellId={selectedCellId}
                interactive={true}
                sizePx={Math.min(
                  340,
                  typeof window !== 'undefined' ? window.innerWidth - 44 : 320
                )}
                onSelectCell={(id) => {
                  labAudio.playClick();
                  setSelectedCellId(id);
                }}
              />
              {(!microscopeState.powerOn || !microscopeState.slideMounted) && (
                <div className="absolute inset-0 rounded-full flex items-center justify-center p-6 text-center pointer-events-none">
                  <span className="px-3 py-1.5 rounded-xl bg-slate-900/90 text-amber-300 text-xs font-extrabold">
                    {!microscopeState.slideMounted
                      ? isAr
                        ? 'ثبّت الشريحة على المنضدة أولاً'
                        : 'Mount slide on stage first'
                      : isAr
                        ? 'شغّل مفتاح الإضاءة أولاً'
                        : 'Turn microscope power ON first'}
                  </span>
                </div>
              )}
            </div>

            {/* Compact Stage Pan & Focus Micro-Console beside Ocular */}
            <div className="flex sm:flex-col items-center gap-3">
              {/* Stage Pan Pad */}
              <div
                className="p-2 rounded-2xl bg-white/10 border border-white/15 grid grid-cols-3 gap-1 place-items-center"
                dir="ltr"
              >
                <div />
                <HoldArrowButton
                  testId="mitosis-ocular-pan-up"
                  ariaLabel="Stage Up"
                  onStep={() =>
                    setMicroscopeState((p) => ({
                      ...p,
                      stageY: Math.max(-1, Number((p.stageY - 0.1).toFixed(2))),
                    }))
                  }
                  className="w-8 h-8 rounded-lg bg-white/15 hover:bg-sky-500 text-white"
                >
                  <ArrowUp className="w-4 h-4" />
                </HoldArrowButton>
                <div />
                <HoldArrowButton
                  testId="mitosis-ocular-pan-left"
                  ariaLabel="Stage Left"
                  onStep={() =>
                    setMicroscopeState((p) => ({
                      ...p,
                      stageX: Math.max(-1, Number((p.stageX - 0.1).toFixed(2))),
                    }))
                  }
                  className="w-8 h-8 rounded-lg bg-white/15 hover:bg-sky-500 text-white"
                >
                  <ArrowLeft className="w-4 h-4" />
                </HoldArrowButton>
                <span className="text-[9px] font-lab-mono text-white/75 font-bold">
                  PAN
                </span>
                <HoldArrowButton
                  testId="mitosis-ocular-pan-right"
                  ariaLabel="Stage Right"
                  onStep={() =>
                    setMicroscopeState((p) => ({
                      ...p,
                      stageX: Math.min(1, Number((p.stageX + 0.1).toFixed(2))),
                    }))
                  }
                  className="w-8 h-8 rounded-lg bg-white/15 hover:bg-sky-500 text-white"
                >
                  <ArrowRight className="w-4 h-4" />
                </HoldArrowButton>
                <div />
                <HoldArrowButton
                  testId="mitosis-ocular-pan-down"
                  ariaLabel="Stage Down"
                  onStep={() =>
                    setMicroscopeState((p) => ({
                      ...p,
                      stageY: Math.min(1, Number((p.stageY + 0.1).toFixed(2))),
                    }))
                  }
                  className="w-8 h-8 rounded-lg bg-white/15 hover:bg-sky-500 text-white"
                >
                  <ArrowDown className="w-4 h-4" />
                </HoldArrowButton>
                <div />
              </div>

              {/* Objective & Focus Quick Controls */}
              <div className="p-2 rounded-2xl bg-white/10 border border-white/15 flex flex-col items-center gap-1.5 text-white">
                <div className="flex items-center gap-1" dir="ltr">
                  {MITOSIS_OBJECTIVES.map((obj) => (
                    <button
                      key={obj}
                      type="button"
                      onClick={() => {
                        labAudio.playClick();
                        setMicroscopeState((p) => ({
                          ...p,
                          objective: obj,
                          visitedObjectives: p.visitedObjectives.includes(obj)
                            ? p.visitedObjectives
                            : [...p.visitedObjectives, obj],
                        }));
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-lab-mono font-extrabold cursor-pointer ${
                        microscopeState.objective === obj
                          ? 'bg-sky-500 text-white'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {obj}x
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5" dir="ltr">
                  <HoldArrowButton
                    testId="mitosis-ocular-focus-down"
                    ariaLabel="Focus Down"
                    onStep={() =>
                      setMicroscopeState((p) => ({
                        ...p,
                        coarseFocus: Math.max(0, p.coarseFocus - 2),
                      }))
                    }
                    className="w-8 h-7 rounded-lg bg-white/15 hover:bg-sky-500 text-white"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </HoldArrowButton>
                  <span className="text-[10px] font-lab-mono font-bold text-emerald-300 flex items-center gap-0.5">
                    <Focus className="w-3 h-3" />
                    {sharpness}%
                  </span>
                  <HoldArrowButton
                    testId="mitosis-ocular-focus-up"
                    ariaLabel="Focus Up"
                    onStep={() =>
                      setMicroscopeState((p) => ({
                        ...p,
                        coarseFocus: Math.min(100, p.coarseFocus + 2),
                      }))
                    }
                    className="w-8 h-7 rounded-lg bg-white/15 hover:bg-sky-500 text-white"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </HoldArrowButton>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Direct Cell Phase Tagging Bar */}
          <div className="w-full max-w-2xl rounded-2xl bg-white/95 border-2 border-slate-200 p-2.5 shadow-xl space-y-2">
            {selectedCellId ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold text-slate-700 text-center">
                  {isAr
                    ? 'اختر طور الخلية المحددة:'
                    : 'Classify the selected cell phase:'}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {MITOSIS_PHASES.map((phase) => (
                    <button
                      key={phase.id}
                      type="button"
                      data-testid={`mitosis-tag-phase-${phase.id}`}
                      onClick={() => handleTagSelectedCell(phase.id)}
                      className={`tactile-btn px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 cursor-pointer inline-flex items-center gap-1.5 ${phase.colorClass}`}
                    >
                      <span className="font-lab-mono">{phase.code}</span>
                      <span>{isAr ? phase.shortName.ar : phase.shortName.en}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {MITOSIS_PHASES.map((phase) => {
                    const count = tagSummary.countsByPhase[phase.id];
                    return (
                      <span
                        key={phase.id}
                        className="px-2 py-1 rounded-lg bg-slate-100 text-[11px] font-extrabold text-slate-800 inline-flex items-center gap-1"
                      >
                        <span
                          className="w-4 h-4 rounded-md text-[10px] font-lab-mono text-white inline-flex items-center justify-center"
                          style={{ backgroundColor: phase.badgeHex }}
                        >
                          {phase.code}
                        </span>
                        <span>{count}</span>
                      </span>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="mitosis-ocular-finish-btn"
                  onClick={handleFinishAndEvaluate}
                  className="tactile-btn px-3.5 py-1.5 rounded-xl bg-emerald-600 border-emerald-700 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إنهاء والتقرير النهائي' : 'Finish & Report'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Synced Bilingual LabPad Modal */}
      <MitosisLabPadModal
        open={labPadOpen}
        prep={prep}
        microscopeState={microscopeState}
        tagSummary={tagSummary}
        onClose={() => setLabPadOpen(false)}
      />

      {/* Blurred Debrief Result Modal + Real Wikimedia Commons Optical Microscopy Reference Gallery */}
      <StudioResultModal
        open={showReport}
        labId="bio-mitosis-microscopy"
        passed={evaluation.passed}
        accuracyScore={evaluation.overallScore}
        wideLayout={true}
        title={
          evaluation.passed
            ? isAr
              ? 'رصد وتصنيف ناجح لمراحل الانقسام المتساوي!'
              : 'Mitosis Phases Successfully Observed & Classified!'
            : isAr
              ? 'تقرير الفحص المجهري — راجع خطوات التحضير والتصنيف'
              : 'Microscopy Debrief — Review Prep & Phase Tagging'
        }
        subtitle={`${isAr ? spec.name.ar : spec.name.en} · ${isAr ? spec.cytokinesisType.ar : spec.cytokinesisType.en}`}
        xpBadge={evaluation.passed ? '+240 XP' : undefined}
        rows={comparisonRows}
        diagnoses={modalDiagnoses}
        extraBodySlot={
          <MitosisMicrographGallery
            specimenId={prep.specimenId}
            activeLightbox={activeLightbox}
            onOpenLightbox={(ref) => {
              window.history.pushState(
                createHistoryState(4, 'mitosis_overlay', { overlay: 'lightbox' }),
                ''
              );
              setActiveLightbox(ref);
            }}
            onCloseLightbox={() => setActiveLightbox(null)}
          />
        }
        onClose={() => setShowReport(false)}
        onRetry={handleReset}
        onBack={handleBackNavigation}
        backLabel={isAr ? 'العودة لقائمة المختبرات' : 'Back to Lab Library'}
        retryLabel={isAr ? 'تجربة عينة أخرى / إعادة' : 'Try Another Specimen / Retry'}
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
        testId="mitosis-ghost-cue"
      />
    </div>
  );
}

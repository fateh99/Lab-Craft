import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Droplet,
  Eye,
  Focus,
  Maximize2,
  Microscope,
  Power,
  RotateCcw,
  RotateCw,
  Sparkles,
  Tablet,
  Tag,
  X,
} from 'lucide-react';
import {
  COMPENDIAL_ORGANISMS,
  CompendialOrganismId,
  MicroscopeStainType,
  getCompendialOrganism,
  getCompendialOrganismsByGroup,
} from '../../data/compendialOrganisms';
import {
  EquippedMicroscopeTool,
  MICROSCOPE_3D_PART_IDS,
  Microscope3DPartId,
  ProjectedLabelPoint,
  clampPopoverPosition,
  getMicroscopeToolTargets,
  resolveMicroscopeToolTap,
  stepObjectivePower,
} from '../../engine/microscope3dLabels';
import {
  OBJECTIVE_SEQUENCE,
  ObjectivePower,
  computeFocusSharpnessPct,
  createInitialMicroscopeState,
  evaluateMicroscopeSop,
  getNextMicroscopeStage,
  isMicroscopeViewSharp,
} from '../../engine/microscopeEngine';
import { StainingOutcome } from '../../engine/stainingEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { playError, playSuccess } from '../../utils/soundEngine';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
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
import {
  Microscope3DCanvas,
  Microscope3DCanvasHandle,
} from './Microscope3DCanvas';
import { OcularCanvas } from './OcularCanvas';
import { StainingBench } from './StainingBench';

export interface MicroscopeWorkbenchProps {
  initialOrganismId?: CompendialOrganismId;
  /** True when transitioned directly from an incubated Petri dish */
  fromPetriDish?: boolean;
  /** Optional Petri dish streak/incubation overall score (0..100) for combined debrief */
  linkedStreakScore?: number;
  muted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
  onCompleted?: (combinedScore: number, passed: boolean) => void;
}

type ApplyPulseState = {
  id: number;
  part: Microscope3DPartId;
  tool: NonNullable<EquippedMicroscopeTool>;
  x: number;
  y: number;
} | null;

/**
 * Tactile directional arrow button supporting BOTH single tap (fine step)
 * AND press-and-hold (smooth continuous 65ms stepping) with zero touch conflict.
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

/**
 * Interactive 3D Compound Optical Microscope Studio (`generic_biological_microscope`).
 * Features real-time 3D projected floating part labels (toggleable), zero-conflict
 * tap-to-control directional arrows (tap or press-and-hold) anchored next to each
 * tapped 3D part, a dedicated zero-button Hands-On Staining Bench (Gram / LPCB),
 * and a live synchronized expandable circular Ocular Eyepiece PiP.
 */
export function MicroscopeWorkbench({
  initialOrganismId = 'staph-aureus',
  fromPetriDish = false,
  linkedStreakScore,
  muted,
  onToggleMute,
  onBack,
  onCompleted,
}: MicroscopeWorkbenchProps) {
  const { t, loc, lang } = useI18n();
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistake, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const [state, setState] = useState(() =>
    createInitialMicroscopeState(initialOrganismId, fromPetriDish)
  );
  const [stainingProtocol, setStainingProtocol] = useState<
    Exclude<MicroscopeStainType, 'none'> | null
  >(null);
  const [selectedPart, setSelectedPart] = useState<Microscope3DPartId | null>(
    null
  );
  const [showLabels, setShowLabels] = useState(true);
  const [ocularExpanded, setOcularExpanded] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [equippedTool, setEquippedTool] =
    useState<EquippedMicroscopeTool>(null);
  const [applyPulse, setApplyPulse] = useState<ApplyPulseState>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const [alertBanner, setAlertBanner] = useState<{
    text: string;
    tone: 'info' | 'success' | 'warning';
  } | null>(null);

  const scope3dRef = useRef<Microscope3DCanvasHandle | null>(null);
  const alertTimerRef = useRef<number | null>(null);
  const reportEmittedRef = useRef(false);
  const ignoringPopRef = useRef(false);

  // Direct DOM refs for 60-FPS 3D->2D floating label pills & contextual control popover (zero React render thrash while orbiting!)
  const labelElsRef = useRef<Partial<Record<Microscope3DPartId, HTMLButtonElement | null>>>({});
  const popoverElRef = useRef<HTMLDivElement | null>(null);
  const latestProjectedRef = useRef<{
    byId: Partial<Record<Microscope3DPartId, ProjectedLabelPoint>>;
    w: number;
    h: number;
  }>({ byId: {}, w: 800, h: 600 });
  const selectedPartRef = useRef<Microscope3DPartId | null>(selectedPart);
  selectedPartRef.current = selectedPart;

  const organism = getCompendialOrganism(state.organismId);
  const stage = getNextMicroscopeStage(state);
  const sharpnessPct = computeFocusSharpnessPct(state);
  const isSharpNow = isMicroscopeViewSharp(state);
  const isAr = lang === 'ar';

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isRealistic || showReport || labPadOpen || stainingProtocol !== null) {
      return null;
    }

    if (stage === 'clean-pre') {
      return {
        stepKey: 'micro-clean-pre',
        fromSelector: '[data-testid="lens-paper-drag"]',
        actionType: 'tap',
        label: isAr ? 'نظّف العدسات' : 'Clean lenses',
      };
    }
    if (stage === 'mount-stain') {
      if (state.stainApplied === 'none') {
        return {
          stepKey: 'micro-open-stain',
          fromSelector: '[data-testid="open-gram-bench-btn"]',
          actionType: 'tap',
          label: isAr ? 'اصبغ الشريحة' : 'Stain slide',
        };
      }
      return {
        stepKey: 'micro-mount-slide',
        fromSelector: '[data-testid="slide-drag-tool"]',
        actionType: 'tap',
        label: isAr ? 'ثبّت الشريحة' : 'Mount slide',
      };
    }
    if (stage === 'power-light') {
      return {
        stepKey: 'micro-power-light',
        fromSelector: '[data-testid="expand-ocular-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضبط الإضاءة والعرض' : 'Adjust lamp & view',
      };
    }
    if (stage === 'focus-oil') {
      if (!state.oilApplied) {
        return {
          stepKey: 'micro-add-oil',
          fromSelector: '[data-testid="oil-drag-tool"]',
          actionType: 'tap',
          label: isAr ? 'أضف زيت الغمر 100×' : 'Add immersion oil',
        };
      }
      return {
        stepKey: 'micro-focus-100x',
        fromSelector: '[data-testid="expand-ocular-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضبط البؤرة 100×' : 'Focus at 100×',
      };
    }
    if (stage === 'identify') {
      return {
        stepKey: 'micro-identify',
        fromSelector: '[data-testid="open-identify-btn"]',
        actionType: 'tap',
        label: isAr ? 'شخّص الميكروب' : 'Identify organism',
      };
    }
    if (!state.postCleaned100x) {
      return {
        stepKey: 'micro-clean-post',
        fromSelector: '[data-testid="lens-paper-drag"]',
        actionType: 'tap',
        label: isAr ? 'نظّف عدسة 100×' : 'Clean 100× lens',
      };
    }
    return {
      stepKey: 'micro-finish',
      fromSelector: '[data-testid="microscope-finish-btn"]',
      actionType: 'tap',
      label: isAr ? 'أنهِ الفحص' : 'Finish run',
    };
  }, [
    isRealistic,
    showReport,
    labPadOpen,
    stainingProtocol,
    stage,
    state.stainApplied,
    state.oilApplied,
    state.postCleaned100x,
    isAr,
  ]);
  const evaluation = useMemo(
    () => evaluateMicroscopeSop(state, linkedStreakScore),
    [state, linkedStreakScore]
  );

  const bacteriaList = useMemo(
    () => getCompendialOrganismsByGroup('bacteria'),
    []
  );
  const fungiList = useMemo(() => getCompendialOrganismsByGroup('fungi'), []);

  const flashAlert = useCallback(
    (text: string, tone: 'info' | 'success' | 'warning' = 'info') => {
      if (tone === 'warning' && !shouldShowAlert) return;
      setAlertBanner({ text, tone });
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      alertTimerRef.current = window.setTimeout(
        () => setAlertBanner(null),
        3200
      );
    },
    [shouldShowAlert]
  );

  const triggerApplyPulse = useCallback(
    (part: Microscope3DPartId, tool: NonNullable<EquippedMicroscopeTool>) => {
      const pt = latestProjectedRef.current.byId[part];
      const x = pt ? pt.x : latestProjectedRef.current.w * 0.5;
      const y = pt ? pt.y : latestProjectedRef.current.h * 0.45;
      setApplyPulse({ id: Date.now(), part, tool, x, y });
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = window.setTimeout(() => setApplyPulse(null), 650);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  // Position contextual control popover smoothly beside the selected 3D part
  const updatePopoverDomTransform = useCallback(
    (part: Microscope3DPartId | null) => {
      const el = popoverElRef.current;
      if (!el || !part) return;
      const { byId, w, h } = latestProjectedRef.current;
      const pt = byId[part];
      if (!pt) return;
      const clamped = clampPopoverPosition(pt.x, pt.y, w, h, 206, 128, 60, 46);
      el.style.transform = `translate3d(${clamped.x}px, ${clamped.y}px, 0) translate(-50%, -50%)`;
      el.style.opacity = '1';
    },
    []
  );

  // Real-time 3D->2D callback invoked by Three.js render loop on orbit/resize/stage motion
  const handleProjectedPositions = useCallback(
    (
      points: ProjectedLabelPoint[],
      containerWidth: number,
      containerHeight: number
    ) => {
      const byId: Partial<Record<Microscope3DPartId, ProjectedLabelPoint>> = {};
      for (const pt of points) {
        byId[pt.partId] = pt;
        const el = labelElsRef.current[pt.partId];
        if (el) {
          el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = pt.visible ? '1' : '0';
          el.style.pointerEvents = pt.visible ? 'auto' : 'none';
        }
      }
      latestProjectedRef.current = {
        byId,
        w: containerWidth,
        h: containerHeight,
      };
      if (selectedPartRef.current) {
        updatePopoverDomTransform(selectedPartRef.current);
      }
    },
    [updatePopoverDomTransform]
  );

  // Immediately anchor popover whenever selectedPart changes
  useEffect(() => {
    if (selectedPart) {
      updatePopoverDomTransform(selectedPart);
    }
  }, [selectedPart, updatePopoverDomTransform]);

  // Synchronized History API back-gesture stack across overlays & sub-views
  useEffect(() => {
    const cur = window.history.state;
    if (!isLabCraftHistoryState(cur) || cur.route !== 'microscope_studio') {
      const nextDepth = isLabCraftHistoryState(cur) ? cur.depth + 1 : 1;
      window.history.pushState(
        createHistoryState(nextDepth, 'microscope_studio'),
        ''
      );
    }

    const onPopState = () => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (showReport) {
        setShowReport(false);
        return;
      }
      if (ocularExpanded) {
        setOcularExpanded(false);
        return;
      }
      if (stainingProtocol) {
        setStainingProtocol(null);
        return;
      }
      if (labPadOpen) {
        setLabPadOpen(false);
        return;
      }
      if (selectedPart) {
        setSelectedPart(null);
        return;
      }
      onBack();
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [showReport, ocularExpanded, stainingProtocol, labPadOpen, selectedPart, onBack]);

  const handleReliableBack = () => {
    if (showReport) {
      setShowReport(false);
      return;
    }
    if (ocularExpanded) {
      setOcularExpanded(false);
      return;
    }
    if (stainingProtocol) {
      setStainingProtocol(null);
      return;
    }
    if (labPadOpen) {
      setLabPadOpen(false);
      return;
    }
    if (
      isLabCraftHistoryState(window.history.state) &&
      window.history.state.route === 'microscope_studio'
    ) {
      ignoringPopRef.current = true;
      window.history.back();
      window.setTimeout(() => {
        ignoringPopRef.current = false;
      }, 250);
    }
    onBack();
  };

  // Sync completed LabPad mission steps live
  useEffect(() => {
    if (state.stainApplied !== 'none' || state.colonyPicked) {
      markStepDone?.('heat-fix-smear');
      markStepDone?.('primary-and-mordant');
      markStepDone?.('decolorize-and-counterstain');
    }
    if (state.viewedSharpAt100x && state.identifiedOrganismId) {
      markStepDone?.('mount-and-focus-100x');
    }
  }, [
    markStepDone,
    state.stainApplied,
    state.colonyPicked,
    state.viewedSharpAt100x,
    state.identifiedOrganismId,
  ]);

  // Mark 100x sharp achievement automatically when learner locks 1000x oil focus
  useEffect(() => {
    if (
      state.objective === 100 &&
      state.oilApplied &&
      isSharpNow &&
      !state.viewedSharpAt100x
    ) {
      if (!isRealistic) playSuccess();
      setState((prev) => ({ ...prev, viewedSharpAt100x: true }));
      flashAlert(t('microscope.sharpLocked'), 'success');
    }
  }, [
    state.objective,
    state.oilApplied,
    isSharpNow,
    state.viewedSharpAt100x,
    flashAlert,
    isRealistic,
    t,
  ]);

  // === DIRECT MICROSCOPE ACTIONS ===
  const handleTogglePower = useCallback(() => {
    labAudio.playClick();
    setState((prev) => {
      const nextPower = !prev.powerOn;
      const turnedOffPost =
        !nextPower && prev.viewedSharpAt100x ? true : prev.lampTurnedOffPostUse;
      flashAlert(
        nextPower
          ? t('microscope3d.powerStatusOn')
          : t('microscope3d.powerStatusOff'),
        nextPower ? 'success' : 'info'
      );
      return {
        ...prev,
        powerOn: nextPower,
        illuminationPct:
          nextPower && prev.illuminationPct < 30 ? 60 : prev.illuminationPct,
        lampTurnedOffPostUse: turnedOffPost,
      };
    });
  }, [flashAlert, t]);

  const handleAdjustIllumination = useCallback((deltaPct: number) => {
    setState((prev) => ({
      ...prev,
      illuminationPct: Math.round(
        Math.max(0, Math.min(100, prev.illuminationPct + deltaPct))
      ),
    }));
  }, []);

  const handleSelectObjective = useCallback(
    (power: ObjectivePower) => {
      labAudio.playClick();
      setState((prev) => {
        const visited = prev.visitedObjectives.includes(power)
          ? prev.visitedObjectives
          : [...prev.visitedObjectives, power];
        const oilWarn =
          power === 100 && !prev.oilApplied ? true : prev.oilWarningTriggered;
        if (power === 100 && !prev.oilApplied) {
          logMistake?.({
            id: 'mistake-microscope-100x-dry',
            code: 'microscope-100x-dry',
            severity: 'critical',
            stepNumber: 4,
            whatWentWrong: {
              ar: 'تم تدوير العدسة الزيتية 100× إلى المسار الضوئي قبل وضع قطرة زيت الغمر على الشريحة.',
              en: '100× oil-immersion objective was rotated into place before applying immersion oil onto the slide.',
            },
            whyThisHappened: {
              ar: 'الهواء بين الشريحة والعدسة 100× يكسر الأشعة بزاوية حادة فيُفقد الوضوح البصري ويخفض الدقة.',
              en: 'Air gap (n=1.00) under a 100× oil lens scatters high-NA rays, destroying optical resolution.',
            },
            whatIsCorrect: {
              ar: 'ضع قطرة واحدة من زيت الغمر (n=1.515) على الغطاء/اللطاخة قبل تثبيت عدسة 100×.',
              en: 'Apply a drop of immersion oil (n=1.515) onto the specimen before snapping the 100× objective in place.',
            },
          });
          if (!isRealistic) {
            playError();
            flashAlert(t('microscope.oilRequiredWarning'), 'warning');
          }
        }
        return {
          ...prev,
          objective: power,
          visitedObjectives: visited,
          oilWarningTriggered: oilWarn,
        };
      });
    },
    [flashAlert, isRealistic, logMistake, t]
  );

  const handleRotateObjective = useCallback(
    (dir: -1 | 1) => {
      labAudio.playClick();
      setState((prev) => {
        const nextPower = stepObjectivePower(prev.objective, dir);
        const visited = prev.visitedObjectives.includes(nextPower)
          ? prev.visitedObjectives
          : [...prev.visitedObjectives, nextPower];
        const oilWarn =
          nextPower === 100 && !prev.oilApplied
            ? true
            : prev.oilWarningTriggered;
        if (nextPower === 100 && !prev.oilApplied) {
          logMistake?.({
            id: 'mistake-microscope-100x-dry',
            code: 'microscope-100x-dry',
            severity: 'critical',
            stepNumber: 4,
            whatWentWrong: {
              ar: 'تم تدوير العدسة الزيتية 100× إلى المسار الضوئي قبل وضع قطرة زيت الغمر على الشريحة.',
              en: '100× oil-immersion objective was rotated into place before applying immersion oil onto the slide.',
            },
            whyThisHappened: {
              ar: 'الهواء بين الشريحة والعدسة 100× يكسر الأشعة بزاوية حادة فيُفقد الوضوح البصري ويخفض الدقة.',
              en: 'Air gap (n=1.00) under a 100× oil lens scatters high-NA rays, destroying optical resolution.',
            },
            whatIsCorrect: {
              ar: 'ضع قطرة واحدة من زيت الغمر (n=1.515) على الغطاء/اللطاخة قبل تثبيت عدسة 100×.',
              en: 'Apply a drop of immersion oil (n=1.515) onto the specimen before snapping the 100× objective in place.',
            },
          });
          if (!isRealistic) {
            playError();
            flashAlert(t('microscope.oilRequiredWarning'), 'warning');
          }
        }
        return {
          ...prev,
          objective: nextPower,
          visitedObjectives: visited,
          oilWarningTriggered: oilWarn,
        };
      });
    },
    [flashAlert, isRealistic, logMistake, t]
  );

  const handleAdjustCoarseFocus = useCallback((delta: number) => {
    setState((prev) => {
      const nextCoarse = Math.round(
        Math.max(0, Math.min(100, prev.coarseFocus + delta))
      );
      const lowered =
        prev.viewedSharpAt100x && nextCoarse <= 15
          ? true
          : prev.stageLoweredPostUse;
      return {
        ...prev,
        coarseFocus: nextCoarse,
        stageLoweredPostUse: lowered,
      };
    });
  }, []);

  const handleAdjustFineFocus = useCallback((delta: number) => {
    setState((prev) => ({
      ...prev,
      fineFocus: Math.round(Math.max(0, Math.min(100, prev.fineFocus + delta))),
    }));
  }, []);

  const handlePanStage = useCallback((dx: number, dy: number) => {
    setState((prev) => ({
      ...prev,
      stageX: Math.max(-0.85, Math.min(0.85, Number((prev.stageX + dx).toFixed(3)))),
      stageY: Math.max(-0.85, Math.min(0.85, Number((prev.stageY + dy).toFixed(3)))),
    }));
  }, []);

  const handleCleanOcular = useCallback(() => {
    labAudio.playSterileChime();
    setState((p) => ({ ...p, preCleanedOcular: true }));
    flashAlert(
      `${t('microscope3d.partLabelOcular')} · ${t('microscope.cleanedBadge')}`,
      'success'
    );
  }, [flashAlert, t]);

  const handleCleanObjective = useCallback(() => {
    labAudio.playSterileChime();
    setState((p) => {
      if (p.viewedSharpAt100x && p.oilApplied && !p.postCleaned100x) {
        flashAlert(`${t('microscope3d.actionWipeOil100x')} ✓`, 'success');
        return { ...p, postCleaned100x: true };
      }
      flashAlert(
        `${t('microscope3d.partLabelNosepiece')} · ${t('microscope.cleanedBadge')}`,
        'success'
      );
      return { ...p, preCleanedObjective: true };
    });
  }, [flashAlert, t]);

  const handleMountSlide = useCallback(() => {
    if (state.stainApplied === 'none') {
      playError();
      flashAlert(t('microscope.stageMountStain'), 'warning');
      return;
    }
    labAudio.playSterileChime();
    setState((p) => ({ ...p, slideMounted: true }));
    flashAlert(t('microscope.slideMountedBadge'), 'success');
  }, [state.stainApplied, flashAlert, t]);

  const handleApplyOil = useCallback(() => {
    if (!state.slideMounted) {
      playError();
      flashAlert(t('microscope.noSlideLabel'), 'warning');
      return;
    }
    labAudio.playSterileChime();
    setState((p) => ({ ...p, oilApplied: true }));
    flashAlert(t('microscope.oilAppliedBadge'), 'success');
  }, [state.slideMounted, flashAlert, t]);

  const handleLowerStageSop = useCallback(() => {
    labAudio.playClick();
    setState((p) => ({
      ...p,
      objective: 4,
      coarseFocus: 8,
      stageLoweredPostUse: true,
    }));
    flashAlert(`${t('microscope3d.actionLowerStage')} ✓`, 'success');
  }, [flashAlert, t]);

  const handleSelect3DPart = useCallback(
    (part: Microscope3DPartId | null) => {
      // Tap-to-Equip: if a dock tool is equipped in hand, tapping a glowing target applies it smoothly!
      if (equippedTool && part) {
        const action = resolveMicroscopeToolTap(equippedTool, part);
        if (action === 'clean-ocular') {
          handleCleanOcular();
          triggerApplyPulse(part, 'lens-paper');
          if (state.preCleanedObjective) {
            setEquippedTool(null);
          }
          setSelectedPart(null);
          return;
        }
        if (action === 'clean-objective') {
          handleCleanObjective();
          triggerApplyPulse(part, 'lens-paper');
          if (state.preCleanedOcular || (state.viewedSharpAt100x && state.oilApplied)) {
            setEquippedTool(null);
          }
          setSelectedPart(null);
          return;
        }
        if (action === 'mount-slide') {
          handleMountSlide();
          triggerApplyPulse(part, 'slide');
          setEquippedTool(null);
          setSelectedPart(null);
          return;
        }
        if (action === 'apply-oil') {
          handleApplyOil();
          triggerApplyPulse(part, 'oil-dropper');
          setEquippedTool(null);
          setSelectedPart(null);
          return;
        }
        // Tapped a different non-target part -> smoothly unequip tool and select that part instead
        setEquippedTool(null);
      }

      if (!part) {
        setSelectedPart(null);
        return;
      }

      if (part === 'power') {
        // Power switch toggles immediately on tap with crisp sound & lamp glow!
        handleTogglePower();
        setSelectedPart(null);
        return;
      }
      labAudio.playClick();
      setSelectedPart((prev) => (prev === part ? null : part));
    },
    [
      equippedTool,
      handleCleanOcular,
      handleCleanObjective,
      handleMountSlide,
      handleApplyOil,
      handleTogglePower,
      triggerApplyPulse,
      state.preCleanedOcular,
      state.preCleanedObjective,
      state.viewedSharpAt100x,
      state.oilApplied,
    ]
  );

  const handleToggleEquipTool = useCallback(
    (tool: NonNullable<EquippedMicroscopeTool>) => {
      if (tool === 'slide' && state.stainApplied === 'none') {
        playError();
        flashAlert(t('microscope.stageMountStain'), 'warning');
        return;
      }
      labAudio.playClick();
      setSelectedPart(null);
      setEquippedTool((prev) => (prev === tool ? null : tool));
    },
    [state.stainApplied, flashAlert, t]
  );

  const handleIdentifyOrganism = (pickedId: CompendialOrganismId) => {
    if (pickedId === state.organismId) {
      if (!isRealistic) playSuccess();
    } else {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 4 });
      if (!isRealistic) playError();
    }
    setState((prev) => ({ ...prev, identifiedOrganismId: pickedId }));
  };

  // Which 3D Microscope parts (and floating labels!) should pulse cyan/emerald to guide the next step
  const highlightedParts = useMemo<Microscope3DPartId[]>(() => {
    if (equippedTool) {
      return getMicroscopeToolTargets(equippedTool);
    }
    if (stage === 'clean-pre') {
      const arr: Microscope3DPartId[] = [];
      if (!state.preCleanedOcular) arr.push('ocular');
      if (!state.preCleanedObjective) arr.push('nosepiece');
      return arr;
    }
    if (stage === 'mount-stain') {
      return state.stainApplied !== 'none' ? ['stage'] : [];
    }
    if (stage === 'power-light') {
      return !state.powerOn ? ['power'] : ['light-dial'];
    }
    if (stage === 'focus-oil') {
      if (state.objective === 100 && !state.oilApplied) return ['stage'];
      if (state.objective !== 100) return ['nosepiece', 'coarse-knob'];
      return ['coarse-knob', 'fine-knob'];
    }
    if (stage === 'cleanup-post') {
      const arr: Microscope3DPartId[] = [];
      if (!state.postCleaned100x) arr.push('nosepiece');
      if (!state.stageLoweredPostUse) arr.push('coarse-knob');
      if (!state.lampTurnedOffPostUse) arr.push('power');
      return arr;
    }
    return [];
  }, [equippedTool, stage, state]);

  const getPartLabel = (partId: Microscope3DPartId): string => {
    switch (partId) {
      case 'ocular':
        return t('microscope3d.partLabelOcular');
      case 'nosepiece':
        return t('microscope3d.partLabelNosepiece');
      case 'stage':
        return t('microscope3d.partLabelStage');
      case 'coarse-knob':
        return t('microscope3d.partLabelCoarse');
      case 'fine-knob':
        return t('microscope3d.partLabelFine');
      case 'light-dial':
        return t('microscope3d.partLabelLightDial');
      case 'power':
        return t('microscope3d.partLabelPower');
    }
  };

  const goalText = (() => {
    switch (stage) {
      case 'clean-pre':
        return t('microscope.stageCleanPre');
      case 'mount-stain':
        return t('microscope.stageMountStain');
      case 'power-light':
        return t('microscope.stagePowerLight');
      case 'focus-oil':
        return t('microscope.stageFocusOil');
      case 'identify':
        return t('microscope.stageIdentify');
      case 'cleanup-post':
        return t('microscope.stageCleanupPost');
      default:
        return t('microscope.stageComplete');
    }
  })();

  const activeMistakeBanner = useMemo(() => {
    const o = state.stainingOutcome;
    if (!o) return null;
    if (o.overDecolorized) return t('microscope3d.mistakeBannerOverDecol');
    if (o.washedOff) return t('microscope3d.mistakeBannerWashed');
    if (o.heatScorched) return t('microscope3d.mistakeBannerScorched');
    if (o.airBubbles) return t('microscope3d.mistakeBannerBubbles');
    return null;
  }, [state.stainingOutcome, t]);

  const handleOpenReport = () => {
    if (!evaluation.passed) {
      if (!evaluation.oilFocusedDone) {
        logMistake?.({
          id: 'mistake-microscope-100x-unfocused',
          code: 'microscope-100x-unfocused',
          severity: 'major',
          stepNumber: 4,
          whatWentWrong: {
            ar: 'لم يتم الوصول لبؤرة حادة على العدسة الزيتية 1000× (100× Oil).',
            en: 'Sharp 1000× oil-immersion focus was not achieved.',
          },
          whyThisHappened: {
            ar: 'تحديد الميكروب دون تركيز بصري حاد عند 1000× يزيد احتمال الخلط الشكلي بين العصيات والمكورات.',
            en: 'Identifying morphology without sharp 1000× oil focus risks confusing cocci, bacilli, and budding yeast.',
          },
          whatIsCorrect: {
            ar: 'أضف زيت الغمر، اضبط الضبط الخشن والناعم حتى ≥ 85% حدة، ثم حدد الميكروب.',
            en: 'Apply immersion oil, adjust coarse/fine focus to ≥ 85% sharpness, then select the organism ID.',
          },
        });
      }
      if (!evaluation.identificationCorrect) {
        logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 4 });
      }
    }
    labAudio.playSuccessFanfare();
    setShowReport(true);
    if (!reportEmittedRef.current && onCompleted) {
      reportEmittedRef.current = true;
      onCompleted(evaluation.combinedScore, evaluation.passed);
    }
  };

  const handleReset = () => {
    reportEmittedRef.current = false;
    diagnostics?.resetDiagnostics();
    setShowReport(false);
    setOcularExpanded(false);
    setStainingProtocol(null);
    setSelectedPart(null);
    setEquippedTool(null);
    setLabPadOpen(false);
    setAlertBanner(null);
    setState(createInitialMicroscopeState(state.organismId, fromPetriDish));
    scope3dRef.current?.resetCamera();
  };

  // Dedicated Hands-On Staining Bench View (Gram Stain / Fungal LPCB — ZERO action buttons!)
  if (stainingProtocol) {
    return (
      <StainingBench
        protocol={stainingProtocol}
        organismId={state.organismId}
        muted={muted}
        onToggleMute={onToggleMute}
        onBack={() => setStainingProtocol(null)}
        onComplete={(outcome: StainingOutcome) => {
          setStainingProtocol(null);
          setState((prev) => ({
            ...prev,
            colonyPicked: true,
            stainApplied: outcome.protocol,
            stainingOutcome: outcome,
            slideMounted: false,
          }));
          setSelectedPart('stage');
          flashAlert(t('microscope3d.dragToStageHint'), 'success');
        }}
      />
    );
  }

  const resultRows: StudioComparisonRow[] = [
    ...(typeof linkedStreakScore === 'number'
      ? [
          {
            id: 'streak-combined',
            parameter: t('microscope.rowStreakCombined'),
            target: '≥ 70%',
            yours: `${linkedStreakScore}%`,
            inSpec: linkedStreakScore >= 70,
          },
        ]
      : []),
    {
      id: 'pre-clean',
      parameter: t('microscope.rowPreClean'),
      target: t('microscope.targetClean'),
      yours: evaluation.preCleanDone
        ? t('microscope.statusDone')
        : t('microscope.statusIncomplete'),
      inSpec: evaluation.preCleanDone,
      monoValues: false,
    },
    {
      id: 'stain-mount',
      parameter: t('microscope.rowStainMount'),
      target: organism.preferredStain === 'gram' ? 'Gram Stain' : 'LPCB Mount',
      yours:
        state.stainApplied === 'none'
          ? t('microscope.statusIncomplete')
          : state.stainApplied === 'gram'
            ? 'Gram Stain'
            : 'LPCB Mount',
      inSpec: evaluation.stainMatchesCompendial,
      monoValues: false,
    },
    {
      id: 'focus-oil',
      parameter: t('microscope.rowFocusOil'),
      target: t('microscope.targetOil100x'),
      yours: evaluation.oilFocusedDone
        ? '1000× Sharp'
        : `${state.objective * 10}×`,
      inSpec: evaluation.oilFocusedDone,
    },
    {
      id: 'identification',
      parameter: t('microscope.rowIdentification'),
      target: organism.shortName,
      yours: state.identifiedOrganismId
        ? getCompendialOrganism(state.identifiedOrganismId).shortName
        : t('microscope.statusIncomplete'),
      inSpec: evaluation.identificationCorrect,
      monoValues: false,
    },
    {
      id: 'post-cleanup',
      parameter: t('microscope.rowPostCleanup'),
      target: t('microscope.targetCleanup'),
      yours: `${
        Number(state.postCleaned100x) +
        Number(state.stageLoweredPostUse) +
        Number(state.lampTurnedOffPostUse)
      }/3`,
      inSpec: evaluation.postCleanupDone,
    },
  ];

  const resultDiagnoses: StudioDiagnosisItem[] = (() => {
    const items: StudioDiagnosisItem[] = [];
    if (activeMistakeBanner) {
      items.push({
        id: 'staining-mistake',
        severity: 'error',
        body: activeMistakeBanner,
      });
    }
    if (
      evaluation.passed &&
      evaluation.preCleanDone &&
      evaluation.postCleanupDone &&
      evaluation.oilFocusedDone &&
      evaluation.identificationCorrect &&
      !activeMistakeBanner
    ) {
      items.push({
        id: 'perfect',
        severity: 'success',
        body: t('microscope.diagPerfect'),
      });
      return items;
    }
    if (!evaluation.preCleanDone) {
      items.push({
        id: 'pre-clean',
        severity: 'warning',
        body: t('microscope.diagNeedPreClean'),
      });
    }
    if (!evaluation.oilFocusedDone) {
      items.push({
        id: 'oil',
        severity: 'error',
        body: t('microscope.diagNeedOil'),
      });
    }
    if (!evaluation.identificationCorrect) {
      items.push({
        id: 'id',
        severity: 'error',
        body: t('microscope.diagWrongId'),
      });
    }
    if (!evaluation.postCleanupDone) {
      items.push({
        id: 'cleanup',
        severity: 'warning',
        body: t('microscope.diagNeedCleanup'),
      });
    }
    return items;
  })();

  return (
    <div
      data-testid="microscope-studio-workbench"
      className="h-dvh w-screen overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      <StudioTopBar
        backLabel={
          fromPetriDish
            ? t('microscope.backToDish')
            : t('mobilePhase.backToLabs')
        }
        onBack={handleReliableBack}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={
          <Microscope
            className="w-3.5 h-3.5 text-sky-400 shrink-0"
            aria-hidden="true"
          />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="microscope-back-btn"
        resetTestId="microscope-reset-btn"
        goalTestId="microscope-goal-pill"
      />

      {/* Full-Bleed 3D Microscope Viewport + Real-Time Projected Floating Part Labels + Contextual Directional Arrows */}
      <main data-tour="scope-3d-stage" className="flex-1 min-h-0 relative overflow-hidden">
        <Microscope3DCanvas
          ref={scope3dRef}
          state={state}
          selectedPart={selectedPart}
          highlightedParts={highlightedParts}
          externalHoverPart={applyPulse?.part ?? null}
          onSelectPart={handleSelect3DPart}
          onProjectedPositions={handleProjectedPositions}
        />

        {/* Smooth Tap-to-Apply Visual Animation Burst on Target 3D Part */}
        {applyPulse && (
          <div
            key={applyPulse.id}
            style={{
              left: applyPulse.x,
              top: applyPulse.y,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute z-30 flex items-center justify-center"
          >
            <div
              className={`w-16 h-16 rounded-full border-4 animate-ping ${
                applyPulse.tool === 'oil-dropper'
                  ? 'border-amber-400 bg-amber-300/30'
                  : 'border-emerald-400 bg-emerald-300/25'
              }`}
            />
            <span className="absolute px-2.5 py-1 rounded-full bg-slate-900 text-emerald-300 border border-emerald-400 text-[11px] font-extrabold shadow-lg whitespace-nowrap">
              {applyPulse.tool === 'lens-paper'
                ? '✨'
                : applyPulse.tool === 'oil-dropper'
                  ? '💧'
                  : '✓'}
            </span>
          </div>
        )}

        {/* === 1. FLOATING 3D PART LABELS (Real-time 3D->2D projection, solid surface, zero blur) === */}
        <div
          aria-hidden={!showLabels}
          className={`absolute inset-0 pointer-events-none z-10 transition-opacity duration-150 ${
            showLabels ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {MICROSCOPE_3D_PART_IDS.map((partId) => {
            const isRequiredNext = highlightedParts.includes(partId);
            const isSelected = selectedPart === partId;
            const isPowerOn = partId === 'power' && state.powerOn;

            return (
              <button
                key={partId}
                ref={(el) => {
                  labelElsRef.current[partId] = el;
                }}
                type="button"
                data-testid={`floating-label-${partId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelect3DPart(partId);
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  willChange: 'transform',
                }}
                className={`px-2 py-1 rounded-full border text-[10px] sm:text-[11px] font-extrabold shadow-md whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showLabels ? 'pointer-events-auto' : 'pointer-events-none'
                } ${
                  isSelected
                    ? 'bg-sky-600 border-sky-300 text-white ring-2 ring-sky-300'
                    : isRequiredNext
                      ? 'bg-white border-emerald-500 text-slate-900 ring-2 ring-cyan-400/80 animate-pulse'
                      : isPowerOn
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-white/95 border-slate-300 text-slate-800 hover:border-sky-400'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isSelected
                      ? 'bg-white'
                      : isRequiredNext
                        ? 'bg-emerald-500'
                        : isPowerOn
                          ? 'bg-emerald-200'
                          : 'bg-sky-500'
                  }`}
                />
                <span>{getPartLabel(partId)}</span>
                {partId === 'nosepiece' && (
                  <span
                    dir="ltr"
                    className={`font-lab-mono text-[9px] px-1 rounded ${
                      isSelected
                        ? 'bg-sky-700 text-sky-100'
                        : 'bg-slate-100 text-sky-700'
                    }`}
                  >
                    {state.objective}x
                  </span>
                )}
                {partId === 'power' && (
                  <span
                    dir="ltr"
                    className={`font-lab-mono text-[9px] ${
                      isPowerOn ? 'text-emerald-100' : 'text-rose-600'
                    }`}
                  >
                    {state.powerOn ? 'ON' : 'OFF'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* === 2. CONTEXTUAL TAP-TO-CONTROL DIRECTIONAL ARROWS POPOVER (Anchored next to tapped 3D part!) === */}
        {selectedPart && (
          <div
            ref={popoverElRef}
            data-testid={`part-controls-${selectedPart}`}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              willChange: 'transform',
            }}
            className="z-30 w-[206px] rounded-2xl bg-slate-900 text-white border-2 border-sky-400 shadow-2xl p-2.5 space-y-2"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 pb-1.5">
              <span className="text-[11px] font-extrabold text-sky-300 truncate">
                {getPartLabel(selectedPart)}
              </span>
              <button
                type="button"
                data-testid="close-part-controls-btn"
                onClick={() => setSelectedPart(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="w-5 h-5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {/* COARSE FOCUS: ▲ Up / ▼ Down + Lower Stage SOP */}
            {selectedPart === 'coarse-knob' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <HoldArrowButton
                    testId="coarse-up-btn"
                    ariaLabel={t('microscope3d.arrowUp')}
                    onStep={() => handleAdjustCoarseFocus(2)}
                    className="flex-1 h-10 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs gap-1"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span>{t('microscope3d.arrowUp')}</span>
                  </HoldArrowButton>
                  <HoldArrowButton
                    testId="coarse-down-btn"
                    ariaLabel={t('microscope3d.arrowDown')}
                    onStep={() => handleAdjustCoarseFocus(-2)}
                    className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-extrabold text-xs gap-1"
                  >
                    <ArrowDown className="w-4 h-4" />
                    <span>{t('microscope3d.arrowDown')}</span>
                  </HoldArrowButton>
                </div>
                <div className="flex items-center justify-between text-[10px] font-lab-mono text-slate-300 px-1">
                  <span>{t('microscope3d.holdHint')}</span>
                  <span dir="ltr" data-testid="coarse-value-readout" className="font-extrabold text-sky-300">
                    {state.coarseFocus} · {sharpnessPct}%
                  </span>
                </div>
                {state.viewedSharpAt100x && !state.stageLoweredPostUse && (
                  <button
                    type="button"
                    data-testid="contextual-lower-stage-btn"
                    onClick={handleLowerStageSop}
                    className="w-full h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    <span>{t('microscope3d.actionLowerStage')}</span>
                  </button>
                )}
              </div>
            )}

            {/* FINE FOCUS: ▲ Up / ▼ Down (high-precision micro steps) */}
            {selectedPart === 'fine-knob' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <HoldArrowButton
                    testId="fine-up-btn"
                    ariaLabel={t('microscope3d.arrowUp')}
                    onStep={() => handleAdjustFineFocus(1)}
                    className="flex-1 h-10 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs gap-1"
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span>{t('microscope3d.arrowUp')}</span>
                  </HoldArrowButton>
                  <HoldArrowButton
                    testId="fine-down-btn"
                    ariaLabel={t('microscope3d.arrowDown')}
                    onStep={() => handleAdjustFineFocus(-1)}
                    className="flex-1 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-extrabold text-xs gap-1"
                  >
                    <ArrowDown className="w-4 h-4" />
                    <span>{t('microscope3d.arrowDown')}</span>
                  </HoldArrowButton>
                </div>
                <div className="flex items-center justify-between text-[10px] font-lab-mono text-slate-300 px-1">
                  <span>{t('microscope3d.holdHint')}</span>
                  <span dir="ltr" data-testid="fine-value-readout" className="font-extrabold text-emerald-300">
                    {state.fineFocus} · {sharpnessPct}%
                  </span>
                </div>
              </div>
            )}

            {/* REVOLVING NOSEPIECE: ◀ Curved Rotate Left / ▶ Rotate Right + Clean Lens Action */}
            {selectedPart === 'nosepiece' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    data-testid="nosepiece-rotate-left-btn"
                    onClick={() => handleRotateObjective(-1)}
                    className="h-10 flex-1 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                  >
                    <RotateCcw className="w-4 h-4 text-sky-400" />
                    <span>◀</span>
                  </button>
                  <span
                    dir="ltr"
                    data-testid="nosepiece-current-mag"
                    className="px-2 font-lab-mono text-sm font-extrabold text-sky-300 shrink-0"
                  >
                    {state.objective}x{state.objective === 100 ? ' Oil' : ''}
                  </span>
                  <button
                    type="button"
                    data-testid="nosepiece-rotate-right-btn"
                    onClick={() => handleRotateObjective(1)}
                    className="h-10 flex-1 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                  >
                    <span>▶</span>
                    <RotateCw className="w-4 h-4" />
                  </button>
                </div>

                {(!state.preCleanedObjective ||
                  (state.viewedSharpAt100x && state.oilApplied && !state.postCleaned100x)) && (
                  <button
                    type="button"
                    data-testid="contextual-clean-objective-btn"
                    onClick={handleCleanObjective}
                    className="w-full h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {state.viewedSharpAt100x && state.oilApplied
                        ? t('microscope3d.actionWipeOil100x')
                        : t('microscope3d.actionCleanObjective')}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* MECHANICAL STAGE: 4-Way ▲ ▼ ◀ ▶ Pan Arrows + Mount Slide / Add Immersion Oil */}
            {selectedPart === 'stage' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1 w-32 mx-auto">
                  <div />
                  <HoldArrowButton
                    testId="stage-pan-up-btn"
                    ariaLabel={t('microscope3d.arrowUp')}
                    onStep={() => handlePanStage(0, -0.05)}
                    className="h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 border border-slate-600 text-white"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </HoldArrowButton>
                  <div />
                  <HoldArrowButton
                    testId="stage-pan-left-btn"
                    ariaLabel={t('microscope3d.arrowLeft')}
                    onStep={() => handlePanStage(-0.05, 0)}
                    className="h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 border border-slate-600 text-white"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </HoldArrowButton>
                  <div className="h-8 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center font-lab-mono text-[9px] text-sky-400">
                    X/Y
                  </div>
                  <HoldArrowButton
                    testId="stage-pan-right-btn"
                    ariaLabel={t('microscope3d.arrowRight')}
                    onStep={() => handlePanStage(0.05, 0)}
                    className="h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 border border-slate-600 text-white"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </HoldArrowButton>
                  <div />
                  <HoldArrowButton
                    testId="stage-pan-down-btn"
                    ariaLabel={t('microscope3d.arrowDown')}
                    onStep={() => handlePanStage(0, 0.05)}
                    className="h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 border border-slate-600 text-white"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </HoldArrowButton>
                  <div />
                </div>

                {!state.slideMounted && state.stainApplied !== 'none' && (
                  <button
                    type="button"
                    data-testid="contextual-mount-slide-btn"
                    onClick={handleMountSlide}
                    className="w-full h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                  >
                    {t('microscope3d.actionMountSlide')}
                  </button>
                )}

                {state.slideMounted && !state.oilApplied && (
                  <button
                    type="button"
                    data-testid="contextual-add-oil-btn"
                    onClick={handleApplyOil}
                    className="w-full h-8 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Droplet className="w-3.5 h-3.5" />
                    <span>{t('microscope3d.actionAddOil')}</span>
                  </button>
                )}
              </div>
            )}

            {/* LIGHT INTENSITY DIAL: ◀ - / ▶ + Continuous Dimming & Brightening */}
            {selectedPart === 'light-dial' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <HoldArrowButton
                    testId="light-dim-btn"
                    ariaLabel="-"
                    onStep={() => handleAdjustIllumination(-4)}
                    className="h-10 w-12 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-extrabold text-sm"
                  >
                    ◀ -
                  </HoldArrowButton>
                  <span
                    dir="ltr"
                    data-testid="light-value-readout"
                    className="font-lab-mono text-base font-extrabold text-amber-300 tabular-nums"
                  >
                    {state.illuminationPct}%
                  </span>
                  <HoldArrowButton
                    testId="light-bright-btn"
                    ariaLabel="+"
                    onStep={() => handleAdjustIllumination(4)}
                    className="h-10 w-12 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm"
                  >
                    + ▶
                  </HoldArrowButton>
                </div>
                {!state.powerOn && (
                  <button
                    type="button"
                    onClick={handleTogglePower}
                    className="w-full h-7 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Power className="w-3 h-3" />
                    <span>{t('microscope3d.powerStatusOn')}</span>
                  </button>
                )}
              </div>
            )}

            {/* OCULAR LENSES: Clean Ocular Lens + Expand Live Eyepiece */}
            {selectedPart === 'ocular' && (
              <div className="space-y-1.5">
                {!state.preCleanedOcular && (
                  <button
                    type="button"
                    data-testid="contextual-clean-ocular-btn"
                    onClick={handleCleanOcular}
                    className="w-full h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('microscope3d.actionCleanOcular')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    labAudio.playClick();
                    setSelectedPart(null);
                    setOcularExpanded(true);
                  }}
                  className="w-full h-9 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('microscope3d.expandOcular')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Contextual Alert Toast (Solid surface — no backdrop-blur) */}
        {alertBanner && (
          <div
            role="status"
            data-testid="microscope-alert"
            className={`absolute top-12 lg:top-3 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-3.5 py-1.5 rounded-xl border-2 shadow-lg text-xs font-extrabold whitespace-nowrap truncate pointer-events-none ${
              alertBanner.tone === 'warning'
                ? 'bg-amber-400 border-amber-600 text-slate-950'
                : alertBanner.tone === 'success'
                  ? 'bg-emerald-500 border-emerald-700 text-white'
                  : 'bg-slate-900 border-slate-700 text-white'
            }`}
          >
            {alertBanner.text}
          </div>
        )}

        {/* Top-Start Utility Controls: Specimen Switcher + Toggle Labels + Reset View */}
        <div className="absolute top-12 lg:top-3 start-2.5 sm:start-4 z-20 flex flex-col items-start gap-1.5">
          {!fromPetriDish && (
            <select
              aria-label={t('microscope.specimenSelectorLabel')}
              data-testid="microscope-specimen-select"
              value={state.organismId}
              onChange={(e) => {
                const nextId = e.target.value as CompendialOrganismId;
                labAudio.playClick();
                setSelectedPart(null);
                setState(createInitialMicroscopeState(nextId, false));
              }}
              className="h-8 max-w-[170px] sm:max-w-[215px] px-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-[11px] font-extrabold shadow-sm cursor-pointer"
            >
              <optgroup label={t('compendial.groupBacteria')}>
                {bacteriaList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName} —{' '}
                    {lang === 'ar' ? b.arabicName : b.scientificName}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t('compendial.groupFungi')}>
                {fungiList.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.shortName} —{' '}
                    {lang === 'ar' ? f.arabicName : f.scientificName}
                  </option>
                ))}
              </optgroup>
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="toggle-3d-labels-btn"
              aria-pressed={showLabels}
              onClick={() => {
                labAudio.playClick();
                setShowLabels((s) => !s);
              }}
              className={`h-7 px-2.5 rounded-lg border text-[10px] font-extrabold inline-flex items-center gap-1 shadow-xs cursor-pointer ${
                showLabels
                  ? 'bg-slate-900 border-slate-700 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Tag className="w-3 h-3 text-sky-400" />
              <span>
                {showLabels
                  ? t('microscope3d.toggleLabelsHide')
                  : t('microscope3d.toggleLabelsShow')}
              </span>
            </button>

            <button
              type="button"
              data-testid="microscope-reset-camera-btn"
              onClick={() => {
                labAudio.playClick();
                scope3dRef.current?.resetCamera();
              }}
              className="h-7 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[10px] font-extrabold inline-flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-sky-600" />
              <span>{t('microscope3d.resetCamera')}</span>
            </button>
          </div>
        </div>

        {/* UPPER-CORNER LIVE SYNCHRONIZED OCULAR PiP (Tappable to Expand Full-Screen!) */}
        <div className="absolute top-12 lg:top-3 end-2.5 sm:end-4 z-20 flex flex-col items-end gap-1.5">
          <button
            type="button"
            data-testid="expand-ocular-btn"
            data-tour="scope-ocular-btn"
            onClick={() => {
              labAudio.playClick();
              setOcularExpanded(true);
            }}
            aria-label={t('microscope3d.expandOcular')}
            className="group relative rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 cursor-pointer transition-transform hover:scale-[1.03]"
          >
            <OcularCanvas
              state={state}
              className="w-[88px] h-[88px] sm:w-[138px] sm:h-[138px]"
            />
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-900 border border-sky-400 text-white font-lab-mono text-[9px] sm:text-[10px] font-extrabold inline-flex items-center gap-1 shadow-md whitespace-nowrap">
              <Maximize2 className="w-2.5 h-2.5 text-sky-300" />
              <span dir="ltr">
                {state.objective * 10}× · {sharpnessPct}%
              </span>
            </span>
          </button>

          {activeMistakeBanner && (
            <div
              data-testid="microscope-mistake-pill"
              className="max-w-[180px] sm:max-w-[215px] rounded-xl bg-amber-100 border border-amber-400 px-2 py-1 text-[10px] font-extrabold text-amber-950 shadow-xs text-end leading-tight"
            >
              {activeMistakeBanner}
            </div>
          )}
        </div>

        {/* Guided Hint Pill or Active Equipped-Tool Instruction Banner Above Bottom Dock */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 max-w-[94vw]">
          {equippedTool ? (
            <div
              data-testid="microscope-equipped-banner"
              className="px-3 py-1.5 rounded-full bg-sky-600 text-white border-2 border-sky-300 text-[10.5px] sm:text-xs font-extrabold shadow-lg inline-flex items-center gap-2 max-w-full"
            >
              <span className="truncate">
                {equippedTool === 'lens-paper'
                  ? t('microscope3d.tapTargetToApplyLens')
                  : equippedTool === 'slide'
                    ? t('microscope3d.tapTargetToMountSlide')
                    : t('microscope3d.tapTargetToApplyOil')}
              </span>
              <button
                type="button"
                data-testid="cancel-equip-tool-btn"
                onClick={() => setEquippedTool(null)}
                className="px-2 py-0.5 rounded-full bg-slate-950/35 hover:bg-slate-950/55 text-[10px] font-extrabold shrink-0 cursor-pointer"
              >
                {t('microscope3d.cancelEquip')}
              </button>
            </div>
          ) : (
            <div className="pointer-events-none px-3 py-1 rounded-full bg-slate-900 text-white border border-slate-700 text-[10px] sm:text-[11px] font-bold shadow-md truncate">
              {t('microscope3d.tapToControlHint')}
            </div>
          )}
        </div>
      </main>

      {/* UNIFIED COMPACT BOTTOM STUDIO TOOL DOCK (Smooth touch-pan-x horizontal scroll + Tap-to-Equip, ZERO pointerdown drag interference!) */}
      <footer className="shrink-0 bg-white border-t border-slate-200 px-3 sm:px-4 py-2 z-20">
        <div
          data-testid="microscope-bottom-dock"
          data-tour="scope-bottom-dock"
          className="w-full max-w-5xl mx-auto flex items-center gap-3 overflow-x-auto touch-pan-x py-0.5"
        >
          {/* 1. Tap-to-Equip Lens Cleaning Paper */}
          <button
            type="button"
            data-testid="lens-paper-drag"
            aria-pressed={equippedTool === 'lens-paper'}
            onClick={() => handleToggleEquipTool('lens-paper')}
            className={`touch-pan-x h-12 px-3 rounded-xl border-2 flex items-center gap-2 shrink-0 cursor-pointer transition-all ${
              equippedTool === 'lens-paper'
                ? 'bg-sky-600 border-sky-400 text-white ring-2 ring-sky-300 shadow-md -translate-y-0.5'
                : stage === 'clean-pre' ||
                    (stage === 'cleanup-post' && !state.postCleaned100x)
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-300'
            }`}
          >
            <Sparkles
              className={`w-4 h-4 shrink-0 ${
                equippedTool === 'lens-paper' ? 'text-amber-200' : 'text-sky-600'
              }`}
            />
            <div className="leading-tight text-start">
              <div className="text-[11px] font-extrabold whitespace-nowrap">
                {t('microscope.lensPaperTool')}
              </div>
              <div
                className={`text-[9px] font-bold whitespace-nowrap ${
                  equippedTool === 'lens-paper'
                    ? 'text-sky-100'
                    : 'text-slate-500'
                }`}
              >
                {equippedTool === 'lens-paper'
                  ? t('microscope3d.equippedBadge')
                  : state.preCleanedOcular && state.preCleanedObjective
                    ? t('microscope.cleanedBadge')
                    : t('microscope3d.dragToLensHint')}
              </div>
            </div>
          </button>

          {/* 2. Hands-On Staining Bench Launchers (Gram Stain & Fungal LPCB) */}
          <button
            type="button"
            data-testid="open-gram-bench-btn"
            onClick={() => {
              labAudio.playClick();
              setEquippedTool(null);
              setStainingProtocol('gram');
            }}
            className={`touch-pan-x h-12 px-3.5 rounded-xl border-2 text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
              state.stainApplied === 'gram'
                ? 'bg-violet-600 border-violet-700 text-white'
                : stage === 'mount-stain' && organism.preferredStain === 'gram'
                  ? 'bg-violet-50 border-violet-500 text-violet-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-violet-50'
            }`}
          >
            <span>{t('microscope3d.openGramBench')}</span>
          </button>

          <button
            type="button"
            data-testid="open-lpcb-bench-btn"
            onClick={() => {
              labAudio.playClick();
              setEquippedTool(null);
              setStainingProtocol('lpcb');
            }}
            className={`touch-pan-x h-12 px-3.5 rounded-xl border-2 text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
              state.stainApplied === 'lpcb'
                ? 'bg-sky-600 border-sky-700 text-white'
                : stage === 'mount-stain' && organism.preferredStain === 'lpcb'
                  ? 'bg-sky-50 border-sky-500 text-sky-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-sky-50'
            }`}
          >
            <span>{t('microscope3d.openLpcbBench')}</span>
          </button>

          {/* 3. Tap-to-Equip Stained Glass Slide -> Tap glowing 3D Stage */}
          <button
            type="button"
            data-testid="slide-drag-tool"
            aria-pressed={equippedTool === 'slide'}
            onClick={() => handleToggleEquipTool('slide')}
            className={`touch-pan-x h-12 px-3 rounded-xl border-2 flex items-center gap-2 shrink-0 transition-all ${
              equippedTool === 'slide'
                ? 'bg-sky-600 border-sky-400 text-white ring-2 ring-sky-300 shadow-md -translate-y-0.5 cursor-pointer'
                : state.slideMounted
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900 cursor-pointer'
                  : state.stainApplied !== 'none'
                    ? 'border-sky-500 bg-sky-50 text-sky-950 hover:bg-sky-100 cursor-pointer'
                    : 'border-slate-200 bg-slate-100 text-slate-500 cursor-pointer'
            }`}
          >
            <div className="w-6 h-3.5 rounded-xs border border-sky-400 bg-white flex items-center justify-center shrink-0">
              <span
                className={`w-2 h-2 rounded-full ${
                  state.stainApplied === 'lpcb'
                    ? 'bg-blue-600'
                    : state.stainApplied === 'gram'
                      ? 'bg-violet-600'
                      : 'bg-slate-300'
                }`}
              />
            </div>
            <div className="leading-tight text-start">
              <div className="text-[11px] font-extrabold whitespace-nowrap">
                {t('microscope3d.stainedSlideTool')}
              </div>
              <div
                className={`text-[9px] font-bold whitespace-nowrap ${
                  equippedTool === 'slide' ? 'text-sky-100' : 'opacity-75'
                }`}
              >
                {equippedTool === 'slide'
                  ? t('microscope3d.equippedBadge')
                  : state.slideMounted
                    ? t('microscope.slideMountedBadge')
                    : t('microscope3d.dragToStageHint')}
              </div>
            </div>
          </button>

          {/* 4. Tap-to-Equip Immersion Oil Bottle -> Tap glowing 3D Stage/Nosepiece */}
          <button
            type="button"
            data-testid="oil-drag-tool"
            aria-pressed={equippedTool === 'oil-dropper'}
            onClick={() => handleToggleEquipTool('oil-dropper')}
            className={`touch-pan-x h-12 px-3 rounded-xl border-2 flex items-center gap-2 shrink-0 cursor-pointer transition-all ${
              equippedTool === 'oil-dropper'
                ? 'bg-amber-500 border-amber-300 text-slate-950 ring-2 ring-amber-300 shadow-md -translate-y-0.5'
                : state.oilApplied
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : state.objective === 100
                    ? 'border-amber-500 bg-amber-400 text-slate-950'
                    : 'border-amber-300 bg-white text-amber-900 hover:bg-amber-50'
            }`}
          >
            <Droplet className="w-4 h-4 shrink-0" />
            <div className="leading-tight text-start">
              <div className="text-[11px] font-extrabold whitespace-nowrap">
                {t('microscope.immersionOilTool')}
              </div>
              <div className="text-[9px] font-bold opacity-85 whitespace-nowrap">
                {equippedTool === 'oil-dropper'
                  ? t('microscope3d.equippedBadge')
                  : state.oilApplied
                    ? t('microscope.oilAppliedBadge')
                    : t('microscope3d.dragOilHint')}
              </div>
            </div>
          </button>

          {/* 5. Open Expanded Eyepiece + Identification */}
          <button
            type="button"
            data-testid="open-identify-btn"
            onClick={() => {
              labAudio.playClick();
              setEquippedTool(null);
              setOcularExpanded(true);
            }}
            className={`touch-pan-x h-12 px-3.5 rounded-xl border-2 text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
              state.identifiedOrganismId === state.organismId
                ? 'bg-emerald-600 border-emerald-700 text-white'
                : 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800'
            }`}
          >
            <Eye className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{t('microscope3d.identifyBtn')}</span>
          </button>

          {/* 6. Finish Report CTA */}
          {(state.viewedSharpAt100x || state.identifiedOrganismId) && (
            <button
              type="button"
              data-testid="microscope-finish-btn"
              onClick={handleOpenReport}
              className="touch-pan-x tactile-btn h-12 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 border-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t('microscope.finishReportBtn')}</span>
            </button>
          )}

          {/* 7. LabPad SOP Button */}
          <button
            type="button"
            data-testid="microscope-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              setLabPadOpen((o) => !o);
            }}
            className="touch-pan-x h-12 px-3.5 rounded-xl bg-slate-900 border border-sky-400 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Tablet className="w-4 h-4 text-sky-400" />
            <span>LabPad</span>
          </button>
        </div>
      </footer>

      {/* EXPANDED FULL-SCREEN LIVE EYEPIECE INSPECTION & IDENTIFICATION MODAL */}
      {ocularExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="expanded-ocular-modal"
          className="fixed inset-0 z-50 bg-slate-950/95 text-white flex flex-col p-3 sm:p-5 overflow-hidden"
        >
          <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-2 pb-2 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Microscope className="w-5 h-5 text-sky-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {t('microscope3d.liveOcularTitle')}
              </h2>
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/50 font-lab-mono text-xs font-extrabold text-sky-300"
              >
                {state.objective * 10}×{state.objective === 100 ? ' OIL' : ''}
              </span>
              <span
                dir="ltr"
                data-testid="microscope-sharpness"
                className={`font-lab-mono text-xs font-extrabold ${
                  isSharpNow ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                <Focus className="w-3.5 h-3.5 inline me-1" />
                {sharpnessPct}%
              </span>
            </div>
            <button
              type="button"
              data-testid="close-expanded-ocular-btn"
              onClick={() => {
                labAudio.playClick();
                setOcularExpanded(false);
              }}
              className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{t('microscope3d.collapseOcular')}</span>
            </button>
          </div>

          {activeMistakeBanner && (
            <div className="w-full max-w-5xl mx-auto mt-2 px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-2 shrink-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{activeMistakeBanner}</span>
            </div>
          )}

          <div className="flex-1 min-h-0 w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-center py-3 overflow-y-auto">
            {/* Circular High-Res Live Ocular Field + Tap/Hold Arrow Controls */}
            <div className="lg:col-span-7 flex flex-col items-center justify-center gap-3">
              <div className="relative">
                <OcularCanvas
                  state={state}
                  onPanStage={handlePanStage}
                  className="w-[min(46dvh,76vw,350px)] h-[min(46dvh,76vw,350px)]"
                />
                {(!state.powerOn ||
                  !state.slideMounted ||
                  (state.objective === 100 && !state.oilApplied)) && (
                  <div className="pointer-events-none absolute inset-6 rounded-full flex items-center justify-center p-4 text-center">
                    <div className="rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-extrabold text-slate-200 max-w-[230px]">
                      {!state.powerOn
                        ? t('microscope.lightOffLabel')
                        : !state.slideMounted
                          ? t('microscope.noSlideLabel')
                          : t('microscope.oilRequiredWarning')}
                    </div>
                  </div>
                )}
              </div>

              {/* Objective Revolver Selector */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {OBJECTIVE_SEQUENCE.map((power) => (
                  <button
                    key={power}
                    type="button"
                    data-testid={`objective-${power}x-btn`}
                    onClick={() => handleSelectObjective(power)}
                    className={`h-9 px-3 rounded-xl border-2 font-lab-mono text-xs font-extrabold cursor-pointer ${
                      state.objective === power
                        ? 'bg-sky-500 border-sky-300 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {power}x{power === 100 ? ' Oil' : ''}
                  </button>
                ))}
              </div>

              {/* Tap/Press-and-Hold Arrow Focus & Light Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <div className="rounded-2xl bg-slate-900 border border-slate-700 p-2 flex items-center gap-1.5">
                  <HoldArrowButton
                    testId="ocular-coarse-down"
                    ariaLabel={t('microscope3d.arrowDown')}
                    onStep={() => handleAdjustCoarseFocus(-2)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </HoldArrowButton>
                  <div className="px-1.5 text-center">
                    <div className="text-[9px] text-slate-400 font-bold whitespace-nowrap">
                      {t('microscope3d.partLabelCoarse')}
                    </div>
                    <div dir="ltr" className="font-lab-mono text-xs font-extrabold text-sky-300">
                      {state.coarseFocus}
                    </div>
                  </div>
                  <HoldArrowButton
                    testId="ocular-coarse-up"
                    ariaLabel={t('microscope3d.arrowUp')}
                    onStep={() => handleAdjustCoarseFocus(2)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </HoldArrowButton>
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-700 p-2 flex items-center gap-1.5">
                  <HoldArrowButton
                    testId="ocular-fine-down"
                    ariaLabel={t('microscope3d.arrowDown')}
                    onStep={() => handleAdjustFineFocus(-1)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </HoldArrowButton>
                  <div className="px-1.5 text-center">
                    <div className="text-[9px] text-slate-400 font-bold whitespace-nowrap">
                      {t('microscope3d.partLabelFine')}
                    </div>
                    <div dir="ltr" className="font-lab-mono text-xs font-extrabold text-emerald-300">
                      {state.fineFocus}
                    </div>
                  </div>
                  <HoldArrowButton
                    testId="ocular-fine-up"
                    ariaLabel={t('microscope3d.arrowUp')}
                    onStep={() => handleAdjustFineFocus(1)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-white"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </HoldArrowButton>
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-700 p-2 flex items-center gap-1.5">
                  <HoldArrowButton
                    testId="ocular-light-down"
                    ariaLabel="-"
                    onStep={() => handleAdjustIllumination(-4)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white text-xs font-extrabold"
                  >
                    -
                  </HoldArrowButton>
                  <div className="px-1.5 text-center">
                    <div className="text-[9px] text-slate-400 font-bold whitespace-nowrap">
                      {t('microscope3d.partLabelLightDial')}
                    </div>
                    <div dir="ltr" className="font-lab-mono text-xs font-extrabold text-amber-300">
                      {state.illuminationPct}%
                    </div>
                  </div>
                  <HoldArrowButton
                    testId="ocular-light-up"
                    ariaLabel="+"
                    onStep={() => handleAdjustIllumination(4)}
                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white text-xs font-extrabold"
                  >
                    +
                  </HoldArrowButton>
                </div>
              </div>
            </div>

            {/* Compendial 7-Organism Identification Panel */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2">
              <div className="text-xs font-extrabold text-white">
                {t('microscope.identifyTitle')}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {COMPENDIAL_ORGANISMS.map((org) => {
                  const picked = state.identifiedOrganismId === org.id;
                  const isCorrect = picked && org.id === state.organismId;
                  const isWrong = picked && org.id !== state.organismId;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      data-testid={`identify-org-${org.id}`}
                      onClick={() => handleIdentifyOrganism(org.id)}
                      className={`w-full px-3 py-2 rounded-xl border text-start transition-colors cursor-pointer ${
                        isCorrect
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : isWrong
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-200 hover:border-sky-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                        <span className="italic">{org.shortName}</span>
                        <span className="text-[10px] opacity-80">
                          {lang === 'ar' ? org.arabicName : org.scientificName}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified 3-Tab LabPad Modal */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="micro-gram-stain"
        onClose={() => setLabPadOpen(false)}
        testId="microscope-labpad-modal"
        extraMissionsSlot={
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
            <div className="font-extrabold text-slate-900">
              {organism.shortName} —{' '}
              {lang === 'ar' ? organism.arabicName : organism.scientificName}
            </div>
            <p className="text-slate-600 leading-relaxed">
              {loc(organism.microscopicMorphology)}
            </p>
            <div dir="ltr" className="font-lab-mono text-[11px] font-bold text-sky-700">
              {organism.pharmacopoeiaRef}
            </div>
          </div>
        }
      />

      {/* Final SOP Evaluation Result Modal */}
      <StudioResultModal
        open={showReport}
        testId="microscope-result-modal"
        labId="micro-gram-stain"
        passed={evaluation.passed}
        title={
          evaluation.passed
            ? t('microscope.resultTitlePass')
            : t('microscope.resultTitleFail')
        }
        subtitle={`${organism.shortName} · ${organism.pharmacopoeiaRef}`}
        accuracyScore={evaluation.combinedScore}
        xpBadge={`+${evaluation.passed ? 150 : 60} XP`}
        rows={resultRows}
        diagnoses={resultDiagnoses}
        onClose={() => setShowReport(false)}
        onRetry={handleReset}
        onBack={handleReliableBack}
        retryLabel={t('debrief.retryBtn')}
        backLabel={
          fromPetriDish
            ? t('microscope.backToDish')
            : t('mobilePhase.backToLabs')
        }
      />

      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        idleDelayMs={6000}
        forceShowTrigger={triggerCount}
        testId="microscope-ghost-cue"
      />
    </div>
  );
}

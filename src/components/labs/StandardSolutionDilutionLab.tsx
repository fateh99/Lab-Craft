import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { shouldShowGuidedAlert } from '../../engine/labDiagnosticsEngine';
import { useI18n } from '../../i18n/I18nContext';
import type { LocalizedText } from '../../types/lab';
import {
  toLabMode,
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';
import { resolveBilingualToast, toLocalizedToast, type BilingualToastState } from '../../utils/bilingualToast';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import type { VoiceCueId } from '../../data/voiceScripts';
import { LabModeToggle } from '../common/LabModeToggle';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  AnalyticalBalanceSVG,
  ChemPostLabAutopsy,
  ChemRealityBridgeCard,
  MeniscusLoupeOverlay,
  VolumetricFlaskSVG,
} from '../chem/ChemPrimitives';
import {
  CUSO4_5H2O_MOLAR_MASS,
  QC_ERROR_TOLERANCE_PCT,
  TARGET_ALIQUOT_ML,
  TARGET_DILUTED_MOLARITY,
  TARGET_DILUTED_VOLUME_ML,
  TARGET_MASS_G,
  TARGET_STOCK_MOLARITY,
  TARGET_STOCK_VOLUME_ML,
  computeBalanceDisplayMass,
  computeCuSO4Color,
  createInitialChemDilutionState,
  evaluateChemDilutionLab,
  getSvgPoint,
  isParsedNumericNear,
  type ChemDilutionState,
  type ChemSceneId,
  type SvgCoordinatePoint,
  type VolumetricPipetteSizeMl,
} from '../chem/chemEngine';

export interface StandardSolutionDilutionLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ActiveToolId =
  | 'boat'
  | 'spatula'
  | 'wash-bottle'
  | 'stir-rod'
  | 'beaker'
  | 'funnel'
  | 'dropper'
  | 'stopper'
  | 'flask-invert'
  | 'pipette';

const SCENE_TABS: Array<{
  id: ChemSceneId;
  num: number;
  title: LocalizedText;
}> = [
  {
    id: 'scene1',
    num: 1,
    title: { ar: 'الوزن', en: 'Weigh' },
  },
  {
    id: 'scene2',
    num: 2,
    title: { ar: 'الإذابة', en: 'Dissolve' },
  },
  {
    id: 'scene3',
    num: 3,
    title: { ar: 'التقعّر', en: 'Meniscus' },
  },
  {
    id: 'scene4',
    num: 4,
    title: { ar: 'التخفيف', en: 'Dilute' },
  },
];

export const StandardSolutionDilutionLab: React.FC<
  StandardSolutionDilutionLabProps
> = ({ muted, onToggleMute, onExit, onCompleted, onRequestTour }) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const diagCtx = useLabDiagnosticsOptional();

  const [localMode, setLocalMode] = useState<LabRunMode>(diagCtx?.mode ?? 'guided');
  const mode: LabRunMode = diagCtx?.mode ?? localMode;
  const labMode: LabMode = diagCtx?.labMode ?? toLabMode(mode);

  const [lab, setLab] = useState<ChemDilutionState>(() =>
    createInitialChemDilutionState(mode)
  );

  // Sync context mode changes cleanly without losing ongoing bench state
  useEffect(() => {
    setLab((prev) => (prev.mode === mode ? prev : { ...prev, mode }));
  }, [mode]);

  const handleLabModeChange = (nextLabMode: LabMode) => {
    const nextRunMode = toLabRunMode(nextLabMode);
    if (diagCtx) diagCtx.setLabMode(nextLabMode);
    else setLocalMode(nextRunMode);
    setLab((prev) => ({ ...prev, mode: nextRunMode }));
  };

  const [formulaOpen, setFormulaOpen] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const [balanceNoisePhase, setBalanceNoisePhase] = useState(0);
  const [invertTiltDeg, setInvertTiltDeg] = useState(0);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const handleShowMe = useCallback(() => {
    labAudio.playClick();
    setGhostTrigger((t) => t + 1);
  }, []);

  // Dragging state in SVG coordinate space
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveToolId | null>(null);
  const [dragPos, setDragPos] = useState<SvgCoordinatePoint | null>(null);
  const [spatulaLoaded, setSpatulaLoaded] = useState(false);

  // Timers & rAF handles for cleanup on unmount
  const rafRef = useRef<number | null>(null);
  const invertRafRef = useRef<number | null>(null);
  const invertTiltRef = useRef<number>(0);
  const toastTimerRef = useRef<number | null>(null);
  const invertTimerRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const lastStirPosRef = useRef<SvgCoordinatePoint | null>(null);
  const invertStartYRef = useRef<number | null>(null);
  const invertMaxDispRef = useRef<number>(0);
  const invertCyclesDoneRef = useRef(false);
  const hasCompletedReportedRef = useRef(false);
  const hasScheduledAutoAdvanceRef = useRef<Record<string, boolean>>({});
  invertTiltRef.current = invertTiltDeg;

  const stopInvertAnim = useCallback(() => {
    if (invertRafRef.current !== null) {
      cancelAnimationFrame(invertRafRef.current);
      invertRafRef.current = null;
    }
    if (invertTimerRef.current !== null) {
      window.clearTimeout(invertTimerRef.current);
      invertTimerRef.current = null;
    }
  }, []);

  const animateInvertAngle = useCallback(
    (fromDeg: number, toDeg: number, durationMs: number, onDone?: () => void) => {
      stopInvertAnim();
      const startTs = performance.now();
      const easeInOutCubic = (t: number) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const tick = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - startTs) / Math.max(1, durationMs)));
        const nextAngle = fromDeg + (toDeg - fromDeg) * easeInOutCubic(progress);
        invertTiltRef.current = nextAngle;
        setInvertTiltDeg(nextAngle);
        if (progress < 1) {
          invertRafRef.current = requestAnimationFrame(tick);
        } else {
          invertRafRef.current = null;
          onDone?.();
        }
      };
      invertRafRef.current = requestAnimationFrame(tick);
    },
    [stopInvertAnim]
  );

  const runFullInversionCycle = useCallback(
    (scene: 'scene3' | 'scene4') => {
      animateInvertAngle(invertTiltRef.current, 180, 650, () => {
        labAudio.playSuccess();
        setLab((prev) => {
          if (scene === 'scene3') {
            return { ...prev, stockInversions: Math.min(10, prev.stockInversions + 1) };
          }
          return { ...prev, dilutedInversions: Math.min(10, prev.dilutedInversions + 1) };
        });
        invertTimerRef.current = window.setTimeout(() => {
          invertTimerRef.current = null;
          animateInvertAngle(180, 0, 650);
        }, 260);
      });
    },
    [animateInvertAngle]
  );

  const showToast = useCallback(
    (
      tone: BilingualToastState['tone'],
      ar: string,
      en: string,
      isProceduralWarning = false
    ) => {
      if (isProceduralWarning && !shouldShowGuidedAlert(mode)) {
        return;
      }
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), tone, message: toLocalizedToast(ar, en) });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    [mode]
  );

  // Narrate welcome cue on entry
  useEffect(() => {
    void narrateCue('welcome_standard_solution' as VoiceCueId, lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  // Draft-shield open micro-jitter oscillation while on Scene 1
  useEffect(() => {
    if (lab.scene !== 'scene1' || !lab.shieldOpen) return;
    const id = window.setInterval(() => {
      setBalanceNoisePhase((p) => p + 0.7);
    }, 180);
    return () => window.clearInterval(id);
  }, [lab.scene, lab.shieldOpen]);

  // Cleanup all rAF / timers on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (invertRafRef.current !== null) cancelAnimationFrame(invertRafRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (invertTimerRef.current !== null) window.clearTimeout(invertTimerRef.current);
    };
  }, []);

  // ViewBox geometry & calibrated coordinates for Desktop (760x430) & Portrait (420x560)
  const vb = useMemo(
    () => (isPortrait ? { width: 420, height: 560 } : { width: 760, height: 430 }),
    [isPortrait]
  );

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        benchY: 430,
        // Scene 1
        balance: { x: 105, y: 80, scale: 1.0, panCx: 210, panCy: 186 },
        jar: { x: 42, y: 318 },
        boatRest: { x: 170, y: 382 },
        spatulaRest: { x: 318, y: 365 },
        // Scene 2
        beaker: { x: 64, y: 205 },
        flask250: { x: 252, y: 162, scale: 0.96 },
        washBottleS2: { x: 62, y: 445 },
        rodRest: { x: 182, y: 465 },
        funnelRest: { x: 288, y: 465 },
        // Scene 3
        flask250S3: { x: 64, y: 148, scale: 1.02 },
        loupe: { cx: 288, cy: 132, radius: 56 },
        washBottleS3: { x: 58, y: 445 },
        dropperRest: { x: 188, y: 455 },
        stopperRest: { x: 315, y: 460 },
        // Scene 4
        stockFlaskS4: { x: 26, y: 170, scale: 0.9 },
        dilutedFlaskS4: { x: 210, y: 170, scale: 0.9 },
        loupeS4: { cx: 290, cy: 90, radius: 48 },
        pipetteRest: { x: 65, y: 465 },
        washBottleS4: { x: 175, y: 450 },
        dropperRestS4: { x: 278, y: 458 },
        stopperRestS4: { x: 362, y: 462 },
      };
    }
    return {
      benchY: 325,
      // Scene 1
      balance: { x: 275, y: 58, scale: 1.05, panCx: 385, panCy: 172 },
      jar: { x: 74, y: 196 },
      boatRest: { x: 182, y: 278 },
      spatulaRest: { x: 590, y: 255 },
      // Scene 2
      beaker: { x: 165, y: 178 },
      flask250: { x: 465, y: 112, scale: 1.02 },
      washBottleS2: { x: 60, y: 205 },
      rodRest: { x: 320, y: 282 },
      funnelRest: { x: 650, y: 260 },
      // Scene 3
      flask250S3: { x: 280, y: 108, scale: 1.08 },
      loupe: { cx: 486, cy: 135, radius: 66 },
      washBottleS3: { x: 88, y: 205 },
      dropperRest: { x: 640, y: 225 },
      stopperRest: { x: 645, y: 315 },
      // Scene 4
      stockFlaskS4: { x: 100, y: 112, scale: 0.98 },
      dilutedFlaskS4: { x: 332, y: 112, scale: 0.98 },
      loupeS4: { cx: 525, cy: 126, radius: 60 },
      pipetteRest: { x: 235, y: 340 },
      washBottleS4: { x: 635, y: 168 },
      dropperRestS4: { x: 635, y: 275 },
      stopperRestS4: { x: 640, y: 348 },
    };
  }, [isPortrait]);

  const balanceDisplay = useMemo(
    () => computeBalanceDisplayMass(lab, balanceNoisePhase),
    [lab, balanceNoisePhase]
  );

  const evaluation = useMemo(() => evaluateChemDilutionLab(lab), [lab]);

  // Report completed steps to LabDiagnosticsContext (for UnifiedLabPad checklist)
  useEffect(() => {
    if (!diagCtx) return;
    if (lab.weighedConfirmed) diagCtx.markStepDone('weigh-primary-standard');
    if (lab.solutionPouredToFlask && (mode === 'realistic' || lab.rinseCount >= 2)) {
      diagCtx.markStepDone('dissolve-quantitative-transfer');
    }
    if (lab.stockLevelConfirmed && (mode === 'realistic' || lab.stockInversions >= 10)) {
      diagCtx.markStepDone('meniscus-stock-homogenize');
    }
    if (lab.submitted) {
      diagCtx.markStepDone('dilute-c1v1-qc');
    }
  }, [
    diagCtx,
    lab.weighedConfirmed,
    lab.solutionPouredToFlask,
    lab.rinseCount,
    lab.stockLevelConfirmed,
    lab.stockInversions,
    lab.submitted,
    mode,
  ]);

  const handleReset = () => {
    labAudio.playClick();
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    stopInvertAnim();
    setActiveTool(null);
    setDragPos(null);
    setSpatulaLoaded(false);
    invertTiltRef.current = 0;
    setInvertTiltDeg(0);
    hasCompletedReportedRef.current = false;
    hasScheduledAutoAdvanceRef.current = {};
    setLab(createInitialChemDilutionState(mode));
    setToast(null);
    diagCtx?.resetDiagnostics();
  };

  /* ------------------------------------------------------------------------ */
  /* Tactile rAF Continuous Pour / Fill / Stir / Draw Loop                    */
  /* ------------------------------------------------------------------------ */
  const dragPosRef = useRef<SvgCoordinatePoint | null>(null);
  dragPosRef.current = dragPos;
  const activeToolRef = useRef<ActiveToolId | null>(null);
  activeToolRef.current = activeTool;
  const labRef = useRef<ChemDilutionState>(lab);
  labRef.current = lab;
  const spatulaLoadedRef = useRef(spatulaLoaded);
  spatulaLoadedRef.current = spatulaLoaded;

  useEffect(() => {
    if (!activeTool) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastFrameTsRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.08, Math.max(0.008, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;
      const tool = activeToolRef.current;
      const pos = dragPosRef.current;
      const cur = labRef.current;

      if (tool && pos) {
        // 1. SCENE 1: Spatula pouring / scooping crystals onto boat on balance pan
        if (cur.scene === 'scene1' && tool === 'spatula') {
          const jarHit =
            Math.hypot(pos.x - (layout.jar.x + 36), pos.y - (layout.jar.y + 42)) < 56;
          if (jarHit && !spatulaLoadedRef.current) {
            setSpatulaLoaded(true);
            labAudio.playSuccess();
          }

          const panHit =
            Math.hypot(pos.x - layout.balance.panCx, pos.y - layout.balance.panCy) < 62;
          if (panHit && cur.boatOnPan && cur.shieldOpen) {
            // Top edge of pan = fine micro-dosing; deep center = steady flow
            const distFromCenter = Math.hypot(
              pos.x - layout.balance.panCx,
              pos.y - layout.balance.panCy
            );
            const rate = distFromCenter > 34 ? 0.22 : 1.05;
            if (spatulaLoadedRef.current || cur.crystalsAddedGrams < 7.2) {
              setLab((prev) => {
                if (prev.crystalsAddedGrams >= 7.5) return prev;
                const next = Math.min(
                  7.5,
                  Math.round((prev.crystalsAddedGrams + rate * dtSec) * 10000) / 10000
                );
                return { ...prev, crystalsAddedGrams: next };
              });
            }
          }
        }

        // 2. SCENE 2: Wash Bottle pouring water into Beaker (or Rinsing)
        if (cur.scene === 'scene2' && tool === 'wash-bottle') {
          const beakerMouthX = layout.beaker.x + 48;
          const beakerMouthY = layout.beaker.y - 10;
          const overBeaker =
            Math.hypot(pos.x - beakerMouthX, pos.y - beakerMouthY) < 68;
          if (overBeaker && cur.crystalsDumpedToBeaker && !cur.solutionPouredToFlask) {
            setLab((prev) => {
              if (prev.beakerWaterMl >= 80) return prev;
              const nextMl = Math.min(80, prev.beakerWaterMl + 46 * dtSec);
              return { ...prev, beakerWaterMl: nextMl };
            });
          } else if (overBeaker && cur.solutionPouredToFlask && cur.rinseCount < 2) {
            // Adding rinse water to empty dirty beaker
            setLab((prev) => {
              if (prev.beakerWaterMl >= 15) return prev;
              const nextMl = Math.min(15, prev.beakerWaterMl + 28 * dtSec);
              return { ...prev, beakerWaterMl: nextMl };
            });
          }
        }

        // 3. SCENE 3: Wash Bottle fast-fill & Dropper micro-leveling into 250 mL Flask
        if (cur.scene === 'scene3') {
          const flaskNeckX = layout.flask250S3.x + 60 * layout.flask250S3.scale;
          const flaskNeckY = layout.flask250S3.y + 18 * layout.flask250S3.scale;
          const overNeck = Math.hypot(pos.x - flaskNeckX, pos.y - flaskNeckY) < 68;

          if (tool === 'wash-bottle' && overNeck && !cur.stockStoppered) {
            setLab((prev) => {
              const cap = prev.mode === 'guided' ? 242.0 : 258.0;
              if (prev.stockWaterMl >= cap) return prev;
              const speed = prev.stockWaterMl > 235 ? 10 : 52;
              return {
                ...prev,
                stockWaterMl: Math.min(cap, prev.stockWaterMl + speed * dtSec),
              };
            });
          } else if (tool === 'dropper' && overNeck && !cur.stockStoppered) {
            setLab((prev) => {
              const cap = prev.mode === 'guided' ? TARGET_STOCK_VOLUME_ML : 258;
              if (prev.stockWaterMl >= cap) return prev;
              const nextMl = prev.stockWaterMl + 0.95 * dtSec;
              return {
                ...prev,
                stockWaterMl: Math.min(cap, Math.round(nextMl * 100) / 100),
                stockParallaxAtConfirmDeg: prev.stockEyeAngleDeg,
              };
            });
          }
        }

        // 4. SCENE 4: Pipette Aspirate/Dispense + Wash Bottle + Dropper for 100 mL Flask
        if (cur.scene === 'scene4') {
          const stockNeckX = layout.stockFlaskS4.x + 60 * layout.stockFlaskS4.scale;
          const stockNeckY = layout.stockFlaskS4.y + 20 * layout.stockFlaskS4.scale;
          const dilNeckX = layout.dilutedFlaskS4.x + 60 * layout.dilutedFlaskS4.scale;
          const dilNeckY = layout.dilutedFlaskS4.y + 20 * layout.dilutedFlaskS4.scale;

          if (tool === 'pipette') {
            if (Math.hypot(pos.x - stockNeckX, pos.y - stockNeckY) < 64) {
              setLab((prev) => {
                if (prev.pipetteDrawnMl >= prev.selectedPipetteMl) return prev;
                const next = Math.min(
                  prev.selectedPipetteMl,
                  prev.pipetteDrawnMl + 16 * dtSec
                );
                return { ...prev, pipetteDrawnMl: Math.round(next * 100) / 100 };
              });
            } else if (
              Math.hypot(pos.x - dilNeckX, pos.y - dilNeckY) < 64 &&
              cur.pipetteDrawnMl > 0
            ) {
              setLab((prev) => {
                if (prev.pipetteDrawnMl <= 0) return prev;
                const delta = Math.min(prev.pipetteDrawnMl, 18 * dtSec);
                const rawNext = prev.pipetteDrawnMl - delta;
                const nextDrawn =
                  rawNext < 0.08 ? 0 : Math.round(rawNext * 100) / 100;
                const actualDelta = prev.pipetteDrawnMl - nextDrawn;
                const nextDispensed =
                  Math.round((prev.pipetteDispensedMl + actualDelta) * 100) / 100;
                return {
                  ...prev,
                  pipetteDrawnMl: nextDrawn,
                  pipetteDispensedMl: nextDispensed,
                  dilutedWaterMl:
                    Math.round((prev.dilutedWaterMl + actualDelta) * 100) / 100,
                };
              });
            }
          } else if (
            tool === 'wash-bottle' &&
            Math.hypot(pos.x - dilNeckX, pos.y - dilNeckY) < 64 &&
            !cur.dilutedStoppered &&
            cur.pipetteDispensedMl > 0
          ) {
            setLab((prev) => {
              const cap = prev.mode === 'guided' ? 94.0 : 106.0;
              if (prev.dilutedWaterMl >= cap) return prev;
              const speed = prev.dilutedWaterMl > 88 ? 8 : 34;
              return {
                ...prev,
                dilutedWaterMl: Math.min(cap, prev.dilutedWaterMl + speed * dtSec),
              };
            });
          } else if (
            tool === 'dropper' &&
            Math.hypot(pos.x - dilNeckX, pos.y - dilNeckY) < 64 &&
            !cur.dilutedStoppered &&
            cur.pipetteDispensedMl > 0
          ) {
            setLab((prev) => {
              const cap = prev.mode === 'guided' ? TARGET_DILUTED_VOLUME_ML : 106;
              if (prev.dilutedWaterMl >= cap) return prev;
              const nextMl = prev.dilutedWaterMl + 0.85 * dtSec;
              return {
                ...prev,
                dilutedWaterMl: Math.min(cap, Math.round(nextMl * 100) / 100),
                dilutedParallaxAtConfirmDeg: prev.dilutedEyeAngleDeg,
              };
            });
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [activeTool, layout]);

  /* ------------------------------------------------------------------------ */
  /* Pointer Handlers (Unified Pointer Events + setPointerCapture + -24px)    */
  /* ------------------------------------------------------------------------ */
  const startToolDrag = (
    tool: ActiveToolId,
    e: React.PointerEvent<SVGGElement>
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });
    setActiveTool(tool);
    setDragPos(pt);
    if (tool === 'stir-rod') {
      lastStirPosRef.current = pt;
    }
    if (tool === 'flask-invert') {
      stopInvertAnim();
      invertStartYRef.current = pt.y;
      invertMaxDispRef.current = 0;
      invertCyclesDoneRef.current = false;
    }
  };

  const handleToolPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!activeTool) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });
    setDragPos(pt);

    // Stirring rod dissolution kinetic gesture (Scene 2)
    if (activeTool === 'stir-rod' && lab.scene === 'scene2') {
      const beakerCx = layout.beaker.x + 48;
      const beakerCy = layout.beaker.y + 60;
      const inBeaker = Math.hypot(pt.x - beakerCx, pt.y - beakerCy) < 58;
      if (inBeaker && lastStirPosRef.current && lab.beakerWaterMl >= 25) {
        const dist = Math.hypot(
          pt.x - lastStirPosRef.current.x,
          pt.y - lastStirPosRef.current.y
        );
        if (dist > 3) {
          setLab((prev) => {
            if (prev.stirProgressPct >= 100) return prev;
            return {
              ...prev,
              stirProgressPct: Math.min(100, prev.stirProgressPct + dist * 0.45),
            };
          });
        }
      }
      lastStirPosRef.current = pt;
    }

    // Swipe-inversion kinetic gesture for Stoppered Volumetric Flask (Scene 3 & 4)
    if (activeTool === 'flask-invert' && invertStartYRef.current !== null) {
      const dy = pt.y - invertStartYRef.current;
      invertMaxDispRef.current = Math.max(invertMaxDispRef.current, Math.abs(dy));
      const tilt = Math.max(-180, Math.min(180, dy * 2.1));
      invertTiltRef.current = tilt;
      setInvertTiltDeg(tilt);
      if (Math.abs(tilt) >= 135 && !invertCyclesDoneRef.current) {
        invertCyclesDoneRef.current = true;
        labAudio.playSuccess();
        setLab((prev) => {
          if (prev.scene === 'scene3') {
            return { ...prev, stockInversions: Math.min(10, prev.stockInversions + 1) };
          }
          if (prev.scene === 'scene4') {
            return { ...prev, dilutedInversions: Math.min(10, prev.dilutedInversions + 1) };
          }
          return prev;
        });
      } else if (Math.abs(tilt) < 40 && invertCyclesDoneRef.current) {
        invertCyclesDoneRef.current = false;
      }
    }
  };

  const endToolDrag = (e: React.PointerEvent<SVGGElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const tool = activeTool;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });

    // Drop target evaluation & Auto-Dock snapping
    if (tool === 'boat' && lab.scene === 'scene1') {
      const overPan =
        Math.hypot(pt.x - layout.balance.panCx, pt.y - layout.balance.panCy) < 88;
      if (overPan) {
        if (!lab.shieldOpen) {
          showToast(
            'warning',
            'افتح حاجز الهواء الزجاجي أولاً لوضع قارب الوزن داخل الميزان.',
            'Slide open the glass draft shield first to place the boat on the pan.',
            false
          );
        } else {
          setLab((prev) => ({ ...prev, boatOnPan: true }));
          labAudio.playClick();
        }
      }
    } else if (tool === 'spatula' && lab.scene === 'scene1') {
      // Scooping back tiny excess if dragged from pan back to reagent jar
      const overJar =
        Math.hypot(pt.x - (layout.jar.x + 36), pt.y - (layout.jar.y + 42)) < 68;
      if (overJar && lab.crystalsAddedGrams > TARGET_MASS_G + 0.02) {
        setLab((prev) => ({
          ...prev,
          crystalsAddedGrams: Math.max(TARGET_MASS_G, prev.crystalsAddedGrams - 0.15),
        }));
        labAudio.playClick();
        showToast(
          'info',
          'تم إرجاع كمية زائدة من البلورات بحرص.',
          'Scooped excess CuSO₄·5H₂O back cleanly.'
        );
      }
    } else if (tool === 'boat' && lab.scene === 'scene2') {
      const overBeaker =
        Math.hypot(pt.x - (layout.beaker.x + 48), pt.y - (layout.beaker.y + 20)) < 85;
      if (overBeaker && !lab.crystalsDumpedToBeaker) {
        setLab((prev) => ({ ...prev, crystalsDumpedToBeaker: true }));
        labAudio.playSuccess();
      }
    } else if (tool === 'funnel' && lab.scene === 'scene2') {
      const flaskNeckX = layout.flask250.x + 60 * layout.flask250.scale;
      const flaskNeckY = layout.flask250.y + 18 * layout.flask250.scale;
      if (Math.hypot(pt.x - flaskNeckX, pt.y - flaskNeckY) < 88) {
        setLab((prev) => ({ ...prev, funnelInFlask: true }));
        labAudio.playClick();
      }
    } else if (tool === 'beaker' && lab.scene === 'scene2') {
      const flaskNeckX = layout.flask250.x + 60 * layout.flask250.scale;
      const flaskNeckY = layout.flask250.y + 18 * layout.flask250.scale;
      if (Math.hypot(pt.x - flaskNeckX, pt.y - flaskNeckY) < 92) {
        if (!lab.funnelInFlask && lab.mode === 'guided') {
          showToast(
            'warning',
            'ضع القمع الزجاجي في عنق الدورق الحجمي 250 mL قبل صب المحلول.',
            'Place the funnel onto the 250 mL flask neck before pouring.',
            true
          );
        } else if (
          !lab.solutionPouredToFlask &&
          lab.beakerWaterMl < 30 &&
          lab.mode === 'guided'
        ) {
          showToast(
            'warning',
            'أضف الماء المقطّر وأذب البلورات بالتحريك أولاً.',
            'Add distilled water and stir to dissolve crystals before transferring.',
            true
          );
        } else if (!lab.solutionPouredToFlask && lab.crystalsDumpedToBeaker) {
          setLab((prev) => ({
            ...prev,
            solutionPouredToFlask: true,
            stockWaterMl: Math.max(20, prev.beakerWaterMl),
            beakerWaterMl: 0,
            funnelInFlask: true,
          }));
          labAudio.playSuccess();
        } else if (lab.solutionPouredToFlask && lab.beakerWaterMl >= 8 && lab.rinseCount < 2) {
          setLab((prev) => ({
            ...prev,
            rinseCount: prev.rinseCount + 1,
            stockWaterMl: prev.stockWaterMl + prev.beakerWaterMl,
            beakerWaterMl: 0,
          }));
          labAudio.playSuccess();
        }
      }
    } else if (tool === 'stopper' && lab.scene === 'scene3') {
      const flaskNeckX = layout.flask250S3.x + 60 * layout.flask250S3.scale;
      const flaskNeckY = layout.flask250S3.y + 18 * layout.flask250S3.scale;
      if (Math.hypot(pt.x - flaskNeckX, pt.y - flaskNeckY) < 88) {
        if (
          lab.mode === 'guided' &&
          (Math.abs(lab.stockWaterMl - TARGET_STOCK_VOLUME_ML) > 0.4 ||
            Math.abs(lab.stockEyeAngleDeg) > 3)
        ) {
          showToast(
            'warning',
            'اضبط زاوية العين على 0° وأكمل بالقطارة حتى علامة 250.0 mL قبل وضع السدادة.',
            'Align Eye-Level to 0° and level meniscus to 250.0 mL with the dropper before stoppering.',
            true
          );
        } else {
          setLab((prev) => ({
            ...prev,
            stockStoppered: true,
            stockLevelConfirmed: true,
            stockParallaxAtConfirmDeg: prev.stockEyeAngleDeg,
          }));
          labAudio.playSuccess();
        }
      }
    } else if (tool === 'stopper' && lab.scene === 'scene4') {
      const dilNeckX = layout.dilutedFlaskS4.x + 60 * layout.dilutedFlaskS4.scale;
      const dilNeckY = layout.dilutedFlaskS4.y + 20 * layout.dilutedFlaskS4.scale;
      if (Math.hypot(pt.x - dilNeckX, pt.y - dilNeckY) < 88) {
        if (
          lab.mode === 'guided' &&
          (Math.abs(lab.pipetteDispensedMl - TARGET_ALIQUOT_ML) > 0.4 ||
            Math.abs(lab.dilutedWaterMl - TARGET_DILUTED_VOLUME_ML) > 0.4 ||
            Math.abs(lab.dilutedEyeAngleDeg) > 3)
        ) {
          showToast(
            'warning',
            'أتمم سحب وتفريغ 20.00 mL ثم اضبط التقعّر عند 0° حتى علامة 100.0 mL قبل وضع السدادة.',
            'Drain 20.00 mL, align Eye-Level to 0°, and top up to 100.0 mL before stoppering.',
            true
          );
        } else {
          setLab((prev) => ({
            ...prev,
            dilutedStoppered: true,
            dilutedLevelConfirmed: true,
            dilutedParallaxAtConfirmDeg: prev.dilutedEyeAngleDeg,
          }));
          labAudio.playSuccess();
        }
      }
    } else if (tool === 'flask-invert') {
      const wasTap = invertMaxDispRef.current < 10 && !invertCyclesDoneRef.current;
      invertStartYRef.current = null;
      invertMaxDispRef.current = 0;
      invertCyclesDoneRef.current = false;
      if (wasTap && (lab.scene === 'scene3' || lab.scene === 'scene4')) {
        runFullInversionCycle(lab.scene);
      } else {
        const curTilt = invertTiltRef.current;
        const duration = Math.max(240, (Math.abs(curTilt) / 180) * 650);
        animateInvertAngle(curTilt, 0, duration);
      }
    }

    setActiveTool(null);
    setDragPos(null);
    lastStirPosRef.current = null;
  };

  /* ------------------------------------------------------------------------ */
  /* Completion Checks & Zero-Softlock Scene Auto-Transitions                 */
  /* ------------------------------------------------------------------------ */
  const scene1CanAdvance =
    mode === 'realistic'
      ? lab.boatOnPan && lab.crystalsAddedGrams >= 1.5
      : lab.boatOnPan &&
        lab.isTared &&
        !lab.shieldOpen &&
        Math.abs(lab.crystalsAddedGrams - TARGET_MASS_G) <= 0.08;

  const scene2CanAdvance =
    mode === 'realistic'
      ? lab.solutionPouredToFlask
      : lab.solutionPouredToFlask && lab.stirProgressPct >= 95 && lab.rinseCount >= 2;

  const scene3CanAdvance =
    mode === 'realistic'
      ? lab.stockWaterMl >= 235 && lab.stockStoppered
      : Math.abs(lab.stockWaterMl - TARGET_STOCK_VOLUME_ML) <= 0.4 &&
        Math.abs(lab.stockParallaxAtConfirmDeg) <= 3 &&
        lab.stockStoppered &&
        lab.stockInversions >= 10;

  const scene4ReadyToSubmit =
    mode === 'realistic'
      ? lab.pipetteDispensedMl >= 5 && lab.dilutedWaterMl >= 80
      : Math.abs(lab.pipetteDispensedMl - TARGET_ALIQUOT_ML) <= 0.4 &&
        Math.abs(lab.dilutedWaterMl - TARGET_DILUTED_VOLUME_ML) <= 0.4 &&
        Math.abs(lab.dilutedParallaxAtConfirmDeg) <= 3 &&
        lab.dilutedStoppered &&
        lab.dilutedInversions >= 10;

  const advanceToScene = useCallback(
    (target: ChemSceneId) => {
      labAudio.playClick();
      setActiveTool(null);
      setDragPos(null);
      setLab((prev) => {
        if (prev.scene === 'scene1' && target === 'scene2') {
          return {
            ...prev,
            scene: 'scene2',
            weighedConfirmed: true,
            closedShieldAtConfirm: !prev.shieldOpen,
          };
        }
        if (prev.scene === 'scene2' && target === 'scene3') {
          return {
            ...prev,
            scene: 'scene3',
            transferConfirmed: true,
          };
        }
        if (prev.scene === 'scene3' && target === 'scene4') {
          return {
            ...prev,
            scene: 'scene4',
            stockLevelConfirmed: true,
          };
        }
        return { ...prev, scene: target };
      });
    },
    []
  );

  // Clean zero-softlock auto-advance when Guided milestones are 100% done
  useEffect(() => {
    if (mode !== 'guided') return;
    if (
      lab.scene === 'scene1' &&
      scene1CanAdvance &&
      !hasScheduledAutoAdvanceRef.current['s1']
    ) {
      hasScheduledAutoAdvanceRef.current['s1'] = true;
      const t = window.setTimeout(() => advanceToScene('scene2'), 1100);
      return () => window.clearTimeout(t);
    }
    if (
      lab.scene === 'scene2' &&
      scene2CanAdvance &&
      !hasScheduledAutoAdvanceRef.current['s2']
    ) {
      hasScheduledAutoAdvanceRef.current['s2'] = true;
      const t = window.setTimeout(() => advanceToScene('scene3'), 1100);
      return () => window.clearTimeout(t);
    }
    if (
      lab.scene === 'scene3' &&
      scene3CanAdvance &&
      !hasScheduledAutoAdvanceRef.current['s3']
    ) {
      hasScheduledAutoAdvanceRef.current['s3'] = true;
      const t = window.setTimeout(() => advanceToScene('scene4'), 1100);
      return () => window.clearTimeout(t);
    }
  }, [
    mode,
    lab.scene,
    scene1CanAdvance,
    scene2CanAdvance,
    scene3CanAdvance,
    advanceToScene,
  ]);

  const handleSubmitFinal = () => {
    labAudio.playClick();
    setLab((prev) => ({
      ...prev,
      submitted: true,
      dilutedLevelConfirmed: true,
    }));
    const finalEval = evaluateChemDilutionLab({
      ...lab,
      submitted: true,
      dilutedLevelConfirmed: true,
    });
    if (!hasCompletedReportedRef.current) {
      hasCompletedReportedRef.current = true;
      onCompleted(finalEval.score, finalEval.passed);
    }
    void narrateCue(
      (finalEval.passed
        ? 'verdict_standard_solution_pass'
        : 'verdict_standard_solution_fail') as VoiceCueId,
      lang
    );
  };

  /* ------------------------------------------------------------------------ */
  /* Dynamic Step Banner Guidance                                             */
  /* ------------------------------------------------------------------------ */
  const bannerText = useMemo<{ ar: string; en: string }>(() => {
    if (labMode === 'exam') {
      if (lab.scene === 'scene1') {
        return {
          ar: 'المرحلة 1 (امتحان): احسب وزن CuSO₄·5H₂O لـ 250 mL بتركيز 0.1000 M وزنه بدقة في الميزان التحليلي.',
          en: 'Scene 1 (Exam): Calculate & weigh the required CuSO₄·5H₂O mass for 250.0 mL of 0.1000 M stock.',
        };
      }
      if (lab.scene === 'scene2') {
        return {
          ar: 'المرحلة 2 (امتحان): أذب البلورات تماماً ثم انقل المحلول كميّاً إلى الدورق الحجمي 250 mL.',
          en: 'Scene 2 (Exam): Dissolve crystals completely and quantitatively transfer to the 250 mL flask.',
        };
      }
      if (lab.scene === 'scene3') {
        return {
          ar: 'المرحلة 3 (امتحان): أكمل الحجم حتى علامة 250 mL بالقطارة، وأغلق الدورق للمجانسة.',
          en: 'Scene 3 (Exam): Level meniscus to the 250.0 mL mark, stopper, and homogenize stock.',
        };
      }
      return {
        ar: 'المرحلة 4 (امتحان): طبّق C₁V₁ = C₂V₂ لتحضير 100 mL بتركيز 0.0200 M ثم سلّم النتيجة.',
        en: 'Scene 4 (Exam): Apply C₁V₁ = C₂V₂ to prepare 100.0 mL of 0.0200 M dilution, then submit.',
      };
    }

    // Guided contextual prompt
    if (lab.scene === 'scene1') {
      if (!lab.shieldOpen && !lab.boatOnPan) {
        return {
          ar: 'افتح باب حاجز الهواء الزجاجي',
          en: 'Open glass draft shield door',
        };
      }
      if (lab.shieldOpen && !lab.boatOnPan) {
        return {
          ar: 'اسحب قارب الوزن إلى كفة الميزان',
          en: 'Drag weighing boat onto pan',
        };
      }
      if (!lab.isTared) {
        return {
          ar: 'اضغط زر TARE لتصفير القارب',
          en: 'Tap TARE to zero boat',
        };
      }
      if (Math.abs(lab.crystalsAddedGrams - TARGET_MASS_G) > 0.08) {
        return {
          ar: 'اسحب الملعقة لوزن 6.2420 g CuSO₄·5H₂O',
          en: 'Scoop 6.2420 g CuSO₄·5H₂O onto boat',
        };
      }
      if (lab.shieldOpen) {
        return {
          ar: 'أغلق حاجز الهواء لتثبيت القراءة',
          en: 'Close draft shield to stabilize',
        };
      }
      return {
        ar: '✓ الوزن مستقر! انتقل للإذابة',
        en: '✓ Weight locked! Go to Dissolve',
      };
    }

    if (lab.scene === 'scene2') {
      if (!lab.crystalsDumpedToBeaker) {
        return {
          ar: 'اسحب قارب البلورات إلى البيكر',
          en: 'Drag crystal boat into beaker',
        };
      }
      if (lab.beakerWaterMl < 50 && !lab.solutionPouredToFlask) {
        return {
          ar: 'اسحب قارورة الماء فوق البيكر',
          en: 'Pour ~80 mL water into beaker',
        };
      }
      if (lab.stirProgressPct < 95 && !lab.solutionPouredToFlask) {
        return {
          ar: 'حرّك القضيب الزجاجي داخل البيكر',
          en: 'Swirl glass rod inside beaker',
        };
      }
      if (!lab.funnelInFlask) {
        return {
          ar: 'اسحب القمع إلى عنق الدورق',
          en: 'Place funnel on flask neck',
        };
      }
      if (!lab.solutionPouredToFlask) {
        return {
          ar: 'اسكب البيكر عبر القمع للدورق',
          en: 'Pour beaker through funnel',
        };
      }
      if (lab.rinseCount < 2) {
        return lab.beakerWaterMl < 8
          ? {
              ar: `أضف ماء شطف للبيكر (${lab.rinseCount}/2)`,
              en: `Add rinse water to beaker (${lab.rinseCount}/2)`,
            }
          : {
              ar: `اسكب ماء الشطف للدورق (${lab.rinseCount + 1}/2)`,
              en: `Pour rinse water to flask (${lab.rinseCount + 1}/2)`,
            };
      }
      return {
        ar: '✓ اكتمل الشطف! انتقل للتقعّر',
        en: '✓ Rinse done! Go to Meniscus',
      };
    }

    if (lab.scene === 'scene3') {
      if (lab.stockWaterMl < 238) {
        return {
          ar: 'اسحب قارورة الغسل لعنق الدورق',
          en: 'Fill flask with wash bottle',
        };
      }
      if (!lab.stockStoppered) {
        return {
          ar: 'أكمل بالقطارة إلى 250 mL ثم سدّ',
          en: 'Top to 250 mL, then stopper',
        };
      }
      if (lab.stockInversions < 10) {
        return {
          ar: `اقلب الدورق للمجانسة (${lab.stockInversions}/10)`,
          en: `Invert flask to mix (${lab.stockInversions}/10)`,
        };
      }
      return {
        ar: '✓ المحلول الأم جاهز للتخفيف!',
        en: '✓ Stock ready for dilution!',
      };
    }

    // Scene 4
    if (lab.pipetteDispensedMl < TARGET_ALIQUOT_ML - 0.4 || lab.pipetteDrawnMl > 0.05) {
      return {
        ar: 'اسحب 20 mL بالماصة وانقلها للدورق',
        en: 'Pipette 20 mL to 100 mL flask',
      };
    }
    if (lab.dilutedWaterMl < 90 && !lab.dilutedStoppered) {
      return {
        ar: 'املأ الدورق 100 mL بالماء المقطر',
        en: 'Fill 100 mL flask with water',
      };
    }
    if (!lab.dilutedStoppered) {
      return {
        ar: 'أتمم بالقطارة إلى 100 mL ثم سدّ',
        en: 'Top to 100 mL, then stopper',
      };
    }
    if (lab.dilutedInversions < 10) {
      return {
        ar: `اقلب الدورق 100 mL (${lab.dilutedInversions}/10)`,
        en: `Invert 100 mL flask (${lab.dilutedInversions}/10)`,
      };
    }
    return {
      ar: '✓ اعتمد التقرير النهائي للمحلول',
      en: '✓ Submit final QC report',
    };
  }, [lab, labMode]);

  const ghostCue = useMemo<{
    stepKey: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    targetLabel: string;
  } | null>(() => {
    if (labMode !== 'training' || lab.submitted) return null;
    const pourLbl = isAr ? 'اسكب هنا' : 'Pour here';
    const dropLbl = isAr ? 'أفلت هنا' : 'Drop here';
    const tapLbl = isAr ? 'انقر هنا' : 'Tap here';
    const swirlLbl = isAr ? 'حرّك دائرياً' : 'Swirl';

    if (lab.scene === 'scene1') {
      const shieldPt = { x: layout.balance.x + 110 * layout.balance.scale, y: layout.balance.y + 84 * layout.balance.scale };
      const panPt = { x: layout.balance.panCx, y: layout.balance.panCy };
      if (!lab.shieldOpen && !lab.boatOnPan) {
        return { stepKey: 's1-open-shield', from: shieldPt, to: { x: shieldPt.x, y: shieldPt.y - 34 }, actionType: 'tap', targetLabel: tapLbl };
      }
      if (lab.shieldOpen && !lab.boatOnPan) {
        return { stepKey: 's1-boat-pan', from: { x: layout.boatRest.x + 30, y: layout.boatRest.y + 12 }, to: panPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!lab.isTared) {
        const tarePt = { x: layout.balance.x + 168 * layout.balance.scale, y: layout.balance.y + 150 * layout.balance.scale };
        return { stepKey: 's1-tare', from: tarePt, to: tarePt, actionType: 'tap', targetLabel: 'TARE' };
      }
      if (Math.abs(lab.crystalsAddedGrams - TARGET_MASS_G) > 0.08) {
        return spatulaLoaded
          ? { stepKey: 's1-spatula-pan', from: { x: layout.jar.x + 36, y: layout.jar.y + 38 }, to: panPt, actionType: 'drag', targetLabel: pourLbl }
          : { stepKey: 's1-spatula-jar', from: { x: layout.spatulaRest.x + 22, y: layout.spatulaRest.y + 14 }, to: { x: layout.jar.x + 36, y: layout.jar.y + 38 }, actionType: 'drag', targetLabel: isAr ? 'اغمس هنا' : 'Scoop' };
      }
      if (lab.shieldOpen) {
        return { stepKey: 's1-close-shield', from: shieldPt, to: shieldPt, actionType: 'tap', targetLabel: isAr ? 'أغلق الباب' : 'Close' };
      }
      return null;
    }

    if (lab.scene === 'scene2') {
      const beakerMouth = { x: layout.beaker.x + 48, y: layout.beaker.y + 8 };
      const flaskNeck = { x: layout.flask250.x + 60 * layout.flask250.scale, y: layout.flask250.y + 18 * layout.flask250.scale };
      if (!lab.crystalsDumpedToBeaker) {
        return { stepKey: 's2-boat-beaker', from: { x: layout.boatRest.x + 30, y: layout.boatRest.y + 10 }, to: beakerMouth, actionType: 'drag', targetLabel: pourLbl };
      }
      if (lab.beakerWaterMl < 50 && !lab.solutionPouredToFlask) {
        return { stepKey: 's2-wash-beaker', from: { x: layout.washBottleS2.x + 30, y: layout.washBottleS2.y + 30 }, to: beakerMouth, actionType: 'drag', targetLabel: pourLbl };
      }
      if (lab.stirProgressPct < 95 && !lab.solutionPouredToFlask) {
        return { stepKey: 's2-stir', from: { x: layout.rodRest.x + 18, y: layout.rodRest.y + 10 }, to: { x: beakerMouth.x, y: beakerMouth.y + 42 }, actionType: 'drag', targetLabel: swirlLbl };
      }
      if (!lab.funnelInFlask) {
        return { stepKey: 's2-funnel', from: { x: layout.funnelRest.x + 26, y: layout.funnelRest.y + 18 }, to: flaskNeck, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!lab.solutionPouredToFlask) {
        return { stepKey: 's2-pour-flask', from: { x: layout.beaker.x + 48, y: layout.beaker.y + 48 }, to: flaskNeck, actionType: 'drag', targetLabel: pourLbl };
      }
      if (lab.rinseCount < 2) {
        return lab.beakerWaterMl < 8
          ? { stepKey: `s2-rinse-fill-${lab.rinseCount}`, from: { x: layout.washBottleS2.x + 30, y: layout.washBottleS2.y + 30 }, to: beakerMouth, actionType: 'drag', targetLabel: pourLbl }
          : { stepKey: `s2-rinse-pour-${lab.rinseCount}`, from: { x: layout.beaker.x + 48, y: layout.beaker.y + 48 }, to: flaskNeck, actionType: 'drag', targetLabel: pourLbl };
      }
      return null;
    }

    if (lab.scene === 'scene3') {
      const flaskNeck = { x: layout.flask250S3.x + 60 * layout.flask250S3.scale, y: layout.flask250S3.y + 18 * layout.flask250S3.scale };
      if (lab.stockWaterMl < 238) {
        return { stepKey: 's3-wash', from: { x: layout.washBottleS3.x + 30, y: layout.washBottleS3.y + 30 }, to: flaskNeck, actionType: 'drag', targetLabel: pourLbl };
      }
      if (!lab.stockStoppered && Math.abs(lab.stockWaterMl - TARGET_STOCK_VOLUME_ML) > 0.4) {
        return { stepKey: 's3-dropper', from: { x: layout.dropperRest.x + 18, y: layout.dropperRest.y + 18 }, to: flaskNeck, actionType: 'drag', targetLabel: isAr ? 'قطّر هنا' : 'Drip here' };
      }
      if (!lab.stockStoppered) {
        return { stepKey: 's3-stopper', from: { x: layout.stopperRest.x + 18, y: layout.stopperRest.y + 14 }, to: flaskNeck, actionType: 'drag', targetLabel: dropLbl };
      }
      if (lab.stockInversions < 10) {
        const bodyPt = { x: layout.flask250S3.x + 60 * layout.flask250S3.scale, y: layout.flask250S3.y + 110 * layout.flask250S3.scale };
        return { stepKey: 's3-invert', from: bodyPt, to: bodyPt, actionType: 'swirl', targetLabel: isAr ? 'اقلب للمزج' : 'Invert' };
      }
      return null;
    }

    // Scene 4
    const stockNeck = { x: layout.stockFlaskS4.x + 60 * layout.stockFlaskS4.scale, y: layout.stockFlaskS4.y + 20 * layout.stockFlaskS4.scale };
    const dilNeck = { x: layout.dilutedFlaskS4.x + 60 * layout.dilutedFlaskS4.scale, y: layout.dilutedFlaskS4.y + 20 * layout.dilutedFlaskS4.scale };
    if (lab.pipetteDispensedMl < TARGET_ALIQUOT_ML - 0.4 || lab.pipetteDrawnMl > 0.05) {
      return lab.pipetteDrawnMl > 0.05
        ? { stepKey: 's4-pip-drain', from: stockNeck, to: dilNeck, actionType: 'drag', targetLabel: pourLbl }
        : { stepKey: 's4-pip-draw', from: { x: layout.pipetteRest.x + 30, y: layout.pipetteRest.y + 14 }, to: stockNeck, actionType: 'drag', targetLabel: isAr ? 'اسحب هنا' : 'Draw here' };
    }
    if (lab.dilutedWaterMl < 90 && !lab.dilutedStoppered) {
      return { stepKey: 's4-wash', from: { x: layout.washBottleS4.x + 28, y: layout.washBottleS4.y + 28 }, to: dilNeck, actionType: 'drag', targetLabel: pourLbl };
    }
    if (!lab.dilutedStoppered && Math.abs(lab.dilutedWaterMl - TARGET_DILUTED_VOLUME_ML) > 0.4) {
      return { stepKey: 's4-dropper', from: { x: layout.dropperRestS4.x + 18, y: layout.dropperRestS4.y + 18 }, to: dilNeck, actionType: 'drag', targetLabel: isAr ? 'قطّر هنا' : 'Drip here' };
    }
    if (!lab.dilutedStoppered) {
      return { stepKey: 's4-stopper', from: { x: layout.stopperRestS4.x + 18, y: layout.stopperRestS4.y + 14 }, to: dilNeck, actionType: 'drag', targetLabel: dropLbl };
    }
    if (lab.dilutedInversions < 10) {
      const bodyPt = { x: layout.dilutedFlaskS4.x + 60 * layout.dilutedFlaskS4.scale, y: layout.dilutedFlaskS4.y + 110 * layout.dilutedFlaskS4.scale };
      return { stepKey: 's4-invert', from: bodyPt, to: bodyPt, actionType: 'swirl', targetLabel: isAr ? 'اقلب للمزج' : 'Invert' };
    }
    return null;
  }, [labMode, lab, layout, isAr, spatulaLoaded]);

  /* ------------------------------------------------------------------------ */
  /* Live Liquid Color Calculation for Flasks & Beaker                        */
  /* ------------------------------------------------------------------------ */
  const stockColorMolarity =
    lab.crystalsAddedGrams > 0 && lab.stockWaterMl > 0
      ? Math.min(
          0.14,
          (lab.crystalsAddedGrams / CUSO4_5H2O_MOLAR_MASS) /
            (Math.max(50, lab.stockWaterMl) / 1000)
        )
      : 0;

  const beakerColor = computeCuSO4Color(
    lab.beakerWaterMl > 0 && (lab.crystalsDumpedToBeaker || lab.solutionPouredToFlask)
      ? lab.solutionPouredToFlask
        ? 0.025
        : 0.12 * (Math.max(15, lab.stirProgressPct) / 100)
      : 0
  );

  const dilutedDisplayMolarity =
    lab.dilutedWaterMl > 0 && lab.pipetteDispensedMl > 0
      ? (TARGET_STOCK_MOLARITY * (lab.pipetteDispensedMl / 1000)) /
        (Math.max(20, lab.dilutedWaterMl) / 1000)
      : 0;

  const massInputValid = isParsedNumericNear(lab.massInputStr, TARGET_MASS_G, 0.05);
  const aliquotInputValid = isParsedNumericNear(
    lab.aliquotInputStr,
    TARGET_ALIQUOT_ML,
    0.25
  );

  const calcContextValues = useMemo(
    () => [
      { label: 'C₁', value: TARGET_STOCK_MOLARITY.toFixed(4) },
      { label: 'V₁(L)', value: (TARGET_STOCK_VOLUME_ML / 1000).toFixed(3) },
      { label: 'M', value: CUSO4_5H2O_MOLAR_MASS.toFixed(2) },
      { label: 'C₂', value: TARGET_DILUTED_MOLARITY.toFixed(4) },
      { label: 'V₂(mL)', value: TARGET_DILUTED_VOLUME_ML.toFixed(1) },
      ...(lab.crystalsAddedGrams > 0
        ? [{ label: 'm_bal', value: lab.crystalsAddedGrams.toFixed(4) }]
        : []),
    ],
    [lab.crystalsAddedGrams]
  );

  useEffect(() => {
    diagCtx?.setCalculatorContextValues(calcContextValues);
  }, [diagCtx, calcContextValues]);

  const completedStepsCount = [
    scene1CanAdvance,
    scene2CanAdvance,
    scene3CanAdvance,
    lab.submitted,
  ].filter(Boolean).length;

  const isZeroScrollBench = !lab.submitted;

  const liveMetricPill = (() => {
    if (lab.scene === 'scene1') {
      return `${balanceDisplay.formatted} g`;
    }
    if (lab.scene === 'scene2') {
      if (lab.solutionPouredToFlask) return `R:${lab.rinseCount}/2`;
      if (lab.crystalsDumpedToBeaker) return `${Math.round(lab.stirProgressPct)}% • ${Math.round(lab.beakerWaterMl)}mL`;
      return `${Math.round(lab.beakerWaterMl)} mL`;
    }
    if (lab.scene === 'scene3') {
      if (lab.stockStoppered) {
        return isAr ? (
          <>
            قلب <ChemText className="font-lab-mono">{`${lab.stockInversions}/10`}</ChemText>
          </>
        ) : (
          `Inv ${lab.stockInversions}/10`
        );
      }
      return `${lab.stockWaterMl.toFixed(1)}/250 mL`;
    }
    if (lab.dilutedStoppered) {
      return isAr ? (
        <>
          قلب <ChemText className="font-lab-mono">{`${lab.dilutedInversions}/10`}</ChemText>
        </>
      ) : (
        `Inv ${lab.dilutedInversions}/10`
      );
    }
    return `${lab.dilutedWaterMl.toFixed(1)}/100 mL`;
  })();

  const bannerNode = renderChemBidi(bannerText[lang], isAr, 'whitespace-nowrap font-lab-mono');

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="standard-solution-dilution-lab"
      data-lab-mode={labMode}
      className={
        isZeroScrollBench
          ? 'h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 select-none safe-area-lab lab-safe-scroll-landscape'
          : 'min-h-screen flex flex-col bg-slate-50 text-slate-900 safe-area-lab'
      }
    >
      {/* Compact Sticky Studio Header + Scene Tabs + Pinned Instruction Bar */}
      <header className="shrink-0 sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 h-11 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label={isAr ? 'العودة إلى المكتبة' : 'Back to library'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              {isRtl ? (
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isAr ? 'المكتبة' : 'Library'}</span>
            </button>

            <div className="flex items-center gap-1 min-w-0">
              <FlaskConical className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600 shrink-0" aria-hidden="true" />
              <h1 className="text-[11.5px] sm:text-sm font-extrabold text-slate-900 whitespace-nowrap">
                <span className="sm:hidden">{isAr ? 'المحاليل' : 'Solutions'}</span>
                <span className="hidden sm:inline">{isAr ? 'المحاليل القياسية والتخفيف' : 'Standard Solutions'}</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LabModeToggle
              labMode={labMode}
              onLabModeChange={handleLabModeChange}
              compact
              testIdPrefix="chem-mode-toggle"
            />

            <button
              type="button"
              data-testid="chem-labpad-trigger"
              onClick={() => {
                labAudio.playClick();
                setLabPadOpen(true);
              }}
              aria-label={isAr ? 'فتح دليل LabPad' : 'Open LabPad guide'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">LabPad</span>
            </button>

            <button
              type="button"
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              aria-label={isAr ? 'تبديل اللغة إلى الإنجليزية' : 'Switch language to Arabic'}
              className="h-7 sm:h-8 px-1.5 sm:px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer shrink-0"
            >
              {isAr ? 'EN' : 'AR'}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={
                muted
                  ? isAr
                    ? 'إلغاء كتم الصوت'
                    : 'Unmute audio'
                  : isAr
                    ? 'كتم الصوت'
                    : 'Mute audio'
              }
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {onRequestTour && (
              <button
                type="button"
                onClick={onRequestTour}
                aria-label={isAr ? 'جولة إرشادية سريعة' : 'Quick guided tour'}
                className="hidden sm:inline-flex w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 items-center justify-center cursor-pointer shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              data-testid="chem-reset-btn"
              onClick={handleReset}
              aria-label={isAr ? 'إعادة ضبط المختبر' : 'Reset laboratory'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Compact 4-Scene Step Tabs + Formula Overlay Trigger */}
        <div className="max-w-7xl mx-auto px-2 sm:px-4 pb-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            {SCENE_TABS.map((tab) => {
              const active = lab.scene === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`chem-scene-tab-${tab.id}`}
                  onClick={() => advanceToScene(tab.id)}
                  className={`h-7 px-1.5 sm:px-2.5 rounded-lg text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full text-[9px] font-black inline-flex items-center justify-center ${
                      active ? 'bg-sky-400 text-slate-950' : 'bg-white text-slate-700'
                    }`}
                  >
                    {tab.num}
                  </span>
                  <span>{tab.title[lang]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {lab.scene === 'scene1' && !lab.submitted && (
              <button
                type="button"
                data-testid="chem-formula-drawer-btn"
                onClick={() => {
                  labAudio.playClick();
                  setFormulaOpen((v) => !v);
                }}
                aria-label={isAr ? 'فتح حاسبة الحسابات المولية' : 'Open stoichiometry calculator'}
                className={`h-7 px-1.5 sm:px-2 rounded-lg border text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                  formulaOpen
                    ? 'border-sky-500 bg-sky-600 text-white'
                    : 'border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800'
                }`}
              >
                <Calculator className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{isAr ? 'الحاسبة' : 'Formula'}</span>
              </button>
            )}
            <span
              dir="ltr"
              className="font-lab-mono text-[10px] font-extrabold text-slate-600 px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 shrink-0"
            >
              {completedStepsCount}/4
            </span>
          </div>
        </div>

        {/* Permanently Pinned Current-Step Instruction Bar */}
        <PinnedStepBanner
          mode={labMode}
          isAr={isAr}
          testId="chem-guidance-banner"
          showMeTestId="chem-show-me-btn"
          tone={
            (lab.scene === 'scene1' && scene1CanAdvance) ||
            (lab.scene === 'scene2' && scene2CanAdvance) ||
            (lab.scene === 'scene3' && scene3CanAdvance)
              ? 'emerald'
              : 'sky'
          }
          instruction={bannerNode}
          onShowMe={ghostCue ? handleShowMe : undefined}
          rightSlot={
            <>
              {!lab.submitted && (
                <span
                  dir={
                    isAr &&
                    ((lab.scene === 'scene3' && lab.stockStoppered) ||
                      (lab.scene === 'scene4' && lab.dilutedStoppered))
                      ? 'rtl'
                      : 'ltr'
                  }
                  data-testid="chem-live-metric-pill"
                  className="px-1.5 py-0.5 rounded-md border border-slate-300 bg-white font-lab-mono text-[10px] font-extrabold text-slate-800 whitespace-nowrap"
                >
                  {liveMetricPill}
                </span>
              )}

              {lab.scene === 'scene1' && scene1CanAdvance && (
                <button
                  type="button"
                  data-testid="chem-advance-scene2-btn"
                  onClick={() => advanceToScene('scene2')}
                  className="h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              )}
              {lab.scene === 'scene2' && scene2CanAdvance && (
                <button
                  type="button"
                  data-testid="chem-advance-scene3-btn"
                  onClick={() => advanceToScene('scene3')}
                  className="h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              )}
              {lab.scene === 'scene3' && scene3CanAdvance && (
                <button
                  type="button"
                  data-testid="chem-advance-scene4-btn"
                  onClick={() => advanceToScene('scene4')}
                  className="h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              )}
            </>
          }
        />
      </header>

      {/* Floating Compact Toast (never pushes SVG height!) */}
      {toast && (
        <div
          role="status"
          data-testid="chem-toast-banner"
          className={`fixed bottom-3 inset-x-3 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:max-w-md z-40 rounded-xl border px-3 py-2 text-[11.5px] font-extrabold shadow-lg text-center pointer-events-none ${
            toast.tone === 'warning'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : toast.tone === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-sky-300 bg-sky-50 text-sky-950'
          }`}
        >
          <span>{renderChemBidi(resolveBilingualToast(toast, lang), isAr, 'font-lab-mono')}</span>
        </div>
      )}

      {/* Scene 1 Stoichiometric Calculator Overlay Drawer */}
      {lab.scene === 'scene1' && formulaOpen && !lab.submitted && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setFormulaOpen(false)}
        >
          <section
            data-testid="chem-formula-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900">
                <Calculator className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                <span>
                  {isAr
                    ? 'حاسبة الحسابات المولية'
                    : 'Stoichiometry Calculator'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFormulaOpen(false)}
                aria-label={isAr ? 'إغلاق الحاسبة' : 'Close calculator'}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] font-bold text-slate-600">
              {isAr ? (
                <>
                  تحضير <ChemText className="whitespace-nowrap font-lab-mono">250.0 mL</ChemText> من <ChemText className="whitespace-nowrap font-lab-mono">CuSO₄·5H₂O</ChemText> بتركيز{' '}
                  <ChemText className="whitespace-nowrap font-lab-mono">0.1000 M</ChemText>
                </>
              ) : (
                'Prepare 250.0 mL of 0.1000 M CuSO₄·5H₂O primary standard.'
              )}
            </p>
            <InlineCalcCoach
              mode={labMode}
              lang={lang}
              testId="chem-scene1-calc-coach"
              title={{
                ar: 'حساب كتلة المذاب المطلوبة',
                en: 'Required Solute Mass',
              }}
              formula="m = C × V × M"
              defaultExpanded
              steps={[
                {
                  label: { ar: 'حوّل الحجم من mL إلى L', en: 'Convert mL → L' },
                  expression: `${TARGET_STOCK_VOLUME_ML.toFixed(1)} mL ÷ 1000 = ${(TARGET_STOCK_VOLUME_ML / 1000).toFixed(3)} L`,
                },
                {
                  label: { ar: 'اضرب التركيز × الحجم × الكتلة المولية', en: 'Multiply C × V × M' },
                  expression: `${TARGET_STOCK_MOLARITY.toFixed(4)} × ${(TARGET_STOCK_VOLUME_ML / 1000).toFixed(3)} × ${CUSO4_5H2O_MOLAR_MASS.toFixed(2)}`,
                },
                {
                  label: { ar: 'تأكد من الوحدة (g)', en: 'Verify unit (g)' },
                  expression: `m ≈ ${TARGET_MASS_G.toFixed(4)} g`,
                },
              ]}
              contextValues={[
                { label: 'C', value: TARGET_STOCK_MOLARITY.toFixed(4) },
                { label: 'V(L)', value: (TARGET_STOCK_VOLUME_ML / 1000).toFixed(3) },
                { label: 'M', value: CUSO4_5H2O_MOLAR_MASS.toFixed(2) },
              ]}
              onOpenCalculator={(vals, targetLabel) =>
                diagCtx?.openCalculator({
                  contextValues: vals,
                  applyTargetLabel: targetLabel,
                  onApplyResult: (formatted) =>
                    setLab((prev) => ({ ...prev, massInputStr: formatted })),
                })
              }
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                data-testid="chem-mass-calc-input"
                value={lab.massInputStr}
                onChange={(e) =>
                  setLab((prev) => ({ ...prev, massInputStr: e.target.value }))
                }
                placeholder="e.g. 6.2420"
                className="flex-1 h-9 px-3 rounded-lg border border-slate-300 font-lab-mono text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                data-testid="chem-mass-calc-btn"
                aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                title={isAr ? 'آلة حاسبة' : 'Calculator'}
                onClick={() =>
                  diagCtx?.openCalculator({
                    contextValues: calcContextValues,
                    applyTargetLabel: { ar: 'الكتلة m', en: 'Mass m' },
                    onApplyResult: (formatted) =>
                      setLab((prev) => ({ ...prev, massInputStr: formatted })),
                  })
                }
                className="w-9 h-9 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Calculator className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="chem-verify-mass-btn"
                onClick={() => {
                  labAudio.playClick();
                  setLab((prev) => ({ ...prev, formulaVerified: true }));
                  if (massInputValid) {
                    showToast(
                      'success',
                      'حساب صحيح! الكتلة القياسية هي 6.2420 g.',
                      'Correct stoichiometry! Target solute mass is 6.2420 g.'
                    );
                    setFormulaOpen(false);
                  } else {
                    showToast(
                      'warning',
                      'تأكد من تحويل 250 mL إلى 0.250 L والضرب في 249.68 g/mol.',
                      'Check your units: convert 250 mL to 0.250 L × 0.1000 × 249.68.',
                      true
                    );
                  }
                }}
                className="h-9 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {isAr ? 'تحقق' : 'Check'}
              </button>
            </div>
            {mode === 'guided' && lab.formulaVerified && massInputValid && (
              <div className="text-emerald-700 text-xs font-extrabold inline-flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <ChemText className="whitespace-nowrap font-lab-mono">6.2420 g</ChemText>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Main Content Container */}
      <main
        className={
          isZeroScrollBench
            ? 'flex-1 min-h-0 w-full flex flex-col items-center justify-center p-1.5 sm:p-2.5 overflow-hidden'
            : 'flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-3 space-y-3'
        }
      >
        {/* Scene 4 Compact Single-Row Pipette & V₁ Bar + InlineCalcCoach */}
        {lab.scene === 'scene4' && !lab.submitted && (
          <section className="shrink-0 w-full max-w-4xl mb-1 space-y-1">
            <InlineCalcCoach
              mode={labMode}
              lang={lang}
              testId="chem-scene4-calc-coach"
              title={{
                ar: 'قانون التخفيف (V₁)',
                en: 'Dilution Law (V₁)',
              }}
              formula="C₁V₁ = C₂V₂"
              defaultExpanded={false}
              steps={[
                {
                  label: { ar: 'أعد ترتيب المعادلة لحساب V₁', en: 'Solve for V₁' },
                  expression: 'V₁ = (C₂ × V₂) / C₁',
                },
                {
                  label: { ar: 'عوّض القيم الفعلية', en: 'Substitute values' },
                  expression: `(${TARGET_DILUTED_MOLARITY.toFixed(4)} × ${TARGET_DILUTED_VOLUME_ML.toFixed(1)}) / ${TARGET_STOCK_MOLARITY.toFixed(4)}`,
                },
                {
                  label: { ar: 'تأكد من الوحدة (mL)', en: 'Check unit (mL)' },
                  expression: `V₁ = ${TARGET_ALIQUOT_ML.toFixed(2)} mL`,
                },
              ]}
              contextValues={[
                { label: 'C₁', value: TARGET_STOCK_MOLARITY.toFixed(4) },
                { label: 'C₂', value: TARGET_DILUTED_MOLARITY.toFixed(4) },
                { label: 'V₂', value: TARGET_DILUTED_VOLUME_ML.toFixed(1) },
              ]}
              onOpenCalculator={(vals, targetLabel) =>
                diagCtx?.openCalculator({
                  contextValues: vals,
                  applyTargetLabel: targetLabel,
                  onApplyResult: (formatted) =>
                    setLab((prev) => ({ ...prev, aliquotInputStr: formatted })),
                })
              }
            />
            <div className="rounded-xl border border-slate-200 bg-white px-2 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 text-[11px]">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="chem-aliquot-calc-btn"
                aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                title={isAr ? 'آلة حاسبة' : 'Calculator'}
                onClick={() =>
                  diagCtx?.openCalculator({
                    contextValues: calcContextValues,
                    applyTargetLabel: { ar: 'الحجم V₁', en: 'Aliquot V₁' },
                    onApplyResult: (formatted) =>
                      setLab((prev) => ({ ...prev, aliquotInputStr: formatted })),
                  })
                }
                className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-sky-700 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span
                dir="ltr"
                className="hidden sm:inline font-lab-mono font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-1.5 py-0.5 whitespace-nowrap"
              >
                C₁V₁ = C₂V₂
              </span>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                data-testid="chem-aliquot-calc-input"
                value={lab.aliquotInputStr}
                onChange={(e) =>
                  setLab((prev) => ({ ...prev, aliquotInputStr: e.target.value }))
                }
                placeholder="V₁ mL"
                className="w-16 sm:w-20 h-7 px-1.5 rounded-lg border border-slate-300 font-lab-mono text-[11px] font-extrabold focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              {mode === 'guided' && aliquotInputValid && (
                <span dir="ltr" className="text-emerald-700 font-extrabold text-[10px] whitespace-nowrap">
                  20 mL ✓
                </span>
              )}
            </div>

            {/* Class-A Volumetric Pipette Rack Selector */}
            <div className="flex items-center gap-1 shrink-0">
              <span className="font-extrabold text-slate-600 hidden sm:inline">
                {isAr ? 'الماصة:' : 'Pipette:'}
              </span>
              {([10, 20, 25] as VolumetricPipetteSizeMl[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  data-testid={`chem-pipette-size-${sz}`}
                  onClick={() => {
                    labAudio.playClick();
                    if (mode === 'guided' && sz !== 20) {
                      showToast(
                        'warning',
                        'تذكير: نحتاج سحب 20.00 mL لتحضير تركيز 0.0200 M.',
                        'Hint: Use the 20 mL Class-A pipette to deliver 20.00 mL.',
                        true
                      );
                    }
                    setLab((prev) => ({
                      ...prev,
                      selectedPipetteMl: sz,
                      pipetteDrawnMl: 0,
                    }));
                  }}
                  dir="ltr"
                  className={`h-7 px-2 rounded-lg font-lab-mono text-[10.5px] font-extrabold border cursor-pointer whitespace-nowrap ${
                    lab.selectedPipetteMl === sz
                      ? 'bg-sky-600 text-white border-sky-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sz} mL
                </button>
              ))}
            </div>
            </div>
          </section>
        )}

        {/* Interactive First-Person SVG Workbench (Hidden after Scene 4 Final Submit) */}
        {!lab.submitted && (
          <section
            className={
              isZeroScrollBench
                ? 'w-full h-full min-h-0 flex flex-col items-center justify-center'
                : 'rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden'
            }
          >
            <div
              className={
                isZeroScrollBench
                  ? 'w-full flex-1 min-h-0 max-w-4xl rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs overflow-hidden flex items-center justify-center'
                  : 'relative bg-[#F8FAFC]'
              }
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${vb.width} ${vb.height}`}
                preserveAspectRatio="xMidYMid meet"
                className={
                  isZeroScrollBench
                    ? 'w-full h-full touch-none select-none block'
                    : 'w-full max-h-[520px] touch-none select-none block mx-auto'
                }
                style={{ touchAction: 'none', userSelect: 'none' }}
                data-testid="chem-workbench-svg"
              >
                {/* Clean clinical laboratory bench & backsplash */}
                <rect x="0" y="0" width={vb.width} height={vb.height} fill="#F8FAFC" />
                <rect
                  x="0"
                  y={layout.benchY}
                  width={vb.width}
                  height={vb.height - layout.benchY}
                  fill="#E2E8F0"
                />
                <line
                  x1="0"
                  y1={layout.benchY}
                  x2={vb.width}
                  y2={layout.benchY}
                  stroke="#CBD5E1"
                  strokeWidth="2.5"
                />

                {/* ========================================================= */}
                {/* SCENE 1: ANALYTICAL WEIGHING                              */}
                {/* ========================================================= */}
                {lab.scene === 'scene1' && (
                  <g data-testid="chem-scene1-svg">
                    {/* Analytical Balance */}
                    <AnalyticalBalanceSVG
                      x={layout.balance.x}
                      y={layout.balance.y}
                      scale={layout.balance.scale}
                      lang={lang}
                      displayMassFormatted={balanceDisplay.formatted}
                      isStable={balanceDisplay.isStable}
                      isTared={lab.isTared}
                      shieldOpen={lab.shieldOpen}
                      boatOnPan={lab.boatOnPan}
                      crystalsGrams={lab.crystalsAddedGrams}
                      onToggleShield={(open) => {
                        labAudio.playClick();
                        setLab((prev) => ({ ...prev, shieldOpen: open }));
                      }}
                      onTare={() => {
                        labAudio.playClick();
                        if (!lab.boatOnPan && mode === 'guided') {
                          showToast(
                            'warning',
                            'ضع قارب الوزن على الكفة أولاً قبل الضغط على TARE.',
                            'Place the weighing boat on the pan first before pressing TARE.',
                            true
                          );
                          return;
                        }
                        setLab((prev) => ({ ...prev, isTared: true }));
                        showToast(
                          'success',
                          'تم تصفير الميزان (0.0000 g).',
                          'Balance zeroed cleanly (0.0000 g).'
                        );
                      }}
                      highlightTare={
                        mode === 'guided' && lab.boatOnPan && !lab.isTared
                      }
                      highlightShield={
                        mode === 'guided' &&
                        ((!lab.shieldOpen && !lab.boatOnPan) ||
                          (lab.shieldOpen &&
                            Math.abs(lab.crystalsAddedGrams - TARGET_MASS_G) <= 0.08))
                      }
                      highlightPan={mode === 'guided' && lab.shieldOpen && !lab.boatOnPan}
                      panDropActive={activeTool === 'boat' || activeTool === 'spatula'}
                    />

                    {/* Reagent Jar: CuSO4·5H2O */}
                    <g
                      transform={`translate(${layout.jar.x}, ${layout.jar.y})`}
                      data-testid="chem-reagent-jar"
                    >
                      <ellipse cx="42" cy="118" rx="38" ry="6" fill="rgba(15,23,42,0.14)" />
                      <rect
                        x="10"
                        y="18"
                        width="64"
                        height="96"
                        rx="10"
                        fill="#FFFFFF"
                        stroke="#64748B"
                        strokeWidth="2"
                      />
                      {/* Lid open beside jar */}
                      <rect x="20" y="6" width="44" height="14" rx="4" fill="#334155" />
                      {/* Blue crystal bed inside jar */}
                      <path
                        d="M 13,84 Q 42,68 71,84 L 71,111 L 13,111 Z"
                        fill="#0284C7"
                      />
                      {/* Label */}
                      <rect
                        x="14"
                        y="32"
                        width="56"
                        height="44"
                        rx="4"
                        fill="#F8FAFC"
                        stroke="#CBD5E1"
                        strokeWidth="1"
                      />
                      <text
                        x="42"
                        y="47"
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="900"
                        fill="#0F172A"
                        direction="ltr"
                      >
                        CuSO₄·5H₂O
                      </text>
                      <text
                        x="42"
                        y="59"
                        textAnchor="middle"
                        fontSize="7.5"
                        fontWeight="700"
                        fill="#475569"
                        direction="ltr"
                      >
                        249.68 g/mol
                      </text>
                      <text
                        x="42"
                        y="70"
                        textAnchor="middle"
                        fontSize="7"
                        fontWeight="800"
                        fill="#0369A1"
                      >
                        {isAr ? 'نقاوة قياسية' : 'Primary Std'}
                      </text>
                    </g>

                    {/* Draggable Weighing Boat (when not yet placed on pan) */}
                    {!lab.boatOnPan && (
                      <g
                        data-testid="chem-weighing-boat-tool"
                        transform={`translate(${
                          activeTool === 'boat' && dragPos ? dragPos.x : layout.boatRest.x
                        }, ${
                          activeTool === 'boat' && dragPos ? dragPos.y : layout.boatRest.y
                        })`}
                        onPointerDown={(e) => startToolDrag('boat', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                        style={{ touchAction: 'none', userSelect: 'none' }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect x="-44" y="-26" width="88" height="52" fill="transparent" />
                        <path
                          d="M -34,-4 L 34,-4 L 25,8 L -25,8 Z"
                          fill="#FFFFFF"
                          stroke={mode === 'guided' && lab.shieldOpen ? '#0EA5E9' : '#64748B'}
                          strokeWidth="2"
                        />
                        <ellipse cx="0" cy="-4" rx="34" ry="5" fill="#E2E8F0" stroke="#94A3B8" />
                        <text
                          x="0"
                          y="22"
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="800"
                          fill="#0F172A"
                        >
                          {isAr ? 'قارب الوزن' : 'Weigh Boat'}
                        </text>
                      </g>
                    )}

                    {/* Draggable Stainless Spatula */}
                    <g
                      data-testid="chem-spatula-tool"
                      transform={`translate(${
                        activeTool === 'spatula' && dragPos
                          ? dragPos.x
                          : layout.spatulaRest.x
                      }, ${
                        activeTool === 'spatula' && dragPos
                          ? dragPos.y
                          : layout.spatulaRest.y
                      })`}
                      onPointerDown={(e) => startToolDrag('spatula', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                      style={{ touchAction: 'none', userSelect: 'none' }}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <rect x="-48" y="-34" width="96" height="68" fill="transparent" />
                      {/* Metal blade & ergonomic handle */}
                      <path
                        d="M -34,-3 L -12,-5 L 40,-4 L 40,4 L -12,5 L -34,3 Z"
                        fill="#94A3B8"
                        stroke="#475569"
                        strokeWidth="1.5"
                      />
                      <rect x="8" y="-6" width="36" height="12" rx="5" fill="#1E293B" />
                      {/* Crystals on blade tip when dipped */}
                      {spatulaLoaded && (
                        <>
                          <path d="M -33,-3 Q -24,-12 -15,-3 Z" fill="#0284C7" />
                          {activeTool === 'spatula' &&
                            dragPos &&
                            lab.boatOnPan &&
                            lab.shieldOpen &&
                            Math.hypot(
                              dragPos.x - layout.balance.panCx,
                              dragPos.y - layout.balance.panCy
                            ) < 62 && (
                              <g>
                                <circle cx="-26" cy="8" r="2.2" fill="#0284C7" />
                                <circle cx="-22" cy="17" r="2" fill="#38BDF8" />
                                <circle cx="-25" cy="25" r="2.2" fill="#0284C7" />
                              </g>
                            )}
                        </>
                      )}
                      <text
                        x="0"
                        y="24"
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="800"
                        fill="#0F172A"
                      >
                        {isAr ? 'ملعقة السكب' : 'Spatula'}
                      </text>
                    </g>
                  </g>
                )}

                {/* ========================================================= */}
                {/* SCENE 2: DISSOLUTION & QUANTITATIVE RINSE TRANSFER        */}
                {/* ========================================================= */}
                {lab.scene === 'scene2' && (
                  <g data-testid="chem-scene2-svg">
                    {/* 100 mL Beaker */}
                    <g
                      data-testid="chem-beaker-tool"
                      transform={`translate(${
                        activeTool === 'beaker' && dragPos ? dragPos.x - 48 : layout.beaker.x
                      }, ${
                        activeTool === 'beaker' && dragPos ? dragPos.y - 48 : layout.beaker.y
                      }) rotate(${
                        activeTool === 'beaker' &&
                        dragPos &&
                        dragPos.x > layout.flask250.x - 40
                          ? 34
                          : 0
                      }, 48, 52)`}
                      onPointerDown={(e) => {
                        if (lab.crystalsDumpedToBeaker) startToolDrag('beaker', e);
                      }}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                      style={{ touchAction: 'none', userSelect: 'none' }}
                      className={
                        lab.crystalsDumpedToBeaker
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'cursor-default'
                      }
                    >
                      <ellipse cx="48" cy="112" rx="44" ry="6" fill="rgba(15,23,42,0.12)" />
                      {/* Beaker glass silhouette */}
                      <path
                        d="M 8,6 L 14,14 L 14,104 Q 14,110 22,110 L 74,110 Q 82,110 82,104 L 82,14 L 88,6 Z"
                        fill="rgba(248,250,252,0.75)"
                        stroke="#64748B"
                        strokeWidth="2.2"
                      />
                      {/* Liquid inside beaker */}
                      {lab.beakerWaterMl > 0 && (
                        <rect
                          x="16"
                          y={108 - (lab.beakerWaterMl / 100) * 86}
                          width="64"
                          height={(lab.beakerWaterMl / 100) * 86}
                          rx="3"
                          fill={beakerColor.fillRgba}
                        />
                      )}
                      {/* Undissolved crystal pile (shrinks as stirProgressPct -> 100) */}
                      {lab.crystalsDumpedToBeaker &&
                        !lab.solutionPouredToFlask &&
                        lab.stirProgressPct < 98 && (
                          <path
                            d={`M ${48 - 22 * (1 - lab.stirProgressPct / 110)},107 Q 48,${
                              107 - 18 * (1 - lab.stirProgressPct / 110)
                            } ${48 + 22 * (1 - lab.stirProgressPct / 110)},107 Z`}
                            fill="#0284C7"
                          />
                        )}
                      {/* Residual blue droplets on inner wall if poured with < 2 rinses */}
                      {lab.solutionPouredToFlask && lab.rinseCount < 2 && (
                        <g>
                          <circle cx="26" cy="54" r="3" fill="#0284C7" opacity="0.8" />
                          <circle cx="68" cy="68" r="2.6" fill="#0284C7" opacity="0.75" />
                          {lab.rinseCount === 0 && (
                            <circle cx="42" cy="84" r="3.2" fill="#0369A1" opacity="0.8" />
                          )}
                        </g>
                      )}
                      {/* Graduations */}
                      <line x1="18" y1="42" x2="32" y2="42" stroke="#475569" strokeWidth="1.2" />
                      <line x1="18" y1="74" x2="30" y2="74" stroke="#475569" strokeWidth="1.2" />
                      <text x="48" y="34" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#334155" direction="ltr">
                        100 mL
                      </text>
                      <text x="48" y="128" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A">
                        {lab.solutionPouredToFlask
                          ? isAr
                            ? `شطف (${lab.rinseCount}/2)`
                            : `Rinse (${lab.rinseCount}/2)`
                          : lab.crystalsDumpedToBeaker
                            ? `${Math.round(lab.stirProgressPct)}%`
                            : isAr
                              ? 'بيكر الإذابة'
                              : 'Beaker'}
                      </text>
                    </g>

                    {/* 250 mL Receiving Volumetric Flask */}
                    <VolumetricFlaskSVG
                      x={layout.flask250.x}
                      y={layout.flask250.y}
                      scale={layout.flask250.scale}
                      capacityMl={250}
                      volumeMl={lab.stockWaterMl}
                      molarity={stockColorMolarity}
                      stoppered={false}
                      funnelInserted={lab.funnelInFlask}
                      labelBadge="Stock"
                      lang={lang}
                      testId="chem-flask-250-s2"
                    />

                    {/* Weighing Boat with crystals (until dumped into beaker) */}
                    {!lab.crystalsDumpedToBeaker && (
                      <g
                        data-testid="chem-boat-dump-tool"
                        transform={`translate(${
                          activeTool === 'boat' && dragPos ? dragPos.x : layout.beaker.x + 48
                        }, ${
                          activeTool === 'boat' && dragPos ? dragPos.y : layout.beaker.y - 38
                        })`}
                        onPointerDown={(e) => startToolDrag('boat', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                        style={{ touchAction: 'none', userSelect: 'none' }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect x="-44" y="-28" width="88" height="56" fill="transparent" />
                        <path
                          d="M -32,-4 L 32,-4 L 24,7 L -24,7 Z"
                          fill="#FFFFFF"
                          stroke="#0EA5E9"
                          strokeWidth="2"
                        />
                        <path d="M -20,-4 Q 0,-22 20,-4 Z" fill="#0284C7" />
                        <text x="0" y="-26" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0369A1">
                          {isAr ? 'اسحب للسكب في البيكر' : 'Drag into Beaker'}
                        </text>
                      </g>
                    )}

                    {/* Draggable Glass Funnel (until docked on flask) */}
                    {!lab.funnelInFlask && (
                      <g
                        data-testid="chem-funnel-tool"
                        transform={`translate(${
                          activeTool === 'funnel' && dragPos ? dragPos.x : layout.funnelRest.x
                        }, ${
                          activeTool === 'funnel' && dragPos ? dragPos.y : layout.funnelRest.y
                        })`}
                        onPointerDown={(e) => startToolDrag('funnel', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                        style={{ touchAction: 'none', userSelect: 'none' }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect x="-36" y="-34" width="72" height="72" fill="transparent" />
                        <path
                          d="M -24,-18 L 24,-18 L 4,6 L 3,26 L -3,26 L -4,6 Z"
                          fill="rgba(224,242,254,0.8)"
                          stroke="#475569"
                          strokeWidth="1.8"
                        />
                        <text x="0" y="40" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A">
                          {isAr ? 'قمع زجاجي' : 'Funnel'}
                        </text>
                      </g>
                    )}

                    {/* Draggable Glass Stirring Rod */}
                    <g
                      data-testid="chem-stir-rod-tool"
                      transform={`translate(${
                        activeTool === 'stir-rod' && dragPos ? dragPos.x : layout.rodRest.x
                      }, ${
                        activeTool === 'stir-rod' && dragPos ? dragPos.y : layout.rodRest.y
                      })`}
                      onPointerDown={(e) => startToolDrag('stir-rod', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                      style={{ touchAction: 'none', userSelect: 'none' }}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <rect x="-38" y="-42" width="76" height="84" fill="transparent" />
                      <line
                        x1="-14"
                        y1="-32"
                        x2="14"
                        y2="28"
                        stroke="#0EA5E9"
                        strokeWidth="5.5"
                        strokeLinecap="round"
                      />
                      <line
                        x1="-14"
                        y1="-32"
                        x2="14"
                        y2="28"
                        stroke="#E0F2FE"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <text x="0" y="44" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A">
                        {isAr ? 'قضيب التحريك' : 'Stir Rod'}
                      </text>
                    </g>

                    {/* Draggable Distilled Water Wash Bottle */}
                    <WashBottleSVG
                      x={
                        activeTool === 'wash-bottle' && dragPos
                          ? dragPos.x
                          : layout.washBottleS2.x
                      }
                      y={
                        activeTool === 'wash-bottle' && dragPos
                          ? dragPos.y
                          : layout.washBottleS2.y
                      }
                      lang={lang}
                      pouring={activeTool === 'wash-bottle'}
                      onPointerDown={(e) => startToolDrag('wash-bottle', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />
                  </g>
                )}

                {/* ========================================================= */}
                {/* SCENE 3: STOCK MENISCUS LOUPE & HOMOGENIZATION            */}
                {/* ========================================================= */}
                {lab.scene === 'scene3' && (
                  <g data-testid="chem-scene3-svg">
                    {/* 250 mL Volumetric Flask (grab-and-swipe to invert once stoppered) */}
                    <g
                      data-testid="chem-flask-250-invert-target"
                      onPointerDown={(e) => {
                        if (lab.stockStoppered) startToolDrag('flask-invert', e);
                      }}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                      style={{ touchAction: 'none', userSelect: 'none' }}
                      className={
                        lab.stockStoppered ? 'cursor-ns-resize' : 'cursor-default'
                      }
                    >
                      <VolumetricFlaskSVG
                        x={layout.flask250S3.x}
                        y={layout.flask250S3.y}
                        scale={layout.flask250S3.scale}
                        capacityMl={250}
                        volumeMl={lab.stockWaterMl}
                        molarity={stockColorMolarity}
                        stoppered={lab.stockStoppered}
                        inversionsCount={lab.stockInversions}
                        inversionTiltDeg={invertTiltDeg}
                        isStratified={lab.stockInversions < 10 && lab.stockWaterMl > 200}
                        highlightMark={lab.stockWaterMl >= 235 && !lab.stockStoppered}
                        labelBadge="0.1000 M"
                        lang={lang}
                        testId="chem-flask-250-s3"
                      />
                    </g>

                    {/* Magnified 3.5x Concave Meniscus Loupe */}
                    <MeniscusLoupeOverlay
                      cx={layout.loupe.cx}
                      cy={layout.loupe.cy}
                      radius={layout.loupe.radius}
                      capacityMl={250}
                      currentVolumeMl={lab.stockWaterMl}
                      eyeAngleDeg={lab.stockEyeAngleDeg}
                      onChangeEyeAngle={(deg) =>
                        setLab((prev) => ({ ...prev, stockEyeAngleDeg: deg }))
                      }
                      molarity={stockColorMolarity}
                      mode={mode}
                      lang={lang}
                      visible={lab.stockWaterMl >= 220 && !lab.stockStoppered}
                    />

                    {/* Wash Bottle */}
                    <WashBottleSVG
                      x={
                        activeTool === 'wash-bottle' && dragPos
                          ? dragPos.x
                          : layout.washBottleS3.x
                      }
                      y={
                        activeTool === 'wash-bottle' && dragPos
                          ? dragPos.y
                          : layout.washBottleS3.y
                      }
                      lang={lang}
                      pouring={activeTool === 'wash-bottle'}
                      onPointerDown={(e) => startToolDrag('wash-bottle', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />

                    {/* Pasteur Dropper */}
                    <PasteurDropperSVG
                      x={
                        activeTool === 'dropper' && dragPos
                          ? dragPos.x
                          : layout.dropperRest.x
                      }
                      y={
                        activeTool === 'dropper' && dragPos
                          ? dragPos.y
                          : layout.dropperRest.y
                      }
                      lang={lang}
                      dripping={activeTool === 'dropper'}
                      onPointerDown={(e) => startToolDrag('dropper', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />

                    {/* Ground Glass Stopper */}
                    {!lab.stockStoppered && (
                      <GlassStopperToolSVG
                        x={
                          activeTool === 'stopper' && dragPos
                            ? dragPos.x
                            : layout.stopperRest.x
                        }
                        y={
                          activeTool === 'stopper' && dragPos
                            ? dragPos.y
                            : layout.stopperRest.y
                        }
                        lang={lang}
                        onPointerDown={(e) => startToolDrag('stopper', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}
                  </g>
                )}

                {/* ========================================================= */}
                {/* SCENE 4: C1V1 = C2V2 VOLUMETRIC DILUTION                  */}
                {/* ========================================================= */}
                {lab.scene === 'scene4' && (
                  <g data-testid="chem-scene4-svg">
                    {/* Stock Flask 250 mL */}
                    <VolumetricFlaskSVG
                      x={layout.stockFlaskS4.x}
                      y={layout.stockFlaskS4.y}
                      scale={layout.stockFlaskS4.scale}
                      capacityMl={250}
                      volumeMl={Math.max(180, lab.stockWaterMl - lab.pipetteDispensedMl)}
                      molarity={stockColorMolarity}
                      stoppered={false}
                      isStratified={lab.stockInversions < 10}
                      labelBadge="Stock C₁"
                      lang={lang}
                      testId="chem-stock-flask-s4"
                    />

                    {/* Receiving Diluted Flask 100 mL (swipe to invert once stoppered) */}
                    <g
                      data-testid="chem-flask-100-invert-target"
                      onPointerDown={(e) => {
                        if (lab.dilutedStoppered) startToolDrag('flask-invert', e);
                      }}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                      style={{ touchAction: 'none', userSelect: 'none' }}
                      className={
                        lab.dilutedStoppered ? 'cursor-ns-resize' : 'cursor-default'
                      }
                    >
                      <VolumetricFlaskSVG
                        x={layout.dilutedFlaskS4.x}
                        y={layout.dilutedFlaskS4.y}
                        scale={layout.dilutedFlaskS4.scale}
                        capacityMl={100}
                        volumeMl={lab.dilutedWaterMl}
                        molarity={dilutedDisplayMolarity}
                        stoppered={lab.dilutedStoppered}
                        inversionsCount={lab.dilutedInversions}
                        inversionTiltDeg={invertTiltDeg}
                        isStratified={
                          lab.dilutedInversions < 10 && lab.dilutedWaterMl > 80
                        }
                        highlightMark={
                          lab.dilutedWaterMl >= 88 && !lab.dilutedStoppered
                        }
                        labelBadge="0.0200 M"
                        lang={lang}
                        testId="chem-diluted-flask-s4"
                      />
                    </g>

                    {/* 100 mL Meniscus Loupe */}
                    <MeniscusLoupeOverlay
                      cx={layout.loupeS4.cx}
                      cy={layout.loupeS4.cy}
                      radius={layout.loupeS4.radius}
                      capacityMl={100}
                      currentVolumeMl={lab.dilutedWaterMl}
                      eyeAngleDeg={lab.dilutedEyeAngleDeg}
                      onChangeEyeAngle={(deg) =>
                        setLab((prev) => ({ ...prev, dilutedEyeAngleDeg: deg }))
                      }
                      molarity={dilutedDisplayMolarity}
                      mode={mode}
                      lang={lang}
                      visible={lab.dilutedWaterMl >= 82 && !lab.dilutedStoppered}
                    />

                    {/* Volumetric Pipette + Suction Bulb */}
                    <g
                      data-testid="chem-volumetric-pipette-tool"
                      transform={`translate(${
                        activeTool === 'pipette' && dragPos
                          ? dragPos.x
                          : layout.pipetteRest.x
                      }, ${
                        activeTool === 'pipette' && dragPos
                          ? dragPos.y
                          : layout.pipetteRest.y
                      })`}
                      onPointerDown={(e) => startToolDrag('pipette', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                      style={{ touchAction: 'none', userSelect: 'none' }}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <rect x="-32" y="-76" width="64" height="148" fill="transparent" />
                      {/* Red/amber rubber pipette bulb on top */}
                      <ellipse cx="0" cy="-62" rx="11" ry="14" fill="#E11D48" stroke="#9F1239" strokeWidth="1.4" />
                      {/* Upper stem */}
                      <rect x="-3" y="-48" width="6" height="30" fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
                      {/* Etched calibration mark */}
                      <line x1="-6" y1="-34" x2="6" y2="-34" stroke="#0F172A" strokeWidth="1.6" />
                      {/* Volumetric center belly */}
                      <ellipse cx="0" cy="-4" rx="10" ry="19" fill="#F8FAFC" stroke="#475569" strokeWidth="1.4" />
                      {/* Drawn azure liquid inside pipette */}
                      {lab.pipetteDrawnMl > 0.2 && (
                        <ellipse
                          cx="0"
                          cy="-4"
                          rx={8 * Math.min(1, lab.pipetteDrawnMl / lab.selectedPipetteMl)}
                          ry={16 * Math.min(1, lab.pipetteDrawnMl / lab.selectedPipetteMl)}
                          fill="#0284C7"
                          opacity="0.82"
                        />
                      )}
                      {/* Lower delivery tip */}
                      <path d="M -3,14 L 3,14 L 1.2,48 L -1.2,48 Z" fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
                      <text
                        x="0"
                        y="64"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#0F172A"
                        direction="ltr"
                      >
                        {lab.selectedPipetteMl} mL ({lab.pipetteDrawnMl.toFixed(1)})
                      </text>
                    </g>

                    {/* Wash Bottle */}
                    <WashBottleSVG
                      x={
                        activeTool === 'wash-bottle' && dragPos
                          ? dragPos.x
                          : layout.washBottleS4.x
                      }
                      y={
                        activeTool === 'wash-bottle' && dragPos
                          ? dragPos.y
                          : layout.washBottleS4.y
                      }
                      lang={lang}
                      pouring={activeTool === 'wash-bottle'}
                      onPointerDown={(e) => startToolDrag('wash-bottle', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />

                    {/* Pasteur Dropper */}
                    <PasteurDropperSVG
                      x={
                        activeTool === 'dropper' && dragPos
                          ? dragPos.x
                          : layout.dropperRestS4.x
                      }
                      y={
                        activeTool === 'dropper' && dragPos
                          ? dragPos.y
                          : layout.dropperRestS4.y
                      }
                      lang={lang}
                      dripping={activeTool === 'dropper'}
                      onPointerDown={(e) => startToolDrag('dropper', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />

                    {/* Stopper */}
                    {!lab.dilutedStoppered && (
                      <GlassStopperToolSVG
                        x={
                          activeTool === 'stopper' && dragPos
                            ? dragPos.x
                            : layout.stopperRestS4.x
                        }
                        y={
                          activeTool === 'stopper' && dragPos
                            ? dragPos.y
                            : layout.stopperRestS4.y
                        }
                        lang={lang}
                        onPointerDown={(e) => startToolDrag('stopper', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}
                  </g>
                )}
                <GhostDragCue
                  active={labMode === 'training' && Boolean(ghostCue)}
                  from={ghostCue?.from ?? { x: 0, y: 0 }}
                  to={ghostCue?.to ?? { x: 0, y: 0 }}
                  actionType={ghostCue?.actionType}
                  targetLabel={ghostCue?.targetLabel}
                  stepKey={ghostCue?.stepKey}
                  idleDelayMs={6000}
                  forceShowTrigger={ghostTrigger}
                  labelDir={isAr ? 'rtl' : 'ltr'}
                  testId="chem-ghost-drag-cue"
                />
              </svg>
            </div>

            {/* Integrated vertical Eye-Level Parallax slider lives inside MeniscusLoupeOverlay (SVG) */}

            {/* Scene 4 Compact Beer-Lambert Swatch & Final QC Submit Bar */}
            {lab.scene === 'scene4' && (
              <div className="shrink-0 w-full max-w-4xl mt-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-sky-700 shrink-0"
                      style={{ backgroundColor: computeCuSO4Color(stockColorMolarity).fillRgba }}
                    />
                    <span dir="ltr" className="font-lab-mono text-[10px] font-bold text-slate-800 whitespace-nowrap">
                      0.10 M
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-sky-500 shrink-0"
                      style={{
                        backgroundColor: computeCuSO4Color(dilutedDisplayMolarity).fillRgba,
                      }}
                    />
                    <span dir="ltr" className="font-lab-mono text-[10px] font-bold text-slate-800 whitespace-nowrap">
                      0.02 M
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="chem-submit-qc-btn"
                  disabled={!scene4ReadyToSubmit && mode === 'guided'}
                  onClick={handleSubmitFinal}
                  className={`h-8 px-3 sm:px-4 rounded-lg font-extrabold text-[11px] sm:text-xs inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    scene4ReadyToSubmit || mode === 'realistic'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr ? 'اعتماد النتيجة' : 'Submit QC'}
                  </span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* Final Debrief & Autopsy View (Shown after Submit) */}
        {lab.submitted && (
          <section
            data-testid="chem-final-results-panel"
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-xs"
          >
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                evaluation.passed
                  ? 'border-emerald-300 bg-emerald-50'
                  : 'border-rose-300 bg-rose-50'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    data-testid="chem-verdict-badge"
                    className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${
                      evaluation.passed
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}
                  >
                    {evaluation.passed
                      ? isAr
                        ? 'مطابق للمواصفة'
                        : 'QC PASS'
                      : isAr
                        ? 'خارج المواصفة'
                        : 'QC FAIL'}
                  </span>
                  <span className="text-xs font-bold text-slate-600">
                    {isAr ? (
                      <>
                        حدود القبول:{' '}
                        <ChemText className="font-lab-mono">
                          ±{QC_ERROR_TOLERANCE_PCT}%
                        </ChemText>
                      </>
                    ) : (
                      `Acceptance Tolerance: ±${QC_ERROR_TOLERANCE_PCT}%`
                    )}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {evaluation.passed
                    ? isAr
                      ? 'نجاح تحضير المحلول القياسي والتخفيف الكمي'
                      : 'Standard Solution & Dilution Passed QC'
                    : isAr
                      ? 'انحراف كمي في التركيز القياسي — راجع التشريح المخبري'
                      : 'Concentration Deviation Detected — Review Autopsy'}
                </h2>
              </div>

              <div className="text-center rounded-xl bg-white/90 border border-slate-200 px-4 py-2">
                <div className="text-[10px] font-bold text-slate-500">
                  {isAr ? 'الدرجة' : 'Score'}
                </div>
                <div
                  dir="ltr"
                  data-testid="chem-final-score"
                  className="font-lab-mono text-2xl font-black text-slate-900"
                >
                  {evaluation.score}%
                </div>
              </div>
            </div>

            <ChemPostLabAutopsy
              evaluation={evaluation}
              mode={mode}
              lang={lang}
              hintsUsedCount={diagCtx?.hintsUsedCount ?? 0}
              workedCalculations={
                (!massInputValid || !aliquotInputValid) && (
                  <>
                    {!massInputValid && (
                      <InlineCalcCoach
                        mode={labMode}
                        lang={lang}
                        forceShowPostSubmit
                        defaultExpanded
                        testId="chem-autopsy-mass-coach"
                        title={{
                          ar: 'مراجعة حساب كتلة المذاب (m)',
                          en: 'Worked Mass Calculation (m)',
                        }}
                        formula="m = C × V × M"
                        steps={[
                          {
                            label: { ar: 'حوّل mL إلى L', en: 'Convert mL → L' },
                            expression: `${TARGET_STOCK_VOLUME_ML.toFixed(1)} ÷ 1000 = ${(TARGET_STOCK_VOLUME_ML / 1000).toFixed(3)} L`,
                          },
                          {
                            label: { ar: 'الكتلة القياسية المطلوبة', en: 'Required mass' },
                            expression: `${TARGET_STOCK_MOLARITY.toFixed(4)} × ${(TARGET_STOCK_VOLUME_ML / 1000).toFixed(3)} × ${CUSO4_5H2O_MOLAR_MASS.toFixed(2)} = ${TARGET_MASS_G.toFixed(4)} g`,
                          },
                        ]}
                      />
                    )}
                    {!aliquotInputValid && (
                      <InlineCalcCoach
                        mode={labMode}
                        lang={lang}
                        forceShowPostSubmit
                        defaultExpanded
                        testId="chem-autopsy-aliquot-coach"
                        title={{
                          ar: 'مراجعة قانون التخفيف (V₁)',
                          en: 'Worked Dilution Calculation (V₁)',
                        }}
                        formula="C₁V₁ = C₂V₂"
                        steps={[
                          {
                            label: { ar: 'حجم السحب المطلوب', en: 'Required aliquot' },
                            expression: `V₁ = (${TARGET_DILUTED_MOLARITY.toFixed(4)} × ${TARGET_DILUTED_VOLUME_ML.toFixed(1)}) ÷ ${TARGET_STOCK_MOLARITY.toFixed(4)} = ${TARGET_ALIQUOT_ML.toFixed(2)} mL`,
                          },
                        ]}
                      />
                    )}
                  </>
                )
              }
            />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                data-testid="chem-retry-btn"
                onClick={handleReset}
                className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>{isAr ? 'إعادة التجربة' : 'Retry Lab'}</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs cursor-pointer"
              >
                {isAr ? 'العودة إلى المكتبة' : 'Back to Library'}
              </button>
            </div>
          </section>
        )}

        {/* Reality Bridge (جسر الواقع) — Shown ONLY after final Scene 4 submission */}
        {lab.submitted && (
          <ChemRealityBridgeCard
            lang={lang}
            mode={mode}
            submitted={lab.submitted}
          />
        )}
      </main>

      {/* LabPad Drawer Modal */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="standard-solution-dilution"
        onClose={() => setLabPadOpen(false)}
        mode={mode}
        testId="chem-labpad-modal"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Local Bench Tool SVG Sub-Components                                        */
/* -------------------------------------------------------------------------- */

const WashBottleSVG: React.FC<{
  x: number;
  y: number;
  lang: 'ar' | 'en';
  pouring: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang, pouring, onPointerDown, onPointerMove, onPointerUp }) => (
  <g
    data-testid="chem-wash-bottle-tool"
    transform={`translate(${x}, ${y}) rotate(${pouring ? -28 : 0})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    style={{ touchAction: 'none', userSelect: 'none' }}
    className="cursor-grab active:cursor-grabbing"
  >
    <rect x="-38" y="-48" width="76" height="96" fill="transparent" />
    {/* Curved gooseneck spout */}
    <path
      d="M 0,-36 L 0,-52 Q 2,-64 26,-54"
      fill="none"
      stroke="#0284C7"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
    {pouring && (
      <path
        d="M 28,-52 Q 38,-36 34,-12"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.5"
        strokeDasharray="4 3"
      />
    )}
    {/* Cap */}
    <rect x="-9" y="-38" width="18" height="10" rx="2" fill="#0EA5E9" />
    {/* Translucent squeeze body */}
    <rect
      x="-20"
      y="-28"
      width="40"
      height="62"
      rx="8"
      fill="#F8FAFC"
      stroke="#64748B"
      strokeWidth="1.8"
    />
    <rect x="-17" y="-4" width="34" height="35" rx="5" fill="rgba(186,230,253,0.7)" />
    <text x="0" y="16" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0369A1" direction="ltr">
      dH₂O
    </text>
    <text x="0" y="48" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A">
      {lang === 'ar' ? 'قارورة ماء' : 'Wash Bottle'}
    </text>
  </g>
);

const PasteurDropperSVG: React.FC<{
  x: number;
  y: number;
  lang: 'ar' | 'en';
  dripping: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang, dripping, onPointerDown, onPointerMove, onPointerUp }) => (
  <g
    data-testid="chem-dropper-tool"
    transform={`translate(${x}, ${y})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    style={{ touchAction: 'none', userSelect: 'none' }}
    className="cursor-grab active:cursor-grabbing"
  >
    <rect x="-32" y="-44" width="64" height="92" fill="transparent" />
    <ellipse cx="0" cy="-26" rx="8" ry="12" fill="#0284C7" stroke="#0369A1" strokeWidth="1.4" />
    <path d="M -4,-14 L 4,-14 L 2,24 L -2,24 Z" fill="#F8FAFC" stroke="#475569" strokeWidth="1.5" />
    {dripping && <circle cx="0" cy="31" r="2.8" fill="#38BDF8" />}
    <text x="0" y="44" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A">
      {lang === 'ar' ? 'قطارة باستور' : 'Dropper'}
    </text>
  </g>
);

const GlassStopperToolSVG: React.FC<{
  x: number;
  y: number;
  lang: 'ar' | 'en';
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang, onPointerDown, onPointerMove, onPointerUp }) => (
  <g
    data-testid="chem-stopper-tool"
    transform={`translate(${x}, ${y})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    style={{ touchAction: 'none', userSelect: 'none' }}
    className="cursor-grab active:cursor-grabbing"
  >
    <rect x="-34" y="-30" width="68" height="64" fill="transparent" />
    <ellipse cx="0" cy="-10" rx="13" ry="7" fill="#E2E8F0" stroke="#475569" strokeWidth="1.5" />
    <path d="M -9,-4 L 9,-4 L 6,14 L -6,14 Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
    <text x="0" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A">
      {lang === 'ar' ? 'السدادة' : 'Stopper'}
    </text>
  </g>
);

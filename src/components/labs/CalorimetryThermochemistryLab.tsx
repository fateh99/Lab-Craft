import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LocalizedText } from '../../types/lab';
import {
  toLabMode,
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { LabModeToggle } from '../common/LabModeToggle';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { shouldShowGuidedAlert } from '../../engine/labDiagnosticsEngine';
import {
  toLocalizedToast,
  type BilingualToastState,
} from '../../utils/bilingualToast';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import type { VoiceCueId } from '../../data/voiceScripts';
import {
  WEIGHING_BOAT_MASS_G,
  computeBalanceDisplayMass,
  getSvgPoint,
  type SvgCoordinatePoint,
} from '../chem/chemEngine';
import {
  AnalyticalBalanceSVG,
  ChemPostLabAutopsy,
  type AutopsyComparisonCard,
} from '../chem/ChemPrimitives';
import {
  CAL_COLD_TEMP_C,
  CAL_COLD_VOLUME_ML,
  CAL_WARM_TEMP_C,
  CAL_WARM_VOLUME_ML,
  DISS_SOLUTION_MASS_G,
  DISS_TARGET_MASS_G,
  DISS_WATER_VOLUME_ML,
  MIXING_T0_SEC,
  NEUT_MOLES,
  NEUT_SOLUTION_MASS_G,
  NEUT_VOLUME_HCL_ML,
  NEUT_VOLUME_NAOH_ML,
  ROOM_TEMP_C,
  RUN_DURATION_SEC,
  THERMO_QC_TOLERANCE_PCT,
  TRUE_CALORIMETER_CONSTANT,
  TRUE_DELTA_H_NEUT_KJ,
  TRUE_DELTA_H_SOL_KJ,
  WATER_SPECIFIC_HEAT,
  buildCalibrationCurve,
  buildDissolutionCurve,
  buildNeutralizationCurve,
  computeBackExtrapolation,
  computeExperimentalCcal,
  createInitialThermoState,
  evaluateThermoLab,
  getWarmBeakerTempAfterDelay,
  interpolateCurveTemp,
  type ThermoCalorimetryState,
  type ThermoSceneId,
} from '../chem/thermoEngine';
import {
  CoffeeCupCalorimeterSVG,
  DigitalThermometerSVG,
  LiveTempTimePlotSVG,
  ThermoRealityBridgeCard,
} from '../chem/ThermoPrimitives';

export interface CalorimetryThermochemistryLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ActiveDragTool =
  | 'nested-cup'
  | 'cold-cyl'
  | 'warm-beaker'
  | 'lid'
  | 'probe'
  | 'stirrer'
  | 'hcl-cyl'
  | 'naoh-cyl'
  | 'boat'
  | 'spatula'
  | 'boat-dump';

const SCENE_TABS: Array<{ id: ThermoSceneId; num: number; title: LocalizedText }> = [
  { id: 'scene1', num: 1, title: { ar: 'المعايرة', en: 'Calibrate' } },
  { id: 'scene2', num: 2, title: { ar: 'التعادل', en: 'Neutral.' } },
  { id: 'scene3', num: 3, title: { ar: 'الذوبان', en: 'Dissolve' } },
  { id: 'scene4', num: 4, title: { ar: 'الاستقراء', en: 'ΔH Plot' } },
];

export const CalorimetryThermochemistryLab: React.FC<
  CalorimetryThermochemistryLabProps
> = ({ muted, onToggleMute, onExit, onCompleted, onRequestTour }) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();
  const diagCtx = useLabDiagnosticsOptional();

  const [localMode, setLocalMode] = useState<LabRunMode>(diagCtx?.mode ?? 'guided');
  const mode: LabRunMode = diagCtx?.mode ?? localMode;
  const labMode: LabMode = diagCtx?.labMode ?? toLabMode(mode);

  const [lab, setLab] = useState<ThermoCalorimetryState>(() =>
    createInitialThermoState(mode)
  );

  useEffect(() => {
    setLab((prev) => (prev.mode === mode ? prev : { ...prev, mode }));
  }, [mode]);

  const handleLabModeChange = (nextLabMode: LabMode) => {
    const nextRunMode = toLabRunMode(nextLabMode);
    if (diagCtx) diagCtx.setLabMode(nextLabMode);
    else setLocalMode(nextRunMode);
    setLab((prev) => ({ ...prev, mode: nextRunMode }));
  };

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [plotDrawerOpen, setPlotDrawerOpen] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(true);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const [balanceNoisePhase, setBalanceNoisePhase] = useState(0);
  const [stirOffsetY, setStirOffsetY] = useState(0);
  const [spatulaLoaded, setSpatulaLoaded] = useState(false);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const handleShowMe = useCallback(() => {
    labAudio.playClick();
    setGhostTrigger((t) => t + 1);
  }, []);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveDragTool | null>(null);
  const [dragPos, setDragPos] = useState<SvgCoordinatePoint | null>(null);

  const rafRef = useRef<number | null>(null);
  const simRafRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const lastSimTsRef = useRef<number>(0);
  const lastStirYRef = useRef<number | null>(null);
  const hasCompletedReportedRef = useRef(false);
  const hasScheduledAutoAdvanceRef = useRef<Record<string, boolean>>({});
  const warmReadyAtMsRef = useRef<number | null>(null);

  const showToast = useCallback(
    (
      tone: BilingualToastState['tone'],
      ar: string,
      en: string,
      isProceduralWarning = false
    ) => {
      if (isProceduralWarning && !shouldShowGuidedAlert(mode)) return;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), tone, message: toLocalizedToast(ar, en) });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
    },
    [mode]
  );

  // Welcome narration on entry
  useEffect(() => {
    void narrateCue('welcome_calorimetry' as VoiceCueId, lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  // Analytical balance open-shield jitter in Scene 3
  useEffect(() => {
    if (lab.scene !== 'scene3' || !lab.shieldOpen) return;
    const id = window.setInterval(() => setBalanceNoisePhase((p) => p + 0.7), 180);
    return () => window.clearInterval(id);
  }, [lab.scene, lab.shieldOpen]);

  // Track elapsed time before pouring warm water in Scene 1
  useEffect(() => {
    if (lab.scene === 'scene1' && lab.coldWaterMl >= 45 && lab.warmWaterMl < 45) {
      if (warmReadyAtMsRef.current === null) warmReadyAtMsRef.current = Date.now();
    } else if (lab.warmWaterMl >= 45) {
      warmReadyAtMsRef.current = null;
    }
  }, [lab.scene, lab.coldWaterMl, lab.warmWaterMl]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (simRafRef.current !== null) cancelAnimationFrame(simRafRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // ViewBox geometry & calibrated desktop (760x430) & portrait (420x560) coordinates
  const vb = useMemo(
    () => (isPortrait ? { width: 420, height: 560 } : { width: 760, height: 430 }),
    [isPortrait]
  );

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        benchY: 368,
        cup: { x: 125, y: 175, scale: 1.02 },
        cupNestRest: { x: 46, y: 310 },
        lidRest: { x: 344, y: 326 },
        coldCyl: { x: 54, y: 455 },
        warmBeaker: { x: 165, y: 455 },
        probeRest: { x: 325, y: 458 },
        hclCyl: { x: 75, y: 455 },
        naohCyl: { x: 185, y: 455 },
        // Scene 3 balance + cup
        balance: { x: 12, y: 74, scale: 0.78, panCx: 94, panCy: 163 },
        saltJar: { x: 20, y: 266 },
        boatRest: { x: 132, y: 312 },
        spatulaRest: { x: 132, y: 356 },
        cupS3: { x: 215, y: 168, scale: 0.94 },
        lidRestS3: { x: 295, y: 416 },
        probeRestS3: { x: 356, y: 458 },
      };
    }
    return {
      benchY: 330,
      cup: { x: 285, y: 128, scale: 1.06 },
      cupNestRest: { x: 192, y: 274 },
      lidRest: { x: 515, y: 286 },
      coldCyl: { x: 88, y: 248 },
      warmBeaker: { x: 642, y: 256 },
      probeRest: { x: 540, y: 166 },
      hclCyl: { x: 112, y: 248 },
      naohCyl: { x: 204, y: 248 },
      // Scene 3 balance + cup
      balance: { x: 28, y: 112, scale: 0.94, panCx: 126, panCy: 218 },
      saltJar: { x: 245, y: 202 },
      boatRest: { x: 332, y: 282 },
      spatulaRest: { x: 332, y: 230 },
      cupS3: { x: 468, y: 128, scale: 1.04 },
      lidRestS3: { x: 675, y: 282 },
      probeRestS3: { x: 675, y: 162 },
    };
  }, [isPortrait]);

  const activeCup = lab.scene === 'scene3' ? layout.cupS3 : layout.cup;
  const cupRimX = activeCup.x + 85 * activeCup.scale;
  const cupRimY = activeCup.y + 42 * activeCup.scale;

  /* ------------------------------------------------------------------------ */
  /* Accelerated 180s Thermal Run Clock (rAF, ~12 real sec per run)           */
  /* ------------------------------------------------------------------------ */
  const isAnyRunActive =
    (lab.scene === 'scene1' && lab.calRunActive && !lab.calRunDone) ||
    (lab.scene === 'scene2' && lab.neutRunActive && !lab.neutRunDone) ||
    (lab.scene === 'scene3' && lab.dissRunActive && !lab.dissRunDone);

  useEffect(() => {
    if (!isAnyRunActive) {
      if (simRafRef.current !== null) {
        cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
      return;
    }

    lastSimTsRef.current = performance.now();
    const step = (now: number) => {
      const dtRealSec = Math.min(0.1, Math.max(0.01, (now - lastSimTsRef.current) / 1000));
      lastSimTsRef.current = now;
      const simDelta = dtRealSec * 16.5; // 180s completes in ~11 real seconds

      setLab((prev) => {
        if (prev.scene === 'scene1' && prev.calRunActive && !prev.calRunDone) {
          const nextTime = Math.min(RUN_DURATION_SEC, prev.calSimTimeSec + simDelta);
          const done = nextTime >= RUN_DURATION_SEC;
          const run = buildCalibrationCurve(prev);
          return {
            ...prev,
            calSimTimeSec: nextTime,
            calPoints: run.points,
            calRunActive: !done,
            calRunDone: done,
          };
        }
        if (prev.scene === 'scene2' && prev.neutRunActive && !prev.neutRunDone) {
          const nextTime = Math.min(RUN_DURATION_SEC, prev.neutSimTimeSec + simDelta);
          const done = nextTime >= RUN_DURATION_SEC;
          const run = buildNeutralizationCurve(prev);
          return {
            ...prev,
            neutSimTimeSec: nextTime,
            neutPoints: run.points,
            neutRunActive: !done,
            neutRunDone: done,
          };
        }
        if (prev.scene === 'scene3' && prev.dissRunActive && !prev.dissRunDone) {
          const nextTime = Math.min(RUN_DURATION_SEC, prev.dissSimTimeSec + simDelta);
          const done = nextTime >= RUN_DURATION_SEC;
          const run = buildDissolutionCurve(prev);
          return {
            ...prev,
            dissSimTimeSec: nextTime,
            dissPoints: run.points,
            dissRunActive: !done,
            dissRunDone: done,
          };
        }
        return prev;
      });

      simRafRef.current = requestAnimationFrame(step);
    };

    simRafRef.current = requestAnimationFrame(step);
    return () => {
      if (simRafRef.current !== null) {
        cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
    };
  }, [isAnyRunActive]);

  /* ------------------------------------------------------------------------ */
  /* Continuous Tool Pour / Scoop rAF Loop                                    */
  /* ------------------------------------------------------------------------ */
  const dragPosRef = useRef<SvgCoordinatePoint | null>(null);
  dragPosRef.current = dragPos;
  const activeToolRef = useRef<ActiveDragTool | null>(null);
  activeToolRef.current = activeTool;
  const labRef = useRef<ThermoCalorimetryState>(lab);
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
        const overRim = Math.hypot(pos.x - cupRimX, pos.y - cupRimY) < 76;

        // Scene 1: Pour cold water & warm water
        if (cur.scene === 'scene1' && tool === 'cold-cyl' && overRim) {
          setLab((prev) => {
            if (prev.coldWaterMl >= CAL_COLD_VOLUME_ML) return prev;
            const next = Math.min(CAL_COLD_VOLUME_ML, prev.coldWaterMl + 48 * dtSec);
            return { ...prev, coldWaterMl: Math.round(next * 10) / 10 };
          });
        } else if (cur.scene === 'scene1' && tool === 'warm-beaker' && overRim) {
          setLab((prev) => {
            if (prev.warmWaterMl >= CAL_WARM_VOLUME_ML) return prev;
            const delaySec =
              warmReadyAtMsRef.current !== null
                ? (Date.now() - warmReadyAtMsRef.current) / 1000
                : prev.warmWaterDelaySec;
            const next = Math.min(CAL_WARM_VOLUME_ML, prev.warmWaterMl + 56 * dtSec);
            const startRun = next >= CAL_WARM_VOLUME_ML - 0.5 && !prev.calRunActive && !prev.calRunDone;
            const nextState: ThermoCalorimetryState = {
              ...prev,
              warmWaterMl: Math.round(next * 10) / 10,
              warmWaterDelaySec: prev.warmWaterMl < 5 ? delaySec : prev.warmWaterDelaySec,
              calRunActive: startRun ? true : prev.calRunActive,
              calSimTimeSec: startRun ? Math.max(prev.calSimTimeSec, MIXING_T0_SEC) : prev.calSimTimeSec,
              calHadOpenLid: startRun && !prev.calLidClosed ? true : prev.calHadOpenLid,
            };
            if (startRun) nextState.calPoints = buildCalibrationCurve(nextState).points;
            return nextState;
          });
        }

        // Scene 2: Pour 1.000 M HCl then 1.000 M NaOH
        if (cur.scene === 'scene2' && tool === 'hcl-cyl' && overRim) {
          setLab((prev) => {
            if (prev.hclMl >= NEUT_VOLUME_HCL_ML) return prev;
            const next = Math.min(NEUT_VOLUME_HCL_ML, prev.hclMl + 48 * dtSec);
            return { ...prev, hclMl: Math.round(next * 10) / 10 };
          });
        } else if (cur.scene === 'scene2' && tool === 'naoh-cyl' && overRim) {
          setLab((prev) => {
            if (prev.naohMl >= NEUT_VOLUME_NAOH_ML) return prev;
            const next = Math.min(NEUT_VOLUME_NAOH_ML, prev.naohMl + 52 * dtSec);
            const startRun = next >= NEUT_VOLUME_NAOH_ML - 0.5 && !prev.neutRunActive && !prev.neutRunDone;
            const nextState: ThermoCalorimetryState = {
              ...prev,
              naohMl: Math.round(next * 10) / 10,
              neutRunActive: startRun ? true : prev.neutRunActive,
              neutSimTimeSec: startRun ? Math.max(prev.neutSimTimeSec, MIXING_T0_SEC) : prev.neutSimTimeSec,
              neutHadOpenLid: startRun && !prev.neutLidClosed ? true : prev.neutHadOpenLid,
              neutHadSingleCup: startRun && !prev.secondCupNested ? true : prev.neutHadSingleCup,
            };
            if (startRun) nextState.neutPoints = buildNeutralizationCurve(nextState).points;
            return nextState;
          });
        }

        // Scene 3: Spatula dip & pour NH4NO3 crystals onto balance pan
        if (cur.scene === 'scene3' && tool === 'spatula') {
          const jarHit =
            Math.hypot(pos.x - (layout.saltJar.x + 28), pos.y - (layout.saltJar.y + 34)) < 58;
          if (jarHit && !spatulaLoadedRef.current) {
            setSpatulaLoaded(true);
            labAudio.playSuccess();
          }
          const panHit =
            Math.hypot(pos.x - layout.balance.panCx, pos.y - layout.balance.panCy) < 62;
          if (panHit && cur.boatOnPan && cur.shieldOpen) {
            const distFromCenter = Math.hypot(
              pos.x - layout.balance.panCx,
              pos.y - layout.balance.panCy
            );
            const rate = distFromCenter > 34 ? 0.35 : 1.5;
            if (spatulaLoadedRef.current || cur.saltAddedGrams < 8.8) {
              setLab((prev) => {
                if (prev.saltAddedGrams >= 9.2) return prev;
                const next = Math.min(9.2, Math.round((prev.saltAddedGrams + rate * dtSec) * 10000) / 10000);
                return { ...prev, saltAddedGrams: next };
              });
            }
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
  }, [activeTool, cupRimX, cupRimY, layout]);

  /* ------------------------------------------------------------------------ */
  /* Unified Pointer Handlers (setPointerCapture + -24px touch lift)          */
  /* ------------------------------------------------------------------------ */
  const startToolDrag = (tool: ActiveDragTool, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });
    setActiveTool(tool);
    setDragPos(pt);
    if (tool === 'stirrer') {
      lastStirYRef.current = pt.y;
    }
  };

  const handleToolPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!activeTool) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });
    setDragPos(pt);

    if (activeTool === 'stirrer' && lastStirYRef.current !== null) {
      const dy = pt.y - lastStirYRef.current;
      setStirOffsetY((prev) => Math.max(-24, Math.min(20, prev + dy * 0.7)));
      const travel = Math.abs(dy);
      if (travel > 2.5) {
        setLab((prev) => {
          if (prev.scene === 'scene1') {
            const next = Math.min(100, prev.calStirPct + travel * 0.95);
            const nextS = { ...prev, calStirPct: next };
            if (prev.calRunActive || prev.calRunDone) nextS.calPoints = buildCalibrationCurve(nextS).points;
            return nextS;
          }
          if (prev.scene === 'scene2') {
            const next = Math.min(100, prev.neutStirPct + travel * 0.95);
            const nextS = { ...prev, neutStirPct: next };
            if (prev.neutRunActive || prev.neutRunDone) nextS.neutPoints = buildNeutralizationCurve(nextS).points;
            return nextS;
          }
          if (prev.scene === 'scene3') {
            const next = Math.min(100, prev.dissStirPct + travel * 0.95);
            const nextS = { ...prev, dissStirPct: next };
            if (prev.dissRunActive || prev.dissRunDone) nextS.dissPoints = buildDissolutionCurve(nextS).points;
            return nextS;
          }
          return prev;
        });
      }
      lastStirYRef.current = pt.y;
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
    const overRim = Math.hypot(pt.x - cupRimX, pt.y - cupRimY) < 88;
    const deepInCup =
      Math.abs(pt.x - cupRimX) < 62 &&
      pt.y > cupRimY + 86 * activeCup.scale &&
      pt.y < cupRimY + 170 * activeCup.scale;

    if (tool === 'nested-cup' && lab.scene === 'scene1') {
      if (Math.hypot(pt.x - cupRimX, pt.y - (cupRimY + 45)) < 96) {
        setLab((prev) => ({ ...prev, secondCupNested: true }));
        labAudio.playSuccess();
      }
    } else if (tool === 'cold-cyl' && lab.scene === 'scene1' && overRim) {
      // Auto-dock snap fallback if dropped directly over calorimeter rim
      setLab((prev) => ({ ...prev, coldWaterMl: CAL_COLD_VOLUME_ML }));
      labAudio.playClick();
    } else if (tool === 'warm-beaker' && lab.scene === 'scene1' && overRim) {
      if (!lab.secondCupNested && mode === 'guided') {
        showToast(
          'warning',
          'ضع الكوب الثاني داخل الكوب الأول أولاً لعزل حراري مزدوج.',
          'Nest the second foam cup inside the first cup before pouring.',
          true
        );
      } else {
        setLab((prev) => {
          const delaySec =
            warmReadyAtMsRef.current !== null
              ? (Date.now() - warmReadyAtMsRef.current) / 1000
              : prev.warmWaterDelaySec;
          const startRun = !prev.calRunActive && !prev.calRunDone;
          const nextState: ThermoCalorimetryState = {
            ...prev,
            warmWaterMl: CAL_WARM_VOLUME_ML,
            warmWaterDelaySec: prev.warmWaterMl < 5 ? delaySec : prev.warmWaterDelaySec,
            calRunActive: startRun ? true : prev.calRunActive,
            calSimTimeSec: startRun ? Math.max(prev.calSimTimeSec, MIXING_T0_SEC) : prev.calSimTimeSec,
            calHadOpenLid: startRun && !prev.calLidClosed ? true : prev.calHadOpenLid,
          };
          if (startRun) nextState.calPoints = buildCalibrationCurve(nextState).points;
          return nextState;
        });
        labAudio.playSuccess();
      }
    } else if (tool === 'hcl-cyl' && lab.scene === 'scene2' && overRim) {
      setLab((prev) => ({ ...prev, hclMl: NEUT_VOLUME_HCL_ML }));
      labAudio.playClick();
    } else if (tool === 'naoh-cyl' && lab.scene === 'scene2' && overRim) {
      setLab((prev) => {
        const startRun = !prev.neutRunActive && !prev.neutRunDone;
        const nextState: ThermoCalorimetryState = {
          ...prev,
          naohMl: NEUT_VOLUME_NAOH_ML,
          neutRunActive: startRun ? true : prev.neutRunActive,
          neutSimTimeSec: startRun ? Math.max(prev.neutSimTimeSec, MIXING_T0_SEC) : prev.neutSimTimeSec,
          neutHadOpenLid: startRun && !prev.neutLidClosed ? true : prev.neutHadOpenLid,
          neutHadSingleCup: startRun && !prev.secondCupNested ? true : prev.neutHadSingleCup,
        };
        if (startRun) nextState.neutPoints = buildNeutralizationCurve(nextState).points;
        return nextState;
      });
      labAudio.playSuccess();
    } else if (tool === 'lid' && overRim) {
      setLab((prev) => {
        if (prev.scene === 'scene1') return { ...prev, calLidClosed: true };
        if (prev.scene === 'scene2') return { ...prev, neutLidClosed: true };
        if (prev.scene === 'scene3') return { ...prev, dissLidClosed: true };
        return prev;
      });
      labAudio.playClick();
    } else if (tool === 'probe' && (overRim || deepInCup)) {
      const placement = deepInCup ? 'bottom' : 'mid';
      if (placement === 'bottom' && mode === 'guided') {
        showToast(
          'warning',
          'تنبيه: ملامسة المحرار لقاع الكوب تُحدث انحيازاً حرارياً (±0.35 °C). ارفعه لمنتصف المحلول.',
          'Warning: Resting the probe on the cup floor creates a ±0.35 °C contact bias. Suspend at mid-depth.',
          true
        );
      }
      setLab((prev) => {
        if (prev.scene === 'scene1') {
          return { ...prev, calProbe: placement, calHadBottomBias: prev.calHadBottomBias || placement === 'bottom' };
        }
        if (prev.scene === 'scene2') {
          return { ...prev, neutProbe: placement, neutHadBottomBias: prev.neutHadBottomBias || placement === 'bottom' };
        }
        if (prev.scene === 'scene3') {
          return { ...prev, dissProbe: placement, dissHadBottomBias: prev.dissHadBottomBias || placement === 'bottom' };
        }
        return prev;
      });
      labAudio.playClick();
    } else if (tool === 'boat' && lab.scene === 'scene3') {
      const overPan = Math.hypot(pt.x - layout.balance.panCx, pt.y - layout.balance.panCy) < 88;
      if (overPan) {
        if (!lab.shieldOpen) {
          showToast(
            'warning',
            'افتح حاجز الهواء الزجاجي أولاً لوضع قارب الوزن على الكفة.',
            'Open the glass draft shield first to seat the weighing boat on the pan.',
            false
          );
        } else {
          setLab((prev) => ({ ...prev, boatOnPan: true }));
          labAudio.playClick();
        }
      }
    } else if (tool === 'spatula' && lab.scene === 'scene3') {
      const overJar = Math.hypot(pt.x - (layout.saltJar.x + 28), pt.y - (layout.saltJar.y + 34)) < 68;
      if (overJar && lab.saltAddedGrams > DISS_TARGET_MASS_G + 0.05) {
        setLab((prev) => ({
          ...prev,
          saltAddedGrams: Math.max(DISS_TARGET_MASS_G, prev.saltAddedGrams - 0.2),
        }));
        labAudio.playClick();
      }
    } else if (tool === 'boat-dump' && lab.scene === 'scene3' && overRim) {
      setLab((prev) => {
        const startRun = !prev.dissRunActive && !prev.dissRunDone;
        const nextState: ThermoCalorimetryState = {
          ...prev,
          saltWeighedConfirmed: true,
          closedShieldAtConfirm: !prev.shieldOpen,
          saltDumpedToCup: true,
          dissRunActive: startRun ? true : prev.dissRunActive,
          dissSimTimeSec: startRun ? Math.max(prev.dissSimTimeSec, MIXING_T0_SEC) : prev.dissSimTimeSec,
          dissHadOpenLid: startRun && !prev.dissLidClosed ? true : prev.dissHadOpenLid,
          dissHadSingleCup: startRun && !prev.secondCupNested ? true : prev.dissHadSingleCup,
        };
        if (startRun) nextState.dissPoints = buildDissolutionCurve(nextState).points;
        return nextState;
      });
      labAudio.playSuccess();
    } else if (tool === 'stirrer') {
      setStirOffsetY(0);
    }

    setActiveTool(null);
    setDragPos(null);
    lastStirYRef.current = null;
  };

  /* ------------------------------------------------------------------------ */
  /* Derived Live Readouts & Scene Status                                     */
  /* ------------------------------------------------------------------------ */
  const calCurrentTempC = useMemo(() => {
    if (lab.calPoints.length <= 1 || lab.calSimTimeSec < MIXING_T0_SEC) {
      return lab.warmWaterMl >= 45 ? CAL_WARM_TEMP_C : ROOM_TEMP_C;
    }
    return interpolateCurveTemp(lab.calPoints, lab.calSimTimeSec);
  }, [lab.calPoints, lab.calSimTimeSec, lab.warmWaterMl]);

  const neutCurrentTempC = useMemo(() => {
    if (lab.neutPoints.length <= 1 || lab.neutSimTimeSec < MIXING_T0_SEC) {
      return ROOM_TEMP_C;
    }
    return interpolateCurveTemp(lab.neutPoints, lab.neutSimTimeSec);
  }, [lab.neutPoints, lab.neutSimTimeSec]);

  const dissCurrentTempC = useMemo(() => {
    if (lab.dissPoints.length <= 1 || lab.dissSimTimeSec < MIXING_T0_SEC) {
      return ROOM_TEMP_C;
    }
    return interpolateCurveTemp(lab.dissPoints, lab.dissSimTimeSec);
  }, [lab.dissPoints, lab.dissSimTimeSec]);

  const activeTempC =
    lab.scene === 'scene1'
      ? calCurrentTempC
      : lab.scene === 'scene2'
        ? neutCurrentTempC
        : dissCurrentTempC;

  const activeTrend: 'up' | 'down' | 'flat' =
    lab.scene === 'scene1' && lab.calRunActive
      ? 'down'
      : lab.scene === 'scene2' && lab.neutRunActive && lab.neutSimTimeSec < 48
        ? 'up'
        : lab.scene === 'scene2' && lab.neutRunActive
          ? 'down'
          : lab.scene === 'scene3' && lab.dissRunActive && lab.dissSimTimeSec < 48
            ? 'down'
            : lab.scene === 'scene3' && lab.dissRunActive
              ? 'up'
              : 'flat';

  const balanceDisplay = useMemo(
    () =>
      computeBalanceDisplayMass(
        {
          boatOnPan: lab.boatOnPan,
          isTared: lab.isTared,
          crystalsAddedGrams: lab.saltAddedGrams,
          shieldOpen: lab.shieldOpen,
        },
        balanceNoisePhase
      ),
    [lab.boatOnPan, lab.isTared, lab.saltAddedGrams, lab.shieldOpen, balanceNoisePhase]
  );

  const calFit = useMemo(
    () =>
      computeBackExtrapolation(
        lab.calPoints.length >= 30 ? lab.calPoints : buildCalibrationCurve(lab).points,
        lab.calT1Sec,
        lab.calT2Sec,
        MIXING_T0_SEC,
        CAL_COLD_TEMP_C
      ),
    [lab]
  );

  const experimentalCcal = useMemo(
    () =>
      computeExperimentalCcal(
        calFit.tExtrapC,
        lab.coldWaterMl || CAL_COLD_VOLUME_ML,
        lab.warmWaterMl || CAL_WARM_VOLUME_ML,
        getWarmBeakerTempAfterDelay(lab.warmWaterDelaySec),
        CAL_COLD_TEMP_C
      ),
    [calFit.tExtrapC, lab.coldWaterMl, lab.warmWaterMl, lab.warmWaterDelaySec]
  );

  const evaluation = useMemo(() => evaluateThermoLab(lab), [lab]);

  const calcContextValues = useMemo(
    () => [
      { label: 'm_neut', value: NEUT_SOLUTION_MASS_G.toFixed(1) },
      { label: 'm_sol', value: DISS_SOLUTION_MASS_G.toFixed(1) },
      { label: 'c', value: String(WATER_SPECIFIC_HEAT) },
      { label: 'C_cal', value: evaluation.usedCcal.toFixed(1) },
      { label: 'n_neut', value: NEUT_MOLES.toFixed(4) },
      { label: 'n_sol', value: '0.1000' },
      ...(lab.calRunDone ? [{ label: 'T_f', value: calFit.tExtrapC.toFixed(2) }] : []),
    ],
    [evaluation.usedCcal, lab.calRunDone, calFit.tExtrapC]
  );

  useEffect(() => {
    diagCtx?.setCalculatorContextValues(calcContextValues);
  }, [diagCtx, calcContextValues]);

  const autopsyCards = useMemo<AutopsyComparisonCard[]>(
    () => [
      {
        labelAr: 'التعادل الطارد (HCl + NaOH)',
        labelEn: 'Exothermic Neutralization (ΔH_neut)',
        targetFormatted: `${TRUE_DELTA_H_NEUT_KJ.toFixed(2)} kJ/mol`,
        actualFormatted: `${(evaluation.reportedDeltaHNeutKj ?? evaluation.computedDeltaHNeutKj).toFixed(2)} kJ/mol`,
        errorPct: evaluation.neutErrorPct,
        inSpec: evaluation.neutInSpec,
        actualTestId: 'autopsy-delta-h-neut',
      },
      {
        labelAr: 'الذوبان الماص (NH₄NO₃)',
        labelEn: 'Endothermic Dissolution (ΔH_sol)',
        targetFormatted: `+${TRUE_DELTA_H_SOL_KJ.toFixed(2)} kJ/mol`,
        actualFormatted: `${(evaluation.reportedDeltaHSolKj ?? evaluation.computedDeltaHSolKj) >= 0 ? '+' : ''}${(evaluation.reportedDeltaHSolKj ?? evaluation.computedDeltaHSolKj).toFixed(2)} kJ/mol`,
        errorPct: evaluation.solErrorPct,
        inSpec: evaluation.solInSpec,
        actualTestId: 'autopsy-delta-h-sol',
      },
    ],
    [evaluation]
  );

  // Sync LabPad checklist completion
  useEffect(() => {
    if (!diagCtx) return;
    if (lab.calCcalConfirmed || lab.calSkipped) diagCtx.markStepDone('calibrate-ccal');
    if (lab.neutRunDone) diagCtx.markStepDone('exothermic-neutralization');
    if (lab.dissRunDone) diagCtx.markStepDone('endothermic-dissolution');
    if (lab.submitted) diagCtx.markStepDone('extrapolate-enthalpy-qc');
  }, [diagCtx, lab.calCcalConfirmed, lab.calSkipped, lab.neutRunDone, lab.dissRunDone, lab.submitted]);

  // Zero-softlock navigation helper
  const advanceToScene = useCallback((target: ThermoSceneId) => {
    labAudio.playClick();
    setActiveTool(null);
    setDragPos(null);
    setStirOffsetY(0);
    setLab((prev) => ({ ...prev, scene: target }));
  }, []);

  const scene1CanAdvance = lab.calRunDone && (lab.calCcalConfirmed || lab.calSkipped);
  const scene2CanAdvance = lab.neutRunDone;
  const scene3CanAdvance = lab.dissRunDone;

  // Auto-advance once in Guided Mode when each scene finishes cleanly
  useEffect(() => {
    if (mode !== 'guided') return;
    if (lab.scene === 'scene1' && scene1CanAdvance && !hasScheduledAutoAdvanceRef.current['s1']) {
      hasScheduledAutoAdvanceRef.current['s1'] = true;
      const t = window.setTimeout(() => advanceToScene('scene2'), 900);
      return () => window.clearTimeout(t);
    }
    if (lab.scene === 'scene2' && scene2CanAdvance && !hasScheduledAutoAdvanceRef.current['s2']) {
      hasScheduledAutoAdvanceRef.current['s2'] = true;
      const t = window.setTimeout(() => advanceToScene('scene3'), 900);
      return () => window.clearTimeout(t);
    }
    if (lab.scene === 'scene3' && scene3CanAdvance && !hasScheduledAutoAdvanceRef.current['s3']) {
      hasScheduledAutoAdvanceRef.current['s3'] = true;
      const t = window.setTimeout(() => advanceToScene('scene4'), 900);
      return () => window.clearTimeout(t);
    }
  }, [mode, lab.scene, scene1CanAdvance, scene2CanAdvance, scene3CanAdvance, advanceToScene]);

  const handleReset = () => {
    labAudio.playClick();
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    if (simRafRef.current !== null) cancelAnimationFrame(simRafRef.current);
    setActiveTool(null);
    setDragPos(null);
    setStirOffsetY(0);
    setSpatulaLoaded(false);
    hasCompletedReportedRef.current = false;
    hasScheduledAutoAdvanceRef.current = {};
    warmReadyAtMsRef.current = null;
    setLab(createInitialThermoState(mode));
    setToast(null);
    diagCtx?.resetDiagnostics();
  };

  const handleSubmitFinal = () => {
    labAudio.playClick();
    const submittedState: ThermoCalorimetryState = { ...lab, submitted: true };
    setLab(submittedState);
    const res = evaluateThermoLab(submittedState);
    if (!hasCompletedReportedRef.current) {
      hasCompletedReportedRef.current = true;
      onCompleted(res.score, res.passed);
    }
    void narrateCue(
      (res.passed ? 'verdict_calorimetry_pass' : 'verdict_calorimetry_fail') as VoiceCueId,
      lang
    );
  };

  const bannerText = useMemo<LocalizedText>(() => {
    if (labMode === 'exam') {
      if (lab.scene === 'scene1') {
        return {
          ar: 'المرحلة 1 (امتحان): اجمع المسعر العازل وعاير ثابت C_cal بخلط 50 mL بارد و50 mL ساخن.',
          en: 'Scene 1 (Exam): Assemble the calorimeter and calibrate C_cal with 50 mL cold + 50 mL warm water.',
        };
      }
      if (lab.scene === 'scene2') {
        return {
          ar: 'المرحلة 2 (امتحان): أضف 50 mL HCl ثم 50 mL NaOH وسجّل منحنى التعادل الطارد للحرارة.',
          en: 'Scene 2 (Exam): Mix 50.0 mL 1.000 M HCl + 50.0 mL 1.000 M NaOH and record the exothermic curve.',
        };
      }
      if (lab.scene === 'scene3') {
        return {
          ar: 'المرحلة 3 (امتحان): زن 8.0040 g من NH₄NO₃ وانقله للماء المقطّر وسجّل منحنى الذوبان الماص.',
          en: 'Scene 3 (Exam): Weigh 8.0040 g NH₄NO₃, dissolve in 100.0 mL water, and record the endothermic trough.',
        };
      }
      return {
        ar: 'المرحلة 4 (امتحان): نفّذ الاستقراء الخطي العكسي عند t₀ واحسب ΔH_neut وΔH_sol مع الإشارة الصحيحة.',
        en: 'Scene 4 (Exam): Drag tail anchors to extrapolate to t₀ and submit signed ΔH_neut & ΔH_sol values.',
      };
    }

    if (lab.scene === 'scene1') {
      if (!lab.secondCupNested) {
        return {
          ar: 'اسحب الكوب الثاني داخل الأول للعزل',
          en: 'Nest second foam cup inside first',
        };
      }
      if (lab.coldWaterMl < 45) {
        return {
          ar: 'اسكب 50 mL ماء بارد في المسعر',
          en: 'Pour 50 mL cold water into cup',
        };
      }
      if (lab.warmWaterMl < 45) {
        return {
          ar: 'اسكب 50 mL ماء ساخن في المسعر',
          en: 'Pour 50 mL warm water into cup',
        };
      }
      if (!lab.calLidClosed) {
        return {
          ar: 'اسحب الغطاء العازل لإغلاق المسعر',
          en: 'Place insulating lid on calorimeter',
        };
      }
      if (lab.calProbe === 'out') {
        return {
          ar: 'أدخل مسبار المحرار في فتحة الغطاء',
          en: 'Insert probe through lid port',
        };
      }
      if (lab.calStirPct < 70) {
        return {
          ar: 'حرّك المحرّك السلكي للأعلى والأسفل',
          en: 'Stroke wire stirrer up and down',
        };
      }
      if (!lab.calRunDone) {
        return {
          ar: 'جارٍ تسجيل منحنى الاتزان الحراري…',
          en: 'Recording thermal curve (180 s)…',
        };
      }
      return {
        ar: '✓ أكّد ثابت المسعر C_cal بالأسفل',
        en: '✓ Confirm C_cal below to continue',
      };
    }

    if (lab.scene === 'scene2') {
      if (lab.hclMl < 45) {
        return {
          ar: 'اسكب 50 mL HCl في المسعر',
          en: 'Pour 50 mL HCl into calorimeter',
        };
      }
      if (lab.naohMl < 45) {
        return {
          ar: 'اسكب 50 mL NaOH في المسعر',
          en: 'Pour 50 mL NaOH into calorimeter',
        };
      }
      if (!lab.neutLidClosed) {
        return {
          ar: 'أغلق الغطاء العازل على المسعر',
          en: 'Snap insulating lid shut',
        };
      }
      if (lab.neutProbe === 'out') {
        return {
          ar: 'أدخل مسبار المحرار في المسعر',
          en: 'Insert thermometer probe into cup',
        };
      }
      if (lab.neutStirPct < 70) {
        return {
          ar: 'حرّك المحرّك السلكي حتى التجانس',
          en: 'Stir mixture to equilibrate',
        };
      }
      return lab.neutRunDone
        ? {
            ar: '✓ اكتمل التعادل! انتقل للذوبان',
            en: '✓ Neutralization done! Go to Dissolve',
          }
        : {
            ar: 'جارٍ تسجيل ذيل التبريد…',
            en: 'Recording cooling tail…',
          };
    }

    if (lab.scene === 'scene3') {
      if (!lab.saltDumpedToCup) {
        if (!lab.shieldOpen && !lab.boatOnPan) {
          return {
            ar: 'افتح حاجز الميزان وضع قارب الوزن',
            en: 'Open shield and place boat',
          };
        }
        if (lab.shieldOpen && !lab.boatOnPan) {
          return {
            ar: 'اسحب قارب الوزن إلى الكفة',
            en: 'Drag weighing boat onto pan',
          };
        }
        if (!lab.isTared) {
          return {
            ar: 'اضغط زر TARE لتصفير القارب',
            en: 'Tap TARE to zero boat',
          };
        }
        if (Math.abs(lab.saltAddedGrams - DISS_TARGET_MASS_G) > 0.12) {
          return {
            ar: 'زن 8.0040 g من NH₄NO₃ بالملعقة',
            en: 'Scoop 8.0040 g NH₄NO₃ onto boat',
          };
        }
        if (lab.shieldOpen) {
          return {
            ar: 'أغلق حاجز الهواء لتثبيت القراءة',
            en: 'Close draft shield to stabilize',
          };
        }
        return {
          ar: 'اسحب قارب الملح إلى المسعر',
          en: 'Pour weighed NH₄NO₃ into cup',
        };
      }
      if (!lab.dissLidClosed) {
        return {
          ar: 'أغلق الغطاء العازل فوراً',
          en: 'Snap insulating lid closed',
        };
      }
      if (lab.dissProbe === 'out') {
        return {
          ar: 'أدخل مسبار المحرار في المسعر',
          en: 'Insert probe into calorimeter',
        };
      }
      if (lab.dissStirPct < 70) {
        return {
          ar: 'حرّك المحرّك لإذابة NH₄NO₃',
          en: 'Stir to dissolve NH₄NO₃',
        };
      }
      return lab.dissRunDone
        ? {
            ar: '✓ اكتمل الذوبان! انتقل للاستقراء',
            en: '✓ Dissolution done! Go to Plot',
          }
        : {
            ar: 'جارٍ تسجيل منحنى الذوبان الماص…',
            en: 'Recording warming tail…',
          };
    }

    return {
      ar: 'اسحب نقاط الاستقراء وأدخل قيمتي ΔH',
      en: 'Drag tail anchors, submit ΔH values',
    };
  }, [lab, labMode]);

  const ghostCue = useMemo<{
    stepKey: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    targetLabel: string;
  } | null>(() => {
    if (labMode !== 'training' || lab.submitted || lab.scene === 'scene4') return null;
    const pourLbl = isAr ? 'اسكب هنا' : 'Pour here';
    const dropLbl = isAr ? 'أفلت هنا' : 'Drop here';
    const tapLbl = isAr ? 'انقر هنا' : 'Tap here';
    const swirlLbl = isAr ? 'حرّك هنا' : 'Stir';
    const rimPt = { x: cupRimX, y: cupRimY };

    if (lab.scene === 'scene1') {
      if (!lab.secondCupNested) {
        return { stepKey: 's1-nest', from: { x: layout.cupNestRest.x + 28, y: layout.cupNestRest.y + 18 }, to: { x: rimPt.x, y: rimPt.y + 42 }, actionType: 'drag', targetLabel: dropLbl };
      }
      if (lab.coldWaterMl < 45) {
        return { stepKey: 's1-cold', from: { x: layout.coldCyl.x + 22, y: layout.coldCyl.y + 20 }, to: rimPt, actionType: 'drag', targetLabel: pourLbl };
      }
      if (lab.warmWaterMl < 45) {
        return { stepKey: 's1-warm', from: { x: layout.warmBeaker.x + 30, y: layout.warmBeaker.y + 22 }, to: rimPt, actionType: 'drag', targetLabel: pourLbl };
      }
      if (!lab.calLidClosed) {
        return { stepKey: 's1-lid', from: { x: layout.lidRest.x + 28, y: layout.lidRest.y + 8 }, to: rimPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (lab.calProbe === 'out') {
        return { stepKey: 's1-probe', from: { x: layout.probeRest.x + 14, y: layout.probeRest.y + 28 }, to: rimPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (lab.calStirPct < 70) {
        const stirPt = { x: rimPt.x + 26, y: rimPt.y - 12 };
        return { stepKey: 's1-stir', from: stirPt, to: stirPt, actionType: 'swirl', targetLabel: swirlLbl };
      }
      return null;
    }

    if (lab.scene === 'scene2') {
      if (lab.hclMl < 45) {
        return { stepKey: 's2-hcl', from: { x: layout.hclCyl.x + 22, y: layout.hclCyl.y + 20 }, to: rimPt, actionType: 'drag', targetLabel: pourLbl };
      }
      if (lab.naohMl < 45) {
        return { stepKey: 's2-naoh', from: { x: layout.naohCyl.x + 22, y: layout.naohCyl.y + 20 }, to: rimPt, actionType: 'drag', targetLabel: pourLbl };
      }
      if (!lab.neutLidClosed) {
        return { stepKey: 's2-lid', from: { x: layout.lidRest.x + 28, y: layout.lidRest.y + 8 }, to: rimPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (lab.neutProbe === 'out') {
        return { stepKey: 's2-probe', from: { x: layout.probeRest.x + 14, y: layout.probeRest.y + 28 }, to: rimPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (lab.neutStirPct < 70) {
        const stirPt = { x: rimPt.x + 26, y: rimPt.y - 12 };
        return { stepKey: 's2-stir', from: stirPt, to: stirPt, actionType: 'swirl', targetLabel: swirlLbl };
      }
      return null;
    }

    // Scene 3
    if (!lab.saltDumpedToCup) {
      const shieldPt = { x: layout.balance.x + 100 * layout.balance.scale, y: layout.balance.y + 80 * layout.balance.scale };
      const panPt = { x: layout.balance.panCx, y: layout.balance.panCy };
      if (!lab.shieldOpen && !lab.boatOnPan) {
        return { stepKey: 's3-open', from: shieldPt, to: shieldPt, actionType: 'tap', targetLabel: tapLbl };
      }
      if (lab.shieldOpen && !lab.boatOnPan) {
        return { stepKey: 's3-boat', from: { x: layout.boatRest.x + 24, y: layout.boatRest.y + 10 }, to: panPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!lab.isTared) {
        const tarePt = { x: layout.balance.x + 168 * layout.balance.scale, y: layout.balance.y + 148 * layout.balance.scale };
        return { stepKey: 's3-tare', from: tarePt, to: tarePt, actionType: 'tap', targetLabel: 'TARE' };
      }
      if (Math.abs(lab.saltAddedGrams - DISS_TARGET_MASS_G) > 0.12) {
        return spatulaLoaded
          ? { stepKey: 's3-spatula-pan', from: { x: layout.saltJar.x + 28, y: layout.saltJar.y + 30 }, to: panPt, actionType: 'drag', targetLabel: pourLbl }
          : { stepKey: 's3-spatula-jar', from: { x: layout.spatulaRest.x + 20, y: layout.spatulaRest.y + 10 }, to: { x: layout.saltJar.x + 28, y: layout.saltJar.y + 30 }, actionType: 'drag', targetLabel: isAr ? 'اغمس هنا' : 'Scoop' };
      }
      if (lab.shieldOpen) {
        return { stepKey: 's3-close', from: shieldPt, to: shieldPt, actionType: 'tap', targetLabel: isAr ? 'أغلق الباب' : 'Close' };
      }
      return { stepKey: 's3-dump', from: panPt, to: rimPt, actionType: 'drag', targetLabel: pourLbl };
    }
    if (!lab.dissLidClosed) {
      return { stepKey: 's3-lid', from: { x: layout.lidRestS3.x + 28, y: layout.lidRestS3.y + 8 }, to: rimPt, actionType: 'drag', targetLabel: dropLbl };
    }
    if (lab.dissProbe === 'out') {
      return { stepKey: 's3-probe', from: { x: layout.probeRestS3.x + 14, y: layout.probeRestS3.y + 28 }, to: rimPt, actionType: 'drag', targetLabel: dropLbl };
    }
    if (lab.dissStirPct < 70) {
      const stirPt = { x: rimPt.x + 26, y: rimPt.y - 12 };
      return { stepKey: 's3-stir', from: stirPt, to: stirPt, actionType: 'swirl', targetLabel: swirlLbl };
    }
    return null;
  }, [labMode, lab, layout, cupRimX, cupRimY, isAr, spatulaLoaded]);

  const completedStepsCount = [
    scene1CanAdvance,
    scene2CanAdvance,
    scene3CanAdvance,
    lab.submitted,
  ].filter(Boolean).length;

  const isZeroScrollBench = lab.scene !== 'scene4' && !lab.submitted;

  const liveTempValue =
    lab.scene === 'scene1'
      ? calCurrentTempC
      : lab.scene === 'scene2'
        ? neutCurrentTempC
        : dissCurrentTempC;

  const liveMetricPill = (() => {
    if (lab.scene === 'scene1') {
      if (lab.calRunDone) return `T_f ${calFit.tExtrapC.toFixed(1)}°C`;
      if (lab.calProbe !== 'out') return `${liveTempValue.toFixed(2)} °C`;
      return `${Math.round(lab.coldWaterMl + lab.warmWaterMl)}/100 mL`;
    }
    if (lab.scene === 'scene2') {
      if (lab.neutProbe !== 'out') return `${liveTempValue.toFixed(2)} °C`;
      return `${Math.round(lab.hclMl + lab.naohMl)}/100 mL`;
    }
    if (lab.scene === 'scene3') {
      if (lab.saltDumpedToCup && lab.dissProbe !== 'out') return `${liveTempValue.toFixed(2)} °C`;
      if (!lab.saltDumpedToCup) return `${balanceDisplay.formatted} g`;
      return `${Math.round(lab.dissStirPct)}%`;
    }
    return 'ΔH QC';
  })();

  const bannerNode = renderChemBidi(bannerText[lang], isAr, 'whitespace-nowrap font-lab-mono');

  const renderAsidePlotAndCards = (inModal = false) => (
    <div className={inModal ? 'space-y-3' : 'space-y-2.5'}>
      {lab.scene === 'scene1' && (
        <>
          <LiveTempTimePlotSVG
            testId={inModal ? 'cal-live-plot-modal' : 'cal-live-plot'}
            title={{ ar: 'منحنى المعايرة الحرارية T(t)', en: 'Calibration Curve T(t)' }}
            points={lab.calPoints}
            currentTimeSec={lab.calSimTimeSec}
            yMinC={20}
            yMaxC={45}
            accentColor="#EA580C"
            lang={lang}
          />
          <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
            <div className="text-xs font-extrabold text-slate-900">
              {isAr ? (
                <>
                  حساب ثابت المسعر <ChemText className="whitespace-nowrap font-lab-mono">C_cal (J/°C)</ChemText>
                </>
              ) : (
                'Calorimeter Constant C_cal (J/°C)'
              )}
            </div>
            <p
              dir={lab.calRunDone ? 'ltr' : undefined}
              className="text-[11px] font-lab-mono font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
            >
              {lab.calRunDone
                ? `T_f = ${calFit.tExtrapC.toFixed(2)} °C · C_cal ≈ ${experimentalCcal.toFixed(1)} J/°C`
                : isAr
                  ? 'أكمل خلط الماء البارد والساخن لتسجيل T_f'
                  : 'Complete cold + warm water run to record T_f'}
            </p>
            <InlineCalcCoach
              mode={labMode}
              lang={lang}
              testId={inModal ? 'thermo-ccal-coach-modal' : 'thermo-ccal-coach'}
              title={{
                ar: 'حساب ثابت المسعر',
                en: 'Calorimeter Constant',
              }}
              formula="C_cal = −(q_warm + q_cold) / ΔT_cold"
              defaultExpanded={lab.calRunDone}
              steps={[
                {
                  label: { ar: 'حرارة الماء الساخن والبارد', en: 'Heat exchanged (q)' },
                  expression: `T_f = ${lab.calRunDone ? calFit.tExtrapC.toFixed(2) : '—'} °C`,
                },
                {
                  label: { ar: 'ثابت المسعر التجريبي', en: 'Experimental C_cal' },
                  expression: `C_cal ≈ ${lab.calRunDone ? experimentalCcal.toFixed(1) : '—'} J/°C`,
                },
              ]}
              contextValues={[
                { label: 'c', value: String(WATER_SPECIFIC_HEAT) },
                { label: 'm_cold', value: (lab.coldWaterMl || CAL_COLD_VOLUME_ML).toFixed(1) },
                { label: 'm_warm', value: (lab.warmWaterMl || CAL_WARM_VOLUME_ML).toFixed(1) },
                ...(lab.calRunDone ? [{ label: 'T_f', value: calFit.tExtrapC.toFixed(2) }] : []),
              ]}
              onOpenCalculator={(vals, targetLabel) =>
                diagCtx?.openCalculator({
                  contextValues: vals,
                  applyTargetLabel: targetLabel,
                  onApplyResult: (formatted) =>
                    setLab((prev) => ({ ...prev, calUserCcalStr: formatted })),
                })
              }
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="decimal"
                data-testid={inModal ? 'thermo-ccal-input-modal' : 'thermo-ccal-input'}
                placeholder={isAr ? 'مثال: 28.0' : 'e.g. 28.0'}
                value={lab.calUserCcalStr}
                onChange={(e) => setLab((prev) => ({ ...prev, calUserCcalStr: e.target.value }))}
                className="flex-1 h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-lab-mono font-bold text-slate-900"
                dir="ltr"
              />
              <button
                type="button"
                aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                onClick={() =>
                  diagCtx?.openCalculator({
                    contextValues: calcContextValues,
                    applyTargetLabel: { ar: 'C_cal', en: 'C_cal' },
                    onApplyResult: (formatted) =>
                      setLab((prev) => ({ ...prev, calUserCcalStr: formatted })),
                  })
                }
                className="w-9 h-9 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Calculator className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid={inModal ? 'thermo-confirm-ccal-btn-modal' : 'thermo-confirm-ccal-btn'}
                disabled={!lab.calRunDone && mode === 'guided'}
                onClick={() => {
                  labAudio.playSuccess();
                  setLab((prev) => ({
                    ...prev,
                    calCcalConfirmed: true,
                    calSkipped: false,
                    calUserCcalStr: prev.calUserCcalStr.trim() || experimentalCcal.toFixed(1),
                  }));
                  setPlotDrawerOpen(false);
                }}
                className={`h-9 px-3 rounded-xl text-xs font-extrabold cursor-pointer ${
                  lab.calRunDone || mode === 'realistic'
                    ? 'bg-sky-600 hover:bg-sky-700 text-white'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {isAr ? 'تأكيد' : 'Confirm'}
              </button>
            </div>
            {mode === 'realistic' && !lab.calCcalConfirmed && (
              <button
                type="button"
                data-testid={inModal ? 'thermo-skip-cal-btn-modal' : 'thermo-skip-cal-btn'}
                onClick={() => {
                  setLab((prev) => ({
                    ...prev,
                    calSkipped: true,
                    calUserCcalStr: '0',
                  }));
                  setPlotDrawerOpen(false);
                  advanceToScene('scene2');
                }}
                className="w-full h-8 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-extrabold cursor-pointer"
              >
                {isAr ? 'تخطي المعايرة (C_cal = 0)' : 'Skip Calibration (Assume C_cal = 0)'}
              </button>
            )}
          </div>
        </>
      )}

      {lab.scene === 'scene2' && (
        <>
          <LiveTempTimePlotSVG
            testId={inModal ? 'neut-live-plot-modal' : 'neut-live-plot'}
            title={{ ar: 'التعادل الطارد (HCl + NaOH)', en: 'Exothermic Neutralization T(t)' }}
            points={lab.neutPoints}
            currentTimeSec={lab.neutSimTimeSec}
            yMinC={20}
            yMaxC={31}
            accentColor="#EA580C"
            lang={lang}
          />
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs font-bold text-slate-700 space-y-1">
            <div className="flex justify-between">
              <span>{isAr ? 'الحرارة الحالية' : 'Live Temp'}</span>
              <span dir="ltr" className="font-lab-mono text-orange-700 font-extrabold">
                {neutCurrentTempC.toFixed(2)} °C
              </span>
            </div>
            <div className="flex justify-between">
              <span>{isAr ? 'الزمن المحاكى' : 'Simulated Time'}</span>
              <span dir="ltr" className="font-lab-mono text-slate-900">
                {Math.round(lab.neutSimTimeSec)} / {RUN_DURATION_SEC} s
              </span>
            </div>
          </div>
        </>
      )}

      {lab.scene === 'scene3' && (
        <>
          <LiveTempTimePlotSVG
            testId={inModal ? 'diss-live-plot-modal' : 'diss-live-plot'}
            title={{ ar: 'الذوبان الماص (NH₄NO₃)', en: 'Endothermic Dissolution T(t)' }}
            points={lab.dissPoints}
            currentTimeSec={lab.dissSimTimeSec}
            yMinC={14}
            yMaxC={24}
            accentColor="#0284C7"
            lang={lang}
          />
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs font-bold text-slate-700 space-y-1">
            <div className="flex justify-between">
              <span>{isAr ? renderChemBidi('الهدف (NH₄NO₃)', true) : 'Target NH₄NO₃'}</span>
              <span dir="ltr" className="font-lab-mono text-slate-900">
                {DISS_TARGET_MASS_G.toFixed(4)} g (0.1000 mol)
              </span>
            </div>
            <div className="flex justify-between">
              <span>{isAr ? 'الحرارة الحالية' : 'Live Temp'}</span>
              <span dir="ltr" className="font-lab-mono text-sky-700 font-extrabold">
                {dissCurrentTempC.toFixed(2)} °C
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="calorimetry-thermochemistry-lab"
      data-lab-mode={labMode}
      className={
        isZeroScrollBench
          ? 'h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 select-none safe-area-lab lab-safe-scroll-landscape'
          : 'min-h-screen flex flex-col bg-slate-50 text-slate-900 safe-area-lab'
      }
    >
      {/* Compact Sticky Header + Scene Tabs + Pinned Instruction Bar */}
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
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 shrink-0" aria-hidden="true" />
              <h1 className="text-[11.5px] sm:text-sm font-extrabold text-slate-900 whitespace-nowrap">
                <span className="sm:hidden">{isAr ? 'المسعرية' : 'Calorimetry'}</span>
                <span className="hidden sm:inline">{isAr ? 'المسعرية والكيمياء الحرارية' : 'Calorimetry & ΔH'}</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LabModeToggle
              labMode={labMode}
              onLabModeChange={handleLabModeChange}
              compact
              testIdPrefix="thermo-mode-toggle"
            />
            <button
              type="button"
              data-testid="thermo-labpad-trigger"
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
              data-testid="thermo-reset-btn"
              onClick={handleReset}
              aria-label={isAr ? 'إعادة ضبط المختبر' : 'Reset laboratory'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Compact 4-Scene Step Tabs + Mobile Live Plot Overlay Trigger */}
        <div className="max-w-7xl mx-auto px-2 sm:px-4 pb-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            {SCENE_TABS.map((tab) => {
              const active = lab.scene === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`thermo-scene-tab-${tab.id}`}
                  onClick={() => advanceToScene(tab.id)}
                  className={`h-7 px-1.5 sm:px-2.5 rounded-lg text-[10.5px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full text-[9px] font-black inline-flex items-center justify-center ${
                      active ? 'bg-orange-400 text-slate-950' : 'bg-white text-slate-700'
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
            {isZeroScrollBench && (
              <button
                type="button"
                data-testid="thermo-plot-drawer-btn"
                onClick={() => {
                  labAudio.playClick();
                  setPlotDrawerOpen(true);
                }}
                aria-label={isAr ? 'فتح منحنى الحرارة' : 'Open temperature plot'}
                className={`lg:hidden h-7 px-1.5 sm:px-2 rounded-lg border text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                  (lab.scene === 'scene1' && lab.calRunDone && !lab.calCcalConfirmed) || isAnyRunActive
                    ? 'border-orange-400 bg-orange-50 text-orange-800 animate-pulse'
                    : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                }`}
              >
                <Activity className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{isAr ? 'المنحنى' : 'Plot'}</span>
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
          testId="thermo-guidance-banner"
          showMeTestId="thermo-show-me-btn"
          tone="sky"
          instruction={bannerNode}
          onShowMe={ghostCue ? handleShowMe : undefined}
          rightSlot={
            <>
              {!lab.submitted && (
                <span
                  dir="ltr"
                  data-testid="thermo-live-metric-pill"
                  className="px-1.5 py-0.5 rounded-md border border-slate-300 bg-white font-lab-mono text-[10px] font-extrabold text-slate-800 whitespace-nowrap"
                >
                  {liveMetricPill}
                </span>
              )}
              {lab.scene === 'scene1' && scene1CanAdvance && (
                <button
                  type="button"
                  data-testid="thermo-advance-scene2-btn"
                  onClick={() => advanceToScene('scene2')}
                  className="h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              )}
              {lab.scene === 'scene2' && scene2CanAdvance && (
                <button
                  type="button"
                  data-testid="thermo-advance-scene3-btn"
                  onClick={() => advanceToScene('scene3')}
                  className="h-6 px-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'التالي' : 'Next'}
                </button>
              )}
              {lab.scene === 'scene3' && scene3CanAdvance && (
                <button
                  type="button"
                  data-testid="thermo-advance-scene4-btn"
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
          data-testid="thermo-toast-banner"
          className={`fixed bottom-3 inset-x-3 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:max-w-md z-40 rounded-xl border px-3 py-2 text-[11.5px] font-extrabold shadow-lg text-center pointer-events-none ${
            toast.tone === 'warning'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : toast.tone === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-sky-300 bg-sky-50 text-sky-950'
          }`}
        >
          {renderChemBidi(toast.message[lang], isAr, 'font-lab-mono')}
        </div>
      )}

      {/* Mobile Live Plot & C_cal Overlay Drawer */}
      {isZeroScrollBench && plotDrawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setPlotDrawerOpen(false)}
        >
          <div
            data-testid="thermo-plot-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[86dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 shadow-xl p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-orange-600" aria-hidden="true" />
                {isAr ? 'منحنى الحرارة والبيانات' : 'Live Thermal Plot & Data'}
              </span>
              <button
                type="button"
                onClick={() => setPlotDrawerOpen(false)}
                aria-label={isAr ? 'إغلاق المنحنى' : 'Close plot'}
                className="w-7 h-7 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderAsidePlotAndCards(true)}
          </div>
        </div>
      )}

      <main
        className={
          isZeroScrollBench
            ? 'flex-1 min-h-0 w-full flex flex-col items-center justify-center p-1.5 sm:p-2.5 overflow-hidden'
            : 'flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-3 space-y-3'
        }
      >
        {/* SCENES 1–3: ZERO-SCROLL TACTILE BENCH + DESKTOP SIDE T(t) PLOT */}
        {lab.scene !== 'scene4' && !lab.submitted && (
          <section className="w-full h-full min-h-0 max-w-7xl flex flex-col lg:flex-row items-stretch justify-center gap-2.5">
            {/* Primary Tactile SVG Bench */}
            <div className="flex-1 min-h-0 rounded-2xl border border-slate-200 bg-[#F8FAFC] overflow-hidden shadow-xs flex items-center justify-center">
              <svg
                ref={svgRef}
                data-testid="thermo-workbench-svg"
                viewBox={`0 0 ${vb.width} ${vb.height}`}
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full block bg-slate-50 select-none touch-none"
                style={{ touchAction: 'none', userSelect: 'none' }}
              >
                <defs>
                  <linearGradient id="thermoWallGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F8FAFC" />
                    <stop offset="100%" stopColor="#EFF6FF" />
                  </linearGradient>
                  <linearGradient id="thermoBenchGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E2E8F0" />
                    <stop offset="100%" stopColor="#CBD5E1" />
                  </linearGradient>
                </defs>

                {/* Studio background & bench surface */}
                <rect x="0" y="0" width={vb.width} height={layout.benchY} fill="url(#thermoWallGrad)" />
                <rect
                  x="0"
                  y={layout.benchY}
                  width={vb.width}
                  height={vb.height - layout.benchY}
                  fill="url(#thermoBenchGrad)"
                />
                <line
                  x1="0"
                  y1={layout.benchY}
                  x2={vb.width}
                  y2={layout.benchY}
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                />

                {/* ========================================================= */}
                {/* SCENE 1: CALORIMETER ASSEMBLY & C_cal CALIBRATION         */}
                {/* ========================================================= */}
                {lab.scene === 'scene1' && (
                  <g data-testid="thermo-scene1-svg">
                    <CoffeeCupCalorimeterSVG
                      x={layout.cup.x}
                      y={layout.cup.y}
                      scale={layout.cup.scale}
                      lang={lang}
                      secondCupNested={lab.secondCupNested}
                      volumeMl={lab.coldWaterMl + lab.warmWaterMl}
                      temperatureC={calCurrentTempC}
                      lidClosed={lab.calLidClosed}
                      probePlacement={lab.calProbe}
                      stirPct={lab.calStirPct}
                      stirOffsetY={stirOffsetY}
                      highlightNestCup={mode === 'guided' && !lab.secondCupNested}
                      highlightRim={
                        mode === 'guided' &&
                        lab.secondCupNested &&
                        (lab.coldWaterMl < 45 || lab.warmWaterMl < 45)
                      }
                      highlightLidPort={mode === 'guided' && lab.calLidClosed && lab.calProbe === 'out'}
                      highlightStirrer={
                        mode === 'guided' &&
                        lab.warmWaterMl >= 45 &&
                        lab.calProbe !== 'out' &&
                        lab.calStirPct < 70
                      }
                      onStirPointerDown={(e) => startToolDrag('stirrer', e)}
                      onStirPointerMove={handleToolPointerMove}
                      onStirPointerUp={endToolDrag}
                      onLidToggle={() => setLab((prev) => ({ ...prev, calLidClosed: !prev.calLidClosed }))}
                    />

                    {/* Unassembled 2nd polystyrene foam cup */}
                    {!lab.secondCupNested && (
                      <g
                        data-testid="thermo-second-cup-tool"
                        transform={`translate(${
                          activeTool === 'nested-cup' && dragPos ? dragPos.x : layout.cupNestRest.x
                        }, ${
                          activeTool === 'nested-cup' && dragPos ? dragPos.y : layout.cupNestRest.y
                        })`}
                        onPointerDown={(e) => startToolDrag('nested-cup', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                        style={{ touchAction: 'none', userSelect: 'none' }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect x="-40" y="-44" width="80" height="86" fill="transparent" />
                        <path
                          d="M -28,-32 L 28,-32 L 21,28 Q 0,33 -21,28 Z"
                          fill="#FFFFFF"
                          stroke={mode === 'guided' ? '#0EA5E9' : '#94A3B8'}
                          strokeWidth="2.2"
                        />
                        <rect x="-30" y="-36" width="60" height="6" rx="3" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.2" />
                        <text x="0" y="45" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0F172A">
                          {isAr ? 'كوب عازل 2' : '2nd Foam Cup'}
                        </text>
                      </g>
                    )}

                    {/* Cold water cylinder (50 mL, 22.00 °C) */}
                    {lab.coldWaterMl < CAL_COLD_VOLUME_ML && (
                      <CylinderToolSVG
                        testId="thermo-cold-cyl-tool"
                        x={activeTool === 'cold-cyl' && dragPos ? dragPos.x : layout.coldCyl.x}
                        y={activeTool === 'cold-cyl' && dragPos ? dragPos.y : layout.coldCyl.y}
                        label="50 mL H₂O"
                        subLabel="22.00 °C"
                        liquidColor="#7DD3FC"
                        pouring={activeTool === 'cold-cyl'}
                        onPointerDown={(e) => startToolDrag('cold-cyl', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    {/* Warm water beaker on hotplate (50 mL, 62.00 °C) */}
                    {lab.warmWaterMl < CAL_WARM_VOLUME_ML && (
                      <WarmBeakerToolSVG
                        x={activeTool === 'warm-beaker' && dragPos ? dragPos.x : layout.warmBeaker.x}
                        y={activeTool === 'warm-beaker' && dragPos ? dragPos.y : layout.warmBeaker.y}
                        lang={lang}
                        tempC={getWarmBeakerTempAfterDelay(lab.warmWaterDelaySec)}
                        pouring={activeTool === 'warm-beaker'}
                        onPointerDown={(e) => startToolDrag('warm-beaker', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    {/* Removable Insulating Lid */}
                    {!lab.calLidClosed && (
                      <LidToolSVG
                        x={activeTool === 'lid' && dragPos ? dragPos.x : layout.lidRest.x}
                        y={activeTool === 'lid' && dragPos ? dragPos.y : layout.lidRest.y}
                        lang={lang}
                        onPointerDown={(e) => startToolDrag('lid', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    {/* Digital Thermometer Probe */}
                    <DigitalThermometerSVG
                      x={activeTool === 'probe' && dragPos ? dragPos.x : layout.probeRest.x}
                      y={activeTool === 'probe' && dragPos ? dragPos.y : layout.probeRest.y}
                      lang={lang}
                      temperatureC={calCurrentTempC}
                      trend={activeTrend}
                      probePlacement={lab.calProbe}
                      highlight={mode === 'guided' && lab.calLidClosed && lab.calProbe === 'out'}
                      onPointerDown={(e) => startToolDrag('probe', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />
                  </g>
                )}

                {/* ========================================================= */}
                {/* SCENE 2: EXOTHERMIC NEUTRALIZATION (HCl + NaOH)           */}
                {/* ========================================================= */}
                {lab.scene === 'scene2' && (
                  <g data-testid="thermo-scene2-svg">
                    <CoffeeCupCalorimeterSVG
                      x={layout.cup.x}
                      y={layout.cup.y}
                      scale={layout.cup.scale}
                      lang={lang}
                      secondCupNested={lab.secondCupNested}
                      volumeMl={lab.hclMl + lab.naohMl}
                      temperatureC={neutCurrentTempC}
                      lidClosed={lab.neutLidClosed}
                      probePlacement={lab.neutProbe}
                      stirPct={lab.neutStirPct}
                      stirOffsetY={stirOffsetY}
                      liquidTint="acid-base"
                      highlightRim={mode === 'guided' && (lab.hclMl < 45 || lab.naohMl < 45)}
                      highlightLidPort={mode === 'guided' && lab.neutLidClosed && lab.neutProbe === 'out'}
                      highlightStirrer={
                        mode === 'guided' &&
                        lab.naohMl >= 45 &&
                        lab.neutProbe !== 'out' &&
                        lab.neutStirPct < 70
                      }
                      onStirPointerDown={(e) => startToolDrag('stirrer', e)}
                      onStirPointerMove={handleToolPointerMove}
                      onStirPointerUp={endToolDrag}
                      onLidToggle={() => setLab((prev) => ({ ...prev, neutLidClosed: !prev.neutLidClosed }))}
                    />

                    {lab.hclMl < NEUT_VOLUME_HCL_ML && (
                      <CylinderToolSVG
                        testId="thermo-hcl-cyl-tool"
                        x={activeTool === 'hcl-cyl' && dragPos ? dragPos.x : layout.hclCyl.x}
                        y={activeTool === 'hcl-cyl' && dragPos ? dragPos.y : layout.hclCyl.y}
                        label="1.0 M HCl"
                        subLabel="50.0 mL"
                        liquidColor="#FCA5A5"
                        pouring={activeTool === 'hcl-cyl'}
                        onPointerDown={(e) => startToolDrag('hcl-cyl', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    {lab.naohMl < NEUT_VOLUME_NAOH_ML && (
                      <CylinderToolSVG
                        testId="thermo-naoh-cyl-tool"
                        x={activeTool === 'naoh-cyl' && dragPos ? dragPos.x : layout.naohCyl.x}
                        y={activeTool === 'naoh-cyl' && dragPos ? dragPos.y : layout.naohCyl.y}
                        label="1.0 M NaOH"
                        subLabel="50.0 mL"
                        liquidColor="#93C5FD"
                        pouring={activeTool === 'naoh-cyl'}
                        onPointerDown={(e) => startToolDrag('naoh-cyl', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    {!lab.neutLidClosed && (
                      <LidToolSVG
                        x={activeTool === 'lid' && dragPos ? dragPos.x : layout.lidRest.x}
                        y={activeTool === 'lid' && dragPos ? dragPos.y : layout.lidRest.y}
                        lang={lang}
                        onPointerDown={(e) => startToolDrag('lid', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    <DigitalThermometerSVG
                      x={activeTool === 'probe' && dragPos ? dragPos.x : layout.probeRest.x}
                      y={activeTool === 'probe' && dragPos ? dragPos.y : layout.probeRest.y}
                      lang={lang}
                      temperatureC={neutCurrentTempC}
                      trend={activeTrend}
                      probePlacement={lab.neutProbe}
                      highlight={mode === 'guided' && lab.neutLidClosed && lab.neutProbe === 'out'}
                      onPointerDown={(e) => startToolDrag('probe', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />
                  </g>
                )}

                {/* ========================================================= */}
                {/* SCENE 3: ENDOTHERMIC DISSOLUTION (NH4NO3 + BALANCE)       */}
                {/* ========================================================= */}
                {lab.scene === 'scene3' && (
                  <g data-testid="thermo-scene3-svg">
                    {/* Reused AnalyticalBalanceSVG with white NH4NO3 crystals */}
                    <AnalyticalBalanceSVG
                      x={layout.balance.x}
                      y={layout.balance.y}
                      scale={layout.balance.scale}
                      lang={lang}
                      displayMassFormatted={balanceDisplay.formatted}
                      isStable={balanceDisplay.isStable}
                      isTared={lab.isTared}
                      shieldOpen={lab.shieldOpen}
                      boatOnPan={lab.boatOnPan && !lab.saltDumpedToCup}
                      crystalsGrams={lab.saltAddedGrams}
                      crystalColor="white"
                      crystalScaleMaxG={8.4}
                      onToggleShield={(open) => setLab((prev) => ({ ...prev, shieldOpen: open }))}
                      onTare={() => {
                        labAudio.playClick();
                        setLab((prev) => ({ ...prev, isTared: true }));
                      }}
                      highlightShield={mode === 'guided' && !lab.shieldOpen && !lab.boatOnPan}
                      highlightPan={mode === 'guided' && lab.shieldOpen && !lab.boatOnPan}
                      highlightTare={mode === 'guided' && lab.boatOnPan && !lab.isTared}
                    />

                    {/* NH4NO3 reagent jar */}
                    <g
                      data-testid="thermo-nh4no3-jar"
                      transform={`translate(${layout.saltJar.x}, ${layout.saltJar.y})`}
                    >
                      <rect x="0" y="10" width="56" height="62" rx="8" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.8" />
                      <rect x="10" y="0" width="36" height="12" rx="3" fill="#0284C7" />
                      <rect x="4" y="26" width="48" height="32" rx="4" fill="#F1F5F9" stroke="#CBD5E1" />
                      <text x="28" y="42" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0F172A" direction="ltr">
                        NH₄NO₃
                      </text>
                      <text x="28" y="53" textAnchor="middle" fontSize="7" fontWeight="700" fill="#475569" direction="ltr">
                        80.04 g/mol
                      </text>
                    </g>

                    {/* Empty Boat (before placing on pan) */}
                    {!lab.boatOnPan && !lab.saltDumpedToCup && (
                      <g
                        data-testid="thermo-weighing-boat-tool"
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
                        <rect x="-38" y="-22" width="76" height="44" fill="transparent" />
                        <path d="M -28,-4 L 28,-4 L 20,7 L -20,7 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.8" />
                        <text x="0" y="20" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0F172A">
                          {isAr ? 'قارب وزن' : 'Boat'}
                        </text>
                      </g>
                    )}

                    {/* Filled Boat Dump Handle (ready once salt weighed & shield closed or in Realistic) */}
                    {lab.boatOnPan && !lab.saltDumpedToCup && lab.saltAddedGrams >= 1.5 && (
                      <g
                        data-testid="thermo-boat-dump-tool"
                        transform={`translate(${
                          activeTool === 'boat-dump' && dragPos ? dragPos.x : layout.boatRest.x
                        }, ${
                          activeTool === 'boat-dump' && dragPos ? dragPos.y : layout.boatRest.y
                        })`}
                        onPointerDown={(e) => startToolDrag('boat-dump', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                        style={{ touchAction: 'none', userSelect: 'none' }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect x="-42" y="-24" width="84" height="48" fill="transparent" />
                        <path d="M -30,-4 L 30,-4 L 22,7 L -22,7 Z" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="2.2" />
                        <path d="M -18,-4 Q 0,-18 18,-4 Z" fill="#E2E8F0" stroke="#94A3B8" />
                        <text x="0" y="21" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0369A1">
                          {isAr ? 'اسحب للمسعر' : 'Dump in Cup'}
                        </text>
                      </g>
                    )}

                    {/* Spatula */}
                    {!lab.saltDumpedToCup && (
                      <g
                        data-testid="thermo-spatula-tool"
                        transform={`translate(${
                          activeTool === 'spatula' && dragPos ? dragPos.x : layout.spatulaRest.x
                        }, ${
                          activeTool === 'spatula' && dragPos ? dragPos.y : layout.spatulaRest.y
                        })`}
                        onPointerDown={(e) => startToolDrag('spatula', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                        style={{ touchAction: 'none', userSelect: 'none' }}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <rect x="-40" y="-24" width="80" height="48" fill="transparent" />
                        <path d="M -30,-3 L -10,-4 L 32,-3 L 32,3 L -10,4 L -30,3 Z" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
                        <rect x="6" y="-5" width="28" height="10" rx="4" fill="#1E293B" />
                        {spatulaLoaded && <path d="M -29,-3 Q -21,-11 -13,-3 Z" fill="#F8FAFC" stroke="#94A3B8" />}
                        <text x="0" y="19" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#0F172A">
                          {isAr ? 'ملعقة سكب' : 'Spatula'}
                        </text>
                      </g>
                    )}

                    {/* Calorimeter pre-filled with 100.0 mL distilled water */}
                    <CoffeeCupCalorimeterSVG
                      x={layout.cupS3.x}
                      y={layout.cupS3.y}
                      scale={layout.cupS3.scale}
                      lang={lang}
                      secondCupNested={lab.secondCupNested}
                      volumeMl={lab.dissWaterMl}
                      temperatureC={dissCurrentTempC}
                      lidClosed={lab.dissLidClosed}
                      probePlacement={lab.dissProbe}
                      stirPct={lab.dissStirPct}
                      stirOffsetY={stirOffsetY}
                      liquidTint="salt"
                      showUndissolvedCrystals={lab.saltDumpedToCup}
                      highlightRim={mode === 'guided' && !lab.saltDumpedToCup && lab.saltAddedGrams >= 7.8}
                      highlightLidPort={mode === 'guided' && lab.dissLidClosed && lab.dissProbe === 'out'}
                      highlightStirrer={
                        mode === 'guided' &&
                        lab.saltDumpedToCup &&
                        lab.dissProbe !== 'out' &&
                        lab.dissStirPct < 70
                      }
                      onStirPointerDown={(e) => startToolDrag('stirrer', e)}
                      onStirPointerMove={handleToolPointerMove}
                      onStirPointerUp={endToolDrag}
                      onLidToggle={() => setLab((prev) => ({ ...prev, dissLidClosed: !prev.dissLidClosed }))}
                    />

                    {!lab.dissLidClosed && (
                      <LidToolSVG
                        x={activeTool === 'lid' && dragPos ? dragPos.x : layout.lidRestS3.x}
                        y={activeTool === 'lid' && dragPos ? dragPos.y : layout.lidRestS3.y}
                        lang={lang}
                        onPointerDown={(e) => startToolDrag('lid', e)}
                        onPointerMove={handleToolPointerMove}
                        onPointerUp={endToolDrag}
                      />
                    )}

                    <DigitalThermometerSVG
                      x={activeTool === 'probe' && dragPos ? dragPos.x : layout.probeRestS3.x}
                      y={activeTool === 'probe' && dragPos ? dragPos.y : layout.probeRestS3.y}
                      lang={lang}
                      temperatureC={dissCurrentTempC}
                      trend={activeTrend}
                      probePlacement={lab.dissProbe}
                      highlight={mode === 'guided' && lab.dissLidClosed && lab.dissProbe === 'out'}
                      onPointerDown={(e) => startToolDrag('probe', e)}
                      onPointerMove={handleToolPointerMove}
                      onPointerUp={endToolDrag}
                    />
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
                  testId="thermo-ghost-drag-cue"
                />
              </svg>
            </div>

            {/* Mobile Compact Confirmation Chip (when Scene 1 calibration finishes or Exam Mode skip) */}
            {lab.scene === 'scene1' && (lab.calRunDone || mode === 'realistic') && !lab.calCcalConfirmed && (
              <div className="lg:hidden shrink-0 rounded-xl border border-orange-200 bg-orange-50/95 px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-orange-950 truncate">
                  {lab.calRunDone
                    ? isAr
                      ? <>اكتملت المعايرة: <ChemText className="whitespace-nowrap font-lab-mono">{`C_cal ≈ ${experimentalCcal.toFixed(1)} J/°C`}</ChemText></>
                      : `Run done: C_cal ≈ ${experimentalCcal.toFixed(1)} J/°C`
                    : isAr
                      ? 'يمكنك فتح المنحنى لإدخال ثابت المسعر أو تخطيه'
                      : 'Open Plot to confirm or skip C_cal'}
                </span>
                <button
                  type="button"
                  onClick={() => setPlotDrawerOpen(true)}
                  className="h-7 px-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[10.5px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isAr ? 'فتح المنحنى' : 'Open Plot'}
                </button>
              </div>
            )}

            {/* Desktop Side Live Temperature vs. Time Chart & Calibration Check */}
            <aside className="hidden lg:flex lg:flex-col lg:w-80 xl:w-96 shrink-0 overflow-y-auto">
              {renderAsidePlotAndCards(false)}
            </aside>
          </section>
        )}

        {/* SCENE 4: INTERACTIVE BACK-EXTRAPOLATION & ΔH SIGN CHECK */}
        {lab.scene === 'scene4' && !lab.submitted && (
          <section data-testid="thermo-scene4-panel" className="space-y-4">
            {(() => {
              const neutPlotPoints =
                lab.neutPoints.length >= 30
                  ? lab.neutPoints
                  : buildNeutralizationCurve({
                      ...lab,
                      secondCupNested: true,
                      neutLidClosed: true,
                      neutProbe: 'mid',
                    }).points;
              const dissPlotPoints =
                lab.dissPoints.length >= 30
                  ? lab.dissPoints
                  : buildDissolutionCurve({
                      ...lab,
                      secondCupNested: true,
                      dissLidClosed: true,
                      dissProbe: 'mid',
                      saltAddedGrams: DISS_TARGET_MASS_G,
                      isTared: true,
                    }).points;
              const neutDisplayFit = computeBackExtrapolation(
                neutPlotPoints,
                lab.neutT1Sec,
                lab.neutT2Sec,
                MIXING_T0_SEC
              );
              const dissDisplayFit = computeBackExtrapolation(
                dissPlotPoints,
                lab.dissT1Sec,
                lab.dissT2Sec,
                MIXING_T0_SEC
              );
              return (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                    <LiveTempTimePlotSVG
                      testId="scene4-neut-plot"
                      title={{
                        ar: 'استقراء منحنى التعادل (اسحب النقطتين)',
                        en: 'Neutralization Back-Extrapolation (Drag Anchors)',
                      }}
                      points={neutPlotPoints}
                      yMinC={20}
                      yMaxC={31}
                      accentColor="#EA580C"
                      interactiveExtrapolation
                      t1Sec={lab.neutT1Sec}
                      t2Sec={lab.neutT2Sec}
                      onChangeTailAnchors={(t1, t2) =>
                        setLab((prev) => ({ ...prev, neutT1Sec: t1, neutT2Sec: t2 }))
                      }
                      lang={lang}
                    />
                    <div className="flex flex-wrap items-center justify-between text-[11px] font-bold text-slate-600 px-1">
                      <span>{isAr ? <>التفاعل الطارد: <ChemText>HCl + NaOH</ChemText></> : 'Exothermic: HCl + NaOH'}</span>
                      <span dir="ltr" className="font-lab-mono text-orange-700">
                        ΔT = {neutDisplayFit.deltaTC >= 0 ? '+' : ''}
                        {neutDisplayFit.deltaTC.toFixed(2)} °C
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                    <LiveTempTimePlotSVG
                      testId="scene4-diss-plot"
                      title={{
                        ar: 'استقراء منحنى الذوبان (اسحب النقطتين)',
                        en: 'Dissolution Back-Extrapolation (Drag Anchors)',
                      }}
                      points={dissPlotPoints}
                      yMinC={14}
                      yMaxC={24}
                      accentColor="#0284C7"
                      interactiveExtrapolation
                      t1Sec={lab.dissT1Sec}
                      t2Sec={lab.dissT2Sec}
                      onChangeTailAnchors={(t1, t2) =>
                        setLab((prev) => ({ ...prev, dissT1Sec: t1, dissT2Sec: t2 }))
                      }
                      lang={lang}
                    />
                    <div className="flex flex-wrap items-center justify-between text-[11px] font-bold text-slate-600 px-1">
                      <span>{isAr ? <>الذوبان الماص: <ChemText>NH₄NO₃</ChemText></> : 'Endothermic: NH₄NO₃'}</span>
                      <span dir="ltr" className="font-lab-mono text-sky-700">
                        ΔT = {dissDisplayFit.deltaTC >= 0 ? '+' : ''}
                        {dissDisplayFit.deltaTC.toFixed(2)} °C
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Enthalpy Calculation Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <button
                type="button"
                onClick={() => setFormulaOpen((v) => !v)}
                className="w-full flex items-center justify-between gap-2 text-start cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900">
                  <Calculator className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr
                      ? 'حساب الإنثالبي القياسي ΔH (تذكّر الإشارة السالبة والموجبة!)'
                      : 'Calculate Standard Enthalpy ΔH (Include Explicit + / − Sign!)'}
                  </span>
                </div>
                {formulaOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <InlineCalcCoach
                    mode={labMode}
                    lang={lang}
                    testId="thermo-neut-coach"
                    title={{
                      ar: 'مدرّب ΔH_neut (طارد)',
                      en: 'ΔH_neut Coach (Exothermic)',
                    }}
                    formula="ΔH = −(m·c·ΔT + C_cal·ΔT) / n"
                    defaultExpanded={formulaOpen}
                    steps={[
                      {
                        label: { ar: 'المعطيات المقاسة', en: 'Measured terms' },
                        expression: `m=${NEUT_SOLUTION_MASS_G.toFixed(1)} g · C_cal=${evaluation.usedCcal.toFixed(1)} J/°C`,
                      },
                      {
                        label: { ar: 'عدد مولات الماء المتكوّنة', en: 'Moles reacted' },
                        expression: `n = ${NEUT_MOLES.toFixed(4)} mol`,
                      },
                      {
                        label: { ar: 'تفاعل طارد للحرارة ⇒ إشارة سالبة (−)', en: 'Exothermic ⇒ negative (−) sign' },
                        expression: `ΔH_neut ≈ ${evaluation.computedDeltaHNeutKj.toFixed(2)} kJ/mol`,
                      },
                    ]}
                    contextValues={[
                      { label: 'm', value: NEUT_SOLUTION_MASS_G.toFixed(1) },
                      { label: 'c', value: String(WATER_SPECIFIC_HEAT) },
                      { label: 'C_cal', value: evaluation.usedCcal.toFixed(1) },
                      { label: 'n', value: NEUT_MOLES.toFixed(4) },
                    ]}
                    onOpenCalculator={(vals, targetLabel) =>
                      diagCtx?.openCalculator({
                        contextValues: vals,
                        applyTargetLabel: targetLabel,
                        onApplyResult: (formatted) =>
                          setLab((prev) => ({ ...prev, deltaHNeutInputStr: formatted })),
                      })
                    }
                  />
                  <label className="space-y-1 block">
                    <span className="text-xs font-extrabold text-slate-800">
                      {isAr ? (
                        <>
                          ΔH للتعادل (طارد للحرارة ·{' '}
                          <span dir="ltr" className="inline-block font-lab-mono">
                            kJ/mol
                          </span>
                          )
                        </>
                      ) : (
                        'ΔH_neut Exothermic (kJ/mol, use −)'
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        data-testid="thermo-input-neut"
                        dir="ltr"
                        placeholder="-57.30"
                        value={lab.deltaHNeutInputStr}
                        onChange={(e) => setLab((prev) => ({ ...prev, deltaHNeutInputStr: e.target.value }))}
                        className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white font-lab-mono text-sm font-bold text-slate-900"
                      />
                      <button
                        type="button"
                        data-testid="thermo-calc-neut-btn"
                        aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                        onClick={() =>
                          diagCtx?.openCalculator({
                            contextValues: calcContextValues,
                            applyTargetLabel: { ar: 'ΔH_neut', en: 'ΔH_neut' },
                            onApplyResult: (formatted) =>
                              setLab((prev) => ({ ...prev, deltaHNeutInputStr: formatted })),
                          })
                        }
                        className="w-10 h-10 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Calculator className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </label>
                </div>

                <div className="space-y-2">
                  <InlineCalcCoach
                    mode={labMode}
                    lang={lang}
                    testId="thermo-sol-coach"
                    title={{
                      ar: 'مدرّب ΔH_sol (ماص)',
                      en: 'ΔH_sol Coach (Endothermic)',
                    }}
                    formula="ΔH = −(m·c·ΔT + C_cal·ΔT) / n"
                    defaultExpanded={formulaOpen}
                    steps={[
                      {
                        label: { ar: 'المعطيات المقاسة', en: 'Measured terms' },
                        expression: `m=${DISS_SOLUTION_MASS_G.toFixed(1)} g · C_cal=${evaluation.usedCcal.toFixed(1)} J/°C`,
                      },
                      {
                        label: { ar: 'مولات NH₄NO₃ الذائبة', en: 'Moles dissolved' },
                        expression: 'n = 0.1000 mol',
                      },
                      {
                        label: { ar: 'تفاعل ماص للحرارة (ΔT سالب) ⇒ إشارة موجبة (+)', en: 'Endothermic (ΔT < 0) ⇒ positive (+) sign' },
                        expression: `ΔH_sol ≈ +${Math.abs(evaluation.computedDeltaHSolKj).toFixed(2)} kJ/mol`,
                      },
                    ]}
                    contextValues={[
                      { label: 'm', value: DISS_SOLUTION_MASS_G.toFixed(1) },
                      { label: 'c', value: String(WATER_SPECIFIC_HEAT) },
                      { label: 'C_cal', value: evaluation.usedCcal.toFixed(1) },
                      { label: 'n', value: '0.1000' },
                    ]}
                    onOpenCalculator={(vals, targetLabel) =>
                      diagCtx?.openCalculator({
                        contextValues: vals,
                        applyTargetLabel: targetLabel,
                        onApplyResult: (formatted) =>
                          setLab((prev) => ({ ...prev, deltaHSolInputStr: formatted })),
                      })
                    }
                  />
                  <label className="space-y-1 block">
                    <span className="text-xs font-extrabold text-slate-800">
                      {isAr ? (
                        <>
                          ΔH للذوبان (ماص للحرارة ·{' '}
                          <span dir="ltr" className="inline-block font-lab-mono">
                            kJ/mol
                          </span>
                          )
                        </>
                      ) : (
                        'ΔH_sol Endothermic (kJ/mol, use +)'
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        data-testid="thermo-input-sol"
                        dir="ltr"
                        placeholder="+25.70"
                        value={lab.deltaHSolInputStr}
                        onChange={(e) => setLab((prev) => ({ ...prev, deltaHSolInputStr: e.target.value }))}
                        className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white font-lab-mono text-sm font-bold text-slate-900"
                      />
                      <button
                        type="button"
                        data-testid="thermo-calc-sol-btn"
                        aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                        onClick={() =>
                          diagCtx?.openCalculator({
                            contextValues: calcContextValues,
                            applyTargetLabel: { ar: 'ΔH_sol', en: 'ΔH_sol' },
                            onApplyResult: (formatted) =>
                              setLab((prev) => ({ ...prev, deltaHSolInputStr: formatted })),
                          })
                        }
                        className="w-10 h-10 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Calculator className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="thermo-submit-qc-btn"
                  onClick={handleSubmitFinal}
                  className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isAr
                      ? 'اعتماد قيم ΔH وتقرير الجودة النهائي'
                      : 'Submit ΔH Values & QC Autopsy'}
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* FINAL DEBRIEF & POST-LAB AUTOPSY */}
        {lab.submitted && (
          <section
            data-testid="thermo-final-results-panel"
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
                    data-testid="thermo-verdict-badge"
                    className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold ${
                      evaluation.passed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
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
                          ±{THERMO_QC_TOLERANCE_PCT.toFixed(1)}%
                        </ChemText>
                      </>
                    ) : (
                      `Acceptance Tolerance: ±${THERMO_QC_TOLERANCE_PCT.toFixed(1)}%`
                    )}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {evaluation.passed
                    ? isAr
                      ? 'نجاح المعايرة الحرارية وحساب ΔH بدقة'
                      : 'Calorimetry Calibration & ΔH Determination Passed'
                    : isAr
                      ? 'انحراف حراري أو خطأ إجرائي — راجع التشريح المخبري'
                      : 'Thermal Loss or Calculation Deviation — Review Autopsy'}
                </h2>
              </div>

              <div className="text-center rounded-xl bg-white/90 border border-slate-200 px-4 py-2">
                <div className="text-[10px] font-bold text-slate-500">
                  {isAr ? 'الدرجة' : 'Score'}
                </div>
                <div
                  dir="ltr"
                  data-testid="thermo-final-score"
                  className="font-lab-mono text-2xl font-black text-slate-900"
                >
                  {evaluation.score}%
                </div>
              </div>
            </div>

            <ChemPostLabAutopsy
              evaluation={{ passed: evaluation.passed, findings: evaluation.findings }}
              mode={mode}
              lang={lang}
              hintsUsedCount={diagCtx?.hintsUsedCount ?? 0}
              comparisonCards={autopsyCards}
              workedCalculations={
                (!evaluation.neutInSpec || !evaluation.solInSpec) && (
                  <>
                    {!evaluation.neutInSpec && (
                      <InlineCalcCoach
                        mode={labMode}
                        lang={lang}
                        forceShowPostSubmit
                        defaultExpanded
                        testId="thermo-autopsy-neut-coach"
                        title={{
                          ar: 'مراجعة حساب ΔH_neut',
                          en: 'Worked ΔH_neut Calculation',
                        }}
                        formula="ΔH = −(m·c·ΔT + C_cal·ΔT) / n"
                        steps={[
                          {
                            label: { ar: 'القيمة الحرارية الصحيحة (طارد)', en: 'Expected exothermic value' },
                            expression: `C_cal=${evaluation.usedCcal.toFixed(1)} · n=${NEUT_MOLES.toFixed(4)} ⇒ ${evaluation.computedDeltaHNeutKj.toFixed(2)} kJ/mol`,
                          },
                        ]}
                      />
                    )}
                    {!evaluation.solInSpec && (
                      <InlineCalcCoach
                        mode={labMode}
                        lang={lang}
                        forceShowPostSubmit
                        defaultExpanded
                        testId="thermo-autopsy-sol-coach"
                        title={{
                          ar: 'مراجعة حساب ΔH_sol',
                          en: 'Worked ΔH_sol Calculation',
                        }}
                        formula="ΔH = −(m·c·ΔT + C_cal·ΔT) / n"
                        steps={[
                          {
                            label: { ar: 'القيمة الحرارية الصحيحة (ماص)', en: 'Expected endothermic value' },
                            expression: `C_cal=${evaluation.usedCcal.toFixed(1)} · n=0.1000 ⇒ +${Math.abs(evaluation.computedDeltaHSolKj).toFixed(2)} kJ/mol`,
                          },
                        ]}
                      />
                    )}
                  </>
                )
              }
              flawlessTitle={{
                ar: 'تجربة مسعرية مثالية',
                en: 'Flawless Calorimetry Execution',
              }}
              flawlessDescription={{
                ar: 'نفّذت العزل المزدوج ومعايرة C_cal والاستقراء الخطي العكسي وحساب الإشارات الحرارية بدقة ضمن ±3.0%.',
                en: 'Double-cup insulation, C_cal calibration, back-extrapolation, and ΔH signs passed within ±3.0% QC limits.',
              }}
            />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                data-testid="thermo-retry-btn"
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

        {/* Reality Bridge Card — Shown ONLY in Scene 4 (locked in Exam Mode until submission) */}
        {lab.scene === 'scene4' && (
          <ThermoRealityBridgeCard lang={lang} mode={mode} submitted={lab.submitted} />
        )}
      </main>

      <UnifiedLabPadModal
        open={labPadOpen}
        labId="calorimetry-thermochemistry"
        onClose={() => setLabPadOpen(false)}
        mode={mode}
        testId="thermo-labpad-modal"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Local Bench Tool SVGs                                                      */
/* -------------------------------------------------------------------------- */

const CylinderToolSVG: React.FC<{
  testId: string;
  x: number;
  y: number;
  label: string;
  subLabel: string;
  liquidColor: string;
  pouring: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({
  testId,
  x,
  y,
  label,
  subLabel,
  liquidColor,
  pouring,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x}, ${y}) rotate(${pouring ? 42 : 0})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    style={{ touchAction: 'none', userSelect: 'none' }}
    className="cursor-grab active:cursor-grabbing"
  >
    <rect x="-28" y="-56" width="56" height="112" fill="transparent" />
    {/* Graduated glass body */}
    <rect x="-12" y="-44" width="24" height="78" rx="3" fill="rgba(248,250,252,0.9)" stroke="#475569" strokeWidth="1.6" />
    <rect x="-10" y="-12" width="20" height="44" rx="2" fill={liquidColor} fillOpacity="0.65" />
    {/* Base */}
    <rect x="-20" y="34" width="40" height="6" rx="2" fill="#64748B" />
    {pouring && <path d="M 10,-42 Q 26,-32 32,-10" fill="none" stroke={liquidColor} strokeWidth="3" strokeLinecap="round" />}
    <text x="0" y="52" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#0F172A" direction="ltr">
      {label}
    </text>
    <text x="0" y="63" textAnchor="middle" fontSize="8" fontWeight="700" fill="#475569" direction="ltr">
      {subLabel}
    </text>
  </g>
);

const WarmBeakerToolSVG: React.FC<{
  x: number;
  y: number;
  lang: 'ar' | 'en';
  tempC: number;
  pouring: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang, tempC, pouring, onPointerDown, onPointerMove, onPointerUp }) => (
  <g
    data-testid="thermo-warm-beaker-tool"
    transform={`translate(${x}, ${y}) rotate(${pouring ? -42 : 0})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    style={{ touchAction: 'none', userSelect: 'none' }}
    className="cursor-grab active:cursor-grabbing"
  >
    <rect x="-34" y="-44" width="68" height="92" fill="transparent" />
    {/* Hotplate base indicator */}
    <rect x="-30" y="28" width="60" height="10" rx="3" fill="#334155" />
    <line x1="-18" y1="28" x2="18" y2="28" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" />
    {/* Glass beaker */}
    <path d="M -22,-28 L 22,-28 L 21,22 Q 21,26 16,26 L -16,26 Q -21,26 -21,22 Z" fill="rgba(254,215,170,0.45)" stroke="#64748B" strokeWidth="1.8" />
    <rect x="-19" y="-2" width="38" height="26" rx="2" fill="rgba(251,146,60,0.42)" />
    {/* Heat steam curls */}
    <path d="M -8,-34 Q -11,-42 -6,-48" fill="none" stroke="#EA580C" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M 6,-34 Q 10,-42 5,-48" fill="none" stroke="#F97316" strokeWidth="1.5" strokeLinecap="round" />
    <text x="0" y="14" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#9A3412" direction="ltr">
      {tempC.toFixed(1)}°C
    </text>
    <text x="0" y="50" textAnchor="middle" fontSize="9.2" fontWeight="800" fill="#0F172A">
      {lang === 'ar' ? 'ماء ساخن' : 'Warm Water'}
    </text>
  </g>
);

const LidToolSVG: React.FC<{
  x: number;
  y: number;
  lang: 'ar' | 'en';
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({ x, y, lang, onPointerDown, onPointerMove, onPointerUp }) => (
  <g
    data-testid="thermo-lid-tool"
    transform={`translate(${x}, ${y})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    style={{ touchAction: 'none', userSelect: 'none' }}
    className="cursor-grab active:cursor-grabbing"
  >
    <rect x="-54" y="-20" width="108" height="48" fill="transparent" />
    <path d="M -46,6 L 46,6 L 42,-8 Q 0,-12 -42,-8 Z" fill="#334155" stroke="#0F172A" strokeWidth="1.6" />
    <ellipse cx="-18" cy="-4" rx="5.5" ry="2.2" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
    <ellipse cx="18" cy="-4" rx="5.5" ry="2.2" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
    <text x="0" y="21" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0F172A">
      {lang === 'ar' ? 'غطاء عازل' : 'Insulated Lid'}
    </text>
  </g>
);

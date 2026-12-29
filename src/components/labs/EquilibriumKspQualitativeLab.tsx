import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  ScrollText,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type { LocalizedText } from '../../types/lab';
import {
  toLabMode,
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { LabModeToggle } from '../common/LabModeToggle';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  ChemPostLabAutopsy,
  type AutopsyComparisonCard,
} from '../chem/ChemPrimitives';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { getSvgPoint, type SvgCoordinatePoint } from '../chem/chemEngine';
import {
  ALL_CATIONS,
  applyDropToCobaltTube,
  applyDropToGroup1,
  applyDropToGroup2,
  createInitialQualState,
  decantGroup1,
  decantGroup2Cu,
  evaluateQualLab,
  getCobaltColor,
  getGroup1TubeVisuals,
  getGroup2TubeVisuals,
  heatGroup1Tube,
  measurePhStrip,
  spinCentrifuge,
  stepCobaltThermalBath,
  type CationId,
  type QualLabState,
  type QualSceneId,
  type ReagentId,
} from '../chem/qualitativeEngine';
import {
  DraggablePhStripSVG,
  DropperBottleSVG,
  DualThermalBathSVG,
  MiniCentrifugeSVG,
  QualitativeTestTubeSVG,
  QualRealityBridgeCard,
} from '../chem/QualitativePrimitives';
import { labAudio } from '../../utils/audio';
import {
  toLocalizedToast,
  type BilingualToastState,
} from '../../utils/bilingualToast';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';

export interface EquilibriumKspQualitativeLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

const SCENES: ReadonlyArray<{
  id: QualSceneId;
  num: number;
  title: LocalizedText;
}> = [
  { id: 'scene1', num: 1, title: { ar: 'الاتزان', en: 'Equil.' } },
  { id: 'scene2', num: 2, title: { ar: 'المجموعة 1', en: 'Grp I' } },
  { id: 'scene3', num: 3, title: { ar: 'Cu / Fe', en: 'Cu/Fe' } },
  { id: 'scene4', num: 4, title: { ar: 'التقرير', en: 'Report' } },
];

interface DropperSpec {
  id: ReagentId;
  formula: string;
  caption?: string;
  capColor: string;
  liquidColor: string;
  shelfX: number;
  shelfY: number;
  width?: number;
  height?: number;
  examOnly?: boolean;
}

// Scene 1 droppers (viewBox 420 x 500)
const S1_DROPPERS: ReadonlyArray<DropperSpec> = [
  { id: 'conc_hcl', formula: 'Conc. HCl', caption: '12 M', capColor: '#DC2626', liquidColor: '#FEF2F2', shelfX: 84, shelfY: 400, width: 62, height: 74 },
  { id: 'h2o', formula: 'H₂O', caption: 'Distilled', capColor: '#0284C7', liquidColor: '#BAE6FD', shelfX: 179, shelfY: 400, width: 62, height: 74 },
  { id: 'agno3', formula: 'AgNO₃', caption: '0.1 M', capColor: '#6D28D9', liquidColor: '#EDE9FE', shelfX: 274, shelfY: 400, width: 62, height: 74 },
];

// Scene 2 droppers (compact shelf inside 420 x 500)
const S2_DROPPERS: ReadonlyArray<DropperSpec> = [
  { id: 'hcl_6m', formula: '6 M HCl', capColor: '#DC2626', liquidColor: '#FEE2E2', shelfX: 14, shelfY: 404, width: 58, height: 68 },
  { id: 'hot_h2o', formula: 'Hot H₂O', capColor: '#EA580C', liquidColor: '#FED7AA', shelfX: 80, shelfY: 404, width: 58, height: 68 },
  { id: 'ki_01m', formula: '0.1 M KI', capColor: '#CA8A04', liquidColor: '#FEF9C3', shelfX: 146, shelfY: 404, width: 58, height: 68 },
  { id: 'nh3_6m', formula: '6 M NH₃', capColor: '#0284C7', liquidColor: '#BAE6FD', shelfX: 212, shelfY: 404, width: 58, height: 68 },
  { id: 'hno3_6m', formula: '6 M HNO₃', capColor: '#7C3AED', liquidColor: '#EDE9FE', shelfX: 278, shelfY: 404, width: 58, height: 68 },
  { id: 'naoh_6m', formula: '6 M NaOH', capColor: '#059669', liquidColor: '#D1FAE5', shelfX: 344, shelfY: 404, width: 58, height: 68, examOnly: true },
];

// Scene 3 droppers
const S3_DROPPERS: ReadonlyArray<DropperSpec> = [
  { id: 'naoh_6m', formula: '6 M NaOH', capColor: '#059669', liquidColor: '#D1FAE5', shelfX: 54, shelfY: 404, width: 66, height: 70 },
  { id: 'nh3_6m', formula: '6 M NH₃', capColor: '#0284C7', liquidColor: '#BAE6FD', shelfX: 136, shelfY: 404, width: 66, height: 70 },
  { id: 'hcl_6m', formula: '6 M HCl', capColor: '#DC2626', liquidColor: '#FEE2E2', shelfX: 218, shelfY: 404, width: 66, height: 70 },
  { id: 'kscn_01m', formula: '0.1 M KSCN', capColor: '#991B1B', liquidColor: '#FEE2E2', shelfX: 300, shelfY: 404, width: 66, height: 70 },
];

// Fixed scene coordinates
const S1_TUBE_CONTROL = { x: 64, y: 100 };
const S1_TUBE_CONC = { x: 186, y: 100 };
const S1_TUBE_THERMAL_RACK = { x: 308, y: 100 };
const S1_BATH = { x: 118, y: 266 };

const S2_TUBE_UNKNOWN_RACK = { x: 26, y: 84 };
const S2_TUBE_S1_RACK = { x: 96, y: 84 };
const S2_TUBE_PB_RACK = { x: 166, y: 84 };
const S2_TUBE_CB_RACK = { x: 236, y: 84 };
const S2_HOT_BATH = { x: 312, y: 98 };
const S2_CENTRIFUGE = { x: 142, y: 256 };

const S3_TUBE_S1_RACK = { x: 46, y: 86 };
const S3_TUBE_CU_RACK = { x: 126, y: 86 };
const S3_TUBE_CB_RACK = { x: 206, y: 86 };
const S3_PH_STRIP_RACK = { x: 320, y: 94 };
const S3_CENTRIFUGE = { x: 142, y: 256 };

function getCationFormula(ion: CationId): string {
  switch (ion) {
    case 'Ag+':
      return 'Ag⁺';
    case 'Pb2+':
      return 'Pb²⁺';
    case 'Cu2+':
      return 'Cu²⁺';
    case 'Fe3+':
      return 'Fe³⁺';
  }
}

export const EquilibriumKspQualitativeLab: React.FC<EquilibriumKspQualitativeLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();

  const [localMode, setLocalMode] = useState<LabRunMode>(diagCtx?.mode ?? 'guided');
  const mode: LabRunMode = diagCtx?.mode ?? localMode;
  const labMode: LabMode = diagCtx?.labMode ?? toLabMode(mode);

  const [qualState, setQualState] = useState<QualLabState>(() =>
    createInitialQualState(mode)
  );
  const stateRef = useRef<QualLabState>(qualState);
  stateRef.current = qualState;

  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const handleShowMe = useCallback(() => {
    labAudio.playClick();
    setGhostTrigger((t) => t + 1);
  }, []);

  // Dragging & animation state (pure SVG pointer interactions)
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingDropper, setDraggingDropper] = useState<ReagentId | null>(null);
  const [dropperPos, setDropperPos] = useState<SvgCoordinatePoint | null>(null);
  const [drippingInfo, setDrippingInfo] = useState<{
    reagent: ReagentId;
    target: 'conc' | 'unknown' | 'pb' | 's1';
    count: number;
  } | null>(null);
  const drippingRef = useRef(drippingInfo);
  drippingRef.current = drippingInfo;
  const [dropPhase, setDropPhase] = useState(0);
  const [steamPhase, setSteamPhase] = useState(0);

  const [draggingTube, setDraggingTube] = useState<'thermal' | 'unknown' | 's1' | 'cb' | null>(null);
  const [tubeDragPos, setTubeDragPos] = useState<SvgCoordinatePoint | null>(null);
  const [draggingPhStrip, setDraggingPhStrip] = useState(false);
  const [phStripPos, setPhStripPos] = useState<SvgCoordinatePoint | null>(null);

  // Centrifuge physical state
  const [centSlotA, setCentSlotA] = useState<'unknown' | 's1' | 'cb' | null>(null);
  const [centSlotB, setCentSlotB] = useState<'unknown' | 's1' | 'cb' | null>(null);
  const [centLidClosed, setCentLidClosed] = useState(false);
  const [centSpinning, setCentSpinning] = useState(false);
  const [centAngle, setCentAngle] = useState(0);
  const [centImbalanced, setCentImbalanced] = useState(false);

  // Active rAF refs (always cancelled on unmount)
  const dripRafRef = useRef<number | null>(null);
  const bathRafRef = useRef<number | null>(null);
  const spinRafRef = useRef<number | null>(null);
  const ambientRafRef = useRef<number | null>(null);
  const lastDripTsRef = useRef<number>(0);

  const showToast = useCallback(
    (tone: 'info' | 'success' | 'warning' | 'error', ar: string, en: string) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({
        id: Date.now(),
        tone,
        message: toLocalizedToast(ar, en),
      });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
    },
    []
  );

  // Ambient steam animation for thermal baths
  useEffect(() => {
    if (qualState.scene !== 'scene1' && qualState.scene !== 'scene2') return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setSteamPhase((p) => (p + dt * 0.65) % 1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    ambientRafRef.current = rafId;
    return () => cancelAnimationFrame(rafId);
  }, [qualState.scene]);

  // Welcome narration on mount
  useEffect(() => {
    if (!muted) {
      narrateCue('welcome_equilibrium', lang);
    }
    return () => {
      stopNarration();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (dripRafRef.current) cancelAnimationFrame(dripRafRef.current);
      if (bathRafRef.current) cancelAnimationFrame(bathRafRef.current);
      if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
      if (ambientRafRef.current) cancelAnimationFrame(ambientRafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Thermal bath continuous rAF for Scene 1 (Tube 2) and Scene 2 (Unknown in 85°C hot bath)
  const thermalLocation = qualState.thermalTube.bathLocation;
  const g1InHotBath =
    qualState.scene === 'scene2' &&
    qualState.group1.decantedS1 &&
    qualState.group1.unknownTempC < 85 &&
    draggingTube !== 'unknown' &&
    tubeDragPos === null &&
    false; // controlled below by explicit docked flag

  const [s2UnknownInHotBath, setS2UnknownInHotBath] = useState(false);

  useEffect(() => {
    if (qualState.scene === 'scene1' && thermalLocation !== 'rack') {
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min(0.08, (now - last) / 1000);
        last = now;
        setQualState((prev) => stepCobaltThermalBath(prev, thermalLocation, dt));
        bathRafRef.current = requestAnimationFrame(step);
      };
      bathRafRef.current = requestAnimationFrame(step);
      return () => {
        if (bathRafRef.current) cancelAnimationFrame(bathRafRef.current);
      };
    }
    if (qualState.scene === 'scene2' && s2UnknownInHotBath && !g1InHotBath) {
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min(0.08, (now - last) / 1000);
        last = now;
        setQualState((prev) => {
          const next = heatGroup1Tube(prev, dt);
          if (next.group1.unknownTempC >= 84.5 && !prev.group1.heatedInHotBath) {
            showToast(
              'success',
              'وصل الأنبوب إلى 85 °C — ذاب PbCl₂ وبقي AgCl صلباً.',
              'Reached 85 °C — PbCl₂ dissolved while AgCl remained solid.'
            );
          }
          return next;
        });
        if (stateRef.current.group1.unknownTempC < 85) {
          bathRafRef.current = requestAnimationFrame(step);
        }
      };
      bathRafRef.current = requestAnimationFrame(step);
      return () => {
        if (bathRafRef.current) cancelAnimationFrame(bathRafRef.current);
      };
    }
    return undefined;
  }, [qualState.scene, thermalLocation, s2UnknownInHotBath, g1InHotBath, showToast]);

  const stopDripping = useCallback(() => {
    if (dripRafRef.current) {
      cancelAnimationFrame(dripRafRef.current);
      dripRafRef.current = null;
    }
    drippingRef.current = null;
    setDrippingInfo(null);
  }, []);

  const startDripping = useCallback(
    (reagent: ReagentId, target: 'conc' | 'unknown' | 'pb' | 's1') => {
      if (drippingRef.current?.reagent === reagent && drippingRef.current?.target === target) {
        return;
      }
      stopDripping();
      const initial = { reagent, target, count: 0 };
      drippingRef.current = initial;
      setDrippingInfo(initial);
      lastDripTsRef.current = performance.now();

      const applySingleDrop = () => {
        labAudio.playLiquidPour?.();
        setQualState((prev) => {
          if (prev.scene === 'scene1' && target === 'conc') {
            return applyDropToCobaltTube(prev, 'conc', reagent);
          }
          if (prev.scene === 'scene2' && (target === 'unknown' || target === 'pb')) {
            return applyDropToGroup1(prev, target, reagent);
          }
          if (prev.scene === 'scene3' && target === 's1') {
            return applyDropToGroup2(prev, reagent);
          }
          return prev;
        });
      };

      // Emit first drop immediately for instant tactile feedback
      applySingleDrop();
      const nextCount = { reagent, target, count: 1 };
      drippingRef.current = nextCount;
      setDrippingInfo(nextCount);

      let lastTs = performance.now();
      let phase = 0;
      const step = (now: number) => {
        if (!drippingRef.current) return;
        const dt = Math.min(0.08, (now - lastTs) / 1000);
        lastTs = now;
        phase = (phase + dt * 2.1) % 1;
        setDropPhase(phase);

        if (now - lastDripTsRef.current >= 460) {
          lastDripTsRef.current = now;
          if (drippingRef.current.count < 8) {
            applySingleDrop();
            const updated = { ...drippingRef.current, count: drippingRef.current.count + 1 };
            drippingRef.current = updated;
            setDrippingInfo(updated);
          }
        }
        dripRafRef.current = requestAnimationFrame(step);
      };
      dripRafRef.current = requestAnimationFrame(step);
    },
    [stopDripping]
  );

  // Mode toggle & reset
  const handleResetAll = useCallback(
    (nextMode?: LabRunMode) => {
      stopDripping();
      if (spinRafRef.current) cancelAnimationFrame(spinRafRef.current);
      const targetMode = nextMode ?? mode;
      setQualState(createInitialQualState(targetMode));
      setCentSlotA(null);
      setCentSlotB(null);
      setCentLidClosed(false);
      setCentSpinning(false);
      setCentImbalanced(false);
      setCentAngle(0);
      setS2UnknownInHotBath(false);
      setDraggingDropper(null);
      setDropperPos(null);
      setDraggingTube(null);
      setTubeDragPos(null);
      setDraggingPhStrip(false);
      setPhStripPos(null);
      labAudio.playClick();
    },
    [mode, stopDripping]
  );

  const handleLabModeChange = useCallback(
    (nextLabMode: LabMode) => {
      const nextRunMode = toLabRunMode(nextLabMode);
      if (diagCtx?.setLabMode) {
        diagCtx.setLabMode(nextLabMode);
      } else {
        setLocalMode(nextRunMode);
      }
      handleResetAll(nextRunMode);
      showToast(
        'info',
        nextLabMode === 'exam'
          ? 'تم التبديل إلى وضع الامتحان — عينة مجهولة جديدة بدون تلميحات.'
          : 'تم التبديل إلى وضع التدريب — جميع الأيونات الأربعة حاضرة مع إرشادات.',
        nextLabMode === 'exam'
          ? 'Switched to Exam Mode — fresh secret unknown with no hints.'
          : 'Switched to Training Mode — all 4 cations present with guidance.'
      );
    },
    [diagCtx, handleResetAll, showToast]
  );

  const handleSceneChange = (nextScene: QualSceneId) => {
    stopDripping();
    setDraggingDropper(null);
    setDropperPos(null);
    setDraggingTube(null);
    setTubeDragPos(null);
    setDraggingPhStrip(false);
    setPhStripPos(null);
    setCentSlotA(null);
    setCentSlotB(null);
    setCentLidClosed(false);
    setCentSpinning(false);
    setCentImbalanced(false);
    setS2UnknownInHotBath(false);
    setQualState((prev) => ({ ...prev, scene: nextScene }));
    labAudio.playClick();
  };

  // Centrifuge physical spin button handler
  const handleCentrifugeSpin = () => {
    if (centSpinning || !centLidClosed) return;
    if (!centSlotA && !centSlotB) return;

    const hasCounterbalance = Boolean(centSlotA && centSlotB);
    const activeScene = qualState.scene === 'scene3' ? 'scene3' : 'scene2';

    setCentSpinning(true);
    setCentImbalanced(!hasCounterbalance);
    labAudio.playClick();

    const startTs = performance.now();
    const durationMs = 1500;
    const tick = (now: number) => {
      const elapsed = now - startTs;
      const pct = Math.min(1, elapsed / durationMs);
      setCentAngle((prev) => (prev + (hasCounterbalance ? 34 : 26)) % 3600);
      if (pct < 1) {
        spinRafRef.current = requestAnimationFrame(tick);
      } else {
        setCentSpinning(false);
        const { nextState, imbalanced } = spinCentrifuge(
          stateRef.current,
          activeScene,
          hasCounterbalance
        );
        setQualState(nextState);
        if (imbalanced) {
          labAudio.playError?.();
          showToast(
            'error',
            'خطأ! جهاز الطرد غير متوازن — ضع أنبوب الماء CB في الفتحة المقابلة.',
            'Error! Unbalanced spin — place the water counterbalance CB in the opposite slot.'
          );
        } else {
          labAudio.playSuccess?.();
          setCentImbalanced(false);
          showToast(
            'success',
            'تم الطرد المركزي المتوازن وتجمع الراسب في القاع!',
            'Balanced centrifugation packed the precipitate cleanly!'
          );
        }
      }
    };
    spinRafRef.current = requestAnimationFrame(tick);
  };

  // Pointer handlers for Dropper bottles
  const handleDropperDown = (spec: DropperSpec, e: React.PointerEvent<SVGGElement>) => {
    if (!svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setDraggingDropper(spec.id);
    setDropperPos(pt);
  };

  const handleDropperMove = (spec: DropperSpec, e: React.PointerEvent<SVGGElement>) => {
    if (draggingDropper !== spec.id || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setDropperPos(pt);

    if (qualState.scene === 'scene1') {
      const dConc = Math.hypot(pt.x - (S1_TUBE_CONC.x + 22), pt.y - (S1_TUBE_CONC.y + 10));
      if (dConc < 56) startDripping(spec.id, 'conc');
      else stopDripping();
    } else if (qualState.scene === 'scene2') {
      const unkInCent = centSlotA === 'unknown' || centSlotB === 'unknown';
      const dUnk = !unkInCent
        ? Math.hypot(pt.x - (S2_TUBE_UNKNOWN_RACK.x + 20), pt.y - (S2_TUBE_UNKNOWN_RACK.y + 14))
        : 999;
      const dPb = Math.hypot(pt.x - (S2_TUBE_PB_RACK.x + 20), pt.y - (S2_TUBE_PB_RACK.y + 14));
      if (dUnk < 46) startDripping(spec.id, 'unknown');
      else if (dPb < 46) startDripping(spec.id, 'pb');
      else stopDripping();
    } else if (qualState.scene === 'scene3') {
      const s1InCent = centSlotA === 's1' || centSlotB === 's1';
      const dS1 = !s1InCent
        ? Math.hypot(pt.x - (S3_TUBE_S1_RACK.x + 20), pt.y - (S3_TUBE_S1_RACK.y + 14))
        : 999;
      if (dS1 < 54) startDripping(spec.id, 's1');
      else stopDripping();
    }
  };

  const handleDropperUp = () => {
    stopDripping();
    setDraggingDropper(null);
    setDropperPos(null);
  };

  // Pointer handlers for Draggable Test Tubes
  const handleTubeDown = (
    tubeId: 'thermal' | 'unknown' | 's1' | 'cb',
    e: React.PointerEvent<SVGGElement>
  ) => {
    if (!svgRef.current || centSpinning) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setDraggingTube(tubeId);
    setTubeDragPos(pt);
    if (tubeId === 'unknown') setS2UnknownInHotBath(false);
  };

  const handleTubeMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingTube || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setTubeDragPos(pt);
  };

  const handleTubeUp = () => {
    if (!draggingTube || !tubeDragPos) {
      setDraggingTube(null);
      setTubeDragPos(null);
      return;
    }

    const pt = tubeDragPos;
    if (qualState.scene === 'scene1' && draggingTube === 'thermal') {
      const inHot = pt.x >= S1_BATH.x - 10 && pt.x <= S1_BATH.x + 92 && pt.y >= S1_BATH.y - 25 && pt.y <= S1_BATH.y + 98;
      const inIce = pt.x >= S1_BATH.x + 88 && pt.x <= S1_BATH.x + 196 && pt.y >= S1_BATH.y - 25 && pt.y <= S1_BATH.y + 98;
      setQualState((prev) => ({
        ...prev,
        thermalTube: {
          ...prev.thermalTube,
          bathLocation: inHot ? 'hot' : inIce ? 'ice' : 'rack',
        },
      }));
      if (inHot) showToast('info', 'تم وضع الأنبوب 2 في الحمام الساخن (80 °C).', 'Tube 2 placed in Hot Bath (80 °C).');
      else if (inIce) showToast('info', 'تم وضع الأنبوب 2 في الحمام الثلجي (0 °C).', 'Tube 2 placed in Ice Bath (0 °C).');
    } else if (qualState.scene === 'scene2') {
      // Check drop over Centrifuge
      const overCent = pt.x >= S2_CENTRIFUGE.x - 18 && pt.x <= S2_CENTRIFUGE.x + 154 && pt.y >= S2_CENTRIFUGE.y - 20 && pt.y <= S2_CENTRIFUGE.y + 120;
      const overHotBath = pt.x >= S2_HOT_BATH.x - 16 && pt.x <= S2_HOT_BATH.x + 102 && pt.y >= S2_HOT_BATH.y - 25 && pt.y <= S2_HOT_BATH.y + 100;
      const overS1 = Math.hypot(pt.x - (S2_TUBE_S1_RACK.x + 20), pt.y - (S2_TUBE_S1_RACK.y + 40)) < 48;
      const overPb = Math.hypot(pt.x - (S2_TUBE_PB_RACK.x + 20), pt.y - (S2_TUBE_PB_RACK.y + 40)) < 48;

      if (draggingTube === 'unknown' && overCent && !centLidClosed) {
        if (!centSlotA) setCentSlotA('unknown');
        else if (!centSlotB && centSlotA !== 'unknown') setCentSlotB('unknown');
        labAudio.playClick();
      } else if (draggingTube === 'cb' && overCent && !centLidClosed) {
        if (!centSlotB) setCentSlotB('cb');
        else if (!centSlotA && centSlotB !== 'cb') setCentSlotA('cb');
        labAudio.playClick();
      } else if (draggingTube === 'unknown' && overHotBath) {
        setS2UnknownInHotBath(true);
        showToast('info', 'جاري التسخين في الحمام الساخن (85 °C)...', 'Heating in 85 °C Hot Bath...');
      } else if (draggingTube === 'unknown' && overS1 && !qualState.group1.decantedS1) {
        setQualState((prev) => decantGroup1(prev, 's1'));
        labAudio.playLiquidPour?.();
        showToast('success', 'تم سكب الرائق S1 للمرحلة 3.', 'Decanted Supernatant S1 for Scene 3.');
      } else if (draggingTube === 'unknown' && overPb && qualState.group1.decantedS1 && !qualState.group1.decantedPb) {
        setQualState((prev) => decantGroup1(prev, 'pb'));
        labAudio.playLiquidPour?.();
        showToast('info', 'تم سكب المحلول إلى أنبوب Pb — اسكب 0.1 M KI الآن.', 'Decanted into Pb tube — add 0.1 M KI next.');
      }
    } else if (qualState.scene === 'scene3') {
      const overCent = pt.x >= S3_CENTRIFUGE.x - 18 && pt.x <= S3_CENTRIFUGE.x + 154 && pt.y >= S3_CENTRIFUGE.y - 20 && pt.y <= S3_CENTRIFUGE.y + 120;
      const overCu = Math.hypot(pt.x - (S3_TUBE_CU_RACK.x + 20), pt.y - (S3_TUBE_CU_RACK.y + 40)) < 50;

      if (draggingTube === 's1' && overCent && !centLidClosed) {
        if (!centSlotA) setCentSlotA('s1');
        else if (!centSlotB && centSlotA !== 's1') setCentSlotB('s1');
        labAudio.playClick();
      } else if (draggingTube === 'cb' && overCent && !centLidClosed) {
        if (!centSlotB) setCentSlotB('cb');
        else if (!centSlotA && centSlotB !== 'cb') setCentSlotA('cb');
        labAudio.playClick();
      } else if (draggingTube === 's1' && overCu && !qualState.group2.cuSapphireDecanted) {
        setQualState((prev) => decantGroup2Cu(prev));
        labAudio.playLiquidPour?.();
        showToast('success', 'تم سكب محلول [Cu(NH₃)₄]²⁺ إلى أنبوب Cu.', 'Decanted sapphire [Cu(NH₃)₄]²⁺ into Cu tube.');
      }
    }

    setDraggingTube(null);
    setTubeDragPos(null);
  };

  // Pointer handlers for Draggable pH Strip (Scene 3)
  const handlePhDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!svgRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingPhStrip(true);
    setPhStripPos(getSvgPoint(svgRef.current, e.clientX, e.clientY));
  };

  const handlePhMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingPhStrip || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
    setPhStripPos(pt);
  };

  const handlePhUp = () => {
    if (draggingPhStrip && phStripPos && qualState.scene === 'scene3') {
      const overS1 = Math.hypot(phStripPos.x - (S3_TUBE_S1_RACK.x + 20), phStripPos.y - (S3_TUBE_S1_RACK.y + 40)) < 56;
      if (overS1) {
        const reading = qualState.group2.s1Ph;
        setQualState((prev) => measurePhStrip(prev));
        labAudio.playClick();
        showToast('info', `قراءة شريط pH: ${reading.toFixed(1)}`, `pH Strip Reading: ${reading.toFixed(1)}`);
      }
    }
    setDraggingPhStrip(false);
    setPhStripPos(null);
  };

  // Derived visual states
  const g1Visuals = useMemo(() => getGroup1TubeVisuals(qualState), [qualState]);
  const g2Visuals = useMemo(() => getGroup2TubeVisuals(qualState), [qualState]);
  const evaluation = useMemo(() => evaluateQualLab(qualState), [qualState]);

  const calcContextValues = useMemo(
    () => [
      { label: 'Ksp_AgCl', value: '1.8e-10' },
      { label: 'Ksp_PbCl2', value: '1.7e-5' },
      { label: 'Ksp_PbI2', value: '9.8e-9' },
    ],
    []
  );

  useEffect(() => {
    diagCtx?.setCalculatorContextValues(calcContextValues);
  }, [diagCtx, calcContextValues]);

  // Sticky instruction banner (concise single/double line)
  const instructionText = useMemo<{ text: LocalizedText; status: string }>(() => {
    const isExam = labMode === 'exam';
    if (qualState.scene === 'scene1') {
      if (!qualState.s1VisitedBlue) {
        return {
          text: isExam
            ? { ar: 'اختبر إزاحة اتزان الكوبالت بالقطّارات والحمامين الحراريين.', en: 'Test cobalt equilibrium shifts using droppers and thermal baths.' }
            : { ar: '1) اسحب Conc. HCl فوق الأنبوب 1 حتى يتحول إلى الأزرق الملكي.', en: '1) Drag Conc. HCl over Tube 1 to shift it royal blue.' },
          status: `T₂: ${Math.round(qualState.thermalTube.tempC)} °C`,
        };
      }
      if (!qualState.s1ReturnedPink) {
        return {
          text: { ar: '2) اسحب H₂O أو 0.1 M AgNO₃ لإعادة الأنبوب 1 إلى الوردي.', en: '2) Drag H₂O or 0.1 M AgNO₃ to shift Tube 1 back to pink.' },
          status: `${qualState.observations.filter((o) => o.scene === 'scene1').length}/4 ✓`,
        };
      }
      if (!qualState.s1HotBlue) {
        return {
          text: { ar: '3) اسحب الأنبوب 2 إلى الحمام الساخن (80 °C) ليتحول أزرق.', en: '3) Drag Tube 2 into the Hot Bath (80 °C) to turn blue.' },
          status: `T₂: ${Math.round(qualState.thermalTube.tempC)} °C`,
        };
      }
      if (!qualState.s1IcePink) {
        return {
          text: { ar: '4) اسحب الأنبوب 2 إلى الحمام الثلجي (0 °C) ليعود وردياً.', en: '4) Drag Tube 2 into the Ice Bath (0 °C) to restore pink.' },
          status: `T₂: ${Math.round(qualState.thermalTube.tempC)} °C`,
        };
      }
      return {
        text: { ar: 'ممتاز! أثبتّ أن التفاعل ماص للحرارة — انتقل إلى المجموعة 1.', en: 'Done! Endothermic equilibrium verified — proceed to Group I.' },
        status: '4/4 ✓',
      };
    }

    if (qualState.scene === 'scene2') {
      const g1 = qualState.group1;
      if (isExam) {
        return {
          text: { ar: 'افصل أيونات المجموعة الأولى (Ag⁺, Pb²⁺) باستخدام الطرد والحمام الساخن.', en: 'Separate Group I cations (Ag⁺, Pb²⁺) using centrifuge & hot bath.' },
          status: `T: ${Math.round(g1.unknownTempC)} °C`,
        };
      }
      if (g1.hclDrops < 2) {
        return {
          text: { ar: '1) اسحب 6 M HCl فوق أنبوب المجهول لترسيب AgCl وPbCl₂.', en: '1) Drag 6 M HCl over Unknown to precipitate white AgCl/PbCl₂.' },
          status: `HCl: ${g1.hclDrops}`,
        };
      }
      if (!g1.centrifugedStep1) {
        return {
          text: { ar: '2) اسحب المجهول وCB داخل جهاز الطرد، أغلق الغطاء ثم اضغط تدوير.', en: '2) Load Unknown + CB into centrifuge, close lid & press SPIN.' },
          status: `A:${centSlotA ? '✓' : '·'} B:${centSlotB ? '✓' : '·'}`,
        };
      }
      if (!g1.decantedS1) {
        return {
          text: { ar: '3) اسحب أنبوب المجهول فوق S1 لسكب الرائق.', en: '3) Drag Unknown tube over S1 to decant supernatant.' },
          status: 'S1',
        };
      }
      if (!g1.heatedInHotBath) {
        return {
          text: { ar: '4) اسحب المجهول إلى الحمام الساخن (85 °C) لإذابة PbCl₂.', en: '4) Drag Unknown into the Hot Bath (85 °C) to dissolve PbCl₂.' },
          status: `T: ${Math.round(g1.unknownTempC)} °C`,
        };
      }
      if (!g1.decantedPb) {
        return {
          text: { ar: '5) اسحب المجهول فوق أنبوب Pb لسكب محلول الرصاص الساخن.', en: '5) Drag Unknown over Pb tube to decant hot PbCl₂.' },
          status: 'Pb²⁺',
        };
      }
      if (!g1.pbYellowConfirmed) {
        return {
          text: { ar: '6) اسحب 0.1 M KI فوق أنبوب Pb لتأكيد الراسب الأصفر PbI₂.', en: '6) Drag 0.1 M KI over Pb tube to confirm golden PbI₂.' },
          status: 'KI',
        };
      }
      if (!g1.agClDissolvedInNh3) {
        return {
          text: { ar: '7) اسحب 6 M NH₃ فوق أنبوب المجهول لإذابة AgCl.', en: '7) Drag 6 M NH₃ over Unknown to dissolve AgCl.' },
          status: 'NH₃',
        };
      }
      if (!g1.agWhiteConfirmed) {
        return {
          text: { ar: '8) اسحب 6 M HNO₃ لإعادة ترسيب AgCl الأبيض وتأكيد Ag⁺.', en: '8) Drag 6 M HNO₃ to re-precipitate white AgCl.' },
          status: 'HNO₃',
        };
      }
      return {
        text: { ar: 'اكتمل فصل المجموعة 1! انتقل إلى تبويب Cu / Fe.', en: 'Group I confirmed! Proceed to Cu / Fe tab.' },
        status: '✓',
      };
    }

    if (qualState.scene === 'scene3') {
      const g2 = qualState.group2;
      if (isExam) {
        return {
          text: { ar: 'افحص pH، وافصل Cu²⁺ وFe³⁺ بالكواشف والطرد المتوازن.', en: 'Check pH and separate Cu²⁺ & Fe³⁺ using balanced spin & reagents.' },
          status: `pH ${g2.s1Ph.toFixed(1)}`,
        };
      }
      if (!g2.phCheckedAcid) {
        return {
          text: { ar: '1) اسحب شريط pH واغمسه في أنبوب S1 لقياس الحموضة.', en: '1) Drag the pH strip into S1 to measure initial acidity.' },
          status: `pH ${g2.s1Ph.toFixed(1)}`,
        };
      }
      if (!g2.cuOh2Precipitated && !g2.feOh3Precipitated) {
        return {
          text: { ar: '2) اسحب 6 M NaOH فوق S1 لرفع pH فوق 8.5 وترسيب الهيدروكسيدات.', en: '2) Drag 6 M NaOH over S1 to raise pH > 8.5 and precipitate.' },
          status: `pH ${g2.s1Ph.toFixed(1)}`,
        };
      }
      if (!g2.cuComplexDissolved) {
        return {
          text: { ar: '3) اسحب 6 M NH₃ بفائض (pH ≥ 10) لإذابة Cu²⁺ بلون أزرق ياقوتي.', en: '3) Drag excess 6 M NH₃ (pH ≥ 10) to form sapphire [Cu(NH₃)₄]²⁺.' },
          status: `pH ${g2.s1Ph.toFixed(1)}`,
        };
      }
      if (!g2.centrifugedGroup2) {
        return {
          text: { ar: '4) اسحب S1 وCB إلى جهاز الطرد، أغلق الغطاء واضغط تدوير.', en: '4) Load S1 + CB in centrifuge, close lid & press SPIN.' },
          status: `A:${centSlotA ? '✓' : '·'} B:${centSlotB ? '✓' : '·'}`,
        };
      }
      if (!g2.cuSapphireDecanted) {
        return {
          text: { ar: '5) اسحب S1 فوق أنبوب Cu لسكب المعقد الأزرق الياقوتي.', en: '5) Drag S1 over Cu tube to decant sapphire [Cu(NH₃)₄]²⁺.' },
          status: 'Cu²⁺',
        };
      }
      if (!g2.feRedissolvedInHcl) {
        return {
          text: { ar: '6) اسحب 6 M HCl فوق S1 لإذابة راسب Fe(OH)₃ الصدئ.', en: '6) Drag 6 M HCl over S1 to redissolve rust-brown Fe(OH)₃.' },
          status: `pH ${g2.s1Ph.toFixed(1)}`,
        };
      }
      if (!g2.feBloodRedConfirmed) {
        return {
          text: { ar: '7) اسحب 0.1 M KSCN فوق S1 لمشاهدة اللون الأحمر الدموي [Fe(SCN)]²⁺.', en: '7) Drag 0.1 M KSCN over S1 for blood-red [Fe(SCN)]²⁺.' },
          status: 'Fe³⁺',
        };
      }
      return {
        text: { ar: 'اكتمل تحليل جميع الأيونات! انتقل إلى التقرير النهائي.', en: 'All ions tested! Open Report tab to submit your diagnosis.' },
        status: '✓',
      };
    }

    return {
      text: { ar: 'حدّد الكاتيونات الحاضرة وأسئلة الاتزان ثم أرسل تقريرك التحليلي.', en: 'Select present cations and equilibrium answers, then submit your report.' },
      status: qualState.submitted ? `${evaluation.score}%` : `${qualState.observations.length}`,
    };
  }, [qualState, labMode, centSlotA, centSlotB, evaluation.score]);

  const ghostCue = useMemo<{
    stepKey: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    targetLabel: string;
  } | null>(() => {
    if (labMode !== 'training' || qualState.scene === 'scene4' || qualState.submitted) return null;
    const dripLbl = isAr ? 'قطّر هنا' : 'Drip here';
    const pourLbl = isAr ? 'اسكب هنا' : 'Pour here';
    const dropLbl = isAr ? 'أفلت هنا' : 'Drop here';
    const bottleCenter = (list: ReadonlyArray<DropperSpec>, id: ReagentId): GhostPoint => {
      const sp = list.find((d) => d.id === id) ?? list[0];
      return { x: sp.shelfX + (sp.width ?? 60) / 2, y: sp.shelfY + (sp.height ?? 68) / 2 };
    };

    if (qualState.scene === 'scene1') {
      const t1 = { x: S1_TUBE_CONC.x + 22, y: S1_TUBE_CONC.y + 12 };
      const t2 = { x: S1_TUBE_THERMAL_RACK.x + 22, y: S1_TUBE_THERMAL_RACK.y + 38 };
      if (!qualState.s1VisitedBlue) {
        return { stepKey: 'q1-hcl', from: bottleCenter(S1_DROPPERS, 'conc_hcl'), to: t1, actionType: 'drag', targetLabel: dripLbl };
      }
      if (!qualState.s1ReturnedPink) {
        return { stepKey: 'q1-h2o', from: bottleCenter(S1_DROPPERS, 'h2o'), to: t1, actionType: 'drag', targetLabel: dripLbl };
      }
      if (!qualState.s1HotBlue) {
        return { stepKey: 'q1-hot', from: t2, to: { x: S1_BATH.x + 42, y: S1_BATH.y + 34 }, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!qualState.s1IcePink) {
        return { stepKey: 'q1-ice', from: { x: S1_BATH.x + 42, y: S1_BATH.y + 34 }, to: { x: S1_BATH.x + 142, y: S1_BATH.y + 34 }, actionType: 'drag', targetLabel: dropLbl };
      }
      return null;
    }

    if (qualState.scene === 'scene2') {
      const g1 = qualState.group1;
      const unkTop = { x: S2_TUBE_UNKNOWN_RACK.x + 20, y: S2_TUBE_UNKNOWN_RACK.y + 14 };
      const pbTop = { x: S2_TUBE_PB_RACK.x + 20, y: S2_TUBE_PB_RACK.y + 14 };
      if (g1.hclDrops < 2) {
        return { stepKey: 'q2-hcl', from: bottleCenter(S2_DROPPERS, 'hcl_6m'), to: unkTop, actionType: 'drag', targetLabel: dripLbl };
      }
      if (!g1.centrifugedStep1) {
        if (!centSlotA && !centSlotB) {
          return { stepKey: 'q2-cent-unk', from: { x: S2_TUBE_UNKNOWN_RACK.x + 20, y: S2_TUBE_UNKNOWN_RACK.y + 42 }, to: { x: S2_CENTRIFUGE.x + 48, y: S2_CENTRIFUGE.y + 42 }, actionType: 'drag', targetLabel: dropLbl };
        }
        return { stepKey: 'q2-cent-cb', from: { x: S2_TUBE_CB_RACK.x + 20, y: S2_TUBE_CB_RACK.y + 42 }, to: { x: S2_CENTRIFUGE.x + 96, y: S2_CENTRIFUGE.y + 42 }, actionType: 'drag', targetLabel: isAr ? 'موازن CB' : 'CB' };
      }
      if (!g1.decantedS1) {
        return { stepKey: 'q2-decant-s1', from: { x: S2_TUBE_UNKNOWN_RACK.x + 20, y: S2_TUBE_UNKNOWN_RACK.y + 38 }, to: { x: S2_TUBE_S1_RACK.x + 20, y: S2_TUBE_S1_RACK.y + 16 }, actionType: 'drag', targetLabel: pourLbl };
      }
      if (!g1.heatedInHotBath) {
        return { stepKey: 'q2-heat', from: { x: S2_TUBE_UNKNOWN_RACK.x + 20, y: S2_TUBE_UNKNOWN_RACK.y + 38 }, to: { x: S2_HOT_BATH.x + 44, y: S2_HOT_BATH.y + 38 }, actionType: 'drag', targetLabel: isAr ? 'سخّن هنا' : 'Heat' };
      }
      if (!g1.decantedPb) {
        return { stepKey: 'q2-decant-pb', from: { x: S2_TUBE_UNKNOWN_RACK.x + 20, y: S2_TUBE_UNKNOWN_RACK.y + 38 }, to: pbTop, actionType: 'drag', targetLabel: pourLbl };
      }
      if (!g1.pbYellowConfirmed) {
        return { stepKey: 'q2-ki', from: bottleCenter(S2_DROPPERS, 'ki_01m'), to: pbTop, actionType: 'drag', targetLabel: dripLbl };
      }
      if (!g1.agClDissolvedInNh3) {
        return { stepKey: 'q2-nh3', from: bottleCenter(S2_DROPPERS, 'nh3_6m'), to: unkTop, actionType: 'drag', targetLabel: dripLbl };
      }
      if (!g1.agWhiteConfirmed) {
        return { stepKey: 'q2-hno3', from: bottleCenter(S2_DROPPERS, 'hno3_6m'), to: unkTop, actionType: 'drag', targetLabel: dripLbl };
      }
      return null;
    }

    // Scene 3
    const g2 = qualState.group2;
    const s1Top = { x: S3_TUBE_S1_RACK.x + 20, y: S3_TUBE_S1_RACK.y + 14 };
    if (!g2.phCheckedAcid) {
      return { stepKey: 'q3-ph', from: { x: S3_PH_STRIP_RACK.x + 12, y: S3_PH_STRIP_RACK.y + 32 }, to: s1Top, actionType: 'drag', targetLabel: isAr ? 'اغمس هنا' : 'Dip here' };
    }
    if (!g2.cuOh2Precipitated && !g2.feOh3Precipitated) {
      return { stepKey: 'q3-naoh', from: bottleCenter(S3_DROPPERS, 'naoh_6m'), to: s1Top, actionType: 'drag', targetLabel: dripLbl };
    }
    if (!g2.cuComplexDissolved) {
      return { stepKey: 'q3-nh3', from: bottleCenter(S3_DROPPERS, 'nh3_6m'), to: s1Top, actionType: 'drag', targetLabel: dripLbl };
    }
    if (!g2.centrifugedGroup2) {
      if (!centSlotA && !centSlotB) {
        return { stepKey: 'q3-cent-s1', from: { x: S3_TUBE_S1_RACK.x + 20, y: S3_TUBE_S1_RACK.y + 42 }, to: { x: S3_CENTRIFUGE.x + 48, y: S3_CENTRIFUGE.y + 42 }, actionType: 'drag', targetLabel: dropLbl };
      }
      return { stepKey: 'q3-cent-cb', from: { x: S3_TUBE_CB_RACK.x + 20, y: S3_TUBE_CB_RACK.y + 42 }, to: { x: S3_CENTRIFUGE.x + 96, y: S3_CENTRIFUGE.y + 42 }, actionType: 'drag', targetLabel: isAr ? 'موازن CB' : 'CB' };
    }
    if (!g2.cuSapphireDecanted) {
      return { stepKey: 'q3-decant-cu', from: { x: S3_TUBE_S1_RACK.x + 20, y: S3_TUBE_S1_RACK.y + 38 }, to: { x: S3_TUBE_CU_RACK.x + 20, y: S3_TUBE_CU_RACK.y + 16 }, actionType: 'drag', targetLabel: pourLbl };
    }
    if (!g2.feRedissolvedInHcl) {
      return { stepKey: 'q3-hcl', from: bottleCenter(S3_DROPPERS, 'hcl_6m'), to: s1Top, actionType: 'drag', targetLabel: dripLbl };
    }
    if (!g2.feBloodRedConfirmed) {
      return { stepKey: 'q3-kscn', from: bottleCenter(S3_DROPPERS, 'kscn_01m'), to: s1Top, actionType: 'drag', targetLabel: dripLbl };
    }
    return null;
  }, [labMode, qualState, centSlotA, centSlotB, isAr]);

  const activeDroppers =
    qualState.scene === 'scene1'
      ? S1_DROPPERS
      : qualState.scene === 'scene2'
        ? S2_DROPPERS.filter((d) => !d.examOnly || labMode === 'exam')
        : S3_DROPPERS;

  const canSubmit =
    ALL_CATIONS.every((ion) => qualState.guessedIons[ion] !== null) &&
    qualState.leChatelierAnswer !== null &&
    qualState.kspConditionAnswer !== null;

  const handleSubmit = () => {
    setQualState((prev) => ({ ...prev, submitted: true }));
    const res = evaluateQualLab(qualState);
    if (res.passed) {
      labAudio.playSuccess?.();
      if (!muted) narrateCue('verdict_equilibrium_pass', lang);
    } else {
      labAudio.playError?.();
      if (!muted) narrateCue('verdict_equilibrium_fail', lang);
    }
    onCompleted?.(res.score, res.passed);
  };

  const comparisonCards: AutopsyComparisonCard[] = [
    {
      labelAr: 'دقة تشخيص الكاتيونات (4 أيونات)',
      labelEn: 'Unknown Cation Accuracy (4 Ions)',
      targetFormatted: '4 / 4',
      actualFormatted: `${evaluation.correctIonsCount} / 4`,
      errorPct: ((evaluation.correctIonsCount - 4) / 4) * 100,
      inSpec: evaluation.correctIonsCount === 4,
      actualTestId: 'qual-autopsy-ions-score',
    },
    {
      labelAr: 'الدرجة الإجمالية (التحليل + النظري + الأداء)',
      labelEn: 'Overall Score (ID + Theory + Craft)',
      targetFormatted: '≥ 75%',
      actualFormatted: `${evaluation.score}%`,
      errorPct: evaluation.score - 100,
      inSpec: evaluation.score >= 75,
      actualTestId: 'qual-autopsy-total-score',
    },
  ];

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      data-testid="equilibrium-ksp-qualitative-lab"
      data-lab-mode={labMode}
      className={
        qualState.scene !== 'scene4'
          ? 'h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 select-none safe-area-lab lab-safe-scroll-landscape'
          : 'min-h-screen flex flex-col bg-slate-50 text-slate-900 safe-area-lab'
      }
    >
      {/* Compact Sticky Header + Tabs + Permanently Pinned Instruction Banner */}
      <header className="shrink-0 sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-2 sm:px-4 py-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label={isAr ? 'العودة إلى المكتبة' : 'Back to library'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            </button>
            <div className="min-w-0 flex items-center gap-1">
              <FlaskConical className="w-3.5 h-3.5 text-fuchsia-600 shrink-0 hidden sm:inline" aria-hidden="true" />
              <h1 className="text-[11px] sm:text-sm font-extrabold text-slate-900 whitespace-nowrap">
                <span className="sm:hidden">{isAr ? 'الاتزان' : 'Equil.'}</span>
                <span className="hidden sm:inline">
                  {isAr ? 'الاتزان الكيميائي والتحليل النوعي' : 'Equilibrium, Ksp & Qualitative Analysis'}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LabModeToggle
              labMode={labMode}
              onLabModeChange={handleLabModeChange}
              compact
              testIdPrefix="qual-mode-toggle"
            />
            <button
              type="button"
              data-testid="qual-labpad-trigger"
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
              className="h-7 sm:h-8 px-1.5 sm:px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer shrink-0"
            >
              {isAr ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? (isAr ? 'إلغاء كتم الصوت' : 'Unmute audio') : isAr ? 'كتم الصوت' : 'Mute audio'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {onRequestTour && (
              <button
                type="button"
                onClick={onRequestTour}
                aria-label={isAr ? 'جولة إرشادية' : 'Guided tour'}
                className="hidden sm:inline-flex w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 items-center justify-center cursor-pointer shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              data-testid="qual-reset-btn"
              onClick={() => handleResetAll()}
              aria-label={isAr ? 'إعادة ضبط المختبر' : 'Reset laboratory'}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Single-Row Scene Tabs + Observation Log Drawer Pill */}
        <div className="max-w-5xl mx-auto px-2 sm:px-4 pb-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
            {SCENES.map((s) => {
              const active = qualState.scene === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`qual-tab-${s.id}`}
                  onClick={() => handleSceneChange(s.id)}
                  className={`h-7 px-2 sm:px-3 rounded-lg text-[10.5px] sm:text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-fuchsia-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s.num}. {s.title[lang]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="qual-log-drawer-btn"
            onClick={() => {
              labAudio.playClick();
              setLogDrawerOpen(true);
            }}
            className="h-7 px-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{isAr ? 'سجل الملاحظات' : 'Log'}</span>
            <span dir="ltr" className="font-lab-mono tabular-nums text-[10px] bg-white/80 px-1 rounded">
              {qualState.observations.length}
            </span>
          </button>
        </div>

        {/* Permanently Pinned Instruction Banner (NO line-clamp-2 for clean RTL bidi) */}
        <PinnedStepBanner
          mode={labMode}
          isAr={isAr}
          testId="qual-sticky-instruction"
          showMeTestId="qual-show-me-btn"
          tone="fuchsia"
          instruction={renderChemBidi(instructionText.text[lang], isAr, 'whitespace-nowrap font-lab-mono font-bold mx-0.5')}
          onShowMe={ghostCue ? handleShowMe : undefined}
          rightSlot={
            <ChemText className="shrink-0 font-lab-mono text-[10px] font-black px-2 py-0.5 rounded-md bg-white border border-fuchsia-200 text-fuchsia-800 whitespace-nowrap">
              {instructionText.status}
            </ChemText>
          }
        />
      </header>

      {/* ACTIVE WORKBENCH (Scenes 1–3: ZERO SCROLL, PURE DRAG & DROP SVG) */}
      {qualState.scene !== 'scene4' ? (
        <main className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2 overflow-hidden">
          <div className="w-full h-full max-w-4xl flex items-center justify-center">
            <svg
              ref={svgRef}
              viewBox="0 0 420 500"
              preserveAspectRatio="xMidYMid meet"
              data-testid="qual-workbench-svg"
              className="w-full h-full block select-none rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white via-slate-50 to-slate-100 shadow-2xs"
              style={{ touchAction: 'none', userSelect: 'none' }}
              onPointerMove={(e) => {
                if (draggingTube) handleTubeMove(e);
                if (draggingPhStrip) handlePhMove(e);
                if (draggingDropper) {
                  const spec = activeDroppers.find((d) => d.id === draggingDropper);
                  if (spec) handleDropperMove(spec, e);
                }
              }}
              onPointerUp={() => {
                if (draggingDropper) handleDropperUp();
                if (draggingTube) handleTubeUp();
                if (draggingPhStrip) handlePhUp();
              }}
              onPointerCancel={() => {
                if (draggingDropper) handleDropperUp();
                if (draggingTube) handleTubeUp();
                if (draggingPhStrip) handlePhUp();
              }}
            >
              {/* Bench tabletop horizon */}
              <rect x={0} y={376} width={420} height={124} fill="#E2E8F0" fillOpacity={0.55} />
              <line x1={0} y1={376} x2={420} y2={376} stroke="#CBD5E1" strokeWidth={1.6} />

              {/* Bottom reagent tray backing */}
              <rect x={8} y={388} width={404} height={92} rx={14} fill="#FFFFFF" fillOpacity={0.85} stroke="#CBD5E1" strokeWidth={1.2} />
              <text x={210} y={493} textAnchor="middle" fontSize={7.8} fontWeight={800} fill="#64748B">
                {isAr ? 'اسحب أي قطّارة فوق الأنبوب للتنقيط المستمر' : 'Drag any dropper over a tube to drip continuously'}
              </text>

              {/* ================= SCENE 1: LE CHATELIER ================= */}
              {qualState.scene === 'scene1' && (
                <g data-testid="qual-scene1-svg">
                  {/* Reversible Equation Plaque */}
                  <rect x={18} y={14} width={384} height={42} rx={12} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={1.2} />
                  <text
                    x={210}
                    y={33}
                    textAnchor="middle"
                    fontSize={10.2}
                    fontWeight={900}
                    fill="#0F172A"
                    style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
                  >
                    {isAr
                      ? '[Co(H₂O)₆]²⁺ (وردي) + 4Cl⁻ ⇌ [CoCl₄]²⁻ (أزرق) + 6H₂O'
                      : '[Co(H₂O)₆]²⁺ (pink) + 4Cl⁻ ⇌ [CoCl₄]²⁻ (blue) + 6H₂O'}
                  </text>
                  <text x={210} y={47} textAnchor="middle" fontSize={8.2} fontWeight={700} fill="#64748B">
                    {isAr ? 'قارن الأنبوب 1 (التركيز) والأنبوب 2 (الحرارة) مع المرجع الوردي' : 'Compare Tube 1 (Concentration) & Tube 2 (Temperature) vs Control'}
                  </text>

                  {/* Rack bar */}
                  <rect x={36} y={208} width={348} height={10} rx={4} fill="#94A3B8" />
                  <rect x={36} y={156} width={348} height={5} rx={2} fill="#CBD5E1" />

                  {/* Control Tube */}
                  <QualitativeTestTubeSVG
                    testId="s1-control-tube"
                    x={S1_TUBE_CONTROL.x}
                    y={S1_TUBE_CONTROL.y}
                    width={44}
                    height={118}
                    label={isAr ? 'مرجع' : 'Control'}
                    sublabel="[Co(H₂O)₆]²⁺"
                    liquidColor={getCobaltColor(0)}
                    liquidOpacity={0.88}
                    volumeFill={0.62}
                  />

                  {/* Tube 1: Concentration Stress */}
                  <QualitativeTestTubeSVG
                    testId="s1-conc-tube"
                    x={S1_TUBE_CONC.x}
                    y={S1_TUBE_CONC.y}
                    width={44}
                    height={118}
                    label={isAr ? 'أنبوب 1' : 'Tube 1'}
                    sublabel={isAr ? 'التركيز' : 'Conc.'}
                    liquidColor={getCobaltColor(qualState.concTube.blueShift)}
                    liquidOpacity={0.9}
                    volumeFill={0.62}
                    precipitateColor={qualState.concTube.whiteAgClAmount > 0.05 ? '#F8FAFC' : null}
                    precipitateAmount={qualState.concTube.whiteAgClAmount}
                    highlight={drippingInfo?.target === 'conc' ? 'target' : 'none'}
                  />

                  {/* Dual Thermal Bath (Hot 80 °C + Ice 0 °C) */}
                  <DualThermalBathSVG
                    x={S1_BATH.x}
                    y={S1_BATH.y}
                    hotTempLabel="80 °C"
                    isAr={isAr}
                    activeBath={qualState.thermalTube.bathLocation === 'rack' ? null : qualState.thermalTube.bathLocation}
                    steamPhase={steamPhase}
                  />

                  {/* Tube 2: Thermal Stress (Draggable into Hot or Ice bath!) */}
                  {(() => {
                    const baseX =
                      qualState.thermalTube.bathLocation === 'hot'
                        ? S1_BATH.x + 22
                        : qualState.thermalTube.bathLocation === 'ice'
                          ? S1_BATH.x + 120
                          : S1_TUBE_THERMAL_RACK.x;
                    const baseY =
                      qualState.thermalTube.bathLocation === 'rack'
                        ? S1_TUBE_THERMAL_RACK.y
                        : S1_BATH.y - 42;
                    const renderX = draggingTube === 'thermal' && tubeDragPos ? tubeDragPos.x - 22 : baseX;
                    const renderY = draggingTube === 'thermal' && tubeDragPos ? tubeDragPos.y - 54 : baseY;
                    return (
                      <QualitativeTestTubeSVG
                        testId="s1-thermal-tube"
                        x={renderX}
                        y={renderY}
                        width={44}
                        height={118}
                        label={isAr ? 'أنبوب 2' : 'Tube 2'}
                        sublabel={isAr ? 'اسحب للحمام' : 'Drag→Bath'}
                        liquidColor={getCobaltColor(qualState.thermalTube.blueShift)}
                        liquidOpacity={0.9}
                        volumeFill={0.62}
                        tempBadgeC={qualState.thermalTube.tempC}
                        highlight={draggingTube === 'thermal' ? 'active' : 'none'}
                        onPointerDown={(e) => handleTubeDown('thermal', e)}
                      />
                    );
                  })()}

                  {/* Scene 1 Droppers */}
                  {S1_DROPPERS.map((spec) => {
                    const isDrag = draggingDropper === spec.id;
                    const isDrip = drippingInfo?.reagent === spec.id;
                    const renderX = isDrag && dropperPos ? dropperPos.x - (spec.width ?? 62) / 2 : spec.shelfX;
                    const renderY = isDrag && dropperPos ? dropperPos.y - 44 : spec.shelfY;
                    return (
                      <DropperBottleSVG
                        key={spec.id}
                        testId={`dropper-${spec.id}`}
                        x={renderX}
                        y={renderY}
                        width={spec.width}
                        height={spec.height}
                        formula={spec.formula}
                        caption={isAr && spec.id === 'h2o' ? 'مقطّر' : spec.caption}
                        capColor={spec.capColor}
                        liquidColor={spec.liquidColor}
                        isDragging={isDrag}
                        isDripping={isDrip}
                        dropPhase={dropPhase}
                        dropsCount={
                          spec.id === 'conc_hcl'
                            ? qualState.concTube.clDrops
                            : spec.id === 'h2o'
                              ? qualState.concTube.h2oDrops
                              : qualState.concTube.agDrops
                        }
                        onPointerDown={(e) => handleDropperDown(spec, e)}
                      />
                    );
                  })}
                </g>
              )}

              {/* ================= SCENE 2: GROUP I (Ag+ & Pb2+) ================= */}
              {qualState.scene === 'scene2' && (
                <g data-testid="qual-scene2-svg">
                  {/* Rack bar */}
                  <rect x={16} y={194} width={274} height={9} rx={4} fill="#94A3B8" />
                  <rect x={16} y={142} width={274} height={5} rx={2} fill="#CBD5E1" />

                  {/* Single 85 °C Hot Bath */}
                  <DualThermalBathSVG
                    x={S2_HOT_BATH.x}
                    y={S2_HOT_BATH.y}
                    hotTempLabel="85 °C"
                    hotOnly
                    isAr={isAr}
                    activeBath={s2UnknownInHotBath ? 'hot' : null}
                    steamPhase={steamPhase}
                  />

                  {/* S1 Supernatant Tube */}
                  <QualitativeTestTubeSVG
                    testId="s2-s1-tube"
                    x={S2_TUBE_S1_RACK.x}
                    y={S2_TUBE_S1_RACK.y}
                    width={40}
                    height={112}
                    label="S1"
                    sublabel={isAr ? 'الرائق' : 'Supernat.'}
                    liquidColor={g1Visuals.s1.liquidColor}
                    liquidOpacity={g1Visuals.s1.liquidOpacity}
                    volumeFill={g1Visuals.s1.volumeFill}
                    precipitateColor={g1Visuals.s1.precipitateColor}
                    precipitateAmount={g1Visuals.s1.precipitateAmount}
                    highlight={draggingTube === 'unknown' && !qualState.group1.decantedS1 ? 'target' : 'none'}
                  />

                  {/* Pb Confirmation Tube */}
                  <QualitativeTestTubeSVG
                    testId="s2-pb-tube"
                    x={S2_TUBE_PB_RACK.x}
                    y={S2_TUBE_PB_RACK.y}
                    width={40}
                    height={112}
                    label="Pb"
                    sublabel={qualState.group1.pbYellowConfirmed ? 'PbI₂' : isAr ? 'اختبار' : 'Test'}
                    liquidColor={g1Visuals.pb.liquidColor}
                    liquidOpacity={g1Visuals.pb.liquidOpacity}
                    volumeFill={g1Visuals.pb.volumeFill}
                    precipitateColor={g1Visuals.pb.precipitateColor}
                    precipitateAmount={g1Visuals.pb.precipitateAmount}
                    highlight={drippingInfo?.target === 'pb' || (draggingTube === 'unknown' && qualState.group1.decantedS1 && !qualState.group1.decantedPb) ? 'target' : 'none'}
                  />

                  {/* Mini Centrifuge */}
                  <MiniCentrifugeSVG
                    x={S2_CENTRIFUGE.x}
                    y={S2_CENTRIFUGE.y}
                    slotALabel={centSlotA === 'unknown' ? 'Unk' : centSlotA === 'cb' ? 'CB' : null}
                    slotBLabel={centSlotB === 'unknown' ? 'Unk' : centSlotB === 'cb' ? 'CB' : null}
                    lidClosed={centLidClosed}
                    isSpinning={centSpinning}
                    spinAngleDeg={centAngle}
                    imbalanced={centImbalanced}
                    isAr={isAr}
                    highlightSlot={Boolean(draggingTube && !centLidClosed)}
                    onToggleLid={() => setCentLidClosed((v) => !v)}
                    onPressSpin={handleCentrifugeSpin}
                    onSlotClick={(slot) => {
                      if (slot === 'A') setCentSlotA(null);
                      if (slot === 'B') setCentSlotB(null);
                    }}
                  />

                  {/* Water Counterbalance Tube (CB) if not in centrifuge */}
                  {centSlotA !== 'cb' && centSlotB !== 'cb' && (
                    <QualitativeTestTubeSVG
                      testId="s2-cb-tube"
                      x={draggingTube === 'cb' && tubeDragPos ? tubeDragPos.x - 20 : S2_TUBE_CB_RACK.x}
                      y={draggingTube === 'cb' && tubeDragPos ? tubeDragPos.y - 50 : S2_TUBE_CB_RACK.y}
                      width={40}
                      height={112}
                      label="CB"
                      sublabel="H₂O"
                      liquidColor="#BAE6FD"
                      liquidOpacity={0.7}
                      volumeFill={0.62}
                      highlight={draggingTube === 'cb' ? 'active' : 'none'}
                      onPointerDown={(e) => handleTubeDown('cb', e)}
                    />
                  )}

                  {/* Unknown Tube (draggable to Centrifuge, Hot Bath, S1, or Pb!) */}
                  {centSlotA !== 'unknown' && centSlotB !== 'unknown' && (
                    <QualitativeTestTubeSVG
                      testId="s2-unknown-tube"
                      x={
                        draggingTube === 'unknown' && tubeDragPos
                          ? tubeDragPos.x - 20
                          : s2UnknownInHotBath
                            ? S2_HOT_BATH.x + 23
                            : S2_TUBE_UNKNOWN_RACK.x
                      }
                      y={
                        draggingTube === 'unknown' && tubeDragPos
                          ? tubeDragPos.y - 50
                          : s2UnknownInHotBath
                            ? S2_HOT_BATH.y - 36
                            : S2_TUBE_UNKNOWN_RACK.y
                      }
                      width={40}
                      height={112}
                      label={isAr ? 'مجهول' : 'Unk'}
                      sublabel={qualState.group1.agWhiteConfirmed ? 'AgCl' : 'Grp I'}
                      liquidColor={g1Visuals.unknown.liquidColor}
                      liquidOpacity={g1Visuals.unknown.liquidOpacity}
                      volumeFill={g1Visuals.unknown.volumeFill}
                      precipitateColor={g1Visuals.unknown.precipitateColor}
                      precipitateAmount={g1Visuals.unknown.precipitateAmount}
                      pelletSettled={g1Visuals.unknown.pelletSettled}
                      isMuddySludge={g1Visuals.unknown.isMuddySludge}
                      tempBadgeC={s2UnknownInHotBath || qualState.group1.unknownTempC > 30 ? qualState.group1.unknownTempC : null}
                      highlight={drippingInfo?.target === 'unknown' ? 'target' : draggingTube === 'unknown' ? 'active' : 'none'}
                      onPointerDown={(e) => handleTubeDown('unknown', e)}
                    />
                  )}

                  {/* Scene 2 Droppers (centered evenly when Training Mode hides distractor NaOH) */}
                  {activeDroppers.map((spec, idx) => {
                    const isDrag = draggingDropper === spec.id;
                    const isDrip = drippingInfo?.reagent === spec.id;
                    const baseW = spec.width ?? 58;
                    const totalSpan = activeDroppers.length * 66 - 8;
                    const centeredShelfX = (420 - totalSpan) / 2 + idx * 66;
                    const renderX = isDrag && dropperPos ? dropperPos.x - baseW / 2 : centeredShelfX;
                    const renderY = isDrag && dropperPos ? dropperPos.y - 40 : spec.shelfY - 4;
                    return (
                      <DropperBottleSVG
                        key={spec.id}
                        testId={`dropper-${spec.id}`}
                        x={renderX}
                        y={renderY}
                        width={spec.width}
                        height={spec.height}
                        formula={spec.formula}
                        capColor={spec.capColor}
                        liquidColor={spec.liquidColor}
                        isDragging={isDrag}
                        isDripping={isDrip}
                        dropPhase={dropPhase}
                        onPointerDown={(e) => handleDropperDown(spec, e)}
                      />
                    );
                  })}
                </g>
              )}

              {/* ================= SCENE 3: Cu2+ & Fe3+ ================= */}
              {qualState.scene === 'scene3' && (
                <g data-testid="qual-scene3-svg">
                  {/* Rack bar */}
                  <rect x={24} y={194} width={250} height={9} rx={4} fill="#94A3B8" />
                  <rect x={24} y={142} width={250} height={5} rx={2} fill="#CBD5E1" />

                  {/* Cu Receiving Tube */}
                  <QualitativeTestTubeSVG
                    testId="s3-cu-tube"
                    x={S3_TUBE_CU_RACK.x}
                    y={S3_TUBE_CU_RACK.y}
                    width={42}
                    height={114}
                    label="Cu"
                    sublabel={qualState.group2.cuSapphireDecanted && qualState.group2.cuComplexDissolved ? '[Cu(NH₃)₄]²⁺' : isAr ? 'اختبار' : 'Test'}
                    liquidColor={g2Visuals.cu.liquidColor}
                    liquidOpacity={g2Visuals.cu.liquidOpacity}
                    volumeFill={g2Visuals.cu.volumeFill}
                    precipitateColor={g2Visuals.cu.precipitateColor}
                    precipitateAmount={g2Visuals.cu.precipitateAmount}
                    highlight={draggingTube === 's1' && !qualState.group2.cuSapphireDecanted ? 'target' : 'none'}
                  />

                  {/* Mini Centrifuge */}
                  <MiniCentrifugeSVG
                    x={S3_CENTRIFUGE.x}
                    y={S3_CENTRIFUGE.y}
                    slotALabel={centSlotA === 's1' ? 'S1' : centSlotA === 'cb' ? 'CB' : null}
                    slotBLabel={centSlotB === 's1' ? 'S1' : centSlotB === 'cb' ? 'CB' : null}
                    lidClosed={centLidClosed}
                    isSpinning={centSpinning}
                    spinAngleDeg={centAngle}
                    imbalanced={centImbalanced}
                    isAr={isAr}
                    highlightSlot={Boolean(draggingTube && !centLidClosed)}
                    onToggleLid={() => setCentLidClosed((v) => !v)}
                    onPressSpin={handleCentrifugeSpin}
                    onSlotClick={(slot) => {
                      if (slot === 'A') setCentSlotA(null);
                      if (slot === 'B') setCentSlotB(null);
                    }}
                  />

                  {/* Counterbalance Tube */}
                  {centSlotA !== 'cb' && centSlotB !== 'cb' && (
                    <QualitativeTestTubeSVG
                      testId="s3-cb-tube"
                      x={draggingTube === 'cb' && tubeDragPos ? tubeDragPos.x - 20 : S3_TUBE_CB_RACK.x}
                      y={draggingTube === 'cb' && tubeDragPos ? tubeDragPos.y - 50 : S3_TUBE_CB_RACK.y}
                      width={42}
                      height={114}
                      label="CB"
                      sublabel="H₂O"
                      liquidColor="#BAE6FD"
                      liquidOpacity={0.7}
                      volumeFill={0.56}
                      highlight={draggingTube === 'cb' ? 'active' : 'none'}
                      onPointerDown={(e) => handleTubeDown('cb', e)}
                    />
                  )}

                  {/* S1 Active Tube */}
                  {centSlotA !== 's1' && centSlotB !== 's1' && (
                    <QualitativeTestTubeSVG
                      testId="s3-s1-tube"
                      x={draggingTube === 's1' && tubeDragPos ? tubeDragPos.x - 20 : S3_TUBE_S1_RACK.x}
                      y={draggingTube === 's1' && tubeDragPos ? tubeDragPos.y - 50 : S3_TUBE_S1_RACK.y}
                      width={42}
                      height={114}
                      label="S1"
                      sublabel={qualState.group2.feBloodRedConfirmed ? '[Fe(SCN)]²⁺' : 'Cu / Fe'}
                      liquidColor={g2Visuals.s1.liquidColor}
                      liquidOpacity={g2Visuals.s1.liquidOpacity}
                      volumeFill={g2Visuals.s1.volumeFill}
                      precipitateColor={g2Visuals.s1.precipitateColor}
                      precipitateAmount={g2Visuals.s1.precipitateAmount}
                      pelletSettled={g2Visuals.s1.pelletSettled}
                      phBadge={qualState.group2.lastPhReading}
                      highlight={drippingInfo?.target === 's1' ? 'target' : draggingTube === 's1' ? 'active' : 'none'}
                      onPointerDown={(e) => handleTubeDown('s1', e)}
                    />
                  )}

                  {/* Draggable Universal pH Strip */}
                  <DraggablePhStripSVG
                    x={draggingPhStrip && phStripPos ? phStripPos.x - 10 : S3_PH_STRIP_RACK.x}
                    y={draggingPhStrip && phStripPos ? phStripPos.y - 40 : S3_PH_STRIP_RACK.y}
                    readingPh={qualState.group2.lastPhReading}
                    isAr={isAr}
                    highlight={!qualState.group2.phCheckedAcid}
                    onPointerDown={handlePhDown}
                  />

                  {/* Scene 3 Droppers */}
                  {S3_DROPPERS.map((spec) => {
                    const isDrag = draggingDropper === spec.id;
                    const isDrip = drippingInfo?.reagent === spec.id;
                    const renderX = isDrag && dropperPos ? dropperPos.x - (spec.width ?? 66) / 2 : spec.shelfX;
                    const renderY = isDrag && dropperPos ? dropperPos.y - 42 : spec.shelfY;
                    return (
                      <DropperBottleSVG
                        key={spec.id}
                        testId={`dropper-${spec.id}`}
                        x={renderX}
                        y={renderY}
                        width={spec.width}
                        height={spec.height}
                        formula={spec.formula}
                        capColor={spec.capColor}
                        liquidColor={spec.liquidColor}
                        isDragging={isDrag}
                        isDripping={isDrip}
                        dropPhase={dropPhase}
                        onPointerDown={(e) => handleDropperDown(spec, e)}
                      />
                    );
                  })}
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
                testId="qual-ghost-drag-cue"
              />
            </svg>
          </div>
        </main>
      ) : (
        /* ================= SCENE 4: DIAGNOSTIC REPORT + AUTOPSY + REALITY BRIDGE ================= */
        <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-5 py-4 space-y-4">
          {/* Unknown Cation Diagnostic Checklist */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-fuchsia-600 shrink-0" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                {isAr ? 'تحديد الكاتيونات الحاضرة في العينة المجهولة' : 'Identify Present Cations in the Unknown Sample'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_CATIONS.map((ion) => {
                const choice = qualState.guessedIons[ion];
                const formula = getCationFormula(ion);
                return (
                  <div
                    key={ion}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 flex items-center justify-between gap-2"
                  >
                    <ChemText className="font-lab-mono text-base font-black text-slate-900">
                      {formula}
                    </ChemText>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`qual-ion-${ion}-present`}
                        disabled={qualState.submitted}
                        onClick={() =>
                          setQualState((prev) => ({
                            ...prev,
                            guessedIons: { ...prev.guessedIons, [ion]: true },
                          }))
                        }
                        className={`h-8 px-3 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                          choice === true
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAr ? 'موجود' : 'Present'}
                      </button>
                      <button
                        type="button"
                        data-testid={`qual-ion-${ion}-absent`}
                        disabled={qualState.submitted}
                        onClick={() =>
                          setQualState((prev) => ({
                            ...prev,
                            guessedIons: { ...prev.guessedIons, [ion]: false },
                          }))
                        }
                        className={`h-8 px-3 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer border transition-colors ${
                          choice === false
                            ? 'bg-rose-600 text-white border-rose-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-rose-50'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        {isAr ? 'غائب' : 'Absent'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Conceptual Equilibrium Questions */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? renderChemBidi('تحوّل الكوبالت من الوردي إلى الأزرق عند التسخين (80 °C) يُعد:', true, 'whitespace-nowrap font-lab-mono font-bold mx-0.5')
                  : 'Cobalt shifting pink → blue on heating (80 °C) is:'}
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="qual-lc-endothermic"
                  disabled={qualState.submitted}
                  onClick={() => setQualState((p) => ({ ...p, leChatelierAnswer: 'endothermic' }))}
                  className={`flex-1 min-w-[130px] h-9 px-3 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    qualState.leChatelierAnswer === 'endothermic'
                      ? 'bg-fuchsia-600 text-white border-fuchsia-700'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-fuchsia-50'
                  }`}
                >
                  {isAr ? (
                    <>
                      ماص للحرارة{' '}
                      <ChemText className="font-lab-mono">
                        (ΔH &gt; 0)
                      </ChemText>
                    </>
                  ) : (
                    'Endothermic (ΔH > 0)'
                  )}
                </button>
                <button
                  type="button"
                  data-testid="qual-lc-exothermic"
                  disabled={qualState.submitted}
                  onClick={() => setQualState((p) => ({ ...p, leChatelierAnswer: 'exothermic' }))}
                  className={`flex-1 min-w-[130px] h-9 px-3 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    qualState.leChatelierAnswer === 'exothermic'
                      ? 'bg-fuchsia-600 text-white border-fuchsia-700'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-fuchsia-50'
                  }`}
                >
                  {isAr ? (
                    <>
                      طارد للحرارة{' '}
                      <ChemText className="font-lab-mono">
                        (ΔH &lt; 0)
                      </ChemText>
                    </>
                  ) : (
                    'Exothermic (ΔH < 0)'
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? 'يتكوّن الراسب الصلب في المحلول عندما يتحقق الشرط:'
                  : 'A solid precipitate forms in solution when:'}
              </h3>
              <InlineCalcCoach
                mode={labMode}
                lang={lang}
                testId="qual-ksp-coach"
                title={{
                  ar: 'مقارنة حاصل الأيونات Q مع K_sp',
                  en: 'Comparing Ion Product Q vs K_sp',
                }}
                formula="Q = [Mⁿ⁺][X⁻]ⁿ  vs  K_sp"
                defaultExpanded={false}
                steps={[
                  {
                    label: {
                      ar: 'ثوابت الذوبانية عند 25 °C',
                      en: 'Solubility products at 25 °C',
                    },
                    expression: 'AgCl: 1.8×10⁻¹⁰ · PbCl₂: 1.7×10⁻⁵ · PbI₂: 9.8×10⁻⁹',
                  },
                  {
                    label: {
                      ar: 'عندما يتجاوز Q قيمة K_sp يترسّب الملح فوراً',
                      en: 'When Q exceeds K_sp, the salt precipitates',
                    },
                    expression: 'Q > K_sp → ppt',
                  },
                ]}
                contextValues={calcContextValues}
                onOpenCalculator={(values, targetLabel) =>
                  diagCtx?.openCalculator({
                    contextValues: values,
                    applyTargetLabel: targetLabel,
                  })
                }
              />
              <div className="flex flex-wrap gap-2">
                {([
                  { id: 'q_gt_ksp', label: 'Q > K_sp' },
                  { id: 'q_lt_ksp', label: 'Q < K_sp' },
                  { id: 'q_eq_ksp', label: 'Q = K_sp' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`qual-ksp-${opt.id}`}
                    disabled={qualState.submitted}
                    onClick={() => setQualState((p) => ({ ...p, kspConditionAnswer: opt.id }))}
                    dir="ltr"
                    className={`flex-1 h-9 px-3 rounded-xl font-lab-mono text-xs font-extrabold border cursor-pointer ${
                      qualState.kspConditionAnswer === opt.id
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-indigo-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Submit CTA */}
          {!qualState.submitted && (
            <button
              type="button"
              data-testid="qual-submit-report-btn"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className={`w-full h-11 rounded-2xl text-sm font-extrabold transition-colors cursor-pointer ${
                canSubmit
                  ? 'bg-fuchsia-600 hover:bg-fuchsia-700 text-white shadow-sm'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isAr ? 'إرسال التقرير التحليلي وعرض التشريح' : 'Submit Diagnostic Report & View Autopsy'}
            </button>
          )}

          {/* Post-Lab Autopsy */}
          {qualState.submitted && (
            <ChemPostLabAutopsy
              evaluation={{
                passed: evaluation.passed,
                findings: evaluation.findings,
              }}
              mode={mode}
              lang={lang}
              comparisonCards={comparisonCards}
              flawlessTitle={{
                ar: 'تشخيص تحليلي متقن للكاتيونات والاتزان!',
                en: 'Flawless Qualitative & Equilibrium Analysis!',
              }}
              flawlessDescription={{
                ar: 'طابقت جميع الكاتيونات المجهولة وطبّقت الطرد المتوازن والحمام الساخن (85 °C) بدقة مخبرية كاملة.',
                en: 'Matched every unknown cation with clean balanced centrifugation and hot-bath separation.',
              }}
              workedCalculations={
                qualState.kspConditionAnswer !== 'q_gt_ksp' && (
                  <InlineCalcCoach
                    mode={labMode}
                    lang={lang}
                    forceShowPostSubmit
                    defaultExpanded
                    testId="qual-autopsy-ksp-coach"
                    title={{
                      ar: 'القاعدة الصحيحة لشرط الترسيب (Q مقابل K_sp)',
                      en: 'Precipitation Rule (Q vs K_sp)',
                    }}
                    formula="Q > K_sp → Solid Precipitate Forms"
                    steps={[
                      {
                        label: {
                          ar: 'حاصل الأيونات عند 25 °C يتفوّق على ثابت الذوبانية',
                          en: 'Ion product exceeds the solubility product',
                        },
                        expression: 'AgCl K_sp = 1.8×10⁻¹⁰ · PbCl₂ = 1.7×10⁻⁵ · PbI₂ = 9.8×10⁻⁹',
                      },
                      {
                        label: {
                          ar: 'عند Q < K_sp يبقى الملح ذائباً، وعند Q = K_sp يكون مشبعاً',
                          en: 'If Q < K_sp it stays dissolved; Q = K_sp is saturated',
                        },
                        expression: 'Q > K_sp',
                      },
                    ]}
                  />
                )
              }
            />
          )}

          {/* Reality Bridge (SCENE 4 ONLY, locked until submitted in Exam Mode) */}
          <QualRealityBridgeCard mode={mode} submitted={qualState.submitted} lang={lang} />
        </main>
      )}

      {/* Observation Log & Separation Flowchart Overlay Drawer */}
      {logDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-2 sm:p-4"
          onClick={() => setLogDrawerOpen(false)}
        >
          <div
            data-testid="qual-log-drawer-modal"
            className="w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-indigo-600" />
                {isAr ? 'سجل الملاحظات ومخطط الفصل النوعي' : 'Observation Log & Separation Flowchart'}
              </h2>
              <button
                type="button"
                onClick={() => setLogDrawerOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Separation Flowchart */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] font-bold text-slate-700 space-y-1">
              <div className="text-indigo-800 font-extrabold">
                {isAr ? 'مخطط الفصل السريع:' : 'Quick Separation Scheme:'}
              </div>
              <div dir="ltr" className="font-lab-mono text-[10.5px] leading-relaxed text-slate-800">
                1. + 6 M HCl → White Pellet (AgCl, PbCl₂) | S1 (Cu²⁺, Fe³⁺)<br />
                2. Hot H₂O (85 °C) → Pb²⁺ (+ KI → Golden PbI₂)<br />
                3. Pellet + 6 M NH₃ / HNO₃ → White AgCl confirmed<br />
                4. S1 + 6 M NaOH → Excess 6 M NH₃ (pH ≥ 10) → Sapphire [Cu(NH₃)₄]²⁺<br />
                5. Fe(OH)₃ + 6 M HCl + 0.1 M KSCN → Blood-Red [Fe(SCN)]²⁺
              </div>
            </div>

            {/* Observation entries */}
            {qualState.observations.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 py-4 text-center">
                {isAr ? 'لا توجد ملاحظات مسجلة بعد — اسحب القطّارات لبدء التجربة.' : 'No observations recorded yet — drag droppers to begin.'}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {[...qualState.observations].reverse().map((obs) => (
                  <li
                    key={obs.id}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 leading-relaxed"
                  >
                    {renderChemBidi(obs.text[lang], isAr, 'whitespace-nowrap font-lab-mono font-bold mx-0.5')}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* LabPad Reference Modal */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="equilibrium-ksp-qualitative"
        onClose={() => setLabPadOpen(false)}
        mode={mode}
        testId="qual-labpad-modal"
      />

      {/* Floating Toast (fixed position — never shifts workbench layout height!) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] px-3.5 py-2 rounded-xl border text-xs font-extrabold shadow-md pointer-events-none ${
            toast.tone === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : toast.tone === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : toast.tone === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-sky-50 border-sky-300 text-sky-900'
          }`}
        >
          {renderChemBidi(toast.message[lang], isAr, 'whitespace-nowrap font-lab-mono font-bold mx-0.5')}
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Flame,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { LabModeToggle } from '../common/LabModeToggle';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import type { VoiceCueId } from '../../data/voiceScripts';
import { getSvgPoint, type SvgCoordinatePoint } from '../chem/chemEngine';
import { DigitalThermometerSVG } from '../chem/ThermoPrimitives';
import {
  BuretteMeniscusLoupeSVG,
  CompactHotplateSVG,
  RedoxFlaskSVG,
  RedoxPostLabAutopsy,
  RedoxRealityBridgeCard,
  TactileBuretteSVG,
} from '../chem/RedoxPrimitives';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import {
  BUBBLE_PHANTOM_ML,
  BURETTE_CAPACITY_ML,
  FE2_VOLUME_ML,
  I2_VOLUME_ML,
  OXALATE_VOLUME_ML,
  computeEffectiveVeqMl,
  computeEquivalenceVolumes,
  computeRedoxFlaskOpticalState,
  computeStopcockFlowRateMlPerSec,
  createInitialRedoxState,
  createInitialRunState,
  evaluateRedoxLab,
  getObservedBuretteReadingMl,
  getStopcockMode,
  type RedoxLabState,
  type RedoxRunState,
  type RedoxSceneId,
} from '../chem/redoxEngine';

export interface RedoxTitrationLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onRequestTour?: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

type ActiveToolId =
  | 'titrant-bottle'
  | 'waste-beaker'
  | 'h2so4-bottle'
  | 'hcl-bottle'
  | 'starch-dropper'
  | 'thermometer'
  | 'flask';

type ToastTone = 'info' | 'success' | 'warning' | 'error';

interface RedoxToast {
  id: number;
  tone: ToastTone;
  text: string;
}

const SCENE_TABS: Array<{
  id: RedoxSceneId;
  num: string;
  ar: string;
  en: string;
}> = [
  { id: 'scene1', num: '1', ar: 'تقييس KMnO₄', en: 'KMnO₄ Std' },
  { id: 'scene2', num: '2', ar: 'تقدير Fe²⁺', en: 'Fe²⁺ Assay' },
  { id: 'scene3', num: '3', ar: 'اليودية', en: 'Iodometry' },
  { id: 'scene4', num: '4', ar: 'التقرير', en: 'Report' },
];

export const RedoxTitrationLab: React.FC<RedoxTitrationLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onRequestTour,
  onCompleted,
}) => {
  const { lang, setLang } = useI18n();
  const isAr = lang === 'ar';
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsPortrait(window.innerWidth < 768);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const diagCtx = useLabDiagnosticsOptional();
  const [localLabMode, setLocalLabMode] = useState<LabMode>('training');
  const contextLabMode: LabMode = diagCtx?.labMode ?? localLabMode;
  const setContextLabMode = useCallback(
    (nextMode: LabMode) => {
      if (diagCtx) diagCtx.setLabMode(nextMode);
      else setLocalLabMode(nextMode);
    },
    [diagCtx]
  );
  const runMode: LabRunMode = toLabRunMode(contextLabMode);

  const [lab, setLab] = useState<RedoxLabState>(() =>
    createInitialRedoxState(runMode)
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [toast, setToast] = useState<RedoxToast | null>(null);
  const [dropPhase, setDropPhase] = useState(0);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const handleShowMe = useCallback(() => {
    labAudio.playClick();
    setGhostTrigger((t) => t + 1);
  }, []);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveToolId | null>(null);
  const [dragPos, setDragPos] = useState<SvgCoordinatePoint | null>(null);

  const activeToolRef = useRef<ActiveToolId | null>(null);
  activeToolRef.current = activeTool;
  const dragPosRef = useRef<SvgCoordinatePoint | null>(null);
  dragPosRef.current = dragPos;
  const labRef = useRef<RedoxLabState>(lab);
  labRef.current = lab;
  const lastSwirlPosRef = useRef<SvgCoordinatePoint | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const reportedRef = useRef(false);

  const showToast = useCallback(
    (tone: ToastTone, ar: string, en: string, guidedOnly = false) => {
      if (guidedOnly && runMode === 'realistic') return;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), tone, text: isAr ? ar : en });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    [isAr, runMode]
  );

  // Sync mode switches cleanly
  useEffect(() => {
    setLab((prev) => (prev.mode === runMode ? prev : { ...prev, mode: runMode }));
  }, [runMode]);

  useEffect(() => {
    void narrateCue('welcome_redox_titration' as VoiceCueId, lang);
    return () => {
      stopNarration();
    };
  }, [lang]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleModeChange = (nextMode: LabMode) => {
    labAudio.playClick();
    setContextLabMode(nextMode);
    const nextRun = toLabRunMode(nextMode);
    reportedRef.current = false;
    setLab(createInitialRedoxState(nextRun));
    setActiveTool(null);
    setDragPos(null);
    setToast(null);
    diagCtx?.resetDiagnostics();
  };

  const handleReset = () => {
    labAudio.playClick();
    reportedRef.current = false;
    setActiveTool(null);
    setDragPos(null);
    setLogDrawerOpen(false);
    setToast(null);
    setLab(createInitialRedoxState(runMode));
    diagCtx?.resetDiagnostics();
  };

  const handleResetActiveFlask = () => {
    if (lab.scene === 'scene4') return;
    labAudio.playClick();
    const key = lab.scene === 'scene1' ? 's1' : lab.scene === 'scene2' ? 's2' : 's3';
    setLab((prev) => {
      const cur = prev[key];
      return {
        ...prev,
        [key]: {
          ...cur,
          acidAdded: 'none',
          acidVolumeMl: 0,
          flaskTempC: 22,
          maxTempReachedC: 22,
          flaskOnHotplate: false,
          thermometerInFlask: false,
          flaskDockedUnderBurette: false,
          deliveredMl: 0,
          cl2BubblesActive: false,
          mno2Precipitate: false,
          starchAdded: false,
          starchAddedAtMl: null,
          starchPremature: false,
          bloomIntensity: 0,
          vfLocked: false,
          vfObservedMl: null,
          vfTrueMl: null,
          vfEyeAngleDeg: null,
          stopcockAngleDeg: 0,
        },
      };
    });
    showToast('info', 'تم استبدال الدورق بدورق نظيف.', 'Replaced with a fresh clean flask.');
  };

  const { veq1Ml, veq2Ml, veq3Ml } = useMemo(
    () => computeEquivalenceVolumes(lab.trueKmno4M, lab.trueFe2M, lab.trueI2M),
    [lab.trueKmno4M, lab.trueFe2M, lab.trueI2M]
  );

  const activeSceneKey: 's1' | 's2' | 's3' =
    lab.scene === 'scene2' ? 's2' : lab.scene === 'scene3' ? 's3' : 's1';
  const activeRun: RedoxRunState = lab[activeSceneKey];
  const activeNominalVeq =
    lab.scene === 'scene2' ? veq2Ml : lab.scene === 'scene3' ? veq3Ml : veq1Ml;
  const activeLiquidType = lab.scene === 'scene3' ? 'clear' : 'opaque-purple';

  // Responsive SVG viewBox & calibrated bench layout
  const vb = useMemo(
    () => (isPortrait ? { width: 420, height: 590 } : { width: 760, height: 455 }),
    [isPortrait]
  );

  const layout = useMemo(() => {
    if (isPortrait) {
      return {
        benchY: 462,
        burette: { x: 82, y: 24, scale: 1.0 },
        buretteTip: { x: 108, y: 336 },
        funnelTop: { x: 108, y: 16 },
        underTipDock: { x: 58, y: 320 },
        wasteDock: { x: 72, y: 392 },
        wasteRest: { x: 228, y: 492 },
        hotplate: { x: 294, y: 396 },
        hotplateDock: { x: 299, y: 298 },
        flaskRest: { x: 184, y: 318 },
        loupe: { cx: 280, cy: 102, radius: 44 },
        thermoRest: { x: 358, y: 274 },
        thermoFlaskDock: { x: 349, y: 256 },
        shelfTitrant: { x: 46, y: 525 },
        shelfAcid1: { x: 116, y: 525 },
        shelfAcid2: { x: 186, y: 525 },
        shelfWaste: { x: 344, y: 525 },
        shelfExtra: { x: 344, y: 525 },
      };
    }
    return {
      benchY: 368,
      burette: { x: 170, y: 8, scale: 0.92 },
      buretteTip: { x: 194, y: 295 },
      funnelTop: { x: 194, y: 0 },
      underTipDock: { x: 144, y: 248 },
      wasteDock: { x: 158, y: 296 },
      wasteRest: { x: 342, y: 304 },
      hotplate: { x: 400, y: 314 },
      hotplateDock: { x: 405, y: 216 },
      flaskRest: { x: 276, y: 248 },
      loupe: { cx: 362, cy: 112, radius: 50 },
      thermoRest: { x: 556, y: 185 },
      thermoFlaskDock: { x: 455, y: 178 },
      shelfTitrant: { x: 130, y: 412 },
      shelfAcid1: { x: 250, y: 412 },
      shelfAcid2: { x: 370, y: 412 },
      shelfWaste: { x: 490, y: 412 },
      shelfExtra: { x: 615, y: 412 },
    };
  }, [isPortrait]);

  // Continuous rAF physics loop: burette flow, bubble flush, pouring, hotplate heating, bloom decay, swirl decay
  const isPhysicsNeeded =
    activeTool !== null ||
    activeRun.stopcockAngleDeg >= 18 ||
    activeRun.flaskOnHotplate ||
    activeRun.swirlEnergy > 0.02 ||
    activeRun.bloomIntensity > 0.02;

  useEffect(() => {
    if (!isPhysicsNeeded || lab.scene === 'scene4') {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastTsRef.current = null;
    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTsRef.current) / 1000));
      lastTsRef.current = ts;

      const state = labRef.current;
      if (state.scene !== 'scene4') {
        const key: 's1' | 's2' | 's3' =
          state.scene === 'scene2' ? 's2' : state.scene === 'scene3' ? 's3' : 's1';
        const tool = activeToolRef.current;
        const pos = dragPosRef.current;
        const nominalVeq =
          state.scene === 'scene2'
            ? computeEquivalenceVolumes(state.trueKmno4M, state.trueFe2M, state.trueI2M).veq2Ml
            : state.scene === 'scene3'
              ? computeEquivalenceVolumes(state.trueKmno4M, state.trueFe2M, state.trueI2M).veq3Ml
              : computeEquivalenceVolumes(state.trueKmno4M, state.trueFe2M, state.trueI2M).veq1Ml;

        setDropPhase((p) => (p + dt * 1.9) % 1);

        setLab((prev) => {
          const cur = prev[key];
          let next: RedoxRunState = cur;
          const patch = (partial: Partial<RedoxRunState>) => {
            next = { ...next, ...partial };
          };

          // 1. Burette filling when dragging titrant bottle over top funnel
          if (tool === 'titrant-bottle' && pos) {
            const distFunnel = Math.hypot(
              pos.x - layout.funnelTop.x,
              pos.y - layout.funnelTop.y
            );
            if (distFunnel < 76 && cur.buretteReadingMl > 0) {
              const rate = 22; // mL/s
              const newReading = Math.max(0, cur.buretteReadingMl - rate * dt);
              patch({
                buretteReadingMl: Math.round(newReading * 100) / 100,
                buretteFilledMl: Math.round((BURETTE_CAPACITY_ML - newReading) * 100) / 100,
              });
            }
          }

          // 2. Pouring H2SO4 / HCl / Starch over the active flask
          const flaskPos = cur.flaskDockedUnderBurette
            ? layout.underTipDock
            : cur.flaskOnHotplate
              ? layout.hotplateDock
              : layout.flaskRest;
          const flaskNeckX = flaskPos.x + 50;
          const flaskNeckY = flaskPos.y + 16;

          if (pos && (tool === 'h2so4-bottle' || tool === 'hcl-bottle')) {
            if (Math.hypot(pos.x - flaskNeckX, pos.y - flaskNeckY) < 68 && state.scene !== 'scene3') {
              const isHcl = tool === 'hcl-bottle';
              const nextAcidVol = Math.min(15, cur.acidVolumeMl + 14 * dt);
              patch({
                acidAdded: isHcl ? 'hcl' : 'h2so4',
                acidVolumeMl: Math.round(nextAcidVol * 10) / 10,
                cl2BubblesActive: isHcl ? true : cur.cl2BubblesActive,
              });
            }
          }

          if (pos && tool === 'starch-dropper' && state.scene === 'scene3') {
            if (
              Math.hypot(pos.x - flaskNeckX, pos.y - flaskNeckY) < 68 &&
              !cur.starchAdded
            ) {
              const premature = cur.deliveredMl < nominalVeq * 0.7;
              patch({
                starchAdded: true,
                starchAddedAtMl: Math.round(cur.deliveredMl * 100) / 100,
                starchPremature: premature,
              });
            }
          }

          // 3. Hotplate heating (Scene 1)
          if (state.scene === 'scene1' && cur.flaskOnHotplate && cur.flaskTempC < 68) {
            const nextTemp = Math.min(68, cur.flaskTempC + 10.5 * dt);
            patch({
              flaskTempC: Math.round(nextTemp * 10) / 10,
              maxTempReachedC: Math.max(cur.maxTempReachedC, Math.round(nextTemp * 10) / 10),
            });
          } else if (state.scene === 'scene1' && !cur.flaskOnHotplate && cur.flaskTempC > 24) {
            const cooled = Math.max(24, cur.flaskTempC - 0.35 * dt);
            patch({ flaskTempC: Math.round(cooled * 10) / 10 });
          }

          // 4. Live Stopcock Flow (Dropwise / Fast Stream)
          const flowRate = computeStopcockFlowRateMlPerSec(cur.stopcockAngleDeg);
          if (flowRate > 0 && cur.buretteReadingMl < BURETTE_CAPACITY_ML) {
            const deltaMl = Math.min(BURETTE_CAPACITY_ML - cur.buretteReadingMl, flowRate * dt);
            const nextReading = Math.min(BURETTE_CAPACITY_ML, cur.buretteReadingMl + deltaMl);

            if (cur.wasteBeakerUnderBurette) {
              // Bleeding tip air bubble safely into Waste Beaker
              patch({
                buretteReadingMl: nextReading,
                buretteFilledMl: BURETTE_CAPACITY_ML - nextReading,
                buretteHasBubble: false,
                buretteBubbleFlushed: true,
              });
            } else if (cur.flaskDockedUnderBurette) {
              let effectiveDelta = deltaMl;
              let triggeredBubbleErr = cur.bubbleErrorTriggered;
              let bubbleNow = cur.buretteHasBubble;
              let flushedNow = cur.buretteBubbleFlushed;
              if (bubbleNow) {
                // Skipped bleeding: phantom +1.20 mL error logged invisibly into burette reading
                effectiveDelta = Math.max(0, deltaMl);
                triggeredBubbleErr = true;
                bubbleNow = false;
                flushedNow = false;
                patch({
                  buretteReadingMl: Math.min(BURETTE_CAPACITY_ML, nextReading + BUBBLE_PHANTOM_ML),
                  buretteBubbleFlushed: flushedNow,
                  buretteHasBubble: bubbleNow,
                  bubbleErrorTriggered: triggeredBubbleErr,
                });
              } else {
                patch({ buretteReadingMl: nextReading });
              }

              const nextDelivered = cur.deliveredMl + effectiveDelta;
              const isPermang = state.scene === 'scene1' || state.scene === 'scene2';
              const mno2Hit = isPermang && cur.acidAdded === 'none' && nextDelivered > 0.15;

              // Transient bloom fades slower if cold oxalate (Scene 1) and faster with swirling
              const hotBoost = state.scene === 'scene1' && cur.flaskTempC < 55 ? 0.35 : 1.0;
              const nextBloom = Math.min(1, cur.bloomIntensity + effectiveDelta * 2.2);

              patch({
                deliveredMl: nextDelivered,
                buretteFilledMl: BURETTE_CAPACITY_ML - next.buretteReadingMl,
                mno2Precipitate: cur.mno2Precipitate || mno2Hit,
                bloomIntensity: isPermang ? nextBloom : 0,
                cl2BubblesActive:
                  isPermang && cur.acidAdded === 'hcl' && nextDelivered > 0.2
                    ? true
                    : cur.cl2BubblesActive,
              });
              void hotBoost;
            } else {
              // Flowing onto bench if nothing docked (still drains burette)
              patch({
                buretteReadingMl: nextReading,
                buretteFilledMl: BURETTE_CAPACITY_ML - nextReading,
              });
            }
          }

          // 5. Swirl energy & bloom kinetic decay
          if (cur.swirlEnergy > 0.01) {
            patch({ swirlEnergy: Math.max(0, cur.swirlEnergy - dt * 1.45) });
          }
          if (next.bloomIntensity > 0.01) {
            const tempFactor =
              state.scene === 'scene1' && next.flaskTempC < 55 ? 0.4 : 1.25;
            const decay = (0.35 + next.swirlEnergy * 2.1) * tempFactor * dt;
            patch({ bloomIntensity: Math.max(0, next.bloomIntensity - decay) });
          }

          if (next === cur) return prev;
          return { ...prev, [key]: next };
        });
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
  }, [isPhysicsNeeded, lab.scene, layout]);

  const startToolDrag = (tool: ActiveToolId, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });
    setActiveTool(tool);
    setDragPos(pt);
    if (tool === 'flask') {
      lastSwirlPosRef.current = pt;
    }
  };

  const handleToolMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!activeTool) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: vb,
    });
    setDragPos(pt);

    if (activeTool === 'flask' && lastSwirlPosRef.current) {
      const dist = Math.hypot(
        pt.x - lastSwirlPosRef.current.x,
        pt.y - lastSwirlPosRef.current.y
      );
      if (dist > 2) {
        setLab((prev) => {
          const cur = prev[activeSceneKey];
          return {
            ...prev,
            [activeSceneKey]: {
              ...cur,
              swirlEnergy: Math.min(1, cur.swirlEnergy + dist * 0.03),
            },
          };
        });
      }
      lastSwirlPosRef.current = pt;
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

    if (tool === 'waste-beaker') {
      const under =
        Math.hypot(pt.x - (layout.wasteDock.x + 38), pt.y - (layout.wasteDock.y + 30)) < 78;
      setLab((prev) => ({
        ...prev,
        [activeSceneKey]: {
          ...prev[activeSceneKey],
          wasteBeakerUnderBurette: under,
          flaskDockedUnderBurette: under ? false : prev[activeSceneKey].flaskDockedUnderBurette,
        },
      }));
    } else if (tool === 'flask') {
      const nearBurette =
        Math.hypot(pt.x - (layout.underTipDock.x + 50), pt.y - (layout.underTipDock.y + 52)) < 80;
      const nearHotplate =
        lab.scene === 'scene1' &&
        Math.hypot(pt.x - (layout.hotplateDock.x + 50), pt.y - (layout.hotplateDock.y + 55)) < 82;
      setLab((prev) => ({
        ...prev,
        [activeSceneKey]: {
          ...prev[activeSceneKey],
          flaskDockedUnderBurette: nearBurette,
          flaskOnHotplate: nearHotplate && !nearBurette,
          wasteBeakerUnderBurette: nearBurette
            ? false
            : prev[activeSceneKey].wasteBeakerUnderBurette,
        },
      }));
    } else if (tool === 'thermometer' && lab.scene === 'scene1') {
      const fPos = activeRun.flaskDockedUnderBurette
        ? layout.underTipDock
        : activeRun.flaskOnHotplate
          ? layout.hotplateDock
          : layout.flaskRest;
      const inFlask = Math.hypot(pt.x - (fPos.x + 50), pt.y - (fPos.y + 24)) < 74;
      setLab((prev) => ({
        ...prev,
        [activeSceneKey]: {
          ...prev[activeSceneKey],
          thermometerInFlask: inFlask,
        },
      }));
    }

    // Guidance alerts for Exam vs Training when dropping key reagents
    if (tool === 'h2so4-bottle' && activeRun.acidAdded === 'h2so4') {
      labAudio.playSuccess();
    } else if (tool === 'hcl-bottle' && activeRun.acidAdded === 'hcl') {
      showToast(
        'warning',
        'تنبيه: حمض HCl يتفاعل مع KMnO₄ ويُنتج غاز Cl₂ مما يفسد الدقة.',
        'Warning: HCl reduces KMnO₄ to Cl₂ gas, causing +8.5% error.',
        true
      );
    } else if (tool === 'starch-dropper' && activeRun.starchAdded) {
      if (activeRun.starchPremature) {
        showToast(
          'warning',
          'تنبيه: تمت إضافة النشاء قبل الأصفر القشّي (خطأ +4.5%).',
          'Warning: Starch added prematurely before pale straw yellow (+4.5% error).',
          true
        );
      } else {
        labAudio.playSuccess();
      }
    }

    setActiveTool(null);
    setDragPos(null);
    lastSwirlPosRef.current = null;
  };

  const lockReading = (kind: 'v0' | 'vf') => {
    labAudio.playClick();
    const observed = getObservedBuretteReadingMl(
      activeRun.buretteReadingMl,
      activeRun.eyeAngleDeg
    );
    setLab((prev) => {
      const cur = prev[activeSceneKey];
      if (kind === 'v0') {
        return {
          ...prev,
          [activeSceneKey]: {
            ...cur,
            v0Locked: true,
            v0ObservedMl: observed,
            v0TrueMl: cur.buretteReadingMl,
            v0EyeAngleDeg: cur.eyeAngleDeg,
          },
        };
      }
      return {
        ...prev,
        [activeSceneKey]: {
          ...cur,
          vfLocked: true,
          vfObservedMl: observed,
          vfTrueMl: cur.buretteReadingMl,
          vfEyeAngleDeg: cur.eyeAngleDeg,
          stopcockAngleDeg: 0,
        },
      };
    });
    showToast(
      'success',
      kind === 'v0'
        ? `تم تسجيل V₀ = ${observed.toFixed(2)} mL`
        : `تم تسجيل V_f = ${observed.toFixed(2)} mL`,
      kind === 'v0'
        ? `Recorded V₀ = ${observed.toFixed(2)} mL`
        : `Recorded V_f = ${observed.toFixed(2)} mL`
    );
  };

  const evaluation = useMemo(
    () => (lab.submitted ? evaluateRedoxLab(lab) : null),
    [lab]
  );

  const dv1Ml = useMemo(
    () =>
      lab.s1.v0ObservedMl !== null && lab.s1.vfObservedMl !== null
        ? Math.max(0, lab.s1.vfObservedMl - lab.s1.v0ObservedMl)
        : lab.s1.deliveredMl,
    [lab.s1]
  );
  const dv2Ml = useMemo(
    () =>
      lab.s2.v0ObservedMl !== null && lab.s2.vfObservedMl !== null
        ? Math.max(0, lab.s2.vfObservedMl - lab.s2.v0ObservedMl)
        : lab.s2.deliveredMl,
    [lab.s2]
  );
  const dv3Ml = useMemo(
    () =>
      lab.s3.v0ObservedMl !== null && lab.s3.vfObservedMl !== null
        ? Math.max(0, lab.s3.vfObservedMl - lab.s3.v0ObservedMl)
        : lab.s3.deliveredMl,
    [lab.s3]
  );

  const calcContextValues = useMemo(
    () => [
      { label: 'n_MnO4', value: '0.5000' },
      { label: 'V_aliquot', value: FE2_VOLUME_ML.toFixed(2) },
      { label: 'Na2S2O3', value: '0.1000' },
      ...(dv1Ml > 0 ? [{ label: 'ΔV₁', value: dv1Ml.toFixed(2) }] : []),
      ...(dv2Ml > 0 ? [{ label: 'ΔV₂', value: dv2Ml.toFixed(2) }] : []),
      ...(dv3Ml > 0 ? [{ label: 'ΔV₃', value: dv3Ml.toFixed(2) }] : []),
      ...(lab.calcKmno4Str.trim()
        ? [{ label: 'KMnO4', value: lab.calcKmno4Str.trim() }]
        : []),
    ],
    [dv1Ml, dv2Ml, dv3Ml, lab.calcKmno4Str]
  );

  useEffect(() => {
    diagCtx?.setCalculatorContextValues(calcContextValues);
  }, [diagCtx, calcContextValues]);

  const handleSubmitReport = () => {
    labAudio.playSuccess();
    const result = evaluateRedoxLab(lab);
    setLab((prev) => ({ ...prev, submitted: true }));
    if (!reportedRef.current) {
      reportedRef.current = true;
      onCompleted?.(result.score, result.passed);
    }
  };

  // Live optical state for active flask
  const optical = useMemo(
    () =>
      lab.scene === 'scene4'
        ? computeRedoxFlaskOpticalState('scene1', lab.s1, veq1Ml)
        : computeRedoxFlaskOpticalState(lab.scene, activeRun, activeNominalVeq),
    [lab.scene, lab.s1, veq1Ml, activeRun, activeNominalVeq]
  );

  // Sticky instruction banner text
  const bannerText = (() => {
    if (runMode === 'realistic') {
      if (lab.scene === 'scene1') {
        return {
          ar: 'المرحلة 1 (امتحان): قيّس KMnO₄ باستخدام Na₂C₂O₄ القياسي (25.00 mL). حرية تامة بدون تلميحات.',
          en: 'Scene 1 (Exam): Standardize KMnO₄ against 25.00 mL Na₂C₂O₄. Full freedom, no hints.',
        };
      }
      if (lab.scene === 'scene2') {
        return {
          ar: 'المرحلة 2 (امتحان): قدّر تركيز Fe²⁺ المجهول (25.00 mL) بالبرمنغنات القياسية.',
          en: 'Scene 2 (Exam): Assay unknown 25.00 mL Fe²⁺ with standardized KMnO₄.',
        };
      }
      if (lab.scene === 'scene3') {
        return {
          ar: 'المرحلة 3 (امتحان): عاير I₂ المجهول (25.00 mL) بمحلول Na₂S₂O₃ 0.1000 M.',
          en: 'Scene 3 (Exam): Titrate unknown 25.00 mL I₂ with 0.1000 M Na₂S₂O₃.',
        };
      }
      return {
        ar: 'أدخل التراكيز المحسوبة واعتماد التقرير لفتح التقييم وجسر الواقع.',
        en: 'Enter your calculated molarities and submit to unlock QC autopsy & Reality Bridge.',
      };
    }

    if (lab.scene === 'scene1') {
      if (activeRun.buretteFilledMl < 35)
        return {
          ar: '1) اسحب قارورة KMnO₄ إلى قمع السحاحة لملئها.',
          en: '1) Drag the KMnO₄ bottle over the burette funnel to fill it.',
        };
      if (activeRun.buretteHasBubble)
        return {
          ar: '2) اسحب كأس النفايات تحت طرف السحاحة وأدر الصنبور لإخراج فقاعة الهواء.',
          en: '2) Place Waste Beaker under the tip and rotate the stopcock to bleed the air bubble.',
        };
      if (!activeRun.v0Locked)
        return {
          ar: '3) اضبط العين على 0° واقرأ الحافة العليا ثم سجّل القراءة الابتدائية.',
          en: '3) Align eye level to 0° (top edge) and lock the initial reading V₀.',
        };
      if (activeRun.acidAdded === 'none')
        return {
          ar: '4) اسحب قارورة H₂SO₄ 1 M فوق دورق الأوكسالات لتحميضه.',
          en: '4) Drag 1 M H₂SO₄ over the oxalate flask to acidify it.',
        };
      if (activeRun.maxTempReachedC < 55)
        return {
          ar: '5) اسحب الدورق إلى السخّان (وضع مقياس الحرارة داخله) حتى 60–70 °C.',
          en: '5) Drag the flask onto the Hotplate (insert thermometer) until 60–70 °C.',
        };
      if (!activeRun.flaskDockedUnderBurette)
        return {
          ar: '6) اسحب الدورق الساخن أسفل طرف السحاحة.',
          en: '6) Drag the hot flask directly beneath the burette tip.',
        };
      if (!activeRun.vfLocked)
        return {
          ar: '7) أدر الصنبور وحرّك الدورق دائرياً حتى وردي باهت ثابت ثم سجّل النهائية.',
          en: '7) Rotate stopcock & swirl circularly until faint persistent pink, then lock V_f.',
        };
      return {
        ar: 'ممتاز! انتقل للمرحلة 2 لتقدير Fe²⁺.',
        en: 'Great! Proceed to Scene 2 to assay unknown Fe²⁺.',
      };
    }

    if (lab.scene === 'scene2') {
      if (activeRun.buretteFilledMl < 30)
        return {
          ar: '1) أعد ملء السحاحة بمحلول KMnO₄ وأخرج فقاعة الهواء.',
          en: '1) Refill burette with KMnO₄ and bleed the tip air bubble.',
        };
      if (activeRun.buretteHasBubble)
        return {
          ar: '2) اسحب كأس النفايات تحت الطرف وأدر الصنبور لإخراج الفقاعة.',
          en: '2) Dock Waste Beaker and rotate stopcock to bleed the air bubble.',
        };
      if (activeRun.acidAdded === 'none')
        return {
          ar: '3) اسحب H₂SO₄ 1 M فوق دورق Fe²⁺ (لا حاجة للتسخين).',
          en: '3) Drag 1 M H₂SO₄ over the Fe²⁺ flask (no heating needed).',
        };
      if (!activeRun.flaskDockedUnderBurette)
        return {
          ar: '4) اسحب الدورق تحت طرف السحاحة وعاير حتى وردي باهت.',
          en: '4) Dock flask under burette tip and titrate to faint pink.',
        };
      return {
        ar: 'سجّل V_f ثم انتقل إلى المعايرة اليودية (المرحلة 3).',
        en: 'Lock V_f then advance to Iodometry (Scene 3).',
      };
    }

    if (lab.scene === 'scene3') {
      if (activeRun.buretteFilledMl < 30)
        return {
          ar: '1) اسحب قارورة Na₂S₂O₃ 0.1000 M الشفافة لملء السحاحة.',
          en: '1) Drag clear 0.1000 M Na₂S₂O₃ over the funnel to fill burette.',
        };
      if (activeRun.buretteHasBubble)
        return {
          ar: '2) أخرج فقاعة الهواء في كأس النفايات ثم سجّل V₀ (قاع التقعّر).',
          en: '2) Bleed air bubble into Waste Beaker and lock V₀ (bottom meniscus).',
        };
      if (!activeRun.starchAdded && activeRun.deliveredMl < veq3Ml * 0.8)
        return {
          ar: '3) ضع دورق اليود تحت السحاحة وعاير حتى يصبح أصفر قشّياً باهتاً.',
          en: '3) Dock I₂ flask and titrate until pale straw yellow before adding starch.',
        };
      if (!activeRun.starchAdded)
        return {
          ar: '4) الآن اسحب قطارة النشاء 1% فوق الدورق (سيتحول للأزرق النيلي).',
          en: '4) Now drag the 1% Starch dropper over the flask (snaps to indigo-blue).',
        };
      return {
        ar: '5) أضف قطرات بطيئة بالصنبور حتى يختفي اللون تماماً ثم سجّل V_f.',
        en: '5) Drip slowly via stopcock until crystal colorless, then lock V_f.',
      };
    }

    return {
      ar: 'احسب التراكيز المولارية ثم اعتمد التقرير',
      en: 'Calculate molarities and submit report',
    };
  })();

  const ghostCue = useMemo<{
    stepKey: string;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    targetLabel: string;
  } | null>(() => {
    if (contextLabMode !== 'training' || lab.scene === 'scene4' || lab.submitted) return null;
    const pourLbl = isAr ? 'اسكب هنا' : 'Pour here';
    const dropLbl = isAr ? 'أفلت هنا' : 'Drop here';
    const swirlLbl = isAr ? 'حرّك دائرياً' : 'Swirl';
    const curFlaskPos = activeRun.flaskDockedUnderBurette
      ? layout.underTipDock
      : activeRun.flaskOnHotplate
        ? layout.hotplateDock
        : layout.flaskRest;
    const flaskNeck = { x: curFlaskPos.x + 50, y: curFlaskPos.y + 18 };
    const flaskBody = { x: curFlaskPos.x + 50, y: curFlaskPos.y + 56 };
    const underTipPt = { x: layout.underTipDock.x + 50, y: layout.underTipDock.y + 46 };
    const wasteDockPt = { x: layout.wasteDock.x + 36, y: layout.wasteDock.y + 30 };

    if (lab.scene === 'scene1') {
      if (activeRun.buretteFilledMl < 35) {
        return { stepKey: 'r1-fill', from: layout.shelfTitrant, to: layout.funnelTop, actionType: 'drag', targetLabel: pourLbl };
      }
      if (activeRun.buretteHasBubble) {
        return { stepKey: 'r1-bleed', from: { x: layout.wasteRest.x + 36, y: layout.wasteRest.y + 22 }, to: wasteDockPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!activeRun.v0Locked) {
        return null;
      }
      if (activeRun.acidAdded === 'none') {
        return { stepKey: 'r1-h2so4', from: layout.shelfAcid1, to: flaskNeck, actionType: 'drag', targetLabel: pourLbl };
      }
      if (activeRun.maxTempReachedC < 55) {
        return { stepKey: 'r1-heat', from: flaskBody, to: { x: layout.hotplateDock.x + 50, y: layout.hotplateDock.y + 52 }, actionType: 'drag', targetLabel: isAr ? 'سخّن هنا' : 'Heat' };
      }
      if (!activeRun.flaskDockedUnderBurette) {
        return { stepKey: 'r1-dock', from: flaskBody, to: underTipPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!activeRun.vfLocked) {
        return { stepKey: 'r1-swirl', from: flaskBody, to: flaskBody, actionType: 'swirl', targetLabel: swirlLbl };
      }
      return null;
    }

    if (lab.scene === 'scene2') {
      if (activeRun.buretteFilledMl < 30) {
        return { stepKey: 'r2-fill', from: layout.shelfTitrant, to: layout.funnelTop, actionType: 'drag', targetLabel: pourLbl };
      }
      if (activeRun.buretteHasBubble) {
        return { stepKey: 'r2-bleed', from: { x: layout.wasteRest.x + 36, y: layout.wasteRest.y + 22 }, to: wasteDockPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (activeRun.acidAdded === 'none') {
        return { stepKey: 'r2-h2so4', from: layout.shelfAcid1, to: flaskNeck, actionType: 'drag', targetLabel: pourLbl };
      }
      if (!activeRun.flaskDockedUnderBurette) {
        return { stepKey: 'r2-dock', from: flaskBody, to: underTipPt, actionType: 'drag', targetLabel: dropLbl };
      }
      if (!activeRun.vfLocked) {
        return { stepKey: 'r2-swirl', from: flaskBody, to: flaskBody, actionType: 'swirl', targetLabel: swirlLbl };
      }
      return null;
    }

    // Scene 3: Iodometry
    if (activeRun.buretteFilledMl < 30) {
      return { stepKey: 'r3-fill', from: layout.shelfTitrant, to: layout.funnelTop, actionType: 'drag', targetLabel: pourLbl };
    }
    if (activeRun.buretteHasBubble) {
      return { stepKey: 'r3-bleed', from: { x: layout.wasteRest.x + 36, y: layout.wasteRest.y + 22 }, to: wasteDockPt, actionType: 'drag', targetLabel: dropLbl };
    }
    if (!activeRun.flaskDockedUnderBurette) {
      return { stepKey: 'r3-dock', from: flaskBody, to: underTipPt, actionType: 'drag', targetLabel: dropLbl };
    }
    if (!activeRun.starchAdded && activeRun.deliveredMl >= veq3Ml * 0.8) {
      return { stepKey: 'r3-starch', from: layout.shelfExtra, to: flaskNeck, actionType: 'drag', targetLabel: isAr ? 'قطّر النشاء' : 'Starch' };
    }
    if (!activeRun.vfLocked) {
      return { stepKey: 'r3-swirl', from: flaskBody, to: flaskBody, actionType: 'swirl', targetLabel: swirlLbl };
    }
    return null;
  }, [contextLabMode, lab.scene, lab.submitted, activeRun, layout, veq3Ml, isAr]);

  const isZeroScrollBench = lab.scene !== 'scene4';
  const liveObservedMl = getObservedBuretteReadingMl(
    activeRun.buretteReadingMl,
    activeRun.eyeAngleDeg
  );

  // Active flask screen position
  const flaskPos = activeRun.flaskDockedUnderBurette
    ? layout.underTipDock
    : activeRun.flaskOnHotplate
      ? layout.hotplateDock
      : layout.flaskRest;
  const renderedFlaskPos =
    activeTool === 'flask' && dragPos
      ? { x: dragPos.x - 50, y: dragPos.y - 52 }
      : flaskPos;

  const renderedWastePos =
    activeTool === 'waste-beaker' && dragPos
      ? { x: dragPos.x - 36, y: dragPos.y - 30 }
      : activeRun.wasteBeakerUnderBurette
        ? layout.wasteDock
        : layout.wasteRest;

  const renderedThermoPos =
    activeTool === 'thermometer' && dragPos
      ? { x: dragPos.x, y: dragPos.y }
      : activeRun.thermometerInFlask
        ? {
            x: renderedFlaskPos.x + 62,
            y: renderedFlaskPos.y - 44,
          }
        : layout.thermoRest;

  const completedRuns = [lab.s1, lab.s2, lab.s3].filter((r) => r.vfLocked).length;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="redox-titration-lab"
      data-lab-mode={contextLabMode}
      className={
        isZeroScrollBench
          ? 'h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 select-none safe-area-lab lab-safe-scroll-landscape'
          : 'min-h-screen flex flex-col bg-slate-50 text-slate-900 safe-area-lab'
      }
    >
      {/* Compact Sticky Header + Tabs + Permanently Pinned Instruction Banner */}
      <header className="shrink-0 sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 h-11 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label={isAr ? 'العودة إلى المكتبة' : 'Back to library'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              {isAr ? (
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isAr ? 'المكتبة' : 'Library'}</span>
            </button>
            <div className="hidden sm:flex items-center gap-1 min-w-0">
              <FlaskConical className="w-4 h-4 text-purple-700 shrink-0" aria-hidden="true" />
              <h1 className="text-sm font-extrabold text-slate-900 whitespace-nowrap truncate">
                {isAr ? 'معايرة الأكسدة والاختزال' : 'Redox Titration'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LabModeToggle
              labMode={contextLabMode}
              onLabModeChange={handleModeChange}
              compact
              testIdPrefix="redox-mode-toggle"
            />
            <button
              type="button"
              data-testid="redox-log-btn"
              onClick={() => setLogDrawerOpen((v) => !v)}
              aria-label={isAr ? 'سجل القراءات' : 'Titration Log'}
              className="h-7 px-1.5 sm:px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{isAr ? 'السجل' : 'Log'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLabPadOpen(true)}
              aria-label={isAr ? 'فتح دليل LabPad' : 'Open LabPad'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">LabPad</span>
            </button>
            <button
              type="button"
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              aria-label={isAr ? 'تبديل اللغة' : 'Switch language'}
              className="h-7 px-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-[10.5px] font-extrabold cursor-pointer shrink-0"
            >
              {isAr ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
              className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {onRequestTour && (
              <button
                type="button"
                onClick={onRequestTour}
                aria-label={isAr ? 'جولة سريعة' : 'Quick tour'}
                className="hidden sm:inline-flex w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-700 items-center justify-center cursor-pointer shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              data-testid="redox-reset-btn"
              onClick={handleReset}
              aria-label={isAr ? 'إعادة ضبط' : 'Reset'}
              className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Scene Tabs Row */}
        <div className="max-w-7xl mx-auto px-2 sm:px-4 pb-1 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {SCENE_TABS.map((t) => {
              const active = lab.scene === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`redox-scene-tab-${t.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    setLab((prev) => ({ ...prev, scene: t.id }));
                  }}
                  className={`h-7 px-1.5 sm:px-2.5 rounded-lg text-[10px] sm:text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full text-[9px] font-black inline-flex items-center justify-center ${
                      active ? 'bg-purple-400 text-slate-950' : 'bg-white text-slate-700'
                    }`}
                  >
                    {t.num}
                  </span>
                  <span>{renderChemBidi(isAr ? t.ar : t.en, isAr)}</span>
                </button>
              );
            })}
          </div>
          <span
            dir="ltr"
            className="font-lab-mono text-[10px] font-extrabold text-slate-600 px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 shrink-0"
          >
            {completedRuns}/3
          </span>
        </div>

        {/* Permanently Pinned Current-Step Banner */}
        <PinnedStepBanner
          mode={contextLabMode}
          isAr={isAr}
          testId="redox-guidance-banner"
          showMeTestId="redox-show-me-btn"
          tone="purple"
          instruction={renderChemBidi(isAr ? bannerText.ar : bannerText.en, isAr)}
          onShowMe={ghostCue ? handleShowMe : undefined}
          rightSlot={
            lab.scene !== 'scene4' ? (
              <span
                dir="ltr"
                data-testid="redox-live-readings-pill"
                className="px-1.5 py-0.5 rounded-md border border-slate-300 bg-white font-lab-mono text-[9.5px] font-extrabold text-slate-800 whitespace-nowrap shrink-0"
              >
                {`${activeRun.v0ObservedMl !== null ? activeRun.v0ObservedMl.toFixed(2) : '—'} / ${activeRun.vfObservedMl !== null ? activeRun.vfObservedMl.toFixed(2) : liveObservedMl.toFixed(2)}`}
              </span>
            ) : undefined
          }
        />
      </header>

      {/* Compact Toast */}
      {toast && (
        <div
          className={`fixed top-28 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-xl border shadow-md text-xs font-extrabold max-w-[92vw] ${
            toast.tone === 'success'
              ? 'bg-emerald-600 text-white border-emerald-700'
              : toast.tone === 'warning' || toast.tone === 'error'
                ? 'bg-amber-500 text-slate-950 border-amber-600'
                : 'bg-slate-900 text-white border-slate-950'
          }`}
        >
          {renderChemBidi(toast.text, isAr)}
        </div>
      )}

      {/* Main Workspace */}
      <main
        className={
          isZeroScrollBench
            ? 'flex-1 min-h-0 w-full flex flex-col items-center justify-center p-1 sm:p-2 overflow-hidden'
            : 'flex-1 max-w-4xl w-full mx-auto px-3 sm:px-5 py-3 space-y-3'
        }
      >
        {lab.scene !== 'scene4' ? (
          <section className="w-full h-full min-h-0 flex flex-col items-center justify-center gap-1">
            {/* Compact Notebook Record Bar (NO dispensing buttons — only recording V0/Vf & fresh-flask icon) */}
            <div className="shrink-0 w-full max-w-4xl flex items-center justify-between gap-1.5 px-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="redox-lock-v0-btn"
                  onClick={() => lockReading('v0')}
                  className={`h-6 px-2 rounded-md border text-[10px] font-extrabold cursor-pointer whitespace-nowrap ${
                    activeRun.v0Locked
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {isAr ? 'تسجيل ' : 'Lock '}
                  <ChemText>V₀</ChemText>
                </button>
                <button
                  type="button"
                  data-testid="redox-lock-vf-btn"
                  onClick={() => lockReading('vf')}
                  className={`h-6 px-2 rounded-md border text-[10px] font-extrabold cursor-pointer whitespace-nowrap ${
                    activeRun.vfLocked
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {isAr ? 'تسجيل ' : 'Lock '}
                  <ChemText>V_f</ChemText>
                </button>
              </div>
              <div className="flex items-center gap-1 text-[10px] font-extrabold text-slate-600">
                <button
                  type="button"
                  data-testid="redox-fresh-flask-btn"
                  onClick={handleResetActiveFlask}
                  aria-label={isAr ? 'دورق نظيف جديد' : 'Fresh clean flask'}
                  className="h-6 px-2 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{isAr ? 'دورق جديد' : 'Fresh'}</span>
                </button>
              </div>
            </div>

            {/* Pure Unlimited SVG Interactive Workbench */}
            <div className="w-full flex-1 min-h-0 max-w-4xl rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs overflow-hidden flex items-center justify-center">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${vb.width} ${vb.height}`}
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full touch-none select-none block"
                style={{ touchAction: 'none', userSelect: 'none' }}
                data-testid="redox-workbench-svg"
              >
                {/* Lab bench backdrop & reagent shelf */}
                <rect x="0" y="0" width={vb.width} height={layout.benchY} fill="#F8FAFC" />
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
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                />

                {/* Hotplate (Scene 1 only) */}
                {lab.scene === 'scene1' && (
                  <CompactHotplateSVG
                    x={layout.hotplate.x}
                    y={layout.hotplate.y}
                    heating={activeRun.flaskOnHotplate}
                    tempC={activeRun.flaskTempC}
                    lang={lang}
                    highlight={activeRun.acidAdded === 'h2so4' && activeRun.maxTempReachedC < 55}
                  />
                )}

                {/* Tactile 50.00 mL Burette with rotatable stopcock */}
                <TactileBuretteSVG
                  x={layout.burette.x}
                  y={layout.burette.y}
                  scale={layout.burette.scale}
                  readingMl={activeRun.buretteReadingMl}
                  liquidType={activeLiquidType}
                  hasBubble={activeRun.buretteHasBubble}
                  funnelOnBurette={activeRun.funnelOnBurette}
                  stopcockAngleDeg={activeRun.stopcockAngleDeg}
                  onChangeStopcockAngle={(deg) =>
                    setLab((prev) => ({
                      ...prev,
                      [activeSceneKey]: {
                        ...prev[activeSceneKey],
                        stopcockAngleDeg: deg,
                      },
                    }))
                  }
                  pouringIntoTip={activeTool === 'titrant-bottle'}
                  dropPhase={dropPhase}
                  lang={lang}
                  highlightFunnel={runMode === 'guided' && activeRun.buretteFilledMl < 30}
                  highlightStopcock={
                    runMode === 'guided' &&
                    ((activeRun.buretteHasBubble && activeRun.wasteBeakerUnderBurette) ||
                      (activeRun.flaskDockedUnderBurette && !activeRun.vfLocked))
                  }
                  testId="redox-burette"
                />

                {/* Integrated Vertical Eye-Level Meniscus Zoom Loupe */}
                <BuretteMeniscusLoupeSVG
                  cx={layout.loupe.cx}
                  cy={layout.loupe.cy}
                  radius={layout.loupe.radius}
                  trueReadingMl={activeRun.buretteReadingMl}
                  liquidType={activeLiquidType}
                  eyeAngleDeg={activeRun.eyeAngleDeg}
                  onChangeEyeAngle={(deg) =>
                    setLab((prev) => ({
                      ...prev,
                      [activeSceneKey]: {
                        ...prev[activeSceneKey],
                        eyeAngleDeg: deg,
                      },
                    }))
                  }
                  mode={runMode}
                  lang={lang}
                  visible={activeRun.buretteFilledMl > 1}
                />

                {/* Waste Beaker (draggable under burette tip to bleed air bubble) */}
                <g
                  data-testid="redox-waste-beaker"
                  transform={`translate(${renderedWastePos.x}, ${renderedWastePos.y})`}
                  onPointerDown={(e) => startToolDrag('waste-beaker', e)}
                  onPointerMove={handleToolMove}
                  onPointerUp={endToolDrag}
                  onPointerCancel={endToolDrag}
                  style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
                >
                  <rect x="0" y="0" width="72" height="68" fill="transparent" />
                  <path
                    d="M 14,10 L 58,10 L 54,60 Q 54,64 48,64 L 24,64 Q 18,64 18,60 Z"
                    fill="rgba(241,245,249,0.85)"
                    stroke="#64748B"
                    strokeWidth="1.6"
                  />
                  <rect
                    x="18"
                    y="46"
                    width="36"
                    height="17"
                    rx="2"
                    fill={
                      activeRun.buretteBubbleFlushed
                        ? activeLiquidType === 'opaque-purple'
                          ? 'rgba(107,33,168,0.55)'
                          : 'rgba(125,211,252,0.55)'
                        : 'rgba(203,213,225,0.35)'
                    }
                  />
                  <text
                    x="36"
                    y="38"
                    textAnchor="middle"
                    fontSize="7"
                    fontWeight="800"
                    fill="#334155"
                    direction={isAr ? 'rtl' : 'ltr'}
                  >
                    {isAr ? 'نفايات' : 'Waste'}
                  </text>
                </g>

                {/* Active 250 mL Erlenmeyer Redox Flask */}
                <RedoxFlaskSVG
                  x={renderedFlaskPos.x}
                  y={renderedFlaskPos.y}
                  scale={1.0}
                  optical={optical}
                  tempC={activeRun.flaskTempC}
                  swirlEnergy={activeRun.swirlEnergy}
                  labelText={
                    lab.scene === 'scene1'
                      ? 'Na₂C₂O₄'
                      : lab.scene === 'scene2'
                        ? 'Fe²⁺'
                        : 'I₂ / I₃⁻'
                  }
                  lang={lang}
                  onPointerDown={(e) => startToolDrag('flask', e)}
                  onPointerMove={handleToolMove}
                  onPointerUp={endToolDrag}
                  highlight={
                    runMode === 'guided' &&
                    activeRun.acidAdded !== 'none' &&
                    !activeRun.flaskDockedUnderBurette
                  }
                  testId="redox-flask"
                />

                {/* Reused DigitalThermometerSVG (Scene 1 heating verification) */}
                {lab.scene === 'scene1' && (
                  <DigitalThermometerSVG
                    x={renderedThermoPos.x}
                    y={renderedThermoPos.y}
                    lang={lang}
                    temperatureC={activeRun.flaskTempC}
                    trend={
                      activeRun.flaskOnHotplate && activeRun.flaskTempC < 67
                        ? 'up'
                        : activeRun.flaskTempC > 24.5
                          ? 'down'
                          : 'flat'
                    }
                    probePlacement={activeRun.thermometerInFlask ? 'bottom' : 'out'}
                    onPointerDown={(e) => startToolDrag('thermometer', e)}
                    onPointerMove={handleToolMove}
                    onPointerUp={endToolDrag}
                    highlight={activeRun.flaskOnHotplate && !activeRun.thermometerInFlask}
                  />
                )}

                {/* Bottom Reagent Shelf — PURE DRAG-AND-POUR TOOLS */}
                <g>
                  {/* 1. Titrant Bottle (KMnO4 or Na2S2O3) */}
                  <DraggableBottleSVG
                    testId="redox-titrant-bottle"
                    x={
                      activeTool === 'titrant-bottle' && dragPos
                        ? dragPos.x
                        : layout.shelfTitrant.x
                    }
                    y={
                      activeTool === 'titrant-bottle' && dragPos
                        ? dragPos.y
                        : layout.shelfTitrant.y
                    }
                    label={lab.scene === 'scene3' ? 'Na₂S₂O₃' : 'KMnO₄'}
                    subLabel={lab.scene === 'scene3' ? '0.1000 M' : isAr ? 'المعاير' : 'Titrant'}
                    fillColor={lab.scene === 'scene3' ? '#E0F2FE' : '#6B21A8'}
                    textColor={lab.scene === 'scene3' ? '#0C4A6E' : '#FFFFFF'}
                    tilted={activeTool === 'titrant-bottle'}
                    onPointerDown={(e) => startToolDrag('titrant-bottle', e)}
                    onPointerMove={handleToolMove}
                    onPointerUp={endToolDrag}
                  />

                  {/* 2. Scene 1 & 2: 1 M H2SO4 + Distractor 1 M HCl | Scene 3: 1% Starch Dropper */}
                  {lab.scene !== 'scene3' ? (
                    <>
                      <DraggableBottleSVG
                        testId="redox-h2so4-bottle"
                        x={
                          activeTool === 'h2so4-bottle' && dragPos
                            ? dragPos.x
                            : layout.shelfAcid1.x
                        }
                        y={
                          activeTool === 'h2so4-bottle' && dragPos
                            ? dragPos.y
                            : layout.shelfAcid1.y
                        }
                        label="H₂SO₄"
                        subLabel="1 M"
                        fillColor="#FEF3C7"
                        textColor="#78350F"
                        tilted={activeTool === 'h2so4-bottle'}
                        onPointerDown={(e) => startToolDrag('h2so4-bottle', e)}
                        onPointerMove={handleToolMove}
                        onPointerUp={endToolDrag}
                      />
                      <DraggableBottleSVG
                        testId="redox-hcl-bottle"
                        x={
                          activeTool === 'hcl-bottle' && dragPos
                            ? dragPos.x
                            : layout.shelfAcid2.x
                        }
                        y={
                          activeTool === 'hcl-bottle' && dragPos
                            ? dragPos.y
                            : layout.shelfAcid2.y
                        }
                        label="HCl"
                        subLabel="1 M"
                        fillColor="#E2E8F0"
                        textColor="#334155"
                        tilted={activeTool === 'hcl-bottle'}
                        onPointerDown={(e) => startToolDrag('hcl-bottle', e)}
                        onPointerMove={handleToolMove}
                        onPointerUp={endToolDrag}
                      />
                    </>
                  ) : (
                    <g
                      data-testid="redox-starch-dropper"
                      transform={`translate(${
                        activeTool === 'starch-dropper' && dragPos
                          ? dragPos.x
                          : layout.shelfAcid1.x
                      }, ${
                        activeTool === 'starch-dropper' && dragPos
                          ? dragPos.y
                          : layout.shelfAcid1.y
                      }) rotate(${activeTool === 'starch-dropper' ? -30 : 0})`}
                      onPointerDown={(e) => startToolDrag('starch-dropper', e)}
                      onPointerMove={handleToolMove}
                      onPointerUp={endToolDrag}
                      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
                    >
                      <rect x="-32" y="-42" width="64" height="84" fill="transparent" />
                      <ellipse cx="0" cy="-22" rx="9" ry="11" fill="#1E1B4B" stroke="#0F172A" strokeWidth="1.2" />
                      <path d="M -4,-12 L 4,-12 L 1.6,24 L -1.6,24 Z" fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
                      <text x="0" y="38" textAnchor="middle" fontSize="8" fontWeight="800" fill="#1E1B4B">
                        {isAr ? 'نشاء 1%' : '1% Starch'}
                      </text>
                    </g>
                  )}

                  {/* Shelf legend showing delivered volume & acid status */}
                  <g transform={`translate(${layout.shelfWaste.x}, ${layout.shelfWaste.y})`} pointerEvents="none">
                    <rect x="-42" y="-26" width="84" height="52" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                    <text x="0" y="-8" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#64748B" direction={isAr ? 'rtl' : 'ltr'}>
                      {isAr ? 'الحجم المضاف' : 'Delivered'}
                    </text>
                    <text x="0" y="9" textAnchor="middle" fontSize="11" fontWeight="900" fill="#0F172A" direction="ltr">
                      {activeRun.deliveredMl.toFixed(2)} mL
                    </text>
                    <text x="0" y="21" textAnchor="middle" fontSize="6.6" fontWeight="700" fill="#475569" direction="ltr">
                      {getStopcockMode(activeRun.stopcockAngleDeg) === 'closed'
                        ? '0°'
                        : `${Math.round(activeRun.stopcockAngleDeg)}°`}
                    </text>
                  </g>
                </g>
                <GhostDragCue
                  active={contextLabMode === 'training' && Boolean(ghostCue)}
                  from={ghostCue?.from ?? { x: 0, y: 0 }}
                  to={ghostCue?.to ?? { x: 0, y: 0 }}
                  actionType={ghostCue?.actionType}
                  targetLabel={ghostCue?.targetLabel}
                  stepKey={ghostCue?.stepKey}
                  idleDelayMs={6000}
                  forceShowTrigger={ghostTrigger}
                  labelDir={isAr ? 'rtl' : 'ltr'}
                  testId="redox-ghost-drag-cue"
                />
              </svg>
            </div>
          </section>
        ) : (
          /* Scene 4: Scrollable Final Report, Stoichiometry Inputs, Autopsy & Reality Bridge */
          <div className="space-y-3" data-testid="redox-scene4-report">
            {/* Summary table of recorded burette readings */}
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr ? 'جدول حجوم المعايرة المسجّلة' : 'Recorded Titration Volumes'}
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-1.5 text-start font-extrabold">{isAr ? 'التجربة' : 'Run'}</th>
                      <th className="py-1.5 font-extrabold"><ChemText>V₀ (mL)</ChemText></th>
                      <th className="py-1.5 font-extrabold"><ChemText>V_f (mL)</ChemText></th>
                      <th className="py-1.5 font-extrabold"><ChemText>ΔV (mL)</ChemText></th>
                    </tr>
                  </thead>
                  <tbody className="font-lab-mono text-[11px]">
                    {[
                      { label: isAr ? '1. تقييس KMnO₄' : '1. KMnO₄ Std', r: lab.s1 },
                      { label: isAr ? '2. تقدير Fe²⁺' : '2. Fe²⁺ Assay', r: lab.s2 },
                      { label: isAr ? '3. المعايرة اليودية' : '3. Iodometry', r: lab.s3 },
                    ].map((row) => {
                      const v0 = row.r.v0ObservedMl;
                      const vf = row.r.vfObservedMl;
                      const dv = v0 !== null && vf !== null ? Math.max(0, vf - v0) : row.r.deliveredMl;
                      return (
                        <tr key={row.label} className="border-b border-slate-100">
                          <td className="py-1.5 font-sans font-bold text-slate-800">
                            {renderChemBidi(row.label, isAr)}
                          </td>
                          <td className="py-1.5 text-center" dir="ltr">{v0 !== null ? v0.toFixed(2) : '—'}</td>
                          <td className="py-1.5 text-center" dir="ltr">{vf !== null ? vf.toFixed(2) : '—'}</td>
                          <td className="py-1.5 text-center font-extrabold text-purple-900" dir="ltr">{dv.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Student molarity inputs */}
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'حساب التراكيز المولارية النهائية' : 'Final Molarity Calculations'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'calc-kmno4',
                    label: isAr ? 'تركيز KMnO₄ (M)' : '[KMnO₄] (M)',
                    value: lab.calcKmno4Str,
                    ph: '0.0200',
                    targetLabel: { ar: 'تركيز KMnO₄', en: '[KMnO₄] (M)' },
                    formula: '[KMnO₄] = 0.5000 / ΔV₁',
                    coachTitle: { ar: 'تقييس KMnO₄ (نسبة 2:5)', en: 'KMnO₄ Std (2:5)' },
                    steps: [
                      {
                        label: { ar: 'مولات MnO₄⁻ المكافئة للأوكسالات', en: 'MnO₄⁻ mmol (2:5 ratio)' },
                        expression: 'n(MnO₄⁻) = 0.5000 mmol',
                      },
                      {
                        label: { ar: 'القسمة على الحجم ΔV₁', en: 'Divide by ΔV₁ (mL)' },
                        expression:
                          dv1Ml > 0
                            ? `0.5000 / ${dv1Ml.toFixed(2)} = ${(0.5 / dv1Ml).toFixed(4)} M`
                            : '0.5000 / ΔV₁',
                      },
                    ],
                    onChange: (v: string) => setLab((p) => ({ ...p, calcKmno4Str: v })),
                  },
                  {
                    id: 'calc-fe2',
                    label: isAr ? 'تركيز Fe²⁺ (M)' : '[Fe²⁺] (M)',
                    value: lab.calcFe2Str,
                    ph: '0.0800',
                    targetLabel: { ar: 'تركيز Fe²⁺', en: '[Fe²⁺] (M)' },
                    formula: '[Fe²⁺] = 5 × [KMnO₄] × ΔV₂ / 25.00',
                    coachTitle: { ar: 'تقدير Fe²⁺ (نسبة 1:5)', en: 'Fe²⁺ Assay (1:5)' },
                    steps: [
                      {
                        label: { ar: 'كل 1 mol برمنغنات يتفاعل مع 5 mol حديد', en: '1:5 molar stoichiometry' },
                        expression: `5 × [KMnO₄] × ${dv2Ml > 0 ? dv2Ml.toFixed(2) : 'ΔV₂'} / ${FE2_VOLUME_ML.toFixed(2)}`,
                      },
                      {
                        label: { ar: 'القيمة من ΔV₁ وΔV₂ المسجّلين', en: 'Using recorded ΔV₁ & ΔV₂' },
                        expression:
                          dv1Ml > 0 && dv2Ml > 0
                            ? `≈ ${((5 * (0.5 / dv1Ml) * dv2Ml) / FE2_VOLUME_ML).toFixed(4)} M`
                            : '—',
                      },
                    ],
                    onChange: (v: string) => setLab((p) => ({ ...p, calcFe2Str: v })),
                  },
                  {
                    id: 'calc-i2',
                    label: isAr ? 'تركيز I₂ (M)' : '[I₂] (M)',
                    value: lab.calcI2Str,
                    ph: '0.0400',
                    targetLabel: { ar: 'تركيز I₂', en: '[I₂] (M)' },
                    formula: '[I₂] = (0.1000 × ΔV₃) / (2 × 25.00)',
                    coachTitle: { ar: 'اليودية (نسبة 1:2)', en: 'Iodometry (1:2)' },
                    steps: [
                      {
                        label: { ar: 'كل 1 mol يود يتفاعل مع 2 mol ثيوكبريتات', en: '1:2 molar stoichiometry' },
                        expression: `(0.1000 × ${dv3Ml > 0 ? dv3Ml.toFixed(2) : 'ΔV₃'}) / (2 × ${I2_VOLUME_ML.toFixed(2)})`,
                      },
                      {
                        label: { ar: 'القيمة من ΔV₃ المسجّل', en: 'Using recorded ΔV₃' },
                        expression:
                          dv3Ml > 0
                            ? `≈ ${((0.1 * dv3Ml) / (2 * I2_VOLUME_ML)).toFixed(4)} M`
                            : '—',
                      },
                    ],
                    onChange: (v: string) => setLab((p) => ({ ...p, calcI2Str: v })),
                  },
                ].map((inp) => (
                  <div key={inp.id} className="space-y-1.5">
                    <InlineCalcCoach
                      mode={contextLabMode}
                      lang={lang}
                      testId={`redox-${inp.id}-coach`}
                      title={inp.coachTitle}
                      formula={inp.formula}
                      steps={inp.steps}
                      contextValues={calcContextValues}
                      onOpenCalculator={(values, targetLabel) =>
                        diagCtx?.openCalculator({
                          contextValues: values,
                          applyTargetLabel: targetLabel,
                          onApplyResult: inp.onChange,
                        })
                      }
                    />
                    <label className="block space-y-1 text-xs font-extrabold text-slate-700">
                      <span>{renderChemBidi(inp.label, isAr)}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          data-testid={`redox-input-${inp.id}`}
                          value={inp.value}
                          onChange={(e) => inp.onChange(e.target.value)}
                          placeholder={inp.ph}
                          className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-slate-300 font-lab-mono text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <button
                          type="button"
                          data-testid={`redox-${inp.id}-calc-btn`}
                          aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
                          title={isAr ? 'آلة حاسبة' : 'Calculator'}
                          onClick={() =>
                            diagCtx?.openCalculator({
                              contextValues: calcContextValues,
                              applyTargetLabel: inp.targetLabel,
                              onApplyResult: inp.onChange,
                            })
                          }
                          className="w-9 h-9 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 inline-flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Calculator className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </label>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="redox-submit-btn"
                  onClick={handleSubmitReport}
                  className="h-9 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{isAr ? 'اعتماد التقرير وفحص الجودة' : 'Submit & Run QC'}</span>
                </button>
              </div>
            </section>

            {/* Post-Lab Quantitative Autopsy */}
            {evaluation && (
              <RedoxPostLabAutopsy
                result={evaluation}
                lang={lang}
                workedCalculations={
                  ((evaluation.errKmno4Pct === null || Math.abs(evaluation.errKmno4Pct) > 1.5) ||
                    (evaluation.errFe2Pct === null || Math.abs(evaluation.errFe2Pct) > 1.5) ||
                    (evaluation.errI2Pct === null || Math.abs(evaluation.errI2Pct) > 1.5)) && (
                    <>
                      {(evaluation.errKmno4Pct === null || Math.abs(evaluation.errKmno4Pct) > 1.5) && (
                        <InlineCalcCoach
                          mode={contextLabMode}
                          lang={lang}
                          forceShowPostSubmit
                          defaultExpanded
                          testId="redox-autopsy-kmno4-coach"
                          title={{ ar: 'الحساب الصحيح لتركيز KMnO₄', en: 'Worked [KMnO₄] Calculation' }}
                          formula="[KMnO₄] = 0.5000 / ΔV₁"
                          steps={[
                            {
                              label: { ar: 'باستخدام حجم التكافؤ المرجعي', en: 'Using true equivalence volume' },
                              expression: `0.5000 / ${evaluation.veq1Ml.toFixed(2)} = ${evaluation.trueKmno4M.toFixed(4)} M`,
                            },
                          ]}
                        />
                      )}
                      {(evaluation.errFe2Pct === null || Math.abs(evaluation.errFe2Pct) > 1.5) && (
                        <InlineCalcCoach
                          mode={contextLabMode}
                          lang={lang}
                          forceShowPostSubmit
                          defaultExpanded
                          testId="redox-autopsy-fe2-coach"
                          title={{ ar: 'الحساب الصحيح لتركيز Fe²⁺', en: 'Worked [Fe²⁺] Calculation' }}
                          formula="[Fe²⁺] = 5 × [KMnO₄] × ΔV₂ / 25.00"
                          steps={[
                            {
                              label: { ar: 'باستخدام نسبة التكافؤ 1:5', en: 'Using 1:5 stoichiometry' },
                              expression: `5 × ${evaluation.trueKmno4M.toFixed(4)} × ${evaluation.veq2Ml.toFixed(2)} / 25.00 = ${evaluation.trueFe2M.toFixed(4)} M`,
                            },
                          ]}
                        />
                      )}
                      {(evaluation.errI2Pct === null || Math.abs(evaluation.errI2Pct) > 1.5) && (
                        <InlineCalcCoach
                          mode={contextLabMode}
                          lang={lang}
                          forceShowPostSubmit
                          defaultExpanded
                          testId="redox-autopsy-i2-coach"
                          title={{ ar: 'الحساب الصحيح لتركيز I₂', en: 'Worked [I₂] Calculation' }}
                          formula="[I₂] = (0.1000 × ΔV₃) / (2 × 25.00)"
                          steps={[
                            {
                              label: { ar: 'باستخدام نسبة التكافؤ 1:2', en: 'Using 1:2 stoichiometry' },
                              expression: `(0.1000 × ${evaluation.veq3Ml.toFixed(2)}) / 50.00 = ${evaluation.trueI2M.toFixed(4)} M`,
                            },
                          ]}
                        />
                      )}
                    </>
                  )
                }
              />
            )}

            {/* Reality Bridge — STRICTLY rendered inside Scene 4 ONLY (locked until submit in Exam Mode) */}
            <RedoxRealityBridgeCard lang={lang} mode={runMode} submitted={lab.submitted} />
          </div>
        )}
      </main>

      {/* Secondary Log Overlay Drawer */}
      {logDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/35 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'سجل المعايرات' : 'Titration Log'}
              </h3>
              <button
                type="button"
                onClick={() => setLogDrawerOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {[
                { name: isAr ? '1. تقييس KMnO₄' : '1. KMnO₄ Std', r: lab.s1 },
                { name: isAr ? '2. تقدير Fe²⁺' : '2. Fe²⁺ Assay', r: lab.s2 },
                { name: isAr ? '3. المعايرة اليودية' : '3. Iodometry', r: lab.s3 },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5"
                >
                  <span className="font-bold text-slate-800">{renderChemBidi(item.name, isAr)}</span>
                  <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900">
                    {`${item.r.v0ObservedMl?.toFixed(2) ?? '—'} → ${item.r.vfObservedMl?.toFixed(2) ?? '—'} mL`}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 font-semibold">
              <span className="inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-600" />
                {isAr ? `حرارة الساحة الحالية: ` : 'Current temp: '}
                <ChemText>{`${Math.round(activeRun.flaskTempC)} °C`}</ChemText>
              </span>
              <ChemText>{`${OXALATE_VOLUME_ML}/${FE2_VOLUME_ML}/${I2_VOLUME_ML} mL`}</ChemText>
            </div>
          </div>
        </div>
      )}

      {/* LabPad Drawer Modal */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="redox-titration"
        onClose={() => setLabPadOpen(false)}
        mode={runMode}
        testId="redox-labpad-modal"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Local Draggable Reagent Bottle Sub-Component                               */
/* -------------------------------------------------------------------------- */

const DraggableBottleSVG: React.FC<{
  testId: string;
  x: number;
  y: number;
  label: string;
  subLabel: string;
  fillColor: string;
  textColor: string;
  tilted: boolean;
  onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}> = ({
  testId,
  x,
  y,
  label,
  subLabel,
  fillColor,
  textColor,
  tilted,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}) => (
  <g
    data-testid={testId}
    transform={`translate(${x}, ${y}) rotate(${tilted ? -32 : 0})`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerUp}
    style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
  >
    <rect x="-32" y="-42" width="64" height="84" fill="transparent" />
    <rect x="-10" y="-34" width="20" height="10" rx="2" fill="#334155" />
    <rect
      x="-22"
      y="-24"
      width="44"
      height="50"
      rx="8"
      fill={fillColor}
      stroke="#334155"
      strokeWidth="1.5"
    />
    <text
      x="0"
      y="-1"
      textAnchor="middle"
      fontSize="8.8"
      fontWeight="900"
      fill={textColor}
      direction="ltr"
    >
      {label}
    </text>
    <text
      x="0"
      y="13"
      textAnchor="middle"
      fontSize="6.8"
      fontWeight="800"
      fill={textColor}
      opacity="0.9"
      direction="ltr"
    >
      {subLabel}
    </text>
  </g>
);

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Flame,
  FlipVertical2,
  GripHorizontal,
  Lightbulb,
  Lock,
  LockOpen,
  SprayCan,
  Thermometer,
  Trash2,
} from 'lucide-react';
import {
  ActiveTool,
  CultureMediumId,
  EvaluationResult,
  IncubationParams,
  InoculumSourceId,
  MissionDefinition,
  MissionMode,
  QuadrantNumber,
  ScorchMark,
  SteamParticle,
  StreakStroke,
  StrokePoint,
  WorkflowEvent,
  WorkflowEventType,
} from '../types/lab';
import { MEDIA_CATALOG, getMediumSpec } from '../data/missions';
import {
  MICRO_PROTOCOL_PRESETS,
  MICRO_WORKFLOW_GROUPS,
  buildMicroProtocolMission,
  getWorkflowGroupForMedium,
} from '../data/microProtocols';
import {
  CompendialOrganismId,
  getCompendialOrganism,
  getDefaultCompendialOrganismForMission,
} from '../data/compendialOrganisms';
import { useI18n } from '../i18n/I18nContext';
import { narrateCue } from '../utils/voiceNarrator';
import {
  computeQuadrantBacterialLoad,
  detectAgarGouging,
  evaluateMissionRun,
  getQuadrantFromPoint,
} from '../engine/streakEngine';
import {
  AMBIENT_TEMP_C,
  RED_HOT_TEMP_C,
  SAFE_COOL_TEMP_C,
  deriveAsepticLogFromWorkflow,
  getCoolingStatus,
  getThermalStateFromTemp,
  isLoopHazardousTemp,
  isPointInRect,
  stepLoopThermalPhysics,
  viewportToDishPoint,
} from '../engine/workflowEngine';
import { labAudio } from '../utils/audio';
import { animatePlateSettle } from '../utils/gsapChoreography';
import { computeMissionChecklist, isQuizQuestionUnlocked } from '../engine/labPadEngine';
import {
  EquippedMicroTool,
  canDrawOnPetriDish,
  resolveSourceTapAction,
  shouldHeatLoopInFlame,
} from '../engine/microLiftMechanics';
import { useLabStore } from '../store/useLabStore';
import { useLabHints } from '../hooks/useLabHints';
import { useTactileBenchGesture } from '../hooks/useTactileBenchGesture';
import { PetriDishCanvas } from './PetriDishCanvas';
import { BriefingModal } from './BriefingModal';
import { IncubatorOverlayModal } from './IncubatorOverlayModal';
import { LabPadDrawer } from './LabPadDrawer';
import { ShelfHoverZone, ShelfInspectId } from './WorkbenchShelf';
import { StudioTopBar } from './studio/StudioTopBar';
import { StudioSpecimenCard } from './StudioSpecimenCard';
import { MobileMicroDock } from './MobileMicroDock';
import { MicroscopeWorkbench } from './microscope/MicroscopeWorkbench';
import {
  BunsenBurnerGraphic,
  InoculatingLoopGraphic,
} from './studio/MicroToolGraphics';

interface FreeformWorkbenchProps {
  mission: MissionDefinition;
  mode: MissionMode;
  hasNextMission: boolean;
  muted: boolean;
  onChangeMode: (mode: MissionMode) => void;
  onToggleMute: () => void;
  onBackToMap: () => void;
  onRetry: () => void;
  onNextMission: () => void;
  onMissionEvaluated: (result: EvaluationResult) => void;
}

type DragPayload =
  | { kind: 'dish'; mediumId: CultureMediumId }
  | { kind: 'loop' }
  | { kind: 'swab' }
  | { kind: 'tube'; sourceId: 'tsb-broth' | 'slant-agar' }
  | { kind: 'master-lid' }
  | { kind: 'active-plate' };

type AlertTone = 'info' | 'success' | 'warning' | 'danger';

interface FloatingAlert {
  id: number;
  tone: AlertTone;
  text: string;
}

const PHYSICS_TICK_MS = 40;

export function FreeformWorkbench({
  mission,
  mode,
  hasNextMission,
  muted,
  onChangeMode,
  onToggleMute,
  onBackToMap,
  onRetry,
  onNextMission,
  onMissionEvaluated,
}: FreeformWorkbenchProps) {
  const { lang, t, loc } = useI18n();
  const isExam = mode === 'exam';

  // Modals (Labster-style: launch straight onto interactive bench without blocking entry dialog)
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [incubatorOpen, setIncubatorOpen] = useState(false);
  const [microscopeOpen, setMicroscopeOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);

  // Unified General vs. Selective/Differential protocol switcher state
  const [activeProtocolMedium, setActiveProtocolMedium] =
    useState<CultureMediumId>(() => mission.expectedMedium ?? 'tsa');
  const activeWorkflowGroup = useMemo(
    () => getWorkflowGroupForMedium(activeProtocolMedium),
    [activeProtocolMedium]
  );

  // Compendial target microorganism selector (USP <61>/<62>, EP 2.6.12/13, ISO 7218/9308)
  const [selectedCompendialId, setSelectedCompendialId] =
    useState<CompendialOrganismId>(() =>
      getDefaultCompendialOrganismForMission(mission).id
    );
  const selectedOrganism = useMemo(
    () => getCompendialOrganism(selectedCompendialId),
    [selectedCompendialId]
  );

  // Live mission profile dynamically synced to active workflow/medium preset & selected organism
  const effectiveMission = useMemo(
    () =>
      buildMicroProtocolMission(mission, activeProtocolMedium, selectedOrganism),
    [mission, activeProtocolMedium, selectedOrganism]
  );

  // Zustand central lab store selectors & actions
  const progressPct = useLabStore((s) => s.progressPct);
  const liveScore = useLabStore((s) => s.liveScore);
  const quizBonusPoints = useLabStore((s) => s.quizBonusPoints);
  const labPadOpen = useLabStore((s) => s.labPadOpen);
  const quizAnswers = useLabStore((s) => s.quizAnswers);
  const toggleLabPad = useLabStore((s) => s.toggleLabPad);
  const initSession = useLabStore((s) => s.initSession);
  const syncFromWorkbench = useLabStore((s) => s.syncFromWorkbench);

  // Multi-device touch pinch-to-zoom + spring physics for active Petri dish
  const dishGesture = useTactileBenchGesture({
    minScale: 0.92,
    maxScale: 1.4,
    enablePinch: true,
    enableDragSpring: false,
  });

  useEffect(() => {
    initSession(mission.id);
    setActiveProtocolMedium(mission.expectedMedium ?? 'tsa');
    setSelectedCompendialId(getDefaultCompendialOrganismForMission(mission).id);
    setMicroscopeOpen(false);
  }, [mission, initSession]);

  // Workbench physical plate & source state
  const [placedMedium, setPlacedMedium] = useState<CultureMediumId | null>(null);
  const [inferredSource, setInferredSource] = useState<InoculumSourceId>(
    mission.source ?? mission.expectedSource ?? 'tsb-broth'
  );
  const [strokes, setStrokes] = useState<StreakStroke[]>([]);
  const [scorchMarks, setScorchMarks] = useState<ScorchMark[]>([]);
  const [showGuides, setShowGuides] = useState(!isExam);
  const [swabDisposed, setSwabDisposed] = useState(false);
  const [benchDisinfected, setBenchDisinfected] = useState(false);

  // Target Petri dish lid & physical inversion state
  const [targetLidOpen, setTargetLidOpen] = useState(true);
  const [plateInverted, setPlateInverted] = useState(false);

  // Interactive source tube caps, neck flaming, & master plate lid state
  const [tsbUncapped, setTsbUncapped] = useState(false);
  const [tsbNeckFlamedBefore, setTsbNeckFlamedBefore] = useState(false);
  const [tsbNeckFlamedAfter, setTsbNeckFlamedAfter] = useState(false);
  const [slantUncapped, setSlantUncapped] = useState(false);
  const [slantNeckFlamedBefore, setSlantNeckFlamedBefore] = useState(false);
  const [slantNeckFlamedAfter, setSlantNeckFlamedAfter] = useState(false);
  const [masterLidOpen, setMasterLidOpen] = useState(false);
  const [masterLidContaminated, setMasterLidContaminated] = useState(false);

  // Bunsen, equipped tool (Lift-to-Stop), & thermal loop physics state
  const [equippedTool, setEquippedTool] = useState<EquippedMicroTool>('loop');
  const [isHoldingFlame, setIsHoldingFlame] = useState(false);
  const [burnerLit, setBurnerLit] = useState(false);
  const [loopTempC, setLoopTempC] = useState(AMBIENT_TEMP_C);
  const [loopSterile, setLoopSterile] = useState(false);
  const [loopHasInoculum, setLoopHasInoculum] = useState(false);
  const [loopParkedSterile, setLoopParkedSterile] = useState(false);

  // Silent freeform workflow log
  const [workflowLog, setWorkflowLog] = useState<WorkflowEvent[]>([]);

  // Active drag + hover targets + live canvas streak points
  const [activeDrag, setActiveDrag] = useState<DragPayload | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [hoverZone, setHoverZone] = useState<
    | 'working-zone'
    | 'bunsen-flame'
    | 'biohazard'
    | 'incubator'
    | 'loop-holder'
    | ShelfHoverZone
  >(null);
  const [liveDraggedPoints, setLiveDraggedPoints] = useState<StrokePoint[]>([]);
  const [isStreakingDish, setIsStreakingDish] = useState(false);

  // Floating tooltips, alerts, and steam/spark particles
  const [inspectedItem, setInspectedItem] = useState<ShelfInspectId | null>(
    null
  );
  const [alert, setAlert] = useState<FloatingAlert | null>(null);
  const [particles, setParticles] = useState<SteamParticle[]>([]);

  // DOM zone refs
  const workingZoneRef = useRef<HTMLDivElement | null>(null);
  const dishFocusWrapperRef = useRef<HTMLDivElement | null>(null);
  const dishCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const flameZoneRef = useRef<HTMLDivElement | null>(null);
  const loopHolderRef = useRef<HTMLDivElement | null>(null);
  const biohazardRef = useRef<HTMLDivElement | null>(null);
  const incubatorRef = useRef<HTMLButtonElement | null>(null);
  const tsbZoneRef = useRef<HTMLDivElement | null>(null);
  const slantZoneRef = useRef<HTMLDivElement | null>(null);
  const masterEdgeRef = useRef<HTMLDivElement | null>(null);
  const masterColonyRef = useRef<HTMLDivElement | null>(null);

  // Mutable physics refs so 40ms tick & window pointer listeners stay fresh
  const dragRef = useRef<DragPayload | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const dragMovedRef = useRef(false);
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const burnerLitRef = useRef(false);
  const isHoldingFlameRef = useRef(false);
  const holdFlameAnchorRef = useRef<{ x: number; y: number }>({ x: 180, y: 500 });
  const equippedToolRef = useRef<EquippedMicroTool>('loop');
  const loopTempRef = useRef(AMBIENT_TEMP_C);
  const loopSterileRef = useRef(false);
  const loopHasInoculumRef = useRef(false);
  const flamedThisPassRef = useRef(false);
  const flamedAfterStreakingRef = useRef(false);
  const sterilizedSinceLastQuadRef = useRef(false);
  const sterilizedQuadrantMapRef = useRef<Record<QuadrantNumber, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
  });
  const lastStreakedQuadrantRef = useRef<QuadrantNumber | null>(null);
  const placedMediumRef = useRef<CultureMediumId | null>(null);
  const strokesRef = useRef<StreakStroke[]>([]);
  const swabDisposedRef = useRef(false);
  const targetLidOpenRef = useRef(true);
  const plateInvertedRef = useRef(false);
  const tsbUncappedRef = useRef(false);
  const tsbSampledRef = useRef(false);
  const slantUncappedRef = useRef(false);
  const slantSampledRef = useRef(false);
  const masterLidOpenRef = useRef(false);
  const liveStrokePointsRef = useRef<StrokePoint[]>([]);
  const lastHazardTimeRef = useRef(0);
  const lastEdgeCoolTimeRef = useRef(0);
  const lastSourceTouchTimeRef = useRef(0);
  const lastTubeFlameTimeRef = useRef(0);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    burnerLitRef.current = burnerLit;
  }, [burnerLit]);
  useEffect(() => {
    equippedToolRef.current = equippedTool;
  }, [equippedTool]);
  useEffect(() => {
    placedMediumRef.current = placedMedium;
  }, [placedMedium]);
  useEffect(() => {
    strokesRef.current = strokes;
  }, [strokes]);
  useEffect(() => {
    swabDisposedRef.current = swabDisposed;
  }, [swabDisposed]);
  useEffect(() => {
    targetLidOpenRef.current = targetLidOpen;
  }, [targetLidOpen]);
  useEffect(() => {
    plateInvertedRef.current = plateInverted;
  }, [plateInverted]);
  useEffect(() => {
    tsbUncappedRef.current = tsbUncapped;
  }, [tsbUncapped]);
  useEffect(() => {
    slantUncappedRef.current = slantUncapped;
  }, [slantUncapped]);
  useEffect(() => {
    masterLidOpenRef.current = masterLidOpen;
  }, [masterLidOpen]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      labAudio.stopFlameLoop();
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    };
  }, []);

  const isExamRef = useRef(isExam);
  useEffect(() => {
    isExamRef.current = isExam;
    if (isExam) {
      setShowGuides(false);
      setAlert(null);
    }
  }, [isExam]);

  const showFloatingAlert = useCallback(
    (tone: AlertTone, text: string, forceShow = false) => {
      // Practical Exam mode suppresses live coaching hints, except mechanical preconditions
      if (isExamRef.current && !forceShow) return;
      setAlert({ id: Date.now(), tone, text });
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      alertTimerRef.current = window.setTimeout(() => {
        setAlert(null);
      }, 3400);
    },
    []
  );

  const appendWorkflowEvent = useCallback(
    (type: WorkflowEventType, detail?: string) => {
      setWorkflowLog((prev) => [...prev, { type, t: Date.now(), detail }]);
    },
    []
  );

  const spawnParticles = useCallback(
    (x: number, y: number, kind: 'steam' | 'spark', count = 5) => {
      const created: SteamParticle[] = Array.from({ length: count }).map(
        (_, i) => ({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          x: x + (Math.random() - 0.5) * 32,
          y: y + (Math.random() - 0.5) * 18,
          kind,
        })
      );
      setParticles((prev) => [...prev.slice(-24), ...created]);
      window.setTimeout(() => {
        const ids = new Set(created.map((c) => c.id));
        setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 950);
    },
    []
  );

  // Source cap & lid toggle handlers
  const handleToggleTsbCap = () => {
    labAudio.playGlassClink();
    setTsbUncapped((prev) => {
      const next = !prev;
      if (next) {
        appendWorkflowEvent('uncappedTube', 'tsb-broth');
        showFloatingAlert('info', t('freeform.tubeDragToFlameHint'));
      } else {
        appendWorkflowEvent('recappedTube', 'tsb-broth');
        showFloatingAlert('success', t('freeform.tubeRecapped'));
      }
      return next;
    });
  };

  const handleToggleSlantCap = () => {
    labAudio.playGlassClink();
    setSlantUncapped((prev) => {
      const next = !prev;
      if (next) {
        appendWorkflowEvent('uncappedTube', 'slant-agar');
        showFloatingAlert('info', t('freeform.tubeDragToFlameHint'));
      } else {
        appendWorkflowEvent('recappedTube', 'slant-agar');
        showFloatingAlert('success', t('freeform.tubeRecapped'));
      }
      return next;
    });
  };

  const handleToggleMasterLid = () => {
    labAudio.playClick();
    setMasterLidOpen((prev) => {
      const next = !prev;
      if (next) {
        appendWorkflowEvent('openedMasterLid');
        showFloatingAlert('info', t('freeform.masterLidOpened'));
      } else {
        appendWorkflowEvent('closedMasterLid');
      }
      return next;
    });
  };

  const handleToggleTargetLid = () => {
    labAudio.playClick();
    setTargetLidOpen((prev) => {
      const next = !prev;
      if (next) {
        setPlateInverted(false);
        appendWorkflowEvent('openedTargetLid');
      } else {
        appendWorkflowEvent('closedTargetLid');
      }
      return next;
    });
  };

  const handleToggleInvertPlate = () => {
    labAudio.playClick();
    setPlateInverted((prev) => {
      const next = !prev;
      if (next) {
        if (targetLidOpenRef.current) {
          setTargetLidOpen(false);
          appendWorkflowEvent('closedTargetLid');
        }
        appendWorkflowEvent('invertedPlate');
        showFloatingAlert('success', t('freeform.plateInvertedAlert'));
      }
      return next;
    });
  };

  const handleDisinfectBench = () => {
    labAudio.playSpray();
    setBenchDisinfected(true);
    appendWorkflowEvent('disinfectedBench');
    const rect = workingZoneRef.current?.getBoundingClientRect();
    if (rect) {
      spawnParticles(
        rect.left + rect.width * 0.5,
        rect.top + rect.height * 0.5,
        'steam',
        8
      );
    }
    showFloatingAlert('success', t('exam.benchDisinfectedAlert'));
  };

  const commitStroke = useCallback(
    (points: StrokePoint[], tool: ActiveTool) => {
      if (points.length < 2 || !placedMediumRef.current) return;

      const counts: Record<QuadrantNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
      for (const pt of points) {
        const q = getQuadrantFromPoint(pt.x, pt.y);
        counts[q]++;
      }
      const primaryQuadrant = ([1, 2, 3, 4] as QuadrantNumber[]).reduce(
        (best, q) => (counts[q] > counts[best] ? q : best),
        1 as QuadrantNumber
      );

      const gouged = detectAgarGouging(points);

      const prevQuad = lastStreakedQuadrantRef.current;
      const hasExistingInQuad = strokesRef.current.some(
        (s) => s.quadrant === primaryQuadrant
      );

      if (tool === 'swab') {
        setInferredSource('clinical-swab');
        appendWorkflowEvent('swabbedQ1');
        sterilizedQuadrantMapRef.current[1] = true;
      } else if (primaryQuadrant === 1) {
        if (!hasExistingInQuad) {
          sterilizedQuadrantMapRef.current[1] =
            loopHasInoculumRef.current || sterilizedSinceLastQuadRef.current;
        }
      } else if (prevQuad !== primaryQuadrant && !hasExistingInQuad) {
        sterilizedQuadrantMapRef.current[primaryQuadrant] =
          sterilizedSinceLastQuadRef.current;
      }

      const sterilizedBeforeQuadrant =
        sterilizedQuadrantMapRef.current[primaryQuadrant];

      const hasAnyPriorInoculum =
        strokesRef.current.some((s) => s.hasInoculum) ||
        loopHasInoculumRef.current ||
        tool === 'swab';

      const bacterialLoad = computeQuadrantBacterialLoad(
        primaryQuadrant,
        sterilizedQuadrantMapRef.current,
        hasAnyPriorInoculum
      );

      const newStroke: StreakStroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        quadrant: primaryQuadrant,
        tool,
        points: [...points],
        bacterialLoad,
        sterilizedBeforeQuadrant,
        gouged,
        hasInoculum: hasAnyPriorInoculum,
      };

      setStrokes((prev) => [...prev, newStroke]);
      appendWorkflowEvent(`streakedQ${primaryQuadrant}` as WorkflowEventType);

      if (tool === 'loop') {
        if (prevQuad !== primaryQuadrant) {
          sterilizedSinceLastQuadRef.current = false;
        }
        loopSterileRef.current = false;
        flamedAfterStreakingRef.current = false;
        setLoopSterile(false);
        setLoopParkedSterile(false);
      }
      lastStreakedQuadrantRef.current = primaryQuadrant;

      if (gouged) {
        labAudio.playSizzle();
        showFloatingAlert('warning', t('alerts.agarGouged'));
      } else {
        labAudio.playSoftPop();
        if (tool === 'swab') {
          showFloatingAlert('info', t('freeform.dragSwabHint'));
        }
      }
    },
    [appendWorkflowEvent, showFloatingAlert, t]
  );

  const toggleBurner = () => {
    labAudio.playIgnition();
    setBurnerLit((prev) => {
      const next = !prev;
      if (next) {
        labAudio.startFlameLoop();
        appendWorkflowEvent('ignitedBurner');
      } else {
        isHoldingFlameRef.current = false;
        setIsHoldingFlame(false);
        labAudio.stopFlameLoop();
      }
      return next;
    });
  };

  // Lift-to-Stop decoupled controls: Equip loop, Press-and-Hold Flame, Tap Source to Dip
  const handleEquipLoop = useCallback(() => {
    labAudio.playClick();
    setEquippedTool('loop');
    if (flamedAfterStreakingRef.current && !loopParkedSterile) {
      setLoopParkedSterile(true);
      appendWorkflowEvent('loopParkedSterile');
      showFloatingAlert('success', t('freeform.loopParkedSterile'));
    }
  }, [appendWorkflowEvent, loopParkedSterile, showFloatingAlert, t]);

  const handleStartHoldFlame = useCallback(
    (clientX: number, clientY: number) => {
      holdFlameAnchorRef.current = { x: clientX, y: clientY };
      setEquippedTool('loop');
      if (!burnerLitRef.current) {
        burnerLitRef.current = true;
        setBurnerLit(true);
        labAudio.playIgnition();
        labAudio.startFlameLoop();
        appendWorkflowEvent('ignitedBurner');
      }
      isHoldingFlameRef.current = true;
      setIsHoldingFlame(true);
    },
    [appendWorkflowEvent]
  );

  const handleEndHoldFlame = useCallback(() => {
    isHoldingFlameRef.current = false;
    setIsHoldingFlame(false);
  }, []);

  const handleTapFlameNeck = useCallback(
    (sourceId: 'tsb-broth' | 'slant-agar') => {
      const isOpen =
        sourceId === 'tsb-broth' ? tsbUncappedRef.current : slantUncappedRef.current;
      if (!isOpen) {
        labAudio.playClick();
        showFloatingAlert('warning', t('freeform.tubeCappedHint'));
        return;
      }
      if (!burnerLitRef.current) {
        burnerLitRef.current = true;
        setBurnerLit(true);
        labAudio.playIgnition();
        labAudio.startFlameLoop();
        appendWorkflowEvent('ignitedBurner');
      }
      labAudio.playSterileChime();
      const sampledAlready =
        sourceId === 'tsb-broth' ? tsbSampledRef.current : slantSampledRef.current;
      if (!sampledAlready) {
        if (sourceId === 'tsb-broth') setTsbNeckFlamedBefore(true);
        else setSlantNeckFlamedBefore(true);
        appendWorkflowEvent('flamedTubeNeckBefore', sourceId);
        showFloatingAlert('success', t('freeform.tubeNeckFlamedBefore'));
      } else {
        if (sourceId === 'tsb-broth') setTsbNeckFlamedAfter(true);
        else setSlantNeckFlamedAfter(true);
        appendWorkflowEvent('flamedTubeNeckAfter', sourceId);
        showFloatingAlert('success', t('freeform.tubeNeckFlamedAfter'));
      }
    },
    [appendWorkflowEvent, showFloatingAlert, t]
  );

  const handleTapCoolOnEdge = useCallback(() => {
    if (!masterLidOpenRef.current) {
      labAudio.playClick();
      showFloatingAlert('warning', t('freeform.masterLidClosedHint'));
      return;
    }
    setEquippedTool('loop');
    loopTempRef.current = AMBIENT_TEMP_C;
    setLoopTempC(AMBIENT_TEMP_C);
    labAudio.playSoftPop();
    appendWorkflowEvent('cooledOnEdge');
    showFloatingAlert('success', t('freeform.loopCoolReady'));
  }, [appendWorkflowEvent, showFloatingAlert, t]);

  const handleTapDipSource = useCallback(
    (sourceId: InoculumSourceId) => {
      // Auto-equip loop when dipping a liquid tube, slant, or master colony
      const effectiveTool: EquippedMicroTool =
        sourceId === 'clinical-swab' ? equippedToolRef.current : 'loop';
      if (sourceId !== 'clinical-swab' && equippedToolRef.current !== 'loop') {
        setEquippedTool('loop');
      }

      const outcome = resolveSourceTapAction({
        sourceId,
        equippedTool: effectiveTool,
        loopTempC: loopTempRef.current,
        tsbUncapped: tsbUncappedRef.current,
        slantUncapped: slantUncappedRef.current,
        masterLidOpen: masterLidOpenRef.current,
        swabDisposed: swabDisposedRef.current,
      });

      switch (outcome) {
        case 'equip_swab':
          labAudio.playClick();
          setEquippedTool('swab');
          setInferredSource('clinical-swab');
          showFloatingAlert('info', t('studio.swabDrawHint'));
          break;
        case 'swab_disposed':
          labAudio.playClick();
          showFloatingAlert('warning', t('workbench.swabDisposed'));
          break;
        case 'need_uncap':
          labAudio.playClick();
          showFloatingAlert('warning', t('freeform.tubeCappedHint'));
          break;
        case 'need_open_lid':
          labAudio.playClick();
          showFloatingAlert('warning', t('freeform.masterLidClosedHint'));
          break;
        case 'sizzle_hot':
          labAudio.playSizzle();
          if (sourceId === 'tsb-broth') appendWorkflowEvent('sizzleTSB');
          else if (sourceId === 'slant-agar') appendWorkflowEvent('sizzleSlant');
          else appendWorkflowEvent('sizzleMasterPlate');
          showFloatingAlert('danger', t('freeform.sizzleBacteriaKilled'));
          break;
        case 'dip_tsb':
          if (!loopSterileRef.current) appendWorkflowEvent('unsterileDip', 'tsb');
          loopHasInoculumRef.current = true;
          loopSterileRef.current = false;
          tsbSampledRef.current = true;
          setLoopHasInoculum(true);
          setLoopSterile(false);
          setInferredSource('tsb-broth');
          labAudio.playLiquidDrop();
          appendWorkflowEvent('dippedTSB');
          showFloatingAlert('success', t('freeform.loopLoaded'));
          break;
        case 'dip_slant':
          if (!loopSterileRef.current) {
            appendWorkflowEvent('unsterileDip', 'slant-agar');
          }
          loopHasInoculumRef.current = true;
          loopSterileRef.current = false;
          slantSampledRef.current = true;
          setLoopHasInoculum(true);
          setLoopSterile(false);
          setInferredSource('slant-agar');
          labAudio.playSoftPop();
          appendWorkflowEvent('pickedSlantGrowth');
          showFloatingAlert('success', t('freeform.loopLoaded'));
          break;
        case 'pick_colony':
          if (!loopSterileRef.current) {
            appendWorkflowEvent('unsterileDip', 'master-plate');
          }
          loopHasInoculumRef.current = true;
          loopSterileRef.current = false;
          setLoopHasInoculum(true);
          setLoopSterile(false);
          setInferredSource('master-plate');
          labAudio.playSoftPop();
          appendWorkflowEvent('pickedColony');
          showFloatingAlert('success', t('freeform.loopLoaded'));
          break;
        default:
          break;
      }
    },
    [appendWorkflowEvent, showFloatingAlert, t]
  );

  const handleQuickBiohazardTap = useCallback(() => {
    if (equippedToolRef.current === 'swab' && !swabDisposedRef.current) {
      setSwabDisposed(true);
      setEquippedTool('loop');
      labAudio.playSoftPop();
      appendWorkflowEvent('disposedSwab');
      showFloatingAlert('success', t('workbench.swabDisposed'));
      return;
    }
    if (placedMediumRef.current) {
      setPlacedMedium(null);
      setStrokes([]);
      setScorchMarks([]);
      setTargetLidOpen(true);
      setPlateInverted(false);
      sterilizedQuadrantMapRef.current = { 1: false, 2: false, 3: false, 4: false };
      lastStreakedQuadrantRef.current = null;
      labAudio.playSoftPop();
      appendWorkflowEvent('discardedPlate');
      showFloatingAlert('info', t('freeform.plateDiscarded'));
    }
  }, [appendWorkflowEvent, showFloatingAlert, t]);

  // Continuous 40ms thermal physics loop (press-and-hold flame OR dragged loop in flame + natural cooling)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const drag = dragRef.current;
      const pos = dragPosRef.current;
      const flameRect = flameZoneRef.current?.getBoundingClientRect();

      const isDraggingLoopInFlame =
        drag?.kind === 'loop' &&
        isPointInRect(pos.x, pos.y, flameRect, 18);

      const isLoopInFlame = shouldHeatLoopInFlame({
        isHoldingFlame: isHoldingFlameRef.current,
        isDraggingLoopInFlame,
        burnerLit: burnerLitRef.current,
      });

      const prevTemp = loopTempRef.current;
      const nextTemp = stepLoopThermalPhysics(
        prevTemp,
        isLoopInFlame,
        PHYSICS_TICK_MS
      );

      if (nextTemp !== prevTemp) {
        loopTempRef.current = nextTemp;
        setLoopTempC(Math.round(nextTemp));
      }

      if (isLoopInFlame) {
        const crossedRedHot =
          prevTemp < RED_HOT_TEMP_C && nextTemp >= RED_HOT_TEMP_C;
        if (crossedRedHot && !flamedThisPassRef.current) {
          flamedThisPassRef.current = true;
          loopSterileRef.current = true;
          loopHasInoculumRef.current = false;
          sterilizedSinceLastQuadRef.current = true;
          setLoopSterile(true);
          setLoopHasInoculum(false);
          labAudio.playSterileChime();
          const sparkPt = isHoldingFlameRef.current
            ? holdFlameAnchorRef.current
            : pos;
          spawnParticles(sparkPt.x, sparkPt.y - 12, 'spark', 4);

          if (strokesRef.current.length > 0) {
            flamedAfterStreakingRef.current = true;
            appendWorkflowEvent('finalFlamedLoop');
            showFloatingAlert('success', t('freeform.finalLoopSterilized'));
          } else {
            appendWorkflowEvent('flamedLoop');
            showFloatingAlert('warning', t('freeform.loopSterileHot'));
          }
        }
      } else {
        flamedThisPassRef.current = false;
        if (prevTemp > SAFE_COOL_TEMP_C && nextTemp <= SAFE_COOL_TEMP_C) {
          labAudio.playSoftPop();
          appendWorkflowEvent('cooledLoop');
          showFloatingAlert('success', t('freeform.loopCoolReady'));
        }
      }
    }, PHYSICS_TICK_MS);

    return () => window.clearInterval(timer);
  }, [appendWorkflowEvent, showFloatingAlert, spawnParticles, t]);

  // Evaluate interactions while dragging pointer across the bench
  const handlePointerMoveGlobal = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const x = e.clientX;
      const y = e.clientY;
      dragPosRef.current = { x, y };
      setDragPos({ x, y });

      if (dragOriginRef.current) {
        const dist = Math.hypot(
          x - dragOriginRef.current.x,
          y - dragOriginRef.current.y
        );
        if (dist > 6) {
          dragMovedRef.current = true;
          setInspectedItem(null);
        }
      }

      const workingRect = workingZoneRef.current?.getBoundingClientRect();
      const flameRect = flameZoneRef.current?.getBoundingClientRect();
      const loopHolderRect = loopHolderRef.current?.getBoundingClientRect();
      const bioRect = biohazardRef.current?.getBoundingClientRect();
      const incRect = incubatorRef.current?.getBoundingClientRect();
      const tsbRect = tsbZoneRef.current?.getBoundingClientRect();
      const slantRect = slantZoneRef.current?.getBoundingClientRect();
      const masterEdgeRect = masterEdgeRef.current?.getBoundingClientRect();
      const masterColonyRect = masterColonyRef.current?.getBoundingClientRect();
      const now = Date.now();

      if (drag.kind === 'dish') {
        setHoverZone(
          isPointInRect(x, y, workingRect, 8) ? 'working-zone' : null
        );
        return;
      }

      if (drag.kind === 'active-plate') {
        if (isPointInRect(x, y, incRect, 10)) {
          setHoverZone('incubator');
        } else if (isPointInRect(x, y, bioRect, 10)) {
          setHoverZone('biohazard');
        } else {
          setHoverZone(null);
        }
        return;
      }

      if (drag.kind === 'master-lid') {
        setHoverZone(
          isPointInRect(x, y, workingRect, 8) ? 'working-zone' : null
        );
        return;
      }

      // Dragging uncapped TSB or Slant tube through Bunsen flame to sterilize neck
      if (drag.kind === 'tube') {
        if (burnerLitRef.current && isPointInRect(x, y, flameRect, 18)) {
          setHoverZone('bunsen-flame');
          if (now - lastTubeFlameTimeRef.current > 850) {
            lastTubeFlameTimeRef.current = now;
            labAudio.playSterileChime();
            spawnParticles(x, y - 10, 'spark', 4);

            const sampledAlready =
              drag.sourceId === 'tsb-broth'
                ? tsbSampledRef.current
                : slantSampledRef.current;

            if (!sampledAlready) {
              if (drag.sourceId === 'tsb-broth') setTsbNeckFlamedBefore(true);
              else setSlantNeckFlamedBefore(true);
              appendWorkflowEvent('flamedTubeNeckBefore', drag.sourceId);
              showFloatingAlert('success', t('freeform.tubeNeckFlamedBefore'));
            } else {
              if (drag.sourceId === 'tsb-broth') setTsbNeckFlamedAfter(true);
              else setSlantNeckFlamedAfter(true);
              appendWorkflowEvent('flamedTubeNeckAfter', drag.sourceId);
              showFloatingAlert('success', t('freeform.tubeNeckFlamedAfter'));
            }
          }
        } else {
          setHoverZone(null);
        }
        return;
      }

      if (drag.kind === 'swab') {
        if (isPointInRect(x, y, bioRect, 10)) {
          setHoverZone('biohazard');
        } else {
          setHoverZone(null);
        }
        return;
      }

      if (drag.kind === 'loop') {
        if (burnerLitRef.current && isPointInRect(x, y, flameRect, 18)) {
          setHoverZone('bunsen-flame');
        } else if (isPointInRect(x, y, tsbRect, 6)) {
          setHoverZone('tsb');
        } else if (isPointInRect(x, y, slantRect, 6)) {
          setHoverZone('slant');
        } else if (isPointInRect(x, y, masterColonyRect, 6)) {
          setHoverZone('master-colony');
        } else if (isPointInRect(x, y, masterEdgeRect, 6)) {
          setHoverZone('master-edge');
        } else if (isPointInRect(x, y, loopHolderRect, 10)) {
          setHoverZone('loop-holder');
        } else {
          setHoverZone(null);
        }

        const temp = loopTempRef.current;
        const isTooHot = isLoopHazardousTemp(temp);

        // 1. TSB Broth Tube interaction
        if (isPointInRect(x, y, tsbRect, 6)) {
          if (!tsbUncappedRef.current) {
            if (now - lastSourceTouchTimeRef.current > 850) {
              lastSourceTouchTimeRef.current = now;
              labAudio.playClick();
              showFloatingAlert('warning', t('freeform.tubeCappedHint'));
            }
          } else if (isTooHot && now - lastHazardTimeRef.current > 750) {
            lastHazardTimeRef.current = now;
            labAudio.playSizzle();
            spawnParticles(x, y - 10, 'steam', 6);
            appendWorkflowEvent('sizzleTSB');
            showFloatingAlert('danger', t('freeform.sizzleBacteriaKilled'));
          } else if (!isTooHot && now - lastSourceTouchTimeRef.current > 650) {
            lastSourceTouchTimeRef.current = now;
            if (!loopSterileRef.current) {
              appendWorkflowEvent('unsterileDip', 'tsb');
            }
            loopHasInoculumRef.current = true;
            loopSterileRef.current = false;
            tsbSampledRef.current = true;
            setLoopHasInoculum(true);
            setLoopSterile(false);
            setInferredSource('tsb-broth');
            labAudio.playLiquidDrop();
            appendWorkflowEvent('dippedTSB');
            showFloatingAlert('success', t('freeform.loopLoaded'));
          }
        }

        // 2. Slant Agar Tube interaction
        if (isPointInRect(x, y, slantRect, 6)) {
          if (!slantUncappedRef.current) {
            if (now - lastSourceTouchTimeRef.current > 850) {
              lastSourceTouchTimeRef.current = now;
              labAudio.playClick();
              showFloatingAlert('warning', t('freeform.tubeCappedHint'));
            }
          } else if (isTooHot && now - lastHazardTimeRef.current > 750) {
            lastHazardTimeRef.current = now;
            labAudio.playSizzle();
            spawnParticles(x, y - 10, 'steam', 6);
            appendWorkflowEvent('sizzleSlant');
            showFloatingAlert('danger', t('freeform.sizzleBacteriaKilled'));
          } else if (!isTooHot && now - lastSourceTouchTimeRef.current > 650) {
            lastSourceTouchTimeRef.current = now;
            if (!loopSterileRef.current) {
              appendWorkflowEvent('unsterileDip', 'slant-agar');
            }
            loopHasInoculumRef.current = true;
            loopSterileRef.current = false;
            slantSampledRef.current = true;
            setLoopHasInoculum(true);
            setLoopSterile(false);
            setInferredSource('slant-agar');
            labAudio.playSoftPop();
            appendWorkflowEvent('pickedSlantGrowth');
            showFloatingAlert('success', t('freeform.loopLoaded'));
          }
        }

        // 3. Master Plate Blank Edge instant cooling & Colony picking
        if (isPointInRect(x, y, masterEdgeRect, 6)) {
          if (!masterLidOpenRef.current) {
            if (now - lastSourceTouchTimeRef.current > 850) {
              lastSourceTouchTimeRef.current = now;
              labAudio.playClick();
              showFloatingAlert('warning', t('freeform.masterLidClosedHint'));
            }
          } else {
            if (
              !isPointInRect(x, y, masterColonyRect, 2) &&
              temp > 50 &&
              now - lastEdgeCoolTimeRef.current > 450
            ) {
              lastEdgeCoolTimeRef.current = now;
              loopTempRef.current = AMBIENT_TEMP_C;
              setLoopTempC(AMBIENT_TEMP_C);
              spawnParticles(x, y - 8, 'steam', 3);
              labAudio.playSoftPop();
              appendWorkflowEvent('cooledOnEdge');
              showFloatingAlert('success', t('freeform.loopCoolReady'));
            }

            if (isPointInRect(x, y, masterColonyRect, 6)) {
              const currentTemp = loopTempRef.current;
              const stillHot = isLoopHazardousTemp(currentTemp);
              if (stillHot && now - lastHazardTimeRef.current > 750) {
                lastHazardTimeRef.current = now;
                labAudio.playSizzle();
                spawnParticles(x, y - 10, 'steam', 6);
                appendWorkflowEvent('sizzleMasterPlate');
                showFloatingAlert('danger', t('freeform.sizzleBacteriaKilled'));
              } else if (
                !stillHot &&
                now - lastSourceTouchTimeRef.current > 650
              ) {
                lastSourceTouchTimeRef.current = now;
                if (!loopSterileRef.current) {
                  appendWorkflowEvent('unsterileDip', 'master-plate');
                }
                loopHasInoculumRef.current = true;
                loopSterileRef.current = false;
                setLoopHasInoculum(true);
                setLoopSterile(false);
                setInferredSource('master-plate');
                labAudio.playSoftPop();
                appendWorkflowEvent('pickedColony');
                showFloatingAlert('success', t('freeform.loopLoaded'));
              }
            }
          }
        }

        // Lift-to-Stop guarantee: dragging the loop tool outside the dish NEVER draws accidental streaks!
      }
    },
    [appendWorkflowEvent, commitStroke, showFloatingAlert, spawnParticles, t]
  );

  const handleOpenIncubator = useCallback(() => {
    if (!placedMediumRef.current) {
      labAudio.playClick();
      showFloatingAlert('warning', t('freeform.incubatorNeedPlate'), true);
      return;
    }
    if (strokesRef.current.length === 0) {
      labAudio.playClick();
      showFloatingAlert('warning', t('freeform.incubatorNeedStreaks'), true);
      return;
    }

    labAudio.stopFlameLoop();
    setBurnerLit(false);
    labAudio.playGlassClink();

    if (!plateInvertedRef.current) {
      appendWorkflowEvent('incubatedUpright');
      showFloatingAlert('warning', t('freeform.incubateUprightHint'));
    }
    appendWorkflowEvent('incubatedPlate');
    setEvaluation(null);
    setIncubatorOpen(true);
  }, [appendWorkflowEvent, showFloatingAlert, t]);

  const handlePointerUpGlobal = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const x = e.clientX;
      const y = e.clientY;
      const moved = dragMovedRef.current;

      const workingRect = workingZoneRef.current?.getBoundingClientRect();
      const loopHolderRect = loopHolderRef.current?.getBoundingClientRect();
      const bioRect = biohazardRef.current?.getBoundingClientRect();
      const incRect = incubatorRef.current?.getBoundingClientRect();
      const masterRect = masterEdgeRef.current?.getBoundingClientRect();

      if (liveStrokePointsRef.current.length >= 2) {
        commitStroke(
          liveStrokePointsRef.current,
          drag.kind === 'swab' ? 'swab' : 'loop'
        );
      }
      liveStrokePointsRef.current = [];
      setLiveDraggedPoints([]);
      setIsStreakingDish(false);

      if (drag.kind === 'dish') {
        if (!moved) {
          setInspectedItem((cur) =>
            cur === drag.mediumId ? null : drag.mediumId
          );
        } else if (isPointInRect(x, y, workingRect, 14)) {
          const spec = getMediumSpec(drag.mediumId);
          setPlacedMedium(drag.mediumId);
          setStrokes([]);
          setScorchMarks([]);
          setTargetLidOpen(true);
          setPlateInverted(false);
          sterilizedQuadrantMapRef.current = {
            1: false,
            2: false,
            3: false,
            4: false,
          };
          lastStreakedQuadrantRef.current = null;
          labAudio.playGlassClink();
          appendWorkflowEvent('placedPlate', drag.mediumId);
          appendWorkflowEvent('openedTargetLid');
          showFloatingAlert(
            'success',
            t('freeform.platePlaced', { medium: spec.code })
          );
        }
      } else if (drag.kind === 'swab') {
        if (!moved) {
          setInspectedItem((cur) =>
            cur === 'clinical-swab' ? null : 'clinical-swab'
          );
        } else if (
          isPointInRect(x, y, bioRect, 14) &&
          !swabDisposedRef.current
        ) {
          setSwabDisposed(true);
          labAudio.playSoftPop();
          appendWorkflowEvent('disposedSwab');
          showFloatingAlert('success', t('workbench.swabDisposed'));
        }
      } else if (drag.kind === 'master-lid') {
        if (!moved) {
          handleToggleMasterLid();
        } else if (!isPointInRect(x, y, masterRect, 20)) {
          // Dropped master plate lid onto bench table face-down!
          setMasterLidOpen(true);
          setMasterLidContaminated(true);
          labAudio.playSizzle();
          appendWorkflowEvent('masterLidOnBench');
          showFloatingAlert('danger', t('freeform.masterLidBenchError'));
        }
      } else if (drag.kind === 'loop') {
        setEquippedTool('loop');
        // Parking freshly flame-sterilized loop back in its holder after streaking
        if (
          flamedAfterStreakingRef.current &&
          (isPointInRect(x, y, loopHolderRect, 28) || !moved)
        ) {
          setLoopParkedSterile(true);
          appendWorkflowEvent('loopParkedSterile');
          labAudio.playSoftPop();
          showFloatingAlert('success', t('freeform.loopParkedSterile'));
        }
      } else if (drag.kind === 'active-plate') {
        if (moved && isPointInRect(x, y, bioRect, 14)) {
          setPlacedMedium(null);
          setStrokes([]);
          setScorchMarks([]);
          setTargetLidOpen(true);
          setPlateInverted(false);
          sterilizedQuadrantMapRef.current = {
            1: false,
            2: false,
            3: false,
            4: false,
          };
          lastStreakedQuadrantRef.current = null;
          labAudio.playSoftPop();
          appendWorkflowEvent('discardedPlate');
          showFloatingAlert('info', t('freeform.plateDiscarded'));
        } else if (!moved || isPointInRect(x, y, incRect, 16)) {
          handleOpenIncubator();
        }
      }

      dragRef.current = null;
      dragOriginRef.current = null;
      dragMovedRef.current = false;
      setActiveDrag(null);
      setHoverZone(null);
    },
    [appendWorkflowEvent, commitStroke, handleOpenIncubator, showFloatingAlert, t]
  );

  useEffect(() => {
    window.addEventListener('pointermove', handlePointerMoveGlobal);
    window.addEventListener('pointerup', handlePointerUpGlobal);
    window.addEventListener('pointercancel', handlePointerUpGlobal);
    return () => {
      window.removeEventListener('pointermove', handlePointerMoveGlobal);
      window.removeEventListener('pointerup', handlePointerUpGlobal);
      window.removeEventListener('pointercancel', handlePointerUpGlobal);
    };
  }, [handlePointerMoveGlobal, handlePointerUpGlobal]);

  const startDrag = (payload: DragPayload, e: React.PointerEvent) => {
    e.preventDefault();
    dragRef.current = payload;
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    dragMovedRef.current = false;
    dragPosRef.current = { x: e.clientX, y: e.clientY };
    setDragPos({ x: e.clientX, y: e.clientY });
    setActiveDrag(payload);
  };

  const handleSelectCompendialOrganism = useCallback(
    (id: CompendialOrganismId) => {
      setSelectedCompendialId(id);
      const org = getCompendialOrganism(id);
      setActiveProtocolMedium(org.expectedMedium);
      setEvaluation(null);
      showFloatingAlert(
        'info',
        t('compendial.organismSwitchedAlert', {
          name: org.shortName,
          temp: org.incubation.tempLabel,
          medium: getMediumSpec(org.expectedMedium).code,
        }),
        true
      );
    },
    [showFloatingAlert, t]
  );

  const handleSwitchProtocolMedium = useCallback(
    (mediumId: CultureMediumId) => {
      labAudio.playClick();
      const preset = MICRO_PROTOCOL_PRESETS[mediumId];
      const org = getCompendialOrganism(preset.defaultOrganismId);
      setActiveProtocolMedium(mediumId);
      setSelectedCompendialId(preset.defaultOrganismId);
      setSelectedSource(preset.defaultSource);
      setInferredSource(preset.defaultSource);
      setEvaluation(null);
      // If a plate is already on the bench, cleanly swap it to the newly selected protocol plate
      if (placedMediumRef.current) {
        setPlacedMedium(mediumId);
        setStrokes([]);
        setScorchMarks([]);
        setTargetLidOpen(true);
        setPlateInverted(false);
        sterilizedQuadrantMapRef.current = {
          1: false,
          2: false,
          3: false,
          4: false,
        };
        lastStreakedQuadrantRef.current = null;
        appendWorkflowEvent('placedPlate', mediumId);
      }
      showFloatingAlert(
        'info',
        t('freeform.protocolSwitchedAlert', {
          medium: getMediumSpec(mediumId).code,
          organism: org.shortName,
        }),
        true
      );
    },
    [appendWorkflowEvent, showFloatingAlert, t]
  );

  const handleEvaluateIncubation = (params: IncubationParams) => {
    if (!placedMedium) return;
    const asepticLog = deriveAsepticLogFromWorkflow(
      workflowLog,
      strokes,
      inferredSource
    );
    const result = evaluateMissionRun({
      mission: effectiveMission,
      selectedSource: inferredSource,
      selectedMedium: placedMedium,
      strokes,
      asepticLog,
      incubation: params,
      mode,
      organismOverride: selectedOrganism.labOrganismId,
      expectedMediumOverride: effectiveMission.expectedMedium ?? activeProtocolMedium,
    });
    setEvaluation(result);
    void narrateCue(
      result.passed ? 'verdict_micro_pass' : 'verdict_micro_fail',
      lang
    );
    onMissionEvaluated(result);
  };

  // Live LabPad checklist, progress %, and score synced to Zustand store
  const checklistSummary = useMemo(
    () => computeMissionChecklist(effectiveMission, workflowLog, strokes, evaluation),
    [effectiveMission, workflowLog, strokes, evaluation]
  );

  useEffect(() => {
    syncFromWorkbench({
      completedStepIds: checklistSummary.completedStepIds,
      progressPct: checklistSummary.progressPct,
      liveScore: checklistSummary.liveScore,
    });
  }, [checklistSummary, syncFromWorkbench]);

  // GSAP tactile settle animation when Petri dish lands on the working mat
  useEffect(() => {
    if (!placedMedium) return;
    dishGesture.resetTransform();
    return animatePlateSettle(dishFocusWrapperRef.current);
  }, [placedMedium, dishGesture.resetTransform]);

  // Visual guided spotlight hints via driver.js hook
  const { triggerNextHint: handleTriggerHint, clearHint } = useLabHints({
    steps: checklistSummary.steps,
    disabled: isExam,
    missionKey: `${mission.id}-${activeProtocolMedium}`,
  });

  const totalDisplayedScore = Math.min(100, liveScore + quizBonusPoints);

  // Thermal state & visible cooling progress
  const thermalState = getThermalStateFromTemp(loopTempC);
  const coolingStatus = getCoolingStatus(loopTempC);
  const thermalLabel =
    thermalState === 'red-hot'
      ? t('workbench.loopRedHot')
      : coolingStatus.isCooling
        ? t('freeform.coolingCountdown', {
            sec: coolingStatus.secondsRemaining.toFixed(1),
          })
        : loopHasInoculum
          ? t('freeform.loopLoaded')
          : loopSterile
            ? t('freeform.loopCoolReady')
            : t('workbench.loopCold');

  const loopTipColor =
    thermalState === 'red-hot'
      ? '#FB7185'
      : thermalState === 'cooling'
        ? '#F59E0B'
        : loopHasInoculum
          ? '#10B981'
          : '#64748B';

  const completedQuads = new Set<QuadrantNumber>(strokes.map((s) => s.quadrant));
  const activeQuadrantHint: QuadrantNumber = !completedQuads.has(1)
    ? 1
    : !completedQuads.has(2)
      ? 2
      : !completedQuads.has(3)
        ? 3
        : 4;

  const inspectedTooltipText =
    inspectedItem === 'tsb-broth'
      ? t('freeform.tipTsb')
      : inspectedItem === 'slant-agar'
        ? t('freeform.tipSlant')
        : inspectedItem === 'master-plate'
          ? t('freeform.tipMasterPlate')
          : inspectedItem === 'clinical-swab'
            ? t('freeform.tipSwab')
            : inspectedItem === 'tsa'
              ? t('freeform.tipTsa')
              : inspectedItem === 'macconkey'
                ? t('freeform.tipMac')
                : inspectedItem === 'msa'
                  ? t('freeform.tipMsa')
                  : inspectedItem === 'xld'
                    ? t('freeform.tipXld')
                    : inspectedItem === 'cetrimide'
                      ? t('freeform.tipCetrimide')
                      : inspectedItem === 'sda'
                        ? t('freeform.tipSda')
                        : null;

  const placedSpec = placedMedium ? getMediumSpec(placedMedium) : null;

  // Single-Hero Studio active source selector (defaults cleanly to mission's expected source)
  const [selectedSource, setSelectedSource] = useState<InoculumSourceId>(
    mission.expectedSource ?? 'tsb-broth'
  );

  useEffect(() => {
    setSelectedSource(mission.expectedSource ?? 'tsb-broth');
  }, [mission.id, mission.expectedSource]);

  const shelfHoverZone: ShelfHoverZone =
    hoverZone === 'tsb' ||
    hoverZone === 'slant' ||
    hoverZone === 'master-edge' ||
    hoverZone === 'master-colony'
      ? hoverZone
      : null;

  const drawPermission = canDrawOnPetriDish({
    equippedTool,
    targetLidOpen,
    swabDisposed,
    loopTempC,
  });

  const unansweredQuizBadge = useMemo(() => {
    if (isExam) return 0;
    return (effectiveMission.quizQuestions ?? []).filter(
      (q) =>
        isQuizQuestionUnlocked(q, progressPct, Boolean(evaluation)) &&
        quizAnswers[q.id] === undefined
    ).length;
  }, [isExam, effectiveMission.quizQuestions, progressPct, evaluation, quizAnswers]);

  // Dynamic single-line studio objective pill
  const studioGoalText = useMemo(() => {
    if (isExam) return loc(mission.title);
    if (!placedMedium) return t('studio.microGoalPickPlate');
    if (completedQuads.size >= 4) return t('studio.microGoalIncubate');
    if (!burnerLit && strokes.length === 0) return t('studio.microGoalFlameLoop');
    return t('studio.microGoalStreak');
  }, [isExam, loc, mission.title, placedMedium, completedQuads.size, burnerLit, strokes.length, t]);

  // Direct seamless transition into the Interactive Optical Microscope after colony growth
  if (microscopeOpen) {
    return (
      <MicroscopeWorkbench
        initialOrganismId={selectedCompendialId}
        fromPetriDish
        linkedStreakScore={evaluation?.overallScore}
        muted={muted}
        onToggleMute={onToggleMute}
        onBack={() => {
          setMicroscopeOpen(false);
          setIncubatorOpen(true);
        }}
      />
    );
  }

  return (
    <div
      data-testid="micro-studio-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
      onPointerDown={() => {
        if (inspectedItem) setInspectedItem(null);
      }}
    >
      {/* UNIFIED SINGLE-HERO TACTILE STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={t('mobilePhase.backToLabs')}
        onBack={() => {
          labAudio.stopFlameLoop();
          clearHint();
          onBackToMap();
        }}
        onReset={() => {
          labAudio.stopFlameLoop();
          clearHint();
          onRetry();
        }}
        resetLabel={t('mobilePhase.resetBtn')}
        goalText={studioGoalText}
        goalIcon={
          <Flame className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="hud-back-btn"
        resetTestId="hud-reset-btn"
        goalTestId="micro-goal-pill"
        muteTestId="hud-sound-btn"
        badgeSlot={
          isExam ? (
            <span
              data-testid="exam-mode-badge"
              className="h-8 px-2 rounded-xl bg-violet-100 border border-violet-300 text-violet-800 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('exam.examBadge')}</span>
            </span>
          ) : (
            <span
              data-testid="hud-score-badge"
              className="hidden lg:inline-flex h-8 px-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 items-center gap-1 shrink-0 font-lab-mono text-xs font-extrabold"
            >
              <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span dir="ltr">{totalDisplayedScore}</span>
            </span>
          )
        }
        extraRightSlot={
          !isExam ? (
            <button
              type="button"
              data-testid="hud-hint-btn"
              data-tour="micro-hint-trigger"
              onClick={handleTriggerHint}
              aria-label={t('hud.hintBtnAria')}
              className="h-9 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{t('hud.hintBtn')}</span>
            </button>
          ) : undefined
        }
      />

      {/* SINGLE-HERO OPEN STUDIO STAGE (Strict vertical flex column: Header -> Flex-1 Dish -> Status Pill -> Bottom Dock) */}
      <main className="flex-1 min-h-0 overflow-hidden relative flex flex-col px-2 sm:px-5 pt-1.5 sm:pt-2 pb-0 lg:pb-18">
        {/* COMPACT UNIFIED WORKFLOW & MEDIA SWITCHER (General Isolation: TSA/SDA ↔ Differential ID: MSA/MAC/XLD/CET) */}
        <div
          data-testid="micro-workflow-switcher"
          data-tour="micro-workflow-bar"
          className="w-full max-w-6xl mx-auto flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap shrink-0 mb-1 z-20"
        >
          {/* Workflow Mode Toggle (General vs. Differential) */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200 shadow-xs">
            {MICRO_WORKFLOW_GROUPS.map((grp) => {
              const active = activeWorkflowGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  data-testid={`micro-workflow-${grp.id}`}
                  aria-pressed={active}
                  onClick={() => {
                    if (!active) {
                      handleSwitchProtocolMedium(grp.media[0]);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] sm:text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {loc(grp.label)}
                </button>
              );
            })}
          </div>

          {/* Media Presets for Active Workflow */}
          <div
            data-testid="micro-protocol-media-pills"
            className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200 shadow-xs"
          >
            {(
              MICRO_WORKFLOW_GROUPS.find((g) => g.id === activeWorkflowGroup)
                ?.media ?? ['tsa', 'sda']
            ).map((mediumId) => {
              const spec = getMediumSpec(mediumId);
              const active = activeProtocolMedium === mediumId;
              return (
                <button
                  key={mediumId}
                  type="button"
                  data-testid={`protocol-medium-${mediumId}`}
                  aria-pressed={active}
                  onClick={() => handleSwitchProtocolMedium(mediumId)}
                  className={`px-2 py-1 rounded-lg font-lab-mono text-[10.5px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-900/20 shrink-0"
                    style={{ backgroundColor: spec.agarColor }}
                  />
                  <span>{spec.code}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* FLOATING CONTEXTUAL ALERT BANNER */}
        {alert && (
          <div
            role="status"
            aria-live="polite"
            data-testid="workbench-alert"
            className={`absolute top-[78px] sm:top-[48px] left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[92vw] px-3.5 py-1 rounded-xl border-2 border-b-4 shadow-lg text-[11px] sm:text-xs font-extrabold whitespace-nowrap truncate ${
              alert.tone === 'danger'
                ? 'bg-rose-500 border-rose-700 text-white'
                : alert.tone === 'warning'
                  ? 'bg-amber-400 border-amber-600 text-slate-950'
                  : alert.tone === 'success'
                    ? 'bg-emerald-500 border-emerald-700 text-white'
                    : 'bg-sky-500 border-sky-700 text-white'
            }`}
          >
            {alert.text}
          </div>
        )}

        {/* FLOATING HOVER / TAP INSPECTION TOOLTIP */}
        {inspectedTooltipText && !activeDrag && (
          <div
            role="tooltip"
            data-testid="inspect-tooltip"
            className="absolute top-[48px] lg:top-[44px] left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-[90vw] sm:max-w-md px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xl border border-slate-700 text-center"
          >
            {inspectedTooltipText}
          </div>
        )}

        {/* MAIN STUDIO COMPOSITION: Desktop 3-Column Flanks (lg+) / Mobile Unobstructed Full-Hero Petri Dish (<lg) */}
        <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-2 sm:gap-5">
          {/* START FLANK (Desktop lg+ only — mobile uses compact MobileMicroDock) */}
          <div className="hidden lg:block w-auto shrink-0 order-1">
            <StudioSpecimenCard
              selectedSource={selectedSource}
              onSelectSource={setSelectedSource}
              selectedOrganismId={selectedCompendialId}
              onSelectOrganism={handleSelectCompendialOrganism}
              draggingSwab={activeDrag?.kind === 'swab'}
              draggingTubeId={
                activeDrag?.kind === 'tube' ? activeDrag.sourceId : null
              }
              draggingMasterLid={activeDrag?.kind === 'master-lid'}
              swabDisposed={swabDisposed}
              tsbUncapped={tsbUncapped}
              tsbNeckFlamedBefore={tsbNeckFlamedBefore}
              tsbNeckFlamedAfter={tsbNeckFlamedAfter}
              slantUncapped={slantUncapped}
              slantNeckFlamedBefore={slantNeckFlamedBefore}
              slantNeckFlamedAfter={slantNeckFlamedAfter}
              masterLidOpen={masterLidOpen}
              masterLidContaminated={masterLidContaminated}
              hoverZone={shelfHoverZone}
              tsbZoneRef={tsbZoneRef}
              slantZoneRef={slantZoneRef}
              masterEdgeRef={masterEdgeRef}
              masterColonyRef={masterColonyRef}
              onInspect={setInspectedItem}
              onToggleTsbCap={handleToggleTsbCap}
              onToggleSlantCap={handleToggleSlantCap}
              onToggleMasterLid={handleToggleMasterLid}
              onTapFlameNeck={handleTapFlameNeck}
              onTapDipSource={handleTapDipSource}
              onTapCoolOnEdge={handleTapCoolOnEdge}
              onStartDragSwab={(e) => startDrag({ kind: 'swab' }, e)}
              onStartDragTube={(sourceId, e) =>
                startDrag({ kind: 'tube', sourceId }, e)
              }
              onStartDragMasterLid={(e) => startDrag({ kind: 'master-lid' }, e)}
            />
          </div>

          {/* CENTER HERO: Glossy Petri Dish on Open Studio Surface with Soft Contact Shadow */}
          <section
            ref={workingZoneRef}
            data-testid="working-zone"
            data-tour="micro-working-zone"
            aria-label={t('freeform.workingZoneTitle')}
            className={`flex-1 min-h-0 w-full flex flex-col items-center justify-center relative order-1 lg:order-2 rounded-3xl transition-all ${
              hoverZone === 'working-zone'
                ? 'bg-sky-50/70 ring-4 ring-sky-300/60'
                : ''
            }`}
          >
            {!placedMedium || !placedSpec ? (
              <div className="flex flex-col items-center justify-center text-center gap-3.5 px-3">
                {/* Clean Studio Dish Silhouette */}
                <div className="relative flex flex-col items-center">
                  <div className="w-36 h-36 sm:w-52 sm:h-52 rounded-full border-2 border-dashed border-slate-300 bg-white/80 shadow-inner flex flex-col items-center justify-center p-4">
                    <span className="font-lab-mono text-[11px] sm:text-xs font-extrabold text-sky-600">
                      {MICRO_PROTOCOL_PRESETS[activeProtocolMedium].compendialBadge}
                    </span>
                    <p className="text-xs sm:text-sm font-extrabold text-slate-700 mt-1.5 leading-snug">
                      {t('studio.microSelectPlatePrompt')}
                    </p>
                    <span className="text-[11px] font-bold text-slate-500 italic mt-1">
                      {selectedOrganism.scientificName}
                    </span>
                  </div>
                  <div className="w-36 sm:w-52 h-3.5 rounded-full studio-contact-shadow mt-1.5" />
                </div>

                {/* Compact 6-Agar Studio Picker Tray (Tap OR Drag to place directly!) */}
                <div
                  data-testid="studio-agar-picker"
                  className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap max-w-md"
                >
                  {MEDIA_CATALOG.map((media) => {
                    const isRecommended =
                      !isExam && media.id === activeProtocolMedium;
                    return (
                      <button
                        key={media.id}
                        type="button"
                        data-testid={`dish-${media.id}`}
                        onPointerDown={(e) =>
                          startDrag({ kind: 'dish', mediumId: media.id }, e)
                        }
                        onClick={() => {
                          labAudio.playGlassClink();
                          setPlacedMedium(media.id);
                          setTargetLidOpen(true);
                          setPlateInverted(false);
                          appendWorkflowEvent('placedPlate', media.id);
                        }}
                        className={`tactile-btn px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl flex items-center gap-1.5 sm:gap-2 shadow-xs cursor-pointer touch-none transition-all ${
                          isRecommended
                            ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-200'
                            : 'bg-white hover:bg-sky-50 border-slate-200 hover:border-sky-400'
                        }`}
                      >
                        <span
                          className="w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 border-slate-300 shadow-inner shrink-0"
                          style={{ backgroundColor: media.agarColor }}
                        />
                        <span className="font-lab-mono text-[11px] sm:text-xs font-extrabold text-slate-800">
                          {media.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-between gap-1.5 min-h-0">
                {/* Compact Minimal Dish Micro-Toolbar */}
                <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap shrink-0 bg-white/88 backdrop-blur-md border border-slate-200 rounded-2xl px-2 sm:px-2.5 py-1 shadow-xs max-w-full">
                  <span
                    className="w-3 h-3 rounded-full border border-slate-400 shrink-0"
                    style={{ backgroundColor: placedSpec.agarColor }}
                  />
                  <span className="font-lab-mono text-[11px] sm:text-xs font-extrabold text-slate-900">
                    {placedSpec.code}
                  </span>

                  <div className="flex items-center gap-0.5 mx-0.5 sm:mx-1">
                    {([1, 2, 3, 4] as QuadrantNumber[]).map((q) => {
                      const done = completedQuads.has(q);
                      return (
                        <span
                          key={q}
                          className={`font-lab-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded-md border ${
                            done
                              ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                              : q === activeQuadrantHint
                                ? 'bg-sky-100 border-sky-400 text-sky-800'
                                : 'bg-white border-slate-200 text-slate-400'
                          }`}
                        >
                          Q{q}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    data-testid="target-lid-btn"
                    onClick={handleToggleTargetLid}
                    aria-pressed={!targetLidOpen}
                    aria-label={
                      targetLidOpen
                        ? t('freeform.closeLidBtn')
                        : t('freeform.openLidBtn')
                    }
                    className={`px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                      targetLidOpen
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        : 'bg-sky-50 border-sky-300 text-sky-800'
                    }`}
                  >
                    {targetLidOpen ? (
                      <LockOpen className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <Lock className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                      {targetLidOpen
                        ? t('freeform.closeLidBtn')
                        : t('freeform.openLidBtn')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="target-invert-btn"
                    onClick={handleToggleInvertPlate}
                    aria-pressed={plateInverted}
                    aria-label={t('freeform.invertPlateBtn')}
                    className={`px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                      plateInverted
                        ? 'bg-amber-100 border-amber-400 text-amber-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <FlipVertical2 className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {t('freeform.invertPlateBtn')}
                    </span>
                  </button>

                  {!isExam && (
                    <button
                      type="button"
                      onClick={() => {
                        labAudio.playClick();
                        setShowGuides((g) => !g);
                      }}
                      aria-pressed={showGuides}
                      aria-label={
                        showGuides
                          ? t('workbench.hideGuides')
                          : t('workbench.showGuides')
                      }
                      className="px-1.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showGuides ? (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}

                  {/* Mobile-only quick Ethanol 70% & Biohazard icons inside micro-toolbar */}
                  <button
                    type="button"
                    data-testid="mobile-disinfect-btn"
                    onClick={handleDisinfectBench}
                    aria-pressed={benchDisinfected}
                    aria-label={t('exam.disinfectBenchBtn')}
                    className={`lg:hidden px-1.5 py-1 rounded-lg border cursor-pointer ${
                      benchDisinfected
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                        : 'bg-cyan-50 border-cyan-300 text-cyan-800'
                    }`}
                  >
                    {benchDisinfected ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <SprayCan className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="mobile-biohazard-btn"
                    onClick={handleQuickBiohazardTap}
                    aria-label={t('freeform.biohazardDropLabel')}
                    className="lg:hidden px-1.5 py-1 rounded-lg border bg-amber-50 border-amber-300 text-amber-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-testid="drag-active-plate"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      startDrag({ kind: 'active-plate' }, e);
                    }}
                    className="hidden lg:inline-flex px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] sm:text-[11px] font-extrabold items-center gap-1 cursor-grab active:cursor-grabbing touch-none"
                  >
                    <GripHorizontal className="w-3 h-3" aria-hidden="true" />
                    <span>{t('freeform.dragPlateToIncubate')}</span>
                  </button>
                </div>

                {/* Center Petri Dish Stage — Responsive Square-Fit inside flex-1 min-h-0 (zero vertical/horizontal clipping) */}
                <div
                  ref={dishFocusWrapperRef}
                  {...dishGesture.bind()}
                  onDoubleClick={dishGesture.resetTransform}
                  className={`relative flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-1 px-3 overflow-hidden touch-none transition-transform duration-300 ${
                    isStreakingDish ? 'scale-[1.02]' : 'scale-100'
                  }`}
                >
                  <div className="flex-1 min-h-0 w-full studio-square-fit flex items-center justify-center">
                    <motion.div
                      style={{ scale: dishGesture.style.scale }}
                      className={`studio-square-fit-inner relative flex items-center justify-center transition-transform duration-300 ${
                        plateInverted ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      <PetriDishCanvas
                        mode="streak"
                        mediumId={placedMedium}
                        strokes={strokes}
                        scorchMarks={scorchMarks}
                        liveExternalPoints={liveDraggedPoints}
                        showGuides={!isExam && showGuides}
                        activeTool={equippedTool === 'swab' ? 'swab' : 'loop'}
                        activeQuadrantHint={activeQuadrantHint}
                        interactiveDisabled={
                          !drawPermission.allowed &&
                          drawPermission.reason !== 'loop_too_hot'
                        }
                        loopIsTooHot={isLoopHazardousTemp(loopTempC)}
                        externalCanvasRef={dishCanvasRef}
                        onCompleteStroke={(pts) =>
                          commitStroke(
                            pts,
                            equippedTool === 'swab' ? 'swab' : 'loop'
                          )
                        }
                        onBlockedTouchAttempt={() => {
                          labAudio.playClick();
                          if (drawPermission.reason === 'lid_closed') {
                            showFloatingAlert(
                              'warning',
                              t('freeform.targetLidClosedAlert')
                            );
                          } else if (drawPermission.reason === 'swab_disposed') {
                            showFloatingAlert(
                              'warning',
                              t('workbench.swabDisposed')
                            );
                          }
                        }}
                        onHotTouchAttempt={(cx, cy) => {
                          const rect = dishCanvasRef.current?.getBoundingClientRect();
                          const pt = viewportToDishPoint(cx, cy, rect);
                          if (pt) {
                            setScorchMarks((prev) => [
                              ...prev.slice(-16),
                              {
                                id: `scorch-${Date.now()}`,
                                x: pt.x,
                                y: pt.y,
                                radius: 0.085,
                              },
                            ]);
                          }
                          labAudio.playSizzle();
                          spawnParticles(cx, cy - 10, 'steam', 6);
                          appendWorkflowEvent('scorchedAgar');
                          showFloatingAlert(
                            'danger',
                            t('freeform.sizzleAgarMelted')
                          );
                        }}
                        className="w-full h-full drop-shadow-xl"
                      />

                      {/* Glossy Polystyrene Lid Overlay when closed */}
                      {!targetLidOpen && (
                        <div
                          data-testid="target-lid-overlay"
                          className="pointer-events-none absolute inset-[4%] rounded-full border-4 border-sky-200/80 bg-gradient-to-tr from-white/35 via-sky-50/20 to-white/55 shadow-inner flex items-center justify-center"
                        >
                          <span
                            className={`px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-extrabold shadow-sm ${
                              plateInverted ? 'rotate-180' : ''
                            }`}
                          >
                            {plateInverted
                              ? t('freeform.plateInvertedBadge')
                              : t('freeform.targetLidClosed')}
                          </span>
                        </div>
                      )}
                    </motion.div>
                  </div>
                  <div className="w-44 sm:w-64 h-2.5 sm:h-3 rounded-full studio-contact-shadow shrink-0" />
                </div>

                {/* Status / Instruction Pill — Normal Flow Cleanly Above Bottom Tool Dock */}
                <div
                  data-testid="equipped-tool-hint"
                  className={`shrink-0 mx-3 mb-1.5 px-3 py-1 rounded-2xl border text-[10.5px] sm:text-[11px] font-bold inline-flex items-center justify-center gap-1.5 max-w-[calc(100%-1.5rem)] text-center leading-snug shadow-xs ${
                    thermalState === 'red-hot'
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : thermalState === 'cooling'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : equippedTool === 'swab'
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : loopHasInoculum
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : 'bg-white/92 border-slate-200 text-slate-700'
                  }`}
                >
                  <span dir="ltr" className="font-lab-mono font-extrabold shrink-0">
                    {equippedTool === 'swab' ? 'Swab' : `${loopTempC}°C`}
                  </span>
                  <span aria-hidden="true" className="opacity-40 shrink-0">·</span>
                  <span className="line-clamp-2">
                    {thermalState === 'red-hot' || coolingStatus.isCooling
                      ? thermalLabel
                      : equippedTool === 'swab'
                        ? t('studio.swabDrawHint')
                        : t('studio.streakDrawHint')}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* END FLANK (Desktop lg+ only): Sleek Bunsen Burner (Hold to Flame!) + Equipped Inoculating Loop */}
          <section
            aria-label={t('workbench.bunsenTitle')}
            data-tour="micro-bunsen-loop"
            className="hidden lg:flex w-[204px] shrink-0 order-3 flex-col gap-3"
          >
            {/* 1. Sleek Bunsen Burner */}
            <div
              data-testid="bunsen-burner"
              className="rounded-2xl bg-white/88 backdrop-blur-md border border-slate-200/90 shadow-sm p-2.5 flex flex-col items-center gap-1.5"
            >
              <div className="w-full flex items-center justify-between gap-1">
                <span className="text-[11px] font-extrabold text-slate-800 truncate">
                  {t('workbench.bunsenTitle')}
                </span>
                <span
                  dir="ltr"
                  className={`font-lab-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                    burnerLit
                      ? 'bg-sky-100 text-sky-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {burnerLit ? '900°C' : t('workbench.flameStatusOff')}
                </span>
              </div>

              <div
                ref={flameZoneRef}
                data-testid="bunsen-flame-zone"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleStartHoldFlame(e.clientX, e.clientY);
                }}
                onPointerUp={handleEndHoldFlame}
                onPointerLeave={handleEndHoldFlame}
                onPointerCancel={handleEndHoldFlame}
                className={`relative w-full h-30 flex flex-col items-center justify-end pb-1.5 rounded-xl border transition-colors cursor-pointer touch-none ${
                  isHoldingFlame || hoverZone === 'bunsen-flame'
                    ? 'bg-amber-50/90 border-amber-400 ring-2 ring-amber-300'
                    : burnerLit
                      ? 'bg-gradient-to-b from-sky-50/60 to-slate-50 border-sky-200/70'
                      : 'bg-slate-50/80 border-slate-100'
                }`}
              >
                <span className="absolute top-1.5 inset-x-1 text-center text-[9px] font-extrabold text-sky-700/80 pointer-events-none">
                  {isHoldingFlame
                    ? t('studio.sterilizingNow')
                    : t('studio.holdToSterilize')}
                </span>
                <BunsenBurnerGraphic
                  lit={burnerLit}
                  isHoldingFlame={isHoldingFlame}
                  className="w-20 h-24"
                />
              </div>

              <button
                type="button"
                data-testid="burner-valve-btn"
                onClick={toggleBurner}
                aria-pressed={burnerLit}
                className={`tactile-btn w-full py-1.5 px-2 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                  burnerLit
                    ? 'bg-amber-500 border-amber-600 text-white hover:bg-amber-600'
                    : 'bg-sky-500 border-sky-600 text-white hover:bg-sky-600'
                }`}
              >
                <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {burnerLit
                    ? t('workbench.extinguishBurner')
                    : t('workbench.igniteBurner')}
                </span>
              </button>
            </div>

            {/* 2. Equipped / Draggable Inoculating Loop */}
            <div
              ref={loopHolderRef}
              data-testid="loop-handle"
              onClick={handleEquipLoop}
              onPointerDown={(e) => {
                e.stopPropagation();
                startDrag({ kind: 'loop' }, e);
              }}
              className={`touch-none rounded-2xl backdrop-blur-md border-2 p-2.5 shadow-sm flex flex-col items-center justify-between cursor-pointer transition-all ${
                activeDrag?.kind === 'loop'
                  ? 'opacity-40 border-sky-400 bg-sky-50'
                  : hoverZone === 'loop-holder'
                    ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300'
                    : thermalState === 'red-hot'
                      ? 'bg-rose-50 border-rose-400'
                      : thermalState === 'cooling'
                        ? 'bg-amber-50 border-amber-400'
                        : equippedTool === 'loop'
                          ? 'bg-sky-50/75 border-sky-400 ring-2 ring-sky-200/70'
                          : loopParkedSterile
                            ? 'bg-emerald-50/75 border-emerald-400'
                            : 'bg-white/88 border-slate-200 hover:border-sky-400'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-1">
                <span className="text-[11px] font-extrabold text-slate-800 truncate inline-flex items-center gap-1">
                  {loopParkedSterile && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{t('studio.dockLoopShort')}</span>
                  {equippedTool === 'loop' && (
                    <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[9px] font-extrabold shrink-0">
                      {t('studio.loopEquippedBadge')}
                    </span>
                  )}
                </span>
                <span
                  dir="ltr"
                  data-testid="loop-temp-readout"
                  className={`font-lab-mono text-[11px] font-extrabold ${
                    thermalState === 'red-hot'
                      ? 'text-rose-600'
                      : thermalState === 'cooling'
                        ? 'text-amber-600'
                        : 'text-slate-600'
                  }`}
                >
                  {loopTempC}°C
                </span>
              </div>

              <InoculatingLoopGraphic
                tempC={loopTempC}
                thermalState={thermalState}
                hasInoculum={loopHasInoculum}
                className="w-full h-10 my-1"
              />

              {coolingStatus.isCooling && (
                <div
                  data-testid="loop-cooling-bar"
                  className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-1"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${
                      thermalState === 'red-hot' ? 'bg-rose-500' : 'bg-amber-500'
                    }`}
                    style={{
                      width: `${Math.round(coolingStatus.progress * 100)}%`,
                    }}
                  />
                </div>
              )}

              <div className="w-full text-center text-[10px] font-bold text-slate-600 truncate">
                {thermalLabel}
              </div>
            </div>
          </section>
        </div>

        {/* COMPACT CENTERED BOTTOM STUDIO DOCK (Desktop lg+ only: Disinfect · Biohazard · Incubator) */}
        <div className="hidden lg:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-20 items-center gap-1.5 px-2 py-1.5 rounded-2xl bg-white/92 backdrop-blur-md border border-slate-200 shadow-lg">
          <button
            type="button"
            data-testid="disinfect-bench-btn"
            onClick={handleDisinfectBench}
            aria-pressed={benchDisinfected}
            className={`h-9 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              benchDisinfected
                ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                : 'bg-cyan-50/80 border-cyan-300 text-cyan-900 hover:bg-cyan-100'
            }`}
          >
            {benchDisinfected ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <SprayCan className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {benchDisinfected
                ? t('exam.benchDisinfectedDone')
                : t('exam.disinfectBenchBtn')}
            </span>
          </button>

          <div
            ref={biohazardRef}
            data-testid="biohazard-zone"
            onClick={handleQuickBiohazardTap}
            className={`h-9 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              hoverZone === 'biohazard'
                ? 'bg-rose-100 border-rose-500 text-rose-800 scale-105'
                : 'bg-amber-50/70 border-amber-300 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('freeform.biohazardDropLabel')}</span>
          </div>

          <button
            type="button"
            ref={incubatorRef}
            data-testid="incubator-zone"
            onClick={handleOpenIncubator}
            className={`tactile-btn h-9 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              hoverZone === 'incubator'
                ? 'bg-emerald-500 border-emerald-600 text-white scale-105'
                : placedMedium && strokes.length > 0
                  ? 'bg-sky-500 hover:bg-sky-600 border-sky-600 text-white'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
            }`}
          >
            <Thermometer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('studio.microIncubateReady')}</span>
          </button>
        </div>
      </main>

      {/* MOBILE SINGLE-ROW COMPACT STUDIO TOOL DOCK (<lg) — Maximizes Petri Dish Workspace */}
      <MobileMicroDock
        selectedSource={selectedSource}
        onSelectSource={setSelectedSource}
        selectedOrganismId={selectedCompendialId}
        onSelectOrganism={handleSelectCompendialOrganism}
        equippedTool={equippedTool}
        onEquipLoop={handleEquipLoop}
        burnerLit={burnerLit}
        isHoldingFlame={isHoldingFlame}
        onToggleBurner={toggleBurner}
        onStartHoldFlame={handleStartHoldFlame}
        onEndHoldFlame={handleEndHoldFlame}
        loopTempC={loopTempC}
        thermalState={thermalState}
        coolingProgress={coolingStatus.progress}
        isCooling={coolingStatus.isCooling}
        loopHasInoculum={loopHasInoculum}
        loopSterile={loopSterile}
        tsbUncapped={tsbUncapped}
        tsbNeckFlamedBefore={tsbNeckFlamedBefore}
        tsbNeckFlamedAfter={tsbNeckFlamedAfter}
        slantUncapped={slantUncapped}
        slantNeckFlamedBefore={slantNeckFlamedBefore}
        slantNeckFlamedAfter={slantNeckFlamedAfter}
        masterLidOpen={masterLidOpen}
        swabDisposed={swabDisposed}
        canIncubate={Boolean(placedMedium && strokes.length > 0)}
        labPadOpen={labPadOpen}
        labPadBadgeCount={unansweredQuizBadge}
        onToggleTsbCap={handleToggleTsbCap}
        onToggleSlantCap={handleToggleSlantCap}
        onToggleMasterLid={handleToggleMasterLid}
        onTapFlameNeck={handleTapFlameNeck}
        onTapDipSource={handleTapDipSource}
        onTapCoolOnEdge={handleTapCoolOnEdge}
        onOpenIncubator={handleOpenIncubator}
        onToggleLabPad={toggleLabPad}
      />

      {/* FIXED POINTER-EVENTS-NONE OVERLAY: DRAGGED TOOLS + STEAM/SPARKS */}
      <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
        {particles.map((p) => (
          <div
            key={p.id}
            className="animate-steam absolute rounded-full"
            style={{
              left: `${p.x}px`,
              top: `${p.y}px`,
              width: p.kind === 'steam' ? '18px' : '7px',
              height: p.kind === 'steam' ? '18px' : '7px',
              backgroundColor:
                p.kind === 'steam'
                  ? 'rgba(226, 232, 240, 0.85)'
                  : 'rgba(251, 146, 60, 0.95)',
              boxShadow:
                p.kind === 'steam'
                  ? '0 0 8px rgba(148, 163, 184, 0.5)'
                  : '0 0 8px rgba(249, 115, 22, 0.85)',
            }}
          />
        ))}

        {/* Dragged Inoculating Loop + Live Cooling Countdown Tag */}
        {activeDrag?.kind === 'loop' && (
          <div
            style={{
              transform: `translate3d(${dragPos.x}px, ${dragPos.y}px, 0)`,
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            <svg
              viewBox="0 0 130 40"
              className="w-36 h-11 -translate-x-[10px] -translate-y-[20px] -rotate-25 origin-[10px_20px] drop-shadow-md"
              aria-hidden="true"
            >
              {thermalState === 'red-hot' && (
                <circle
                  cx="10"
                  cy="20"
                  r="11"
                  fill="rgba(244, 63, 94, 0.35)"
                />
              )}
              <circle
                cx="10"
                cy="20"
                r="6.5"
                fill={loopHasInoculum ? 'rgba(16,185,129,0.4)' : 'none'}
                stroke={loopTipColor}
                strokeWidth="3"
              />
              <line
                x1="17"
                y1="20"
                x2="66"
                y2="20"
                stroke="#475569"
                strokeWidth="2.5"
              />
              <rect
                x="66"
                y="14"
                width="58"
                height="12"
                rx="6"
                fill="#0EA5E9"
                stroke="#0369A1"
                strokeWidth="2"
              />
            </svg>
            <div
              dir="ltr"
              className={`-translate-y-7 translate-x-6 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-lab-mono text-[11px] font-extrabold shadow-md ${
                thermalState === 'red-hot'
                  ? 'bg-rose-600 text-white'
                  : thermalState === 'cooling'
                    ? 'bg-amber-400 text-slate-950'
                    : loopHasInoculum
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white'
              }`}
            >
              <span>{loopTempC}°C</span>
              {coolingStatus.isCooling && (
                <span className="opacity-90">
                  · {coolingStatus.secondsRemaining.toFixed(1)}s
                </span>
              )}
            </div>
          </div>
        )}

        {/* Dragged Uncapped Tube (TSB or Slant) for Neck Flaming */}
        {activeDrag?.kind === 'tube' && (
          <div
            style={{
              transform: `translate3d(${dragPos.x - 16}px, ${dragPos.y - 10}px, 0)`,
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            <svg
              viewBox="0 0 36 52"
              className="w-11 h-16 rotate-30 drop-shadow-lg"
              aria-hidden="true"
            >
              <path
                d="M12 6 H24 V38 A6 6 0 0 1 12 38 Z"
                fill="#F8FAFC"
                stroke={hoverZone === 'bunsen-flame' ? '#F59E0B' : '#475569'}
                strokeWidth="2.5"
              />
              {activeDrag.sourceId === 'tsb-broth' ? (
                <path
                  d="M13.5 22 H22.5 V38 A4.5 4.5 0 0 1 13.5 38 Z"
                  fill="#F59E0B"
                  fillOpacity="0.8"
                />
              ) : (
                <path
                  d="M13.5 30 L22.5 16 V38 A4.5 4.5 0 0 1 13.5 38 Z"
                  fill="#F3E3B4"
                />
              )}
            </svg>
          </div>
        )}

        {/* Dragged Master Plate Lid */}
        {activeDrag?.kind === 'master-lid' && (
          <div
            style={{
              transform: `translate3d(${dragPos.x - 28}px, ${dragPos.y - 28}px, 0)`,
            }}
            className="absolute top-0 left-0 w-14 h-14 rounded-full border-2 border-slate-400 bg-white/70 shadow-xl flex items-center justify-center"
          >
            <span className="text-[10px] font-extrabold text-slate-600">
              {t('freeform.dragLidToBenchHint')}
            </span>
          </div>
        )}

        {/* Dragged Swab */}
        {activeDrag?.kind === 'swab' && (
          <div
            style={{
              transform: `translate3d(${dragPos.x}px, ${dragPos.y}px, 0)`,
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            <svg
              viewBox="0 0 110 28"
              className="w-28 h-8 -translate-x-[10px] -translate-y-[14px] -rotate-25 origin-[10px_14px] drop-shadow-md"
              aria-hidden="true"
            >
              <ellipse
                cx="12"
                cy="14"
                rx="9"
                ry="5.5"
                fill="#FFFDF9"
                stroke="#94A3B8"
                strokeWidth="2"
              />
              <line
                x1="21"
                y1="14"
                x2="104"
                y2="14"
                stroke="#D97706"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}

        {/* Dragged Shelf Dish */}
        {activeDrag?.kind === 'dish' && (
          <div
            style={{
              transform: `translate3d(${dragPos.x - 40}px, ${dragPos.y - 40}px, 0)`,
            }}
            className="absolute top-0 left-0 w-20 h-20 rounded-full border-4 border-sky-400 shadow-2xl flex items-center justify-center opacity-90"
          >
            <div
              className="w-full h-full rounded-full flex items-center justify-center"
              style={{
                backgroundColor: getMediumSpec(activeDrag.mediumId).agarColor,
              }}
            >
              <span className="font-lab-mono text-xs font-extrabold text-slate-900">
                {getMediumSpec(activeDrag.mediumId).code}
              </span>
            </div>
          </div>
        )}

        {/* Dragged Active Plate */}
        {activeDrag?.kind === 'active-plate' && placedSpec && (
          <div
            style={{
              transform: `translate3d(${dragPos.x - 42}px, ${dragPos.y - 42}px, 0)`,
            }}
            className={`absolute top-0 left-0 w-21 h-21 rounded-full border-4 shadow-2xl flex items-center justify-center opacity-95 ${
              plateInverted ? 'border-amber-500' : 'border-emerald-500'
            }`}
          >
            <div
              className="w-full h-full rounded-full flex flex-col items-center justify-center"
              style={{ backgroundColor: placedSpec.agarColor }}
            >
              <span className="font-lab-mono text-xs font-extrabold text-slate-900">
                {placedSpec.code}
              </span>
              <span className="text-[9px] font-bold text-slate-800">
                {plateInverted
                  ? t('incubator.plateInvertedBadge')
                  : t('incubator.plateUprightBadge')}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* COLLAPSIBLE LABPAD COMPANION OVERLAY (MISSION / THEORY / QUIZ) */}
      <LabPadDrawer
        mission={effectiveMission}
        mode={mode}
        steps={checklistSummary.steps}
        hasEvaluation={Boolean(evaluation)}
        selectedOrganism={selectedOrganism}
        onTriggerHint={handleTriggerHint}
      />

      {/* OPTIONAL BRIEFING MODAL */}
      <BriefingModal
        open={briefingOpen}
        mission={effectiveMission}
        mode={mode}
        onChangeMode={onChangeMode}
        onStart={() => setBriefingOpen(false)}
      />

      {/* BLURRED INCUBATOR TIME-LAPSE & PROCEDURAL COLONY RESULT OVERLAY */}
      {placedMedium && (
        <IncubatorOverlayModal
          open={incubatorOpen}
          mission={effectiveMission}
          mode={mode}
          mediumId={placedMedium}
          strokes={strokes}
          scorchMarks={scorchMarks}
          evaluation={evaluation}
          hasNextMission={hasNextMission}
          initialInverted={plateInverted}
          selectedOrganism={selectedOrganism}
          onEvaluateIncubation={handleEvaluateIncubation}
          onCloseToBench={() => setIncubatorOpen(false)}
          onExamineMicroscope={() => {
            setIncubatorOpen(false);
            setMicroscopeOpen(true);
          }}
          onRetry={() => {
            setIncubatorOpen(false);
            onRetry();
          }}
          onNextMission={() => {
            setIncubatorOpen(false);
            onNextMission();
          }}
          onBackToMap={() => {
            setIncubatorOpen(false);
            onBackToMap();
          }}
        />
      )}
    </div>
  );
}

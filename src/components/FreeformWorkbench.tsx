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
import type { TranslationKey, TranslationVars } from '../i18n/translations';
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
import { useLabDiagnosticsOptional } from '../context/LabDiagnosticsContext';
import { useLabHints } from '../hooks/useLabHints';
import { useLabToastAndDiagnostics } from '../hooks/useLabToastAndDiagnostics';
import { useTactileBenchGesture } from '../hooks/useTactileBenchGesture';
import { PetriDishCanvas } from './PetriDishCanvas';
import { BriefingModal } from './BriefingModal';
import { IncubatorOverlayModal } from './IncubatorOverlayModal';
import { LabPadDrawer } from './LabPadDrawer';
import { ShelfHoverZone, ShelfInspectId } from './WorkbenchShelf';
import { StudioTopBar } from './studio/StudioTopBar';
import { DomGhostDragCue } from './common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from './common/GhostGuideContext';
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
  key: TranslationKey;
  vars?: TranslationVars;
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
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const isExam = mode === 'exam' || isRealistic;
  const isAr = lang === 'ar';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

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
    diagnostics?.resetDiagnostics();
    setActiveProtocolMedium(mission.expectedMedium ?? 'tsa');
    setSelectedCompendialId(getDefaultCompendialOrganismForMission(mission).id);
    setMicroscopeOpen(false);
  }, [mission, initSession, diagnostics?.resetDiagnostics]);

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

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (
      isExam ||
      briefingOpen ||
      incubatorOpen ||
      microscopeOpen ||
      labPadOpen ||
      evaluation !== null
    ) {
      return null;
    }

    if (!placedMedium) {
      return {
        stepKey: `ff-place-dish-${activeProtocolMedium}`,
        fromSelector: `[data-testid="dish-${activeProtocolMedium}"]`,
        toSelector: '[data-testid="dish-drop-zone"]',
        actionType: 'drag',
        label: isAr ? 'اسحب الطبق للمنصة' : 'Place Petri dish',
      };
    }
    if (!burnerLit) {
      return {
        stepKey: 'ff-light-burner',
        fromSelector: '[data-testid="burner-valve-btn"]',
        actionType: 'tap',
        label: isAr ? 'أشعل الموقد' : 'Light burner',
      };
    }
    if (strokes.length === 0) {
      if (!loopSterile) {
        return {
          stepKey: 'ff-flame-loop',
          fromSelector: '[data-testid="loop-handle"]',
          toSelector: '[data-testid="bunsen-flame-zone"]',
          actionType: 'drag',
          label: isAr ? 'عقّم العروة باللهب' : 'Flame sterilize loop',
        };
      }
      if (!loopHasInoculum) {
        return {
          stepKey: 'ff-pick-inoculum',
          fromSelector: '[data-testid="loop-handle"]',
          actionType: 'tap',
          label: isAr ? 'التقط اللقاح' : 'Pick inoculum',
        };
      }
      return {
        stepKey: 'ff-streak-plate',
        fromSelector: '[data-testid="loop-handle"]',
        toSelector: '[data-testid="petri-dish-stage"]',
        actionType: 'drag',
        label: isAr ? 'خطّط على الطبق' : 'Streak plate',
      };
    }
    if (targetLidOpen) {
      return {
        stepKey: 'ff-close-lid',
        fromSelector: '[data-testid="target-lid-btn"]',
        actionType: 'tap',
        label: isAr ? 'أغلق غطاء الطبق' : 'Close lid',
      };
    }
    if (!plateInverted) {
      return {
        stepKey: 'ff-invert-plate',
        fromSelector: '[data-testid="target-invert-btn"]',
        actionType: 'tap',
        label: isAr ? 'اقلب الطبق' : 'Invert plate',
      };
    }
    return {
      stepKey: 'ff-incubate',
      fromSelector: '[data-testid="drag-active-plate"]',
      toSelector: '[data-testid="incubator-zone"]',
      actionType: 'drag',
      label: isAr ? 'أدخل الحاضنة' : 'Incubate plate',
    };
  }, [
    isExam,
    briefingOpen,
    incubatorOpen,
    microscopeOpen,
    labPadOpen,
    evaluation,
    placedMedium,
    activeProtocolMedium,
    burnerLit,
    strokes.length,
    loopSterile,
    loopHasInoculum,
    targetLidOpen,
    plateInverted,
    isAr,
  ]);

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
  const dishDropZoneRef = useRef<HTMLDivElement | null>(null);
  const dishFocusWrapperRef = useRef<HTMLDivElement | null>(null);
  const dishCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const flameZoneRef = useRef<HTMLDivElement | null>(null);
  const mobileFlameRef = useRef<HTMLButtonElement | null>(null);
  const loopHolderRef = useRef<HTMLDivElement | null>(null);
  const biohazardRef = useRef<HTMLDivElement | null>(null);
  const incubatorRef = useRef<HTMLButtonElement | null>(null);
  const mobileIncubatorRef = useRef<HTMLButtonElement | null>(null);
  const mobileSourceRef = useRef<HTMLButtonElement | null>(null);
  const tsbZoneRef = useRef<HTMLDivElement | null>(null);
  const slantZoneRef = useRef<HTMLDivElement | null>(null);
  const masterEdgeRef = useRef<HTMLDivElement | null>(null);
  const masterColonyRef = useRef<HTMLDivElement | null>(null);

  // Mutable physics refs so 40ms tick & window pointer listeners stay fresh
  const dragRef = useRef<DragPayload | null>(null);
  const activeDragPointerIdRef = useRef<number | null>(null);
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
    (
      tone: AlertTone,
      key: TranslationKey,
      varsOrForce?: TranslationVars | boolean,
      forceShowArg = false
    ) => {
      const vars =
        typeof varsOrForce === 'object' ? varsOrForce : undefined;
      const forceShow =
        typeof varsOrForce === 'boolean' ? varsOrForce : forceShowArg;
      // Practical Exam mode suppresses live coaching hints, except mechanical preconditions
      if (isExamRef.current && !forceShow) return;
      setAlert({ id: Date.now(), tone, key, vars });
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
      if (
        type === 'unsterileDip' ||
        type === 'sizzleTSB' ||
        type === 'sizzleSlant' ||
        type === 'sizzleMasterPlate' ||
        type === 'scorchedAgar'
      ) {
        logMistakeByCode?.('unsterile-loop-or-sizzle');
      } else if (type === 'masterLidOnBench') {
        logMistakeByCode?.('master-lid-on-bench', {
          severity: 'critical',
          whatWentWrong: {
            ar: 'وُضع غطاء طبق المصدر (Master Plate) مقلوباً على سطح الطاولة.',
            en: 'Master plate lid was set down onto the bench surface.',
          },
          whyThisHappened: {
            ar: 'ملامسة السطح الداخلي المعقّم للغطاء بالطاولة تنقل جراثيم وهوائيات الغرفة إلى الطبق الأصلي وتلوّث المزرعة الأم.',
            en: 'Setting a Petri lid on the bench contaminates the inner sterile rim with airborne and surface flora.',
          },
          whatIsCorrect: {
            ar: 'ارفع الغطاء بيدٍ واحدة فقط أثناء أخذ اللقاح وأعِده فوراً على الطبق دون تركه على المنضدة.',
            en: 'Keep the master plate lid lifted only briefly over the dish and never rest it on the bench.',
          },
        });
      } else if (type === 'incubatedUpright') {
        logMistakeByCode?.('incubated-upright', {
          severity: 'major',
          stepNumber: 5,
          whatWentWrong: {
            ar: 'أُدخل طبق الآغار إلى الحاضنة في وضع معتدل (غير مقلوب).',
            en: 'Agar plate was placed into the incubator upright rather than inverted.',
          },
          whyThisHappened: {
            ar: 'يتكثف بخار الماء على الغطاء العلوي عند 35–37 °C ويسقط على سطح الآغار، مما يغرق المستعمرات ويسبب تداخلها.',
            en: 'Condensation collects on the top lid during 35–37 °C incubation and drips onto the agar, smearing isolated colonies.',
          },
          whatIsCorrect: {
            ar: 'اقلب الطبق بعد إغلاق الغطاء بحيث يكون الآغار للأعلى (قلب الطبق) قبل وضعه في الحاضنة.',
            en: 'Always invert the closed Petri dish (agar side up) prior to incubation.',
          },
        });
      }
    },
    [logMistakeByCode]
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
        showFloatingAlert('info', 'freeform.tubeDragToFlameHint');
      } else {
        appendWorkflowEvent('recappedTube', 'tsb-broth');
        showFloatingAlert('success', 'freeform.tubeRecapped');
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
        showFloatingAlert('info', 'freeform.tubeDragToFlameHint');
      } else {
        appendWorkflowEvent('recappedTube', 'slant-agar');
        showFloatingAlert('success', 'freeform.tubeRecapped');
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
        showFloatingAlert('info', 'freeform.masterLidOpened');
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
        showFloatingAlert('success', 'freeform.plateInvertedAlert');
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
    showFloatingAlert('success', 'exam.benchDisinfectedAlert');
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
        showFloatingAlert('warning', 'alerts.agarGouged');
      } else {
        labAudio.playSoftPop();
        if (tool === 'swab') {
          showFloatingAlert('info', 'freeform.dragSwabHint');
        }
      }
    },
    [appendWorkflowEvent, showFloatingAlert]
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
      showFloatingAlert('success', 'freeform.loopParkedSterile');
    }
  }, [appendWorkflowEvent, loopParkedSterile, showFloatingAlert]);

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
        showFloatingAlert('warning', 'freeform.tubeCappedHint');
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
        showFloatingAlert('success', 'freeform.tubeNeckFlamedBefore');
      } else {
        if (sourceId === 'tsb-broth') setTsbNeckFlamedAfter(true);
        else setSlantNeckFlamedAfter(true);
        appendWorkflowEvent('flamedTubeNeckAfter', sourceId);
        showFloatingAlert('success', 'freeform.tubeNeckFlamedAfter');
      }
    },
    [appendWorkflowEvent, showFloatingAlert]
  );

  const handleTapCoolOnEdge = useCallback(() => {
    if (!masterLidOpenRef.current) {
      labAudio.playClick();
      showFloatingAlert('warning', 'freeform.masterLidClosedHint');
      return;
    }
    setEquippedTool('loop');
    loopTempRef.current = AMBIENT_TEMP_C;
    setLoopTempC(AMBIENT_TEMP_C);
    labAudio.playSoftPop();
    appendWorkflowEvent('cooledOnEdge');
    showFloatingAlert('success', 'freeform.loopCoolReady');
  }, [appendWorkflowEvent, showFloatingAlert]);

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
          showFloatingAlert('info', 'studio.swabDrawHint');
          break;
        case 'swab_disposed':
          labAudio.playClick();
          showFloatingAlert('warning', 'workbench.swabDisposed');
          break;
        case 'need_uncap':
          labAudio.playClick();
          showFloatingAlert('warning', 'freeform.tubeCappedHint');
          break;
        case 'need_open_lid':
          labAudio.playClick();
          showFloatingAlert('warning', 'freeform.masterLidClosedHint');
          break;
        case 'sizzle_hot':
          labAudio.playSizzle();
          if (sourceId === 'tsb-broth') appendWorkflowEvent('sizzleTSB');
          else if (sourceId === 'slant-agar') appendWorkflowEvent('sizzleSlant');
          else appendWorkflowEvent('sizzleMasterPlate');
          showFloatingAlert('danger', 'freeform.sizzleBacteriaKilled');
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
          showFloatingAlert('success', 'freeform.loopLoaded');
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
          showFloatingAlert('success', 'freeform.loopLoaded');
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
          showFloatingAlert('success', 'freeform.loopLoaded');
          break;
        default:
          break;
      }
    },
    [appendWorkflowEvent, showFloatingAlert]
  );

  const handleQuickBiohazardTap = useCallback(() => {
    if (equippedToolRef.current === 'swab' && !swabDisposedRef.current) {
      setSwabDisposed(true);
      setEquippedTool('loop');
      labAudio.playSoftPop();
      appendWorkflowEvent('disposedSwab');
      showFloatingAlert('success', 'workbench.swabDisposed');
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
      showFloatingAlert('info', 'freeform.plateDiscarded');
    }
  }, [appendWorkflowEvent, showFloatingAlert]);

  const getActiveFlameRect = (): DOMRect | undefined => {
    const desktopRect = flameZoneRef.current?.getBoundingClientRect();
    if (desktopRect && desktopRect.width > 0 && desktopRect.height > 0) {
      return desktopRect;
    }
    const mobileRect = mobileFlameRef.current?.getBoundingClientRect();
    if (mobileRect && mobileRect.width > 0 && mobileRect.height > 0) {
      return mobileRect;
    }
    return desktopRect ?? mobileRect;
  };

  const getActiveMobileSourceRect = (): DOMRect | undefined => {
    const mobileRect = mobileSourceRef.current?.getBoundingClientRect();
    if (mobileRect && mobileRect.width > 0 && mobileRect.height > 0) {
      return mobileRect;
    }
    return undefined;
  };

  const getActiveIncubatorRect = (): DOMRect | undefined => {
    const desktopRect = incubatorRef.current?.getBoundingClientRect();
    if (desktopRect && desktopRect.width > 0 && desktopRect.height > 0) {
      return desktopRect;
    }
    const mobileRect = mobileIncubatorRef.current?.getBoundingClientRect();
    if (mobileRect && mobileRect.width > 0 && mobileRect.height > 0) {
      return mobileRect;
    }
    return desktopRect ?? mobileRect;
  };

  // Hit-test both the visual lifted tool tip (y - 28) and the raw pointer (y) with +18px mobile padding
  const isLiftedTipInRect = (
    x: number,
    y: number,
    rect: DOMRect | null | undefined,
    padding = 18
  ): boolean => {
    if (!rect || rect.width <= 0 || rect.height <= 0) return false;
    return (
      isPointInRect(x, y - 28, rect, padding) ||
      isPointInRect(x, y, rect, padding)
    );
  };

  // Continuous 40ms thermal physics loop (press-and-hold flame OR dragged loop over desktop/mobile burner + natural cooling)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const drag = dragRef.current;
      const pos = dragPosRef.current;
      const flameRect = getActiveFlameRect();

      const isDraggingLoopInFlame =
        drag?.kind === 'loop' && isLiftedTipInRect(pos.x, pos.y, flameRect, 18);

      // Auto-ignite Bunsen burner when the dragged loop enters the burner zone
      if (isDraggingLoopInFlame && !burnerLitRef.current) {
        burnerLitRef.current = true;
        setBurnerLit(true);
        labAudio.playIgnition();
        labAudio.startFlameLoop();
        appendWorkflowEvent('ignitedBurner');
      }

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
            : { x: pos.x, y: pos.y - 28 };
          spawnParticles(sparkPt.x, sparkPt.y - 8, 'spark', 4);

          if (strokesRef.current.length > 0) {
            flamedAfterStreakingRef.current = true;
            appendWorkflowEvent('finalFlamedLoop');
            showFloatingAlert('success', 'freeform.finalLoopSterilized');
          } else {
            appendWorkflowEvent('flamedLoop');
            showFloatingAlert('warning', 'freeform.loopSterileHot');
          }
        }
      } else {
        flamedThisPassRef.current = false;
        if (prevTemp > SAFE_COOL_TEMP_C && nextTemp <= SAFE_COOL_TEMP_C) {
          labAudio.playSoftPop();
          appendWorkflowEvent('cooledLoop');
          showFloatingAlert('success', 'freeform.loopCoolReady');
        }
      }
    }, PHYSICS_TICK_MS);

    return () => window.clearInterval(timer);
  }, [appendWorkflowEvent, showFloatingAlert, spawnParticles]);

  // Evaluate interactions while dragging pointer across the bench
  const handlePointerMoveGlobal = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (
        activeDragPointerIdRef.current !== null &&
        e.pointerId !== activeDragPointerIdRef.current
      ) {
        return;
      }

      const x = e.clientX;
      const y = e.clientY;
      const tipX = x;
      const tipY = y - 28;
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
      const dishDropRect =
        dishDropZoneRef.current?.getBoundingClientRect() ?? workingRect;
      const dishCanvasRect = dishCanvasRef.current?.getBoundingClientRect();
      const flameRect = getActiveFlameRect();
      const mobileSourceRect = getActiveMobileSourceRect();
      const loopHolderRect = loopHolderRef.current?.getBoundingClientRect();
      const bioRect = biohazardRef.current?.getBoundingClientRect();
      const incRect = getActiveIncubatorRect();
      const tsbRect = tsbZoneRef.current?.getBoundingClientRect();
      const slantRect = slantZoneRef.current?.getBoundingClientRect();
      const masterEdgeRect = masterEdgeRef.current?.getBoundingClientRect();
      const masterColonyRect = masterColonyRef.current?.getBoundingClientRect();
      const now = Date.now();

      if (drag.kind === 'dish') {
        setHoverZone(
          isLiftedTipInRect(x, y, dishDropRect, 18) ? 'working-zone' : null
        );
        return;
      }

      if (drag.kind === 'active-plate') {
        if (isLiftedTipInRect(x, y, incRect, 18)) {
          setHoverZone('incubator');
        } else if (isLiftedTipInRect(x, y, bioRect, 18)) {
          setHoverZone('biohazard');
        } else {
          setHoverZone(null);
        }
        return;
      }

      if (drag.kind === 'master-lid') {
        setHoverZone(
          isLiftedTipInRect(x, y, workingRect, 18) ? 'working-zone' : null
        );
        return;
      }

      // Dragging uncapped TSB or Slant tube through Bunsen flame to sterilize neck
      if (drag.kind === 'tube') {
        if (isLiftedTipInRect(x, y, flameRect, 18)) {
          if (!burnerLitRef.current) {
            burnerLitRef.current = true;
            setBurnerLit(true);
            labAudio.playIgnition();
            labAudio.startFlameLoop();
            appendWorkflowEvent('ignitedBurner');
          }
          setHoverZone('bunsen-flame');
          if (now - lastTubeFlameTimeRef.current > 850) {
            lastTubeFlameTimeRef.current = now;
            labAudio.playSterileChime();
            spawnParticles(tipX, tipY - 8, 'spark', 4);

            const sampledAlready =
              drag.sourceId === 'tsb-broth'
                ? tsbSampledRef.current
                : slantSampledRef.current;

            if (!sampledAlready) {
              if (drag.sourceId === 'tsb-broth') setTsbNeckFlamedBefore(true);
              else setSlantNeckFlamedBefore(true);
              appendWorkflowEvent('flamedTubeNeckBefore', drag.sourceId);
              showFloatingAlert('success', 'freeform.tubeNeckFlamedBefore');
            } else {
              if (drag.sourceId === 'tsb-broth') setTsbNeckFlamedAfter(true);
              else setSlantNeckFlamedAfter(true);
              appendWorkflowEvent('flamedTubeNeckAfter', drag.sourceId);
              showFloatingAlert('success', 'freeform.tubeNeckFlamedAfter');
            }
          }
        } else {
          setHoverZone(null);
        }
        return;
      }

      if (drag.kind === 'swab') {
        if (isLiftedTipInRect(x, y, bioRect, 18)) {
          setHoverZone('biohazard');
        } else {
          setHoverZone(null);
        }
        return;
      }

      if (drag.kind === 'loop') {
        const overFlame = isLiftedTipInRect(x, y, flameRect, 18);
        const overMobileSource = isLiftedTipInRect(x, y, mobileSourceRect, 18);
        const overTsb = isLiftedTipInRect(x, y, tsbRect, 18);
        const overSlant = isLiftedTipInRect(x, y, slantRect, 18);
        const overMasterColony = isLiftedTipInRect(x, y, masterColonyRect, 18);
        const overMasterEdge = isLiftedTipInRect(x, y, masterEdgeRect, 18);
        const dishPt = placedMediumRef.current
          ? viewportToDishPoint(tipX, tipY, dishCanvasRect)
          : null;

        if (overFlame) {
          if (!burnerLitRef.current) {
            burnerLitRef.current = true;
            setBurnerLit(true);
            labAudio.playIgnition();
            labAudio.startFlameLoop();
            appendWorkflowEvent('ignitedBurner');
          }
          setHoverZone('bunsen-flame');
        } else if (overMobileSource) {
          const activeSrc = selectedSourceRef.current;
          setHoverZone(
            activeSrc === 'slant-agar'
              ? 'slant'
              : activeSrc === 'master-plate'
                ? 'master-colony'
                : 'tsb'
          );
        } else if (overTsb) {
          setHoverZone('tsb');
        } else if (overSlant) {
          setHoverZone('slant');
        } else if (overMasterColony) {
          setHoverZone('master-colony');
        } else if (overMasterEdge) {
          setHoverZone('master-edge');
        } else if (dishPt) {
          setHoverZone('working-zone');
        } else if (isLiftedTipInRect(x, y, loopHolderRect, 18)) {
          setHoverZone('loop-holder');
        } else {
          setHoverZone(null);
        }

        const temp = loopTempRef.current;
        const isTooHot = isLoopHazardousTemp(temp);

        // Helper for Sampling Collision (TSB / Slant / Master Plate)
        const handleSourceDipCollision = (
          src: 'tsb-broth' | 'slant-agar' | 'master-plate',
          autoOpenOnMobile: boolean
        ) => {
          if (src === 'tsb-broth') {
            if (!tsbUncappedRef.current) {
              if (autoOpenOnMobile) {
                tsbUncappedRef.current = true;
                setTsbUncapped(true);
                appendWorkflowEvent('uncappedTube', 'tsb-broth');
              } else {
                if (now - lastSourceTouchTimeRef.current > 850) {
                  lastSourceTouchTimeRef.current = now;
                  labAudio.playClick();
                  showFloatingAlert('warning', 'freeform.tubeCappedHint', true);
                }
                return;
              }
            }
          } else if (src === 'slant-agar') {
            if (!slantUncappedRef.current) {
              if (autoOpenOnMobile) {
                slantUncappedRef.current = true;
                setSlantUncapped(true);
                appendWorkflowEvent('uncappedTube', 'slant-agar');
              } else {
                if (now - lastSourceTouchTimeRef.current > 850) {
                  lastSourceTouchTimeRef.current = now;
                  labAudio.playClick();
                  showFloatingAlert('warning', 'freeform.tubeCappedHint', true);
                }
                return;
              }
            }
          } else if (src === 'master-plate') {
            if (!masterLidOpenRef.current) {
              if (autoOpenOnMobile) {
                masterLidOpenRef.current = true;
                setMasterLidOpen(true);
                appendWorkflowEvent('openedMasterLid');
              } else {
                if (now - lastSourceTouchTimeRef.current > 850) {
                  lastSourceTouchTimeRef.current = now;
                  labAudio.playClick();
                  showFloatingAlert('warning', 'freeform.masterLidClosedHint', true);
                }
                return;
              }
            }
          }

          if (isTooHot) {
            if (now - lastHazardTimeRef.current > 750) {
              lastHazardTimeRef.current = now;
              labAudio.playSizzle();
              spawnParticles(tipX, tipY - 8, 'steam', 6);
              appendWorkflowEvent(
                src === 'tsb-broth'
                  ? 'sizzleTSB'
                  : src === 'slant-agar'
                    ? 'sizzleSlant'
                    : 'sizzleMasterPlate'
              );
              showFloatingAlert('danger', 'freeform.sizzleBacteriaKilled', true);
            }
            return;
          }

          if (now - lastSourceTouchTimeRef.current > 650) {
            lastSourceTouchTimeRef.current = now;
            const wasSterile = loopSterileRef.current;
            if (!wasSterile) {
              appendWorkflowEvent('unsterileDip', src);
            }
            loopHasInoculumRef.current = true;
            loopSterileRef.current = false;
            if (src === 'tsb-broth') tsbSampledRef.current = true;
            if (src === 'slant-agar') slantSampledRef.current = true;
            setLoopHasInoculum(true);
            setLoopSterile(false);
            setInferredSource(src);
            if (src === 'tsb-broth') {
              labAudio.playLiquidDrop();
              appendWorkflowEvent('dippedTSB');
            } else if (src === 'slant-agar') {
              labAudio.playSoftPop();
              appendWorkflowEvent('pickedSlantGrowth');
            } else {
              labAudio.playSoftPop();
              appendWorkflowEvent('pickedColony');
            }

            if (!wasSterile) {
              if (shouldShowAlert) {
                labAudio.playClick();
                showFloatingAlert('warning', 'freeform.unsterileDipWarning');
              }
            } else {
              showFloatingAlert('success', 'freeform.loopLoaded');
            }
          }
        };

        // 0. Mobile Dock Source Tile Collision (auto-uncaps if needed for smooth 1-drag mobile flow)
        if (overMobileSource) {
          const activeSrc = selectedSourceRef.current;
          const dipTarget: 'tsb-broth' | 'slant-agar' | 'master-plate' =
            activeSrc === 'slant-agar'
              ? 'slant-agar'
              : activeSrc === 'master-plate'
                ? 'master-plate'
                : 'tsb-broth';
          handleSourceDipCollision(dipTarget, true);
        }

        // 1. Desktop TSB Broth Tube interaction
        if (overTsb) {
          handleSourceDipCollision('tsb-broth', false);
        }

        // 2. Desktop Slant Agar Tube interaction
        if (overSlant) {
          handleSourceDipCollision('slant-agar', false);
        }

        // 3. Desktop Master Plate Blank Edge instant cooling & Colony picking
        if (overMasterEdge) {
          if (!masterLidOpenRef.current) {
            if (now - lastSourceTouchTimeRef.current > 850) {
              lastSourceTouchTimeRef.current = now;
              labAudio.playClick();
              showFloatingAlert('warning', 'freeform.masterLidClosedHint', true);
            }
          } else {
            if (
              !overMasterColony &&
              temp > 50 &&
              now - lastEdgeCoolTimeRef.current > 450
            ) {
              lastEdgeCoolTimeRef.current = now;
              loopTempRef.current = AMBIENT_TEMP_C;
              setLoopTempC(AMBIENT_TEMP_C);
              spawnParticles(tipX, tipY - 8, 'steam', 3);
              labAudio.playSoftPop();
              appendWorkflowEvent('cooledOnEdge');
              showFloatingAlert('success', 'freeform.loopCoolReady');
            }

            if (overMasterColony) {
              handleSourceDipCollision('master-plate', false);
            }
          }
        }

        // 4. Collision 3 — Direct Continuous Streaking Over Center Agar Plate while dragging loop!
        if (dishPt && placedMediumRef.current) {
          if (!targetLidOpenRef.current) {
            if (now - lastSourceTouchTimeRef.current > 850) {
              lastSourceTouchTimeRef.current = now;
              labAudio.playClick();
              showFloatingAlert('warning', 'freeform.targetLidClosedAlert', true);
            }
          } else if (isTooHot) {
            if (now - lastHazardTimeRef.current > 700) {
              lastHazardTimeRef.current = now;
              setScorchMarks((prev) => [
                ...prev.slice(-16),
                {
                  id: `scorch-${now}`,
                  x: dishPt.x,
                  y: dishPt.y,
                  radius: 0.085,
                },
              ]);
              labAudio.playSizzle();
              spawnParticles(tipX, tipY - 8, 'steam', 6);
              appendWorkflowEvent('scorchedAgar');
              showFloatingAlert('danger', 'freeform.sizzleAgarMelted', true);
            }
          } else {
            const pt: StrokePoint = {
              x: dishPt.x,
              y: dishPt.y,
              t: performance.now(),
            };
            const prevPt =
              liveStrokePointsRef.current[liveStrokePointsRef.current.length - 1];
            if (!prevPt || Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y) >= 0.014) {
              liveStrokePointsRef.current.push(pt);
              setLiveDraggedPoints([...liveStrokePointsRef.current]);
            }
            setIsStreakingDish(true);
          }
        } else if (liveStrokePointsRef.current.length >= 2) {
          // Loop moved off agar surface (e.g. back to Bunsen burner) — commit finished quadrant stroke cleanly
          commitStroke(liveStrokePointsRef.current, 'loop');
          liveStrokePointsRef.current = [];
          setLiveDraggedPoints([]);
          setIsStreakingDish(false);
        } else if (liveStrokePointsRef.current.length > 0) {
          liveStrokePointsRef.current = [];
          setLiveDraggedPoints([]);
          setIsStreakingDish(false);
        }
      }
    },
    [appendWorkflowEvent, commitStroke, showFloatingAlert, spawnParticles]
  );

  const handleOpenIncubator = useCallback(() => {
    if (!placedMediumRef.current) {
      labAudio.playClick();
      showFloatingAlert('warning', 'freeform.incubatorNeedPlate', true);
      return;
    }
    if (strokesRef.current.length === 0) {
      labAudio.playClick();
      showFloatingAlert('warning', 'freeform.incubatorNeedStreaks', true);
      return;
    }

    labAudio.stopFlameLoop();
    setBurnerLit(false);
    labAudio.playGlassClink();

    if (!plateInvertedRef.current) {
      appendWorkflowEvent('incubatedUpright');
      showFloatingAlert('warning', 'freeform.incubateUprightHint');
    }
    appendWorkflowEvent('incubatedPlate');
    setEvaluation(null);
    setIncubatorOpen(true);
  }, [appendWorkflowEvent, showFloatingAlert]);

  const handlePointerUpGlobal = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (
        activeDragPointerIdRef.current !== null &&
        e.pointerId !== activeDragPointerIdRef.current
      ) {
        return;
      }

      const x = e.clientX;
      const y = e.clientY;
      const moved = dragMovedRef.current;

      const workingRect = workingZoneRef.current?.getBoundingClientRect();
      const dishDropRect =
        dishDropZoneRef.current?.getBoundingClientRect() ?? workingRect;
      const loopHolderRect = loopHolderRef.current?.getBoundingClientRect();
      const bioRect = biohazardRef.current?.getBoundingClientRect();
      const incRect = getActiveIncubatorRect();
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
          showFloatingAlert('info', 'freeform.dropDishHere');
        } else if (isLiftedTipInRect(x, y, dishDropRect, 18)) {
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
          showFloatingAlert('success', 'freeform.platePlaced', {
            medium: spec.code,
          });
        }
      } else if (drag.kind === 'swab') {
        if (!moved) {
          setInspectedItem((cur) =>
            cur === 'clinical-swab' ? null : 'clinical-swab'
          );
        } else if (
          isLiftedTipInRect(x, y, bioRect, 18) &&
          !swabDisposedRef.current
        ) {
          setSwabDisposed(true);
          labAudio.playSoftPop();
          appendWorkflowEvent('disposedSwab');
          showFloatingAlert('success', 'workbench.swabDisposed');
        }
      } else if (drag.kind === 'master-lid') {
        if (!moved) {
          handleToggleMasterLid();
        } else if (!isLiftedTipInRect(x, y, masterRect, 20)) {
          // Dropped master plate lid onto bench table face-down!
          setMasterLidOpen(true);
          setMasterLidContaminated(true);
          labAudio.playSizzle();
          appendWorkflowEvent('masterLidOnBench');
          showFloatingAlert('danger', 'freeform.masterLidBenchError');
        }
      } else if (drag.kind === 'loop') {
        setEquippedTool('loop');
        // Parking freshly flame-sterilized loop back in its holder after streaking
        if (
          flamedAfterStreakingRef.current &&
          (isLiftedTipInRect(x, y, loopHolderRect, 28) || !moved)
        ) {
          setLoopParkedSterile(true);
          appendWorkflowEvent('loopParkedSterile');
          labAudio.playSoftPop();
          showFloatingAlert('success', 'freeform.loopParkedSterile');
        } else if (!moved) {
          labAudio.playClick();
        }
      } else if (drag.kind === 'active-plate') {
        if (moved && isLiftedTipInRect(x, y, bioRect, 18)) {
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
          showFloatingAlert('info', 'freeform.plateDiscarded');
        } else if (!moved || isLiftedTipInRect(x, y, incRect, 18)) {
          handleOpenIncubator();
        }
      }

      dragRef.current = null;
      activeDragPointerIdRef.current = null;
      dragOriginRef.current = null;
      dragMovedRef.current = false;
      setActiveDrag(null);
      setHoverZone(null);
    },
    [appendWorkflowEvent, commitStroke, handleOpenIncubator, showFloatingAlert]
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
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events or unmounted targets may not support capture
    }
    activeDragPointerIdRef.current = e.pointerId;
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
        'compendial.organismSwitchedAlert',
        {
          name: org.shortName,
          temp: org.incubation.tempLabel,
          medium: getMediumSpec(org.expectedMedium).code,
        },
        true
      );
    },
    [showFloatingAlert]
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
        'freeform.protocolSwitchedAlert',
        {
          medium: getMediumSpec(mediumId).code,
          organism: org.shortName,
        },
        true
      );
    },
    [appendWorkflowEvent, showFloatingAlert]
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
    if (placedMedium) markStepDone?.('select-medium');
    if (burnerLit || loopSterile || workflowLog.some((e) => e.type === 'flamedLoop')) {
      markStepDone?.('ignite-and-flame');
    }
    if (
      loopHasInoculum ||
      workflowLog.some((e) =>
        e.type === 'dippedTSB' || e.type === 'pickedSlantGrowth' || e.type === 'pickedColony' || e.type === 'swabbedQ1'
      )
    ) {
      markStepDone?.('aseptic-pickup');
    }
    if (new Set(strokes.map((s) => s.quadrant)).size >= 4) {
      markStepDone?.('streak-q1-q4');
    }
    if (evaluation) {
      markStepDone?.('incubate-inverted');
    }
  }, [
    checklistSummary,
    syncFromWorkbench,
    placedMedium,
    burnerLit,
    loopSterile,
    loopHasInoculum,
    workflowLog,
    strokes,
    evaluation,
    markStepDone,
  ]);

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
  const selectedSourceRef = useRef<InoculumSourceId>(selectedSource);
  useEffect(() => {
    selectedSourceRef.current = selectedSource;
  }, [selectedSource]);

  useEffect(() => {
    setSelectedSource(mission.expectedSource ?? 'tsb-broth');
  }, [mission.id, mission.expectedSource]);

  // Next logical drop-target visual cue along the tactile workflow
  const nextTargetCue: 'burner' | 'source' | 'plate' | 'incubator' | null =
    !placedMedium
      ? null
      : completedQuads.size >= 4
        ? 'incubator'
        : loopHasInoculum
          ? 'plate'
          : loopSterile
            ? 'source'
            : strokes.length === 0
              ? 'burner'
              : null;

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
      style={{ touchAction: 'none' }}
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none touch-none"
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
      <main className="flex-1 min-h-0 overflow-hidden touch-none select-none relative flex flex-col px-2 sm:px-5 pt-1.5 sm:pt-2 pb-0 lg:pb-18">
        {/* COMPACT UNIFIED WORKFLOW SWITCHER (General Isolation ↔ Differential ID; media dishes appear in one clean bench row below) */}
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
            {t(alert.key, alert.vars)}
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
        <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center lg:items-stretch justify-center lg:justify-between gap-2 sm:gap-5">
          {/* START FLANK (Desktop lg+ only — mobile uses compact MobileMicroDock) */}
          <div className="hidden lg:block lg:self-center w-auto shrink-0 order-1">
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
              <div className="flex flex-col items-center justify-center text-center gap-3.5 px-3 touch-none select-none">
                {/* Clean Studio Dish Drop Circle */}
                <div className="relative flex flex-col items-center">
                  <div
                    ref={dishDropZoneRef}
                    data-testid="dish-drop-zone"
                    className={`w-36 h-36 sm:w-52 sm:h-52 rounded-full border-2 border-dashed shadow-inner flex flex-col items-center justify-center p-4 transition-all ${
                      activeDrag?.kind === 'dish'
                        ? hoverZone === 'working-zone'
                          ? 'border-emerald-500 bg-emerald-50/90 ring-4 ring-emerald-300/75 scale-105'
                          : 'border-sky-500 bg-sky-50/85 ring-4 ring-sky-300/60 animate-pulse'
                        : 'border-slate-300 bg-white/80'
                    }`}
                  >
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

                {/* Single Clean 6-Agar Draggable Picker Row (Unified Pointer Events) */}
                <div
                  data-testid="studio-agar-picker"
                  className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap max-w-2xl touch-none select-none"
                >
                  {MEDIA_CATALOG.map((media) => {
                    const isRecommended =
                      !isExam && media.id === activeProtocolMedium;
                    const isDraggingThis =
                      activeDrag?.kind === 'dish' &&
                      activeDrag.mediumId === media.id;
                    return (
                      <button
                        key={media.id}
                        type="button"
                        data-testid={`dish-${media.id}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          startDrag({ kind: 'dish', mediumId: media.id }, e);
                        }}
                        style={{ touchAction: 'none' }}
                        className={`tactile-btn px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl flex items-center gap-1.5 sm:gap-2 shadow-xs cursor-grab active:cursor-grabbing touch-none select-none transition-all ${
                          isDraggingThis
                            ? 'opacity-40 scale-95 border-sky-500 bg-sky-50'
                            : isRecommended
                              ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-200'
                              : 'bg-white hover:bg-sky-50 border-slate-200 hover:border-sky-400'
                        }`}
                      >
                        <span
                          className="w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 border-slate-300 shadow-inner shrink-0 pointer-events-none"
                          style={{ backgroundColor: media.agarColor }}
                        />
                        <span className="font-lab-mono text-[11px] sm:text-xs font-extrabold text-slate-800 pointer-events-none">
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
                    style={{ touchAction: 'none' }}
                    className="inline-flex px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] sm:text-[11px] font-extrabold items-center gap-1 cursor-grab active:cursor-grabbing touch-none select-none"
                  >
                    <GripHorizontal className="w-3 h-3" aria-hidden="true" />
                    <span>{t('freeform.dragPlateToIncubate')}</span>
                  </button>
                </div>

                {/* Center Petri Dish Stage — Explicit non-collapsing square dimensions + inline pixel fallbacks */}
                <div
                  ref={dishFocusWrapperRef}
                  {...dishGesture.bind()}
                  onDoubleClick={dishGesture.resetTransform}
                  className={`relative flex-1 min-h-[268px] w-full flex flex-col items-center justify-center gap-1 px-3 overflow-visible touch-none select-none transition-transform duration-300 ${
                    isStreakingDish ? 'scale-[1.02]' : 'scale-100'
                  }`}
                >
                  <div className="flex-1 min-h-[260px] w-full studio-square-fit flex items-center justify-center">
                    <motion.div
                      data-testid="petri-dish-stage"
                      onPointerDown={(e) => {
                        // Allow grabbing the dish directly by its outer polystyrene rim (or once all 4 quadrants are streaked and clicked outside inner agar)
                        const rect = dishCanvasRef.current?.getBoundingClientRect();
                        const pt = viewportToDishPoint(e.clientX, e.clientY, rect);
                        if (!pt && targetLidOpen && strokes.length > 0) {
                          e.stopPropagation();
                          startDrag({ kind: 'active-plate' }, e);
                        }
                      }}
                      style={{
                        scale: dishGesture.style.scale,
                        width: 'min(360px, 82vw, 50dvh)',
                        height: 'min(360px, 82vw, 50dvh)',
                        minWidth: '260px',
                        minHeight: '260px',
                        touchAction: 'none',
                        backfaceVisibility: 'visible',
                        WebkitBackfaceVisibility: 'visible',
                      }}
                      className={`studio-square-fit-inner shrink-0 aspect-square relative flex items-center justify-center select-none touch-none rounded-full transition-shadow ${
                        activeDrag?.kind === 'active-plate'
                          ? 'opacity-45'
                          : nextTargetCue === 'plate'
                            ? 'ring-4 ring-sky-300/60'
                            : ''
                      }`}
                    >
                      <div
                        data-testid="petri-flip-frame"
                        style={{
                          width: '100%',
                          height: '100%',
                          transform: plateInverted ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
                          backfaceVisibility: 'visible',
                          WebkitBackfaceVisibility: 'visible',
                        }}
                        className="relative w-full h-full flex items-center justify-center"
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
                                'freeform.targetLidClosedAlert'
                              );
                            } else if (drawPermission.reason === 'swab_disposed') {
                              showFloatingAlert(
                                'warning',
                                'workbench.swabDisposed'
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
                              'freeform.sizzleAgarMelted'
                            );
                          }}
                          className="w-full h-full drop-shadow-xl"
                        />

                        {/* Glossy Polystyrene Lid Overlay when closed — directly draggable to Incubator via Mouse or Touch */}
                        {!targetLidOpen && (
                          <div
                            data-testid="target-lid-overlay"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              startDrag({ kind: 'active-plate' }, e);
                            }}
                            style={{ touchAction: 'none' }}
                            className="pointer-events-auto cursor-grab active:cursor-grabbing touch-none select-none absolute inset-[4%] rounded-full border-4 border-sky-200/80 bg-gradient-to-tr from-white/35 via-sky-50/20 to-white/55 shadow-inner flex items-center justify-center"
                          >
                            <span
                              className={`pointer-events-none px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-extrabold shadow-sm ${
                                plateInverted ? 'rotate-180' : ''
                              }`}
                            >
                              {plateInverted
                                ? t('freeform.plateInvertedBadge')
                                : t('freeform.targetLidClosed')}
                            </span>
                          </div>
                        )}
                      </div>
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
            className="hidden lg:flex lg:self-center w-[204px] shrink-0 order-3 flex-col gap-3"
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
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore synthetic events
                  }
                  handleStartHoldFlame(e.clientX, e.clientY);
                }}
                onPointerUp={handleEndHoldFlame}
                onPointerLeave={handleEndHoldFlame}
                onPointerCancel={handleEndHoldFlame}
                className={`relative w-full h-30 flex flex-col items-center justify-end pb-1.5 rounded-xl border transition-colors cursor-pointer touch-none select-none ${
                  isHoldingFlame || hoverZone === 'bunsen-flame'
                    ? 'bg-amber-50/90 border-amber-400 ring-2 ring-amber-300'
                    : nextTargetCue === 'burner'
                      ? 'bg-amber-50/50 border-amber-300 ring-2 ring-amber-300/80 animate-pulse'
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
                : nextTargetCue === 'incubator'
                  ? 'bg-emerald-500 hover:bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-300/80 animate-pulse'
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
        onStartDragLoop={(e) => startDrag({ kind: 'loop' }, e)}
        isDraggingLoop={activeDrag?.kind === 'loop'}
        sourceButtonRef={mobileSourceRef}
        flameButtonRef={mobileFlameRef}
        incubatorButtonRef={mobileIncubatorRef}
        sourceDropHover={
          hoverZone === 'tsb' ||
          hoverZone === 'slant' ||
          hoverZone === 'master-colony' ||
          hoverZone === 'master-edge'
        }
        flameDropHover={hoverZone === 'bunsen-flame'}
        incubatorDropHover={hoverZone === 'incubator'}
        nextTargetCue={nextTargetCue}
      />

      {/* FIXED POINTER-EVENTS-NONE OVERLAY (z-50): REALISTIC FLOATING DRAGGED SVGs (-28px Y-offset) + STEAM/SPARKS */}
      <div
        data-testid="floating-drag-overlay"
        className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
      >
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

        {/* Dragged Full-Length SVG Inoculating Loop (-28px Y-offset so thumb never hides wire ring) */}
        {activeDrag?.kind === 'loop' && (
          <div
            data-testid="floating-drag-loop"
            style={{
              transform: `translate3d(${dragPos.x}px, ${dragPos.y - 28}px, 0)`,
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            {/* Wire ring tip (cx=104, cy=18 inside viewBox 120x36) anchored cleanly at (0,0) = (dragPos.x, dragPos.y - 28) */}
            <div className="relative -translate-x-[126px] -translate-y-[21px] rotate-[24deg] origin-[126px_21px] drop-shadow-lg">
              <InoculatingLoopGraphic
                tempC={loopTempC}
                thermalState={thermalState}
                hasInoculum={loopHasInoculum}
                className="w-[144px] h-[42px]"
              />
            </div>
            <div
              dir="ltr"
              className={`-translate-y-14 -translate-x-1/2 whitespace-nowrap inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg font-lab-mono text-[11px] font-extrabold shadow-lg border border-white/40 ${
                thermalState === 'red-hot'
                  ? 'bg-rose-600 text-white'
                  : thermalState === 'cooling'
                    ? 'bg-amber-400 text-slate-950'
                    : loopHasInoculum
                      ? 'bg-emerald-600 text-white'
                      : loopSterile
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-900 text-white'
              }`}
            >
              <span>{loopTempC}°C</span>
              {thermalState === 'red-hot' && (
                <span>· {t('freeform.sterileBadgeShort')}</span>
              )}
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

        {/* Dragged Shelf Media Petri Dish SVG (-28px Y-offset under finger) */}
        {activeDrag?.kind === 'dish' && (() => {
          const spec = getMediumSpec(activeDrag.mediumId);
          return (
            <div
              data-testid="floating-drag-dish"
              style={{
                transform: `translate3d(${dragPos.x}px, ${dragPos.y - 28}px, 0)`,
              }}
              className="absolute top-0 left-0 will-change-transform"
            >
              <svg
                viewBox="0 0 100 100"
                className="w-24 h-24 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="drag-dish-agar" cx="38%" cy="35%" r="65%">
                    <stop offset="0%" stopColor={spec.agarHighlight} />
                    <stop offset="68%" stopColor={spec.agarColor} />
                    <stop offset="100%" stopColor={spec.agarRimColor} />
                  </radialGradient>
                </defs>
                <circle cx="50" cy="54" r="44" fill="rgba(15, 23, 42, 0.18)" />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="#F8FAFC"
                  stroke={hoverZone === 'working-zone' ? '#10B981' : '#38BDF8'}
                  strokeWidth="3.5"
                />
                <circle cx="50" cy="50" r="38.5" fill="url(#drag-dish-agar)" stroke="#94A3B8" strokeWidth="1.2" />
                <path
                  d="M 24 34 A 30 30 0 0 1 48 18"
                  fill="none"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <text
                  x="50"
                  y="54"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="900"
                  fill="#0F172A"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {spec.code}
                </text>
              </svg>
            </div>
          );
        })()}

        {/* Dragged Streaked Active Petri Dish SVG -> Incubator (-28px Y-offset) */}
        {activeDrag?.kind === 'active-plate' && placedSpec && (
          <div
            data-testid="floating-drag-active-plate"
            style={{
              transform: `translate3d(${dragPos.x}px, ${dragPos.y - 28}px, 0)`,
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            <svg
              viewBox="0 0 100 100"
              className="w-24 h-24 -translate-x-1/2 -translate-y-1/2 drop-shadow-2xl"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="drag-active-agar" cx="38%" cy="35%" r="65%">
                  <stop offset="0%" stopColor={placedSpec.agarHighlight} />
                  <stop offset="68%" stopColor={placedSpec.agarColor} />
                  <stop offset="100%" stopColor={placedSpec.agarRimColor} />
                </radialGradient>
              </defs>
              <circle cx="50" cy="54" r="44" fill="rgba(15, 23, 42, 0.22)" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="#F8FAFC"
                stroke={plateInverted ? '#F59E0B' : '#10B981'}
                strokeWidth="4"
              />
              <circle cx="50" cy="50" r="38.5" fill="url(#drag-active-agar)" stroke="#94A3B8" strokeWidth="1.2" />
              {/* Miniature streak tracks preview */}
              <path
                d="M28 36 Q38 28 46 34 T44 46 M54 30 Q68 34 70 46"
                fill="none"
                stroke="rgba(255,255,255,0.6)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <text
                x="50"
                y="50"
                textAnchor="middle"
                fontSize="12"
                fontWeight="900"
                fill="#0F172A"
                fontFamily="JetBrains Mono, monospace"
              >
                {placedSpec.code}
              </text>
              <text
                x="50"
                y="65"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="800"
                fill="#334155"
              >
                {plateInverted
                  ? t('incubator.plateInvertedBadge')
                  : t('incubator.plateUprightBadge')}
              </text>
            </svg>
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

      <DomGhostDragCue
        active={!isExam && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        idleDelayMs={6000}
        forceShowTrigger={triggerCount}
        testId="freeform-ghost-cue"
      />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { toLabRunMode, type LabMode } from '../../types/labDiagnostics';
import { LabModeToggle } from '../common/LabModeToggle';
import { GhostDragCue } from '../common/GhostDragCue';
import { LabInstructionBanner } from '../common/LabInstructionBanner';
import { renderChemBidi } from '../common/ChemText';
import { LtrToken } from '../common/TrainingCoachKit';
import { useContinuousPour } from '../../hooks/useContinuousPour';
import { useTactileMixShake } from '../../hooks/useTactileMixShake';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { ChemPostLabAutopsy, type AutopsyComparisonCard } from '../chem/ChemPrimitives';
import { getSvgPoint } from '../chem/chemEngine';
import { computeLinearRegression } from '../chem/spectroEngine';
import { BeerLambertChartSVG, UvVisSpectrometerSVG } from '../chem/SpectroPrimitives';
import {
  BradfordColorScaleSVG,
  BradfordCuvetteSVG,
  BradfordMicropipetteSVG,
  BradfordRealityBridgeCard,
  BradfordSpectrumOverlaySVG,
  BradfordStandardBottleSVG,
  BradfordTimerPadSVG,
  BradfordTipBoxSVG,
  BradfordWasteBinSVG,
  CoomassieBottleSVG,
} from '../chem/BradfordPrimitives';
import {
  BRADFORD_DILUTION_FACTOR,
  BRADFORD_INCUBATION_FULL_SEC,
  BRADFORD_LAMBDA_PEAK_NM,
  BRADFORD_LAMBDA_TOLERANCE_NM,
  BRADFORD_LINEAR_MAX_A,
  BRADFORD_QC_MIN_R_SQUARED,
  BRADFORD_QC_TOLERANCE_PCT,
  BRADFORD_RAW_REAGENT_BLANK_A,
  BRADFORD_STANDARDS,
  buildBradfordErrorItem,
  computeBradfordChamberReading,
  computeBradfordScene1Cue,
  computeBradfordScene2Cue,
  computeBradfordScene3Cue,
  computeBradfordTrueAbsorbance595,
  createInitialBradfordState,
  evaluateBradfordLab,
  formatBradfordClock,
  type BradfordBottleId,
  type BradfordLabState,
  type BradfordMistakeCode,
  type BradfordScene1Anchors,
  type BradfordScene2Anchors,
  type BradfordScene3Anchors,
  type BradfordSceneId,
  type BradfordTubeId,
} from '../chem/bradfordEngine';
import { labAudio } from '../../utils/audio';

export interface BradfordProteinLabProps {
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
  muted?: boolean;
  onToggleMute?: () => void;
}

const STD_IDS = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'] as const;

const SCENES: readonly { id: BradfordSceneId; ar: string; en: string }[] = [
  { id: 'scene1', ar: '1. التحضير', en: '1. Prep' },
  { id: 'scene2', ar: '2. المنحنى', en: '2. Curve' },
  { id: 'scene3', ar: '3. المجهول', en: '3. Unknowns' },
  { id: 'scene4', ar: '4. التقرير', en: '4. Report' },
];

/* -------------------------------------------------------------------------- */
/* Single-Source-of-Truth SVG Anchors (Matched for 390×844 portrait)          */
/* -------------------------------------------------------------------------- */

const S1_VIEWBOX = '0 0 400 454';
const S1_ANCHORS: BradfordScene1Anchors = {
  tipBox: { x: 58, y: 60 },
  pipette: { x: 152, y: 66 },
  wasteBin: { x: 242, y: 60 },
  reagentBottle: { x: 338, y: 60 },
  timerPad: { x: 200, y: 404 },
  bottles: {
    S0: { x: 40, y: 174 },
    S1: { x: 104, y: 174 },
    S2: { x: 168, y: 174 },
    S3: { x: 232, y: 174 },
    S4: { x: 296, y: 174 },
    S5: { x: 360, y: 174 },
  },
  tubes: {
    S0: { x: 40, y: 288 },
    S1: { x: 104, y: 288 },
    S2: { x: 168, y: 288 },
    S3: { x: 232, y: 288 },
    S4: { x: 296, y: 288 },
    S5: { x: 360, y: 288 },
  },
};

const S2_VIEWBOX = '0 0 400 450';
const S2_SPEC_POS = { x: 44, y: 4, scale: 1.08 };
const S2_ANCHORS: BradfordScene2Anchors = {
  spectrometerChamber: { x: S2_SPEC_POS.x + 127 * S2_SPEC_POS.scale, y: S2_SPEC_POS.y + 88 * S2_SPEC_POS.scale },
  spectrometerLid: { x: S2_SPEC_POS.x + 127 * S2_SPEC_POS.scale, y: S2_SPEC_POS.y + 34 * S2_SPEC_POS.scale },
  spectrometerZero: { x: S2_SPEC_POS.x + 236 * S2_SPEC_POS.scale, y: S2_SPEC_POS.y + 145 * S2_SPEC_POS.scale },
  spectrometerDial: { x: S2_SPEC_POS.x + 88 * S2_SPEC_POS.scale, y: S2_SPEC_POS.y + 168 * S2_SPEC_POS.scale },
  tubes: {
    S0: { x: 40, y: 248 },
    S1: { x: 104, y: 248 },
    S2: { x: 168, y: 248 },
    S3: { x: 232, y: 248 },
    S4: { x: 296, y: 248 },
    S5: { x: 360, y: 248 },
  },
};
const S2_TRAPS: Record<'WATER' | 'TRAP_NARROW' | 'TRAP_STAINED', { x: number; y: number }> = {
  WATER: { x: 86, y: 372 },
  TRAP_NARROW: { x: 200, y: 372 },
  TRAP_STAINED: { x: 314, y: 372 },
};

const S3_VIEWBOX = '0 0 400 456';
const S3_SPEC_POS = { x: 64, y: 2, scale: 0.94 };
const S3_ANCHORS: BradfordScene3Anchors = {
  tipBox: { x: 48, y: 222 },
  pipette: { x: 118, y: 224 },
  wasteBin: { x: 180, y: 222 },
  reagentBottle: { x: 246, y: 222 },
  timerPad: { x: 338, y: 228 },
  bottles: {
    UNK_A: { x: 46, y: 356 },
    UNK_B: { x: 114, y: 356 },
    PBS: { x: 182, y: 356 },
  },
  tubes: {
    UNK_A: { x: 252, y: 368 },
    UNK_B: { x: 312, y: 368 },
    DIL_B: { x: 368, y: 368 },
  },
  chamber: {
    x: S3_SPEC_POS.x + 127 * S3_SPEC_POS.scale,
    y: S3_SPEC_POS.y + 88 * S3_SPEC_POS.scale,
  },
  lid: {
    x: S3_SPEC_POS.x + 127 * S3_SPEC_POS.scale,
    y: S3_SPEC_POS.y + 34 * S3_SPEC_POS.scale,
  },
};

type DragKind =
  | { type: 'pipette'; x: number; y: number }
  | { type: 'coomassie'; x: number; y: number }
  | { type: 'cuvette'; id: BradfordTubeId; x: number; y: number };

export const BradfordProteinLab: React.FC<BradfordProteinLabProps> = ({
  onExit,
  onCompleted,
  muted = false,
  onToggleMute,
}) => {
  const { lang: language } = useI18n();
  const isAr = language === 'ar';
  const diag = useLabDiagnosticsOptional();

  const initialMode: LabMode = diag?.mode === 'realistic' ? 'exam' : 'training';
  const [state, setState] = useState<BradfordLabState>(() =>
    createInitialBradfordState(initialMode)
  );
  const [drag, setDrag] = useState<DragKind | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [showLabPad, setShowLabPad] = useState(false);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [showFormulaHint, setShowFormulaHint] = useState(false);
  const [cueForceTrigger, setCueForceTrigger] = useState(0);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const playSound = useCallback(
    (kind: 'click' | 'pop' | 'pour' | 'success' | 'warn') => {
      if (muted) return;
      if (kind === 'success') labAudio.playSuccess?.();
      else if (kind === 'warn') labAudio.playError?.();
      else if (kind === 'pour') labAudio.playClick?.();
      else labAudio.playClick?.();
    },
    [muted]
  );

  // Cleanup rAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Accelerated 5:00 min incubation timer (runs smoothly via rAF; ~30x real speed -> 10 s real = 5:00 min)
  useEffect(() => {
    if (!state.timerRunning) {
      lastTickRef.current = null;
      return;
    }
    const tick = (now: number) => {
      if (lastTickRef.current === null) lastTickRef.current = now;
      const dtRealSec = Math.min(0.1, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;
      const dtSim = dtRealSec * 30;

      setState((prev) => {
        if (!prev.timerRunning) return prev;
        if (prev.scene === 'scene1') {
          const nextElapsed = Math.min(BRADFORD_INCUBATION_FULL_SEC, prev.scene1ElapsedSec + dtSim);
          const tubes = { ...prev.tubes };
          for (const id of STD_IDS) {
            if (tubes[id].coomassieMl >= 1.2) {
              tubes[id] = { ...tubes[id], incubationSec: nextElapsed };
            }
          }
          const finished = nextElapsed >= BRADFORD_INCUBATION_FULL_SEC;
          if (finished) playSound('success');
          return {
            ...prev,
            scene1ElapsedSec: nextElapsed,
            tubes,
            timerRunning: !finished,
          };
        }
        if (prev.scene === 'scene3') {
          const nextElapsed = Math.min(
            BRADFORD_INCUBATION_FULL_SEC,
            prev.scene3DilBElapsedSec + dtSim
          );
          const finished = nextElapsed >= BRADFORD_INCUBATION_FULL_SEC;
          if (finished) playSound('success');
          return {
            ...prev,
            scene3DilBElapsedSec: nextElapsed,
            tubes: {
              ...prev.tubes,
              DIL_B: { ...prev.tubes.DIL_B, incubationSec: nextElapsed },
            },
            timerRunning: !finished,
          };
        }
        return { ...prev, timerRunning: false };
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTickRef.current = null;
    };
  }, [state.timerRunning, state.scene, playSound]);

  // Append unique error code quantitatively
  const appendError = useCallback(
    (
      prev: BradfordLabState,
      code: BradfordMistakeCode,
      extra?: { impactA?: number; impactPct?: number; idSuffix?: string }
    ) => {
      if (prev.errorsLog.some((e) => e.code === code && (!extra?.idSuffix || e.id.endsWith(extra.idSuffix)))) {
        return prev.errorsLog;
      }
      return [...prev.errorsLog, buildBradfordErrorItem(code, extra)];
    },
    []
  );

  // Reusable continuous hold-to-pour hook for Coomassie G-250 (1.50 mL target)
  const pourHook = useContinuousPour<BradfordTubeId>({
    mode: state.mode,
    ratePerSec: 1.05,
    targetMl: 1.5,
    maxCapacityMl: 2.35,
    clampInTraining: true,
    getCurrentMl: (tubeId) => stateRef.current.tubes[tubeId]?.coomassieMl ?? 0,
    onPourStep: (tubeId, nextMl) => {
      setState((prev) => ({
        ...prev,
        tubes: {
          ...prev.tubes,
          [tubeId]: {
            ...prev.tubes[tubeId],
            coomassieMl: nextMl,
            incubationSec:
              tubeId === 'DIL_B'
                ? prev.scene3DilBElapsedSec
                : prev.scene === 'scene3'
                  ? 300
                  : prev.tubes[tubeId].incubationSec,
          },
        },
      }));
    },
  });

  // Reusable real-gesture back-and-forth mixing hook (zero tap-to-shake!)
  const mixHook = useTactileMixShake<BradfordTubeId>({
    axis: 'horizontal',
    minStartTravel: 20,
    strokeDistance: 26,
    requiredStrokes: 4,
    foamSpeedThreshold: 520,
    minFoamBiasA: 0.045,
    maxFoamBiasA: 0.085,
    onFoamArtifact: (targetId, foamBiasA) => {
      setState((prev) => ({
        ...prev,
        errorsLog: appendError(prev, 'MIXING_FOAM_BUBBLES', {
          impactA: foamBiasA,
          idSuffix: targetId,
        }),
      }));
      if (stateRef.current.mode === 'training') {
        playSound('warn');
        setFeedback({
          tone: 'warn',
          text: isAr
            ? 'امزج بلطف لتفادي الفقاعات الرغوية (+A₅₉₅).'
            : 'Mix gently to avoid protein foam bubbles (+A₅₉₅).',
        });
      }
    },
    onProgress: (targetId, snap, justCompleted) => {
      if (justCompleted) playSound('success');
      else playSound('pop');
      setState((prev) => {
        const t = prev.tubes[targetId];
        if (!t) return prev;
        return {
          ...prev,
          tubes: {
            ...prev.tubes,
            [targetId]: {
              ...t,
              mixProgress: snap.mixProgress,
              mixed: t.mixed || snap.mixProgress >= 1,
              hasFoamArtifact: t.hasFoamArtifact || snap.hasFoam,
              foamBiasA: Math.max(t.foamBiasA ?? 0, snap.foamBiasA),
            },
          },
        };
      });
    },
  });

  // Sync mode switcher cleanly
  const handleModeChange = useCallback(
    (nextMode: LabMode) => {
      pourHook.stopPour();
      mixHook.resetMix();
      diag?.setMode?.(toLabRunMode(nextMode));
      setState(createInitialBradfordState(nextMode));
      setFeedback(null);
      setDrag(null);
    },
    [diag, mixHook, pourHook]
  );

  const handleReset = useCallback(() => {
    pourHook.stopPour();
    mixHook.resetMix();
    setState(createInitialBradfordState(state.mode));
    setFeedback(null);
    setDrag(null);
    playSound('click');
  }, [mixHook, pourHook, state.mode, playSound]);

  // Compute live spectrometer chamber reading
  const chamberTube = state.chamberTubeId ? state.tubes[state.chamberTubeId] : null;
  const chamberReading = useMemo(
    () =>
      computeBradfordChamberReading(
        chamberTube,
        state.wavelengthNm,
        state.lidOpen,
        state.zeroMode,
        state.zeroBaselineA
      ),
    [chamberTube, state.wavelengthNm, state.lidOpen, state.zeroMode, state.zeroBaselineA]
  );

  // Live linear regression on recorded standards
  const liveRegression = useMemo(() => {
    const pts = STD_IDS.map((id) => state.tubes[id])
      .filter((t) => t.isRead && t.recordedA !== null)
      .map((t) => ({ x: t.nominalConcMgMl, y: t.recordedA as number }));
    return computeLinearRegression(pts);
  }, [state.tubes]);

  // Record current chamber reading whenever user closes lid onto a cuvette
  const recordReadingForTube = useCallback(
    (prev: BradfordLabState, tubeId: BradfordTubeId): BradfordLabState => {
      const tube = prev.tubes[tubeId];
      if (!tube || tube.kind === 'water-ref' || tube.coomassieMl < 1.2) return prev;
      const reading = computeBradfordChamberReading(
        tube,
        prev.wavelengthNm,
        false, // lid just closed cleanly
        prev.zeroMode,
        prev.zeroBaselineA
      );
      let nextErrors = prev.errorsLog;
      for (const art of reading.artifacts) {
        if (art !== 'OPEN_LID_STRAY_LIGHT') {
          nextErrors = appendError({ ...prev, errorsLog: nextErrors }, art, { idSuffix: tubeId });
        }
      }
      const nextTube: typeof tube = {
        ...tube,
        recordedA: reading.displayedA,
        recordedAtLambdaNm: prev.wavelengthNm,
        recordedAtIncubationSec: tube.incubationSec,
        recordedWithLidOpen: false,
        recordedZeroRef: prev.zeroMode,
        isRead: true,
      };
      return {
        ...prev,
        errorsLog: nextErrors,
        tubes: {
          ...prev.tubes,
          [tubeId]: nextTube,
        },
      };
    },
    [appendError]
  );

  const handleToggleLid = useCallback(
    (open: boolean) => {
      playSound('click');
      setState((prev) => {
        // Closing lid cleanly triggers measurement & logs any real artifact
        if (!open && prev.chamberTubeId) {
          const target = prev.tubes[prev.chamberTubeId];
          // Don't auto-record S0 before zeroing
          if (prev.chamberTubeId === 'S0' && prev.zeroMode !== 'reagent-blank') {
            return { ...prev, lidOpen: false };
          }
          if (target.kind === 'water-ref') {
            return { ...prev, lidOpen: false };
          }
          const updated = recordReadingForTube({ ...prev, lidOpen: false }, prev.chamberTubeId);
          const recA = updated.tubes[prev.chamberTubeId].recordedA;
          if (prev.mode === 'training') {
            if (target.kind === 'narrow-05cm') {
              setFeedback({
                tone: 'warn',
                text: isAr
                  ? 'انتبه! خلية 0.50 cm تُنصف طول المسار الضوئي فتُخفّض القراءة بشدة (−50%). استخدم خلية 1.00 cm مطابقة.'
                  : 'Watch out! The 0.50 cm cuvette halves pathlength (−50%). Use a matched 1.00 cm cuvette.',
              });
            } else if (target.kind === 'stained-1cm') {
              setFeedback({
                tone: 'warn',
                text: isAr
                  ? 'انتبه! هذه الخلية مصبوغة ببقايا Coomassie (+0.110 A انحياز). استخدم خلية PMMA/PS نظيفة.'
                  : 'Watch out! Residual Coomassie stain adds +0.110 A bias. Use a clean PMMA/PS cuvette.',
              });
            } else if (recA !== null && recA > BRADFORD_LINEAR_MAX_A + 0.04) {
              setFeedback({
                tone: 'warn',
                text: isAr
                  ? `قراءة خارج المجال الخطي (A₅₉₅ = ${recA.toFixed(3)} > 0.800)! خفف المجهول B بنسبة 1:2 في الخلية B (1:2).`
                  : `Over-range reading (A₅₉₅ = ${recA.toFixed(3)} > 0.800)! Dilute Unknown B 1:2 into B (1:2).`,
              });
            } else if (recA !== null) {
              setFeedback({
                tone: 'ok',
                text: isAr
                  ? `تم تسجيل ${target.label}: A₅₉₅ = ${recA.toFixed(3)}`
                  : `Recorded ${target.label}: A₅₉₅ = ${recA.toFixed(3)}`,
              });
            }
          }
          return updated;
        }
        return { ...prev, lidOpen: open };
      });
    },
    [isAr, playSound, recordReadingForTube]
  );

  const handleZeroPress = useCallback(() => {
    playSound('click');
    setState((prev) => {
      if (!prev.chamberTubeId) {
        if (prev.mode === 'training') {
          setFeedback({
            tone: 'warn',
            text: isAr
              ? 'أدخل فراغ الكاشف S0 داخل الحجرة وأغلق الغطاء قبل التصفير.'
              : 'Insert reagent blank S0 and close the lid before zeroing.',
          });
        }
        return prev;
      }
      const tube = prev.tubes[prev.chamberTubeId];
      let nextErrors = prev.errorsLog;
      if (prev.lidOpen) {
        nextErrors = appendError({ ...prev, errorsLog: nextErrors }, 'OPEN_LID_STRAY_LIGHT');
      }
      if (tube.kind === 'water-ref') {
        nextErrors = appendError({ ...prev, errorsLog: nextErrors }, 'ZEROED_ON_WATER', {
          impactA: BRADFORD_RAW_REAGENT_BLANK_A,
        });
        if (prev.mode === 'training') {
          setFeedback({
            tone: 'warn',
            text: isAr
              ? 'خطأ شائع! التصفير على dH₂O يترك +0.450 A من لون الصبغ البني المحمر. صفّر على S0 (فراغ الكاشف)!'
              : 'Classic mistake! Zeroing on dH₂O leaves +0.450 A reddish-brown dye offset. Zero on S0 instead!',
          });
        }
        return {
          ...prev,
          zeroMode: 'water',
          zeroBaselineA: 0,
          zeroedAtLambdaNm: prev.wavelengthNm,
          errorsLog: nextErrors,
        };
      }
      if (tube.id === 'S0') {
        if (Math.abs(prev.wavelengthNm - BRADFORD_LAMBDA_PEAK_NM) > BRADFORD_LAMBDA_TOLERANCE_NM) {
          nextErrors = appendError({ ...prev, errorsLog: nextErrors }, 'WRONG_WAVELENGTH');
        }
        if (prev.mode === 'training') {
          setFeedback({
            tone: 'ok',
            text: isAr
              ? 'تم التصفير الصحيح على S0 (فراغ الكاشف) — أُلغي امتصاص الصبغ الأساسي (+0.450 A).'
              : 'Correctly zeroed on S0 reagent blank — dye baseline (+0.450 A) subtracted cleanly!',
          });
        }
        playSound('success');
        return {
          ...prev,
          zeroMode: 'reagent-blank',
          zeroBaselineA: BRADFORD_RAW_REAGENT_BLANK_A,
          zeroedAtLambdaNm: prev.wavelengthNm,
          errorsLog: nextErrors,
          tubes: {
            ...prev.tubes,
            S0: {
              ...prev.tubes.S0,
              recordedA: 0.0,
              recordedAtLambdaNm: prev.wavelengthNm,
              recordedZeroRef: 'reagent-blank',
              isRead: true,
            },
          },
        };
      }
      return prev;
    });
  }, [appendError, isAr, playSound]);

  // Unified SVG Pointer Handlers (Zero tap-to-shake, continuous hold-to-pour)
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const findHoveredPourTube = useCallback(
    (pt: { x: number; y: number }): BradfordTubeId | null => {
      if (stateRef.current.scene === 'scene1') {
        for (const id of STD_IDS) {
          const anchor = S1_ANCHORS.tubes[id];
          if (Math.abs(pt.x - anchor.x) < 34 && pt.y > anchor.y - 72 && pt.y < anchor.y + 38) {
            return id;
          }
        }
      } else if (stateRef.current.scene === 'scene3') {
        for (const id of ['UNK_A', 'UNK_B', 'DIL_B'] as const) {
          const anchor = S3_ANCHORS.tubes[id];
          if (Math.abs(pt.x - anchor.x) < 32 && pt.y > anchor.y - 72 && pt.y < anchor.y + 38) {
            return id;
          }
        }
      }
      return null;
    },
    []
  );

  const handleSvgPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });

      if (mixHook.activeTarget) {
        mixHook.moveMix(pt.x, pt.y, e.timeStamp);
        return;
      }

      if (!drag) return;
      setDrag((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : null));

      if (drag.type === 'coomassie') {
        const hovered = findHoveredPourTube(pt);
        pourHook.updateOverTarget(hovered);
      }
    },
    [drag, findHoveredPourTube, mixHook, pourHook]
  );

  const handleSvgPointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (mixHook.activeTarget) {
        mixHook.endMix();
        return;
      }
      pourHook.stopPour();
      if (!drag) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
        pointerType: e.pointerType,
      });
      setDrag(null);

      // Scene 1 Drop Logic
      if (state.scene === 'scene1') {
        if (drag.type === 'pipette') {
          if (dist(pt, S1_ANCHORS.tipBox) < 42) {
            playSound('click');
            setState((prev) => ({
              ...prev,
              hasTip: true,
              tipAttachedIndex: Math.min(12, prev.tipAttachedIndex + 1),
              tipDirtyWithConcMgMl: 0,
            }));
            return;
          }
          if (dist(pt, S1_ANCHORS.wasteBin) < 40) {
            playSound('click');
            setState((prev) => ({
              ...prev,
              hasTip: false,
              loadedBottle: null,
              loadedVolumeUl: 0,
              tipDirtyWithConcMgMl: 0,
              tipsChangedCount: prev.tipsChangedCount + 1,
            }));
            return;
          }
          // Check aspirating from any standard bottle S0..S5
          for (const id of STD_IDS) {
            if (dist(pt, S1_ANCHORS.bottles[id]) < 36) {
              if (!state.hasTip) {
                playSound('warn');
                if (state.mode === 'training') {
                  setFeedback({
                    tone: 'warn',
                    text: isAr ? 'أرفق رأساً معقماً من العلبة أولاً.' : 'Attach a sterile tip from the box first.',
                  });
                }
                return;
              }
              playSound('pop');
              setState((prev) => ({
                ...prev,
                loadedBottle: id,
                loadedVolumeUl: 100,
              }));
              return;
            }
          }
          // Check dispensing into any cuvette S0..S5
          for (const id of STD_IDS) {
            if (dist(pt, S1_ANCHORS.tubes[id]) < 38 && state.loadedBottle) {
              playSound('pour');
              setState((prev) => {
                const srcId = prev.loadedBottle as BradfordBottleId;
                const srcConc =
                  srcId === 'PBS'
                    ? 0
                    : prev.tubes[srcId as BradfordTubeId]?.nominalConcMgMl ?? 0;
                const isCarryover =
                  prev.tipDirtyWithConcMgMl > 0 && prev.tipDirtyWithConcMgMl !== srcConc;
                const effConc = isCarryover
                  ? prev.tubes[id].nominalConcMgMl +
                    0.04 * (prev.tipDirtyWithConcMgMl - prev.tubes[id].nominalConcMgMl)
                  : srcConc;
                const nextErrors = isCarryover
                  ? appendError(prev, 'CARRYOVER_SKIPPED_TIP', { idSuffix: id })
                  : prev.errorsLog;
                if (isCarryover && prev.mode === 'training') {
                  setFeedback({
                    tone: 'warn',
                    text: isAr
                      ? 'تلوث عابر! يجب رمي الرأس في النفايات وأخذ رأس جديد بين كل قياسي.'
                      : 'Carryover! Eject tip into waste bin and attach a fresh tip between standards.',
                  });
                }
                return {
                  ...prev,
                  loadedBottle: null,
                  loadedVolumeUl: 0,
                  lastDispensedConcMgMl: srcConc,
                  tipDirtyWithConcMgMl: srcConc,
                  errorsLog: nextErrors,
                  tubes: {
                    ...prev.tubes,
                    [id]: {
                      ...prev.tubes[id],
                      sampleUl: 100,
                      effectiveConcMgMl: Math.max(0, effConc),
                      hasCarryover: prev.tubes[id].hasCarryover || isCarryover,
                    },
                  },
                };
              });
              return;
            }
          }
        } else if (drag.type === 'coomassie') {
          const hovered = findHoveredPourTube(pt);
          if (hovered && state.mode === 'training' && state.tubes[hovered].coomassieMl < 1.38) {
            setFeedback({
              tone: 'warn',
              text: isAr
                ? 'استمر بالإمساك بزجاجة الكاشف فوق الخلية لسكب 1.50 mL.'
                : 'Keep holding the dye bottle over the cuvette to pour 1.50 mL.',
            });
          }
        }
        return;
      }

      // Scene 2 Drop Logic (Drag cuvettes into spectrometer chamber)
      if (state.scene === 'scene2' && drag.type === 'cuvette') {
        if (dist(pt, S2_ANCHORS.spectrometerChamber) < 62) {
          if (!state.lidOpen) {
            playSound('warn');
            if (state.mode === 'training') {
              setFeedback({
                tone: 'warn',
                text: isAr ? 'افتح غطاء الحجرة أولاً ثم اسحب الخلية.' : 'Open the chamber lid first, then dock the cuvette.',
              });
            }
            return;
          }
          playSound('pop');
          setState((prev) => ({
            ...prev,
            chamberTubeId: drag.id,
          }));
        }
        return;
      }

      // Scene 3 Drop Logic
      if (state.scene === 'scene3') {
        if (drag.type === 'pipette') {
          if (dist(pt, S3_ANCHORS.tipBox) < 40) {
            playSound('click');
            setState((prev) => ({
              ...prev,
              hasTip: true,
              tipAttachedIndex: Math.min(12, prev.tipAttachedIndex + 1),
              tipDirtyWithConcMgMl: 0,
            }));
            return;
          }
          if (dist(pt, S3_ANCHORS.wasteBin) < 38) {
            playSound('click');
            setState((prev) => ({
              ...prev,
              hasTip: false,
              loadedBottle: null,
              loadedVolumeUl: 0,
              tipDirtyWithConcMgMl: 0,
              tipsChangedCount: prev.tipsChangedCount + 1,
            }));
            return;
          }
          for (const id of ['UNK_A', 'UNK_B', 'PBS'] as const) {
            if (dist(pt, S3_ANCHORS.bottles[id]) < 34) {
              if (!state.hasTip) {
                playSound('warn');
                if (state.mode === 'training') {
                  setFeedback({
                    tone: 'warn',
                    text: isAr ? 'أرفق رأساً معقماً أولاً.' : 'Attach a fresh sterile tip first.',
                  });
                }
                return;
              }
              playSound('pop');
              const vol = id === 'PBS' || state.tubes.UNK_B.isRead ? 50 : 100;
              setState((prev) => ({
                ...prev,
                loadedBottle: id,
                loadedVolumeUl: vol,
              }));
              return;
            }
          }
          for (const id of ['UNK_A', 'UNK_B', 'DIL_B'] as const) {
            if (dist(pt, S3_ANCHORS.tubes[id]) < 34 && state.loadedBottle) {
              playSound('pour');
              setState((prev) => {
                const src = prev.loadedBottle;
                if (id === 'DIL_B' && src === 'PBS') {
                  return {
                    ...prev,
                    loadedBottle: null,
                    loadedVolumeUl: 0,
                    tubes: { ...prev.tubes, DIL_B: { ...prev.tubes.DIL_B, bufferUl: 50 } },
                  };
                }
                if (id === 'DIL_B' && src === 'UNK_B') {
                  return {
                    ...prev,
                    loadedBottle: null,
                    loadedVolumeUl: 0,
                    tipDirtyWithConcMgMl: prev.unknownBTrueMgMl,
                    tubes: {
                      ...prev.tubes,
                      DIL_B: {
                        ...prev.tubes.DIL_B,
                        sampleUl: 50,
                        effectiveConcMgMl: prev.unknownBTrueMgMl / 2,
                      },
                    },
                  };
                }
                const targetConc =
                  src === 'UNK_A' ? prev.unknownATrueMgMl : prev.unknownBTrueMgMl;
                return {
                  ...prev,
                  loadedBottle: null,
                  loadedVolumeUl: 0,
                  tipDirtyWithConcMgMl: targetConc,
                  tubes: {
                    ...prev.tubes,
                    [id]: {
                      ...prev.tubes[id],
                      sampleUl: 100,
                      effectiveConcMgMl: targetConc,
                      incubationSec: id === 'UNK_A' || id === 'UNK_B' ? 300 : prev.tubes[id].incubationSec,
                    },
                  },
                };
              });
              return;
            }
          }
        } else if (drag.type === 'coomassie') {
          const hovered = findHoveredPourTube(pt);
          if (hovered && state.mode === 'training' && state.tubes[hovered].coomassieMl < 1.38) {
            setFeedback({
              tone: 'warn',
              text: isAr
                ? 'استمر بالإمساك بزجاجة الكاشف فوق الخلية لسكب 1.50 mL.'
                : 'Keep holding the dye bottle over the cuvette to pour 1.50 mL.',
            });
          }
        } else if (drag.type === 'cuvette') {
          if (dist(pt, S3_ANCHORS.chamber) < 58) {
            if (!state.lidOpen) {
              playSound('warn');
              return;
            }
            playSound('pop');
            setState((prev) => ({ ...prev, chamberTubeId: drag.id }));
          }
        }
      }
    },
    [appendError, drag, findHoveredPourTube, isAr, mixHook, playSound, pourHook, state]
  );

  // Cue calculation (strictly null in exam mode!)
  const activeCue = useMemo(() => {
    if (state.mode === 'exam') return null;
    if (state.scene === 'scene1') return computeBradfordScene1Cue(state, S1_ANCHORS);
    if (state.scene === 'scene2') return computeBradfordScene2Cue(state, S2_ANCHORS);
    if (state.scene === 'scene3') return computeBradfordScene3Cue(state, S3_ANCHORS);
    return null;
  }, [state]);

  const instructionText = useMemo(() => {
    if (state.mode === 'exam') {
      if (state.scene === 'scene1') {
        return isAr
          ? 'حضّر القياسيات S0–S5 (100 µL + 1.50 mL Coomassie)، امزج بلطف، وأتمّ حضانة 5 دقائق.'
          : 'Prepare standards S0–S5 (100 µL + 1.50 mL Coomassie), mix gently, and complete 5-min incubation.';
      }
      if (state.scene === 'scene2') {
        return isAr
          ? 'اضبط الطول الموجي، صفّر المطياف على الفراغ المناسب، واقرأ الخلايا القياسية المطابقة.'
          : 'Select wavelength, zero on the proper blank, and read matched standard cuvettes.';
      }
      if (state.scene === 'scene3') {
        return isAr
          ? 'حضّر واقرأ المجهولين A و B، وقرّر إن كان أحدهما يحتاج تخفيفاً لإعادته للمجال الخطي.'
          : 'Prepare and measure Unknowns A & B; dilute if absorbance exceeds the linear range.';
      }
      return isAr
        ? 'أدخل نتائج الانحدار الخطي وتركيز المجهولين A و B الأصليين ثم سلّم التقرير.'
        : 'Enter regression slope, R², and undiluted [Unknown A] / [Unknown B], then submit.';
    }
    if (activeCue) return isAr ? activeCue.labelAr : activeCue.labelEn;
    if (state.scene === 'scene1') {
      return isAr
        ? 'اكتمل التحضير وحضانة 5 دقائق! انتقل إلى تبويب «2. المنحنى».'
        : 'Prep and 5-min incubation complete! Switch to "2. Curve".';
    }
    if (state.scene === 'scene2') {
      return isAr
        ? 'اكتمل منحنى المعايرة القياسي! انتقل إلى «3. المجهول».'
        : 'Calibration curve complete! Switch to "3. Unknowns".';
    }
    if (state.scene === 'scene3') {
      return isAr
        ? 'اكتملت قراءة A و B و B (1:2)! انتقل إلى «4. التقرير» للحساب.'
        : 'Unknowns A, B, and B (1:2) complete! Switch to "4. Report".';
    }
    return isAr
      ? 'راجع المنحنى، أدخل الميل و R² والتركيز الأصلي للمجهولين ثم اضغط تسليم التقرير.'
      : 'Review curve, enter slope, R², and undiluted concentrations, then submit report.';
  }, [activeCue, isAr, state.mode, state.scene]);

  const evalResult = useMemo(() => evaluateBradfordLab(state), [state]);

  const handleSubmitReport = () => {
    setState((prev) => ({ ...prev, submitted: true }));
    onCompleted?.(evalResult.score, evalResult.passed);
    playSound(evalResult.passed ? 'success' : 'warn');
  };

  // Compact isolated LTR status pill for LabInstructionBanner
  const telemetryPill = `${state.wavelengthNm} nm • ${chamberReading.displayedA.toFixed(3)} A`;

  // Scene 4 calibration plot points
  const chartPoints = useMemo(() => {
    const pts: Array<{
      x: number;
      y: number;
      label: string;
      isUnknown?: boolean;
      isOverRange?: boolean;
    }> = [];
    for (const id of STD_IDS) {
      const t = state.tubes[id];
      if (t.isRead && t.recordedA !== null) {
        pts.push({ x: t.nominalConcMgMl, y: t.recordedA, label: id });
      }
    }
    if (state.tubes.UNK_A.isRead && state.tubes.UNK_A.recordedA !== null) {
      pts.push({
        x: state.unknownATrueMgMl,
        y: state.tubes.UNK_A.recordedA,
        label: 'Unk A',
        isUnknown: true,
      });
    }
    if (state.tubes.UNK_B.isRead && state.tubes.UNK_B.recordedA !== null) {
      pts.push({
        x: state.unknownBTrueMgMl,
        y: state.tubes.UNK_B.recordedA,
        label: 'Unk B',
        isOverRange: true,
      });
    }
    if (state.tubes.DIL_B.isRead && state.tubes.DIL_B.recordedA !== null) {
      pts.push({
        x: state.unknownBTrueMgMl / 2,
        y: state.tubes.DIL_B.recordedA,
        label: 'B(1:2)',
        isUnknown: true,
      });
    }
    return pts;
  }, [state.tubes, state.unknownATrueMgMl, state.unknownBTrueMgMl]);

  const autopsyComparisons: AutopsyComparisonCard[] = [
    {
      labelAr: 'الميل (Slope m)',
      labelEn: 'Slope (m)',
      targetFormatted: `${evalResult.expectedSlope.toFixed(3)}`,
      actualFormatted:
        evalResult.studentSlope !== null ? evalResult.studentSlope.toFixed(3) : '—',
      errorPct: evalResult.slopeErrorPct,
      inSpec: Math.abs(evalResult.slopeErrorPct) <= BRADFORD_QC_TOLERANCE_PCT,
    },
    {
      labelAr: 'معامل التحديد R²',
      labelEn: 'R² Linearity',
      targetFormatted: `≥ ${BRADFORD_QC_MIN_R_SQUARED.toFixed(3)}`,
      actualFormatted: evalResult.regression.rSquared.toFixed(4),
      errorPct:
        evalResult.regression.rSquared >= BRADFORD_QC_MIN_R_SQUARED ? 0 : -5,
      inSpec: evalResult.regression.rSquared >= BRADFORD_QC_MIN_R_SQUARED,
    },
    {
      labelAr: 'تركيز المجهول A',
      labelEn: '[Unknown A]',
      targetFormatted: `${evalResult.expectedConcA.toFixed(2)} mg/mL`,
      actualFormatted:
        evalResult.studentConcA !== null
          ? `${evalResult.studentConcA.toFixed(2)} mg/mL`
          : '—',
      errorPct: evalResult.concAErrorPct,
      inSpec: Math.abs(evalResult.concAErrorPct) <= BRADFORD_QC_TOLERANCE_PCT,
    },
    {
      labelAr: 'تركيز المجهول B الأصلي',
      labelEn: 'Undiluted [Unknown B]',
      targetFormatted: `${evalResult.expectedConcB.toFixed(2)} mg/mL`,
      actualFormatted:
        evalResult.studentConcB !== null
          ? `${evalResult.studentConcB.toFixed(2)} mg/mL`
          : '—',
      errorPct: evalResult.concBErrorPct,
      inSpec: Math.abs(evalResult.concBErrorPct) <= BRADFORD_QC_TOLERANCE_PCT,
    },
  ];

  // Recorded standards drawer rows
  const recordedCount = STD_IDS.filter((id) => state.tubes[id].isRead).length;

  // Helper to build custom chamber cuvette node for UvVisSpectrometerSVG
  const renderChamberNode = (scaleVal: number) => {
    if (!chamberTube) return undefined;
    return (
      <BradfordCuvetteSVG
        x={127}
        y={60}
        scale={scaleVal}
        label=""
        kind={chamberTube.kind}
        sampleUl={chamberTube.sampleUl}
        bufferUl={chamberTube.bufferUl}
        coomassieMl={chamberTube.coomassieMl}
        concMgMl={chamberTube.effectiveConcMgMl}
        mixed={chamberTube.mixed}
        mixProgress={chamberTube.mixProgress ?? (chamberTube.mixed ? 1 : 0)}
        hasFoam={chamberTube.hasFoamArtifact}
        isAr={isAr}
        elapsedSec={chamberTube.incubationSec}
        testId="chamber-bradford-cuvette"
        onPointerDown={
          state.lidOpen
            ? (e) => {
                e.stopPropagation();
                playSound('click');
                setState((prev) => ({ ...prev, chamberTubeId: null }));
              }
            : undefined
        }
      />
    );
  };

  return (
    <div
      className={
        state.scene === 'scene4'
          ? 'min-h-[100dvh] flex flex-col bg-slate-100 text-slate-900 safe-area-lab'
          : 'h-[100dvh] flex flex-col overflow-hidden bg-slate-100 text-slate-900 safe-area-lab lab-safe-scroll-landscape'
      }
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="bradford-protein-lab"
    >
      {/* Top Compact Header */}
      <header className="shrink-0 bg-slate-900 text-white px-2.5 py-2 flex items-center justify-between gap-2 border-b border-slate-700 z-40">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'عودة' : 'Back'}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold truncate">
              {isAr ? 'فحص برادفورد للبروتين' : 'Bradford Protein Assay'}
            </h1>
            <p className="text-[11px] font-semibold text-sky-300 truncate">
              <LtrToken>{'BSA • Coomassie G-250 • 595 nm'}</LtrToken>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <LabModeToggle labMode={state.mode} onLabModeChange={handleModeChange} compact hideCalculatorButton />
          <button
            type="button"
            onClick={() => setShowLogDrawer(true)}
            aria-label={isAr ? 'السجل' : 'Data Log'}
            className="h-8 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5 text-sky-300" />
            <span>{isAr ? 'السجل' : 'Log'}</span>
            <span className="text-sky-300" dir="ltr">
              {recordedCount}/6
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowLabPad(true)}
            aria-label={isAr ? 'دليل المختبر' : 'LabPad'}
            className="w-8 h-8 rounded-lg bg-sky-700 hover:bg-sky-600 flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label={isAr ? 'إعادة ضبط' : 'Reset'}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Scene Tabs */}
      <nav className="shrink-0 bg-white border-b border-slate-200 px-2 py-1.5 flex items-center gap-1 overflow-x-auto z-30">
        {SCENES.map((sc) => {
          const active = state.scene === sc.id;
          return (
            <button
              key={sc.id}
              type="button"
              data-testid={`bradford-tab-${sc.id}`}
              onClick={() => {
                pourHook.stopPour();
                mixHook.resetMix();
                setState((prev) => ({ ...prev, scene: sc.id, timerRunning: false }));
                setDrag(null);
                setFeedback(null);
                playSound('click');
              }}
              className={`flex-1 min-w-[78px] py-1.5 px-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isAr ? sc.ar : sc.en}
            </button>
          );
        })}
      </nav>

      {/* Top Pinned Instruction Banner (Directly below scene tabs) */}
      {state.scene !== 'scene4' && (
        <div className="shrink-0 z-30">
          <LabInstructionBanner
            mode={state.mode}
            instruction={renderChemBidi(instructionText, isAr)}
            statusPill={state.scene === 'scene1' ? undefined : telemetryPill}
            onShowMe={
              state.mode === 'training' && activeCue
                ? () => setCueForceTrigger((n) => n + 1)
                : undefined
            }
            isAr={isAr}
          />
          {feedback && state.mode === 'training' && (
            <div
              role="status"
              className={`mx-2 mt-1 rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs font-bold ${
                feedback.tone === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {feedback.tone === 'ok' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span>{renderChemBidi(feedback.text, isAr)}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-0.5 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ---------------- ACTIVE WORKBENCH (SCENES 1–3) ---------------- */}
      {state.scene !== 'scene4' && (
        <main className="flex-1 min-h-0 flex flex-col p-1.5 gap-1.5 overflow-hidden">
          <div className="flex-1 min-h-0 rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden flex flex-col">
            {/* Training-only color legend (Scene 1) — strictly hidden in Exam Mode */}
            {state.mode === 'training' && state.scene === 'scene1' && (
              <div className="shrink-0 px-2 pt-1.5">
                <BradfordColorScaleSVG isAr={isAr} />
              </div>
            )}
            {/* Dual-peak spectrum chart (Scene 2) — hides 595 nm peak & bound curve in Exam Mode until swept */}
            {state.scene === 'scene2' && (
              <div className="shrink-0 px-2 pt-1.5 h-[94px] sm:h-[106px]">
                <BradfordSpectrumOverlaySVG
                  lang={language}
                  currentLambdaNm={state.wavelengthNm}
                  highlightPeak={state.mode === 'training'}
                  showBoundCurve={
                    state.mode === 'training' ||
                    Math.abs(state.wavelengthNm - BRADFORD_LAMBDA_PEAK_NM) <= 22
                  }
                />
              </div>
            )}

            <div className="flex-1 min-h-0 relative">
              <svg
                ref={svgRef}
                viewBox={
                  state.scene === 'scene1'
                    ? S1_VIEWBOX
                    : state.scene === 'scene2'
                      ? S2_VIEWBOX
                      : S3_VIEWBOX
                }
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none"
                direction="ltr"
                style={{ touchAction: 'none', userSelect: 'none' }}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
              >
                {/* Clean grounded lab bench surface */}
                <rect width="400" height="470" fill="#F8FAFC" />
                <rect x="0" y="346" width="400" height="128" fill="#E2E8F0" opacity="0.58" />
                <line x1="0" y1="346" x2="400" y2="346" stroke="#CBD5E1" strokeWidth="1.6" />

                {/* ========== SCENE 1: PREP STANDARDS S0–S5 ========== */}
                {state.scene === 'scene1' && (
                  <>
                    <line x1="14" y1="126" x2="386" y2="126" stroke="#E2E8F0" strokeWidth="1.4" />

                    <BradfordTipBoxSVG
                      x={S1_ANCHORS.tipBox.x}
                      y={S1_ANCHORS.tipBox.y}
                      scale={0.94}
                      usedCount={state.tipAttachedIndex}
                      lang={language}
                      highlight={activeCue?.stepId.startsWith('s1-tip')}
                    />
                    <BradfordWasteBinSVG
                      x={S1_ANCHORS.wasteBin.x}
                      y={S1_ANCHORS.wasteBin.y}
                      scale={0.94}
                      count={state.tipsChangedCount}
                      lang={language}
                      highlight={activeCue?.stepId.startsWith('s1-eject')}
                    />

                    {/* Standard BSA bottles S0–S5 */}
                    {STD_IDS.map((id, idx) => (
                      <BradfordStandardBottleSVG
                        key={id}
                        x={S1_ANCHORS.bottles[id].x}
                        y={S1_ANCHORS.bottles[id].y}
                        scale={1.0}
                        label={id}
                        subLabel={`${(idx * 0.2).toFixed(1)}`}
                        accent={idx === 0 ? '#9A3412' : '#0284C7'}
                        highlight={activeCue?.stepId === `s1-asp-${id}`}
                        testId={`bottle-${id}`}
                      />
                    ))}

                    {/* Cuvette Rack Shelf Base */}
                    <rect x="12" y="316" width="376" height="15" rx="5" fill="#475569" />

                    {/* 6 Clean Matched 1.00 cm Cuvettes (REAL drag-oscillation mixing — zero tap-to-shake!) */}
                    {STD_IDS.map((id) => {
                      const t = state.tubes[id];
                      const snap = mixHook.getSnapshot(
                        id,
                        t.mixProgress ?? (t.mixed ? 1 : 0),
                        t.hasFoamArtifact
                      );
                      const isActiveMix = mixHook.activeTarget === id;
                      return (
                        <BradfordCuvetteSVG
                          key={id}
                          x={S1_ANCHORS.tubes[id].x + (isActiveMix ? mixHook.activeOffset.x : 0)}
                          y={S1_ANCHORS.tubes[id].y - 38}
                          scale={1.02}
                          label={id}
                          subLabel={
                            t.mixed
                              ? '✓'
                              : t.coomassieMl >= 1.2
                                ? isAr
                                  ? 'اسحب ↔'
                                  : 'Mix ↔'
                                : '1 cm'
                          }
                          kind={t.kind}
                          sampleUl={t.sampleUl}
                          coomassieMl={t.coomassieMl}
                          concMgMl={t.effectiveConcMgMl}
                          mixed={t.mixed}
                          mixProgress={snap.mixProgress}
                          sloshAngle={snap.sloshAngle}
                          showMixRing={isActiveMix}
                          hasFoam={snap.hasFoam}
                          showTapHint={snap.showTapHint}
                          isAr={isAr}
                          elapsedSec={state.scene1ElapsedSec}
                          tiltDeg={snap.tiltDeg}
                          highlight={
                            activeCue?.stepId === `s1-disp-${id}` ||
                            activeCue?.stepId === `s1-dye-${id}` ||
                            activeCue?.stepId === `s1-mix-${id}`
                          }
                          testId={`cuvette-${id}`}
                          onPointerDown={(e) => {
                            if (t.coomassieMl >= 1.1 && !t.mixed) {
                              e.stopPropagation();
                              e.currentTarget.setPointerCapture?.(e.pointerId);
                              const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                                pointerType: e.pointerType,
                              });
                              mixHook.startMix(id, pt.x, pt.y, e.timeStamp);
                            }
                          }}
                        />
                      );
                    })}

                    {/* Large Realistic Room-Temp Incubation Timer Pad (05:00 -> 00:00) */}
                    <BradfordTimerPadSVG
                      x={S1_ANCHORS.timerPad.x}
                      y={S1_ANCHORS.timerPad.y}
                      scale={1.16}
                      elapsedSec={state.scene1ElapsedSec}
                      running={state.timerRunning}
                      lang={language}
                      highlight={activeCue?.stepId === 's1-start-timer'}
                      onToggle={() => {
                        playSound('click');
                        setState((prev) => ({
                          ...prev,
                          timerRunning:
                            prev.scene1ElapsedSec >= BRADFORD_INCUBATION_FULL_SEC
                              ? false
                              : !prev.timerRunning,
                        }));
                      }}
                    />

                    {/* Amber Coomassie G-250 Bottle (Continuous Hold-to-Pour!) */}
                    <CoomassieBottleSVG
                      x={drag?.type === 'coomassie' ? drag.x : S1_ANCHORS.reagentBottle.x}
                      y={drag?.type === 'coomassie' ? drag.y : S1_ANCHORS.reagentBottle.y}
                      scale={0.88}
                      tiltDeg={
                        pourHook.isPouring
                          ? -44
                          : drag?.type === 'coomassie'
                            ? -28
                            : 0
                      }
                      isPouring={pourHook.isPouring}
                      highlight={activeCue?.stepId.startsWith('s1-dye')}
                      lang={language}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                          pointerType: e.pointerType,
                        });
                        setDrag({ type: 'coomassie', x: pt.x, y: pt.y });
                      }}
                    />

                    {/* Micropipette (always top layer when dragging) */}
                    <BradfordMicropipetteSVG
                      x={drag?.type === 'pipette' ? drag.x : S1_ANCHORS.pipette.x}
                      y={drag?.type === 'pipette' ? drag.y : S1_ANCHORS.pipette.y}
                      scale={0.94}
                      hasTip={state.hasTip}
                      loadedVolumeUl={state.loadedVolumeUl}
                      isDirtyTip={state.tipDirtyWithConcMgMl > 0 && state.loadedVolumeUl === 0}
                      isDragging={drag?.type === 'pipette'}
                      highlight={
                        activeCue?.stepId.startsWith('s1-tip') ||
                        activeCue?.stepId.startsWith('s1-asp') ||
                        activeCue?.stepId.startsWith('s1-disp') ||
                        activeCue?.stepId.startsWith('s1-eject')
                      }
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                          pointerType: e.pointerType,
                        });
                        setDrag({ type: 'pipette', x: pt.x, y: pt.y });
                      }}
                    />
                  </>
                )}

                {/* ========== SCENE 2: BLANK ZERO & CALIBRATION CURVE ========== */}
                {state.scene === 'scene2' && (
                  <>
                    <UvVisSpectrometerSVG
                      x={S2_SPEC_POS.x}
                      y={S2_SPEC_POS.y}
                      scale={S2_SPEC_POS.scale}
                      lang={language}
                      wavelengthNm={state.wavelengthNm}
                      displayedA={chamberReading.displayedA}
                      transmittancePct={chamberReading.transmittancePct}
                      lidOpen={state.lidOpen}
                      isBlankZeroed={state.zeroMode === 'reagent-blank'}
                      hasChamberCuvette={!!chamberTube}
                      chamberCustomNode={renderChamberNode(0.76)}
                      zeroSubLabel={
                        state.zeroMode === 'reagent-blank'
                          ? 'S0 OK'
                          : state.zeroMode === 'water'
                            ? 'H₂O!'
                            : 'BLANK'
                      }
                      isOverRange={chamberReading.isOverRange}
                      chamberDropActive={drag?.type === 'cuvette'}
                      highlightLid={
                        activeCue?.stepId.includes('open') ||
                        activeCue?.stepId.includes('close')
                      }
                      highlightZero={activeCue?.stepId === 's2-press-zero'}
                      highlightDial={activeCue?.stepId === 's2-tune-595'}
                      onToggleLid={handleToggleLid}
                      onZeroPress={handleZeroPress}
                      onWavelengthChange={(nm) =>
                        setState((prev) => ({ ...prev, wavelengthNm: nm }))
                      }
                    />

                    {/* Main Rack: S0–S5 clean matched 1.00 cm cuvettes */}
                    <rect x="12" y="280" width="376" height="14" rx="5" fill="#475569" />
                    {STD_IDS.map((id) => {
                      const t = state.tubes[id];
                      const isDraggingThis = drag?.type === 'cuvette' && drag.id === id;
                      const inChamber = state.chamberTubeId === id;
                      if (inChamber && !isDraggingThis) return null;
                      return (
                        <BradfordCuvetteSVG
                          key={id}
                          x={isDraggingThis ? drag.x : S2_ANCHORS.tubes[id].x}
                          y={isDraggingThis ? drag.y - 34 : S2_ANCHORS.tubes[id].y - 34}
                          scale={1.0}
                          label={id}
                          subLabel={state.mode === 'training' ? '1.00 cm' : undefined}
                          kind={t.kind}
                          sampleUl={Math.max(100, t.sampleUl)}
                          coomassieMl={Math.max(1.5, t.coomassieMl)}
                          concMgMl={t.effectiveConcMgMl}
                          mixed={true}
                          elapsedSec={Math.max(300, t.incubationSec)}
                          recordedA={t.recordedA}
                          isRead={t.isRead}
                          isAr={isAr}
                          highlight={activeCue?.stepId === `s2-insert-${id}`}
                          testId={`s2-cuvette-${id}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                              pointerType: e.pointerType,
                            });
                            setDrag({ type: 'cuvette', id, x: pt.x, y: pt.y });
                          }}
                        />
                      );
                    })}

                    {/* Trap / Reference Row: Exam Mode hides +0.110 A / ضيقة giveaway labels! */}
                    <rect x="34" y="405" width="332" height="14" rx="5" fill="#64748B" />
                    {(['WATER', 'TRAP_NARROW', 'TRAP_STAINED'] as const).map((id) => {
                      const t = state.tubes[id];
                      const isDraggingThis = drag?.type === 'cuvette' && drag.id === id;
                      if (state.chamberTubeId === id && !isDraggingThis) return null;
                      const trapLabel =
                        state.mode === 'training'
                          ? id === 'WATER'
                            ? 'dH₂O'
                            : id === 'TRAP_NARROW'
                              ? '0.50 cm'
                              : isAr
                                ? 'مصبوغة'
                                : 'Stained'
                          : id === 'WATER'
                            ? 'dH₂O'
                            : id === 'TRAP_NARROW'
                              ? 'Cuv-X'
                              : 'Cuv-Y';
                      const trapSubLabel =
                        state.mode === 'training'
                          ? id === 'WATER'
                            ? isAr
                              ? 'ماء'
                              : 'Water'
                            : id === 'TRAP_NARROW'
                              ? isAr
                                ? 'ضيقة'
                                : 'Narrow'
                              : '+0.110 A'
                          : undefined;
                      return (
                        <BradfordCuvetteSVG
                          key={id}
                          x={isDraggingThis ? drag.x : S2_TRAPS[id].x}
                          y={isDraggingThis ? drag.y - 34 : S2_TRAPS[id].y - 34}
                          scale={1.04}
                          label={trapLabel}
                          subLabel={trapSubLabel}
                          kind={t.kind}
                          sampleUl={t.sampleUl}
                          coomassieMl={t.coomassieMl}
                          concMgMl={t.effectiveConcMgMl}
                          mixed={true}
                          elapsedSec={300}
                          isAr={isAr}
                          testId={`s2-trap-${id}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                              pointerType: e.pointerType,
                            });
                            setDrag({ type: 'cuvette', id, x: pt.x, y: pt.y });
                          }}
                        />
                      );
                    })}
                  </>
                )}

                {/* ========== SCENE 3: UNKNOWNS A & B + 1:2 DILUTION ========== */}
                {state.scene === 'scene3' && (
                  <>
                    <UvVisSpectrometerSVG
                      x={S3_SPEC_POS.x}
                      y={S3_SPEC_POS.y}
                      scale={S3_SPEC_POS.scale}
                      lang={language}
                      wavelengthNm={state.wavelengthNm}
                      displayedA={chamberReading.displayedA}
                      transmittancePct={chamberReading.transmittancePct}
                      lidOpen={state.lidOpen}
                      isBlankZeroed={state.zeroMode === 'reagent-blank'}
                      hasChamberCuvette={!!chamberTube}
                      chamberCustomNode={renderChamberNode(0.76)}
                      isOverRange={chamberReading.isOverRange}
                      chamberDropActive={drag?.type === 'cuvette'}
                      highlightLid={
                        activeCue?.stepId.includes('open') ||
                        activeCue?.stepId.includes('close')
                      }
                      onToggleLid={handleToggleLid}
                      onZeroPress={handleZeroPress}
                      onWavelengthChange={(nm) =>
                        setState((prev) => ({ ...prev, wavelengthNm: nm }))
                      }
                    />

                    <line x1="14" y1="286" x2="386" y2="286" stroke="#CBD5E1" strokeWidth="1.4" />

                    <BradfordTipBoxSVG
                      x={S3_ANCHORS.tipBox.x}
                      y={S3_ANCHORS.tipBox.y}
                      scale={0.78}
                      usedCount={state.tipAttachedIndex}
                      lang={language}
                      highlight={activeCue?.stepId.startsWith('s3-tip')}
                    />
                    <BradfordWasteBinSVG
                      x={S3_ANCHORS.wasteBin.x}
                      y={S3_ANCHORS.wasteBin.y}
                      scale={0.8}
                      count={state.tipsChangedCount}
                      lang={language}
                    />
                    <BradfordTimerPadSVG
                      x={S3_ANCHORS.timerPad.x}
                      y={S3_ANCHORS.timerPad.y}
                      scale={0.64}
                      elapsedSec={state.scene3DilBElapsedSec}
                      running={state.timerRunning}
                      lang={language}
                      highlight={activeCue?.stepId === 's3-timer-dilb'}
                      onToggle={() => {
                        playSound('click');
                        setState((prev) => ({
                          ...prev,
                          timerRunning:
                            prev.scene3DilBElapsedSec >= BRADFORD_INCUBATION_FULL_SEC
                              ? false
                              : !prev.timerRunning,
                        }));
                      }}
                    />

                    {/* Sample & Buffer Bottles (clean PBS label — no PBS / dH2O dual text) */}
                    <BradfordStandardBottleSVG
                      x={S3_ANCHORS.bottles.UNK_A.x}
                      y={S3_ANCHORS.bottles.UNK_A.y}
                      scale={1.06}
                      label="Unk A"
                      subLabel={state.mode === 'training' ? '100 µL' : undefined}
                      accent="#059669"
                      highlight={activeCue?.stepId === 's3-asp-UNK_A'}
                    />
                    <BradfordStandardBottleSVG
                      x={S3_ANCHORS.bottles.UNK_B.x}
                      y={S3_ANCHORS.bottles.UNK_B.y}
                      scale={1.06}
                      label="Unk B"
                      subLabel={state.mode === 'training' ? '50/100 µL' : undefined}
                      accent="#E11D48"
                      highlight={
                        activeCue?.stepId === 's3-asp-UNK_B' ||
                        activeCue?.stepId === 's3-asp-dilb'
                      }
                    />
                    <BradfordStandardBottleSVG
                      x={S3_ANCHORS.bottles.PBS.x}
                      y={S3_ANCHORS.bottles.PBS.y}
                      scale={1.06}
                      label="PBS"
                      subLabel={isAr ? 'مخفّف PBS' : 'PBS Buffer'}
                      accent="#0284C7"
                      highlight={activeCue?.stepId === 's3-asp-pbs'}
                    />

                    {/* Unified Right Cuvette Shelf for Unk A, Unk B, B (1:2) */}
                    <rect x="218" y="401" width="176" height="14" rx="5" fill="#475569" />
                    {(['UNK_A', 'UNK_B', 'DIL_B'] as const).map((id) => {
                      const t = state.tubes[id];
                      const isDraggingThis = drag?.type === 'cuvette' && drag.id === id;
                      if (state.chamberTubeId === id && !isDraggingThis) return null;
                      const snap = mixHook.getSnapshot(
                        id,
                        t.mixProgress ?? (t.mixed ? 1 : 0),
                        t.hasFoamArtifact
                      );
                      const isActiveMix = mixHook.activeTarget === id;
                      const trainingSub =
                        state.mode === 'training'
                          ? id === 'DIL_B'
                            ? '50+50 µL'
                            : '100 µL'
                          : undefined;
                      return (
                        <BradfordCuvetteSVG
                          key={id}
                          x={
                            isDraggingThis
                              ? drag.x
                              : S3_ANCHORS.tubes[id].x + (isActiveMix ? mixHook.activeOffset.x : 0)
                          }
                          y={isDraggingThis ? drag.y - 34 : S3_ANCHORS.tubes[id].y - 34}
                          scale={1.0}
                          label={id === 'UNK_A' ? 'A' : id === 'UNK_B' ? 'B' : 'B(1:2)'}
                          subLabel={trainingSub}
                          kind={t.kind}
                          sampleUl={t.sampleUl}
                          bufferUl={t.bufferUl}
                          coomassieMl={t.coomassieMl}
                          concMgMl={t.effectiveConcMgMl}
                          mixed={t.mixed}
                          mixProgress={snap.mixProgress}
                          sloshAngle={snap.sloshAngle}
                          showMixRing={isActiveMix}
                          hasFoam={snap.hasFoam}
                          showTapHint={snap.showTapHint}
                          isAr={isAr}
                          elapsedSec={id === 'DIL_B' ? state.scene3DilBElapsedSec : t.incubationSec}
                          recordedA={t.recordedA}
                          isRead={t.isRead}
                          isOverRange={t.recordedA !== null && t.recordedA > BRADFORD_LINEAR_MAX_A + 0.04}
                          tiltDeg={snap.tiltDeg}
                          highlight={
                            activeCue?.stepId.includes(`-${id}`) ||
                            (id === 'DIL_B' && activeCue?.stepId.includes('dilb'))
                          }
                          testId={`s3-cuvette-${id}`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                              pointerType: e.pointerType,
                            });
                            // Real back-and-forth drag mixing BEFORE cuvette is homogenized (zero tap-to-shake!)
                            if (t.coomassieMl >= 1.1 && !t.mixed) {
                              mixHook.startMix(id, pt.x, pt.y, e.timeStamp);
                              return;
                            }
                            if (t.coomassieMl >= 1.1 && t.mixed) {
                              setDrag({ type: 'cuvette', id, x: pt.x, y: pt.y });
                            }
                          }}
                        />
                      );
                    })}

                    {/* Coomassie bottle (Continuous Hold-to-Pour!) */}
                    <CoomassieBottleSVG
                      x={drag?.type === 'coomassie' ? drag.x : S3_ANCHORS.reagentBottle.x}
                      y={drag?.type === 'coomassie' ? drag.y : S3_ANCHORS.reagentBottle.y}
                      scale={0.76}
                      tiltDeg={
                        pourHook.isPouring
                          ? -44
                          : drag?.type === 'coomassie'
                            ? -28
                            : 0
                      }
                      isPouring={pourHook.isPouring}
                      highlight={activeCue?.stepId.startsWith('s3-dye')}
                      lang={language}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                          pointerType: e.pointerType,
                        });
                        setDrag({ type: 'coomassie', x: pt.x, y: pt.y });
                      }}
                    />

                    {/* Micropipette */}
                    <BradfordMicropipetteSVG
                      x={drag?.type === 'pipette' ? drag.x : S3_ANCHORS.pipette.x}
                      y={drag?.type === 'pipette' ? drag.y : S3_ANCHORS.pipette.y}
                      scale={0.86}
                      hasTip={state.hasTip}
                      loadedVolumeUl={state.loadedVolumeUl}
                      isDragging={drag?.type === 'pipette'}
                      highlight={
                        activeCue?.stepId.startsWith('s3-tip') ||
                        activeCue?.stepId.startsWith('s3-asp') ||
                        activeCue?.stepId.startsWith('s3-disp')
                      }
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
                          pointerType: e.pointerType,
                        });
                        setDrag({ type: 'pipette', x: pt.x, y: pt.y });
                      }}
                    />
                  </>
                )}

                {/* Single-Source-of-Truth GhostDragCue (strictly null in exam mode; offset clear of 05:00 & tip label) */}
                {state.mode === 'training' && activeCue && !drag && !mixHook.activeTarget && (
                  <GhostDragCue
                    active={true}
                    stepKey={activeCue.stepId}
                    from={
                      activeCue.stepId === 's1-start-timer'
                        ? { x: S1_ANCHORS.timerPad.x + 56, y: S1_ANCHORS.timerPad.y + 4 }
                        : activeCue.stepId === 's3-timer-dilb'
                          ? { x: S3_ANCHORS.timerPad.x + 30, y: S3_ANCHORS.timerPad.y + 2 }
                          : activeCue.stepId.startsWith('s3-tip')
                            ? { x: S3_ANCHORS.tipBox.x, y: S3_ANCHORS.tipBox.y - 12 }
                            : activeCue.from
                    }
                    to={
                      activeCue.stepId === 's1-start-timer'
                        ? { x: S1_ANCHORS.timerPad.x + 56, y: S1_ANCHORS.timerPad.y + 4 }
                        : activeCue.stepId === 's3-timer-dilb'
                          ? { x: S3_ANCHORS.timerPad.x + 30, y: S3_ANCHORS.timerPad.y + 2 }
                          : activeCue.stepId.startsWith('s3-tip')
                            ? { x: S3_ANCHORS.tipBox.x, y: S3_ANCHORS.tipBox.y - 12 }
                            : activeCue.to
                    }
                    actionType={activeCue.kind}
                    forceShowTrigger={cueForceTrigger}
                    idleDelayMs={6000}
                  />
                )}
              </svg>
            </div>
          </div>
        </main>
      )}

      {/* ---------------- SCENE 4: REGRESSION, AUTOPSY & REALITY BRIDGE ---------------- */}
      {state.scene === 'scene4' && (
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 max-w-4xl w-full mx-auto space-y-4 pb-10">
          {/* Calibration Curve Card */}
          <section className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {isAr
                    ? 'منحنى معايرة برادفورد وتسطّح استنزاف الصبغ'
                    : 'Bradford Calibration Curve & Dye-Depletion Plateau'}
                </h2>
                <p className="text-xs font-semibold text-slate-500">
                  {renderChemBidi('A₅₉₅ = m·C + b • الحد الخطي 0.00–1.00 mg/mL (A ≤ 0.80)', isAr)}
                </p>
              </div>
              <span dir="ltr" className="font-lab-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-900">
                {`R² = ${liveRegression.rSquared.toFixed(4)}`}
              </span>
            </div>
            <div className="h-[230px] sm:h-[260px]">
              <BeerLambertChartSVG
                mode="calibration"
                lang={language}
                points={chartPoints}
                regression={liveRegression}
                showNonlinearZone
                maxX={2.0}
                maxY={1.4}
                xTicks={[0, 0.5, 1.0, 1.5, 2.0]}
                yTicks={[0, 0.4, 0.8, 1.2]}
                linearLimitY={BRADFORD_LINEAR_MAX_A}
                linearLimitLabel={
                  isAr
                    ? 'حد الخطية 1.00 mg/mL (استنزاف Coomassie)'
                    : 'Linear limit 1.00 mg/mL (dye depletion)'
                }
                xAxisLabel="[BSA] (mg/mL)"
                yAxisLabel="Abs (595 nm)"
                fitEndX={1.15}
                nonlinearCurveFn={computeBradfordTrueAbsorbance595}
                lineColor="#0284C7"
                pointColor="#1D4ED8"
                testId="bradford-calibration-chart"
              />
            </div>
          </section>

          {/* Analytical Inputs */}
          <section className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'الحسابات التحليلية النهائية' : 'Final Analytical Calculations'}
              </h2>
              {state.mode === 'training' && (
                <button
                  type="button"
                  onClick={() => setShowFormulaHint((p) => !p)}
                  className="text-xs font-extrabold text-sky-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{isAr ? 'معادلة الحساب' : 'Formula Guide'}</span>
                  {showFormulaHint ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {state.mode === 'training' && showFormulaHint && (
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-xs font-semibold text-sky-950 space-y-1">
                <p>
                  {renderChemBidi(
                    `C = ((A − b) / m) × DF • لـ B المخفف 1:2 نستخدم DF = ${BRADFORD_DILUTION_FACTOR}`,
                    isAr
                  )}
                </p>
                <p className="text-sky-800">
                  {renderChemBidi(
                    `Unk A: A₅₉₅ = ${state.tubes.UNK_A.recordedA?.toFixed(3) ?? '—'} • B(1:2): A₅₉₅ = ${state.tubes.DIL_B.recordedA?.toFixed(3) ?? '—'}`,
                    isAr
                  )}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-bold text-slate-700">
                  {renderChemBidi(isAr ? 'الميل (Slope m)' : 'Slope m ((mg/mL)⁻¹)', isAr)}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={state.slopeInput}
                  onChange={(e) => setState((prev) => ({ ...prev, slopeInput: e.target.value }))}
                  placeholder="0.800"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-bold text-slate-700">
                  {renderChemBidi('R²', isAr)}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={state.rSquaredInput}
                  onChange={(e) => setState((prev) => ({ ...prev, rSquaredInput: e.target.value }))}
                  placeholder="1.000"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-bold text-slate-700">
                  {renderChemBidi(isAr ? 'تركيز المجهول A (mg/mL)' : '[Unknown A] (mg/mL)', isAr)}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={state.unknownAInput}
                  onChange={(e) => setState((prev) => ({ ...prev, unknownAInput: e.target.value }))}
                  placeholder="0.55"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-bold text-slate-700">
                  {renderChemBidi(
                    isAr ? 'تركيز المجهول B الأصلي (mg/mL)' : 'Undiluted [Unknown B] (mg/mL)',
                    isAr
                  )}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={state.unknownBInput}
                  onChange={(e) => setState((prev) => ({ ...prev, unknownBInput: e.target.value }))}
                  placeholder="1.80"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-lab-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </label>
            </div>

            <button
              type="button"
              data-testid="bradford-submit-btn"
              onClick={handleSubmitReport}
              className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-extrabold shadow-xs cursor-pointer transition-colors"
            >
              {isAr ? 'تسليم التقرير وضبط الجودة' : 'Submit Report & Run QC'}
            </button>
          </section>

          {/* Post-Lab Autopsy */}
          {state.submitted && (
            <ChemPostLabAutopsy
              evaluation={{
                passed: evalResult.passed,
                findings: evalResult.findings.map((f) => ({
                  ...f,
                  impactPct: f.impactPct ?? 0,
                })),
              }}
              mode={toLabRunMode(state.mode)}
              lang={language}
              comparisonCards={autopsyComparisons}
              flawlessTitle={{
                ar: `اجتياز ضبط جودة برادفورد (±${BRADFORD_QC_TOLERANCE_PCT.toFixed(1)}%)`,
                en: `Bradford QC Passed (±${BRADFORD_QC_TOLERANCE_PCT.toFixed(1)}% Spec)`,
              }}
              flawlessDescription={{
                ar: `R² = ${evalResult.regression.rSquared.toFixed(4)} • حد القبول ≥ ${BRADFORD_QC_MIN_R_SQUARED.toFixed(3)}`,
                en: `R² = ${evalResult.regression.rSquared.toFixed(4)} • Acceptance ≥ ${BRADFORD_QC_MIN_R_SQUARED.toFixed(3)}`,
              }}
            />
          )}

          {/* Reality Bridge (Scene 4 ONLY — locked until submit in Exam Mode) */}
          <BradfordRealityBridgeCard
            lang={language}
            mode={state.mode}
            submitted={state.submitted}
          />
        </main>
      )}

      {/* Recorded Data Overlay Drawer */}
      {showLogDrawer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-2"
          onClick={() => setShowLogDrawer(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'سجل القراءات المسجّلة' : 'Recorded Readings Log'}
              </h3>
              <button
                type="button"
                onClick={() => setShowLogDrawer(false)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1 text-start">{isAr ? 'العينة' : 'Tube'}</th>
                  <th className="py-1 text-center">{renderChemBidi('mg/mL', isAr)}</th>
                  <th className="py-1 text-center">{renderChemBidi('A₅₉₅', isAr)}</th>
                  <th className="py-1 text-end">{isAr ? 'الزمن' : 'Time'}</th>
                </tr>
              </thead>
              <tbody>
                {([...STD_IDS, 'UNK_A', 'UNK_B', 'DIL_B'] as const).map((id) => {
                  const t = state.tubes[id];
                  return (
                    <tr key={id} className="border-b border-slate-100">
                      <td className="py-1.5 font-extrabold text-slate-800" dir="ltr">
                        {t.label}
                      </td>
                      <td className="py-1.5 text-center font-lab-mono" dir="ltr">
                        {id === 'UNK_A' || id === 'UNK_B' || id === 'DIL_B'
                          ? '?'
                          : t.nominalConcMgMl.toFixed(2)}
                      </td>
                      <td className="py-1.5 text-center font-lab-mono font-bold text-blue-800" dir="ltr">
                        {t.recordedA !== null ? t.recordedA.toFixed(3) : '—'}
                      </td>
                      <td className="py-1.5 text-end font-lab-mono text-slate-600" dir="ltr">
                        {formatBradfordClock(t.incubationSec)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Unified LabPad Modal */}
      {showLabPad && (
        <UnifiedLabPadModal
          open={showLabPad}
          onClose={() => setShowLabPad(false)}
          labId="bradford-protein-assay"
          mode={toLabRunMode(state.mode)}
          testId="bradford-labpad-modal"
        />
      )}
    </div>
  );
};

export default BradfordProteinLab;

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Maximize2,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { toLabRunMode, type LabMode } from '../../types/labDiagnostics';
import { LabModeToggle } from '../common/LabModeToggle';
import { GhostDragCue } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import {
  InstantChoiceFeedback,
  LtrToken,
  ProfileMatchMatrix,
  VisualReadLegend,
  type ProfileMatchColumn,
  type ProfileMatchRow,
  type VisualSwatchItem,
} from '../common/TrainingCoachKit';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { ChemPostLabAutopsy, type AutopsyComparisonCard } from '../chem/ChemPrimitives';
import { getSvgPoint } from '../chem/chemEngine';
import {
  AssayTestTubeSVG,
  BenedictScaleLegendSVG,
  BiomoleculesRealityBridgeCard,
  BoilingWaterBathSVG,
  ReagentDropperBottleSVG,
  TestTubeClampSVG,
} from '../chem/BiomoleculesPrimitives';
import {
  BIOMOLECULE_SPECIMENS,
  IDEAL_BENEDICT_BOIL_SECONDS,
  REAGENT_META,
  REQUIRED_BENEDICT_BOIL_SECONDS,
  REQUIRED_SAMPLE_ML,
  TUBE_EXPECTED_REAGENT,
  TUBE_ORDER,
  TRAINING_DEFAULT_SPECIMEN_ID,
  computeBiomoleculesCue,
  createInitialBiomoleculesState,
  evaluateBiomoleculesLab,
  formatTimerClock,
  getSpecimenById,
  resolveTubeVisual,
  selectRandomSpecimenId,
  type BenedictReading,
  type BinaryReading,
  type BiomoleculeReagentId,
  type BiomoleculeSceneId,
  type BiomoleculeSpecimenId,
  type BiomoleculeTubeId,
  type BiomoleculesState,
  type Scene1Anchors,
  type Scene2Anchors,
} from '../chem/biomoleculesEngine';
import { labAudio } from '../../utils/audio';

/* -------------------------------------------------------------------------- */
/* Props & Single-Source-of-Truth SVG Anchors                                 */
/* -------------------------------------------------------------------------- */

export interface BiomoleculesQualitativeLabProps {
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
  muted?: boolean;
  onToggleMute?: () => void;
}

const S1_VIEWBOX = '0 0 420 500';
const S1_ANCHORS: Scene1Anchors = {
  sampleBottle: { x: 82, y: 120 },
  tubes: {
    t1: { x: 75, y: 278 },
    t2: { x: 165, y: 278 },
    t3: { x: 255, y: 278 },
    t4: { x: 345, y: 278 },
  },
  reagents: {
    benedict: { x: 64, y: 428 },
    biuret: { x: 155, y: 428 },
    lugol: { x: 246, y: 428 },
    sudan: { x: 337, y: 428 },
  },
};

const S2_VIEWBOX = '0 0 420 500';
const S2_ANCHORS: Scene2Anchors = {
  clamp: { x: 318, y: 98 },
  bathSlot: { x: 132, y: 112 },
  bathPower: { x: 171, y: 186 },
  tubes: {
    t1: { x: 72, y: 365 },
    t2: { x: 164, y: 365 },
    t3: { x: 256, y: 365 },
    t4: { x: 348, y: 365 },
  },
};

const TUBE_META_LABEL: Record<BiomoleculeTubeId, { code: string; reagent: string }> = {
  t1: { code: 'T1', reagent: 'Benedict' },
  t2: { code: 'T2', reagent: 'Biuret' },
  t3: { code: 'T3', reagent: 'Lugol' },
  t4: { code: 'T4', reagent: 'Sudan III' },
};

const SCENES: readonly { id: BiomoleculeSceneId; ar: string; en: string }[] = [
  { id: 'scene1', ar: '1. التحضير', en: '1. Prep' },
  { id: 'scene2', ar: '2. الغليان والخلط', en: '2. Boil & Mix' },
  { id: 'scene3', ar: '3. القراءة', en: '3. Read' },
  { id: 'scene4', ar: '4. التقرير', en: '4. Report' },
];

type DragItem =
  | { kind: 'sample' }
  | { kind: 'reagent'; reagentId: BiomoleculeReagentId }
  | { kind: 'clamp' }
  | { kind: 'tube'; tubeId: BiomoleculeTubeId }
  | { kind: 'agitate'; tubeId: BiomoleculeTubeId; startX: number; startY: number; lastX: number; lastY: number };

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/* -------------------------------------------------------------------------- */
/* Main Lab Component                                                         */
/* -------------------------------------------------------------------------- */

export const BiomoleculesQualitativeLab: React.FC<BiomoleculesQualitativeLabProps> = ({
  onExit,
  onCompleted,
  muted = false,
  onToggleMute,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diag = useLabDiagnosticsOptional();

  const initialMode: LabMode = diag?.labMode ?? 'training';
  const [state, setState] = useState<BiomoleculesState>(() =>
    createInitialBiomoleculesState(
      initialMode,
      initialMode === 'exam' ? selectRandomSpecimenId() : TRAINING_DEFAULT_SPECIMEN_ID
    )
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [activeReadTube, setActiveReadTube] = useState<BiomoleculeTubeId>('t1');
  const [zoomedTube, setZoomedTube] = useState<BiomoleculeTubeId | null>(null);
  const [cueReplayTick, setCueReplayTick] = useState(0);
  const [toast, setToast] = useState<{ tone: 'ok' | 'warn' | 'info'; text: string } | null>(null);

  // Dragging SVG pointer state (strictly 1:1 coordinate space)
  const s1SvgRef = useRef<SVGSVGElement | null>(null);
  const s2SvgRef = useRef<SVGSVGElement | null>(null);
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [pouringTarget, setPouringTarget] = useState<BiomoleculeTubeId | null>(null);
  const [activeMotion, setActiveMotion] = useState<{ tubeId: BiomoleculeTubeId; angle: number; ox: number; oy: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const completedSentRef = useRef(false);

  const showToast = useCallback((tone: 'ok' | 'warn' | 'info', text: string) => {
    setToast({ tone, text });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync external mode changes cleanly
  const handleModeChange = useCallback((nextMode: LabMode) => {
    completedSentRef.current = false;
    setDragItem(null);
    setDragPos(null);
    setActiveMotion(null);
    setState(
      createInitialBiomoleculesState(
        nextMode,
        nextMode === 'exam' ? selectRandomSpecimenId() : TRAINING_DEFAULT_SPECIMEN_ID
      )
    );
    showToast(
      'info',
      nextMode === 'exam'
        ? isAr
          ? 'وضع الامتحان: عيّنة مجهولة عشوائية بدون تلميحات'
          : 'Exam Mode: Random unknown specimen with zero hints'
        : isAr
          ? 'وضع التدريب: التوجيه التفاعلي مفعّل'
          : 'Training Mode: Guided cues enabled'
    );
  }, [isAr, showToast]);

  const handleReset = useCallback(() => {
    completedSentRef.current = false;
    setDragItem(null);
    setDragPos(null);
    setActiveMotion(null);
    setActiveReadTube('t1');
    setState((prev) =>
      createInitialBiomoleculesState(
        prev.mode,
        prev.mode === 'exam' ? selectRandomSpecimenId() : TRAINING_DEFAULT_SPECIMEN_ID
      )
    );
  }, []);

  const specimen = useMemo(() => getSpecimenById(state.specimenId), [state.specimenId]);

  const tubeVisuals = useMemo(
    () => ({
      t1: resolveTubeVisual(state.tubes.t1, specimen),
      t2: resolveTubeVisual(state.tubes.t2, specimen),
      t3: resolveTubeVisual(state.tubes.t3, specimen),
      t4: resolveTubeVisual(state.tubes.t4, specimen),
    }),
    [state.tubes, specimen]
  );

  // Accelerated boiling water bath timer (rAF loop, ~15× real time → 3:00 in ~12s)
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!state.bathRunning) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastFrameRef.current = null;
      return;
    }

    const tick = (ts: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = ts;
      }
      const dtSec = Math.min(0.1, (ts - lastFrameRef.current) / 1000);
      lastFrameRef.current = ts;

      setState((prev) => {
        if (!prev.bathRunning) return prev;
        const tubeInBath = TUBE_ORDER.find((tid) => prev.tubes[tid].inBath);
        if (!tubeInBath) {
          return { ...prev, bathRunning: false };
        }
        const cur = prev.tubes[tubeInBath];
        const nextBoil = Math.min(IDEAL_BENEDICT_BOIL_SECONDS, cur.boilSeconds + dtSec * 15);
        const finished = nextBoil >= IDEAL_BENEDICT_BOIL_SECONDS;
        return {
          ...prev,
          bathRunning: finished ? false : true,
          tubes: {
            ...prev.tubes,
            [tubeInBath]: {
              ...cur,
              boilSeconds: nextBoil,
              wasHeated: true,
              overheatedWrongTube: tubeInBath !== 't1' ? true : cur.overheatedWrongTube,
            },
          },
        };
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastFrameRef.current = null;
    };
  }, [state.bathRunning]);

  // Compute reactive cue strictly for training mode
  const activeCue = useMemo(
    () => computeBiomoleculesCue(state, S1_ANCHORS, S2_ANCHORS, isAr),
    [state, isAr]
  );

  const s1Ready = useMemo(
    () =>
      TUBE_ORDER.every(
        (tid) => state.tubes[tid].sampleMl >= 1.0 && state.tubes[tid].addedReagents.length > 0
      ),
    [state.tubes]
  );

  const s2Ready = useMemo(() => {
    const t1Ok = !state.tubes.t1.inBath && state.tubes.t1.boilSeconds >= REQUIRED_BENEDICT_BOIL_SECONDS;
    const t2Ok = state.tubes.t2.swirlProgress >= 60;
    const t3Ok = state.tubes.t3.swirlProgress >= 60 || state.tubes.t3.wasHeated;
    const t4Ok = state.tubes.t4.shakeProgress >= 75;
    return t1Ok && t2Ok && t3Ok && t4Ok;
  }, [state.tubes]);

  const allRecorded = useMemo(
    () =>
      state.recorded.benedict !== null &&
      state.recorded.biuret !== null &&
      state.recorded.lugol !== null &&
      state.recorded.sudan !== null,
    [state.recorded]
  );

  const evaluation = useMemo(() => evaluateBiomoleculesLab(state), [state]);

  /* ---------------- Scene 1 Pointer Handlers (1:1 SVG Drag) --------------- */

  const handleS1PointerDown = useCallback(
    (item: DragItem) => (e: React.PointerEvent<SVGGElement>) => {
      e.stopPropagation();
      const svg = s1SvgRef.current;
      if (!svg) return;
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      setDragItem(item);
      setDragPos({ x: pt.x, y: pt.y });
    },
    []
  );

  const handleS1PointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem || !s1SvgRef.current) return;
      const pt = getSvgPoint(s1SvgRef.current, e.clientX, e.clientY);
      setDragPos({ x: pt.x, y: pt.y });
      // Hover detection for live pour preview
      const hovered = TUBE_ORDER.find((tid) => dist(pt, S1_ANCHORS.tubes[tid]) < 48) ?? null;
      setPouringTarget(hovered);
    },
    [dragItem]
  );

  const handleS1PointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem || !s1SvgRef.current) return;
      const pt = getSvgPoint(s1SvgRef.current, e.clientX, e.clientY);
      const targetTube = TUBE_ORDER.find((tid) => dist(pt, S1_ANCHORS.tubes[tid]) < 56) ?? null;

      if (targetTube) {
        if (dragItem.kind === 'sample') {
          setState((prev) => ({
            ...prev,
            tubes: {
              ...prev.tubes,
              [targetTube]: {
                ...prev.tubes[targetTube],
                sampleMl: REQUIRED_SAMPLE_ML,
              },
            },
          }));
          if (!muted) labAudio.playClick?.();
          showToast(
            'ok',
            isAr
              ? `تم صب 2.0 mL من العيّنة في ${targetTube.toUpperCase()}`
              : `Dispensed 2.0 mL sample into ${targetTube.toUpperCase()}`
          );
        } else if (dragItem.kind === 'reagent') {
          const expectedForTube = TUBE_EXPECTED_REAGENT[targetTube];
          const isMatch = expectedForTube === dragItem.reagentId;

          if (state.mode === 'training' && !isMatch) {
            // Training gently redirects mismatched reagent without polluting tube
            showToast(
              'warn',
              isAr
                ? `اسكب ${REAGENT_META[dragItem.reagentId].label} في أنبوب ${REAGENT_META[dragItem.reagentId].tubeId.toUpperCase()} المخصّص له`
                : `Add ${REAGENT_META[dragItem.reagentId].label} to its matching tube ${REAGENT_META[dragItem.reagentId].tubeId.toUpperCase()}`
            );
          } else {
            setState((prev) => {
              const cur = prev.tubes[targetTube];
              const nextReagents = cur.addedReagents.includes(dragItem.reagentId)
                ? cur.addedReagents
                : [...cur.addedReagents, dragItem.reagentId];
              return {
                ...prev,
                tubes: {
                  ...prev.tubes,
                  [targetTube]: {
                    ...cur,
                    addedReagents: nextReagents,
                    dropsAdded: cur.dropsAdded + 5,
                  },
                },
              };
            });
            if (!muted) labAudio.playClick?.();
            if (!isMatch) {
              showToast(
                'warn',
                isAr
                  ? `تمت إضافة ${REAGENT_META[dragItem.reagentId].label} داخل ${targetTube.toUpperCase()}!`
                  : `Added ${REAGENT_META[dragItem.reagentId].label} into ${targetTube.toUpperCase()}!`
              );
            } else {
              showToast(
                'ok',
                isAr
                  ? `أُضيف كاشف ${REAGENT_META[dragItem.reagentId].label} إلى ${targetTube.toUpperCase()}`
                  : `Added ${REAGENT_META[dragItem.reagentId].label} to ${targetTube.toUpperCase()}`
              );
            }
          }
        }
      }

      setDragItem(null);
      setDragPos(null);
      setPouringTarget(null);
    },
    [dragItem, state.mode, muted, isAr, showToast]
  );

  /* ---------------- Scene 2 Pointer Handlers (Clamp/Bath/Swirl/Shake) ----- */

  const handleS2PointerDown = useCallback(
    (item: DragItem) => (e: React.PointerEvent<SVGGElement>) => {
      e.stopPropagation();
      const svg = s2SvgRef.current;
      if (!svg) return;
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const pt = getSvgPoint(svg, e.clientX, e.clientY);
      if (item.kind === 'agitate') {
        setDragItem({ ...item, startX: pt.x, startY: pt.y, lastX: pt.x, lastY: pt.y });
      } else {
        setDragItem(item);
      }
      setDragPos({ x: pt.x, y: pt.y });
    },
    []
  );

  const handleS2PointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem || !s2SvgRef.current) return;
      const pt = getSvgPoint(s2SvgRef.current, e.clientX, e.clientY);
      setDragPos({ x: pt.x, y: pt.y });

      if (dragItem.kind === 'agitate') {
        const dx = Math.abs(pt.x - dragItem.lastX);
        const dy = Math.abs(pt.y - dragItem.lastY);
        const delta = dragItem.tubeId === 't4' ? Math.hypot(dx, dy) : dx * 1.15;

        if (delta > 1.5) {
          const isShake = dragItem.tubeId === 't4';
          setActiveMotion({
            tubeId: dragItem.tubeId,
            angle: isShake ? (pt.x > dragItem.lastX ? 14 : -14) : (pt.x > dragItem.lastX ? 9 : -9),
            ox: isShake ? (pt.x - dragItem.startX) * 0.14 : (pt.x - dragItem.startX) * 0.08,
            oy: isShake ? Math.sin(pt.y * 0.35) * 8 : 0,
          });

          setState((prev) => {
            const cur = prev.tubes[dragItem.tubeId];
            if (isShake) {
              const nextShake = Math.min(100, cur.shakeProgress + delta * 0.72);
              return {
                ...prev,
                tubes: {
                  ...prev.tubes,
                  [dragItem.tubeId]: { ...cur, shakeProgress: nextShake },
                },
              };
            }
            const nextSwirl = Math.min(100, cur.swirlProgress + delta * 0.78);
            return {
              ...prev,
              tubes: {
                ...prev.tubes,
                [dragItem.tubeId]: { ...cur, swirlProgress: nextSwirl },
              },
            };
          });

          setDragItem({ ...dragItem, lastX: pt.x, lastY: pt.y });
        }
      }
    },
    [dragItem]
  );

  const handleS2PointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragItem || !s2SvgRef.current) return;
      const pt = getSvgPoint(s2SvgRef.current, e.clientX, e.clientY);

      if (dragItem.kind === 'clamp') {
        const hitTube = TUBE_ORDER.find((tid) => dist(pt, S2_ANCHORS.tubes[tid]) < 62);
        const bathTube = TUBE_ORDER.find((tid) => state.tubes[tid].inBath);
        const hitBathTube = bathTube && dist(pt, S2_ANCHORS.bathSlot) < 68 ? bathTube : null;
        const chosen = hitBathTube ?? hitTube ?? null;

        if (chosen) {
          setState((prev) => ({ ...prev, clampAttachedTo: chosen }));
          if (!muted) labAudio.playClick?.();
          showToast(
            'ok',
            isAr
              ? `تم تثبيت الملقط على الأنبوب ${chosen.toUpperCase()}`
              : `Clamp attached to tube ${chosen.toUpperCase()}`
          );
        }
      } else if (dragItem.kind === 'tube') {
        const tid = dragItem.tubeId;
        const tube = state.tubes[tid];
        const nearBath = dist(pt, S2_ANCHORS.bathSlot) < 88;
        const nearRack = pt.y > 250;

        if (!tube.inBath && nearBath) {
          const alreadyInBath = TUBE_ORDER.some((id) => state.tubes[id].inBath);
          if (alreadyInBath) {
            showToast(
              'warn',
              isAr ? 'الحمام المائي مشغول بأنبوب آخر' : 'Water bath already holds a tube'
            );
          } else if (state.mode === 'training' && tid !== 't1') {
            showToast(
              'warn',
              isAr
                ? 'فقط أنبوب Benedict (T1) يحتاج الغليان! Lugol يتلاشى بالحرارة.'
                : 'Only T1 (Benedict) should be boiled! Heat fades Lugol.'
            );
          } else if (state.mode === 'training' && state.clampAttachedTo !== tid) {
            showToast(
              'warn',
              isAr
                ? 'ثبّت ملقط الأنابيب الخشبي على عنق الأنبوب أولاً للسلامة الحرارية'
                : 'Attach the wooden clamp to the tube neck first for thermal safety'
            );
          } else {
            const noClamp = state.clampAttachedTo !== tid;
            setState((prev) => ({
              ...prev,
              tubes: {
                ...prev.tubes,
                [tid]: {
                  ...prev.tubes[tid],
                  inBath: true,
                  heatedWithoutClamp: noClamp || prev.tubes[tid].heatedWithoutClamp,
                  overheatedWrongTube: tid !== 't1' ? true : prev.tubes[tid].overheatedWrongTube,
                  wasHeated: tid !== 't1' ? true : prev.tubes[tid].wasHeated,
                },
              },
            }));
            if (noClamp) {
              showToast(
                'warn',
                isAr
                  ? 'تحذير سلامة حرارية: وضعت الأنبوب دون ملقط!'
                  : 'Thermal safety error: placed tube without clamp!'
              );
            } else if (tid === 't3') {
              showToast(
                'warn',
                isAr
                  ? 'انتبه! تسخين Lugol يفكك حلزون الأميلوز فيبهت اللون!'
                  : 'Caution! Heating Lugol fades the blue-black starch complex!'
              );
            } else {
              showToast(
                'ok',
                isAr
                  ? 'وُضع الأنبوب في الحمام المائي — اضغط START على الجهاز'
                  : 'Tube seated in water bath — tap on-device START pad'
              );
            }
          }
        } else if (tube.inBath && nearRack) {
          const noClamp = state.clampAttachedTo !== tid;
          setState((prev) => ({
            ...prev,
            bathRunning: false,
            tubes: {
              ...prev.tubes,
              [tid]: {
                ...prev.tubes[tid],
                inBath: false,
                removedWithoutClamp: noClamp && prev.tubes[tid].boilSeconds >= 30
                  ? true
                  : prev.tubes[tid].removedWithoutClamp,
              },
            },
          }));
          if (!muted) labAudio.playClick?.();
          showToast(
            noClamp && tube.boilSeconds >= 30 ? 'warn' : 'ok',
            noClamp && tube.boilSeconds >= 30
              ? isAr
                ? 'تحذير: رفعت أنبوباً ساخناً بدون ملقط!'
                : 'Safety warning: removed hot tube bare-handed!'
              : isAr
                ? `أُعيد الأنبوب ${tid.toUpperCase()} إلى الحامل`
                : `Returned ${tid.toUpperCase()} to the rack`
          );
        }
      }

      setDragItem(null);
      setDragPos(null);
      setActiveMotion(null);
    },
    [dragItem, state.tubes, state.clampAttachedTo, state.mode, muted, isAr, showToast]
  );

  const toggleBathPower = useCallback(() => {
    const inside = TUBE_ORDER.find((tid) => state.tubes[tid].inBath);
    if (!inside) {
      showToast(
        'warn',
        isAr
          ? 'ضع أنبوب Benedict (T1) في الحمام المائي أولاً'
          : 'Place tube T1 (Benedict) inside the bath first'
      );
      return;
    }
    if (!muted) labAudio.playClick?.();
    setState((prev) => {
      if (prev.bathRunning) return { ...prev, bathRunning: false };
      if (prev.tubes[inside].boilSeconds >= IDEAL_BENEDICT_BOIL_SECONDS) {
        return prev;
      }
      return { ...prev, bathRunning: true };
    });
  }, [state.tubes, muted, isAr, showToast]);

  const handleSubmitFinal = useCallback(() => {
    if (!allRecorded || !state.selectedSpecimenGuess) {
      showToast(
        'warn',
        isAr
          ? 'سجّل قراءات الكواشف الأربعة واختر هوية العيّنة المجهولة أولاً'
          : 'Record all 4 assay readings and choose the unknown specimen first'
      );
      return;
    }
    const nextState: BiomoleculesState = { ...state, submitted: true, scene: 'scene4' };
    const result = evaluateBiomoleculesLab(nextState);
    setState(nextState);
    if (!completedSentRef.current) {
      completedSentRef.current = true;
      onCompleted?.(result.score, result.passed);
    }
    if (!muted) labAudio.playClick?.();
  }, [allRecorded, state, isAr, showToast, onCompleted, muted]);

  /* ---------------- Scene 3 Training Coach Data (Dynamic) ----------------- */

  const activeReagentId = TUBE_EXPECTED_REAGENT[activeReadTube];
  const activeVisual = tubeVisuals[activeReadTube];

  const legendSwatches = useMemo<VisualSwatchItem[]>(() => {
    if (activeReagentId === 'benedict') {
      return [
        {
          id: 'neg',
          color: '#0284C7',
          badge: <LtrToken>−</LtrToken>,
          label: isAr ? (
            <>
              أزرق (<LtrToken>0%</LtrToken>)
            </>
          ) : (
            'Blue (0%)'
          ),
        },
        { id: 'p1', color: '#16A34A', badge: '+', label: isAr ? 'أخضر (قليل)' : 'Green (trace)' },
        { id: 'p2', color: '#EA580C', badge: '++', label: isAr ? 'أصفر/برتقالي' : 'Yellow/Orange' },
        { id: 'p3', color: '#DC2626', badge: '+++', label: isAr ? 'قرميدي Cu₂O' : 'Brick-red Cu₂O' },
      ];
    }
    if (activeReagentId === 'biuret') {
      return [
        { id: 'neg', color: '#60A5FA', badge: '−', label: isAr ? 'أزرق فاتح (لا بروتين)' : 'Light blue (no protein)' },
        { id: 'pos', color: '#7C3AED', badge: '+', label: isAr ? 'بنفسجي (≥ 2 ببتيد)' : 'Violet (≥ 2 bonds)' },
      ];
    }
    if (activeReagentId === 'lugol') {
      return [
        { id: 'neg', color: '#B45309', badge: '−', label: isAr ? 'كهرماني (لا نشاء)' : 'Amber (no starch)' },
        { id: 'pos', color: '#1E1B4B', badge: '+', label: isAr ? 'أزرق-أسود (أميلوز)' : 'Blue-black (amylose)' },
      ];
    }
    return [
      { id: 'neg', color: '#FB923C', badge: '−', label: isAr ? 'برتقالي متجانس' : 'Uniform pale orange' },
      { id: 'pos', color: '#DC2626', badge: '+', label: isAr ? 'حلقة حمراء علوية' : 'Floating red-orange ring' },
    ];
  }, [activeReagentId, isAr]);

  const currentRecordedValue = state.recorded[activeReagentId];
  const expectedCurrentValue = specimen.expected[activeReagentId];

  const matrixColumns = useMemo<ProfileMatchColumn[]>(
    () => [
      { key: 'benedict', label: 'Ben', recordedValue: state.recorded.benedict },
      { key: 'biuret', label: 'Biu', recordedValue: state.recorded.biuret },
      { key: 'lugol', label: 'Lug', recordedValue: state.recorded.lugol },
      { key: 'sudan', label: 'Sud', recordedValue: state.recorded.sudan },
    ],
    [state.recorded]
  );

  const matrixRows = useMemo<ProfileMatchRow[]>(
    () =>
      BIOMOLECULE_SPECIMENS.map((sp) => ({
        id: sp.id,
        name: isAr ? sp.name.ar : sp.name.en,
        expectedValues: {
          benedict: sp.expected.benedict,
          biuret: sp.expected.biuret,
          lugol: sp.expected.lugol,
          sudan: sp.expected.sudan,
        },
      })),
    [isAr]
  );

  const autopsyCards = useMemo<AutopsyComparisonCard[]>(() => {
    const guessSpec = state.selectedSpecimenGuess
      ? getSpecimenById(state.selectedSpecimenGuess)
      : null;
    const boilOk = state.tubes.t1.boilSeconds >= REQUIRED_BENEDICT_BOIL_SECONDS;
    return [
      {
        labelAr: 'زمن غليان Benedict',
        labelEn: 'Benedict Boil Time',
        targetFormatted: '3:00 min',
        actualFormatted: `${formatTimerClock(state.tubes.t1.boilSeconds)} min`,
        errorPct: boilOk ? 0 : Math.round(((180 - state.tubes.t1.boilSeconds) / 180) * 100),
        inSpec: boilOk,
      },
      {
        labelAr: 'القراءات الصحيحة',
        labelEn: 'Accurate Readings',
        targetFormatted: '4 / 4',
        actualFormatted: `${evaluation.readingsCorrect} / 4`,
        errorPct: Math.round(((4 - evaluation.readingsCorrect) / 4) * 100),
        inSpec: evaluation.readingsCorrect === 4,
      },
      {
        labelAr: 'هوية العيّنة المجهولة',
        labelEn: 'Identified Specimen',
        targetFormatted: isAr ? specimen.name.ar : specimen.name.en,
        actualFormatted: guessSpec ? (isAr ? guessSpec.name.ar : guessSpec.name.en) : '—',
        errorPct: evaluation.specimenCorrect ? 0 : 100,
        inSpec: evaluation.specimenCorrect,
      },
    ];
  }, [state.selectedSpecimenGuess, state.tubes.t1.boilSeconds, evaluation, specimen, isAr]);

  const benchBathTube = TUBE_ORDER.find((tid) => state.tubes[tid].inBath) ?? null;

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  const isScrollScene = state.scene === 'scene4';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`h-[100dvh] flex flex-col bg-slate-50 text-slate-900 select-none ${
        isScrollScene ? 'overflow-hidden' : 'overflow-hidden'
      }`}
    >
      {/* Compact Header */}
      <header className="shrink-0 h-12 bg-white border-b border-slate-200 px-2 sm:px-4 flex items-center justify-between gap-1.5 z-20">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'عودة' : 'Back'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-black truncate leading-tight">
              {isAr ? 'الجزيئات الحيوية' : 'Biomolecules'}
            </h1>
            <p className="text-[11px] font-bold text-slate-500 truncate leading-tight">
              <LtrToken>Benedict • Biuret • Lugol • Sudan III</LtrToken>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <LabModeToggle
            labMode={state.mode}
            onLabModeChange={handleModeChange}
            compact
            hideCalculatorButton
          />
          <button
            type="button"
            onClick={() => setLabPadOpen(true)}
            aria-label="LabPad"
            className="h-8 px-2 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            aria-label={isAr ? 'إعادة ضبط' : 'Reset'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Compact 4-Scene Step Bar */}
      <nav
        aria-label={isAr ? 'مراحل التجربة' : 'Experiment stages'}
        className="shrink-0 bg-white border-b border-slate-200 px-2 py-1 flex items-center gap-1"
      >
        {SCENES.map((sc, idx) => {
          const active = state.scene === sc.id;
          const locked = sc.id === 'scene4' && !state.submitted;
          return (
            <button
              key={sc.id}
              type="button"
              disabled={locked}
              onClick={() => setState((prev) => ({ ...prev, scene: sc.id }))}
              className={`flex-1 h-7 rounded-lg text-[10px] sm:text-[11px] font-extrabold transition-colors truncate px-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {idx === 0 || idx === 1 || idx === 2 || idx === 3
                ? isAr
                  ? sc.ar
                  : sc.en
                : sc.en}
            </button>
          );
        })}
      </nav>

      {/* Transient non-blocking feedback pill */}
      {toast && (
        <div className="shrink-0 px-2 pt-1.5 z-10 pointer-events-none">
          <div
            role="status"
            className={`max-w-lg mx-auto rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs border ${
              toast.tone === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : toast.tone === 'warn'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            {toast.tone === 'warn' ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* ---------------- SCENE 1: PREP TUBES & REAGENTS (SVG) -------------- */}
      {state.scene === 'scene1' && (
        <>
          <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-1.5 py-1 overflow-hidden relative">
            <svg
              ref={s1SvgRef}
              viewBox={S1_VIEWBOX}
              direction="ltr"
              className="w-full h-full max-w-[460px] select-none"
              style={{ touchAction: 'none', userSelect: 'none' }}
              onPointerMove={handleS1PointerMove}
              onPointerUp={handleS1PointerUp}
              onPointerCancel={handleS1PointerUp}
            >
              {/* Crisp Lab Bench Surface */}
              <rect x="0" y="0" width="420" height="500" rx="18" fill="#F1F5F9" />
              <rect x="12" y="210" width="396" height="145" rx="14" fill="#E2E8F0" opacity="0.55" />
              <line x1="12" y1="354" x2="408" y2="354" stroke="#94A3B8" strokeWidth="2" />
              <line x1="12" y1="478" x2="408" y2="478" stroke="#CBD5E1" strokeWidth="2" />

              {/* Top Shelf Label & Optional dH2O Negative Control (Training Only) */}
              <text x="210" y="26" textAnchor="middle" fontSize="10" fontWeight="900" fill="#475569">
                {isAr ? 'العيّنة المجهولة • اسكب 2.0 mL في كل أنبوب' : 'UNKNOWN SAMPLE • POUR 2.0 mL INTO EACH TUBE'}
              </text>

              {state.mode === 'training' && (
                <g
                  transform="translate(328, 108)"
                  onClick={() => setState((p) => ({ ...p, showNegativeRef: !p.showNegativeRef }))}
                  style={{ cursor: 'pointer' }}
                  role="button"
                  aria-label="Toggle negative water control"
                >
                  <rect
                    x="-68"
                    y="-32"
                    width="136"
                    height="64"
                    rx="12"
                    fill={state.showNegativeRef ? '#ECFDF5' : '#FFFFFF'}
                    stroke={state.showNegativeRef ? '#059669' : '#CBD5E1'}
                    strokeWidth="1.8"
                  />
                  <text x="0" y="-12" textAnchor="middle" fontSize="8.2" fontWeight="900" fill="#0F172A">
                    {isAr ? 'شاهد سالب (dH₂O)' : 'Negative Ctrl (dH₂O)'}
                  </text>
                  {state.showNegativeRef ? (
                    <g transform="translate(0, 12)">
                      <rect x="-46" y="-10" width="16" height="18" rx="4" fill="#0284C7" />
                      <rect x="-20" y="-10" width="16" height="18" rx="4" fill="#60A5FA" />
                      <rect x="6" y="-10" width="16" height="18" rx="4" fill="#B45309" />
                      <rect x="32" y="-10" width="16" height="18" rx="4" fill="#FB923C" />
                    </g>
                  ) : (
                    <text x="0" y="12" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0284C7">
                      {isAr ? 'اضغط للمقارنة' : 'Tap to preview'}
                    </text>
                  )}
                </g>
              )}

              {/* Metallic 4-Tube Bench Rack */}
              <g pointerEvents="none">
                <rect x="30" y="330" width="360" height="18" rx="6" fill="#334155" />
                <rect x="34" y="252" width="352" height="11" rx="4" fill="#64748B" />
                <rect x="38" y="252" width="10" height="82" fill="#475569" />
                <rect x="372" y="252" width="10" height="82" fill="#475569" />
              </g>

              {/* 4 Assay Tubes (T1..T4) */}
              {TUBE_ORDER.map((tid) => {
                const pos = S1_ANCHORS.tubes[tid];
                const t = state.tubes[tid];
                const vis = tubeVisuals[tid];
                const meta = TUBE_META_LABEL[tid];
                return (
                  <AssayTestTubeSVG
                    key={tid}
                    id={tid}
                    x={pos.x}
                    y={pos.y}
                    sampleMl={t.sampleMl}
                    visual={vis}
                    label={meta.code}
                    reagentHint={meta.reagent}
                    hasStopper={tid === 't4'}
                    stopperOn={tid === 't4' && t.addedReagents.length > 0}
                    highlighted={pouringTarget === tid}
                  />
                );
              })}

              {/* Unknown Sample Bottle (stationary home or dragged 1:1) */}
              {(() => {
                const isDragging = dragItem?.kind === 'sample';
                const bx = isDragging && dragPos ? dragPos.x : S1_ANCHORS.sampleBottle.x;
                const by = isDragging && dragPos ? dragPos.y : S1_ANCHORS.sampleBottle.y;
                const isPouring = isDragging && pouringTarget !== null;
                return (
                  <g
                    data-testid="bio-unknown-bottle"
                    transform={`translate(${bx}, ${by}) rotate(${isPouring ? 34 : 0}) scale(${isDragging ? 1.06 : 1})`}
                    onPointerDown={handleS1PointerDown({ kind: 'sample' })}
                    style={{ cursor: 'grab' }}
                    role="button"
                    aria-label="Unknown sample bottle"
                  >
                    {isPouring && (
                      <line x1="20" y1="-26" x2="36" y2="54" stroke="#38BDF8" strokeWidth="4.5" strokeLinecap="round" opacity="0.8">
                        <animate attributeName="stroke-dasharray" values="4 4;8 2" dur="0.35s" repeatCount="indefinite" />
                      </line>
                    )}
                    <ellipse cx="0" cy="48" rx="30" ry="6" fill="rgba(15,23,42,0.14)" opacity={isDragging ? 0 : 1} />
                    {/* Cap */}
                    <rect x="-15" y="-52" width="30" height="14" rx="4" fill="#0F172A" />
                    {/* Bottle Body */}
                    <path
                      d="M -15,-38 L 15,-38 L 28,-12 L 28,40 A 7,7 0 0 1 21,47 L -21,47 A 7,7 0 0 1 -28,40 L -28,-12 Z"
                      fill="#F8FAFC"
                      stroke="#334155"
                      strokeWidth="2"
                    />
                    <rect x="-25" y="-2" width="50" height="45" rx="5" fill="#E0F2FE" opacity="0.88" />
                    <rect x="-23" y="4" width="46" height="32" rx="4" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.5" />
                    <text x="0" y="18" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#0F172A">
                      {isAr ? 'عيّنة مجهولة' : 'UNKNOWN'}
                    </text>
                    <text x="0" y="30" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#0284C7" direction="ltr">
                      2.0 mL / tube
                    </text>
                  </g>
                );
              })()}

              {/* Reagent Dropper Rack Label */}
              <text x="210" y="374" textAnchor="middle" fontSize="9.2" fontWeight="900" fill="#334155">
                {isAr ? 'كواشف التحليل • اسحب القطّارة للأنبوب المناسب' : 'ASSAY REAGENTS • DRAG DROPPER TO TUBE'}
              </text>

              {/* 4 Reagent Dropper Bottles (render dragged bottle last for z-order!) */}
              {(['benedict', 'biuret', 'lugol', 'sudan'] as BiomoleculeReagentId[])
                .sort((a, b) => {
                  const da = dragItem?.kind === 'reagent' && dragItem.reagentId === a ? 1 : 0;
                  const db = dragItem?.kind === 'reagent' && dragItem.reagentId === b ? 1 : 0;
                  return da - db;
                })
                .map((rid) => {
                  const isDragging = dragItem?.kind === 'reagent' && dragItem.reagentId === rid;
                  const pos = isDragging && dragPos ? dragPos : S1_ANCHORS.reagents[rid];
                  const done = state.tubes[REAGENT_META[rid].tubeId].addedReagents.includes(rid);
                  return (
                    <ReagentDropperBottleSVG
                      key={rid}
                      reagentId={rid}
                      x={pos.x}
                      y={pos.y}
                      dragging={isDragging}
                      pouring={isDragging && pouringTarget !== null}
                      completed={done}
                      onPointerDown={handleS1PointerDown({ kind: 'reagent', reagentId: rid })}
                    />
                  );
                })}

              {/* Ghost Drag Cue strictly in Training Mode */}
              {activeCue && state.mode === 'training' && !dragItem && (
                <GhostDragCue
                  active={true}
                  from={activeCue.from}
                  to={activeCue.to}
                  actionType={activeCue.actionType}
                  targetLabel={activeCue.targetLabel}
                  stepKey={activeCue.stepId}
                  forceShowTrigger={cueReplayTick}
                  labelDir={isAr ? 'rtl' : 'ltr'}
                  idleDelayMs={6000}
                />
              )}
            </svg>
          </main>

          <PinnedStepBanner
            mode={state.mode}
            isAr={isAr}
            tone={s1Ready ? 'emerald' : 'sky'}
            instruction={
              activeCue?.instruction ??
              (s1Ready
                ? isAr
                  ? 'اكتمل تحضير الأنابيب الأربعة! انتقل إلى الغليان والخلط.'
                  : 'All 4 tubes prepared! Continue to Boiling & Mixing.'
                : isAr
                  ? 'أضف العيّنة والكواشف بحرية إلى الأنابيب T1–T4.'
                  : 'Dispense sample & reagents freely into tubes T1–T4.')
            }
            onShowMe={() => setCueReplayTick((n) => n + 1)}
            rightSlot={
              (s1Ready || state.mode === 'exam') && (
                <button
                  type="button"
                  data-testid="bio-to-scene2-btn"
                  onClick={() => setState((p) => ({ ...p, scene: 'scene2' }))}
                  className="h-6 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>{isAr ? 'التالي ←' : 'Next →'}</span>
                </button>
              )
            }
          />
        </>
      )}

      {/* ---------------- SCENE 2: WATER BATH, CLAMP, SWIRL & SHAKE --------- */}
      {state.scene === 'scene2' && (
        <>
          <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-1.5 py-1 overflow-hidden relative">
            <svg
              ref={s2SvgRef}
              viewBox={S2_VIEWBOX}
              direction="ltr"
              className="w-full h-full max-w-[460px] select-none"
              style={{ touchAction: 'none', userSelect: 'none' }}
              onPointerMove={handleS2PointerMove}
              onPointerUp={handleS2PointerUp}
              onPointerCancel={handleS2PointerUp}
            >
              <rect x="0" y="0" width="420" height="500" rx="18" fill="#F1F5F9" />
              {/* Subtle benchtop divider */}
              <rect x="14" y="232" width="392" height="10" rx="5" fill="#CBD5E1" />
              <line x1="14" y1="448" x2="406" y2="448" stroke="#94A3B8" strokeWidth="2" />

              {/* Boiling Water Bath (left upper bench) */}
              <BoilingWaterBathSVG
                x={132}
                y={104}
                tempC={state.bathTempC}
                boilSeconds={state.tubes[benchBathTube ?? 't1'].boilSeconds}
                running={state.bathRunning}
                hasTubeInside={benchBathTube !== null}
                dropHighlight={dragItem?.kind === 'tube'}
                isAr={isAr}
                onTogglePower={toggleBathPower}
              />

              {/* Tube currently seated inside boiling bath */}
              {benchBathTube && !(dragItem?.kind === 'tube' && dragItem.tubeId === benchBathTube) && (
                <AssayTestTubeSVG
                  id={benchBathTube}
                  x={132}
                  y={96}
                  scale={0.86}
                  sampleMl={state.tubes[benchBathTube].sampleMl}
                  visual={tubeVisuals[benchBathTube]}
                  label={TUBE_META_LABEL[benchBathTube].code}
                  boiling={state.bathRunning}
                  showBadge={false}
                  onPointerDown={handleS2PointerDown({ kind: 'tube', tubeId: benchBathTube })}
                />
              )}

              {/* Safety card / Clamp shelf (right upper bench) */}
              <g pointerEvents="none">
                <rect x="242" y="42" width="154" height="148" rx="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
                <text x="319" y="62" textAnchor="middle" fontSize="9" fontWeight="900" fill="#0F172A">
                  {isAr ? 'أداة السلامة الحرارية' : 'THERMAL SAFETY TOOL'}
                </text>
                <text x="319" y="138" textAnchor="middle" fontSize="7.6" fontWeight="800" fill="#64748B">
                  {isAr ? 'T1 فقط يغلي • لا تسخّن Lugol' : 'Boil T1 only • Keep Lugol cool'}
                </text>
                <text x="319" y="158" textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#0284C7">
                  {isAr ? 'اسحب أفقياً لتدوير T2 و T3' : 'Swipe L/R to swirl T2 & T3'}
                </text>
                <text x="319" y="174" textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#DC2626">
                  {isAr ? 'رجّ T4 (Sudan III) بقوة!' : 'Shake T4 (Sudan III) briskly!'}
                </text>
              </g>

              {/* Foreground rack frame */}
              <g pointerEvents="none">
                <rect x="26" y="418" width="368" height="18" rx="6" fill="#334155" />
                <rect x="30" y="340" width="360" height="10" rx="4" fill="#64748B" />
              </g>

              {/* Rack Tubes (T1..T4) */}
              {TUBE_ORDER.map((tid) => {
                const t = state.tubes[tid];
                if (t.inBath && !(dragItem?.kind === 'tube' && dragItem.tubeId === tid)) return null;
                const isDragged = dragItem?.kind === 'tube' && dragItem.tubeId === tid;
                const pos = isDragged && dragPos ? dragPos : S2_ANCHORS.tubes[tid];
                const motion = activeMotion?.tubeId === tid ? activeMotion : null;
                const progress =
                  tid === 't1'
                    ? Math.round((t.boilSeconds / IDEAL_BENEDICT_BOIL_SECONDS) * 100)
                    : tid === 't4'
                      ? Math.round(t.shakeProgress)
                      : Math.round(t.swirlProgress);

                return (
                  <g key={tid}>
                    <AssayTestTubeSVG
                      id={tid}
                      x={pos.x}
                      y={pos.y}
                      sampleMl={t.sampleMl}
                      visual={tubeVisuals[tid]}
                      label={TUBE_META_LABEL[tid].code}
                      reagentHint={
                        tid === 't1'
                          ? `${formatTimerClock(t.boilSeconds)}`
                          : `${Math.min(100, progress)}%`
                      }
                      hasStopper={tid === 't4'}
                      stopperOn={tid === 't4'}
                      swirlAngleDeg={motion?.angle ?? 0}
                      shakeOffsetX={motion?.ox ?? 0}
                      shakeOffsetY={motion?.oy ?? 0}
                      onPointerDown={handleS2PointerDown(
                        tid === 't1' || state.mode === 'exam' && dist(S2_ANCHORS.tubes[tid], pos) >= 0 && state.clampAttachedTo === tid
                          ? { kind: 'tube', tubeId: tid }
                          : { kind: 'agitate', tubeId: tid, startX: pos.x, startY: pos.y, lastX: pos.x, lastY: pos.y }
                      )}
                    />
                    {/* Small inline progress pill directly under tube */}
                    <rect x={pos.x - 24} y={454} width="48" height="6" rx="3" fill="#CBD5E1" pointerEvents="none" />
                    <rect
                      x={pos.x - 24}
                      y={454}
                      width={Math.min(48, (Math.max(0, progress) / 100) * 48)}
                      height="6"
                      rx="3"
                      fill={progress >= 75 ? '#059669' : '#0284C7'}
                      pointerEvents="none"
                    />
                    {/* Allow dragging ANY tube in exam mode into the bath via its neck ring */}
                    {state.mode === 'exam' && tid !== 't1' && !t.inBath && (
                      <circle
                        cx={pos.x}
                        cy={pos.y - 54}
                        r="14"
                        fill="transparent"
                        style={{ cursor: 'grab' }}
                        onPointerDown={handleS2PointerDown({ kind: 'tube', tubeId: tid })}
                      />
                    )}
                  </g>
                );
              })}

              {/* Wooden Test-Tube Clamp (home, attached to tube neck, or dragged 1:1) */}
              {(() => {
                const isDragging = dragItem?.kind === 'clamp';
                let cx = S2_ANCHORS.clamp.x;
                let cy = S2_ANCHORS.clamp.y;
                if (isDragging && dragPos) {
                  cx = dragPos.x;
                  cy = dragPos.y;
                } else if (state.clampAttachedTo) {
                  const att = state.clampAttachedTo;
                  if (dragItem?.kind === 'tube' && dragItem.tubeId === att && dragPos) {
                    cx = dragPos.x + 18;
                    cy = dragPos.y - 34;
                  } else if (state.tubes[att].inBath) {
                    cx = 150;
                    cy = 62;
                  } else {
                    cx = S2_ANCHORS.tubes[att].x + 18;
                    cy = S2_ANCHORS.tubes[att].y - 36;
                  }
                }
                return (
                  <TestTubeClampSVG
                    x={cx}
                    y={cy}
                    attached={Boolean(state.clampAttachedTo && !isDragging)}
                    dragging={isDragging}
                    onPointerDown={handleS2PointerDown({ kind: 'clamp' })}
                  />
                );
              })()}

              {/* Ghost Drag Cue strictly in Training Mode */}
              {activeCue && state.mode === 'training' && !dragItem && (
                <GhostDragCue
                  active={true}
                  from={activeCue.from}
                  to={activeCue.to}
                  actionType={activeCue.actionType}
                  targetLabel={activeCue.targetLabel}
                  stepKey={activeCue.stepId}
                  forceShowTrigger={cueReplayTick}
                  labelDir={isAr ? 'rtl' : 'ltr'}
                  idleDelayMs={6000}
                />
              )}
            </svg>
          </main>

          <PinnedStepBanner
            mode={state.mode}
            isAr={isAr}
            tone={s2Ready ? 'emerald' : 'sky'}
            instruction={
              activeCue?.instruction ??
              (s2Ready
                ? isAr
                  ? 'التفاعلات مكتملة! انتقل لقراءة النتائج.'
                  : 'All reactions complete! Proceed to Read & Identify.'
                : isAr
                  ? 'نفّذ الغليان والتدوير والرجّ وفق البروتوكول.'
                  : 'Boil, swirl, and shake tubes according to protocol.')
            }
            onShowMe={() => setCueReplayTick((n) => n + 1)}
            rightSlot={
              (s2Ready || state.mode === 'exam') && (
                <button
                  type="button"
                  data-testid="bio-to-scene3-btn"
                  onClick={() => setState((p) => ({ ...p, scene: 'scene3' }))}
                  className="h-6 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>{isAr ? 'التالي ←' : 'Next →'}</span>
                </button>
              )
            }
          />
        </>
      )}

      {/* ---------------- SCENE 3: READ, COMPARE & IDENTIFY ----------------- */}
      {state.scene === 'scene3' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2 space-y-2 max-w-2xl mx-auto w-full">
          {/* 4-Tube Selector Strip */}
          <div className="grid grid-cols-4 gap-1.5">
            {TUBE_ORDER.map((tid) => {
              const rid = TUBE_EXPECTED_REAGENT[tid];
              const rec = state.recorded[rid];
              const active = activeReadTube === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setActiveReadTube(tid)}
                  className={`rounded-xl border px-1 py-1.5 text-center transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                      : rec !== null
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-black">
                    <LtrToken>{TUBE_META_LABEL[tid].code}</LtrToken>
                  </div>
                  <div className="text-[8.5px] font-bold truncate opacity-85">
                    <LtrToken>{TUBE_META_LABEL[tid].reagent}</LtrToken>
                  </div>
                  <div className="text-[9.5px] font-lab-mono font-black mt-0.5">
                    <LtrToken>{rec === null ? '?' : rec === '-' ? '−' : rec}</LtrToken>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inspect + Record Split Card */}
          <section className="rounded-2xl bg-white border border-slate-200 p-2.5 grid grid-cols-[118px_1fr] gap-2.5 items-center shadow-2xs">
            <div className="relative rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center py-1.5">
              <svg viewBox="0 0 88 128" className="w-[82px] h-[116px]" direction="ltr">
                <AssayTestTubeSVG
                  id={activeReadTube}
                  x={44}
                  y={70}
                  scale={0.92}
                  sampleMl={state.tubes[activeReadTube].sampleMl}
                  visual={activeVisual}
                  label={TUBE_META_LABEL[activeReadTube].code}
                  hasStopper={activeReadTube === 't4'}
                  stopperOn={activeReadTube === 't4'}
                  showBadge={false}
                />
              </svg>
              <button
                type="button"
                onClick={() => setZoomedTube(activeReadTube)}
                className="inline-flex items-center gap-1 rounded-full bg-slate-900/90 text-white px-2 py-0.5 text-[9px] font-extrabold cursor-pointer"
              >
                <Maximize2 className="w-2.5 h-2.5" />
                <span>{isAr ? 'تكبير' : 'Zoom'}</span>
              </button>
            </div>

            <div className="space-y-2 min-w-0">
              <div>
                <h2 className="text-xs font-black text-slate-900 flex items-center gap-1">
                  <FlaskConical className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <LtrToken>{REAGENT_META[activeReagentId].label}</LtrToken>
                  <span className="text-slate-500 font-bold text-[10.5px]">
                    ({isAr ? REAGENT_META[activeReagentId].shortAr : TUBE_META_LABEL[activeReadTube].code})
                  </span>
                </h2>
                <p className="text-[10px] font-bold text-slate-600">
                  {isAr ? activeVisual.labelAr : activeVisual.labelEn}
                </p>
              </div>

              {/* Reading Toggle Buttons */}
              <div className="flex flex-wrap gap-1.5">
                {activeReagentId === 'benedict'
                  ? (['-', '+', '++', '+++'] as BenedictReading[]).map((val) => {
                      const sel = state.recorded.benedict === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            setState((p) => ({
                              ...p,
                              recorded: { ...p.recorded, benedict: val },
                            }))
                          }
                          className={`flex-1 min-w-[42px] h-8 rounded-lg border text-xs font-black cursor-pointer transition-colors ${
                            sel
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-300'
                          }`}
                        >
                          <LtrToken>{val === '-' ? '−' : val}</LtrToken>
                        </button>
                      );
                    })
                  : (['+', '-'] as BinaryReading[]).map((val) => {
                      const sel = state.recorded[activeReagentId] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            setState((p) => ({
                              ...p,
                              recorded: { ...p.recorded, [activeReagentId]: val },
                            }))
                          }
                          className={`flex-1 h-8 rounded-lg border text-xs font-black cursor-pointer transition-colors ${
                            sel
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-300'
                          }`}
                        >
                          <LtrToken>{val === '-' ? '−' : val}</LtrToken>
                        </button>
                      );
                    })}
              </div>

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const idx = TUBE_ORDER.indexOf(activeReadTube);
                    setActiveReadTube(TUBE_ORDER[(idx + 1) % TUBE_ORDER.length]);
                  }}
                  className="text-[10px] font-extrabold text-sky-700 hover:underline cursor-pointer"
                >
                  {isAr ? 'الأنبوب التالي ←' : 'Next tube →'}
                </button>
              </div>
            </div>
          </section>

          {/* Reused TrainingCoachKit (STRICTLY returns null in Exam Mode!) */}
          {activeReagentId === 'benedict' && state.mode === 'training' && (
            <div className="rounded-xl bg-white border border-slate-200 p-1.5">
              <BenedictScaleLegendSVG isAr={isAr} />
            </div>
          )}

          <VisualReadLegend
            mode={state.mode}
            isAr={isAr}
            swatches={legendSwatches}
            layout="row"
            whyLabel={isAr ? '؟ المبدأ الكيميائي' : 'Why does it change?'}
            whyText={
              isAr
                ? REAGENT_META[activeReagentId].principle.ar
                : REAGENT_META[activeReagentId].principle.en
            }
          />

          {currentRecordedValue !== null && (
            <InstantChoiceFeedback
              mode={state.mode}
              tone={currentRecordedValue === expectedCurrentValue ? 'ok' : 'warn'}
              message={
                currentRecordedValue === expectedCurrentValue
                  ? isAr
                    ? `قراءة ممتازة! (${expectedCurrentValue === '-' ? '−' : expectedCurrentValue}) مطابقة للون الأنبوب.`
                    : `Great read! (${expectedCurrentValue}) matches the tube appearance.`
                  : isAr
                    ? `راجع لون الأنبوب مجدداً: القراءة الظاهرة هي (${expectedCurrentValue === '-' ? '−' : expectedCurrentValue}).`
                    : `Double-check the tube color: observed reading is (${expectedCurrentValue}).`
              }
            />
          )}

          <ProfileMatchMatrix
            mode={state.mode}
            isAr={isAr}
            title={isAr ? '؟ كيف أحدّد العيّنة المجهولة؟' : 'How do I identify the unknown sample?'}
            candidateHeader={isAr ? 'العيّنة' : 'Sample'}
            columns={matrixColumns}
            rows={matrixRows}
            selectedRowId={state.selectedSpecimenGuess}
            onSelectRow={(id) =>
              setState((p) => ({ ...p, selectedSpecimenGuess: id as BiomoleculeSpecimenId }))
            }
          />

          {/* Unknown Specimen Picker & Final Submit */}
          <section className="rounded-2xl bg-white border border-slate-200 p-2.5 space-y-2">
            <h3 className="text-xs font-black text-slate-900">
              {isAr ? 'حدّد هوية العيّنة المجهولة:' : 'Identify the Unknown Specimen:'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {BIOMOLECULE_SPECIMENS.map((sp) => {
                const chosen = state.selectedSpecimenGuess === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setState((p) => ({ ...p, selectedSpecimenGuess: sp.id }))}
                    className={`rounded-xl border px-2.5 py-2 text-start transition-colors cursor-pointer ${
                      chosen
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-300'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-300'
                    }`}
                  >
                    <div className="text-[11px] font-black">
                      {isAr ? sp.name.ar : sp.name.en}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              data-testid="bio-submit-btn"
              onClick={handleSubmitFinal}
              className="w-full h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer transition-colors"
            >
              {isAr ? 'تأكيد النتيجة وعرض التقرير العلمي' : 'Confirm Results & View Report'}
            </button>
          </section>
        </main>
      )}

      {/* ---------------- SCENE 4: REPORT, AUTOPSY & REALITY BRIDGE --------- */}
      {state.scene === 'scene4' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-3 max-w-4xl mx-auto w-full">
          {/* Score Verdict Banner */}
          <section
            className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${
              evaluation.passed
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="space-y-0.5">
              <div className="text-xs font-extrabold opacity-80">
                {isAr ? 'نتيجة التحليل النوعي' : 'Qualitative Assay Result'}
              </div>
              <h2 className="text-base sm:text-lg font-black">
                {evaluation.passed
                  ? isAr
                    ? 'تشخيص دقيق وبروتوكول سليم!'
                    : 'Accurate Diagnosis & Solid Technique!'
                  : isAr
                    ? 'تم تسجيل التقرير — راجع نقاط التحسين'
                    : 'Report Logged — Review Diagnostic Notes'}
              </h2>
              <p className="text-xs font-semibold">
                {isAr ? `العيّنة الفعلية: ${specimen.name.ar}` : `True Specimen: ${specimen.name.en}`}
              </p>
            </div>
            <div className="text-center shrink-0 rounded-xl bg-white/90 border border-current/15 px-3 py-2">
              <div className="text-2xl font-black font-lab-mono">
                <LtrToken>{`${evaluation.score}%`}</LtrToken>
              </div>
              <div className="text-[10px] font-bold">{evaluation.passed ? (isAr ? 'ناجح' : 'PASS') : isAr ? 'للمراجعة' : 'REVIEW'}</div>
            </div>
          </section>

          {/* 4-Assay Summary Table */}
          <section className="rounded-2xl bg-white border border-slate-200 p-3 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-1.5 text-start font-extrabold">{isAr ? 'الكاشف' : 'Reagent'}</th>
                  <th className="py-1.5 text-center font-extrabold">{isAr ? 'قراءتك' : 'Yours'}</th>
                  <th className="py-1.5 text-center font-extrabold">{isAr ? 'المتوقّع' : 'Expected'}</th>
                  <th className="py-1.5 text-start font-extrabold">{isAr ? 'الهدف' : 'Target'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {TUBE_ORDER.map((tid) => {
                  const rid = TUBE_EXPECTED_REAGENT[tid];
                  const meta = REAGENT_META[rid];
                  const yours = state.recorded[rid];
                  const exp = specimen.expected[rid];
                  const ok = yours === exp;
                  return (
                    <tr key={tid}>
                      <td className="py-2 font-black">
                        <LtrToken>{meta.label}</LtrToken>
                      </td>
                      <td className={`py-2 text-center font-lab-mono font-black ${ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                        <LtrToken>{yours === '-' ? '−' : (yours ?? '—')}</LtrToken>
                      </td>
                      <td className="py-2 text-center font-lab-mono font-black text-slate-900">
                        <LtrToken>{exp === '-' ? '−' : exp}</LtrToken>
                      </td>
                      <td className="py-2 text-[11px] font-semibold text-slate-600">
                        {isAr ? meta.targetMolecule.ar : meta.targetMolecule.en}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {/* Post-Lab Error Autopsy */}
          <ChemPostLabAutopsy
            evaluation={evaluation}
            mode={toLabRunMode(state.mode)}
            lang={lang}
            comparisonCards={autopsyCards}
            flawlessTitle={{
              ar: 'تنفيذ مخبري مثالي خالٍ من الأخطاء',
              en: 'Flawless Qualitative Technique',
            }}
            flawlessDescription={{
              ar: 'أتممت غليان Benedict بالملقط الخشبي، وتفاديت تسخين Lugol، ورججت Sudan III بدقة.',
              en: 'You boiled Benedict safely with the clamp, avoided heating Lugol, and shook Sudan III thoroughly.',
            }}
          />

          {/* Scene 4 ONLY: Honest Reality Bridge */}
          <BiomoleculesRealityBridgeCard
            mode={state.mode}
            submitted={state.submitted}
            lang={lang}
          />

          <div className="flex items-center justify-center gap-2 pb-4">
            <button
              type="button"
              onClick={handleReset}
              className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer"
            >
              {isAr ? 'إعادة التجربة بعيّنة جديدة' : 'Run Again with New Specimen'}
            </button>
          </div>
        </main>
      )}

      {/* High-Res Tube Zoom Lightbox */}
      {zoomedTube && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedTube(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-4 space-y-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black">
                <LtrToken>{`${TUBE_META_LABEL[zoomedTube].code} • ${TUBE_META_LABEL[zoomedTube].reagent}`}</LtrToken>
              </h4>
              <button
                type="button"
                onClick={() => setZoomedTube(null)}
                aria-label="Close zoom"
                className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <svg viewBox="0 0 120 180" className="w-40 h-56 mx-auto" direction="ltr">
              <AssayTestTubeSVG
                id={zoomedTube}
                x={60}
                y={96}
                scale={1.35}
                sampleMl={state.tubes[zoomedTube].sampleMl}
                visual={tubeVisuals[zoomedTube]}
                label={TUBE_META_LABEL[zoomedTube].code}
                hasStopper={zoomedTube === 't4'}
                stopperOn={zoomedTube === 't4'}
                showBadge={false}
              />
            </svg>
            <p className="text-center text-xs font-bold text-slate-700">
              {isAr ? tubeVisuals[zoomedTube].labelAr : tubeVisuals[zoomedTube].labelEn}
            </p>
          </div>
        </div>
      )}

      {/* LabPad Modal */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="biomolecules-qualitative-tests"
        onClose={() => setLabPadOpen(false)}
        mode={toLabRunMode(state.mode)}
        testId="bio-labpad-modal"
      />
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  FlaskConical,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import {
  ISCN_FORMULA_OPTIONS,
  KARYOTYPE_CLINICAL_DECISION_OPTIONS,
  KARYOTYPE_GROUPS,
  KARYOTYPE_LAB_VERDICT_OPTIONS,
  KARYOTYPE_TRAINING_CASE_IDS,
  VACUTAINER_ORDER,
  VACUTAINER_TUBES,
  getMolecularCase,
  selectExamCaseId,
  type IscnFormulaOptionId,
  type KaryotypeClinicalDecisionId,
  type KaryotypeGroupId,
  type KaryotypeLabVerdictId,
  type MolecularCaseId,
  type VacutainerTubeType,
} from '../../data/molecularCases';
import {
  computeMetaphaseQuality,
  countAllPlacedChromosomes,
  createInitialKaryotypeState,
  evaluateKaryotypeRun,
  getGroupChromosomes,
  type ClinicalKaryotypingState,
  type KaryotypeSceneId,
  type KaryotypeSpecimenItem,
} from '../../engine/clinicalKaryotypingEngine';
import type { LocalizedText } from '../../types/lab';
import { toLabRunMode, type LabMode } from '../../types/labDiagnostics';
import type { CalcContextValue } from '../../engine/labCalculator';
import { labAudio } from '../../utils/audio';
import { getSvgPoint } from '../chem/chemEngine';
import { renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { LabCalculatorDrawer } from '../common/LabCalculatorDrawer';
import { LabModeToggle } from '../common/LabModeToggle';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { PhlebotomyArmSVG, VacutainerTubeSVG } from '../molecular/MolecularPrimitives';
import {
  ChromosomeSVG,
  CultureBenchSVG,
  HarvestDropperSVG,
  KaryogramBoardSVG,
  KaryotypeRealityBridgeCard,
  MetaphaseMicroscopeSVG,
  computeKaryogramSlots,
  computeTrayPositions,
  type KaryogramDragState,
} from '../molecular/KaryotypePrimitives';

export interface KaryotypingJourneyCompletion {
  caseId: MolecularCaseId;
  score: number;
  passed: boolean;
  tubeUsed: 'yellow-sst' | 'green-heparin' | 'purple-edta';
  mitoticIndexPct: number;
  chromosomeCount: number;
  iscn: IscnFormulaOptionId | null;
  verdict: KaryotypeLabVerdictId | null;
  clinicalDecision: KaryotypeClinicalDecisionId | null;
  errors: string[];
}

export interface ClinicalKaryotypingLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  /** Optional seamless injection props for Batch 4B FullPatientJourneyLab */
  journeyMode?: boolean;
  injectedTubeState?: {
    tubeType: 'yellow-sst' | 'green-heparin' | 'purple-edta';
    hemolyzed: boolean;
    clsiOrderOk: boolean;
  };
  fixedCaseId?: MolecularCaseId;
  onComplete?: (summary: KaryotypingJourneyCompletion) => void;
  onJourneyRoomComplete?: (summary: KaryotypingJourneyCompletion) => void;
  hideStandalonePhlebotomy?: boolean;
}

type BenchDragKind =
  | 'tourniquet'
  | 'tourniquet-remove'
  | 'alcohol'
  | 'tube-sst-yellow'
  | 'tube-heparin-green'
  | 'tube-edta-purple'
  | 'needle'
  | 'gauze'
  | 'filled-tube-mix'
  | 'culture-blood'
  | 'culture-pha'
  | 'culture-flask'
  | 'harv-colcemid'
  | 'harv-kcl'
  | 'harv-fixative'
  | 'harv-dropper'
  | 'harv-giemsa'
  | 'harv-slide';

const SCENE_TABS: Array<{ id: KaryotypeSceneId; num: number; title: LocalizedText }> = [
  { id: 'scene1', num: 1, title: { ar: 'السحب والزراعة', en: 'Draw & Culture' } },
  { id: 'scene2', num: 2, title: { ar: 'الحصاد والمجهر', en: 'Harvest & Scope' } },
  { id: 'scene3', num: 3, title: { ar: 'ترتيب الكروموسومات', en: 'Karyotype' } },
  { id: 'scene4', num: 4, title: { ar: 'التقرير', en: 'Report' } },
];

export const ClinicalKaryotypingLab: React.FC<ClinicalKaryotypingLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  journeyMode: _journeyMode = false,
  injectedTubeState,
  fixedCaseId,
  onComplete,
  onJourneyRoomComplete,
  hideStandalonePhlebotomy = false,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();

  const initialMode: LabMode = diagCtx?.labMode ?? 'training';
  const [state, setState] = useState<ClinicalKaryotypingState>(() => {
    const startCase =
      fixedCaseId ??
      (initialMode === 'exam' ? selectExamCaseId() : KARYOTYPE_TRAINING_CASE_IDS[0]);
    return createInitialKaryotypeState(startCase, initialMode, {
      hideStandalonePhlebotomy,
      injectedTubeState,
    });
  });

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const [toast, setToast] = useState<{ tone: 'info' | 'ok' | 'warn'; text: string } | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Pointer drag states
  const benchSvgRef = useRef<SVGSVGElement | null>(null);
  const karyoSvgRef = useRef<SVGSVGElement | null>(null);
  const [benchDrag, setBenchDrag] = useState<{
    kind: BenchDragKind;
    x: number;
    y: number;
    lastY: number;
    mixFlips: number;
  } | null>(null);
  const [karyoDrag, setKaryoDrag] = useState<KaryogramDragState | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number; itemId: string; moved: boolean } | null>(null);

  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Cleanup all animation frames & timers on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Keep tourniquet elapsed clock ticking when applied and not yet removed
  useEffect(() => {
    if (!state.tourniquetApplied || state.tourniquetRemoved || state.scene1Stage !== 'phlebotomy') {
      return;
    }
    const id = window.setInterval(() => {
      setState((prev) => ({
        ...prev,
        tourniquetSeconds: prev.tourniquetSeconds + 1,
      }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.tourniquetApplied, state.tourniquetRemoved, state.scene1Stage]);

  // Accelerated 72-hour RPMI-1640 incubation (~3s smooth rAF animation)
  useEffect(() => {
    if (!state.flaskInIncubator || state.cultureComplete) return;
    let startTs: number | null = null;
    const durationMs = 2800;
    const tick = (ts: number) => {
      if (startTs === null) startTs = ts;
      const pct = Math.min(100, ((ts - startTs) / durationMs) * 100);
      setState((prev) => ({
        ...prev,
        cultureProgressPct: pct,
        cultureComplete: pct >= 100,
      }));
      if (pct < 100) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        labAudio.playSuccess();
        showToast(
          isAr ? 'اكتملت زراعة 72 ساعة! اسحب إلى مشهد الحصاد.' : '72h culture complete! Ready for Harvest.',
          'ok'
        );
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [state.flaskInIncubator, state.cultureComplete, isAr, showToast]);

  const currentCase = getMolecularCase(state.caseId);
  const quality = useMemo(() => computeMetaphaseQuality(state), [state]);
  const evaluation = useMemo(() => evaluateKaryotypeRun(state), [state]);
  const totalPlaced = countAllPlacedChromosomes(state);
  const totalChromosomes = state.items.length;

  const handleModeChange = (nextMode: LabMode) => {
    diagCtx?.setLabMode(nextMode);
    const nextCase =
      fixedCaseId ??
      (nextMode === 'exam' ? selectExamCaseId() : KARYOTYPE_TRAINING_CASE_IDS[0]);
    setState(
      createInitialKaryotypeState(nextCase, nextMode, {
        hideStandalonePhlebotomy,
        injectedTubeState,
      })
    );
    setSelectedItemId(null);
  };

  const handleCaseSwitch = (caseId: MolecularCaseId) => {
    if (state.mode === 'exam') return;
    labAudio.playClick();
    setState(
      createInitialKaryotypeState(caseId, 'training', {
        hideStandalonePhlebotomy,
        injectedTubeState,
      })
    );
    setSelectedItemId(null);
  };

  const handleReset = () => {
    labAudio.playClick();
    const nextCase =
      fixedCaseId ??
      (state.mode === 'exam' ? selectExamCaseId() : state.caseId);
    setState(
      createInitialKaryotypeState(nextCase, state.mode, {
        hideStandalonePhlebotomy,
        injectedTubeState,
      })
    );
    setSelectedItemId(null);
  };

  /* ---------------------------------------------------------------------- */
  /* Pointer handlers for Scene 1 (Phlebotomy + Culture) & Scene 2 (Harvest)*/
  /* ---------------------------------------------------------------------- */

  const startBenchDrag = (
    e: React.PointerEvent<SVGGElement>,
    kind: BenchDragKind
  ) => {
    const svg = benchSvgRef.current;
    if (!svg) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svg, e.clientX, e.clientY);
    setBenchDrag({ kind, x: pt.x, y: pt.y, lastY: pt.y, mixFlips: 0 });
  };

  const onBenchPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!benchDrag || !benchSvgRef.current) return;
    const pt = getSvgPoint(benchSvgRef.current, e.clientX, e.clientY);
    let mixFlips = benchDrag.mixFlips;
    let lastY = benchDrag.lastY;

    if (benchDrag.kind === 'filled-tube-mix' && Math.abs(pt.y - lastY) >= 24) {
      mixFlips += 1;
      lastY = pt.y;
      setState((prev) => ({
        ...prev,
        inversionCount: Math.min(8, prev.inversionCount + 1),
      }));
      labAudio.playClick();
    }
    setBenchDrag({ kind: benchDrag.kind, x: pt.x, y: pt.y, lastY, mixFlips });
  };

  const onBenchPointerUp = () => {
    if (!benchDrag) return;
    const { kind, x, y } = benchDrag;
    setBenchDrag(null);

    // Scene 1A: Phlebotomy drop zones
    if (kind === 'tourniquet' && y < 185 && x > 40 && x < 240) {
      setState((p) => ({ ...p, tourniquetApplied: true }));
      labAudio.playClick();
      showToast(isAr ? 'تم ربط العاصبة — امسح موقع الوريد بالكحول' : 'Tourniquet applied — wipe vein with alcohol');
      return;
    }
    if (kind === 'alcohol' && y < 185 && x > 140 && x < 280) {
      setState((p) => ({ ...p, alcoholWiped: true }));
      labAudio.playClick();
      showToast(isAr ? 'تم التعقيم بالكحول 70%' : 'Site disinfected with 70% alcohol');
      return;
    }
    if (
      (kind === 'tube-sst-yellow' || kind === 'tube-heparin-green' || kind === 'tube-edta-purple') &&
      x > 160 &&
      y < 230
    ) {
      const tType: VacutainerTubeType =
        kind === 'tube-heparin-green'
          ? 'heparin-green'
          : kind === 'tube-edta-purple'
          ? 'edta-purple'
          : 'sst-yellow';
      setState((p) => ({ ...p, selectedTube: tType }));
      labAudio.playClick();
      if (state.mode === 'training' && tType !== 'heparin-green') {
        showToast(
          isAr ? 'تحذير: زراعة الكروموسومات تتطلب أنبوب Heparin الأخضر!' : 'Warning: Karyotyping requires Green Sodium Heparin!',
          'warn'
        );
      } else {
        showToast(
          isAr ? `تم اختيار ${VACUTAINER_TUBES[tType].shortName.ar}` : `Selected ${VACUTAINER_TUBES[tType].shortName.en}`,
          'ok'
        );
      }
      return;
    }
    if (kind === 'needle' && state.selectedTube && x > 165 && x < 280 && y < 190) {
      if (state.mode === 'training' && !state.tourniquetApplied) {
        showToast(isAr ? 'اربط العاصبة أولاً!' : 'Apply the tourniquet first!', 'warn');
        return;
      }
      setState((p) => ({
        ...p,
        needleInserted: true,
        drawnTube: p.selectedTube,
        tubeFillPct: 100,
      }));
      labAudio.playSuccess();
      showToast(isAr ? 'تم السحب — أزل العاصبة ثم ضع الشاش' : 'Blood drawn — remove tourniquet & apply gauze', 'ok');
      return;
    }
    if (kind === 'tourniquet-remove' && (y > 160 || x < 90)) {
      setState((p) => ({ ...p, tourniquetRemoved: true }));
      labAudio.playClick();
      return;
    }
    if (kind === 'gauze' && x > 160 && x < 280 && y < 190) {
      setState((p) => ({ ...p, gauzeApplied: true }));
      labAudio.playSuccess();
      return;
    }
    if (kind === 'filled-tube-mix') {
      if (state.inversionCount >= 4) {
        showToast(
          isAr ? 'اكتمل المزج اللطيف — انتقل إلى زراعة RPMI-1640' : 'Gentle inversion done — moving to RPMI-1640 culture',
          'ok'
        );
      }
      return;
    }

    // Scene 1B: Culture bench drops
    if (kind === 'culture-blood' && x > 110 && x < 235 && y > 150 && y < 290) {
      setState((p) => ({ ...p, bloodTransferred: true }));
      labAudio.playSuccess();
      return;
    }
    if (kind === 'culture-pha' && state.bloodTransferred && x > 110 && x < 235 && y > 150 && y < 290) {
      setState((p) => ({ ...p, phaAdded: true }));
      labAudio.playSuccess();
      return;
    }
    if (kind === 'culture-flask' && state.bloodTransferred && state.phaAdded && x > 225 && y > 90) {
      setState((p) => ({ ...p, flaskInIncubator: true }));
      labAudio.playClick();
      return;
    }

    // Scene 2: Harvest, Drop Height & G-Banding
    if (kind === 'harv-colcemid' && x > 95 && x < 225 && y > 110 && y < 250) {
      setState((p) => ({ ...p, colcemidAdded: true }));
      labAudio.playSuccess();
      showToast(isAr ? 'تم إيقاف الخلايا في الطور الاستوائي بـ Colcemid' : 'Cells arrested in metaphase with Colcemid', 'ok');
      return;
    }
    if (kind === 'harv-kcl' && x > 95 && x < 225 && y > 110 && y < 250) {
      setState((p) => ({ ...p, kclAdded: true }));
      labAudio.playSuccess();
      showToast(isAr ? 'تم الانتفاخ الأسموزي بمحلول 0.075 M KCl' : 'Hypotonic 0.075 M KCl swelling complete', 'ok');
      return;
    }
    if (kind === 'harv-fixative' && x > 95 && x < 225 && y > 110 && y < 250) {
      setState((p) => ({ ...p, fixativeAdded: true }));
      labAudio.playSuccess();
      showToast(isAr ? 'تم التثبيت بمحلول Carnoy (3:1)' : "Fixed in Carnoy's (3:1) methanol/acetic acid", 'ok');
      return;
    }
    if (kind === 'harv-dropper' && x > 150 && x < 310) {
      const zone = y <= 145 ? 'optimal' : 'low';
      setState((p) => ({
        ...p,
        slideDropped: true,
        dropHeightZone: zone,
      }));
      labAudio.playSuccess();
      showToast(
        zone === 'optimal'
          ? isAr
            ? 'ارتفاع مثالي (40–60 cm) — انفجرت الخلايا بوضوح!'
            : 'Optimal height (40–60 cm) — clean chromosome burst!'
          : isAr
          ? 'ارتفاع منخفض! قد تتداخل الصبغيات.'
          : 'Low drop height! Chromosomes may overlap.',
        zone === 'optimal' ? 'ok' : 'warn'
      );
      return;
    }
    if (kind === 'harv-giemsa' && state.slideDropped && x > 150 && x < 310) {
      setState((p) => ({ ...p, trypsinGiemsaDone: true }));
      labAudio.playSuccess();
      showToast(isAr ? 'تم تلوين G-Banding — اسحب الشريحة إلى المجهر' : 'G-banding stained — drag slide to microscope', 'ok');
      return;
    }
    if (kind === 'harv-slide' && x > 220) {
      setState((p) => ({ ...p, slideOnMicroscope: true, microscopeInspected: true }));
      labAudio.playSuccess();
      return;
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Pointer handlers for Scene 3 (Interactive 46/47 Karyogram Board)       */
  /* ---------------------------------------------------------------------- */

  const onKaryoItemPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    item: KaryotypeSpecimenItem,
    originX: number,
    originY: number
  ) => {
    const svg = karyoSvgRef.current;
    if (!svg) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svg, e.clientX, e.clientY);
    pointerDownRef.current = { x: pt.x, y: pt.y, itemId: item.id, moved: false };
    setSelectedItemId(item.id);
    setKaryoDrag({
      itemId: item.id,
      x: originX,
      y: originY,
      startedFromSlot: item.placedSlotId,
    });
  };

  const onKaryoPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!karyoDrag || !karyoSvgRef.current) return;
    const pt = getSvgPoint(karyoSvgRef.current, e.clientX, e.clientY);
    if (pointerDownRef.current && Math.hypot(pt.x - pointerDownRef.current.x, pt.y - pointerDownRef.current.y) > 8) {
      pointerDownRef.current.moved = true;
    }
    setKaryoDrag((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : null));
  };

  const onKaryoPointerUp = () => {
    const drag = karyoDrag;
    const down = pointerDownRef.current;
    setKaryoDrag(null);
    pointerDownRef.current = null;
    if (!drag || !down) return;

    const item = state.items.find((i) => i.id === drag.itemId);
    if (!item) return;

    // Short tap → flip 180° upright/inverted
    if (!down.moved) {
      labAudio.playClick();
      setState((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id
            ? { ...it, currentOrientation: it.currentOrientation === 0 ? 180 : 0 }
            : it
        ),
      }));
      return;
    }

    // Drop below tray line → return to tray
    if (drag.y > 218) {
      setState((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id ? { ...it, placedSlotId: null } : it
        ),
      }));
      labAudio.playClick();
      return;
    }

    // Find closest slot in current group
    const slots = computeKaryogramSlots(state.activeGroup, state.mode, state.items);
    let nearest = slots[0];
    let bestDist = Infinity;
    for (const s of slots) {
      const d = Math.hypot(drag.x - s.cx, drag.y - s.cy);
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }

    if (!nearest || bestDist > 48) {
      return;
    }

    // In Training Mode, softly bounce wrong pair or upside-down with concise guidance
    if (state.mode === 'training') {
      if (item.currentOrientation === 180) {
        setState((prev) => ({ ...prev, upsideDownAttempts: prev.upsideDownAttempts + 1 }));
        showToast(
          isAr ? 'مقلوب! انقر على الصبغي لقلبه 180° (الذراع p للأعلى).' : 'Upside-down! Tap to flip 180° (p-arm up).',
          'warn'
        );
        return;
      }
      if (nearest.pairKey !== item.expectedPairKey) {
        setState((prev) => ({ ...prev, wrongGroupAttempts: prev.wrongGroupAttempts + 1 }));
        showToast(
          isAr ? 'راجع الطول وموقع السنترومير وأشرطة G-Bands.' : 'Check relative length, centromere ratio, and G-bands.',
          'warn'
        );
        return;
      }
    }

    // Commit placement (swap gracefully if occupied)
    labAudio.playSuccess();
    setState((prev) => {
      const existing = prev.items.find((it) => it.placedSlotId === nearest.slotId && it.id !== item.id);
      return {
        ...prev,
        items: prev.items.map((it) => {
          if (it.id === item.id) return { ...it, placedSlotId: nearest.slotId };
          if (existing && it.id === existing.id) {
            return { ...it, placedSlotId: drag.startedFromSlot ?? null };
          }
          return it;
        }),
      };
    });
  };

  /* ---------------------------------------------------------------------- */
  /* Training-only GhostDragCue & PinnedStepBanner instructions             */
  /* ---------------------------------------------------------------------- */

  const cue = useMemo((): {
    instruction: string;
    active: boolean;
    from: GhostPoint;
    to: GhostPoint;
    actionType: 'drag' | 'tap' | 'swirl';
    label: string;
    stepKey: string;
  } => {
    if (state.scene === 'scene1' && state.scene1Stage === 'phlebotomy') {
      if (!state.tourniquetApplied) {
        return {
          instruction: isAr ? 'اسحب العاصبة إلى أعلى الذراع' : 'Drag tourniquet onto upper arm',
          active: true, from: { x: 58, y: 268 }, to: { x: 112, y: 98 }, actionType: 'drag',
          label: isAr ? 'هنا' : 'Here', stepKey: 'p-tourn',
        };
      }
      if (!state.alcoholWiped) {
        return {
          instruction: isAr ? 'اسحب مسحة الكحول لتعقيم الوريد' : 'Wipe median vein with 70% alcohol',
          active: true, from: { x: 132, y: 268 }, to: { x: 214, y: 102 }, actionType: 'swirl',
          label: isAr ? 'عقّم' : 'Wipe', stepKey: 'p-alc',
        };
      }
      if (!state.selectedTube) {
        return {
          instruction: isAr ? 'اسحب أنبوب Heparin الأخضر للزراعة' : 'Drag Green Heparin tube for live culture',
          active: true, from: { x: 274, y: 272 }, to: { x: 270, y: 168 }, actionType: 'drag',
          label: 'Heparin', stepKey: 'p-tube',
        };
      }
      if (!state.needleInserted) {
        return {
          instruction: isAr ? 'اسحب الإبرة إلى الوريد المحدّد' : 'Insert butterfly needle into vein',
          active: true, from: { x: 204, y: 268 }, to: { x: 214, y: 102 }, actionType: 'drag',
          label: isAr ? 'اسحب' : 'Draw', stepKey: 'p-needle',
        };
      }
      if (!state.tourniquetRemoved) {
        return {
          instruction: isAr ? 'أزل العاصبة بسحبها بعيداً عن الذراع' : 'Drag tourniquet off arm',
          active: true, from: { x: 112, y: 98 }, to: { x: 64, y: 260 }, actionType: 'drag',
          label: isAr ? 'أزل' : 'Remove', stepKey: 'p-rm-tourn',
        };
      }
      if (!state.gauzeApplied) {
        return {
          instruction: isAr ? 'اسحب الشاش المعقّم على موضع الوخز' : 'Place sterile gauze on puncture site',
          active: true, from: { x: 344, y: 268 }, to: { x: 214, y: 102 }, actionType: 'drag',
          label: isAr ? 'شاش' : 'Gauze', stepKey: 'p-gauze',
        };
      }
      return {
        instruction: isAr ? `اقلب الأنبوب بلطف للمزج (${state.inversionCount}/8)` : `Gently invert tube to mix (${state.inversionCount}/8)`,
        active: state.inversionCount < 8, from: { x: 270, y: 168 }, to: { x: 270, y: 216 }, actionType: 'swirl',
        label: isAr ? 'امزج' : 'Invert', stepKey: 'p-mix',
      };
    }

    if (state.scene === 'scene1' && state.scene1Stage === 'culture') {
      if (!state.bloodTransferred) {
        return {
          instruction: isAr ? 'اسحب الدم المسحوب إلى قارورة RPMI-1640' : 'Drag drawn blood into RPMI-1640 flask',
          active: true, from: { x: 56, y: 224 }, to: { x: 165, y: 226 }, actionType: 'drag',
          label: 'RPMI', stepKey: 'c-blood',
        };
      }
      if (!state.phaAdded) {
        return {
          instruction: isAr ? 'أضف محفّز الانقسام PHA إلى القارورة' : 'Drag PHA mitogen into flask',
          active: true, from: { x: 106, y: 240 }, to: { x: 165, y: 226 }, actionType: 'drag',
          label: '+PHA', stepKey: 'c-pha',
        };
      }
      if (!state.flaskInIncubator) {
        return {
          instruction: isAr ? 'اسحب القارورة إلى حاضنة 37°C لمدة 72 ساعة' : 'Place flask in 37°C incubator (72h)',
          active: true, from: { x: 165, y: 226 }, to: { x: 292, y: 196 }, actionType: 'drag',
          label: '37°C', stepKey: 'c-inc',
        };
      }
      return {
        instruction: state.cultureComplete
          ? isAr ? 'اكتملت الزراعة! انتقل إلى مشهد الحصاد' : 'Culture ready! Proceed to Harvest & Scope'
          : isAr ? 'جاري التحضين السريع (72 ساعة)...' : 'Accelerating 72h incubation...',
        active: false, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, actionType: 'tap',
        label: '', stepKey: 'c-done',
      };
    }

    if (state.scene === 'scene2') {
      if (!state.colcemidAdded) {
        return {
          instruction: isAr ? 'اسحب Colcemid لإيقاف الطور الاستوائي' : 'Add Colcemid to arrest metaphase',
          active: true, from: { x: 46, y: 104 }, to: { x: 146, y: 186 }, actionType: 'drag',
          label: 'Colcemid', stepKey: 'h-col',
        };
      }
      if (!state.kclAdded) {
        return {
          instruction: isAr ? 'اسحب 0.075 M KCl لانتفاخ الخلايا' : 'Add hypotonic 0.075 M KCl',
          active: true, from: { x: 46, y: 174 }, to: { x: 146, y: 186 }, actionType: 'drag',
          label: 'KCl', stepKey: 'h-kcl',
        };
      }
      if (!state.fixativeAdded) {
        return {
          instruction: isAr ? "اسحب مثبت Carnoy's (3:1) على الأنبوب" : "Add Carnoy's (3:1) fixative",
          active: true, from: { x: 46, y: 244 }, to: { x: 146, y: 186 }, actionType: 'drag',
          label: "Carnoy's", stepKey: 'h-fix',
        };
      }
      if (!state.slideDropped) {
        return {
          instruction: isAr ? 'ارفع القطّارة فوق 40–60 cm وأسقط على الشريحة' : 'Raise dropper to 40–60 cm zone & drop onto slide',
          active: true, from: { x: 192, y: 224 }, to: { x: 224, y: 98 }, actionType: 'drag',
          label: '40–60 cm', stepKey: 'h-drop',
        };
      }
      if (!state.trypsinGiemsaDone) {
        return {
          instruction: isAr ? 'اسحب صبغة Trypsin + Giemsa لتلوين الشريحة' : 'Apply Trypsin + Giemsa G-band stain',
          active: true, from: { x: 102, y: 274 }, to: { x: 224, y: 246 }, actionType: 'drag',
          label: 'G-Band', stepKey: 'h-giemsa',
        };
      }
      if (!state.slideOnMicroscope) {
        return {
          instruction: isAr ? 'اسحب الشريحة الملوّنة إلى المجهر 1000×' : 'Drag stained slide onto 1000× microscope',
          active: true, from: { x: 224, y: 246 }, to: { x: 312, y: 152 }, actionType: 'drag',
          label: '1000×', stepKey: 'h-scope',
        };
      }
      return {
        instruction: isAr
          ? `فُحص الانتشار — MI = ${quality.mitoticIndexPct.toFixed(1)}% (${quality.metaphaseCells}/200)`
          : `Spread inspected — MI = ${quality.mitoticIndexPct.toFixed(1)}% (${quality.metaphaseCells}/200)`,
        active: false, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, actionType: 'tap',
        label: '', stepKey: 'h-done',
      };
    }

    // Scene 3: exact dynamic tray position -> matching pair slot (or next incomplete group tab)
    const groupItems = getGroupChromosomes(state, state.activeGroup);
    const trayPositions = computeTrayPositions(groupItems);
    const firstEntry = trayPositions[0];
    if (firstEntry) {
      const first = firstEntry.item;
      const slots = computeKaryogramSlots(state.activeGroup, state.mode, state.items);
      const occupiedIds = new Set(
        state.items.map((it) => it.placedSlotId).filter((s): s is string => Boolean(s))
      );
      const targetSlot =
        slots.find((sl) => sl.pairKey === first.expectedPairKey && !occupiedIds.has(sl.slotId)) ??
        slots.find((sl) => !occupiedIds.has(sl.slotId)) ??
        slots[0];
      const needsFlip = first.currentOrientation === 180;
      return {
        instruction: isAr
          ? `اسحب الصبغيات لأزواجها (${totalPlaced}/${totalChromosomes}) — انقر لقلب 180°`
          : `Drag chromosomes into pairs (${totalPlaced}/${totalChromosomes}) — tap to flip 180°`,
        active: true,
        from: { x: firstEntry.x, y: firstEntry.y },
        to: targetSlot ? { x: targetSlot.cx, y: targetSlot.cy } : { x: 210, y: 142 },
        actionType: needsFlip ? 'tap' : 'drag',
        label: needsFlip ? (isAr ? 'اقلب' : 'Flip') : isAr ? 'أفلت' : 'Drop',
        stepKey: `k-${state.activeGroup}-${first.id}-${first.currentOrientation}`,
      };
    }

    const nextGroupIdx = KARYOTYPE_GROUPS.findIndex(
      (grp) =>
        grp.id !== state.activeGroup &&
        getGroupChromosomes(state, grp.id).some((it) => !it.placedSlotId)
    );
    if (nextGroupIdx !== -1) {
      const nextGrp = KARYOTYPE_GROUPS[nextGroupIdx];
      const col = nextGroupIdx % 4;
      const row = Math.floor(nextGroupIdx / 4);
      const tabCx = 14 + col * 99 + 48;
      const tabCy = 12 + row * 31 + 13;
      return {
        instruction: isAr
          ? `اكتملت المجموعة! انتقل إلى المجموعة ${nextGrp.label} (${totalPlaced}/${totalChromosomes})`
          : `Group complete! Tap Group ${nextGrp.label} (${totalPlaced}/${totalChromosomes})`,
        active: true,
        from: { x: tabCx, y: tabCy },
        to: { x: tabCx, y: tabCy },
        actionType: 'tap',
        label: nextGrp.label,
        stepKey: `k-next-tab-${nextGrp.id}`,
      };
    }

    return {
      instruction: isAr
        ? 'اكتمل التنميط النووي! انتقل إلى التقرير والقرار'
        : 'Karyotype complete! Proceed to Report',
      active: false,
      from: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      actionType: 'tap',
      label: '',
      stepKey: 'k-all-done',
    };
  }, [state, isAr, quality.mitoticIndexPct, quality.metaphaseCells, totalPlaced, totalChromosomes]);

  const handleSubmitReport = () => {
    setState((p) => ({ ...p, submitted: true }));
    const res = evaluateKaryotypeRun({ ...state, submitted: true });
    if (res.passed) labAudio.playSuccess();
    else labAudio.playClick();
    onCompleted(res.score, res.passed);
    const summary: KaryotypingJourneyCompletion = {
      caseId: state.caseId,
      score: res.score,
      passed: res.passed,
      tubeUsed:
        injectedTubeState?.tubeType ??
        (state.drawnTube === 'edta-purple'
          ? 'purple-edta'
          : state.drawnTube === 'sst-yellow'
          ? 'yellow-sst'
          : 'green-heparin'),
      mitoticIndexPct: res.quality.mitoticIndexPct,
      chromosomeCount: res.expectedTotalCount,
      iscn: state.selectedIscn,
      verdict: state.selectedLabVerdict,
      clinicalDecision: state.selectedClinicalDecision,
      errors: res.findings.map((f) => f.title[lang]),
    };
    onComplete?.(summary);
    onJourneyRoomComplete?.(summary);
  };

  const calcContextValues: CalcContextValue[] = [
    { label: isAr ? 'أطوار' : 'Metaphases', value: String(quality.metaphaseCells) },
    { label: isAr ? 'الإجمالي' : 'Counted', value: String(quality.totalCellsCounted) },
    { label: '100', value: '100' },
  ];

  const canJumpFromPhleb =
    state.needleInserted && state.tourniquetRemoved && state.gauzeApplied;
  const isRuinedInExam =
    state.slideOnMicroscope && !quality.validSpread;

  /* ---------------------------------------------------------------------- */
  /* Top Compact Header (shared across all 4 scenes)                        */
  /* ---------------------------------------------------------------------- */

  const renderHeader = () => (
    <header className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-3 py-1.5 flex items-center justify-between gap-2 z-20">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onExit}
          aria-label={isAr ? 'العودة' : 'Back'}
          className="h-7 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
        </button>
        <div className="min-w-0">
          <div className="text-[11px] sm:text-xs font-black text-slate-900 truncate">
            {isAr ? 'التنميط النووي والكروموسومات' : 'Clinical Karyotyping & G-Banding'}
          </div>
          <div className="text-[9.5px] font-bold text-slate-500 truncate">
            {currentCase.patientName[lang]} · <span dir="ltr">{currentCase.mrn}</span>
          </div>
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
          onClick={() => setCalcOpen((v) => !v)}
          aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
        >
          <Calculator className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setLabPadOpen(true)}
          aria-label={isAr ? 'دفتر المختبر' : 'Lab Pad'}
          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label={isAr ? 'إعادة ضبط' : 'Reset'}
          className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );

  const renderSceneTabs = () => (
    <nav className="shrink-0 bg-slate-50 border-b border-slate-200 px-2 py-1 flex items-center justify-between gap-1.5 overflow-x-auto">
      <div className="flex items-center gap-1 min-w-0">
        {SCENE_TABS.map((t) => {
          const active = state.scene === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`karyo-scene-tab-${t.id}`}
              onClick={() => setState((p) => ({ ...p, scene: t.id }))}
              className={`h-6 px-2 rounded-full text-[10px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span className="font-mono">{t.num}</span>
              <span>{t.title[lang]}</span>
            </button>
          );
        })}
      </div>

      {/* Training-only quick case switcher */}
      {state.mode === 'training' && !fixedCaseId && (
        <div className="flex items-center gap-1 shrink-0">
          {KARYOTYPE_TRAINING_CASE_IDS.map((cid) => (
            <button
              key={cid}
              type="button"
              onClick={() => handleCaseSwitch(cid)}
              className={`h-6 px-2 rounded-full text-[9.5px] font-bold border cursor-pointer whitespace-nowrap ${
                state.caseId === cid
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-teal-800 border-teal-200'
              }`}
            >
              {getMolecularCase(cid).karyotype.shortLabel[lang]}
            </button>
          ))}
        </div>
      )}
    </nav>
  );

  /* ---------------------------------------------------------------------- */
  /* Main Render                                                            */
  /* ---------------------------------------------------------------------- */

  const isScrollableScene = state.scene === 'scene4';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="clinical-karyotyping-lab"
      className={
        isScrollableScene
          ? 'min-h-[100dvh] flex flex-col bg-slate-100 text-slate-900'
          : 'h-[100dvh] flex flex-col overflow-hidden bg-slate-100 text-slate-900'
      }
    >
      {renderHeader()}
      {renderSceneTabs()}

      {state.scene !== 'scene4' && (
        <PinnedStepBanner
          mode={state.mode}
          instruction={renderChemBidi(cue.instruction, isAr)}
          onShowMe={state.mode === 'training' ? () => setGhostTrigger((c) => c + 1) : undefined}
          isAr={isAr}
          tone={state.scene === 'scene3' ? 'purple' : 'sky'}
          rightSlot={
            <>
              {state.scene === 'scene1' && state.scene1Stage === 'phlebotomy' && canJumpFromPhleb && (
                <button
                  type="button"
                  data-testid="karyo-to-culture-btn"
                  onClick={() => setState((p) => ({ ...p, scene1Stage: 'culture' }))}
                  className="h-6 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'إلى الزراعة ←' : 'To Culture →'}
                </button>
              )}
              {state.scene === 'scene1' && state.scene1Stage === 'culture' && state.cultureComplete && (
                <button
                  type="button"
                  data-testid="karyo-to-harvest-btn"
                  onClick={() => setState((p) => ({ ...p, scene: 'scene2' }))}
                  className="h-6 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'إلى الحصاد ←' : 'To Harvest →'}
                </button>
              )}
              {state.scene === 'scene2' && state.slideOnMicroscope && (
                <button
                  type="button"
                  data-testid="karyo-after-scope-btn"
                  onClick={() => setState((p) => ({ ...p, scene: isRuinedInExam ? 'scene4' : 'scene3' }))}
                  className={`h-6 px-2.5 rounded-full text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap ${
                    isRuinedInExam ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {isRuinedInExam
                    ? isAr ? 'إصدار رفض العينة ←' : 'Go Reject Sample →'
                    : isAr ? 'ترتيب الصبغيات ←' : 'Sort Karyotype →'}
                </button>
              )}
              {state.scene === 'scene3' && (
                <button
                  type="button"
                  data-testid="karyo-to-report-btn"
                  onClick={() => setState((p) => ({ ...p, scene: 'scene4' }))}
                  className="h-6 px-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  {totalPlaced}/{totalChromosomes} · {isAr ? 'التقرير ←' : 'Report →'}
                </button>
              )}
            </>
          }
        />
      )}

      {/* Scene Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed top-20 inset-x-4 mx-auto max-w-sm z-40 rounded-xl px-3 py-2 text-[11px] font-extrabold shadow-lg border text-center pointer-events-none ${
            toast.tone === 'ok'
              ? 'bg-emerald-700 text-white border-emerald-500'
              : toast.tone === 'warn'
              ? 'bg-amber-600 text-white border-amber-400'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {renderChemBidi(toast.text, isAr)}
        </div>
      )}

      {/* ---------------- SCENE 1 & SCENE 2 (Tactile SVG Bench) ---------------- */}
      {(state.scene === 'scene1' || state.scene === 'scene2') && (
        <main className="flex-1 min-h-0 flex items-center justify-center p-1.5 sm:p-3 overflow-hidden">
          <div className="w-full max-w-3xl h-full max-h-[620px] rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex items-center justify-center">
            <svg
              ref={benchSvgRef}
              viewBox="0 0 400 350"
              className="w-full h-full select-none touch-none"
              style={{ touchAction: 'none', userSelect: 'none' }}
              onPointerMove={onBenchPointerMove}
              onPointerUp={onBenchPointerUp}
              onPointerCancel={onBenchPointerUp}
            >
              {/* Soft clinical bench backdrop */}
              <rect x="0" y="0" width="400" height="350" fill="#F8FAFC" />

              {/* ---- Scene 1A: Phlebotomy ---- */}
              {state.scene === 'scene1' && state.scene1Stage === 'phlebotomy' && (
                <g>
                  <PhlebotomyArmSVG
                    x={10}
                    y={8}
                    tourniquetApplied={state.tourniquetApplied}
                    tourniquetRemoved={state.tourniquetRemoved}
                    tourniquetSeconds={state.tourniquetSeconds}
                    alcoholWiped={state.alcoholWiped}
                    needleInserted={state.needleInserted}
                    bloodFlash={state.tubeFillPct > 0}
                    gauzeApplied={state.gauzeApplied}
                    isAr={isAr}
                    highlightZone={
                      !state.tourniquetApplied ? 'tourniquet' : !state.alcoholWiped ? 'vein' : null
                    }
                  />

                  {/* Selected / Drawn Vacutainer Tube floating beside arm */}
                  {state.selectedTube && (
                    <g
                      data-testid="active-drawn-tube"
                      style={{ cursor: state.needleInserted ? 'grab' : 'default' }}
                      onPointerDown={(e) => {
                        if (state.needleInserted) startBenchDrag(e, 'filled-tube-mix');
                      }}
                    >
                      <VacutainerTubeSVG
                        type={state.selectedTube}
                        x={272}
                        y={170}
                        scale={0.85}
                        fillPct={state.tubeFillPct}
                        hemolyzed={state.hemolyzed}
                        selected
                        label={
                          state.needleInserted
                            ? `${state.inversionCount}/8`
                            : VACUTAINER_TUBES[state.selectedTube].capLabel
                        }
                      />
                    </g>
                  )}

                  {/* Click/Drag tray at bottom */}
                  <rect x="14" y="228" width="372" height="106" rx="14" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.2" />

                  {/* Tourniquet tool */}
                  {!state.tourniquetApplied && (
                    <g
                      transform="translate(58, 276)"
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => startBenchDrag(e, 'tourniquet')}
                    >
                      <rect x="-24" y="-14" width="48" height="28" rx="8" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.5" />
                      <text x="0" y="3" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FFFFFF">
                        {isAr ? 'عاصبة' : 'Band'}
                      </text>
                    </g>
                  )}
                  {state.tourniquetApplied && !state.tourniquetRemoved && (
                    <g
                      transform="translate(112, 98)"
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => startBenchDrag(e, 'tourniquet-remove')}
                    >
                      <rect x="-20" y="-44" width="40" height="88" rx="6" fill="transparent" />
                    </g>
                  )}

                  {/* 70% Alcohol swab */}
                  <g
                    transform="translate(132, 276)"
                    opacity={state.alcoholWiped ? 0.45 : 1}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => startBenchDrag(e, 'alcohol')}
                  >
                    <rect x="-22" y="-18" width="44" height="36" rx="8" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.5" />
                    <text x="0" y="3" textAnchor="middle" fontSize="8.2" fontWeight="900" fill="#0369A1">
                      70% EtOH
                    </text>
                  </g>

                  {/* Butterfly needle */}
                  <g
                    transform="translate(200, 276)"
                    opacity={state.needleInserted ? 0.35 : 1}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => startBenchDrag(e, 'needle')}
                  >
                    <rect x="-22" y="-18" width="44" height="36" rx="8" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
                    <text x="0" y="3" textAnchor="middle" fontSize="8.2" fontWeight="900" fill="#115E59">
                      {isAr ? 'إبرة' : 'Needle'}
                    </text>
                  </g>

                  {/* 3 Vacutainer tubes: Yellow SST, Green Heparin, Purple EDTA */}
                  {VACUTAINER_ORDER.map((tType, idx) => (
                    <g
                      key={tType}
                      data-testid={`tray-tube-${tType}`}
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) =>
                        startBenchDrag(
                          e,
                          tType === 'sst-yellow'
                            ? 'tube-sst-yellow'
                            : tType === 'heparin-green'
                            ? 'tube-heparin-green'
                            : 'tube-edta-purple'
                        )
                      }
                    >
                      <VacutainerTubeSVG
                        type={tType}
                        x={248 + idx * 34}
                        y={282}
                        scale={0.62}
                        fillPct={0}
                        label={VACUTAINER_TUBES[tType].capLabel}
                      />
                    </g>
                  ))}

                  {/* Sterile gauze */}
                  <g
                    transform="translate(356, 276)"
                    opacity={state.gauzeApplied ? 0.45 : 1}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => startBenchDrag(e, 'gauze')}
                  >
                    <rect x="-18" y="-16" width="36" height="32" rx="6" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.4" strokeDasharray="3 2" />
                    <text x="0" y="3" textAnchor="middle" fontSize="7.4" fontWeight="800" fill="#475569">
                      {isAr ? 'شاش' : 'Gauze'}
                    </text>
                  </g>
                </g>
              )}

              {/* ---- Scene 1B: RPMI-1640 Culture ---- */}
              {state.scene === 'scene1' && state.scene1Stage === 'culture' && (
                <g>
                  <CultureBenchSVG
                    bloodTransferred={state.bloodTransferred}
                    phaAdded={state.phaAdded}
                    flaskInIncubator={state.flaskInIncubator}
                    cultureProgressPct={state.cultureProgressPct}
                    cultureComplete={state.cultureComplete}
                    isAr={isAr}
                    drawnTubeColor={
                      state.drawnTube ? VACUTAINER_TUBES[state.drawnTube].capHex : '#16A34A'
                    }
                  />
                  {/* Transparent drag hit targets */}
                  {!state.bloodTransferred && (
                    <rect
                      x="30"
                      y="186"
                      width="52"
                      height="96"
                      fill="transparent"
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => startBenchDrag(e, 'culture-blood')}
                    />
                  )}
                  {!state.phaAdded && (
                    <rect
                      x="86"
                      y="210"
                      width="42"
                      height="70"
                      fill="transparent"
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => startBenchDrag(e, 'culture-pha')}
                    />
                  )}
                  {state.bloodTransferred && state.phaAdded && !state.flaskInIncubator && (
                    <rect
                      x="132"
                      y="182"
                      width="66"
                      height="102"
                      fill="transparent"
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => startBenchDrag(e, 'culture-flask')}
                    />
                  )}
                </g>
              )}

              {/* ---- Scene 2: Harvest, Slide Drop Ruler, G-Banding & Microscope ---- */}
              {state.scene === 'scene2' && (
                <g>
                  {/* 3 Reagent Bottles on left */}
                  {[
                    { kind: 'harv-colcemid' as const, label: 'Colcemid', color: '#7C3AED', y: 98, done: state.colcemidAdded },
                    { kind: 'harv-kcl' as const, label: '0.075M KCl', color: '#0284C7', y: 168, done: state.kclAdded },
                    { kind: 'harv-fixative' as const, label: "Carnoy's", color: '#0F766E', y: 238, done: state.fixativeAdded },
                  ].map((r) => (
                    <g
                      key={r.kind}
                      transform={`translate(46, ${r.y})`}
                      opacity={r.done ? 0.5 : 1}
                      style={{ cursor: 'grab' }}
                      onPointerDown={(e) => startBenchDrag(e, r.kind)}
                    >
                      <rect x="-26" y="-22" width="52" height="44" rx="8" fill={r.color} stroke="#0F172A" strokeWidth="1.4" />
                      <text x="0" y="3" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily="ui-monospace, monospace">
                        {r.label}
                      </text>
                      {r.done && (
                        <text x="0" y="16" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#BBF7D0">
                          ✓
                        </text>
                      )}
                    </g>
                  ))}

                  {/* Trypsin + Giemsa Stain Dish */}
                  <g
                    transform="translate(102, 294)"
                    opacity={state.trypsinGiemsaDone ? 0.55 : 1}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => startBenchDrag(e, 'harv-giemsa')}
                  >
                    <rect x="-38" y="-18" width="76" height="36" rx="8" fill="#6D28D9" stroke="#2E1065" strokeWidth="1.5" />
                    <text x="0" y="3" textAnchor="middle" fontSize="7.8" fontWeight="900" fill="#FFFFFF">
                      Trypsin+Giemsa
                    </text>
                  </g>

                  {/* Conical Harvest Tube */}
                  <g transform="translate(142, 186)" data-testid="harvest-tube">
                    <path d="M -18 -54 L 18 -54 L 16 18 L 0 58 L -16 18 Z" fill="#FFFFFF" stroke="#334155" strokeWidth="2" />
                    <path
                      d="M -15 -4 L 15 -4 L 14 18 L 0 54 L -14 18 Z"
                      fill={state.fixativeAdded ? '#CBD5E1' : state.kclAdded ? '#BAE6FD' : '#FECDD3'}
                    />
                    <text x="0" y="-62" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0F172A">
                      {isAr ? 'أنبوب الحصاد' : 'Cell Pellet'}
                    </text>
                  </g>

                  {/* Drop Height Ruler + Chilled Glass Slide */}
                  <g>
                    <rect x="196" y="48" width="12" height="190" rx="4" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
                    {/* Optimal 40–60 cm band */}
                    <rect x="196" y="54" width="12" height="82" rx="3" fill="#BBF7D0" stroke="#16A34A" strokeWidth="1" />
                    <text x="190" y="96" textAnchor="end" fontSize="7.4" fontWeight="900" fill="#15803D" fontFamily="ui-monospace, monospace">
                      40–60cm
                    </text>
                    <text x="190" y="182" textAnchor="end" fontSize="7.2" fontWeight="800" fill="#B45309" fontFamily="ui-monospace, monospace">
                      &lt;25cm
                    </text>

                    {/* Chilled Slide */}
                    <g
                      transform="translate(226, 250)"
                      style={{ cursor: state.slideDropped ? 'grab' : 'default' }}
                      onPointerDown={(e) => {
                        if (state.slideDropped) startBenchDrag(e, 'harv-slide');
                      }}
                    >
                      <rect x="-42" y="-12" width="84" height="24" rx="4" fill={state.trypsinGiemsaDone ? '#DDD6FE' : '#E0F2FE'} stroke="#334155" strokeWidth="1.5" />
                      <text x="0" y="3" textAnchor="middle" fontSize="7.8" fontWeight="800" fill="#0F172A">
                        {state.trypsinGiemsaDone
                          ? isAr ? 'شريحة G-Band' : 'G-Band Slide'
                          : isAr ? 'شريحة مبردة' : 'Chilled Slide'}
                      </text>
                    </g>
                  </g>

                  {/* Draggable Pasteur Dropper */}
                  {!state.slideDropped && (
                    <g onPointerDown={(e) => startBenchDrag(e, 'harv-dropper')}>
                      <HarvestDropperSVG
                        x={benchDrag?.kind === 'harv-dropper' ? benchDrag.x : 186}
                        y={benchDrag?.kind === 'harv-dropper' ? benchDrag.y : 226}
                        hasSuspension={state.fixativeAdded || state.kclAdded}
                        isDragging={benchDrag?.kind === 'harv-dropper'}
                      />
                    </g>
                  )}

                  {/* 1000× Oil Microscope Viewport */}
                  <MetaphaseMicroscopeSVG
                    quality={quality}
                    caseId={state.caseId}
                    x={314}
                    y={144}
                    radius={76}
                    isAr={isAr}
                  />
                  {state.slideOnMicroscope && (
                    <g transform="translate(314, 248)">
                      <rect x="-74" y="-14" width="148" height="28" rx="8" fill={quality.validSpread ? '#ECFDF5' : '#FEF2F2'} stroke={quality.validSpread ? '#10B981' : '#DC2626'} strokeWidth="1.2" />
                      <text x="0" y="4" textAnchor="middle" fontSize="7.6" fontWeight="800" fill={quality.validSpread ? '#065F46' : '#991B1B'}>
                        {quality.validSpread
                          ? `${quality.metaphaseCells} / 200 · MI ${quality.mitoticIndexPct.toFixed(1)}%`
                          : quality.status === 'no-metaphases-wrong-tube'
                          ? '0 / 200 — Wrong Tube!'
                          : isAr ? 'انتشار غير صالح!' : 'Invalid Spread!'}
                      </text>
                    </g>
                  )}
                </g>
              )}

              {/* Active dragged proxy icon for non-dropper bench items */}
              {benchDrag && benchDrag.kind !== 'harv-dropper' && (
                <g pointerEvents="none" transform={`translate(${benchDrag.x}, ${benchDrag.y})`}>
                  <circle cx="0" cy="0" r="18" fill="rgba(14,165,233,0.18)" stroke="#0284C7" strokeWidth="2" />
                </g>
              )}

              {/* Training-ONLY GhostDragCue (strictly null in Exam Mode) */}
              <GhostDragCue
                active={state.mode === 'training' && cue.active}
                from={cue.from}
                to={cue.to}
                actionType={cue.actionType}
                targetLabel={cue.label}
                idleDelayMs={6000}
                forceShowTrigger={ghostTrigger}
                stepKey={cue.stepKey}
                labelDir={isAr ? 'rtl' : 'ltr'}
              />
            </svg>
          </div>
        </main>
      )}

      {/* ---------------- SCENE 3 (Full 46/47 Karyogram Board) ---------------- */}
      {state.scene === 'scene3' && (
        <main className="flex-1 min-h-0 flex items-center justify-center p-1 sm:p-2 overflow-hidden">
          <div className="w-full max-w-xl h-full flex items-center justify-center">
            <svg
              ref={karyoSvgRef}
              viewBox="0 0 420 520"
              className="w-full h-full max-h-[82dvh] select-none touch-none"
              style={{ touchAction: 'none', userSelect: 'none' }}
              onPointerMove={onKaryoPointerMove}
              onPointerUp={onKaryoPointerUp}
              onPointerCancel={onKaryoPointerUp}
            >
              <KaryogramBoardSVG
                state={state}
                isAr={isAr}
                drag={karyoDrag}
                selectedItemId={selectedItemId}
                onSelectGroup={(grp: KaryotypeGroupId) => {
                  labAudio.playClick();
                  setState((p) => ({ ...p, activeGroup: grp }));
                }}
                onItemPointerDown={onKaryoItemPointerDown}
              />
              <GhostDragCue
                active={state.mode === 'training' && cue.active}
                from={cue.from}
                to={cue.to}
                actionType={cue.actionType}
                targetLabel={cue.label}
                idleDelayMs={6000}
                forceShowTrigger={ghostTrigger}
                stepKey={cue.stepKey}
                labelDir={isAr ? 'rtl' : 'ltr'}
              />
            </svg>
          </div>
        </main>
      )}

      {/* ---------------- SCENE 4 (Report, Dual Decision & Reality Bridge) ---------------- */}
      {state.scene === 'scene4' && (
        <main className="flex-1 max-w-4xl w-full mx-auto p-3 sm:p-5 space-y-4 pb-12">
          {/* Quality Summary & Compact Full Karyogram Preview */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-teal-600" />
                <h2 className="text-sm font-black text-slate-900">
                  {isAr ? 'ملخص الشريحة والمؤشر الانقسامي' : 'Spread Summary & Mitotic Index'}
                </h2>
              </div>
              <span
                className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                  quality.validSpread
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                {renderChemBidi(quality.headline[lang], isAr)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                <div className="text-[10px] font-bold text-slate-500">{isAr ? 'الأنبوب المستخدم' : 'Tube Used'}</div>
                <div className="text-xs font-black text-slate-900">
                  {state.drawnTube ? VACUTAINER_TUBES[state.drawnTube].shortName[lang] : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                <div className="text-[10px] font-bold text-slate-500">{isAr ? 'الخلايا الانقسامية' : 'Metaphases'}</div>
                <div className="text-xs font-black text-slate-900 font-mono" dir="ltr">
                  {quality.metaphaseCells} / {quality.totalCellsCounted}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                <div className="text-[10px] font-bold text-slate-500">{isAr ? 'الصبغيات المرتّبة' : 'Chromosomes Placed'}</div>
                <div className="text-xs font-black text-slate-900 font-mono" dir="ltr">
                  {totalPlaced} / {totalChromosomes}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2">
                <div className="text-[10px] font-bold text-slate-500">{isAr ? 'ارتفاع الإسقاط' : 'Drop Height'}</div>
                <div className="text-xs font-black text-slate-900">
                  {state.dropHeightZone === 'optimal'
                    ? '40–60 cm ✓'
                    : state.dropHeightZone === 'low'
                    ? '< 25 cm !'
                    : '—'}
                </div>
              </div>
            </div>

            {/* Compact visual thumbnail of all 8 groups */}
            <div className="flex flex-wrap gap-1.5 justify-center bg-slate-50 rounded-xl border border-slate-200 p-2">
              {KARYOTYPE_GROUPS.map((grp) => {
                const items = getGroupChromosomes(state, grp.id);
                return (
                  <div key={grp.id} className="px-1.5 py-1 rounded-lg bg-white border border-slate-200 flex items-center gap-0.5">
                    <span className="text-[8px] font-black text-slate-500 me-1 font-mono">{grp.id}</span>
                    <svg viewBox="0 0 64 36" className="w-12 h-7">
                      {items.slice(0, 6).map((it, i) => (
                        <ChromosomeSVG
                          key={it.id}
                          kind={it.kind}
                          x={6 + i * 9.5}
                          y={18}
                          scale={0.36}
                          orientation={it.currentOrientation}
                        />
                      ))}
                    </svg>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Calculations & ISCN Formula */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
            <h3 className="text-xs sm:text-sm font-black text-slate-900">
              {isAr ? 'الحسابات والصيغة الصبغية (ISCN)' : 'Mitotic Index Calculation & ISCN Formula'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-extrabold text-slate-700">
                  {isAr ? 'المؤشر الانقسامي (%)' : 'Mitotic Index (%)'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  data-testid="karyo-input-mi"
                  value={state.enteredMitoticIndex}
                  onChange={(e) => setState((p) => ({ ...p, enteredMitoticIndex: e.target.value }))}
                  placeholder={isAr ? 'مثال: 4.0' : 'e.g. 4.0'}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-extrabold text-slate-700">
                  {isAr ? 'العدد الكلي للصبغيات' : 'Total Chromosome Count'}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  data-testid="karyo-input-count"
                  value={state.enteredTotalCount}
                  onChange={(e) => setState((p) => ({ ...p, enteredTotalCount: e.target.value }))}
                  placeholder={isAr ? 'مثال: 46 أو 47' : 'e.g. 46 or 47'}
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </label>
            </div>

            <InlineCalcCoach
              mode={state.mode}
              lang={lang}
              title={{ ar: 'حساب المؤشر الانقسامي (MI)', en: 'Mitotic Index (MI) Formula' }}
              formula="MI (%) = (Metaphases ÷ Total Counted) × 100"
              steps={[
                {
                  label: { ar: 'التعويض بالأرقام', en: 'Substitute counts' },
                  expression: `(${quality.metaphaseCells} ÷ ${quality.totalCellsCounted}) × 100`,
                },
                {
                  label: { ar: 'الناتج المتوقع', en: 'Expected result' },
                  expression: `${quality.mitoticIndexPct.toFixed(1)}%`,
                },
              ]}
              contextValues={calcContextValues}
              onOpenCalculator={() => setCalcOpen(true)}
              forceShowPostSubmit={state.submitted}
            />

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-700">
                {isAr ? 'اختر صيغة ISCN القياسية:' : 'Select Standard ISCN Nomenclature:'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {ISCN_FORMULA_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`karyo-iscn-${opt.id}`}
                    onClick={() => setState((p) => ({ ...p, selectedIscn: opt.id }))}
                    className={`px-3 py-2 rounded-xl border text-start text-[11px] font-bold cursor-pointer transition-colors ${
                      state.selectedIscn === opt.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span dir="ltr" className="font-mono">{opt.label[lang]}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Dual Decision Panel */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
            <h3 className="text-xs sm:text-sm font-black text-slate-900">
              {isAr ? 'القرار المزدوج: المخبري + السريري' : 'Dual Decision: Lab QC Verdict & Clinical Action'}
            </h3>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-700">
                {isAr ? '1) قرار جودة المختبر' : '1) Laboratory QC Verdict'}
              </div>
              {KARYOTYPE_LAB_VERDICT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`karyo-verdict-${opt.id}`}
                  onClick={() => setState((p) => ({ ...p, selectedLabVerdict: opt.id }))}
                  className={`w-full p-2.5 rounded-xl border text-start cursor-pointer transition-colors ${
                    state.selectedLabVerdict === opt.id
                      ? 'bg-sky-50 border-sky-600 text-sky-950'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11.5px] font-extrabold">{renderChemBidi(opt.label[lang], isAr)}</div>
                  <div className="text-[10px] text-slate-600">{renderChemBidi(opt.description[lang], isAr)}</div>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-700">
                {isAr ? '2) القرار السريري للمريض' : '2) Patient Clinical Decision'}
              </div>
              {KARYOTYPE_CLINICAL_DECISION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`karyo-clinical-${opt.id}`}
                  onClick={() => setState((p) => ({ ...p, selectedClinicalDecision: opt.id }))}
                  className={`w-full p-2.5 rounded-xl border text-start cursor-pointer transition-colors ${
                    state.selectedClinicalDecision === opt.id
                      ? 'bg-teal-50 border-teal-600 text-teal-950'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11.5px] font-extrabold">{renderChemBidi(opt.label[lang], isAr)}</div>
                  <div className="text-[10px] text-slate-600">{renderChemBidi(opt.description[lang], isAr)}</div>
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="karyo-submit-btn"
              onClick={handleSubmitReport}
              className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-black cursor-pointer transition-colors"
            >
              {isAr ? 'اعتماد التقرير النووي النهائي' : 'Submit Final Cytogenetics Report'}
            </button>
          </section>

          {/* Post-Lab Autopsy */}
          {state.submitted && (
            <section
              data-testid="karyo-autopsy"
              className={`rounded-2xl border p-4 space-y-3 ${
                evaluation.passed
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-amber-50 border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {evaluation.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600" />
                  )}
                  <h3 className="text-sm font-black text-slate-900">
                    {evaluation.passed
                      ? isAr ? 'تقرير معتمد وممتاز!' : 'Report Approved — Passed!'
                      : isAr ? 'يحتاج التقرير إلى مراجعة' : 'Report Requires Review'}
                  </h3>
                </div>
                <span className="text-lg font-black font-mono text-slate-900" dir="ltr">
                  {evaluation.score}/100
                </span>
              </div>

              {evaluation.findings.length > 0 && (
                <div className="space-y-2">
                  {evaluation.findings.map((f) => (
                    <div key={f.code} className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <AlertTriangle className={`w-3.5 h-3.5 ${f.severity === 'critical' ? 'text-red-600' : 'text-amber-600'}`} />
                        {renderChemBidi(f.title[lang], isAr)}
                      </div>
                      <p className="text-[11px] text-slate-700">{renderChemBidi(f.whatHappened[lang], isAr)}</p>
                      <p className="text-[11px] font-bold text-teal-800">{renderChemBidi(f.correctAction[lang], isAr)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Scene-4 ONLY Reality Bridge Atlas Card (locked until submit in Exam Mode) */}
          <KaryotypeRealityBridgeCard mode={state.mode} submitted={state.submitted} lang={lang} />
        </main>
      )}

      {/* Non-destructive Drawers / Modals */}
      <LabCalculatorDrawer
        open={calcOpen}
        onClose={() => setCalcOpen(false)}
        contextValues={calcContextValues}
        onApplyResult={(formatted) => setState((p) => ({ ...p, enteredMitoticIndex: formatted }))}
        applyTargetLabel={{ ar: 'المؤشر الانقسامي (%)', en: 'Mitotic Index (%)' }}
      />

      {labPadOpen && (
        <UnifiedLabPadModal
          labId="clinical-karyotyping-cytogenetics"
          open={labPadOpen}
          onClose={() => setLabPadOpen(false)}
          mode={toLabRunMode(state.mode)}
        />
      )}
    </div>
  );
};

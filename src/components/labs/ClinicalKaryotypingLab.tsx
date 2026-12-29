import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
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
  ZoomIn,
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
import {
  EmptyDashedSlotSVG,
  SharedPhlebotomyStage,
  VacutainerTubeSVG,
  getPhysicalDragStyle,
} from '../molecular/MolecularPrimitives';
import {
  ChromosomeSVG,
  CompoundMicroscopeSVG,
  CultureBenchSVG,
  CultureBloodTubeSVG,
  CultureFlaskSVG,
  CulturePhaVialSVG,
  DetectiveMatchCard,
  DropperReagentBottleSVG,
  GlassMicroscopeSlideSVG,
  HarvestCauseEffectCard,
  HarvestDropperSVG,
  KaryogramBoardSVG,
  KaryotypeRealityBridgeCard,
  Scene2ObservationCard,
  buildMatchSuccessProof,
  buildMismatchExplanation,
  computeKaryogramSlots,
  computeTrayPositions,
  getExamSafeCountLabel,
  type HarvestVisualPhase,
  type KaryogramDragState,
} from '../molecular/KaryotypePrimitives';
import { MetaphaseOcularViewer } from '../molecular/MetaphaseOcularViewer';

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
  | 'harv-slide'
  | 'harv-oil'
  | 'harv-focus';

const S2_ANCHORS = {
  colcemid: { x: 47, y: 69 },
  kcl: { x: 47, y: 148 },
  fixative: { x: 47, y: 227 },
  giemsa: { x: 47, y: 304 },
  harvestTube: { x: 126, y: 174 },
  rulerX: 172,
  dropZoneOptimal: { x: 212, y: 90 },
  dropperRest: { x: 146, y: 266 },
  slideRest: { x: 224, y: 300 },
  microscopeOrigin: { x: 318, y: 158 },
  microscopeStage: { x: 303, y: 162 },
  microscopeOilZone: { x: 302, y: 150 },
  microscopeFocusKnob: { x: 344, y: 194 },
  oilBottle: { x: 356, y: 304 },
} as const;

const SCENE_TABS: Array<{ id: KaryotypeSceneId; num: number; title: LocalizedText }> = [
  { id: 'scene1', num: 1, title: { ar: 'السحب', en: 'Draw' } },
  { id: 'scene2', num: 2, title: { ar: 'الحصاد والمجهر', en: 'Harvest & Scope' } },
  { id: 'scene3', num: 3, title: { ar: 'الترتيب', en: 'Sort' } },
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

  // Interactive Scene 2 compound microscope UI states (kept local so scoring engine is untouched)
  const [needleRemoved, setNeedleRemoved] = useState<boolean>(Boolean(hideStandalonePhlebotomy));
  const [oilApplied, setOilApplied] = useState(false);
  const [focusPct, setFocusPct] = useState(18);
  const [fovZoomed, setFovZoomed] = useState(false);
  const [lastHarvestPhase, setLastHarvestPhase] = useState<HarvestVisualPhase>('idle');

  // Pointer drag states
  const benchSvgRef = useRef<SVGSVGElement | null>(null);
  const karyoSvgRef = useRef<SVGSVGElement | null>(null);
  const [benchDrag, setBenchDrag] = useState<{
    kind: BenchDragKind;
    x: number;
    y: number;
    lastY: number;
    mixFlips: number;
    moved: boolean;
  } | null>(null);
  const [karyoDrag, setKaryoDrag] = useState<KaryogramDragState | null>(null);
  const [showBlueprints, setShowBlueprints] = useState<boolean>(true);
  const [matchStreak, setMatchStreak] = useState<number>(0);
  const [detectiveFeedback, setDetectiveFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [flippedItemIds, setFlippedItemIds] = useState<ReadonlySet<string>>(() => new Set());
  const [manualShowCue, setManualShowCue] = useState<boolean>(false);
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
    setNeedleRemoved(Boolean(hideStandalonePhlebotomy));
    setOilApplied(false);
    setFocusPct(18);
    setFovZoomed(false);
    setLastHarvestPhase('idle');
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
    setNeedleRemoved(Boolean(hideStandalonePhlebotomy));
    setOilApplied(false);
    setFocusPct(18);
    setFovZoomed(false);
    setLastHarvestPhase('idle');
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
    setNeedleRemoved(Boolean(hideStandalonePhlebotomy));
    setOilApplied(false);
    setFocusPct(18);
    setFovZoomed(false);
    setLastHarvestPhase('idle');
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
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svg, e.clientX, e.clientY, { pointerType: e.pointerType });
    setBenchDrag({ kind, x: pt.x, y: pt.y, lastY: pt.y, mixFlips: 0, moved: false });
  };

  const onBenchPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!benchDrag || !benchSvgRef.current) return;
    const pt = getSvgPoint(benchSvgRef.current, e.clientX, e.clientY, { pointerType: e.pointerType });
    let mixFlips = benchDrag.mixFlips;
    let lastY = benchDrag.lastY;
    const moved = benchDrag.moved || Math.hypot(pt.x - benchDrag.x, pt.y - benchDrag.y) > 4;

    if (benchDrag.kind === 'filled-tube-mix' && Math.abs(pt.y - lastY) >= 24) {
      mixFlips += 1;
      lastY = pt.y;
      setState((prev) => ({
        ...prev,
        inversionCount: Math.min(8, prev.inversionCount + 1),
      }));
      labAudio.playClick();
    }

    if (benchDrag.kind === 'harv-focus') {
      const dy = lastY - pt.y;
      if (Math.abs(dy) >= 2) {
        lastY = pt.y;
        setFocusPct((prev) => {
          const next = Math.max(0, Math.min(100, prev + dy * 1.9));
          if (prev < 80 && next >= 80) {
            labAudio.playSuccess();
            setFovZoomed(true);
          }
          return next;
        });
      }
    }

    setBenchDrag({ kind: benchDrag.kind, x: pt.x, y: pt.y, lastY, mixFlips, moved });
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

    // Scene 2: Harvest, Drop Height, G-Banding & Compound Microscope
    const nearTube =
      Math.hypot(x - S2_ANCHORS.harvestTube.x, y - S2_ANCHORS.harvestTube.y) < 62;
    if (kind === 'harv-colcemid' && nearTube) {
      setState((p) => ({ ...p, colcemidAdded: true }));
      setLastHarvestPhase('colcemid');
      labAudio.playSuccess();
      showToast(isAr ? 'تم إيقاف الخلايا في الطور الاستوائي بـ Colcemid' : 'Cells arrested in metaphase with Colcemid', 'ok');
      return;
    }
    if (kind === 'harv-kcl' && nearTube) {
      setState((p) => ({ ...p, kclAdded: true }));
      setLastHarvestPhase('kcl');
      labAudio.playSuccess();
      showToast(isAr ? 'تم الانتفاخ الأسموزي بمحلول 0.075 M KCl' : 'Hypotonic 0.075 M KCl swelling complete', 'ok');
      return;
    }
    if (kind === 'harv-fixative' && nearTube) {
      setState((p) => ({ ...p, fixativeAdded: true }));
      setLastHarvestPhase('fixative');
      labAudio.playSuccess();
      showToast(isAr ? "تم التثبيت بمحلول Carnoy's (3:1)" : "Fixed in Carnoy's (3:1) methanol/acetic acid", 'ok');
      return;
    }
    if (kind === 'harv-dropper' && x > 140 && x < 268) {
      const zone = y <= 138 ? 'optimal' : 'low';
      setState((p) => ({
        ...p,
        slideDropped: true,
        dropHeightZone: zone,
      }));
      setLastHarvestPhase(zone === 'optimal' ? 'dropped-optimal' : 'dropped-low');
      labAudio.playSuccess();
      showToast(
        zone === 'optimal'
          ? isAr
            ? 'ارتفاع مثالي (40–60 cm) — انفجرت الخلايا بوضوح!'
            : 'Optimal height (40–60 cm) — clean chromosome burst!'
          : isAr
          ? 'ارتفاع منخفض (< 25 cm)! قد تتداخل الصبغيات.'
          : 'Low drop height (< 25 cm)! Chromosomes may overlap.',
        zone === 'optimal' ? 'ok' : 'warn'
      );
      return;
    }
    if (kind === 'harv-giemsa' && state.slideDropped && x > 140 && x < 276 && y > 220) {
      setState((p) => ({ ...p, trypsinGiemsaDone: true }));
      setLastHarvestPhase('stained');
      labAudio.playSuccess();
      showToast(isAr ? 'تم تلوين G-Band — اسحب الشريحة إلى منصة المجهر' : 'G-band stained — drag slide onto microscope stage', 'ok');
      return;
    }
    if (kind === 'harv-slide' && x > 250 && y < 252) {
      setState((p) => ({ ...p, slideOnMicroscope: true, microscopeInspected: true }));
      setFocusPct((prev) => Math.max(prev, 18));
      labAudio.playSuccess();
      showToast(
        isAr
          ? 'تم تثبيت الشريحة! أضف زيت الغمر (اختياري) وأدر مقبض البؤرة.'
          : 'Slide clamped! Add immersion oil (optional) & drag Focus knob.',
        'ok'
      );
      return;
    }
    if (kind === 'harv-oil' && state.slideOnMicroscope && Math.hypot(x - S2_ANCHORS.microscopeOilZone.x, y - S2_ANCHORS.microscopeOilZone.y) < 62) {
      setOilApplied(true);
      labAudio.playSuccess();
      showToast(
        isAr
          ? 'أُضيف زيت الغمر 100× OIL — أدر مقبض البؤرة للتوضيح'
          : 'Immersion oil applied — drag Focus knob to sharpen 1000×',
        'ok'
      );
      return;
    }
    if (kind === 'harv-focus' && state.slideOnMicroscope && !benchDrag.moved) {
      // Quick tap on focus knob advances focus smoothly toward sharp 100%
      setFocusPct((prev) => {
        const next = Math.min(100, prev + 32);
        if (prev < 80 && next >= 80) {
          labAudio.playSuccess();
          setFovZoomed(true);
        } else {
          labAudio.playClick();
        }
        return next;
      });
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
    const pt = getSvgPoint(svg, e.clientX, e.clientY, { pointerType: e.pointerType });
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
    const pt = getSvgPoint(karyoSvgRef.current, e.clientX, e.clientY, { pointerType: e.pointerType });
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
      const nextOrientation = item.currentOrientation === 0 ? 180 : 0;
      setState((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === item.id
            ? { ...it, currentOrientation: nextOrientation }
            : it
        ),
      }));
      if (state.mode === 'training') {
        setFlippedItemIds((prev) => {
          const next = new Set(prev);
          if (nextOrientation === 0) next.add(item.id);
          return next;
        });
        setDetectiveFeedback(
          nextOrientation === 0
            ? {
                tone: 'ok',
                text: isAr
                  ? 'أحسنت! الذراع القصير p الآن للأعلى وفق ISCN — اسحبه إلى زوجه المطابق.'
                  : 'Nice! Short p-arm is now upright per ISCN — drag to its matching pair.',
              }
            : {
                tone: 'warn',
                text: isAr
                  ? 'انقلب الصبغي (p للأسفل). انقر مجدداً لإعادته وفق قاعدة ISCN.'
                  : 'Flipped upside-down (p-arm down). Tap again to orient upright per ISCN.',
              }
        );
      }
      return;
    }

    // Drop below tray line → return to tray
    if (drag.y > 214) {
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

    // In Training Mode, softly bounce wrong pair or upside-down with comparative educational feedback
    if (state.mode === 'training') {
      if (item.currentOrientation === 180) {
        setState((prev) => ({ ...prev, upsideDownAttempts: prev.upsideDownAttempts + 1 }));
        setMatchStreak(0);
        setDetectiveFeedback({
          tone: 'warn',
          text: isAr
            ? 'مقلوب! حسب قاعدة ISCN نضع الذراع القصير p دائماً للأعلى والذراع الطويل q للأسفل — انقر لتدويره 180° أولاً.'
            : 'Inverted! ISCN requires the short p-arm UP and long q-arm DOWN — tap to flip 180° first.',
        });
        return;
      }
      if (nearest.pairKey !== item.expectedPairKey) {
        setState((prev) => ({ ...prev, wrongGroupAttempts: prev.wrongGroupAttempts + 1 }));
        setMatchStreak(0);
        setDetectiveFeedback({
          tone: 'warn',
          text: buildMismatchExplanation(item, nearest.pairKey, isAr),
        });
        return;
      }
    }

    // Commit placement (swap gracefully if occupied)
    labAudio.playSuccess();
    setManualShowCue(false);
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
    if (state.mode === 'training') {
      setMatchStreak((s) => s + 1);
      setDetectiveFeedback({
        tone: 'ok',
        text: buildMatchSuccessProof(item, flippedItemIds.has(item.id), isAr),
      });
    }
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
      if (!needleRemoved) {
        return {
          instruction: isAr ? 'اسحب إبرة الفراشة للخارج من الوريد' : 'Pull butterfly needle out of vein',
          active: true, from: { x: 204, y: 94 }, to: { x: 262, y: 74 }, actionType: 'drag',
          label: isAr ? 'اسحب' : 'Pull', stepKey: 'p-rm-needle',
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
          active: true, from: S2_ANCHORS.colcemid, to: S2_ANCHORS.harvestTube, actionType: 'drag',
          label: 'Colcemid', stepKey: 'h-col',
        };
      }
      if (!state.kclAdded) {
        return {
          instruction: isAr ? 'اسحب 0.075 M KCl لانتفاخ الخلايا' : 'Add hypotonic 0.075 M KCl',
          active: true, from: S2_ANCHORS.kcl, to: S2_ANCHORS.harvestTube, actionType: 'drag',
          label: '0.075 M KCl', stepKey: 'h-kcl',
        };
      }
      if (!state.fixativeAdded) {
        return {
          instruction: isAr ? "اسحب مثبت Carnoy's (3:1) على الأنبوب" : "Add Carnoy's (3:1) fixative",
          active: true, from: S2_ANCHORS.fixative, to: S2_ANCHORS.harvestTube, actionType: 'drag',
          label: "Carnoy's", stepKey: 'h-fix',
        };
      }
      if (!state.slideDropped) {
        return {
          instruction: isAr ? 'ارفع القطّارة فوق 40–60 cm وأسقط على الشريحة' : 'Raise dropper to 40–60 cm zone & drop onto slide',
          active: true, from: S2_ANCHORS.dropperRest, to: S2_ANCHORS.dropZoneOptimal, actionType: 'drag',
          label: '40–60 cm', stepKey: 'h-drop',
        };
      }
      if (!state.trypsinGiemsaDone) {
        return {
          instruction: isAr ? 'اسحب صبغة Trypsin + Giemsa لتلوين الشريحة' : 'Apply Trypsin + Giemsa G-band stain',
          active: true, from: S2_ANCHORS.giemsa, to: S2_ANCHORS.slideRest, actionType: 'drag',
          label: 'G-Band', stepKey: 'h-giemsa',
        };
      }
      if (!state.slideOnMicroscope) {
        return {
          instruction: isAr ? 'اسحب الشريحة الملوّنة إلى منصة المجهر' : 'Drag stained slide onto microscope stage clips',
          active: true, from: S2_ANCHORS.slideRest, to: S2_ANCHORS.microscopeStage, actionType: 'drag',
          label: isAr ? 'المنصة' : 'Stage', stepKey: 'h-scope',
        };
      }
      if (!oilApplied && focusPct < 80) {
        return {
          instruction: isAr ? 'اسحب زيت الغمر فوق الشريحة ثم اضبط البؤرة' : 'Drop immersion oil on slide, then focus knob',
          active: true, from: S2_ANCHORS.oilBottle, to: S2_ANCHORS.microscopeOilZone, actionType: 'drag',
          label: '100× OIL', stepKey: 'h-oil',
        };
      }
      if (focusPct < 80) {
        return {
          instruction: isAr ? 'اسحب مقبض البؤرة للأعلى لتوضيح الصورة 1000× OIL' : 'Drag Focus knob upward to sharpen 1000× OIL',
          active: true, from: S2_ANCHORS.microscopeFocusKnob, to: { x: S2_ANCHORS.microscopeFocusKnob.x, y: S2_ANCHORS.microscopeFocusKnob.y - 44 }, actionType: 'drag',
          label: isAr ? 'توضيح' : 'Focus', stepKey: 'h-focus',
        };
      }
      return {
        instruction: isAr
          ? 'افحص الانتشار المجهري وحدّد الصبغيات الشاذة'
          : 'Inspect the 1000× metaphase spread',
        active: false, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, actionType: 'tap',
        label: '', stepKey: 'h-done',
      };
    }

    // Scene 3: exact dynamic tray position -> matching pair slot (auto-quiet after 2 placements unless "؟ أرني" clicked!)
    const groupItems = getGroupChromosomes(state, state.activeGroup);
    const trayPositions = computeTrayPositions(groupItems);
    const firstEntry = trayPositions[0];
    const autoCueAllowed = totalPlaced < 2 || manualShowCue;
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
      const countLbl = getExamSafeCountLabel(totalPlaced, totalChromosomes, state.mode, isAr);
      return {
        instruction: isAr
          ? state.mode === 'exam'
            ? `رتّب الصبغيات وفق الطول وموضع القسيم والأشرطة (${countLbl})`
            : needsFlip
            ? 'الصبغي مقلوب! انقر لتدويره 180° (الذراع p للأعلى)'
            : `اسحب الصبغي إلى زوجه المطابق (${countLbl})`
          : state.mode === 'exam'
          ? `Sort chromosomes by length, centromere & G-bands (${countLbl})`
          : needsFlip
          ? 'Upside-down! Tap to rotate 180° (p-arm up)'
          : `Drag chromosome into its matching pair (${countLbl})`,
        active: autoCueAllowed,
        // Offset tap cue above chromosome so label never covers G-bands or p/q markers
        from: needsFlip ? { x: firstEntry.x, y: firstEntry.y - 36 } : { x: firstEntry.x, y: firstEntry.y },
        to: targetSlot ? { x: targetSlot.cx, y: targetSlot.cy } : { x: 210, y: 159 },
        actionType: needsFlip ? 'tap' : 'drag',
        label: needsFlip ? (isAr ? 'تدوير 180°' : 'Flip 180°') : isAr ? 'أفلت' : 'Drop',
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
      const tabCy = 12 + row * 30 + 13;
      const countLbl = getExamSafeCountLabel(totalPlaced, totalChromosomes, state.mode, isAr);
      return {
        instruction: isAr
          ? `اكتملت المجموعة! انتقل إلى المجموعة ${nextGrp.label} (${countLbl})`
          : `Group complete! Tap Group ${nextGrp.label} (${countLbl})`,
        active: autoCueAllowed,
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
  }, [state, isAr, oilApplied, focusPct, quality.mitoticIndexPct, quality.metaphaseCells, totalPlaced, totalChromosomes, manualShowCue]);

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
    state.tourniquetRemoved &&
    state.alcoholWiped &&
    state.needleInserted &&
    needleRemoved &&
    state.tubeFillPct >= 100 &&
    state.gauzeApplied &&
    state.inversionCount >= 8;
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
            {isAr ? 'التنميط النووي' : 'Clinical Karyotyping & G-Banding'}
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
    <nav className="shrink-0 bg-slate-50 border-b border-slate-200 px-1.5 sm:px-2.5 py-1 flex items-center justify-between gap-1">
      {SCENE_TABS.map((t) => {
        const active = state.scene === t.id;
        return (
          <button
            key={t.id}
            type="button"
            data-testid={`karyo-scene-tab-${t.id}`}
            onClick={() => setState((p) => ({ ...p, scene: t.id }))}
            className={`min-w-0 flex-1 h-7 px-1 sm:px-2 rounded-lg text-[10px] font-extrabold whitespace-nowrap inline-flex items-center justify-center gap-0.5 border cursor-pointer transition-colors ${
              active
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono text-[9.5px]">{t.num}.</span>
            <span className="truncate">{t.title[lang]}</span>
          </button>
        );
      })}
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
          ? 'min-h-[100dvh] flex flex-col bg-slate-100 text-slate-900 safe-area-lab'
          : 'h-[100dvh] flex flex-col overflow-hidden bg-slate-100 text-slate-900 safe-area-lab lab-safe-scroll-landscape'
      }
    >
      {renderHeader()}
      {renderSceneTabs()}

      {state.scene !== 'scene4' && (
        <PinnedStepBanner
          mode={state.mode}
          instruction={renderChemBidi(cue.instruction, isAr)}
          onShowMe={
            state.mode === 'training'
              ? () => {
                  setManualShowCue(true);
                  setGhostTrigger((c) => c + 1);
                }
              : undefined
          }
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
              {state.scene === 'scene2' && state.slideOnMicroscope && !fovZoomed && (
                <button
                  type="button"
                  data-testid="karyo-after-scope-btn"
                  onClick={() => setState((p) => ({ ...p, scene: isRuinedInExam ? 'scene4' : 'scene3' }))}
                  className={`h-7 px-3 rounded-full text-white text-[12px] font-extrabold cursor-pointer whitespace-nowrap ${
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
                  className="h-7 px-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                    {getExamSafeCountLabel(totalPlaced, totalChromosomes, state.mode, isAr)}
                  </span>{' '}
                  · {isAr ? 'التقرير ←' : 'Report →'}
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
        <main className="flex-1 min-h-0 flex flex-col items-center justify-between px-3 py-2 gap-2 overflow-hidden">
          {/* Training-only compact Case Switcher + Scene 2 Bench FOV Zoom button */}
          {((state.mode === 'training' && !fixedCaseId) || (state.scene === 'scene2' && state.slideOnMicroscope && !fovZoomed)) && (
          <div className="shrink-0 w-full max-w-[460px] flex items-center justify-between gap-2 min-h-[28px]">
            {state.mode === 'training' && !fixedCaseId ? (
              <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
                {KARYOTYPE_TRAINING_CASE_IDS.map((cid) => {
                  const isDown = cid === 'down-tsh';
                  const isCml = cid === 'cml-hbsag';
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleCaseSwitch(cid)}
                      className={`h-7 px-2.5 rounded-lg text-[12.5px] font-bold border cursor-pointer whitespace-nowrap ${
                        state.caseId === cid
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-teal-800 border-teal-200 hover:bg-teal-50'
                      }`}
                    >
                      {isCml ? (
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          CML t(9;22)
                        </span>
                      ) : isDown ? (
                        <>
                          {isAr ? 'داون ' : 'Down '}
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                            (47, XX, +21)
                          </span>
                        </>
                      ) : (
                        <>
                          {isAr ? 'سليم ' : 'Control '}
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                            (46, XY)
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span />
            )}

            {state.scene === 'scene2' && state.slideOnMicroscope && !fovZoomed && (
              <button
                type="button"
                data-testid="karyo-fov-toggle"
                onClick={() => setFovZoomed(true)}
                className="h-7 px-3 rounded-lg border border-sky-600 bg-sky-600 hover:bg-sky-700 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isAr ? (
                    <>
                      {'العدسة '}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">1000× OIL</span>
                    </>
                  ) : (
                    '1000× OIL View'
                  )}
                </span>
              </button>
            )}
          </div>
          )}

          {/* Live Cause → Effect "Why?" Cell Preview Card — ABOVE Scene 2 Bench (Training Mode ONLY!) */}
          {state.scene === 'scene2' && !fovZoomed && state.mode === 'training' && (
            <HarvestCauseEffectCard phase={lastHarvestPhase} lang={lang} />
          )}

          {state.scene === 'scene1' && state.scene1Stage === 'phlebotomy' ? (
            <div className="w-full max-w-[460px] flex-1 min-h-0 flex flex-col">
              <SharedPhlebotomyStage
                mode={state.mode}
                isAr={isAr}
                requiredTube="HEP"
                requiredTubeReasonAr="هيبارين الصوديوم الأخضر يُبقي الخلايا حيّة للانقسام والزراعة"
                requiredTubeReasonEn="Green Sodium Heparin keeps lymphocytes alive for mitosis & culture"
                hasTourniquet
                tourniquetApplied={state.tourniquetApplied}
                tourniquetRemoved={state.tourniquetRemoved}
                tourniquetSeconds={state.tourniquetSeconds}
                alcoholWiped={state.alcoholWiped}
                needleInserted={state.needleInserted}
                needleRemoved={needleRemoved}
                selectedTube={state.selectedTube}
                tubeFillPct={state.tubeFillPct}
                gauzeApplied={state.gauzeApplied}
                inversionCount={state.inversionCount}
                requiredInversions={8}
                hemolyzed={state.hemolyzed}
                showMeTrigger={ghostTrigger}
                onTourniquetApply={() => setState((p) => ({ ...p, tourniquetApplied: true }))}
                onTourniquetRemove={() => setState((p) => ({ ...p, tourniquetRemoved: true }))}
                onAlcoholComplete={() => setState((p) => ({ ...p, alcoholWiped: true }))}
                onNeedleInsert={() =>
                  setState((p) => ({
                    ...p,
                    needleInserted: true,
                    drawnTube: p.selectedTube,
                    tubeFillPct: p.selectedTube ? 100 : p.tubeFillPct,
                  }))
                }
                onNeedleRemove={() => setNeedleRemoved(true)}
                onTubeMount={(tubeType) =>
                  setState((p) => ({
                    ...p,
                    selectedTube: tubeType,
                    drawnTube: tubeType,
                    tubeFillPct: p.needleInserted ? 100 : p.tubeFillPct,
                  }))
                }
                onGauzeApply={() => setState((p) => ({ ...p, gauzeApplied: true }))}
                onInvertStep={(vigorous) =>
                  setState((p) => ({
                    ...p,
                    inversionCount: Math.min(8, p.inversionCount + 1),
                    hemolyzed: p.hemolyzed || vigorous,
                  }))
                }
                onNotice={(text, tone) => showToast(text, tone)}
                nextButtonLabel={isAr ? 'إلى الزراعة' : 'To Culture'}
                onNextStage={() => setState((p) => ({ ...p, scene1Stage: 'culture' }))}
              />
            </div>
          ) : state.scene === 'scene2' && fovZoomed && state.slideOnMicroscope ? (
            /* Balanced Zero-Whitespace 390×844 Optical Microscope Workspace (Matching Microbiology!) */
            <div className="w-full max-w-[460px] flex-1 min-h-0 flex flex-col gap-2">
              <MetaphaseOcularViewer
                quality={quality}
                caseId={state.caseId}
                specimenId={currentCase.mrn}
                mode={state.mode}
                isAr={isAr}
                oilApplied={oilApplied}
                focusPct={focusPct}
                onOilChange={setOilApplied}
                onFocusPctChange={setFocusPct}
              />

              {/* Sleek non-button telemetry chip row right along the microscope frame */}
              <div
                data-testid="karyo-mi-telemetry"
                className="shrink-0 w-full flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-[12.5px] font-semibold text-slate-800 shadow-2xs"
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span>{isAr ? 'مؤشر الانقسام' : 'Mitotic Index'}</span>
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono font-extrabold text-slate-950">
                    {`(MI): ${quality.mitoticIndexPct.toFixed(1)}%`}
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono font-bold text-slate-900">
                    {`${quality.metaphaseCells} / 200`}
                  </span>
                  <span>{isAr ? 'خلية' : 'cells'}</span>
                  {state.mode === 'training' && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[12px] font-bold ${
                        quality.validSpread
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border border-rose-200'
                      }`}
                    >
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">≥ 2%</span>
                      {isAr ? ' كافٍ للتحليل' : ' sufficient'}
                    </span>
                  )}
                </span>
              </div>

              {/* Prominent High-Contrast Teaching & Observation Card (directly beneath viewer!) */}
              <Scene2ObservationCard
                caseId={state.caseId}
                mode={state.mode}
                lang={lang}
                initialPhase={lastHarvestPhase}
                appliedPhases={[
                  ...(state.colcemidAdded ? (['colcemid'] as const) : []),
                  ...(state.kclAdded ? (['kcl'] as const) : []),
                  ...(state.fixativeAdded ? (['fixative'] as const) : []),
                  ...(state.slideDropped
                    ? ([(state.dropHeightZone === 'low' ? 'dropped-low' : 'dropped-optimal') as HarvestVisualPhase])
                    : []),
                  ...(state.trypsinGiemsaDone ? (['stained'] as const) : []),
                ]}
              />

              {/* Crisp Thumb-Friendly 2-Button Bottom Action Footer (min-h-44px, 13.5–14px bold) */}
              <div className="shrink-0 grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="karyo-fov-toggle"
                  onClick={() => {
                    labAudio.playClick();
                    setFovZoomed(false);
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'العودة للمنضدة' : 'Back to Bench'}</span>
                </button>
                <button
                  type="button"
                  data-testid="karyo-after-scope-btn"
                  onClick={() => {
                    labAudio.playSuccess();
                    setState((p) => ({ ...p, scene: isRuinedInExam ? 'scene4' : 'scene3' }));
                  }}
                  className={`min-h-[44px] px-3 rounded-xl text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
                    isRuinedInExam ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <span>
                    {isRuinedInExam
                      ? isAr ? 'إصدار رفض العينة ←' : 'Go Reject Sample →'
                      : isAr ? 'ترتيب الصبغيات ←' : 'Sort Karyotype →'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
          <div className="w-full max-w-[460px] flex-1 min-h-0 rounded-2xl border border-slate-200 bg-slate-50 shadow-xs overflow-hidden flex items-center justify-center">
            <svg
              ref={benchSvgRef}
              viewBox={state.scene === 'scene2' ? '0 32 400 322' : '0 0 400 356'}
              preserveAspectRatio="xMidYMid meet"
              direction="ltr"
              className="w-full h-full select-none touch-none"
              style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
              onPointerMove={onBenchPointerMove}
              onPointerUp={onBenchPointerUp}
              onPointerCancel={onBenchPointerUp}
            >
              {/* Soft clinical bench backdrop */}
              <rect
                x="0"
                y={state.scene === 'scene2' ? 32 : 0}
                width="400"
                height={state.scene === 'scene2' ? 322 : 356}
                fill="#F8FAFC"
              />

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
                    hideBloodTube={benchDrag?.kind === 'culture-blood'}
                    hidePhaVial={benchDrag?.kind === 'culture-pha'}
                    hideFlask={benchDrag?.kind === 'culture-flask'}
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
                      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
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
                      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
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
                      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
                      onPointerDown={(e) => startBenchDrag(e, 'culture-flask')}
                    />
                  )}
                </g>
              )}

              {/* ---- Scene 2: Real Bottles, Slide Drop Ruler & Compound Microscope ---- */}
              {state.scene === 'scene2' && (
                <g>
                    {/* Subtle tabletop shelf strip & widened reagent rack */}
                    <rect x="6" y="294" width="388" height="56" rx="12" fill="#E2E8F0" opacity="0.52" />
                    <rect x="6" y="36" width="82" height="314" rx="12" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />

                    {/* 3 Realistic Glass Dropper Reagent Bottles + Coplin Stain Jar (dashed slot while airborne!) */}
                    {benchDrag?.kind === 'harv-colcemid' ? (
                      <EmptyDashedSlotSVG x={S2_ANCHORS.colcemid.x} y={S2_ANCHORS.colcemid.y} w={34} h={48} rx={8} label="Colcemid" isAr={false} />
                    ) : (
                      <DropperReagentBottleSVG
                        x={S2_ANCHORS.colcemid.x}
                        y={S2_ANCHORS.colcemid.y}
                        label="Colc"
                        subLabel="Colcemid"
                        capColor="#7C3AED"
                        liquidColor="#A78BFA"
                        tintColor="#F5F3FF"
                        done={state.colcemidAdded}
                        highlight={!state.colcemidAdded}
                        isAr={isAr}
                        testId="vial-colcemid"
                        onPointerDown={(e) => startBenchDrag(e, 'harv-colcemid')}
                      />
                    )}
                    {benchDrag?.kind === 'harv-kcl' ? (
                      <EmptyDashedSlotSVG x={S2_ANCHORS.kcl.x} y={S2_ANCHORS.kcl.y} w={34} h={48} rx={8} label="KCl" isAr={false} />
                    ) : (
                      <DropperReagentBottleSVG
                        x={S2_ANCHORS.kcl.x}
                        y={S2_ANCHORS.kcl.y}
                        label="KCl"
                        subLabel="0.075 M KCl"
                        capColor="#0284C7"
                        liquidColor="#7DD3FC"
                        tintColor="#F0F9FF"
                        done={state.kclAdded}
                        highlight={state.colcemidAdded && !state.kclAdded}
                        isAr={isAr}
                        testId="vial-kcl"
                        onPointerDown={(e) => startBenchDrag(e, 'harv-kcl')}
                      />
                    )}
                    {benchDrag?.kind === 'harv-fixative' ? (
                      <EmptyDashedSlotSVG x={S2_ANCHORS.fixative.x} y={S2_ANCHORS.fixative.y} w={34} h={48} rx={8} label="3:1" isAr={false} />
                    ) : (
                      <DropperReagentBottleSVG
                        x={S2_ANCHORS.fixative.x}
                        y={S2_ANCHORS.fixative.y}
                        label="3:1"
                        subLabel="Carnoy's"
                        capColor="#0F766E"
                        liquidColor="#99F6E4"
                        tintColor="#F0FDFA"
                        done={state.fixativeAdded}
                        highlight={state.kclAdded && !state.fixativeAdded}
                        isAr={isAr}
                        testId="vial-fixative"
                        onPointerDown={(e) => startBenchDrag(e, 'harv-fixative')}
                      />
                    )}
                    {benchDrag?.kind === 'harv-giemsa' ? (
                      <EmptyDashedSlotSVG x={S2_ANCHORS.giemsa.x} y={S2_ANCHORS.giemsa.y} w={42} h={44} rx={8} label="G-Band" isAr={false} />
                    ) : (
                      <DropperReagentBottleSVG
                        x={S2_ANCHORS.giemsa.x}
                        y={S2_ANCHORS.giemsa.y}
                        variant="stain-jar"
                        label="G-Band"
                        subLabel={isAr ? 'تلوين Giemsa' : 'Trypsin+Giemsa'}
                        capColor="#4C1D95"
                        liquidColor="#6D28D9"
                        tintColor="#EDE9FE"
                        done={state.trypsinGiemsaDone}
                        highlight={state.slideDropped && !state.trypsinGiemsaDone}
                        isAr={isAr}
                        testId="vial-giemsa"
                        onPointerDown={(e) => startBenchDrag(e, 'harv-giemsa')}
                      />
                    )}

                    {/* Conical 15 mL Harvest Tube */}
                    <g transform={`translate(${S2_ANCHORS.harvestTube.x}, ${S2_ANCHORS.harvestTube.y})`} data-testid="harvest-tube">
                      {/* Soft tube collar cap */}
                      <rect x="-17" y="-60" width="34" height="9" rx="2.5" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
                      <path d="M -16 -51 L 16 -51 L 14.5 16 L 0 54 L -14.5 16 Z" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
                      <path
                        d="M -13.5 -6 L 13.5 -6 L 12.6 16 L 0 49 L -12.6 16 Z"
                        fill={state.fixativeAdded ? '#CBD5E1' : state.kclAdded ? '#BAE6FD' : state.colcemidAdded ? '#DDD6FE' : '#FECDD3'}
                      />
                      {/* Cell pellet button at conical tip */}
                      <ellipse cx="0" cy="40" rx="5" ry="3.5" fill={state.fixativeAdded ? '#FFFFFF' : '#9F1239'} opacity={state.fixativeAdded ? 0.92 : 0.72} />
                      {/* Graduations */}
                      {[-32, -16, 0, 16].map((gy) => (
                        <line key={gy} x1="-13" y1={gy} x2="-7" y2={gy} stroke="#64748B" strokeWidth="0.9" />
                      ))}
                      <text
                        x="0"
                        y="-67"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#0F172A"
                        direction={isAr ? 'rtl' : 'ltr'}
                        unicodeBidi="plaintext"
                      >
                        {isAr ? 'أنبوب الحصاد' : 'Cell Pellet'}
                      </text>
                    </g>

                    {/* Drop Height Ruler (strictly LTR-isolated height badges!) */}
                    <g transform={`translate(${S2_ANCHORS.rulerX}, 0)`}>
                      <rect x="0" y="48" width="10" height="178" rx="4" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
                      <rect x="0" y="48" width="10" height="86" rx="3" fill="#BBF7D0" stroke="#16A34A" strokeWidth="1" />
                      {/* Optimal target drop line */}
                      <line x1="12" y1="90" x2="68" y2="90" stroke="#16A34A" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.7" />
                      <text
                        x="42"
                        y="64"
                        textAnchor="middle"
                        fontSize="9.8"
                        fontWeight="800"
                        fill="#15803D"
                        fontFamily="ui-monospace, monospace"
                        direction="ltr"
                      >
                        40–60 cm
                      </text>
                      <text
                        x="42"
                        y="182"
                        textAnchor="middle"
                        fontSize="9.6"
                        fontWeight="800"
                        fill="#B45309"
                        fontFamily="ui-monospace, monospace"
                        direction="ltr"
                      >
                        &lt; 25 cm
                      </text>
                    </g>

                    {/* Translucent Frosted-End Glass Slide (dashed slot while airborne, hidden once clamped on stage) */}
                    {!state.slideOnMicroscope &&
                      (benchDrag?.kind === 'harv-slide' ? (
                        <EmptyDashedSlotSVG x={S2_ANCHORS.slideRest.x} y={S2_ANCHORS.slideRest.y} w={80} h={24} rx={4} isAr={isAr} />
                      ) : (
                        <GlassMicroscopeSlideSVG
                          x={S2_ANCHORS.slideRest.x}
                          y={S2_ANCHORS.slideRest.y}
                          dropped={state.slideDropped}
                          stained={state.trypsinGiemsaDone}
                          isAr={isAr}
                          draggable={state.slideDropped}
                          highlight={state.trypsinGiemsaDone && !state.slideOnMicroscope}
                          onPointerDown={(e) => {
                            if (state.slideDropped) startBenchDrag(e, 'harv-slide');
                          }}
                        />
                      ))}

                    {/* Draggable Pasteur Dropper (dashed slot while airborne) */}
                    {!state.slideDropped &&
                      (benchDrag?.kind === 'harv-dropper' ? (
                        <EmptyDashedSlotSVG x={S2_ANCHORS.dropperRest.x} y={S2_ANCHORS.dropperRest.y - 8} w={20} h={50} rx={6} isAr={isAr} />
                      ) : (
                        <g style={{ touchAction: 'none', userSelect: 'none' }} onPointerDown={(e) => startBenchDrag(e, 'harv-dropper')}>
                          <HarvestDropperSVG
                            x={S2_ANCHORS.dropperRest.x}
                            y={S2_ANCHORS.dropperRest.y}
                            hasSuspension={state.fixativeAdded || state.kclAdded}
                            showLabel
                            isAr={isAr}
                          />
                        </g>
                      ))}

                    {/* Real Interactive Brand-Neutral Compound Microscope */}
                    <CompoundMicroscopeSVG
                      x={S2_ANCHORS.microscopeOrigin.x}
                      y={S2_ANCHORS.microscopeOrigin.y}
                      slidePlaced={state.slideOnMicroscope}
                      oilApplied={oilApplied}
                      focusPct={focusPct}
                      isAr={isAr}
                      highlightZone={
                        state.trypsinGiemsaDone && !state.slideOnMicroscope
                          ? 'stage'
                          : state.slideOnMicroscope && !oilApplied && focusPct < 80
                          ? 'oil'
                          : state.slideOnMicroscope && focusPct < 80
                          ? 'focus'
                          : null
                      }
                      onFocusPointerDown={(e) => startBenchDrag(e, 'harv-focus')}
                    />

                    {/* Immersion Oil Dropper Vial right beside Microscope base */}
                    {benchDrag?.kind === 'harv-oil' ? (
                      <EmptyDashedSlotSVG x={S2_ANCHORS.oilBottle.x} y={S2_ANCHORS.oilBottle.y} w={30} h={46} rx={8} label="OIL" isAr={false} />
                    ) : (
                      <DropperReagentBottleSVG
                        x={S2_ANCHORS.oilBottle.x}
                        y={S2_ANCHORS.oilBottle.y}
                        label="OIL"
                        subLabel={isAr ? 'زيت غمر' : 'Imm. Oil'}
                        capColor="#CA8A04"
                        liquidColor="#FDE047"
                        tintColor="#FEFCE8"
                        done={oilApplied}
                        highlight={state.slideOnMicroscope && !oilApplied && focusPct < 80}
                        isAr={isAr}
                        testId="vial-oil"
                        onPointerDown={(e) => startBenchDrag(e, 'harv-oil')}
                      />
                    )}

                    {/* Clean compact status pill ONLY after slide is placed AND focused */}
                    {state.slideOnMicroscope && focusPct >= 80 && (
                      <g
                        transform="translate(204, 304)"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setFovZoomed(true)}
                      >
                        <rect
                          x="-66"
                          y="-14"
                          width="132"
                          height="28"
                          rx="9"
                          fill={quality.validSpread ? '#ECFDF5' : '#FEF2F2'}
                          stroke={quality.validSpread ? '#10B981' : '#DC2626'}
                          strokeWidth="1.2"
                        />
                        <text
                          x="0"
                          y="-1"
                          textAnchor="middle"
                          fontSize="7.4"
                          fontWeight="900"
                          fill={quality.validSpread ? '#065F46' : '#991B1B'}
                          fontFamily="ui-monospace, monospace"
                          direction="ltr"
                        >
                          {quality.validSpread
                            ? `1000× OIL · MI ${quality.mitoticIndexPct.toFixed(1)}%`
                            : '0 / 200 · INVALID'}
                        </text>
                        <text
                          x="0"
                          y="9.5"
                          textAnchor="middle"
                          fontSize="6.7"
                          fontWeight="800"
                          fill="#0369A1"
                          direction={isAr ? 'rtl' : 'ltr'}
                          unicodeBidi="plaintext"
                        >
                          {isAr ? 'انقر لتكبير العدسة' : 'Tap to zoom lens'}
                        </text>
                      </g>
                    )}
                  </g>
              )}

              {/* TOP SVG LAYER: Real physical dragged object (ZERO generic circle proxy!) */}
              {benchDrag && benchDrag.kind !== 'harv-focus' && benchDrag.kind !== 'tourniquet-remove' && (
                <g pointerEvents="none">
                  {(benchDrag.kind === 'tube-sst-yellow' ||
                    benchDrag.kind === 'tube-heparin-green' ||
                    benchDrag.kind === 'tube-edta-purple') && (
                    <g style={getPhysicalDragStyle(true)}>
                      <VacutainerTubeSVG
                        type={benchDrag.kind.replace('tube-', '') as VacutainerTubeType}
                        x={benchDrag.x}
                        y={benchDrag.y - 32}
                        scale={0.68}
                        fillPct={0}
                        rotationDeg={benchDrag.x > 160 && benchDrag.y < 230 ? -12 : 0}
                      />
                    </g>
                  )}
                  {benchDrag.kind === 'culture-blood' && (
                    <CultureBloodTubeSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      drawnTubeColor={state.drawnTube ? VACUTAINER_TUBES[state.drawnTube].capHex : '#16A34A'}
                      isAr={isAr}
                      dragging
                      tiltDeg={benchDrag.x > 110 && benchDrag.x < 235 && benchDrag.y > 150 && benchDrag.y < 290 ? 22 : 0}
                    />
                  )}
                  {benchDrag.kind === 'culture-pha' && (
                    <CulturePhaVialSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      phaAdded={state.phaAdded}
                      isAr={isAr}
                      dragging
                      tiltDeg={benchDrag.x > 110 && benchDrag.x < 235 && benchDrag.y > 150 && benchDrag.y < 290 ? 22 : 0}
                    />
                  )}
                  {benchDrag.kind === 'culture-flask' && (
                    <CultureFlaskSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      bloodTransferred={state.bloodTransferred}
                      phaAdded={state.phaAdded}
                      cultureComplete={state.cultureComplete}
                      dragging
                      tiltDeg={benchDrag.x > 225 && benchDrag.y > 90 ? 10 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-colcemid' && (
                    <DropperReagentBottleSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      label="Colc"
                      capColor="#7C3AED"
                      liquidColor="#A78BFA"
                      tintColor="#F5F3FF"
                      isAr={isAr}
                      dragging
                      tiltDeg={Math.hypot(benchDrag.x - S2_ANCHORS.harvestTube.x, benchDrag.y - S2_ANCHORS.harvestTube.y) < 62 ? 22 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-kcl' && (
                    <DropperReagentBottleSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      label="KCl"
                      capColor="#0284C7"
                      liquidColor="#7DD3FC"
                      tintColor="#F0F9FF"
                      isAr={isAr}
                      dragging
                      tiltDeg={Math.hypot(benchDrag.x - S2_ANCHORS.harvestTube.x, benchDrag.y - S2_ANCHORS.harvestTube.y) < 62 ? 22 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-fixative' && (
                    <DropperReagentBottleSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      label="3:1"
                      capColor="#0F766E"
                      liquidColor="#99F6E4"
                      tintColor="#F0FDFA"
                      isAr={isAr}
                      dragging
                      tiltDeg={Math.hypot(benchDrag.x - S2_ANCHORS.harvestTube.x, benchDrag.y - S2_ANCHORS.harvestTube.y) < 62 ? 22 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-giemsa' && (
                    <DropperReagentBottleSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      variant="stain-jar"
                      label="G-Band"
                      capColor="#4C1D95"
                      liquidColor="#6D28D9"
                      tintColor="#EDE9FE"
                      isAr={isAr}
                      dragging
                      tiltDeg={benchDrag.x > 140 && benchDrag.x < 276 && benchDrag.y > 220 ? 20 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-dropper' && (
                    <HarvestDropperSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      hasSuspension={state.fixativeAdded || state.kclAdded}
                      isDragging
                      tiltDeg={benchDrag.x > 140 && benchDrag.x < 268 ? -8 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-slide' && (
                    <GlassMicroscopeSlideSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      dropped={state.slideDropped}
                      stained={state.trypsinGiemsaDone}
                      isAr={isAr}
                      dragging
                      showCaption={false}
                      tiltDeg={benchDrag.x > 250 && benchDrag.y < 252 ? -6 : 0}
                    />
                  )}
                  {benchDrag.kind === 'harv-oil' && (
                    <DropperReagentBottleSVG
                      x={benchDrag.x}
                      y={benchDrag.y}
                      label="OIL"
                      capColor="#CA8A04"
                      liquidColor="#FDE047"
                      tintColor="#FEFCE8"
                      isAr={isAr}
                      dragging
                      tiltDeg={Math.hypot(benchDrag.x - S2_ANCHORS.microscopeOilZone.x, benchDrag.y - S2_ANCHORS.microscopeOilZone.y) < 62 ? -22 : 0}
                    />
                  )}
                </g>
              )}

              {/* Training-ONLY GhostDragCue (strictly null in Exam Mode & hides while dragging) */}
              <GhostDragCue
                active={state.mode === 'training' && cue.active && !benchDrag && !(state.scene === 'scene2' && fovZoomed)}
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
          )}
        </main>
      )}

      {/* ---------------- SCENE 3 ("محقق الصبغيات" — Full 46/47 Karyogram Board) ---------------- */}
      {state.scene === 'scene3' && (
        <main className="flex-1 min-h-0 flex flex-col items-center justify-start py-1.5 gap-1.5 overflow-hidden">
          {/* Prominent Full-Width Detective Match Card seated DIRECTLY ABOVE the karyogram slots (Training Mode ONLY) */}
          <DetectiveMatchCard
            mode={state.mode}
            item={
              selectedItemId
                ? state.items.find((it) => it.id === selectedItemId) ?? null
                : null
            }
            isAr={isAr}
            showBlueprints={showBlueprints}
            onToggleBlueprints={() => setShowBlueprints((v) => !v)}
            matchStreak={matchStreak}
            feedback={detectiveFeedback}
            totalPlaced={totalPlaced}
            totalChromosomes={totalChromosomes}
          />

          <div className="w-full max-w-xl flex-1 min-h-0 px-1 flex items-center justify-center">
            <svg
              ref={karyoSvgRef}
              viewBox="0 0 420 438"
              preserveAspectRatio="xMidYMid meet"
              direction="ltr"
              className="w-full h-full select-none touch-none"
              style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
              onPointerMove={onKaryoPointerMove}
              onPointerUp={onKaryoPointerUp}
              onPointerCancel={onKaryoPointerUp}
            >
              <KaryogramBoardSVG
                state={state}
                isAr={isAr}
                drag={karyoDrag}
                selectedItemId={selectedItemId}
                showBlueprints={showBlueprints}
                totalPlaced={totalPlaced}
                onSelectGroup={(grp: KaryotypeGroupId) => {
                  labAudio.playClick();
                  setDetectiveFeedback(null);
                  setState((p) => ({ ...p, activeGroup: grp }));
                }}
                onItemPointerDown={onKaryoItemPointerDown}
              />
              <GhostDragCue
                active={state.mode === 'training' && cue.active && !karyoDrag}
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
                  {state.dropHeightZone === 'optimal' ? (
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">40–60 cm ✓</span>
                  ) : state.dropHeightZone === 'low' ? (
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">&lt; 25 cm !</span>
                  ) : (
                    '—'
                  )}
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
                    {renderChemBidi(opt.label[lang], isAr, 'font-mono')}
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

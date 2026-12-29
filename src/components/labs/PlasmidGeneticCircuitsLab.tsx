import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  EyeOff,
  Info,
  Lock,
  RotateCcw,
  RotateCw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { toLabRunMode } from '../../types/labDiagnostics';
import { LabModeToggle } from '../common/LabModeToggle';
import { LabInstructionBanner } from '../common/LabInstructionBanner';
import { LtrToken } from '../common/TrainingCoachKit';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import { ResponsiveLabShell } from '../common/ResponsiveLabShell';
import { useRegisterCustomGhostCue } from '../common/GhostGuideContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { useTactileMixShake } from '../../hooks/useTactileMixShake';
import { useViewportLayout } from '../../hooks/useViewportLayout';
import { getSvgPoint } from '../chem/chemEngine';
import {
  AgarPlateId,
  AtlasImageStatus,
  DNA_PARTS,
  DnaPartId,
  InspectableSynbioItemKey,
  OVERHANG_COLORS,
  SYNBIO_ATLAS_SLOTS,
  SYNBIO_MISSIONS,
  StrandPolarity,
  SynbioAtlasSlot,
  SynbioLabMode,
  SynbioLabState,
  SynbioMissionId,
  SynbioSceneId,
  compilePlasmid,
  createInitialSynbioState,
  evaluateCircuitAtCondition,
  getInspectableCardContent,
  getSynbioAtlasRenderMeta,
  getSynbioGhostCue,
} from '../synbio/synbioEngine';
import {
  AgarPlateSVG,
  BioPipetteSVG,
  DnaPartTileSVG,
  EcoliCellCrossSectionSVG,
  InducerDropperSVG,
  LSpreaderSVG,
  SbolGlyphSVG,
  SynbioIncubatorSVG,
  SynbioSchematicFallbackSVG,
  SynbioSvgDefs,
  T4LigaseVialSVG,
  UvTransilluminatorSVG,
} from '../synbio/PlasmidPrimitives';

export interface PlasmidGeneticCircuitsLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

const TOUCH_LIFT_Y = 24;
const TAP_THRESHOLD_PX = 12;

const SCENES: ReadonlyArray<{ id: SynbioSceneId; ar: string; en: string }> = [
  { id: 'scene1', ar: '1. تجميع البلازميد', en: '1. Assemble' },
  { id: 'scene2', ar: '2. اختبار الدارة الحيّة', en: '2. Live Cell' },
  { id: 'scene3', ar: '3. التحقق بالطبق والأشعة', en: '3. Agar & UV' },
  { id: 'scene4', ar: '4. التشخيص وجسر الواقع', en: '4. Autopsy' },
];

const MISSION_ORDER: SynbioMissionId[] = ['hello-gfp', 'not-inverter', 'and-split-gfp'];

// Single-source-of-truth SVG anchor coordinates per scene
const S1_ANCHORS = {
  ringCx: 190,
  ringCy: 136,
  ringR: 92,
  ligaseX: 332,
  ligaseY: 132,
  trayY0: 274,
  trayRowH: 52,
} as const;

const S2_ANCHORS = {
  cellCx: 190,
  cellCy: 204,
  dropperIptgX: 74,
  dropperAraX: 190,
  dropperWashX: 306,
  dropperY: 320,
} as const;

const S3_ANCHORS = {
  pipetteX: 46,
  pipetteY: 84,
  tipBoxX: 134,
  tipBoxY: 70,
  cultureTubeX: 222,
  cultureTubeY: 74,
  wasteBinX: 314,
  wasteBinY: 74,
  spreaderX: 336,
  spreaderY: 176,
  plateLbX: 68,
  plateAmpX: 172,
  plateKanX: 272,
  plateY: 184,
  incubatorX: 98,
  incubatorY: 300,
  uvX: 266,
  uvY: 300,
} as const;

function slotPositionOnRing(
  slotIndex: number,
  total: number,
  cx: number,
  cy: number,
  r: number
): { x: number; y: number } {
  const angle = -Math.PI / 2 + (slotIndex / total) * Math.PI * 2;
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r,
  };
}

function getTrayPartPosition(idx: number, total: number): { x: number; y: number } {
  const cols = total <= 8 ? 4 : 5;
  const col = idx % cols;
  const row = Math.floor(idx / cols);
  const gapX = cols === 4 ? 86 : 70;
  const startX = 190 - ((cols - 1) * gapX) / 2;
  return {
    x: startX + col * gapX,
    y: S1_ANCHORS.trayY0 + row * S1_ANCHORS.trayRowH,
  };
}

interface CoachFeedback {
  tone: 'emerald' | 'amber';
  ar: string;
  en: string;
}

interface InspectedItemState {
  key: InspectableSynbioItemKey;
  fromSlotId?: string;
  trayPartId?: DnaPartId;
}

interface DragState {
  kind: 'tray-part' | 'slot-part' | 'ligase' | 'dropper-iptg' | 'dropper-ara' | 'dropper-wash' | 'pipette' | 'spreader' | 'plate';
  partId?: DnaPartId;
  fromSlotId?: string;
  plateId?: AgarPlateId;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startSvgX: number;
  startSvgY: number;
  grabOffsetX: number;
  grabOffsetY: number;
  curX: number;
  curY: number;
  isTouch: boolean;
  moved: boolean;
}

const BIOTECH_HOTSPOTS = [
  {
    id: 'igem',
    title: { ar: 'iGEM BioBricks & Golden Gate', en: 'iGEM BioBricks & Golden Gate' },
    body: {
      ar: 'الأطراف اللزجة الملوّنة (A–F) تحاكي تجميع Golden Gate الإنزيمي، حيث تلتئم عدة أجزاء DNA بالترتيب الصحيح في أنبوب واحد باستخدام T4 DNA Ligase.',
      en: 'Color-coded overhangs (A–F) mirror Golden Gate assembly, snapping multiple DNA parts in exact order inside a single tube using T4 DNA Ligase.',
    },
  },
  {
    id: 'gardner',
    title: { ar: 'مفتاح التبديل الجيني (Gardner 2000)', en: 'Genetic Toggle Switch (Gardner 2000)' },
    body: {
      ar: 'في عام 2000 بُني أول مفتاح تبديل جيني في E. coli باستخدام مثبّطات مثل TetR و LacI — نفس فكرة عاكس الإشارة NOT في المهمة 2!',
      en: 'The landmark 2000 genetic toggle switch used mutually repressing circuits (TetR/LacI) — the same architecture as Mission 2’s NOT inverter!',
    },
  },
  {
    id: 'copy-burden',
    title: { ar: 'عدد النسخ والعبء الأيضي (pMB1 vs p15A)', en: 'Copy Number & Metabolic Burden' },
    body: {
      ar: 'منشأ pMB1 يعطي مئات النسخ في كل خلية مما يضاعف التوهّج لكنه يرفع العبء الأيضي؛ في الدارات الحساسة يفضَّل p15A منخفض النسخ (~10–15 نسخة).',
      en: 'High-copy pMB1 amplifies GFP brightness but increases metabolic load; delicate circuits often switch to lower-copy p15A (~10–15 copies/cell).',
    },
  },
  {
    id: 'analog-leak',
    title: { ar: 'التسرّب التماثلي مقابل الترانزستور الرقمي', en: 'Analog Leakiness vs Digital Silicon' },
    body: {
      ar: 'البكتيريا ليست معالج سيليكون رقمي: حتى عند الإغلاق التام يوجد تسرّب قاعدي (~3–8% RFU) لأن مثبّط LacI ينفصل لحظياً عن DNA.',
      en: 'Living cells are analog, not binary silicon: even tightly repressed promoters show ~3–8% basal leak due to transient repressor unbinding.',
    },
  },
] as const;

const RealityBridgeCard: React.FC<{
  slot: SynbioAtlasSlot;
  isAr: boolean;
}> = ({ slot, isAr }) => {
  const [status, setStatus] = useState<AtlasImageStatus>('loading');
  const meta = getSynbioAtlasRenderMeta(status);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs">
      <h4 className="text-[13.5px] font-extrabold text-slate-900 leading-snug">
        {isAr ? slot.title.ar : slot.title.en}
      </h4>

      {/* Hidden probe img to detect real local asset cleanly without showing giant grey 404 boxes */}
      <img
        src={slot.src}
        alt={isAr ? slot.title.ar : slot.title.en}
        loading="lazy"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('missing')}
        className={status === 'loaded' ? 'w-full max-h-56 object-contain rounded-xl border border-slate-200 bg-slate-950' : 'hidden'}
      />

      {meta.showSchematicFallback && (
        <SynbioSchematicFallbackSVG slotId={slot.id} isAr={isAr} />
      )}

      <p className="text-[12.5px] text-slate-600 leading-relaxed">
        {isAr ? slot.caption.ar : slot.caption.en}
      </p>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
        <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11.5px] font-bold text-slate-600">
          {isAr ? meta.footerCaption.ar : meta.footerCaption.en}
        </span>
        {meta.showExternalCredit && (
          <span className="text-[11px] font-semibold text-slate-400">
            {slot.realCredit}
          </span>
        )}
      </div>
    </div>
  );
};

export const PlasmidGeneticCircuitsLab: React.FC<PlasmidGeneticCircuitsLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const vp = useViewportLayout();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<SynbioLabState>(() =>
    createInitialSynbioState('hello-gfp', 'training')
  );
  const [trayPolarities, setTrayPolarities] = useState<Partial<Record<DnaPartId, StrandPolarity>>>({});
  const [coachFeedback, setCoachFeedback] = useState<CoachFeedback | null>(null);
  const [inspectedItem, setInspectedItem] = useState<InspectedItemState | null>(null);
  const [showLabPad, setShowLabPad] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<string>('igem');
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [forceCueTick, setForceCueTick] = useState(0);
  const [pointerActive, setPointerActive] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverSlotId, setHoverSlotId] = useState<string | null>(null);
  const [hoverWellId, setHoverWellId] = useState<string | null>(null);
  const [hoverPlateId, setHoverPlateId] = useState<AgarPlateId | null>(null);
  const [hoverLigaseRing, setHoverLigaseRing] = useState(false);
  const [hoverIncubator, setHoverIncubator] = useState(false);
  const [hoverUvStage, setHoverUvStage] = useState(false);
  const [pouringTargetWell, setPouringTargetWell] = useState<string | null>(null);
  const [pouringKind, setPouringKind] = useState<'iptg' | 'ara' | 'wash' | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const incTimerRef = useRef<number | null>(null);
  const pourIntervalRef = useRef<number | null>(null);

  const mission = SYNBIO_MISSIONS[state.missionId];
  const compiled = useMemo(() => compilePlasmid(state), [state]);

  // Spreading via reusable reversal hook (zero tap-to-spread!)
  const spreaderMix = useTactileMixShake<AgarPlateId>({
    axis: 'both',
    minStartTravel: 18,
    strokeDistance: 22,
    requiredStrokes: 4,
    onProgress: (plateId, snapshot) => {
      setState((prev) => {
        const p = prev.plates[plateId];
        if (!p.inoculated || p.incubated) return prev;
        return {
          ...prev,
          plates: {
            ...prev.plates,
            [plateId]: {
              ...p,
              spreadProgress: Math.max(p.spreadProgress, snapshot.mixProgress),
              spreadStrokes: p.spreadStrokes + 1,
            },
          },
        };
      });
    },
  });

  useEffect(() => {
    return () => {
      if (incTimerRef.current !== null) window.clearInterval(incTimerRef.current);
      if (pourIntervalRef.current !== null) window.clearInterval(pourIntervalRef.current);
    };
  }, []);

  const stopPouring = useCallback(() => {
    if (pourIntervalRef.current !== null) {
      window.clearInterval(pourIntervalRef.current);
      pourIntervalRef.current = null;
    }
    setPouringTargetWell(null);
    setPouringKind(null);
  }, []);

  const startPouringIntoWell = useCallback(
    (wellId: string, kind: 'iptg' | 'ara' | 'wash') => {
      if (pouringTargetWell === wellId && pouringKind === kind) return;
      stopPouring();
      setPouringTargetWell(wellId);
      setPouringKind(kind);

      const applyDrop = () => {
        setState((prev) => {
          const well = prev.wells[wellId];
          if (!well) return prev;
          const nextWell = { ...well, tested: true };
          if (kind === 'iptg') nextWell.iptg = true;
          else if (kind === 'ara') {
            nextWell.ara = true;
            if (!SYNBIO_MISSIONS[prev.missionId].requiresAra) {
              nextWell.wrongInducerAdded = true;
            }
          } else if (kind === 'wash') {
            nextWell.iptg = false;
            nextWell.ara = false;
            nextWell.wrongInducerAdded = false;
          }
          return {
            ...prev,
            selectedWellId: wellId,
            wells: { ...prev.wells, [wellId]: nextWell },
          };
        });
      };

      // Apply first drop after short hold tick, then keep pulsing while held
      applyDrop();
      pourIntervalRef.current = window.setInterval(applyDrop, 450);
    },
    [pouringKind, pouringTargetWell, stopPouring]
  );

  // Cancel any active pointer drag/pour cleanly when device orientation changes
  useEffect(() => {
    setDrag(null);
    setPointerActive(false);
    setHoverSlotId(null);
    setHoverWellId(null);
    setHoverPlateId(null);
    setHoverLigaseRing(false);
    setHoverIncubator(false);
    setHoverUvStage(false);
    stopPouring();
    spreaderMix.endMix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.orientationVersion]);

  const flipPartPolarity = useCallback(
    (partId: DnaPartId, fromSlotId?: string) => {
      if (fromSlotId) {
        setState((prev) => {
          const existing = prev.slots[fromSlotId];
          if (!existing) return prev;
          const nextPol: StrandPolarity =
            existing.polarity === 'forward' ? 'reverse' : 'forward';
          return {
            ...prev,
            selectedPartId: existing.partId,
            slots: { ...prev.slots, [fromSlotId]: { ...existing, polarity: nextPol } },
            ligated: false,
          };
        });
      } else {
        setTrayPolarities((prev) => ({
          ...prev,
          [partId]: prev[partId] === 'reverse' ? 'forward' : 'reverse',
        }));
        setState((prev) => ({ ...prev, selectedPartId: partId }));
      }
      if (state.mode === 'training') {
        setCoachFeedback({
          tone: 'emerald',
          ar: `تم قلب اتجاه ${partId} بمقدار 180° — راقب سهم الاتجاه (5′→3′ مقابل 3′←5′).`,
          en: `Flipped ${partId} by 180° — check the polarity arrow (5′→3′ vs 3′←5′).`,
        });
      }
    },
    [state.mode]
  );

  const handleModeChange = (nextMode: SynbioLabMode) => {
    if (nextMode === state.mode) return;
    stopPouring();
    if (nextMode === 'exam') {
      const randomMission =
        MISSION_ORDER[Math.floor(Math.random() * MISSION_ORDER.length)];
      setState(createInitialSynbioState(randomMission, 'exam'));
    } else {
      setState(createInitialSynbioState(state.missionId, 'training'));
    }
    setTrayPolarities({});
    setCoachFeedback(null);
    setInspectedItem(null);
  };

  const handleSelectMission = (mId: SynbioMissionId) => {
    if (state.mode === 'exam' || mId === state.missionId) return;
    stopPouring();
    setState(createInitialSynbioState(mId, 'training'));
    setTrayPolarities({});
    setCoachFeedback(null);
    setInspectedItem(null);
  };

  const handleReset = () => {
    stopPouring();
    spreaderMix.resetMix();
    if (incTimerRef.current !== null) {
      window.clearInterval(incTimerRef.current);
      incTimerRef.current = null;
    }
    setState(createInitialSynbioState(state.missionId, state.mode));
    setTrayPolarities({});
    setCoachFeedback(null);
    setInspectedItem(null);
  };

  const startIncubation = useCallback((plateId: AgarPlateId) => {
    if (incTimerRef.current !== null) window.clearInterval(incTimerRef.current);
    setState((prev) => ({
      ...prev,
      plates: {
        ...prev.plates,
        [plateId]: {
          ...prev.plates[plateId],
          incubated: false,
          incubationHours: 1,
        },
      },
    }));

    let h = 1;
    incTimerRef.current = window.setInterval(() => {
      h += 3;
      if (h >= 16) {
        if (incTimerRef.current !== null) {
          window.clearInterval(incTimerRef.current);
          incTimerRef.current = null;
        }
        setState((prev) => ({
          ...prev,
          plates: {
            ...prev.plates,
            [plateId]: {
              ...prev.plates[plateId],
              incubated: true,
              incubationHours: 16,
            },
          },
        }));
      } else {
        setState((prev) => ({
          ...prev,
          plates: {
            ...prev.plates,
            [plateId]: {
              ...prev.plates[plateId],
              incubationHours: h,
            },
          },
        }));
      }
    }, 180);
  }, []);

  // Active cassette slots visible on the circular plasmid ring (keeps targets >= 44px on 390×844)
  const ringSlots = useMemo(() => {
    const hasC2 = mission.slots.some((s) => s.cassette === 2);
    if (!hasC2) return mission.slots;
    return mission.slots.filter(
      (s) => s.cassette === 'backbone' || s.cassette === state.activeCassetteView
    );
  }, [mission.slots, state.activeCassetteView]);

  // Well positions for Scene 2
  const wellLayout = useMemo(() => {
    const keys = Object.keys(state.wells);
    const gap = keys.length === 2 ? 120 : 86;
    const startX = 190 - ((keys.length - 1) * gap) / 2;
    return keys.map((id, i) => ({ id, x: startX + i * gap, y: 58 }));
  }, [state.wells]);

  const activeWell = state.wells[state.selectedWellId] ?? Object.values(state.wells)[0];
  const liveCellEval = useMemo(
    () =>
      evaluateCircuitAtCondition(
        state,
        Boolean(activeWell?.iptg),
        Boolean(activeWell?.ara)
      ),
    [state, activeWell]
  );

  // Pointer helpers (exact SVG CTM + grab offset + touch lift)
  const getPt = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return getSvgPoint(svg, e.clientX, e.clientY);
  };

  const beginDrag = (
    e: React.PointerEvent,
    payload: Omit<
      DragState,
      'pointerId' | 'startClientX' | 'startClientY' | 'startSvgX' | 'startSvgY' | 'grabOffsetX' | 'grabOffsetY' | 'curX' | 'curY' | 'isTouch' | 'moved'
    >,
    originX: number,
    originY: number
  ) => {
    e.stopPropagation();
    const isTouch = e.pointerType === 'touch';
    const pt = getPt(e);
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback on synthetic pointers
    }
    setPointerActive(true);
    setDrag({
      ...payload,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startSvgX: pt.x,
      startSvgY: pt.y,
      grabOffsetX: pt.x - originX,
      grabOffsetY: pt.y - originY,
      curX: originX,
      curY: originY,
      isTouch,
      moved: false,
    });

    if (payload.kind === 'spreader') {
      spreaderMix.startMix('lb-amp', originX, originY);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const pt = getPt(e);
    const liftY = drag.isTouch ? TOUCH_LIFT_Y : 0;
    const curX = pt.x - drag.grabOffsetX;
    const curY = pt.y - drag.grabOffsetY - liftY;
    const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    const moved = drag.moved || dist >= TAP_THRESHOLD_PX;

    setDrag((prev) => (prev ? { ...prev, curX, curY, moved } : null));

    // Scene 1 hit-testing
    if (state.scene === 'scene1') {
      if (drag.kind === 'tray-part' || drag.kind === 'slot-part') {
        let nearest: string | null = null;
        let best = 44;
        ringSlots.forEach((s, idx) => {
          const pos = slotPositionOnRing(idx, ringSlots.length, S1_ANCHORS.ringCx, S1_ANCHORS.ringCy, S1_ANCHORS.ringR);
          const d = Math.hypot(curX - pos.x, curY - pos.y);
          if (d < best) {
            best = d;
            nearest = s.id;
          }
        });
        setHoverSlotId(nearest);
      } else if (drag.kind === 'ligase') {
        const d = Math.hypot(curX - S1_ANCHORS.ringCx, curY - S1_ANCHORS.ringCy);
        setHoverLigaseRing(d < S1_ANCHORS.ringR + 30);
      }
      return;
    }

    // Scene 2 hit-testing & continuous dropper pour
    if (state.scene === 'scene2' && (drag.kind === 'dropper-iptg' || drag.kind === 'dropper-ara' || drag.kind === 'dropper-wash')) {
      let nearestWell: string | null = null;
      let best = 42;
      for (const w of wellLayout) {
        const d = Math.hypot(curX - w.x, curY - w.y);
        if (d < best) {
          best = d;
          nearestWell = w.id;
        }
      }
      setHoverWellId(nearestWell);
      const kind = drag.kind === 'dropper-iptg' ? 'iptg' : drag.kind === 'dropper-ara' ? 'ara' : 'wash';
      if (nearestWell && moved) {
        startPouringIntoWell(nearestWell, kind);
      } else {
        stopPouring();
      }
      return;
    }

    // Scene 3 hit-testing & authentic back-and-forth spreader drags
    if (state.scene === 'scene3') {
      const plates: ReadonlyArray<{ id: AgarPlateId; x: number; y: number }> = [
        { id: 'lb', x: S3_ANCHORS.plateLbX, y: S3_ANCHORS.plateY },
        { id: 'lb-amp', x: S3_ANCHORS.plateAmpX, y: S3_ANCHORS.plateY },
        { id: 'lb-kan', x: S3_ANCHORS.plateKanX, y: S3_ANCHORS.plateY },
      ];
      let nearPlate: AgarPlateId | null = null;
      for (const p of plates) {
        if (Math.hypot(curX - p.x, curY - p.y) < 46) {
          nearPlate = p.id;
          break;
        }
      }
      setHoverPlateId(nearPlate);

      if (drag.kind === 'spreader' && nearPlate && state.plates[nearPlate].inoculated && !state.plates[nearPlate].incubated) {
        spreaderMix.moveMix(curX, curY);
      }
      if (drag.kind === 'plate') {
        setHoverIncubator(Math.hypot(curX - S3_ANCHORS.incubatorX, curY - S3_ANCHORS.incubatorY) < 62);
        setHoverUvStage(Math.hypot(curX - S3_ANCHORS.uvX, curY - S3_ANCHORS.uvY) < 66);
      }
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    setPointerActive(false);
    stopPouring();
    spreaderMix.endMix();

    const { kind, moved, curX, curY, partId, fromSlotId, plateId } = drag;

    // UNIVERSAL TAP-TO-EXPLAIN (< 12px travel = Inspect, NEVER silently flip DNA polarity!)
    if (!moved) {
      if (kind === 'tray-part' && partId) {
        setState((prev) => ({ ...prev, selectedPartId: partId }));
        setInspectedItem({ key: partId, trayPartId: partId });
      } else if (kind === 'slot-part' && fromSlotId && partId) {
        setState((prev) => ({ ...prev, selectedPartId: partId }));
        setInspectedItem({ key: partId, fromSlotId });
      } else if (kind === 'ligase') {
        setInspectedItem({ key: 't4-ligase' });
      } else if (kind === 'dropper-iptg' || kind === 'dropper-ara' || kind === 'dropper-wash') {
        setInspectedItem({ key: kind });
      } else if (kind === 'pipette') {
        setInspectedItem({ key: 'pipette' });
      } else if (kind === 'spreader') {
        setInspectedItem({ key: 'l-spreader' });
      } else if (kind === 'plate' && plateId) {
        setInspectedItem({ key: `plate-${plateId}` });
      }
    }

    // Scene 1: drag (>= 12px) = snap/remove/ligate
    if (state.scene === 'scene1' && moved) {
      if ((kind === 'tray-part' || kind === 'slot-part') && partId) {
        if (hoverSlotId) {
          const slotDef = mission.slots.find((s) => s.id === hoverSlotId);
          const pol: StrandPolarity =
            kind === 'slot-part' && fromSlotId
              ? state.slots[fromSlotId]?.polarity ?? 'forward'
              : trayPolarities[partId] ?? 'forward';

          setState((prev) => {
            const nextSlots = { ...prev.slots };
            if (kind === 'slot-part' && fromSlotId && fromSlotId !== hoverSlotId) {
              nextSlots[fromSlotId] = null;
            }
            nextSlots[hoverSlotId] = { partId, polarity: pol };
            return {
              ...prev,
              slots: nextSlots,
              ligated: false,
              selectedPartId: partId,
              placedPartsCount: prev.placedPartsCount + 1,
            };
          });

          if (state.mode === 'training' && slotDef) {
            if (partId === slotDef.expectedPart && pol === 'forward') {
              setCoachFeedback({
                tone: 'emerald',
                ar: `ممتاز! ${partId} في موضعه الصحيح باتجاه 5'→3' — ${DNA_PARTS[partId].roleLabel.ar}.`,
                en: `Spot on! ${partId} snapped forward (5'→3') — ${DNA_PARTS[partId].roleLabel.en}.`,
              });
            } else if (pol === 'reverse') {
              setCoachFeedback({
                tone: 'amber',
                ar: `القطعة ${partId} موضوعة بالعكس (3′←5′)! اضغط عليها ثم اختر «قلب 180°» لتصحيح الاتجاه.`,
                en: `${partId} is oriented backward (3′←5′)! Tap it and click "Flip 180°" to orient forward.`,
              });
            } else {
              setCoachFeedback({
                tone: 'amber',
                ar: `وضعتَ ${partId} في خانة «${slotDef.label.ar}». جرّب ${slotDef.expectedPart} لمطابقة الهدف المنطقي.`,
                en: `You placed ${partId} in "${slotDef.label.en}". Try ${slotDef.expectedPart} to match the target logic.`,
              });
            }
          }
        } else if (kind === 'slot-part' && fromSlotId) {
          // Dragged out of ring → remove cleanly
          setState((prev) => ({
            ...prev,
            slots: { ...prev.slots, [fromSlotId]: null },
            ligated: false,
          }));
        }
      } else if (kind === 'ligase' && hoverLigaseRing) {
        setState((prev) => ({ ...prev, ligated: true }));
        if (state.mode === 'training') {
          setCoachFeedback({
            tone: 'emerald',
            ar: 'تم إغلاق جميع شقوق 5\'-P / 3\'-OH بإنزيم T4 DNA Ligase! البلازميد جاهز للتحوّل إلى E. coli.',
            en: 'All 5\'-P / 3\'-OH nicks sealed with T4 DNA Ligase! Plasmid ready for transformation.',
          });
        }
      }
    }

    // Scene 3 drop actions
    if (state.scene === 'scene3' && moved) {
      if (kind === 'pipette') {
        if (Math.hypot(curX - S3_ANCHORS.tipBoxX, curY - S3_ANCHORS.tipBoxY) < 46) {
          setState((prev) => ({ ...prev, tipLoaded: true }));
        } else if (state.tipLoaded && Math.hypot(curX - S3_ANCHORS.cultureTubeX, curY - S3_ANCHORS.cultureTubeY) < 44) {
          setState((prev) => ({ ...prev, tipHasCulture: true }));
        } else if (state.tipLoaded && Math.hypot(curX - S3_ANCHORS.wasteBinX, curY - S3_ANCHORS.wasteBinY) < 42) {
          setState((prev) => ({
            ...prev,
            tipLoaded: false,
            tipHasCulture: false,
            usedTipsCount: prev.usedTipsCount + 1,
          }));
        } else if (state.tipHasCulture && hoverPlateId) {
          setState((prev) => ({
            ...prev,
            tipHasCulture: false,
            plates: {
              ...prev.plates,
              [hoverPlateId]: { ...prev.plates[hoverPlateId], inoculated: true },
            },
          }));
        }
      } else if ((kind === 'dropper-iptg' || kind === 'dropper-ara') && hoverPlateId) {
        setState((prev) => ({
          ...prev,
          plates: {
            ...prev.plates,
            [hoverPlateId]: {
              ...prev.plates[hoverPlateId],
              iptgSupplemented: prev.plates[hoverPlateId].iptgSupplemented || kind === 'dropper-iptg',
              araSupplemented: prev.plates[hoverPlateId].araSupplemented || kind === 'dropper-ara',
            },
          },
        }));
      } else if (kind === 'plate' && plateId) {
        if (hoverIncubator && state.plates[plateId].inoculated) {
          startIncubation(plateId);
        } else if (hoverUvStage && state.plates[plateId].incubated) {
          setState((prev) => ({
            ...prev,
            uvPlateId: plateId,
            plates: {
              lb: { ...prev.plates.lb, onUv: plateId === 'lb' },
              'lb-amp': { ...prev.plates['lb-amp'], onUv: plateId === 'lb-amp' },
              'lb-kan': { ...prev.plates['lb-kan'], onUv: plateId === 'lb-kan' },
            },
          }));
        }
      }
    }

    setDrag(null);
    setHoverSlotId(null);
    setHoverWellId(null);
    setHoverPlateId(null);
    setHoverLigaseRing(false);
    setHoverIncubator(false);
    setHoverUvStage(false);
  };

  // Top-pinned instruction copy per scene
  const bannerInstruction = useMemo(() => {
    if (state.scene === 'scene1') {
      const nextEmpty = mission.slots.find((s) => !state.slots[s.id]);
      if (state.mode === 'exam') {
        return isAr
          ? 'ركّب أجزاء الدارة الجينية داخل الحلقة والحم الشقوق بـ T4 Ligase.'
          : 'Assemble the circuit parts into the ring and seal nicks with T4 Ligase.';
      }
      if (nextEmpty) {
        return isAr ? (
          <>
            اسحب <LtrToken>{nextEmpty.expectedPart}</LtrToken> إلى موضعه • اضغط أي قطعة للشرح أو القلب
          </>
        ) : (
          <>Drag {nextEmpty.expectedPart} into the ring • Tap any part to learn or flip</>
        );
      }
      if (!state.ligated) {
        return isAr ? (
          <>
            اسحب <LtrToken>T4 DNA Ligase</LtrToken> فوق حلقة البلازميد لإغلاق الشقوق
          </>
        ) : (
          <>Drag T4 DNA Ligase over the plasmid ring to seal the backbone nicks</>
        );
      }
      return isAr
        ? 'البلازميد مكتمل وملحوم! انتقل إلى المشهد 2 لاختبار الدارة الحيّة.'
        : 'Plasmid assembled & ligated! Open Scene 2 to run the live cell.';
    }
    if (state.scene === 'scene2') {
      return isAr ? (
        <>
          اسحب قطّارة <LtrToken>IPTG</LtrToken>{mission.requiresAra ? <> أو <LtrToken>Arabinose</LtrToken></> : null} فوق البئر لمتابعة استجابة الخلية الحيّة
        </>
      ) : (
        <>Drag {mission.requiresAra ? 'IPTG or Arabinose' : 'IPTG'} dropper over a test well to watch the live cell respond</>
      );
    }
    if (state.scene === 'scene3') {
      return isAr ? (
        <>
          ازرع البكتيريا بالماصة (<LtrToken>100 µL</LtrToken>)، افرد ذهاباً وإياباً، احضن عند <LtrToken>37.0 °C</LtrToken> ثم افحص تحت <LtrToken>365 nm UV</LtrToken>
        </>
      ) : (
        <>Pipette 100 µL onto agar, spread back-and-forth, incubate 37.0 °C, then inspect under 365 nm UV</>
      );
    }
    return isAr
      ? 'راجع جدول الحقيقة وتشخيص أعطال الدارة وجسر الواقع العلمي.'
      : 'Review truth table, compiler autopsy, and the Reality Bridge.';
  }, [state.scene, state.mode, state.slots, state.ligated, mission, isAr]);

  const ghostCue = useMemo(
    () => getSynbioGhostCue(state, state.mode),
    [state]
  );

  // Dial back automatic ghost hints after user masters placing 2 parts (still callable via ؟ أرني)
  const cueAutoActive =
    state.mode === 'training' &&
    Boolean(ghostCue) &&
    !pointerActive &&
    (state.scene !== 'scene1' || state.placedPartsCount < 2 || forceCueTick > 0);

  const hasSecondCassette = mission.slots.some((s) => s.cassette === 2);
  const realityLocked = state.mode === 'exam' && !state.submitted;

  const inspectorLivePolarity: StrandPolarity | undefined = useMemo(() => {
    if (!inspectedItem) return undefined;
    if (inspectedItem.fromSlotId) {
      return state.slots[inspectedItem.fromSlotId]?.polarity;
    }
    if (inspectedItem.trayPartId) {
      return trayPolarities[inspectedItem.trayPartId] ?? 'forward';
    }
    return undefined;
  }, [inspectedItem, state.slots, trayPolarities]);

  const inspectorCard = useMemo(
    () =>
      inspectedItem
        ? getInspectableCardContent(inspectedItem.key, state.mode, inspectorLivePolarity)
        : null,
    [inspectedItem, state.mode, inspectorLivePolarity]
  );

  const handleSubmitExam = () => {
    setState((prev) => ({ ...prev, submitted: true }));
    onCompleted?.(compiled.score, compiled.passed);
  };

  const handleCopySpec = () => {
    try {
      void navigator.clipboard?.writeText(compiled.sbolSpec);
    } catch {
      // Safe fallback
    }
    setCopiedSpec(true);
    window.setTimeout(() => setCopiedSpec(false), 1600);
  };

  const headerNode = (
    <header className="shrink-0 bg-slate-900 text-white px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-slate-700 z-40">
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
            {isAr ? 'الدارات الجينية وتصميم البلازميد' : 'Genetic Circuits & Plasmid Design'}
          </h1>
          <p className="text-[11px] font-semibold text-emerald-300 truncate">
            <LtrToken>{`${compiled.totalBp.toLocaleString()} bp • ${mission.logicGate}`}</LtrToken>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <LabModeToggle labMode={state.mode} onLabModeChange={handleModeChange} compact hideCalculatorButton />
        <button
          type="button"
          onClick={() => setShowLabPad(true)}
          aria-label={isAr ? 'دليل المختبر' : 'LabPad'}
          className="w-8 h-8 rounded-lg bg-teal-700 hover:bg-teal-600 flex items-center justify-center cursor-pointer"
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
  );

  const sceneTabsNode = (
    <nav className="shrink-0 bg-white border-b border-slate-200 px-2 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar z-30">
      {SCENES.map((sc) => {
        const active = state.scene === sc.id;
        return (
          <button
            key={sc.id}
            type="button"
            onClick={() => {
              stopPouring();
              setInspectedItem(null);
              setState((prev) => ({ ...prev, scene: sc.id }));
            }}
            className={`px-2.5 py-1 rounded-lg text-[12px] font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
              active
                ? 'bg-slate-900 text-emerald-300 shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {isAr ? sc.ar : sc.en}
          </button>
        );
      })}
    </nav>
  );

  const inspectorPanelNode =
    state.scene !== 'scene4' && inspectorCard ? (
      <div
        data-testid="synbio-inspector-card"
        className="mx-2 mt-1.5 mb-1 rounded-xl border border-slate-300 bg-white p-2.5 shadow-xs space-y-1.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {inspectorCard.roleGlyph ? (
              <svg viewBox="-18 -14 36 28" className="w-8 h-6 shrink-0 rounded bg-slate-50 border border-slate-200" direction="ltr">
                <SbolGlyphSVG
                  role={inspectorCard.roleGlyph}
                  color={inspectorCard.polarity === 'reverse' ? '#ea580c' : inspectorCard.color}
                  polarity={inspectorCard.polarity ?? 'forward'}
                  scale={0.85}
                />
              </svg>
            ) : (
              <span
                className="w-6 h-6 rounded-md shrink-0 flex items-center justify-center text-white text-[11px] font-black"
                style={{ backgroundColor: inspectorCard.color }}
              >
                <Info className="w-3.5 h-3.5" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[13px] font-black text-slate-900">
                  {isAr ? inspectorCard.name.ar : inspectorCard.name.en}
                </span>
                <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10.5px] font-lab-mono font-bold text-slate-700">
                  <LtrToken>{inspectorCard.code}</LtrToken>
                </span>
                {inspectorCard.sizeLabel && (
                  <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-lab-mono font-bold text-sky-800">
                    <LtrToken>{inspectorCard.sizeLabel}</LtrToken>
                  </span>
                )}
              </div>
              {inspectorCard.polarityLabel && (
                <p
                  className={`text-[11px] font-extrabold mt-0.5 ${
                    inspectorCard.polarity === 'reverse' ? 'text-orange-700' : 'text-emerald-700'
                  }`}
                >
                  <LtrToken>
                    {isAr ? inspectorCard.polarityLabel.ar : inspectorCard.polarityLabel.en}
                  </LtrToken>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setInspectedItem(null)}
            aria-label={isAr ? 'إغلاق الشرح' : 'Close inspector'}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center shrink-0 text-slate-600 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Educational explanation (STRICTLY null / hidden in Exam Mode!) */}
        {inspectorCard.whyWeUse && (
          <div className="rounded-lg bg-sky-50/80 border border-sky-200/80 px-2 py-1.5 text-[11.5px] leading-snug text-slate-800">
            <span className="font-black text-sky-900 block">
              {isAr ? 'ليش منستخدما؟' : 'Why do we use it?'}
            </span>
            {isAr ? inspectorCard.whyWeUse.ar : inspectorCard.whyWeUse.en}
          </div>
        )}
        {inspectorCard.whatBreaks && (
          <div className="rounded-lg bg-amber-50/80 border border-amber-200/80 px-2 py-1.5 text-[11.5px] leading-snug text-amber-950">
            <span className="font-black text-amber-900 block">
              {isAr ? 'شو بيصير لو نسيناها أو ركبناها غلط؟' : 'What breaks if omitted or reversed?'}
            </span>
            {isAr ? inspectorCard.whatBreaks.ar : inspectorCard.whatBreaks.en}
          </div>
        )}

        {/* Explicit 180° polarity flip control for DNA parts (available cleanly in both modes, zero verdict leak in exam) */}
        {inspectorCard.canFlipPolarity && inspectedItem && (
          <button
            type="button"
            data-testid="inspector-flip-btn"
            onClick={() =>
              flipPartPolarity(
                inspectedItem.key as DnaPartId,
                inspectedItem.fromSlotId
              )
            }
            className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 py-1.5 px-2.5 text-[11.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>
              {isAr ? "قلب 180° (5′→3′ ↔ 3′←5′)" : "Flip 180° (5′→3′ ↔ 3′←5′)"}
            </span>
          </button>
        )}
      </div>
    ) : null;

  const sideRailNode = (
    <>
      {/* Top-Pinned LabInstructionBanner (strictly hides ؟ أرني in Exam Mode) */}
      <LabInstructionBanner
        mode={state.mode}
        isAr={isAr}
        instruction={bannerInstruction}
        statusPill={
          state.scene === 'scene1'
            ? `${compiled.totalKb} kb`
            : state.scene === 'scene2'
              ? `${liveCellEval.rfu}% RFU`
              : state.scene === 'scene3'
                ? state.uvLampOn
                  ? '365 nm ON'
                  : 'White'
                : `${compiled.score}/100`
        }
        tone={compiled.ligated && state.scene === 'scene1' ? 'emerald' : 'sky'}
        onShowMe={state.mode === 'training' ? () => setForceCueTick((n) => n + 1) : undefined}
      />

      {/* Mission Switcher (Training) OR Blind Brief Chip (Exam) */}
      <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-2.5 py-1 flex items-center justify-between gap-2 flex-wrap">
        {state.mode === 'training' ? (
          <>
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {MISSION_ORDER.map((mId) => {
                const m = SYNBIO_MISSIONS[mId];
                const active = state.missionId === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => handleSelectMission(mId)}
                    className={`px-2 py-0.5 rounded-md text-[11.5px] font-bold whitespace-nowrap cursor-pointer border ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <LtrToken>{m.shortTag}</LtrToken>
                  </button>
                );
              })}
            </div>
            {state.scene === 'scene1' && (
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, hideSilhouettes: !prev.hideSilhouettes }))
                }
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-1 cursor-pointer border ${
                  state.hideSilhouettes
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <EyeOff className="w-3 h-3" />
                <span>{isAr ? 'تحدّي ذاتي' : 'Self-Challenge'}</span>
              </button>
            )}
          </>
        ) : (
          <p className="text-[12px] font-bold text-amber-950 leading-snug">
            {isAr ? mission.designBrief.ar : mission.designBrief.en}
          </p>
        )}
      </div>

      {/* Non-blocking "ليش منستخدما؟" Click-to-Learn Inspector */}
      {inspectorPanelNode}

      {/* Initial 1-line discovery cue (Training Mode ONLY) when no item is currently inspected */}
      {state.scene !== 'scene4' && !inspectorCard && state.mode === 'training' && (
        <div className="shrink-0 mx-2 mt-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs space-y-1">
          {coachFeedback ? (
            <div
              className={`flex items-start justify-between gap-2 text-[12px] font-bold leading-snug ${
                coachFeedback.tone === 'emerald' ? 'text-emerald-800' : 'text-amber-900'
              }`}
            >
              <span>{isAr ? coachFeedback.ar : coachFeedback.en}</span>
              <button
                type="button"
                onClick={() => setCoachFeedback(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-black cursor-pointer"
              >
                ×
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-slate-700">
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="truncate">
                  {isAr
                    ? 'اضغط على أي قطعة أو أداة لتعرف ليش منستخدمها • اسحبها للتركيب'
                    : 'Tap any part or tool to learn why we use it • Drag to install'}
                </span>
              </span>
              {state.scene === 'scene1' && (
                <span className="shrink-0 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-emerald-800">
                  <LtrToken>{mission.targetSummary}</LtrToken>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Scene 1 Cassette Switcher for Missions 2 & 3 (keeps slots >= 44×44 px!) */}
      {state.scene === 'scene1' && hasSecondCassette && (
        <div className="shrink-0 px-2 pt-1.5 pb-1 flex items-center justify-center gap-1.5">
          {[1, 2].map((cNum) => {
            const active = state.activeCassetteView === cNum;
            return (
              <button
                key={cNum}
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    activeCassetteView: cNum as 1 | 2,
                  }))
                }
                className={`px-3 py-0.5 rounded-lg text-[11.5px] font-extrabold border cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                {isAr ? `الوحدة ${cNum}` : `Cassette ${cNum}`}
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  const benchSvgNode =
    state.scene !== 'scene4' ? (
      <div className="flex-1 w-full h-full min-h-0 flex items-center justify-center p-1 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={
            state.scene === 'scene1'
              ? '0 0 380 378'
              : state.scene === 'scene2'
                ? '0 0 380 372'
                : '0 0 380 368'
          }
          preserveAspectRatio="xMidYMid meet"
          direction="ltr"
          className="w-full h-full max-h-full touch-none select-none"
          style={{ touchAction: 'none', userSelect: 'none' }}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
              <SynbioSvgDefs />

              {/* Layer 1: Bench Plane */}
              <rect x="0" y="0" width="380" height="380" rx="16" fill="url(#synbio-bench-grad)" stroke="#cbd5e1" strokeWidth="1.5" />

              {/* ===================== SCENE 1: PLASMID ASSEMBLY ===================== */}
              {state.scene === 'scene1' && (
                <>
                  {/* Layer 2: Circular Plasmid Ring */}
                  <g data-anchor="plasmid-ring-center">
                    <circle
                      cx={S1_ANCHORS.ringCx}
                      cy={S1_ANCHORS.ringCy}
                      r={S1_ANCHORS.ringR}
                      fill="none"
                      stroke={
                        hoverLigaseRing
                          ? '#0284c7'
                          : state.ligated
                            ? '#10b981'
                            : '#64748b'
                      }
                      strokeWidth={state.ligated ? 12 : 10}
                      strokeDasharray={state.ligated ? 'none' : '24 6'}
                    />
                    <circle
                      cx={S1_ANCHORS.ringCx}
                      cy={S1_ANCHORS.ringCy}
                      r={S1_ANCHORS.ringR - 9}
                      fill="#ffffff"
                      fillOpacity={0.75}
                      stroke="#cbd5e1"
                      strokeWidth={1.2}
                    />
                    <text
                      x={S1_ANCHORS.ringCx}
                      y={S1_ANCHORS.ringCy - 10}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="900"
                      fill="#0f172a"
                      fontFamily="ui-monospace, monospace"
                    >
                      {mission.specHeader}
                    </text>
                    <text
                      x={S1_ANCHORS.ringCx}
                      y={S1_ANCHORS.ringCy + 8}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="800"
                      fill="#0369a1"
                      fontFamily="ui-monospace, monospace"
                    >
                      {`${compiled.totalBp.toLocaleString()} bp`}
                    </text>
                    <text
                      x={S1_ANCHORS.ringCx}
                      y={S1_ANCHORS.ringCy + 24}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill={state.ligated ? '#059669' : '#b45309'}
                      data-anchor="nick-junction-label"
                      style={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedItem({ key: 'nick-junction' });
                      }}
                    >
                      {state.ligated
                        ? isAr ? 'ملحوم ✓' : 'Ligated ✓'
                        : isAr ? 'شقوق مفتوحة' : 'Nicked DNA'}
                    </text>
                  </g>

                  {/* Layer 3 & 4: Plasmid Slots (passive drop zones + placed parts) */}
                  {ringSlots.map((slot, idx) => {
                    const pos = slotPositionOnRing(idx, ringSlots.length, S1_ANCHORS.ringCx, S1_ANCHORS.ringCy, S1_ANCHORS.ringR);
                    const placed = state.slots[slot.id];
                    const isHover = hoverSlotId === slot.id;
                    const showGhost = state.mode === 'training' && !state.hideSilhouettes && !placed;
                    const showOverhangs = state.mode === 'training';

                    return (
                      <g
                        key={slot.id}
                        transform={`translate(${pos.x}, ${pos.y})`}
                        data-anchor={`slot-${slot.id}`}
                        style={{ pointerEvents: drag && drag.kind === 'ligase' ? 'none' : 'auto' }}
                      >
                        {/* Generous >= 48x44 hit target */}
                        <rect
                          x={-33}
                          y={-22}
                          width={66}
                          height={44}
                          rx={10}
                          fill={isHover ? '#e0f2fe' : placed ? 'transparent' : '#ffffff'}
                          stroke={isHover ? '#0284c7' : placed ? 'none' : '#64748b'}
                          strokeWidth={isHover ? 3 : 1.8}
                          strokeDasharray={placed ? 'none' : '5 3'}
                          style={{ cursor: placed ? 'default' : 'pointer' }}
                          onClick={(e) => {
                            if (placed) return;
                            e.stopPropagation();
                            setInspectedItem({ key: 'empty-slot' });
                          }}
                        />
                        {showOverhangs && !placed && (
                          <>
                            <rect x={-33} y={-7} width={5} height={14} rx={2} fill={OVERHANG_COLORS[slot.leftOverhang]} />
                            <rect x={28} y={-7} width={5} height={14} rx={2} fill={OVERHANG_COLORS[slot.rightOverhang]} />
                          </>
                        )}
                        {showGhost && (
                          <g transform="translate(0, -6)">
                            <SbolGlyphSVG
                              role={slot.role}
                              color={DNA_PARTS[slot.expectedPart].color}
                              ghost
                              scale={0.68}
                            />
                          </g>
                        )}
                        {!placed && (
                          <text
                            x={0}
                            y={showGhost ? 14 : 4}
                            textAnchor="middle"
                            fontSize={10}
                            fontWeight={800}
                            fill="#475569"
                          >
                            {isAr ? slot.label.ar : slot.label.en}
                          </text>
                        )}
                        {placed && !(drag?.kind === 'slot-part' && drag.fromSlotId === slot.id) && (
                          <g
                            onPointerDown={(e) =>
                              beginDrag(e, { kind: 'slot-part', partId: placed.partId, fromSlotId: slot.id }, pos.x, pos.y)
                            }
                            style={{ cursor: 'grab' }}
                          >
                            <DnaPartTileSVG
                              partId={placed.partId}
                              polarity={placed.polarity}
                              width={66}
                              height={42}
                              showOverhangs={showOverhangs}
                              selected={state.selectedPartId === placed.partId}
                              showFlipBadge={
                                inspectedItem?.fromSlotId === slot.id &&
                                inspectedItem?.key === placed.partId
                              }
                              onFlipClick={() => flipPartPolarity(placed.partId, slot.id)}
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* T4 DNA Ligase Ice-Block Vial (right side of bench) */}
                  <g
                    data-anchor="t4-ligase-vial"
                    transform={`translate(${S1_ANCHORS.ligaseX}, ${S1_ANCHORS.ligaseY})`}
                    onPointerDown={(e) =>
                      beginDrag(e, { kind: 'ligase' }, S1_ANCHORS.ligaseX, S1_ANCHORS.ligaseY)
                    }
                    style={{ cursor: 'grab', opacity: drag?.kind === 'ligase' ? 0.3 : 1 }}
                  >
                    <T4LigaseVialSVG ligated={state.ligated} />
                  </g>

                  {/* Bottom DNA Parts Tray Backdrop */}
                  <rect x="10" y="242" width="360" height="126" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                  <text x="190" y="255" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#475569">
                    {isAr ? 'اسحب للتركيب • اضغط للشرح' : 'Drag to install • Tap to learn'}
                  </text>

                  {mission.trayParts.map((pId, idx) => {
                    const pos = getTrayPartPosition(idx, mission.trayParts.length);
                    const pol = trayPolarities[pId] ?? 'forward';
                    const isDragged = drag?.kind === 'tray-part' && drag.partId === pId;
                    const tileW = mission.trayParts.length <= 8 ? 78 : 65;

                    return (
                      <g
                        key={pId}
                        data-anchor={`tray-part-${pId}`}
                        transform={`translate(${pos.x}, ${pos.y})`}
                        onPointerDown={(e) =>
                          beginDrag(e, { kind: 'tray-part', partId: pId }, pos.x, pos.y)
                        }
                        style={{ cursor: 'grab', opacity: isDragged ? 0.3 : 1 }}
                      >
                        <DnaPartTileSVG
                          partId={pId}
                          polarity={pol}
                          width={tileW}
                          height={44}
                          showOverhangs={state.mode === 'training'}
                          selected={state.selectedPartId === pId}
                          showFlipBadge={
                            inspectedItem?.trayPartId === pId &&
                            inspectedItem?.key === pId
                          }
                          onFlipClick={() => flipPartPolarity(pId)}
                        />
                      </g>
                    );
                  })}
                </>
              )}

              {/* ===================== SCENE 2: LIVING E. COLI ===================== */}
              {state.scene === 'scene2' && (
                <>
                  {/* Microfluidic Assay Wells Strip */}
                  <rect x="16" y="16" width="348" height="86" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                  {wellLayout.map((w) => {
                    const well = state.wells[w.id];
                    const ev = evaluateCircuitAtCondition(state, well.iptg, well.ara);
                    const selected = state.selectedWellId === w.id;
                    const isHover = hoverWellId === w.id;
                    const wellSpec = mission.truthTable.find((r) => r.id === w.id);

                    return (
                      <g
                        key={w.id}
                        transform={`translate(${w.x}, ${w.y})`}
                        data-anchor={`well-${w.id}`}
                        onClick={() => {
                          setState((prev) => ({ ...prev, selectedWellId: w.id }));
                          setInspectedItem({ key: 'well' });
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <circle
                          r={27}
                          fill={ev.rfu >= 50 ? '#10b981' : '#e2e8f0'}
                          fillOpacity={ev.rfu >= 50 ? 0.25 + ev.gfpLevel * 0.5 : 0.85}
                          stroke={isHover ? '#0284c7' : selected ? '#0f172a' : '#94a3b8'}
                          strokeWidth={selected || isHover ? 3 : 1.8}
                        />
                        <text x={0} y={-2} textAnchor="middle" fontSize={11} fontWeight={900} fill="#0f172a" fontFamily="ui-monospace, monospace">
                          {wellSpec?.label ?? w.id}
                        </text>
                        <text x={0} y={13} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={ev.rfu >= 50 ? '#065f46' : '#475569'} fontFamily="ui-monospace, monospace">
                          {`${ev.rfu}%`}
                        </text>
                      </g>
                    );
                  })}

                  {/* Large Animated Living E. coli Cross-Section */}
                  <EcoliCellCrossSectionSVG
                    missionId={state.missionId}
                    evalResult={liveCellEval}
                    isAr={isAr}
                    cx={S2_ANCHORS.cellCx}
                    cy={S2_ANCHORS.cellCy}
                    onInspectItem={(key) => setInspectedItem({ key })}
                  />

                  {/* Bottom Chemical Inducer Droppers (NO HTML toggle buttons!) */}
                  <rect x="16" y="286" width="348" height="74" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                  {[
                    { kind: 'iptg' as const, x: S2_ANCHORS.dropperIptgX, label: 'IPTG' },
                    { kind: 'ara' as const, x: S2_ANCHORS.dropperAraX, label: 'Arabinose' },
                    { kind: 'wash' as const, x: S2_ANCHORS.dropperWashX, label: isAr ? 'غسيل' : 'Wash' },
                  ].map((d) => (
                    <g
                      key={d.kind}
                      data-anchor={`dropper-${d.kind}`}
                      transform={`translate(${d.x}, ${S2_ANCHORS.dropperY + 4})`}
                      onPointerDown={(e) =>
                        beginDrag(e, { kind: `dropper-${d.kind}` }, d.x, S2_ANCHORS.dropperY + 4)
                      }
                      style={{ cursor: 'grab', opacity: drag?.kind === `dropper-${d.kind}` ? 0.3 : 1 }}
                    >
                      <InducerDropperSVG kind={d.kind} />
                    </g>
                  ))}
                </>
              )}

              {/* ===================== SCENE 3: AGAR PLATING & 365 nm UV ===================== */}
              {state.scene === 'scene3' && (
                <>
                  {/* Top Prep Rack: Pipette, Tip Box, Culture Tube, Waste Bin */}
                  <rect x="12" y="14" width="356" height="106" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
                  {/* Tip Box */}
                  <g
                    data-anchor="tip-box"
                    transform={`translate(${S3_ANCHORS.tipBoxX}, ${S3_ANCHORS.tipBoxY})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setInspectedItem({ key: 'tip-box' })}
                  >
                    <rect x={-32} y={-24} width={64} height={48} rx={8} fill="#fef3c7" stroke="#d97706" strokeWidth={2} />
                    {[0, 1, 2, 3, 4, 5].map((i) => {
                      const col = i % 3;
                      const row = Math.floor(i / 3);
                      const empty = i < state.usedTipsCount + (state.tipLoaded ? 1 : 0);
                      return (
                        <circle
                          key={i}
                          cx={-16 + col * 16}
                          cy={-9 + row * 18}
                          r={4.5}
                          fill={empty ? '#cbd5e1' : '#f59e0b'}
                          stroke="#92400e"
                          strokeWidth={1}
                        />
                      );
                    })}
                    <text x={0} y={36} textAnchor="middle" fontSize={10} fontWeight={800} fill="#475569">
                      {isAr ? 'رؤوس' : 'Tips'}
                    </text>
                  </g>

                  {/* Transformed Culture Tube */}
                  <g
                    data-anchor="culture-tube"
                    transform={`translate(${S3_ANCHORS.cultureTubeX}, ${S3_ANCHORS.cultureTubeY})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setInspectedItem({ key: 'culture-tube' })}
                  >
                    <path d="M -14,-24 L 14,-24 L 12,18 Q 0,34 -12,18 Z" fill="#fef9c3" stroke="#ca8a04" strokeWidth={2} />
                    <rect x={-16} y={-30} width={32} height={8} rx={3} fill="#0284c7" />
                    <text x={0} y={4} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#713f12">
                      E. coli
                    </text>
                  </g>

                  {/* Waste Bin */}
                  <g
                    data-anchor="waste-bin"
                    transform={`translate(${S3_ANCHORS.wasteBinX}, ${S3_ANCHORS.wasteBinY})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setInspectedItem({ key: 'waste-bin' })}
                  >
                    <rect x={-24} y={-22} width={48} height={44} rx={7} fill="#fee2e2" stroke="#dc2626" strokeWidth={2} />
                    <text x={0} y={4} textAnchor="middle" fontSize={10} fontWeight={900} fill="#991b1b">
                      {isAr ? 'نفايات' : 'Waste'}
                    </text>
                  </g>

                  {/* Draggable Micropipette */}
                  <g
                    data-anchor="pipette-handle"
                    transform={`translate(${S3_ANCHORS.pipetteX}, ${S3_ANCHORS.pipetteY})`}
                    onPointerDown={(e) =>
                      beginDrag(e, { kind: 'pipette' }, S3_ANCHORS.pipetteX, S3_ANCHORS.pipetteY)
                    }
                    style={{ cursor: 'grab', opacity: drag?.kind === 'pipette' ? 0.3 : 1 }}
                  >
                    <BioPipetteSVG hasTip={state.tipLoaded} hasCulture={state.tipHasCulture} />
                  </g>

                  {/* 3 Selective Agar Plates */}
                  {(
                    [
                      { id: 'lb' as AgarPlateId, x: S3_ANCHORS.plateLbX },
                      { id: 'lb-amp' as AgarPlateId, x: S3_ANCHORS.plateAmpX },
                      { id: 'lb-kan' as AgarPlateId, x: S3_ANCHORS.plateKanX },
                    ] as const
                  ).map((p) => {
                    const pState = state.plates[p.id];
                    const res = compiled.plates[p.id];
                    return (
                      <g
                        key={p.id}
                        data-anchor={`plate-${p.id}`}
                        transform={`translate(${p.x}, ${S3_ANCHORS.plateY})`}
                        onPointerDown={(e) =>
                          beginDrag(e, { kind: 'plate', plateId: p.id }, p.x, S3_ANCHORS.plateY)
                        }
                        style={{ cursor: 'grab', opacity: drag?.kind === 'plate' && drag.plateId === p.id ? 0.35 : 1 }}
                      >
                        <AgarPlateSVG
                          plateId={p.id}
                          inoculated={pState.inoculated}
                          spreadProgress={pState.spreadProgress}
                          incubated={pState.incubated}
                          result={res}
                          iptgSupplemented={pState.iptgSupplemented}
                          araSupplemented={pState.araSupplemented}
                          highlight={hoverPlateId === p.id}
                        />
                      </g>
                    );
                  })}

                  {/* Sterile L-Spreader */}
                  <g
                    data-anchor="l-spreader"
                    transform={`translate(${S3_ANCHORS.spreaderX}, ${S3_ANCHORS.spreaderY})`}
                    onPointerDown={(e) =>
                      beginDrag(e, { kind: 'spreader' }, S3_ANCHORS.spreaderX, S3_ANCHORS.spreaderY)
                    }
                    style={{ cursor: 'grab', opacity: drag?.kind === 'spreader' ? 0.3 : 1 }}
                  >
                    <LSpreaderSVG />
                  </g>

                  {/* 37.0 °C Incubator */}
                  <g
                    data-anchor="incubator-slot"
                    transform={`translate(${S3_ANCHORS.incubatorX}, ${S3_ANCHORS.incubatorY})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setInspectedItem({ key: 'incubator' })}
                  >
                    <SynbioIncubatorSVG
                      active={Object.values(state.plates).some((p) => p.incubationHours > 0 && p.incubationHours < 16)}
                      hours={Math.max(...Object.values(state.plates).map((p) => p.incubationHours))}
                      highlight={hoverIncubator}
                    />
                  </g>

                  {/* 365 nm UV Transilluminator */}
                  <g
                    data-anchor="uv-stage"
                    transform={`translate(${S3_ANCHORS.uvX}, ${S3_ANCHORS.uvY})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setInspectedItem({ key: 'uv-transilluminator' })}
                  >
                    <UvTransilluminatorSVG
                      lampOn={state.uvLampOn}
                      highlight={hoverUvStage}
                      switchAnchor="uv-switch"
                      onToggleSwitch={() =>
                        setState((prev) => ({ ...prev, uvLampOn: !prev.uvLampOn }))
                      }
                    />
                    {state.uvPlateId && (
                      <g transform="translate(-4, -8)">
                        <AgarPlateSVG
                          plateId={state.uvPlateId}
                          radius={24}
                          inoculated
                          spreadProgress={1}
                          incubated={state.plates[state.uvPlateId].incubated}
                          uvMode={state.uvLampOn}
                          result={compiled.plates[state.uvPlateId]}
                        />
                      </g>
                    )}
                  </g>
                </>
              )}

              {/* Layer 5: ACTIVE DRAGGED OBJECT (ABSOLUTE TOP LAYER!) */}
              {drag && (
                <g transform={`translate(${drag.curX}, ${drag.curY})`} style={{ pointerEvents: 'none' }}>
                  {(drag.kind === 'tray-part' || drag.kind === 'slot-part') && drag.partId && (
                    <DnaPartTileSVG
                      partId={drag.partId}
                      polarity={
                        drag.kind === 'slot-part' && drag.fromSlotId
                          ? state.slots[drag.fromSlotId]?.polarity ?? 'forward'
                          : trayPolarities[drag.partId] ?? 'forward'
                      }
                      width={76}
                      height={44}
                      showOverhangs={state.mode === 'training'}
                      selected
                    />
                  )}
                  {drag.kind === 'ligase' && <T4LigaseVialSVG ligated={state.ligated} isDragging />}
                  {drag.kind === 'dropper-iptg' && <InducerDropperSVG kind="iptg" isPouring={Boolean(pouringTargetWell)} />}
                  {drag.kind === 'dropper-ara' && <InducerDropperSVG kind="ara" isPouring={Boolean(pouringTargetWell)} />}
                  {drag.kind === 'dropper-wash' && <InducerDropperSVG kind="wash" isPouring={Boolean(pouringTargetWell)} />}
                  {drag.kind === 'pipette' && <BioPipetteSVG hasTip={state.tipLoaded} hasCulture={state.tipHasCulture} />}
                  {drag.kind === 'spreader' && <LSpreaderSVG />}
                  {drag.kind === 'plate' && drag.plateId && (
                    <AgarPlateSVG
                      plateId={drag.plateId}
                      radius={34}
                      inoculated={state.plates[drag.plateId].inoculated}
                      spreadProgress={state.plates[drag.plateId].spreadProgress}
                      incubated={state.plates[drag.plateId].incubated}
                      result={compiled.plates[drag.plateId]}
                    />
                  )}
                </g>
              )}
            </svg>
          </div>
    ) : null;

  const bottomStripNode =
    state.scene === 'scene2' ? (
      <div className="shrink-0 bg-white border-t border-slate-200 px-2.5 py-1.5">
        <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
          {compiled.truthRows.map((row) => (
            <div
              key={row.id}
              className={`flex-1 min-w-[78px] rounded-lg border px-2 py-1 text-center text-[11px] font-bold ${
                row.evalResult.rfu >= 50
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div dir="ltr" className="font-lab-mono font-black">
                {row.label} → {row.evalResult.rfu}%
              </div>
              {state.mode === 'training' && (
                <div className="text-[10px] opacity-80">
                  {row.matchesExpected ? '✓' : '…'} {row.expectedOn ? 'ON' : 'OFF'}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    ) : null;

  const scene4Node =
    state.scene === 'scene4' ? (
      <main className="flex-1 w-full max-w-3xl mx-auto px-3 py-4 space-y-4 pb-16">
          {/* 1. Circuit Architecture Snapshot + Copyable SBOL Spec */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {isAr ? 'مخطط الدارة المُجمَّعة' : 'Compiled Circuit Snapshot'}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                  compiled.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                }`}
              >
                <LtrToken>{`${compiled.score}/100`}</LtrToken>
              </span>
            </div>

            <div className="rounded-xl bg-slate-900 text-emerald-300 p-2.5 flex items-center justify-between gap-2">
              <code className="text-[11.5px] font-lab-mono break-all" dir="ltr">
                {compiled.sbolSpec}
              </code>
              <button
                type="button"
                onClick={handleCopySpec}
                className="shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>{copiedSpec ? (isAr ? 'نُسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>

            <div className="text-xs font-bold text-slate-600 flex flex-wrap gap-3">
              <span>
                {isAr ? 'الحجم الكلي:' : 'Size:'} <LtrToken>{`${compiled.totalBp.toLocaleString()} bp (${compiled.totalKb} kb)`}</LtrToken>
              </span>
              <span>
                {isAr ? 'اللحام:' : 'Ligation:'}{' '}
                {compiled.ligated ? (isAr ? 'ملحوم ✓' : 'Sealed ✓') : isAr ? 'مشقوق (غير ملحوم)' : 'Nicked'}
              </span>
            </div>
          </section>

          {/* 2. Truth-Table Scorecard */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
            <h2 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'جدول الحقيقة واستجابة التوهّج' : 'Truth-Table Scorecard'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 text-start">{isAr ? 'المدخل' : 'Input'}</th>
                    <th className="py-1.5 text-center">{isAr ? 'القراءة' : 'Observed'}</th>
                    {state.mode === 'training' || state.submitted ? (
                      <th className="py-1.5 text-center">{isAr ? 'المتوقّع' : 'Expected'}</th>
                    ) : null}
                    <th className="py-1.5 text-end">{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody>
                  {compiled.truthRows.map((row) => (
                    <tr key={row.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 font-lab-mono font-bold" dir="ltr">
                        {row.label}
                      </td>
                      <td className="py-2 text-center font-lab-mono font-black" dir="ltr">
                        {row.evalResult.rfu}% RFU
                      </td>
                      {state.mode === 'training' || state.submitted ? (
                        <td className="py-2 text-center font-lab-mono text-slate-600" dir="ltr">
                          {row.expectedOn ? 'ON (>85%)' : 'OFF (leak <10%)'}
                        </td>
                      ) : null}
                      <td className="py-2 text-end">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 font-extrabold ${
                            row.matchesExpected ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {row.matchesExpected ? 'PASS' : 'FAIL'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Bio-Compiler Autopsy */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
            <h2 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'تشخيص أعطال الدارة' : 'Bio-Compiler Autopsy'}
            </h2>
            {compiled.issues.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  {isAr
                    ? 'دارة سليمة بالكامل: الاتجاهات 5\'→3\'، المُنهي T، منشأ ori، والواسم AmpR ملحومة وجاهزة.'
                    : 'Clean compile: all 5\'→3\' polarities, terminator, ori, AmpR, and ligation verified.'}
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {compiled.issues.map((issue, idx) => (
                  <div
                    key={`${issue.code}-${idx}`}
                    className={`rounded-xl border p-3 space-y-1 ${
                      issue.severity === 'critical'
                        ? 'bg-rose-50 border-rose-200'
                        : 'bg-amber-50 border-amber-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                        {isAr ? issue.title.ar : issue.title.en}
                      </span>
                      {issue.metricLabel && (
                        <span dir="ltr" className="text-[11px] font-black font-lab-mono text-rose-800">
                          {issue.metricLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-slate-700 leading-relaxed">
                      {isAr ? issue.explanation.ar : issue.explanation.en}
                    </p>
                    <p className="text-[12px] font-bold text-emerald-900 bg-white/75 rounded-lg px-2 py-1 border border-emerald-200/70">
                      {isAr ? 'كيف تصلّح هذا في المختبر الحقيقي؟ ' : 'How to fix in a real lab: '}
                      {isAr ? issue.howToFix.ar : issue.howToFix.en}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Submit Exam / Self-Check */}
          {!state.submitted && (
            <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4 space-y-2.5">
              <p className="text-[13px] font-extrabold text-teal-950">
                {isAr
                  ? 'تحقّق سريع: ما الذي يحدث عند حذف المُنهي rrnB T1 خلف الجين؟'
                  : 'Quick Check: What happens when rrnB T1 terminator is omitted?'}
              </p>
              <div className="grid gap-1.5">
                {[
                  { ar: 'تسريب نسخ (Read-through) وعبء أيضي يخفض المستعمرات ~55%', en: 'Transcriptional read-through & burden (-55% colonies)' },
                  { ar: 'يتضاعف سطوع GFP تلقائياً دون أي آثار جانبية', en: 'GFP doubles cleanly with zero side effects' },
                  { ar: 'يتحوّل البلازميد إلى مقاومة Kanamycin', en: 'Plasmid converts into Kanamycin resistance' },
                ].map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, quizAnswerIndex: idx }))}
                    className={`rounded-xl border px-3 py-2 text-start text-xs font-bold cursor-pointer ${
                      state.quizAnswerIndex === idx
                        ? 'bg-teal-700 text-white border-teal-800'
                        : 'bg-white text-slate-800 border-teal-200 hover:bg-teal-100/60'
                    }`}
                  >
                    {isAr ? opt.ar : opt.en}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSubmitExam}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-emerald-300" />
                <span>{isAr ? 'اعتماد التقرير وفتح جسر الواقع' : 'Submit Report & Unlock Reality Bridge'}</span>
              </button>
            </section>
          )}

          {/* 5. Reality Bridge (Locked/Blurred until Submit in Exam Mode!) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {isAr ? 'جسر الواقع (Reality Bridge)' : 'Reality Bridge'}
              </h2>
              {realityLocked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  <Lock className="w-3 h-3" />
                  <span>{isAr ? 'يُفتح بعد التسليم' : 'Locked until submit'}</span>
                </span>
              )}
            </div>

            <div className={realityLocked ? 'blur-sm pointer-events-none select-none space-y-3' : 'space-y-3'}>
              {SYNBIO_ATLAS_SLOTS.map((slot) => (
                <RealityBridgeCard key={slot.id} slot={slot} isAr={isAr} />
              ))}

              {/* Interactive Biotech Hotspots */}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {BIOTECH_HOTSPOTS.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setActiveHotspot(h.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer border ${
                        activeHotspot === h.id
                          ? 'bg-indigo-700 text-white border-indigo-800'
                          : 'bg-white text-indigo-900 border-indigo-200'
                      }`}
                    >
                      <LtrToken>{isAr ? h.title.ar : h.title.en}</LtrToken>
                    </button>
                  ))}
                </div>
                {(() => {
                  const found = BIOTECH_HOTSPOTS.find((h) => h.id === activeHotspot) ?? BIOTECH_HOTSPOTS[0];
                  return (
                    <p className="text-[12.5px] text-slate-800 leading-relaxed">
                      {isAr ? found.body.ar : found.body.en}
                    </p>
                  );
                })()}
              </div>
            </div>
          </section>
        </main>
    ) : null;

  return (
    <>
      <ResponsiveLabShell
        dir={isAr ? 'rtl' : 'ltr'}
        header={headerNode}
        sceneTabs={sceneTabsNode}
        sideRail={sideRailNode}
        bench={state.scene === 'scene4' ? scene4Node : benchSvgNode}
        bottomStrip={bottomStripNode}
        scrollable={state.scene === 'scene4'}
        testId="plasmid-genetic-circuits-lab"
      />

      {/* Single-Source-of-Truth GhostDragCue (strictly null/hidden in Exam Mode) */}
      {cueAutoActive && ghostCue && (
        <DomGhostDragCue
          active={true}
          fromSelector={ghostCue.fromSelector}
          toSelector={ghostCue.toSelector}
          actionType={ghostCue.actionType}
          label={isAr ? ghostCue.label.ar : ghostCue.label.en}
          labelDir={isAr ? 'rtl' : 'ltr'}
          stepKey={ghostCue.stepId}
          forceShowTrigger={forceCueTick}
          idleDelayMs={5000}
          testId="synbio-ghost-cue"
        />
      )}

      {/* Unified LabPad Modal */}
      {showLabPad && (
        <UnifiedLabPadModal
          open={showLabPad}
          onClose={() => setShowLabPad(false)}
          labId="plasmid-genetic-circuits"
          mode={toLabRunMode(state.mode)}
          testId="synbio-labpad-modal"
        />
      )}
    </>
  );
};

export default PlasmidGeneticCircuitsLab;

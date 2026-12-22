import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import {
  TRAINING_CASE_IDS,
  VACUTAINER_ORDER,
  VACUTAINER_TUBES,
  getMolecularCase,
  selectExamCaseId,
  type MolecularCaseId,
  type VacutainerTubeType,
} from '../../data/molecularCases';
import {
  INTEGRATED_DECISION_OPTIONS,
  PatientJourneyProvider,
  ROOM_REQUIRED_TUBE,
  createInitialJourneyState,
  evaluateClsiDrawOrder,
  evaluateIntegratedJourney,
  getInjectedTubeForRoom,
  usePatientJourney,
  type JourneyRoomId,
  type JourneyStageId,
  type JourneyTubeType,
} from '../../data/patientJourneyContext';
import { toLabRunMode, type LabMode } from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';
import { getSvgPoint } from '../chem/chemEngine';
import { renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { LabCalculatorDrawer } from '../common/LabCalculatorDrawer';
import { LabModeToggle } from '../common/LabModeToggle';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import {
  AlcoholSwabSVG,
  ButterflyNeedleSVG,
  ElisaRealityBridgeCard,
  EmptyDashedSlotSVG,
  PhlebotomyArmSVG,
  SterileGauzeSVG,
  TourniquetBandSVG,
  VacutainerTubeSVG,
  getPhysicalDragStyle,
} from '../molecular/MolecularPrimitives';
import { PcrRealityBridgeCard } from '../molecular/PcrGelPrimitives';
import { KaryotypeRealityBridgeCard } from '../molecular/KaryotypePrimitives';
import { ClinicalElisaDiagnosticsLab } from './ClinicalElisaDiagnosticsLab';
import { ClinicalPcrGelLab } from './ClinicalPcrGelLab';
import { ClinicalKaryotypingLab } from './ClinicalKaryotypingLab';

export interface FullPatientJourneyLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

const TUBE_TO_VAC: Record<JourneyTubeType, VacutainerTubeType> = {
  'yellow-sst': 'sst-yellow',
  'green-heparin': 'heparin-green',
  'purple-edta': 'edta-purple',
};

const TUBE_ORDER: readonly JourneyTubeType[] = [
  'yellow-sst',
  'green-heparin',
  'purple-edta',
];

const TUBE_SHORT: Record<JourneyTubeType, { ar: string; en: string; color: string }> = {
  'yellow-sst': { ar: 'أصفر SST', en: 'Yellow SST', color: '#EAB308' },
  'green-heparin': { ar: 'أخضر Heparin', en: 'Green Heparin', color: '#16A34A' },
  'purple-edta': { ar: 'بنفسجي EDTA', en: 'Purple EDTA', color: '#7C3AED' },
};

const STAGES: Array<{ id: JourneyStageId; label: { ar: string; en: string } }> = [
  { id: 'intake', label: { ar: 'سحب الدم', en: 'CLSI Draw' } },
  { id: 'elisa', label: { ar: '1. ELISA', en: '1. ELISA' } },
  { id: 'pcr', label: { ar: '2. PCR / Gel', en: '2. PCR / Gel' } },
  { id: 'karyotype', label: { ar: '3. Karyotype', en: '3. Karyotype' } },
  { id: 'report', label: { ar: 'التقرير النهائي', en: 'Final Report' } },
];

type IntakeDragKind =
  | 'tourniquet'
  | 'tourniquet-remove'
  | 'alcohol'
  | 'needle'
  | 'gauze'
  | 'draw-yellow-sst'
  | 'draw-green-heparin'
  | 'draw-purple-edta'
  | 'mix-yellow-sst'
  | 'mix-green-heparin'
  | 'mix-purple-edta'
  | 'assign-yellow-sst'
  | 'assign-green-heparin'
  | 'assign-purple-edta';

const FullPatientJourneyInner: React.FC<FullPatientJourneyLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();
  const { journey, setJourney } = usePatientJourney();

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const [toast, setToast] = useState<{ tone: 'info' | 'ok' | 'warn'; text: string } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{
    kind: IntakeDragKind;
    x: number;
    y: number;
    lastY: number;
    lastTs: number;
    fastShakeCount: number;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Tourniquet clock in Stage 0
  useEffect(() => {
    if (journey.stage !== 'intake' || !journey.tourniquetApplied || journey.tourniquetRemoved) return;
    const id = window.setInterval(() => {
      setJourney((prev) => ({ ...prev, tourniquetSeconds: prev.tourniquetSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [journey.stage, journey.tourniquetApplied, journey.tourniquetRemoved, setJourney]);

  const caseData = getMolecularCase(journey.caseId);
  const evaluation = useMemo(() => evaluateIntegratedJourney(journey), [journey]);

  const allThreeDrawn = journey.drawSequence.length === 3;
  const activeMode = journey.mode;

  const handleModeChange = (nextMode: LabMode) => {
    diagCtx?.setLabMode(nextMode);
    const nextCase = nextMode === 'exam' ? selectExamCaseId() : TRAINING_CASE_IDS[0];
    setJourney(createInitialJourneyState(nextMode, nextCase));
  };

  const handleCaseSwitch = (cid: MolecularCaseId) => {
    if (activeMode === 'exam') return;
    labAudio.playClick();
    setJourney(createInitialJourneyState('training', cid));
  };

  const handleReset = () => {
    labAudio.playClick();
    const nextCase = activeMode === 'exam' ? selectExamCaseId() : journey.caseId;
    setJourney(createInitialJourneyState(activeMode, nextCase));
  };

  /* ---------------------------------------------------------------------- */
  /* Stage 0 Tactile CLSI 3-Tube Pointer Handlers                           */
  /* ---------------------------------------------------------------------- */

  const startDrag = (e: React.PointerEvent<SVGGElement>, kind: IntakeDragKind) => {
    if (!svgRef.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, { pointerType: e.pointerType });
    setDrag({
      kind,
      x: pt.x,
      y: pt.y,
      lastY: pt.y,
      lastTs: performance.now(),
      fastShakeCount: 0,
    });
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || !svgRef.current) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, { pointerType: e.pointerType });
    const now = performance.now();
    const dt = Math.max(16, now - drag.lastTs);
    let lastY = drag.lastY;
    let lastTs = drag.lastTs;
    let fastShakeCount = drag.fastShakeCount;

    if (drag.kind.startsWith('mix-') && Math.abs(pt.y - drag.lastY) >= 22) {
      const tube = drag.kind.replace('mix-', '') as JourneyTubeType;
      const speed = Math.abs(pt.y - drag.lastY) / dt;
      const isVigorous = speed > 0.85;
      lastY = pt.y;
      lastTs = now;
      if (isVigorous) {
        fastShakeCount += 1;
      }
      setJourney((prev) => ({
        ...prev,
        inversionCounts: {
          ...prev.inversionCounts,
          [tube]: Math.min(8, prev.inversionCounts[tube] + 1),
        },
        hemolyzedByTube: isVigorous && fastShakeCount >= 2
          ? { ...prev.hemolyzedByTube, [tube]: true }
          : prev.hemolyzedByTube,
      }));
      labAudio.playClick();
      if (isVigorous && fastShakeCount >= 2 && activeMode === 'training') {
        showToast(
          isAr ? 'تحذير: الرجّ العنيف يسبّب انحلالاً دموياً!' : 'Warning: Vigorous shaking causes hemolysis!',
          'warn'
        );
      }
    }

    setDrag({ kind: drag.kind, x: pt.x, y: pt.y, lastY, lastTs, fastShakeCount });
  };

  const onPointerUp = () => {
    if (!drag) return;
    const { kind, x, y } = drag;
    setDrag(null);

    if (kind === 'tourniquet' && y < 185 && x > 40 && x < 240) {
      setJourney((p) => ({ ...p, tourniquetApplied: true }));
      labAudio.playClick();
      return;
    }
    if (kind === 'alcohol' && y < 185 && x > 140 && x < 280) {
      setJourney((p) => ({ ...p, alcoholWiped: true }));
      labAudio.playClick();
      return;
    }
    if (kind === 'needle' && x > 160 && x < 280 && y < 185) {
      setJourney((p) => ({ ...p, needleInserted: true }));
      labAudio.playSuccess();
      showToast(
        isAr ? 'تم الوخز — اسحب الأنابيب الثلاثة بترتيب CLSI' : 'Needle placed — draw all 3 tubes in CLSI order',
        'ok'
      );
      return;
    }
    if (kind === 'tourniquet-remove' && (y > 160 || x < 90)) {
      setJourney((p) => ({ ...p, tourniquetRemoved: true }));
      labAudio.playClick();
      return;
    }
    if (kind === 'gauze' && x > 160 && x < 280 && y < 185) {
      setJourney((p) => ({ ...p, gauzeApplied: true }));
      labAudio.playSuccess();
      return;
    }

    // Draw one of the 3 tubes into the vacutainer hub (x:240..330, y:100..210)
    if (kind.startsWith('draw-') && journey.needleInserted && x > 195 && y < 225) {
      const tube = kind.replace('draw-', '') as JourneyTubeType;
      if (journey.drawSequence.includes(tube)) return;
      const nextSeq = [...journey.drawSequence, tube];
      const check = evaluateClsiDrawOrder(nextSeq);
      setJourney((p) => ({
        ...p,
        drawSequence: nextSeq,
        drawnFillPct: { ...p.drawnFillPct, [tube]: 100 },
        clsiOrderOk: p.clsiOrderOk && check.ok,
      }));
      labAudio.playSuccess();
      if (!check.ok && activeMode === 'training') {
        showToast(check.reason?.[lang] ?? 'CLSI order violation!', 'warn');
      } else {
        showToast(
          isAr
            ? `تم سحب ${TUBE_SHORT[tube].ar} (${nextSeq.length}/3)`
            : `Drew ${TUBE_SHORT[tube].en} (${nextSeq.length}/3)`,
          check.ok ? 'ok' : 'warn'
        );
      }
      return;
    }

    // Drag a tube onto a Room Label slot (ELISA / PCR / Karyotyping) to assign/swap
    if (kind.startsWith('assign-') && y >= 292) {
      const tube = kind.replace('assign-', '') as JourneyTubeType;
      const targetRoom: JourneyRoomId =
        x < 142 ? 'elisa' : x < 270 ? 'pcr' : 'karyotype';
      setJourney((p) => ({
        ...p,
        tubeAssignments: { ...p.tubeAssignments, [targetRoom]: tube },
      }));
      labAudio.playClick();
      if (activeMode === 'training' && tube !== ROOM_REQUIRED_TUBE[targetRoom]) {
        showToast(
          isAr
            ? `تحذير: غرفة ${targetRoom.toUpperCase()} تتطلب ${TUBE_SHORT[ROOM_REQUIRED_TUBE[targetRoom]].ar}!`
            : `Warning: ${targetRoom.toUpperCase()} requires ${TUBE_SHORT[ROOM_REQUIRED_TUBE[targetRoom]].en}!`,
          'warn'
        );
      }
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Training-only GhostDragCue & PinnedStepBanner                          */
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
    if (!journey.tourniquetApplied) {
      return {
        instruction: isAr ? 'اسحب العاصبة إلى أعلى الذراع' : 'Drag tourniquet onto upper arm',
        active: true, from: { x: 52, y: 248 }, to: { x: 112, y: 98 },
        actionType: 'drag',
        label: isAr ? 'عاصبة' : 'Band', stepKey: 'j-tourn',
      };
    }
    if (!journey.alcoholWiped) {
      return {
        instruction: isAr ? 'عقّم موضع الوريد بالكحول 70%' : 'Wipe median vein with 70% alcohol',
        active: true, from: { x: 116, y: 248 }, to: { x: 214, y: 102 },
        actionType: 'swirl',
        label: '70%', stepKey: 'j-alc',
      };
    }
    if (!journey.needleInserted) {
      return {
        instruction: isAr ? 'اسحب الإبرة إلى الوريد' : 'Insert butterfly needle into vein',
        active: true, from: { x: 180, y: 248 }, to: { x: 214, y: 102 },
        actionType: 'drag',
        label: isAr ? 'إبرة' : 'Needle', stepKey: 'j-needle',
      };
    }
    const nextTube = TUBE_ORDER.find((t) => !journey.drawSequence.includes(t));
    if (nextTube) {
      const idx = TUBE_ORDER.indexOf(nextTube);
      return {
        instruction: isAr
          ? `ترتيب CLSI: اسحب ${TUBE_SHORT[nextTube].ar} (${journey.drawSequence.length + 1}/3)`
          : `CLSI Order: Draw ${TUBE_SHORT[nextTube].en} (${journey.drawSequence.length + 1}/3)`,
        active: true,
        from: { x: 246 + idx * 52, y: 248 },
        to: { x: 282, y: 148 },
        actionType: 'drag',
        label: TUBE_SHORT[nextTube].en.split(' ')[1],
        stepKey: `j-draw-${nextTube}`,
      };
    }
    if (!journey.tourniquetRemoved) {
      return {
        instruction: isAr ? 'أزل العاصبة بسحبها بعيداً عن الذراع' : 'Drag tourniquet off arm',
        active: true, from: { x: 112, y: 98 }, to: { x: 56, y: 248 },
        actionType: 'drag',
        label: isAr ? 'أزل' : 'Remove', stepKey: 'j-rm',
      };
    }
    if (!journey.gauzeApplied) {
      return {
        instruction: isAr ? 'اسحب الشاش المعقّم على موضع الوخز' : 'Apply sterile gauze onto puncture site',
        active: true, from: { x: 180, y: 248 }, to: { x: 214, y: 102 },
        actionType: 'drag',
        label: isAr ? 'شاش' : 'Gauze', stepKey: 'j-gauze',
      };
    }
    const unmixedTube = TUBE_ORDER.find((t) => journey.inversionCounts[t] < 3);
    if (unmixedTube) {
      const idx = TUBE_ORDER.indexOf(unmixedTube);
      return {
        instruction: isAr
          ? `اقلب ${TUBE_SHORT[unmixedTube].ar} بلطف للمزج دون رجّ (${journey.inversionCounts[unmixedTube]}/3)`
          : `Gently invert ${TUBE_SHORT[unmixedTube].en} to mix (${journey.inversionCounts[unmixedTube]}/3)`,
        active: true,
        from: { x: 248 + idx * 52, y: 244 },
        to: { x: 248 + idx * 52, y: 204 },
        actionType: 'swirl',
        label: isAr ? 'امزج' : 'Invert',
        stepKey: `j-mix-${unmixedTube}`,
      };
    }
    return {
      instruction: isAr
        ? 'اكتمل سحب CLSI! راجع توزيع الأنابيب وابدأ غرفة 1 (ELISA)'
        : 'CLSI draw complete! Verify tube labels & enter Room 1 (ELISA)',
      active: false, from: { x: 0, y: 0 }, to: { x: 0, y: 0 },
      actionType: 'tap',
      label: '', stepKey: 'j-done',
    };
  }, [journey, isAr]);

  /* ---------------------------------------------------------------------- */
  /* Unified Top Journey Breadcrumb Bar                                     */
  /* ---------------------------------------------------------------------- */

  const renderBreadcrumbBar = () => (
    <div className="shrink-0 bg-slate-900 text-white px-2 sm:px-3 py-1.5 flex items-center justify-between gap-2 z-30 border-b border-slate-700">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onExit}
          aria-label={isAr ? 'خروج' : 'Exit'}
          className="h-6 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          {isAr ? <ArrowRight className="w-3 h-3" /> : <ArrowLeft className="w-3 h-3" />}
        </button>
        <div className="hidden sm:block min-w-0">
          <div className="text-[10.5px] font-black text-white truncate">
            {caseData.patientName[lang]} · <span dir="ltr" className="text-sky-300 font-mono">{caseData.mrn}</span>
          </div>
        </div>
      </div>

      {/* Breadcrumb stage chips */}
      <nav className="flex items-center gap-1 overflow-x-auto min-w-0">
        {STAGES.map((st, idx) => {
          const active = journey.stage === st.id;
          const roomDone =
            (st.id === 'intake' && allThreeDrawn && journey.gauzeApplied) ||
            (st.id === 'elisa' && journey.elisaResult !== null) ||
            (st.id === 'pcr' && journey.pcrResult !== null) ||
            (st.id === 'karyotype' && journey.karyotypeResult !== null) ||
            (st.id === 'report' && journey.submitted);
          const roomPassed =
            (st.id === 'intake' && journey.clsiOrderOk && allThreeDrawn) ||
            (st.id === 'elisa' && Boolean(journey.elisaResult?.passed)) ||
            (st.id === 'pcr' && Boolean(journey.pcrResult?.passed)) ||
            (st.id === 'karyotype' && Boolean(journey.karyotypeResult?.passed)) ||
            (st.id === 'report' && evaluation.passed && journey.submitted);

          return (
            <React.Fragment key={st.id}>
              {idx > 0 && (
                <span className="text-slate-500 text-[9px] shrink-0">{isAr ? '←' : '→'}</span>
              )}
              <button
                type="button"
                data-testid={`journey-crumb-${st.id}`}
                onClick={() => setJourney((p) => ({ ...p, stage: st.id }))}
                className={`h-6 px-2 rounded-full text-[9.5px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : roomDone
                    ? roomPassed
                      ? 'bg-emerald-900/70 text-emerald-200 border-emerald-500/60'
                      : 'bg-amber-900/70 text-amber-200 border-amber-500/60'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {roomDone && (roomPassed ? '✓' : '!')}
                <span>{st.label[lang]}</span>
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      <div className="flex items-center gap-1 shrink-0">
        {journey.stage === 'intake' && (
          <LabModeToggle labMode={activeMode} onLabModeChange={handleModeChange} compact hideCalculatorButton />
        )}
        <button
          type="button"
          onClick={() => setCalcOpen((v) => !v)}
          aria-label="Calculator"
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
        >
          <Calculator className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => setLabPadOpen(true)}
          aria-label="Lab Pad"
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
        >
          <BookOpen className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
        >
          {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset"
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );

  /* ---------------------------------------------------------------------- */
  /* Render Active Connected Room (Stages 1, 2, 3)                          */
  /* ---------------------------------------------------------------------- */

  if (journey.stage === 'elisa') {
    return (
      <div className="h-[100dvh] flex flex-col overflow-hidden" dir={isAr ? 'rtl' : 'ltr'}>
        {renderBreadcrumbBar()}
        <div className="flex-1 min-h-0 relative overflow-auto">
          <ClinicalElisaDiagnosticsLab
            key={`j-elisa-${journey.caseId}-${journey.tubeAssignments.elisa}-${journey.clsiOrderOk}`}
            muted={muted}
            onToggleMute={onToggleMute}
            onExit={() => setJourney((p) => ({ ...p, stage: 'intake' }))}
            onCompleted={() => undefined}
            journeyMode
            fixedCaseId={journey.caseId}
            hideStandalonePhlebotomy
            injectedTubeState={getInjectedTubeForRoom(journey, 'elisa')}
            onJourneyRoomComplete={(summary) => {
              setJourney((p) => ({ ...p, elisaResult: summary }));
              labAudio.playSuccess();
            }}
          />
        </div>
        {journey.elisaResult && (
          <div className="shrink-0 bg-emerald-700 text-white px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold">
              {isAr
                ? `اكتملت غرفة ELISA (${journey.elisaResult.score}/100)`
                : `ELISA Room Complete (${journey.elisaResult.score}/100)`}
            </span>
            <button
              type="button"
              data-testid="journey-next-to-pcr"
              onClick={() => setJourney((p) => ({ ...p, stage: 'pcr' }))}
              className="h-7 px-3 rounded-full bg-white text-emerald-900 text-[11px] font-black cursor-pointer"
            >
              {isAr ? 'التالي: 2. PCR / Gel ←' : 'Next: 2. PCR / Gel →'}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (journey.stage === 'pcr') {
    return (
      <div className="h-[100dvh] flex flex-col overflow-hidden" dir={isAr ? 'rtl' : 'ltr'}>
        {renderBreadcrumbBar()}
        <div className="flex-1 min-h-0 relative overflow-auto">
          <ClinicalPcrGelLab
            key={`j-pcr-${journey.caseId}-${journey.tubeAssignments.pcr}-${journey.clsiOrderOk}`}
            muted={muted}
            onToggleMute={onToggleMute}
            onExit={() => setJourney((p) => ({ ...p, stage: 'elisa' }))}
            onCompleted={() => undefined}
            journeyMode
            fixedCaseId={journey.caseId}
            hideStandalonePhlebotomy
            injectedTubeState={getInjectedTubeForRoom(journey, 'pcr')}
            onJourneyRoomComplete={(summary) => {
              setJourney((p) => ({ ...p, pcrResult: summary }));
              labAudio.playSuccess();
            }}
          />
        </div>
        {journey.pcrResult && (
          <div className="shrink-0 bg-emerald-700 text-white px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold">
              {isAr
                ? `اكتملت غرفة PCR / Gel (${journey.pcrResult.score}/100)`
                : `PCR / Gel Room Complete (${journey.pcrResult.score}/100)`}
            </span>
            <button
              type="button"
              data-testid="journey-next-to-karyo"
              onClick={() => setJourney((p) => ({ ...p, stage: 'karyotype' }))}
              className="h-7 px-3 rounded-full bg-white text-emerald-900 text-[11px] font-black cursor-pointer"
            >
              {isAr ? 'التالي: 3. Karyotype ←' : 'Next: 3. Karyotype →'}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (journey.stage === 'karyotype') {
    return (
      <div className="h-[100dvh] flex flex-col overflow-hidden" dir={isAr ? 'rtl' : 'ltr'}>
        {renderBreadcrumbBar()}
        <div className="flex-1 min-h-0 relative overflow-auto">
          <ClinicalKaryotypingLab
            key={`j-karyo-${journey.caseId}-${journey.tubeAssignments.karyotype}-${journey.clsiOrderOk}`}
            muted={muted}
            onToggleMute={onToggleMute}
            onExit={() => setJourney((p) => ({ ...p, stage: 'pcr' }))}
            onCompleted={() => undefined}
            journeyMode
            fixedCaseId={journey.caseId}
            hideStandalonePhlebotomy
            injectedTubeState={getInjectedTubeForRoom(journey, 'karyotype')}
            onJourneyRoomComplete={(summary) => {
              setJourney((p) => ({ ...p, karyotypeResult: summary }));
              labAudio.playSuccess();
            }}
          />
        </div>
        {journey.karyotypeResult && (
          <div className="shrink-0 bg-emerald-700 text-white px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold">
              {isAr
                ? `اكتملت غرفة Karyotyping (${journey.karyotypeResult.score}/100)`
                : `Karyotyping Room Complete (${journey.karyotypeResult.score}/100)`}
            </span>
            <button
              type="button"
              data-testid="journey-next-to-report"
              onClick={() => setJourney((p) => ({ ...p, stage: 'report' }))}
              className="h-7 px-3 rounded-full bg-white text-emerald-900 text-[11px] font-black cursor-pointer"
            >
              {isAr ? 'التقرير النهائي الموحّد ←' : 'Unified Hospital Report →'}
            </button>
          </div>
        )}
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Stage 0 (CLSI 3-Tube Intake) & Stage 4 (Unified Report + Atlas)        */
  /* ---------------------------------------------------------------------- */

  const handleSubmitUnified = () => {
    const next = { ...journey, submitted: true };
    const evalRes = evaluateIntegratedJourney(next);
    setJourney(next);
    if (evalRes.passed) labAudio.playSuccess();
    else labAudio.playClick();
    onCompleted(evalRes.score, evalRes.passed);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="full-patient-journey-lab"
      className={
        journey.stage === 'report'
          ? 'min-h-[100dvh] flex flex-col bg-slate-100 text-slate-900'
          : 'h-[100dvh] flex flex-col overflow-hidden bg-slate-100 text-slate-900'
      }
    >
      {renderBreadcrumbBar()}

      {journey.stage === 'intake' && (
        <>
          <PinnedStepBanner
            mode={activeMode}
            instruction={renderChemBidi(cue.instruction, isAr)}
            onShowMe={activeMode === 'training' ? () => setGhostTrigger((c) => c + 1) : undefined}
            isAr={isAr}
            tone="sky"
            rightSlot={
              <div className="flex items-center gap-1.5">
                {activeMode === 'training' &&
                  TRAINING_CASE_IDS.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleCaseSwitch(cid)}
                      className={`h-6 px-2 rounded-full text-[9.5px] font-bold border cursor-pointer whitespace-nowrap ${
                        journey.caseId === cid
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-teal-800 border-teal-200'
                      }`}
                    >
                      {getMolecularCase(cid).patientName[lang]}
                    </button>
                  ))}
                {allThreeDrawn && (
                  <button
                    type="button"
                    data-testid="journey-enter-elisa-btn"
                    onClick={() => setJourney((p) => ({ ...p, stage: 'elisa' }))}
                    className="h-6 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'دخول 1. ELISA ←' : 'Enter 1. ELISA →'}
                  </button>
                )}
              </div>
            }
          />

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

          <main className="flex-1 min-h-0 flex items-center justify-center p-1.5 sm:p-3 overflow-hidden">
            <div className="w-full max-w-3xl h-full max-h-[620px] rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex items-center justify-center">
              <svg
                ref={svgRef}
                viewBox="0 0 400 370"
                direction="ltr"
                className="w-full h-full select-none touch-none"
                style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <rect x="0" y="0" width="400" height="370" fill="#F8FAFC" />

                {/* Patient Venipuncture Arm */}
                <PhlebotomyArmSVG
                  x={10}
                  y={6}
                  tourniquetApplied={journey.tourniquetApplied}
                  tourniquetRemoved={journey.tourniquetRemoved}
                  tourniquetSeconds={journey.tourniquetSeconds}
                  alcoholWiped={journey.alcoholWiped}
                  needleInserted={journey.needleInserted}
                  bloodFlash={journey.drawSequence.length > 0}
                  gauzeApplied={journey.gauzeApplied}
                  isAr={isAr}
                  highlightZone={
                    !journey.tourniquetApplied ? 'tourniquet' : !journey.alcoholWiped ? 'vein' : null
                  }
                />

                {/* Draw Hub indicator showing live CLSI sequence */}
                <g transform="translate(284, 152)">
                  <rect
                    x="-50"
                    y="-22"
                    width="100"
                    height="44"
                    rx="10"
                    fill={journey.clsiOrderOk ? '#F0FDF4' : '#FEF2F2'}
                    stroke={journey.clsiOrderOk ? '#10B981' : '#DC2626'}
                    strokeWidth="1.4"
                    strokeDasharray="4 2"
                  />
                  <text x="0" y="-6" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#0F172A">
                    {isAr ? `ترتيب CLSI (${journey.drawSequence.length}/3)` : `CLSI Draw (${journey.drawSequence.length}/3)`}
                  </text>
                  {TUBE_ORDER.map((_, idx) => {
                    const drawn = journey.drawSequence[idx];
                    return (
                      <circle
                        key={idx}
                        cx={-22 + idx * 22}
                        cy="10"
                        r="7"
                        fill={drawn ? TUBE_SHORT[drawn].color : '#E2E8F0'}
                        stroke="#334155"
                        strokeWidth="1.1"
                      />
                    );
                  })}
                </g>

                {/* Tool tray: Authentic SVG Phlebotomy Tools + 3-Tube Vacutainer Rack (dashed slot when airborne!) */}
                <rect x="12" y="204" width="376" height="80" rx="12" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.2" />

                {!journey.tourniquetApplied &&
                  (drag?.kind === 'tourniquet' ? (
                    <EmptyDashedSlotSVG x={52} y={244} w={50} h={28} rx={8} isAr={isAr} />
                  ) : (
                    <TourniquetBandSVG
                      x={52}
                      y={244}
                      scale={0.84}
                      isAr={isAr}
                      onPointerDown={(e) => startDrag(e, 'tourniquet')}
                      testId="journey-tool-tourniquet"
                    />
                  ))}
                {journey.tourniquetApplied && !journey.tourniquetRemoved && (
                  <g
                    transform="translate(112, 98)"
                    style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
                    onPointerDown={(e) => startDrag(e, 'tourniquet-remove')}
                  >
                    <rect x="-20" y="-44" width="40" height="88" fill="transparent" />
                  </g>
                )}

                {drag?.kind === 'alcohol' ? (
                  <EmptyDashedSlotSVG x={116} y={244} w={38} h={30} rx={6} isAr={isAr} />
                ) : (
                  <AlcoholSwabSVG
                    x={116}
                    y={244}
                    scale={0.9}
                    opacity={journey.alcoholWiped ? 0.4 : 1}
                    isAr={isAr}
                    onPointerDown={(e) => startDrag(e, 'alcohol')}
                    testId="journey-tool-alcohol"
                  />
                )}

                {!journey.needleInserted ? (
                  drag?.kind === 'needle' ? (
                    <EmptyDashedSlotSVG x={180} y={244} w={52} h={26} rx={7} isAr={isAr} />
                  ) : (
                    <ButterflyNeedleSVG
                      x={180}
                      y={244}
                      scale={0.86}
                      isAr={isAr}
                      onPointerDown={(e) => startDrag(e, 'needle')}
                      testId="journey-tool-needle"
                    />
                  )
                ) : drag?.kind === 'gauze' ? (
                  <EmptyDashedSlotSVG x={180} y={244} w={36} h={30} rx={6} isAr={isAr} />
                ) : (
                  <SterileGauzeSVG
                    x={180}
                    y={244}
                    scale={0.9}
                    opacity={journey.gauzeApplied ? 0.45 : 1}
                    isAr={isAr}
                    onPointerDown={(e) => startDrag(e, 'gauze')}
                    testId="journey-tool-gauze"
                  />
                )}

                {/* 3 Vacutainer Tubes (dashed slot while airborne!) */}
                {TUBE_ORDER.map((tube, idx) => {
                  const drawn = journey.drawSequence.includes(tube);
                  const tx = 248 + idx * 52;
                  const vacType = TUBE_TO_VAC[tube];
                  const tubeDragKind = (!drawn ? `draw-${tube}` : `mix-${tube}`) as IntakeDragKind;
                  if (drag?.kind === tubeDragKind) {
                    return <EmptyDashedSlotSVG key={tube} x={tx} y={256} w={26} h={52} rx={7} isAr={isAr} />;
                  }
                  return (
                    <g
                      key={tube}
                      data-testid={`journey-tube-${tube}`}
                      style={getPhysicalDragStyle(false, 'grab')}
                      onPointerDown={(e) => startDrag(e, tubeDragKind)}
                    >
                      <VacutainerTubeSVG
                        type={vacType}
                        x={tx}
                        y={216}
                        scale={0.62}
                        fillPct={journey.drawnFillPct[tube]}
                        hemolyzed={journey.hemolyzedByTube[tube]}
                        label={VACUTAINER_TUBES[vacType].capLabel}
                      />
                    </g>
                  );
                })}

                {/* Room Tube Label Assignment Bay (swap tubes between rooms via drag!) */}
                <rect x="12" y="294" width="376" height="64" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                <text x="200" y="308" textAnchor="middle" fontSize="7.6" fontWeight="800" fill="#475569">
                  {isAr
                    ? 'تعيين الأنابيب للغرف الثلاث (اسحب شارة أنبوب فوق أي غرفة للتبديل)'
                    : 'Tube-to-Room Assignment (drag a tube badge below to reassign)'}
                </text>

                {(['elisa', 'pcr', 'karyotype'] as const).map((room, rIdx) => {
                  const bx = 24 + rIdx * 124;
                  const assigned = journey.tubeAssignments[room];
                  const ok = assigned === ROOM_REQUIRED_TUBE[room];
                  const isAirborne = drag?.kind === `assign-${assigned}`;
                  return (
                    <g
                      key={room}
                      transform={`translate(${bx}, 316)`}
                      style={{ cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
                      onPointerDown={(e) => startDrag(e, `assign-${assigned}` as IntakeDragKind)}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="112"
                        height="34"
                        rx="8"
                        fill={activeMode === 'training' && !ok ? '#FEF2F2' : '#F8FAFC'}
                        stroke={activeMode === 'training' && !ok ? '#DC2626' : '#CBD5E1'}
                        strokeWidth="1.2"
                      />
                      <circle
                        cx="15"
                        cy="17"
                        r="7"
                        fill={isAirborne ? '#F1F5F9' : TUBE_SHORT[assigned].color}
                        stroke={isAirborne ? '#64748B' : '#0F172A'}
                        strokeDasharray={isAirborne ? '3 2' : undefined}
                        strokeWidth="1"
                      />
                      <text x="28" y="14" fontSize="8" fontWeight="900" fill="#0F172A" fontFamily="ui-monospace, monospace">
                        {room === 'elisa' ? '1. ELISA' : room === 'pcr' ? '2. PCR/Gel' : '3. Karyo'}
                      </text>
                      <text x="28" y="25" fontSize="6.9" fontWeight="700" fill="#64748B">
                        {TUBE_SHORT[assigned][lang]}
                      </text>
                    </g>
                  );
                })}

                {/* TOP SVG LAYER: Actual physical dragged object (ZERO generic circle proxy!) */}
                {drag && drag.kind !== 'tourniquet-remove' && (
                  <g pointerEvents="none">
                    {drag.kind === 'tourniquet' && (
                      <TourniquetBandSVG
                        x={drag.x}
                        y={drag.y}
                        scale={0.92}
                        dragging
                        showLabel={false}
                        tiltDeg={drag.y < 185 && drag.x > 40 && drag.x < 240 ? -10 : 0}
                        isAr={isAr}
                      />
                    )}
                    {drag.kind === 'alcohol' && (
                      <AlcoholSwabSVG
                        x={drag.x}
                        y={drag.y}
                        scale={0.96}
                        dragging
                        showLabel={false}
                        tiltDeg={drag.y < 185 && drag.x > 140 && drag.x < 280 ? -14 : 0}
                        isAr={isAr}
                      />
                    )}
                    {drag.kind === 'needle' && (
                      <ButterflyNeedleSVG
                        x={drag.x}
                        y={drag.y}
                        scale={0.92}
                        dragging
                        showLabel={false}
                        tiltDeg={drag.x > 160 && drag.x < 280 && drag.y < 185 ? -18 : 0}
                        isAr={isAr}
                      />
                    )}
                    {drag.kind === 'gauze' && (
                      <SterileGauzeSVG
                        x={drag.x}
                        y={drag.y}
                        scale={0.95}
                        dragging
                        showLabel={false}
                        tiltDeg={drag.x > 160 && drag.x < 280 && drag.y < 185 ? 8 : 0}
                        isAr={isAr}
                      />
                    )}
                    {(drag.kind.startsWith('draw-') || drag.kind.startsWith('mix-')) &&
                      (() => {
                        const tube = drag.kind.replace(/^(draw|mix)-/, '') as JourneyTubeType;
                        const vacType = TUBE_TO_VAC[tube];
                        return (
                          <g style={getPhysicalDragStyle(true)}>
                            <VacutainerTubeSVG
                              type={vacType}
                              x={drag.x}
                              y={drag.y - 34}
                              scale={0.68}
                              fillPct={journey.drawnFillPct[tube]}
                              hemolyzed={journey.hemolyzedByTube[tube]}
                              label={VACUTAINER_TUBES[vacType].capLabel}
                              rotationDeg={drag.kind.startsWith('draw-') && drag.x > 195 && drag.y < 225 ? -14 : 0}
                            />
                          </g>
                        );
                      })()}
                    {drag.kind.startsWith('assign-') &&
                      (() => {
                        const tube = drag.kind.replace('assign-', '') as JourneyTubeType;
                        const vacType = TUBE_TO_VAC[tube];
                        return (
                          <g transform={`translate(${drag.x.toFixed(1)}, ${(drag.y - 20).toFixed(1)}) scale(1.06)`} style={getPhysicalDragStyle(true)}>
                            <rect x="-44" y="-14" width="88" height="28" rx="9" fill="#FFFFFF" stroke={TUBE_SHORT[tube].color} strokeWidth="2" />
                            <circle cx="-28" cy="0" r="7" fill={TUBE_SHORT[tube].color} stroke="#0F172A" strokeWidth="1" />
                            <text x="6" y="3.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#0F172A" fontFamily="ui-monospace, monospace" direction="ltr">
                              {VACUTAINER_TUBES[vacType].capLabel}
                            </text>
                          </g>
                        );
                      })()}
                  </g>
                )}

                <GhostDragCue
                  active={activeMode === 'training' && cue.active && !drag}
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
        </>
      )}

      {/* ---------------- Stage 4: Unified Hospital Report + Combined Reality Bridge ---------------- */}
      {journey.stage === 'report' && (
        <main className="flex-1 max-w-5xl w-full mx-auto p-3 sm:p-5 space-y-4 pb-14">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-teal-600" />
                <div>
                  <h2 className="text-sm sm:text-base font-black text-slate-900">
                    {isAr ? 'التقرير التشخيصي الموحّد للمستشفى' : 'Unified Hospital Diagnostic Report'}
                  </h2>
                  <p className="text-[11px] font-bold text-slate-500">
                    {caseData.patientName[lang]} · <span dir="ltr" className="font-mono">{caseData.mrn}</span> · {caseData.patientAge[lang]}
                  </p>
                </div>
              </div>
              <span
                className={`text-[10.5px] font-extrabold px-2.5 py-1 rounded-full border ${
                  journey.clsiOrderOk && !evaluation.hasDefect
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                {journey.clsiOrderOk
                  ? isAr ? 'ترتيب CLSI سليم ✓' : 'CLSI Order OK ✓'
                  : isAr ? 'مخالفة ترتيب CLSI!' : 'CLSI Order Violation!'}
              </span>
            </div>

            {/* 3-Modality Side-by-Side Chart */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* ELISA Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 font-mono" dir="ltr">1. ELISA ({caseData.elisa.targetCode})</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${journey.elisaResult?.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {journey.elisaResult ? `${journey.elisaResult.score}/100` : isAr ? 'معلّق' : 'Pending'}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-600 font-semibold">
                  {isAr ? 'الأنبوب:' : 'Tube:'} {TUBE_SHORT[journey.tubeAssignments.elisa][lang]}
                </div>
                <div className="text-[11px] font-mono text-slate-800" dir="ltr">
                  OD₄₅₀: {journey.elisaResult ? journey.elisaResult.odPtMean.toFixed(2) : '—'} · S/CO: {journey.elisaResult ? journey.elisaResult.scoRatio.toFixed(2) : '—'}
                </div>
              </div>

              {/* PCR/Gel Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 font-mono" dir="ltr">2. PCR ({caseData.pcr.targetCode})</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${journey.pcrResult?.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {journey.pcrResult ? `${journey.pcrResult.score}/100` : isAr ? 'معلّق' : 'Pending'}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-600 font-semibold">
                  {isAr ? 'الأنبوب:' : 'Tube:'} {TUBE_SHORT[journey.tubeAssignments.pcr][lang]}
                </div>
                <div className="text-[11px] font-mono text-slate-800" dir="ltr">
                  A₂₆₀/A₂₈₀: {journey.pcrResult ? journey.pcrResult.purityRatio.toFixed(2) : '—'} · bp: {journey.pcrResult ? journey.pcrResult.patientBandsBp.join(', ') : '—'}
                </div>
              </div>

              {/* Karyotyping Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 font-mono" dir="ltr">3. Karyotype</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${journey.karyotypeResult?.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {journey.karyotypeResult ? `${journey.karyotypeResult.score}/100` : isAr ? 'معلّق' : 'Pending'}
                  </span>
                </div>
                <div className="text-[10.5px] text-slate-600 font-semibold">
                  {isAr ? 'الأنبوب:' : 'Tube:'} {TUBE_SHORT[journey.tubeAssignments.karyotype][lang]}
                </div>
                <div className="text-[11px] font-mono text-slate-800" dir="ltr">
                  MI: {journey.karyotypeResult ? `${journey.karyotypeResult.mitoticIndexPct.toFixed(1)}%` : '—'} · ISCN: {journey.karyotypeResult?.iscn ?? '—'}
                </div>
              </div>
            </div>
          </section>

          {/* Final Integrated Clinical Decision */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
            <h3 className="text-xs sm:text-sm font-black text-slate-900">
              {isAr
                ? 'القرار السريري النهائي الموحّد (مقبولية العينة + التشخيص + الخطة الطبية)'
                : 'Final Integrated Clinical Decision (Acceptability + Diagnosis + Action Plan)'}
            </h3>
            <div className="space-y-2">
              {INTEGRATED_DECISION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`journey-decision-${opt.id}`}
                  onClick={() => setJourney((p) => ({ ...p, selectedIntegratedDecision: opt.id }))}
                  className={`w-full p-3 rounded-xl border text-start cursor-pointer transition-colors ${
                    journey.selectedIntegratedDecision === opt.id
                      ? 'bg-teal-50 border-teal-600 text-teal-950'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-extrabold">{renderChemBidi(opt.label[lang], isAr)}</div>
                  <div className="text-[10.5px] text-slate-600">{renderChemBidi(opt.description[lang], isAr)}</div>
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="journey-submit-btn"
              onClick={handleSubmitUnified}
              className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-black cursor-pointer"
            >
              {isAr ? 'اعتماد التقرير الموحّد النهائي' : 'Submit Unified Hospital Report'}
            </button>
          </section>

          {/* Unified Autopsy */}
          {journey.submitted && (
            <section
              data-testid="journey-autopsy"
              className={`rounded-2xl border p-4 space-y-2.5 ${
                evaluation.passed ? 'bg-emerald-50 border-emerald-300' : 'bg-amber-50 border-amber-300'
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
                      ? isAr ? 'رحلة تشخيصية متكاملة ناجحة!' : 'Integrated Diagnostic Journey Passed!'
                      : isAr ? 'مراجعة مطلوبة في التقرير الموحّد' : 'Review Required in Unified Report'}
                  </h3>
                </div>
                <span className="text-lg font-black font-mono" dir="ltr">
                  {evaluation.score}/100
                </span>
              </div>

              {evaluation.findings.map((f, idx) => (
                <div key={idx} className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    {renderChemBidi(f.title[lang], isAr)}
                  </div>
                  <p className="text-[11px] text-slate-700">{renderChemBidi(f.detail[lang], isAr)}</p>
                </div>
              ))}
            </section>
          )}

          {/* Combined Reality Bridge across all 3 tracks (Exam-locked until submit!) */}
          <div className="space-y-3">
            <ElisaRealityBridgeCard lang={lang} mode={activeMode} submitted={journey.submitted} />
            <PcrRealityBridgeCard lang={lang} mode={activeMode} submitted={journey.submitted} />
            <KaryotypeRealityBridgeCard lang={lang} mode={activeMode} submitted={journey.submitted} />
          </div>
        </main>
      )}

      <LabCalculatorDrawer open={calcOpen} onClose={() => setCalcOpen(false)} />

      {labPadOpen && (
        <UnifiedLabPadModal
          labId="full-patient-diagnostic-journey"
          open={labPadOpen}
          onClose={() => setLabPadOpen(false)}
          mode={toLabRunMode(activeMode)}
        />
      )}
    </div>
  );
};

export const FullPatientJourneyLab: React.FC<FullPatientJourneyLabProps> = (props) => {
  const diagCtx = useLabDiagnosticsOptional();
  const initialMode: LabMode = diagCtx?.labMode ?? 'training';
  const startCase = initialMode === 'exam' ? selectExamCaseId() : TRAINING_CASE_IDS[0];
  const initialState = useMemo(
    () => createInitialJourneyState(initialMode, startCase),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <PatientJourneyProvider initialState={initialState}>
      <FullPatientJourneyInner {...props} />
    </PatientJourneyProvider>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  RotateCcw,
  SlidersHorizontal,
  Wind,
} from 'lucide-react';
import {
  DISSOLUTION_BUFFER_TARGET_PH,
  DISSOLUTION_KH2PO4_NATIVE_PH,
  DISSOLUTION_PREP_FLASK_VOLUME_ML,
  DISSOLUTION_SALT_TARGET_G,
  DISSOLUTION_TARGET_TEMP_C,
  DISSOLUTION_TARGET_VOLUME_ML,
  DissolutionAcidChoice,
  DissolutionApparatusId,
  DissolutionBenchMode,
  DissolutionDosageFormId,
  DissolutionFormulationTypeId,
  DissolutionState,
  getFormulationProfile,
  isBathTempInSpec,
  isBufferPhInSpec,
  isCapsuleFloatingInPaddle,
  isMediaVolumeInSpec,
} from '../../engine/dissolutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ChemText } from '../common/ChemText';
import { DissolutionBathSvg } from './DissolutionBathSvg';
import {
  DissolutionPhCurveMini,
  DissolutionPrepBeakerSvg,
} from './DissolutionPrepBeakerSvg';
import { DissolutionWeighStep } from './DissolutionWeighStep';

export type MediaPrepStepId = 'salt' | 'water' | 'ph' | 'degas' | 'temp';

const PHARMA_STEP_ORDER: MediaPrepStepId[] = [
  'salt',
  'water',
  'ph',
  'degas',
  'temp',
];

interface DissolutionMediaSceneProps {
  state: DissolutionState;
  isExamMode?: boolean;
  degassingActive: boolean;
  onConfigure: (
    patch: Partial<{
      apparatus: DissolutionApparatusId;
      dosageForm: DissolutionDosageFormId;
      formulationType: DissolutionFormulationTypeId;
    }>
  ) => void;
  onSetBenchMode: (mode: DissolutionBenchMode) => void;
  onPourStep: (dtSec: number) => void;
  onPlaceBoat: () => void;
  onTare: () => void;
  onOpenJarCap: () => void;
  onScoopSalt: (amountG?: number) => void;
  onPourSaltGrain: (dropG: number) => void;
  onReturnSaltToJar: (removeG?: number) => void;
  onTransferBoatToBeaker: () => void;
  onPourPrepWaterStep: (dtSec: number) => void;
  onDropStirBar: () => void;
  onSetStirRpm: (rpm: number) => void;
  onAdvanceDissolution: (dtSec: number) => void;
  onTogglePhProbe: (inBeaker: boolean) => void;
  onAddBaseDrop: (drops?: number) => void;
  onSelectAcid: (acid: DissolutionAcidChoice) => void;
  onAddRescueAcidDrop: (acid: DissolutionAcidChoice, drops?: number) => void;
  onTransferToVesselStep: (dtSec: number) => void;
  onDismissVapor: () => void;
  onResetBufferPrep: () => void;
  onStartDegas: () => void;
  onAdjustTemp: (deltaC: number) => void;
  onProceedToPaddle: () => void;
}

type BenchDragKind = 'stirbar' | 'probe' | 'base_dropper' | 'acid_dropper' | 'degas_flask';

interface BenchDragState {
  kind: BenchDragKind;
  x: number;
  y: number;
  overTarget: boolean;
}

/**
 * Formats Arabic formulation strings with strict LTR isolation around units (e.g. 500 mg, 65 mg).
 */
function isolateUnitsForBidi(text: string): string {
  return text.replace(
    /(\d+(?:\.\d+)?\s*(?:mg|g|mL|µm|°C|RPM|M|N))/g,
    '\u2066$1\u2069'
  );
}

export function DissolutionMediaScene({
  state,
  isExamMode = false,
  degassingActive,
  onConfigure,
  onSetBenchMode,
  onPourStep,
  onPlaceBoat,
  onTare,
  onOpenJarCap,
  onScoopSalt,
  onPourSaltGrain,
  onReturnSaltToJar,
  onTransferBoatToBeaker,
  onPourPrepWaterStep,
  onDropStirBar,
  onSetStirRpm,
  onAdvanceDissolution,
  onTogglePhProbe,
  onAddBaseDrop,
  onSelectAcid,
  onAddRescueAcidDrop,
  onTransferToVesselStep,
  onDismissVapor,
  onResetBufferPrep,
  onStartDegas,
  onAdjustTemp,
  onProceedToPaddle,
}: DissolutionMediaSceneProps) {
  const { lang, t } = useI18n();
  const isAr = lang === 'ar';
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  // Mobile config drawer starts collapsed by default and auto-collapses when picking apparatus or starting prep
  const [configOpen, setConfigOpen] = useState(false);
  const [activeStep, setActiveStep] = useState<MediaPrepStepId>('salt');
  const [pouringWater, setPouringWater] = useState(false);
  const [pouringTransfer, setPouringTransfer] = useState(false);
  const [dropRipple, setDropRipple] = useState<'base' | 'acid' | null>(null);
  const [phJitter, setPhJitter] = useState(0);
  const [showTrainingAcidWarning, setShowTrainingAcidWarning] = useState(false);
  const [benchDrag, setBenchDrag] = useState<BenchDragState | null>(null);
  const [degasSwitchOn, setDegasSwitchOn] = useState(false);

  const beakerDropRef = useRef<HTMLDivElement>(null);
  const degasBayRef = useRef<HTMLDivElement>(null);
  const pourWaterTimerRef = useRef<number | null>(null);
  const pourTransferTimerRef = useRef<number | null>(null);
  const rippleTimerRef = useRef<number | null>(null);
  const chimePlayedRef = useRef(false);
  const activePtrRef = useRef<{
    pointerId: number;
    kind: BenchDragKind;
    el: HTMLElement | null;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const isPharma = state.benchMode === 'pharmacopeial';
  const formulation = getFormulationProfile(state.dosageForm, state.formulationType);
  const floatingCapsule = isCapsuleFloatingInPaddle(state);

  const dissolutionPct = state.dissolutionPct ?? 0;
  const stirBarInBeaker = Boolean(state.stirBarInBeaker);
  const stirRpm = state.stirRpm ?? 0;
  const phProbeInBeaker = Boolean(state.phProbeInBeaker);
  const baseDrops = state.baseDropsAdded ?? 0;
  const rescueAcidDrops = state.titrantAcidDropsAdded ?? 0;
  const volumeInSpec = isMediaVolumeInSpec(state.mediaVolumeMl);
  const tempInSpec = isBathTempInSpec(state.bathTempC);
  const phInSpec = isBufferPhInSpec(state.bufferPh);
  const saltDone = state.saltAddedToVessel;
  const waterDone = state.solventVolumeMl >= 900 && dissolutionPct >= 95;
  const phDone = phInSpec && phProbeInBeaker && dissolutionPct >= 90;
  const degasDone = state.degassed;
  const transferDone = volumeInSpec && tempInSpec;
  const dissolvedGasPct = Math.max(8, Math.round(100 - state.degasProgress * 0.92));

  // Auto-advance from Step 1 -> Step 2 once salt is poured into beaker
  useEffect(() => {
    if (isPharma && activeStep === 'salt' && state.saltAddedToVessel) {
      setActiveStep('water');
    }
  }, [isPharma, activeStep, state.saltAddedToVessel]);

  // Real-time swirling crystal dissolution loop (Step 2 & background if stirring)
  useEffect(() => {
    if (!isPharma) return;
    if (!stirBarInBeaker || stirRpm < 120 || state.solventVolumeMl < 250 || dissolutionPct >= 100) {
      return;
    }
    const id = window.setInterval(() => {
      onAdvanceDissolution(0.12);
    }, 120);
    return () => window.clearInterval(id);
  }, [isPharma, stirBarInBeaker, stirRpm, state.solventVolumeMl, dissolutionPct, onAdvanceDissolution]);

  // Unstable fluctuating pH readout if electrode inserted before KH₂PO₄ fully dissolves (<90%)
  useEffect(() => {
    if (!phProbeInBeaker || dissolutionPct >= 90) {
      setPhJitter(0);
      return;
    }
    const id = window.setInterval(() => {
      setPhJitter((Math.random() - 0.5) * 0.44);
    }, 260);
    return () => window.clearInterval(id);
  }, [phProbeInBeaker, dissolutionPct]);

  // Chime once when pH settles inside 5.80 ± 0.05 target band
  useEffect(() => {
    if (phProbeInBeaker && phInSpec && dissolutionPct >= 90) {
      if (!chimePlayedRef.current) {
        chimePlayedRef.current = true;
        labAudio.playThermalBeep();
      }
    } else if (!phInSpec) {
      chimePlayedRef.current = false;
    }
  }, [phProbeInBeaker, phInSpec, dissolutionPct]);

  // Sync physical degasser switch with completion
  useEffect(() => {
    if (state.degassed) setDegasSwitchOn(false);
  }, [state.degassed]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (pourWaterTimerRef.current !== null) window.clearInterval(pourWaterTimerRef.current);
      if (pourTransferTimerRef.current !== null) window.clearInterval(pourTransferTimerRef.current);
      if (rippleTimerRef.current !== null) window.clearTimeout(rippleTimerRef.current);
      labAudio.stopPourLoop();
    };
  }, []);

  const displayedPh =
    phProbeInBeaker
      ? Number((state.bufferPh + (dissolutionPct < 90 ? phJitter : 0)).toFixed(2))
      : state.saltAddedToVessel && (baseDrops === 0 && rescueAcidDrops === 0)
        ? DISSOLUTION_KH2PO4_NATIVE_PH
        : state.bufferPh;

  const stopWaterPour = () => {
    if (pourWaterTimerRef.current !== null) {
      window.clearInterval(pourWaterTimerRef.current);
      pourWaterTimerRef.current = null;
    }
    setPouringWater(false);
    labAudio.stopPourLoop();
  };

  const startWaterPour = () => {
    if (pourWaterTimerRef.current !== null) return;
    if (stateRef.current.acidInVesselFirst && !isExamMode) {
      setShowTrainingAcidWarning(true);
    }
    setConfigOpen(false);
    setPouringWater(true);
    labAudio.startPourLoop();
    if (isPharma) {
      onPourPrepWaterStep(0.08);
    } else {
      onPourStep(0.08);
    }
    pourWaterTimerRef.current = window.setInterval(() => {
      if (isPharma) {
        if (stateRef.current.solventVolumeMl >= DISSOLUTION_PREP_FLASK_VOLUME_ML) {
          stopWaterPour();
          return;
        }
        onPourPrepWaterStep(0.06);
      } else {
        if (stateRef.current.mediaVolumeMl >= DISSOLUTION_TARGET_VOLUME_ML) {
          stopWaterPour();
          return;
        }
        onPourStep(0.06);
      }
    }, 60);
  };

  const stopTransferPour = () => {
    if (pourTransferTimerRef.current !== null) {
      window.clearInterval(pourTransferTimerRef.current);
      pourTransferTimerRef.current = null;
    }
    setPouringTransfer(false);
    labAudio.stopPourLoop();
  };

  const startTransferPour = () => {
    if (pourTransferTimerRef.current !== null) return;
    if (stateRef.current.mediaVolumeMl >= DISSOLUTION_TARGET_VOLUME_ML) return;
    setPouringTransfer(true);
    labAudio.startPourLoop();
    onTransferToVesselStep(0.08);
    pourTransferTimerRef.current = window.setInterval(() => {
      if (stateRef.current.mediaVolumeMl >= DISSOLUTION_TARGET_VOLUME_ML) {
        stopTransferPour();
        labAudio.playThermalBeep();
        return;
      }
      onTransferToVesselStep(0.06);
    }, 60);
  };

  const fireDropRipple = (kind: 'base' | 'acid') => {
    setDropRipple(kind);
    if (rippleTimerRef.current !== null) window.clearTimeout(rippleTimerRef.current);
    rippleTimerRef.current = window.setTimeout(() => setDropRipple(null), 420);
  };

  const hitEl = (el: HTMLElement | null, x: number, y: number, pad = 26) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  };

  const executeBenchToolAction = (kind: BenchDragKind) => {
    if (kind === 'stirbar') {
      labAudio.playClick();
      onDropStirBar();
    } else if (kind === 'probe') {
      labAudio.playClick();
      onTogglePhProbe(!phProbeInBeaker);
    } else if (kind === 'base_dropper') {
      labAudio.playLiquidDrop();
      fireDropRipple('base');
      onAddBaseDrop(1);
    } else if (kind === 'acid_dropper') {
      labAudio.playLiquidDrop();
      fireDropRipple('acid');
      onAddRescueAcidDrop(state.acidChoice, 1);
    } else if (kind === 'degas_flask') {
      if (!degassingActive && !state.degassed) {
        labAudio.playClick();
        setDegasSwitchOn(true);
        onStartDegas();
      }
    }
  };

  const handleBenchPointerDown = (
    kind: BenchDragKind,
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (activePtrRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    safeSetPointerCapture(el, e.pointerId);
    activePtrRef.current = {
      pointerId: e.pointerId,
      kind,
      el,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    const targetEl = kind === 'degas_flask' ? degasBayRef.current : beakerDropRef.current;
    setBenchDrag({
      kind,
      x: e.clientX,
      y: e.clientY,
      overTarget: hitEl(targetEl, e.clientX, e.clientY),
    });
  };

  const handleBenchPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const ptr = activePtrRef.current;
    if (!ptr || ptr.pointerId !== e.pointerId) return;
    if (Math.hypot(e.clientX - ptr.startX, e.clientY - ptr.startY) > 10) {
      ptr.moved = true;
    }
    const targetEl = ptr.kind === 'degas_flask' ? degasBayRef.current : beakerDropRef.current;
    setBenchDrag({
      kind: ptr.kind,
      x: e.clientX,
      y: e.clientY,
      overTarget: hitEl(targetEl, e.clientX, e.clientY),
    });
  };

  const handleBenchPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const ptr = activePtrRef.current;
    if (!ptr || ptr.pointerId !== e.pointerId) return;
    activePtrRef.current = null;
    if (ptr.el) safeReleasePointerCapture(ptr.el, e.pointerId);
    const targetEl = ptr.kind === 'degas_flask' ? degasBayRef.current : beakerDropRef.current;
    const over = hitEl(targetEl, e.clientX, e.clientY);
    if (over || !ptr.moved) {
      executeBenchToolAction(ptr.kind);
    }
    setBenchDrag(null);
  };

  const handleBenchPointerCancel = (e: React.PointerEvent<HTMLElement>) => {
    const ptr = activePtrRef.current;
    if (ptr && ptr.el) safeReleasePointerCapture(ptr.el, e.pointerId);
    activePtrRef.current = null;
    setBenchDrag(null);
  };

  const handleConfigPick = (
    patch: Partial<{
      apparatus: DissolutionApparatusId;
      dosageForm: DissolutionDosageFormId;
      formulationType: DissolutionFormulationTypeId;
    }>
  ) => {
    labAudio.playClick();
    onConfigure(patch);
    // Auto-collapse drawer after selecting apparatus so SVG bench gets full viewport height
    if (patch.apparatus) {
      setConfigOpen(false);
    }
  };

  const stepMeta: Array<{
    id: MediaPrepStepId;
    labelAr: string;
    labelEn: string;
    isLtrLabel?: boolean;
    done: boolean;
  }> = [
    { id: 'salt', labelAr: '1. وزن', labelEn: '1. Weigh', done: saltDone },
    { id: 'water', labelAr: '2. ماء وذوبان', labelEn: '2. Dissolve', done: waterDone },
    { id: 'ph', labelAr: '3. pH', labelEn: '3. pH', isLtrLabel: true, done: phDone },
    { id: 'degas', labelAr: '4. تفريغ', labelEn: '4. Degas', done: degasDone },
    { id: 'temp', labelAr: '5. نقل وحرارة', labelEn: '5. Transfer', done: transferDone },
  ];

  const configSummary = `${
    state.apparatus === 'basket'
      ? isAr
        ? 'سلة'
        : 'Basket'
      : isAr
        ? 'مجداف'
        : 'Paddle'
  } · ${
    state.dosageForm === 'capsule'
      ? isAr
        ? 'كبسولة'
        : 'Capsule'
      : isAr
        ? 'مضغوطة'
        : 'Tablet'
  } · ${
    state.formulationType === 'multi_api'
      ? isAr
        ? 'مادتان'
        : 'Multi-API'
      : isAr
        ? 'مادة واحدة'
        : 'Single API'
  }`;

  const renderPrepBeakerStage = (showPhTools: boolean) => (
    <div
      ref={beakerDropRef}
      data-testid="diss-beaker-drop-zone"
      className={`w-full h-full flex flex-col items-center justify-center rounded-2xl border transition-all p-1.5 ${
        benchDrag &&
        benchDrag.kind !== 'degas_flask' &&
        benchDrag.overTarget
          ? 'bg-sky-50/90 border-sky-400 ring-4 ring-sky-200/70'
          : 'bg-white/90 border-slate-200'
      }`}
    >
      <DissolutionPrepBeakerSvg
        waterMl={state.solventVolumeMl}
        saltAdded={state.saltAddedToVessel}
        dissolutionPct={dissolutionPct}
        stirBarInBeaker={stirBarInBeaker}
        stirRpm={stirRpm}
        pouringWater={pouringWater}
        phProbeInBeaker={showPhTools ? phProbeInBeaker : false}
        dropRippleKind={dropRipple}
        phValue={displayedPh}
        phInSpec={!isExamMode && phInSpec && dissolutionPct >= 90}
      />
      <div className="w-full flex items-center justify-between gap-2 px-1.5 pt-0.5 text-[10px] font-bold">
        <span dir="ltr" className="font-lab-mono text-sky-700 [unicode-bidi:isolate]">
          {Math.round(state.solventVolumeMl)} / {DISSOLUTION_PREP_FLASK_VOLUME_ML} mL
        </span>
        <span
          className={`font-extrabold ${
            dissolutionPct >= 95 ? 'text-emerald-600' : 'text-slate-600'
          }`}
        >
          {isAr ? `الذوبان: ` : 'Clarity: '}
          <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
            {Math.round(dissolutionPct)}%
          </span>
        </span>
      </div>
    </div>
  );

  const renderWaterDissolveControls = () => (
    <div className="flex flex-col gap-2">
      {/* Hold-to-Pour UPW */}
      <button
        type="button"
        data-testid="diss-pour-btn"
        onPointerDown={(e) => {
          safeSetPointerCapture(e.currentTarget, e.pointerId);
          startWaterPour();
        }}
        onPointerUp={(e) => {
          safeReleasePointerCapture(e.currentTarget, e.pointerId);
          stopWaterPour();
        }}
        onPointerCancel={(e) => {
          safeReleasePointerCapture(e.currentTarget, e.pointerId);
          stopWaterPour();
        }}
        onLostPointerCapture={stopWaterPour}
        className={`w-full rounded-xl border-2 px-3 py-2 flex items-center justify-between gap-2 text-xs font-extrabold transition-all select-none touch-none cursor-pointer ${
          pouringWater
            ? 'bg-sky-500 border-sky-600 text-white shadow-sm'
            : state.solventVolumeMl >= 900
              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
              : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Droplets className="w-4 h-4 shrink-0" />
          <span>
            {pouringWater
              ? isAr
                ? 'جارٍ سكب الماء...'
                : 'Pouring UPW...'
              : isAr
                ? 'اضغط مطولاً لسكب الماء'
                : 'Hold to pour UPW'}
          </span>
        </span>
        <span dir="ltr" className="font-lab-mono text-[11px] [unicode-bidi:isolate]">
          {Math.round(state.solventVolumeMl)}/1000 mL
        </span>
      </button>

      {/* Draggable PTFE Magnetic Stir Bar */}
      <button
        type="button"
        data-testid="diss-stirbar-tool"
        disabled={stirBarInBeaker}
        onPointerDown={(e) => {
          if (!stirBarInBeaker) handleBenchPointerDown('stirbar', e);
        }}
        onPointerMove={handleBenchPointerMove}
        onPointerUp={handleBenchPointerUp}
        onPointerCancel={handleBenchPointerCancel}
        onLostPointerCapture={handleBenchPointerCancel}
        className={`w-full rounded-xl border-2 px-3 py-2 flex items-center justify-between gap-2 text-xs font-extrabold transition-all touch-none select-none ${
          stirBarInBeaker
            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 cursor-default'
            : 'bg-white border-indigo-300 text-indigo-900 hover:bg-indigo-50 cursor-grab active:cursor-grabbing'
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-6 h-2 rounded-full bg-white border-2 border-slate-400 shadow-xs" />
          <span>
            {stirBarInBeaker
              ? isAr
                ? 'قضيب التحريك داخل الكأس ✓'
                : 'Stir bar in beaker ✓'
              : isAr
                ? 'اسحب/اضغط لإسقاط قضيب التحريك'
                : 'Drag/tap magnetic stir bar'}
          </span>
        </span>
      </button>

      {/* Magnetic Stirrer RPM Dial/Slider */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
          <span>{isAr ? 'سرعة التحريك المغناطيسي' : 'Magnetic Stirrer'}</span>
          <span dir="ltr" className="font-lab-mono text-sky-700 [unicode-bidi:isolate]">
            {stirRpm} RPM
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={600}
          step={50}
          value={stirRpm}
          data-testid="diss-stir-rpm-slider"
          aria-label="Magnetic Stirrer RPM"
          onChange={(e) => {
            const val = Number(e.target.value);
            onSetStirRpm(val);
            if (val > 0 && !stirBarInBeaker) labAudio.playClick();
          }}
          className="w-full accent-sky-600 cursor-pointer"
        />
        {!isExamMode && (
          <div className="text-[10px] font-bold text-slate-500">
            {!stirBarInBeaker
              ? isAr
                ? 'أسقط قضيب التحريك ثم ارفع السرعة لتذويب البلورات.'
                : 'Drop the stir bar, then turn RPM up to dissolve crystals.'
              : dissolutionPct < 95
                ? isAr
                  ? `جارٍ الذوبان: ${Math.round(dissolutionPct)}% — انتظر حتى يصفو المحلول.`
                  : `Dissolving: ${Math.round(dissolutionPct)}% — wait until clear.`
                : isAr
                  ? 'المحلول صافٍ تماماً ✓ — انتقل إلى خطوة pH.'
                  : 'Solution clear ✓ — proceed to pH step.'}
          </div>
        )}
      </div>

      {waterDone && (
        <button
          type="button"
          data-testid="diss-step-next-ph"
          onClick={() => {
            labAudio.playClick();
            setActiveStep('ph');
          }}
          className="w-full h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span dir="ltr" className="[unicode-bidi:isolate]">
            {isAr ? 'التالي: 3. pH' : 'Next: 3. pH'}
          </span>
          <NextIcon className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const renderPhControls = () => {
    const isOvershot = state.bufferPh > 5.85;
    const undissolved = dissolutionPct < 90;

    return (
      <div className="flex flex-col gap-1.5">
        {/* Draggable / Tappable Glass pH Electrode */}
        <button
          type="button"
          data-testid="diss-ph-probe-btn"
          onPointerDown={(e) => handleBenchPointerDown('probe', e)}
          onPointerMove={handleBenchPointerMove}
          onPointerUp={handleBenchPointerUp}
          onPointerCancel={handleBenchPointerCancel}
          onLostPointerCapture={handleBenchPointerCancel}
          className={`w-full rounded-xl border-2 px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-extrabold transition-all touch-none select-none cursor-grab active:cursor-grabbing ${
            phProbeInBeaker
              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
              : 'bg-white border-sky-400 text-sky-900 hover:bg-sky-50'
          }`}
        >
          <span>
            {phProbeInBeaker
              ? isAr
                ? 'إلكترود pH داخل الكأس ✓'
                : 'pH Probe in Beaker ✓'
              : isAr
                ? 'أدخل إلكترود pH للقياس'
                : 'Insert glass pH electrode'}
          </span>
          <span
            dir="ltr"
            data-testid="diss-ph-readout"
            className={`font-lab-mono text-sm font-extrabold [unicode-bidi:isolate] ${
              !isExamMode && phInSpec && !undissolved
                ? 'text-emerald-600'
                : !isExamMode && isOvershot
                  ? 'text-amber-600'
                  : 'text-sky-700'
            }`}
          >
            pH {displayedPh.toFixed(2)}
            {!isExamMode && phInSpec && !undissolved ? ' ✓' : ''}
          </span>
        </button>

        {/* Undissolved warning nudge in Training */}
        {phProbeInBeaker && undissolved && (
          <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-900">
            {isExamMode
              ? isAr
                ? 'قراءة غير مستقرة!'
                : 'Unstable reading!'
              : isAr
                ? 'أذب بلورات KH₂PO₄ أولاً في خطوة 2 لتستقر قراءة pH!'
                : 'Dissolve KH₂PO₄ crystals first in Step 2 for a stable pH!'}
          </div>
        )}

        {/* Henderson-Hasselbalch Buffering Curve Mini Plot (target band hidden in Exam!) */}
        <DissolutionPhCurveMini
          currentBaseDrops={baseDrops}
          currentAcidDrops={rescueAcidDrops}
          currentPh={displayedPh}
          showTargetBand={!isExamMode}
        />

        {/* Two Draggable/Tappable Dropper Bottles: NaOH 0.2 M (cyan) & H₃PO₄/HCl rescue (amber) */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="diss-base-dropper-btn"
            onPointerDown={(e) => handleBenchPointerDown('base_dropper', e)}
            onPointerMove={handleBenchPointerMove}
            onPointerUp={handleBenchPointerUp}
            onPointerCancel={handleBenchPointerCancel}
            onLostPointerCapture={handleBenchPointerCancel}
            className="rounded-xl border-2 border-cyan-400 bg-cyan-50/90 hover:bg-cyan-100 px-2 py-2 flex flex-col items-center gap-0.5 cursor-grab active:cursor-grabbing touch-none select-none"
          >
            <div className="w-6 h-2 rounded-t-full bg-cyan-600" />
            <span dir="ltr" className="font-lab-mono text-[11px] font-extrabold text-cyan-950 [unicode-bidi:isolate]">
              NaOH 0.2 M
            </span>
            <span className="text-[9.5px] font-bold text-cyan-800">
              {isAr ? `↑ رفع pH (${baseDrops})` : `↑ Raise pH (${baseDrops})`}
            </span>
          </button>

          <div className="rounded-xl border-2 border-amber-400 bg-amber-50/90 px-1.5 py-1 flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-1">
              {(['H3PO4', 'HCl'] as DissolutionAcidChoice[]).map((ac) => (
                <button
                  key={ac}
                  type="button"
                  onClick={() => {
                    labAudio.playClick();
                    onSelectAcid(ac);
                  }}
                  className={`px-1.5 py-0.5 rounded text-[8.5px] font-lab-mono font-extrabold cursor-pointer ${
                    state.acidChoice === ac
                      ? 'bg-amber-600 text-white'
                      : 'bg-white/80 text-amber-900 border border-amber-300'
                  }`}
                >
                  {ac === 'H3PO4' ? 'H₃PO₄' : 'HCl'}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="diss-acid-dropper-btn"
              onPointerDown={(e) => handleBenchPointerDown('acid_dropper', e)}
              onPointerMove={handleBenchPointerMove}
              onPointerUp={handleBenchPointerUp}
              onPointerCancel={handleBenchPointerCancel}
              onLostPointerCapture={handleBenchPointerCancel}
              className="w-full py-0.5 text-center cursor-grab active:cursor-grabbing touch-none select-none"
            >
              <span className="text-[9.5px] font-extrabold text-amber-900">
                {isAr
                  ? `↓ خفض/إنقاذ (${rescueAcidDrops})`
                  : `↓ Lower/Rescue (${rescueAcidDrops})`}
              </span>
            </button>
          </div>
        </div>

        {/* Training-only overshoot & target coaching */}
        {!isExamMode && (
          <div className="text-[10px] font-bold text-slate-600 px-1">
            {isOvershot ? (
              <span className="text-amber-700">
                {isAr ? (
                  <>
                    تجاوزت <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">pH 5.80</span> — أضف قطرة حمض لإرجاعه!
                  </>
                ) : (
                  'Overshot pH 5.80 — add acid rescue drops!'
                )}
              </span>
            ) : phDone ? (
              <span className="text-emerald-700">
                {isAr ? (
                  <>
                    مثالي! <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">pH {DISSOLUTION_BUFFER_TARGET_PH.toFixed(2)} ✓</span>
                  </>
                ) : (
                  `Perfect! pH ${DISSOLUTION_BUFFER_TARGET_PH.toFixed(2)} ✓`
                )}
              </span>
            ) : (
              <span>
                {isAr ? (
                  <>
                    الهدف: <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">5.80 ± 0.05</span> (KH₂PO₄ يبدأ عند <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">4.58</span>).
                  </>
                ) : (
                  'Target: 5.80 ± 0.05 (native KH₂PO₄ starts at 4.58).'
                )}
              </span>
            )}
          </div>
        )}

        {phDone && (
          <button
            type="button"
            data-testid="diss-step-next-degas"
            onClick={() => {
              labAudio.playClick();
              setActiveStep('degas');
            }}
            className="w-full h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{isAr ? 'التالي: 4. تفريغ الغازات' : 'Next: 4. Degas'}</span>
            <NextIcon className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  const renderDegasControls = () => (
    <div className="flex flex-col gap-2">
      {/* Physical SVG-style Ultrasonic / Vacuum Degasser Switch */}
      <button
        type="button"
        data-testid="diss-degas-btn"
        disabled={state.degassed || degassingActive}
        onClick={() => {
          labAudio.playClick();
          setDegasSwitchOn(true);
          onStartDegas();
        }}
        className={`w-full rounded-2xl border-2 px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold transition-all cursor-pointer ${
          state.degassed
            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 cursor-default'
            : degassingActive || degasSwitchOn
              ? 'bg-sky-600 border-sky-700 text-white shadow-sm'
              : 'bg-slate-900 border-slate-700 text-white hover:bg-slate-800'
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <span
            className={`w-3 h-3 rounded-full ${
              state.degassed
                ? 'bg-emerald-400'
                : degassingActive
                  ? 'bg-amber-300 animate-pulse'
                  : 'bg-slate-500'
            }`}
          />
          <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">
            {state.degassed
              ? 'DEGASSER · DONE'
              : degassingActive
                ? 'DEGASSER · ON'
                : 'DEGASSER ON'}
          </span>
        </span>
        <Wind className="w-4 h-4 shrink-0" />
      </button>

      {/* Draggable Prep Flask into Degassing Bay affordance */}
      {!state.degassed && (
        <div
          data-testid="diss-degas-flask-drag"
          onPointerDown={(e) => handleBenchPointerDown('degas_flask', e)}
          onPointerMove={handleBenchPointerMove}
          onPointerUp={handleBenchPointerUp}
          onPointerCancel={handleBenchPointerCancel}
          onLostPointerCapture={handleBenchPointerCancel}
          className="rounded-xl border border-dashed border-sky-400 bg-sky-50/70 px-3 py-1.5 text-center text-[10.5px] font-extrabold text-sky-900 cursor-grab active:cursor-grabbing touch-none select-none"
        >
          {isAr
            ? 'أو اسحب دورق التحضير إلى حجرة التفريغ'
            : 'Or drag prep flask into the degassing bay'}
        </div>
      )}

      {/* Dissolved Gas Drain Bar */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
          <span>{isAr ? 'الغازات المذابة' : 'Dissolved Gas'}</span>
          <span
            dir="ltr"
            className={`font-lab-mono [unicode-bidi:isolate] ${
              state.degassed ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {dissolvedGasPct}% {state.degassed ? '< 15% ✓' : '→ < 15%'}
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              state.degassed ? 'bg-emerald-500' : 'bg-sky-500'
            }`}
            style={{ width: `${Math.min(100, dissolvedGasPct)}%` }}
          />
        </div>
        {!isExamMode && (
          <p className="text-[10px] font-bold text-slate-500 leading-snug">
            {isAr
              ? 'الفقاعات تلتصق بالقرص أو السلة وتقلل الانحلال كاذباً أثناء اختبار USP <711>.'
              : 'Air bubbles cling to tablets/baskets and falsely depress release profiles.'}
          </p>
        )}
      </div>

      {state.degassed && (
        <button
          type="button"
          data-testid="diss-step-next-temp"
          onClick={() => {
            labAudio.playClick();
            setActiveStep('temp');
          }}
          className="w-full h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>{isAr ? 'التالي: 5. نقل وحرارة' : 'Next: 5. Transfer & Heat'}</span>
          <NextIcon className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const renderTransferAndTempControls = () => (
    <div className="flex flex-col gap-2">
      {/* Hold to Transfer 900 mL Degassed Buffer into USP Vessel */}
      <button
        type="button"
        data-testid="diss-transfer-900-btn"
        onPointerDown={(e) => {
          safeSetPointerCapture(e.currentTarget, e.pointerId);
          startTransferPour();
        }}
        onPointerUp={(e) => {
          safeReleasePointerCapture(e.currentTarget, e.pointerId);
          stopTransferPour();
        }}
        onPointerCancel={(e) => {
          safeReleasePointerCapture(e.currentTarget, e.pointerId);
          stopTransferPour();
        }}
        onLostPointerCapture={stopTransferPour}
        className={`w-full rounded-xl border-2 px-3 py-2 flex items-center justify-between gap-2 text-xs font-extrabold transition-all select-none touch-none cursor-pointer ${
          pouringTransfer
            ? 'bg-sky-500 border-sky-600 text-white'
            : volumeInSpec
              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
              : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Droplets className="w-4 h-4 shrink-0" />
          <span>
            {volumeInSpec
              ? isAr
                ? 'تم نقل 900 mL ✓'
                : '900 mL Transferred ✓'
              : isAr
                ? 'اضغط مطولاً لسكب 900 mL'
                : 'Hold to pour 900 mL'}
          </span>
        </span>
        <span
          dir="ltr"
          data-testid="diss-vol-readout"
          className="font-lab-mono text-[11px] [unicode-bidi:isolate]"
        >
          {Math.round(state.mediaVolumeMl)}/900 mL
        </span>
      </button>

      {/* Water Bath Heater Dial / ±0.5 °C Steppers */}
      <div
        data-testid="diss-temp-controller"
        className="rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 flex flex-col gap-1.5"
      >
        <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
          <span className="inline-flex items-center gap-1">
            <Flame
              className={`w-3.5 h-3.5 ${tempInSpec ? 'text-emerald-600' : 'text-amber-500'}`}
            />
            <span>{isAr ? 'حرارة الحمام المائي' : 'Water Bath Heater'}</span>
          </span>
          <span
            dir="ltr"
            data-testid="diss-temp-readout"
            className={`font-lab-mono text-xs font-extrabold [unicode-bidi:isolate] ${
              tempInSpec ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {state.bathTempC.toFixed(1)} °C {tempInSpec ? '✓' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="diss-temp-minus"
            onClick={() => {
              labAudio.playClick();
              onAdjustTemp(-0.5);
            }}
            className="w-8 h-7 rounded-lg border border-slate-300 bg-white font-lab-mono font-extrabold text-xs text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            −
          </button>
          <input
            type="range"
            min={30}
            max={42}
            step={0.5}
            value={state.bathTempC}
            aria-label="Water Bath Temperature"
            onChange={(e) => {
              const next = Number(e.target.value);
              onAdjustTemp(next - state.bathTempC);
            }}
            className="flex-1 accent-amber-500 cursor-pointer"
          />
          <button
            type="button"
            data-testid="diss-temp-plus"
            onClick={() => {
              labAudio.playClick();
              onAdjustTemp(0.5);
            }}
            className="w-8 h-7 rounded-lg border border-slate-300 bg-white font-lab-mono font-extrabold text-xs text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            +
          </button>
        </div>

        {!isExamMode && (
          <div className="text-[10px] font-bold text-slate-500">
            {isAr ? (
              <>
                الهدف الدوائي: <span dir="ltr" className="font-lab-mono [unicode-bidi:isolate]">{DISSOLUTION_TARGET_TEMP_C.toFixed(1)} ± 0.5 °C</span>
              </>
            ) : (
              `Target: ${DISSOLUTION_TARGET_TEMP_C.toFixed(1)} ± 0.5 °C`
            )}
          </div>
        )}
      </div>

      {/* Proceed to Stage 2 */}
      <button
        type="button"
        data-testid="diss-proceed-paddle-btn"
        onClick={() => {
          labAudio.playClick();
          onProceedToPaddle();
        }}
        className={`w-full h-9 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
          volumeInSpec && tempInSpec && state.degassed
            ? 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
            : 'bg-slate-800 hover:bg-slate-900 text-white'
        }`}
      >
        <span>
          {state.apparatus === 'basket'
            ? t('dissolution.proceedToBasket')
            : t('dissolution.proceedToPaddle')}
        </span>
        <NextIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  // Quick-Pour Classic Mode fallback controls (keeps legacy bench mode crisp too)
  const renderQuickModeBench = () => (
    <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-2 p-2 items-stretch">
      <div className="rounded-2xl border border-slate-200 bg-white/90 p-2 flex items-center justify-center">
        <DissolutionBathSvg
          mediaVolumeMl={state.mediaVolumeMl}
          bathTempC={state.bathTempC}
          degasProgress={state.degasProgress}
          degassed={state.degassed}
          degassingActive={degassingActive}
          pouring={pouringWater}
          saltAddedToVessel={state.saltAddedToVessel}
          acidInVesselFirst={state.acidInVesselFirst}
          waterOnAcidVaporActive={state.waterOnAcidVaporActive}
        />
      </div>
      <div className="flex flex-col justify-center gap-2 rounded-2xl border border-slate-200 bg-white/92 p-2.5">
        <button
          type="button"
          data-testid="diss-pour-btn"
          onPointerDown={(e) => {
            safeSetPointerCapture(e.currentTarget, e.pointerId);
            startWaterPour();
          }}
          onPointerUp={(e) => {
            safeReleasePointerCapture(e.currentTarget, e.pointerId);
            stopWaterPour();
          }}
          onPointerCancel={(e) => {
            safeReleasePointerCapture(e.currentTarget, e.pointerId);
            stopWaterPour();
          }}
          onLostPointerCapture={stopWaterPour}
          className="w-full rounded-xl border-2 border-sky-400 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-extrabold text-sky-900 flex items-center justify-between cursor-pointer touch-none select-none"
        >
          <span>{isAr ? 'اضغط مطولاً لسكب 900 mL' : 'Hold to pour 900 mL'}</span>
          <span dir="ltr" data-testid="diss-vol-readout" className="font-lab-mono [unicode-bidi:isolate]">
            {Math.round(state.mediaVolumeMl)}/900 mL
          </span>
        </button>
        {renderDegasControls()}
        {renderTransferAndTempControls()}
      </div>
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-50/40">
      {/* Slim Collapsible Mobile Config Bar (auto-collapsed by default!) */}
      <div className="shrink-0 px-2 sm:px-4 pt-1.5 pb-1 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="diss-config-toggle"
            onClick={() => {
              labAudio.playClick();
              setConfigOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 bg-white/95 text-[10.5px] font-extrabold text-slate-800 shadow-2xs cursor-pointer max-w-[68%] truncate"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="truncate">{configSummary}</span>
            {configOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            )}
          </button>

          {/* Compact Bench Mode Toggle + Reset */}
          <div className="inline-flex items-center gap-1 shrink-0">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white/90 p-0.5 text-[9.5px] font-extrabold">
              <button
                type="button"
                data-testid="diss-mode-pharma"
                onClick={() => {
                  labAudio.playClick();
                  onSetBenchMode('pharmacopeial');
                }}
                className={`px-2 py-0.5 rounded-lg cursor-pointer ${
                  isPharma ? 'bg-sky-600 text-white' : 'text-slate-600'
                }`}
              >
                {isAr ? 'دستوري' : 'USP Prep'}
              </button>
              <button
                type="button"
                data-testid="diss-mode-quick"
                onClick={() => {
                  labAudio.playClick();
                  onSetBenchMode('legacy');
                }}
                className={`px-2 py-0.5 rounded-lg cursor-pointer ${
                  !isPharma ? 'bg-sky-600 text-white' : 'text-slate-600'
                }`}
              >
                {isAr ? 'سريع' : 'Quick'}
              </button>
            </div>
            {isPharma && (
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setActiveStep('salt');
                  onResetBufferPrep();
                }}
                title={isAr ? 'إعادة تحضير الوسط' : 'Reset media prep'}
                className="w-6.5 h-6.5 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Expanded Config Drawer */}
        {configOpen && (
          <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm flex flex-col gap-1.5 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="diss-cfg-paddle"
                onClick={() => handleConfigPick({ apparatus: 'paddle' })}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  state.apparatus === 'paddle'
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('dissolution.apparatusPaddle')}
              </button>
              <button
                type="button"
                data-testid="diss-cfg-basket"
                onClick={() => handleConfigPick({ apparatus: 'basket' })}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  state.apparatus === 'basket'
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('dissolution.apparatusBasket')}
              </button>
              <button
                type="button"
                data-testid="diss-cfg-tablet"
                onClick={() => handleConfigPick({ dosageForm: 'tablet' })}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  state.dosageForm === 'tablet'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('dissolution.dosageTablet')}
              </button>
              <button
                type="button"
                data-testid="diss-cfg-capsule"
                onClick={() => handleConfigPick({ dosageForm: 'capsule' })}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  state.dosageForm === 'capsule'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('dissolution.dosageCapsule')}
              </button>
              <button
                type="button"
                data-testid="diss-cfg-single"
                onClick={() => handleConfigPick({ formulationType: 'single_api' })}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  state.formulationType === 'single_api'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('dissolution.apiSingle')}
              </button>
              <button
                type="button"
                data-testid="diss-cfg-multi"
                onClick={() => handleConfigPick({ formulationType: 'multi_api' })}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  state.formulationType === 'multi_api'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {t('dissolution.apiMulti')}
              </button>
            </div>
            <div className="text-[10px] font-bold text-slate-600">
              {isAr ? isolateUnitsForBidi(formulation.nameAr) : formulation.nameEn}
            </div>
          </div>
        )}

        {/* Crisp Full-Width Status Chips Row (strict Bidi isolation!) */}
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <div className="inline-flex items-center gap-1.5 flex-wrap">
            <span
              dir="ltr"
              className={`px-2 py-0.5 rounded-lg font-lab-mono text-[10px] font-extrabold border [unicode-bidi:isolate] ${
                tempInSpec
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-amber-50 border-amber-300 text-amber-800'
              }`}
            >
              {state.bathTempC.toFixed(1)} °C
            </span>
            <span
              dir="ltr"
              className={`px-2 py-0.5 rounded-lg font-lab-mono text-[10px] font-extrabold border [unicode-bidi:isolate] ${
                !isExamMode && phInSpec && dissolutionPct >= 90
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}
            >
              pH {displayedPh.toFixed(2)}
            </span>
            <span
              dir="ltr"
              className={`px-2 py-0.5 rounded-lg font-lab-mono text-[10px] font-extrabold border [unicode-bidi:isolate] ${
                volumeInSpec
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
              }`}
            >
              {Math.round(state.mediaVolumeMl)}/900 mL
            </span>
          </div>
          {floatingCapsule && !isExamMode && (
            <span className="text-[9.5px] font-extrabold text-amber-700 truncate">
              {isAr ? '⚠ يفضل السلة للكبسولة' : '⚠ Use Basket'}
            </span>
          )}
        </div>

        {/* 5 Crisp Step Indicator Pills (Pharmacopeial Tactile Flow) */}
        {isPharma && (
          <div
            data-testid="diss-pharma-step-bar"
            className="grid grid-cols-5 gap-1 pt-0.5"
          >
            {stepMeta.map((step) => {
              const active = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  data-testid={`diss-prep-step-${step.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    setActiveStep(step.id);
                  }}
                  className={`h-7 px-1 rounded-lg border text-[9.5px] font-extrabold inline-flex items-center justify-center gap-0.5 transition-all cursor-pointer truncate ${
                    active
                      ? 'bg-sky-600 border-sky-700 text-white shadow-2xs'
                      : step.done
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {step.done && <Check className="w-2.5 h-2.5 shrink-0" />}
                  <span
                    dir={step.isLtrLabel ? 'ltr' : undefined}
                    className={`truncate ${step.isLtrLabel ? '[unicode-bidi:isolate]' : ''}`}
                  >
                    {isAr ? step.labelAr : step.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Safety Banners for Water-on-Concentrated-Acid */}
      {(state.waterOnAcidVaporActive || showTrainingAcidWarning) && (
        <div className="shrink-0 mx-2 sm:mx-4 mb-1 px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-300 flex items-center justify-between gap-2 text-[10.5px] font-bold text-rose-900">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">
              {state.waterOnAcidVaporActive
                ? isAr
                  ? 'خطر طارد للحرارة! أضفت الماء فوق حمض مركز.'
                  : 'Exothermic hazard! Water poured onto concentrated acid.'
                : isAr
                  ? 'تنبيه تدريبي: أضف الحمض للماء دائماً وليس العكس.'
                  : 'Training tip: Always add acid into water, never water into acid.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setShowTrainingAcidWarning(false);
              onDismissVapor();
            }}
            className="text-rose-700 font-extrabold underline shrink-0 cursor-pointer"
          >
            {isAr ? 'حسناً' : 'OK'}
          </button>
        </div>
      )}

      {/* Main Responsive Stage Body */}
      {!isPharma ? (
        renderQuickModeBench()
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto px-2 sm:px-4 pb-1.5">
          {activeStep === 'salt' && (
            <div className="h-full min-h-[320px] max-w-xl mx-auto flex flex-col justify-center">
              <DissolutionWeighStep
                state={state}
                isExamMode={isExamMode}
                onPlaceBoat={onPlaceBoat}
                onTare={onTare}
                onOpenJarCap={onOpenJarCap}
                onScoopSalt={onScoopSalt}
                onPourSaltGrain={onPourSaltGrain}
                onReturnSaltToJar={onReturnSaltToJar}
                onTransferBoatToBeaker={onTransferBoatToBeaker}
              />
            </div>
          )}

          {activeStep === 'water' && (
            <div className="h-full min-h-[300px] grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-2 items-center max-w-4xl mx-auto">
              <div className="h-[220px] md:h-full md:max-h-[320px]">
                {renderPrepBeakerStage(false)}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/92 p-2.5">
                {renderWaterDissolveControls()}
              </div>
            </div>
          )}

          {activeStep === 'ph' && (
            <div className="h-full min-h-[300px] grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-2 items-center max-w-4xl mx-auto">
              <div className="h-[205px] md:h-full md:max-h-[320px]">
                {renderPrepBeakerStage(true)}
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/92 p-2.5">
                {renderPhControls()}
              </div>
            </div>
          )}

          {activeStep === 'degas' && (
            <div className="h-full min-h-[300px] grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-2 items-center max-w-4xl mx-auto">
              <div
                ref={degasBayRef}
                data-testid="diss-degas-bay"
                className={`h-[215px] md:h-full md:max-h-[320px] rounded-2xl border-2 p-2 flex flex-col items-center justify-center transition-all ${
                  benchDrag?.kind === 'degas_flask' && benchDrag.overTarget
                    ? 'border-sky-500 bg-sky-50 ring-4 ring-sky-200/70'
                    : degassingActive
                      ? 'border-sky-400 bg-sky-50/50'
                      : 'border-slate-200 bg-white/90'
                }`}
              >
                <div className="text-[10px] font-lab-mono font-extrabold text-slate-500 mb-0.5">
                  {degassingActive
                    ? 'ULTRASONIC / VACUUM DEGASSING'
                    : state.degassed
                      ? 'DEAERATED · READY'
                      : 'VACUUM DEGASSING BAY'}
                </div>
                <DissolutionBathSvg
                  mediaVolumeMl={Math.max(state.mediaVolumeMl, Math.min(900, state.solventVolumeMl))}
                  bathTempC={state.bathTempC}
                  degasProgress={state.degasProgress}
                  degassed={state.degassed}
                  degassingActive={degassingActive}
                  pouring={false}
                  saltAddedToVessel={state.saltAddedToVessel}
                  acidInVesselFirst={state.acidInVesselFirst}
                  waterOnAcidVaporActive={state.waterOnAcidVaporActive}
                />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/92 p-2.5">
                {renderDegasControls()}
              </div>
            </div>
          )}

          {activeStep === 'temp' && (
            <div className="h-full min-h-[300px] grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-2 items-center max-w-4xl mx-auto">
              <div className="h-[220px] md:h-full md:max-h-[320px] rounded-2xl border border-slate-200 bg-white/90 p-2 flex items-center justify-center">
                <DissolutionBathSvg
                  mediaVolumeMl={state.mediaVolumeMl}
                  bathTempC={state.bathTempC}
                  degasProgress={state.degasProgress}
                  degassed={state.degassed}
                  degassingActive={degassingActive}
                  pouring={pouringTransfer}
                  saltAddedToVessel={state.saltAddedToVessel}
                  acidInVesselFirst={state.acidInVesselFirst}
                  waterOnAcidVaporActive={state.waterOnAcidVaporActive}
                />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white/92 p-2.5">
                {renderTransferAndTempControls()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Compact Floating Ghost during Stir Bar / Probe / Dropper / Degas Flask Drag */}
      {benchDrag && (
        <div
          style={{ left: `${benchDrag.x}px`, top: `${benchDrag.y}px`, transform: 'translate(-50%, -50%)' }}
          className="fixed z-50 pointer-events-none px-2.5 py-1 rounded-xl bg-slate-900/95 text-white text-[10.5px] font-extrabold shadow-xl"
        >
          {benchDrag.kind === 'stirbar'
            ? isAr
              ? 'قضيب تحريك'
              : 'Stir Bar'
            : benchDrag.kind === 'probe'
              ? 'pH Electrode'
              : benchDrag.kind === 'base_dropper'
                ? 'NaOH 0.2 M'
                : benchDrag.kind === 'acid_dropper'
                  ? state.acidChoice === 'H3PO4'
                    ? 'H₃PO₄'
                    : 'HCl'
                  : isAr
                    ? 'دورق التحضير'
                    : 'Prep Flask'}
        </div>
      )}

      {/* Subtle Step Completion Note */}
      {isPharma &&
        saltDone &&
        waterDone &&
        phDone &&
        degasDone &&
        transferDone &&
        activeStep !== 'temp' && (
          <div className="sr-only">
            <CheckCircle2 />
            <ChemText>{`${DISSOLUTION_SALT_TARGET_G.toFixed(2)} g`}</ChemText>
          </div>
        )}
    </div>
  );
}

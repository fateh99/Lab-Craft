import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  ClipboardList,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { toLabRunMode, type LabMode } from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';
import { getSvgPoint } from '../../utils/svgInteraction';
import { renderChemBidi } from '../common/ChemText';
import { GhostDragCue } from '../common/GhostDragCue';
import { LabCalculatorDrawer } from '../common/LabCalculatorDrawer';
import { LabModeToggle } from '../common/LabModeToggle';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { ChemPostLabAutopsy } from '../chem/ChemPrimitives';
import {
  AcidBaseRealityBridgeCard,
  ClassABuretteSVG,
  PhElectrodeProbeSVG,
  PhMeterBenchSVG,
  TitrationCurveChartSVG,
  TitrationFlaskStirrerSVG,
} from '../chem/TitrationPrimitives';
import {
  ANALYTE_VOLUME_ML,
  FUNNEL_DRIP_DRIFT_ML,
  computeExactStrongAcidBasePh,
  createInitialAcidBaseState,
  evaluateAcidBaseRun,
  getDisplayedPh,
  getEffectiveCbM,
  getPhenolphthaleinAppearance,
  getStopcockMode,
  getStopcockRateMlPerSec,
  phToMillivolts,
  resolveAcidBaseActiveCue,
  stepDispenseVolume,
  type AcidBaseCueStep,
  type AcidBaseSceneId,
  type AcidBaseTitrationState,
  type ProbeLocation,
} from '../chem/acidBaseEngine';

export interface TitrationWorkbenchProps {
  muted: boolean;
  launchedFromInstruments?: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

/* -------------------------------------------------------------------------- */
/* Single-Source-of-Truth Coordinate ANCHORS per Scene (viewBox 0 0 390 420)  */
/* -------------------------------------------------------------------------- */

const S1_ANCHORS = {
  burette: { x: 86, y: 26 },
  funnelMouth: { x: 86, y: 12 },
  stopcock: { x: 86, y: 212 },
  loupe: { x: 142, y: 58 },
  wasteBeaker: { x: 86, y: 262 },
  naohBottle: { x: 202, y: 298 },
  phMeter: { x: 254, y: 22 },
  calPad: { x: 288, y: 94 },
  probeStand: { x: 224, y: 96 },
  dh2oBeaker: { x: 254, y: 190 },
  buf7Vial: { x: 308, y: 190 },
  buf4Vial: { x: 356, y: 190 },
};

const S2_ANCHORS = {
  hclBottle: { x: 64, y: 266 },
  pipetteRest: { x: 64, y: 146 },
  indicatorBottle: { x: 326, y: 266 },
  flaskBench: { x: 195, y: 274 },
  stirrerCenter: { x: 195, y: 186 },
  rpmDial: { x: 225, y: 200 },
  phMeter: { x: 254, y: 20 },
  probeStand: { x: 230, y: 84 },
  probeInFlask: { x: 208, y: 128 },
};

const S3_ANCHORS = {
  burette: { x: 112, y: 18 },
  stopcock: { x: 112, y: 204 },
  loupe: { x: 168, y: 96 },
  flaskOnStirrer: { x: 112, y: 290 },
  probeInFlask: { x: 126, y: 236 },
  phMeter: { x: 248, y: 24 },
  logPad: { x: 332, y: 96 },
};

type DragToolId =
  | 'naoh-bottle'
  | 'funnel'
  | 'stopcock'
  | 'loupe'
  | 'probe'
  | 'pipette'
  | 'indicator'
  | 'flask'
  | 'rpm-dial';

const SCENE_TABS: ReadonlyArray<{ id: AcidBaseSceneId; num: number; ar: string; en: string }> = [
  { id: 'scene1', num: 1, ar: 'السحاحة و pH', en: 'Prep & Cal' },
  { id: 'scene2', num: 2, ar: 'الدورق والمشعر', en: 'Flask Prep' },
  { id: 'scene3', num: 3, ar: 'المعايرة الحية', en: 'Titrate' },
  { id: 'scene4', num: 4, ar: 'التقرير', en: 'Report' },
];

export const TitrationWorkbench: React.FC<TitrationWorkbenchProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();

  const initialMode: LabMode = diagCtx?.labMode ?? 'training';
  const [state, setState] = useState<AcidBaseTitrationState>(() =>
    createInitialAcidBaseState(initialMode)
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [showDerivative, setShowDerivative] = useState(false);
  const [showGuideFormula, setShowGuideFormula] = useState(false);
  const [ghostTrigger, setGhostTrigger] = useState(0);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'ok' | 'warn' } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<{ kind: DragToolId; x: number; y: number } | null>(null);
  const lastLogVolRef = useRef<number>(-1);
  const stopcockMovedRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const showToast = useCallback((text: string, tone: 'info' | 'ok' | 'warn' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Sync external LabModeToggle change cleanly
  useEffect(() => {
    if (diagCtx && diagCtx.labMode !== state.mode) {
      setState(createInitialAcidBaseState(diagCtx.labMode));
      lastLogVolRef.current = -1;
    }
  }, [diagCtx?.labMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Computed live chemical readings
  const cbEff = getEffectiveCbM(state);
  const phTrue = useMemo(
    () =>
      state.scene === 'scene1'
        ? state.probeLocation === 'buf7'
          ? 7.0
          : state.probeLocation === 'buf4'
          ? 4.0
          : 7.0
        : computeExactStrongAcidBasePh(
            state.caTrueM,
            cbEff,
            Math.max(1, state.hclPipettedMl > 0 ? state.hclPipettedMl : ANALYTE_VOLUME_ML),
            state.volumeTrueAddedMl
          ),
    [cbEff, state.caTrueM, state.hclPipettedMl, state.probeLocation, state.scene, state.volumeTrueAddedMl]
  );

  const phDisplayed = useMemo(
    () => getDisplayedPh(phTrue, state.phCalibrated || state.probeLocation === 'buf7' || state.probeLocation === 'buf4', state.transientSpikePh),
    [phTrue, state.phCalibrated, state.probeLocation, state.transientSpikePh]
  );
  const mvDisplayed = phToMillivolts(phDisplayed);
  const indAppearance = getPhenolphthaleinAppearance(phTrue, state.indicatorDrops);

  // Continuous rAF loop for Scene 3 stopcock dispensing & localized spike decay
  useEffect(() => {
    if (state.scene !== 'scene3') return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      const cur = stateRef.current;

      const rate = getStopcockRateMlPerSec(cur.stopcockAngleDeg);
      let next = cur;
      let changed = false;

      if (rate > 0 && !cur.vfLocked) {
        next = stepDispenseVolume(next, rate * dt);
        changed = next !== cur;
      }

      if (next.transientSpikePh > 0.01 && (next.stirrerRpm >= 150 || rate === 0)) {
        next = {
          ...next,
          transientSpikePh: Math.max(0, next.transientSpikePh - dt * (next.stirrerRpm >= 150 ? 1.8 : 0.45)),
        };
        changed = true;
      }

      // Auto-record curve point every >= 0.45 mL or close to equivalence
      if (
        changed &&
        (Math.abs(next.volumeDispensedApparentMl - lastLogVolRef.current) >= 0.45 ||
          (next.peakPhTrue >= 3.2 &&
            next.peakPhTrue <= 11.2 &&
            Math.abs(next.volumeDispensedApparentMl - lastLogVolRef.current) >= 0.12))
      ) {
        lastLogVolRef.current = next.volumeDispensedApparentMl;
        const pTrue = computeExactStrongAcidBasePh(
          next.caTrueM,
          getEffectiveCbM(next),
          ANALYTE_VOLUME_ML,
          next.volumeTrueAddedMl
        );
        const pDisp = getDisplayedPh(pTrue, next.phCalibrated, next.transientSpikePh);
        next = {
          ...next,
          logPoints: [
            ...next.logPoints.slice(-140),
            {
              id: now,
              vReadMl: next.volumeDispensedApparentMl,
              vTrueMl: next.volumeTrueAddedMl,
              phDisplayed: pDisp,
              phTrue: pTrue,
              mvDisplayed: phToMillivolts(pDisp),
              timestampMs: now,
            },
          ],
        };
      }

      if (changed) {
        setState(next);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [state.scene]);

  // Helper: record single explicit reading point
  const appendManualLog = useCallback(() => {
    setState((prev) => {
      const pTrue = computeExactStrongAcidBasePh(
        prev.caTrueM,
        getEffectiveCbM(prev),
        ANALYTE_VOLUME_ML,
        prev.volumeTrueAddedMl
      );
      const pDisp = getDisplayedPh(pTrue, prev.phCalibrated, prev.transientSpikePh);
      lastLogVolRef.current = prev.volumeDispensedApparentMl;
      return {
        ...prev,
        logPoints: [
          ...prev.logPoints.slice(-140),
          {
            id: performance.now(),
            vReadMl: prev.volumeDispensedApparentMl,
            vTrueMl: prev.volumeTrueAddedMl,
            phDisplayed: pDisp,
            phTrue: pTrue,
            mvDisplayed: phToMillivolts(pDisp),
            timestampMs: Date.now(),
          },
        ],
      };
    });
    labAudio.playClick();
    showToast(isAr ? 'تم تسجيل النقطة (V, pH)' : 'Logged (V, pH) point', 'ok');
  }, [isAr, showToast]);

  // Single-source-of-truth ordered CueStep[] sequence per scene
  const cueSteps: AcidBaseCueStep[] = useMemo(() => {
    if (state.scene === 'scene1') {
      return [
        {
          stepId: 's1-rinse',
          isDone: (s) => s.buretteRinsed,
          from: S1_ANCHORS.naohBottle,
          to: S1_ANCHORS.funnelMouth,
          actionType: 'drag',
          instructionAr: 'اسحب زجاجة NaOH فوق القمع لشطف السحاحة وتجهيزها',
          instructionEn: 'Drag NaOH bottle over the funnel to rinse the burette',
          labelAr: 'شطف',
          labelEn: 'Rinse',
        },
        {
          stepId: 's1-fill',
          isDone: (s) => s.buretteFilled,
          from: S1_ANCHORS.naohBottle,
          to: S1_ANCHORS.funnelMouth,
          actionType: 'drag',
          instructionAr: 'اسحب NaOH مجدداً لملء السحاحة حتى علامة 0.00 mL',
          instructionEn: 'Pour NaOH again to fill burette to 0.00 mL',
          labelAr: 'ملء',
          labelEn: 'Fill',
        },
        {
          stepId: 's1-purge',
          isDone: (s) => s.bubbleRemainingMl <= 0.04,
          from: S1_ANCHORS.stopcock,
          to: { x: S1_ANCHORS.stopcock.x + 12, y: S1_ANCHORS.stopcock.y + 32 },
          actionType: 'rotate',
          instructionAr: 'أدر الصنبور فوق كأس النفايات لطرد الفقاعة الهوائية من الطرف',
          instructionEn: 'Open stopcock over waste to purge the tip air bubble',
          labelAr: 'طرد الفقاعة',
          labelEn: 'Purge Bubble',
        },
        {
          stepId: 's1-funnel',
          isDone: (s) => !s.funnelSeated,
          from: S1_ANCHORS.funnelMouth,
          to: { x: S1_ANCHORS.funnelMouth.x + 68, y: S1_ANCHORS.funnelMouth.y + 24 },
          actionType: 'drag',
          instructionAr: 'اسحب القمع بعيداً عن فوهة السحاحة قبل أخذ القراءة',
          instructionEn: 'Remove the glass funnel before reading the meniscus',
          labelAr: 'إزالة القمع',
          labelEn: 'Remove Funnel',
        },
        {
          stepId: 's1-vi',
          isDone: (s) => s.viLocked,
          from: S1_ANCHORS.loupe,
          to: { x: S1_ANCHORS.loupe.x, y: S1_ANCHORS.loupe.y - 18 },
          actionType: 'drag',
          instructionAr: 'اسحب عدسة العين لمستوى قاع التقعّر ثم اضغط ✓ لقفل \u2066Vᵢ\u2069',
          instructionEn: 'Align the eye-level loupe to the meniscus and tap ✓ to lock Vᵢ',
          labelAr: 'قفل \u2066Vᵢ\u2069',
          labelEn: 'Lock Vᵢ',
        },
        {
          stepId: 's1-rinse1',
          isDone: (s) => s.rinsedBeforeBuf7,
          from: S1_ANCHORS.probeStand,
          to: S1_ANCHORS.dh2oBeaker,
          actionType: 'drag',
          instructionAr: 'اسحب قطب pH إلى كأس الماء المقطّر dH₂O لشطفه',
          instructionEn: 'Drag the pH probe into dH₂O beaker to rinse',
          labelAr: 'dH₂O',
          labelEn: 'dH₂O',
        },
        {
          stepId: 's1-buf7',
          isDone: (s) => s.dippedBuf7,
          from: S1_ANCHORS.dh2oBeaker,
          to: S1_ANCHORS.buf7Vial,
          actionType: 'drag',
          instructionAr: 'اغمس قطب pH في محلول منظم pH 7.00',
          instructionEn: 'Dip the pH probe into pH 7.00 buffer vial',
          labelAr: 'pH 7.00',
          labelEn: 'pH 7.00',
        },
        {
          stepId: 's1-rinse2',
          isDone: (s) => s.rinsedBetweenBuffers,
          from: S1_ANCHORS.buf7Vial,
          to: S1_ANCHORS.dh2oBeaker,
          actionType: 'drag',
          instructionAr: 'اشطف قطب pH في dH₂O قبل الانتقال إلى pH 4.00',
          instructionEn: 'Rinse the probe in dH₂O between buffers',
          labelAr: 'شطف',
          labelEn: 'Rinse',
        },
        {
          stepId: 's1-buf4',
          isDone: (s) => s.dippedBuf4,
          from: S1_ANCHORS.dh2oBeaker,
          to: S1_ANCHORS.buf4Vial,
          actionType: 'drag',
          instructionAr: 'اغمس قطب pH في محلول منظم pH 4.00',
          instructionEn: 'Dip the pH probe into pH 4.00 buffer vial',
          labelAr: 'pH 4.00',
          labelEn: 'pH 4.00',
        },
        {
          stepId: 's1-cal',
          isDone: (s) => s.phCalibrated,
          from: S1_ANCHORS.calPad,
          to: S1_ANCHORS.calPad,
          actionType: 'tap',
          instructionAr: 'اضغط زر CAL على واجهة جهاز pH لإتمام المعايرة',
          instructionEn: 'Tap the physical CAL pad on the pH meter',
          labelAr: 'CAL',
          labelEn: 'CAL',
        },
      ];
    }

    if (state.scene === 'scene2') {
      return [
        {
          stepId: 's2-pipette',
          isDone: (s) => s.hclPipettedMl >= ANALYTE_VOLUME_ML,
          from: S2_ANCHORS.pipetteRest,
          to: S2_ANCHORS.flaskBench,
          actionType: 'drag',
          instructionAr: 'اسحب الماصة الحجمية لنقل 25.00 mL من HCl إلى الدورق',
          instructionEn: 'Drag the volumetric pipette to deliver 25.00 mL HCl',
          labelAr: '25.00 mL',
          labelEn: '25.00 mL',
        },
        {
          stepId: 's2-indicator',
          isDone: (s) => s.indicatorDrops >= 3,
          from: S2_ANCHORS.indicatorBottle,
          to: S2_ANCHORS.flaskBench,
          actionType: 'drag',
          instructionAr: 'اسحب قطّارة الفينولفثالين فوق الدورق (3 قطرات)',
          instructionEn: 'Drag Phenolphthalein dropper over the flask (3 drops)',
          labelAr: '3 قطرات',
          labelEn: '3 drops',
        },
        {
          stepId: 's2-mount-flask',
          isDone: (s) => s.flaskOnStirrer,
          from: S2_ANCHORS.flaskBench,
          to: S2_ANCHORS.stirrerCenter,
          actionType: 'drag',
          instructionAr: 'ضع الدورق فوق لوح المحرّك المغناطيسي',
          instructionEn: 'Place the Erlenmeyer flask onto the magnetic stirrer',
          labelAr: 'المحرّك',
          labelEn: 'Stirrer',
        },
        {
          stepId: 's2-probe',
          isDone: (s) => s.probeLocation === 'flask',
          from: S2_ANCHORS.probeStand,
          to: S2_ANCHORS.probeInFlask,
          actionType: 'drag',
          instructionAr: 'أنزل قطب pH المُعاير إلى جانب الدورق بعيداً عن مسار القطرات',
          instructionEn: 'Lower the calibrated pH probe into the flask side port',
          labelAr: 'قطب pH',
          labelEn: 'pH Probe',
        },
        {
          stepId: 's2-rpm',
          isDone: (s) => s.stirrerRpm >= 250,
          from: S2_ANCHORS.rpmDial,
          to: { x: S2_ANCHORS.rpmDial.x + 14, y: S2_ANCHORS.rpmDial.y - 16 },
          actionType: 'rotate',
          instructionAr: 'أدر مقبض RPM على المحرّك إلى ≥ 250 RPM لتدوير القضيب المغناطيسي',
          instructionEn: 'Turn the physical RPM dial to ≥ 250 RPM',
          labelAr: 'RPM',
          labelEn: 'RPM',
        },
      ];
    }

    if (state.scene === 'scene3') {
      const targetVeq = (state.caTrueM * ANALYTE_VOLUME_ML) / state.cbLabelM;
      return [
        {
          stepId: 's3-open',
          isDone: (s) => s.volumeTrueAddedMl >= targetVeq - 0.15,
          from: S3_ANCHORS.stopcock,
          to: { x: S3_ANCHORS.stopcock.x + 14, y: S3_ANCHORS.stopcock.y + 30 },
          actionType: 'rotate',
          instructionAr:
            phTrue >= 3.5
              ? 'أبطئ الصنبور إلى قطرة-بقطرة (0.05 mL) وتوقف عند أول وردي باهت!'
              : 'أدر الصنبور لإضافة NaOH ومراقبة ارتفاع pH والمنحنى المباشر',
          instructionEn:
            phTrue >= 3.5
              ? 'Slow stopcock to dropwise (0.05 mL) and stop at faint pale pink!'
              : 'Rotate stopcock to dispense NaOH and watch live pH curve',
          labelAr: phTrue >= 3.5 ? 'قطرة' : 'فتح',
          labelEn: phTrue >= 3.5 ? 'Drop' : 'Open',
        },
        {
          stepId: 's3-vf',
          isDone: (s) => s.vfLocked,
          from: S3_ANCHORS.loupe,
          to: { x: S3_ANCHORS.loupe.x, y: S3_ANCHORS.loupe.y + 18 },
          actionType: 'drag',
          instructionAr: 'حاذي عدسة العين مع قاع التقعّر ثم اضغط ✓ لقفل \u2066Vf\u2069 والانتقال للتقرير',
          instructionEn: 'Align eye-level loupe with meniscus and tap ✓ to lock Vf',
          labelAr: 'قفل \u2066Vf\u2069',
          labelEn: 'Lock Vf',
        },
      ];
    }

    return [];
  }, [phTrue, state.scene]);

  const activeCue = resolveAcidBaseActiveCue(state, cueSteps);

  // Auto-advance hints on gentle stage completion
  const scene1Ready =
    state.buretteRinsed &&
    state.buretteFilled &&
    state.bubbleRemainingMl <= 0.04 &&
    !state.funnelSeated &&
    state.viLocked &&
    state.phCalibrated;

  const scene2Ready =
    state.hclPipettedMl >= ANALYTE_VOLUME_ML &&
    state.indicatorDrops >= 3 &&
    state.flaskOnStirrer &&
    state.probeLocation === 'flask' &&
    state.stirrerRpm >= 250;

  // Pointer helpers for 1:1 SVG drag / rotate gestures
  const startDrag = useCallback(
    (kind: DragToolId) => (e: React.PointerEvent<SVGElement>) => {
      if (!svgRef.current) return;
      e.stopPropagation();
      try {
        svgRef.current.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events may skip pointer capture
      }
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      stopcockMovedRef.current = false;
      setDrag({ kind, x: pt.x, y: pt.y });
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!drag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      setDrag({ kind: drag.kind, x: pt.x, y: pt.y });

      if (drag.kind === 'stopcock') {
        stopcockMovedRef.current = true;
        const pivot = state.scene === 'scene1' ? S1_ANCHORS.stopcock : S3_ANCHORS.stopcock;
        const dx = pt.x - pivot.x;
        const dy = pt.y - pivot.y;
        const angle = Math.max(0, Math.min(90, Math.round((Math.atan2(dy, Math.max(1, dx)) * 180) / Math.PI)));
        setState((prev) => {
          if (prev.scene === 'scene1' && prev.buretteFilled && prev.bubbleRemainingMl > 0 && angle >= 20) {
            labAudio.playSuccess();
            showToast(isAr ? 'تم طرد الفقاعة الهوائية من طرف السحاحة!' : 'Tip air bubble purged cleanly!', 'ok');
            return { ...prev, stopcockAngleDeg: angle, bubbleRemainingMl: 0 };
          }
          return { ...prev, stopcockAngleDeg: angle };
        });
      } else if (drag.kind === 'loupe') {
        const baseAnchor = state.scene === 'scene1' ? S1_ANCHORS.loupe : S3_ANCHORS.loupe;
        const offsetMl = Math.max(-0.35, Math.min(0.35, (pt.y - baseAnchor.y) / 48));
        setState((prev) =>
          prev.scene === 'scene1'
            ? { ...prev, viEyeOffsetMl: Number(offsetMl.toFixed(2)) }
            : { ...prev, vfEyeOffsetMl: Number(offsetMl.toFixed(2)) }
        );
      } else if (drag.kind === 'rpm-dial') {
        const dy = S2_ANCHORS.rpmDial.y - pt.y;
        const dx = pt.x - S2_ANCHORS.rpmDial.x;
        const rpm = Math.max(0, Math.min(800, Math.round(350 + dx * 12 + dy * 10)));
        setState((prev) => ({ ...prev, stirrerRpm: rpm }));
      }
    },
    [drag, isAr, showToast, state.scene]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!drag || !svgRef.current) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      const kind = drag.kind;
      setDrag(null);

      if (kind === 'stopcock') {
        // Close stopcock cleanly on release in Scene 1 after purge
        if (state.scene === 'scene1') {
          setState((p) => ({ ...p, stopcockAngleDeg: 0 }));
        }
        return;
      }

      if (kind === 'naoh-bottle' && state.scene === 'scene1') {
        if (Math.hypot(pt.x - S1_ANCHORS.funnelMouth.x, pt.y - S1_ANCHORS.funnelMouth.y) < 58) {
          setState((prev) => {
            if (!prev.buretteRinsed) {
              labAudio.playClick();
              showToast(isAr ? 'تم شطف السحاحة بـ NaOH — اسحب مجدداً للملء' : 'Burette rinsed with NaOH — pour again to fill', 'ok');
              return { ...prev, buretteRinsed: true, buretteFillPct: 24 };
            }
            labAudio.playSuccess();
            showToast(isAr ? 'تم ملء السحاحة حتى علامة 0.00 mL' : 'Burette filled to 0.00 mL', 'ok');
            return { ...prev, buretteFilled: true, buretteFillPct: 100 };
          });
        }
        return;
      }

      if (kind === 'funnel' && state.scene === 'scene1') {
        if (Math.hypot(pt.x - S1_ANCHORS.funnelMouth.x, pt.y - S1_ANCHORS.funnelMouth.y) > 34) {
          labAudio.playClick();
          setState((p) => ({ ...p, funnelSeated: false }));
          showToast(isAr ? 'أُزيل القمع بنجاح' : 'Glass funnel removed', 'ok');
        }
        return;
      }

      if (kind === 'probe' && state.scene === 'scene1') {
        let targetLoc: ProbeLocation = 'stand';
        if (Math.hypot(pt.x - S1_ANCHORS.dh2oBeaker.x, pt.y - S1_ANCHORS.dh2oBeaker.y) < 34) targetLoc = 'dh2o';
        else if (Math.hypot(pt.x - S1_ANCHORS.buf7Vial.x, pt.y - S1_ANCHORS.buf7Vial.y) < 30) targetLoc = 'buf7';
        else if (Math.hypot(pt.x - S1_ANCHORS.buf4Vial.x, pt.y - S1_ANCHORS.buf4Vial.y) < 30) targetLoc = 'buf4';

        setState((prev) => {
          const next = { ...prev, probeLocation: targetLoc };
          if (targetLoc === 'dh2o') {
            if (!prev.dippedBuf7) next.rinsedBeforeBuf7 = true;
            else next.rinsedBetweenBuffers = true;
            labAudio.playClick();
            showToast(isAr ? 'تم شطف القطب في dH₂O' : 'Probe rinsed in dH₂O', 'ok');
          } else if (targetLoc === 'buf7') {
            next.dippedBuf7 = true;
            labAudio.playClick();
            showToast(isAr ? 'قرأ القطب محلول pH 7.00' : 'Buffer pH 7.00 stabilized', 'ok');
          } else if (targetLoc === 'buf4') {
            next.dippedBuf4 = true;
            labAudio.playClick();
            showToast(isAr ? 'قرأ القطب محلول pH 4.00 — اضغط CAL' : 'Buffer pH 4.00 stabilized — tap CAL', 'ok');
          }
          return next;
        });
        return;
      }

      if (kind === 'pipette' && state.scene === 'scene2') {
        if (Math.hypot(pt.x - S2_ANCHORS.flaskBench.x, pt.y - S2_ANCHORS.flaskBench.y) < 62) {
          labAudio.playSuccess();
          setState((p) => ({ ...p, hclPipettedMl: ANALYTE_VOLUME_ML }));
          showToast(isAr ? 'نُقل 25.00 mL من HCl إلى الدورق' : 'Delivered 25.00 mL unknown HCl', 'ok');
        }
        return;
      }

      if (kind === 'indicator' && state.scene === 'scene2') {
        if (Math.hypot(pt.x - S2_ANCHORS.flaskBench.x, pt.y - S2_ANCHORS.flaskBench.y) < 62) {
          labAudio.playClick();
          setState((p) => {
            const nextDrops = p.indicatorDrops + 1;
            showToast(
              isAr ? `أُضيفت قطرة فينولفثالين (${nextDrops}/3)` : `Added phenolphthalein drop (${nextDrops}/3)`,
              nextDrops >= 3 ? 'ok' : 'info'
            );
            return { ...p, indicatorDrops: nextDrops };
          });
        }
        return;
      }

      if (kind === 'flask' && state.scene === 'scene2') {
        if (Math.hypot(pt.x - S2_ANCHORS.stirrerCenter.x, pt.y - S2_ANCHORS.stirrerCenter.y) < 58) {
          labAudio.playClick();
          setState((p) => ({ ...p, flaskOnStirrer: true }));
          showToast(isAr ? 'وُضع الدورق على المحرّك المغناطيسي' : 'Flask mounted on magnetic stirrer', 'ok');
        }
        return;
      }

      if (kind === 'probe' && state.scene === 'scene2') {
        if (Math.hypot(pt.x - S2_ANCHORS.probeInFlask.x, pt.y - S2_ANCHORS.probeInFlask.y) < 58) {
          labAudio.playClick();
          setState((p) => ({ ...p, probeLocation: 'flask' }));
          showToast(isAr ? 'أُدخل قطب pH في جانب الدورق' : 'Calibrated pH probe seated in flask', 'ok');
        }
      }
    },
    [drag, isAr, showToast, state.scene]
  );

  const handleCalPadTap = () => {
    if (state.dippedBuf7 && state.dippedBuf4) {
      labAudio.playSuccess();
      setState((p) => ({ ...p, phCalibrated: true }));
      showToast(isAr ? 'تمت معايرة مقياس pH ثنائي النقطة بنجاح ✓' : '2-point pH calibration complete ✓', 'ok');
    } else if (state.mode === 'training') {
      showToast(isAr ? 'اغمس القطب في pH 7.00 ثم pH 4.00 أولاً' : 'Dip probe in pH 7.00 and pH 4.00 buffers first', 'warn');
    } else {
      labAudio.playClick();
      showToast(isAr ? 'تنبيه: المعايرة غير مكتملة' : 'CAL incomplete', 'warn');
    }
  };

  const handleLoupeLockTap = () => {
    labAudio.playSuccess();
    if (state.scene === 'scene1') {
      const rec = Number(Math.max(0, state.viEyeOffsetMl).toFixed(2));
      setState((p) => ({ ...p, viLocked: true, viRecordedMl: rec }));
      showToast(
        isAr ? `قُفلت القراءة الابتدائية \u2066Vᵢ = ${rec.toFixed(2)} mL\u2069` : `Locked initial Vᵢ = ${rec.toFixed(2)} mL`,
        Math.abs(state.viEyeOffsetMl) < 0.05 ? 'ok' : 'warn'
      );
    } else if (state.scene === 'scene3') {
      const drift = state.funnelSeated && !state.funnelDripApplied ? FUNNEL_DRIP_DRIFT_ML : 0;
      const rec = Number(Math.max(0, state.volumeDispensedApparentMl + drift + state.vfEyeOffsetMl).toFixed(2));
      setState((p) => ({
        ...p,
        stopcockAngleDeg: 0,
        funnelDripApplied: p.funnelDripApplied || p.funnelSeated,
        vfLocked: true,
        vfRecordedMl: rec,
        scene: 'scene4',
        inputVeqStr: (rec - p.viRecordedMl).toFixed(2),
      }));
    }
  };

  const handleStopcockSingleDropTap = () => {
    if (state.scene !== 'scene3' || stopcockMovedRef.current) return;
    if (state.stopcockAngleDeg >= 10 && !state.vfLocked) {
      labAudio.playClick();
      setState((p) => stepDispenseVolume(p, 0.05));
    }
  };

  const handleReset = () => {
    labAudio.playClick();
    lastLogVolRef.current = -1;
    setState(createInitialAcidBaseState(state.mode));
    setLogDrawerOpen(false);
  };

  const handleSubmitReport = () => {
    const evalRes = evaluateAcidBaseRun(state);
    setState((p) => ({ ...p, submitted: true }));
    if (evalRes.passed) labAudio.playSuccess();
    else labAudio.playClick();
    onCompleted?.(evalRes.score, evalRes.passed);
  };

  const evaluation = useMemo(() => evaluateAcidBaseRun(state), [state]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="acid-base-titration-workbench"
      className={
        state.scene === 'scene4'
          ? 'min-h-[100dvh] flex flex-col bg-slate-100 text-slate-900'
          : 'h-[100dvh] flex flex-col overflow-hidden bg-slate-100 text-slate-900'
      }
    >
      {/* Compact Header */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-2.5 py-1.5 flex items-center justify-between gap-2 z-40">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            aria-label={isAr ? 'رجوع' : 'Back'}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <h1 className="text-[12.5px] sm:text-sm font-black text-slate-900 truncate leading-tight">
              {isAr ? 'معايرة حمض-قاعدة ومقياس pH' : 'Acid-Base Titration & pH Meter'}
            </h1>
            <p className="text-[10.5px] font-semibold text-slate-500 truncate">
              <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                {`HCl vs ${state.cbLabelM.toFixed(4)} M NaOH · 25.0 °C`}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <LabModeToggle compact />
          {state.scene === 'scene3' && (
            <button
              type="button"
              data-testid="titration-log-drawer-btn"
              onClick={() => setLogDrawerOpen((v) => !v)}
              className="h-7 px-2 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>{isAr ? 'السجل' : 'Log'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCalcOpen(true)}
            aria-label={isAr ? 'آلة حاسبة' : 'Calculator'}
            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={() => setLabPadOpen(true)}
            aria-label="LabPad"
            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label={isAr ? 'إعادة' : 'Reset'}
            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isAr ? 'الصوت' : 'Mute'}
            className="w-7 h-7 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-500" /> : <Volume2 className="w-3.5 h-3.5 text-teal-700" />}
          </button>
        </div>
      </header>

      {/* Compact Scene Tabs */}
      <nav className="shrink-0 bg-white border-b border-slate-200 px-2 py-1 grid grid-cols-4 gap-1 z-30">
        {SCENE_TABS.map((t) => {
          const active = state.scene === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`titration-tab-${t.id}`}
              onClick={() => setState((p) => ({ ...p, scene: t.id, stopcockAngleDeg: 0 }))}
              className={`h-7 rounded-lg text-[11px] font-bold border truncate px-1 cursor-pointer transition-colors ${
                active
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {`${t.num}. ${isAr ? t.ar : t.en}`}
            </button>
          );
        })}
      </nav>

      {/* Pinned Step Banner with Compact Telemetry Pill (Scenes 1–3) */}
      {state.scene !== 'scene4' && (
        <div className="shrink-0 sticky top-0 z-30">
          <PinnedStepBanner
            mode={state.mode}
            instruction={
              activeCue
                ? renderChemBidi(isAr ? activeCue.instructionAr : activeCue.instructionEn, isAr)
                : isAr
                ? 'أكملت خطوات هذه المرحلة — انتقل للمرحلة التالية'
                : 'Stage ready — proceed to next stage'
            }
            onShowMe={state.mode === 'training' && activeCue ? () => setGhostTrigger((c) => c + 1) : undefined}
            isAr={isAr}
            tone="sky"
            rightSlot={
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  dir="ltr"
                  className="inline-block [unicode-bidi:isolate] px-2 py-0.5 rounded-full bg-slate-900 text-sky-300 text-[11px] font-mono font-extrabold whitespace-nowrap"
                >
                  {`V: ${state.volumeDispensedApparentMl.toFixed(2)} mL • pH: ${phDisplayed.toFixed(2)}`}
                </span>
                {state.scene === 'scene1' && scene1Ready && (
                  <button
                    type="button"
                    data-testid="titration-next-scene2"
                    onClick={() => setState((p) => ({ ...p, scene: 'scene2' }))}
                    className="h-6 px-2.5 rounded-full bg-emerald-600 text-white text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'المرحلة 2 ←' : 'Scene 2 →'}
                  </button>
                )}
                {state.scene === 'scene2' && scene2Ready && (
                  <button
                    type="button"
                    data-testid="titration-next-scene3"
                    onClick={() => setState((p) => ({ ...p, scene: 'scene3' }))}
                    className="h-6 px-2.5 rounded-full bg-emerald-600 text-white text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'المعايرة ←' : 'Titrate →'}
                  </button>
                )}
              </div>
            }
          />
        </div>
      )}

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed top-28 inset-x-4 mx-auto max-w-sm z-50 rounded-xl px-3 py-2 text-[12px] font-bold shadow-lg border text-center pointer-events-none ${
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

      {/* SCENES 1–3: Zero-Scroll Single-Screen Tactile SVG Bench (390×844) */}
      {state.scene !== 'scene4' && (
        <main className="flex-1 min-h-0 flex flex-col items-center justify-center p-1.5 sm:p-2 overflow-hidden">
          <div className="relative w-full max-w-[440px] h-full rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex items-center justify-center">
            <svg
              ref={svgRef}
              viewBox="0 0 390 388"
              preserveAspectRatio="xMidYMid meet"
              direction="ltr"
              className="w-full h-full select-none touch-none"
              style={{ touchAction: 'none', userSelect: 'none', direction: 'ltr' }}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              {/* Soft laboratory backdrop */}
              <rect x="0" y="0" width="390" height="388" fill="#F8FAFC" />
              <rect x="0" y="316" width="390" height="72" fill="#E2E8F0" opacity="0.65" />

              {/* ==================== SCENE 1 ==================== */}
              {state.scene === 'scene1' && (
                <g>
                  {/* Waste Beaker under burette tip */}
                  <g transform={`translate(${S1_ANCHORS.wasteBeaker.x}, ${S1_ANCHORS.wasteBeaker.y})`}>
                    <rect x={-26} y={0} width={52} height={54} rx={5} fill="#FFFFFF" fillOpacity={0.7} stroke="#475569" strokeWidth={1.5} />
                    {state.buretteRinsed && <rect x={-24} y={32} width={48} height={20} rx={3} fill="#BAE6FD" opacity={0.7} />}
                    <text x={0} y={66} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#334155">
                      {isAr ? 'نفايات' : 'Waste'}
                    </text>
                  </g>

                  <ClassABuretteSVG
                    x={S1_ANCHORS.burette.x}
                    y={S1_ANCHORS.burette.y}
                    height={176}
                    volumeDispensedMl={state.viRecordedMl}
                    buretteFillPct={state.buretteFillPct}
                    funnelSeated={state.funnelSeated}
                    bubbleRemainingMl={state.bubbleRemainingMl}
                    stopcockAngleDeg={state.stopcockAngleDeg}
                    eyeOffsetMl={state.viEyeOffsetMl}
                    showLoupe={state.buretteFilled && !state.funnelSeated}
                    loupeLocked={state.viLocked}
                    pouringDrop={state.buretteFilled && state.stopcockAngleDeg >= 10}
                    isAr={isAr}
                    highlightFunnel={state.mode === 'training' && state.buretteFilled && state.funnelSeated}
                    highlightStopcock={state.mode === 'training' && state.buretteFilled && state.bubbleRemainingMl > 0.04}
                    highlightLoupe={state.mode === 'training' && !state.funnelSeated && !state.viLocked}
                    onFunnelPointerDown={startDrag('funnel')}
                    onStopcockPointerDown={startDrag('stopcock')}
                    onLoupePointerDown={startDrag('loupe')}
                    onLoupeLockTap={handleLoupeLockTap}
                  />

                  {/* Draggable NaOH Reagent Bottle */}
                  {drag?.kind !== 'naoh-bottle' && (
                    <g
                      transform={`translate(${S1_ANCHORS.naohBottle.x}, ${S1_ANCHORS.naohBottle.y})`}
                      data-testid="naoh-bottle"
                      onPointerDown={startDrag('naoh-bottle')}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                    >
                      <rect x={-22} y={-28} width={44} height={50} rx={7} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.6} />
                      <rect x={-10} y={-38} width={20} height={11} rx={3} fill="#0369A1" />
                      <rect x={-18} y={-14} width={36} height={24} rx={4} fill="#FFFFFF" />
                      <text x={0} y={-2} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#0F172A" fontFamily="ui-monospace, monospace">
                        NaOH
                      </text>
                      <text x={0} y={8} textAnchor="middle" fontSize={7.2} fontWeight={800} fill="#0369A1" fontFamily="ui-monospace, monospace">
                        {`${state.cbLabelM.toFixed(3)} M`}
                      </text>
                    </g>
                  )}

                  {/* Benchtop Digital pH Meter */}
                  <PhMeterBenchSVG
                    x={S1_ANCHORS.phMeter.x}
                    y={S1_ANCHORS.phMeter.y}
                    phDisplayed={phDisplayed}
                    mvDisplayed={mvDisplayed}
                    dippedBuf7={state.dippedBuf7}
                    dippedBuf4={state.dippedBuf4}
                    phCalibrated={state.phCalibrated}
                    highlightCal={state.mode === 'training' && state.dippedBuf7 && state.dippedBuf4 && !state.phCalibrated}
                    isAr={isAr}
                    onCalTap={handleCalPadTap}
                  />

                  {/* Rinse Beaker + Buffer Vials (pH 7.00 & pH 4.00) */}
                  {[
                    { x: S1_ANCHORS.dh2oBeaker.x, y: S1_ANCHORS.dh2oBeaker.y, label: 'dH₂O', fill: '#E0F2FE', stroke: '#0284C7', done: state.rinsedBeforeBuf7 },
                    { x: S1_ANCHORS.buf7Vial.x, y: S1_ANCHORS.buf7Vial.y, label: 'pH 7.00', fill: '#DCFCE7', stroke: '#16A34A', done: state.dippedBuf7 },
                    { x: S1_ANCHORS.buf4Vial.x, y: S1_ANCHORS.buf4Vial.y, label: 'pH 4.00', fill: '#FEE2E2', stroke: '#DC2626', done: state.dippedBuf4 },
                  ].map((v) => (
                    <g key={v.label} transform={`translate(${v.x}, ${v.y})`}>
                      <rect x={-18} y={0} width={36} height={48} rx={5} fill={v.fill} stroke={v.stroke} strokeWidth={1.6} />
                      <text x={0} y={28} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#0F172A" fontFamily="ui-monospace, monospace">
                        {v.label}
                      </text>
                      {v.done && <text x={12} y={10} fontSize={10} fontWeight={900} fill="#059669">✓</text>}
                    </g>
                  ))}

                  {/* Draggable Glass Electrode Probe */}
                  {drag?.kind !== 'probe' && (
                    <PhElectrodeProbeSVG
                      x={
                        state.probeLocation === 'dh2o'
                          ? S1_ANCHORS.dh2oBeaker.x
                          : state.probeLocation === 'buf7'
                          ? S1_ANCHORS.buf7Vial.x
                          : state.probeLocation === 'buf4'
                          ? S1_ANCHORS.buf4Vial.x
                          : S1_ANCHORS.probeStand.x
                      }
                      y={
                        state.probeLocation === 'stand'
                          ? S1_ANCHORS.probeStand.y
                          : S1_ANCHORS.dh2oBeaker.y + 8
                      }
                      cableOrigin={{ x: S1_ANCHORS.phMeter.x, y: S1_ANCHORS.phMeter.y + 38 }}
                      onPointerDown={startDrag('probe')}
                    />
                  )}
                </g>
              )}

              {/* ==================== SCENE 2 ==================== */}
              {state.scene === 'scene2' && (
                <g>
                  <PhMeterBenchSVG
                    x={S2_ANCHORS.phMeter.x}
                    y={S2_ANCHORS.phMeter.y}
                    phDisplayed={phDisplayed}
                    mvDisplayed={mvDisplayed}
                    dippedBuf7={state.dippedBuf7}
                    dippedBuf4={state.dippedBuf4}
                    phCalibrated={state.phCalibrated}
                    isAr={isAr}
                  />

                  {/* HCl Unknown Reagent Bottle */}
                  <g transform={`translate(${S2_ANCHORS.hclBottle.x}, ${S2_ANCHORS.hclBottle.y})`}>
                    <rect x={-26} y={-32} width={52} height={60} rx={7} fill="#FEE2E2" stroke="#DC2626" strokeWidth={1.6} />
                    <rect x={-11} y={-42} width={22} height={11} rx={3} fill="#991B1B" />
                    <rect x={-21} y={-14} width={42} height={26} rx={4} fill="#FFFFFF" />
                    <text x={0} y={-2} textAnchor="middle" fontSize={10} fontWeight={900} fill="#0F172A" fontFamily="ui-monospace, monospace">
                      HCl
                    </text>
                    <text x={0} y={8} textAnchor="middle" fontSize={7.5} fontWeight={800} fill="#DC2626" fontFamily="ui-monospace, monospace">
                      25.00 mL
                    </text>
                  </g>

                  {/* Draggable Volumetric Pipette */}
                  {drag?.kind !== 'pipette' && state.hclPipettedMl < ANALYTE_VOLUME_ML && (
                    <g
                      transform={`translate(${S2_ANCHORS.pipetteRest.x}, ${S2_ANCHORS.pipetteRest.y})`}
                      data-testid="hcl-volumetric-pipette"
                      onPointerDown={startDrag('pipette')}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                    >
                      <rect x={-3} y={-50} width={6} height={100} rx={3} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.3} />
                      <ellipse cx={0} cy={-4} rx={11} ry={22} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.4} />
                      <text x={0} y={0} textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#0F172A" fontFamily="ui-monospace, monospace">
                        25
                      </text>
                      <rect x={-22} y={-56} width={44} height={112} fill="transparent" />
                    </g>
                  )}

                  {/* Draggable Phenolphthalein Dropper Bottle */}
                  {drag?.kind !== 'indicator' && (
                    <g
                      transform={`translate(${S2_ANCHORS.indicatorBottle.x}, ${S2_ANCHORS.indicatorBottle.y})`}
                      data-testid="indicator-dropper-bottle"
                      onPointerDown={startDrag('indicator')}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                    >
                      <rect x={-19} y={-22} width={38} height={46} rx={8} fill="#FCE7F3" stroke="#DB2777" strokeWidth={1.6} />
                      <rect x={-7} y={-38} width={14} height={17} rx={4} fill="#BE185D" />
                      <text x={0} y={0} textAnchor="middle" fontSize={8.2} fontWeight={900} fill="#831843" fontFamily="ui-monospace, monospace">
                        Phph
                      </text>
                      <text x={0} y={13} textAnchor="middle" fontSize={8.2} fontWeight={800} fill="#9D174D" fontFamily="ui-monospace, monospace">
                        {`${state.indicatorDrops}/3`}
                      </text>
                    </g>
                  )}

                  {/* Stirrer Plate + Erlenmeyer Flask */}
                  <TitrationFlaskStirrerSVG
                    x={S2_ANCHORS.stirrerCenter.x}
                    y={S2_ANCHORS.stirrerCenter.y + 38}
                    totalVolumeMl={state.flaskOnStirrer ? state.hclPipettedMl : 0}
                    phTrue={phTrue}
                    indicatorDrops={state.indicatorDrops}
                    stirrerRpm={state.stirrerRpm}
                    highlightRpm={state.mode === 'training' && state.flaskOnStirrer && state.stirrerRpm < 250}
                    onRpmPointerDown={startDrag('rpm-dial')}
                    onRpmTapStep={() => setState((p) => ({ ...p, stirrerRpm: p.stirrerRpm >= 400 ? 0 : 420 }))}
                    isAr={isAr}
                  />

                  {/* Flask on bench before mounting */}
                  {!state.flaskOnStirrer && drag?.kind !== 'flask' && (
                    <g
                      transform={`translate(${S2_ANCHORS.flaskBench.x}, ${S2_ANCHORS.flaskBench.y + 32})`}
                      data-testid="scene2-bench-flask"
                      onPointerDown={startDrag('flask')}
                      style={{ cursor: 'grab', touchAction: 'none' }}
                    >
                      <path
                        d="M -11 -56 L -11 -36 L -34 0 Q 0 4, 34 0 L 11 -36 L 11 -56 Z"
                        fill={state.hclPipettedMl > 0 ? '#E0F2FE' : '#FFFFFF'}
                        stroke="#475569"
                        strokeWidth={1.6}
                      />
                      <text x={0} y={-14} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#334155" fontFamily="ui-monospace, monospace">
                        {state.hclPipettedMl > 0 ? '25.0 mL' : 'Empty'}
                      </text>
                    </g>
                  )}

                  {/* Probe in stand or flask */}
                  {drag?.kind !== 'probe' && (
                    <PhElectrodeProbeSVG
                      x={state.probeLocation === 'flask' ? S2_ANCHORS.probeInFlask.x : S2_ANCHORS.probeStand.x}
                      y={state.probeLocation === 'flask' ? S2_ANCHORS.probeInFlask.y : S2_ANCHORS.probeStand.y}
                      cableOrigin={{ x: S2_ANCHORS.phMeter.x, y: S2_ANCHORS.phMeter.y + 38 }}
                      onPointerDown={startDrag('probe')}
                    />
                  )}
                </g>
              )}

              {/* ==================== SCENE 3 ==================== */}
              {state.scene === 'scene3' && (
                <g>
                  <ClassABuretteSVG
                    x={S3_ANCHORS.burette.x}
                    y={S3_ANCHORS.burette.y}
                    height={178}
                    volumeDispensedMl={state.volumeDispensedApparentMl}
                    buretteFillPct={100}
                    funnelSeated={state.funnelSeated}
                    bubbleRemainingMl={state.bubbleRemainingMl}
                    stopcockAngleDeg={state.stopcockAngleDeg}
                    eyeOffsetMl={state.vfEyeOffsetMl}
                    showLoupe
                    loupeLocked={state.vfLocked}
                    pouringDrop={getStopcockMode(state.stopcockAngleDeg) !== 'closed'}
                    isAr={isAr}
                    highlightStopcock={state.mode === 'training' && !state.vfLocked}
                    onStopcockPointerDown={startDrag('stopcock')}
                    onStopcockTap={handleStopcockSingleDropTap}
                    onLoupePointerDown={startDrag('loupe')}
                    onLoupeLockTap={handleLoupeLockTap}
                  />

                  <TitrationFlaskStirrerSVG
                    x={S3_ANCHORS.flaskOnStirrer.x}
                    y={S3_ANCHORS.flaskOnStirrer.y}
                    totalVolumeMl={ANALYTE_VOLUME_ML + state.volumeTrueAddedMl}
                    phTrue={phTrue}
                    indicatorDrops={state.indicatorDrops}
                    stirrerRpm={state.stirrerRpm}
                    onRpmPointerDown={startDrag('rpm-dial')}
                    onRpmTapStep={() => setState((p) => ({ ...p, stirrerRpm: p.stirrerRpm >= 400 ? 0 : 420 }))}
                    isAr={isAr}
                  />

                  {/* Electrode seated cleanly in flask side port */}
                  <PhElectrodeProbeSVG
                    x={S3_ANCHORS.probeInFlask.x}
                    y={S3_ANCHORS.probeInFlask.y}
                    cableOrigin={{ x: S3_ANCHORS.phMeter.x, y: S3_ANCHORS.phMeter.y + 38 }}
                  />

                  {/* Digital pH Meter with LOG pad */}
                  <PhMeterBenchSVG
                    x={S3_ANCHORS.phMeter.x}
                    y={S3_ANCHORS.phMeter.y}
                    phDisplayed={phDisplayed}
                    mvDisplayed={mvDisplayed}
                    dippedBuf7={state.dippedBuf7}
                    dippedBuf4={state.dippedBuf4}
                    phCalibrated={state.phCalibrated}
                    highlightLog={state.mode === 'training'}
                    isAr={isAr}
                    onLogTap={appendManualLog}
                  />

                  {/* Live Mini Titration Curve Strip */}
                  <foreignObject x={236} y={134} width={142} height={96}>
                    <TitrationCurveChartSVG
                      logPoints={state.logPoints}
                      caTrueM={state.caTrueM}
                      cbLabelM={state.cbLabelM}
                      compact
                      isAr={isAr}
                    />
                  </foreignObject>

                  {/* Live Indicator Color Status Pill */}
                  <g transform="translate(307, 252)">
                    <rect x={-68} y={-13} width={136} height={26} rx={13} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.2} />
                    <circle cx={-50} cy={0} r={7} fill={indAppearance.opacity > 0 ? indAppearance.fillHex : '#E2E8F0'} fillOpacity={Math.max(0.25, indAppearance.opacity)} stroke="#64748B" strokeWidth={1} />
                    <text x={6} y={3.8} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#0F172A" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="plaintext">
                      {isAr ? indAppearance.labelAr : indAppearance.labelEn}
                    </text>
                  </g>
                </g>
              )}

              {/* TOP DRAG LAYER: Real 1:1 SVG dragged objects */}
              {drag && drag.kind === 'naoh-bottle' && (
                <g transform={`translate(${drag.x}, ${drag.y}) rotate(-38)`} pointerEvents="none">
                  <rect x={-22} y={-28} width={44} height={50} rx={7} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.6} />
                  <rect x={-10} y={-38} width={20} height={11} rx={3} fill="#0369A1" />
                  <text x={0} y={2} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#0F172A" fontFamily="ui-monospace, monospace">NaOH</text>
                </g>
              )}
              {drag && drag.kind === 'probe' && (
                <PhElectrodeProbeSVG x={drag.x} y={drag.y} dragging />
              )}
              {drag && drag.kind === 'pipette' && (
                <g transform={`translate(${drag.x}, ${drag.y})`} pointerEvents="none">
                  <rect x={-3} y={-44} width={6} height={88} rx={3} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.3} />
                  <ellipse cx={0} cy={-2} rx={10} ry={20} fill="#BAE6FD" stroke="#0284C7" strokeWidth={1.4} />
                </g>
              )}
              {drag && drag.kind === 'indicator' && (
                <g transform={`translate(${drag.x}, ${drag.y}) rotate(-145)`} pointerEvents="none">
                  <rect x={-18} y={-20} width={36} height={44} rx={8} fill="#FCE7F3" stroke="#DB2777" strokeWidth={1.6} />
                  <rect x={-6} y={-36} width={12} height={16} rx={4} fill="#BE185D" />
                </g>
              )}
              {drag && drag.kind === 'flask' && (
                <g transform={`translate(${drag.x}, ${drag.y})`} pointerEvents="none">
                  <path d="M -11 -42 L -11 -22 L -32 14 Q 0 18, 32 14 L 11 -22 L 11 -42 Z" fill="#E0F2FE" stroke="#475569" strokeWidth={1.6} />
                </g>
              )}

              {/* Training-ONLY GhostDragCue driven by single-source-of-truth CueStep[] */}
              {activeCue && !drag && (
                <GhostDragCue
                  active={state.mode === 'training'}
                  from={activeCue.from}
                  to={activeCue.to}
                  actionType={activeCue.actionType === 'rotate' ? 'drag' : activeCue.actionType}
                  targetLabel={isAr ? activeCue.labelAr : activeCue.labelEn}
                  idleDelayMs={6000}
                  forceShowTrigger={ghostTrigger}
                  stepKey={activeCue.stepId}
                  labelDir={isAr ? 'rtl' : 'ltr'}
                />
              )}
            </svg>

            {/* Slide-Over Log Table Drawer (Scene 3) */}
            {logDrawerOpen && (
              <div className="absolute inset-y-0 end-0 w-56 bg-white/95 backdrop-blur-xs border-s border-slate-200 shadow-xl z-40 flex flex-col">
                <div className="p-2.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900">
                    {isAr ? 'سجل القراءات (V, pH)' : 'Reading Log (V, pH)'}
                  </h3>
                  <button type="button" onClick={() => setLogDrawerOpen(false)} className="p-1 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-2 text-[11.5px] font-mono" dir="ltr">
                  {state.logPoints.length === 0 ? (
                    <p className="text-slate-500 text-center py-6 font-sans">
                      {isAr ? 'لا توجد قراءات بعد' : 'No readings yet'}
                    </p>
                  ) : (
                    <table className="w-full text-center border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-1">V (mL)</th>
                          <th className="py-1">pH</th>
                          <th className="py-1">mV</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.logPoints.slice(-24).reverse().map((p) => (
                          <tr key={p.id} className="border-b border-slate-100">
                            <td className="py-1 font-bold">{p.vReadMl.toFixed(2)}</td>
                            <td className="py-1 font-bold text-teal-700">{p.phDisplayed.toFixed(2)}</td>
                            <td className="py-1 text-slate-600">{p.mvDisplayed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {/* ==================== SCENE 4: Scrollable Analytical Report & Reality Bridge ==================== */}
      {state.scene === 'scene4' && (
        <main className="flex-1 w-full max-w-2xl mx-auto p-3 sm:p-4 space-y-4 pb-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                {isAr ? 'منحنى المعايرة التحليلي والمشتقة الأولى' : 'Analytical Titration Curve & First Derivative'}
              </h2>
              <button
                type="button"
                onClick={() => setShowDerivative((v) => !v)}
                className={`h-8 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                  showDerivative
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-slate-50 text-slate-800 border-slate-300'
                }`}
              >
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  {showDerivative ? 'ΔpH / ΔV ✓' : 'ΔpH / ΔV'}
                </span>
              </button>
            </div>

            <TitrationCurveChartSVG
              logPoints={state.logPoints}
              caTrueM={state.caTrueM}
              cbLabelM={state.cbLabelM}
              vRecordedMl={evaluation.vAddedRecordedMl}
              showDerivative={showDerivative}
              showReferenceCurve={state.mode === 'training' || state.submitted}
              isAr={isAr}
            />
          </section>

          {/* Student Analytical Inputs */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900">
                {isAr ? 'الحسابات والنتائج التحليلية' : 'Analytical Calculations & Results'}
              </h3>
              {state.mode === 'training' && (
                <button
                  type="button"
                  onClick={() => setShowGuideFormula((v) => !v)}
                  className="text-xs font-bold text-sky-700 cursor-pointer"
                >
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                    C₁·V₁ = C₂·V₂
                  </span>
                </button>
              )}
            </div>

            {state.mode === 'training' && showGuideFormula && (
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-[12.5px] font-semibold text-sky-950">
                <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                  {`[HCl] = (${state.cbLabelM.toFixed(4)} M × V_eq) / 25.00 mL`}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1 text-xs font-bold text-slate-700">
                <span>
                  {isAr ? (
                    <>
                      حجم التكافؤ{' '}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                        V<sub>eq</sub> (mL)
                      </span>
                    </>
                  ) : (
                    <>
                      Equivalence{' '}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
                        V<sub>eq</sub> (mL)
                      </span>
                    </>
                  )}
                </span>
                <input
                  type="number"
                  step="0.01"
                  value={state.inputVeqStr}
                  onChange={(e) => setState((p) => ({ ...p, inputVeqStr: e.target.value }))}
                  placeholder="25.00"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono text-sm"
                  dir="ltr"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                <span>{isAr ? 'تركيز HCl المحسوب (M)' : 'Calculated [HCl] (M)'}</span>
                <input
                  type="number"
                  step="0.0001"
                  value={state.inputHclConcStr}
                  onChange={(e) => setState((p) => ({ ...p, inputHclConcStr: e.target.value }))}
                  placeholder="0.1000"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono text-sm"
                  dir="ltr"
                />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                <span>{isAr ? 'قيمة pH عند التكافؤ' : 'pH at Equivalence'}</span>
                <input
                  type="number"
                  step="0.01"
                  value={state.inputPhEqStr}
                  onChange={(e) => setState((p) => ({ ...p, inputPhEqStr: e.target.value }))}
                  placeholder="7.00"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 font-mono text-sm"
                  dir="ltr"
                />
              </label>
            </div>

            <button
              type="button"
              data-testid="titration-submit-report-btn"
              onClick={handleSubmitReport}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black cursor-pointer"
            >
              {isAr ? 'اعتماد التقرير والتحليل الكمي' : 'Submit Report & QC Autopsy'}
            </button>
          </section>

          {/* Post-Lab Autopsy */}
          {state.submitted && (
            <ChemPostLabAutopsy
              evaluation={{
                passed: evaluation.passed,
                findings: evaluation.findings.map((f, idx) => ({
                  id: `${f.code}-${idx}`,
                  code: f.code,
                  impactPct: f.impactPct,
                  title: f.title,
                  whatWentWrong: f.whatWentWrong,
                  whyThisHappened: f.whyThisHappened,
                  whatIsCorrect: f.whatIsCorrect,
                })),
              }}
              comparisonCards={[
                {
                  labelAr: 'تركيز HCl المجهول',
                  labelEn: 'Unknown [HCl]',
                  targetFormatted: `${evaluation.caTrueM.toFixed(4)} M`,
                  actualFormatted: `${evaluation.caCalculatedM.toFixed(4)} M`,
                  errorPct: evaluation.concErrorPct,
                  inSpec: Math.abs(evaluation.concErrorPct) <= 1.5,
                },
                {
                  labelAr: 'حجم التكافؤ (\u2066Veq\u2069)',
                  labelEn: 'Equivalence Volume Veq',
                  targetFormatted: `${evaluation.vEqTrueMl.toFixed(2)} mL`,
                  actualFormatted: `${evaluation.vAddedRecordedMl.toFixed(2)} mL`,
                  errorPct: ((evaluation.vAddedRecordedMl - evaluation.vEqTrueMl) / evaluation.vEqTrueMl) * 100,
                  inSpec: Math.abs(evaluation.vAddedRecordedMl - evaluation.vEqTrueMl) <= 0.25,
                },
              ]}
              mode={toLabRunMode(state.mode)}
              lang={lang}
              flawlessTitle={{
                ar: 'معايرة تحليلية دقيقة ضمن مواصفات QC (±1.5%)!',
                en: 'Precision Titration Passed QC (±1.5%)!',
              }}
              flawlessDescription={{
                ar: 'تم طرد الفقاعة الهوائية وشطف السحاحة ومعايرة pH وضبط نقطة النهاية الوردية الباهتة بنجاح.',
                en: 'Proper conditioning, zero air bubble, calibrated pH probe, and crisp faint-pink endpoint achieved.',
              }}
            />
          )}

          {/* Reality Bridge ONLY inside Scene 4 (locked in Exam Mode until submit!) */}
          <AcidBaseRealityBridgeCard lang={lang} mode={state.mode} submitted={state.submitted} />
        </main>
      )}

      <LabCalculatorDrawer open={calcOpen} onClose={() => setCalcOpen(false)} />
      {labPadOpen && (
        <UnifiedLabPadModal
          labId="acid-base-titration"
          open={labPadOpen}
          onClose={() => setLabPadOpen(false)}
          mode={toLabRunMode(state.mode)}
        />
      )}
    </div>
  );
};

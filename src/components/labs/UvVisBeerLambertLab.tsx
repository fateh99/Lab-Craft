import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { LabModeToggle } from '../common/LabModeToggle';
import { ChemText, renderChemBidi } from '../common/ChemText';
import { GhostDragCue, type GhostPoint } from '../common/GhostDragCue';
import { PinnedStepBanner } from '../common/PinnedStepBanner';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';
import { InlineCalcCoach } from '../chem/InlineCalcCoach';
import { getSvgPoint, type SvgCoordinatePoint } from '../chem/chemEngine';
import {
  CUVETTE_TARGET_VOL_ML,
  DILUTION_ALIQUOT_ML,
  EPSILON_AT_525_M_INV,
  LAMBDA_PEAK_NM,
  LAMBDA_TOLERANCE_NM,
  STANDARD_SERIES,
  clampWavelength,
  computeChamberReading,
  computeLinearRegression,
  createInitialUvVisState,
  describeOpticalArtifact,
  evaluateUvVisLab,
  type BottleId,
  type CuvetteId,
  type SpectroSceneId,
  type UvVisLabState,
} from '../chem/spectroEngine';
import {
  BeerLambertChartSVG,
  LintFreeTissueSVG,
  OpticalCuvetteSVG,
  SpectroPostLabAutopsy,
  SpectroRealityBridgeCard,
  UvVisSpectrometerSVG,
} from '../chem/SpectroPrimitives';
import {
  toLabRunMode,
  type LabMode,
  type LabRunMode,
} from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';

export interface UvVisBeerLambertLabProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onRequestTour?: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

type ActiveDragKind =
  | { type: 'cuvette'; id: CuvetteId }
  | { type: 'tissue' }
  | { type: 'bottle'; id: BottleId };

type ToastTone = 'info' | 'success' | 'warning' | 'error';

interface SpectroToast {
  id: number;
  tone: ToastTone;
  text: string;
}

const SCENE_TABS: Array<{
  id: SpectroSceneId;
  num: string;
  ar: string;
  en: string;
}> = [
  { id: 'scene1', num: '1', ar: 'التصفير و λ', en: 'Blank & λmax' },
  { id: 'scene2', num: '2', ar: 'المعايرة', en: 'Calibration' },
  { id: 'scene3', num: '3', ar: 'المجهول', en: 'Unknowns' },
  { id: 'scene4', num: '4', ar: 'التقرير', en: 'Report' },
];

const CUVETTE_HOME_POS: Record<SpectroSceneId, Partial<Record<CuvetteId, SvgCoordinatePoint>>> = {
  scene1: {
    blank: { x: 74, y: 248 },
    scan: { x: 152, y: 248 },
  },
  scene2: {
    s1: { x: 48, y: 244 },
    s2: { x: 120, y: 244 },
    s3: { x: 192, y: 244 },
    s4: { x: 264, y: 244 },
    s5: { x: 336, y: 244 },
  },
  scene3: {
    unknownA: { x: 72, y: 246 },
    unknownB: { x: 158, y: 246 },
    dilutedB: { x: 246, y: 246 },
  },
  scene4: {},
};

const TISSUE_HOME_POS: Record<SpectroSceneId, SvgCoordinatePoint> = {
  scene1: { x: 268, y: 286 },
  scene2: { x: 195, y: 374 },
  scene3: { x: 332, y: 280 },
  scene4: { x: 0, y: 0 },
};

const SPEC_ORIGIN = { x: 48, y: 24 };
const CHAMBER_CENTER: SvgCoordinatePoint = { x: SPEC_ORIGIN.x + 127, y: SPEC_ORIGIN.y + 87 };
const LID_OPEN_GRIP: SvgCoordinatePoint = { x: SPEC_ORIGIN.x + 127, y: SPEC_ORIGIN.y + 15 };
const LID_CLOSED_LIP: SvgCoordinatePoint = { x: SPEC_ORIGIN.x + 127, y: SPEC_ORIGIN.y + 42 };
const ZERO_PAD_CENTER: SvgCoordinatePoint = { x: SPEC_ORIGIN.x + 236, y: SPEC_ORIGIN.y + 145 };
const WAVELENGTH_TRACK_LEFT: SvgCoordinatePoint = { x: SPEC_ORIGIN.x + 96, y: SPEC_ORIGIN.y + 151 };
const WAVELENGTH_TRACK_PEAK: SvgCoordinatePoint = { x: SPEC_ORIGIN.x + 146, y: SPEC_ORIGIN.y + 151 };

export const UvVisBeerLambertLab: React.FC<UvVisBeerLambertLabProps> = ({
  muted,
  onToggleMute,
  onExit,
  onRequestTour,
  onCompleted,
}) => {
  const { lang, setLang } = useI18n();
  const isAr = lang === 'ar';
  const diagCtx = useLabDiagnosticsOptional();

  const initialMode: LabRunMode = diagCtx?.mode ?? 'guided';
  const [lab, setLab] = useState<UvVisLabState>(() => createInitialUvVisState(initialMode));
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [toast, setToast] = useState<SpectroToast | null>(null);
  const [flickerPhase, setFlickerPhase] = useState(0);

  // Tactile drag & animation refs
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDragKind | null>(null);
  const [dragPos, setDragPos] = useState<SvgCoordinatePoint>({ x: 0, y: 0 });
  const dragStartRef = useRef<SvgCoordinatePoint>({ x: 0, y: 0 });
  const dragMovedRef = useRef(false);
  const tissueLastXRef = useRef<number | null>(null);
  const mixSwipeRef = useRef<{ id: CuvetteId; lastX: number; lastY: number } | null>(null);
  const [mixTiltDeg, setMixTiltDeg] = useState(0);
  const [activePourTarget, setActivePourTarget] = useState<{
    bottleId: BottleId;
    cuvetteId: CuvetteId;
  } | null>(null);

  const pourRafRef = useRef<number | null>(null);
  const mixDecayTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const contextLabMode: LabMode = lab.mode === 'realistic' ? 'exam' : 'training';
  const isExam = contextLabMode === 'exam';
  const isZeroScrollBench = lab.scene !== 'scene4';

  const showToast = useCallback((tone: ToastTone, text: string) => {
    setToast({ id: Date.now(), tone, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Live gentle flicker loop when lid is open or bubble is trapped
  useEffect(() => {
    const needsFlicker =
      lab.scene !== 'scene4' &&
      (lab.lidOpen ||
        (lab.chamberCuvetteId !== null &&
          lab.cuvettes[lab.chamberCuvetteId].bubbleCount > 0));
    if (!needsFlicker) return;

    let rafId = 0;
    const tick = (t: number) => {
      setFlickerPhase(t / 280);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [lab.scene, lab.lidOpen, lab.chamberCuvetteId, lab.cuvettes]);

  // Continuous pouring loop (rAF) when a reagent bottle is held over a cuvette
  useEffect(() => {
    if (!activePourTarget) {
      if (pourRafRef.current) {
        window.cancelAnimationFrame(pourRafRef.current);
        pourRafRef.current = null;
      }
      return;
    }

    let lastTs = performance.now();
    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const rateMlPerSec = 1.65;

      setLab((prev) => {
        const target = prev.cuvettes[activePourTarget.cuvetteId];
        if (!target || target.filledMl >= CUVETTE_TARGET_VOL_ML) return prev;

        const nextVol = Math.min(CUVETTE_TARGET_VOL_ML, target.filledMl + rateMlPerSec * dt);
        const delta = nextVol - target.filledMl;
        if (delta <= 0) return prev;

        if (activePourTarget.cuvetteId === 'dilutedB') {
          if (activePourTarget.bottleId === 'unknownB') {
            const nextB = Math.min(DILUTION_ALIQUOT_ML, target.unknownBMl + delta);
            const actualDelta = nextB - target.unknownBMl;
            if (actualDelta <= 0) return prev;
            const total = nextB + target.waterMl;
            const nextConc = total > 0 ? (prev.unknownBTrueMm * nextB) / total : 0;
            return {
              ...prev,
              cuvettes: {
                ...prev.cuvettes,
                dilutedB: {
                  ...target,
                  unknownBMl: nextB,
                  filledMl: total,
                  concMm: nextConc,
                  capped: nextB >= DILUTION_ALIQUOT_ML - 0.02 && target.waterMl >= DILUTION_ALIQUOT_ML - 0.02,
                },
              },
            };
          }
          if (activePourTarget.bottleId === 'dh2o') {
            const nextW = Math.min(DILUTION_ALIQUOT_ML, target.waterMl + delta);
            const actualDelta = nextW - target.waterMl;
            if (actualDelta <= 0) return prev;
            const total = target.unknownBMl + nextW;
            const nextConc = total > 0 ? (prev.unknownBTrueMm * target.unknownBMl) / total : 0;
            return {
              ...prev,
              cuvettes: {
                ...prev.cuvettes,
                dilutedB: {
                  ...target,
                  waterMl: nextW,
                  filledMl: total,
                  concMm: nextConc,
                  capped: target.unknownBMl >= DILUTION_ALIQUOT_ML - 0.02 && nextW >= DILUTION_ALIQUOT_ML - 0.02,
                },
              },
            };
          }
          return prev;
        }

        // Standard / Blank / Scan fill
        let nextConc = target.concMm;
        if (activePourTarget.bottleId === 'dh2o') nextConc = 0;
        else if (activePourTarget.bottleId === 's3') nextConc = 0.2;

        return {
          ...prev,
          cuvettes: {
            ...prev.cuvettes,
            [activePourTarget.cuvetteId]: {
              ...target,
              filledMl: nextVol,
              concMm: nextConc,
            },
          },
        };
      });

      pourRafRef.current = window.requestAnimationFrame(step);
    };

    pourRafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (pourRafRef.current) {
        window.cancelAnimationFrame(pourRafRef.current);
        pourRafRef.current = null;
      }
    };
  }, [activePourTarget]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (pourRafRef.current) window.cancelAnimationFrame(pourRafRef.current);
      if (mixDecayTimerRef.current) window.clearTimeout(mixDecayTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const chamberReading = useMemo(
    () => computeChamberReading(lab, flickerPhase),
    [lab, flickerPhase]
  );

  // Live regression across recorded S1..S5 points
  const calPoints = useMemo(() => {
    const pts: Array<{ x: number; y: number; label: string; isUnknown?: boolean; isOverRange?: boolean }> = [];
    for (const std of STANDARD_SERIES) {
      const c = lab.cuvettes[std.id];
      if (c.recordedA !== null) {
        pts.push({ x: std.concMm, y: c.recordedA, label: std.label });
      }
    }
    return pts;
  }, [lab.cuvettes]);

  const regression = useMemo(
    () => computeLinearRegression(calPoints.map((p) => ({ x: p.x, y: p.y }))),
    [calPoints]
  );

  const reportChartPoints = useMemo(() => {
    const pts = [...calPoints];
    const unkA = lab.cuvettes.unknownA;
    if (unkA.recordedA !== null) {
      pts.push({
        x: lab.unknownATrueMm,
        y: unkA.recordedA,
        label: 'A',
        isUnknown: true,
      });
    }
    const unkB = lab.cuvettes.unknownB;
    if (unkB.recordedA !== null) {
      pts.push({
        x: lab.unknownBTrueMm,
        y: unkB.recordedA,
        label: 'B',
        isOverRange: true,
      });
    }
    const dilB = lab.cuvettes.dilutedB;
    if (dilB.recordedA !== null) {
      pts.push({
        x: lab.unknownBTrueMm / 2,
        y: dilB.recordedA,
        label: 'B/2',
        isUnknown: true,
      });
    }
    return pts;
  }, [calPoints, lab.cuvettes, lab.unknownATrueMm, lab.unknownBTrueMm]);

  const evaluation = useMemo(
    () => (lab.submitted ? evaluateUvVisLab(lab) : null),
    [lab]
  );

  // Record a reading automatically when lid closes over a filled cuvette —
  // ALWAYS sets lidOpen: false even when chamber is empty, holds Blank/Scan, or is underfilled!
  const recordCurrentCuvetteOnClose = useCallback((state: UvVisLabState): UvVisLabState => {
    const closedState: UvVisLabState = { ...state, lidOpen: false };
    const cid = state.chamberCuvetteId;
    if (!cid || cid === 'blank' || cid === 'scan') return closedState;
    const cuv = state.cuvettes[cid];
    if (!cuv || cuv.filledMl < 1.2) return closedState;

    const reading = computeChamberReading(closedState, 0);
    const stepNum = state.scene === 'scene2' ? 2 : 3;

    // Log any optical artifacts silently into errorsLog (full freedom in Exam mode)
    const newErrors = [...state.errorsLog];
    for (const code of reading.artifactCodes) {
      const exists = newErrors.some((e) => e.code === code && e.cuvetteId === cid);
      if (!exists) {
        const desc = describeOpticalArtifact(code, cuv.label, stepNum);
        newErrors.push({ ...desc, id: `${desc.id}-${cid}`, cuvetteId: cid });
      }
    }

    return {
      ...closedState,
      errorsLog: newErrors,
      cuvettes: {
        ...state.cuvettes,
        [cid]: {
          ...cuv,
          recordedA: reading.displayedA,
          recordedAtNm: state.wavelengthNm,
          recordedArtifacts: reading.artifactCodes,
        },
      },
    };
  }, []);

  const handleModeChange = (nextMode: LabMode) => {
    const nextRunMode: LabRunMode = toLabRunMode(nextMode);
    if (nextRunMode === lab.mode) return;
    labAudio.playClick();
    diagCtx?.setMode(nextRunMode);
    setLab(createInitialUvVisState(nextRunMode));
    setToast(null);
  };

  const handleReset = () => {
    labAudio.playClick();
    setLab(createInitialUvVisState(lab.mode));
    setToast(null);
  };

  const handleToggleLid = (open: boolean) => {
    labAudio.playClick();
    setLab((prev) => {
      if (prev.lidOpen === open) return prev;
      if (!open) {
        const updated = recordCurrentCuvetteOnClose(prev);
        if (updated.chamberCuvetteId && updated.chamberCuvetteId !== 'blank' && updated.chamberCuvetteId !== 'scan') {
          const cuv = updated.cuvettes[updated.chamberCuvetteId];
          if (cuv.recordedA !== null) {
            showToast(
              'success',
              isAr
                ? `سُجّلت قراءة ${cuv.label}: A = ${cuv.recordedA.toFixed(3)}`
                : `Recorded ${cuv.label}: A = ${cuv.recordedA.toFixed(3)}`
            );
          }
        }
        return updated;
      }
      return { ...prev, lidOpen: true };
    });
  };

  const handleZeroPress = () => {
    labAudio.playClick();
    setLab((prev) => {
      const cuv = prev.chamberCuvetteId ? prev.cuvettes[prev.chamberCuvetteId] : null;
      if (!cuv || cuv.id !== 'blank' || cuv.filledMl < 1.2) {
        showToast(
          'warning',
          isAr
            ? 'أدخل خلية الماء المقطّر (Blank) الممتلئة أولاً لتصفير الجهاز.'
            : 'Insert the filled dH₂O Blank cuvette first to zero.'
        );
        return prev;
      }
      if (prev.lidOpen) {
        showToast(
          'warning',
          isAr
            ? 'أغلق غطاء حجرة العيّنة قبل الضغط على ZERO.'
            : 'Close the compartment lid before pressing ZERO.'
        );
        if (!isExam) return prev;
      }
      const nextErrors = [...prev.errorsLog];
      if (!isExam) {
        if (cuv.smudgeOpacity > 0.15) {
          showToast('warning', isAr ? 'امسح البصمة عن Blank بمنديل العدسات أولاً.' : 'Wipe the smudge off Blank first.');
          return prev;
        }
        if (cuv.orientation === 'frosted') {
          showToast('warning', isAr ? 'أدر الخلية بحيث يواجه الوجه الشفاف الحزمة الضوئية.' : 'Rotate Blank so the clear face meets the beam.');
          return prev;
        }
      } else {
        const reading = computeChamberReading(prev, 0);
        for (const code of reading.artifactCodes) {
          if (!nextErrors.some((e) => e.code === code && e.cuvetteId === 'blank')) {
            const d = describeOpticalArtifact(code, 'Blank', 1);
            nextErrors.push({ ...d, id: `${d.id}-blank`, cuvetteId: 'blank' });
          }
        }
      }
      showToast('success', isAr ? 'تم تصفير الجهاز بنجاح (0.000 A).' : 'Spectrometer zeroed on Blank (0.000 A).');
      return {
        ...prev,
        isBlankZeroed: true,
        blankZeroedAtNm: prev.wavelengthNm,
        errorsLog: nextErrors,
      };
    });
  };

  const handleWavelengthChange = (nmRaw: number) => {
    const nm = clampWavelength(nmRaw);
    setLab((prev) => {
      const nextState: UvVisLabState = { ...prev, wavelengthNm: nm };
      // Trace spectrum automatically when S3 scan cuvette is docked with lid shut
      if (
        prev.chamberCuvetteId === 'scan' &&
        prev.cuvettes.scan.filledMl >= 1.2 &&
        !prev.lidOpen
      ) {
        const reading = computeChamberReading(nextState, 0);
        const filtered = prev.spectrumTrace.filter((p) => Math.abs(p.wavelengthNm - nm) >= 3);
        const trace = [...filtered, { wavelengthNm: nm, absorbance: reading.displayedA }];
        const locked = Math.abs(nm - LAMBDA_PEAK_NM) <= 4 ? LAMBDA_PEAK_NM : prev.lockedLambdaNm;
        return { ...nextState, spectrumTrace: trace, lockedLambdaNm: locked };
      }
      return nextState;
    });
  };

  const handleTapBubble = (cid: CuvetteId) => {
    labAudio.playClick();
    setLab((prev) => {
      const cuv = prev.cuvettes[cid];
      if (!cuv || cuv.bubbleCount <= 0) return prev;
      const nextCount = Math.max(0, cuv.bubbleCount - 1);
      if (nextCount === 0) {
        showToast('success', isAr ? `أُزيلت فقاعات الهواء من ${cuv.label}.` : `Air bubbles dislodged from ${cuv.label}.`);
      }
      return {
        ...prev,
        cuvettes: {
          ...prev.cuvettes,
          [cid]: { ...cuv, bubbleCount: nextCount },
        },
      };
    });
  };

  const handleRotateCuvette = (cid: CuvetteId) => {
    labAudio.playClick();
    setLab((prev) => {
      const cuv = prev.cuvettes[cid];
      if (!cuv) return prev;
      const nextOrient = cuv.orientation === 'clear' ? 'frosted' : 'clear';
      showToast(
        nextOrient === 'clear' ? 'success' : 'warning',
        isAr
          ? nextOrient === 'clear'
            ? `وجّهت الوجه الشفاف لخلية ${cuv.label} نحو الحزمة.`
            : `الوجه الخشن لخلية ${cuv.label} يواجه الحزمة حالياً.`
          : nextOrient === 'clear'
            ? `${cuv.label}: clear optical face aligned with beam.`
            : `${cuv.label}: frosted side facing beam.`
      );
      return {
        ...prev,
        cuvettes: {
          ...prev.cuvettes,
          [cid]: { ...cuv, orientation: nextOrient },
        },
      };
    });
  };

  const scrubCuvetteWithTissue = useCallback((pt: SvgCoordinatePoint) => {
    if (tissueLastXRef.current === null) {
      tissueLastXRef.current = pt.x;
      return;
    }
    const dx = Math.abs(pt.x - tissueLastXRef.current);
    tissueLastXRef.current = pt.x;
    if (dx < 2) return;

    const homeMap = CUVETTE_HOME_POS[lab.scene];
    const candidates: Array<{ id: CuvetteId; pos: SvgCoordinatePoint }> = [];
    for (const [id, pos] of Object.entries(homeMap)) {
      if (pos && lab.chamberCuvetteId !== id) {
        candidates.push({ id: id as CuvetteId, pos });
      }
    }
    if (lab.chamberCuvetteId && lab.lidOpen) {
      candidates.push({ id: lab.chamberCuvetteId, pos: CHAMBER_CENTER });
    }

    for (const item of candidates) {
      const dist = Math.hypot(pt.x - item.pos.x, pt.y - (item.pos.y + 34));
      if (dist <= 42) {
        setLab((prev) => {
          const cuv = prev.cuvettes[item.id];
          if (!cuv || cuv.smudgeOpacity <= 0) return prev;
          const nextSmudge = Math.max(0, cuv.smudgeOpacity - dx * 0.025);
          if (nextSmudge === 0 && cuv.smudgeOpacity > 0) {
            showToast('success', isAr ? `تم تنظيف نافذة ${cuv.label} البصرية.` : `Cleaned optical window of ${cuv.label}.`);
          }
          return {
            ...prev,
            cuvettes: {
              ...prev.cuvettes,
              [item.id]: { ...cuv, smudgeOpacity: nextSmudge },
            },
          };
        });
      }
    }
  }, [lab.scene, lab.chamberCuvetteId, lab.lidOpen, isAr, showToast]);

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!activeDrag) return;
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: { width: 390, height: 430 },
    });
    setDragPos(pt);
    if (Math.hypot(pt.x - dragStartRef.current.x, pt.y - dragStartRef.current.y) > 7) {
      dragMovedRef.current = true;
    }

    if (activeDrag.type === 'tissue') {
      scrubCuvetteWithTissue(pt);
      return;
    }

    if (activeDrag.type === 'bottle') {
      const homeMap = CUVETTE_HOME_POS[lab.scene];
      let found: CuvetteId | null = null;
      for (const [cid, pos] of Object.entries(homeMap)) {
        if (!pos || lab.chamberCuvetteId === cid) continue;
        const allowed =
          (lab.scene === 'scene1' && ((activeDrag.id === 'dh2o' && cid === 'blank') || (activeDrag.id === 's3' && cid === 'scan'))) ||
          (lab.scene === 'scene3' && cid === 'dilutedB' && (activeDrag.id === 'dh2o' || activeDrag.id === 'unknownB'));
        if (allowed && Math.hypot(pt.x - pos.x, pt.y - pos.y) <= 52) {
          found = cid as CuvetteId;
          break;
        }
      }
      if (found) {
        setActivePourTarget((prev) =>
          prev?.cuvetteId === found && prev?.bottleId === activeDrag.id
            ? prev
            : { bottleId: activeDrag.id, cuvetteId: found! }
        );
      } else {
        setActivePourTarget(null);
      }
      return;
    }

    if (activeDrag.type === 'cuvette') {
      // Gentle swipe-inversion mixing on capped dilutedB
      const cuv = lab.cuvettes[activeDrag.id];
      if (activeDrag.id === 'dilutedB' && cuv.capped && cuv.mixProgressPct < 100) {
        const swipe = mixSwipeRef.current;
        if (swipe) {
          const d = Math.hypot(pt.x - swipe.lastX, pt.y - swipe.lastY);
          const tilt = Math.max(-70, Math.min(70, (pt.x - swipe.lastX) * 4));
          setMixTiltDeg(tilt);
          if (d > 4) {
            setLab((prev) => {
              const nextPct = Math.min(100, prev.cuvettes.dilutedB.mixProgressPct + d * 0.9);
              if (nextPct >= 100 && prev.cuvettes.dilutedB.mixProgressPct < 100) {
                showToast('success', isAr ? 'تم مزج المحلول المخفف (1:2) تماماً.' : 'Diluted B (1:2) thoroughly mixed!');
              }
              return {
                ...prev,
                cuvettes: {
                  ...prev.cuvettes,
                  dilutedB: { ...prev.cuvettes.dilutedB, mixProgressPct: nextPct },
                },
              };
            });
          }
          mixSwipeRef.current = { id: activeDrag.id, lastX: pt.x, lastY: pt.y };
        }
      }
    }
  };

  const handleSvgPointerUp = () => {
    if (!activeDrag) return;

    if (activeDrag.type === 'cuvette') {
      const cid = activeDrag.id;
      const wasTap = !dragMovedRef.current;

      if (wasTap) {
        // Quick tap on cuvette body dislodges trapped air bubbles!
        if (lab.cuvettes[cid].bubbleCount > 0) {
          handleTapBubble(cid);
        }
      } else {
        const distChamber = Math.hypot(dragPos.x - CHAMBER_CENTER.x, dragPos.y - CHAMBER_CENTER.y);
        if (distChamber <= 58) {
          if (!lab.lidOpen) {
            showToast('warning', isAr ? 'افتح غطاء حجرة العيّنة أولاً!' : 'Open the sample chamber lid first!');
          } else {
            labAudio.playClick();
            setLab((prev) => ({ ...prev, chamberCuvetteId: cid }));
          }
        } else if (lab.chamberCuvetteId === cid && dragPos.y > 180) {
          labAudio.playClick();
          setLab((prev) => ({ ...prev, chamberCuvetteId: null }));
        }
      }
      mixSwipeRef.current = null;
      if (mixDecayTimerRef.current) window.clearTimeout(mixDecayTimerRef.current);
      mixDecayTimerRef.current = window.setTimeout(() => setMixTiltDeg(0), 180);
    }

    setActivePourTarget(null);
    tissueLastXRef.current = null;
    setActiveDrag(null);
    dragMovedRef.current = false;
  };

  const startDrag = (kind: ActiveDragKind, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY, {
      pointerType: e.pointerType,
      fallbackViewBox: { width: 390, height: 430 },
    });
    dragStartRef.current = pt;
    dragMovedRef.current = false;
    setDragPos(pt);
    setActiveDrag(kind);
    if (kind.type === 'tissue') tissueLastXRef.current = pt.x;
    if (kind.type === 'cuvette') mixSwipeRef.current = { id: kind.id, lastX: pt.x, lastY: pt.y };
  };

  const handleSubmitReport = () => {
    labAudio.playClick();
    setLab((prev) => {
      const next = { ...prev, submitted: true };
      const res = evaluateUvVisLab(next);
      onCompleted?.(res.score, res.passed);
      return next;
    });
  };

  // Switch scene cleanly (remove docked cuvette if not part of new scene rack)
  const goToScene = (nextScene: SpectroSceneId) => {
    labAudio.playClick();
    setLab((prev) => {
      const keepChamber = nextScene === 'scene4' ? prev.chamberCuvetteId : null;
      return {
        ...prev,
        scene: nextScene,
        chamberCuvetteId: keepChamber,
        lidOpen: false,
      };
    });
  };

  // Guidance prompt & GhostDragCue target (Training mode ONLY — strictly null ghost in Exam Mode)
  const guidance = useMemo((): {
    stepId: string;
    title: string;
    detail: string;
    ghostFrom?: GhostPoint;
    ghostTo?: GhostPoint;
    ghostAction?: 'drag' | 'tap';
  } => {
    if (isExam) {
      return {
        stepId: 'exam-free',
        title: isAr ? 'وضع الامتحان — حرية كاملة' : 'Exam Mode — Full Freedom',
        detail: isAr
          ? 'نفّذ القياسات بحرية تامة؛ كل خطأ بصري يؤثر كمياً على النتيجة النهائية.'
          : 'Perform all optical steps freely; every artifact quantitatively impacts your QC result.',
      };
    }

    if (lab.scene === 'scene1') {
      const b = lab.cuvettes.blank;
      const sc = lab.cuvettes.scan;
      if (b.filledMl < 2.2) {
        return {
          stepId: 's1-fill-blank',
          title: isAr ? '1. املأ خلية المرجع Blank بالماء المقطّر' : '1. Fill Blank with dH₂O',
          detail: isAr ? 'اسحب قارورة dH₂O فوق خلية Blank حتى تمتلئ إلى 3.0 mL.' : 'Drag the dH₂O bottle over Blank until filled to 3.0 mL.',
          ghostFrom: { x: 102, y: 365 },
          ghostTo: { x: 74, y: 248 },
        };
      }
      if (b.smudgeOpacity > 0.15) {
        return {
          stepId: 's1-wipe-blank',
          title: isAr ? '2. امسح البصمة عن خلية Blank' : '2. Wipe fingerprint off Blank',
          detail: isAr ? 'اسحب منديل العدسات ذهاباً وإياباً فوق النافذة البصرية.' : 'Rub the lint-free tissue back and forth across Blank.',
          ghostFrom: { x: 268, y: 286 },
          ghostTo: { x: 74, y: 280 },
        };
      }
      if (b.orientation === 'frosted') {
        return {
          stepId: 's1-rotate-blank',
          title: isAr ? '3. وجّه الوجه الشفاف لخلية Blank' : '3. Align Blank clear face',
          detail: isAr ? 'انقر مقبض التدوير الدائري أعلى الخلية لإدارة الوجه الشفاف.' : 'Tap/swipe the top rotate handle on Blank to face clear window.',
          ghostFrom: { x: 74, y: 238 },
          ghostTo: { x: 74, y: 238 },
          ghostAction: 'tap',
        };
      }
      if (!lab.isBlankZeroed) {
        if (lab.chamberCuvetteId !== 'blank') {
          if (!lab.lidOpen) {
            return {
              stepId: 's1-open-lid',
              title: isAr ? '4. افتح غطاء حجرة العيّنة' : '4. Open sample compartment lid',
              detail: isAr ? 'انقر أو اسحب غطاء الجهاز للأعلى لفتح الحجرة.' : 'Tap or slide the lid upward to open the chamber.',
              ghostFrom: LID_CLOSED_LIP,
              ghostTo: LID_OPEN_GRIP,
            };
          }
          return {
            stepId: 's1-dock-blank',
            title: isAr ? '5. أدخل خلية Blank في الحجرة' : '5. Insert Blank cuvette',
            detail: isAr ? 'اسحب خلية Blank إلى داخل حجرة العيّنة المفتوحة.' : 'Drag Blank into the open sample chamber.',
            ghostFrom: { x: 74, y: 276 },
            ghostTo: CHAMBER_CENTER,
          };
        }
        if (lab.lidOpen) {
          return {
            stepId: 's1-close-lid',
            title: isAr ? '6. أغلق غطاء حجرة العيّنة' : '6. Close sample compartment lid',
            detail: isAr ? 'انقر أو اسحب مقبض الغطاء المفتوح للأسفل لإغلاق الحجرة.' : 'Tap or drag the open lid grip downward to shut.',
            ghostFrom: LID_OPEN_GRIP,
            ghostTo: LID_CLOSED_LIP,
          };
        }
        return {
          stepId: 's1-zero-pad',
          title: isAr ? '7. اضغط زر ZERO على واجهة الجهاز' : '7. Tap on-device ZERO pad',
          detail: isAr ? 'اضغط لوحة ZERO الزرقاء داخل الجهاز لتصفير القراءة عند 0.000.' : 'Tap the physical ZERO pad on the spectrometer panel.',
          ghostFrom: ZERO_PAD_CENTER,
          ghostTo: ZERO_PAD_CENTER,
          ghostAction: 'tap',
        };
      }
      if (sc.filledMl < 2.2) {
        return {
          stepId: 's1-fill-scan',
          title: isAr ? '8. املأ خلية المسح S3 (0.20 mM)' : '8. Fill scan cuvette S3',
          detail: isAr ? 'اسحب قارورة S3 فوق خلية S3 (Scan) حتى 3.0 mL.' : 'Drag bottle S3 over the scan cuvette until 3.0 mL.',
          ghostFrom: { x: 222, y: 365 },
          ghostTo: { x: 152, y: 248 },
        };
      }
      if (sc.smudgeOpacity > 0.15) {
        return {
          stepId: 's1-wipe-scan',
          title: isAr ? '9. امسح البصمة عن خلية S3' : '9. Wipe smudge off S3',
          detail: isAr ? 'اسحب منديل العدسات فوق S3 لتنظيف نافذتها.' : 'Scrub the tissue across S3 to clear its window.',
          ghostFrom: { x: 268, y: 286 },
          ghostTo: { x: 152, y: 280 },
        };
      }
      if (sc.bubbleCount > 0) {
        return {
          stepId: 's1-bubbles-scan',
          title: isAr ? '10. أزل فقاعات الهواء بالنقر على S3' : '10. Tap S3 to pop air bubbles',
          detail: isAr ? 'انقر مرتين سريعاً على جسم الخلية لإطلاق الفقاعات.' : 'Tap directly on the S3 cuvette body 2–3 times.',
          ghostFrom: { x: 152, y: 280 },
          ghostTo: { x: 152, y: 280 },
          ghostAction: 'tap',
        };
      }
      if (lab.chamberCuvetteId !== 'scan') {
        if (!lab.lidOpen) {
          return {
            stepId: 's1-scan-open-lid',
            title: isAr ? '11. افتح الغطاء لتبديل الخلية بـ S3' : '11. Open lid to swap Blank for S3',
            detail: isAr ? 'انقر أو اسحب غطاء الجهاز للأعلى.' : 'Tap or slide the lid upward.',
            ghostFrom: LID_CLOSED_LIP,
            ghostTo: LID_OPEN_GRIP,
          };
        }
        return {
          stepId: 's1-dock-scan',
          title: isAr ? '12. أدخل خلية S3 في الحجرة' : '12. Dock S3 in chamber',
          detail: isAr ? 'اسحب S3 إلى داخل حجرة القياس.' : 'Drag S3 into the sample slot.',
          ghostFrom: { x: 152, y: 276 },
          ghostTo: CHAMBER_CENTER,
        };
      }
      if (lab.lidOpen) {
        return {
          stepId: 's1-scan-close-lid',
          title: isAr ? '13. أغلق الغطاء لبدء المسح الطيفي' : '13. Close lid to scan spectrum',
          detail: isAr ? 'اسحب الغطاء للأسفل أو انقره قبل تحريك قرص الطول الموجي.' : 'Close the lid before dragging the wavelength dial.',
          ghostFrom: LID_OPEN_GRIP,
          ghostTo: LID_CLOSED_LIP,
        };
      }
      if (lab.lockedLambdaNm === null || Math.abs(lab.wavelengthNm - LAMBDA_PEAK_NM) > LAMBDA_TOLERANCE_NM) {
        return {
          stepId: 's1-dial-peak',
          title: isAr ? '14. اسحب قرص λ حتى الذروة 525 nm' : '14. Dial λ slider to peak 525 nm',
          detail: isAr ? 'راقب تغيّر لون الشعاع وظهور ذروة KMnO₄ عند 525 nm.' : 'Drag 400–700 nm to trace KMnO₄ and lock peak 525 nm.',
          ghostFrom: WAVELENGTH_TRACK_LEFT,
          ghostTo: WAVELENGTH_TRACK_PEAK,
        };
      }
      return {
        stepId: 's1-done',
        title: isAr ? 'اكتملت ذروة 525 nm ✓ انتقل للمعايرة' : 'Peak 525 nm locked ✓ Go to Calibration',
        detail: isAr ? 'اضغط تبويب (2. المعايرة) في الأعلى لقياس القياسيات الخمسة.' : 'Select tab 2 (Calibration) to measure all 5 standards.',
      };
    }

    if (lab.scene === 'scene2') {
      const nextStd = STANDARD_SERIES.find((s) => lab.cuvettes[s.id].recordedA === null);
      if (!nextStd) {
        return {
          stepId: 's2-done',
          title: isAr ? 'اكتمل منحنى المعايرة ✓ انتقل للمجهول' : 'Calibration complete ✓ Go to Unknowns',
          detail: isAr ? 'اضغط تبويب (3. المجهول) لقياس A و B.' : 'Open tab 3 (Unknowns) to analyze Unknown A & B.',
        };
      }
      const c = lab.cuvettes[nextStd.id];
      const pos = CUVETTE_HOME_POS.scene2[nextStd.id]!;
      if (c.smudgeOpacity > 0.15) {
        return {
          stepId: `s2-wipe-${nextStd.id}`,
          title: isAr ? `امسح بصمة ${c.label} بمنديل العدسات` : `Wipe smudge off ${c.label}`,
          detail: isAr ? 'اسحب المنديل الأبيض فوق الخلية قبل قياسها.' : 'Scrub the tissue across the cuvette face.',
          ghostFrom: TISSUE_HOME_POS.scene2,
          ghostTo: { x: pos.x, y: pos.y + 32 },
        };
      }
      if (c.bubbleCount > 0) {
        return {
          stepId: `s2-bubbles-${nextStd.id}`,
          title: isAr ? `انقر ${c.label} لإزالة فقاعات الهواء` : `Tap ${c.label} to pop bubbles`,
          detail: isAr ? 'نقرتان على جسم الخلية لرفع الفقاعات.' : 'Tap the cuvette body to clear bubbles.',
        };
      }
      if (c.orientation === 'frosted') {
        return {
          stepId: `s2-rotate-${nextStd.id}`,
          title: isAr ? `أدر خلية ${c.label} نحو الوجه الشفاف` : `Rotate ${c.label} to clear face`,
          detail: isAr ? 'استخدم مقبض التدوير أعلى الخلية.' : 'Tap the circular rotate handle above the rim.',
        };
      }
      if (lab.chamberCuvetteId === nextStd.id && lab.lidOpen) {
        return {
          stepId: `s2-close-${nextStd.id}`,
          title: isAr ? `أغلق الغطاء لتسجيل ${c.label}` : `Close lid to record ${c.label}`,
          detail: isAr ? 'انقر أو اسحب مقبض الغطاء للأسفل.' : 'Tap or slide the open lid grip down.',
          ghostFrom: LID_OPEN_GRIP,
          ghostTo: LID_CLOSED_LIP,
        };
      }
      if (!lab.lidOpen && lab.chamberCuvetteId !== nextStd.id) {
        return {
          stepId: `s2-open-${nextStd.id}`,
          title: isAr ? `افتح الغطاء لإدخال ${c.label}` : `Open lid to dock ${c.label}`,
          detail: isAr ? 'انقر أو اسحب غطاء الحجرة للأعلى.' : 'Tap or slide the lid upward.',
          ghostFrom: LID_CLOSED_LIP,
          ghostTo: LID_OPEN_GRIP,
        };
      }
      return {
        stepId: `s2-dock-${nextStd.id}`,
        title: isAr ? `قس ${c.label} (${nextStd.concMm.toFixed(2)} mM)` : `Measure ${c.label} (${nextStd.concMm.toFixed(2)} mM)`,
        detail: isAr ? 'اسحب الخلية للحجرة، ثم أغلق الغطاء للتسجيل.' : 'Drag into chamber, then close lid to record.',
        ghostFrom: { x: pos.x, y: pos.y + 28 },
        ghostTo: CHAMBER_CENTER,
      };
    }

    if (lab.scene === 'scene3') {
      const a = lab.cuvettes.unknownA;
      const b = lab.cuvettes.unknownB;
      const d = lab.cuvettes.dilutedB;
      if (a.smudgeOpacity > 0.15) {
        return {
          stepId: 's3-wipe-a',
          title: isAr ? 'امسح البصمة عن المجهول A' : 'Wipe smudge off Unknown A',
          detail: isAr ? 'نظّف النافذة بمنديل العدسات قبل القياس.' : 'Scrub the lint-free tissue over Unknown A.',
          ghostFrom: TISSUE_HOME_POS.scene3,
          ghostTo: { x: 72, y: 278 },
        };
      }
      if (a.recordedA === null) {
        if (lab.chamberCuvetteId === 'unknownA' && lab.lidOpen) {
          return {
            stepId: 's3-close-a',
            title: isAr ? 'أغلق الغطاء لتسجيل المجهول A' : 'Close lid to record Unknown A',
            detail: isAr ? 'انقر أو اسحب مقبض الغطاء للأسفل.' : 'Tap or slide the open lid grip down.',
            ghostFrom: LID_OPEN_GRIP,
            ghostTo: LID_CLOSED_LIP,
          };
        }
        return {
          stepId: 's3-dock-a',
          title: isAr ? 'قس المجهول A (النطاق الخطي)' : 'Measure Unknown A',
          detail: isAr ? 'افتح الغطاء، أدخل Unk A، ثم أغلق الغطاء لتسجيل امتصاصه.' : 'Open lid, dock Unk A, and shut lid to record.',
          ghostFrom: lab.lidOpen ? { x: 72, y: 274 } : LID_CLOSED_LIP,
          ghostTo: lab.lidOpen ? CHAMBER_CENTER : LID_OPEN_GRIP,
        };
      }
      if (b.recordedA === null) {
        if (lab.chamberCuvetteId === 'unknownB' && lab.lidOpen) {
          return {
            stepId: 's3-close-b',
            title: isAr ? 'أغلق الغطاء لتسجيل المجهول B' : 'Close lid to record Unknown B',
            detail: isAr ? 'انقر أو اسحب مقبض الغطاء للأسفل.' : 'Tap or slide the open lid grip down.',
            ghostFrom: LID_OPEN_GRIP,
            ghostTo: LID_CLOSED_LIP,
          };
        }
        return {
          stepId: 's3-dock-b',
          title: isAr ? 'قس المجهول B المركز (فحص تجاوز الخطية)' : 'Measure Undiluted Unknown B',
          detail: isAr ? 'أدخل Unk B وأغلق الغطاء لتتحقق إن كان A > 1.0.' : 'Dock Unk B to verify if A > 1.0 (over-range).',
          ghostFrom: lab.lidOpen ? { x: 158, y: 274 } : LID_CLOSED_LIP,
          ghostTo: lab.lidOpen ? CHAMBER_CENTER : LID_OPEN_GRIP,
        };
      }
      if (d.unknownBMl < 1.4) {
        return {
          stepId: 's3-pour-b',
          title: isAr ? 'أضف 1.5 mL من Unk B لخلية B 1:2' : 'Pour 1.5 mL Unk B into B 1:2',
          detail: isAr ? 'اسحب قارورة Unk B فوق خلية B 1:2.' : 'Drag bottle Unk B over cuvette B 1:2.',
          ghostFrom: { x: 240, y: 365 },
          ghostTo: { x: 246, y: 246 },
        };
      }
      if (d.waterMl < 1.4) {
        return {
          stepId: 's3-pour-w',
          title: isAr ? 'أكمل التخفيف بـ 1.5 mL ماء مقطّر' : 'Add 1.5 mL dH₂O to B 1:2',
          detail: isAr ? 'اسحب قارورة dH₂O فوق خلية B 1:2 ليصبح الحجم 3.0 mL.' : 'Drag dH₂O over B 1:2 to reach 3.0 mL total.',
          ghostFrom: { x: 112, y: 365 },
          ghostTo: { x: 246, y: 246 },
        };
      }
      if (d.mixProgressPct < 98) {
        return {
          stepId: 's3-mix-d',
          title: isAr ? 'امزج خلية B 1:2 بالسحب ذهاباً وإياباً' : 'Swipe B 1:2 to invert & mix',
          detail: isAr ? 'اسحب الخلية المغطاة يميناً ويساراً حتى يتجانس المحلول.' : 'Swipe the capped cuvette gently side-to-side to mix.',
        };
      }
      if (d.smudgeOpacity > 0.15) {
        return {
          stepId: 's3-wipe-d',
          title: isAr ? 'امسح بصمة خلية B 1:2' : 'Wipe smudge off B 1:2',
          detail: isAr ? 'نظّف النافذة بمنديل العدسات.' : 'Scrub tissue across B 1:2.',
          ghostFrom: TISSUE_HOME_POS.scene3,
          ghostTo: { x: 246, y: 278 },
        };
      }
      if (d.recordedA === null) {
        if (lab.chamberCuvetteId === 'dilutedB' && lab.lidOpen) {
          return {
            stepId: 's3-close-d',
            title: isAr ? 'أغلق الغطاء لتسجيل B 1:2' : 'Close lid to record B 1:2',
            detail: isAr ? 'انقر أو اسحب مقبض الغطاء للأسفل.' : 'Tap or slide the open lid grip down.',
            ghostFrom: LID_OPEN_GRIP,
            ghostTo: LID_CLOSED_LIP,
          };
        }
        return {
          stepId: 's3-dock-d',
          title: isAr ? 'قس خلية B 1:2 المخففة' : 'Measure diluted B 1:2',
          detail: isAr ? 'أدخل B 1:2 في الحجرة وأغلق الغطاء للتسجيل الخطي.' : 'Insert B 1:2 and close lid to record clean linear A.',
          ghostFrom: lab.lidOpen ? { x: 246, y: 274 } : LID_CLOSED_LIP,
          ghostTo: lab.lidOpen ? CHAMBER_CENTER : LID_OPEN_GRIP,
        };
      }
      return {
        stepId: 's3-done',
        title: isAr ? 'اكتملت جميع القياسات ✓ انتقل للتقرير' : 'All readings done ✓ Go to Report',
        detail: isAr ? 'افتح تبويب (4. التقرير) لحساب التراكيز وفتح جسر الواقع.' : 'Switch to tab 4 (Report) to submit calculations.',
      };
    }

    return {
      stepId: 's4-report',
      title: isAr ? 'التقرير والانحدار الخطي' : 'Linear Regression & Report',
      detail: isAr
        ? 'احسب ε و [Unknown A] و [Unknown B] الأصلية ثم اعتمد التقرير.'
        : 'Calculate ε, [Unknown A], and undiluted [Unknown B], then submit.',
    };
  }, [isAr, isExam, lab]);

  const activeBottleColor = (id: BottleId) => {
    if (id === 'dh2o') return { fill: '#E0F2FE', stroke: '#0284C7', label: 'dH₂O', wide: false };
    if (id === 's3') return { fill: '#F0ABFC', stroke: '#A21CAF', label: 'S3 • 0.20 mM', wide: true };
    return { fill: '#C026D3', stroke: '#701A75', label: 'Unk B', wide: false };
  };

  const renderBottle = (id: BottleId, x: number, y: number) => {
    const isDragged = activeDrag?.type === 'bottle' && activeDrag.id === id;
    const isPouring = activePourTarget?.bottleId === id;
    const px = isDragged ? dragPos.x : x;
    const py = isDragged ? dragPos.y : y;
    const style = activeBottleColor(id);
    const halfW = style.wide ? 28 : 19;
    const labelHalfW = style.wide ? 25 : 16;

    return (
      <g
        key={id}
        transform={`translate(${px}, ${py}) rotate(${isPouring ? -52 : 0})`}
        data-testid={`bottle-${id}`}
        style={{ touchAction: 'none', userSelect: 'none', cursor: 'grab' }}
        onPointerDown={(e) => startDrag({ type: 'bottle', id }, e)}
      >
        <ellipse cx="0" cy="40" rx={halfW + 4} ry="4" fill="rgba(15,23,42,0.14)" />
        {/* Bottle body */}
        <rect x={-halfW} y="4" width={halfW * 2} height="36" rx="6" fill={style.fill} stroke={style.stroke} strokeWidth="1.8" />
        {/* Neck & cap */}
        <rect x="-7" y="-8" width="14" height="12" rx="2" fill="#FFFFFF" stroke={style.stroke} strokeWidth="1.5" />
        <rect x="-9" y="-12" width="18" height="6" rx="2" fill={style.stroke} />
        {/* Label */}
        <rect x={-labelHalfW} y="13" width={labelHalfW * 2} height="16" rx="3" fill="rgba(255,255,255,0.94)" />
        <text
          x="0"
          y="23.8"
          textAnchor="middle"
          fontSize={style.wide ? '7.0' : '8'}
          fontWeight="900"
          fill="#0F172A"
          direction="ltr"
          style={{ unicodeBidi: 'isolate' }}
        >
          {style.label}
        </text>
        {/* Pouring stream */}
        {isPouring && (
          <line x1="-18" y1="-10" x2="-48" y2="28" stroke={id === 'dh2o' ? '#38BDF8' : '#C026D3'} strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
        )}
      </g>
    );
  };

  const renderSceneCuvettes = () => {
    const map = CUVETTE_HOME_POS[lab.scene];
    return (Object.entries(map) as Array<[CuvetteId, SvgCoordinatePoint]>).map(([cid, home]) => {
      if (lab.chamberCuvetteId === cid) return null;
      const cuv = lab.cuvettes[cid];
      const isDragged = activeDrag?.type === 'cuvette' && activeDrag.id === cid;
      const px = isDragged ? dragPos.x : home.x;
      const py = isDragged ? dragPos.y - 36 : home.y;
      const isPourReceiver = activePourTarget?.cuvetteId === cid;

      return (
        <g key={cid}>
          <OpticalCuvetteSVG
            x={px}
            y={py}
            scale={lab.scene === 'scene2' ? 0.94 : 1.02}
            lang={lang}
            label={cuv.label}
            filledMl={cuv.filledMl}
            concMm={cuv.concMm}
            smudgeOpacity={cuv.smudgeOpacity}
            bubbleCount={cuv.bubbleCount}
            orientation={cuv.orientation}
            capped={cuv.capped}
            tiltDeg={cid === 'dilutedB' ? mixTiltDeg : 0}
            highlight={isPourReceiver || cuv.recordedA !== null}
            selected={isDragged}
            testId={`cuvette-${cid}`}
            onPointerDown={(e) => startDrag({ type: 'cuvette', id: cid }, e)}
            onTapBubble={() => handleTapBubble(cid)}
            onRotateOrientation={() => handleRotateCuvette(cid)}
          />
          {/* Floating live volume counter while pouring */}
          {isPourReceiver && (
            <g transform={`translate(${home.x}, ${home.y - 26})`}>
              <rect x="-28" y="-12" width="56" height="16" rx="6" fill="#0F172A" />
              <text x="0" y="-1" textAnchor="middle" fontSize="8.5" fontWeight="900" fontFamily="monospace" fill="#34D399" direction="ltr">
                {`${cuv.filledMl.toFixed(1)} mL`}
              </text>
            </g>
          )}
          {/* Recorded badge dot */}
          {cuv.recordedA !== null && (
            <g transform={`translate(${home.x}, ${home.y + 88})`}>
              <rect x="-22" y="0" width="44" height="13" rx="4" fill="#DCFCE7" stroke="#16A34A" strokeWidth="0.9" />
              <text x="0" y="9.5" textAnchor="middle" fontSize="7.4" fontWeight="800" fontFamily="monospace" fill="#166534" direction="ltr">
                {cuv.recordedA.toFixed(3)}
              </text>
            </g>
          )}
        </g>
      );
    });
  };

  const chamberCuvetteData = lab.chamberCuvetteId ? lab.cuvettes[lab.chamberCuvetteId] : null;
  const tissueHome = TISSUE_HOME_POS[lab.scene];
  const tissuePos = activeDrag?.type === 'tissue' ? dragPos : tissueHome;

  const badgeTone = (val: boolean) =>
    val ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-600';

  const statusPill = `λ: ${lab.wavelengthNm} nm • A: ${chamberReading.displayedA.toFixed(3)}`;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="uv-vis-beer-lambert-lab"
      data-lab-mode={contextLabMode}
      className={
        isZeroScrollBench
          ? 'h-[100dvh] flex flex-col overflow-hidden bg-slate-50 text-slate-900 select-none safe-area-lab lab-safe-scroll-landscape'
          : 'min-h-screen flex flex-col bg-slate-50 text-slate-900 safe-area-lab'
      }
    >
      {/* Compact Sticky Header + Tabs + Permanently Pinned Banner */}
      <header className="shrink-0 sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 h-11 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onExit}
              aria-label={isAr ? 'العودة إلى المكتبة' : 'Back to library'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isAr ? 'المكتبة' : 'Library'}</span>
            </button>
            <div className="hidden sm:flex items-center gap-1 min-w-0">
              <FlaskConical className="w-4 h-4 text-purple-700 shrink-0" />
              <h1 className="text-sm font-extrabold text-slate-900 whitespace-nowrap truncate">
                {isAr ? 'المطياف الضوئي وقانون بير–لامبرت' : 'UV-Vis & Beer-Lambert'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <LabModeToggle
              labMode={contextLabMode}
              onLabModeChange={handleModeChange}
              compact
              testIdPrefix="uvvis-mode-toggle"
            />
            <button
              type="button"
              data-testid="uvvis-log-btn"
              onClick={() => setLogDrawerOpen((v) => !v)}
              aria-label={isAr ? 'سجل القراءات' : 'Readings Log'}
              className="h-7 px-1.5 sm:px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{isAr ? 'السجل' : 'Log'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLabPadOpen(true)}
              aria-label={isAr ? 'فتح دليل LabPad' : 'Open LabPad'}
              className="w-7 h-7 sm:w-auto sm:h-8 sm:px-2 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">LabPad</span>
            </button>
            <button
              type="button"
              onClick={() => setLang(isAr ? 'en' : 'ar')}
              aria-label={isAr ? 'تبديل اللغة' : 'Switch language'}
              className="h-7 px-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-[10.5px] font-extrabold cursor-pointer shrink-0"
            >
              {isAr ? 'EN' : 'AR'}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
              className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {onRequestTour && (
              <button
                type="button"
                onClick={onRequestTour}
                aria-label={isAr ? 'جولة سريعة' : 'Quick tour'}
                className="hidden sm:inline-flex w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-700 items-center justify-center cursor-pointer shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              data-testid="uvvis-reset-btn"
              onClick={handleReset}
              aria-label={isAr ? 'إعادة ضبط' : 'Reset'}
              className="w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Scene Tabs Row */}
        <div className="max-w-7xl mx-auto px-2 sm:px-4 pb-1 flex items-center gap-1">
          {SCENE_TABS.map((tab) => {
            const active = lab.scene === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`uvvis-tab-${tab.id}`}
                onClick={() => goToScene(tab.id)}
                className={`flex-1 h-7 rounded-lg text-[10.5px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap px-1 ${
                  active
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-purple-50 hover:text-purple-800'
                }`}
              >
                <span dir="ltr" className="font-lab-mono opacity-80">{tab.num}.</span>
                <span className="truncate">{isAr ? tab.ar : tab.en}</span>
              </button>
            );
          })}
        </div>

        {/* Permanently Pinned Step Banner */}
        <PinnedStepBanner
          mode={contextLabMode}
          isAr={isAr}
          tone="purple"
          instruction={
            <span className="truncate">
              {isAr ? renderChemBidi(guidance.title, true) : guidance.title}
            </span>
          }
          rightSlot={
            <span
              dir="ltr"
              className="font-lab-mono tabular-nums text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-slate-900 text-emerald-300 whitespace-nowrap"
            >
              {statusPill}
            </span>
          }
        />
      </header>

      {/* Main Content */}
      <main
        className={
          isZeroScrollBench
            ? 'flex-1 min-h-0 flex flex-col overflow-hidden relative max-w-4xl w-full mx-auto px-2 pt-1.5 pb-1 gap-1'
            : 'flex-1 max-w-4xl w-full mx-auto px-3 sm:px-5 py-4 space-y-4'
        }
      >
        {/* Toast feedback chip (non-blocking) */}
        {toast && (
          <div
            role="status"
            data-testid="uvvis-toast"
            className={`fixed top-[122px] left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full text-[11px] font-extrabold shadow-lg border whitespace-nowrap pointer-events-none ${
              toast.tone === 'success'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : toast.tone === 'warning'
                  ? 'bg-amber-500 text-slate-950 border-amber-600'
                  : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {isAr ? renderChemBidi(toast.text, true) : toast.text}
          </div>
        )}

        {/* SCENES 1–3: ZERO-SCROLL TACTILE BENCH */}
        {isZeroScrollBench ? (
          <>
            {/* Compact Top Plot / Telemetry Strip */}
            <div className="shrink-0 w-full">
              {lab.scene === 'scene1' && (
                <div className="h-[88px] sm:h-[104px] w-full">
                  <BeerLambertChartSVG
                    mode="spectrum"
                    compact
                    lang={lang}
                    currentWavelengthNm={lab.wavelengthNm}
                    spectrumTrace={lab.spectrumTrace}
                    showReferenceCurve={!isExam}
                    testId="scene1-spectrum-chart"
                  />
                </div>
              )}

              {lab.scene === 'scene2' && (
                <div className="h-[92px] sm:h-[108px] w-full">
                  <BeerLambertChartSVG
                    mode="calibration"
                    compact
                    lang={lang}
                    points={calPoints}
                    regression={regression}
                    showNonlinearZone={!isExam}
                    testId="scene2-calibration-chart"
                  />
                </div>
              )}

              {lab.scene === 'scene3' && (
                <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                  {[
                    { id: 'unknownA' as const, label: 'Unk A', c: lab.cuvettes.unknownA },
                    { id: 'unknownB' as const, label: 'Unk B', c: lab.cuvettes.unknownB },
                    { id: 'dilutedB' as const, label: 'B 1:2', c: lab.cuvettes.dilutedB },
                  ].map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border px-2 py-1.5 flex items-center justify-between gap-1 ${
                        item.c.recordedA !== null && item.c.recordedA > 1.0
                          ? 'bg-rose-50 border-rose-300 text-rose-900'
                          : badgeTone(item.c.recordedA !== null)
                      }`}
                    >
                      <span dir="ltr" className="font-extrabold">{item.label}</span>
                      <span dir="ltr" className="font-lab-mono font-black tabular-nums">
                        {item.c.recordedA !== null ? item.c.recordedA.toFixed(3) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive SVG Bench (100% tactile pointer gestures — ZERO action buttons!) */}
            <div className="flex-1 min-h-0 flex flex-col relative rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              {/* Clean properly spaced HTML legend bar — zero RTL/LTR dot-label overlap */}
              <div
                data-testid="uvvis-status-legend"
                className="shrink-0 flex items-center justify-center gap-4 px-2 py-1 border-b border-slate-100 bg-slate-50/90 text-[10.5px] font-bold text-slate-600"
              >
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                  <span>{isAr ? 'بصمة' : 'Smudge'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-600 shrink-0" />
                  <span>{isAr ? 'فقاعة' : 'Bubble'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
                  <span>{isAr ? 'وجه خشن' : 'Frosted'}</span>
                </span>
              </div>

              <svg
                ref={svgRef}
                viewBox="0 0 390 430"
                preserveAspectRatio="xMidYMid meet"
                className="flex-1 min-h-0 w-full block"
                style={{ touchAction: 'none', userSelect: 'none' }}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
                data-testid={`uvvis-bench-svg-${lab.scene}`}
              >
                {/* Clean light lab wall & benchtop */}
                <rect width="390" height="224" fill="#F8FAFC" />
                <rect y="224" width="390" height="206" fill="#F1F5F9" />
                <line x1="0" y1="224" x2="390" y2="224" stroke="#CBD5E1" strokeWidth="2" />

                {/* Benchtop UV-Vis Spectrophotometer */}
                <UvVisSpectrometerSVG
                  x={SPEC_ORIGIN.x}
                  y={SPEC_ORIGIN.y}
                  scale={1.0}
                  lang={lang}
                  wavelengthNm={lab.wavelengthNm}
                  displayedA={chamberReading.displayedA}
                  transmittancePct={chamberReading.transmittancePct}
                  lidOpen={lab.lidOpen}
                  isBlankZeroed={lab.isBlankZeroed}
                  hasChamberCuvette={chamberCuvetteData !== null}
                  chamberCuvette={chamberCuvetteData}
                  hasScatterArtifact={chamberReading.hasScatterArtifact}
                  isOverRange={chamberReading.isOverRange}
                  chamberDropActive={activeDrag?.type === 'cuvette' && lab.lidOpen}
                  highlightLid={
                    !isExam &&
                    ((lab.scene === 'scene1' && !lab.lidOpen && lab.chamberCuvetteId === null) ||
                      (lab.lidOpen && lab.chamberCuvetteId !== null))
                  }
                  highlightZero={!isExam && lab.scene === 'scene1' && !lab.isBlankZeroed && lab.chamberCuvetteId === 'blank' && !lab.lidOpen}
                  highlightDial={!isExam && lab.scene === 'scene1' && lab.isBlankZeroed && lab.chamberCuvetteId === 'scan' && !lab.lidOpen}
                  onToggleLid={handleToggleLid}
                  onZeroPress={handleZeroPress}
                  onWavelengthChange={handleWavelengthChange}
                  onChamberCuvettePointerDown={(e) => {
                    if (lab.chamberCuvetteId) {
                      startDrag({ type: 'cuvette', id: lab.chamberCuvetteId }, e);
                    }
                  }}
                  onTapChamberBubble={() => {
                    if (lab.chamberCuvetteId) handleTapBubble(lab.chamberCuvetteId);
                  }}
                  onRotateChamberCuvette={() => {
                    if (lab.chamberCuvetteId) handleRotateCuvette(lab.chamberCuvetteId);
                  }}
                />

                {/* Cuvette rack base strip */}
                <rect x="20" y="316" width="350" height="14" rx="5" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="1" />

                {/* Scene-specific reagent bottles */}
                {lab.scene === 'scene1' && (
                  <>
                    {renderBottle('dh2o', 102, 358)}
                    {renderBottle('s3', 222, 358)}
                  </>
                )}
                {lab.scene === 'scene3' && (
                  <>
                    {renderBottle('dh2o', 112, 358)}
                    {renderBottle('unknownB', 240, 358)}
                    {/* Diluted B progress mini pill */}
                    <g transform="translate(246, 336)">
                      <rect x="-34" y="0" width="68" height="13" rx="4" fill="#0F172A" />
                      <text x="0" y="9.5" textAnchor="middle" fontSize="6.8" fontWeight="800" fontFamily="monospace" fill="#E2E8F0" direction="ltr">
                        {`B:${lab.cuvettes.dilutedB.unknownBMl.toFixed(1)} W:${lab.cuvettes.dilutedB.waterMl.toFixed(1)}`}
                      </text>
                    </g>
                  </>
                )}

                {/* Draggable Cuvettes (rendered above bottles & rack) */}
                {renderSceneCuvettes()}

                {/* Draggable Lint-Free Optical Wipe */}
                <LintFreeTissueSVG
                  x={tissuePos.x}
                  y={tissuePos.y}
                  scale={activeDrag?.type === 'tissue' ? 1.08 : 0.96}
                  lang={lang}
                  isDragging={activeDrag?.type === 'tissue'}
                  onPointerDown={(e) => startDrag({ type: 'tissue' }, e)}
                  highlight={!isExam && (lab.scene === 'scene1' || lab.scene === 'scene2' || lab.scene === 'scene3') && Object.values(lab.cuvettes).some((c) => c.smudgeOpacity > 0.15)}
                />

                {/* Training-Mode Ghost Drag Cue (strictly null in Exam Mode!) */}
                {!isExam && guidance.ghostFrom && guidance.ghostTo && !activeDrag && (
                  <GhostDragCue
                    active
                    from={guidance.ghostFrom}
                    to={guidance.ghostTo}
                    actionType={guidance.ghostAction ?? 'drag'}
                    idleDelayMs={6000}
                    stepKey={guidance.stepId}
                  />
                )}
              </svg>
            </div>
          </>
        ) : (
          /* SCENE 4: SCROLLABLE REGRESSION, INPUTS, AUTOPSY & REALITY BRIDGE */
          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {isAr
                    ? renderChemBidi('منحنى معايرة بير–لامبرت (KMnO₄ عند 525 nm)', true)
                    : 'Beer-Lambert Calibration Curve (KMnO₄ at 525 nm)'}
                </h2>
                <ChemText className="font-lab-mono text-[11px] font-bold text-purple-800 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-lg">
                  {`m = ${regression.slope.toFixed(3)} mM⁻¹ • R² = ${regression.rSquared.toFixed(4)}`}
                </ChemText>
              </div>
              <div className="h-[220px] sm:h-[250px] w-full">
                <BeerLambertChartSVG
                  mode="calibration"
                  lang={lang}
                  points={reportChartPoints}
                  regression={regression}
                  showNonlinearZone
                  testId="scene4-calibration-chart"
                />
              </div>
            </section>

            {/* Student Analytical Inputs */}
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'إدخال النتائج التحليلية' : 'Analytical Results Submission'}
              </h2>

              <InlineCalcCoach
                mode={contextLabMode}
                lang={lang}
                testId="uvvis-calc-coach"
                title={{
                  ar: 'دليل قانون بير–لامبرت ومعامل التخفيف',
                  en: 'Beer-Lambert & Dilution Factor Guide',
                }}
                formula="A = ε·b·C  |  C_orig = DF × (A − b) / m"
                steps={[
                  {
                    label: { ar: 'معامل الامتصاص المولي (b = 1.00 cm)', en: 'Molar absorptivity (b = 1.00 cm)' },
                    expression: `ε = m × 1000 = ${(regression.slope * 1000).toFixed(0)} M⁻¹cm⁻¹`,
                  },
                  {
                    label: { ar: 'المجهول A (النطاق الخطي)', en: 'Unknown A (linear range)' },
                    expression: `C_A = (A_A − b) / m`,
                  },
                  {
                    label: { ar: 'المجهول B الأصلي (تخفيف 1:2، DF = 2)', en: 'Undiluted Unknown B (1:2, DF = 2)' },
                    expression: `C_B = 2 × (A_dil − b) / m`,
                  },
                ]}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700">
                    {isAr ? renderChemBidi('طول الموجة الأعظمي (nm)', true) : 'Peak Wavelength λ_max (nm)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    data-testid="input-lambda-max"
                    value={lab.inputLambdaNm}
                    onChange={(e) => setLab((prev) => ({ ...prev, inputLambdaNm: e.target.value }))}
                    placeholder="525"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 font-lab-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700">
                    {isAr ? renderChemBidi('معامل الامتصاص المولي ε (M⁻¹cm⁻¹)', true) : 'Experimental ε (M⁻¹cm⁻¹)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    data-testid="input-epsilon"
                    value={lab.inputEpsilonM}
                    onChange={(e) => setLab((prev) => ({ ...prev, inputEpsilonM: e.target.value }))}
                    placeholder="2200"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 font-lab-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700">
                    {isAr ? renderChemBidi('تركيز المجهول A (mM)', true) : '[Unknown A] (mM)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    data-testid="input-unknown-a"
                    value={lab.inputUnknownAMm}
                    onChange={(e) => setLab((prev) => ({ ...prev, inputUnknownAMm: e.target.value }))}
                    placeholder="0.250"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 font-lab-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700">
                    {isAr ? renderChemBidi('تركيز المجهول B الأصلي غير المخفف (mM)', true) : 'Undiluted [Unknown B] (mM)'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    data-testid="input-unknown-b"
                    value={lab.inputUnknownBMm}
                    onChange={(e) => setLab((prev) => ({ ...prev, inputUnknownBMm: e.target.value }))}
                    placeholder="0.720"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 font-lab-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="uvvis-submit-btn"
                  onClick={handleSubmitReport}
                  className="h-9 px-4 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isAr ? 'اعتماد التقرير وفحص الجودة' : 'Submit & Run QC'}</span>
                </button>
              </div>
            </section>

            {/* Post-Lab Quantitative Autopsy */}
            {evaluation && (
              <SpectroPostLabAutopsy
                result={evaluation}
                lang={lang}
                workedCalculations={
                  !evaluation.passed && (
                    <InlineCalcCoach
                      mode={contextLabMode}
                      lang={lang}
                      forceShowPostSubmit
                      defaultExpanded
                      testId="uvvis-autopsy-coach"
                      title={{ ar: 'القيم المرجعية والحل الصحيح', en: 'Reference Values & Worked Solution' }}
                      formula={`ε = ${EPSILON_AT_525_M_INV} M⁻¹cm⁻¹  |  C = (A − b) / m`}
                      steps={[
                        {
                          label: { ar: '[Unknown A] المرجعي', en: 'True [Unknown A]' },
                          expression: `${lab.unknownATrueMm.toFixed(3)} mM`,
                        },
                        {
                          label: { ar: '[Unknown B] الأصلي المرجعي (DF = 2)', en: 'True undiluted [Unknown B] (DF = 2)' },
                          expression: `${lab.unknownBTrueMm.toFixed(3)} mM`,
                        },
                      ]}
                    />
                  )
                }
              />
            )}

            {/* Reality Bridge — STRICTLY rendered inside Scene 4 ONLY! */}
            <SpectroRealityBridgeCard
              lang={lang}
              mode={lab.mode}
              submitted={lab.submitted}
            />
          </div>
        )}
      </main>

      {/* Secondary Recorded Data Overlay Drawer (السجل) */}
      {logDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/35 flex items-end sm:items-center justify-center p-3"
          onClick={() => setLogDrawerOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-4 space-y-2.5"
            onClick={(e) => e.stopPropagation()}
            data-testid="uvvis-log-drawer"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {isAr ? 'سجل الامتصاص الضوئي' : 'Absorbance Readings Log'}
              </h3>
              <button
                type="button"
                onClick={() => setLogDrawerOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 text-xs max-h-[55dvh] overflow-y-auto">
              {[...STANDARD_SERIES.map((s) => ({ label: `${s.label} (${s.concMm.toFixed(2)} mM)`, c: lab.cuvettes[s.id] })),
                { label: 'Unk A', c: lab.cuvettes.unknownA },
                { label: 'Unk B', c: lab.cuvettes.unknownB },
                { label: 'B 1:2', c: lab.cuvettes.dilutedB },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5"
                >
                  <span dir="ltr" className="font-bold text-slate-800">{row.label}</span>
                  <span dir="ltr" className="font-lab-mono font-extrabold text-slate-900 tabular-nums">
                    {row.c.recordedA !== null ? `A = ${row.c.recordedA.toFixed(3)}` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LabPad Modal */}
      <UnifiedLabPadModal
        open={labPadOpen}
        labId="uv-vis-beer-lambert"
        onClose={() => setLabPadOpen(false)}
        mode={lab.mode}
        testId="uvvis-labpad-modal"
      />
    </div>
  );
};

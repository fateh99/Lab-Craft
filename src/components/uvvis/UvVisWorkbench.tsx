import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  CheckCircle2,
  FlaskConical,
  Tablet,
} from 'lucide-react';
import {
  STANDARD_CUVETTE_IDS,
  TARGET_CONC_ERROR_PCT_MAX,
  TARGET_R_SQUARED_MIN,
  UV_VIS_LAMBDA_MAX_NM,
  UvVisCuvetteId,
  UvVisSceneId,
  UvVisSimulationState,
  buildCuvetteSpecs,
  clampWavelengthNm,
  computeLinearRegression,
  computeUnknownConcentrationFromCurve,
  createInitialUvVisState,
  evaluateUvVisRun,
  getStandardReadings,
  isCuvetteWiped,
  isWavelengthAtPeak,
  performBlankCalibration,
  simulateUvVisMeasurement,
} from '../../engine/uvVisEngine';
import { createHistoryState } from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { labAudio } from '../../utils/audio';
import { applyTouchPointerOffset } from '../../utils/kineticPointer';
import { playError, playSuccess } from '../../utils/soundEngine';
import { narrateCue } from '../../utils/voiceNarrator';
import { StudioTopBar } from '../studio/StudioTopBar';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { LensTissueSvg, SpectrophotometerHero } from './SpectrophotometerHero';
import { UvVisCalibrationChart } from './UvVisCalibrationChart';
import { UvVisLabPadModal } from './UvVisLabPadModal';

export interface UvVisWorkbenchProps {
  muted: boolean;
  launchedFromInstruments?: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted?: (score: number, passed: boolean) => void;
}

type ActiveDrag =
  | {
      kind: 'tissue';
      pointerId: number;
      sourceEl: HTMLElement | null;
      x: number;
      y: number;
      lastX: number;
      lastY: number;
      originX: number;
      originY: number;
      grabOffsetX: number;
      grabOffsetY: number;
      thumbLiftY: number;
      tiltDeg: number;
    }
  | {
      kind: 'cuvette';
      cuvetteId: UvVisCuvetteId;
      source: 'dock' | 'cradle' | 'holder';
      startX: number;
      startY: number;
      x: number;
      y: number;
      moved: boolean;
    };

interface TissueSpringBack {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  started: boolean;
}

const TISSUE_TOUCH_LIFT_PX = 22;

export function UvVisWorkbench({
  muted,
  launchedFromInstruments = false,
  onToggleMute,
  onExit,
  onCompleted,
}: UvVisWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const resolvedLabId =
    diagnostics?.labId ??
    (launchedFromInstruments
      ? 'physics-uv-vis-optics'
      : 'uv-vis-calibration-curve');

  const [state, setState] = useState<UvVisSimulationState>(() =>
    createInitialUvVisState()
  );
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [tissueSpringBack, setTissueSpringBack] = useState<TissueSpringBack | null>(null);
  const [hoverZone, setHoverZone] = useState<'cradle' | 'holder' | null>(null);
  const [beamPulseActive, setBeamPulseActive] = useState(false);
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [concInput, setConcInput] = useState('');
  const [toast, setToast] = useState<{
    tone: 'ok' | 'warn' | 'err';
    message: { ar: string; en: string };
  } | null>(null);

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (
      isExamMode ||
      showReport ||
      labPadOpen ||
      drag !== null ||
      tissueSpringBack !== null ||
      state.submittedUnknownConcUgMl !== null
    ) {
      return null;
    }

    if (state.wavelengthNm !== 243) {
      return {
        stepKey: 'uvvis-set-wavelength',
        fromSelector: '[data-testid="uvvis-wavelength-readout"]',
        actionType: 'tap',
        label: isAr ? 'اضبط λ = 243 nm' : 'Set λ = 243 nm',
      };
    }

    if (!state.isBlanked) {
      const blankId = 'blank';
      if (state.holderCuvetteId === blankId) {
        if (!state.lidClosed) {
          return {
            stepKey: 'uvvis-blank-lid',
            fromSelector: '[data-testid="uvvis-lid-toggle"]',
            actionType: 'tap',
            label: isAr ? 'أغلق الغطاء' : 'Close lid',
          };
        }
        return {
          stepKey: 'uvvis-blank-zero',
          fromSelector: '[data-testid="uvvis-zero-btn"]',
          actionType: 'tap',
          label: isAr ? 'صفّر الجهاز ZERO' : 'Press ZERO / BLANK',
        };
      }
      if (state.cradleCuvetteId === blankId) {
        if ((state.wipeProgress.blank ?? 0) < 100) {
          return {
            stepKey: 'uvvis-blank-wipe',
            fromSelector: '[data-testid="uvvis-tool-tissue"]',
            toSelector: `[data-testid="uvvis-cradle-cuvette-${blankId}"]`,
            actionType: 'drag',
            label: isAr ? 'امسح الكوفيت' : 'Wipe cuvette',
          };
        }
        return {
          stepKey: 'uvvis-blank-insert',
          fromSelector: `[data-testid="uvvis-cradle-cuvette-${blankId}"]`,
          toSelector: '[data-testid="uvvis-holder-slot"]',
          actionType: 'drag',
          label: isAr ? 'ضعها بالحامل' : 'Insert in holder',
        };
      }
      return {
        stepKey: 'uvvis-blank-cradle',
        fromSelector: `[data-testid="uvvis-dock-cuvette-${blankId}"]`,
        toSelector: '[data-testid="uvvis-wipe-cradle"]',
        actionType: 'drag',
        label: isAr ? 'انقلها للمسح' : 'Move to cradle',
      };
    }

    const order = ['std-5', 'std-10', 'std-15', 'std-20', 'unknown'] as const;
    const nextId =
      state.scene === 'unknown'
        ? state.readings.unknown
          ? undefined
          : 'unknown'
        : order.find((id) => !state.readings[id]);

    if (nextId) {
      if (state.holderCuvetteId === nextId) {
        if (!state.lidClosed) {
          return {
            stepKey: `uvvis-lid-${nextId}`,
            fromSelector: '[data-testid="uvvis-lid-toggle"]',
            actionType: 'tap',
            label: isAr ? 'أغلق الغطاء' : 'Close lid',
          };
        }
        return {
          stepKey: `uvvis-read-${nextId}`,
          fromSelector: '[data-testid="uvvis-read-btn"]',
          actionType: 'tap',
          label: isAr ? 'اقرأ الامتصاصية' : 'Read absorbance',
        };
      }
      if (state.cradleCuvetteId === nextId) {
        if ((state.wipeProgress[nextId] ?? 0) < 100) {
          return {
            stepKey: `uvvis-wipe-${nextId}`,
            fromSelector: '[data-testid="uvvis-tool-tissue"]',
            toSelector: `[data-testid="uvvis-cradle-cuvette-${nextId}"]`,
            actionType: 'drag',
            label: isAr ? 'امسح الكوفيت' : 'Wipe cuvette',
          };
        }
        return {
          stepKey: `uvvis-insert-${nextId}`,
          fromSelector: `[data-testid="uvvis-cradle-cuvette-${nextId}"]`,
          toSelector: '[data-testid="uvvis-holder-slot"]',
          actionType: 'drag',
          label: isAr ? 'ضعها بالحامل' : 'Insert in holder',
        };
      }
      return {
        stepKey: `uvvis-cradle-${nextId}`,
        fromSelector: `[data-testid="uvvis-dock-cuvette-${nextId}"]`,
        toSelector: '[data-testid="uvvis-wipe-cradle"]',
        actionType: 'drag',
        label: isAr ? 'انقلها للمسح' : 'Move to cradle',
      };
    }

    if (state.scene !== 'unknown') {
      const tabId = 'unknown';
      return {
        stepKey: 'uvvis-to-unknown',
        fromSelector: `[data-testid="uvvis-scene-tab-${tabId}"]`,
        actionType: 'tap',
        label: isAr ? 'إلى العينة المجهولة' : 'To Unknown',
      };
    }
    if (!concInput.trim()) {
      return {
        stepKey: 'uvvis-input-conc',
        fromSelector: '[data-testid="uvvis-unknown-conc-input"]',
        actionType: 'tap',
        label: isAr ? 'أدخل التركيز' : 'Enter concentration',
      };
    }
    return {
      stepKey: 'uvvis-confirm-grade',
      fromSelector: '[data-testid="uvvis-confirm-grade-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Confirm & grade',
    };
  }, [isExamMode, showReport, labPadOpen, drag, tissueSpringBack, isAr, state, concInput]);

  const cradleRef = useRef<HTMLDivElement | null>(null);
  const holderRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;
  const beamTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const springTimerRef = useRef<number | null>(null);
  const completedReportedRef = useRef(false);

  const specs = useMemo(
    () => buildCuvetteSpecs(state.unknownTrueConcUgMl),
    [state.unknownTrueConcUgMl]
  );

  const standardReadings = useMemo(() => getStandardReadings(state), [state]);
  const regression = useMemo(
    () => computeLinearRegression(standardReadings),
    [standardReadings]
  );
  const unknownReading = state.readings.unknown ?? null;
  const autoUnknownConc = useMemo(
    () =>
      unknownReading && regression.valid
        ? computeUnknownConcentrationFromCurve(unknownReading.absorbance, regression)
        : null,
    [unknownReading, regression]
  );

  // Sync confirmation input cleanly when unknown reading updates
  useEffect(() => {
    if (autoUnknownConc !== null) {
      setConcInput(autoUnknownConc.toFixed(2));
    }
  }, [autoUnknownConc]);

  const showFeedback = useCallback(
    (tone: 'ok' | 'warn' | 'err', ar: string, en: string) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ tone, message: { ar, en } });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  const triggerBeamPulse = useCallback(() => {
    if (beamTimerRef.current !== null) {
      window.clearTimeout(beamTimerRef.current);
    }
    setBeamPulseActive(true);
    beamTimerRef.current = window.setTimeout(() => {
      setBeamPulseActive(false);
    }, 650);
  }, []);

  // Cleanup timers and Web Audio loops on unmount
  useEffect(() => {
    return () => {
      if (beamTimerRef.current !== null) window.clearTimeout(beamTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (springTimerRef.current !== null) window.clearTimeout(springTimerRef.current);
      labAudio.stopAllLoops();
    };
  }, []);

  // Multi-level History API back stack
  useEffect(() => {
    window.history.pushState(createHistoryState(1, 'uvvis_scene'), '');
  }, []);

  useEffect(() => {
    const handlePop = () => {
      if (showReport) {
        setShowReport(false);
        return;
      }
      if (labPadOpen) {
        setLabPadOpen(false);
        return;
      }
      if (state.scene === 'unknown') {
        setState((prev) => ({ ...prev, scene: 'calibration' }));
        return;
      }
      if (state.scene === 'calibration') {
        setState((prev) => ({ ...prev, scene: 'setup' }));
        return;
      }
      labAudio.stopAllLoops();
      onExit();
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [labPadOpen, onExit, showReport, state.scene]);

  const handleBackNavigation = useCallback(() => {
    if (showReport) {
      setShowReport(false);
      return;
    }
    if (labPadOpen) {
      setLabPadOpen(false);
      return;
    }
    if (state.scene === 'unknown') {
      setState((prev) => ({ ...prev, scene: 'calibration' }));
      return;
    }
    if (state.scene === 'calibration') {
      setState((prev) => ({ ...prev, scene: 'setup' }));
      return;
    }
    labAudio.stopAllLoops();
    onExit();
  }, [labPadOpen, onExit, showReport, state.scene]);

  const handleReset = useCallback(() => {
    completedReportedRef.current = false;
    diagnostics?.resetDiagnostics();
    setShowReport(false);
    setLabPadOpen(false);
    setConcInput('');
    setState(createInitialUvVisState());
    showFeedback(
      'ok',
      'تمت إعادة ضبط المطياف وتوليد عينة مجهولة جديدة.',
      'Spectrophotometer reset with a fresh unknown concentration.'
    );
  }, [showFeedback, diagnostics]);

  const handleStepWavelength = useCallback((deltaNm: number) => {
    setState((prev) => ({
      ...prev,
      wavelengthNm: clampWavelengthNm(prev.wavelengthNm + deltaNm),
    }));
  }, []);

  const handleToggleLid = useCallback(() => {
    setState((prev) => {
      const nextClosed = !prev.lidClosed;
      return {
        ...prev,
        lidClosed: nextClosed,
        lastStrayLightAlarm: nextClosed ? false : prev.lastStrayLightAlarm,
      };
    });
  }, []);

  const handlePressZeroBlank = useCallback(() => {
    triggerBeamPulse();
    setState((prev) => {
      const res = performBlankCalibration(prev);
      if (res.status === 'need_blank_cuvette') {
        if (shouldShowAlert) {
          playError();
          showFeedback(
            'warn',
            'أدخل كيوفيت المحلول المرجعي (Blank) داخل الحجرة أولاً ثم اضغط ZERO / BLANK.',
            'Insert the Blank solvent cuvette into the holder before pressing ZERO / BLANK.'
          );
        }
        return prev;
      }
      if (res.status === 'lid_open') {
        logMistakeByCode?.('stray-light-lid-open', {
          severity: 'major',
          stepNumber: 1,
          whatWentWrong: {
            ar: 'تم تصفير الجهاز (ZERO / BLANK) وغطاء حجرة الكيوفيت مفتوح.',
            en: 'Zero baseline (ZERO / BLANK) was pressed while the sample chamber lid was open.',
          },
          whyThisHappened: {
            ar: 'دخول الضوء المحيط إلى الكاشف يفسد نقطة الصفر 0.000 Abs ويحرّف جميع قياسات التركيز.',
            en: 'Ambient room light hitting the detector corrupts the 0.000 Abs zero baseline.',
          },
          whatIsCorrect: {
            ar: 'أغلق غطاء الحجرة المظلمة دائماً قبل الضغط على ZERO / BLANK أو READ.',
            en: 'Always shut the dark sample compartment lid before pressing ZERO / BLANK or READ.',
          },
        });
        if (shouldShowAlert) {
          playError();
          showFeedback(
            'err',
            'خطأ ضوء شارد محيطي! أغلق غطاء الحجرة قبل التصفير (ZERO / BLANK).',
            'Ambient Stray Light Error! Close the dark compartment lid before zeroing.'
          );
        }
        return res.nextState;
      }
      if (res.status === 'unwiped_warning') {
        logMistakeByCode?.('dirty-cuvette-fingerprints', { stepNumber: 1 });
        if (shouldShowAlert) {
          showFeedback(
            'warn',
            'تم التصفير (0.000 Abs) — تنبيه: لم تمسح وجه كيوفيت Blank بورق العدسات.',
            'Zeroed (0.000 Abs) — Note: Blank cuvette optical faces were not wiped.'
          );
        } else {
          playSuccess();
          showFeedback(
            'ok',
            'تم تصفير المطياف (0.000 Abs)!',
            'Baseline zeroed (0.000 Abs)!'
          );
        }
      } else {
        playSuccess();
        showFeedback(
          'ok',
          'تم تصفير المطياف بنجاح (0.000 Abs)! قس الآن المحاليل القياسية (5–20 µg/mL).',
          'Baseline zeroed cleanly (0.000 Abs)! Now measure the 4 standards (5–20 µg/mL).'
        );
      }
      return {
        ...res.nextState,
        scene: prev.scene === 'setup' ? 'calibration' : prev.scene,
      };
    });
  }, [showFeedback, triggerBeamPulse, shouldShowAlert, logMistakeByCode]);

  const handlePressRead = useCallback(() => {
    triggerBeamPulse();
    setState((prev) => {
      const id = prev.holderCuvetteId;
      if (!id) {
        playError();
        showFeedback(
          'warn',
          'اسحب كيوفيت داخل حجرة العينة أولاً قبل الضغط على قياس (READ).',
          'Insert a cuvette into the sample chamber before pressing READ.'
        );
        return prev;
      }

      if (id === 'blank') {
        const reading = simulateUvVisMeasurement(prev, 'blank');
        if (reading.strayLightError) {
          playError();
          showFeedback(
            'err',
            'خطأ ضوء شارد! أغلق غطاء حجرة العينة أولاً.',
            'Ambient Stray Light Error! Close the compartment lid first.'
          );
        } else if (!prev.isBlanked) {
          showFeedback(
            'warn',
            `قراءة Blank قبل التصفير: ${reading.absorbance.toFixed(3)} Abs — اضغط ZERO / BLANK لتصفيره.`,
            `Unblanked Blank reads ${reading.absorbance.toFixed(3)} Abs — press ZERO / BLANK to zero.`
          );
        } else {
          showFeedback(
            'ok',
            `قراءة المحلول المرجعي Blank: ${reading.absorbance.toFixed(3)} Abs.`,
            `Blank Solvent Absorbance: ${reading.absorbance.toFixed(3)} Abs.`
          );
        }
        return {
          ...prev,
          lastLcdAbsorbance: reading.absorbance,
          lastStrayLightAlarm: reading.strayLightError,
          strayLightAttempts:
            prev.strayLightAttempts + (reading.strayLightError ? 1 : 0),
        };
      }

      const reading = simulateUvVisMeasurement(prev, id);
      const nextReadings = { ...prev.readings, [id]: reading };
      const measuredStdCount = STANDARD_CUVETTE_IDS.filter(
        (sid) => Boolean(nextReadings[sid])
      ).length;

      if (reading.strayLightError) {
        logMistakeByCode?.('stray-light-lid-open', {
          severity: 'critical',
          stepNumber: 1,
          whatWentWrong: {
            ar: 'تم القياس وغطاء حجرة الكيوفيت مفتوحاً (تسرب ضوء شارد محيطي).',
            en: 'Absorbance was read with the dark sample compartment lid open (stray light error).',
          },
          whyThisHappened: {
            ar: 'الضوء الغرفي يدخل إلى الكاشف الضوئي فيرفع شدة الضوء المقاسة ويخفض الامتصاصية المحسوبة.',
            en: 'Ambient room light strikes the photodiode, corrupting transmittance and absorbance values.',
          },
          whatIsCorrect: {
            ar: 'أغلق غطاء حجرة الكيوفيت تماماً قبل التصفير ZERO وقبل قراءة كل عينة READ.',
            en: 'Always close the sample compartment lid tightly before pressing ZERO or READ.',
          },
        });
        if (shouldShowAlert) {
          playError();
          showFeedback(
            'err',
            'خطأ ضوء شارد محيطي (الغطاء مفتوح)! أغلق الغطاء وأعد القياس.',
            'Ambient Stray Light Error (Lid Open)! Close the lid and re-measure.'
          );
        }
      } else if (reading.smudgeError) {
        logMistakeByCode?.('dirty-cuvette-fingerprints');
        if (shouldShowAlert) {
          showFeedback(
            'warn',
            `Abs = ${reading.absorbance.toFixed(3)} — تنبيه: الكيوفيت غير ممسوح (+0.18 Abs تشتت بصمة)!`,
            `Abs = ${reading.absorbance.toFixed(3)} — Warning: Unwiped cuvette (+0.18 Abs smudge scatter)!`
          );
        }
      } else if (reading.offPeakError) {
        logMistakeByCode?.('wrong-wavelength');
        if (shouldShowAlert) {
          showFeedback(
            'warn',
            `Abs = ${reading.absorbance.toFixed(3)} عند ${prev.wavelengthNm} nm — حساسية منخفضة (اضبط 243 nm).`,
            `Abs = ${reading.absorbance.toFixed(3)} at ${prev.wavelengthNm} nm — low sensitivity (set 243 nm).`
          );
        }
      } else if (!prev.isBlanked) {
        logMistakeByCode?.('missed-blank-zero');
        if (shouldShowAlert) {
          showFeedback(
            'warn',
            `Abs = ${reading.absorbance.toFixed(3)} — تنبيه: لم يُصفَّر Blank (+0.12 Abs انزياح)!`,
            `Abs = ${reading.absorbance.toFixed(3)} — Warning: Unblanked baseline (+0.12 Abs offset)!`
          );
        }
      } else {
        playSuccess();
        if (id === 'unknown') {
          showFeedback(
            'ok',
            `امتصاصية العينة المجهولة = ${reading.absorbance.toFixed(3)} Abs — تحقق من التركيز المحسوب أدناه.`,
            `Unknown Absorbance = ${reading.absorbance.toFixed(3)} Abs — confirm calculated concentration below.`
          );
        } else if (measuredStdCount === 4) {
          showFeedback(
            'ok',
            `اكتمل منحنى المعايرة (4/4 قياسيات)! انتقل الآن لقياس العينة المجهولة.`,
            `All 4 standards measured! Proceed to measure the Unknown Sample.`
          );
        } else {
          showFeedback(
            'ok',
            `تم تسجيل القياسي (${reading.concentrationUgMl} µg/mL): Abs = ${reading.absorbance.toFixed(3)}`,
            `Recorded ${reading.concentrationUgMl} µg/mL standard: Abs = ${reading.absorbance.toFixed(3)}`
          );
        }
      }

      // Smooth scene auto-progression when ready
      let nextScene = prev.scene;
      if (id === 'unknown') {
        nextScene = 'unknown';
      } else if (prev.scene === 'setup') {
        nextScene = 'calibration';
      }

      return {
        ...prev,
        scene: nextScene,
        readings: nextReadings,
        lastLcdAbsorbance: reading.absorbance,
        lastStrayLightAlarm: reading.strayLightError,
        strayLightAttempts:
          prev.strayLightAttempts + (reading.strayLightError ? 1 : 0),
      };
    });
  }, [showFeedback, triggerBeamPulse]);

  const pointInRect = (x: number, y: number, rect: DOMRect | undefined, pad = 20) => {
    if (!rect) return false;
    return (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    );
  };

  // Hands-on global pointer drag handlers (Lens Tissue wiping + Cuvette dragging)
  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      e.preventDefault();
      const cradleRect = cradleRef.current?.getBoundingClientRect();
      const holderRect = holderRef.current?.getBoundingClientRect();

      if (current.kind === 'tissue') {
        if (e.pointerId !== current.pointerId) return;
        const x = e.clientX - current.grabOffsetX;
        const y = e.clientY - current.grabOffsetY - current.thumbLiftY;
        const overCradle = pointInRect(x, y, cradleRect, 24);
        const overHolder = pointInRect(x, y, holderRect, 20);
        setHoverZone(overCradle ? 'cradle' : overHolder ? 'holder' : null);

        const dx = x - current.lastX;
        const dist = Math.hypot(dx, y - current.lastY);
        const targetTilt =
          Math.abs(dx) > 0.4
            ? Math.max(-10, Math.min(10, dx * 1.45))
            : current.tiltDeg * 0.85;
        const nextTilt = Number(
          (current.tiltDeg * 0.45 + targetTilt * 0.55).toFixed(2)
        );

        if ((overCradle || overHolder) && dist > 3) {
          setState((prev) => {
            const targetId = overCradle
              ? prev.cradleCuvetteId
              : !prev.lidClosed
                ? prev.holderCuvetteId
                : null;
            if (!targetId) return prev;
            const currentPct = prev.wipeProgress[targetId] ?? 0;
            if (currentPct >= 100) return prev;
            const nextPct = Math.min(100, currentPct + dist * 0.9);
            if (nextPct >= 100 && currentPct < 100) {
              labAudio.playClick();
            }
            return {
              ...prev,
              wipeProgress: {
                ...prev.wipeProgress,
                [targetId]: Number(nextPct.toFixed(1)),
              },
            };
          });
        }

        setDrag((prev) =>
          prev && prev.kind === 'tissue'
            ? { ...prev, x, y, lastX: x, lastY: y, tiltDeg: nextTilt }
            : prev
        );
      } else {
        const pt = applyTouchPointerOffset(e.clientX, e.clientY, e.pointerType);
        const moved =
          current.moved ||
          Math.hypot(pt.x - current.startX, pt.y - current.startY) > 8;
        const overHolder = pointInRect(pt.x, pt.y, holderRect, 20);
        const overCradle = pointInRect(pt.x, pt.y, cradleRect, 20);
        setHoverZone(overHolder ? 'holder' : overCradle ? 'cradle' : null);
        setDrag((prev) =>
          prev && prev.kind === 'cuvette'
            ? { ...prev, x: pt.x, y: pt.y, moved }
            : prev
        );
      }
    };

    const handleUp = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const cradleRect = cradleRef.current?.getBoundingClientRect();
      const holderRect = holderRef.current?.getBoundingClientRect();

      if (current.kind === 'tissue') {
        if (e.pointerId !== current.pointerId) return;
        try {
          current.sourceEl?.releasePointerCapture(e.pointerId);
        } catch {
          // ignore if capture already released
        }
        const dropX = current.x;
        const dropY = current.y;
        if (pointInRect(dropX, dropY, cradleRect, 24)) {
          // Ensure gentle wipe completion on release over cradle if near done
          setState((prev) => {
            const id = prev.cradleCuvetteId;
            if (!id) return prev;
            const prevPct = prev.wipeProgress[id] ?? 0;
            const nextPct = Math.min(100, prevPct + 35);
            if (nextPct >= 100 && prevPct < 100) {
              playSuccess();
              showFeedback(
                'ok',
                'تم مسح الأوجه الشفافة للكيوفيت بنجاح — اسحبها الآن داخل حجرة المطياف.',
                'Optical faces wiped clean — now drag the cuvette into the sample chamber.'
              );
            }
            return {
              ...prev,
              wipeProgress: { ...prev.wipeProgress, [id]: nextPct },
            };
          });
        }

        // Smooth 180ms spring-back of the real folded tissue to its dock slot
        if (springTimerRef.current !== null) {
          window.clearTimeout(springTimerRef.current);
        }
        setTissueSpringBack({
          fromX: dropX,
          fromY: dropY,
          toX: current.originX,
          toY: current.originY,
          started: false,
        });
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setTissueSpringBack((prev) =>
              prev ? { ...prev, started: true } : null
            );
          });
        });
        springTimerRef.current = window.setTimeout(() => {
          setTissueSpringBack(null);
        }, 185);
      } else {
        const pt = applyTouchPointerOffset(e.clientX, e.clientY, e.pointerType);
        const overHolder = pointInRect(pt.x, pt.y, holderRect, 24);
        const overCradle = pointInRect(pt.x, pt.y, cradleRect, 24);

        if (overHolder) {
          setState((prev) => {
            if (prev.lidClosed) {
              playError();
              showFeedback(
                'warn',
                'افتح غطاء حجرة العينة أولاً لإدخال الكيوفيت.',
                'Open the sample compartment lid first to insert the cuvette.'
              );
              return prev;
            }
            labAudio.playClick();
            const isClean = isCuvetteWiped(prev.wipeProgress, current.cuvetteId);
            if (!isClean) {
              if (shouldShowAlert) {
                showFeedback(
                  'warn',
                  'تم إدخال الكيوفيت دون مسح البصمات — اسحب ورق العدسات لمسحها أو أغلق الغطاء للقياس.',
                  'Cuvette inserted unwiped — wipe fingerprints first or close lid to measure.'
                );
              }
            } else {
              showFeedback(
                'ok',
                'تم إدخال الكيوفيت النظيف — أغلق غطاء الحجرة ثم اضغط ZERO أو قياس (READ).',
                'Clean cuvette inserted — close the dark lid, then press ZERO or READ.'
              );
            }
            return {
              ...prev,
              holderCuvetteId: current.cuvetteId,
              cradleCuvetteId:
                prev.cradleCuvetteId === current.cuvetteId ? null : prev.cradleCuvetteId,
              scene: current.cuvetteId === 'unknown' ? 'unknown' : prev.scene,
            };
          });
        } else if (overCradle) {
          labAudio.playClick();
          setState((prev) => ({
            ...prev,
            cradleCuvetteId: current.cuvetteId,
            holderCuvetteId:
              prev.holderCuvetteId === current.cuvetteId ? null : prev.holderCuvetteId,
            scene: current.cuvetteId === 'unknown' ? 'unknown' : prev.scene,
          }));
        } else if (current.source === 'holder') {
          // Dragged out of holder back to bench
          labAudio.playClick();
          setState((prev) => ({
            ...prev,
            holderCuvetteId: null,
          }));
        }
      }

      setDrag(null);
      setHoverZone(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [Boolean(drag), showFeedback, shouldShowAlert]);

  const startDragTissue = (e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    const sourceEl = e.currentTarget;
    const rect = sourceEl.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const thumbLiftY = e.pointerType === 'touch' ? TISSUE_TOUCH_LIFT_PX : 0;
    const grabOffsetX = e.clientX - originX;
    const grabOffsetY = e.clientY - originY;
    const x = e.clientX - grabOffsetX;
    const y = e.clientY - grabOffsetY - thumbLiftY;

    try {
      sourceEl.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events without active pointer
    }

    if (springTimerRef.current !== null) {
      window.clearTimeout(springTimerRef.current);
      setTissueSpringBack(null);
    }

    labAudio.playClick();
    setDrag({
      kind: 'tissue',
      pointerId: e.pointerId,
      sourceEl,
      x,
      y,
      lastX: x,
      lastY: y,
      originX,
      originY,
      grabOffsetX,
      grabOffsetY,
      thumbLiftY,
      tiltDeg: 0,
    });
  };

  const startDragCuvette = (
    cuvetteId: UvVisCuvetteId,
    source: 'dock' | 'cradle' | 'holder',
    e: React.PointerEvent
  ) => {
    e.preventDefault();
    labAudio.playClick();
    const pt = applyTouchPointerOffset(e.clientX, e.clientY, e.pointerType);
    setDrag({
      kind: 'cuvette',
      cuvetteId,
      source,
      startX: pt.x,
      startY: pt.y,
      x: pt.x,
      y: pt.y,
      moved: false,
    });
  };

  const handleConfirmAndEvaluate = () => {
    const parsed = Number.parseFloat(concInput);
    const submittedVal = Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : autoUnknownConc;
    const finalState: UvVisSimulationState = {
      ...state,
      submittedUnknownConcUgMl: submittedVal,
    };
    setState(finalState);
    const result = evaluateUvVisRun(finalState);

    if (!result.sop.blankedOk) logMistakeByCode?.('missed-blank-zero');
    if (!result.sop.wipingOk) logMistakeByCode?.('dirty-cuvette-fingerprints');
    if (!result.sop.wavelengthOk) logMistakeByCode?.('wrong-wavelength');

    if (result.passed) {
      playSuccess();
      void narrateCue('verdict_uvvis_pass', lang);
    } else {
      playError();
      void narrateCue('verdict_uvvis_fail', lang);
    }

    if (!completedReportedRef.current && onCompleted) {
      completedReportedRef.current = true;
      onCompleted(result.accuracyScore, result.passed);
    }

    window.history.pushState(
      createHistoryState(3, 'uvvis_overlay', { overlay: 'report' }),
      ''
    );
    setShowReport(true);
  };

  useEffect(() => {
    if (resolvedLabId === 'physics-uv-vis-optics') {
      if (isWavelengthAtPeak(state.wavelengthNm)) {
        markStepDone?.('scan-lambda-max');
      }
      if (state.isBlanked) {
        markStepDone?.('zero-blank-optical');
      }
      if (standardReadings.length >= 4 && unknownReading) {
        markStepDone?.('compute-absorptivity');
      }
    } else {
      if (isWavelengthAtPeak(state.wavelengthNm) && state.isBlanked) {
        markStepDone?.('set-lambda-and-blank');
      }
      if (standardReadings.length >= 4) {
        markStepDone?.('measure-standards-series');
      }
      if (unknownReading) {
        markStepDone?.('measure-unknown-and-solve');
      }
    }
  }, [
    resolvedLabId,
    state.wavelengthNm,
    state.isBlanked,
    standardReadings.length,
    unknownReading,
    markStepDone,
  ]);

  const evaluation = useMemo(() => evaluateUvVisRun(state), [state]);

  // Dynamic top objective guidance pill
  const goalText = useMemo(() => {
    if (state.scene === 'setup') {
      if (!isWavelengthAtPeak(state.wavelengthNm)) {
        return isAr
          ? `اضبط الطول الموجي على λmax = ${UV_VIS_LAMBDA_MAX_NM} nm باستخدام ▲ / ▼`
          : `Set monochromator wavelength to λmax = ${UV_VIS_LAMBDA_MAX_NM} nm with ▲ / ▼`;
      }
      if (state.cradleCuvetteId && !isCuvetteWiped(state.wipeProgress, state.cradleCuvetteId)) {
        return isAr
          ? 'اسحب ورق العدسات فوق الكيوفيت لمسح البصمات ثم أدخلها في الحجرة'
          : 'Drag Lens Tissue across the cuvette faces to wipe smudges, then load into chamber';
      }
      if (!state.holderCuvetteId) {
        return isAr
          ? 'اسحب الكيوفيت الممسوحة داخل حجرة العينة ثم أغلق الغطاء'
          : 'Drag the wiped cuvette into the optical chamber, then close the dark lid';
      }
      if (!state.lidClosed) {
        return isAr
          ? 'أغلق غطاء حجرة العينة لمنع الضوء الشارد ثم اضغط ZERO / BLANK'
          : 'Close the dark compartment lid to block stray light, then press ZERO / BLANK';
      }
      return isAr
        ? 'اضغط ZERO / BLANK لتصفير المطياف عند 0.000 Abs'
        : 'Press ZERO / BLANK to zero the baseline at 0.000 Abs';
    }
    if (state.scene === 'calibration') {
      if (!state.isBlanked) {
        return isAr
          ? 'صفّر الجهاز أولاً بمحلول Blank (ZERO / BLANK) قبل قياس القياسيات'
          : 'Zero the instrument with Blank (ZERO / BLANK) before measuring standards';
      }
      if (standardReadings.length < 4) {
        return isAr
          ? `قس المحاليل القياسية (${standardReadings.length}/4): امسح، أدخل، أغلق الغطاء، واضغط READ`
          : `Measure standards (${standardReadings.length}/4): wipe, insert, close lid, press READ`;
      }
      return isAr
        ? 'اكتمل منحنى المعايرة — انتقل لقياس العينة المجهولة (?)'
        : 'Calibration curve complete — switch to Unknown Sample (?)';
    }
    if (!unknownReading) {
      return isAr
        ? 'امسح كيوفيت العينة المجهولة (?) وأدخلها وأغلق الغطاء ثم اضغط قياس (READ)'
        : 'Wipe & load the Unknown Sample (?) cuvette, close lid, and press READ';
    }
    return isAr
      ? 'تحقق من التركيز المحسوب C = (A − b) / m وأكّد النتيجة لعرض التقرير'
      : 'Verify C = (A − b) / m on your curve and confirm to grade your assay';
  }, [
    isAr,
    standardReadings.length,
    state.cradleCuvetteId,
    state.holderCuvetteId,
    state.isBlanked,
    state.lidClosed,
    state.scene,
    state.wavelengthNm,
    state.wipeProgress,
    unknownReading,
  ]);

  // Comparison rows & diagnoses for standardized StudioResultModal
  const reportRows: StudioComparisonRow[] = useMemo(() => {
    const calcStr =
      evaluation.calculatedConcUgMl !== null
        ? `${evaluation.calculatedConcUgMl.toFixed(2)} µg/mL (${evaluation.percentError?.toFixed(1)}% err)`
        : isAr
          ? 'غير مقاسة'
          : 'Not measured';
    const stdWavelengths = standardReadings.map((r) => r.wavelengthNm);
    const repWavelength =
      state.readings.unknown?.wavelengthNm ??
      stdWavelengths[stdWavelengths.length - 1] ??
      state.wavelengthNm;

    return [
      {
        id: 'unknown-conc',
        parameter: isAr ? 'تركيز العينة المجهولة' : 'Unknown Concentration',
        target: `${evaluation.trueConcUgMl.toFixed(1)} µg/mL (±${TARGET_CONC_ERROR_PCT_MAX}%)`,
        yours: calcStr,
        inSpec: evaluation.sop.quantificationOk,
      },
      {
        id: 'linearity',
        parameter: isAr ? 'خطية منحنى المعايرة (R²)' : 'Calibration Linearity (R²)',
        target: `≥ ${TARGET_R_SQUARED_MIN.toFixed(3)}`,
        yours: evaluation.regression.valid
          ? evaluation.regression.rSquared.toFixed(4)
          : '—',
        inSpec: evaluation.sop.linearityOk,
      },
      {
        id: 'wavelength',
        parameter: isAr ? 'الطول الموجي الأعظم (λmax)' : 'Wavelength (λmax)',
        target: `${UV_VIS_LAMBDA_MAX_NM} ± 2 nm`,
        yours: `${repWavelength} nm`,
        inSpec: evaluation.sop.wavelengthOk,
      },
      {
        id: 'blank',
        parameter: isAr ? 'تصفير المرجع (ZERO / BLANK)' : 'Blank Zeroing (0.000 Abs)',
        target: isAr ? 'مصفّر (0.000)' : 'Zeroed (0.000)',
        yours: evaluation.sop.blankedOk
          ? isAr
            ? 'مصفّر'
            : 'Zeroed'
          : isAr
            ? 'غير مصفّر (+0.12)'
            : 'Skipped (+0.12)',
        inSpec: evaluation.sop.blankedOk,
        monoValues: false,
      },
      {
        id: 'wipe',
        parameter: isAr ? 'مسح أوجه الكيوفيت' : 'Cuvette Optical Wiping',
        target: isAr ? 'نظيف تماماً' : 'Smudge-Free',
        yours: evaluation.sop.wipingOk
          ? isAr
            ? 'نظيف'
            : 'Clean'
          : isAr
            ? 'بصمة (+0.18)'
            : 'Smudged (+0.18)',
        inSpec: evaluation.sop.wipingOk,
        monoValues: false,
      },
      {
        id: 'lid',
        parameter: isAr ? 'إغلاق غطاء الحجرة' : 'Compartment Lid Seal',
        target: isAr ? 'مغلق (بلا ضوء شارد)' : 'Closed (No Stray Light)',
        yours: evaluation.sop.lidClosureOk
          ? isAr
            ? 'مغلق'
            : 'Sealed'
          : isAr
            ? 'ضوء شارد'
            : 'Stray Light',
        inSpec: evaluation.sop.lidClosureOk,
        monoValues: false,
      },
    ];
  }, [evaluation, isAr, standardReadings, state.readings.unknown, state.wavelengthNm]);

  const reportDiagnoses: StudioDiagnosisItem[] = useMemo(
    () =>
      evaluation.diagnoses.map((d) => ({
        id: d.id,
        severity: d.severity,
        title: isAr ? d.title.ar : d.title.en,
        body: isAr ? d.body.ar : d.body.en,
      })),
    [evaluation.diagnoses, isAr]
  );

  const sceneTabs: Array<{ id: UvVisSceneId; ar: string; en: string }> = [
    { id: 'setup', ar: '1. الكيوفيت و λmax', en: '1. Cuvette & λmax' },
    { id: 'calibration', ar: '2. التصفير والمعايرة', en: '2. Blank & Curve' },
    { id: 'unknown', ar: '3. المجهول والتقييم', en: '3. Unknown & Grade' },
  ];

  const showCurvePanel = state.scene !== 'setup';

  return (
    <div
      data-testid="uvvis-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col bg-gradient-to-b from-[#F8FAFC] to-[#EFF6FF] select-none touch-none"
    >
      {/* Unified Studio Top Bar */}
      <StudioTopBar
        backLabel={
          launchedFromInstruments
            ? isAr
              ? 'الأجهزة'
              : 'Instruments'
            : isAr
              ? 'المختبر'
              : 'Lab'
        }
        onBack={handleBackNavigation}
        onReset={handleReset}
        goalText={goalText}
        goalIcon={<Activity className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />}
        muted={muted}
        onToggleMute={onToggleMute}
        extraRightSlot={
          <button
            type="button"
            data-testid="uvvis-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              window.history.pushState(
                createHistoryState(2, 'uvvis_overlay', { overlay: 'labpad' }),
                ''
              );
              setLabPadOpen(true);
            }}
            aria-label={isAr ? 'فتح دليل LabPad' : 'Open LabPad reference'}
            className="h-9 px-2.5 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-800 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Tablet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* Focused 3-Scene Segmented Bar */}
      <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
        <div
          role="tablist"
          aria-label={isAr ? 'مراحل التحليل الطيفي' : 'UV-Vis Assay Stages'}
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-2xs max-w-full"
        >
          {sceneTabs.map((item) => {
            const active = state.scene === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`uvvis-scene-tab-${item.id}`}
                onClick={() => {
                  labAudio.playClick();
                  setState((prev) => ({ ...prev, scene: item.id }));
                }}
                className={`px-2.5 sm:px-3.5 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {isAr && item.id === 'setup' ? (
                  <>
                    1. الكيوفيت و{' '}
                    <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                      λmax
                    </span>
                  </>
                ) : isAr ? (
                  item.ar
                ) : (
                  item.en
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Feedback Toast */}
      {toast && (
        <div
          role="status"
          data-testid="uvvis-toast"
          className={`pointer-events-none fixed top-[98px] sm:top-[104px] left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl border text-xs font-extrabold shadow-lg max-w-[92vw] text-center ${
            toast.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : toast.tone === 'err'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* Main Centered Studio Stage (Zero Outer Viewport Scroll) */}
      <main className="flex-1 min-h-0 px-2.5 sm:px-5 py-1 sm:py-1.5 flex items-start lg:items-center justify-center overflow-y-auto lg:overflow-hidden">
        <div
          className={`w-full max-w-6xl my-auto flex flex-col ${
            showCurvePanel
              ? 'lg:grid lg:grid-cols-12 gap-2 sm:gap-3.5 items-center'
              : 'items-center justify-center'
          }`}
        >
          {/* Instrument + Optical Wipe Cradle */}
          <div
            className={`${
              showCurvePanel ? 'lg:col-span-7 w-full' : 'w-full'
            } flex items-center justify-center`}
          >
            <SpectrophotometerHero
              state={state}
              specs={specs}
              beamPulseActive={beamPulseActive}
              hoverZone={hoverZone}
              draggingKind={drag?.kind ?? null}
              isWipingActive={Boolean(
                drag &&
                  drag.kind === 'tissue' &&
                  (hoverZone === 'cradle' || hoverZone === 'holder')
              )}
              cradleRef={cradleRef}
              holderRef={holderRef}
              onStepWavelength={handleStepWavelength}
              onToggleLid={handleToggleLid}
              onPressZeroBlank={handlePressZeroBlank}
              onPressRead={handlePressRead}
              onStartDragCuvette={startDragCuvette}
            />
          </div>

          {/* Live Beer-Lambert Calibration Curve + Scene 3 Quantification Card */}
          {showCurvePanel && (
            <div className="lg:col-span-5 w-full flex flex-col gap-2 min-h-0">
              <UvVisCalibrationChart
                standardReadings={standardReadings}
                regression={regression}
                unknownReading={unknownReading}
                compact={state.scene === 'unknown'}
              />

              {/* Scene 3: Unknown Concentration Confirmation Box */}
              {state.scene === 'unknown' && (
                <div
                  data-testid="uvvis-unknown-confirm-panel"
                  className="rounded-2xl bg-white border border-slate-200 p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-slate-800">
                      {isAr
                        ? 'حساب تركيز العينة المجهولة'
                        : 'Unknown Quantification'}
                    </span>
                    <span
                      dir="ltr"
                      className="font-lab-mono tabular-nums text-[11px] text-slate-500"
                    >
                      C = (A − b) / m
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex-1 min-w-[140px] flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                      <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                        {isAr ? 'التركيز:' : 'Conc:'}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="50"
                        dir="ltr"
                        data-testid="uvvis-unknown-conc-input"
                        value={concInput}
                        onChange={(e) => setConcInput(e.target.value)}
                        placeholder={isAr ? 'قس المجهول أولاً' : 'Measure first'}
                        className="w-full bg-transparent font-lab-mono tabular-nums text-sm font-extrabold text-slate-900 focus:outline-none"
                      />
                      <span
                        dir="ltr"
                        className="inline-block [unicode-bidi:isolate] font-lab-mono text-[11px] text-slate-500"
                      >
                        µg/mL
                      </span>
                    </label>

                    <button
                      type="button"
                      data-testid="uvvis-confirm-grade-btn"
                      disabled={!unknownReading}
                      onClick={() => {
                        labAudio.playClick();
                        handleConfirmAndEvaluate();
                      }}
                      className="tactile-btn h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isAr ? 'تأكيد وعرض التقرير' : 'Confirm & Grade'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Hands-On Bench Dock (Folded Lens Tissue Paper + 6 Quartz Cuvettes, Zero Horizontal Scroll Conflict) */}
      <footer
        data-tour="uvvis-dock"
        className="shrink-0 px-2.5 sm:px-5 py-1.5 sm:py-2 bg-white/95 border-t border-slate-200"
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-1.5 sm:gap-2">
          {/* Draggable Folded Optical Lens Tissue Paper */}
          <div
            role="button"
            tabIndex={0}
            data-testid="uvvis-tool-tissue"
            onPointerDown={startDragTissue}
            style={{ touchAction: 'none', userSelect: 'none' }}
            aria-label={
              isAr
                ? 'اسحب ورق مسح العدسات لمسح الأوجه الشفافة للكيوفيت'
                : 'Drag Lens Tissue Paper to wipe cuvette optical faces'
            }
            className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl font-extrabold text-[11px] sm:text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
              drag?.kind === 'tissue' || tissueSpringBack
                ? 'border-2 border-dashed border-sky-400/75 bg-sky-50/45 text-slate-400 cursor-grabbing'
                : 'tactile-btn bg-white hover:bg-sky-50/70 border-2 border-sky-200 text-slate-800 cursor-grab active:cursor-grabbing shadow-2xs'
            }`}
          >
            <div
              className={
                drag?.kind === 'tissue' || tissueSpringBack
                  ? 'opacity-20'
                  : 'drop-shadow-[0_1px_2px_rgba(15,23,42,0.18)]'
              }
            >
              <LensTissueSvg className="w-7 h-6 shrink-0" />
            </div>
            <span>{isAr ? 'ورق العدسات' : 'Lens Tissue'}</span>
          </div>

          {/* 6 Draggable / Tappable Quartz Cuvettes */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 flex-1">
            {specs.map((spec) => {
              const inHolder = state.holderCuvetteId === spec.id;
              const inCradle = state.cradleCuvetteId === spec.id;
              const measured = Boolean(state.readings[spec.id]) || (spec.id === 'blank' && state.isBlanked);
              const wiped = isCuvetteWiped(state.wipeProgress, spec.id);

              return (
                <div
                  key={spec.id}
                  role="button"
                  tabIndex={0}
                  data-testid={`uvvis-dock-cuvette-${spec.id}`}
                  onPointerDown={(e) => startDragCuvette(spec.id, 'dock', e)}
                  aria-label={
                    isAr
                      ? `اسحب كيوفيت ${spec.label.ar} إلى حامل المسح أو حجرة المطياف`
                      : `Drag ${spec.label.en} cuvette to wipe cradle or optical chamber`
                  }
                  className={`touch-none px-2.5 py-1 sm:py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-grab active:cursor-grabbing transition-colors whitespace-nowrap ${
                    inHolder
                      ? 'bg-sky-600 border-sky-700 text-white'
                      : inCradle
                        ? 'bg-sky-50 border-sky-400 text-sky-900'
                        : measured
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: spec.capColor }}
                    aria-hidden="true"
                  />
                  <span
                    dir={spec.kind === 'unknown' && isAr ? 'rtl' : 'ltr'}
                    className="inline-block [unicode-bidi:isolate] font-lab-mono"
                  >
                    {isAr ? spec.shortLabel.ar : spec.shortLabel.en}
                  </span>
                  {measured ? (
                    <CheckCircle2
                      className={`w-3 h-3 shrink-0 ${
                        inHolder ? 'text-white' : 'text-emerald-600'
                      }`}
                      aria-hidden="true"
                    />
                  ) : wiped ? (
                    <FlaskConical
                      className={`w-3 h-3 shrink-0 ${
                        inHolder ? 'text-sky-100' : 'text-sky-500'
                      }`}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </footer>

      {/* Topmost Unclipped Drag Portal: Realistic Folded Lens Tissue (1:1 translate3d) */}
      {typeof document !== 'undefined' &&
      (drag?.kind === 'tissue' || tissueSpringBack)
        ? createPortal(
            <div
              className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden"
              style={{ pointerEvents: 'none' }}
              aria-hidden="true"
            >
              {drag?.kind === 'tissue' ? (
                <div
                  data-testid="uvvis-active-tissue-drag"
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    transform: `translate3d(${drag.x.toFixed(1)}px, ${drag.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(1.04) rotate(${drag.tiltDeg.toFixed(2)}deg)`,
                    transformOrigin: 'center center',
                    filter: 'drop-shadow(0 12px 16px rgba(15, 23, 42, 0.24))',
                    willChange: 'transform',
                  }}
                >
                  <LensTissueSvg
                    className="w-[74px] h-[60px]"
                    wiping={hoverZone === 'cradle' || hoverZone === 'holder'}
                  />
                </div>
              ) : tissueSpringBack ? (
                <div
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    transform: `translate3d(${(tissueSpringBack.started ? tissueSpringBack.toX : tissueSpringBack.fromX).toFixed(1)}px, ${(tissueSpringBack.started ? tissueSpringBack.toY : tissueSpringBack.fromY).toFixed(1)}px, 0) translate(-50%, -50%) scale(${tissueSpringBack.started ? 0.55 : 1})`,
                    transformOrigin: 'center center',
                    opacity: tissueSpringBack.started ? 0.35 : 0.95,
                    transition:
                      'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out',
                    filter: 'drop-shadow(0 8px 12px rgba(15, 23, 42, 0.16))',
                    willChange: 'transform, opacity',
                  }}
                >
                  <LensTissueSvg className="w-[74px] h-[60px]" />
                </div>
              ) : null}
            </div>,
            document.body
          )
        : null}

      {/* Live Drag Ghost Indicator (Cuvettes only) */}
      {drag?.kind === 'cuvette' && (
        <div
          className="pointer-events-none fixed z-50 px-3 py-1.5 rounded-xl bg-slate-900/90 text-white text-xs font-extrabold shadow-xl inline-flex items-center gap-1.5"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${drag.x.toFixed(1)}px, ${drag.y.toFixed(1)}px, 0) translate(-50%, -50%)`,
          }}
        >
          <FlaskConical className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
          <span
            dir={
              specs.find((c) => c.id === drag.cuvetteId)?.kind === 'unknown' && isAr
                ? 'rtl'
                : 'ltr'
            }
            className="inline-block [unicode-bidi:isolate]"
          >
            {(() => {
              const s = specs.find((c) => c.id === drag.cuvetteId);
              return s ? (isAr ? s.shortLabel.ar : s.shortLabel.en) : '';
            })()}
          </span>
        </div>
      )}

      {/* Informational LabPad Modal */}
      <UvVisLabPadModal
        open={labPadOpen}
        labId={resolvedLabId}
        state={state}
        onClose={() => setLabPadOpen(false)}
      />

      {/* Standardized Blurred Debrief Overlay (StudioResultModal) */}
      <StudioResultModal
        open={showReport}
        labId={resolvedLabId}
        testId="uvvis-result-modal"
        passed={evaluation.passed}
        title={
          evaluation.passed
            ? isAr
              ? 'نجاح التحليل الطيفي بالـ UV-Vis ومنحنى المعايرة'
              : 'UV-Vis Assay & Calibration Passed'
            : isAr
              ? 'تقرير التحليل الطيفي — راجع خطوات المعايرة'
              : 'UV-Vis Assay Report — Review Calibration SOP'
        }
        subtitle={
          isAr
            ? `باراسيتامول (λmax = 243 nm) · R² = ${evaluation.regression.valid ? evaluation.regression.rSquared.toFixed(4) : '—'}`
            : `Paracetamol Assay (λmax = 243 nm) · R² = ${evaluation.regression.valid ? evaluation.regression.rSquared.toFixed(4) : '—'}`
        }
        accuracyScore={evaluation.accuracyScore}
        xpBadge={evaluation.passed ? '+340 XP' : undefined}
        wideLayout
        visualSlot={
          <UvVisCalibrationChart
            standardReadings={standardReadings}
            regression={regression}
            unknownReading={unknownReading}
          />
        }
        rows={reportRows}
        diagnoses={reportDiagnoses}
        onClose={() => setShowReport(false)}
        onRetry={handleReset}
        onBack={() => {
          labAudio.stopAllLoops();
          onExit();
        }}
        retryLabel={isAr ? 'عينة مجهولة جديدة' : 'New Unknown Run'}
        backLabel={
          launchedFromInstruments
            ? isAr
              ? 'العودة لقائمة الأجهزة'
              : 'Back to Instruments'
            : isAr
              ? 'العودة للاختبارات'
              : 'Back to Lab Tests'
        }
      />

      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        idleDelayMs={6000}
        forceShowTrigger={triggerCount}
        testId="uvvis-ghost-cue"
      />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ShieldCheck } from 'lucide-react';
import {
  AntibioticDiscId,
  ClsiCategory,
  KIRBY_COMPENDIAL_REFERENCE,
  KIRBY_INCUBATION_HOURS,
  KIRBY_MIN_DISC_SPACING_MM,
  KIRBY_MIN_RIM_CLEARANCE_MM,
  KirbyBauerEvaluation,
  KirbyBauerState,
  advanceLawnStreakPass,
  advanceToDiscPlacementScene,
  advanceToMeasurementScene,
  advanceWallSqueeze,
  areAllDiscsEvaluated,
  areAllDiscsSeated,
  completePlateRotation60,
  createInitialKirbyBauerState,
  dipSwabInSuspension,
  evaluateKirbyBauerRun,
  getAntibioticSpec,
  logDiscMeasurement,
  placeAntibioticDisc,
  pressAntibioticDisc,
  selectDiscCategory,
  startKirbyIncubation,
  stepKirbyIncubation,
} from '../../engine/kirbyBauerEngine';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import { StudioTopBar } from '../studio/StudioTopBar';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { KirbyLabPadModal } from './KirbyLabPadModal';
import { KirbyScene1Inoculation } from './KirbyScene1Inoculation';
import { KirbyScene2DiscsIncubation } from './KirbyScene2DiscsIncubation';
import { KirbyScene3Measurement } from './KirbyScene3Measurement';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface KirbyBauerWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
}

type ToastState = BilingualToastState;

/**
 * Hands-on 3-Scene Clinical & University Microbiology Simulation:
 * Antibiotic Susceptibility Testing — Kirby-Bauer Disk Diffusion (CLSI M02 / M100).
 * Strictly follows LabCraft's Zero-Button Tactile Lab Policy, 100dvh responsive layout,
 * bilingual AR/EN support, and 100% brand-neutral terminology.
 */
export function KirbyBauerWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
}: KirbyBauerWorkbenchProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const diagnostics = useLabDiagnosticsOptional();
  const isExamMode = diagnostics?.mode === 'realistic';
  const { shouldShowAlert, logMistakeByCode, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const [state, setState] = useState<KirbyBauerState>(() =>
    createInitialKirbyBauerState()
  );
  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<KirbyBauerEvaluation | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const overlayHistoryDepthRef = useRef(0);
  const ignoringPopRef = useRef(false);

  const showToast = useCallback(
    (tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
      setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(
        createHistoryState(overlayHistoryDepthRef.current + 2, 'kirby_overlay'),
        ''
      );
      overlayHistoryDepthRef.current += 1;
    } catch {
      // Ignore restricted iframe history
    }
  }, []);

  const closeOverlayCleanly = useCallback((closeFn: () => void) => {
    closeFn();
    if (overlayHistoryDepthRef.current > 0) {
      overlayHistoryDepthRef.current -= 1;
      ignoringPopRef.current = true;
      try {
        window.history.back();
      } catch {
        ignoringPopRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (resultModalOpen) {
        overlayHistoryDepthRef.current = Math.max(
          0,
          overlayHistoryDepthRef.current - 1
        );
        setResultModalOpen(false);
        return;
      }
      if (labPadOpen) {
        overlayHistoryDepthRef.current = Math.max(
          0,
          overlayHistoryDepthRef.current - 1
        );
        setLabPadOpen(false);
        return;
      }
      if (!isLabCraftHistoryState(e.state) || e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [labPadOpen, resultModalOpen, onExit]);

  // Scene 2: Accelerated 18-hour incubation progression loop at 35 °C
  useEffect(() => {
    if (
      state.scene !== 'discs-incubation' ||
      !state.incubationStarted ||
      state.incubationComplete
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setState((prev) => stepKirbyIncubation(prev, 0.9));
    }, 115);
    return () => window.clearInterval(timer);
  }, [state.scene, state.incubationStarted, state.incubationComplete]);

  // Milestone audio & narration cues
  const prevLawnDoneRef = useRef(false);
  const prevIncubationDoneRef = useRef(false);
  useEffect(() => {
    const lawnDone = state.lawnCoveragePct >= 100;
    if (lawnDone && !prevLawnDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_kirby_streaked', lang);
    }
    if (state.incubationComplete && !prevIncubationDoneRef.current) {
      labAudio.playSuccess();
      void narrateCue('step_kirby_incubated', lang);
    }
    prevLawnDoneRef.current = lawnDone;
    prevIncubationDoneRef.current = state.incubationComplete;
  }, [state.lawnCoveragePct, state.incubationComplete, lang]);

  // ==================== SCENE 1 HANDLERS ====================
  const handleDipSwab = useCallback(() => {
    setState((prev) => dipSwabInSuspension(prev));
    showToast(
      'info',
      { ar: 'تم غمس المسحة — افركها الآن على الجدار الداخلي للأنبوب لعصر السائل الزائد.', en: 'Swab dipped — now rub it against the upper inner tube wall to squeeze excess broth.' }
    );
  }, [isAr, showToast]);

  const handleAdvanceWallSqueeze = useCallback(
    (pct: number) => {
      setState((prev) => {
        const next = advanceWallSqueeze(prev, pct);
        if (next.swabSqueezed && !prev.swabSqueezed) {
          labAudio.playSuccess();
        }
        return next;
      });
    },
    []
  );

  const handleAdvanceLawnStreak = useCallback(
    (passPct: number) => {
      setState((prev) => {
        const res = advanceLawnStreakPass(prev, passPct);
        if (res.triggeredMoistureWarning) {
          logMistakeByCode?.('kirby-skipped-swab-squeeze', {
            severity: 'major',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تم تخطيط طبق Mueller-Hinton بمسحة مبللة دون عصر السائل الزائد على جدار الأنبوب.',
              en: 'Mueller-Hinton agar was streaked without squeezing excess broth against the inner tube wall.',
            },
            whyThisHappened: {
              ar: 'الرطوبة الزائدة تُخلّ بكثافة 0.5 McFarland وتُحدث نمواً غير متجانس وهالات تثبيط مشوّهة.',
              en: 'Excess broth distorts the 0.5 McFarland inoculum density and skews inhibition zone diameters.',
            },
            whatIsCorrect: {
              ar: 'اضغط المسحة ودَوِّرها ضد الجدار الداخلي لأنبوب 0.5 McFarland قبل البدء بتخطيط الآغار.',
              en: 'Press and rotate the swab against the inner wall of the 0.5 McFarland tube before streaking MHA.',
            },
          });
          if (shouldShowAlert) {
            labAudio.playFailureTone();
            showToast(
              'warning',
              { ar: 'تحذير SOP: رطوبة زائدة! تخطّيت عصر المسحة على جدار الأنبوب — قد يؤثر على انتظام الطبقة البكتيرية.', en: 'SOP Warning: Excess moisture! You skipped squeezing the swab against the tube wall.' }
            );
          }
        } else if (res.passJustCompleted && res.nextState.awaitingRotation) {
          labAudio.playGlassClink();
          showToast(
            'info',
            { ar: `اكتملت التمريرة ${prev.streakPass}! اسحب مقبض حافة الطبق لتدويره 60° قبل التمريرة التالية.`, en: `Pass ${prev.streakPass} complete! Drag the plate rim handle to rotate 60° for the next pass.` }
          );
        }
        return res.nextState;
      });
    },
    [showToast, shouldShowAlert, logMistakeByCode]
  );

  const handleCompleteRotation60 = useCallback(() => {
    setState((prev) => completePlateRotation60(prev));
    showToast(
      'success',
      { ar: 'تم تدوير الطبق 60° ✓ — تابع تخطيط الطبقة البكتيرية بالمسحة.', en: 'Plate rotated 60° ✓ — continue streaking the confluent lawn.' }
    );
  }, [isAr, showToast]);

  const handleProceedToScene2 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToDiscPlacementScene(prev));
  }, []);

  // ==================== SCENE 2 HANDLERS ====================
  const handlePlaceDisc = useCallback(
    (discId: AntibioticDiscId, xMm: number, yMm: number) => {
      let validationResult = placeAntibioticDisc(state, discId, xMm, yMm);
      setState((prev) => {
        const res = placeAntibioticDisc(prev, discId, xMm, yMm);
        validationResult = res;
        return res.nextState;
      });
      if (!validationResult.validation.valid) {
        logMistakeByCode?.('kirby-disc-spacing-violation', {
          severity: 'major',
          stepNumber: 3,
          whatWentWrong: {
            ar: 'وُضع قرص المضاد الحيوي بمسافة أقل من معيار CLSI (≥ 24 مم بين المراكز أو ≥ 15 مم عن الحافة).',
            en: 'Antibiotic disc placement violated CLSI spacing (≥ 24 mm center-to-center or ≥ 15 mm from rim).',
          },
          whyThisHappened: {
            ar: 'تقارب الأقراص يسبب تداخل هالات الانتشار وتشوّه قراءة القطر المليمترية.',
            en: 'Crowded discs cause overlapping diffusion halos that distort true inhibition zone measurements.',
          },
          whatIsCorrect: {
            ar: 'وزّع الأقراص الأربعة بمسافة ≥ 24 مم عن بعضها و ≥ 15 مم عن حافة الطبق.',
            en: 'Space all 4 antibiotic discs ≥ 24 mm apart and ≥ 15 mm from the dish rim.',
          },
        });
        if (shouldShowAlert) {
          if (validationResult.validation.reason === 'too-close-disc') {
            showToast(
              'error',
              { ar: `مخالفة CLSI: المسافة ${validationResult.validation.minNeighborDistMm} مم أقل من ${KIRBY_MIN_DISC_SPACING_MM} مم بين الأقراص!`, en: `CLSI Spacing Violation: ${validationResult.validation.minNeighborDistMm} mm is under the ${KIRBY_MIN_DISC_SPACING_MM} mm minimum!` }
            );
          } else {
            showToast(
              'error',
              { ar: `مخالفة CLSI: القرص قريب جداً من الحافة (${validationResult.validation.rimClearanceMm} مم < ${KIRBY_MIN_RIM_CLEARANCE_MM} مم)!`, en: `CLSI Rim Violation: Only ${validationResult.validation.rimClearanceMm} mm from rim (need ≥ ${KIRBY_MIN_RIM_CLEARANCE_MM} mm)!` }
            );
          }
        }
      } else {
        const spec = getAntibioticSpec(discId);
        showToast(
          'info',
          { ar: `تم وضع قرص ${spec.code} — انقر عليه بلطف بالملقط لتثبيته تماماً على الآغار.`, en: `${spec.code} placed — gently tap it to seat flat onto the Mueller-Hinton agar.` }
        );
      }
      return validationResult.validation;
    },
    [state, showToast, shouldShowAlert, logMistakeByCode]
  );

  const handlePressDisc = useCallback(
    (discId: AntibioticDiscId) => {
      setState((prev) => pressAntibioticDisc(prev, discId));
      const spec = getAntibioticSpec(discId);
      showToast(
        'success',
        { ar: `تم تثبيت قرص ${spec.code} بإحكام على الآغار ✓`, en: `${spec.code} seated flat on MHA agar ✓` }
      );
    },
    [isAr, showToast]
  );

  const handleLoadPlateIntoIncubator = useCallback(() => {
    setState((prev) => startKirbyIncubation(prev));
    showToast(
      'info',
      { ar: 'بدأ الحضن الدستوري عند 35 °C لمدة 18 ساعة — راقب تكوّن هالات التثبيط.', en: 'Incubating at 35 °C for 18 hours — watch the Zones of Inhibition form.' }
    );
  }, [isAr, showToast]);

  const handleProceedToScene3 = useCallback(() => {
    labAudio.playClick();
    setState((prev) => advanceToMeasurementScene(prev));
  }, []);

  // ==================== SCENE 3 HANDLERS ====================
  const handleLogMeasurement = useCallback((discId: AntibioticDiscId, mm: number) => {
    setState((prev) => logDiscMeasurement(prev, discId, mm));
  }, []);

  const handleSelectCategory = useCallback(
    (discId: AntibioticDiscId, category: ClsiCategory) => {
      setState((prev) => selectDiscCategory(prev, discId, category));
    },
    []
  );

  const handleSubmitVerdict = useCallback(() => {
    if (!areAllDiscsEvaluated(state)) return;
    const res = evaluateKirbyBauerRun(state);
    if (!res.passed) {
      logMistakeByCode?.('wrong-submission-verdict', { stepNumber: 3 });
    }
    setState((prev) => ({ ...prev, submitted: true }));
    setEvaluation(res);
    setResultModalOpen(true);
    pushOverlayHistory();
    if (res.passed) {
      labAudio.playSuccess();
      void narrateCue('verdict_kirby_pass', lang);
    } else {
      labAudio.playError();
      void narrateCue('verdict_kirby_fail', lang);
    }
    onCompleted(res.accuracyScore, res.passed);
  }, [state, pushOverlayHistory, lang, onCompleted, logMistakeByCode]);

  const handleReset = useCallback(() => {
    stopNarration();
    labAudio.stopAllLoops();
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setState(createInitialKirbyBauerState());
    setEvaluation(null);
    setResultModalOpen(false);
    setToast(null);
  }, [diagnostics]);

  // ==================== LIVE GOAL TEXT ====================
  const allSeated = areAllDiscsSeated(state);
  useEffect(() => {
    if (state.swabDipped && state.swabSqueezed) {
      markStepDone?.('mcfarland-05');
    }
    if (state.lawnCoveragePct >= 100 || state.scene !== 'inoculation') {
      markStepDone?.('lawn-swab-3-planes');
    }
    if ((state.placedDiscs.length >= 4 && allSeated) || state.scene === 'measurement') {
      markStepDone?.('place-disks');
    }
  }, [
    state.swabDipped,
    state.swabSqueezed,
    state.lawnCoveragePct,
    state.scene,
    state.placedDiscs.length,
    allSeated,
    markStepDone,
  ]);
  const goalText = useMemo(() => {
    if (state.scene === 'inoculation') {
      if (!state.swabDipped) {
        return isAr
          ? '1. اسحب المسحة داخل معلّق 0.5 McFarland'
          : '1. Dip sterile swab into 0.5 McFarland tube';
      }
      if (!state.swabSqueezed && state.lawnCoveragePct === 0) {
        return isAr
          ? '2. افرك المسحة على الجدار الداخلي لعصر السائل'
          : '2. Squeeze swab against inner glass wall';
      }
      if (state.awaitingRotation) {
        return isAr
          ? `3. أدر حافة الطبق 60° (${state.plateAngleDeg}° ← ${state.plateAngleDeg + 60}°)`
          : `3. Rotate plate rim 60° (${state.plateAngleDeg}° → ${state.plateAngleDeg + 60}°)`;
      }
      if (state.lawnCoveragePct < 100) {
        return isAr
          ? `3. خطّط الطبقة البكتيرية — التمريرة ${state.streakPass}/3 (${state.lawnCoveragePct}%)`
          : `3. Streak bacterial lawn — Pass ${state.streakPass}/3 (${state.lawnCoveragePct}%)`;
      }
      return isAr ? 'اكتمل التخطيط — انتقل لوضع الأقراص' : 'Lawn ready — place antibiotic discs';
    }

    if (state.scene === 'discs-incubation') {
      if (state.placedDiscs.length < 4) {
        return isAr
          ? `1. ضع الأقراص الأربعة بالملقط (${state.placedDiscs.length}/4 · ≥ 24 مم)`
          : `1. Place 4 discs with Forceps (${state.placedDiscs.length}/4 · ≥ 24 mm)`;
      }
      if (!allSeated) {
        return isAr
          ? '2. انقر كل قرص بلطف لتثبيته على الآغار'
          : '2. Tap each disc gently to seat flat on MHA';
      }
      if (!state.plateInIncubator) {
        return isAr
          ? '3. اسحب الطبق المغلق داخل حاضنة 35 °C'
          : '3. Drag closed MHA dish into 35 °C Incubator';
      }
      if (!state.incubationComplete) {
        return isAr
          ? `حضن 35 °C — ${Math.round(state.incubationHours)} / ${KIRBY_INCUBATION_HOURS} ساعة`
          : `35 °C Incubation — ${Math.round(state.incubationHours)} / ${KIRBY_INCUBATION_HOURS} h`;
      }
      return isAr ? 'اكتمل الحضن — قِس هالات التثبيط' : 'Incubated — measure inhibition zones';
    }

    return isAr
      ? 'قِس أقطار الهالات بالمسطرة المليمترية وحدد S / I / R'
      : 'Measure each zone in mm with the ruler & classify S / I / R';
  }, [state, isAr, allSeated]);

  // ==================== RESULT MODAL ROWS & DIAGNOSES ====================
  const { resultRows, resultDiagnoses } = useMemo(() => {
    if (!evaluation) {
      return {
        resultRows: [] as StudioComparisonRow[],
        resultDiagnoses: [] as StudioDiagnosisItem[],
      };
    }

    const rows: StudioComparisonRow[] = [
      ...evaluation.discRows.map((row) => ({
        id: `disc-${row.id}`,
        parameter: `${row.code} (${isAr ? getAntibioticSpec(row.id).nameAr : getAntibioticSpec(row.id).nameEn})`,
        target: `${row.trueZoneMm} mm · ${row.expectedCategory}`,
        yours: `${row.loggedMm ?? '—'} mm · ${row.selectedCategory ?? '—'}`,
        inSpec: row.measurementOk && row.categoryOk,
        monoValues: true,
      })),
      {
        id: 'inoculum-squeeze',
        parameter: isAr ? 'عصر المسحة (0.5 McFarland)' : '0.5 McFarland Wall Squeeze',
        target: isAr ? 'معصورة قبل التخطيط' : 'Squeezed pre-streak',
        yours: evaluation.squeezedSwabOk
          ? isAr
            ? 'مطابق ✓'
            : 'In Spec ✓'
          : isAr
            ? 'رطوبة زائدة'
            : 'Excess Moisture',
        inSpec: evaluation.squeezedSwabOk,
        monoValues: false,
      },
      {
        id: 'clsi-spacing',
        parameter: isAr ? 'تباعد الأقراص (≥ 24 مم / 15 مم)' : 'CLSI Disc Spacing (≥ 24 / 15 mm)',
        target: isAr ? '0 مخالفات' : '0 violations',
        yours: isAr
          ? `${state.spacingViolations} مخالفة`
          : `${state.spacingViolations} violation${state.spacingViolations === 1 ? '' : 's'}`,
        inSpec: evaluation.spacingOk,
        monoValues: false,
      },
    ];

    const diags: StudioDiagnosisItem[] = [];
    if (evaluation.passed) {
      diags.push({
        id: 'kirby-pass',
        severity: 'success',
        title: isAr
          ? 'تقرير حساسية دوائية دقيق وفق CLSI M02 / M100'
          : 'Accurate CLSI M02 / M100 Susceptibility Report',
        body: isAr
          ? 'تُظهر عزلة E. coli مقاومة للأمبيسلين (AMP: R)، وحساسية متوسطة للجنتاميسين (GEN: I)، وحساسية عالية لسيبروفلوكساسين (CIP: S) وسيفترياكسون (CRO: S) كخيارين علاجيين مثاليين.'
          : 'This E. coli isolate is Ampicillin-resistant (AMP: R), Gentamicin-intermediate (GEN: I), and susceptible to Ciprofloxacin (CIP: S) and Ceftriaxone (CRO: S) as optimal targeted therapy.',
      });
    }
    if (!evaluation.squeezedSwabOk) {
      diags.push({
        id: 'kirby-moisture',
        severity: 'warning',
        title: isAr
          ? 'تخطي عصر المسحة على جدار الأنبوب (CLSI M02)'
          : 'Skipped Tube-Wall Swab Squeeze (CLSI M02)',
        body: isAr
          ? 'تراكم السائل الزائد على المسحة يخلّ بكثافة 0.5 McFarland ويسبب نمواً غير متجانس يؤثر على دقة أقطار التثبيط.'
          : 'Excess broth distorts the 0.5 McFarland inoculum density and causes uneven bacterial lawns that skew zone diameters.',
      });
    }
    if (!evaluation.spacingOk) {
      diags.push({
        id: 'kirby-spacing',
        severity: 'warning',
        title: isAr
          ? 'مخالفة مسافات CLSI للأقراص (≥ 24 مم / 15 مم)'
          : 'CLSI Disc Spacing Violation (≥ 24 mm / 15 mm)',
        body: isAr
          ? 'يجب ألا تقل المسافة بين مراكز الأقراص عن 24 مم ولا تقل عن 15 مم من حافة الطبق لمنع تداخل هالات الانتشار.'
          : 'Discs must be placed ≥ 24 mm center-to-center and ≥ 15 mm from the dish edge to prevent overlapping diffusion halos.',
      });
    }
    if (!evaluation.allMeasurementsOk || !evaluation.allCategoriesOk) {
      diags.push({
        id: 'kirby-measure-err',
        severity: 'error',
        title: isAr
          ? 'فروقات في قياس الأقطار أو تصنيف CLSI M100'
          : 'Zone Measurement or CLSI Breakpoint Discrepancy',
        body: isAr
          ? 'تأكد من وضع علامة 0 مم على حافة هالة التثبيط ومرور المسطرة بمركز القرص تماماً، ثم مطابقة القطر مع جدول CLSI M100 (ضمن ±1 مم).'
          : 'Align the ruler 0 mm hairline strictly to one halo edge across the disc center, then compare your mm reading against CLSI M100 breakpoints (±1 mm).',
      });
    }

    return { resultRows: rows, resultDiagnoses: diags };
  }, [evaluation, isAr, state.spacingViolations]);

  const sceneSteps: Array<{
    id: KirbyBauerState['scene'];
    num: string;
    ar: string;
    en: string;
  }> = [
    { id: 'inoculation', num: '1', ar: 'التلقيح 60°', en: 'Lawn Streak' },
    { id: 'discs-incubation', num: '2', ar: 'الأقراص والحضن', en: 'Discs & 35 °C' },
    { id: 'measurement', num: '3', ar: 'القياس CLSI', en: 'Measure S/I/R' },
  ];

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (resultModalOpen || labPadOpen) return null;

    if (state.scene === 'inoculation') {
      if (!state.swabDipped) {
        return {
          stepKey: 'kirby-dip',
          fromSelector: '[data-testid="kirby-sterile-swab"]',
          toSelector: '[data-testid="kirby-mcfarland-tube"]',
          actionType: 'drag',
          label: isAr ? 'اغمس الماسحة' : 'Dip swab',
        };
      }
      if (!state.swabSqueezed) {
        return {
          stepKey: 'kirby-squeeze',
          fromSelector: '[data-testid="kirby-sterile-swab"]',
          toSelector: '[data-testid="kirby-mcfarland-tube"]',
          actionType: 'drag',
          label: isAr ? 'اعصر الفائض' : 'Squeeze wall',
        };
      }
      if (state.awaitingRotation) {
        return {
          stepKey: `kirby-rotate-${state.streakPass}`,
          fromSelector: '[data-testid="kirby-plate-rim-handle"]',
          actionType: 'tap',
          label: isAr ? 'أدِر 60°' : 'Rotate 60°',
        };
      }
      if (state.lawnCoveragePct < 100) {
        return {
          stepKey: `kirby-streak-${state.streakPass}`,
          fromSelector: '[data-testid="kirby-sterile-swab"]',
          toSelector: '[data-testid="kirby-plate-rim-handle"]',
          actionType: 'drag',
          label: isAr ? 'خطّط السطح' : 'Streak lawn',
        };
      }
      return {
        stepKey: 'kirby-to-s2',
        fromSelector: '[data-testid="kirby-proceed-scene2-btn"]',
        actionType: 'tap',
        label: isAr ? 'التالي: الأقراص' : 'Next: Discs',
      };
    }

    if (state.scene === 'discs-incubation') {
      const discOrder: AntibioticDiscId[] = ['AMP', 'CIP', 'GEN', 'CRO'];
      const placedIds = new Set(state.placedDiscs.map((d) => d.id));
      const nextDisc = discOrder.find((id) => !placedIds.has(id));
      if (nextDisc) {
        return {
          stepKey: `kirby-place-${nextDisc}`,
          fromSelector: `[data-testid="kirby-tray-disc-${nextDisc}"]`,
          toSelector: '[data-testid="kirby-sterile-forceps"]',
          actionType: 'drag',
          label: isAr ? `ضع ${nextDisc}` : `Place ${nextDisc}`,
        };
      }
      const unpressed = state.placedDiscs.find((d) => !d.pressed);
      if (unpressed) {
        return {
          stepKey: `kirby-press-${unpressed.id}`,
          fromSelector: `[data-testid="kirby-placed-disc-${unpressed.id}"]`,
          actionType: 'tap',
          label: isAr ? 'ثبّت القرص' : 'Press disc',
        };
      }
      if (!state.plateInIncubator) {
        return {
          stepKey: 'kirby-incubate',
          fromSelector: '[data-testid="kirby-closed-plate-draggable"]',
          toSelector: '[data-testid="kirby-incubator-bay"]',
          actionType: 'drag',
          label: isAr ? 'حضن 35°C' : 'Incubate 35°C',
        };
      }
      if (state.incubationComplete) {
        return {
          stepKey: 'kirby-to-s3',
          fromSelector: '[data-testid="kirby-proceed-scene3-btn"]',
          actionType: 'tap',
          label: isAr ? 'التالي: القياس' : 'Next: Measure',
        };
      }
      return null;
    }

    const pendingEval = (['AMP', 'CIP', 'GEN', 'CRO'] as AntibioticDiscId[]).find(
      (id) => state.loggedMm[id] === null || state.selectedCategory[id] === null
    );
    if (pendingEval) {
      return {
        stepKey: `kirby-eval-${pendingEval}`,
        fromSelector: `[data-testid="kirby-eval-row-${pendingEval}"]`,
        actionType: 'tap',
        label: isAr ? 'قِس وصنّف' : 'Measure S/I/R',
      };
    }
    return {
      stepKey: 'kirby-submit',
      fromSelector: '[data-testid="kirby-submit-verdict-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتماد التقرير' : 'Submit report',
    };
  }, [isAr, labPadOpen, resultModalOpen, state]);

  return (
    <div
      data-testid="kirby-workbench"
      className="h-[100dvh] w-full overflow-hidden flex flex-col studio-backdrop text-slate-900 select-none"
    >
      {/* UNIFIED STUDIO TOP BAR */}
      <StudioTopBar
        backLabel={isAr ? 'المختبر' : 'Labs'}
        onBack={onExit}
        onReset={handleReset}
        resetLabel={isAr ? 'إعادة' : 'Reset'}
        goalText={goalText}
        goalIcon={
          <ShieldCheck
            className="w-3.5 h-3.5 text-sky-400 shrink-0"
            aria-hidden="true"
          />
        }
        muted={muted}
        onToggleMute={onToggleMute}
        backTestId="kirby-back-btn"
        resetTestId="kirby-reset-btn"
        goalTestId="kirby-goal-pill"
        extraRightSlot={
          <button
            type="button"
            data-testid="kirby-labpad-btn"
            data-tour="labpad-trigger"
            onClick={() => {
              labAudio.playClick();
              setLabPadOpen(true);
              pushOverlayHistory();
            }}
            className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-400/70 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-transform duration-150 active:scale-95"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">LabPad</span>
          </button>
        }
      />

      {/* COMPACT 3-SCENE STEP INDICATOR */}
      <div className="shrink-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-slate-200 shadow-xs max-w-full overflow-x-auto scrollbar-none">
          {sceneSteps.map((step) => {
            const isCurrent = state.scene === step.id;
            const isPast =
              (step.id === 'inoculation' && state.scene !== 'inoculation') ||
              (step.id === 'discs-incubation' && state.scene === 'measurement');
            return (
              <div
                key={step.id}
                data-testid={`kirby-step-${step.id}`}
                className={`px-2.5 py-1 rounded-xl text-[10.5px] sm:text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isCurrent
                    ? 'bg-sky-600 text-white shadow-xs'
                    : isPast
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'text-slate-500'
                }`}
              >
                <span
                  dir="ltr"
                  className={`w-4 h-4 rounded-full font-lab-mono text-[10px] flex items-center justify-center shrink-0 ${
                    isCurrent
                      ? 'bg-white/20 text-white'
                      : isPast
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isPast ? '✓' : step.num}
                </span>
                <span>{isAr ? step.ar : step.en}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* FLOATING TOAST NOTIFICATION */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="kirby-toast"
          className={`fixed bottom-20 sm:bottom-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-2xl border-2 shadow-lg text-xs font-extrabold text-center leading-snug ${
            toast.tone === 'success'
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : toast.tone === 'warning'
                ? 'bg-amber-400 border-amber-600 text-slate-950'
                : toast.tone === 'error'
                  ? 'bg-rose-600 border-rose-700 text-white'
                  : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* MAIN TACTILE WORKBENCH STAGE */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col px-3 sm:px-6 pb-2 pt-1">
        {state.scene === 'inoculation' && (
          <KirbyScene1Inoculation
            state={state}
            onDipSwab={handleDipSwab}
            onAdvanceWallSqueeze={handleAdvanceWallSqueeze}
            onAdvanceLawnStreak={handleAdvanceLawnStreak}
            onCompleteRotation60={handleCompleteRotation60}
            onProceedToScene2={handleProceedToScene2}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {state.scene === 'discs-incubation' && (
          <KirbyScene2DiscsIncubation
            state={state}
            onPlaceDisc={handlePlaceDisc}
            onPressDisc={handlePressDisc}
            onLoadPlateIntoIncubator={handleLoadPlateIntoIncubator}
            onProceedToScene3={handleProceedToScene3}
            onWarn={(msg) => {
              if (shouldShowAlert) showToast('warning', msg);
            }}
          />
        )}

        {state.scene === 'measurement' && (
          <KirbyScene3Measurement
            state={state}
            onLogMeasurement={handleLogMeasurement}
            onSelectCategory={handleSelectCategory}
            onSubmitVerdict={handleSubmitVerdict}
          />
        )}
      </main>

      {/* LABPAD MODAL */}
      <KirbyLabPadModal
        open={labPadOpen}
        state={state}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
      />

      {/* STANDARDIZED STUDIO RESULT MODAL */}
      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          labId="kirby-bauer-ast"
          testId="kirby-result-modal"
          passed={evaluation.passed}
          accuracyScore={evaluation.accuracyScore}
          xpBadge={evaluation.passed ? '+420 XP' : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير اختبار الحساسية الدوائية (CLSI M100) — مطابق ✓'
                : 'CLSI M100 Susceptibility Report — Passed ✓'
              : isAr
                ? 'تقرير اختبار الحساسية الدوائية (CLSI M100) — يتطلب مراجعة'
                : 'CLSI M100 Susceptibility Report — Review Needed'
          }
          subtitle={
            isAr
              ? `العزلة ${state.isolateId} (E. coli) · الدقة ${evaluation.accuracyScore}%`
              : `Isolate ${state.isolateId} (E. coli) · Accuracy ${evaluation.accuracyScore}%`
          }
          rows={resultRows}
          diagnoses={resultDiagnoses}
          compendialReference={KIRBY_COMPENDIAL_REFERENCE}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            handleReset();
          }}
          onBack={() => {
            closeOverlayCleanly(() => setResultModalOpen(false));
            onExit();
          }}
          retryLabel={isAr ? 'إعادة الاختبار من جديد' : 'Retry AST Simulation'}
          backLabel={isAr ? 'العودة إلى قائمة التجارب' : 'Return to Lab Catalog'}
        />
      )}

      {/* Training-Only Universal Ghost-Hand Guidance Overlay */}
      <DomGhostDragCue
        active={!isExamMode && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="kirby-ghost-cue"
      />
    </div>
  );
}

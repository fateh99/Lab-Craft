import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  CLEANROOM_ZONES,
  CleanroomZoneId,
  EmDebriefResult,
  EmSamplingPointId,
  EmScenarioId,
  EmScene1State,
  EmScene2State,
  EmSceneId,
  EmVerdictId,
  FingerId,
  SAMPLING_POINT_META,
  advanceActiveAirSampling,
  advanceDualIncubation,
  advanceSettleExposure,
  buildEmScenario,
  createInitialEmScene1State,
  createInitialEmScene2State,
  evaluateCleanroomEmFinal,
  getAvailableScenariosForZone,
  loadPlateIntoIncubator,
  openSettlePlateLid,
  placeRodacOnSurface,
  placeSettlePlate,
  pressRodacStraight,
  printGloveFinger,
  recapActiveAirPlate,
  recapGlovePlate,
  recapRodacPlate,
  recapSettlePlate,
  recordFirstAirViolation,
  removeActiveAirPlate,
  scrubIpaWipe,
  seatActiveAirPlate,
  toggleSamplerHead,
  uncapActiveAirPlate,
  uncapGlovePlate,
  uncapRodacPlate,
} from '../../engine/cleanroomEmEngine';
import { createHistoryState, isLabCraftHistoryState } from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { CleanroomLabPadModal } from './CleanroomLabPadModal';
import { CleanroomScene1Air } from './CleanroomScene1Air';
import { CleanroomScene2Surface } from './CleanroomScene2Surface';
import { CleanroomScene3Verdict } from './CleanroomScene3Verdict';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface CleanroomEmWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ToastState = BilingualToastState;

function pickRandomScenario(zoneId: CleanroomZoneId): EmScenarioId {
  const pool = getAvailableScenariosForZone(zoneId);
  return pool[Math.floor(Math.random() * pool.length)];
}

function parseInitialParams(): {
  zoneId: CleanroomZoneId;
  scene: 'setup' | EmSceneId;
  scenarioId: EmScenarioId;
} {
  if (typeof window === 'undefined') {
    return {
      zoneId: 'grade-a',
      scene: 'setup',
      scenarioId: pickRandomScenario('grade-a'),
    };
  }
  const params = new URLSearchParams(window.location.search);
  const zParam = params.get('zone');
  const zoneId: CleanroomZoneId = zParam === 'grade-b' ? 'grade-b' : 'grade-a';

  const sParam = params.get('scene');
  let scene: 'setup' | EmSceneId = 'setup';
  if (sParam === '1' || sParam === 'air') scene = 'air';
  else if (sParam === '2' || sParam === 'surface') scene = 'surface';
  else if (sParam === '3' || sParam === 'verdict') scene = 'verdict';

  const scParam = params.get('scenario') as EmScenarioId | null;
  const available = getAvailableScenariosForZone(zoneId);
  const scenarioId =
    scParam && available.includes(scParam) ? scParam : pickRandomScenario(zoneId);

  return { zoneId, scene, scenarioId };
}

export function CleanroomEmWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}: CleanroomEmWorkbenchProps) {
  const { lang, toggleLang } = useI18n();
  const isAr = lang === 'ar';

  const init = useMemo(() => parseInitialParams(), []);
  const [zoneId, setZoneId] = useState<CleanroomZoneId>(init.zoneId);
  const [scenarioId, setScenarioId] = useState<EmScenarioId>(init.scenarioId);
  const [scene, setScene] = useState<'setup' | EmSceneId>(init.scene);

  const [scene1, setScene1] = useState<EmScene1State>(() => createInitialEmScene1State());
  const [scene2, setScene2] = useState<EmScene2State>(() => createInitialEmScene2State());

  const [selectedBreachedPoints, setSelectedBreachedPoints] = useState<EmSamplingPointId[]>([]);
  const [selectedAllCompliant, setSelectedAllCompliant] = useState(false);
  const [selectedVerdict, setSelectedVerdict] = useState<EmVerdictId | null>(null);

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [debrief, setDebrief] = useState<EmDebriefResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const overlayPushedRef = useRef(false);
  const ignoringPopRef = useRef(false);
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount, triggerShowMe } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const scenario = useMemo(() => buildEmScenario(zoneId, scenarioId), [zoneId, scenarioId]);
  const zone = CLEANROOM_ZONES[zoneId];

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
    if ((tone === 'warning' || tone === 'error') && !shouldShowAlert) return;
    setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4000);
  }, [shouldShowAlert]);

  useEffect(() => {
    return () => {
      stopNarration();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const pushOverlayHistory = useCallback(() => {
    try {
      window.history.pushState(createHistoryState(2, 'cleanroom_em_overlay'), '');
      overlayPushedRef.current = true;
    } catch {
      // ignore
    }
  }, []);

  const closeOverlayCleanly = useCallback((closeFn: () => void) => {
    closeFn();
    if (overlayPushedRef.current) {
      overlayPushedRef.current = false;
      ignoringPopRef.current = true;
      try {
        window.history.back();
      } catch {
        ignoringPopRef.current = false;
      }
      window.setTimeout(() => {
        ignoringPopRef.current = false;
      }, 250);
    }
  }, []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (labPadOpen) {
        overlayPushedRef.current = false;
        setLabPadOpen(false);
        return;
      }
      if (resultModalOpen) {
        overlayPushedRef.current = false;
        setResultModalOpen(false);
        return;
      }
      if (isLabCraftHistoryState(e.state) && e.state.route === 'dashboard') {
        onExit();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [labPadOpen, resultModalOpen, onExit]);

  useEffect(() => {
    if (scene1.completed) {
      markStepDone?.('active-air-and-particles');
    }
    if (scene2.completed) {
      markStepDone?.('settle-plates-and-gloves');
    }
    if (debrief !== null) {
      markStepDone?.('audit-grade-limits');
    }
  }, [markStepDone, scene1.completed, scene2.completed, debrief]);

  const handleStartMonitoring = useCallback(() => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setScene1(createInitialEmScene1State());
    setScene2(createInitialEmScene2State());
    setSelectedBreachedPoints([]);
    setSelectedAllCompliant(false);
    setSelectedVerdict(null);
    setDebrief(null);
    setResultModalOpen(false);
    setScene('air');
    void narrateCue('cleanroom_scene1_air', lang);
  }, [diagnostics, lang]);

  // ============================================================================
  // SCENE 1 HANDLERS — ACTIVE AIR & SETTLE PLATE
  // ============================================================================

  const handleToggleHead = useCallback(
    (open: boolean) => {
      setScene1((prev) => {
        const res = toggleSamplerHead(prev, open);
        if (res.alert === 'seat-plate-first') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'ضع طبق Active Air المكشوف داخل مقعد الساحبة أولاً قبل إقفال الرأس المثقّب!', en: 'Seat the open Active Air TSA plate inside the sampler before locking the perforated head!' }
          );
        } else {
          labAudio.playCapTwist();
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleUncapActivePlate = useCallback(() => {
    labAudio.playCapTwist();
    setScene1((prev) => uncapActiveAirPlate(prev));
  }, []);

  const handleSeatActivePlate = useCallback(() => {
    setScene1((prev) => {
      const res = seatActiveAirPlate(prev);
      if (res.alert === 'open-head-first') {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'افتح الرأس المثقّب لساحبة الهواء أولاً!', en: 'Remove the perforated stainless head first!' }
        );
      } else if (res.alert === 'uncap-first') {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'اسحب غطاء طبق Active Air أولاً قبل تركيبه!', en: 'Uncap the Active Air plate first!' }
        );
      } else {
        labAudio.playPipetteSnap();
        showToast(
          'info',
          { ar: 'تم تثبيت طبق TSA ✓ — أعد الرأس المثقّب فوق الساحبة ثم اضغط مطولاً على المستشعر.', en: 'TSA plate seated ✓ — lock the 300-hole head back on, then press-hold START.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleAdvanceAirSample = useCallback(
    (deltaL: number) => {
      setScene1((prev) => {
        const res = advanceActiveAirSampling(prev, deltaL);
        if (res.alert === 'not-ready') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'ثبّت الطبق وأقفل الرأس الفولاذي المثقّب أولاً قبل تشغيل الساحبة!', en: 'Seat the open plate and lock the perforated head before starting the sampler!' }
          );
        } else if (res.alert === 'done') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تم سحب 1000 L (1 m³) ✓ — افتح الرأس وأخرج الطبق وأغلقه بغطائه.', en: '1000 L (1 m³) drawn ✓ — remove head, retrieve plate, and replace lid.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleRemoveActivePlate = useCallback(() => {
    setScene1((prev) => {
      const res = removeActiveAirPlate(prev);
      if (res.alert === 'ok') {
        labAudio.playSoftPop();
      }
      return res.state;
    });
  }, []);

  const handleRecapActivePlate = useCallback(() => {
    labAudio.playSuccess();
    setScene1((prev) => {
      const next = recapActiveAirPlate(prev);
      if (next.completed) {
        void narrateCue('step_cleanroom_air_done', lang);
      }
      return next;
    });
  }, [lang]);

  const handleFirstAirViolation = useCallback(() => {
    if (!isRealistic) labAudio.playError();
    logMistake?.({
      id: 'mistake-cleanroom-first-air',
      code: 'cleanroom-first-air',
      severity: 'critical',
      stepNumber: 1,
      whatWentWrong: {
        ar: 'تم قطع مسار الهواء الأولي (First Air) فوق القوارير العقيمة المفتوحة أثناء وضع الطبق.',
        en: 'Unidirectional First Air stream was interrupted directly over open sterile vials.',
      },
      whyThisHappened: {
        ar: 'مرور اليد أو الطبق بين فلتر HEPA والقارورة المفتوحة يجرف جزيئات وملوثات نحو المنتج العقيم.',
        en: 'Placing hands or plates between the HEPA diffuser and open vials sheds particles directly into product.',
      },
      whatIsCorrect: {
        ar: 'ضع الطبق الترسيبي جانباً في مسار التدفق الصفحي بعيداً عن فوق القوارير المفتوحة.',
        en: 'Position settle plates beside open vials so First Air reaches product unobstructed.',
      },
    });
    setScene1((prev) => recordFirstAirViolation(prev));
    showToast(
      'error',
      { ar: 'خطأ حرج: قطعت مسار الهواء الأولي First Air فوق القوارير المفتوحة!', en: 'CRITICAL EU GMP ANNEX 1 ALERT: You interrupted First Air directly over open sterile vials!' }
    );
  }, [isRealistic, logMistake, showToast]);

  const handlePlaceSettlePlate = useCallback(() => {
    labAudio.playSoftPop();
    setScene1((prev) => placeSettlePlate(prev));
    showToast(
      'info',
      { ar: 'موضع صحيح بجانب القوارير ✓ — اسحب الغطاء جانباً لبدء التعريض (4 ساعات).', en: 'Placed safely beside vials ✓ — swipe lid off face-down to start 4 h exposure.' }
    );
  }, [isAr, showToast]);

  const handleOpenSettleLid = useCallback(() => {
    labAudio.playCapTwist();
    setScene1((prev) => openSettlePlateLid(prev));
  }, []);

  const handleAdvanceSettleExposure = useCallback(
    (deltaH: number) => {
      setScene1((prev) => {
        const res = advanceSettleExposure(prev, deltaH);
        if (res.doneNow) {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتمل التعريض (4.0 ساعات) ✓ — أعد سحب الغطاء لإغلاق الطبق الترسيبي.', en: '4.0-hour settle exposure finished ✓ — drag lid back onto Settle Plate.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleRecapSettlePlate = useCallback(() => {
    labAudio.playSuccess();
    setScene1((prev) => {
      const next = recapSettlePlate(prev);
      if (next.completed) {
        void narrateCue('step_cleanroom_air_done', lang);
      }
      return next;
    });
  }, [lang]);

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setScene('surface');
    void narrateCue('cleanroom_scene2_surface', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS — RODAC, 70% IPA WIPE, 5-FINGER GLOVE & DUAL INCUBATOR
  // ============================================================================

  const handleUncapRodac = useCallback(() => {
    labAudio.playCapTwist();
    setScene2((prev) => uncapRodacPlate(prev));
  }, []);

  const handlePlaceRodac = useCallback(() => {
    setScene2((prev) => {
      const res = placeRodacOnSurface(prev);
      if (res.alert === 'uncap-first') {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'اسحب غطاء طبق RODAC أولاً!', en: 'Swipe the RODAC lid off first!' }
        );
      } else {
        labAudio.playSoftPop();
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handlePressRodac = useCallback(
    (deltaPct: number, driftSvg: number) => {
      setScene2((prev) => {
        const res = pressRodacStraight(prev, deltaPct, driftSvg);
        if (res.alert === 'smear-violation') {
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: 'mistake-cleanroom-rodac-smear',
            code: 'cleanroom-rodac-smear',
            severity: 'major',
            stepNumber: 2,
            whatWentWrong: {
              ar: 'تم تحريك أو سحب طبق RODAC المحدّب جانبياً أثناء ملامسة السطح.',
              en: 'Convex RODAC contact plate was slid sideways across the surface during pressing.',
            },
            whyThisHappened: {
              ar: 'الانزلاق يمسح المستعمرات ويخرّب سطح الآغار المحدّب فلا يمكن عدّ CFU بدقة.',
              en: 'Lateral smearing shears the agar meniscus and blurs colonies across the plate.',
            },
            whatIsCorrect: {
              ar: 'اضغط طبق RODAC عمودياً وبثبات تام دون أي إزاحة جانبية.',
              en: 'Apply firm vertical pressure without lateral sliding during RODAC contact.',
            },
          });
          showToast(
            'error',
            { ar: 'لا تُحرّك أو تُدِر طبق RODAC أثناء الضغط — التزحلق يُتلف الآغار ويشوّه العدّ!', en: 'SOP Violation: Never slide or twist the convex RODAC plate while pressing — smearing ruins colony counts!' }
          );
        } else if (res.alert === 'done') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتمل ضغط RODAC العمودي ✓ — أغلقه بغطائه ثم امسح بقايا الآغار فوراً بممسحة 70% IPA!', en: 'Vertical RODAC contact complete ✓ — recap it, then immediately wipe agar residue with sterile 70% IPA!' }
          );
        }
        return res.state;
      });
    },
    [isRealistic, logMistake, showToast]
  );

  const handleRecapRodac = useCallback(() => {
    labAudio.playCapTwist();
    setScene2((prev) => recapRodacPlate(prev));
  }, []);

  const handleScrubIpa = useCallback(
    (deltaPct: number) => {
      setScene2((prev) => {
        const res = scrubIpaWipe(prev, deltaPct);
        if (res.alert === 'done') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تم مسح بقايا آغار RODAC بـ 70% IPA ✓ — نفّذ الآن بصمة القفازات ذات الأصابع الخمسة.', en: 'RODAC agar residue wiped clean with 70% IPA ✓ — perform the 5-Finger Glove Print next.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleUncapGlovePlate = useCallback(() => {
    labAudio.playCapTwist();
    setScene2((prev) => uncapGlovePlate(prev));
  }, []);

  const handlePrintFinger = useCallback(
    (finger: FingerId) => {
      setScene2((prev) => {
        const res = printGloveFinger(prev, finger);
        if (res.alert === 'all-five-done') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'اكتملت بصمة الأصابع الخمسة (5/5) ✓ — أغلق طبق القفازات واسحب الأطباق الأربعة للحاضنة.', en: 'All 5 gloved fingertips printed (5/5) ✓ — recap and load all 4 plates into the Dual Incubator.' }
          );
        } else if (res.alert === 'ok') {
          labAudio.playSoftPop();
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleRecapGlovePlate = useCallback(() => {
    labAudio.playCapTwist();
    setScene2((prev) => recapGlovePlate(prev));
  }, []);

  const handleLoadIncubator = useCallback(
    (plate: EmSamplingPointId) => {
      setScene2((prev) => {
        const res = loadPlateIntoIncubator(prev, plate);
        if (res.alert === 'missing-ipa-wipe') {
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: 'mistake-cleanroom-missing-ipa',
            code: 'cleanroom-missing-ipa',
            severity: 'critical',
            stepNumber: 2,
            whatWentWrong: {
              ar: 'تم إهمال مسح بقايا آغار RODAC بممسحة 70% IPA المعقمة بعد أخذ العينة.',
              en: 'Post-RODAC sterile 70% IPA surface wipe was skipped after contact sampling.',
            },
            whyThisHappened: {
              ar: 'ترك بقايا الوسط المغذي على الفولاذ المقاوم للصدأ يغذي نمو الجراثيم وتكوين الأغشية الحيوية.',
              en: 'Residual nutrient agar on stainless steel supports subsequent microbial proliferation.',
            },
            whatIsCorrect: {
              ar: 'امسح موضع RODAC بممسحة 70% IPA المعقمة فوراً بعد إغلاق الطبق وقبل الحضن.',
              en: 'Scrub the sampled spot thoroughly with sterile 70% IPA before loading plates into the incubator.',
            },
          });
          showToast(
            'error',
            { ar: 'تحذير GMP: ترك بقايا آغار RODAC على السطح يخلق بيئة مغذية لنمو الجراثيم — يجب مسح المكان بكحول 70% IPA فوراً!', en: 'GMP ALERT: Leaving RODAC agar residue on stainless steel feeds microbial growth — scrub the spot with sterile 70% IPA first!' }
          );
        } else if (res.alert === 'plate-not-ready') {
          if (!isRealistic) labAudio.playError();
          showToast(
            'warning',
            { ar: 'أتمّ أخذ العينة وأغلق غطاء الطبق أولاً!', en: 'Finish sampling and recap this plate first!' }
          );
        } else if (res.alert === 'all-loaded') {
          labAudio.playSuccess();
          showToast(
            'info',
            { ar: 'تم تحميل الأطباق الأربعة ✓ — بدأ الحضن المتسلسل (30–35 °C ثم 20–25 °C)...', en: 'All 4 plates loaded ✓ — sequential dual incubation (30–35 °C → 20–25 °C) running...' }
          );
        } else {
          labAudio.playPipetteSnap();
        }
        return res.state;
      });
    },
    [isRealistic, logMistake, showToast]
  );

  const handleAdvanceIncubation = useCallback(
    (deltaPct: number) => {
      setScene2((prev) => {
        const res = advanceDualIncubation(prev, deltaPct);
        if (res.doneNow) {
          labAudio.playSuccess();
          void narrateCue('step_cleanroom_incubated', lang);
        }
        return res.state;
      });
    },
    [lang]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setScene('verdict');
    void narrateCue('cleanroom_scene3_verdict', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS & DEBRIEF
  // ============================================================================

  const handleToggleBreachedPoint = useCallback((pt: EmSamplingPointId) => {
    labAudio.playSoftPop();
    setSelectedAllCompliant(false);
    setSelectedBreachedPoints((prev) =>
      prev.includes(pt) ? prev.filter((item) => item !== pt) : [...prev, pt]
    );
  }, []);

  const handleSelectAllCompliant = useCallback(() => {
    labAudio.playSoftPop();
    setSelectedAllCompliant(true);
    setSelectedBreachedPoints([]);
  }, []);

  const handleSubmitReport = useCallback(() => {
    const res = evaluateCleanroomEmFinal({
      scenario,
      scene1,
      scene2,
      selectedBreachedPoints,
      selectedAllCompliant,
      selectedVerdict,
    });
    for (const d of res.deductions) {
      logMistake?.({
        id: `mistake-cleanroom-${d.code}`,
        code: d.code,
        severity: d.penalty >= 15 ? 'critical' : 'major',
        pointsLost: d.penalty,
        whatWentWrong: d.label,
        whyThisHappened: {
          ar: 'الإخلال بضوابط الهواء الأولي First Air أو المسح بـ 70% IPA أو تصنيف حدود EU GMP Annex 1 يبطل موثوقية المراقبة البيئية.',
          en: 'Breaching First Air, RODAC technique, 70% IPA sanitization, or EU GMP Annex 1 limits compromises aseptic EM data integrity.',
        },
        whatIsCorrect: {
          ar: 'حافظ على مسار First Air، امسح موضع RODAC بـ 70% IPA، وطابق CRR% وحدود Grade A/B عند التقييم.',
          en: 'Protect First Air, wipe after RODAC with 70% IPA, and classify CRR% and Grade A/B limits accurately.',
        },
      });
    }
    if (!res.breachedPointsCorrect || !res.verdictCorrect) {
      logMistake?.({
        id: 'mistake-cleanroom-verdict',
        code: 'wrong-submission-verdict',
        severity: 'critical',
        stepNumber: 3,
        whatWentWrong: {
          ar: 'تم تحديد نقاط التجاوز أو قرار CAPA النهائي للغرفة النظيفة بشكل غير مطابق لنتائج الأطباق.',
          en: 'Flagged sampling point(s) or final Cleanroom QA/CAPA verdict did not match plate recovery.',
        },
        whyThisHappened: {
          ar: 'تجاهل مستعمرات Grade A (> 0 CFU) أو أخطاء تقييم CRR% يؤدي لقبول دفعة غير مطابقة أو CAPA خاطئ.',
          en: 'Missing a Grade A >0 CFU breach or misreading CRR% compromises sterile batch disposition.',
        },
        whatIsCorrect: {
          ar: 'طابق عدّ كل نقطة مع حدود Grade A/B وقاعدة USP <1116> CRR% لاختيار إجراء CAPA الصحيح.',
          en: 'Cross-check every plate against Grade A/B Action/Alert limits and USP <1116> CRR% before submitting.',
        },
      });
    }
    setDebrief(res);
    pushOverlayHistory();
    setResultModalOpen(true);

    if (res.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_cleanroom_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_cleanroom_fail', lang);
    }
    onCompleted(res.score, res.passed);
  }, [
    scenario,
    scene1,
    scene2,
    selectedBreachedPoints,
    selectedAllCompliant,
    selectedVerdict,
    logMistake,
    pushOverlayHistory,
    lang,
    onCompleted,
  ]);

  const handleRetryNewShift = useCallback(() => {
    closeOverlayCleanly(() => setResultModalOpen(false));
    diagnostics?.resetDiagnostics();
    setDebrief(null);
    setScenarioId(pickRandomScenario(zoneId));
    setScene1(createInitialEmScene1State());
    setScene2(createInitialEmScene2State());
    setSelectedBreachedPoints([]);
    setSelectedAllCompliant(false);
    setSelectedVerdict(null);
    setScene('setup');
  }, [closeOverlayCleanly, diagnostics, zoneId]);

  const verdictLabel = (v: EmVerdictId | null) => {
    if (v === 'pass') return isAr ? 'تحت السيطرة — استمرار الإنتاج (PASS)' : 'In Control (PASS)';
    if (v === 'alert') return isAr ? 'تجاوز حد التنبيه — مراقبة وتكثيف الفحص' : 'Alert Level — Trend & Monitor';
    if (v === 'action-fail')
      return isAr
        ? 'تجاوز حد العمل — إيقاف وتحقيق انحراف و CAPA (FAIL)'
        : 'Action Limit Breached — Deviation, ID & CAPA (FAIL)';
    return '—';
  };

  const formatPointList = (pts: EmSamplingPointId[]) => {
    if (pts.length === 0) return isAr ? 'جميع النقاط مطابقة' : 'All Points Within Limits';
    return pts.map((p) => SAMPLING_POINT_META[p].shortCode).join(', ');
  };

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!debrief) return [];
    return [
      {
        id: 'zone-crr',
        parameter: isAr ? 'تصنيف الغرفة و USP <1116> CRR%' : 'Cleanroom Zone & USP <1116> CRR%',
        target: `${zone.shortCode} (CRR < ${zone.usp1116CrrLimitPct}%)`,
        yours: `CRR = ${scenario.crrPercent.toFixed(2)}%`,
        inSpec: scenario.crrPercent < zone.usp1116CrrLimitPct,
      },
      {
        id: 'points',
        parameter: isAr ? 'نقاط التجاوز المحددة' : 'Flagged Sampling Point(s)',
        target: formatPointList(debrief.expectedBreachedPoints),
        yours: selectedAllCompliant
          ? isAr
            ? 'جميع النقاط مطابقة'
            : 'All Points Within Limits'
          : formatPointList(selectedBreachedPoints),
        inSpec: debrief.breachedPointsCorrect,
        monoValues: false,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'قرار QA و CAPA النهائي' : 'Cleanroom QA & CAPA Verdict',
        target: verdictLabel(debrief.expectedVerdict),
        yours: verdictLabel(selectedVerdict),
        inSpec: debrief.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [debrief, zone, scenario, selectedAllCompliant, selectedBreachedPoints, selectedVerdict, isAr]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!debrief) return [];
    const items: StudioDiagnosisItem[] = [
      {
        id: 'summary',
        severity: debrief.passed ? 'success' : 'error',
        title: isAr ? 'الخلاصة الدستورية وإجراء CAPA' : 'Regulatory Debrief & CAPA Decision',
        body: debrief.summary[lang],
      },
      {
        id: 'usp1116-crr',
        severity: 'success',
        title: isAr
          ? 'لماذا يعتمد USP <1116> على معدل الاسترداد (CRR%) وليس أعداد CFU المطلقة فقط؟'
          : 'Why USP <1116> Emphasizes Contamination Recovery Rate (CRR%) Over Absolute CFU',
        body: isAr
          ? 'في الغرف العقيمة ISO 5، تكون أغلب العينات صفرية، وهامش خطأ عدّ الأطباق لا يسمح بالتفريق الإحصائي بين 1 و 2 CFU. لذلك يركّز USP <1116> على تكرار الاسترداد الموجب (CRR%) كإنذار أدق لفقدان السيطرة، بينما تُلزم EU GMP Annex 1 بالتحقيق والتعريف لكل مستعمرة في الدرجة A.'
          : 'In ISO 5 aseptic zones most samples yield 0 CFU and plate recovery variability cannot statistically separate 1 vs. 2 CFU. USP <1116> therefore trends frequency of non-zero events (CRR%), complemented by EU GMP Annex 1 strict No Growth action limits.',
      },
      {
        id: 'flora-and-sop',
        severity: 'success',
        title: isAr
          ? 'الفلورا الجلدية مقابل الأبواغ، والهواء الأولي First Air، ومسح 70% IPA بعد RODAC'
          : 'Skin Flora vs. Sporeformers, First Air & Post-RODAC 70% IPA Wiping',
        body: isAr
          ? 'تدل S. epidermidis على خلل في القفازات أو تقنية المشغّل (إعادة تأهيل)، بينما تدل أبواغ Bacillus أو فطر Aspergillus على حاجة ماسة لمبيد بوغي (Sporicide) لأن 70% IPA لا يقتل الأبواغ. كما أن حماية First Air ومسح بقايا آغار RODAC بـ 70% IPA يمنعان تلوث القوارير المفتوحة ونمو البكتيريا على الأسطح.'
          : 'Human skin flora (S. epidermidis) directs CAPA toward operator gowning/technique retraining, whereas Bacillus spores or Aspergillus mold require sporicidal decontamination (70% IPA is non-sporicidal). Preserving First Air and wiping RODAC nutrient residue with 70% IPA prevent direct contamination and surface biofilm growth.',
      },
    ];
    for (const d of debrief.deductions) {
      items.push({
        id: d.code,
        severity: 'warning',
        title: isAr ? `ملاحظة GMP (−${d.penalty} نقطة)` : `GMP SOP Deviation (−${d.penalty} pts)`,
        body: d.label[lang],
      });
    }
    return items;
  }, [debrief, lang, isAr]);

  const progressSteps: Array<{ id: EmSceneId; label: string }> = [
    { id: 'air', label: isAr ? '١. الهواء النشط والترسيبي' : '1. Active & Settle Air' },
    { id: 'surface', label: isAr ? '٢. RODAC والقفازات والحضن' : '2. RODAC, Gloves & Incubate' },
    { id: 'verdict', label: isAr ? '٣. العدّ و CRR و CAPA' : '3. Count, CRR & CAPA' },
  ];

  const sceneOrder: Record<EmSceneId, number> = {
    air: 1,
    surface: 2,
    verdict: 3,
  };

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isRealistic || resultModalOpen || labPadOpen) return null;

    if (scene === 'setup') {
      return {
        stepKey: 'em-setup-start',
        fromSelector: '[data-testid="cleanroom-start-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'air') {
      if (!scene1.samplerHeadOpen) {
        return {
          stepKey: 'em-s1-open-head',
          fromSelector: '[data-testid="cleanroom-sampler-head"]',
          actionType: 'tap',
          label: isAr ? 'افتح الرأس' : 'Open head',
        };
      }
      if (!scene1.activePlateUncapped) {
        return {
          stepKey: 'em-s1-uncap-active',
          fromSelector: '[data-testid="cleanroom-active-plate-tray"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Uncap plate',
        };
      }
      if (!scene1.activePlateSeated) {
        return {
          stepKey: 'em-s1-seat-active',
          fromSelector: '[data-testid="cleanroom-active-plate-tray"]',
          toSelector: '[data-testid="cleanroom-sampler-sensor"]',
          actionType: 'drag',
          label: isAr ? 'ضع الطبق هنا' : 'Seat plate',
        };
      }
      if (!scene1.samplerHeadLocked) {
        return {
          stepKey: 'em-s1-lock-head',
          fromSelector: '[data-testid="cleanroom-detached-head"]',
          toSelector: '[data-testid="cleanroom-sampler-sensor"]',
          actionType: 'drag',
          label: isAr ? 'أغلق الرأس' : 'Lock head',
        };
      }
      if (!scene1.airSampleDone) {
        return {
          stepKey: 'em-s1-sample-air',
          fromSelector: '[data-testid="cleanroom-sampler-head"]',
          actionType: 'tap',
          label: isAr ? 'شغّل السحب' : 'Sample 1000 L',
        };
      }
      if (!scene1.activePlateRemoved) {
        return {
          stepKey: 'em-s1-remove-active',
          fromSelector: '[data-testid="cleanroom-seated-active-plate"]',
          actionType: 'tap',
          label: isAr ? 'أخرج الطبق' : 'Remove plate',
        };
      }
      if (!scene1.activePlateRecapped) {
        return {
          stepKey: 'em-s1-recap-active',
          fromSelector: '[data-testid="cleanroom-active-lid-waiting"]',
          toSelector: '[data-testid="cleanroom-active-plate-tray"]',
          actionType: 'drag',
          label: isAr ? 'غطِّ الطبق' : 'Recap plate',
        };
      }
      if (!scene1.settlePlatePlaced) {
        return {
          stepKey: 'em-s1-place-settle',
          fromSelector: '[data-testid="cleanroom-settle-plate-tray"]',
          toSelector: '[data-testid="cleanroom-settle-zone"]',
          actionType: 'drag',
          label: isAr ? 'ضع هنا' : 'Place here',
        };
      }
      if (!scene1.settleLidOpened) {
        return {
          stepKey: 'em-s1-open-settle',
          fromSelector: '[data-testid="cleanroom-settle-plate-placed"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Open lid',
        };
      }
      if (scene1.settleExposureHours < 4) {
        return {
          stepKey: 'em-s1-expose-settle',
          fromSelector: '[data-testid="cleanroom-settle-plate-placed"]',
          actionType: 'tap',
          label: isAr ? 'عرّض 4 س' : 'Expose 4 h',
        };
      }
      if (!scene1.settleRecapped) {
        return {
          stepKey: 'em-s1-recap-settle',
          fromSelector: '[data-testid="cleanroom-settle-lid-waiting"]',
          toSelector: '[data-testid="cleanroom-settle-plate-placed"]',
          actionType: 'drag',
          label: isAr ? 'غطِّ الطبق' : 'Recap plate',
        };
      }
      return {
        stepKey: 'em-s1-next',
        fromSelector: '[data-testid="cleanroom-scene1-next-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'surface') {
      if (!scene2.rodacUncapped) {
        return {
          stepKey: 'em-s2-uncap-rodac',
          fromSelector: '[data-testid="cleanroom-rodac-tray"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Uncap RODAC',
        };
      }
      if (!scene2.rodacPlaced) {
        return {
          stepKey: 'em-s2-place-rodac',
          fromSelector: '[data-testid="cleanroom-rodac-tray"]',
          toSelector: '[data-testid="cleanroom-rodac-spot"]',
          actionType: 'drag',
          label: isAr ? 'ضع هنا' : 'Place here',
        };
      }
      if (!scene2.rodacSampled) {
        return {
          stepKey: 'em-s2-press-rodac',
          fromSelector: '[data-testid="cleanroom-rodac-active"]',
          actionType: 'tap',
          label: isAr ? 'اضغط عمودياً' : 'Press firmly',
        };
      }
      if (!scene2.rodacRecapped) {
        return {
          stepKey: 'em-s2-recap-rodac',
          fromSelector: '[data-testid="cleanroom-rodac-lid-return"]',
          toSelector: '[data-testid="cleanroom-rodac-active"]',
          actionType: 'drag',
          label: isAr ? 'غطِّ الطبق' : 'Recap plate',
        };
      }
      if (!scene2.ipaWipeDone) {
        return {
          stepKey: 'em-s2-ipa-wipe',
          fromSelector: '[data-testid="cleanroom-ipa-wipe"]',
          toSelector: '[data-testid="cleanroom-rodac-spot"]',
          actionType: 'drag',
          label: isAr ? 'امسح بالكحول' : 'Wipe 70% IPA',
        };
      }
      if (!scene2.glovePlateUncapped) {
        return {
          stepKey: 'em-s2-uncap-glove',
          fromSelector: '[data-testid="cleanroom-glove-plate-station"]',
          actionType: 'tap',
          label: isAr ? 'افتح الغطاء' : 'Uncap plate',
        };
      }
      const nextFinger = (['thumb', 'index', 'middle', 'ring', 'little'] as const).find(
        (f) => !scene2.fingersPrinted[f]
      );
      if (nextFinger) {
        return {
          stepKey: `em-s2-finger-${nextFinger}`,
          fromSelector: `[data-testid="cleanroom-finger-${nextFinger}"]`,
          toSelector: '[data-testid="cleanroom-glove-plate-station"]',
          actionType: 'drag',
          label: isAr ? 'اطبع هنا' : 'Print here',
        };
      }
      if (!scene2.glovePlateRecapped) {
        return {
          stepKey: 'em-s2-recap-glove',
          fromSelector: '[data-testid="cleanroom-glove-lid-return"]',
          toSelector: '[data-testid="cleanroom-glove-plate-station"]',
          actionType: 'drag',
          label: isAr ? 'غطِّ الطبق' : 'Recap plate',
        };
      }
      const nextIncPlate = (['activeAir', 'settle', 'glove'] as const).find(
        (pt) => !scene2.incubatedPlates[pt]
      );
      if (nextIncPlate) {
        return {
          stepKey: `em-s2-inc-${nextIncPlate}`,
          fromSelector: `[data-testid="cleanroom-inc-plate-${nextIncPlate}"]`,
          toSelector: '[data-testid="cleanroom-dual-incubator"]',
          actionType: 'drag',
          label: isAr ? 'أفلت هنا' : 'Drop here',
        };
      }
      if (scene2.incubationPct < 100) {
        return {
          stepKey: 'em-s2-run-inc',
          fromSelector: '[data-testid="cleanroom-dual-incubator"]',
          actionType: 'tap',
          label: isAr ? 'اضغط هنا' : 'Incubate here',
        };
      }
      return {
        stepKey: 'em-s2-next',
        fromSelector: '[data-testid="cleanroom-scene2-next-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (selectedBreachedPoints.length === 0 && !selectedAllCompliant) {
      return {
        stepKey: 'em-s3-breach',
        fromSelector: '[data-testid="cleanroom-breach-opt-none"]',
        actionType: 'tap',
        label: isAr ? 'اختر النتيجة' : 'Pick finding',
      };
    }
    if (selectedVerdict === null) {
      return {
        stepKey: 'em-s3-verdict',
        fromSelector: '[data-testid="cleanroom-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'em-s3-submit',
      fromSelector: '[data-testid="cleanroom-submit-verdict-btn"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [
    isRealistic,
    resultModalOpen,
    labPadOpen,
    isAr,
    scene,
    scene1,
    scene2,
    selectedBreachedPoints.length,
    selectedAllCompliant,
    selectedVerdict,
  ]);

  return (
    <div
      className="h-[100dvh] w-full flex flex-col bg-slate-50 overflow-hidden select-none"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      {/* ================= TOP NAVIGATION HEADER ================= */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            data-testid="cleanroom-exit-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
          >
            {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{isAr ? 'الكتالوج' : 'Catalog'}</span>
          </button>

          {scene !== 'setup' && (
            <button
              type="button"
              onClick={() => setScene('setup')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {isAr ? 'تبديل المنطقة' : 'Switch Zone'}
              </span>
            </button>
          )}
        </div>

        {/* Center Compendial Standard Indicator */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold truncate max-w-[44%]">
          <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="truncate" dir="ltr">
            USP &lt;1116&gt; · Annex 1 · {zone.shortCode}
          </span>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="cleanroom-header-mode" />
          </div>

          {!isRealistic && scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="cleanroom-show-me-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer"
            >
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              pushOverlayHistory();
              setLabPadOpen(true);
            }}
            data-tour="cleanroom-labpad-trigger"
            data-testid="cleanroom-labpad-btn"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {onRequestTour && (
            <button
              type="button"
              onClick={onRequestTour}
              title={isAr ? 'دليل المختبر' : 'Lab Guide'}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'دليل' : 'Guide'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sky-700 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-extrabold cursor-pointer"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>
        </div>
      </header>

      {/* Progress Stage Strip */}
      {scene !== 'setup' && (
        <div className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-4 py-1.5 flex flex-wrap items-center justify-center gap-1 sm:gap-2">
          {progressSteps.map((step) => {
            const active = scene === step.id;
            const completed = sceneOrder[scene] > sceneOrder[step.id];
            return (
              <div
                key={step.id}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-[10px] sm:text-xs font-extrabold border whitespace-nowrap ${
                  active
                    ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                    : completed
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {completed && <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />}
                <span>{step.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Toast Alert */}
      {toast && (
        <div
          data-testid="cleanroom-toast"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl shadow-lg border text-xs sm:text-sm font-extrabold max-w-[92vw] text-center pointer-events-none"
          style={{
            backgroundColor:
              toast.tone === 'success'
                ? '#ecfdf5'
                : toast.tone === 'warning'
                  ? '#fffbeb'
                  : toast.tone === 'error'
                    ? '#fff1f2'
                    : '#f0f9ff',
            borderColor:
              toast.tone === 'success'
                ? '#6ee7b7'
                : toast.tone === 'warning'
                  ? '#fcd34d'
                  : toast.tone === 'error'
                    ? '#fda4af'
                    : '#7dd3fc',
            color:
              toast.tone === 'success'
                ? '#065f46'
                : toast.tone === 'warning'
                  ? '#92400e'
                  : toast.tone === 'error'
                    ? '#9f1239'
                    : '#0c4a6e',
          }}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* ================= PRE-BENCH CLEANROOM ZONE SELECTOR ================= */}
      {scene === 'setup' && (
        <div
          data-testid="cleanroom-zone-selector"
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sky-700 text-xs font-black">
                  <ShieldCheck className="w-4 h-4" />
                  <span>USP &lt;1116&gt; · EU GMP Annex 1 · ISO 14644-1</span>
                </div>
                <LabModeToggle testIdPrefix="cleanroom-setup-mode" />
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-slate-900">
                {isAr
                  ? 'اختر تصنيف الغرفة النظيفة لبدء المراقبة البيئية الميكروبيولوجية'
                  : 'Select Cleanroom Classification for Viable Environmental Monitoring'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isAr
                  ? 'نفّذ دورة المراقبة البيئية الكاملة باللمس المباشر: سحب الهواء النشط (1000 L)، الطبق الترسيبي (4 h) مع حماية الهواء الأولي First Air، طبق RODAC المحدّب ومسح 70% IPA الإلزامي، بصمة القفازات الخمسة، الحضن ثنائي الحرارة، وعدّ المستعمرات وقرار CAPA.'
                  : 'Execute the complete tactile cleanroom EM workflow: 1000 L active air impaction, 4 h settle plate respecting First Air, convex RODAC press with mandatory 70% IPA wipe, 5-finger glove print, dual-temperature incubation, dark-field colony counting, CRR% trending, and CAPA verdict.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['grade-a', 'grade-b'] as CleanroomZoneId[]).map((zId) => {
                const spec = CLEANROOM_ZONES[zId];
                const selected = zoneId === zId;
                return (
                  <button
                    key={zId}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      setZoneId(zId);
                      setScenarioId(pickRandomScenario(zId));
                    }}
                    data-testid={`cleanroom-zone-${zId}`}
                    className={`text-start rounded-2xl border-2 p-4 transition cursor-pointer flex flex-col gap-2.5 ${
                      selected
                        ? 'bg-sky-50/80 border-sky-600 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2.5 py-1 rounded-lg bg-slate-900 text-sky-300 font-mono text-xs font-black"
                        dir="ltr"
                      >
                        {spec.shortCode}
                      </span>
                      <span
                        className="text-[11px] font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md"
                        dir="ltr"
                      >
                        CRR {spec.usp1116CrrLimitPct === 1 ? '< 1%' : '< 5%'}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-slate-900">
                        {spec.title[lang]}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {spec.subtitle[lang]}
                      </p>
                    </div>
                    <div
                      className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200/80 text-[11px] font-mono text-slate-700"
                      dir="ltr"
                    >
                      <div>Air: {spec.annex1LimitLabels.activeAir}</div>
                      <div>Settle: {spec.annex1LimitLabels.settle}</div>
                      <div>RODAC: {spec.annex1LimitLabels.rodac}</div>
                      <div>Glove: {spec.annex1LimitLabels.glove}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Launch Banner */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-sky-400">
                  {isAr ? 'بروتوكول المراقبة اليدوي (100% باللمس والسحب):' : '100% Tactile Zero-Button EM Protocol:'}
                </div>
                <div className="text-xs sm:text-sm font-mono text-slate-200" dir="ltr">
                  1. Air Sampler 1 m³ &amp; Settle 4 h → 2. RODAC + 70% IPA &amp; 5-Finger Glove → 3. CRR% &amp; CAPA
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartMonitoring}
                data-testid="cleanroom-start-btn"
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-sm shadow-sm cursor-pointer"
              >
                <span>{isAr ? 'دخول الغرفة النظيفة' : 'Enter Cleanroom Bench'}</span>
                {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1 ================= */}
      {scene === 'air' && (
        <CleanroomScene1Air
          zoneId={zoneId}
          state={scene1}
          onToggleSamplerHead={handleToggleHead}
          onUncapActivePlate={handleUncapActivePlate}
          onSeatActivePlate={handleSeatActivePlate}
          onAdvanceAirSample={handleAdvanceAirSample}
          onRemoveActivePlate={handleRemoveActivePlate}
          onRecapActivePlate={handleRecapActivePlate}
          onFirstAirViolation={handleFirstAirViolation}
          onPlaceSettlePlate={handlePlaceSettlePlate}
          onOpenSettleLid={handleOpenSettleLid}
          onAdvanceSettleExposure={handleAdvanceSettleExposure}
          onRecapSettlePlate={handleRecapSettlePlate}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2 ================= */}
      {scene === 'surface' && (
        <CleanroomScene2Surface
          zoneId={zoneId}
          state={scene2}
          onUncapRodac={handleUncapRodac}
          onPlaceRodac={handlePlaceRodac}
          onPressRodac={handlePressRodac}
          onRecapRodac={handleRecapRodac}
          onScrubIpa={handleScrubIpa}
          onUncapGlovePlate={handleUncapGlovePlate}
          onPrintFinger={handlePrintFinger}
          onRecapGlovePlate={handleRecapGlovePlate}
          onLoadIncubator={handleLoadIncubator}
          onAdvanceIncubation={handleAdvanceIncubation}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3 ================= */}
      {scene === 'verdict' && (
        <CleanroomScene3Verdict
          scenario={scenario}
          selectedBreachedPoints={selectedBreachedPoints}
          selectedAllCompliant={selectedAllCompliant}
          selectedVerdict={selectedVerdict}
          onToggleBreachedPoint={handleToggleBreachedPoint}
          onSelectAllCompliant={handleSelectAllCompliant}
          onSelectVerdict={(v) => {
            labAudio.playClick();
            setSelectedVerdict(v);
          }}
          onSubmitReport={handleSubmitReport}
        />
      )}

      {/* Bilingual LabPad */}
      <CleanroomLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        zoneId={zoneId}
      />

      {/* USP <1116> & EU GMP Annex 1 Debrief Modal */}
      {debrief && (
        <StudioResultModal
          open={resultModalOpen}
          labId="cleanroom-em-usp1116"
          passed={debrief.passed}
          accuracyScore={debrief.score}
          xpBadge={debrief.passed ? '+640 XP' : undefined}
          title={debrief.headline[lang]}
          subtitle={`${zone.shortCode} · ${scenario.label[lang]}`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'USP <1116> / EU GMP Annex 1 / ISO 14644-1',
            standardTitle: {
              ar: 'التحكم والمراقبة الميكروبيولوجية لبيئات التصنيع العقيم والغرف النظيفة',
              en: 'Microbiological Control and Monitoring of Aseptic Processing Environments',
            },
            summary: {
              ar: 'يجمع برنامج المراقبة البيئية العقيمة بين ساحبة الهواء النشط (1000 L)، الأطباق الترسيبية (4 ساعات) مع حماية الهواء الأولي First Air، أطباق RODAC المحدّبة بمحيّدات المطهرات متبوعة بمسح 70% IPA، وبصمة القفازات ذات الأصابع الخمسة مع الحضن ثنائي الحرارة وتقييم CRR% وحدود Annex 1.',
              en: 'Aseptic EM integrates 1000 L active air impaction, 4 h settle plates respecting First Air, convex RODAC plates with neutralizers followed by 70% IPA wiping, 5-finger glove prints, dual-temperature incubation, and USP <1116> CRR% & EU GMP Annex 1 trending.',
            },
            whyWeTest: {
              ar: 'يضمن استمرار حالة السيطرة الميكروبيولوجية في غرف التعبئة العقيمة (Grade A/B) ويكشف مبكراً عن اختلالات مرشحات HEPA أو تقنية ارتداء المشغّلين أو فجوات التعقيم بالمبيدات البوغية قبل تلوث الحقن والمستحضرات العقيمة.',
              en: 'Demonstrates ongoing state of microbiological control in sterile filling suites (Grade A/B) and detects HEPA integrity breaches, operator gowning lapses, or sporicidal sanitization gaps before parenteral batch contamination occurs.',
            },
            industries: {
              ar: 'مصانع الأدوية العقيمة والحقن، وحدات التصنيع الحيوي واللقاحات، وغرف التعبئة النظيفة وفق EU GMP و FDA',
              en: 'Sterile Injectable Pharmaceuticals, Biologics & Vaccine Fill-Finish Suites, and Aseptic QC Laboratories',
            },
          }}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={handleRetryNewShift}
          onBack={onExit}
        />
      )}

      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isAr ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="cleanroom-ghost-cue"
      />
    </div>
  );
}

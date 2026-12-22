import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Droplets,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  COSMETICS_SCENARIOS,
  COSMETIC_MATRICES,
  ChallengeKingdomId,
  ChallengeTimepoint,
  CosmeticMatrixId,
  CosmeticsDebriefResult,
  CosmeticsScenarioId,
  CosmeticsSceneId,
  Iso11930Verdict,
  SCENARIO_IDS,
  Scene1State,
  Scene2State,
  TIMEPOINT_DIAL_ANGLES,
  advanceIncubatorDial,
  aspirateChallengeStrain,
  aspirateCosmeticSampleScene2,
  aspirateNeutralizedBrothScene2,
  attachSterileTipScene1,
  attachTipScene2,
  createInitialScene1State,
  createInitialScene2State,
  dispenseIntoJar,
  dispenseIntoNeutralizerScene2,
  dispenseOntoAgarPlateScene2,
  ejectTipScene1,
  ejectTipScene2,
  evaluateCosmeticsChallengeFinal,
  grabFreshSpatula,
  shakeNeutralizerTubeScene2,
  spreadAgarPlateScene2,
  stirCreamJar,
  swirlShampooBottle,
  toggleJarLid,
} from '../../engine/cosmeticsChallengeEngine';
import { createHistoryState, isLabCraftHistoryState } from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { CosmeticsLabPadModal } from './CosmeticsLabPadModal';
import { CosmeticsScene1Inoculate } from './CosmeticsScene1Inoculate';
import { CosmeticsScene2Neutralize } from './CosmeticsScene2Neutralize';
import { CosmeticsScene3Verdict } from './CosmeticsScene3Verdict';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface CosmeticsChallengeWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ToastState = BilingualToastState;

function pickRandomScenario(): CosmeticsScenarioId {
  return SCENARIO_IDS[Math.floor(Math.random() * SCENARIO_IDS.length)];
}

function parseInitialParams(): {
  matrixId: CosmeticMatrixId;
  scene: 'setup' | CosmeticsSceneId;
  scenarioId: CosmeticsScenarioId;
} {
  if (typeof window === 'undefined') {
    return {
      matrixId: 'face-cream',
      scene: 'setup',
      scenarioId: pickRandomScenario(),
    };
  }
  const params = new URLSearchParams(window.location.search);
  const mParam = params.get('matrix');
  const matrixId: CosmeticMatrixId =
    mParam === 'botanical-shampoo' ? 'botanical-shampoo' : 'face-cream';

  const sParam = params.get('scene');
  let scene: 'setup' | CosmeticsSceneId = 'setup';
  if (sParam === '1' || sParam === 'inoculate') scene = 'inoculate';
  else if (sParam === '2' || sParam === 'neutralize') scene = 'neutralize';
  else if (sParam === '3' || sParam === 'verdict') scene = 'verdict';

  const scParam = params.get('scenario');
  const scenarioId = SCENARIO_IDS.includes(scParam as CosmeticsScenarioId)
    ? (scParam as CosmeticsScenarioId)
    : pickRandomScenario();

  return { matrixId, scene, scenarioId };
}

export function CosmeticsChallengeWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}: CosmeticsChallengeWorkbenchProps) {
  const { lang, toggleLang } = useI18n();
  const isAr = lang === 'ar';

  const init = useMemo(() => parseInitialParams(), []);
  const [matrixId, setMatrixId] = useState<CosmeticMatrixId>(init.matrixId);
  const [scenarioId, setScenarioId] = useState<CosmeticsScenarioId>(init.scenarioId);
  const [scene, setScene] = useState<'setup' | CosmeticsSceneId>(init.scene);

  const [scene1, setScene1] = useState<Scene1State>(() => createInitialScene1State());
  const [scene2, setScene2] = useState<Scene2State>(() => createInitialScene2State());
  const [selectedLogReduction, setSelectedLogReduction] = useState<number | null>(null);
  const [selectedVerdict, setSelectedVerdict] = useState<Iso11930Verdict | null>(null);

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [debrief, setDebrief] = useState<CosmeticsDebriefResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const overlayPushedRef = useRef(false);
  const ignoringPopRef = useRef(false);
  const lastWarningAtRef = useRef<number>(0);
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount, triggerShowMe } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
    if ((tone === 'warning' || tone === 'error') && !shouldShowAlert) return;
    setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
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
      window.history.pushState(createHistoryState(2, 'cosmetics_overlay'), '');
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
      markStepDone?.('challenge-cosmetic-lot');
    }
    if (scene2.completed) {
      markStepDone?.('neutralize-at-d7-d14-d28');
    }
    if (debrief !== null) {
      markStepDone?.('evaluate-criterion-a-b');
    }
  }, [markStepDone, scene1.completed, scene2.completed, debrief]);

  const handleStartChallenge = useCallback(() => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setScene1(createInitialScene1State());
    setScene2(createInitialScene2State());
    setSelectedLogReduction(null);
    setSelectedVerdict(null);
    setDebrief(null);
    setResultModalOpen(false);
    setScene('inoculate');
    void narrateCue('cosmetics_scene1_inoculate', lang);
  }, [diagnostics, lang]);

  // ============================================================================
  // SCENE 1 HANDLERS
  // ============================================================================

  const handleToggleLid = useCallback((kingdom: ChallengeKingdomId, open: boolean) => {
    labAudio.playCapTwist();
    setScene1((prev) => toggleJarLid(prev, kingdom, open));
  }, []);

  const handleS1AttachTip = useCallback(() => {
    labAudio.playPipetteSnap();
    setScene1((prev) => attachSterileTipScene1(prev));
  }, []);

  const handleS1EjectTip = useCallback(() => {
    labAudio.playTipEject();
    setScene1((prev) => ejectTipScene1(prev));
  }, []);

  const handleS1Aspirate = useCallback(
    (strain: ChallengeKingdomId) => {
      setScene1((prev) => {
        const res = aspirateChallengeStrain(prev, strain);
        if (res.alert === 'no-tip') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'ثبّت طرفاً معقماً من علبة الأطراف أولاً قبل سحب السلالة!', en: 'Attach a sterile pipette tip from the Tip Box before aspirating!' }
          );
        } else if (res.alert === 'cross-contamination') {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'تنبيه تلوث متبادل! تخلّص من الطرف المستعمل في سلة النفايات قبل سحب سلالة أخرى.', en: 'Cross-Contamination SOP Alert! Eject the used tip in the Waste Bin before switching strains.' }
          );
        } else {
          labAudio.playLiquidDrop();
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleS1Dispense = useCallback(
    (jar: ChallengeKingdomId) => {
      setScene1((prev) => {
        const res = dispenseIntoJar(prev, jar);
        if (res.alert === 'lid-closed') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'افتح غطاء العبوة أولاً بسحبه للأعلى!', en: 'Twist/swipe the container lid open first!' }
          );
        } else if (res.alert === 'wrong-strain') {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'سلالة غير مطابقة! أضف اللقاح في العبوة التي تحمل نفس رمز السلالة.', en: 'Strain mismatch! Dispense inoculum into the container matching the loaded strain.' }
          );
        } else if (res.alert === 'cross-contamination') {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'تنبيه تلوث متبادل! استخدم طرفاً معقماً جديداً لكل عبوة.', en: 'Cross-contamination alert! Use a fresh sterile tip per container.' }
          );
        } else if (res.alert === 'ok') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تمت إضافة 200 µL (≤ ١٪) ✓ — تخلّص من الطرف في السلة ثم جانس العينة.', en: '200 µL (≤ 1%) inoculated ✓ — eject tip to waste and homogenize thoroughly.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleGrabFreshSpatula = useCallback(() => {
    labAudio.playClick();
    setScene1((prev) => grabFreshSpatula(prev));
    showToast(
      'info',
      { ar: 'تم اختيار ملوق معقّم جديد ✓', en: 'Fresh sterile stainless spatula selected ✓' }
    );
  }, [isAr, showToast]);

  const handleStirCream = useCallback(
    (jar: ChallengeKingdomId, deltaPct: number) => {
      setScene1((prev) => {
        const res = stirCreamJar(prev, jar, deltaPct);
        const now = performance.now();
        if (res.alert === 'cross-contamination' && now - lastWarningAtRef.current > 1500) {
          lastWarningAtRef.current = now;
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: 'mistake-cosmetics-spatula-contamination',
            code: 'cosmetics-spatula-contamination',
            severity: 'major',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'أُعيد استخدام نفس الملوق بين عبوتي تحدٍ مختلفتين دون استبداله بملوق معقم.',
              en: 'Same stainless spatula was reused across distinct challenge jars without swapping for a clean sterile one.',
            },
            whyThisHappened: {
              ar: 'التلوث المتبادل يخلط الفطريات بالبكتيريا داخل نفس العبوة فيفسد عدّ T0–T28.',
              en: 'Cross-transferring strains mixes bacteria and fungi across jars, invalidating T0–T28 counts.',
            },
            whatIsCorrect: {
              ar: 'بدّل الملوق بملوق معقّم جديد من الحامل عند الانتقال بين كل عبوة تجميلية.',
              en: 'Grab a fresh sterile spatula from the rack before homogenizing each separate jar.',
            },
          });
          showToast(
            'error',
            { ar: 'تلوث متبادل بالملوق! أعد الملوق للحامل المعقّم لتبديله قبل تقليب عبوة أخرى.', en: 'Spatula cross-contamination! Return to sterile rack to swap for a clean spatula between jars.' }
          );
        } else if (res.alert === 'done') {
          labAudio.playSuccess();
          if (res.state.completed) {
            void narrateCue('step_cosmetics_homogenized', lang);
          }
        }
        return res.state;
      });
    },
    [isRealistic, lang, logMistake, showToast]
  );

  const handleSwirlShampoo = useCallback(
    (jar: ChallengeKingdomId, deltaPct: number, velocity: number) => {
      setScene1((prev) => {
        const res = swirlShampooBottle(prev, jar, deltaPct, velocity);
        const now = performance.now();
        if (res.alert === 'excessive-foam' && now - lastWarningAtRef.current > 1600) {
          lastWarningAtRef.current = now;
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: 'mistake-cosmetics-excessive-foam',
            code: 'cosmetics-excessive-foam',
            severity: 'minor',
            stepNumber: 1,
            whatWentWrong: {
              ar: 'تم رجّ قارورة الشامبو بعنف شديد مما ولّد رغوة كثيفة حجزت الخلايا الميكروبية.',
              en: 'Botanical shampoo bottle was shaken too aggressively, generating surfactant foam that traps cells.',
            },
            whyThisHappened: {
              ar: 'الرغوة الكثيفة تمنع التوزيع المنتظم وتقلّل دقة السحب الحجمي عند T0 و T7.',
              en: 'Dense foam entraps challenge cells and skews volumetric pipetting accuracy.',
            },
            whatIsCorrect: {
              ar: 'حرّك القارورة بتدوير لطيف ثابت دون إحداث رغوة.',
              en: 'Gently tilt and swirl the surfactant bottle smoothly without foaming.',
            },
          });
          showToast(
            'warning',
            { ar: 'تحذير إرغاء مفرط! أمل القارورة بلطف وثبات — الرجّ العنيف يولّد رغوة تعيق دقة التحدي.', en: 'Excessive Foaming Warning! Tilt & swirl gently — aggressive shaking traps cells in surfactant foam.' }
          );
        } else if (res.alert === 'done') {
          labAudio.playSuccess();
          if (res.state.completed) {
            void narrateCue('step_cosmetics_homogenized', lang);
          }
        }
        return res.state;
      });
    },
    [isRealistic, lang, logMistake, showToast]
  );

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setScene('neutralize');
    void narrateCue('cosmetics_scene2_neutralize', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS
  // ============================================================================

  const handleS2AttachTip = useCallback(() => {
    labAudio.playPipetteSnap();
    setScene2((prev) => attachTipScene2(prev));
  }, []);

  const handleS2EjectTip = useCallback(() => {
    labAudio.playTipEject();
    setScene2((prev) => ejectTipScene2(prev));
  }, []);

  const handleS2AspirateRaw = useCallback(() => {
    setScene2((prev) => {
      const res = aspirateCosmeticSampleScene2(prev);
      if (res.alert === 'no-tip') {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'ثبّت طرفاً معقماً أولاً قبل سحب عينة المستحضر!', en: 'Attach a sterile tip before sampling!' }
        );
      } else if (res.alert === 'ok') {
        labAudio.playLiquidDrop();
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleS2DispenseNeutralizer = useCallback(() => {
    setScene2((prev) => {
      const res = dispenseIntoNeutralizerScene2(prev);
      if (res.alert === 'ok') {
        labAudio.playSuccess();
        showToast(
          'info',
          { ar: 'أمسك أنبوب Eugon LT 100 ورجّه يميناً ويساراً لتفعيل الخرز الزجاجي وتحييد الحافظ.', en: 'Grip the Eugon LT 100 tube and shake side-to-side so glass beads break the emulsion & neutralize preservatives.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleS2ShakeNeutralizer = useCallback(
    (deltaPct: number) => {
      setScene2((prev) => {
        const res = shakeNeutralizerTubeScene2(prev, deltaPct);
        if (res.alert === 'done') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تم التحييد في Eugon LT 100 (1:10) ✓ — اسحب 100 µL بالماصّة إلى طبق TSA/SDA.', en: 'Neutralized in Eugon LT 100 (1:10) ✓ — transfer 100 µL onto TSA/SDA agar plate.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleS2AspirateNeutralized = useCallback(() => {
    setScene2((prev) => {
      const res = aspirateNeutralizedBrothScene2(prev);
      if (res.alert === 'ok') {
        labAudio.playLiquidDrop();
      }
      return res.state;
    });
  }, []);

  const handleS2DispenseAgar = useCallback(() => {
    setScene2((prev) => {
      const res = dispenseOntoAgarPlateScene2(prev);
      if (res.alert === 'direct-plating-sop-violation') {
        if (!isRealistic) labAudio.playError();
        logMistake?.({
          id: 'mistake-cosmetics-direct-plating',
          code: 'cosmetics-direct-plating',
          severity: 'critical',
          stepNumber: 2,
          whatWentWrong: {
            ar: 'تمت محاولة زرع المستحضر مباشرة على الآغار قبل تحييد المادة الحافظة في مرق Eugon LT 100.',
            en: 'Raw cosmetic sample was plated directly onto agar before neutralizing preservatives in Eugon LT 100.',
          },
          whyThisHappened: {
            ar: 'انتقال المادة الحافظة إلى الطبق يكبت نمو الميكروبات الحيّة ويعطي نتيجة ناجحة كاذبة (False Pass).',
            en: 'Residual preservatives cause bacteriostasis on the agar plate, producing false-negative recovery.',
          },
          whatIsCorrect: {
            ar: 'انقل العينة أولاً إلى أنبوب Eugon LT 100 (1:10) ورجّه بالخرز الزجاجي قبل الزرع.',
            en: 'Neutralize the sample in Eugon LT 100 (1:10) with glass-bead agitation before agar plating.',
          },
        });
        showToast(
          'error',
          { ar: 'مخالفة SOP: لا تزرع المستحضر مباشرة على الأجار! حيّده أولاً في Eugon LT 100 لمنع التثبيط الكاذب.', en: 'SOP Violation: Never plate raw cosmetic directly onto agar! Neutralize in Eugon LT 100 first to prevent false-negative bacteriostasis.' }
        );
      } else if (res.alert === 'ok') {
        labAudio.playSoftPop();
      }
      return res.state;
    });
  }, [isRealistic, logMistake, showToast]);

  const handleS2SpreadAgar = useCallback(
    (deltaPct: number) => {
      setScene2((prev) => {
        const res = spreadAgarPlateScene2(prev, deltaPct);
        if (res.alert === 'done') {
          labAudio.playSuccess();
          if (res.state.completed) {
            void narrateCue('step_cosmetics_all_days_logged', lang);
          } else {
            showToast(
              'success',
              { ar: `تم تسجيل العدّ لـ ${res.state.activeTimepoint} ✓ — أدر قرص حاضنة 22.5 °C للمرحلة التالية.`, en: `${res.state.activeTimepoint} CFU/g logged ✓ — turn the 22.5 °C Incubator Dial clockwise to advance.` }
            );
          }
        }
        return res.state;
      });
    },
    [isAr, lang, showToast]
  );

  const handleS2AdvanceDial = useCallback(
    (targetTp: ChallengeTimepoint) => {
      setScene2((prev) => {
        const res = advanceIncubatorDial(prev, targetTp);
        if (res.alert === 'ok') {
          labAudio.playCapTwist();
          showToast(
            'info',
            { ar: `تم تدوير قرص الحاضنة (22.5 °C) إلى ${targetTp} ✓ — كرّر التحييد والزرع.`, en: `22.5 °C Incubator Dial rotated to ${targetTp} ✓ — neutralize and plate the ${targetTp} sample.` }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setScene('verdict');
    void narrateCue('cosmetics_scene3_verdict', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 SUBMISSION & DEBRIEF
  // ============================================================================

  const handleSubmitVerdict = useCallback(() => {
    const res = evaluateCosmeticsChallengeFinal({
      scenarioId,
      scene1,
      scene2,
      selectedLogReduction,
      selectedVerdict,
    });
    for (const d of res.deductions) {
      logMistake?.({
        id: `mistake-cosmetics-${d.code}`,
        code: d.code,
        severity: d.penalty >= 15 ? 'critical' : 'major',
        pointsLost: d.penalty,
        whatWentWrong: d.label,
        whyThisHappened: {
          ar: 'أي تلوث متبادل أو قصور في التحييد بـ Eugon LT 100 يشوّه حساب التخفيض اللوغاريتمي ويهدد سلامة المستحضر.',
          en: 'Cross-contamination, foaming, or incomplete Eugon LT 100 neutralization invalidates log₁₀ reduction data.',
        },
        whatIsCorrect: {
          ar: 'بدّل الأطراف والملاعق بين السلالات، حيّد دائماً في Eugon LT 100، وطابق حدود المعيار A/B.',
          en: 'Use fresh sterile tips/spatulas per strain, neutralize in Eugon LT 100, and apply ISO 11930 Criteria A/B accurately.',
        },
      });
    }
    if (!res.mathCorrect || !res.verdictCorrect) {
      logMistake?.({
        id: 'mistake-cosmetics-verdict',
        code: 'wrong-submission-verdict',
        severity: 'critical',
        stepNumber: 3,
        whatWentWrong: {
          ar: 'لم يطابق التخفيض اللوغاريتمي المحسوب أو قرار ISO 11930 (المعيار A/B/Fail) بيانات التحدي.',
          en: 'Submitted log₁₀ reduction calculation or ISO 11930 verdict (Criterion A/B/Fail) did not match challenge data.',
        },
        whyThisHappened: {
          ar: 'إهمال فرق الأسس العشرية في ΔLog₁₀ = Log₁₀(N₀) − Log₁₀(Nₓ) أو الخلط بين حدود A و B يعطي قراراً خاطئاً.',
          en: 'Miscomputing ΔLog₁₀ = Log₁₀(N₀) − Log₁₀(Nₓ) or Criterion A vs B timepoint thresholds risks releasing unsafe formulations.',
        },
        whatIsCorrect: {
          ar: 'احسب ΔLog₁₀ من T0 إلى يوم القياس وطابق البكتيريا والخميرة والعفن مع جدول ISO 11930.',
          en: 'Compute ΔLog₁₀ relative to T0 and verify bacteria, yeast, and mold limits against ISO 11930 Criteria A and B.',
        },
      });
    }
    setDebrief(res);
    pushOverlayHistory();
    setResultModalOpen(true);

    if (res.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_cosmetics_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_cosmetics_fail', lang);
    }
    onCompleted(res.score, res.passed);
  }, [scenarioId, scene1, scene2, selectedLogReduction, selectedVerdict, logMistake, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewBatch = useCallback(() => {
    closeOverlayCleanly(() => setResultModalOpen(false));
    diagnostics?.resetDiagnostics();
    setDebrief(null);
    setScenarioId(pickRandomScenario());
    setScene1(createInitialScene1State());
    setScene2(createInitialScene2State());
    setSelectedLogReduction(null);
    setSelectedVerdict(null);
    setScene('setup');
  }, [closeOverlayCleanly, diagnostics]);

  const verdictLabel = (v: Iso11930Verdict | null) => {
    if (v === 'criterion-a') return isAr ? 'مطابق — المعيار A' : 'PASS — Criterion A';
    if (v === 'criterion-b')
      return isAr ? 'مشروط — المعيار B (Airless)' : 'PASS — Criterion B (Airless Pump)';
    if (v === 'fail') return isAr ? 'غير مطابق — إعادة صياغة' : 'FAIL — Reformulate';
    return '—';
  };

  const matrix = COSMETIC_MATRICES[matrixId];
  const scenario = COSMETICS_SCENARIOS[scenarioId];

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!debrief) return [];
    return [
      {
        id: 'matrix',
        parameter: isAr ? 'المصفوفة التجميلية' : 'Cosmetic Matrix',
        target: matrix.title[lang],
        yours: matrix.sampleAmountLabel[lang],
        inSpec: true,
        monoValues: false,
      },
      {
        id: 'math',
        parameter: isAr
          ? `التخفيض اللوغاريتمي (${scenario.mathPrompt.timepoint})`
          : `Log Reduction (${scenario.mathPrompt.timepoint})`,
        target: `${debrief.expectedLogReduction.toFixed(2)} log₁₀`,
        yours:
          selectedLogReduction !== null
            ? `${selectedLogReduction.toFixed(2)} log₁₀`
            : '—',
        inSpec: debrief.mathCorrect,
      },
      {
        id: 'verdict',
        parameter: isAr ? 'قرار مطابقة ISO 11930' : 'ISO 11930:2019 Verdict',
        target: verdictLabel(debrief.expectedVerdict),
        yours: verdictLabel(selectedVerdict),
        inSpec: debrief.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [debrief, matrix, scenario, selectedLogReduction, selectedVerdict, lang, isAr]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!debrief) return [];
    const items: StudioDiagnosisItem[] = [
      {
        id: 'summary',
        severity: debrief.passed ? 'success' : 'error',
        title: isAr ? 'الخلاصة التنظيمية (ISO 11930:2019)' : 'Regulatory Debrief (ISO 11930:2019)',
        body: debrief.summary[lang],
      },
      {
        id: 'crit-a-vs-b',
        severity: 'success',
        title: isAr
          ? 'المعيار A مقابل المعيار B (التغليف الخالي من الهواء) و USP <51>'
          : 'Criterion A vs. Criterion B (Airless Packaging) & USP <51>',
        body: isAr
          ? 'يمنح المعيار A قبولاً ذاتياً كاملاً في العبوات العادية، بينما يسمح المعيار B بالقبول عند استيفاء حدود اليوم ١٤ و ٢٨ شريطة توثيق تحليل المخاطر واستخدام عبوات واقية مثل Airless Pump. بخلاف USP <51> الدوائي الصارم، يدمج ISO 11930 حماية التغليف وتقييم المخاطر التجميلية.'
          : 'Criterion A confirms standalone protection in standard jars, whereas Criterion B accepts Day 14/28 compliance when paired with a Risk Analysis and protective Airless Pump packaging. Unlike pharmaceutical USP <51>, ISO 11930 explicitly integrates protective packaging into cosmetic safety.',
      },
    ];
    for (const d of debrief.deductions) {
      items.push({
        id: d.code,
        severity: 'warning',
        title: isAr ? `ملاحظة ضبط الجودة (−${d.penalty} نقطة)` : `QC Deviation (−${d.penalty} pts)`,
        body: d.label[lang],
      });
    }
    return items;
  }, [debrief, lang, isAr]);

  const progressSteps: Array<{ id: CosmeticsSceneId; label: string }> = [
    { id: 'inoculate', label: isAr ? '١. التلقيح والتجانس' : '1. Inoculate & Mix' },
    { id: 'neutralize', label: isAr ? '٢. التحييد و T0–T28' : '2. Neutralize & T0–T28' },
    { id: 'verdict', label: isAr ? '٣. التخفيض والقرار' : '3. Log Math & Verdict' },
  ];

  const sceneOrder: Record<CosmeticsSceneId, number> = {
    inoculate: 1,
    neutralize: 2,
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
        stepKey: 'cosm-ch-setup',
        fromSelector: '[data-testid="cosmetics-start-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'inoculate') {
      const kingdoms = ['bacteria', 'yeast', 'mold'] as const;
      for (const k of kingdoms) {
        const jar = scene1.jars[k];
        if (!jar.lidOpen) {
          return {
            stepKey: `cosm-ch-s1-open-${k}`,
            fromSelector: `[data-testid="cosmetics-jar-${k}"]`,
            actionType: 'tap',
            label: isAr ? 'افتح الغطاء' : 'Open lid',
          };
        }
        if (!jar.inoculated) {
          if (!scene1.pipetteHasTip) {
            return {
              stepKey: `cosm-ch-s1-tip-${k}`,
              fromSelector: '[data-testid="cosmetics-pipette-tool"]',
              toSelector: '[data-testid="cosmetics-tip-box"]',
              actionType: 'drag',
              label: isAr ? 'ركّب هنا' : 'Attach tip',
            };
          }
          if (scene1.pipetteLoadedStrain !== k) {
            return {
              stepKey: `cosm-ch-s1-asp-${k}`,
              fromSelector: '[data-testid="cosmetics-pipette-tool"]',
              toSelector: `[data-testid="cosmetics-vial-${k}"]`,
              actionType: 'drag',
              label: isAr ? 'اسحب هنا' : 'Aspirate here',
            };
          }
          return {
            stepKey: `cosm-ch-s1-disp-${k}`,
            fromSelector: '[data-testid="cosmetics-pipette-tool"]',
            toSelector: `[data-testid="cosmetics-jar-${k}"]`,
            actionType: 'drag',
            label: isAr ? 'اسكب هنا' : 'Inoculate here',
          };
        }
        if (!jar.homogenized) {
          return {
            stepKey: `cosm-ch-s1-mix-${k}`,
            fromSelector: '[data-testid="cosmetics-spatula-tool"]',
            toSelector: `[data-testid="cosmetics-jar-${k}"]`,
            actionType: 'drag',
            label: isAr ? 'جانِس هنا' : 'Mix here',
          };
        }
      }
      return {
        stepKey: 'cosm-ch-s1-next',
        fromSelector: '[data-testid="cosmetics-goto-scene2-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'neutralize') {
      const assay = scene2.assays[scene2.activeTimepoint];
      if (!assay.sampleTransferredToNeutralizer) {
        if (!scene2.pipetteHasTip) {
          return {
            stepKey: `cosm-ch-s2-tip-${scene2.activeTimepoint}`,
            fromSelector: '[data-testid="cosmetics-s2-pipette"]',
            toSelector: '[data-testid="cosmetics-s2-tip-box"]',
            actionType: 'drag',
            label: isAr ? 'ركّب هنا' : 'Attach tip',
          };
        }
        if (scene2.pipetteCargo !== 'raw-cosmetic') {
          return {
            stepKey: `cosm-ch-s2-asp-${scene2.activeTimepoint}`,
            fromSelector: '[data-testid="cosmetics-s2-pipette"]',
            toSelector: '[data-testid="cosmetics-s2-sample-jar"]',
            actionType: 'drag',
            label: isAr ? 'اسحب هنا' : 'Aspirate here',
          };
        }
        return {
          stepKey: `cosm-ch-s2-neut-${scene2.activeTimepoint}`,
          fromSelector: '[data-testid="cosmetics-s2-pipette"]',
          toSelector: '[data-testid="cosmetics-s2-neutralizer-tube"]',
          actionType: 'drag',
          label: isAr ? 'اسكب هنا' : 'Neutralize here',
        };
      }
      if (!assay.neutralized) {
        return {
          stepKey: `cosm-ch-s2-shake-${scene2.activeTimepoint}`,
          fromSelector: '[data-testid="cosmetics-s2-neutralizer-tube"]',
          actionType: 'tap',
          label: isAr ? 'رجّ الأنبوب' : 'Shake tube',
        };
      }
      if (!assay.aliquotPlatedOnAgar) {
        return {
          stepKey: `cosm-ch-s2-plate-${scene2.activeTimepoint}`,
          fromSelector: '[data-testid="cosmetics-s2-pipette"]',
          toSelector: '[data-testid="cosmetics-s2-agar-plate"]',
          actionType: 'drag',
          label: isAr ? 'ازرع هنا' : 'Plate here',
        };
      }
      if (!assay.platedAndLogged) {
        return {
          stepKey: `cosm-ch-s2-spread-${scene2.activeTimepoint}`,
          fromSelector: '[data-testid="cosmetics-s2-spreader"]',
          toSelector: '[data-testid="cosmetics-s2-agar-plate"]',
          actionType: 'drag',
          label: isAr ? 'انشر هنا' : 'Spread here',
        };
      }
      if (!scene2.completed) {
        return {
          stepKey: `cosm-ch-s2-dial-${scene2.activeTimepoint}`,
          fromSelector: '[data-testid="cosmetics-s2-rotary-dial"]',
          actionType: 'tap',
          label: isAr ? 'أدر القرص' : 'Turn dial',
        };
      }
      return {
        stepKey: 'cosm-ch-s2-next',
        fromSelector: '[data-testid="cosmetics-goto-scene3-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (selectedVerdict === null) {
      return {
        stepKey: 'cosm-ch-s3-verdict',
        fromSelector: '[data-testid="cosmetics-verdict-criterion-a"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'cosm-ch-s3-submit',
      fromSelector: '[data-testid="cosmetics-submit-verdict-btn"]',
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
            data-testid="cosmetics-exit-btn"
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
                {isAr ? 'تبديل المستحضر' : 'Switch Matrix'}
              </span>
            </button>
          )}
        </div>

        {/* Center Standard Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold truncate max-w-[42%]">
          <FlaskConical className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span className="truncate" dir="ltr">
            ISO 11930:2019 · {matrix.code}
          </span>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="cosmetics-header-mode" />
          </div>

          {!isRealistic && scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="cosmetics-show-me-btn"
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
            data-tour="cosmetics-labpad-trigger"
            data-testid="cosmetics-labpad-btn"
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
        <div className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-4 py-1.5 flex items-center justify-center gap-1 sm:gap-2 overflow-x-auto">
          {progressSteps.map((step) => {
            const active = scene === step.id;
            const completed = sceneOrder[scene] > sceneOrder[step.id];
            return (
              <div
                key={step.id}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-xs font-extrabold border whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                    : completed
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>{step.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div
          data-testid="cosmetics-toast"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl shadow-lg border text-xs sm:text-sm font-extrabold max-w-[92vw] text-center pointer-events-none"
          style={{
            backgroundColor:
              toast.tone === 'success'
                ? '#ecfdf5'
                : toast.tone === 'warning'
                  ? '#fffbeb'
                  : toast.tone === 'error'
                    ? '#fff1f2'
                    : '#f0fdfa',
            borderColor:
              toast.tone === 'success'
                ? '#6ee7b7'
                : toast.tone === 'warning'
                  ? '#fcd34d'
                  : toast.tone === 'error'
                    ? '#fda4af'
                    : '#5eead4',
            color:
              toast.tone === 'success'
                ? '#065f46'
                : toast.tone === 'warning'
                  ? '#92400e'
                  : toast.tone === 'error'
                    ? '#9f1239'
                    : '#115e59',
          }}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* ================= PRE-BENCH MATRIX SELECTOR ================= */}
      {scene === 'setup' && (
        <div
          data-testid="cosmetics-matrix-selector"
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-2">
              <div className="flex items-center gap-2 text-teal-700 text-xs font-black">
                <ShieldCheck className="w-4 h-4" />
                <span>ISO 11930:2019 · Cosmetics Preservative Efficacy (Challenge Test)</span>
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-slate-900">
                {isAr
                  ? 'اختر المستحضر التجميلي لاختبار فعالية الحفظ (28 يوماً)'
                  : 'Select Cosmetic Formulation for 28-Day Challenge Testing'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isAr
                  ? 'ستختبر المستحضر بالممالك الثلاث الممثّلة لمعيار ISO 11930 (بكتيريا P. aeruginosa وخميرة C. albicans وعفن A. brasiliensis) عبر أيام T0 و T7 و T14 و T28 مع تحييد إلزامي في Eugon LT 100 وتقييم المعيار A مقابل المعيار B.'
                  : 'Challenge your cosmetic formulation against the 3-kingdom ISO 11930 representative panel (P. aeruginosa, C. albicans, A. brasiliensis) across T0, T7, T14 & T28 with mandatory Eugon LT 100 neutralization and Criterion A vs. Criterion B grading.'}
              </p>
              <div className="mt-2 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="cosmetics-setup-mode" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['face-cream', 'botanical-shampoo'] as CosmeticMatrixId[]).map((mId) => {
                const spec = COSMETIC_MATRICES[mId];
                const selected = matrixId === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      setMatrixId(mId);
                    }}
                    data-testid={`cosmetics-matrix-${mId}`}
                    className={`text-start rounded-2xl border-2 p-4 transition cursor-pointer flex flex-col gap-2.5 ${
                      selected
                        ? 'bg-teal-50/75 border-teal-500 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                          mId === 'face-cream'
                            ? 'bg-sky-50 border-sky-200 text-sky-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        {mId === 'face-cream' ? (
                          <Sparkles className="w-5 h-5" />
                        ) : (
                          <Droplets className="w-5 h-5" />
                        )}
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-[11px] font-black">
                        {spec.sampleAmountLabel[lang]}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-slate-900">
                        {spec.title[lang]}
                      </h2>
                      <p className="text-xs font-extrabold text-teal-800 mt-0.5">
                        {spec.viscosityLabel[lang]}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {spec.subtitle[lang]}
                    </p>
                    <div className="text-[11px] text-slate-500 pt-1.5 border-t border-slate-200/70">
                      {spec.mixingInstruction[lang]}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Workflow Summary & Launch Button */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-teal-400">
                  {isAr ? 'مراحل الاختبار اليدوي (100% باللمس والسحب):' : '100% Tactile Zero-Button Workflow:'}
                </div>
                <div className="text-xs sm:text-sm font-mono text-slate-200" dir="ltr">
                  1. ≤1% Inoculation & Homogenize → 2. Eugon LT 100 & 28-Day Dial → 3. Log Reduction & Criterion A/B
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartChallenge}
                data-testid="cosmetics-start-btn"
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-sm shadow-sm cursor-pointer"
              >
                <span>{isAr ? 'بدء اختبار التحدي ISO 11930' : 'Start ISO 11930 Challenge Test'}</span>
                {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1 ================= */}
      {scene === 'inoculate' && (
        <CosmeticsScene1Inoculate
          matrixId={matrixId}
          state={scene1}
          onToggleLid={handleToggleLid}
          onAttachTip={handleS1AttachTip}
          onEjectTip={handleS1EjectTip}
          onAspirateStrain={handleS1Aspirate}
          onDispenseJar={handleS1Dispense}
          onGrabFreshSpatula={handleGrabFreshSpatula}
          onStirCream={handleStirCream}
          onSwirlShampoo={handleSwirlShampoo}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2 ================= */}
      {scene === 'neutralize' && (
        <CosmeticsScene2Neutralize
          matrixId={matrixId}
          scenarioId={scenarioId}
          state={scene2}
          onAttachTip={handleS2AttachTip}
          onEjectTip={handleS2EjectTip}
          onAspirateRawCosmetic={handleS2AspirateRaw}
          onDispenseToNeutralizer={handleS2DispenseNeutralizer}
          onShakeNeutralizer={handleS2ShakeNeutralizer}
          onAspirateNeutralized={handleS2AspirateNeutralized}
          onDispenseToAgar={handleS2DispenseAgar}
          onSpreadAgar={handleS2SpreadAgar}
          onAdvanceDial={handleS2AdvanceDial}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3 ================= */}
      {scene === 'verdict' && (
        <CosmeticsScene3Verdict
          scenarioId={scenarioId}
          selectedLogReduction={selectedLogReduction}
          selectedVerdict={selectedVerdict}
          onSelectLogReduction={(v) => {
            labAudio.playSoftPop();
            setSelectedLogReduction(v);
          }}
          onSelectVerdict={(v) => {
            labAudio.playClick();
            setSelectedVerdict(v);
          }}
          onSubmitReport={handleSubmitVerdict}
        />
      )}

      {/* Bilingual LabPad */}
      <CosmeticsLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        matrixId={matrixId}
      />

      {/* ISO 11930:2019 Debrief Modal */}
      {debrief && (
        <StudioResultModal
          open={resultModalOpen}
          labId="cosmetics-iso11930-challenge"
          passed={debrief.passed}
          accuracyScore={debrief.score}
          xpBadge={debrief.passed ? '+620 XP' : undefined}
          title={debrief.headline[lang]}
          subtitle={`${matrix.title[lang]} · ${scenario.label[lang]}`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'ISO 11930:2019',
            standardTitle: {
              ar: 'مستحضرات التجميل — علم الأحياء الدقيقة — تقييم الحماية المضادة للميكروبات لمستحضر تجميلي',
              en: 'Cosmetics — Microbiology — Evaluation of the Antimicrobial Protection of a Cosmetic Product',
            },
            summary: {
              ar: 'يُلقّح المستحضر بـ 5 سلالات قياسية (بكتيريا 10⁵–10⁶ وفطريات 10⁴–10⁵ CFU/g) بحجم لقاح ≤ 1% ويُحضن عند 22.5 °C لمدة 28 يوماً، مع التحييد الإلزامي في Eugon LT 100 والعدّ عند T0 و T7 و T14 و T28 لتصنيفه ضمن المعيار A أو المعيار B.',
              en: 'Cosmetic samples are challenged separately with 5 reference ATCC strains (bacteria 10⁵–10⁶, fungi 10⁴–10⁵ CFU/g) at ≤ 1% inoculum volume, incubated at 22.5 °C for 28 days, neutralized in Eugon LT 100, and plated at T0, T7, T14 & T28 for Criterion A or Criterion B grading.',
            },
            whyWeTest: {
              ar: 'يضمن الاختبار بقاء الكريمات والشامبوهات آمنة من التلوث الميكروبي المتكرر أثناء استعمال المستهلك اليومي، ويحدد ما إذا كانت التركيبة آمنة في عبوة عادية (المعيار A) أم تتطلب عبوة واقية خالية من الهواء Airless Pump (المعيار B).',
              en: 'Verifies that emulsions and surfactants resist repeated consumer contamination throughout shelf life and determines whether standard packaging suffices (Criterion A) or protective Airless Pump packaging is required (Criterion B).',
            },
            industries: {
              ar: 'مختبرات مراقبة جودة مستحضرات التجميل والعناية الشخصية، شركات التركيبات الجلدية، والهيئات التنظيمية لمستحضرات التجميل',
              en: 'Cosmetics & Personal Care QC Laboratories, Dermatological Formulation R&D & Regulatory Safety Compliance',
            },
          }}
          onClose={() => closeOverlayCleanly(() => setResultModalOpen(false))}
          onRetry={handleRetryNewBatch}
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
        testId="cosmetics-ghost-cue"
      />
    </div>
  );
}

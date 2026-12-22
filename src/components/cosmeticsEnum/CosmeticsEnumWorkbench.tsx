import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_COSM_ENUM_SCENARIOS,
  COSMETIC_CATEGORIES,
  CosmCategoryId,
  CosmEnumDebriefResult,
  CosmEnumScenarioId,
  CosmEnumSceneId,
  CosmEnumVerdictId,
  CosmIncubatorChamberId,
  CosmMediumId,
  CosmPlateId,
  CosmScene1State,
  CosmScene2State,
  advanceCosmDualIncubation,
  aspirateFromTube1,
  aspirateScene2Aliquot,
  attachScene1Tip,
  attachScene2Tip,
  buildCosmEnumScenario,
  createInitialCosmScene1State,
  createInitialCosmScene2State,
  dispenseCosmeticSample,
  dispenseIntoTube2,
  dispenseScene2Aliquot,
  ejectScene1Tip,
  ejectScene2Tip,
  evaluateCosmeticsEnumFinal,
  loadPlateIntoDualChamber,
  placeTube1OnBalance,
  pourMoltenAgarToPlate,
  setWaterBathTemperature,
  shakeTube2Dilution,
  swirlPlateFigure8,
  tareAnalyticalBalance,
  vortexTube1GlassBeads,
} from '../../engine/cosmeticsEnumEngine';
import { createHistoryState, isLabCraftHistoryState } from '../../engine/navHistoryEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import {
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { CosmeticsEnumLabPadModal } from './CosmeticsEnumLabPadModal';
import { CosmeticsEnumScene1Prep } from './CosmeticsEnumScene1Prep';
import { CosmeticsEnumScene2Pour } from './CosmeticsEnumScene2Pour';
import { CosmeticsEnumScene3Verdict } from './CosmeticsEnumScene3Verdict';
import { BilingualMessage, BilingualToastState, toLocalizedToast } from '../../utils/bilingualToast';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface CosmeticsEnumWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

type ToastState = BilingualToastState;

function pickRandomScenario(): CosmEnumScenarioId {
  return ALL_COSM_ENUM_SCENARIOS[Math.floor(Math.random() * ALL_COSM_ENUM_SCENARIOS.length)];
}

function parseInitialParams(): {
  categoryId: CosmCategoryId;
  scene: 'setup' | CosmEnumSceneId;
  scenarioId: CosmEnumScenarioId;
} {
  if (typeof window === 'undefined') {
    return {
      categoryId: 'category-1',
      scene: 'setup',
      scenarioId: pickRandomScenario(),
    };
  }
  const params = new URLSearchParams(window.location.search);
  const cParam = params.get('cat');
  const categoryId: CosmCategoryId = cParam === 'category-2' ? 'category-2' : 'category-1';

  const sParam = params.get('scene');
  let scene: 'setup' | CosmEnumSceneId = 'setup';
  if (sParam === '1' || sParam === 'prep') scene = 'prep';
  else if (sParam === '2' || sParam === 'pour') scene = 'pour';
  else if (sParam === '3' || sParam === 'verdict') scene = 'verdict';

  const scParam = params.get('scenario') as CosmEnumScenarioId | null;
  const scenarioId =
    scParam && ALL_COSM_ENUM_SCENARIOS.includes(scParam) ? scParam : pickRandomScenario();

  return { categoryId, scene, scenarioId };
}

export function CosmeticsEnumWorkbench({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}: CosmeticsEnumWorkbenchProps) {
  const { lang, toggleLang } = useI18n();
  const isAr = lang === 'ar';

  const init = useMemo(() => parseInitialParams(), []);
  const [categoryId, setCategoryId] = useState<CosmCategoryId>(init.categoryId);
  const [scenarioId, setScenarioId] = useState<CosmEnumScenarioId>(init.scenarioId);
  const [scene, setScene] = useState<'setup' | CosmEnumSceneId>(init.scene);

  const [scene1, setScene1] = useState<CosmScene1State>(() => createInitialCosmScene1State());
  const [scene2, setScene2] = useState<CosmScene2State>(() => createInitialCosmScene2State());

  const [selectedTamc, setSelectedTamc] = useState<number | null>(null);
  const [selectedTymc, setSelectedTymc] = useState<number | null>(null);
  const [selectedVerdict, setSelectedVerdict] = useState<CosmEnumVerdictId | null>(null);

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [debrief, setDebrief] = useState<CosmEnumDebriefResult | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const overlayPushedRef = useRef(false);
  const ignoringPopRef = useRef(false);
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, shouldShowAlert, logMistake, markStepDone } =
    useLabToastAndDiagnostics();
  const { triggerCount, triggerShowMe } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const scenario = useMemo(
    () => buildCosmEnumScenario(categoryId, scenarioId),
    [categoryId, scenarioId]
  );
  const category = COSMETIC_CATEGORIES[categoryId];

  const showToast = useCallback((tone: BilingualToastState['tone'], msgOrAr: BilingualMessage, en?: string) => {
    if ((tone === 'warning' || tone === 'error') && !shouldShowAlert) return;
    setToast({ id: Date.now(), tone, message: toLocalizedToast(msgOrAr, en) });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4200);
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
      window.history.pushState(createHistoryState(2, 'cosmetics_enum_overlay'), '');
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
      markStepDone?.('neutralize-and-disperse');
    }
    if (scene2.incubationDone) {
      markStepDone?.('dilute-and-plate-tsa');
    }
    if (debrief !== null) {
      markStepDone?.('calculate-iso17516');
    }
  }, [markStepDone, scene1.completed, scene2.incubationDone, debrief]);

  const handleStartBench = useCallback(() => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setScene1(createInitialCosmScene1State());
    setScene2(createInitialCosmScene2State());
    setSelectedTamc(null);
    setSelectedTymc(null);
    setSelectedVerdict(null);
    setDebrief(null);
    setResultModalOpen(false);
    setScene('prep');
    void narrateCue('cosm_enum_scene1_prep', lang);
  }, [diagnostics, lang]);

  // ============================================================================
  // SCENE 1 HANDLERS — EUGON LT 100 NEUTRALIZATION & 10⁻² DILUTION
  // ============================================================================
  const handlePlaceTube1 = useCallback(() => {
    labAudio.playPipetteSnap();
    setScene1((prev) => placeTube1OnBalance(prev));
    showToast(
      'info',
      { ar: 'تم وضع أنبوب Eugon LT 100 على الميزان (16.42 g) — اضغط مفتاح TARE للتصفير.', en: 'Eugon LT 100 tube placed on pan (16.42 g) — tap TARE to zero.' }
    );
  }, [isAr, showToast]);

  const handleTareBalance = useCallback(() => {
    setScene1((prev) => {
      const res = tareAnalyticalBalance(prev);
      if (res.alert === 'place-tube-first') {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'ضع أنبوب 10⁻¹ فوق كفّة الميزان أولاً قبل الضغط على TARE!', en: 'Place the 10⁻¹ Eugon tube on the balance pan first before pressing TARE!' }
        );
      } else {
        labAudio.playClick();
        showToast(
          'success',
          { ar: 'تم تصفير الميزان (0.00 g) ✓ — اغرف 1.00 g من المستحضر بالملعقة المعقمة.', en: 'Balance tared to 0.00 g ✓ — scoop 1.00 g cosmetic sample with the sterile spatula.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleDispenseSample = useCallback(() => {
    setScene1((prev) => {
      const res = dispenseCosmeticSample(prev);
      if (res.alert === 'place-tube-first') {
        labAudio.playError();
        showToast('warning', { ar: 'ضع أنبوب 10⁻¹ على الميزان أولاً!', en: 'Place the 10⁻¹ tube on the balance first!' });
      } else if (res.alert === 'tare-first') {
        labAudio.playError();
        showToast('warning', { ar: 'صفّر الميزان (TARE) إلى 0.00 g أولاً!', en: 'Tap TARE to zero the balance to 0.00 g first!' });
      } else {
        labAudio.playSuccess();
        showToast(
          'success',
          { ar: 'تم وزن 1.00 g بدقة ✓ — أمسك أنبوب 10⁻¹ ورجّه بقوة لمجانسته بالكريات الزجاجية.', en: '1.00 g weighed ✓ — grab and shake the 10⁻¹ tube vigorously to disperse with glass beads.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleVortexTube1 = useCallback(
    (deltaPct: number) => {
      setScene1((prev) => {
        const res = vortexTube1GlassBeads(prev, deltaPct);
        if (res.alert === 'done') {
          labAudio.playSuccess();
          showToast(
            'success',
            { ar: 'تم تشتيت المستحلب وتحييد المواد الحافظة بـ Eugon LT 100 ✓ — حضّر تخفيف 10⁻² الآن.', en: 'Emulsion dispersed & preservatives neutralized in Eugon LT 100 ✓ — prepare the 10⁻² dilution.' }
          );
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleAttachScene1Tip = useCallback(() => {
    labAudio.playPipetteSnap();
    setScene1((prev) => attachScene1Tip(prev));
  }, []);

  const handleAspirateTube1 = useCallback(() => {
    setScene1((prev) => {
      const res = aspirateFromTube1(prev);
      if (res.alert === 'homogenize-first') {
        labAudio.playError();
        showToast(
          'warning',
          { ar: 'جانِس أنبوب 10⁻¹ بالرجّ أولاً قبل سحب 1.0 mL!', en: 'Homogenize the 10⁻¹ tube by shaking first!' }
        );
      } else if (res.alert === 'tip-first') {
        labAudio.playError();
        showToast('warning', { ar: 'ركّب طرفاً معقماً أولاً!', en: 'Attach a sterile tip first!' });
      } else {
        labAudio.playSoftPop();
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleDispenseTube2 = useCallback(() => {
    setScene1((prev) => {
      const res = dispenseIntoTube2(prev);
      if (res.alert === 'ok') {
        labAudio.playSuccess();
        showToast(
          'info',
          { ar: 'تم نقل 1.0 mL إلى 10⁻² ✓ — أفرغ الطرف في الحاوية الحمراء ثم رجّ أنبوب 10⁻².', en: '1.0 mL dispensed into 10⁻² ✓ — eject tip in waste bin, then shake the 10⁻² tube.' }
        );
      }
      return res.state;
    });
  }, [isAr, showToast]);

  const handleEjectScene1Tip = useCallback(() => {
    labAudio.playSoftPop();
    setScene1((prev) => {
      const next = ejectScene1Tip(prev);
      if (next.completed) {
        labAudio.playSuccess();
        void narrateCue('step_cosm_enum_prep_done', lang);
      }
      return next;
    });
  }, [lang]);

  const handleShakeTube2 = useCallback(
    (deltaPct: number) => {
      setScene1((prev) => {
        const res = shakeTube2Dilution(prev, deltaPct);
        if (res.alert === 'done') {
          labAudio.playSuccess();
          if (res.state.completed) {
            void narrateCue('step_cosm_enum_prep_done', lang);
          }
        }
        return res.state;
      });
    },
    [lang]
  );

  const handleAdvanceToScene2 = useCallback(() => {
    labAudio.playClick();
    setScene('pour');
    void narrateCue('cosm_enum_scene2_pour', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 2 HANDLERS — 45 °C POUR-PLATE, FIGURE-8 SWIRL & DUAL INCUBATION
  // ============================================================================
  const handleAttachScene2Tip = useCallback(() => {
    labAudio.playPipetteSnap();
    setScene2((prev) => attachScene2Tip(prev));
  }, []);

  const handleEjectScene2Tip = useCallback(() => {
    labAudio.playSoftPop();
    setScene2((prev) => ejectScene2Tip(prev));
  }, []);

  const handleAspirateScene2 = useCallback(
    (dilution: '10-1' | '10-2') => {
      setScene2((prev) => {
        const res = aspirateScene2Aliquot(prev, dilution);
        if (res.alert === 'tip-first') {
          labAudio.playError();
          showToast('warning', { ar: 'ركّب طرفاً معقماً من علبة الأطراف أولاً!', en: 'Attach a sterile tip from the tip box first!' });
        } else if (res.alert === 'change-tip-for-dilution') {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'تلوث متبادل! أفرغ الطرف في الحاوية الحمراء وركّب طرفاً جديداً قبل السحب من تخفيف مختلف.', en: 'CROSS-CONTAMINATION ALERT: Eject the used tip and attach a fresh sterile tip for a different dilution!' }
          );
        } else {
          labAudio.playSoftPop();
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleDispenseScene2 = useCallback(
    (plateId: CosmPlateId) => {
      setScene2((prev) => {
        const res = dispenseScene2Aliquot(prev, plateId);
        if (res.alert === 'aspirate-first') {
          labAudio.playError();
          showToast('warning', { ar: 'اسحب 1.0 mL من التخفيف أولاً!', en: 'Aspirate 1.0 mL from a dilution tube first!' });
        } else if (res.alert === 'wrong-dilution') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'تخفيف خاطئ! ضع 10⁻¹ في أطباق 10⁻¹ فقط، و 10⁻² في أطباق 10⁻² فقط.', en: 'Wrong dilution dish! Dispense 10⁻¹ into 10⁻¹ plates and 10⁻² into 10⁻² plates.' }
          );
        } else {
          labAudio.playSoftPop();
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleSetWaterBathTemp = useCallback((tempC: number) => {
    setScene2((prev) => setWaterBathTemperature(prev, tempC));
  }, []);

  const handlePourMoltenAgar = useCallback(
    (medium: CosmMediumId, plateId: CosmPlateId) => {
      setScene2((prev) => {
        const res = pourMoltenAgarToPlate(prev, medium, plateId);
        if (res.alert === 'aliquot-first') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'أضف 1.0 mL من العينة المخففة داخل الطبق أولاً قبل صب الآغار!', en: 'Pipette 1.0 mL sample aliquot into this dish before pouring molten agar!' }
          );
        } else if (res.alert === 'wrong-medium') {
          labAudio.playError();
          showToast(
            'warning',
            { ar: 'وسط خاطئ! صبّ TSA + Neutralizers في أطباق TSA و SDA + Chloramphenicol في أطباق SDA.', en: 'Wrong medium! Pour TSA + Neutralizers into TSA dishes and SDA + Chloramphenicol into SDA dishes.' }
          );
        } else if (res.alert === 'too-hot') {
          if (!isRealistic) {
            labAudio.playError();
            void narrateCue('guardrail_cosm_enum_thermal_shock', lang);
          }
          logMistake?.({
            id: 'mistake-cosm-enum-thermal-shock',
            code: 'cosm-enum-thermal-shock',
            severity: 'critical',
            stepNumber: 2,
            whatWentWrong: {
              ar: `تمت محاولة صب آغار مصهور ساخن (${prev.waterBathTempC} °C > 46 °C) على المستحلب التجميلي.`,
              en: `Molten agar hotter than 46 °C (${prev.waterBathTempC} °C) was poured over viable cells.`,
            },
            whyThisHappened: {
              ar: 'الحرارة فوق 46 °C تُحدث صدمة حرارية تقتل الخمائر والبكتيريا الحية وتؤدي لعدّ منخفض كاذب.',
              en: 'Temperatures above 46 °C thermally shock stressed bacteria and yeasts, causing false-low CFU/g.',
            },
            whatIsCorrect: {
              ar: 'اضبط الحمام المائي على 44–46 °C تماماً قبل صب TSA و SDA في الأطباق.',
              en: 'Temper the water bath strictly to 44–46 °C before pouring molten TSA or SDA.',
            },
          });
          showToast(
            'error',
            { ar: `صدمة حرارية! حرارة الحمام ${prev.waterBathTempC} °C (> 46 °C) تقتل الميكروبات — خفّض الحرارة إلى 44–46 °C أولاً!`, en: `THERMAL SHOCK SOP ALERT: Water bath is ${prev.waterBathTempC} °C (> 46 °C) — cool molten agar to 44–46 °C before pouring!` }
          );
        } else if (res.alert === 'too-cold') {
          if (!isRealistic) labAudio.playError();
          showToast(
            'warning',
            { ar: 'الآغار بارد جداً (< 44 °C) وبدأ يتجمّد — ارفع حرارة الحمام إلى 45 °C.', en: 'Molten agar is too cool (< 44 °C) and solidifying — adjust bath to 45 °C.' }
          );
        } else {
          labAudio.playSuccess();
        }
        return res.state;
      });
    },
    [isRealistic, lang, logMistake, showToast]
  );

  const handleSwirlPlate = useCallback(
    (plateId: CosmPlateId, deltaPct: number, speedPx: number) => {
      setScene2((prev) => {
        const res = swirlPlateFigure8(prev, plateId, deltaPct, speedPx);
        if (res.alert === 'splash-lid') {
          if (!isRealistic) labAudio.playError();
          logMistake?.({
            id: 'mistake-cosm-enum-splash-lid',
            code: 'cosm-enum-splash-lid',
            severity: 'minor',
            stepNumber: 2,
            whatWentWrong: {
              ar: 'أدى التحريك العنيف للطبق أثناء الصب لتناثر الآغار المصهور على الغطاء الداخلي.',
              en: 'Aggressive swirling splashed molten agar onto the inner Petri dish lid.',
            },
            whyThisHappened: {
              ar: 'تلامس الآغار مع الغطاء يشتّت المستعمرات ويلغي دقة توزيع الرقم 8 (∞).',
              en: 'Lid splashing loses sample volume and introduces edge contamination during incubation.',
            },
            whatIsCorrect: {
              ar: 'دوّر الطبق بلطف بحركة رقم 8 على البنش حتى يتجانس الآغار دون لمس الغطاء.',
              en: 'Swirl gently flat on the bench in smooth figure-8s without splashing the lid.',
            },
          });
          showToast(
            'error',
            { ar: 'تحذير: رجّ الطبق بعنف أدى لتطاير الآغار المصهور على الغطاء! حرّك الطبق برفق بحركة رقم 8.', en: 'SOP WARNING: Aggressive movement splashed molten agar onto the lid! Swirl gently in a smooth figure-8.' }
          );
        } else if (res.alert === 'done') {
          labAudio.playSuccess();
        }
        return res.state;
      });
    },
    [isRealistic, logMistake, showToast]
  );

  const handleLoadIncubator = useCallback(
    (plateId: CosmPlateId, chamber: CosmIncubatorChamberId) => {
      setScene2((prev) => {
        const res = loadPlateIntoDualChamber(prev, plateId, chamber);
        if (res.alert === 'swirl-first') {
          labAudio.playError();
          showToast('warning', { ar: 'أتمّ تدوير الطبق برقم 8 أولاً!', en: 'Finish gentle figure-8 swirling first!' });
        } else if (res.alert === 'wrong-temp-chamber') {
          labAudio.playError();
          showToast(
            'error',
            { ar: 'حرارة حضانة خاطئة! أطباق TSA (ISO 21149) تُحضن عند 32.5 °C، وأطباق SDA (ISO 16212) عند 25 °C.', en: 'TEMPERATURE SWAP ALERT: TSA (ISO 21149) incubates at 32.5 °C; SDA + Chloramphenicol (ISO 16212) incubates at 25 °C!' }
          );
        } else {
          labAudio.playPipetteSnap();
        }
        return res.state;
      });
    },
    [isAr, showToast]
  );

  const handleAdvanceIncubation = useCallback(
    (deltaPct: number) => {
      setScene2((prev) => {
        const next = advanceCosmDualIncubation(prev, deltaPct);
        if (next.incubationDone && !prev.incubationDone) {
          labAudio.playSuccess();
          void narrateCue('step_cosm_enum_incubated', lang);
        }
        return next;
      });
    },
    [lang]
  );

  const handleAdvanceToScene3 = useCallback(() => {
    labAudio.playClick();
    setScene('verdict');
    void narrateCue('cosm_enum_scene3_verdict', lang);
  }, [lang]);

  // ============================================================================
  // SCENE 3 HANDLERS & FINAL ISO 17516 DEBRIEF (+620 XP)
  // ============================================================================
  const handleSubmitReport = useCallback(() => {
    const res = evaluateCosmeticsEnumFinal({
      scenario,
      scene2,
      selectedTamc,
      selectedTymc,
      selectedVerdict,
    });
    for (const d of res.deductions) {
      logMistake?.({
        id: `mistake-cosm-enum-${d.code}`,
        code: d.code,
        severity: d.penalty >= 15 ? 'critical' : 'major',
        pointsLost: d.penalty,
        whatWentWrong: d.label,
        whyThisHappened: {
          ar: 'أي خطأ في الصب عند 45 °C أو الحضن المزدوج (32.5 °C / 25 °C) أو تبديل الأطراف يفسد عدّ TAMC و TYMC.',
          en: 'Thermal shock, wrong incubator temperature, or tip carryover invalidates ISO 21149 / 16212 counts.',
        },
        whatIsCorrect: {
          ar: 'صفّر الميزان قبل الوزن، صب عند 44–46 °C، وضع TSA عند 32.5 °C و SDA عند 25 °C.',
          en: 'Tare balance before weighing, pour at 44–46 °C, and incubate TSA at 32.5 °C & SDA at 25 °C.',
        },
      });
    }
    if (!res.tamcCorrect || !res.tymcCorrect || !res.verdictCorrect) {
      logMistake?.({
        id: 'mistake-cosm-enum-verdict',
        code: 'wrong-submission-verdict',
        severity: 'critical',
        stepNumber: 3,
        whatWentWrong: {
          ar: 'حساب TAMC/TYMC أو قرار ISO 17516 النهائي (الفئة 1 أو 2) لم يطابق المستعمرات والحدود.',
          en: 'Submitted TAMC/TYMC CFU/g or ISO 17516 Category 1/2 release verdict did not match counts.',
        },
        whyThisHappened: {
          ar: 'تجاهل معامل التخفيف أو عدم جمع TAMC + TYMC يؤدي للإفراج عن مستحضر يتجاوز حدود ISO 17516.',
          en: 'Applying the wrong dilution factor or failing to check category limits risks releasing non-compliant batches.',
        },
        whatIsCorrect: {
          ar: 'اضرب العدّ الصالح في مقلوب التخفيف وتحقق من حد الفئة (≤ 100 أو ≤ 1,000 CFU/g).',
          en: 'Multiply countable colonies by dilution factor and check Category 1 (≤ 10²) or 2 (≤ 10³) limits.',
        },
      });
    }
    setDebrief(res);
    pushOverlayHistory();
    setResultModalOpen(true);

    if (res.passed) {
      labAudio.playSuccessFanfare();
      void narrateCue('verdict_cosm_enum_pass', lang);
    } else {
      labAudio.playFailureTone();
      void narrateCue('verdict_cosm_enum_fail', lang);
    }
    onCompleted(res.score, res.passed);
  }, [scenario, scene2, selectedTamc, selectedTymc, selectedVerdict, logMistake, pushOverlayHistory, lang, onCompleted]);

  const handleRetryNewBatch = useCallback(() => {
    closeOverlayCleanly(() => setResultModalOpen(false));
    diagnostics?.resetDiagnostics();
    setDebrief(null);
    setScenarioId(pickRandomScenario());
    setScene1(createInitialCosmScene1State());
    setScene2(createInitialCosmScene2State());
    setSelectedTamc(null);
    setSelectedTymc(null);
    setSelectedVerdict(null);
    setScene('setup');
  }, [closeOverlayCleanly, diagnostics]);

  const formatSelectedCfu = (val: number | null) => {
    if (val === null) return '—';
    if (val === 0) return '< 10 CFU/g';
    return `${val.toLocaleString('en-US')} CFU/g`;
  };

  const verdictText = (v: CosmEnumVerdictId | null) => {
    if (v === 'pass') return isAr ? 'مطابق — الإفراج عن الدفعة (PASS)' : 'Compliant — Release (PASS)';
    if (v === 'fail') return isAr ? 'غير مطابق — رفض الدفعة (FAIL)' : 'Non-Compliant — Reject (FAIL)';
    return '—';
  };

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    if (!debrief) return [];
    return [
      {
        id: 'tamc',
        parameter: isAr ? 'تعداد الجراثيم الهوائية (ISO 21149 TAMC)' : 'Aerobic Bacteria (ISO 21149 TAMC)',
        target: scenario.tamcDisplay,
        yours: formatSelectedCfu(selectedTamc),
        inSpec: debrief.tamcCorrect,
      },
      {
        id: 'tymc',
        parameter: isAr ? 'تعداد الخمائر والأعفان (ISO 16212 TYMC)' : 'Yeast & Mold (ISO 16212 TYMC)',
        target: scenario.tymcDisplay,
        yours: formatSelectedCfu(selectedTymc),
        inSpec: debrief.tymcCorrect,
      },
      {
        id: 'total-verdict',
        parameter: isAr ? `قرار ISO 17516 (${category.shortTag.ar})` : `ISO 17516 Verdict (${category.shortTag.en})`,
        target: `${scenario.totalDisplay} → ${verdictText(scenario.expectedVerdict)}`,
        yours: verdictText(selectedVerdict),
        inSpec: debrief.verdictCorrect,
        monoValues: false,
      },
    ];
  }, [debrief, scenario, selectedTamc, selectedTymc, selectedVerdict, category, isAr]);

  const diagnosisItems: StudioDiagnosisItem[] = useMemo(() => {
    if (!debrief) return [];
    const items: StudioDiagnosisItem[] = [
      {
        id: 'summary',
        severity: debrief.passed ? 'success' : 'error',
        title: isAr ? 'الخلاصة الدستورية وفق ISO 17516' : 'ISO 17516 Regulatory Conclusion',
        body: debrief.summary[lang],
      },
      {
        id: 'cat1-vs-cat2',
        severity: 'success',
        title: isAr
          ? 'الفئة 1 (≤ 10² CFU/g) مقابل الفئة 2 (≤ 10³ CFU/g) والممرضات الأربع'
          : 'Category 1 (≤ 10² CFU/g) vs. Category 2 (≤ 10³ CFU/g) & 4 Specified Pathogens',
        body: isAr
          ? 'تفرض ISO 17516 حداً صارماً (≤ 100 CFU/g) لمستحضرات محيط العين والأطفال دون 3 سنوات مقارنة بـ (≤ 1,000 CFU/g) لسائر مستحضرات البشرة والشعر، بالإضافة إلى اشتراط غياب الممرضات الأربع في 1 g: Pseudomonas aeruginosa و Staphylococcus aureus و Candida albicans و Escherichia coli.'
          : 'ISO 17516 enforces ≤ 100 CFU/g for Category 1 (eye area, mucous membranes, children < 3 yrs) vs. ≤ 1,000 CFU/g for Category 2 general cosmetics, plus mandatory absence in 1 g of the 4 specified pathogens: P. aeruginosa, S. aureus, C. albicans, and E. coli.',
      },
      {
        id: 'chl-and-45c',
        severity: 'success',
        title: isAr
          ? 'أهمية Chloramphenicol في وسط SDA، وتحييد Eugon LT 100، والصب عند 45 °C'
          : 'Why SDA + Chloramphenicol, Eugon LT 100 Neutralization & 45 °C Pour-Plate Tempering Matter',
        body: isAr
          ? 'يثبّط Chloramphenicol البكتيريا سريعة النمو لتظهر الخمائر والأعفان بوضوح عند 25 °C، ويُحيّد Polysorbate 80 + Lecithin في Eugon LT 100 المواد الحافظة لمنع السلبية الكاذبة، بينما يحمي ضبط الآغار المصهور عند 44–46 °C الخلايا الحية من الصدمة الحرارية.'
          : 'Chloramphenicol suppresses fast-growing bacteria so yeasts and molds grow clearly at 25 °C; Eugon LT 100 neutralizes preservatives to prevent false negatives; and tempering molten agar to 44–46 °C protects viable cells from thermal shock.',
      },
    ];
    for (const d of debrief.deductions) {
      items.push({
        id: d.code,
        severity: 'warning',
        title: isAr ? `ملاحظة SOP (−${d.penalty} نقطة)` : `Lab SOP Deviation (−${d.penalty} pts)`,
        body: d.label[lang],
      });
    }
    return items;
  }, [debrief, lang, isAr]);

  const progressSteps: Array<{ id: CosmEnumSceneId; label: string }> = [
    { id: 'prep', label: isAr ? '١. التحضير والتحييد 1:10' : '1. 1:10 Eugon Prep' },
    { id: 'pour', label: isAr ? '٢. الصب 45 °C والحضن' : '2. 45 °C Pour & Incubate' },
    { id: 'verdict', label: isAr ? '٣. العدّ وحدود ISO 17516' : '3. Count & ISO 17516' },
  ];

  const sceneOrder: Record<CosmEnumSceneId, number> = {
    prep: 1,
    pour: 2,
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
        stepKey: 'cosm-enum-setup',
        fromSelector: '[data-testid="cosm-enum-start-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'prep') {
      if (!scene1.tube1OnBalance) {
        return {
          stepKey: 'cosm-enum-s1-tube1',
          fromSelector: '[data-testid="scene1-tube-10-1"]',
          toSelector: '[data-testid="balance-tare-btn"]',
          actionType: 'drag',
          label: isAr ? 'ضع هنا' : 'Place here',
        };
      }
      if (!scene1.balanceTared) {
        return {
          stepKey: 'cosm-enum-s1-tare',
          fromSelector: '[data-testid="balance-tare-btn"]',
          actionType: 'tap',
          label: isAr ? 'صفّر الميزان' : 'Tare here',
        };
      }
      if (!scene1.sampleWeighed) {
        return {
          stepKey: 'cosm-enum-s1-weigh',
          fromSelector: '[data-testid="scene1-spatula"]',
          toSelector: '[data-testid="scene1-tube-10-1"]',
          actionType: 'drag',
          label: isAr ? 'أضف هنا' : 'Weigh here',
        };
      }
      if (!scene1.tube1Homogenized) {
        return {
          stepKey: 'cosm-enum-s1-vortex1',
          fromSelector: '[data-testid="scene1-tube-10-1"]',
          actionType: 'tap',
          label: isAr ? 'جانِس الأنبوب' : 'Vortex tube',
        };
      }
      if (!scene1.transferToTube2Done) {
        return {
          stepKey: 'cosm-enum-s1-transfer',
          fromSelector: '[data-testid="scene1-pipette"]',
          toSelector: '[data-testid="scene1-tube-10-2"]',
          actionType: 'drag',
          label: isAr ? 'انقل هنا' : 'Transfer here',
        };
      }
      if (!scene1.tube2Homogenized) {
        return {
          stepKey: 'cosm-enum-s1-vortex2',
          fromSelector: '[data-testid="scene1-tube-10-2"]',
          actionType: 'tap',
          label: isAr ? 'جانِس الأنبوب' : 'Vortex tube',
        };
      }
      return {
        stepKey: 'cosm-enum-s1-next',
        fromSelector: '[data-testid="cosmetics-enum-next-scene2"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'pour') {
      const plates = ['tsa-10-1', 'tsa-10-2', 'sda-10-1', 'sda-10-2'] as const;
      const needAliquot = plates.find((p) => !scene2.aliquotsAdded[p]);
      if (needAliquot) {
        return {
          stepKey: `cosm-enum-s2-aliq-${needAliquot}`,
          fromSelector: '[data-testid="scene2-pipette"]',
          toSelector: `[data-testid="scene2-plate-${needAliquot}"]`,
          actionType: 'drag',
          label: isAr ? 'اسكب هنا' : 'Aliquot here',
        };
      }
      if (scene2.waterBathTempC > 46 || scene2.waterBathTempC < 44) {
        return {
          stepKey: 'cosm-enum-s2-temp',
          fromSelector: '[data-testid="water-bath-temp-slider"]',
          actionType: 'tap',
          label: isAr ? 'اضبط 45 °C' : 'Set 45 °C',
        };
      }
      const needAgar = plates.find((p) => !scene2.agarPoured[p]);
      if (needAgar) {
        const isTsa = needAgar.startsWith('tsa');
        return {
          stepKey: `cosm-enum-s2-pour-${needAgar}`,
          fromSelector: isTsa
            ? '[data-testid="scene2-bottle-tsa"]'
            : '[data-testid="scene2-bottle-sda"]',
          toSelector: `[data-testid="scene2-plate-${needAgar}"]`,
          actionType: 'drag',
          label: isAr ? 'صبّ الآغار' : 'Pour agar',
        };
      }
      const needSwirl = plates.find((p) => !scene2.swirlDone[p]);
      if (needSwirl) {
        return {
          stepKey: `cosm-enum-s2-swirl-${needSwirl}`,
          fromSelector: `[data-testid="scene2-plate-${needSwirl}"]`,
          actionType: 'tap',
          label: isAr ? 'حرّك شكل 8' : 'Swirl fig-8',
        };
      }
      if (!scene2.incubationDone) {
        return {
          stepKey: 'cosm-enum-s2-inc',
          fromSelector: '[data-testid="scene2-plate-tsa-10-1"]',
          actionType: 'tap',
          label: isAr ? 'احضن الأطباق' : 'Incubate',
        };
      }
      return {
        stepKey: 'cosm-enum-s2-next',
        fromSelector: '[data-testid="cosmetics-enum-next-scene3"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (selectedTamc === null || selectedTymc === null) {
      return {
        stepKey: 'cosm-enum-s3-count',
        fromSelector: '[data-testid="cosmetics-enum-scene3"]',
        actionType: 'tap',
        label: isAr ? 'عدّ المستعمرات' : 'Count plates',
      };
    }
    if (selectedVerdict === null) {
      return {
        stepKey: 'cosm-enum-s3-verdict',
        fromSelector: '[data-testid="cosm-verdict-pass"]',
        actionType: 'tap',
        label: isAr ? 'اختر القرار' : 'Select verdict',
      };
    }
    return {
      stepKey: 'cosm-enum-s3-submit',
      fromSelector: '[data-testid="cosm-submit-verdict-btn"]',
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
    selectedTamc,
    selectedTymc,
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
            data-testid="cosm-enum-exit-btn"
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
                {isAr ? 'تبديل الفئة' : 'Switch Category'}
              </span>
            </button>
          )}
        </div>

        {/* Center Compendial Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold truncate max-w-[44%]">
          <FlaskConical className="w-3.5 h-3.5 text-teal-400 shrink-0" />
          <span className="truncate" dir="ltr">
            ISO 21149 · ISO 16212 · {category.code}
          </span>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="cosm-enum-header-mode" />
          </div>

          {!isRealistic && scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="cosm-enum-show-me-btn"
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
            data-tour="cosmetics-enum-labpad-trigger"
            data-testid="cosm-enum-labpad-btn"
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
          data-testid="cosm-enum-toast"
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

      {/* ================= PRE-BENCH ISO 17516 COSMETIC CATEGORY SELECTOR ================= */}
      {scene === 'setup' && (
        <div
          data-testid="cosm-enum-category-selector"
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-2">
              <div className="flex items-center gap-2 text-teal-700 text-xs font-black">
                <ShieldCheck className="w-4 h-4" />
                <span dir="ltr">ISO 21149 · ISO 16212 · ISO 17516</span>
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-slate-900">
                {isAr
                  ? 'اختر فئة المستحضر التجميلي (ISO 17516) لبدء العدّ الميكروبي'
                  : 'Select Cosmetic Category (ISO 17516) for Microbial Enumeration'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isAr
                  ? 'نفّذ الاختبار الكامل يدوياً باللمس والسحب: وزن 1.0 g في 9 mL مرق Eugon LT 100 وتشتيت الكريات الزجاجية، التخفيف العشري 10⁻²، ضبط الحمام المائي على 45 °C، الصب المصهور بوسط TSA + Neutralizers و SDA + Chloramphenicol، التدوير برقم 8 (∞)، الحضن المزدوج، وعدّ المستعمرات.'
                  : 'Execute the complete tactile pour-plate enumeration: weigh 1.0 g into 9 mL Eugon LT 100 with sterile glass beads, prepare 10⁻² dilution, temper the water bath to 45 °C, pour TSA + Neutralizers and SDA + Chloramphenicol, swirl in gentle figure-8s, dual-incubate, and evaluate ISO 17516 compliance.'}
              </p>
              <div className="mt-2 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="cosm-enum-setup-mode" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['category-1', 'category-2'] as CosmCategoryId[]).map((cId) => {
                const spec = COSMETIC_CATEGORIES[cId];
                const selected = categoryId === cId;
                return (
                  <button
                    key={cId}
                    type="button"
                    onClick={() => {
                      labAudio.playClick();
                      setCategoryId(cId);
                      setScenarioId(pickRandomScenario());
                    }}
                    data-testid={`cosm-enum-cat-${cId}`}
                    className={`text-start rounded-2xl border-2 p-4 transition cursor-pointer flex flex-col gap-2.5 ${
                      selected
                        ? 'bg-teal-50/80 border-teal-600 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2.5 py-1 rounded-lg bg-slate-900 text-teal-300 font-mono text-xs font-black"
                        dir="ltr"
                      >
                        {spec.code}
                      </span>
                      <span
                        className="text-[11px] font-mono font-black text-sky-900 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md"
                        dir="ltr"
                      >
                        {spec.limitFormulaLabel}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-slate-900">
                        {spec.name[lang]}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {spec.description[lang]}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/80 text-[11px] font-bold text-slate-700">
                      {isAr ? `العينة: ${spec.productName.ar}` : `Sample: ${spec.productName.en}`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Launch Banner */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-teal-400">
                  {isAr ? 'بروتوكول الصب اليدوي (100% باللمس والسحب):' : '100% Tactile Zero-Button Pour-Plate Protocol:'}
                </div>
                <div className="text-xs sm:text-sm font-mono text-slate-200" dir="ltr">
                  1. 1:10 Eugon + Beads → 2. 45 °C Pour (TSA/SDA) &amp; ∞ Swirl → 3. 32.5/25 °C &amp; ISO 17516
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartBench}
                data-testid="cosm-enum-start-btn"
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-sm shadow-sm cursor-pointer"
              >
                <span>{isAr ? 'بدء التحضير المخبري' : 'Enter Enumeration Bench'}</span>
                {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SCENE 1 ================= */}
      {scene === 'prep' && (
        <CosmeticsEnumScene1Prep
          categoryId={categoryId}
          state={scene1}
          onPlaceTube1OnBalance={handlePlaceTube1}
          onTareBalance={handleTareBalance}
          onDispenseSample={handleDispenseSample}
          onVortexTube1={handleVortexTube1}
          onAttachTip={handleAttachScene1Tip}
          onAspirateTube1={handleAspirateTube1}
          onDispenseTube2={handleDispenseTube2}
          onEjectTip={handleEjectScene1Tip}
          onShakeTube2={handleShakeTube2}
          onAdvanceToScene2={handleAdvanceToScene2}
        />
      )}

      {/* ================= SCENE 2 ================= */}
      {scene === 'pour' && (
        <CosmeticsEnumScene2Pour
          state={scene2}
          onAttachTip={handleAttachScene2Tip}
          onEjectTip={handleEjectScene2Tip}
          onAspirateAliquot={handleAspirateScene2}
          onDispenseAliquot={handleDispenseScene2}
          onSetWaterBathTemp={handleSetWaterBathTemp}
          onPourMoltenAgar={handlePourMoltenAgar}
          onSwirlPlate={handleSwirlPlate}
          onLoadIncubator={handleLoadIncubator}
          onAdvanceIncubation={handleAdvanceIncubation}
          onAdvanceToScene3={handleAdvanceToScene3}
        />
      )}

      {/* ================= SCENE 3 ================= */}
      {scene === 'verdict' && (
        <CosmeticsEnumScene3Verdict
          scenario={scenario}
          selectedTamc={selectedTamc}
          selectedTymc={selectedTymc}
          selectedVerdict={selectedVerdict}
          onSelectTamc={setSelectedTamc}
          onSelectTymc={setSelectedTymc}
          onSelectVerdict={setSelectedVerdict}
          onSubmitReport={handleSubmitReport}
        />
      )}

      {/* Bilingual LabPad */}
      <CosmeticsEnumLabPadModal
        open={labPadOpen}
        onClose={() => closeOverlayCleanly(() => setLabPadOpen(false))}
        categoryId={categoryId}
      />

      {/* ISO 17516 Debrief Modal (+620 XP) */}
      {debrief && (
        <StudioResultModal
          open={resultModalOpen}
          labId="cosmetics-iso21149-enumeration"
          passed={debrief.passed}
          accuracyScore={debrief.score}
          xpBadge={debrief.passed ? '+620 XP' : undefined}
          title={debrief.headline[lang]}
          subtitle={`${category.code} · ${scenario.batchCode} · ${scenario.label[lang]}`}
          rows={comparisonRows}
          diagnoses={diagnosisItems}
          compendialReference={{
            standardCode: 'ISO 21149 / ISO 16212 / ISO 17516',
            standardTitle: {
              ar: 'العدّ الميكروبي لمستحضرات التجميل — الجراثيم الهوائية والخمائر والأعفان والحدود الميكروبيولوجية',
              en: 'Cosmetics Microbiology — Enumeration of Aerobic Mesophilic Bacteria, Yeast & Mold, and Microbiological Limits',
            },
            summary: {
              ar: 'يجمع الفحص الروتيني لإفراج دفعات مستحضرات التجميل بين التحييد بمرق Eugon LT 100 والكريات الزجاجية، وطريقة الصب المصهور عند 45 °C بوسطي TSA + Neutralizers (32.5 °C / 72 h) و SDA + Chloramphenicol (25 °C / 3–5 d)، ومقارنة المجموع (TAMC + TYMC) بحدود ISO 17516 للفئتين 1 و 2.',
              en: 'Routine cosmetic batch release integrates Eugon LT 100 + glass-bead preservative neutralization, 45 °C pour-plate enumeration on TSA + Neutralizers (32.5 °C / 72 h) and SDA + Chloramphenicol (25 °C / 3–5 d), and summation (TAMC + TYMC) against ISO 17516 Category 1 & 2 limits.',
            },
            whyWeTest: {
              ar: 'يحمي المستهلك من الالتهابات الجلدية والعينية الناتجة عن تلوث المستحضرات أثناء التصنيع أو التعبئة، ويضمن كفاءة نظام الحفظ وجودة المياه المنقاة قبل طرح الدفعة في الأسواق.',
              en: 'Protects consumers from ocular and dermal infections caused by manufacturing contamination and verifies purified water hygiene and preservation integrity prior to cosmetic batch release.',
            },
            industries: {
              ar: 'مصانع مستحضرات التجميل والعناية بالبشرة والشعر، ومختبرات ضبط الجودة الميكروبيولوجي وفق ISO 22716 (Cosmetics GMP)',
              en: 'Cosmetics & Personal Care Manufacturing Plants and ISO 22716 Cosmetics GMP QC Microbiology Laboratories',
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
        testId="cosm-enum-ghost-cue"
      />
    </div>
  );
}

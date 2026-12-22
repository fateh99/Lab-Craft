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
  Volume2,
  VolumeX,
} from 'lucide-react';
import envBod5RealPhoto from '../../assets/images/env_bod5_bottles_real_1797352281785.jpg';
import {
  BOD5_MATRICES,
  Bod5EvaluationResult,
  Bod5MatrixId,
  Bod5MistakeCode,
  Bod5Scenario,
  Bod5ScenarioId,
  Bod5Scene1State,
  Bod5Scene2State,
  Bod5Scene3State,
  Bod5SceneId,
  buildBod5Scenario,
  createInitialScene1State,
  createInitialScene2State,
  createInitialScene3State,
  evaluateBod5Final,
  pickRandomBod5Scenario,
  rebuildBod5ScenarioWithReadings,
} from '../../engine/bod5Engine';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { applyBod5RealisticConsequences } from '../../engine/labDiagnosticsEngine';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { narrateCue, stopNarration } from '../../utils/voiceNarrator';
import type { VoiceCueId } from '../../data/voiceScripts';
import {
  BilingualToastState,
  BilingualToastTone,
  toLocalizedToast,
} from '../../utils/bilingualToast';
import { LocalizedText } from '../../types/lab';
import {
  CompendialReferenceInfo,
  StudioComparisonRow,
  StudioDiagnosisItem,
  StudioResultModal,
} from '../studio/StudioResultModal';
import { Bod5LabPadModal } from './Bod5LabPadModal';
import { Bod5Scene1Prep } from './Bod5Scene1Prep';
import { Bod5Scene2Incubate } from './Bod5Scene2Incubate';
import { Bod5Scene3Verdict } from './Bod5Scene3Verdict';

export interface Bod5WorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

function parseInitialParams(): {
  matrixId: Bod5MatrixId;
  scene: 'setup' | Bod5SceneId;
  scenarioId: Bod5ScenarioId | null;
} {
  if (typeof window === 'undefined') {
    return { matrixId: 'treated-effluent', scene: 'setup', scenarioId: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMatrix = params.get('bod5Matrix');
  const matrixId: Bod5MatrixId =
    rawMatrix === 'industrial-wastewater' ? 'industrial-wastewater' : 'treated-effluent';

  const rawScene = params.get('bod5Scene');
  const scene: 'setup' | Bod5SceneId =
    rawScene === 'prep' || rawScene === 'incubate' || rawScene === 'verdict'
      ? rawScene
      : 'setup';

  const rawScenario = params.get('bod5Scenario');
  const validScenarios: Bod5ScenarioId[] = [
    'valid-pass',
    'valid-fail-pollution',
    'invalid-depleted',
    'invalid-insufficient',
    'invalid-blank',
  ];
  const scenarioId =
    rawScenario && validScenarios.includes(rawScenario as Bod5ScenarioId)
      ? (rawScenario as Bod5ScenarioId)
      : null;

  return { matrixId, scene, scenarioId };
}

const BOD5_COMPENDIAL_REF: CompendialReferenceInfo = {
  standardCode: 'APHA 5210B / ISO 5815-1',
  standardTitle: {
    ar: 'الطلب البيوكيميائي للأكسجين لمدة 5 أيام (BOD₅)',
    en: '5-Day Biochemical Oxygen Demand (BOD₅)',
  },
  summary: {
    ar: 'يُقاس استهلاك الأكسجين المذاب داخل قوارير 300 mL محكمة بالختم المائي في ظلام تام عند 20 ± 1 °C لمدة 5 أيام لتقدير الحمل العضوي القابل للتحلل الحيوي.',
    en: 'Measures dissolved oxygen consumed inside water-sealed 300 mL bottles incubated in total darkness at 20 ± 1 °C for 5 days to quantify biodegradable organic load.',
  },
  whyWeTest: {
    ar: 'التحقق من مطابقة مياه الصرف المعالَجة لمعايير التصريف البيئي ومنع استنزاف الأكسجين المذاب ونفوق الأحياء المائية في الأنهار والبحار.',
    en: 'Verifies treated effluent compliance before discharge and protects rivers and aquatic ecosystems from hypoxic oxygen depletion.',
  },
  industries: {
    ar: 'محطات معالجة مياه الصرف، مختبرات البيئة والمياه، الصناعات الغذائية والألبان والورق والبتروكيماويات.',
    en: 'Wastewater treatment plants, environmental water QC labs, food & dairy processing, pulp/paper, and chemical plants.',
  },
};

export const Bod5Workbench: React.FC<Bod5WorkbenchProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const initial = useMemo(() => parseInitialParams(), []);

  const [matrixId, setMatrixId] = useState<Bod5MatrixId>(initial.matrixId);
  const [scene, setScene] = useState<'setup' | Bod5SceneId>(initial.scene);
  const [scenario, setScenario] = useState<Bod5Scenario>(() =>
    initial.scenarioId
      ? buildBod5Scenario(initial.matrixId, initial.scenarioId)
      : pickRandomBod5Scenario(initial.matrixId)
  );

  const [scene1, setScene1] = useState<Bod5Scene1State>(() =>
    createInitialScene1State(initial.matrixId)
  );
  const [scene2, setScene2] = useState<Bod5Scene2State>(() => createInitialScene2State());
  const [scene3, setScene3] = useState<Bod5Scene3State>(() => createInitialScene3State());

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<Bod5EvaluationResult | null>(null);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const [realityPhotoSrc, setRealityPhotoSrc] = useState<string>('/images/env/bod5-bottles.webp');
  const toastCounterRef = useRef(1);
  const diagnostics = useLabDiagnosticsOptional();
  const { isRealistic, handleSopDeviation } = useLabToastAndDiagnostics();
  const { triggerCount, triggerShowMe } = useGhostGuideTrigger();
  useRegisterCustomGhostCue();

  const showToast = useCallback(
    (tone: BilingualToastTone, msgOrAr: LocalizedText | string, en?: string) => {
      const id = ++toastCounterRef.current;
      setToast({ id, tone, message: toLocalizedToast(msgOrAr, en) });
      window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
      }, 4400);
    },
    []
  );

  // Voice narration cues per scene
  useEffect(() => {
    if (!muted) {
      if (scene === 'setup') {
        narrateCue('bod5_intro', lang);
      } else if (scene === 'prep') {
        narrateCue('bod5_scene1_prep', lang);
      } else if (scene === 'incubate') {
        narrateCue('bod5_scene2_incubate', lang);
      } else if (scene === 'verdict') {
        narrateCue('bod5_scene3_verdict', lang);
      }
    }
    return () => {
      stopNarration();
    };
  }, [scene, lang, muted]);

  const handleStartMatrix = (chosenMatrix: Bod5MatrixId) => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setMatrixId(chosenMatrix);
    setScenario(pickRandomBod5Scenario(chosenMatrix));
    setScene1(createInitialScene1State(chosenMatrix));
    setScene2(createInitialScene2State());
    setScene3(createInitialScene3State());
    setEvaluation(null);
    setResultModalOpen(false);
    setScene('prep');
  };

  const handleRestart = () => {
    stopNarration();
    diagnostics?.resetDiagnostics();
    setScenario(pickRandomBod5Scenario(matrixId));
    setScene1(createInitialScene1State(matrixId));
    setScene2(createInitialScene2State());
    setScene3(createInitialScene3State());
    setEvaluation(null);
    setResultModalOpen(false);
    setScene('setup');
  };

  const handleMistakeAlert = useCallback(
    (code: Bod5MistakeCode) => {
      const messages: Record<Bod5MistakeCode, { ar: string; en: string; cue?: VoiceCueId }> = {
        'skipped-ph-check': {
          ar: 'تنبيه APHA 5210B: يجب فحص الأس الهيدروجيني (pH) للعينة أولاً قبل التوزيع — الحموضة أو القلوية الشديدة تثبط البكتيريا الهوائية!',
          en: 'APHA 5210B Alert: Check sample pH first before dispensing — extreme pH inhibits aerobic bacteria!',
          cue: 'bod5_err_ph',
        },
        'skipped-ph-neutralization': {
          ar: 'تنبيه APHA 5210B: وزّعت العينة قبل معادلتها إلى pH 7.0 ± 0.3 — قد يعطي ذلك نتيجة BOD₅ منخفضة كاذبة!',
          en: 'APHA 5210B Alert: Sample dispensed before neutralizing to pH 7.0 ± 0.3 — may cause false-low BOD₅!',
          cue: 'bod5_err_ph',
        },
        'sample-in-blank': {
          ar: 'خطأ: قارورة الشاهد (Blank) يجب أن تحتوي على ماء تخفيف مُهوّى فقط بدون أي عينة!',
          en: 'Error: The Blank bottle must contain aerated dilution water ONLY — never add sample!',
        },
        'air-bubble-trapped': {
          ar: 'خطأ: وجود فقاعة هواء داخل قارورة BOD يمدّ العينة بأكسجين إضافي ويفسد القياس! أعد الملء حتى الحافة 100%.',
          en: 'Error: A trapped air pocket supplies extra atmospheric oxygen and invalidates BOD₅! Top off to 100% bubble-free.',
          cue: 'bod5_err_bubble',
        },
        'incubated-without-do1': {
          ar: 'خطأ: لا يمكن إدخال القارورة للحاضنة قبل قياس الأكسجين المذاب الأولي (DO₁)!',
          en: 'Error: Lock initial dissolved oxygen (DO₁) before placing the bottle in the incubator!',
        },
        'incubated-without-water-seal': {
          ar: 'تحذير: غياب الختم المائي حول السدادة يسمح بتسرب الأكسجين الجوي خلال 5 أيام!',
          en: 'Warning: Missing flared-collar water seal allows atmospheric oxygen intrusion during the 5-day incubation!',
          cue: 'bod5_err_water_seal',
        },
        'incubated-without-cap': {
          ar: 'تنبيه: ضع غطاء منع التبخر فوق الختم المائي حتى لا يجف الطوق خلال 5 أيام.',
          en: 'Reminder: Place the evaporation over-cap on the neck so the water seal stays intact for 5 days.',
        },
        'dial-without-dark-door': {
          ar: 'تحذير: أغلق باب الحاضنة المظلمة (0 lux) أولاً! الضوء يحفّز الطحالب على البناء الضوئي وإنتاج أكسجين كاذب.',
          en: 'Warning: Shut the light-tight dark door (0 lux) first! Light triggers algal photosynthesis and false O₂.',
        },
      };

      const msg = messages[code];
      handleSopDeviation({
        code,
        onGuidedAlert: () => {
          showToast('error', msg);
          if (msg.cue && !muted) {
            narrateCue(msg.cue, lang);
          }
        },
      });
    },
    [handleSopDeviation, lang, muted, showToast]
  );

  const handleStepFeedback = useCallback(
    (ar: string, en: string) => {
      if (isRealistic) return;
      showToast('success', { ar, en });
    },
    [isRealistic, showToast]
  );

  const handleScene1Complete = useCallback(() => {
    setScene('incubate');
  }, []);

  const handleScene2Complete = useCallback(() => {
    const combinedMistakes = Array.from(new Set([...scene1.mistakes, ...scene2.mistakes]));
    if (isRealistic && combinedMistakes.length > 0) {
      setScenario((prev) => {
        const adjusted = applyBod5RealisticConsequences(prev, combinedMistakes);
        return rebuildBod5ScenarioWithReadings(prev, adjusted);
      });
    }
    setScene('verdict');
  }, [isRealistic, scene1.mistakes, scene2.mistakes]);

  const handleSubmitVerdict = () => {
    diagnostics?.markStepDone('measure-do5-audit-verdict');
    const res = evaluateBod5Final({
      scenario,
      scene1Mistakes: scene1.mistakes,
      scene2Mistakes: scene2.mistakes,
      selectedValidity: scene3.selectedValidity,
      selectedBodOptionId: scene3.selectedBodOptionId,
      selectedVerdict: scene3.selectedVerdict,
    });
    setEvaluation(res);
    setScene3((prev) => ({ ...prev, submitted: true }));
    setResultModalOpen(true);
    if (res.passed) {
      labAudio.playSuccessFanfare();
      if (!muted) narrateCue('bod5_complete_pass', lang);
    } else {
      labAudio.playFailureTone();
      if (!muted) narrateCue('bod5_complete_fail', lang);
    }
    onCompleted(res.score, res.passed);
  };

  // Build StudioResultModal comparison rows & diagnoses
  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    const chosenOpt = scenario.calcOptions.find((o) => o.id === scene3.selectedBodOptionId);
    const correctOpt = scenario.calcOptions.find((o) => o.isCorrect);
    const verdictLabel = (v: string | null) => {
      if (v === 'pass') return isAr ? 'مطابق (PASS)' : 'Compliant (PASS)';
      if (v === 'fail') return isAr ? 'تلوث مرتفع (FAIL)' : 'Non-Compliant (FAIL)';
      if (v === 'invalid') return isAr ? 'غير صالح (INVALID)' : 'Invalid Run (REPEAT)';
      return '—';
    };

    return [
      {
        id: 'row-blank',
        parameter: isAr ? 'استهلاك الشاهد (ΔBlank ≤ 0.20)' : 'Blank Depletion (≤ 0.20 mg/L)',
        target: '≤ 0.20 mg/L',
        yours: `${scenario.audit.blankDepletion.toFixed(2)} mg/L`,
        inSpec: scenario.audit.blankOk,
      },
      {
        id: 'row-depletion',
        parameter: isAr ? 'نقص الأكسجين (DO₁ − DO₅ ≥ 2.0)' : 'Sample Depletion (≥ 2.0 mg/L)',
        target: '≥ 2.0 mg/L',
        yours: `${scenario.audit.sampleDepletion.toFixed(1)} mg/L`,
        inSpec: scenario.audit.depletionOk,
      },
      {
        id: 'row-residual',
        parameter: isAr ? 'الأكسجين المتبقي (DO₅ ≥ 1.0)' : 'Residual DO₅ (≥ 1.0 mg/L)',
        target: '≥ 1.0 mg/L',
        yours: `${scenario.audit.residualDo5.toFixed(1)} mg/L`,
        inSpec: scenario.audit.residualOk,
      },
      {
        id: 'row-calc',
        parameter: isAr ? 'قيمة BOD₅ المحسوبة' : 'Reported BOD₅ (mg/L)',
        target: correctOpt ? correctOpt.label[lang] : `${scenario.calculatedBod5MgL.toFixed(1)} mg/L`,
        yours: chosenOpt ? chosenOpt.label[lang] : '—',
        inSpec: Boolean(evaluation?.calculationCorrect),
        monoValues: false,
      },
      {
        id: 'row-verdict',
        parameter: isAr ? 'القرار البيئي النهائي' : 'Final QC Verdict',
        target: verdictLabel(scenario.expectedVerdict),
        yours: verdictLabel(scene3.selectedVerdict),
        inSpec: Boolean(evaluation?.verdictCorrect),
        monoValues: false,
      },
    ];
  }, [scenario, scene3, evaluation, isAr, lang]);

  const diagnoses: StudioDiagnosisItem[] = useMemo(() => {
    const items: StudioDiagnosisItem[] = [
      {
        id: 'scenario-summary',
        severity:
          scenario.expectedVerdict === 'pass'
            ? 'success'
            : scenario.expectedVerdict === 'fail'
              ? 'warning'
              : 'error',
        title: isAr ? 'ملخص العينة والتحليل (APHA 5210B)' : 'APHA 5210B Analytical Summary',
        body: scenario.summary[lang],
      },
    ];

    if (evaluation) {
      for (const ded of evaluation.deductions) {
        items.push({
          id: ded.code,
          severity: 'error',
          title: `-${ded.points}%`,
          body: ded.label[lang],
        });
      }
      if (evaluation.deductions.length === 0) {
        items.push({
          id: 'flawless',
          severity: 'success',
          title: isAr ? 'أداء مخبري مثالي 100%' : 'Flawless APHA 5210B Execution',
          body: isAr
            ? 'طبّقت معادلة pH والملء دون فقاعات هواء والختم المائي والحضن المظلم والتدقيق الحسابي بدقة تامة.'
            : 'Perfect pH adjustment, bubble-free stoppering, flared-collar water seal, dark 20 °C incubation, and validity audit.',
        });
      }
    }
    return items;
  }, [scenario, evaluation, isAr, lang]);

  // Reality Bridge photo card inside StudioResultModal
  const realityBridgeSlot = (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
      <div className="aspect-video w-full bg-slate-200 overflow-hidden relative">
        <img
          src={realityPhotoSrc}
          onError={() => {
            if (realityPhotoSrc !== envBod5RealPhoto) {
              setRealityPhotoSrc(envBod5RealPhoto);
            }
          }}
          alt={
            isAr
              ? 'قوارير BOD زجاجية 300 مل مختومة بالماء بجانب مجس الأكسجين المذاب'
              : 'Real 300 mL ground-glass water-sealed BOD bottles beside a dissolved oxygen probe'
          }
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 inset-x-2 bg-slate-950/75 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
          {isAr
            ? 'جسر الواقع المخبري: قوارير BOD سعة 300 mL بالختم المائي وأغطية منع التبخر'
            : 'Lab Reality Bridge: Real 300 mL Water-Sealed BOD Bottles & Over-Caps'}
        </div>
      </div>
      <div className="p-3.5 space-y-2 text-xs text-slate-700 leading-relaxed">
        <p className="font-semibold text-slate-900">
          {isAr
            ? 'في مختبرات البيئة والمياه الحقيقية، تُحضَّر 3 تخفيفات متتالية لكل عينة لضمان وقوع قارورة واحدة على الأقل داخل نافذة الصلاحية (نقص ≥ 2.0 mg/L ومتبقٍ ≥ 1.0 mg/L).'
            : 'In real environmental QC labs, analysts set up 3 staggered dilutions per sample so at least one bottle lands inside the valid window (depletion ≥ 2.0 mg/L and residual ≥ 1.0 mg/L).'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-sky-800">Seeded BOD</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'إضافة لقاح بكتيري للعينات المعقّمة أو الصناعية مع تصحيح الشاهد البكتيري.'
                : 'Microbial seeding for chlorinated/sterile industrial effluents with seed correction.'}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-teal-800">ATU / CBOD₅</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'إضافة مثبط النترتة أليل ثيوريا (ATU) لعزل الطلب الكربوني عن أكسدة الأمونيا.'
                : 'Allylthiourea (ATU) nitrification inhibitor isolates carbonaceous demand (CBOD₅).'}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-emerald-800">GGA QC Check</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'فحص معيار الجلوكوز–حمض الجلوتاميك الدوري ضمن النطاق المعتمد 198 ± 30.5 mg/L.'
                : 'Glucose-Glutamic Acid check standard must recover 198 ± 30.5 mg/L per APHA 5210B.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const activeStepNum = scene === 'prep' ? 1 : scene === 'incubate' ? 2 : scene === 'verdict' ? 3 : 0;

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (isRealistic || resultModalOpen || labPadOpen || scene3.submitted) return null;

    if (scene === 'setup') {
      return {
        stepKey: 'bod5-setup',
        fromSelector: '[data-testid="bod5-matrix-municipal"]',
        actionType: 'tap',
        label: isAr ? 'اختر العينة' : 'Select matrix',
      };
    }

    if (scene === 'prep') {
      if (!scene1.phChecked) {
        return {
          stepKey: 'bod5-s1-ph',
          fromSelector: '[data-cue="bod5-s1-ph-probe"]',
          toSelector: '[data-cue="bod5-s1-beaker"]',
          actionType: 'drag',
          label: isAr ? 'قس pH هنا' : 'Check pH',
        };
      }
      if (!scene1.phNeutralized) {
        return {
          stepKey: 'bod5-s1-neut',
          fromSelector: '[data-cue="bod5-s1-dropper"]',
          toSelector: '[data-cue="bod5-s1-beaker"]',
          actionType: 'drag',
          label: isAr ? 'عادل pH' : 'Adjust pH',
        };
      }
      if (!scene1.sampleDispensed) {
        return {
          stepKey: 'bod5-s1-pipette',
          fromSelector: '[data-cue="bod5-s1-pipette"]',
          toSelector: '[data-cue="bod5-s1-beaker"]',
          actionType: 'drag',
          label: isAr ? 'انقل العينة' : 'Add sample',
        };
      }
      if (scene1.sampleFillPct < 99 || scene1.blankFillPct < 99) {
        return {
          stepKey: 'bod5-s1-siphon',
          fromSelector: '[data-cue="bod5-s1-siphon"]',
          actionType: 'tap',
          label: isAr ? 'املأ الزجاجات' : 'Fill bottles',
        };
      }
      return {
        stepKey: 'bod5-s1-next',
        fromSelector: '[data-testid="bod5-scene1-advance-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    if (scene === 'incubate') {
      if (!scene2.blankDo1Measured || !scene2.sampleDo1Measured) {
        return {
          stepKey: 'bod5-s2-do1',
          fromSelector: '[data-cue="bod5-s2-do-probe"]',
          actionType: 'tap',
          label: isAr ? 'قس DO₁' : 'Measure DO₁',
        };
      }
      if (scene2.blankWaterSealPct < 99 || scene2.sampleWaterSealPct < 99) {
        return {
          stepKey: 'bod5-s2-seal',
          fromSelector: '[data-cue="bod5-s2-wash-bottle"]',
          actionType: 'tap',
          label: isAr ? 'أضف الختم' : 'Add water seal',
        };
      }
      if (!scene2.blankCapOn || !scene2.sampleCapOn) {
        return {
          stepKey: 'bod5-s2-cap',
          fromSelector: '[data-cue="bod5-s2-over-cap"]',
          actionType: 'tap',
          label: isAr ? 'ركّب الغطاء' : 'Fit over-cap',
        };
      }
      if (!scene2.blankInIncubator || !scene2.sampleInIncubator || scene2.incubationDay < 4.95) {
        return {
          stepKey: 'bod5-s2-incubate',
          fromSelector: '[data-cue="bod5-s2-incubator"]',
          actionType: 'tap',
          label: isAr ? 'احضن 5 أيام' : 'Incubate 5 d',
        };
      }
      return {
        stepKey: 'bod5-s2-next',
        fromSelector: '[data-testid="bod5-scene2-advance-btn"]',
        actionType: 'tap',
        label: isAr ? 'اضغط هنا' : 'Tap here',
      };
    }

    return {
      stepKey: 'bod5-s3-submit',
      fromSelector: '[data-cue="bod5-s3-submit"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [isRealistic, resultModalOpen, labPadOpen, isAr, scene, scene1, scene2, scene3.submitted]);

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="h-[100dvh] w-full flex flex-col bg-slate-50 text-slate-900 overflow-hidden"
    >
      {/* Top LabCraft Navigation Header */}
      <header className="shrink-0 h-13 px-3 sm:px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopNarration();
              onExit();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition shrink-0"
          >
            <BackIcon className="w-4 h-4" />
            <span className="hidden sm:inline">{isAr ? 'العودة' : 'Exit'}</span>
          </button>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {isAr ? 'الطلب البيوكيميائي للأكسجين (BOD₅)' : '5-Day Biochemical Oxygen Demand (BOD₅)'}
            </h1>
            <p className="text-[10px] sm:text-[11px] font-mono text-slate-500 truncate">
              APHA 5210B • ISO 5815-1
            </p>
          </div>
        </div>

        {/* 3-Scene Stepper */}
        {scene !== 'setup' && (
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold">
            {(
              [
                { n: 1, ar: '1. تحضير & pH', en: '1. Prep & pH' },
                { n: 2, ar: '2. DO₁ & الحضن', en: '2. DO₁ & Incubate' },
                { n: 3, ar: '3. DO₅ & القرار', en: '3. DO₅ & Verdict' },
              ] as const
            ).map((step) => (
              <span
                key={step.n}
                className={`px-2.5 py-1 rounded-lg border ${
                  activeStepNum === step.n
                    ? 'bg-sky-600 text-white border-sky-600'
                    : activeStepNum > step.n
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {isAr ? step.ar : step.en}
              </span>
            ))}
          </div>
        )}

        {/* Hardware & Navigation Utilities */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="bod5-header-mode-toggle" />
          </div>

          {!isRealistic && scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="bod5-show-me-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer"
            >
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          <button
            type="button"
            data-tour="bod5-labpad-trigger"
            data-spotlight="bod5-labpad-trigger"
            onClick={() => setLabPadOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold transition"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">LabPad</span>
          </button>

          {onRequestTour && (
            <button
              type="button"
              onClick={onRequestTour}
              aria-label={isAr ? 'دليل الإرشاد' : 'Guided Tour'}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : (isAr ? 'كتم الصوت' : 'Mute')}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            data-testid="bod5-lang-toggle"
            onClick={() => {
              labAudio.playClick();
              setLang(isAr ? 'en' : 'ar');
            }}
            className="h-8 px-2.5 rounded-xl bg-white border border-slate-200 hover:border-sky-300 text-xs font-extrabold text-slate-700 cursor-pointer whitespace-nowrap transition-colors"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>

          {scene !== 'setup' && (
            <button
              type="button"
              onClick={handleRestart}
              aria-label={isAr ? 'إعادة التجربة' : 'Reset'}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Non-intrusive SOP Toast (positioned below header + live cue bar) */}
      {toast && (
        <div className="fixed top-26 sm:top-24 inset-x-3 sm:inset-x-auto sm:end-4 z-40 max-w-md pointer-events-none">
          <div
            className={`px-3.5 py-2.5 rounded-xl shadow-lg border text-xs sm:text-sm font-bold leading-snug ${
              toast.tone === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : toast.tone === 'success'
                  ? 'bg-emerald-700 text-white border-emerald-600'
                  : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.message[lang]}
          </div>
        </div>
      )}

      {/* Pre-Bench Water Matrix Selector */}
      {scene === 'setup' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-4 py-5 pb-10">
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sky-700 text-xs font-extrabold uppercase tracking-wider mb-1.5">
                <Droplets className="w-4 h-4" />
                <span>{isAr ? 'مختبر البيئة والمياه • APHA 5210B / ISO 5815-1' : 'Environmental & Water QC • APHA 5210B / ISO 5815-1'}</span>
              </div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900">
                {isAr
                  ? 'اختر مصفوفة عينة المياه لاختبار BOD₅'
                  : 'Select Water Sample Matrix for BOD₅ Analysis'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                {isAr
                  ? 'ستُجري جميع خطوات الاختبار يدوياً بالسحب والإمساك: قياس ومعادلة pH، توزيع حجم العينة Vₛ، الملء بماء التخفيف المُهوّى دون فقاعات، قراءة DO₁، الختم المائي في الطوق المتسع، الحضن المظلم 5 أيام عند 20 °C، ثم قياس DO₅ وتدقيق شروط الصلاحية الثلاثة.'
                  : 'Perform every step hands-on via direct touch/pointer gestures: pH check & neutralization, volumetric dispensing (Vₛ), bubble-free aerated dilution fill, initial DO₁ reading, flared-collar water seal, 5-day dark 20 °C incubation, final DO₅, and 3-gate validity auditing.'}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="bod5-setup-mode-toggle" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['treated-effluent', 'industrial-wastewater'] as Bod5MatrixId[]).map((id) => {
                const cfg = BOD5_MATRICES[id];
                const isSelected = matrixId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`bod5-matrix-${id}`}
                    onClick={() => handleStartMatrix(id)}
                    className={`text-start rounded-2xl border-2 p-4 sm:p-5 bg-white transition shadow-sm hover:shadow-md flex flex-col justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 ring-2 ring-sky-100'
                        : 'border-slate-200 hover:border-sky-400'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-700">
                          <FlaskConical className="w-4 h-4" />
                          {id === 'treated-effluent'
                            ? isAr
                              ? 'المصفوفة 1 • حمل منخفض'
                              : 'Matrix 1 • Low Organic Load'
                            : isAr
                              ? 'المصفوفة 2 • حمل مرتفع'
                              : 'Matrix 2 • High Organic Load'}
                        </span>
                        <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800">
                          P = {cfg.dilutionFraction.toFixed(2)}
                        </span>
                      </div>

                      <h3 className="text-base font-extrabold text-slate-900">
                        {cfg.title[lang]}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {cfg.subtitle[lang]}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-700 font-bold">
                        Vₛ = {cfg.sampleVolumeMl} mL / 300 mL • pH₀ {cfg.initialPh.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-extrabold text-sky-700">
                        <CheckCircle2 className="w-4 h-4" />
                        {isAr ? 'ابدأ التحليل' : 'Start Bench'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      )}

      {/* Scene 1: pH Pre-Check, Neutralization, Sample & Bubble-Free Siphon Fill */}
      {scene === 'prep' && (
        <Bod5Scene1Prep
          lang={lang}
          matrixId={matrixId}
          state={scene1}
          onChangeState={setScene1}
          onMistakeAlert={handleMistakeAlert}
          onStepFeedback={handleStepFeedback}
          onComplete={handleScene1Complete}
        />
      )}

      {/* Scene 2: Initial DO1, Flared-Collar Water Seal, Caps & Dark 20 °C 5-Day Incubator */}
      {scene === 'incubate' && (
        <Bod5Scene2Incubate
          lang={lang}
          scenario={scenario}
          state={scene2}
          onChangeState={setScene2}
          onMistakeAlert={handleMistakeAlert}
          onStepFeedback={handleStepFeedback}
          onComplete={handleScene2Complete}
        />
      )}

      {/* Scene 3: Final DO5 Measurement, APHA 5210B Validity Audit & BOD5 Verdict */}
      {scene === 'verdict' && (
        <Bod5Scene3Verdict
          lang={lang}
          scenario={scenario}
          state={scene3}
          onChangeState={setScene3}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      {/* LabPad Reference Modal */}
      <Bod5LabPadModal open={labPadOpen} lang={lang} onClose={() => setLabPadOpen(false)} />

      {/* Unified StudioResultModal with Reality Bridge */}
      <StudioResultModal
        open={resultModalOpen}
        testId="bod5-result-modal"
        labId="bod5-water-demand"
        passed={Boolean(evaluation?.passed)}
        title={
          evaluation?.passed
            ? isAr
              ? 'اكتمل تحليل BOD₅ بنجاح!'
              : 'BOD₅ Environmental QC Complete!'
            : isAr
              ? 'تقرير BOD₅ يحتاج مراجعة'
              : 'BOD₅ QC Report Needs Review'
        }
        subtitle={
          isAr
            ? `مصفوفة العينة: ${BOD5_MATRICES[matrixId].title.ar} (P = ${scenario.dilutionFraction.toFixed(2)})`
            : `Sample Matrix: ${BOD5_MATRICES[matrixId].title.en} (P = ${scenario.dilutionFraction.toFixed(2)})`
        }
        accuracyScore={evaluation?.score ?? 0}
        xpBadge={evaluation?.passed ? '+640 XP' : undefined}
        rows={comparisonRows}
        diagnoses={diagnoses}
        compendialReference={BOD5_COMPENDIAL_REF}
        extraBodySlot={realityBridgeSlot}
        onClose={() => setResultModalOpen(false)}
        onRetry={handleRestart}
        onBack={() => {
          stopNarration();
          onExit();
        }}
      />

      <DomGhostDragCue
        active={!isRealistic && Boolean(ghostCue)}
        stepKey={ghostCue?.stepKey}
        fromSelector={ghostCue?.fromSelector}
        toSelector={ghostCue?.toSelector}
        actionType={ghostCue?.actionType ?? 'tap'}
        label={ghostCue?.label}
        labelDir={isRtl ? 'rtl' : 'ltr'}
        forceShowTrigger={triggerCount}
        idleDelayMs={6000}
        testId="bod5-ghost-cue"
      />
    </div>
  );
};

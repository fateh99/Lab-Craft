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
import qcCouponsFallbackPhoto from '../../assets/images/qc_disinfectant_coupons_real_1797455861246.jpg';
import {
  DISINFECTANT_AGENTS,
  DISINFECTANT_PROTOCOLS,
  DISINFECTANT_SOILS,
  DISINFECTANT_STRAINS,
  DisinfectantAgentId,
  DisinfectantEvaluationResult,
  DisinfectantMistakeCode,
  DisinfectantProtocolId,
  DisinfectantScenario,
  DisinfectantScenarioId,
  DisinfectantScene1State,
  DisinfectantScene2State,
  DisinfectantScene3State,
  DisinfectantSceneId,
  DisinfectantSoilId,
  DisinfectantStrainId,
  applyDisinfectantRealisticConsequences,
  buildDisinfectantScenario,
  createInitialDisinfectantScene1State,
  createInitialDisinfectantScene2State,
  createInitialDisinfectantScene3State,
  evaluateDisinfectantFinal,
  pickRandomDisinfectantScenario,
} from '../../engine/disinfectantEngine';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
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
import { DisinfectantLabPadModal } from './DisinfectantLabPadModal';
import { DisinfectantScene1Challenge } from './DisinfectantScene1Challenge';
import { DisinfectantScene2Neutralize } from './DisinfectantScene2Neutralize';
import { DisinfectantScene3Verdict } from './DisinfectantScene3Verdict';

export interface DisinfectantWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

function parseInitialParams(): {
  protocolId: DisinfectantProtocolId;
  soilId: DisinfectantSoilId;
  agentId: DisinfectantAgentId;
  strainId: DisinfectantStrainId;
  scene: 'setup' | DisinfectantSceneId;
  scenarioId: DisinfectantScenarioId | null;
} {
  if (typeof window === 'undefined') {
    return {
      protocolId: 'en1276-suspension',
      soilId: 'clean',
      agentId: 'ipa70',
      strainId: 'atcc-15442',
      scene: 'setup',
      scenarioId: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMode = params.get('disinfectantMode');
  const protocolId: DisinfectantProtocolId =
    rawMode === 'en13697-surface' ? 'en13697-surface' : 'en1276-suspension';

  const rawSoil = params.get('disinfectantSoil');
  const soilId: DisinfectantSoilId = rawSoil === 'dirty' ? 'dirty' : 'clean';

  const rawAgent = params.get('disinfectantAgent');
  const agentId: DisinfectantAgentId =
    rawAgent === 'qac' || rawAgent === 'hypochlorite' ? rawAgent : 'ipa70';

  const rawStrain = params.get('disinfectantStrain');
  const strainId: DisinfectantStrainId =
    rawStrain === 'atcc-6538' ? 'atcc-6538' : 'atcc-15442';

  const rawScene = params.get('disinfectantScene');
  const scene: 'setup' | DisinfectantSceneId =
    rawScene === 'challenge' || rawScene === 'neutralize' || rawScene === 'verdict'
      ? rawScene
      : 'setup';

  const rawScenario = params.get('disinfectantScenario');
  const validScenarios: DisinfectantScenarioId[] = [
    'effective-pass',
    'dirty-load-fail',
    'invalid-neutralizer-toxicity',
  ];
  const scenarioId =
    rawScenario && validScenarios.includes(rawScenario as DisinfectantScenarioId)
      ? (rawScenario as DisinfectantScenarioId)
      : null;

  return { protocolId, soilId, agentId, strainId, scene, scenarioId };
}

const DISINFECTANT_COMPENDIAL_REF: CompendialReferenceInfo = {
  standardCode: 'EN 1276 • EN 13697 • USP <1072>',
  standardTitle: {
    ar: 'اختبار كفاءة المطهّرات والمعقّمات (التعليق الكمي والأسطح المعدنية)',
    en: 'Disinfectant Efficacy Testing (Suspension & Surface Carrier)',
  },
  summary: {
    ar: 'يُقيّم هذا الفحص القدرة البكتيرية للمطهّر ضد سلالات ATCC المرجعية بوجود حمل بروتيني (BSA 0.3 / 3.0 g/L) مع إيقاف فوري للتفاعل عبر مرق التعادل الكيميائي D/E عند الدقيقة الخامسة.',
    en: 'Evaluates bactericidal Log₁₀ reduction against reference ATCC strains under defined BSA protein soil (0.3 / 3.0 g/L) with immediate chemical quenching in D/E Neutralizing Broth at 5:00 min.',
  },
  whyWeTest: {
    ar: 'إثبات فعالية المطهّرات المستخدمة في خطوط الإنتاج وغرف النظافة الدوائية ومنع استمرار قتل الجراثيم كاذباً داخل أطباق العدّ (Carryover Error).',
    en: 'Qualifies cleanroom & industrial disinfectants under realistic organic soil loads while preventing residual antimicrobial carryover from skewing survivor counts.',
  },
  industries: {
    ar: 'المصانع الدوائية المعقّمة، غرف النظافة GMP، مصانع الأغذية والألبان، ومختبرات مراقبة الجودة الميكروبية.',
    en: 'Sterile pharmaceutical manufacturing, GMP cleanrooms, food & dairy sanitation QC, and microbiology testing laboratories.',
  },
};

export const DisinfectantWorkbench: React.FC<DisinfectantWorkbenchProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const initial = useMemo(() => parseInitialParams(), []);

  const [protocolId, setProtocolId] = useState<DisinfectantProtocolId>(initial.protocolId);
  const [soilId, setSoilId] = useState<DisinfectantSoilId>(initial.soilId);
  const [agentId, setAgentId] = useState<DisinfectantAgentId>(initial.agentId);
  const [strainId, setStrainId] = useState<DisinfectantStrainId>(initial.strainId);
  const [scene, setScene] = useState<'setup' | DisinfectantSceneId>(initial.scene);
  const [scenario, setScenario] = useState<DisinfectantScenario>(() =>
    initial.scenarioId
      ? buildDisinfectantScenario(
          initial.protocolId,
          initial.soilId,
          initial.agentId,
          initial.strainId,
          initial.scenarioId
        )
      : pickRandomDisinfectantScenario(
          initial.protocolId,
          initial.soilId,
          initial.agentId,
          initial.strainId
        )
  );

  const [scene1, setScene1] = useState<DisinfectantScene1State>(() =>
    createInitialDisinfectantScene1State(initial.protocolId)
  );
  const [scene2, setScene2] = useState<DisinfectantScene2State>(() =>
    createInitialDisinfectantScene2State()
  );
  const [scene3, setScene3] = useState<DisinfectantScene3State>(() =>
    createInitialDisinfectantScene3State()
  );

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<DisinfectantEvaluationResult | null>(null);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const [realityPhotoSrc, setRealityPhotoSrc] = useState<string>(
    '/images/qc/disinfectant-coupons.webp'
  );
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
        narrateCue('disinfectant_intro', lang);
      } else if (scene === 'challenge') {
        narrateCue('disinfectant_scene1_challenge', lang);
      } else if (scene === 'neutralize') {
        narrateCue('disinfectant_scene2_neutralize', lang);
      } else if (scene === 'verdict') {
        narrateCue('disinfectant_scene3_verdict', lang);
      }
    }
    return () => {
      stopNarration();
    };
  }, [scene, lang, muted]);

  const handleStartProtocol = (chosenProtocol: DisinfectantProtocolId) => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setProtocolId(chosenProtocol);
    setScenario(
      pickRandomDisinfectantScenario(chosenProtocol, soilId, agentId, strainId)
    );
    setScene1(createInitialDisinfectantScene1State(chosenProtocol));
    setScene2(createInitialDisinfectantScene2State());
    setScene3(createInitialDisinfectantScene3State());
    setEvaluation(null);
    setResultModalOpen(false);
    setScene('challenge');
  };

  const handleRestart = () => {
    stopNarration();
    diagnostics?.resetDiagnostics();
    setScenario(pickRandomDisinfectantScenario(protocolId, soilId, agentId, strainId));
    setScene1(createInitialDisinfectantScene1State(protocolId));
    setScene2(createInitialDisinfectantScene2State());
    setScene3(createInitialDisinfectantScene3State());
    setEvaluation(null);
    setResultModalOpen(false);
    setScene('setup');
  };

  const handleMistakeAlert = useCallback(
    (code: DisinfectantMistakeCode) => {
      const messages: Record<
        DisinfectantMistakeCode,
        { ar: string; en: string; cue?: VoiceCueId }
      > = {
        'reused-contaminated-tip': {
          ar: 'خطأ عقامة: أعدتَ استخدام نفس الطرف بين كاشفين! اطرد الطرف في السلة وركّب طرفاً معقماً جديداً.',
          en: 'Aseptic error: Reused pipette tip across reagents! Eject used tip and mount a fresh sterile tip.',
        },
        'skipped-bsa-soil': {
          ar: 'تنبيه البروتوكول: أضف المادة المتداخلة (BSA) قبل تلقيح السلالة وتطبيق المطهّر!',
          en: 'Protocol Alert: Add BSA interfering substance before inoculating ATCC strain & applying disinfectant!',
        },
        'applied-disinfectant-before-dry': {
          ar: 'خطأ تقني EN 13697: لا تضف المطهّر قبل جفاف غشاء اللقاح + BSA تماماً تحت التدفق الهوائي!',
          en: 'EN 13697 Error: Do not apply disinfectant until ATCC + BSA film has dried 100% under airflow!',
        },
        'disinfectant-in-water-control': {
          ar: 'خطأ حرج: شاهد الماء الصلب (Water Control) يجب أن يبقى دون مطهّر لقياس الحمل البكتيري المرجعي N₀!',
          en: 'Critical Error: Keep Hard Water Control strictly untreated with disinfectant to preserve baseline N₀!',
        },
        'neutralized-too-early': {
          ar: 'خطأ توقيت: سحبت العينة قبل اكتمال زمن التلامس المحدد 5:00 min — سيعطي فشلاً كاذباً!',
          en: 'Timing Error: Pulled sample before reaching the 5:00 min contact window — causes false failure!',
        },
        'overexposed-contact-time': {
          ar: 'تجاوزت زمن التلامس المحدد (> 6:00 min) — النتيجة ستكون مبالغاً في فعاليتها!',
          en: 'Exceeded specified contact window (> 6:00 min) — bactericidal kill rate will be artificially inflated!',
          cue: 'disinfectant_err_overtime',
        },
        'direct-plate-without-neutralizer': {
          ar: 'خطأ حرج: ترحيل بقايا المطهّر إلى الطبق يمنع نمو الجراثيم الحية ويعطي كفاءة كاذبة — المعادلة الكيميائية إلزامية!',
          en: 'Critical Error: Carrying residual disinfectant onto TSA causes false kill — D/E Chemical Neutralization is MANDATORY!',
          cue: 'disinfectant_err_carryover',
        },
        'insufficient-neutralizer-shake': {
          ar: 'تحذير: رجّ أنبوب مرق D/E والخرز الزجاجي جانبياً حتى 100% قبل الزرع على TSA!',
          en: 'Reminder: Shake D/E Neutralizer tube with glass beads to 100% before plating onto TSA!',
        },
        'skipped-spreader-sweep': {
          ar: 'تنبيه: افرد القطرة على سطح TSA بناشر L المعقّم حتى 100% قبل وضع الطبق في الحاضنة!',
          en: 'Reminder: Spread sample evenly across TSA agar with the sterile L-spreader before incubating!',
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
    setScene('neutralize');
  }, []);

  const handleScene2Complete = useCallback(() => {
    const combinedMistakes = Array.from(new Set([...scene1.mistakes, ...scene2.mistakes]));
    if (isRealistic && combinedMistakes.length > 0) {
      setScenario((prev) => applyDisinfectantRealisticConsequences(prev, combinedMistakes));
    }
    setScene('verdict');
  }, [isRealistic, scene1.mistakes, scene2.mistakes]);

  const handleSubmitVerdict = () => {
    diagnostics?.markStepDone('compute-log-reduction');
    const res = evaluateDisinfectantFinal({
      scenario,
      scene1Mistakes: scene1.mistakes,
      scene2Mistakes: scene2.mistakes,
      selectedCalcOptionId: scene3.selectedCalcOptionId,
      selectedVerdict: scene3.selectedVerdict,
    });
    setEvaluation(res);
    setScene3((prev) => ({ ...prev, submitted: true }));
    setResultModalOpen(true);
    if (res.passed) {
      labAudio.playSuccessFanfare();
      if (!muted) narrateCue('disinfectant_complete_pass', lang);
    } else {
      labAudio.playFailureTone();
      if (!muted) narrateCue('disinfectant_complete_fail', lang);
    }
    onCompleted(res.score, res.passed);
  };

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    const chosenOpt = scenario.calcOptions.find(
      (o) => o.id === scene3.selectedCalcOptionId
    );
    const correctOpt = scenario.calcOptions.find((o) => o.isCorrect);
    const verdictLabel = (v: string | null) => {
      if (v === 'pass') return isAr ? 'مطهّر فعّال (PASS)' : 'Effective (PASS)';
      if (v === 'fail') return isAr ? 'فشل فعالية (FAIL)' : 'Sub-Efficacy (FAIL)';
      if (v === 'invalid') return isAr ? 'غير صالح — سمّية المعادل (INVALID)' : 'Invalid — Neut. Toxic';
      return '—';
    };

    return [
      {
        id: 'row-log-n0',
        parameter: isAr ? 'شاهد الماء الصلب Log₁₀(N₀)' : 'Water Control Log₁₀(N₀)',
        target: `${scenario.waterControl.log10Value.toFixed(2)}`,
        yours: `${scenario.waterControl.log10Value.toFixed(2)}`,
        inSpec: true,
      },
      {
        id: 'row-ntc',
        parameter: isAr ? 'استرداد شاهد سمّية المعادل (≥ 50%)' : 'Neutralizer Toxicity Control (≥ 50%)',
        target: '≥ 50.0%',
        yours: `${scenario.neutralizerToxicity.recoveryPct}%`,
        inSpec: scenario.neutralizerToxicity.valid,
      },
      {
        id: 'row-log-r',
        parameter: isAr ? 'الخفض اللوغاريتمي المحسوب (Log₁₀ R)' : 'Calculated Log₁₀ Reduction',
        target: correctOpt ? correctOpt.label[lang] : `${scenario.calculatedLogR.toFixed(2)} Log₁₀`,
        yours: chosenOpt ? chosenOpt.label[lang] : '—',
        inSpec: Boolean(evaluation?.calculationCorrect),
        monoValues: false,
      },
      {
        id: 'row-verdict',
        parameter: isAr ? 'قرار الجودة النهائي' : 'Final QC Verdict',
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
        title: isAr ? 'ملخص النتيجة (EN 1276 / EN 13697)' : 'Analytical QC Summary',
        body: scenario.summary[lang],
      },
    ];

    if (evaluation) {
      for (const ded of evaluation.deductions) {
        items.push({
          id: ded.code,
          severity: 'error',
          title: isAr ? `خصم ${ded.points}%` : `-${ded.points}%`,
          body: ded.label[lang],
        });
      }
      if (evaluation.deductions.length === 0) {
        items.push({
          id: 'flawless',
          severity: 'success',
          title: isAr ? 'إتقان مخبري 100%' : 'Flawless Disinfectant QC Execution',
          body: isAr
            ? 'طبّقت تحدي BSA وتبديل الأطراف، الدقة في نافذة 5:00 min، المعادلة الكيميائية بمرق D/E والخرز الزجاجي، وحساب Log₁₀ بدقة تامة.'
            : 'Mastered BSA organic loading, aseptic tip hygiene, exact 5:00 min contact timing, mandatory D/E neutralization, and Log₁₀ math.',
        });
      }
    }
    return items;
  }, [scenario, evaluation, isAr, lang]);

  const realityBridgeSlot = (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
      <div className="aspect-video w-full bg-slate-200 overflow-hidden relative">
        <img
          src={realityPhotoSrc}
          onError={() => {
            if (realityPhotoSrc !== qcCouponsFallbackPhoto) {
              setRealityPhotoSrc(qcCouponsFallbackPhoto);
            }
          }}
          alt={
            isAr
              ? 'أقراص فولاذ 316L لاختبار المطهرات مع أنابيب مرق التعادل D/E وأطباق TSA'
              : 'Real 316L stainless-steel disinfectant coupons alongside purple D/E neutralizer tubes and TSA plates'
          }
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 inset-x-2 bg-slate-950/75 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
          {isAr
            ? 'جسر الواقع المخبري: أقراص الفولاذ 316L، أنابيب D/E البنفسجية، وأطباق المقارنة'
            : 'Lab Reality Bridge: 316L Surface Coupons, D/E Neutralizer Tubes & Recovery Plates'}
        </div>
      </div>
      <div className="p-3.5 space-y-2 text-xs text-slate-700 leading-relaxed">
        <p className="font-semibold text-slate-900">
          {isAr
            ? 'في مختبرات ضبط الجودة الدوائية والصناعية الحقيقية، تُختبر المطهّرات على عينات الأسطح الفعلية لخط الإنتاج (فولاذ 316L، بولي كربونات، أرضيات الإيبوكسي) قبل اعتمادها رسمياً.'
            : 'In pharmaceutical & industrial QC laboratories, disinfectants must be qualified on representative facility coupons (316L steel, polycarbonate, epoxy) under clean and dirty BSA loads.'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-sky-800">EN 1276 vs 13697</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'اختبار التعليق يتطلب ≥ 5.0 Log والسطح يتطلب ≥ 4.0 Log لأن البكتيريا المثبتة أشد مقاومة.'
                : 'Suspension demands ≥ 5.0 Log while surface carrier demands ≥ 4.0 Log due to dried biofilm protection.'}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-purple-800">D/E Neutralizer</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'يجمع بين الليسيثين وتوين 80 وثيوسلفات الصوديوم لإبطال طيف واسع من المطهرات.'
                : 'Combines Lecithin, Polysorbate 80 & Sodium Thiosulfate to quench QACs, phenolics & chlorine.'}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-amber-800">USP &lt;1072&gt;</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'تدوير المطهّرات ومضادات الأبواغ (Sporicides) ضروري أسبوعياً في غرف النظافة GMP.'
                : 'Rotational use of daily disinfectants plus weekly sporicides prevents resistant cleanroom flora.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const activeStepNum =
    scene === 'challenge' ? 1 : scene === 'neutralize' ? 2 : scene === 'verdict' ? 3 : 0;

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
        stepKey: 'dis-setup',
        fromSelector: '[data-testid="disinfectant-mode-en1276-suspension"]',
        actionType: 'tap',
        label: isAr ? 'اختر البروتوكول' : 'Select mode',
      };
    }

    if (scene === 'challenge') {
      if (!scene1.hasFreshTip) {
        return {
          stepKey: 'dis-s1-tip',
          fromSelector: '[data-cue="dis-s1-pipette"]',
          toSelector: '[data-cue="dis-s1-tip-box"]',
          actionType: 'drag',
          label: isAr ? 'ركّب هنا' : 'Attach tip',
        };
      }
      if (!scene1.bsaAddedToTest) {
        return {
          stepKey: 'dis-s1-bsa',
          fromSelector:
            scene1.pipetteLoad === 'bsa'
              ? '[data-cue="dis-s1-pipette"]'
              : '[data-cue="dis-s1-bsa"]',
          toSelector: '[data-cue="dis-s1-test-target"]',
          actionType: 'drag',
          label: isAr ? 'أضف BSA' : 'Add BSA',
        };
      }
      if (!scene1.inoculumInTest) {
        return {
          stepKey: 'dis-s1-atcc',
          fromSelector:
            scene1.pipetteLoad === 'atcc'
              ? '[data-cue="dis-s1-pipette"]'
              : '[data-cue="dis-s1-inoculum"]',
          toSelector: '[data-cue="dis-s1-test-target"]',
          actionType: 'drag',
          label: isAr ? 'أضف اللقاح' : 'Add ATCC',
        };
      }
      if (scene1.tipContaminant !== null && scene1.pipetteLoad === null) {
        return {
          stepKey: 'dis-s1-eject',
          fromSelector: '[data-cue="dis-s1-pipette"]',
          toSelector: '[data-cue="dis-s1-eject-bin"]',
          actionType: 'drag',
          label: isAr ? 'تخلّص هنا' : 'Eject tip',
        };
      }
      return {
        stepKey: 'dis-s1-agent',
        fromSelector:
          scene1.pipetteLoad === 'disinfectant'
            ? '[data-cue="dis-s1-pipette"]'
            : '[data-cue="dis-s1-agent"]',
        toSelector: '[data-cue="dis-s1-test-target"]',
        actionType: 'drag',
        label: isAr ? 'أضف المطهّر' : 'Add disinf.',
      };
    }

    if (scene === 'neutralize') {
      if (scene2.contactElapsedSec < 290) {
        return {
          stepKey: 'dis-s2-timer',
          fromSelector: '[data-cue="dis-s2-timer"]',
          actionType: 'tap',
          label: isAr ? 'اضبط 5 د' : 'Hold 5:00 min',
        };
      }
      if (!scene2.transferredToNeutralizer) {
        return {
          stepKey: 'dis-s2-transfer',
          fromSelector: '[data-cue="dis-s2-pipette"]',
          toSelector: '[data-cue="dis-s2-neutralizer"]',
          actionType: 'drag',
          label: isAr ? 'انقل لـ D/E' : 'To D/E broth',
        };
      }
      if (scene2.neutralizerShakenPct < 99) {
        return {
          stepKey: 'dis-s2-shake',
          fromSelector: '[data-cue="dis-s2-neutralizer"]',
          actionType: 'tap',
          label: isAr ? 'رجّ الأنبوب' : 'Shake D/E',
        };
      }
      if (!scene2.testPlatedOnTsa) {
        return {
          stepKey: 'dis-s2-plate',
          fromSelector: '[data-cue="dis-s2-pipette"]',
          toSelector: '[data-cue="dis-s2-plate-test"]',
          actionType: 'drag',
          label: isAr ? 'ازرع هنا' : 'Plate here',
        };
      }
      if (scene2.testSpreadPct < 99) {
        return {
          stepKey: 'dis-s2-spread',
          fromSelector: '[data-cue="dis-s2-spreader"]',
          toSelector: '[data-cue="dis-s2-plate-test"]',
          actionType: 'drag',
          label: isAr ? 'انشر هنا' : 'Spread here',
        };
      }
      return {
        stepKey: 'dis-s2-incubate',
        fromSelector: '[data-cue="dis-s2-plate-test"]',
        toSelector: '[data-cue="dis-s2-incubator"]',
        actionType: 'drag',
        label: isAr ? 'أفلت هنا' : 'Drop here',
      };
    }

    return {
      stepKey: 'dis-s3-submit',
      fromSelector: '[data-testid="disinfectant-submit-verdict"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [isRealistic, resultModalOpen, labPadOpen, isAr, scene, scene1, scene2, scene3.submitted]);

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="h-[100dvh] w-full flex flex-col bg-slate-50 text-slate-900 overflow-hidden"
    >
      {/* Top Header */}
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
              {isAr
                ? 'اختبار كفاءة المطهّرات (EN 1276 & EN 13697)'
                : 'Disinfectant Efficacy Testing (EN 1276 & EN 13697)'}
            </h1>
            <p dir="ltr" className="text-[10px] sm:text-[11px] font-mono text-slate-500 truncate">
              {protocolId === 'en1276-suspension'
                ? 'EN 1276 • USP <1072>'
                : 'EN 13697 • USP <1072>'}
            </p>
          </div>
        </div>

        {/* 3-Scene Progress Stepper */}
        {scene !== 'setup' && (
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold">
            {(
              [
                { n: 1, ar: '1. التحدي والمطهّر', en: '1. Challenge' },
                { n: 2, ar: '2. التلامس والمعادلة', en: '2. Neutralize' },
                { n: 3, ar: '3. Log₁₀ والقرار', en: '3. Log₁₀ Verdict' },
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

        {/* Hardware / Navigation Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="disinfectant-header-mode-toggle" />
          </div>

          {!isRealistic && scene !== 'setup' && (
            <button
              type="button"
              onClick={triggerShowMe}
              data-testid="disinfectant-show-me-btn"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer"
            >
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          <button
            type="button"
            data-tour="disinfectant-labpad-trigger"
            data-spotlight="disinfectant-labpad-trigger"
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
            data-testid="disinfectant-lang-toggle"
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

      {/* Pre-Bench Setup Screen */}
      {scene === 'setup' && (
        <main className="flex-1 min-h-0 overflow-y-auto px-4 py-5 pb-10">
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sky-700 text-xs font-extrabold uppercase tracking-wider mb-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isAr ? (
                    <>
                      المعقمات وضبط الجودة الدوائي والصناعي •{' '}
                      <span dir="ltr">EN 1276 &amp; EN 13697 / USP &lt;1072&gt;</span>
                    </>
                  ) : (
                    'Disinfectants & Pharma/Industrial QC • EN 1276 & EN 13697 / USP <1072>'
                  )}
                </span>
              </div>
              <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900">
                {isAr
                  ? 'إعداد بروتوكول اختبار كفاءة المطهّر'
                  : 'Configure Disinfectant Efficacy Test Protocol'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                {isAr
                  ? 'حدّد ظروف التلوث العضوي (BSA)، السلالة القياسية، ونوع المطهّر، ثم اختر طريقة التعليق الكمي أو اختبار الأسطح المعدنية لبدء التجربة اللمسية الكاملة دون أزرار خطوات.'
                  : 'Select BSA organic soil condition, challenge ATCC strain, and disinfectant chemistry, then launch Quantitative Suspension or 316L Stainless-Steel Surface Carrier testing.'}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="disinfectant-setup-mode-toggle" />
              </div>
            </div>

            {/* Soil, Disinfectant & Strain Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Organic Soil Condition */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 shadow-sm">
                <div className="text-xs font-extrabold text-slate-700">
                  {isAr ? '1. ظروف التلوث العضوي (BSA):' : '1. Organic Soil Load (BSA):'}
                </div>
                {(['clean', 'dirty'] as DisinfectantSoilId[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    data-testid={`disinfectant-soil-${s}`}
                    onClick={() => {
                      labAudio.playClick();
                      setSoilId(s);
                    }}
                    className={`w-full text-start px-3 py-2 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      soilId === s
                        ? 'border-amber-500 bg-amber-50 text-amber-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                    }`}
                  >
                    <div>{DISINFECTANT_SOILS[s].title[lang]}</div>
                  </button>
                ))}
              </div>

              {/* Disinfectant Chemistry */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 shadow-sm">
                <div className="text-xs font-extrabold text-slate-700">
                  {isAr ? '2. نوع المطهّر المختبَر:' : '2. Test Disinfectant Agent:'}
                </div>
                {(['ipa70', 'qac', 'hypochlorite'] as DisinfectantAgentId[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    data-testid={`disinfectant-agent-${a}`}
                    onClick={() => {
                      labAudio.playClick();
                      setAgentId(a);
                    }}
                    className={`w-full text-start px-3 py-2 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      agentId === a
                        ? 'border-sky-500 bg-sky-50 text-sky-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                    }`}
                  >
                    {DISINFECTANT_AGENTS[a].title[lang]}
                  </button>
                ))}
              </div>

              {/* ATCC Strain */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 shadow-sm">
                <div className="text-xs font-extrabold text-slate-700">
                  {isAr ? '3. السلالة البكتيرية المرجعية:' : '3. ATCC Challenge Strain:'}
                </div>
                {(['atcc-15442', 'atcc-6538'] as DisinfectantStrainId[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    data-testid={`disinfectant-strain-${st}`}
                    onClick={() => {
                      labAudio.playClick();
                      setStrainId(st);
                    }}
                    className={`w-full text-start px-3 py-2 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      strainId === st
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    <div className="font-mono">{DISINFECTANT_STRAINS[st].organismName}</div>
                    <div className="text-[11px] opacity-80">{DISINFECTANT_STRAINS[st].atccCode}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Two Official Test Modes Launch Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['en1276-suspension', 'en13697-surface'] as DisinfectantProtocolId[]).map(
                (pid) => {
                  const cfg = DISINFECTANT_PROTOCOLS[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-testid={`disinfectant-mode-${pid}`}
                      onClick={() => handleStartProtocol(pid)}
                      className="text-start rounded-2xl border-2 border-slate-200 hover:border-sky-500 p-5 bg-white transition shadow-sm hover:shadow-md flex flex-col justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-700">
                            <FlaskConical className="w-4 h-4" />
                            <span dir="ltr">{cfg.standardCode}</span>
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200"
                          >
                            Pass ≥ {cfg.requiredLogReduction.toFixed(1)} Log₁₀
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
                        <span className="font-semibold text-slate-700">
                          {cfg.carrierLabel[lang]}
                        </span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-sky-700">
                          <CheckCircle2 className="w-4 h-4" />
                          {isAr ? 'ابدأ الفحص' : 'Launch Test'}
                        </span>
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </main>
      )}

      {/* Scene 1: BSA Soil, ATCC Inoculation, Drying & Disinfectant Challenge */}
      {scene === 'challenge' && (
        <DisinfectantScene1Challenge
          lang={lang}
          protocolId={protocolId}
          soilId={soilId}
          agentId={agentId}
          strainId={strainId}
          state={scene1}
          onChangeState={setScene1}
          onMistakeAlert={handleMistakeAlert}
          onStepFeedback={handleStepFeedback}
          onComplete={handleScene1Complete}
        />
      )}

      {/* Scene 2: Exact Contact Window, Mandatory D/E Neutralization & 36 °C Incubation */}
      {scene === 'neutralize' && (
        <DisinfectantScene2Neutralize
          lang={lang}
          protocolId={protocolId}
          state={scene2}
          onChangeState={setScene2}
          onMistakeAlert={handleMistakeAlert}
          onStepFeedback={handleStepFeedback}
          onComplete={handleScene2Complete}
        />
      )}

      {/* Scene 3: Magnified Recovery Counting, Log10 Reduction & QC Verdict */}
      {scene === 'verdict' && (
        <DisinfectantScene3Verdict
          lang={lang}
          scenario={scenario}
          state={scene3}
          onChangeState={setScene3}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      {/* LabPad Reference Modal */}
      <DisinfectantLabPadModal
        open={labPadOpen}
        lang={lang}
        onClose={() => setLabPadOpen(false)}
      />

      {/* Unified Result Modal + Reality Bridge */}
      <StudioResultModal
        open={resultModalOpen}
        testId="disinfectant-result-modal"
        labId="disinfectant-efficacy-en1276"
        passed={Boolean(evaluation?.passed)}
        title={
          evaluation?.passed
            ? isAr
              ? 'اكتمل فحص كفاءة المطهّر بنجاح!'
              : 'Disinfectant Efficacy QC Complete!'
            : isAr
              ? 'تقرير كفاءة المطهّر يحتاج مراجعة'
              : 'Disinfectant QC Report Needs Review'
        }
        subtitle={
          isAr
            ? `${DISINFECTANT_PROTOCOLS[protocolId].standardCode.replace('<', '').replace('>', '')} • ${DISINFECTANT_AGENTS[agentId].shortCode}`
            : `${DISINFECTANT_PROTOCOLS[protocolId].title.en} • ${DISINFECTANT_AGENTS[agentId].shortCode}`
        }
        accuracyScore={evaluation?.score ?? 0}
        xpBadge={evaluation?.passed ? '+660 XP' : undefined}
        rows={comparisonRows}
        diagnoses={diagnoses}
        compendialReference={DISINFECTANT_COMPENDIAL_REF}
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
        testId="disinfectant-ghost-cue"
      />
    </div>
  );
};

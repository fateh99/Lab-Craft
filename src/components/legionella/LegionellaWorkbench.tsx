import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Droplets,
  Eye,
  HelpCircle,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import envLegionellaFallbackPhoto from '../../assets/images/env_legionella_bcye_real_1797457746023.jpg';
import {
  LEGIONELLA_MATRICES,
  LegionellaEvaluationResult,
  LegionellaMatrixId,
  LegionellaMistakeCode,
  LegionellaScenario,
  LegionellaScenarioId,
  LegionellaScene1State,
  LegionellaScene2State,
  LegionellaScene3State,
  LegionellaSceneId,
  applyLegionellaRealisticConsequences,
  buildLegionellaScenario,
  createInitialLegionellaScene1State,
  createInitialLegionellaScene2State,
  createInitialLegionellaScene3State,
  evaluateLegionellaFinal,
  isSplitConfirmationComplete,
  pickRandomLegionellaScenario,
} from '../../engine/legionellaEngine';
import { useLabDiagnosticsOptional } from '../../context/LabDiagnosticsContext';
import { useLabToastAndDiagnostics } from '../../hooks/useLabToastAndDiagnostics';
import { LabModeToggle } from '../LabModeToggle';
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
import { LegionellaLabPadModal } from './LegionellaLabPadModal';
import { LegionellaScene1Elution } from './LegionellaScene1Elution';
import { LegionellaScene2Pretreat } from './LegionellaScene2Pretreat';
import { LegionellaScene3ConfirmVerdict } from './LegionellaScene3ConfirmVerdict';
import { DomGhostDragCue } from '../common/DomGhostDragCue';
import {
  useGhostGuideTrigger,
  useRegisterCustomGhostCue,
} from '../common/GhostGuideContext';

export interface LegionellaWorkbenchProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onCompleted: (score: number, passed: boolean) => void;
  onRequestTour?: () => void;
}

function parseInitialParams(): {
  matrixId: LegionellaMatrixId;
  scene: 'setup' | LegionellaSceneId;
  scenarioId: LegionellaScenarioId | null;
} {
  if (typeof window === 'undefined') {
    return { matrixId: 'hospital-hot-water', scene: 'setup', scenarioId: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMatrix = params.get('legionellaMatrix');
  const matrixId: LegionellaMatrixId =
    rawMatrix === 'cooling-tower' ? 'cooling-tower' : 'hospital-hot-water';

  const rawScene = params.get('legionellaScene');
  const scene: 'setup' | LegionellaSceneId =
    rawScene === 'elution' || rawScene === 'pretreat' || rawScene === 'verdict'
      ? rawScene
      : 'setup';

  const rawScenario = params.get('legionellaScenario');
  const validScenarios: LegionellaScenarioId[] = [
    'high-risk-confirmed',
    'alert-confirmed',
    'false-positive-contaminant',
  ];
  const scenarioId =
    rawScenario && validScenarios.includes(rawScenario as LegionellaScenarioId)
      ? (rawScenario as LegionellaScenarioId)
      : null;

  return { matrixId, scene, scenarioId };
}

const LEGIONELLA_COMPENDIAL_REF: CompendialReferenceInfo = {
  standardCode: 'ISO 11731:2017',
  standardTitle: {
    ar: 'الكشف والعدّ الكمي لبكتيريا الليجيونيلا في المياه (ISO 11731)',
    en: 'Water Quality — Enumeration of Legionella (ISO 11731:2017)',
  },
  summary: {
    ar: 'يرتكز الفحص على تركيز 100–1000 mL عبر غشاء 0.2 µm وإذابتها في 10 mL محلول Page’s Saline، ثم تثبيط الفلورا المرافقة بالحرارة (50 °C) والحمض (HCl–KCl pH 2.2) والزرع على BCYE و GVPC، والتأكيد الإلزامي باعتماد L-Cysteine.',
    en: 'Concentrates 100–1000 mL via 0.2 µm membrane into 10 mL Page’s Saline, suppresses background flora using 50 °C heat & HCl–KCl pH 2.2 acid shock on BCYE & GVPC, and confirms colonies strictly via L-cysteine dependency.',
  },
  whyWeTest: {
    ar: 'الوقاية من تفشّي داء الفيالقة المميت (Legionnaires’ Disease) عبر رذاذ أبراج التبريد وشبكات المياه الساخنة في المستشفيات والفنادق.',
    en: 'Prevents fatal Legionnaires’ disease outbreaks caused by aerosolized Legionella pneumophila from cooling towers, spas, and hospital potable loops.',
  },
  industries: {
    ar: 'شبكات المياه الساخنة في المستشفيات، أبراج التبريد الصناعية، الفنادق والمنتجعات، ومختبرات الرصد البيئي والمائي.',
    en: 'Hospital potable water systems, industrial cooling towers, hotels/spas, and accredited environmental water laboratories.',
  },
};

export const LegionellaWorkbench: React.FC<LegionellaWorkbenchProps> = ({
  muted,
  onToggleMute,
  onExit,
  onCompleted,
  onRequestTour,
}) => {
  const { lang, setLang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const initial = useMemo(() => parseInitialParams(), []);

  const [matrixId, setMatrixId] = useState<LegionellaMatrixId>(initial.matrixId);
  const [scene, setScene] = useState<'setup' | LegionellaSceneId>(initial.scene);
  const [scenario, setScenario] = useState<LegionellaScenario>(() =>
    initial.scenarioId
      ? buildLegionellaScenario(initial.matrixId, initial.scenarioId)
      : pickRandomLegionellaScenario(initial.matrixId)
  );

  const [scene1, setScene1] = useState<LegionellaScene1State>(() =>
    createInitialLegionellaScene1State(initial.matrixId)
  );
  const [scene2, setScene2] = useState<LegionellaScene2State>(() =>
    createInitialLegionellaScene2State()
  );
  const [scene3, setScene3] = useState<LegionellaScene3State>(() =>
    createInitialLegionellaScene3State()
  );

  const [labPadOpen, setLabPadOpen] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [evaluation, setEvaluation] = useState<LegionellaEvaluationResult | null>(null);
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const [realityPhotoSrc, setRealityPhotoSrc] = useState<string>(
    '/images/env/legionella-bcye.webp'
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

  useEffect(() => {
    if (!muted) {
      if (scene === 'setup') {
        narrateCue('legionella_intro', lang);
      } else if (scene === 'elution') {
        narrateCue('legionella_scene1_elution', lang);
      } else if (scene === 'pretreat') {
        narrateCue('legionella_scene2_pretreat', lang);
      } else if (scene === 'verdict') {
        narrateCue('legionella_scene3_verdict', lang);
      }
    }
    return () => {
      stopNarration();
    };
  }, [scene, lang, muted]);

  const handleStartMatrix = (chosenMatrix: LegionellaMatrixId) => {
    labAudio.playClick();
    diagnostics?.resetDiagnostics();
    setMatrixId(chosenMatrix);
    setScenario(pickRandomLegionellaScenario(chosenMatrix));
    setScene1(createInitialLegionellaScene1State(chosenMatrix));
    setScene2(createInitialLegionellaScene2State());
    setScene3(createInitialLegionellaScene3State());
    setEvaluation(null);
    setResultModalOpen(false);
    setScene('elution');
  };

  const handleRestart = () => {
    stopNarration();
    diagnostics?.resetDiagnostics();
    setScenario(pickRandomLegionellaScenario(matrixId));
    setScene1(createInitialLegionellaScene1State(matrixId));
    setScene2(createInitialLegionellaScene2State());
    setScene3(createInitialLegionellaScene3State());
    setEvaluation(null);
    setResultModalOpen(false);
    setScene('setup');
  };

  const handleMistakeAlert = useCallback(
    (code: LegionellaMistakeCode) => {
      const messages: Record<
        LegionellaMistakeCode,
        { ar: string; en: string; cue?: VoiceCueId }
      > = {
        'unsealed-filtration-funnel': {
          ar: 'ثبّت غشاء 0.2 µm وأقفل القمع الزجاجي أولاً قبل صب العينة!',
          en: 'Seat the 0.2 µm membrane and lock the glass funnel before pouring water!',
        },
        'vacuum-before-sample': {
          ar: 'صبّ عينة الماء كاملة داخل القمع أولاً قبل تشغيل مضخة التفريغ!',
          en: 'Pour the water sample into the funnel before activating the vacuum valve!',
        },
        'unlocked-funnel-under-vacuum': {
          ar: 'أتمم شفط العينة إلى 100% أولاً قبل فك قمع الترشيح!',
          en: 'Complete 100% vacuum filtration before unlocking the glass funnel!',
        },
        'funnel-still-locked': {
          ar: 'ارفع القمع الزجاجي عن الحامل أولاً لتتمكن من التقاط الغشاء بالملقط!',
          en: 'Remove the glass funnel first before picking up the 0.2 µm membrane!',
        },
        'no-sterile-tip': {
          ar: 'ركّب طرفاً معقماً جديداً من صندوق الأطراف أولاً!',
          en: 'Mount a sterile pipette tip from the tip box first!',
        },
        'reused-contaminated-tip': {
          ar: 'خطأ عقامة: اطرد الطرف المستعمل في السلة وركّب طرفاً معقماً جديداً عند تبديل الأنبوب أو المحلول!',
          en: 'Aseptic error: Eject the used tip and mount a fresh sterile tip when switching tubes or reagents!',
        },
        'overheated-water-bath': {
          ar: 'تحذير ISO 11731: درجة حرارة أعلى من 50–52 °C تقتل الليجيونيلا نفسها وتعطي نتيجة سلبية كاذبة!',
          en: 'ISO 11731 Warning: Temperatures above 50–52 °C kill Legionella itself and cause false negatives!',
          cue: 'legionella_err_overheat',
        },
        'acid-too-short': {
          ar: 'انتظر بلوغ زمن الصدمة الحمضية (4.5–5.5 min) قبل الزرع على GVPC حتى تتثبط الفلورا المرافقة!',
          en: 'Wait until the HCl–KCl acid shock reaches 4.5–5.5 min before plating on GVPC!',
        },
        'acid-overexposed': {
          ar: 'تجاوزت 5 دقائق (> 7 min) في المحلول الحمضي — يبدأ الحامض بتدمير الليجيونيلا نفسها!',
          en: 'Exceeded 5:00 min acid contact (> 7 min) — prolonged acidity kills Legionella too!',
          cue: 'legionella_err_acid',
        },
        'plated-before-pretreatment': {
          ar: 'أكمل توزيع العينة والمعالجة الحرارية/الحمضية أولاً قبل الزرع على الوسط!',
          en: 'Complete aliquoting and heat/acid pretreatment before plating onto charcoal agar!',
        },
        'incubated-unspread-plate': {
          ar: 'افرد قطرة 0.1 mL بناشر L المعقّم حتى 100% قبل وضع الطبق في الحاضنة الرطبة!',
          en: 'Spread the 0.1 mL droplet across the agar with the sterile L-spreader before incubating!',
        },
        'skipped-bcye-cys-confirm': {
          ar: 'أكمل تخطيط الطبق المقسوم BCYE (+Cys / −Cys) بالعروة أولاً!',
          en: 'Complete streaking the BCYE (+Cys / −Cys) split plate with the loop first!',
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
    setScene('pretreat');
  }, []);

  const handleScene2Complete = useCallback(() => {
    const combinedMistakes = Array.from(new Set([...scene1.mistakes, ...scene2.mistakes]));
    if (isRealistic && combinedMistakes.length > 0) {
      setScenario((prev) => applyLegionellaRealisticConsequences(prev, combinedMistakes));
    }
    setScene('verdict');
  }, [isRealistic, scene1.mistakes, scene2.mistakes]);

  const handleSubmitVerdict = () => {
    if (isRealistic && !isSplitConfirmationComplete(scene3)) {
      diagnostics?.logMistakeByCode('skipped-bcye-cys-confirm');
    }
    diagnostics?.markStepDone('cys-split-and-cful');
    const res = evaluateLegionellaFinal({
      scenario,
      scene1Mistakes: scene1.mistakes,
      scene2Mistakes: scene2.mistakes,
      scene3,
    });
    setEvaluation(res);
    setScene3((prev) => ({ ...prev, submitted: true }));
    setResultModalOpen(true);
    if (res.passed) {
      labAudio.playSuccessFanfare();
      if (!muted) narrateCue('legionella_complete_pass', lang);
    } else {
      labAudio.playFailureTone();
      if (!muted) narrateCue('legionella_complete_fail', lang);
    }
    onCompleted(res.score, res.passed);
  };

  const matrix = LEGIONELLA_MATRICES[matrixId];

  const comparisonRows: StudioComparisonRow[] = useMemo(() => {
    const chosenCfu = scenario.cfuOptions.find((o) => o.id === scene3.selectedCfuOptionId);
    const correctCfu = scenario.cfuOptions.find((o) => o.isCorrect);
    const verdictLabel = (v: string | null) => {
      if (v === 'high-risk-disinfect') return isAr ? 'خطر مرتفع — تطهير صدمي' : 'High Risk — Disinfect';
      if (v === 'alert-monitor') return isAr ? 'تنبيه — مراجعة وإعادة فحص' : 'Alert — Monitor';
      if (v === 'negative-not-legionella') return isAr ? 'سلبي — ملوث غير ليجيونيلا' : 'Negative — Not Legionella';
      return '—';
    };

    return [
      {
        id: 'row-cys',
        parameter: isAr ? 'تأكيد L-Cysteine (BCYE+Cys vs −Cys)' : 'L-Cysteine Confirmation',
        target:
          scenario.expectedCysteineVerdict === 'cysteine-dependent'
            ? isAr
              ? 'ينمو على +Cys فقط (مؤكد)'
              : 'Grows +Cys ONLY'
            : isAr
              ? 'ينمو على النصفين (سلبي)'
              : 'Grows Both (Not Legionella)',
        yours:
          scene3.selectedCysteineVerdict === 'cysteine-dependent'
            ? isAr
              ? 'ينمو على +Cys فقط'
              : 'Grows +Cys ONLY'
            : scene3.selectedCysteineVerdict === 'cysteine-independent'
              ? isAr
                ? 'ينمو على النصفين'
                : 'Grows Both'
              : '—',
        inSpec: Boolean(evaluation?.cysteineCorrect),
        monoValues: false,
      },
      {
        id: 'row-cfu',
        parameter: isAr ? 'التركيز المؤكد (CFU/L)' : 'Confirmed Concentration (CFU/L)',
        target: correctCfu ? correctCfu.label[lang] : `${scenario.calculatedCfuPerLiter} CFU/L`,
        yours: chosenCfu ? chosenCfu.label[lang] : '—',
        inSpec: Boolean(evaluation?.cfuCorrect),
        monoValues: false,
      },
      {
        id: 'row-verdict',
        parameter: isAr ? 'قرار الصحة العامة (ISO 11731)' : 'Public Health Action Verdict',
        target: verdictLabel(scenario.expectedVerdict),
        yours: verdictLabel(scene3.selectedActionVerdict),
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
          scenario.expectedVerdict === 'negative-not-legionella'
            ? 'success'
            : scenario.expectedVerdict === 'alert-monitor'
              ? 'warning'
              : 'error',
        title: isAr ? 'ملخص النتيجة المخبرية (ISO 11731)' : 'ISO 11731 Microbiological Summary',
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
          title: isAr ? 'إتقان 100% لبروتوكول ISO 11731' : 'Flawless ISO 11731 Execution',
          body: isAr
            ? 'أتقنت الترشيح الغشائي 0.2 µm، إذابة Page’s Saline، المعالجة الانتقائية بالحرارة 50 °C والحمض pH 2.2، تأكيد L-Cysteine وحساب CFU/L بدقة.'
            : 'Mastered 0.2 µm membrane filtration, Page’s Saline elution, 50 °C heat & pH 2.2 acid selectivity, L-cysteine confirmation, and CFU/L quantification.',
        });
      }
    }
    return items;
  }, [scenario, evaluation, isAr, lang]);

  const realityBridgeSlot = (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
      <div className="aspect-video w-full bg-slate-900 overflow-hidden relative">
        <img
          src={realityPhotoSrc}
          onError={() => {
            if (realityPhotoSrc !== envLegionellaFallbackPhoto) {
              setRealityPhotoSrc(envLegionellaFallbackPhoto);
            }
          }}
          alt={
            isAr
              ? 'مقارنة طبق BCYE الفحمي الأسود (+ L-Cysteine) مقابل الوسط الخالي من السيستئين'
              : 'Real jet-black BCYE (+ L-cysteine) charcoal agar with ground-glass Legionella colonies versus BCYE-Cys control half'
          }
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-2 inset-x-2 bg-slate-950/80 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
          {isAr
            ? 'جسر الواقع المخبري: طبق مقسوم BCYE (+Cys) بمستعمرات الزجاج المصنفر مقابل BCYE (−Cys) الفارغ تماماً'
            : 'Lab Reality Bridge: Jet-Black Split BCYE (+Cys) Ground-Glass Colonies vs. Clean BCYE (−Cys)'}
        </div>
      </div>
      <div className="p-3.5 space-y-2 text-xs text-slate-700 leading-relaxed">
        <p className="font-semibold text-slate-900">
          {isAr
            ? 'لماذا نزرع نفس العينة على BCYE غير معالَج، وGVPC بالمعالجة الحرارية (50 °C) والحمضية (pH 2.2) معاً؟'
            : 'Why does ISO 11731 run Untreated BCYE, Heat 50 °C GVPC, and Acid pH 2.2 GVPC in parallel?'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-slate-900">50 °C / pH 2.2</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'تقضي على الزوائف والفلورا سريعة النمو التي تطغى على طبق BCYE غير المعالج خلال 48 ساعة.'
                : 'Suppresses fast-growing Pseudomonas spreaders that otherwise overgrow un-pretreated BCYE plates.'}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-emerald-800">Charcoal + ACES</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'يمتص الفحم الأسود الجذور الحرة ويوفّر السيستئين والحديد لنمو الليجيونيلا بمظهر زجاجي مصنفر.'
                : 'Activated charcoal scavenges toxic peroxides while ferric pyrophosphate & L-cysteine support cut-glass colonies.'}
            </div>
          </div>
          <div className="rounded-lg bg-white border border-slate-200 p-2">
            <div className="font-extrabold text-rose-800">Matrix B vs C</div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {isAr
                ? 'مستشفيات (< 100 / ≥ 1,000 CFU/L) أشد صرامة من أبراج التبريد (< 1,000 / ≥ 10,000 CFU/L).'
                : 'Hospital loops (< 100 / ≥ 1,000 CFU/L) apply stricter risk bands than cooling towers (≥ 10,000 CFU/L).'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const activeStepNum =
    scene === 'elution' ? 1 : scene === 'pretreat' ? 2 : scene === 'verdict' ? 3 : 0;

  const ghostCue = useMemo<{
    stepKey: string;
    fromSelector: string;
    toSelector?: string;
    actionType: 'drag' | 'tap';
    label: string;
  } | null>(() => {
    if (scene === 'setup' || resultModalOpen || labPadOpen) return null;

    if (scene === 'elution') {
      if (!scene1.membraneMounted) {
        return {
          stepKey: 'leg-membrane',
          fromSelector: '[data-cue="leg-s1-membrane"]',
          toSelector: '[data-cue="leg-s1-manifold"]',
          actionType: 'drag',
          label: isAr ? 'ركّب الغشاء' : 'Mount filter',
        };
      }
      if (!scene1.funnelLocked) {
        return {
          stepKey: 'leg-funnel',
          fromSelector: '[data-cue="leg-s1-funnel"]',
          toSelector: '[data-cue="leg-s1-manifold"]',
          actionType: 'drag',
          label: isAr ? 'أغلق القمع' : 'Lock funnel',
        };
      }
      if (scene1.waterPouredPct < 100) {
        return {
          stepKey: 'leg-pour',
          fromSelector: '[data-cue="leg-s1-bottle"]',
          toSelector: '[data-cue="leg-s1-manifold"]',
          actionType: 'drag',
          label: isAr ? 'اسكب العينة' : 'Pour sample',
        };
      }
      if (scene1.vacuumFilteredPct < 100) {
        return {
          stepKey: 'leg-vacuum',
          fromSelector: '[data-cue="leg-s1-vacuum"]',
          actionType: 'tap',
          label: isAr ? 'اضغط للتفريغ' : 'Hold vacuum',
        };
      }
      if (!scene1.funnelRemoved || !scene1.membraneInEluate) {
        return {
          stepKey: 'leg-eluate-transfer',
          fromSelector: '[data-cue="leg-s1-manifold"]',
          toSelector: '[data-cue="leg-s1-eluate"]',
          actionType: 'drag',
          label: isAr ? 'انقل للأنبوب' : 'To eluate',
        };
      }
      if (scene1.eluateShakenPct < 100) {
        return {
          stepKey: 'leg-shake',
          fromSelector: '[data-cue="leg-s1-eluate"]',
          actionType: 'tap',
          label: isAr ? 'رجّ للإذابة' : 'Shake tube',
        };
      }
      return null;
    }

    if (scene === 'pretreat') {
      if (scene2.mountedTipId === null) {
        return {
          stepKey: 'leg-tip',
          fromSelector: '[data-cue="leg-s2-tip-box"]',
          actionType: 'tap',
          label: isAr ? 'ركّب طرفاً' : 'Attach tip',
        };
      }
      if (!scene2.untreatedAliquoted) {
        return {
          stepKey: 'leg-aliquot-eluate',
          fromSelector: '[data-cue="leg-s2-pipette"]',
          toSelector: '[data-cue="leg-s2-eluate"]',
          actionType: 'drag',
          label: isAr ? 'اسحب المستخلص' : 'Aspirate',
        };
      }
      if (!scene2.heatTubeInBath && scene2.heatAliquoted) {
        return {
          stepKey: 'leg-heat-bath',
          fromSelector: '[data-cue="leg-s2-heat"]',
          toSelector: '[data-cue="leg-s2-bath"]',
          actionType: 'drag',
          label: isAr ? 'ضع في 50°C' : 'To 50°C bath',
        };
      }
      if (!scene2.acidBufferAdded && scene2.acidAliquoted) {
        return {
          stepKey: 'leg-acid-buffer',
          fromSelector: '[data-cue="leg-s2-pipette"]',
          toSelector: '[data-cue="leg-s2-acid-bottle"]',
          actionType: 'drag',
          label: isAr ? 'أضف HCl–KCl' : 'Add acid',
        };
      }
      if (
        (scene2.platedBcyeDrop && scene2.spreadBcyePct < 100) ||
        (scene2.platedGvpcHeatDrop && scene2.spreadGvpcHeatPct < 100) ||
        (scene2.platedGvpcAcidDrop && scene2.spreadGvpcAcidPct < 100)
      ) {
        return {
          stepKey: 'leg-spread',
          fromSelector: '[data-cue="leg-s2-spreader"]',
          toSelector: '[data-cue="leg-s2-incubator"]',
          actionType: 'drag',
          label: isAr ? 'افرد بالناشر' : 'Spread drop',
        };
      }
      return null;
    }

    if (!scene3.pickedColonyWithLoop || scene3.streakedPlusCysPct < 100 || scene3.streakedMinusCysPct < 100) {
      return {
        stepKey: 'leg-split-streak',
        fromSelector: '[data-cue="leg-s3-loop"]',
        toSelector: '[data-cue="leg-s3-split-plate"]',
        actionType: 'drag',
        label: isAr ? 'خطّط النصفين' : 'Streak halves',
      };
    }
    if (!scene3.latexAgglutinationTested) {
      return {
        stepKey: 'leg-latex',
        fromSelector: '[data-cue="leg-s3-latex-dropper"]',
        toSelector: '[data-cue="leg-s3-latex-card"]',
        actionType: 'drag',
        label: isAr ? 'اسحب القطّارة' : 'Drop SG1',
      };
    }
    return {
      stepKey: 'leg-submit',
      fromSelector: '[data-cue="leg-s3-submit"]',
      actionType: 'tap',
      label: isAr ? 'اعتمد التقرير' : 'Submit report',
    };
  }, [isAr, labPadOpen, resultModalOpen, scene, scene1, scene2, scene3]);

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="h-[100dvh] w-full flex flex-col bg-slate-50 text-slate-900 overflow-hidden"
    >
      {/* Header */}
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
                ? 'الكشف والعدّ الكمي لبكتيريا الليجيونيلا (ISO 11731)'
                : 'Legionella Detection & Enumeration (ISO 11731)'}
            </h1>
            <p dir="ltr" className="text-[10px] sm:text-[11px] font-mono text-slate-500 truncate">
              {matrix.code} • BCYE / GVPC • 0.2 µm
            </p>
          </div>
        </div>

        {scene !== 'setup' && (
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold">
            {(
              [
                { n: 1, ar: '1. الترشيح والإذابة', en: '1. Filter & Elute' },
                { n: 2, ar: '2. الحرارة والحمض وGVPC', en: '2. Heat/Acid & GVPC' },
                { n: 3, ar: '3. تأكيد السيستئين والقرار', en: '3. Cysteine & Verdict' },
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

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:block">
            <LabModeToggle compact testIdPrefix="legionella-header-mode-toggle" />
          </div>

          {!isRealistic && scene !== 'setup' && (
            <button
              type="button"
              data-testid="legionella-show-me-btn"
              onClick={() => {
                labAudio.playClick();
                triggerShowMe();
              }}
              className="h-8 px-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? '؟ أرني' : '? Show Me'}</span>
            </button>
          )}

          <button
            type="button"
            data-tour="legionella-labpad-trigger"
            data-spotlight="legionella-labpad-trigger"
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
            data-testid="legionella-lang-toggle"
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

      {/* Non-intrusive SOP Toast */}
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
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6">
          <div className="max-w-4xl mx-auto space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-xs font-extrabold">
                <Droplets className="w-3.5 h-3.5" />
                <span dir="ltr">ISO 11731:2017 • BCYE / GVPC • 0.2 µm Filtration</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                {isAr
                  ? 'مختبر رصد وعَدّ بكتيريا الليجيونيلا في المياه والبيئة'
                  : 'Environmental & Hospital Water Legionella QC Lab'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isAr ? (
                  <>
                    اختر مصفوفة المياه (<span dir="ltr">Matrix B</span> أو <span dir="ltr">Matrix C</span>) لبدء الترشيح الغشائي عبر <span dir="ltr">0.2 µm</span>، الإذابة في <span dir="ltr">10 mL Page&apos;s Saline</span>، المعالجة الحرارية (<span dir="ltr">50 °C</span>) والحمضية (<span dir="ltr">pH 2.2</span>)، والتأكيد الإلزامي باعتماد <span dir="ltr">L-Cysteine</span>.
                  </>
                ) : (
                  'Select your water matrix (Matrix B or Matrix C) to execute 0.2 µm membrane concentration, 10 mL Page’s Saline elution, parallel 50 °C heat & pH 2.2 acid pretreatments on BCYE/GVPC, and L-cysteine split confirmation.'
                )}
              </p>
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">
                  {isAr ? 'اختر وضع التشغيل:' : 'Select Execution Mode:'}
                </span>
                <LabModeToggle testIdPrefix="legionella-setup-mode-toggle" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['hospital-hot-water', 'cooling-tower'] as const).map((mId) => {
                const m = LEGIONELLA_MATRICES[mId];
                const isCooling = mId === 'cooling-tower';
                return (
                  <div
                    key={mId}
                    className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4 hover:border-sky-300 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="ltr"
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                            isCooling
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : 'bg-sky-50 text-sky-900 border-sky-200'
                          }`}
                        >
                          {m.code}
                        </span>
                        <span dir="ltr" className="text-xs font-mono font-bold text-slate-500">
                          {m.volumeFilteredMl} mL → 10 mL
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {m.name[lang]}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {m.rationale[lang]}
                      </p>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-700 font-bold flex items-center gap-2">
                        <ShieldAlert className={`w-4 h-4 shrink-0 ${isCooling ? 'text-amber-600' : 'text-sky-600'}`} />
                        <span>{m.sampleSource[lang]}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartMatrix(mId)}
                      className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {isAr ? `بدء الفحص — ${m.name.ar}` : `Start Assay — ${m.name.en}`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Scene 1 */}
      {scene === 'elution' && (
        <LegionellaScene1Elution
          lang={lang}
          state={scene1}
          onChangeState={setScene1}
          onMistakeAlert={handleMistakeAlert}
          onStepFeedback={handleStepFeedback}
          onComplete={handleScene1Complete}
        />
      )}

      {/* Scene 2 */}
      {scene === 'pretreat' && (
        <LegionellaScene2Pretreat
          lang={lang}
          state={scene2}
          onChangeState={setScene2}
          onMistakeAlert={handleMistakeAlert}
          onStepFeedback={handleStepFeedback}
          onComplete={handleScene2Complete}
        />
      )}

      {/* Scene 3 */}
      {scene === 'verdict' && (
        <LegionellaScene3ConfirmVerdict
          lang={lang}
          scenario={scenario}
          state={scene3}
          onChangeState={setScene3}
          onStepFeedback={handleStepFeedback}
          onSubmitVerdict={handleSubmitVerdict}
        />
      )}

      <LegionellaLabPadModal
        open={labPadOpen}
        lang={lang}
        onClose={() => setLabPadOpen(false)}
      />

      {evaluation && (
        <StudioResultModal
          open={resultModalOpen}
          testId="legionella-result-modal"
          labId="legionella-iso11731"
          passed={evaluation.passed}
          accuracyScore={evaluation.score}
          xpBadge={evaluation.passed ? '+680 XP' : undefined}
          title={
            evaluation.passed
              ? isAr
                ? 'تقرير ISO 11731 معتمد بنجاح!'
                : 'ISO 11731 Legionella Report Certified!'
              : isAr
                ? 'راجع شروط ISO 11731 وإجراءات التأكيد'
                : 'Review ISO 11731 Controls & Calculations'
          }
          subtitle={
            isAr
              ? `${matrix.name.ar} — ${scenario.calculatedCfuPerLiter.toLocaleString()} CFU/L`
              : `${matrix.name.en} — ${scenario.calculatedCfuPerLiter.toLocaleString()} CFU/L`
          }
          rows={comparisonRows}
          diagnoses={diagnoses}
          compendialReference={LEGIONELLA_COMPENDIAL_REF}
          extraBodySlot={realityBridgeSlot}
          onClose={() => setResultModalOpen(false)}
          onRetry={handleRestart}
          onBack={() => {
            stopNarration();
            onExit();
          }}
        />
      )}

      {/* Training-Only Universal Ghost-Hand Guidance Overlay */}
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
        testId="legionella-ghost-cue"
      />
    </div>
  );
};

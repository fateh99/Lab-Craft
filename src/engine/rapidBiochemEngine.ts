import type { LocalizedText } from '../types/lab';
import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

export type BiochemIsolateId = 's-aureus' | 's-pyogenes' | 'p-aeruginosa';

export type BiochemOutcome = 'positive' | 'negative';

export type BiochemTestTab = 'catalase' | 'oxidase' | 'coagulase' | 'identify';

export type CatalaseToolId = 'wooden-stick' | 'h2o2-dropper' | null;
export type OxidaseToolId = 'plastic-loop' | 'metal-loop' | null;
export type CoagulaseToolId = 'plasma-dropper' | 'wooden-stick' | null;

export interface BiochemIsolateProfile {
  id: BiochemIsolateId;
  scientificName: string;
  arabicName: string;
  gramHint: LocalizedText;
  colonyDesc: LocalizedText;
  colonyFill: string;
  colonyStroke: string;
  colonyHighlight: string;
  catalase: BiochemOutcome;
  oxidase: BiochemOutcome;
  coagulase: BiochemOutcome;
  clinicalSignificance: LocalizedText;
}

export const UNKNOWN_ISOLATES: Readonly<
  Record<BiochemIsolateId, BiochemIsolateProfile>
> = {
  's-aureus': {
    id: 's-aureus',
    scientificName: 'Staphylococcus aureus',
    arabicName: 'المكورات العنقودية الذهبية',
    gramHint: {
      ar: 'مكورات موجبة لغرام في تجمعات عنقودية',
      en: 'Gram-positive cocci in grape-like clusters',
    },
    colonyDesc: {
      ar: 'مستعمرات دائرية ملساء كريمية مائلة للذهبي',
      en: 'Smooth, round, creamy golden-yellow colonies',
    },
    colonyFill: '#F4C95D',
    colonyStroke: '#C8962E',
    colonyHighlight: '#FFF3C4',
    catalase: 'positive',
    oxidase: 'negative',
    coagulase: 'positive',
    clinicalSignificance: {
      ar: 'كائن مؤشّر رئيسي في USP <62> والمخابر السريرية والغذائية (إيجابي الكاتالاز والكوأغيولاز، سلبي الأوكسيداز).',
      en: 'Key specified pathogen in USP <62>, clinical diagnostics, and food safety (Cat +, Oxi −, Coag +).',
    },
  },
  's-pyogenes': {
    id: 's-pyogenes',
    scientificName: 'Streptococcus pyogenes',
    arabicName: 'المكورات العقدية المقيّحة',
    gramHint: {
      ar: 'مكورات موجبة لغرام في سلاسل',
      en: 'Gram-positive cocci arranged in chains',
    },
    colonyDesc: {
      ar: 'مستعمرات دقيقة شفافة مائلة للرمادي المبيض',
      en: 'Pinpoint translucent grayish-white colonies',
    },
    colonyFill: '#E2E8F0',
    colonyStroke: '#94A3B8',
    colonyHighlight: '#FFFFFF',
    catalase: 'negative',
    oxidase: 'negative',
    coagulase: 'negative',
    clinicalSignificance: {
      ar: 'تتميّز بكونها سلبية الكاتالاز والأوكسيداز والكوأغيولاز، مما يفرّقها فوراً عن المكورات العنقودية.',
      en: 'Triple-negative rapid profile (Cat −, Oxi −, Coag −), immediately separating Streptococci from Staphylococci.',
    },
  },
  'p-aeruginosa': {
    id: 'p-aeruginosa',
    scientificName: 'Pseudomonas aeruginosa',
    arabicName: 'الزائفة الزنجارية',
    gramHint: {
      ar: 'عصيات سالبة لغرام متحركة',
      en: 'Motile Gram-negative aerobic rods',
    },
    colonyDesc: {
      ar: 'مستعمرات مسطّحة لامعة بلمحة خضراء مزرقّة خفيفة',
      en: 'Flat glossy colonies with a faint blue-green sheen',
    },
    colonyFill: '#99D5B6',
    colonyStroke: '#4A9C78',
    colonyHighlight: '#D8F5E6',
    catalase: 'positive',
    oxidase: 'positive',
    coagulase: 'negative',
    clinicalSignificance: {
      ar: 'عصية هوائية رئيسية في USP <62> ومياه الحقن (إيجابية الكاتالاز والأوكسيداز، سلبية الكوأغيولاز).',
      en: 'Critical USP <62> and pharmaceutical water organism (Cat +, Oxi +, Coag −) driven by cytochrome c oxidase.',
    },
  },
};

export const BIOCHEM_ISOLATE_LIST: readonly BiochemIsolateProfile[] = [
  UNKNOWN_ISOLATES['s-aureus'],
  UNKNOWN_ISOLATES['s-pyogenes'],
  UNKNOWN_ISOLATES['p-aeruginosa'],
];

export const OXIDASE_TIMER_DURATION_SEC = 10;
export const COAGULASE_ROCK_TARGET_SEC = 10;

export const RAPID_BIOCHEM_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'CLSI M35-A2 / USP <1113>',
  standardTitle: {
    ar: 'التعريف المختصر للبكتيريا وتوصيف الكائنات الدقيقة (CLSI M35-A2 & USP <1113>)',
    en: 'CLSI M35-A2 — Abbreviated Identification of Bacteria & USP <1113>',
  },
  summary: {
    ar: 'يعتمد معيار CLSI M35-A2 ودستور الأدوية الأمريكي USP <1113> على الفحوصات الأنزيمية السريعة (الكاتالاز 3% H₂O₂، الأوكسيداز TMPD، والكوأغيولاز ببلازما الأرانب) للتمييز المظهري السريع بين الأجناس البكتيرية الرئيسية.',
    en: 'CLSI M35-A2 and USP <1113> establish rapid phenotypic enzyme assays (3% H₂O₂ Catalase, TMPD Oxidase, and Rabbit Plasma Slide Coagulase) for reliable preliminary identification of major bacterial genera.',
  },
  whyWeTest: {
    ar: 'التفريق السريع خلال دقائق بين الأجناس البكتيرية الرئيسية (المكورات العنقودية، العقديات، والزوائف) لتوجيه التشخيص الطبي أو استقصاء التلوث الميكروبي في المصانع.',
    en: 'Rapidly differentiate major bacterial genera (Staphylococci, Streptococci, and Pseudomonads) within minutes to guide clinical diagnosis or investigate microbial contamination in manufacturing facilities.',
  },
  industries: {
    ar: 'المخابر الطبية والسريرية، مخابر ضبط الجودة الدوائي (USP <62>)، ومخابر سلامة الأغذية.',
    en: 'Clinical and medical laboratories, pharmaceutical quality control microbiology (USP <62>), and food safety laboratories.',
  },
};

export interface RapidBiochemState {
  isolateId: BiochemIsolateId;
  activeTab: BiochemTestTab;

  // Test 1 — Catalase (3% H2O2)
  catalaseTool: CatalaseToolId;
  catalaseColonyPicked: boolean;
  catalaseColonyOnSlide: boolean;
  catalaseH2O2Drops: number; // 0..2
  recordedCatalase: BiochemOutcome | null;

  // Test 2 — Oxidase (TMPD Filter Strip)
  oxidaseTool: OxidaseToolId;
  oxidaseColonyPicked: boolean;
  oxidasePickedWithMetal: boolean;
  oxidaseSmeared: boolean;
  oxidaseSmearedWithMetal: boolean;
  /** Persistent SOP flag: true if user ever applied a metal nichrome loop on the oxidase strip */
  usedMetalLoopOnOxidase: boolean;
  /** True when metal nichrome loop caused an iron-catalyzed false-positive indigo stain on the active strip */
  oxidaseFalsePositiveActive: boolean;
  oxidaseTimerRunning: boolean;
  oxidaseTimerSec: number; // 0..10
  recordedOxidase: BiochemOutcome | null;

  // Test 3 — Slide Coagulase (Rabbit Plasma)
  coagulaseTool: CoagulaseToolId;
  coagulasePlasmaDispensed: boolean;
  coagulaseColonyPicked: boolean;
  coagulaseEmulsified: boolean;
  coagulaseRockSec: number; // 0..10
  coagulaseRockCount: number;
  recordedCoagulase: BiochemOutcome | null;

  // Final Identification
  selectedIsolateId: BiochemIsolateId | null;
  submitted: boolean;
}

export function pickRandomIsolate(
  rng: () => number = Math.random
): BiochemIsolateId {
  const ids: readonly BiochemIsolateId[] = [
    's-aureus',
    's-pyogenes',
    'p-aeruginosa',
  ];
  const raw = Math.floor(Math.max(0, Math.min(0.999999, rng())) * ids.length);
  return ids[raw] ?? 's-aureus';
}

export function createInitialBiochemState(
  isolateId?: BiochemIsolateId,
  rng: () => number = Math.random
): RapidBiochemState {
  return {
    isolateId: isolateId ?? pickRandomIsolate(rng),
    activeTab: 'catalase',

    catalaseTool: null,
    catalaseColonyPicked: false,
    catalaseColonyOnSlide: false,
    catalaseH2O2Drops: 0,
    recordedCatalase: null,

    oxidaseTool: null,
    oxidaseColonyPicked: false,
    oxidasePickedWithMetal: false,
    oxidaseSmeared: false,
    oxidaseSmearedWithMetal: false,
    usedMetalLoopOnOxidase: false,
    oxidaseFalsePositiveActive: false,
    oxidaseTimerRunning: false,
    oxidaseTimerSec: 0,
    recordedOxidase: null,

    coagulaseTool: null,
    coagulasePlasmaDispensed: false,
    coagulaseColonyPicked: false,
    coagulaseEmulsified: false,
    coagulaseRockSec: 0,
    coagulaseRockCount: 0,
    recordedCoagulase: null,

    selectedIsolateId: null,
    submitted: false,
  };
}

// ==================== TEST 1: CATALASE PURE TRANSITIONS ====================

export function selectCatalaseTool(
  state: RapidBiochemState,
  tool: CatalaseToolId
): RapidBiochemState {
  if (state.catalaseTool === tool) return state;
  return {
    ...state,
    catalaseTool: tool,
    catalaseColonyPicked:
      tool === 'wooden-stick' ? state.catalaseColonyPicked : false,
  };
}

export function pickCatalaseColony(state: RapidBiochemState): RapidBiochemState {
  if (state.catalaseTool !== 'wooden-stick') return state;
  return {
    ...state,
    catalaseColonyPicked: true,
  };
}

export function transferCatalaseColonyToSlide(
  state: RapidBiochemState
): RapidBiochemState {
  if (!state.catalaseColonyPicked) return state;
  return {
    ...state,
    catalaseColonyOnSlide: true,
    catalaseColonyPicked: false,
  };
}

export function dispenseCatalaseH2O2Drop(
  state: RapidBiochemState
): RapidBiochemState {
  if (!state.catalaseColonyOnSlide) return state;
  if (state.catalaseH2O2Drops >= 2) return state;
  return {
    ...state,
    catalaseTool: 'h2o2-dropper',
    catalaseH2O2Drops: Math.min(2, state.catalaseH2O2Drops + 1),
  };
}

export function isCatalaseBubbling(state: RapidBiochemState): boolean {
  const profile = UNKNOWN_ISOLATES[state.isolateId];
  return (
    state.catalaseColonyOnSlide &&
    state.catalaseH2O2Drops > 0 &&
    profile.catalase === 'positive'
  );
}

export function recordCatalaseResult(
  state: RapidBiochemState,
  result: BiochemOutcome
): RapidBiochemState {
  if (state.catalaseH2O2Drops === 0) return state;
  return {
    ...state,
    recordedCatalase: result,
  };
}

// ==================== TEST 2: OXIDASE PURE TRANSITIONS ====================

export function selectOxidaseTool(
  state: RapidBiochemState,
  tool: OxidaseToolId
): RapidBiochemState {
  if (state.oxidaseTool === tool) return state;
  return {
    ...state,
    oxidaseTool: tool,
    oxidaseColonyPicked: false,
    oxidasePickedWithMetal: false,
  };
}

export function pickOxidaseColony(state: RapidBiochemState): RapidBiochemState {
  if (!state.oxidaseTool) return state;
  return {
    ...state,
    oxidaseColonyPicked: true,
    oxidasePickedWithMetal: state.oxidaseTool === 'metal-loop',
  };
}

export function smearOxidaseStrip(state: RapidBiochemState): RapidBiochemState {
  if (!state.oxidaseColonyPicked) return state;
  const usedMetal = state.oxidasePickedWithMetal || state.oxidaseTool === 'metal-loop';
  return {
    ...state,
    oxidaseColonyPicked: false,
    oxidaseSmeared: true,
    oxidaseSmearedWithMetal: usedMetal,
    usedMetalLoopOnOxidase: state.usedMetalLoopOnOxidase || usedMetal,
    oxidaseFalsePositiveActive: usedMetal,
    oxidaseTimerRunning: false,
    oxidaseTimerSec: 0,
  };
}

export function startOxidaseTimer(state: RapidBiochemState): RapidBiochemState {
  if (!state.oxidaseSmeared) return state;
  if (state.oxidaseTimerSec >= OXIDASE_TIMER_DURATION_SEC) return state;
  return {
    ...state,
    oxidaseTimerRunning: true,
  };
}

export function stepOxidaseTimer(
  state: RapidBiochemState,
  deltaSec: number
): RapidBiochemState {
  if (!state.oxidaseTimerRunning || !state.oxidaseSmeared) return state;
  const next = Math.min(
    OXIDASE_TIMER_DURATION_SEC,
    Number((state.oxidaseTimerSec + deltaSec).toFixed(2))
  );
  const done = next >= OXIDASE_TIMER_DURATION_SEC;
  return {
    ...state,
    oxidaseTimerSec: next,
    oxidaseTimerRunning: !done,
  };
}

/**
 * Replaces the active oxidase filter strip with a fresh white strip so the user
 * can repeat the test properly with a sterile plastic loop after a metal-loop warning,
 * while preserving `usedMetalLoopOnOxidase` in the SOP log.
 */
export function resetOxidaseStrip(state: RapidBiochemState): RapidBiochemState {
  return {
    ...state,
    oxidaseTool: 'plastic-loop',
    oxidaseColonyPicked: false,
    oxidasePickedWithMetal: false,
    oxidaseSmeared: false,
    oxidaseSmearedWithMetal: false,
    oxidaseFalsePositiveActive: false,
    oxidaseTimerRunning: false,
    oxidaseTimerSec: 0,
    recordedOxidase: null,
  };
}

/**
 * Computes the visual indigo/purple color intensity (0..1) on the TMPD oxidase strip.
 * True positive (or iron-catalyzed metal loop false positive) develops rapidly between 3s and 10s.
 */
export function getOxidasePurpleIntensity(state: RapidBiochemState): number {
  if (!state.oxidaseSmeared) return 0;
  const profile = UNKNOWN_ISOLATES[state.isolateId];
  const showsPurple =
    profile.oxidase === 'positive' || state.oxidaseFalsePositiveActive;
  if (!showsPurple) return 0;
  if (state.oxidaseTimerSec <= 1.5) return 0.06;
  const t = Math.max(0, Math.min(1, (state.oxidaseTimerSec - 1.5) / 7.5));
  return Number((0.08 + t * 0.92).toFixed(3));
}

export function recordOxidaseResult(
  state: RapidBiochemState,
  result: BiochemOutcome
): RapidBiochemState {
  if (state.oxidaseTimerSec < OXIDASE_TIMER_DURATION_SEC) return state;
  return {
    ...state,
    recordedOxidase: result,
  };
}

// ==================== TEST 3: SLIDE COAGULASE PURE TRANSITIONS ====================

export function selectCoagulaseTool(
  state: RapidBiochemState,
  tool: CoagulaseToolId
): RapidBiochemState {
  if (state.coagulaseTool === tool) return state;
  return {
    ...state,
    coagulaseTool: tool,
    coagulaseColonyPicked:
      tool === 'wooden-stick' ? state.coagulaseColonyPicked : false,
  };
}

export function dispenseRabbitPlasma(
  state: RapidBiochemState
): RapidBiochemState {
  return {
    ...state,
    coagulaseTool: 'plasma-dropper',
    coagulasePlasmaDispensed: true,
  };
}

export function pickCoagulaseColony(
  state: RapidBiochemState
): RapidBiochemState {
  if (state.coagulaseTool !== 'wooden-stick') return state;
  return {
    ...state,
    coagulaseColonyPicked: true,
  };
}

export function emulsifyCoagulaseColony(
  state: RapidBiochemState
): RapidBiochemState {
  if (!state.coagulasePlasmaDispensed || !state.coagulaseColonyPicked) {
    return state;
  }
  return {
    ...state,
    coagulaseColonyPicked: false,
    coagulaseEmulsified: true,
  };
}

export function rockCoagulaseSlide(
  state: RapidBiochemState,
  stepSec = 2
): RapidBiochemState {
  if (!state.coagulaseEmulsified) return state;
  const nextSec = Math.min(
    COAGULASE_ROCK_TARGET_SEC,
    Number((state.coagulaseRockSec + stepSec).toFixed(2))
  );
  return {
    ...state,
    coagulaseRockSec: nextSec,
    coagulaseRockCount: state.coagulaseRockCount + 1,
  };
}

/**
 * Returns 0..1 visible white granular clumping / fibrin agglutination progress
 * inside the rabbit plasma drop for coagulase-positive isolates.
 */
export function getCoagulaseClumpingIntensity(
  state: RapidBiochemState
): number {
  if (!state.coagulaseEmulsified) return 0;
  const profile = UNKNOWN_ISOLATES[state.isolateId];
  if (profile.coagulase !== 'positive') return 0;
  if (state.coagulaseRockSec <= 1) return 0;
  return Number(
    Math.min(1, (state.coagulaseRockSec - 1) / (COAGULASE_ROCK_TARGET_SEC - 1)).toFixed(3)
  );
}

export function recordCoagulaseResult(
  state: RapidBiochemState,
  result: BiochemOutcome
): RapidBiochemState {
  if (state.coagulaseRockSec < COAGULASE_ROCK_TARGET_SEC) return state;
  return {
    ...state,
    recordedCoagulase: result,
  };
}

export function areAllThreeTestsRecorded(state: RapidBiochemState): boolean {
  return (
    state.recordedCatalase !== null &&
    state.recordedOxidase !== null &&
    state.recordedCoagulase !== null
  );
}

// ==================== EVALUATION & SCORING ====================

export interface RapidBiochemDiagnosis {
  id: string;
  severity: 'success' | 'warning' | 'error';
  title: LocalizedText;
  body: LocalizedText;
}

export interface RapidBiochemEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  isolate: BiochemIsolateProfile;
  selectedIsolate: BiochemIsolateProfile | null;
  catalaseCorrect: boolean;
  oxidaseCorrect: boolean;
  coagulaseCorrect: boolean;
  finalIdCorrect: boolean;
  usedMetalLoopOnOxidase: boolean;
  diagnoses: RapidBiochemDiagnosis[];
}

export function evaluateRapidBiochemRun(
  state: RapidBiochemState
): RapidBiochemEvaluationResult {
  const isolate = UNKNOWN_ISOLATES[state.isolateId];
  const selectedIsolate = state.selectedIsolateId
    ? UNKNOWN_ISOLATES[state.selectedIsolateId]
    : null;

  const catalaseCorrect =
    state.catalaseH2O2Drops > 0 && state.recordedCatalase === isolate.catalase;
  const oxidaseCorrect =
    state.oxidaseTimerSec >= OXIDASE_TIMER_DURATION_SEC &&
    state.recordedOxidase === isolate.oxidase;
  const coagulaseCorrect =
    state.coagulaseRockSec >= COAGULASE_ROCK_TARGET_SEC &&
    state.recordedCoagulase === isolate.coagulase;
  const finalIdCorrect = state.selectedIsolateId === state.isolateId;

  let score = 0;
  if (catalaseCorrect) score += 25;
  if (oxidaseCorrect) score += 25;
  if (!state.usedMetalLoopOnOxidase) score += 15;
  if (coagulaseCorrect) score += 20;
  if (finalIdCorrect) score += 15;

  const accuracyScore = Math.max(0, Math.min(100, Math.round(score)));
  const passed = finalIdCorrect && accuracyScore >= 80;

  const diagnoses: RapidBiochemDiagnosis[] = [];

  if (state.usedMetalLoopOnOxidase) {
    diagnoses.push({
      id: 'metal-loop-warning',
      severity: 'warning',
      title: {
        ar: 'مخالفة SOP: استخدام عروة نيكروم معدنية في اختبار الأوكسيداز',
        en: 'SOP Deviation: Metal Nichrome Loop Used on Oxidase Strip',
      },
      body: {
        ar: 'تؤدي أيونات الحديد في العروة المعدنية إلى أكسدة كيميائية كاذبة لكاشف TMPD وإظهار لون بنفسجي مضلل. استخدم دائماً عروة بلاستيكية أو عوداً خشبياً معقماً.',
        en: 'Trace iron ions on a nichrome wire loop catalyze false-positive oxidation of TMPD reagent. Always use a sterile plastic loop or wooden applicator stick.',
      },
    });
  }

  if (!catalaseCorrect) {
    diagnoses.push({
      id: 'catalase-mismatch',
      severity: 'error',
      title: {
        ar: 'عدم تطابق قراءة اختبار الكاتالاز (3% H₂O₂)',
        en: 'Catalase (3% H₂O₂) Reading Mismatch',
      },
      body: {
        ar:
          isolate.catalase === 'positive'
            ? `العزلة ${isolate.scientificName} إيجابية الكاتالاز (+) وتُنتج فوران فقاعات O₂ فورياً عند إضافة 3% H₂O₂.`
            : `العزلة ${isolate.scientificName} سلبية الكاتالاز (−) وتبقى القطرة صافية تماماً بلا فقاعات.`,
        en:
          isolate.catalase === 'positive'
            ? `${isolate.scientificName} is Catalase-positive (+), producing immediate vigorous O₂ effervescence with 3% H₂O₂.`
            : `${isolate.scientificName} is Catalase-negative (−); the 3% H₂O₂ drop remains completely clear and still.`,
      },
    });
  }

  if (!oxidaseCorrect) {
    diagnoses.push({
      id: 'oxidase-mismatch',
      severity: 'error',
      title: {
        ar: 'عدم تطابق قراءة اختبار الأوكسيداز (TMPD)',
        en: 'Oxidase (TMPD Strip) Reading Mismatch',
      },
      body: {
        ar:
          isolate.oxidase === 'positive'
            ? `العزلة ${isolate.scientificName} إيجابية الأوكسيداز (+) وتُظهر لوناً بنفسجياً نيلياً عميقاً خلال 5–10 ثوانٍ.`
            : `العزلة ${isolate.scientificName} سلبية الأوكسيداز (−) ويبقى الشريط أبيض عديم اللون خلال 10 ثوانٍ.`,
        en:
          isolate.oxidase === 'positive'
            ? `${isolate.scientificName} is Oxidase-positive (+), developing rich deep purple/indigo within 5–10 seconds.`
            : `${isolate.scientificName} is Oxidase-negative (−); the TMPD strip stays colorless over 10 seconds.`,
      },
    });
  }

  if (!coagulaseCorrect) {
    diagnoses.push({
      id: 'coagulase-mismatch',
      severity: 'error',
      title: {
        ar: 'عدم تطابق قراءة اختبار الكوأغيولاز (بلازما الأرانب)',
        en: 'Slide Coagulase (Rabbit Plasma) Reading Mismatch',
      },
      body: {
        ar:
          isolate.coagulase === 'positive'
            ? `العزلة ${isolate.scientificName} إيجابية الكوأغيولاز (+) وتُظهر تكتّلاً حبيبياً أبيض واضحاً عند هزّ الشريحة.`
            : `العزلة ${isolate.scientificName} سلبية الكوأغيولاز (−) ويبقى المعلّق متجانساً وحليبياً بلا تكتّل.`,
        en:
          isolate.coagulase === 'positive'
            ? `${isolate.scientificName} is Coagulase-positive (+), forming crisp white granular clumping upon gentle rocking.`
            : `${isolate.scientificName} is Coagulase-negative (−); the plasma suspension remains smooth and milky.`,
      },
    });
  }

  if (!finalIdCorrect) {
    diagnoses.push({
      id: 'final-id-mismatch',
      severity: 'error',
      title: {
        ar: 'تشخيص نهائي غير مطابق للمصفوفة الكيميائية الحيوية',
        en: 'Final Organism Identification Mismatch',
      },
      body: {
        ar: `الكائن الصحيح هو ${isolate.scientificName} (${isolate.arabicName}) — ${isolate.clinicalSignificance.ar}`,
        en: `The true unknown isolate is ${isolate.scientificName} — ${isolate.clinicalSignificance.en}`,
      },
    });
  }

  if (passed && diagnoses.length === 0) {
    diagnoses.push({
      id: 'textbook-biochem-pass',
      severity: 'success',
      title: {
        ar: 'تحديد كيميائي حيوي سريع مطابق لمعيار CLSI M35-A2',
        en: 'Textbook Rapid Biochemical Identification (CLSI M35-A2)',
      },
      body: {
        ar: `أتممت اختبارات الكاتالاز والأوكسيداز والكوأغيولاز بدقة مخبرية كاملة، وشخّصت ${isolate.scientificName} بنجاح من دون أي مخالفة SOP.`,
        en: `You executed Catalase, Oxidase (non-metal loop), and Slide Coagulase cleanly and accurately identified ${isolate.scientificName}.`,
      },
    });
  } else if (passed) {
    diagnoses.push({
      id: 'biochem-pass-with-note',
      severity: 'success',
      title: {
        ar: 'تشخيص نهائي صحيح مع ملاحظة SOP',
        en: 'Correct Final Organism Identification',
      },
      body: {
        ar: `تم التعرّف الصحيح على ${isolate.scientificName}. انتبه للملاحظة المذكورة أعلاه للوصول إلى دقة SOP بنسبة 100%.`,
        en: `You correctly identified ${isolate.scientificName}. Address the SOP note above to achieve 100% bench discipline.`,
      },
    });
  }

  return {
    passed,
    accuracyScore,
    isolate,
    selectedIsolate,
    catalaseCorrect,
    oxidaseCorrect,
    coagulaseCorrect,
    finalIdCorrect,
    usedMetalLoopOnOxidase: state.usedMetalLoopOnOxidase,
    diagnoses,
  };
}

import { LocalizedText } from '../types/lab';

export type CosmeticMatrixId = 'face-cream' | 'botanical-shampoo';

export type ChallengeKingdomId = 'bacteria' | 'yeast' | 'mold';

export type ChallengeTimepoint = 'T0' | 'T7' | 'T14' | 'T28';

export type CosmeticsScenarioId =
  | 'criterion-a'
  | 'criterion-b-bacteria-slow'
  | 'criterion-b-mold-ni'
  | 'fail-reformulate';

export type Iso11930Verdict = 'criterion-a' | 'criterion-b' | 'fail';

export type CosmeticsSceneId = 'inoculate' | 'neutralize' | 'verdict';

export interface CosmeticMatrixSpec {
  id: CosmeticMatrixId;
  code: string;
  sampleAmountLabel: LocalizedText;
  inoculumVolumeUl: number;
  maxInoculumPercent: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  viscosityLabel: LocalizedText;
  mixingInstruction: LocalizedText;
  neutralizerNote: LocalizedText;
  accentHex: string;
}

export interface IsoStrainSpec {
  id: string;
  kingdom: ChallengeKingdomId;
  species: string;
  atccCode: string;
  targetInoculumLabel: string;
  agarMedium: 'TSA' | 'SDA';
  incubationTempC: string;
  colorHex: string;
  isActiveBenchRepresentative: boolean;
  role: LocalizedText;
}

export interface TimepointCounts {
  T0: number;
  T7: number;
  T14: number;
  T28: number;
}

export interface ScenarioMathPrompt {
  kingdom: ChallengeKingdomId;
  timepoint: 'T7' | 'T14' | 'T28';
  expectedLogReduction: number;
  options: number[];
  prompt: LocalizedText;
}

export interface CosmeticsScenarioSpec {
  id: CosmeticsScenarioId;
  label: LocalizedText;
  preservativeSystem: LocalizedText;
  counts: Record<ChallengeKingdomId, TimepointCounts>;
  expectedVerdict: Iso11930Verdict;
  mathPrompt: ScenarioMathPrompt;
  debriefSummary: LocalizedText;
}

export interface JarState {
  kingdom: ChallengeKingdomId;
  lidOpen: boolean;
  inoculated: boolean;
  inoculatedWithWrongStrain: boolean;
  homogenizePct: number;
  homogenized: boolean;
  foamLevel: number; // 0..100 for shampoo
}

export interface Scene1State {
  jars: Record<ChallengeKingdomId, JarState>;
  pipetteHasTip: boolean;
  pipetteTipUsedFor: ChallengeKingdomId | null;
  pipetteLoadedStrain: ChallengeKingdomId | null;
  activeSpatulaClean: boolean;
  activeSpatulaUsedFor: ChallengeKingdomId | null;
  crossContaminationCount: number;
  wrongStrainCount: number;
  excessiveFoamCount: number;
  completed: boolean;
}

export interface TimepointAssayState {
  timepoint: ChallengeTimepoint;
  sampleTransferredToNeutralizer: boolean;
  neutralizerShakePct: number; // 0..100
  neutralized: boolean;
  aliquotPlatedOnAgar: boolean;
  spreadPct: number; // 0..100
  platedAndLogged: boolean;
}

export interface Scene2State {
  activeTimepoint: ChallengeTimepoint;
  dialAngleDeg: number; // 0 (T0), 90 (T7), 180 (T14), 270 (T28)
  assays: Record<ChallengeTimepoint, TimepointAssayState>;
  pipetteHasTip: boolean;
  pipetteCargo: 'none' | 'raw-cosmetic' | 'neutralized-broth';
  directPlatingViolations: number;
  completed: boolean;
}

export interface IsoCriteriaEvaluation {
  meetsCriterionA: boolean;
  meetsCriterionB: boolean;
  verdict: Iso11930Verdict;
  bacteriaR7: number;
  bacteriaR14: number;
  bacteriaR28: number;
  bacteriaNiT14: boolean;
  bacteriaNiT28: boolean;
  yeastR7: number;
  yeastR14: number;
  yeastR28: number;
  yeastNiT14: boolean;
  yeastNiT28: boolean;
  moldR14: number;
  moldR28: number;
  moldNiT14: boolean;
  moldNiT28: boolean;
}

export interface CosmeticsDebriefResult {
  passed: boolean;
  score: number;
  xpEarned: number;
  mathCorrect: boolean;
  verdictCorrect: boolean;
  expectedVerdict: Iso11930Verdict;
  expectedLogReduction: number;
  deductions: Array<{ code: string; penalty: number; label: LocalizedText }>;
  headline: LocalizedText;
  summary: LocalizedText;
}

export const COSMETIC_MATRICES: Record<CosmeticMatrixId, CosmeticMatrixSpec> = {
  'face-cream': {
    id: 'face-cream',
    code: 'O/W-EMULSION-20G',
    sampleAmountLabel: { ar: '٢٠ غرام (عبوة كريم)', en: '20 g (Wide-Mouth Jar)' },
    inoculumVolumeUl: 200,
    maxInoculumPercent: 1,
    title: {
      ar: 'كريم مرطّب للوجه (مستحلب زيت في ماء)',
      en: 'O/W Moisturizing Face Cream',
    },
    subtitle: {
      ar: 'مستحلب لزج بعبوة ٢٠ غ — يتطلب تقليباً معقماً بالملوق بنمط رقم ٨',
      en: 'Viscous 20 g emulsion — requires sterile spatula figure-8 homogenization',
    },
    viscosityLabel: { ar: 'مستحلب عالي اللزوجة', en: 'High-Viscosity Emulsion' },
    mixingInstruction: {
      ar: 'اسحب ملوقاً معقماً وقلّب الكريم بحركة دائرية / رقم ٨ حتى ١٠٠٪ (بدّل الملوق لكل عبوة).',
      en: 'Pick a sterile spatula and stir in circular / figure-8 strokes to 100% (fresh spatula per jar).',
    },
    neutralizerNote: {
      ar: 'يحتوي على مستحلبات دهنية — يلزم رجّ أنبوب Eugon LT 100 بالخرز الزجاجي لكسر المستحلب وتحييد المواد الحافظة.',
      en: 'Lipid-rich O/W base — vigorous glass-bead shaking in Eugon LT 100 breaks emulsion and neutralizes preservatives.',
    },
    accentHex: '#0284C7',
  },
  'botanical-shampoo': {
    id: 'botanical-shampoo',
    code: 'SURFACTANT-GEL-20ML',
    sampleAmountLabel: { ar: '٢٠ مل (قارورة شامبو)', en: '20 mL (Shampoo Bottle)' },
    inoculumVolumeUl: 200,
    maxInoculumPercent: 1,
    title: {
      ar: 'شامبو نباتي خالٍ من الكبريتات',
      en: 'Sulfate-Free Botanical Shampoo',
    },
    subtitle: {
      ar: 'جلّ خافض للتوتر السطحي ٢٠ مل — يتطلب إمالة وتدويراً لطيفاً دون إرغاء مفرط',
      en: '20 mL surfactant gel — requires gentle tilting/swirling without excessive foaming',
    },
    viscosityLabel: { ar: 'جلّ سطحي رغوي', en: 'Surfactant Gel' },
    mixingInstruction: {
      ar: 'أمسك القارورة وأملها أو حرّكها بلطف وثبات — الرجّ العنيف يولّد رغوة كثيفة تُفسد توزيع اللقاح.',
      en: 'Grip and tilt/swirl the bottle gently — aggressive high-speed shaking creates excessive foam.',
    },
    neutralizerNote: {
      ar: 'خافضات التوتر السطحي قد تثبط النمو على الأجار — يُعدَّل التأثير في Eugon LT 100 (Polysorbate 80 + Lecithin).',
      en: 'Surfactants carry over antimicrobial activity — Eugon LT 100 (Tween 80 + Lecithin) neutralizes carryover before plating.',
    },
    accentHex: '#D97706',
  },
};

export const ISO_11930_ALL_STRAINS: IsoStrainSpec[] = [
  {
    id: 'p-aeruginosa',
    kingdom: 'bacteria',
    species: 'Pseudomonas aeruginosa',
    atccCode: 'ATCC 9027',
    targetInoculumLabel: '10⁵ – 10⁶ CFU/g',
    agarMedium: 'TSA',
    incubationTempC: '32.5 °C ± 2.5 °C',
    colorHex: '#0284C7',
    isActiveBenchRepresentative: true,
    role: {
      ar: 'بكتيريا سالبة الغرام — مقاومة شائعة في المستحضرات المائية',
      en: 'Gram-negative rod — hallmark water-phase cosmetic spoiler',
    },
  },
  {
    id: 's-aureus',
    kingdom: 'bacteria',
    species: 'Staphylococcus aureus',
    atccCode: 'ATCC 6538',
    targetInoculumLabel: '10⁵ – 10⁶ CFU/g',
    agarMedium: 'TSA',
    incubationTempC: '32.5 °C ± 2.5 °C',
    colorHex: '#0EA5E9',
    isActiveBenchRepresentative: false,
    role: {
      ar: 'بكتيريا موجبة الغرام — تمثل تلوث جلد المستهلك بالعبوات المفتوحة',
      en: 'Gram-positive coccus — models consumer skin contamination in jars',
    },
  },
  {
    id: 'e-coli',
    kingdom: 'bacteria',
    species: 'Escherichia coli',
    atccCode: 'ATCC 8739',
    targetInoculumLabel: '10⁵ – 10⁶ CFU/g',
    agarMedium: 'TSA',
    incubationTempC: '32.5 °C ± 2.5 °C',
    colorHex: '#38BDF8',
    isActiveBenchRepresentative: false,
    role: {
      ar: 'بكتيريا معوية سالبة الغرام — مؤشر نظافة المياه والتصنيع',
      en: 'Gram-negative enteric rod — water & hygiene process indicator',
    },
  },
  {
    id: 'c-albicans',
    kingdom: 'yeast',
    species: 'Candida albicans',
    atccCode: 'ATCC 10231',
    targetInoculumLabel: '10⁴ – 10⁵ CFU/g',
    agarMedium: 'SDA',
    incubationTempC: '22.5 °C ± 2.5 °C',
    colorHex: '#D97706',
    isActiveBenchRepresentative: true,
    role: {
      ar: 'خميرة قياسية — تختبر كفاءة الحفظ ضد الفطريات وحيدة الخلية',
      en: 'Standard yeast — evaluates antifungal preservation in emulsions',
    },
  },
  {
    id: 'a-brasiliensis',
    kingdom: 'mold',
    species: 'Aspergillus brasiliensis',
    atccCode: 'ATCC 16404',
    targetInoculumLabel: '10⁴ – 10⁵ CFU/g',
    agarMedium: 'SDA',
    incubationTempC: '22.5 °C ± 2.5 °C',
    colorHex: '#059669',
    isActiveBenchRepresentative: true,
    role: {
      ar: 'عفن بوغي مقاوم — يحدد الفارق الحاسم بين المعيار أ والمعيار ب في اليوم ٢٨',
      en: 'Spore-forming mold — defines the Day 28 Criterion A vs. Criterion B boundary',
    },
  },
];

export const BENCH_KINGDOMS: Array<{
  id: ChallengeKingdomId;
  label: LocalizedText;
  shortTag: string;
  strain: IsoStrainSpec;
}> = [
  {
    id: 'bacteria',
    label: { ar: 'بكتيريا (P. aeruginosa)', en: 'Bacteria (P. aeruginosa)' },
    shortTag: 'BAC',
    strain: ISO_11930_ALL_STRAINS[0],
  },
  {
    id: 'yeast',
    label: { ar: 'خميرة (C. albicans)', en: 'Yeast (C. albicans)' },
    shortTag: 'YST',
    strain: ISO_11930_ALL_STRAINS[3],
  },
  {
    id: 'mold',
    label: { ar: 'عفن (A. brasiliensis)', en: 'Mold (A. brasiliensis)' },
    shortTag: 'MLD',
    strain: ISO_11930_ALL_STRAINS[4],
  },
];

export const CHALLENGE_TIMEPOINTS: ChallengeTimepoint[] = ['T0', 'T7', 'T14', 'T28'];

export const TIMEPOINT_LABELS: Record<ChallengeTimepoint, LocalizedText> = {
  T0: { ar: 'اليوم 0 (T0)', en: 'Day 0 (T0)' },
  T7: { ar: 'اليوم 7 (T7)', en: 'Day 7 (T7)' },
  T14: { ar: 'اليوم 14 (T14)', en: 'Day 14 (T14)' },
  T28: { ar: 'اليوم 28 (T28)', en: 'Day 28 (T28)' },
};

export const TIMEPOINT_DIAL_ANGLES: Record<ChallengeTimepoint, number> = {
  T0: 0,
  T7: 90,
  T14: 180,
  T28: 270,
};

export const COSMETICS_SCENARIOS: Record<CosmeticsScenarioId, CosmeticsScenarioSpec> = {
  'criterion-a': {
    id: 'criterion-a',
    label: {
      ar: 'الدفعة A-104 — نظام حفظ واسع الطيف متكامل',
      en: 'Batch A-104 — Broad-Spectrum Preservative System',
    },
    preservativeSystem: {
      ar: 'Phenoxyethanol 0.8% + Ethylhexylglycerin + Sodium Benzoate (pH 5.3)',
      en: 'Phenoxyethanol 0.8% + Ethylhexylglycerin + Sodium Benzoate (pH 5.3)',
    },
    counts: {
      bacteria: { T0: 4.0e5, T7: 2.5e2, T14: 4.0e1, T28: 1.0e1 },
      yeast: { T0: 5.0e4, T7: 1.6e3, T14: 2.0e2, T28: 5.0e1 },
      mold: { T0: 4.0e4, T7: 2.5e4, T14: 1.6e4, T28: 1.6e3 },
    },
    expectedVerdict: 'criterion-a',
    mathPrompt: {
      kingdom: 'bacteria',
      timepoint: 'T7',
      expectedLogReduction: 3.2,
      options: [2.1, 3.2, 1.5, 4.0],
      prompt: {
        ar: 'احسب التخفيض اللوغاريتمي R₇ للبكتيريا عند اليوم السابع باستخدام المعادلة Rₓ = log₁₀(N₀) − log₁₀(Nₓ):',
        en: 'Calculate the Day 7 Bacterial Log Reduction (R₇) using Rₓ = log₁₀(N₀) − log₁₀(Nₓ):',
      },
    },
    debriefSummary: {
      ar: 'حقّق المستحضر المعيار A الكامل في ISO 11930: انخفضت البكتيريا بمقدار ≥ 3 لوغ والخميرة ≥ 1 لوغ بحلول اليوم السابع مع عدم زيادة (NI) حتى اليوم ٢٨، وانخفض العفن بمقدار ≥ 1 لوغ في اليوم ٢٨. التركيبة محمية ذاتياً ولا تتطلب عبوات خاصة.',
      en: 'The formulation achieved full ISO 11930 Criterion A: ≥ 3 log bacterial and ≥ 1 log yeast reduction by Day 7 with no increase (NI) through Day 28, plus ≥ 1 log mold reduction at Day 28. Standalone microbiological protection is confirmed.',
    },
  },
  'criterion-b-bacteria-slow': {
    id: 'criterion-b-bacteria-slow',
    label: {
      ar: 'الدفعة B-209 — نظام حفظ لطيف بطيء الحركية',
      en: 'Batch B-209 — Mild Slow-Kinetics Preservative',
    },
    preservativeSystem: {
      ar: 'Organic Acid Blend + Caprylyl Glycol (pH 5.5)',
      en: 'Organic Acid Blend + Caprylyl Glycol (pH 5.5)',
    },
    counts: {
      bacteria: { T0: 4.0e5, T7: 3.2e3, T14: 1.0e2, T28: 4.0e1 },
      yeast: { T0: 5.0e4, T7: 2.5e3, T14: 5.0e2, T28: 2.0e2 },
      mold: { T0: 4.0e4, T7: 3.2e4, T14: 2.0e4, T28: 2.5e3 },
    },
    expectedVerdict: 'criterion-b',
    mathPrompt: {
      kingdom: 'bacteria',
      timepoint: 'T7',
      expectedLogReduction: 2.1,
      options: [2.1, 3.6, 1.3, 3.2],
      prompt: {
        ar: 'احسب التخفيض اللوغاريتمي R₇ للبكتيريا عند اليوم السابع (لتحديد سبب عدم استيفاء المعيار A):',
        en: 'Calculate the Day 7 Bacterial Log Reduction (R₇) to see why Criterion A is not met:',
      },
    },
    debriefSummary: {
      ar: 'بلغ تخفيض البكتيريا في اليوم السابع 2.1 لوغ فقط (أقل من 3.0 للمعيار A)، لكنه وصل إلى 3.6 لوغ في اليوم ١٤ مع عدم زيادة (NI) في اليوم ٢٨. بذلك ينجح وفق المعيار B المشروط بتحليل المخاطر واستخدام عبوة واقية مثل مضخة خالية من الهواء (Airless Pump).',
      en: 'Bacterial reduction reached only 2.1 log at Day 7 (missing Criterion A ≥ 3.0), but achieved 3.6 log by Day 14 with NI at Day 28. This meets ISO 11930 Criterion B, requiring a microbiological risk analysis and protective Airless Pump packaging.',
    },
  },
  'criterion-b-mold-ni': {
    id: 'criterion-b-mold-ni',
    label: {
      ar: 'الدفعة B-318 — نظام كابح للأبواغ الفطرية (Fungistatic)',
      en: 'Batch B-318 — Fungistatic Mold-Control System',
    },
    preservativeSystem: {
      ar: 'Benzyl Alcohol + Dehydroacetic Acid (Natural-Origin Blend)',
      en: 'Benzyl Alcohol + Dehydroacetic Acid (Natural-Origin Blend)',
    },
    counts: {
      bacteria: { T0: 4.0e5, T7: 2.0e2, T14: 5.0e1, T28: 2.0e1 },
      yeast: { T0: 5.0e4, T7: 2.0e3, T14: 4.0e2, T28: 1.6e2 },
      mold: { T0: 4.0e4, T7: 3.2e4, T14: 2.5e4, T28: 1.6e4 },
    },
    expectedVerdict: 'criterion-b',
    mathPrompt: {
      kingdom: 'mold',
      timepoint: 'T28',
      expectedLogReduction: 0.4,
      options: [0.4, 1.4, 2.5, 3.3],
      prompt: {
        ar: 'احسب التخفيض اللوغاريتمي R₂₈ لعفن Aspergillus brasiliensis عند اليوم الثامن والعشرين:',
        en: 'Calculate the Day 28 Mold Log Reduction (R₂₈) for Aspergillus brasiliensis:',
      },
    },
    debriefSummary: {
      ar: 'اجتازت البكتيريا والخميرة متطلبات اليوم السابع بنجاح، لكن عفن A. brasiliensis حقّق 0.40 لوغ فقط في اليوم ٢٨ (أقل من 1.0 للمعيار A) مع بقاء النتيجة دون زيادة (NI). وفق ISO 11930 ينطبق المعيار B بشرط استخدام عبوة واقية (Airless Pump) تقلّل تلوث الهواء أثناء الاستعمال.',
      en: 'Bacteria and yeast met Day 7 targets, but A. brasiliensis achieved only 0.40 log reduction at Day 28 (below Criterion A ≥ 1.0) while maintaining No Increase (NI). Under ISO 11930 this qualifies as Criterion B with protective Airless Pump packaging.',
    },
  },
  'fail-reformulate': {
    id: 'fail-reformulate',
    label: {
      ar: 'الدفعة F-412 — حفظ غير كافٍ وارتداد نمو ميكروبي',
      en: 'Batch F-412 — Under-Preserved Emulsion with Regrowth',
    },
    preservativeSystem: {
      ar: 'Low-Dose Botanical Extract Only (Insufficient Broad-Spectrum Protection)',
      en: 'Low-Dose Botanical Extract Only (Insufficient Broad-Spectrum Protection)',
    },
    counts: {
      bacteria: { T0: 4.0e5, T7: 5.0e4, T14: 2.5e4, T28: 2.0e5 },
      yeast: { T0: 5.0e4, T7: 1.6e4, T14: 1.0e4, T28: 3.2e4 },
      mold: { T0: 4.0e4, T7: 4.0e4, T14: 6.3e4, T28: 2.5e5 },
    },
    expectedVerdict: 'fail',
    mathPrompt: {
      kingdom: 'bacteria',
      timepoint: 'T14',
      expectedLogReduction: 1.2,
      options: [1.2, 3.2, 2.4, 0.4],
      prompt: {
        ar: 'احسب التخفيض اللوغاريتمي R₁₄ للبكتيريا عند اليوم الرابع عشر للتحقق من استيفاء الحد الأدنى:',
        en: 'Calculate the Day 14 Bacterial Log Reduction (R₁₄) to verify minimum compliance:',
      },
    },
    debriefSummary: {
      ar: 'فشل المستحضر في كلا المعيارين A و B: لم تتجاوز البكتيريا تخفيض 1.20 لوغ عند اليوم ١٤ (الحد الأدنى 3.0 لوغ) ثم ارتدّ نموها في اليوم ٢٨، كما تكاثر العفن بوضوح (+0.80 لوغ). يجب رفض الدفعة وإعادة صياغة نظام الحفظ.',
      en: 'The formulation failed both Criterion A and Criterion B: bacteria reached only 1.20 log reduction at Day 14 (minimum 3.0 log) followed by regrowth at Day 28, alongside active mold proliferation. Batch must be rejected and reformulated.',
    },
  },
};

export const SCENARIO_IDS: CosmeticsScenarioId[] = [
  'criterion-a',
  'criterion-b-bacteria-slow',
  'criterion-b-mold-ni',
  'fail-reformulate',
];

/**
 * Computes exact log10(N0) - log10(Nx) rounded to 2 decimal places.
 */
export function calculateLogReduction(n0: number, nx: number): number {
  const safeN0 = Math.max(1, n0);
  const safeNx = Math.max(1, nx);
  const raw = Math.log10(safeN0) - Math.log10(safeNx);
  return Math.round(raw * 100) / 100;
}

/**
 * ISO 11930:2019 defines "NI" (No Increase) as no increase > 0.5 log10
 * relative to the previously measured timepoint.
 */
export function isNoIncrease(prevCount: number, nextCount: number): boolean {
  const safePrev = Math.max(1, prevCount);
  const safeNext = Math.max(1, nextCount);
  const deltaLog = Math.log10(safeNext) - Math.log10(safePrev);
  return deltaLog <= 0.5001;
}

/**
 * Evaluates full ISO 11930:2019 Table 1 Criterion A & Criterion B compliance.
 */
export function evaluateIso11930Criteria(
  counts: Record<ChallengeKingdomId, TimepointCounts>
): IsoCriteriaEvaluation {
  const b = counts.bacteria;
  const y = counts.yeast;
  const m = counts.mold;

  const bacteriaR7 = calculateLogReduction(b.T0, b.T7);
  const bacteriaR14 = calculateLogReduction(b.T0, b.T14);
  const bacteriaR28 = calculateLogReduction(b.T0, b.T28);
  const bacteriaNiT14 = isNoIncrease(b.T7, b.T14);
  const bacteriaNiT28 = isNoIncrease(b.T14, b.T28);

  const yeastR7 = calculateLogReduction(y.T0, y.T7);
  const yeastR14 = calculateLogReduction(y.T0, y.T14);
  const yeastR28 = calculateLogReduction(y.T0, y.T28);
  const yeastNiT14 = isNoIncrease(y.T7, y.T14);
  const yeastNiT28 = isNoIncrease(y.T14, y.T28);

  const moldR14 = calculateLogReduction(m.T0, m.T14);
  const moldR28 = calculateLogReduction(m.T0, m.T28);
  const moldNiT14 = isNoIncrease(m.T0, m.T14);
  const moldNiT28 = isNoIncrease(m.T14, m.T28);

  // Criterion A (ISO 11930 Table 1)
  const bacteriaA = bacteriaR7 >= 3.0 && bacteriaR14 >= 3.0 && bacteriaNiT14 && bacteriaNiT28;
  const yeastA = yeastR7 >= 1.0 && yeastR14 >= 1.0 && yeastNiT14 && yeastNiT28;
  const moldA = moldNiT14 && moldR28 >= 1.0;
  const meetsCriterionA = bacteriaA && yeastA && moldA;

  // Criterion B (ISO 11930 Table 1)
  const bacteriaB = bacteriaR14 >= 3.0 && bacteriaNiT28;
  const yeastB = yeastR14 >= 1.0 && yeastNiT28;
  const moldB = moldNiT14 && moldNiT28;
  const meetsCriterionB = bacteriaB && yeastB && moldB;

  const verdict: Iso11930Verdict = meetsCriterionA
    ? 'criterion-a'
    : meetsCriterionB
      ? 'criterion-b'
      : 'fail';

  return {
    meetsCriterionA,
    meetsCriterionB,
    verdict,
    bacteriaR7,
    bacteriaR14,
    bacteriaR28,
    bacteriaNiT14,
    bacteriaNiT28,
    yeastR7,
    yeastR14,
    yeastR28,
    yeastNiT14,
    yeastNiT28,
    moldR14,
    moldR28,
    moldNiT14,
    moldNiT28,
  };
}

export function formatScientificCfu(cfu: number): string {
  if (cfu <= 10) return '< 1.0 × 10¹';
  const exp = Math.floor(Math.log10(cfu));
  const mantissa = (cfu / Math.pow(10, exp)).toFixed(1);
  const superscripts: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
  };
  const expStr = String(exp)
    .split('')
    .map((ch) => superscripts[ch] ?? ch)
    .join('');
  return `${mantissa} × 10${expStr}`;
}

export function createInitialScene1State(): Scene1State {
  const makeJar = (kingdom: ChallengeKingdomId): JarState => ({
    kingdom,
    lidOpen: false,
    inoculated: false,
    inoculatedWithWrongStrain: false,
    homogenizePct: 0,
    homogenized: false,
    foamLevel: 0,
  });

  return {
    jars: {
      bacteria: makeJar('bacteria'),
      yeast: makeJar('yeast'),
      mold: makeJar('mold'),
    },
    pipetteHasTip: false,
    pipetteTipUsedFor: null,
    pipetteLoadedStrain: null,
    activeSpatulaClean: true,
    activeSpatulaUsedFor: null,
    crossContaminationCount: 0,
    wrongStrainCount: 0,
    excessiveFoamCount: 0,
    completed: false,
  };
}

export function isScene1Complete(state: Scene1State): boolean {
  return (['bacteria', 'yeast', 'mold'] as ChallengeKingdomId[]).every(
    (k) => state.jars[k].inoculated && state.jars[k].homogenized
  );
}

export function toggleJarLid(
  state: Scene1State,
  kingdom: ChallengeKingdomId,
  open: boolean
): Scene1State {
  return {
    ...state,
    jars: {
      ...state.jars,
      [kingdom]: {
        ...state.jars[kingdom],
        lidOpen: open,
      },
    },
  };
}

export function attachSterileTipScene1(state: Scene1State): Scene1State {
  return {
    ...state,
    pipetteHasTip: true,
    pipetteTipUsedFor: null,
    pipetteLoadedStrain: null,
  };
}

export function ejectTipScene1(state: Scene1State): Scene1State {
  return {
    ...state,
    pipetteHasTip: false,
    pipetteTipUsedFor: null,
    pipetteLoadedStrain: null,
  };
}

export function aspirateChallengeStrain(
  state: Scene1State,
  strain: ChallengeKingdomId
): { state: Scene1State; alert: 'no-tip' | 'cross-contamination' | 'ok' } {
  if (!state.pipetteHasTip) {
    return { state, alert: 'no-tip' };
  }
  if (state.pipetteTipUsedFor && state.pipetteTipUsedFor !== strain) {
    return {
      state: {
        ...state,
        crossContaminationCount: state.crossContaminationCount + 1,
      },
      alert: 'cross-contamination',
    };
  }
  return {
    state: {
      ...state,
      pipetteLoadedStrain: strain,
      pipetteTipUsedFor: strain,
    },
    alert: 'ok',
  };
}

export function dispenseIntoJar(
  state: Scene1State,
  targetJar: ChallengeKingdomId
): {
  state: Scene1State;
  alert:
    | 'lid-closed'
    | 'no-inoculum'
    | 'wrong-strain'
    | 'cross-contamination'
    | 'already-inoculated'
    | 'ok';
} {
  const jar = state.jars[targetJar];
  if (!jar.lidOpen) {
    return { state, alert: 'lid-closed' };
  }
  if (!state.pipetteHasTip || !state.pipetteLoadedStrain) {
    return { state, alert: 'no-inoculum' };
  }
  if (jar.inoculated) {
    return { state, alert: 'already-inoculated' };
  }
  if (state.pipetteTipUsedFor && state.pipetteTipUsedFor !== targetJar) {
    if (state.pipetteLoadedStrain !== targetJar) {
      return {
        state: {
          ...state,
          wrongStrainCount: state.wrongStrainCount + 1,
        },
        alert: 'wrong-strain',
      };
    }
    return {
      state: {
        ...state,
        crossContaminationCount: state.crossContaminationCount + 1,
      },
      alert: 'cross-contamination',
    };
  }

  const nextState: Scene1State = {
    ...state,
    pipetteLoadedStrain: null,
    jars: {
      ...state.jars,
      [targetJar]: {
        ...jar,
        inoculated: true,
      },
    },
  };
  nextState.completed = isScene1Complete(nextState);
  return { state: nextState, alert: 'ok' };
}

export function grabFreshSpatula(state: Scene1State): Scene1State {
  return {
    ...state,
    activeSpatulaClean: true,
    activeSpatulaUsedFor: null,
  };
}

export function stirCreamJar(
  state: Scene1State,
  targetJar: ChallengeKingdomId,
  deltaPct: number
): {
  state: Scene1State;
  alert: 'not-inoculated' | 'lid-closed' | 'cross-contamination' | 'ok' | 'done';
} {
  const jar = state.jars[targetJar];
  if (!jar.lidOpen) {
    return { state, alert: 'lid-closed' };
  }
  if (!jar.inoculated) {
    return { state, alert: 'not-inoculated' };
  }
  if (
    state.activeSpatulaUsedFor !== null &&
    state.activeSpatulaUsedFor !== targetJar
  ) {
    return {
      state: {
        ...state,
        crossContaminationCount: state.crossContaminationCount + 1,
      },
      alert: 'cross-contamination',
    };
  }
  const nextPct = Math.min(100, jar.homogenizePct + Math.max(0, deltaPct));
  const becameDone = !jar.homogenized && nextPct >= 100;
  const nextState: Scene1State = {
    ...state,
    activeSpatulaClean: false,
    activeSpatulaUsedFor: targetJar,
    jars: {
      ...state.jars,
      [targetJar]: {
        ...jar,
        homogenizePct: nextPct,
        homogenized: nextPct >= 100,
      },
    },
  };
  nextState.completed = isScene1Complete(nextState);
  return { state: nextState, alert: becameDone ? 'done' : 'ok' };
}

/**
 * Shampoo gentle tilt/swirl mixing.
 * `velocityPxPerMs` above 1.35 indicates aggressive shaking -> generates foam warning!
 */
export function swirlShampooBottle(
  state: Scene1State,
  targetJar: ChallengeKingdomId,
  deltaPct: number,
  velocityPxPerMs: number
): {
  state: Scene1State;
  alert: 'not-inoculated' | 'excessive-foam' | 'ok' | 'done';
} {
  const jar = state.jars[targetJar];
  if (!jar.inoculated) {
    return { state, alert: 'not-inoculated' };
  }
  const isTooFast = velocityPxPerMs > 1.35;
  if (isTooFast) {
    const nextFoam = Math.min(100, jar.foamLevel + 24);
    const shouldWarn = nextFoam >= 60 && jar.foamLevel < 60;
    return {
      state: {
        ...state,
        excessiveFoamCount: shouldWarn
          ? state.excessiveFoamCount + 1
          : state.excessiveFoamCount,
        jars: {
          ...state.jars,
          [targetJar]: {
            ...jar,
            foamLevel: nextFoam,
            homogenizePct: Math.min(92, jar.homogenizePct + deltaPct * 0.25),
          },
        },
      },
      alert: 'excessive-foam',
    };
  }

  const nextPct = Math.min(100, jar.homogenizePct + Math.max(0, deltaPct));
  const nextFoam = Math.max(0, jar.foamLevel - 4);
  const becameDone = !jar.homogenized && nextPct >= 100;
  const nextState: Scene1State = {
    ...state,
    jars: {
      ...state.jars,
      [targetJar]: {
        ...jar,
        foamLevel: nextFoam,
        homogenizePct: nextPct,
        homogenized: nextPct >= 100,
      },
    },
  };
  nextState.completed = isScene1Complete(nextState);
  return { state: nextState, alert: becameDone ? 'done' : 'ok' };
}

export function createInitialScene2State(): Scene2State {
  const makeAssay = (tp: ChallengeTimepoint): TimepointAssayState => ({
    timepoint: tp,
    sampleTransferredToNeutralizer: false,
    neutralizerShakePct: 0,
    neutralized: false,
    aliquotPlatedOnAgar: false,
    spreadPct: 0,
    platedAndLogged: false,
  });

  return {
    activeTimepoint: 'T0',
    dialAngleDeg: 0,
    assays: {
      T0: makeAssay('T0'),
      T7: makeAssay('T7'),
      T14: makeAssay('T14'),
      T28: makeAssay('T28'),
    },
    pipetteHasTip: false,
    pipetteCargo: 'none',
    directPlatingViolations: 0,
    completed: false,
  };
}

export function isScene2Complete(state: Scene2State): boolean {
  return CHALLENGE_TIMEPOINTS.every((tp) => state.assays[tp].platedAndLogged);
}

export function attachTipScene2(state: Scene2State): Scene2State {
  return {
    ...state,
    pipetteHasTip: true,
    pipetteCargo: 'none',
  };
}

export function ejectTipScene2(state: Scene2State): Scene2State {
  return {
    ...state,
    pipetteHasTip: false,
    pipetteCargo: 'none',
  };
}

export function aspirateCosmeticSampleScene2(
  state: Scene2State
): { state: Scene2State; alert: 'no-tip' | 'already-transferred' | 'ok' } {
  if (!state.pipetteHasTip) {
    return { state, alert: 'no-tip' };
  }
  const cur = state.assays[state.activeTimepoint];
  if (cur.sampleTransferredToNeutralizer) {
    return { state, alert: 'already-transferred' };
  }
  return {
    state: {
      ...state,
      pipetteCargo: 'raw-cosmetic',
    },
    alert: 'ok',
  };
}

export function dispenseIntoNeutralizerScene2(
  state: Scene2State
): { state: Scene2State; alert: 'wrong-cargo' | 'ok' } {
  if (state.pipetteCargo !== 'raw-cosmetic') {
    return { state, alert: 'wrong-cargo' };
  }
  const tp = state.activeTimepoint;
  return {
    state: {
      ...state,
      pipetteCargo: 'none',
      assays: {
        ...state.assays,
        [tp]: {
          ...state.assays[tp],
          sampleTransferredToNeutralizer: true,
        },
      },
    },
    alert: 'ok',
  };
}

export function shakeNeutralizerTubeScene2(
  state: Scene2State,
  deltaPct: number
): { state: Scene2State; alert: 'no-sample' | 'ok' | 'done' } {
  const tp = state.activeTimepoint;
  const cur = state.assays[tp];
  if (!cur.sampleTransferredToNeutralizer) {
    return { state, alert: 'no-sample' };
  }
  const nextPct = Math.min(100, cur.neutralizerShakePct + Math.max(0, deltaPct));
  const becameDone = !cur.neutralized && nextPct >= 100;
  return {
    state: {
      ...state,
      assays: {
        ...state.assays,
        [tp]: {
          ...cur,
          neutralizerShakePct: nextPct,
          neutralized: nextPct >= 100,
        },
      },
    },
    alert: becameDone ? 'done' : 'ok',
  };
}

export function aspirateNeutralizedBrothScene2(
  state: Scene2State
): { state: Scene2State; alert: 'no-tip' | 'not-neutralized' | 'ok' } {
  if (!state.pipetteHasTip) {
    return { state, alert: 'no-tip' };
  }
  const cur = state.assays[state.activeTimepoint];
  if (!cur.neutralized) {
    return { state, alert: 'not-neutralized' };
  }
  return {
    state: {
      ...state,
      pipetteCargo: 'neutralized-broth',
    },
    alert: 'ok',
  };
}

export function dispenseOntoAgarPlateScene2(
  state: Scene2State
): {
  state: Scene2State;
  alert: 'direct-plating-sop-violation' | 'no-cargo' | 'already-plated' | 'ok';
} {
  const tp = state.activeTimepoint;
  const cur = state.assays[tp];
  if (state.pipetteCargo === 'raw-cosmetic') {
    return {
      state: {
        ...state,
        directPlatingViolations: state.directPlatingViolations + 1,
      },
      alert: 'direct-plating-sop-violation',
    };
  }
  if (state.pipetteCargo !== 'neutralized-broth') {
    return { state, alert: 'no-cargo' };
  }
  if (cur.aliquotPlatedOnAgar) {
    return { state, alert: 'already-plated' };
  }
  return {
    state: {
      ...state,
      pipetteCargo: 'none',
      assays: {
        ...state.assays,
        [tp]: {
          ...cur,
          aliquotPlatedOnAgar: true,
        },
      },
    },
    alert: 'ok',
  };
}

export function spreadAgarPlateScene2(
  state: Scene2State,
  deltaPct: number
): { state: Scene2State; alert: 'no-aliquot' | 'ok' | 'done' } {
  const tp = state.activeTimepoint;
  const cur = state.assays[tp];
  if (!cur.aliquotPlatedOnAgar) {
    return { state, alert: 'no-aliquot' };
  }
  const nextPct = Math.min(100, cur.spreadPct + Math.max(0, deltaPct));
  const becameDone = !cur.platedAndLogged && nextPct >= 100;
  const nextState: Scene2State = {
    ...state,
    assays: {
      ...state.assays,
      [tp]: {
        ...cur,
        spreadPct: nextPct,
        platedAndLogged: nextPct >= 100,
      },
    },
  };
  nextState.completed = isScene2Complete(nextState);
  return { state: nextState, alert: becameDone ? 'done' : 'ok' };
}

export function getNextTimepoint(tp: ChallengeTimepoint): ChallengeTimepoint | null {
  const idx = CHALLENGE_TIMEPOINTS.indexOf(tp);
  if (idx < 0 || idx >= CHALLENGE_TIMEPOINTS.length - 1) return null;
  return CHALLENGE_TIMEPOINTS[idx + 1];
}

/**
 * Advances the physical 22.5 °C Incubator Dial to the next timepoint once the current
 * timepoint's plate has been spread and logged.
 */
export function advanceIncubatorDial(
  state: Scene2State,
  targetTimepoint: ChallengeTimepoint
): { state: Scene2State; alert: 'current-not-logged' | 'must-go-sequential' | 'ok' } {
  const currentIdx = CHALLENGE_TIMEPOINTS.indexOf(state.activeTimepoint);
  const targetIdx = CHALLENGE_TIMEPOINTS.indexOf(targetTimepoint);
  if (targetIdx === currentIdx) {
    return { state, alert: 'ok' };
  }
  if (!state.assays[state.activeTimepoint].platedAndLogged) {
    return { state, alert: 'current-not-logged' };
  }
  if (targetIdx !== currentIdx + 1) {
    return { state, alert: 'must-go-sequential' };
  }
  return {
    state: {
      ...state,
      activeTimepoint: targetTimepoint,
      dialAngleDeg: TIMEPOINT_DIAL_ANGLES[targetTimepoint],
      pipetteHasTip: false,
      pipetteCargo: 'none',
    },
    alert: 'ok',
  };
}

export function evaluateCosmeticsChallengeFinal(params: {
  scenarioId: CosmeticsScenarioId;
  scene1: Scene1State;
  scene2: Scene2State;
  selectedLogReduction: number | null;
  selectedVerdict: Iso11930Verdict | null;
}): CosmeticsDebriefResult {
  const scenario = COSMETICS_SCENARIOS[params.scenarioId];
  const criteria = evaluateIso11930Criteria(scenario.counts);

  const mathCorrect =
    params.selectedLogReduction !== null &&
    Math.abs(params.selectedLogReduction - scenario.mathPrompt.expectedLogReduction) < 0.05;
  const verdictCorrect = params.selectedVerdict === criteria.verdict;

  const deductions: Array<{ code: string; penalty: number; label: LocalizedText }> = [];

  if (params.scene1.crossContaminationCount > 0) {
    deductions.push({
      code: 'cross-contamination',
      penalty: Math.min(15, params.scene1.crossContaminationCount * 5),
      label: {
        ar: 'إعادة استخدام طرف ماصة أو ملوق بين سلالات مختلفة (تلوث متبادل)',
        en: 'Reused pipette tip or spatula across different challenge strains',
      },
    });
  }
  if (params.scene1.wrongStrainCount > 0) {
    deductions.push({
      code: 'wrong-strain',
      penalty: Math.min(10, params.scene1.wrongStrainCount * 5),
      label: {
        ar: 'محاولة تلقيح عبوة بسلالة غير مطابقة للبطاقة',
        en: 'Attempted to inoculate a jar with a mismatched strain vial',
      },
    });
  }
  if (params.scene1.excessiveFoamCount > 0) {
    deductions.push({
      code: 'excessive-foam',
      penalty: Math.min(8, params.scene1.excessiveFoamCount * 4),
      label: {
        ar: 'رجّ عنيف أدّى لإرغاء مفرط في الشامبو أثناء التجانس',
        en: 'Aggressive shaking caused excessive foaming in surfactant shampoo',
      },
    });
  }
  if (params.scene2.directPlatingViolations > 0) {
    deductions.push({
      code: 'direct-plating',
      penalty: Math.min(15, params.scene2.directPlatingViolations * 8),
      label: {
        ar: 'محاولة زرع المستحضر مباشرة على الأجار قبل التحييد في Eugon LT 100',
        en: 'Attempted direct agar plating without Eugon LT 100 neutralization',
      },
    });
  }
  if (!mathCorrect) {
    deductions.push({
      code: 'wrong-log-math',
      penalty: 20,
      label: {
        ar: 'قيمة التخفيض اللوغاريتمي (Rₓ) المختارة غير مطابقة للمعادلة',
        en: 'Incorrect Log Reduction (Rₓ) calculation selected',
      },
    });
  }
  if (!verdictCorrect) {
    deductions.push({
      code: 'wrong-verdict',
      penalty: 35,
      label: {
        ar: 'قرار مطابقة ISO 11930 غير دقيق بالنسبة لجدول المعيار A والمعيار B',
        en: 'ISO 11930 compliance verdict did not match Criterion A / B criteria',
      },
    });
  }

  const totalPenalty = deductions.reduce((sum, d) => sum + d.penalty, 0);
  const score = Math.max(0, Math.min(100, 100 - totalPenalty));
  const passed = verdictCorrect && score >= 70;
  const xpEarned = passed ? 620 : Math.round((score / 100) * 240);

  return {
    passed,
    score,
    xpEarned,
    mathCorrect,
    verdictCorrect,
    expectedVerdict: criteria.verdict,
    expectedLogReduction: scenario.mathPrompt.expectedLogReduction,
    deductions,
    headline: passed
      ? {
          ar: 'اكتمل اختبار فعالية الحفظ (ISO 11930:2019) بدقة معيارية!',
          en: 'ISO 11930:2019 Challenge Test Completed with QC Accuracy!',
        }
      : {
          ar: 'يحتاج تقييم فعالية الحفظ إلى مراجعة معايير ISO 11930',
          en: 'Preservative Efficacy Assessment Needs ISO 11930 Review',
        },
    summary: scenario.debriefSummary,
  };
}

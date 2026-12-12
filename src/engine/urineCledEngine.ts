import { LocalizedText } from '../types/lab';

export type UrineOrderId = 'midstream-1ul' | 'catheter-10ul';

export type UrineScenarioId =
  | 'uti-ecoli'
  | 'uti-proteus'
  | 'mixed-contamination'
  | 'negative-insignificant';

export type UrineSceneId = 'setup' | 1 | 2 | 3;

export type UrineMorphologyChoice =
  | 'pure-yellow-lf'
  | 'pure-blue-nlf'
  | 'mixed-3plus'
  | 'scant-negative';

export type UrineClinicalVerdictChoice =
  | 'significant-uti'
  | 'mixed-contamination'
  | 'no-significant-growth';

export interface UrineOrderSpec {
  id: UrineOrderId;
  loopVolumeUl: 1 | 10;
  loopVolumeMl: 0.001 | 0.01;
  multiplier: 1000 | 100;
  loopColorHex: string;
  loopStrokeHex: string;
  title: LocalizedText;
  shortBadge: LocalizedText;
  thresholdLabel: LocalizedText;
  clinicalNote: LocalizedText;
  minSignificantCfuMl: number;
}

export interface UrineColonySpec {
  id: string;
  /** Normalized position inside Petri dish (-0.82..0.82) */
  nx: number;
  ny: number;
  radiusPx: number;
  kind: 'ecoli-yellow' | 'proteus-blue' | 'staph-white' | 'enterococcus-tiny';
}

export interface UrineCfuOption {
  id: string;
  valueCfuMl: number;
  label: LocalizedText;
  isCorrect: boolean;
  isFactorDistractor: boolean;
}

export interface UrineScenarioSpec {
  id: UrineScenarioId;
  organismName: string;
  /** Actual colony count on the plate for each loop size (1 µL vs 10 µL) */
  colonyCountByLoop: Record<1 | 10, number>;
  /** Exact visual colony count rendered on the magnified plate (realistic countable subset or exact count) */
  expectedMorphology: UrineMorphologyChoice;
  expectedVerdict: UrineClinicalVerdictChoice;
  agarTurnsYellow: boolean;
  hasSwarming: false; // CLED is electrolyte-deficient: ALWAYS inhibits Proteus swarming
  colonyDesc: LocalizedText;
  clinicalDebrief: LocalizedText;
}

export interface UrineViolation {
  code:
    | 'UNMIXED_SPECIMEN_DIP'
    | 'DEEP_OR_TILTED_DIP'
    | 'SKIPPED_CENTER_LINE'
    | 'SKIPPED_ROTATION_90'
    | 'WRONG_FACTOR_MATH';
  points: number;
  label: LocalizedText;
}

export interface UrineCultureState {
  scene: UrineSceneId;
  orderId: UrineOrderId;
  scenarioId: UrineScenarioId;
  // Scene 1 — Sample Homogenization & Vertical 90° Meniscus Dip
  mixPct: number; // 0..100
  mixed: boolean;
  capOpen: boolean;
  loopDipped: boolean;
  lastDipAngleDeg: number; // 90 = perfect vertical
  lastDipDepthPct: number; // 10..42 = meniscus film; >65 = deep shaft plunge
  // Scene 2 — Quantitative CLED Streaking (Center Line -> Cross-Streak -> 90° Rotate -> Final Pass -> 35-37 °C Incubate)
  centerLinePct: number; // 0..100
  centerLineDone: boolean;
  crossStreakPct: number; // 0..65
  crossStreakDone: boolean;
  plateRotationDeg: number; // 0..90
  plateRotated90: boolean;
  finalPassPct: number; // 0..100 (represents 65% -> 100% total spread)
  streakingComplete: boolean;
  cledIncubated: boolean;
  // Scene 3 — Magnified Counting, CFU/mL Math & Clinical Report
  plateInspected: boolean;
  tappedColonyIds: string[];
  selectedMorphology: UrineMorphologyChoice | null;
  selectedCfuOptionId: string | null;
  selectedVerdict: UrineClinicalVerdictChoice | null;
  submitted: boolean;
  violations: UrineViolation[];
}

export interface UrineCultureEvaluation {
  passed: boolean;
  score: number;
  morphologyCorrect: boolean;
  cfuMathCorrect: boolean;
  verdictCorrect: boolean;
  pickedFactorDistractor: boolean;
  actualColonyCount: number;
  actualCfuMl: number;
  expectedMorphology: UrineMorphologyChoice;
  expectedVerdict: UrineClinicalVerdictChoice;
  violations: UrineViolation[];
}

export const URINE_CULTURE_XP_REWARD = 580;

export const URINE_ORDERS: Record<UrineOrderId, UrineOrderSpec> = {
  'midstream-1ul': {
    id: 'midstream-1ul',
    loopVolumeUl: 1,
    loopVolumeMl: 0.001,
    multiplier: 1000,
    loopColorHex: '#38bdf8',
    loopStrokeHex: '#0284c7',
    title: {
      ar: 'بول منتصف التبول — بالغون (Clean-Catch Midstream)',
      en: 'Midstream Clean-Catch Urine (Adults)',
    },
    shortBadge: {
      ar: 'بول منتصف التبول · 1 µL (×1,000)',
      en: 'Midstream · 1 µL (×1,000)',
    },
    thresholdLabel: {
      ar: 'عتبة كاس (Kass): ≥ 10⁵ CFU/mL (≥ 100 مستعمرة نقية)',
      en: 'Kass Criteria: ≥ 10⁵ CFU/mL (≥ 100 pure colonies)',
    },
    clinicalNote: {
      ar: 'اللوب المعايَر 1 µL (0.001 mL) هو المعيار الروتيني لعينات منتصف التبول؛ كل مستعمرة واحدة تعادل 1,000 CFU/mL.',
      en: 'The 1 µL (0.001 mL) loop is standard for clean-catch midstream specimens; each colony equals 1,000 CFU/mL.',
    },
    minSignificantCfuMl: 100_000,
  },
  'catheter-10ul': {
    id: 'catheter-10ul',
    loopVolumeUl: 10,
    loopVolumeMl: 0.01,
    multiplier: 100,
    loopColorHex: '#facc15',
    loopStrokeHex: '#ca8a04',
    title: {
      ar: 'عينة قثطرة بولية / أطفال — حساسية عالية (Catheter / Pediatric)',
      en: 'Catheterized / Pediatric Urine (High Sensitivity)',
    },
    shortBadge: {
      ar: 'قثطرة / أطفال · 10 µL (×100)',
      en: 'Catheter / Ped · 10 µL (×100)',
    },
    thresholdLabel: {
      ar: 'عتبة الحساسية العالية: ≥ 10³ – 10⁴ CFU/mL (≥ 10–100 مستعمرة)',
      en: 'High-Sensitivity Cutoff: ≥ 10³ – 10⁴ CFU/mL (≥ 10–100 colonies)',
    },
    clinicalNote: {
      ar: 'اللوب المعايَر 10 µL (0.01 mL) يرفع حساسية الكشف 10 أضعاف للعينات المأخوذة بالقثطرة أو للأطفال؛ كل مستعمرة تعادل 100 CFU/mL.',
      en: 'The 10 µL (0.01 mL) loop increases analytical sensitivity 10-fold for catheterized or pediatric specimens; each colony equals 100 CFU/mL.',
    },
    minSignificantCfuMl: 10_000,
  },
};

export const URINE_SCENARIOS: Record<UrineScenarioId, UrineScenarioSpec> = {
  'uti-ecoli': {
    id: 'uti-ecoli',
    organismName: 'Escherichia coli',
    colonyCountByLoop: { 1: 140, 10: 160 },
    expectedMorphology: 'pure-yellow-lf',
    expectedVerdict: 'significant-uti',
    agarTurnsYellow: true,
    hasSwarming: false,
    colonyDesc: {
      ar: 'نمو نقي غزير من مستعمرات صفراء معتمة مخمّرة للاكتوز (LF+) تُحوّل وسط CLED المحيط إلى الأصفر الزاهي',
      en: 'Heavy pure growth of opaque yellow lactose-fermenting (LF+) colonies turning surrounding CLED agar bright yellow',
    },
    clinicalDebrief: {
      ar: 'تُعد Escherichia coli المسبب الأول لإنتانات المسالك البولية (75–85%). خمّرت البكتيريا اللاكتوز على وسط CLED فأنتجت أحماضاً حوّلت مشعر بروموثيمول الأزرق (Bromothymol Blue) إلى الأصفر، مع تعداد نقي يتجاوز العتبة السريرية — يُوصى بالمتابعة للتعريف واختبار الحساسية الدوائية (ID & AST).',
      en: 'Escherichia coli causes 75–85% of UTIs. Pure lactose fermentation lowered pH on CLED Agar, shifting Bromothymol Blue from blue-green to bright yellow above the clinical bacteriuria cutoff — proceed to organism ID and antimicrobial susceptibility testing (AST).',
    },
  },
  'uti-proteus': {
    id: 'uti-proteus',
    organismName: 'Proteus mirabilis',
    colonyCountByLoop: { 1: 120, 10: 130 },
    expectedMorphology: 'pure-blue-nlf',
    expectedVerdict: 'significant-uti',
    agarTurnsYellow: false,
    hasSwarming: false,
    colonyDesc: {
      ar: 'نمو نقي غزير من مستعمرات زرقاء رمادية نصف شفافة غير مخمّرة للاكتوز (NLF−) منفصلة تماماً دون أي زحف (Zero Swarming!)',
      en: 'Heavy pure growth of translucent blue-grey non-lactose-fermenting (NLF−) discrete colonies with ZERO swarming',
    },
    clinicalDebrief: {
      ar: 'أثبتت العينة وجود إنتان بولي حقيقي ببكتيريا Proteus mirabilis. وبفضل افتقار وسط CLED للشوارد (Electrolyte-Deficient)، مُنع زحف البروتوس (Swarming) كلياً مما سمح بعدّ المستعمرات الزرقاء المنفصلة بدقة كمية عالية تمهيداً للـ ID & AST.',
      en: 'Confirmed significant bacteriuria due to Proteus mirabilis. Because CLED Agar is electrolyte-deficient, Proteus swarming was completely inhibited, preserving discrete translucent blue-grey colonies for accurate quantitative CFU/mL counting and downstream ID & AST.',
    },
  },
  'mixed-contamination': {
    id: 'mixed-contamination',
    organismName: 'Mixed Urogenital Flora (≥ 3 morphotypes)',
    colonyCountByLoop: { 1: 85, 10: 90 },
    expectedMorphology: 'mixed-3plus',
    expectedVerdict: 'mixed-contamination',
    agarTurnsYellow: false,
    hasSwarming: false,
    colonyDesc: {
      ar: 'نمو مختلط من 3 أشكال مستعمرات متميزة فأكثر (صفراء + بيضاء دقيقة + زرقاء رمادية) يدل على تلوث أثناء جمع العينة',
      en: 'Mixed growth of ≥ 3 distinct colony morphotypes (yellow, tiny white, and blue-grey) indicating periurethral collection contamination',
    },
    clinicalDebrief: {
      ar: 'وفق معايير ASM CMPH و UK SMI B 41، فإن وجود 3 أشكال مستعمرات مختلفة فأكثر دون سائد واضح يُصنّف كتلوث مختلط من الفلورا البولية التناسلية حتى مع التعداد المتوسط/المرتفع؛ يُمنع عمل AST روتيني ويجب رفض العينة وطلب إعادة جمع بول منتصف التبول بتعقيم صحيح.',
      en: 'Per ASM CMPH and UK SMI B 41, ≥ 3 distinct colony morphotypes without a single predominant uropathogen represents mixed urogenital contamination even at high counts; do not perform routine AST—reject and request a properly collected repeat midstream specimen.',
    },
  },
  'negative-insignificant': {
    id: 'negative-insignificant',
    organismName: 'No Significant Uropathogen',
    colonyCountByLoop: { 1: 4, 10: 5 },
    expectedMorphology: 'scant-negative',
    expectedVerdict: 'no-significant-growth',
    agarTurnsYellow: false,
    hasSwarming: false,
    colonyDesc: {
      ar: 'نمو شحيح جداً (4–5 مستعمرات متفرقة فقط) أقل بكثير من عتبة الإنتان البولي المهم سريرياً',
      en: 'Very scant growth (only 4–5 scattered colonies), well below the clinically significant bacteriuria threshold',
    },
    clinicalDebrief: {
      ar: 'التعداد المحسوب أقل من عتبة البيلة الجرثومية المهمة سريرياً (4×10³ CFU/mL في بول منتصف التبول أو 5×10² CFU/mL في عينة القثطرة)، مما يستبعد وجود إنتان بولي بكتيري نشط ويصدر التقرير: لا يوجد نمو مهم سريرياً (سلبي).',
      en: 'The calculated colony count (4 × 10³ CFU/mL in midstream or 5 × 10² CFU/mL in catheter urine) falls well below the significant bacteriuria threshold, supporting a Negative / No Significant Growth clinical report.',
    },
  },
};

export function pickRandomUrineScenario(rng: () => number = Math.random): UrineScenarioId {
  const pool: UrineScenarioId[] = [
    'uti-ecoli',
    'uti-proteus',
    'mixed-contamination',
    'negative-insignificant',
  ];
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length);
  return pool[idx];
}

export function createInitialUrineCultureState(
  orderId: UrineOrderId = 'midstream-1ul',
  scene: UrineSceneId = 'setup',
  scenarioOverride?: UrineScenarioId | null
): UrineCultureState {
  const scenarioId = scenarioOverride ?? pickRandomUrineScenario();

  const base: UrineCultureState = {
    scene,
    orderId,
    scenarioId,
    mixPct: 0,
    mixed: false,
    capOpen: false,
    loopDipped: false,
    lastDipAngleDeg: 90,
    lastDipDepthPct: 22,
    centerLinePct: 0,
    centerLineDone: false,
    crossStreakPct: 0,
    crossStreakDone: false,
    plateRotationDeg: 0,
    plateRotated90: false,
    finalPassPct: 0,
    streakingComplete: false,
    cledIncubated: false,
    plateInspected: false,
    tappedColonyIds: [],
    selectedMorphology: null,
    selectedCfuOptionId: null,
    selectedVerdict: null,
    submitted: false,
    violations: [],
  };

  if (scene === 2) {
    return {
      ...base,
      mixPct: 100,
      mixed: true,
      capOpen: true,
      loopDipped: true,
    };
  }
  if (scene === 3) {
    return {
      ...base,
      mixPct: 100,
      mixed: true,
      capOpen: true,
      loopDipped: true,
      centerLinePct: 100,
      centerLineDone: true,
      crossStreakPct: 65,
      crossStreakDone: true,
      plateRotationDeg: 90,
      plateRotated90: true,
      finalPassPct: 100,
      streakingComplete: true,
      cledIncubated: true,
    };
  }
  return base;
}

export function startUrineCultureRun(
  orderId: UrineOrderId,
  scenarioOverride?: UrineScenarioId | null
): UrineCultureState {
  return createInitialUrineCultureState(orderId, 1, scenarioOverride);
}

function addViolationOnce(
  list: UrineViolation[],
  v: UrineViolation
): UrineViolation[] {
  if (list.some((item) => item.code === v.code)) return list;
  return [...list, v];
}

// ============================================================================
// SCENE 1 — SAMPLE HOMOGENIZATION & VERTICAL 90° MENISCUS DIP
// ============================================================================

export function swirlUrineSpecimenCup(
  state: UrineCultureState,
  deltaPct: number
): { next: UrineCultureState; completedNow: boolean } {
  if (state.mixed) return { next: state, completedNow: false };
  const mixPct = Math.min(100, Math.max(0, Math.round(state.mixPct + deltaPct)));
  const mixed = mixPct >= 100;
  return {
    next: { ...state, mixPct, mixed },
    completedNow: mixed,
  };
}

export function uncapUrineCup(state: UrineCultureState): {
  next: UrineCultureState;
  changed: boolean;
  unmixedWarning: boolean;
} {
  if (state.capOpen) {
    return { next: state, changed: false, unmixedWarning: false };
  }
  if (!state.mixed) {
    const violations = addViolationOnce(state.violations, {
      code: 'UNMIXED_SPECIMEN_DIP',
      points: 10,
      label: {
        ar: 'فتح عينة البول قبل مزجها وتقليبها لإعادة تعليق الجراثيم المترسبة (خطر نتيجة منخفضة كاذبة)',
        en: 'Uncapped urine specimen before mixing/inverting to resuspend settled bacteria (risk of false-low CFU/mL)',
      },
    });
    return {
      next: { ...state, capOpen: true, violations },
      changed: true,
      unmixedWarning: true,
    };
  }
  return {
    next: { ...state, capOpen: true },
    changed: true,
    unmixedWarning: false,
  };
}

/**
 * Evaluates a calibrated loop dip into the open urine specimen cup.
 * - `angleDeg`: 90 is strictly vertical; acceptable band is 78°..102° (±12°).
 * - `depthPct`: 8..48 is just beneath the meniscus; > 58 is plunging the shaft too deep.
 */
export function dipCalibratedLoop(
  state: UrineCultureState,
  angleDeg: number,
  depthPct: number
): {
  next: UrineCultureState;
  changed: boolean;
  reason?: 'cap_closed' | 'already_dipped' | 'unmixed_warning' | 'deep_or_tilted_warning';
} {
  if (!state.capOpen) {
    return { next: state, changed: false, reason: 'cap_closed' };
  }
  if (state.loopDipped) {
    return { next: state, changed: false, reason: 'already_dipped' };
  }

  let violations = state.violations;
  let warningReason: 'unmixed_warning' | 'deep_or_tilted_warning' | undefined;

  if (!state.mixed) {
    violations = addViolationOnce(violations, {
      code: 'UNMIXED_SPECIMEN_DIP',
      points: 10,
      label: {
        ar: 'غمس اللوب في بول غير ممزوج مما يسبب انخفاضاً كاذباً في تعداد المستعمرات',
        en: 'Dipped calibrated loop into unmixed urine, risking false-low colony counts due to bacterial settling',
      },
    });
    warningReason = 'unmixed_warning';
  }

  const angleError = Math.abs(90 - angleDeg);
  const tooDeepOrTilted = depthPct > 58 || angleError > 14;
  if (tooDeepOrTilted) {
    violations = addViolationOnce(violations, {
      code: 'DEEP_OR_TILTED_DIP',
      points: 12,
      label: {
        ar: 'الغمس العميق أو المائل يحمل كمية زائدة على الساق ويشوّه الحساب الكمي (CFU/mL)',
        en: 'Deep shaft plunge or tilted dip carries excess urine on the shank and overestimates CFU/mL',
      },
    });
    warningReason = 'deep_or_tilted_warning';
    return {
      next: {
        ...state,
        lastDipAngleDeg: Math.round(angleDeg),
        lastDipDepthPct: Math.round(depthPct),
        violations,
      },
      changed: false,
      reason: 'deep_or_tilted_warning',
    };
  }

  return {
    next: {
      ...state,
      loopDipped: true,
      lastDipAngleDeg: Math.round(angleDeg),
      lastDipDepthPct: Math.round(depthPct),
      violations,
    },
    changed: true,
    reason: warningReason,
  };
}

export function advanceToStreakScene(state: UrineCultureState): UrineCultureState {
  if (!state.loopDipped) return state;
  return { ...state, scene: 2 };
}

// ============================================================================
// SCENE 2 — QUANTITATIVE URINE STREAKING ON CLED AGAR (NOT 4-QUADRANT)
// ============================================================================

export function advanceCenterDiameterLine(
  state: UrineCultureState,
  deltaPct: number
): { next: UrineCultureState; completedNow: boolean } {
  if (state.centerLineDone) return { next: state, completedNow: false };
  const pct = Math.min(100, Math.max(0, Math.round(state.centerLinePct + deltaPct)));
  const done = pct >= 100;
  return {
    next: { ...state, centerLinePct: pct, centerLineDone: done },
    completedNow: done,
  };
}

export function advanceDenseCrossStreak(
  state: UrineCultureState,
  deltaPct: number
): {
  next: UrineCultureState;
  completedNow: boolean;
  reason?: 'need_center_line';
} {
  if (!state.centerLineDone) {
    const violations = addViolationOnce(state.violations, {
      code: 'SKIPPED_CENTER_LINE',
      points: 8,
      label: {
        ar: 'بدء التخطيط العرضي قبل رسم الخط المركزي العمودي على قطر طبق CLED',
        en: 'Attempted cross-streaking before drawing the central vertical inoculum line across CLED Agar',
      },
    });
    return {
      next: { ...state, violations },
      completedNow: false,
      reason: 'need_center_line',
    };
  }
  if (state.crossStreakDone) return { next: state, completedNow: false };
  const pct = Math.min(65, Math.max(0, Math.round(state.crossStreakPct + deltaPct)));
  const done = pct >= 65;
  return {
    next: { ...state, crossStreakPct: pct, crossStreakDone: done },
    completedNow: done,
  };
}

export function rotateCledPlate(
  state: UrineCultureState,
  nextDeg: number
): { next: UrineCultureState; completedNow: boolean } {
  if (!state.crossStreakDone || state.plateRotated90) {
    return { next: state, completedNow: false };
  }
  const clamped = Math.max(0, Math.min(90, Math.round(nextDeg)));
  const done = clamped >= 85;
  return {
    next: {
      ...state,
      plateRotationDeg: done ? 90 : clamped,
      plateRotated90: done,
    },
    completedNow: done,
  };
}

export function advanceFinalSpreadPass(
  state: UrineCultureState,
  deltaPct: number
): {
  next: UrineCultureState;
  completedNow: boolean;
  reason?: 'need_rotate_90';
} {
  if (!state.crossStreakDone) {
    return { next: state, completedNow: false };
  }
  if (!state.plateRotated90) {
    const violations = addViolationOnce(state.violations, {
      code: 'SKIPPED_ROTATION_90',
      points: 8,
      label: {
        ar: 'محاولة التمريرة النهائية قبل تدوير طبق CLED بزاوية 90° باليد',
        en: 'Attempted final light cross-pass before physically rotating the CLED plate 90°',
      },
    });
    return {
      next: { ...state, violations },
      completedNow: false,
      reason: 'need_rotate_90',
    };
  }
  if (state.streakingComplete) return { next: state, completedNow: false };
  const pct = Math.min(100, Math.max(0, Math.round(state.finalPassPct + deltaPct)));
  const done = pct >= 100;
  return {
    next: { ...state, finalPassPct: pct, streakingComplete: done },
    completedNow: done,
  };
}

export function completeCledIncubation(state: UrineCultureState): {
  next: UrineCultureState;
  changed: boolean;
} {
  if (!state.streakingComplete || state.cledIncubated) {
    return { next: state, changed: false };
  }
  return {
    next: { ...state, cledIncubated: true },
    changed: true,
  };
}

export function advanceToCountingScene(state: UrineCultureState): UrineCultureState {
  if (!state.cledIncubated) return state;
  return { ...state, scene: 3 };
}

// ============================================================================
// SCENE 3 — COLONY COUNTING, CFU/mL CALCULATION & CLINICAL VERDICT
// ============================================================================

export function calculateUrineCfuPerMl(
  colonyCount: number,
  loopVolumeUl: 1 | 10
): number {
  const multiplier = loopVolumeUl === 1 ? 1000 : 100;
  return Math.max(0, Math.round(colonyCount) * multiplier);
}

export function formatScientificCfu(cfuMl: number): string {
  if (cfuMl <= 0) return '0 CFU/mL';
  const exp = Math.floor(Math.log10(cfuMl));
  const mantissa = Number((cfuMl / Math.pow(10, exp)).toFixed(2));
  const supMap: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
  };
  const expSup = String(exp)
    .split('')
    .map((ch) => supMap[ch] ?? ch)
    .join('');
  return `${mantissa} × 10${expSup} CFU/mL (${cfuMl.toLocaleString('en-US')})`;
}

export function getActualColonyCount(
  orderId: UrineOrderId,
  scenarioId: UrineScenarioId
): number {
  const loopUl = URINE_ORDERS[orderId].loopVolumeUl;
  return URINE_SCENARIOS[scenarioId].colonyCountByLoop[loopUl];
}

/**
 * Generates 4 realistic CFU/mL multiple-choice options including the exact answer
 * and a classic 10× calibrated-loop factor distractor (e.g., multiplying a 1 µL plate
 * by ×100 instead of ×1,000, or a 10 µL plate by ×1,000 instead of ×100).
 */
export function buildCfuOptions(
  orderId: UrineOrderId,
  scenarioId: UrineScenarioId
): UrineCfuOption[] {
  const order = URINE_ORDERS[orderId];
  const n = getActualColonyCount(orderId, scenarioId);
  const correctCfu = calculateUrineCfuPerMl(n, order.loopVolumeUl);
  const wrongFactorLoop: 1 | 10 = order.loopVolumeUl === 1 ? 10 : 1;
  const factorDistractorCfu = calculateUrineCfuPerMl(n, wrongFactorLoop);

  const highDistractor =
    order.loopVolumeUl === 1 ? correctCfu * 10 : Math.max(1000, Math.round(correctCfu / 10));
  const rawCountDistractor = n * 10;

  // Deterministic, sorted ascending so the correct option isn't always first
  const candidates: UrineCfuOption[] = [
    {
      id: 'cfu-correct',
      valueCfuMl: correctCfu,
      label: {
        ar: formatScientificCfu(correctCfu),
        en: formatScientificCfu(correctCfu),
      },
      isCorrect: true,
      isFactorDistractor: false,
    },
    {
      id: 'cfu-factor-distractor',
      valueCfuMl: factorDistractorCfu,
      label: {
        ar: formatScientificCfu(factorDistractorCfu),
        en: formatScientificCfu(factorDistractorCfu),
      },
      isCorrect: false,
      isFactorDistractor: true,
    },
    {
      id: 'cfu-alt-high',
      valueCfuMl: highDistractor === correctCfu || highDistractor === factorDistractorCfu
        ? correctCfu * 2
        : highDistractor,
      label: {
        ar: formatScientificCfu(
          highDistractor === correctCfu || highDistractor === factorDistractorCfu
            ? correctCfu * 2
            : highDistractor
        ),
        en: formatScientificCfu(
          highDistractor === correctCfu || highDistractor === factorDistractorCfu
            ? correctCfu * 2
            : highDistractor
        ),
      },
      isCorrect: false,
      isFactorDistractor: false,
    },
    {
      id: 'cfu-raw-error',
      valueCfuMl:
        rawCountDistractor === correctCfu || rawCountDistractor === factorDistractorCfu
          ? Math.max(100, Math.round(correctCfu / 2))
          : rawCountDistractor,
      label: {
        ar: formatScientificCfu(
          rawCountDistractor === correctCfu || rawCountDistractor === factorDistractorCfu
            ? Math.max(100, Math.round(correctCfu / 2))
            : rawCountDistractor
        ),
        en: formatScientificCfu(
          rawCountDistractor === correctCfu || rawCountDistractor === factorDistractorCfu
            ? Math.max(100, Math.round(correctCfu / 2))
            : rawCountDistractor
        ),
      },
      isCorrect: false,
      isFactorDistractor: false,
    },
  ];

  return candidates.sort((a, b) => a.valueCfuMl - b.valueCfuMl);
}

/**
 * Deterministic generator for realistic CLED Agar colonies along the quantitative
 * center-line + cross-streak pattern (no swarming on Proteus!).
 */
export function generateCledColonies(
  scenarioId: UrineScenarioId,
  orderId: UrineOrderId
): UrineColonySpec[] {
  const actualN = getActualColonyCount(orderId, scenarioId);
  // Render exact count for scant growth (4–5), and a crisp visually countable cluster
  // (up to 48 distinct colonies distributed over the quantitative streak pattern) for heavy plates
  const visualCount = actualN <= 12 ? actualN : Math.min(48, Math.round(actualN / 3));

  let seed =
    (scenarioId === 'uti-ecoli'
      ? 101
      : scenarioId === 'uti-proteus'
      ? 209
      : scenarioId === 'mixed-contamination'
      ? 317
      : 433) + (orderId === 'midstream-1ul' ? 17 : 53);

  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const colonies: UrineColonySpec[] = [];
  const mixedKinds: UrineColonySpec['kind'][] = [
    'ecoli-yellow',
    'proteus-blue',
    'staph-white',
    'enterococcus-tiny',
  ];

  for (let i = 0; i < visualCount; i++) {
    // Place colonies organically across the quantitative cross-streak bands inside circle r <= 0.78
    let nx = 0;
    let ny = 0;
    for (let attempt = 0; attempt < 24; attempt++) {
      const a = nextRand() * Math.PI * 2;
      const rad = Math.sqrt(nextRand()) * 0.76;
      nx = Number((Math.cos(a) * rad).toFixed(3));
      ny = Number((Math.sin(a) * rad).toFixed(3));
      const tooClose = colonies.some((c) => Math.hypot(c.nx - nx, c.ny - ny) < 0.125);
      if (!tooClose) break;
    }

    let kind: UrineColonySpec['kind'] = 'ecoli-yellow';
    if (scenarioId === 'uti-ecoli') {
      kind = 'ecoli-yellow';
    } else if (scenarioId === 'uti-proteus') {
      kind = 'proteus-blue';
    } else if (scenarioId === 'mixed-contamination') {
      kind = mixedKinds[i % mixedKinds.length];
    } else {
      kind = i % 2 === 0 ? 'staph-white' : 'enterococcus-tiny';
    }

    const baseR =
      kind === 'ecoli-yellow'
        ? 4.6
        : kind === 'proteus-blue'
        ? 4.2
        : kind === 'staph-white'
        ? 3.6
        : 2.8;

    colonies.push({
      id: `cled-col-${i + 1}`,
      nx,
      ny,
      radiusPx: Number((baseR + nextRand() * 1.1).toFixed(2)),
      kind,
    });
  }

  return colonies;
}

export function markCledPlateInspected(state: UrineCultureState): UrineCultureState {
  if (state.plateInspected) return state;
  return { ...state, plateInspected: true };
}

export function toggleTappedColony(
  state: UrineCultureState,
  colonyId: string
): UrineCultureState {
  const exists = state.tappedColonyIds.includes(colonyId);
  const nextIds = exists
    ? state.tappedColonyIds.filter((id) => id !== colonyId)
    : [...state.tappedColonyIds, colonyId];
  return {
    ...state,
    plateInspected: true,
    tappedColonyIds: nextIds,
  };
}

export function selectUrineMorphology(
  state: UrineCultureState,
  choice: UrineMorphologyChoice
): UrineCultureState {
  if (state.submitted) return state;
  return { ...state, selectedMorphology: choice };
}

export function selectUrineCfuOption(
  state: UrineCultureState,
  optionId: string
): UrineCultureState {
  if (state.submitted) return state;
  return { ...state, selectedCfuOptionId: optionId };
}

export function selectUrineVerdict(
  state: UrineCultureState,
  choice: UrineClinicalVerdictChoice
): UrineCultureState {
  if (state.submitted) return state;
  return { ...state, selectedVerdict: choice };
}

export function evaluateUrineCultureReport(state: UrineCultureState): {
  next: UrineCultureState;
  evaluation: UrineCultureEvaluation;
} {
  const order = URINE_ORDERS[state.orderId];
  const scenario = URINE_SCENARIOS[state.scenarioId];
  const actualColonyCount = getActualColonyCount(state.orderId, state.scenarioId);
  const actualCfuMl = calculateUrineCfuPerMl(actualColonyCount, order.loopVolumeUl);
  const options = buildCfuOptions(state.orderId, state.scenarioId);
  const chosenOption = options.find((o) => o.id === state.selectedCfuOptionId) ?? null;

  const morphologyCorrect = state.selectedMorphology === scenario.expectedMorphology;
  const cfuMathCorrect = chosenOption?.isCorrect === true;
  const pickedFactorDistractor = chosenOption?.isFactorDistractor === true;
  const verdictCorrect = state.selectedVerdict === scenario.expectedVerdict;

  let violations = [...state.violations];
  if (pickedFactorDistractor) {
    violations = addViolationOnce(violations, {
      code: 'WRONG_FACTOR_MATH',
      points: 15,
      label: {
        ar:
          order.loopVolumeUl === 1
            ? 'خطأ معامل الضرب 10×: لوب 1 µL يُضرب في ×1,000 وليس ×100!'
            : 'خطأ معامل الضرب 10×: لوب 10 µL يُضرب في ×100 وليس ×1,000!',
        en:
          order.loopVolumeUl === 1
            ? '10× Loop Factor Error: A 1 µL loop multiplies colonies by ×1,000, not ×100!'
            : '10× Loop Factor Error: A 10 µL loop multiplies colonies by ×100, not ×1,000!',
      },
    });
  }

  let score = 100;
  if (!morphologyCorrect) score -= 22;
  if (!cfuMathCorrect) score -= 25;
  if (!verdictCorrect) score -= 35;
  for (const v of violations) {
    score -= v.points;
  }
  score = Math.max(0, Math.min(100, score));

  const passed = verdictCorrect && cfuMathCorrect && score >= 65;

  return {
    next: { ...state, submitted: true, violations },
    evaluation: {
      passed,
      score,
      morphologyCorrect,
      cfuMathCorrect,
      verdictCorrect,
      pickedFactorDistractor,
      actualColonyCount,
      actualCfuMl,
      expectedMorphology: scenario.expectedMorphology,
      expectedVerdict: scenario.expectedVerdict,
      violations,
    },
  };
}

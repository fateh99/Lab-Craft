export type Bod5MatrixId = 'treated-effluent' | 'industrial-wastewater';

export type Bod5SceneId = 'prep' | 'incubate' | 'verdict';

export type Bod5ScenarioId =
  | 'valid-pass'
  | 'valid-fail-pollution'
  | 'invalid-depleted'
  | 'invalid-insufficient'
  | 'invalid-blank';

export type Bod5VerdictId = 'pass' | 'fail' | 'invalid';

export type Bod5InvalidReason =
  | 'blank-contaminated'
  | 'oxygen-depleted'
  | 'insufficient-depletion'
  | null;

export type Bod5MistakeCode =
  | 'skipped-ph-check'
  | 'skipped-ph-neutralization'
  | 'sample-in-blank'
  | 'air-bubble-trapped'
  | 'incubated-without-do1'
  | 'incubated-without-water-seal'
  | 'incubated-without-cap'
  | 'dial-without-dark-door';

export interface BilingualText {
  ar: string;
  en: string;
}

export interface Bod5MatrixConfig {
  id: Bod5MatrixId;
  title: BilingualText;
  subtitle: BilingualText;
  sampleLabel: BilingualText;
  sampleVolumeMl: number;
  bottleVolumeMl: number;
  dilutionFraction: number;
  dischargeLimitMgL: number;
  initialPh: number;
  neutralizerFormula: 'H₂SO₄' | 'NaOH';
  neutralizerName: BilingualText;
  typicalRangeLabel: BilingualText;
  scenarioPool: Bod5ScenarioId[];
}

export interface Bod5ValidityAudit {
  blankDepletion: number;
  sampleDepletion: number;
  residualDo5: number;
  blankOk: boolean;
  depletionOk: boolean;
  residualOk: boolean;
  isValid: boolean;
  invalidReason: Bod5InvalidReason;
}

export interface Bod5CalcOption {
  id: string;
  label: BilingualText;
  numericValue: number | null;
  isCorrect: boolean;
  isMissingPDistractor?: boolean;
}

export interface Bod5Scenario {
  id: Bod5ScenarioId;
  matrixId: Bod5MatrixId;
  sampleVolumeMl: number;
  bottleVolumeMl: number;
  dilutionFraction: number;
  dischargeLimitMgL: number;
  blankDo1: number;
  blankDo5: number;
  sampleDo1: number;
  sampleDo5: number;
  audit: Bod5ValidityAudit;
  calculatedBod5MgL: number;
  expectedVerdict: Bod5VerdictId;
  calcOptions: Bod5CalcOption[];
  summary: BilingualText;
}

export interface Bod5Scene1State {
  phChecked: boolean;
  currentPh: number;
  phNeutralized: boolean;
  sampleDispensed: boolean;
  sampleFillPct: number;
  blankFillPct: number;
  sampleHasAirBubble: boolean;
  blankHasAirBubble: boolean;
  sampleStoppered: boolean;
  blankStoppered: boolean;
  mistakes: Bod5MistakeCode[];
}

export interface Bod5Scene2State {
  blankStopperRemoved: boolean;
  sampleStopperRemoved: boolean;
  blankDo1Measured: boolean;
  sampleDo1Measured: boolean;
  blankStopperReseated: boolean;
  sampleStopperReseated: boolean;
  blankWaterSealPct: number;
  sampleWaterSealPct: number;
  blankCapOn: boolean;
  sampleCapOn: boolean;
  blankInIncubator: boolean;
  sampleInIncubator: boolean;
  incubatorDoorClosed: boolean;
  incubationDay: number;
  mistakes: Bod5MistakeCode[];
}

export interface Bod5Scene3State {
  blankUncapped: boolean;
  sampleUncapped: boolean;
  blankDo5Measured: boolean;
  sampleDo5Measured: boolean;
  selectedValidity: 'valid' | 'invalid' | null;
  selectedBodOptionId: string | null;
  selectedVerdict: Bod5VerdictId | null;
  submitted: boolean;
}

export interface Bod5EvaluationResult {
  score: number;
  passed: boolean;
  validityCorrect: boolean;
  calculationCorrect: boolean;
  verdictCorrect: boolean;
  missedDilutionFactor: boolean;
  mistakeCount: number;
  deductions: { code: string; points: number; label: BilingualText }[];
}

export const BOD5_BOTTLE_VOLUME_ML = 300;
export const BOD5_DISCHARGE_LIMIT_MG_L = 30;
export const BOD5_PH_MIN = 6.7;
export const BOD5_PH_MAX = 7.3;
export const BOD5_TARGET_PH = 7.0;
export const BOD5_MAX_BLANK_DEPLETION = 0.2;
export const BOD5_MIN_SAMPLE_DEPLETION = 2.0;
export const BOD5_MIN_RESIDUAL_DO = 1.0;

export const BOD5_MATRICES: Record<Bod5MatrixId, Bod5MatrixConfig> = {
  'treated-effluent': {
    id: 'treated-effluent',
    title: {
      ar: 'مياه معالَجة أو نهرية — حمل عضوي منخفض',
      en: 'Treated Wastewater Effluent / River Water',
    },
    subtitle: {
      ar: 'تخفيف معتدل (Vₛ = 60 mL → P = 0.20) • حد التصريف البيئي ≤ 30 mg/L',
      en: 'Moderate dilution (Vₛ = 60 mL → P = 0.20) • Discharge limit ≤ 30 mg/L',
    },
    sampleLabel: {
      ar: 'عينة مياه صرف معالَجة (نهاية المحطة)',
      en: 'Secondary Treated Effluent Sample',
    },
    sampleVolumeMl: 60,
    bottleVolumeMl: BOD5_BOTTLE_VOLUME_ML,
    dilutionFraction: 0.2,
    dischargeLimitMgL: BOD5_DISCHARGE_LIMIT_MG_L,
    initialPh: 8.6,
    neutralizerFormula: 'H₂SO₄',
    neutralizerName: {
      ar: 'محلول معادِلة حمضي (H₂SO₄ 1N)',
      en: 'Acid Neutralizer (1N H₂SO₄)',
    },
    typicalRangeLabel: {
      ar: 'مياه نهرية نقية < 5 mg/L • صرف معالَج ≤ 30 mg/L',
      en: 'Clean river < 5 mg/L • Treated effluent ≤ 30 mg/L',
    },
    scenarioPool: [
      'valid-pass',
      'valid-fail-pollution',
      'invalid-depleted',
      'invalid-insufficient',
      'invalid-blank',
    ],
  },
  'industrial-wastewater': {
    id: 'industrial-wastewater',
    title: {
      ar: 'مياه صرف صناعي أو منزلي — حمل عضوي مرتفع',
      en: 'Industrial / Municipal Wastewater (High Load)',
    },
    subtitle: {
      ar: 'تخفيف عالٍ (Vₛ = 6 mL → P = 0.02) • صرف منزلي 150–350 mg/L • صناعي > 300 mg/L',
      en: 'High dilution (Vₛ = 6 mL → P = 0.02) • Municipal 150–350 mg/L • Industrial > 300 mg/L',
    },
    sampleLabel: {
      ar: 'عينة صرف صناعي خام (قبل المعالجة)',
      en: 'Raw Industrial Wastewater Sample',
    },
    sampleVolumeMl: 6,
    bottleVolumeMl: BOD5_BOTTLE_VOLUME_ML,
    dilutionFraction: 0.02,
    dischargeLimitMgL: BOD5_DISCHARGE_LIMIT_MG_L,
    initialPh: 5.6,
    neutralizerFormula: 'NaOH',
    neutralizerName: {
      ar: 'محلول معادِلة قلوي (NaOH 1N)',
      en: 'Alkali Neutralizer (1N NaOH)',
    },
    typicalRangeLabel: {
      ar: 'صرف منزلي خام 150–350 mg/L • صرف صناعي > 300 mg/L',
      en: 'Raw municipal 150–350 mg/L • Industrial > 300 mg/L',
    },
    scenarioPool: [
      'valid-fail-pollution',
      'invalid-depleted',
      'invalid-insufficient',
      'invalid-blank',
    ],
  },
};

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Computes decimal volumetric dilution fraction P = V_sample / V_bottle (default 300 mL).
 */
export function calculateDilutionFraction(
  sampleVolumeMl: number,
  bottleVolumeMl: number = BOD5_BOTTLE_VOLUME_ML
): number {
  if (bottleVolumeMl <= 0 || sampleVolumeMl <= 0) return 0;
  return Math.round((sampleVolumeMl / bottleVolumeMl) * 10000) / 10000;
}

/**
 * Unseeded APHA 5210B / ISO 5815-1 BOD₅ equation:
 * BOD₅ (mg/L) = (DO₁ - DO₅) / P
 */
export function calculateBod5MgL(
  do1: number,
  do5: number,
  dilutionFraction: number
): number {
  if (dilutionFraction <= 0) return 0;
  return round1(Math.max(0, do1 - do5) / dilutionFraction);
}

/**
 * Evaluates the 3 mandatory APHA 5210B quality-control validity gates.
 */
export function auditBod5Validity(params: {
  blankDo1: number;
  blankDo5: number;
  sampleDo1: number;
  sampleDo5: number;
}): Bod5ValidityAudit {
  const blankDepletion = round2(params.blankDo1 - params.blankDo5);
  const sampleDepletion = round2(params.sampleDo1 - params.sampleDo5);
  const residualDo5 = round2(params.sampleDo5);

  const blankOk = blankDepletion <= BOD5_MAX_BLANK_DEPLETION && blankDepletion >= -0.05;
  const depletionOk = sampleDepletion >= BOD5_MIN_SAMPLE_DEPLETION;
  const residualOk = residualDo5 >= BOD5_MIN_RESIDUAL_DO;
  const isValid = blankOk && depletionOk && residualOk;

  let invalidReason: Bod5InvalidReason = null;
  if (!blankOk) {
    invalidReason = 'blank-contaminated';
  } else if (!residualOk) {
    invalidReason = 'oxygen-depleted';
  } else if (!depletionOk) {
    invalidReason = 'insufficient-depletion';
  }

  return {
    blankDepletion,
    sampleDepletion,
    residualDo5,
    blankOk,
    depletionOk,
    residualOk,
    isValid,
    invalidReason,
  };
}

export function isPhNeutral(ph: number): boolean {
  return ph >= BOD5_PH_MIN && ph <= BOD5_PH_MAX;
}

function buildCalcOptions(
  do1: number,
  do5: number,
  P: number,
  audit: Bod5ValidityAudit
): Bod5CalcOption[] {
  const rawDelta = round1(Math.max(0, do1 - do5));
  const exactBod = calculateBod5MgL(do1, do5, P);
  const multipliedWrong = round1(rawDelta * P);
  const halfWrong = round1(exactBod * 0.5);
  const doubleWrong = round1(exactBod * 1.5);

  if (!audit.isValid) {
    return [
      {
        id: 'opt-unreportable',
        label: {
          ar: 'لا تُقرَّر قيمة BOD₅ — اختبار غير صالح (يُعاد بتخفيف أو ماء تخفيف سليم)',
          en: 'Do not report BOD₅ — Invalid QC run (repeat with proper dilution / blank)',
        },
        numericValue: null,
        isCorrect: true,
      },
      {
        id: 'opt-naive-formula',
        label: {
          ar: `${exactBod.toFixed(1)} mg/L (تجاهل خرق شرط الصلاحية)`,
          en: `${exactBod.toFixed(1)} mg/L (ignoring failed validity gate)`,
        },
        numericValue: exactBod,
        isCorrect: false,
      },
      {
        id: 'opt-missing-p',
        label: {
          ar: `${rawDelta.toFixed(1)} mg/L (بدون القسمة على P)`,
          en: `${rawDelta.toFixed(1)} mg/L (without dividing by P)`,
        },
        numericValue: rawDelta,
        isCorrect: false,
        isMissingPDistractor: true,
      },
      {
        id: 'opt-zero',
        label: {
          ar: '0.0 mg/L (اعتبار النتيجة صفراً)',
          en: '0.0 mg/L (report as zero)',
        },
        numericValue: 0,
        isCorrect: false,
      },
    ];
  }

  // Build 4 distinct numeric options including exact BOD5 and the classic missing-P distractor
  const options: Bod5CalcOption[] = [
    {
      id: 'opt-correct',
      label: {
        ar: `${exactBod.toFixed(1)} mg/L`,
        en: `${exactBod.toFixed(1)} mg/L`,
      },
      numericValue: exactBod,
      isCorrect: true,
    },
    {
      id: 'opt-missing-p',
      label: {
        ar: `${rawDelta.toFixed(1)} mg/L`,
        en: `${rawDelta.toFixed(1)} mg/L`,
      },
      numericValue: rawDelta,
      isCorrect: false,
      isMissingPDistractor: true,
    },
    {
      id: 'opt-mul-p',
      label: {
        ar: `${Math.max(0.2, multipliedWrong).toFixed(1)} mg/L`,
        en: `${Math.max(0.2, multipliedWrong).toFixed(1)} mg/L`,
      },
      numericValue: Math.max(0.2, multipliedWrong),
      isCorrect: false,
    },
    {
      id: 'opt-alt',
      label: {
        ar: `${(halfWrong !== rawDelta && halfWrong !== exactBod ? halfWrong : doubleWrong).toFixed(1)} mg/L`,
        en: `${(halfWrong !== rawDelta && halfWrong !== exactBod ? halfWrong : doubleWrong).toFixed(1)} mg/L`,
      },
      numericValue:
        halfWrong !== rawDelta && halfWrong !== exactBod ? halfWrong : doubleWrong,
      isCorrect: false,
    },
  ];

  // Deterministic ordering by numeric value so correct option isn't always first
  return options.sort((a, b) => (a.numericValue ?? 0) - (b.numericValue ?? 0));
}

export function buildBod5Scenario(
  matrixId: Bod5MatrixId,
  scenarioId: Bod5ScenarioId
): Bod5Scenario {
  const cfg = BOD5_MATRICES[matrixId];
  let sampleVolumeMl = cfg.sampleVolumeMl;
  let P = calculateDilutionFraction(sampleVolumeMl, cfg.bottleVolumeMl);

  let blankDo1 = 8.6;
  let blankDo5 = 8.5;
  let sampleDo1 = 8.6;
  let sampleDo5 = 5.0;

  if (matrixId === 'treated-effluent') {
    // V_s = 60 mL -> P = 0.20, limit <= 30 mg/L
    switch (scenarioId) {
      case 'valid-pass':
        blankDo1 = 8.6;
        blankDo5 = 8.5; // delta 0.1 <= 0.2
        sampleDo1 = 8.6;
        sampleDo5 = 5.0; // delta 3.6 >= 2.0, DO5 5.0 >= 1.0 -> BOD5 = 18.0 mg/L <= 30
        break;
      case 'valid-fail-pollution':
        blankDo1 = 8.7;
        blankDo5 = 8.6; // delta 0.1 <= 0.2
        sampleDo1 = 8.8;
        sampleDo5 = 1.6; // delta 7.2 >= 2.0, DO5 1.6 >= 1.0 -> BOD5 = 36.0 mg/L > 30
        break;
      case 'invalid-depleted':
        blankDo1 = 8.6;
        blankDo5 = 8.5;
        sampleDo1 = 8.5;
        sampleDo5 = 0.4; // DO5 < 1.0 mg/L -> depleted!
        break;
      case 'invalid-insufficient':
        blankDo1 = 8.6;
        blankDo5 = 8.5;
        sampleDo1 = 8.6;
        sampleDo5 = 7.3; // delta 1.3 < 2.0 mg/L -> insufficient depletion!
        break;
      case 'invalid-blank':
        blankDo1 = 8.7;
        blankDo5 = 8.1; // delta 0.6 > 0.2 mg/L -> blank contaminated!
        sampleDo1 = 8.5;
        sampleDo5 = 4.5;
        break;
    }
  } else {
    // industrial-wastewater: V_s = 6 mL -> P = 0.02, discharge limit <= 30 mg/L
    switch (scenarioId) {
      case 'valid-pass':
        // Edge fallback if explicitly requested: use V_s = 60 mL (P = 0.20) so a compliant run is mathematically valid
        sampleVolumeMl = 60;
        P = calculateDilutionFraction(sampleVolumeMl, cfg.bottleVolumeMl);
        blankDo1 = 8.6;
        blankDo5 = 8.5;
        sampleDo1 = 8.5;
        sampleDo5 = 4.9; // delta 3.6 -> 18.0 mg/L
        break;
      case 'valid-fail-pollution':
        blankDo1 = 8.6;
        blankDo5 = 8.5; // delta 0.1 <= 0.2
        sampleDo1 = 8.8;
        sampleDo5 = 1.6; // delta 7.2 >= 2.0, DO5 1.6 >= 1.0 -> BOD5 = 360.0 mg/L > 30
        break;
      case 'invalid-depleted':
        blankDo1 = 8.5;
        blankDo5 = 8.4;
        sampleDo1 = 8.4;
        sampleDo5 = 0.3; // DO5 < 1.0 mg/L -> oxygen exhausted!
        break;
      case 'invalid-insufficient':
        blankDo1 = 8.6;
        blankDo5 = 8.5;
        sampleDo1 = 8.5;
        sampleDo5 = 7.1; // delta 1.4 < 2.0 mg/L -> over-diluted!
        break;
      case 'invalid-blank':
        blankDo1 = 8.7;
        blankDo5 = 8.2; // delta 0.5 > 0.2 mg/L -> contaminated dilution water!
        sampleDo1 = 8.5;
        sampleDo5 = 3.7;
        break;
    }
  }

  const audit = auditBod5Validity({
    blankDo1,
    blankDo5,
    sampleDo1,
    sampleDo5,
  });
  const calculatedBod5MgL = calculateBod5MgL(sampleDo1, sampleDo5, P);

  const expectedVerdict: Bod5VerdictId = !audit.isValid
    ? 'invalid'
    : calculatedBod5MgL <= cfg.dischargeLimitMgL
      ? 'pass'
      : 'fail';

  const summary = buildScenarioSummary(expectedVerdict, audit, calculatedBod5MgL, cfg.dischargeLimitMgL);

  return {
    id: scenarioId,
    matrixId,
    sampleVolumeMl,
    bottleVolumeMl: cfg.bottleVolumeMl,
    dilutionFraction: P,
    dischargeLimitMgL: cfg.dischargeLimitMgL,
    blankDo1,
    blankDo5,
    sampleDo1,
    sampleDo5,
    audit,
    calculatedBod5MgL,
    expectedVerdict,
    calcOptions: buildCalcOptions(sampleDo1, sampleDo5, P, audit),
    summary,
  };
}

export function rebuildBod5ScenarioWithReadings(
  base: Bod5Scenario,
  readings: {
    blankDo1: number;
    blankDo5: number;
    sampleDo1: number;
    sampleDo5: number;
  }
): Bod5Scenario {
  const audit = auditBod5Validity(readings);
  const calculatedBod5MgL = calculateBod5MgL(
    readings.sampleDo1,
    readings.sampleDo5,
    base.dilutionFraction
  );
  const expectedVerdict: Bod5VerdictId = !audit.isValid
    ? 'invalid'
    : calculatedBod5MgL <= base.dischargeLimitMgL
      ? 'pass'
      : 'fail';
  const summary = buildScenarioSummary(
    expectedVerdict,
    audit,
    calculatedBod5MgL,
    base.dischargeLimitMgL
  );
  return {
    ...base,
    ...readings,
    audit,
    calculatedBod5MgL,
    expectedVerdict,
    calcOptions: buildCalcOptions(
      readings.sampleDo1,
      readings.sampleDo5,
      base.dilutionFraction,
      audit
    ),
    summary,
  };
}

function buildScenarioSummary(
  verdict: Bod5VerdictId,
  audit: Bod5ValidityAudit,
  bod5: number,
  limit: number
): BilingualText {
  if (verdict === 'pass') {
    return {
      ar: `استوفى الاختبار جميع شروط صلاحية APHA 5210B، وبلغت قيمة BOD₅ (${bod5.toFixed(1)} mg/L) ضمن حد التصريف البيئي (≤ ${limit} mg/L).`,
      en: `All three APHA 5210B validity criteria passed, and BOD₅ (${bod5.toFixed(1)} mg/L) complies with the environmental discharge limit (≤ ${limit} mg/L).`,
    };
  }
  if (verdict === 'fail') {
    return {
      ar: `الاختبار صالح إحصائياً، لكن قيمة BOD₅ (${bod5.toFixed(1)} mg/L) تتجاوز حد التصريف البيئي (≤ ${limit} mg/L) مما يشير إلى حمل عضوي مرتفع.`,
      en: `The QC run is valid, but BOD₅ (${bod5.toFixed(1)} mg/L) strongly exceeds the environmental discharge limit (≤ ${limit} mg/L), indicating high organic pollution.`,
    };
  }
  if (audit.invalidReason === 'blank-contaminated') {
    return {
      ar: `الاختبار غير صالح: استهلاك الأكسجين في الشاهد (${audit.blankDepletion.toFixed(2)} mg/L) تجاوز 0.20 mg/L، ما يدل على تلوث ماء التخفيف أو القوارير.`,
      en: `Invalid run: dilution water blank depletion (${audit.blankDepletion.toFixed(2)} mg/L) exceeded 0.20 mg/L, indicating contaminated dilution water or glassware.`,
    };
  }
  if (audit.invalidReason === 'oxygen-depleted') {
    return {
      ar: `الاختبار غير صالح: الأكسجين المتبقي DO₅ (${audit.residualDo5.toFixed(1)} mg/L) أقل من 1.0 mg/L (نضوب الأكسجين) — يجب الإعادة بتخفيف أعلى (حجم عينة أصغر).`,
      en: `Invalid run: residual DO₅ (${audit.residualDo5.toFixed(1)} mg/L) fell below 1.0 mg/L (oxygen depleted) — repeat using a higher dilution (smaller sample volume).`,
    };
  }
  return {
    ar: `الاختبار غير صالح: النقص في الأكسجين (${audit.sampleDepletion.toFixed(1)} mg/L) أقل من 2.0 mg/L — يجب الإعادة بتخفيف أقل (حجم عينة أكبر).`,
    en: `Invalid run: DO depletion (${audit.sampleDepletion.toFixed(1)} mg/L) was below 2.0 mg/L — repeat using a lower dilution (larger sample volume).`,
  };
}

export function pickRandomBod5Scenario(
  matrixId: Bod5MatrixId,
  rng: () => number = Math.random
): Bod5Scenario {
  const pool = BOD5_MATRICES[matrixId].scenarioPool;
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return buildBod5Scenario(matrixId, pool[idx]);
}

// ---------------------------------------------------------------------------
// Scene 1 Pure State Machine: pH Check, Neutralization, Sample & Siphon Fill
// ---------------------------------------------------------------------------

export function createInitialScene1State(matrixId: Bod5MatrixId): Bod5Scene1State {
  const cfg = BOD5_MATRICES[matrixId];
  return {
    phChecked: false,
    currentPh: cfg.initialPh,
    phNeutralized: isPhNeutral(cfg.initialPh),
    sampleDispensed: false,
    sampleFillPct: 0,
    blankFillPct: 0,
    sampleHasAirBubble: false,
    blankHasAirBubble: false,
    sampleStoppered: false,
    blankStoppered: false,
    mistakes: [],
  };
}

function appendUniqueMistake(
  mistakes: Bod5MistakeCode[],
  code: Bod5MistakeCode
): Bod5MistakeCode[] {
  return mistakes.includes(code) ? mistakes : [...mistakes, code];
}

export function checkSamplePh(state: Bod5Scene1State): Bod5Scene1State {
  return {
    ...state,
    phChecked: true,
  };
}

export function applyNeutralizerDrop(
  state: Bod5Scene1State,
  matrixId: Bod5MatrixId,
  stepDelta = 0.4
): Bod5Scene1State {
  const cfg = BOD5_MATRICES[matrixId];
  const direction = cfg.initialPh > BOD5_TARGET_PH ? -1 : 1;
  const nextPhRaw = state.currentPh + direction * Math.abs(stepDelta);
  const clampedPh =
    direction < 0
      ? Math.max(BOD5_TARGET_PH, round1(nextPhRaw))
      : Math.min(BOD5_TARGET_PH, round1(nextPhRaw));
  return {
    ...state,
    phChecked: true,
    currentPh: clampedPh,
    phNeutralized: isPhNeutral(clampedPh),
  };
}

export function dispenseSampleToBottle(
  state: Bod5Scene1State,
  targetBottle: 'sample' | 'blank'
): { nextState: Bod5Scene1State; alert: Bod5MistakeCode | null } {
  if (targetBottle === 'blank') {
    return {
      nextState: {
        ...state,
        mistakes: appendUniqueMistake(state.mistakes, 'sample-in-blank'),
      },
      alert: 'sample-in-blank',
    };
  }

  let mistakes = state.mistakes;
  let alert: Bod5MistakeCode | null = null;
  if (!state.phChecked) {
    mistakes = appendUniqueMistake(mistakes, 'skipped-ph-check');
    alert = 'skipped-ph-check';
  } else if (!state.phNeutralized) {
    mistakes = appendUniqueMistake(mistakes, 'skipped-ph-neutralization');
    alert = 'skipped-ph-neutralization';
  }

  return {
    nextState: {
      ...state,
      sampleDispensed: true,
      sampleFillPct: Math.max(state.sampleFillPct, 22),
      mistakes,
    },
    alert,
  };
}

export function advanceBottleSiphonFill(
  state: Bod5Scene1State,
  targetBottle: 'sample' | 'blank',
  deltaPct: number
): Bod5Scene1State {
  if (targetBottle === 'sample') {
    const nextPct = Math.min(100, Math.max(state.sampleFillPct, state.sampleFillPct + deltaPct));
    return {
      ...state,
      sampleFillPct: nextPct,
      sampleHasAirBubble: nextPct >= 99 ? false : state.sampleHasAirBubble,
    };
  }
  const nextPct = Math.min(100, Math.max(state.blankFillPct, state.blankFillPct + deltaPct));
  return {
    ...state,
    blankFillPct: nextPct,
    blankHasAirBubble: nextPct >= 99 ? false : state.blankHasAirBubble,
  };
}

/**
 * Triggered when user releases the siphon before the neck rim (60%..97%) —
 * traps an air pocket under the glass stopper per APHA 5210B mistake physics.
 */
export function releaseBottleSiphon(
  state: Bod5Scene1State,
  targetBottle: 'sample' | 'blank',
  realisticMode = false
): { nextState: Bod5Scene1State; airBubbleAlert: boolean } {
  const fill = targetBottle === 'sample' ? state.sampleFillPct : state.blankFillPct;
  if (fill >= 55 && fill < 98) {
    const mistakes = appendUniqueMistake(state.mistakes, 'air-bubble-trapped');
    return {
      nextState:
        targetBottle === 'sample'
          ? {
              ...state,
              sampleHasAirBubble: true,
              sampleStoppered: realisticMode ? true : state.sampleStoppered,
              mistakes,
            }
          : {
              ...state,
              blankHasAirBubble: true,
              blankStoppered: realisticMode ? true : state.blankStoppered,
              mistakes,
            },
      airBubbleAlert: true,
    };
  }
  if (fill >= 98) {
    return {
      nextState:
        targetBottle === 'sample'
          ? { ...state, sampleFillPct: 100, sampleHasAirBubble: false, sampleStoppered: true }
          : { ...state, blankFillPct: 100, blankHasAirBubble: false, blankStoppered: true },
      airBubbleAlert: false,
    };
  }
  return { nextState: state, airBubbleAlert: false };
}

export function isScene1Complete(
  state: Bod5Scene1State,
  realisticMode = false
): boolean {
  if (realisticMode) {
    return (
      state.sampleDispensed &&
      state.sampleFillPct >= 55 &&
      state.blankFillPct >= 55 &&
      state.sampleStoppered &&
      state.blankStoppered
    );
  }
  return (
    state.sampleDispensed &&
    state.sampleFillPct >= 99 &&
    state.blankFillPct >= 99 &&
    !state.sampleHasAirBubble &&
    !state.blankHasAirBubble &&
    state.sampleStoppered &&
    state.blankStoppered
  );
}

// ---------------------------------------------------------------------------
// Scene 2 Pure State Machine: DO1, Water Seal, Cap, Dark 20°C Incubator & Dial
// ---------------------------------------------------------------------------

export function createInitialScene2State(): Bod5Scene2State {
  return {
    blankStopperRemoved: false,
    sampleStopperRemoved: false,
    blankDo1Measured: false,
    sampleDo1Measured: false,
    blankStopperReseated: false,
    sampleStopperReseated: false,
    blankWaterSealPct: 0,
    sampleWaterSealPct: 0,
    blankCapOn: false,
    sampleCapOn: false,
    blankInIncubator: false,
    sampleInIncubator: false,
    incubatorDoorClosed: false,
    incubationDay: 0,
    mistakes: [],
  };
}

export function removeBottleStopper(
  state: Bod5Scene2State,
  bottle: 'blank' | 'sample'
): Bod5Scene2State {
  return bottle === 'blank'
    ? { ...state, blankStopperRemoved: true }
    : { ...state, sampleStopperRemoved: true };
}

export function lockInitialDo1(
  state: Bod5Scene2State,
  bottle: 'blank' | 'sample'
): Bod5Scene2State {
  if (bottle === 'blank') {
    return {
      ...state,
      blankStopperRemoved: true,
      blankDo1Measured: true,
    };
  }
  return {
    ...state,
    sampleStopperRemoved: true,
    sampleDo1Measured: true,
  };
}

export function reseatBottleStopper(
  state: Bod5Scene2State,
  bottle: 'blank' | 'sample'
): Bod5Scene2State {
  if (bottle === 'blank') {
    if (!state.blankDo1Measured) return state;
    return { ...state, blankStopperReseated: true };
  }
  if (!state.sampleDo1Measured) return state;
  return { ...state, sampleStopperReseated: true };
}

export function advanceWaterSeal(
  state: Bod5Scene2State,
  bottle: 'blank' | 'sample',
  deltaPct: number
): Bod5Scene2State {
  if (bottle === 'blank') {
    if (!state.blankStopperReseated) return state;
    return {
      ...state,
      blankWaterSealPct: Math.min(100, state.blankWaterSealPct + deltaPct),
    };
  }
  if (!state.sampleStopperReseated) return state;
  return {
    ...state,
    sampleWaterSealPct: Math.min(100, state.sampleWaterSealPct + deltaPct),
  };
}

export function placeEvaporationCap(
  state: Bod5Scene2State,
  bottle: 'blank' | 'sample',
  realisticMode = false
): { nextState: Bod5Scene2State; alert: Bod5MistakeCode | null } {
  const sealPct = bottle === 'blank' ? state.blankWaterSealPct : state.sampleWaterSealPct;
  const reseated = bottle === 'blank' ? state.blankStopperReseated : state.sampleStopperReseated;
  if (!reseated && !realisticMode) {
    return { nextState: state, alert: 'incubated-without-do1' };
  }
  if (sealPct < 95) {
    const mistakes = appendUniqueMistake(state.mistakes, 'incubated-without-water-seal');
    return {
      nextState: realisticMode
        ? bottle === 'blank'
          ? { ...state, blankCapOn: true, mistakes }
          : { ...state, sampleCapOn: true, mistakes }
        : {
            ...state,
            mistakes,
          },
      alert: 'incubated-without-water-seal',
    };
  }
  return {
    nextState:
      bottle === 'blank'
        ? { ...state, blankWaterSealPct: 100, blankCapOn: true }
        : { ...state, sampleWaterSealPct: 100, sampleCapOn: true },
    alert: null,
  };
}

export function loadBottleIntoIncubator(
  state: Bod5Scene2State,
  bottle: 'blank' | 'sample',
  realisticMode = false
): { nextState: Bod5Scene2State; alert: Bod5MistakeCode | null } {
  const do1Ok = bottle === 'blank' ? state.blankDo1Measured : state.sampleDo1Measured;
  const sealPct = bottle === 'blank' ? state.blankWaterSealPct : state.sampleWaterSealPct;
  const capOn = bottle === 'blank' ? state.blankCapOn : state.sampleCapOn;

  let mistakes = state.mistakes;
  let alert: Bod5MistakeCode | null = null;

  if (!do1Ok) {
    mistakes = appendUniqueMistake(mistakes, 'incubated-without-do1');
    alert = 'incubated-without-do1';
  }
  if (sealPct < 95) {
    mistakes = appendUniqueMistake(mistakes, 'incubated-without-water-seal');
    if (!alert) alert = 'incubated-without-water-seal';
  }
  if (!capOn) {
    mistakes = appendUniqueMistake(mistakes, 'incubated-without-cap');
    if (!alert) alert = 'incubated-without-cap';
  }

  if (alert && !realisticMode) {
    return {
      nextState: { ...state, mistakes },
      alert,
    };
  }

  return {
    nextState:
      bottle === 'blank'
        ? { ...state, blankInIncubator: true, mistakes }
        : { ...state, sampleInIncubator: true, mistakes },
    alert,
  };
}

export function closeIncubatorDoor(state: Bod5Scene2State): Bod5Scene2State {
  if (!state.blankInIncubator || !state.sampleInIncubator) return state;
  return { ...state, incubatorDoorClosed: true };
}

export function setIncubationDayDial(
  state: Bod5Scene2State,
  day: number,
  realisticMode = false
): { nextState: Bod5Scene2State; alert: Bod5MistakeCode | null } {
  if (!state.incubatorDoorClosed) {
    const mistakes = appendUniqueMistake(state.mistakes, 'dial-without-dark-door');
    const clamped = realisticMode
      ? Math.max(state.incubationDay, Math.min(5, round2(day)))
      : state.incubationDay;
    return {
      nextState: {
        ...state,
        incubationDay: clamped,
        mistakes,
      },
      alert: 'dial-without-dark-door',
    };
  }
  const clamped = Math.max(state.incubationDay, Math.min(5, round2(day)));
  return {
    nextState: { ...state, incubationDay: clamped },
    alert: null,
  };
}

export function isScene2Complete(
  state: Bod5Scene2State,
  realisticMode = false
): boolean {
  if (realisticMode) {
    return (
      state.blankInIncubator &&
      state.sampleInIncubator &&
      state.incubationDay >= 4.95
    );
  }
  return (
    state.blankDo1Measured &&
    state.sampleDo1Measured &&
    state.blankWaterSealPct >= 95 &&
    state.sampleWaterSealPct >= 95 &&
    state.blankCapOn &&
    state.sampleCapOn &&
    state.blankInIncubator &&
    state.sampleInIncubator &&
    state.incubatorDoorClosed &&
    state.incubationDay >= 4.95
  );
}

// ---------------------------------------------------------------------------
// Scene 3 Pure State Machine & Final Evaluation
// ---------------------------------------------------------------------------

export function createInitialScene3State(): Bod5Scene3State {
  return {
    blankUncapped: false,
    sampleUncapped: false,
    blankDo5Measured: false,
    sampleDo5Measured: false,
    selectedValidity: null,
    selectedBodOptionId: null,
    selectedVerdict: null,
    submitted: false,
  };
}

export function uncapDay5Bottle(
  state: Bod5Scene3State,
  bottle: 'blank' | 'sample'
): Bod5Scene3State {
  return bottle === 'blank'
    ? { ...state, blankUncapped: true }
    : { ...state, sampleUncapped: true };
}

export function lockFinalDo5(
  state: Bod5Scene3State,
  bottle: 'blank' | 'sample'
): Bod5Scene3State {
  return bottle === 'blank'
    ? { ...state, blankUncapped: true, blankDo5Measured: true }
    : { ...state, sampleUncapped: true, sampleDo5Measured: true };
}

export function evaluateBod5Final(params: {
  scenario: Bod5Scenario;
  scene1Mistakes: Bod5MistakeCode[];
  scene2Mistakes: Bod5MistakeCode[];
  selectedValidity: 'valid' | 'invalid' | null;
  selectedBodOptionId: string | null;
  selectedVerdict: Bod5VerdictId | null;
}): Bod5EvaluationResult {
  const {
    scenario,
    scene1Mistakes,
    scene2Mistakes,
    selectedValidity,
    selectedBodOptionId,
    selectedVerdict,
  } = params;

  const expectedValidity = scenario.audit.isValid ? 'valid' : 'invalid';
  const validityCorrect = selectedValidity === expectedValidity;
  const chosenOption = scenario.calcOptions.find((o) => o.id === selectedBodOptionId);
  const calculationCorrect = Boolean(chosenOption?.isCorrect);
  const missedDilutionFactor = Boolean(chosenOption?.isMissingPDistractor);
  const verdictCorrect = selectedVerdict === scenario.expectedVerdict;

  const deductions: { code: string; points: number; label: BilingualText }[] = [];
  let score = 100;

  const allMistakes = Array.from(new Set([...scene1Mistakes, ...scene2Mistakes]));
  const mistakeMeta: Record<Bod5MistakeCode, { points: number; label: BilingualText }> = {
    'skipped-ph-check': {
      points: 8,
      label: {
        ar: 'عدم فحص الأس الهيدروجيني (pH) للعينة قبل التوزيع',
        en: 'Skipped initial sample pH verification before dispensing',
      },
    },
    'skipped-ph-neutralization': {
      points: 8,
      label: {
        ar: 'توزيع العينة قبل معادلة الأس الهيدروجيني إلى 7.0 ± 0.3',
        en: 'Dispensed sample before neutralizing pH to 7.0 ± 0.3',
      },
    },
    'sample-in-blank': {
      points: 10,
      label: {
        ar: 'محاولة إضافة العينة داخل قارورة الشاهد (Blank)',
        en: 'Attempted to dispense sample into the Dilution Water Blank bottle',
      },
    },
    'air-bubble-trapped': {
      points: 8,
      label: {
        ar: 'ترك فقاعة هواء محصورة أسفل السدادة الزجاجية قبل الإكمال',
        en: 'Trapped an air pocket below the glass stopper before topping off',
      },
    },
    'incubated-without-do1': {
      points: 8,
      label: {
        ar: 'محاولة الحضن قبل قراءة الأكسجين المذاب الأولي (DO₁)',
        en: 'Attempted incubation before locking initial dissolved oxygen (DO₁)',
      },
    },
    'incubated-without-water-seal': {
      points: 10,
      label: {
        ar: 'محاولة الحضن دون ملء الختم المائي في الطوق المتسع حول السدادة',
        en: 'Attempted incubation without filling the flared-collar water seal',
      },
    },
    'incubated-without-cap': {
      points: 5,
      label: {
        ar: 'إدخال القارورة للحاضنة دون غطاء منع التبخر',
        en: 'Loaded bottle into incubator without the evaporation over-cap',
      },
    },
    'dial-without-dark-door': {
      points: 6,
      label: {
        ar: 'بدء عدّاد الـ 5 أيام قبل إغلاق باب الحاضنة المظلمة (0 lux)',
        en: 'Rotated the 5-day dial before shutting the light-tight dark incubator door (0 lux)',
      },
    },
  };

  for (const code of allMistakes) {
    const meta = mistakeMeta[code];
    score -= meta.points;
    deductions.push({ code, points: meta.points, label: meta.label });
  }

  if (!validityCorrect) {
    score -= 20;
    deductions.push({
      code: 'wrong-validity',
      points: 20,
      label: {
        ar: 'تقييم خاطئ لشروط صلاحية APHA 5210B الثلاثة',
        en: 'Incorrect APHA 5210B three-gate validity assessment',
      },
    });
  }

  if (!calculationCorrect) {
    score -= 20;
    deductions.push({
      code: missedDilutionFactor ? 'missing-dilution-factor' : 'wrong-calculation',
      points: 20,
      label: missedDilutionFactor
        ? {
            ar: 'نسيان القسمة على معامل التخفيف الحجمي P = Vₛ / 300 mL',
            en: 'Forgot to divide (DO₁ - DO₅) by the dilution fraction P = Vₛ / 300 mL',
          }
        : {
            ar: 'خطأ في حساب أو اختيار قيمة BOD₅ النهائية',
            en: 'Incorrect final BOD₅ calculation or reporting choice',
          },
    });
  }

  if (!verdictCorrect) {
    score -= 20;
    deductions.push({
      code: 'wrong-verdict',
      points: 20,
      label: {
        ar: 'قرار غير دقيق بشأن المطابقة البيئية أو إعادة الاختبار',
        en: 'Incorrect final environmental compliance or repeat-run verdict',
      },
    });
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const passed = validityCorrect && calculationCorrect && verdictCorrect && finalScore >= 60;

  return {
    score: finalScore,
    passed,
    validityCorrect,
    calculationCorrect,
    verdictCorrect,
    missedDilutionFactor,
    mistakeCount: allMistakes.length,
    deductions,
  };
}

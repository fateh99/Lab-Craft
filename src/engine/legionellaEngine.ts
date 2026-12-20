import { LocalizedText } from '../types/lab';

export type LegionellaMatrixId = 'hospital-hot-water' | 'cooling-tower';

export type LegionellaSceneId = 'elution' | 'pretreat' | 'verdict';

export type LegionellaScenarioId =
  | 'high-risk-confirmed'
  | 'alert-confirmed'
  | 'false-positive-contaminant';

export type LegionellaVerdictId =
  | 'high-risk-disinfect'
  | 'alert-monitor'
  | 'negative-not-legionella';

export type LegionellaPlateId = 'bcye' | 'gvpc-heat' | 'gvpc-acid';

export type LegionellaCysteineChoice =
  | 'cysteine-dependent'
  | 'cysteine-independent';

export type LegionellaMistakeCode =
  | 'unsealed-filtration-funnel'
  | 'vacuum-before-sample'
  | 'unlocked-funnel-under-vacuum'
  | 'funnel-still-locked'
  | 'no-sterile-tip'
  | 'reused-contaminated-tip'
  | 'overheated-water-bath'
  | 'acid-too-short'
  | 'acid-overexposed'
  | 'plated-before-pretreatment'
  | 'incubated-unspread-plate'
  | 'skipped-bcye-cys-confirm';

export interface LegionellaMatrixSpec {
  id: LegionellaMatrixId;
  code: string;
  isoMatrixClass: string;
  name: LocalizedText;
  sampleSource: LocalizedText;
  volumeFilteredMl: number;
  eluateVolumeMl: number;
  platedVolumeMl: number;
  detectionLimitCfuL: number;
  alertThresholdCfuL: number;
  actionThresholdCfuL: number;
  backgroundFloraLevel: 'low' | 'very-high';
  rationale: LocalizedText;
}

export const LEGIONELLA_MATRICES: Record<LegionellaMatrixId, LegionellaMatrixSpec> = {
  'hospital-hot-water': {
    id: 'hospital-hot-water',
    code: 'ISO 11731 — Matrix B',
    isoMatrixClass: 'Low Background Flora',
    name: {
      ar: 'مياه ساخنة في مستشفى (Matrix B)',
      en: 'Hospital Potable Hot Water (Matrix B)',
    },
    sampleSource: {
      ar: 'حلقة المياه الساخنة — جناح العناية المركزة (1000 mL)',
      en: 'Hot Water Recirculation Loop — ICU Ward (1000 mL)',
    },
    volumeFilteredMl: 1000,
    eluateVolumeMl: 10,
    platedVolumeMl: 0.1,
    detectionLimitCfuL: 100,
    alertThresholdCfuL: 100,
    actionThresholdCfuL: 1000,
    backgroundFloraLevel: 'low',
    rationale: {
      ar: 'ترشيح 1000 mL في 10 mL (معامل تركيز 100× لـ 0.1 mL) يكشف حتى 100 CFU/L؛ عتبة التدخل ≥ 1,000 CFU/L والحد المستهدف في العناية الحرجة غير مكتشف (0).',
      en: 'Filtering 1000 mL into 10 mL (100× per 0.1 mL plate) yields a 100 CFU/L LOD; action limit ≥ 1,000 CFU/L (0 / ND in ICU wards).',
    },
  },
  'cooling-tower': {
    id: 'cooling-tower',
    code: 'ISO 11731 — Matrix C',
    isoMatrixClass: 'High Background Flora',
    name: {
      ar: 'حوض برج تبريد صناعي (Matrix C)',
      en: 'Industrial Cooling Tower Basin (Matrix C)',
    },
    sampleSource: {
      ar: 'حوض برج التبريد المفتوح — فلورا مرافقة عالية (100 mL)',
      en: 'Open Evaporative Cooling Tower Basin — High Flora (100 mL)',
    },
    volumeFilteredMl: 100,
    eluateVolumeMl: 10,
    platedVolumeMl: 0.1,
    detectionLimitCfuL: 1000,
    alertThresholdCfuL: 1000,
    actionThresholdCfuL: 10000,
    backgroundFloraLevel: 'very-high',
    rationale: {
      ar: 'ترشيح 100 mL في 10 mL (معامل تركيز 1,000×) مع كثافة فلورا عالية يجعل المعالجة الحرارية 50 °C والحمضية pH 2.2 ووسط GVPC الانتقائي ضرورة إلزامية؛ الإيقاف الطارئ عند ≥ 10,000 CFU/L.',
      en: 'Filtering 100 mL into 10 mL (1,000× factor) under heavy interfering flora makes 50 °C heat, pH 2.2 acid & GVPC mandatory; emergency shutdown at ≥ 10,000 CFU/L.',
    },
  },
};

export interface LegionellaCfuOption {
  id: string;
  cfuPerLiter: number;
  label: LocalizedText;
  isCorrect: boolean;
}

export interface LegionellaScenario {
  id: LegionellaScenarioId;
  matrixId: LegionellaMatrixId;
  suspectColoniesGvpc: number;
  untreatedBcyeBackgroundColonies: number;
  coloniesTested: number;
  coloniesConfirmedBcyeCysOnly: number;
  latexSg1Positive: boolean;
  calculatedCfuPerLiter: number;
  expectedCysteineVerdict: LegionellaCysteineChoice;
  expectedVerdict: LegionellaVerdictId;
  cfuOptions: LegionellaCfuOption[];
  summary: LocalizedText;
}

export function calculateLegionellaCfuPerLiter(params: {
  suspectColonies: number;
  confirmedCount: number;
  testedCount: number;
  platedVolumeMl: number;
  eluateVolumeMl: number;
  filteredVolumeMl: number;
}): number {
  const {
    suspectColonies,
    confirmedCount,
    testedCount,
    platedVolumeMl,
    eluateVolumeMl,
    filteredVolumeMl,
  } = params;
  if (
    suspectColonies <= 0 ||
    confirmedCount <= 0 ||
    testedCount <= 0 ||
    platedVolumeMl <= 0 ||
    filteredVolumeMl <= 0
  ) {
    return 0;
  }
  const confirmedRatio = confirmedCount / testedCount;
  const raw =
    ((suspectColonies * confirmedRatio) / platedVolumeMl) *
    eluateVolumeMl *
    (1000 / filteredVolumeMl);
  return Math.round(raw);
}

export function buildLegionellaScenario(
  matrixId: LegionellaMatrixId,
  scenarioId: LegionellaScenarioId
): LegionellaScenario {
  const matrix = LEGIONELLA_MATRICES[matrixId];
  const isCooling = matrixId === 'cooling-tower';

  let suspectColoniesGvpc = 45;
  let untreatedBcyeBackgroundColonies = isCooling ? 68 : 26;
  let coloniesTested = 5;
  let coloniesConfirmedBcyeCysOnly = 5;
  let latexSg1Positive = true;
  let expectedCysteineVerdict: LegionellaCysteineChoice = 'cysteine-dependent';
  let expectedVerdict: LegionellaVerdictId = 'high-risk-disinfect';
  let summary: LocalizedText;

  if (scenarioId === 'high-risk-confirmed') {
    suspectColoniesGvpc = isCooling ? 25 : 45;
    coloniesTested = 5;
    coloniesConfirmedBcyeCysOnly = 5;
    latexSg1Positive = true;
    expectedCysteineVerdict = 'cysteine-dependent';
    expectedVerdict = 'high-risk-disinfect';
    const expectedNum = isCooling ? '25,000 CFU/L' : '4,500 CFU/L';
    const limitNum = isCooling ? '10,000 CFU/L' : '1,000 CFU/L';
    summary = {
      ar: `تأكدت إيجابية 5/5 مستعمرات زجاجية مُصنفرة على BCYE (+Cys) فقط مع غياب تام للنمو على BCYE-Cys وتكتل إيجابي لـ SG1. التركيز المؤكد ${expectedNum} يتجاوز عتبة الخطر (${limitNum}) ويستوجب التطهير الصدمي الفوري.`,
      en: `5/5 iridescent ground-glass colonies grew strictly on BCYE (+Cys) with zero growth on BCYE-Cys and positive SG1 latex. Confirmed count (${expectedNum}) exceeds the ${limitNum} action limit, requiring immediate shock disinfection.`,
    };
  } else if (scenarioId === 'alert-confirmed') {
    suspectColoniesGvpc = 5;
    untreatedBcyeBackgroundColonies = isCooling ? 54 : 19;
    coloniesTested = 5;
    coloniesConfirmedBcyeCysOnly = 3;
    latexSg1Positive = false;
    expectedCysteineVerdict = 'cysteine-dependent';
    expectedVerdict = 'alert-monitor';
    const expectedNum = isCooling ? '3,000 CFU/L' : '300 CFU/L';
    summary = {
      ar: `نمت 3 من أصل 5 مستعمرات فقط على BCYE (+Cys) دون BCYE-Cys (بينما نمت مستعمرتان على الوسطين كملوثات مرافقة). التركيز المصحّح ${expectedNum} يقع في نطاق التنبيه (Alert) ويستوجب المراجعة وإعادة أخذ العينة.`,
      en: `Only 3 of 5 suspect colonies proved L-cysteine dependent (2 grew on BCYE-Cys as contaminants). Adjusted concentration (${expectedNum}) sits in the Alert zone requiring corrective review & re-sampling.`,
    };
  } else {
    suspectColoniesGvpc = isCooling ? 12 : 14;
    untreatedBcyeBackgroundColonies = isCooling ? 49 : 22;
    coloniesTested = 5;
    coloniesConfirmedBcyeCysOnly = 0;
    latexSg1Positive = false;
    expectedCysteineVerdict = 'cysteine-independent';
    expectedVerdict = 'negative-not-legionella';
    summary = {
      ar: 'جميع المستعمرات الخمس المختبرة نمت بقوة على كلٍّ من BCYE (+Cys) و BCYE-Cys (الخالي من L-Cysteine) مع سلبية لاتكس SG1! هذا يثبت أنها ملوثات غير تابعة لجنس الليجيونيلا (0 CFU/L مؤكد).',
      en: 'All 5 tested look-alike colonies grew vigorously on BOTH BCYE (+Cys) and L-cysteine-free BCYE-Cys with negative SG1 latex! Confirmed Legionella = 0 CFU/L (non-Legionella background flora).',
    };
  }

  const calculatedCfuPerLiter = calculateLegionellaCfuPerLiter({
    suspectColonies: suspectColoniesGvpc,
    confirmedCount: coloniesConfirmedBcyeCysOnly,
    testedCount: coloniesTested,
    platedVolumeMl: matrix.platedVolumeMl,
    eluateVolumeMl: matrix.eluateVolumeMl,
    filteredVolumeMl: matrix.volumeFilteredMl,
  });

  const cfuOptions: LegionellaCfuOption[] =
    scenarioId === 'high-risk-confirmed'
      ? isCooling
        ? [
            {
              id: 'opt-correct',
              cfuPerLiter: 25000,
              label: { ar: '25,000 CFU/L (تجاوز حرج لبرج التبريد)', en: '25,000 CFU/L (Critical Cooling Tower)' },
              isCorrect: true,
            },
            {
              id: 'opt-decoy-1',
              cfuPerLiter: 2500,
              label: { ar: '2,500 CFU/L (نسيان معامل 100 mL)', en: '2,500 CFU/L (Missed 100 mL Factor)' },
              isCorrect: false,
            },
            {
              id: 'opt-decoy-2',
              cfuPerLiter: 250,
              label: { ar: '250 CFU/L (حساب غير مصحّح لـ 0.1 mL)', en: '250 CFU/L (Unscaled 0.1 mL Plate)' },
              isCorrect: false,
            },
            {
              id: 'opt-decoy-3',
              cfuPerLiter: 0,
              label: { ar: '0 CFU/L (غير مكتشف)', en: '0 CFU/L (Not Detected)' },
              isCorrect: false,
            },
          ]
        : [
            {
              id: 'opt-correct',
              cfuPerLiter: 4500,
              label: { ar: '4,500 CFU/L (إيجابي مؤكد فوق الحد)', en: '4,500 CFU/L (Confirmed High Risk)' },
              isCorrect: true,
            },
            {
              id: 'opt-decoy-1',
              cfuPerLiter: 450,
              label: { ar: '450 CFU/L (نسيان معامل الزرع 0.1 mL)', en: '450 CFU/L (Missed 0.1 mL Plated Factor)' },
              isCorrect: false,
            },
            {
              id: 'opt-decoy-2',
              cfuPerLiter: 45000,
              label: { ar: '45,000 CFU/L (تطبيق معامل 100 mL خطأً)', en: '45,000 CFU/L (Wrong 100 mL Multiplier)' },
              isCorrect: false,
            },
            {
              id: 'opt-decoy-3',
              cfuPerLiter: 45,
              label: { ar: '45 CFU/L (عدد المستعمرات الخام فقط)', en: '45 CFU/L (Raw Plate Count Only)' },
              isCorrect: false,
            },
          ]
      : scenarioId === 'alert-confirmed'
        ? isCooling
          ? [
              {
                id: 'opt-correct',
                cfuPerLiter: 3000,
                label: { ar: '3,000 CFU/L (تعديل نسبة التأكيد 3/5)', en: '3,000 CFU/L (Adjusted 3/5 Ratio)' },
                isCorrect: true,
              },
              {
                id: 'opt-decoy-1',
                cfuPerLiter: 5000,
                label: { ar: '5,000 CFU/L (دون طرح غير المؤكد)', en: '5,000 CFU/L (Unadjusted 5/5 Count)' },
                isCorrect: false,
              },
              {
                id: 'opt-decoy-2',
                cfuPerLiter: 300,
                label: { ar: '300 CFU/L (معامل 1000 mL بالخطأ)', en: '300 CFU/L (Wrong 1000 mL Factor)' },
                isCorrect: false,
              },
              {
                id: 'opt-decoy-3',
                cfuPerLiter: 0,
                label: { ar: '0 CFU/L (سلبي كاذب)', en: '0 CFU/L (False Negative)' },
                isCorrect: false,
              },
            ]
          : [
              {
                id: 'opt-correct',
                cfuPerLiter: 300,
                label: { ar: '300 CFU/L (تعديل نسبة التأكيد 3/5)', en: '300 CFU/L (Adjusted 3/5 Ratio)' },
                isCorrect: true,
              },
              {
                id: 'opt-decoy-1',
                cfuPerLiter: 500,
                label: { ar: '500 CFU/L (احتساب الـ 5 مستعمرات كاملة)', en: '500 CFU/L (Unadjusted 5/5 Count)' },
                isCorrect: false,
              },
              {
                id: 'opt-decoy-2',
                cfuPerLiter: 3000,
                label: { ar: '3,000 CFU/L (معامل 100 mL بالخطأ)', en: '3,000 CFU/L (Wrong 100 mL Factor)' },
                isCorrect: false,
              },
              {
                id: 'opt-decoy-3',
                cfuPerLiter: 30,
                label: { ar: '30 CFU/L (إغفال عامل 10 mL)', en: '30 CFU/L (Missed 10 mL Eluate)' },
                isCorrect: false,
              },
            ]
        : [
            {
              id: 'opt-correct',
              cfuPerLiter: 0,
              label: {
                ar: '0 CFU/L (مؤكد = صفر لأن 0/5 معتمد على L-Cysteine)',
                en: '0 CFU/L (0/5 L-Cysteine Dependent Confirmed)',
              },
              isCorrect: true,
            },
            {
              id: 'opt-decoy-1',
              cfuPerLiter: isCooling ? 12000 : 1400,
              label: {
                ar: isCooling ? '12,000 CFU/L (عدّ ظاهري خاطئ)' : '1,400 CFU/L (عدّ ظاهري خاطئ)',
                en: isCooling ? '12,000 CFU/L (Unconfirmed Presumptive)' : '1,400 CFU/L (Unconfirmed Presumptive)',
              },
              isCorrect: false,
            },
            {
              id: 'opt-decoy-2',
              cfuPerLiter: isCooling ? 1200 : 140,
              label: {
                ar: isCooling ? '1,200 CFU/L (غير مؤكد)' : '140 CFU/L (غير مؤكد)',
                en: isCooling ? '1,200 CFU/L (Unconfirmed)' : '140 CFU/L (Unconfirmed)',
              },
              isCorrect: false,
            },
            {
              id: 'opt-decoy-3',
              cfuPerLiter: suspectColoniesGvpc,
              label: {
                ar: `${suspectColoniesGvpc} CFU/L (رقم خام دون تأكيد)`,
                en: `${suspectColoniesGvpc} CFU/L (Raw Unconfirmed)`,
              },
              isCorrect: false,
            },
          ];

  return {
    id: scenarioId,
    matrixId,
    suspectColoniesGvpc,
    untreatedBcyeBackgroundColonies,
    coloniesTested,
    coloniesConfirmedBcyeCysOnly,
    latexSg1Positive,
    calculatedCfuPerLiter,
    expectedCysteineVerdict,
    expectedVerdict,
    cfuOptions,
    summary,
  };
}

export function pickRandomLegionellaScenario(
  matrixId: LegionellaMatrixId
): LegionellaScenario {
  const pool: LegionellaScenarioId[] = [
    'high-risk-confirmed',
    'alert-confirmed',
    'false-positive-contaminant',
  ];
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? 'high-risk-confirmed';
  return buildLegionellaScenario(matrixId, chosen);
}

/**
 * Applies Realistic-Mode physical consequences from Scene 1 & Scene 2 mistakes
 * onto Scene 3 colonies, L-cysteine split plate confirmation, and CFU/L counts.
 */
export function applyLegionellaRealisticConsequences(
  scenario: LegionellaScenario,
  mistakes: LegionellaMistakeCode[]
): LegionellaScenario {
  if (mistakes.length === 0) return scenario;
  const matrix = LEGIONELLA_MATRICES[scenario.matrixId];
  const isCooling = scenario.matrixId === 'cooling-tower';

  if (
    mistakes.includes('overheated-water-bath') ||
    mistakes.includes('acid-overexposed')
  ) {
    // Thermal (> 55 C) or prolonged acid (> 7 min) exposure kills Legionella itself -> False Negative!
    return {
      ...scenario,
      suspectColoniesGvpc: 0,
      coloniesConfirmedBcyeCysOnly: 0,
      latexSg1Positive: false,
      calculatedCfuPerLiter: 0,
      expectedCysteineVerdict: 'cysteine-independent',
      expectedVerdict: 'negative-not-legionella',
      cfuOptions: [
        {
          id: 'opt-correct',
          cfuPerLiter: 0,
          label: {
            ar: '0 CFU/L (انعدام النمو نتيجة الإجهاد الحراري/الحمضي)',
            en: '0 CFU/L (Zero Growth — Thermal/Acid Wipeout)',
          },
          isCorrect: true,
        },
        {
          id: 'opt-decoy-1',
          cfuPerLiter: isCooling ? 25000 : 4500,
          label: {
            ar: isCooling ? '25,000 CFU/L' : '4,500 CFU/L',
            en: isCooling ? '25,000 CFU/L' : '4,500 CFU/L',
          },
          isCorrect: false,
        },
        {
          id: 'opt-decoy-2',
          cfuPerLiter: isCooling ? 3000 : 300,
          label: {
            ar: isCooling ? '3,000 CFU/L' : '300 CFU/L',
            en: isCooling ? '3,000 CFU/L' : '300 CFU/L',
          },
          isCorrect: false,
        },
        {
          id: 'opt-decoy-3',
          cfuPerLiter: isCooling ? 1000 : 100,
          label: {
            ar: isCooling ? '1,000 CFU/L' : '100 CFU/L',
            en: isCooling ? '1,000 CFU/L' : '100 CFU/L',
          },
          isCorrect: false,
        },
      ],
      summary: {
        ar: 'تنبيه الواقعية: تجاوز حرارة الحمام (> 55 °C) أو زمن الحمض (> 7 min) قضى على بكتيريا الليجيونيلا الحية فأظهر الطبق 0 CFU/L (نتيجة سلبية كاذبة خطيرة)!',
        en: 'Realistic Consequence: Overheated water bath (> 55 °C) or prolonged acid shock (> 7 min) killed viable Legionella, yielding 0 CFU/L on GVPC (critical False Negative)!',
      },
    };
  }

  if (
    mistakes.includes('acid-too-short') ||
    mistakes.includes('plated-before-pretreatment') ||
    mistakes.includes('reused-contaminated-tip')
  ) {
    // Insufficient selective suppression or cross-contamination increases background spreaders
    const inflatedSuspect = Math.max(scenario.suspectColoniesGvpc, isCooling ? 18 : 20);
    const dilutedConfirmed = Math.max(0, Math.min(scenario.coloniesTested, 1));
    const adjustedCfu = calculateLegionellaCfuPerLiter({
      suspectColonies: inflatedSuspect,
      confirmedCount: dilutedConfirmed,
      testedCount: scenario.coloniesTested,
      platedVolumeMl: matrix.platedVolumeMl,
      eluateVolumeMl: matrix.eluateVolumeMl,
      filteredVolumeMl: matrix.volumeFilteredMl,
    });
    const expectedCysteineVerdict: LegionellaCysteineChoice =
      dilutedConfirmed > 0 ? 'cysteine-dependent' : 'cysteine-independent';
    const expectedVerdict: LegionellaVerdictId =
      adjustedCfu >= matrix.actionThresholdCfuL
        ? 'high-risk-disinfect'
        : adjustedCfu >= matrix.alertThresholdCfuL
          ? 'alert-monitor'
          : 'negative-not-legionella';

    return {
      ...scenario,
      suspectColoniesGvpc: inflatedSuspect,
      untreatedBcyeBackgroundColonies: Math.max(scenario.untreatedBcyeBackgroundColonies, 88),
      coloniesConfirmedBcyeCysOnly: dilutedConfirmed,
      calculatedCfuPerLiter: adjustedCfu,
      expectedCysteineVerdict,
      expectedVerdict,
      cfuOptions: [
        {
          id: 'opt-correct',
          cfuPerLiter: adjustedCfu,
          label: {
            ar: `${adjustedCfu.toLocaleString()} CFU/L (نسبة تأكيد ${dilutedConfirmed}/${scenario.coloniesTested} وسط طغيان الفلورا)`,
            en: `${adjustedCfu.toLocaleString()} CFU/L (${dilutedConfirmed}/${scenario.coloniesTested} under flora overgrowth)`,
          },
          isCorrect: true,
        },
        {
          id: 'opt-decoy-1',
          cfuPerLiter: inflatedSuspect * (isCooling ? 1000 : 100),
          label: {
            ar: `${(inflatedSuspect * (isCooling ? 1000 : 100)).toLocaleString()} CFU/L (عدّ غير مصحّح)`,
            en: `${(inflatedSuspect * (isCooling ? 1000 : 100)).toLocaleString()} CFU/L (Unadjusted)`,
          },
          isCorrect: false,
        },
        {
          id: 'opt-decoy-2',
          cfuPerLiter: Math.round(adjustedCfu / 10),
          label: {
            ar: `${Math.round(adjustedCfu / 10).toLocaleString()} CFU/L`,
            en: `${Math.round(adjustedCfu / 10).toLocaleString()} CFU/L`,
          },
          isCorrect: false,
        },
        {
          id: 'opt-decoy-3',
          cfuPerLiter: 0,
          label: { ar: '0 CFU/L', en: '0 CFU/L' },
          isCorrect: false,
        },
      ],
      summary: {
        ar: 'تنبيه الواقعية: تقصير المعالجة الانتقائية أو إعادة استخدام الطرف سمح بطغيان الفلورا المرافقة على GVPC وخفض نسبة التأكيد.',
        en: 'Realistic Consequence: Insufficient selective pretreatment or tip cross-contamination allowed heavy interfering flora to mask GVPC colonies.',
      },
    };
  }

  return scenario;
}

// ---------------------------------------------------------------------------
// SCENE 1: 0.2 um Membrane Filtration & 10 mL Page's Saline Elution
// ---------------------------------------------------------------------------
export interface LegionellaScene1State {
  matrixId: LegionellaMatrixId;
  membraneMounted: boolean;
  funnelLocked: boolean;
  waterPouredPct: number;
  vacuumFilteredPct: number;
  funnelRemoved: boolean;
  membraneInEluate: boolean;
  eluateShakenPct: number;
  mistakes: LegionellaMistakeCode[];
}

export function createInitialLegionellaScene1State(
  matrixId: LegionellaMatrixId
): LegionellaScene1State {
  return {
    matrixId,
    membraneMounted: false,
    funnelLocked: false,
    waterPouredPct: 0,
    vacuumFilteredPct: 0,
    funnelRemoved: false,
    membraneInEluate: false,
    eluateShakenPct: 0,
    mistakes: [],
  };
}

export function recordLegionellaMistake<T extends { mistakes: LegionellaMistakeCode[] }>(
  state: T,
  code: LegionellaMistakeCode
): T {
  if (state.mistakes.includes(code)) return state;
  return { ...state, mistakes: [...state.mistakes, code] };
}

export function mountMembraneFilter(
  state: LegionellaScene1State
): LegionellaScene1State {
  if (state.membraneMounted) return state;
  return { ...state, membraneMounted: true };
}

export function lockFiltrationFunnel(
  state: LegionellaScene1State,
  realisticMode = false
): { state: LegionellaScene1State; error?: LegionellaMistakeCode } {
  if (!state.membraneMounted) {
    const next = recordLegionellaMistake(
      realisticMode ? { ...state, funnelLocked: true } : state,
      'unsealed-filtration-funnel'
    );
    return {
      state: next,
      error: 'unsealed-filtration-funnel',
    };
  }
  if (state.funnelLocked) return { state };
  return { state: { ...state, funnelLocked: true } };
}

export function advanceWaterPour(
  state: LegionellaScene1State,
  nextPct: number,
  realisticMode = false
): { state: LegionellaScene1State; error?: LegionellaMistakeCode } {
  const safeNext = Number.isFinite(nextPct) ? nextPct : state.waterPouredPct;
  const rawClamped = Math.max(state.waterPouredPct, Math.min(100, safeNext));
  const clamped = rawClamped >= 99.5 ? 100 : rawClamped;
  if (!state.membraneMounted || !state.funnelLocked) {
    const next = recordLegionellaMistake(
      realisticMode ? { ...state, waterPouredPct: clamped } : state,
      'unsealed-filtration-funnel'
    );
    return {
      state: next,
      error: 'unsealed-filtration-funnel',
    };
  }
  return { state: { ...state, waterPouredPct: clamped } };
}

export function advanceVacuumFiltration(
  state: LegionellaScene1State,
  nextPct: number,
  realisticMode = false
): { state: LegionellaScene1State; error?: LegionellaMistakeCode } {
  const safeNext = Number.isFinite(nextPct) ? nextPct : state.vacuumFilteredPct;
  const rawClamped = Math.max(state.vacuumFilteredPct, Math.min(100, safeNext));
  const clamped = rawClamped >= 99.5 ? 100 : rawClamped;
  if (state.waterPouredPct < 100) {
    const next = recordLegionellaMistake(
      realisticMode ? { ...state, vacuumFilteredPct: clamped } : state,
      'vacuum-before-sample'
    );
    return {
      state: next,
      error: 'vacuum-before-sample',
    };
  }
  return { state: { ...state, vacuumFilteredPct: clamped } };
}

export function removeFiltrationFunnel(
  state: LegionellaScene1State,
  realisticMode = false
): { state: LegionellaScene1State; error?: LegionellaMistakeCode } {
  if (state.funnelRemoved) return { state };
  if (!state.funnelLocked && !realisticMode) return { state };
  if (state.vacuumFilteredPct < 100) {
    const next = recordLegionellaMistake(
      realisticMode ? { ...state, funnelRemoved: true } : state,
      'unlocked-funnel-under-vacuum'
    );
    return {
      state: next,
      error: 'unlocked-funnel-under-vacuum',
    };
  }
  return { state: { ...state, funnelRemoved: true } };
}

export function transferMembraneToEluate(
  state: LegionellaScene1State,
  realisticMode = false
): { state: LegionellaScene1State; error?: LegionellaMistakeCode } {
  if (state.membraneInEluate) return { state };
  if (!state.funnelRemoved || state.vacuumFilteredPct < 100) {
    const next = recordLegionellaMistake(
      realisticMode ? { ...state, membraneInEluate: true } : state,
      'funnel-still-locked'
    );
    return {
      state: next,
      error: 'funnel-still-locked',
    };
  }
  return { state: { ...state, membraneInEluate: true } };
}

export function advanceEluateShake(
  state: LegionellaScene1State,
  deltaPct: number
): LegionellaScene1State {
  if (!state.membraneInEluate) return state;
  const next = Math.min(100, state.eluateShakenPct + deltaPct);
  return { ...state, eluateShakenPct: next };
}

export function isLegionellaScene1Complete(
  state: LegionellaScene1State,
  realisticMode = false
): boolean {
  if (realisticMode) {
    return state.membraneInEluate && state.eluateShakenPct >= 100;
  }
  return (
    state.membraneMounted &&
    state.funnelLocked &&
    state.waterPouredPct >= 100 &&
    state.vacuumFilteredPct >= 100 &&
    state.funnelRemoved &&
    state.membraneInEluate &&
    state.eluateShakenPct >= 100
  );
}

// ---------------------------------------------------------------------------
// SCENE 2: Heat (50 C) & Acid (pH 2.2) Pretreatments, Spread Plating & 36 C Box
// ---------------------------------------------------------------------------
export type Scene2AspirationSource = 'eluate' | 'acid-buffer' | 'untreated-tube' | 'heat-tube' | 'acid-tube';

export interface LegionellaScene2State {
  mountedTipId: number | null;
  tipLoadedForSource: Scene2AspirationSource | null;
  tipContaminated: boolean;
  aspiratedSource: Scene2AspirationSource | null;
  nextTipId: number;

  untreatedAliquoted: boolean;
  heatAliquoted: boolean;
  acidAliquoted: boolean;

  bathTempC: number;
  heatTubeInBath: boolean;
  heatProgressPct: number;
  heatDone: boolean;

  acidBufferAdded: boolean;
  acidElapsedMin: number;
  acidLockedAtMin: number | null;

  platedBcyeDrop: boolean;
  platedGvpcHeatDrop: boolean;
  platedGvpcAcidDrop: boolean;

  spreadBcyePct: number;
  spreadGvpcHeatPct: number;
  spreadGvpcAcidPct: number;

  bcyeIncubated: boolean;
  gvpcHeatIncubated: boolean;
  gvpcAcidIncubated: boolean;
  incubationDays: number;
  incubationComplete: boolean;

  mistakes: LegionellaMistakeCode[];
}

export function createInitialLegionellaScene2State(): LegionellaScene2State {
  return {
    mountedTipId: null,
    tipLoadedForSource: null,
    tipContaminated: false,
    aspiratedSource: null,
    nextTipId: 1,
    untreatedAliquoted: false,
    heatAliquoted: false,
    acidAliquoted: false,
    bathTempC: 50,
    heatTubeInBath: false,
    heatProgressPct: 0,
    heatDone: false,
    acidBufferAdded: false,
    acidElapsedMin: 0,
    acidLockedAtMin: null,
    platedBcyeDrop: false,
    platedGvpcHeatDrop: false,
    platedGvpcAcidDrop: false,
    spreadBcyePct: 0,
    spreadGvpcHeatPct: 0,
    spreadGvpcAcidPct: 0,
    bcyeIncubated: false,
    gvpcHeatIncubated: false,
    gvpcAcidIncubated: false,
    incubationDays: 0,
    incubationComplete: false,
    mistakes: [],
  };
}

export function mountScene2Tip(state: LegionellaScene2State): LegionellaScene2State {
  if (state.mountedTipId !== null) return state;
  return {
    ...state,
    mountedTipId: state.nextTipId,
    tipLoadedForSource: null,
    tipContaminated: false,
    aspiratedSource: null,
    nextTipId: state.nextTipId + 1,
  };
}

export function ejectScene2Tip(state: LegionellaScene2State): LegionellaScene2State {
  return {
    ...state,
    mountedTipId: null,
    tipLoadedForSource: null,
    tipContaminated: false,
    aspiratedSource: null,
  };
}

export function aspirateScene2Source(
  state: LegionellaScene2State,
  source: Scene2AspirationSource,
  realisticMode = false
): { state: LegionellaScene2State; error?: LegionellaMistakeCode } {
  if (state.mountedTipId === null) {
    const next = recordLegionellaMistake(
      realisticMode
        ? {
            ...state,
            tipLoadedForSource: source,
            aspiratedSource: source,
          }
        : state,
      'no-sterile-tip'
    );
    return {
      state: next,
      error: 'no-sterile-tip',
    };
  }
  if (state.tipLoadedForSource !== null && state.tipLoadedForSource !== source) {
    const next = recordLegionellaMistake(
      realisticMode
        ? {
            ...state,
            tipContaminated: true,
            tipLoadedForSource: source,
            aspiratedSource: source,
          }
        : { ...state, tipContaminated: true },
      'reused-contaminated-tip'
    );
    return {
      state: next,
      error: 'reused-contaminated-tip',
    };
  }
  return {
    state: {
      ...state,
      tipLoadedForSource: source,
      aspiratedSource: source,
    },
  };
}

export function dispenseScene2Target(
  state: LegionellaScene2State,
  target: 'untreated-tube' | 'heat-tube' | 'acid-tube' | 'bcye' | 'gvpc-heat' | 'gvpc-acid',
  realisticMode = false
): { state: LegionellaScene2State; error?: LegionellaMistakeCode } {
  if (state.aspiratedSource === null || (state.mountedTipId === null && !realisticMode)) {
    return {
      state: recordLegionellaMistake(state, 'no-sterile-tip'),
      error: 'no-sterile-tip',
    };
  }

  let baseState = state;
  let softError: LegionellaMistakeCode | undefined;
  if (state.mountedTipId === null && realisticMode) {
    baseState = recordLegionellaMistake(baseState, 'no-sterile-tip');
    softError = 'no-sterile-tip';
  }

  // Tube aliquoting from 10 mL eluate
  if (target === 'untreated-tube' || target === 'heat-tube' || target === 'acid-tube') {
    if (baseState.aspiratedSource === 'acid-buffer' && target === 'acid-tube') {
      if (!baseState.acidAliquoted) {
        const next = recordLegionellaMistake(
          realisticMode
            ? { ...baseState, acidBufferAdded: true, aspiratedSource: null }
            : baseState,
          'plated-before-pretreatment'
        );
        return {
          state: next,
          error: 'plated-before-pretreatment',
        };
      }
      return {
        state: {
          ...baseState,
          acidBufferAdded: true,
          aspiratedSource: null,
        },
        error: softError,
      };
    }
    if (baseState.aspiratedSource !== 'eluate') {
      const next = recordLegionellaMistake(
        realisticMode
          ? {
              ...baseState,
              untreatedAliquoted: target === 'untreated-tube' ? true : baseState.untreatedAliquoted,
              heatAliquoted: target === 'heat-tube' ? true : baseState.heatAliquoted,
              acidAliquoted: target === 'acid-tube' ? true : baseState.acidAliquoted,
              aspiratedSource: null,
            }
          : baseState,
        'reused-contaminated-tip'
      );
      return {
        state: next,
        error: 'reused-contaminated-tip',
      };
    }
    return {
      state: {
        ...baseState,
        untreatedAliquoted: target === 'untreated-tube' ? true : baseState.untreatedAliquoted,
        heatAliquoted: target === 'heat-tube' ? true : baseState.heatAliquoted,
        acidAliquoted: target === 'acid-tube' ? true : baseState.acidAliquoted,
        aspiratedSource: null,
      },
      error: softError,
    };
  }

  // Plating 0.1 mL onto charcoal agar plates
  if (target === 'bcye') {
    if (baseState.aspiratedSource !== 'untreated-tube') {
      const next = recordLegionellaMistake(
        realisticMode ? { ...baseState, platedBcyeDrop: true, aspiratedSource: null } : baseState,
        'reused-contaminated-tip'
      );
      return {
        state: next,
        error: 'reused-contaminated-tip',
      };
    }
    if (!baseState.untreatedAliquoted) {
      const next = recordLegionellaMistake(
        realisticMode ? { ...baseState, platedBcyeDrop: true, aspiratedSource: null } : baseState,
        'plated-before-pretreatment'
      );
      return {
        state: next,
        error: 'plated-before-pretreatment',
      };
    }
    return {
      state: { ...baseState, platedBcyeDrop: true, aspiratedSource: null },
      error: softError,
    };
  }

  if (target === 'gvpc-heat') {
    if (baseState.aspiratedSource !== 'heat-tube') {
      const next = recordLegionellaMistake(
        realisticMode ? { ...baseState, platedGvpcHeatDrop: true, aspiratedSource: null } : baseState,
        'reused-contaminated-tip'
      );
      return {
        state: next,
        error: 'reused-contaminated-tip',
      };
    }
    if (!baseState.heatDone) {
      const next = recordLegionellaMistake(
        realisticMode ? { ...baseState, platedGvpcHeatDrop: true, aspiratedSource: null } : baseState,
        'plated-before-pretreatment'
      );
      return {
        state: next,
        error: 'plated-before-pretreatment',
      };
    }
    return {
      state: { ...baseState, platedGvpcHeatDrop: true, aspiratedSource: null },
      error: softError,
    };
  }

  // target === 'gvpc-acid'
  if (baseState.aspiratedSource !== 'acid-tube') {
    const next = recordLegionellaMistake(
      realisticMode
        ? {
            ...baseState,
            platedGvpcAcidDrop: true,
            acidLockedAtMin: baseState.acidElapsedMin,
            aspiratedSource: null,
          }
        : baseState,
      'reused-contaminated-tip'
    );
    return {
      state: next,
      error: 'reused-contaminated-tip',
    };
  }
  if (!baseState.acidBufferAdded) {
    const next = recordLegionellaMistake(
      realisticMode
        ? {
            ...baseState,
            platedGvpcAcidDrop: true,
            acidLockedAtMin: baseState.acidElapsedMin,
            aspiratedSource: null,
          }
        : baseState,
      'plated-before-pretreatment'
    );
    return {
      state: next,
      error: 'plated-before-pretreatment',
    };
  }
  if (baseState.acidElapsedMin < 3.5) {
    const next = recordLegionellaMistake(
      realisticMode
        ? {
            ...baseState,
            platedGvpcAcidDrop: true,
            acidLockedAtMin: baseState.acidElapsedMin,
            aspiratedSource: null,
          }
        : baseState,
      'acid-too-short'
    );
    return {
      state: next,
      error: 'acid-too-short',
    };
  }
  let nextState: LegionellaScene2State = {
    ...baseState,
    platedGvpcAcidDrop: true,
    acidLockedAtMin: baseState.acidElapsedMin,
    aspiratedSource: null,
  };
  let error: LegionellaMistakeCode | undefined = softError;
  if (baseState.acidElapsedMin > 7.0) {
    nextState = recordLegionellaMistake(nextState, 'acid-overexposed');
    error = 'acid-overexposed';
  }
  return { state: nextState, error };
}

export function adjustWaterBathTemp(
  state: LegionellaScene2State,
  deltaC: number
): { state: LegionellaScene2State; error?: LegionellaMistakeCode } {
  const nextTemp = Math.max(44, Math.min(60, state.bathTempC + deltaC));
  let nextState = { ...state, bathTempC: nextTemp };
  if (state.heatTubeInBath && nextTemp > 55) {
    nextState = recordLegionellaMistake(nextState, 'overheated-water-bath');
    return { state: nextState, error: 'overheated-water-bath' };
  }
  return { state: nextState };
}

export function placeHeatTubeInBath(
  state: LegionellaScene2State,
  realisticMode = false
): { state: LegionellaScene2State; error?: LegionellaMistakeCode } {
  if (!state.heatAliquoted && !realisticMode) {
    return {
      state: recordLegionellaMistake(state, 'plated-before-pretreatment'),
      error: 'plated-before-pretreatment',
    };
  }
  let nextState = !state.heatAliquoted
    ? recordLegionellaMistake({ ...state, heatTubeInBath: true }, 'plated-before-pretreatment')
    : { ...state, heatTubeInBath: true };
  if (state.bathTempC > 55) {
    nextState = recordLegionellaMistake(nextState, 'overheated-water-bath');
    return { state: nextState, error: 'overheated-water-bath' };
  }
  if (!state.heatAliquoted) {
    return { state: nextState, error: 'plated-before-pretreatment' };
  }
  return { state: nextState };
}

export function advancePlateSpread(
  state: LegionellaScene2State,
  plate: LegionellaPlateId,
  nextPct: number
): LegionellaScene2State {
  const clamped = Math.min(100, Math.max(0, nextPct));
  if (plate === 'bcye' && state.platedBcyeDrop) {
    return { ...state, spreadBcyePct: Math.max(state.spreadBcyePct, clamped) };
  }
  if (plate === 'gvpc-heat' && state.platedGvpcHeatDrop) {
    return { ...state, spreadGvpcHeatPct: Math.max(state.spreadGvpcHeatPct, clamped) };
  }
  if (plate === 'gvpc-acid' && state.platedGvpcAcidDrop) {
    return { ...state, spreadGvpcAcidPct: Math.max(state.spreadGvpcAcidPct, clamped) };
  }
  return state;
}

export function incubateCharcoalPlate(
  state: LegionellaScene2State,
  plate: LegionellaPlateId,
  realisticMode = false
): { state: LegionellaScene2State; error?: LegionellaMistakeCode } {
  if (plate === 'bcye') {
    if (state.spreadBcyePct < 100) {
      const next = recordLegionellaMistake(
        realisticMode ? { ...state, bcyeIncubated: true } : state,
        'incubated-unspread-plate'
      );
      return {
        state: next,
        error: 'incubated-unspread-plate',
      };
    }
    return { state: { ...state, bcyeIncubated: true } };
  }
  if (plate === 'gvpc-heat') {
    if (state.spreadGvpcHeatPct < 100) {
      const next = recordLegionellaMistake(
        realisticMode ? { ...state, gvpcHeatIncubated: true } : state,
        'incubated-unspread-plate'
      );
      return {
        state: next,
        error: 'incubated-unspread-plate',
      };
    }
    return { state: { ...state, gvpcHeatIncubated: true } };
  }
  if (state.spreadGvpcAcidPct < 100) {
    const next = recordLegionellaMistake(
      realisticMode ? { ...state, gvpcAcidIncubated: true } : state,
      'incubated-unspread-plate'
    );
    return {
      state: next,
      error: 'incubated-unspread-plate',
    };
  }
  return { state: { ...state, gvpcAcidIncubated: true } };
}

export function isLegionellaScene2Complete(state: LegionellaScene2State): boolean {
  return (
    state.bcyeIncubated &&
    state.gvpcHeatIncubated &&
    state.gvpcAcidIncubated &&
    state.incubationComplete
  );
}

// ---------------------------------------------------------------------------
// SCENE 3: Ground-Glass Inspection, BCYE(+Cys/-Cys) Split Confirm & Verdict
// ---------------------------------------------------------------------------
export interface LegionellaScene3State {
  inspectedPlates: LegionellaPlateId[];
  activeInspectorPlate: LegionellaPlateId;
  obliqueLightOn: boolean;
  pickedColonyWithLoop: boolean;
  streakedPlusCysPct: number;
  streakedMinusCysPct: number;
  splitIncubationPct: number;
  splitIncubated: boolean;
  latexAgglutinationTested: boolean;
  selectedCysteineVerdict: LegionellaCysteineChoice | null;
  selectedCfuOptionId: string | null;
  selectedActionVerdict: LegionellaVerdictId | null;
  submitted: boolean;
}

export function createInitialLegionellaScene3State(): LegionellaScene3State {
  return {
    inspectedPlates: ['gvpc-heat'],
    activeInspectorPlate: 'gvpc-heat',
    obliqueLightOn: false,
    pickedColonyWithLoop: false,
    streakedPlusCysPct: 0,
    streakedMinusCysPct: 0,
    splitIncubationPct: 0,
    splitIncubated: false,
    latexAgglutinationTested: false,
    selectedCysteineVerdict: null,
    selectedCfuOptionId: null,
    selectedActionVerdict: null,
    submitted: false,
  };
}

export function isSplitConfirmationComplete(state: LegionellaScene3State): boolean {
  return (
    state.streakedPlusCysPct >= 100 &&
    state.streakedMinusCysPct >= 100 &&
    state.splitIncubated
  );
}

export interface LegionellaDeductionItem {
  code: string;
  points: number;
  label: LocalizedText;
}

export interface LegionellaEvaluationResult {
  score: number;
  passed: boolean;
  cysteineCorrect: boolean;
  cfuCorrect: boolean;
  verdictCorrect: boolean;
  splitConfirmed: boolean;
  deductions: LegionellaDeductionItem[];
}

export function evaluateLegionellaFinal(params: {
  scenario: LegionellaScenario;
  scene1Mistakes: LegionellaMistakeCode[];
  scene2Mistakes: LegionellaMistakeCode[];
  scene3: LegionellaScene3State;
}): LegionellaEvaluationResult {
  const { scenario, scene1Mistakes, scene2Mistakes, scene3 } = params;
  const deductions: LegionellaDeductionItem[] = [];
  let score = 100;

  const mistakeMeta: Record<LegionellaMistakeCode, { pts: number; ar: string; en: string }> = {
    'unsealed-filtration-funnel': {
      pts: 8,
      ar: 'محاولة صبّ العينة قبل تثبيت غشاء 0.2 µm وقفل القمع',
      en: 'Attempted sample pour before seating 0.2 µm membrane & locking funnel',
    },
    'vacuum-before-sample': {
      pts: 6,
      ar: 'تشغيل مضخة التفريغ قبل صبّ عينة المياه داخل القمع',
      en: 'Activated vacuum pump before pouring water sample into funnel',
    },
    'unlocked-funnel-under-vacuum': {
      pts: 8,
      ar: 'فك قمع الترشيح قبل إتمام شفط حجم العينة 100%',
      en: 'Unlocked filtration funnel before vacuum filtration reached 100%',
    },
    'funnel-still-locked': {
      pts: 6,
      ar: 'محاولة التقاط الغشاء بالملقط قبل رفع قمع الترشيح',
      en: 'Attempted membrane pickup before removing filtration funnel',
    },
    'no-sterile-tip': {
      pts: 6,
      ar: 'استخدام الماصة الدقيقة دون تركيب طرف معقّم أولاً',
      en: 'Used micropipette without mounting a sterile tip first',
    },
    'reused-contaminated-tip': {
      pts: 10,
      ar: 'إعادة استخدام نفس الطرف بين أنابيب ومحاليل مختلفة (تلوث متبادل)',
      en: 'Reused contaminated tip across different tubes/reagents',
    },
    'overheated-water-bath': {
      pts: 12,
      ar: 'تجاوز حرارة الحمام المائي 55 °C مما يعرّض الليجيونيلا للموت الكاذب',
      en: 'Water bath exceeded 55 °C, risking false-negative thermal kill of Legionella',
    },
    'acid-too-short': {
      pts: 8,
      ar: 'زرع المعالجة الحمضية قبل بلوغ زمن التلامس الكافي في HCl–KCl',
      en: 'Plated acid-treated aliquot before sufficient HCl–KCl contact time',
    },
    'acid-overexposed': {
      pts: 12,
      ar: 'تجاوز زمن المعالجة الحمضية (> 7 min) مما يضر ببقاء الليجيونيلا',
      en: 'Exceeded acid shock window (> 7 min), damaging Legionella viability',
    },
    'plated-before-pretreatment': {
      pts: 8,
      ar: 'محاولة الزرع أو المعالجة قبل إتمام توزيع العينة والمعالجة الحرارية',
      en: 'Attempted plating or dosing before aliquoting / 50 °C heat pretreatment',
    },
    'incubated-unspread-plate': {
      pts: 8,
      ar: 'إدخال طبق فحمي للحاضنة قبل فرد العينة بناشر L المعقّم',
      en: 'Moved charcoal agar plate to incubator before spreading with sterile L-spreader',
    },
    'skipped-bcye-cys-confirm': {
      pts: 20,
      ar: 'عدم إتمام زرع التأكيد على الطبق المقسوم BCYE (+Cys / -Cys)',
      en: 'Did not complete BCYE (+Cys / -Cys) split-plate cysteine confirmation',
    },
  };

  const uniqueMistakes = Array.from(new Set([...scene1Mistakes, ...scene2Mistakes]));
  for (const code of uniqueMistakes) {
    const info = mistakeMeta[code];
    score -= info.pts;
    deductions.push({
      code,
      points: info.pts,
      label: { ar: info.ar, en: info.en },
    });
  }

  const splitConfirmed = isSplitConfirmationComplete(scene3);
  if (!splitConfirmed) {
    score -= 20;
    deductions.push({
      code: 'skipped-bcye-cys-confirm',
      points: 20,
      label: mistakeMeta['skipped-bcye-cys-confirm'],
    });
  }

  const cysteineCorrect = scene3.selectedCysteineVerdict === scenario.expectedCysteineVerdict;
  if (!cysteineCorrect) {
    score -= 20;
    deductions.push({
      code: 'wrong-cysteine-classification',
      points: 20,
      label: {
        ar: 'تحديد خاطئ لاعتمادية الحمض الأميني L-Cysteine على طبقي التأكيد',
        en: 'Incorrect L-cysteine dependency classification on BCYE(+Cys/-Cys)',
      },
    });
  }

  const chosenCfu = scenario.cfuOptions.find((o) => o.id === scene3.selectedCfuOptionId);
  const cfuCorrect = Boolean(chosenCfu?.isCorrect);
  if (!cfuCorrect) {
    score -= 25;
    deductions.push({
      code: 'wrong-cfu-calculation',
      points: 25,
      label: {
        ar: 'حساب خاطئ لتركيز الليجيونيلا المؤكد بـ CFU/L وفق معامل الحجم والترشيح',
        en: 'Incorrect confirmed CFU/L calculation per ISO 11731 volume factors',
      },
    });
  }

  const verdictCorrect = scene3.selectedActionVerdict === scenario.expectedVerdict;
  if (!verdictCorrect) {
    score -= 25;
    deductions.push({
      code: 'wrong-action-verdict',
      points: 25,
      label: {
        ar: 'قرار غير مطابق لإجراءات الصحة العامة وتقييم المخاطر وفق ISO 11731',
        en: 'Incorrect public health / disinfection action verdict per ISO 11731',
      },
    });
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const passed =
    clampedScore >= 70 && splitConfirmed && cysteineCorrect && cfuCorrect && verdictCorrect;

  return {
    score: clampedScore,
    passed,
    cysteineCorrect,
    cfuCorrect,
    verdictCorrect,
    splitConfirmed,
    deductions,
  };
}

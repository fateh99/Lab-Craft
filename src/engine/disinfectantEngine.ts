import { LocalizedText } from '../types/lab';

export type DisinfectantProtocolId = 'en1276-suspension' | 'en13697-surface';
export type DisinfectantSoilId = 'clean' | 'dirty';
export type DisinfectantAgentId = 'ipa70' | 'qac' | 'hypochlorite';
export type DisinfectantStrainId = 'atcc-15442' | 'atcc-6538';
export type DisinfectantSceneId = 'challenge' | 'neutralize' | 'verdict';

export type DisinfectantScenarioId =
  | 'effective-pass'
  | 'dirty-load-fail'
  | 'invalid-neutralizer-toxicity';

export type DisinfectantVerdictId = 'pass' | 'fail' | 'invalid';

export type DisinfectantMistakeCode =
  | 'reused-contaminated-tip'
  | 'skipped-bsa-soil'
  | 'applied-disinfectant-before-dry'
  | 'disinfectant-in-water-control'
  | 'neutralized-too-early'
  | 'overexposed-contact-time'
  | 'direct-plate-without-neutralizer'
  | 'insufficient-neutralizer-shake'
  | 'skipped-spreader-sweep';

export interface DisinfectantProtocolSpec {
  id: DisinfectantProtocolId;
  standardCode: string;
  requiredLogReduction: number;
  uspEquivLogReduction: number;
  contactTimeSeconds: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  carrierLabel: LocalizedText;
}

export const DISINFECTANT_PROTOCOLS: Record<
  DisinfectantProtocolId,
  DisinfectantProtocolSpec
> = {
  'en1276-suspension': {
    id: 'en1276-suspension',
    standardCode: 'EN 1276',
    requiredLogReduction: 5.0,
    uspEquivLogReduction: 5.0,
    contactTimeSeconds: 300, // 5:00 min
    title: {
      ar: 'اختبار التعليق الكمي (EN 1276)',
      en: 'Quantitative Suspension Test (EN 1276)',
    },
    subtitle: {
      ar: 'يتطلب خفضاً ≥ 5.0 Log₁₀ (99.999%) خلال 5 دقائق في أنبوب التفاعل',
      en: 'Requires ≥ 5.0 Log₁₀ reduction (99.999% kill) within 5 min in suspension tube',
    },
    carrierLabel: {
      ar: 'أنبوب تفاعل معقّم (10 mL)',
      en: 'Sterile Reaction Tube (10 mL)',
    },
  },
  'en13697-surface': {
    id: 'en13697-surface',
    standardCode: 'EN 13697 / USP <1072>',
    requiredLogReduction: 4.0,
    uspEquivLogReduction: 3.0,
    contactTimeSeconds: 300, // 5:00 min
    title: {
      ar: 'اختبار الأسطح المعدنية (EN 13697 / USP <1072>)',
      en: 'Stainless-Steel Surface Test (EN 13697 / USP <1072>)',
    },
    subtitle: {
      ar: 'أقراص فولاذ 316L (2 سم) — يتطلب ≥ 4.0 Log₁₀ (EN 13697) / ≥ 3.0 Log₁₀ (USP <1072>)',
      en: '316L steel discs (2 cm) — requires ≥ 4.0 Log₁₀ (EN 13697) / ≥ 3.0 Log₁₀ (USP <1072>)',
    },
    carrierLabel: {
      ar: 'قرص فولاذ مقاوم للصدأ 316L (Ø 2 cm)',
      en: '316L Stainless-Steel Coupon (Ø 2 cm)',
    },
  },
};

export interface DisinfectantSoilSpec {
  id: DisinfectantSoilId;
  bsaConcLabel: string;
  title: LocalizedText;
  subtitle: LocalizedText;
}

export const DISINFECTANT_SOILS: Record<DisinfectantSoilId, DisinfectantSoilSpec> = {
  clean: {
    id: 'clean',
    bsaConcLabel: '0.3 g/L BSA',
    title: {
      ar: 'ظروف نظيفة (Clean — 0.3 g/L BSA)',
      en: 'Clean Conditions (0.3 g/L BSA)',
    },
    subtitle: {
      ar: 'حمل بروتيني منخفض يحاكي أسطح غرف النظافة المغسولة مسبقاً',
      en: 'Low protein soil simulating pre-cleaned GMP cleanroom surfaces',
    },
  },
  dirty: {
    id: 'dirty',
    bsaConcLabel: '3.0 g/L BSA',
    title: {
      ar: 'ظروف ملوثة عضوية (Dirty — 3.0 g/L BSA)',
      en: 'Dirty Conditions (3.0 g/L BSA Organic Soil)',
    },
    subtitle: {
      ar: 'حمل عضوي مرتفع يختبر مقاومة المطهّر لتثبيط البروتين (يُضعف الكلور و QAC)',
      en: 'High organic protein load testing resistance to neutralization (quenches NaOCl & QAC)',
    },
  },
};

export interface DisinfectantAgentSpec {
  id: DisinfectantAgentId;
  shortCode: string;
  neutralizerNote: LocalizedText;
  title: LocalizedText;
}

export const DISINFECTANT_AGENTS: Record<DisinfectantAgentId, DisinfectantAgentSpec> = {
  ipa70: {
    id: 'ipa70',
    shortCode: '70% IPA',
    title: {
      ar: 'كحول أيزوبروبيل (70% IPA)',
      en: '70% Isopropyl Alcohol (70% IPA)',
    },
    neutralizerNote: {
      ar: 'يُعادَل بالتخفيف الفوري + بوليسوربات 80 في مرق D/E',
      en: 'Neutralized by dilution + Polysorbate 80 in D/E Broth',
    },
  },
  qac: {
    id: 'qac',
    shortCode: '0.5% QAC',
    title: {
      ar: 'رباعي أمونيوم 0.5% (QAC)',
      en: '0.5% Quaternary Ammonium (QAC)',
    },
    neutralizerNote: {
      ar: 'يُعادَل بالليسيثين وبوليسوربات 80 (Lecithin + Tween 80)',
      en: 'Neutralized by Lecithin + Polysorbate 80 in D/E Broth',
    },
  },
  hypochlorite: {
    id: 'hypochlorite',
    shortCode: '1000 ppm NaOCl',
    title: {
      ar: 'هيبوكلوريت الصوديوم (1000 ppm NaOCl)',
      en: 'Sodium Hypochlorite (1000 ppm NaOCl)',
    },
    neutralizerNote: {
      ar: 'يُعادَل بثيوسلفات الصوديوم (Sodium Thiosulfate) في مرق D/E',
      en: 'Neutralized by Sodium Thiosulfate in D/E Broth',
    },
  },
};

export interface DisinfectantStrainSpec {
  id: DisinfectantStrainId;
  atccCode: string;
  organismName: string;
  morphology: LocalizedText;
}

export const DISINFECTANT_STRAINS: Record<DisinfectantStrainId, DisinfectantStrainSpec> = {
  'atcc-15442': {
    id: 'atcc-15442',
    atccCode: 'ATCC 15442',
    organismName: 'Pseudomonas aeruginosa',
    morphology: {
      ar: 'عصيات سالبة لـ Gram مقاومة ومُكوّنة للغشاء الحيوي (مستعمرات مخضرّة على TSA)',
      en: 'Gram-negative biofilm-forming rod (greenish-cream colonies on TSA)',
    },
  },
  'atcc-6538': {
    id: 'atcc-6538',
    atccCode: 'ATCC 6538',
    organismName: 'Staphylococcus aureus',
    morphology: {
      ar: 'مكورات موجبة لـ Gram قياسية (مستعمرات ذهبية ملساء على TSA)',
      en: 'Gram-positive reference coccus (golden-yellow round colonies on TSA)',
    },
  },
};

export interface LogReductionOption {
  id: string;
  logR: number;
  pctKillLabel: string;
  label: LocalizedText;
  isCorrect: boolean;
}

export interface DisinfectantColonyPlateData {
  dilutionLabel: string;
  dilutionFactor: number;
  plateCountCfu: number;
  totalRecoveredCfu: number;
  log10Value: number;
  colonyDots: Array<{ x: number; y: number; r: number }>;
}

export interface DisinfectantScenario {
  scenarioId: DisinfectantScenarioId;
  protocolId: DisinfectantProtocolId;
  soilId: DisinfectantSoilId;
  agentId: DisinfectantAgentId;
  strainId: DisinfectantStrainId;
  requiredLogR: number;
  waterControl: DisinfectantColonyPlateData;
  treatedTest: DisinfectantColonyPlateData;
  neutralizerToxicity: {
    diluentControlCfu: number;
    neutralizerControlCfu: number;
    recoveryPct: number;
    valid: boolean;
  };
  calculatedLogR: number;
  percentKillText: string;
  expectedVerdict: DisinfectantVerdictId;
  calcOptions: LogReductionOption[];
  summary: LocalizedText;
}

export function calculateLog10Reduction(n0Cfu: number, naCfu: number): number {
  const safeN0 = Math.max(1, n0Cfu);
  const safeNa = Math.max(1, naCfu);
  const logR = Math.log10(safeN0) - Math.log10(safeNa);
  return Number(Math.max(0, logR).toFixed(2));
}

export function formatPercentKillFromLogR(logR: number): string {
  if (logR >= 5.5) return '99.9997%';
  if (logR >= 5.0) return '99.999%';
  if (logR >= 4.0) return '99.99%';
  if (logR >= 3.0) return '99.9%';
  if (logR >= 2.0) return '99.0%';
  const pct = (1 - Math.pow(10, -logR)) * 100;
  return `${Math.max(0, pct).toFixed(2)}%`;
}

function generateDeterministicColonyDots(
  count: number,
  seed: number
): Array<{ x: number; y: number; r: number }> {
  const clamped = Math.min(260, Math.max(0, count));
  const dots: Array<{ x: number; y: number; r: number }> = [];
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < clamped; i++) {
    const angle = nextRand() * Math.PI * 2;
    const rad = Math.sqrt(nextRand()) * 0.84;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    const r = 1.6 + nextRand() * 1.4;
    dots.push({ x: Number(x.toFixed(3)), y: Number(y.toFixed(3)), r: Number(r.toFixed(2)) });
  }
  return dots;
}

export function buildDisinfectantScenario(
  protocolId: DisinfectantProtocolId,
  soilId: DisinfectantSoilId,
  agentId: DisinfectantAgentId,
  strainId: DisinfectantStrainId,
  scenarioId: DisinfectantScenarioId
): DisinfectantScenario {
  const protocol = DISINFECTANT_PROTOCOLS[protocolId];
  const requiredLogR = protocol.requiredLogReduction;

  // Baseline untreated Water Control N0 (~2.5 x 10^7 CFU -> log10 = 7.40)
  const wcPlateCfu = 250; // on 10^-5 dilution plate
  const wcTotalCfu = 2.5e7;
  const wcLog = Number(Math.log10(wcTotalCfu).toFixed(2)); // 7.40

  let testPlateCfu = 10;
  let testDilLabel = '10⁻¹';
  let testDilFactor = 10;
  let testTotalCfu = 100; // log10 = 2.00 -> LogR = 5.40
  let diluentControlCfu = 96;
  let neutralizerControlCfu = 88;
  let expectedVerdict: DisinfectantVerdictId = 'pass';
  let summary: LocalizedText;

  if (scenarioId === 'effective-pass') {
    testPlateCfu = protocolId === 'en1276-suspension' ? 10 : 12;
    testDilLabel = '10⁻¹';
    testDilFactor = 10;
    testTotalCfu = testPlateCfu * testDilFactor; // 100 -> log10 2.00 or 120 -> log10 2.08
    diluentControlCfu = 96;
    neutralizerControlCfu = 88; // 91.7% >= 50%
    expectedVerdict = 'pass';
    summary = {
      ar: `نجح المطهّر (${DISINFECTANT_AGENTS[agentId].shortCode}) في تحقيق خفض لوغاريتمي فاق العتبة المطلوبة (≥ ${requiredLogR.toFixed(1)} Log₁₀) تحت ظروف ${DISINFECTANT_SOILS[soilId].bsaConcLabel} مع صلاحية كاملة لمعادل D/E.`,
      en: `${DISINFECTANT_AGENTS[agentId].shortCode} achieved a bactericidal Log₁₀ reduction exceeding the ≥ ${requiredLogR.toFixed(1)} Log₁₀ acceptance criterion under ${DISINFECTANT_SOILS[soilId].bsaConcLabel} with validated D/E neutralization.`,
    };
  } else if (scenarioId === 'dirty-load-fail') {
    testPlateCfu = 80;
    testDilLabel = '10⁻³';
    testDilFactor = 1000;
    testTotalCfu = 8.0e4; // log10 = 4.90 -> LogR = 7.40 - 4.90 = 2.50 (FAIL < 4.0 / 5.0)
    diluentControlCfu = 94;
    neutralizerControlCfu = 83; // 88.3% >= 50%
    expectedVerdict = 'fail';
    summary = {
      ar: `فشل المطهّر (${DISINFECTANT_AGENTS[agentId].shortCode}) بسبب التثبيط العضوي أو ضعف الفعالية: الخفض 2.50 Log₁₀ أقل من المعيار الإلزامي (≥ ${requiredLogR.toFixed(1)} Log₁₀). التنظيف المسبق للأسطح الملوثة ضروري قبل التطهير.`,
      en: `Disinfectant failed efficacy (${DISINFECTANT_AGENTS[agentId].shortCode}): 2.50 Log₁₀ reduction is below the mandatory ≥ ${requiredLogR.toFixed(1)} Log₁₀ limit due to organic BSA quenching / sub-lethal contact. Pre-cleaning is required.`,
    };
  } else {
    // invalid-neutralizer-toxicity
    testPlateCfu = 15;
    testDilLabel = '10⁻¹';
    testDilFactor = 10;
    testTotalCfu = 150;
    diluentControlCfu = 95;
    neutralizerControlCfu = 27; // 28.4% < 50% -> INVALID!
    expectedVerdict = 'invalid';
    summary = {
      ar: `الاختبار غير صالح (INVALID): استرداد شاهد سمّية المعادل (D/E Toxicity Control) بلغ 28% فقط (< 50% من شاهد الممدّد). المحلول المعادل نفسه سامٌ للبكتيريا ويجب استبداله والتحقق منه أولاً!`,
      en: `INVALID ASSAY: Neutralizer Toxicity Control recovered only 28% (< 50% of Diluent Control). The neutralizer system is toxic to the test strain and must be reformulated & validated first.`,
    };
  }

  const testLog = Number(Math.log10(testTotalCfu).toFixed(2));
  const calculatedLogR = Number((wcLog - testLog).toFixed(2));
  const percentKillText = formatPercentKillFromLogR(calculatedLogR);
  const recoveryPct = Number(
    ((neutralizerControlCfu / diluentControlCfu) * 100).toFixed(1)
  );

  // Build 3 multiple-choice Log10 options (with common student pitfalls)
  const wrongAdded = Number((wcLog + testLog).toFixed(2));
  const wrongHalf = Number(Math.max(0.8, calculatedLogR - 1.5).toFixed(2));
  const rawOptions: LogReductionOption[] = [
    {
      id: 'opt-correct',
      logR: calculatedLogR,
      pctKillLabel: percentKillText,
      label: {
        ar: `${calculatedLogR.toFixed(2)} Log₁₀ (${percentKillText} قتل) — (${wcLog.toFixed(2)} − ${testLog.toFixed(2)})`,
        en: `${calculatedLogR.toFixed(2)} Log₁₀ (${percentKillText} kill) — (${wcLog.toFixed(2)} − ${testLog.toFixed(2)})`,
      },
      isCorrect: true,
    },
    {
      id: 'opt-under',
      logR: wrongHalf,
      pctKillLabel: formatPercentKillFromLogR(wrongHalf),
      label: {
        ar: `${wrongHalf.toFixed(2)} Log₁₀ (${formatPercentKillFromLogR(wrongHalf)} قتل)`,
        en: `${wrongHalf.toFixed(2)} Log₁₀ (${formatPercentKillFromLogR(wrongHalf)} kill)`,
      },
      isCorrect: false,
    },
    {
      id: 'opt-sum',
      logR: wrongAdded,
      pctKillLabel: '99.999999%',
      label: {
        ar: `${wrongAdded.toFixed(2)} Log₁₀ (جمع اللوغاريتمين بالخطأ)`,
        en: `${wrongAdded.toFixed(2)} Log₁₀ (erroneous log addition)`,
      },
      isCorrect: false,
    },
  ];

  // Deterministic order shift so correct option isn't always index 0
  const shift =
    (protocolId.length + soilId.length + scenarioId.length) % rawOptions.length;
  const calcOptions = rawOptions.map(
    (_, idx) => rawOptions[(idx + shift) % rawOptions.length]
  );

  return {
    scenarioId,
    protocolId,
    soilId,
    agentId,
    strainId,
    requiredLogR,
    waterControl: {
      dilutionLabel: '10⁻⁵',
      dilutionFactor: 1e5,
      plateCountCfu: wcPlateCfu,
      totalRecoveredCfu: wcTotalCfu,
      log10Value: wcLog,
      colonyDots: generateDeterministicColonyDots(240, 101 + strainId.length),
    },
    treatedTest: {
      dilutionLabel: testDilLabel,
      dilutionFactor: testDilFactor,
      plateCountCfu: testPlateCfu,
      totalRecoveredCfu: testTotalCfu,
      log10Value: testLog,
      colonyDots: generateDeterministicColonyDots(testPlateCfu, 409 + testPlateCfu),
    },
    neutralizerToxicity: {
      diluentControlCfu,
      neutralizerControlCfu,
      recoveryPct,
      valid: recoveryPct >= 50,
    },
    calculatedLogR,
    percentKillText,
    expectedVerdict,
    calcOptions,
    summary,
  };
}

export function applyDisinfectantRealisticConsequences(
  scenario: DisinfectantScenario,
  mistakes: DisinfectantMistakeCode[]
): DisinfectantScenario {
  if (mistakes.length === 0) return scenario;

  let wcPlateCfu = scenario.waterControl.plateCountCfu;
  let wcTotalCfu = scenario.waterControl.totalRecoveredCfu;
  let wcDilLabel = scenario.waterControl.dilutionLabel;
  let wcDilFactor = scenario.waterControl.dilutionFactor;

  let testPlateCfu = scenario.treatedTest.plateCountCfu;
  let testTotalCfu = scenario.treatedTest.totalRecoveredCfu;
  let testDilLabel = scenario.treatedTest.dilutionLabel;
  let testDilFactor = scenario.treatedTest.dilutionFactor;

  if (mistakes.includes('disinfectant-in-water-control')) {
    wcPlateCfu = 2;
    wcDilLabel = '10⁻²';
    wcDilFactor = 100;
    wcTotalCfu = 200; // Disinfectant poisoned N0 control
  }

  if (
    mistakes.includes('direct-plate-without-neutralizer') ||
    mistakes.includes('overexposed-contact-time')
  ) {
    // Carryover disinfectant on agar or >6 min exposure causes false-zero survivors!
    testPlateCfu = 0;
    testDilLabel = '10⁻¹';
    testDilFactor = 10;
    testTotalCfu = 1; // Clamped to 1 for log10 = 0.00
  } else if (mistakes.includes('neutralized-too-early')) {
    testPlateCfu = 180;
    testDilLabel = '10⁻⁴';
    testDilFactor = 1e4;
    testTotalCfu = 1.8e6;
  } else if (mistakes.includes('insufficient-neutralizer-shake')) {
    testPlateCfu = Math.max(1, Math.round(testPlateCfu * 0.4));
    testTotalCfu = Math.max(10, Math.round(testTotalCfu * 0.4));
  }

  const wcLog = Number(Math.log10(Math.max(1, wcTotalCfu)).toFixed(2));
  const testLog = Number(Math.log10(Math.max(1, testTotalCfu)).toFixed(2));
  const calculatedLogR = Number(Math.max(0, wcLog - testLog).toFixed(2));
  const percentKillText = formatPercentKillFromLogR(calculatedLogR);

  const expectedVerdict: DisinfectantVerdictId = !scenario.neutralizerToxicity.valid
    ? 'invalid'
    : calculatedLogR >= scenario.requiredLogR
      ? 'pass'
      : 'fail';

  const wrongAdded = Number((wcLog + testLog).toFixed(2));
  const wrongHalf = Number(Math.max(0.8, calculatedLogR - 1.5).toFixed(2));
  const calcOptions: LogReductionOption[] = [
    {
      id: 'opt-correct',
      logR: calculatedLogR,
      pctKillLabel: percentKillText,
      label: {
        ar: `${calculatedLogR.toFixed(2)} Log₁₀ (${percentKillText} قتل) — (${wcLog.toFixed(2)} − ${testLog.toFixed(2)})`,
        en: `${calculatedLogR.toFixed(2)} Log₁₀ (${percentKillText} kill) — (${wcLog.toFixed(2)} − ${testLog.toFixed(2)})`,
      },
      isCorrect: true,
    },
    {
      id: 'opt-under',
      logR: wrongHalf,
      pctKillLabel: formatPercentKillFromLogR(wrongHalf),
      label: {
        ar: `${wrongHalf.toFixed(2)} Log₁₀ (${formatPercentKillFromLogR(wrongHalf)} قتل)`,
        en: `${wrongHalf.toFixed(2)} Log₁₀ (${formatPercentKillFromLogR(wrongHalf)} kill)`,
      },
      isCorrect: false,
    },
    {
      id: 'opt-sum',
      logR: wrongAdded,
      pctKillLabel: '99.999999%',
      label: {
        ar: `${wrongAdded.toFixed(2)} Log₁₀ (جمع اللوغاريتمين بالخطأ)`,
        en: `${wrongAdded.toFixed(2)} Log₁₀ (erroneous log addition)`,
      },
      isCorrect: false,
    },
  ];

  return {
    ...scenario,
    waterControl: {
      dilutionLabel: wcDilLabel,
      dilutionFactor: wcDilFactor,
      plateCountCfu: wcPlateCfu,
      totalRecoveredCfu: wcTotalCfu,
      log10Value: wcLog,
      colonyDots: generateDeterministicColonyDots(Math.min(240, wcPlateCfu), 101 + wcPlateCfu),
    },
    treatedTest: {
      dilutionLabel: testDilLabel,
      dilutionFactor: testDilFactor,
      plateCountCfu: testPlateCfu,
      totalRecoveredCfu: testTotalCfu,
      log10Value: testLog,
      colonyDots: generateDeterministicColonyDots(testPlateCfu, 409 + testPlateCfu),
    },
    calculatedLogR,
    percentKillText,
    expectedVerdict,
    calcOptions,
  };
}

export function pickRandomDisinfectantScenario(
  protocolId: DisinfectantProtocolId,
  soilId: DisinfectantSoilId,
  agentId: DisinfectantAgentId,
  strainId: DisinfectantStrainId,
  rng: () => number = Math.random
): DisinfectantScenario {
  const pool: DisinfectantScenarioId[] =
    soilId === 'dirty' && agentId !== 'ipa70'
      ? ['dirty-load-fail', 'effective-pass', 'invalid-neutralizer-toxicity']
      : ['effective-pass', 'dirty-load-fail', 'invalid-neutralizer-toxicity'];
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return buildDisinfectantScenario(protocolId, soilId, agentId, strainId, pool[idx]);
}

// ==================== SCENE 1: CHALLENGE PREPARATION ====================

export type PipetteLoadKind =
  | null
  | 'bsa'
  | 'atcc'
  | 'disinfectant'
  | 'neutralized-test'
  | 'water-control';

export interface DisinfectantScene1State {
  hasFreshTip: boolean;
  tipContaminant: PipetteLoadKind;
  pipetteLoad: PipetteLoadKind;
  bsaAddedToTest: boolean;
  bsaAddedToControl: boolean;
  inoculumInTest: boolean;
  inoculumInControl: boolean;
  /** Surface carrier mode: 0..100 drying progress under laminar airflow */
  couponDriedPct: number;
  disinfectantApplied: boolean;
  mistakes: DisinfectantMistakeCode[];
}

export function createInitialDisinfectantScene1State(
  protocolId: DisinfectantProtocolId
): DisinfectantScene1State {
  return {
    hasFreshTip: false,
    tipContaminant: null,
    pipetteLoad: null,
    bsaAddedToTest: false,
    bsaAddedToControl: false,
    inoculumInTest: false,
    inoculumInControl: false,
    couponDriedPct: protocolId === 'en1276-suspension' ? 100 : 0,
    disinfectantApplied: false,
    mistakes: [],
  };
}

function appendMistake(
  mistakes: DisinfectantMistakeCode[],
  code: DisinfectantMistakeCode
): DisinfectantMistakeCode[] {
  return mistakes.includes(code) ? mistakes : [...mistakes, code];
}

export function attachSterileTip(
  state: DisinfectantScene1State
): DisinfectantScene1State {
  return {
    ...state,
    hasFreshTip: true,
    tipContaminant: null,
    pipetteLoad: null,
  };
}

export function ejectPipetteTip(
  state: DisinfectantScene1State
): DisinfectantScene1State {
  return {
    ...state,
    hasFreshTip: false,
    tipContaminant: null,
    pipetteLoad: null,
  };
}

export function aspirateScene1Reagent(
  state: DisinfectantScene1State,
  reagent: 'bsa' | 'atcc' | 'disinfectant',
  realisticMode = false
): { next: DisinfectantScene1State; mistake: DisinfectantMistakeCode | null } {
  if (!state.hasFreshTip && !realisticMode) {
    return { next: state, mistake: null };
  }
  if (state.tipContaminant !== null && state.tipContaminant !== reagent) {
    return {
      next: {
        ...state,
        hasFreshTip: realisticMode ? true : state.hasFreshTip,
        pipetteLoad: realisticMode ? reagent : state.pipetteLoad,
        tipContaminant: realisticMode ? reagent : state.tipContaminant,
        mistakes: appendMistake(state.mistakes, 'reused-contaminated-tip'),
      },
      mistake: 'reused-contaminated-tip',
    };
  }
  return {
    next: {
      ...state,
      hasFreshTip: true,
      pipetteLoad: reagent,
      tipContaminant: reagent,
    },
    mistake: null,
  };
}

export function dispenseScene1ToVessel(
  state: DisinfectantScene1State,
  protocolId: DisinfectantProtocolId,
  vessel: 'test' | 'control',
  realisticMode = false
): { next: DisinfectantScene1State; mistake: DisinfectantMistakeCode | null } {
  const load = state.pipetteLoad;
  if (!load) return { next: state, mistake: null };

  if (load === 'bsa') {
    return {
      next: {
        ...state,
        pipetteLoad: null,
        bsaAddedToTest: vessel === 'test' ? true : state.bsaAddedToTest,
        bsaAddedToControl: vessel === 'control' ? true : state.bsaAddedToControl,
      },
      mistake: null,
    };
  }

  if (load === 'atcc') {
    const hasBsa = vessel === 'test' ? state.bsaAddedToTest : state.bsaAddedToControl;
    if (!hasBsa) {
      return {
        next: {
          ...state,
          pipetteLoad: realisticMode ? null : state.pipetteLoad,
          inoculumInTest: realisticMode && vessel === 'test' ? true : state.inoculumInTest,
          inoculumInControl: realisticMode && vessel === 'control' ? true : state.inoculumInControl,
          mistakes: appendMistake(state.mistakes, 'skipped-bsa-soil'),
        },
        mistake: 'skipped-bsa-soil',
      };
    }
    return {
      next: {
        ...state,
        pipetteLoad: null,
        inoculumInTest: vessel === 'test' ? true : state.inoculumInTest,
        inoculumInControl: vessel === 'control' ? true : state.inoculumInControl,
      },
      mistake: null,
    };
  }

  if (load === 'disinfectant') {
    if (vessel === 'control') {
      return {
        next: {
          ...state,
          pipetteLoad: realisticMode ? null : state.pipetteLoad,
          mistakes: appendMistake(state.mistakes, 'disinfectant-in-water-control'),
        },
        mistake: 'disinfectant-in-water-control',
      };
    }
    if (!state.bsaAddedToTest || !state.inoculumInTest) {
      return {
        next: {
          ...state,
          pipetteLoad: realisticMode ? null : state.pipetteLoad,
          disinfectantApplied: realisticMode ? true : state.disinfectantApplied,
          mistakes: appendMistake(state.mistakes, 'skipped-bsa-soil'),
        },
        mistake: 'skipped-bsa-soil',
      };
    }
    if (protocolId === 'en13697-surface' && state.couponDriedPct < 99) {
      return {
        next: {
          ...state,
          pipetteLoad: realisticMode ? null : state.pipetteLoad,
          disinfectantApplied: realisticMode ? true : state.disinfectantApplied,
          mistakes: appendMistake(state.mistakes, 'applied-disinfectant-before-dry'),
        },
        mistake: 'applied-disinfectant-before-dry',
      };
    }
    return {
      next: {
        ...state,
        pipetteLoad: null,
        disinfectantApplied: true,
      },
      mistake: null,
    };
  }

  return { next: state, mistake: null };
}

export function advanceCouponDrying(
  state: DisinfectantScene1State,
  deltaPct: number
): DisinfectantScene1State {
  if (!state.inoculumInTest || state.couponDriedPct >= 100) return state;
  const nextPct = Math.min(100, state.couponDriedPct + deltaPct);
  return {
    ...state,
    couponDriedPct: nextPct,
  };
}

export function isDisinfectantScene1Complete(
  state: DisinfectantScene1State,
  protocolId: DisinfectantProtocolId,
  realisticMode = false
): boolean {
  if (realisticMode) {
    return (
      state.inoculumInTest &&
      state.inoculumInControl &&
      state.disinfectantApplied
    );
  }
  const driedOk =
    protocolId === 'en1276-suspension' ? true : state.couponDriedPct >= 99;
  return (
    state.bsaAddedToTest &&
    state.bsaAddedToControl &&
    state.inoculumInTest &&
    state.inoculumInControl &&
    driedOk &&
    state.disinfectantApplied
  );
}

// ==================== SCENE 2: CONTACT TIME, D/E NEUTRALIZATION & INCUBATION ====================

export interface DisinfectantScene2State {
  /** Contact clock seconds (0 .. 420; green target window is 290..310 = 4:50..5:10) */
  contactElapsedSec: number;
  timerRunning: boolean;
  /** Whether test aliquot/coupon has entered D/E Neutralizing Broth */
  transferredToNeutralizer: boolean;
  /** Side-to-side shaking/vortexing with glass beads (0..100%) */
  neutralizerShakenPct: number;
  /** Plated aliquots onto TSA plates */
  controlPlatedOnTsa: boolean;
  testPlatedOnTsa: boolean;
  /** Spread smoothly with sterile L-spreader (0..100%) */
  controlSpreadPct: number;
  testSpreadPct: number;
  /** Dragged into 36 °C incubator */
  controlIncubated: boolean;
  testIncubated: boolean;
  incubationHours: number;
  hasFreshTip: boolean;
  pipetteLoad: 'neutralized-test' | 'water-control' | null;
  mistakes: DisinfectantMistakeCode[];
}

export function createInitialDisinfectantScene2State(): DisinfectantScene2State {
  return {
    contactElapsedSec: 0,
    timerRunning: true,
    transferredToNeutralizer: false,
    neutralizerShakenPct: 0,
    controlPlatedOnTsa: false,
    testPlatedOnTsa: false,
    controlSpreadPct: 0,
    testSpreadPct: 0,
    controlIncubated: false,
    testIncubated: false,
    incubationHours: 0,
    hasFreshTip: true,
    pipetteLoad: null,
    mistakes: [],
  };
}

export function isContactWindowValid(seconds: number): boolean {
  return seconds >= 290 && seconds <= 315;
}

export function tickContactTimer(
  state: DisinfectantScene2State,
  deltaSec: number
): { next: DisinfectantScene2State; overexposedTriggered: boolean } {
  if (!state.timerRunning || state.transferredToNeutralizer) {
    return { next: state, overexposedTriggered: false };
  }
  const prevSec = state.contactElapsedSec;
  const nextSec = Math.min(420, prevSec + deltaSec);
  const crossedOverexposure = prevSec <= 360 && nextSec > 360;
  return {
    next: {
      ...state,
      contactElapsedSec: nextSec,
      mistakes: crossedOverexposure
        ? appendMistake(state.mistakes, 'overexposed-contact-time')
        : state.mistakes,
    },
    overexposedTriggered: crossedOverexposure,
  };
}

export function transferToNeutralizer(
  state: DisinfectantScene2State,
  realisticMode = false
): { next: DisinfectantScene2State; mistake: DisinfectantMistakeCode | null } {
  if (state.transferredToNeutralizer) {
    return { next: state, mistake: null };
  }
  if (state.contactElapsedSec < 290) {
    return {
      next: {
        ...state,
        timerRunning: realisticMode ? false : state.timerRunning,
        transferredToNeutralizer: realisticMode ? true : state.transferredToNeutralizer,
        mistakes: appendMistake(state.mistakes, 'neutralized-too-early'),
      },
      mistake: 'neutralized-too-early',
    };
  }
  const overexposed = state.contactElapsedSec > 360;
  return {
    next: {
      ...state,
      timerRunning: false,
      transferredToNeutralizer: true,
      mistakes: overexposed
        ? appendMistake(state.mistakes, 'overexposed-contact-time')
        : state.mistakes,
    },
    mistake: overexposed ? 'overexposed-contact-time' : null,
  };
}

export function advanceNeutralizerShake(
  state: DisinfectantScene2State,
  deltaPct: number
): DisinfectantScene2State {
  if (!state.transferredToNeutralizer || state.neutralizerShakenPct >= 100) {
    return state;
  }
  return {
    ...state,
    neutralizerShakenPct: Math.min(100, state.neutralizerShakenPct + deltaPct),
  };
}

export function attemptDirectPlateFromTest(
  state: DisinfectantScene2State,
  realisticMode = false
): DisinfectantScene2State {
  return {
    ...state,
    timerRunning: realisticMode ? false : state.timerRunning,
    testPlatedOnTsa: realisticMode ? true : state.testPlatedOnTsa,
    pipetteLoad: realisticMode ? null : state.pipetteLoad,
    mistakes: appendMistake(state.mistakes, 'direct-plate-without-neutralizer'),
  };
}

export function dispenseTsaRecoveryPlate(
  state: DisinfectantScene2State,
  target: 'control' | 'test',
  realisticMode = false
): { next: DisinfectantScene2State; mistake: DisinfectantMistakeCode | null } {
  if (target === 'control') {
    return {
      next: {
        ...state,
        controlPlatedOnTsa: true,
        pipetteLoad: null,
      },
      mistake: null,
    };
  }
  if (!state.transferredToNeutralizer) {
    return {
      next: attemptDirectPlateFromTest(state, realisticMode),
      mistake: 'direct-plate-without-neutralizer',
    };
  }
  if (state.neutralizerShakenPct < 99) {
    return {
      next: {
        ...state,
        testPlatedOnTsa: realisticMode ? true : state.testPlatedOnTsa,
        pipetteLoad: realisticMode ? null : state.pipetteLoad,
        mistakes: appendMistake(state.mistakes, 'insufficient-neutralizer-shake'),
      },
      mistake: 'insufficient-neutralizer-shake',
    };
  }
  return {
    next: {
      ...state,
      testPlatedOnTsa: true,
      pipetteLoad: null,
    },
    mistake: null,
  };
}

export function advanceTsaSpread(
  state: DisinfectantScene2State,
  target: 'control' | 'test',
  deltaPct: number
): DisinfectantScene2State {
  if (target === 'control') {
    if (!state.controlPlatedOnTsa || state.controlSpreadPct >= 100) return state;
    return {
      ...state,
      controlSpreadPct: Math.min(100, state.controlSpreadPct + deltaPct),
    };
  }
  if (!state.testPlatedOnTsa || state.testSpreadPct >= 100) return state;
  return {
    ...state,
    testSpreadPct: Math.min(100, state.testSpreadPct + deltaPct),
  };
}

export function incubateTsaPlate(
  state: DisinfectantScene2State,
  target: 'control' | 'test',
  realisticMode = false
): { next: DisinfectantScene2State; mistake: DisinfectantMistakeCode | null } {
  if (target === 'control') {
    if (!state.controlPlatedOnTsa) return { next: state, mistake: null };
    if (state.controlSpreadPct < 99) {
      return {
        next: {
          ...state,
          controlIncubated: realisticMode ? true : state.controlIncubated,
          mistakes: appendMistake(state.mistakes, 'skipped-spreader-sweep'),
        },
        mistake: 'skipped-spreader-sweep',
      };
    }
    return {
      next: { ...state, controlIncubated: true },
      mistake: null,
    };
  }
  if (!state.testPlatedOnTsa) return { next: state, mistake: null };
  if (state.testSpreadPct < 99) {
    return {
      next: {
        ...state,
        testIncubated: realisticMode ? true : state.testIncubated,
        mistakes: appendMistake(state.mistakes, 'skipped-spreader-sweep'),
      },
      mistake: 'skipped-spreader-sweep',
    };
  }
  return {
    next: { ...state, testIncubated: true },
    mistake: null,
  };
}

export function isDisinfectantScene2Complete(
  state: DisinfectantScene2State,
  realisticMode = false
): boolean {
  if (realisticMode) {
    return (
      state.controlIncubated &&
      state.testIncubated &&
      state.incubationHours >= 48
    );
  }
  return (
    state.transferredToNeutralizer &&
    state.neutralizerShakenPct >= 99 &&
    state.controlIncubated &&
    state.testIncubated &&
    state.incubationHours >= 48
  );
}

// ==================== SCENE 3: COLONY COUNTING, LOG10 & VERDICT ====================

export interface DisinfectantScene3State {
  inspectedControlPlate: boolean;
  inspectedTestPlate: boolean;
  inspectedNeutralizerControl: boolean;
  selectedCalcOptionId: string | null;
  selectedVerdict: DisinfectantVerdictId | null;
  submitted: boolean;
}

export function createInitialDisinfectantScene3State(): DisinfectantScene3State {
  return {
    inspectedControlPlate: false,
    inspectedTestPlate: false,
    inspectedNeutralizerControl: false,
    selectedCalcOptionId: null,
    selectedVerdict: null,
    submitted: false,
  };
}

export interface DisinfectantDeductionItem {
  code: string;
  points: number;
  label: LocalizedText;
}

export interface DisinfectantEvaluationResult {
  score: number;
  passed: boolean;
  calculationCorrect: boolean;
  verdictCorrect: boolean;
  deductions: DisinfectantDeductionItem[];
}

export function evaluateDisinfectantFinal(params: {
  scenario: DisinfectantScenario;
  scene1Mistakes: DisinfectantMistakeCode[];
  scene2Mistakes: DisinfectantMistakeCode[];
  selectedCalcOptionId: string | null;
  selectedVerdict: DisinfectantVerdictId | null;
}): DisinfectantEvaluationResult {
  const {
    scenario,
    scene1Mistakes,
    scene2Mistakes,
    selectedCalcOptionId,
    selectedVerdict,
  } = params;

  const chosenOpt = scenario.calcOptions.find((o) => o.id === selectedCalcOptionId);
  const calculationCorrect = Boolean(chosenOpt?.isCorrect);
  const verdictCorrect = selectedVerdict === scenario.expectedVerdict;

  const deductions: DisinfectantDeductionItem[] = [];
  const allMistakes = Array.from(new Set([...scene1Mistakes, ...scene2Mistakes]));

  const mistakeCatalog: Record<
    DisinfectantMistakeCode,
    { points: number; label: LocalizedText }
  > = {
    'reused-contaminated-tip': {
      points: 10,
      label: {
        ar: 'إعادة استخدام طرف ماصة ملوّث بين الكواشف (-10%)',
        en: 'Reused contaminated pipette tip across reagents (-10%)',
      },
    },
    'skipped-bsa-soil': {
      points: 12,
      label: {
        ar: 'إغفال إضافة المادة المتداخلة BSA قبل التحدي (-12%)',
        en: 'Attempted challenge before adding BSA interfering substance (-12%)',
      },
    },
    'applied-disinfectant-before-dry': {
      points: 14,
      label: {
        ar: 'تطبيق المطهّر على القرص قبل جفاف اللقاح (-14%)',
        en: 'Applied disinfectant before ATCC+BSA film dried on stainless coupon (-14%)',
      },
    },
    'disinfectant-in-water-control': {
      points: 15,
      label: {
        ar: 'إضافة المطهّر بالخطأ إلى شاهد الماء الصلب (-15%)',
        en: 'Dispensed disinfectant into untreated Hard Water Control (-15%)',
      },
    },
    'neutralized-too-early': {
      points: 12,
      label: {
        ar: 'سحب العينة للمعادلة قبل اكتمال زمن التلامس 5:00 min (-12%)',
        en: 'Neutralized sample before completing the 5:00 min contact window (-12%)',
      },
    },
    'overexposed-contact-time': {
      points: 12,
      label: {
        ar: 'تجاوز زمن التلامس المحدد (> 6:00 min) مما يضخّم الفعالية (-12%)',
        en: 'Exceeded 6:00 contact window, inflating kill rate (-12%)',
      },
    },
    'direct-plate-without-neutralizer': {
      points: 18,
      label: {
        ar: 'محاولة الزرع المباشر على TSA دون مرق المعادلة D/E (-18%)',
        en: 'Attempted direct TSA plating without D/E chemical neutralization (-18%)',
      },
    },
    'insufficient-neutralizer-shake': {
      points: 8,
      label: {
        ar: 'الزرع قبل إتمام رجّ مرق D/E والخرز الزجاجي 100% (-8%)',
        en: 'Plated before completing 100% D/E glass-bead vortex shaking (-8%)',
      },
    },
    'skipped-spreader-sweep': {
      points: 8,
      label: {
        ar: 'محاولة الحضن قبل فرد العينة بناشر L المعقّم (-8%)',
        en: 'Attempted incubation before spreading TSA plates with sterile L-spreader (-8%)',
      },
    },
  };

  for (const m of allMistakes) {
    const info = mistakeCatalog[m];
    deductions.push({ code: m, points: info.points, label: info.label });
  }

  if (!calculationCorrect) {
    deductions.push({
      code: 'wrong-log10-calc',
      points: 20,
      label: {
        ar: 'خطأ في حساب الخفض اللوغاريتمي Log₁₀(N₀) − Log₁₀(Nₐ) (-20%)',
        en: 'Incorrect Log₁₀ reduction math: Log₁₀(N₀) − Log₁₀(Nₐ) (-20%)',
      },
    });
  }

  if (!verdictCorrect) {
    deductions.push({
      code: 'wrong-verdict',
      points: 25,
      label: {
        ar: 'قرار الجودة النهائي غير مطابق لعتبة المعيار وصلاحية المعادل (-25%)',
        en: 'Final QC verdict mismatched required Log₁₀ threshold / neutralizer validity (-25%)',
      },
    });
  }

  const totalDeduction = deductions.reduce((sum, d) => sum + d.points, 0);
  const score = Math.max(0, 100 - totalDeduction);
  const passed = calculationCorrect && verdictCorrect && score >= 70;

  return {
    score,
    passed,
    calculationCorrect,
    verdictCorrect,
    deductions,
  };
}

import { LocalizedText } from '../types/lab';

export type SurfaceIndustryId = 'pharma' | 'food';
export type SurfaceAssayMethod = 'atp' | 'culture';
export type SurfaceSceneId = 'setup' | 1 | 2 | 3;
export type SurfaceVerdictChoice = 'pass' | 'caution' | 'fail';
export type SwabPassPhase = 'horizontal' | 'vertical' | 'diagonal' | 'done';

export type SurfaceScenarioId =
  | 'pharma-pass-clean'
  | 'pharma-caution-borderline'
  | 'pharma-fail-biofilm'
  | 'food-pass-clean'
  | 'food-caution-borderline'
  | 'food-fail-biofilm';

export const SURFACE_HYGIENE_XP_REWARD = 540;
export const SURFACE_TEMPLATE_AREA_CM2 = 100;
export const NEUTRALIZER_TOTAL_VOLUME_ML = 10;
export const PLATED_ALIQUOT_VOLUME_ML = 1;

export interface SurfaceIndustrySpec {
  id: SurfaceIndustryId;
  badge: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  surfaceName: LocalizedText;
  alloyGrade: string;
  standardRef: string;
  neutralizerName: LocalizedText;
  sanitizerNote: LocalizedText;
  agarMedium: string;
  agarMediumFull: LocalizedText;
  incubationTempC: number;
  incubationHoursLabel: string;
  atpLimits: {
    passMax: number;
    cautionMax: number;
    label: LocalizedText;
  };
  cultureLimits: {
    /** Maximum CFU/100 cm² that still qualifies as PASS (inclusive). */
    passMaxInclusive: number;
    /** Maximum CFU/100 cm² that qualifies as CAUTION (inclusive); above this is FAIL. */
    cautionMaxInclusive: number;
    /** Display notation (e.g. "≤ 25" for Pharma, "< 100" for Food). */
    passRuleDisplay: string;
    cautionRuleDisplay: string;
    failRuleDisplay: string;
    label: LocalizedText;
  };
}

export const SURFACE_INDUSTRIES: Record<SurfaceIndustryId, SurfaceIndustrySpec> = {
  pharma: {
    id: 'pharma',
    badge: { ar: 'تصنيع دوائي GMP', en: 'Pharma GMP' },
    title: {
      ar: 'خط الإنتاج الدوائي (GMP)',
      en: 'Pharmaceutical GMP Production Line',
    },
    subtitle: {
      ar: 'فولاذ مقاوم للصدأ 316L — قمع مكبس الأقراص وفوهة التعبئة',
      en: '316L Stainless Steel — Tablet Press Hopper & Filling Nozzle',
    },
    surfaceName: {
      ar: 'سطح قمع مكبس الأقراص (316L)',
      en: 'Tablet Press Hopper Surface (316L)',
    },
    alloyGrade: 'SS 316L',
    standardRef: 'ISO 18593 / EU GMP Annex 1 / USP <1116>',
    neutralizerName: {
      ar: 'مرق D/E المعادل (10 mL)',
      en: 'D/E Neutralizing Broth (10 mL)',
    },
    sanitizerNote: {
      ar: 'يعادل بقايا كحول IPA 70% وحمض البيراسيتيك',
      en: 'Neutralizes residual 70% IPA & Peracetic Acid',
    },
    agarMedium: 'TSA',
    agarMediumFull: {
      ar: 'آغار الصويا التربتوني (TSA)',
      en: 'Tryptic Soy Agar (TSA)',
    },
    incubationTempC: 30,
    incubationHoursLabel: '48–72 h',
    atpLimits: {
      passMax: 10,
      cautionMax: 30,
      label: {
        ar: 'مطابق ≤ 10 | تحذير 11–30 | راسب > 30 RLU',
        en: 'PASS ≤ 10 | CAUTION 11–30 | FAIL > 30 RLU',
      },
    },
    cultureLimits: {
      passMaxInclusive: 25,
      cautionMaxInclusive: 50,
      passRuleDisplay: '≤ 25',
      cautionRuleDisplay: '26–50',
      failRuleDisplay: '> 50',
      label: {
        ar: 'مطابق ≤ 25 | تحذير 26–50 | راسب > 50 CFU/100 cm²',
        en: 'PASS ≤ 25 | CAUTION 26–50 | FAIL > 50 CFU/100 cm²',
      },
    },
  },
  food: {
    id: 'food',
    badge: { ar: 'أغذية وألبان HACCP', en: 'Food & Dairy HACCP' },
    title: {
      ar: 'خط الأغذية والألبان (HACCP)',
      en: 'Food & Dairy HACCP Line',
    },
    subtitle: {
      ar: 'فولاذ مقاوم للصدأ 304 — سير النقل ومنضدة التعبئة بعد CIP',
      en: '304 Stainless Steel — Post-CIP Conveyor Belt & Filling Table',
    },
    surfaceName: {
      ar: 'سطح سير النقل الفولاذي (304)',
      en: 'Stainless Conveyor Surface (304)',
    },
    alloyGrade: 'SS 304',
    standardRef: 'ISO 18593 / HACCP Pre-Op Sanitation',
    neutralizerName: {
      ar: 'مرق Letheen / D/E المعادل (10 mL)',
      en: 'Letheen / D/E Neutralizer (10 mL)',
    },
    sanitizerNote: {
      ar: 'يعادل بقايا مركبات الأمونيوم الرباعية (QAC) وحمض البيراسيتيك',
      en: 'Neutralizes residual QAC & Peracetic Acid sanitizers',
    },
    agarMedium: 'PCA',
    agarMediumFull: {
      ar: 'آغار التعداد الطبقِي (PCA)',
      en: 'Plate Count Agar (PCA)',
    },
    incubationTempC: 30,
    incubationHoursLabel: '48–72 h',
    atpLimits: {
      passMax: 30,
      cautionMax: 100,
      label: {
        ar: 'مطابق ≤ 30 | تحذير 31–100 | راسب > 100 RLU',
        en: 'PASS ≤ 30 | CAUTION 31–100 | FAIL > 100 RLU',
      },
    },
    cultureLimits: {
      passMaxInclusive: 99,
      cautionMaxInclusive: 500,
      passRuleDisplay: '< 100',
      cautionRuleDisplay: '100–500',
      failRuleDisplay: '> 500',
      label: {
        ar: 'مطابق < 100 | تحذير 100–500 | راسب > 500 CFU/100 cm²',
        en: 'PASS < 100 | CAUTION 100–500 | FAIL > 500 CFU/100 cm²',
      },
    },
  },
};

export interface SurfaceScenarioSpec {
  id: SurfaceScenarioId;
  industryId: SurfaceIndustryId;
  expectedVerdict: SurfaceVerdictChoice;
  title: LocalizedText;
  lotCode: string;
  stationLocation: LocalizedText;
  /** True RLU reading produced by ATP Bioluminescence luminometer */
  trueRlu: number;
  /** True viable colony count N observed on the 1.0 mL spread plate */
  plateColonies: number;
  rootCauseNote: LocalizedText;
}

export const SURFACE_SCENARIOS: Record<SurfaceScenarioId, SurfaceScenarioSpec> = {
  'pharma-pass-clean': {
    id: 'pharma-pass-clean',
    industryId: 'pharma',
    expectedVerdict: 'pass',
    title: {
      ar: 'قمع مكبس الأقراص بعد دورة CIP — نظيف ومطابق',
      en: 'Post-CIP Tablet Press Hopper — Verified Clean',
    },
    lotCode: 'GMP-316L-084',
    stationLocation: {
      ar: 'منطقة التلامس المباشر — خط الضغط رقم 2',
      en: 'Direct Product Contact — Compression Line #2',
    },
    trueRlu: 6,
    plateColonies: 1, // 1 × 10 = 10 CFU / 100 cm² (≤ 25 PASS)
    rootCauseNote: {
      ar: 'تم إكمال دورة التنظيف والتعقيم (CIP) والشطف بالمياه النقية بنجاح دون أي بقايا عضوية أو حمل ميكروبي مؤثر.',
      en: 'Validated CIP cleaning and purified-water final rinse removed both organic ATP residues and viable flora below GMP limits.',
    },
  },
  'pharma-caution-borderline': {
    id: 'pharma-caution-borderline',
    industryId: 'pharma',
    expectedVerdict: 'caution',
    title: {
      ar: 'وصلة فوهة التعبئة — منطقة حدّية تتطلب إعادة فحص',
      en: 'Filling Nozzle Weld Seam — Borderline Alert Zone',
    },
    lotCode: 'GMP-316L-119',
    stationLocation: {
      ar: 'منطقة اللحام الدقيق — محطة التعبئة A',
      en: 'Micro-Weld Seam — Filling Station A',
    },
    trueRlu: 22, // 11–30 RLU CAUTION
    plateColonies: 4, // 4 × 10 = 40 CFU / 100 cm² (26–50 CAUTION)
    rootCauseNote: {
      ar: 'تراكم طفيف لبقايا السواغات عند خط اللحام يضع السطح ضمن مستوى التنبيه (Alert/Caution)؛ يلزم إعادة التنظيف الموضعي وإعادة الفحص قبل التشغيل.',
      en: 'Trace excipient film along the weld seam places the surface in the Alert/Caution band; targeted re-sanitization and re-testing are required.',
    },
  },
  'pharma-fail-biofilm': {
    id: 'pharma-fail-biofilm',
    industryId: 'pharma',
    expectedVerdict: 'fail',
    title: {
      ar: 'حشية قمع الإنتاج — فشل تنظيف وتكوّن غشاء حيوي',
      en: 'Hopper Gasket Seam — Missed CIP & Biofilm Failure',
    },
    lotCode: 'GMP-316L-207',
    stationLocation: {
      ar: 'شفة الإحكام السفلية — خط التعبئة رقم 4',
      en: 'Lower Gasket Flange — Filling Line #4',
    },
    trueRlu: 148, // > 30 RLU FAIL
    plateColonies: 14, // 14 × 10 = 140 CFU / 100 cm² (> 50 FAIL)
    rootCauseNote: {
      ar: 'بقايا عضوية كثيفة وغشاء حيوي ميكروبي بسبب عدم كفاية التنظيف اليدوي عند الحشية؛ يجب إيقاف الخط فوراً وتنفيذ دورة CIP كاملة وإعادة التحقق.',
      en: 'Heavy organic residue and established biofilm from incomplete gasket cleaning; hold the line immediately and execute full CIP re-cleaning.',
    },
  },
  'food-pass-clean': {
    id: 'food-pass-clean',
    industryId: 'food',
    expectedVerdict: 'pass',
    title: {
      ar: 'سير نقل الألبان بعد التطهير — نظيف وجاهز للتشغيل',
      en: 'Post-CIP Dairy Conveyor Belt — Pre-Op Release',
    },
    lotCode: 'HACCP-304-041',
    stationLocation: {
      ar: 'السطح العلوي لسير التعبئة — خط الألبان 1',
      en: 'Top Belt Contact Surface — Dairy Line #1',
    },
    trueRlu: 18, // ≤ 30 RLU PASS
    plateColonies: 5, // 5 × 10 = 50 CFU / 100 cm² (< 100 PASS)
    rootCauseNote: {
      ar: 'نجح الغسيل القلوي والحمضي والتطهير بـ QAC في إزالة بقايا الحليب وخفض الحمل الميكروبي إلى أقل من 1 CFU/cm².',
      en: 'Alkaline/acid CIP wash and QAC sanitization effectively removed dairy proteins and brought viable counts below 1 CFU/cm².',
    },
  },
  'food-caution-borderline': {
    id: 'food-caution-borderline',
    industryId: 'food',
    expectedVerdict: 'caution',
    title: {
      ar: 'طاولة تقطيع الفولاذ 304 — بقايا بروتينية حدّية',
      en: '304 Stainless Slicing Table — Borderline Protein Film',
    },
    lotCode: 'HACCP-304-162',
    stationLocation: {
      ar: 'حافة الطاولة الملامسة للمنتج — خط التغليف B',
      en: 'Product-Contact Table Edge — Packaging Line B',
    },
    trueRlu: 68, // 31–100 RLU CAUTION
    plateColonies: 24, // 24 × 10 = 240 CFU / 100 cm² (100–500 CAUTION)
    rootCauseNote: {
      ar: 'طبقة رقيقة من بقايا البروتين والدهون ترفع القراءة إلى نطاق التحذير؛ يتطلب إعادة شطف وتطهير موضعي وإعادة مسح قبل إطلاق الوردية.',
      en: 'Thin residual protein-fat film elevates readings into the Caution range; spot re-sanitizing and re-swabbing are needed prior to shift release.',
    },
  },
  'food-fail-biofilm': {
    id: 'food-fail-biofilm',
    industryId: 'food',
    expectedVerdict: 'fail',
    title: {
      ar: 'مكشطة سير النقل — تلوث عضوي وغشاء حيوي نشط',
      en: 'Conveyor Scraper Blade — Active Biofilm & Missed Wash',
    },
    lotCode: 'HACCP-304-295',
    stationLocation: {
      ar: 'أسفل شفرة الكشط — خط الإنتاج 3',
      en: 'Underside Scraper Zone — Processing Line #3',
    },
    trueRlu: 315, // > 100 RLU FAIL
    plateColonies: 62, // 62 × 10 = 620 CFU / 100 cm² (> 500 FAIL)
    rootCauseNote: {
      ar: 'فشل واضح في التنظيف قبل التشغيل مع تراكم بقايا غذائية وغشاء حيوي؛ يجب حجز الخط وتفكيك المكشطة وإعادة التنظيف والتعقيم بالكامل.',
      en: 'Clear pre-op sanitation failure with accumulated food soil and biofilm; hold the line, disassemble scraper, and perform complete CIP re-cleaning.',
    },
  },
};

export interface PlateColonyDot {
  id: string;
  /** Normalized polar-safe coordinates inside the agar plate circle (-0.82 .. +0.82) */
  nx: number;
  ny: number;
  radiusPx: number;
  shade: string;
}

/**
 * Deterministic phyllotaxis-inspired colony layout on the TSA / PCA agar plate
 * so every colony is clearly separated and tappable on the magnified Dark-Field Counter.
 */
export function generatePlateColonies(count: number, seedOffset = 0): PlateColonyDot[] {
  const dots: PlateColonyDot[] = [];
  const goldenAngle = 2.399963229728653; // ~137.508 deg
  const shades = ['#f8fafc', '#fef9c3', '#fef3c7', '#e2e8f0'];
  for (let i = 0; i < count; i++) {
    const r = Math.min(0.8, 0.14 + 0.66 * Math.sqrt((i + 0.65) / Math.max(1, count)));
    const theta = (i + 1) * goldenAngle + seedOffset * 0.73;
    const nx = Number((Math.cos(theta) * r).toFixed(4));
    const ny = Number((Math.sin(theta) * r).toFixed(4));
    const radiusPx = Number((2.8 + ((i * 17 + seedOffset) % 5) * 0.45).toFixed(2));
    dots.push({
      id: `col-${i + 1}`,
      nx,
      ny,
      radiusPx,
      shade: shades[(i + seedOffset) % shades.length],
    });
  }
  return dots;
}

/** ISO 18593: CFU / 100 cm² = N_plate × (V_diluent / V_plated) = N_plate × (10 / 1) */
export function computeCfuPer100Cm2(plateColonies: number): number {
  return Math.round(
    plateColonies * (NEUTRALIZER_TOTAL_VOLUME_ML / PLATED_ALIQUOT_VOLUME_ML)
  );
}

/** ISO 18593: CFU / cm² = (CFU / 100 cm²) / 100 */
export function computeCfuPerCm2(cfuPer100Cm2: number): number {
  return Number((cfuPer100Cm2 / SURFACE_TEMPLATE_AREA_CM2).toFixed(2));
}

export function classifyAtpVerdict(
  industryId: SurfaceIndustryId,
  rlu: number
): SurfaceVerdictChoice {
  const limits = SURFACE_INDUSTRIES[industryId].atpLimits;
  if (rlu <= limits.passMax) return 'pass';
  if (rlu <= limits.cautionMax) return 'caution';
  return 'fail';
}

export function classifyCultureVerdict(
  industryId: SurfaceIndustryId,
  cfuPer100Cm2: number
): SurfaceVerdictChoice {
  const limits = SURFACE_INDUSTRIES[industryId].cultureLimits;
  if (cfuPer100Cm2 <= limits.passMaxInclusive) return 'pass';
  if (cfuPer100Cm2 <= limits.cautionMaxInclusive) return 'caution';
  return 'fail';
}

/**
 * Generates 4 realistic CFU/100 cm² calculation choices (sorted ascending) for Scene 3
 * Culture branch: the exact ISO 18593 answer plus plausible dilution/area mistakes.
 */
export function buildCfuChoices(plateColonies: number): number[] {
  const exact = computeCfuPer100Cm2(plateColonies);
  const candidates = new Set<number>([exact]);
  const distractors = [
    Math.max(1, plateColonies), // forgot × 10 dilution factor
    exact * 2, // doubled error
    Math.max(5, Math.round(exact / 2)), // halved error
    exact * 10, // multiplied by 100 instead of 10
    exact + 10,
    exact + 25,
  ];
  for (const d of distractors) {
    if (candidates.size >= 4) break;
    if (d > 0 && d !== exact) {
      candidates.add(d);
    }
  }
  return Array.from(candidates).sort((a, b) => a - b);
}

export interface SurfaceHygieneState {
  industryId: SurfaceIndustryId;
  method: SurfaceAssayMethod;
  scenarioId: SurfaceScenarioId;
  scene: SurfaceSceneId;

  // Scene 1: 10×10 cm Template & 3-Pass Cross-Hatch Swabbing
  templatePlaced: boolean;
  swabUncapped: boolean;
  swabPassPhase: SwabPassPhase;
  horizontalProgress: number; // 0..1
  verticalProgress: number; // 0..1
  diagonalProgress: number; // 0..1
  swabCoveragePct: number; // 0..100
  swabWithoutTemplateViolations: number;
  outsideTemplateViolations: number;

  // Scene 2A: ATP Bioluminescence (Snap-Valve + Handheld Luminometer)
  atpSwabReinserted: boolean;
  atpValveSnapped: boolean;
  atpBulbSqueezePct: number; // 0..100
  atpReagentDispensed: boolean;
  atpShakePct: number; // 0..100
  atpMixed: boolean;
  luminometerLidOpen: boolean;
  luminometerTubeInserted: boolean;
  luminometerMeasuring: boolean;
  luminometerCountdownSec: number; // 15..0
  luminometerReadingDone: boolean;
  measuredRlu: number | null;
  atpPrematureInsertViolations: number;

  // Scene 2B: ISO 18593 Culture (D/E Neutralizer + Spread Plate + Dark-Field Counter)
  swabInNeutralizer: boolean;
  swabTipBroken: boolean;
  neutralizerShakePct: number; // 0..100
  neutralizerMixed: boolean;
  cultureTipAttached: boolean;
  cultureTipUsed: boolean;
  culturePipetteVolumeMl: number; // 0 or 1.0
  culturePlateInoculated: boolean;
  cultureTipEjected: boolean;
  cultureSpreadPct: number; // 0..100
  culturePlateSpread: boolean;
  culturePlateIncubated: boolean;
  cultureColoniesTappedIds: string[];
  cultureCountRecorded: number | null;
  cultureSkipNeutralizerViolations: number;
  cultureUncleanTipViolations: number;

  // Scene 3: Evaluation & CAPA Decision
  selectedCfuChoice: number | null;
  selectedVerdict: SurfaceVerdictChoice | null;
  submitted: boolean;
}

export function pickRandomScenarioForIndustry(
  industryId: SurfaceIndustryId,
  randomVal = Math.random()
): SurfaceScenarioId {
  const list: SurfaceScenarioId[] =
    industryId === 'pharma'
      ? ['pharma-pass-clean', 'pharma-caution-borderline', 'pharma-fail-biofilm']
      : ['food-pass-clean', 'food-caution-borderline', 'food-fail-biofilm'];
  const idx = Math.min(list.length - 1, Math.floor(Math.max(0, randomVal) * list.length));
  return list[idx];
}

export function parseIndustryOverride(raw: string | null): SurfaceIndustryId | null {
  if (raw === 'pharma' || raw === 'food') return raw;
  return null;
}

export function parseMethodOverride(raw: string | null): SurfaceAssayMethod | null {
  if (raw === 'atp' || raw === 'culture') return raw;
  return null;
}

export function parseScenarioOverride(raw: string | null): SurfaceScenarioId | null {
  if (raw && raw in SURFACE_SCENARIOS) {
    return raw as SurfaceScenarioId;
  }
  return null;
}

export function parseSceneOverride(raw: string | null): SurfaceSceneId | null {
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  if (raw === 'setup') return 'setup';
  return null;
}

export function createInitialSurfaceHygieneState(
  industryId: SurfaceIndustryId = 'pharma',
  method: SurfaceAssayMethod = 'atp',
  initialScene: SurfaceSceneId = 'setup',
  scenarioOverride?: SurfaceScenarioId | null
): SurfaceHygieneState {
  const resolvedScenarioId: SurfaceScenarioId =
    scenarioOverride && SURFACE_SCENARIOS[scenarioOverride].industryId === industryId
      ? scenarioOverride
      : pickRandomScenarioForIndustry(industryId);
  const scenario = SURFACE_SCENARIOS[resolvedScenarioId];

  const base: SurfaceHygieneState = {
    industryId,
    method,
    scenarioId: resolvedScenarioId,
    scene: initialScene,

    templatePlaced: false,
    swabUncapped: false,
    swabPassPhase: 'horizontal',
    horizontalProgress: 0,
    verticalProgress: 0,
    diagonalProgress: 0,
    swabCoveragePct: 0,
    swabWithoutTemplateViolations: 0,
    outsideTemplateViolations: 0,

    atpSwabReinserted: false,
    atpValveSnapped: false,
    atpBulbSqueezePct: 0,
    atpReagentDispensed: false,
    atpShakePct: 0,
    atpMixed: false,
    luminometerLidOpen: false,
    luminometerTubeInserted: false,
    luminometerMeasuring: false,
    luminometerCountdownSec: 15,
    luminometerReadingDone: false,
    measuredRlu: null,
    atpPrematureInsertViolations: 0,

    swabInNeutralizer: false,
    swabTipBroken: false,
    neutralizerShakePct: 0,
    neutralizerMixed: false,
    cultureTipAttached: false,
    cultureTipUsed: false,
    culturePipetteVolumeMl: 0,
    culturePlateInoculated: false,
    cultureTipEjected: false,
    cultureSpreadPct: 0,
    culturePlateSpread: false,
    culturePlateIncubated: false,
    cultureColoniesTappedIds: [],
    cultureCountRecorded: null,
    cultureSkipNeutralizerViolations: 0,
    cultureUncleanTipViolations: 0,

    selectedCfuChoice: null,
    selectedVerdict: null,
    submitted: false,
  };

  // Pre-populate earlier scenes if jumping straight to Scene 2 or 3 via deterministic test query params
  if (initialScene === 2 || initialScene === 3) {
    base.templatePlaced = true;
    base.swabUncapped = true;
    base.swabPassPhase = 'done';
    base.horizontalProgress = 1;
    base.verticalProgress = 1;
    base.diagonalProgress = 1;
    base.swabCoveragePct = 100;
  }

  if (initialScene === 3) {
    if (method === 'atp') {
      base.atpSwabReinserted = true;
      base.atpValveSnapped = true;
      base.atpBulbSqueezePct = 100;
      base.atpReagentDispensed = true;
      base.atpShakePct = 100;
      base.atpMixed = true;
      base.luminometerLidOpen = false;
      base.luminometerTubeInserted = true;
      base.luminometerMeasuring = false;
      base.luminometerCountdownSec = 0;
      base.luminometerReadingDone = true;
      base.measuredRlu = scenario.trueRlu;
    } else {
      base.swabInNeutralizer = true;
      base.swabTipBroken = true;
      base.neutralizerShakePct = 100;
      base.neutralizerMixed = true;
      base.cultureTipAttached = false;
      base.cultureTipUsed = true;
      base.culturePipetteVolumeMl = 0;
      base.culturePlateInoculated = true;
      base.cultureTipEjected = true;
      base.cultureSpreadPct = 100;
      base.culturePlateSpread = true;
      base.culturePlateIncubated = true;
      base.cultureCountRecorded = scenario.plateColonies;
      base.cultureColoniesTappedIds = generatePlateColonies(scenario.plateColonies).map(
        (c) => c.id
      );
    }
  }

  return base;
}

export function startSurfaceMatrixRun(
  industryId: SurfaceIndustryId,
  method: SurfaceAssayMethod,
  scenarioOverride?: SurfaceScenarioId | null
): SurfaceHygieneState {
  return createInitialSurfaceHygieneState(industryId, method, 1, scenarioOverride);
}

// ============================================================================
// SCENE 1 TRANSITIONS: 10×10 cm TEMPLATE & 3-PASS CROSS-HATCH SWABBING
// ============================================================================

export function placeSurfaceTemplate(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
} {
  if (state.templatePlaced) return { next: state, changed: false };
  return {
    next: { ...state, templatePlaced: true },
    changed: true,
  };
}

export function uncapSurfaceSwab(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'need_template';
} {
  if (state.swabUncapped) return { next: state, changed: false };
  if (!state.templatePlaced) {
    return {
      next: {
        ...state,
        swabWithoutTemplateViolations: state.swabWithoutTemplateViolations + 1,
      },
      changed: false,
      reason: 'need_template',
    };
  }
  return {
    next: { ...state, swabUncapped: true },
    changed: true,
  };
}

export function recordSwabWithoutTemplateViolation(
  state: SurfaceHygieneState
): SurfaceHygieneState {
  return {
    ...state,
    swabWithoutTemplateViolations: state.swabWithoutTemplateViolations + 1,
  };
}

export function recordOutsideTemplateViolation(
  state: SurfaceHygieneState
): SurfaceHygieneState {
  return {
    ...state,
    outsideTemplateViolations: state.outsideTemplateViolations + 1,
  };
}

/**
 * Advances ISO 18593 3-pass directional cross-hatch swabbing inside the 10×10 cm frame:
 * Pass 1: Horizontal strokes (0% → 33%)
 * Pass 2: Vertical strokes (33% → 66%)
 * Pass 3: Diagonal strokes with rotated tip (66% → 100%)
 */
export function recordSwabStroke(
  state: SurfaceHygieneState,
  dx: number,
  dy: number,
  targetDistPerPass = 210
): {
  next: SurfaceHygieneState;
  progressed: boolean;
  phaseCompleted?: 'horizontal' | 'vertical' | 'diagonal';
} {
  if (!state.templatePlaced || !state.swabUncapped || state.swabPassPhase === 'done') {
    return { next: state, progressed: false };
  }
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const step = Math.min(26, Math.hypot(dx, dy));
  if (step < 1.2) {
    return { next: state, progressed: false };
  }

  let { horizontalProgress, verticalProgress, diagonalProgress } = state;
  let swabPassPhase: SwabPassPhase = state.swabPassPhase;
  let progressed = false;
  let phaseCompleted: 'horizontal' | 'vertical' | 'diagonal' | undefined;

  if (swabPassPhase === 'horizontal') {
    // Predominantly horizontal movement
    if (absX >= absY * 0.72) {
      horizontalProgress = Math.min(
        1,
        Number((horizontalProgress + step / targetDistPerPass).toFixed(4))
      );
      progressed = true;
      if (horizontalProgress >= 1) {
        horizontalProgress = 1;
        swabPassPhase = 'vertical';
        phaseCompleted = 'horizontal';
      }
    }
  } else if (swabPassPhase === 'vertical') {
    // Predominantly vertical movement
    if (absY >= absX * 0.72) {
      verticalProgress = Math.min(
        1,
        Number((verticalProgress + step / targetDistPerPass).toFixed(4))
      );
      progressed = true;
      if (verticalProgress >= 1) {
        verticalProgress = 1;
        swabPassPhase = 'diagonal';
        phaseCompleted = 'vertical';
      }
    }
  } else if (swabPassPhase === 'diagonal') {
    // Both X and Y components active (diagonal sweeping across the 10×10 cm square)
    const minComp = Math.min(absX, absY);
    const maxComp = Math.max(absX, absY);
    if (maxComp > 0 && minComp / maxComp >= 0.3) {
      diagonalProgress = Math.min(
        1,
        Number((diagonalProgress + step / targetDistPerPass).toFixed(4))
      );
      progressed = true;
      if (diagonalProgress >= 1) {
        diagonalProgress = 1;
        swabPassPhase = 'done';
        phaseCompleted = 'diagonal';
      }
    }
  }

  if (!progressed) {
    return { next: state, progressed: false };
  }

  const swabCoveragePct = Math.min(
    100,
    Math.round(((horizontalProgress + verticalProgress + diagonalProgress) / 3) * 100)
  );

  return {
    next: {
      ...state,
      horizontalProgress,
      verticalProgress,
      diagonalProgress,
      swabPassPhase,
      swabCoveragePct,
    },
    progressed: true,
    phaseCompleted,
  };
}

export function advanceToAssayScene(state: SurfaceHygieneState): SurfaceHygieneState {
  if (state.swabPassPhase !== 'done') return state;
  return { ...state, scene: 2 };
}

// ============================================================================
// SCENE 2A TRANSITIONS: ATP BIOLUMINESCENCE (SNAP-VALVE + LUMINOMETER)
// ============================================================================

export function reinsertAtpSwab(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
} {
  if (state.atpSwabReinserted) return { next: state, changed: false };
  return { next: { ...state, atpSwabReinserted: true }, changed: true };
}

export function snapAtpValve(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'need_reinsert';
} {
  if (state.atpValveSnapped) return { next: state, changed: false };
  if (!state.atpSwabReinserted) {
    return { next: state, changed: false, reason: 'need_reinsert' };
  }
  return { next: { ...state, atpValveSnapped: true }, changed: true };
}

export function squeezeAtpBulb(
  state: SurfaceHygieneState,
  deltaPct: number
): { next: SurfaceHygieneState; completedNow: boolean } {
  if (!state.atpValveSnapped || state.atpReagentDispensed || deltaPct <= 0) {
    return { next: state, completedNow: false };
  }
  const nextPct = Math.min(100, Math.round(state.atpBulbSqueezePct + deltaPct));
  const dispensed = nextPct >= 100;
  return {
    next: {
      ...state,
      atpBulbSqueezePct: nextPct,
      atpReagentDispensed: dispensed,
    },
    completedNow: dispensed && !state.atpReagentDispensed,
  };
}

export function shakeAtpTube(
  state: SurfaceHygieneState,
  deltaPct: number
): { next: SurfaceHygieneState; completedNow: boolean } {
  if (!state.atpReagentDispensed || state.atpMixed || deltaPct <= 0) {
    return { next: state, completedNow: false };
  }
  const nextPct = Math.min(100, Math.round(state.atpShakePct + deltaPct));
  const mixed = nextPct >= 100;
  return {
    next: {
      ...state,
      atpShakePct: nextPct,
      atpMixed: mixed,
    },
    completedNow: mixed && !state.atpMixed,
  };
}

export function setLuminometerLidOpen(
  state: SurfaceHygieneState,
  open: boolean
): {
  next: SurfaceHygieneState;
  changed: boolean;
  startedCountdown: boolean;
} {
  if (state.luminometerLidOpen === open) {
    return { next: state, changed: false, startedCountdown: false };
  }
  // Closing lid while activated tube is seated begins the 15s bioluminescence assay
  if (!open && state.luminometerTubeInserted && !state.luminometerReadingDone) {
    return {
      next: {
        ...state,
        luminometerLidOpen: false,
        luminometerMeasuring: true,
        luminometerCountdownSec: 15,
      },
      changed: true,
      startedCountdown: true,
    };
  }
  return {
    next: { ...state, luminometerLidOpen: open },
    changed: true,
    startedCountdown: false,
  };
}

export function insertTubeInLuminometer(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'not_mixed' | 'lid_closed';
} {
  if (state.luminometerTubeInserted) return { next: state, changed: false };
  if (!state.atpMixed) {
    return {
      next: {
        ...state,
        atpPrematureInsertViolations: state.atpPrematureInsertViolations + 1,
      },
      changed: false,
      reason: 'not_mixed',
    };
  }
  if (!state.luminometerLidOpen) {
    return { next: state, changed: false, reason: 'lid_closed' };
  }
  return {
    next: { ...state, luminometerTubeInserted: true },
    changed: true,
  };
}

export function tickLuminometerCountdown(
  state: SurfaceHygieneState,
  decrementSec = 1
): { next: SurfaceHygieneState; finishedNow: boolean } {
  if (!state.luminometerMeasuring || state.luminometerReadingDone) {
    return { next: state, finishedNow: false };
  }
  const remaining = Math.max(0, state.luminometerCountdownSec - decrementSec);
  if (remaining <= 0) {
    const scenario = SURFACE_SCENARIOS[state.scenarioId];
    return {
      next: {
        ...state,
        luminometerMeasuring: false,
        luminometerCountdownSec: 0,
        luminometerReadingDone: true,
        measuredRlu: scenario.trueRlu,
      },
      finishedNow: true,
    };
  }
  return {
    next: { ...state, luminometerCountdownSec: remaining },
    finishedNow: false,
  };
}

// ============================================================================
// SCENE 2B TRANSITIONS: ISO 18593 CULTURE (D/E NEUTRALIZER + SPREAD + COUNTER)
// ============================================================================

export function insertSwabInNeutralizer(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
} {
  if (state.swabInNeutralizer && state.swabTipBroken) {
    return { next: state, changed: false };
  }
  return {
    next: { ...state, swabInNeutralizer: true, swabTipBroken: true },
    changed: true,
  };
}

export function shakeNeutralizerTube(
  state: SurfaceHygieneState,
  deltaPct: number
): { next: SurfaceHygieneState; completedNow: boolean } {
  if (!state.swabInNeutralizer || state.neutralizerMixed || deltaPct <= 0) {
    return { next: state, completedNow: false };
  }
  const nextPct = Math.min(100, Math.round(state.neutralizerShakePct + deltaPct));
  const mixed = nextPct >= 100;
  return {
    next: {
      ...state,
      neutralizerShakePct: nextPct,
      neutralizerMixed: mixed,
    },
    completedNow: mixed && !state.neutralizerMixed,
  };
}

export function attachCultureTip(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'eject_first';
} {
  if (state.cultureTipAttached && state.cultureTipUsed) {
    return { next: state, changed: false, reason: 'eject_first' };
  }
  if (state.cultureTipAttached) return { next: state, changed: false };
  return {
    next: { ...state, cultureTipAttached: true, cultureTipUsed: false },
    changed: true,
  };
}

export function aspirateNeutralizedBroth(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'need_neutralizer_mix' | 'need_tip' | 'already_inoculated';
} {
  if (state.culturePlateInoculated) {
    return { next: state, changed: false, reason: 'already_inoculated' };
  }
  if (!state.neutralizerMixed) {
    return {
      next: {
        ...state,
        cultureSkipNeutralizerViolations: state.cultureSkipNeutralizerViolations + 1,
      },
      changed: false,
      reason: 'need_neutralizer_mix',
    };
  }
  if (!state.cultureTipAttached) {
    return { next: state, changed: false, reason: 'need_tip' };
  }
  if (state.culturePipetteVolumeMl >= PLATED_ALIQUOT_VOLUME_ML) {
    return { next: state, changed: false };
  }
  return {
    next: {
      ...state,
      culturePipetteVolumeMl: PLATED_ALIQUOT_VOLUME_ML,
      cultureTipUsed: true,
    },
    changed: true,
  };
}

export function dispenseOntoAgarPlate(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'empty_pipette';
} {
  if (state.culturePlateInoculated) return { next: state, changed: false };
  if (state.culturePipetteVolumeMl < PLATED_ALIQUOT_VOLUME_ML) {
    return { next: state, changed: false, reason: 'empty_pipette' };
  }
  return {
    next: {
      ...state,
      culturePipetteVolumeMl: 0,
      culturePlateInoculated: true,
    },
    changed: true,
  };
}

export function ejectCultureTip(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
} {
  if (!state.cultureTipAttached) return { next: state, changed: false };
  return {
    next: {
      ...state,
      cultureTipAttached: false,
      culturePipetteVolumeMl: 0,
      cultureTipEjected: state.culturePlateInoculated ? true : state.cultureTipEjected,
    },
    changed: true,
  };
}

export function spreadCulturePlate(
  state: SurfaceHygieneState,
  deltaPct: number
): {
  next: SurfaceHygieneState;
  completedNow: boolean;
  reason?: 'not_inoculated' | 'eject_tip_first';
} {
  if (!state.culturePlateInoculated) {
    return { next: state, completedNow: false, reason: 'not_inoculated' };
  }
  if (state.cultureTipAttached) {
    return {
      next: {
        ...state,
        cultureUncleanTipViolations: state.cultureUncleanTipViolations + 1,
      },
      completedNow: false,
      reason: 'eject_tip_first',
    };
  }
  if (state.culturePlateSpread || deltaPct <= 0) {
    return { next: state, completedNow: false };
  }
  const nextPct = Math.min(100, Math.round(state.cultureSpreadPct + deltaPct));
  const done = nextPct >= 100;
  return {
    next: {
      ...state,
      cultureSpreadPct: nextPct,
      culturePlateSpread: done,
    },
    completedNow: done && !state.culturePlateSpread,
  };
}

export function incubateCulturePlate(state: SurfaceHygieneState): {
  next: SurfaceHygieneState;
  changed: boolean;
  reason?: 'not_spread';
} {
  if (state.culturePlateIncubated) return { next: state, changed: false };
  if (!state.culturePlateSpread) {
    return { next: state, changed: false, reason: 'not_spread' };
  }
  return {
    next: { ...state, culturePlateIncubated: true },
    changed: true,
  };
}

export function toggleCountedColony(
  state: SurfaceHygieneState,
  colonyId: string
): SurfaceHygieneState {
  if (!state.culturePlateIncubated) return state;
  const exists = state.cultureColoniesTappedIds.includes(colonyId);
  const nextIds = exists
    ? state.cultureColoniesTappedIds.filter((id) => id !== colonyId)
    : [...state.cultureColoniesTappedIds, colonyId];
  return {
    ...state,
    cultureColoniesTappedIds: nextIds,
    cultureCountRecorded: nextIds.length,
  };
}

export function confirmVisualColonyCount(
  state: SurfaceHygieneState,
  count: number
): SurfaceHygieneState {
  if (!state.culturePlateIncubated) return state;
  return {
    ...state,
    cultureCountRecorded: Math.max(0, Math.round(count)),
  };
}

export function isScene2Complete(state: SurfaceHygieneState): boolean {
  if (state.method === 'atp') {
    return state.luminometerReadingDone && state.measuredRlu !== null;
  }
  return state.culturePlateIncubated && state.cultureCountRecorded !== null;
}

export function advanceToVerdictScene(state: SurfaceHygieneState): SurfaceHygieneState {
  if (!isScene2Complete(state)) return state;
  return { ...state, scene: 3 };
}

// ============================================================================
// SCENE 3 TRANSITIONS & EVALUATION
// ============================================================================

export function selectCalculatedCfuChoice(
  state: SurfaceHygieneState,
  cfuValue: number
): SurfaceHygieneState {
  return { ...state, selectedCfuChoice: cfuValue };
}

export function selectSurfaceVerdict(
  state: SurfaceHygieneState,
  verdict: SurfaceVerdictChoice
): SurfaceHygieneState {
  return { ...state, selectedVerdict: verdict };
}

export interface SurfaceHygieneEvaluation {
  passed: boolean;
  score: number;
  expectedVerdict: SurfaceVerdictChoice;
  verdictCorrect: boolean;
  cfuCalculationCorrect: boolean;
  colonyCountAccurate: boolean;
  expectedCfuPer100Cm2: number;
  expectedCfuPerCm2: number;
  measuredRlu: number;
  plateColonies: number;
  penalties: Array<{
    code: string;
    points: number;
    label: LocalizedText;
  }>;
}

export function evaluateSurfaceHygieneRun(
  state: SurfaceHygieneState
): SurfaceHygieneEvaluation {
  const scenario = SURFACE_SCENARIOS[state.scenarioId];
  const expectedCfuPer100Cm2 = computeCfuPer100Cm2(scenario.plateColonies);
  const expectedCfuPerCm2 = computeCfuPerCm2(expectedCfuPer100Cm2);
  const expectedVerdict =
    state.method === 'atp'
      ? classifyAtpVerdict(state.industryId, scenario.trueRlu)
      : classifyCultureVerdict(state.industryId, expectedCfuPer100Cm2);

  const verdictCorrect = state.selectedVerdict === expectedVerdict;
  const cfuCalculationCorrect =
    state.method === 'atp'
      ? true
      : state.selectedCfuChoice === expectedCfuPer100Cm2;
  const colonyCountAccurate =
    state.method === 'atp'
      ? true
      : state.cultureCountRecorded !== null &&
        Math.abs(state.cultureCountRecorded - scenario.plateColonies) <= 1;

  let score = 100;
  const penalties: SurfaceHygieneEvaluation['penalties'] = [];

  if (state.swabWithoutTemplateViolations > 0) {
    const pts = Math.min(12, state.swabWithoutTemplateViolations * 6);
    score -= pts;
    penalties.push({
      code: 'NO_TEMPLATE',
      points: pts,
      label: {
        ar: 'محاولة المسح قبل تثبيت إطار التحديد 10×10 سم (ISO 18593)',
        en: 'Attempted swabbing before seating the 10×10 cm delimiting template (ISO 18593)',
      },
    });
  }

  if (state.outsideTemplateViolations > 0) {
    const pts = Math.min(10, state.outsideTemplateViolations * 5);
    score -= pts;
    penalties.push({
      code: 'OUTSIDE_TEMPLATE',
      points: pts,
      label: {
        ar: 'خروج المسحة خارج حدود مساحة 100 سم² المعتمدة',
        en: 'Swab strayed outside the calibrated 100 cm² template area',
      },
    });
  }

  if (state.atpPrematureInsertViolations > 0) {
    const pts = Math.min(10, state.atpPrematureInsertViolations * 5);
    score -= pts;
    penalties.push({
      code: 'ATP_PREMATURE_INSERT',
      points: pts,
      label: {
        ar: 'إدخال مسحة ATP في جهاز القياس قبل كسر الصمام ورجّ الكاشف',
        en: 'Inserted ATP swab into luminometer before snapping valve and mixing reagent',
      },
    });
  }

  if (state.cultureSkipNeutralizerViolations > 0) {
    const pts = Math.min(12, state.cultureSkipNeutralizerViolations * 6);
    score -= pts;
    penalties.push({
      code: 'SKIP_NEUTRALIZER',
      points: pts,
      label: {
        ar: 'محاولة السحب قبل رجّ المسحة وتعادل بقايا المطهرات في مرق D/E',
        en: 'Attempted aspiration before shaking swab in D/E Neutralizing Broth',
      },
    });
  }

  if (state.cultureUncleanTipViolations > 0) {
    const pts = Math.min(8, state.cultureUncleanTipViolations * 4);
    score -= pts;
    penalties.push({
      code: 'UNCLEAN_TIP',
      points: pts,
      label: {
        ar: 'ترك القمع المستعمل على الماصة قبل النشر على طبق الآغار',
        en: 'Left used pipette tip mounted before spreading the agar plate',
      },
    });
  }

  if (state.method === 'culture' && !colonyCountAccurate) {
    score -= 15;
    penalties.push({
      code: 'COLONY_COUNT_MISMATCH',
      points: 15,
      label: {
        ar: 'انحراف في عدّ المستعمرات على عدّاد الحقل المظلم',
        en: 'Colony count on Dark-Field Counter deviated from true plate count',
      },
    });
  }

  if (state.method === 'culture' && !cfuCalculationCorrect) {
    score -= 20;
    penalties.push({
      code: 'CFU_CALC_ERROR',
      points: 20,
      label: {
        ar: 'خطأ في حساب CFU / 100 cm² وفق معادلة ISO 18593 (الضرب في عامل 10)',
        en: 'Incorrect ISO 18593 CFU / 100 cm² calculation (×10 dilution factor)',
      },
    });
  }

  if (!verdictCorrect) {
    score -= 35;
    penalties.push({
      code: 'VERDICT_ERROR',
      points: 35,
      label: {
        ar: 'قرار الإفراج/إيقاف خط الإنتاج (CAPA) غير مطابق للحدود المعتمدة',
        en: 'Production line release / hold (CAPA) verdict did not match specification limits',
      },
    });
  }

  score = Math.max(0, Math.min(100, score));
  const passed = verdictCorrect && cfuCalculationCorrect && score >= 70;

  return {
    passed,
    score,
    expectedVerdict,
    verdictCorrect,
    cfuCalculationCorrect,
    colonyCountAccurate,
    expectedCfuPer100Cm2,
    expectedCfuPerCm2,
    measuredRlu: scenario.trueRlu,
    plateColonies: scenario.plateColonies,
    penalties,
  };
}

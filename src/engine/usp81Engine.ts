import { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

export type Usp81AssayMode = 'antibacterial' | 'antifungal';
export type Usp81Scene =
  | 'mode-select'
  | 'weighing-stock'
  | 'serial-dilution'
  | 'punching'
  | 'pipetting-incubation'
  | 'potency';
export type Usp81WellId = 'S1' | 'S2' | 'S3' | 'U';
export type Usp81DilutionSource = 'STOCK' | 'S3' | 'S2';
export type Usp81DilutionTarget = 'S3' | 'S2' | 'S1';
export type Usp81VerdictChoice = 'PASS' | 'FAIL';

export interface Usp81WellSpec {
  id: Usp81WellId;
  labelAr: string;
  labelEn: string;
  /** Concentration in µg/mL (or labeled concentration for U) */
  concUgPerMl: number;
  /** Default guide coordinates in mm relative to plate center (plate Ø 90 mm, radius 45 mm) */
  guideXMm: number;
  guideYMm: number;
  accentHex: string;
  isUnknown: boolean;
}

export interface Usp81AssayProfile {
  mode: Usp81AssayMode;
  drugAr: string;
  drugEn: string;
  organismAr: string;
  organismEn: string;
  /** Official USP <81> ATCC reference strain code */
  atccStrain: string;
  mediumAr: string;
  mediumEn: string;
  mediumShortEn: string;
  mediumShortAr: string;
  mediumPh: string;
  diluentAr: string;
  diluentEn: string;
  diluentBottleShortAr: string;
  diluentBottleShortEn: string;
  agarFillTop: string;
  agarFillMid: string;
  agarFillEdge: string;
  /** Official compendial incubation range text */
  incubationRangeLabel: string;
  incubationTempC: number;
  incubationHours: number;
  batchCode: string;
  /** Reference Standard certified potency (µg/mg) */
  certifiedPotencyUgPerMg: number;
  /** Target analytical mass (mg) for 100 mL volumetric flask -> 400 µg/mL stock */
  targetWeightMg: number;
  weightToleranceMg: number;
  stockVolumeMl: number;
  targetStockConcUgPerMl: number;
  labeledConcUgPerMl: number;
  /** Exact 1:1 mm inhibition zone diameters after incubation */
  trueZoneMm: Record<Usp81WellId, number>;
  /** Exact expected potency (%) from exact diameters */
  expectedPotencyPct: number;
  /** Expected USP <81> QC verdict (90.0%–115.0% PASS, otherwise OOS FAIL) */
  expectedVerdict: Usp81VerdictChoice;
  /** Four realistic % potency MCQ options (includes expectedPotencyPct) */
  potencyChoices: readonly number[];
}

export interface PunchedWell {
  id: Usp81WellId;
  xMm: number;
  yMm: number;
  filledVolUl: number;
  filledFromVial: Usp81WellId | null;
}

export interface LinearRegressionResult {
  valid: boolean;
  slope: number;
  intercept: number;
  rSquared: number;
  calcConcUgPerMl: number | null;
  calcPotencyPct: number | null;
}

export interface WellPunchValidation {
  valid: boolean;
  reason: 'ok' | 'too-close-rim' | 'too-close-well';
  rimClearanceMm: number;
  minNeighborDistMm: number;
  conflictingWellId?: Usp81WellId;
}

export interface Usp81State {
  mode: Usp81AssayMode;
  scene: Usp81Scene;
  /** Scene 1 — Analytical Weighing & 100 mL Stock Solution (400 µg/mL) */
  boatOnPan: boolean;
  tared: boolean;
  boatTareOffsetMg: number;
  weighedMg: number;
  powderInFlask: boolean;
  diluentVolMl: number;
  swirlProgress: number; // 0..100
  stockReady: boolean;
  stockConcUgPerMl: number;
  /** Scene 2 — 1:2 Serial Dilution Series (Stock 400 -> S3 40 -> S2 20 -> S1 10 µg/mL) */
  dilutionTipAttached: boolean;
  dilutionTipUsedFor: Usp81DilutionSource | null;
  dilutionLoadedSource: Usp81DilutionSource | null;
  preparedStandards: Record<Usp81DilutionTarget, boolean>;
  dilutionCarryoverCount: number;
  dilutionWrongOrderCount: number;
  /** Scene 3A — Cork borer punching */
  punchedWells: PunchedWell[];
  borerCarryingPlugFor: Usp81WellId | null;
  discardedPlugsCount: number;
  spacingViolations: number;
  /** Scene 3B — Plate Pipetting & Incubation */
  tipAttached: boolean;
  tipUsedForVial: Usp81WellId | null;
  loadedVial: Usp81WellId | null;
  tipsUsedCount: number;
  crossContaminationCount: number;
  misDispenseCount: number;
  plateInIncubator: boolean;
  incubationStarted: boolean;
  incubationHours: number;
  incubationComplete: boolean;
  /** Scene 4 — Millimeter ruler measurement, potency calculation & QC verdict */
  loggedMm: Record<Usp81WellId, number | null>;
  selectedPotencyPct: number | null;
  selectedVerdict: Usp81VerdictChoice | null;
  submitted: boolean;
}

export interface Usp81WellEvaluationRow {
  id: Usp81WellId;
  concUgPerMl: number;
  trueZoneMm: number;
  loggedMm: number | null;
  measurementOk: boolean;
}

export interface Usp81Evaluation {
  passed: boolean;
  accuracyScore: number;
  wellRows: Usp81WellEvaluationRow[];
  weighingOk: boolean;
  dilutionAsepticOk: boolean;
  allMeasurementsOk: boolean;
  potencyChoiceOk: boolean;
  verdictOk: boolean;
  spacingOk: boolean;
  asepticTipsOk: boolean;
  totalCarryoverCount: number;
  regression: LinearRegressionResult;
  expectedPotencyPct: number;
  expectedVerdict: Usp81VerdictChoice;
}

export const USP81_PLATE_RADIUS_MM = 45;
export const USP81_WELL_DIAMETER_MM = 8;
export const USP81_DISPENSE_VOL_UL = 100;
export const USP81_MIN_WELL_SPACING_MM = 22;
export const USP81_MIN_RIM_CLEARANCE_MM = 14;
export const USP81_ZONE_TOLERANCE_MM = 1;
export const USP81_POTENCY_MIN_PCT = 90.0;
export const USP81_POTENCY_MAX_PCT = 115.0;
export const USP81_TARGET_WEIGHT_MG = 40.0;
export const USP81_WEIGHT_TOLERANCE_MG = 0.5;
export const USP81_STOCK_VOLUME_ML = 100;
export const USP81_TARGET_STOCK_CONC = 400;
export const USP81_BOAT_TARE_MG = 1245.6;

export const USP81_WELL_SPECS: readonly Usp81WellSpec[] = [
  {
    id: 'S1',
    labelAr: 'معيار S1',
    labelEn: 'Standard S1',
    concUgPerMl: 10,
    guideXMm: -17,
    guideYMm: -16,
    accentHex: '#0284C7',
    isUnknown: false,
  },
  {
    id: 'S2',
    labelAr: 'معيار S2',
    labelEn: 'Standard S2',
    concUgPerMl: 20,
    guideXMm: 17,
    guideYMm: -16,
    accentHex: '#2563EB',
    isUnknown: false,
  },
  {
    id: 'S3',
    labelAr: 'معيار S3',
    labelEn: 'Standard S3',
    concUgPerMl: 40,
    guideXMm: -17,
    guideYMm: 16,
    accentHex: '#0D9488',
    isUnknown: false,
  },
  {
    id: 'U',
    labelAr: 'العينة U',
    labelEn: 'Sample U',
    concUgPerMl: 20,
    guideXMm: 17,
    guideYMm: 16,
    accentHex: '#D97706',
    isUnknown: true,
  },
] as const;

export const USP81_ASSAY_PROFILES: Record<Usp81AssayMode, Usp81AssayProfile> = {
  antibacterial: {
    mode: 'antibacterial',
    drugAr: 'جنتاميسين (Gentamicin)',
    drugEn: 'Gentamicin',
    organismAr: 'المكورات العنقودية البشروية (Staphylococcus epidermidis)',
    organismEn: 'Staphylococcus epidermidis',
    atccStrain: 'ATCC 12228',
    mediumAr: 'وسط المضادات الحيوية رقم 11 (Antibiotic Medium No. 11 · pH 8.0)',
    mediumEn: 'Antibiotic Medium No. 11 (pH 8.0)',
    mediumShortEn: 'Medium No. 11 (pH 8.0)',
    mediumShortAr: 'وسط رقم 11 (pH 8.0)',
    mediumPh: 'pH 8.0',
    diluentAr: 'محلول منظم رقم 3 (Buffer No. 3 · pH 8.0)',
    diluentEn: 'Buffer No. 3 (pH 8.0)',
    diluentBottleShortAr: 'منظم رقم 3',
    diluentBottleShortEn: 'Buffer No. 3',
    agarFillTop: '#FDF6DF',
    agarFillMid: '#F3E5B8',
    agarFillEdge: '#E6D298',
    incubationRangeLabel: '32–35 °C · 16–18 h',
    incubationTempC: 35,
    incubationHours: 18,
    batchCode: 'GEN-81-204',
    certifiedPotencyUgPerMg: 1000,
    targetWeightMg: USP81_TARGET_WEIGHT_MG,
    weightToleranceMg: USP81_WEIGHT_TOLERANCE_MG,
    stockVolumeMl: USP81_STOCK_VOLUME_ML,
    targetStockConcUgPerMl: USP81_TARGET_STOCK_CONC,
    labeledConcUgPerMl: 20,
    // D = 19.9316 * log10(C) - 4.9316  =>  S1(10)=15, S2(20)=21, S3(40)=27; U=21 => C=20.0 => 100.0% PASS
    trueZoneMm: {
      S1: 15,
      S2: 21,
      S3: 27,
      U: 21,
    },
    expectedPotencyPct: 100.0,
    expectedVerdict: 'PASS',
    potencyChoices: [79.4, 88.2, 100.0, 118.9],
  },
  antifungal: {
    mode: 'antifungal',
    drugAr: 'نيستاتين (Nystatin)',
    drugEn: 'Nystatin',
    organismAr: 'خميرة السكيراء الجعوية (Saccharomyces cerevisiae)',
    organismEn: 'Saccharomyces cerevisiae',
    atccStrain: 'ATCC 2601',
    mediumAr: 'وسط المضادات الحيوية رقم 19 (Antibiotic Medium No. 19 · pH 6.0)',
    mediumEn: 'Antibiotic Medium No. 19 (pH 6.0)',
    mediumShortEn: 'Medium No. 19 (pH 6.0)',
    mediumShortAr: 'وسط رقم 19 (pH 6.0)',
    mediumPh: 'pH 6.0',
    diluentAr: 'إذابة أولية في DMF ← محلول منظم رقم 6 (pH 6.0)',
    diluentEn: 'Initial DMF dissolution → Buffer No. 6 (pH 6.0)',
    diluentBottleShortAr: 'DMF + منظم 6',
    diluentBottleShortEn: 'DMF + Buffer 6',
    agarFillTop: '#FEF7E7',
    agarFillMid: '#F5E4C3',
    agarFillEdge: '#E6CDA0',
    incubationRangeLabel: '29–31 °C · 18–24 h',
    incubationTempC: 30,
    incubationHours: 24,
    batchCode: 'NYS-81-519',
    certifiedPotencyUgPerMg: 1000,
    targetWeightMg: USP81_TARGET_WEIGHT_MG,
    weightToleranceMg: USP81_WEIGHT_TOLERANCE_MG,
    stockVolumeMl: USP81_STOCK_VOLUME_ML,
    targetStockConcUgPerMl: USP81_TARGET_STOCK_CONC,
    labeledConcUgPerMl: 20,
    // D = 19.9316 * log10(C) - 5.9316  =>  S1(10)=14, S2(20)=20, S3(40)=26; U=18 => C=15.87 => 79.4% OOS FAIL
    trueZoneMm: {
      S1: 14,
      S2: 20,
      S3: 26,
      U: 18,
    },
    expectedPotencyPct: 79.4,
    expectedVerdict: 'FAIL',
    potencyChoices: [79.4, 94.5, 100.0, 112.2],
  },
};

export const USP81_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'USP <81> · Antibiotics — Microbial Assays',
  standardTitle: {
    ar: 'USP <81> — المعايرة الميكروبيولوجية للمضادات الحيوية ومضادات الفطريات (انتشار آبار الآغار)',
    en: 'USP <81> — Microbiological Assay of Antibiotics & Antifungals (Agar Well Diffusion)',
  },
  summary: {
    ar: 'تبدأ المعايرة الدستورية بالوزن التحليلي الدقيق للمعيار المرجعي (40.0 mg في 100 mL → محلول أم 400 µg/mL) وإعداد سلسلة التخفيفات القياسية (S3→S2→S1) في المحلول المنظم الدستوري، تليها مقايسة انتشار آبار الآغار (Ø 8 مم) ضد السلالة المرجعية ATCC، ثم حساب الفعالية البيولوجية عبر المنحنى نصف اللوغاريتمي (حدود القبول 90.0%–115.0%).',
    en: 'Compendial USP <81> workflow spans analytical weighing of the Reference Standard (40.0 mg in 100 mL → 400 µg/mL stock), 1:10 and 1:2 serial dilutions in official USP buffers, Ø 8 mm agar well diffusion against certified ATCC strains, and semi-log potency quantification (90.0%–115.0% PASS).',
  },
  whyWeTest: {
    ar: 'يُثبت هذا الاختبار الفعالية البيولوجية الحقيقية للمضادات الحيوية ومضادات الفطريات (مثل جنتاميسين ضد ATCC 12228 ونيستاتين ضد ATCC 2601)، لأن التحليل الكيميائي وحده قد لا يكشف فقدان النشاط الحيوي الناتج عن التدهور أو الشوائب أو اختلاف التركيب الفراغي.',
    en: 'Biological agar-diffusion assays verify true antimicrobial potency of Gentamicin (ATCC 12228) and Nystatin (ATCC 2601) against living reference strains, detecting biological potency loss that purely chemical assays may miss.',
  },
  industries: {
    ar: 'رقابة الجودة الصيدلانية (QC) · تصنيع المضادات الحيوية ومضادات الفطريات · مختبرات الإفراج عن التشغيلات ومطابقة الدساتير الدوائية',
    en: 'Pharmaceutical QC · Antibiotic & Antifungal Manufacturing · Batch Release & Compendial Compliance Laboratories',
  },
};

export function getUsp81WellSpec(id: Usp81WellId): Usp81WellSpec {
  return USP81_WELL_SPECS.find((w) => w.id === id) ?? USP81_WELL_SPECS[0];
}

export function getUsp81Profile(mode: Usp81AssayMode): Usp81AssayProfile {
  return USP81_ASSAY_PROFILES[mode];
}

export function createInitialUsp81State(
  mode: Usp81AssayMode = 'antibacterial',
  startScene: Usp81Scene = 'mode-select'
): Usp81State {
  return {
    mode,
    scene: startScene,
    // Scene 1: Weighing & Stock Solution
    boatOnPan: false,
    tared: false,
    boatTareOffsetMg: 0,
    weighedMg: 0,
    powderInFlask: false,
    diluentVolMl: 0,
    swirlProgress: 0,
    stockReady: false,
    stockConcUgPerMl: 0,
    // Scene 2: 1:2 Serial Dilution
    dilutionTipAttached: false,
    dilutionTipUsedFor: null,
    dilutionLoadedSource: null,
    preparedStandards: { S3: false, S2: false, S1: false },
    dilutionCarryoverCount: 0,
    dilutionWrongOrderCount: 0,
    // Scene 3: Well Punching, Pipetting & Incubation
    punchedWells: [],
    borerCarryingPlugFor: null,
    discardedPlugsCount: 0,
    spacingViolations: 0,
    tipAttached: false,
    tipUsedForVial: null,
    loadedVial: null,
    tipsUsedCount: 0,
    crossContaminationCount: 0,
    misDispenseCount: 0,
    plateInIncubator: false,
    incubationStarted: false,
    incubationHours: 0,
    incubationComplete: false,
    // Scene 4: Ruler, Curve & Potency Verdict
    loggedMm: { S1: null, S2: null, S3: null, U: null },
    selectedPotencyPct: null,
    selectedVerdict: null,
    submitted: false,
  };
}

export function selectUsp81AssayMode(mode: Usp81AssayMode): Usp81State {
  return createInitialUsp81State(mode, 'weighing-stock');
}

// ==================== SCENE 1: ANALYTICAL WEIGHING & STOCK SOLUTION ====================

export function computeBalanceDisplayGrams(state: Usp81State): number {
  if (!state.boatOnPan) return 0;
  const rawMg = state.tared
    ? state.weighedMg
    : USP81_BOAT_TARE_MG + state.weighedMg;
  return Math.round((rawMg / 1000) * 10000) / 10000;
}

export function isWeightInSpec(weighedMg: number): boolean {
  return (
    Math.abs(weighedMg - USP81_TARGET_WEIGHT_MG) <= USP81_WEIGHT_TOLERANCE_MG
  );
}

export function placeBoatOnBalance(state: Usp81State): Usp81State {
  if (state.boatOnPan || state.powderInFlask) return state;
  return {
    ...state,
    boatOnPan: true,
    tared: false,
    boatTareOffsetMg: USP81_BOAT_TARE_MG,
  };
}

export function tareAnalyticalBalance(state: Usp81State): Usp81State {
  if (!state.boatOnPan) return state;
  // Hardware TARE zeros current pan load (if boat was empty, readies it; if over-weighed, resets boat powder cleanly)
  return {
    ...state,
    tared: true,
    weighedMg: 0,
  };
}

/**
 * Dispenses Reference Standard powder incrementally onto the tared weighing boat.
 * Automatically steps finer near the 40.0 mg target so tactile shaking/tapping feels realistic & controllable.
 */
export function dispensePowderIncrement(
  state: Usp81State,
  deltaMg?: number
): {
  nextState: Usp81State;
  status: 'dispensed' | 'no-boat' | 'not-tared' | 'already-transferred' | 'over-limit';
} {
  if (state.powderInFlask) {
    return { nextState: state, status: 'already-transferred' };
  }
  if (!state.boatOnPan) {
    return { nextState: state, status: 'no-boat' };
  }
  if (!state.tared) {
    return { nextState: state, status: 'not-tared' };
  }

  let step = deltaMg;
  if (step === undefined) {
    const remaining = USP81_TARGET_WEIGHT_MG - state.weighedMg;
    if (remaining > 12) step = 8.0;
    else if (remaining > 4) step = 4.0;
    else if (remaining > 1) step = 2.0;
    else if (remaining > 0.25) step = 0.5;
    else step = 0.4;
  }

  const nextMg = Math.min(48.0, Math.round((state.weighedMg + step) * 10) / 10);
  const overLimit = nextMg > USP81_TARGET_WEIGHT_MG + USP81_WEIGHT_TOLERANCE_MG;
  return {
    nextState: {
      ...state,
      weighedMg: nextMg,
    },
    status: overLimit ? 'over-limit' : 'dispensed',
  };
}

export function transferPowderToFlask(state: Usp81State): {
  nextState: Usp81State;
  status: 'transferred' | 'weight-out-of-spec' | 'already-transferred';
} {
  if (state.powderInFlask) {
    return { nextState: state, status: 'already-transferred' };
  }
  if (!isWeightInSpec(state.weighedMg)) {
    return { nextState: state, status: 'weight-out-of-spec' };
  }
  return {
    nextState: {
      ...state,
      boatOnPan: false,
      powderInFlask: true,
    },
    status: 'transferred',
  };
}

export function pourDiluentIntoFlask(
  state: Usp81State,
  deltaMl: number
): {
  nextState: Usp81State;
  status: 'poured' | 'filled' | 'no-powder';
} {
  if (!state.powderInFlask) {
    return { nextState: state, status: 'no-powder' };
  }
  if (state.diluentVolMl >= USP81_STOCK_VOLUME_ML) {
    return { nextState: state, status: 'filled' };
  }
  const nextVol = Math.min(
    USP81_STOCK_VOLUME_ML,
    Math.round((state.diluentVolMl + deltaMl) * 10) / 10
  );
  return {
    nextState: {
      ...state,
      diluentVolMl: nextVol,
    },
    status: nextVol >= USP81_STOCK_VOLUME_ML ? 'filled' : 'poured',
  };
}

export function swirlVolumetricFlask(
  state: Usp81State,
  deltaProgress: number
): Usp81State {
  if (!state.powderInFlask || state.diluentVolMl < USP81_STOCK_VOLUME_ML || state.stockReady) {
    return state;
  }
  const nextProgress = Math.min(100, Math.round(state.swirlProgress + deltaProgress));
  const ready = nextProgress >= 100;
  // C_stock (µg/mL) = (weighedMg * 1000 µg/mg) / 100 mL
  const stockConc = ready
    ? Math.round(((state.weighedMg * 1000) / USP81_STOCK_VOLUME_ML) * 10) / 10
    : state.stockConcUgPerMl;
  return {
    ...state,
    swirlProgress: nextProgress,
    stockReady: ready,
    stockConcUgPerMl: stockConc,
  };
}

export function isStockSolutionReady(state: Usp81State): boolean {
  return (
    state.powderInFlask &&
    state.diluentVolMl >= USP81_STOCK_VOLUME_ML &&
    state.stockReady &&
    isWeightInSpec(state.weighedMg)
  );
}

export function advanceToSerialDilutionScene(state: Usp81State): Usp81State {
  if (!isStockSolutionReady(state)) return state;
  return { ...state, scene: 'serial-dilution' };
}

// ==================== SCENE 2: 1:2 SERIAL DILUTION SERIES ====================

export function attachDilutionTip(state: Usp81State): Usp81State {
  if (state.dilutionTipAttached) return state;
  return {
    ...state,
    dilutionTipAttached: true,
    dilutionTipUsedFor: null,
    dilutionLoadedSource: null,
    tipsUsedCount: state.tipsUsedCount + 1,
  };
}

export function ejectDilutionTip(state: Usp81State): Usp81State {
  if (!state.dilutionTipAttached) return state;
  return {
    ...state,
    dilutionTipAttached: false,
    dilutionTipUsedFor: null,
    dilutionLoadedSource: null,
  };
}

export function getExpectedDilutionTargetForSource(
  source: Usp81DilutionSource
): Usp81DilutionTarget {
  if (source === 'STOCK') return 'S3';
  if (source === 'S3') return 'S2';
  return 'S1';
}

export function aspirateDilutionSource(
  state: Usp81State,
  source: Usp81DilutionSource
): {
  nextState: Usp81State;
  status:
    | 'aspirated'
    | 'no-tip'
    | 'already-loaded'
    | 'source-not-ready'
    | 'carryover-contamination';
} {
  if (!state.dilutionTipAttached) {
    return { nextState: state, status: 'no-tip' };
  }
  if (state.dilutionLoadedSource !== null) {
    return { nextState: state, status: 'already-loaded' };
  }
  if (source === 'S3' && !state.preparedStandards.S3) {
    return {
      nextState: {
        ...state,
        dilutionWrongOrderCount: state.dilutionWrongOrderCount + 1,
      },
      status: 'source-not-ready',
    };
  }
  if (source === 'S2' && !state.preparedStandards.S2) {
    return {
      nextState: {
        ...state,
        dilutionWrongOrderCount: state.dilutionWrongOrderCount + 1,
      },
      status: 'source-not-ready',
    };
  }

  const carryover =
    state.dilutionTipUsedFor !== null && state.dilutionTipUsedFor !== source;

  return {
    nextState: {
      ...state,
      dilutionLoadedSource: source,
      dilutionTipUsedFor: source,
      dilutionCarryoverCount: carryover
        ? state.dilutionCarryoverCount + 1
        : state.dilutionCarryoverCount,
    },
    status: carryover ? 'carryover-contamination' : 'aspirated',
  };
}

export function dispenseDilutionTarget(
  state: Usp81State,
  target: Usp81DilutionTarget
): {
  nextState: Usp81State;
  status: 'dispensed' | 'empty-pipette' | 'already-prepared' | 'wrong-tube';
} {
  if (!state.dilutionLoadedSource) {
    return { nextState: state, status: 'empty-pipette' };
  }
  if (state.preparedStandards[target]) {
    return { nextState: state, status: 'already-prepared' };
  }
  const expectedTarget = getExpectedDilutionTargetForSource(
    state.dilutionLoadedSource
  );
  if (target !== expectedTarget) {
    return {
      nextState: {
        ...state,
        dilutionWrongOrderCount: state.dilutionWrongOrderCount + 1,
      },
      status: 'wrong-tube',
    };
  }

  return {
    nextState: {
      ...state,
      dilutionLoadedSource: null,
      preparedStandards: {
        ...state.preparedStandards,
        [target]: true,
      },
    },
    status: 'dispensed',
  };
}

export function areAllDilutionsPrepared(state: Usp81State): boolean {
  return (
    state.preparedStandards.S3 &&
    state.preparedStandards.S2 &&
    state.preparedStandards.S1
  );
}

export function advanceToPunchingScene(state: Usp81State): Usp81State {
  if (!areAllDilutionsPrepared(state)) return state;
  return { ...state, scene: 'punching' };
}

// ==================== SCENE 3A: CORK BORER WELL PUNCHING ====================

/**
 * Validates whether a new Ø 8 mm well at (xMm, yMm) respects USP <81> plate geometry:
 * - >= 14 mm from plate rim (r <= 31 mm)
 * - >= 22 mm center-to-center from any already-punched well
 */
export function validateWellPunchMm(
  existing: readonly PunchedWell[],
  xMm: number,
  yMm: number
): WellPunchValidation {
  const distFromCenter = Math.hypot(xMm, yMm);
  const rimClearanceMm = Math.round((USP81_PLATE_RADIUS_MM - distFromCenter) * 10) / 10;

  let minNeighborDistMm = Infinity;
  let conflictingWellId: Usp81WellId | undefined;
  for (const well of existing) {
    const d = Math.hypot(xMm - well.xMm, yMm - well.yMm);
    if (d < minNeighborDistMm) {
      minNeighborDistMm = d;
      conflictingWellId = well.id;
    }
  }
  const roundedNeighbor = Number.isFinite(minNeighborDistMm)
    ? Math.round(minNeighborDistMm * 10) / 10
    : 90;

  if (rimClearanceMm < USP81_MIN_RIM_CLEARANCE_MM) {
    return {
      valid: false,
      reason: 'too-close-rim',
      rimClearanceMm,
      minNeighborDistMm: roundedNeighbor,
    };
  }
  if (minNeighborDistMm < USP81_MIN_WELL_SPACING_MM) {
    return {
      valid: false,
      reason: 'too-close-well',
      rimClearanceMm,
      minNeighborDistMm: roundedNeighbor,
      conflictingWellId,
    };
  }
  return {
    valid: true,
    reason: 'ok',
    rimClearanceMm,
    minNeighborDistMm: roundedNeighbor,
  };
}

export function findNearestUnpunchedWellId(
  existing: readonly PunchedWell[],
  xMm: number,
  yMm: number
): Usp81WellId | null {
  const punchedIds = new Set(existing.map((w) => w.id));
  let bestId: Usp81WellId | null = null;
  let bestDist = Infinity;
  for (const spec of USP81_WELL_SPECS) {
    if (punchedIds.has(spec.id)) continue;
    const d = Math.hypot(xMm - spec.guideXMm, yMm - spec.guideYMm);
    if (d < bestDist) {
      bestDist = d;
      bestId = spec.id;
    }
  }
  return bestId;
}

export function punchAgarWell(
  state: Usp81State,
  xMm: number,
  yMm: number
): {
  nextState: Usp81State;
  validation: WellPunchValidation;
  punchedId: Usp81WellId | null;
  blockedByPlug: boolean;
} {
  if (state.borerCarryingPlugFor !== null) {
    return {
      nextState: state,
      validation: { valid: false, reason: 'ok', rimClearanceMm: 20, minNeighborDistMm: 30 },
      punchedId: null,
      blockedByPlug: true,
    };
  }

  const nextWellId = findNearestUnpunchedWellId(state.punchedWells, xMm, yMm);
  if (!nextWellId) {
    return {
      nextState: state,
      validation: { valid: true, reason: 'ok', rimClearanceMm: 20, minNeighborDistMm: 30 },
      punchedId: null,
      blockedByPlug: false,
    };
  }

  const validation = validateWellPunchMm(state.punchedWells, xMm, yMm);
  if (!validation.valid) {
    return {
      nextState: {
        ...state,
        spacingViolations: state.spacingViolations + 1,
      },
      validation,
      punchedId: null,
      blockedByPlug: false,
    };
  }

  const spec = getUsp81WellSpec(nextWellId);
  const distToGuide = Math.hypot(xMm - spec.guideXMm, yMm - spec.guideYMm);
  const finalX = distToGuide <= 7 ? spec.guideXMm : Math.round(xMm * 10) / 10;
  const finalY = distToGuide <= 7 ? spec.guideYMm : Math.round(yMm * 10) / 10;

  return {
    nextState: {
      ...state,
      punchedWells: [
        ...state.punchedWells,
        {
          id: nextWellId,
          xMm: finalX,
          yMm: finalY,
          filledVolUl: 0,
          filledFromVial: null,
        },
      ],
      borerCarryingPlugFor: nextWellId,
    },
    validation,
    punchedId: nextWellId,
    blockedByPlug: false,
  };
}

export function discardAgarPlug(state: Usp81State): Usp81State {
  if (!state.borerCarryingPlugFor) return state;
  return {
    ...state,
    borerCarryingPlugFor: null,
    discardedPlugsCount: state.discardedPlugsCount + 1,
  };
}

export function areAllWellsPunchedAndCleared(state: Usp81State): boolean {
  return (
    state.punchedWells.length === USP81_WELL_SPECS.length &&
    state.borerCarryingPlugFor === null
  );
}

export function advanceToPipettingScene(state: Usp81State): Usp81State {
  if (!areAllWellsPunchedAndCleared(state)) return state;
  return { ...state, scene: 'pipetting-incubation' };
}

// ==================== SCENE 3B: PLATE PIPETTING & INCUBATION ====================

export function attachSterileTip(state: Usp81State): Usp81State {
  if (state.tipAttached) return state;
  return {
    ...state,
    tipAttached: true,
    tipUsedForVial: null,
    loadedVial: null,
    tipsUsedCount: state.tipsUsedCount + 1,
  };
}

export function ejectPipetteTip(state: Usp81State): Usp81State {
  if (!state.tipAttached) return state;
  return {
    ...state,
    tipAttached: false,
    tipUsedForVial: null,
    loadedVial: null,
  };
}

export function aspirateFromVial(
  state: Usp81State,
  vialId: Usp81WellId
): {
  nextState: Usp81State;
  status: 'aspirated' | 'no-tip' | 'already-loaded' | 'cross-contamination';
} {
  if (!state.tipAttached) {
    return { nextState: state, status: 'no-tip' };
  }
  if (state.loadedVial !== null) {
    return { nextState: state, status: 'already-loaded' };
  }
  const contaminated =
    state.tipUsedForVial !== null && state.tipUsedForVial !== vialId;

  return {
    nextState: {
      ...state,
      loadedVial: vialId,
      tipUsedForVial: vialId,
      crossContaminationCount: contaminated
        ? state.crossContaminationCount + 1
        : state.crossContaminationCount,
    },
    status: contaminated ? 'cross-contamination' : 'aspirated',
  };
}

export function dispenseIntoWell(
  state: Usp81State,
  wellId: Usp81WellId
): {
  nextState: Usp81State;
  status: 'dispensed' | 'empty-pipette' | 'already-filled' | 'wrong-well';
} {
  if (!state.loadedVial) {
    return { nextState: state, status: 'empty-pipette' };
  }
  const target = state.punchedWells.find((w) => w.id === wellId);
  if (!target) {
    return { nextState: state, status: 'empty-pipette' };
  }
  if (target.filledVolUl >= USP81_DISPENSE_VOL_UL) {
    return { nextState: state, status: 'already-filled' };
  }
  if (state.loadedVial !== wellId) {
    return {
      nextState: {
        ...state,
        misDispenseCount: state.misDispenseCount + 1,
      },
      status: 'wrong-well',
    };
  }

  return {
    nextState: {
      ...state,
      loadedVial: null,
      punchedWells: state.punchedWells.map((w) =>
        w.id === wellId
          ? {
              ...w,
              filledVolUl: USP81_DISPENSE_VOL_UL,
              filledFromVial: state.loadedVial,
            }
          : w
      ),
    },
    status: 'dispensed',
  };
}

export function areAllWellsFilled(state: Usp81State): boolean {
  return (
    state.punchedWells.length === USP81_WELL_SPECS.length &&
    state.punchedWells.every((w) => w.filledVolUl >= USP81_DISPENSE_VOL_UL)
  );
}

export function startUsp81Incubation(state: Usp81State): Usp81State {
  if (!areAllWellsFilled(state)) return state;
  return {
    ...state,
    plateInIncubator: true,
    incubationStarted: true,
    incubationHours: 0,
    incubationComplete: false,
  };
}

export function stepUsp81Incubation(
  state: Usp81State,
  deltaHours: number
): Usp81State {
  if (!state.incubationStarted || state.incubationComplete) return state;
  const profile = getUsp81Profile(state.mode);
  const nextHours = Math.min(profile.incubationHours, state.incubationHours + deltaHours);
  return {
    ...state,
    incubationHours: nextHours,
    incubationComplete: nextHours >= profile.incubationHours,
  };
}

export function advanceToPotencyScene(state: Usp81State): Usp81State {
  if (!state.incubationComplete) return state;
  return { ...state, scene: 'potency' };
}

// ==================== SCENE 4: SEMI-LOG LINEAR REGRESSION & POTENCY ====================

export function logUsp81ZoneMm(
  state: Usp81State,
  wellId: Usp81WellId,
  mm: number
): Usp81State {
  const clamped = Math.max(8, Math.min(44, Math.round(mm)));
  return {
    ...state,
    loggedMm: {
      ...state.loggedMm,
      [wellId]: clamped,
    },
  };
}

export function selectUsp81PotencyChoice(
  state: Usp81State,
  pct: number
): Usp81State {
  return { ...state, selectedPotencyPct: pct };
}

export function selectUsp81Verdict(
  state: Usp81State,
  verdict: Usp81VerdictChoice
): Usp81State {
  return { ...state, selectedVerdict: verdict };
}

export function computeSemiLogRegression(
  loggedMm: Record<Usp81WellId, number | null>,
  labeledConcUgPerMl = 20
): LinearRegressionResult {
  const stdIds: readonly ('S1' | 'S2' | 'S3')[] = ['S1', 'S2', 'S3'];
  const pts: Array<{ x: number; y: number }> = [];
  for (const id of stdIds) {
    const d = loggedMm[id];
    if (d === null || !Number.isFinite(d)) {
      return {
        valid: false,
        slope: 0,
        intercept: 0,
        rSquared: 0,
        calcConcUgPerMl: null,
        calcPotencyPct: null,
      };
    }
    const spec = getUsp81WellSpec(id);
    pts.push({ x: Math.log10(spec.concUgPerMl), y: d });
  }

  const n = pts.length;
  const meanX = pts.reduce((acc, p) => acc + p.x, 0) / n;
  const meanY = pts.reduce((acc, p) => acc + p.y, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of pts) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }

  if (sxx <= 1e-9 || sxy <= 0) {
    return {
      valid: false,
      slope: 0,
      intercept: meanY,
      rSquared: 0,
      calcConcUgPerMl: null,
      calcPotencyPct: null,
    };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  let ssRes = 0;
  for (const p of pts) {
    const pred = slope * p.x + intercept;
    ssRes += (p.y - pred) * (p.y - pred);
  }
  const rSquared = syy <= 1e-9 ? 1 : Math.max(0, Math.min(1, 1 - ssRes / syy));

  let calcConcUgPerMl: number | null = null;
  let calcPotencyPct: number | null = null;
  const dU = loggedMm.U;
  if (dU !== null && Number.isFinite(dU) && slope > 0.1) {
    const logConc = (dU - intercept) / slope;
    const rawConc = Math.pow(10, logConc);
    calcConcUgPerMl = Math.round(rawConc * 100) / 100;
    calcPotencyPct = Math.round((rawConc / labeledConcUgPerMl) * 1000) / 10;
  }

  return {
    valid: true,
    slope: Math.round(slope * 1000) / 1000,
    intercept: Math.round(intercept * 1000) / 1000,
    rSquared: Math.round(rSquared * 10000) / 10000,
    calcConcUgPerMl,
    calcPotencyPct,
  };
}

export function isPotencyInUsp81Spec(potencyPct: number): boolean {
  return potencyPct >= USP81_POTENCY_MIN_PCT && potencyPct <= USP81_POTENCY_MAX_PCT;
}

export function isReadyToSubmitUsp81(state: Usp81State): boolean {
  const allLogged = USP81_WELL_SPECS.every((w) => state.loggedMm[w.id] !== null);
  return allLogged && state.selectedPotencyPct !== null && state.selectedVerdict !== null;
}

export function evaluateUsp81Run(state: Usp81State): Usp81Evaluation {
  const profile = getUsp81Profile(state.mode);
  const regression = computeSemiLogRegression(state.loggedMm, profile.labeledConcUgPerMl);

  const wellRows: Usp81WellEvaluationRow[] = USP81_WELL_SPECS.map((spec) => {
    const trueZoneMm = profile.trueZoneMm[spec.id];
    const loggedMm = state.loggedMm[spec.id];
    const measurementOk =
      loggedMm !== null && Math.abs(loggedMm - trueZoneMm) <= USP81_ZONE_TOLERANCE_MM;
    return {
      id: spec.id,
      concUgPerMl: spec.concUgPerMl,
      trueZoneMm,
      loggedMm,
      measurementOk,
    };
  });

  const weighingOk = isStockSolutionReady(state);
  const dilutionAsepticOk =
    areAllDilutionsPrepared(state) && state.dilutionCarryoverCount === 0;
  const allMeasurementsOk = wellRows.every((r) => r.measurementOk);
  const potencyChoiceOk =
    state.selectedPotencyPct !== null &&
    Math.abs(state.selectedPotencyPct - profile.expectedPotencyPct) <= 0.2;
  const verdictOk = state.selectedVerdict === profile.expectedVerdict;
  const spacingOk = state.spacingViolations === 0;
  const asepticTipsOk =
    state.crossContaminationCount === 0 && state.misDispenseCount === 0;
  const totalCarryoverCount =
    state.dilutionCarryoverCount + state.crossContaminationCount;

  let score = 0;
  if (weighingOk) score += 12;
  if (dilutionAsepticOk) score += 12;
  for (const r of wellRows) {
    if (r.measurementOk) score += 10; // 40 pts total for 4 measurements
  }
  if (potencyChoiceOk) score += 14;
  if (verdictOk) score += 12;
  if (spacingOk) score += 5;
  if (asepticTipsOk) score += 5;

  const accuracyScore = Math.max(0, Math.min(100, score));
  const passed =
    weighingOk &&
    allMeasurementsOk &&
    potencyChoiceOk &&
    verdictOk &&
    totalCarryoverCount === 0;

  return {
    passed,
    accuracyScore,
    wellRows,
    weighingOk,
    dilutionAsepticOk,
    allMeasurementsOk,
    potencyChoiceOk,
    verdictOk,
    spacingOk,
    asepticTipsOk,
    totalCarryoverCount,
    regression,
    expectedPotencyPct: profile.expectedPotencyPct,
    expectedVerdict: profile.expectedVerdict,
  };
}

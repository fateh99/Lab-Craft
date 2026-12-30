import { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

export type Usp81AssayMode = 'antibacterial' | 'antifungal';
export type Usp81Scene =
  | 'mode-select'
  | 'weighing-stock'
  | 'serial-dilution'
  | 'punching'
  | 'pipetting-incubation'
  | 'potency';
/**
 * Balanced Ph. Eur. 2.7.2 2+2 parallel-line well layout (dose ratio R = D_H / D_L = 2):
 * - S1: Reference Standard Low (10 µg/mL)
 * - S2: Reference Standard High (20 µg/mL)
 * - U1: Test Sample Low (nominal 10 µg/mL)
 * - U2: Test Sample High (nominal 20 µg/mL)
 * Placed diagonally on the Ø 90 mm plate so opposite doses balance radial agar-thickness drift.
 */
export type Usp81WellId = 'S1' | 'S2' | 'U1' | 'U2';
export type Usp81DilutionSource = 'STOCK' | 'S2' | 'U2';
export type Usp81DilutionTarget = 'S2' | 'S1' | 'U1';
export type Usp81VerdictChoice = 'PASS' | 'FAIL';
export type Usp81PlateOrientation = 'upright' | 'inverted';

export interface Usp81WellSpec {
  id: Usp81WellId;
  labelAr: string;
  labelEn: string;
  /** Concentration in µg/mL (nominal concentration for U1/U2) */
  concUgPerMl: number;
  doseLevel: 'low' | 'high';
  /** Balanced diagonal coordinates in mm relative to plate center (plate Ø 90 mm, radius 45 mm) */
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
  /** Official compendial ATCC reference strain code */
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
  /** Recommended melted agar cooling temp before inoculation (°C) */
  seedAgarTempRangeLabel: string;
  /** Official compendial incubation range text */
  incubationRangeLabel: string;
  incubationTempC: number;
  incubationHours: number;
  batchCode: string;
  /** Reference Standard certified as-is potency (µg/mg), accounting for purity & LOD moisture */
  certifiedPotencyUgPerMg: number;
  /** Typical Loss on Drying / moisture content (%) on RS certificate */
  moisturePct: number;
  /** Purity / assay on dried basis (%) */
  purityDriedPct: number;
  /** Target analytical mass (mg) for 100 mL volumetric flask -> 400 µg/mL stock */
  targetWeightMg: number;
  weightToleranceMg: number;
  stockVolumeMl: number;
  targetStockConcUgPerMl: number;
  /** Dose ratio R = D_H / D_L for balanced 2+2 design */
  doseRatioR: number;
  labeledLowConcUgPerMl: number;
  labeledHighConcUgPerMl: number;
  /** Exact 0.1 mm inhibition zone diameters after incubation (strictly monotonic S1 < S2) */
  trueZoneMm: Record<Usp81WellId, number>;
  /** Exact expected potency (%) from Ph. Eur. 2.7.2 2+2 parallel-line formula */
  expectedPotencyPct: number;
  /** Expected release QC verdict (typical 90.0%–115.0% PASS, otherwise OOS FAIL) */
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

export interface ParallelLine2Plus2Result {
  valid: boolean;
  /** V = (U1 + U2) - (S1 + S2)  [Preparation / Potency difference] */
  V: number;
  /** W = (U2 - U1) + (S2 - S1)  [Common slope contrast] */
  W: number;
  /** P = (U2 - U1) - (S2 - S1)  [Parallelism contrast — ideal ≈ 0] */
  P: number;
  /** I = log10(D_H / D_L) = log10(R) */
  I: number;
  /** M = (V / W) * I */
  M: number;
  /** % Potency = 10^M * 100 */
  potencyPct: number | null;
  /** Measured high-dose equivalent concentration (µg/mL) */
  calcHighConcUgPerMl: number | null;
  /** True if |P| <= 1.0 mm (acceptable visual parallelism in single-plate simulation) */
  parallelismOk: boolean;
  /** True if both standard and sample show positive dose response (S2 > S1 && U2 > U1) */
  monotonicSlopeOk: boolean;
}

export interface ParallelLine3Plus3Result {
  valid: boolean;
  V: number;
  W: number;
  /** Curvature check: (U1 - 2*U2 + U3) + (S1 - 2*S2 + S3) ≈ 0 */
  curvature: number;
  /** Parallelism check: (U3 - U1) - (S3 - S1) ≈ 0 */
  parallelism: number;
  I: number;
  M: number;
  potencyPct: number | null;
}

export interface Usp81FivePointResult {
  valid: boolean;
  L: number;
  H: number;
  y0: number;
  logRatio: number;
  potencyRatioPct: number;
  calcPotency: number;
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
  /** Scene 1 — Analytical Weighing & 100 mL Stock Solution (400 µg/mL, corrected for RS potency/LOD) */
  boatOnPan: boolean;
  tared: boolean;
  boatTareOffsetMg: number;
  weighedMg: number;
  powderInFlask: boolean;
  diluentVolMl: number;
  swirlProgress: number; // 0..100
  stockReady: boolean;
  stockConcUgPerMl: number;
  /** Scene 2 — Serial Dilution Series (RS Stock 400 -> S2 20 -> S1 10; Sample U2 20 -> U1 10 µg/mL) */
  dilutionTipAttached: boolean;
  dilutionTipUsedFor: Usp81DilutionSource | null;
  dilutionLoadedSource: Usp81DilutionSource | null;
  preparedStandards: Record<Usp81DilutionTarget, boolean>;
  dilutionCarryoverCount: number;
  dilutionWrongOrderCount: number;
  /** Scene 3A — Cork borer punching + melted seed agar temp check (48–50 °C) */
  agarInocTempC: number;
  agarOverheatedPenalty: boolean;
  punchedWells: PunchedWell[];
  borerCarryingPlugFor: Usp81WellId | null;
  discardedPlugsCount: number;
  spacingViolations: number;
  /** Scene 3B — Plate Pipetting & Upright Incubation */
  tipAttached: boolean;
  tipUsedForVial: Usp81WellId | null;
  loadedVial: Usp81WellId | null;
  tipsUsedCount: number;
  crossContaminationCount: number;
  misDispenseCount: number;
  plateOrientation: Usp81PlateOrientation;
  invertedPlateHazardCount: number;
  plateInIncubator: boolean;
  incubationStarted: boolean;
  incubationHours: number;
  incubationComplete: boolean;
  /** Scene 4 — 0.1 mm caliper measurement, 2+2 parallel-line potency & QC verdict */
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
  agarTempOk: boolean;
  plateOrientationOk: boolean;
  allMeasurementsOk: boolean;
  potencyChoiceOk: boolean;
  verdictOk: boolean;
  spacingOk: boolean;
  asepticTipsOk: boolean;
  totalCarryoverCount: number;
  parallelLine: ParallelLine2Plus2Result;
  expectedPotencyPct: number;
  expectedVerdict: Usp81VerdictChoice;
}

export const USP81_PLATE_RADIUS_MM = 45;
export const USP81_WELL_DIAMETER_MM = 8;
export const USP81_DISPENSE_VOL_UL = 100;
export const USP81_MIN_WELL_SPACING_MM = 22;
export const USP81_MIN_RIM_CLEARANCE_MM = 14;
export const USP81_ZONE_TOLERANCE_MM = 0.5;
export const USP81_SEED_AGAR_MIN_C = 48;
export const USP81_SEED_AGAR_MAX_C = 50;
export const USP81_SEED_AGAR_OVERHEAT_C = 52;
export const USP81_POTENCY_MIN_PCT = 90.0;
export const USP81_POTENCY_MAX_PCT = 115.0;
export const USP81_DOSE_RATIO_R = 2;
export const USP81_WEIGHT_TOLERANCE_MG = 0.5;
export const USP81_STOCK_VOLUME_ML = 100;
export const USP81_TARGET_STOCK_CONC = 400;
export const USP81_BOAT_TARE_MG = 1245.6;

/**
 * Balanced Ph. Eur. 2.7.2 2+2 Latin-square diagonal layout on Ø 90 mm plate:
 * Top-Left S1 (Std Low)  |  Top-Right U2 (Sample High)
 * Bot-Left U1 (Sample Low) | Bot-Right S2 (Std High)
 * Center-to-center adjacent distance = 32–34 mm (≥ 22 mm), rim clearance ≈ 21.7 mm (≥ 14 mm).
 */
export const USP81_WELL_SPECS: readonly Usp81WellSpec[] = [
  {
    id: 'S1',
    labelAr: 'معيار S1 (منخفض)',
    labelEn: 'Standard S1 (Low)',
    concUgPerMl: 10,
    doseLevel: 'low',
    guideXMm: -17,
    guideYMm: -16,
    accentHex: '#0284C7',
    isUnknown: false,
  },
  {
    id: 'S2',
    labelAr: 'معيار S2 (مرتفع)',
    labelEn: 'Standard S2 (High)',
    concUgPerMl: 20,
    doseLevel: 'high',
    guideXMm: 17,
    guideYMm: 16,
    accentHex: '#0D9488',
    isUnknown: false,
  },
  {
    id: 'U1',
    labelAr: 'عينة U1 (منخفض)',
    labelEn: 'Sample U1 (Low)',
    concUgPerMl: 10,
    doseLevel: 'low',
    guideXMm: -17,
    guideYMm: 16,
    accentHex: '#F59E0B',
    isUnknown: true,
  },
  {
    id: 'U2',
    labelAr: 'عينة U2 (مرتفع)',
    labelEn: 'Sample U2 (High)',
    concUgPerMl: 20,
    doseLevel: 'high',
    guideXMm: 17,
    guideYMm: -16,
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
    seedAgarTempRangeLabel: '48–50 °C',
    incubationRangeLabel: '32–35 °C · 16–18 h',
    incubationTempC: 35,
    incubationHours: 18,
    batchCode: 'GEN-272-204',
    // Certified RS as-is potency = 980 µg/mg (100% × 98.0% dried basis / moisture-adjusted)
    // W_target = (400 µg/mL × 100 mL) / 980 µg/mg = 40.8 mg
    certifiedPotencyUgPerMg: 980,
    moisturePct: 2.0,
    purityDriedPct: 100.0,
    targetWeightMg: 40.8,
    weightToleranceMg: USP81_WEIGHT_TOLERANCE_MG,
    stockVolumeMl: USP81_STOCK_VOLUME_ML,
    targetStockConcUgPerMl: USP81_TARGET_STOCK_CONC,
    doseRatioR: USP81_DOSE_RATIO_R,
    labeledLowConcUgPerMl: 10,
    labeledHighConcUgPerMl: 20,
    // Ph. Eur. 2.7.2 2+2 (R=2, I=log10(2)=0.30103):
    // S1=16.0, S2=20.0, U1=15.8, U2=19.8 => V=-0.4, W=8.0, P=0.0, M=-0.01505 => 96.6% PASS
    trueZoneMm: {
      S1: 16.0,
      S2: 20.0,
      U1: 15.8,
      U2: 19.8,
    },
    expectedPotencyPct: 96.6,
    expectedVerdict: 'PASS',
    potencyChoices: [84.2, 96.6, 103.5, 118.4],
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
    seedAgarTempRangeLabel: '48–50 °C',
    incubationRangeLabel: '29–31 °C · 18–24 h',
    incubationTempC: 30,
    incubationHours: 24,
    batchCode: 'NYS-272-519',
    // Certified RS as-is potency = 950 µg/mg (96.5% dried basis, 1.5% LOD ≈ 950 µg/mg active equiv.)
    // W_target = (400 µg/mL × 100 mL) / 950 µg/mg = 42.1 mg
    certifiedPotencyUgPerMg: 950,
    moisturePct: 1.5,
    purityDriedPct: 96.5,
    targetWeightMg: 42.1,
    weightToleranceMg: USP81_WEIGHT_TOLERANCE_MG,
    stockVolumeMl: USP81_STOCK_VOLUME_ML,
    targetStockConcUgPerMl: USP81_TARGET_STOCK_CONC,
    doseRatioR: USP81_DOSE_RATIO_R,
    labeledLowConcUgPerMl: 10,
    labeledHighConcUgPerMl: 20,
    // Ph. Eur. 2.7.2 2+2 (R=2, I=log10(2)=0.30103):
    // S1=15.0, S2=19.0, U1=13.6, U2=17.6 => V=-2.8, W=8.0, P=0.0, M=-0.10536 => 78.5% OOS FAIL
    trueZoneMm: {
      S1: 15.0,
      S2: 19.0,
      U1: 13.6,
      U2: 17.6,
    },
    expectedPotencyPct: 78.5,
    expectedVerdict: 'FAIL',
    potencyChoices: [78.5, 92.4, 100.0, 114.2],
  },
};

export const USP81_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'Ph. Eur. 2.7.2 (Agar Wells) · USP <81> (Cylinder-Plate)',
  standardTitle: {
    ar: 'المعايرة الميكروبيولوجية للمضادات (Ph. Eur. 2.7.2 آبار آغار / USP <81> أسطوانات معدنية)',
    en: 'Microbiological Assay of Antibiotics (Ph. Eur. 2.7.2 Agar Wells / USP <81> Cylinder-Plate)',
  },
  summary: {
    ar: 'ملاحظة دستورانية: يعتمد دستور USP <81> رسمياً على الأسطوانات المعدنية أو الخزفية (Cylinder-Plate)، بينما يعترف دستور Ph. Eur. 2.7.2 وطرق QC المكيفة صراحةً بحفر آبار الآغار (Ø 8 مم). تطبق هذه المحاكاة التصميم المتوازن 2+2 (S1, S2, U1, U2) بنسبة جرعة R = 2 مع تصحيح فعالية ورطوبة المعيار المرجعي (LOD)، تبريد الآغار إلى 48–50 °C قبل التلقيح، الحضن مستوياً للأعلى (غير مقلوب)، وقياس الأقطار بدقة 0.1 مم.',
    en: 'Compendial note: USP <81> formally specifies stainless-steel/porcelain cylinders (Cylinder-Plate), whereas Ph. Eur. 2.7.2 and adapted QC protocols explicitly recognize punched agar wells/cavities (Ø 8 mm). This simulation runs a balanced 2+2 parallel-line layout (S1, S2, U1, U2; dose ratio R = 2) with RS potency/moisture (LOD) correction, 48–50 °C seed agar cooling, flat upright incubation (non-inverted), and 0.1 mm zone reading.',
  },
  whyWeTest: {
    ar: 'يُثبت هذا الاختبار الفعالية البيولوجية الحقيقية للمضادات الحيوية ومضادات الفطريات (مثل جنتاميسين ضد ATCC 12228 ونيستاتين ضد ATCC 2601)، لأن التحليل الكيميائي وحده قد لا يكشف فقدان النشاط الحيوي الناتج عن التدهور أو الشوائب أو اختلاف التركيب الفراغي.',
    en: 'Biological diffusion assays verify true antimicrobial potency of Gentamicin (ATCC 12228) and Nystatin (ATCC 2601) against living reference strains, detecting potency loss that purely chemical assays may miss.',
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
    // Scene 2: Balanced 2+2 Serial Dilution (RS Stock -> S2 -> S1; Sample U2 -> U1)
    dilutionTipAttached: false,
    dilutionTipUsedFor: null,
    dilutionLoadedSource: null,
    preparedStandards: { S2: false, S1: false, U1: false },
    dilutionCarryoverCount: 0,
    dilutionWrongOrderCount: 0,
    // Scene 3A: Seed Agar Temp Check (48–50 °C) & Well Punching
    agarInocTempC: 49,
    agarOverheatedPenalty: false,
    punchedWells: [],
    borerCarryingPlugFor: null,
    discardedPlugsCount: 0,
    spacingViolations: 0,
    // Scene 3B: Plate Pipetting & Flat Upright Incubation
    tipAttached: false,
    tipUsedForVial: null,
    loadedVial: null,
    tipsUsedCount: 0,
    crossContaminationCount: 0,
    misDispenseCount: 0,
    plateOrientation: 'upright',
    invertedPlateHazardCount: 0,
    plateInIncubator: false,
    incubationStarted: false,
    incubationHours: 0,
    incubationComplete: false,
    // Scene 4: 0.1 mm Caliper, 2+2 Parallel-Line Potency & QC Verdict
    loggedMm: { S1: null, S2: null, U1: null, U2: null },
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

export function isWeightInSpec(
  weighedMg: number,
  mode: Usp81AssayMode = 'antibacterial'
): boolean {
  const profile = getUsp81Profile(mode);
  return Math.abs(weighedMg - profile.targetWeightMg) <= profile.weightToleranceMg;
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
  return {
    ...state,
    tared: true,
    weighedMg: 0,
  };
}

/**
 * Dispenses Reference Standard powder incrementally onto the tared weighing boat.
 * Uses mode-specific target mass corrected for RS certified potency & moisture (LOD).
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

  const profile = getUsp81Profile(state.mode);
  let step = deltaMg;
  if (step === undefined) {
    const remaining = profile.targetWeightMg - state.weighedMg;
    if (remaining > 12) step = 8.0;
    else if (remaining > 4) step = 4.0;
    else if (remaining > 1) step = 2.0;
    else if (remaining > 0.25) step = 0.5;
    else step = 0.3;
  }

  const maxCap = Math.round((profile.targetWeightMg + 8) * 10) / 10;
  const nextMg = Math.min(maxCap, Math.round((state.weighedMg + step) * 10) / 10);
  const overLimit = nextMg > profile.targetWeightMg + profile.weightToleranceMg;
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
  if (!isWeightInSpec(state.weighedMg, state.mode)) {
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
  const profile = getUsp81Profile(state.mode);
  const nextProgress = Math.min(100, Math.round(state.swirlProgress + deltaProgress));
  const ready = nextProgress >= 100;
  // Potency-corrected concentration: C_stock (µg/mL) = (W_mg × P_RS_µg/mg) / V_mL
  const stockConc = ready
    ? Math.round(((state.weighedMg * profile.certifiedPotencyUgPerMg) / USP81_STOCK_VOLUME_ML) * 10) / 10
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
    isWeightInSpec(state.weighedMg, state.mode)
  );
}

export function advanceToSerialDilutionScene(state: Usp81State): Usp81State {
  if (!isStockSolutionReady(state)) return state;
  return { ...state, scene: 'serial-dilution' };
}

// ==================== SCENE 2: 2+2 SERIAL DILUTION SERIES (S2/S1 & U2/U1) ====================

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
  if (source === 'STOCK') return 'S2';
  if (source === 'S2') return 'S1';
  return 'U1';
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
    state.preparedStandards.S2 &&
    state.preparedStandards.S1 &&
    state.preparedStandards.U1
  );
}

export function advanceToPunchingScene(state: Usp81State): Usp81State {
  if (!areAllDilutionsPrepared(state)) return state;
  return { ...state, scene: 'punching' };
}

// ==================== SCENE 3A: SEED AGAR TEMP CHECK & CORK BORER WELL PUNCHING ====================

export function setSeedAgarTempC(state: Usp81State, tempC: number): Usp81State {
  const clamped = Math.max(42, Math.min(60, Math.round(tempC * 10) / 10));
  return {
    ...state,
    agarInocTempC: clamped,
    agarOverheatedPenalty:
      state.agarOverheatedPenalty || clamped > USP81_SEED_AGAR_OVERHEAT_C,
  };
}

export function isSeedAgarTempInSpec(tempC: number): boolean {
  return tempC >= USP81_SEED_AGAR_MIN_C && tempC <= USP81_SEED_AGAR_MAX_C;
}

/**
 * Validates whether a new Ø 8 mm well at (xMm, yMm) respects compendial plate geometry:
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

// ==================== SCENE 3B: PLATE PIPETTING & UPRIGHT INCUBATION ====================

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

export function setPlateOrientation(
  state: Usp81State,
  orientation: Usp81PlateOrientation
): Usp81State {
  if (state.plateInIncubator) return state;
  return {
    ...state,
    plateOrientation: orientation,
  };
}

export function startUsp81Incubation(state: Usp81State): Usp81State {
  if (!areAllWellsFilled(state)) return state;
  const invertedHazard = state.plateOrientation === 'inverted';
  return {
    ...state,
    plateInIncubator: true,
    incubationStarted: true,
    incubationHours: 0,
    incubationComplete: false,
    invertedPlateHazardCount: invertedHazard
      ? state.invertedPlateHazardCount + 1
      : state.invertedPlateHazardCount,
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

// ==================== SCENE 4: 0.1 mm CALIPER & Ph. Eur. 2.7.2 (2+2) POTENCY ====================

export function logUsp81ZoneMm(
  state: Usp81State,
  wellId: Usp81WellId,
  mm: number
): Usp81State {
  // 0.1 mm perpendicular caliper precision
  const clamped = Math.max(8, Math.min(44, Math.round(mm * 10) / 10));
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

/**
 * Exact Ph. Eur. 2.7.2 Parallel-Line 2+2 Bioassay Engine (used by this simulation):
 * - V = (U1 + U2) - (S1 + S2)     [Preparation / Potency difference]
 * - W = (U2 - U1) + (S2 - S1)     [Common slope contrast]
 * - P = (U2 - U1) - (S2 - S1)     [Parallelism contrast — ideal ≈ 0]
 * - I = log10(D_H / D_L)          [Log dose ratio]
 * - M = (V / W) * I
 * - % Potency = 10^M * 100
 */
export function computeParallelLine2Plus2(
  zones: Record<Usp81WellId, number | null>,
  doseRatioR = USP81_DOSE_RATIO_R,
  labeledHighConcUgPerMl = 20
): ParallelLine2Plus2Result {
  const { S1, S2, U1, U2 } = zones;
  if (
    S1 === null ||
    S2 === null ||
    U1 === null ||
    U2 === null ||
    !Number.isFinite(S1) ||
    !Number.isFinite(S2) ||
    !Number.isFinite(U1) ||
    !Number.isFinite(U2) ||
    doseRatioR <= 1
  ) {
    return {
      valid: false,
      V: 0,
      W: 0,
      P: 0,
      I: Math.log10(Math.max(doseRatioR, 1.0001)),
      M: 0,
      potencyPct: null,
      calcHighConcUgPerMl: null,
      parallelismOk: false,
      monotonicSlopeOk: false,
    };
  }

  const V = Math.round((U1 + U2 - (S1 + S2)) * 1000) / 1000;
  const W = Math.round((U2 - U1 + (S2 - S1)) * 1000) / 1000;
  const P = Math.round((U2 - U1 - (S2 - S1)) * 1000) / 1000;
  const I = Math.log10(doseRatioR);
  const monotonicSlopeOk = S2 > S1 && U2 > U1;
  const parallelismOk = Math.abs(P) <= 1.0;

  if (Math.abs(W) <= 1e-9 || W <= 0) {
    return {
      valid: false,
      V,
      W,
      P,
      I: Math.round(I * 100000) / 100000,
      M: 0,
      potencyPct: null,
      calcHighConcUgPerMl: null,
      parallelismOk,
      monotonicSlopeOk,
    };
  }

  const rawM = (V / W) * I;
  const potencyRatio = Math.pow(10, rawM);
  const potencyPct = Math.round(potencyRatio * 1000) / 10;
  const calcHighConcUgPerMl = Math.round(potencyRatio * labeledHighConcUgPerMl * 100) / 100;

  return {
    valid: true,
    V,
    W,
    P,
    I: Math.round(I * 100000) / 100000,
    M: Math.round(rawM * 100000) / 100000,
    potencyPct,
    calcHighConcUgPerMl,
    parallelismOk,
    monotonicSlopeOk,
  };
}

/**
 * Compendial reference helper for Ph. Eur. 2.7.2 Parallel-Line 3+3 design:
 * - V = (U1 + U2 + U3) - (S1 + S2 + S3)
 * - W = (U3 - U1) + (S3 - S1)
 * - M = (4/3) * (V / W) * log10(r)
 */
export function computeParallelLine3Plus3(
  s: readonly [number, number, number],
  u: readonly [number, number, number],
  doseRatioR: number
): ParallelLine3Plus3Result {
  const [S1, S2, S3] = s;
  const [U1, U2, U3] = u;
  const V = Math.round((U1 + U2 + U3 - (S1 + S2 + S3)) * 1000) / 1000;
  const W = Math.round((U3 - U1 + (S3 - S1)) * 1000) / 1000;
  const curvature = Math.round((U1 - 2 * U2 + U3 + (S1 - 2 * S2 + S3)) * 1000) / 1000;
  const parallelism = Math.round((U3 - U1 - (S3 - S1)) * 1000) / 1000;
  const I = Math.log10(doseRatioR);
  if (W <= 0 || doseRatioR <= 1) {
    return { valid: false, V, W, curvature, parallelism, I, M: 0, potencyPct: null };
  }
  const rawM = (4 / 3) * (V / W) * I;
  return {
    valid: true,
    V,
    W,
    curvature,
    parallelism,
    I: Math.round(I * 100000) / 100000,
    M: Math.round(rawM * 100000) / 100000,
    potencyPct: Math.round(Math.pow(10, rawM) * 1000) / 10,
  };
}

/**
 * Compendial reference helper for USP <81> 5-Point Standard Curve (S1–S5, median S3):
 * - L = (3a + 2b + c - e) / 5
 * - H = (3e + 2d + c - a) / 5
 * - y0 = (L + H) / 2
 * - log10(C_U / C_S3) = ((U_corr - y0) / (H - L)) * 4 * log10(r)
 */
export function computeUsp81FivePointCurve(
  stdZones: readonly [number, number, number, number, number],
  uCorrMm: number,
  doseRatioR: number,
  cS3 = 1,
  dfU = 1
): Usp81FivePointResult {
  const [a, b, c, d, e] = stdZones;
  const L = (3 * a + 2 * b + c - e) / 5;
  const H = (3 * e + 2 * d + c - a) / 5;
  const y0 = (L + H) / 2;
  const span = H - L;
  if (span <= 1e-9 || doseRatioR <= 1) {
    return {
      valid: false,
      L,
      H,
      y0,
      logRatio: 0,
      potencyRatioPct: 0,
      calcPotency: 0,
    };
  }
  const logRatio = ((uCorrMm - y0) / span) * 4 * Math.log10(doseRatioR);
  const ratio = Math.pow(10, logRatio);
  return {
    valid: true,
    L: Math.round(L * 1000) / 1000,
    H: Math.round(H * 1000) / 1000,
    y0: Math.round(y0 * 1000) / 1000,
    logRatio: Math.round(logRatio * 100000) / 100000,
    potencyRatioPct: Math.round(ratio * 10000) / 100,
    calcPotency: Math.round(cS3 * ratio * dfU * 1000) / 1000,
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
  const parallelLine = computeParallelLine2Plus2(
    state.loggedMm,
    profile.doseRatioR,
    profile.labeledHighConcUgPerMl
  );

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
  const agarTempOk = !state.agarOverheatedPenalty && isSeedAgarTempInSpec(state.agarInocTempC);
  const plateOrientationOk =
    state.invertedPlateHazardCount === 0 && state.plateOrientation === 'upright';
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

  // Total 100 pts with realistic penalties for agar overheating & inverted liquid wells
  let score = 0;
  if (weighingOk) score += 12;
  if (dilutionAsepticOk) score += 10;
  if (agarTempOk) score += 6;
  if (plateOrientationOk) score += 6;
  for (const r of wellRows) {
    if (r.measurementOk) score += 8; // 32 pts total for 4 measurements (±0.5 mm)
  }
  if (potencyChoiceOk) score += 14;
  if (verdictOk) score += 10;
  if (spacingOk) score += 5;
  if (asepticTipsOk) score += 5;

  const accuracyScore = Math.max(0, Math.min(100, score));
  const passed =
    weighingOk &&
    agarTempOk &&
    plateOrientationOk &&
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
    agarTempOk,
    plateOrientationOk,
    allMeasurementsOk,
    potencyChoiceOk,
    verdictOk,
    spacingOk,
    asepticTipsOk,
    totalCarryoverCount,
    parallelLine,
    expectedPotencyPct: profile.expectedPotencyPct,
    expectedVerdict: profile.expectedVerdict,
  };
}

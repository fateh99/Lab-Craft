import type { LocalizedText } from '../../types/lab';
import type { LabMistakeEntry, LabMode } from '../../types/labDiagnostics';
import {
  computeLinearRegression,
  parseStrictNumber,
  type LinearRegressionResult,
} from './spectroEngine';

/* -------------------------------------------------------------------------- */
/* Constants (Exact Fixed Bradford Protocol)                                  */
/* -------------------------------------------------------------------------- */

export const BRADFORD_SAMPLE_UL = 100;
export const BRADFORD_DILUTE_ALIQUOT_UL = 50;
export const BRADFORD_DILUTE_BUFFER_UL = 50;
export const BRADFORD_REAGENT_ML = 1.5;
export const BRADFORD_PATHLENGTH_CM = 1.0;
export const BRADFORD_SEMIMICRO_PATHLENGTH_CM = 0.5;

export const BRADFORD_LAMBDA_MIN_NM = 400;
export const BRADFORD_LAMBDA_MAX_NM = 700;
export const BRADFORD_LAMBDA_PEAK_NM = 595;
export const BRADFORD_LAMBDA_UNBOUND_NM = 465;
export const BRADFORD_LAMBDA_TOLERANCE_NM = 10;

export const BRADFORD_SLOPE_TRUE = 0.8; // (mg/mL)^-1 at 595 nm, b = 1.00 cm
export const BRADFORD_LINEAR_MAX_MG_ML = 1.0;
export const BRADFORD_LINEAR_MAX_A = 0.8;
export const BRADFORD_DEPLETION_COEFF = 1.15;

export const BRADFORD_RAW_REAGENT_BLANK_A = 0.45;
export const BRADFORD_STAINED_CUVETTE_BIAS_A = 0.11;
export const BRADFORD_OPEN_LID_ARTIFACT_A = -0.12;
export const BRADFORD_CARRYOVER_FRACTION = 0.04;

export const BRADFORD_INCUBATION_FULL_SEC = 300; // 5:00 min
export const BRADFORD_INCUBATION_EARLY_SEC = 120; // < 2:00 min flagged early

export const BRADFORD_DILUTION_FACTOR = 2;
export const BRADFORD_QC_TOLERANCE_PCT = 4.0;
export const BRADFORD_QC_MIN_R_SQUARED = 0.99;

export const BRADFORD_TRAINING_UNKNOWN_A = 0.55; // A595 = 0.440
export const BRADFORD_TRAINING_UNKNOWN_B = 1.8; // undiluted A595 = 1.133, 1:2 A595 = 0.720

export const BRADFORD_STANDARDS: ReadonlyArray<{
  id: BradfordTubeId;
  label: string;
  concMgMl: number;
  expectedA595: number;
}> = [
  { id: 'S0', label: 'S0', concMgMl: 0.0, expectedA595: 0.0 },
  { id: 'S1', label: 'S1', concMgMl: 0.2, expectedA595: 0.16 },
  { id: 'S2', label: 'S2', concMgMl: 0.4, expectedA595: 0.32 },
  { id: 'S3', label: 'S3', concMgMl: 0.6, expectedA595: 0.48 },
  { id: 'S4', label: 'S4', concMgMl: 0.8, expectedA595: 0.64 },
  { id: 'S5', label: 'S5', concMgMl: 1.0, expectedA595: 0.8 },
];

export type BradfordSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';

export type BradfordTubeId =
  | 'S0'
  | 'S1'
  | 'S2'
  | 'S3'
  | 'S4'
  | 'S5'
  | 'TRAP_NARROW'
  | 'TRAP_STAINED'
  | 'UNK_A'
  | 'UNK_B'
  | 'DIL_B'
  | 'WATER';

export type BradfordCuvetteKind = 'clean-1cm' | 'narrow-05cm' | 'stained-1cm' | 'water-ref';

export type BradfordBottleId =
  | 'S0'
  | 'S1'
  | 'S2'
  | 'S3'
  | 'S4'
  | 'S5'
  | 'UNK_A'
  | 'UNK_B'
  | 'PBS';

export type BradfordMistakeCode =
  | 'ZEROED_ON_WATER'
  | 'MISMATCHED_PATHLENGTH_05'
  | 'STAINED_REUSED_CUVETTE'
  | 'CARRYOVER_SKIPPED_TIP'
  | 'EARLY_READ_UNDER_INCUBATED'
  | 'WRONG_WAVELENGTH'
  | 'OPEN_LID_STRAY_LIGHT'
  | 'SKIPPED_DILUTION_OVER_RANGE'
  | 'MISSING_DILUTION_FACTOR'
  | 'MIXING_FOAM_BUBBLES';

export interface BradfordErrorLogItem extends LabMistakeEntry {
  id: string;
  code: BradfordMistakeCode;
  title: LocalizedText;
  impactA?: number;
  impactPct?: number;
  detailKey?: string;
}

export interface BradfordTubeState {
  id: BradfordTubeId;
  label: string;
  kind: BradfordCuvetteKind;
  pathlengthCm: number;
  /** Sample volume dispensed (µL): target 100 µL for standard/unknown, 50 µL B + 50 µL PBS for DIL_B */
  sampleUl: number;
  /** Buffer/dH2O volume dispensed (µL) for dilution tube */
  bufferUl: number;
  /** Actual protein concentration in sample before dye addition (mg/mL) */
  nominalConcMgMl: number;
  /** Effective concentration after any carryover contamination (mg/mL) */
  effectiveConcMgMl: number;
  /** True if contaminated by un-changed pipette tip carryover */
  hasCarryover: boolean;
  /** Coomassie G-250 volume dispensed (mL): target 1.50 mL */
  coomassieMl: number;
  /** True if user has gently inverted/mixed tube */
  mixed: boolean;
  /** Optional continuous drag-mixing progress (0 = unmixed, 1 = homogeneous) */
  mixProgress?: number;
  /** True if rapid violent shaking trapped protein foam/micro-bubbles at meniscus */
  hasFoamArtifact?: boolean;
  /** Added scattering absorbance bias from foam bubbles (+0.045..+0.085 A) */
  foamBiasA?: number;
  /** Incubation elapsed time in seconds (0..300+) */
  incubationSec: number;
  /** Recorded absorbance once read in spectrometer */
  recordedA: number | null;
  recordedAtLambdaNm: number | null;
  recordedAtIncubationSec: number | null;
  recordedWithLidOpen: boolean;
  recordedZeroRef: 'none' | 'water' | 'reagent-blank';
  isRead: boolean;
  /** True if this is a physical trap cuvette in Scene 2 */
  isTrap?: boolean;
  /** Source label when user transferred sample from a trap cuvette */
  sourceSlot?: BradfordTubeId;
}

export interface BradfordReadingResult {
  rawOpticalA: number;
  displayedA: number;
  transmittancePct: number;
  trueBoundA595: number;
  kineticsFactor: number;
  wavelengthFactor: number;
  isOverRange: boolean;
  artifacts: BradfordMistakeCode[];
}

export interface BradfordLabState {
  mode: LabMode;
  scene: BradfordSceneId;
  unknownATrueMgMl: number;
  unknownBTrueMgMl: number;
  /** Tubes map */
  tubes: Record<BradfordTubeId, BradfordTubeState>;
  /** Pipette state */
  hasTip: boolean;
  tipAttachedIndex: number; // number of sterile tips consumed (0..12)
  loadedBottle: BradfordBottleId | null;
  loadedVolumeUl: number; // 0, 50, or 100
  lastDispensedConcMgMl: number; // tracks carryover source
  tipDirtyWithConcMgMl: number; // > 0 if tip already touched liquid
  /** Incubation timer */
  timerRunning: boolean;
  scene1ElapsedSec: number; // 0..300 accelerated
  scene3DilBElapsedSec: number; // 0..300 accelerated
  /** Spectrometer state */
  wavelengthNm: number;
  lidOpen: boolean;
  chamberTubeId: BradfordTubeId | null;
  zeroMode: 'none' | 'water' | 'reagent-blank';
  zeroBaselineA: number; // subtracted from raw optical reading
  zeroedAtLambdaNm: number | null;
  /** Quantitative error log (populated silently in Exam mode, optionally warned in Training) */
  errorsLog: BradfordErrorLogItem[];
  /** Scene 4 student analytical entries */
  slopeInput: string;
  rSquaredInput: string;
  unknownAInput: string;
  unknownBInput: string;
  submitted: boolean;
  /** Visual counter for total reads & tip changes */
  tipsChangedCount: number;
}

export interface BradfordEvaluationResult {
  regression: LinearRegressionResult;
  slopeErrorPct: number;
  concAErrorPct: number;
  concBErrorPct: number;
  usedDilutedB: boolean;
  expectedSlope: number;
  expectedConcA: number;
  expectedConcB: number;
  expectedDilutedB: number;
  expectedUndilutedBA: number;
  expectedDilutedBA: number;
  studentSlope: number | null;
  studentRSquared: number | null;
  studentConcA: number | null;
  studentConcB: number | null;
  passed: boolean;
  score: number;
  findings: BradfordErrorLogItem[];
}

export interface BradfordAtlasSlot {
  id: 'color-gradient' | 'calibration-curve' | 'cuvette-stain';
  filename: string;
  src: string;
  title: LocalizedText;
  shortDesc: LocalizedText;
  detail: LocalizedText;
  creditLabel: string;
}

export const BRADFORD_ATLAS_SLOTS: readonly BradfordAtlasSlot[] = [
  {
    id: 'color-gradient',
    filename: 'bradford-color-gradient.webp',
    src: '/images/atlas/bradford-color-gradient.webp',
    title: {
      ar: 'تدرّج لون Coomassie G-250 الحقيقي',
      en: 'Real Coomassie G-250 Color Gradient',
    },
    shortDesc: {
      ar: 'من البني المحمر (0.00) إلى الأخضر البرونزي ثم الأزرق الزاهي (1.00 mg/mL).',
      en: 'Reddish-brown (0.00) through bronze-green to brilliant blue (1.00 mg/mL).',
    },
    detail: {
      ar: 'في الوسط الحمضي (H₃PO₄) يوجد صبغ Coomassie G-250 بشكل كاتيوني بني محمر ذي قمة امتصاص عند 465 nm. عند ارتباطه بالبقايا الأساسية في البروتين (Arg وLys وHis) يستقر الشكل الأنيوني الأزرق فتنزاح القمة إلى 595 nm (تحول إيزوبستي ثنائي القمة).',
      en: 'In acidic H₃PO₄, Coomassie G-250 exists in its cationic reddish-brown form peaking at 465 nm. Binding to basic protein residues (Arg, Lys, His) stabilizes the anionic blue complex, shifting the absorption peak to 595 nm.',
    },
    creditLabel: 'Wikimedia Commons / Laboratory Reference',
  },
  {
    id: 'calibration-curve',
    filename: 'bradford-calibration-curve.webp',
    src: '/images/atlas/bradford-calibration-curve.webp',
    title: {
      ar: 'المنحنى الخطي وتسطّح استنزاف الصبغ',
      en: 'Linear Range vs. Dye-Depletion Plateau',
    },
    shortDesc: {
      ar: 'ينحني المنحنى للأسفل فوق 1.00 mg/mL بسبب نفاد الصبغ الحر — خفّف 1:2.',
      en: 'Curves downward above 1.00 mg/mL from free-dye depletion — dilute 1:2.',
    },
    detail: {
      ar: 'على عكس الضوء الشارد في أجهزة UV-Vis التقليدية، ينحني منحنى برادفورد أيضاً بسبب استنزاف جزيئات Coomassie الحرة عند التركيز العالي للبروتين. قراءة Unknown B (1.80 mg/mL) دون تخفيف تعطي A₅₉₅ ≈ 1.133 أي خطأ يقارب −21.3%؛ التخفيف 1:2 يعيده إلى 0.720 الخطية.',
      en: 'Beyond stray light, Bradford bends downward because free Coomassie dye becomes depleted at high protein loads. Reading undiluted 1.80 mg/mL yields A₅₉₅ ≈ 1.133 (~−21.3% error); a 1:2 dilution restores linearity at 0.720.',
    },
    creditLabel: 'Wikimedia Commons / Biochemistry Reference',
  },
  {
    id: 'cuvette-stain',
    filename: 'bradford-cuvette-stain-vs-clean.webp',
    src: '/images/atlas/bradford-cuvette-stain-vs-clean.webp',
    title: {
      ar: 'خلايا PMMA/PS أحادية الاستخدام مقابل الزجاج المصبوغ',
      en: 'Disposable PMMA/PS vs. Dye-Stained Cuvettes',
    },
    shortDesc: {
      ar: 'الصبغ يلوّث الكوارتز والزجاج (+0.110 A)؛ وتجنّب خلية 0.50 cm غير المطابقة.',
      en: 'Dye stains glass/quartz (+0.110 A); avoid mismatched 0.50 cm cuvettes.',
    },
    detail: {
      ar: 'يلتصق Coomassie G-250 بجدران الكوارتز والزجاج مما يترك طبقة زرقاء دائمة تضيف خطأً قاعدياً (+0.110 A)، لذا تُفضّل الخلايا البلاستيكية المطابقة (PMMA/PS) أحادية الاستخدام عند 595 nm. كذلك انتبه لتداخل المنظفات مثل SDS وTriton (عند وجودها انتقل إلى فحص BCA أو Lowry)، واختلاف استجابة BSA مقابل IgG.',
      en: 'Coomassie G-250 coats glass and quartz walls, leaving blue residue (+0.110 A), so matched disposable PMMA/PS cuvettes are preferred at 595 nm. Watch for detergent interference (SDS/Triton — switch to BCA or Lowry) and protein-specific bias between BSA and IgG standards.',
    },
    creditLabel: 'Wikimedia Commons / Analytical Bench Reference',
  },
];

export type AtlasLoadStatus = 'loading' | 'loaded' | 'missing';

export function shouldShowBradfordAtlasAttribution(status: AtlasLoadStatus): boolean {
  return status === 'loaded';
}

/* -------------------------------------------------------------------------- */
/* Core Bradford Physics Functions                                            */
/* -------------------------------------------------------------------------- */

/**
 * True Bradford absorbance at 595 nm for b = 1.00 cm after reagent-blank subtraction.
 * Strictly linear for 0 <= C <= 1.00 mg/mL (slope = 0.800).
 * Smooth continuous hyperbolic dye-depletion curve for C > 1.00 mg/mL.
 */
export function computeBradfordTrueAbsorbance595(concMgMl: number): number {
  const c = Math.max(0, concMgMl);
  if (c <= BRADFORD_LINEAR_MAX_MG_ML) {
    return BRADFORD_SLOPE_TRUE * c;
  }
  const excess = c - BRADFORD_LINEAR_MAX_MG_ML;
  return (
    BRADFORD_LINEAR_MAX_A +
    (BRADFORD_SLOPE_TRUE * excess) / (1 + BRADFORD_DEPLETION_COEFF * excess)
  );
}

/**
 * Incubation time kinetics multiplier f(t):
 * 0.65 at t = 0 s, rises linearly to 1.00 at t >= 300 s (5:00 min).
 */
export function computeIncubationKinetics(elapsedSec: number): number {
  const t = Math.max(0, elapsedSec);
  return 0.65 + 0.35 * Math.min(1, t / BRADFORD_INCUBATION_FULL_SEC);
}

/**
 * Bound anionic Coomassie G-250 absorption envelope centered at 595 nm.
 * Normalized to 1.00 at 595 nm.
 */
export function computeBoundDyeBandFactor(wavelengthNm: number): number {
  const sigma = 46;
  const d = wavelengthNm - BRADFORD_LAMBDA_PEAK_NM;
  return Math.exp(-(d * d) / (2 * sigma * sigma));
}

/**
 * Unbound cationic Coomassie G-250 absorption envelope centered at 465 nm.
 * Normalized to 1.00 at 465 nm. Drops as protein binds the dye.
 */
export function computeUnboundDyeBandFactor(wavelengthNm: number): number {
  const sigma = 48;
  const d = wavelengthNm - BRADFORD_LAMBDA_UNBOUND_NM;
  return Math.exp(-(d * d) / (2 * sigma * sigma));
}

/**
 * Computes raw optical absorbance vs. pure dH2O at any wavelength (400–700 nm),
 * capturing the authentic dual-peak isosbestic shift (465 nm shrinks, 595 nm grows).
 */
export function computeBradfordRawVsWater(
  concMgMl: number,
  wavelengthNm: number,
  elapsedSec: number = BRADFORD_INCUBATION_FULL_SEC
): number {
  const c = Math.max(0, concMgMl);
  const fT = computeIncubationKinetics(elapsedSec);
  const boundA595 = computeBradfordTrueAbsorbance595(c) * fT;
  const boundFrac = Math.min(0.82, (boundA595 / 1.4) * 0.82);

  // Unbound dye absorbs strongly at 465 nm (~0.92 A) and moderately at 595 nm (~0.45 A)
  const unboundBaseline =
    0.85 * computeUnboundDyeBandFactor(wavelengthNm) +
    BRADFORD_RAW_REAGENT_BLANK_A * computeBoundDyeBandFactor(wavelengthNm);

  // As protein binds, unbound 465 nm shrinks slightly while 595 nm grows strongly
  const unboundAtLambda = unboundBaseline * (1 - 0.58 * boundFrac * computeUnboundDyeBandFactor(wavelengthNm));
  const boundContribution = boundA595 * computeBoundDyeBandFactor(wavelengthNm);

  // Add subtle cross-term so wavelength = 595 nm yields exactly 0.450 + boundA595 (raw vs. water)
  if (Math.abs(wavelengthNm - BRADFORD_LAMBDA_PEAK_NM) < 0.01) {
    return BRADFORD_RAW_REAGENT_BLANK_A + boundA595;
  }
  return Math.max(0.02, unboundAtLambda + boundContribution);
}

/**
 * Computes the complete chamber reading including all real physical artifacts.
 */
export function computeBradfordChamberReading(
  tube: BradfordTubeState | null,
  wavelengthNm: number,
  lidOpen: boolean,
  zeroMode: 'none' | 'water' | 'reagent-blank',
  zeroBaselineA: number
): BradfordReadingResult {
  if (!tube) {
    return {
      rawOpticalA: 0,
      displayedA: 0,
      transmittancePct: 100,
      trueBoundA595: 0,
      kineticsFactor: 1,
      wavelengthFactor: computeBoundDyeBandFactor(wavelengthNm),
      isOverRange: false,
      artifacts: [],
    };
  }

  const artifacts: BradfordMistakeCode[] = [];
  const fT = computeIncubationKinetics(tube.incubationSec);
  const wFactor = computeBoundDyeBandFactor(wavelengthNm);

  // Pure water reference cuvette
  if (tube.kind === 'water-ref') {
    const displayed = Math.max(-0.5, 0 - zeroBaselineA + (lidOpen ? BRADFORD_OPEN_LID_ARTIFACT_A : 0));
    return {
      rawOpticalA: 0,
      displayedA: Number(displayed.toFixed(3)),
      transmittancePct: Number((100 * Math.pow(10, -Math.max(0, displayed))).toFixed(1)),
      trueBoundA595: 0,
      kineticsFactor: 1,
      wavelengthFactor: wFactor,
      isOverRange: false,
      artifacts: lidOpen ? ['OPEN_LID_STRAY_LIGHT'] : [],
    };
  }

  const hasDye = tube.coomassieMl >= 1.2;
  if (!hasDye) {
    // Virtually colorless protein/buffer without Coomassie dye at 595 nm
    const displayed = Number(Math.max(-0.5, 0.008 - zeroBaselineA + (lidOpen ? BRADFORD_OPEN_LID_ARTIFACT_A : 0)).toFixed(3));
    return {
      rawOpticalA: 0.008,
      displayedA: displayed,
      transmittancePct: Number((100 * Math.pow(10, -Math.max(0, displayed))).toFixed(1)),
      trueBoundA595: 0,
      kineticsFactor: fT,
      wavelengthFactor: wFactor,
      isOverRange: false,
      artifacts: lidOpen ? ['OPEN_LID_STRAY_LIGHT'] : [],
    };
  }

  // Pathlength factor (0.50 cm halves absorbance vs 1.00 cm!)
  const pathFactor = tube.pathlengthCm / BRADFORD_PATHLENGTH_CM;
  const effectiveElapsed = tube.mixed ? tube.incubationSec : Math.min(tube.incubationSec, 45);
  const effectiveFT = computeIncubationKinetics(effectiveElapsed);
  const trueBoundA595 = computeBradfordTrueAbsorbance595(tube.effectiveConcMgMl) * effectiveFT;

  let rawVsWater = computeBradfordRawVsWater(tube.effectiveConcMgMl, wavelengthNm, effectiveElapsed);

  // Scale optical absorbance by cuvette pathlength (Beer-Lambert b factor)
  rawVsWater = rawVsWater * pathFactor;

  if (Math.abs(tube.pathlengthCm - BRADFORD_SEMIMICRO_PATHLENGTH_CM) < 0.05) {
    artifacts.push('MISMATCHED_PATHLENGTH_05');
  }
  if (tube.kind === 'stained-1cm') {
    rawVsWater += BRADFORD_STAINED_CUVETTE_BIAS_A;
    artifacts.push('STAINED_REUSED_CUVETTE');
  }
  if (tube.hasFoamArtifact) {
    const foamBias =
      typeof tube.foamBiasA === 'number' && tube.foamBiasA > 0
        ? tube.foamBiasA
        : 0.062;
    rawVsWater += foamBias;
    artifacts.push('MIXING_FOAM_BUBBLES');
  }
  if (tube.hasCarryover) {
    artifacts.push('CARRYOVER_SKIPPED_TIP');
  }
  if (effectiveElapsed < BRADFORD_INCUBATION_EARLY_SEC && tube.effectiveConcMgMl > 0) {
    artifacts.push('EARLY_READ_UNDER_INCUBATED');
  }
  if (Math.abs(wavelengthNm - BRADFORD_LAMBDA_PEAK_NM) > BRADFORD_LAMBDA_TOLERANCE_NM) {
    artifacts.push('WRONG_WAVELENGTH');
  }
  if (zeroMode === 'water' || zeroMode === 'none') {
    artifacts.push('ZEROED_ON_WATER');
  }
  if (lidOpen) {
    rawVsWater += BRADFORD_OPEN_LID_ARTIFACT_A;
    artifacts.push('OPEN_LID_STRAY_LIGHT');
  }

  // Zero subtraction: proper S0 reagent blank at 595 nm subtracts 0.450 -> 0.000
  const subtracted = zeroMode === 'reagent-blank' ? zeroBaselineA : 0;
  const displayed = Number(Math.max(-0.5, rawVsWater - subtracted).toFixed(3));
  const transmittancePct = Number(
    Math.min(100, Math.max(0.1, 100 * Math.pow(10, -Math.max(0, displayed)))).toFixed(1)
  );
  const isOverRange = displayed > BRADFORD_LINEAR_MAX_A + 0.04;

  if (isOverRange && tube.id === 'UNK_B') {
    artifacts.push('SKIPPED_DILUTION_OVER_RANGE');
  }

  return {
    rawOpticalA: Number(rawVsWater.toFixed(3)),
    displayedA: displayed,
    transmittancePct,
    trueBoundA595: Number(trueBoundA595.toFixed(3)),
    kineticsFactor: Number(effectiveFT.toFixed(3)),
    wavelengthFactor: Number(wFactor.toFixed(3)),
    isOverRange,
    artifacts,
  };
}

/**
 * Computes Coomassie G-250 authentic color interpolation for a cuvette:
 * 0.00 -> reddish-brown (#9A3412 / #B45309)
 * 0.20 -> bronze-green (#4D7C0F)
 * 0.40 -> slate blue-green (#0F766E)
 * 0.60 -> medium sapphire blue (#0369A1)
 * 0.80 -> bright royal blue (#1D4ED8)
 * 1.00-1.80 -> deep cobalt blue (#1E3A8A)
 */
const COLOR_STOPS: ReadonlyArray<{ c: number; rgb: [number, number, number] }> = [
  { c: 0.0, rgb: [154, 52, 18] }, // #9A3412 reddish-brown
  { c: 0.2, rgb: [77, 124, 15] }, // #4D7C0F murky bronze-green
  { c: 0.4, rgb: [15, 118, 110] }, // #0F766E slate blue-green
  { c: 0.6, rgb: [3, 105, 161] }, // #0369A1 medium sapphire blue
  { c: 0.8, rgb: [29, 78, 216] }, // #1D4ED8 bright royal blue
  { c: 1.0, rgb: [30, 58, 138] }, // #1E3A8A deep cobalt blue
  { c: 1.8, rgb: [23, 37, 110] }, // saturated deep indigo-cobalt
];

function lerpRgbHex(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(a[0] + (b[0] - a[0]) * t);
  const g = clamp(a[1] + (b[1] - a[1]) * t);
  const bl = clamp(a[2] + (b[2] - a[2]) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function computeBradfordLiquidStyle(
  concMgMl: number,
  coomassieMl: number,
  sampleUl: number,
  elapsedSec: number = BRADFORD_INCUBATION_FULL_SEC,
  mixed: boolean = true
): { fill: string; topSurface: string; opacity: number; isClear: boolean } {
  const totalVolRatio = Math.min(1, (sampleUl / 100) * 0.14 + (coomassieMl / 1.5) * 0.86);
  if (totalVolRatio <= 0.01) {
    return { fill: 'transparent', topSurface: 'transparent', opacity: 0, isClear: true };
  }
  if (coomassieMl < 0.25) {
    // Clear colorless BSA / PBS sample before dye addition
    return {
      fill: '#E0F2FE',
      topSurface: '#BAE6FD',
      opacity: 0.55,
      isClear: true,
    };
  }
  // Under-developed color when unmixed or early incubation
  const fT = mixed ? computeIncubationKinetics(elapsedSec) : 0.65;
  const visualC = Math.max(0, concMgMl * ((fT - 0.55) / 0.45));
  const clampedC = Math.min(1.8, Math.max(0, visualC));

  let lower = COLOR_STOPS[0];
  let upper = COLOR_STOPS[COLOR_STOPS.length - 1];
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    if (clampedC >= COLOR_STOPS[i].c && clampedC <= COLOR_STOPS[i + 1].c) {
      lower = COLOR_STOPS[i];
      upper = COLOR_STOPS[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, upper.c - lower.c);
  const t = Math.max(0, Math.min(1, (clampedC - lower.c) / span));
  const fill = lerpRgbHex(lower.rgb, upper.rgb, t);
  // Lighter top meniscus highlight
  const topSurface = lerpRgbHex(
    [
      Math.min(255, lower.rgb[0] + 38),
      Math.min(255, lower.rgb[1] + 38),
      Math.min(255, lower.rgb[2] + 38),
    ],
    [
      Math.min(255, upper.rgb[0] + 38),
      Math.min(255, upper.rgb[1] + 38),
      Math.min(255, upper.rgb[2] + 38),
    ],
    t
  );
  return { fill, topSurface, opacity: 0.9, isClear: false };
}

export function formatBradfordClock(seconds: number): string {
  const s = Math.max(0, Math.min(300, Math.round(seconds)));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

/* -------------------------------------------------------------------------- */
/* State Initialization                                                       */
/* -------------------------------------------------------------------------- */

function makeTube(
  id: BradfordTubeId,
  label: string,
  kind: BradfordCuvetteKind,
  nominalConcMgMl: number,
  extra?: Partial<BradfordTubeState>
): BradfordTubeState {
  const pathlengthCm =
    kind === 'narrow-05cm' ? BRADFORD_SEMIMICRO_PATHLENGTH_CM : BRADFORD_PATHLENGTH_CM;
  return {
    id,
    label,
    kind,
    pathlengthCm,
    sampleUl: 0,
    bufferUl: 0,
    nominalConcMgMl,
    effectiveConcMgMl: nominalConcMgMl,
    hasCarryover: false,
    coomassieMl: 0,
    mixed: false,
    incubationSec: 0,
    recordedA: null,
    recordedAtLambdaNm: null,
    recordedAtIncubationSec: null,
    recordedWithLidOpen: false,
    recordedZeroRef: 'none',
    isRead: false,
    ...extra,
  };
}

export function createInitialBradfordState(
  mode: LabMode = 'training',
  options?: { rng?: () => number }
): BradfordLabState {
  const rng = options?.rng ?? Math.random;
  const unkA =
    mode === 'training'
      ? BRADFORD_TRAINING_UNKNOWN_A
      : Number((0.3 + rng() * 0.55).toFixed(2));
  const unkB =
    mode === 'training'
      ? BRADFORD_TRAINING_UNKNOWN_B
      : Number((1.4 + rng() * 0.5).toFixed(2));

  const tubes: Record<BradfordTubeId, BradfordTubeState> = {
    S0: makeTube('S0', 'S0', 'clean-1cm', 0.0),
    S1: makeTube('S1', 'S1', 'clean-1cm', 0.2),
    S2: makeTube('S2', 'S2', 'clean-1cm', 0.4),
    S3: makeTube('S3', 'S3', 'clean-1cm', 0.6),
    S4: makeTube('S4', 'S4', 'clean-1cm', 0.8),
    S5: makeTube('S5', 'S5', 'clean-1cm', 1.0),
    TRAP_NARROW: makeTube('TRAP_NARROW', '0.5 cm', 'narrow-05cm', 0.6, {
      sampleUl: 100,
      coomassieMl: 1.5,
      mixed: true,
      incubationSec: 300,
      isTrap: true,
    }),
    TRAP_STAINED: makeTube('TRAP_STAINED', 'Stained', 'stained-1cm', 0.6, {
      sampleUl: 100,
      coomassieMl: 1.5,
      mixed: true,
      incubationSec: 300,
      isTrap: true,
    }),
    UNK_A: makeTube('UNK_A', 'Unk A', 'clean-1cm', unkA),
    UNK_B: makeTube('UNK_B', 'Unk B', 'clean-1cm', unkB),
    DIL_B: makeTube('DIL_B', 'B (1:2)', 'clean-1cm', unkB / 2),
    WATER: makeTube('WATER', 'dH₂O', 'water-ref', 0, {
      sampleUl: 100,
      coomassieMl: 0,
      mixed: true,
      incubationSec: 300,
    }),
  };

  return {
    mode,
    scene: 'scene1',
    unknownATrueMgMl: unkA,
    unknownBTrueMgMl: unkB,
    tubes,
    hasTip: false,
    tipAttachedIndex: 0,
    loadedBottle: null,
    loadedVolumeUl: 0,
    lastDispensedConcMgMl: 0,
    tipDirtyWithConcMgMl: 0,
    timerRunning: false,
    scene1ElapsedSec: 0,
    scene3DilBElapsedSec: 0,
    wavelengthNm: mode === 'training' ? 540 : 480,
    lidOpen: true,
    chamberTubeId: null,
    zeroMode: 'none',
    zeroBaselineA: 0,
    zeroedAtLambdaNm: null,
    errorsLog: [],
    slopeInput: '',
    rSquaredInput: '',
    unknownAInput: '',
    unknownBInput: '',
    submitted: false,
    tipsChangedCount: 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Error Log Dictionary (Bilingual, zero leaked variable names)               */
/* -------------------------------------------------------------------------- */

export function buildBradfordErrorItem(
  code: BradfordMistakeCode,
  extra?: { impactA?: number; impactPct?: number; detailKey?: string; idSuffix?: string }
): BradfordErrorLogItem {
  const id = `${code}${extra?.idSuffix ? `-${extra.idSuffix}` : ''}`;
  switch (code) {
    case 'ZEROED_ON_WATER':
      return {
        id,
        code,
        severity: 'critical',
        impactA: extra?.impactA ?? BRADFORD_RAW_REAGENT_BLANK_A,
        title: {
          ar: 'التصفير على الماء المقطر بدلاً من S0 (فراغ الكاشف)',
          en: 'Zeroed on dH₂O instead of S0 Reagent Blank',
        },
        whatWentWrong: {
          ar: 'تم تصفير المطياف على ماء مقطر أو بدون فراغ الكاشف (S0).',
          en: 'Spectrometer was zeroed on pure water or without reagent blank (S0).',
        },
        whyThisHappened: {
          ar: 'صبغ Coomassie G-250 البني المحمر يمتص نحو +0.450 A عند 595 nm بذاته، مما يرفع كل القراءات.',
          en: 'Unbound Coomassie G-250 itself absorbs ~+0.450 A at 595 nm, shifting the entire calibration curve upward.',
        },
        whatIsCorrect: {
          ar: 'صفّر الجهاز دائماً على S0 (PBS + Coomassie G-250 بدون بروتين) لتصبح القراءة 0.000.',
          en: 'Always zero on S0 (buffer + Coomassie G-250 with zero protein) so baseline reads 0.000.',
        },
      };
    case 'MISMATCHED_PATHLENGTH_05':
      return {
        id,
        code,
        severity: 'critical',
        impactPct: extra?.impactPct ?? -50.0,
        title: {
          ar: 'استخدام خلية غير مطابقة بطول مسار 0.50 cm',
          en: 'Used mismatched 0.50 cm semi-micro cuvette',
        },
        whatWentWrong: {
          ar: 'وُضعت عيّنة داخل خلية ضيقة بطول مسار ضوئي 0.50 cm بدلاً من 1.00 cm.',
          en: 'Measured sample in a narrow 0.50 cm pathlength cuvette instead of 1.00 cm.',
        },
        whyThisHappened: {
          ar: 'وفق قانون بير–لامبرت (A = ε·b·C)، خفض المسار الضوئي b إلى النصف يُسقط الامتصاص بنسبة −50%.',
          en: 'By Beer-Lambert (A = ε·b·C), halving pathlength b cuts measured absorbance by −50%.',
        },
        whatIsCorrect: {
          ar: 'استخدم خلايا بلاستيكية نظيفة ومطابقة (PMMA/PS) بطول مسار 1.00 cm لجميع القياسيات والعينات.',
          en: 'Use matched clean 1.00 cm disposable PMMA/PS cuvettes for all standards and samples.',
        },
      };
    case 'STAINED_REUSED_CUVETTE':
      return {
        id,
        code,
        severity: 'major',
        impactA: extra?.impactA ?? BRADFORD_STAINED_CUVETTE_BIAS_A,
        title: {
          ar: 'استخدام خلية مصبوغة أو مخدوشة (+0.110 A)',
          en: 'Used dye-stained / scratched reused cuvette',
        },
        whatWentWrong: {
          ar: 'تمت قراءة عيّنة داخل خلية عليها طبقة زرقاء من بقايا صبغ Coomassie.',
          en: 'Sample was read in a cuvette coated with residual blue Coomassie dye.',
        },
        whyThisHappened: {
          ar: 'بقايا الصبغ الأزرق تلتصق بالزجاج والكوارتز وتمتص ضوء 595 nm فتضيف انحيازاً ثابتاً (+0.110 A).',
          en: 'Residual blue dye absorbs 595 nm light and scatters beam intensity (+0.110 A constant offset).',
        },
        whatIsCorrect: {
          ar: 'استخدم خلايا PMMA/PS نظيفة أحادية الاستخدام مع صبغ Coomassie G-250.',
          en: 'Use clean disposable PMMA/PS cuvettes with Coomassie G-250 assays.',
        },
      };
    case 'CARRYOVER_SKIPPED_TIP':
      return {
        id,
        code,
        severity: 'major',
        impactPct: extra?.impactPct ?? 4.0,
        title: {
          ar: 'عدم تغيير رأس الماصة (تلوث عابر)',
          en: 'Skipped pipette tip change (carryover)',
        },
        whatWentWrong: {
          ar: 'تم نقل عيّنة أخرى دون التخلص من الرأس المستخدم وتبديله برأس معقم.',
          en: 'Transferred a different standard or sample without ejecting and replacing the tip.',
        },
        whyThisHappened: {
          ar: 'بقايا المحلول الأعلى تركيزاً (~4%) تلوّث الأنبوب التالي مما يرفع الامتصاص ويخفض قيمة R².',
          en: 'Residual higher-concentration protein (~4%) contaminates the next tube, lowering R² and shifting intercept.',
        },
        whatIsCorrect: {
          ar: 'تخلّص من الرأس في حاوية النفايات وأرفق رأساً معقماً جديداً بين كل محلول وآخر.',
          en: 'Eject used tip into the waste bin and attach a fresh sterile tip for every reagent/sample.',
        },
      };
    case 'EARLY_READ_UNDER_INCUBATED':
      return {
        id,
        code,
        severity: 'major',
        impactPct: extra?.impactPct ?? -24.0,
        title: {
          ar: 'قراءة العيّنة قبل إتمام حضانة 5 دقائق',
          en: 'Read before completing 5-minute incubation',
        },
        whatWentWrong: {
          ar: 'أُجريت القراءة وزمن التفاعل أقل من دقيقتين (قبل اكتمال تكوّن المعقد الأزرق).',
          en: 'Absorbance was read under 2 minutes before dye-protein complex fully stabilized.',
        },
        whyThisHappened: {
          ar: 'ارتباط Coomassie يحتاج 5:00 د عند درجة حرارة الغرفة ليصل للذروة المستقرة (f(t) = 1.00).',
          en: 'Coomassie binding takes 5:00 min at room temperature to reach full stable color.',
        },
        whatIsCorrect: {
          ar: 'انتظر اكتمال مؤقت الحضانة 5:00 د بعد المزج اللطيف قبل إدخال الخلية.',
          en: 'Wait for the full 5:00 min incubation after gentle mixing before reading at 595 nm.',
        },
      };
    case 'WRONG_WAVELENGTH':
      return {
        id,
        code,
        severity: 'critical',
        impactPct: extra?.impactPct,
        title: {
          ar: 'ضبط طول موجي بعيد عن ذروة 595 nm',
          en: 'Selected wavelength far from 595 nm peak',
        },
        whatWentWrong: {
          ar: 'تمت قراءة الامتصاص عند طول موجي خارج مجال 595 ± 10 nm.',
          en: 'Readings were collected outside the 595 ± 10 nm bound-dye peak window.',
        },
        whyThisHappened: {
          ar: 'الحساسية تنخفض بشدة بعيداً عن 595 nm، وبالقرب من 465 nm يتناقص الامتصاص عكسياً مع البروتين!',
          en: 'Sensitivity drops sharply off-peak; near 465 nm absorbance even falls as protein binds.',
        },
        whatIsCorrect: {
          ar: 'اضبط قرص المطياف على 595 nm لتحقيق أعلى حساسية للشكل الأنيوني الأزرق.',
          en: 'Set spectrometer wavelength dial to 595 nm for peak anionic blue-complex sensitivity.',
        },
      };
    case 'OPEN_LID_STRAY_LIGHT':
      return {
        id,
        code,
        severity: 'minor',
        impactA: extra?.impactA ?? BRADFORD_OPEN_LID_ARTIFACT_A,
        title: {
          ar: 'قراءة العيّنة وغطاء الحجرة مفتوح',
          en: 'Measured sample with compartment lid open',
        },
        whatWentWrong: {
          ar: 'بقي غطاء حجرة الخلية مفتوحاً أثناء تسجيل الامتصاص.',
          en: 'Compartment lid stayed open during absorbance recording.',
        },
        whyThisHappened: {
          ar: 'الضوء المحيط يتسرب إلى الكاشف الضوئي فيُحدث تذبذباً (-0.120 A) ويُفقد القياس دقته.',
          en: 'Ambient room light leaks onto the photodiode, inducing a −0.120 A artifact.',
        },
        whatIsCorrect: {
          ar: 'أغلق غطاء المطياف تماماً قبل الضغط على ZERO أو تسجيل القراءة.',
          en: 'Always close the compartment lid firmly before zeroing or recording absorbance.',
        },
      };
    case 'SKIPPED_DILUTION_OVER_RANGE':
      return {
        id,
        code,
        severity: 'critical',
        impactPct: extra?.impactPct ?? -21.3,
        title: {
          ar: 'عدم تخفيف المجهول B المتجاوز للمجال الخطي',
          en: 'Did not dilute over-range Unknown B (1:2)',
        },
        whatWentWrong: {
          ar: 'اعتُمدت قراءة المجهول B غير المخفف (A₅₉₅ > 0.80) لحساب التركيز مباشرة.',
          en: 'Reported Unknown B concentration directly from its undiluted A₅₉₅ > 0.80 reading.',
        },
        whyThisHappened: {
          ar: 'فوق 1.00 mg/mL ينفد الصبغ الحر وينحني المنحنى للأسفل مما يُخفض القيمة المحسوبة (~−21.3%).',
          en: 'Above 1.00 mg/mL, dye depletion bends the curve downward, underestimating concentration.',
        },
        whatIsCorrect: {
          ar: 'خفف المجهول B بنسبة 1:2 (50 µL عيّنة + 50 µL PBS + 1.50 mL كاشف) ثم اضرب في DF = 2.',
          en: 'Dilute Unknown B 1:2 (50 µL sample + 50 µL PBS + 1.50 mL reagent), then multiply by DF = 2.',
        },
      };
    case 'MISSING_DILUTION_FACTOR':
      return {
        id,
        code,
        severity: 'critical',
        impactPct: extra?.impactPct ?? -50.0,
        title: {
          ar: 'نسيان الضرب بمعامل التخفيف DF = 2 للمجهول B',
          en: 'Forgot to multiply Unknown B by DF = 2',
        },
        whatWentWrong: {
          ar: 'أُدخل تركيز المحلول المخفف (1:2) مباشرة دون إرجاعه إلى التركيز الأصلي.',
          en: 'Entered the diluted (1:2) concentration instead of multiplying by DF = 2.',
        },
        whyThisHappened: {
          ar: 'التخفيف يقلل التركيز إلى النصف، لذا نسيان معامل التخفيف يُنتج خطأً مقداره −50%.',
          en: 'A 1:2 dilution halves concentration, so omitting DF = 2 produces a −50% error.',
        },
        whatIsCorrect: {
          ar: 'احسب تركيز المجهول B الأصلي بالعلاقة: C = ((A − b) / m) × 2.',
          en: 'Recover undiluted [Unknown B] via C = ((A − b) / m) × 2.',
        },
      };
    case 'MIXING_FOAM_BUBBLES':
      return {
        id,
        code,
        severity: 'major',
        impactA: extra?.impactA ?? 0.062,
        title: {
          ar: 'رجّ عنيف سبب فقاعات رغوية (+0.045 إلى +0.085 A)',
          en: 'Vigorous shaking trapped protein foam bubbles',
        },
        whatWentWrong: {
          ar: 'تم مزج الخلية بسرعة مفرطة فظهرت فقاعات دقيقة ورغوة بروتينية عند السطح الهلالي.',
          en: 'Cuvette was shaken too rapidly, trapping micro-bubbles and protein foam near the meniscus.',
        },
        whyThisHappened: {
          ar: 'البروتينات تخفض التوتر السطحي فتحتبس الفقاعات التي تشتّت ضوء 595 nm وترفع الامتصاص الظاهري (+0.045 إلى +0.085 A).',
          en: 'Proteins stabilize bubbles that scatter the 595 nm beam, adding a false positive absorbance artifact (+0.045 to +0.085 A).',
        },
        whatIsCorrect: {
          ar: 'امزج بلطف وبحركة متزنة ذهاباً وإياباً لتفادي تكوّن الرغوة والفقاعات.',
          en: 'Mix gently back-and-forth with smooth strokes to prevent foam and micro-bubbles.',
        },
      };
  }
}

/* -------------------------------------------------------------------------- */
/* Evaluation & Scoring                                                       */
/* -------------------------------------------------------------------------- */

export function evaluateBradfordLab(state: BradfordLabState): BradfordEvaluationResult {
  const stdIds: BradfordTubeId[] = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'];
  const regPoints = stdIds
    .map((id) => {
      const t = state.tubes[id];
      if (!t.isRead || t.recordedA === null) return null;
      return { x: t.nominalConcMgMl, y: t.recordedA };
    })
    .filter((p): p is { x: number; y: number } => p !== null);

  // Include S0 = (0, 0) implicitly only if zeroed on reagent blank and user read ≥1 standard
  const pointsForFit =
    regPoints.length >= 2
      ? regPoints
      : stdIds.map((id) => ({
          x: state.tubes[id].nominalConcMgMl,
          y: state.tubes[id].recordedA ?? computeBradfordTrueAbsorbance595(state.tubes[id].nominalConcMgMl),
        }));

  const regression = computeLinearRegression(pointsForFit);

  const studentSlope = parseStrictNumber(state.slopeInput);
  const studentRSquared = parseStrictNumber(state.rSquaredInput);
  const studentConcA = parseStrictNumber(state.unknownAInput);
  const studentConcB = parseStrictNumber(state.unknownBInput);

  const expectedSlope = BRADFORD_SLOPE_TRUE;
  const expectedConcA = state.unknownATrueMgMl;
  const expectedConcB = state.unknownBTrueMgMl;
  const expectedDilutedB = expectedConcB / BRADFORD_DILUTION_FACTOR;
  const expectedUndilutedBA = Number(computeBradfordTrueAbsorbance595(expectedConcB).toFixed(3));
  const expectedDilutedBA = Number(computeBradfordTrueAbsorbance595(expectedDilutedB).toFixed(3));

  const slopeErrorPct =
    studentSlope !== null
      ? Number((((studentSlope - expectedSlope) / expectedSlope) * 100).toFixed(2))
      : 100;
  const concAErrorPct =
    studentConcA !== null
      ? Number((((studentConcA - expectedConcA) / expectedConcA) * 100).toFixed(2))
      : 100;
  const concBErrorPct =
    studentConcB !== null
      ? Number((((studentConcB - expectedConcB) / expectedConcB) * 100).toFixed(2))
      : 100;

  const usedDilutedB = state.tubes.DIL_B.isRead && state.tubes.DIL_B.recordedA !== null;

  // Deduplicate logged error items and add calculation-time diagnostics
  const findingsMap = new Map<BradfordMistakeCode, BradfordErrorLogItem>();
  for (const err of state.errorsLog) {
    if (!findingsMap.has(err.code)) {
      findingsMap.set(err.code, err);
    }
  }

  // Check if student omitted dilution on Unknown B
  if (!usedDilutedB && !findingsMap.has('SKIPPED_DILUTION_OVER_RANGE')) {
    const undilA = computeBradfordTrueAbsorbance595(expectedConcB);
    const naiveC = undilA / BRADFORD_SLOPE_TRUE;
    const naiveErr = Number((((naiveC - expectedConcB) / expectedConcB) * 100).toFixed(1));
    findingsMap.set(
      'SKIPPED_DILUTION_OVER_RANGE',
      buildBradfordErrorItem('SKIPPED_DILUTION_OVER_RANGE', { impactPct: naiveErr })
    );
  }

  // Detect classic forgotten DF = 2 (~ -50% error on Unknown B)
  if (
    usedDilutedB &&
    studentConcB !== null &&
    Math.abs(studentConcB - expectedDilutedB) / Math.max(0.01, expectedDilutedB) <= 0.12
  ) {
    findingsMap.set(
      'MISSING_DILUTION_FACTOR',
      buildBradfordErrorItem('MISSING_DILUTION_FACTOR', { impactPct: concBErrorPct })
    );
  }

  const findings = Array.from(findingsMap.values());

  // Compute score (100 total)
  let score = 100;
  if (!regression.valid || regression.rSquared < BRADFORD_QC_MIN_R_SQUARED) score -= 18;
  if (Math.abs(slopeErrorPct) > BRADFORD_QC_TOLERANCE_PCT) score -= 12;
  if (Math.abs(concAErrorPct) > BRADFORD_QC_TOLERANCE_PCT) score -= 18;
  if (Math.abs(concBErrorPct) > BRADFORD_QC_TOLERANCE_PCT) score -= 22;
  if (!usedDilutedB) score -= 15;
  for (const f of findings) {
    if (f.code === 'ZEROED_ON_WATER') score -= 10;
    else if (f.code === 'MISMATCHED_PATHLENGTH_05') score -= 10;
    else if (f.code === 'STAINED_REUSED_CUVETTE') score -= 6;
    else if (f.code === 'CARRYOVER_SKIPPED_TIP') score -= 6;
    else if (f.code === 'EARLY_READ_UNDER_INCUBATED') score -= 6;
    else if (f.code === 'WRONG_WAVELENGTH') score -= 8;
    else if (f.code === 'OPEN_LID_STRAY_LIGHT') score -= 4;
    else if (f.code === 'MIXING_FOAM_BUBBLES') score -= 5;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));

  const passed =
    regression.valid &&
    regression.rSquared >= BRADFORD_QC_MIN_R_SQUARED &&
    Math.abs(concAErrorPct) <= BRADFORD_QC_TOLERANCE_PCT &&
    Math.abs(concBErrorPct) <= BRADFORD_QC_TOLERANCE_PCT &&
    usedDilutedB &&
    !findingsMap.has('ZEROED_ON_WATER') &&
    !findingsMap.has('MISMATCHED_PATHLENGTH_05');

  return {
    regression,
    slopeErrorPct,
    concAErrorPct,
    concBErrorPct,
    usedDilutedB,
    expectedSlope,
    expectedConcA,
    expectedConcB,
    expectedDilutedB,
    expectedUndilutedBA,
    expectedDilutedBA,
    studentSlope,
    studentRSquared,
    studentConcA,
    studentConcB,
    passed,
    score,
    findings,
  };
}

/* -------------------------------------------------------------------------- */
/* Single-Source-of-Truth Cue Sequence (Strictly null in Exam Mode!)          */
/* -------------------------------------------------------------------------- */

export interface BradfordAnchorPoint {
  x: number;
  y: number;
}

export interface BradfordCueResult {
  stepId: string;
  kind: 'drag' | 'tap';
  from: BradfordAnchorPoint;
  to: BradfordAnchorPoint;
  labelAr: string;
  labelEn: string;
}

export interface BradfordScene1Anchors {
  tipBox: BradfordAnchorPoint;
  pipette: BradfordAnchorPoint;
  wasteBin: BradfordAnchorPoint;
  reagentBottle: BradfordAnchorPoint;
  timerPad: BradfordAnchorPoint;
  bottles: Record<'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5', BradfordAnchorPoint>;
  tubes: Record<'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5', BradfordAnchorPoint>;
}

export interface BradfordScene2Anchors {
  spectrometerChamber: BradfordAnchorPoint;
  spectrometerLid: BradfordAnchorPoint;
  spectrometerZero: BradfordAnchorPoint;
  spectrometerDial: BradfordAnchorPoint;
  tubes: Record<'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5', BradfordAnchorPoint>;
}

export interface BradfordScene3Anchors {
  tipBox: BradfordAnchorPoint;
  pipette: BradfordAnchorPoint;
  wasteBin: BradfordAnchorPoint;
  reagentBottle: BradfordAnchorPoint;
  timerPad: BradfordAnchorPoint;
  bottles: Record<'UNK_A' | 'UNK_B' | 'PBS', BradfordAnchorPoint>;
  tubes: Record<'UNK_A' | 'UNK_B' | 'DIL_B', BradfordAnchorPoint>;
  chamber: BradfordAnchorPoint;
  lid: BradfordAnchorPoint;
}

export function computeBradfordScene1Cue(
  state: BradfordLabState,
  anchors: BradfordScene1Anchors
): BradfordCueResult | null {
  if (state.mode === 'exam') return null;

  const stdIds: Array<'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5'> = [
    'S0',
    'S1',
    'S2',
    'S3',
    'S4',
    'S5',
  ];

  // 1. Pipette 100 µL of each standard S0..S5 (with tip attach / eject)
  for (const id of stdIds) {
    if (state.tubes[id].sampleUl < 95) {
      if (state.tipDirtyWithConcMgMl >= 0 && state.hasTip && state.loadedVolumeUl === 0 && state.lastDispensedConcMgMl !== 0 && state.tipDirtyWithConcMgMl > 0) {
        return {
          stepId: `s1-eject-before-${id}`,
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.wasteBin,
          labelAr: 'تخلّص من الرأس المستعمل في النفايات',
          labelEn: 'Eject used tip into waste bin',
        };
      }
      if (!state.hasTip) {
        return {
          stepId: `s1-tip-${id}`,
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.tipBox,
          labelAr: 'اسحب الماصة إلى علبة الرؤوس المعقمة',
          labelEn: 'Drag micropipette to sterile tip box',
        };
      }
      if (state.loadedBottle !== id) {
        return {
          stepId: `s1-asp-${id}`,
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.bottles[id],
          labelAr: `اسحب 100 µL من القياسي ${id}`,
          labelEn: `Aspirate 100 µL from standard ${id}`,
        };
      }
      return {
        stepId: `s1-disp-${id}`,
        kind: 'drag',
        from: anchors.bottles[id],
        to: anchors.tubes[id],
        labelAr: `أفرغ 100 µL في الخلية ${id}`,
        labelEn: `Dispense 100 µL into cuvette ${id}`,
      };
    }
  }

  // 2. Pour 1.50 mL Coomassie G-250 into all 6 cuvettes
  for (const id of stdIds) {
    if (state.tubes[id].coomassieMl < 1.4) {
      return {
        stepId: `s1-dye-${id}`,
        kind: 'drag',
        from: anchors.reagentBottle,
        to: anchors.tubes[id],
        labelAr: `اسكب 1.50 mL من Coomassie G-250 في ${id}`,
        labelEn: `Pour 1.50 mL Coomassie G-250 into ${id}`,
      };
    }
  }

  // 3. Mix cuvettes gently by dragging back-and-forth
  const unmixed = stdIds.find((id) => !state.tubes[id].mixed);
  if (unmixed) {
    return {
      stepId: `s1-mix-${unmixed}`,
      kind: 'drag',
      from: { x: anchors.tubes[unmixed].x - 16, y: anchors.tubes[unmixed].y },
      to: { x: anchors.tubes[unmixed].x + 16, y: anchors.tubes[unmixed].y },
      labelAr: `امسك واسحب ذهاباً وإياباً لمزج ${unmixed} بلطف`,
      labelEn: `Drag back-and-forth to gently mix ${unmixed}`,
    };
  }

  // 4. Start accelerated 5:00 min incubation timer
  if (state.scene1ElapsedSec < BRADFORD_INCUBATION_FULL_SEC && !state.timerRunning) {
    return {
      stepId: 's1-start-timer',
      kind: 'tap',
      from: anchors.timerPad,
      to: anchors.timerPad,
      labelAr: 'اضغط زر «بدء» على المؤقت لبدء التحضين (5 دقائق)',
      labelEn: 'Press START on the timer to begin 5:00 min incubation',
    };
  }

  return null;
}

export function computeBradfordScene2Cue(
  state: BradfordLabState,
  anchors: BradfordScene2Anchors
): BradfordCueResult | null {
  if (state.mode === 'exam') return null;

  // 1. Tune wavelength dial to 595 nm
  if (Math.abs(state.wavelengthNm - BRADFORD_LAMBDA_PEAK_NM) > BRADFORD_LAMBDA_TOLERANCE_NM) {
    return {
      stepId: 's2-tune-595',
      kind: 'drag',
      from: anchors.spectrometerDial,
      to: { x: anchors.spectrometerDial.x + 28, y: anchors.spectrometerDial.y },
      labelAr: 'اسحب قرص الطول الموجي نحو 595 nm',
      labelEn: 'Drag wavelength dial to 595 nm',
    };
  }

  // 2. Zero on Reagent Blank S0
  if (state.zeroMode !== 'reagent-blank') {
    if (state.chamberTubeId !== 'S0') {
      if (!state.lidOpen) {
        return {
          stepId: 's2-open-for-s0',
          kind: 'tap',
          from: anchors.spectrometerLid,
          to: anchors.spectrometerLid,
          labelAr: 'افتح غطاء الحجرة لإدخال فراغ الكاشف S0',
          labelEn: 'Open chamber lid to insert reagent blank S0',
        };
      }
      return {
        stepId: 's2-insert-s0',
        kind: 'drag',
        from: anchors.tubes.S0,
        to: anchors.spectrometerChamber,
        labelAr: 'اسحب فراغ الكاشف S0 (ليس dH₂O) داخل المطياف',
        labelEn: 'Drag reagent blank S0 (not dH₂O) into chamber',
      };
    }
    if (state.lidOpen) {
      return {
        stepId: 's2-close-for-s0',
        kind: 'drag',
        from: anchors.spectrometerLid,
        to: { x: anchors.spectrometerLid.x, y: anchors.spectrometerLid.y + 26 },
        labelAr: 'أغلق الغطاء قبل الضغط على ZERO',
        labelEn: 'Close the lid before pressing ZERO',
      };
    }
    return {
      stepId: 's2-press-zero',
      kind: 'tap',
      from: anchors.spectrometerZero,
      to: anchors.spectrometerZero,
      labelAr: 'اضغط زر ZERO للتصفير على S0',
      labelEn: 'Press ZERO pad to blank on S0',
    };
  }

  // 3. Read S1..S5
  const stdIds: Array<'S1' | 'S2' | 'S3' | 'S4' | 'S5'> = ['S1', 'S2', 'S3', 'S4', 'S5'];
  const nextStd = stdIds.find((id) => !state.tubes[id].isRead);
  if (nextStd) {
    if (state.chamberTubeId !== nextStd) {
      if (!state.lidOpen) {
        return {
          stepId: `s2-open-for-${nextStd}`,
          kind: 'tap',
          from: anchors.spectrometerLid,
          to: anchors.spectrometerLid,
          labelAr: `افتح الغطاء لإدخال ${nextStd}`,
          labelEn: `Open lid to insert ${nextStd}`,
        };
      }
      return {
        stepId: `s2-insert-${nextStd}`,
        kind: 'drag',
        from: anchors.tubes[nextStd],
        to: anchors.spectrometerChamber,
        labelAr: `اسحب الخلية المطابقة ${nextStd} إلى الحجرة`,
        labelEn: `Drag matched cuvette ${nextStd} into chamber`,
      };
    }
    if (state.lidOpen) {
      return {
        stepId: `s2-close-for-${nextStd}`,
        kind: 'drag',
        from: anchors.spectrometerLid,
        to: { x: anchors.spectrometerLid.x, y: anchors.spectrometerLid.y + 26 },
        labelAr: `أغلق الغطاء لقراءة وتسجيل ${nextStd}`,
        labelEn: `Close lid to measure & log ${nextStd}`,
      };
    }
  }

  return null;
}

export function computeBradfordScene3Cue(
  state: BradfordLabState,
  anchors: BradfordScene3Anchors
): BradfordCueResult | null {
  if (state.mode === 'exam') return null;

  const unkA = state.tubes.UNK_A;
  const unkB = state.tubes.UNK_B;
  const dilB = state.tubes.DIL_B;

  // Prep UNK_A -> UNK_B
  for (const id of ['UNK_A', 'UNK_B'] as const) {
    const t = state.tubes[id];
    if (t.sampleUl < 95) {
      if (!state.hasTip) {
        return {
          stepId: `s3-tip-${id}`,
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.tipBox,
          labelAr: 'أرفق رأساً معقماً من العلبة',
          labelEn: 'Attach a fresh sterile tip',
        };
      }
      if (state.loadedBottle !== id) {
        return {
          stepId: `s3-asp-${id}`,
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.bottles[id],
          labelAr: id === 'UNK_A' ? 'اسحب 100 µL من المجهول A' : 'اسحب 100 µL من المجهول B',
          labelEn: id === 'UNK_A' ? 'Aspirate 100 µL Unknown A' : 'Aspirate 100 µL Unknown B',
        };
      }
      return {
        stepId: `s3-disp-${id}`,
        kind: 'drag',
        from: anchors.bottles[id],
        to: anchors.tubes[id],
        labelAr: id === 'UNK_A' ? 'أفرغ في خلية Unk A' : 'أفرغ في خلية Unk B',
        labelEn: id === 'UNK_A' ? 'Dispense into Unk A cuvette' : 'Dispense into Unk B cuvette',
      };
    }
    if (t.coomassieMl < 1.4) {
      return {
        stepId: `s3-dye-${id}`,
        kind: 'drag',
        from: anchors.reagentBottle,
        to: anchors.tubes[id],
        labelAr: 'اسكب 1.50 mL كاشف Coomassie G-250',
        labelEn: 'Pour 1.50 mL Coomassie G-250 reagent',
      };
    }
    if (!t.mixed) {
      return {
        stepId: `s3-mix-${id}`,
        kind: 'drag',
        from: { x: anchors.tubes[id].x - 16, y: anchors.tubes[id].y },
        to: { x: anchors.tubes[id].x + 16, y: anchors.tubes[id].y },
        labelAr: 'امسك واسحب ذهاباً وإياباً لمزج الخلية بلطف',
        labelEn: 'Drag back-and-forth to gently mix cuvette',
      };
    }
    if (!t.isRead) {
      if (state.chamberTubeId !== id) {
        if (!state.lidOpen) {
          return {
            stepId: `s3-open-${id}`,
            kind: 'tap',
            from: anchors.lid,
            to: anchors.lid,
            labelAr: 'افتح غطاء المطياف',
            labelEn: 'Open spectrometer lid',
          };
        }
        return {
          stepId: `s3-insert-${id}`,
          kind: 'drag',
          from: anchors.tubes[id],
          to: anchors.chamber,
          labelAr: id === 'UNK_A' ? 'أدخل Unk A للقراءة' : 'أدخل Unk B للتحقق من تجاوز الحد',
          labelEn: id === 'UNK_A' ? 'Insert Unk A to read' : 'Insert Unk B to detect over-range',
        };
      }
      if (state.lidOpen) {
        return {
          stepId: `s3-close-${id}`,
          kind: 'drag',
          from: anchors.lid,
          to: { x: anchors.lid.x, y: anchors.lid.y + 24 },
          labelAr: 'أغلق الغطاء لتسجيل A₅₉₅',
          labelEn: 'Close lid to record A₅₉₅',
        };
      }
    }
  }

  // Dilute Over-Range Unknown B (1:2): 50 µL Unk B + 50 µL PBS + 1.50 mL Coomassie
  if (unkA.isRead && unkB.isRead) {
    if (dilB.sampleUl < 45) {
      if (!state.hasTip) {
        return {
          stepId: 's3-tip-dilb',
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.tipBox,
          labelAr: 'أرفق رأساً معقماً لتخفيف B بنسبة 1:2',
          labelEn: 'Attach sterile tip for 1:2 dilution',
        };
      }
      if (state.loadedBottle !== 'UNK_B') {
        return {
          stepId: 's3-asp-dilb',
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.bottles.UNK_B,
          labelAr: 'اسحب 50 µL من المجهول B',
          labelEn: 'Aspirate 50 µL Unknown B',
        };
      }
      return {
        stepId: 's3-disp-dilb',
        kind: 'drag',
        from: anchors.bottles.UNK_B,
        to: anchors.tubes.DIL_B,
        labelAr: 'أفرغ 50 µL داخل خلية B (1:2)',
        labelEn: 'Dispense 50 µL into B (1:2) cuvette',
      };
    }
    if (dilB.bufferUl < 45) {
      if (!state.hasTip) {
        return {
          stepId: 's3-tip-pbs',
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.tipBox,
          labelAr: 'أرفق رأساً جديداً لإضافة محلول PBS',
          labelEn: 'Attach fresh tip to add PBS',
        };
      }
      if (state.loadedBottle !== 'PBS') {
        return {
          stepId: 's3-asp-pbs',
          kind: 'drag',
          from: anchors.pipette,
          to: anchors.bottles.PBS,
          labelAr: 'اسحب 50 µL من مخفّف PBS',
          labelEn: 'Aspirate 50 µL PBS buffer',
        };
      }
      return {
        stepId: 's3-disp-pbs',
        kind: 'drag',
        from: anchors.bottles.PBS,
        to: anchors.tubes.DIL_B,
        labelAr: 'أفرغ 50 µL PBS لإتمام تخفيف 1:2',
        labelEn: 'Dispense 50 µL PBS to complete 1:2 dilution',
      };
    }
    if (dilB.coomassieMl < 1.4) {
      return {
        stepId: 's3-dye-dilb',
        kind: 'drag',
        from: anchors.reagentBottle,
        to: anchors.tubes.DIL_B,
        labelAr: 'اسكب 1.50 mL كاشف Coomassie في B (1:2)',
        labelEn: 'Pour 1.50 mL Coomassie into B (1:2)',
      };
    }
    if (!dilB.mixed) {
      return {
        stepId: 's3-mix-dilb',
        kind: 'drag',
        from: { x: anchors.tubes.DIL_B.x - 16, y: anchors.tubes.DIL_B.y },
        to: { x: anchors.tubes.DIL_B.x + 16, y: anchors.tubes.DIL_B.y },
        labelAr: 'امسك واسحب ذهاباً وإياباً لمزج B (1:2) بلطف',
        labelEn: 'Drag back-and-forth to gently mix B (1:2)',
      };
    }
    if (state.scene3DilBElapsedSec < BRADFORD_INCUBATION_FULL_SEC && !state.timerRunning) {
      return {
        stepId: 's3-timer-dilb',
        kind: 'tap',
        from: anchors.timerPad,
        to: anchors.timerPad,
        labelAr: 'اضغط زر «بدء» على المؤقت لتحضين B (1:2) لمدة 5 دقائق',
        labelEn: 'Press START on timer to incubate B (1:2) for 5:00 min',
      };
    }
    if (!dilB.isRead && state.scene3DilBElapsedSec >= BRADFORD_INCUBATION_FULL_SEC) {
      if (state.chamberTubeId !== 'DIL_B') {
        if (!state.lidOpen) {
          return {
            stepId: 's3-open-dilb',
            kind: 'tap',
            from: anchors.lid,
            to: anchors.lid,
            labelAr: 'افتح الغطاء لإدخال B (1:2)',
            labelEn: 'Open lid to insert B (1:2)',
          };
        }
        return {
          stepId: 's3-insert-dilb',
          kind: 'drag',
          from: anchors.tubes.DIL_B,
          to: anchors.chamber,
          labelAr: 'اسحب B (1:2) داخل الحجرة',
          labelEn: 'Drag B (1:2) into chamber',
        };
      }
      if (state.lidOpen) {
        return {
          stepId: 's3-close-dilb',
          kind: 'drag',
          from: anchors.lid,
          to: { x: anchors.lid.x, y: anchors.lid.y + 24 },
          labelAr: 'أغلق الغطاء لقراءة B (1:2) الخطية (~0.720)',
          labelEn: 'Close lid to read linear B (1:2) (~0.720)',
        };
      }
    }
  }

  return null;
}

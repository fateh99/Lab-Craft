import type { LocalizedText } from '../../types/lab';
import type { LabMistakeEntry, LabRunMode } from '../../types/labDiagnostics';

/* -------------------------------------------------------------------------- */
/* Exact Optical & Beer-Lambert Constants (KMnO4, b = 1.00 cm)                */
/* -------------------------------------------------------------------------- */

export const PATH_LENGTH_CM = 1.0;
export const LAMBDA_MIN_NM = 400;
export const LAMBDA_MAX_NM = 700;
export const LAMBDA_PEAK_NM = 525;
export const LAMBDA_TOLERANCE_NM = 8;
export const EPSILON_AT_525_MM_INV = 2.2; // mM^-1 cm^-1 (= 2200 M^-1 cm^-1)
export const EPSILON_AT_525_M_INV = 2200;
export const LINEAR_ABSORBANCE_LIMIT = 1.0;
export const STRAY_LIGHT_FACTOR = 0.85;

export const CUVETTE_TARGET_VOL_ML = 3.0;
export const DILUTION_ALIQUOT_ML = 1.5; // 1.5 mL Unknown B + 1.5 mL dH2O -> 1:2
export const DILUTION_FACTOR = 2;

export const QC_CONC_TOLERANCE_PCT = 3.0;
export const QC_MIN_R_SQUARED = 0.99;

export const ARTIFACT_OFFSET_NO_BLANK = 0.085;
export const ARTIFACT_OFFSET_SMUDGE = 0.115;
export const ARTIFACT_OFFSET_BUBBLE = 0.18;
export const ARTIFACT_OFFSET_FROSTED = 0.42;
export const ARTIFACT_OFFSET_OPEN_LID = -0.14;

export const TRAINING_UNKNOWN_A_MM = 0.25;
export const TRAINING_UNKNOWN_B_MM = 0.72;

export type SpectroSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type CuvetteOrientation = 'clear' | 'frosted';

export type CuvetteId =
  | 'blank'
  | 'scan'
  | 's1'
  | 's2'
  | 's3'
  | 's4'
  | 's5'
  | 'unknownA'
  | 'unknownB'
  | 'dilutedB';

export type BottleId =
  | 'dh2o'
  | 's1'
  | 's2'
  | 's3'
  | 's4'
  | 's5'
  | 'unknownA'
  | 'unknownB';

export const STANDARD_SERIES: ReadonlyArray<{
  id: 's1' | 's2' | 's3' | 's4' | 's5';
  label: string;
  concMm: number;
  idealA525: number;
}> = [
  { id: 's1', label: 'S1', concMm: 0.05, idealA525: 0.11 },
  { id: 's2', label: 'S2', concMm: 0.1, idealA525: 0.22 },
  { id: 's3', label: 'S3', concMm: 0.2, idealA525: 0.44 },
  { id: 's4', label: 'S4', concMm: 0.3, idealA525: 0.66 },
  { id: 's5', label: 'S5', concMm: 0.4, idealA525: 0.88 },
];

export type SpectroMistakeCode =
  | 'FORGOT_BLANK_ZERO'
  | 'UNWIPED_SMUDGE'
  | 'AIR_BUBBLE_IN_PATH'
  | 'FROSTED_SIDE_FACING_BEAM'
  | 'LID_OPEN_DURING_READ'
  | 'WRONG_WAVELENGTH'
  | 'UNMIXED_DILUTION'
  | 'SKIPPED_DILUTION_UNKNOWN_B'
  | 'FORGOT_DILUTION_FACTOR'
  | 'WRONG_EPSILON_CALC'
  | 'WRONG_UNKNOWN_A_CALC'
  | 'WRONG_UNKNOWN_B_CALC'
  | 'LOW_R_SQUARED';

export interface SpectroErrorLogItem extends LabMistakeEntry {
  code: SpectroMistakeCode;
  cuvetteId?: CuvetteId;
  impactA?: number;
  impactPct?: number;
  title: LocalizedText;
}

export interface CuvetteState {
  id: CuvetteId;
  label: string;
  filledMl: number;
  /** For dilutedB tracking */
  unknownBMl: number;
  waterMl: number;
  /** Concentration actually inside the cuvette (mM) */
  concMm: number;
  /** Nominal concentration for standards (null for blank/unknowns) */
  nominalConcMm: number | null;
  /** 0 = completely clean, 1 = full fingerprint smudge */
  smudgeOpacity: number;
  /** Number of trapped micro-bubbles in the optical path (0..3) */
  bubbleCount: number;
  /** Clear optical window vs frosted ribbed side facing the beam */
  orientation: CuvetteOrientation;
  /** Mixing progress for dilutedB (0..100) */
  mixProgressPct: number;
  /** True if capped (dilutedB before inversion) */
  capped: boolean;
  /** Recorded absorbance measurement in chamber */
  recordedA: number | null;
  recordedAtNm: number | null;
  recordedArtifacts: SpectroMistakeCode[];
}

export interface SpectrumSamplePoint {
  wavelengthNm: number;
  absorbance: number;
}

export interface LinearRegressionResult {
  n: number;
  slope: number; // m (mM^-1)
  intercept: number; // b (A)
  rSquared: number;
  valid: boolean;
}

export interface UvVisLabState {
  mode: LabRunMode;
  scene: SpectroSceneId;
  wavelengthNm: number;
  lidOpen: boolean;
  chamberCuvetteId: CuvetteId | null;
  isBlankZeroed: boolean;
  blankZeroedAtNm: number | null;
  /** Locked analytical wavelength after spectrum scan */
  lockedLambdaNm: number | null;
  unknownATrueMm: number;
  unknownBTrueMm: number;
  cuvettes: Record<CuvetteId, CuvetteState>;
  spectrumTrace: SpectrumSamplePoint[];
  errorsLog: SpectroErrorLogItem[];
  /** Scene 4 analytical student inputs */
  inputLambdaNm: string;
  inputEpsilonM: string;
  inputUnknownAMm: string;
  inputUnknownBMm: string;
  submitted: boolean;
}

export interface OpticalReadingResult {
  trueA: number;
  opticalA: number;
  displayedA: number;
  transmittancePct: number;
  isOverRange: boolean;
  hasScatterArtifact: boolean;
  artifactCodes: SpectroMistakeCode[];
}

export interface UvVisEvaluationResult {
  regression: LinearRegressionResult;
  trueEpsilonM: number;
  studentLambdaNm: number | null;
  studentEpsilonM: number | null;
  studentUnknownAMm: number | null;
  studentUnknownBMm: number | null;
  errUnknownAPct: number | null;
  errUnknownBPct: number | null;
  errEpsilonPct: number | null;
  usedDilutedB: boolean;
  forgotDilutionFactor: boolean;
  lambdaOffsetNm: number;
  passed: boolean;
  score: number;
  findings: SpectroErrorLogItem[];
}

/* -------------------------------------------------------------------------- */
/* Spectral Physics Helpers                                                   */
/* -------------------------------------------------------------------------- */

function rawKmno4Shape(wavelengthNm: number): number {
  const main = 1.0 * Math.exp(-Math.pow((wavelengthNm - 525) / 17.5, 2));
  const shoulder = 0.54 * Math.exp(-Math.pow((wavelengthNm - 546) / 15.0, 2));
  const minor = 0.42 * Math.exp(-Math.pow((wavelengthNm - 506) / 14.0, 2));
  const tail = 0.08 * Math.exp(-Math.pow((wavelengthNm - 488) / 16.0, 2));
  return main + shoulder + minor + tail;
}

const RAW_PEAK_525 = rawKmno4Shape(LAMBDA_PEAK_NM);

/**
 * Molar absorptivity epsilon(lambda) in mM^-1 cm^-1 for aqueous KMnO4.
 * Peak strictly anchored at 525 nm = 2.200 mM^-1 cm^-1 (2200 M^-1 cm^-1).
 * Drops below 0.150 (< 150 M^-1 cm^-1) below 440 nm and above 600 nm.
 */
export function computeKMnO4Epsilon(wavelengthNm: number): number {
  const clamped = Math.max(LAMBDA_MIN_NM, Math.min(LAMBDA_MAX_NM, wavelengthNm));
  return EPSILON_AT_525_MM_INV * (rawKmno4Shape(clamped) / RAW_PEAK_525);
}

/** True linear Beer-Lambert absorbance: A = epsilon(lambda) * b * C */
export function computeTrueAbsorbance(concMm: number, wavelengthNm: number): number {
  if (concMm <= 0) return 0;
  return computeKMnO4Epsilon(wavelengthNm) * PATH_LENGTH_CM * concMm;
}

/**
 * Instrumental stray-light nonlinear deviation for A_true > 1.00.
 * Strictly linear below/at 1.00; curves downward above 1.00.
 */
export function computeOpticalAbsorbance(trueA: number): number {
  if (trueA <= 0) return 0;
  if (trueA <= LINEAR_ABSORBANCE_LIMIT) return trueA;
  const excess = trueA - LINEAR_ABSORBANCE_LIMIT;
  return LINEAR_ABSORBANCE_LIMIT + excess / (1 + STRAY_LIGHT_FACTOR * excess);
}

export function clampWavelength(nm: number): number {
  return Math.max(LAMBDA_MIN_NM, Math.min(LAMBDA_MAX_NM, Math.round(nm)));
}

/** Accurate visible spectrum RGB hex for a wavelength in [400, 700] nm */
export function wavelengthToColorHex(wavelengthNm: number): string {
  const wl = Math.max(400, Math.min(700, wavelengthNm));
  let r = 0;
  let g = 0;
  let b = 0;

  if (wl < 440) {
    r = -(wl - 440) / (440 - 400) * 0.72 + 0.12;
    g = 0.08;
    b = 1.0;
  } else if (wl < 490) {
    r = 0.02;
    g = (wl - 440) / (490 - 440);
    b = 1.0;
  } else if (wl < 510) {
    r = 0.02;
    g = 1.0;
    b = -(wl - 510) / (510 - 490);
  } else if (wl < 580) {
    r = (wl - 510) / (580 - 510);
    g = 1.0;
    b = 0.02;
  } else if (wl < 645) {
    r = 1.0;
    g = -(wl - 645) / (645 - 580);
    b = 0.02;
  } else {
    r = 1.0;
    g = 0.04;
    b = 0.04;
  }

  // Slight edge darkening at extreme 400 / 700 nm
  let factor = 1.0;
  if (wl < 420) factor = 0.65 + 0.35 * ((wl - 400) / 20);
  else if (wl > 660) factor = 0.6 + 0.4 * ((700 - wl) / 40);

  const toHex = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c * factor * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Beer-Lambert purple-magenta color fill for aqueous KMnO4 in a 1.00 cm cuvette */
export function computeKMnO4LiquidStyle(concMm: number): {
  fill: string;
  topSurface: string;
  deep: string;
  opacity: number;
} {
  if (concMm <= 0.002) {
    return {
      fill: 'rgba(224, 242, 254, 0.38)',
      topSurface: 'rgba(186, 230, 253, 0.62)',
      deep: 'rgba(186, 230, 253, 0.46)',
      opacity: 0.42,
    };
  }
  const norm = Math.max(0, Math.min(1, concMm / 0.72));
  const opacity = Math.min(0.96, 0.16 + Math.pow(norm, 0.72) * 0.8);
  return {
    fill: `rgba(162, 28, 175, ${opacity.toFixed(3)})`,
    topSurface: `rgba(217, 70, 239, ${Math.min(0.95, opacity + 0.08).toFixed(3)})`,
    deep: `rgba(107, 15, 118, ${Math.min(0.98, opacity + 0.12).toFixed(3)})`,
    opacity,
  };
}

/**
 * Computes real optical detector reading (Absorbance & %T) for whichever cuvette
 * is currently inside the spectrometer chamber, including all physical artifacts.
 */
export function computeChamberReading(
  state: Pick<
    UvVisLabState,
    'wavelengthNm' | 'lidOpen' | 'chamberCuvetteId' | 'isBlankZeroed' | 'cuvettes'
  >,
  flickerPhase = 0
): OpticalReadingResult {
  const artifactCodes: SpectroMistakeCode[] = [];
  const cuvette = state.chamberCuvetteId
    ? state.cuvettes[state.chamberCuvetteId]
    : null;

  // Empty chamber: ambient beam passes through air
  if (!cuvette || cuvette.filledMl < 0.8) {
    const base = state.isBlankZeroed ? 0 : ARTIFACT_OFFSET_NO_BLANK;
    const lidDelta = state.lidOpen ? ARTIFACT_OFFSET_OPEN_LID + Math.sin(flickerPhase * 2.1) * 0.015 : 0;
    const disp = Math.max(0, base + lidDelta);
    return {
      trueA: 0,
      opticalA: 0,
      displayedA: round3(disp),
      transmittancePct: round1(clampPct(Math.pow(10, -disp) * 100)),
      isOverRange: false,
      hasScatterArtifact: false,
      artifactCodes: [],
    };
  }

  // Compute effective concentration (unmixed dilution adds transient optical bias)
  let effConc = cuvette.concMm;
  if (cuvette.id === 'dilutedB' && cuvette.filledMl >= 2.5 && cuvette.mixProgressPct < 95) {
    // Unmixed water floats above dense aliquot -> reading shifted downward/erratically
    const mixFrac = Math.max(0, cuvette.mixProgressPct / 95);
    effConc = cuvette.concMm * (0.76 + 0.24 * mixFrac);
    artifactCodes.push('UNMIXED_DILUTION');
  }

  const trueA = computeTrueAbsorbance(effConc, state.wavelengthNm);
  const opticalA = computeOpticalAbsorbance(trueA);
  let disp = opticalA;

  if (!state.isBlankZeroed && cuvette.id !== 'blank') {
    disp += ARTIFACT_OFFSET_NO_BLANK;
    artifactCodes.push('FORGOT_BLANK_ZERO');
  } else if (!state.isBlankZeroed && cuvette.id === 'blank') {
    // Before zeroing, blank shows residual instrument offset so student sees ZERO work!
    disp += ARTIFACT_OFFSET_NO_BLANK;
  }

  if (cuvette.smudgeOpacity > 0.15) {
    disp += ARTIFACT_OFFSET_SMUDGE * cuvette.smudgeOpacity;
    artifactCodes.push('UNWIPED_SMUDGE');
  }

  if (cuvette.bubbleCount > 0) {
    const bubbleWobble = Math.sin(flickerPhase * 3.7) * 0.018;
    disp += ARTIFACT_OFFSET_BUBBLE + bubbleWobble;
    artifactCodes.push('AIR_BUBBLE_IN_PATH');
  }

  if (cuvette.orientation === 'frosted') {
    disp += ARTIFACT_OFFSET_FROSTED;
    artifactCodes.push('FROSTED_SIDE_FACING_BEAM');
  }

  if (state.lidOpen) {
    const ambientFlicker = Math.sin(flickerPhase * 2.9) * 0.02 + Math.sin(flickerPhase * 4.3) * 0.012;
    disp += ARTIFACT_OFFSET_OPEN_LID + ambientFlicker;
    artifactCodes.push('LID_OPEN_DURING_READ');
  }

  if (Math.abs(state.wavelengthNm - LAMBDA_PEAK_NM) > LAMBDA_TOLERANCE_NM && cuvette.id !== 'blank') {
    const mildNoise = Math.sin(flickerPhase * 1.9) * 0.004;
    disp += mildNoise;
    artifactCodes.push('WRONG_WAVELENGTH');
  }

  disp = Math.max(0, disp);
  const hasScatterArtifact =
    cuvette.smudgeOpacity > 0.15 ||
    cuvette.bubbleCount > 0 ||
    cuvette.orientation === 'frosted';

  return {
    trueA: round3(trueA),
    opticalA: round3(opticalA),
    displayedA: round3(disp),
    transmittancePct: round1(clampPct(Math.pow(10, -disp) * 100)),
    isOverRange: trueA > LINEAR_ABSORBANCE_LIMIT,
    hasScatterArtifact,
    artifactCodes,
  };
}

/* -------------------------------------------------------------------------- */
/* Linear Regression Helper                                                   */
/* -------------------------------------------------------------------------- */

export function computeLinearRegression(
  points: Array<{ x: number; y: number }>
): LinearRegressionResult {
  const n = points.length;
  if (n < 2) {
    return { n, slope: 0, intercept: 0, rSquared: 0, valid: false };
  }
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const meanX = sumX / n;
  const meanY = sumY / n;

  let ssXX = 0;
  let ssXY = 0;
  let ssYY = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    ssXX += dx * dx;
    ssXY += dx * dy;
    ssYY += dy * dy;
  }

  if (ssXX <= 1e-12) {
    return { n, slope: 0, intercept: meanY, rSquared: 0, valid: false };
  }
  const slope = ssXY / ssXX;
  const intercept = meanY - slope * meanX;
  const rSquared =
    ssYY <= 1e-12
      ? 1
      : Math.max(0, Math.min(1, (ssXY * ssXY) / (ssXX * ssYY)));

  return {
    n,
    slope: round3(slope),
    intercept: round3(intercept),
    rSquared: round4(rSquared),
    valid: true,
  };
}

/* -------------------------------------------------------------------------- */
/* Initial State Factory                                                      */
/* -------------------------------------------------------------------------- */

function makeCuvette(
  id: CuvetteId,
  label: string,
  nominalConcMm: number | null,
  overrides?: Partial<CuvetteState>
): CuvetteState {
  return {
    id,
    label,
    filledMl: 0,
    unknownBMl: 0,
    waterMl: 0,
    concMm: 0,
    nominalConcMm,
    smudgeOpacity: 0,
    bubbleCount: 0,
    orientation: 'clear',
    mixProgressPct: 100,
    capped: false,
    recordedA: null,
    recordedAtNm: null,
    recordedArtifacts: [],
    ...overrides,
  };
}

export function createInitialUvVisState(
  mode: LabRunMode = 'guided',
  rng: () => number = Math.random
): UvVisLabState {
  const isExam = mode === 'realistic';
  const unknownATrueMm = isExam
    ? round3(0.16 + rng() * 0.18) // 0.160 .. 0.340 mM
    : TRAINING_UNKNOWN_A_MM;
  const unknownBTrueMm = isExam
    ? round3(0.62 + rng() * 0.16) // 0.620 .. 0.780 mM
    : TRAINING_UNKNOWN_B_MM;

  return {
    mode,
    scene: 'scene1',
    wavelengthNm: 450,
    lidOpen: false,
    chamberCuvetteId: null,
    isBlankZeroed: false,
    blankZeroedAtNm: null,
    lockedLambdaNm: null,
    unknownATrueMm,
    unknownBTrueMm,
    cuvettes: {
      blank: makeCuvette('blank', 'Blank', 0, {
        smudgeOpacity: 0.92,
        orientation: 'frosted',
      }),
      scan: makeCuvette('scan', 'S3 (Scan)', 0.2, {
        smudgeOpacity: 0.85,
        bubbleCount: 2,
      }),
      s1: makeCuvette('s1', 'S1', 0.05, { filledMl: 3.0, concMm: 0.05 }),
      s2: makeCuvette('s2', 'S2', 0.1, {
        filledMl: 3.0,
        concMm: 0.1,
        smudgeOpacity: 0.9,
      }),
      s3: makeCuvette('s3', 'S3', 0.2, { filledMl: 3.0, concMm: 0.2 }),
      s4: makeCuvette('s4', 'S4', 0.3, {
        filledMl: 3.0,
        concMm: 0.3,
        bubbleCount: 2,
      }),
      s5: makeCuvette('s5', 'S5', 0.4, {
        filledMl: 3.0,
        concMm: 0.4,
        orientation: 'frosted',
      }),
      unknownA: makeCuvette('unknownA', 'Unk A', null, {
        filledMl: 3.0,
        concMm: unknownATrueMm,
        smudgeOpacity: 0.78,
      }),
      unknownB: makeCuvette('unknownB', 'Unk B', null, {
        filledMl: 3.0,
        concMm: unknownBTrueMm,
      }),
      dilutedB: makeCuvette('dilutedB', 'B 1:2', null, {
        filledMl: 0,
        unknownBMl: 0,
        waterMl: 0,
        concMm: 0,
        smudgeOpacity: 0.65,
        mixProgressPct: 0,
        capped: false,
      }),
    },
    spectrumTrace: [],
    errorsLog: [],
    inputLambdaNm: '',
    inputEpsilonM: '',
    inputUnknownAMm: '',
    inputUnknownBMm: '',
    submitted: false,
  };
}

/* -------------------------------------------------------------------------- */
/* Error Finding Builder & Post-Lab Evaluation                                */
/* -------------------------------------------------------------------------- */

function buildFinding(
  code: SpectroMistakeCode,
  severity: 'critical' | 'major' | 'minor',
  stepNumber: number,
  title: LocalizedText,
  whatWentWrong: LocalizedText,
  whyThisHappened: LocalizedText,
  whatIsCorrect: LocalizedText,
  extra?: { cuvetteId?: CuvetteId; impactA?: number; impactPct?: number }
): SpectroErrorLogItem {
  return {
    id: `uvvis-${code.toLowerCase()}${extra?.cuvetteId ? `-${extra.cuvetteId}` : ''}`,
    code,
    severity,
    stepNumber,
    cuvetteId: extra?.cuvetteId,
    impactA: extra?.impactA !== undefined ? round3(extra.impactA) : undefined,
    impactPct: extra?.impactPct !== undefined ? round1(extra.impactPct) : undefined,
    title,
    whatWentWrong,
    whyThisHappened,
    whatIsCorrect,
  };
}

export function describeOpticalArtifact(
  code: SpectroMistakeCode,
  cuvetteLabel: string,
  stepNumber: number
): SpectroErrorLogItem {
  switch (code) {
    case 'FORGOT_BLANK_ZERO':
      return buildFinding(
        code,
        'critical',
        stepNumber,
        { ar: 'عدم تصفير المحلول المرجعي (Blank)', en: 'Skipped Blank Zeroing' },
        {
          ar: `قيس الأنبوب ${cuvetteLabel} قبل تصفير الماء المقطّر (+0.085 A إزاحة ثابتة).`,
          en: `Measured ${cuvetteLabel} before zeroing the dH₂O blank (+0.085 A constant offset).`,
        },
        {
          ar: 'تبقى خلفية المذيب والزجاج مضافة لكل قراءة فترفع نقطة التقاطع وتشوّه التراكيز المنخفضة.',
          en: 'Solvent and cuvette wall absorbance remain added to every reading, shifting the y-intercept upward.',
        },
        {
          ar: 'أدخل خلية الماء المقطّر (dH₂O)، أغلق الغطاء، واضغط ZERO على لوحة الجهاز حتى 0.000.',
          en: 'Insert the dH₂O blank cuvette, close the lid, and tap ZERO on the front panel until 0.000.',
        },
        { impactA: ARTIFACT_OFFSET_NO_BLANK }
      );
    case 'UNWIPED_SMUDGE':
      return buildFinding(
        code,
        'major',
        stepNumber,
        { ar: 'بصمة أصابع على النافذة الضوئية', en: 'Unwiped Fingerprint Smudge' },
        {
          ar: `بقي أثر بصمة على واجهة ${cuvetteLabel} فأضاف تشتتاً ضوئياً (~+0.115 A).`,
          en: `Residual fingerprint smudge on ${cuvetteLabel} added scattering absorbance (~+0.115 A).`,
        },
        {
          ar: 'تبعثر الدهون جزءاً من الحزمة الضوئية بعيداً عن الكاشف فيسجّل الجهاز امتصاصاً زائفاً أعلى.',
          en: 'Skin oils scatter part of the monochromatic beam away from the detector, inflating absorbance.',
        },
        {
          ar: 'امسح الوجهين الشفافين ذهاباً وإياباً بمنديل العدسات الخالي من الوبر قبل إدخال الخلية.',
          en: 'Wipe both clear optical faces gently with the lint-free tissue before inserting the cuvette.',
        },
        { impactA: ARTIFACT_OFFSET_SMUDGE }
      );
    case 'AIR_BUBBLE_IN_PATH':
      return buildFinding(
        code,
        'major',
        stepNumber,
        { ar: 'فقاعة هواء داخل المسار الضوئي', en: 'Air Bubble in Light Path' },
        {
          ar: `بقيت فقاعات هواء عالقة داخل ${cuvetteLabel} فسبّبت قراءة متذبذبة (+0.180 A).`,
          en: `Trapped air micro-bubbles inside ${cuvetteLabel} caused erratic scattering (+0.180 A).`,
        },
        {
          ar: 'تعمل الفقاعة كعدسة صغيرة تنكسر عندها الأشعة فينخفض الضوء الواصل للكاشف.',
          en: 'Air bubbles refract light rays out of the beam axis, producing unstable high absorbance spikes.',
        },
        {
          ar: 'انقر بلطف 2–3 مرات على جسم الخلية لرفع الفقاعات وتفجيرها عند السطح قبل القياس.',
          en: 'Flick/tap the cuvette body 2–3 times to dislodge bubbles upward to the meniscus before reading.',
        },
        { impactA: ARTIFACT_OFFSET_BUBBLE }
      );
    case 'FROSTED_SIDE_FACING_BEAM':
      return buildFinding(
        code,
        'critical',
        stepNumber,
        { ar: 'اتجاه خاطئ للخلية (الوجه الخشن أمام الحزمة)', en: 'Frosted Side Facing Light Beam' },
        {
          ar: `وُضعت خلية ${cuvetteLabel} بواجهتها الخشنة المحزّزة في مسار الضوء (+0.420 A).`,
          en: `Cuvette ${cuvetteLabel} was inserted with its frosted ribbed side facing the beam (+0.420 A).`,
        },
        {
          ar: 'السطح الخشن يشتّت أكثر من 60% من شدة الحزمة فلا تمر خلال المحلول بانتظام.',
          en: 'Frosted sidewalls diffuse the beam heavily, producing massive positive absorbance error.',
        },
        {
          ar: 'أمسك الخلية من الجوانب الخشنة وأدرها 90° بحيث يواجه الوجه الشفاف مسار الحزمة.',
          en: 'Hold only by the frosted sides and rotate 90° so the clear optical faces align with the beam.',
        },
        { impactA: ARTIFACT_OFFSET_FROSTED }
      );
    case 'LID_OPEN_DURING_READ':
      return buildFinding(
        code,
        'major',
        stepNumber,
        { ar: 'ترك غطاء حجرة العيّنة مفتوحاً', en: 'Sample Compartment Lid Open' },
        {
          ar: `قُرئ الأنبوب ${cuvetteLabel} والغطاء مفتوح مما أدخل ضوءاً محيطاً (-0.140 A).`,
          en: `Measured ${cuvetteLabel} with the lid open, letting ambient stray light hit the detector (-0.140 A).`,
        },
        {
          ar: 'يزيد الضوء الخارجي شدة الإشارة الواصلة للكاشف فيبدو الامتصاص أقل من الحقيقة مع تذبذب حي.',
          en: 'Room light artificially increases transmitted intensity, depressing apparent absorbance with flicker.',
        },
        {
          ar: 'اسحب الغطاء لإغلاقه بإحكام قبل تصفير الجهاز أو تسجيل أي قراءة امتصاص.',
          en: 'Slide the hinged compartment lid fully closed before zeroing or recording any reading.',
        },
        { impactA: ARTIFACT_OFFSET_OPEN_LID }
      );
    case 'WRONG_WAVELENGTH':
      return buildFinding(
        code,
        'major',
        stepNumber,
        { ar: 'القياس بعيداً عن طول الموجة الأعظمي (525 nm)', en: 'Off-Peak Analytical Wavelength' },
        {
          ar: `قُرئ ${cuvetteLabel} عند طول موجة منحرف عن ذروة KMnO₄ (525 nm).`,
          en: `Measured ${cuvetteLabel} away from KMnO₄ λ_max (525 nm), lowering molar absorptivity.`,
        },
        {
          ar: 'القياس على منحدر طيفي حاد يخفض الحساسية (ميل المنحنى) ويزيد حساسية الخطأ لضبط المونوكروماتور.',
          en: 'Reading on a steep spectral slope reduces calibration slope/sensitivity and amplifies wavelength drift errors.',
        },
        {
          ar: 'اضبط قرص الطول الموجي على 525 nm عند ذروة الامتصاص العظمى قبل بدء منحنى المعايرة.',
          en: 'Tune the wavelength dial to the 525 nm absorption peak before recording calibration standards.',
        }
      );
    case 'UNMIXED_DILUTION':
    default:
      return buildFinding(
        'UNMIXED_DILUTION',
        'major',
        stepNumber,
        { ar: 'عدم مزج المحلول المخفف قبل القياس', en: 'Unmixed Diluted Cuvette' },
        {
          ar: `قُرئ الأنبوب ${cuvetteLabel} دون قلب ومجانسة المحلول بعد إضافة الماء المقطّر.`,
          en: `Measured ${cuvetteLabel} before inverting/mixing the 1:2 diluted solution.`,
        },
        {
          ar: 'يطفو الماء الأقل كثافة أعلى المحلول المركّز فيعطي قراءة غير متجانسة ومنخفضة عن الواقع.',
          en: 'Less dense water stratifies on top of concentrated KMnO₄, skewing beam absorbance readings.',
        },
        {
          ar: 'اقلب خلية التخفيف المغطاة برفق ذهاباً وإياباً حتى يتجانس اللون قبل إدخالها في الجهاز.',
          en: 'Gently invert the capped diluted cuvette back-and-forth until color is uniform before measuring.',
        }
      );
  }
}

export function parseStrictNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : null;
}

export function evaluateUvVisLab(state: UvVisLabState): UvVisEvaluationResult {
  const findings: SpectroErrorLogItem[] = [];
  const seenCodes = new Set<string>();

  const pushUnique = (item: SpectroErrorLogItem) => {
    const key = `${item.code}:${item.cuvetteId ?? ''}`;
    if (!seenCodes.has(key)) {
      seenCodes.add(key);
      findings.push(item);
    }
  };

  // Deduplicate logged optical artifacts
  for (const err of state.errorsLog) {
    pushUnique(err);
  }

  // Build calibration curve regression from recorded standards S1..S5
  const calPoints = STANDARD_SERIES.map((std) => {
    const c = state.cuvettes[std.id];
    return c.recordedA !== null
      ? { x: std.concMm, y: c.recordedA, atNm: c.recordedAtNm ?? state.wavelengthNm }
      : null;
  }).filter((p): p is { x: number; y: number; atNm: number } => p !== null);

  const regression = computeLinearRegression(
    calPoints.map((p) => ({ x: p.x, y: p.y }))
  );

  // Wavelength check based on locked lambda or active dial
  const activeLambda = state.lockedLambdaNm ?? state.wavelengthNm;
  const lambdaOffsetNm = Math.abs(activeLambda - LAMBDA_PEAK_NM);
  if (lambdaOffsetNm > LAMBDA_TOLERANCE_NM) {
    pushUnique(
      buildFinding(
        'WRONG_WAVELENGTH',
        'major',
        1,
        { ar: 'اعتماد طول موجة بعيد عن 525 nm', en: 'Analytical Wavelength Off Peak (525 nm)' },
        {
          ar: `نُفّذ القياس عند ${activeLambda} nm بدلاً من 525 ± 8 nm.`,
          en: `Calibration ran at ${activeLambda} nm instead of 525 ± 8 nm.`,
        },
        {
          ar: 'يتغيّر معامل الامتصاص المولي مع الطول الموجي مما يقلل الميل والدقة التحليلية.',
          en: 'Molar absorptivity drops off-peak, lowering slope sensitivity and inflating noise.',
        },
        {
          ar: 'اضبط الطول الموجي على 525 nm حيث يبلغ امتصاص KMnO₄ ذروته.',
          en: 'Lock the wavelength dial strictly to 525 nm (KMnO₄ peak).',
        }
      )
    );
  }

  // Check R² linearity
  if (!regression.valid || regression.n < 4 || regression.rSquared < QC_MIN_R_SQUARED) {
    pushUnique(
      buildFinding(
        'LOW_R_SQUARED',
        'critical',
        2,
        { ar: 'ضعف خطية منحنى المعايرة (R² < 0.990)', en: 'Poor Calibration Linearity (R² < 0.990)' },
        {
          ar: `بلغ معامل التحديد R² = ${regression.rSquared.toFixed(4)} (${regression.n}/5 قياسيات مسجّلة).`,
          en: `Recorded R² = ${regression.rSquared.toFixed(4)} (${regression.n}/5 standards recorded).`,
        },
        {
          ar: 'تراكم أخطاء التشتت (بصمة/فقاعة/وجه خشن/غطاء مفتوح) يشتت النقاط بعيداً عن خط بير–لامبرت.',
          en: 'Unresolved optical artifacts scatter standard readings off the linear Beer-Lambert fit.',
        },
        {
          ar: 'نظّف كل الخلايا، أزل الفقاعات، وجّه الوجه الشفاف، أغلق الغطاء، وسجّل القياسيات الخمسة.',
          en: 'Clean smudges, dislodge bubbles, align clear faces, close lid, and record all 5 standards.',
        }
      )
    );
  }

  // Did student measure and use the 1:2 diluted Unknown B?
  const dilB = state.cuvettes.dilutedB;
  const usedDilutedB = dilB.recordedA !== null && dilB.filledMl >= 2.5;
  if (!usedDilutedB) {
    pushUnique(
      buildFinding(
        'SKIPPED_DILUTION_UNKNOWN_B',
        'critical',
        3,
        { ar: 'إغفال تخفيف المجهول B بنسبة 1:2', en: 'Skipped 1:2 Dilution on Over-Range Unknown B' },
        {
          ar: 'قيس المجهول B دون تخفيف رغم تجاوز امتصاصه الحد الخطي (A > 1.0).',
          en: 'Unknown B was left undiluted despite exceeding the Beer-Lambert linear limit (A > 1.0).',
        },
        {
          ar: 'فوق A = 1.0 ينحني المنحنى للأسفل بسبب الضوء الشارد مما يسبب تقديراً أقل بنحو −12%.',
          en: 'Above A = 1.0 stray light curves absorbance downward, causing ~−12% negative concentration bias.',
        },
        {
          ar: 'امزج 1.5 mL من المجهول B مع 1.5 mL ماء مقطّر (DF = 2) ليعود الامتصاص إلى النطاق الخطي (~0.79).',
          en: 'Mix 1.5 mL Unknown B + 1.5 mL dH₂O (DF = 2) to bring absorbance back into the linear range.',
        },
        { impactPct: -12.2 }
      )
    );
  }

  // Student numeric inputs
  const studentLambdaNm = parseStrictNumber(state.inputLambdaNm);
  const studentEpsilonM = parseStrictNumber(state.inputEpsilonM);
  const studentUnknownAMm = parseStrictNumber(state.inputUnknownAMm);
  const studentUnknownBMm = parseStrictNumber(state.inputUnknownBMm);

  const errEpsilonPct =
    studentEpsilonM !== null
      ? round1(((studentEpsilonM - EPSILON_AT_525_M_INV) / EPSILON_AT_525_M_INV) * 100)
      : null;

  const errUnknownAPct =
    studentUnknownAMm !== null
      ? round1(((studentUnknownAMm - state.unknownATrueMm) / state.unknownATrueMm) * 100)
      : null;

  const errUnknownBPct =
    studentUnknownBMm !== null
      ? round1(((studentUnknownBMm - state.unknownBTrueMm) / state.unknownBTrueMm) * 100)
      : null;

  // Detect classic forgot DF = 2 mistake (~ -50% on Unknown B)
  const forgotDilutionFactor =
    usedDilutedB &&
    studentUnknownBMm !== null &&
    Math.abs(studentUnknownBMm - state.unknownBTrueMm / 2) <= state.unknownBTrueMm * 0.08;

  if (forgotDilutionFactor) {
    pushUnique(
      buildFinding(
        'FORGOT_DILUTION_FACTOR',
        'critical',
        4,
        { ar: 'نسيان الضرب بمعامل التخفيف (DF = 2)', en: 'Forgot to Multiply by Dilution Factor (DF = 2)' },
        {
          ar: `أدخلت التركيز المخفف (${studentUnknownBMm?.toFixed(3)} mM) بدلاً من التركيز الأصلي (${state.unknownBTrueMm.toFixed(3)} mM).`,
          en: `Reported diluted concentration (${studentUnknownBMm?.toFixed(3)} mM) instead of undiluted (${state.unknownBTrueMm.toFixed(3)} mM).`,
        },
        {
          ar: 'إغفال الضرب بـ DF = 2 يولّد خطأً منهجياً مقداره −50% في تركيز العيّنة الأصلية.',
          en: 'Omitting DF = 2 produces a systematic −50% underestimation of the original stock sample.',
        },
        {
          ar: 'اضرب التركيز المقروء من المنحنى في معامل التخفيف 2 (C_orig = C_dil × 2).',
          en: 'Multiply the curve-interpolated concentration by 2 (C_orig = C_dil × 2).',
        },
        { impactPct: -50.0 }
      )
    );
  }

  if (errUnknownAPct === null || Math.abs(errUnknownAPct) > QC_CONC_TOLERANCE_PCT) {
    pushUnique(
      buildFinding(
        'WRONG_UNKNOWN_A_CALC',
        errUnknownAPct === null || Math.abs(errUnknownAPct) > 8 ? 'critical' : 'major',
        4,
        { ar: 'انحراف حساب تركيز المجهول A', en: 'Unknown A Concentration Out of Spec' },
        {
          ar:
            errUnknownAPct === null
              ? 'لم يتم إدخال تركيز المجهول A.'
              : `انحرف [Unknown A] بنسبة ${errUnknownAPct >= 0 ? '+' : ''}${errUnknownAPct.toFixed(1)}% عن القيمة المرجعية.`,
          en:
            errUnknownAPct === null
              ? 'Unknown A concentration was left blank.'
              : `[Unknown A] deviated by ${errUnknownAPct >= 0 ? '+' : ''}${errUnknownAPct.toFixed(1)}% from true value.`,
        },
        {
          ar: 'تجاوز حد القبول التحليلي (±3.0%) نتيجة خطأ بصري أو في حل معادلة الانحدار.',
          en: 'Exceeds ±3.0% QC spec due to optical reading artifacts or regression solving error.',
        },
        {
          ar: 'استخدم C = (A − b) / m بعد ضمان قراءة نظيفة عند 525 nm.',
          en: 'Solve C = (A − b) / m using a clean optical reading at 525 nm.',
        },
        { impactPct: errUnknownAPct ?? undefined }
      )
    );
  }

  if (
    !forgotDilutionFactor &&
    (errUnknownBPct === null || Math.abs(errUnknownBPct) > QC_CONC_TOLERANCE_PCT)
  ) {
    pushUnique(
      buildFinding(
        'WRONG_UNKNOWN_B_CALC',
        errUnknownBPct === null || Math.abs(errUnknownBPct) > 8 ? 'critical' : 'major',
        4,
        { ar: 'انحراف حساب تركيز المجهول B الأصلي', en: 'Unknown B Concentration Out of Spec' },
        {
          ar:
            errUnknownBPct === null
              ? 'لم يتم إدخال تركيز المجهول B الأصلي.'
              : `انحرف [Unknown B] بنسبة ${errUnknownBPct >= 0 ? '+' : ''}${errUnknownBPct.toFixed(1)}% عن القيمة المرجعية.`,
          en:
            errUnknownBPct === null
              ? 'Original Unknown B concentration was left blank.'
              : `[Unknown B] deviated by ${errUnknownBPct >= 0 ? '+' : ''}${errUnknownBPct.toFixed(1)}% from true value.`,
        },
        {
          ar: 'يجب تخفيف المجهول B بنسبة 1:2 لتفادي انحراف الضوء الشارد ثم الضرب في DF = 2.',
          en: 'Concentrated Unknown B must be diluted 1:2 into the linear zone, then multiplied by DF = 2.',
        },
        {
          ar: 'احسب C_orig = 2 × (A_dil − b) / m باستخدام قراءة المحلول المخفف النظيف.',
          en: 'Compute C_orig = 2 × (A_dil − b) / m from the clean diluted cuvette reading.',
        },
        { impactPct: errUnknownBPct ?? undefined }
      )
    );
  }

  if (errEpsilonPct !== null && Math.abs(errEpsilonPct) > 5.0) {
    pushUnique(
      buildFinding(
        'WRONG_EPSILON_CALC',
        'minor',
        4,
        { ar: 'انحراف قيمة معامل الامتصاص المولي ε', en: 'Molar Absorptivity (ε) Deviation' },
        {
          ar: `القيمة المدخلة (${studentEpsilonM?.toFixed(0)} M⁻¹cm⁻¹) تبتعد بنسبة ${errEpsilonPct >= 0 ? '+' : ''}${errEpsilonPct.toFixed(1)}% عن 2200.`,
          en: `Entered ε (${studentEpsilonM?.toFixed(0)} M⁻¹cm⁻¹) deviated ${errEpsilonPct >= 0 ? '+' : ''}${errEpsilonPct.toFixed(1)}% from 2200.`,
        },
        {
          ar: 'عند b = 1.00 cm يساوي ε (بـ M⁻¹cm⁻¹) قيمة ميل المنحنى (بـ mM⁻¹) مضروبة في 1000.',
          en: 'For b = 1.00 cm, ε (in M⁻¹cm⁻¹) equals calibration slope (mM⁻¹) × 1000.',
        },
        {
          ar: 'اضرب ميل الخط m في 1000 لتحويل الوحدة من mM⁻¹ إلى M⁻¹cm⁻¹.',
          en: 'Multiply slope m by 1000 to convert mM⁻¹cm⁻¹ into M⁻¹cm⁻¹.',
        },
        { impactPct: errEpsilonPct }
      )
    );
  }

  const hasCritical = findings.some((f) => f.severity === 'critical');
  const passed =
    !hasCritical &&
    regression.valid &&
    regression.rSquared >= QC_MIN_R_SQUARED &&
    usedDilutedB &&
    errUnknownAPct !== null &&
    Math.abs(errUnknownAPct) <= QC_CONC_TOLERANCE_PCT &&
    errUnknownBPct !== null &&
    Math.abs(errUnknownBPct) <= QC_CONC_TOLERANCE_PCT;

  const penalty = findings.reduce(
    (sum, f) =>
      sum + (f.severity === 'critical' ? 18 : f.severity === 'major' ? 9 : 4),
    0
  );
  const rawScore = passed
    ? Math.max(90, Math.round(100 - Math.abs(errUnknownAPct ?? 0) - Math.abs(errUnknownBPct ?? 0)))
    : Math.max(12, Math.round(100 - penalty));

  return {
    regression,
    trueEpsilonM: EPSILON_AT_525_M_INV,
    studentLambdaNm,
    studentEpsilonM,
    studentUnknownAMm,
    studentUnknownBMm,
    errUnknownAPct,
    errUnknownBPct,
    errEpsilonPct,
    usedDilutedB,
    forgotDilutionFactor,
    lambdaOffsetNm,
    passed,
    score: rawScore,
    findings,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
function clampPct(n: number): number {
  return Math.max(0, Math.min(100, n));
}

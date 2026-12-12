export type UvVisSceneId = 'setup' | 'calibration' | 'unknown';

export type UvVisCuvetteId =
  | 'blank'
  | 'std-5'
  | 'std-10'
  | 'std-15'
  | 'std-20'
  | 'unknown';

export interface UvVisCuvetteSpec {
  id: UvVisCuvetteId;
  kind: 'blank' | 'standard' | 'unknown';
  /** True Paracetamol concentration in µg/mL (null only for display on unknown) */
  concentrationUgMl: number;
  label: { ar: string; en: string };
  shortLabel: { ar: string; en: string };
  capColor: string;
}

export interface UvVisReading {
  cuvetteId: UvVisCuvetteId;
  concentrationUgMl: number;
  absorbance: number;
  wavelengthNm: number;
  wiped: boolean;
  lidClosed: boolean;
  blankedAtMeasurement: boolean;
  strayLightError: boolean;
  smudgeError: boolean;
  offPeakError: boolean;
}

export interface UvVisRegressionResult {
  count: number;
  slope: number;
  intercept: number;
  rSquared: number;
  valid: boolean;
}

export interface UvVisSimulationState {
  scene: UvVisSceneId;
  /** Random true concentration of unknown Paracetamol sample (7.5 .. 18.5 µg/mL) */
  unknownTrueConcUgMl: number;
  /** Current monochromator wavelength setting in nm (200 .. 340 nm) */
  wavelengthNm: number;
  /** Sample compartment dark lid state */
  lidClosed: boolean;
  /** Cuvette currently resting in the wiping inspection cradle */
  cradleCuvetteId: UvVisCuvetteId | null;
  /** Cuvette currently inserted in the spectrophotometer optical beam holder */
  holderCuvetteId: UvVisCuvetteId | null;
  /** Track wipe progress per cuvette (0..100%; >= 100 means clean optical faces) */
  wipeProgress: Record<UvVisCuvetteId, number>;
  /** Whether ZERO / BLANK has been calibrated at current baseline */
  isBlanked: boolean;
  /** Wavelength at which BLANK was performed (if any) */
  blankWavelengthNm: number | null;
  /** Stored measurements keyed by cuvetteId (standards & unknown) */
  readings: Partial<Record<UvVisCuvetteId, UvVisReading>>;
  /** Most recent LCD absorbance readout */
  lastLcdAbsorbance: number | null;
  /** True if the last measurement triggered an ambient stray light alarm */
  lastStrayLightAlarm: boolean;
  /** Cumulative count of stray-light attempts (measuring with lid open) */
  strayLightAttempts: number;
  /** User-entered or confirmed calculated concentration (µg/mL) in Scene 3 */
  submittedUnknownConcUgMl: number | null;
}

export interface UvVisSopVerdict {
  wavelengthOk: boolean;
  blankedOk: boolean;
  wipingOk: boolean;
  lidClosureOk: boolean;
  linearityOk: boolean;
  quantificationOk: boolean;
}

export interface UvVisDiagnosis {
  id: string;
  severity: 'success' | 'warning' | 'error';
  title: { ar: string; en: string };
  body: { ar: string; en: string };
}

export interface UvVisEvaluationResult {
  accuracyScore: number;
  passed: boolean;
  trueConcUgMl: number;
  calculatedConcUgMl: number | null;
  percentError: number | null;
  regression: UvVisRegressionResult;
  sop: UvVisSopVerdict;
  diagnoses: UvVisDiagnosis[];
}

// Physical constants for Paracetamol UV-Vis Assay (Beer-Lambert Law A = ε b c)
export const UV_VIS_LAMBDA_MAX_NM = 243;
export const UV_VIS_LAMBDA_TOLERANCE_NM = 2;
export const UV_VIS_MIN_NM = 200;
export const UV_VIS_MAX_NM = 340;
export const UV_VIS_PATH_LENGTH_CM = 1.0;
/** Absorptivity constant k = ε·b / MW giving 0.0680 Abs per µg/mL at 243 nm */
export const PARACETAMOL_SLOPE_AT_PEAK = 0.068;
export const SMUDGE_SCATTER_OFFSET_ABS = 0.18;
export const UNBLANKED_BASELINE_OFFSET_ABS = 0.12;
export const TARGET_R_SQUARED_MIN = 0.995;
export const TARGET_CONC_ERROR_PCT_MAX = 5.0;

export const STANDARD_CONCENTRATIONS_UG_ML = [5, 10, 15, 20] as const;

export const STANDARD_CUVETTE_IDS: readonly UvVisCuvetteId[] = [
  'std-5',
  'std-10',
  'std-15',
  'std-20',
];

export const ALL_CUVETTE_IDS: readonly UvVisCuvetteId[] = [
  'blank',
  'std-5',
  'std-10',
  'std-15',
  'std-20',
  'unknown',
];

export function buildCuvetteSpecs(unknownTrueConcUgMl: number): UvVisCuvetteSpec[] {
  return [
    {
      id: 'blank',
      kind: 'blank',
      concentrationUgMl: 0,
      label: { ar: 'المحلول المرجعي (Blank)', en: 'Blank Solvent (0 µg/mL)' },
      shortLabel: { ar: 'Blank', en: 'Blank' },
      capColor: '#64748b',
    },
    {
      id: 'std-5',
      kind: 'standard',
      concentrationUgMl: 5,
      label: { ar: 'قياسي 5 µg/mL', en: 'Standard 5 µg/mL' },
      shortLabel: { ar: '5 µg/mL', en: '5 µg/mL' },
      capColor: '#0284c7',
    },
    {
      id: 'std-10',
      kind: 'standard',
      concentrationUgMl: 10,
      label: { ar: 'قياسي 10 µg/mL', en: 'Standard 10 µg/mL' },
      shortLabel: { ar: '10 µg/mL', en: '10 µg/mL' },
      capColor: '#0369a1',
    },
    {
      id: 'std-15',
      kind: 'standard',
      concentrationUgMl: 15,
      label: { ar: 'قياسي 15 µg/mL', en: 'Standard 15 µg/mL' },
      shortLabel: { ar: '15 µg/mL', en: '15 µg/mL' },
      capColor: '#1d4ed8',
    },
    {
      id: 'std-20',
      kind: 'standard',
      concentrationUgMl: 20,
      label: { ar: 'قياسي 20 µg/mL', en: 'Standard 20 µg/mL' },
      shortLabel: { ar: '20 µg/mL', en: '20 µg/mL' },
      capColor: '#312e81',
    },
    {
      id: 'unknown',
      kind: 'unknown',
      concentrationUgMl: unknownTrueConcUgMl,
      label: { ar: 'العينة المجهولة (Unknown)', en: 'Unknown Sample (?)' },
      shortLabel: { ar: 'مجهول ?', en: 'Unknown ?' },
      capColor: '#d97706',
    },
  ];
}

export function generateRandomUnknownConcentration(rng: () => number = Math.random): number {
  const raw = 7.5 + rng() * (18.5 - 7.5);
  return Number(raw.toFixed(1));
}

export function createInitialUvVisState(
  unknownTrueConcUgMl: number = generateRandomUnknownConcentration()
): UvVisSimulationState {
  const clampedUnknown = Number(
    Math.max(7.5, Math.min(18.5, unknownTrueConcUgMl)).toFixed(1)
  );
  return {
    scene: 'setup',
    unknownTrueConcUgMl: clampedUnknown,
    wavelengthNm: 280,
    lidClosed: false,
    cradleCuvetteId: 'blank',
    holderCuvetteId: null,
    wipeProgress: {
      blank: 0,
      'std-5': 0,
      'std-10': 0,
      'std-15': 0,
      'std-20': 0,
      unknown: 0,
    },
    isBlanked: false,
    blankWavelengthNm: null,
    readings: {},
    lastLcdAbsorbance: null,
    lastStrayLightAlarm: false,
    strayLightAttempts: 0,
    submittedUnknownConcUgMl: null,
  };
}

export function clampWavelengthNm(nm: number): number {
  return Math.max(UV_VIS_MIN_NM, Math.min(UV_VIS_MAX_NM, Math.round(nm)));
}

export function isWavelengthAtPeak(nm: number): boolean {
  return Math.abs(nm - UV_VIS_LAMBDA_MAX_NM) <= UV_VIS_LAMBDA_TOLERANCE_NM;
}

export function isCuvetteWiped(
  wipeProgress: Record<UvVisCuvetteId, number>,
  id: UvVisCuvetteId
): boolean {
  return (wipeProgress[id] ?? 0) >= 100;
}

/**
 * Relative molar absorptivity profile of Paracetamol around λmax = 243 nm.
 * Returns 1.0 at 243 nm and drops sharply at 210 nm or 280 nm.
 */
export function computeParacetamolSensitivity(wavelengthNm: number): number {
  const delta = wavelengthNm - UV_VIS_LAMBDA_MAX_NM;
  const gaussian = Math.exp(-(delta * delta) / (2 * 14 * 14));
  return Number((0.08 + 0.92 * gaussian).toFixed(4));
}

/**
 * Deterministic micro-noise seeded by cuvette + wavelength so repeated reads
 * feel authentic without breaking pure test reproducibility.
 */
function deterministicMicroNoise(cuvetteId: UvVisCuvetteId, wavelengthNm: number, scale: number): number {
  let hash = wavelengthNm * 31;
  for (let i = 0; i < cuvetteId.length; i++) {
    hash = (hash * 37 + cuvetteId.charCodeAt(i)) % 9973;
  }
  const normalized = (hash / 9973) * 2 - 1; // -1 .. +1
  return normalized * scale;
}

/**
 * Computes the optical Absorbance reading for a cuvette under current instrument
 * conditions, incorporating Beer-Lambert law plus real lab mistake physics:
 * - Off-peak wavelength drops sensitivity and introduces slight curvature/noise
 * - Unwiped cuvette adds +0.180 Abs fingerprint scattering error
 * - Unblanked instrument adds +0.120 Abs solvent/baseline offset
 * - Open compartment lid injects severe Ambient Stray Light error
 */
export function simulateUvVisMeasurement(
  state: UvVisSimulationState,
  cuvetteId: UvVisCuvetteId
): UvVisReading {
  const specs = buildCuvetteSpecs(state.unknownTrueConcUgMl);
  const spec = specs.find((c) => c.id === cuvetteId) ?? specs[0];
  const sensitivity = computeParacetamolSensitivity(state.wavelengthNm);
  const wiped = isCuvetteWiped(state.wipeProgress, cuvetteId);
  const offPeakError = !isWavelengthAtPeak(state.wavelengthNm);
  const smudgeError = !wiped;
  const strayLightError = !state.lidClosed;

  // Base Beer-Lambert absorbance: A = k * S(λ) * b * c
  let abs =
    PARACETAMOL_SLOPE_AT_PEAK *
    sensitivity *
    UV_VIS_PATH_LENGTH_CM *
    spec.concentrationUgMl;

  // Off-peak steep spectral shoulder introduces Beer-Lambert polychromatic non-linearity
  if (offPeakError && spec.concentrationUgMl > 0) {
    const offRatio = Math.min(1, Math.abs(state.wavelengthNm - UV_VIS_LAMBDA_MAX_NM) / 40);
    const nonLinearDrop =
      offRatio * 0.0022 * spec.concentrationUgMl * spec.concentrationUgMl;
    abs = Math.max(0.005, abs - nonLinearDrop);
    abs += deterministicMicroNoise(cuvetteId, state.wavelengthNm, 0.022 * offRatio);
  } else if (spec.concentrationUgMl > 0) {
    // Realistic ±0.002 Abs photometric repeatability at peak
    abs += deterministicMicroNoise(cuvetteId, state.wavelengthNm, 0.002);
  }

  // Skipped ZERO / BLANK adds +0.120 Abs baseline offset
  if (!state.isBlanked) {
    abs += UNBLANKED_BASELINE_OFFSET_ABS;
  }

  // Unwiped optical face adds +0.180 Abs fingerprint scattering offset
  if (smudgeError) {
    abs += SMUDGE_SCATTER_OFFSET_ABS + Math.abs(deterministicMicroNoise(cuvetteId, state.wavelengthNm, 0.015));
  }

  // Open compartment lid floods photodiode with ambient stray light (apparent negative transmittance distortion)
  if (strayLightError) {
    const strayDrop = 0.28 + Math.abs(deterministicMicroNoise(cuvetteId, state.wavelengthNm, 0.09));
    abs = Math.max(0.004, abs * 0.42 - strayDrop * 0.35 + 0.06);
  }

  return {
    cuvetteId,
    concentrationUgMl: spec.concentrationUgMl,
    absorbance: Number(Math.max(0, abs).toFixed(3)),
    wavelengthNm: state.wavelengthNm,
    wiped,
    lidClosed: state.lidClosed,
    blankedAtMeasurement: state.isBlanked,
    strayLightError,
    smudgeError,
    offPeakError,
  };
}

/**
 * Performs ZERO / BLANK calibration on the spectrophotometer.
 * Requires the Blank cuvette in the holder with lid closed for a clean 0.000 Abs zero.
 */
export function performBlankCalibration(state: UvVisSimulationState): {
  nextState: UvVisSimulationState;
  status: 'ok' | 'need_blank_cuvette' | 'lid_open' | 'unwiped_warning';
} {
  if (state.holderCuvetteId !== 'blank') {
    return { nextState: state, status: 'need_blank_cuvette' };
  }
  if (!state.lidClosed) {
    return {
      nextState: {
        ...state,
        lastStrayLightAlarm: true,
        strayLightAttempts: state.strayLightAttempts + 1,
      },
      status: 'lid_open',
    };
  }
  const blankWiped = isCuvetteWiped(state.wipeProgress, 'blank');
  const nextState: UvVisSimulationState = {
    ...state,
    isBlanked: true,
    blankWavelengthNm: state.wavelengthNm,
    lastLcdAbsorbance: 0.0,
    lastStrayLightAlarm: false,
  };
  return {
    nextState,
    status: blankWiped ? 'ok' : 'unwiped_warning',
  };
}

/**
 * Ordinary Least Squares linear regression (A = m*c + b) across measured standard solutions.
 */
export function computeLinearRegression(
  standardReadings: readonly UvVisReading[]
): UvVisRegressionResult {
  const pts = standardReadings.filter((r) => r.cuvetteId !== 'blank' && r.cuvetteId !== 'unknown');
  const n = pts.length;
  if (n < 2) {
    return { count: n, slope: 0, intercept: 0, rSquared: 0, valid: false };
  }

  let sumX = 0;
  let sumY = 0;
  for (const p of pts) {
    sumX += p.concentrationUgMl;
    sumY += p.absorbance;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let ssXX = 0;
  let ssXY = 0;
  let ssYY = 0;
  for (const p of pts) {
    const dx = p.concentrationUgMl - meanX;
    const dy = p.absorbance - meanY;
    ssXX += dx * dx;
    ssXY += dx * dy;
    ssYY += dy * dy;
  }

  if (ssXX <= 1e-12) {
    return { count: n, slope: 0, intercept: meanY, rSquared: 0, valid: false };
  }

  const slope = ssXY / ssXX;
  const intercept = meanY - slope * meanX;

  let ssRes = 0;
  for (const p of pts) {
    const predicted = slope * p.concentrationUgMl + intercept;
    const err = p.absorbance - predicted;
    ssRes += err * err;
  }

  const rSquared =
    ssYY <= 1e-12 ? 0 : Math.max(0, Math.min(1, 1 - ssRes / ssYY));

  return {
    count: n,
    slope: Number(slope.toFixed(4)),
    intercept: Number(intercept.toFixed(4)),
    rSquared: Number(rSquared.toFixed(4)),
    valid: slope > 0.0005,
  };
}

export function getStandardReadings(state: UvVisSimulationState): UvVisReading[] {
  const list: UvVisReading[] = [];
  for (const id of STANDARD_CUVETTE_IDS) {
    const r = state.readings[id];
    if (r) list.push(r);
  }
  return list;
}

/**
 * Computes unknown concentration from the user's calibration curve:
 * C_unknown = (A_unknown - b) / m
 */
export function computeUnknownConcentrationFromCurve(
  unknownAbsorbance: number,
  regression: UvVisRegressionResult
): number | null {
  if (!regression.valid || Math.abs(regression.slope) < 0.0005) {
    return null;
  }
  const c = (unknownAbsorbance - regression.intercept) / regression.slope;
  if (!Number.isFinite(c)) return null;
  return Number(Math.max(0, c).toFixed(2));
}

/**
 * Evaluates the complete UV-Vis spectrophotometry run against Beer-Lambert & QC SOP criteria.
 */
export function evaluateUvVisRun(state: UvVisSimulationState): UvVisEvaluationResult {
  const stdReadings = getStandardReadings(state);
  const regression = computeLinearRegression(stdReadings);
  const unknownReading = state.readings.unknown ?? null;

  const autoCalc =
    unknownReading !== null
      ? computeUnknownConcentrationFromCurve(unknownReading.absorbance, regression)
      : null;
  const calculatedConcUgMl = state.submittedUnknownConcUgMl ?? autoCalc;

  const allMeasured: UvVisReading[] = [
    ...stdReadings,
    ...(unknownReading ? [unknownReading] : []),
  ];

  const wavelengthOk =
    allMeasured.length > 0 &&
    allMeasured.every((r) => isWavelengthAtPeak(r.wavelengthNm));

  const blankedOk =
    state.isBlanked &&
    allMeasured.length > 0 &&
    allMeasured.every((r) => r.blankedAtMeasurement);

  const wipingOk =
    allMeasured.length > 0 &&
    allMeasured.every((r) => r.wiped) &&
    (!state.isBlanked || isCuvetteWiped(state.wipeProgress, 'blank'));

  const lidClosureOk =
    allMeasured.length > 0 &&
    allMeasured.every((r) => r.lidClosed && !r.strayLightError);

  const linearityOk =
    stdReadings.length === 4 &&
    regression.valid &&
    regression.rSquared >= TARGET_R_SQUARED_MIN &&
    Math.abs(regression.intercept) <= 0.05;

  const percentError =
    calculatedConcUgMl !== null && state.unknownTrueConcUgMl > 0
      ? Number(
          (
            (Math.abs(calculatedConcUgMl - state.unknownTrueConcUgMl) /
              state.unknownTrueConcUgMl) *
            100
          ).toFixed(2)
        )
      : null;

  const quantificationOk =
    percentError !== null && percentError <= TARGET_CONC_ERROR_PCT_MAX;

  // Weighted scientific scoring (0..100%)
  let score = 0;
  // 1. Wavelength λmax (15 pts)
  if (wavelengthOk) score += 15;
  else if (allMeasured.some((r) => isWavelengthAtPeak(r.wavelengthNm))) score += 6;

  // 2. Blank Zeroing (15 pts)
  if (blankedOk) score += 15;
  else if (state.isBlanked) score += 6;

  // 3. Cuvette Wiping (15 pts)
  if (wipingOk) score += 15;
  else if (allMeasured.length > 0) {
    const cleanRatio = allMeasured.filter((r) => r.wiped).length / allMeasured.length;
    score += Math.round(cleanRatio * 10);
  }

  // 4. Lid Closure / Stray Light Prevention (15 pts)
  if (lidClosureOk) score += 15;
  else if (allMeasured.length > 0) {
    const closedRatio = allMeasured.filter((r) => r.lidClosed).length / allMeasured.length;
    score += Math.round(closedRatio * 8);
  }

  // 5. Calibration Linearity R² & 4 Standards (20 pts)
  if (stdReadings.length === 4) {
    if (regression.rSquared >= 0.995) score += 20;
    else if (regression.rSquared >= 0.98) score += 14;
    else if (regression.rSquared >= 0.94) score += 8;
    else score += 4;
  } else {
    score += Math.round((stdReadings.length / 4) * 10);
  }

  // 6. Unknown Concentration Accuracy (20 pts)
  if (percentError !== null) {
    if (percentError <= 2.5) score += 20;
    else if (percentError <= 5.0) score += 17;
    else if (percentError <= 10.0) score += 11;
    else if (percentError <= 20.0) score += 6;
    else score += 2;
  }

  const accuracyScore = Math.max(0, Math.min(100, Math.round(score)));
  const passed =
    accuracyScore >= 80 &&
    stdReadings.length === 4 &&
    unknownReading !== null &&
    quantificationOk &&
    lidClosureOk;

  const diagnoses: UvVisDiagnosis[] = [];

  if (wavelengthOk) {
    diagnoses.push({
      id: 'lambda-ok',
      severity: 'success',
      title: {
        ar: 'ضبط دقيق للطول الموجي الأعظم (λmax = 243 nm)',
        en: 'Exact λmax Wavelength Calibration (243 nm)',
      },
      body: {
        ar: 'القياس عند ذروة امتصاص الباراسيتامول حقّق أعلى حساسية وميل خطي مستقر وفق قانون بير-لامبرت.',
        en: 'Measuring at Paracetamol peak absorption maximized sensitivity and produced a stable Beer-Lambert slope.',
      },
    });
  } else {
    diagnoses.push({
      id: 'lambda-err',
      severity: 'error',
      title: {
        ar: `قياس خارج ذروة الامتصاص (λ ≠ 243 nm)`,
        en: 'Off-Peak Wavelength Measurement (λ ≠ 243 nm)',
      },
      body: {
        ar: 'الابتعاد عن الطول الموجي الأعظم 243 nm خفّض الامتصاصية بشكل حاد وأضعف الميل الخطي لمنحنى المعايرة.',
        en: 'Measuring away from Paracetamol λmax (243 nm) sharply reduced molar absorptivity and degraded linearity.',
      },
    });
  }

  if (!blankedOk) {
    diagnoses.push({
      id: 'blank-err',
      severity: 'error',
      title: {
        ar: 'انزياح خط الأساس بسبب تخطي التصفير (ZERO / BLANK)',
        en: 'Baseline Offset From Skipped Blank Zeroing',
      },
      body: {
        ar: 'عدم تصفير المطياف بالمحلول المرجعي أضاف إزاحة +0.120 Abs على القراءات وأثّر على نقطة التقاطع (Intercept).',
        en: 'Skipping ZERO / BLANK left a +0.120 Abs solvent baseline offset across readings, shifting the intercept.',
      },
    });
  }

  if (!wipingOk) {
    diagnoses.push({
      id: 'smudge-err',
      severity: 'warning',
      title: {
        ar: 'تشتت ضوئي بسبب بصمات على الكيوفيت (+0.18 Abs)',
        en: 'Fingerprint Scattering Error on Unwiped Cuvette (+0.18 Abs)',
      },
      body: {
        ar: 'بعض القياسات أُخذت دون مسح الأوجه الشفافة بورق العدسات، مما سبّب تشتتاً ضوئياً وإزاحة +0.18 Abs.',
        en: 'One or more cuvettes were measured without wiping clear optical faces with lens tissue, adding +0.18 Abs scatter.',
      },
    });
  }

  if (!lidClosureOk) {
    diagnoses.push({
      id: 'stray-err',
      severity: 'error',
      title: {
        ar: 'خطأ الضوء الشارد المحيطي (Ambient Stray Light)',
        en: 'Ambient Stray Light Error (Compartment Lid Open)',
      },
      body: {
        ar: 'ترك غطاء حجرة العينة مفتوحاً سمح لضوء المختبر بالوصول إلى الكاشف وإفساد قراءة الامتصاصية.',
        en: 'Measuring with the sample compartment lid open flooded the detector with room light and corrupted absorbance.',
      },
    });
  }

  if (linearityOk && quantificationOk && blankedOk && wipingOk && lidClosureOk && wavelengthOk) {
    diagnoses.push({
      id: 'perfect-quant',
      severity: 'success',
      title: {
        ar: `تقدير كمي ممتاز للعينة المجهولة (R² = ${regression.rSquared.toFixed(4)})`,
        en: `High-Precision Unknown Quantification (R² = ${regression.rSquared.toFixed(4)})`,
      },
      body: {
        ar: `تم حساب تركيز العينة بدقة عالية (${calculatedConcUgMl} µg/mL مقابل الحقيقي ${state.unknownTrueConcUgMl} µg/mL، نسبة خطأ ${percentError}%).`,
        en: `Unknown quantified cleanly (${calculatedConcUgMl} µg/mL vs. true ${state.unknownTrueConcUgMl} µg/mL, ${percentError}% error).`,
      },
    });
  } else if (!quantificationOk && unknownReading) {
    diagnoses.push({
      id: 'quant-err',
      severity: 'warning',
      title: {
        ar: `انحراف في تركيز العينة المجهولة (${percentError ?? '—'}%)`,
        en: `Unknown Concentration Deviation (${percentError ?? '—'}%)`,
      },
      body: {
        ar: 'تأكد من استكمال المحاليل القياسية الأربعة بدقة عند 243 nm وتصفير Blank ومسح الكيوفيت للحصول على خطأ ≤ 5%.',
        en: 'Ensure all 4 standards are measured cleanly at 243 nm after blanking and wiping to achieve ≤ 5% quantification error.',
      },
    });
  }

  return {
    accuracyScore,
    passed,
    trueConcUgMl: state.unknownTrueConcUgMl,
    calculatedConcUgMl,
    percentError,
    regression,
    sop: {
      wavelengthOk,
      blankedOk,
      wipingOk,
      lidClosureOk,
      linearityOk,
      quantificationOk,
    },
    diagnoses,
  };
}

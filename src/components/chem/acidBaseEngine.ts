import type { LocalizedText } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';

export const KW_25C = 1.0e-14;
export const ANALYTE_VOLUME_ML = 25.0; // Exact 25.00 mL HCl
export const BURETTE_MAX_ML = 50.0;
export const TEMPERATURE_C = 25.0;
export const QC_CONC_TOLERANCE_PCT = 1.5;

export const TRAINING_CA_M = 0.1; // 0.1000 M HCl
export const TRAINING_CB_M = 0.1; // 0.1000 M NaOH
export const TRAINING_BUBBLE_ML = 0.65;

export const EXAM_CA_MIN_M = 0.072;
export const EXAM_CA_MAX_M = 0.128;
export const EXAM_CA_STEP_M = 0.002;
export const EXAM_CB_OPTIONS: readonly number[] = [0.095, 0.1, 0.105];

export const RINSE_DILUTION_FACTOR = 0.975; // 2.5% dilution from residual water droplets
export const FUNNEL_DRIP_DRIFT_ML = 0.15;
export const UNCALIBRATED_PH_SLOPE = 0.92;
export const UNCALIBRATED_PH_OFFSET = 0.35;
export const STIRRER_OFF_SPIKE_PH = 0.8;

export type AcidBaseSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type StopcockMode = 'closed' | 'drop' | 'medium' | 'fast';
export type ProbeLocation = 'stand' | 'dh2o' | 'buf7' | 'buf4' | 'flask';
export type TitrationErrorCode =
  | 'SKIPPED_RINSE'
  | 'TIP_AIR_BUBBLE'
  | 'FUNNEL_LEFT_ON'
  | 'PARALLAX_ERROR'
  | 'UNCALIBRATED_PH'
  | 'MISSING_INDICATOR'
  | 'STIRRER_OFF'
  | 'ENDPOINT_OVERSHOOT'
  | 'ENDPOINT_UNDERSHOOT';

export interface LoggedPoint {
  id: number;
  vReadMl: number;
  vTrueMl: number;
  phDisplayed: number;
  phTrue: number;
  mvDisplayed: number;
  timestampMs: number;
}

export interface TitrationErrorEntry {
  code: TitrationErrorCode;
  severity: 'minor' | 'major' | 'critical';
  impactPct: number;
  valueText: string;
  title: LocalizedText;
  whatWentWrong: LocalizedText;
  whyThisHappened: LocalizedText;
  whatIsCorrect: LocalizedText;
}

export interface AcidBaseTitrationState {
  mode: LabMode;
  scene: AcidBaseSceneId;

  // Randomized / Training concentrations
  caTrueM: number; // Unknown HCl molarity
  cbLabelM: number; // Bottle label NaOH molarity
  bubbleCapacityMl: number; // 0.65 mL training, 0.50–0.85 mL exam

  // Scene 1: Burette Prep & 2-Point pH Meter Calibration
  buretteRinsed: boolean;
  buretteFilled: boolean;
  buretteFillPct: number; // 0..100 (100 = slightly above 0.00 mL)
  funnelSeated: boolean;
  bubbleRemainingMl: number; // Starts at bubbleCapacityMl; 0 when purged
  viLocked: boolean;
  viEyeOffsetMl: number; // -0.35 .. +0.35 mL parallax shift at lock
  viRecordedMl: number; // Reading locked at start (nominal 0.00 mL)

  // pH Probe Calibration
  probeLocation: ProbeLocation;
  rinsedBeforeBuf7: boolean;
  dippedBuf7: boolean;
  rinsedBetweenBuffers: boolean;
  dippedBuf4: boolean;
  phCalibrated: boolean;

  // Scene 2: Flask Prep, Indicator & Stirrer
  hclPipettedMl: number; // 0..25.00 mL
  indicatorDrops: number; // 0..3+
  flaskOnStirrer: boolean;
  stirrerRpm: number; // 0..800 (target >= 250)

  // Scene 3: Live Titration
  stopcockAngleDeg: number; // 0 (closed) .. 90 (wide open)
  volumeDispensedApparentMl: number; // Meniscus drop relative to V_i
  volumeTrueAddedMl: number; // True NaOH reaching flask (excludes unpurged bubble)
  funnelDripApplied: boolean;
  transientSpikePh: number; // Localized +0.8 spike if stirrer RPM = 0
  vfLocked: boolean;
  vfEyeOffsetMl: number;
  vfRecordedMl: number;
  logPoints: LoggedPoint[];

  // Error tracking (silently logged in Exam Mode)
  stirrerOffDropCount: number;
  peakPhTrue: number;

  // Scene 4: Student Analytical Inputs & Submission
  inputVeqStr: string;
  inputHclConcStr: string;
  inputPhEqStr: string;
  submitted: boolean;
}

export interface AcidBaseEvaluationResult {
  vEqTrueMl: number;
  vAddedRecordedMl: number;
  caTrueM: number;
  caCalculatedM: number;
  concErrorPct: number;
  endpointClass: 'ideal_pale_pink' | 'slight_blush' | 'dark_pink' | 'excess_fuchsia' | 'under_titrated' | 'no_indicator';
  bubbleLostMl: number;
  rinseErrorPct: number;
  parallaxTotalMl: number;
  overshootMl: number;
  passed: boolean;
  score: number;
  findings: TitrationErrorEntry[];
}

export interface PhenolphthaleinAppearance {
  opacity: number;
  fillHex: string;
  labelAr: string;
  labelEn: string;
  stateId: 'colorless' | 'pale_blush' | 'ideal_pale_pink' | 'dark_pink' | 'excess_fuchsia';
}

export interface DerivativePoint {
  vMidMl: number;
  dpHdV: number;
  phMid: number;
}

function roundTo(val: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

/**
 * Generates deterministic or randomized Exam parameters keeping V_eq comfortably inside [17.14, 33.68] mL.
 */
export function pickExamParameters(rng: () => number = Math.random): {
  caTrueM: number;
  cbLabelM: number;
  bubbleCapacityMl: number;
} {
  const steps = Math.round((EXAM_CA_MAX_M - EXAM_CA_MIN_M) / EXAM_CA_STEP_M);
  const caIdx = Math.floor(rng() * (steps + 1));
  const caTrueM = roundTo(EXAM_CA_MIN_M + caIdx * EXAM_CA_STEP_M, 4);
  const cbLabelM = EXAM_CB_OPTIONS[Math.floor(rng() * EXAM_CB_OPTIONS.length)];
  const bubbleCapacityMl = roundTo(0.5 + rng() * 0.35, 2);
  return { caTrueM, cbLabelM, bubbleCapacityMl };
}

export function createInitialAcidBaseState(
  mode: LabMode = 'training',
  rng: () => number = Math.random
): AcidBaseTitrationState {
  const params =
    mode === 'exam'
      ? pickExamParameters(rng)
      : {
          caTrueM: TRAINING_CA_M,
          cbLabelM: TRAINING_CB_M,
          bubbleCapacityMl: TRAINING_BUBBLE_ML,
        };

  return {
    mode,
    scene: 'scene1',
    caTrueM: params.caTrueM,
    cbLabelM: params.cbLabelM,
    bubbleCapacityMl: params.bubbleCapacityMl,

    buretteRinsed: false,
    buretteFilled: false,
    buretteFillPct: 0,
    funnelSeated: true,
    bubbleRemainingMl: params.bubbleCapacityMl,
    viLocked: false,
    viEyeOffsetMl: 0.25, // Starts slightly off-eye-level to teach dragging the loupe!
    viRecordedMl: 0,

    probeLocation: 'stand',
    rinsedBeforeBuf7: false,
    dippedBuf7: false,
    rinsedBetweenBuffers: false,
    dippedBuf4: false,
    phCalibrated: false,

    hclPipettedMl: 0,
    indicatorDrops: 0,
    flaskOnStirrer: false,
    stirrerRpm: 0,

    stopcockAngleDeg: 0,
    volumeDispensedApparentMl: 0,
    volumeTrueAddedMl: 0,
    funnelDripApplied: false,
    transientSpikePh: 0,
    vfLocked: false,
    vfEyeOffsetMl: -0.22,
    vfRecordedMl: 0,
    logPoints: [],

    stirrerOffDropCount: 0,
    peakPhTrue: 1.0,

    inputVeqStr: '',
    inputHclConcStr: '',
    inputPhEqStr: '',
    submitted: false,
  };
}

/**
 * Exact numerically stable strong-acid / strong-base pH (HCl vs NaOH at 25.0 °C, Kw = 1.00e-14).
 * Zero discontinuities or NaN spikes right at equivalence.
 */
export function computeExactStrongAcidBasePh(
  caM: number,
  cbEffM: number,
  vaMl: number,
  vTrueAddedMl: number
): number {
  const safeVa = Math.max(0.01, vaMl);
  const safeVadd = Math.max(0, vTrueAddedMl);
  const na = caM * safeVa; // mmol H+
  const nb = cbEffM * safeVadd; // mmol OH-
  const vTot = safeVa + safeVadd;
  const cNet = (na - nb) / vTot; // mol/L excess acid (>0) or base (<0)

  let ph: number;
  if (cNet >= 0) {
    const hPlus = (cNet + Math.sqrt(cNet * cNet + 4 * KW_25C)) / 2;
    ph = -Math.log10(Math.max(1e-16, hPlus));
  } else {
    const ohMinus = (-cNet + Math.sqrt(cNet * cNet + 4 * KW_25C)) / 2;
    ph = 14.0 + Math.log10(Math.max(1e-16, ohMinus));
  }
  return roundTo(Math.max(0, Math.min(14, ph)), 2);
}

/**
 * Effective NaOH concentration inside the burette accounting for skipped rinse water dilution.
 */
export function getEffectiveCbM(state: Pick<AcidBaseTitrationState, 'cbLabelM' | 'buretteRinsed'>): number {
  return state.buretteRinsed ? state.cbLabelM : state.cbLabelM * RINSE_DILUTION_FACTOR;
}

/**
 * True theoretical equivalence volume (assuming properly rinsed titrant and zero bubble).
 */
export function getTrueEquivalenceVolumeMl(
  caTrueM: number,
  cbLabelM: number,
  vaMl: number = ANALYTE_VOLUME_ML
): number {
  return roundTo((caTrueM * vaMl) / cbLabelM, 2);
}

/**
 * Displayed pH meter reading including uncalibrated Nernst slope/offset drift and stirrer-off spike.
 */
export function getDisplayedPh(
  phTrue: number,
  phCalibrated: boolean,
  transientSpikePh = 0
): number {
  const calibratedOrDrifted = phCalibrated
    ? phTrue
    : 7.0 + UNCALIBRATED_PH_SLOPE * (phTrue - 7.0) + UNCALIBRATED_PH_OFFSET;
  return roundTo(Math.max(0, Math.min(14, calibratedOrDrifted + transientSpikePh)), 2);
}

/**
 * Nernst electrode potential in mV at 25.0 °C (~59.16 mV per pH unit, 0 mV at pH 7.00).
 */
export function phToMillivolts(ph: number): number {
  return Math.round((7.0 - ph) * 59.16);
}

/**
 * Maps stopcock angle (0..90°) into discrete physical flow mode and mL/s rate.
 */
export function getStopcockMode(angleDeg: number): StopcockMode {
  const a = Math.max(0, Math.min(90, angleDeg));
  if (a < 10) return 'closed';
  if (a < 38) return 'drop';
  if (a < 68) return 'medium';
  return 'fast';
}

export function getStopcockRateMlPerSec(angleDeg: number): number {
  const mode = getStopcockMode(angleDeg);
  if (mode === 'closed') return 0;
  if (mode === 'drop') return 0.12; // Discrete visible drops (~2.4 drops/s = ~0.12 mL/s)
  if (mode === 'medium') return 0.35;
  return 1.5;
}

/**
 * Advances burette dispensing smoothly over dt (or a single 0.05 mL tap drop).
 * Accounts for unpurged tip air bubble: first dispensed apparent mL fills the void with ZERO NaOH reaching flask!
 */
export function stepDispenseVolume(
  state: AcidBaseTitrationState,
  deltaApparentMl: number
): AcidBaseTitrationState {
  if (deltaApparentMl <= 0) return state;
  const maxRemaining = Math.max(0, BURETTE_MAX_ML - state.volumeDispensedApparentMl);
  const actualApparent = Math.min(maxRemaining, deltaApparentMl);
  if (actualApparent <= 0) return state;

  const bubbleConsumed = Math.min(state.bubbleRemainingMl, actualApparent);
  const nextBubble = roundTo(Math.max(0, state.bubbleRemainingMl - bubbleConsumed), 3);
  const liquidDelivered = actualApparent - bubbleConsumed;

  const nextApparent = roundTo(state.volumeDispensedApparentMl + actualApparent, 2);
  const nextTrue = roundTo(state.volumeTrueAddedMl + liquidDelivered, 2);

  const cbEff = getEffectiveCbM(state);
  const phTrue = computeExactStrongAcidBasePh(state.caTrueM, cbEff, ANALYTE_VOLUME_ML, nextTrue);
  const spike = state.stirrerRpm < 150 && liquidDelivered > 0 ? STIRRER_OFF_SPIKE_PH : 0;
  const nextDropCount =
    state.stirrerRpm < 150 && liquidDelivered > 0
      ? state.stirrerOffDropCount + 1
      : state.stirrerOffDropCount;

  return {
    ...state,
    bubbleRemainingMl: nextBubble,
    volumeDispensedApparentMl: nextApparent,
    volumeTrueAddedMl: nextTrue,
    transientSpikePh: Math.max(state.transientSpikePh, spike),
    stirrerOffDropCount: nextDropCount,
    peakPhTrue: Math.max(state.peakPhTrue, phTrue),
  };
}

/**
 * Authentic Phenolphthalein color ramp (pH 8.2 – 10.0+).
 * Returns opacity 0 if no indicator drops were added.
 */
export function getPhenolphthaleinAppearance(
  phTrue: number,
  indicatorDrops: number
): PhenolphthaleinAppearance {
  if (indicatorDrops <= 0 || phTrue < 8.2) {
    return {
      opacity: 0,
      fillHex: '#EC4899',
      labelAr: 'عديم اللون',
      labelEn: 'Colorless',
      stateId: 'colorless',
    };
  }
  if (phTrue < 9.2) {
    const t = (phTrue - 8.2) / 1.0;
    return {
      opacity: roundTo(0.12 + t * 0.16, 2),
      fillHex: '#F9A8D4',
      labelAr: 'احمرار طفيف جداً',
      labelEn: 'Pale Blush',
      stateId: 'pale_blush',
    };
  }
  if (phTrue <= 10.1) {
    const t = (phTrue - 9.2) / 0.9;
    return {
      opacity: roundTo(0.3 + t * 0.18, 2),
      fillHex: '#F472B6',
      labelAr: 'وردي باهت صحيح',
      labelEn: 'Ideal Faint Pale Pink',
      stateId: 'ideal_pale_pink',
    };
  }
  if (phTrue <= 10.8) {
    const t = (phTrue - 10.1) / 0.7;
    return {
      opacity: roundTo(0.55 + t * 0.23, 2),
      fillHex: '#EC4899',
      labelAr: 'وردي داكن (تحذير تجاوز)',
      labelEn: 'Dark Pink (Near Overshoot)',
      stateId: 'dark_pink',
    };
  }
  const t = Math.min(1, (phTrue - 10.8) / 1.5);
  return {
    opacity: roundTo(0.85 + t * 0.11, 2),
    fillHex: '#DB2777',
    labelAr: 'فوشي زائد — تجاوز نقطة النهاية',
    labelEn: 'Excess Fuchsia — Overshot',
    stateId: 'excess_fuchsia',
  };
}

/**
 * Generates theoretical curve points (0..50 mL) for reference chart overlay.
 */
export function buildTheoreticalCurve(
  caM: number,
  cbM: number,
  vaMl: number = ANALYTE_VOLUME_ML
): Array<{ vMl: number; ph: number }> {
  const vEq = (caM * vaMl) / cbM;
  const pts: number[] = [];
  for (let v = 0; v <= 50; v += 1.0) pts.push(roundTo(v, 2));
  // Dense sampling around equivalence cliff
  for (let dv = -2.0; dv <= 2.0; dv += 0.2) {
    const v = roundTo(vEq + dv, 2);
    if (v >= 0 && v <= 50) pts.push(v);
  }
  for (const dv of [-0.1, -0.05, -0.02, 0, 0.02, 0.05, 0.1]) {
    const v = roundTo(vEq + dv, 2);
    if (v >= 0 && v <= 50) pts.push(v);
  }
  const unique = Array.from(new Set(pts)).sort((a, b) => a - b);
  return unique.map((vMl) => ({
    vMl,
    ph: computeExactStrongAcidBasePh(caM, cbM, vaMl, vMl),
  }));
}

/**
 * Computes first-derivative ΔpH / ΔV from sorted (V, pH) curve points.
 */
export function computeFirstDerivativeCurve(
  points: ReadonlyArray<{ vMl: number; ph: number }>
): DerivativePoint[] {
  const sorted = [...points].sort((a, b) => a.vMl - b.vMl);
  const out: DerivativePoint[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const dv = sorted[i].vMl - sorted[i - 1].vMl;
    if (dv < 0.02) continue;
    const dph = Math.abs(sorted[i].ph - sorted[i - 1].ph);
    out.push({
      vMidMl: roundTo((sorted[i].vMl + sorted[i - 1].vMl) / 2, 2),
      dpHdV: roundTo(Math.min(80, dph / dv), 2),
      phMid: roundTo((sorted[i].ph + sorted[i - 1].ph) / 2, 2),
    });
  }
  return out;
}

/**
 * Evaluates full titration run (QC ±1.5% tolerance + quantitative autopsy of every procedural error).
 */
export function evaluateAcidBaseRun(state: AcidBaseTitrationState): AcidBaseEvaluationResult {
  const vEqTrueMl = getTrueEquivalenceVolumeMl(state.caTrueM, state.cbLabelM, ANALYTE_VOLUME_ML);
  const cbEff = getEffectiveCbM(state);
  const phTrueFinal = computeExactStrongAcidBasePh(
    state.caTrueM,
    cbEff,
    ANALYTE_VOLUME_ML,
    state.volumeTrueAddedMl
  );

  // Recorded net volume delivered from meniscus lock readings (or current apparent reading)
  const vAddedRecordedMl = state.vfLocked
    ? roundTo(Math.max(0, state.vfRecordedMl - state.viRecordedMl), 2)
    : roundTo(
        Math.max(0, state.volumeDispensedApparentMl + state.vfEyeOffsetMl - state.viEyeOffsetMl),
        2
      );

  const caCalculatedM = roundTo((state.cbLabelM * vAddedRecordedMl) / ANALYTE_VOLUME_ML, 4);
  const concErrorPct = roundTo(((caCalculatedM - state.caTrueM) / state.caTrueM) * 100, 2);

  const bubbleLostMl = roundTo(
    Math.max(0, state.bubbleCapacityMl - state.bubbleRemainingMl) > 0 && state.volumeTrueAddedMl < state.volumeDispensedApparentMl
      ? state.volumeDispensedApparentMl - state.volumeTrueAddedMl
      : 0,
    2
  );
  const rinseErrorPct = state.buretteRinsed ? 0 : roundTo((1 / RINSE_DILUTION_FACTOR - 1) * 100, 2);
  const parallaxTotalMl = roundTo(Math.abs(state.viEyeOffsetMl) + Math.abs(state.vfEyeOffsetMl), 2);
  const overshootMl = roundTo(Math.max(0, state.volumeTrueAddedMl - vEqTrueMl), 2);

  const findings: TitrationErrorEntry[] = [];

  if (!state.buretteRinsed) {
    findings.push({
      code: 'SKIPPED_RINSE',
      severity: 'major',
      impactPct: rinseErrorPct,
      valueText: `+${rinseErrorPct.toFixed(2)}% V_eq`,
      title: {
        ar: 'عدم شطف السحاحة بمحلول NaOH',
        en: 'Skipped Burette Rinse with NaOH',
      },
      whatWentWrong: {
        ar: 'بقيت قطرات ماء داخل السحاحة فخفّفت محلول NaOH بنسبة 2.5%.',
        en: 'Residual water droplets diluted the NaOH titrant by 2.5%.',
      },
      whyThisHappened: {
        ar: 'ينخفض التركيز الفعلي لـ NaOH مما يتطلب حجماً أكبر بـ +2.56% للوصول لنقطة التكافؤ.',
        en: 'Lower effective NaOH concentration inflates required titrant volume by +2.56%.',
      },
      whatIsCorrect: {
        ar: 'اشطف السحاحة بمحلول NaOH القياسي مرتين قبل الملء.',
        en: 'Condition/rinse the burette with standardized NaOH before filling.',
      },
    });
  }

  if (bubbleLostMl >= 0.1) {
    const bubblePct = roundTo((bubbleLostMl / vEqTrueMl) * 100, 2);
    findings.push({
      code: 'TIP_AIR_BUBBLE',
      severity: 'critical',
      impactPct: bubblePct,
      valueText: `${bubbleLostMl.toFixed(2)} mL (+${bubblePct.toFixed(1)}%)`,
      title: {
        ar: 'فقاعة هواء محبوسة في طرف السحاحة',
        en: 'Trapped Air Bubble in Burette Tip',
      },
      whatWentWrong: {
        ar: `لم تُطرد فقاعة الهواء (${bubbleLostMl.toFixed(2)} mL) قبل تسجيل القراءة الابتدائية.`,
        en: `An unpurged ${bubbleLostMl.toFixed(2)} mL air pocket displaced tip volume during titration.`,
      },
      whyThisHappened: {
        ar: 'انخفض سطح السائل الظاهري لملء الفراغ الهوائي دون نزول NaOH فعلياً إلى الدورق، مما رفع [HCl] المحسوب.',
        en: 'The meniscus dropped while filling the tip void with zero NaOH delivered, overestimating [HCl].',
      },
      whatIsCorrect: {
        ar: 'افتح الصنبور فوق كأس النفايات حتى خروج الفقاعة تماماً قبل قراءة V_i.',
        en: 'Flush the stopcock over waste until the tip is completely free of air before locking V_i.',
      },
    });
  }

  if (state.funnelSeated) {
    findings.push({
      code: 'FUNNEL_LEFT_ON',
      severity: 'minor',
      impactPct: roundTo((FUNNEL_DRIP_DRIFT_ML / vEqTrueMl) * 100, 2),
      valueText: `+${FUNNEL_DRIP_DRIFT_ML.toFixed(2)} mL`,
      title: {
        ar: 'ترك القمع داخل فوهة السحاحة',
        en: 'Funnel Left Seated in Burette Mouth',
      },
      whatWentWrong: {
        ar: 'بقي القمع الزجاجي فوق السحاحة أثناء القراءة والمعايرة.',
        en: 'The filling funnel remained seated during readings and titration.',
      },
      whyThisHappened: {
        ar: 'القطرات العالقة بالقمع تنزل لاحقاً فتسبّب انحرافاً موجباً بمقدار +0.15 mL.',
        en: 'Residual drops cling to the stem and drip down later, adding ~+0.15 mL drift.',
      },
      whatIsCorrect: {
        ar: 'اسحب القمع فور الملء وقبل ضبط مستوى العين.',
        en: 'Remove the funnel immediately after filling and before reading the meniscus.',
      },
    });
  }

  if (parallaxTotalMl >= 0.12) {
    const pPct = roundTo((parallaxTotalMl / vEqTrueMl) * 100, 2);
    findings.push({
      code: 'PARALLAX_ERROR',
      severity: 'major',
      impactPct: pPct,
      valueText: `±${parallaxTotalMl.toFixed(2)} mL`,
      title: {
        ar: 'خطأ اختلاف المنظر (Parallax)',
        en: 'Meniscus Parallax Reading Error',
      },
      whatWentWrong: {
        ar: 'سُجّلت القراءة من زاوية مائلة أعلى أو أسفل مستوى قاع التقعّر.',
        en: 'At least one meniscus reading was locked above or below eye level.',
      },
      whyThisHappened: {
        ar: 'القراءة غير العمودية على التدريج تُزيح القيمة الظاهرية عن المماس الحقيقي للتقعّر.',
        en: 'Viewing obliquely shifts the apparent tangent of the curved meniscus.',
      },
      whatIsCorrect: {
        ar: 'اسحب عدسة العين لتصطف أفقياً تماماً مع قاع التقعّر قبل قفل القراءة.',
        en: 'Align the eye-level loupe directly horizontal with the bottom of the meniscus.',
      },
    });
  }

  if (!state.phCalibrated) {
    findings.push({
      code: 'UNCALIBRATED_PH',
      severity: 'major',
      impactPct: 4.5,
      valueText: 'ΔpH +0.35 / 0.92×',
      title: {
        ar: 'عدم معايرة مقياس pH',
        en: 'Uncalibrated pH Electrode',
      },
      whatWentWrong: {
        ar: 'تُرك مقياس pH دون معايرة ثنائية النقطة (pH 7.00 و pH 4.00).',
        en: 'Titration proceeded without 2-point buffer calibration (pH 7.00 & 4.00).',
      },
      whyThisHappened: {
        ar: 'ينجرف ميل نيرنست وجهد الإزاحة فيُقرأ pH 7.00 بشكل خاطئ (pH = 7.35).',
        en: 'Electrode slope/offset drift biases apparent readings (slope 0.92, offset +0.35).',
      },
      whatIsCorrect: {
        ar: 'اغمس القطب في dH₂O ثم pH 7.00 ثم pH 4.00 واضغط زر CAL على الجهاز.',
        en: 'Rinse in dH₂O, dip in pH 7.00 then pH 4.00 buffers, and tap CAL on the meter.',
      },
    });
  }

  if (state.indicatorDrops <= 0) {
    findings.push({
      code: 'MISSING_INDICATOR',
      severity: 'critical',
      impactPct: 12,
      valueText: '0 drops',
      title: {
        ar: 'نسيان مشعر الفينولفثالين',
        en: 'Missing Phenolphthalein Indicator',
      },
      whatWentWrong: {
        ar: 'لم يُضف أي مشعر لوني إلى دورق HCl قبل بدء المعايرة.',
        en: 'No phenolphthalein drops were added to the flask before titrating.',
      },
      whyThisHappened: {
        ar: 'بقي المحلول عديم اللون حتى فوق pH 11 مما يفقد التحذير البصري لنقطة النهاية.',
        en: 'The solution stays colorless even above pH 11, hiding the visual endpoint.',
      },
      whatIsCorrect: {
        ar: 'أضف 3 قطرات من الفينولفثالين إلى دورق العينة في المرحلة 2.',
        en: 'Add 3 drops of phenolphthalein indicator to the analyte flask in Scene 2.',
      },
    });
  }

  if (state.stirrerOffDropCount > 0) {
    findings.push({
      code: 'STIRRER_OFF',
      severity: 'minor',
      impactPct: 3.0,
      valueText: `${state.stirrerOffDropCount} drops`,
      title: {
        ar: 'إطفاء المحرّك المغناطيسي أثناء الإضافة',
        en: 'Magnetic Stirrer Off During Titration',
      },
      whatWentWrong: {
        ar: 'أُضيف المحلول مع RPM = 0 فتشكّلت قفزات موضعية +0.8 pH.',
        en: 'Titrant was added with RPM = 0, causing transient +0.8 pH local spikes.',
      },
      whyThisHappened: {
        ar: 'غياب التحريك يمنع التجانس السريع حول قطب pH ويزيد خطر الإيقاف المبكر.',
        en: 'Lack of mixing creates localized alkalinity around the electrode probe.',
      },
      whatIsCorrect: {
        ar: 'أدر مقبض RPM إلى 250–600 RPM لضمان دوامة خلط مستقرة.',
        en: 'Turn the physical RPM dial to 250–600 RPM for continuous vortex mixing.',
      },
    });
  }

  const indApp = getPhenolphthaleinAppearance(phTrueFinal, state.indicatorDrops);
  const endpointClass: AcidBaseEvaluationResult['endpointClass'] =
    state.indicatorDrops <= 0
      ? 'no_indicator'
      : state.volumeTrueAddedMl < vEqTrueMl - 0.15
      ? 'under_titrated'
      : phTrueFinal > 10.5 || overshootMl > 0.3
      ? 'excess_fuchsia'
      : indApp.stateId === 'dark_pink'
      ? 'dark_pink'
      : indApp.stateId === 'pale_blush'
      ? 'slight_blush'
      : 'ideal_pale_pink';

  if (endpointClass === 'excess_fuchsia') {
    findings.push({
      code: 'ENDPOINT_OVERSHOOT',
      severity: 'critical',
      impactPct: roundTo((overshootMl / vEqTrueMl) * 100, 2),
      valueText: `+${overshootMl.toFixed(2)} mL`,
      title: {
        ar: 'تجاوز نقطة النهاية (لون فوشي زائد)',
        en: 'Overshot Endpoint (Excess Fuchsia)',
      },
      whatWentWrong: {
        ar: `استمر الصب بعد الوردي الباهت بمقدار +${overshootMl.toFixed(2)} mL فبلغ pH = ${phTrueFinal.toFixed(2)}.`,
        en: `Added +${overshootMl.toFixed(2)} mL beyond equivalence (final pH ${phTrueFinal.toFixed(2)}).`,
      },
      whyThisHappened: {
        ar: 'قرب التكافؤ تقفز قطرة واحدة بـ pH من 4 إلى 10، فيؤدي الصب السريع لتلون فوشي داكن.',
        en: 'Near equivalence a single drop jumps pH from 4 to 10; fast pouring overshoots into fuchsia.',
      },
      whatIsCorrect: {
        ar: 'أبطئ الصنبور إلى قطرة-بقطرة (0.05 mL) فوق pH 3.5 وتوقف عند أول وردي باهت.',
        en: 'Slow to 0.05 mL drops past pH 3.5 and stop at the very first faint pale pink.',
      },
    });
  } else if (endpointClass === 'under_titrated') {
    const shortMl = roundTo(vEqTrueMl - state.volumeTrueAddedMl, 2);
    findings.push({
      code: 'ENDPOINT_UNDERSHOOT',
      severity: 'major',
      impactPct: roundTo((shortMl / vEqTrueMl) * 100, 2),
      valueText: `-${shortMl.toFixed(2)} mL`,
      title: {
        ar: 'إيقاف المعايرة قبل نقطة التكافؤ',
        en: 'Under-Titrated Before Equivalence',
      },
      whatWentWrong: {
        ar: `توقفت الإضافة قبل التكافؤ بـ ${shortMl.toFixed(2)} mL (pH = ${phTrueFinal.toFixed(2)}).`,
        en: `Stopped ${shortMl.toFixed(2)} mL short of equivalence (pH ${phTrueFinal.toFixed(2)}).`,
      },
      whyThisHappened: {
        ar: 'لم تتعادل كامل كمية HCl بعد، مما يعطي تركيزاً محسوباً أقل من الحقيقي.',
        en: 'Unreacted HCl remains in the flask, underestimating [HCl].',
      },
      whatIsCorrect: {
        ar: 'تابع الإضافة بقطرات دقيقة حتى أول وردي باهت ثابت أو pH ≈ 7–10.',
        en: 'Continue dropwise until the first faint pale pink persists (pH ≈ 7–10).',
      },
    });
  }

  const hasCritical = findings.some((f) => f.severity === 'critical');
  const passed =
    !hasCritical &&
    Math.abs(concErrorPct) <= QC_CONC_TOLERANCE_PCT &&
    (endpointClass === 'ideal_pale_pink' || endpointClass === 'slight_blush');

  const penalty = findings.reduce(
    (sum, f) => sum + (f.severity === 'critical' ? 20 : f.severity === 'major' ? 10 : 4),
    0
  );
  const errorPenalty = Math.min(40, Math.abs(concErrorPct) * 2.5);
  const score = passed
    ? Math.max(90, Math.round(100 - Math.abs(concErrorPct) * 4))
    : Math.max(15, Math.round(100 - penalty - errorPenalty));

  return {
    vEqTrueMl,
    vAddedRecordedMl,
    caTrueM: state.caTrueM,
    caCalculatedM,
    concErrorPct,
    endpointClass,
    bubbleLostMl,
    rinseErrorPct,
    parallaxTotalMl,
    overshootMl,
    passed,
    score,
    findings,
  };
}

/* -------------------------------------------------------------------------- */
/* Single-Source-of-Truth Ordered CueStep[] Sequence (Training Mode ONLY)     */
/* -------------------------------------------------------------------------- */

export interface AcidBaseCueAnchor {
  x: number;
  y: number;
}

export interface AcidBaseCueStep {
  stepId: string;
  isDone: (s: AcidBaseTitrationState) => boolean;
  from: AcidBaseCueAnchor;
  to: AcidBaseCueAnchor;
  actionType: 'drag' | 'tap' | 'rotate';
  instructionAr: string;
  instructionEn: string;
  labelAr: string;
  labelEn: string;
}

export function resolveAcidBaseActiveCue(
  state: AcidBaseTitrationState,
  steps: readonly AcidBaseCueStep[]
): AcidBaseCueStep | null {
  if (state.mode === 'exam' || state.scene === 'scene4') return null;
  return steps.find((st) => !st.isDone(state)) ?? null;
}

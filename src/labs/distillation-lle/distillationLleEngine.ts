/**
 * Pure chemistry & physics engine for Lab #12:
 * Fractional Distillation & Liquid-Liquid Extraction (`distillation-lle`).
 *
 * All thermodynamic and acid-base constants are typical textbook reference
 * values at 1 atm (approximate, for educational simulation).
 */

export type DistillationStage = 1 | 2 | 3 | 4 | 5;
export type LabMode = 'training' | 'exam';
export type ColumnType = 'vigreux' | 'simple';
export type SolventKind = 'etoac' | 'dcm';
export type LayerPosition = 'top' | 'bottom';
export type StopcockState = 'closed' | 'open' | 'vent';
export type HosePort = 'bottom' | 'top';
export type ReceivingFlaskSlot = 'ethanol' | 'transition' | 'water';
export type BalanceTargetKind = 'na2so4' | 'benzoic';

// ---------------------------------------------------------------------------
// Reference constants (1 atm, typical textbook values)
// ---------------------------------------------------------------------------

export const ETHANOL_BP_C = 78.4;
export const AZEOTROPE_BP_C = 78.15;
export const AZEOTROPE_WT_PCT = 95.6;
export const WATER_BP_C = 100.0;
export const ETHANOL_DENSITY_G_ML = 0.789;
export const WATER_DENSITY_G_ML = 1.0;

export const ETOAC_DENSITY_G_ML = 0.9;
export const DCM_DENSITY_G_ML = 1.33;

export const BENZOIC_ACID_PKA = 4.2;
export const NAHCO3_INITIAL_PH = 8.3;
export const NAHCO3_CONC_WV = 5.0;
export const NAHCO3_MOLAR_MASS = 84.01;
export const NAHCO3_MOLARITY_APPROX = (NAHCO3_CONC_WV * 10) / NAHCO3_MOLAR_MASS; // ~0.595 M

export const RBF_CAPACITY_ML = 100;
export const FEED_TOTAL_ML = 50;
export const DRYNESS_THRESHOLD_ML = 5.0; // <10% heel left in 50 mL feed -> dryness hazard

export const WEIGH_BOAT_TARE_OFFSET_G = 1.245; // Matches Standard A HPLC balance
export const TARGET_NA2SO4_G = 2.0;
export const NA2SO4_MIN_OPTIMAL_G = 1.5;
export const NA2SO4_MAX_OPTIMAL_G = 2.6;

export const THERMOMETER_TOLERANCE_MM = 4; // ±4 mm from lower edge of side-arm
export const OPTIMAL_ACID_PH = 2.5;
export const CO2_BLOWOUT_THRESHOLD = 3; // ≥3 shakes without venting triggers blowout

// Standard A realistic spatula step sizes
export const SPATULA_COARSE_STEP_G = 0.35;
export const SPATULA_FINE_STEP_G = 0.08;

/**
 * Distinct generic textbook dataset for Stage 5's K_D bar chart.
 * Strictly different from TRAINING_DEFAULT_CASE and every EXAM_CASE_POOL entry
 * so the chart never spoils the learner's quiz answer.
 */
export const GENERIC_KD_CHART_CONFIG = {
  q0: 12.0,
  vAqMl: 120,
  kd: 3.0,
  totalVorgMl: 90,
} as const;

export interface DistillationCaseConfig {
  id: string;
  ethanolFeedPct: number; // % v/v ethanol in 50 mL feed
  solvent: SolventKind;
  initialBenzoicMassG: number;
  extractionKd: number; // For Stage 5 quiz scenario (independent of LabPad example!)
  extractionVaqMl: number;
  extractionVorgStepMl: number;
  extractionSteps: number;
  extractionQ0G: number;
}

export const TRAINING_DEFAULT_CASE: DistillationCaseConfig = {
  id: 'train-etoac-50-2.50',
  ethanolFeedPct: 50,
  solvent: 'etoac',
  initialBenzoicMassG: 2.5,
  extractionKd: 4.0,
  extractionVaqMl: 100,
  extractionVorgStepMl: 50,
  extractionSteps: 2,
  extractionQ0G: 10.0,
};

const EXAM_CASE_POOL: DistillationCaseConfig[] = [
  {
    id: 'exam-dcm-40-2.10',
    ethanolFeedPct: 40,
    solvent: 'dcm',
    initialBenzoicMassG: 2.1,
    extractionKd: 3.0,
    extractionVaqMl: 100,
    extractionVorgStepMl: 50,
    extractionSteps: 2,
    extractionQ0G: 8.0,
  },
  {
    id: 'exam-etoac-60-3.20',
    ethanolFeedPct: 60,
    solvent: 'etoac',
    initialBenzoicMassG: 3.2,
    extractionKd: 5.0,
    extractionVaqMl: 100,
    extractionVorgStepMl: 40,
    extractionSteps: 2,
    extractionQ0G: 12.0,
  },
  {
    id: 'exam-dcm-55-1.80',
    ethanolFeedPct: 55,
    solvent: 'dcm',
    initialBenzoicMassG: 1.8,
    extractionKd: 2.5,
    extractionVaqMl: 80,
    extractionVorgStepMl: 40,
    extractionSteps: 2,
    extractionQ0G: 6.0,
  },
  {
    id: 'exam-etoac-35-2.80',
    ethanolFeedPct: 35,
    solvent: 'etoac',
    initialBenzoicMassG: 2.8,
    extractionKd: 4.0,
    extractionVaqMl: 100,
    extractionVorgStepMl: 25,
    extractionSteps: 3,
    extractionQ0G: 10.0,
  },
  {
    id: 'exam-dcm-65-2.40',
    ethanolFeedPct: 65,
    solvent: 'dcm',
    initialBenzoicMassG: 2.4,
    extractionKd: 3.5,
    extractionVaqMl: 100,
    extractionVorgStepMl: 50,
    extractionSteps: 2,
    extractionQ0G: 9.0,
  },
  {
    id: 'exam-etoac-45-3.40',
    ethanolFeedPct: 45,
    solvent: 'etoac',
    initialBenzoicMassG: 3.4,
    extractionKd: 6.0,
    extractionVaqMl: 120,
    extractionVorgStepMl: 40,
    extractionSteps: 2,
    extractionQ0G: 10.0,
  },
];

export function getSolventDensity(solvent: SolventKind): number {
  return solvent === 'etoac' ? ETOAC_DENSITY_G_ML : DCM_DENSITY_G_ML;
}

export function getSolventFormula(solvent: SolventKind): string {
  return solvent === 'etoac' ? 'EtOAc' : 'CH₂Cl₂';
}

export function getSolventName(solvent: SolventKind, isAr: boolean): string {
  if (solvent === 'etoac') {
    return isAr ? 'أسيتات الإيثيل (EtOAc)' : 'Ethyl Acetate (EtOAc)';
  }
  return isAr ? 'ثنائي كلورو ميثان (CH₂Cl₂)' : 'Dichloromethane (CH₂Cl₂)';
}

/**
 * Returns which layer sits on TOP vs BOTTOM relative to aqueous NaHCO₃ (d ≈ 1.00 g/mL).
 */
export function getLayerOrder(solvent: SolventKind): {
  organic: LayerPosition;
  aqueous: LayerPosition;
} {
  if (solvent === 'etoac') {
    // 0.90 g/mL < 1.00 g/mL -> EtOAc floats on TOP
    return { organic: 'top', aqueous: 'bottom' };
  }
  // 1.33 g/mL > 1.00 g/mL -> CH₂Cl₂ sinks to BOTTOM
  return { organic: 'bottom', aqueous: 'top' };
}

/** Deterministic non-repeating exam case picker. */
export function pickNextDistillationCase(
  previousCaseId?: string | null,
  seed?: number
): DistillationCaseConfig {
  const candidates = EXAM_CASE_POOL.filter((c) => c.id !== previousCaseId);
  const pool = candidates.length > 0 ? candidates : EXAM_CASE_POOL;
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const idx = Math.abs(Math.floor(seed)) % pool.length;
    return { ...pool[idx] };
  }
  const idx = Math.floor(Math.random() * pool.length);
  return { ...pool[idx] };
}

// ---------------------------------------------------------------------------
// Core quantitative formulas (matching all 4 LabPad generic worked examples)
// ---------------------------------------------------------------------------

/**
 * Multi-step liquid-liquid extraction remaining mass:
 *   q_n = q0 × [ V_aq / (V_aq + K_D × V_org_step) ]^n
 */
export function computePartitionRemaining(
  q0: number,
  kd: number,
  vOrgPerStep: number,
  vAq: number,
  steps: number
): number {
  if (q0 <= 0 || vAq <= 0 || steps <= 0) return Math.max(0, q0);
  const factor = vAq / (vAq + Math.max(0, kd) * Math.max(0, vOrgPerStep));
  return q0 * Math.pow(factor, steps);
}

/** Percentage of solute extracted into organic phase after n extractions. */
export function computePercentExtracted(q0: number, qn: number): number {
  if (q0 <= 0) return 0;
  return Math.max(0, Math.min(100, ((q0 - qn) / q0) * 100));
}

/** Mass (g) needed to prepare % w/v solution in given volume (mL). */
export function computePercentWVolumeMass(pctWv: number, volumeMl: number): number {
  return (pctWv * volumeMl) / 100;
}

/** Percent recovery of isolated solid. */
export function computePercentRecovery(recoveredG: number, initialG: number): number {
  if (initialG <= 0) return 0;
  return (recoveredG / initialG) * 100;
}

/** Raoult's Law vapor-liquid enrichment for an ideal binary mixture. */
export function computeRaoultEnrichment(
  xA: number,
  pA0: number,
  pB0: number
): { pA: number; pB: number; pTotal: number; yA: number } {
  const clampedX = Math.max(0, Math.min(1, xA));
  const pA = clampedX * pA0;
  const pB = (1 - clampedX) * pB0;
  const pTotal = pA + pB;
  const yA = pTotal > 0 ? pA / pTotal : 0;
  return { pA, pB, pTotal, yA };
}

// ---------------------------------------------------------------------------
// Distillation physics (Stage 1 & 2)
// ---------------------------------------------------------------------------

export function getThermometerPlacement(offsetMm: number): 'too_low' | 'optimal' | 'too_high' {
  if (offsetMm > THERMOMETER_TOLERANCE_MM) return 'too_high';
  if (offsetMm < -THERMOMETER_TOLERANCE_MM) return 'too_low';
  return 'optimal';
}

export function isCondenserHosesCorrect(
  hoseInPort: HosePort | null,
  hoseOutPort: HosePort | null
): boolean {
  return hoseInPort === 'bottom' && hoseOutPort === 'top';
}

export function isCondenserHosesReversed(
  hoseInPort: HosePort | null,
  hoseOutPort: HosePort | null
): boolean {
  return hoseInPort === 'top' && hoseOutPort === 'bottom';
}

export interface DistillationCurvePoint {
  volumeMl: number;
  trueTempC: number;
  observedTempC: number;
  ethanolPurityPct: number;
}

/**
 * Computes true head-vapor temperature (°C), observed thermometer temperature (°C),
 * and approximate instantaneous distillate ethanol % (v/v) at a given distilled volume.
 */
export function computeDistillationPoint(
  distilledMl: number,
  ethanolFeedPct: number,
  columnType: ColumnType,
  thermometerOffsetMm: number,
  feedTotalMl: number = FEED_TOTAL_ML
): DistillationCurvePoint {
  const ethanolTotalMl = (ethanolFeedPct / 100) * feedTotalMl;
  const clampedV = Math.max(0, Math.min(feedTotalMl, distilledMl));
  const transitionCenter = ethanolTotalMl * (columnType === 'vigreux' ? 0.94 : 0.88);
  // Vigreux sharp plateau -> steep jump; Simple broad ramp -> poor separation
  const steepness = columnType === 'vigreux' ? 0.72 : 0.14;
  const sig = 1 / (1 + Math.exp(-steepness * (clampedV - transitionCenter)));

  const startTemp =
    columnType === 'vigreux'
      ? AZEOTROPE_BP_C
      : AZEOTROPE_BP_C + (WATER_BP_C - ETHANOL_BP_C) * (1 - ethanolFeedPct / 100) * 0.28;

  const trueTempC = startTemp + (WATER_BP_C - startTemp) * sig;
  const purityFloor = columnType === 'vigreux' ? 4 : 10;
  const purityCeiling = columnType === 'vigreux' ? 95.6 : 78;
  const ethanolPurityPct = Math.max(
    purityFloor,
    purityCeiling - (purityCeiling - purityFloor) * sig
  );

  // Thermometer bulb position bias
  let bulbBiasC = 0;
  if (thermometerOffsetMm > THERMOMETER_TOLERANCE_MM) {
    // Too high: cooled by upper glass walls -> artificially LOW reading
    bulbBiasC = -((thermometerOffsetMm - THERMOMETER_TOLERANCE_MM) * 0.42);
  } else if (thermometerOffsetMm < -THERMOMETER_TOLERANCE_MM) {
    // Too low: closer to hot pot vapor -> artificially HIGH reading
    bulbBiasC = (Math.abs(thermometerOffsetMm) - THERMOMETER_TOLERANCE_MM) * 0.35;
  }

  return {
    volumeMl: clampedV,
    trueTempC: Math.round(trueTempC * 10) / 10,
    observedTempC: Math.round((trueTempC + bulbBiasC) * 10) / 10,
    ethanolPurityPct: Math.round(ethanolPurityPct * 10) / 10,
  };
}

export function computeDistillationCurve(
  ethanolFeedPct: number,
  columnType: ColumnType,
  thermometerOffsetMm: number,
  feedTotalMl: number = FEED_TOTAL_ML
): DistillationCurvePoint[] {
  const maxPlot = Math.max(10, Math.round(feedTotalMl - 3));
  const points: DistillationCurvePoint[] = [];
  for (let v = 0; v <= maxPlot; v += 1) {
    points.push(
      computeDistillationPoint(v, ethanolFeedPct, columnType, thermometerOffsetMm, feedTotalMl)
    );
  }
  return points;
}

// ---------------------------------------------------------------------------
// Acid-Base Extraction & Drying physics (Stages 3 & 4)
// ---------------------------------------------------------------------------

/**
 * Computes aqueous pH when titrating 5.0% w/v NaHCO₃ (~0.595 M, 40 mL -> ~23.8 mmol)
 * with 2.0 M HCl. Smooth sigmoidal titration curve from pH 8.3 through equivalence
 * (~pH 3.9–4.2) down to excess-acid plateau (~pH 1.4).
 */
export function computeAcidificationPh(hclVolumeMl: number): number {
  const v = Math.max(0, hclVolumeMl);
  // 40 mL of 5% NaHCO3 needs ~11.9 mL of 2.0 M HCl for neutralization,
  // simulated slightly scaled so learners can smoothly pour 0..20 mL
  const eqMl = 12.0;
  if (v <= 0.05) return NAHCO3_INITIAL_PH;
  if (v < eqMl - 1.5) {
    // HCO3- / H2CO3 buffer region (pH 8.3 -> 5.6)
    const f = v / eqMl;
    return Math.round((NAHCO3_INITIAL_PH - 2.6 * Math.pow(f, 1.35)) * 100) / 100;
  }
  const s = 1 / (1 + Math.exp(-(v - eqMl) * 1.45));
  const pH = 5.7 - 4.15 * s;
  return Math.round(Math.max(1.3, Math.min(NAHCO3_INITIAL_PH, pH)) * 100) / 100;
}

/**
 * Fraction of Benzoic acid present in neutral crystalline form (C₆H₅COOH)
 * via Henderson-Hasselbalch: f_neutral = 1 / (1 + 10^(pH − pKa)).
 */
export function computeBenzoicPrecipitateFraction(pH: number): number {
  const fNeutral = 1 / (1 + Math.pow(10, pH - BENZOIC_ACID_PKA));
  return Math.max(0, Math.min(1, Math.round(fNeutral * 1000) / 1000));
}

/**
 * Drying agent clarity percentage (0% cloudy wet -> 100% sparkling clear dry)
 * based on mass of anhydrous Na₂SO₄ transferred into wet organic solution.
 */
export function computeDryingClarityPct(na2so4MassG: number): number {
  if (na2so4MassG <= 0) return 15;
  const pct = 15 + (na2so4MassG / NA2SO4_MIN_OPTIMAL_G) * 85;
  return Math.round(Math.min(100, pct));
}

// ---------------------------------------------------------------------------
// Complete Simulation State
// ---------------------------------------------------------------------------

export interface DistillationCurveSample {
  volumeMl: number;
  observedTempC: number;
  trueTempC: number;
  flask: ReceivingFlaskSlot;
}

export interface DistillationLleState {
  mode: LabMode;
  stage: DistillationStage;
  caseConfig: DistillationCaseConfig;

  // Stage 1: Setup traps
  boilingChipsAdded: boolean;
  columnType: ColumnType;
  columnAttached: boolean;
  thermometerAttached: boolean;
  thermometerOffsetMm: number; // -18..+18 (0 = aligned with side-arm lower edge)
  hoseInPort: HosePort | null; // target: 'bottom'
  hoseOutPort: HosePort | null; // target: 'top'
  ventOpen: boolean; // closed stopper = critical overpressure hazard!
  ventVerified: boolean; // false initially so Stage 1 starts honestly at 0/5!
  keckClipCount: number; // 0..3

  // Stage 2: Distillation run
  mantleTempSetting: number; // 0..100% rotary dial
  speedMultiplier: 1 | 5;
  distilling: boolean;
  distilledMl: number;
  potTempC: number;
  observedVaporTempC: number;
  trueVaporTempC: number;
  activeReceivingFlask: ReceivingFlaskSlot;
  collectedEthanolMl: number;
  collectedTransitionMl: number;
  collectedWaterMl: number;
  curveSamples: DistillationCurveSample[];
  bumpingOccurred: boolean;
  overpressureOccurred: boolean;
  reversedVaporLossOccurred: boolean;
  distilledToDryness: boolean;
  thermometerErrorRecorded: boolean;
  distillationFinished: boolean;

  // Stage 3: Liquid-Liquid Extraction (Sep Funnel)
  stopcockState: StopcockState;
  stopperInserted: boolean;
  organicAddedMl: number;
  nahco3AddedMl: number;
  brineAddedMl: number;
  totalShakes: number;
  unventedShakes: number;
  co2PressurePct: number; // 0..100+
  co2BlowoutCount: number;
  emulsionActive: boolean;
  emulsionTriggered: boolean;
  stopcockSpilled: boolean;
  vacuumErrorOccurred: boolean;
  waterDropTestDone: boolean;
  waterDropSank: boolean | null; // true if water drop went to bottom, false if stayed top
  drainedBottomMl: number;
  bottomLayerFullyDrained: boolean;
  collectedLayerChoice: LayerPosition | null;
  wrongLayerCollected: boolean;
  extractionCompleted: boolean;

  // Stage 4A: Acidification on MagneticStirrerBeakerSvg (Standard B)
  stirBarAdded: boolean;
  stirRpm: number;
  stirHomogeneityPct: number;
  electrodeDocked: boolean;
  hclVolumeMl: number;
  acidificationPh: number;
  precipitateFraction: number;
  underAcidifiedSubmitted: boolean;
  acidificationDone: boolean;

  // Stage 4B: Standard A HPLC Analytical Balance (Na2SO4 + Recovered Solid)
  balanceTarget: BalanceTargetKind;
  na2so4TareDone: boolean;
  na2so4SkippedTare: boolean;
  na2so4BoatMassG: number;
  na2so4TransferredG: number;
  na2so4Overdosed: boolean;
  na2so4Underdosed: boolean;

  recoveryTareDone: boolean;
  recoverySkippedTare: boolean;
  recoveryBoatMassG: number;
  recoveryMeasuredG: number; // Value displayed on balance (includes boat offset if un-tared!)
  recoveryTransferred: boolean;

  // Stage 5: Quantitative Answers & Report
  answerRecoveryPct: string;
  answerQnRemaining: string;
  answerAqueousLayer: LayerPosition | '';
  answerAzeotropePct: string;
  submitted: boolean;
  attemptCount: number;
}

export function createInitialDistillationLleState(
  mode: LabMode,
  caseConfig?: DistillationCaseConfig
): DistillationLleState {
  const chosenCase =
    caseConfig ??
    (mode === 'training' ? TRAINING_DEFAULT_CASE : pickNextDistillationCase(null));

  return {
    mode,
    stage: 1,
    caseConfig: chosenCase,

    // Stage 1
    boilingChipsAdded: false,
    columnType: 'vigreux',
    columnAttached: false,
    thermometerAttached: false,
    thermometerOffsetMm: 10, // intentionally misaligned until user drags it
    hoseInPort: null,
    hoseOutPort: null,
    ventOpen: true, // learner can inspect/verify or close to trigger hazard
    ventVerified: false, // starts honestly at 0/5 until verified by user
    keckClipCount: 0,

    // Stage 2
    mantleTempSetting: 0,
    speedMultiplier: 1,
    distilling: false,
    distilledMl: 0,
    potTempC: 24.0,
    observedVaporTempC: 24.0,
    trueVaporTempC: 24.0,
    activeReceivingFlask: 'ethanol',
    collectedEthanolMl: 0,
    collectedTransitionMl: 0,
    collectedWaterMl: 0,
    curveSamples: [],
    bumpingOccurred: false,
    overpressureOccurred: false,
    reversedVaporLossOccurred: false,
    distilledToDryness: false,
    thermometerErrorRecorded: false,
    distillationFinished: false,

    // Stage 3
    stopcockState: 'closed',
    stopperInserted: false,
    organicAddedMl: 0,
    nahco3AddedMl: 0,
    brineAddedMl: 0,
    totalShakes: 0,
    unventedShakes: 0,
    co2PressurePct: 0,
    co2BlowoutCount: 0,
    emulsionActive: false,
    emulsionTriggered: false,
    stopcockSpilled: false,
    vacuumErrorOccurred: false,
    waterDropTestDone: false,
    waterDropSank: null,
    drainedBottomMl: 0,
    bottomLayerFullyDrained: false,
    collectedLayerChoice: null,
    wrongLayerCollected: false,
    extractionCompleted: false,

    // Stage 4A
    stirBarAdded: false,
    stirRpm: 0,
    stirHomogeneityPct: 12,
    electrodeDocked: false,
    hclVolumeMl: 0,
    acidificationPh: NAHCO3_INITIAL_PH,
    precipitateFraction: computeBenzoicPrecipitateFraction(NAHCO3_INITIAL_PH),
    underAcidifiedSubmitted: false,
    acidificationDone: false,

    // Stage 4B
    balanceTarget: 'na2so4',
    na2so4TareDone: false,
    na2so4SkippedTare: false,
    na2so4BoatMassG: 0,
    na2so4TransferredG: 0,
    na2so4Overdosed: false,
    na2so4Underdosed: false,

    recoveryTareDone: false,
    recoverySkippedTare: false,
    recoveryBoatMassG: 0,
    recoveryMeasuredG: 0,
    recoveryTransferred: false,

    // Stage 5
    answerRecoveryPct: '',
    answerQnRemaining: '',
    answerAqueousLayer: '',
    answerAzeotropePct: '',
    submitted: false,
    attemptCount: 0,
  };
}

/**
 * Computes the true dried Benzoic acid solid mass yielded by the learner's procedure.
 * Includes physical penalties for blowouts, spills, wrong layer, emulsion,
 * incomplete acidification, and Na₂SO₄ drying errors.
 */
export function computeTrueRecoveredBenzoicG(state: DistillationLleState): number {
  const baseYield = 0.91; // typical realistic fractional loss in student LLE
  let factor = baseYield;

  if (state.stopcockSpilled) factor *= 0.85;
  if (state.co2BlowoutCount > 0) factor *= Math.pow(0.9, Math.min(3, state.co2BlowoutCount));
  if (state.emulsionActive && state.brineAddedMl < 5) factor *= 0.82;
  if (state.wrongLayerCollected) factor *= 0.25;

  // Acidification retention via Henderson-Hasselbalch precipitate fraction
  const precipFactor = Math.max(0.18, state.precipitateFraction);
  factor *= precipFactor;

  // Drying agent consequence
  if (state.na2so4TransferredG > 0) {
    if (state.na2so4TransferredG < NA2SO4_MIN_OPTIMAL_G) {
      // Incomplete drying traps slight moisture -> modest upward bias / impure wet solid
      factor *= 1.06;
    } else if (state.na2so4TransferredG > NA2SO4_MAX_OPTIMAL_G) {
      // Excess Na2SO4 adsorbs organic liquid -> recovery drop
      factor *= 0.88;
    }
  } else {
    factor *= 0.95;
  }

  const mass = state.caseConfig.initialBenzoicMassG * factor;
  const clamped = Math.max(0.05, Math.min(state.caseConfig.initialBenzoicMassG * 0.98, mass));
  return Math.round(clamped * 100) / 100;
}

/**
 * Counts honestly completed Stage 1 setup steps (0..5).
 * Starts at 0/5 before the user touches anything.
 */
export function getStage1CompletedCount(state: DistillationLleState): number {
  let done = 0;
  if (state.boilingChipsAdded) done += 1;
  if (state.columnAttached) done += 1;
  if (
    state.thermometerAttached &&
    getThermometerPlacement(state.thermometerOffsetMm) === 'optimal'
  ) {
    done += 1;
  }
  if (isCondenserHosesCorrect(state.hoseInPort, state.hoseOutPort)) done += 1;
  if (state.ventVerified && state.ventOpen) done += 1;
  return done;
}

/**
 * Returns the learner's measured solid mass ONLY after weighing dried Benzoic acid
 * in Stage 4B; returns null before weighing so Stage 5 never displays a bogus mass.
 */
export function getDisplayedRecoveredMassG(state: DistillationLleState): number | null {
  if (!state.recoveryTransferred || state.recoveryMeasuredG <= 0) return null;
  return state.recoveryMeasuredG;
}

/**
 * Pure helper to step a distillation tick forward by `dtSeconds`.
 */
export function stepDistillationTick(
  state: DistillationLleState,
  dtSeconds: number
): DistillationLleState {
  if (!state.distilling || dtSeconds <= 0) return state;

  const heatFactor = state.mantleTempSetting / 100;
  if (heatFactor < 0.25) {
    // Heating slowly, no vapor boiling over yet
    const targetPot = 24 + heatFactor * 140;
    const potTempC =
      Math.round((state.potTempC + (targetPot - state.potTempC) * Math.min(1, dtSeconds * 0.9)) * 10) /
      10;
    return {
      ...state,
      potTempC,
      observedVaporTempC: Math.round((24 + (potTempC - 24) * 0.35) * 10) / 10,
      trueVaporTempC: Math.round((24 + (potTempC - 24) * 0.35) * 10) / 10,
    };
  }

  // Trigger setup-trap consequences dynamically when boiling begins
  const bumpingOccurred = state.bumpingOccurred || !state.boilingChipsAdded;
  const overpressureOccurred = state.overpressureOccurred || !state.ventOpen;
  const reversedVaporLossOccurred =
    state.reversedVaporLossOccurred || isCondenserHosesReversed(state.hoseInPort, state.hoseOutPort);
  const thermometerErrorRecorded =
    state.thermometerErrorRecorded ||
    getThermometerPlacement(state.thermometerOffsetMm) !== 'optimal';

  // Distillation rate (mL/s scaled by heat setting and 1x / 5x speed toggle)
  const baseRate = 0.72 * (heatFactor - 0.15) * state.speedMultiplier;
  const dv = Math.max(0.05, baseRate * dtSeconds);
  const nextDistilled = Math.min(FEED_TOTAL_ML - 1.0, state.distilledMl + dv);
  const heelMl = FEED_TOTAL_ML - nextDistilled;
  const distilledToDryness = state.distilledToDryness || heelMl < DRYNESS_THRESHOLD_ML;

  const point = computeDistillationPoint(
    nextDistilled,
    state.caseConfig.ethanolFeedPct,
    state.columnType,
    state.thermometerOffsetMm,
    FEED_TOTAL_ML
  );

  // Allocate distillate into whichever receiving flask is active
  let collectedEthanolMl = state.collectedEthanolMl;
  let collectedTransitionMl = state.collectedTransitionMl;
  let collectedWaterMl = state.collectedWaterMl;
  const actualDv = nextDistilled - state.distilledMl;
  const condenserRetention = reversedVaporLossOccurred ? 0.55 : 1.0;

  if (state.activeReceivingFlask === 'ethanol') {
    collectedEthanolMl += actualDv * condenserRetention;
  } else if (state.activeReceivingFlask === 'transition') {
    collectedTransitionMl += actualDv * condenserRetention;
  } else {
    collectedWaterMl += actualDv * condenserRetention;
  }

  // Append curve sample roughly every 1.0 mL
  const lastSampleV =
    state.curveSamples.length > 0
      ? state.curveSamples[state.curveSamples.length - 1].volumeMl
      : -1;
  const nextSamples =
    nextDistilled - lastSampleV >= 1.0
      ? [
          ...state.curveSamples,
          {
            volumeMl: Math.round(nextDistilled * 10) / 10,
            observedTempC: point.observedTempC,
            trueTempC: point.trueTempC,
            flask: state.activeReceivingFlask,
          },
        ]
      : state.curveSamples;

  const autoStop = nextDistilled >= FEED_TOTAL_ML - 1.0;

  return {
    ...state,
    distilledMl: Math.round(nextDistilled * 100) / 100,
    potTempC: Math.round((point.trueTempC + (bumpingOccurred ? 4.8 : 2.1)) * 10) / 10,
    trueVaporTempC: point.trueTempC,
    observedVaporTempC: point.observedTempC,
    collectedEthanolMl: Math.round(collectedEthanolMl * 10) / 10,
    collectedTransitionMl: Math.round(collectedTransitionMl * 10) / 10,
    collectedWaterMl: Math.round(collectedWaterMl * 10) / 10,
    curveSamples: nextSamples,
    bumpingOccurred,
    overpressureOccurred,
    reversedVaporLossOccurred,
    thermometerErrorRecorded,
    distilledToDryness,
    distilling: autoStop ? false : state.distilling,
    distillationFinished: state.distillationFinished || autoStop,
  };
}

/**
 * Pure helper for one sep-funnel shake action.
 * Tracks CO₂ pressure build-up, blowout threshold (≥3 unvented shakes), and emulsion risk.
 */
export function performSepFunnelShake(state: DistillationLleState): {
  nextState: DistillationLleState;
  didBlowout: boolean;
  emulsionJustFormed: boolean;
} {
  if (state.organicAddedMl <= 0 || state.nahco3AddedMl <= 0) {
    return { nextState: state, didBlowout: false, emulsionJustFormed: false };
  }

  const totalShakes = state.totalShakes + 1;
  const unventedShakes = state.unventedShakes + 1;
  const co2PressurePct = Math.min(120, Math.round((unventedShakes / CO2_BLOWOUT_THRESHOLD) * 100));

  let didBlowout = false;
  let co2BlowoutCount = state.co2BlowoutCount;
  let nextUnvented = unventedShakes;
  let nextPressure = co2PressurePct;

  if (unventedShakes >= CO2_BLOWOUT_THRESHOLD) {
    didBlowout = true;
    co2BlowoutCount += 1;
    nextUnvented = 0;
    nextPressure = 15;
  }

  // Vigorous over-shaking (>4 shakes before brine rescue) can form an emulsion band
  let emulsionActive = state.emulsionActive;
  let emulsionTriggered = state.emulsionTriggered;
  let emulsionJustFormed = false;
  if (!emulsionActive && state.brineAddedMl < 5 && totalShakes >= 4) {
    emulsionActive = true;
    emulsionTriggered = true;
    emulsionJustFormed = true;
  }

  return {
    nextState: {
      ...state,
      stopperInserted: didBlowout ? false : true,
      stopcockState: 'closed',
      totalShakes,
      unventedShakes: nextUnvented,
      co2PressurePct: nextPressure,
      co2BlowoutCount,
      emulsionActive,
      emulsionTriggered,
    },
    didBlowout,
    emulsionJustFormed,
  };
}

/**
 * Vents CO₂ safely (funnel inverted / stopcock turned to 'vent').
 */
export function ventSepFunnel(state: DistillationLleState): DistillationLleState {
  return {
    ...state,
    stopcockState: 'vent',
    unventedShakes: 0,
    co2PressurePct: 0,
  };
}

/**
 * Evaluates full Lab #12 performance and returns a rich Error Autopsy report.
 */
export interface AutopsyItem {
  id: string;
  stage: DistillationStage;
  penalty: number;
  title: { ar: string; en: string };
  detail: { ar: string; en: string };
}

export interface StrengthItem {
  id: string;
  title: { ar: string; en: string };
}

export interface DistillationEvaluationResult {
  totalScore: number;
  passed: boolean;
  xpEarned: number;
  stageScores: [number, number, number, number, number];
  strengths: StrengthItem[];
  mistakes: AutopsyItem[];
  calculations: {
    trueRecoveredG: number;
    measuredRecoveredG: number;
    trueRecoveryPct: number;
    expectedQnG: number;
    expectedExtractedPct: number;
    expectedAqueousLayer: LayerPosition;
    expectedAzeotropePct: number;
  };
}

export function evaluateDistillationLleRun(
  state: DistillationLleState
): DistillationEvaluationResult {
  const strengths: StrengthItem[] = [];
  const mistakes: AutopsyItem[] = [];

  let s1 = 20;
  let s2 = 20;
  let s3 = 25;
  let s4 = 20;
  let s5 = 15;

  // --- Stage 1 & 2: Distillation setup & run ---
  if (!state.boilingChipsAdded) {
    s1 -= 6;
    mistakes.push({
      id: 'missing-boiling-chips',
      stage: 1,
      penalty: 6,
      title: { ar: 'غياب أحجار الغليان (Bumping)', en: 'Missing Boiling Chips (Bumping)' },
      detail: {
        ar: 'تسخين السائل بدون أحجار غليان سبّب فرط تسخين وفوراناً مفاجئاً داخل دورق 100 mL.',
        en: 'Heating without boiling chips caused superheating and violent bumping in the 100 mL RBF.',
      },
    });
  } else {
    strengths.push({
      id: 'chips-ok',
      title: { ar: 'إضافة أحجار الغليان قبل التسخين', en: 'Added boiling chips prior to heating' },
    });
  }

  const thermPos = getThermometerPlacement(state.thermometerOffsetMm);
  if (thermPos !== 'optimal') {
    s1 -= 5;
    mistakes.push({
      id: 'thermometer-misaligned',
      stage: 1,
      penalty: 5,
      title: {
        ar:
          thermPos === 'too_high'
            ? 'موضع بصيلة الترمومتر مرتفع جداً'
            : 'موضع بصيلة الترمومتر منخفض جداً',
        en:
          thermPos === 'too_high'
            ? 'Thermometer Bulb Positioned Too High'
            : 'Thermometer Bulb Positioned Too Low',
      },
      detail: {
        ar:
          thermPos === 'too_high'
            ? 'قراءة درجة الحرارة جاءت منخفضة عن الواقع لأن البصيلة فوق تيار البخار المار إلى المكثف.'
            : 'قراءة درجة الحرارة جاءت مرتفعة لأن البصيلة تقترب من بخار الدورق الساخن بدلاً من الذراع الجانبي.',
        en:
          thermPos === 'too_high'
            ? 'Observed temperature read artificially low because the bulb sat above the side-arm vapor path.'
            : 'Observed temperature read artificially high because the bulb sat near hot pot vapor.',
      },
    });
  } else {
    strengths.push({
      id: 'thermometer-ok',
      title: {
        ar: 'محاذاة بصيلة الترمومتر مع الحافة السفلية للذراع الجانبي',
        en: 'Thermometer bulb aligned with side-arm lower edge',
      },
    });
  }

  if (isCondenserHosesReversed(state.hoseInPort, state.hoseOutPort)) {
    s1 -= 6;
    s2 -= 5;
    mistakes.push({
      id: 'reversed-condenser',
      stage: 1,
      penalty: 11,
      title: {
        ar: 'عكس خراطيم تبريد المكثف (IN بالأعلى)',
        en: 'Reversed Condenser Water Hoses (IN on Top)',
      },
      detail: {
        ar: 'دخول الماء البارد من الأعلى لا يملأ غلاف المكثف جيداً مما أدّى إلى تسرّب جزء من البخار غير متكثف.',
        en: 'Entering cold water at the top left air pockets in the jacket, causing uncondensed vapor loss.',
      },
    });
  } else if (isCondenserHosesCorrect(state.hoseInPort, state.hoseOutPort)) {
    strengths.push({
      id: 'condenser-ok',
      title: {
        ar: 'توصيل ماء التبريد ضد التيار (IN أسفل / OUT أعلى)',
        en: 'Counter-current condenser flow (IN bottom / OUT top)',
      },
    });
  } else {
    s1 -= 4;
    mistakes.push({
      id: 'condenser-unconnected',
      stage: 1,
      penalty: 4,
      title: { ar: 'خراطيم المكثف غير مكتملة التوصيل', en: 'Condenser Hoses Not Connected' },
      detail: {
        ar: 'يجب توصيل ماء التبريد IN إلى المنفذ السفلي و OUT إلى المنفذ العلوي.',
        en: 'Connect cooling water IN to the lower port and OUT to the upper port.',
      },
    });
  }

  if (!state.ventOpen || state.overpressureOccurred) {
    s1 -= 5;
    s2 -= 5;
    mistakes.push({
      id: 'closed-vent-overpressure',
      stage: 2,
      penalty: 10,
      title: {
        ar: 'إغلاق فتحة تنفيس محوّل الاستقبال (خطر ضغط مفرط)',
        en: 'Closed Receiving Adapter Vent (Overpressure Hazard)',
      },
      detail: {
        ar: 'تسخين نظام تقطير مغلق تماماً يؤدي إلى تراكم خطير للضغط وقد يتسبب بانفجار الزجاجيات.',
        en: 'Heating a closed distillation system causes dangerous pressure build-up and glassware hazard.',
      },
    });
  }

  if (state.distilledToDryness) {
    s2 -= 7;
    mistakes.push({
      id: 'distilled-to-dryness',
      stage: 2,
      penalty: 7,
      title: {
        ar: 'التقطير حتى الجفاف (<10% متبقي)',
        en: 'Distilled to Dryness (<10% Heel Left)',
      },
      detail: {
        ar: 'ترك أقل من 10% في دورق الغليان يعرّض البقايا للاحتراق أو تركيز البيروكسيدات الخطرة.',
        en: 'Dropping below 10% heel risks scorching residues and concentrating hazardous peroxides.',
      },
    });
  } else if (state.distilledMl >= 12) {
    strengths.push({
      id: 'stopped-safely',
      title: {
        ar: 'إيقاف التقطير بأمان قبل الجفاف',
        en: 'Stopped distillation safely before dryness',
      },
    });
  }

  if (state.distilledMl < 10) {
    s2 -= 8;
  }

  // --- Stage 3: Liquid-Liquid Extraction ---
  if (state.stopcockSpilled) {
    s3 -= 6;
    mistakes.push({
      id: 'stopcock-open-spill',
      stage: 3,
      penalty: 6,
      title: {
        ar: 'السكب في قمع الفصل والصنبور مفتوح',
        en: 'Poured With Stopcock Open (Spill)',
      },
      detail: {
        ar: 'تسرّبت جزء من العيّنة العضوية على المنضدة بسبب عدم إغلاق صنبور PTFE قبل السكب.',
        en: 'Organic mixture leaked onto the bench because the PTFE stopcock was open before pouring.',
      },
    });
  }

  if (state.co2BlowoutCount > 0) {
    const p = Math.min(10, state.co2BlowoutCount * 5);
    s3 -= p;
    mistakes.push({
      id: 'co2-blowout',
      stage: 3,
      penalty: p,
      title: {
        ar: 'انفلات السدادة بسبب عدم تنفيس غاز CO₂',
        en: 'Stopper Blowout (Unvented CO₂ Pressure)',
      },
      detail: {
        ar: 'الرجّ 3 مرات متتالية دون تنفيس يراكم CO₂ الناتج عن تفاعل NaHCO₃ مع حمض البنزويك ويفقد جزءاً من المحلول.',
        en: 'Shaking 3 times without venting trapped CO₂ gas from NaHCO₃ + benzoic acid, blowing out the stopper.',
      },
    });
  } else if (state.totalShakes >= 1) {
    strengths.push({
      id: 'vented-safely',
      title: {
        ar: 'الرجّ المتقطع مع تنفيس CO₂ بأمان',
        en: 'Intermittent shaking with safe CO₂ venting',
      },
    });
  }

  if (state.emulsionActive && state.brineAddedMl < 5) {
    s3 -= 5;
    mistakes.push({
      id: 'emulsion-unresolved',
      stage: 3,
      penalty: 5,
      title: {
        ar: 'بقاء المستحلب دون كسره بمحلول ملحي مشبع (Brine)',
        en: 'Unresolved Emulsion (Brine Not Added)',
      },
      detail: {
        ar: 'الرجّ العنيف كوّن طبقة مستحلب ضبابية أعاقت الفصل الحاد؛ إضافة محلول NaCl المشبع تكسرها.',
        en: 'Vigorous shaking created a cloudy emulsion band; saturated NaCl (brine) breaks it cleanly.',
      },
    });
  } else if (state.emulsionTriggered && state.brineAddedMl >= 5) {
    strengths.push({
      id: 'brine-rescue',
      title: {
        ar: 'كسر المستحلب بنجاح بمحلول NaCl المشبع',
        en: 'Rescued emulsion with saturated NaCl (brine)',
      },
    });
  }

  if (state.vacuumErrorOccurred) {
    s3 -= 4;
    mistakes.push({
      id: 'stopper-in-vacuum',
      stage: 3,
      penalty: 4,
      title: {
        ar: 'فتح الصنبور للتصريف والسدادة الزجاجية مغلقة',
        en: 'Drained With Glass Stopper Inserted (Vacuum Lock)',
      },
      detail: {
        ar: 'عدم إزالة السدادة العلوية قبل التصريف يولّد فراغاً يقطع تدفق الطبقة السفلية.',
        en: 'Leaving the top stopper inserted while draining created a vacuum glugging lock.',
      },
    });
  }

  if (state.wrongLayerCollected) {
    s3 -= 10;
    const order = getLayerOrder(state.caseConfig.solvent);
    mistakes.push({
      id: 'wrong-layer',
      stage: 3,
      penalty: 10,
      title: { ar: 'جمع الطبقة الخاطئة في الاستخلاص', en: 'Collected Wrong Liquid Layer' },
      detail: {
        ar: `في مذيب ${getSolventFormula(state.caseConfig.solvent)} (d=${getSolventDensity(
          state.caseConfig.solvent
        ).toFixed(2)} g/mL)، الطبقة المائية التي تحمل البنزوات هي الطبقة ${
          order.aqueous === 'top' ? 'العليا' : 'السفلى'
        }.`,
        en: `With ${getSolventFormula(state.caseConfig.solvent)} (d=${getSolventDensity(
          state.caseConfig.solvent
        ).toFixed(2)} g/mL), the benzoate aqueous layer is on the ${order.aqueous.toUpperCase()}.`,
      },
    });
  } else if (state.collectedLayerChoice !== null) {
    strengths.push({
      id: 'correct-layer',
      title: {
        ar: `تحديد وجمع الطبقة المائية الصحيحة مع ${getSolventFormula(state.caseConfig.solvent)}`,
        en: `Collected correct aqueous layer with ${getSolventFormula(state.caseConfig.solvent)}`,
      },
    });
  }

  // --- Stage 4: Acidification + Standard A Weighing ---
  if (state.acidificationPh > BENZOIC_ACID_PKA) {
    s4 -= 7;
    mistakes.push({
      id: 'under-acidified',
      stage: 4,
      penalty: 7,
      title: {
        ar: 'تحميض غير كافٍ (pH > 4.2)',
        en: 'Under-Acidified Aqueous Layer (pH > 4.2)',
      },
      detail: {
        ar: `بقي الأس الهيدروجيني عند pH ${state.acidificationPh.toFixed(
          2
        )} وهو أعلى من pKa لحمض البنزويك (4.2)، مما أبقاه ذائباً وخفض المردود بشدة.`,
        en: `pH remained at ${state.acidificationPh.toFixed(
          2
        )} (above benzoic acid pKa 4.2), leaving product dissolved with poor recovery.`,
      },
    });
  } else if (state.acidificationPh <= OPTIMAL_ACID_PH) {
    strengths.push({
      id: 'acidified-ok',
      title: {
        ar: 'تحميض كامل بالـ 2.0 M HCl حتى pH ≤ 2.5',
        en: 'Acidified cleanly with 2.0 M HCl to pH ≤ 2.5',
      },
    });
  }

  if (state.na2so4SkippedTare) {
    s4 -= 4;
    mistakes.push({
      id: 'skipped-tare-na2so4',
      stage: 4,
      penalty: 4,
      title: {
        ar: 'تخطّي زر TARE عند وزن Na₂SO₄ اللامائي',
        en: 'Skipped TARE Weighing Anhydrous Na₂SO₄',
      },
      detail: {
        ar: `إهمال التصفير أضاف كتلة قارب الوزن (+${WEIGH_BOAT_TARE_OFFSET_G.toFixed(3)} g) لقراءة الميزان.`,
        en: `Skipping TARE added the +${WEIGH_BOAT_TARE_OFFSET_G.toFixed(3)} g weigh-boat offset.`,
      },
    });
  }

  if (state.na2so4Underdosed) {
    s4 -= 3;
    mistakes.push({
      id: 'na2so4-underdosed',
      stage: 4,
      penalty: 3,
      title: {
        ar: 'كمية غير كافية من Na₂SO₄ اللامائي',
        en: 'Under-Dosed Anhydrous Na₂SO₄',
      },
      detail: {
        ar: 'بقي أثر للرطوبة داخل الطور العضوي مما يعيق التجفيف الكامل.',
        en: 'Insufficient drying agent left trace moisture turbidity in the organic solution.',
      },
    });
  } else if (state.na2so4Overdosed) {
    s4 -= 3;
    mistakes.push({
      id: 'na2so4-overdosed',
      stage: 4,
      penalty: 3,
      title: {
        ar: 'إفراط في إضافة Na₂SO₄ اللامائي',
        en: 'Over-Dosed Anhydrous Na₂SO₄',
      },
      detail: {
        ar: 'الزيادة المفرطة من المجفف تمتص جزءاً من المذيب والمادة المذابة فتخفض المردود.',
        en: 'Excess drying agent adsorbed organic solution and lowered isolated yield.',
      },
    });
  }

  if (state.recoverySkippedTare) {
    s4 -= 5;
    mistakes.push({
      id: 'skipped-tare-recovery',
      stage: 4,
      penalty: 5,
      title: {
        ar: 'تخطّي زر TARE عند وزن حمض البنزويك المستعاد',
        en: 'Skipped TARE Weighing Recovered Benzoic Acid',
      },
      detail: {
        ar: `تضخمت الكتلة المقاسة بمقدار +${WEIGH_BOAT_TARE_OFFSET_G.toFixed(
          3
        )} g مما يُنتج نسبة استرداد كاذبة >100%!`,
        en: `Displayed solid mass was inflated by +${WEIGH_BOAT_TARE_OFFSET_G.toFixed(
          3
        )} g, causing a false >100% recovery!`,
      },
    });
  } else if (state.recoveryTransferred) {
    strengths.push({
      id: 'tare-recovery-ok',
      title: {
        ar: 'تصفير الميزان (TARE) ووزن حمض البنزويك الجاف بدقة',
        en: 'Explicit TARE and weighing of dried benzoic acid',
      },
    });
  }

  // --- Stage 5: Quantitative Calculations ---
  const trueRecoveredG = computeTrueRecoveredBenzoicG(state);
  const measuredRecoveredG =
    state.recoveryMeasuredG > 0 ? state.recoveryMeasuredG : trueRecoveredG;
  const trueRecoveryPct =
    Math.round(computePercentRecovery(trueRecoveredG, state.caseConfig.initialBenzoicMassG) * 10) /
    10;
  const expectedQnG =
    Math.round(
      computePartitionRemaining(
        state.caseConfig.extractionQ0G,
        state.caseConfig.extractionKd,
        state.caseConfig.extractionVorgStepMl,
        state.caseConfig.extractionVaqMl,
        state.caseConfig.extractionSteps
      ) * 100
    ) / 100;
  const expectedExtractedPct =
    Math.round(computePercentExtracted(state.caseConfig.extractionQ0G, expectedQnG) * 10) / 10;
  const expectedAqueousLayer = getLayerOrder(state.caseConfig.solvent).aqueous;
  const expectedAzeotropePct = AZEOTROPE_WT_PCT;

  const userRec = Number.parseFloat(state.answerRecoveryPct);
  if (!Number.isFinite(userRec) || Math.abs(userRec - trueRecoveryPct) > 4.0) {
    // Also accept calculation using user's measuredRecoveredG if they didn't skip tare
    const altRec = computePercentRecovery(measuredRecoveredG, state.caseConfig.initialBenzoicMassG);
    if (!Number.isFinite(userRec) || Math.abs(userRec - altRec) > 4.0) {
      s5 -= 4;
      mistakes.push({
        id: 'calc-recovery-wrong',
        stage: 5,
        penalty: 4,
        title: { ar: 'خطأ في حساب نسبة الاسترداد % Recovery', en: 'Incorrect % Recovery Calculation' },
        detail: {
          ar: `القيمة المتوقعة تقريباً ${trueRecoveryPct.toFixed(1)}% = (${trueRecoveredG.toFixed(
            2
          )} / ${state.caseConfig.initialBenzoicMassG.toFixed(2)}) × 100.`,
          en: `Expected ~${trueRecoveryPct.toFixed(1)}% = (${trueRecoveredG.toFixed(
            2
          )} / ${state.caseConfig.initialBenzoicMassG.toFixed(2)}) × 100.`,
        },
      });
    }
  }

  const userQn = Number.parseFloat(state.answerQnRemaining);
  if (!Number.isFinite(userQn) || Math.abs(userQn - expectedQnG) > 0.25) {
    s5 -= 4;
    mistakes.push({
      id: 'calc-qn-wrong',
      stage: 5,
      penalty: 4,
      title: { ar: 'خطأ في حساب المتبقي q_n من قانون التجزئة', en: 'Incorrect Partition q_n Calculation' },
      detail: {
        ar: `استخدم q_n = q₀ × [V_aq / (V_aq + K_D·V_org)]^n → ${expectedQnG.toFixed(2)} g.`,
        en: `Use q_n = q₀ × [V_aq / (V_aq + K_D·V_org)]^n → ${expectedQnG.toFixed(2)} g.`,
      },
    });
  }

  if (state.answerAqueousLayer !== expectedAqueousLayer) {
    s5 -= 4;
    mistakes.push({
      id: 'calc-layer-wrong',
      stage: 5,
      penalty: 4,
      title: { ar: 'تحديد خاطئ لموضع الطبقة المائية', en: 'Wrong Aqueous Layer Position Answer' },
      detail: {
        ar: `بما أن كثافة ${getSolventFormula(state.caseConfig.solvent)} ≈ ${getSolventDensity(
          state.caseConfig.solvent
        ).toFixed(2)} g/mL، فالطبقة المائية (${WATER_DENSITY_G_ML.toFixed(2)} g/mL) تكون ${
          expectedAqueousLayer === 'top' ? 'في الأعلى' : 'في الأسفل'
        }.`,
        en: `Since ${getSolventFormula(state.caseConfig.solvent)} density ≈ ${getSolventDensity(
          state.caseConfig.solvent
        ).toFixed(2)} g/mL, the aqueous layer sits on the ${expectedAqueousLayer.toUpperCase()}.`,
      },
    });
  }

  const userAz = Number.parseFloat(state.answerAzeotropePct);
  if (!Number.isFinite(userAz) || userAz < 93.0 || userAz > 97.5) {
    s5 -= 3;
    mistakes.push({
      id: 'calc-azeotrope-wrong',
      stage: 5,
      penalty: 3,
      title: { ar: 'حد نقاوة الأزيوتروب للإيثانول/الماء', en: 'Ethanol–Water Azeotrope Purity Limit' },
      detail: {
        ar: 'يشكّل الإيثانول والماء أزيوتروب عند ~95.6% (w/w) عند ضغط 1 atm، ولا يمكن تجاوز هذا الحد بالتقطير التجزيئي العادي.',
        en: 'Ethanol and water form a minimum-boiling azeotrope at ~95.6% w/w (1 atm), limiting fractional distillation.',
      },
    });
  }

  const clampedScores: [number, number, number, number, number] = [
    Math.max(0, s1),
    Math.max(0, s2),
    Math.max(0, s3),
    Math.max(0, s4),
    Math.max(0, s5),
  ];
  const totalScore = Math.max(0, Math.min(100, clampedScores.reduce((a, b) => a + b, 0)));
  const passed = totalScore >= 70;
  const xpEarned = passed ? Math.round(620 + (totalScore - 70) * 6) : Math.round(totalScore * 3);

  return {
    totalScore,
    passed,
    xpEarned,
    stageScores: clampedScores,
    strengths,
    mistakes,
    calculations: {
      trueRecoveredG,
      measuredRecoveredG,
      trueRecoveryPct,
      expectedQnG,
      expectedExtractedPct,
      expectedAqueousLayer,
      expectedAzeotropePct,
    },
  };
}

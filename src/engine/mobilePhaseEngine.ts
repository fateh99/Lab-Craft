/**
 * Pure decoupled physics, solution chemistry, vortex mixing, and grading engine
 * for "Mobile Phase & Buffer Preparation (تحضير الطور المتحرك والمحلول المنظم)".
 *
 * Target compendial formulation:
 *  - 60.0 mL Methanol
 *  - 40.0 mL Ultrapure Water (100 mL base solvent)
 *  - Acid / Base Buffer to reach pH 6.80 ± 0.10
 *  - Homogeneous mixing via PTFE Magnetic Stir Bar (without exceeding 1000 RPM aeration)
 */

export type ReagentKind = 'methanol' | 'water' | 'acidBuffer' | 'baseBuffer';

export interface MobilePhaseState {
  methanolMl: number;
  waterMl: number;
  acidBufferMl: number;
  baseBufferMl: number;
  stirBarInBeaker: boolean;
  rpm: number;
  /** 0 = completely unmixed/stratified, 1 = fully homogeneous */
  mixHomogeneity: number;
  /** True once user exceeds 1000 RPM while liquid is present and stir bar spins */
  excessiveBubbles: boolean;
  /** Accumulated seconds spent above 1000 RPM (affects aeration severity & bubble decay) */
  bubbleIntensity: number;
  /** True when the digital pH electrode is currently submerged in the beaker */
  phProbeDipped: boolean;
  /** True once the user has dipped the pH electrode at least once after adding liquid */
  hasMeasuredPh: boolean;
  /** True if the user measured pH AFTER achieving homogeneous mixing */
  measuredPhAfterMixing: boolean;
  /** Last stable pH reading captured while probe was dipped */
  lastReadPh: number | null;
}

export const MOBILE_PHASE_TARGETS = {
  methanolMl: 60.0,
  waterMl: 40.0,
  totalBaseMl: 100.0,
  phTarget: 6.8,
  phTolerance: 0.1,
  volumeToleranceMl: 2.0,
  maxBeakerCapacityMl: 140.0,
  minEffectiveStirRpm: 120,
  maxSafeRpm: 1000,
  maxDialRpm: 1200,
  minHomogeneityForMixed: 0.85,
} as const;

export const REAGENT_FLOW_RATE_ML_PER_SEC: Record<ReagentKind, number> = {
  methanol: 14.0,
  water: 14.0,
  acidBuffer: 2.2,
  baseBuffer: 2.2,
};

export interface DiagnosisIssue {
  code:
    | 'methanol_over'
    | 'methanol_under'
    | 'water_over'
    | 'water_under'
    | 'ph_acidic'
    | 'ph_alkaline'
    | 'unmixed_solution'
    | 'measured_before_mixing'
    | 'missing_stir_bar'
    | 'air_bubbles_high_rpm'
    | 'ph_not_checked';
  severity: 'error' | 'warning';
  deltaMl?: number;
  deltaPh?: number;
}

export interface MobilePhaseEvaluation {
  score: number;
  passed: boolean;
  totalVolumeMl: number;
  methanolMl: number;
  waterMl: number;
  acidBufferMl: number;
  baseBufferMl: number;
  finalPh: number;
  mixPercent: number;
  methanolInSpec: boolean;
  waterInSpec: boolean;
  phInSpec: boolean;
  mixedInSpec: boolean;
  bubblesClean: boolean;
  issues: DiagnosisIssue[];
}

export function createInitialMobilePhaseState(): MobilePhaseState {
  return {
    methanolMl: 0,
    waterMl: 0,
    acidBufferMl: 0,
    baseBufferMl: 0,
    stirBarInBeaker: false,
    rpm: 0,
    mixHomogeneity: 0,
    excessiveBubbles: false,
    bubbleIntensity: 0,
    phProbeDipped: false,
    hasMeasuredPh: false,
    measuredPhAfterMixing: false,
    lastReadPh: null,
  };
}

export function getTotalVolumeMl(state: MobilePhaseState): number {
  return round1(
    state.methanolMl +
      state.waterMl +
      state.acidBufferMl +
      state.baseBufferMl
  );
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes the true bulk pH of the mobile phase solution using a smooth
 * Henderson-Hasselbalch inspired phosphate-buffer + aqueous-methanol apparent pH model.
 *
 * - Pure Water starts around pH 6.55 (ambient dissolved CO2).
 * - Adding Methanol lowers apparent baseline pH toward ~6.10 at 60:40 MeOH:H2O.
 * - Base Buffer (K2HPO4) smoothly raises pH into the 6.80 phosphate buffer plateau (~2.0 mL hits 6.80).
 * - Acid Buffer (KH2PO4/H3PO4) smoothly lowers pH back down if overshot.
 */
export function computeBulkSolutionPh(state: MobilePhaseState): number {
  const total = getTotalVolumeMl(state);
  if (total < 1) return 7.0;

  const baseSolvent = Math.max(1, state.methanolMl + state.waterMl);
  const meohFraction = state.methanolMl / baseSolvent;

  // Unbuffered apparent baseline pH of MeOH:H2O mixture (6.55 for pure H2O -> 6.10 at 60% MeOH)
  const baselinePh = 6.55 - meohFraction * 0.75;

  // Net buffer milliequivalents normalized to a 100 mL batch scale
  const batchScale = Math.max(0.35, total / 100);
  const netBase = (state.baseBufferMl - state.acidBufferMl) / batchScale;

  // Smooth buffering curve: at ~2.0 mL net base buffer in 100 mL (60:40), pH lands cleanly at 6.80!
  // Uses a gentle tanh S-curve centered around phosphate pKa = 6.8 so fine-tuning feels realistic.
  const shifted = baselinePh + 2.85 * Math.tanh(netBase * 0.125);
  return round2(Math.max(2.0, Math.min(12.0, shifted)));
}

/**
 * Computes the live pH displayed on the digital pH electrode when submerged.
 * If the solution is poorly mixed (mixHomogeneity < 0.85), stratified reagent pockets
 * introduce a realistic localized offset + subtle oscillation until stirred.
 */
export function computeLiveProbePh(
  state: MobilePhaseState,
  elapsedSec = 0
): number | null {
  const total = getTotalVolumeMl(state);
  if (!state.phProbeDipped || total < 5) return null;

  const bulkPh = computeBulkSolutionPh(state);
  const unmixedFactor = Math.max(0, 1 - state.mixHomogeneity / 0.85);

  if (unmixedFactor <= 0.01) {
    // Tiny ±0.01 electrode thermal micro-flicker when fully homogeneous
    const micro = Math.sin(elapsedSec * 1.9) * 0.01;
    return round2(bulkPh + micro);
  }

  // Stratified layers near the top of the beaker bias reading until magnetic stirring blends them
  const topBias =
    state.baseBufferMl > state.acidBufferMl
      ? 0.55 * unmixedFactor
      : state.acidBufferMl > state.baseBufferMl
        ? -0.55 * unmixedFactor
        : -0.32 * unmixedFactor;
  const drift = Math.sin(elapsedSec * 3.4) * 0.14 * unmixedFactor;
  return round2(Math.max(2.0, Math.min(12.0, bulkPh + topBias + drift)));
}

/**
 * Dispenses a reagent continuously for `dtSec` seconds while the user holds its nozzle.
 * Adding unmixed fresh liquid naturally reduces homogeneity slightly so the user blends it!
 */
export function dispenseReagentStep(
  state: MobilePhaseState,
  reagent: ReagentKind,
  dtSec: number
): MobilePhaseState {
  if (dtSec <= 0) return state;
  const currentTotal = getTotalVolumeMl(state);
  const remaining = Math.max(
    0,
    MOBILE_PHASE_TARGETS.maxBeakerCapacityMl - currentTotal
  );
  if (remaining <= 0.01) return state;

  const delta = Math.min(remaining, REAGENT_FLOW_RATE_ML_PER_SEC[reagent] * dtSec);
  const next: MobilePhaseState = {
    ...state,
    methanolMl:
      reagent === 'methanol' ? round2(state.methanolMl + delta) : state.methanolMl,
    waterMl: reagent === 'water' ? round2(state.waterMl + delta) : state.waterMl,
    acidBufferMl:
      reagent === 'acidBuffer'
        ? round2(state.acidBufferMl + delta)
        : state.acidBufferMl,
    baseBufferMl:
      reagent === 'baseBuffer'
        ? round2(state.baseBufferMl + delta)
        : state.baseBufferMl,
  };

  // Freshly added liquid creates new density/concentration gradients unless actively stirring
  const activeStirring =
    state.stirBarInBeaker && state.rpm >= MOBILE_PHASE_TARGETS.minEffectiveStirRpm;
  const dilutionDrop = activeStirring
    ? Math.min(0.08, delta * 0.008)
    : Math.min(0.45, (delta / Math.max(10, currentTotal + delta)) * 0.9);
  next.mixHomogeneity = Math.max(0, Math.min(1, state.mixHomogeneity - dilutionDrop));

  // If probe is currently dipped while pouring, update live measured status
  if (next.phProbeDipped && getTotalVolumeMl(next) >= 5) {
    next.hasMeasuredPh = true;
    next.lastReadPh = computeLiveProbePh(next, 0);
    if (next.mixHomogeneity >= MOBILE_PHASE_TARGETS.minHomogeneityForMixed) {
      next.measuredPhAfterMixing = true;
    }
  }

  return next;
}

/**
 * Advances magnetic stirrer fluid blending and over-RPM bubble physics by `dtSec`.
 */
export function stepStirrerPhysics(
  state: MobilePhaseState,
  dtSec: number
): MobilePhaseState {
  if (dtSec <= 0) return state;
  const total = getTotalVolumeMl(state);
  const canStir =
    state.stirBarInBeaker &&
    state.rpm >= MOBILE_PHASE_TARGETS.minEffectiveStirRpm &&
    total >= 5;

  let nextMix = state.mixHomogeneity;
  let nextBubbleIntensity = state.bubbleIntensity;
  let nextExcessiveBubbles = state.excessiveBubbles;

  if (canStir) {
    // Optimal 450–900 RPM reaches full homogeneity in ~2.8–4.5 seconds
    const rpmFactor = Math.min(1.5, state.rpm / 650);
    nextMix = Math.min(1, nextMix + dtSec * 0.28 * rpmFactor);

    if (state.rpm > MOBILE_PHASE_TARGETS.maxSafeRpm) {
      nextExcessiveBubbles = true;
      nextBubbleIntensity = Math.min(1, nextBubbleIntensity + dtSec * 0.55);
    } else {
      // Bubbles gradually dissipate when RPM is lowered into safe range
      nextBubbleIntensity = Math.max(0, nextBubbleIntensity - dtSec * 0.18);
      if (nextBubbleIntensity <= 0.05) {
        nextExcessiveBubbles = false;
      }
    }
  } else {
    nextBubbleIntensity = Math.max(0, nextBubbleIntensity - dtSec * 0.22);
    if (nextBubbleIntensity <= 0.05) {
      nextExcessiveBubbles = false;
    }
  }

  let measuredPhAfterMixing = state.measuredPhAfterMixing;
  let hasMeasuredPh = state.hasMeasuredPh;
  let lastReadPh = state.lastReadPh;

  if (state.phProbeDipped && total >= 5) {
    hasMeasuredPh = true;
    lastReadPh = computeBulkSolutionPh(state);
    if (nextMix >= MOBILE_PHASE_TARGETS.minHomogeneityForMixed) {
      measuredPhAfterMixing = true;
    }
  }

  if (
    nextMix === state.mixHomogeneity &&
    nextBubbleIntensity === state.bubbleIntensity &&
    nextExcessiveBubbles === state.excessiveBubbles &&
    measuredPhAfterMixing === state.measuredPhAfterMixing &&
    hasMeasuredPh === state.hasMeasuredPh &&
    lastReadPh === state.lastReadPh
  ) {
    return state;
  }

  return {
    ...state,
    mixHomogeneity: nextMix,
    bubbleIntensity: nextBubbleIntensity,
    excessiveBubbles: nextExcessiveBubbles,
    hasMeasuredPh,
    measuredPhAfterMixing,
    lastReadPh,
  };
}

/**
 * Drops the PTFE magnetic stir bar into the beaker.
 */
export function dropStirBarInBeaker(state: MobilePhaseState): MobilePhaseState {
  if (state.stirBarInBeaker) return state;
  return { ...state, stirBarInBeaker: true };
}

/**
 * Sets the magnetic stirrer rotary RPM dial clamped to [0, 1200].
 */
export function setStirrerRpm(
  state: MobilePhaseState,
  rpm: number
): MobilePhaseState {
  const clamped = Math.round(
    Math.max(0, Math.min(MOBILE_PHASE_TARGETS.maxDialRpm, rpm)) / 10
  ) * 10;
  const total = getTotalVolumeMl(state);
  const immediateOverRpm =
    state.stirBarInBeaker &&
    total >= 5 &&
    clamped > MOBILE_PHASE_TARGETS.maxSafeRpm;

  return {
    ...state,
    rpm: clamped,
    excessiveBubbles: state.excessiveBubbles || immediateOverRpm,
    bubbleIntensity: immediateOverRpm
      ? Math.max(state.bubbleIntensity, 0.35)
      : state.bubbleIntensity,
  };
}

/**
 * Dips or lifts the digital pH electrode in/out of the beaker.
 */
export function setPhProbeDipped(
  state: MobilePhaseState,
  dipped: boolean
): MobilePhaseState {
  const total = getTotalVolumeMl(state);
  if (!dipped) {
    return { ...state, phProbeDipped: false };
  }
  const hasLiquid = total >= 5;
  const isMixed = state.mixHomogeneity >= MOBILE_PHASE_TARGETS.minHomogeneityForMixed;
  return {
    ...state,
    phProbeDipped: true,
    hasMeasuredPh: state.hasMeasuredPh || hasLiquid,
    measuredPhAfterMixing: state.measuredPhAfterMixing || (hasLiquid && isMixed),
    lastReadPh: hasLiquid ? computeLiveProbePh({ ...state, phProbeDipped: true }, 0) : state.lastReadPh,
  };
}

/**
 * Evaluates final mobile phase preparation accuracy (0–100%) and generates
 * precise scientific diagnostic findings for any volumetric, pH, mixing, or bubble errors.
 */
export function evaluateMobilePhase(
  state: MobilePhaseState
): MobilePhaseEvaluation {
  const totalVolumeMl = getTotalVolumeMl(state);
  const methanolMl = round1(state.methanolMl);
  const waterMl = round1(state.waterMl);
  const acidBufferMl = round1(state.acidBufferMl);
  const baseBufferMl = round1(state.baseBufferMl);
  const finalPh = computeBulkSolutionPh(state);
  const mixPercent = Math.round(state.mixHomogeneity * 100);

  const meohDiff = round1(methanolMl - MOBILE_PHASE_TARGETS.methanolMl);
  const waterDiff = round1(waterMl - MOBILE_PHASE_TARGETS.waterMl);
  const phDiff = round2(finalPh - MOBILE_PHASE_TARGETS.phTarget);

  const methanolInSpec =
    Math.abs(meohDiff) <= MOBILE_PHASE_TARGETS.volumeToleranceMl;
  const waterInSpec =
    Math.abs(waterDiff) <= MOBILE_PHASE_TARGETS.volumeToleranceMl;
  const phInSpec =
    totalVolumeMl >= 10 &&
    Math.abs(phDiff) <= MOBILE_PHASE_TARGETS.phTolerance;
  const mixedInSpec =
    state.stirBarInBeaker &&
    state.mixHomogeneity >= MOBILE_PHASE_TARGETS.minHomogeneityForMixed;
  const bubblesClean = !state.excessiveBubbles && state.rpm <= MOBILE_PHASE_TARGETS.maxSafeRpm;

  const issues: DiagnosisIssue[] = [];

  // 1) Methanol volume score (30 pts)
  let meohScore = 30;
  if (Math.abs(meohDiff) > MOBILE_PHASE_TARGETS.volumeToleranceMl) {
    const excess = Math.abs(meohDiff) - MOBILE_PHASE_TARGETS.volumeToleranceMl;
    meohScore = Math.max(0, Math.round(30 - excess * 2.2));
    issues.push({
      code: meohDiff > 0 ? 'methanol_over' : 'methanol_under',
      severity: 'error',
      deltaMl: round1(Math.abs(meohDiff)),
    });
  } else {
    meohScore = Math.round(30 - Math.abs(meohDiff) * 1.2);
  }

  // 2) Ultrapure water volume score (25 pts)
  let waterScore = 25;
  if (Math.abs(waterDiff) > MOBILE_PHASE_TARGETS.volumeToleranceMl) {
    const excess = Math.abs(waterDiff) - MOBILE_PHASE_TARGETS.volumeToleranceMl;
    waterScore = Math.max(0, Math.round(25 - excess * 2.0));
    issues.push({
      code: waterDiff > 0 ? 'water_over' : 'water_under',
      severity: 'error',
      deltaMl: round1(Math.abs(waterDiff)),
    });
  } else {
    waterScore = Math.round(25 - Math.abs(waterDiff) * 1.0);
  }

  // 3) Final pH score (25 pts)
  let phScore = 25;
  if (totalVolumeMl < 10) {
    phScore = 0;
  } else if (!phInSpec) {
    const excessPh = Math.abs(phDiff) - MOBILE_PHASE_TARGETS.phTolerance;
    phScore = Math.max(0, Math.round(25 - excessPh * 26));
    issues.push({
      code: phDiff < 0 ? 'ph_acidic' : 'ph_alkaline',
      severity: 'error',
      deltaPh: round2(Math.abs(phDiff)),
    });
  } else {
    phScore = Math.round(25 - Math.abs(phDiff) * 12);
  }

  // 4) Magnetic stirring & homogeneity score (12 pts)
  let mixScore = 12;
  if (!state.stirBarInBeaker) {
    mixScore = 0;
    issues.push({ code: 'missing_stir_bar', severity: 'error' });
  } else if (!mixedInSpec) {
    mixScore = Math.round(state.mixHomogeneity * 8);
    issues.push({ code: 'unmixed_solution', severity: 'error' });
  }

  // 5) pH Electrode verification & order score (8 pts)
  let probeScore = 8;
  if (!state.hasMeasuredPh) {
    probeScore = 0;
    issues.push({ code: 'ph_not_checked', severity: 'warning' });
  } else if (!state.measuredPhAfterMixing && mixedInSpec) {
    probeScore = 3;
    issues.push({ code: 'measured_before_mixing', severity: 'warning' });
  }

  // 6) Over-RPM air bubbles penalty (-10 pts if excessive bubbles occurred)
  let bubblePenalty = 0;
  if (!bubblesClean) {
    bubblePenalty = 10;
    issues.push({ code: 'air_bubbles_high_rpm', severity: 'warning' });
  }

  const rawScore =
    meohScore + waterScore + phScore + mixScore + probeScore - bubblePenalty;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const passed =
    score >= 80 &&
    methanolInSpec &&
    waterInSpec &&
    phInSpec &&
    mixedInSpec &&
    bubblesClean;

  return {
    score,
    passed,
    totalVolumeMl,
    methanolMl,
    waterMl,
    acidBufferMl,
    baseBufferMl,
    finalPh,
    mixPercent,
    methanolInSpec,
    waterInSpec,
    phInSpec,
    mixedInSpec,
    bubblesClean,
    issues,
  };
}

/**
 * Helper used by the Canvas fluid renderer to compute smooth blended liquid RGBA tones
 * for layered vs. homogenized liquid visual feedback.
 */
export function computeSolutionColorStops(state: MobilePhaseState): {
  methanolFraction: number;
  waterFraction: number;
  acidFraction: number;
  baseFraction: number;
  blendedRgb: [number, number, number];
} {
  const total = Math.max(0.001, getTotalVolumeMl(state));
  const mF = state.methanolMl / total;
  const wF = state.waterMl / total;
  const aF = state.acidBufferMl / total;
  const bF = state.baseBufferMl / total;

  // Subtle laboratory reagent tints (clean translucent studio palette)
  // Methanol: cool crystal silver-blue [224, 242, 254]
  // Water: soft pure azure [147, 217, 252]
  // Acid Buffer: warm amber-gold [245, 185, 76]
  // Base Buffer: soft lavender-violet [167, 139, 250]
  // Emphasize buffer tints gently so swirling color plumes are gratifying to watch!
  const aVis = Math.min(0.42, aF * 4.2);
  const bVis = Math.min(0.42, bF * 4.2);
  const baseWeight = Math.max(0.16, 1 - aVis - bVis);
  const mNorm = (mF / Math.max(0.001, mF + wF)) * baseWeight;
  const wNorm = (wF / Math.max(0.001, mF + wF)) * baseWeight;

  const r = Math.round(224 * mNorm + 147 * wNorm + 245 * aVis + 167 * bVis);
  const g = Math.round(242 * mNorm + 217 * wNorm + 185 * aVis + 139 * bVis);
  const b = Math.round(254 * mNorm + 252 * wNorm + 76 * aVis + 250 * bVis);

  return {
    methanolFraction: mF,
    waterFraction: wF,
    acidFraction: aF,
    baseFraction: bF,
    blendedRgb: [
      Math.max(0, Math.min(255, r)),
      Math.max(0, Math.min(255, g)),
      Math.max(0, Math.min(255, b)),
    ],
  };
}

export type HplcVialKind = 'std' | 'smp';

export interface HplcPrepTrack {
  kind: HplcVialKind;
  /** Only required for 'smp' (Paracetamol 500 mg tablet crushed in mortar) */
  tabletPlacedInMortar: boolean;
  /** 0..100 grinding progress in mortar & pestle */
  crushProgress: number;
  /** Whether the analytical balance was tared before weighing */
  balanceTared: boolean;
  /** Mass weighed onto the weighing boat in mg (target 50.0 mg ± 2%) */
  weighedMg: number;
  /** Transferred weighed powder into 100 mL volumetric flask */
  powderInFlask: boolean;
  /** Added diluent (MeOH:H2O) to the calibration mark */
  solventAdded: boolean;
  /** Completed 5-min ultrasonic bath dissolution/degassing cycle */
  sonicated: boolean;
  /** Passed through 0.45 µm syringe filter into HPLC vial (optional; skipping causes overpressure) */
  filtered: boolean;
  /** HPLC vial filled and ready for autosampler tray */
  vialFilled: boolean;
}

export interface HplcWorkflowLog {
  std: HplcPrepTrack;
  smp: HplcPrepTrack;
  airPurged: boolean;
  stdLoadedInTray: boolean;
  smpLoadedInTray: boolean;
  flowRateMlMin: number;
  wavelengthNm: number;
}

export interface ChromatogramPoint {
  timeMin: number;
  stdMau: number;
  smpMau: number;
}

export type HplcFaultCode =
  | 'overpressure_unfiltered'
  | 'air_in_lines'
  | 'incomplete_dissolution'
  | 'oos_over_weighed'
  | 'oos_under_weighed'
  | 'std_weighing_error';

export interface HplcEvaluationResult {
  passed: boolean;
  overpressureTriggered: boolean;
  peakPressureBar: number;
  retentionTimeMin: number;
  stdPeakArea: number;
  smpPeakArea: number;
  /** USP/BP calculated % Potency (Acceptance Criteria: 95.0% – 105.0%) */
  assayPercent: number;
  /** USP Tailing Factor (ideal ~1.05; > 1.8 indicates incomplete dissolution/tailing) */
  tailingFactor: number;
  /** Baseline noise mAU peak-to-peak */
  baselineNoiseMau: number;
  faults: HplcFaultCode[];
  primaryFault: HplcFaultCode | null;
  chromatogram: ChromatogramPoint[];
}

export const HPLC_TARGET_WEIGHT_MG = 50.0;
export const HPLC_ACCEPTABLE_WEIGHT_MIN_MG = 47.5; // -5% -> 95% assay floor
export const HPLC_ACCEPTABLE_WEIGHT_MAX_MG = 52.5; // +5% -> 105% assay ceiling
export const HPLC_IDEAL_WEIGHT_MIN_MG = 49.0; // ±2% compendial target
export const HPLC_IDEAL_WEIGHT_MAX_MG = 51.0;
export const HPLC_TARGET_RT_MIN = 4.2;
export const HPLC_RUN_DURATION_MIN = 8.0;
export const HPLC_NORMAL_PRESSURE_BAR = 142;
export const HPLC_OVERPRESSURE_THRESHOLD_BAR = 400;
export const HPLC_CLOGGED_PRESSURE_BAR = 438;

export function createInitialPrepTrack(kind: HplcVialKind): HplcPrepTrack {
  return {
    kind,
    tabletPlacedInMortar: kind === 'std',
    crushProgress: kind === 'std' ? 100 : 0,
    balanceTared: false,
    weighedMg: 0,
    powderInFlask: false,
    solventAdded: false,
    sonicated: false,
    filtered: false,
    vialFilled: false,
  };
}

export function createInitialHplcWorkflow(): HplcWorkflowLog {
  return {
    std: createInitialPrepTrack('std'),
    smp: createInitialPrepTrack('smp'),
    airPurged: false,
    stdLoadedInTray: false,
    smpLoadedInTray: false,
    flowRateMlMin: 1.0,
    wavelengthNm: 254,
  };
}

/**
 * Classifies weighed mass against USP/BP 50.0 mg target.
 */
export function classifyWeighedMass(
  weighedMg: number
): 'empty' | 'under' | 'ideal' | 'borderline' | 'over' {
  if (weighedMg <= 0.05) return 'empty';
  if (weighedMg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG) return 'under';
  if (weighedMg > HPLC_ACCEPTABLE_WEIGHT_MAX_MG) return 'over';
  if (
    weighedMg >= HPLC_IDEAL_WEIGHT_MIN_MG &&
    weighedMg <= HPLC_IDEAL_WEIGHT_MAX_MG
  ) {
    return 'ideal';
  }
  return 'borderline';
}

/**
 * Computes realistic balance digital display in grams (0.0001 g resolution).
 * If user forgot to TARE, an empty weighing boat (~0.4125 g) offset appears.
 */
export function getBalanceReadoutGrams(track: HplcPrepTrack): number {
  const boatOffsetG = track.balanceTared ? 0 : 0.4125;
  return Number((boatOffsetG + track.weighedMg / 1000).toFixed(4));
}

/**
 * Computes an asymmetric EMG-like chromatographic peak shape at time t.
 * Higher tailingStrength stretches the right flank to visualize incomplete dissolution.
 */
function computePeakResponse(
  t: number,
  rt: number,
  heightMau: number,
  sigmaLeft: number,
  sigmaRight: number
): number {
  const dt = t - rt;
  const sigma = dt < 0 ? sigmaLeft : sigmaRight;
  return heightMau * Math.exp(-0.5 * (dt / sigma) ** 2);
}

/**
 * Deterministic pseudo-noise for skipped air-purge baseline oscillations and air spikes.
 */
function computeAirBubbleNoise(t: number, channelShift: number): number {
  const drift =
    18 * Math.sin(t * 2.9 + channelShift) +
    11 * Math.cos(t * 6.7 + channelShift * 1.4);
  const ripple = 7 * Math.sin(t * 19.3 + channelShift * 2.1);

  // Sharp air-bubble spikes at deterministic retention instants
  const spikes = [1.35, 2.75, 4.95, 6.4];
  let spikeSum = 0;
  for (let i = 0; i < spikes.length; i++) {
    const center = spikes[i] + channelShift * 0.12;
    const dist = t - center;
    spikeSum += (i % 2 === 0 ? 58 : -42) * Math.exp(-((dist / 0.055) ** 2));
  }
  return drift + ripple + spikeSum;
}

/**
 * Generates full 0..8 min live chromatogram series for STD and SMP channels.
 */
export function generateChromatogramSeries(
  workflow: HplcWorkflowLog,
  steps = 160
): ChromatogramPoint[] {
  const points: ChromatogramPoint[] = [];

  const stdWeightRatio = Math.max(0.1, workflow.std.weighedMg / HPLC_TARGET_WEIGHT_MG);
  const smpWeightRatio = Math.max(0.1, workflow.smp.weighedMg / HPLC_TARGET_WEIGHT_MG);

  const stdDissolution = workflow.std.sonicated ? 1.0 : 0.84;
  const smpDissolution = workflow.smp.sonicated ? 1.0 : 0.76;

  // Base peak height ~ 280 mAU at 50.0 mg Paracetamol standard
  const stdHeight = 280 * stdWeightRatio * stdDissolution;
  const smpHeight = 280 * smpWeightRatio * smpDissolution;

  const stdSigmaLeft = 0.14;
  const stdSigmaRight = workflow.std.sonicated ? 0.155 : 0.34;

  const smpSigmaLeft = 0.14;
  const smpSigmaRight = workflow.smp.sonicated ? 0.155 : 0.42;

  for (let i = 0; i <= steps; i++) {
    const t = Number(((i / steps) * HPLC_RUN_DURATION_MIN).toFixed(3));
    const microNoiseStd = 0.6 * Math.sin(t * 17.1) + 0.4 * Math.cos(t * 31.3);
    const microNoiseSmp = 0.6 * Math.cos(t * 15.7) + 0.4 * Math.sin(t * 29.1);

    const airNoiseStd = workflow.airPurged ? 0 : computeAirBubbleNoise(t, 0.3);
    const airNoiseSmp = workflow.airPurged ? 0 : computeAirBubbleNoise(t, 1.1);

    // Slight Rt shift when air bubbles disrupt pump flow consistency
    const rtShiftStd = workflow.airPurged ? 0 : -0.18;
    const rtShiftSmp = workflow.airPurged ? 0 : 0.24;

    const stdPeak = computePeakResponse(
      t,
      HPLC_TARGET_RT_MIN + rtShiftStd,
      stdHeight,
      stdSigmaLeft,
      stdSigmaRight
    );
    const smpPeak = computePeakResponse(
      t,
      HPLC_TARGET_RT_MIN + rtShiftSmp,
      smpHeight,
      smpSigmaLeft,
      smpSigmaRight
    );

    points.push({
      timeMin: t,
      stdMau: Number((4 + stdPeak + microNoiseStd + airNoiseStd).toFixed(2)),
      smpMau: Number((4 + smpPeak + microNoiseSmp + airNoiseSmp).toFixed(2)),
    });
  }

  return points;
}

/**
 * Evaluates a completed (or aborted) HPLC injection from the silent workflow log.
 */
export function evaluateHplcRun(workflow: HplcWorkflowLog): HplcEvaluationResult {
  const faults: HplcFaultCode[] = [];
  const unfiltered = !workflow.std.filtered || !workflow.smp.filtered;

  if (unfiltered) {
    faults.push('overpressure_unfiltered');
    return {
      passed: false,
      overpressureTriggered: true,
      peakPressureBar: HPLC_CLOGGED_PRESSURE_BAR,
      retentionTimeMin: 0,
      stdPeakArea: 0,
      smpPeakArea: 0,
      assayPercent: 0,
      tailingFactor: 0,
      baselineNoiseMau: 1.4,
      faults,
      primaryFault: 'overpressure_unfiltered',
      chromatogram: generateChromatogramSeries(workflow),
    };
  }

  if (!workflow.airPurged) {
    faults.push('air_in_lines');
  }

  if (!workflow.smp.sonicated || !workflow.std.sonicated) {
    faults.push('incomplete_dissolution');
  }

  // Compendial assay potency calculation relative to nominal 50.0 mg target
  // If user over-weighs SMP (> 52.5 mg), peak area scales up -> Assay > 105%
  // If user under-weighs SMP (< 47.5 mg), peak area scales down -> Assay < 95%
  const stdNominalMass = Math.max(1, workflow.std.weighedMg);
  const smpNominalMass = Math.max(1, workflow.smp.weighedMg);

  const stdDissolution = workflow.std.sonicated ? 1.0 : 0.88;
  const smpDissolution = workflow.smp.sonicated ? 1.0 : 0.81;

  // Integrate realistic area in mAU·s
  const baseAreaPer50Mg = 4820;
  const airDistortion = workflow.airPurged ? 1.0 : 0.91;

  const stdPeakArea = Math.round(
    baseAreaPer50Mg * (stdNominalMass / HPLC_TARGET_WEIGHT_MG) * stdDissolution
  );
  const smpPeakArea = Math.round(
    baseAreaPer50Mg *
      (smpNominalMass / HPLC_TARGET_WEIGHT_MG) *
      smpDissolution *
      airDistortion
  );

  // Calculated Potency % assuming compendial nominal 50.0 mg basis (USP/BP assay check)
  const assayPercent = Number(
    ((smpPeakArea / Math.max(1, stdPeakArea)) * 100).toFixed(1)
  );

  // Check STD weighing accuracy separately if STD was way off
  if (
    workflow.std.weighedMg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG ||
    workflow.std.weighedMg > HPLC_ACCEPTABLE_WEIGHT_MAX_MG
  ) {
    faults.push('std_weighing_error');
  }

  if (assayPercent > 105.0) {
    faults.push('oos_over_weighed');
  } else if (assayPercent < 95.0) {
    // Distinguish under-weighing vs incomplete dissolution cleanly
    if (workflow.smp.weighedMg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG) {
      faults.push('oos_under_weighed');
    } else if (!faults.includes('incomplete_dissolution')) {
      faults.push('oos_under_weighed');
    }
  }

  const tailingFactor =
    workflow.smp.sonicated && workflow.std.sonicated ? 1.08 : 2.34;
  const baselineNoiseMau = workflow.airPurged ? 1.2 : 46.5;

  const passed =
    faults.length === 0 && assayPercent >= 95.0 && assayPercent <= 105.0;

  return {
    passed,
    overpressureTriggered: false,
    peakPressureBar: workflow.airPurged
      ? HPLC_NORMAL_PRESSURE_BAR
      : HPLC_NORMAL_PRESSURE_BAR + 26,
    retentionTimeMin: workflow.airPurged ? HPLC_TARGET_RT_MIN : 4.44,
    stdPeakArea,
    smpPeakArea,
    assayPercent,
    tailingFactor,
    baselineNoiseMau,
    faults,
    primaryFault: faults[0] ?? null,
    chromatogram: generateChromatogramSeries(workflow),
  };
}

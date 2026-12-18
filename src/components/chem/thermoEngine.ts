import type { LocalizedText } from '../../types/lab';
import type { LabMistakeEntry, LabRunMode } from '../../types/labDiagnostics';
import { WEIGHING_BOAT_MASS_G, isParsedNumericNear } from './chemEngine';

/* -------------------------------------------------------------------------- */
/* Exact Stoichiometric & Thermodynamic Constants                             */
/* -------------------------------------------------------------------------- */

export const WATER_SPECIFIC_HEAT = 4.184; // J / (g · °C)
export const SOLUTION_DENSITY = 1.0; // g / mL
export const ROOM_TEMP_C = 22.0; // °C

export const TRUE_CALORIMETER_CONSTANT = 28.0; // J / °C
export const CAL_COLD_VOLUME_ML = 50.0;
export const CAL_WARM_VOLUME_ML = 50.0;
export const CAL_COLD_TEMP_C = 22.0;
export const CAL_WARM_TEMP_C = 62.0;
export const IDEAL_CAL_EQ_TEMP_C = 40.75; // exact: 40.7455 °C

export const NEUT_VOLUME_HCL_ML = 50.0;
export const NEUT_VOLUME_NAOH_ML = 50.0;
export const NEUT_MOLARITY = 1.0; // 1.000 M
export const NEUT_MOLES = 0.05; // 0.0500 mol
export const NEUT_SOLUTION_MASS_G = 100.0;
export const TRUE_DELTA_H_NEUT_KJ = -57.3; // kJ/mol (exothermic)
export const IDEAL_NEUT_DELTA_T_C = 6.42; // exact: +6.4180 °C
export const IDEAL_NEUT_T_EXTRAP_C = 28.42;

export const NH4NO3_MOLAR_MASS = 80.04; // g/mol
export const DISS_WATER_VOLUME_ML = 100.0;
export const DISS_TARGET_MASS_G = 8.004; // 0.1000 mol
export const DISS_MOLES_TARGET = 0.1;
export const DISS_SOLUTION_MASS_G = 108.0;
export const TRUE_DELTA_H_SOL_KJ = 25.7; // kJ/mol (endothermic)
export const IDEAL_DISS_DELTA_T_C = -5.36; // exact: -5.3556 °C
export const IDEAL_DISS_T_EXTRAP_C = 16.64;

export const THERMO_QC_TOLERANCE_PCT = 3.0; // ±3.0% acceptance limit

export const K_DOUBLE_CUP_CLOSED = 0.0018; // s^-1
export const K_SINGLE_CUP_CLOSED = 0.0055; // s^-1
export const K_LID_OPEN = 0.015; // s^-1
export const K_WARM_BEAKER_COOLING = 0.012; // s^-1

export const MIXING_T0_SEC = 20;
export const RUN_DURATION_SEC = 180;
export const PROBE_BOTTOM_BIAS_C = 0.35;

export type ThermoSceneId = 'scene1' | 'scene2' | 'scene3' | 'scene4';
export type ProbePlacement = 'out' | 'mid' | 'bottom';

export type ThermoMistakeCode =
  | 'SINGLE_CUP_INSULATION'
  | 'LID_LEFT_OPEN_CAL'
  | 'DELAYED_WARM_POUR'
  | 'SKIPPED_CALIBRATION'
  | 'LID_LEFT_OPEN_NEUT'
  | 'INSUFFICIENT_STIR_NEUT'
  | 'THERMOMETER_BOTTOM_BIAS_NEUT'
  | 'SKIPPED_TARE_SALT'
  | 'DRAFT_SHIELD_OPEN_SALT'
  | 'SALT_MASS_OFF_SPEC'
  | 'LID_LEFT_OPEN_DISS'
  | 'INSUFFICIENT_STIR_DISS'
  | 'THERMOMETER_BOTTOM_BIAS_DISS'
  | 'WRONG_SIGN_NEUT'
  | 'WRONG_SIGN_SOL'
  | 'WRONG_CALC_NEUT'
  | 'WRONG_CALC_SOL';

export interface ThermoAutopsyFinding extends LabMistakeEntry {
  code: ThermoMistakeCode;
  impactPct: number;
  title: LocalizedText;
}

export interface ThermalDataPoint {
  tSec: number;
  tempC: number;
}

export interface ExtrapolationFit {
  t1Sec: number;
  t2Sec: number;
  t1TempC: number;
  t2TempC: number;
  slopePerSec: number;
  tExtrapC: number;
  deltaTC: number;
}

export interface RunTelemetry {
  points: ThermalDataPoint[];
  doubleCup: boolean;
  lidClosed: boolean;
  stirPct: number;
  probePlacement: ProbePlacement;
  peakTempC: number;
  effectiveK: number;
  effectiveTauSec: number;
}

export interface ThermoCalorimetryState {
  mode: LabRunMode;
  scene: ThermoSceneId;

  // Shared calorimeter setup in Scene 1
  secondCupNested: boolean;
  coldWaterMl: number; // target 50.0 mL
  warmWaterMl: number; // target 50.0 mL
  warmWaterDelaySec: number; // seconds delayed before pouring warm water
  calLidClosed: boolean;
  calProbe: ProbePlacement;
  calStirPct: number; // 0..100
  calSimTimeSec: number; // 0..180
  calRunActive: boolean;
  calRunDone: boolean;
  calPoints: ThermalDataPoint[];
  calT1Sec: number;
  calT2Sec: number;
  calUserCcalStr: string;
  calCcalConfirmed: boolean;
  calSkipped: boolean;
  calHadOpenLid: boolean;
  calHadBottomBias: boolean;

  // Scene 2: Exothermic Neutralization (HCl + NaOH)
  hclMl: number; // target 50.0 mL
  naohMl: number; // target 50.0 mL
  neutLidClosed: boolean;
  neutProbe: ProbePlacement;
  neutStirPct: number;
  neutSimTimeSec: number;
  neutRunActive: boolean;
  neutRunDone: boolean;
  neutPoints: ThermalDataPoint[];
  neutHadOpenLid: boolean;
  neutHadSingleCup: boolean;
  neutHadBottomBias: boolean;
  neutT1Sec: number;
  neutT2Sec: number;

  // Scene 3: Endothermic Dissolution (NH4NO3 + analytical balance)
  shieldOpen: boolean;
  boatOnPan: boolean;
  isTared: boolean;
  saltAddedGrams: number;
  closedShieldAtConfirm: boolean;
  saltWeighedConfirmed: boolean;
  saltDumpedToCup: boolean;
  dissWaterMl: number; // prefilled 100.0 mL
  dissLidClosed: boolean;
  dissProbe: ProbePlacement;
  dissStirPct: number;
  dissSimTimeSec: number;
  dissRunActive: boolean;
  dissRunDone: boolean;
  dissPoints: ThermalDataPoint[];
  dissHadOpenLid: boolean;
  dissHadSingleCup: boolean;
  dissHadBottomBias: boolean;
  dissT1Sec: number;
  dissT2Sec: number;

  // Scene 4: Calculations & Final Verdict
  deltaHNeutInputStr: string;
  deltaHSolInputStr: string;
  submitted: boolean;
  errorsLog: ThermoMistakeCode[];
}

export interface ThermoEvaluationResult {
  usedCcal: number;
  trueCalEqTempC: number;
  measuredCcal: number;
  trueSaltMassG: number;
  trueSaltMoles: number;
  dissolvedFraction: number;

  neutFit: ExtrapolationFit;
  dissFit: ExtrapolationFit;

  computedDeltaHNeutKj: number; // from user's curve & usedCcal
  computedDeltaHSolKj: number;
  trueDeltaHNeutKj: number;
  trueDeltaHSolKj: number;

  reportedDeltaHNeutKj: number | null;
  reportedDeltaHSolKj: number | null;

  neutErrorPct: number;
  solErrorPct: number;
  neutSignCorrect: boolean;
  solSignCorrect: boolean;
  neutInSpec: boolean;
  solInSpec: boolean;
  passed: boolean;
  score: number;
  findings: ThermoAutopsyFinding[];
}

export function createInitialThermoState(
  mode: LabRunMode = 'guided'
): ThermoCalorimetryState {
  return {
    mode,
    scene: 'scene1',

    secondCupNested: false,
    coldWaterMl: 0,
    warmWaterMl: 0,
    warmWaterDelaySec: 0,
    calLidClosed: false,
    calProbe: 'out',
    calStirPct: 0,
    calSimTimeSec: 0,
    calRunActive: false,
    calRunDone: false,
    calPoints: [{ tSec: 0, tempC: ROOM_TEMP_C }],
    calT1Sec: 65,
    calT2Sec: 155,
    calUserCcalStr: '',
    calCcalConfirmed: false,
    calSkipped: false,
    calHadOpenLid: false,
    calHadBottomBias: false,

    hclMl: 0,
    naohMl: 0,
    neutLidClosed: false,
    neutProbe: 'out',
    neutStirPct: 0,
    neutSimTimeSec: 0,
    neutRunActive: false,
    neutRunDone: false,
    neutPoints: [{ tSec: 0, tempC: ROOM_TEMP_C }],
    neutHadOpenLid: false,
    neutHadSingleCup: false,
    neutHadBottomBias: false,
    neutT1Sec: 65,
    neutT2Sec: 155,

    shieldOpen: false,
    boatOnPan: false,
    isTared: false,
    saltAddedGrams: 0,
    closedShieldAtConfirm: false,
    saltWeighedConfirmed: false,
    saltDumpedToCup: false,
    dissWaterMl: DISS_WATER_VOLUME_ML,
    dissLidClosed: false,
    dissProbe: 'out',
    dissStirPct: 0,
    dissSimTimeSec: 0,
    dissRunActive: false,
    dissRunDone: false,
    dissPoints: [{ tSec: 0, tempC: ROOM_TEMP_C }],
    dissHadOpenLid: false,
    dissHadSingleCup: false,
    dissHadBottomBias: false,
    dissT1Sec: 65,
    dissT2Sec: 155,

    deltaHNeutInputStr: '',
    deltaHSolInputStr: '',
    submitted: false,
    errorsLog: [],
  };
}

/* -------------------------------------------------------------------------- */
/* Core Thermodynamic & Newtonian Cooling Physics                             */
/* -------------------------------------------------------------------------- */

export function getCoolingConstant(doubleCup: boolean, lidClosed: boolean): number {
  if (!lidClosed) return K_LID_OPEN;
  return doubleCup ? K_DOUBLE_CUP_CLOSED : K_SINGLE_CUP_CLOSED;
}

export function getWarmBeakerTempAfterDelay(delaySec: number): number {
  const extraDelay = Math.max(0, delaySec - 6);
  if (extraDelay <= 0) return CAL_WARM_TEMP_C;
  return ROOM_TEMP_C + (CAL_WARM_TEMP_C - ROOM_TEMP_C) * Math.exp(-K_WARM_BEAKER_COOLING * extraDelay);
}

export function computeIdealCalibrationTemp(
  coldMl = CAL_COLD_VOLUME_ML,
  warmMl = CAL_WARM_VOLUME_ML,
  warmTempC = CAL_WARM_TEMP_C,
  coldTempC = CAL_COLD_TEMP_C,
  cCal = TRUE_CALORIMETER_CONSTANT
): number {
  const mCold = Math.max(1, coldMl) * SOLUTION_DENSITY;
  const mWarm = Math.max(1, warmMl) * SOLUTION_DENSITY;
  const num = mWarm * WATER_SPECIFIC_HEAT * warmTempC + (mCold * WATER_SPECIFIC_HEAT + cCal) * coldTempC;
  const den = mWarm * WATER_SPECIFIC_HEAT + mCold * WATER_SPECIFIC_HEAT + cCal;
  return num / den;
}

export function computeExperimentalCcal(
  tEqC: number,
  coldMl = CAL_COLD_VOLUME_ML,
  warmMl = CAL_WARM_VOLUME_ML,
  warmTempC = CAL_WARM_TEMP_C,
  coldTempC = CAL_COLD_TEMP_C
): number {
  const mCold = Math.max(1, coldMl) * SOLUTION_DENSITY;
  const mWarm = Math.max(1, warmMl) * SOLUTION_DENSITY;
  const dCold = tEqC - coldTempC;
  if (dCold <= 0.1) return 0;
  const qWarmLost = mWarm * WATER_SPECIFIC_HEAT * (warmTempC - tEqC);
  const qColdGained = mCold * WATER_SPECIFIC_HEAT * dCold;
  const cCal = (qWarmLost - qColdGained) / dCold;
  return Math.max(0, Math.round(cCal * 100) / 100);
}

export function getEquilibrationTauSec(stirPct: number): number {
  if (stirPct >= 70) return 3.6;
  if (stirPct >= 40) return 9.0;
  return 22.0;
}

export function getDissolvedFraction(stirPct: number): number {
  if (stirPct >= 65) return 1.0;
  if (stirPct >= 35) return 0.9;
  return 0.78;
}

/**
 * Simulates a 0..180 s calorimeter temperature curve using RK2/sub-stepped
 * Newtonian heat transfer:
 *   dT/dt = (dQ_rxn / dt) / C_tot - k * (T - T_room)
 * Mixing occurs cleanly at t0 = 20 s.
 */
export function simulateThermalCurve(params: {
  tInitC?: number;
  qReactionJ: number; // + for heat released into solution (exothermic / warm mix), - for endothermic
  cTotalJPerC: number;
  doubleCup: boolean;
  lidClosed: boolean;
  stirPct: number;
  probePlacement: ProbePlacement;
  durationSec?: number;
  t0Sec?: number;
}): RunTelemetry {
  const tInitC = params.tInitC ?? ROOM_TEMP_C;
  const t0Sec = params.t0Sec ?? MIXING_T0_SEC;
  const durationSec = params.durationSec ?? RUN_DURATION_SEC;
  const effectiveK = getCoolingConstant(params.doubleCup, params.lidClosed);
  const effectiveTauSec = getEquilibrationTauSec(params.stirPct);
  const cTot = Math.max(50, params.cTotalJPerC);

  const probeBias =
    params.probePlacement === 'bottom'
      ? params.qReactionJ >= 0
        ? PROBE_BOTTOM_BIAS_C
        : -PROBE_BOTTOM_BIAS_C
      : 0;

  const dtSub = 0.25;
  const stepsPerSec = Math.round(1 / dtSub);
  let tCurrent = tInitC;
  let peakTempC = tInitC + probeBias;
  const points: ThermalDataPoint[] = [];

  for (let sec = 0; sec <= durationSec; sec++) {
    const measured = Math.round((tCurrent + probeBias) * 100) / 100;
    points.push({ tSec: sec, tempC: measured });

    if (params.qReactionJ >= 0) {
      if (measured > peakTempC) peakTempC = measured;
    } else {
      if (measured < peakTempC) peakTempC = measured;
    }

    if (sec === durationSec) break;
    for (let s = 0; s < stepsPerSec; s++) {
      const tStart = sec + s * dtSub;
      const tEnd = tStart + dtSub;
      let dTHeat = 0;
      if (tEnd > t0Sec) {
        const a = Math.max(tStart, t0Sec) - t0Sec;
        const b = tEnd - t0Sec;
        const fracReleased = Math.exp(-a / effectiveTauSec) - Math.exp(-b / effectiveTauSec);
        dTHeat = (params.qReactionJ * fracReleased) / cTot;
      }
      // Exact exponential Newtonian cooling toward T_room over dtSub
      const coolingFactor = Math.exp(-effectiveK * dtSub);
      tCurrent = ROOM_TEMP_C + (tCurrent - ROOM_TEMP_C) * coolingFactor + dTHeat;
    }
  }

  return {
    points,
    doubleCup: params.doubleCup,
    lidClosed: params.lidClosed,
    stirPct: params.stirPct,
    probePlacement: params.probePlacement,
    peakTempC,
    effectiveK,
    effectiveTauSec,
  };
}

/**
 * Generates deterministic curves matching the exact state of each scene.
 */
export function buildCalibrationCurve(state: ThermoCalorimetryState): RunTelemetry {
  const coldMl = Math.max(20, state.coldWaterMl || CAL_COLD_VOLUME_ML);
  const warmMl = Math.max(20, state.warmWaterMl || CAL_WARM_VOLUME_ML);
  const effectiveWarmTemp = getWarmBeakerTempAfterDelay(state.warmWaterDelaySec);
  const cTot =
    (coldMl + warmMl) * SOLUTION_DENSITY * WATER_SPECIFIC_HEAT +
    TRUE_CALORIMETER_CONSTANT;
  const qMix =
    warmMl * SOLUTION_DENSITY * WATER_SPECIFIC_HEAT * (effectiveWarmTemp - CAL_COLD_TEMP_C);
  const lidClosed = state.calLidClosed && !state.calHadOpenLid;
  const probePlacement: ProbePlacement = state.calHadBottomBias
    ? 'bottom'
    : state.calProbe === 'out'
      ? 'mid'
      : state.calProbe;

  return simulateThermalCurve({
    tInitC: CAL_COLD_TEMP_C,
    qReactionJ: qMix,
    cTotalJPerC: cTot,
    doubleCup: state.secondCupNested,
    lidClosed,
    stirPct: state.calStirPct,
    probePlacement,
  });
}

export function buildNeutralizationCurve(state: ThermoCalorimetryState): RunTelemetry {
  const hclMl = Math.max(10, state.hclMl || NEUT_VOLUME_HCL_ML);
  const naohMl = Math.max(10, state.naohMl || NEUT_VOLUME_NAOH_ML);
  const limitingMol = (Math.min(hclMl, naohMl) / 1000) * NEUT_MOLARITY;
  const mSol = (hclMl + naohMl) * SOLUTION_DENSITY;
  const cTot = mSol * WATER_SPECIFIC_HEAT + TRUE_CALORIMETER_CONSTANT;
  const qReleased = limitingMol * Math.abs(TRUE_DELTA_H_NEUT_KJ) * 1000;
  const lidClosed = state.neutLidClosed && !state.neutHadOpenLid;
  const doubleCup = state.secondCupNested && !state.neutHadSingleCup;
  const probePlacement: ProbePlacement = state.neutHadBottomBias
    ? 'bottom'
    : state.neutProbe === 'out'
      ? 'mid'
      : state.neutProbe;

  return simulateThermalCurve({
    tInitC: ROOM_TEMP_C,
    qReactionJ: qReleased,
    cTotalJPerC: cTot,
    doubleCup,
    lidClosed,
    stirPct: state.neutStirPct,
    probePlacement,
  });
}

export function buildDissolutionCurve(state: ThermoCalorimetryState): RunTelemetry {
  const rawSalt = state.saltAddedGrams > 0 ? state.saltAddedGrams : DISS_TARGET_MASS_G;
  const trueSaltMass = state.saltWeighedConfirmed ? rawSalt : DISS_TARGET_MASS_G;
  const dissolvedFrac = getDissolvedFraction(state.dissStirPct);
  const moles = (trueSaltMass / NH4NO3_MOLAR_MASS) * dissolvedFrac;
  const mSol = (state.dissWaterMl || DISS_WATER_VOLUME_ML) * SOLUTION_DENSITY + trueSaltMass;
  const cTot = mSol * WATER_SPECIFIC_HEAT + TRUE_CALORIMETER_CONSTANT;
  const qAbsorbed = -moles * TRUE_DELTA_H_SOL_KJ * 1000;
  const lidClosed = state.dissLidClosed && !state.dissHadOpenLid;
  const doubleCup = state.secondCupNested && !state.dissHadSingleCup;
  const probePlacement: ProbePlacement = state.dissHadBottomBias
    ? 'bottom'
    : state.dissProbe === 'out'
      ? 'mid'
      : state.dissProbe;

  return simulateThermalCurve({
    tInitC: ROOM_TEMP_C,
    qReactionJ: qAbsorbed,
    cTotalJPerC: cTot,
    doubleCup,
    lidClosed,
    stirPct: state.dissStirPct,
    probePlacement,
  });
}

/* -------------------------------------------------------------------------- */
/* Graphical Linear Back-Extrapolation to t0                                  */
/* -------------------------------------------------------------------------- */

export function interpolateCurveTemp(points: ThermalDataPoint[], tSec: number): number {
  if (points.length === 0) return ROOM_TEMP_C;
  const clamped = Math.max(points[0].tSec, Math.min(points[points.length - 1].tSec, tSec));
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (clamped >= a.tSec && clamped <= b.tSec) {
      const span = Math.max(0.0001, b.tSec - a.tSec);
      const frac = (clamped - a.tSec) / span;
      return a.tempC + (b.tempC - a.tempC) * frac;
    }
  }
  return points[points.length - 1].tempC;
}

export function computeBackExtrapolation(
  points: ThermalDataPoint[],
  t1Sec: number,
  t2Sec: number,
  t0Sec = MIXING_T0_SEC,
  baselineTempC = ROOM_TEMP_C
): ExtrapolationFit {
  const safeT1 = Math.max(t0Sec + 20, Math.min(160, Math.min(t1Sec, t2Sec - 15)));
  const safeT2 = Math.max(safeT1 + 15, Math.min(RUN_DURATION_SEC, Math.max(t2Sec, safeT1 + 15)));
  const t1TempC = interpolateCurveTemp(points, safeT1);
  const t2TempC = interpolateCurveTemp(points, safeT2);
  const slopePerSec = (t2TempC - t1TempC) / (safeT2 - safeT1);
  const tExtrapC = t1TempC + slopePerSec * (t0Sec - safeT1);
  const deltaTC = tExtrapC - baselineTempC;
  return {
    t1Sec: safeT1,
    t2Sec: safeT2,
    t1TempC: Math.round(t1TempC * 100) / 100,
    t2TempC: Math.round(t2TempC * 100) / 100,
    slopePerSec,
    tExtrapC: Math.round(tExtrapC * 100) / 100,
    deltaTC: Math.round(deltaTC * 100) / 100,
  };
}

export function computeSignedNumber(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/\u2212/g, '-') // normalize unicode minus
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
  if (!cleaned) return null;
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : null;
}

/* -------------------------------------------------------------------------- */
/* Diagnostic Evaluation & Autopsy Engine                                     */
/* -------------------------------------------------------------------------- */

function makeThermoFinding(
  code: ThermoMistakeCode,
  severity: 'critical' | 'major' | 'minor',
  impactPct: number,
  title: LocalizedText,
  whatWentWrong: LocalizedText,
  whyThisHappened: LocalizedText,
  whatIsCorrect: LocalizedText
): ThermoAutopsyFinding {
  return {
    id: `thermo-${code}`,
    code,
    severity,
    impactPct,
    title,
    whatWentWrong,
    whyThisHappened,
    whatIsCorrect,
  };
}

export function evaluateThermoLab(state: ThermoCalorimetryState): ThermoEvaluationResult {
  const findings: ThermoAutopsyFinding[] = [];

  // 1. Calibration C_cal evaluation
  const calPoints =
    state.calPoints.length >= 30 ? state.calPoints : buildCalibrationCurve(state).points;
  const calFit = computeBackExtrapolation(
    calPoints,
    state.calT1Sec,
    state.calT2Sec,
    MIXING_T0_SEC,
    CAL_COLD_TEMP_C
  );
  const measuredCcal = computeExperimentalCcal(
    calFit.tExtrapC,
    state.coldWaterMl || CAL_COLD_VOLUME_ML,
    state.warmWaterMl || CAL_WARM_VOLUME_ML,
    getWarmBeakerTempAfterDelay(state.warmWaterDelaySec),
    CAL_COLD_TEMP_C
  );

  const parsedUserCcal = computeSignedNumber(state.calUserCcalStr);
  const usedCcal = state.calSkipped
    ? 0
    : parsedUserCcal !== null && parsedUserCcal >= 0 && parsedUserCcal <= 100
      ? parsedUserCcal
      : state.calCcalConfirmed
        ? measuredCcal
        : TRUE_CALORIMETER_CONSTANT;

  if (!state.secondCupNested) {
    findings.push(
      makeThermoFinding(
        'SINGLE_CUP_INSULATION',
        'major',
        -6.5,
        {
          ar: 'استخدام كوب عازل واحد فقط',
          en: 'Single Polystyrene Cup Insulation',
        },
        {
          ar: 'لم يتم إدخال الكوب الثاني داخل الكوب الأول لتشكيل جدار عازل مزدوج.',
          en: 'The second foam cup was not nested inside the first cup for double-wall insulation.',
        },
        {
          ar: 'تضاعف ثابت التبادل الحراري مع الهواء (k = 0.0055 s⁻¹ بدلاً من 0.0018 s⁻¹)، مما أدى لتسرب حراري متسارع وتسطّح المنحنى.',
          en: 'Thermal leakage increased over 3× (k = 0.0055 vs. 0.0018 s⁻¹), depressing exothermic peaks and warming endothermic troughs.',
        },
        {
          ar: 'ضع الكوبين متداخلين مع طبقة الهواء المحصورة بينهما قبل إضافة أي محلول.',
          en: 'Always nest both polystyrene cups tightly inside the protective beaker before pouring liquids.',
        }
      )
    );
  }

  if (state.calSkipped) {
    findings.push(
      makeThermoFinding(
        'SKIPPED_CALIBRATION',
        'major',
        -6.3,
        {
          ar: 'تخطي معايرة ثابت المسعر (C_cal = 0)',
          en: 'Skipped Calorimeter Constant Calibration (C_cal = 0)',
        },
        {
          ar: 'تم تجاهل حساب السعة الحرارية للمسعر واعتبار C_cal = 0 J/°C.',
          en: 'Calorimeter heat capacity calibration was skipped, assuming C_cal = 0 J/°C.',
        },
        {
          ar: 'يمتص جدار الكوب والمحرار والمحرّك نحو 28.0 J/°C؛ إهمالها يخفض قيمة |ΔH| المحسوبة بنحو 6.3%.',
          en: 'The cup walls, probe, and stirrer absorb 28.0 J/°C; omitting C_cal systematically underestimates |ΔH| by ~6.3%.',
        },
        {
          ar: 'نفّذ خلط 50.0 mL ماء بارد و 50.0 mL ماء ساخن واحسب C_cal = 28.0 J/°C لإدخاله في معادلات الطاقة.',
          en: 'Run the cold + warm water calibration first and include C_cal (≈ 28.0 J/°C) in q_rxn = -(m·c + C_cal)·ΔT.',
        }
      )
    );
  }

  if (state.calHadOpenLid) {
    findings.push(
      makeThermoFinding(
        'LID_LEFT_OPEN_CAL',
        'major',
        -12.0,
        {
          ar: 'ترك الغطاء مفتوحاً أثناء المعايرة',
          en: 'Lid Left Open During Calibration',
        },
        {
          ar: 'بدأ قياس المعايرة والغطاء العازل مفتوح مما سمح بتبخّر وفقدان حراري سريع.',
          en: 'The insulating lid was left open during calibration mixing.',
        },
        {
          ar: 'ارتفع معامل الفقد الحراري إلى k = 0.0150 s⁻¹ فبرد الخليط الساخن بسرعة كبيرة مقارنة بالمسعر المغلق.',
          en: 'Heat loss surged to k = 0.0150 s⁻¹ via convection and evaporation, distorting equilibrium temperature.',
        },
        {
          ar: 'أغلق الغطاء العازل فوراً بعد سكب الماء الساخن.',
          en: 'Snap the insulated lid shut immediately after adding the warm water.',
        }
      )
    );
  }

  if (state.warmWaterDelaySec > 6) {
    findings.push(
      makeThermoFinding(
        'DELAYED_WARM_POUR',
        'minor',
        -Math.round(((CAL_WARM_TEMP_C - getWarmBeakerTempAfterDelay(state.warmWaterDelaySec)) / 40) * 1000) / 10,
        {
          ar: 'تأخر سكب الماء الساخن',
          en: 'Delayed Pour of Warm Water',
        },
        {
          ar: `تأخرت ${Math.round(state.warmWaterDelaySec)} s قبل سكب الماء الساخن فبرد إلى ${getWarmBeakerTempAfterDelay(state.warmWaterDelaySec).toFixed(2)} °C.`,
          en: `Delayed ${Math.round(state.warmWaterDelaySec)} s before pouring; warm water cooled to ${getWarmBeakerTempAfterDelay(state.warmWaterDelaySec).toFixed(2)} °C.`,
        },
        {
          ar: 'الحساب بافتراض 62.00 °C يضخّم ثابت المسعر C_cal ظاهرياً لأن الماء فقد حرارة في الهواء قبل الخلط.',
          en: 'Assuming 62.00 °C inflates the apparent C_cal because heat escaped before entering the calorimeter.',
        },
        {
          ar: 'اسكب الماء الساخن بسرعة (خلال 6 ثوانٍ) فور رفعه عن السخان.',
          en: 'Transfer warm water rapidly (within 6 seconds) after removing from the hotplate.',
        }
      )
    );
  }

  // 2. Neutralization (Scene 2)
  const neutPoints =
    state.neutPoints.length >= 30 ? state.neutPoints : buildNeutralizationCurve(state).points;
  const neutFit = computeBackExtrapolation(
    neutPoints,
    state.neutT1Sec,
    state.neutT2Sec,
    MIXING_T0_SEC,
    ROOM_TEMP_C
  );

  // Use true peak/extrapolation deltaT without probe bias removed when computing experimental result
  const neutEffectiveMoles =
    (Math.min(state.hclMl || NEUT_VOLUME_HCL_ML, state.naohMl || NEUT_VOLUME_NAOH_ML) / 1000) *
    NEUT_MOLARITY;
  const neutMass =
    ((state.hclMl || NEUT_VOLUME_HCL_ML) + (state.naohMl || NEUT_VOLUME_NAOH_ML)) * SOLUTION_DENSITY;
  const qNeutJ = -(neutMass * WATER_SPECIFIC_HEAT + usedCcal) * neutFit.deltaTC;
  const computedDeltaHNeutKj =
    neutEffectiveMoles > 0 ? Math.round((qNeutJ / neutEffectiveMoles / 1000) * 100) / 100 : 0;

  if (state.neutHadOpenLid) {
    findings.push(
      makeThermoFinding(
        'LID_LEFT_OPEN_NEUT',
        'critical',
        -14.6,
        {
          ar: 'ترك الغطاء مفتوحاً أثناء تفاعل التعادل',
          en: 'Lid Left Open During Neutralization',
        },
        {
          ar: 'أُجري تفاعل HCl + NaOH دون إحكام الغطاء العازل.',
          en: 'Exothermic neutralization ran with the insulated lid open.',
        },
        {
          ar: 'أدى الفقد الحراري للهواء المحيط (k = 0.0150 s⁻¹) إلى انخفاض القمة الحرارية ΔT بنحو 14–16%.',
          en: 'Severe ambient heat loss (k = 0.0150 s⁻¹) depressed ΔT and underestimated exothermic heat released.',
        },
        {
          ar: 'أغلق الغطاء العازل مباشرة بعد إضافة NaOH واستخدم الاستقراء الخطي العكسي عند t₀.',
          en: 'Close the insulated lid right after adding NaOH and extrapolate the linear cooling tail to t₀.',
        }
      )
    );
  }

  if (state.neutStirPct < 65 && state.neutRunDone) {
    findings.push(
      makeThermoFinding(
        'INSUFFICIENT_STIR_NEUT',
        'minor',
        -5.0,
        {
          ar: 'تقليب غير كافٍ في تفاعل التعادل',
          en: 'Insufficient Stirring During Neutralization',
        },
        {
          ar: `نسبة التحريك بلغت ${Math.round(state.neutStirPct)}% فقط أثناء خلط الحمض والقاعدة.`,
          en: `Stirring homogeneity reached only ${Math.round(state.neutStirPct)}% during acid-base mixing.`,
        },
        {
          ar: 'بطؤ التجانس يطيل ثابت الزمن الحراري مما يولّد قمة مستديرة ومنخفضة عن القيمة المثالية.',
          en: 'Slow mixing lengthens thermal equilibration time, rounding and lowering the measured peak temperature.',
        },
        {
          ar: 'حرّك المحرّك السلكي للأعلى والأسفل باستمرار حتى تبلغ الكفاءة 70% فأكثر.',
          en: 'Stroke the wire loop stirrer steadily up and down until homogeneity exceeds 70%.',
        }
      )
    );
  }

  if (state.neutHadBottomBias) {
    findings.push(
      makeThermoFinding(
        'THERMOMETER_BOTTOM_BIAS_NEUT',
        'minor',
        5.4,
        {
          ar: 'ملامسة المحرار لقاع الكوب في التعادل',
          en: 'Thermometer Contact Bias (Neutralization)',
        },
        {
          ar: 'ارتكز مسبار المحرار على الجدار السفلي بدلاً من منتصف المحلول.',
          en: 'The stainless probe touched the bottom cup wall instead of mid-liquid depth.',
        },
        {
          ar: 'يضيف التماس مع الجدار انحيازاً حرارياً ثابتاً مقداره +0.35 °C يشوّه ΔT الفعلي.',
          en: 'Wall contact introduces a systematic +0.35 °C reading bias over bulk solution temperature.',
        },
        {
          ar: 'ثبّت المسبار عبر فتحة الغطاء في منتصف عمق السائل دون ملامسة القاع.',
          en: 'Suspend the probe through the lid port at mid-liquid depth, clear of walls and floor.',
        }
      )
    );
  }

  // 3. Endothermic Dissolution (Scene 3)
  const trueSaltMassG = state.saltWeighedConfirmed
    ? Math.max(0, state.saltAddedGrams)
    : DISS_TARGET_MASS_G;
  const dissolvedFraction = getDissolvedFraction(state.dissStirPct);
  const trueSaltMoles = (trueSaltMassG / NH4NO3_MOLAR_MASS) * dissolvedFraction;

  if (!state.isTared && state.boatOnPan) {
    findings.push(
      makeThermoFinding(
        'SKIPPED_TARE_SALT',
        'critical',
        -18.1,
        {
          ar: 'تجاهل زر التصفير (TARE) عند وزن NH₄NO₃',
          en: 'Skipped Balance TARE (1.4500 g Boat Error)',
        },
        {
          ar: `لم يُصفَّر قارب الوزن (1.4500 g)، فكانت الكتلة الحقيقية للملح ${trueSaltMassG.toFixed(4)} g فقط.`,
          en: `Empty weighing boat (1.4500 g) was not tared; true NH₄NO₃ mass transferred was only ${trueSaltMassG.toFixed(4)} g.`,
        },
        {
          ar: 'نقص كمية الملح بمقدار 1.4500 g قلّص |ΔT| بنسبة 18.1% مباشرة، ما يسبّب خطأً منهجياً ضخماً في ΔH_sol.',
          en: 'Weighing 1.4500 g less NH₄NO₃ shrinks |ΔT| by 18.1%, severely underestimating endothermic ΔH_sol.',
        },
        {
          ar: 'ضع قارب الوزن النظيف واضغط زر TARE لقراءة 0.0000 g قبل إضافة بلورات NH₄NO₃.',
          en: 'Place the empty boat on the pan and press TARE (0.0000 g) before scooping NH₄NO₃ crystals.',
        }
      )
    );
  }

  if (!state.closedShieldAtConfirm && state.saltWeighedConfirmed) {
    findings.push(
      makeThermoFinding(
        'DRAFT_SHIELD_OPEN_SALT',
        'minor',
        -1.2,
        {
          ar: 'إبقاء حاجز الهواء مفتوحاً أثناء وزن الملح',
          en: 'Draft Shield Open During Salt Weighing',
        },
        {
          ar: 'تم تثبيت وزن NH₄NO₃ دون إغلاق الباب الزجاجي للميزان.',
          en: 'Salt mass was confirmed while the analytical draft shield remained open.',
        },
        {
          ar: 'تيارات الهواء الدقيقة تُدخل تذبذباً ±0.0035 g على الرقم العشري الرابع.',
          en: 'Lab air currents induce ±0.0035 g micro-drift on the 0.1 mg decimal place.',
        },
        {
          ar: 'أغلق حاجز الهواء الزجاجي وانتظر مؤشر الاستقرار (STABLE).',
          en: 'Shut the draft shield door and wait for STABLE before transferring.',
        }
      )
    );
  }

  if (state.isTared && Math.abs(trueSaltMassG - DISS_TARGET_MASS_G) > 0.15) {
    const pct = ((trueSaltMassG - DISS_TARGET_MASS_G) / DISS_TARGET_MASS_G) * 100;
    findings.push(
      makeThermoFinding(
        'SALT_MASS_OFF_SPEC',
        'major',
        Math.round(pct * 10) / 10,
        {
          ar: 'وزن NH₄NO₃ خارج النطاق المستهدف',
          en: 'NH₄NO₃ Mass Off Target Specification',
        },
        {
          ar: `الكتلة الموزونة ${trueSaltMassG.toFixed(4)} g بدلاً من الهدف 8.0040 g.`,
          en: `Weighed mass was ${trueSaltMassG.toFixed(4)} g instead of target 8.0040 g.`,
        },
        {
          ar: 'الكتلة تؤثر طردياً في مقدار الحرارة الممتصة وانخفاض درجة الحرارة ΔT.',
          en: 'Heat absorbed scales linearly with moles of NH₄NO₃ dissolved.',
        },
        {
          ar: 'اضبط الكتلة عند 8.0040 g (0.1000 mol) بدقة ±0.10 g.',
          en: 'Dose precisely 8.0040 g (0.1000 mol) of NH₄NO₃ within ±0.10 g.',
        }
      )
    );
  }

  const dissPoints =
    state.dissPoints.length >= 30 ? state.dissPoints : buildDissolutionCurve(state).points;
  const dissFit = computeBackExtrapolation(
    dissPoints,
    state.dissT1Sec,
    state.dissT2Sec,
    MIXING_T0_SEC,
    ROOM_TEMP_C
  );

  const dissMass = (state.dissWaterMl || DISS_WATER_VOLUME_ML) * SOLUTION_DENSITY + DISS_TARGET_MASS_G;
  const qDissJ = -(dissMass * WATER_SPECIFIC_HEAT + usedCcal) * dissFit.deltaTC;
  // Lab analyst calculates using target moles (0.1000 mol) unless they know true mass
  const reportedAssumedMoles = state.isTared
    ? (Math.max(0.01, state.saltAddedGrams || DISS_TARGET_MASS_G) / NH4NO3_MOLAR_MASS)
    : DISS_MOLES_TARGET;
  const computedDeltaHSolKj = Math.round((qDissJ / reportedAssumedMoles / 1000) * 100) / 100;

  if (state.dissHadOpenLid) {
    findings.push(
      makeThermoFinding(
        'LID_LEFT_OPEN_DISS',
        'critical',
        -13.8,
        {
          ar: 'ترك الغطاء مفتوحاً أثناء الذوبان الماص للحرارة',
          en: 'Lid Left Open During Endothermic Dissolution',
        },
        {
          ar: 'تسرّبت حرارة الهواء الدافئ إلى داخل المحلول البارد لعدم إغلاق الغطاء.',
          en: 'Ambient room heat entered the cold NH₄NO₃ solution through the open lid.',
        },
        {
          ar: 'رفع التبادل الحراري (k = 0.0150 s⁻¹) أدنى درجة حرارة T_min فظهرت |ΔT| أقل بكثير من الحقيقة.',
          en: 'Rapid warming (k = 0.0150 s⁻¹) raised the trough temperature, underestimating endothermic heat absorbed.',
        },
        {
          ar: 'أغلق الغطاء فوراً بعد سكب بلورات نترات الأمونيوم.',
          en: 'Snap the insulated lid shut immediately after adding NH₄NO₃ crystals.',
        }
      )
    );
  }

  if (state.dissStirPct < 65 && state.dissRunDone) {
    findings.push(
      makeThermoFinding(
        'INSUFFICIENT_STIR_DISS',
        'major',
        Math.round((dissolvedFraction - 1) * 1000) / 10,
        {
          ar: 'بقاء بلورات NH₄NO₃ غير ذائبة بسبب ضعف التحريك',
          en: 'Undissolved NH₄NO₃ Crystals (Weak Stirring)',
        },
        {
          ar: `لم تذب البلورات بالكامل (نسبة الذوبان ≈ ${Math.round(dissolvedFraction * 100)}%) نتيجة توقف التحريك مبكراً.`,
          en: `Incomplete dissolution (~${Math.round(dissolvedFraction * 100)}% dissolved) left crystals settled at the bottom.`,
        },
        {
          ar: 'البلورات المترسبة لا تمتص حرارة التميّه، مما يقلص |ΔT| ويشوّه ΔH_sol.',
          en: 'Undissolved solid absorbs zero hydration heat, reducing measured |ΔT| and ΔH_sol.',
        },
        {
          ar: 'استمر بالتحريك صعوداً وهبوطاً حتى اختفاء البلورات البيضاء تماماً (≥ 70%).',
          en: 'Stir continuously until all white NH₄NO₃ crystals visibly disappear (≥ 70%).',
        }
      )
    );
  }

  if (state.dissHadBottomBias) {
    findings.push(
      makeThermoFinding(
        'THERMOMETER_BOTTOM_BIAS_DISS',
        'minor',
        6.5,
        {
          ar: 'ملامسة المحرار لقاع الكوب في الذوبان',
          en: 'Thermometer Contact Bias (Dissolution)',
        },
        {
          ar: 'لمس مسبار المحرار قاع المسعر وأدخل انحيازاً قدره -0.35 °C.',
          en: 'Probe rested on the bottom wall, injecting a -0.35 °C artifact.',
        },
        {
          ar: 'القراءة المنخفضة اصطناعياً تضخّم |ΔT| وتُعطي قيمة أعلى من +25.70 kJ/mol.',
          en: 'Artificially lower trough temperature exaggerates |ΔT| above the true value.',
        },
        {
          ar: 'ارفع المسبار ليبقى معلقاً في منتصف عمق المحلول.',
          en: 'Position the probe cleanly at mid-liquid depth.',
        }
      )
    );
  }

  // 4. User-entered ΔH Calculation & Sign Checks
  const reportedDeltaHNeutKj = computeSignedNumber(state.deltaHNeutInputStr);
  const reportedDeltaHSolKj = computeSignedNumber(state.deltaHSolInputStr);

  const effectiveNeutForError = reportedDeltaHNeutKj ?? computedDeltaHNeutKj;
  const effectiveSolForError = reportedDeltaHSolKj ?? computedDeltaHSolKj;

  const neutSignCorrect = reportedDeltaHNeutKj !== null ? reportedDeltaHNeutKj < 0 : computedDeltaHNeutKj < 0;
  const solSignCorrect = reportedDeltaHSolKj !== null ? reportedDeltaHSolKj > 0 : computedDeltaHSolKj > 0;

  if (reportedDeltaHNeutKj !== null && reportedDeltaHNeutKj > 0) {
    findings.push(
      makeThermoFinding(
        'WRONG_SIGN_NEUT',
        'critical',
        200,
        {
          ar: 'إشارة خاطئة لحرارة التعادل (طارد للحرارة)',
          en: 'Wrong Thermodynamic Sign for ΔH_neut',
        },
        {
          ar: `أُدخلت ΔH_neut بإشارة موجبة (+${Math.abs(reportedDeltaHNeutKj).toFixed(2)} kJ/mol).`,
          en: `Entered a positive sign (+${Math.abs(reportedDeltaHNeutKj).toFixed(2)} kJ/mol) for an exothermic reaction.`,
        },
        {
          ar: 'التعادل HCl + NaOH يطلق حرارة للمحلول فترتفع حرارته (ΔT > 0)، لذا يجب أن تكون q_rxn و ΔH سالبتين دائماً.',
          en: 'Strong acid-base neutralization releases heat (T rises, ΔT > 0), so by q_rxn = -q_sol, ΔH_neut MUST be negative (-).',
        },
        {
          ar: 'اكتب الإشارة السالبة صراحةً: ΔH_neut = -57.30 kJ/mol.',
          en: 'Include the explicit minus sign: ΔH_neut = -57.30 kJ/mol.',
        }
      )
    );
  }

  if (reportedDeltaHSolKj !== null && reportedDeltaHSolKj < 0) {
    findings.push(
      makeThermoFinding(
        'WRONG_SIGN_SOL',
        'critical',
        -200,
        {
          ar: 'إشارة خاطئة لحرارة الذوبان (ماص للحرارة)',
          en: 'Wrong Thermodynamic Sign for ΔH_sol',
        },
        {
          ar: `أُدخلت ΔH_sol بإشارة سالبة (-${Math.abs(reportedDeltaHSolKj).toFixed(2)} kJ/mol).`,
          en: `Entered a negative sign (-${Math.abs(reportedDeltaHSolKj).toFixed(2)} kJ/mol) for an endothermic dissolution.`,
        },
        {
          ar: 'ذوبان NH₄NO₃ يمتص حرارة من الماء فتنخفض درجة حرارته (ΔT < 0)، لذا تكون q_rxn و ΔH موجبتين (+).',
          en: 'NH₄NO₃ absorbs heat from water (T drops, ΔT < 0), making q_rxn = -q_sol and ΔH_sol strictly positive (+).',
        },
        {
          ar: 'اكتب الإشارة الموجبة: ΔH_sol = +25.70 kJ/mol.',
          en: 'Enter a positive value: ΔH_sol = +25.70 kJ/mol.',
        }
      )
    );
  }

  const neutErrorPct =
    ((effectiveNeutForError - TRUE_DELTA_H_NEUT_KJ) / Math.abs(TRUE_DELTA_H_NEUT_KJ)) * 100;
  const solErrorPct =
    ((effectiveSolForError - TRUE_DELTA_H_SOL_KJ) / Math.abs(TRUE_DELTA_H_SOL_KJ)) * 100;

  if (
    reportedDeltaHNeutKj !== null &&
    neutSignCorrect &&
    !isParsedNumericNear(state.deltaHNeutInputStr, TRUE_DELTA_H_NEUT_KJ, Math.abs(TRUE_DELTA_H_NEUT_KJ) * (THERMO_QC_TOLERANCE_PCT / 100)) &&
    !state.neutHadOpenLid &&
    state.secondCupNested
  ) {
    findings.push(
      makeThermoFinding(
        'WRONG_CALC_NEUT',
        'major',
        Math.round(neutErrorPct * 10) / 10,
        {
          ar: 'خطأ في حساب قيمة ΔH_neut',
          en: 'ΔH_neut Calculation Off Specification',
        },
        {
          ar: `القيمة المدخلة (${reportedDeltaHNeutKj.toFixed(2)} kJ/mol) تنحرف عن -57.30 kJ/mol بنسبة ${Math.abs(neutErrorPct).toFixed(1)}%.`,
          en: `Submitted value (${reportedDeltaHNeutKj.toFixed(2)} kJ/mol) deviates by ${Math.abs(neutErrorPct).toFixed(1)}% from -57.30 kJ/mol.`,
        },
        {
          ar: 'تأكد من جمع السعة الحرارية للمحلول (418.4 J/°C) وثابت المسعر (28.0 J/°C) والقسمة على عدد المولات (0.0500 mol) ثم التحويل من J إلى kJ.',
          en: 'Verify C_tot = (100.0 × 4.184) + C_cal, divide by n = 0.0500 mol, and divide by 1000 for kJ/mol.',
        },
        {
          ar: 'q_rxn = -(446.4 × 6.42) = -2865 J  ⇒  ΔH_neut = -57.30 kJ/mol.',
          en: 'q_rxn = -(446.4 × 6.42) = -2865 J  ⇒  ΔH_neut = -57.30 kJ/mol.',
        }
      )
    );
  }

  if (
    reportedDeltaHSolKj !== null &&
    solSignCorrect &&
    !isParsedNumericNear(state.deltaHSolInputStr, TRUE_DELTA_H_SOL_KJ, Math.abs(TRUE_DELTA_H_SOL_KJ) * (THERMO_QC_TOLERANCE_PCT / 100)) &&
    !state.dissHadOpenLid &&
    state.isTared &&
    state.secondCupNested
  ) {
    findings.push(
      makeThermoFinding(
        'WRONG_CALC_SOL',
        'major',
        Math.round(solErrorPct * 10) / 10,
        {
          ar: 'خطأ في حساب قيمة ΔH_sol',
          en: 'ΔH_sol Calculation Off Specification',
        },
        {
          ar: `القيمة المدخلة (${reportedDeltaHSolKj.toFixed(2)} kJ/mol) تنحرف عن +25.70 kJ/mol بنسبة ${Math.abs(solErrorPct).toFixed(1)}%.`,
          en: `Submitted value (${reportedDeltaHSolKj.toFixed(2)} kJ/mol) deviates by ${Math.abs(solErrorPct).toFixed(1)}% from +25.70 kJ/mol.`,
        },
        {
          ar: 'يجب استخدام الكتلة الكلية للمحلول (100.0 + 8.004 = 108.0 g) مع ثابت المسعر C_cal والقسمة على 0.1000 mol.',
          en: 'Remember m_sol = m_water + m_salt (108.0 g), add C_cal = 28.0 J/°C, and divide by n = 0.1000 mol.',
        },
        {
          ar: 'q_rxn = -(479.87 × -5.36) = +2570 J  ⇒  ΔH_sol = +25.70 kJ/mol.',
          en: 'q_rxn = -(479.87 × -5.36) = +2570 J  ⇒  ΔH_sol = +25.70 kJ/mol.',
        }
      )
    );
  }

  const neutInSpec = neutSignCorrect && Math.abs(neutErrorPct) <= THERMO_QC_TOLERANCE_PCT;
  const solInSpec = solSignCorrect && Math.abs(solErrorPct) <= THERMO_QC_TOLERANCE_PCT;

  const passed =
    neutInSpec &&
    solInSpec &&
    !state.calSkipped &&
    state.secondCupNested &&
    !state.neutHadOpenLid &&
    !state.dissHadOpenLid &&
    state.isTared;

  const rawScore =
    100 -
    findings.reduce((acc, f) => {
      if (f.severity === 'critical') return acc + 25;
      if (f.severity === 'major') return acc + 12;
      return acc + 5;
    }, 0) -
    Math.min(10, Math.abs(neutErrorPct) * 0.4 + Math.abs(solErrorPct) * 0.4);

  return {
    usedCcal,
    trueCalEqTempC: computeIdealCalibrationTemp(),
    measuredCcal,
    trueSaltMassG,
    trueSaltMoles,
    dissolvedFraction,
    neutFit,
    dissFit,
    computedDeltaHNeutKj,
    computedDeltaHSolKj,
    trueDeltaHNeutKj: TRUE_DELTA_H_NEUT_KJ,
    trueDeltaHSolKj: TRUE_DELTA_H_SOL_KJ,
    reportedDeltaHNeutKj,
    reportedDeltaHSolKj,
    neutErrorPct: Math.round(neutErrorPct * 100) / 100,
    solErrorPct: Math.round(solErrorPct * 100) / 100,
    neutSignCorrect,
    solSignCorrect,
    neutInSpec,
    solInSpec,
    passed,
    score: Math.max(0, Math.min(100, Math.round(rawScore))),
    findings,
  };
}

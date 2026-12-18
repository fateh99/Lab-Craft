import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAL_COLD_TEMP_C,
  CAL_COLD_VOLUME_ML,
  CAL_WARM_TEMP_C,
  CAL_WARM_VOLUME_ML,
  DISS_TARGET_MASS_G,
  IDEAL_CAL_EQ_TEMP_C,
  IDEAL_DISS_DELTA_T_C,
  IDEAL_DISS_T_EXTRAP_C,
  IDEAL_NEUT_DELTA_T_C,
  IDEAL_NEUT_T_EXTRAP_C,
  K_DOUBLE_CUP_CLOSED,
  K_LID_OPEN,
  K_SINGLE_CUP_CLOSED,
  MIXING_T0_SEC,
  TRUE_CALORIMETER_CONSTANT,
  TRUE_DELTA_H_NEUT_KJ,
  TRUE_DELTA_H_SOL_KJ,
  buildCalibrationCurve,
  buildDissolutionCurve,
  buildNeutralizationCurve,
  computeBackExtrapolation,
  computeExperimentalCcal,
  computeIdealCalibrationTemp,
  createInitialThermoState,
  evaluateThermoLab,
  getWarmBeakerTempAfterDelay,
  type ThermoCalorimetryState,
} from './thermoEngine';
import { WEIGHING_BOAT_MASS_G } from './chemEngine';

function buildPerfectThermoState(mode: 'guided' | 'realistic'): ThermoCalorimetryState {
  const s = createInitialThermoState(mode);
  s.secondCupNested = true;
  s.coldWaterMl = CAL_COLD_VOLUME_ML;
  s.warmWaterMl = CAL_WARM_VOLUME_ML;
  s.warmWaterDelaySec = 0;
  s.calLidClosed = true;
  s.calProbe = 'mid';
  s.calStirPct = 100;
  s.calSimTimeSec = 180;
  s.calRunDone = true;
  s.calPoints = buildCalibrationCurve(s).points;
  s.calUserCcalStr = '28.0';
  s.calCcalConfirmed = true;

  s.hclMl = 50.0;
  s.naohMl = 50.0;
  s.neutLidClosed = true;
  s.neutProbe = 'mid';
  s.neutStirPct = 100;
  s.neutSimTimeSec = 180;
  s.neutRunDone = true;
  s.neutPoints = buildNeutralizationCurve(s).points;

  s.shieldOpen = false;
  s.boatOnPan = true;
  s.isTared = true;
  s.saltAddedGrams = DISS_TARGET_MASS_G;
  s.closedShieldAtConfirm = true;
  s.saltWeighedConfirmed = true;
  s.saltDumpedToCup = true;
  s.dissLidClosed = true;
  s.dissProbe = 'mid';
  s.dissStirPct = 100;
  s.dissSimTimeSec = 180;
  s.dissRunDone = true;
  s.dissPoints = buildDissolutionCurve(s).points;

  s.deltaHNeutInputStr = '-57.30';
  s.deltaHSolInputStr = '+25.70';
  s.submitted = true;
  return s;
}

test('Exact ideal stoichiometric targets match prompt constants (40.75 °C, 28.42 °C, 16.64 °C)', () => {
  const calEq = computeIdealCalibrationTemp(
    CAL_COLD_VOLUME_ML,
    CAL_WARM_VOLUME_ML,
    CAL_WARM_TEMP_C,
    CAL_COLD_TEMP_C,
    TRUE_CALORIMETER_CONSTANT
  );
  assert.ok(Math.abs(calEq - IDEAL_CAL_EQ_TEMP_C) < 0.01, `Expected 40.75, got ${calEq}`);

  const recoveredCcal = computeExperimentalCcal(calEq);
  assert.ok(Math.abs(recoveredCcal - TRUE_CALORIMETER_CONSTANT) < 0.1, `Expected 28.0, got ${recoveredCcal}`);

  const perfect = buildPerfectThermoState('guided');
  const neutFit = computeBackExtrapolation(perfect.neutPoints, 65, 155, MIXING_T0_SEC);
  assert.ok(Math.abs(neutFit.tExtrapC - IDEAL_NEUT_T_EXTRAP_C) < 0.25, `Neut T_extrap got ${neutFit.tExtrapC}`);
  assert.ok(Math.abs(neutFit.deltaTC - IDEAL_NEUT_DELTA_T_C) < 0.25, `Neut dT got ${neutFit.deltaTC}`);

  const dissFit = computeBackExtrapolation(perfect.dissPoints, 65, 155, MIXING_T0_SEC);
  assert.ok(Math.abs(dissFit.tExtrapC - IDEAL_DISS_T_EXTRAP_C) < 0.25, `Diss T_extrap got ${dissFit.tExtrapC}`);
  assert.ok(Math.abs(dissFit.deltaTC - IDEAL_DISS_DELTA_T_C) < 0.25, `Diss dT got ${dissFit.deltaTC}`);
});

test('Perfect Guided & Realistic runs pass QC within ±3.0% with zero autopsy findings', () => {
  for (const mode of ['guided', 'realistic'] as const) {
    const res = evaluateThermoLab(buildPerfectThermoState(mode));
    assert.equal(res.passed, true);
    assert.equal(res.findings.length, 0);
    assert.ok(res.score >= 95);
    assert.ok(Math.abs(res.computedDeltaHNeutKj - TRUE_DELTA_H_NEUT_KJ) < 1.5);
    assert.ok(Math.abs(res.computedDeltaHSolKj - TRUE_DELTA_H_SOL_KJ) < 1.0);
  }
});

test('Newtonian heat loss increases steeply: double cup < single cup < open lid', () => {
  const closedDouble = buildPerfectThermoState('realistic');
  const closedDoubleRun = buildNeutralizationCurve(closedDouble);
  assert.equal(closedDoubleRun.effectiveK, K_DOUBLE_CUP_CLOSED);

  const closedSingle = buildPerfectThermoState('realistic');
  closedSingle.secondCupNested = false;
  const closedSingleRun = buildNeutralizationCurve(closedSingle);
  assert.equal(closedSingleRun.effectiveK, K_SINGLE_CUP_CLOSED);

  const openLid = buildPerfectThermoState('realistic');
  openLid.neutLidClosed = false;
  openLid.neutHadOpenLid = true;
  const openLidRun = buildNeutralizationCurve(openLid);
  assert.equal(openLidRun.effectiveK, K_LID_OPEN);

  assert.ok(openLidRun.peakTempC < closedSingleRun.peakTempC);
  assert.ok(closedSingleRun.peakTempC < closedDoubleRun.peakTempC);
});

test('Skipping TARE in Scene 3 cuts NH4NO3 mass by 1.4500 g (~18.1%) and fails QC', () => {
  const s = buildPerfectThermoState('realistic');
  s.isTared = false;
  s.saltAddedGrams = DISS_TARGET_MASS_G - WEIGHING_BOAT_MASS_G; // 6.5540 g
  s.dissPoints = buildDissolutionCurve(s).points;

  const res = evaluateThermoLab(s);
  assert.equal(res.passed, false);
  assert.ok(res.findings.some((f) => f.code === 'SKIPPED_TARE_SALT'));
  assert.ok(Math.abs(res.trueSaltMassG - 6.554) < 0.001);
  // 1.45 / 8.004 = 18.12% reduction in |dT|
  assert.ok(res.dissFit.deltaTC > IDEAL_DISS_DELTA_T_C + 0.7);
});

test('Skipping C_cal calibration sets usedCcal = 0 and systematically underestimates |ΔH| by ~6.3%', () => {
  const s = buildPerfectThermoState('realistic');
  s.calSkipped = true;
  const res = evaluateThermoLab(s);
  assert.equal(res.passed, false);
  assert.equal(res.usedCcal, 0);
  assert.ok(res.findings.some((f) => f.code === 'SKIPPED_CALIBRATION'));
  assert.ok(Math.abs(res.computedDeltaHNeutKj) < Math.abs(TRUE_DELTA_H_NEUT_KJ) - 2.5);
});

test('Thermometer bottom-wall contact adds ±0.35 °C bias artifact and logs autopsy finding', () => {
  const s = buildPerfectThermoState('realistic');
  s.neutHadBottomBias = true;
  s.neutPoints = buildNeutralizationCurve(s).points;
  const biasedPeak = buildNeutralizationCurve(s).peakTempC;

  const clean = buildPerfectThermoState('realistic');
  const cleanPeak = buildNeutralizationCurve(clean).peakTempC;

  assert.ok(Math.abs(biasedPeak - cleanPeak - 0.35) < 0.05);
  const res = evaluateThermoLab(s);
  assert.ok(res.findings.some((f) => f.code === 'THERMOMETER_BOTTOM_BIAS_NEUT'));
});

test('Thermodynamic sign mistakes are caught explicitly for exothermic and endothermic runs', () => {
  const s = buildPerfectThermoState('realistic');
  s.deltaHNeutInputStr = '+57.30';
  s.deltaHSolInputStr = '-25.70';
  const res = evaluateThermoLab(s);
  assert.equal(res.passed, false);
  assert.equal(res.neutSignCorrect, false);
  assert.equal(res.solSignCorrect, false);
  assert.ok(res.findings.some((f) => f.code === 'WRONG_SIGN_NEUT'));
  assert.ok(res.findings.some((f) => f.code === 'WRONG_SIGN_SOL'));
});

test('Delayed warm water pour cools beaker temperature after 6s grace period', () => {
  assert.equal(getWarmBeakerTempAfterDelay(0), CAL_WARM_TEMP_C);
  assert.equal(getWarmBeakerTempAfterDelay(6), CAL_WARM_TEMP_C);
  const cooled = getWarmBeakerTempAfterDelay(26);
  assert.ok(cooled < CAL_WARM_TEMP_C - 7 && cooled > 22);
});

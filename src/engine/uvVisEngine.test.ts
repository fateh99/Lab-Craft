import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CUVETTE_IDS,
  SMUDGE_SCATTER_OFFSET_ABS,
  STANDARD_CUVETTE_IDS,
  UNBLANKED_BASELINE_OFFSET_ABS,
  UV_VIS_LAMBDA_MAX_NM,
  computeLinearRegression,
  computeParacetamolSensitivity,
  computeUnknownConcentrationFromCurve,
  createInitialUvVisState,
  evaluateUvVisRun,
  generateRandomUnknownConcentration,
  getStandardReadings,
  performBlankCalibration,
  simulateUvVisMeasurement,
} from './uvVisEngine';

test('generateRandomUnknownConcentration stays strictly within 7.5 to 18.5 µg/mL', () => {
  assert.equal(generateRandomUnknownConcentration(() => 0), 7.5);
  assert.equal(generateRandomUnknownConcentration(() => 1), 18.5);
  const mid = generateRandomUnknownConcentration(() => 0.5);
  assert.ok(mid >= 7.5 && mid <= 18.5);
});

test('Textbook SOP run at 243 nm with blanking, wiping, and closed lid scores 100% with R² >= 0.999', () => {
  let state = createInitialUvVisState(13.2);
  state = {
    ...state,
    wavelengthNm: UV_VIS_LAMBDA_MAX_NM,
    lidClosed: true,
    wipeProgress: Object.fromEntries(ALL_CUVETTE_IDS.map((id) => [id, 100])) as typeof state.wipeProgress,
    holderCuvetteId: 'blank',
  };

  const blankRes = performBlankCalibration(state);
  assert.equal(blankRes.status, 'ok');
  state = blankRes.nextState;
  assert.equal(state.isBlanked, true);
  assert.equal(state.lastLcdAbsorbance, 0);

  for (const id of STANDARD_CUVETTE_IDS) {
    state = { ...state, holderCuvetteId: id };
    const r = simulateUvVisMeasurement(state, id);
    assert.equal(r.smudgeError, false);
    assert.equal(r.strayLightError, false);
    assert.equal(r.offPeakError, false);
    state = { ...state, readings: { ...state.readings, [id]: r } };
  }

  const reg = computeLinearRegression(getStandardReadings(state));
  assert.equal(reg.valid, true);
  assert.ok(reg.rSquared >= 0.999, `Expected R² >= 0.999, got ${reg.rSquared}`);
  assert.ok(Math.abs(reg.slope - 0.068) < 0.002);

  state = { ...state, holderCuvetteId: 'unknown' };
  const unkReading = simulateUvVisMeasurement(state, 'unknown');
  state = { ...state, readings: { ...state.readings, unknown: unkReading } };

  const calcConc = computeUnknownConcentrationFromCurve(unkReading.absorbance, reg);
  assert.ok(calcConc !== null);
  assert.ok(Math.abs(calcConc - 13.2) < 0.25, `Expected ~13.2, got ${calcConc}`);

  state = { ...state, submittedUnknownConcUgMl: calcConc };
  const evalRes = evaluateUvVisRun(state);
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.accuracyScore, 100);
  assert.equal(evalRes.sop.wavelengthOk, true);
  assert.equal(evalRes.sop.blankedOk, true);
  assert.equal(evalRes.sop.wipingOk, true);
  assert.equal(evalRes.sop.lidClosureOk, true);
  assert.equal(evalRes.sop.linearityOk, true);
  assert.equal(evalRes.sop.quantificationOk, true);
});

test('Mistake physics: unwiped cuvette adds +0.18 Abs scatter, skipped blank adds +0.12 Abs offset, and open lid triggers stray light error', () => {
  const cleanBase = {
    ...createInitialUvVisState(12.0),
    wavelengthNm: 243,
    lidClosed: true,
    isBlanked: true,
    wipeProgress: Object.fromEntries(ALL_CUVETTE_IDS.map((id) => [id, 100])) as ReturnType<typeof createInitialUvVisState>['wipeProgress'],
  };
  const cleanRead = simulateUvVisMeasurement(cleanBase, 'std-10');

  // Unwiped cuvette adds ~+0.18 Abs
  const smudgedState = {
    ...cleanBase,
    wipeProgress: { ...cleanBase.wipeProgress, 'std-10': 0 },
  };
  const smudgedRead = simulateUvVisMeasurement(smudgedState, 'std-10');
  assert.equal(smudgedRead.smudgeError, true);
  assert.ok(
    smudgedRead.absorbance - cleanRead.absorbance >= SMUDGE_SCATTER_OFFSET_ABS - 0.005,
    `Expected +0.18 Abs smudge delta, got ${smudgedRead.absorbance - cleanRead.absorbance}`
  );

  // Skipped Blank adds +0.12 Abs baseline offset
  const unblankedState = { ...cleanBase, isBlanked: false };
  const unblankedRead = simulateUvVisMeasurement(unblankedState, 'std-10');
  assert.ok(
    Math.abs(unblankedRead.absorbance - cleanRead.absorbance - UNBLANKED_BASELINE_OFFSET_ABS) < 0.005,
    `Expected +0.12 Abs baseline delta, got ${unblankedRead.absorbance - cleanRead.absorbance}`
  );

  // Open lid triggers Ambient Stray Light Error
  const openLidState = { ...cleanBase, lidClosed: false };
  const strayRead = simulateUvVisMeasurement(openLidState, 'std-10');
  assert.equal(strayRead.strayLightError, true);
  assert.ok(strayRead.absorbance < cleanRead.absorbance * 0.6);

  // Blank calibration rejected when lid is open
  const openBlank = performBlankCalibration({
    ...openLidState,
    holderCuvetteId: 'blank',
    isBlanked: false,
  });
  assert.equal(openBlank.status, 'lid_open');
  assert.equal(openBlank.nextState.lastStrayLightAlarm, true);
});

test('Off-peak wavelength (280 nm or 210 nm) sharply drops sensitivity and fails wavelength SOP check', () => {
  const peakS = computeParacetamolSensitivity(243);
  const s280 = computeParacetamolSensitivity(280);
  const s210 = computeParacetamolSensitivity(210);
  assert.equal(peakS, 1);
  assert.ok(s280 < 0.2, `Expected sensitivity at 280 nm < 0.2, got ${s280}`);
  assert.ok(s210 < 0.2, `Expected sensitivity at 210 nm < 0.2, got ${s210}`);

  let state = {
    ...createInitialUvVisState(14.0),
    wavelengthNm: 280,
    lidClosed: true,
    isBlanked: true,
    wipeProgress: Object.fromEntries(ALL_CUVETTE_IDS.map((id) => [id, 100])) as ReturnType<typeof createInitialUvVisState>['wipeProgress'],
  };
  for (const id of [...STANDARD_CUVETTE_IDS, 'unknown'] as const) {
    const r = simulateUvVisMeasurement(state, id);
    assert.equal(r.offPeakError, true);
    state = { ...state, readings: { ...state.readings, [id]: r } };
  }
  const evalRes = evaluateUvVisRun(state);
  assert.equal(evalRes.sop.wavelengthOk, false);
  assert.ok(evalRes.regression.slope < 0.02);
  assert.ok(evalRes.diagnoses.some((d) => d.id === 'lambda-err'));
});

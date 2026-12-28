import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTIFACT_OFFSET_BUBBLE,
  ARTIFACT_OFFSET_FROSTED,
  ARTIFACT_OFFSET_NO_BLANK,
  ARTIFACT_OFFSET_OPEN_LID,
  ARTIFACT_OFFSET_SMUDGE,
  EPSILON_AT_525_MM_INV,
  LAMBDA_PEAK_NM,
  STANDARD_SERIES,
  TRAINING_UNKNOWN_A_MM,
  TRAINING_UNKNOWN_B_MM,
  computeChamberReading,
  computeKMnO4Epsilon,
  computeLinearRegression,
  computeOpticalAbsorbance,
  computeTrueAbsorbance,
  createInitialUvVisState,
  evaluateUvVisLab,
  wavelengthToColorHex,
} from './spectroEngine';

test('KMnO4 molar absorptivity peaks strictly at 525 nm = 2.200 mM^-1 cm^-1 and drops < 0.150 outside 440–600 nm', () => {
  const eps525 = computeKMnO4Epsilon(LAMBDA_PEAK_NM);
  assert.ok(Math.abs(eps525 - EPSILON_AT_525_MM_INV) < 1e-6);

  for (let nm = 400; nm <= 700; nm += 1) {
    const eps = computeKMnO4Epsilon(nm);
    if (nm !== LAMBDA_PEAK_NM) {
      assert.ok(eps <= eps525 + 1e-9, `Expected 525 nm peak >= ${nm} nm`);
    }
    if (nm < 440 || nm > 600) {
      assert.ok(eps < 0.15, `Expected epsilon(${nm}) < 0.150, got ${eps}`);
    }
  }

  // Color ramp sanity checks
  assert.ok(wavelengthToColorHex(525).startsWith('#'));
  assert.notEqual(wavelengthToColorHex(420), wavelengthToColorHex(525));
  assert.notEqual(wavelengthToColorHex(525), wavelengthToColorHex(650));
});

test('Beer-Lambert ideal benchmarks and stray-light nonlinear deviation match specification', () => {
  for (const std of STANDARD_SERIES) {
    const a = computeOpticalAbsorbance(computeTrueAbsorbance(std.concMm, 525));
    assert.ok(
      Math.abs(a - std.idealA525) < 0.001,
      `${std.label}: expected ${std.idealA525}, got ${a}`
    );
  }

  // Unknown A (0.250 mM -> 0.550)
  const unkA = computeOpticalAbsorbance(computeTrueAbsorbance(TRAINING_UNKNOWN_A_MM, 525));
  assert.ok(Math.abs(unkA - 0.55) < 0.001);

  // Unknown B (0.720 mM -> A_true = 1.584 -> A_obs ≈ 1.390 nonlinear)
  const unkBTrue = computeTrueAbsorbance(TRAINING_UNKNOWN_B_MM, 525);
  assert.ok(Math.abs(unkBTrue - 1.584) < 0.001);
  const unkBObs = computeOpticalAbsorbance(unkBTrue);
  assert.ok(Math.abs(unkBObs - 1.39) < 0.002, `Expected ~1.390, got ${unkBObs}`);

  // Diluted 1:2 Unknown B (0.360 mM -> strictly linear 0.792)
  const dilB = computeOpticalAbsorbance(computeTrueAbsorbance(TRAINING_UNKNOWN_B_MM / 2, 525));
  assert.ok(Math.abs(dilB - 0.792) < 0.001);

  // Linear regression on standards yields slope = 2.200, intercept = 0, R^2 = 1.000
  const reg = computeLinearRegression(
    STANDARD_SERIES.map((s) => ({ x: s.concMm, y: s.idealA525 }))
  );
  assert.equal(reg.valid, true);
  assert.ok(Math.abs(reg.slope - 2.2) < 0.001);
  assert.ok(Math.abs(reg.intercept) < 0.001);
  assert.ok(Math.abs(reg.rSquared - 1.0) < 0.0001);
});

test('Optical artifacts produce exact quantitative detector shifts in Exam Mode', () => {
  const base = createInitialUvVisState('realistic', () => 0.5);
  base.wavelengthNm = 525;
  base.lidOpen = false;
  base.isBlankZeroed = true;
  base.chamberCuvetteId = 's3';
  base.cuvettes.s3 = {
    ...base.cuvettes.s3,
    filledMl: 3.0,
    concMm: 0.2,
    smudgeOpacity: 0,
    bubbleCount: 0,
    orientation: 'clear',
  };

  const clean = computeChamberReading(base, 0);
  assert.ok(Math.abs(clean.displayedA - 0.44) < 0.001);
  assert.equal(clean.artifactCodes.length, 0);

  // 1. Forgot Blank zero (+0.085 A)
  const noBlank = computeChamberReading({ ...base, isBlankZeroed: false }, 0);
  assert.ok(Math.abs(noBlank.displayedA - (0.44 + ARTIFACT_OFFSET_NO_BLANK)) < 0.002);
  assert.ok(noBlank.artifactCodes.includes('FORGOT_BLANK_ZERO'));

  // 2. Unwiped fingerprint smudge (+0.115 A)
  const smudged = computeChamberReading(
    { ...base, cuvettes: { ...base.cuvettes, s3: { ...base.cuvettes.s3, smudgeOpacity: 1 } } },
    0
  );
  assert.ok(Math.abs(smudged.displayedA - (0.44 + ARTIFACT_OFFSET_SMUDGE)) < 0.002);
  assert.ok(smudged.artifactCodes.includes('UNWIPED_SMUDGE'));

  // 3. Air bubble (+0.180 A)
  const bubbled = computeChamberReading(
    { ...base, cuvettes: { ...base.cuvettes, s3: { ...base.cuvettes.s3, bubbleCount: 1 } } },
    0
  );
  assert.ok(Math.abs(bubbled.displayedA - (0.44 + ARTIFACT_OFFSET_BUBBLE)) < 0.002);
  assert.ok(bubbled.artifactCodes.includes('AIR_BUBBLE_IN_PATH'));

  // 4. Frosted side facing beam (+0.420 A)
  const frosted = computeChamberReading(
    { ...base, cuvettes: { ...base.cuvettes, s3: { ...base.cuvettes.s3, orientation: 'frosted' } } },
    0
  );
  assert.ok(Math.abs(frosted.displayedA - (0.44 + ARTIFACT_OFFSET_FROSTED)) < 0.002);
  assert.ok(frosted.artifactCodes.includes('FROSTED_SIDE_FACING_BEAM'));

  // 5. Open lid (-0.140 A)
  const openLid = computeChamberReading({ ...base, lidOpen: true }, 0);
  assert.ok(Math.abs(openLid.displayedA - (0.44 + ARTIFACT_OFFSET_OPEN_LID)) < 0.002);
  assert.ok(openLid.artifactCodes.includes('LID_OPEN_DURING_READ'));
});

test('Clean Training run passes QC; forgetting DF = 2 fails with FORGOT_DILUTION_FACTOR (-50%)', () => {
  const s = createInitialUvVisState('guided');
  s.isBlankZeroed = true;
  s.wavelengthNm = 525;
  s.lockedLambdaNm = 525;
  for (const std of STANDARD_SERIES) {
    s.cuvettes[std.id].recordedA = std.idealA525;
    s.cuvettes[std.id].recordedAtNm = 525;
  }
  s.cuvettes.unknownA.recordedA = 0.55;
  s.cuvettes.dilutedB.filledMl = 3.0;
  s.cuvettes.dilutedB.unknownBMl = 1.5;
  s.cuvettes.dilutedB.waterMl = 1.5;
  s.cuvettes.dilutedB.concMm = 0.36;
  s.cuvettes.dilutedB.mixProgressPct = 100;
  s.cuvettes.dilutedB.recordedA = 0.792;
  s.inputLambdaNm = '525';
  s.inputEpsilonM = '2200';
  s.inputUnknownAMm = '0.250';
  s.inputUnknownBMm = '0.720';
  s.submitted = true;

  const passRes = evaluateUvVisLab(s);
  assert.equal(passRes.passed, true);
  assert.ok(passRes.score >= 95);
  assert.equal(passRes.findings.length, 0);

  // Forget DF = 2 -> enters 0.360 instead of 0.720
  const failRes = evaluateUvVisLab({ ...s, inputUnknownBMm: '0.360' });
  assert.equal(failRes.passed, false);
  assert.equal(failRes.forgotDilutionFactor, true);
  assert.ok(failRes.findings.some((f) => f.code === 'FORGOT_DILUTION_FACTOR'));
});

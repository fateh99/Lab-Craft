import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUBBLE_PHANTOM_ML,
  HCL_ERROR_MULTIPLIER,
  PREMATURE_STARCH_MULTIPLIER,
  computeBuretteParallaxOffsetMl,
  computeEffectiveVeqMl,
  computeEquivalenceVolumes,
  computeRedoxFlaskOpticalState,
  computeStopcockFlowRateMlPerSec,
  createInitialRedoxState,
  evaluateRedoxLab,
  getStopcockMode,
} from './redoxEngine';

test('Training mode stoichiometry matches exact 2:5, 1:5, 1:2 ratios', () => {
  const s = createInitialRedoxState('guided');
  assert.equal(s.trueKmno4M, 0.02);
  assert.equal(s.trueFe2M, 0.08);
  assert.equal(s.trueI2M, 0.04);
  const { veq1Ml, veq2Ml, veq3Ml } = computeEquivalenceVolumes(
    s.trueKmno4M,
    s.trueFe2M,
    s.trueI2M
  );
  assert.equal(veq1Ml, 25.0);
  assert.equal(veq2Ml, 20.0);
  assert.equal(veq3Ml, 20.0);
});

test('Exam mode randomizes concentrations within analytical bounds', () => {
  const s = createInitialRedoxState('realistic', () => 0.5);
  assert.ok(s.trueKmno4M >= 0.018 && s.trueKmno4M <= 0.022);
  assert.ok(s.trueFe2M >= 0.064 && s.trueFe2M <= 0.096);
  assert.ok(s.trueI2M >= 0.032 && s.trueI2M <= 0.048);
});

test('Side reactions inflate effective equivalence volumes accurately', () => {
  assert.equal(
    computeEffectiveVeqMl('scene1', 25.0, { acidAdded: 'hcl', starchPremature: false }),
    Math.round(25.0 * HCL_ERROR_MULTIPLIER * 100) / 100
  );
  assert.equal(
    computeEffectiveVeqMl('scene3', 20.0, { acidAdded: 'none', starchPremature: true }),
    Math.round(20.0 * PREMATURE_STARCH_MULTIPLIER * 100) / 100
  );
});

test('Stopcock curve maps closed / dropwise / continuous stream properly', () => {
  assert.equal(getStopcockMode(0), 'closed');
  assert.equal(computeStopcockFlowRateMlPerSec(10), 0);
  assert.equal(getStopcockMode(35), 'dropwise');
  assert.ok(computeStopcockFlowRateMlPerSec(35) > 0 && computeStopcockFlowRateMlPerSec(35) < 0.6);
  assert.equal(getStopcockMode(80), 'stream');
  assert.ok(computeStopcockFlowRateMlPerSec(80) > 2.5);
});

test('Parallax error stays zero within ±1.5 deg and scales to ±0.38 mL at ±15 deg', () => {
  assert.equal(computeBuretteParallaxOffsetMl(0), 0);
  assert.equal(computeBuretteParallaxOffsetMl(1.2), 0);
  assert.equal(computeBuretteParallaxOffsetMl(15), 0.38);
  assert.equal(computeBuretteParallaxOffsetMl(-15), -0.38);
});

test('Flask optical phases cover MnO2 brown, faint pink, overshoot, pale straw, indigo, colorless', () => {
  const s = createInitialRedoxState('guided');
  s.s1.mno2Precipitate = true;
  assert.equal(computeRedoxFlaskOpticalState('scene1', s.s1, 25).phase, 'brown-mno2');

  s.s1.mno2Precipitate = false;
  s.s1.deliveredMl = 25.0;
  assert.equal(computeRedoxFlaskOpticalState('scene1', s.s1, 25).phase, 'faint-pink');

  s.s1.deliveredMl = 26.0;
  assert.equal(computeRedoxFlaskOpticalState('scene1', s.s1, 25).phase, 'overshot-magenta');

  s.s3.deliveredMl = 17.5;
  assert.equal(computeRedoxFlaskOpticalState('scene3', s.s3, 20).phase, 'pale-straw');
  s.s3.starchAdded = true;
  assert.equal(computeRedoxFlaskOpticalState('scene3', s.s3, 20).phase, 'indigo-starch');
  s.s3.deliveredMl = 20.0;
  assert.equal(computeRedoxFlaskOpticalState('scene3', s.s3, 20).phase, 'colorless');
});

test('Evaluation passes clean perfect run and catches all Exam Mode mistakes', () => {
  const clean = createInitialRedoxState('guided');
  for (const run of [clean.s1, clean.s2, clean.s3]) {
    run.buretteBubbleFlushed = true;
    run.buretteHasBubble = false;
    run.v0EyeAngleDeg = 0;
    run.vfEyeAngleDeg = 0;
  }
  clean.s1.acidAdded = 'h2so4';
  clean.s1.maxTempReachedC = 65;
  clean.s1.deliveredMl = 25.0;
  clean.s2.acidAdded = 'h2so4';
  clean.s2.deliveredMl = 20.0;
  clean.s3.starchAdded = true;
  clean.s3.starchPremature = false;
  clean.s3.deliveredMl = 20.0;
  clean.calcKmno4Str = '0.0200';
  clean.calcFe2Str = '0.0800';
  clean.calcI2Str = '0.0400';
  const ok = evaluateRedoxLab(clean);
  assert.equal(ok.passed, true);
  assert.equal(ok.score, 100);
  assert.equal(ok.findings.length, 0);

  const bad = createInitialRedoxState('guided');
  bad.s1.mno2Precipitate = true;
  bad.s1.acidAdded = 'none';
  bad.s1.bubbleErrorTriggered = true;
  bad.s1.maxTempReachedC = 22;
  bad.s2.acidAdded = 'hcl';
  bad.s2.deliveredMl = 23.0;
  bad.s3.starchAdded = true;
  bad.s3.starchPremature = true;
  bad.s3.deliveredMl = 22.0;
  bad.calcKmno4Str = '0.0250';
  const fail = evaluateRedoxLab(bad);
  assert.equal(fail.passed, false);
  assert.ok(BUBBLE_PHANTOM_ML === 1.2);
  assert.ok(fail.findings.length >= 6);
});

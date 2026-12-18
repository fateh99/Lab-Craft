import test from 'node:test';
import assert from 'node:assert/strict';
import {
  K_REF_25C,
  POOR_SWIRL_LAG_SEC,
  RUN_RECIPES,
  TRUE_EA_KJ_MOL,
  buildRecordedTrial,
  computeArrheniusRegression,
  computeRunPhysics,
  computeTrueRateConstant,
  evaluateKineticsExperiment,
  type KineticsRunId,
  type RecordedRunTrial,
} from './kineticsEngine';

test('All 5 ideal target benchmarks match exact stoichiometric flash times and Arrhenius k(T)', () => {
  const r1 = computeRunPhysics(RUN_RECIPES.run1, 25.0, 100);
  assert.equal(r1.totalVolumeMl, 50.0);
  assert.ok(Math.abs(r1.concIodideM - 0.04) < 1e-6);
  assert.ok(Math.abs(r1.concPersulfateM - 0.02) < 1e-6);
  assert.ok(Math.abs(r1.idealFlashTimeSec - 20.0) < 0.02);

  const r2 = computeRunPhysics(RUN_RECIPES.run2, 25.0, 100);
  assert.ok(Math.abs(r2.idealFlashTimeSec - 10.0) < 0.02);

  const r3 = computeRunPhysics(RUN_RECIPES.run3, 25.0, 100);
  assert.ok(Math.abs(r3.idealFlashTimeSec - 10.0) < 0.02);

  const k35 = computeTrueRateConstant(35.0);
  assert.ok(Math.abs(k35 - 0.02469) < 0.00015, `k(35°C) was ${k35}`);
  const r4 = computeRunPhysics(RUN_RECIPES.run4, 35.0, 100);
  assert.ok(Math.abs(r4.idealFlashTimeSec - 10.12) < 0.05, `t(35°C) was ${r4.idealFlashTimeSec}`);

  const k45 = computeTrueRateConstant(45.0);
  assert.ok(Math.abs(k45 - 0.04675) < 0.00025, `k(45°C) was ${k45}`);
  const r5 = computeRunPhysics(RUN_RECIPES.run5, 45.0, 100);
  assert.ok(Math.abs(r5.idealFlashTimeSec - 5.35) < 0.05, `t(45°C) was ${r5.idealFlashTimeSec}`);
});

test('Perfect 5-run Training & Exam executions pass QC within ±6.0% with zero autopsy findings', () => {
  const trials: Partial<Record<KineticsRunId, RecordedRunTrial>> = {};
  for (const id of ['run1', 'run2', 'run3', 'run4', 'run5'] as KineticsRunId[]) {
    const rec = RUN_RECIPES[id];
    const phys = computeRunPhysics(rec, rec.targetTempC, 100);
    trials[id] = buildRecordedTrial(id, rec, rec.targetTempC, phys.idealFlashTimeSec, 100, true);
  }

  const reg = computeArrheniusRegression(trials);
  assert.equal(reg.points.length, 3);
  assert.ok(reg.rSquared > 0.999);
  assert.ok(Math.abs(reg.eaKjMol - TRUE_EA_KJ_MOL) < 0.15);

  const evalRes = evaluateKineticsExperiment(
    trials,
    { orderM: 1, orderN: 1, k25InputStr: K_REF_25C.toFixed(5), eaInputStr: TRUE_EA_KJ_MOL.toFixed(2) },
    'realistic'
  );
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.score, 100);
  assert.equal(evalRes.findings.length, 0);
  assert.ok(Math.abs((evalRes.apparentOrderM ?? 0) - 1.0) < 0.01);
  assert.ok(Math.abs((evalRes.apparentOrderN ?? 0) - 1.0) < 0.01);
});

test('Exam Mode mistakes trigger authentic physical consequences and diagnostic findings', () => {
  // 1) Forgot Na2S2O3 -> instant flash (< 0.4 s)
  const noThio = computeRunPhysics({ ...RUN_RECIPES.run1, s2o3Ml: 0 }, 25.0, 100);
  assert.equal(noThio.instantFlashNoThiosulfate, true);
  assert.ok(noThio.actualFlashTimeSec < 0.4);

  // 2) Forgot starch -> missingStarch flag
  const noStarch = computeRunPhysics({ ...RUN_RECIPES.run1, starchMl: 0 }, 25.0, 100);
  assert.equal(noStarch.missingStarch, true);

  // 3) Poor swirling -> +1.2 s lag
  const poorSwirl = computeRunPhysics(RUN_RECIPES.run1, 25.0, 20);
  assert.equal(poorSwirl.swirlLagSec, POOR_SWIRL_LAG_SEC);
  assert.ok(Math.abs(poorSwirl.actualFlashTimeSec - (20.0 + POOR_SWIRL_LAG_SEC)) < 0.05);

  // 4) Wrong total volume (60 mL instead of 50 mL on Run 2) slows reaction and skews order m
  const wrongVolRun2 = { ...RUN_RECIPES.run2, waterMl: 23 };
  const wrongPhys = computeRunPhysics(wrongVolRun2, 25.0, 100);
  assert.equal(wrongPhys.totalVolumeMl, 60.0);
  assert.ok(wrongPhys.idealFlashTimeSec > 11.5);

  const trials: Partial<Record<KineticsRunId, RecordedRunTrial>> = {
    run1: buildRecordedTrial('run1', RUN_RECIPES.run1, 25.0, 20.0, 100, true),
    run2: buildRecordedTrial('run2', wrongVolRun2, 25.0, wrongPhys.idealFlashTimeSec, 100, true),
    run3: buildRecordedTrial('run3', RUN_RECIPES.run3, 25.0, 10.0, 100, true),
    // Skipped equilibration on 35°C (mixed at 28.5°C)
    run4: buildRecordedTrial('run4', RUN_RECIPES.run4, 28.5, computeRunPhysics(RUN_RECIPES.run4, 28.5, 100).idealFlashTimeSec, 100, false),
    // Late stopwatch on 45°C (+1.45 s)
    run5: buildRecordedTrial('run5', RUN_RECIPES.run5, 45.0, 5.35 + 1.45, 100, true),
  };

  const evalRes = evaluateKineticsExperiment(
    trials,
    { orderM: 1, orderN: 1, k25InputStr: '0.01250', eaInputStr: '42.0' },
    'realistic'
  );
  const codes = new Set(evalRes.findings.map((f) => f.code));
  assert.equal(evalRes.passed, false);
  assert.ok(codes.has('WRONG_TOTAL_VOLUME'));
  assert.ok(codes.has('SKIPPED_EQUILIBRATION'));
  assert.ok(codes.has('STOPWATCH_TIMING_ERROR'));
  assert.ok(codes.has('EA_VALUE_OFF_SPEC'));
});

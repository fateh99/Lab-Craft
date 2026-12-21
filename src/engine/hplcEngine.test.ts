import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HPLC_OVERPRESSURE_THRESHOLD_BAR,
  HPLC_TARGET_RT_MIN,
  classifyWeighedMass,
  createInitialHplcWorkflow,
  evaluateHplcRun,
  getBalanceReadoutGrams,
} from './hplcEngine';

function buildPerfectWorkflow() {
  const wf = createInitialHplcWorkflow();
  wf.std = {
    ...wf.std,
    balanceTared: true,
    weighedMg: 50.0,
    powderInFlask: true,
    solventAdded: true,
    sonicated: true,
    filtered: true,
    vialFilled: true,
  };
  wf.smp = {
    ...wf.smp,
    tabletPlacedInMortar: true,
    crushProgress: 100,
    balanceTared: true,
    weighedMg: 50.2,
    powderInFlask: true,
    solventAdded: true,
    sonicated: true,
    filtered: true,
    vialFilled: true,
  };
  wf.airPurged = true;
  wf.stdLoadedInTray = true;
  wf.smpLoadedInTray = true;
  return wf;
}

test('Perfect compendial HPLC execution yields symmetrical peaks at Rt=4.2 min and passing 98–102% assay', () => {
  const wf = buildPerfectWorkflow();
  const result = evaluateHplcRun(wf);

  assert.equal(result.passed, true);
  assert.equal(result.overpressureTriggered, false);
  assert.equal(result.faults.length, 0);
  assert.equal(result.retentionTimeMin, HPLC_TARGET_RT_MIN);
  assert.ok(
    result.assayPercent >= 98.0 && result.assayPercent <= 102.0,
    `Expected 98–102%, got ${result.assayPercent}%`
  );
  assert.ok(result.tailingFactor < 1.2);
  assert.ok(result.chromatogram.length > 100);
});

test('Over-weighed sample (> 52.5 mg) produces taller SMP peak and OOS > 105% failure', () => {
  const wf = buildPerfectWorkflow();
  wf.smp.weighedMg = 56.0;
  const result = evaluateHplcRun(wf);

  assert.equal(result.passed, false);
  assert.ok(result.smpPeakArea > result.stdPeakArea);
  assert.ok(result.assayPercent > 105.0);
  assert.equal(result.primaryFault, 'oos_over_weighed');

  const maxStd = Math.max(...result.chromatogram.map((p) => p.stdMau));
  const maxSmp = Math.max(...result.chromatogram.map((p) => p.smpMau));
  assert.ok(maxSmp > maxStd * 1.08);
});

test('Under-weighed sample (< 47.5 mg) produces shorter SMP peak and OOS < 95% failure', () => {
  const wf = buildPerfectWorkflow();
  wf.smp.weighedMg = 42.0;
  const result = evaluateHplcRun(wf);

  assert.equal(result.passed, false);
  assert.ok(result.smpPeakArea < result.stdPeakArea);
  assert.ok(result.assayPercent < 95.0);
  assert.equal(result.primaryFault, 'oos_under_weighed');

  const maxStd = Math.max(...result.chromatogram.map((p) => p.stdMau));
  const maxSmp = Math.max(...result.chromatogram.map((p) => p.smpMau));
  assert.ok(maxSmp < maxStd * 0.9);
});

test('Skipping 0.45 µm syringe filter triggers > 400 bar overpressure alarm', () => {
  const wf = buildPerfectWorkflow();
  wf.smp.filtered = false;
  const result = evaluateHplcRun(wf);

  assert.equal(result.passed, false);
  assert.equal(result.overpressureTriggered, true);
  assert.ok(result.peakPressureBar > HPLC_OVERPRESSURE_THRESHOLD_BAR);
  assert.equal(result.primaryFault, 'overpressure_unfiltered');
});

test('Skipping air purge produces severe baseline noise and fails suitability', () => {
  const wf = buildPerfectWorkflow();
  wf.airPurged = false;
  const result = evaluateHplcRun(wf);

  assert.equal(result.passed, false);
  assert.equal(result.primaryFault, 'air_in_lines');
  assert.ok(result.baselineNoiseMau > 30);

  // Baseline around t=1.35 min should exhibit an air spike far above normal 4 mAU baseline
  const earlyPoints = result.chromatogram.filter(
    (p) => p.timeMin >= 1.0 && p.timeMin <= 2.0
  );
  const earlySwing =
    Math.max(...earlyPoints.map((p) => p.smpMau)) -
    Math.min(...earlyPoints.map((p) => p.smpMau));
  assert.ok(earlySwing > 40, `Expected oscillating air spikes, got ${earlySwing}`);
});

test('Skipping ultrasonic bath produces lower tailing sample peak and incomplete dissolution fault', () => {
  const wf = buildPerfectWorkflow();
  wf.smp.sonicated = false;
  const result = evaluateHplcRun(wf);

  assert.equal(result.passed, false);
  assert.equal(result.primaryFault, 'incomplete_dissolution');
  assert.ok(result.tailingFactor > 2.0);
  assert.ok(result.smpPeakArea < result.stdPeakArea * 0.9);
});

test('Analytical balance tare readout and weight classification helpers work accurately', () => {
  const wf = createInitialHplcWorkflow();
  assert.equal(getBalanceReadoutGrams(wf.std), 0.4125); // untared boat weight
  wf.std.balanceTared = true;
  assert.equal(getBalanceReadoutGrams(wf.std), 0);
  wf.std.weighedMg = 50.0;
  assert.equal(getBalanceReadoutGrams(wf.std), 0.05);

  assert.equal(classifyWeighedMass(0), 'empty');
  assert.equal(classifyWeighedMass(45.0), 'under');
  assert.equal(classifyWeighedMass(50.0), 'ideal');
  assert.equal(classifyWeighedMass(52.0), 'borderline');
  assert.equal(classifyWeighedMass(55.0), 'over');
});

test('HPLC column specs provide C18/C8/PFP/HILIC/CN limits, RT shifts, and per-column overpressure thresholds', async () => {
  const { HPLC_COLUMNS, getHplcColumnSpec } = await import('./hplcEngine');
  assert.deepEqual(
    HPLC_COLUMNS.map((c) => c.id),
    ['C18', 'C8', 'PFP', 'HILIC', 'CN']
  );

  for (const col of HPLC_COLUMNS) {
    const wf = buildPerfectWorkflow();
    wf.columnId = col.id;
    const clean = evaluateHplcRun(wf, { isExamMode: false });
    assert.equal(clean.columnId, col.id);
    assert.equal(clean.columnMaxPressureBar, col.maxPressureBar);
    assert.equal(clean.peakPressureBar, col.nominalPressureBar);
    assert.equal(clean.retentionTimeMin, col.rtMin);

    const cloggedWf = buildPerfectWorkflow();
    cloggedWf.columnId = col.id;
    cloggedWf.smp.filtered = false;
    const clogged = evaluateHplcRun(cloggedWf, { isExamMode: true });
    assert.equal(clogged.overpressureTriggered, true);
    assert.ok(
      clogged.peakPressureBar > col.maxPressureBar,
      `Expected ${col.id} clogged pressure (${clogged.peakPressureBar}) > max (${col.maxPressureBar})`
    );
  }

  assert.equal(getHplcColumnSpec('C18').compatibility, 'optimal');
  assert.equal(getHplcColumnSpec('HILIC').compatibility, 'mismatch');
  assert.equal(getHplcColumnSpec('CN').compatibility, 'mismatch');
});

test('Exam mode flags column_mismatch non-blockingly while Training mode stays instructive', () => {
  const wf = buildPerfectWorkflow();
  wf.columnId = 'HILIC';

  const training = evaluateHplcRun(wf, { isExamMode: false });
  assert.equal(training.columnMismatch, true);
  assert.equal(training.passed, true);
  assert.equal(training.faults.includes('column_mismatch'), false);

  const exam = evaluateHplcRun(wf, { isExamMode: true });
  assert.equal(exam.columnMismatch, true);
  assert.equal(exam.passed, false);
  assert.equal(exam.faults.includes('column_mismatch'), true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AZEOTROPE_WT_PCT,
  BENZOIC_ACID_PKA,
  WEIGH_BOAT_TARE_OFFSET_G,
  computeAcidificationPh,
  computeBenzoicPrecipitateFraction,
  computeDistillationPoint,
  computeDryingClarityPct,
  computePartitionRemaining,
  computePercentExtracted,
  computePercentRecovery,
  computePercentWVolumeMass,
  computeRaoultEnrichment,
  computeTrueRecoveredBenzoicG,
  createInitialDistillationLleState,
  evaluateDistillationLleRun,
  getLayerOrder,
  getThermometerPlacement,
  isCondenserHosesReversed,
  performSepFunnelShake,
  pickNextDistillationCase,
  stepDistillationTick,
  ventSepFunnel,
} from './distillationLleEngine';

test('LabPad Example 1: multi-step vs single extraction K_D math', () => {
  const q1 = computePartitionRemaining(10.0, 4.0, 100, 100, 1);
  const pct1 = computePercentExtracted(10.0, q1);
  assert.ok(Math.abs(q1 - 2.0) < 1e-6);
  assert.ok(Math.abs(pct1 - 80.0) < 1e-4);

  const q2 = computePartitionRemaining(10.0, 4.0, 50, 100, 2);
  const pct2 = computePercentExtracted(10.0, q2);
  assert.ok(Math.abs(q2 - 10 / 9) < 1e-6);
  assert.ok(Math.abs(pct2 - 88.8888) < 0.05);
  assert.ok(q2 < q1, '2×50 mL must extract more than 1×100 mL');
});

test('LabPad Examples 2, 3, and 4: % w/v, % Recovery, and Raoult Law', () => {
  assert.equal(computePercentWVolumeMass(5.0, 200), 10.0);
  assert.ok(Math.abs(computePercentRecovery(2.15, 2.5) - 86.0) < 1e-6);

  const raoult = computeRaoultEnrichment(0.5, 600, 200);
  assert.equal(raoult.pTotal, 400);
  assert.ok(Math.abs(raoult.yA - 0.75) < 1e-6);
});

test('EtOAc vs CH2Cl2 density flips top and bottom layers correctly', () => {
  assert.deepEqual(getLayerOrder('etoac'), { organic: 'top', aqueous: 'bottom' });
  assert.deepEqual(getLayerOrder('dcm'), { organic: 'bottom', aqueous: 'top' });
});

test('Exam Mode randomizer never immediately repeats the same case', () => {
  const first = pickNextDistillationCase(null, 0);
  for (let s = 0; s < 10; s++) {
    const next = pickNextDistillationCase(first.id, s);
    assert.notEqual(next.id, first.id);
  }
});

test('Vigreux fractional curve stays flatter and purer than simple distillation early on', () => {
  const vigreux = computeDistillationPoint(10, 50, 'vigreux', 0, 50);
  const simple = computeDistillationPoint(10, 50, 'simple', 0, 50);
  assert.ok(vigreux.trueTempC < simple.trueTempC);
  assert.ok(vigreux.ethanolPurityPct > simple.ethanolPurityPct);
});

test('Thermometer bulb position shifts observed vapor temperature', () => {
  assert.equal(getThermometerPlacement(0), 'optimal');
  assert.equal(getThermometerPlacement(10), 'too_high');
  assert.equal(getThermometerPlacement(-10), 'too_low');

  const opt = computeDistillationPoint(12, 50, 'vigreux', 0, 50);
  const high = computeDistillationPoint(12, 50, 'vigreux', 12, 50);
  const low = computeDistillationPoint(12, 50, 'vigreux', -12, 50);
  assert.ok(high.observedTempC < opt.observedTempC);
  assert.ok(low.observedTempC > opt.observedTempC);
});

test('Stage 2 distillation triggers bumping, overpressure, reversed-hose, and dryness traps', () => {
  let state = createInitialDistillationLleState('training');
  state = {
    ...state,
    boilingChipsAdded: false,
    hoseInPort: 'top',
    hoseOutPort: 'bottom',
    ventOpen: false,
    mantleTempSetting: 85,
    distilling: true,
    distilledMl: 46, // heel = 4 mL < 5 mL (10%)
  };
  assert.equal(isCondenserHosesReversed(state.hoseInPort, state.hoseOutPort), true);

  const next = stepDistillationTick(state, 0.5);
  assert.equal(next.bumpingOccurred, true);
  assert.equal(next.overpressureOccurred, true);
  assert.equal(next.reversedVaporLossOccurred, true);
  assert.equal(next.distilledToDryness, true);
  assert.equal(next.thermometerErrorRecorded, true);
});

test('Stage 3 CO2 unvented shaking triggers blowout on 3rd shake and brine clears emulsion', () => {
  let state = createInitialDistillationLleState('training');
  state = { ...state, organicAddedMl: 40, nahco3AddedMl: 40 };

  let res = performSepFunnelShake(state);
  assert.equal(res.didBlowout, false);
  res = performSepFunnelShake(res.nextState);
  assert.equal(res.didBlowout, false);
  res = performSepFunnelShake(res.nextState);
  assert.equal(res.didBlowout, true);
  assert.equal(res.nextState.co2BlowoutCount, 1);

  const vented = ventSepFunnel(res.nextState);
  assert.equal(vented.unventedShakes, 0);
  assert.equal(vented.co2PressurePct, 0);

  // Emulsion forms after 4+ shakes without brine
  const res4 = performSepFunnelShake(vented);
  assert.equal(res4.nextState.emulsionTriggered, true);
  assert.equal(res4.nextState.emulsionActive, true);
});

test('Stage 4 acidification precipitates benzoic acid below pKa 4.2 and drying clarity scales', () => {
  const highPh = computeAcidificationPh(0);
  const lowPh = computeAcidificationPh(18);
  assert.ok(highPh > 8.0);
  assert.ok(lowPh < 2.5);

  const fracDissolved = computeBenzoicPrecipitateFraction(6.2);
  const fracSolid = computeBenzoicPrecipitateFraction(2.2);
  assert.ok(fracDissolved < 0.05);
  assert.ok(fracSolid > 0.98);
  assert.ok(computeBenzoicPrecipitateFraction(BENZOIC_ACID_PKA) === 0.5);

  assert.ok(computeDryingClarityPct(0) < 25);
  assert.equal(computeDryingClarityPct(2.0), 100);
});

test('Full error autopsy catches every major procedural and calculation trap', () => {
  let state = createInitialDistillationLleState('exam', {
    id: 'exam-test-dcm',
    ethanolFeedPct: 40,
    solvent: 'dcm',
    initialBenzoicMassG: 2.0,
    extractionKd: 4.0,
    extractionVaqMl: 100,
    extractionVorgStepMl: 50,
    extractionSteps: 2,
    extractionQ0G: 10.0,
  });

  state = {
    ...state,
    boilingChipsAdded: false,
    thermometerOffsetMm: 12,
    hoseInPort: 'top',
    hoseOutPort: 'bottom',
    ventOpen: false,
    distilledToDryness: true,
    overpressureOccurred: true,
    stopcockSpilled: true,
    co2BlowoutCount: 1,
    emulsionActive: true,
    emulsionTriggered: true,
    vacuumErrorOccurred: true,
    wrongLayerCollected: true,
    acidificationPh: 6.0,
    precipitateFraction: computeBenzoicPrecipitateFraction(6.0),
    na2so4SkippedTare: true,
    recoverySkippedTare: true,
    recoveryMeasuredG: 1.5 + WEIGH_BOAT_TARE_OFFSET_G,
    answerRecoveryPct: '10',
    answerQnRemaining: '9',
    answerAqueousLayer: 'bottom', // wrong for DCM (aqueous is TOP!)
    answerAzeotropePct: '100',
  };

  const report = evaluateDistillationLleRun(state);
  const ids = new Set(report.mistakes.map((m) => m.id));
  for (const expected of [
    'missing-boiling-chips',
    'thermometer-misaligned',
    'reversed-condenser',
    'closed-vent-overpressure',
    'distilled-to-dryness',
    'stopcock-open-spill',
    'co2-blowout',
    'emulsion-unresolved',
    'stopper-in-vacuum',
    'wrong-layer',
    'under-acidified',
    'skipped-tare-na2so4',
    'skipped-tare-recovery',
    'calc-recovery-wrong',
    'calc-qn-wrong',
    'calc-layer-wrong',
    'calc-azeotrope-wrong',
  ]) {
    assert.ok(ids.has(expected), `Expected mistake autopsy entry: ${expected}`);
  }
  assert.equal(report.passed, false);
  assert.ok(report.calculations.trueRecoveredG < 0.8);
  assert.equal(report.calculations.expectedAqueousLayer, 'top');
  assert.equal(report.calculations.expectedAzeotropePct, AZEOTROPE_WT_PCT);

  // Also confirm healthy run passes cleanly!
  const c = state.caseConfig;
  let clean = createInitialDistillationLleState('training', c);
  clean = {
    ...clean,
    boilingChipsAdded: true,
    columnAttached: true,
    thermometerOffsetMm: 0,
    hoseInPort: 'bottom',
    hoseOutPort: 'top',
    ventOpen: true,
    distilledMl: 25,
    organicAddedMl: 40,
    nahco3AddedMl: 40,
    totalShakes: 2,
    collectedLayerChoice: 'top', // DCM -> aqueous TOP
    acidificationPh: 2.0,
    precipitateFraction: computeBenzoicPrecipitateFraction(2.0),
    na2so4TareDone: true,
    na2so4TransferredG: 2.0,
    recoveryTareDone: true,
    recoveryTransferred: true,
  };
  const trueRec = computeTrueRecoveredBenzoicG(clean);
  clean.recoveryMeasuredG = trueRec;
  clean.answerRecoveryPct = ((trueRec / c.initialBenzoicMassG) * 100).toFixed(1);
  clean.answerQnRemaining = computePartitionRemaining(
    c.extractionQ0G,
    c.extractionKd,
    c.extractionVorgStepMl,
    c.extractionVaqMl,
    c.extractionSteps
  ).toFixed(2);
  clean.answerAqueousLayer = 'top';
  clean.answerAzeotropePct = '95.6';

  const cleanReport = evaluateDistillationLleRun(clean);
  assert.equal(cleanReport.mistakes.length, 0);
  assert.equal(cleanReport.totalScore, 100);
  assert.equal(cleanReport.passed, true);
});

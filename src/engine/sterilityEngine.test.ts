import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STERILITY_COMPENDIAL_REFERENCE,
  STERILITY_INCUBATION_DAYS,
  advanceIncubationDays,
  advanceMembraneCut,
  advanceToIncubationScene,
  advanceToInoculationScene,
  areAllSterilityTubesInspected,
  areIncubatorTempsCorrect,
  assignTubeToIncubator,
  computeTubeObservations,
  computeTurbidityIntensity,
  createInitialSterilityState,
  enterIncubationScene,
  evaluateSterilityRun,
  inspectSterilityTube,
  isIncubationReady,
  isInoculationComplete,
  liftMembraneToCuttingPad,
  pourFluidARinse,
  pourSampleIntoFunnel,
  sanitizeInjectableVial,
  startSterilityIncubation,
  stepVacuumFiltration,
  toggleVacuumPump,
  transferMembraneHalf,
} from './sterilityEngine';

test('Textbook USP <71> sterile run scores 100% and passes PASS verdict', () => {
  let s = createInitialSterilityState({ outcome: 'sterile', batchId: 'INJ-501' });

  // Scene 1: Sanitize -> Pour Sample -> Vacuum -> Pour Fluid A -> Vacuum
  s = sanitizeInjectableVial(s);
  const pouredSample = pourSampleIntoFunnel(s);
  assert.equal(pouredSample.accepted, true);
  assert.equal(pouredSample.reason, undefined);
  s = toggleVacuumPump(pouredSample.nextState, true);
  s = stepVacuumFiltration(s, 100);
  assert.equal(s.sampleFiltered, true);
  assert.equal(s.vacuumPumpOn, false);

  const pouredRinse = pourFluidARinse(s);
  assert.equal(pouredRinse.accepted, true);
  s = toggleVacuumPump(pouredRinse.nextState, true);
  s = stepVacuumFiltration(s, 100);
  assert.equal(s.rinseFiltered, true);

  const toScene2 = advanceToInoculationScene(s);
  assert.equal(toScene2.accepted, true);
  assert.equal(toScene2.skippedRinseWarning, false);
  s = toScene2.nextState;
  assert.equal(s.scene, 'inoculation');

  // Scene 2: Forceps lift -> Scissors bisect -> Transfer FTM & TSB -> Correct Incubators
  s = liftMembraneToCuttingPad(s);
  s = advanceMembraneCut(s, 0.9);
  assert.equal(s.membraneSliced, true);
  s = transferMembraneHalf(s, 'half-1-ftm');
  s = transferMembraneHalf(s, 'half-2-tsb');
  s = assignTubeToIncubator(s, 'ftm', 'chamber-30-35');
  s = assignTubeToIncubator(s, 'tsb', 'chamber-20-25');
  assert.equal(isIncubationReady(s), true);
  assert.equal(areIncubatorTempsCorrect(s), true);

  // Scene 3: 14-day incubation -> inspect all 3 tubes -> submit PASS
  s = advanceToIncubationScene(s);
  s = advanceIncubationDays(s, STERILITY_INCUBATION_DAYS);
  assert.equal(s.incubationComplete, true);
  s = inspectSterilityTube(s, 'ftm', 20);
  s = inspectSterilityTube(s, 'tsb', -18);
  s = inspectSterilityTube(s, 'neg-ctrl', 15);
  assert.equal(areAllSterilityTubesInspected(s), true);

  const res = evaluateSterilityRun(s, 'pass');
  assert.equal(res.passed, true);
  assert.equal(res.accuracyScore, 100);
  assert.equal(res.observations.ftm, 'clear');
  assert.equal(res.observations.tsb, 'clear');
  assert.equal(res.observations['neg-ctrl'], 'clear');
});

test('Contaminated TSB batch shows pellicle growth on Day 14 and passes with FAIL verdict', () => {
  let s = createInitialSterilityState({ outcome: 'contaminated-tsb', batchId: 'INJ-602' });
  s = sanitizeInjectableVial(s);
  s = stepVacuumFiltration(toggleVacuumPump(pourSampleIntoFunnel(s).nextState, true), 100);
  s = stepVacuumFiltration(toggleVacuumPump(pourFluidARinse(s).nextState, true), 100);
  s = advanceToInoculationScene(s).nextState;
  s = liftMembraneToCuttingPad(s);
  s = advanceMembraneCut(s, 1);
  s = transferMembraneHalf(s, 'half-1-ftm');
  s = transferMembraneHalf(s, 'half-2-tsb');
  s = assignTubeToIncubator(s, 'ftm', 'chamber-30-35');
  s = assignTubeToIncubator(s, 'tsb', 'chamber-20-25');
  s = advanceToIncubationScene(s);
  s = advanceIncubationDays(s, 14);

  const obs = computeTubeObservations(s);
  assert.equal(obs.ftm, 'clear');
  assert.equal(obs.tsb, 'turbid-pellicle');
  assert.equal(obs.hasAnyGrowth, true);

  assert.equal(computeTurbidityIntensity(1, 'turbid-pellicle'), 0);
  assert.ok(computeTurbidityIntensity(7, 'turbid-pellicle') > 0.2);
  assert.equal(computeTurbidityIntensity(14, 'turbid-pellicle'), 1);

  const res = evaluateSterilityRun(s, 'fail');
  assert.equal(res.passed, true);
  assert.equal(res.accuracyScore, 100);
});

test('Mistake physics: Skipping 70% IPA causes false-positive FTM contamination & audit penalty', () => {
  let s = createInitialSterilityState({ outcome: 'sterile' });
  const poured = pourSampleIntoFunnel(s);
  assert.equal(poured.accepted, true);
  assert.equal(poured.reason, 'unsterile-vial-risk');
  s = stepVacuumFiltration(toggleVacuumPump(poured.nextState, true), 100);
  s = stepVacuumFiltration(toggleVacuumPump(pourFluidARinse(s).nextState, true), 100);
  s = advanceToInoculationScene(s).nextState;
  s = liftMembraneToCuttingPad(s);
  s = advanceMembraneCut(s, 1);
  s = transferMembraneHalf(s, 'half-1-ftm');
  s = transferMembraneHalf(s, 'half-2-tsb');
  s = assignTubeToIncubator(s, 'ftm', 'chamber-30-35');
  s = assignTubeToIncubator(s, 'tsb', 'chamber-20-25');
  s = advanceToIncubationScene(s);
  s = advanceIncubationDays(s, 14);

  const obs = computeTubeObservations(s);
  assert.equal(obs.falsePositiveFromSkippedIpa, true);
  assert.equal(obs.ftm, 'turbid-pellicle');

  const res = evaluateSterilityRun(s, 'fail');
  assert.equal(res.disinfectionOk, false);
  assert.equal(res.accuracyScore, 80);
  assert.equal(res.passed, false);
});

test('Mistake physics: Skipping Fluid A rinse masks contamination (false-negative) & swapped incubator temps are flagged', () => {
  let s = createInitialSterilityState({ outcome: 'contaminated-both' });
  s = sanitizeInjectableVial(s);
  s = stepVacuumFiltration(toggleVacuumPump(pourSampleIntoFunnel(s).nextState, true), 100);
  const skipRinse = advanceToInoculationScene(s);
  assert.equal(skipRinse.accepted, true);
  assert.equal(skipRinse.skippedRinseWarning, true);
  s = skipRinse.nextState;

  s = liftMembraneToCuttingPad(s);
  s = advanceMembraneCut(s, 1);
  s = transferMembraneHalf(s, 'half-1-ftm');
  s = transferMembraneHalf(s, 'half-2-tsb');
  // Intentionally swap temperatures!
  s = assignTubeToIncubator(s, 'ftm', 'chamber-20-25');
  s = assignTubeToIncubator(s, 'tsb', 'chamber-30-35');
  assert.equal(areIncubatorTempsCorrect(s), false);

  s = advanceToIncubationScene(s);
  s = advanceIncubationDays(s, 14);

  const obs = computeTubeObservations(s);
  assert.equal(obs.falseNegativeFromSkippedRinse, true);
  assert.equal(obs.ftm, 'clear');
  assert.equal(obs.tsb, 'clear');

  const res = evaluateSterilityRun(s, 'pass');
  assert.equal(res.rinseOk, false);
  assert.equal(res.incubationTempsOk, false);
  assert.equal(res.accuracyScore, 65);
  assert.equal(res.passed, false);
});

test('Compendial reference specifies USP <71> / EP 2.6.1 cleanly in Arabic and English', () => {
  assert.equal(STERILITY_COMPENDIAL_REFERENCE.standardCode, 'USP <71> / EP 2.6.1');
  assert.ok(STERILITY_COMPENDIAL_REFERENCE.whyWeTest.ar.includes('المستحضرات الحقنية'));
  assert.ok(STERILITY_COMPENDIAL_REFERENCE.industries.ar.includes('الأمبولات'));
});

test('Scene 2->3 flow allows entering Scene 3 after inoculation and loading incubators inside Scene 3', () => {
  let s = createInitialSterilityState({ outcome: 'sterile', batchId: 'INJ-777' });
  s = sanitizeInjectableVial(s);
  s = stepVacuumFiltration(toggleVacuumPump(pourSampleIntoFunnel(s).nextState, true), 100);
  s = stepVacuumFiltration(toggleVacuumPump(pourFluidARinse(s).nextState, true), 100);
  s = liftMembraneToCuttingPad(advanceToInoculationScene(s).nextState);
  s = advanceMembraneCut(s, 0.9);
  s = transferMembraneHalf(s, 'half-1-ftm');
  s = transferMembraneHalf(s, 'half-2-tsb');
  assert.equal(isInoculationComplete(s), true);

  s = enterIncubationScene(s);
  assert.equal(s.scene, 'incubation');
  assert.equal(s.incubationStarted, false);

  s = assignTubeToIncubator(s, 'ftm', 'chamber-30-35');
  s = assignTubeToIncubator(s, 'tsb', 'chamber-20-25');
  assert.equal(isIncubationReady(s), true);
  s = startSterilityIncubation(s);
  assert.equal(s.incubationStarted, true);
});

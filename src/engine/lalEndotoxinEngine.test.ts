import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LAL_COMPENDIAL_REFERENCE,
  advanceIncubationMinutes,
  applyIncubationVibration,
  areAllLalTubesPrepared,
  aspirateLalSource,
  attachPyrogenFreeTip,
  computeExpectedLalVerdict,
  computeMvd,
  computePhysicalTubeClots,
  createInitialLalState,
  dispenseIntoLalTube,
  ejectPipetteTip,
  evaluateLalRun,
  placeRackInDryBlock,
  setTubeInversionAngle,
} from './lalEndotoxinEngine';

function runCleanPipetting(sampleContaminated: boolean) {
  let s = createInitialLalState(sampleContaminated);

  // NC <- LRW
  s = attachPyrogenFreeTip(s);
  s = aspirateLalSource(s, 'lrw').nextState;
  s = dispenseIntoLalTube(s, 'nc').nextState;
  s = ejectPipetteTip(s);

  // PC <- CSE
  s = attachPyrogenFreeTip(s);
  s = aspirateLalSource(s, 'cse').nextState;
  s = dispenseIntoLalTube(s, 'pc').nextState;
  s = ejectPipetteTip(s);

  // S <- Sample
  s = attachPyrogenFreeTip(s);
  s = aspirateLalSource(s, 'sample').nextState;
  s = dispenseIntoLalTube(s, 's').nextState;
  s = ejectPipetteTip(s);

  // LAL Reagent -> NC, PC, S (using fresh tip for each tube)
  for (const tubeId of ['nc', 'pc', 's'] as const) {
    s = attachPyrogenFreeTip(s);
    s = aspirateLalSource(s, 'lal').nextState;
    s = dispenseIntoLalTube(s, tubeId).nextState;
    s = ejectPipetteTip(s);
  }
  return s;
}

test('Clean pyrogen-free LAL Gel-Clot run yields NC(-), PC(+), S(-) and 100% PASS score', () => {
  let s = runCleanPipetting(false);
  assert.equal(areAllLalTubesPrepared(s), true);

  s = placeRackInDryBlock(s);
  s = advanceIncubationMinutes(s, 60);
  for (const id of ['nc', 'pc', 's'] as const) {
    s = setTubeInversionAngle(s, id, 180);
  }

  const clots = computePhysicalTubeClots(s);
  assert.deepEqual(clots, { nc: false, pc: true, s: false });
  assert.equal(computeExpectedLalVerdict(s), 'pass');

  const evalRes = evaluateLalRun(s, 'pass');
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.accuracyScore, 100);
  assert.equal(evalRes.controlsValid, true);
});

test('Clean endotoxin-contaminated sample yields NC(-), PC(+), S(+) and 100% when user selects FAIL', () => {
  let s = runCleanPipetting(true);
  s = placeRackInDryBlock(s);
  s = advanceIncubationMinutes(s, 60);
  for (const id of ['nc', 'pc', 's'] as const) {
    s = setTubeInversionAngle(s, id, 180);
  }

  assert.deepEqual(computePhysicalTubeClots(s), { nc: false, pc: true, s: true });
  assert.equal(computeExpectedLalVerdict(s), 'fail');

  const right = evaluateLalRun(s, 'fail');
  assert.equal(right.passed, true);
  assert.equal(right.accuracyScore, 100);

  const wrong = evaluateLalRun(s, 'pass');
  assert.equal(wrong.passed, false);
  assert.equal(wrong.verdictCorrect, false);
});

test('Mistake physics: reusing CSE tip into NC causes cross-contamination -> NC clots (+) -> INVALID test', () => {
  let s = createInitialLalState(false);

  // PC <- CSE (do NOT eject tip!)
  s = attachPyrogenFreeTip(s);
  s = aspirateLalSource(s, 'cse').nextState;
  s = dispenseIntoLalTube(s, 'pc').nextState;

  // Reuse contaminated tip for NC <- LRW
  const asp = aspirateLalSource(s, 'lrw');
  assert.equal(asp.code, 'cross_contamination');
  s = asp.nextState;
  const disp = dispenseIntoLalTube(s, 'nc');
  assert.equal(disp.code, 'cross_contamination');
  s = disp.nextState;
  s = ejectPipetteTip(s);

  // Cleanly finish S and LAL
  s = attachPyrogenFreeTip(s);
  s = aspirateLalSource(s, 'sample').nextState;
  s = dispenseIntoLalTube(s, 's').nextState;
  s = ejectPipetteTip(s);

  for (const id of ['nc', 'pc', 's'] as const) {
    s = attachPyrogenFreeTip(s);
    s = aspirateLalSource(s, 'lal').nextState;
    s = dispenseIntoLalTube(s, id).nextState;
    s = ejectPipetteTip(s);
  }

  s = placeRackInDryBlock(s);
  s = advanceIncubationMinutes(s, 60);
  for (const id of ['nc', 'pc', 's'] as const) {
    s = setTubeInversionAngle(s, id, 180);
  }

  const clots = computePhysicalTubeClots(s);
  assert.equal(clots.nc, true, 'Contaminated NC must clot');
  assert.equal(computeExpectedLalVerdict(s), 'invalid');

  const evalRes = evaluateLalRun(s, 'invalid');
  assert.equal(evalRes.controlsValid, false);
  assert.equal(evalRes.passed, false);
  assert.ok(evalRes.diagnoses.some((d) => d.id === 'lal-cross-contamination'));
});

test('Mistake physics: vibrating dry-block incubator breaks PC gel clot -> false negative -> INVALID test', () => {
  let s = runCleanPipetting(true);
  s = placeRackInDryBlock(s);
  s = advanceIncubationMinutes(s, 25);
  s = applyIncubationVibration(s);
  s = advanceIncubationMinutes(s, 60);

  const clots = computePhysicalTubeClots(s);
  assert.deepEqual(clots, { nc: false, pc: false, s: false });
  assert.equal(computeExpectedLalVerdict(s), 'invalid');

  const evalRes = evaluateLalRun(s, 'invalid');
  assert.equal(evalRes.vibrationFree, false);
  assert.equal(evalRes.pcValid, false);
  assert.ok(evalRes.diagnoses.some((d) => d.id === 'lal-vibration-disruption'));
});

test('Compendial MVD formula and USP <85> / EP 2.6.14 reference metadata are accurate', () => {
  assert.equal(computeMvd(0.25, 0.03), 8.33);
  assert.equal(LAL_COMPENDIAL_REFERENCE.standardCode, 'USP <85> / EP 2.6.14');
  assert.ok(LAL_COMPENDIAL_REFERENCE.whyWeTest.ar.length > 20);
  assert.ok(LAL_COMPENDIAL_REFERENCE.whyWeTest.en.length > 20);
  assert.ok(LAL_COMPENDIAL_REFERENCE.industries.ar.length > 20);
  assert.ok(LAL_COMPENDIAL_REFERENCE.industries.en.length > 20);
});

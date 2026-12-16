import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceBottleSiphonFill,
  advanceWaterSeal,
  applyNeutralizerDrop,
  auditBod5Validity,
  buildBod5Scenario,
  calculateBod5MgL,
  calculateDilutionFraction,
  checkSamplePh,
  closeIncubatorDoor,
  createInitialScene1State,
  createInitialScene2State,
  createInitialScene3State,
  dispenseSampleToBottle,
  evaluateBod5Final,
  isScene1Complete,
  isScene2Complete,
  loadBottleIntoIncubator,
  lockFinalDo5,
  lockInitialDo1,
  pickRandomBod5Scenario,
  placeEvaporationCap,
  releaseBottleSiphon,
  removeBottleStopper,
  reseatBottleStopper,
  setIncubationDayDial,
  uncapDay5Bottle,
} from './bod5Engine';

test('calculateDilutionFraction and calculateBod5MgL follow APHA 5210B', () => {
  assert.equal(calculateDilutionFraction(150, 300), 0.5);
  assert.equal(calculateDilutionFraction(60, 300), 0.2);
  assert.equal(calculateDilutionFraction(6, 300), 0.02);
  assert.equal(calculateDilutionFraction(15, 300), 0.05);

  assert.equal(calculateBod5MgL(8.6, 5.0, 0.2), 18.0);
  assert.equal(calculateBod5MgL(8.8, 1.6, 0.02), 360.0);
  assert.equal(calculateBod5MgL(8.4, 4.4, 0.5), 8.0);
});

test('auditBod5Validity enforces all 3 APHA 5210B validity gates', () => {
  const valid = auditBod5Validity({
    blankDo1: 8.6,
    blankDo5: 8.5,
    sampleDo1: 8.6,
    sampleDo5: 5.0,
  });
  assert.equal(valid.isValid, true);
  assert.equal(valid.invalidReason, null);

  const blankFail = auditBod5Validity({
    blankDo1: 8.7,
    blankDo5: 8.2,
    sampleDo1: 8.6,
    sampleDo5: 4.5,
  });
  assert.equal(blankFail.isValid, false);
  assert.equal(blankFail.blankOk, false);
  assert.equal(blankFail.invalidReason, 'blank-contaminated');

  const depleted = auditBod5Validity({
    blankDo1: 8.6,
    blankDo5: 8.5,
    sampleDo1: 8.5,
    sampleDo5: 0.4,
  });
  assert.equal(depleted.isValid, false);
  assert.equal(depleted.residualOk, false);
  assert.equal(depleted.invalidReason, 'oxygen-depleted');

  const insufficient = auditBod5Validity({
    blankDo1: 8.6,
    blankDo5: 8.5,
    sampleDo1: 8.6,
    sampleDo5: 7.3,
  });
  assert.equal(insufficient.isValid, false);
  assert.equal(insufficient.depletionOk, false);
  assert.equal(insufficient.invalidReason, 'insufficient-depletion');
});

test('buildBod5Scenario produces exact verdicts and missing-P distractors', () => {
  const passScenario = buildBod5Scenario('treated-effluent', 'valid-pass');
  assert.equal(passScenario.audit.isValid, true);
  assert.equal(passScenario.calculatedBod5MgL, 18.0);
  assert.equal(passScenario.expectedVerdict, 'pass');
  assert.ok(passScenario.calcOptions.some((o) => o.isMissingPDistractor && o.numericValue === 3.6));

  const failInd = buildBod5Scenario('industrial-wastewater', 'valid-fail-pollution');
  assert.equal(failInd.audit.isValid, true);
  assert.equal(failInd.calculatedBod5MgL, 360.0);
  assert.equal(failInd.expectedVerdict, 'fail');
  assert.ok(failInd.calcOptions.some((o) => o.isMissingPDistractor && o.numericValue === 7.2));

  const invalidBlank = buildBod5Scenario('treated-effluent', 'invalid-blank');
  assert.equal(invalidBlank.audit.isValid, false);
  assert.equal(invalidBlank.expectedVerdict, 'invalid');
  assert.equal(invalidBlank.audit.invalidReason, 'blank-contaminated');

  const picked = pickRandomBod5Scenario('industrial-wastewater', () => 0);
  assert.equal(picked.id, 'valid-fail-pollution');
});

test('Scene 1 enforces pH neutralization and air-bubble trap mistake physics', () => {
  let s1 = createInitialScene1State('industrial-wastewater');
  assert.equal(s1.currentPh, 5.6);
  assert.equal(s1.phNeutralized, false);

  // Attempting to dispense before pH check logs SOP alert
  const skippedCheck = dispenseSampleToBottle(s1, 'sample');
  assert.equal(skippedCheck.alert, 'skipped-ph-check');
  assert.ok(skippedCheck.nextState.mistakes.includes('skipped-ph-check'));

  // Proper pH workflow
  s1 = checkSamplePh(s1);
  for (let i = 0; i < 4; i++) {
    s1 = applyNeutralizerDrop(s1, 'industrial-wastewater', 0.4);
  }
  assert.equal(s1.phNeutralized, true);
  assert.equal(s1.currentPh, 7.0);

  // Dispensing sample into blank triggers alert
  const wrongBlank = dispenseSampleToBottle(s1, 'blank');
  assert.equal(wrongBlank.alert, 'sample-in-blank');

  // Proper dispensing into Sample bottle
  const okSample = dispenseSampleToBottle(s1, 'sample');
  assert.equal(okSample.alert, null);
  s1 = okSample.nextState;

  // Early siphon release triggers trapped air bubble alert
  s1 = advanceBottleSiphonFill(s1, 'sample', 55);
  const earlyRelease = releaseBottleSiphon(s1, 'sample');
  assert.equal(earlyRelease.airBubbleAlert, true);
  assert.equal(earlyRelease.nextState.sampleHasAirBubble, true);

  // Topping off clears the air bubble and stoppers bubble-free
  s1 = advanceBottleSiphonFill(earlyRelease.nextState, 'sample', 30);
  s1 = releaseBottleSiphon(s1, 'sample').nextState;
  assert.equal(s1.sampleHasAirBubble, false);
  assert.equal(s1.sampleStoppered, true);

  s1 = advanceBottleSiphonFill(s1, 'blank', 100);
  s1 = releaseBottleSiphon(s1, 'blank').nextState;
  assert.equal(isScene1Complete(s1), true);
});

test('Scene 2 enforces DO1, flared-collar water seal, dark door, and 5-day dial', () => {
  let s2 = createInitialScene2State();

  // Loading before DO1 fails
  const noDo1 = loadBottleIntoIncubator(s2, 'blank');
  assert.equal(noDo1.alert, 'incubated-without-do1');

  // Measure DO1 and reseat stoppers
  s2 = removeBottleStopper(s2, 'blank');
  s2 = lockInitialDo1(s2, 'blank');
  s2 = reseatBottleStopper(s2, 'blank');

  // Loading without water seal triggers APHA 5210B water seal SOP alert
  const noSeal = loadBottleIntoIncubator(s2, 'blank');
  assert.equal(noSeal.alert, 'incubated-without-water-seal');

  // Fill water seal, cap, and load both bottles
  s2 = advanceWaterSeal(s2, 'blank', 100);
  s2 = placeEvaporationCap(s2, 'blank').nextState;
  s2 = loadBottleIntoIncubator(s2, 'blank').nextState;

  s2 = removeBottleStopper(s2, 'sample');
  s2 = lockInitialDo1(s2, 'sample');
  s2 = reseatBottleStopper(s2, 'sample');
  s2 = advanceWaterSeal(s2, 'sample', 100);
  s2 = placeEvaporationCap(s2, 'sample').nextState;
  s2 = loadBottleIntoIncubator(s2, 'sample').nextState;

  // Rotating dial before closing dark door triggers alert
  const doorOpenDial = setIncubationDayDial(s2, 2);
  assert.equal(doorOpenDial.alert, 'dial-without-dark-door');

  // Close dark door (0 lux) and rotate to Day 5
  s2 = closeIncubatorDoor(s2);
  s2 = setIncubationDayDial(s2, 5).nextState;
  assert.equal(isScene2Complete(s2), true);
});

test('Scene 3 hands-on DO5 and final evaluation score deductions accurately', () => {
  const scenario = buildBod5Scenario('treated-effluent', 'valid-pass');
  let s3 = createInitialScene3State();
  s3 = uncapDay5Bottle(s3, 'blank');
  s3 = lockFinalDo5(s3, 'blank');
  s3 = uncapDay5Bottle(s3, 'sample');
  s3 = lockFinalDo5(s3, 'sample');
  assert.equal(s3.blankDo5Measured && s3.sampleDo5Measured, true);

  const correctOption = scenario.calcOptions.find((o) => o.isCorrect)!;
  const perfect = evaluateBod5Final({
    scenario,
    scene1Mistakes: [],
    scene2Mistakes: [],
    selectedValidity: 'valid',
    selectedBodOptionId: correctOption.id,
    selectedVerdict: 'pass',
  });
  assert.equal(perfect.score, 100);
  assert.equal(perfect.passed, true);

  const missingPOption = scenario.calcOptions.find((o) => o.isMissingPDistractor)!;
  const failed = evaluateBod5Final({
    scenario,
    scene1Mistakes: ['air-bubble-trapped'],
    scene2Mistakes: ['incubated-without-water-seal'],
    selectedValidity: 'valid',
    selectedBodOptionId: missingPOption.id,
    selectedVerdict: 'pass',
  });
  assert.equal(failed.passed, false);
  assert.equal(failed.missedDilutionFactor, true);
  assert.equal(failed.score, 100 - 8 - 10 - 20);
});

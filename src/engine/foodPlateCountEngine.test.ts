import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLENDER_DURATION_SEC,
  FOOD_BAG_TARE_MASS_G,
  FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE,
  FOOD_SPEC_LIMIT_CFU_PER_G,
  INCUBATION_DURATION_HOURS,
  TARGET_BPW_VOLUME_ML,
  TARGET_SAMPLE_MASS_G,
  addFoodSample25g,
  areAllDilutionsComplete,
  areAllPlatesSwirled,
  buildCfuCalculationChoices,
  createInitialFoodPlateCountState,
  ejectTip,
  evaluateFoodPlateCountRun,
  formatScientificCfu,
  generateFoodBatch,
  getBalanceReadoutG,
  inoculatePourPlate,
  invertAndStartIncubation,
  loadBagIntoBlender,
  mountFreshTip,
  placeBagOnBalance,
  pourBpw225ml,
  pourMoltenPcaAllPlates,
  scanSelectedPlateCounter,
  selectCountPlate,
  startPaddleBlender,
  stepFigure8Swirl,
  stepIncubation,
  stepPaddleBlender,
  tareBalance,
  toggleBlenderDoor,
  transferSerialDilution1mL,
  vortexDilutionTube,
} from './foodPlateCountEngine';

test('randomized food batch generator creates valid PASS and FAIL batches with TNTC / Countable (30–300) / TFTC plates', () => {
  const passBatch = generateFoodBatch('pass', 42);
  assert.equal(passBatch.expectedVerdict, 'pass');
  assert.ok(passBatch.countableCount >= 30 && passBatch.countableCount <= 100);
  assert.ok(passBatch.actualCfuPerG <= FOOD_SPEC_LIMIT_CFU_PER_G);
  assert.ok(passBatch.plates['10-2'].actualCount > 300);
  assert.equal(passBatch.plates['10-3'].classification, 'countable');
  assert.ok(passBatch.plates['10-4'].actualCount < 30);

  const failBatch = generateFoodBatch('fail', 99);
  assert.equal(failBatch.expectedVerdict, 'fail');
  assert.ok(failBatch.countableCount > 100 && failBatch.countableCount <= 300);
  assert.ok(failBatch.actualCfuPerG > FOOD_SPEC_LIMIT_CFU_PER_G);
  assert.ok(failBatch.plates['10-2'].actualCount > 300);
  assert.equal(failBatch.plates['10-3'].classification, 'countable');
  assert.ok(failBatch.plates['10-4'].actualCount < 30);
});

test('Scene 1 mistake physics: skipping balance tare deducts SOP accuracy and open blender door triggers safety interlock', () => {
  let s = createInitialFoodPlateCountState('pass', 101);
  s = placeBagOnBalance(s);
  assert.equal(getBalanceReadoutG(s), FOOD_BAG_TARE_MASS_G);

  // Skip tare and weigh 25.0 g directly -> readout includes bag weight and flags skippedTarePenalty
  s = addFoodSample25g(s);
  assert.equal(s.skippedTarePenalty, true);
  assert.equal(
    getBalanceReadoutG(s),
    Number((FOOD_BAG_TARE_MASS_G + TARGET_SAMPLE_MASS_G).toFixed(1))
  );

  s = pourBpw225ml(s);
  assert.equal(s.bpwVolumeMl, TARGET_BPW_VOLUME_ML);
  s = loadBagIntoBlender(s);

  // Attempt to start paddle blender with door open -> blocked by safety interlock
  const blocked = startPaddleBlender(s);
  assert.equal(blocked.blockedByInterlock, true);
  assert.equal(blocked.next.doorOpenInterlockTriggered, true);
  assert.equal(blocked.next.blenderRunning, false);

  // Close latch and start -> runs smoothly to 60s
  s = toggleBlenderDoor(blocked.next, true);
  const started = startPaddleBlender(s);
  assert.equal(started.blockedByInterlock, false);
  assert.equal(started.next.blenderRunning, true);
  s = stepPaddleBlender(started.next, BLENDER_DURATION_SEC);
  assert.equal(s.homogenizationDone, true);
  assert.equal(s.blenderRunning, false);
});

test('Scene 2 mistake physics: reusing contaminated tip flags carryover error while fresh-tip sequence stays clean', () => {
  let s = createInitialFoodPlateCountState('fail', 202);
  // Complete Scene 1 cleanly
  s = placeBagOnBalance(s);
  s = tareBalance(s);
  assert.equal(getBalanceReadoutG(s), 0);
  s = addFoodSample25g(s);
  assert.equal(getBalanceReadoutG(s), TARGET_SAMPLE_MASS_G);
  s = pourBpw225ml(s);
  s = loadBagIntoBlender(s);
  s = toggleBlenderDoor(s, true);
  s = startPaddleBlender(s).next;
  s = stepPaddleBlender(s, BLENDER_DURATION_SEC);

  // Scene 2: mount tip and transfer 10^-1 -> 10^-2
  s = mountFreshTip(s);
  const t1 = transferSerialDilution1mL(s, '10-2');
  assert.equal(t1.error, null);
  assert.equal(t1.reusedContaminatedTip, false);
  s = vortexDilutionTube(t1.next, '10-2');

  // Reusing same tip WITHOUT ejecting triggers carryover error!
  const t2Reused = transferSerialDilution1mL(s, '10-3');
  assert.equal(t2Reused.error, null);
  assert.equal(t2Reused.reusedContaminatedTip, true);
  assert.equal(t2Reused.next.tipReuseMistakes, 1);

  // Eject, mount fresh tip, vortex 10^-3, transfer 10^-4 cleanly
  s = vortexDilutionTube(t2Reused.next, '10-3');
  s = ejectTip(s);
  s = mountFreshTip(s);
  const t3 = transferSerialDilution1mL(s, '10-4');
  assert.equal(t3.reusedContaminatedTip, false);
  s = vortexDilutionTube(t3.next, '10-4');
  assert.equal(areAllDilutionsComplete(s), true);

  // Pour-plate inoculation, molten PCA, figure-8 swirl, invert & 72h incubation
  s = inoculatePourPlate(s, '10-2').next;
  s = inoculatePourPlate(s, '10-3').next;
  s = inoculatePourPlate(s, '10-4').next;
  s = pourMoltenPcaAllPlates(s);
  s = stepFigure8Swirl(s, 100);
  assert.equal(areAllPlatesSwirled(s), true);
  s = invertAndStartIncubation(s);
  s = stepIncubation(s, INCUBATION_DURATION_HOURS);
  assert.equal(s.incubationDone, true);

  // Complete Scene 3 accurately -> passes with 85% SOP accuracy due to 1 tip reuse (-15)
  s = selectCountPlate(s, '10-3');
  s = scanSelectedPlateCounter(s);
  s = {
    ...s,
    selectedCfuOption: s.batch.actualCfuPerG,
    selectedVerdict: 'fail',
  };
  const evalResult = evaluateFoodPlateCountRun(s);
  assert.equal(evalResult.passed, true);
  assert.equal(evalResult.tipDisciplineClean, false);
  assert.equal(evalResult.accuracyScore, 85);
});

test('Full textbook 100% SOP run passes and wrong TNTC plate selection fails with ISO 6887 / ISO 4833-1 / USP <61> reference', () => {
  let s = createInitialFoodPlateCountState('pass', 303);
  s = placeBagOnBalance(s);
  s = tareBalance(s);
  s = addFoodSample25g(s);
  s = pourBpw225ml(s);
  s = loadBagIntoBlender(s);
  s = toggleBlenderDoor(s, true);
  s = startPaddleBlender(s).next;
  s = stepPaddleBlender(s, BLENDER_DURATION_SEC);

  // Clean fresh tips for every dilution
  for (const tube of ['10-2', '10-3', '10-4'] as const) {
    s = mountFreshTip(s);
    s = transferSerialDilution1mL(s, tube).next;
    s = vortexDilutionTube(s, tube);
    s = ejectTip(s);
  }
  s = mountFreshTip(s);
  s = inoculatePourPlate(s, '10-2').next;
  s = inoculatePourPlate(s, '10-3').next;
  s = inoculatePourPlate(s, '10-4').next;
  s = pourMoltenPcaAllPlates(s);
  s = stepFigure8Swirl(s, 100);
  s = invertAndStartIncubation(s);
  s = stepIncubation(s, INCUBATION_DURATION_HOURS);

  // Textbook Scene 3
  s = selectCountPlate(s, '10-3');
  s = scanSelectedPlateCounter(s);
  const choices = buildCfuCalculationChoices(s);
  assert.ok(choices.some((c) => c.valueCfuPerG === s.batch.actualCfuPerG));
  const passEval = evaluateFoodPlateCountRun({
    ...s,
    selectedCfuOption: s.batch.actualCfuPerG,
    selectedVerdict: 'pass',
  });
  assert.equal(passEval.passed, true);
  assert.equal(passEval.accuracyScore, 100);

  // Picking TNTC 10^-2 plate fails
  const wrongPlateState = selectCountPlate(s, '10-2');
  const wrongEval = evaluateFoodPlateCountRun({
    ...wrongPlateState,
    selectedCfuOption: wrongPlateState.batch.plates['10-2'].actualCount * 100,
    selectedVerdict: 'pass',
  });
  assert.equal(wrongEval.passed, false);
  assert.equal(wrongEval.plateSelectionCorrect, false);

  // Formatting & Compendial reference checks
  assert.ok(formatScientificCfu(45000).includes('4.5 × 10⁴'));
  assert.ok(FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE.standardCode.includes('ISO 6887-1'));
  assert.ok(FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE.standardCode.includes('ISO 4833-1'));
  assert.ok(FOOD_PLATE_COUNT_COMPENDIAL_REFERENCE.standardCode.includes('USP <61>'));
});

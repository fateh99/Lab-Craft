import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMETIC_CATEGORIES,
  ISO_17516_LIMITS_TABLE,
  advanceCosmDualIncubation,
  allFourPlatesIncubated,
  aspirateFromTube1,
  aspirateScene2Aliquot,
  attachScene1Tip,
  attachScene2Tip,
  buildCosmEnumScenario,
  calculatePlateCfuPerG,
  createInitialCosmScene1State,
  createInitialCosmScene2State,
  dispenseCosmeticSample,
  dispenseIntoTube2,
  dispenseScene2Aliquot,
  ejectScene1Tip,
  ejectScene2Tip,
  evaluateCosmeticsEnumFinal,
  evaluateIso17516Compliance,
  loadPlateIntoDualChamber,
  placeTube1OnBalance,
  pourMoltenAgarToPlate,
  setWaterBathTemperature,
  shakeTube2Dilution,
  swirlPlateFigure8,
  tareAnalyticalBalance,
  vortexTube1GlassBeads,
} from './cosmeticsEnumEngine';

test('ISO 17516 limits distinguish Category 1 (≤ 100 CFU/g) from Category 2 (≤ 1,000 CFU/g)', () => {
  assert.equal(COSMETIC_CATEGORIES['category-1'].maxTotalCfuPerG, 100);
  assert.equal(COSMETIC_CATEGORIES['category-2'].maxTotalCfuPerG, 1000);
  assert.equal(ISO_17516_LIMITS_TABLE.length, 2);

  // 480 + 10 = 490 CFU/g FAILS Category 1, PASSES Category 2
  assert.equal(evaluateIso17516Compliance('category-1', 480, 10).verdict, 'fail');
  assert.equal(evaluateIso17516Compliance('category-2', 480, 10).verdict, 'pass');
});

test('ISO 21149 / 16212 pour-plate CFU/g math handles < 10 CFU/g detection limit and dilutions accurately', () => {
  const zero = calculatePlateCfuPerG(0, 0.1, 1.0);
  assert.equal(zero.belowDetectionLimit, true);
  assert.equal(zero.display, '< 10 CFU/g');
  assert.equal(zero.numericValue, 0);

  const cat1Bact = calculatePlateCfuPerG(48, 0.1, 1.0);
  assert.equal(cat1Bact.numericValue, 480);
  assert.equal(cat1Bact.display, '480 CFU/g');

  const cat2Bact = calculatePlateCfuPerG(36, 0.01, 1.0);
  assert.equal(cat2Bact.numericValue, 3600);
  assert.equal(cat2Bact.display, '3,600 CFU/g');
});

test('Scene 1 enforces balance tare, 1.0 g weighing, Eugon LT 100 glass-bead vortex, and 10⁻² dilution', () => {
  let s1 = createInitialCosmScene1State();
  assert.equal(tareAnalyticalBalance(s1).alert, 'place-tube-first');
  assert.equal(dispenseCosmeticSample(s1).alert, 'place-tube-first');

  s1 = placeTube1OnBalance(s1);
  assert.equal(dispenseCosmeticSample(s1).alert, 'tare-first');

  s1 = tareAnalyticalBalance(s1).state;
  assert.equal(s1.weighedGrams, 0);

  s1 = dispenseCosmeticSample(s1).state;
  assert.equal(s1.sampleWeighed, true);
  assert.equal(s1.weighedGrams, 1.0);

  s1 = vortexTube1GlassBeads(s1, 60).state;
  assert.equal(s1.tube1Homogenized, false);
  const vDone = vortexTube1GlassBeads(s1, 50);
  assert.equal(vDone.alert, 'done');
  s1 = vDone.state;
  assert.equal(s1.tube1Homogenized, true);

  assert.equal(aspirateFromTube1(s1).alert, 'tip-first');
  s1 = attachScene1Tip(s1);
  s1 = aspirateFromTube1(s1).state;
  s1 = dispenseIntoTube2(s1).state;
  s1 = ejectScene1Tip(s1);
  s1 = shakeTube2Dilution(s1, 100).state;
  assert.equal(s1.completed, true);
});

test('Scene 2 enforces 45 °C thermal-shock guardrail, gentle figure-8 swirl guardrail, and 32.5/25 °C split incubation', () => {
  let s2 = createInitialCosmScene2State();
  assert.equal(s2.waterBathTempC, 58);

  // Add 10⁻¹ aliquots to TSA 10⁻¹ and SDA 10⁻¹
  s2 = attachScene2Tip(s2);
  s2 = aspirateScene2Aliquot(s2, '10-1').state;
  s2 = dispenseScene2Aliquot(s2, 'tsa-10-1').state;
  s2 = aspirateScene2Aliquot(s2, '10-1').state;
  s2 = dispenseScene2Aliquot(s2, 'sda-10-1').state;

  // Trying to aspirate 10⁻² with the 10⁻¹ tip triggers cross-contamination alert
  const crossAttempt = aspirateScene2Aliquot(s2, '10-2');
  assert.equal(crossAttempt.alert, 'change-tip-for-dilution');
  s2 = crossAttempt.state;
  assert.equal(s2.crossContamTipViolations, 1);

  // Change tip cleanly for 10⁻²
  s2 = ejectScene2Tip(s2);
  s2 = attachScene2Tip(s2);
  s2 = aspirateScene2Aliquot(s2, '10-2').state;
  s2 = dispenseScene2Aliquot(s2, 'tsa-10-2').state;
  s2 = aspirateScene2Aliquot(s2, '10-2').state;
  s2 = dispenseScene2Aliquot(s2, 'sda-10-2').state;
  s2 = ejectScene2Tip(s2);

  // Attempt pouring at 58 °C triggers thermal-shock guardrail
  const hotPour = pourMoltenAgarToPlate(s2, 'tsa', 'tsa-10-1');
  assert.equal(hotPour.alert, 'too-hot');
  s2 = hotPour.state;
  assert.equal(s2.thermalShockViolations, 1);

  // Temper water bath down to 45 °C and pour all 4 plates
  s2 = setWaterBathTemperature(s2, 45);
  assert.equal(pourMoltenAgarToPlate(s2, 'sda', 'tsa-10-1').alert, 'wrong-medium');
  s2 = pourMoltenAgarToPlate(s2, 'tsa', 'tsa-10-1').state;
  s2 = pourMoltenAgarToPlate(s2, 'tsa', 'tsa-10-2').state;
  s2 = pourMoltenAgarToPlate(s2, 'sda', 'sda-10-1').state;
  s2 = pourMoltenAgarToPlate(s2, 'sda', 'sda-10-2').state;

  // Aggressive swirl splashes lid
  const splash = swirlPlateFigure8(s2, 'tsa-10-1', 20, 62);
  assert.equal(splash.alert, 'splash-lid');
  s2 = splash.state;
  assert.equal(s2.lidSplashViolations, 1);

  // Gentle figure-8 swirl completes all 4 plates
  for (const id of ['tsa-10-1', 'tsa-10-2', 'sda-10-1', 'sda-10-2'] as const) {
    s2 = swirlPlateFigure8(s2, id, 100, 12).state;
  }

  // Swapping incubator temperatures triggers alert
  const swap = loadPlateIntoDualChamber(s2, 'tsa-10-1', 'fungi-25');
  assert.equal(swap.alert, 'wrong-temp-chamber');
  s2 = swap.state;
  assert.equal(s2.tempSwapViolations, 1);

  // Correct chamber placement & dual incubation completion
  s2 = loadPlateIntoDualChamber(s2, 'tsa-10-1', 'bacteria-32-5').state;
  s2 = loadPlateIntoDualChamber(s2, 'tsa-10-2', 'bacteria-32-5').state;
  s2 = loadPlateIntoDualChamber(s2, 'sda-10-1', 'fungi-25').state;
  s2 = loadPlateIntoDualChamber(s2, 'sda-10-2', 'fungi-25').state;
  assert.equal(allFourPlatesIncubated(s2), true);

  s2 = advanceCosmDualIncubation(s2, 100);
  assert.equal(s2.completed, true);
});

test('Final debrief awards 620 XP for accurate Category 1 bacteria-fail verdict and penalizes errors', () => {
  const scenario = buildCosmEnumScenario('category-1', 'bacteria-fail');
  assert.equal(scenario.tamcNumeric, 480);
  assert.equal(scenario.tymcNumeric, 10);
  assert.equal(scenario.expectedVerdict, 'fail');

  const perfect = evaluateCosmeticsEnumFinal({
    scenario,
    scene2: createInitialCosmScene2State(),
    selectedTamc: 480,
    selectedTymc: 10,
    selectedVerdict: 'fail',
  });
  assert.equal(perfect.passed, true);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.xpEarned, 620);

  const wrong = evaluateCosmeticsEnumFinal({
    scenario,
    scene2: createInitialCosmScene2State(),
    selectedTamc: 48,
    selectedTymc: 10,
    selectedVerdict: 'pass',
  });
  assert.equal(wrong.passed, false);
  assert.equal(wrong.xpEarned, 0);
  assert.ok(wrong.deductions.length >= 2);
});

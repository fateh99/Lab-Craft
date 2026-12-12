import test from 'node:test';
import assert from 'node:assert/strict';
import {
  USP81_ASSAY_PROFILES,
  USP81_WELL_SPECS,
  advanceToPipettingScene,
  advanceToPotencyScene,
  advanceToPunchingScene,
  advanceToSerialDilutionScene,
  areAllDilutionsPrepared,
  areAllWellsFilled,
  areAllWellsPunchedAndCleared,
  aspirateDilutionSource,
  aspirateFromVial,
  attachDilutionTip,
  attachSterileTip,
  computeBalanceDisplayGrams,
  computeSemiLogRegression,
  discardAgarPlug,
  dispenseDilutionTarget,
  dispenseIntoWell,
  dispensePowderIncrement,
  ejectDilutionTip,
  ejectPipetteTip,
  evaluateUsp81Run,
  isStockSolutionReady,
  isWeightInSpec,
  logUsp81ZoneMm,
  placeBoatOnBalance,
  pourDiluentIntoFlask,
  punchAgarWell,
  selectUsp81AssayMode,
  selectUsp81PotencyChoice,
  selectUsp81Verdict,
  startUsp81Incubation,
  stepUsp81Incubation,
  swirlVolumetricFlask,
  tareAnalyticalBalance,
  transferPowderToFlask,
  validateWellPunchMm,
} from './usp81Engine';

function completeScenes1And2(mode: 'antibacterial' | 'antifungal') {
  let state = selectUsp81AssayMode(mode);
  state = placeBoatOnBalance(state);
  state = tareAnalyticalBalance(state);
  state = dispensePowderIncrement(state, 40.0).nextState;
  state = transferPowderToFlask(state).nextState;
  state = pourDiluentIntoFlask(state, 100).nextState;
  state = swirlVolumetricFlask(state, 100);
  state = advanceToSerialDilutionScene(state);

  // Clean 1:10 then 1:2 serial dilution with fresh tip every transfer
  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'STOCK').nextState;
  state = dispenseDilutionTarget(state, 'S3').nextState;
  state = ejectDilutionTip(state);

  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'S3').nextState;
  state = dispenseDilutionTarget(state, 'S2').nextState;
  state = ejectDilutionTip(state);

  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'S2').nextState;
  state = dispenseDilutionTarget(state, 'S1').nextState;
  state = ejectDilutionTip(state);

  return advanceToPunchingScene(state);
}

test('Official USP <81> ATCC strains, media pH, buffers, and incubation ranges match monograph', () => {
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.atccStrain, 'ATCC 12228');
  assert.match(USP81_ASSAY_PROFILES.antibacterial.mediumEn, /Medium No\. 11.*pH 8\.0/);
  assert.match(USP81_ASSAY_PROFILES.antibacterial.diluentEn, /Buffer No\. 3.*pH 8\.0/);
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.incubationRangeLabel, '32–35 °C · 16–18 h');

  assert.equal(USP81_ASSAY_PROFILES.antifungal.atccStrain, 'ATCC 2601');
  assert.match(USP81_ASSAY_PROFILES.antifungal.mediumEn, /Medium No\. 19.*pH 6\.0/);
  assert.match(USP81_ASSAY_PROFILES.antifungal.diluentEn, /DMF.*Buffer No\. 6.*pH 6\.0/);
  assert.equal(USP81_ASSAY_PROFILES.antifungal.incubationRangeLabel, '29–31 °C · 18–24 h');
});

test('Scene 1: Analytical balance tare, 40.0 mg +/- 0.5 mg tolerance, 100 mL fill & swirl produce 400 ug/mL stock', () => {
  let state = selectUsp81AssayMode('antibacterial');
  assert.equal(state.scene, 'weighing-stock');

  // Cannot dispense without boat
  assert.equal(dispensePowderIncrement(state, 10).status, 'no-boat');

  // Place boat -> displays boat mass (~1.2456 g), must tare before dispensing
  state = placeBoatOnBalance(state);
  assert.ok(computeBalanceDisplayGrams(state) > 1.0);
  assert.equal(dispensePowderIncrement(state, 10).status, 'not-tared');

  // Press hardware TARE -> 0.0000 g
  state = tareAnalyticalBalance(state);
  assert.equal(computeBalanceDisplayGrams(state), 0);

  // Weigh incrementally to 39.8 mg (within 40.0 ± 0.5 mg)
  state = dispensePowderIncrement(state, 39.8).nextState;
  assert.equal(isWeightInSpec(state.weighedMg), true);
  assert.equal(computeBalanceDisplayGrams(state), 0.0398);

  // Transfer powder to 100 mL volumetric flask
  const tx = transferPowderToFlask(state);
  assert.equal(tx.status, 'transferred');
  state = tx.nextState;

  // Fill with USP Buffer No. 3 to 100 mL & swirl to dissolve
  state = pourDiluentIntoFlask(state, 60).nextState;
  assert.equal(isStockSolutionReady(state), false);
  state = pourDiluentIntoFlask(state, 40).nextState;
  state = swirlVolumetricFlask(state, 100);
  assert.equal(isStockSolutionReady(state), true);
  assert.equal(state.stockConcUgPerMl, 398);

  state = advanceToSerialDilutionScene(state);
  assert.equal(state.scene, 'serial-dilution');
});

test('Scene 2: 1:10 and 1:2 serial dilution enforces sequential order and carryover contamination penalty', () => {
  let state = selectUsp81AssayMode('antibacterial');
  state = placeBoatOnBalance(state);
  state = tareAnalyticalBalance(state);
  state = dispensePowderIncrement(state, 40.0).nextState;
  state = transferPowderToFlask(state).nextState;
  state = pourDiluentIntoFlask(state, 100).nextState;
  state = swirlVolumetricFlask(state, 100);
  state = advanceToSerialDilutionScene(state);

  // Cannot aspirate S3 before preparing S3 from Stock
  state = attachDilutionTip(state);
  const premature = aspirateDilutionSource(state, 'S3');
  assert.equal(premature.status, 'source-not-ready');

  // Stock -> S3 (40 ug/mL)
  state = aspirateDilutionSource(state, 'STOCK').nextState;
  // Wrong tube S2 rejected
  assert.equal(dispenseDilutionTarget(state, 'S2').status, 'wrong-tube');
  state = dispenseDilutionTarget(state, 'S3').nextState;
  assert.equal(state.preparedStandards.S3, true);

  // Reusing same tip to aspirate S3 triggers immediate carryover contamination SOP penalty!
  const carryover = aspirateDilutionSource(state, 'S3');
  assert.equal(carryover.status, 'carryover-contamination');
  assert.equal(carryover.nextState.dilutionCarryoverCount, 1);

  // Proper ejection + fresh tips finish S2 and S1
  state = ejectDilutionTip(state);
  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'S3').nextState;
  state = dispenseDilutionTarget(state, 'S2').nextState;
  state = ejectDilutionTip(state);

  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'S2').nextState;
  state = dispenseDilutionTarget(state, 'S1').nextState;
  state = ejectDilutionTip(state);

  assert.equal(areAllDilutionsPrepared(state), true);
  assert.equal(state.dilutionCarryoverCount, 0);
  state = advanceToPunchingScene(state);
  assert.equal(state.scene, 'punching');
});

test('Scene 3: Cork borer spacing/plug disposal and plate pipetting cross-contamination physics', () => {
  let state = completeScenes1And2('antibacterial');
  assert.equal(state.scene, 'punching');

  // Too close to rim (r = 38 mm => 7 mm clearance < 14 mm)
  const rimBad = punchAgarWell(state, 38, 0);
  assert.equal(rimBad.validation.valid, false);
  assert.equal(rimBad.validation.reason, 'too-close-rim');

  const p1 = punchAgarWell(state, -17, -16);
  assert.equal(p1.punchedId, 'S1');
  state = p1.nextState;
  assert.equal(punchAgarWell(state, 17, -16).blockedByPlug, true);
  state = discardAgarPlug(state);
  assert.equal(validateWellPunchMm(state.punchedWells, -10, -10).reason, 'too-close-well');

  for (const spec of USP81_WELL_SPECS.slice(1)) {
    state = discardAgarPlug(punchAgarWell(state, spec.guideXMm, spec.guideYMm).nextState);
  }
  assert.equal(areAllWellsPunchedAndCleared(state), true);
  state = advanceToPipettingScene(state);

  state = attachSterileTip(state);
  state = aspirateFromVial(state, 'S1').nextState;
  state = dispenseIntoWell(state, 'S1').nextState;
  const cross = aspirateFromVial(state, 'S2');
  assert.equal(cross.status, 'cross-contamination');
  assert.equal(cross.nextState.crossContaminationCount, 1);
});

test('Full 4-Scene Gentamicin (ATCC 12228) run passes at 100.0% potency & 100% score', () => {
  let state = completeScenes1And2('antibacterial');
  for (const spec of USP81_WELL_SPECS) {
    state = discardAgarPlug(punchAgarWell(state, spec.guideXMm, spec.guideYMm).nextState);
  }
  state = advanceToPipettingScene(state);
  for (const spec of USP81_WELL_SPECS) {
    state = attachSterileTip(state);
    state = aspirateFromVial(state, spec.id).nextState;
    state = dispenseIntoWell(state, spec.id).nextState;
    state = ejectPipetteTip(state);
  }
  assert.equal(areAllWellsFilled(state), true);
  state = startUsp81Incubation(state);
  state = stepUsp81Incubation(state, 18);
  state = advanceToPotencyScene(state);

  state = logUsp81ZoneMm(state, 'S1', 15);
  state = logUsp81ZoneMm(state, 'S2', 21);
  state = logUsp81ZoneMm(state, 'S3', 27);
  state = logUsp81ZoneMm(state, 'U', 21);
  const reg = computeSemiLogRegression(state.loggedMm, 20);
  assert.equal(reg.valid, true);
  assert.ok(reg.rSquared >= 0.999);
  assert.equal(reg.calcPotencyPct, 100);

  state = selectUsp81PotencyChoice(state, 100.0);
  state = selectUsp81Verdict(state, 'PASS');
  const evalRes = evaluateUsp81Run(state);
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.weighingOk, true);
  assert.equal(evalRes.dilutionAsepticOk, true);
  assert.equal(evalRes.accuracyScore, 100);
});

test('Full 4-Scene Nystatin (ATCC 2601) sub-potent run calculates 79.4% OOS FAIL & 100% score', () => {
  let state = completeScenes1And2('antifungal');
  for (const spec of USP81_WELL_SPECS) {
    state = discardAgarPlug(punchAgarWell(state, spec.guideXMm, spec.guideYMm).nextState);
  }
  state = advanceToPipettingScene(state);
  for (const spec of USP81_WELL_SPECS) {
    state = attachSterileTip(state);
    state = aspirateFromVial(state, spec.id).nextState;
    state = dispenseIntoWell(state, spec.id).nextState;
    state = ejectPipetteTip(state);
  }
  state = startUsp81Incubation(state);
  state = stepUsp81Incubation(state, 24);
  state = advanceToPotencyScene(state);

  state = logUsp81ZoneMm(state, 'S1', 14);
  state = logUsp81ZoneMm(state, 'S2', 20);
  state = logUsp81ZoneMm(state, 'S3', 26);
  state = logUsp81ZoneMm(state, 'U', 18);
  state = selectUsp81PotencyChoice(state, 79.4);
  state = selectUsp81Verdict(state, 'FAIL');

  const evalRes = evaluateUsp81Run(state);
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.expectedVerdict, 'FAIL');
  assert.equal(evalRes.accuracyScore, 100);
});

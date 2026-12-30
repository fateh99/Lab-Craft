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
  computeParallelLine2Plus2,
  computeParallelLine3Plus3,
  computeUsp81FivePointCurve,
  discardAgarPlug,
  dispenseDilutionTarget,
  dispenseIntoWell,
  dispensePowderIncrement,
  ejectDilutionTip,
  ejectPipetteTip,
  evaluateUsp81Run,
  isSeedAgarTempInSpec,
  isStockSolutionReady,
  isWeightInSpec,
  logUsp81ZoneMm,
  placeBoatOnBalance,
  pourDiluentIntoFlask,
  punchAgarWell,
  selectUsp81AssayMode,
  selectUsp81PotencyChoice,
  selectUsp81Verdict,
  setPlateOrientation,
  setSeedAgarTempC,
  startUsp81Incubation,
  stepUsp81Incubation,
  swirlVolumetricFlask,
  tareAnalyticalBalance,
  transferPowderToFlask,
  validateWellPunchMm,
} from './usp81Engine';

function completeScenes1And2(mode: 'antibacterial' | 'antifungal') {
  const profile = USP81_ASSAY_PROFILES[mode];
  let state = selectUsp81AssayMode(mode);
  state = placeBoatOnBalance(state);
  state = tareAnalyticalBalance(state);
  state = dispensePowderIncrement(state, profile.targetWeightMg).nextState;
  state = transferPowderToFlask(state).nextState;
  state = pourDiluentIntoFlask(state, 100).nextState;
  state = swirlVolumetricFlask(state, 100);
  state = advanceToSerialDilutionScene(state);

  // Clean 2+2 dilution prep: STOCK -> S2, S2 -> S1, U2 -> U1 (fresh tip every transfer)
  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'STOCK').nextState;
  state = dispenseDilutionTarget(state, 'S2').nextState;
  state = ejectDilutionTip(state);

  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'S2').nextState;
  state = dispenseDilutionTarget(state, 'S1').nextState;
  state = ejectDilutionTip(state);

  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'U2').nextState;
  state = dispenseDilutionTarget(state, 'U1').nextState;
  state = ejectDilutionTip(state);

  return advanceToPunchingScene(state);
}

test('Official ATCC strains, media pH, buffers, RS potency/LOD, and incubation ranges match monograph', () => {
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.atccStrain, 'ATCC 12228');
  assert.match(USP81_ASSAY_PROFILES.antibacterial.mediumEn, /Medium No\. 11.*pH 8\.0/);
  assert.match(USP81_ASSAY_PROFILES.antibacterial.diluentEn, /Buffer No\. 3.*pH 8\.0/);
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.incubationRangeLabel, '32–35 °C · 16–18 h');
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.certifiedPotencyUgPerMg, 980);
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.moisturePct, 2.0);
  assert.equal(USP81_ASSAY_PROFILES.antibacterial.targetWeightMg, 40.8);
  assert.ok(
    USP81_ASSAY_PROFILES.antibacterial.trueZoneMm.S1 <
      USP81_ASSAY_PROFILES.antibacterial.trueZoneMm.S2
  );

  assert.equal(USP81_ASSAY_PROFILES.antifungal.atccStrain, 'ATCC 2601');
  assert.match(USP81_ASSAY_PROFILES.antifungal.mediumEn, /Medium No\. 19.*pH 6\.0/);
  assert.match(USP81_ASSAY_PROFILES.antifungal.diluentEn, /DMF.*Buffer No\. 6.*pH 6\.0/);
  assert.equal(USP81_ASSAY_PROFILES.antifungal.incubationRangeLabel, '29–31 °C · 18–24 h');
  assert.equal(USP81_ASSAY_PROFILES.antifungal.certifiedPotencyUgPerMg, 950);
  assert.equal(USP81_ASSAY_PROFILES.antifungal.moisturePct, 1.5);
  assert.equal(USP81_ASSAY_PROFILES.antifungal.targetWeightMg, 42.1);
  assert.ok(
    USP81_ASSAY_PROFILES.antifungal.trueZoneMm.S1 <
      USP81_ASSAY_PROFILES.antifungal.trueZoneMm.S2
  );
});

test('Scene 1: RS potency/LOD-corrected analytical balance tare, 40.8 mg target & 100 mL stock', () => {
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

  // Weigh incrementally to 40.8 mg (within 40.8 ± 0.5 mg for 980 µg/mg RS)
  state = dispensePowderIncrement(state, 40.8).nextState;
  assert.equal(isWeightInSpec(state.weighedMg, 'antibacterial'), true);
  assert.equal(computeBalanceDisplayGrams(state), 0.0408);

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
  // 40.8 mg * 980 ug/mg / 100 mL = 399.84 -> 399.8 ug/mL
  assert.equal(state.stockConcUgPerMl, 399.8);

  state = advanceToSerialDilutionScene(state);
  assert.equal(state.scene, 'serial-dilution');
});

test('Scene 2: 2+2 dilution prep enforces sequential S2->S1 order & carryover contamination penalty', () => {
  let state = selectUsp81AssayMode('antibacterial');
  state = placeBoatOnBalance(state);
  state = tareAnalyticalBalance(state);
  state = dispensePowderIncrement(state, 40.8).nextState;
  state = transferPowderToFlask(state).nextState;
  state = pourDiluentIntoFlask(state, 100).nextState;
  state = swirlVolumetricFlask(state, 100);
  state = advanceToSerialDilutionScene(state);

  // Cannot aspirate S2 before preparing S2 from Stock
  state = attachDilutionTip(state);
  const premature = aspirateDilutionSource(state, 'S2');
  assert.equal(premature.status, 'source-not-ready');

  // Stock -> S2 (20 ug/mL)
  state = aspirateDilutionSource(state, 'STOCK').nextState;
  // Wrong tube S1 rejected
  assert.equal(dispenseDilutionTarget(state, 'S1').status, 'wrong-tube');
  state = dispenseDilutionTarget(state, 'S2').nextState;
  assert.equal(state.preparedStandards.S2, true);

  // Reusing same tip to aspirate S2 triggers immediate carryover contamination SOP penalty!
  const carryover = aspirateDilutionSource(state, 'S2');
  assert.equal(carryover.status, 'carryover-contamination');
  assert.equal(carryover.nextState.dilutionCarryoverCount, 1);

  // Proper ejection + fresh tips finish S1 and U1
  state = ejectDilutionTip(state);
  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'S2').nextState;
  state = dispenseDilutionTarget(state, 'S1').nextState;
  state = ejectDilutionTip(state);

  state = attachDilutionTip(state);
  state = aspirateDilutionSource(state, 'U2').nextState;
  state = dispenseDilutionTarget(state, 'U1').nextState;
  state = ejectDilutionTip(state);

  assert.equal(areAllDilutionsPrepared(state), true);
  assert.equal(state.dilutionCarryoverCount, 0);
  state = advanceToPunchingScene(state);
  assert.equal(state.scene, 'punching');
});

test('Scene 3: Seed agar temp (48–50 °C), cork borer spacing, plug disposal & pipetting cross-contamination', () => {
  let state = completeScenes1And2('antibacterial');
  assert.equal(state.scene, 'punching');
  assert.equal(isSeedAgarTempInSpec(state.agarInocTempC), true);

  // Overheating seed agar above 52 °C logs irreversible overheat penalty
  const overheated = setSeedAgarTempC(state, 54);
  assert.equal(overheated.agarOverheatedPenalty, true);
  assert.equal(isSeedAgarTempInSpec(overheated.agarInocTempC), false);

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

test('Worked Example 1: Ph. Eur. 2.7.2 (2+2) exact math matches LabPad worked example (96.6%)', () => {
  const res = computeParallelLine2Plus2(
    { S1: 16.0, S2: 20.0, U1: 15.8, U2: 19.8 },
    2,
    20
  );
  assert.equal(res.valid, true);
  assert.equal(res.V, -0.4);
  assert.equal(res.W, 8.0);
  assert.equal(res.P, 0.0);
  assert.equal(res.parallelismOk, true);
  assert.equal(res.monotonicSlopeOk, true);
  assert.ok(Math.abs(res.M - -0.01505) < 0.0001);
  assert.equal(res.potencyPct, 96.6);
});

test('Worked Example 2: USP <81> 5-Point standard curve math matches LabPad worked example (97.25%)', () => {
  const res = computeUsp81FivePointCurve([14.0, 15.6, 17.2, 18.8, 20.4], 17.0, 1.25);
  assert.equal(res.valid, true);
  assert.equal(res.L, 14.0);
  assert.equal(res.H, 20.4);
  assert.equal(res.y0, 17.2);
  assert.ok(Math.abs(res.logRatio - -0.01211) < 0.0001);
  assert.equal(res.potencyRatioPct, 97.25);
});

test('Compendial Reference: Ph. Eur. 2.7.2 (3+3) curvature and parallelism helper', () => {
  const res = computeParallelLine3Plus3([14.0, 17.0, 20.0], [14.0, 17.0, 20.0], 2);
  assert.equal(res.valid, true);
  assert.equal(res.curvature, 0);
  assert.equal(res.parallelism, 0);
  assert.equal(res.potencyPct, 100);
});

test('Full 4-Scene Gentamicin (ATCC 12228) 2+2 run passes at 96.6% potency & 100% score', () => {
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
  state = setPlateOrientation(state, 'upright');
  state = startUsp81Incubation(state);
  state = stepUsp81Incubation(state, 18);
  state = advanceToPotencyScene(state);

  // Verify 0.1 mm caliper rounding
  state = logUsp81ZoneMm(state, 'S1', 16.04);
  assert.equal(state.loggedMm.S1, 16.0);
  state = logUsp81ZoneMm(state, 'S2', 20.0);
  state = logUsp81ZoneMm(state, 'U1', 15.8);
  state = logUsp81ZoneMm(state, 'U2', 19.8);

  state = selectUsp81PotencyChoice(state, 96.6);
  state = selectUsp81Verdict(state, 'PASS');
  const evalRes = evaluateUsp81Run(state);
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.weighingOk, true);
  assert.equal(evalRes.dilutionAsepticOk, true);
  assert.equal(evalRes.agarTempOk, true);
  assert.equal(evalRes.plateOrientationOk, true);
  assert.equal(evalRes.parallelLine.potencyPct, 96.6);
  assert.equal(evalRes.accuracyScore, 100);
});

test('Full 4-Scene Nystatin (ATCC 2601) sub-potent run calculates 78.5% OOS FAIL & 100% score', () => {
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

  state = logUsp81ZoneMm(state, 'S1', 15.0);
  state = logUsp81ZoneMm(state, 'S2', 19.0);
  state = logUsp81ZoneMm(state, 'U1', 13.6);
  state = logUsp81ZoneMm(state, 'U2', 17.6);
  state = selectUsp81PotencyChoice(state, 78.5);
  state = selectUsp81Verdict(state, 'FAIL');

  const evalRes = evaluateUsp81Run(state);
  assert.equal(evalRes.passed, true);
  assert.equal(evalRes.expectedPotencyPct, 78.5);
  assert.equal(evalRes.expectedVerdict, 'FAIL');
  assert.equal(evalRes.accuracyScore, 100);
});

test('Inverting a plate with liquid wells triggers SOP hazard and fails evaluation', () => {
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
  state = setPlateOrientation(state, 'inverted');
  state = startUsp81Incubation(state);
  assert.equal(state.invertedPlateHazardCount, 1);
  state = stepUsp81Incubation(state, 18);
  state = advanceToPotencyScene(state);
  state = logUsp81ZoneMm(state, 'S1', 16.0);
  state = logUsp81ZoneMm(state, 'S2', 20.0);
  state = logUsp81ZoneMm(state, 'U1', 15.8);
  state = logUsp81ZoneMm(state, 'U2', 19.8);
  state = selectUsp81PotencyChoice(state, 96.6);
  state = selectUsp81Verdict(state, 'PASS');

  const evalRes = evaluateUsp81Run(state);
  assert.equal(evalRes.plateOrientationOk, false);
  assert.equal(evalRes.passed, false);
  assert.ok(evalRes.accuracyScore < 100);
});

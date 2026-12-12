import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMETICS_SCENARIOS,
  ISO_11930_ALL_STRAINS,
  advanceIncubatorDial,
  aspirateChallengeStrain,
  aspirateCosmeticSampleScene2,
  aspirateNeutralizedBrothScene2,
  attachSterileTipScene1,
  attachTipScene2,
  calculateLogReduction,
  createInitialScene1State,
  createInitialScene2State,
  dispenseIntoJar,
  dispenseIntoNeutralizerScene2,
  dispenseOntoAgarPlateScene2,
  ejectTipScene1,
  evaluateCosmeticsChallengeFinal,
  evaluateIso11930Criteria,
  grabFreshSpatula,
  isNoIncrease,
  shakeNeutralizerTubeScene2,
  spreadAgarPlateScene2,
  stirCreamJar,
  swirlShampooBottle,
  toggleJarLid,
} from './cosmeticsChallengeEngine';

test('ISO 11930 reference list includes all 5 official ATCC strains with exact bacterial vs fungal inocula', () => {
  assert.equal(ISO_11930_ALL_STRAINS.length, 5);
  const codes = ISO_11930_ALL_STRAINS.map((s) => s.atccCode);
  assert.deepEqual(codes, [
    'ATCC 9027',
    'ATCC 6538',
    'ATCC 8739',
    'ATCC 10231',
    'ATCC 16404',
  ]);
  const bacteria = ISO_11930_ALL_STRAINS.filter((s) => s.kingdom === 'bacteria');
  const fungi = ISO_11930_ALL_STRAINS.filter((s) => s.kingdom !== 'bacteria');
  assert.ok(bacteria.every((b) => b.targetInoculumLabel.includes('10⁵')));
  assert.ok(fungi.every((f) => f.targetInoculumLabel.includes('10⁴')));
});

test('Log reduction math Rx = log10(N0) - log10(Nx) and NI (<= +0.5 log10) boundaries are exact', () => {
  assert.equal(calculateLogReduction(4.0e5, 2.5e2), 3.2);
  assert.equal(calculateLogReduction(4.0e5, 3.2e3), 2.1);
  assert.equal(calculateLogReduction(4.0e5, 1.0e2), 3.6);
  assert.equal(calculateLogReduction(4.0e4, 1.6e4), 0.4);
  assert.equal(calculateLogReduction(4.0e5, 2.5e4), 1.2);

  // Exact NI tolerance (+0.5 log10 allowed, > +0.5 fails)
  assert.equal(isNoIncrease(1000, 3162), true); // +0.50 log
  assert.equal(isNoIncrease(1000, 3500), false); // +0.54 log
  assert.equal(isNoIncrease(1000, 400), true); // decrease
});

test('ISO 11930 Table 1 Criterion A, Criterion B (bacteria slow & mold NI), and Fail scenarios classify accurately', () => {
  const critA = evaluateIso11930Criteria(COSMETICS_SCENARIOS['criterion-a'].counts);
  assert.equal(critA.meetsCriterionA, true);
  assert.equal(critA.verdict, 'criterion-a');
  assert.equal(critA.bacteriaR7, 3.2);

  const critBSlow = evaluateIso11930Criteria(
    COSMETICS_SCENARIOS['criterion-b-bacteria-slow'].counts
  );
  assert.equal(critBSlow.meetsCriterionA, false);
  assert.equal(critBSlow.meetsCriterionB, true);
  assert.equal(critBSlow.verdict, 'criterion-b');
  assert.equal(critBSlow.bacteriaR7, 2.1);
  assert.equal(critBSlow.bacteriaR14, 3.6);

  const critBMold = evaluateIso11930Criteria(
    COSMETICS_SCENARIOS['criterion-b-mold-ni'].counts
  );
  assert.equal(critBMold.meetsCriterionA, false);
  assert.equal(critBMold.meetsCriterionB, true);
  assert.equal(critBMold.verdict, 'criterion-b');
  assert.equal(critBMold.moldR28, 0.4);
  assert.equal(critBMold.moldNiT28, true);

  const fail = evaluateIso11930Criteria(
    COSMETICS_SCENARIOS['fail-reformulate'].counts
  );
  assert.equal(fail.meetsCriterionA, false);
  assert.equal(fail.meetsCriterionB, false);
  assert.equal(fail.verdict, 'fail');
  assert.equal(fail.bacteriaR14, 1.2);
});

test('Scene 1 enforces lid opening, sterile tip swaps, spatula swaps, and shampoo foaming guardrails', () => {
  let s1 = createInitialScene1State();

  // Dispensing with closed lid rejected
  s1 = attachSterileTipScene1(s1);
  const aspB = aspirateChallengeStrain(s1, 'bacteria');
  assert.equal(aspB.alert, 'ok');
  s1 = aspB.state;
  assert.equal(dispenseIntoJar(s1, 'bacteria').alert, 'lid-closed');

  // Open bacteria lid & inoculate
  s1 = toggleJarLid(s1, 'bacteria', true);
  const dispB = dispenseIntoJar(s1, 'bacteria');
  assert.equal(dispB.alert, 'ok');
  s1 = dispB.state;

  // Reusing bacteria tip to aspirate yeast triggers cross-contamination SOP alert
  const reuseTip = aspirateChallengeStrain(s1, 'yeast');
  assert.equal(reuseTip.alert, 'cross-contamination');
  s1 = reuseTip.state;
  assert.equal(s1.crossContaminationCount, 1);

  // Eject tip, attach fresh tip, inoculate yeast & mold
  s1 = ejectTipScene1(s1);
  s1 = attachSterileTipScene1(s1);
  s1 = toggleJarLid(s1, 'yeast', true);
  s1 = aspirateChallengeStrain(s1, 'yeast').state;
  s1 = dispenseIntoJar(s1, 'yeast').state;

  s1 = ejectTipScene1(s1);
  s1 = attachSterileTipScene1(s1);
  s1 = toggleJarLid(s1, 'mold', true);
  s1 = aspirateChallengeStrain(s1, 'mold').state;
  s1 = dispenseIntoJar(s1, 'mold').state;

  // Cream spatula stirring + cross-contamination check when switching jars without fresh spatula
  const stirB = stirCreamJar(s1, 'bacteria', 100);
  assert.equal(stirB.alert, 'done');
  s1 = stirB.state;

  const dirtySpatula = stirCreamJar(s1, 'yeast', 50);
  assert.equal(dirtySpatula.alert, 'cross-contamination');
  s1 = dirtySpatula.state;
  assert.equal(s1.crossContaminationCount, 2);

  s1 = grabFreshSpatula(s1);
  s1 = stirCreamJar(s1, 'yeast', 100).state;
  s1 = grabFreshSpatula(s1);
  s1 = stirCreamJar(s1, 'mold', 100).state;
  assert.equal(s1.completed, true);

  // Shampoo gentle swirl vs excessive foam alert
  let shampoo = createInitialScene1State();
  shampoo = toggleJarLid(shampoo, 'bacteria', true);
  shampoo = attachSterileTipScene1(shampoo);
  shampoo = aspirateChallengeStrain(shampoo, 'bacteria').state;
  shampoo = dispenseIntoJar(shampoo, 'bacteria').state;
  const fast1 = swirlShampooBottle(shampoo, 'bacteria', 30, 2.2);
  assert.equal(fast1.alert, 'excessive-foam');
  const fast2 = swirlShampooBottle(fast1.state, 'bacteria', 30, 2.2);
  const fast3 = swirlShampooBottle(fast2.state, 'bacteria', 30, 2.2);
  assert.equal(fast3.state.excessiveFoamCount, 1);
  const gentle = swirlShampooBottle(fast3.state, 'bacteria', 100, 0.5);
  assert.equal(gentle.alert, 'done');
});

test('Scene 2 blocks direct unneutralized plating, requires Eugon LT 100 shaking, spreading, and sequential rotary dial', () => {
  let s2 = createInitialScene2State();
  s2 = attachTipScene2(s2);
  s2 = aspirateCosmeticSampleScene2(s2).state;

  // Attempting to plate raw cosmetic directly on agar without Eugon LT 100 triggers SOP violation
  const directTry = dispenseOntoAgarPlateScene2(s2);
  assert.equal(directTry.alert, 'direct-plating-sop-violation');
  s2 = directTry.state;
  assert.equal(s2.directPlatingViolations, 1);

  // Cannot rotate dial before T0 is plated and logged
  assert.equal(advanceIncubatorDial(s2, 'T7').alert, 'current-not-logged');

  // Complete T0 -> T7 -> T14 -> T28 sequentially
  const timepoints = ['T0', 'T7', 'T14', 'T28'] as const;
  for (let i = 0; i < timepoints.length; i++) {
    if (i > 0) {
      const adv = advanceIncubatorDial(s2, timepoints[i]);
      assert.equal(adv.alert, 'ok');
      s2 = adv.state;
    }
    s2 = attachTipScene2(s2);
    s2 = aspirateCosmeticSampleScene2(s2).state;
    s2 = dispenseIntoNeutralizerScene2(s2).state;
    const sh = shakeNeutralizerTubeScene2(s2, 100);
    assert.equal(sh.alert, 'done');
    s2 = sh.state;
    s2 = aspirateNeutralizedBrothScene2(s2).state;
    s2 = dispenseOntoAgarPlateScene2(s2).state;
    const sp = spreadAgarPlateScene2(s2, 100);
    assert.equal(sp.alert, 'done');
    s2 = sp.state;
  }

  assert.equal(s2.completed, true);
  assert.equal(s2.dialAngleDeg, 270);
});

test('Final debrief scoring awards full 620 XP on clean Criterion B pass and deducts for wrong verdict', () => {
  const cleanS1 = createInitialScene1State();
  const cleanS2 = createInitialScene2State();

  const passRes = evaluateCosmeticsChallengeFinal({
    scenarioId: 'criterion-b-bacteria-slow',
    scene1: cleanS1,
    scene2: cleanS2,
    selectedLogReduction: 2.1,
    selectedVerdict: 'criterion-b',
  });
  assert.equal(passRes.passed, true);
  assert.equal(passRes.score, 100);
  assert.equal(passRes.xpEarned, 620);

  const failRes = evaluateCosmeticsChallengeFinal({
    scenarioId: 'criterion-b-bacteria-slow',
    scene1: cleanS1,
    scene2: cleanS2,
    selectedLogReduction: 3.6,
    selectedVerdict: 'criterion-a',
  });
  assert.equal(failRes.passed, false);
  assert.ok(failRes.score < 70);
});

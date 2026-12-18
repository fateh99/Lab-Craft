import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISINFECTANT_PROTOCOLS,
  advanceCouponDrying,
  advanceNeutralizerShake,
  advanceTsaSpread,
  aspirateScene1Reagent,
  attachSterileTip,
  buildDisinfectantScenario,
  calculateLog10Reduction,
  createInitialDisinfectantScene1State,
  createInitialDisinfectantScene2State,
  dispenseScene1ToVessel,
  dispenseTsaRecoveryPlate,
  ejectPipetteTip,
  evaluateDisinfectantFinal,
  formatPercentKillFromLogR,
  incubateTsaPlate,
  isContactWindowValid,
  isDisinfectantScene1Complete,
  isDisinfectantScene2Complete,
  tickContactTimer,
  transferToNeutralizer,
} from './disinfectantEngine';

test('Protocol pass thresholds follow EN 1276 (>= 5.0 log) and EN 13697 (>= 4.0 log) / USP <1072> (>= 3.0 log)', () => {
  assert.equal(DISINFECTANT_PROTOCOLS['en1276-suspension'].requiredLogReduction, 5.0);
  assert.equal(DISINFECTANT_PROTOCOLS['en13697-surface'].requiredLogReduction, 4.0);
  assert.equal(DISINFECTANT_PROTOCOLS['en13697-surface'].uspEquivLogReduction, 3.0);

  // N0 = 2.5e7 (7.40), Na = 100 (2.00) -> 5.40 log10
  const logR = calculateLog10Reduction(2.5e7, 100);
  assert.equal(logR, 5.4);
  assert.equal(formatPercentKillFromLogR(5.4), '99.999%');
  assert.equal(formatPercentKillFromLogR(4.2), '99.99%');
  assert.equal(formatPercentKillFromLogR(3.1), '99.9%');
});

test('Scene 1 enforces tip switching, BSA organic soil before ATCC, coupon drying on EN 13697, and protects Water Control', () => {
  let s1 = createInitialDisinfectantScene1State('en13697-surface');
  assert.equal(isDisinfectantScene1Complete(s1, 'en13697-surface'), false);

  // Attach tip -> aspirate BSA -> dispense to test & control
  s1 = attachSterileTip(s1);
  let asp = aspirateScene1Reagent(s1, 'bsa');
  assert.equal(asp.mistake, null);
  s1 = asp.next;

  // Trying to aspirate ATCC with same tip without ejecting triggers reused-contaminated-tip
  const reuse = aspirateScene1Reagent(s1, 'atcc');
  assert.equal(reuse.mistake, 'reused-contaminated-tip');
  assert.ok(reuse.next.mistakes.includes('reused-contaminated-tip'));

  // Dispense BSA to both test coupon & water control carrier
  s1 = dispenseScene1ToVessel(s1, 'en13697-surface', 'test').next;
  s1 = aspirateScene1Reagent(s1, 'bsa').next;
  s1 = dispenseScene1ToVessel(s1, 'en13697-surface', 'control').next;

  // Fresh tip for ATCC -> dispense to test & control
  s1 = ejectPipetteTip(s1);
  s1 = attachSterileTip(s1);
  s1 = aspirateScene1Reagent(s1, 'atcc').next;
  s1 = dispenseScene1ToVessel(s1, 'en13697-surface', 'test').next;
  s1 = aspirateScene1Reagent(s1, 'atcc').next;
  s1 = dispenseScene1ToVessel(s1, 'en13697-surface', 'control').next;

  // Fresh tip for disinfectant: applying BEFORE drying coupon fails!
  s1 = ejectPipetteTip(s1);
  s1 = attachSterileTip(s1);
  s1 = aspirateScene1Reagent(s1, 'disinfectant').next;
  const wetFail = dispenseScene1ToVessel(s1, 'en13697-surface', 'test');
  assert.equal(wetFail.mistake, 'applied-disinfectant-before-dry');
  s1 = wetFail.next;

  // Dry coupon under airflow to 100%
  s1 = advanceCouponDrying(s1, 100);
  assert.equal(s1.couponDriedPct, 100);

  // Applying disinfectant to Water Control triggers critical mistake
  const wcFail = dispenseScene1ToVessel(s1, 'en13697-surface', 'control');
  assert.equal(wcFail.mistake, 'disinfectant-in-water-control');
  s1 = wcFail.next;

  // Apply disinfectant to dried Test coupon -> Scene 1 complete!
  const applied = dispenseScene1ToVessel(s1, 'en13697-surface', 'test');
  assert.equal(applied.mistake, null);
  s1 = applied.next;
  assert.equal(isDisinfectantScene1Complete(s1, 'en13697-surface'), true);
});

test('Scene 2 enforces 5:00 contact window, mandatory D/E neutralization before TSA plating, glass-bead shaking, and L-spreader sweep', () => {
  let s2 = createInitialDisinfectantScene2State();
  assert.equal(isContactWindowValid(200), false);
  assert.equal(isContactWindowValid(300), true);

  // Direct plating onto TSA without D/E neutralizer triggers critical mistake
  const directErr = dispenseTsaRecoveryPlate(s2, 'test');
  assert.equal(directErr.mistake, 'direct-plate-without-neutralizer');
  s2 = directErr.next;

  // Pulling too early (< 290s) triggers early neutralization mistake
  const earlyErr = transferToNeutralizer(s2);
  assert.equal(earlyErr.mistake, 'neutralized-too-early');
  s2 = earlyErr.next;

  // Advance timer into 5:00 green window (300s) -> neutralize cleanly
  s2 = tickContactTimer(s2, 300).next;
  assert.equal(isContactWindowValid(s2.contactElapsedSec), true);
  const neutOk = transferToNeutralizer(s2);
  assert.equal(neutOk.mistake, null);
  s2 = neutOk.next;
  assert.equal(s2.transferredToNeutralizer, true);

  // Plating before shaking D/E glass beads triggers insufficient-neutralizer-shake
  const unshakenErr = dispenseTsaRecoveryPlate(s2, 'test');
  assert.equal(unshakenErr.mistake, 'insufficient-neutralizer-shake');
  s2 = unshakenErr.next;

  // Shake D/E to 100%, plate both TSA dishes, incubate before spreading fails, then spread & incubate
  s2 = advanceNeutralizerShake(s2, 100);
  s2 = dispenseTsaRecoveryPlate(s2, 'control').next;
  s2 = dispenseTsaRecoveryPlate(s2, 'test').next;

  const unspreadErr = incubateTsaPlate(s2, 'test');
  assert.equal(unspreadErr.mistake, 'skipped-spreader-sweep');
  s2 = unspreadErr.next;

  s2 = advanceTsaSpread(s2, 'control', 100);
  s2 = advanceTsaSpread(s2, 'test', 100);
  s2 = incubateTsaPlate(s2, 'control').next;
  s2 = incubateTsaPlate(s2, 'test').next;
  s2 = { ...s2, incubationHours: 48 };
  assert.equal(isDisinfectantScene2Complete(s2), true);
});

test('Scene 2 flags >6:00 contact time overexposure', () => {
  let s2 = createInitialDisinfectantScene2State();
  const ticked = tickContactTimer(s2, 370);
  assert.equal(ticked.overexposedTriggered, true);
  assert.ok(ticked.next.mistakes.includes('overexposed-contact-time'));
});

test('Scenario builder & evaluator accurately score PASS, Dirty-Load FAIL, and Neutralizer Toxicity INVALID runs', () => {
  const passScenario = buildDisinfectantScenario(
    'en1276-suspension',
    'clean',
    'ipa70',
    'atcc-15442',
    'effective-pass'
  );
  assert.equal(passScenario.expectedVerdict, 'pass');
  assert.ok(passScenario.calculatedLogR >= 5.0);
  assert.equal(passScenario.neutralizerToxicity.valid, true);

  const failScenario = buildDisinfectantScenario(
    'en13697-surface',
    'dirty',
    'hypochlorite',
    'atcc-6538',
    'dirty-load-fail'
  );
  assert.equal(failScenario.expectedVerdict, 'fail');
  assert.ok(failScenario.calculatedLogR < 3.0);

  const invalidScenario = buildDisinfectantScenario(
    'en1276-suspension',
    'clean',
    'qac',
    'atcc-15442',
    'invalid-neutralizer-toxicity'
  );
  assert.equal(invalidScenario.expectedVerdict, 'invalid');
  assert.equal(invalidScenario.neutralizerToxicity.valid, false);
  assert.ok(invalidScenario.neutralizerToxicity.recoveryPct < 50);

  const correctCalc = invalidScenario.calcOptions.find((o) => o.isCorrect)!;
  const perfectInvalidEval = evaluateDisinfectantFinal({
    scenario: invalidScenario,
    scene1Mistakes: [],
    scene2Mistakes: [],
    selectedCalcOptionId: correctCalc.id,
    selectedVerdict: 'invalid',
  });
  assert.equal(perfectInvalidEval.passed, true);
  assert.equal(perfectInvalidEval.score, 100);

  // Wrongly passing an INVALID run should fail evaluation
  const wrongEval = evaluateDisinfectantFinal({
    scenario: invalidScenario,
    scene1Mistakes: ['reused-contaminated-tip'],
    scene2Mistakes: ['direct-plate-without-neutralizer'],
    selectedCalcOptionId: correctCalc.id,
    selectedVerdict: 'pass',
  });
  assert.equal(wrongEval.passed, false);
  assert.equal(wrongEval.verdictCorrect, false);
  assert.ok(wrongEval.score < 70);
});

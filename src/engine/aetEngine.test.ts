import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AET_DAYS,
  AET_OFFICIAL_STRAINS,
  AET_XP_REWARD,
  advanceAetDayIndex,
  aspirateAetChallenge,
  aspirateAetNeutralizedSample,
  aspirateAetProductForDay,
  attachAetScene1Tip,
  attachAetScene2Tip,
  buildDay14ReductionOptions,
  checkNoIncrease,
  computeLogReduction,
  createInitialAetState,
  dispenseAetIntoBottle,
  dispenseAetIntoNeutralizer,
  ejectAetScene1Tip,
  ejectAetScene2Tip,
  evaluateAetRun,
  getExpectedAetVerdict,
  getRotaryDialAngleDeg,
  isAetScene1Complete,
  isAetScene2Complete,
  plateAetSampleOntoAgar,
  selectAetDay14Reduction,
  selectAetVerdict,
  shakeAetBottle,
  shouldRotaryDialSnapNext,
  spreadAetAgarPlate,
  swirlAetNeutralizerTube,
  uncapAetBottle,
} from './aetEngine';

function completeScene1Clean(state: ReturnType<typeof createInitialAetState>) {
  let s = state;
  for (const org of ['pa', 'ca'] as const) {
    const uncapped = uncapAetBottle(s, org);
    assert.equal(uncapped.changed, true);
    s = uncapped.next;
    s = attachAetScene1Tip(s).next;
    const asp = aspirateAetChallenge(s, org);
    assert.equal(asp.status, 'aspirated');
    s = asp.next;
    const disp = dispenseAetIntoBottle(s, org);
    assert.equal(disp.status, 'dispensed');
    assert.equal(disp.next.bottles[org].uncapped, false); // auto-recapped for safe shaking
    s = disp.next;
    s = ejectAetScene1Tip(s).next;
    for (let i = 0; i < 6; i++) {
      s = shakeAetBottle(s, org, 60).next;
    }
    assert.equal(s.bottles[org].homogenized, true);
  }
  assert.equal(isAetScene1Complete(s), true);
  return { ...s, activeScene: 2 as const };
}

function completeScene2Clean(state: ReturnType<typeof createInitialAetState>) {
  let s = state;
  for (let i = 0; i < AET_DAYS.length; i++) {
    const day = AET_DAYS[i];
    s = attachAetScene2Tip(s).next;
    const asp = aspirateAetProductForDay(s);
    assert.equal(asp.status, 'aspirated');
    s = asp.next;
    const neut = dispenseAetIntoNeutralizer(s);
    assert.equal(neut.status, 'neutralizer_loaded');
    s = neut.next;
    for (let k = 0; k < 6; k++) {
      s = swirlAetNeutralizerTube(s, 60).next;
    }
    assert.equal(s.days[day].deNeutralized, true);
    const aspNeut = aspirateAetNeutralizedSample(s);
    assert.equal(aspNeut.status, 'aspirated');
    s = aspNeut.next;
    const dropped = plateAetSampleOntoAgar(s);
    assert.equal(dropped.status, 'drop_dispensed');
    assert.equal(dropped.next.days[day].dropDispensed, true);
    assert.equal(dropped.next.days[day].plated, false);
    s = dropped.next;
    for (let k = 0; k < 6; k++) {
      s = spreadAetAgarPlate(s, 60).next;
    }
    assert.equal(s.days[day].plated, true);
    assert.equal(s.days[day].spreadPct, 100);
    s = ejectAetScene2Tip(s).next;
    if (i < AET_DAYS.length - 1) {
      const adv = advanceAetDayIndex(s, i + 1);
      assert.equal(adv.status, 'advanced');
      s = adv.next;
    }
  }
  assert.equal(isAetScene2Complete(s), true);
  return { ...s, activeScene: 3 as const };
}

test('AET USP <51> lists all 5 official ATCC challenge strains and enforces NI <= +0.5 log10', () => {
  assert.equal(AET_OFFICIAL_STRAINS.length, 5);
  const codes = AET_OFFICIAL_STRAINS.map((s) => s.atcc);
  assert.deepEqual(codes, [
    'ATCC 6538',
    'ATCC 9027',
    'ATCC 8739',
    'ATCC 10231',
    'ATCC 16404',
  ]);
  assert.equal(checkNoIncrease(5.5, 6.0), true); // +0.5 log OK
  assert.equal(checkNoIncrease(5.5, 6.1), false); // +0.6 log fails NI
  assert.equal(computeLogReduction(5.8, 2.2), 3.6);
});

test('Rotary 28-Day Incubator Dial detent angles and clockwise snap thresholds work deterministically', () => {
  assert.equal(getRotaryDialAngleDeg(0), -135);
  assert.equal(getRotaryDialAngleDeg(1), -45);
  assert.equal(getRotaryDialAngleDeg(2), 45);
  assert.equal(getRotaryDialAngleDeg(3), 135);

  // Day 0 -> Day 7 midpoint is -90°
  assert.equal(shouldRotaryDialSnapNext(-110, 0), false);
  assert.equal(shouldRotaryDialSnapNext(-85, 0), true);
  // Day 7 -> Day 14 midpoint is 0°
  assert.equal(shouldRotaryDialSnapNext(-15, 1), false);
  assert.equal(shouldRotaryDialSnapNext(10, 1), true);
  // Day 14 -> Day 28 midpoint is +90°
  assert.equal(shouldRotaryDialSnapNext(70, 2), false);
  assert.equal(shouldRotaryDialSnapNext(105, 2), true);
  // Already at Day 28 cannot snap further
  assert.equal(shouldRotaryDialSnapNext(140, 3), false);
});

test('Scene 1 & Scene 2 mistake physics catch capped bottles, tip reuse, carryover direct plating, and premature spreading', () => {
  let s = createInitialAetState('cat1', 1, 'pass');
  s = attachAetScene1Tip(s).next;
  s = aspirateAetChallenge(s, 'pa').next;

  // Trying to dispense into capped PA bottle is blocked
  const capped = dispenseAetIntoBottle(s, 'pa');
  assert.equal(capped.status, 'bottle_capped');
  assert.equal(capped.next.bottles.pa.inoculated, false);

  // Wrong bottle mismatch
  const wrong = dispenseAetIntoBottle(s, 'ca');
  assert.equal(wrong.status, 'wrong_bottle');
  assert.equal(wrong.next.wrongBottleMistakes, 1);

  // Uncap PA then dispense succeeds
  s = uncapAetBottle(wrong.next, 'pa').next;
  s = dispenseAetIntoBottle(s, 'pa').next;

  // Reusing used tip without ejecting triggers cross-contamination violation
  const reuse = aspirateAetChallenge(s, 'ca');
  assert.equal(reuse.status, 'reused_tip_violation');
  assert.equal(reuse.next.tipReuseViolations, 1);

  // Scene 2 direct plating before D/E neutralization triggers carryover violation
  let s2 = createInitialAetState('cat1', 2, 'pass');
  assert.equal(spreadAetAgarPlate(s2, 50).status, 'no_drop');
  s2 = attachAetScene2Tip(s2).next;
  s2 = aspirateAetProductForDay(s2).next;
  const direct = plateAetSampleOntoAgar(s2);
  assert.equal(direct.status, 'carryover_violation');
  assert.equal(direct.next.directPlateViolations, 1);
  assert.equal(direct.next.days[0].dropDispensed, false);
  assert.equal(direct.next.days[0].plated, false);
});

test('Full clean PASS flow on Category 1 and Category 3 earns 100% score and 500 XP', () => {
  for (const cat of ['cat1', 'cat3'] as const) {
    let s = createInitialAetState(cat, 1, 'pass');
    s = completeScene1Clean(s);
    s = completeScene2Clean(s);

    const expectedRed = computeLogReduction(s.curves.pa[0], s.curves.pa[14]);
    const options = buildDay14ReductionOptions(s);
    assert.equal(options.length, 4);
    assert.equal(options.includes(expectedRed), true);

    s = selectAetDay14Reduction(s, expectedRed);
    s = selectAetVerdict(s, 'pass');
    const evalRes = evaluateAetRun(s);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.accuracyScore, 100);
    assert.equal(evalRes.xpEarned, AET_XP_REWARD);
  }
});

test('Failing scenarios (Category 1 Day 14 1.6 log fail & +0.8 log yeast regrowth) require FAIL verdict', () => {
  const sBac = createInitialAetState('cat1', 1, 'fail_bacteria_d14');
  assert.equal(computeLogReduction(sBac.curves.pa[0], sBac.curves.pa[14]), 1.6);

  const sYeast = createInitialAetState('cat1', 1, 'fail_yeast_regrowth');
  assert.equal(Number((sYeast.curves.ca[28] - sYeast.curves.ca[0]).toFixed(1)), 0.8);

  for (const scenario of ['fail_bacteria_d14', 'fail_yeast_regrowth'] as const) {
    let s = createInitialAetState('cat1', 1, scenario);
    assert.equal(getExpectedAetVerdict('cat1', s.curves), 'fail');
    s = completeScene1Clean(s);
    s = completeScene2Clean(s);

    const expectedRed = computeLogReduction(s.curves.pa[0], s.curves.pa[14]);
    s = selectAetDay14Reduction(s, expectedRed);
    s = selectAetVerdict(s, 'fail');
    const evalRes = evaluateAetRun(s);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.accuracyScore, 100);
    assert.equal(evalRes.expectedVerdict, 'fail');
  }
});

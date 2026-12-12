import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MPN_3_TUBE_TABLE,
  MPN_XP_REWARD,
  advanceToBglbConfirmation,
  aspirateMpnSource,
  attachMpnTip,
  buildMpnResultChoices,
  coolMpnLoop,
  createInitialMpnState,
  dipLoopInLstTube,
  dispenseMpnIntoTube,
  ejectMpnTip,
  evaluateMpnRun,
  expelDurhamBubble,
  formatMpnResultLabel,
  getPresumptivePositiveTubes,
  getTrueConfirmedCode,
  heatMpnLoop,
  incubateBglbRack,
  incubateLstRack,
  isMpnScene1Complete,
  isMpnScene2Complete,
  isPresumptiveInspectionComplete,
  lookupMpn3Tube,
  selectMpnResultChoice,
  selectMpnVerdict,
  setSelectedMpnCodeDigit,
  togglePresumptiveFlag,
  transferLoopToBglbTube,
} from './mpnEngine';

function completeMpnScene1Clean(state: ReturnType<typeof createInitialMpnState>) {
  let s = state;
  // Expel pre-existing air bubble in s0-r1
  const expelled = expelDurhamBubble(s, 's0-r1');
  assert.equal(expelled.expelled, true);
  s = expelled.next;

  for (const setIdx of [0, 1, 2] as const) {
    s = attachMpnTip(s).next;
    const asp = aspirateMpnSource(s, setIdx);
    assert.equal(asp.status, 'aspirated');
    s = asp.next;
    for (const repIdx of [0, 1, 2] as const) {
      const disp = dispenseMpnIntoTube(s, `s${setIdx}-r${repIdx}`);
      assert.ok(disp.status === 'dispensed' || disp.status === 'set_complete');
      s = disp.next;
    }
    const ej = ejectMpnTip(s);
    assert.equal(ej.ejected, true);
    s = ej.next;
  }

  const inc = incubateLstRack(s);
  assert.equal(inc.status, 'incubated');
  s = inc.next;
  assert.equal(isMpnScene1Complete(s), true);
  return { ...s, activeScene: 2 as const };
}

function completeMpnScene2Clean(state: ReturnType<typeof createInitialMpnState>) {
  let s = state;
  const presTubes = getPresumptivePositiveTubes(s);
  assert.ok(presTubes.length >= 1);

  for (const t of presTubes) {
    const toggled = togglePresumptiveFlag(s, t.id);
    assert.equal(toggled.flagged, true);
    s = toggled.next;
  }
  assert.equal(isPresumptiveInspectionComplete(s), true);

  const adv = advanceToBglbConfirmation(s);
  assert.equal(adv.ready, true);
  s = adv.next;

  for (const t of presTubes) {
    // Flame red-hot, cool, dip in LST, transfer to matching BGLB 2%
    s = heatMpnLoop(s, 100).next;
    assert.equal(s.loopState, 'hot');
    s = coolMpnLoop(s);
    assert.equal(s.loopState, 'cooled');
    const dipped = dipLoopInLstTube(s, t.id);
    assert.equal(dipped.status, 'loaded');
    s = dipped.next;
    const xfer = transferLoopToBglbTube(s, t.id);
    assert.equal(xfer.status, 'transferred');
    s = xfer.next;
  }

  const incBglb = incubateBglbRack(s);
  assert.equal(incBglb.status, 'incubated');
  s = incBglb.next;
  assert.equal(isMpnScene2Complete(s), true);
  return { ...s, activeScene: 3 as const };
}

test('Official 3-Tube FDA BAM / APHA 9221 MPN table matches standard indices and 95% confidence limits', () => {
  assert.ok(MPN_3_TUBE_TABLE.length >= 25);
  assert.equal(lookupMpn3Tube(0, 0, 0).displayValue, '< 3.0');
  assert.equal(lookupMpn3Tube(1, 0, 0).displayValue, '3.6');
  assert.equal(lookupMpn3Tube(2, 1, 0).displayValue, '15');
  assert.equal(lookupMpn3Tube(2, 1, 0).ciLow, '3.7');
  assert.equal(lookupMpn3Tube(2, 1, 0).ciHigh, '42');
  assert.equal(lookupMpn3Tube(3, 1, 0).displayValue, '43');
  assert.equal(lookupMpn3Tube(3, 2, 0).displayValue, '93');
});

test('Scene 1 & Scene 2 SOP mistake physics catch 1x LST dilution error, unexpelled Durham bubble, tip reuse, hot loop, and unsterile loop', () => {
  let s = createInitialMpnState('water', 1, 'water_fail_210');
  s = attachMpnTip(s).next;
  s = aspirateMpnSource(s, 0).next;

  // Dispensing 10 mL water into Set 1 (1x LST) triggers double-strength SOP violation
  const wrongStrength = dispenseMpnIntoTube(s, 's1-r0');
  assert.equal(wrongStrength.status, 'wrong_strength_1x');
  assert.equal(wrongStrength.next.wrongStrengthViolations, 1);

  // Inoculating s0-r1 without expelling pre-existing Durham bubble triggers warning
  const bubbleWarn = dispenseMpnIntoTube(wrongStrength.next, 's0-r1');
  assert.equal(bubbleWarn.status, 'dispensed_with_bubble_warning');
  assert.equal(bubbleWarn.next.unexpelledBubbleViolations, 1);

  // Attempting to aspirate Set 1 with tip still loaded from Set 0 triggers carryover violation
  const reuse = aspirateMpnSource(bubbleWarn.next, 1);
  assert.equal(reuse.status, 'reused_tip_violation');
  assert.equal(reuse.next.tipReuseViolations, 1);

  // Scene 2 loop mistakes: dipping unflamed or red-hot loop
  let s2 = createInitialMpnState('water', 2, 'water_fail_210');
  for (const t of getPresumptivePositiveTubes(s2)) {
    s2 = togglePresumptiveFlag(s2, t.id).next;
  }
  s2 = advanceToBglbConfirmation(s2).next;

  const unflamedDip = dipLoopInLstTube(s2, 's0-r0');
  assert.equal(unflamedDip.status, 'loop_unsterile');
  assert.equal(unflamedDip.next.loopSterilityViolations, 1);

  s2 = heatMpnLoop(unflamedDip.next, 100).next;
  const hotDip = dipLoopInLstTube(s2, 's0-r0');
  assert.equal(hotDip.status, 'loop_too_hot');
  assert.equal(hotDip.next.loopTooHotViolations, 1);
});

test('Full Water (APHA 9221) PASS 0-0-0 and FAIL 2-1-0 / 3-1-0 flows verify BGLB false-positive suppression & earn 100% score', () => {
  const cases = [
    { scenario: 'water_pass_000' as const, expectedCode: '0-0-0', expectedVerdict: 'pass' as const },
    { scenario: 'water_fail_210' as const, expectedCode: '2-1-0', expectedVerdict: 'fail' as const },
    { scenario: 'water_fail_310' as const, expectedCode: '3-1-0', expectedVerdict: 'fail' as const },
  ];

  for (const c of cases) {
    let s = createInitialMpnState('water', 1, c.scenario);
    // Verify realistic false-positive twist exists (LST presumptive count > BGLB confirmed count)
    const suppressed = s.tubes.filter((t) => t.isFalsePositiveSuppressed);
    assert.equal(suppressed.length, 1);

    s = completeMpnScene1Clean(s);
    s = completeMpnScene2Clean(s);

    const conf = getTrueConfirmedCode(s);
    assert.equal(`${conf[0]}-${conf[1]}-${conf[2]}`, c.expectedCode);

    const entry = lookupMpn3Tube(conf[0], conf[1], conf[2]);
    const label = formatMpnResultLabel(entry, 'water');
    const choices = buildMpnResultChoices(s);
    assert.equal(choices.includes(label), true);

    s = setSelectedMpnCodeDigit(s, 0, conf[0]);
    s = setSelectedMpnCodeDigit(s, 1, conf[1]);
    s = setSelectedMpnCodeDigit(s, 2, conf[2]);
    s = selectMpnResultChoice(s, label);
    s = selectMpnVerdict(s, c.expectedVerdict);

    const evalRes = evaluateMpnRun(s);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.accuracyScore, 100);
    assert.equal(evalRes.xpEarned, MPN_XP_REWARD);
    assert.equal(evalRes.expectedVerdict, c.expectedVerdict);
  }
});

test('Full Food & Dairy (ISO 4831 / FDA BAM) PASS 1-0-0 (3.6 MPN/g) and FAIL 3-2-0 (93 MPN/g) earn 100% score', () => {
  const cases = [
    { scenario: 'food_pass_100' as const, expectedCode: '1-0-0', expectedMpn: '3.6 MPN / g', expectedVerdict: 'pass' as const },
    { scenario: 'food_fail_320' as const, expectedCode: '3-2-0', expectedMpn: '93 MPN / g', expectedVerdict: 'fail' as const },
  ];

  for (const c of cases) {
    let s = createInitialMpnState('food', 1, c.scenario);
    s = completeMpnScene1Clean(s);
    s = completeMpnScene2Clean(s);

    const conf = getTrueConfirmedCode(s);
    assert.equal(`${conf[0]}-${conf[1]}-${conf[2]}`, c.expectedCode);

    s = setSelectedMpnCodeDigit(s, 0, conf[0]);
    s = setSelectedMpnCodeDigit(s, 1, conf[1]);
    s = setSelectedMpnCodeDigit(s, 2, conf[2]);
    s = selectMpnResultChoice(s, c.expectedMpn);
    s = selectMpnVerdict(s, c.expectedVerdict);

    const evalRes = evaluateMpnRun(s);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.accuracyScore, 100);
    assert.equal(evalRes.expectedMpnLabel, c.expectedMpn);
  }
});

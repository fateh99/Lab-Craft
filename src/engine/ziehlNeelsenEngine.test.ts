import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZN_SPECIMENS,
  ZN_XP_REWARD,
  adjustZnFineFocus,
  applyZnAcidAlcohol,
  applyZnCarbolFuchsin,
  applyZnImmersionOil,
  applyZnMethyleneBlue,
  applyZnWaterRinse,
  computeZnBlurPx,
  createInitialZnState,
  dipZnLoopInSample,
  evaluateZiehlNeelsenRun,
  generateZnOpticalField,
  isZnScene1Complete,
  isZnScene2Complete,
  mountZnSlideOnStage,
  panZnMicroscopeField,
  parseZnSpecimenOverride,
  registerZnHeatFixPass,
  rubZnSmear,
  selectZnVerdict,
  tickZnFlameDwell,
  tickZnSteaming,
  toggleZnBurner,
} from './ziehlNeelsenEngine';

test('Scene 1: smear preparation requires loop dip and 3 smooth flame passes after burner ignition', () => {
  let state = createInitialZnState('afb_pos_2');
  assert.equal(isZnScene1Complete(state), false);

  // Cannot rub smear before dipping loop
  const rubBeforeDip = rubZnSmear(state, 50);
  assert.equal(rubBeforeDip.event, 'needs-dip');

  // Dip loop and spread smear to 100%
  const dipped = dipZnLoopInSample(state);
  assert.equal(dipped.event, 'dipped');
  state = dipped.state;

  state = rubZnSmear(state, 45).state;
  assert.equal(state.smearDone, false);
  const completedSmear = rubZnSmear(state, 60);
  assert.equal(completedSmear.event, 'completed');
  state = completedSmear.state;
  assert.equal(state.smearDone, true);

  // Cannot heat-fix with burner off
  const passOff = registerZnHeatFixPass(state);
  assert.equal(passOff.event, 'needs-burner');

  // Turn burner on and pass 3 times
  state = toggleZnBurner(state);
  assert.equal(state.burnerOn, true);
  state = registerZnHeatFixPass(state).state;
  state = registerZnHeatFixPass(state).state;
  const pass3 = registerZnHeatFixPass(state);
  assert.equal(pass3.event, 'completed');
  state = pass3.state;
  assert.equal(isZnScene1Complete(state), true);
  assert.equal(state.scorchCount, 0);
});

test('Scene 1: holding slide stationary in Bunsen flame triggers scorch penalty', () => {
  let state = createInitialZnState('afb_pos_3');
  state = dipZnLoopInSample(state).state;
  state = rubZnSmear(state, 100).state;
  state = toggleZnBurner(state);

  const tick1 = tickZnFlameDwell(state, 900, true);
  assert.equal(tick1.scorched, false);
  const tick2 = tickZnFlameDwell(tick1.state, 800, true);
  assert.equal(tick2.scorched, true);
  assert.equal(tick2.state.scorchCount, 1);
});

test('Scene 2: boil-dry physics triggers when flame is held motionless and requires Carbol Fuchsin re-flood', () => {
  let state = createInitialZnState('afb_pos_2');
  state = applyZnCarbolFuchsin(state, 100).state;
  assert.equal(state.stainStage, 'steam_slide');

  // Hold flame stationary until boiling occurs
  let boiled = false;
  for (let i = 0; i < 30; i++) {
    const res = tickZnSteaming(state, 200, true, false);
    state = res.state;
    if (res.event === 'boiled') {
      boiled = true;
      break;
    }
  }
  assert.equal(boiled, true);
  assert.equal(state.boilCount, 1);
  assert.equal(state.stainBoiledDry, true);
  assert.equal(state.stainStage, 'flood_cf');

  // Re-flooding Carbol Fuchsin recovers cleanly
  const reflood = applyZnCarbolFuchsin(state, 100);
  assert.equal(reflood.event, 'ready-to-steam');
  assert.equal(reflood.state.stainBoiledDry, false);
  assert.equal(reflood.state.stainStage, 'steam_slide');
});

test('Full 3-scene flawless workflow scores 100% PASS (+450 XP) for AFB Positive 2+ and AFB Negative', () => {
  const scenarios: Array<{ id: 'afb_pos_2' | 'afb_neg'; result: 'positive' | 'negative'; grade: '2+' | 'negative' }> = [
    { id: 'afb_pos_2', result: 'positive', grade: '2+' },
    { id: 'afb_neg', result: 'negative', grade: 'negative' },
  ];

  for (const sc of scenarios) {
    let state = createInitialZnState(sc.id);

    // Scene 1
    state = dipZnLoopInSample(state).state;
    state = rubZnSmear(state, 100).state;
    state = toggleZnBurner(state);
    state = registerZnHeatFixPass(state).state;
    state = registerZnHeatFixPass(state).state;
    state = registerZnHeatFixPass(state).state;
    assert.equal(isZnScene1Complete(state), true);

    // Scene 2: Carbol Fuchsin -> gentle sweeping steam -> Rinse 1 -> Acid-Alcohol (22s) -> Rinse 2 -> Methylene Blue -> Rinse 3
    state = applyZnCarbolFuchsin(state, 100).state;
    for (let i = 0; i < 40 && state.stainStage === 'steam_slide'; i++) {
      state = tickZnSteaming(state, 250, true, true).state;
    }
    assert.equal(state.stainStage, 'rinse_1');
    assert.equal(state.boilCount, 0);

    state = applyZnWaterRinse(state, 100).state;
    assert.equal(state.stainStage, 'decolorize');

    const dec = applyZnAcidAlcohol(state, 22);
    assert.equal(dec.event, 'optimal-window');
    state = dec.state;

    const r2 = applyZnWaterRinse(state, 100);
    assert.equal(r2.event, 'rinse2-done-optimal');
    state = r2.state;
    assert.equal(state.stainStage, 'counterstain');

    state = applyZnMethyleneBlue(state, 100).state;
    assert.equal(state.stainStage, 'rinse_3');

    state = applyZnWaterRinse(state, 100).state;
    assert.equal(isZnScene2Complete(state), true);

    // Scene 3: Oil -> Mount -> Fine Focus -> Pan 2+ fields -> Verdict
    assert.equal(mountZnSlideOnStage(state).event, 'needs-oil');
    state = applyZnImmersionOil(state).state;
    state = mountZnSlideOnStage(state).state;
    assert.equal(state.slideMounted, true);

    assert.ok(computeZnBlurPx(state.focusValue, state.optimalFocus) > 4);
    state = adjustZnFineFocus(state, state.optimalFocus);
    assert.equal(computeZnBlurPx(state.focusValue, state.optimalFocus), 0);
    assert.equal(state.focusLocked, true);

    state = panZnMicroscopeField(state, 110, -100);
    state = panZnMicroscopeField(state, -110, 100);
    assert.ok(state.visitedFields.length >= 3);

    state = selectZnVerdict(state, sc.result, sc.grade);
    const evalRes = evaluateZiehlNeelsenRun(state);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.accuracyScore, 100);
    assert.equal(evalRes.xpEarned, ZN_XP_REWARD);
  }
});

test('Optical field generator matches WHO/IUATLD bacillary counts per specimen profile', () => {
  const negField = generateZnOpticalField('afb_neg');
  assert.equal(negField.bacilli.length, 0);
  assert.ok(negField.backgroundCells.length >= 80);

  const g1 = generateZnOpticalField('afb_pos_1');
  const g2 = generateZnOpticalField('afb_pos_2');
  const g3 = generateZnOpticalField('afb_pos_3');

  assert.equal(g1.bacilli.length, ZN_SPECIMENS.afb_pos_1.totalBacilliInVirtualField);
  assert.equal(g2.bacilli.length, ZN_SPECIMENS.afb_pos_2.totalBacilliInVirtualField);
  assert.equal(g3.bacilli.length, ZN_SPECIMENS.afb_pos_3.totalBacilliInVirtualField);
  assert.ok(g1.bacilli.length < g2.bacilli.length && g2.bacilli.length < g3.bacilli.length);
  assert.equal(parseZnSpecimenOverride('AFB_POS_1'), 'afb_pos_1');
  assert.equal(parseZnSpecimenOverride('invalid'), null);
});

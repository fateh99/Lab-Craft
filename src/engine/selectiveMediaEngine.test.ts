import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SM_ORGANISMS,
  SM_PLATE_LIST,
  SM_XP_REWARD,
  areAllSmPlatesInoculated,
  coolSmLoopInAir,
  createInitialSmState,
  evaluateSelectiveMediaRun,
  heatSmLoopInFlame,
  incubateSmPlates,
  isSmReadyToSubmit,
  isSmScene2Ready,
  parseSmOrganismOverride,
  pickSmSample,
  placeSmPlateOnLightBox,
  recordSmBlood,
  recordSmMac,
  recordSmMsa,
  selectSmActivePlate,
  selectSmOrganism,
  selectSmSampleSource,
  streakSmPlate,
  toggleSmBacklight,
  toggleSmBurner,
} from './selectiveMediaEngine';

test('Scene 1: hot-loop kill and unsterile streak mistake physics trigger properly', () => {
  let state = createInitialSmState('s_aureus');
  assert.equal(heatSmLoopInFlame(state, 50).event, 'burner-off');

  // Unflamed streak triggers contamination alert
  const badStreak = streakSmPlate(state, 'mac', 40);
  assert.equal(badStreak.event, 'unsterile-streak');
  assert.equal(badStreak.state.contaminationCount, 1);

  // Ignite burner and heat red-hot -> touching sample immediately triggers hot-kill
  state = toggleSmBurner(state);
  const heated = heatSmLoopInFlame(state, 100);
  assert.equal(heated.event, 'red-hot');
  state = heated.state;

  const hotPick = pickSmSample(state);
  assert.equal(hotPick.event, 'hot-kill');
  assert.equal(hotPick.state.hotKillCount, 1);
});

test('Full 3-scene flawless workflow scores 100% PASS (+460 XP) for all 4 ATCC reference organisms', () => {
  const organisms = ['s_aureus', 'e_coli', 's_enterica', 's_epidermidis'] as const;

  for (const orgId of organisms) {
    const profile = SM_ORGANISMS[orgId];
    let state = createInitialSmState(orgId);
    state = selectSmSampleSource(state, orgId === 'e_coli' ? 'master' : 'tsb');
    state = toggleSmBurner(state);

    // Streak all 3 plates with proper flame -> cool -> pick -> zigzag streak cycle
    for (const plateId of SM_PLATE_LIST) {
      state = selectSmActivePlate(state, plateId);
      state = heatSmLoopInFlame(state, 100).state;
      state = coolSmLoopInAir(state, 820).state;
      assert.equal(state.loopState, 'cooled');
      const picked = pickSmSample(state);
      assert.equal(picked.event, 'picked');
      state = picked.state;

      state = streakSmPlate(state, plateId, 55).state;
      const done = streakSmPlate(state, plateId, 55);
      assert.equal(done.event, 'completed');
      state = done.state;
      // Loop becomes unsterile after completing a plate so student re-flames
      assert.equal(state.loopState, 'unsterile');
    }

    assert.equal(areAllSmPlatesInoculated(state), true);
    const inc = incubateSmPlates(state);
    assert.equal(inc.event, 'incubated');
    state = inc.state;

    // Scene 2: Place all 3 plates on Transilluminator Light Box & switch Backlight ON for Blood Agar
    state = placeSmPlateOnLightBox(state, 'mac');
    state = placeSmPlateOnLightBox(state, 'msa');
    state = placeSmPlateOnLightBox(state, 'blood');
    state = toggleSmBacklight(state);
    assert.equal(isSmScene2Ready(state), true);
    assert.equal(state.bloodInspectedWithBacklight, true);

    // Scene 3: Record exact USP <62> / ISO 11133 matrix + Organism ID
    state = recordSmMac(state, profile.expectedMac);
    state = recordSmMsa(state, profile.expectedMsa);
    state = recordSmBlood(state, profile.expectedBlood);
    state = selectSmOrganism(state, orgId);
    assert.equal(isSmReadyToSubmit(state), true);

    const res = evaluateSelectiveMediaRun(state);
    assert.equal(res.passed, true);
    assert.equal(res.accuracyScore, 100);
    assert.equal(res.xpEarned, SM_XP_REWARD);
  }
});

test('Skipping backlight on Blood Agar applies gentle -5 QC deduction while wrong organism fails', () => {
  let state = createInitialSmState('s_aureus');
  state = placeSmPlateOnLightBox(state, 'mac');
  state = placeSmPlateOnLightBox(state, 'msa');
  state = placeSmPlateOnLightBox(state, 'blood');
  // Do NOT turn backlight ON
  state = recordSmMac(state, 'no_growth');
  state = recordSmMsa(state, 'yellow_man_pos');
  state = recordSmBlood(state, 'beta');
  state = selectSmOrganism(state, 's_aureus');
  const resNoLight = evaluateSelectiveMediaRun(state);
  assert.equal(resNoLight.passed, true);
  assert.equal(resNoLight.accuracyScore, 95);

  // Wrong organism ID must fail
  state = selectSmOrganism(state, 'e_coli');
  const resWrong = evaluateSelectiveMediaRun(state);
  assert.equal(resWrong.passed, false);
  assert.equal(resWrong.xpEarned, 0);

  assert.equal(parseSmOrganismOverride('S_AUREUS'), 's_aureus');
  assert.equal(parseSmOrganismOverride('unknown'), null);
});

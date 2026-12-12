import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMVIC_ORGANISM_PROFILES,
  REQUIRED_REAGENT_DROPS,
  WIRE_RED_HOT_TEMP_C,
  advanceToReagentsScene,
  advanceToReadingScene,
  aerateVpTube,
  areAllFiveTubesInoculated,
  areAllReagentsComplete,
  coolToolInAir,
  createInitialImvicTsiState,
  dispenseReagentDrop,
  evaluateImvicTsiRun,
  heatToolInFlame,
  incubateRack,
  inoculateTsiTube,
  isReadyToSubmitImvicTsi,
  pickColonyWithTool,
  pickRandomImvicOrganism,
  recordImvicSign,
  recordTsiGas,
  recordTsiH2s,
  recordTsiSlantButt,
  selectImvicOrganism,
  streakCitrateSlant,
  swirlBrothTube,
  toggleBunsenBurner,
} from './imvicTsiEngine';

test('Official ATCC Enterobacteriaceae profiles match USP <62>, ISO 6579, and ISO 21528', () => {
  const ecoli = IMVIC_ORGANISM_PROFILES.e_coli;
  assert.equal(ecoli.atccStrain, 'ATCC 8739');
  assert.deepEqual(ecoli.imvic, { I: '+', M: '+', Vi: '-', C: '-' });
  assert.deepEqual(ecoli.tsi, { slantButt: 'A/A', gas: '+', h2s: '-' });

  const salm = IMVIC_ORGANISM_PROFILES.salmonella;
  assert.equal(salm.atccStrain, 'ATCC 14028');
  assert.deepEqual(salm.imvic, { I: '-', M: '+', Vi: '-', C: '+' });
  assert.deepEqual(salm.tsi, { slantButt: 'K/A', gas: '+', h2s: '+' });

  const aero = IMVIC_ORGANISM_PROFILES.e_aerogenes;
  assert.equal(aero.atccStrain, 'ATCC 13048');
  assert.deepEqual(aero.imvic, { I: '-', M: '-', Vi: '+', C: '+' });
  assert.deepEqual(aero.tsi, { slantButt: 'A/A', gas: '+', h2s: '-' });

  assert.equal(pickRandomImvicOrganism(() => 0.05), 'e_coli');
  assert.equal(pickRandomImvicOrganism(() => 0.5), 'salmonella');
  assert.equal(pickRandomImvicOrganism(() => 0.95), 'e_aerogenes');
});

test('Scene 1 enforces burner toggle, flaming, cooling, hot-wire kill, aseptic violation, citrate no-stab, and TSI stab-before-streak', () => {
  let s = createInitialImvicTsiState('salmonella');

  // Cannot flame while burner is off
  const offRes = heatToolInFlame(s, 'loop', 100);
  assert.equal(offRes.status, 'burner-off');

  // Picking colony without flaming triggers aseptic violation
  const unsterileRes = pickColonyWithTool(s, 'loop');
  assert.equal(unsterileRes.status, 'unsterile');
  assert.equal(unsterileRes.nextState.asepticViolations, 1);

  // Turn burner on and heat loop to red-hot
  s = toggleBunsenBurner(s);
  const heatRes = heatToolInFlame(s, 'loop', 100);
  assert.equal(heatRes.status, 'sterilized');
  s = heatRes.nextState;
  assert.equal(s.tools.loop.tempC, WIRE_RED_HOT_TEMP_C);

  // Touching colony while red-hot kills bacteria
  const hotRes = pickColonyWithTool(s, 'loop');
  assert.equal(hotRes.status, 'hot-killed');
  assert.equal(hotRes.nextState.hotKillCount, 1);

  // Cool wire in air -> now pick cleanly
  s = coolToolInAir(s, 'loop', 825);
  const pickRes = pickColonyWithTool(s, 'loop');
  assert.equal(pickRes.status, 'picked');
  s = pickRes.nextState;

  // Inoculate Tryptone, MR, VP broths with loop
  s = swirlBrothTube(s, 'tryptone', 'loop', 100).nextState;
  s = pickColonyWithTool(s, 'loop').nextState;
  s = swirlBrothTube(s, 'mr', 'loop', 100).nextState;
  s = pickColonyWithTool(s, 'loop').nextState;
  s = swirlBrothTube(s, 'vp', 'loop', 100).nextState;

  // Flame, cool, and load needle
  s = heatToolInFlame(s, 'needle', 100).nextState;
  s = coolToolInAir(s, 'needle', 825);
  s = pickColonyWithTool(s, 'needle').nextState;

  // Stabbing Simmons Citrate butt logs mistake
  const stabCit = streakCitrateSlant(s, 'needle', 30, true);
  assert.equal(stabCit.status, 'stab-mistake');
  assert.equal(stabCit.nextState.citrateStabMistakes, 1);

  // Fishtail streak on Citrate slant succeeds
  const streakCit = streakCitrateSlant(s, 'needle', 100, false);
  assert.equal(streakCit.status, 'inoculated');
  s = streakCit.nextState;

  // Pick fresh colony for TSI; streaking before stabbing butt is blocked
  s = pickColonyWithTool(s, 'needle').nextState;
  const earlyStreak = inoculateTsiTube(s, 'needle', { kind: 'streak', deltaProgress: 100 });
  assert.equal(earlyStreak.status, 'stab-first');

  // Deep stab >= 85%, then fishtail slant streak
  const stabRes = inoculateTsiTube(s, 'needle', { kind: 'stab', depthPct: 90 });
  assert.equal(stabRes.status, 'stabbed');
  s = stabRes.nextState;
  const finishTsi = inoculateTsiTube(s, 'needle', { kind: 'streak', deltaProgress: 100 });
  assert.equal(finishTsi.status, 'complete');
  s = finishTsi.nextState;

  assert.equal(areAllFiveTubesInoculated(s), true);
  const incRes = incubateRack(s);
  assert.equal(incRes.status, 'incubated');
});

test('Scene 2 enforces Barritt A before Barritt B order, wrong-tube guards, and physical VP aeration', () => {
  let s = createInitialImvicTsiState('e_aerogenes');
  s = {
    ...s,
    tryptoneInoculated: true,
    mrInoculated: true,
    vpInoculated: true,
    citrateInoculated: true,
    tsiStabbed: true,
    tsiStreaked: true,
    incubationComplete: true,
    scene: 'reagents',
  };

  // Wrong tube check: Kovac's over MR
  const wrongTube = dispenseReagentDrop(s, 'kovacs', 'mr');
  assert.equal(wrongTube.status, 'wrong-tube');
  assert.equal(wrongTube.nextState.wrongTubeViolations, 1);

  // Order error: Barritt's B before Barritt's A
  const orderErr = dispenseReagentDrop(s, 'barritts_b', 'vp');
  assert.equal(orderErr.status, 'order-error');
  assert.equal(orderErr.nextState.reagentOrderViolations, 1);

  // Aerating VP before adding reagents is blocked
  assert.equal(aerateVpTube(s, 50).status, 'need-reagents');

  // Add 5 drops of each in proper order
  for (let i = 0; i < REQUIRED_REAGENT_DROPS; i++) {
    s = dispenseReagentDrop(s, 'kovacs', 'tryptone').nextState;
    s = dispenseReagentDrop(s, 'methyl_red', 'mr').nextState;
    s = dispenseReagentDrop(s, 'barritts_a', 'vp').nextState;
  }
  for (let i = 0; i < REQUIRED_REAGENT_DROPS; i++) {
    s = dispenseReagentDrop(s, 'barritts_b', 'vp').nextState;
  }
  assert.equal(areAllReagentsComplete(s), false); // Needs physical shake/aeration

  const aerateRes = aerateVpTube(s, 100);
  assert.equal(aerateRes.status, 'aerated');
  s = aerateRes.nextState;
  assert.equal(areAllReagentsComplete(s), true);
});

test('Full clean 3-scene run for all 3 organisms yields 100% PASS and +440 XP', () => {
  const organisms = ['e_coli', 'salmonella', 'e_aerogenes'] as const;
  for (const orgId of organisms) {
    const profile = IMVIC_ORGANISM_PROFILES[orgId];
    let s = createInitialImvicTsiState(orgId);
    s = toggleBunsenBurner(s);

    // Loop: flame -> cool -> pick -> 3 broths
    s = heatToolInFlame(s, 'loop', 100).nextState;
    s = coolToolInAir(s, 'loop', 825);
    for (const broth of ['tryptone', 'mr', 'vp'] as const) {
      s = pickColonyWithTool(s, 'loop').nextState;
      s = swirlBrothTube(s, broth, 'loop', 100).nextState;
    }

    // Needle: flame -> cool -> Citrate fishtail -> TSI stab & streak
    s = heatToolInFlame(s, 'needle', 100).nextState;
    s = coolToolInAir(s, 'needle', 825);
    s = pickColonyWithTool(s, 'needle').nextState;
    s = streakCitrateSlant(s, 'needle', 100, false).nextState;
    s = pickColonyWithTool(s, 'needle').nextState;
    s = inoculateTsiTube(s, 'needle', { kind: 'stab', depthPct: 92 }).nextState;
    s = inoculateTsiTube(s, 'needle', { kind: 'streak', deltaProgress: 100 }).nextState;

    // Incubate -> Scene 2
    s = incubateRack(s).nextState;
    s = advanceToReagentsScene(s);
    assert.equal(s.scene, 'reagents');

    // Add all reagents in order + aerate VP -> Scene 3
    for (let i = 0; i < REQUIRED_REAGENT_DROPS; i++) {
      s = dispenseReagentDrop(s, 'kovacs', 'tryptone').nextState;
      s = dispenseReagentDrop(s, 'methyl_red', 'mr').nextState;
      s = dispenseReagentDrop(s, 'barritts_a', 'vp').nextState;
    }
    for (let i = 0; i < REQUIRED_REAGENT_DROPS; i++) {
      s = dispenseReagentDrop(s, 'barritts_b', 'vp').nextState;
    }
    s = aerateVpTube(s, 100).nextState;
    s = advanceToReadingScene(s);
    assert.equal(s.scene, 'reading');

    // Record exact IMViC + TSI + Organism
    s = recordImvicSign(s, 'I', profile.imvic.I);
    s = recordImvicSign(s, 'M', profile.imvic.M);
    s = recordImvicSign(s, 'Vi', profile.imvic.Vi);
    s = recordImvicSign(s, 'C', profile.imvic.C);
    s = recordTsiSlantButt(s, profile.tsi.slantButt);
    s = recordTsiGas(s, profile.tsi.gas);
    s = recordTsiH2s(s, profile.tsi.h2s);
    s = selectImvicOrganism(s, orgId);

    assert.equal(isReadyToSubmitImvicTsi(s), true);
    const evalRes = evaluateImvicTsiRun(s);
    assert.equal(evalRes.score, 100);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.xpEarned, 440);
    assert.equal(evalRes.totalMistakes, 0);
  }
});

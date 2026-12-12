import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SALMONELLA_PROFILES,
  advanceToSelectiveScene,
  advanceToXldScene,
  aspirateFromBpw,
  attachSelectiveTip,
  completeSelectiveIncubation,
  coolFlamedLoop,
  createInitialSalmonellaState,
  dipLoopInEnrichedBroth,
  dispenseIntoSelectiveTube,
  dispenseSampleScoop,
  ejectSelectiveTip,
  evaluateSalmonellaRun,
  flameLoopInBurner,
  generateXldColonies,
  homogenizeBpwBag,
  incubateBpwPreEnrichment,
  incubateXldPlate,
  placeBpwBagOnBalance,
  placeSelectiveTubeInIncubator,
  recordXldStreak,
  runBiochemicalConfirmation,
  selectSalmonellaVerdict,
  selectXldMorphology,
  setPipetteVolumeDial,
  startSalmonellaRun,
  swirlMkttnTube,
  tareAnalyticalBalance,
  toggleBunsenBurner,
} from './salmonellaIsoEngine';

test('Scene 1 enforces BPW bag placement, TARE before weighing 25.0 g, homogenization, and 37 °C pre-enrichment', () => {
  let state = startSalmonellaRun('milk-powder', 'salmonella-positive');
  assert.equal(state.scene, 1);

  // Cannot tare before placing BPW bag
  const badTare = tareAnalyticalBalance(state);
  assert.equal(badTare.changed, false);
  assert.equal(badTare.reason, 'no_bag');

  // Place 225 mL BPW bag on balance
  state = placeBpwBagOnBalance(state).next;
  assert.equal(state.bagOnBalance, true);

  // Weighing before TARE records a violation and blocks dispensing
  const noTareWeigh = dispenseSampleScoop(state, 5.0);
  assert.equal(noTareWeigh.changed, false);
  assert.equal(noTareWeigh.reason, 'not_tared');
  assert.ok(noTareWeigh.next.violations.some((v) => v.code === 'WEIGH_WITHOUT_TARE'));

  // Fresh run without violation
  state = startSalmonellaRun('milk-powder', 'salmonella-positive');
  state = placeBpwBagOnBalance(state).next;
  state = tareAnalyticalBalance(state).next;
  assert.equal(state.balanceTared, true);

  // Dispense 5 scoops of 5.0 g = 25.0 g (1:10 ISO 6579-1 ratio)
  for (let i = 0; i < 5; i++) {
    state = dispenseSampleScoop(state, 5.0).next;
  }
  assert.equal(state.sampleWeightGrams, 25.0);
  assert.equal(state.weightConfirmed, true);

  // Homogenize to 100%
  state = homogenizeBpwBag(state, 60).next;
  assert.equal(state.homogenized, false);
  const homRes = homogenizeBpwBag(state, 50);
  assert.equal(homRes.completedNow, true);
  state = homRes.next;

  // Incubate at 37 °C (18 h) and advance to Scene 2
  state = incubateBpwPreEnrichment(state).next;
  assert.equal(state.bpwIncubated, true);
  state = advanceToSelectiveScene(state);
  assert.equal(state.scene, 2);
});

test('Scene 2 enforces ISO 6579-1 RVS 0.1 mL rule, MKTTn 1.0 mL + CaCO3 swirl, and split 41.5 °C / 37 °C temperatures', () => {
  let state = createInitialSalmonellaState('raw-poultry', 2, 'salmonella-positive');

  // Mistake physics #1: trying 1.0 mL into RVS triggers RVS_VOLUME_OVERLOAD
  state = setPipetteVolumeDial(state, 1.0);
  state = attachSelectiveTip(state).next;
  state = aspirateFromBpw(state).next;
  const badRvs = dispenseIntoSelectiveTube(state, 'rvs');
  assert.equal(badRvs.changed, false);
  assert.equal(badRvs.reason, 'rvs_excess_volume');
  assert.ok(badRvs.next.violations.some((v) => v.code === 'RVS_VOLUME_OVERLOAD'));

  // Clean Scene 2 path
  state = createInitialSalmonellaState('raw-poultry', 2, 'salmonella-positive');
  state = setPipetteVolumeDial(state, 0.1);
  state = attachSelectiveTip(state).next;
  state = aspirateFromBpw(state).next;
  state = dispenseIntoSelectiveTube(state, 'rvs').next;
  assert.equal(state.rvsInoculated, true);

  // Reusing same tip is blocked
  const reusedTip = aspirateFromBpw(state);
  assert.equal(reusedTip.changed, false);
  assert.equal(reusedTip.reason, 'tip_used');

  // Eject tip, set dial to 1.0 mL, fresh tip, inoculate MKTTn
  state = ejectSelectiveTip(state).next;
  state = setPipetteVolumeDial(state, 1.0);
  state = attachSelectiveTip(state).next;
  state = aspirateFromBpw(state).next;
  state = dispenseIntoSelectiveTube(state, 'mkttn').next;
  state = ejectSelectiveTip(state).next;
  assert.equal(state.mkttnInoculated, true);

  // Must swirl MKTTn before incubating
  const unswirled = placeSelectiveTubeInIncubator(state, 'mkttn', 37);
  assert.equal(unswirled.changed, false);
  assert.equal(unswirled.reason, 'mkttn_not_swirled');

  state = swirlMkttnTube(state, 100).next;
  assert.equal(state.mkttnSwirled, true);

  // Mistake physics #2: Wrong temperatures trigger immediate alerts & penalties
  const rvsWrongTemp = placeSelectiveTubeInIncubator(state, 'rvs', 37);
  assert.equal(rvsWrongTemp.changed, false);
  assert.equal(rvsWrongTemp.reason, 'wrong_temp');
  assert.ok(rvsWrongTemp.next.violations.some((v) => v.code === 'RVS_WRONG_TEMP'));

  const mkttnWrongTemp = placeSelectiveTubeInIncubator(state, 'mkttn', 41.5);
  assert.equal(mkttnWrongTemp.changed, false);
  assert.equal(mkttnWrongTemp.reason, 'wrong_temp');
  assert.ok(mkttnWrongTemp.next.violations.some((v) => v.code === 'MKTTN_WRONG_TEMP'));

  // Correct split temperatures: RVS -> 41.5 °C, MKTTn -> 37 °C
  const rvsOk = placeSelectiveTubeInIncubator(state, 'rvs', 41.5);
  assert.equal(rvsOk.changed, true);
  assert.equal(rvsOk.bothLoaded, false);
  const mkttnOk = placeSelectiveTubeInIncubator(rvsOk.next, 'mkttn', 37);
  assert.equal(mkttnOk.changed, true);
  assert.equal(mkttnOk.bothLoaded, true);

  state = completeSelectiveIncubation(mkttnOk.next).next;
  assert.equal(state.selectiveIncubated, true);
  state = advanceToXldScene(state);
  assert.equal(state.scene, 3);
});

test('Scene 3 distinguishes true Salmonella (FAIL / RECALL) vs Proteus mimic (PASS via Urea+) vs E. coli (PASS)', () => {
  // 1. True Salmonella enterica ATCC 14028
  let sPos = createInitialSalmonellaState('egg-product', 3, 'salmonella-positive');
  sPos = toggleBunsenBurner(sPos);
  sPos = flameLoopInBurner(sPos).next;
  // Dipping red-hot loop fails
  assert.equal(dipLoopInEnrichedBroth(sPos, 'rvs').reason, 'too_hot');
  sPos = coolFlamedLoop(sPos).next;
  sPos = dipLoopInEnrichedBroth(sPos, 'rvs').next;
  sPos = recordXldStreak(sPos, 100).next;
  sPos = incubateXldPlate(sPos).next;
  sPos = runBiochemicalConfirmation(sPos).next;
  sPos = selectXldMorphology(sPos, 'red-black');
  sPos = selectSalmonellaVerdict(sPos, 'detected-fail');

  const evPos = evaluateSalmonellaRun(sPos);
  assert.equal(evPos.passed, true);
  assert.equal(evPos.score, 100);
  assert.equal(SALMONELLA_PROFILES['salmonella-positive'].confirmation.urea.positive, false);
  assert.equal(SALMONELLA_PROFILES['salmonella-positive'].confirmation.ldc.positive, true);
  assert.equal(generateXldColonies('salmonella-positive').length, 19);

  // 2. False-Positive Mimic (Proteus mirabilis): Urea + & LDC - rules OUT Salmonella -> PASS
  let sProt = createInitialSalmonellaState('raw-poultry', 3, 'proteus-mimic');
  sProt = toggleBunsenBurner(sProt);
  sProt = flameLoopInBurner(sProt).next;
  sProt = coolFlamedLoop(sProt).next;
  sProt = dipLoopInEnrichedBroth(sProt, 'mkttn').next;
  sProt = recordXldStreak(sProt, 100).next;
  sProt = incubateXldPlate(sProt).next;

  // Skipping confirmation on Proteus penalizes
  const evSkip = evaluateSalmonellaRun(
    selectSalmonellaVerdict(selectXldMorphology(sProt, 'red-black'), 'absent-pass')
  );
  assert.equal(evSkip.confirmationChecked, false);
  assert.equal(evSkip.passed, false);

  // Running confirmation + issuing Absent (PASS) succeeds at 100%
  sProt = runBiochemicalConfirmation(sProt).next;
  sProt = selectXldMorphology(sProt, 'red-black');
  sProt = selectSalmonellaVerdict(sProt, 'absent-pass');
  const evProt = evaluateSalmonellaRun(sProt);
  assert.equal(evProt.passed, true);
  assert.equal(evProt.score, 100);
  assert.equal(SALMONELLA_PROFILES['proteus-mimic'].confirmation.urea.positive, true);
  assert.equal(SALMONELLA_PROFILES['proteus-mimic'].confirmation.ldc.positive, false);

  // 3. Coliform / E. coli ATCC 8739: yellow colonies -> Absent (PASS) even without confirmation
  let sCol = createInitialSalmonellaState('milk-powder', 3, 'coliform-ecoli');
  sCol = toggleBunsenBurner(sCol);
  sCol = flameLoopInBurner(sCol).next;
  sCol = coolFlamedLoop(sCol).next;
  sCol = dipLoopInEnrichedBroth(sCol, 'rvs').next;
  sCol = recordXldStreak(sCol, 100).next;
  sCol = incubateXldPlate(sCol).next;
  sCol = selectXldMorphology(sCol, 'yellow-colonies');
  sCol = selectSalmonellaVerdict(sCol, 'absent-pass');
  const evCol = evaluateSalmonellaRun(sCol);
  assert.equal(evCol.passed, true);
  assert.equal(evCol.score, 100);
});

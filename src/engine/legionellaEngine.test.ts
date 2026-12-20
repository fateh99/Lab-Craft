import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustWaterBathTemp,
  advanceEluateShake,
  advancePlateSpread,
  advanceVacuumFiltration,
  advanceWaterPour,
  aspirateScene2Source,
  buildLegionellaScenario,
  calculateLegionellaCfuPerLiter,
  createInitialLegionellaScene1State,
  createInitialLegionellaScene2State,
  createInitialLegionellaScene3State,
  dispenseScene2Target,
  ejectScene2Tip,
  evaluateLegionellaFinal,
  incubateCharcoalPlate,
  isLegionellaScene1Complete,
  isLegionellaScene2Complete,
  lockFiltrationFunnel,
  mountMembraneFilter,
  mountScene2Tip,
  placeHeatTubeInBath,
  removeFiltrationFunnel,
  transferMembraneToEluate,
} from './legionellaEngine';

test('ISO 11731 CFU/L equation computes exact values for 1000 mL Matrix B and 100 mL Matrix C', () => {
  // Hospital Hot Water: 45 colonies, 5/5 confirmed, 0.1 mL plated, 10 mL eluate, 1000 mL filtered => 4,500 CFU/L
  assert.equal(
    calculateLegionellaCfuPerLiter({
      suspectColonies: 45,
      confirmedCount: 5,
      testedCount: 5,
      platedVolumeMl: 0.1,
      eluateVolumeMl: 10,
      filteredVolumeMl: 1000,
    }),
    4500
  );

  // Cooling Tower: 25 colonies, 5/5 confirmed, 0.1 mL plated, 10 mL eluate, 100 mL filtered => 25,000 CFU/L
  assert.equal(
    calculateLegionellaCfuPerLiter({
      suspectColonies: 25,
      confirmedCount: 5,
      testedCount: 5,
      platedVolumeMl: 0.1,
      eluateVolumeMl: 10,
      filteredVolumeMl: 100,
    }),
    25000
  );

  // Alert Hospital: 5 colonies, 3/5 confirmed => 300 CFU/L
  assert.equal(
    calculateLegionellaCfuPerLiter({
      suspectColonies: 5,
      confirmedCount: 3,
      testedCount: 5,
      platedVolumeMl: 0.1,
      eluateVolumeMl: 10,
      filteredVolumeMl: 1000,
    }),
    300
  );

  // False-positive contaminant: 14 colonies, 0/5 confirmed => 0 CFU/L
  assert.equal(
    calculateLegionellaCfuPerLiter({
      suspectColonies: 14,
      confirmedCount: 0,
      testedCount: 5,
      platedVolumeMl: 0.1,
      eluateVolumeMl: 10,
      filteredVolumeMl: 1000,
    }),
    0
  );
});

test('Scene 1 membrane filtration & 10 mL elution validates funnel seal & vacuum order before completion', () => {
  let s1 = createInitialLegionellaScene1State('hospital-hot-water');

  // Pouring before seating membrane/funnel triggers unsealed-filtration-funnel
  const badPour = advanceWaterPour(s1, 30);
  assert.equal(badPour.error, 'unsealed-filtration-funnel');
  s1 = badPour.state;

  s1 = mountMembraneFilter(s1);
  const locked = lockFiltrationFunnel(s1);
  assert.equal(locked.error, undefined);
  s1 = locked.state;

  // Vacuum before pouring sample triggers error
  const badVac = advanceVacuumFiltration(s1, 40);
  assert.equal(badVac.error, 'vacuum-before-sample');
  s1 = badVac.state;

  s1 = advanceWaterPour(s1, 100).state;
  s1 = advanceVacuumFiltration(s1, 50).state;

  // Unlocking funnel while vacuum filtration < 100% triggers error
  const badUnlock = removeFiltrationFunnel(s1);
  assert.equal(badUnlock.error, 'unlocked-funnel-under-vacuum');

  s1 = advanceVacuumFiltration(s1, 100).state;
  s1 = removeFiltrationFunnel(s1).state;
  s1 = transferMembraneToEluate(s1).state;
  s1 = advanceEluateShake(s1, 100);

  assert.equal(isLegionellaScene1Complete(s1), true);
});

test('Scene 2 pretreatment enforces sterile tips, water bath temp <= 55 C, acid shock timing, and L-spreader completion', () => {
  let s2 = createInitialLegionellaScene2State();

  // Aspirate without tip
  const noTip = aspirateScene2Source(s2, 'eluate');
  assert.equal(noTip.error, 'no-sterile-tip');

  // Mount tip & aliquot eluate to all 3 tubes
  s2 = mountScene2Tip(s2);
  s2 = aspirateScene2Source(s2, 'eluate').state;
  s2 = dispenseScene2Target(s2, 'untreated-tube').state;
  s2 = aspirateScene2Source(s2, 'eluate').state;
  s2 = dispenseScene2Target(s2, 'heat-tube').state;
  s2 = aspirateScene2Source(s2, 'eluate').state;
  s2 = dispenseScene2Target(s2, 'acid-tube').state;

  // Reusing same tip for acid-buffer triggers reused-contaminated-tip
  const reuseErr = aspirateScene2Source(s2, 'acid-buffer');
  assert.equal(reuseErr.error, 'reused-contaminated-tip');

  // Eject & mount fresh tip for acid buffer
  s2 = ejectScene2Tip(s2);
  s2 = mountScene2Tip(s2);
  s2 = aspirateScene2Source(s2, 'acid-buffer').state;
  s2 = dispenseScene2Target(s2, 'acid-tube').state;
  assert.equal(s2.acidBufferAdded, true);

  // Overheating water bath > 55 C triggers overheated-water-bath mistake
  s2 = placeHeatTubeInBath(s2).state;
  const hotErr = adjustWaterBathTemp(s2, 8);
  assert.equal(hotErr.error, 'overheated-water-bath');
  s2 = { ...hotErr.state, heatDone: true };

  // Acid window too short (< 3.5 min) rejects GVPC-Acid plating
  s2 = ejectScene2Tip(s2);
  s2 = mountScene2Tip(s2);
  s2 = aspirateScene2Source(s2, 'acid-tube').state;
  const earlyAcid = dispenseScene2Target({ ...s2, acidElapsedMin: 2.0 }, 'gvpc-acid');
  assert.equal(earlyAcid.error, 'acid-too-short');

  // Acid at 5.0 min succeeds cleanly
  const okAcid = dispenseScene2Target({ ...s2, acidElapsedMin: 5.0 }, 'gvpc-acid');
  assert.equal(okAcid.error, undefined);
  s2 = okAcid.state;

  // Complete remaining plates & spread
  s2 = ejectScene2Tip(s2);
  s2 = mountScene2Tip(s2);
  s2 = aspirateScene2Source(s2, 'untreated-tube').state;
  s2 = dispenseScene2Target(s2, 'bcye').state;

  s2 = ejectScene2Tip(s2);
  s2 = mountScene2Tip(s2);
  s2 = aspirateScene2Source(s2, 'heat-tube').state;
  s2 = dispenseScene2Target(s2, 'gvpc-heat').state;

  // Incubating unspread plate fails
  const unspreadErr = incubateCharcoalPlate(s2, 'bcye');
  assert.equal(unspreadErr.error, 'incubated-unspread-plate');

  s2 = advancePlateSpread(s2, 'bcye', 100);
  s2 = advancePlateSpread(s2, 'gvpc-heat', 100);
  s2 = advancePlateSpread(s2, 'gvpc-acid', 100);

  s2 = incubateCharcoalPlate(s2, 'bcye').state;
  s2 = incubateCharcoalPlate(s2, 'gvpc-heat').state;
  s2 = incubateCharcoalPlate(s2, 'gvpc-acid').state;
  s2 = { ...s2, incubationDays: 8, incubationComplete: true };

  assert.equal(isLegionellaScene2Complete(s2), true);
});

test('Final evaluator awards 100% pass for clean execution + split confirmation + correct verdict', () => {
  const scenario = buildLegionellaScenario('cooling-tower', 'false-positive-contaminant');
  const s3 = {
    ...createInitialLegionellaScene3State(),
    streakedPlusCysPct: 100,
    streakedMinusCysPct: 100,
    splitIncubationPct: 100,
    splitIncubated: true,
    selectedCysteineVerdict: 'cysteine-independent' as const,
    selectedCfuOptionId: 'opt-correct',
    selectedActionVerdict: 'negative-not-legionella' as const,
  };

  const res = evaluateLegionellaFinal({
    scenario,
    scene1Mistakes: [],
    scene2Mistakes: [],
    scene3: s3,
  });

  assert.equal(res.score, 100);
  assert.equal(res.passed, true);
  assert.equal(res.deductions.length, 0);
});

test('Scene 1 pour & vacuum progress cleanly from 0% to 100% using normalized advanceHoldPour and snap >= 99.5%', () => {
  let s1 = createInitialLegionellaScene1State('hospital-hot-water');
  s1 = mountMembraneFilter(s1);
  s1 = lockFiltrationFunnel(s1).state;

  // Simulate RAF frames at 80ms step over 1.2s pour
  for (let i = 0; i < 20 && s1.waterPouredPct < 100; i += 1) {
    const nextNorm = Math.min(1, s1.waterPouredPct / 100 + 80 / 1100);
    const nextPct = nextNorm >= 0.995 ? 100 : nextNorm * 100;
    const res = advanceWaterPour(s1, nextPct);
    assert.equal(res.error, undefined);
    s1 = res.state;
  }
  assert.equal(s1.waterPouredPct, 100);

  // Near-complete snap (99.6% -> 100%)
  let s1Snap = mountMembraneFilter(createInitialLegionellaScene1State('cooling-tower'));
  s1Snap = lockFiltrationFunnel(s1Snap).state;
  assert.equal(advanceWaterPour(s1Snap, 99.6).state.waterPouredPct, 100);

  // Vacuum now progresses smoothly to 100% without triggering vacuum-before-sample
  for (let i = 0; i < 25 && s1.vacuumFilteredPct < 100; i += 1) {
    const nextNorm = Math.min(1, s1.vacuumFilteredPct / 100 + 80 / 1300);
    const nextPct = nextNorm >= 0.995 ? 100 : nextNorm * 100;
    const res = advanceVacuumFiltration(s1, nextPct);
    assert.equal(res.error, undefined);
    s1 = res.state;
  }
  assert.equal(s1.vacuumFilteredPct, 100);
});


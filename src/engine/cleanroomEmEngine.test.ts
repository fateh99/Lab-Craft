import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLEANROOM_ZONES,
  FINGER_ORDER,
  ISO_ANNEX1_REFERENCE_TABLE,
  advanceActiveAirSampling,
  advanceDualIncubation,
  advanceSettleExposure,
  buildEmScenario,
  calculateCrrPercent,
  createInitialEmScene1State,
  createInitialEmScene2State,
  evaluateCleanroomEmFinal,
  evaluateEmCompliance,
  loadPlateIntoIncubator,
  openSettlePlateLid,
  placeRodacOnSurface,
  placeSettlePlate,
  pressRodacStraight,
  printGloveFinger,
  recapActiveAirPlate,
  recapGlovePlate,
  recapRodacPlate,
  recapSettlePlate,
  recordFirstAirViolation,
  removeActiveAirPlate,
  scrubIpaWipe,
  seatActiveAirPlate,
  toggleSamplerHead,
  uncapActiveAirPlate,
  uncapGlovePlate,
  uncapRodacPlate,
} from './cleanroomEmEngine';

test('Cleanroom zones and ISO/Annex 1 reference table match USP <1116> & EU GMP Annex 1 specifications', () => {
  assert.equal(CLEANROOM_ZONES['grade-a'].usp1116CrrLimitPct, 1.0);
  assert.equal(CLEANROOM_ZONES['grade-a'].annex1ActionLimits.activeAir, 0);
  assert.equal(CLEANROOM_ZONES['grade-a'].annex1ActionLimits.glove, 0);
  assert.equal(CLEANROOM_ZONES['grade-b'].usp1116CrrLimitPct, 5.0);
  assert.equal(CLEANROOM_ZONES['grade-b'].annex1ActionLimits.activeAir, 10);
  assert.equal(CLEANROOM_ZONES['grade-b'].annex1ActionLimits.settle, 5);
  assert.equal(CLEANROOM_ZONES['grade-b'].annex1ActionLimits.rodac, 5);
  assert.equal(CLEANROOM_ZONES['grade-b'].annex1ActionLimits.glove, 5);
  assert.equal(ISO_ANNEX1_REFERENCE_TABLE.length, 4);
});

test('USP <1116> CRR% formula and Annex 1 Action/Alert compliance classification are exact', () => {
  assert.equal(calculateCrrPercent(0, 120), 0);
  assert.equal(calculateCrrPercent(3, 120), 2.5);
  assert.equal(calculateCrrPercent(9, 120), 7.5);
  assert.equal(calculateCrrPercent(0, 0), 0);

  // Grade A: any single CFU breaches Action Limit
  const gradeAGlove = evaluateEmCompliance(
    'grade-a',
    { activeAir: 0, settle: 0, rodac: 0, glove: 1 },
    0.83
  );
  assert.deepEqual(gradeAGlove.breachedPoints, ['glove']);
  assert.equal(gradeAGlove.expectedVerdict, 'action-fail');

  // Grade B: Alert level between 5 and 10 CFU/m³ with CRR < 5%
  const gradeBAlert = evaluateEmCompliance(
    'grade-b',
    { activeAir: 7, settle: 2, rodac: 1, glove: 0 },
    4.17
  );
  assert.deepEqual(gradeBAlert.breachedPoints, []);
  assert.deepEqual(gradeBAlert.alertPoints, ['activeAir']);
  assert.equal(gradeBAlert.expectedVerdict, 'alert');

  // Grade B: Action breach on activeAir & settle
  const gradeBAction = evaluateEmCompliance(
    'grade-b',
    { activeAir: 14, settle: 7, rodac: 1, glove: 0 },
    9.17
  );
  assert.deepEqual(gradeBAction.breachedPoints, ['activeAir', 'settle']);
  assert.equal(gradeBAction.expectedVerdict, 'action-fail');
});

test('Scene 1 enforces sampler head lock, 1000 L air sampling, First Air guardrail, and 4 h settle exposure', () => {
  let s = createInitialEmScene1State();
  // Cannot seat plate while head is closed
  assert.equal(seatActiveAirPlate(s).alert, 'open-head-first');

  s = toggleSamplerHead(s, true).state;
  assert.equal(seatActiveAirPlate(s).alert, 'uncap-first');

  s = uncapActiveAirPlate(s);
  s = seatActiveAirPlate(s).state;
  // Cannot run air sampler until perforated head is locked back on
  assert.equal(advanceActiveAirSampling(s, 500).alert, 'not-ready');

  s = toggleSamplerHead(s, false).state;
  assert.equal(s.samplerHeadLocked, true);

  s = advanceActiveAirSampling(s, 600).state;
  assert.equal(s.airSampleDone, false);
  const doneAir = advanceActiveAirSampling(s, 500);
  s = doneAir.state;
  assert.equal(doneAir.alert, 'done');
  assert.equal(s.airSampleVolumeL, 1000);

  // Must unlock head before removing plate
  assert.equal(removeActiveAirPlate(s).alert, 'open-head-first');
  s = toggleSamplerHead(s, true).state;
  s = removeActiveAirPlate(s).state;
  s = recapActiveAirPlate(s);
  assert.equal(s.activePlateRecapped, true);

  // First Air violation tracking
  s = recordFirstAirViolation(s);
  assert.equal(s.firstAirViolations, 1);

  // Settle plate 4h flow
  s = placeSettlePlate(s);
  s = openSettlePlateLid(s);
  s = advanceSettleExposure(s, 4).state;
  s = recapSettlePlate(s);
  assert.equal(s.completed, true);
});

test('Scene 2 enforces RODAC straight press (smear rejection), mandatory 70% IPA wipe, 5-finger print, and dual incubation', () => {
  let s = createInitialEmScene2State();
  assert.equal(placeRodacOnSurface(s).alert, 'uncap-first');
  s = uncapRodacPlate(s);
  s = placeRodacOnSurface(s).state;

  // Lateral drag while pressing smears convex agar
  const smear = pressRodacStraight(s, 30, 22);
  assert.equal(smear.alert, 'smear-violation');
  s = smear.state;
  assert.equal(s.rodacPressPct, 0);
  assert.equal(s.rodacSmearViolations, 1);

  // Steady vertical press completes
  s = pressRodacStraight(s, 100, 2).state;
  assert.equal(s.rodacSampled, true);
  s = recapRodacPlate(s);

  // Trying to incubate RODAC without 70% IPA wipe triggers GMP alert
  const missedIpa = loadPlateIntoIncubator(s, 'rodac');
  assert.equal(missedIpa.alert, 'missing-ipa-wipe');
  s = missedIpa.state;
  assert.equal(s.missedIpaViolations, 1);

  // Complete 70% IPA scrub
  s = scrubIpaWipe(s, 100).state;
  assert.equal(s.ipaWipeDone, true);

  // 5-Finger Glove Print
  s = uncapGlovePlate(s);
  for (const f of FINGER_ORDER) {
    s = printGloveFinger(s, f).state;
  }
  s = recapGlovePlate(s);
  assert.equal(s.glovePlateRecapped, true);

  // Load all 4 plates into dual incubator
  s = loadPlateIntoIncubator(s, 'activeAir').state;
  s = loadPlateIntoIncubator(s, 'settle').state;
  s = loadPlateIntoIncubator(s, 'rodac').state;
  const allInc = loadPlateIntoIncubator(s, 'glove');
  assert.equal(allInc.alert, 'all-loaded');
  s = allInc.state;
  assert.equal(s.incubationPhase, 'bacteria-30-35');

  s = advanceDualIncubation(s, 55).state;
  assert.equal(s.incubationPhase, 'fungi-20-25');
  s = advanceDualIncubation(s, 50).state;
  assert.equal(s.incubationPhase, 'done');
  assert.equal(s.completed, true);
});

test('Final debrief awards 640 XP for clean Grade A Glove Excursion verdict and deducts on wrong verdict', () => {
  const scenario = buildEmScenario('grade-a', 'personnel-glove-excursion');
  assert.equal(scenario.expectedVerdict, 'action-fail');
  assert.deepEqual(scenario.expectedBreachedPoints, ['glove']);

  const cleanS1 = { ...createInitialEmScene1State(), completed: true };
  const cleanS2 = { ...createInitialEmScene2State(), completed: true, ipaWipeDone: true };

  const perfect = evaluateCleanroomEmFinal({
    scenario,
    scene1: cleanS1,
    scene2: cleanS2,
    selectedBreachedPoints: ['glove'],
    selectedAllCompliant: false,
    selectedVerdict: 'action-fail',
  });
  assert.equal(perfect.passed, true);
  assert.equal(perfect.score, 100);
  assert.equal(perfect.xpEarned, 640);

  const wrong = evaluateCleanroomEmFinal({
    scenario,
    scene1: cleanS1,
    scene2: cleanS2,
    selectedBreachedPoints: [],
    selectedAllCompliant: true,
    selectedVerdict: 'pass',
  });
  assert.equal(wrong.passed, false);
  assert.equal(wrong.xpEarned, 0);
  assert.ok(wrong.score < 50);
});

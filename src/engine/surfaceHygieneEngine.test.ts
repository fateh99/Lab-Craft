import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SURFACE_INDUSTRIES,
  SURFACE_SCENARIOS,
  advanceToAssayScene,
  advanceToVerdictScene,
  aspirateNeutralizedBroth,
  attachCultureTip,
  buildCfuChoices,
  classifyAtpVerdict,
  classifyCultureVerdict,
  computeCfuPer100Cm2,
  computeCfuPerCm2,
  confirmVisualColonyCount,
  createInitialSurfaceHygieneState,
  dispenseOntoAgarPlate,
  ejectCultureTip,
  evaluateSurfaceHygieneRun,
  generatePlateColonies,
  incubateCulturePlate,
  insertSwabInNeutralizer,
  insertTubeInLuminometer,
  isScene2Complete,
  placeSurfaceTemplate,
  recordOutsideTemplateViolation,
  recordSwabStroke,
  reinsertAtpSwab,
  selectCalculatedCfuChoice,
  selectSurfaceVerdict,
  setLuminometerLidOpen,
  shakeAtpTube,
  shakeNeutralizerTube,
  snapAtpValve,
  spreadCulturePlate,
  squeezeAtpBulb,
  startSurfaceMatrixRun,
  tickLuminometerCountdown,
  toggleCountedColony,
  uncapSurfaceSwab,
} from './surfaceHygieneEngine';

test('ISO 18593 CFU/100 cm² and CFU/cm² arithmetic and Pharma/Food thresholds match standards', () => {
  assert.equal(computeCfuPer100Cm2(1), 10);
  assert.equal(computeCfuPer100Cm2(4), 40);
  assert.equal(computeCfuPer100Cm2(24), 240);
  assert.equal(computeCfuPer100Cm2(62), 620);

  assert.equal(computeCfuPerCm2(10), 0.1);
  assert.equal(computeCfuPerCm2(100), 1);
  assert.equal(computeCfuPerCm2(620), 6.2);

  // Pharma GMP ATP limits: PASS ≤ 10 | CAUTION 11–30 | FAIL > 30
  assert.equal(classifyAtpVerdict('pharma', 0), 'pass');
  assert.equal(classifyAtpVerdict('pharma', 10), 'pass');
  assert.equal(classifyAtpVerdict('pharma', 11), 'caution');
  assert.equal(classifyAtpVerdict('pharma', 30), 'caution');
  assert.equal(classifyAtpVerdict('pharma', 31), 'fail');

  // Food HACCP ATP limits: PASS ≤ 30 | CAUTION 31–100 | FAIL > 100
  assert.equal(classifyAtpVerdict('food', 30), 'pass');
  assert.equal(classifyAtpVerdict('food', 31), 'caution');
  assert.equal(classifyAtpVerdict('food', 100), 'caution');
  assert.equal(classifyAtpVerdict('food', 101), 'fail');

  // Pharma GMP Culture limits: PASS ≤ 25 | CAUTION 26–50 | FAIL > 50 CFU/100 cm²
  assert.equal(classifyCultureVerdict('pharma', 25), 'pass');
  assert.equal(classifyCultureVerdict('pharma', 26), 'caution');
  assert.equal(classifyCultureVerdict('pharma', 50), 'caution');
  assert.equal(classifyCultureVerdict('pharma', 51), 'fail');

  // Food HACCP Culture limits: PASS < 100 | CAUTION 100–500 | FAIL > 500 CFU/100 cm²
  assert.equal(classifyCultureVerdict('food', 99), 'pass');
  assert.equal(classifyCultureVerdict('food', 100), 'caution');
  assert.equal(classifyCultureVerdict('food', 500), 'caution');
  assert.equal(classifyCultureVerdict('food', 501), 'fail');

  // Every scenario's true RLU and plateColonies agree with its declared expectedVerdict
  for (const sc of Object.values(SURFACE_SCENARIOS)) {
    assert.equal(classifyAtpVerdict(sc.industryId, sc.trueRlu), sc.expectedVerdict);
    assert.equal(
      classifyCultureVerdict(sc.industryId, computeCfuPer100Cm2(sc.plateColonies)),
      sc.expectedVerdict
    );
  }
});

test('Scene 1 enforces template placement before swabbing and tracks 3 directional cross-hatch passes', () => {
  let st = startSurfaceMatrixRun('pharma', 'atp', 'pharma-pass-clean');
  assert.equal(st.scene, 1);

  // Mistake physics: trying to uncap swab before placing 10×10 cm template triggers SOP violation
  const premature = uncapSurfaceSwab(st);
  assert.equal(premature.changed, false);
  assert.equal(premature.reason, 'need_template');
  assert.equal(premature.next.swabWithoutTemplateViolations, 1);

  // Place template & uncap swab cleanly
  st = placeSurfaceTemplate(st).next;
  assert.equal(st.templatePlaced, true);
  st = uncapSurfaceSwab(st).next;
  assert.equal(st.swabUncapped, true);

  // Vertical strokes do NOT progress the horizontal pass
  const wrongDir = recordSwabStroke(st, 0, 24);
  assert.equal(wrongDir.progressed, false);
  assert.equal(wrongDir.next.horizontalProgress, 0);

  // Complete Pass 1 (Horizontal)
  let pass1Completed = false;
  for (let i = 0; i < 12; i++) {
    const r = recordSwabStroke(st, 22, 2);
    st = r.next;
    if (r.phaseCompleted === 'horizontal') pass1Completed = true;
  }
  assert.equal(pass1Completed, true);
  assert.equal(st.swabPassPhase, 'vertical');

  // Complete Pass 2 (Vertical)
  let pass2Completed = false;
  for (let i = 0; i < 12; i++) {
    const r = recordSwabStroke(st, 2, 22);
    st = r.next;
    if (r.phaseCompleted === 'vertical') pass2Completed = true;
  }
  assert.equal(pass2Completed, true);
  assert.equal(st.swabPassPhase, 'diagonal');

  // Complete Pass 3 (Diagonal)
  let pass3Completed = false;
  for (let i = 0; i < 12; i++) {
    const r = recordSwabStroke(st, 16, 16);
    st = r.next;
    if (r.phaseCompleted === 'diagonal') pass3Completed = true;
  }
  assert.equal(pass3Completed, true);
  assert.equal(st.swabPassPhase, 'done');
  assert.equal(st.swabCoveragePct, 100);

  st = advanceToAssayScene(st);
  assert.equal(st.scene, 2);
});

test('Scene 2A (ATP Bioluminescence) enforces Snap-Valve, squeeze, shake, luminometer lid, and 15 s countdown', () => {
  let st = createInitialSurfaceHygieneState('pharma', 'atp', 2, 'pharma-fail-biofilm');

  // Premature luminometer insert before mixing logs violation
  const earlyInsert = insertTubeInLuminometer(st);
  assert.equal(earlyInsert.changed, false);
  assert.equal(earlyInsert.reason, 'not_mixed');
  assert.equal(earlyInsert.next.atpPrematureInsertViolations, 1);

  // Re-insert swab -> Snap Valve -> Squeeze bulb -> Shake tube
  st = reinsertAtpSwab(st).next;
  st = snapAtpValve(st).next;
  assert.equal(st.atpValveSnapped, true);

  st = squeezeAtpBulb(st, 50).next;
  assert.equal(st.atpReagentDispensed, false);
  const sqDone = squeezeAtpBulb(st, 55);
  st = sqDone.next;
  assert.equal(sqDone.completedNow, true);
  assert.equal(st.atpReagentDispensed, true);

  st = shakeAtpTube(st, 100).next;
  assert.equal(st.atpMixed, true);

  // Cannot insert while luminometer lid is closed
  assert.equal(insertTubeInLuminometer(st).reason, 'lid_closed');

  // Open lid -> insert tube -> close lid -> triggers 15s countdown
  st = setLuminometerLidOpen(st, true).next;
  st = insertTubeInLuminometer(st).next;
  assert.equal(st.luminometerTubeInserted, true);

  const closed = setLuminometerLidOpen(st, false);
  st = closed.next;
  assert.equal(closed.startedCountdown, true);
  assert.equal(st.luminometerMeasuring, true);

  // Tick down 15 seconds
  const doneTick = tickLuminometerCountdown(st, 15);
  st = doneTick.next;
  assert.equal(doneTick.finishedNow, true);
  assert.equal(st.measuredRlu, 148);
  assert.equal(isScene2Complete(st), true);

  st = advanceToVerdictScene(st);
  assert.equal(st.scene, 3);

  st = selectSurfaceVerdict(st, 'fail');
  const ev = evaluateSurfaceHygieneRun(st);
  assert.equal(ev.passed, true);
  assert.equal(ev.score, 100);
  assert.equal(ev.expectedVerdict, 'fail');
});

test('Scene 2B (ISO 18593 Culture) enforces D/E neutralization, 1.0 mL spread plating, dark-field counting, and CFU/100 cm² math', () => {
  let st = createInitialSurfaceHygieneState('food', 'culture', 2, 'food-caution-borderline');

  // Premature aspiration before neutralizing & shaking logs violation
  const earlyAsp = aspirateNeutralizedBroth(st);
  assert.equal(earlyAsp.reason, 'need_neutralizer_mix');
  assert.equal(earlyAsp.next.cultureSkipNeutralizerViolations, 1);

  // Insert swab in 10 mL Letheen/D/E neutralizer & shake
  st = insertSwabInNeutralizer(st).next;
  st = shakeNeutralizerTube(st, 100).next;
  assert.equal(st.neutralizerMixed, true);

  // Attach tip -> aspirate 1.0 mL -> dispense -> eject tip -> spread -> incubate
  st = attachCultureTip(st).next;
  st = aspirateNeutralizedBroth(st).next;
  assert.equal(st.culturePipetteVolumeMl, 1);
  st = dispenseOntoAgarPlate(st).next;
  assert.equal(st.culturePlateInoculated, true);

  // Spreading before ejecting used tip triggers warning
  assert.equal(spreadCulturePlate(st, 40).reason, 'eject_tip_first');

  st = ejectCultureTip(st).next;
  assert.equal(st.cultureTipEjected, true);
  st = spreadCulturePlate(st, 100).next;
  assert.equal(st.culturePlateSpread, true);
  st = incubateCulturePlate(st).next;
  assert.equal(st.culturePlateIncubated, true);

  // Count colonies on dark-field counter
  const dots = generatePlateColonies(SURFACE_SCENARIOS['food-caution-borderline'].plateColonies);
  assert.equal(dots.length, 24);
  st = toggleCountedColony(st, dots[0].id);
  assert.equal(st.cultureColoniesTappedIds.length, 1);
  st = confirmVisualColonyCount(st, 24);
  assert.equal(isScene2Complete(st), true);

  // Scene 3: verify CFU choices contain exact 240 CFU/100 cm²
  st = advanceToVerdictScene(st);
  const choices = buildCfuChoices(24);
  assert.equal(choices.length, 4);
  assert.ok(choices.includes(240));

  st = selectCalculatedCfuChoice(st, 240);
  st = selectSurfaceVerdict(st, 'caution');
  const ev = evaluateSurfaceHygieneRun(st);
  assert.equal(ev.passed, true);
  assert.equal(ev.score, 100);
  assert.equal(ev.expectedCfuPer100Cm2, 240);
  assert.equal(ev.expectedCfuPerCm2, 2.4);
});

test('Violations and wrong CAPA verdicts deduct appropriate scores', () => {
  let st = createInitialSurfaceHygieneState('pharma', 'atp', 3, 'pharma-fail-biofilm');
  st = recordOutsideTemplateViolation(st);
  st = selectSurfaceVerdict(st, 'pass'); // wrong verdict!
  const ev = evaluateSurfaceHygieneRun(st);
  assert.equal(ev.passed, false);
  assert.equal(ev.verdictCorrect, false);
  assert.ok(ev.score <= 60);
  assert.ok(ev.penalties.some((p) => p.code === 'OUTSIDE_TEMPLATE'));
  assert.ok(ev.penalties.some((p) => p.code === 'VERDICT_ERROR'));
  assert.equal(SURFACE_INDUSTRIES.pharma.alloyGrade, 'SS 316L');
  assert.equal(SURFACE_INDUSTRIES.food.alloyGrade, 'SS 304');
});

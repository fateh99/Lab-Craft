import test from 'node:test';
import assert from 'node:assert/strict';
import {
  URINE_ORDERS,
  URINE_SCENARIOS,
  advanceCenterDiameterLine,
  advanceDenseCrossStreak,
  advanceFinalSpreadPass,
  advanceToCountingScene,
  advanceToStreakScene,
  buildCfuOptions,
  calculateUrineCfuPerMl,
  completeCledIncubation,
  createInitialUrineCultureState,
  dipCalibratedLoop,
  evaluateUrineCultureReport,
  generateCledColonies,
  getActualColonyCount,
  rotateCledPlate,
  selectUrineCfuOption,
  selectUrineMorphology,
  selectUrineVerdict,
  startUrineCultureRun,
  swirlUrineSpecimenCup,
  uncapUrineCup,
} from './urineCledEngine';

test('Scene 1 enforces mixing urine before uncapping and vertical 90° shallow meniscus dip', () => {
  let s = startUrineCultureRun('midstream-1ul', 'uti-ecoli');
  assert.equal(s.scene, 1);

  // Uncapping before mixing triggers UNMIXED_SPECIMEN_DIP warning
  const earlyUncap = uncapUrineCup(s);
  assert.equal(earlyUncap.unmixedWarning, true);
  assert.ok(earlyUncap.next.violations.some((v) => v.code === 'UNMIXED_SPECIMEN_DIP'));

  // Fresh clean run: swirl to 100%, uncap cleanly, test tilted/deep dip rejection, then vertical 90° dip
  s = startUrineCultureRun('midstream-1ul', 'uti-ecoli');
  s = swirlUrineSpecimenCup(s, 60).next;
  const mixDone = swirlUrineSpecimenCup(s, 50);
  assert.equal(mixDone.completedNow, true);
  s = mixDone.next;

  const cleanUncap = uncapUrineCup(s);
  assert.equal(cleanUncap.unmixedWarning, false);
  s = cleanUncap.next;

  // Plunging loop shaft deep (depth 78%) or tilted (60°) triggers Volume Overestimation SOP warning and does NOT accept dip
  const badDip = dipCalibratedLoop(s, 64, 76);
  assert.equal(badDip.changed, false);
  assert.equal(badDip.reason, 'deep_or_tilted_warning');
  assert.ok(badDip.next.violations.some((v) => v.code === 'DEEP_OR_TILTED_DIP'));

  // Clean vertical 90° meniscus dip succeeds
  const goodDip = dipCalibratedLoop(s, 90, 24);
  assert.equal(goodDip.changed, true);
  assert.equal(goodDip.next.loopDipped, true);

  s = advanceToStreakScene(goodDip.next);
  assert.equal(s.scene, 2);
});

test('Scene 2 enforces authentic quantitative urine streak: Center Line -> Cross-Streak (65%) -> 90° Rotate -> Final Pass (100%) -> Incubate', () => {
  let s = createInitialUrineCultureState('catheter-10ul', 2, 'uti-proteus');
  assert.equal(s.scene, 2);

  // Attempting cross-streak before center line logs violation
  const earlyCross = advanceDenseCrossStreak(s, 20);
  assert.equal(earlyCross.reason, 'need_center_line');
  assert.ok(earlyCross.next.violations.some((v) => v.code === 'SKIPPED_CENTER_LINE'));

  // Step 1: Center vertical line
  s = advanceCenterDiameterLine(s, 100).next;
  assert.equal(s.centerLineDone, true);

  // Step 2: Dense cross-streak to 65%
  const cross = advanceDenseCrossStreak(s, 65);
  assert.equal(cross.completedNow, true);
  s = cross.next;

  // Attempting final pass before 90° rotation logs violation
  const earlyFinal = advanceFinalSpreadPass(s, 25);
  assert.equal(earlyFinal.reason, 'need_rotate_90');
  assert.ok(earlyFinal.next.violations.some((v) => v.code === 'SKIPPED_ROTATION_90'));

  // Step 3: Rotate plate 90° -> Final spread pass to 100%
  const rot = rotateCledPlate(s, 90);
  assert.equal(rot.completedNow, true);
  s = rot.next;

  const finalPass = advanceFinalSpreadPass(s, 100);
  assert.equal(finalPass.completedNow, true);
  s = finalPass.next;

  // Step 4: Incubate at 35–37 °C
  const inc = completeCledIncubation(s);
  assert.equal(inc.changed, true);
  s = advanceToCountingScene(inc.next);
  assert.equal(s.scene, 3);
});

test('Scene 3 verifies 1 µL (×1,000) vs 10 µL (×100) CFU/mL math, 10× distractor detection, Proteus non-swarming, and all 4 clinical verdicts', () => {
  // Verify exact loop calibration math
  assert.equal(calculateUrineCfuPerMl(140, 1), 140_000);
  assert.equal(calculateUrineCfuPerMl(130, 10), 13_000);
  assert.equal(URINE_ORDERS['midstream-1ul'].multiplier, 1000);
  assert.equal(URINE_ORDERS['catheter-10ul'].multiplier, 100);

  // Proteus mirabilis on CLED has ZERO swarming
  assert.equal(URINE_SCENARIOS['uti-proteus'].hasSwarming, false);
  const proteusColonies = generateCledColonies('uti-proteus', 'catheter-10ul');
  assert.ok(proteusColonies.length >= 20);
  assert.ok(proteusColonies.every((c) => c.kind === 'proteus-blue'));

  // Mixed contamination renders >= 3 distinct colony morphotypes
  const mixedColonies = generateCledColonies('mixed-contamination', 'midstream-1ul');
  const uniqueKinds = new Set(mixedColonies.map((c) => c.kind));
  assert.ok(uniqueKinds.size >= 3);

  // Perfect evaluation for E. coli on 1 µL
  let sEcoli = createInitialUrineCultureState('midstream-1ul', 3, 'uti-ecoli');
  const optsEcoli = buildCfuOptions('midstream-1ul', 'uti-ecoli');
  const correctOpt = optsEcoli.find((o) => o.isCorrect)!;
  const distractorOpt = optsEcoli.find((o) => o.isFactorDistractor)!;
  assert.equal(correctOpt.valueCfuMl, getActualColonyCount('midstream-1ul', 'uti-ecoli') * 1000);
  assert.equal(distractorOpt.valueCfuMl, getActualColonyCount('midstream-1ul', 'uti-ecoli') * 100);

  sEcoli = selectUrineMorphology(sEcoli, 'pure-yellow-lf');
  sEcoli = selectUrineCfuOption(sEcoli, correctOpt.id);
  sEcoli = selectUrineVerdict(sEcoli, 'significant-uti');
  const evalPass = evaluateUrineCultureReport(sEcoli);
  assert.equal(evalPass.evaluation.passed, true);
  assert.equal(evalPass.evaluation.score, 100);

  // Choosing the 10× loop factor distractor fails the math check and flags WRONG_FACTOR_MATH
  let sWrongMath = createInitialUrineCultureState('midstream-1ul', 3, 'uti-ecoli');
  sWrongMath = selectUrineMorphology(sWrongMath, 'pure-yellow-lf');
  sWrongMath = selectUrineCfuOption(sWrongMath, distractorOpt.id);
  sWrongMath = selectUrineVerdict(sWrongMath, 'significant-uti');
  const evalWrongMath = evaluateUrineCultureReport(sWrongMath);
  assert.equal(evalWrongMath.evaluation.passed, false);
  assert.equal(evalWrongMath.evaluation.pickedFactorDistractor, true);
  assert.ok(evalWrongMath.evaluation.violations.some((v) => v.code === 'WRONG_FACTOR_MATH'));

  // Mixed contamination correctly rejected -> PASS
  let sMix = createInitialUrineCultureState('midstream-1ul', 3, 'mixed-contamination');
  const mixCorrect = buildCfuOptions('midstream-1ul', 'mixed-contamination').find((o) => o.isCorrect)!;
  sMix = selectUrineMorphology(sMix, 'mixed-3plus');
  sMix = selectUrineCfuOption(sMix, mixCorrect.id);
  sMix = selectUrineVerdict(sMix, 'mixed-contamination');
  assert.equal(evaluateUrineCultureReport(sMix).evaluation.passed, true);

  // Scant negative urine -> No Significant Growth -> PASS
  let sNeg = createInitialUrineCultureState('midstream-1ul', 3, 'negative-insignificant');
  const negCorrect = buildCfuOptions('midstream-1ul', 'negative-insignificant').find((o) => o.isCorrect)!;
  sNeg = selectUrineMorphology(sNeg, 'scant-negative');
  sNeg = selectUrineCfuOption(sNeg, negCorrect.id);
  sNeg = selectUrineVerdict(sNeg, 'no-significant-growth');
  assert.equal(evaluateUrineCultureReport(sNeg).evaluation.passed, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WATER_FILTRATION_COMPENDIAL_REFERENCE,
  WATER_R2A_INCUBATION_DAYS,
  WATER_SAMPLE_VOLUME_ML,
  WATER_WFI_ACTION_LIMIT_CFU,
  advanceMembraneRoll,
  advanceR2AIncubationDays,
  advanceSamplePour,
  advanceToCountingScene,
  advanceToTransferScene,
  assembleFiltrationFunnel,
  clearColonyMarks,
  countRemainingBubbles,
  coverR2ADish,
  createInitialWaterFiltrationState,
  dropMembraneAbruptly,
  equipSterileForceps,
  evaluateWaterFiltrationRun,
  generateMembraneColonies,
  openFunnelClamp,
  pickMembraneEdge,
  pickRandomWaterBatch,
  placeDishInIncubator,
  placeMembraneOnManifold,
  recordBareHandMembraneTouch,
  sanitizeFunnelAssembly,
  smoothTrappedBubble,
  stepWaterVacuumFiltration,
  toggleColonyMark,
  toggleWaterVacuumPump,
} from './waterFiltrationEngine';

test('randomized batch generator produces PASS (0–8 CFU) and FAIL (14–22 CFU) ranges cleanly', () => {
  let passSeen = false;
  let failSeen = false;
  for (let i = 0; i < 40; i++) {
    const batch = pickRandomWaterBatch(() => (i % 10) / 10);
    if (batch.outcome === 'pass') {
      passSeen = true;
      assert.ok(batch.actualCfuCount >= 0 && batch.actualCfuCount <= 8);
    } else {
      failSeen = true;
      assert.ok(batch.actualCfuCount >= 14 && batch.actualCfuCount <= 22);
    }
  }
  assert.equal(passSeen, true);
  assert.equal(failSeen, true);
});

test('membrane colony generator creates requested count inside circular gridded bounds', () => {
  const colonies = generateMembraneColonies(18);
  assert.equal(colonies.length, 18);
  for (const col of colonies) {
    assert.ok(Math.hypot(col.x, col.y) <= 0.8);
    assert.match(col.gridCell, /^[A-F][1-6]$/);
  }
});

test('Scene 1 vacuum safety mistake physics locks funnel clamp when vacuum pump is still ON', () => {
  let s = createInitialWaterFiltrationState({ outcome: 'pass', actualCfuCount: 5 });
  s = sanitizeFunnelAssembly(s);
  const pour = advanceSamplePour(s, WATER_SAMPLE_VOLUME_ML);
  assert.equal(pour.accepted, true);
  assert.equal(pour.skippedSanitizationWarning, false);
  s = pour.nextState;
  assert.equal(s.samplePoured, true);

  // Turn vacuum pump ON and filter 100 mL
  s = toggleWaterVacuumPump(s, true);
  s = stepWaterVacuumFiltration(s, WATER_SAMPLE_VOLUME_ML);
  assert.equal(s.sampleFiltered, true);
  // Pump stays ON until analyst deliberately turns it OFF
  assert.equal(s.vacuumPumpOn, true);

  // Attempting to open funnel clamp while vacuum is ON must fail and increment violation counter
  const lockedAttempt = openFunnelClamp(s);
  assert.equal(lockedAttempt.opened, false);
  assert.equal(lockedAttempt.reason, 'vacuum-still-on');
  assert.equal(lockedAttempt.nextState.vacuumLockAttempts, 1);

  // Turning pump OFF allows clamp to open and proceed to Scene 2
  s = toggleWaterVacuumPump(lockedAttempt.nextState, false);
  const opened = openFunnelClamp(s);
  assert.equal(opened.opened, true);
  assert.equal(opened.nextState.funnelClampOpen, true);

  const scene2 = advanceToTransferScene(opened.nextState);
  assert.equal(scene2.accepted, true);
  assert.equal(scene2.nextState.scene, 'transfer');
});

test('Scene 2 smooth edge-to-edge rolling produces bubble-free R2A transfer while abrupt drop traps bubbles', () => {
  let base = createInitialWaterFiltrationState({ outcome: 'pass', actualCfuCount: 4 });
  base = sanitizeFunnelAssembly(base);
  base = advanceSamplePour(base, 100).nextState;
  base = toggleWaterVacuumPump(base, true);
  base = stepWaterVacuumFiltration(base, 100);
  base = toggleWaterVacuumPump(base, false);
  base = openFunnelClamp(base).nextState;
  base = advanceToTransferScene(base).nextState;

  // Need forceps before picking membrane
  const noForceps = pickMembraneEdge(base);
  assert.equal(noForceps.accepted, false);
  assert.equal(noForceps.reason, 'need-forceps');

  base = equipSterileForceps(base);
  base = pickMembraneEdge(base).nextState;
  assert.equal(base.membranePicked, true);

  // Path A: Smooth bubble-free roll
  let smoothState = advanceMembraneRoll(base, 0.5);
  assert.equal(smoothState.membranePlacedOnR2A, false);
  smoothState = advanceMembraneRoll(smoothState, 0.95);
  assert.equal(smoothState.membranePlacedOnR2A, true);
  assert.equal(smoothState.hadAbruptDrop, false);
  assert.equal(countRemainingBubbles(smoothState), 0);

  // Path B: Abrupt drop traps 3 air bubbles that can be smoothed out
  let droppedState = dropMembraneAbruptly(base);
  assert.equal(droppedState.membranePlacedOnR2A, true);
  assert.equal(droppedState.hadAbruptDrop, true);
  assert.equal(countRemainingBubbles(droppedState), 3);

  for (const bub of droppedState.trappedBubbles) {
    droppedState = smoothTrappedBubble(droppedState, bub.id);
  }
  assert.equal(countRemainingBubbles(droppedState), 0);
});

test('Full textbook PASS and FAIL (OOS) runs achieve 100% SOP accuracy and verify USP <1231> limits', () => {
  // Textbook PASS run (6 CFU <= 10 CFU / 100 mL)
  let passRun = createInitialWaterFiltrationState({ outcome: 'pass', actualCfuCount: 6 });
  passRun = sanitizeFunnelAssembly(passRun);
  passRun = advanceSamplePour(passRun, 100).nextState;
  passRun = toggleWaterVacuumPump(passRun, true);
  passRun = stepWaterVacuumFiltration(passRun, 100);
  passRun = toggleWaterVacuumPump(passRun, false);
  passRun = openFunnelClamp(passRun).nextState;
  passRun = advanceToTransferScene(passRun).nextState;
  passRun = equipSterileForceps(passRun);
  passRun = pickMembraneEdge(passRun).nextState;
  passRun = advanceMembraneRoll(passRun, 1);
  passRun = coverR2ADish(passRun);
  passRun = placeDishInIncubator(passRun);
  passRun = advanceR2AIncubationDays(passRun, WATER_R2A_INCUBATION_DAYS);
  assert.equal(passRun.incubationComplete, true);
  passRun = advanceToCountingScene(passRun);

  for (const col of passRun.colonies) {
    passRun = toggleColonyMark(passRun, col.id);
  }
  assert.equal(passRun.markedColonyIds.length, 6);

  const passEval = evaluateWaterFiltrationRun(passRun, 'pass');
  assert.equal(passEval.passed, true);
  assert.equal(passEval.accuracyScore, 100);
  assert.equal(passEval.expectedVerdict, 'pass');
  assert.equal(passEval.userCount, 6);
  assert.equal(passEval.actualCount, 6);

  // Textbook FAIL (OOS) run (18 CFU > 10 CFU / 100 mL)
  let failRun = createInitialWaterFiltrationState({ outcome: 'fail', actualCfuCount: 18 });
  failRun = sanitizeFunnelAssembly(failRun);
  failRun = advanceSamplePour(failRun, 100).nextState;
  failRun = toggleWaterVacuumPump(failRun, true);
  failRun = stepWaterVacuumFiltration(failRun, 100);
  failRun = toggleWaterVacuumPump(failRun, false);
  failRun = openFunnelClamp(failRun).nextState;
  failRun = advanceToTransferScene(failRun).nextState;
  failRun = equipSterileForceps(failRun);
  failRun = pickMembraneEdge(failRun).nextState;
  failRun = advanceMembraneRoll(failRun, 1);
  failRun = coverR2ADish(failRun);
  failRun = placeDishInIncubator(failRun);
  failRun = advanceR2AIncubationDays(failRun, WATER_R2A_INCUBATION_DAYS);
  failRun = advanceToCountingScene(failRun);

  for (const col of failRun.colonies) {
    failRun = toggleColonyMark(failRun, col.id);
  }
  // Toggle off and clear works cleanly
  failRun = toggleColonyMark(failRun, failRun.colonies[0].id);
  assert.equal(failRun.markedColonyIds.length, 17);
  failRun = clearColonyMarks(failRun);
  assert.equal(failRun.markedColonyIds.length, 0);
  for (const col of failRun.colonies) {
    failRun = toggleColonyMark(failRun, col.id);
  }

  const failEvalCorrect = evaluateWaterFiltrationRun(failRun, 'fail');
  assert.equal(failEvalCorrect.passed, true);
  assert.equal(failEvalCorrect.accuracyScore, 100);
  assert.equal(failEvalCorrect.expectedVerdict, 'fail');

  // Submitting wrong PASS verdict on 18 CFU OOS batch fails evaluation
  const failEvalWrong = evaluateWaterFiltrationRun(failRun, 'pass');
  assert.equal(failEvalWrong.passed, false);
  assert.equal(failEvalWrong.verdictCorrect, false);
  assert.ok(failEvalWrong.accuracyScore <= 70);
});

test('Compendial reference cites USP <1231> and ISO 9308-1 with WFI action limit = 10 CFU / 100 mL', () => {
  assert.equal(WATER_WFI_ACTION_LIMIT_CFU, 10);
  assert.match(WATER_FILTRATION_COMPENDIAL_REFERENCE.standardCode, /USP <1231>/);
  assert.match(WATER_FILTRATION_COMPENDIAL_REFERENCE.standardCode, /ISO 9308-1/);
  assert.ok(WATER_FILTRATION_COMPENDIAL_REFERENCE.whyWeTest.ar.includes('R2A'));
  assert.ok(WATER_FILTRATION_COMPENDIAL_REFERENCE.industries.ar.includes('WFI'));
});

test('Scene 1 tactile aseptic assembly enforces forceps filter centering and funnel snap-lock', () => {
  let s = createInitialWaterFiltrationState({ outcome: 'pass', actualCfuCount: 3 });
  assert.equal(s.membranePlacedOnManifold, false);
  assert.equal(s.funnelAssembled, false);

  // Assembling funnel before placing membrane is rejected
  const earlyFunnel = assembleFiltrationFunnel(s);
  assert.equal(earlyFunnel.assembled, false);
  assert.equal(earlyFunnel.reason, 'no-membrane');

  // Touching membrane pack with bare hands logs aseptic contamination
  s = recordBareHandMembraneTouch(s);
  assert.equal(s.asepticContaminationCount, 1);

  // Dropping filter off-center logs contamination and does not seat filter
  const offCenter = placeMembraneOnManifold(s, false);
  assert.equal(offCenter.placed, false);
  assert.equal(offCenter.reason, 'off-center');
  assert.equal(offCenter.nextState.asepticContaminationCount, 2);
  assert.equal(offCenter.nextState.offCenterDrops, 1);

  // Centered placement via forceps seats membrane cleanly
  const centered = placeMembraneOnManifold(offCenter.nextState, true);
  assert.equal(centered.placed, true);
  assert.equal(centered.nextState.membranePlacedOnManifold, true);

  // Funnel now magnetically snaps and locks cleanly
  const assembled = assembleFiltrationFunnel(centered.nextState);
  assert.equal(assembled.assembled, true);
  assert.equal(assembled.nextState.funnelAssembled, true);
  assert.equal(assembled.nextState.funnelSanitized, true);
});


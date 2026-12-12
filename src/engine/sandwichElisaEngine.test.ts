import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ELISA_COMPENDIAL_REFERENCE,
  ELISA_CUTOFF_OFFSET,
  ELISA_NC_MAX_VALID_OD,
  ELISA_PC_MIN_VALID_OD,
  ELISA_REQUIRED_WASH_CYCLES,
  ELISA_WAVELENGTH_NM,
  advanceToColorimetryScene,
  advanceToReaderScene,
  aspirateReagent,
  attachFreshTip,
  completeReaderScan,
  computeElisaOpticalDensities,
  createInitialElisaState,
  dispenseColorReagentIntoWell,
  dispenseIntoWell,
  ejectPipetteTip,
  evaluateSandwichElisaRun,
  getWellReactionIntensity,
  insertStripIntoReader,
  performWashCycle,
  selectColorReagent,
  selectElisaTool,
  stepDarkIncubation,
  stepIncubation37,
} from './sandwichElisaEngine';

function runCleanScene1And2(patientIsPositive: boolean, washCycles: number) {
  let state = createInitialElisaState({
    patientIsPositive,
    sampleCode: 'EL-S101',
  });

  // Pipette NC, PC, S with fresh sterile tips each time
  for (const reagent of ['nc', 'pc', 'sample'] as const) {
    state = attachFreshTip(state);
    const asp = aspirateReagent(state, reagent);
    assert.equal(asp.accepted, true);
    assert.equal(asp.warning, undefined);
    state = asp.nextState;

    const disp = dispenseIntoWell(state, reagent);
    assert.equal(disp.accepted, true);
    state = disp.nextState;
    state = ejectPipetteTip(state);
  }

  // Pipette HRP-Conjugate with a fresh sterile tip into NC, PC, S
  state = attachFreshTip(state);
  state = aspirateReagent(state, 'hrp').nextState;
  for (const well of ['nc', 'pc', 'sample'] as const) {
    const disp = dispenseIntoWell(state, well);
    assert.equal(disp.accepted, true);
    state = disp.nextState;
  }

  // Accelerated 37 °C Incubation
  state = stepIncubation37(state, 1);
  assert.equal(state.incubation37Complete, true);

  // Wash strip `washCycles` times
  state = selectElisaTool(state, 'washer');
  for (let i = 0; i < washCycles; i++) {
    const w = performWashCycle(state);
    assert.equal(w.accepted, true);
    state = w.nextState;
  }

  // Advance to Scene 2
  const toS2 = advanceToColorimetryScene(state);
  assert.equal(toS2.accepted, true);
  state = toS2.nextState;

  // Add TMB to all 4 wells & complete Dark Incubation
  state = selectColorReagent(state, 'tmb');
  for (const well of ['blank', 'nc', 'pc', 'sample'] as const) {
    state = dispenseColorReagentIntoWell(state, well).nextState;
  }
  state = stepDarkIncubation(state, 1);
  assert.equal(state.darkIncubationComplete, true);

  // Add Stop Solution (1M H2SO4) to all 4 wells
  state = selectColorReagent(state, 'stop');
  for (const well of ['blank', 'nc', 'pc', 'sample'] as const) {
    state = dispenseColorReagentIntoWell(state, well).nextState;
  }

  // Advance to Scene 3 & Read at 450 nm
  const toS3 = advanceToReaderScene(state);
  assert.equal(toS3.accepted, true);
  state = toS3.nextState;
  state = insertStripIntoReader(state);
  state = completeReaderScan(state);

  return state;
}

test('Textbook Positive and Negative clinical ELISA runs score 100% with exact OD Cut-Off = NC + 0.15', () => {
  const posState = runCleanScene1And2(true, ELISA_REQUIRED_WASH_CYCLES);
  const posOd = computeElisaOpticalDensities(posState);
  assert.equal(posOd.assayValid, true);
  assert.ok(posOd.nc < ELISA_NC_MAX_VALID_OD);
  assert.ok(posOd.pc >= ELISA_PC_MIN_VALID_OD);
  assert.equal(posOd.cutOff, Number((posOd.nc + ELISA_CUTOFF_OFFSET).toFixed(3)));
  assert.ok(posOd.sample >= posOd.cutOff);
  assert.equal(posOd.expectedVerdict, 'positive');

  const posEval = evaluateSandwichElisaRun(posState, 'positive');
  assert.equal(posEval.passed, true);
  assert.equal(posEval.accuracyScore, 100);

  const negState = runCleanScene1And2(false, ELISA_REQUIRED_WASH_CYCLES);
  const negOd = computeElisaOpticalDensities(negState);
  assert.equal(negOd.assayValid, true);
  assert.ok(negOd.sample < negOd.cutOff);
  assert.equal(negOd.expectedVerdict, 'negative');

  const negEval = evaluateSandwichElisaRun(negState, 'negative');
  assert.equal(negEval.passed, true);
  assert.equal(negEval.accuracyScore, 100);
});

test('Mistake physics: reusing PC tip into NC causes cross-contamination and invalidates the assay', () => {
  let state = createInitialElisaState({
    patientIsPositive: false,
    sampleCode: 'EL-S202',
  });

  // Dispense PC first
  state = attachFreshTip(state);
  state = aspirateReagent(state, 'pc').nextState;
  state = dispenseIntoWell(state, 'pc').nextState;

  // MISTAKE: Do NOT eject tip! Reuse PC tip to aspirate & dispense NC
  const contamAsp = aspirateReagent(state, 'nc');
  assert.equal(contamAsp.accepted, true);
  assert.equal(contamAsp.warning, 'tip-cross-contamination');
  state = contamAsp.nextState;
  assert.equal(state.ncCrossContaminated, true);

  state = dispenseIntoWell(state, 'nc').nextState;
  state = ejectPipetteTip(state);
  state = attachFreshTip(state);
  state = aspirateReagent(state, 'sample').nextState;
  state = dispenseIntoWell(state, 'sample').nextState;
  state = ejectPipetteTip(state);

  state = attachFreshTip(state);
  state = aspirateReagent(state, 'hrp').nextState;
  for (const w of ['nc', 'pc', 'sample'] as const) {
    state = dispenseIntoWell(state, w).nextState;
  }
  state = stepIncubation37(state, 1);
  state = selectElisaTool(state, 'washer');
  for (let i = 0; i < 3; i++) state = performWashCycle(state).nextState;

  state = advanceToColorimetryScene(state).nextState;
  state = selectColorReagent(state, 'tmb');
  for (const w of ['blank', 'nc', 'pc', 'sample'] as const) {
    state = dispenseColorReagentIntoWell(state, w).nextState;
  }
  state = stepDarkIncubation(state, 1);
  assert.ok(
    getWellReactionIntensity(state, 'nc') > 0.5,
    'Contaminated NC must turn strong blue during TMB dark incubation'
  );

  state = selectColorReagent(state, 'stop');
  for (const w of ['blank', 'nc', 'pc', 'sample'] as const) {
    state = dispenseColorReagentIntoWell(state, w).nextState;
  }
  state = advanceToReaderScene(state).nextState;
  state = insertStripIntoReader(state);
  state = completeReaderScan(state);

  const od = computeElisaOpticalDensities(state);
  assert.equal(od.ncValid, false);
  assert.equal(od.assayValid, false);
  assert.equal(od.expectedVerdict, 'invalid');

  const evalRes = evaluateSandwichElisaRun(state, 'invalid');
  assert.equal(evalRes.verdictCorrect, true);
  assert.equal(evalRes.tipHygieneOk, false);
  assert.equal(evalRes.passed, false);
});

test('Mistake physics: washing fewer than 3 cycles leaves unbound HRP causing false-positive NC background', () => {
  const unwashedState = runCleanScene1And2(false, 1);
  assert.equal(unwashedState.residualUnboundHrp, true);
  assert.ok(
    getWellReactionIntensity(unwashedState, 'nc') > 0.35,
    'Incomplete wash (< 3 cycles) must produce false-positive NC background color'
  );

  const od = computeElisaOpticalDensities(unwashedState);
  assert.equal(od.ncValid, false);
  assert.equal(od.assayValid, false);
  assert.equal(od.expectedVerdict, 'invalid');

  const evalWrong = evaluateSandwichElisaRun(unwashedState, 'negative');
  assert.equal(evalWrong.verdictCorrect, false);
  assert.equal(evalWrong.washCompleteOk, false);
  assert.ok(evalWrong.accuracyScore < 70);
});

test('Compendial reference cites USP <1103> and ISO 15189 / CLSI EP12 with 450 nm wavelength', () => {
  assert.equal(ELISA_WAVELENGTH_NM, 450);
  assert.ok(ELISA_COMPENDIAL_REFERENCE.standardCode.includes('USP <1103>'));
  assert.ok(ELISA_COMPENDIAL_REFERENCE.standardCode.includes('ISO 15189'));
  assert.ok(ELISA_COMPENDIAL_REFERENCE.standardCode.includes('CLSI EP12'));
  assert.ok(ELISA_COMPENDIAL_REFERENCE.whyWeTest.ar.includes('450 nm'));
  assert.ok(ELISA_COMPENDIAL_REFERENCE.industries.ar.includes('المخابر الطبية والسريرية'));
});

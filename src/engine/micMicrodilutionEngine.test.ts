import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIC_FINAL_CONCENTRATIONS,
  MIC_TWO_X_CONCENTRATIONS,
  advanceToInoculationScene,
  advanceToReadingScene,
  aspirateAntibioticStock,
  aspirateBacterialInoculum,
  aspirateCamhbReservoir,
  aspirateSerial50FromWell,
  attachSterileTip,
  completeMicIncubation,
  createInitialMicState,
  dispenseCamhbToWell,
  dispenseSerial50ToWell,
  dispenseStockToA1,
  ejectPipetteToWaste,
  evaluateMicReport,
  getIncubatedWellReadings,
  inoculateWell,
  isScene1Complete,
  pumpMixSerialWell,
  sealMicroplate,
  selectMicVerdict,
  selectMicWell,
  setControlReadings,
  startMicRun,
} from './micMicrodilutionEngine';

test('Scene 1 enforces CAMHB 50/100 µL loading, fresh tip for 2× Stock, 1:2 serial dilution with 3-pump mixing, and A10->Waste discard (flagging A10->GC)', () => {
  let state = startMicRun('saureus-vancomycin', 'susceptible');
  assert.equal(state.scene, 1);

  // Attach sterile tip & load CAMHB into A2..A11 (50 µL) and A12 (100 µL)
  state = attachSterileTip(state).next;
  state = aspirateCamhbReservoir(state).next;
  for (let i = 1; i <= 11; i++) {
    state = dispenseCamhbToWell(state, i).next;
  }
  assert.equal(state.camhbLoadedAll, true);
  assert.equal(state.wells[0].volumeUl, 0);
  assert.equal(state.wells[1].volumeUl, 50);
  assert.equal(state.wells[10].volumeUl, 50); // A11 (GC)
  assert.equal(state.wells[11].volumeUl, 100); // A12 (SC)

  // Eject CAMHB tip, attach fresh tip, aspirate 100 µL of 2× Stock (64 µg/mL) -> A1
  state = ejectPipetteToWaste(state).next;
  state = attachSterileTip(state).next;
  const stockAsp = aspirateAntibioticStock(state);
  assert.equal(stockAsp.violation, undefined);
  state = stockAsp.next;
  state = dispenseStockToA1(state).next;
  assert.equal(state.stockLoadedA1, true);
  assert.equal(state.wells[0].volumeUl, 100);
  assert.equal(state.wells[0].preInocConcUgMl, 64);

  // Serial 1:2 dilution A1 -> A2 -> ... -> A10 with 3 vertical mix pumps per step
  for (let src = 0; src < 9; src++) {
    state = aspirateSerial50FromWell(state, src).next;
    assert.equal(state.wells[src].volumeUl, 50);
    state = dispenseSerial50ToWell(state, src + 1).next;
    assert.equal(state.wells[src + 1].volumeUl, 100);
    assert.equal(state.wells[src + 1].preInocConcUgMl, MIC_TWO_X_CONCENTRATIONS[src + 1]);
    assert.equal(state.pendingMixWell, src + 1);
    for (let p = 0; p < 3; p++) {
      state = pumpMixSerialWell(state, src + 1).next;
    }
    assert.equal(state.pendingMixWell, null);
  }

  // Aspirate final 50 µL from A10
  state = aspirateSerial50FromWell(state, 9).next;
  assert.equal(state.wells[9].volumeUl, 50);
  assert.equal(state.pipette.sourceWellIndex, 9);

  // Mistake test: trying to dispense final 50 µL from A10 into A11 (GC) triggers ANTIBIOTIC_INTO_GC
  const badGc = dispenseSerial50ToWell(state, 10);
  assert.equal(badGc.violation?.code, 'ANTIBIOTIC_INTO_GC');
  assert.equal(badGc.changed, false);

  // Correct discard into Waste Bin completes Scene 1 cleanly
  state = ejectPipetteToWaste(state).next;
  assert.equal(isScene1Complete(state), true);
  assert.equal(state.wells[9].volumeUl, 50);
  assert.equal(state.wells[10].volumeUl, 50);
  assert.equal(state.wells[11].volumeUl, 100);
});

test('Scene 2 inoculates A11..A1 (halving 2× concentrations to 32..0.06 µg/mL), blocks A12 (SC) inoculation, seals & incubates', () => {
  let state = createInitialMicState('ecoli-meropenem', 2, 'resistant');
  assert.equal(state.scene, 2);

  state = attachSterileTip(state).next;
  state = aspirateBacterialInoculum(state).next;

  // Attempting to inoculate A12 (SC) triggers INOCULATED_STERILITY_CONTROL and does not contaminate A12
  const badSc = inoculateWell(state, 11);
  assert.equal(badSc.violation?.code, 'INOCULATED_STERILITY_CONTROL');
  assert.equal(badSc.next.wells[11].inoculated, false);

  // Inoculate A11 (GC) -> A1 (low-to-high best practice)
  for (let i = 10; i >= 0; i--) {
    state = inoculateWell(state, i).next;
  }
  assert.equal(state.inoculatedCount, 11);
  for (let i = 0; i < 10; i++) {
    assert.equal(state.wells[i].volumeUl, 100);
    assert.equal(state.wells[i].finalConcUgMl, MIC_FINAL_CONCENTRATIONS[i]);
  }
  assert.equal(state.wells[10].volumeUl, 100); // GC = 50 CAMHB + 50 inoculum
  assert.equal(state.wells[11].volumeUl, 100); // SC = 100 CAMHB only
  assert.equal(state.wells[11].inoculated, false);

  // Seal & incubate
  state = sealMicroplate(state).next;
  assert.equal(state.plateSealed, true);
  state = completeMicIncubation(state).next;
  assert.equal(state.plateIncubated, true);

  const s3 = advanceToReadingScene(state);
  assert.equal(s3.scene, 3);
});

test('Scene 3 validates CLSI M100 S/I/R breakpoints, detects #1 highest-turbid-well mistake, and catches Invalid QC runs (SC+ and GC-)', () => {
  // 1. S. aureus vs. Vancomycin (Intermediate VISA: MIC = 4 µg/mL -> A4 index 3)
  let visa = createInitialMicState('saureus-vancomycin', 3, 'intermediate');
  const visaReadings = getIncubatedWellReadings('saureus-vancomycin', 'intermediate');
  assert.equal(visaReadings[3].hasGrowthButton, false); // A4 (4 µg/mL) = lowest clear well
  assert.equal(visaReadings[4].hasGrowthButton, true); // A5 (2 µg/mL) = highest turbid well
  assert.equal(visaReadings[10].hasGrowthButton, true); // GC +
  assert.equal(visaReadings[11].hasGrowthButton, false); // SC -

  // Test #1 student mistake: clicking A5 (highest turbid well) instead of A4 (lowest clear well)
  visa = setControlReadings(visa, 'positive', 'clear');
  visa = selectMicWell(visa, 4);
  visa = selectMicVerdict(visa, 'I');
  const mistakeEval = evaluateMicReport(visa).evaluation;
  assert.equal(mistakeEval.micWellCorrect, false);
  assert.equal(mistakeEval.clickedHighestTurbidMistake, true);

  // Correct A4 selection -> 100% pass
  visa = selectMicWell(visa, 3);
  const passEval = evaluateMicReport(visa).evaluation;
  assert.equal(passEval.score, 100);
  assert.equal(passEval.passed, true);
  assert.equal(passEval.expectedMicValueUgMl, 4);

  // 2. E. coli vs. Meropenem (Resistant CRE: MIC = 8 µg/mL -> A3 index 2)
  let cre = createInitialMicState('ecoli-meropenem', 3, 'resistant');
  cre = setControlReadings(cre, 'positive', 'clear');
  cre = selectMicWell(cre, 2);
  cre = selectMicVerdict(cre, 'R');
  const creEval = evaluateMicReport(cre).evaluation;
  assert.equal(creEval.score, 100);
  assert.equal(creEval.passed, true);
  assert.equal(creEval.expectedMicValueUgMl, 8);

  // 3. Invalid QC Run: contaminated turbid SC (A12)
  let badScRun = createInitialMicState('saureus-vancomycin', 3, 'invalid-sc-turbid');
  const badScReadings = getIncubatedWellReadings('saureus-vancomycin', 'invalid-sc-turbid');
  assert.equal(badScReadings[11].hasGrowthButton, true); // SC turbid!
  badScRun = setControlReadings(badScRun, 'positive', 'turbid');
  badScRun = selectMicVerdict(badScRun, 'invalid-qc');
  const badScEval = evaluateMicReport(badScRun).evaluation;
  assert.equal(badScEval.score, 100);
  assert.equal(badScEval.passed, true);

  // 4. Invalid QC Run: failed no-growth GC (A11)
  let badGcRun = createInitialMicState('ecoli-meropenem', 3, 'invalid-gc-clear');
  const badGcReadings = getIncubatedWellReadings('ecoli-meropenem', 'invalid-gc-clear');
  assert.equal(badGcReadings[10].hasGrowthButton, false); // GC clear!
  badGcRun = setControlReadings(badGcRun, 'negative', 'clear');
  badGcRun = selectMicVerdict(badGcRun, 'invalid-qc');
  const badGcEval = evaluateMicReport(badGcRun).evaluation;
  assert.equal(badGcEval.score, 100);
  assert.equal(badGcEval.passed, true);
});

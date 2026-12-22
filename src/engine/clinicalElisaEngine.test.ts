import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXAM_CASE_POOL,
  TRAINING_CASE_IDS,
  getMolecularCase,
  selectExamCaseId,
} from '../data/molecularCases';
import {
  CALCULATOR_LAB_IDS,
  FULL_EXAM_PHYSICS_LAB_IDS,
  MEDIA_GUIDE_LAB_IDS,
} from '../data/labRegistry';
import {
  REQUIRED_WASH_PASSES,
  applyDispenseToWell,
  computeElisaOdReadings,
  createInitialClinicalElisaState,
  evaluateClinicalElisa,
  type ClinicalElisaState,
  type ElisaWellId,
} from './clinicalElisaEngine';

function buildCleanRunState(
  mode: 'training' | 'exam',
  caseId: 'down-tsh' | 'cml-hbsag' | 'healthy-control'
): ClinicalElisaState {
  const c = getMolecularCase(caseId);
  let s = createInitialClinicalElisaState(mode, caseId);
  s.barcodeVerified = true;
  s.tourniquetApplied = true;
  s.tourniquetSeconds = 32;
  s.tourniquetRemoved = true;
  s.alcoholWiped = true;
  s.selectedTube = 'sst-yellow';
  s.needleInserted = true;
  s.needleRemoved = true;
  s.tubeFillPct = 100;
  s.gauzeApplied = true;
  s.inversionCount = 3;
  s.tubeOnClotRack = true;
  s.clotProgressPct = 100;
  s.sampleLoadedInRotor = true;
  s.balanceLoadedInRotor = true;
  s.rotorLidClosed = true;
  s.centrifugeProgressPct = 100;
  s.serumSeparated = true;
  s.incubation1Done = true;
  s.incubation2Done = true;

  (['nc', 'pc', 'pt1', 'pt2'] as ElisaWellId[]).forEach((wid) => {
    s.wells[wid] = {
      ...s.wells[wid],
      sampleAdded: true,
      sampleSource: wid === 'nc' ? 'nc' : wid === 'pc' ? 'pc' : 'patient',
      washCount1: REQUIRED_WASH_PASSES,
      conjugateAdded: true,
      washCount2: REQUIRED_WASH_PASSES,
      tmbAdded: true,
      stopAdded: true,
    };
  });

  const od = computeElisaOdReadings(s);
  s.measuredOd = od;
  s.readComplete = true;
  const mean = (od.pt1 + od.pt2) / 2;
  s.enteredSco = (mean / c.elisa.cutoffOd).toFixed(2);
  s.labVerdictChoice = c.elisa.cleanExpectedVerdict;
  s.clinicalActionChoice = c.elisa.correctClinicalAction;
  s.submitted = true;
  return s;
}

test('clinical-elisa-diagnostics registry capability flags match Batch 2 contract', () => {
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('clinical-elisa-diagnostics'), false);
  assert.equal(CALCULATOR_LAB_IDS.has('clinical-elisa-diagnostics'), true);
  assert.equal(FULL_EXAM_PHYSICS_LAB_IDS.has('clinical-elisa-diagnostics'), true);
});

test('molecularCases supports training cases and deterministic exam random pool', () => {
  assert.deepEqual(TRAINING_CASE_IDS, ['down-tsh', 'cml-hbsag']);
  assert.deepEqual(EXAM_CASE_POOL, ['down-tsh', 'cml-hbsag', 'healthy-control']);
  assert.equal(selectExamCaseId(() => 0.0), 'down-tsh');
  assert.equal(selectExamCaseId(() => 0.5), 'cml-hbsag');
  assert.equal(selectExamCaseId(() => 0.99), 'healthy-control');
});

test('clean SOP runs achieve 100% score across all 3 clinical cases', () => {
  // Case A: Layan — Down Syndrome TSH screen
  const downEval = evaluateClinicalElisa(buildCleanRunState('training', 'down-tsh'));
  assert.equal(downEval.passed, true);
  assert.equal(downEval.score, 100);
  assert.equal(downEval.qcValid, true);
  assert.equal(downEval.preanalyticalOk, true);
  assert.equal(downEval.computedSco, 3.62);
  assert.equal(downEval.expectedLabVerdict, 'valid-positive');

  // Case B: Karim — CML Pre-TKI HBsAg Positive
  const cmlEval = evaluateClinicalElisa(buildCleanRunState('exam', 'cml-hbsag'));
  assert.equal(cmlEval.passed, true);
  assert.equal(cmlEval.score, 100);
  assert.equal(cmlEval.expectedLabVerdict, 'valid-positive');
  assert.equal(cmlEval.expectedClinicalAction, 'hepatology-prophylaxis-pre-tki');

  // Case C: Sami — Healthy Control HBsAg Negative
  const ctrlEval = evaluateClinicalElisa(buildCleanRunState('exam', 'healthy-control'));
  assert.equal(ctrlEval.passed, true);
  assert.equal(ctrlEval.score, 100);
  assert.equal(ctrlEval.expectedLabVerdict, 'valid-negative');
  assert.ok(ctrlEval.computedSco < 1.0);
});

test('Exam Mode consequence physics accurately shifts OD₄₅₀ and updates expected rejection verdicts', () => {
  // 1. Hemolysis (+0.42 OD₄₅₀) on healthy control creates false-positive bias → reject redraw
  const hem = buildCleanRunState('exam', 'healthy-control');
  hem.hemolyzed = true;
  hem.measuredOd = computeElisaOdReadings(hem);
  const hemEval = evaluateClinicalElisa(hem);
  assert.ok(hem.measuredOd.pt1 >= 0.49);
  assert.equal(hemEval.preanalyticalOk, false);
  assert.equal(hemEval.expectedLabVerdict, 'reject-preanalytical-redraw');
  assert.ok(hemEval.autopsyFindings.some((f) => f.code === 'hemolysis'));

  // 2. Wrong anticoagulant tube (EDTA / Heparin) → matrix interference & redraw verdict
  const edta = buildCleanRunState('exam', 'down-tsh');
  edta.selectedTube = 'edta-purple';
  edta.measuredOd = computeElisaOdReadings(edta);
  const edtaEval = evaluateClinicalElisa(edta);
  assert.ok(edta.measuredOd.pt1 < 1.62);
  assert.equal(edtaEval.wrongTube, true);
  assert.equal(edtaEval.expectedLabVerdict, 'reject-preanalytical-redraw');

  // 3. Reused PC tip into NC → NC OD₄₅₀ jumps to ≥ 0.92 (QC Invalid!)
  let contam = buildCleanRunState('exam', 'cml-hbsag');
  contam = applyDispenseToWell(contam, 'nc', 'pc');
  contam.measuredOd = computeElisaOdReadings(contam);
  const contamEval = evaluateClinicalElisa(contam);
  assert.ok(contam.measuredOd.nc >= 0.92);
  assert.equal(contamEval.ncContaminated, true);
  assert.equal(contamEval.qcValid, false);
  assert.equal(contamEval.expectedLabVerdict, 'invalid-qc-repeat');

  // 4. Skipped washes (<3×) → unbound HRP background (+0.55 OD₄₅₀)
  const noWash = buildCleanRunState('exam', 'healthy-control');
  noWash.wells.nc.washCount1 = 0;
  noWash.measuredOd = computeElisaOdReadings(noWash);
  const noWashEval = evaluateClinicalElisa(noWash);
  assert.ok(noWash.measuredOd.nc >= 0.59);
  assert.equal(noWashEval.washIncomplete, true);
  assert.equal(noWashEval.expectedLabVerdict, 'invalid-qc-repeat');

  // 5. Skipped H₂SO₄ stop solution → depressed OD₄₅₀ (×0.42)
  const noStop = buildCleanRunState('exam', 'down-tsh');
  noStop.wells.pt1.stopAdded = false;
  noStop.measuredOd = computeElisaOdReadings(noStop);
  const noStopEval = evaluateClinicalElisa(noStop);
  assert.ok(noStop.measuredOd.pt1 < 0.75);
  assert.equal(noStopEval.stopSkipped, true);
  assert.equal(noStopEval.expectedLabVerdict, 'invalid-qc-repeat');

  // 6. Tourniquet > 60s → +0.12 OD₄₅₀ hemoconcentration warning
  const tq = buildCleanRunState('exam', 'healthy-control');
  tq.tourniquetExceeded60s = true;
  tq.measuredOd = computeElisaOdReadings(tq);
  const tqEval = evaluateClinicalElisa(tq);
  assert.equal(tq.measuredOd.pt1, 0.20);
  assert.ok(tqEval.autopsyFindings.some((f) => f.code === 'tourniquet-time'));
});

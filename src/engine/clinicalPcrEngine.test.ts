import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALCULATOR_LAB_IDS,
  FULL_EXAM_PHYSICS_LAB_IDS,
  MEDIA_GUIDE_LAB_IDS,
} from '../data/labRegistry';
import { PCR_TRAINING_CASE_IDS, getMolecularCase } from '../data/molecularCases';
import {
  computeGelSimulation,
  computeMicroUvReadings,
  createInitialClinicalPcrState,
  evaluateClinicalPcr,
  type ClinicalPcrState,
} from './clinicalPcrEngine';

function buildCleanPcrRun(
  mode: 'training' | 'exam',
  caseId: 'cml-hbsag' | 'down-tsh' | 'healthy-control'
): ClinicalPcrState {
  const c = getMolecularCase(caseId);
  const s = createInitialClinicalPcrState(mode, caseId);
  s.barcodeVerified = true;
  s.tourniquetApplied = true;
  s.tourniquetRemoved = true;
  s.alcoholWiped = true;
  s.selectedTube = 'edta-purple';
  s.needleInserted = true;
  s.tubeFillPct = 100;
  s.gauzeApplied = true;
  s.inversionCount = 8;
  s.buffyLoaded = true;
  s.lysisAdded = true;
  s.ethanolAdded = true;
  s.elutionAdded = true;
  s.extractionBalanceLoaded = true;
  s.columnSpun = true;
  s.dnaEluted = true;
  s.microUvMeasured = true;
  (['ntc', 'pc', 'pt'] as const).forEach((t) => {
    s.pcrTubes[t].masterMixAdded = true;
    s.pcrTubes[t].taqAdded = true;
    s.pcrTubes[t].templateAdded = true;
    s.pcrTubes[t].templateSource = t === 'ntc' ? 'h2o' : t === 'pc' ? 'pc-dna' : 'pt-dna';
  });
  s.stripInCycler = true;
  s.cyclerLidClosed = true;
  s.annealingTempC = 58;
  s.cyclerComplete = true;
  s.combRemoved = true;
  (['ladder', 'ntc', 'pc', 'pt'] as const).forEach((w) => {
    s.gelWells[w] = { loaded: true, source: w };
  });
  s.blackPlugSocket = 'top';
  s.redPlugSocket = 'bottom';
  s.electrophoresisComplete = true;
  s.gelOnUv = true;
  s.uvShieldClosed = true;
  s.enteredPurity = computeMicroUvReadings(s).purityRatio.toFixed(2);
  s.enteredTargetBp = String(c.pcr.targetBandBp);
  s.labVerdictChoice = c.pcr.expectedVerdict;
  s.clinicalActionChoice = c.pcr.correctClinicalAction;
  s.submitted = true;
  return s;
}

test('clinical-pcr-electrophoresis registry capability flags match Batch 3 contract', () => {
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('clinical-pcr-electrophoresis'), false);
  assert.equal(CALCULATOR_LAB_IDS.has('clinical-pcr-electrophoresis'), true);
  assert.equal(FULL_EXAM_PHYSICS_LAB_IDS.has('clinical-pcr-electrophoresis'), true);
  assert.deepEqual(PCR_TRAINING_CASE_IDS, ['cml-hbsag', 'down-tsh']);
});

test('clean SOP runs score 100% with exact band profiles across all 3 cases', () => {
  // CML BCR-ABL1 (250 + 385 bp)
  const cml = evaluateClinicalPcr(buildCleanPcrRun('training', 'cml-hbsag'));
  assert.equal(cml.passed, true);
  assert.equal(cml.score, 100);
  assert.deepEqual(cml.gel.pt.bands.map((b) => b.bp), [250, 385]);
  assert.equal(cml.gel.ntc.bands.length, 0);

  // Down D21S11 tri-allelic (180 + 260 + 310 + 360 bp)
  const down = evaluateClinicalPcr(buildCleanPcrRun('training', 'down-tsh'));
  assert.equal(down.passed, true);
  assert.equal(down.score, 100);
  assert.deepEqual(down.gel.pt.bands.map((b) => b.bp), [180, 260, 310, 360]);

  // Healthy Control (ABL1 250 bp only)
  const ctrl = evaluateClinicalPcr(buildCleanPcrRun('exam', 'healthy-control'));
  assert.equal(ctrl.passed, true);
  assert.equal(ctrl.score, 100);
  assert.deepEqual(ctrl.gel.pt.bands.map((b) => b.bp), [250]);
  assert.equal(ctrl.expectedLabVerdict, 'approve-negative');
});

test('Exam Mode consequence physics accurately triggers Taq inhibition, SST loss, NTC contamination, thermal errors, and reversed poles', () => {
  // 1. Green Heparin: Micro-UV looks normal, BUT Taq poisoned → 0 bands in Pt lane
  const hep = buildCleanPcrRun('exam', 'cml-hbsag');
  hep.selectedTube = 'heparin-green';
  assert.ok(computeMicroUvReadings(hep).concNgUl > 50);
  const hepGel = computeGelSimulation(hep);
  assert.equal(hepGel.pt.bands.length, 0);
  assert.ok(hepGel.pc.bands.length === 2);
  assert.equal(evaluateClinicalPcr(hep).expectedLabVerdict, 'reject-rerun');

  // 2. Yellow SST: negligible DNA (4 ng/µL, A260 = 0.08)
  const sst = buildCleanPcrRun('exam', 'cml-hbsag');
  sst.selectedTube = 'sst-yellow';
  assert.equal(computeMicroUvReadings(sst).concNgUl, 4.0);
  assert.equal(computeMicroUvReadings(sst).a260, 0.08);
  assert.equal(computeGelSimulation(sst).pt.bands.length, 0);

  // 3. Skipped ethanol wash: purity drops to 1.38
  const contamEth = buildCleanPcrRun('exam', 'cml-hbsag');
  contamEth.ethanolAdded = false;
  assert.equal(computeMicroUvReadings(contamEth).purityRatio, 1.38);

  // 4. NTC contamination → false-positive glowing band
  const ntc = buildCleanPcrRun('exam', 'healthy-control');
  ntc.pcrTubes.ntc.contaminatedByPositive = true;
  assert.ok(computeGelSimulation(ntc).ntc.bands.length > 0);
  assert.equal(evaluateClinicalPcr(ntc).expectedLabVerdict, 'reject-rerun');

  // 5. Annealing too high (>65 °C) → 0 bands in PC & Pt
  const highT = buildCleanPcrRun('exam', 'cml-hbsag');
  highT.annealingTempC = 68;
  assert.equal(computeGelSimulation(highT).pc.bands.length, 0);
  assert.equal(computeGelSimulation(highT).pt.bands.length, 0);

  // 6. Annealing too low (<50 °C) → non-specific smear bands
  const lowT = buildCleanPcrRun('exam', 'cml-hbsag');
  lowT.annealingTempC = 46;
  assert.equal(computeGelSimulation(lowT).pt.smeared, true);
  assert.ok(computeGelSimulation(lowT).pt.bands.some((b) => b.isNonSpecific));

  // 7. Reversed electrodes → empty gel (backward migration)
  const rev = buildCleanPcrRun('exam', 'cml-hbsag');
  rev.redPlugSocket = 'top';
  rev.blackPlugSocket = 'bottom';
  const revGel = computeGelSimulation(rev);
  assert.equal(revGel.ladder.bands.length, 0);
  assert.equal(revGel.pt.migratedBackward, true);
  assert.equal(evaluateClinicalPcr(rev).expectedLabVerdict, 'reject-rerun');

  // 8. Missing DNA ladder
  const noLadder = buildCleanPcrRun('exam', 'cml-hbsag');
  noLadder.gelWells.ladder.loaded = false;
  assert.equal(computeGelSimulation(noLadder).ladder.bands.length, 0);
  assert.equal(evaluateClinicalPcr(noLadder).ladderSkipped, true);
});

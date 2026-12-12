import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPENDIAL_ORGANISMS,
  getCompendialOrganism,
  getCompendialOrganismsByGroup,
} from '../data/compendialOrganisms';
import {
  OBJECTIVE_FOCAL_PLANES,
  computeIlluminationStatus,
  computeOpticalBlurPx,
  createInitialMicroscopeState,
  evaluateMicroscopeSop,
  getNextMicroscopeStage,
  isMicroscopeViewSharp,
} from './microscopeEngine';
import { getBiochemicalGrowthProfile } from './streakEngine';

test('compendial organism catalog contains 5 QC bacteria and 2 fungi with USP/EP/ISO specs', () => {
  const bacteria = getCompendialOrganismsByGroup('bacteria');
  const fungi = getCompendialOrganismsByGroup('fungi');

  assert.equal(COMPENDIAL_ORGANISMS.length, 7);
  assert.equal(bacteria.length, 5);
  assert.equal(fungi.length, 2);

  // Bacteria require Gram stain & 30-35C
  for (const b of bacteria) {
    assert.equal(b.preferredStain, 'gram');
    assert.equal(b.incubation.tempLabel, '30–35 °C');
  }
  // Fungi require LPCB stain, SDA medium & 20-25C
  for (const f of fungi) {
    assert.equal(f.preferredStain, 'lpcb');
    assert.equal(f.expectedMedium, 'sda');
    assert.equal(f.incubation.tempLabel, '20–25 °C');
  }

  // E. coli is inhibited on MSA, P. aeruginosa grows blue-green on TSA
  const ecoliMsa = getBiochemicalGrowthProfile('ecoli-pure', 'msa');
  assert.equal(ecoliMsa.canGrow, false);
  const pseudoTsa = getBiochemicalGrowthProfile('pseudomonas-aeruginosa', 'tsa');
  assert.equal(pseudoTsa.canGrow, true);
  assert.equal(pseudoTsa.isDifferentialSuccess, true);
});

test('100x oil-immersion physics enforces blur without immersion oil and sharpens with oil drop', () => {
  const base = createInitialMicroscopeState('staph-aureus', true);
  const plane100 = OBJECTIVE_FOCAL_PLANES[100];

  const dryAt100 = {
    ...base,
    preCleanedOcular: true,
    preCleanedObjective: true,
    colonyPicked: true,
    stainApplied: 'gram' as const,
    slideMounted: true,
    powerOn: true,
    illuminationPct: 65,
    objective: 100 as const,
    coarseFocus: plane100.coarseTarget,
    fineFocus: plane100.fineTarget,
    oilApplied: false,
  };

  assert.ok(computeOpticalBlurPx(dryAt100) >= 9.5);
  assert.equal(isMicroscopeViewSharp(dryAt100), false);

  const oiledAt100 = {
    ...dryAt100,
    oilApplied: true,
  };

  assert.ok(computeOpticalBlurPx(oiledAt100) <= 0.5);
  assert.equal(isMicroscopeViewSharp(oiledAt100), true);
  assert.equal(computeIlluminationStatus(65, true), 'optimal');
  assert.equal(computeIlluminationStatus(15, true), 'too-dark');
  assert.equal(computeIlluminationStatus(95, true), 'overexposed');
});

test('full Optical Microscope SOP achieves 100% score and combines with linked Petri dish score', () => {
  const st = createInitialMicroscopeState('aspergillus-brasiliensis', true);
  assert.equal(getNextMicroscopeStage(st), 'clean-pre');

  const completed = {
    ...st,
    preCleanedOcular: true,
    preCleanedObjective: true,
    colonyPicked: true,
    stainApplied: getCompendialOrganism('aspergillus-brasiliensis').preferredStain,
    slideMounted: true,
    powerOn: false,
    illuminationPct: 62,
    objective: 4 as const,
    visitedObjectives: [4, 10, 40, 100] as Array<4 | 10 | 40 | 100>,
    oilApplied: true,
    viewedSharpAt100x: true,
    identifiedOrganismId: 'aspergillus-brasiliensis' as const,
    postCleaned100x: true,
    stageLoweredPostUse: true,
    lampTurnedOffPostUse: true,
  };

  assert.equal(getNextMicroscopeStage(completed), 'complete');

  const standaloneEval = evaluateMicroscopeSop(completed);
  assert.equal(standaloneEval.sopScore, 100);
  assert.equal(standaloneEval.passed, true);
  assert.equal(standaloneEval.identificationCorrect, true);

  const combinedEval = evaluateMicroscopeSop(completed, 88);
  assert.equal(combinedEval.combinedScore, 94);
  assert.equal(combinedEval.passed, true);

  // Skipping post-use cleanup reduces SOP score below 100%
  const skippedCleanup = evaluateMicroscopeSop({
    ...completed,
    postCleaned100x: false,
    stageLoweredPostUse: false,
    lampTurnedOffPostUse: false,
  });
  assert.equal(skippedCleanup.sopScore, 80);
  assert.equal(skippedCleanup.postCleanupDone, false);
});

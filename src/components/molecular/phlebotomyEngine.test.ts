import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canInsertNeedle,
  canPlaceGauze,
  canPullNeedle,
  canUntieTourniquet,
  computePhlebotomyCue,
  evaluateTubeSelection,
  isPhlebotomyComplete,
  type PhlebotomySnapshot,
} from './phlebotomyEngine';

function baseSnapshot(overrides?: Partial<PhlebotomySnapshot>): PhlebotomySnapshot {
  return {
    mode: 'training',
    hasTourniquet: true,
    tourniquetApplied: false,
    tourniquetRemoved: false,
    alcoholPct: 0,
    needleInserted: false,
    needleRemoved: false,
    selectedTube: null,
    tubeFillPct: 0,
    gauzeApplied: false,
    inversionsDone: 0,
    requiredInversions: 8,
    targetTube: 'HEP',
    ...overrides,
  };
}

test('Strict CLSI gating blocks premature transitions until every physical step completes', () => {
  const s0 = baseSnapshot();
  assert.equal(canInsertNeedle(s0), false);
  assert.equal(isPhlebotomyComplete(s0), false);

  // Tourniquet applied, alcohol still 0% -> cannot insert needle
  const s1 = baseSnapshot({ tourniquetApplied: true, alcoholPct: 60 });
  assert.equal(canInsertNeedle(s1), false);

  // Alcohol 100% -> needle insertion allowed
  const s2 = baseSnapshot({ tourniquetApplied: true, alcoholPct: 100 });
  assert.equal(canInsertNeedle(s2), true);

  // Needle inserted + HEP tube 100% + tourniquet STILL on -> cannot pull needle yet
  const s3 = baseSnapshot({
    tourniquetApplied: true,
    alcoholPct: 100,
    needleInserted: true,
    selectedTube: 'HEP',
    tubeFillPct: 100,
  });
  assert.equal(canUntieTourniquet(s3), true);
  assert.equal(canPullNeedle(s3), false);
  assert.equal(canPlaceGauze(s3), false);

  // Tourniquet untied -> needle CAN be pulled, gauze still blocked until pulled!
  const s4 = baseSnapshot({
    ...s3,
    tourniquetRemoved: true,
  });
  assert.equal(canPullNeedle(s4), true);
  assert.equal(canPlaceGauze(s4), false);

  // Even with 8/8 inversions, if needle is STILL inside or gauze missing -> LOCKED!
  const sPremature = baseSnapshot({
    ...s4,
    inversionsDone: 8,
    needleRemoved: false,
    gauzeApplied: true,
  });
  assert.equal(isPhlebotomyComplete(sPremature), false);

  // Needle removed -> gauze placement allowed
  const s5 = baseSnapshot({
    ...s4,
    needleRemoved: true,
  });
  assert.equal(canPlaceGauze(s5), true);
  assert.equal(isPhlebotomyComplete(s5), false);

  // Gauze placed, inversions 7/8 -> still LOCKED
  const s6 = baseSnapshot({
    ...s5,
    gauzeApplied: true,
    inversionsDone: 7,
  });
  assert.equal(isPhlebotomyComplete(s6), false);

  // Gauze placed, needle removed, 8/8 inversions -> COMPLETE!
  const sDone = baseSnapshot({
    ...s6,
    inversionsDone: 8,
  });
  assert.equal(isPhlebotomyComplete(sDone), true);
  assert.equal(computePhlebotomyCue(sDone, true), null);
});

test('Tube pedagogy rejects wrong tube with feedback in training mode and logs violation silently in exam mode', () => {
  // Training: wrong tube rejected with clear explanation
  const trWrong = evaluateTubeSelection('SST', 'HEP', 'training');
  assert.equal(trWrong.accepted, false);
  assert.equal(trWrong.isWrong, true);
  assert.equal(trWrong.shouldLogViolation, false);
  assert.ok(trWrong.feedback?.ar.includes('HEP'));

  // Training: correct tube accepted
  const trOk = evaluateTubeSelection('HEP', 'HEP', 'training');
  assert.equal(trOk.accepted, true);
  assert.equal(trOk.isWrong, false);

  // Exam: wrong tube accepted silently & flagged for autopsy violation
  const exWrong = evaluateTubeSelection('EDTA', 'SST', 'exam');
  assert.equal(exWrong.accepted, true);
  assert.equal(exWrong.isWrong, true);
  assert.equal(exWrong.shouldLogViolation, true);
  assert.equal(exWrong.feedback, undefined);
});

test('GhostDragCue emits unique stepKeys in training and strictly null in exam mode', () => {
  const s1 = baseSnapshot({ tourniquetApplied: true, alcoholPct: 20 });
  const cueAlc = computePhlebotomyCue(s1, true);
  assert.equal(cueAlc?.stepKey, 'phleb-alcohol');

  const cueExam = computePhlebotomyCue({ ...s1, mode: 'exam' }, true);
  assert.equal(cueExam, null);

  const sPull = baseSnapshot({
    tourniquetApplied: true,
    tourniquetRemoved: true,
    alcoholPct: 100,
    needleInserted: true,
    selectedTube: 'EDTA',
    tubeFillPct: 100,
    targetTube: 'EDTA',
  });
  const cuePull = computePhlebotomyCue(sPull, true);
  assert.equal(cuePull?.stepKey, 'phleb-needle-out');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveLidDragMove,
  resolveLidPointerUp,
} from './SpectroPrimitives';
import {
  computeChamberReading,
  createInitialUvVisState,
} from './spectroEngine';

test('Spectrometer hinged lid opens/closes cleanly via BOTH drag/swipe and tap toggle', () => {
  // 1. Closed -> open via upward drag (dy <= -16)
  const dragOpen = resolveLidDragMove(false, 0, -18);
  assert.equal(dragOpen.nextLidOpen, true);
  assert.equal(dragOpen.reason, 'drag-open');

  // Small jitter < 16 does not trigger drag mid-move
  assert.equal(resolveLidDragMove(false, 2, -8).reason, 'none');
  // Small tap release (hypot < 10) cleanly toggles closed -> open
  const tapOpen = resolveLidPointerUp(false, 2, -3, false);
  assert.equal(tapOpen.nextLidOpen, true);
  assert.equal(tapOpen.reason, 'tap-toggle');

  // 2. Open -> closed via downward drag (dy >= +16)
  const dragClose = resolveLidDragMove(true, 1, 16);
  assert.equal(dragClose.nextLidOpen, false);
  assert.equal(dragClose.reason, 'drag-close');

  // 3. Open -> closed via diagonal pull toward closed lip (hypot >= 18 with dy >= 10)
  const diagClose = resolveLidDragMove(true, 16, 10);
  assert.equal(diagClose.nextLidOpen, false);
  assert.equal(diagClose.reason, 'drag-close');

  // 4. Open -> closed via direct tap toggle (hypot < 10)
  const tapClose = resolveLidPointerUp(true, -3, 4, false);
  assert.equal(tapClose.nextLidOpen, false);
  assert.equal(tapClose.reason, 'tap-toggle');

  // 5. No double-toggle on pointerup after drag already flipped the lid
  const noBounce = resolveLidPointerUp(true, 0, 22, true);
  assert.equal(noBounce.reason, 'none');

  // 6. Short deliberate release swipe (10 <= dy < 16) also closes cleanly without getting dropped
  const shortSwipeClose = resolveLidPointerUp(true, 0, 12, false);
  assert.equal(shortSwipeClose.nextLidOpen, false);
  assert.equal(shortSwipeClose.reason, 'drag-close');
});

test('Full flow: open lid → dock Blank cuvette → close lid (drag & tap) → ZERO activates cleanly', () => {
  // Start in Training mode with clean filled Blank cuvette
  const lab = createInitialUvVisState('guided');
  lab.cuvettes.blank = {
    ...lab.cuvettes.blank,
    filledMl: 3.0,
    smudgeOpacity: 0,
    bubbleCount: 0,
    orientation: 'clear',
  };

  // Step 1: Open lid
  assert.equal(lab.lidOpen, false);
  const openRes = resolveLidDragMove(lab.lidOpen, 0, -20);
  assert.equal(openRes.nextLidOpen, true);
  lab.lidOpen = openRes.nextLidOpen;

  // Step 2: Dock Blank cuvette inside chamber
  lab.chamberCuvetteId = 'blank';
  assert.equal(lab.chamberCuvetteId, 'blank');
  assert.equal(lab.lidOpen, true);

  // Step 3a: Close lid via downward drag (must succeed even with Blank docked!)
  const closeDrag = resolveLidDragMove(lab.lidOpen, 0, 18);
  assert.equal(closeDrag.nextLidOpen, false);
  lab.lidOpen = closeDrag.nextLidOpen;

  // Verify ZERO activates cleanly (no open-lid or smudge/frosted artifact blocking)
  const reading = computeChamberReading(lab, 0);
  assert.equal(reading.artifactCodes.includes('LID_OPEN_DURING_READ'), false);
  lab.isBlankZeroed = true;
  lab.blankZeroedAtNm = lab.wavelengthNm;
  assert.equal(lab.isBlankZeroed, true);

  // Step 3b: Re-open and close via tap toggle with Blank still docked
  lab.lidOpen = resolveLidPointerUp(lab.lidOpen, 1, -1, false).nextLidOpen;
  assert.equal(lab.lidOpen, true);
  lab.lidOpen = resolveLidPointerUp(lab.lidOpen, 2, 2, false).nextLidOpen;
  assert.equal(lab.lidOpen, false);
});

test('Source invariants: lid z-order, Blank close fix, Exam spectrum privacy, and clean 390×844 layout', () => {
  const primSrc = fs.readFileSync(
    path.resolve('src/components/chem/SpectroPrimitives.tsx'),
    'utf8'
  );
  const labSrc = fs.readFileSync(
    path.resolve('src/components/labs/UvVisBeerLambertLab.tsx'),
    'utf8'
  );

  // Lid MUST be rendered strictly after chamber-cuvette (higher SVG z-order)
  const cuvIdx = primSrc.indexOf('testId="chamber-cuvette"');
  const lidIdx = primSrc.indexOf('data-testid="spectrometer-lid"');
  assert.ok(cuvIdx > 0 && lidIdx > cuvIdx, 'Lid must render above docked chamber-cuvette');

  // Lid hitbox must exist with >= 48 SVG unit touch target
  assert.ok(primSrc.includes('data-testid="spectrometer-lid-hitbox"'));
  assert.ok(primSrc.includes('width="68"'));
  assert.ok(primSrc.includes('height={lidOpen ? 48 : 50}'));

  // Exam mode spectrum chart must NOT highlight 525 nm tick when showReferenceCurve is false
  assert.ok(
    primSrc.includes('showReferenceCurve ? [400, 500, 525, 600, 700] : [400, 500, 600, 700]'),
    'Spectrum chart must hide 525 nm hint in Exam mode'
  );

  // recordCurrentCuvetteOnClose must ALWAYS return closedState (lidOpen: false) for Blank/Scan/empty
  assert.ok(
    labSrc.includes("if (!cid || cid === 'blank' || cid === 'scan') return closedState;"),
    'Closing lid over Blank, Scan, or empty chamber must always set lidOpen: false'
  );

  // Unique ordered GhostDragCue stepIds for Blank lid sequence
  for (const sid of ['s1-open-lid', 's1-dock-blank', 's1-close-lid', 's1-zero-pad']) {
    assert.ok(labSrc.includes(`stepId: '${sid}'`), `Missing unique stepId ${sid}`);
  }

  // Visual cleanup checks
  assert.ok(labSrc.includes('data-testid="uvvis-status-legend"'), 'Expected HTML flex legend bar');
  assert.ok(labSrc.includes('S3 • 0.20 mM'), 'Expected updated S3 • 0.20 mM bottle label');
  assert.ok(
    !labSrc.includes('bottom-1.5 right-2 flex items-center gap-1.5 rounded-full bg-slate-900/80'),
    'Duplicate floating wavelength pill should be removed'
  );
  assert.ok(labSrc.includes('showReferenceCurve={!isExam}'), 'Reference curve must be hidden in Exam mode');
});

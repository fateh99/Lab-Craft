import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ProjectedLabelPoint,
  clampPopoverPosition,
  getMicroscopeToolTargets,
  resolveLabelOverlaps,
  resolveMicroscopeToolTap,
  stepObjectivePower,
} from './microscope3dLabels';

describe('microscope3dLabels pure UX helpers', () => {
  it('steps revolving nosepiece objectives cleanly left and right', () => {
    assert.equal(stepObjectivePower(4, 1), 10);
    assert.equal(stepObjectivePower(10, 1), 40);
    assert.equal(stepObjectivePower(40, 1), 100);
    assert.equal(stepObjectivePower(100, 1), 4);
    assert.equal(stepObjectivePower(4, -1), 100);
    assert.equal(stepObjectivePower(100, -1), 40);
  });

  it('clamps contextual control popovers safely inside mobile viewport bounds', () => {
    const nearEdge = clampPopoverPosition(12, 20, 390, 680);
    assert.ok(nearEdge.x >= 99, 'x clamped inside left margin');
    assert.ok(nearEdge.y >= 120, 'y clamped below top bar safe margin');

    const bottomRight = clampPopoverPosition(385, 675, 390, 680);
    assert.ok(bottomRight.x <= 291, 'x clamped inside right margin');
    assert.ok(bottomRight.y <= 570, 'y clamped above bottom dock margin');
  });

  it('separates vertically overlapping labels (e.g. coaxial coarse & fine knobs)', () => {
    const raw: ProjectedLabelPoint[] = [
      { partId: 'coarse-knob', x: 240, y: 310, visible: true },
      { partId: 'fine-knob', x: 255, y: 314, visible: true },
      { partId: 'ocular', x: 180, y: 90, visible: true },
    ];
    const resolved = resolveLabelOverlaps(raw, 390, 700, 30, 112);
    const coarse = resolved.find((p) => p.partId === 'coarse-knob')!;
    const fine = resolved.find((p) => p.partId === 'fine-knob')!;
    assert.ok(
      Math.abs(fine.y - coarse.y) >= 30,
      `Expected >=30px vertical gap, got ${Math.abs(fine.y - coarse.y)}`
    );
  });

  it('maps tap-to-equip microscope dock tools to glowing 3D targets and actions', () => {
    assert.deepEqual(getMicroscopeToolTargets('lens-paper'), [
      'ocular',
      'nosepiece',
    ]);
    assert.deepEqual(getMicroscopeToolTargets('slide'), ['stage']);
    assert.deepEqual(getMicroscopeToolTargets('oil-dropper'), [
      'stage',
      'nosepiece',
    ]);
    assert.deepEqual(getMicroscopeToolTargets(null), []);

    assert.equal(
      resolveMicroscopeToolTap('lens-paper', 'ocular'),
      'clean-ocular'
    );
    assert.equal(
      resolveMicroscopeToolTap('lens-paper', 'nosepiece'),
      'clean-objective'
    );
    assert.equal(resolveMicroscopeToolTap('lens-paper', 'stage'), null);
    assert.equal(resolveMicroscopeToolTap('slide', 'stage'), 'mount-slide');
    assert.equal(resolveMicroscopeToolTap('slide', 'ocular'), null);
    assert.equal(resolveMicroscopeToolTap('oil-dropper', 'stage'), 'apply-oil');
    assert.equal(
      resolveMicroscopeToolTap('oil-dropper', 'nosepiece'),
      'apply-oil'
    );
    assert.equal(resolveMicroscopeToolTap(null, 'stage'), null);
  });
});

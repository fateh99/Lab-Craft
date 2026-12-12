import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEaseOutCount,
  computeIndicatorMetrics,
} from './catalogMotion';

test('computeEaseOutCount smoothly interpolates 0 -> 3318 XP with monotonic ease-out curve', () => {
  assert.equal(computeEaseOutCount(0, 3318, 0), 0);
  assert.equal(computeEaseOutCount(0, 3318, 1), 3318);
  assert.equal(computeEaseOutCount(0, 3318, -0.5), 0);
  assert.equal(computeEaseOutCount(0, 3318, 1.5), 3318);

  const q1 = computeEaseOutCount(0, 3318, 0.25);
  const half = computeEaseOutCount(0, 3318, 0.5);
  const q3 = computeEaseOutCount(0, 3318, 0.75);

  // Ease-out reaches > 50% of target by midpoint (cubic ease-out at 0.5 is 87.5%)
  assert.ok(q1 > 1500 && q1 < half);
  assert.ok(half > 2800 && half < q3);
  assert.ok(q3 < 3318);
});

test('computeIndicatorMetrics maps physical RTL/LTR coordinates accurately', () => {
  const rtlFirst = computeIndicatorMetrics(100, 210, 92);
  assert.deepEqual(rtlFirst, { left: 110, width: 92, ready: true });

  const ltrFirst = computeIndicatorMetrics(100, 102, 88.5);
  assert.deepEqual(ltrFirst, { left: 2, width: 88.5, ready: true });

  const invalid = computeIndicatorMetrics(100, 120, 0);
  assert.deepEqual(invalid, { left: 0, width: 0, ready: false });
});

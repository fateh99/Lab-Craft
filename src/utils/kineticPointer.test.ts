import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOUCH_POINTER_Y_OFFSET_PX,
  advanceAlternatingRock,
  advanceCircularSwirl,
  advanceHoldPour,
  advanceLineSlice,
  advanceRubProgress,
  advanceTubeSwirlInspect,
  applyTouchPointerOffset,
  createLineSliceTracker,
  createRockTracker,
  createRubTracker,
  createSwirlTracker,
  createTubeInspectTracker,
  isPointInCircle,
  isPointInRect,
} from './kineticPointer';

test('applyTouchPointerOffset lifts Y by -24px on touch and leaves mouse/pen unchanged', () => {
  assert.equal(TOUCH_POINTER_Y_OFFSET_PX, -24);
  assert.deepEqual(applyTouchPointerOffset(120, 200, 'touch'), { x: 120, y: 176 });
  assert.deepEqual(applyTouchPointerOffset(120, 200, 'mouse'), { x: 120, y: 200 });
  assert.deepEqual(applyTouchPointerOffset(120, 200, 'pen'), { x: 120, y: 200 });
});

test('hit-test helpers accurately classify circle and rectangle bounds', () => {
  assert.equal(isPointInCircle({ x: 10, y: 10 }, 10, 10, 5), true);
  assert.equal(isPointInCircle({ x: 16, y: 10 }, 10, 10, 5), false);
  assert.equal(
    isPointInRect({ x: 25, y: 40 }, { x: 20, y: 30, width: 15, height: 20 }),
    true
  );
  assert.equal(
    isPointInRect({ x: 40, y: 40 }, { x: 20, y: 30, width: 15, height: 20 }),
    false
  );
});

test('advanceRubProgress accumulates back-and-forth travel inside target pad up to 100%', () => {
  let t = createRubTracker();
  t = advanceRubProgress(t, { x: 10, y: 10 }, true, 80);
  assert.equal(t.progress, 0);
  t = advanceRubProgress(t, { x: 30, y: 10 }, true, 80);
  assert.equal(t.progress, 0.25);
  // Outside zone pauses without losing accumulated progress
  t = advanceRubProgress(t, { x: 200, y: 200 }, false, 80);
  assert.equal(t.progress, 0.25);
  // Re-enter and rub back-and-forth until complete
  t = advanceRubProgress(t, { x: 30, y: 10 }, true, 80);
  t = advanceRubProgress(t, { x: 10, y: 10 }, true, 80);
  t = advanceRubProgress(t, { x: 30, y: 10 }, true, 80);
  t = advanceRubProgress(t, { x: 10, y: 10 }, true, 80);
  assert.equal(t.progress, 1);
});

test('advanceCircularSwirl accumulates circular motion around drop center up to 100%', () => {
  let s = createSwirlTracker();
  const cx = 100;
  const cy = 100;
  const r = 16;
  // Walk 24 steps around a full 1.5 circles
  for (let i = 0; i <= 24; i += 1) {
    const theta = (i / 16) * Math.PI * 2;
    s = advanceCircularSwirl(
      s,
      { x: cx + Math.cos(theta) * r, y: cy + Math.sin(theta) * r },
      cx,
      cy,
      36,
      Math.PI * 2.4
    );
  }
  assert.equal(s.progress, 1);
});

test('advanceAlternatingRock counts alternating left-right rocks with 2.5D tilt & liquid slosh', () => {
  let r = createRockTracker();
  const origin = 300;
  let step = advanceAlternatingRock(r, origin, origin, 20);
  r = step.next;
  assert.equal(step.rockTriggered, false);

  // Move right (+30px) -> rock 1
  step = advanceAlternatingRock(r, origin + 30, origin, 20);
  r = step.next;
  assert.equal(step.rockTriggered, true);
  assert.equal(r.rockCount, 1);
  assert.ok(r.tiltDeg > 0 && r.sloshOffsetPx > 0);

  // Moving further right does NOT double-count rock without reversing direction
  step = advanceAlternatingRock(r, origin + 58, origin, 20);
  r = step.next;
  assert.equal(step.rockTriggered, false);
  assert.equal(r.rockCount, 1);

  // Reverse left (-30px from extreme) -> rock 2
  step = advanceAlternatingRock(r, origin + 20, origin, 20);
  r = step.next;
  assert.equal(step.rockTriggered, true);
  assert.equal(r.rockCount, 2);

  // Continue alternating (right, left, right, left) to reach 6 total rocks
  const targets = [origin + 50, origin - 20, origin + 25, origin - 25];
  for (const x of targets) {
    step = advanceAlternatingRock(r, x, origin, 20);
    r = step.next;
  }
  assert.equal(r.rockCount, 6);
});

test('advanceHoldPour ramps continuously from 0 to 1 over target hold duration', () => {
  let p = 0;
  p = advanceHoldPour(p, 500, 1000);
  assert.equal(p, 0.5);
  p = advanceHoldPour(p, 600, 1000);
  assert.equal(p, 1);
  assert.equal(advanceHoldPour(0.3, 0, 1000), 0.3);
});

test('advanceLineSlice requires dragging scissors along the membrane bisect corridor', () => {
  let slice = createLineSliceTracker();
  const start = { x: 200, y: 100 };
  const end = { x: 200, y: 260 };

  // Far outside corridor should not progress
  slice = advanceLineSlice(slice, { x: 280, y: 120 }, start, end, 30);
  assert.equal(slice.progress, 0);
  assert.equal(slice.complete, false);

  // Drag smoothly from top to bottom across center line
  slice = advanceLineSlice(slice, { x: 202, y: 104 }, start, end, 30);
  slice = advanceLineSlice(slice, { x: 198, y: 180 }, start, end, 30);
  assert.ok(slice.progress > 0.4 && slice.progress < 0.85);
  assert.equal(slice.complete, false);

  slice = advanceLineSlice(slice, { x: 200, y: 256 }, start, end, 30);
  assert.equal(slice.complete, true);
  assert.equal(slice.progress, 1);
});

test('advanceTubeSwirlInspect tracks gentle tilting and swirling until inspected', () => {
  let tr = createTubeInspectTracker();
  tr = advanceTubeSwirlInspect(tr, { x: 150, y: 120 }, 150, 90);
  assert.equal(tr.inspected, false);
  tr = advanceTubeSwirlInspect(tr, { x: 175, y: 124 }, 150, 90);
  assert.ok(tr.tiltDeg > 0);
  tr = advanceTubeSwirlInspect(tr, { x: 130, y: 118 }, 150, 90);
  assert.ok(tr.tiltDeg < 0);
  tr = advanceTubeSwirlInspect(tr, { x: 165, y: 122 }, 150, 90);
  assert.equal(tr.inspected, true);
});

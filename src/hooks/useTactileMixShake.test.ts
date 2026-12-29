import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMixShakeState,
  startMixShakePointer,
  stepMixShakePointer,
  endMixShakePointer,
} from './useTactileMixShake';

test('single taps and tiny jitter (< 20 SVG units) never advance mixProgress and surface hint', () => {
  let s = createMixShakeState(0);
  s = startMixShakePointer(s, 100, 100, 0);
  s = stepMixShakePointer(s, 106, 102, 40, { axis: 'horizontal' });
  s = stepMixShakePointer(s, 110, 99, 80, { axis: 'horizontal' });
  s = endMixShakePointer(s, { axis: 'horizontal' });

  assert.equal(s.mixProgress, 0);
  assert.equal(s.strokeCount, 0);
  assert.equal(s.hasFoam, false);
  assert.equal(s.showTapHint, true);
});

test('authentic horizontal direction reversals (>= 26 units each) advance mixProgress from 0 to 1', () => {
  let s = createMixShakeState(0);
  const cfg = {
    axis: 'horizontal' as const,
    minStartTravel: 20,
    strokeDistance: 26,
    requiredStrokes: 4,
    foamSpeedThreshold: 520,
  };

  // Gentle back-and-forth speed (~220 units/s << 520 foam threshold)
  s = startMixShakePointer(s, 100, 100, 0);
  s = stepMixShakePointer(s, 134, 100, 160, cfg); // first leg (+34)
  assert.equal(s.strokeCount, 0);
  assert.equal(s.mixProgress, 0);

  s = stepMixShakePointer(s, 100, 100, 320, cfg); // reversal 1 (-34)
  assert.equal(s.strokeCount, 1);
  assert.equal(s.mixProgress, 0.25);

  s = stepMixShakePointer(s, 136, 100, 480, cfg); // reversal 2 (+36)
  assert.equal(s.strokeCount, 2);
  assert.equal(s.mixProgress, 0.5);

  s = stepMixShakePointer(s, 98, 100, 640, cfg); // reversal 3 (-38)
  assert.equal(s.strokeCount, 3);
  assert.equal(s.mixProgress, 0.75);

  s = stepMixShakePointer(s, 135, 100, 800, cfg); // reversal 4 (+37)
  assert.equal(s.strokeCount, 4);
  assert.equal(s.mixProgress, 1);
  assert.equal(s.hasFoam, false);
  assert.equal(s.foamBiasA, 0);

  s = endMixShakePointer(s, cfg);
  assert.equal(s.showTapHint, false);
  assert.equal(s.mixProgress, 1);
});

test('violent rapid shaking triggers protein foam artifact with +0.045 to +0.085 A bias', () => {
  let s = createMixShakeState(0);
  const cfg = {
    axis: 'horizontal' as const,
    minStartTravel: 20,
    strokeDistance: 26,
    requiredStrokes: 4,
    foamSpeedThreshold: 520,
    minFoamBiasA: 0.045,
    maxFoamBiasA: 0.085,
  };

  // Rapid drag: 48 units in 30 ms => 1600 units/s (way above 520 threshold)
  s = startMixShakePointer(s, 100, 100, 0);
  s = stepMixShakePointer(s, 148, 100, 30, cfg);
  s = stepMixShakePointer(s, 96, 100, 65, cfg);

  assert.equal(s.hasFoam, true);
  assert.equal(s.showFoamWarning, true);
  assert.ok(
    s.foamBiasA >= 0.045 && s.foamBiasA <= 0.085,
    `Expected foamBiasA in [0.045, 0.085], got ${s.foamBiasA}`
  );
});

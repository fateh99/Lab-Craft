import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { stepContinuousPourVolume } from './useContinuousPour';
import { LabInstructionBanner } from '../components/common/LabInstructionBanner';

test('stepContinuousPourVolume increments only while pouring and stops instantaneously', () => {
  const pouring = stepContinuousPourVolume({
    currentMl: 0.4,
    dtSec: 0.05,
    ratePerSec: 1.6,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'training',
    isPouring: true,
  });
  assert.equal(pouring.changed, true);
  assert.ok(Math.abs(pouring.nextMl - 0.48) < 1e-6);
  assert.equal(pouring.clampedAtTarget, false);

  const stopped = stepContinuousPourVolume({
    currentMl: pouring.nextMl,
    dtSec: 0.5,
    ratePerSec: 1.6,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'training',
    isPouring: false,
  });
  assert.equal(stopped.changed, false);
  assert.equal(stopped.nextMl, pouring.nextMl);
});

test('stepContinuousPourVolume soft-clamps at 2.0 mL in training mode', () => {
  const clamped = stepContinuousPourVolume({
    currentMl: 1.95,
    dtSec: 0.1,
    ratePerSec: 2.0,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'training',
    isPouring: true,
  });
  assert.equal(clamped.nextMl, 2.0);
  assert.equal(clamped.clampedAtTarget, true);
  assert.equal(clamped.hitMaxCapacity, false);

  const alreadyFull = stepContinuousPourVolume({
    currentMl: 2.0,
    dtSec: 0.1,
    ratePerSec: 2.0,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'training',
    isPouring: true,
  });
  assert.equal(alreadyFull.changed, false);
  assert.equal(alreadyFull.nextMl, 2.0);
  assert.equal(alreadyFull.clampedAtTarget, true);
});

test('stepContinuousPourVolume allows under-fill and over-fill up to maxCapacityMl in exam mode', () => {
  // Under-fill: stop early at 1.1 mL
  const partial = stepContinuousPourVolume({
    currentMl: 0.9,
    dtSec: 0.1,
    ratePerSec: 2.0,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'exam',
    isPouring: true,
  });
  assert.ok(Math.abs(partial.nextMl - 1.1) < 1e-6);
  assert.equal(partial.clampedAtTarget, false);

  // Over-fill beyond 2.0 mL without clamp
  const overfill = stepContinuousPourVolume({
    currentMl: 2.1,
    dtSec: 0.1,
    ratePerSec: 5.0,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'exam',
    isPouring: true,
  });
  assert.ok(Math.abs(overfill.nextMl - 2.6) < 1e-6);
  assert.equal(overfill.clampedAtTarget, false);
  assert.equal(overfill.hitMaxCapacity, false);

  // Hard ceiling only at physical vessel maxCapacityMl
  const overflowCap = stepContinuousPourVolume({
    currentMl: 3.6,
    dtSec: 0.1,
    ratePerSec: 5.0,
    targetMl: 2.0,
    maxCapacityMl: 3.8,
    mode: 'exam',
    isPouring: true,
  });
  assert.equal(overflowCap.nextMl, 3.8);
  assert.equal(overflowCap.hitMaxCapacity, true);
});

test('LabInstructionBanner pins at top and hides Show Me button in exam mode', () => {
  const trainingHtml = renderToStaticMarkup(
    React.createElement(LabInstructionBanner, {
      mode: 'training',
      isAr: true,
      instruction: 'اسحب الزجاجة فوق الأنبوب',
      statusPill: '2.0 mL',
      onShowMe: () => {},
    })
  );
  assert.ok(trainingHtml.includes('sticky top-0'));
  assert.ok(trainingHtml.includes('؟ أرني'));
  assert.ok(trainingHtml.includes('dir="ltr"'));
  assert.ok(trainingHtml.includes('2.0 mL'));

  const examHtml = renderToStaticMarkup(
    React.createElement(LabInstructionBanner, {
      mode: 'exam',
      isAr: true,
      instruction: 'نفّذ التحليل دون تلميحات',
      statusPill: 'T1–T4',
      onShowMe: () => {},
    })
  );
  assert.ok(examHtml.includes('sticky top-0'));
  assert.equal(examHtml.includes('؟ أرني'), false);
  assert.equal(examHtml.includes('Show Me'), false);
});

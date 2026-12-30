import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASPIRIN_CONSTANTS,
  computeAspirinStoichiometry,
  computePercentYield,
  computeProductOutcome,
  createInitialAspirinState,
  evaluateAspirinRun,
  pickRandomAspirinExamCase,
} from './aspirinEngine.ts';

test('Stoichiometry matches worked example: 3.00 g SA + 6.0 mL AA -> 3.913 g, 3.13 g -> 80.0%', () => {
  const stoich = computeAspirinStoichiometry(3.0, 6.0);
  assert.equal(stoich.limitingReagent, 'salicylic_acid');
  assert.ok(Math.abs(stoich.molesSalicylic - 0.02172) < 0.0001);
  assert.ok(Math.abs(stoich.massAceticAnhydrideG - 6.48) < 0.01);
  assert.ok(Math.abs(stoich.molesAceticAnhydride - 0.06347) < 0.0001);
  assert.ok(Math.abs(stoich.theoreticalYieldG - 3.913) < 0.005);
  assert.equal(computePercentYield(3.13, stoich.theoreticalYieldG), 80.0);
});

test('Training baseline 2.00 g SA + 5.0 mL AA -> 2.609 g theoretical yield', () => {
  const stoich = computeAspirinStoichiometry(2.0, 5.0);
  assert.equal(stoich.limitingReagent, 'salicylic_acid');
  assert.ok(Math.abs(stoich.theoreticalYieldG - 2.609) < 0.005);
  assert.ok(stoich.excessFactor > 3.5);
});

test('Skipping TARE logs SKIPPED_TARE penalty in Error Autopsy', () => {
  const state = createInitialAspirinState('exam', {
    id: 'test-tare',
    targetSaG: 2.0,
    seedImpurityOffset: 0,
    seedYieldFactor: 0.78,
  });
  state.saSkippedTareError = true;
  const res = evaluateAspirinRun(state);
  assert.ok(res.issues.some((i) => i.code === 'SKIPPED_TARE'));
});

test('Missing H₃PO₄ catalyst slashes yield and turns FeCl₃ deep violet', () => {
  const state = createInitialAspirinState('training');
  state.catalystDrops = 0;
  state.bathTempC = 78;
  state.reactionTimeMin = 15;
  state.ovenDriedMinutes = 10;
  const res = evaluateAspirinRun(state);
  assert.ok(res.issues.some((i) => i.code === 'MISSING_CATALYST'));
  assert.equal(res.outcome.fecl3Hex, '#581C87');
  assert.equal(res.passed, false);
});

test('Hot-water wash drops yield sharply and logs critical HOT_WATER_WASH failure', () => {
  const clean = createInitialAspirinState('training');
  clean.catalystDrops = 5;
  clean.bathTempC = 78;
  clean.reactionTimeMin = 15;
  clean.ovenDriedMinutes = 10;
  const cleanOut = computeProductOutcome(clean);

  const hot = { ...clean, hotWashMl: 10, hotWaterWashError: true };
  const hotRes = evaluateAspirinRun(hot);
  assert.ok(hotRes.issues.some((i) => i.code === 'HOT_WATER_WASH'));
  assert.ok(hotRes.outcome.trueDryYieldG < cleanOut.trueDryYieldG * 0.6);
  assert.equal(hotRes.passed, false);
});

test('Undried wet crystals inflate measured yield > 100% and depress melting point', () => {
  const state = createInitialAspirinState('training');
  state.catalystDrops = 5;
  state.bathTempC = 78;
  state.reactionTimeMin = 15;
  state.recrystFiltered = true;
  state.ovenDriedMinutes = 0;
  state.productIsWetError = true;
  const res = evaluateAspirinRun(state);
  assert.ok(res.outcome.measuredPctYield > 100);
  assert.ok(res.outcome.trueClearC < ASPIRIN_CONSTANTS.pureAspirinMpLowC);
  assert.ok(res.issues.some((i) => i.code === 'OVEN_OVERHEAT_OR_WET'));
});

test('Fast melting-point ramp (> 5 °C/min) induces thermal lag and flags autopsy', () => {
  const slow = createInitialAspirinState('training');
  slow.catalystDrops = 5;
  slow.bathTempC = 78;
  slow.reactionTimeMin = 15;
  slow.ovenDriedMinutes = 10;
  slow.mpRampRateCPerMin = 1.5;

  const fast = { ...slow, mpRampRateCPerMin: 8.0, mpFastRampError: true };
  const slowOut = computeProductOutcome(slow);
  const fastRes = evaluateAspirinRun(fast);
  assert.ok(fastRes.outcome.observedClearC > slowOut.observedClearC + 4);
  assert.ok(fastRes.issues.some((i) => i.code === 'FAST_MP_RAMP'));
});

test('Pure synthesized aspirin stays pale yellow in FeCl₃ while randomized Exam cases vary target mass', () => {
  const pure = createInitialAspirinState('training');
  pure.catalystDrops = 5;
  pure.bathTempC = 78;
  pure.reactionTimeMin = 15;
  pure.ovenDriedMinutes = 12;
  const out = computeProductOutcome(pure);
  assert.equal(out.fecl3Hex, '#EAB308');
  assert.equal(out.expectedVerdict, 'pure');

  const ids = new Set([
    pickRandomAspirinExamCase(0).id,
    pickRandomAspirinExamCase(1).id,
    pickRandomAspirinExamCase(2).id,
    pickRandomAspirinExamCase(3).id,
  ]);
  assert.equal(ids.size, 4);
});

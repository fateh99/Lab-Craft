import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOBILE_PHASE_TARGETS,
  computeBulkSolutionPh,
  computeLiveProbePh,
  computeSolutionColorStops,
  createInitialMobilePhaseState,
  dispenseReagentStep,
  dropStirBarInBeaker,
  evaluateMobilePhase,
  getTotalVolumeMl,
  setPhProbeDipped,
  setStirrerRpm,
  stepStirrerPhysics,
} from './mobilePhaseEngine';

test('Mobile phase dispensing pours accurate volumes, respects beaker capacity, and computes realistic pH', () => {
  let s = createInitialMobilePhaseState();
  // Dispense ~60 mL Methanol (14 mL/s * 4.285s) & ~40 mL Water (14 mL/s * 2.857s)
  s = dispenseReagentStep(s, 'methanol', 60 / 14);
  s = dispenseReagentStep(s, 'water', 40 / 14);

  assert.ok(Math.abs(s.methanolMl - 60) < 0.1);
  assert.ok(Math.abs(s.waterMl - 40) < 0.1);
  assert.equal(getTotalVolumeMl(s), 100);

  // Unbuffered 60:40 MeOH:H2O starts slightly acidic (~6.10)
  const unbufferedPh = computeBulkSolutionPh(s);
  assert.ok(unbufferedPh >= 5.95 && unbufferedPh <= 6.25, `got ${unbufferedPh}`);

  // Adding ~2.0 mL Base Buffer brings pH squarely inside 6.80 ± 0.10
  s = dispenseReagentStep(s, 'baseBuffer', 2.0 / 2.2);
  const bufferedPh = computeBulkSolutionPh(s);
  assert.ok(
    Math.abs(bufferedPh - MOBILE_PHASE_TARGETS.phTarget) <=
      MOBILE_PHASE_TARGETS.phTolerance,
    `expected ~6.80, got ${bufferedPh}`
  );

  // Adding Acid Buffer lowers pH back down smoothly
  const withAcid = dispenseReagentStep(s, 'acidBuffer', 2.0 / 2.2);
  assert.ok(computeBulkSolutionPh(withAcid) < bufferedPh - 0.35);

  // Capacity never exceeds maxBeakerCapacityMl (140 mL)
  const overflowAttempt = dispenseReagentStep(s, 'water', 20);
  assert.equal(getTotalVolumeMl(overflowAttempt), MOBILE_PHASE_TARGETS.maxBeakerCapacityMl);
});

test('Magnetic stirrer homogenizes solution only with PTFE stir bar, and >1000 RPM triggers air bubble mistake', () => {
  let s = createInitialMobilePhaseState();
  s = dispenseReagentStep(s, 'methanol', 60 / 14);
  s = dispenseReagentStep(s, 'water', 40 / 14);
  s = dispenseReagentStep(s, 'baseBuffer', 2.0 / 2.2);

  // Turning RPM without stir bar does NOT mix the solution
  s = setStirrerRpm(s, 600);
  s = stepStirrerPhysics(s, 4.0);
  assert.equal(s.mixHomogeneity, 0);

  // Dropping PTFE stir bar enables smooth homogenization
  s = dropStirBarInBeaker(s);
  s = stepStirrerPhysics(s, 4.5);
  assert.ok(s.mixHomogeneity >= 0.95);
  assert.equal(s.excessiveBubbles, false);

  // Cranking RPM above 1000 triggers realistic cavitation/air bubbles warning
  s = setStirrerRpm(s, 1150);
  s = stepStirrerPhysics(s, 1.5);
  assert.equal(s.excessiveBubbles, true);
  assert.ok(s.bubbleIntensity > 0.5);
});

test('Evaluation produces 95–100% pass for ideal prep and exact bilingual diagnostics for mistakes', () => {
  // 1) Ideal preparation
  let ideal = createInitialMobilePhaseState();
  ideal = dispenseReagentStep(ideal, 'methanol', 60 / 14);
  ideal = dispenseReagentStep(ideal, 'water', 40 / 14);
  ideal = dispenseReagentStep(ideal, 'baseBuffer', 2.0 / 2.2);
  ideal = dropStirBarInBeaker(ideal);
  ideal = setStirrerRpm(ideal, 600);
  ideal = stepStirrerPhysics(ideal, 4.5);
  ideal = setPhProbeDipped(ideal, true);

  const probeReading = computeLiveProbePh(ideal, 0);
  assert.ok(probeReading !== null && Math.abs(probeReading - 6.8) <= 0.12);

  const passEval = evaluateMobilePhase(ideal);
  assert.equal(passEval.passed, true);
  assert.ok(passEval.score >= 95, `expected >=95, got ${passEval.score}`);
  assert.equal(passEval.issues.length, 0);

  // 2) Mistake case: over-poured methanol (+4.5 mL), forgot to stir before checking pH
  let flawed = createInitialMobilePhaseState();
  flawed = dispenseReagentStep(flawed, 'methanol', 64.5 / 14);
  flawed = dispenseReagentStep(flawed, 'water', 40 / 14);
  flawed = setPhProbeDipped(flawed, true);

  const failEval = evaluateMobilePhase(flawed);
  assert.equal(failEval.passed, false);
  const meohIssue = failEval.issues.find((i) => i.code === 'methanol_over');
  assert.ok(meohIssue);
  assert.ok(Math.abs((meohIssue.deltaMl ?? 0) - 4.5) < 0.2);
  assert.ok(failEval.issues.some((i) => i.code === 'missing_stir_bar'));

  // 3) Color blending produces valid RGB tuple
  const colors = computeSolutionColorStops(ideal);
  assert.equal(colors.blendedRgb.length, 3);
  colors.blendedRgb.forEach((c) => assert.ok(c >= 0 && c <= 255));
});

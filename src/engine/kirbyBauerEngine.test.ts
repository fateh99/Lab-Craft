import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANTIBIOTIC_DISCS,
  KIRBY_INCUBATION_HOURS,
  KIRBY_MIN_DISC_SPACING_MM,
  KIRBY_MIN_RIM_CLEARANCE_MM,
  advanceLawnStreakPass,
  advanceToDiscPlacementScene,
  advanceToMeasurementScene,
  advanceWallSqueeze,
  areAllDiscsEvaluated,
  areAllDiscsSeated,
  classifyZoneDiameter,
  completePlateRotation60,
  createInitialKirbyBauerState,
  dipSwabInSuspension,
  evaluateKirbyBauerRun,
  isMeasurementWithinTolerance,
  logDiscMeasurement,
  placeAntibioticDisc,
  pressAntibioticDisc,
  selectDiscCategory,
  startKirbyIncubation,
  stepKirbyIncubation,
  validateDiscPlacementMm,
} from './kirbyBauerEngine';

test('Scene 1: 0.5 McFarland dip, wall squeeze, and 3-pass 60° lawn streaking reach 100% cleanly', () => {
  let state = createInitialKirbyBauerState();
  state = dipSwabInSuspension(state);
  assert.equal(state.swabDipped, true);

  state = advanceWallSqueeze(state, 100);
  assert.equal(state.swabSqueezed, true);

  // Pass 1 -> triggers awaitingRotation
  const p1 = advanceLawnStreakPass(state, 100);
  assert.equal(p1.triggeredMoistureWarning, false);
  assert.equal(p1.passJustCompleted, true);
  assert.equal(p1.nextState.awaitingRotation, true);
  assert.equal(p1.nextState.lawnCoveragePct, 33);

  // Rotate 60° -> Pass 2
  state = completePlateRotation60(p1.nextState);
  assert.equal(state.plateAngleDeg, 60);
  assert.equal(state.streakPass, 2);
  assert.equal(state.awaitingRotation, false);

  const p2 = advanceLawnStreakPass(state, 100);
  assert.equal(p2.nextState.awaitingRotation, true);
  assert.equal(p2.nextState.lawnCoveragePct, 67);

  // Rotate 60° -> 120° -> Pass 3
  state = completePlateRotation60(p2.nextState);
  assert.equal(state.plateAngleDeg, 120);
  assert.equal(state.streakPass, 3);

  const p3 = advanceLawnStreakPass(state, 100);
  assert.equal(p3.nextState.awaitingRotation, false);
  assert.equal(p3.nextState.lawnCoveragePct, 100);

  state = advanceToDiscPlacementScene(p3.nextState);
  assert.equal(state.scene, 'discs-incubation');
});

test('Scene 1 Mistake Physics: streaking without squeezing tube wall triggers excess-moisture SOP warning', () => {
  let state = dipSwabInSuspension(createInitialKirbyBauerState());
  const res = advanceLawnStreakPass(state, 40);
  assert.equal(res.triggeredMoistureWarning, true);
  assert.equal(res.nextState.excessMoistureWarning, true);
});

test('Scene 2 CLSI Spacing Physics: enforces >= 24 mm center-to-center and >= 15 mm from rim', () => {
  const placed = [{ id: 'AMP' as const, xMm: -17, yMm: -17, pressed: true }];

  // Too close to AMP (only 10 mm apart)
  const tooCloseDisc = validateDiscPlacementMm(placed, 'CIP', -7, -17);
  assert.equal(tooCloseDisc.valid, false);
  assert.equal(tooCloseDisc.reason, 'too-close-disc');
  assert.equal(tooCloseDisc.conflictingDiscId, 'AMP');
  assert.ok(tooCloseDisc.minNeighborDistMm < KIRBY_MIN_DISC_SPACING_MM);

  // Too close to rim (radius 36 mm -> only 9 mm from 45 mm rim)
  const tooCloseRim = validateDiscPlacementMm(placed, 'CIP', 36, 0);
  assert.equal(tooCloseRim.valid, false);
  assert.equal(tooCloseRim.reason, 'too-close-rim');
  assert.ok(tooCloseRim.rimClearanceMm < KIRBY_MIN_RIM_CLEARANCE_MM);

  // Valid placement in opposite quadrant (17, -17) -> 34 mm apart, ~21 mm from rim
  const validPos = validateDiscPlacementMm(placed, 'CIP', 17, -17);
  assert.equal(validPos.valid, true);
  assert.equal(validPos.reason, 'ok');
  assert.ok(validPos.minNeighborDistMm >= KIRBY_MIN_DISC_SPACING_MM);
  assert.ok(validPos.rimClearanceMm >= KIRBY_MIN_RIM_CLEARANCE_MM);
});

test('Scene 2 & 3 Textbook CLSI M02/M100 Run scores 100% PASS with ±1 mm tolerance', () => {
  let state = dipSwabInSuspension(createInitialKirbyBauerState());
  state = advanceWallSqueeze(state, 100);
  state = completePlateRotation60(advanceLawnStreakPass(state, 100).nextState);
  state = completePlateRotation60(advanceLawnStreakPass(state, 100).nextState);
  state = advanceLawnStreakPass(state, 100).nextState;
  state = advanceToDiscPlacementScene(state);

  const validCoords: Record<'AMP' | 'CIP' | 'GEN' | 'CRO', [number, number]> = {
    AMP: [-17, -17],
    CIP: [17, -17],
    GEN: [-17, 17],
    CRO: [17, 17],
  };

  for (const disc of ANTIBIOTIC_DISCS) {
    const [x, y] = validCoords[disc.id];
    const placed = placeAntibioticDisc(state, disc.id, x, y);
    assert.equal(placed.validation.valid, true);
    state = pressAntibioticDisc(placed.nextState, disc.id);
  }
  assert.equal(areAllDiscsSeated(state), true);

  state = startKirbyIncubation(state);
  state = stepKirbyIncubation(state, KIRBY_INCUBATION_HOURS);
  assert.equal(state.incubationComplete, true);
  state = advanceToMeasurementScene(state);
  assert.equal(state.scene, 'measurement');

  // Verify ±1 mm tolerance acceptance (AMP 9 vs 8, CIP 27 vs 28, GEN 14 vs 14, CRO 26 vs 26)
  assert.equal(isMeasurementWithinTolerance(8, 9), true);
  assert.equal(isMeasurementWithinTolerance(8, 10), false);

  state = logDiscMeasurement(state, 'AMP', 9);
  state = logDiscMeasurement(state, 'CIP', 27);
  state = logDiscMeasurement(state, 'GEN', 14);
  state = logDiscMeasurement(state, 'CRO', 26);

  state = selectDiscCategory(state, 'AMP', 'R');
  state = selectDiscCategory(state, 'CIP', 'S');
  state = selectDiscCategory(state, 'GEN', 'I');
  state = selectDiscCategory(state, 'CRO', 'S');

  assert.equal(areAllDiscsEvaluated(state), true);

  const evalResult = evaluateKirbyBauerRun(state);
  assert.equal(evalResult.passed, true);
  assert.equal(evalResult.accuracyScore, 100);
  assert.equal(evalResult.allCategoriesOk, true);
  assert.equal(evalResult.allMeasurementsOk, true);
});

test('CLSI M100 Breakpoint Classifier accurately maps AMP/CIP/GEN/CRO diameters to R / I / S', () => {
  const amp = ANTIBIOTIC_DISCS.find((d) => d.id === 'AMP')!;
  const cip = ANTIBIOTIC_DISCS.find((d) => d.id === 'CIP')!;
  const gen = ANTIBIOTIC_DISCS.find((d) => d.id === 'GEN')!;
  const cro = ANTIBIOTIC_DISCS.find((d) => d.id === 'CRO')!;

  assert.equal(classifyZoneDiameter(amp, 8), 'R');
  assert.equal(classifyZoneDiameter(amp, 15), 'I');
  assert.equal(classifyZoneDiameter(amp, 18), 'S');

  assert.equal(classifyZoneDiameter(cip, 28), 'S');
  assert.equal(classifyZoneDiameter(gen, 14), 'I');
  assert.equal(classifyZoneDiameter(cro, 26), 'S');
});

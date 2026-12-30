import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TLC_UNKNOWN_CASES,
  calculateDilutionV1Ml,
  calculateRf,
  checkSpotGeometry,
  computeEffectiveRf,
  computeNextSolventPourMl,
  computePlateBands,
  createInitialTlcState,
  depositSpotState,
  dipCapillaryState,
  discardCapillaryState,
  drawOriginLineState,
  evaluateEluentRatio,
  evaluateTlcRun,
  getChamberDepthCm,
  getCylinderTotalMl,
  getTrueFrontMm,
  pickFreshCapillaryState,
  pickRandomExamCase,
  undoOriginLineState,
} from './tlcEngine.ts';

test('Rf calculation returns dimensionless ratio and rejects zero/invalid denominators', () => {
  assert.equal(calculateRf(44.0, 80.0), 0.55);
  assert.equal(calculateRf(54.4, 80.0), 0.68);
  assert.equal(calculateRf(10, 0), null);
  assert.equal(calculateRf(-2, 80), null);
});

test('C₁V₁ = C₂V₂ impurity limit worked example matches 100 µL (DF = 100)', () => {
  const res = calculateDilutionV1Ml(10.0, 0.1, 10.0);
  assert.ok(res);
  assert.equal(res.v1Ml, 0.1);
  assert.equal(res.v1Ul, 100.0);
  assert.equal(res.df, 100);
});

test('Mobile phase ratio evaluation validates 70:28:2 v/v/v and flags missing acetic acid', () => {
  const valid = evaluateEluentRatio({
    ethyl_acetate: 7.0,
    n_hexane: 2.8,
    acetic_acid: 0.2,
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.missingAceticAcid, false);

  const noAcid = evaluateEluentRatio({
    ethyl_acetate: 7.0,
    n_hexane: 3.0,
    acetic_acid: 0,
  });
  assert.equal(noAcid.ok, false);
  assert.equal(noAcid.missingAceticAcid, true);
});

test('AcOH (0.2 mL) pours cleanly at 9.8 mL to reach exact 10.0 mL with zero floating-point rejection', () => {
  const vols = {
    ethyl_acetate: 7.0,
    n_hexane: 2.8,
    acetic_acid: 0.0,
  };
  assert.equal(getCylinderTotalMl(vols), 9.8);

  // Pulse-by-pulse micro-pour (0.04 mL pulses) in training mode
  let current = vols.acetic_acid;
  for (let i = 0; i < 8; i++) {
    current = computeNextSolventPourMl(
      { ...vols, acetic_acid: current },
      'acetic_acid',
      0.04,
      'training'
    );
  }
  assert.equal(current, 0.2);

  const finalVols = { ...vols, acetic_acid: current };
  assert.equal(getCylinderTotalMl(finalVols), 10.0);
  const ratio = evaluateEluentRatio(finalVols);
  assert.equal(ratio.ok, true);
  assert.equal(ratio.missingAceticAcid, false);

  // Also confirm Exam Mode allows pouring AcOH cleanly beyond 9.8 mL without capping prematurely
  const examNext = computeNextSolventPourMl(vols, 'acetic_acid', 0.2, 'exam');
  assert.equal(examNext, 0.2);
  assert.equal(getCylinderTotalMl({ ...vols, acetic_acid: examNext }), 10.0);
});

test('Ink pen baseline triggers critical INK_PEN_BASELINE autopsy failure', () => {
  const state = createInitialTlcState('exam', 'pure-aspirin', 0);
  state.usedInkPen = true;
  state.cylinderVolumesMl = { ethyl_acetate: 7.0, n_hexane: 2.8, acetic_acid: 0.2 };
  state.chamberVolumeMl = 10.0;
  state.wickInstalled = true;
  state.lidOnChamber = true;
  state.saturationPct = 100;
  state.frontPct = 82;
  state.wetFrontMarked = true;
  const result = evaluateTlcRun(state);
  assert.ok(result.issues.some((i) => i.code === 'INK_PEN_BASELINE'));
  assert.equal(result.passed, false);
});

test('Over-poured solvent depth >= originLine triggers critical OVERPOUR_SUBMERGED failure', () => {
  const state = createInitialTlcState('exam', 'pure-aspirin', 0);
  state.originLineCm = 1.0;
  state.chamberVolumeMl = 16.5; // 16.5 * 0.065 = 1.07 cm > 1.0 cm!
  assert.ok(getChamberDepthCm(state.chamberVolumeMl) >= state.originLineCm);
  const result = evaluateTlcRun(state);
  assert.ok(result.issues.some((i) => i.code === 'OVERPOUR_SUBMERGED'));
  assert.equal(result.passed, false);
});

test('Dirty capillary reuse injects a ghost cross-contamination band and flags autopsy', () => {
  const state = createInitialTlcState('exam', 'pure-aspirin', 0);
  state.cylinderVolumesMl = { ethyl_acetate: 7.0, n_hexane: 2.8, acetic_acid: 0.2 };
  state.frontPct = 82;
  state.reusedDirtyCapillary = true;
  state.spots = [
    {
      id: 'spot-1',
      laneId: 'S1',
      xCm: 1.2,
      depositedFromVial: 'S1',
      ghostVial: 'S3', // Caffeine carried over!
      holdMs: 260,
      overloaded: false,
      diameterMm: 1.8,
      nearEdge: false,
      traced: false,
    },
  ];
  const bands = computePlateBands(state);
  assert.ok(bands.some((b) => b.isGhost && b.analyteId === 'caffeine' && b.laneId === 'S1'));
  const result = evaluateTlcRun(state);
  assert.ok(result.issues.some((i) => i.code === 'DIRTY_CAPILLARY_REUSE'));
});

test('Edge-effect spotting (< 1.0 cm from edge) raises smiling Rf shift', () => {
  const geom = checkSpotGeometry(0.5, [], 'S1');
  assert.equal(geom.nearEdge, true);
  const centerRf = computeEffectiveRf(0.56, {
    xCm: 4.2,
    saturated: true,
    noiseSeed: 0,
    eaPct: 70,
  });
  const edgeRf = computeEffectiveRf(0.56, {
    xCm: 0.5,
    saturated: true,
    noiseSeed: 0,
    eaPct: 70,
  });
  assert.ok(edgeRf > centerRf);
});

test('Solvent front reaching 100% triggers critical FRONT_HIT_TOP failure', () => {
  const state = createInitialTlcState('exam', 'pure-aspirin', 0);
  state.frontPct = 100;
  state.frontHitTopFailure = true;
  const result = evaluateTlcRun(state);
  assert.ok(result.issues.some((i) => i.code === 'FRONT_HIT_TOP'));
  assert.equal(result.passed, false);
});

test('Ruler aligned at plate bottom edge triggers RULER_AT_PLATE_EDGE autopsy issue', () => {
  const state = createInitialTlcState('exam', 'pure-aspirin', 0);
  state.rulerAnchor = 'plate_bottom';
  state.rulerZeroMmFromBottom = 0;
  state.rulerOffsetErrorLogged = true;
  const result = evaluateTlcRun(state);
  assert.ok(result.issues.some((i) => i.code === 'RULER_AT_PLATE_EDGE'));
});

test('UV unshielded error and randomized Exam Mode cases work reliably', () => {
  const cases = new Set([
    pickRandomExamCase(0),
    pickRandomExamCase(1),
    pickRandomExamCase(2),
    pickRandomExamCase(3),
  ]);
  assert.equal(cases.size, 4);

  const state = createInitialTlcState('exam', 'apc-combo', 0);
  state.uvUnshieldedError = true;
  state.cylinderVolumesMl = { ethyl_acetate: 7.0, n_hexane: 2.8, acetic_acid: 0.2 };
  state.chamberVolumeMl = 10.0;
  state.wickInstalled = true;
  state.lidOnChamber = true;
  state.saturationPct = 100;
  state.frontPct = 82;
  state.originLineCm = 1.2;
  const res = evaluateTlcRun(state);
  assert.ok(res.issues.some((i) => i.code === 'UV_UNSHIELDED'));
  assert.equal(getTrueFrontMm(state), 70.0);
  assert.equal(TLC_UNKNOWN_CASES['apc-combo'].analytes.length, 3);
});

test('Stage 2 pure helpers cover baseline draw/undo, fresh capillary, crisp vs overloaded spot, discard, and dirty reuse', () => {
  let st = createInitialTlcState('training', 'pure-aspirin', 0);
  st.plateOnMat = true;

  st = drawOriginLineState(st, 1.25, false, false);
  assert.equal(st.originLineDrawn, true);
  assert.equal(st.originLineCm, 1.25);

  st = undoOriginLineState(st);
  assert.equal(st.originLineDrawn, false);

  st = drawOriginLineState(st, 1.2, false, false);
  st = pickFreshCapillaryState(st);
  assert.equal(st.capillaryFresh, true);

  const dip1 = dipCapillaryState(st, 'S1');
  assert.equal(dip1.reusedDirty, false);
  st = dip1.next;

  const spot1 = depositSpotState(st, 1.2, 240);
  assert.equal(spot1.deposited, true);
  assert.equal(spot1.overloaded, false);
  assert.equal(spot1.ghostVial, null);
  st = spot1.next;

  // Re-dip into a different vial WITHOUT discarding => dirty carryover
  const dirtyDip = dipCapillaryState(st, 'S2');
  assert.equal(dirtyDip.reusedDirty, true);
  st = dirtyDip.next;
  const spot2 = depositSpotState(st, 2.4, 900); // > 720 ms => overloaded
  assert.equal(spot2.overloaded, true);
  assert.equal(spot2.ghostVial, 'S1');
  assert.equal(spot2.next.reusedDirtyCapillary, true);

  const discarded = discardCapillaryState(spot2.next);
  assert.equal(discarded.capillaryDirtyFromVial, null);
  assert.equal(discarded.capillaryLoadedVial, null);
  assert.equal(discarded.capillariesDiscarded, 1);
});

test('Stage 4 UV 365 nm blue fluorescence is exclusive to salicylic acid and traced outlines persist with reversible I₂ fade', () => {
  const st = createInitialTlcState('exam', 'aspirin-salicylic-high', 0);
  st.cylinderVolumesMl = { ethyl_acetate: 7.0, n_hexane: 2.8, acetic_acid: 0.2 };
  st.frontPct = 82;
  st.spots = [
    {
      id: 'spot-S1',
      laneId: 'S1',
      xCm: 1.2,
      depositedFromVial: 'S1',
      ghostVial: null,
      holdMs: 250,
      overloaded: false,
      diameterMm: 1.8,
      nearEdge: false,
      traced: true,
    },
    {
      id: 'spot-S4',
      laneId: 'S4',
      xCm: 4.8,
      depositedFromVial: 'S4',
      ghostVial: null,
      holdMs: 250,
      overloaded: false,
      diameterMm: 1.8,
      nearEdge: false,
      traced: true,
    },
    {
      id: 'spot-U',
      laneId: 'U',
      xCm: 7.2,
      depositedFromVial: 'U',
      ghostVial: null,
      holdMs: 250,
      overloaded: false,
      diameterMm: 1.8,
      nearEdge: false,
      traced: true,
    },
  ];
  st.iodineStainIntensity = 0.85;
  const bandsStained = computePlateBands(st);
  const blueBands = bandsStained.filter((b) => b.blueFluorescence);
  assert.ok(blueBands.length >= 2);
  assert.ok(blueBands.every((b) => b.analyteId === 'salicylic_acid'));
  assert.ok(bandsStained.every((b) => b.traced));

  // Reversible fade-out outside I₂ vapor jar keeps traced pencil outlines intact
  st.iodineStainIntensity = 0.0;
  const bandsFaded = computePlateBands(st);
  assert.equal(bandsFaded.length, bandsStained.length);
  assert.ok(bandsFaded.every((b) => b.traced));
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TARGET_ALIQUOT_ML,
  TARGET_DILUTED_MOLARITY,
  TARGET_MASS_G,
  TARGET_STOCK_MOLARITY,
  WEIGHING_BOAT_MASS_G,
  computeBalanceDisplayMass,
  computeCuSO4Color,
  computeParallaxApparentOffsetMl,
  createInitialChemDilutionState,
  evaluateChemDilutionLab,
  getSvgPoint,
  type ChemDilutionState,
} from './chemEngine';

function buildPerfectState(mode: 'guided' | 'realistic'): ChemDilutionState {
  const s = createInitialChemDilutionState(mode);
  return {
    ...s,
    massInputStr: '6.2420',
    formulaVerified: true,
    shieldOpen: false,
    boatOnPan: true,
    isTared: true,
    crystalsAddedGrams: TARGET_MASS_G,
    closedShieldAtConfirm: true,
    weighedConfirmed: true,

    crystalsDumpedToBeaker: true,
    beakerWaterMl: 80,
    stirProgressPct: 100,
    funnelInFlask: true,
    solutionPouredToFlask: true,
    rinseCount: 2,
    transferConfirmed: true,

    stockWaterMl: 250.0,
    stockEyeAngleDeg: 0,
    stockParallaxAtConfirmDeg: 0,
    stockLevelConfirmed: true,
    stockStoppered: true,
    stockInversions: 10,

    aliquotInputStr: '20.00',
    aliquotFormulaVerified: true,
    selectedPipetteMl: 20 as const,
    pipetteDrawnMl: 20.0,
    pipetteDispensedMl: 20.0,
    dilutedWaterMl: 100.0,
    dilutedEyeAngleDeg: 0,
    dilutedParallaxAtConfirmDeg: 0,
    dilutedLevelConfirmed: true,
    dilutedStoppered: true,
    dilutedInversions: 10,
    submitted: true,
  };
}

test('Perfect Guided & Realistic runs yield exact 0.1000 M stock and 0.0200 M diluted concentrations with PASS', () => {
  for (const mode of ['guided', 'realistic'] as const) {
    const res = evaluateChemDilutionLab(buildPerfectState(mode));
    assert.equal(res.passed, true);
    assert.ok(res.score >= 95);
    assert.equal(res.findings.length, 0);
    assert.ok(Math.abs(res.trueStockMolarity - TARGET_STOCK_MOLARITY) < 0.0005);
    assert.ok(Math.abs(res.trueDilutedMolarity - TARGET_DILUTED_MOLARITY) < 0.0002);
    assert.ok(Math.abs(res.stockErrorPct) < 0.1);
    assert.ok(Math.abs(res.dilutedErrorPct) < 0.1);
  }
});

test('Skipping TARE leaves 1.4500 g weighing boat mass inside reading and lowers true solute & molarity in Realistic Mode', () => {
  const s = buildPerfectState('realistic');
  s.isTared = false;
  // User stopped adding crystals when LCD hit 6.2420 g (without TARE!), so true crystals = 6.2420 - 1.4500
  s.crystalsAddedGrams = TARGET_MASS_G - WEIGHING_BOAT_MASS_G;

  const display = computeBalanceDisplayMass(s, 0);
  assert.ok(Math.abs(display.grams - TARGET_MASS_G) < 0.001);

  const res = evaluateChemDilutionLab(s);
  assert.equal(res.passed, false);
  assert.ok(res.findings.some((f) => f.code === 'SKIPPED_TARE'));
  assert.ok(Math.abs(res.trueMassWeighedG - 4.792) < 0.001);
  // 4.792 / 6.242 ≈ 0.7677 -> Stock ≈ 0.0768 M (-23.2%)
  assert.ok(res.stockErrorPct < -20);
  assert.ok(res.trueStockMolarity < 0.08);
});

test('Skipping quantitative rinses (rinseCount = 0) reduces solute recovery by ~4.5% and fails QC', () => {
  const s = buildPerfectState('realistic');
  s.rinseCount = 0;

  const res = evaluateChemDilutionLab(s);
  assert.equal(res.passed, false);
  assert.ok(Math.abs(res.soluteLossFactor - 0.955) < 0.001);
  assert.ok(res.findings.some((f) => f.code === 'SKIPPED_QUANTITATIVE_RINSE'));
  assert.ok(res.stockErrorPct <= -4.4);
  assert.ok(res.dilutedErrorPct <= -4.4);
});

test('Meniscus Overshoot (> 250.35 mL) & Parallax angle offset log errors and dilute concentration', () => {
  const s = buildPerfectState('realistic');
  s.stockWaterMl = 256.5;
  s.stockParallaxAtConfirmDeg = -14;

  const res = evaluateChemDilutionLab(s);
  assert.equal(res.passed, false);
  assert.ok(res.findings.some((f) => f.code === 'MENISCUS_OVERSHOOT'));
  assert.ok(res.findings.some((f) => f.code === 'MENISCUS_PARALLAX'));
  assert.ok(res.trueStockMolarity < TARGET_STOCK_MOLARITY);
  assert.ok(Math.abs(computeParallaxApparentOffsetMl(15) - 0.42) < 0.001);
  assert.ok(Math.abs(computeParallaxApparentOffsetMl(-15) + 0.42) < 0.001);
});

test('Skipping 10x flask inversions causes stratification error in Scene 4 diluted aliquot', () => {
  const s = buildPerfectState('realistic');
  s.stockInversions = 0;

  const res = evaluateChemDilutionLab(s);
  assert.equal(res.passed, false);
  assert.ok(res.stratificationFactor < 0.75);
  assert.ok(res.findings.some((f) => f.code === 'SKIPPED_HOMOGENIZATION'));
  assert.ok(res.trueDilutedMolarity < 0.015);
});

test('Selecting wrong pipette volume (25 mL instead of 20 mL) propagates +25% concentration error', () => {
  const s = buildPerfectState('realistic');
  s.selectedPipetteMl = 25;
  s.pipetteDrawnMl = 25;
  s.pipetteDispensedMl = 25;

  const res = evaluateChemDilutionLab(s);
  assert.equal(res.passed, false);
  assert.ok(res.findings.some((f) => f.code === 'WRONG_PIPETTE_VOLUME'));
  assert.ok(Math.abs(res.dilutedErrorPct - 25) < 0.2);
  assert.ok(Math.abs(TARGET_ALIQUOT_ML - 20) < 0.01);
});

test('computeCuSO4Color scales Beer-Lambert opacity cleanly between 0 M, 0.02 M, and 0.10 M', () => {
  const water = computeCuSO4Color(0);
  const diluted = computeCuSO4Color(TARGET_DILUTED_MOLARITY);
  const stock = computeCuSO4Color(TARGET_STOCK_MOLARITY);
  assert.ok(water.opacity < diluted.opacity);
  assert.ok(diluted.opacity < stock.opacity);
});

test('getSvgPoint supports bounding-rect fallback and applies -24px Y-lift for touch pointers', () => {
  const fakeSvg = {
    viewBox: { baseVal: { width: 420, height: 560 } },
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 420, height: 560 }),
  } as unknown as SVGSVGElement;

  const mousePt = getSvgPoint(fakeSvg, 220, 300, { pointerType: 'mouse' });
  assert.equal(mousePt.x, 210);
  assert.equal(mousePt.y, 280);

  const touchPt = getSvgPoint(fakeSvg, 220, 300, { pointerType: 'touch' });
  assert.equal(touchPt.x, 210);
  assert.equal(touchPt.y, 256); // 280 - 24 touch offset
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANALYTE_VOLUME_ML,
  TRAINING_CA_M,
  TRAINING_CB_M,
  computeExactStrongAcidBasePh,
  computeFirstDerivativeCurve,
  createInitialAcidBaseState,
  evaluateAcidBaseRun,
  getPhenolphthaleinAppearance,
  pickExamParameters,
  resolveAcidBaseActiveCue,
  stepDispenseVolume,
  type AcidBaseCueStep,
} from './acidBaseEngine';

test('Exact strong-acid/strong-base pH benchmarks match analytical values continuously at 25.0 °C', () => {
  const cases: Array<[number, number]> = [
    [0.0, 1.0],
    [10.0, 1.37],
    [20.0, 1.95],
    [24.0, 2.69],
    [24.95, 4.0],
    [25.0, 7.0],
    [25.05, 10.0],
    [26.0, 11.29],
    [30.0, 11.96],
  ];
  for (const [vMl, expected] of cases) {
    const ph = computeExactStrongAcidBasePh(
      TRAINING_CA_M,
      TRAINING_CB_M,
      ANALYTE_VOLUME_ML,
      vMl
    );
    assert.ok(
      Math.abs(ph - expected) <= 0.02,
      `At V=${vMl} mL expected pH≈${expected}, got ${ph}`
    );
  }
});

test('Phenolphthalein continuous color ramp transitions accurately from colorless to pale pink to excess fuchsia', () => {
  assert.equal(getPhenolphthaleinAppearance(12.0, 0).stateId, 'colorless');
  assert.equal(getPhenolphthaleinAppearance(7.0, 3).stateId, 'colorless');
  assert.equal(getPhenolphthaleinAppearance(8.6, 3).stateId, 'pale_blush');
  assert.equal(getPhenolphthaleinAppearance(9.6, 3).stateId, 'ideal_pale_pink');
  assert.equal(getPhenolphthaleinAppearance(10.5, 3).stateId, 'dark_pink');
  assert.equal(getPhenolphthaleinAppearance(11.4, 3).stateId, 'excess_fuchsia');
});

test('Unpurged air bubble consumes apparent burette volume before real NaOH reaches the flask', () => {
  let state = createInitialAcidBaseState('training');
  state.buretteRinsed = true;
  state.buretteFilled = true;
  state.funnelSeated = false;
  state.phCalibrated = true;
  state.indicatorDrops = 3;
  state.stirrerRpm = 400;
  // Bubble starts at 0.65 mL
  assert.equal(state.bubbleRemainingMl, 0.65);

  state = stepDispenseVolume(state, 0.4);
  assert.equal(state.volumeDispensedApparentMl, 0.4);
  assert.equal(state.volumeTrueAddedMl, 0); // ZERO real NaOH delivered!
  assert.equal(state.bubbleRemainingMl, 0.25);

  // Now finish displacing bubble + deliver 25.00 mL real NaOH
  state = stepDispenseVolume(state, 25.25);
  assert.equal(state.bubbleRemainingMl, 0);
  assert.equal(state.volumeTrueAddedMl, 25.0);
  assert.equal(state.volumeDispensedApparentMl, 25.65);
  state.viRecordedMl = 0;
  state.viEyeOffsetMl = 0;
  state.vfLocked = true;
  state.vfRecordedMl = 25.65;
  state.vfEyeOffsetMl = 0;

  const evalRes = evaluateAcidBaseRun(state);
  assert.equal(evalRes.bubbleLostMl, 0.65);
  assert.ok(evalRes.concErrorPct > 2.0, 'Bubble should overestimate [HCl] by >2%');
  assert.equal(evalRes.passed, false);
  assert.ok(evalRes.findings.some((f) => f.code === 'TIP_AIR_BUBBLE'));
});

test('First-derivative ΔpH/ΔV peak locates true equivalence point around 25.00 mL', () => {
  const pts = [24.0, 24.5, 24.9, 24.95, 25.0, 25.05, 25.1, 25.5, 26.0].map((vMl) => ({
    vMl,
    ph: computeExactStrongAcidBasePh(0.1, 0.1, 25.0, vMl),
  }));
  const deriv = computeFirstDerivativeCurve(pts);
  const peak = deriv.reduce((best, cur) => (cur.dpHdV > best.dpHdV ? cur : best), deriv[0]);
  assert.ok(Math.abs(peak.vMidMl - 25.0) <= 0.1, `Expected peak near 25.0 mL, got ${peak.vMidMl}`);
});

test('Exam randomization keeps equivalence volumes inside [17.14, 33.68] mL and QC fails on skipped rinse', () => {
  for (let i = 0; i < 30; i++) {
    const p = pickExamParameters();
    const vEq = (p.caTrueM * 25) / p.cbLabelM;
    assert.ok(vEq >= 17.1 && vEq <= 33.75, `V_eq out of bounds: ${vEq}`);
    assert.ok(p.bubbleCapacityMl >= 0.5 && p.bubbleCapacityMl <= 0.85);
  }

  let s = createInitialAcidBaseState('training');
  s.buretteRinsed = false; // Skipped rinse! 2.5% dilution -> +2.56% V_eq error
  s.buretteFilled = true;
  s.funnelSeated = false;
  s.bubbleRemainingMl = 0;
  s.phCalibrated = true;
  s.indicatorDrops = 3;
  s.stirrerRpm = 450;
  s.viEyeOffsetMl = 0;
  s.vfEyeOffsetMl = 0;
  s = stepDispenseVolume(s, 25.64);
  s.vfLocked = true;
  s.vfRecordedMl = s.volumeDispensedApparentMl;

  const ev = evaluateAcidBaseRun(s);
  assert.ok(ev.findings.some((f) => f.code === 'SKIPPED_RINSE'));
  assert.ok(ev.concErrorPct >= 2.3);
  assert.equal(ev.passed, false);
});

test('GhostDragCue ordered CueStep[] sequence advances cleanly and returns strictly null in Exam Mode', () => {
  const steps: AcidBaseCueStep[] = [
    {
      stepId: 's1-rinse',
      isDone: (s) => s.buretteRinsed,
      from: { x: 10, y: 10 },
      to: { x: 50, y: 50 },
      actionType: 'drag',
      instructionAr: 'اشطف',
      instructionEn: 'Rinse',
      labelAr: 'شطف',
      labelEn: 'Rinse',
    },
    {
      stepId: 's1-fill',
      isDone: (s) => s.buretteFilled,
      from: { x: 10, y: 10 },
      to: { x: 50, y: 50 },
      actionType: 'drag',
      instructionAr: 'املأ',
      instructionEn: 'Fill',
      labelAr: 'ملء',
      labelEn: 'Fill',
    },
  ];

  const t = createInitialAcidBaseState('training');
  assert.equal(resolveAcidBaseActiveCue(t, steps)?.stepId, 's1-rinse');
  t.buretteRinsed = true;
  assert.equal(resolveAcidBaseActiveCue(t, steps)?.stepId, 's1-fill');
  t.buretteFilled = true;
  assert.equal(resolveAcidBaseActiveCue(t, steps), null);

  // Strictly null in Exam Mode regardless of completion state!
  const ex = createInitialAcidBaseState('exam');
  assert.equal(resolveAcidBaseActiveCue(ex, steps), null);
});

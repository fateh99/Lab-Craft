import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateCalcExpression,
  formatCalcResult,
  toggleExpressionSign,
} from './labCalculator';
import { shouldShowCalculator } from '../types/labDiagnostics';

describe('labCalculator safe scientific parser', () => {
  it('handles basic arithmetic and operator precedence', () => {
    const r = evaluateCalcExpression('2 + 3 × 4 − 6 ÷ 2');
    assert.equal(r.ok, true);
    assert.equal(r.value, 11);
    assert.equal(r.formatted, '11');
  });

  it('supports parentheses, auto-closing, and implicit multiplication', () => {
    assert.equal(evaluateCalcExpression('(2 + 3)(4 + 1)').value, 25);
    assert.equal(evaluateCalcExpression('2(3 + 4').value, 14);
    assert.equal(evaluateCalcExpression('5 × 2(3)').value, 30);
  });

  it('evaluates scientific functions accurately', () => {
    const lg = evaluateCalcExpression('log(1000)');
    assert.equal(lg.ok, true);
    assert.ok(Math.abs((lg.value ?? 0) - 3) < 1e-12);

    const nat = evaluateCalcExpression('ln(exp(2.5))');
    assert.equal(nat.ok, true);
    assert.ok(Math.abs((nat.value ?? 0) - 2.5) < 1e-12);

    const p10 = evaluateCalcExpression('pow10(-3)');
    assert.equal(p10.ok, true);
    assert.ok(Math.abs((p10.value ?? 0) - 0.001) < 1e-12);

    const sq = evaluateCalcExpression('√(81) + 3²');
    assert.equal(sq.ok, true);
    assert.equal(sq.value, 18);
  });

  it('handles chemistry stoichiometry, Arrhenius, and Ksp scientific notation', () => {
    // CuSO4·5H2O mass: m = 0.1 * 0.25 * 249.68 = 6.242
    const mass = evaluateCalcExpression('0.1000 × 0.250 × 249.68');
    assert.equal(mass.ok, true);
    assert.ok(Math.abs((mass.value ?? 0) - 6.242) < 1e-6);

    // Ksp scientific notation via ×10^(...) and e-notation
    const ksp1 = evaluateCalcExpression('1.8×10^(-10)');
    const ksp2 = evaluateCalcExpression('1.8e-10');
    assert.equal(ksp1.ok, true);
    assert.equal(ksp2.ok, true);
    assert.ok(Math.abs((ksp1.value ?? 0) - 1.8e-10) < 1e-22);
    assert.ok(Math.abs((ksp2.value ?? 0) - 1.8e-10) < 1e-22);

    // ANS reuse
    const withAns = evaluateCalcExpression('ANS × 2', 6.242);
    assert.equal(withAns.ok, true);
    assert.ok(Math.abs((withAns.value ?? 0) - 12.484) < 1e-6);
  });

  it('returns clean error codes on division by zero, domain, and syntax errors', () => {
    assert.equal(evaluateCalcExpression('5 / 0').error, 'divzero');
    assert.equal(evaluateCalcExpression('log(-1)').error, 'domain');
    assert.equal(evaluateCalcExpression('ln(0)').error, 'domain');
    assert.equal(evaluateCalcExpression('√(-4)').error, 'domain');
    assert.equal(evaluateCalcExpression('alert(1)').error, 'syntax');
    assert.equal(evaluateCalcExpression('constructor').error, 'syntax');
    assert.deepEqual(evaluateCalcExpression(''), {
      ok: true,
      value: 0,
      formatted: '0',
    });
  });

  it('formats numbers cleanly without trailing zeroes or floating noise', () => {
    assert.equal(formatCalcResult(0.1 + 0.2), '0.3');
    assert.equal(formatCalcResult(-0), '0');
    assert.equal(formatCalcResult(1.8e-10), '1.8e-10');
    assert.equal(formatCalcResult(6.242), '6.242');
  });

  it('toggles expression signs cleanly', () => {
    assert.equal(toggleExpressionSign(''), '−');
    assert.equal(toggleExpressionSign('−'), '');
    assert.equal(toggleExpressionSign('5.25'), '−5.25');
    assert.equal(toggleExpressionSign('−5.25'), '5.25');
  });
});

describe('shouldShowCalculator contextual visibility', () => {
  it('enables calculator for all 5 Wave-1 Chemistry labs and quantitative legacy labs', () => {
    const enabled = [
      'standard-solution-dilution',
      'calorimetry-thermochemistry',
      'iodine-clock-kinetics',
      'equilibrium-ksp-qualitative',
      'redox-titration',
      'acid-base-titration',
      'chem-hplc-paracetamol-assay',
      'uv-vis-calibration-curve',
      'bod5-water-demand',
      'mic-broth-microdilution',
    ];
    for (const id of enabled) {
      assert.equal(shouldShowCalculator(id), true, `Expected calculator enabled for ${id}`);
    }
  });

  it('hides calculator for microscopy and qualitative-only labs', () => {
    const disabled = [
      'micro-gram-stain',
      'ziehl-neelsen-afb',
      'bio-mitosis-microscopy',
      'imvic-tsi-id',
      'rapid-biochem-id',
      'kirby-bauer-ast',
      'lal-gel-clot',
      null,
      undefined,
    ];
    for (const id of disabled) {
      assert.equal(shouldShowCalculator(id), false, `Expected calculator hidden for ${id}`);
    }
    assert.equal(shouldShowCalculator('clinical-elisa-diagnostics'), true);
    assert.equal(shouldShowCalculator('clinical-pcr-electrophoresis'), true);
  });
});

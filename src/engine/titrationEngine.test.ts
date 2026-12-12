import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addIndicatorDrop,
  clampStopcockAngle,
  computeStopcockAngleFromDrag,
  computeTitrationPh,
  createInitialTitrationState,
  decayTitrationSwirl,
  dispenseTitrantVolume,
  evaluateTitrationRun,
  getFlaskSolutionAppearance,
  getSwirlLingerSeconds,
  pickRandomEquivalenceVolumeMl,
  resolveStopcockFlowMode,
  resolveTitrationBackAction,
  swirlFlaskManually,
} from './titrationEngine';

test('Acid-in-Flask (HCl + NaOH) and Base-in-Flask (NaOH + HCl) compute exact mirror pH curves', () => {
  const vEq = 25.0;
  // Acid-in-flask rises from ~1.00 -> 7.00 -> ~12.52
  const pH0Acid = computeTitrationPh('acid-in-flask', vEq, 0);
  const pHEqAcid = computeTitrationPh('acid-in-flask', vEq, 25.0);
  const pH50Acid = computeTitrationPh('acid-in-flask', vEq, 50.0);
  assert.ok(pH0Acid >= 0.9 && pH0Acid <= 1.15);
  assert.equal(pHEqAcid, 7.0);
  assert.ok(pH50Acid >= 12.4 && pH50Acid <= 12.65);

  // Base-in-flask drops from ~13.00 -> 7.00 -> ~1.48
  const pH0Base = computeTitrationPh('base-in-flask', vEq, 0);
  const pHEqBase = computeTitrationPh('base-in-flask', vEq, 25.0);
  const pH50Base = computeTitrationPh('base-in-flask', vEq, 50.0);
  assert.ok(pH0Base >= 12.85 && pH0Base <= 13.1);
  assert.equal(pHEqBase, 7.0);
  assert.ok(pH50Base >= 1.35 && pH50Base <= 1.6);
});

test('Multi-indicator color transitions & swirl colors behave accurately in both directions', () => {
  // Missing indicator keeps flask colorless regardless of pH
  const noInd = getFlaskSolutionAppearance('none', 0, 12.5, 'acid-in-flask');
  assert.equal(noInd.colorStateId, 'colorless');
  assert.equal(noInd.hasIndicator, false);

  // Phenolphthalein: colorless (<8.1), faint pink (8.2..10.35), deep magenta (>10.35)
  assert.equal(
    getFlaskSolutionAppearance('phenolphthalein', 3, 7.0, 'acid-in-flask').colorStateId,
    'colorless'
  );
  assert.equal(
    getFlaskSolutionAppearance('phenolphthalein', 3, 9.95, 'acid-in-flask').colorStateId,
    'faint_pink'
  );
  assert.equal(
    getFlaskSolutionAppearance('phenolphthalein', 3, 12.0, 'acid-in-flask').colorStateId,
    'deep_magenta'
  );
  // Pink swirl when adding Base to Acid; colorless swirl when adding Acid to Base
  assert.ok(
    getFlaskSolutionAppearance('phenolphthalein', 3, 2.0, 'acid-in-flask').swirlFillRgba.includes(
      '236, 72, 153'
    )
  );
  assert.ok(
    getFlaskSolutionAppearance('phenolphthalein', 3, 12.0, 'base-in-flask').swirlFillRgba.includes(
      '255, 255, 255'
    )
  );

  // Bromothymol Blue: yellow (<6.0), emerald green (6.0..7.6), deep blue (>7.6)
  assert.equal(
    getFlaskSolutionAppearance('bromothymol_blue', 2, 2.0, 'acid-in-flask').colorStateId,
    'yellow'
  );
  assert.equal(
    getFlaskSolutionAppearance('bromothymol_blue', 2, 7.0, 'acid-in-flask').colorStateId,
    'emerald_green'
  );
  assert.equal(
    getFlaskSolutionAppearance('bromothymol_blue', 2, 11.0, 'base-in-flask').colorStateId,
    'deep_blue'
  );

  // Methyl Orange: red (<3.1), orange/peach (3.1..4.4), yellow (>4.4)
  assert.equal(
    getFlaskSolutionAppearance('methyl_orange', 2, 1.5, 'acid-in-flask').colorStateId,
    'red'
  );
  assert.equal(
    getFlaskSolutionAppearance('methyl_orange', 2, 4.0, 'base-in-flask').colorStateId,
    'orange_peach'
  );
  assert.equal(
    getFlaskSolutionAppearance('methyl_orange', 2, 10.0, 'base-in-flask').colorStateId,
    'yellow'
  );
});

test('Exact endpoint with Phenolphthalein (+0.05 mL faint pink) scores 100% and computes exact molarity', () => {
  let state = createInitialTitrationState('acid-in-flask', 24.5);
  state = addIndicatorDrop(state, 'phenolphthalein');
  state = addIndicatorDrop(state, 'phenolphthalein');
  state = addIndicatorDrop(state, 'phenolphthalein');
  state = dispenseTitrantVolume(state, 24.55); // +1 drop faint blush pink!

  const ev = evaluateTitrationRun(state);
  assert.equal(ev.passed, true);
  assert.equal(ev.outcomeCode, 'exact_endpoint');
  assert.equal(ev.accuracyScore, 100);
  assert.equal(ev.colorStateId, 'faint_pink');
  assert.equal(ev.trueMolarity, 0.098);
  assert.equal(ev.calculatedMolarity, 0.0982);
});

test('Forgetting indicator, under-titrating, and overshooting trigger proper failure diagnostics', () => {
  // Missing indicator fails even at exact equivalence volume
  let noInd = createInitialTitrationState('acid-in-flask', 22.0);
  noInd = dispenseTitrantVolume(noInd, 22.0);
  const evNoInd = evaluateTitrationRun(noInd);
  assert.equal(evNoInd.passed, false);
  assert.equal(evNoInd.outcomeCode, 'no_indicator');
  assert.ok(evNoInd.accuracyScore <= 35);

  // Under-titrated
  let under = createInitialTitrationState('base-in-flask', 26.0);
  under = addIndicatorDrop(under, 'bromothymol_blue');
  under = addIndicatorDrop(under, 'bromothymol_blue');
  under = dispenseTitrantVolume(under, 20.0);
  const evUnder = evaluateTitrationRun(under);
  assert.equal(evUnder.passed, false);
  assert.equal(evUnder.outcomeCode, 'under_titrated');
  assert.equal(evUnder.colorStateId, 'deep_blue');

  // Overshot
  let over = createInitialTitrationState('base-in-flask', 26.0);
  over = addIndicatorDrop(over, 'methyl_orange');
  over = addIndicatorDrop(over, 'methyl_orange');
  over = dispenseTitrantVolume(over, 30.0);
  const evOver = evaluateTitrationRun(over);
  assert.equal(evOver.passed, false);
  assert.equal(evOver.outcomeCode, 'overshot');
  assert.equal(evOver.colorStateId, 'red');
});

test('Swirl lingering slows within 1.5 mL of equivalence, manual swirl blends it, and randomized V_eq stays in 20–30 mL', () => {
  for (let i = 0; i < 20; i++) {
    const v = pickRandomEquivalenceVolumeMl();
    assert.ok(v >= 20.0 && v <= 30.0);
  }

  let s = createInitialTitrationState('acid-in-flask', 25.0);
  s = addIndicatorDrop(s, 'phenolphthalein');
  s = dispenseTitrantVolume(s, 10.0);
  assert.equal(getSwirlLingerSeconds(s), 0.75);

  // Within 1.5 mL of equivalence -> lingers 2.2..3.1s
  s = dispenseTitrantVolume(s, 14.2); // 24.20 mL (0.80 mL away)
  const linger = getSwirlLingerSeconds(s);
  assert.ok(linger >= 2.2 && linger <= 3.1);

  const beforeSwirl = s.swirlIntensity;
  s = swirlFlaskManually(s, 0.45);
  assert.ok(s.swirlIntensity < beforeSwirl);
  assert.equal(s.manualSwirlCount, 1);

  s = decayTitrationSwirl(s, 5.0);
  assert.equal(s.swirlIntensity, 0);

  // History API back stack priority
  assert.deepEqual(
    resolveTitrationBackAction({ showResult: true, labPadOpen: true }),
    { type: 'close_result' }
  );
  assert.deepEqual(
    resolveTitrationBackAction({ showResult: false, labPadOpen: true }),
    { type: 'close_labpad' }
  );
  assert.deepEqual(
    resolveTitrationBackAction({ showResult: false, labPadOpen: false }),
    { type: 'exit_to_dashboard' }
  );
});

test('Physical burette stopcock angle maps 0° horizontal=closed, 45°=slow drip, 90° vertical=fast stream', () => {
  assert.equal(clampStopcockAngle(-15), 0);
  assert.equal(clampStopcockAngle(120), 90);
  assert.equal(resolveStopcockFlowMode(0), 'closed');
  assert.equal(resolveStopcockFlowMode(15), 'closed');
  assert.equal(resolveStopcockFlowMode(45), 'slow');
  assert.equal(resolveStopcockFlowMode(65), 'slow');
  assert.equal(resolveStopcockFlowMode(75), 'fast');
  assert.equal(resolveStopcockFlowMode(90), 'fast');

  const pivot = { x: 140, y: 190 };
  // Horizontal right -> 0° closed
  assert.equal(computeStopcockAngleFromDrag(pivot, { x: 180, y: 190 }), 0);
  // 45° down-right -> slow drip
  const angle45 = computeStopcockAngleFromDrag(pivot, { x: 180, y: 230 });
  assert.equal(angle45, 45);
  assert.equal(resolveStopcockFlowMode(angle45), 'slow');
  // Vertical straight down -> 90° fast stream
  const angle90 = computeStopcockAngleFromDrag(pivot, { x: 140, y: 260 });
  assert.equal(angle90, 90);
  assert.equal(resolveStopcockFlowMode(angle90), 'fast');
});


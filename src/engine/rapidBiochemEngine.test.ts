import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COAGULASE_ROCK_TARGET_SEC,
  OXIDASE_TIMER_DURATION_SEC,
  RAPID_BIOCHEM_COMPENDIAL_REFERENCE,
  UNKNOWN_ISOLATES,
  areAllThreeTestsRecorded,
  createInitialBiochemState,
  dispenseCatalaseH2O2Drop,
  dispenseRabbitPlasma,
  emulsifyCoagulaseColony,
  evaluateRapidBiochemRun,
  getCoagulaseClumpingIntensity,
  getOxidasePurpleIntensity,
  isCatalaseBubbling,
  pickCatalaseColony,
  pickCoagulaseColony,
  pickOxidaseColony,
  pickRandomIsolate,
  recordCatalaseResult,
  recordCoagulaseResult,
  recordOxidaseResult,
  resetOxidaseStrip,
  rockCoagulaseSlide,
  selectCatalaseTool,
  selectCoagulaseTool,
  selectOxidaseTool,
  smearOxidaseStrip,
  startOxidaseTimer,
  stepOxidaseTimer,
  transferCatalaseColonyToSlide,
} from './rapidBiochemEngine';

test('pickRandomIsolate distributes deterministically across S. aureus, S. pyogenes, and P. aeruginosa', () => {
  assert.equal(pickRandomIsolate(() => 0.05), 's-aureus');
  assert.equal(pickRandomIsolate(() => 0.5), 's-pyogenes');
  assert.equal(pickRandomIsolate(() => 0.95), 'p-aeruginosa');

  assert.equal(UNKNOWN_ISOLATES['s-aureus'].catalase, 'positive');
  assert.equal(UNKNOWN_ISOLATES['s-aureus'].oxidase, 'negative');
  assert.equal(UNKNOWN_ISOLATES['s-aureus'].coagulase, 'positive');

  assert.equal(UNKNOWN_ISOLATES['s-pyogenes'].catalase, 'negative');
  assert.equal(UNKNOWN_ISOLATES['s-pyogenes'].oxidase, 'negative');
  assert.equal(UNKNOWN_ISOLATES['s-pyogenes'].coagulase, 'negative');

  assert.equal(UNKNOWN_ISOLATES['p-aeruginosa'].catalase, 'positive');
  assert.equal(UNKNOWN_ISOLATES['p-aeruginosa'].oxidase, 'positive');
  assert.equal(UNKNOWN_ISOLATES['p-aeruginosa'].coagulase, 'negative');
});

test('Full textbook SOP run across all 3 isolates scores 100% and triggers exact live visual reactions', () => {
  for (const isolateId of ['s-aureus', 's-pyogenes', 'p-aeruginosa'] as const) {
    const profile = UNKNOWN_ISOLATES[isolateId];
    let s = createInitialBiochemState(isolateId);

    // Test 1: Catalase (3% H2O2)
    s = selectCatalaseTool(s, 'wooden-stick');
    s = pickCatalaseColony(s);
    s = transferCatalaseColonyToSlide(s);
    assert.equal(isCatalaseBubbling(s), false);
    s = dispenseCatalaseH2O2Drop(s);
    assert.equal(isCatalaseBubbling(s), profile.catalase === 'positive');
    s = recordCatalaseResult(s, profile.catalase);

    // Test 2: Oxidase (Sterile Plastic Loop — non-metal)
    s = selectOxidaseTool(s, 'plastic-loop');
    s = pickOxidaseColony(s);
    s = smearOxidaseStrip(s);
    s = startOxidaseTimer(s);
    s = stepOxidaseTimer(s, OXIDASE_TIMER_DURATION_SEC);
    const purple = getOxidasePurpleIntensity(s);
    if (profile.oxidase === 'positive') {
      assert.ok(purple >= 0.95);
    } else {
      assert.equal(purple, 0);
    }
    s = recordOxidaseResult(s, profile.oxidase);

    // Test 3: Slide Coagulase (Rabbit Plasma + 10s Rocking)
    s = dispenseRabbitPlasma(s);
    s = selectCoagulaseTool(s, 'wooden-stick');
    s = pickCoagulaseColony(s);
    s = emulsifyCoagulaseColony(s);
    for (let i = 0; i < 5; i += 1) {
      s = rockCoagulaseSlide(s, 2);
    }
    assert.equal(s.coagulaseRockSec, COAGULASE_ROCK_TARGET_SEC);
    const clumping = getCoagulaseClumpingIntensity(s);
    if (profile.coagulase === 'positive') {
      assert.ok(clumping >= 0.95);
    } else {
      assert.equal(clumping, 0);
    }
    s = recordCoagulaseResult(s, profile.coagulase);

    assert.equal(areAllThreeTestsRecorded(s), true);
    s = { ...s, selectedIsolateId: isolateId, submitted: true };

    const result = evaluateRapidBiochemRun(s);
    assert.equal(result.passed, true);
    assert.equal(result.accuracyScore, 100);
    assert.equal(result.usedMetalLoopOnOxidase, false);
    assert.equal(result.catalaseCorrect, true);
    assert.equal(result.oxidaseCorrect, true);
    assert.equal(result.coagulaseCorrect, true);
    assert.equal(result.finalIdCorrect, true);
  }
});

test('Oxidase mistake physics: Metal nichrome loop triggers false-positive purple stain on Oxidase-negative S. aureus and penalizes SOP accuracy', () => {
  let s = createInitialBiochemState('s-aureus');

  // Complete Catalase accurately
  s = selectCatalaseTool(s, 'wooden-stick');
  s = pickCatalaseColony(s);
  s = transferCatalaseColonyToSlide(s);
  s = dispenseCatalaseH2O2Drop(s);
  s = recordCatalaseResult(s, 'positive');

  // Mistake: Use metal nichrome loop on Oxidase strip for Oxidase-negative S. aureus
  s = selectOxidaseTool(s, 'metal-loop');
  s = pickOxidaseColony(s);
  s = smearOxidaseStrip(s);
  assert.equal(s.usedMetalLoopOnOxidase, true);
  assert.equal(s.oxidaseFalsePositiveActive, true);
  s = startOxidaseTimer(s);
  s = stepOxidaseTimer(s, 10);
  // Strip falsely develops deep purple due to iron oxidation!
  assert.ok(getOxidasePurpleIntensity(s) >= 0.95);

  // User resets strip and redoes cleanly with sterile plastic loop, but SOP log retains metal-loop deviation
  s = resetOxidaseStrip(s);
  assert.equal(s.oxidaseFalsePositiveActive, false);
  assert.equal(s.usedMetalLoopOnOxidase, true);
  s = pickOxidaseColony(s);
  s = smearOxidaseStrip(s);
  s = startOxidaseTimer(s);
  s = stepOxidaseTimer(s, 10);
  assert.equal(getOxidasePurpleIntensity(s), 0);
  s = recordOxidaseResult(s, 'negative');

  // Complete Coagulase accurately
  s = dispenseRabbitPlasma(s);
  s = selectCoagulaseTool(s, 'wooden-stick');
  s = pickCoagulaseColony(s);
  s = emulsifyCoagulaseColony(s);
  s = rockCoagulaseSlide(s, 10);
  s = recordCoagulaseResult(s, 'positive');

  s = { ...s, selectedIsolateId: 's-aureus', submitted: true };
  const result = evaluateRapidBiochemRun(s);
  assert.equal(result.accuracyScore, 85); // 100 - 15 metal-loop penalty
  assert.equal(result.passed, true);
  assert.ok(result.diagnoses.some((d) => d.id === 'metal-loop-warning'));
});

test('Wrong final organism identification fails the run with clear diagnostic guidance and CLSI M35-A2 / USP <1113> reference', () => {
  let s = createInitialBiochemState('p-aeruginosa');
  s = selectCatalaseTool(s, 'wooden-stick');
  s = pickCatalaseColony(s);
  s = transferCatalaseColonyToSlide(s);
  s = dispenseCatalaseH2O2Drop(s);
  s = recordCatalaseResult(s, 'positive');

  s = selectOxidaseTool(s, 'plastic-loop');
  s = pickOxidaseColony(s);
  s = smearOxidaseStrip(s);
  s = startOxidaseTimer(s);
  s = stepOxidaseTimer(s, 10);
  s = recordOxidaseResult(s, 'positive');

  s = dispenseRabbitPlasma(s);
  s = selectCoagulaseTool(s, 'wooden-stick');
  s = pickCoagulaseColony(s);
  s = emulsifyCoagulaseColony(s);
  s = rockCoagulaseSlide(s, 10);
  s = recordCoagulaseResult(s, 'negative');

  // Misidentify P. aeruginosa as S. aureus
  s = { ...s, selectedIsolateId: 's-aureus', submitted: true };
  const result = evaluateRapidBiochemRun(s);
  assert.equal(result.passed, false);
  assert.equal(result.finalIdCorrect, false);
  assert.ok(result.diagnoses.some((d) => d.id === 'final-id-mismatch'));

  assert.match(RAPID_BIOCHEM_COMPENDIAL_REFERENCE.standardCode, /CLSI M35-A2/);
  assert.match(RAPID_BIOCHEM_COMPENDIAL_REFERENCE.standardCode, /USP <1113>/);
  assert.match(RAPID_BIOCHEM_COMPENDIAL_REFERENCE.industries.ar, /USP <62>/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GPT_XP_REWARD,
  areGptPlatesReadyForIncubation,
  aspirateGptInoculum,
  attachGptTip,
  computeRecoveryPct,
  confirmGptNegativeControl,
  confirmGptPlateCount,
  createInitialGptState,
  dispenseGptOntoPlate,
  ejectGptTip,
  evaluateGptRun,
  getGptRecoveryChoices,
  grabFreshGptSpreader,
  isGptReadyToSubmit,
  isGptScene2Complete,
  loadGptPlateIntoIncubator,
  opticalScanGptPlate,
  selectGptRecoveryChoice,
  selectGptVerdict,
  spreadGptPlate,
  stepGptIncubation,
} from './gptEngine';

function runCleanScene1AndIncubate(
  track: 'tsa' | 'sda',
  scenario: 'pass' | 'weak_test' | 'contaminated_neg'
) {
  let s = createInitialGptState(track, 1, scenario);

  // Plate 1: Test Batch (attach tip -> aspirate -> dispense -> eject)
  s = attachGptTip(s).state;
  assert.equal(s.tipState, 'sterile');
  s = aspirateGptInoculum(s).state;
  assert.equal(s.tipState, 'loaded');
  s = dispenseGptOntoPlate(s, 'test').state;
  assert.equal(s.plates.test.dropletDeposited, true);
  assert.equal(s.tipState, 'used');
  s = ejectGptTip(s).state;
  assert.equal(s.tipState, 'none');

  // Plate 2: Control Batch (fresh tip -> aspirate -> dispense -> eject)
  s = attachGptTip(s).state;
  s = aspirateGptInoculum(s).state;
  s = dispenseGptOntoPlate(s, 'control').state;
  assert.equal(s.plates.control.dropletDeposited, true);
  s = ejectGptTip(s).state;

  // Spread Test Batch -> fresh spreader -> spread Control Batch
  s = spreadGptPlate(s, 'test', 60).state;
  s = spreadGptPlate(s, 'test', 50).state;
  assert.equal(s.plates.test.spreadDone, true);
  assert.equal(s.spreaderState, 'used_test');

  s = grabFreshGptSpreader(s);
  assert.equal(s.spreaderState, 'fresh');
  s = spreadGptPlate(s, 'control', 100).state;
  assert.equal(s.plates.control.spreadDone, true);
  assert.equal(areGptPlatesReadyForIncubation(s), true);

  // Load all 3 plates into incubator & incubate to 100%
  s = loadGptPlateIntoIncubator(s, 'test').state;
  s = loadGptPlateIntoIncubator(s, 'control').state;
  const third = loadGptPlateIntoIncubator(s, 'negative');
  assert.equal(third.event, 'all-loaded');
  s = stepGptIncubation(third.state, 100);
  assert.equal(s.incubated, true);

  return s;
}

test('Scene 1 enforces aseptic rules: inoculating Negative Control or reusing a tip logs SOP violations', () => {
  let s = createInitialGptState('tsa', 1, 'pass');
  s = attachGptTip(s).state;
  s = aspirateGptInoculum(s).state;

  // Mistake 1: Attempting to inoculate Negative Control triggers immediate error
  const negErr = dispenseGptOntoPlate(s, 'negative');
  assert.equal(negErr.event, 'neg-control-error');
  assert.equal(negErr.state.negInoculationViolations, 1);
  assert.equal(negErr.state.plates.negative.dropletDeposited, false);

  // Mistake 2: Reusing a used tip without ejecting triggers tip-reused violation
  const reuse = aspirateGptInoculum(negErr.state);
  assert.equal(reuse.event, 'tip-reused');
  assert.equal(reuse.state.tipReuseViolations, 1);
});

test('Full end-to-end PASS workflow on TSA and SDA achieves 100% score and 480 XP', () => {
  for (const track of ['tsa', 'sda'] as const) {
    let s = runCleanScene1AndIncubate(track, 'pass');

    // Scene 2: Quebec counter scan & confirm + negative control sterile confirmation
    s = opticalScanGptPlate(s, 'test');
    s = confirmGptPlateCount(s, 'test');
    s = opticalScanGptPlate(s, 'control');
    s = confirmGptPlateCount(s, 'control');
    s = confirmGptNegativeControl(s, true);
    assert.equal(isGptScene2Complete(s), true);

    // Scene 3: Select exact % Recovery & Batch Released (PASS)
    const exactPct = computeRecoveryPct(s.plates.test.trueCount, s.plates.control.trueCount);
    const choices = getGptRecoveryChoices(s);
    assert.equal(choices.length, 4);
    assert.ok(choices.includes(exactPct), `Expected ${exactPct} in choices ${choices.join(', ')}`);

    s = selectGptRecoveryChoice(s, exactPct);
    s = selectGptVerdict(s, 'pass');
    assert.equal(isGptReadyToSubmit(s), true);

    const evalRes = evaluateGptRun(s);
    assert.equal(evalRes.passed, true);
    assert.equal(evalRes.accuracyScore, 100);
    assert.equal(evalRes.xpEarned, GPT_XP_REWARD);
    assert.equal(evalRes.expectedVerdict, 'pass');
  }
});

test('Weak Test Batch (< 50% recovery) and Contaminated Negative Control both require FAIL verdict to pass QC', () => {
  // Case A: Weak Test Batch (< 50% recovery)
  let weak = runCleanScene1AndIncubate('tsa', 'weak_test');
  weak = confirmGptPlateCount(opticalScanGptPlate(weak, 'test'), 'test');
  weak = confirmGptPlateCount(opticalScanGptPlate(weak, 'control'), 'control');
  weak = confirmGptNegativeControl(weak, true);
  const weakPct = computeRecoveryPct(weak.plates.test.trueCount, weak.plates.control.trueCount);
  assert.ok(weakPct < 50, `Expected weak test batch recovery < 50%, got ${weakPct}`);
  weak = selectGptRecoveryChoice(weak, weakPct);

  // Wrongly releasing weak batch fails
  const wrongPass = evaluateGptRun(selectGptVerdict(weak, 'pass'));
  assert.equal(wrongPass.passed, false);

  // Correctly rejecting weak batch passes with 100%
  const rightFail = evaluateGptRun(selectGptVerdict(weak, 'fail'));
  assert.equal(rightFail.passed, true);
  assert.equal(rightFail.accuracyScore, 100);

  // Case B: Contaminated Negative Control (> 0 CFU despite good % recovery)
  let contam = runCleanScene1AndIncubate('sda', 'contaminated_neg');
  contam = confirmGptPlateCount(opticalScanGptPlate(contam, 'test'), 'test');
  contam = confirmGptPlateCount(opticalScanGptPlate(contam, 'control'), 'control');
  contam = confirmGptNegativeControl(contam, false); // User flags contamination!
  const contamPct = computeRecoveryPct(contam.plates.test.trueCount, contam.plates.control.trueCount);
  assert.ok(contamPct >= 50 && contamPct <= 200);
  contam = selectGptRecoveryChoice(contam, contamPct);
  contam = selectGptVerdict(contam, 'fail');

  const contamEval = evaluateGptRun(contam);
  assert.equal(contamEval.passed, true);
  assert.equal(contamEval.accuracyScore, 100);
  assert.equal(contamEval.expectedVerdict, 'fail');
});

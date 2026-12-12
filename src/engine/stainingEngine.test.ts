import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceStainTimer,
  applyStainReagent,
  createInitialStainingState,
  evaluateStainingRun,
  getNextGramStage,
  lowerCoverslipOntoSlide,
  recordHeatFixDwell,
  rinseSlideWithWater,
} from './stainingEngine';

describe('stainingEngine Gram & LPCB physics', () => {
  it('scores a textbook Gram Stain at 100% with zero mistake flags', () => {
    let s = createInitialStainingState('staph-aureus', 'gram');
    assert.equal(getNextGramStage(s), 'heat-fix');

    // 2 gentle flame passes (450ms each)
    s = recordHeatFixDwell(s, 450, true);
    s = recordHeatFixDwell(s, 450, true);
    assert.equal(s.heatFixed, true);
    assert.equal(s.heatScorched, false);

    // Crystal Violet 60s -> Rinse
    s = applyStainReagent(s, 'crystal-violet');
    s = advanceStainTimer(s, 60);
    s = rinseSlideWithWater(s);

    // Gram's Iodine 60s -> Rinse
    s = applyStainReagent(s, 'iodine');
    s = advanceStainTimer(s, 60);
    s = rinseSlideWithWater(s);

    // 95% Alcohol Decolorizer 12s -> Rinse
    s = applyStainReagent(s, 'decolorizer');
    s = advanceStainTimer(s, 12);
    s = rinseSlideWithWater(s);

    // Safranin 50s -> Rinse -> Blot dry
    s = applyStainReagent(s, 'safranin');
    s = advanceStainTimer(s, 50);
    s = rinseSlideWithWater(s);
    s = { ...s, blottedDry: true };

    assert.equal(getNextGramStage(s), 'complete');
    const out = evaluateStainingRun(s);
    assert.equal(out.completed, true);
    assert.equal(out.stainScore, 100);
    assert.equal(out.overDecolorized, false);
    assert.equal(out.washedOff, false);
    assert.deepEqual(out.mistakeCodes, []);
  });

  it('flags overDecolorized when 95% alcohol exceeds 20s and washedOff when heat fixation is skipped', () => {
    let s = createInitialStainingState('staph-aureus', 'gram');
    // Skip heat fixation!
    s = applyStainReagent(s, 'crystal-violet');
    s = advanceStainTimer(s, 60);
    s = rinseSlideWithWater(s);

    s = applyStainReagent(s, 'iodine');
    s = advanceStainTimer(s, 60);
    s = rinseSlideWithWater(s);

    // Over-decolorize for 26 seconds (> 20s critical threshold)
    s = applyStainReagent(s, 'decolorizer');
    s = advanceStainTimer(s, 26);
    s = rinseSlideWithWater(s);

    s = applyStainReagent(s, 'safranin');
    s = advanceStainTimer(s, 50);
    s = rinseSlideWithWater(s);
    s = { ...s, blottedDry: true };

    const out = evaluateStainingRun(s);
    assert.equal(out.washedOff, true);
    assert.equal(out.overDecolorized, true);
    assert.ok(out.mistakeCodes.includes('SKIPPED_HEAT_FIX'));
    assert.ok(out.mistakeCodes.includes('OVER_DECOLORIZED'));
    assert.ok(out.stainScore < 60);
  });

  it('evaluates fungal LPCB 45° coverslip placement cleanly and flags flat-drop air bubbles', () => {
    let good = createInitialStainingState('aspergillus-brasiliensis', 'lpcb');
    good = applyStainReagent(good, 'lpcb');
    good = lowerCoverslipOntoSlide(good, 45);
    const goodOut = evaluateStainingRun(good);
    assert.equal(goodOut.completed, true);
    assert.equal(goodOut.airBubbles, false);
    assert.equal(goodOut.stainScore, 100);

    let flat = createInitialStainingState('aspergillus-brasiliensis', 'lpcb');
    flat = applyStainReagent(flat, 'lpcb');
    flat = lowerCoverslipOntoSlide(flat, 85);
    const flatOut = evaluateStainingRun(flat);
    assert.equal(flatOut.airBubbles, true);
    assert.ok(flatOut.mistakeCodes.includes('LPCB_AIR_BUBBLES'));
    assert.equal(flatOut.stainScore, 85);
  });
});

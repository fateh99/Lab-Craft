import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HPLC_REQUIRED_ITEMS,
  getBenchPresetForTest,
  isItemRequiredForTest,
} from './labBenchConfig';
import {
  ALUMINUM_FOIL_TARE_G,
  HPLC_TARGET_RT_MIN,
  SYRINGE_DRAG_SENSITIVITY_PX,
  SYRINGE_MIN_DISPENSE_PCT,
  advanceFilterPaperFold,
  canDispenseSyringe,
  classifyFoilMass,
  computeSyringePlungerStep,
  createInitialFirstPersonHplcState,
  dispenseSyringeIntoVial,
  drawFiltrateIntoSyringe,
  evaluateFirstPersonHplc,
  getFirstPersonBalanceGrams,
  getNextPhysicalHintKey,
  getRemainingSyringePct,
  placeConeInFunnel,
  pourFlaskIntoFunnel,
  pourPowderGrainOntoFoil,
  pourSolventIntoFlask,
  scoopPowderWithSpatula,
  transferFoilToFlask,
} from './hplcBenchEngine';

function runFullHandsOnPrep(opts: {
  targetMg: number;
  sonicate: boolean;
  attach045Filter: boolean;
}) {
  let st = createInitialFirstPersonHplcState();
  st = { ...st, bottleCapOpen: true, balanceTared: true };

  // Scoop & pour grains until reaching targetMg
  while (st.foilPowderMg < opts.targetMg) {
    if (st.spatulaPowderMg <= 0.05) {
      st = scoopPowderWithSpatula(st);
    }
    const remaining = Number((opts.targetMg - st.foilPowderMg).toFixed(1));
    st = pourPowderGrainOntoFoil(st, Math.min(2.5, remaining));
  }

  st = transferFoilToFlask(st);
  while (st.flaskSolventMl < 100) {
    st = pourSolventIntoFlask(st, 35);
  }

  if (opts.sonicate) {
    st = { ...st, flaskInBath: true, bathSwitchOn: true, sonicateProgress: 100, sonicated: true };
  }

  // Fold filter paper twice (0 -> 1 -> 2) & place cone in funnel
  st = advanceFilterPaperFold(st);
  st = advanceFilterPaperFold(st);
  st = placeConeInFunnel(st);

  // Gravity filtration into beaker
  while (st.beakerFiltratePct < 100) {
    st = pourFlaskIntoFunnel(st, 50);
  }

  // Syringe draw + optional 0.45 µm filter + push plunger into HPLC vial
  st = drawFiltrateIntoSyringe(st, 100);
  st = { ...st, syringeFilterAttached: opts.attach045Filter };
  st = dispenseSyringeIntoVial(st, 100);
  st = { ...st, vialLoadedInHplc: true };
  return st;
}

test('Dynamic LabBenchStage preset spawns ONLY required items for each test', () => {
  const hplc = getBenchPresetForTest('generic_hplc');
  assert.deepEqual(hplc.requiredItems, HPLC_REQUIRED_ITEMS);
  assert.equal(isItemRequiredForTest('generic_hplc', 'spatula'), true);
  assert.equal(isItemRequiredForTest('generic_hplc', 'filter_paper'), true);
  assert.equal(isItemRequiredForTest('generic_hplc', 'uv_cuvette'), false);

  // Switching to UV-Vis clears HPLC-specific items and spawns UV-Vis items
  const uv = getBenchPresetForTest('generic_uv_vis');
  assert.equal(uv.requiredItems.includes('uv_spectrophotometer'), true);
  assert.equal(uv.requiredItems.includes('hplc_instrument'), false);
  assert.equal(uv.requiredItems.includes('filter_paper'), false);
});

test('Opening bottle, scooping with spatula, TARE, and dynamic powder pouring onto aluminum foil update 0.0000 g balance', () => {
  let st = createInitialFirstPersonHplcState();
  assert.equal(getFirstPersonBalanceGrams(st), ALUMINUM_FOIL_TARE_G);

  // Cannot scoop while cap is closed
  st = scoopPowderWithSpatula(st);
  assert.equal(st.spatulaPowderMg, 0);

  // Open cap & TARE balance
  st = { ...st, bottleCapOpen: true, balanceTared: true };
  assert.equal(getFirstPersonBalanceGrams(st), 0);

  st = scoopPowderWithSpatula(st);
  assert.ok(st.spatulaPowderMg > 10);

  st = pourPowderGrainOntoFoil(st, 5.0);
  assert.equal(st.foilPowderMg, 5.0);
  assert.equal(getFirstPersonBalanceGrams(st), 0.005);
  assert.equal(classifyFoilMass(50.0), 'ideal');
  assert.equal(classifyFoilMass(55.0), 'over');
  assert.equal(classifyFoilMass(43.0), 'under');
});

test('2-fold circular filter paper gesture gates cone placement and gravity filtration', () => {
  let st = createInitialFirstPersonHplcState();
  assert.equal(st.filterFoldStage, 0);
  assert.equal(placeConeInFunnel(st).conePlacedInFunnel, false);

  st = advanceFilterPaperFold(st); // Half-Circle
  assert.equal(st.filterFoldStage, 1);
  assert.equal(placeConeInFunnel(st).conePlacedInFunnel, false);

  st = advanceFilterPaperFold(st); // Quarter-Cone
  assert.equal(st.filterFoldStage, 2);
  st = placeConeInFunnel(st);
  assert.equal(st.conePlacedInFunnel, true);
});

test('Complete First-Person HPLC workflow at 50.0 mg yields passing 98–102% assay at Rt = 4.2 min', () => {
  const st = runFullHandsOnPrep({
    targetMg: 50.0,
    sonicate: true,
    attach045Filter: true,
  });
  const res = evaluateFirstPersonHplc(st);

  assert.equal(res.passed, true);
  assert.equal(res.overpressureTriggered, false);
  assert.equal(res.retentionTimeMin, HPLC_TARGET_RT_MIN);
  assert.ok(res.assayPercent >= 98.0 && res.assayPercent <= 102.0);
});

test('Over-weighed foil (>52.5 mg) yields OOS > 105% taller peak; under-weighed (<47.5 mg) yields OOS < 95% shorter peak', () => {
  const overRes = evaluateFirstPersonHplc(
    runFullHandsOnPrep({ targetMg: 57.5, sonicate: true, attach045Filter: true })
  );
  assert.equal(overRes.passed, false);
  assert.ok(overRes.assayPercent > 105.0);
  assert.equal(overRes.primaryFault, 'oos_over_weighed');

  const underRes = evaluateFirstPersonHplc(
    runFullHandsOnPrep({ targetMg: 42.5, sonicate: true, attach045Filter: true })
  );
  assert.equal(underRes.passed, false);
  assert.ok(underRes.assayPercent < 95.0);
  assert.equal(underRes.primaryFault, 'oos_under_weighed');
});

test('Skipping 0.45 µm syringe filter triggers Overpressure / Clogged Column (>400 bar)', () => {
  const st = runFullHandsOnPrep({
    targetMg: 50.0,
    sonicate: true,
    attach045Filter: false,
  });
  const res = evaluateFirstPersonHplc(st);
  assert.equal(res.passed, false);
  assert.equal(res.overpressureTriggered, true);
  assert.ok(res.peakPressureBar > 400);
  assert.equal(res.primaryFault, 'overpressure_unfiltered');
});

test('Skipping Ultrasonic Bath produces incomplete dissolution fault with high tailing & lower peak', () => {
  const st = runFullHandsOnPrep({
    targetMg: 50.0,
    sonicate: false,
    attach045Filter: true,
  });
  const res = evaluateFirstPersonHplc(st);
  assert.equal(res.passed, false);
  assert.equal(res.primaryFault, 'incomplete_dissolution');
  assert.ok(res.tailingFactor > 2.0);
  assert.ok(res.smpPeakArea < res.stdPeakArea * 0.9);
});

test('Physical gesture hint progression updates cleanly across all hands-on stages', () => {
  let st = createInitialFirstPersonHplcState();
  assert.equal(getNextPhysicalHintKey(st), 'hintOpenCap');
  st = { ...st, bottleCapOpen: true };
  assert.equal(getNextPhysicalHintKey(st), 'hintTareBalance');
  st = { ...st, balanceTared: true };
  assert.equal(getNextPhysicalHintKey(st), 'hintScoopPowder');
  st = scoopPowderWithSpatula(st);
  assert.equal(getNextPhysicalHintKey(st), 'hintPourFoil');
});

test('Syringe plunger fills 0% -> 100% in 70px and supports cumulative multi-stroke pulling past 51%', () => {
  assert.ok(
    SYRINGE_DRAG_SENSITIVITY_PX >= 60 && SYRINGE_DRAG_SENSITIVITY_PX <= 80,
    'Sensitivity should sit comfortably within 60-80 px for mobile'
  );

  let st = { ...createInitialFirstPersonHplcState(), beakerFiltratePct: 100 };

  // Stroke 1: pull up 30px -> ~43%
  const s1 = computeSyringePlungerStep({
    startSyringePct: st.syringeVolumePct,
    startVialPct: st.vialVolumePct,
    currentSyringePct: st.syringeVolumePct,
    currentVialPct: st.vialVolumePct,
    dyPx: -30,
  });
  assert.equal(s1.action, 'draw');
  assert.ok(s1.targetPct >= 40 && s1.targetPct <= 46);
  st = drawFiltrateIntoSyringe(st, s1.targetPct);

  // Stroke 2 (after lifting finger): pull up 20px -> ~71% (passes old 51% stall!)
  const s2 = computeSyringePlungerStep({
    startSyringePct: st.syringeVolumePct,
    startVialPct: st.vialVolumePct,
    currentSyringePct: st.syringeVolumePct,
    currentVialPct: st.vialVolumePct,
    dyPx: -20,
  });
  assert.equal(s2.action, 'draw');
  assert.ok(s2.targetPct > 65 && s2.targetPct < 80);
  st = drawFiltrateIntoSyringe(st, s2.targetPct);

  // Stroke 3: pull up another 25px -> reaches 100%
  const s3 = computeSyringePlungerStep({
    startSyringePct: st.syringeVolumePct,
    startVialPct: st.vialVolumePct,
    currentSyringePct: st.syringeVolumePct,
    currentVialPct: st.vialVolumePct,
    dyPx: -25,
  });
  assert.equal(s3.action, 'draw');
  assert.equal(s3.targetPct, 100);
  st = drawFiltrateIntoSyringe(st, s3.targetPct);
  assert.equal(st.syringeVolumePct, 100);

  // Single 70px upward stroke from 0% reaches 100% directly
  const singleFull = computeSyringePlungerStep({
    startSyringePct: 0,
    startVialPct: 0,
    currentSyringePct: 0,
    currentVialPct: 0,
    dyPx: -70,
  });
  assert.equal(singleFull.action, 'draw');
  assert.equal(singleFull.targetPct, 100);
});

test('Syringe unlocks dispensing at >= 30% without forcing 100% fill and drains barrel proportionally', () => {
  assert.equal(SYRINGE_MIN_DISPENSE_PCT, 30);

  let st = { ...createInitialFirstPersonHplcState(), beakerFiltratePct: 100 };

  // Below 30% (e.g., 25%): cannot dispense yet
  st = drawFiltrateIntoSyringe(st, 25);
  assert.equal(canDispenseSyringe(st), false);
  const blocked = computeSyringePlungerStep({
    startSyringePct: st.syringeVolumePct,
    startVialPct: st.vialVolumePct,
    currentSyringePct: st.syringeVolumePct,
    currentVialPct: st.vialVolumePct,
    dyPx: 50,
  });
  assert.equal(blocked.action, 'none');
  assert.equal(dispenseSyringeIntoVial(st, 50).vialVolumePct, 0);

  // At 40% (>= 30%, strictly < 100%): dispensing unlocks immediately
  st = drawFiltrateIntoSyringe(st, 40);
  assert.equal(canDispenseSyringe(st), true);
  assert.equal(getRemainingSyringePct(st), 40);
  st = { ...st, syringeFilterAttached: true };

  // Push down 35px -> vial reaches 50%, remaining syringe smoothly shows 20%
  const push1 = computeSyringePlungerStep({
    startSyringePct: st.syringeVolumePct,
    startVialPct: st.vialVolumePct,
    currentSyringePct: st.syringeVolumePct,
    currentVialPct: st.vialVolumePct,
    dyPx: 35,
  });
  assert.equal(push1.action, 'dispense');
  assert.equal(push1.targetPct, 50);
  st = dispenseSyringeIntoVial(st, push1.targetPct);
  assert.equal(st.vialVolumePct, 50);
  assert.equal(getRemainingSyringePct(st), 20);

  // Lift finger and push down another 35px -> vial reaches 100%, remaining syringe drains to 0%
  const push2 = computeSyringePlungerStep({
    startSyringePct: st.syringeVolumePct,
    startVialPct: st.vialVolumePct,
    currentSyringePct: st.syringeVolumePct,
    currentVialPct: st.vialVolumePct,
    dyPx: 35,
  });
  assert.equal(push2.action, 'dispense');
  assert.equal(push2.targetPct, 100);
  st = dispenseSyringeIntoVial(st, push2.targetPct);
  assert.equal(st.vialVolumePct, 100);
  assert.equal(st.vialFilteredWith045, true);
  assert.equal(getRemainingSyringePct(st), 0);
});

test('selectHplcColumn updates scoring in Exam mode without altering Training mode pass state', async () => {
  const { selectHplcColumn } = await import('./hplcBenchEngine');
  const { computeHplcAccuracyScore } = await import('./studioScoring');

  let st = runFullHandsOnPrep({
    targetMg: 50.0,
    sonicate: true,
    attach045Filter: true,
  });
  const c18Eval = evaluateFirstPersonHplc(st, { isExamMode: true });
  const c18Metrics = computeHplcAccuracyScore(st, c18Eval);
  assert.equal(c18Metrics.columnInSpec, true);
  assert.equal(c18Metrics.accuracyScore, 100);

  st = selectHplcColumn(st, 'CN');
  const trainingCn = evaluateFirstPersonHplc(st, { isExamMode: false });
  assert.equal(trainingCn.passed, true);
  assert.equal(computeHplcAccuracyScore(st, trainingCn).columnInSpec, false);

  const examCn = evaluateFirstPersonHplc(st, { isExamMode: true });
  const examCnMetrics = computeHplcAccuracyScore(st, examCn);
  assert.equal(examCn.passed, false);
  assert.equal(examCn.faults.includes('column_mismatch'), true);
  assert.equal(examCnMetrics.accuracyScore, 85);
});

test('HplcInstrumentScene uses safe pointer capture and clean cancel handlers with slower sample travel', async () => {
  const { readFileSync } = await import('node:fs');
  const sceneSrc = readFileSync('src/components/hplc/HplcInstrumentScene.tsx', 'utf8');
  assert.match(sceneSrc, /safeSetPointerCapture/);
  assert.match(sceneSrc, /safeReleasePointerCapture/);
  assert.match(sceneSrc, /onPointerCancel/);
  assert.match(sceneSrc, /onLostPointerCapture/);
  assert.equal(/\.setPointerCapture\(/.test(sceneSrc), false);

  const wbSrc = readFileSync('src/components/hplc/HplcWorkbench.tsx', 'utf8');
  assert.match(wbSrc, /totalDurationMs\s*=\s*result\.overpressureTriggered\s*\?\s*3800\s*:\s*6400/);
});

test('Both HPLC LabPad entries cover C18, C8, HILIC, RP-HPLC, and NP-HPLC in AR and EN with LTR isolates', async () => {
  const { PHARMA_CHEM_LAB_PAD } = await import('../data/labPad/pharmaChemLabs');

  for (const id of ['chem-hplc-paracetamol-assay', 'pharma-hplc-assay'] as const) {
    const entry = PHARMA_CHEM_LAB_PAD[id];
    const arText = [
      entry.theory.principle.ar,
      entry.theory.mechanism.ar,
      ...entry.theory.pitfalls.map((p) => p.ar),
    ].join(' ');
    const enText = [
      entry.theory.principle.en,
      entry.theory.mechanism.en,
      ...entry.theory.pitfalls.map((p) => p.en),
    ].join(' ');

    for (const token of ['C18', 'C8', 'HILIC', 'RP-HPLC', 'NP-HPLC']) {
      assert.ok(arText.includes(token), `Missing ${token} in ${id} AR theory`);
      assert.ok(enText.includes(token), `Missing ${token} in ${id} EN theory`);
    }
    assert.ok(arText.includes('\u2066'), `Expected LTR isolate in ${id} AR theory`);
    assert.ok(arText.includes('\u2069'), `Expected PDI isolate closer in ${id} AR theory`);
  }
});

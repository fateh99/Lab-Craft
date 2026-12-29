import assert from 'node:assert/strict';
import test from 'node:test';
import { MEDIA_GUIDE_LAB_IDS } from '../../data/labRegistry';
import {
  InspectableSynbioItemKey,
  SYNBIO_ATLAS_SLOTS,
  SYNBIO_INSPECTOR_ITEMS,
  buildPerfectSlots,
  compilePlasmid,
  createInitialSynbioState,
  evaluateCircuitAtCondition,
  getInspectableCardContent,
  getSynbioAtlasRenderMeta,
  getSynbioCoachHint,
  getSynbioGhostCue,
} from './synbioEngine';

test('plasmid-genetic-circuits is strictly excluded from MEDIA_GUIDE_LAB_IDS', () => {
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('plasmid-genetic-circuits'), false);
});

test('Mission 1 (hello-gfp): leaky OFF without IPTG (3–10% RFU), bright ON with IPTG (>85% RFU)', () => {
  const state = createInitialSynbioState('hello-gfp', 'training');
  state.slots = buildPerfectSlots('hello-gfp');
  state.ligated = true;

  const off = evaluateCircuitAtCondition(state, false, false);
  const on = evaluateCircuitAtCondition(state, true, false);

  assert.ok(off.rfu >= 3 && off.rfu <= 10, `expected leaky off 3–10% RFU, got ${off.rfu}`);
  assert.ok(on.rfu > 85, `expected bright on >85% RFU, got ${on.rfu}`);

  const compiled = compilePlasmid(state);
  assert.equal(compiled.passed, true);
  assert.equal(compiled.truthTablePassed, true);
  assert.equal(compiled.issues.length, 0);
  assert.ok(compiled.totalBp >= 3400 && compiled.totalBp <= 3600);
});

test('Mission 2 (not-inverter): IPTG=0 gives HIGH GFP, IPTG=1 gives LOW GFP', () => {
  const state = createInitialSynbioState('not-inverter', 'training');
  state.slots = buildPerfectSlots('not-inverter');
  state.ligated = true;

  const noIptg = evaluateCircuitAtCondition(state, false, false);
  const withIptg = evaluateCircuitAtCondition(state, true, false);

  assert.ok(noIptg.rfu > 85, `expected HIGH GFP without IPTG, got ${noIptg.rfu}`);
  assert.ok(withIptg.rfu <= 12, `expected LOW GFP with IPTG, got ${withIptg.rfu}`);

  const compiled = compilePlasmid(state);
  assert.equal(compiled.passed, true);
  assert.equal(compiled.truthTablePassed, true);
});

test('Mission 3 (and-split-gfp): ONLY (1,1) is HIGH; (1,0) and (0,1) stay <10%; accidental operon fails (1,0)', () => {
  const state = createInitialSynbioState('and-split-gfp', 'training');
  state.slots = buildPerfectSlots('and-split-gfp');
  state.ligated = true;

  const r00 = evaluateCircuitAtCondition(state, false, false);
  const r10 = evaluateCircuitAtCondition(state, true, false);
  const r01 = evaluateCircuitAtCondition(state, false, true);
  const r11 = evaluateCircuitAtCondition(state, true, true);

  assert.ok(r00.rfu < 10, `expected (0,0) <10%, got ${r00.rfu}`);
  assert.ok(r10.rfu < 10, `expected (1,0) <10%, got ${r10.rfu}`);
  assert.ok(r01.rfu < 10, `expected (0,1) <10%, got ${r01.rfu}`);
  assert.ok(r11.rfu > 85, `expected (1,1) >85%, got ${r11.rfu}`);

  const compiledOk = compilePlasmid(state);
  assert.equal(compiledOk.passed, true);

  // Accidental single-promoter operon (both halves driven by pLac)
  const operonState = createInitialSynbioState('and-split-gfp', 'training');
  operonState.slots = buildPerfectSlots('and-split-gfp');
  operonState.slots.c2_prom = { partId: 'pLac', polarity: 'forward' };
  operonState.operonFused = true;
  operonState.ligated = true;

  const op10 = evaluateCircuitAtCondition(operonState, true, false);
  assert.ok(op10.rfu > 70, `expected accidental operon to glow at (1,0), got ${op10.rfu}`);
  const compiledOp = compilePlasmid(operonState);
  assert.equal(compiledOp.accidentalOperon, true);
  assert.equal(compiledOp.truthTablePassed, false);
  assert.equal(compiledOp.passed, false);
  assert.ok(compiledOp.issues.some((i) => i.code === 'accidental_operon'));
});

test('failure modes: inverted pLac, missing RBS, missing terminator, missing ori, wrong marker, LB lawn, un-ligated penalty', () => {
  // 1. Inverted pLac
  const inv = createInitialSynbioState('hello-gfp', 'exam');
  inv.slots = buildPerfectSlots('hello-gfp');
  inv.slots.c1_prom = { partId: 'pLac', polarity: 'reverse' };
  inv.ligated = true;
  const invComp = compilePlasmid(inv);
  assert.ok(invComp.issues.some((i) => i.code === 'inverted_promoter'));
  assert.ok(evaluateCircuitAtCondition(inv, true, false).rfu < 10);

  // 2. Missing RBS
  const noRbs = createInitialSynbioState('hello-gfp', 'exam');
  noRbs.slots = buildPerfectSlots('hello-gfp');
  noRbs.slots.c1_rbs = null;
  noRbs.ligated = true;
  const rbsComp = compilePlasmid(noRbs);
  assert.ok(rbsComp.issues.some((i) => i.code === 'missing_rbs'));
  assert.ok(evaluateCircuitAtCondition(noRbs, true, false).rfu < 10);

  // 3. Missing Terminator → read-through flag + reduced colony count (-55%)
  const noTerm = createInitialSynbioState('hello-gfp', 'exam');
  noTerm.slots = buildPerfectSlots('hello-gfp');
  noTerm.slots.c1_term = null;
  noTerm.ligated = true;
  noTerm.plates['lb-amp'].inoculated = true;
  noTerm.plates['lb-amp'].spreadProgress = 1;
  noTerm.plates['lb-amp'].incubated = true;
  const termComp = compilePlasmid(noTerm);
  assert.equal(termComp.hasReadThrough, true);
  assert.ok(termComp.colonyMultiplier <= 0.5);
  assert.ok(termComp.issues.some((i) => i.code === 'missing_terminator'));

  const okPlate = createInitialSynbioState('hello-gfp', 'exam');
  okPlate.slots = buildPerfectSlots('hello-gfp');
  okPlate.ligated = true;
  okPlate.plates['lb-amp'].inoculated = true;
  okPlate.plates['lb-amp'].spreadProgress = 1;
  okPlate.plates['lb-amp'].incubated = true;
  const okPlateComp = compilePlasmid(okPlate);
  assert.ok(termComp.plates['lb-amp'].colonyCount < okPlateComp.plates['lb-amp'].colonyCount);

  // 4. Missing ori → 0 colonies
  const noOri = createInitialSynbioState('hello-gfp', 'exam');
  noOri.slots = buildPerfectSlots('hello-gfp');
  noOri.slots.bb_ori = null;
  noOri.ligated = true;
  noOri.plates['lb-amp'].inoculated = true;
  noOri.plates['lb-amp'].incubated = true;
  const oriComp = compilePlasmid(noOri);
  assert.equal(oriComp.plates['lb-amp'].colonyCount, 0);
  assert.ok(oriComp.issues.some((i) => i.code === 'missing_ori'));

  // 5. Wrong marker (KanR on LB+Amp) → 0 colonies
  const wrongM = createInitialSynbioState('hello-gfp', 'exam');
  wrongM.slots = buildPerfectSlots('hello-gfp');
  wrongM.slots.bb_marker = { partId: 'KanR', polarity: 'forward' };
  wrongM.ligated = true;
  wrongM.plates['lb-amp'].inoculated = true;
  wrongM.plates['lb-amp'].incubated = true;
  const wmComp = compilePlasmid(wrongM);
  assert.equal(wmComp.plates['lb-amp'].colonyCount, 0);
  assert.ok(wmComp.issues.some((i) => i.code === 'wrong_marker'));

  // 6. Plain LB plate → confluent lawn warning
  const lb = createInitialSynbioState('hello-gfp', 'exam');
  lb.slots = buildPerfectSlots('hello-gfp');
  lb.ligated = true;
  lb.plates.lb.inoculated = true;
  lb.plates.lb.incubated = true;
  const lbComp = compilePlasmid(lb);
  assert.equal(lbComp.plates.lb.outcome, 'confluent-lawn');
  assert.ok(lbComp.issues.some((i) => i.code === 'non_selective_plate'));

  // 7. Un-ligated plasmid penalty → 0–4 colonies
  const nicked = createInitialSynbioState('hello-gfp', 'exam');
  nicked.slots = buildPerfectSlots('hello-gfp');
  nicked.ligated = false;
  nicked.plates['lb-amp'].inoculated = true;
  nicked.plates['lb-amp'].spreadProgress = 1;
  nicked.plates['lb-amp'].incubated = true;
  const nickComp = compilePlasmid(nicked);
  assert.ok(nickComp.plates['lb-amp'].colonyCount <= 4);
  assert.ok(nickComp.issues.some((i) => i.code === 'unligated_plasmid'));
});

test('GhostDragCue and coach hints return strictly null in Exam Mode', () => {
  const s1 = createInitialSynbioState('hello-gfp', 'exam');
  assert.equal(getSynbioGhostCue(s1, 'exam'), null);
  assert.equal(getSynbioCoachHint('exam', { ar: 'تلميح', en: 'Hint' }), null);

  s1.scene = 'scene2';
  assert.equal(getSynbioGhostCue(s1, 'exam'), null);

  s1.scene = 'scene3';
  assert.equal(getSynbioGhostCue(s1, 'exam'), null);

  // In Training Mode, valid cue and hint are returned
  const t1 = createInitialSynbioState('hello-gfp', 'training');
  assert.ok(getSynbioGhostCue(t1, 'training') !== null);
  assert.ok(getSynbioCoachHint('training', { ar: 'تلميح', en: 'Hint' }) !== null);
});

test('Honest Reality Bridge collapses empty placeholder box and hides external credits when missing', () => {
  assert.equal(SYNBIO_ATLAS_SLOTS.length, 3);
  const missingMeta = getSynbioAtlasRenderMeta('missing');
  assert.equal(missingMeta.showPlaceholderBox, false);
  assert.equal(missingMeta.showSchematicFallback, true);
  assert.equal(missingMeta.showExternalCredit, false);
  assert.equal(missingMeta.footerCaption.ar.includes('Wikimedia'), false);
  assert.equal(missingMeta.footerCaption.en.includes('Wikimedia'), false);
  assert.ok(missingMeta.footerCaption.ar.includes('رسم توضيحي'));

  const loadingMeta = getSynbioAtlasRenderMeta('loading');
  assert.equal(loadingMeta.showPlaceholderBox, false);
  assert.equal(loadingMeta.showSchematicFallback, true);
  assert.equal(loadingMeta.showExternalCredit, false);

  const loadedMeta = getSynbioAtlasRenderMeta('loaded');
  assert.equal(loadedMeta.showSchematicFallback, false);
  assert.equal(loadedMeta.showExternalCredit, true);
});

test('Click-to-learn inspector exposes explanations in Training Mode and strictly redacts hints/verdicts in Exam Mode', () => {
  const keys = Object.keys(SYNBIO_INSPECTOR_ITEMS) as InspectableSynbioItemKey[];
  assert.ok(keys.length >= 30, `expected full coverage of DNA parts + tools, got ${keys.length}`);

  for (const key of keys) {
    const training = getInspectableCardContent(key, 'training', 'reverse');
    assert.ok(training.whyWeUse && training.whyWeUse.ar.length > 0, `missing training whyWeUse for ${key}`);
    assert.ok(training.whatBreaks && training.whatBreaks.ar.length > 0, `missing training whatBreaks for ${key}`);

    const exam = getInspectableCardContent(key, 'exam', 'reverse');
    assert.equal(exam.code, training.code);
    assert.equal(exam.name.ar, training.name.ar);
    assert.equal(exam.whyWeUse, null, `exam must redact whyWeUse for ${key}`);
    assert.equal(exam.whatBreaks, null, `exam must redact whatBreaks for ${key}`);
    assert.equal(exam.polarityLabel, null, `exam must redact polarity verdict for ${key}`);
  }

  // DNA parts support explicit 180° flip; non-DNA tools do not
  assert.equal(getInspectableCardContent('pLac', 'training', 'forward').canFlipPolarity, true);
  assert.equal(getInspectableCardContent('GFP', 'exam', 'reverse').canFlipPolarity, true);
  assert.equal(getInspectableCardContent('AmpR', 'training', 'forward').canFlipPolarity, true);
  assert.equal(getInspectableCardContent('t4-ligase', 'training').canFlipPolarity, false);
  assert.equal(getInspectableCardContent('plate-lb-amp', 'exam').canFlipPolarity, false);
  assert.equal(getInspectableCardContent('uv-transilluminator', 'training').canFlipPolarity, false);
});


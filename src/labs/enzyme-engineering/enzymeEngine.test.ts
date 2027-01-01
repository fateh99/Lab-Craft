import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ENZYME_PRESETS,
  ENZYME_PRESET_MAP,
  PURE_ENZYME_PRESETS,
} from './enzymePresets';
import {
  aspiratePipetteReagent,
  buildEnzymeReport,
  computeAssayRemainingActivityPct,
  computeMeasuredAssayRemainingPct,
  computeAssayTubeSignal,
  computeBeerLambertRateUmolMin,
  computeBufferSaltMassG,
  computeCitrusClearingPct,
  computeEnzymeActivityUml,
  computeExtractionIntegrity,
  computeKineticReadout,
  computeLineweaverBurkPoints,
  computeLipaseTitrationActivityUml,
  computeMichaelisMentenRate,
  computePctInhibition,
  computeRemainingActivityPct,
  computeSpecificActivityUmg,
  computeThermalFactor,
  countAssayAdditions,
  createInitialEnzymeState,
  createInitialPipetteState,
  describeExtractionIntegrityIssues,
  dispensePipetteToTube,
  ejectPipetteTip,
  evaluateEnzymeRun,
  getApparentKinetics,
  pickNextMysteryCase,
  pickNextPresetId,
  pickPipetteTip,
  shuffleApplicationChoices,
} from './enzymeEngine';

test('All 9 enzyme presets load cleanly with distinct substrate fingerprints', () => {
  assert.equal(ENZYME_PRESETS.length, 9);
  assert.equal(PURE_ENZYME_PRESETS.length, 8);
  assert.equal(ENZYME_PRESET_MAP.citrus_cleaner.isPureEnzyme, false);
  assert.ok(ENZYME_PRESET_MAP.amylase.source.ar.includes('جل الألوفيرا'));

  const tubes = new Set(ENZYME_PRESETS.map((p) => p.assayTubeId));
  assert.equal(tubes.size, 9, 'Every preset must have a unique assay fingerprint');
});

test('Boiling kills activity for all pure enzymes while citrus_cleaner retains partial non-enzymatic clearing', () => {
  for (const preset of PURE_ENZYME_PRESETS) {
    assert.equal(computeThermalFactor(95, preset), 0, `${preset.id} must denature at 95 °C`);
    assert.ok(computeAssayTubeSignal(preset, 'boiled', 1) <= 0.01);
    assert.equal(computeAssayTubeSignal(preset, 'blank', 1), 0);
  }
  const citrusRaw = computeAssayTubeSignal(ENZYME_PRESET_MAP.citrus_cleaner, 'fresh', 1);
  const citrusBoiled = computeAssayTubeSignal(ENZYME_PRESET_MAP.citrus_cleaner, 'boiled', 1);
  assert.ok(citrusRaw > citrusBoiled);
  assert.ok(citrusBoiled >= 0.4, 'Boiled citrus bio-extract retains organic acid + D-limonene clearing');
  assert.ok(computeCitrusClearingPct('raw') > computeCitrusClearingPct('boiled'));
  assert.ok(computeCitrusClearingPct('boiled') > computeCitrusClearingPct('water'));
});

test('PPO anti-browning inhibitors sharply stop browning signal', () => {
  const uninhibited = computeAssayTubeSignal(ENZYME_PRESET_MAP.ppo, 'fresh', 1, 'none', {
    ppoInhibitor: 'none',
  });
  const edta = computeAssayTubeSignal(ENZYME_PRESET_MAP.ppo, 'fresh', 1, 'none', {
    ppoInhibitor: 'edta',
  });
  const ascorbic = computeAssayTubeSignal(ENZYME_PRESET_MAP.ppo, 'fresh', 1, 'none', {
    ppoInhibitor: 'ascorbic',
  });
  assert.ok(uninhibited > 0.85);
  assert.ok(edta < 0.12);
  assert.ok(ascorbic < 0.15);
});

test('Lipase titration worked example equals 6.00 U/mL', () => {
  const activity = computeLipaseTitrationActivityUml({
    naohVolumeMl: 1.2,
    naohNormality: 0.01,
    timeMin: 10.0,
    enzymeVolMl: 1.0,
    dilutionFactor: 5,
  });
  assert.equal(Number(activity.toFixed(2)), 6.0);
});

test('LOX spectrophotometric Beer-Lambert worked example equals 0.006 umol/min', () => {
  const rate = computeBeerLambertRateUmolMin({
    deltaAbsPerMin: 0.05,
    totalVolumeL: 0.003,
    epsilonMInvCmInv: 25000,
    pathLengthCm: 1.0,
  });
  assert.equal(Number(rate.toFixed(4)), 0.006);
});

test('Alliinase requires tissue crushing and matches 75.0% yeast inhibition worked example', () => {
  const intact = computeAssayTubeSignal(ENZYME_PRESET_MAP.alliinase, 'fresh', 1, 'none', {
    garlicCrushed: false,
  });
  const crushed = computeAssayTubeSignal(ENZYME_PRESET_MAP.alliinase, 'fresh', 1, 'none', {
    garlicCrushed: true,
  });
  assert.ok(intact <= 0.05, 'Intact garlic must stay inactive due to compartmentalization');
  assert.ok(crushed > 0.85, 'Crushed garlic generates allicin strongly');
  assert.equal(Number(computePctInhibition(20.0, 5.0).toFixed(1)), 75.0);
});

test('Michaelis-Menten & inhibition shifts match textbook behavior', () => {
  assert.equal(computeMichaelisMentenRate(5.0, 100, 5.0, 'none'), 50.0);
  const comp = getApparentKinetics(100, 5.0, 'competitive', 2.0);
  assert.equal(comp.vmaxApp, 100);
  assert.equal(comp.kmApp, 10.0);

  const nonComp = getApparentKinetics(100, 5.0, 'noncompetitive', 2.0);
  assert.equal(nonComp.vmaxApp, 50);
  assert.equal(nonComp.kmApp, 5.0);

  const pts = computeLineweaverBurkPoints(100, 5.0, 'none', [5, 10, 20]);
  assert.ok(Math.abs(pts[0].invS - 0.2) < 1e-6);
  assert.ok(Math.abs(pts[0].invV - 0.02) < 1e-6);
});

test('Buffer molarity & U/mL / U/mg LabPad worked examples hold exactly', () => {
  assert.equal(computeBufferSaltMassG(0.05, 136.09, 100), 0.68);
  const activity = computeEnzymeActivityUml({
    umolProduct: 0.4,
    timeMin: 2.0,
    enzymeVolMl: 0.1,
    dilutionFactor: 10,
  });
  assert.equal(Number(activity.toFixed(1)), 20.0);
  assert.equal(Number(computeSpecificActivityUmg(activity, 2.0).toFixed(1)), 10.0);
});

test('Warm extraction / skipping ice bath reduces extraction integrity visibly', () => {
  const cold = createInitialEnzymeState('training', 'extraction', 'catalase');
  cold.saltMassG = 0.68;
  cold.sampleMassG = 10.0;
  cold.bufferVolumeMl = 100;
  cold.homogeneityPct = 95;
  cold.bufferPh = ENZYME_PRESET_MAP.catalase.optPh;
  cold.extractTempC = 4;
  cold.iceBathUsed = true;
  cold.filtered = true;

  const warm = { ...cold, extractTempC: 66, iceBathUsed: false };
  assert.ok(computeExtractionIntegrity(cold) > 0.95);
  assert.ok(computeExtractionIntegrity(warm) < 0.25);
});

test('Mystery case picker covers all 8 pure enzymes (excludes citrus_cleaner) with no immediate repeat', () => {
  const seen = new Set<string>();
  let prevKey: string | null = null;
  for (let i = 0; i < 200; i++) {
    const next = pickNextMysteryCase(prevKey);
    assert.notEqual(next.key, prevKey);
    assert.notEqual(next.presetId, 'citrus_cleaner');
    seen.add(next.presetId);
    prevKey = next.key;
  }
  assert.equal(seen.size, 8, 'All 8 pure enzymes should be reachable in Mystery Mode');

  let prevPreset = pickNextPresetId(null);
  for (let i = 0; i < 25; i++) {
    const nextPreset = pickNextPresetId(prevPreset);
    assert.notEqual(nextPreset, prevPreset);
    prevPreset = nextPreset;
  }
});

test('Perfect extraction run scores 100% and passes', () => {
  const s = createInitialEnzymeState('training', 'extraction', 'invertase');
  const p = ENZYME_PRESET_MAP.invertase;
  s.saltBalanceTared = true;
  s.saltMassG = p.extractionBuffer.targetSaltG;
  s.saltTransferred = true;
  s.sampleBalanceTared = true;
  s.sampleMassG = p.targetSampleMassG;
  s.sampleTransferred = true;
  s.bufferVolumeMl = 100;
  s.stirBarInBeaker = true;
  s.stirRpm = 450;
  s.homogeneityPct = 98;
  s.bufferPh = p.optPh;
  s.extractTempC = 4;
  s.iceBathUsed = true;
  s.filtered = true;
  s.tubes.fresh.reacted = true;
  s.tubes.boiled.reacted = true;
  s.tubes.blank.reacted = true;
  s.estimatedKmInput = String(p.kmMm);
  s.estimatedVmaxInput = String(p.vmaxUml);
  s.selectedAppId = p.application.id;

  const result = evaluateEnzymeRun(s);
  assert.equal(result.score, 100);
  assert.equal(result.passed, true);
  assert.equal(result.errors.length, 0);
});

test('Stage 3 tubes start un-reacted and Stage 4 Km/Vmax estimate inputs start blank', () => {
  const s = createInitialEnzymeState('training', 'extraction', 'catalase');
  assert.equal(s.tubes.fresh.reacted, false);
  assert.equal(s.tubes.fresh.substrateAdded, false);
  assert.equal(s.tubes.fresh.enzymeAdded, false);
  assert.equal(s.tubes.boiled.reacted, false);
  assert.equal(s.tubes.blank.reacted, false);
  assert.equal(s.estimatedKmInput, '');
  assert.equal(s.estimatedVmaxInput, '');
});

test('Stage 4 kinetic readout separates v/Vmax relative % from Stage 2 extraction integrity', () => {
  const s = createInitialEnzymeState('training', 'extraction', 'catalase');
  const p = ENZYME_PRESET_MAP.catalase;
  s.bufferVolumeMl = 100;
  s.kineticTempC = p.optTempC;
  s.kineticPh = p.optPh;
  s.substrateConcMm = p.kmMm;
  s.inhibitor = 'none';

  const readout = computeKineticReadout(s);
  assert.equal(Number(readout.rateUml.toFixed(1)), Number((p.vmaxUml / 2).toFixed(1)));
  assert.equal(Math.round(readout.relativeToVmaxPct), 50);
  // With default unadjusted KH2PO4 pH 4.70, homogeneity 0, and unfiltered extract, integrity is ~61%
  assert.ok(readout.extractionIntegrityPct >= 55 && readout.extractionIntegrityPct <= 68);
  assert.equal(
    Math.round(readout.combinedRemainingPct),
    Math.round(computeRemainingActivityPct(s))
  );

  const issues = describeExtractionIntegrityIssues(s);
  assert.ok(issues.some((i) => i.code === 'ph'));
  assert.ok(issues.some((i) => i.code === 'mix'));
  assert.ok(issues.some((i) => i.code === 'filter'));
});

test('Stage 1 structured activeSiteNodes & unique diagramVariant across all 9 presets', () => {
  const variants = new Set(ENZYME_PRESETS.map((p) => p.diagramVariant));
  assert.equal(variants.size, 9, 'Every preset must have its own unique diagramVariant');
  assert.equal(ENZYME_PRESET_MAP.citrus_cleaner.diagramVariant, 'synergy_mixture');

  for (const preset of ENZYME_PRESETS) {
    assert.ok(preset.substrateShortLabel.trim().length > 0);
    assert.ok(preset.equationLtr.trim().length > 0);
    assert.ok(preset.activeSiteNodes.length >= 2, `${preset.id} needs >= 2 activeSiteNodes`);
    for (const node of preset.activeSiteNodes) {
      assert.ok(node.shortLabel.trim().length > 0);
      assert.notEqual(node.shortLabel.trim(), 'Catalytic', `${preset.id} must not slice "Catalytic"`);
      assert.notEqual(node.shortLabel.trim(), 'Crude', `${preset.id} must not slice "Crude"`);
      assert.ok(node.roleTitleAr.trim().length > 0);
      assert.ok(node.roleDescAr.trim().length > 0);
    }
  }
  assert.ok(
    !ENZYME_PRESET_MAP.lox.activeSiteNodes.some((n) => n.shortLabel.toUpperCase().includes('PUFA')),
    'LOX enzyme nodes must NOT list substrate PUFA as a residue'
  );
  assert.equal(ENZYME_PRESET_MAP.catalase.equationLtr, '2 H₂O₂ → 2 H₂O + O₂↑');
});

test('Stage 3 pipette state machine flags dirty-tip cross-contamination & counts 0..6 additions', () => {
  let p = createInitialPipetteState();
  assert.equal(aspiratePipetteReagent(p, 'substrate').ok, false);

  const picked = pickPipetteTip(p);
  assert.equal(picked.ok, true);
  p = picked.next;

  const asp1 = aspiratePipetteReagent(p, 'fresh');
  assert.equal(asp1.ok, true);
  assert.equal(asp1.contaminated, false);
  const disp1 = dispensePipetteToTube(asp1.next, 'fresh');
  assert.equal(disp1.ok, true);
  p = disp1.next;

  // Reusing dirty 'fresh' tip in 'blank' bottle triggers cross-contamination!
  const aspContam = aspiratePipetteReagent(p, 'blank');
  assert.equal(aspContam.ok, true);
  assert.equal(aspContam.contaminated, true);

  // Ejecting resets cleanly
  p = ejectPipetteTip(aspContam.next);
  assert.equal(p.hasTip, false);
  assert.equal(p.dirtyFrom, null);

  // Contaminated negative controls show trace false signal
  assert.ok(computeAssayTubeSignal(ENZYME_PRESET_MAP.catalase, 'blank', 1, 'none', { contaminated: true }) > 0.08);
  assert.ok(computeAssayTubeSignal(ENZYME_PRESET_MAP.catalase, 'boiled', 1, 'none', { contaminated: true }) > 0.1);

  const s = createInitialEnzymeState('training', 'extraction', 'catalase');
  assert.equal(countAssayAdditions(s.tubes), 0);
  s.tubes.fresh.substrateAdded = true;
  s.tubes.fresh.enzymeAdded = true;
  s.tubes.boiled.substrateAdded = true;
  s.tubes.boiled.enzymeAdded = true;
  s.tubes.blank.substrateAdded = true;
  s.tubes.blank.enzymeAdded = true;
  assert.equal(countAssayAdditions(s.tubes), 6);

  s.crossContaminated = true;
  const ev = evaluateEnzymeRun(s);
  assert.ok(ev.errors.some((e) => e.code === 'cross-contamination' && e.deduction === 12));
});

test('Healthy 100% chilled Catalase run reports Remaining Activity 100% (fixes 50% [S]=Km bug)', () => {
  const s = createInitialEnzymeState('training', 'extraction', 'catalase');
  const p = ENZYME_PRESET_MAP.catalase;
  s.saltBalanceTared = true;
  s.saltMassG = p.extractionBuffer.targetSaltG;
  s.saltTransferred = true;
  s.sampleBalanceTared = true;
  s.sampleMassG = p.targetSampleMassG;
  s.sampleTransferred = true;
  s.bufferVolumeMl = 100;
  s.stirBarInBeaker = true;
  s.stirRpm = 450;
  s.homogeneityPct = 100;
  s.bufferPh = p.optPh;
  s.extractTempC = 4;
  s.iceBathUsed = true;
  s.filtered = true;
  s.tubes.fresh = { substrateAdded: true, enzymeAdded: true, reacted: true };
  s.tubes.boiled = { substrateAdded: true, enzymeAdded: true, reacted: true };
  s.tubes.blank = { substrateAdded: true, enzymeAdded: true, reacted: true };
  s.substrateConcMm = p.kmMm; // Default Stage 4 [S]=Km (50% saturation) MUST NOT leak into Remaining %!
  s.estimatedKmInput = String(p.kmMm);
  s.estimatedVmaxInput = String(p.vmaxUml);
  s.selectedAppId = p.application.id;
  s.substrateDocked = true;
  s.inspectedHotspots = ['heme'];

  assert.equal(computeAssayRemainingActivityPct(s), 100);
  assert.equal(computeMeasuredAssayRemainingPct(s), 100);
  const report = buildEnzymeReport(s);
  assert.equal(report.evaluation.remainingPct, 100);
  assert.equal(report.calculations.remainingActivityPct, 100);
  assert.equal(report.calculations.activityUml, 60.0);
  assert.equal(report.calculations.proteinConcMgMl, 2.4);
  assert.equal(report.calculations.specificActivityUmg, 25.0);
  assert.equal(report.mistakes.length, 0);
  assert.ok(report.strengths.length >= 6);
});

test('Initial Stage 3 mount has all 3 tubes empty and remaining activity null until assayed', () => {
  const s = createInitialEnzymeState('training', 'extraction', 'catalase');
  for (const id of ['fresh', 'boiled', 'blank'] as const) {
    assert.equal(s.tubes[id].substrateAdded, false, `${id} must start with no substrate`);
    assert.equal(s.tubes[id].enzymeAdded, false, `${id} must start with no enzyme/sample`);
    assert.equal(s.tubes[id].reacted, false, `${id} must start unreacted`);
  }
  assert.equal(countAssayAdditions(s.tubes), 0);
  assert.equal(computeMeasuredAssayRemainingPct(s), null, 'Unassayed state must return null %');

  // Partial addition (only substrate) must still remain unmeasured
  s.tubes.fresh.substrateAdded = true;
  assert.equal(computeMeasuredAssayRemainingPct(s), null);

  // Reacting the Fresh tube unlocks real measured remaining activity
  s.tubes.fresh.enzymeAdded = true;
  s.tubes.fresh.reacted = true;
  assert.notEqual(computeMeasuredAssayRemainingPct(s), null);
});

test('buildEnzymeReport surfaces distinct autopsy errors and shuffleApplicationChoices reorders stably', () => {
  const s = createInitialEnzymeState('training', 'extraction', 'catalase');
  assert.equal(s.selectedAppId, null, 'Application choice must start unselected');
  s.skippedTarePenalty = true;
  s.extractTempC = 65;
  s.iceBathUsed = false;
  s.crossContaminated = true;
  s.estimatedKmInput = '99';
  s.estimatedVmaxInput = '10';
  s.selectedAppId = 'lipid-wastewater';

  const report = buildEnzymeReport(s);
  const codes = new Set(report.mistakes.map((m) => m.code));
  assert.ok(codes.has('skipped-tare'));
  assert.ok(codes.has('warm-extraction'));
  assert.ok(codes.has('cross-contamination'));
  assert.ok(codes.has('km-estimate'));
  assert.ok(codes.has('vmax-estimate'));
  assert.ok(codes.has('app-mismatch'));

  const runA1 = shuffleApplicationChoices('seed-alpha');
  const runA2 = shuffleApplicationChoices('seed-alpha');
  const runB = shuffleApplicationChoices('seed-beta');
  assert.equal(runA1.length, 9);
  assert.deepEqual(
    runA1.map((c) => c.id),
    runA2.map((c) => c.id)
  );
  assert.notDeepEqual(
    runA1.map((c) => c.id),
    runB.map((c) => c.id)
  );
});


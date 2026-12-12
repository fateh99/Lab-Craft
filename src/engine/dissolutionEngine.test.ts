import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DISSOLUTION_BASKET_TARGET_RPM,
  DISSOLUTION_PADDLE_TARGET_RPM,
  DISSOLUTION_TARGET_TEMP_C,
  DISSOLUTION_TARGET_VOLUME_ML,
  DISSOLUTION_USP_Q_PCT,
  DissolutionAnalyzerId,
  DissolutionApparatusId,
  DissolutionDosageFormId,
  DissolutionFormulationTypeId,
  adjustBathTempC,
  adjustPaddleRpm,
  advanceDegassingStep,
  advanceHplcSeparationProgress,
  buildDissolutionLabPadChecklist,
  createInitialDissolutionState,
  dropTabletIntoVessel,
  evaluateDissolutionRun,
  generateDissolutionChromatogram,
  generateOverlappingUvSpectra,
  insertAndReadUvSample,
  insertAndZeroUvBlank,
  loadHplcVialIntoAutosampler,
  lowerPaddleHead,
  pourDissolutionMediaStep,
  pullSamplingSyringeByDeltaPct,
  resolveDissolutionBackAction,
  selectAnalyticalInstrument,
  transferAliquotToHplcVial,
  wipeQuartzCuvette,
} from './dissolutionEngine';

function runDissolutionWorkflow(opts: {
  apparatus?: DissolutionApparatusId;
  dosageForm?: DissolutionDosageFormId;
  formulationType?: DissolutionFormulationTypeId;
  volumeMl?: number;
  degas?: boolean;
  tempC?: number;
  rpm?: number;
  sampleAliquot?: boolean;
  analyzer?: DissolutionAnalyzerId;
  wipeCuvette?: boolean;
  zeroBlank?: boolean;
}) {
  const apparatus = opts.apparatus ?? 'paddle';
  const dosageForm = opts.dosageForm ?? (apparatus === 'basket' ? 'capsule' : 'tablet');
  const formulationType = opts.formulationType ?? 'single_api';

  let st = createInitialDissolutionState({
    apparatus,
    dosageForm,
    formulationType,
  });

  // Pour Phosphate Buffer pH 5.8
  const targetVol = opts.volumeMl ?? DISSOLUTION_TARGET_VOLUME_ML;
  while (st.mediaVolumeMl < targetVol) {
    st = pourDissolutionMediaStep(st, 0.1);
  }
  st = { ...st, mediaVolumeMl: targetVol };

  if (opts.degas !== false) {
    st = advanceDegassingStep(st, 100);
  }

  const targetTemp = opts.tempC ?? DISSOLUTION_TARGET_TEMP_C;
  st = adjustBathTempC(st, targetTemp - st.bathTempC);

  const defaultRpm =
    apparatus === 'basket'
      ? DISSOLUTION_BASKET_TARGET_RPM
      : DISSOLUTION_PADDLE_TARGET_RPM;
  const targetRpm = opts.rpm ?? defaultRpm;
  st = adjustPaddleRpm(st, targetRpm - st.rpm);

  st = dropTabletIntoVessel(st);
  st = lowerPaddleHead(st);
  st = { ...st, runStatus: 'complete', elapsedMin: 30 };

  if (opts.sampleAliquot !== false) {
    st = pullSamplingSyringeByDeltaPct(st, 100);
  }

  const analyzer =
    opts.analyzer ?? (formulationType === 'multi_api' ? 'hplc' : 'uv_vis');
  st = selectAnalyticalInstrument(st, analyzer);

  if (st.selectedAnalyzer === 'uv_vis') {
    if (opts.wipeCuvette !== false) {
      st = wipeQuartzCuvette(st);
    }
    if (opts.zeroBlank !== false) {
      st = insertAndZeroUvBlank(st);
    }
    st = insertAndReadUvSample(st);
  } else if (st.selectedAnalyzer === 'hplc') {
    st = transferAliquotToHplcVial(st);
    st = loadHplcVialIntoAutosampler(st);
    st = advanceHplcSeparationProgress(st, 100);
  }

  return st;
}

test('Apparatus 2 Paddle + Single-API Tablet + UV-Vis (wiped + zeroed) reaches ~94% and PASSES at 100%', () => {
  const st = runDissolutionWorkflow({
    apparatus: 'paddle',
    dosageForm: 'tablet',
    formulationType: 'single_api',
    analyzer: 'uv_vis',
  });
  const ev = evaluateDissolutionRun(st);

  assert.equal(ev.passed, true);
  assert.equal(ev.uspStage1Pass, true);
  assert.equal(ev.accuracyScore, 100);
  assert.equal(ev.primaryFault, null);
  assert.equal(ev.routingOptimal, true);
  assert.ok(ev.measuredAbs !== null && ev.measuredAbs > 0.5 && ev.measuredAbs < 0.6);
  assert.ok(ev.releaseAt30MinPct >= 92 && ev.releaseAt30MinPct <= 96);

  const checklist = buildDissolutionLabPadChecklist(st, true);
  assert.equal(checklist.progressPct, 100);
});

test('Apparatus 1 Basket (100 RPM) + Multi-API Capsule + HPLC separates both APIs and PASSES at 100%', () => {
  const st = runDissolutionWorkflow({
    apparatus: 'basket',
    dosageForm: 'capsule',
    formulationType: 'multi_api',
    analyzer: 'hplc',
  });
  const ev = evaluateDissolutionRun(st);

  assert.equal(ev.passed, true);
  assert.equal(ev.targetRpm, 100);
  assert.equal(ev.accuracyScore, 100);
  assert.equal(ev.capsuleFloatingWarning, false);
  assert.ok(ev.releaseAt30MinPct >= 90);
  assert.ok(ev.releaseApi2At30MinPct !== null && ev.releaseApi2At30MinPct >= 88);

  const chrom = generateDissolutionChromatogram(st, ev);
  assert.ok(chrom.length > 60);
  // Both retention peaks (2.8 min and 5.1 min) must be prominent
  const peak1 = chrom.find((p) => p.timeMin === 2.8);
  const peak2 = chrom.find((p) => p.timeMin === 5.1);
  assert.ok(peak1 && peak1.signalMau > 70);
  assert.ok(peak2 && peak2.signalMau > 55);
});

test('Multi-API routed to UV-Vis triggers spectral overlap mistake warning and blocks direct UV quantification', () => {
  let st = createInitialDissolutionState({
    apparatus: 'paddle',
    dosageForm: 'tablet',
    formulationType: 'multi_api',
  });
  st = { ...st, mediaVolumeMl: 900, degassed: true, bathTempC: 37.0, rpm: 50, tabletDropped: true, paddleLowered: true, runStatus: 'complete', elapsedMin: 30, sampleWithdrawn: true };

  st = selectAnalyticalInstrument(st, 'uv_vis');
  assert.equal(st.selectedAnalyzer, null);
  assert.equal(st.uvOverlapWarningShown, true);

  const spectra = generateOverlappingUvSpectra(st);
  assert.ok(spectra.some((pt) => pt.api1Abs > 0.2 && pt.api2Abs > 0.1));

  // Switching to HPLC resolves cleanly
  st = selectAnalyticalInstrument(st, 'hplc');
  assert.equal(st.selectedAnalyzer, 'hplc');
  assert.equal(st.uvOverlapWarningShown, false);
});

test('Single-API routed to HPLC is accepted as valid PASS with efficiency advisory', () => {
  const st = runDissolutionWorkflow({
    apparatus: 'paddle',
    dosageForm: 'tablet',
    formulationType: 'single_api',
    analyzer: 'hplc',
  });
  const ev = evaluateDissolutionRun(st);
  assert.equal(ev.passed, true);
  assert.equal(ev.routingValid, true);
  assert.equal(ev.hplcSingleApiAdvisory, true);
});

test('Floating Capsule in Apparatus 2 Paddle without sinker triggers warning & OOS penalty', () => {
  const st = runDissolutionWorkflow({
    apparatus: 'paddle',
    dosageForm: 'capsule',
    formulationType: 'single_api',
    rpm: 50,
    analyzer: 'uv_vis',
  });
  const ev = evaluateDissolutionRun(st);

  assert.equal(ev.capsuleFloatingWarning, true);
  assert.equal(ev.passed, false);
  assert.ok(ev.faults.includes('capsule_floating_paddle'));
  assert.ok(ev.releaseAt30MinPct < DISSOLUTION_USP_Q_PCT);
});

test('Unwiped Quartz Cuvette adds fingerprint absorbance error (+0.088 Abs) and fails UV-Vis QC', () => {
  const clean = evaluateDissolutionRun(
    runDissolutionWorkflow({ wipeCuvette: true, zeroBlank: true })
  );
  const smudged = evaluateDissolutionRun(
    runDissolutionWorkflow({ wipeCuvette: false, zeroBlank: true })
  );

  assert.equal(smudged.uvFingerprintError, true);
  assert.equal(smudged.passed, false);
  assert.ok(smudged.faults.includes('uv_not_wiped'));
  assert.ok(
    (smudged.measuredAbs ?? 0) > (clean.measuredAbs ?? 0) + 0.08,
    'Fingerprint smudge must elevate UV absorbance readout'
  );
});

test('Skipping degassing, wrong temp/RPM fail USP <711>, and 4-scene History API back resolver steps cleanly', () => {
  const notDegassed = evaluateDissolutionRun(runDissolutionWorkflow({ degas: false }));
  assert.equal(notDegassed.passed, false);
  assert.equal(notDegassed.primaryFault, 'not_degassed');

  const cold = evaluateDissolutionRun(runDissolutionWorkflow({ tempC: 32.0 }));
  assert.equal(cold.passed, false);
  assert.equal(cold.primaryFault, 'temp_low');

  const fastRpm = evaluateDissolutionRun(runDissolutionWorkflow({ rpm: 100, apparatus: 'paddle' }));
  assert.equal(fastRpm.passed, false);
  assert.equal(fastRpm.primaryFault, 'rpm_high');

  assert.deepEqual(
    resolveDissolutionBackAction({ showResult: true, labPadOpen: false, activeScene: 'profile' }),
    { type: 'close_result' }
  );
  assert.deepEqual(
    resolveDissolutionBackAction({ showResult: false, labPadOpen: false, activeScene: 'profile' }),
    { type: 'prev_scene', target: 'quantify' }
  );
  assert.deepEqual(
    resolveDissolutionBackAction({ showResult: false, labPadOpen: false, activeScene: 'quantify' }),
    { type: 'prev_scene', target: 'paddle' }
  );
  assert.deepEqual(
    resolveDissolutionBackAction({ showResult: false, labPadOpen: false, activeScene: 'paddle' }),
    { type: 'prev_scene', target: 'media' }
  );
  assert.deepEqual(
    resolveDissolutionBackAction({ showResult: false, labPadOpen: false, activeScene: 'media' }),
    { type: 'exit_to_dashboard' }
  );
});

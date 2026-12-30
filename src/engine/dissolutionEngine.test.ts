import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DISSOLUTION_BASKET_TARGET_RPM,
  DISSOLUTION_BUFFER_TARGET_PH,
  DISSOLUTION_PADDLE_TARGET_RPM,
  DISSOLUTION_SALT_TARGET_G,
  DISSOLUTION_TARGET_TEMP_C,
  DISSOLUTION_TARGET_VOLUME_ML,
  DISSOLUTION_USP_Q_PCT,
  DissolutionAnalyzerId,
  DissolutionApparatusId,
  DissolutionDosageFormId,
  DissolutionFormulationTypeId,
  DISSOLUTION_KH2PO4_NATIVE_PH,
  DISSOLUTION_WEIGH_BOAT_TARE_G,
  addAcidDropToVessel,
  addBaseDropToPrepBeaker,
  addRescueAcidDropToPrepBeaker,
  addSolventToPrepStep,
  adjustBathTempC,
  adjustPaddleRpm,
  advanceDegassingStep,
  advanceHplcSeparationProgress,
  advanceSaltDissolutionStep,
  buildDissolutionLabPadChecklist,
  clearAcidHazardVapor,
  computeHendersonHasselbalchBufferPh,
  createInitialDissolutionState,
  dropStirBarIntoPrepBeaker,
  dropTabletIntoVessel,
  evaluateDissolutionRun,
  generateDissolutionChromatogram,
  generateOverlappingUvSpectra,
  getDissolutionBalanceReadoutG,
  getDosageDropPrerequisites,
  insertAndReadUvSample,
  insertAndZeroUvBlank,
  isBufferPhInSpec,
  isSaltMassInSpec,
  loadHplcVialIntoAutosampler,
  lowerPaddleHead,
  openDissolutionSaltJarCap,
  placeBoatOnDissolutionBalance,
  placeDosageUnitOnBalance,
  pourDissolutionMediaStep,
  pourPrepWaterToBeakerStep,
  pourSaltFromSpatulaToBoat,
  pullSamplingSyringeByDeltaPct,
  recordDosageUnitToLog,
  resetBufferPrep,
  resolveDissolutionBackAction,
  returnSaltFromBoatToJar,
  scoopSaltIntoSpatula,
  selectAcidReagent,
  selectAnalyticalInstrument,
  setDissolutionBenchMode,
  setPhElectrodeInBeaker,
  setPrepStirrerRpm,
  tareDissolutionBalance,
  transferAliquotToHplcVial,
  transferBufferToDissolutionVesselStep,
  transferSaltToPrepVessel,
  transferWeighedSaltBoatToBeaker,
  updateSampleLogNote,
  verifyBufferPh,
  weighPhosphateSaltStep,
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

test('Pharmacopeial buffer prep: weigh KH2PO4, transfer, progressive water fill, H3PO4/HCl adjustment, and pH verification', () => {
  let st = createInitialDissolutionState();
  st = setDissolutionBenchMode(st, 'pharmacopeial');

  // Cannot transfer tiny salt mass
  st = weighPhosphateSaltStep(st, 0.3);
  assert.equal(transferSaltToPrepVessel(st).saltAddedToVessel, false);

  // Weigh target 6.8 g and transfer into prep vessel
  st = weighPhosphateSaltStep(st, 6.5);
  assert.equal(st.saltWeighedG, DISSOLUTION_SALT_TARGET_G);
  assert.equal(isSaltMassInSpec(st.saltWeighedG), true);
  st = transferSaltToPrepVessel(st);
  assert.equal(st.saltAddedToVessel, true);
  assert.equal(st.bufferPrepActive, true);
  assert.equal(st.bufferPh, 7.2);

  // Fill purified water progressively to 900 mL
  while (st.solventVolumeMl < DISSOLUTION_TARGET_VOLUME_ML) {
    st = addSolventToPrepStep(st, 0.2, false);
  }
  st = { ...st, solventVolumeMl: DISSOLUTION_TARGET_VOLUME_ML, mediaVolumeMl: DISSOLUTION_TARGET_VOLUME_ML };
  assert.equal(st.acidInVesselFirst, false);

  // Adjust with 7 drops of H3PO4 -> 7.20 - 1.40 = 5.80 (target pH 5.80 ± 0.05)
  st = selectAcidReagent(st, 'H3PO4');
  st = addAcidDropToVessel(st, 'H3PO4', 7);
  assert.equal(st.bufferPh, DISSOLUTION_BUFFER_TARGET_PH);
  assert.equal(isBufferPhInSpec(st.bufferPh), true);
  st = verifyBufferPh(st);
  assert.equal(st.bufferPhVerified, true);

  // Switching to HCl with 5 drops also lands squarely on pH 5.80 (7.20 - 1.40)
  let stHcl = createInitialDissolutionState();
  stHcl = weighPhosphateSaltStep(stHcl, 6.8);
  stHcl = transferSaltToPrepVessel(stHcl);
  stHcl = addSolventToPrepStep(stHcl, 0.25, false);
  stHcl = addSolventToPrepStep(stHcl, 0.25, false);
  stHcl = addAcidDropToVessel(stHcl, 'HCl', 5);
  assert.equal(stHcl.bufferPh, 5.8);
  assert.equal(isBufferPhInSpec(stHcl.bufferPh), true);

  // Out-of-spec buffer pH in active buffer prep penalizes evaluation
  const offPhRun = runDissolutionWorkflow({});
  const offPhEval = evaluateDissolutionRun({
    ...offPhRun,
    bufferPrepActive: true,
    bufferPh: 6.6,
    bufferPhVerified: false,
  });
  assert.equal(offPhEval.bufferPhInSpec, false);
  assert.ok(offPhEval.faults.includes('buffer_ph_off'));
  assert.ok(offPhEval.accuracyScore < 100);
});

test('Water-on-concentrated-acid hazard triggers in Exam mode, logs violation & penalizes score, but stays safe/instructive in Training mode', () => {
  // Exam mode: adding concentrated acid to dry vessel then pouring water triggers vapor + violation
  let exam = createInitialDissolutionState();
  exam = addAcidDropToVessel(exam, 'HCl', 3);
  assert.equal(exam.acidInVesselFirst, true);
  assert.equal(exam.bufferPh, 1.5);

  exam = addSolventToPrepStep(exam, 0.2, true);
  assert.equal(exam.waterOnAcidHazardTriggered, true);
  assert.equal(exam.waterOnAcidVaporActive, true);
  assert.equal(exam.safetyHazardCount, 1);
  assert.equal(exam.lastHazardCode, 'water_on_concentrated_acid');

  // Venting vapor clears active plume without erasing the recorded violation
  exam = clearAcidHazardVapor(exam);
  assert.equal(exam.waterOnAcidVaporActive, false);
  assert.equal(exam.waterOnAcidHazardTriggered, true);
  assert.equal(exam.safetyHazardCount, 1);

  // Score penalty (-25) and failure in evaluation
  const baseline = runDissolutionWorkflow({});
  const hazardEval = evaluateDissolutionRun({
    ...baseline,
    bufferPrepActive: true,
    bufferPh: 5.8,
    bufferPhVerified: true,
    waterOnAcidHazardTriggered: true,
    safetyHazardCount: 1,
    lastHazardCode: 'water_on_concentrated_acid',
  });
  assert.equal(hazardEval.passed, false);
  assert.ok(hazardEval.faults.includes('water_on_concentrated_acid'));
  assert.equal(hazardEval.accuracyScore, 75);

  // Resetting buffer prep clears prep state and active vapor
  const reset = resetBufferPrep({ ...exam, waterOnAcidVaporActive: true });
  assert.equal(reset.saltWeighedG, 0);
  assert.equal(reset.solventVolumeMl, 0);
  assert.equal(reset.acidInVesselFirst, false);
  assert.equal(reset.waterOnAcidVaporActive, false);

  // Training mode: pouring water onto acid does NOT trigger Exam hazard flag or penalty
  let training = createInitialDissolutionState();
  training = addAcidDropToVessel(training, 'H3PO4', 2);
  training = addSolventToPrepStep(training, 0.2, false);
  assert.equal(training.waterOnAcidHazardTriggered, false);
  assert.equal(training.waterOnAcidVaporActive, false);
  assert.equal(training.safetyHazardCount, 0);
});

test('Analytical balance dosage weighing + inline sample log enforce drop prerequisites only when enforceChecks is enabled', () => {
  let st = createInitialDissolutionState({
    apparatus: 'paddle',
    dosageForm: 'tablet',
    formulationType: 'single_api',
  });
  st = { ...st, mediaVolumeMl: 900 };

  // Prerequisite flags start false (temp 34.5, not degassed, not weighed, not logged)
  const initialPrereq = getDosageDropPrerequisites(st);
  assert.equal(initialPrereq.allReady, false);
  assert.equal(initialPrereq.tempOk, false);
  assert.equal(initialPrereq.degasOk, false);
  assert.equal(initialPrereq.weighedOk, false);
  assert.equal(initialPrereq.loggedOk, false);

  // Enforced drop is blocked until all checks pass
  assert.equal(dropTabletIntoVessel(st, { enforceChecks: true }).tabletDropped, false);

  // Satisfy temp & degas, weigh & log
  st = adjustBathTempC(st, 2.5); // 37.0 °C
  st = advanceDegassingStep(st, 100);
  assert.equal(dropTabletIntoVessel(st, { enforceChecks: true }).tabletDropped, false);

  st = placeDosageUnitOnBalance(st);
  assert.equal(st.unitWeighedOnBalance, true);
  assert.equal(st.balanceReadingMg, 612.4);
  assert.equal(dropTabletIntoVessel(st, { enforceChecks: true }).tabletDropped, false);

  st = updateSampleLogNote(st, 'Batch #204');
  st = recordDosageUnitToLog(st, st.sampleLogNote);
  assert.equal(st.sampleLog.length, 1);
  assert.equal(st.sampleLog[0].massMg, 612.4);
  assert.equal(st.sampleLogNote, 'Batch #204');

  const readyPrereq = getDosageDropPrerequisites(st);
  assert.equal(readyPrereq.allReady, true);
  st = dropTabletIntoVessel(st, { enforceChecks: true });
  assert.equal(st.tabletDropped, true);

  // Legacy call without options remains backward compatible
  const legacy = { ...createInitialDissolutionState(), mediaVolumeMl: 900 };
  assert.equal(dropTabletIntoVessel(legacy).tabletDropped, true);
});

test('Dissolution bench scenes use safe pointer capture/release and cancel cleanup helpers', () => {
  const files = [
    path.resolve(process.cwd(), 'src/components/dissolution/DissolutionMediaScene.tsx'),
    path.resolve(process.cwd(), 'src/components/dissolution/DissolutionPaddleScene.tsx'),
  ];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    assert.ok(src.includes('safeSetPointerCapture'), `${path.basename(file)} must use safeSetPointerCapture`);
    assert.ok(src.includes('safeReleasePointerCapture'), `${path.basename(file)} must use safeReleasePointerCapture`);
    assert.ok(src.includes('onPointerCancel'), `${path.basename(file)} must handle onPointerCancel`);
    assert.ok(src.includes('onLostPointerCapture'), `${path.basename(file)} must handle onLostPointerCapture`);
    assert.equal(/\.setPointerCapture\(/.test(src), false, `${path.basename(file)} must not call raw .setPointerCapture(`);
    assert.equal(/\.releasePointerCapture\(/.test(src), false, `${path.basename(file)} must not call raw .releasePointerCapture(`);
  }
});

test('Result modal separates releasePctInSpec (≥ 85%) from acid dilution safety and cleans ((Tablet) formatting', () => {
  // High release (~94%) WITH water-on-acid hazard: release % passes (✓), safety & overall run fail (✗)
  const hazardRun = evaluateDissolutionRun({
    ...runDissolutionWorkflow({}),
    bufferPrepActive: true,
    bufferPh: 5.8,
    bufferPhVerified: true,
    waterOnAcidHazardTriggered: true,
    safetyHazardCount: 1,
    lastHazardCode: 'water_on_concentrated_acid',
  });
  assert.ok(hazardRun.releaseAt30MinPct >= 85);
  assert.equal(hazardRun.releasePctInSpec, true);
  assert.equal(hazardRun.uspStage1Pass, false);
  assert.equal(hazardRun.passed, false);
  assert.ok(hazardRun.faults.includes('water_on_concentrated_acid'));

  // Low release (< 85%) fails releasePctInSpec directly
  const lowRelease = evaluateDissolutionRun(runDissolutionWorkflow({ degas: false }));
  assert.ok(lowRelease.releaseAt30MinPct < 85);
  assert.equal(lowRelease.releasePctInSpec, false);

  // Workbench binds release30 row to releasePctInSpec, keeps acid_safety separate, and strips nested (Tablet)
  const wbSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/dissolution/DissolutionWorkbench.tsx'),
    'utf8'
  );
  assert.ok(wbSrc.includes('inSpec: evaluation.releasePctInSpec'));
  assert.equal(wbSrc.includes('inSpec: evaluation.uspStage1Pass'), false);
  assert.ok(wbSrc.includes('inSpec: !state.waterOnAcidHazardTriggered'));
  assert.equal(wbSrc.includes('(${dosageName})'), false);
  assert.ok(wbSrc.includes('cleanDosageName'));
});

test('Tactile Stage 1 balance (tare/overshoot/forgot-tare) + KH2PO4 native pH 4.58 + Henderson-Hasselbalch NaOH titration & acid rescue', () => {
  // 1) Weigh boat tare flow (2.45 g -> 0.00 g), scoop, pour, overshoot & return
  let st = createInitialDissolutionState();
  st = placeBoatOnDissolutionBalance(st);
  assert.equal(getDissolutionBalanceReadoutG(st), DISSOLUTION_WEIGH_BOAT_TARE_G);

  st = tareDissolutionBalance(st);
  assert.equal(getDissolutionBalanceReadoutG(st), 0);

  st = openDissolutionSaltJarCap(st);
  st = scoopSaltIntoSpatula(st, 1.8);
  st = pourSaltFromSpatulaToBoat(st, 1.8);
  assert.equal(getDissolutionBalanceReadoutG(st), 1.8);

  // Build up to slight overshoot (7.05 g) then return 0.25 g -> 6.80 g exact
  st = { ...st, saltWeighedG: 7.05 };
  st = returnSaltFromBoatToJar(st, 0.25);
  assert.equal(st.saltWeighedG, DISSOLUTION_SALT_TARGET_G);
  assert.equal(isSaltMassInSpec(st.saltWeighedG), true);

  st = transferWeighedSaltBoatToBeaker(st);
  assert.equal(st.saltAddedToVessel, true);
  assert.equal(st.forgotTareError, false);
  assert.equal(st.bufferPh, DISSOLUTION_KH2PO4_NATIVE_PH); // 4.58, NOT 7.00!

  // Skipping TARE flags forgotTareError
  let skipTare = createInitialDissolutionState();
  skipTare = placeBoatOnDissolutionBalance(skipTare);
  skipTare = { ...skipTare, saltWeighedG: 6.8 };
  skipTare = transferWeighedSaltBoatToBeaker(skipTare);
  assert.equal(skipTare.forgotTareError, true);

  // 2) Pour 1000 mL UPW, drop stir bar, spin at 400 RPM to dissolve 0% -> 100%
  while (st.solventVolumeMl < 1000) {
    st = pourPrepWaterToBeakerStep(st, 0.25, false);
  }
  assert.equal(st.solventVolumeMl, 1000);
  st = dropStirBarIntoPrepBeaker(st);
  st = setPrepStirrerRpm(st, 400);
  for (let i = 0; i < 4; i++) {
    st = advanceSaltDissolutionStep(st, 0.8);
  }
  assert.ok((st.dissolutionPct ?? 0) >= 95);

  // 3) Insert pH electrode -> settles at ~pH 4.58
  st = setPhElectrodeInBeaker(st, true);
  assert.equal(st.bufferPh, 4.58);

  // Pure acid below 4.58 without NaOH lowers pH cleanly
  const acidOnlyPh = computeHendersonHasselbalchBufferPh({
    saltMassG: 6.8,
    baseDrops: 0,
    acidDrops: 3,
    acidChoice: 'HCl',
  });
  assert.ok(acidOnlyPh < 4.58, `Expected acid-only pH < 4.58, got ${acidOnlyPh}`);

  // 4) Titrate UP with NaOH 0.2 M to 5.80 ± 0.05
  st = addBaseDropToPrepBeaker(st, 11);
  assert.ok(
    Math.abs(st.bufferPh - 5.8) <= 0.05,
    `Expected ~5.80 after NaOH titration, got ${st.bufferPh}`
  );
  assert.equal(isBufferPhInSpec(st.bufferPh), true);
  assert.equal(st.bufferPhVerified, true);

  // 5) Overshoot with extra NaOH (> 5.85) then rescue cleanly back down with H3PO4
  st = addBaseDropToPrepBeaker(st, 4);
  assert.ok(st.bufferPh > 5.85, `Expected overshoot > 5.85, got ${st.bufferPh}`);
  st = addRescueAcidDropToPrepBeaker(st, 'H3PO4', 4);
  assert.ok(
    Math.abs(st.bufferPh - 5.8) <= 0.05,
    `Expected acid rescue back to ~5.80, got ${st.bufferPh}`
  );
  assert.equal(isBufferPhInSpec(st.bufferPh), true);

  // 6) Transfer 900 mL degassed buffer into USP vessel
  st = advanceDegassingStep(st, 100);
  while (st.mediaVolumeMl < 900) {
    st = transferBufferToDissolutionVesselStep(st, 0.2);
  }
  assert.ok(st.mediaVolumeMl >= 900);
});



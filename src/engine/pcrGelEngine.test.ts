import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PCR_TARGET_AMPLICON_BP,
  PCR_TARGET_ANNEALING_C,
  PCR_TARGET_DENATURATION_C,
  PCR_TARGET_EXTENSION_C,
  adjustThermalStageTemp,
  aspiratePcrReagent,
  attachFreshTip,
  buildPcrLabPadChecklist,
  connectElectrodeWire,
  createInitialPcrGelState,
  dispenseGelWell,
  dispenseIntoPcrTube,
  ejectPipetteTip,
  evaluatePcrGelRun,
  getElectrodePolarity,
  isPcrPrepComplete,
  loadGelSourceIntoPipette,
  placeTubesInThermalBlock,
  resolvePcrGelBackAction,
  toggleThermalLid,
} from './pcrGelEngine';

function runWorkflow(opts: {
  reuseTipBetweenTubes?: boolean;
  denaturationC?: number;
  annealingC?: number;
  extensionC?: number;
  reverseElectrodes?: boolean;
}) {
  let st = createInitialPcrGelState();

  // Master Mix -> Sample DNA
  st = attachFreshTip(st);
  st = aspiratePcrReagent(st, 'master_mix');
  st = dispenseIntoPcrTube(st, 'sample');

  if (!opts.reuseTipBetweenTubes) {
    st = ejectPipetteTip(st);
    st = attachFreshTip(st);
  }
  // Master Mix -> Negative Control
  st = aspiratePcrReagent(st, 'master_mix');
  st = dispenseIntoPcrTube(st, 'neg_control');
  st = ejectPipetteTip(st);

  // Primers -> Sample DNA
  st = attachFreshTip(st);
  st = aspiratePcrReagent(st, 'primers');
  st = dispenseIntoPcrTube(st, 'sample');
  st = ejectPipetteTip(st);

  // Primers -> Negative Control
  st = attachFreshTip(st);
  st = aspiratePcrReagent(st, 'primers');
  st = dispenseIntoPcrTube(st, 'neg_control');
  st = ejectPipetteTip(st);

  // Scene 2: Thermal Cycler
  st = placeTubesInThermalBlock(st);
  st = toggleThermalLid(st);
  const targetDen = opts.denaturationC ?? PCR_TARGET_DENATURATION_C;
  const targetAnn = opts.annealingC ?? PCR_TARGET_ANNEALING_C;
  const targetExt = opts.extensionC ?? PCR_TARGET_EXTENSION_C;
  st = adjustThermalStageTemp(st, 'denaturation', targetDen - st.denaturationC);
  st = adjustThermalStageTemp(st, 'annealing', targetAnn - st.annealingC);
  st = adjustThermalStageTemp(st, 'extension', targetExt - st.extensionC);
  st = { ...st, cyclerStatus: 'complete', currentCycle: 30 };

  // Scene 3: Gel Electrophoresis
  st = loadGelSourceIntoPipette(st, 'ladder');
  st = dispenseGelWell(st, 'ladder');
  st = loadGelSourceIntoPipette(st, 'sample');
  st = dispenseGelWell(st, 'sample');
  st = loadGelSourceIntoPipette(st, 'neg_control');
  st = dispenseGelWell(st, 'neg_control');

  if (opts.reverseElectrodes) {
    st = connectElectrodeWire(st, 'red', 'top');
    st = connectElectrodeWire(st, 'black', 'bottom');
  } else {
    st = connectElectrodeWire(st, 'black', 'top');
    st = connectElectrodeWire(st, 'red', 'bottom');
  }

  st = { ...st, voltageOn: true, migrationProgress: 100, uvMode: true };
  return st;
}

test('Perfect aseptic PCR + 95/58/72 °C + Run-to-Red yields crisp 500 bp Sample band, clean Negative Control, and 100% score', () => {
  const st = runWorkflow({});
  assert.equal(isPcrPrepComplete(st), true);
  assert.equal(st.crossContaminated, false);
  assert.equal(getElectrodePolarity(st), 'correct');

  const ev = evaluatePcrGelRun(st);
  assert.equal(ev.passed, true);
  assert.equal(ev.accuracyScore, 100);
  assert.equal(ev.primaryFault, null);
  assert.equal(ev.lanes.ladder.length, 5);
  assert.equal(ev.lanes.sample.length, 1);
  assert.equal(ev.lanes.sample[0].bp, PCR_TARGET_AMPLICON_BP);
  assert.equal(ev.lanes.negControl.length, 0);

  const checklist = buildPcrLabPadChecklist(st);
  assert.equal(checklist.progressPct, 100);
});

test('Reusing the same tip between Sample DNA and Negative Control silently logs Cross-Contamination and shows false-positive 500 bp band', () => {
  const st = runWorkflow({ reuseTipBetweenTubes: true });
  assert.equal(st.crossContaminated, true);

  const ev = evaluatePcrGelRun(st);
  assert.equal(ev.passed, false);
  assert.equal(ev.primaryFault, 'cross_contamination');
  assert.equal(ev.lanes.negControl.length, 1);
  assert.equal(ev.lanes.negControl[0].bp, PCR_TARGET_AMPLICON_BP);
  assert.ok(ev.accuracyScore < 85);
});

test('Annealing temperature < 52 °C causes multiple non-specific extra bands; > 65 °C causes no amplification (empty sample lane)', () => {
  const lowAnn = evaluatePcrGelRun(runWorkflow({ annealingC: 48 }));
  assert.equal(lowAnn.passed, false);
  assert.equal(lowAnn.annealingDiagnosis, 'too_low_nonspecific');
  assert.equal(lowAnn.primaryFault, 'annealing_too_low');
  assert.ok(lowAnn.lanes.sample.length >= 4, 'Low annealing produces multiple non-specific bands');

  const highAnn = evaluatePcrGelRun(runWorkflow({ annealingC: 68 }));
  assert.equal(highAnn.passed, false);
  assert.equal(highAnn.annealingDiagnosis, 'too_high_no_amp');
  assert.equal(highAnn.primaryFault, 'annealing_too_high');
  assert.equal(highAnn.lanes.sample.length, 0, 'High annealing produces no amplification');
});

test('Reversed electrodes (Red at wells, Black at bottom) migrate DNA backward out of the gel (Empty Gel Alert)', () => {
  const st = runWorkflow({ reverseElectrodes: true });
  assert.equal(getElectrodePolarity(st), 'reversed');

  const ev = evaluatePcrGelRun(st);
  assert.equal(ev.passed, false);
  assert.equal(ev.primaryFault, 'reversed_electrodes');
  assert.equal(ev.lanes.ladder.length, 0);
  assert.equal(ev.lanes.sample.length, 0);
  assert.equal(ev.lanes.negControl.length, 0);
});

test('History API back-action resolver steps back cleanly through Result -> LabPad -> Gel -> Cycler -> Prep -> Dashboard', () => {
  assert.deepEqual(
    resolvePcrGelBackAction({ showResult: true, labPadOpen: false, activeScene: 'gel' }),
    { type: 'close_result' }
  );
  assert.deepEqual(
    resolvePcrGelBackAction({ showResult: false, labPadOpen: true, activeScene: 'cycler' }),
    { type: 'close_labpad' }
  );
  assert.deepEqual(
    resolvePcrGelBackAction({ showResult: false, labPadOpen: false, activeScene: 'gel' }),
    { type: 'prev_scene', target: 'cycler' }
  );
  assert.deepEqual(
    resolvePcrGelBackAction({ showResult: false, labPadOpen: false, activeScene: 'cycler' }),
    { type: 'prev_scene', target: 'prep' }
  );
  assert.deepEqual(
    resolvePcrGelBackAction({ showResult: false, labPadOpen: false, activeScene: 'prep' }),
    { type: 'exit_to_dashboard' }
  );
});

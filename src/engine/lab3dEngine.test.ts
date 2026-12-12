import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LAB_3D_CAMERA_PRESETS,
  WORKSTATION_ORDER,
  buildHplcLabPadChecklist,
  getLabBotReaction,
  getStationForItem,
  getSuggestedStation,
  getUnlockedTheoryNotes,
} from './lab3dEngine';
import {
  createInitialFirstPersonHplcState,
  evaluateFirstPersonHplc,
} from './hplcBenchEngine';

test('3D camera presets define distinct overview + 3 workstation camera rigs', () => {
  assert.deepEqual(WORKSTATION_ORDER, ['weighing', 'prep', 'hplc']);
  assert.ok(LAB_3D_CAMERA_PRESETS.overview.position[2] > LAB_3D_CAMERA_PRESETS.weighing.position[2]);
  assert.ok(LAB_3D_CAMERA_PRESETS.weighing.target[0] < LAB_3D_CAMERA_PRESETS.prep.target[0]);
  assert.ok(LAB_3D_CAMERA_PRESETS.prep.target[0] < LAB_3D_CAMERA_PRESETS.hplc.target[0]);

  assert.equal(getStationForItem('raw_bottle'), 'weighing');
  assert.equal(getStationForItem('balance_foil'), 'weighing');
  assert.equal(getStationForItem('ultrasonic_bath'), 'prep');
  assert.equal(getStationForItem('syringe_kit'), 'prep');
  assert.equal(getStationForItem('hplc_instrument'), 'hplc');
});

test('getSuggestedStation advances cleanly from weighing -> prep -> hplc', () => {
  const s0 = createInitialFirstPersonHplcState();
  assert.equal(getSuggestedStation(s0), 'weighing');

  const s1 = { ...s0, foilPowderMg: 50, balanceTared: true };
  assert.equal(getSuggestedStation(s1), 'prep');

  const s2 = { ...s1, foilTransferredToFlask: true, vialVolumePct: 100 };
  assert.equal(getSuggestedStation(s2), 'hplc');
});

test('buildHplcLabPadChecklist auto-updates progress % and unlocked theory notes', () => {
  const init = createInitialFirstPersonHplcState();
  const c0 = buildHplcLabPadChecklist(init, false);
  assert.equal(c0.completedCount, 0);
  assert.equal(c0.progressPct, 0);
  assert.deepEqual(getUnlockedTheoryNotes(init), ['dosage_math']);

  const mid = {
    ...init,
    bottleCapOpen: true,
    balanceTared: true,
    foilPowderMg: 50,
    foilTransferredToFlask: true,
    flaskPowderMg: 50,
    flaskSolventMl: 100,
    sonicated: true,
  };
  const cMid = buildHplcLabPadChecklist(mid, false);
  assert.equal(cMid.completedCount, 4);
  assert.equal(cMid.progressPct, 57);
  assert.deepEqual(getUnlockedTheoryNotes(mid), ['dosage_math', 'solvent_why']);

  const full = {
    ...mid,
    filterFoldStage: 2 as const,
    conePlacedInFunnel: true,
    beakerFiltratePct: 100,
    syringeVolumePct: 100,
    syringeFilterAttached: true,
    vialVolumePct: 100,
    vialFilteredWith045: true,
    vialLoadedInHplc: true,
  };
  const cFull = buildHplcLabPadChecklist(full, true);
  assert.equal(cFull.completedCount, 7);
  assert.equal(cFull.progressPct, 100);
  assert.deepEqual(getUnlockedTheoryNotes(full), [
    'dosage_math',
    'solvent_why',
    'filter045_why',
  ]);
});

test('LabBot emits real-time Dr. One reactions for over-weighing, ready for HPLC, pass, and overpressure', () => {
  const init = createInitialFirstPersonHplcState();
  assert.equal(
    getLabBotReaction(init, 'idle', null, 'overview').messageKey,
    'botWelcomeOverview'
  );

  const over = { ...init, bottleCapOpen: true, balanceTared: true, foilPowderMg: 55.2 };
  const rOver = getLabBotReaction(over, 'idle', null, 'weighing');
  assert.equal(rOver.messageKey, 'botOverWeighed');
  assert.equal(rOver.mood, 'warning');

  const ready = {
    ...init,
    bottleCapOpen: true,
    balanceTared: true,
    foilTransferredToFlask: true,
    flaskPowderMg: 50,
    flaskSolventMl: 100,
    sonicated: true,
    vialVolumePct: 100,
    vialFilteredWith045: true,
  };
  const rReady = getLabBotReaction(ready, 'idle', null, 'prep');
  assert.equal(rReady.messageKey, 'botReadyForHplc');
  assert.equal(rReady.mood, 'success');

  const passEval = evaluateFirstPersonHplc({ ...ready, vialLoadedInHplc: true });
  const rPass = getLabBotReaction(
    { ...ready, vialLoadedInHplc: true },
    'complete',
    passEval,
    'hplc'
  );
  assert.equal(rPass.messageKey, 'botHplcPass');
  assert.equal(rPass.mood, 'success');

  const rAlarm = getLabBotReaction(
    { ...ready, vialFilteredWith045: false, vialLoadedInHplc: true },
    'alarm_overpressure',
    null,
    'hplc'
  );
  assert.equal(rAlarm.messageKey, 'botHplcOverpressure');
  assert.equal(rAlarm.mood, 'danger');
});

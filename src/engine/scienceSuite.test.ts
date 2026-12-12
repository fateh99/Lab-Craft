import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SDF_GLUCOSE,
  SDF_LACTOSE,
  SDF_MANNITOL,
  getMissionScienceSpec,
  parseSdfStructure,
} from '../data/scienceTheoryData';
import { getMissionById } from '../data/missions';
import { useLabStore } from '../store/useLabStore';
import { soundEngine } from '../utils/soundEngine';

test('parseSdfStructure parses valid atoms and bonds for offline 3D molecules', () => {
  const glucose = parseSdfStructure(SDF_GLUCOSE);
  const mannitol = parseSdfStructure(SDF_MANNITOL);
  const lactose = parseSdfStructure(SDF_LACTOSE);

  assert.equal(glucose.atoms.length, 12);
  assert.equal(glucose.bonds.length, 12);
  assert.equal(mannitol.atoms.length, 12);
  assert.equal(mannitol.bonds.length, 11);
  assert.equal(lactose.atoms.length, 15);
  assert.equal(lactose.bonds.length, 16);

  // Graceful handling of invalid SDF input
  const empty = parseSdfStructure('invalid');
  assert.equal(empty.atoms.length, 0);
  assert.equal(empty.bonds.length, 0);
});

test('getMissionScienceSpec provides tailored 3D SDF and KaTeX formulas per medium', () => {
  const msa = getMissionById('micro-streak-msa');
  const mac = getMissionById('micro-streak-mac');
  const tsa = getMissionById('micro-streak-tsa');
  const sda = getMissionById('micro-streak-sda-fungus');
  assert.ok(msa && mac && tsa && sda);

  const msaSpec = getMissionScienceSpec(msa);
  const macSpec = getMissionScienceSpec(mac);
  const tsaSpec = getMissionScienceSpec(tsa);
  const sdaSpec = getMissionScienceSpec(sda);

  assert.match(msaSpec.chemicalFormula, /C₆H₁₄O₆/);
  assert.match(macSpec.chemicalFormula, /C₁₂H₂₂O₁₁/);
  assert.match(tsaSpec.equationLatex, /N\(t\)/);
  assert.match(sdaSpec.equationLatex, /5\.6/);
  assert.ok(parseSdfStructure(msaSpec.sdf).atoms.length > 0);
  assert.ok(parseSdfStructure(macSpec.sdf).atoms.length > 0);
});

test('useLabStore supports actionHistory, undoLastAction, 100% confetti trigger, and soundEngine mute sync', () => {
  const store = useLabStore.getState();
  store.initSession('micro-streak-tsa');

  store.recordBenchAction('place-dish', 'Place TSA dish');
  store.recordBenchAction('ignite-burner', 'Ignite burner');
  assert.deepEqual(useLabStore.getState().completedStepIds, [
    'place-dish',
    'ignite-burner',
  ]);
  assert.equal(useLabStore.getState().actionHistory.length, 2);

  const undone = useLabStore.getState().undoLastAction();
  assert.equal(undone, 'ignite-burner');
  assert.deepEqual(useLabStore.getState().completedStepIds, ['place-dish']);

  // Reaching 100% marks confettiTriggered automatically
  useLabStore.getState().syncFromWorkbench({
    completedStepIds: ['place-dish', 'ignite-burner', 'incubate-plate'],
    progressPct: 100,
    liveScore: 100,
  });
  assert.equal(useLabStore.getState().confettiTriggered, true);

  // Muting store syncs procedural soundEngine
  useLabStore.getState().setMuted(true);
  assert.equal(soundEngine.isMuted(), true);
  useLabStore.getState().setMuted(false);
  assert.equal(soundEngine.isMuted(), false);
});

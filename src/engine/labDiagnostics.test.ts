import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, isInDevelopmentMission } from '../data/missions';
import {
  LAB_PAD_REGISTRY,
  getLabPadContent,
  isKnownLabId,
} from '../data/labPadRegistry';
import {
  appendUniqueMistake,
  applyBod5RealisticConsequences,
  mergePostLabAutopsy,
  shouldShowGuidedAlert,
} from './labDiagnosticsEngine';
import { createMistakeEntryFromCode } from './labMistakeCatalog';
import { ALL_LAB_IDS } from '../types/labDiagnostics';

test('LAB_PAD_REGISTRY covers 100% of active MISSIONS with complete bilingual Overview, Missions & Theory', () => {
  const activeMissionIds = MISSIONS.filter(
    (m) => !isInDevelopmentMission(m.id)
  ).map((m) => m.id);

  assert.equal(ALL_LAB_IDS.length, 39);
  for (const id of activeMissionIds) {
    assert.equal(isKnownLabId(id), true, `Missing active lab in ALL_LAB_IDS: ${id}`);
  }

  for (const labId of ALL_LAB_IDS) {
    const content = LAB_PAD_REGISTRY[labId];
    assert.ok(content, `Missing LabPad registry content for ${labId}`);
    assert.equal(content.labId, labId);
    assert.ok(content.title.ar.trim().length > 3, `Missing AR title for ${labId}`);
    assert.ok(content.title.en.trim().length > 3, `Missing EN title for ${labId}`);
    assert.ok(content.standardCode.trim().length > 2, `Missing standardCode for ${labId}`);
    assert.ok(content.overview.objective.ar.trim().length > 10);
    assert.ok(content.overview.objective.en.trim().length > 10);
    assert.ok(content.overview.importance.ar.trim().length > 10);
    assert.ok(content.overview.importance.en.trim().length > 10);
    assert.ok(content.overview.specimenContext.ar.trim().length > 5);
    assert.ok(content.overview.specimenContext.en.trim().length > 5);
    assert.ok(content.overview.keyEquipment.length >= 1);
    assert.ok(
      content.missions.length >= 3,
      `Expected >= 3 ordered mission steps for ${labId}, got ${content.missions.length}`
    );
    for (const step of content.missions) {
      assert.ok(step.id.trim().length > 0);
      assert.ok(step.guidedTitle.ar.trim().length > 5);
      assert.ok(step.guidedTitle.en.trim().length > 5);
      assert.ok(step.realisticTitle.ar.trim().length > 5);
      assert.ok(step.realisticTitle.en.trim().length > 5);
    }
    assert.ok(content.theory.principle.ar.trim().length > 10);
    assert.ok(content.theory.principle.en.trim().length > 10);
    assert.ok(content.theory.equations.length >= 1);
    assert.ok(content.theory.acceptanceCriteria.length >= 1);
    assert.ok(content.theory.pitfalls.length >= 1);
  }

  assert.equal(getLabPadContent('bod5-water-demand').labId, 'bod5-water-demand');
});

test('appendUniqueMistake deduplicates identical mistake codes while preserving chronological order', () => {
  const m1 = createMistakeEntryFromCode('skipped-ph-check');
  const m2 = createMistakeEntryFromCode('air-bubble-trapped');
  const first = appendUniqueMistake([], m1);
  const dup = appendUniqueMistake(first, m1);
  const both = appendUniqueMistake(dup, m2);
  assert.equal(both.length, 2);
  assert.equal(both[0].code, 'skipped-ph-check');
  assert.equal(both[1].code, 'air-bubble-trapped');
});

test('shouldShowGuidedAlert suppresses instant warning banners in Realistic Mode', () => {
  assert.equal(shouldShowGuidedAlert('guided'), true);
  assert.equal(shouldShowGuidedAlert('realistic'), false);
});

test('mergePostLabAutopsy returns empty array on flawless passed run and combines errors + failed rows when flawed', () => {
  const clean = mergePostLabAutopsy({
    loggedMistakes: [],
    rows: [
      { id: 'r1', parameter: 'BOD5', target: '180 mg/L', yours: '180 mg/L', inSpec: true },
    ],
    diagnoses: [{ id: 'ok', severity: 'success', body: 'All good' }],
    passed: true,
    standardCode: 'APHA 5210B',
  });
  assert.deepEqual(clean, []);

  const flawed = mergePostLabAutopsy({
    loggedMistakes: [createMistakeEntryFromCode('air-bubble-trapped')],
    rows: [
      { id: 'bod', parameter: 'BOD5', target: '180 mg/L', yours: '125 mg/L', inSpec: false },
    ],
    diagnoses: [],
    passed: false,
    standardCode: 'APHA 5210B',
  });
  assert.equal(flawed.length, 2);
  assert.equal(flawed[0].code, 'air-bubble-trapped');
  assert.equal(flawed[1].code, 'spec-mismatch-bod');
  assert.ok(flawed[0].whatWentWrong.en.length > 10);
  assert.ok(flawed[0].whyThisHappened.en.length > 10);
  assert.ok(flawed[0].whatIsCorrect.en.length > 10);
});

test('applyBod5RealisticConsequences realistically degrades Blank/Sample DO5 readings from logged mistakes', () => {
  const baseScenario = {
    blankDo1: 8.4,
    blankDo5: 8.3,
    sampleDo1: 8.1,
    sampleDo5: 3.6,
    dilutionFraction: 0.05,
  };

  const clean = applyBod5RealisticConsequences(baseScenario, []);
  assert.equal(clean.blankDo5, 8.3);
  assert.equal(clean.sampleDo5, 3.6);

  const contaminatedBlank = applyBod5RealisticConsequences(baseScenario, ['sample-in-blank']);
  assert.ok(contaminatedBlank.blankDo1 - contaminatedBlank.blankDo5 > 0.2);

  const bubbleAndNoPh = applyBod5RealisticConsequences(baseScenario, [
    'skipped-ph-neutralization',
    'air-bubble-trapped',
  ]);
  assert.ok(bubbleAndNoPh.sampleDo5 > baseScenario.sampleDo5);
});

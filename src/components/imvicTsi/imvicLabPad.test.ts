import test from 'node:test';
import assert from 'node:assert/strict';
import { MICRO_AND_CLINICAL_LAB_PAD } from '../../data/labPad/microAndClinicalLabs';
import { MISSIONS } from '../../data/missions';
import { getMissionScienceSpec } from '../../data/scienceTheoryData';
import { TEST_START_GUIDES } from '../../data/testGuides';
import { VOICE_SCRIPTS } from '../../data/voiceScripts';
import { IMVIC_ORGANISM_LIST } from '../../engine/imvicTsiEngine';

test('IMViC + TSI LabPad acceptanceCriteria match all 3 engine ATCC profiles exactly', () => {
  const pad = MICRO_AND_CLINICAL_LAB_PAD['imvic-tsi-id'];
  assert.ok(pad, 'Expected imvic-tsi-id LabPad content');
  assert.equal(pad.theory.acceptanceCriteria.length, IMVIC_ORGANISM_LIST.length);

  for (const org of IMVIC_ORGANISM_LIST) {
    const row = pad.theory.acceptanceCriteria.find(
      (c) =>
        c.parameter.en.includes(org.atccStrain) &&
        c.parameter.ar.includes(org.atccStrain)
    );
    assert.ok(row, `Missing LabPad acceptance criterion for ${org.nameEn} (${org.atccStrain})`);

    const expectedImvic = `I:${org.imvic.I === '-' ? '−' : '+'} M:${org.imvic.M === '-' ? '−' : '+'} Vi:${org.imvic.Vi === '-' ? '−' : '+'} C:${org.imvic.C === '-' ? '−' : '+'}`;
    const expectedTsi = `TSI ${org.tsi.slantButt} · Gas ${org.tsi.gas === '-' ? '−' : '+'} · H₂S ${org.tsi.h2s === '-' ? '−' : '+'}`;

    assert.ok(
      row.limit.includes(expectedImvic),
      `Expected ${row.limit} to include ${expectedImvic} for ${org.id}`
    );
    assert.ok(
      row.limit.includes(expectedTsi),
      `Expected ${row.limit} to include ${expectedTsi} for ${org.id}`
    );
  }
});

test('IMViC + TSI LabPad, theory, guide, missions, and voice scripts cover all key biochemical rules without specimen spoilers', () => {
  const pad = MICRO_AND_CLINICAL_LAB_PAD['imvic-tsi-id'];
  const combinedEn = [
    pad.overview.objective.en,
    pad.theory.principle.en,
    pad.theory.mechanism.en,
    ...pad.theory.equations.map((e) => `${e.formula} ${e.description.en}`),
    ...pad.theory.pitfalls.map((p) => p.en),
  ].join(' ');
  const combinedAr = [
    pad.overview.objective.ar,
    pad.theory.principle.ar,
    pad.theory.mechanism.ar,
    ...pad.theory.equations.map((e) => `${e.formula} ${e.description.ar}`),
    ...pad.theory.pitfalls.map((p) => p.ar),
  ].join(' ');

  for (const token of ['DMABA', 'pH < 4.4', '0.1%', '1%', 'K/K', 'K/A', 'A/A', 'FeS', '18–24 h', 'CO₂/H₂']) {
    assert.ok(combinedEn.includes(token), `EN LabPad missing token: ${token}`);
    assert.ok(combinedAr.includes(token), `AR LabPad missing token: ${token}`);
  }

  // Never leak any active unknown sampleCode inside general LabPad theory content
  for (const org of IMVIC_ORGANISM_LIST) {
    assert.equal(
      combinedEn.includes(org.sampleCode),
      false,
      `Theory EN must not leak sampleCode ${org.sampleCode}`
    );
    assert.equal(
      combinedAr.includes(org.sampleCode),
      false,
      `Theory AR must not leak sampleCode ${org.sampleCode}`
    );
  }

  // Ensure scienceTheoryData, testGuides, missions, and voiceScripts stay synced
  const mission = MISSIONS.find((m) => m.id === 'imvic-tsi-id');
  assert.ok(mission);
  assert.ok(mission.scientificBrief.en.includes('LabPad'));
  assert.ok(mission.scientificBrief.ar.includes('LabPad'));

  const theory = getMissionScienceSpec(mission);
  assert.ok(theory.moleculeRole.en.includes('DMABA'));
  assert.ok(theory.moleculeRole.en.includes('18–24 h'));
  assert.ok(theory.moleculeRole.ar.includes('FeS'));

  const guide = TEST_START_GUIDES['imvic-tsi-id'];
  assert.ok(guide.labTip.en.includes('18–24 h'));
  assert.ok(guide.labTip.ar.includes('FeS'));

  assert.ok(VOICE_SCRIPTS['step_imvic_reagents_ready'].text.en.includes('black FeS butt'));
  assert.ok(VOICE_SCRIPTS['step_imvic_reagents_ready'].text.ar.includes('القَعْرَ الأَسْوَدَ'));
});

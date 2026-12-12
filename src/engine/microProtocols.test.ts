import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, getMissionById, MEDIA_CATALOG } from '../data/missions';
import {
  MICRO_PROTOCOL_PRESETS,
  MICRO_WORKFLOW_GROUPS,
  UNIFIED_MICRO_MISSION_ID,
  buildMicroProtocolMission,
  getWorkflowGroupForMedium,
} from '../data/microProtocols';
import { getBiochemicalGrowthProfile } from './streakEngine';
import {
  getMissionScienceSpec,
  parseSdfStructure,
} from '../data/scienceTheoryData';
import { CultureMediumId } from '../types/lab';

test('unified microbiology isolation, Gram Stain 3D microscope, LAL Gel-Clot, and Rapid Biochemical ID cards are all free under Lab Tests', () => {
  const microTests = MISSIONS.filter(
    (m) => m.category === 'tests' && m.discipline === 'microbiology'
  );
  assert.ok(microTests.length >= 4);

  const unified = microTests.find((m) => m.id === UNIFIED_MICRO_MISSION_ID);
  assert.ok(unified);
  assert.equal(unified.title.ar, 'العزل الميكروبي والتشخيص التفريقي');
  assert.equal(
    unified.title.en,
    'Microbial Isolation & Differential Identification'
  );
  assert.ok(unified.subtitle.ar.includes('TSA, MSA, MacConkey, XLD, SDA'));
  assert.ok(unified.subtitle.en.includes('TSA, MSA, MacConkey, XLD, SDA'));
  assert.equal(unified.isFree, true);
  assert.equal(unified.comingSoonPreview ?? false, false);

  const gramStain = microTests.find((m) => m.id === 'micro-gram-stain');
  assert.ok(gramStain);
  assert.equal(gramStain.isFree, true);
  assert.equal(gramStain.comingSoonPreview ?? false, false);

  const lalGelClot = microTests.find((m) => m.id === 'lal-gel-clot');
  assert.ok(lalGelClot);
  assert.equal(lalGelClot.isFree, true);
  assert.equal(lalGelClot.comingSoonPreview ?? false, false);

  const rapidBiochem = microTests.find((m) => m.id === 'rapid-biochem-id');
  assert.ok(rapidBiochem);
  assert.equal(rapidBiochem.isFree, true);
  assert.equal(rapidBiochem.comingSoonPreview ?? false, false);
});

test('getMissionById resolves legacy microbiology deep links to corresponding protocol presets', () => {
  const legacyCases: Array<{ id: string; expectedMedium: CultureMediumId }> = [
    { id: 'micro-streak-tsa', expectedMedium: 'tsa' },
    { id: 'micro-streak-msa', expectedMedium: 'msa' },
    { id: 'micro-streak-mac', expectedMedium: 'macconkey' },
    { id: 'micro-streak-sda-fungus', expectedMedium: 'sda' },
  ];

  for (const tc of legacyCases) {
    const resolved = getMissionById(tc.id);
    assert.ok(resolved, `Expected legacy mission ${tc.id} to resolve`);
    assert.equal(resolved.expectedMedium, tc.expectedMedium);
    assert.ok(resolved.quizQuestions && resolved.quizQuestions.length === 3);
  }
});

test('workflow switcher groups and protocol builder cover all 6 compendial media dynamically', () => {
  const baseMission = getMissionById(UNIFIED_MICRO_MISSION_ID)!;
  const generalGroup = MICRO_WORKFLOW_GROUPS.find((g) => g.id === 'general');
  const diffGroup = MICRO_WORKFLOW_GROUPS.find((g) => g.id === 'differential');
  assert.ok(generalGroup && diffGroup);
  assert.deepEqual([...generalGroup.media], ['tsa', 'sda']);
  assert.deepEqual([...diffGroup.media], ['msa', 'macconkey', 'xld', 'cetrimide']);

  const allMedia: CultureMediumId[] = [
    'tsa',
    'sda',
    'msa',
    'macconkey',
    'xld',
    'cetrimide',
  ];

  for (const medium of allMedia) {
    assert.ok(
      MEDIA_CATALOG.some((entry) => entry.id === medium),
      `Missing MEDIA_CATALOG entry for ${medium}`
    );
    assert.ok(
      MICRO_PROTOCOL_PRESETS[medium],
      `Missing protocol preset for ${medium}`
    );

    const groupId = getWorkflowGroupForMedium(medium);
    const matchedGroup = MICRO_WORKFLOW_GROUPS.find((g) => g.id === groupId);
    assert.ok(matchedGroup && matchedGroup.media.includes(medium));

    const effective = buildMicroProtocolMission(baseMission, medium);
    assert.equal(effective.expectedMedium, medium);
    assert.ok(effective.quizQuestions && effective.quizQuestions.length === 3);
    assert.ok(effective.subculturingGuide && effective.subculturingGuide.steps.length >= 2);

    const spec = getMissionScienceSpec(effective);
    assert.ok(spec.sdf.length > 40);
    const parsed = parseSdfStructure(spec.sdf);
    assert.ok(
      parsed.atoms.length >= 6 && parsed.bonds.length >= 5,
      `Expected valid V2000 SDF for ${medium}`
    );
  }
});

test('XLD and Cetrimide biochemical models produce accurate differential growth and inhibition', () => {
  // XLD Agar
  const salXld = getBiochemicalGrowthProfile('salmonella-enterica', 'xld');
  assert.equal(salXld.canGrow, true);
  assert.equal(salXld.isDifferentialSuccess, true);
  assert.equal(salXld.species[0]?.coreColor, '#0F172A');

  const ecoliXld = getBiochemicalGrowthProfile('ecoli-pure', 'xld');
  assert.equal(ecoliXld.canGrow, true);
  assert.ok(ecoliXld.species[0]?.haloColor);

  const saureusXld = getBiochemicalGrowthProfile('staph-aureus-mixed', 'xld');
  assert.equal(saureusXld.canGrow, false);
  assert.equal(saureusXld.inhibitedReason, 'bile-salts');

  // Cetrimide Agar
  const pseudoCet = getBiochemicalGrowthProfile(
    'pseudomonas-aeruginosa',
    'cetrimide'
  );
  assert.equal(pseudoCet.canGrow, true);
  assert.equal(pseudoCet.isDifferentialSuccess, true);
  assert.ok(pseudoCet.species[0]?.haloColor);

  const ecoliCet = getBiochemicalGrowthProfile('ecoli-pure', 'cetrimide');
  assert.equal(ecoliCet.canGrow, false);
  assert.equal(ecoliCet.inhibitedReason, 'cetrimide');

  const saureusCet = getBiochemicalGrowthProfile(
    'staph-aureus-mixed',
    'cetrimide'
  );
  assert.equal(saureusCet.canGrow, false);
  assert.equal(saureusCet.inhibitedReason, 'cetrimide');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALCULATOR_LAB_IDS,
  FULL_EXAM_PHYSICS_LAB_IDS,
  LAB_REGISTRY,
  MEDIA_GUIDE_LAB_IDS,
  getLabById,
  getLabsByDomain,
  shouldShowMediaGuide,
  type LabDomain,
} from './labRegistry';
import { MISSIONS } from './missions';
import {
  ALL_LAB_IDS,
  CALCULATOR_LAB_IDS as SHIM_CALCULATOR_LAB_IDS,
  FULL_CONSEQUENCE_PHYSICS_LAB_IDS as SHIM_FULL_PHYSICS_LAB_IDS,
  isFullConsequencePhysicsLab,
  shouldShowCalculator,
} from '../types/labDiagnostics';
import { filterSimulations } from '../engine/labPadEngine';

const VALID_DOMAINS: readonly LabDomain[] = [
  'pharmaceutical-qc',
  'microbiology',
  'analytical-chemistry',
  'clinical-diagnostics',
  'molecular-biotech',
  'industrial-qc',
];

test('LAB_REGISTRY covers 100% of MISSIONS and ALL_LAB_IDS with unique IDs and valid schema', () => {
  const ids = new Set<string>();
  const slugs = new Set<string>();

  for (const entry of LAB_REGISTRY) {
    assert.ok(entry.id.trim().length > 0, 'id must be non-empty');
    assert.ok(!ids.has(entry.id), `duplicate registry id: ${entry.id}`);
    ids.add(entry.id);

    assert.ok(entry.slug.trim().length > 0, 'slug must be non-empty');
    assert.ok(!slugs.has(entry.slug), `duplicate registry slug: ${entry.slug}`);
    slugs.add(entry.slug);

    assert.ok(entry.title.ar.trim().length > 2, `missing ar title for ${entry.id}`);
    assert.ok(entry.title.en.trim().length > 2, `missing en title for ${entry.id}`);
    assert.ok(VALID_DOMAINS.includes(entry.domain), `invalid domain for ${entry.id}: ${entry.domain}`);
    assert.ok(entry.standards.length >= 1, `missing standards for ${entry.id}`);
    assert.ok(
      entry.readinessTier === 'release-ready' || entry.readinessTier === 'needs-upgrade',
      `invalid readinessTier for ${entry.id}`
    );
  }

  for (const mission of MISSIONS) {
    const entry = getLabById(mission.id);
    assert.ok(entry, `mission missing from LAB_REGISTRY: ${mission.id}`);
  }
  for (const labId of ALL_LAB_IDS) {
    const entry = getLabById(labId);
    assert.ok(entry, `ALL_LAB_IDS entry missing from LAB_REGISTRY: ${labId}`);
  }

  assert.equal(getLabById('medical-elisa-hormone')?.id, 'sandwich-elisa');
  assert.equal(getLabById('nonexistent-id'), undefined);
  assert.equal(getLabById(null), undefined);
  assert.equal(getLabById(undefined), undefined);
});

test('getLabsByDomain partitions the entire registry cleanly', () => {
  let total = 0;
  for (const domain of VALID_DOMAINS) {
    const items = getLabsByDomain(domain);
    assert.ok(items.length >= 1, `expected labs in domain ${domain}`);
    assert.ok(items.every((e) => e.domain === domain));
    total += items.length;
  }
  assert.equal(total, LAB_REGISTRY.length);
});

test('derived capability sets match flags and backwards-compatible shims', () => {
  // Wave-1 chemistry labs have full exam physics and release-ready tier
  const wave1 = [
    'standard-solution-dilution',
    'calorimetry-thermochemistry',
    'iodine-clock-kinetics',
    'equilibrium-ksp-qualitative',
    'redox-titration',
  ];
  assert.equal(FULL_EXAM_PHYSICS_LAB_IDS.size, 5);
  assert.equal(SHIM_FULL_PHYSICS_LAB_IDS.size, 5);
  for (const id of wave1) {
    assert.equal(getLabById(id)?.hasFullExamPhysics, true);
    assert.equal(getLabById(id)?.readinessTier, 'release-ready');
    assert.equal(isFullConsequencePhysicsLab(id), true);
  }

  // Non-microbiology labs must never show Media Guide
  const noMediaGuide = [
    ...wave1,
    'acid-base-titration',
    'chem-hplc-paracetamol-assay',
    'pharma-hplc-assay',
    'chem-mobile-phase-prep',
    'usp-dissolution-paddle',
    'uv-vis-calibration-curve',
    'physics-uv-vis-optics',
    'troubleshoot-hplc-gc',
    'bod5-water-demand',
    'sandwich-elisa',
    'pcr-gel-electrophoresis',
    'instrument-pcr-cycler',
    'bio-mitosis-microscopy',
    'anatomy-cardiac-ecg',
    'lal-gel-clot',
  ];
  for (const id of noMediaGuide) {
    assert.equal(MEDIA_GUIDE_LAB_IDS.has(id), false, `${id} should not expose Media Guide`);
    assert.equal(shouldShowMediaGuide(id), false);
  }

  // Microbiology / culture-media labs DO show Media Guide
  for (const id of [
    'micro-isolation-identification',
    'growth-promotion-test',
    'imvic-tsi-id',
    'salmonella-detection',
    'legionella-iso11731',
    'urine-culture-cled',
    'kirby-bauer-ast',
  ]) {
    assert.equal(MEDIA_GUIDE_LAB_IDS.has(id), true, `${id} should expose Media Guide`);
    assert.equal(shouldShowMediaGuide(id), true);
  }

  // Calculator shim parity with LAB_REGISTRY
  for (const id of ALL_LAB_IDS) {
    assert.equal(shouldShowCalculator(id), CALCULATOR_LAB_IDS.has(id));
    assert.equal(SHIM_CALCULATOR_LAB_IDS.has(id), CALCULATOR_LAB_IDS.has(id));
  }
});

test('filterSimulations supports LAB_REGISTRY domain filtering and standard-code search', () => {
  const analytical = filterSimulations(MISSIONS, {
    domain: 'analytical-chemistry',
    level: 'all',
    query: '',
    lang: 'en',
  });
  assert.ok(analytical.length >= 10);
  assert.ok(analytical.every((m) => getLabById(m.id)?.domain === 'analytical-chemistry'));

  const usp711 = filterSimulations(MISSIONS, {
    level: 'all',
    query: 'USP <711>',
    lang: 'en',
  });
  assert.ok(usp711.some((m) => m.id === 'usp-dissolution-paddle'));

  const iso11731 = filterSimulations(MISSIONS, {
    level: 'all',
    query: 'ISO 11731',
    lang: 'en',
  });
  assert.ok(iso11731.some((m) => m.id === 'legionella-iso11731'));
});

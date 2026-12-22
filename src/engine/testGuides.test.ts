import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_TEST_START_GUIDE_IDS,
  TEST_START_GUIDES,
  getTestStartGuide,
  isTestGuideDismissed,
  readDismissedTestGuides,
  resolveTestStartGuideId,
  setTestGuideDismissed,
} from '../data/testGuides';
import { PLAYABLE_INSTRUMENT_IDS } from '../data/instrumentsCatalog';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('TEST_START_GUIDES covers all playable simulations with complete bilingual AR/EN content', () => {
  assert.ok(ALL_TEST_START_GUIDE_IDS.length >= 14);

  for (const id of ALL_TEST_START_GUIDE_IDS) {
    const guide = getTestStartGuide(id);
    assert.ok(guide, `Missing guide for ${id}`);
    assert.ok(guide.title.ar.trim().length > 4);
    assert.ok(guide.title.en.trim().length > 4);
    assert.ok(guide.objective.ar.trim().length > 10);
    assert.ok(guide.objective.en.trim().length > 10);
    assert.ok(guide.steps.length >= 3 && guide.steps.length <= 4);
    for (const step of guide.steps) {
      assert.ok(step.ar.trim().length > 8);
      assert.ok(step.en.trim().length > 8);
    }
    assert.ok(guide.controls.length >= 2);
    assert.ok(guide.labTip.ar.trim().length > 10);
    assert.ok(guide.labTip.en.trim().length > 10);
  }
});

test('Every PLAYABLE_INSTRUMENT_ID and active mission alias resolves to a valid Pre-Lab Quick Start Guide', () => {
  for (const instId of PLAYABLE_INSTRUMENT_IDS) {
    const resolved = resolveTestStartGuideId(null, instId);
    assert.ok(
      resolved && TEST_START_GUIDES[resolved],
      `Expected playable instrument ${instId} to resolve to a guide`
    );
  }

  assert.equal(resolveTestStartGuideId('pharma-hplc-assay'), 'chem-hplc-paracetamol-assay');
  assert.equal(resolveTestStartGuideId('physics-uv-vis-optics'), 'uv-vis-calibration-curve');
  assert.equal(resolveTestStartGuideId('bio-mitosis-microscopy'), 'bio-mitosis-microscopy');
  assert.equal(resolveTestStartGuideId('rapid-biochem-id'), 'rapid-biochem-id');
  assert.equal(resolveTestStartGuideId('imvic-tsi-id'), 'imvic-tsi-id');
  assert.equal(resolveTestStartGuideId('ziehl-neelsen-afb'), 'ziehl-neelsen-afb');
  assert.equal(resolveTestStartGuideId('kirby-bauer-ast'), 'kirby-bauer-ast');
  assert.equal(resolveTestStartGuideId('urine-culture-cled'), 'urine-culture-cled');
  assert.equal(resolveTestStartGuideId('mic-broth-microdilution'), 'mic-broth-microdilution');
  assert.equal(resolveTestStartGuideId('lal-gel-clot'), 'lal-gel-clot');
  assert.equal(resolveTestStartGuideId('sterility-membrane-filtration'), 'sterility-membrane-filtration');
  assert.equal(resolveTestStartGuideId('water-membrane-filtration'), 'water-membrane-filtration');
  assert.equal(resolveTestStartGuideId('usp81-well-diffusion'), 'usp81-well-diffusion');
  assert.equal(resolveTestStartGuideId('growth-promotion-test'), 'growth-promotion-test');
  assert.equal(resolveTestStartGuideId('antimicrobial-effectiveness-test'), 'antimicrobial-effectiveness-test');
  assert.equal(resolveTestStartGuideId('cleanroom-em-usp1116'), 'cleanroom-em-usp1116');
  assert.equal(resolveTestStartGuideId('disinfectant-efficacy-en1276'), 'disinfectant-efficacy-en1276');
  assert.equal(resolveTestStartGuideId('food-plate-count'), 'food-plate-count');
  assert.equal(resolveTestStartGuideId('mpn-coliform-detection'), 'mpn-coliform-detection');
  assert.equal(resolveTestStartGuideId('surface-hygiene-swabbing'), 'surface-hygiene-swabbing');
  assert.equal(resolveTestStartGuideId('salmonella-detection'), 'salmonella-detection');
  assert.equal(resolveTestStartGuideId('cosmetics-iso11930-challenge'), 'cosmetics-iso11930-challenge');
  assert.equal(resolveTestStartGuideId('cosmetics-iso21149-enumeration'), 'cosmetics-iso21149-enumeration');
  assert.equal(resolveTestStartGuideId('bod5-water-demand'), 'bod5-water-demand');
  assert.equal(resolveTestStartGuideId('legionella-iso11731'), 'legionella-iso11731');
  assert.equal(resolveTestStartGuideId('sandwich-elisa'), 'clinical-elisa-diagnostics');
  assert.equal(resolveTestStartGuideId('medical-elisa-hormone'), 'clinical-elisa-diagnostics');
  assert.equal(resolveTestStartGuideId('pcr-gel-electrophoresis'), 'clinical-pcr-electrophoresis');
  assert.equal(resolveTestStartGuideId('instrument-pcr-cycler'), 'clinical-pcr-electrophoresis');
  assert.equal(resolveTestStartGuideId('clinical-elisa-diagnostics'), 'clinical-elisa-diagnostics');
  assert.equal(resolveTestStartGuideId('clinical-pcr-electrophoresis'), 'clinical-pcr-electrophoresis');
  assert.equal(resolveTestStartGuideId('anatomy-cardiac-ecg'), 'anatomy-cardiac-ecg');
  assert.equal(resolveTestStartGuideId('unknown-mission'), null);
});

test('Safe localStorage dismissal helpers persist per-test preferences and never throw on unavailable storage', () => {
  const mem = createMemoryStorage();
  assert.deepEqual(readDismissedTestGuides(mem), []);
  assert.equal(isTestGuideDismissed('uv-vis-calibration-curve', mem), false);

  setTestGuideDismissed('uv-vis-calibration-curve', true, mem);
  assert.equal(isTestGuideDismissed('uv-vis-calibration-curve', mem), true);
  assert.equal(isTestGuideDismissed('bio-mitosis-microscopy', mem), false);

  setTestGuideDismissed('uv-vis-calibration-curve', false, mem);
  assert.equal(isTestGuideDismissed('uv-vis-calibration-curve', mem), false);

  // Unavailable or throwing storage must not throw
  const brokenStorage = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  } as unknown as Storage;

  assert.equal(isTestGuideDismissed('acid-base-titration', null), false);
  assert.equal(isTestGuideDismissed('acid-base-titration', brokenStorage), false);
  assert.doesNotThrow(() =>
    setTestGuideDismissed('acid-base-titration', true, brokenStorage)
  );
});

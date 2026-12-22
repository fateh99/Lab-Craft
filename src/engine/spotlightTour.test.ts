import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSpotlightLayout,
  resolveMountedTourSteps,
} from './spotlightLayout';
import {
  ALL_SPOTLIGHT_TOUR_IDS,
  SPOTLIGHT_TOURS,
  getSpotlightTour,
  isSpotlightTourDismissed,
  readDismissedSpotlightTours,
  resolveSpotlightTourId,
  setSpotlightTourDismissed,
} from '../data/spotlightTours';
import { PLAYABLE_INSTRUMENT_IDS } from '../data/instrumentsCatalog';
import type { StorageLike } from './welcomeSplashState';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('computeSpotlightLayout places tooltip below top targets and above bottom targets without clipping on 390x844 mobile', () => {
  const mobileViewport = { width: 390, height: 844 };
  const tooltipSize = { width: 340, height: 185 };

  // Target near top header -> tooltip should be below
  const topTarget = computeSpotlightLayout(
    { left: 20, top: 68, width: 350, height: 80 },
    mobileViewport,
    tooltipSize
  );
  assert.ok(topTarget.cutout);
  assert.equal(topTarget.tooltip.placement, 'below');
  assert.ok(topTarget.tooltip.top >= topTarget.cutout.top + topTarget.cutout.height);
  assert.ok(topTarget.tooltip.top + tooltipSize.height <= mobileViewport.height - 10);
  assert.ok(topTarget.tooltip.left >= 12);
  assert.ok(topTarget.tooltip.left + topTarget.tooltip.width <= mobileViewport.width - 12);

  // Target near bottom dock -> tooltip should flip above
  const bottomTarget = computeSpotlightLayout(
    { left: 24, top: 730, width: 340, height: 90 },
    mobileViewport,
    tooltipSize
  );
  assert.ok(bottomTarget.cutout);
  assert.equal(bottomTarget.tooltip.placement, 'above');
  assert.ok(bottomTarget.tooltip.top + tooltipSize.height <= bottomTarget.cutout.top);
  assert.ok(bottomTarget.tooltip.top >= 12);

  // Corner LabPad FAB -> tooltip must clamp horizontally inside viewport
  const cornerFab = computeSpotlightLayout(
    { left: 330, top: 785, width: 48, height: 44 },
    mobileViewport,
    tooltipSize
  );
  assert.equal(cornerFab.tooltip.placement, 'above');
  assert.ok(cornerFab.tooltip.left >= 12);
  assert.ok(cornerFab.tooltip.left + cornerFab.tooltip.width <= mobileViewport.width - 12);

  // Null / unmounted target -> centered mini-card fallback
  const fallback = computeSpotlightLayout(null, mobileViewport, tooltipSize);
  assert.equal(fallback.cutout, null);
  assert.equal(fallback.tooltip.placement, 'center');
});

test('resolveMountedTourSteps skips unmounted sub-scene targets and falls back cleanly if none are mounted', () => {
  const steps = SPOTLIGHT_TOURS['uv-vis-calibration-curve'].steps;

  const partial = resolveMountedTourSteps(
    steps,
    (target) => target === 'uvvis-dock' || target === 'labpad-trigger'
  );
  assert.equal(partial.fallbackMode, false);
  assert.deepEqual(
    partial.steps.map((s) => s.target),
    ['uvvis-dock', 'labpad-trigger']
  );

  const none = resolveMountedTourSteps(steps, () => false);
  assert.equal(none.fallbackMode, true);
  assert.equal(none.steps.length, steps.length);
});

test('SPOTLIGHT_TOURS covers all playable simulations + LAL Gel-Clot with valid bilingual AR/EN steps', () => {
  assert.ok(ALL_SPOTLIGHT_TOUR_IDS.length >= 10);
  for (const id of ALL_SPOTLIGHT_TOUR_IDS) {
    const tour = getSpotlightTour(id);
    assert.ok(tour, `Missing spotlight tour for ${id}`);
    assert.ok(tour.steps.length >= 4 && tour.steps.length <= 5);
    const modeStep = tour.steps.find((s) => s.target === 'lab-mode-toggle');
    assert.ok(modeStep, `Expected lab-mode-toggle spotlight step in ${id}`);
    assert.equal(modeStep.title.ar, 'وضع التدريب والامتحان');
    assert.equal(modeStep.title.en, 'Training vs. Exam Mode');
    for (const step of tour.steps) {
      assert.ok(step.target.trim().length > 2);
      assert.ok(step.title.ar.trim().length > 3);
      assert.ok(step.title.en.trim().length > 3);
      assert.ok(step.instruction.ar.trim().length > 8);
      assert.ok(step.instruction.en.trim().length > 8);
    }
  }

  for (const instId of PLAYABLE_INSTRUMENT_IDS) {
    if (
      instId === 'generic_pcr_thermal_cycler' ||
      instId === 'generic_electrophoresis_system'
    ) {
      continue;
    }
    const resolved = resolveSpotlightTourId(null, instId);
    assert.ok(
      resolved && SPOTLIGHT_TOURS[resolved],
      `Expected playable instrument ${instId} to resolve to a spotlight tour`
    );
  }
  assert.equal(resolveSpotlightTourId('lal-gel-clot'), 'lal-gel-clot');
  assert.equal(
    resolveSpotlightTourId('sterility-membrane-filtration'),
    'sterility-membrane-filtration'
  );
  assert.equal(
    resolveSpotlightTourId('water-membrane-filtration'),
    'water-membrane-filtration'
  );
  assert.equal(resolveSpotlightTourId('sandwich-elisa'), null);
  assert.equal(resolveSpotlightTourId('medical-elisa-hormone'), null);
  assert.equal(resolveSpotlightTourId('pcr-gel-electrophoresis'), null);
});

test('Safe localStorage dismissal helpers persist per-tour opt-out and never throw on unavailable storage', () => {
  const mem = createMemoryStorage();
  assert.deepEqual(readDismissedSpotlightTours(mem), []);
  assert.equal(isSpotlightTourDismissed('uv-vis-calibration-curve', mem), false);

  setSpotlightTourDismissed('uv-vis-calibration-curve', true, mem);
  assert.equal(isSpotlightTourDismissed('uv-vis-calibration-curve', mem), true);
  assert.equal(isSpotlightTourDismissed('bio-mitosis-microscopy', mem), false);

  setSpotlightTourDismissed('uv-vis-calibration-curve', false, mem);
  assert.equal(isSpotlightTourDismissed('uv-vis-calibration-curve', mem), false);

  const throwingStorage: StorageLike = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {
      throw new Error('SecurityError');
    },
  };
  assert.equal(isSpotlightTourDismissed('acid-base-titration', null), false);
  assert.equal(
    isSpotlightTourDismissed('acid-base-titration', throwingStorage),
    false
  );
  assert.doesNotThrow(() =>
    setSpotlightTourDismissed('acid-base-titration', true, throwingStorage)
  );
});

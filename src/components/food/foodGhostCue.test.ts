import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BLENDER_DURATION_SEC,
  type FoodPlateCountState,
  INCUBATION_DURATION_HOURS,
  addFoodSample25g,
  createInitialFoodPlateCountState,
  ejectTip,
  inoculatePourPlate,
  invertAndStartIncubation,
  loadBagIntoBlender,
  mountFreshTip,
  placeBagOnBalance,
  pourBpw225ml,
  pourMoltenPcaAllPlates,
  startPaddleBlender,
  stepFigure8Swirl,
  stepIncubation,
  stepPaddleBlender,
  tareBalance,
  toggleBlenderDoor,
  transferSerialDilution1mL,
  vortexDilutionTube,
} from '../../engine/foodPlateCountEngine';
import { buildFoodScene2CueSteps, getFoodNextGhostCue } from './foodGhostCue';

function makeScene2State(): FoodPlateCountState {
  let s = createInitialFoodPlateCountState('pass', 77);
  s = placeBagOnBalance(s);
  s = tareBalance(s);
  s = addFoodSample25g(s);
  s = pourBpw225ml(s);
  s = loadBagIntoBlender(s);
  s = toggleBlenderDoor(s, true);
  s = startPaddleBlender(s).next;
  s = stepPaddleBlender(s, BLENDER_DURATION_SEC);
  return { ...s, scene: 2 };
}

const EMPTY_LOADED = { '10-2': false, '10-3': false, '10-4': false };

test('Food Scene 2 Ghost-Hand CueSteps use unique stepIds and removed action buttons are gone', () => {
  const steps = buildFoodScene2CueSteps();
  const ids = steps.map((s) => s.stepId);
  assert.equal(new Set(ids).size, ids.length, 'Every micro-step must have a unique stepId');

  const sceneSrc = readFileSync('src/components/food/FoodSerialDilutionScene.tsx', 'utf8');
  assert.ok(!sceneSrc.includes('food-mount-tip-btn'), 'food-mount-tip-btn button must be removed');
  assert.ok(!sceneSrc.includes('food-eject-tip-btn'), 'food-eject-tip-btn button must be removed');
  assert.ok(!sceneSrc.includes('food-transfer-next-btn'), 'food-transfer-next-btn button must be removed');
  assert.ok(!sceneSrc.includes('اضغط الأنبوب المستهدف'), 'Old tap instruction must be removed');
  assert.ok(sceneSrc.includes('أنابيب'), 'Arabic tubes counter must be localized');
  assert.ok(sceneSrc.includes('LalMicropipetteSvg'), 'Must reuse LalMicropipetteSvg directly');
  assert.ok(sceneSrc.includes('LalTipBoxSvg'), 'Must reuse LalTipBoxSvg directly');
  assert.ok(sceneSrc.includes('LalWasteBinSvg'), 'Must reuse LalWasteBinSvg directly');

  // Verify every literal data-testid referenced in foodGhostCue.ts exists in src/components/food
  const cueSrc = readFileSync('src/components/food/foodGhostCue.ts', 'utf8');
  const wbSrc = readFileSync('src/components/food/FoodPlateCountWorkbench.tsx', 'utf8');
  const s1Src = readFileSync('src/components/food/FoodHomogenizationScene.tsx', 'utf8');
  const s3Src = readFileSync('src/components/food/FoodPlateCountScene.tsx', 'utf8');
  const combined = `${wbSrc}\n${s1Src}\n${sceneSrc}\n${s3Src}`;
  for (const m of cueSrc.matchAll(/\[data-testid="([^"]+)"\]/g)) {
    const id = m[1];
    const dynPrefix = id.replace(/-(?:10-2|10-3|10-4|\$\{[^}]+\})$/, '-$');
    const found =
      combined.includes(`data-testid="${id}"`) ||
      combined.includes(`data-testid={\`${id}`) ||
      (dynPrefix !== id && combined.includes(`data-testid={\`${dynPrefix}`));
    assert.ok(found, `Missing data-testid="${id}"`);
  }
});

test('Food Scene 2 Ghost-Hand advances cleanly: tip -> aspirate -> dispense -> vortex -> eject -> plating -> pour -> swirl -> incubator -> Scene 3', () => {
  let s = makeScene2State();

  // Strictly null in exam mode & while dragging
  assert.equal(
    getFoodNextGhostCue({
      state: s,
      isAr: true,
      isExamMode: true,
      isBlocked: false,
      aspiratedSource: null,
      loadedPlatesInIncubator: EMPTY_LOADED,
    }),
    null
  );
  assert.equal(
    getFoodNextGhostCue({
      state: s,
      isAr: true,
      isExamMode: false,
      isBlocked: true,
      aspiratedSource: null,
      loadedPlatesInIncubator: EMPTY_LOADED,
    }),
    null
  );

  // 1) Start: attach tip
  let cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-attach-10-2');
  assert.equal(cue?.toSelector, '[data-testid="food-tip-box"]');

  // 2) Mount tip -> aspirate 10^-1
  s = mountFreshTip(s);
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-aspirate-10-1-for-10-2');
  assert.equal(cue?.toSelector, '[data-testid="food-bag-10-1"]');

  // 3) Aspirate 10^-1 -> dispense 10^-2
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: '10-1',
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-dispense-active-10-2');
  assert.equal(cue?.toSelector, '[data-testid="food-tube-10-2"]');

  // 4) Transfer 10^-2 -> vortex 10^-2
  s = transferSerialDilution1mL(s, '10-2').next;
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-vortex-10-2');

  // 5) Vortex 10^-2 -> eject dirty tip before 10^-3
  s = vortexDilutionTube(s, '10-2');
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-eject-before-10-3');
  assert.equal(cue?.toSelector, '[data-testid="food-waste-bin"]');

  // Complete remaining dilutions cleanly
  s = ejectTip(s);
  for (const lvl of ['10-3', '10-4'] as const) {
    s = mountFreshTip(s);
    s = transferSerialDilution1mL(s, lvl).next;
    s = vortexDilutionTube(s, lvl);
    s = ejectTip(s);
  }

  // 6) Plating: mount fresh tip -> aspirate 10^-2 -> dispense dish 10^-2
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-plate-tip-10-2');

  s = mountFreshTip(s);
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-plate-asp-10-2');

  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: '10-2',
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-plate-active-10-2');
  assert.equal(cue?.toSelector, '[data-testid="food-plate-10-2"]');

  s = inoculatePourPlate(s, '10-2').next;
  s = inoculatePourPlate(s, '10-3').next;
  s = inoculatePourPlate(s, '10-4').next;

  // 7) Pour molten PCA 45 °C bottle -> dishes zone
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-pour-pca');
  assert.equal(cue?.fromSelector, '[data-testid="food-pca-bottle"]');
  assert.equal(cue?.toSelector, '[data-testid="food-pour-plates-zone"]');

  // 8) Swirl plates
  s = pourMoltenPcaAllPlates(s);
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-swirl-plates');

  // 9) Drag each filled dish into 30 °C incubator slots
  s = stepFigure8Swirl(s, 100);
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: EMPTY_LOADED,
  });
  assert.equal(cue?.stepId, 'food-s2-incubate-plate-10-2');
  assert.equal(cue?.toSelector, '[data-testid="food-incubator-slot-10-2"]');

  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: { '10-2': true, '10-3': false, '10-4': false },
  });
  assert.equal(cue?.stepId, 'food-s2-incubate-plate-10-3');

  // 10) While incubating -> null
  s = invertAndStartIncubation(s);
  assert.equal(
    getFoodNextGhostCue({
      state: s,
      isAr: true,
      isExamMode: false,
      isBlocked: false,
      aspiratedSource: null,
      loadedPlatesInIncubator: { '10-2': true, '10-3': true, '10-4': true },
    }),
    null
  );

  // 11) After 72h incubation -> advance to Scene 3
  s = stepIncubation(s, INCUBATION_DURATION_HOURS);
  cue = getFoodNextGhostCue({
    state: s,
    isAr: true,
    isExamMode: false,
    isBlocked: false,
    aspiratedSource: null,
    loadedPlatesInIncubator: { '10-2': true, '10-3': true, '10-4': true },
  });
  assert.equal(cue?.stepId, 'food-s2-next-scene3');
  assert.equal(cue?.fromSelector, '[data-testid="food-goto-scene3-btn"]');
});

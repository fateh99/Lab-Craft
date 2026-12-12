import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PORTRAIT_BENCH_VB,
  MOBILE_FONT_STANDARDS,
  computeRenderedSvgFontPx,
  computeSvgHeightFillRatio,
  mapLocalPointToRoot,
  mapLocalRectToRoot,
} from './responsiveSvgLayout';

test('portrait 420x560 viewBox fills >90% of mobile portrait container and guarantees legible rendered fonts', () => {
  const containerW = MOBILE_FONT_STANDARDS.referenceMobileWidthPx; // 370px on 390px phone
  const containerH = 520;

  const fillRatio = computeSvgHeightFillRatio(
    PORTRAIT_BENCH_VB.width,
    PORTRAIT_BENCH_VB.height,
    containerW,
    containerH
  );
  assert.ok(
    fillRatio >= 0.9,
    `Expected portrait viewBox to fill >= 90% of mobile canvas height, got ${Math.round(fillRatio * 100)}%`
  );

  // Compare against old wide 880x420 viewBox which wasted >60% height
  const oldWideFill = computeSvgHeightFillRatio(880, 420, containerW, containerH);
  assert.ok(oldWideFill < 0.4, 'Wide landscape SVG should demonstrate the old vertical waste');

  // Primary label at 15.5 SVG units renders >= 13px on 390px mobile
  const primaryPx = computeRenderedSvgFontPx(
    15.5,
    PORTRAIT_BENCH_VB.width,
    PORTRAIT_BENCH_VB.height,
    containerW,
    containerH
  );
  assert.ok(
    primaryPx >= MOBILE_FONT_STANDARDS.minRenderedPrimaryPx,
    `Expected primary font >= 13px on mobile, got ${primaryPx}px`
  );

  // Secondary sub-label at 13 SVG units renders >= 11px on 390px mobile
  const secondaryPx = computeRenderedSvgFontPx(
    13,
    PORTRAIT_BENCH_VB.width,
    PORTRAIT_BENCH_VB.height,
    containerW,
    containerH
  );
  assert.ok(
    secondaryPx >= MOBILE_FONT_STANDARDS.minRenderedSecondaryPx,
    `Expected secondary font >= 11px on mobile, got ${secondaryPx}px`
  );
});

test('mapLocalPointToRoot and mapLocalRectToRoot map transformed portrait zones accurately', () => {
  const xf = { tx: 20, ty: 40, scale: 1.1 };
  const pt = mapLocalPointToRoot({ x: 100, y: 50 }, xf);
  assert.equal(Math.round(pt.x), 130);
  assert.equal(Math.round(pt.y), 95);

  const rect = mapLocalRectToRoot({ x: 10, y: 20, width: 100, height: 80 }, xf);
  assert.equal(Math.round(rect.x), 31);
  assert.equal(Math.round(rect.y), 62);
  assert.equal(Math.round(rect.width), 110);
  assert.equal(Math.round(rect.height), 88);
});

test('all interactive full-bench SVG workbenches adopt useIsPortraitBench for responsive mobile portrait layout', () => {
  const requiredFiles = [
    'src/components/sterility/SterilityScene1Filtration.tsx',
    'src/components/sterility/SterilityScene2Inoculation.tsx',
    'src/components/sterility/SterilityScene3Incubation.tsx',
    'src/components/pcr/PcrPrepScene.tsx',
    'src/components/pcr/PcrGelScene.tsx',
    'src/components/elisa/SandwichElisaScene1.tsx',
    'src/components/elisa/SandwichElisaScene2.tsx',
    'src/components/waterFiltration/WaterFiltrationScene1.tsx',
    'src/components/waterFiltration/WaterFiltrationScene2.tsx',
    'src/components/biochem/RapidBiochemCatalaseStage.tsx',
    'src/components/biochem/RapidBiochemOxidaseStage.tsx',
    'src/components/biochem/RapidBiochemCoagulaseStage.tsx',
    'src/components/food/FoodHomogenizationScene.tsx',
    'src/components/food/FoodSerialDilutionScene.tsx',
    'src/components/titration/TitrationBenchSvg.tsx',
    'src/components/dissolution/DissolutionUvVisBench.tsx',
    'src/components/kirbyBauer/KirbyScene1Inoculation.tsx',
    'src/components/kirbyBauer/KirbyScene2DiscsIncubation.tsx',
    'src/components/usp81/Usp81Scene1Weighing.tsx',
    'src/components/usp81/Usp81Scene2Dilution.tsx',
    'src/components/usp81/Usp81Scene1Punching.tsx',
    'src/components/usp81/Usp81Scene2Pipetting.tsx',
    'src/components/imvicTsi/ImvicTsiScene1Inoculation.tsx',
    'src/components/imvicTsi/ImvicTsiScene2Reagents.tsx',
    'src/components/ziehlNeelsen/ZnScene1SmearFix.tsx',
    'src/components/ziehlNeelsen/ZnScene2HotStaining.tsx',
    'src/components/ziehlNeelsen/ZnScene3Microscopy.tsx',
    'src/components/gpt/GptScene1Inoculation.tsx',
    'src/components/aet/AetScene1Inoculation.tsx',
    'src/components/aet/AetScene2Neutralization.tsx',
  ];

  const missing: string[] = [];
  for (const rel of requiredFiles) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    if (!src.includes('useIsPortraitBench')) {
      missing.push(rel);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `These SVG workbenches still need responsive portrait layout (useIsPortraitBench): ${missing.join(', ')}`
  );
});

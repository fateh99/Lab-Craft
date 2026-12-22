import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DomGhostDragCue } from './DomGhostDragCue';

function collectTestIds(dirPath: string): Set<string> {
  const ids = new Set<string>();
  const entries = readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      for (const nested of collectTestIds(fullPath)) ids.add(nested);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      const content = readFileSync(fullPath, 'utf8');
      for (const match of content.matchAll(/data-testid=["'`]([^"'`]+)["'`]/g)) {
        ids.add(match[1]);
      }
      for (const match of content.matchAll(/data-testid=\{`([^`]+)`\}/g)) {
        ids.add(match[1]);
      }
      for (const match of content.matchAll(/data-testid=\{[^}]*'([^']+)'[^}]*\}/g)) {
        ids.add(match[1]);
      }
    }
  }
  return ids;
}

function collectCueIds(dirPath: string): Set<string> {
  const ids = new Set<string>();
  const entries = readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      for (const nested of collectCueIds(fullPath)) ids.add(nested);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      const content = readFileSync(fullPath, 'utf8');
      for (const match of content.matchAll(/data-cue=["'`]([^"'`]+)["'`]/g)) {
        ids.add(match[1]);
      }
      for (const match of content.matchAll(/data-cue=\{`([^`]+)`\}/g)) {
        ids.add(match[1]);
      }
      for (const match of content.matchAll(/data-cue=\{[^}]*'([^']+)'[^}]*\}/g)) {
        ids.add(match[1]);
      }
    }
  }
  return ids;
}

test('DomGhostDragCue renders nothing when inactive (Exam Mode strictly disabled)', () => {
  const html = renderToStaticMarkup(
    React.createElement(DomGhostDragCue, {
      active: false,
      fromSelector: '[data-testid="any-source"]',
      toSelector: '[data-testid="any-target"]',
      actionType: 'drag',
      label: 'Pour here',
    })
  );
  assert.equal(html, '');
});

test('DomGhostDragCue safely returns nothing when DOM targets are unmounted (SSR)', () => {
  const html = renderToStaticMarkup(
    React.createElement(DomGhostDragCue, {
      active: true,
      fromSelector: '[data-testid="missing-source"]',
      toSelector: '[data-testid="missing-target"]',
      actionType: 'drag',
      label: 'اسكب هنا',
      labelDir: 'rtl',
    })
  );
  assert.equal(html, '');
});

test('DomGhostDragCue enforces viewport pointer-events: none, pointerdown hide, and 6s idle default', () => {
  const src = readFileSync('src/components/common/DomGhostDragCue.tsx', 'utf8');
  assert.match(src, /fixed inset-0 z-40 pointer-events-none/);
  assert.match(src, /pointerEvents:\s*'none'/);
  assert.match(src, /idleDelayMs\s*=\s*6000/);
  assert.match(src, /window\.addEventListener\('pointerdown'/);
  assert.match(src, /getBoundingClientRect\(\)/);
  assert.match(src, /requestAnimationFrame/);
});

test('GhostGuideContext, StudioTopBar, and App.tsx wire Training-only Show Me trigger and 3s fallback', () => {
  const ctxSrc = readFileSync('src/components/common/GhostGuideContext.tsx', 'utf8');
  assert.match(ctxSrc, /export function GhostGuideProvider/);
  assert.match(ctxSrc, /export function useGhostGuideTrigger/);
  assert.match(ctxSrc, /export function useRegisterCustomGhostCue/);
  assert.match(ctxSrc, /autoHideAfterMs=\{3000\}/);
  assert.match(ctxSrc, /mode === 'training' && !hasCustomCue && fallbackSelector/);

  const topBarSrc = readFileSync('src/components/studio/StudioTopBar.tsx', 'utf8');
  assert.match(topBarSrc, /data-testid="studio-show-me-btn"/);
  assert.match(topBarSrc, /\{isTrainingMode && \(/);
  assert.match(topBarSrc, /triggerShowMe\(\)/);
  assert.match(topBarSrc, /؟ أرني/);

  const appSrc = readFileSync('src/App.tsx', 'utf8');
  assert.match(appSrc, /<GhostGuideProvider mode=\{activeLabMode\} isAr=\{lang === 'ar'\}>/);
});

test('All 5 Batch A flagship legacy labs wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchA = [
    {
      file: 'src/components/hplc/HplcWorkbench.tsx',
      dir: 'src/components/hplc',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'hplc-ghost-cue',
    },
    {
      file: 'src/components/dissolution/DissolutionWorkbench.tsx',
      dir: 'src/components/dissolution',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'diss-ghost-cue',
    },
    {
      file: 'src/components/titration/TitrationWorkbench.tsx',
      dir: 'src/components/titration',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'titration-ghost-cue',
    },
    {
      file: 'src/components/waterFiltration/WaterFiltrationWorkbench.tsx',
      dir: 'src/components/waterFiltration',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'water-ghost-cue',
    },
    {
      file: 'src/components/microscope/StainingBench.tsx',
      dir: 'src/components/microscope',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'staining-ghost-cue',
    },
  ];

  for (const entry of batchA) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }
});

test('All 5 Batch B priority legacy labs wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchB = [
    {
      file: 'src/components/lal/LalEndotoxinWorkbench.tsx',
      dir: 'src/components/lal',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'lal-ghost-cue',
    },
    {
      file: 'src/components/sterility/SterilityWorkbench.tsx',
      dir: 'src/components/sterility',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'sterility-ghost-cue',
    },
    {
      file: 'src/components/kirbyBauer/KirbyBauerWorkbench.tsx',
      dir: 'src/components/kirbyBauer',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'kirby-ghost-cue',
    },
    {
      file: 'src/components/legionella/LegionellaWorkbench.tsx',
      dir: 'src/components/legionella',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'legionella-ghost-cue',
    },
    {
      file: 'src/components/salmonella/SalmonellaWorkbench.tsx',
      dir: 'src/components/salmonella',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'salmonella-ghost-cue',
    },
  ];

  for (const entry of batchB) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }

    const knownCueIds = collectCueIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-cue="([^"]+)"\]'/g)) {
      const cueId = match[1];
      assert.ok(
        knownCueIds.has(cueId),
        `Selector data-cue="${cueId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }

  const legionellaSrc = readFileSync('src/components/legionella/LegionellaWorkbench.tsx', 'utf8');
  assert.match(legionellaSrc, /\{!isRealistic && scene !== 'setup' && \(/);
  assert.match(legionellaSrc, /data-testid="legionella-show-me-btn"/);
});

test('All 5 Batch C priority legacy labs wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchC = [
    {
      file: 'src/components/aet/AetWorkbench.tsx',
      dir: 'src/components/aet',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'aet-ghost-cue',
    },
    {
      file: 'src/components/mpn/MpnWorkbench.tsx',
      dir: 'src/components/mpn',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'mpn-ghost-cue',
    },
    {
      file: 'src/components/urineCled/UrineCledWorkbench.tsx',
      dir: 'src/components/urineCled',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'urine-ghost-cue',
      showMeBtn: 'urine-show-me-btn',
      showMePattern: /\{!isRealistic && state\.scene !== 'setup' && \(/,
    },
    {
      file: 'src/components/cleanroomEm/CleanroomEmWorkbench.tsx',
      dir: 'src/components/cleanroomEm',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'cleanroom-ghost-cue',
      showMeBtn: 'cleanroom-show-me-btn',
      showMePattern: /\{!isRealistic && scene !== 'setup' && \(/,
    },
    {
      file: 'src/components/gpt/GptWorkbench.tsx',
      dir: 'src/components/gpt',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'gpt-ghost-cue',
    },
  ];

  for (const entry of batchC) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);
    if (entry.showMeBtn && entry.showMePattern) {
      assert.match(src, entry.showMePattern, `Show Me button not gated to training mode in ${entry.file}`);
      assert.match(src, new RegExp(`data-testid="${entry.showMeBtn}"`), `Missing ${entry.showMeBtn} in ${entry.file}`);
    }

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }

    const knownCueIds = collectCueIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-cue="([^"]+)"\]'/g)) {
      const cueId = match[1];
      assert.ok(
        knownCueIds.has(cueId),
        `Selector data-cue="${cueId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }
});

test('All 5 Batch D priority legacy labs wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchD = [
    {
      file: 'src/components/surfaceHygiene/SurfaceHygieneWorkbench.tsx',
      dir: 'src/components/surfaceHygiene',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'surface-ghost-cue',
    },
    {
      file: 'src/components/cosmeticsEnum/CosmeticsEnumWorkbench.tsx',
      dir: 'src/components/cosmeticsEnum',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'cosm-enum-ghost-cue',
      showMeBtn: 'cosm-enum-show-me-btn',
      showMePattern: /\{!isRealistic && scene !== 'setup' && \(/,
    },
    {
      file: 'src/components/cosmeticsChallenge/CosmeticsChallengeWorkbench.tsx',
      dir: 'src/components/cosmeticsChallenge',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'cosmetics-ghost-cue',
      showMeBtn: 'cosmetics-show-me-btn',
      showMePattern: /\{!isRealistic && scene !== 'setup' && \(/,
    },
    {
      file: 'src/components/bod5/Bod5Workbench.tsx',
      dir: 'src/components/bod5',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'bod5-ghost-cue',
      showMeBtn: 'bod5-show-me-btn',
      showMePattern: /\{!isRealistic && scene !== 'setup' && \(/,
    },
    {
      file: 'src/components/disinfectant/DisinfectantWorkbench.tsx',
      dir: 'src/components/disinfectant',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'disinfectant-ghost-cue',
      showMeBtn: 'disinfectant-show-me-btn',
      showMePattern: /\{!isRealistic && scene !== 'setup' && \(/,
    },
  ];

  for (const entry of batchD) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);
    if (entry.showMeBtn && entry.showMePattern) {
      assert.match(src, entry.showMePattern, `Show Me button not gated to training mode in ${entry.file}`);
      assert.match(src, new RegExp(`data-testid="${entry.showMeBtn}"`), `Missing ${entry.showMeBtn} in ${entry.file}`);
    }

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }

    const knownCueIds = collectCueIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-cue="([^"]+)"\]'/g)) {
      const cueId = match[1];
      assert.ok(
        knownCueIds.has(cueId),
        `Selector data-cue="${cueId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }
});

test('All 5 Batch E priority legacy labs wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchE = [
    {
      file: 'src/components/biochem/RapidBiochemWorkbench.tsx',
      dir: 'src/components/biochem',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'biochem-ghost-cue',
    },
    {
      file: 'src/components/food/FoodPlateCountWorkbench.tsx',
      dir: 'src/components/food',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'food-ghost-cue',
    },
    {
      file: 'src/components/imvicTsi/ImvicTsiWorkbench.tsx',
      dir: 'src/components/imvicTsi',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'imvic-ghost-cue',
    },
    {
      file: 'src/components/micMicrodilution/MicMicrodilutionWorkbench.tsx',
      dir: 'src/components/micMicrodilution',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'mic-ghost-cue',
      showMeBtn: 'mic-show-me-btn',
      showMePattern: /\{!isRealistic && state\.scene !== 'setup' && \(/,
    },
  ];

  for (const entry of batchE) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);
    if (entry.showMeBtn && entry.showMePattern) {
      assert.match(src, entry.showMePattern, `Show Me button not gated to training mode in ${entry.file}`);
      assert.match(src, new RegExp(`data-testid="${entry.showMeBtn}"`), `Missing ${entry.showMeBtn} in ${entry.file}`);
    }

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }

    const knownCueIds = collectCueIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-cue="([^"]+)"\]'/g)) {
      const cueId = match[1];
      assert.ok(
        knownCueIds.has(cueId),
        `Selector data-cue="${cueId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }
});

test('All 5 Batch F priority legacy labs wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchF = [
    {
      file: 'src/components/microscope/MicroscopeWorkbench.tsx',
      dir: 'src/components/microscope',
      activePattern: /active=\{!isRealistic && Boolean\(ghostCue\)\}/,
      testId: 'microscope-ghost-cue',
    },
    {
      file: 'src/components/mitosis/MitosisWorkbench.tsx',
      dir: 'src/components/mitosis',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'mitosis-ghost-cue',
    },
    {
      file: 'src/components/mobilePhase/MobilePhaseWorkbench.tsx',
      dir: 'src/components/mobilePhase',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'mp-ghost-cue',
    },
    {
      file: 'src/components/usp81/Usp81Workbench.tsx',
      dir: 'src/components/usp81',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'usp81-ghost-cue',
    },
  ];

  for (const entry of batchF) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }

    const knownCueIds = collectCueIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-cue="([^"]+)"\]'/g)) {
      const cueId = match[1];
      assert.ok(
        knownCueIds.has(cueId),
        `Selector data-cue="${cueId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }
});

test('Final Batch G remaining standalone workbenches wire DomGhostDragCue strictly in training mode with real selectors', () => {
  const batchG = [
    {
      file: 'src/components/uvvis/UvVisWorkbench.tsx',
      dir: 'src/components/uvvis',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'uvvis-ghost-cue',
    },
    {
      file: 'src/components/ziehlNeelsen/ZnWorkbench.tsx',
      dir: 'src/components/ziehlNeelsen',
      activePattern: /active=\{!isExamMode && Boolean\(ghostCue\)\}/,
      testId: 'zn-ghost-cue',
    },
    {
      file: 'src/components/FreeformWorkbench.tsx',
      dir: 'src/components',
      activePattern: /active=\{!isExam && Boolean\(ghostCue\)\}/,
      testId: 'freeform-ghost-cue',
    },
  ];

  for (const entry of batchG) {
    const src = readFileSync(entry.file, 'utf8');
    assert.match(src, /<DomGhostDragCue/, `Missing DomGhostDragCue in ${entry.file}`);
    assert.match(src, /useRegisterCustomGhostCue\(\)/, `Missing useRegisterCustomGhostCue in ${entry.file}`);
    assert.match(src, /useGhostGuideTrigger\(\)/, `Missing useGhostGuideTrigger in ${entry.file}`);
    assert.match(src, /forceShowTrigger=\{triggerCount\}/, `Missing Show Me trigger wiring in ${entry.file}`);
    assert.match(src, entry.activePattern, `DomGhostDragCue not strictly gated to training mode in ${entry.file}`);
    assert.match(src, new RegExp(`testId="${entry.testId}"`), `Missing testId ${entry.testId} in ${entry.file}`);

    const knownTestIds = collectTestIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-testid="([^"]+)"\]'/g)) {
      const targetId = match[1];
      assert.ok(
        knownTestIds.has(targetId),
        `Selector data-testid="${targetId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }

    const knownCueIds = collectCueIds(entry.dir);
    for (const match of src.matchAll(/(?:fromSelector|toSelector):\s*'\[data-cue="([^"]+)"\]'/g)) {
      const cueId = match[1];
      assert.ok(
        knownCueIds.has(cueId),
        `Selector data-cue="${cueId}" referenced in ${entry.file} not found in ${entry.dir}`
      );
    }
  }
});

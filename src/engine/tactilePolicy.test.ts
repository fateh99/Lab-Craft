import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TACTILE_LAB_POLICY,
  isAllowedLabButtonCategory,
} from '../constants/tactilePolicy';
import { TOUCH_POINTER_Y_OFFSET_PX } from '../utils/kineticPointer';

test('Tactile Lab Policy enforces -24px touch offset, touch-none, and allowed button categories', () => {
  assert.equal(TACTILE_LAB_POLICY.touchPointerYOffsetPx, -24);
  assert.equal(TOUCH_POINTER_Y_OFFSET_PX, TACTILE_LAB_POLICY.touchPointerYOffsetPx);
  assert.equal(TACTILE_LAB_POLICY.benchTouchActionClass, 'touch-none');
  assert.equal(isAllowedLabButtonCategory('HARDWARE_SWITCH'), true);
  assert.equal(isAllowedLabButtonCategory('SCIENTIFIC_VERDICT'), true);
  assert.equal(isAllowedLabButtonCategory('NAVIGATION'), true);
  assert.equal(isAllowedLabButtonCategory('PROCEDURAL_ACTION'), false);
});

test('Every major lab suite uses Pointer Events (onPointerDown) for tactile hands-on bench manipulation', () => {
  const labDirs = [
    'sterility',
    'biochem',
    'food',
    'waterFiltration',
    'elisa',
    'pcr',
    'lal',
    'uvvis',
    'titration',
    'mobilePhase',
    'dissolution',
    'hplc',
    'kirbyBauer',
    'usp81',
    'imvicTsi',
    'ziehlNeelsen',
    'gpt',
    'aet',
    'mpn',
    'surfaceHygiene',
    'salmonella',
    'urineCled',
    'micMicrodilution',
    'cosmeticsChallenge',
    'cleanroomEm',
    'cosmeticsEnum',
    'bod5',
    'disinfectant',
    'legionella',
  ];

  const missingPointerSupport: string[] = [];
  for (const dir of labDirs) {
    const fullDir = path.resolve(process.cwd(), 'src/components', dir);
    const files = fs
      .readdirSync(fullDir)
      .filter((name) => name.endsWith('.tsx'))
      .map((name) => fs.readFileSync(path.join(fullDir, name), 'utf8'));

    const combined = files.join('\n');
    if (!combined.includes('onPointerDown') || !combined.includes('touch-none')) {
      missingPointerSupport.push(dir);
    }
  }

  assert.deepEqual(
    missingPointerSupport,
    [],
    `Lab directories missing unified Pointer Events / touch-none tactile mechanics: ${missingPointerSupport.join(', ')}`
  );
});

test('Acid-Base Titration and UV-Vis Spectrophotometer benches contain zero procedural step buttons', () => {
  const forbiddenTestIds = [
    'titration-add-drop-btn',
    'titration-swirl-btn',
    'titration-fast-btn',
    'titration-slow-btn',
    'titration-drop-btn',
    'diss-uv-wipe-btn',
    'diss-uv-blank-btn',
    'diss-uv-sample-btn',
  ];

  const filesToAudit = [
    'src/components/titration/TitrationWorkbench.tsx',
    'src/components/titration/TitrationBenchSvg.tsx',
    'src/components/dissolution/DissolutionQuantifyScene.tsx',
    'src/components/dissolution/DissolutionUvVisBench.tsx',
  ];

  const violations: string[] = [];
  for (const rel of filesToAudit) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    for (const badId of forbiddenTestIds) {
      if (content.includes(badId)) {
        violations.push(`${rel} -> ${badId}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found forbidden procedural action buttons violating Zero-Button Tactile Lab Policy: ${violations.join(', ')}`
  );
});


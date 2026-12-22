import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GhostDragCue } from './GhostDragCue';
import { PinnedStepBanner } from './PinnedStepBanner';

test('GhostDragCue renders nothing when inactive (Exam Mode strictly disabled)', () => {
  const html = renderToStaticMarkup(
    React.createElement(GhostDragCue, {
      active: false,
      from: { x: 50, y: 200 },
      to: { x: 200, y: 120 },
      actionType: 'drag',
      targetLabel: 'Pour here',
    })
  );
  assert.equal(html, '');
});

test('GhostDragCue renders SVG overlay with pointer-events: none when active in Training Mode', () => {
  const dragHtml = renderToStaticMarkup(
    React.createElement(GhostDragCue, {
      active: true,
      from: { x: 50, y: 200 },
      to: { x: 200, y: 120 },
      actionType: 'drag',
      targetLabel: 'اسكب هنا',
      labelDir: 'rtl',
      stepKey: 's1',
    })
  );
  assert.match(dragHtml, /data-testid="ghost-drag-cue"/);
  assert.match(dragHtml, /pointer-events="none"/);
  assert.match(dragHtml, /pointer-events:none/);
  assert.match(dragHtml, /data-action-type="drag"/);
  assert.match(dragHtml, /اسكب هنا/);
  assert.match(dragHtml, /<animateMotion/);

  const tapHtml = renderToStaticMarkup(
    React.createElement(GhostDragCue, {
      active: true,
      from: { x: 100, y: 100 },
      to: { x: 100, y: 100 },
      actionType: 'tap',
      stepKey: 's2',
    })
  );
  assert.match(tapHtml, /data-action-type="tap"/);

  const swirlHtml = renderToStaticMarkup(
    React.createElement(GhostDragCue, {
      active: true,
      from: { x: 120, y: 150 },
      to: { x: 120, y: 150 },
      actionType: 'swirl',
      targetLabel: 'Swirl',
      stepKey: 's3',
    })
  );
  assert.match(swirlHtml, /data-action-type="swirl"/);
});

test('PinnedStepBanner shows "Show Me" pill ONLY in training mode', () => {
  const trainingHtml = renderToStaticMarkup(
    React.createElement(PinnedStepBanner, {
      mode: 'training',
      isAr: true,
      instruction: 'اسحب قارورة H₂SO₄ للدورق',
      onShowMe: () => {},
    })
  );
  assert.match(trainingHtml, /data-testid="ghost-show-me-btn"/);
  assert.match(trainingHtml, /؟ أرني/);

  const examHtml = renderToStaticMarkup(
    React.createElement(PinnedStepBanner, {
      mode: 'exam',
      isAr: true,
      instruction: 'وضع الامتحان — حرية تامة',
      onShowMe: () => {},
    })
  );
  assert.equal(examHtml.includes('ghost-show-me-btn'), false);
  assert.equal(examHtml.includes('؟ أرني'), false);
});

test('All 5 Wave-1 Chemistry labs wire GhostDragCue + PinnedStepBanner strictly in training mode', () => {
  const labs = [
    'src/components/labs/StandardSolutionDilutionLab.tsx',
    'src/components/labs/CalorimetryThermochemistryLab.tsx',
    'src/components/labs/IodineClockKineticsLab.tsx',
    'src/components/labs/EquilibriumKspQualitativeLab.tsx',
    'src/components/labs/RedoxTitrationLab.tsx',
  ];

  for (const file of labs) {
    const src = readFileSync(file, 'utf8');
    assert.match(src, /<GhostDragCue/, `Missing GhostDragCue in ${file}`);
    assert.match(src, /<PinnedStepBanner/, `Missing PinnedStepBanner in ${file}`);
    assert.match(src, /active=\{(?:labMode|contextLabMode) === 'training' && Boolean\(ghostCue\)\}/, `GhostDragCue not gated to training in ${file}`);
    assert.match(src, /forceShowTrigger=\{ghostTrigger\}/, `Show Me trigger missing in ${file}`);
  }

  const appSrc = readFileSync('src/App.tsx', 'utf8');
  assert.match(appSrc, /suppressAutoOpen=\{true\}/, 'Auto-opening spotlight welcome modal should stay disabled on lab entry');
});

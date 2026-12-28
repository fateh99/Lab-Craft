import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DetectiveMatchCard,
  KaryogramBoardSVG,
  buildDetectiveClue,
  buildMatchSuccessProof,
  buildMismatchExplanation,
  computeKaryogramSlots,
  getExamSafeCountLabel,
  getExamSafeGroupTabLabel,
} from './KaryotypePrimitives';
import { createInitialKaryotypeState } from '../../engine/clinicalKaryotypingEngine';

test('Exam Mode strictly hides spoiler total 47 and G+Sex 0/7 denominator', () => {
  // Top bar button label
  assert.equal(getExamSafeCountLabel(0, 47, 'exam', true), 'مرتّب: 0');
  assert.equal(getExamSafeCountLabel(0, 47, 'exam', false), 'Sorted: 0');
  assert.ok(!getExamSafeCountLabel(3, 47, 'exam', true).includes('47'));
  assert.equal(getExamSafeCountLabel(3, 47, 'training', true), '3/47');

  // Top group tab badge
  assert.equal(getExamSafeGroupTabLabel(0, 7, 'exam'), '(0)');
  assert.ok(!getExamSafeGroupTabLabel(0, 7, 'exam').includes('7'));
  assert.equal(getExamSafeGroupTabLabel(0, 7, 'training'), '0/7');
});

test('buildDetectiveClue returns inverted ISCN p-up rule in training and strictly null in exam', () => {
  const trainState = createInitialKaryotypeState('down-tsh', 'training');
  const item1 = trainState.items.find((i) => i.kind === '1')!;
  const invertedItem = { ...item1, currentOrientation: 180 as const };

  const clueTrain = buildDetectiveClue(invertedItem, 'training', true);
  assert.ok(clueTrain !== null);
  assert.equal(clueTrain.inverted, true);
  assert.ok(clueTrain.iscnRuleText.includes('ISCN'));
  assert.ok(clueTrain.iscnRuleText.includes('p'));
  assert.ok(clueTrain.iscnRuleText.includes('180°'));
  assert.ok(clueTrain.bandClue.length > 10);

  // Strictly null in Exam Mode
  assert.equal(buildDetectiveClue(invertedItem, 'exam', true), null);
  assert.equal(buildDetectiveClue(invertedItem, 'exam', false), null);
});

test('DetectiveMatchCard renders empty HTML in exam mode and full detective clues in training mode', () => {
  const trainState = createInitialKaryotypeState('down-tsh', 'training');
  const chr1 = trainState.items.find((i) => i.kind === '1')!;

  const examHtml = renderToStaticMarkup(
    React.createElement(DetectiveMatchCard, {
      mode: 'exam',
      item: chr1,
      isAr: true,
      showBlueprints: true,
      onToggleBlueprints: () => {},
      matchStreak: 3,
      feedback: { tone: 'ok', text: 'Great!' },
      totalPlaced: 0,
      totalChromosomes: 47,
    })
  );
  assert.equal(examHtml, '');

  const idleTrainHtml = renderToStaticMarkup(
    React.createElement(DetectiveMatchCard, {
      mode: 'training',
      item: null,
      isAr: true,
      showBlueprints: true,
      onToggleBlueprints: () => {},
      matchStreak: 2,
      feedback: null,
      totalPlaced: 0,
      totalChromosomes: 47,
    })
  );
  assert.ok(idleTrainHtml.includes('1. الطول'));
  assert.ok(idleTrainHtml.includes('2. القسيم'));
  assert.ok(idleTrainHtml.includes('3. الأشرطة'));
  assert.ok(idleTrainHtml.includes('سلسلة: 2'));
  assert.ok(idleTrainHtml.includes('إظهار القوالب'));
});

test('buildMismatchExplanation contrasts actual vs attempted chromosome morphology', () => {
  const state = createInitialKaryotypeState('down-tsh', 'training');
  const chr1 = state.items.find((i) => i.kind === '1')!;
  const msgAr = buildMismatchExplanation(chr1, '2', true);
  assert.ok(msgAr.includes('ليس الزوج 2'));
  assert.ok(msgAr.includes('وسطي'));
  assert.ok(msgAr.includes('تحت وسطي'));

  const okFlipped = buildMatchSuccessProof(chr1, true, true);
  assert.ok(okFlipped.includes('ISCN'));
  assert.ok(okFlipped.includes('p'));
});

test('KaryogramBoardSVG removes duplicate bottom ISCN strip and hides G+Sex 0/7 & ghosts in exam mode', () => {
  const examState = createInitialKaryotypeState('down-tsh', 'exam');
  examState.activeGroup = 'G';
  const examSvg = renderToStaticMarkup(
    React.createElement(
      'svg',
      { viewBox: '0 0 420 438' },
      React.createElement(KaryogramBoardSVG, {
        state: examState,
        isAr: true,
        drag: null,
        selectedItemId: null,
        showBlueprints: true,
        totalPlaced: 0,
        onSelectGroup: () => {},
        onItemPointerDown: () => {},
      })
    )
  );
  assert.ok(!examSvg.includes('0/7'));
  assert.ok(!examSvg.includes('مراجعة سريعة لجميع المجموعات'));
  assert.ok(!examSvg.includes('ghost-slot-'));
  assert.ok(examSvg.includes('(0)'));

  const trainState = createInitialKaryotypeState('down-tsh', 'training');
  trainState.activeGroup = 'A';
  const trainSvg = renderToStaticMarkup(
    React.createElement(
      'svg',
      { viewBox: '0 0 420 438' },
      React.createElement(KaryogramBoardSVG, {
        state: trainState,
        isAr: true,
        drag: null,
        selectedItemId: null,
        showBlueprints: true,
        totalPlaced: 0,
        onSelectGroup: () => {},
        onItemPointerDown: () => {},
      })
    )
  );
  assert.ok(!trainSvg.includes('مراجعة سريعة لجميع المجموعات'));
  assert.ok(trainSvg.includes('ghost-slot-1'));
  assert.ok(trainSvg.includes('وسطي'));
  assert.ok(trainSvg.includes('تحت وسطي'));

  // Slot geometry remains intact
  const gSlots = computeKaryogramSlots('G', 'exam', examState.items);
  assert.ok(gSlots.length >= 6);
});

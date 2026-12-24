import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../../i18n/I18nContext';
import { createInitialImvicTsiState } from '../../engine/imvicTsiEngine';
import { ImvicTsiScene3Reading } from '../imvicTsi/ImvicTsiScene3Reading';
import {
  InstantChoiceFeedback,
  ProfileMatchMatrix,
  VisualReadLegend,
} from './TrainingCoachKit';

test('TrainingCoachKit primitives render in training mode and strictly return null in exam mode', () => {
  const legendExam = renderToStaticMarkup(
    React.createElement(VisualReadLegend, {
      mode: 'exam',
      swatches: [
        { id: 'pos', color: '#DC2626', badge: '+', label: 'حلقة حمراء' },
        { id: 'neg', color: '#FACC15', badge: '-', label: 'حلقة صفراء' },
      ],
      whyText: 'شرح كيميائي حيوي',
      calloutText: 'ملاحظة FeS',
    })
  );
  assert.equal(legendExam, '');

  const legendTrain = renderToStaticMarkup(
    React.createElement(VisualReadLegend, {
      mode: 'training',
      swatches: [
        { id: 'pos', color: '#DC2626', badge: '+', label: 'حلقة حمراء' },
        { id: 'neg', color: '#FACC15', badge: '-', label: 'حلقة صفراء' },
      ],
      whyText: 'شرح كيميائي حيوي',
      calloutText: 'ملاحظة FeS',
      defaultExpanded: true,
    })
  );
  assert.ok(legendTrain.includes('حلقة حمراء'));
  assert.ok(legendTrain.includes('شرح كيميائي حيوي'));
  assert.ok(legendTrain.includes('ملاحظة FeS'));

  const fbExam = renderToStaticMarkup(
    React.createElement(InstantChoiceFeedback, {
      mode: 'exam',
      tone: 'warn',
      message: 'راجع لون الأنبوب',
    })
  );
  assert.equal(fbExam, '');

  const fbTrain = renderToStaticMarkup(
    React.createElement(InstantChoiceFeedback, {
      mode: 'training',
      tone: 'ok',
      message: 'صحيح — حلقة حمراء',
    })
  );
  assert.ok(fbTrain.includes('صحيح — حلقة حمراء'));

  const matrixExam = renderToStaticMarkup(
    React.createElement(ProfileMatchMatrix, {
      mode: 'exam',
      columns: [{ key: 'I', label: 'I', recordedValue: '+' }],
      rows: [{ id: 'e_coli', name: 'E. coli', expectedValues: { I: '+' } }],
      defaultOpen: true,
    })
  );
  assert.equal(matrixExam, '');

  const matrixTrain = renderToStaticMarkup(
    React.createElement(ProfileMatchMatrix, {
      mode: 'training',
      columns: [{ key: 'I', label: 'I', recordedValue: '+' }],
      rows: [
        { id: 'e_coli', name: 'E. coli', expectedValues: { I: '+' } },
        { id: 'salmonella', name: 'S. enterica', expectedValues: { I: '-' } },
      ],
      defaultOpen: true,
    })
  );
  assert.ok(matrixTrain.includes('E. coli'));
  assert.ok(matrixTrain.includes('S. enterica'));
  assert.ok(matrixTrain.includes('✓'));
  assert.ok(matrixTrain.includes('✗'));
});

test('ImvicTsiScene3Reading renders TrainingCoachKit in training mode and hides all coaching in exam mode', () => {
  const s = {
    ...createInitialImvicTsiState('salmonella'),
    scene: 'reading' as const,
    inspectedTube: 'tsi' as const,
  };
  const noop = () => {};

  const trainHtml = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ImvicTsiScene3Reading, {
        state: s,
        isExamMode: false,
        onInspectTube: noop,
        onRecordImvic: noop,
        onRecordTsiSlantButt: noop,
        onRecordTsiGas: noop,
        onRecordTsiH2s: noop,
        onSelectOrganism: noop,
        onSubmitVerdict: noop,
      })
    )
  );
  assert.ok(trainHtml.includes('data-testid="imvic-visual-legend"'));
  assert.ok(trainHtml.includes('data-testid="imvic-profile-matrix"'));
  assert.ok(trainHtml.includes('K/K'));
  assert.ok(trainHtml.includes('K/A'));
  assert.ok(trainHtml.includes('A/A'));
  assert.ok(trainHtml.includes('ENT-65-208'));

  const examHtml = renderToStaticMarkup(
    React.createElement(
      I18nProvider,
      null,
      React.createElement(ImvicTsiScene3Reading, {
        state: s,
        isExamMode: true,
        onInspectTube: noop,
        onRecordImvic: noop,
        onRecordTsiSlantButt: noop,
        onRecordTsiGas: noop,
        onRecordTsiH2s: noop,
        onSelectOrganism: noop,
        onSubmitVerdict: noop,
      })
    )
  );
  assert.ok(!examHtml.includes('data-testid="imvic-visual-legend"'));
  assert.ok(!examHtml.includes('data-testid="imvic-profile-matrix"'));
  assert.ok(!examHtml.includes('data-testid="imvic-instant-feedback"'));
  assert.ok(!examHtml.includes('ملاحظة هامة'));
  assert.ok(!examHtml.includes('أحمر قلوي'));
  assert.ok(!examHtml.includes('قعر حمضي'));
});

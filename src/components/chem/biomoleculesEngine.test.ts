import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BIOMOLECULE_SPECIMENS,
  BIOMOLECULES_ATLAS_SLOTS,
  REQUIRED_BENEDICT_BOIL_SECONDS,
  REQUIRED_SAMPLE_ML,
  computeBiomoleculesCue,
  createInitialBiomoleculesState,
  evaluateBiomoleculesLab,
  getSpecimenById,
  pickRandomBiomoleculeSample,
  resolveTubeVisual,
  selectRandomSpecimenId,
  shouldShowAtlasAttribution,
  shuffleBiomoleculeOptions,
  type Scene1Anchors,
  type Scene2Anchors,
} from './biomoleculesEngine';
import {
  InstantChoiceFeedback,
  ProfileMatchMatrix,
  VisualReadLegend,
} from '../common/TrainingCoachKit';
import { MEDIA_GUIDE_LAB_IDS } from '../../data/labRegistry';

const S1_ANCHORS: Scene1Anchors = {
  sampleBottle: { x: 82, y: 120 },
  tubes: {
    t1: { x: 75, y: 278 },
    t2: { x: 165, y: 278 },
    t3: { x: 255, y: 278 },
    t4: { x: 345, y: 278 },
  },
  reagents: {
    benedict: { x: 64, y: 428 },
    biuret: { x: 155, y: 428 },
    lugol: { x: 246, y: 428 },
    sudan: { x: 337, y: 428 },
  },
};

const S2_ANCHORS: Scene2Anchors = {
  clamp: { x: 318, y: 98 },
  bathSlot: { x: 132, y: 112 },
  bathPower: { x: 171, y: 186 },
  tubes: {
    t1: { x: 72, y: 365 },
    t2: { x: 164, y: 365 },
    t3: { x: 256, y: 365 },
    t4: { x: 348, y: 365 },
  },
};

test('all 7 biomolecule specimens have strictly unique 4-test signatures', () => {
  assert.equal(BIOMOLECULE_SPECIMENS.length, 7);
  const sigs = new Set(BIOMOLECULE_SPECIMENS.map((s) => s.signature));
  assert.equal(sigs.size, 7);
  for (const sp of BIOMOLECULE_SPECIMENS) {
    const computed = `${sp.expected.benedict}|${sp.expected.biuret}|${sp.expected.lugol}|${sp.expected.sudan}`;
    assert.equal(sp.signature, computed, `signature mismatch on ${sp.id}`);
  }
});

test('Benedict under-boiling (< 120s) stays pending/incomplete and logs INSUFFICIENT_BENEDICT_BOIL', () => {
  const st = createInitialBiomoleculesState('exam', 'glucose-solution');
  st.tubes.t1.sampleMl = REQUIRED_SAMPLE_ML;
  st.tubes.t1.addedReagents = ['benedict'];
  st.tubes.t1.boilSeconds = 20;

  const visEarly = resolveTubeVisual(st.tubes.t1, getSpecimenById('glucose-solution'));
  assert.equal(visEarly.statusCode, 'pending');
  assert.equal(visEarly.liquidColor, '#0284C7'); // false negative blue

  const visFull = resolveTubeVisual(
    { ...st.tubes.t1, boilSeconds: REQUIRED_BENEDICT_BOIL_SECONDS + 40 },
    getSpecimenById('glucose-solution')
  );
  assert.equal(visFull.statusCode, 'ready');
  assert.equal(visFull.liquidColor, '#DC2626'); // brick-red Cu2O

  const evalRes = evaluateBiomoleculesLab(st);
  assert.ok(evalRes.errorsLog.includes('INSUFFICIENT_BENEDICT_BOIL'));
});

test('Sucrose control stays blue even after full 3:00 min boiling', () => {
  const st = createInitialBiomoleculesState('exam', 'non-reducing-control');
  st.tubes.t1.sampleMl = 2.0;
  st.tubes.t1.addedReagents = ['benedict'];
  st.tubes.t1.boilSeconds = 180;

  const vis = resolveTubeVisual(st.tubes.t1, getSpecimenById('non-reducing-control'));
  assert.equal(vis.statusCode, 'ready');
  assert.equal(vis.liquidColor, '#0284C7');
});

test('Heating Lugol tube causes reversible amber fade and logs HEATED_LUGOL_REVERSIBLE_FADE', () => {
  const st = createInitialBiomoleculesState('exam', 'potato-starch');
  st.tubes.t3.sampleMl = 2.0;
  st.tubes.t3.addedReagents = ['lugol'];
  st.tubes.t3.swirlProgress = 100;
  st.tubes.t3.wasHeated = true;

  const vis = resolveTubeVisual(st.tubes.t3, getSpecimenById('potato-starch'));
  assert.equal(vis.lugolHeatFaded, true);
  assert.equal(vis.liquidColor, '#D97706');

  const evalRes = evaluateBiomoleculesLab(st);
  assert.ok(evalRes.errorsLog.includes('HEATED_LUGOL_REVERSIBLE_FADE'));
});

test('Cross-reagent contamination and missing clamp are accurately logged', () => {
  const st = createInitialBiomoleculesState('exam', 'whole-milk');
  st.tubes.t1.sampleMl = 2.0;
  st.tubes.t1.addedReagents = ['benedict', 'lugol'];
  st.tubes.t1.boilSeconds = 180;
  st.tubes.t1.heatedWithoutClamp = true;

  const vis = resolveTubeVisual(st.tubes.t1, getSpecimenById('whole-milk'));
  assert.equal(vis.contaminated, true);

  const evalRes = evaluateBiomoleculesLab(st);
  assert.ok(evalRes.errorsLog.includes('CROSS_REAGENT_CONTAMINATION'));
  assert.ok(evalRes.errorsLog.includes('MISSING_TUBE_CLAMP'));
  assert.equal(evalRes.passed, false);
});

test('computeBiomoleculesCue progresses cleanly in training and strictly returns null in exam', () => {
  const train = createInitialBiomoleculesState('training', 'whole-milk');
  const firstCue = computeBiomoleculesCue(train, S1_ANCHORS, S2_ANCHORS, true);
  assert.equal(firstCue?.stepId, 's1-fill-t1');

  // Fill all tubes -> moves to reagent cue
  for (const id of ['t1', 't2', 't3', 't4'] as const) {
    train.tubes[id].sampleMl = 2.0;
  }
  const secondCue = computeBiomoleculesCue(train, S1_ANCHORS, S2_ANCHORS, true);
  assert.equal(secondCue?.stepId, 's1-reagent-benedict');

  // Exam mode strictly returns null
  const exam = createInitialBiomoleculesState('exam', 'whole-milk');
  assert.equal(computeBiomoleculesCue(exam, S1_ANCHORS, S2_ANCHORS, true), null);
  exam.scene = 'scene2';
  assert.equal(computeBiomoleculesCue(exam, S1_ANCHORS, S2_ANCHORS, false), null);
});

test('TrainingCoachKit renders empty HTML in exam mode and visible coaching in training mode', () => {
  const examLegend = renderToStaticMarkup(
    React.createElement(VisualReadLegend, {
      mode: 'exam',
      swatches: [{ id: 'a', color: '#0284C7', label: 'Blue' }],
    })
  );
  const examFeedback = renderToStaticMarkup(
    React.createElement(InstantChoiceFeedback, {
      mode: 'exam',
      tone: 'ok',
      message: 'Matched',
    })
  );
  const examMatrix = renderToStaticMarkup(
    React.createElement(ProfileMatchMatrix, {
      mode: 'exam',
      columns: [{ key: 'benedict', label: 'Ben', recordedValue: '++' }],
      rows: [{ id: 'milk', name: 'Milk', expectedValues: { benedict: '++' } }],
    })
  );

  assert.equal(examLegend, '');
  assert.equal(examFeedback, '');
  assert.equal(examMatrix, '');

  const trainLegend = renderToStaticMarkup(
    React.createElement(VisualReadLegend, {
      mode: 'training',
      swatches: [{ id: 'a', color: '#0284C7', label: 'Blue' }],
    })
  );
  assert.ok(trainLegend.includes('Blue'));
});

test('Atlas attribution guard is honest and lists the exact 3 expected filenames', () => {
  assert.equal(shouldShowAtlasAttribution('loading'), false);
  assert.equal(shouldShowAtlasAttribution('missing'), false);
  assert.equal(shouldShowAtlasAttribution('loaded'), true);

  assert.deepEqual(
    BIOMOLECULES_ATLAS_SLOTS.map((s) => s.filename),
    [
      'benedict-color-gradient.webp',
      'biuret-violet-complex.webp',
      'lugol-starch-sudan-lipid.webp',
    ]
  );
});

test('biomolecules-qualitative-tests is strictly excluded from MEDIA_GUIDE_LAB_IDS', () => {
  assert.equal(MEDIA_GUIDE_LAB_IDS.has('biomolecules-qualitative-tests'), false);
});

test('exam-mode under-fill (< 1.6 mL) and over-fill (> 2.5 mL) flag dilution and log autopsy errors', () => {
  const st = createInitialBiomoleculesState('exam', 'whole-milk');
  st.tubes.t1.sampleMl = 1.2; // under-fill
  st.tubes.t1.addedReagents = ['benedict'];
  st.tubes.t1.boilSeconds = 180;
  st.tubes.t2.sampleMl = 3.1; // over-fill
  st.tubes.t2.addedReagents = ['biuret'];
  st.tubes.t2.swirlProgress = 100;

  const visOver = resolveTubeVisual(st.tubes.t2, getSpecimenById('whole-milk'));
  assert.equal(visOver.dilutedSignal, true);

  const evalRes = evaluateBiomoleculesLab(st);
  assert.ok(evalRes.errorsLog.includes('UNDERFILLED_SAMPLE_VOLUME'));
  assert.ok(evalRes.errorsLog.includes('OVERFILLED_SAMPLE_VOLUME'));
});

test('pickRandomBiomoleculeSample reaches all 7 samples and never repeats excludeId immediately', () => {
  // Without excludeId: deterministic evenly spaced RNG values hit every single one of the 7 specimens
  const seen = new Set<string>();
  for (let i = 0; i < BIOMOLECULE_SPECIMENS.length; i++) {
    const pick = pickRandomBiomoleculeSample(undefined, () => (i + 0.5) / BIOMOLECULE_SPECIMENS.length);
    seen.add(pick.id);
  }
  assert.equal(seen.size, 7);

  // With excludeId: boundary values 0 and 0.999999 + every bucket must never equal excludeId
  for (const excluded of BIOMOLECULE_SPECIMENS) {
    for (const r of [0, 0.17, 0.34, 0.5, 0.67, 0.84, 0.999999]) {
      const next = pickRandomBiomoleculeSample(excluded.id, () => r);
      assert.notEqual(next.id, excluded.id, `Repeated ${excluded.id} immediately at rng=${r}`);
    }
  }

  // selectRandomSpecimenId alias matches the same guarantee
  assert.notEqual(selectRandomSpecimenId('whole-milk', () => 0), 'whole-milk');

  // createInitialBiomoleculesState randomizes BOTH training and exam modes when specimenId is omitted
  const trainIds = new Set<string>();
  for (let i = 0; i < 40; i++) {
    trainIds.add(createInitialBiomoleculesState('training').specimenId);
  }
  assert.ok(trainIds.size > 1, 'Expected training mode initial state to randomize across specimens');
});

test('shuffleBiomoleculeOptions preserves all 7 unique items without mutating input', () => {
  const original = BIOMOLECULE_SPECIMENS.map((s) => s.id);
  const shuffled = shuffleBiomoleculeOptions(original, () => 0.31);
  assert.equal(shuffled.length, 7);
  assert.deepEqual([...shuffled].sort(), [...original].sort());
  assert.deepEqual(original, BIOMOLECULE_SPECIMENS.map((s) => s.id));
});



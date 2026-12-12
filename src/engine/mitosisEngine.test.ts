import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MITOSIS_PHASES,
  MITOSIS_SPECIMENS,
  getMitosisSpecimen,
} from '../data/mitosisSpecimens';
import {
  classifyRootCutPosition,
  classifySquashPressure,
  computeMitosisFocusSharpness,
  computeMitosisTagSummary,
  createInitialMitosisMicroscopeState,
  createInitialMitosisPrep,
  evaluateMitosisLab,
  generateMitosisCellField,
  isMitosisSlideReadyForMicroscope,
} from './mitosisEngine';

test('all 3 biological specimens and 5 mitosis phases have complete bilingual data and micrographs', () => {
  assert.equal(MITOSIS_SPECIMENS.length, 3);
  assert.equal(MITOSIS_PHASES.length, 5);
  for (const spec of MITOSIS_SPECIMENS) {
    assert.ok(spec.name.ar.length > 0 && spec.name.en.length > 0);
    assert.ok(spec.stainName.ar.length > 0 && spec.stainName.en.length > 0);
    assert.equal(spec.micrographs.length, 4);
    for (const ref of spec.micrographs) {
      assert.match(ref.imageUrl, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);
      assert.ok(ref.caption.ar.length > 0 && ref.caption.en.length > 0);
    }
  }
  assert.equal(getMitosisSpecimen('onion-root').kind, 'plant');
  assert.equal(getMitosisSpecimen('whitefish-blastula').kind, 'animal');
  assert.equal(getMitosisSpecimen('vicia-faba').kind, 'plant');
});

test('scalpel cut classification and squash pressure gauge boundaries are exact', () => {
  assert.equal(classifyRootCutPosition(1.5), 'apical-meristem');
  assert.equal(classifyRootCutPosition(2.2), 'apical-meristem');
  assert.equal(classifyRootCutPosition(3.4), 'elongation-zone');

  assert.equal(classifySquashPressure(0), 'none');
  assert.equal(classifySquashPressure(30), 'under');
  assert.equal(classifySquashPressure(60), 'optimal');
  assert.equal(classifySquashPressure(88), 'crushed');
});

test('cell field reflects prep mistakes: elongation zone lowers mitotic density, HCl skip clumps, crushed ruptures, flat coverslip adds bubbles', () => {
  const optimalPrep = {
    ...createInitialMitosisPrep('onion-root'),
    cutZone: 'apical-meristem' as const,
    cutMm: 1.5,
    hclApplied: true,
    rinsed: true,
    stainApplied: true,
    coverslipPlaced: true,
    coverslipAngleOk: true,
    squashPressurePct: 62,
    squashQuality: 'optimal' as const,
  };
  const optField = generateMitosisCellField(optimalPrep);
  const optMitotic = optField.cells.filter((c) => c.truePhase !== 'interphase').length;
  assert.equal(optField.cells.length, 25);
  assert.equal(optField.bubbles.length, 0);
  assert.ok(optField.cells.every((c) => !c.ruptured && c.clumpShiftX === 0));

  const elongationField = generateMitosisCellField({
    ...optimalPrep,
    cutZone: 'elongation-zone',
    cutMm: 4.1,
  });
  const elongMitotic = elongationField.cells.filter(
    (c) => c.truePhase !== 'interphase'
  ).length;
  assert.ok(elongMitotic < optMitotic, 'Elongation zone must have fewer dividing cells');

  const clumpedField = generateMitosisCellField({
    ...optimalPrep,
    hclApplied: false,
  });
  assert.ok(clumpedField.cells.some((c) => c.clumpShiftX !== 0));

  const crushedField = generateMitosisCellField({
    ...optimalPrep,
    squashQuality: 'crushed',
    squashPressurePct: 92,
  });
  assert.ok(crushedField.cells.some((c) => c.ruptured));

  const bubbleField = generateMitosisCellField({
    ...createInitialMitosisPrep('whitefish-blastula'),
    sectionMounted: true,
    stainApplied: true,
    rinsed: true,
    coverslipPlaced: true,
    coverslipAngleOk: false,
  });
  assert.ok(bubbleField.bubbles.length > 0);
});

test('Mitotic Index formula and full textbook evaluation score 100% across all 5 phases', () => {
  const prep = {
    ...createInitialMitosisPrep('vicia-faba'),
    cutZone: 'apical-meristem' as const,
    cutMm: 1.4,
    hclApplied: true,
    rinsed: true,
    stainApplied: true,
    coverslipPlaced: true,
    coverslipAngleOk: true,
    squashPressurePct: 58,
    squashQuality: 'optimal' as const,
  };
  assert.equal(isMitosisSlideReadyForMicroscope(prep), true);

  const { cells } = generateMitosisCellField(prep);
  const microscope = {
    ...createInitialMitosisMicroscopeState(),
    powerOn: true,
    slideMounted: true,
    objective: 40 as const,
    visitedObjectives: [4, 10, 40] as Array<4 | 10 | 40 | 100>,
    coarseFocus: 68,
    fineFocus: 50,
  };
  assert.equal(computeMitosisFocusSharpness(microscope), 100);

  // Tag one exact example of each of the 5 phases (4 mitotic / 5 total = 80.0%)
  const tags: Record<string, 'interphase' | 'prophase' | 'metaphase' | 'anaphase' | 'telophase'> = {};
  for (const phase of ['interphase', 'prophase', 'metaphase', 'anaphase', 'telophase'] as const) {
    const match = cells.find((c) => c.truePhase === phase);
    assert.ok(match, `Field must include at least one ${phase} cell`);
    tags[match.id] = phase;
  }

  const summary = computeMitosisTagSummary(cells, tags);
  assert.equal(summary.totalTagged, 5);
  assert.equal(summary.correctCount, 5);
  assert.equal(summary.mitoticCount, 4);
  assert.equal(summary.mitoticIndexPct, 80);
  assert.equal(summary.phasesCoveredCount, 5);

  const report = evaluateMitosisLab(prep, microscope, cells, tags);
  assert.equal(report.prepScore, 100);
  assert.equal(report.microscopeScore, 100);
  assert.equal(report.identificationAccuracy, 100);
  assert.equal(report.overallScore, 100);
  assert.equal(report.passed, true);
});

test('evaluateMitosisLab penalizes skipped HCl, skipped stain, crushed squash, and wrong tags with bilingual diagnostics', () => {
  const prep = {
    ...createInitialMitosisPrep('onion-root'),
    cutZone: 'elongation-zone' as const,
    cutMm: 4.0,
    hclApplied: false,
    rinsed: false,
    stainApplied: false,
    coverslipPlaced: true,
    coverslipAngleOk: true,
    squashPressurePct: 95,
    squashQuality: 'crushed' as const,
  };
  const { cells } = generateMitosisCellField(prep);
  const microscope = {
    ...createInitialMitosisMicroscopeState(),
    powerOn: true,
    slideMounted: true,
    objective: 10 as const,
    coarseFocus: 20,
  };
  const wrongTags: Record<string, 'interphase'> = {
    [cells.find((c) => c.truePhase === 'metaphase')!.id]: 'interphase',
  };
  const report = evaluateMitosisLab(prep, microscope, cells, wrongTags);
  assert.equal(report.passed, false);
  assert.ok(report.prepScore <= 20);
  assert.equal(report.identificationAccuracy, 0);
  assert.ok(report.diagnoses.length >= 4);
});

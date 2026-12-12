import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeQuadrantBacterialLoad,
  detectAgarGouging,
  evaluateMissionRun,
  generateColoniesAlongStrokes,
  getBiochemicalGrowthProfile,
  getQuadrantFromPoint,
  isInsideDish,
  parseInitialUrlParams,
} from './streakEngine';
import { getMissionById } from '../data/missions';
import { AsepticLog, QuadrantNumber, StreakStroke, StrokePoint } from '../types/lab';

function makeZigzagStroke(
  quadrant: QuadrantNumber,
  load: number,
  sterilized: boolean,
  hasInoculum = true
): StreakStroke {
  const xSign = quadrant === 1 || quadrant === 4 ? -1 : 1;
  const ySign = quadrant === 1 || quadrant === 2 ? -1 : 1;

  const points: StrokePoint[] = [];
  for (let i = 0; i <= 14; i++) {
    const progress = i / 14;
    const x = xSign * (0.12 + progress * 0.52);
    const y = ySign * (0.14 + (i % 2 === 0 ? 0.08 : 0.44));
    points.push({ x, y, t: i * 80 });
  }

  return {
    id: `stroke-q${quadrant}`,
    quadrant,
    tool: 'loop',
    points,
    bacterialLoad: load,
    sterilizedBeforeQuadrant: sterilized,
    gouged: false,
    hasInoculum,
  };
}

test('quadrant detection maps normalized Petri coordinates clockwise Q1..Q4', () => {
  assert.equal(getQuadrantFromPoint(-0.4, -0.4), 1);
  assert.equal(getQuadrantFromPoint(0.4, -0.4), 2);
  assert.equal(getQuadrantFromPoint(0.4, 0.4), 3);
  assert.equal(getQuadrantFromPoint(-0.4, 0.4), 4);
  assert.equal(isInsideDish(0.5, 0.5), true);
  assert.equal(isInsideDish(0.95, 0.95), false);
});

test('sterilizing between quadrants dilutes bacterial load exponentially', () => {
  const fullSterile: Record<QuadrantNumber, boolean> = {
    1: true,
    2: true,
    3: true,
    4: true,
  };
  const noSterile: Record<QuadrantNumber, boolean> = {
    1: true,
    2: false,
    3: false,
    4: false,
  };

  const q1 = computeQuadrantBacterialLoad(1, fullSterile, true);
  const q4Sterile = computeQuadrantBacterialLoad(4, fullSterile, true);
  const q4Unsterile = computeQuadrantBacterialLoad(4, noSterile, true);

  assert.equal(q1, 1);
  assert.ok(q4Sterile < 0.15, `Expected diluted Q4 load < 0.15, got ${q4Sterile}`);
  assert.ok(q4Unsterile > 0.65, `Expected unsterile Q4 load > 0.65, got ${q4Unsterile}`);
});

test('agar gouging detects erratic high-speed zigzagging but allows smooth strokes', () => {
  const smooth: StrokePoint[] = Array.from({ length: 12 }, (_, i) => ({
    x: -0.6 + i * 0.04,
    y: -0.3 + Math.sin(i * 0.5) * 0.05,
    t: i * 90,
  }));
  assert.equal(detectAgarGouging(smooth), false);

  const erratic: StrokePoint[] = Array.from({ length: 14 }, (_, i) => ({
    x: i % 2 === 0 ? -0.6 : -0.1,
    y: i % 2 === 0 ? -0.5 : -0.1,
    t: i * 10,
  }));
  assert.equal(detectAgarGouging(erratic), true);
});

test('biochemical matrix models S. aureus on MSA, E. coli on MacConkey, and inhibition accurately', () => {
  const staphOnMsa = getBiochemicalGrowthProfile('staph-aureus-mixed', 'msa');
  assert.equal(staphOnMsa.canGrow, true);
  assert.equal(staphOnMsa.isDifferentialSuccess, true);
  assert.ok(staphOnMsa.species[0].haloColor?.includes('253, 224, 71'));

  const ecoliOnMsa = getBiochemicalGrowthProfile('ecoli-salmonella-mixed', 'msa');
  assert.equal(ecoliOnMsa.canGrow, false);
  assert.equal(ecoliOnMsa.inhibitedReason, 'high-salt');

  const staphOnMac = getBiochemicalGrowthProfile('staph-aureus-mixed', 'macconkey');
  assert.equal(staphOnMac.canGrow, false);
  assert.equal(staphOnMac.inhibitedReason, 'bile-salts');

  const ecoliOnMac = getBiochemicalGrowthProfile('ecoli-salmonella-mixed', 'macconkey');
  assert.equal(ecoliOnMac.canGrow, true);
  assert.equal(ecoliOnMac.isDifferentialSuccess, true);
  assert.equal(ecoliOnMac.species.length, 2);
});

test('proper 4-quadrant sterilization yields isolated colonies in Q4 and passes mission', () => {
  const mission = getMissionById('micro-streak-msa')!;
  const sterilizedMap: Record<QuadrantNumber, boolean> = {
    1: true,
    2: true,
    3: true,
    4: true,
  };

  const strokes: StreakStroke[] = ([1, 2, 3, 4] as QuadrantNumber[]).map((q) =>
    makeZigzagStroke(q, computeQuadrantBacterialLoad(q, sterilizedMap, true), true)
  );

  const asepticLog: AsepticLog = {
    loopSterilizations: 4,
    sizzleIncidents: 0,
    unsterileDips: 0,
    gougeCount: 0,
    swabDisposedProperly: true,
    tubeFlamedProperly: true,
    plateEdgeCooled: true,
    inoculumPicked: true,
    sterilizedBetweenQuadrants: sterilizedMap,
  };

  const result = evaluateMissionRun({
    mission,
    selectedSource: 'master-plate',
    selectedMedium: 'msa',
    strokes,
    asepticLog,
    incubation: { temperatureC: 37, durationHours: 24, inverted: true },
  });

  assert.equal(result.passed, true);
  assert.equal(result.outcomeCode, 'success-isolated');
  assert.ok(result.isolatedColonyCount >= 3);
  assert.ok(result.overallScore >= 85);
});

test('forgetting to sterilize between quadrants results in overcrowded lawn failure', () => {
  const mission = getMissionById('micro-streak-tsa')!;
  const unsterileMap: Record<QuadrantNumber, boolean> = {
    1: true,
    2: false,
    3: false,
    4: false,
  };

  const strokes: StreakStroke[] = ([1, 2, 3, 4] as QuadrantNumber[]).map((q) =>
    makeZigzagStroke(q, computeQuadrantBacterialLoad(q, unsterileMap, true), q === 1)
  );

  const asepticLog: AsepticLog = {
    loopSterilizations: 1,
    sizzleIncidents: 0,
    unsterileDips: 0,
    gougeCount: 0,
    swabDisposedProperly: true,
    tubeFlamedProperly: true,
    plateEdgeCooled: true,
    inoculumPicked: true,
    sterilizedBetweenQuadrants: unsterileMap,
  };

  const result = evaluateMissionRun({
    mission,
    selectedSource: 'tsb-broth',
    selectedMedium: 'tsa',
    strokes,
    asepticLog,
    incubation: { temperatureC: 37, durationHours: 24, inverted: true },
  });

  assert.equal(result.passed, false);
  assert.equal(result.outcomeCode, 'fail-overcrowded');
});

test('plating E. coli swab on MSA yields zero growth due to 7.5% NaCl inhibition', () => {
  const mission = getMissionById('micro-streak-mac')!;
  const sterilizedMap: Record<QuadrantNumber, boolean> = {
    1: true,
    2: true,
    3: true,
    4: true,
  };
  const strokes = ([1, 2, 3, 4] as QuadrantNumber[]).map((q) =>
    makeZigzagStroke(q, computeQuadrantBacterialLoad(q, sterilizedMap, true), true)
  );

  const colonies = generateColoniesAlongStrokes(
    strokes,
    'ecoli-salmonella-mixed',
    'msa',
    { temperatureC: 37, durationHours: 24, inverted: true }
  );
  assert.equal(colonies.length, 0);

  const result = evaluateMissionRun({
    mission,
    selectedSource: 'clinical-swab',
    selectedMedium: 'msa',
    strokes,
    asepticLog: {
      loopSterilizations: 3,
      sizzleIncidents: 0,
      unsterileDips: 0,
      gougeCount: 0,
      swabDisposedProperly: true,
      tubeFlamedProperly: true,
      plateEdgeCooled: true,
      inoculumPicked: true,
      sterilizedBetweenQuadrants: sterilizedMap,
    },
    incubation: { temperatureC: 37, durationHours: 24, inverted: true },
  });

  assert.equal(result.passed, false);
  assert.equal(result.outcomeCode, 'fail-inhibited-medium');
});

test('fungal isolation on SDA succeeds at 28C/96h with mold-fuzzy morphology and fails at bacterial 37C/24h', () => {
  const mission = getMissionById('micro-streak-sda-fungus')!;
  const sterilizedMap: Record<QuadrantNumber, boolean> = {
    1: true,
    2: true,
    3: true,
    4: true,
  };
  const strokes = ([1, 2, 3, 4] as QuadrantNumber[]).map((q) =>
    makeZigzagStroke(q, computeQuadrantBacterialLoad(q, sterilizedMap, true), true)
  );
  const cleanLog: AsepticLog = {
    loopSterilizations: 5,
    sizzleIncidents: 0,
    unsterileDips: 0,
    gougeCount: 0,
    swabDisposedProperly: true,
    tubeFlamedProperly: true,
    tubeNeckFlamedBefore: true,
    tubeNeckFlamedAfter: true,
    tubeRecapped: true,
    masterLidContaminated: false,
    targetLidClosed: true,
    plateInvertedBeforeIncubation: true,
    finalLoopSterilized: true,
    disinfectedBench: true,
    plateEdgeCooled: true,
    inoculumPicked: true,
    sterilizedBetweenQuadrants: sterilizedMap,
  };

  const goodRun = evaluateMissionRun({
    mission,
    selectedSource: 'slant-agar',
    selectedMedium: 'sda',
    strokes,
    asepticLog: cleanLog,
    incubation: { temperatureC: 28, durationHours: 96, inverted: true },
    mode: 'exam',
  });

  assert.equal(goodRun.passed, true);
  assert.equal(goodRun.outcomeCode, 'success-isolated');
  assert.equal(goodRun.mistakes.length, 0);
  assert.ok(goodRun.colonies.length > 0);
  assert.equal(goodRun.colonies[0].appearance.morphology, 'mold-fuzzy');

  // Incubating mold at bacterial 42C or too short (<24h) yields zero growth
  const lethalRun = evaluateMissionRun({
    mission,
    selectedSource: 'slant-agar',
    selectedMedium: 'sda',
    strokes,
    asepticLog: cleanLog,
    incubation: { temperatureC: 42, durationHours: 24, inverted: true },
    mode: 'exam',
  });
  assert.equal(lethalRun.passed, false);
  assert.equal(lethalRun.outcomeCode, 'fail-wrong-temp');
  assert.equal(lethalRun.colonies.length, 0);
  assert.ok(lethalRun.mistakes.some((m) => m.code === 'wrongIncubation'));
});

test('Practical Exam mode grades mistakes with real-lab reasons and enforces passScore', () => {
  const mission = getMissionById('micro-streak-msa')!;
  const sterilizedMap: Record<QuadrantNumber, boolean> = {
    1: true,
    2: true,
    3: true,
    4: true,
  };
  const strokes = ([1, 2, 3, 4] as QuadrantNumber[]).map((q) =>
    makeZigzagStroke(q, computeQuadrantBacterialLoad(q, sterilizedMap, true), true)
  );

  const sloppyLog: AsepticLog = {
    loopSterilizations: 4,
    sizzleIncidents: 1,
    unsterileDips: 1,
    gougeCount: 1,
    swabDisposedProperly: true,
    tubeFlamedProperly: true,
    masterLidContaminated: true,
    targetLidClosed: false,
    plateInvertedBeforeIncubation: false,
    finalLoopSterilized: false,
    disinfectedBench: false,
    plateEdgeCooled: false,
    inoculumPicked: true,
    sterilizedBetweenQuadrants: sterilizedMap,
  };

  const examResult = evaluateMissionRun({
    mission,
    selectedSource: 'master-plate',
    selectedMedium: 'msa',
    strokes,
    asepticLog: sloppyLog,
    incubation: { temperatureC: 37, durationHours: 24, inverted: false },
    mode: 'exam',
  });

  assert.equal(examResult.mode, 'exam');
  assert.equal(examResult.passed, false);
  assert.ok(examResult.overallScore < examResult.passScore);
  const codes = new Set(examResult.mistakes.map((m) => m.code));
  assert.ok(codes.has('unsterileStart'));
  assert.ok(codes.has('hotLoopSizzle'));
  assert.ok(codes.has('masterLidOnBench'));
  assert.ok(codes.has('uprightIncubation'));
  assert.ok(codes.has('missedFinalLoopFlame'));
  assert.ok(codes.has('missedBenchDisinfect'));
  for (const m of examResult.mistakes) {
    assert.ok(m.whyItMatters.ar.length > 10 && m.whyItMatters.en.length > 10);
    assert.ok(m.correctStep.ar.length > 10 && m.correctStep.en.length > 10);
  }
});

test('URL deep-link parameter parser handles mission, lang, mode, autostart, and skip_ppe', () => {
  const parsed = parseInitialUrlParams(
    '?mission=micro-streak-msa&lang=en&mode=exam&skip_ppe=1'
  );
  assert.equal(parsed.missionId, 'micro-streak-msa');
  assert.equal(parsed.lang, 'en');
  assert.equal(parsed.mode, 'exam');
  assert.equal(parsed.skipPpe, true);
  assert.equal(parsed.autostart, false);

  const auto = parseInitialUrlParams('?autostart=1');
  assert.equal(auto.autostart, true);
  assert.equal(auto.missionId, null);
  assert.equal(auto.mode, null);
  assert.equal(auto.skipPpe, false);
});

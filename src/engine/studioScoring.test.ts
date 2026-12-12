import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMicrobiologyComparison,
  computeHplcAccuracyScore,
  resolveHplcStudioBackAction,
} from './studioScoring';
import {
  createInitialFirstPersonHplcState,
  evaluateFirstPersonHplc,
} from './hplcBenchEngine';
import { MISSIONS } from '../data/missions';
import { EvaluationResult } from '../types/lab';

describe('studioScoring pure helpers', () => {
  it('scores a perfect HPLC run at 100% with all rows in spec', () => {
    const bench = {
      ...createInitialFirstPersonHplcState(),
      balanceTared: true,
      foilPowderMg: 50.0,
      foilTransferredToFlask: true,
      flaskPowderMg: 50.0,
      flaskSolventMl: 100,
      sonicated: true,
      filterFoldStage: 2 as const,
      conePlacedInFunnel: true,
      beakerFiltratePct: 100,
      syringeVolumePct: 100,
      syringeFilterAttached: true,
      vialVolumePct: 100,
      vialFilteredWith045: true,
      vialLoadedInHplc: true,
    };
    const evalRes = evaluateFirstPersonHplc(bench);
    const metrics = computeHplcAccuracyScore(bench, evalRes);

    assert.equal(metrics.accuracyScore, 100);
    assert.equal(metrics.massInSpec, true);
    assert.equal(metrics.sonicatedInSpec, true);
    assert.equal(metrics.filteredInSpec, true);
    assert.equal(metrics.potencyInSpec, true);
  });

  it('penalizes skipped 0.45 µm filtration and overpressure accurately', () => {
    const bench = {
      ...createInitialFirstPersonHplcState(),
      balanceTared: true,
      foilPowderMg: 50.0,
      foilTransferredToFlask: true,
      flaskPowderMg: 50.0,
      flaskSolventMl: 100,
      sonicated: true,
      vialVolumePct: 100,
      vialFilteredWith045: false,
      vialLoadedInHplc: true,
    };
    const evalRes = evaluateFirstPersonHplc(bench);
    const metrics = computeHplcAccuracyScore(bench, evalRes);

    assert.equal(evalRes.overpressureTriggered, true);
    assert.equal(metrics.filteredInSpec, false);
    assert.equal(metrics.potencyInSpec, false);
    assert.equal(metrics.accuracyScore, 55);
  });

  it('resolves HPLC Studio back navigation in strict overlay -> scene -> dashboard order', () => {
    assert.deepEqual(
      resolveHplcStudioBackAction({
        showReportSheet: true,
        labPadOpen: true,
        activeScene: 'hplc',
      }),
      { type: 'close_report' }
    );
    assert.deepEqual(
      resolveHplcStudioBackAction({
        showReportSheet: false,
        labPadOpen: true,
        activeScene: 'prep',
      }),
      { type: 'close_labpad' }
    );
    assert.deepEqual(
      resolveHplcStudioBackAction({
        showReportSheet: false,
        labPadOpen: false,
        activeScene: 'hplc',
      }),
      { type: 'prev_scene', target: 'prep' }
    );
    assert.deepEqual(
      resolveHplcStudioBackAction({
        showReportSheet: false,
        labPadOpen: false,
        activeScene: 'prep',
      }),
      { type: 'prev_scene', target: 'balance' }
    );
    assert.deepEqual(
      resolveHplcStudioBackAction({
        showReportSheet: false,
        labPadOpen: false,
        activeScene: 'balance',
      }),
      { type: 'exit_to_dashboard' }
    );
  });

  it('builds deterministic Target vs. Yours flags for Microbiology results', () => {
    const mission = MISSIONS[0];
    const mockEval: EvaluationResult = {
      overallScore: 94,
      asepticScore: 95,
      dilutionScore: 92,
      mediaScore: 100,
      passed: true,
      passScore: 70,
      mode: 'guided',
      xpEarned: 150,
      colonies: [],
      isolatedColonyCount: 12,
      totalColonyCount: 84,
      outcomeCode: 'success-isolated',
      headline: { ar: 'ممتاز', en: 'Excellent' },
      diagnosis: { ar: 'عزل ناجح', en: 'Successful isolation' },
      mistakes: [],
      feedbackItems: [],
    };

    const summary = buildMicrobiologyComparison(
      mission,
      mission.expectedMedium ?? 'tsa',
      mockEval,
      {
        temperatureC: mission.optimalTempC ?? 37,
        durationHours: mission.optimalHours ?? 24,
        inverted: true,
      }
    );

    assert.equal(summary.mediumInSpec, true);
    assert.equal(summary.isolationInSpec, true);
    assert.equal(summary.asepticInSpec, true);
    assert.equal(summary.incubationInSpec, true);
    assert.equal(summary.quadrantsDone, 4);
  });
});

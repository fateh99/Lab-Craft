import {
  FirstPersonHplcState,
  HplcEvaluationResult,
} from './hplcBenchEngine';
import {
  HPLC_IDEAL_WEIGHT_MAX_MG,
  HPLC_IDEAL_WEIGHT_MIN_MG,
  HPLC_TARGET_WEIGHT_MG,
} from './hplcEngine';
import {
  CultureMediumId,
  EvaluationResult,
  IncubationParams,
  MissionDefinition,
} from '../types/lab';
import { getMediumSpec } from '../data/missions';

export type HplcStudioSceneId = 'balance' | 'prep' | 'hplc';

export interface HplcStudioMetrics {
  accuracyScore: number;
  recordedMassMg: number;
  massInSpec: boolean;
  sonicatedInSpec: boolean;
  filteredInSpec: boolean;
  columnInSpec: boolean;
  potencyInSpec: boolean;
}

/**
 * Computes a calibrated 0–100% accuracy score and per-row Target vs. Yours
 * pass flags for the unified HPLC Single-Hero Studio Result Overlay.
 */
export function computeHplcAccuracyScore(
  bench: FirstPersonHplcState,
  evaluation: HplcEvaluationResult
): HplcStudioMetrics {
  const recordedMassMg =
    bench.flaskPowderMg > 0 ? bench.flaskPowderMg : bench.foilPowderMg;
  const massError = Math.abs(recordedMassMg - HPLC_TARGET_WEIGHT_MG);
  const massInSpec =
    recordedMassMg >= HPLC_IDEAL_WEIGHT_MIN_MG &&
    recordedMassMg <= HPLC_IDEAL_WEIGHT_MAX_MG;
  const sonicatedInSpec = bench.sonicated;
  const filteredInSpec = bench.vialFilteredWith045;
  const columnInSpec = !evaluation.columnMismatch;
  const potencyInSpec =
    !evaluation.overpressureTriggered &&
    evaluation.assayPercent >= 95 &&
    evaluation.assayPercent <= 105;

  // Weighted accuracy: Weight 35 pts, Sonication 20 pts, 0.45um Filtration 25 pts, Potency 20 pts
  const massScore =
    recordedMassMg <= 0
      ? 0
      : massInSpec
        ? 35
        : Math.max(0, Math.round(35 * (1 - Math.min(1, massError / 25))));
  const sonicationScore = sonicatedInSpec ? 20 : 0;
  const filterScore = filteredInSpec ? 25 : 0;
  const potencyScore = evaluation.overpressureTriggered
    ? 0
    : potencyInSpec
      ? 20
      : Math.max(
          0,
          Math.round(
            20 *
              (1 -
                Math.min(1, Math.abs(evaluation.assayPercent - 100) / 30))
          )
        );
  const columnPenalty = evaluation.faults.includes('column_mismatch') ? 15 : 0;

  const accuracyScore = Math.max(
    0,
    Math.min(100, massScore + sonicationScore + filterScore + potencyScore - columnPenalty)
  );

  return {
    accuracyScore,
    recordedMassMg,
    massInSpec,
    sonicatedInSpec,
    filteredInSpec,
    columnInSpec,
    potencyInSpec,
  };
}

export interface HplcStudioBackState {
  showReportSheet: boolean;
  labPadOpen: boolean;
  activeScene: HplcStudioSceneId;
}

export type HplcStudioBackAction =
  | { type: 'close_report' }
  | { type: 'close_labpad' }
  | { type: 'prev_scene'; target: HplcStudioSceneId }
  | { type: 'exit_to_dashboard' };

/**
 * Pure back-gesture resolver for the unified 3-scene HPLC Studio + Result Modal.
 * Priority: Result Modal -> LabPad -> Previous Scene -> Dashboard.
 */
export function resolveHplcStudioBackAction(
  state: HplcStudioBackState
): HplcStudioBackAction {
  if (state.showReportSheet) return { type: 'close_report' };
  if (state.labPadOpen) return { type: 'close_labpad' };
  if (state.activeScene === 'hplc') {
    return { type: 'prev_scene', target: 'prep' };
  }
  if (state.activeScene === 'prep') {
    return { type: 'prev_scene', target: 'balance' };
  }
  return { type: 'exit_to_dashboard' };
}

export interface MicroComparisonSummary {
  mediumInSpec: boolean;
  expectedMediumCode: string;
  actualMediumCode: string;
  isolationInSpec: boolean;
  quadrantsDone: number;
  isolatedColonies: number;
  asepticInSpec: boolean;
  asepticScore: number;
  incubationInSpec: boolean;
  targetTempC: number;
  targetHours: number;
  actualTempC: number;
  actualHours: number;
}

/**
 * Builds deterministic Target vs. Yours comparison flags for the unified
 * Microbiology Single-Hero Studio Result Overlay.
 */
export function buildMicrobiologyComparison(
  mission: MissionDefinition,
  mediumId: CultureMediumId,
  evaluation: EvaluationResult,
  incubation: IncubationParams
): MicroComparisonSummary {
  const expectedMedium: CultureMediumId = mission.expectedMedium ?? 'tsa';
  const targetTempC = mission.incubation?.tempC ?? mission.optimalTempC ?? 37;
  const targetHours = mission.incubation?.hours ?? mission.optimalHours ?? 24;
  const tempDiff = Math.abs(incubation.temperatureC - targetTempC);
  const hoursDiff = Math.abs(incubation.durationHours - targetHours);

  const mediumInSpec = mediumId === expectedMedium;
  const colonyQuads = new Set(evaluation.colonies.map((c) => c.quadrant)).size;
  const quadrantsDone =
    colonyQuads > 0
      ? colonyQuads
      : evaluation.dilutionScore >= 80
        ? 4
        : Math.max(0, Math.round((evaluation.dilutionScore / 100) * 4));
  const isolationInSpec =
    evaluation.isolatedColonyCount >= 3 && evaluation.dilutionScore >= 70;
  const hasCriticalAsepticFault = evaluation.mistakes.some(
    (m) => m.severity === 'critical'
  );
  const asepticInSpec =
    evaluation.asepticScore >= 80 && !hasCriticalAsepticFault;
  const incubationInSpec =
    incubation.inverted &&
    tempDiff <= 4 &&
    hoursDiff <= Math.max(12, targetHours * 0.4);

  return {
    mediumInSpec,
    expectedMediumCode: getMediumSpec(expectedMedium).code,
    actualMediumCode: getMediumSpec(mediumId).code,
    isolationInSpec,
    quadrantsDone,
    isolatedColonies: evaluation.isolatedColonyCount,
    asepticInSpec,
    asepticScore: evaluation.asepticScore,
    incubationInSpec,
    targetTempC,
    targetHours,
    actualTempC: incubation.temperatureC,
    actualHours: incubation.durationHours,
  };
}

import {
  CompendialOrganismId,
  MicroscopeStainType,
  getCompendialOrganism,
} from '../data/compendialOrganisms';
import { StainingOutcome } from './stainingEngine';

export type ObjectivePower = 4 | 10 | 40 | 100;

export const OBJECTIVE_SEQUENCE: readonly ObjectivePower[] = [4, 10, 40, 100];

export type IlluminationStatus = 'off' | 'too-dark' | 'optimal' | 'overexposed';

export type MicroscopeSopStage =
  | 'clean-pre'
  | 'mount-stain'
  | 'power-light'
  | 'focus-oil'
  | 'identify'
  | 'cleanup-post'
  | 'complete';

export interface MicroscopeState {
  organismId: CompendialOrganismId;
  /** True when launched directly from an incubated Petri dish */
  fromPetriDish: boolean;
  /** Stage 1: Pre-use lens cleaning with lens cleaning paper */
  preCleanedOcular: boolean;
  preCleanedObjective: boolean;
  /** Stage 2: Colony pickup, stain application, and mechanical stage clip mounting */
  colonyPicked: boolean;
  stainApplied: MicroscopeStainType | 'none';
  /** Optional physical outcome carried over from the Hands-On Staining Bench */
  stainingOutcome?: StainingOutcome;
  slideMounted: boolean;
  /** Stage 3: Lamp power switch & condenser light intensity (0..100%) */
  powerOn: boolean;
  illuminationPct: number;
  /** Stage 4: Revolving nosepiece, coarse/fine focus dials (0..100), immersion oil */
  objective: ObjectivePower;
  visitedObjectives: ObjectivePower[];
  coarseFocus: number;
  fineFocus: number;
  oilApplied: boolean;
  oilWarningTriggered: boolean;
  viewedSharpAt100x: boolean;
  /** Stage pan coordinates (-1..1) */
  stageX: number;
  stageY: number;
  /** Identification confirmation */
  identifiedOrganismId: CompendialOrganismId | null;
  /** Stage 5: Post-use cleanup SOP */
  postCleaned100x: boolean;
  stageLoweredPostUse: boolean;
  lampTurnedOffPostUse: boolean;
}

export interface OpticalTargetPlane {
  coarseTarget: number;
  fineTarget: number;
  coarseWeight: number;
  fineWeight: number;
}

/**
 * Deterministic focal planes per objective lens.
 * 4x/10x respond primarily to Coarse Focus; 40x/100x require precision Fine Focus.
 */
export const OBJECTIVE_FOCAL_PLANES: Record<ObjectivePower, OpticalTargetPlane> = {
  4: { coarseTarget: 36, fineTarget: 50, coarseWeight: 0.24, fineWeight: 0.04 },
  10: { coarseTarget: 54, fineTarget: 52, coarseWeight: 0.28, fineWeight: 0.08 },
  40: { coarseTarget: 64, fineTarget: 62, coarseWeight: 0.22, fineWeight: 0.26 },
  100: { coarseTarget: 66, fineTarget: 74, coarseWeight: 0.16, fineWeight: 0.34 },
};

export function createInitialMicroscopeState(
  organismId: CompendialOrganismId,
  fromPetriDish = false
): MicroscopeState {
  return {
    organismId,
    fromPetriDish,
    preCleanedOcular: false,
    preCleanedObjective: false,
    colonyPicked: false,
    stainApplied: 'none',
    slideMounted: false,
    powerOn: false,
    illuminationPct: 22,
    objective: 4,
    visitedObjectives: [4],
    coarseFocus: 12,
    fineFocus: 18,
    oilApplied: false,
    oilWarningTriggered: false,
    viewedSharpAt100x: false,
    stageX: 0,
    stageY: 0,
    identifiedOrganismId: null,
    postCleaned100x: false,
    stageLoweredPostUse: false,
    lampTurnedOffPostUse: false,
  };
}

export function computeIlluminationStatus(
  illuminationPct: number,
  powerOn: boolean
): IlluminationStatus {
  if (!powerOn) return 'off';
  if (illuminationPct < 40) return 'too-dark';
  if (illuminationPct > 84) return 'overexposed';
  return 'optimal';
}

/**
 * Computes live optical blur radius in pixels for the circular ocular canvas.
 * - Switching to 100x without immersion oil forces heavy refractive blur (>= 9.5 px).
 * - Uncleaned lenses add optical dust haze (+1.6 px).
 * - Reaching coarse + fine focal planes brings blur down to <= 0.6 px (razor-sharp).
 */
export function computeOpticalBlurPx(state: MicroscopeState): number {
  if (!state.slideMounted || !state.powerOn) return 14;

  const plane = OBJECTIVE_FOCAL_PLANES[state.objective];
  const coarseErr = Math.abs(state.coarseFocus - plane.coarseTarget);
  const fineErr = Math.abs(state.fineFocus - plane.fineTarget);

  let blur = coarseErr * plane.coarseWeight + fineErr * plane.fineWeight;

  // Optical dust haze if pre-use lens paper cleaning was skipped
  if (!state.preCleanedOcular || !state.preCleanedObjective) {
    blur += 1.6;
  }

  // Immersion oil refractive physics: 100x air-gap refracts high-NA light rays!
  if (state.objective === 100 && !state.oilApplied) {
    blur = Math.max(9.5, blur + 8.5);
  }

  return Number(Math.min(18, Math.max(0, blur)).toFixed(2));
}

export function computeFocusSharpnessPct(state: MicroscopeState): number {
  if (!state.slideMounted || !state.powerOn) return 0;
  const blur = computeOpticalBlurPx(state);
  const pct = Math.round(Math.max(0, Math.min(100, (1 - blur / 12) * 100)));
  return pct;
}

export function isMicroscopeViewSharp(state: MicroscopeState): boolean {
  if (!state.slideMounted || !state.powerOn) return false;
  if (state.objective === 100 && !state.oilApplied) return false;
  return computeOpticalBlurPx(state) <= 1.2;
}

export function getNextMicroscopeStage(
  state: MicroscopeState
): MicroscopeSopStage {
  if (!state.preCleanedOcular || !state.preCleanedObjective) {
    return 'clean-pre';
  }
  if (!state.colonyPicked || state.stainApplied === 'none' || !state.slideMounted) {
    return 'mount-stain';
  }
  const lightStatus = computeIlluminationStatus(
    state.illuminationPct,
    state.powerOn
  );
  if (!state.viewedSharpAt100x && (!state.powerOn || lightStatus !== 'optimal')) {
    return 'power-light';
  }
  if (!state.viewedSharpAt100x) {
    return 'focus-oil';
  }
  if (!state.identifiedOrganismId) {
    return 'identify';
  }
  if (
    !state.postCleaned100x ||
    !state.stageLoweredPostUse ||
    !state.lampTurnedOffPostUse
  ) {
    return 'cleanup-post';
  }
  return 'complete';
}

export interface MicroscopeEvaluationResult {
  sopScore: number;
  identificationCorrect: boolean;
  combinedScore: number;
  passed: boolean;
  preCleanDone: boolean;
  stainMatchesCompendial: boolean;
  illuminationDone: boolean;
  sequentialObjectivesDone: boolean;
  oilFocusedDone: boolean;
  postCleanupDone: boolean;
}

/**
 * Evaluates full Microscope SOP (pre-clean, stain & mount, illumination,
 * sequential 4x->10x->40x->100x oil focusing, organism identification, and post-use cleanup).
 * When linked from an incubated Petri dish, combines Streaking/Incubation & Microscope scores.
 */
export function evaluateMicroscopeSop(
  state: MicroscopeState,
  linkedStreakScore?: number
): MicroscopeEvaluationResult {
  const org = getCompendialOrganism(state.organismId);
  const preCleanDone = state.preCleanedOcular && state.preCleanedObjective;
  const stainMatchesCompendial =
    state.colonyPicked &&
    state.slideMounted &&
    state.stainApplied === org.preferredStain;
  const illuminationDone =
    state.viewedSharpAt100x ||
    computeIlluminationStatus(state.illuminationPct, state.powerOn) === 'optimal';
  const sequentialObjectivesDone =
    state.visitedObjectives.includes(4) &&
    state.visitedObjectives.includes(10) &&
    state.visitedObjectives.includes(40) &&
    state.visitedObjectives.includes(100);
  const oilFocusedDone = state.oilApplied && state.viewedSharpAt100x;
  const identificationCorrect = state.identifiedOrganismId === state.organismId;
  const postCleanupDone =
    state.postCleaned100x &&
    state.stageLoweredPostUse &&
    state.lampTurnedOffPostUse;

  // 100-point Microscope SOP breakdown:
  // Pre-clean (15) + Mount & Compendial Stain (15) + Illumination (10)
  // + Sequential 4x->10x->40x->100x + Oil Focus (25) + Identification (15) + Post-Use Cleanup (20)
  let sopScore = 0;
  if (preCleanDone) sopScore += 15;
  else if (state.preCleanedOcular || state.preCleanedObjective) sopScore += 7;

  if (stainMatchesCompendial) sopScore += 15;
  else if (state.slideMounted) sopScore += 8;

  if (illuminationDone) sopScore += 10;

  if (oilFocusedDone) sopScore += 18;
  else if (state.oilApplied) sopScore += 8;

  if (sequentialObjectivesDone) sopScore += 7;
  else if (state.visitedObjectives.length >= 2) sopScore += 3;

  if (identificationCorrect) sopScore += 15;

  if (state.postCleaned100x) sopScore += 8;
  if (state.stageLoweredPostUse) sopScore += 6;
  if (state.lampTurnedOffPostUse) sopScore += 6;

  // Apply gentle penalty if hands-on staining bench recorded critical physical errors
  if (state.stainingOutcome) {
    if (state.stainingOutcome.overDecolorized) sopScore -= 8;
    if (state.stainingOutcome.washedOff) sopScore -= 10;
    if (state.stainingOutcome.heatScorched) sopScore -= 6;
    if (state.stainingOutcome.airBubbles) sopScore -= 4;
  }

  sopScore = Math.max(0, Math.min(100, sopScore));

  const combinedScore =
    typeof linkedStreakScore === 'number'
      ? Math.round(linkedStreakScore * 0.5 + sopScore * 0.5)
      : sopScore;

  const passed =
    sopScore >= 75 &&
    oilFocusedDone &&
    identificationCorrect &&
    (typeof linkedStreakScore === 'number' ? combinedScore >= 70 : true);

  return {
    sopScore,
    identificationCorrect,
    combinedScore,
    passed,
    preCleanDone,
    stainMatchesCompendial,
    illuminationDone,
    sequentialObjectivesDone,
    oilFocusedDone,
    postCleanupDone,
  };
}

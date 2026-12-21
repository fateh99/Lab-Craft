import {
  ChromatogramPoint,
  HPLC_ACCEPTABLE_WEIGHT_MAX_MG,
  HPLC_ACCEPTABLE_WEIGHT_MIN_MG,
  HPLC_CLOGGED_PRESSURE_BAR,
  HPLC_IDEAL_WEIGHT_MAX_MG,
  HPLC_IDEAL_WEIGHT_MIN_MG,
  HPLC_NORMAL_PRESSURE_BAR,
  HPLC_TARGET_RT_MIN,
  HPLC_TARGET_WEIGHT_MG,
  HplcColumnId,
  HplcEvaluateOptions,
  HplcEvaluationResult,
  HplcWorkflowLog,
  createInitialHplcWorkflow,
  evaluateHplcRun,
  getHplcColumnSpec,
} from './hplcEngine';

export type FilterFoldStage = 0 | 1 | 2; // 0 = circle, 1 = half-circle, 2 = quarter-cone

export interface FirstPersonHplcState {
  // Step 1: Bottle & Spatula
  bottleCapOpen: boolean;
  /** Powder currently resting on the metal spatula tip in mg */
  spatulaPowderMg: number;

  // Step 2: Analytical Balance & Aluminum Foil
  balanceTared: boolean;
  /** Exact powder poured onto the aluminum foil in mg */
  foilPowderMg: number;
  /** Whether the weighed foil has been carried & emptied into the volumetric flask */
  foilTransferredToFlask: boolean;

  // Step 3: Volumetric Flask & Solvent Bottle
  /** Exact powder mass inside the 100 mL volumetric flask in mg */
  flaskPowderMg: number;
  /** Diluent volume poured into the flask (0..100 mL) */
  flaskSolventMl: number;
  /** Whether the educational pop-up for solvent selection has been shown */
  solventEduShown: boolean;

  // Step 4: Ultrasonic Bath
  flaskInBath: boolean;
  bathSwitchOn: boolean;
  /** 0..100 progress through 5-min ultrasonic bath countdown */
  sonicateProgress: number;
  sonicated: boolean;

  // Step 5: Filter Paper Folding & Gravity Filtration
  filterFoldStage: FilterFoldStage;
  conePlacedInFunnel: boolean;
  /** Primary filtrate collected in the beaker (0..100%) */
  beakerFiltratePct: number;

  // Step 6: Syringe & 0.45 µm Syringe Filter -> HPLC Vial
  /** Filtrate drawn into syringe barrel (0..100%) */
  syringeVolumePct: number;
  /** Whether user snapped the 0.45 µm syringe filter disc onto the syringe tip */
  syringeFilterAttached: boolean;
  /** Whether the educational pop-up for 0.45 µm filtration has been shown */
  filterEduShown: boolean;
  /** Liquid dispensed into the 2 mL HPLC vial (0..100%) */
  vialVolumePct: number;
  /** True ONLY if vial was filled with the 0.45 µm filter attached */
  vialFilteredWith045: boolean;

  // Step 7: HPLC Autosampler & Run
  selectedColumn: HplcColumnId;
  vialLoadedInHplc: boolean;
  hplcRunCount: number;
}

export const ALUMINUM_FOIL_TARE_G = 0.384; // realistic aluminum foil weighing sheet mass in grams
export const SPATULA_SCOOP_MG = 16.5;
export const POUR_GRAIN_STEP_MG = 2.5;

export function createInitialFirstPersonHplcState(): FirstPersonHplcState {
  return {
    bottleCapOpen: false,
    spatulaPowderMg: 0,
    balanceTared: false,
    foilPowderMg: 0,
    foilTransferredToFlask: false,
    flaskPowderMg: 0,
    flaskSolventMl: 0,
    solventEduShown: false,
    flaskInBath: false,
    bathSwitchOn: false,
    sonicateProgress: 0,
    sonicated: false,
    filterFoldStage: 0,
    conePlacedInFunnel: false,
    beakerFiltratePct: 0,
    syringeVolumePct: 0,
    syringeFilterAttached: false,
    filterEduShown: false,
    vialVolumePct: 0,
    vialFilteredWith045: false,
    selectedColumn: 'C18',
    vialLoadedInHplc: false,
    hplcRunCount: 0,
  };
}

/**
 * Selects the active analytical HPLC column without resetting prepared sample state.
 */
export function selectHplcColumn(
  state: FirstPersonHplcState,
  columnId: HplcColumnId
): FirstPersonHplcState {
  if (state.selectedColumn === columnId) return state;
  return {
    ...state,
    selectedColumn: columnId,
  };
}

/**
 * Live 4-decimal analytical balance readout (0.0000 g) accounting for aluminum foil tare.
 */
export function getFirstPersonBalanceGrams(state: FirstPersonHplcState): number {
  const foilOffset = state.balanceTared ? 0 : ALUMINUM_FOIL_TARE_G;
  const activePowderMg = state.foilTransferredToFlask ? 0 : state.foilPowderMg;
  return Number((foilOffset + activePowderMg / 1000).toFixed(4));
}

export function classifyFoilMass(
  mg: number
): 'empty' | 'under' | 'ideal' | 'borderline' | 'over' {
  if (mg <= 0.05) return 'empty';
  if (mg < HPLC_ACCEPTABLE_WEIGHT_MIN_MG) return 'under';
  if (mg > HPLC_ACCEPTABLE_WEIGHT_MAX_MG) return 'over';
  if (mg >= HPLC_IDEAL_WEIGHT_MIN_MG && mg <= HPLC_IDEAL_WEIGHT_MAX_MG) {
    return 'ideal';
  }
  return 'borderline';
}

/**
 * Scoops powder onto the metal spatula from the open bottle.
 */
export function scoopPowderWithSpatula(
  state: FirstPersonHplcState
): FirstPersonHplcState {
  if (!state.bottleCapOpen) return state;
  return {
    ...state,
    spatulaPowderMg: SPATULA_SCOOP_MG,
  };
}

/**
 * Pours one realistic grain burst from the loaded spatula onto the aluminum foil.
 */
export function pourPowderGrainOntoFoil(
  state: FirstPersonHplcState,
  grainMg = POUR_GRAIN_STEP_MG
): FirstPersonHplcState {
  if (state.foilTransferredToFlask || state.spatulaPowderMg <= 0.05) {
    return state;
  }
  const delivered = Math.min(state.spatulaPowderMg, grainMg);
  const nextSpatula = Number(Math.max(0, state.spatulaPowderMg - delivered).toFixed(2));
  const nextFoil = Number(Math.min(80, state.foilPowderMg + delivered).toFixed(1));
  return {
    ...state,
    spatulaPowderMg: nextSpatula,
    foilPowderMg: nextFoil,
  };
}

/**
 * Transfers the weighed aluminum foil into the 100 mL volumetric flask.
 */
export function transferFoilToFlask(
  state: FirstPersonHplcState
): FirstPersonHplcState {
  if (state.foilTransferredToFlask || state.foilPowderMg <= 0.05) {
    return state;
  }
  return {
    ...state,
    foilTransferredToFlask: true,
    flaskPowderMg: state.foilPowderMg,
  };
}

/**
 * Tilts & pours diluent (MeOH:H2O) into the volumetric flask.
 */
export function pourSolventIntoFlask(
  state: FirstPersonHplcState,
  deltaMl = 20
): FirstPersonHplcState {
  if (!state.foilTransferredToFlask || state.flaskSolventMl >= 100) {
    return state;
  }
  const nextMl = Math.min(100, Math.round(state.flaskSolventMl + deltaMl));
  return {
    ...state,
    flaskSolventMl: nextMl,
  };
}

/**
 * Advances the physical 2-fold filter paper gesture (0 Circle -> 1 Half-Circle -> 2 Quarter-Cone).
 */
export function advanceFilterPaperFold(
  state: FirstPersonHplcState
): FirstPersonHplcState {
  if (state.filterFoldStage >= 2) return state;
  return {
    ...state,
    filterFoldStage: (state.filterFoldStage + 1) as FilterFoldStage,
  };
}

/**
 * Places the folded quarter-cone filter paper into the funnel.
 */
export function placeConeInFunnel(
  state: FirstPersonHplcState
): FirstPersonHplcState {
  if (state.filterFoldStage < 2) return state;
  return {
    ...state,
    conePlacedInFunnel: true,
  };
}

/**
 * Pours flask solution through the funnel into the primary filtrate beaker.
 * Allows pouring even if user skipped the ultrasonic bath (causes real incomplete dissolution later!).
 */
export function pourFlaskIntoFunnel(
  state: FirstPersonHplcState,
  deltaPct = 34
): FirstPersonHplcState {
  if (
    !state.conePlacedInFunnel ||
    state.flaskSolventMl < 100 ||
    state.beakerFiltratePct >= 100
  ) {
    return state;
  }
  return {
    ...state,
    flaskInBath: false,
    bathSwitchOn: false,
    beakerFiltratePct: Math.min(100, Math.round(state.beakerFiltratePct + deltaPct)),
  };
}

export const SYRINGE_MIN_DISPENSE_PCT = 30;
export const SYRINGE_DRAG_SENSITIVITY_PX = 70;

export function canDispenseSyringe(
  state: Pick<FirstPersonHplcState, 'syringeVolumePct' | 'vialVolumePct'>
): boolean {
  return state.syringeVolumePct >= SYRINGE_MIN_DISPENSE_PCT || state.vialVolumePct > 0;
}

export function getRemainingSyringePct(
  state: Pick<FirstPersonHplcState, 'syringeVolumePct' | 'vialVolumePct'>
): number {
  return Math.max(
    0,
    Math.round(state.syringeVolumePct * (1 - state.vialVolumePct / 100))
  );
}

export interface SyringePlungerDragResult {
  action: 'draw' | 'dispense' | 'none';
  targetPct: number;
}

/**
 * Pure cumulative plunger drag calculation:
 * - Pulling UP (negative dyPx) cumulatively draws filtrate into the syringe (70 px => +100%).
 * - Pushing DOWN (positive dyPx) dispenses filtrate into the 2 mL HPLC vial once syringe >= 30%.
 */
export function computeSyringePlungerStep(params: {
  startSyringePct: number;
  startVialPct: number;
  currentSyringePct: number;
  currentVialPct: number;
  dyPx: number;
  sensitivityPx?: number;
}): SyringePlungerDragResult {
  const sensitivity = params.sensitivityPx ?? SYRINGE_DRAG_SENSITIVITY_PX;

  // Pulling UP: cumulative draw before dispensing into the vial starts
  if (
    params.dyPx < 0 &&
    params.currentVialPct === 0 &&
    params.currentSyringePct < 100
  ) {
    const deltaPct = (-params.dyPx / sensitivity) * 100;
    const targetPct = Math.max(
      params.currentSyringePct,
      Math.min(100, Math.round(params.startSyringePct + deltaPct))
    );
    if (targetPct > params.currentSyringePct) {
      return { action: 'draw', targetPct };
    }
    return { action: 'none', targetPct: params.currentSyringePct };
  }

  // Pushing DOWN: unlocked at >= 30% syringe fill (or while already dispensing)
  if (
    params.dyPx > 0 &&
    (params.currentSyringePct >= SYRINGE_MIN_DISPENSE_PCT ||
      params.currentVialPct > 0) &&
    params.currentVialPct < 100
  ) {
    const deltaPct = (params.dyPx / sensitivity) * 100;
    const targetPct = Math.max(
      params.currentVialPct,
      Math.min(100, Math.round(params.startVialPct + deltaPct))
    );
    if (targetPct > params.currentVialPct) {
      return { action: 'dispense', targetPct };
    }
    return { action: 'none', targetPct: params.currentVialPct };
  }

  return { action: 'none', targetPct: 0 };
}

/**
 * Draws primary filtrate from beaker by pulling the syringe plunger up.
 */
export function drawFiltrateIntoSyringe(
  state: FirstPersonHplcState,
  targetPct: number
): FirstPersonHplcState {
  if (state.beakerFiltratePct < 100) return state;
  const clamped = Math.max(state.syringeVolumePct, Math.min(100, Math.round(targetPct)));
  return {
    ...state,
    syringeVolumePct: clamped,
  };
}

/**
 * Pushes syringe plunger down over the HPLC vial to dispense drops.
 * Unlocked as soon as the syringe holds >= 30% filtrate (realistic lab volume for a 2 mL vial).
 * Tracks whether the 0.45 µm syringe filter was attached during dispensing!
 */
export function dispenseSyringeIntoVial(
  state: FirstPersonHplcState,
  dispensedPct: number
): FirstPersonHplcState {
  if (state.syringeVolumePct < SYRINGE_MIN_DISPENSE_PCT && state.vialVolumePct === 0) {
    return state;
  }
  const clamped = Math.max(state.vialVolumePct, Math.min(100, Math.round(dispensedPct)));
  return {
    ...state,
    vialVolumePct: clamped,
    vialFilteredWith045:
      clamped >= 100
        ? state.syringeFilterAttached
        : state.vialFilteredWith045 || state.syringeFilterAttached,
  };
}

/**
 * Converts the First-Person hands-on bench state into an HplcWorkflowLog
 * so the proven USP/BP chromatogram & potency physics engine evaluates it accurately.
 * The instrument's built-in Reference Standard (STD) is calibrated at nominal 50.0 mg.
 */
export function toHplcWorkflowLog(state: FirstPersonHplcState): HplcWorkflowLog {
  const wf = createInitialHplcWorkflow();
  // Pre-calibrated Compendial Reference Standard (STD) in HPLC calibration memory
  wf.std = {
    ...wf.std,
    balanceTared: true,
    weighedMg: HPLC_TARGET_WEIGHT_MG,
    powderInFlask: true,
    solventAdded: true,
    sonicated: true,
    filtered: true,
    vialFilled: true,
  };
  // User's actual hands-on prepared Sample (SMP)
  wf.smp = {
    ...wf.smp,
    tabletPlacedInMortar: true,
    crushProgress: 100,
    balanceTared: state.balanceTared,
    weighedMg: state.flaskPowderMg > 0 ? state.flaskPowderMg : state.foilPowderMg,
    powderInFlask: state.foilTransferredToFlask,
    solventAdded: state.flaskSolventMl >= 100,
    sonicated: state.sonicated,
    filtered: state.vialFilteredWith045,
    vialFilled: state.vialVolumePct >= 100,
  };
  wf.airPurged = true;
  wf.stdLoadedInTray = true;
  wf.smpLoadedInTray = state.vialLoadedInHplc;
  wf.columnId = state.selectedColumn ?? 'C18';
  return wf;
}

export function evaluateFirstPersonHplc(
  state: FirstPersonHplcState,
  options?: HplcEvaluateOptions
): HplcEvaluationResult {
  return evaluateHplcRun(toHplcWorkflowLog(state), options);
}

export type HplcPhysicalHintKey =
  | 'hintOpenCap'
  | 'hintTareBalance'
  | 'hintScoopPowder'
  | 'hintPourFoil'
  | 'hintTransferFoil'
  | 'hintPourSolvent'
  | 'hintMoveToBath'
  | 'hintFlipBathSwitch'
  | 'hintSonicating'
  | 'hintFoldPaper'
  | 'hintPlaceCone'
  | 'hintPourFunnel'
  | 'hintDrawSyringe'
  | 'hintAttachFilter'
  | 'hintPushPlunger'
  | 'hintLoadVial'
  | 'hintRunHplc';

/**
 * Computes the next physical gesture hint key for beginner guidance (no walls of text).
 */
export function getNextPhysicalHintKey(state: FirstPersonHplcState): HplcPhysicalHintKey {
  if (!state.bottleCapOpen) return 'hintOpenCap';
  if (!state.foilTransferredToFlask) {
    if (!state.balanceTared && state.foilPowderMg === 0) return 'hintTareBalance';
    if (state.spatulaPowderMg <= 0 && state.foilPowderMg < 47.5) return 'hintScoopPowder';
    if (state.spatulaPowderMg > 0) return 'hintPourFoil';
    return 'hintTransferFoil';
  }
  if (state.flaskSolventMl < 100) return 'hintPourSolvent';
  if (!state.sonicated) {
    if (!state.flaskInBath) return 'hintMoveToBath';
    if (!state.bathSwitchOn) return 'hintFlipBathSwitch';
    return 'hintSonicating';
  }
  if (state.filterFoldStage < 2) return 'hintFoldPaper';
  if (!state.conePlacedInFunnel) return 'hintPlaceCone';
  if (state.beakerFiltratePct < 100) return 'hintPourFunnel';
  if (state.syringeVolumePct < SYRINGE_MIN_DISPENSE_PCT && state.vialVolumePct < 100) {
    return 'hintDrawSyringe';
  }
  if (state.vialVolumePct < 100) {
    return state.syringeFilterAttached ? 'hintPushPlunger' : 'hintAttachFilter';
  }
  if (!state.vialLoadedInHplc) return 'hintLoadVial';
  return 'hintRunHplc';
}

export {
  HPLC_CLOGGED_PRESSURE_BAR,
  HPLC_NORMAL_PRESSURE_BAR,
  HPLC_TARGET_RT_MIN,
  HPLC_TARGET_WEIGHT_MG,
  getHplcColumnSpec,
  type ChromatogramPoint,
  type HplcColumnId,
  type HplcEvaluateOptions,
  type HplcEvaluationResult,
};

import {
  CompendialOrganismId,
  getCompendialOrganism,
} from '../data/compendialOrganisms';

export type StainingProtocol = 'gram' | 'lpcb';

export type GramStageId =
  | 'heat-fix'
  | 'crystal-violet'
  | 'rinse-1'
  | 'iodine'
  | 'rinse-2'
  | 'decolorizer'
  | 'rinse-3'
  | 'safranin'
  | 'rinse-4'
  | 'blot-dry'
  | 'complete';

export type LpcbStageId = 'lpcb-drop' | 'coverslip' | 'complete';

export type StainingMistakeCode =
  | 'SKIPPED_HEAT_FIX'
  | 'SCORCHED_HEAT_FIX'
  | 'SHORT_CRYSTAL_VIOLET'
  | 'SHORT_IODINE'
  | 'OVER_DECOLORIZED'
  | 'UNDER_DECOLORIZED'
  | 'SHORT_SAFRANIN'
  | 'MISSED_RINSE'
  | 'SKIPPED_BLOT_DRY'
  | 'LPCB_AIR_BUBBLES'
  | 'WRONG_PROTOCOL_FOR_ORGANISM';

export interface StainingOutcome {
  protocol: StainingProtocol;
  completed: boolean;
  heatFixed: boolean;
  heatScorched: boolean;
  /** True when user skipped heat fixation and water rinses washed most bacteria off the slide */
  washedOff: boolean;
  /** True when decolorizer stayed > 20s, stripping Crystal Violet from Gram+ walls -> false pink/red! */
  overDecolorized: boolean;
  /** True when decolorizer was < 6s, leaving Gram- cells partially purple */
  underDecolorized: boolean;
  /** True when LPCB coverslip was dropped flat instead of lowered at a 45° angle */
  airBubbles: boolean;
  crystalVioletSec: number;
  iodineSec: number;
  decolorizerSec: number;
  safraninSec: number;
  rinsesDone: number;
  blottedDry: boolean;
  stainScore: number;
  mistakeCodes: StainingMistakeCode[];
}

export interface StainingBenchState {
  organismId: CompendialOrganismId;
  protocol: StainingProtocol;
  /** Heat fixation tracking (Gram) */
  heatPasses: number;
  flameDwellMs: number;
  heatFixed: boolean;
  heatScorched: boolean;
  /** Active liquid reagent currently sitting on the slide */
  activeReagent:
    | 'none'
    | 'crystal-violet'
    | 'iodine'
    | 'decolorizer'
    | 'safranin'
    | 'lpcb';
  /** Simulated seconds elapsed for the currently applied reagent */
  activeReagentSec: number;
  /** Recorded durations (simulated seconds) for each reagent */
  crystalVioletSec: number;
  iodineSec: number;
  decolorizerSec: number;
  safraninSec: number;
  appliedCrystalViolet: boolean;
  appliedIodine: boolean;
  appliedDecolorizer: boolean;
  appliedSafranin: boolean;
  rinsesDone: number;
  /** Number of rinses performed after each stain (prevents double-counting) */
  lastRinsedAfter:
    | 'none'
    | 'crystal-violet'
    | 'iodine'
    | 'decolorizer'
    | 'safranin';
  blottedDry: boolean;
  /** Fungal LPCB tracking */
  lpcbDropApplied: boolean;
  coverslipPlaced: boolean;
  coverslipAngleDeg: number | null;
  airBubbles: boolean;
}

export const STAIN_TIMING_TARGETS = {
  crystalVioletMinSec: 50,
  crystalVioletTargetSec: 60,
  iodineMinSec: 50,
  iodineTargetSec: 60,
  decolorizerMinSec: 8,
  decolorizerMaxSec: 20,
  decolorizerTargetSec: 12,
  safraninMinSec: 40,
  safraninTargetSec: 50,
  heatPassMin: 2,
  heatScorchDwellMs: 2600,
} as const;

export function createInitialStainingState(
  organismId: CompendialOrganismId,
  protocolOverride?: StainingProtocol
): StainingBenchState {
  const org = getCompendialOrganism(organismId);
  const protocol: StainingProtocol = protocolOverride ?? org.preferredStain;
  return {
    organismId,
    protocol,
    heatPasses: 0,
    flameDwellMs: 0,
    heatFixed: false,
    heatScorched: false,
    activeReagent: 'none',
    activeReagentSec: 0,
    crystalVioletSec: 0,
    iodineSec: 0,
    decolorizerSec: 0,
    safraninSec: 0,
    appliedCrystalViolet: false,
    appliedIodine: false,
    appliedDecolorizer: false,
    appliedSafranin: false,
    rinsesDone: 0,
    lastRinsedAfter: 'none',
    blottedDry: false,
    lpcbDropApplied: false,
    coverslipPlaced: false,
    coverslipAngleDeg: null,
    airBubbles: false,
  };
}

/**
 * Registers a heat-fixation pass or continuous dwell in the Bunsen flame.
 * 2-3 quick gentle passes fix bacteria to glass cleanly; holding > 2.6s scorches cells.
 */
export function recordHeatFixDwell(
  state: StainingBenchState,
  deltaMs: number,
  isNewPass: boolean
): StainingBenchState {
  const nextDwell = state.flameDwellMs + Math.max(0, deltaMs);
  const nextPasses = isNewPass ? state.heatPasses + 1 : state.heatPasses;
  const scorched = state.heatScorched || nextDwell >= STAIN_TIMING_TARGETS.heatScorchDwellMs;
  const fixed =
    state.heatFixed ||
    nextPasses >= STAIN_TIMING_TARGETS.heatPassMin ||
    nextDwell >= 900;

  return {
    ...state,
    heatPasses: nextPasses,
    flameDwellMs: nextDwell,
    heatFixed: fixed,
    heatScorched: scorched,
  };
}

/**
 * Applies a dragged dropper reagent onto the slide smear.
 */
export function applyStainReagent(
  state: StainingBenchState,
  reagent: 'crystal-violet' | 'iodine' | 'decolorizer' | 'safranin' | 'lpcb'
): StainingBenchState {
  if (reagent === 'lpcb') {
    return {
      ...state,
      activeReagent: 'lpcb',
      activeReagentSec: 0,
      lpcbDropApplied: true,
    };
  }
  return {
    ...state,
    activeReagent: reagent,
    activeReagentSec: 0,
    appliedCrystalViolet:
      state.appliedCrystalViolet || reagent === 'crystal-violet',
    appliedIodine: state.appliedIodine || reagent === 'iodine',
    appliedDecolorizer: state.appliedDecolorizer || reagent === 'decolorizer',
    appliedSafranin: state.appliedSafranin || reagent === 'safranin',
  };
}

/**
 * Advances the accelerated lab timer while a reagent sits on the slide.
 */
export function advanceStainTimer(
  state: StainingBenchState,
  deltaSimSeconds: number
): StainingBenchState {
  if (state.activeReagent === 'none' || state.activeReagent === 'lpcb') {
    return state;
  }
  const nextSec = Math.min(90, state.activeReagentSec + Math.max(0, deltaSimSeconds));
  const next: StainingBenchState = {
    ...state,
    activeReagentSec: nextSec,
  };
  if (state.activeReagent === 'crystal-violet') {
    next.crystalVioletSec = Math.max(state.crystalVioletSec, nextSec);
  } else if (state.activeReagent === 'iodine') {
    next.iodineSec = Math.max(state.iodineSec, nextSec);
  } else if (state.activeReagent === 'decolorizer') {
    next.decolorizerSec = Math.max(state.decolorizerSec, nextSec);
  } else if (state.activeReagent === 'safranin') {
    next.safraninSec = Math.max(state.safraninSec, nextSec);
  }
  return next;
}

/**
 * Rinses the active reagent off the slide using the dragged Distilled Water bottle.
 * Immediately locks the exposure duration of the rinsed reagent (critical for Decolorizer!).
 */
export function rinseSlideWithWater(
  state: StainingBenchState
): StainingBenchState {
  if (state.activeReagent === 'none' || state.activeReagent === 'lpcb') {
    return state;
  }
  const rinsedReagent = state.activeReagent;
  const alreadyCounted = state.lastRinsedAfter === rinsedReagent;

  const next: StainingBenchState = {
    ...state,
    activeReagent: 'none',
    activeReagentSec: 0,
    rinsesDone: alreadyCounted ? state.rinsesDone : state.rinsesDone + 1,
    lastRinsedAfter: rinsedReagent,
  };

  if (rinsedReagent === 'crystal-violet') {
    next.crystalVioletSec = Math.max(state.crystalVioletSec, state.activeReagentSec);
  } else if (rinsedReagent === 'iodine') {
    next.iodineSec = Math.max(state.iodineSec, state.activeReagentSec);
  } else if (rinsedReagent === 'decolorizer') {
    next.decolorizerSec = Math.max(state.decolorizerSec, state.activeReagentSec);
  } else if (rinsedReagent === 'safranin') {
    next.safraninSec = Math.max(state.safraninSec, state.activeReagentSec);
  }
  return next;
}

/**
 * Lowers a glass coverslip onto an LPCB fungal mount.
 * Approaching at 30°–60° expels air smoothly; dropping flat (<20° or >72°) traps bubbles.
 */
export function lowerCoverslipOntoSlide(
  state: StainingBenchState,
  approachAngleDeg: number
): StainingBenchState {
  const clampedAngle = Math.max(0, Math.min(90, Math.round(approachAngleDeg)));
  const trappedBubbles = clampedAngle < 22 || clampedAngle > 70;
  return {
    ...state,
    coverslipPlaced: true,
    coverslipAngleDeg: clampedAngle,
    airBubbles: trappedBubbles,
  };
}

/**
 * Computes the next guided Gram Stain stage for the top studio instruction pill.
 */
export function getNextGramStage(state: StainingBenchState): GramStageId {
  if (!state.heatFixed && !state.appliedCrystalViolet) return 'heat-fix';
  if (!state.appliedCrystalViolet) return 'crystal-violet';
  if (state.activeReagent === 'crystal-violet') return 'rinse-1';
  if (!state.appliedIodine) return 'iodine';
  if (state.activeReagent === 'iodine') return 'rinse-2';
  if (!state.appliedDecolorizer) return 'decolorizer';
  if (state.activeReagent === 'decolorizer') return 'rinse-3';
  if (!state.appliedSafranin) return 'safranin';
  if (state.activeReagent === 'safranin') return 'rinse-4';
  if (!state.blottedDry) return 'blot-dry';
  return 'complete';
}

export function getNextLpcbStage(state: StainingBenchState): LpcbStageId {
  if (!state.lpcbDropApplied) return 'lpcb-drop';
  if (!state.coverslipPlaced) return 'coverslip';
  return 'complete';
}

/**
 * Evaluates the completed hands-on staining run and produces the physical
 * StainingOutcome carried directly into the 3D Optical Microscope & OcularCanvas.
 */
export function evaluateStainingRun(
  state: StainingBenchState
): StainingOutcome {
  const org = getCompendialOrganism(state.organismId);
  const mistakes: StainingMistakeCode[] = [];
  let score = 100;

  if (state.protocol !== org.preferredStain) {
    mistakes.push('WRONG_PROTOCOL_FOR_ORGANISM');
    score -= 20;
  }

  if (state.protocol === 'lpcb') {
    if (!state.lpcbDropApplied) {
      score -= 50;
    }
    if (!state.coverslipPlaced) {
      score -= 35;
    } else if (state.airBubbles) {
      mistakes.push('LPCB_AIR_BUBBLES');
      score -= 15;
    }

    return {
      protocol: 'lpcb',
      completed: state.lpcbDropApplied && state.coverslipPlaced,
      heatFixed: true,
      heatScorched: false,
      washedOff: false,
      overDecolorized: false,
      underDecolorized: false,
      airBubbles: state.airBubbles,
      crystalVioletSec: 0,
      iodineSec: 0,
      decolorizerSec: 0,
      safraninSec: 0,
      rinsesDone: 0,
      blottedDry: true,
      stainScore: Math.max(0, Math.min(100, score)),
      mistakeCodes: mistakes,
    };
  }

  // Gram Stain real-lab physics & scoring
  const washedOff = !state.heatFixed && state.rinsesDone > 0;
  if (!state.heatFixed) {
    mistakes.push('SKIPPED_HEAT_FIX');
    score -= 28;
  } else if (state.heatScorched) {
    mistakes.push('SCORCHED_HEAT_FIX');
    score -= 18;
  }

  if (!state.appliedCrystalViolet || state.crystalVioletSec < STAIN_TIMING_TARGETS.crystalVioletMinSec) {
    mistakes.push('SHORT_CRYSTAL_VIOLET');
    score -= 12;
  }

  if (!state.appliedIodine || state.iodineSec < STAIN_TIMING_TARGETS.iodineMinSec) {
    mistakes.push('SHORT_IODINE');
    score -= 12;
  }

  const overDecolorized =
    state.appliedDecolorizer &&
    state.decolorizerSec > STAIN_TIMING_TARGETS.decolorizerMaxSec;
  const underDecolorized =
    !state.appliedDecolorizer ||
    state.decolorizerSec < STAIN_TIMING_TARGETS.decolorizerMinSec;

  if (overDecolorized) {
    mistakes.push('OVER_DECOLORIZED');
    score -= 25;
  } else if (underDecolorized) {
    mistakes.push('UNDER_DECOLORIZED');
    score -= 15;
  }

  if (!state.appliedSafranin || state.safraninSec < STAIN_TIMING_TARGETS.safraninMinSec) {
    mistakes.push('SHORT_SAFRANIN');
    score -= 10;
  }

  if (state.rinsesDone < 3) {
    mistakes.push('MISSED_RINSE');
    score -= 8;
  }

  if (!state.blottedDry) {
    mistakes.push('SKIPPED_BLOT_DRY');
    score -= 6;
  }

  const completed =
    state.appliedCrystalViolet &&
    state.appliedIodine &&
    state.appliedDecolorizer &&
    state.appliedSafranin &&
    state.activeReagent === 'none';

  return {
    protocol: 'gram',
    completed,
    heatFixed: state.heatFixed,
    heatScorched: state.heatScorched,
    washedOff,
    overDecolorized,
    underDecolorized,
    airBubbles: false,
    crystalVioletSec: Math.round(state.crystalVioletSec),
    iodineSec: Math.round(state.iodineSec),
    decolorizerSec: Math.round(state.decolorizerSec),
    safraninSec: Math.round(state.safraninSec),
    rinsesDone: state.rinsesDone,
    blottedDry: state.blottedDry,
    stainScore: Math.max(0, Math.min(100, score)),
    mistakeCodes: mistakes,
  };
}

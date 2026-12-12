import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

export type ElisaScene = 'pipetting' | 'colorimetry' | 'reader';
export type ElisaWellId = 'blank' | 'nc' | 'pc' | 'sample';
export type ElisaToolId = 'none' | 'pipette' | 'washer';
export type ElisaReagentId = 'nc' | 'pc' | 'sample' | 'hrp';
export type ElisaTipState = 'none' | 'clean' | 'used';
export type ElisaVerdictId = 'positive' | 'negative' | 'invalid';

export const ELISA_WELL_IDS: readonly ElisaWellId[] = [
  'blank',
  'nc',
  'pc',
  'sample',
] as const;

export const ELISA_SAMPLE_VOLUME_UL = 100;
export const ELISA_HRP_VOLUME_UL = 100;
export const ELISA_TMB_VOLUME_UL = 100;
export const ELISA_STOP_VOLUME_UL = 50;
export const ELISA_INCUBATION_TEMP_C = 37;
export const ELISA_INCUBATION_MINUTES = 30;
export const ELISA_REQUIRED_WASH_CYCLES = 3;
export const ELISA_DARK_INCUBATION_MINUTES = 15;
export const ELISA_WAVELENGTH_NM = 450;
export const ELISA_CUTOFF_OFFSET = 0.15;
export const ELISA_NC_MAX_VALID_OD = 0.15;
export const ELISA_PC_MIN_VALID_OD = 0.8;

export interface ElisaWellState {
  id: ElisaWellId;
  /** Sample/Control dispensed (100 µL) into NC, PC, or S */
  sampleAdded: boolean;
  /** HRP-Conjugated Detection Antibody dispensed (100 µL) */
  hrpAdded: boolean;
  /** TMB Chromogenic Substrate dispensed (100 µL) */
  tmbAdded: boolean;
  /** 1M H2SO4 Stop Solution dispensed (50 µL) */
  stopAdded: boolean;
  /** True if contaminated by reused positive tip */
  crossContaminated: boolean;
}

export interface ElisaOpticalDensities {
  blank: number;
  nc: number;
  pc: number;
  sample: number;
  cutOff: number;
  ncValid: boolean;
  pcValid: boolean;
  assayValid: boolean;
  expectedVerdict: ElisaVerdictId;
}

export interface SandwichElisaState {
  scene: ElisaScene;
  sampleCode: string;
  /** Randomized clinical ground truth per run */
  patientIsPositive: boolean;
  /** Deterministic optical seed offsets for natural OD variability */
  odJitter: {
    blank: number;
    nc: number;
    pc: number;
    sample: number;
  };
  wells: Record<ElisaWellId, ElisaWellState>;

  // Scene 1: Micropipette, Tip Hygiene, 37 °C Incubation & 3x Wash
  activeTool: ElisaToolId;
  tipState: ElisaTipState;
  loadedReagent: ElisaReagentId | null;
  /** Tracks which reagent last touched the mounted tip to detect cross-contamination */
  tipContaminant: ElisaReagentId | null;
  tipReuseViolations: number;
  ncCrossContaminated: boolean;
  incubation37Progress: number; // 0..1
  incubation37Complete: boolean;
  washCycles: number; // 0..3
  residualUnboundHrp: boolean;

  // Scene 2: TMB Chromogenic Substrate & 1M H2SO4 Stop Solution
  colorReagentSelected: 'tmb' | 'stop' | null;
  darkIncubationProgress: number; // 0..1
  darkIncubationComplete: boolean;

  // Scene 3: 450 nm Microplate Absorbance Reader & Verdict
  stripInsertedInReader: boolean;
  readerScanComplete: boolean;
  submittedVerdict: ElisaVerdictId | null;
}

export interface ElisaActionOutcome {
  nextState: SandwichElisaState;
  accepted: boolean;
  warning?:
    | 'need-pipette'
    | 'need-tip'
    | 'need-reagent'
    | 'blank-no-sample'
    | 'wrong-well'
    | 'already-dispensed'
    | 'tip-cross-contamination'
    | 'tip-reused'
    | 'need-samples-first'
    | 'need-hrp-first'
    | 'need-incubation-first'
    | 'need-washer'
    | 'incomplete-wash-warning'
    | 'need-tmb-all'
    | 'need-dark-incubation'
    | 'need-stop-all';
}

export interface SandwichElisaEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  od: ElisaOpticalDensities;
  submittedVerdict: ElisaVerdictId;
  expectedVerdict: ElisaVerdictId;
  verdictCorrect: boolean;
  tipHygieneOk: boolean;
  washCompleteOk: boolean;
  colorimetryCompleteOk: boolean;
  assayValid: boolean;
}

export const ELISA_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'USP <1103> · ISO 15189 / CLSI EP12',
  standardTitle: {
    ar: 'USP <1103> — طرق الفحص المناعي و ISO 15189 / CLSI EP12',
    en: 'USP <1103> — Immunological Test Methods & ISO 15189 / CLSI EP12',
  },
  summary: {
    ar: 'مقايسة الإليزا الشطيرية (Sandwich ELISA) تستخدم أجساماً مضادة ملتقطة وكاشفة مقترنة بإنزيم HRP مع ركيزة TMB ومحلول إيقاف 1M H₂SO₄، وتُقرأ الكثافة الضوئية عند 450 nm مع التحقق من صلاحية الشاهد السالب والموجب وحساب العتبة (Cut-Off = NC + 0.15).',
    en: 'Sandwich ELISA pairs capture and HRP-conjugated detection antibodies with TMB chromogenic substrate and 1M H₂SO₄ stop solution, measuring optical density at 450 nm with strict NC/PC validity checks and Cut-Off = NC + 0.15.',
  },
  whyWeTest: {
    ar: 'الكشف الكمي أو النوعي عالي الحساسية عن المستضدات أو الأجسام المضادة أو الهرمونات في العينات الحيوية عبر تفاعل إنزيمي لوني يُقاس عند 450 nm.',
    en: 'High-sensitivity qualitative or quantitative detection of antigens, antibodies, or hormones in biological specimens via an enzymatic colorimetric reaction measured at 450 nm.',
  },
  industries: {
    ar: 'المخابر الطبية والسريرية (الفيروسات، الهرمونات، الواسمات الورمية)، الصناعات الدوائية الحيوية (مراقبة جودة اللقاحات والأجسام المضادة وحيدة النسيلة)، ومخابر سلامة الأغذية (كشف مسببات الحساسية والسموم الفطرية).',
    en: 'Clinical & medical laboratories (viruses, hormones, tumor markers), biopharmaceutical QC (vaccines and monoclonal antibodies), and food safety labs (allergen and mycotoxin screening).',
  },
};

function makeEmptyWell(id: ElisaWellId): ElisaWellState {
  return {
    id,
    sampleAdded: false,
    hrpAdded: false,
    tmbAdded: false,
    stopAdded: false,
    crossContaminated: false,
  };
}

/**
 * Creates a randomized Sandwich ELISA clinical batch (Positive or Negative patient sample)
 * with realistic optical density baselines. Accepts optional deterministic overrides for tests.
 */
export function createInitialElisaState(options?: {
  patientIsPositive?: boolean;
  sampleCode?: string;
}): SandwichElisaState {
  const patientIsPositive =
    options?.patientIsPositive ?? Math.random() >= 0.5;
  const randomDigits = Math.floor(100 + Math.random() * 900);
  const sampleCode = options?.sampleCode ?? `EL-S${randomDigits}`;

  const jitter = (span: number) =>
    Number(((Math.random() - 0.5) * span).toFixed(3));

  return {
    scene: 'pipetting',
    sampleCode,
    patientIsPositive,
    odJitter: {
      blank: options?.patientIsPositive !== undefined ? 0 : jitter(0.012),
      nc: options?.patientIsPositive !== undefined ? 0 : jitter(0.016),
      pc: options?.patientIsPositive !== undefined ? 0 : jitter(0.14),
      sample: options?.patientIsPositive !== undefined ? 0 : jitter(0.12),
    },
    wells: {
      blank: makeEmptyWell('blank'),
      nc: makeEmptyWell('nc'),
      pc: makeEmptyWell('pc'),
      sample: makeEmptyWell('sample'),
    },
    activeTool: 'none',
    tipState: 'none',
    loadedReagent: null,
    tipContaminant: null,
    tipReuseViolations: 0,
    ncCrossContaminated: false,
    incubation37Progress: 0,
    incubation37Complete: false,
    washCycles: 0,
    residualUnboundHrp: false,
    colorReagentSelected: null,
    darkIncubationProgress: 0,
    darkIncubationComplete: false,
    stripInsertedInReader: false,
    readerScanComplete: false,
    submittedVerdict: null,
  };
}

export function areSamplesDispensed(state: SandwichElisaState): boolean {
  return (
    state.wells.nc.sampleAdded &&
    state.wells.pc.sampleAdded &&
    state.wells.sample.sampleAdded
  );
}

export function isHrpDispensed(state: SandwichElisaState): boolean {
  return (
    state.wells.nc.hrpAdded &&
    state.wells.pc.hrpAdded &&
    state.wells.sample.hrpAdded
  );
}

export function isTmbDispensedAll(state: SandwichElisaState): boolean {
  return ELISA_WELL_IDS.every((id) => state.wells[id].tmbAdded);
}

export function isStopDispensedAll(state: SandwichElisaState): boolean {
  return ELISA_WELL_IDS.every((id) => state.wells[id].stopAdded);
}

// ==================== SCENE 1 ACTIONS ====================

export function selectElisaTool(
  state: SandwichElisaState,
  tool: ElisaToolId
): SandwichElisaState {
  return {
    ...state,
    activeTool: tool,
  };
}

export function attachFreshTip(state: SandwichElisaState): SandwichElisaState {
  return {
    ...state,
    activeTool: 'pipette',
    tipState: 'clean',
    loadedReagent: null,
    tipContaminant: null,
  };
}

export function ejectPipetteTip(state: SandwichElisaState): SandwichElisaState {
  return {
    ...state,
    tipState: 'none',
    loadedReagent: null,
    tipContaminant: null,
  };
}

export function aspirateReagent(
  state: SandwichElisaState,
  reagent: ElisaReagentId
): ElisaActionOutcome {
  if (state.activeTool !== 'pipette') {
    return { nextState: state, accepted: false, warning: 'need-pipette' };
  }
  if (state.tipState === 'none') {
    return { nextState: state, accepted: false, warning: 'need-tip' };
  }
  if (reagent === 'hrp' && !areSamplesDispensed(state)) {
    return { nextState: state, accepted: false, warning: 'need-samples-first' };
  }

  let tipReuseViolations = state.tipReuseViolations;
  let ncCrossContaminated = state.ncCrossContaminated;
  let warning: ElisaActionOutcome['warning'];

  // Mistake physics: aspirating a different reagent with an already used tip!
  const switchingReagentWithUsedTip =
    state.tipState === 'used' &&
    state.tipContaminant !== null &&
    state.tipContaminant !== reagent;

  if (switchingReagentWithUsedTip) {
    tipReuseViolations += 1;
    const carryingPositiveAntigen =
      state.tipContaminant === 'pc' ||
      (state.tipContaminant === 'sample' && state.patientIsPositive);

    if (reagent === 'nc' && carryingPositiveAntigen) {
      ncCrossContaminated = true;
      warning = 'tip-cross-contamination';
    } else {
      warning = 'tip-reused';
    }
  }

  // Keep the most dangerous contaminant on the tip if reused
  const nextContaminant =
    state.tipContaminant === 'pc' && switchingReagentWithUsedTip
      ? 'pc'
      : state.tipContaminant === 'sample' &&
          state.patientIsPositive &&
          switchingReagentWithUsedTip
        ? 'sample'
        : reagent;

  return {
    nextState: {
      ...state,
      loadedReagent: reagent,
      tipContaminant: nextContaminant,
      tipReuseViolations,
      ncCrossContaminated,
    },
    accepted: true,
    warning,
  };
}

export function dispenseIntoWell(
  state: SandwichElisaState,
  wellId: ElisaWellId
): ElisaActionOutcome {
  if (state.activeTool !== 'pipette') {
    return { nextState: state, accepted: false, warning: 'need-pipette' };
  }
  if (state.tipState === 'none') {
    return { nextState: state, accepted: false, warning: 'need-tip' };
  }
  if (!state.loadedReagent) {
    return { nextState: state, accepted: false, warning: 'need-reagent' };
  }
  if (wellId === 'blank') {
    return { nextState: state, accepted: false, warning: 'blank-no-sample' };
  }

  const reagent = state.loadedReagent;
  const well = state.wells[wellId];

  // Dispensing HRP-Conjugate into NC, PC, or S
  if (reagent === 'hrp') {
    if (well.hrpAdded) {
      return { nextState: state, accepted: false, warning: 'already-dispensed' };
    }
    const contaminatedByPreviousTip =
      wellId === 'nc' &&
      (state.tipContaminant === 'pc' ||
        (state.tipContaminant === 'sample' && state.patientIsPositive));

    const updatedWell: ElisaWellState = {
      ...well,
      hrpAdded: true,
      crossContaminated: well.crossContaminated || contaminatedByPreviousTip,
    };

    const nextWells = { ...state.wells, [wellId]: updatedWell };
    const allHrpDone =
      nextWells.nc.hrpAdded &&
      nextWells.pc.hrpAdded &&
      nextWells.sample.hrpAdded;

    return {
      nextState: {
        ...state,
        wells: nextWells,
        tipState: 'used',
        // Allow multi-well HRP dispensing seamlessly until all 3 wells receive HRP
        loadedReagent: allHrpDone ? null : 'hrp',
        ncCrossContaminated:
          state.ncCrossContaminated || contaminatedByPreviousTip,
      },
      accepted: true,
      warning: contaminatedByPreviousTip
        ? 'tip-cross-contamination'
        : undefined,
    };
  }

  // Dispensing NC, PC, or Patient Sample
  if (reagent !== wellId) {
    // Allow accidental PC-into-NC mistake physics if user taps NC while holding PC!
    if (wellId === 'nc' && (reagent === 'pc' || (reagent === 'sample' && state.patientIsPositive))) {
      const nextWells = {
        ...state.wells,
        nc: {
          ...well,
          sampleAdded: true,
          crossContaminated: true,
        },
      };
      return {
        nextState: {
          ...state,
          wells: nextWells,
          tipState: 'used',
          loadedReagent: null,
          ncCrossContaminated: true,
          tipReuseViolations: state.tipReuseViolations + 1,
        },
        accepted: true,
        warning: 'tip-cross-contamination',
      };
    }
    return { nextState: state, accepted: false, warning: 'wrong-well' };
  }

  if (well.sampleAdded) {
    return { nextState: state, accepted: false, warning: 'already-dispensed' };
  }

  const contaminatedNc =
    wellId === 'nc' &&
    (state.ncCrossContaminated ||
      state.tipContaminant === 'pc' ||
      (state.tipContaminant === 'sample' && state.patientIsPositive));

  const nextWells = {
    ...state.wells,
    [wellId]: {
      ...well,
      sampleAdded: true,
      crossContaminated: well.crossContaminated || contaminatedNc,
    },
  };

  return {
    nextState: {
      ...state,
      wells: nextWells,
      tipState: 'used',
      loadedReagent: null,
      ncCrossContaminated: state.ncCrossContaminated || contaminatedNc,
    },
    accepted: true,
    warning: contaminatedNc ? 'tip-cross-contamination' : undefined,
  };
}

export function stepIncubation37(
  state: SandwichElisaState,
  delta01: number
): SandwichElisaState {
  if (!isHrpDispensed(state) || state.incubation37Complete) return state;
  const next = Math.min(1, state.incubation37Progress + Math.max(0, delta01));
  return {
    ...state,
    incubation37Progress: next,
    incubation37Complete: next >= 1,
  };
}

export function performWashCycle(
  state: SandwichElisaState
): ElisaActionOutcome {
  if (!state.incubation37Complete) {
    return {
      nextState: state,
      accepted: false,
      warning: 'need-incubation-first',
    };
  }
  if (state.activeTool !== 'washer') {
    return { nextState: state, accepted: false, warning: 'need-washer' };
  }
  const nextCycles = Math.min(ELISA_REQUIRED_WASH_CYCLES, state.washCycles + 1);
  return {
    nextState: {
      ...state,
      washCycles: nextCycles,
      residualUnboundHrp: nextCycles < ELISA_REQUIRED_WASH_CYCLES,
    },
    accepted: true,
  };
}

export function advanceToColorimetryScene(
  state: SandwichElisaState
): ElisaActionOutcome {
  if (!state.incubation37Complete) {
    return {
      nextState: state,
      accepted: false,
      warning: 'need-incubation-first',
    };
  }
  const incompleteWash = state.washCycles < ELISA_REQUIRED_WASH_CYCLES;
  return {
    nextState: {
      ...state,
      scene: 'colorimetry',
      residualUnboundHrp: incompleteWash,
      colorReagentSelected: 'tmb',
    },
    accepted: true,
    warning: incompleteWash ? 'incomplete-wash-warning' : undefined,
  };
}

// ==================== SCENE 2 ACTIONS ====================

export function selectColorReagent(
  state: SandwichElisaState,
  reagent: 'tmb' | 'stop'
): SandwichElisaState {
  return {
    ...state,
    colorReagentSelected: reagent,
  };
}

export function dispenseColorReagentIntoWell(
  state: SandwichElisaState,
  wellId: ElisaWellId
): ElisaActionOutcome {
  const well = state.wells[wellId];
  const selected = state.colorReagentSelected;

  if (selected === 'tmb') {
    if (well.tmbAdded) {
      return { nextState: state, accepted: false, warning: 'already-dispensed' };
    }
    return {
      nextState: {
        ...state,
        wells: {
          ...state.wells,
          [wellId]: { ...well, tmbAdded: true },
        },
      },
      accepted: true,
    };
  }

  if (selected === 'stop') {
    if (!state.darkIncubationComplete) {
      return {
        nextState: state,
        accepted: false,
        warning: 'need-dark-incubation',
      };
    }
    if (well.stopAdded) {
      return { nextState: state, accepted: false, warning: 'already-dispensed' };
    }
    return {
      nextState: {
        ...state,
        wells: {
          ...state.wells,
          [wellId]: { ...well, stopAdded: true },
        },
      },
      accepted: true,
    };
  }

  return { nextState: state, accepted: false, warning: 'need-reagent' };
}

export function stepDarkIncubation(
  state: SandwichElisaState,
  delta01: number
): SandwichElisaState {
  if (!isTmbDispensedAll(state) || state.darkIncubationComplete) return state;
  const next = Math.min(1, state.darkIncubationProgress + Math.max(0, delta01));
  return {
    ...state,
    darkIncubationProgress: next,
    darkIncubationComplete: next >= 1,
    colorReagentSelected: next >= 1 ? 'stop' : state.colorReagentSelected,
  };
}

export function advanceToReaderScene(
  state: SandwichElisaState
): ElisaActionOutcome {
  if (!isStopDispensedAll(state)) {
    return { nextState: state, accepted: false, warning: 'need-stop-all' };
  }
  return {
    nextState: {
      ...state,
      scene: 'reader',
    },
    accepted: true,
  };
}

// ==================== SCENE 3 ACTIONS & OPTICAL PHYSICS ====================

export function insertStripIntoReader(
  state: SandwichElisaState
): SandwichElisaState {
  return {
    ...state,
    stripInsertedInReader: true,
  };
}

export function completeReaderScan(
  state: SandwichElisaState
): SandwichElisaState {
  if (!state.stripInsertedInReader) return state;
  return {
    ...state,
    readerScanComplete: true,
  };
}

/**
 * Returns the visual enzymatic color intensity (0..1) for a well in Scene 2 & Scene 3.
 * Drives smooth clear -> deep blue (TMB) and instant blue -> bright yellow (H2SO4).
 */
export function getWellReactionIntensity(
  state: SandwichElisaState,
  wellId: ElisaWellId
): number {
  const well = state.wells[wellId];
  if (!well.tmbAdded || state.darkIncubationProgress <= 0) return 0;

  const progress = state.darkIncubationProgress;
  const missedWashes = Math.max(0, ELISA_REQUIRED_WASH_CYCLES - state.washCycles);
  const washBg = missedWashes * 0.22; // 0, 0.22, 0.44, 0.66

  if (wellId === 'blank') {
    return 0.03 * progress;
  }
  if (wellId === 'pc') {
    const base = well.sampleAdded && well.hrpAdded ? 0.96 : 0.08;
    return Math.min(1, base * progress);
  }
  if (wellId === 'nc') {
    if (state.ncCrossContaminated || well.crossContaminated) {
      return Math.min(1, 0.72 * progress);
    }
    return Math.min(1, (0.04 + washBg) * progress);
  }
  // Patient Sample (S)
  if (state.patientIsPositive) {
    const base = well.sampleAdded && well.hrpAdded ? 0.86 : 0.08;
    return Math.min(1, base * progress);
  }
  return Math.min(1, (0.05 + washBg * 0.95) * progress);
}

/**
 * Computes realistic 450 nm Optical Density (OD) readings for all 4 wells,
 * Cut-Off (NC + 0.15), control validity, and expected clinical verdict.
 */
export function computeElisaOpticalDensities(
  state: SandwichElisaState
): ElisaOpticalDensities {
  const round3 = (v: number) => Number(Math.max(0.01, v).toFixed(3));
  const missedWashes = Math.max(0, ELISA_REQUIRED_WASH_CYCLES - state.washCycles);

  const blank = round3(0.046 + state.odJitter.blank);

  // NC: clean < 0.150; cross-contaminated or unwashed spikes above 0.150 -> INVALID!
  let ncBase = 0.076 + state.odJitter.nc;
  if (state.ncCrossContaminated || state.wells.nc.crossContaminated) {
    ncBase = 0.742 + Math.abs(state.odJitter.nc);
  } else if (missedWashes > 0) {
    ncBase += missedWashes * 0.168;
  }
  const nc = round3(ncBase);

  // PC: strong positive >= 0.800 when properly dispensed & stopped
  const pcReady =
    state.wells.pc.sampleAdded &&
    state.wells.pc.hrpAdded &&
    state.wells.pc.tmbAdded &&
    state.wells.pc.stopAdded;
  const pc = round3(pcReady ? 1.54 + state.odJitter.pc : 0.12);

  // Patient Sample (S)
  const sReady =
    state.wells.sample.sampleAdded &&
    state.wells.sample.hrpAdded &&
    state.wells.sample.tmbAdded &&
    state.wells.sample.stopAdded;
  let sampleBase = state.patientIsPositive
    ? 1.18 + state.odJitter.sample
    : 0.088 + state.odJitter.sample * 0.15;
  if (!state.patientIsPositive && missedWashes > 0) {
    sampleBase += missedWashes * 0.162;
  }
  if (!sReady) {
    sampleBase = 0.095;
  }
  const sample = round3(sampleBase);

  const cutOff = round3(nc + ELISA_CUTOFF_OFFSET);
  const ncValid = nc < ELISA_NC_MAX_VALID_OD;
  const pcValid = pc >= ELISA_PC_MIN_VALID_OD;
  const assayValid = ncValid && pcValid && blank < 0.12;

  const expectedVerdict: ElisaVerdictId = !assayValid
    ? 'invalid'
    : sample >= cutOff
      ? 'positive'
      : 'negative';

  return {
    blank,
    nc,
    pc,
    sample,
    cutOff,
    ncValid,
    pcValid,
    assayValid,
    expectedVerdict,
  };
}

/**
 * Evaluates full Sandwich ELISA SOP compliance & clinical interpretation (0..100%).
 */
export function evaluateSandwichElisaRun(
  state: SandwichElisaState,
  submittedVerdict: ElisaVerdictId
): SandwichElisaEvaluationResult {
  const od = computeElisaOpticalDensities(state);
  const verdictCorrect = submittedVerdict === od.expectedVerdict;
  const tipHygieneOk =
    state.tipReuseViolations === 0 && !state.ncCrossContaminated;
  const washCompleteOk =
    state.washCycles >= ELISA_REQUIRED_WASH_CYCLES && !state.residualUnboundHrp;
  const colorimetryCompleteOk =
    isTmbDispensedAll(state) &&
    state.darkIncubationComplete &&
    isStopDispensedAll(state);

  let score = 0;
  // Fresh tips & zero cross-contamination: 20 pts
  if (tipHygieneOk) {
    score += 20;
  } else if (!state.ncCrossContaminated) {
    score += 10;
  }

  // 3x Plate Washing: 25 pts
  if (washCompleteOk) {
    score += 25;
  } else {
    score += Math.round((state.washCycles / ELISA_REQUIRED_WASH_CYCLES) * 12);
  }

  // TMB + Dark Incubation + Stop Solution + 450 nm Reader: 20 pts
  if (colorimetryCompleteOk && state.readerScanComplete) {
    score += 20;
  }

  // Clinical Verdict Accuracy: 35 pts
  if (verdictCorrect) {
    score += 35;
  }

  const accuracyScore = Math.max(0, Math.min(100, score));
  const passed = verdictCorrect && od.assayValid && accuracyScore >= 75;

  return {
    passed,
    accuracyScore,
    od,
    submittedVerdict,
    expectedVerdict: od.expectedVerdict,
    verdictCorrect,
    tipHygieneOk,
    washCompleteOk,
    colorimetryCompleteOk,
    assayValid: od.assayValid,
  };
}

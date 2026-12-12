import type { CompendialReferenceInfo } from '../components/studio/StudioResultModal';

/**
 * Pure simulation physics, mistake modeling, and USP <71> / EP 2.6.1 grading engine
 * for LabCraft's Sterility Testing — Membrane Filtration Method workbench.
 * Strictly brand-neutral, side-effect free, and unit-tested via node:test.
 */

export type SterilityScene = 'filtration' | 'inoculation' | 'incubation';

export type SterilityOutcomeProfile =
  | 'sterile'
  | 'contaminated-ftm'
  | 'contaminated-tsb'
  | 'contaminated-both';

export type SterilityTubeId = 'ftm' | 'tsb' | 'neg-ctrl';

export type IncubatorChamberId = 'chamber-30-35' | 'chamber-20-25';

export type SterilityVerdictId = 'pass' | 'fail';

export type TubeClarityObservation =
  | 'clear'
  | 'turbid-sediment'
  | 'turbid-pellicle';

export type FunnelLiquidKind = 'empty' | 'sample' | 'fluid-a';

export const STERILITY_INCUBATION_DAYS = 14;
export const STERILITY_FTM_TEMP_RANGE = '30–35 °C';
export const STERILITY_TSB_TEMP_RANGE = '20–25 °C';
export const STERILITY_PORE_SIZE_UM = 0.45;

export const STERILITY_COMPENDIAL_REFERENCE: CompendialReferenceInfo = {
  standardCode: 'USP <71> / EP 2.6.1',
  standardTitle: {
    ar: 'USP <71> / EP 2.6.1 — Sterility Tests (اختبار العقامة الدوائي بالترشيح الغشائي)',
    en: 'USP <71> / EP 2.6.1 — Sterility Tests (Membrane Filtration Method)',
  },
  summary: {
    ar: 'الطريقة الدستورية المرجعية لفحص عقامة المستحضرات القابلة للترشيح عبر غشاء معقّم بمسامية 0.45 µm، يتبعها غسيل بمحلول Fluid A لمعادلة المواد الحافظة، ثم قص الغشاء لنصفين وحضنهما لمدة 14 يوماً في وسط FTM (30–35 °C) ووسط TSB (20–25 °C).',
    en: 'Compendial reference method for filterable sterile preparations: pass the product through a sterile 0.45 µm membrane, rinse with sterile Fluid A to neutralize antimicrobial preservatives, aseptically bisect the membrane into FTM (30–35 °C) and TSB (20–25 °C), and inspect for turbidity over 14 days.',
  },
  whyWeTest: {
    ar: 'التحقق من خلو المستحضرات الحقنية والعينية من أي كائنات حية دقيقة قادرة على التكاثر (بكتيريا هوائية ولاهوائية وفطريات) قبل طرح التشغيلة للمرضى.',
    en: 'To verify that parenteral and ophthalmic preparations are completely free of viable microorganisms capable of proliferating (aerobic bacteria, anaerobic bacteria, and fungi) prior to releasing the batch to patients.',
  },
  industries: {
    ar: 'الصناعات الدوائية العقيمة (الأمبولات، الفايالات الحقنية، السيرومات الوريدية، القطرات العينية، اللقاحات، والأدوات الطبية المعقمة).',
    en: 'Sterile pharmaceutical manufacturing (ampoules, injectable vials, IV infusion solutions, ophthalmic eye drops, vaccines, and sterile medical devices).',
  },
};

export interface SterilityState {
  scene: SterilityScene;
  batchId: string;
  trueBatchOutcome: SterilityOutcomeProfile;

  // Scene 1: Aseptic Preparation & Membrane Filtration
  vialSanitized: boolean;
  skippedDisinfectionRisk: boolean;
  funnelLiquidKind: FunnelLiquidKind;
  funnelFillPct: number; // 0..100
  vacuumPumpOn: boolean;
  samplePoured: boolean;
  sampleFiltered: boolean;
  rinsePoured: boolean;
  rinseFiltered: boolean;
  skippedRinseAntimicrobialTrap: boolean;

  // Scene 2: Aseptic Membrane Cutting & Dual-Media Inoculation
  membraneOnPad: boolean;
  cutProgress: number; // 0..1
  membraneSliced: boolean;
  half1InFtm: boolean;
  half2InTsb: boolean;
  ftmChamber: IncubatorChamberId | null;
  tsbChamber: IncubatorChamberId | null;

  // Scene 3: 14-Day Incubation & Turbidity Verdict
  incubationStarted: boolean;
  incubationDay: number; // 0..14
  incubationComplete: boolean;
  inspectedTubes: Record<SterilityTubeId, boolean>;
  tubeTiltDeg: Record<SterilityTubeId, number>;
  submittedVerdict: SterilityVerdictId | null;
}

export interface SterilityTubeObservations {
  ftm: TubeClarityObservation;
  tsb: TubeClarityObservation;
  'neg-ctrl': TubeClarityObservation;
  hasAnyGrowth: boolean;
  falsePositiveFromSkippedIpa: boolean;
  falseNegativeFromSkippedRinse: boolean;
}

export interface SterilityEvaluationResult {
  passed: boolean;
  accuracyScore: number;
  expectedObservedVerdict: SterilityVerdictId;
  trueBatchVerdict: SterilityVerdictId;
  submittedVerdict: SterilityVerdictId;
  verdictMatchesObserved: boolean;
  disinfectionOk: boolean;
  filtrationOk: boolean;
  rinseOk: boolean;
  cuttingAndInoculationOk: boolean;
  incubationTempsOk: boolean;
  observations: SterilityTubeObservations;
}

const CONTAMINATED_PROFILES: readonly SterilityOutcomeProfile[] = [
  'contaminated-ftm',
  'contaminated-tsb',
  'contaminated-both',
];

export function pickRandomSterilityOutcome(
  rng: () => number = Math.random
): SterilityOutcomeProfile {
  if (rng() < 0.5) {
    return 'sterile';
  }
  const idx = Math.min(
    CONTAMINATED_PROFILES.length - 1,
    Math.floor(rng() * CONTAMINATED_PROFILES.length)
  );
  return CONTAMINATED_PROFILES[idx];
}

export function createInitialSterilityState(options?: {
  outcome?: SterilityOutcomeProfile;
  batchId?: string;
  rng?: () => number;
}): SterilityState {
  const rng = options?.rng ?? Math.random;
  const num = 300 + Math.floor(rng() * 699);
  return {
    scene: 'filtration',
    batchId: options?.batchId ?? `INJ-${num}`,
    trueBatchOutcome: options?.outcome ?? pickRandomSterilityOutcome(rng),

    vialSanitized: false,
    skippedDisinfectionRisk: false,
    funnelLiquidKind: 'empty',
    funnelFillPct: 0,
    vacuumPumpOn: false,
    samplePoured: false,
    sampleFiltered: false,
    rinsePoured: false,
    rinseFiltered: false,
    skippedRinseAntimicrobialTrap: false,

    membraneOnPad: false,
    cutProgress: 0,
    membraneSliced: false,
    half1InFtm: false,
    half2InTsb: false,
    ftmChamber: null,
    tsbChamber: null,

    incubationStarted: false,
    incubationDay: 0,
    incubationComplete: false,
    inspectedTubes: {
      ftm: false,
      tsb: false,
      'neg-ctrl': false,
    },
    tubeTiltDeg: {
      ftm: 0,
      tsb: 0,
      'neg-ctrl': 0,
    },
    submittedVerdict: null,
  };
}

/**
 * Scene 1: Sanitize the injectable vial septum with 70% IPA swab.
 */
export function sanitizeInjectableVial(state: SterilityState): SterilityState {
  if (state.vialSanitized) return state;
  return {
    ...state,
    vialSanitized: true,
  };
}

/**
 * Scene 1: Pour the injectable drug sample into the 0.45 µm membrane funnel.
 * Mistake physics: pouring before sanitizing with 70% IPA flags false-positive risk.
 */
export function pourSampleIntoFunnel(state: SterilityState): {
  nextState: SterilityState;
  accepted: boolean;
  reason?: 'already-poured' | 'funnel-occupied' | 'unsterile-vial-risk';
} {
  if (state.samplePoured || state.sampleFiltered) {
    return { nextState: state, accepted: false, reason: 'already-poured' };
  }
  if (state.funnelFillPct > 0) {
    return { nextState: state, accepted: false, reason: 'funnel-occupied' };
  }
  const skippedIpa = !state.vialSanitized;
  return {
    nextState: {
      ...state,
      samplePoured: true,
      funnelLiquidKind: 'sample',
      funnelFillPct: 100,
      skippedDisinfectionRisk: state.skippedDisinfectionRisk || skippedIpa,
    },
    accepted: true,
    reason: skippedIpa ? 'unsterile-vial-risk' : undefined,
  };
}

/**
 * Scene 1: Pour sterile rinse buffer (Fluid A) into the funnel after sample filtration.
 */
export function pourFluidARinse(state: SterilityState): {
  nextState: SterilityState;
  accepted: boolean;
  reason?: 'filter-sample-first' | 'already-rinsed' | 'funnel-occupied';
} {
  if (!state.sampleFiltered) {
    return { nextState: state, accepted: false, reason: 'filter-sample-first' };
  }
  if (state.rinsePoured || state.rinseFiltered) {
    return { nextState: state, accepted: false, reason: 'already-rinsed' };
  }
  if (state.funnelFillPct > 0) {
    return { nextState: state, accepted: false, reason: 'funnel-occupied' };
  }
  return {
    nextState: {
      ...state,
      rinsePoured: true,
      funnelLiquidKind: 'fluid-a',
      funnelFillPct: 100,
    },
    accepted: true,
  };
}

/**
 * Scene 1: Toggle the vacuum pump on or off.
 */
export function toggleVacuumPump(
  state: SterilityState,
  forceOn?: boolean
): SterilityState {
  const nextOn = forceOn !== undefined ? forceOn : !state.vacuumPumpOn;
  return {
    ...state,
    vacuumPumpOn: nextOn,
  };
}

/**
 * Scene 1: Advance vacuum filtration liquid drain smoothly (deltaPct e.g. 8–20 per tick).
 * Automatically completes sampleFiltered or rinseFiltered when funnel drains to 0%.
 */
export function stepVacuumFiltration(
  state: SterilityState,
  deltaPct: number
): SterilityState {
  if (!state.vacuumPumpOn || state.funnelFillPct <= 0 || state.funnelLiquidKind === 'empty') {
    return state;
  }
  const nextFill = Math.max(0, Math.round((state.funnelFillPct - Math.max(0, deltaPct)) * 10) / 10);
  if (nextFill > 0) {
    return {
      ...state,
      funnelFillPct: nextFill,
    };
  }
  const drainedKind = state.funnelLiquidKind;
  return {
    ...state,
    funnelFillPct: 0,
    funnelLiquidKind: 'empty',
    vacuumPumpOn: false,
    sampleFiltered: state.sampleFiltered || drainedKind === 'sample',
    rinseFiltered: state.rinseFiltered || drainedKind === 'fluid-a',
  };
}

/**
 * Transition Scene 1 -> Scene 2.
 * Mistake physics: proceeding after sample filtration without Fluid A rinse triggers antimicrobial trap.
 */
export function advanceToInoculationScene(state: SterilityState): {
  nextState: SterilityState;
  accepted: boolean;
  skippedRinseWarning: boolean;
} {
  if (!state.sampleFiltered) {
    return { nextState: state, accepted: false, skippedRinseWarning: false };
  }
  const skippedRinse = !state.rinseFiltered;
  return {
    nextState: {
      ...state,
      scene: 'inoculation',
      vacuumPumpOn: false,
      skippedRinseAntimicrobialTrap:
        state.skippedRinseAntimicrobialTrap || skippedRinse,
    },
    accepted: true,
    skippedRinseWarning: skippedRinse,
  };
}

/**
 * Scene 2: Lift the 0.45 µm membrane from manifold base onto the sterile cutting pad using forceps.
 */
export function liftMembraneToCuttingPad(state: SterilityState): SterilityState {
  if (state.membraneOnPad) return state;
  return {
    ...state,
    membraneOnPad: true,
  };
}

/**
 * Scene 2: Drag sterile scissors across the center line of the membrane (progress 0..1).
 * Completes the clean split into two halves once progress >= 0.85.
 */
export function advanceMembraneCut(
  state: SterilityState,
  progress01: number
): SterilityState {
  if (!state.membraneOnPad || state.membraneSliced) return state;
  const clamped = Math.max(state.cutProgress, Math.min(1, progress01));
  const sliced = clamped >= 0.85;
  return {
    ...state,
    cutProgress: sliced ? 1 : Math.round(clamped * 100) / 100,
    membraneSliced: sliced,
  };
}

/**
 * Scene 2: Transfer Half 1 into FTM or Half 2 into TSB.
 */
export function transferMembraneHalf(
  state: SterilityState,
  half: 'half-1-ftm' | 'half-2-tsb'
): SterilityState {
  if (!state.membraneSliced) return state;
  if (half === 'half-1-ftm') {
    if (state.half1InFtm) return state;
    return { ...state, half1InFtm: true };
  }
  if (state.half2InTsb) return state;
  return { ...state, half2InTsb: true };
}

/**
 * Scene 2: Assign an inoculated tube (FTM or TSB) into an incubator chamber (30-35 °C or 20-25 °C).
 * Mistake physics: placing FTM in 20-25 °C or TSB in 30-35 °C is permitted and audited!
 */
export function assignTubeToIncubator(
  state: SterilityState,
  tube: 'ftm' | 'tsb',
  chamber: IncubatorChamberId
): SterilityState {
  if (tube === 'ftm') {
    if (!state.half1InFtm) return state;
    return { ...state, ftmChamber: chamber };
  }
  if (!state.half2InTsb) return state;
  return { ...state, tsbChamber: chamber };
}

export function isInoculationComplete(state: SterilityState): boolean {
  return (
    state.membraneOnPad &&
    state.membraneSliced &&
    state.half1InFtm &&
    state.half2InTsb
  );
}

export function isIncubationReady(state: SterilityState): boolean {
  return (
    isInoculationComplete(state) &&
    state.ftmChamber !== null &&
    state.tsbChamber !== null
  );
}

export function areIncubatorTempsCorrect(state: SterilityState): boolean {
  return (
    state.ftmChamber === 'chamber-30-35' &&
    state.tsbChamber === 'chamber-20-25'
  );
}

/**
 * Transition Scene 2 -> Scene 3 (14-Day Incubation & Turbidity Inspection).
 * Allows entering Scene 3 right after FTM & TSB inoculation so the user physically
 * drags both tubes into the 30-35 °C and 20-25 °C incubators in Scene 3.
 * If both tubes were already assigned to chambers in Scene 2, starts incubation immediately.
 */
export function enterIncubationScene(state: SterilityState): SterilityState {
  if (!isInoculationComplete(state)) return state;
  const bothLoaded = state.ftmChamber !== null && state.tsbChamber !== null;
  return {
    ...state,
    scene: 'incubation',
    incubationStarted: state.incubationStarted || bothLoaded,
  };
}

/**
 * Starts the 14-day incubation once both FTM and TSB tubes are loaded into incubators.
 */
export function startSterilityIncubation(state: SterilityState): SterilityState {
  if (!isIncubationReady(state)) return state;
  return {
    ...state,
    incubationStarted: true,
  };
}

/**
 * Transition Scene 2 -> Scene 3 when incubators were pre-assigned.
 */
export function advanceToIncubationScene(state: SterilityState): SterilityState {
  if (!isIncubationReady(state)) return state;
  return {
    ...state,
    scene: 'incubation',
    incubationStarted: true,
  };
}

/**
 * Scene 3: Advance accelerated 14-day incubation timeline (0 -> 14 days).
 */
export function advanceIncubationDays(
  state: SterilityState,
  deltaDays: number
): SterilityState {
  if (state.incubationComplete) return state;
  const nextDay = Math.min(
    STERILITY_INCUBATION_DAYS,
    Math.round((state.incubationDay + Math.max(0, deltaDays)) * 10) / 10
  );
  return {
    ...state,
    incubationStarted: true,
    incubationDay: nextDay,
    incubationComplete: nextDay >= STERILITY_INCUBATION_DAYS,
  };
}

/**
 * Scene 3: Computes physical visual tube observations after 14-day incubation,
 * faithfully modeling real USP <71> mistake physics:
 * - Skipping 70% IPA disinfection can cause false-positive contamination in FTM.
 * - Skipping Fluid A rinse traps antimicrobial preservatives, causing false-negative suppression.
 */
export function computeTubeObservations(
  state: SterilityState
): SterilityTubeObservations {
  let ftm: TubeClarityObservation = 'clear';
  let tsb: TubeClarityObservation = 'clear';
  let falsePositiveFromSkippedIpa = false;
  let falseNegativeFromSkippedRinse = false;

  if (state.trueBatchOutcome === 'contaminated-ftm') {
    ftm = 'turbid-sediment';
  } else if (state.trueBatchOutcome === 'contaminated-tsb') {
    tsb = 'turbid-pellicle';
  } else if (state.trueBatchOutcome === 'contaminated-both') {
    ftm = 'turbid-sediment';
    tsb = 'turbid-pellicle';
  }

  // Mistake Physics 1: Residual antimicrobials from skipped Fluid A rinse inhibit visible growth
  if (
    state.skippedRinseAntimicrobialTrap &&
    state.trueBatchOutcome !== 'sterile'
  ) {
    ftm = 'clear';
    tsb = 'clear';
    falseNegativeFromSkippedRinse = true;
  }

  // Mistake Physics 2: Skipped 70% IPA disinfection introduces septum flora into sterile batch
  if (state.skippedDisinfectionRisk && state.trueBatchOutcome === 'sterile') {
    ftm = 'turbid-pellicle';
    falsePositiveFromSkippedIpa = true;
  }

  return {
    ftm,
    tsb,
    'neg-ctrl': 'clear',
    hasAnyGrowth: ftm !== 'clear' || tsb !== 'clear',
    falsePositiveFromSkippedIpa,
    falseNegativeFromSkippedRinse,
  };
}

/**
 * Computes progressive turbidity intensity (0..1) over the 14-day timeline
 * for smooth visual growth animation on Day 1 -> Day 7 -> Day 14.
 */
export function computeTurbidityIntensity(
  day: number,
  observation: TubeClarityObservation
): number {
  if (observation === 'clear' || day <= 2) return 0;
  const normalized = (day - 2) / (STERILITY_INCUBATION_DAYS - 2);
  const clamped = Math.max(0, Math.min(1, normalized));
  // Smooth sigmoid-like microbial growth curve
  return Math.round((clamped * clamped * (3 - 2 * clamped)) * 100) / 100;
}

/**
 * Scene 3: Tilt / inspect a tube against the visual contrast card.
 */
export function inspectSterilityTube(
  state: SterilityState,
  tubeId: SterilityTubeId,
  tiltDeg: number = 18
): SterilityState {
  if (!state.incubationComplete) return state;
  const clampedTilt = Math.max(-28, Math.min(28, Math.round(tiltDeg)));
  return {
    ...state,
    tubeTiltDeg: {
      ...state.tubeTiltDeg,
      [tubeId]: clampedTilt,
    },
    inspectedTubes: {
      ...state.inspectedTubes,
      [tubeId]: true,
    },
  };
}

export function areAllSterilityTubesInspected(state: SterilityState): boolean {
  return (
    state.inspectedTubes.ftm &&
    state.inspectedTubes.tsb &&
    state.inspectedTubes['neg-ctrl']
  );
}

/**
 * Final USP <71> / EP 2.6.1 SOP audit & grading evaluation.
 */
export function evaluateSterilityRun(
  state: SterilityState,
  verdict: SterilityVerdictId
): SterilityEvaluationResult {
  const observations = computeTubeObservations(state);
  const expectedObservedVerdict: SterilityVerdictId = observations.hasAnyGrowth
    ? 'fail'
    : 'pass';
  const trueBatchVerdict: SterilityVerdictId =
    state.trueBatchOutcome === 'sterile' ? 'pass' : 'fail';

  const disinfectionOk = state.vialSanitized && !state.skippedDisinfectionRisk;
  const filtrationOk = state.sampleFiltered;
  const rinseOk = state.rinseFiltered && !state.skippedRinseAntimicrobialTrap;
  const cuttingAndInoculationOk =
    state.membraneOnPad &&
    state.membraneSliced &&
    state.half1InFtm &&
    state.half2InTsb;
  const incubationTempsOk = areIncubatorTempsCorrect(state);
  const verdictMatchesObserved = verdict === expectedObservedVerdict;

  let score = 100;
  if (!disinfectionOk) score -= 20;
  if (!filtrationOk) score -= 15;
  if (!rinseOk) score -= 20;
  if (!cuttingAndInoculationOk) score -= 15;
  if (!incubationTempsOk) score -= 15;
  if (!verdictMatchesObserved) score -= 25;

  const accuracyScore = Math.max(0, Math.min(100, score));
  const passed =
    accuracyScore >= 80 &&
    verdictMatchesObserved &&
    disinfectionOk &&
    rinseOk &&
    incubationTempsOk;

  return {
    passed,
    accuracyScore,
    expectedObservedVerdict,
    trueBatchVerdict,
    submittedVerdict: verdict,
    verdictMatchesObserved,
    disinfectionOk,
    filtrationOk,
    rinseOk,
    cuttingAndInoculationOk,
    incubationTempsOk,
    observations,
  };
}
